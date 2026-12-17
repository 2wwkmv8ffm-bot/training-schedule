-- 📣 푸시 알림 기기 토큰 저장 (한 번만 실행 · 여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → New query → 전부 붙여 넣고 Run
-- 앱(아이폰·안드로이드)에서 로그인하면 기기의 푸시 토큰을 여기에 저장해요. 보내는 쪽(서버/Edge Function)이 이 토큰으로 알림을 보냅니다.

create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text,                       -- 'ios' | 'android' (보낼 때 APNs/FCM 구분용)
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
create index if not exists push_tokens_user_idx on public.push_tokens(user_id);

-- 내 토큰만 보고·저장·고치고·지울 수 있어요 (다른 사람 토큰은 접근 불가)
drop policy if exists "own tokens select" on public.push_tokens;
create policy "own tokens select" on public.push_tokens for select to authenticated using (user_id = auth.uid());
drop policy if exists "own tokens insert" on public.push_tokens;
create policy "own tokens insert" on public.push_tokens for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "own tokens update" on public.push_tokens;
create policy "own tokens update" on public.push_tokens for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own tokens delete" on public.push_tokens;
create policy "own tokens delete" on public.push_tokens for delete to authenticated using (user_id = auth.uid());
