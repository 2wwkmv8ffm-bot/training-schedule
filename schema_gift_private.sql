-- 🎁 멤버십 선물하기에 프라이빗 코칭 추가 + 📢 공지 지키기
-- 수파베이스 → SQL Editor 에 통째로 붙여 넣고 Run (여러 번 눌러도 괜찮아요)

-- 1) 선물권 종류에 프라이빗을 넣어요
alter table public.gift_codes drop constraint if exists gift_codes_plan_check;
alter table public.gift_codes add constraint gift_codes_plan_check check (plan in ('meet', 'coach', 'private'));
create or replace function public.gift_buy(p text, payer_name text, m int default 1) returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gid bigint;
begin
  if uid is null then raise exception 'login'; end if;
  if p is null or p not in ('meet', 'coach', 'private') then raise exception 'bad plan'; end if;
  if m is null or m not in (1, 12) then raise exception 'bad months'; end if;
  perform pg_advisory_xact_lock(hashtext('gift_buy:' || uid::text));
  if (select count(*) from public.gift_codes where buyer = uid and status = 'new') >= 5 then return null; end if;
  insert into public.gift_codes(buyer, plan, days, payer) values (uid, p, case when m = 12 then 365 else 30 end, left(btrim(coalesce(payer_name, '')), 20)) returning id into gid;
  return gid;
end $$;
revoke all on function public.gift_buy(text, text, int) from public, anon;
grant execute on function public.gift_buy(text, text, int) to authenticated;

-- 2) '공지' 표시는 운영자만 바꿀 수 있어요
--    (회원이 앱을 거치지 않고 자기 글을 커뮤니티 맨 위 공지로 올리는 것을 막아요)
create or replace function public.zone_lock_notice() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or public.zone_is_admin() then return new; end if; -- 수파베이스 화면에서 직접 고칠 때와 운영자는 그대로
  if tg_op = 'INSERT' then new.notice_at := null; else new.notice_at := old.notice_at; end if;
  return new;
end $$;
drop trigger if exists trg_lock_notice on public.posts;
create trigger trg_lock_notice before insert or update on public.posts
  for each row execute function public.zone_lock_notice();

notify pgrst, 'reload schema';
select '완료' as "결과";
