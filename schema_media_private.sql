-- 🔒 사진·동영상 저장소 비공개로 바꾸기 (2026-12-05) — 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- ⚠️ 먼저 앱이 '서명 주소' 버전으로 라이브에 올라가 있어야 해요 (그 전에 실행하면 사진이 안 보여요)
-- 여러 번 실행해도 안전해요. 문제가 생기면 아무것도 바뀌지 않고 멈춰요.
--
--  바뀌는 것
--  · 사진 주소를 알아도, 그 글을 볼 수 있는 사람(나 · 전체공개 · 친구공개면 친구)만 열 수 있어요
--  · 프로필 사진은 지금처럼 누구나 볼 수 있어요
--  · 내 운동 기록에 붙인 사진은 나만 볼 수 있어요
--  · 되돌리기: update storage.buckets set public = true where id = 'media';

begin;

-- 1) 이 파일이 '내가 볼 수 있는 글'에 붙어 있나? (글 읽기 권한(RLS)을 그대로 따라요)
create or replace function public.zone_media_visible(path text)
returns boolean language sql stable security invoker set search_path = public as $$
  select path like 'avatars/%'
      or exists (select 1 from public.posts p where p.media ? path)
$$;
revoke all on function public.zone_media_visible(text) from public;
grant execute on function public.zone_media_visible(text) to anon, authenticated;

-- 글 사진 찾기를 빠르게
create index if not exists posts_media_gin on public.posts using gin (media);

-- 2) 파일 읽기 규칙: 내 파일 · 운영자 · 볼 수 있는 글의 파일 · 프로필 사진
drop policy if exists "media only own folder select" on storage.objects;
create policy "media only own folder select" on storage.objects as restrictive for select
  using (bucket_id <> 'media' or public.media_path_is_mine(name) or public.zone_is_admin() or public.zone_media_visible(name));

-- 3) 저장소를 비공개로 (공개 주소로는 더 이상 못 열어요)
update storage.buckets set public = false where id = 'media';

commit;

-- ✅ 확인: 아래가 모두 true 로 나오면 끝
select
  exists (select 1 from pg_proc where proname = 'zone_media_visible') as "볼수있는지_함수",
  (select not public from storage.buckets where id = 'media') as "저장소_비공개";
