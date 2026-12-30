-- ⚠️ 이 파일을 다시 실행했으면 schema_month_like_only.sql 도 이어서 실행해 주세요 (무료 혜택은 월간 좋아요 1등만 · 12/30 결정)
-- 🛠️ 출시 전 서버 마무리 (한 번에) — 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- 여러 번 실행해도 안전해요. 문제가 생기면 아무것도 바뀌지 않고 멈춰요.
-- 예전에 따로 있던 schema_qa_fix_1204.sql + schema_coupon_expiry.sql 을 합친 거예요 (둘은 따로 실행하지 않아도 돼요)
--
--  1) 탈퇴하면 훈련 일정 · 문진표 · 사진 파일까지 지우기 (지금은 남아 있어요)
--  2) 이미 탈퇴한 사람의 남은 훈련 일정 · 문진표 정리 (지금 회원 것은 건드리지 않아요)
--  3) 팔로워 1등 쿠폰은 운영자가 승인해야 쓸 수 있게
--  4) 글 시각 바꾸기 · 도배 막기 (댓글 10분에 30개 · 글 하루 30개)
--  5) 가입 선물(모임 체험)은 받은 날부터 6개월 안에만

begin;


-- 1) 탈퇴: 로그인 계정 + 계정과 연결 안 된 표(훈련 일정 · 문진표)까지
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.training_sessions where user_id = uid;
  delete from public.athlete_profiles where id = uid::text;
  -- auth.users 를 지우면 'on delete cascade' 로 연결된 표(글 · 기록 · 일지 · 팔로우 등)도 같이 지워져요
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 2) 이미 탈퇴한 사람의 남은 데이터 정리 (회원 데이터는 건드리지 않아요)
delete from public.training_sessions t where t.user_id is not null and not exists (select 1 from auth.users u where u.id = t.user_id);
delete from public.athlete_profiles p where p.id ~ '^[0-9a-f-]{36}$' and not exists (select 1 from auth.users u where u.id::text = p.id);

-- 3) 내가 올린 사진·영상 파일 이름 (탈퇴 전에 앱이 지워요)
create or replace function public.zone_my_media()
returns setof text language sql stable security definer set search_path = public, storage as $$
  select o.name from storage.objects o
  where o.bucket_id = 'media' and auth.uid() is not null
    and (o.owner_id = auth.uid()::text
      or o.name like 'posts/' || auth.uid()::text || '/%'
      or o.name like 'stories/' || auth.uid()::text || '/%'
      or o.name = 'avatars/' || auth.uid()::text || '.jpg'
      or exists (select 1 from public.activities a where a.user_id = auth.uid() and o.name like a.id::text || '/%'))
  limit 5000
$$;
revoke all on function public.zone_my_media() from public, anon;
grant execute on function public.zone_my_media() to authenticated;

-- 4) 팔로워 1등 쿠폰 (운영자 승인)
CREATE OR REPLACE FUNCTION public.zone_monthly_tick()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  now_kst timestamp := now() at time zone 'Asia/Seoul';
  month text := to_char(now_kst - interval '1 month', 'YYYY-MM');
  mon timestamp := date_trunc('week', now_kst);                    -- 이번 주 월요일 0시 (한국 시간)
  week text := to_char(mon - interval '7 days', 'IYYY-"W"IW');     -- 지난주 (예: 2026-W48)
  w0 timestamptz := (mon - interval '7 days') at time zone 'Asia/Seoul';
  w1 timestamptz := mon at time zone 'Asia/Seoul';
  m0 timestamptz; m1 timestamptz;
  fu uuid; fcnt int; lu uuid; lcnt int; cid bigint;
  out json[] := '{}';
