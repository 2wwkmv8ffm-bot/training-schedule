-- ⚠️ 이 파일을 다시 실행했으면 schema_month_like_only.sql 도 이어서 실행해 주세요 (무료 혜택은 월간 좋아요 1등만 · 12/30 결정)
-- 🔒 ZONE 보안 점검 후 고치기 (2026-12-03) — 다른 SQL 파일을 모두 실행한 '다음에' 마지막으로 실행하세요
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run (여러 번 실행해도 안전해요)
--
-- 고치는 것
--   1) 이메일 찾기: 로그인 없이 남의 이메일 전체가 보이던 것 → 앞 두 글자만 보이게 (a***@gmail.com)
--   2) 사진 저장소: 로그인 없이 모든 파일 목록이 보이던 것 → 내 폴더만 볼 수 있게
--   3) 신고 숨김: 5명 → 10명, 신고자는 본인으로만, 가입 3일 안 된 계정의 신고는 세지 않아요 (가짜 계정으로 글 내리기 방지)
--   4) 1등 쿠폰: 팔로워 1등(매달) = 코칭 1개월 바로 사용 · 좋아요 1등(매주 1장 + 매달 1장) = 모임 멤버십 1개월(79,000원)
--      가입 7일 안 된 계정 · 정지된 계정의 팔로우 · 좋아요는 세지 않아요 (가짜 계정으로 1등 만들기 방지)
--   5) 쿠폰: 모임 이용권으로 멤버십을 못 받게 다시 고정 · 가입 선물이 두 장 생기지 않게
--   6) 정지 회원 목록: 정지 사유는 운영자만
--   7) 멤버십 신청: 한 사람 하루 3번까지 (메일 폭탄 방지)
--   8) 마일리지왕: 말이 안 되는 기록(한 번에 300km 넘게, 시속 72km 넘게)은 빼요
--   9) 게시물 작성 시각은 서버 시각으로만 (시각을 바꿔서 1등 쿠폰을 받는 것 막기)
--  10) 건의 · 멤버십 신청 시각도 서버 시각으로만 (시각을 바꿔서 '하루 몇 개' 제한을 피하는 것 막기)
--
-- ※ 좋아요 1등 계산 함수는 schema_like_champs.sql 과 똑같아서, 두 파일은 어떤 순서로 다시 실행해도 같은 결과예요.

-- 1) 이메일 찾기 — 가려서 돌려줘요 (예전 함수는 모양이 달라도 모두 지우고 새로 만들어요)
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'find_email' loop
    execute 'drop function ' || f.sig;
  end loop;
end $$;

create or replace function public.zone_mask_email(e text) returns text
language sql immutable as $$
  select case when e is null or position('@' in e) = 0 then null
    else left(split_part(e, '@', 1), case when length(split_part(e, '@', 1)) <= 2 then 1 else 2 end)
         || '***@' || split_part(e, '@', 2) end
$$;

create function public.find_email(p_nick text, p_tag text default null)
returns table (email text, tag text)
language sql stable security definer set search_path = public as $$
  select public.zone_mask_email(u.email::text) as email, t.tag
  from public.members m
  join auth.users u on u.id::text = m.id::text
  cross join lateral (select ((('x' || lpad(substr(replace(u.id::text, '-', ''), 1, 8), 16, '0'))::bit(64)::bigint % 9000) + 1000)::text as tag) t
  where m.nickname = btrim(coalesce(p_nick, ''))
    and (nullif(btrim(coalesce(p_tag, '')), '') is null or t.tag = btrim(p_tag))
  limit 5
$$;
revoke all on function public.find_email(text, text) from public;
grant execute on function public.find_email(text, text) to anon, authenticated;

-- 운영자인지 (로그인 안 한 사람도 안전하게 물어볼 수 있게 서버 함수로)
create or replace function public.zone_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins a where a.user_id = auth.uid())
$$;
grant execute on function public.zone_is_admin() to anon, authenticated;

-- 2) 사진 저장소 목록 — 내 폴더(내 글 · 내 스토리 · 내 프로필 사진 · 내 운동 사진)만 볼 수 있어요
--    공개 사진 주소로 사진을 보는 건 그대로 돼요 (게시물 사진이 안 보이는 일은 없어요)
drop policy if exists "media only own folder select" on storage.objects;
create policy "media only own folder select" on storage.objects as restrictive for select
  using (bucket_id <> 'media' or public.media_path_is_mine(name) or public.zone_is_admin());

