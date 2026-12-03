-- 🎟️ 모임 이용권(가입 선물) 공통 설정 — 멤버십이 아닌 '모임 1회 참여권' 토대 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- ⚠️ 이 파일을 먼저 실행하고, 그다음 schema_meetups.sql 을 실행하세요.
-- '누가 이용권을 받는지(가입 선물 기간)'와 '모임 일정·사용'은 schema_meetups.sql 이 정해요.
-- 이 파일은: 쿠폰 종류에 'launch' 추가 · 멤버십 악용 방지 · 운영자 직접 보내기 함수.

-- 1) 쿠폰 종류에 'launch'(모임 참여권) 추가
alter table public.coupons drop constraint if exists coupons_source_check;
alter table public.coupons add constraint coupons_source_check
  check (source in ('referral', 'likes', 'followers', 'gift', 'launch'));

-- (가입 선물을 '누구에게 줄지'는 schema_meetups.sql 의 zone_claim_launch_coupon 이 정해요)

-- 3) 모임 참여권 사용: '사용함'으로만 표시해요 (멤버십 날짜는 늘어나지 않아요)
create or replace function public.zone_use_launch_coupon(cid bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  update public.coupons set status = 'used', used_at = now()
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch'
    returning user_id into u;
  return u is not null;
end $$;
revoke all on function public.zone_use_launch_coupon(bigint) from public, anon;
grant execute on function public.zone_use_launch_coupon(bigint) to authenticated;

-- 4) 🔒 안전장치: 멤버십용 use_coupon 은 모임 참여권(launch)을 받아들이지 않아요
--    (모임 참여권으로 멤버십 30일을 공짜로 얻는 걸 막아요)
create or replace function public.use_coupon(cid bigint) returns date
language plpgsql security definer set search_path = public as $$
declare u uuid; n int;
begin
  update public.coupons set status = 'used', used_at = now()
    where id = cid and user_id = auth.uid() and status = 'approved' and source <> 'launch'
    returning user_id, days into u, n;
  if u is null then return null; end if;
  return public.zone_add_days(u, coalesce(n, 30));
end $$;

-- 5) 운영자가 '모임 1회권'을 직접 보내기 (admin_give_coupon 의 모임권 버전)
--    멤버십이 아니라 모임 1회 참여권이라서 days 는 의미 없음(1로 둠).
create or replace function public.admin_give_launch_coupon(target uuid, why text) returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no user'; end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (target, 'launch', left(coalesce(nullif(btrim(why), ''), '출시 기념 · 모임 1회 참여권'), 60), 'approved', now(), 1)
    returning id into cid;
  return cid;
end $$;
revoke all on function public.admin_give_launch_coupon(uuid, text) from public, anon;
grant execute on function public.admin_give_launch_coupon(uuid, text) to authenticated;