begin
  if auth.uid() is null then return '[]'::json; end if;
  if exists (select 1 from public.coupons where period = month and source = 'likes')
     and exists (select 1 from public.coupons where period = month and source = 'followers')
     and exists (select 1 from public.coupons where period = week and source = 'likes') then return '[]'::json; end if;
  perform pg_advisory_xact_lock(hashtext('zone_tick'));
  m0 := (month || '-01')::timestamp at time zone 'Asia/Seoul';
  m1 := ((month || '-01')::date + interval '1 month')::timestamp at time zone 'Asia/Seoul';

  -- 👑 지난달 팔로워 1등 → 코칭 멤버십 1개월 쿠폰 (🛡️ 운영자 승인 후 사용 · 가짜 계정 막기)
  --    · 지난달에 '새로' 생긴 팔로워만 세요 (누적 X)
  --    · 팔로워 계정은 가입한 지 7일이 지났고, 운동 기록이 1개 이상 있는 '실제로 쓰는' 계정만
  select f.followee, count(*) into fu, fcnt
    from public.follows f join auth.users fu_u on fu_u.id::text = f.follower::text
    where f.created_at >= m0 and f.created_at < m1
      and f.followee not in (select user_id from public.app_admins)
      and f.followee not in (select user_id from public.banned_users)
      and f.follower::text not in (select user_id::text from public.banned_users)
      and fu_u.created_at < m1 - interval '7 days'
      and exists (select 1 from public.activities a where a.user_id::text = f.follower::text)
    group by f.followee order by count(*) desc, f.followee limit 1;
  if fu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, plan, days)
      values (fu, 'followers', month, '지난달 새 팔로워 ' || fcnt || '명', 'coach', 30) on conflict do nothing returning id into cid;
    if cid is not null then out := out || json_build_object('id', cid, 'action', 'review'); end if; -- 운영자가 확인하고 승인해요
  end if;

  -- ❤️ 지난달 좋아요 1등 (팔로워 1등이면 다음 사람) → 모임 멤버십 1개월 쿠폰 (운영자 승인)
  select t.user_id, t.cnt into lu, lcnt from public.zone_top_liked(m0, m1, fu) t;
  if lu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, plan, days)
      values (lu, 'likes', month, '글 좋아요 ' || lcnt || '개', 'meet', 30)
      on conflict do nothing returning id into cid;
    if cid is not null then out := out || json_build_object('id', cid, 'action', 'review'); end if;
  end if;

  -- ❤️ 지난주(월~일) 좋아요 1등 → 모임 멤버십 1개월 쿠폰 (운영자 승인)
  lu := null;
  select t.user_id, t.cnt into lu, lcnt from public.zone_top_liked(w0, w1, null) t;
  if lu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, plan, days)
      values (lu, 'likes', week, to_char(mon - interval '7 days', 'FMMM/FMDD') || '~' || to_char(mon - interval '1 day', 'FMMM/FMDD') || ' · 글 좋아요 ' || lcnt || '개', 'meet', 30)
      on conflict do nothing returning id into cid;
    if cid is not null then out := out || json_build_object('id', cid, 'action', 'review'); end if;
  end if;
  return to_json(out);
end $function$;
revoke all on function public.zone_monthly_tick() from public, anon;
grant execute on function public.zone_monthly_tick() to authenticated;

-- 5) 글 작성 시각은 서버 시각으로 고정 (만들 때 = 지금, 고칠 때 = 그대로)
create or replace function public.zone_post_time_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.created_at := now();
  else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists trg_post_time_guard on public.posts;
create trigger trg_post_time_guard before insert or update on public.posts
  for each row execute function public.zone_post_time_guard();

-- 6) 도배 막기 (정상 사용에는 걸리지 않는 넉넉한 한도)
create or replace function public.zone_recent_count(kind text, mins int)
returns int language sql stable security definer set search_path = public as $$
  select case kind
    when 'comment' then (select count(*)::int from public.post_comments c where c.user_id = auth.uid() and c.created_at > now() - make_interval(mins => mins))
    when 'post' then (select count(*)::int from public.posts p where p.user_id = auth.uid() and p.created_at > now() - make_interval(mins => mins))
    else 0 end
$$;
revoke all on function public.zone_recent_count(text, int) from public, anon;
grant execute on function public.zone_recent_count(text, int) to authenticated;
drop policy if exists "comment flood limit" on public.post_comments;
create policy "comment flood limit" on public.post_comments as restrictive for insert to authenticated
  with check (public.zone_recent_count('comment', 10) < 30);
drop policy if exists "post daily limit" on public.posts;
create policy "post daily limit" on public.posts as restrictive for insert to authenticated
  with check (public.zone_recent_count('post', 1440) < 30);

-- 7) 표 비우기(TRUNCATE) 권한 닫기 (앱은 쓰지 않아요)
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;

-- 8) 쿠폰에 '사용 기한' 칸
alter table public.coupons add column if not exists expires_at timestamptz;

-- 9) 이미 있는 가입 선물에 기한 채우기 (받은 날 + 6개월)
update public.coupons
  set expires_at = coalesce(decided_at, created_at) + interval '6 months'
  where source = 'launch' and expires_at is null;

-- 10) 앞으로 주는 가입 선물에 기한 넣기 (자동 지급)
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

-- 11) 운영자가 직접 주는 가입 선물에도 기한 넣기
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

-- 12) 모임 신청: 기한 지난 가입 선물은 못 쓰게 (expired) — 나머지 규칙은 schema_meetup_seats.sql 과 같아요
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

commit;

-- ✅ 확인: 아래 네 칸이 모두 true 로 나오면 끝
select
  exists (select 1 from pg_proc where proname = 'zone_my_media') as "탈퇴_사진까지",
  exists (select 1 from pg_policies where policyname = 'comment flood limit') as "도배_막기",
  position('승인' in pg_get_functiondef('public.zone_monthly_tick()'::regprocedure)) > 0 as "쿠폰_승인",
  position('expired' in pg_get_functiondef('public.zone_signup_meetup(bigint,bigint)'::regprocedure)) > 0
    and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'coupons' and column_name = 'expires_at') as "선물_6개월";
