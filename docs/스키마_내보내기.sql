-- 📦 ZONE 서버 설계 내보내기 (읽기만 해요 · 아무것도 바꾸지 않아요)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- 결과가 한 칸(schema_sql)으로 나와요 → 그 칸을 복사(또는 결과 오른쪽 위 Export → CSV)해서 Claude에게 붙여 넣어 주세요.
-- Claude가 비밀 값(키 · 비밀번호)이 섞여 있지 않은지 확인한 뒤 저장소에 schema_base.sql 로 넣어요.
--
-- 담기는 것: public 표 · 칸 · 제약 · RLS 켜짐 여부 · 정책 · 함수 · 트리거 · 권한, 사진 저장소(storage) 정책
-- 회원 데이터(글 · 이메일 · 기록)는 하나도 담기지 않아요.

with
tbl as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
seqs as (
  select string_agg('create sequence if not exists public.' || quote_ident(c.relname) || ';', E'\n' order by c.relname) as s
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'S'
),
tables as (
  select string_agg(
    'create table if not exists public.' || quote_ident(t.relname) || ' (' || E'\n  ' ||
    coalesce((select string_agg(quote_ident(a.attname) || ' ' || format_type(a.atttypid, a.atttypmod)
                       || case when a.attnotnull then ' not null' else '' end
                       || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), ''), E',\n  ' order by a.attnum)
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped), '')
    || coalesce(E',\n  ' || (select string_agg('constraint ' || quote_ident(k.conname) || ' ' || pg_get_constraintdef(k.oid), E',\n  ' order by k.conname)
                             from pg_constraint k where k.conrelid = t.oid and k.contype <> 'f'), '')
    || E'\n);'
    || case when t.relrowsecurity then E'\nalter table public.' || quote_ident(t.relname) || ' enable row level security;' else '' end,
    E'\n\n' order by t.relname) as s
  from tbl t
),
fks as (
  select string_agg('alter table public.' || quote_ident(t.relname) || ' add constraint ' || quote_ident(k.conname) || ' ' || pg_get_constraintdef(k.oid) || ';',
                    E'\n' order by t.relname, k.conname) as s
  from pg_constraint k join tbl t on t.oid = k.conrelid where k.contype = 'f'
),
idx as (
  select string_agg(pg_get_indexdef(i.indexrelid) || ';', E'\n' order by c.relname)
    as s
  from pg_index i join pg_class c on c.oid = i.indexrelid join tbl t on t.oid = i.indrelid
  where not i.indisprimary and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid)
),
pol as (
  select string_agg(
    'create policy ' || quote_ident(p.policyname) || ' on ' || quote_ident(p.schemaname) || '.' || quote_ident(p.tablename)
    || case when p.permissive = 'RESTRICTIVE' then ' as restrictive' else '' end
    || ' for ' || lower(p.cmd) || ' to ' || array_to_string(p.roles, ', ')
    || coalesce(' using (' || p.qual || ')', '') || coalesce(' with check (' || p.with_check || ')', '') || ';',
    E'\n' order by p.schemaname, p.tablename, p.policyname) as s
  from pg_policies p where p.schemaname in ('public', 'storage')
),
fn as (
  select string_agg(pg_get_functiondef(p.oid) || ';', E'\n\n' order by p.proname) as s
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') -- 확장 기능 함수는 빼요
),
trg as (
  select string_agg(pg_get_triggerdef(g.oid) || ';', E'\n' order by c.relname, g.tgname) as s
  from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and not g.tgisinternal
),
grt as (
  select string_agg('grant ' || privilege_type || ' on public.' || quote_ident(table_name) || ' to ' || grantee || ';', E'\n'
                    order by table_name, grantee, privilege_type) as s
  from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated')
),
fgrt as (
  select string_agg(distinct 'grant execute on function public.' || p.oid::regprocedure::text || ' to ' || r.rolname || ';', E'\n') as s
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join (select rolname from pg_roles where rolname in ('anon', 'authenticated')) r
  where n.nspname = 'public' and has_function_privilege(r.rolname, p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
),
bkt as (
  select string_agg(format('-- bucket %s: public=%s, size_limit=%s, mime=%s', id, public, file_size_limit, allowed_mime_types), E'\n') as s
  from storage.buckets
)
select concat_ws(E'\n\n',
  '-- ZONE 서버 설계 (수파베이스에서 ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || ' 에 내보냄) · 회원 데이터 없음',
  'set check_function_bodies = off; -- 함수끼리 서로 부르는 순서 때문에 (만들 때 검사 생략)',
  '-- ===== 일련번호 =====', (select s from seqs),
  '-- ===== 표 =====', (select s from tables),
  '-- ===== 표 연결 (외래키) =====', (select s from fks),
  '-- ===== 색인 =====', (select s from idx),
  '-- ===== 함수 =====', (select s from fn),
  '-- ===== 트리거 =====', (select s from trg),
  '-- ===== RLS 정책 (public · storage) =====', (select s from pol),
  '-- ===== 표 권한 =====', (select s from grt),
  '-- ===== 함수 권한 =====', (select s from fgrt),
  '-- ===== 사진 저장소 =====', (select s from bkt)
) as schema_sql;
