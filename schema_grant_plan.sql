-- 멤버 시작: 회원이 고른 멤버십(모임 · 코칭 · 프라이빗) 그대로 30일 주기
-- 수파베이스 → SQL Editor 에 통째로 붙여 넣고 Run (여러 번 눌러도 괜찮아요)
create or replace function public.admin_grant_plan(target uuid, p text) returns date
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if p is null or p not in ('meet', 'coach', 'private') then raise exception 'bad plan'; end if;
  return public.zone_add_days_plan(target, 30, p);
end $$;
revoke all on function public.admin_grant_plan(uuid, text) from public, anon;
grant execute on function public.admin_grant_plan(uuid, text) to authenticated;
notify pgrst, 'reload schema';
select '완료' as "결과";
