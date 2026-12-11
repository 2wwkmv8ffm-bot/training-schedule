-- 📅 모임/프라이빗 공고: 종류 · 정원 · 선착순 신청 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- ⚠️ 먼저 schema_meetups.sql · schema_coupon_launch.sql · schema_security_fix.sql 가 실행돼 있어야 해요.
-- 규칙:
--  · 모임(meet): 선물 이용권 보유자는 정원(기본 12) 안에서 선착순 · 유료 멤버는 정원과 상관없이 신청(우선)
--  · 프라이빗(private): 프라이빗 코칭 멤버만, 정원(기본 4) 안에서 선착순
--  · 신청은 함수로만 (직접 insert 금지 → 정원 우회를 막아요)

-- 1) 모임에 '종류'와 '정원'
alter table public.meetups add column if not exists kind text not null default 'meet';
alter table public.meetups drop constraint if exists meetups_kind_check;
alter table public.meetups add constraint meetups_kind_check check (kind in ('meet', 'private'));
alter table public.meetups add column if not exists cap int not null default 12;
alter table public.meetups drop constraint if exists meetups_cap_check;
alter table public.meetups add constraint meetups_cap_check check (cap between 1 and 100);

-- 2) 모임 신청(참석) — 한 사람이 한 모임에 한 번
create table if not exists public.meetup_signups (
  id bigserial primary key,
  meetup_id bigint not null references public.meetups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  paid boolean not null default false,                                   -- 유료 멤버십으로 신청(정원과 무관) / false = 선물 이용권(정원에 들어감)
  coupon_id bigint references public.coupons(id) on delete set null,     -- 선물 이용권으로 신청했으면 그 쿠폰
  created_at timestamptz not null default now(),
  unique (meetup_id, user_id)
);
alter table public.meetup_signups enable row level security;
-- 읽기: 본인 신청 + 운영자는 전부 (다른 사람 신청은 못 봐요 · 정원 수는 아래 함수로)
drop policy if exists "signups read" on public.meetup_signups;
create policy "signups read" on public.meetup_signups for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.app_admins a where a.user_id = auth.uid()));
-- insert/update/delete 정책은 두지 않아요 → 아래 security definer 함수로만 바뀌어요

-- 3) 다가오는 모임 목록 + 자리 수 (한 번에) — 앱이 이걸 불러서 보여 줘요
create or replace function public.zone_upcoming_meetups() returns json
language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(row_to_json(x)), '[]'::json) from (
    select m.id, m.starts_at, m.place, m.plan, m.kind, m.cap,
      (select count(*) from public.meetup_signups s where s.meetup_id = m.id and not s.paid)::int as free_cnt,
      (select count(*) from public.meetup_signups s where s.meetup_id = m.id and s.paid)::int      as paid_cnt,
      exists (select 1 from public.meetup_signups s where s.meetup_id = m.id and s.user_id = auth.uid()) as mine
    from public.meetups m
    where m.starts_at > now()
    order by m.starts_at
    limit 6
  ) x;
$$;
revoke all on function public.zone_upcoming_meetups() from public, anon;
grant execute on function public.zone_upcoming_meetups() to authenticated;

-- 4) 모임 신청
--    돌려주는 값: paid(유료로 신청) · free(선물 이용권으로 신청) · already · full · noticket · noprivate · closed · login
create or replace function public.zone_signup_meetup(mid bigint, cid bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare m record; tdy date := (now() at time zone 'Asia/Seoul')::date; pl text; active boolean; cnt int;
begin
  if auth.uid() is null then return 'login'; end if;
  select * into m from public.meetups where id = mid;
  if not found or m.starts_at <= now() then return 'closed'; end if;
  if exists (select 1 from public.meetup_signups where meetup_id = mid and user_id = auth.uid()) then return 'already'; end if;

  -- 지금 유효한 멤버십인지 · 어떤 멤버십인지
  select mm.plan, (mm.ends_on >= tdy) into pl, active from public.memberships mm where mm.user_id = auth.uid();
  active := coalesce(active, false);

  if m.kind = 'private' then
    -- 프라이빗: 활성 프라이빗 멤버만 · 정원 안에서 선착순
    if not (active and pl = 'private') then return 'noprivate'; end if;
    perform pg_advisory_xact_lock(hashtext('meetup_' || mid));
    select count(*) into cnt from public.meetup_signups where meetup_id = mid;
    if cnt >= m.cap then return 'full'; end if;
    insert into public.meetup_signups(meetup_id, user_id, paid) values (mid, auth.uid(), true);
    return 'paid';
  end if;

  -- 모임(meet): 유료 멤버는 정원과 상관없이 신청
  if active then
    insert into public.meetup_signups(meetup_id, user_id, paid) values (mid, auth.uid(), true);
    return 'paid';
  end if;

  -- 선물 이용권(launch)으로 신청: 정원 안에서 선착순
  if cid is null then
    select id into cid from public.coupons
      where user_id = auth.uid() and source = 'launch' and status = 'approved'
      order by created_at limit 1;
  end if;
  if cid is null then return 'noticket'; end if;
  perform pg_advisory_xact_lock(hashtext('meetup_' || mid));
  select count(*) into cnt from public.meetup_signups where meetup_id = mid and not paid;
  if cnt >= m.cap then return 'full'; end if;
  update public.coupons set status = 'used', used_at = now(), meetup_id = mid
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch';
  if not found then return 'noticket'; end if;
  insert into public.meetup_signups(meetup_id, user_id, paid, coupon_id) values (mid, auth.uid(), false, cid);
  return 'free';
end $$;
revoke all on function public.zone_signup_meetup(bigint, bigint) from public, anon;
grant execute on function public.zone_signup_meetup(bigint, bigint) to authenticated;

-- 5) 신청 취소 (아직 시작 안 한 모임만) — 선물 이용권으로 신청했으면 쿠폰을 되돌려 줘요
create or replace function public.zone_cancel_meetup(mid bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select * into s from public.meetup_signups where meetup_id = mid and user_id = auth.uid();
  if not found then return false; end if;
  if (select starts_at from public.meetups where id = mid) <= now() then return false; end if;
  delete from public.meetup_signups where id = s.id;
  if s.coupon_id is not null then
    update public.coupons set status = 'approved', used_at = null, meetup_id = null
      where id = s.coupon_id and user_id = auth.uid() and source = 'launch';
  end if;
  return true;
end $$;
revoke all on function public.zone_cancel_meetup(bigint) from public, anon;
grant execute on function public.zone_cancel_meetup(bigint) to authenticated;

-- 6) 정원이 '처음' 찬 순간을 한 번만 기록 — 그때 신청자에게만 '자리 확정' 메일을 보내요 (메일 함수가 이 칸을 찍어요)
alter table public.meetups add column if not exists filled_mailed_at timestamptz;