-- 3) 신고 숨김 — 서로 다른 10명 (가입 3일 넘은 계정만 세요)
drop policy if exists "reports only as self" on public.post_reports;
create policy "reports only as self" on public.post_reports as restrictive for insert to authenticated
  with check (reporter::text = auth.uid()::text);

create or replace function public.auto_hide_reported() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(distinct r.reporter) from public.post_reports r
      join auth.users u on u.id::text = r.reporter::text
      where r.post_id = new.post_id and coalesce(r.handled, false) = false
        and u.created_at < now() - interval '3 days'
        and r.reporter::text not in (select user_id::text from public.banned_users)) >= 10 then
    insert into public.hidden_posts(post_id) values (new.post_id::text) on conflict do nothing;
  end if;
  return new;
end $$;

-- 4) 1등 쿠폰
--    👑 팔로워 1등 (매달 1장): 코칭 멤버십 1개월(99,000원) · 승인 없이 바로 사용
--    ❤️ 좋아요 1등 (매주 1장 + 매달 1장): 모임 멤버십 1개월(79,000원) · 운영자 승인 뒤 회원이 [사용하기]
--    팔로우 · 좋아요를 누른 계정이 그 기간 끝 기준 가입 7일이 넘고, 정지되지 않았을 때만 세요 (가짜 계정 방지)
--    내 글에 내가 누른 좋아요 · 운영자 · 정지 회원 · 숨긴 글 · 스토리는 빠져요

-- 쿠폰 · 멤버십에 '어떤 멤버십인지' (meet 모임 · coach 코칭 · private 프라이빗). 지금까지 것은 모두 코칭
alter table public.coupons add column if not exists plan text not null default 'coach';
alter table public.coupons drop constraint if exists coupons_plan_check;
alter table public.coupons add constraint coupons_plan_check check (plan in ('meet', 'coach', 'private'));
alter table public.memberships add column if not exists plan text not null default 'coach';
alter table public.memberships drop constraint if exists memberships_plan_check;
alter table public.memberships add constraint memberships_plan_check check (plan in ('meet', 'coach', 'private'));

create or replace function public.zone_plan_rank(p text) returns int
language sql immutable as $$ select case p when 'private' then 3 when 'coach' then 2 when 'meet' then 1 else 0 end $$;

-- 멤버십 n일 더하기 + 멤버십 종류 (이미 더 높은 멤버십을 쓰는 중이면 그 종류는 그대로 · 안에서만 쓰는 함수)
create or replace function public.zone_add_days_plan(target uuid, n int, p text) returns date
language plpgsql security definer set search_path = public as $$
declare d date; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  insert into public.memberships(user_id, ends_on, plan) values (target, today + n, coalesce(p, 'coach'))
  on conflict (user_id) do update set
    ends_on = greatest(public.memberships.ends_on, today) + n,
    plan = case when public.memberships.ends_on >= today
                 and public.zone_plan_rank(public.memberships.plan) >= public.zone_plan_rank(excluded.plan)
                then public.memberships.plan else excluded.plan end,
    updated_at = now()
  returning ends_on into d;
  return d;
end $$;
revoke all on function public.zone_add_days_plan(uuid, int, text) from public, anon, authenticated;

-- 그 기간에 좋아요를 가장 많이 받은 글 (동점이면 먼저 올린 글)
--   ⚠️ schema_like_champs.sql 에도 글자 하나 다르지 않게 똑같이 있어요 (어느 파일을 나중에 실행해도 같은 규칙이 되게)
--   · 전체 공개 글만 (1등 글은 모든 회원 화면에 보여야 해서요 · 친구 공개 글은 1등이 될 수 없어요)
--   · 빼는 좋아요: 자기 글에 누른 것 · '누를 때' 가입 7일이 안 됐던 계정 · 정지된 회원
create or replace function public.zone_top_liked_post(t0 timestamptz, t1 timestamptz, skip uuid)
returns table (post_id uuid, user_id uuid, cnt int)
language sql stable security definer set search_path = public as $$
  select p.id, p.user_id, count(l.*)::int
    from public.posts p join public.post_likes l on l.post_id = p.id
    join auth.users lk on lk.id::text = l.user_id::text
    where p.created_at >= t0 and p.created_at < t1
      and p.visibility = 'public'
      and coalesce(to_jsonb(p.media) ->> 0, '') not like 'stories/%'
      and p.id::text not in (select post_id from public.hidden_posts)
      and p.user_id not in (select user_id from public.app_admins)
      and p.user_id not in (select user_id from public.banned_users)
      and l.user_id::text not in (select user_id::text from public.banned_users)
      and l.user_id::text <> p.user_id::text
      and lk.created_at <= l.created_at - interval '7 days'
      and (skip is null or p.user_id <> skip)
    group by p.id, p.user_id, p.created_at order by count(l.*) desc, p.created_at limit 1
