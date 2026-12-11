-- 📢 커뮤니티 공지 고정: 운영자가 글 하나를 커뮤니티 맨 위에 '공지'로 올려 둬요 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- 규칙:
--  · 공지는 한 번에 하나만 떠요 (새로 올리면 전에 올린 공지는 자동으로 내려가요)
--  · 올리기/내리기는 운영자(app_admins)만 할 수 있어요 (함수로만 — 직접 수정 금지)
--  · 공지로 올린 글은 모두에게 보이도록 공개(public)로 바꿔 둬요

-- 1) 글에 '공지로 올린 시각' 칸 (없으면 null = 공지 아님)
alter table public.posts add column if not exists notice_at timestamptz;

-- 2) 공지 올리기/내리기 — 운영자만
--    on_flag = true  : 다른 공지는 내리고, 이 글을 공지로 올리고 공개로 바꿔요
--    on_flag = false : 이 글의 공지를 내려요 (글 내용·공개 설정은 그대로)
create or replace function public.zone_set_notice(pid uuid, on_flag boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then return false; end if;
  if on_flag then
    update public.posts set notice_at = null where notice_at is not null and id <> pid; -- 한 번에 하나만
    update public.posts set notice_at = now(), visibility = 'public' where id = pid;
  else
    update public.posts set notice_at = null where id = pid;
  end if;
  return found;
end $$;
revoke all on function public.zone_set_notice(uuid, boolean) from public, anon;
grant execute on function public.zone_set_notice(uuid, boolean) to authenticated;
