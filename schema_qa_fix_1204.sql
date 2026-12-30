-- ⚠️ 이 파일을 다시 실행했으면 schema_month_like_only.sql 도 이어서 실행해 주세요 (무료 혜택은 월간 좋아요 1등만 · 12/30 결정)
-- 🛠️ 출시 전 QA 수정 (2026-12-04) — 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- 여러 번 실행해도 안전해요. 문제가 생기면 아무것도 바뀌지 않고 멈춰요.
--
--  1) 회원 탈퇴 때 훈련 일정 · 문진표도 함께 지우기 (예전엔 남아 있었어요)
--  2) 이미 탈퇴한 사람의 남은 훈련 일정 · 문진표 정리
--  3) 앱이 탈퇴 전에 '내 사진·영상 파일 목록'을 받아 직접 지울 수 있게 (파일은 SQL로 지우면 실제 파일이 남아서 앱이 지워요)
--  4) 팔로워 1등 쿠폰: 지난달 '새' 팔로워만 · 실제로 쓰는 계정만 세고 · 운영자 승인 후 사용 (가짜 계정으로 받기 막기)
--  5) 글 작성 시각을 바꿔서 피드 맨 위에 고정하는 꼼수 막기
--  6) 도배 막기: 댓글 10분에 30개 · 글 하루 30개까지
--  7) 쓰지 않는 '표 비우기(TRUNCATE)' 권한 닫기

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

commit;

-- ✅ 확인: 아래가 모두 true 로 나오면 끝
select
  exists (select 1 from pg_proc where proname = 'zone_my_media') as "사진목록_함수",
  exists (select 1 from pg_trigger where tgname = 'trg_post_time_guard') as "작성시각_고정",
  exists (select 1 from pg_policies where policyname = 'comment flood limit') as "댓글_도배막기",
  position('승인' in pg_get_functiondef('public.zone_monthly_tick()'::regprocedure)) > 0 as "팔로워_승인방식";
