-- ⏳ 가입 선물(모임 멤버십 체험) 6개월 사용 기한 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- ⚠️ 먼저 schema_coupon_launch.sql · schema_meetups.sql · schema_meetup_seats.sql 이 실행돼 있어야 해요.
-- 규칙: 가입 선물(launch)은 받은 날부터 6개월 안에만 쓸 수 있어요. 지나면 효력이 없어져요.
--       (못 간 날은 '신청 취소'하면 선물이 되살아나 다른 모임에 다시 쓸 수 있어요 = 이월 — 단 6개월 안에서만)

-- 1) 쿠폰에 '사용 기한' 칸
alter table public.coupons add column if not exists expires_at timestamptz;

-- 2) 이미 있는 가입 선물에 기한 채우기 (받은 날 + 6개월)
update public.coupons
  set expires_at = coalesce(decided_at, created_at) + interval '6 months'
  where source = 'launch' and expires_at is null;

-- 3) 앞으로 주는 가입 선물에 기한 넣기 (자동 지급)
create or replace function public.zone_claim_launch_coupon() returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint; joined timestamptz; f date; n int;
begin
  if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch') then
    return null;
  end if;
  select ticket_from, ticket_days into f, n from public.zone_settings where id = 1;
  if f is null or n is null then return null; end if; -- 아직 기간을 안 정했어요
  select created_at into joined from auth.users where id = auth.uid();
  if joined is null then return null; end if;
  if joined < (f::timestamp at time zone 'Asia/Seoul') or joined >= ((f + n)::timestamp at time zone 'Asia/Seoul') then
    return null;
  end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days, expires_at)
    values (auth.uid(), 'launch', '가입 선물 · 모임 멤버십 체험', 'approved', now(), 1, now() + interval '6 months')
    returning id into cid;
  return cid;
end $$;
revoke all on function public.zone_claim_launch_coupon() from public, anon;
grant execute on function public.zone_claim_launch_coupon() to authenticated;

-- 4) 운영자가 직접 주는 가입 선물에도 기한 넣기
create or replace function public.admin_give_launch_coupon(target uuid, why text) returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no user'; end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days, expires_at)
    values (target, 'launch', left(coalesce(nullif(btrim(why), ''), '출시 기념 · 모임 멤버십 체험'), 60), 'approved', now(), 1, now() + interval '6 months')
    returning id into cid;
  return cid;
end $$;
revoke all on function public.admin_give_launch_coupon(uuid, text) from public, anon;
grant execute on function public.admin_give_launch_coupon(uuid, text) to authenticated;

-- 5) 모임 신청: 기한 지난 가입 선물은 못 쓰게 (expired) — 나머지 규칙은 schema_meetup_seats.sql 과 같아요
create or replace function public.zone_signup_meetup(mid bigint, cid bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare m record; tdy date := (now() at time zone 'Asia/Seoul')::date; pl text; active boolean; cnt int;
begin
  if auth.uid() is null then return 'login'; end if;
  select * into m from public.meetups where id = mid;
  if not found or m.starts_at <= now() then return 'closed'; end if;
  if exists (select 1 from public.meetup_signups where meetup_id = mid and user_id = auth.uid()) then return 'already'; end if;

  select mm.plan, (mm.ends_on >= tdy) into pl, active from public.memberships mm where mm.user_id = auth.uid();
  active := coalesce(active, false);

  if m.kind = 'private' then
    if not (active and pl = 'private') then return 'noprivate'; end if;
    perform pg_advisory_xact_lock(hashtext('meetup_' || mid));
    select count(*) into cnt from public.meetup_signups where meetup_id = mid;
    if cnt >= m.cap then return 'full'; end if;
    insert into public.meetup_signups(meetup_id, user_id, paid) values (mid, auth.uid(), true);
    return 'paid';
  end if;

  if active then
    insert into public.meetup_signups(meetup_id, user_id, paid) values (mid, auth.uid(), true);
    return 'paid';
  end if;

  -- 가입 선물(launch)로 신청: 기한 안 지난 것만, 정원 안에서 선착순
  if cid is null then
    select id into cid from public.coupons
      where user_id = auth.uid() and source = 'launch' and status = 'approved'
        and (expires_at is null or expires_at > now())
      order by created_at limit 1;
  end if;
  if cid is null then
    -- 선물은 있는데 전부 기한이 지났으면 'expired'
    if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch' and status = 'approved') then return 'expired'; end if;
    return 'noticket';
  end if;
  perform pg_advisory_xact_lock(hashtext('meetup_' || mid));
  select count(*) into cnt from public.meetup_signups where meetup_id = mid and not paid;
  if cnt >= m.cap then return 'full'; end if;
  update public.coupons set status = 'used', used_at = now(), meetup_id = mid
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch'
      and (expires_at is null or expires_at > now());
  if not found then return 'noticket'; end if;
  insert into public.meetup_signups(meetup_id, user_id, paid, coupon_id) values (mid, auth.uid(), false, cid);
  return 'free';
end $$;
revoke all on function public.zone_signup_meetup(bigint, bigint) from public, anon;
grant execute on function public.zone_signup_meetup(bigint, bigint) to authenticated;
