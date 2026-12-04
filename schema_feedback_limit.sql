-- 💌 건의사항(의견 보내기) 마구 보내기 막기 · 여러 번 실행해도 안전
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- 바뀌는 것
--  ① 로그인한 회원만 보낼 수 있어요 (로그인 안 한 사람은 못 보내요)
--  ② 한 사람이 하루(한국 시간) 5개까지만 보낼 수 있어요
--  ③ 보낼 때 이름·상태를 남인 척 바꿔서 넣을 수 없어요 (항상 '새 글', 내 계정으로 저장)
-- 이미 받은 건의는 그대로 남아요.

-- 오늘(한국 시간) 내가 보낸 건의 개수
create or replace function public.zone_my_feedback_today() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.feedback
  where user_id = auth.uid()
    and created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.zone_my_feedback_today() from public, anon;
grant execute on function public.zone_my_feedback_today() to authenticated;

drop policy if exists "anyone can send" on public.feedback;
drop policy if exists "members send 5 a day" on public.feedback;
create policy "members send 5 a day" on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and status = 'new' and public.zone_my_feedback_today() < 5);

-- 로그인 안 한 사람(anon)은 건의 표를 아예 만질 수 없어요
revoke all on public.feedback from anon;

notify pgrst, 'reload schema';