$$;
revoke all on function public.zone_top_liked_post(timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- 그 기간 좋아요 1등 글의 주인 (쿠폰 계산용 · 위와 같은 규칙)
create or replace function public.zone_top_liked(t0 timestamptz, t1 timestamptz, skip uuid)
returns table (user_id uuid, cnt int)
language sql stable security definer set search_path = public as $$
  select t.user_id, t.cnt from public.zone_top_liked_post(t0, t1, skip) t
$$;
revoke all on function public.zone_top_liked(timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- 좋아요 누른 시각은 서버 시각으로 (앱에서 예전 날짜로 바꿔 넣지 못하게 · schema_like_champs.sql 과 같아요)
create or replace function public.zone_lock_like_time() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists trg_lock_like_time on public.post_likes;
create trigger trg_lock_like_time before insert or update on public.post_likes
  for each row execute function public.zone_lock_like_time();

-- 이번 달 · 이번 주 쿠폰 계산을 이미 끝냈는지 기억 (1등이 없는 달에도 매번 다시 세지 않게)
create table if not exists public.zone_tick_done (
  k text primary key,
  at timestamptz not null default now()
);
alter table public.zone_tick_done enable row level security;
revoke all on public.zone_tick_done from public, anon, authenticated;

-- 이름은 예전 그대로 (앱이 하루 한 번 불러요): 지난달 · 지난주 1등 쿠폰을 만들어요 — 여러 번 불러도 한 번만 생겨요
create or replace function public.zone_monthly_tick() returns json
language plpgsql security definer set search_path = public as $$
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
  -- 지난달 · 지난주는 이미 끝난 기간이라 한 번 세면 결과가 바뀌지 않아요 → 셌으면 바로 끝내요
  if exists (select 1 from public.zone_tick_done where k = month || '|' || week) then return '[]'::json; end if;
  perform pg_advisory_xact_lock(hashtext('zone_tick'));
  if exists (select 1 from public.zone_tick_done where k = month || '|' || week) then return '[]'::json; end if;
  m0 := (month || '-01')::timestamp at time zone 'Asia/Seoul';
  m1 := ((month || '-01')::date + interval '1 month')::timestamp at time zone 'Asia/Seoul';

  -- 👑 지난달 팔로워 1등 → 코칭 멤버십 1개월 바로 사용
  select f.followee, count(*) into fu, fcnt
    from public.follows f join auth.users fu_u on fu_u.id::text = f.follower::text
    where f.followee not in (select user_id from public.app_admins)
      and f.followee not in (select user_id from public.banned_users)
      and f.follower::text not in (select user_id::text from public.banned_users)
      and fu_u.created_at < m1 - interval '7 days'
    group by f.followee order by count(*) desc, f.followee limit 1;
  if fu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, status, decided_at, used_at, plan, days)
      values (fu, 'followers', month, '팔로워 ' || fcnt || '명', 'used', now(), now(), 'coach', 30) on conflict do nothing returning id into cid;
    if cid is not null then
      perform public.zone_add_days_plan(fu, 30, 'coach');
      out := out || json_build_object('id', cid, 'action', 'auto');
    end if;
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
  insert into public.zone_tick_done(k) values (month || '|' || week) on conflict do nothing;
  return to_json(out);
end $$;
revoke all on function public.zone_monthly_tick() from public, anon;
grant execute on function public.zone_monthly_tick() to authenticated;

-- 예전 함수(운영자 결제 확인 · 선물 쿠폰 등)도 '코칭'으로 기록되게
create or replace function public.zone_add_days(target uuid, n int) returns date
language sql security definer set search_path = public as $$ select public.zone_add_days_plan(target, n, 'coach') $$;
revoke all on function public.zone_add_days(uuid, int) from public, anon, authenticated;
create or replace function public.zone_add_month(target uuid) returns date
language sql security definer set search_path = public as $$ select public.zone_add_days_plan(target, 30, 'coach') $$;
revoke all on function public.zone_add_month(uuid) from public, anon, authenticated;

-- 5) 쿠폰 — 멤버십 쿠폰 사용(모임 이용권은 안 돼요 · 쿠폰의 멤버십 종류대로) · 가입 선물은 한 사람 한 장 (동시에 눌러도)
create or replace function public.use_coupon(cid bigint) returns date
language plpgsql security definer set search_path = public as $$
declare u uuid; n int; pl text;
begin
  update public.coupons set status = 'used', used_at = now()
    where id = cid and user_id = auth.uid() and status = 'approved' and source <> 'launch'
    returning user_id, days, plan into u, n, pl;
  if u is null then return null; end if;
  return public.zone_add_days_plan(u, coalesce(n, 30), coalesce(pl, 'coach'));
