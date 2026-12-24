-- 💎 멤버십 12개월 + 🎁 멤버십 선물권
-- 선물권: 선물하기(입금 확인 전) → 운영자가 입금 확인(코드가 만들어짐) → 받은 사람이 코드 등록 → 멤버십 시작
-- 수파베이스 → SQL Editor 에 통째로 붙여 넣고 Run (여러 번 눌러도 괜찮아요)

-- 1) 선물권. 코드는 입금을 확인하기 전에는 아예 없어요
create table if not exists public.gift_codes (
  id bigint generated always as identity primary key,
  buyer uuid references auth.users(id) on delete set null,   -- 산 사람이 탈퇴해도 받은 사람의 선물은 남아요
  plan text not null check (plan in ('meet', 'coach', 'private')),
  days int not null default 30 check (days between 1 and 366),
  payer text not null default '',                            -- 입금한 이름 (운영자가 통장과 맞춰 봐요)
  amount int,                                                -- 운영자가 확인한 금액
  code text unique,
  status text not null default 'new' check (status in ('new', 'paid', 'used', 'void')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  expires_on date,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  mailed_new_at timestamptz,
  mailed_paid_at timestamptz
);
create index if not exists gift_codes_buyer on public.gift_codes(buyer, id desc);
create index if not exists gift_codes_status on public.gift_codes(status);
alter table public.gift_codes enable row level security;
drop policy if exists gift_read on public.gift_codes;
create policy gift_read on public.gift_codes for select to authenticated
  using (buyer = (select auth.uid()) or exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));
-- 읽기만, 그것도 정해진 칸만 (누가 등록했는지 used_by 는 안 보여 줘요). 쓰기는 아래 함수로만 돼요
revoke all on public.gift_codes from public, anon, authenticated;
grant select (id, buyer, plan, days, payer, amount, code, status, created_at, paid_at, expires_on, used_at) on public.gift_codes to authenticated;

-- 2) 틀린 코드를 넣은 횟수 (한 시간에 10번까지 · 코드 맞히기 막기)
create table if not exists public.gift_tries (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
create index if not exists gift_tries_user on public.gift_tries(user_id, at);
alter table public.gift_tries enable row level security;
revoke all on public.gift_tries from public, anon, authenticated;

-- 3) 회원: '결제했어요' → 입금 확인을 기다리는 선물권 (기다리는 것은 한 사람 5장까지 · 1개월권 또는 12개월권)
drop function if exists public.gift_buy(text, text);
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

-- 4) 운영자: 입금 확인 → 코드 만들기 (헷갈리는 글자를 뺀 알파벳 12자리 · 확인한 날부터 1년)
create or replace function public.admin_gift_confirm(gid bigint, won int) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  loop
    c := translate(left(replace(gen_random_uuid()::text, '-', ''), 12), '0123456789abcdef', 'ACDEFHJKLMNPRTXY');
    exit when not exists (select 1 from public.gift_codes where code = c);
  end loop;
  update public.gift_codes set status = 'paid', code = c, amount = won, paid_at = now(),
      expires_on = ((now() at time zone 'Asia/Seoul')::date + interval '1 year')::date
    where id = gid and status = 'new';
  if not found then return (select code from public.gift_codes where id = gid and status = 'paid'); end if; -- 두 번 눌러도 처음 코드 그대로
  return c;
end $$;

-- 5) 운영자: 입금이 없거나 환불한 선물권 없애기 (이미 등록한 것은 안 돼요)
create or replace function public.admin_gift_void(gid bigint) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  update public.gift_codes set status = 'void' where id = gid and status in ('new', 'paid');
  return found;
end $$;

-- 6) 받은 사람: 코드 등록 → 그 자리에서 멤버십 시작 (한 코드는 한 번만)
--    같은 멤버십을 쓰는 중이면 끝나는 날 뒤에 이어지고, 다른 멤버십을 쓰는 중이면 끝난 뒤에 등록해요
create or replace function public.gift_redeem(c text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text := upper(regexp_replace(coalesce(c, ''), '[^A-Za-z]', '', 'g'));
  g public.gift_codes; m public.memberships; today date := (now() at time zone 'Asia/Seoul')::date; ends date;
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login'); end if;
  perform pg_advisory_xact_lock(hashtext('gift_try:' || uid::text)); -- 한꺼번에 여러 번 눌러도 횟수가 새지 않게
  delete from public.gift_tries where user_id = uid and at < now() - interval '1 day';
  if (select count(*) from public.gift_tries where user_id = uid and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'many');
  end if;
  select * into g from public.gift_codes where code = k and status in ('paid', 'used') for update;
  if not found then
    insert into public.gift_tries(user_id) values (uid);
    return jsonb_build_object('ok', false, 'reason', 'notfound');
  end if;
  if g.status = 'used' then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  if g.expires_on < today then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select * into m from public.memberships where user_id = uid for update;
  if found and m.ends_on >= today and m.plan <> g.plan then
    return jsonb_build_object('ok', false, 'reason', 'busy', 'ends_on', m.ends_on);
  end if;
  update public.gift_codes set status = 'used', used_by = uid, used_at = now() where id = g.id;
  ends := public.zone_add_days_plan(uid, g.days, g.plan);
  return jsonb_build_object('ok', true, 'plan', g.plan, 'days', g.days, 'ends_on', ends);
end $$;

revoke all on function public.gift_buy(text, text, int), public.admin_gift_confirm(bigint, int), public.admin_gift_void(bigint), public.gift_redeem(text) from public, anon;
grant execute on function public.gift_buy(text, text, int), public.admin_gift_confirm(bigint, int), public.admin_gift_void(bigint), public.gift_redeem(text) to authenticated;
-- 7) 내 멤버십 12개월: 신청서에 기간을 적어 두고, 운영자가 '멤버 시작'을 누르면 그 기간만큼 줘요
alter table public.membership_requests add column if not exists months int not null default 1;
alter table public.membership_requests drop constraint if exists membership_requests_months_check;
alter table public.membership_requests add constraint membership_requests_months_check check (months in (1, 12));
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
