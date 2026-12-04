-- 📦 ZONE 서버 설계 내보내기 (읽기만 해요 · 아무것도 바꾸지 않아요)
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- 결과가 한 칸(schema_json)으로 나와요 → 결과 오른쪽 위 Export → CSV(또는 칸 내용 복사)로 Claude에게 보내 주세요.
-- Claude가 이 목록으로 schema_base.sql 을 만들고, 비밀 값(키 · 비밀번호)이 섞여 있지 않은지 확인한 뒤 저장소에 넣어요.
--
-- 담기는 것: public 표 · 칸 · 제약 · RLS 켜짐 여부 · 색인 · 정책 · 함수 · 트리거 · 권한, 사진 저장소(storage) 정책
-- 회원 데이터(글 · 이메일 · 기록)는 하나도 담기지 않아요.

with tbl as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
)
select json_build_object(
  'exported_at', now(),
  'sequences', (select json_agg(c.relname order by c.relname)
                from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and c.relkind = 'S'),
  'tables', (select json_agg(json_build_object(
      'name', t.relname,
      'rls', t.relrowsecurity,
      'columns', (select json_agg(json_build_object(
                    'name', a.attname,
                    'type', format_type(a.atttypid, a.atttypmod),
                    'not_null', a.attnotnull,
                    'default', pg_get_expr(d.adbin, d.adrelid)) order by a.attnum)
                  from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
                  where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped),
      'constraints', (select json_agg(json_build_object('name', k.conname, 'kind', k.contype, 'def', pg_get_constraintdef(k.oid)) order by k.conname)
                      from pg_constraint k where k.conrelid = t.oid)
    ) order by t.relname) from tbl t),
  'indexes', (select json_agg(pg_get_indexdef(i.indexrelid) order by i.indexrelid)
              from pg_index i join tbl t on t.oid = i.indrelid
              where not i.indisprimary and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid)),
  'functions', (select json_agg(pg_get_functiondef(p.oid) order by p.proname)
                from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.prokind = 'f'
                  and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  'triggers', (select json_agg(pg_get_triggerdef(g.oid) order by g.tgname)
               from pg_trigger g join tbl t on t.oid = g.tgrelid where not g.tgisinternal),
  'policies', (select json_agg(json_build_object(
                 'schema', p.schemaname, 'table', p.tablename, 'name', p.policyname,
                 'permissive', p.permissive, 'cmd', p.cmd, 'roles', p.roles,
                 'using', p.qual, 'check', p.with_check) order by p.schemaname, p.tablename, p.policyname)
               from pg_policies p where p.schemaname in ('public', 'storage')),
  'table_privileges', (select json_agg(json_build_object('table', table_name, 'role', grantee, 'privilege', privilege_type)
                         order by table_name, grantee, privilege_type)
                       from information_schema.role_table_grants
                       where table_schema = 'public' and grantee in ('anon', 'authenticated')),
  'column_privileges', (select json_agg(json_build_object('table', cp.table_name, 'column', cp.column_name, 'role', cp.grantee, 'privilege', cp.privilege_type))
                        from information_schema.column_privileges cp
                        where cp.table_schema = 'public' and cp.grantee in ('anon', 'authenticated')
                          and not exists (select 1 from information_schema.role_table_grants g
                                          where g.table_schema = 'public' and g.table_name = cp.table_name
                                            and g.grantee = cp.grantee and g.privilege_type = cp.privilege_type)),
  'function_privileges', (select json_agg(json_build_object('function', p.oid::regprocedure::text, 'role', r.rolname))
                          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          cross join (select rolname from pg_roles where rolname in ('anon', 'authenticated')) r
                          where n.nspname = 'public' and p.prokind = 'f'
                            and has_function_privilege(r.rolname, p.oid, 'execute')
                            and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  'buckets', (select json_agg(json_build_object('id', id, 'public', public, 'size_limit', file_size_limit, 'mime', allowed_mime_types))
              from storage.buckets)
) as schema_json;