end $$;
revoke all on function public.use_coupon(bigint) from public, anon;
grant execute on function public.use_coupon(bigint) to authenticated;

create or replace function public.zone_claim_launch_coupon() returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint; joined timestamptz; f date; n int;
begin
  if auth.uid() is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext('zone_launch_' || auth.uid()::text)); -- 두 번 동시에 눌러도 한 장만
  if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch') then
    return null;
  end if;
  select ticket_from, ticket_days into f, n from public.zone_settings where id = 1;
  if f is null or n is null then return null; end if;
  select created_at into joined from auth.users where id = auth.uid();
  if joined is null then return null; end if;
  if joined < (f::timestamp at time zone 'Asia/Seoul') or joined >= ((f + n)::timestamp at time zone 'Asia/Seoul') then
    return null;
  end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (auth.uid(), 'launch', '가입 선물 · 모임 이용권', 'approved', now(), 1)
    returning id into cid;
  return cid;
end $$;
revoke all on function public.zone_claim_launch_coupon() from public, anon;
grant execute on function public.zone_claim_launch_coupon() to authenticated;

-- 6) 정지 회원 목록 — 누구나 '아이디'만 읽고, 정지 사유(reason)는 못 읽어요
revoke select on public.banned_users from anon, authenticated;
grant select (user_id, banned_at) on public.banned_users to anon, authenticated;

-- 7) 멤버십 신청 — 한 사람 하루 3번까지
create or replace function public.zone_my_requests_today() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.membership_requests r
  where r.user_id = auth.uid() and r.created_at > now() - interval '1 day'
$$;
revoke all on function public.zone_my_requests_today() from public, anon;
grant execute on function public.zone_my_requests_today() to authenticated;
drop policy if exists "msreq daily limit" on public.membership_requests;
create policy "msreq daily limit" on public.membership_requests as restrictive for insert to authenticated
  with check (public.zone_my_requests_today() < 3);

-- 8) 마일리지왕 — 말이 안 되는 기록은 빼요
create or replace function public.zone_mileage_king() returns uuid
language sql security definer set search_path = public stable as $$
  select a.user_id
  from public.activities a
  where a.started_at >= date_trunc('month', now() at time zone 'Asia/Seoul')
    and a.started_at <  (date_trunc('month', now() at time zone 'Asia/Seoul') + interval '1 month')
    and coalesce(a.source, '') <> 'strava'
    and a.distance_m between 0 and 300000
    and coalesce(a.duration_s, 0) > 0
    and a.distance_m / a.duration_s <= 20
    and a.user_id not in (select user_id from public.app_admins)
    and a.user_id not in (select user_id from public.banned_users)
  group by a.user_id
  having coalesce(sum(a.distance_m), 0) > 0
  order by sum(a.distance_m) desc
  limit 1
$$;
revoke all on function public.zone_mileage_king() from public, anon;
grant execute on function public.zone_mileage_king() to authenticated;

notify pgrst, 'reload schema';

-- 9) 게시물 작성 시각은 서버 시각으로만 (시각을 '지난주'로 바꿔서 좋아요 1등 쿠폰을 받는 것 막기)
create or replace function public.zone_lock_post_time() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_at := now();
  else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists trg_lock_post_time on public.posts;
create trigger trg_lock_post_time before insert or update on public.posts
  for each row execute function public.zone_lock_post_time();

notify pgrst, 'reload schema';

-- 10) 건의 · 멤버십 신청 시각은 서버 시각으로만 ('하루 5개 · 하루 3번' 제한을 예전 날짜로 넣어서 피하지 못하게)
create or replace function public.zone_lock_created_at() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists trg_lock_feedback_time on public.feedback;
create trigger trg_lock_feedback_time before insert or update on public.feedback
  for each row execute function public.zone_lock_created_at();
drop trigger if exists trg_lock_msreq_time on public.membership_requests;
create trigger trg_lock_msreq_time before insert or update on public.membership_requests
  for each row execute function public.zone_lock_created_at();

notify pgrst, 'reload schema';
