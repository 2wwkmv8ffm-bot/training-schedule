-- 🩺 앱 오류 자동 알림 (여러 번 실행해도 안전)
-- 회원 폰에서 난 오류를 같은 것끼리 묶어서 한 줄로 모아요.
-- 회원 번호 · 이름 · 이메일 · 운동 기록은 저장하지 않아요. 90일 동안 다시 안 나면 저절로 지워져요.

create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  fp text not null unique,
  kind text not null check (kind in ('js', 'api', 'load', 'blank')),
  msg text not null, spot text not null default '', scr text not null default '',
  dev text not null default '', ver text not null default '',
  hits int not null default 1, people int not null default 1,
  first_at timestamptz not null default now(), last_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'done')),
  fixed_ver text not null default '',
  told int not null default 0, mailed_at timestamptz
);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from public, anon, authenticated;

-- 알릴 것인지: 새 오류는 한 번, 10명 · 100명이 되면 한 번씩 더. 파일을 못 받은 건 3명부터 (인터넷이 잠깐 끊긴 것일 수 있어서)
create or replace function public.zone_err_due(e public.app_errors) returns boolean
language sql immutable set search_path = public as $$
  select e.status = 'new' and (e.kind <> 'load' or e.people >= 3)
    and (e.told = 0 or (e.told < 10 and e.people >= 10) or (e.told < 100 and e.people >= 100))
$$;
revoke all on function public.zone_err_due(public.app_errors) from public, anon, authenticated;

-- 앱이 오류를 알려 와요 (로그인 화면이 고장 날 수도 있어서 로그인 전에도 받아요). true = 운영자에게 메일을 보낼 때
create or replace function public.zone_log_error(k text, m text, s text, scr text, dev text, v text, fresh boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare f text; n int := case when fresh then 1 else 0 end; r public.app_errors;
begin
  if k is null or k not in ('js', 'api', 'load', 'blank') then return false; end if;
  m := regexp_replace(left(coalesce(m, ''), 300), '[[:alnum:]_.+-]+@[[:alnum:]-]+\.[[:alnum:].]+', '(메일)', 'g');
  m := btrim(regexp_replace(regexp_replace(m, '[0-9]{7,}', '#', 'g'), '[[:cntrl:]]+', ' ', 'g'));
  if m = '' then return false; end if;
  s := left(coalesce(s, ''), 200); scr := left(coalesce(scr, ''), 40); dev := left(coalesce(dev, ''), 40);
  v := case when v ~ '^[0-9]{8,14}$' then v else '' end;
  f := md5(k || '|' || regexp_replace(m, '[0-9]+', '#', 'g') || '|' || split_part(s, ':', 1));
  perform pg_advisory_xact_lock(hashtext('zone_log_error'));
  delete from app_errors where last_at < now() - interval '90 days';
  if not exists (select 1 from app_errors a where a.fp = f)
     and ((select count(*) from app_errors a where a.first_at > now() - interval '1 hour') >= 40 or (select count(*) from app_errors) >= 500)
  then return false; end if;
  insert into app_errors as a (fp, kind, msg, spot, scr, dev, ver) values (f, k, m, s, zone_log_error.scr, zone_log_error.dev, v)
  on conflict (fp) do update set
    hits = case when a.status = 'done' and v >= a.fixed_ver then 1 else a.hits + 1 end,
    people = case when a.status = 'done' and v >= a.fixed_ver then 1 else a.people + n end,
    told = case when a.status = 'done' and v >= a.fixed_ver then 0 else a.told end,
    status = case when a.status = 'done' and v >= a.fixed_ver then 'new' else a.status end,
    spot = excluded.spot, scr = excluded.scr, dev = excluded.dev, ver = greatest(a.ver, excluded.ver), last_at = now()
  returning a.* into r;
  return exists (select 1 from app_errors a where zone_err_due(a)) and not exists (select 1 from app_errors a where a.mailed_at > now() - interval '30 minutes');
end $$;
revoke all on function public.zone_log_error(text, text, text, text, text, text, boolean) from public;
grant execute on function public.zone_log_error(text, text, text, text, text, text, boolean) to anon, authenticated;

-- 운영자: 목록 보기 · '고쳤어요' (새 버전에서 또 나면 다시 살아나요)
create or replace function public.admin_errors() returns setof public.app_errors
language sql stable security definer set search_path = public as $$
  select * from app_errors where zone_is_admin() order by status desc, last_at desc limit 100
$$;
create or replace function public.admin_error_done(eid bigint, v text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not zone_is_admin() then return false; end if;
  update app_errors set status = 'done', fixed_ver = greatest(ver, coalesce(v, '')) where id = eid;
  return found;
end $$;
revoke all on function public.admin_errors() from public, anon;
revoke all on function public.admin_error_done(bigint, text) from public, anon;
grant execute on function public.admin_errors() to authenticated;
grant execute on function public.admin_error_done(bigint, text) to authenticated;

-- 메일 함수만: 아직 안 알린 오류를 꺼내요 (30분에 한 번까지)
create or replace function public.zone_errors_to_mail() returns setof public.app_errors
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('zone_log_error'));
  if exists (select 1 from app_errors where mailed_at > now() - interval '30 minutes') then return; end if;
  return query update app_errors a set told = greatest(a.people, 1), mailed_at = now() where zone_err_due(a) returning a.*;
end $$;
revoke all on function public.zone_errors_to_mail() from public, anon, authenticated;
grant execute on function public.zone_errors_to_mail() to service_role;

notify pgrst, 'reload schema';
select '완료' as "결과";
