-- 💳 토스페이먼츠 정기결제(빌링) — 카드 한 번 등록 → 매달 자동 결제 (여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → 전부 붙여넣고 Run
-- ⚠️ 토스 '시크릿키'와 '빌링키'는 서버(Edge Function)에서만 다뤄요. 이 표의 billing_key 는 회원 앱에서 못 읽어요.

-- 1) 회원별 빌링키 (한 사람당 하나의 정기결제)
create table if not exists public.billing_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_key text not null,                       -- 토스에 넘기는 고객 식별자(회원마다 고정)
  billing_key  text not null,                       -- 🔒 토스 빌링키 (서버 전용 비밀)
  plan   text not null default 'coach' check (plan in ('meet','coach','private')),
  amount integer not null,                          -- 매달 청구 금액(원)
  status text not null default 'active' check (status in ('active','canceled','paused')),
  card_company text,                                -- 표시용 (예: 신한)
  card_last4   text,                                -- 표시용 (예: 1234)
  next_charge_on date,                              -- 다음 자동결제 예정일
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  canceled_at timestamptz
);
alter table public.billing_keys enable row level security;
-- 🔒 앱에서 직접 접근 금지 → 오직 Edge Function(service_role)만 읽고 써요. billing_key 유출 방지.
revoke all on public.billing_keys from anon, authenticated;

-- 회원이 볼 안전한 정보만 돌려주는 함수 (billing_key 는 절대 안 나감)
create or replace function public.my_billing() returns table(
  plan text, amount integer, status text, card_company text, card_last4 text, next_charge_on date, canceled_at timestamptz
) language sql security definer set search_path = public as $$
  select plan, amount, status, card_company, card_last4, next_charge_on, canceled_at
  from public.billing_keys where user_id = auth.uid()
$$;
revoke all on function public.my_billing() from anon;
grant execute on function public.my_billing() to authenticated;

-- 2) 결제 내역 (멱등: 같은 주문 두 번 결제 방지)
create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id text not null unique,                    -- 주문번호(고유) — 중복결제 차단
  amount integer not null,
  plan   text,
  status text not null check (status in ('done','failed','canceled')),
  approved_at timestamptz,
  error  text,
  created_at timestamptz not null default now()
);
alter table public.billing_payments enable row level security;
revoke all on public.billing_payments from anon;
-- 회원은 자기 결제내역만 읽기 (쓰기는 Edge Function service_role 만)
drop policy if exists "own payments read" on public.billing_payments;
create policy "own payments read" on public.billing_payments for select to authenticated
  using (user_id = auth.uid());

-- 3) (선택) 매일 자동청구 스케줄 — pg_cron + pg_net 확장이 켜져 있어야 함
--    <project-ref> 와 <CRON_SECRET> 을 실제 값으로 바꾼 뒤 주석을 풀어 Run 하세요.
--    (CRON_SECRET 은 Edge Function Secrets 에도 같은 값으로 넣어요)
-- select cron.schedule('zone-billing-daily', '5 0 * * *', $$
--   select net.http_post(
--     url := 'https://<project-ref>.functions.supabase.co/toss-billing',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
--     body := jsonb_build_object('action','charge-due')
--   );
-- $$);
