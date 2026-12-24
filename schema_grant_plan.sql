-- 멤버 시작: 회원이 고른 멤버십(모임 · 코칭 · 프라이빗)과 기간(1개월 = 30일 · 12개월 = 365일) 그대로
-- 수파베이스 → SQL Editor 에 통째로 붙여 넣고 Run (여러 번 눌러도 괜찮아요) · schema_gift_code.sql 에도 같은 내용이 들어 있어요
drop function if exists public.admin_grant_plan(uuid, text);
create or replace function public.admin_grant_plan(target uuid, p text, m int default 1) returns date
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if p is null or p not in ('meet', 'coach', 'private') then raise exception 'bad plan'; end if;
  if m is null or m not in (1, 12) then raise exception 'bad months'; end if;
  return public.zone_add_days_plan(target, case when m = 12 then 365 else 30 end, p);
end $$;
revoke all on function public.admin_grant_plan(uuid, text, int) from public, anon;
grant execute on function public.admin_grant_plan(uuid, text, int) to authenticated;
notify pgrst, 'reload schema';
select '완료' as "결과";
