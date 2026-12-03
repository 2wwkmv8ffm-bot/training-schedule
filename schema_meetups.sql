-- 📅 다음 모임 일정 · 🎟️ 가입 선물 모임 이용권 · 💎 멤버십 3단계 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- 1) 운영자가 '다음 모임 일정'(날짜 · 장소 · 할 운동)을 적어 두면, 이용권을 가진 회원이 그걸 보고 쓸지 정해요.
-- 2) 모임 이용권(가입 선물)은 운영자가 앱에서 정한 기간(예: 출시일부터 20일) 안에 가입한 사람에게 한 장씩 줘요.
--    기간을 정하기 전에는 아무에게도 주지 않아요.
-- 3) 멤버십 신청서에 어떤 멤버십(모임 · 코칭 · 프라이빗)을 골랐는지 남겨요.
-- 먼저 schema_referral.sql · schema_coupon_launch.sql 이 실행돼 있어야 해요.

-- 1) 모임 일정
create table if not exists public.meetups (
  id bigserial primary key,
  starts_at timestamptz not null,
  place text not null check (char_length(place) between 1 and 60),
  plan text not null default '' check (char_length(plan) <= 120),
  created_at timestamptz not null default now()
);
alter table public.meetups enable row level security;
drop policy if exists "meetups read" on public.meetups;
create policy "meetups read" on public.meetups for select to authenticated using (true);
drop policy if exists "meetups admin write" on public.meetups;
create policy "meetups admin write" on public.meetups for all to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));

-- 이용권을 어느 모임에 썼는지
alter table public.coupons add column if not exists meetup_id bigint references public.meetups(id) on delete set null;

-- 2) 가입 선물 기간 설정 (한 줄만) — 앱 → 나 → 운영자 카드에서 시작일 · 며칠 동안을 정해요
create table if not exists public.zone_settings (
  id int primary key default 1 check (id = 1),
  ticket_from date,
  ticket_days int check (ticket_days between 1 and 365),
  updated_at timestamptz not null default now()
);
insert into public.zone_settings (id) values (1) on conflict (id) do nothing;
alter table public.zone_settings enable row level security;
drop policy if exists "settings read" on public.zone_settings;
create policy "settings read" on public.zone_settings for select to authenticated using (true);
drop policy if exists "settings admin write" on public.zone_settings;
create policy "settings admin write" on public.zone_settings for update to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));

-- 가입 선물: 정한 기간(한국 날짜 시작일 0시 ~ 시작일+일수 0시) 안에 가입한 사람만, 한 사람당 한 장
create or replace function public.zone_claim_launch_coupon() returns bigint
language plpgsql security definer set search_path = public as $$
declare cid bigint; joined timestamptz; f date; n int;
begin
  if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch') then
    return null;
  end if;
  select ticket_from, ticket_days into f, n from public.zone_settings where id = 1;
  if f is null or n is null then return null; end if; -- 아직 기간을 안 정했어요
  select created_at into joined from auth.users where id = auth.uid();
  if joined is null then return null; end if;
  if joined < (f::timestamp at time zone 'Asia/Seoul') or joined >= ((f + n)::timestamp at time zone 'Asia/Seoul') then
    return null;
  end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (auth.uid(), 'launch', '가입 선물 · 모임 이용권', 'approved', now(), 1)
    returning id into cid;
  return cid;
end $$;
revoke all on function public.zone_claim_launch_coupon() from public, anon;
grant execute on function public.zone_claim_launch_coupon() to authenticated;

-- 이용권 쓰기: 아직 시작 안 한 모임 하나를 골라서 써요 (멤버십 날짜는 늘어나지 않아요)
create or replace function public.zone_use_meetup_ticket(cid bigint, mid bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not exists (select 1 from public.meetups where id = mid and starts_at > now()) then return false; end if;
  update public.coupons set status = 'used', used_at = now(), meetup_id = mid
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch'
    returning user_id into u;
  return u is not null;
end $$;
revoke all on function public.zone_use_meetup_ticket(bigint, bigint) from public, anon;
grant execute on function public.zone_use_meetup_ticket(bigint, bigint) to authenticated;

-- 3) 멤버십 신청서에 고른 멤버십
alter table public.membership_requests add column if not exists plan text not null default 'coach';
alter table public.membership_requests drop constraint if exists membership_requests_plan_check;
alter table public.membership_requests add constraint membership_requests_plan_check check (plan in ('meet', 'coach', 'private'));
