-- 🗑️ [운영자용] 앱 없이 메일로 '계정 삭제 요청'이 왔을 때 — 수파베이스 SQL Editor 에서 써요
-- 먼저: 요청 메일이 '가입한 이메일 주소'에서 왔는지 확인하세요 (다른 주소면 처리하지 말고 가입 이메일로 다시 보내 달라고 답장)
-- 아래 두 곳의 '여기에@이메일.com' 을 요청한 사람의 가입 이메일로 바꿔요

-- ① 지워야 할 사진·영상 파일 목록 보기 → Storage → media 에서 이 파일(폴더)들을 지워요
select distinct o.name as 지울_파일
from storage.objects o, (select id from auth.users where email = '여기에@이메일.com') u
where o.bucket_id = 'media'
  and (o.owner_id = u.id::text
    or o.name like 'posts/' || u.id::text || '/%'
    or o.name like 'stories/' || u.id::text || '/%'
    or o.name = 'avatars/' || u.id::text || '.jpg'
    or exists (select 1 from public.activities a where a.user_id = u.id and o.name like a.id::text || '/%'))
order by 1;

-- ② 파일을 지운 다음, 아래를 실행하면 계정과 모든 데이터가 지워져요 (되돌릴 수 없어요)
do $$
declare uid uuid;
begin
  select id into uid from auth.users where email = '여기에@이메일.com';
  if uid is null then raise exception '그 이메일로 가입한 계정이 없어요'; end if;
  delete from public.training_sessions where user_id = uid;
  delete from public.athlete_profiles where id = uid::text;
  delete from auth.users where id = uid; -- 글·기록·일지·팔로우 등은 함께 지워져요
  raise notice '삭제했어요: %', uid;
end $$;
