-- 🎉 출시 기념 · 모임 1회 참여권 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- 2026-12-31까지 가입한 사람에게 '모임 1회 참여권'을 한 장 줘요.
-- 이 쿠폰은 유료 멤버십과 달라요: 월 1회 2시간 모임만, 딱 한 번 참여할 수 있어요.
-- (주 1회 코치 통화 · 카톡 자세 피드백은 포함되지 않아요.)
-- 멤버십 30일로는 절대 바뀌지 않게 막아 뒀어요.

-- 1) 쿠폰 종류에 'launch'(모임 참여권) 추가
alter table public.coupons drop constraint if exists coupons_source_check;
alter table public.coupons add constraint coupons_source_check
  check (source in ('referral', 'likes', 'followers', 'gift', 'launch'));

-- 2) 가입 혜택 받기: 2026-12-31까지 가입한 사람만, 한 사람당 한 장 (이미 있으면 그대로)
create or replace function public.zone_claim_launch_coupon() returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint; joined timestamptz;
begin
  -- 이미 받은 사람은 중복 지급하지 않아요
  if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch') then
    return null;
  end if;
  select created_at into joined from auth.users where id = auth.uid();
  if joined is null then return null; end if;
  -- 출시 기념 기간: 2026-12-31 23:59:59 (한국 시간)까지 가입한 사람만
  if joined >= (timestamp '2027-01-01 00:00:00' at time zone 'Asia/Seoul') then
    return null;
  end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (auth.uid(), 'launch', '출시 기념 · 모임 1회 참여권', 'approved', now(), 1)
    returning id into cid;
  return cid;
end $$;
revoke all on function public.zone_claim_launch_coupon() from public, anon;
grant execute on function public.zone_claim_launch_coupon() to authenticated;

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
