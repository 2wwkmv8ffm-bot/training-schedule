-- 📢 인앱 공지 (한 번만 실행 · 여러 번 실행해도 안전)
-- 수파베이스 → SQL Editor → New query → 전부 붙여 넣고 Run
-- 앱을 열면 여기 있는 '켜짐(active)' 공지를 읽어서 화면에 보여 줘요.
-- 공지를 쓰려면: 수파베이스 → Table Editor → notices → Insert row (또는 SQL). 운영자만 쓸 수 있어요(공개 쓰기 정책 없음).
--   title: 제목 / body: 내용(줄바꿈 가능) / link·link_label: 누르면 열 링크(선택) /
--   kind: info(기본)·update(새 기능)·warn(점검 등) / pinned: 켜면 '다시 안 보기' 없이 매번 보여 줘요 /
--   starts_at·ends_at: 보여 줄 기간(비우면 제한 없음) / active: 끄면 안 보여요.

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  link text,
  link_label text,
  kind text not null default 'info',        -- 'info' | 'update' | 'warn'
  active boolean not null default true,
  pinned boolean not null default false,     -- true면 닫아도 다음에 또 보여 줘요 (중요 공지·점검)
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
create index if not exists notices_active_idx on public.notices(active, created_at desc);

-- 공지는 누구나(로그인 전·후) 읽을 수 있어요. 단, 켜진(active) 공지만.
drop policy if exists "notices read" on public.notices;
create policy "notices read" on public.notices for select to anon, authenticated using (active = true);
-- ✍️ 작성·수정·삭제는 운영자만: 수파베이스 대시보드(service_role)로만 하고, 공개 쓰기 정책은 두지 않아요.
