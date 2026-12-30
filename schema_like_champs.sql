-- ⚠️ 이 파일을 다시 실행했으면 schema_month_like_only.sql 도 이어서 실행해 주세요 (무료 혜택은 월간 좋아요 1등만 · 12/30 결정)
-- 🏅 배지 1등 = 쿠폰 1등 (같은 기준으로 세요) · 여러 번 실행해도 안전
-- schema_security_fix.sql 과 순서는 상관없어요 (1등 계산 함수 · 좋아요 시각 잠금은 두 파일에 똑같이 있어요).
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- 앱 화면의 오늘 · 주간 · 월간 · 전체 1등 배지와 팔로워 1등 배지를 서버가 쿠폰과 똑같은 규칙으로 정해요.
--  · 기간: 오늘 0시 / 이번 주 월요일 0시 / 이번 달 1일 0시부터 (한국 시간 · 쿠폰과 같은 달력 기준)
--  · 빼는 좋아요: 자기 글에 누른 것 · 누를 때 가입 7일이 안 됐던 계정 · 정지된 회원
--    (쿠폰 계산도 '누를 때 7일' 기준으로 같이 바꿔요 · 좋아요 누른 시각은 앱에서 바꿀 수 없게 잠가요)
--  · 빼는 글: 전체 공개가 아닌 글(친구 공개 · 나만 보기) · 숨겨진 글 · 스토리 · 운영자 · 정지된 회원
--  · 월간 1등은 팔로워 1등을 빼고 다음 사람 (쿠폰과 같아요)
-- 돌려주는 것은 글 번호 · 회원 번호 · 개수뿐이에요 (이메일 등은 없어요)

-- 1등 글 하나 (zone_top_liked 와 같은 규칙 + 글 번호까지)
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

-- 쿠폰 계산(zone_top_liked)도 같은 규칙으로
create or replace function public.zone_top_liked(t0 timestamptz, t1 timestamptz, skip uuid)
returns table (user_id uuid, cnt int)
language sql stable security definer set search_path = public as $$
  select t.user_id, t.cnt from public.zone_top_liked_post(t0, t1, skip) t
$$;
revoke all on function public.zone_top_liked(timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- 좋아요 누른 시각은 서버 시각으로 (앱에서 예전 날짜로 바꿔 넣지 못하게)
create or replace function public.zone_lock_like_time() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists trg_lock_like_time on public.post_likes;
create trigger trg_lock_like_time before insert or update on public.post_likes
  for each row execute function public.zone_lock_like_time();

create or replace function public.zone_like_champs() returns json
language plpgsql stable security definer set search_path = public as $$
declare
  now_kst timestamp := now() at time zone 'Asia/Seoul';
  d0 timestamp := date_trunc('day', now_kst);
  w0 timestamp := date_trunc('week', now_kst);
  m0 timestamp := date_trunc('month', now_kst);
  fu uuid; r record; res jsonb := '{}'::jsonb;
begin
  -- 💗 팔로워 1등 (쿠폰과 같은 규칙: 가입 7일 넘은 팔로워만 · 운영자 · 정지 회원 빼고)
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
  select * into r from public.zone_top_liked_post(m0 at time zone 'Asia/Seoul', (m0 + interval '1 month') at time zone 'Asia/Seoul', fu);
  if r.post_id is not null then res := res || jsonb_build_object('month', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  select * into r from public.zone_top_liked_post('2000-01-01'::timestamptz, now() + interval '7 days', null);
  if r.post_id is not null then res := res || jsonb_build_object('all', jsonb_build_object('post', r.post_id, 'user', r.user_id, 'n', r.cnt)); end if;
  return res::json;
end $$;
revoke all on function public.zone_like_champs() from public;
grant execute on function public.zone_like_champs() to anon, authenticated;

notify pgrst, 'reload schema';
