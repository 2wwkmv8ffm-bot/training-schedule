-- 🏆 무료 혜택은 '월간 좋아요 1등' 한 명만 (사용자 결정 12/30)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run · 여러 번 실행해도 안전해요
--
--  · 월간 좋아요 1등 → 모임 멤버십 1개월 쿠폰 (그대로 · 운영자가 승인해야 써요)
--  · 주간 좋아요 1등 → 쿠폰 없음 (배지는 그대로 보여요)
--  · 팔로워 1등     → 쿠폰 없음 (배지는 그대로 보여요)
--  · 이제 팔로워 1등도 월간 좋아요 1등이 될 수 있어요 (예전에는 쿠폰을 따로 받아서 뺐어요)
-- 이미 만들어진 쿠폰은 건드리지 않아요.
-- ⚠️ schema_launch_fix.sql · schema_like_champs.sql 을 다시 실행했으면 이 파일도 한 번 더 실행해 주세요.

begin;

-- 1) 매달 쿠폰: 지난달 좋아요 1등만
create or replace function public.zone_monthly_tick() returns json
language plpgsql security definer set search_path = public as $$
declare
  now_kst timestamp := now() at time zone 'Asia/Seoul';
  month text := to_char(now_kst - interval '1 month', 'YYYY-MM');
  m0 timestamptz; m1 timestamptz; lu uuid; lcnt int; cid bigint;
begin
  if auth.uid() is null then return '[]'::json; end if;
  if exists (select 1 from public.coupons where period = month and source = 'likes') then return '[]'::json; end if;
  perform pg_advisory_xact_lock(hashtext('zone_tick'));
  m0 := (month || '-01')::timestamp at time zone 'Asia/Seoul';
  m1 := ((month || '-01')::date + interval '1 month')::timestamp at time zone 'Asia/Seoul';
  select t.user_id, t.cnt into lu, lcnt from public.zone_top_liked(m0, m1, null) t;
  if lu is null then return '[]'::json; end if;
  insert into public.coupons(user_id, source, period, note, plan, days)
    values (lu, 'likes', month, '글 좋아요 ' || lcnt || '개', 'meet', 30)
    on conflict do nothing returning id into cid;
  if cid is null then return '[]'::json; end if;
  return json_build_array(json_build_object('id', cid, 'action', 'review')); -- 운영자가 확인하고 승인해요
end $$;
revoke all on function public.zone_monthly_tick() from public, anon;
grant execute on function public.zone_monthly_tick() to authenticated;

-- 2) 앱에 보이는 월간 1등 배지도 쿠폰과 똑같은 사람으로
create or replace function public.zone_like_champs() returns json
language plpgsql stable security definer set search_path = public as $$
declare
  now_kst timestamp := now() at time zone 'Asia/Seoul';
  d0 timestamp := date_trunc('day', now_kst);
  w0 timestamp := date_trunc('week', now_kst);
  m0 timestamp := date_trunc('month', now_kst);
  fu uuid; r record; res jsonb := '{}'::jsonb;
begin
  -- 💗 팔로워 1등 (배지만 있어요: 가입 7일 넘은 팔로워만 · 운영자 · 정지 회원 빼고)
  select f.followee into fu
    from public.follows f join auth.users u on u.id::text = f.follower::text
    where f.followee not in (select user_id from public.app_admins)
      and f.followee not in (select user_id from public.banned_users)
      and f.follower::text not in (select user_id::text from public.banned_users)
      and u.created_at < ((m0 + interval '1 month') at time zone 'Asia/Seoul') - interval '7 days'
    group by f.followee order by count(*) desc, f.followee limit 1;
  if fu is not null then res := res || jsonb_build_object('fol', jsonb_build_object('user', fu)); end if;

  select * into r from public.zone_top_liked_post(d0 at time zone 'Asia/Seoul', (d0 + interval '1 day') at time zone 'Asia/Seoul', null);
  if r.post_id is not null then res := res || jsonb_build_object('day', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  select * into r from public.zone_top_liked_post(w0 at time zone 'Asia/Seoul', (w0 + interval '7 days') at time zone 'Asia/Seoul', null);
  if r.post_id is not null then res := res || jsonb_build_object('week', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  select * into r from public.zone_top_liked_post(m0 at time zone 'Asia/Seoul', (m0 + interval '1 month') at time zone 'Asia/Seoul', null);
  if r.post_id is not null then res := res || jsonb_build_object('month', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  select * into r from public.zone_top_liked_post('2000-01-01'::timestamptz, now() + interval '7 days', null);
  if r.post_id is not null then res := res || jsonb_build_object('all', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  return res::json;
end $$;
revoke all on function public.zone_like_champs() from public;
grant execute on function public.zone_like_champs() to anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- 결과: 앞의 두 칸이 true 면 끝이에요. 마지막 칸은 예전 규칙으로 이미 생겨서 승인을 기다리는 쿠폰 수예요 (승인하지 않으면 아무 일도 없어요)
select
  pg_get_functiondef('public.zone_monthly_tick()'::regprocedure) not like '%followers%'
    and pg_get_functiondef('public.zone_monthly_tick()'::regprocedure) not like '%IYYY%' as "월간만 쿠폰",
  pg_get_functiondef('public.zone_like_champs()'::regprocedure) not like '%Seoul'', fu)%' as "배지도 같은 규칙",
  (select count(*) from public.coupons where status = 'pending' and (source = 'followers' or (source = 'likes' and period like '%W%'))) as "예전 규칙으로 대기 중";
