-- 🏠 예전에 올린 운동 경로에서 출발·도착 200m 지우기 (집 위치 보호 · 한 번만 실행 · 여러 번 실행해도 안전)
-- schema_security_fix.sql 다음에 실행하세요.
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
-- (route_trimmed 표시로 한 번 자른 기록은 다시 자르지 않아요)
--
-- 남에게 보이는 경로(activities.route)만 잘라요. 내 전체 경로는 activity_routes 에 그대로 남아서
-- 내 활동 화면에서는 예전처럼 전체 경로가 보여요. (전체 경로가 따로 없던 기록은 먼저 복사해 둬요)
-- 문제가 생기면 아무것도 바뀌지 않고 멈춰요.

create or replace function public.zone_trim_route(r jsonb, m float8 default 200) returns jsonb
language plpgsql immutable as $$
declare
  n int; i int; tot float8; d float8;
  la1 float8; lo1 float8; la2 float8; lo2 float8;
  cum float8[] := array[0::float8];
  outp jsonb := '[]'::jsonb;
begin
  if r is null or jsonb_typeof(r) <> 'array' then return r; end if;
  n := jsonb_array_length(r);
  if n < 3 then return r; end if;
  for i in 1 .. n - 1 loop
    la1 := (r -> (i - 1) ->> 0)::float8; lo1 := (r -> (i - 1) ->> 1)::float8;
    la2 := (r -> i ->> 0)::float8;       lo2 := (r -> i ->> 1)::float8;
    d := 2 * 6371000 * asin(sqrt(sin(radians(la2 - la1) / 2) ^ 2 + cos(radians(la1)) * cos(radians(la2)) * sin(radians(lo2 - lo1) / 2) ^ 2));
    cum := cum || (cum[i] + d); -- cum[i+1] = 0번 점부터 i번 점까지 거리
  end loop;
  tot := cum[n];
  if tot < m * 3 then return null; end if; -- 너무 짧은 경로는 아예 안 보여줘요 (앱과 같아요)
  for i in 0 .. n - 1 loop
    if cum[i + 1] >= m and cum[i + 1] <= tot - m then outp := outp || jsonb_build_array(r -> i); end if;
  end loop;
  return outp;
end $$;

do $$
declare t text; t2 text;
begin
  select data_type into t from information_schema.columns
    where table_schema = 'public' and table_name = 'activities' and column_name = 'route';
  select data_type into t2 from information_schema.columns
    where table_schema = 'public' and table_name = 'activity_routes' and column_name = 'route';
  if t not in ('json', 'jsonb') or t2 not in ('json', 'jsonb') then
    raise notice '경로 칸 형식이 json 이 아니라서 건너뛰어요 (activities: %, activity_routes: %)', t, t2;
    return;
  end if;
  -- ① 전체 경로가 따로 없는 기록은 먼저 activity_routes 에 복사 (내 화면용)
  execute format($q$
    insert into public.activity_routes (activity_id, user_id, route)
    select a.id, a.user_id, a.route::%s from public.activities a
    where a.route is not null
      and not exists (select 1 from public.activity_routes x where x.activity_id = a.id)$q$, t2);
  -- ② 남에게 보이는 경로는 앞뒤 200m를 잘라요 (한 번만: 자른 기록은 route_trimmed = true)
  alter table public.activities add column if not exists route_trimmed boolean not null default false;
  execute format($q$
    update public.activities set route = public.zone_trim_route(route::jsonb)::%s, route_trimmed = true
    where route is not null and not route_trimmed and coalesce(source, '') <> 'strava'$q$, t);
  update public.activities set route_trimmed = true where not route_trimmed;
  -- 앞으로 앱이 올리는 기록은 앱에서 이미 잘라서 올려요
  alter table public.activities alter column route_trimmed set default true;
end $$;
