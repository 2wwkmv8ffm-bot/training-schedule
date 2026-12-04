-- 🗂️ ZONE 서버 설계 전체 (수파베이스에서 2026-12-03 11:10 에 내보낸 모습 · 회원 데이터 없음)
-- 쓰는 법: 수파베이스 프로젝트를 새로 만들어야 할 때, 빈 프로젝트의 SQL Editor 에서 이 파일 하나를 실행하면 같은 구조가 만들어져요.
-- ⚠️ 지금 쓰는 프로젝트에서는 실행하지 마세요 (이미 있는 정책 이름과 겹쳐서 오류가 나요). 기록 · 백업용이에요.
-- 다시 내보내려면 docs/스키마_내보내기.sql 을 실행해서 결과를 Claude에게 주세요.

set check_function_bodies = off; -- 함수끼리 서로 부르는 순서 때문에

-- ===== 일련번호 =====
create sequence if not exists public.coupons_id_seq;
create sequence if not exists public.email_log_id_seq;
create sequence if not exists public.meetups_id_seq;
create sequence if not exists public.membership_requests_id_seq;

-- ===== 표 =====
create table if not exists public.activities (
  id uuid not null default gen_random_uuid(),
  created_at timestamp with time zone not null default now(),
  started_at timestamp with time zone not null,
  sport text not null,
  title text,
  distance_m numeric,
  duration_s integer,
  rpe integer,
  route jsonb,
  splits jsonb,
  notes text,
  source text not null default 'gps'::text,
  session_id uuid,
  avg_hr integer,
  max_hr integer,
  hr_series jsonb,
  device text,
  user_id uuid default auth.uid(),
  visibility text not null default 'friends'::text,
  external_id text,
  route_trimmed boolean not null default true,
  constraint activities_pkey PRIMARY KEY (id),
  constraint activities_rpe_check CHECK (((rpe IS NULL) OR ((rpe >= 1) AND (rpe <= 10)))),
  constraint activities_sport_check CHECK ((sport = ANY (ARRAY['run'::text, 'bike'::text, 'swim'::text, 'walk'::text, 'tri'::text]))),
  constraint activities_strava_private CHECK (((source <> 'strava'::text) OR (visibility = 'private'::text))),
  constraint activities_visibility_check CHECK ((visibility = ANY (ARRAY['public'::text, 'friends'::text, 'private'::text])))
);
create table if not exists public.activity_routes (
  activity_id uuid not null,
  user_id uuid not null default auth.uid(),
  route jsonb not null,
  constraint activity_routes_pkey PRIMARY KEY (activity_id)
);
create table if not exists public.app_admins (
  user_id uuid not null,
  constraint app_admins_pkey PRIMARY KEY (user_id)
);
create table if not exists public.athlete_profiles (
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone not null default now(),
  constraint athlete_profiles_pkey PRIMARY KEY (id)
);
create table if not exists public.banned_users (
  user_id uuid not null,
  reason text,
  banned_at timestamp with time zone not null default now(),
  constraint banned_users_pkey PRIMARY KEY (user_id)
);
create table if not exists public.coupons (
  id bigint not null default nextval('coupons_id_seq'::regclass),
  user_id uuid not null,
  source text not null,
  period text,
  note text,
  status text not null default 'pending'::text,
  created_at timestamp with time zone not null default now(),
  decided_at timestamp with time zone,
  used_at timestamp with time zone,
  requested_at timestamp with time zone,
  mailed_request_at timestamp with time zone,
  mailed_at timestamp with time zone,
  days integer not null default 30,
  meetup_id bigint,
  plan text not null default 'coach'::text,
  constraint coupons_days_check CHECK (((days >= 1) AND (days <= 366))),
  constraint coupons_pkey PRIMARY KEY (id),
  constraint coupons_plan_check CHECK ((plan = ANY (ARRAY['meet'::text, 'coach'::text, 'private'::text]))),
  constraint coupons_source_check CHECK ((source = ANY (ARRAY['referral'::text, 'likes'::text, 'followers'::text, 'gift'::text, 'launch'::text]))),
  constraint coupons_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'used'::text])))
);
create table if not exists public.email_log (
  id bigint not null default nextval('email_log_id_seq'::regclass),
  who uuid,
  created_at timestamp with time zone not null default now(),
  constraint email_log_pkey PRIMARY KEY (id)
);
create table if not exists public.feedback (
  id uuid not null default gen_random_uuid(),
  created_at timestamp with time zone not null default now(),
  user_id uuid,
  nickname text,
  category text not null default '불편해요'::text,
  body text not null,
  device text,
  app_version text,
  status text not null default 'new'::text,
  constraint feedback_body_check CHECK (((char_length(body) >= 2) AND (char_length(body) <= 2000))),
  constraint feedback_pkey PRIMARY KEY (id)
);
create table if not exists public.follows (
  follower uuid not null,
  followee uuid not null,
  created_at timestamp with time zone not null default now(),
  constraint follows_check CHECK ((follower <> followee)),
  constraint follows_pkey PRIMARY KEY (follower, followee)
);
create table if not exists public.friendships (
  requester uuid not null default auth.uid(),
  addressee uuid not null,
  status text not null default 'pending'::text,
  created_at timestamp with time zone not null default now(),
  constraint friendships_check CHECK ((requester <> addressee)),
  constraint friendships_pkey PRIMARY KEY (requester, addressee),
  constraint friendships_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text])))
);
create table if not exists public.hidden_posts (
  post_id text not null,
  hidden_at timestamp with time zone not null default now(),
  constraint hidden_posts_pkey PRIMARY KEY (post_id)
);
create table if not exists public.journal (
  user_id uuid not null,
  date date not null,
  condition smallint,
  sleep numeric(3,1),
  fatigue smallint,
  soreness text[],
  rhr smallint,
  weight numeric(5,1),
  rpe smallint,
  workout text,
  body text,
  good text,
  next text,
  updated_at timestamp with time zone not null default now(),
  constraint journal_body_check CHECK ((char_length(body) <= 3000)),
  constraint journal_condition_check CHECK (((condition >= 1) AND (condition <= 5))),
  constraint journal_fatigue_check CHECK (((fatigue >= 1) AND (fatigue <= 5))),
  constraint journal_good_check CHECK ((char_length(good) <= 200)),
  constraint journal_next_check CHECK ((char_length(next) <= 200)),
  constraint journal_pkey PRIMARY KEY (user_id, date),
  constraint journal_rhr_check CHECK (((rhr >= 25) AND (rhr <= 150))),
  constraint journal_rpe_check CHECK (((rpe >= 1) AND (rpe <= 10))),
  constraint journal_sleep_check CHECK (((sleep >= (0)::numeric) AND (sleep <= (24)::numeric))),
  constraint journal_weight_check CHECK (((weight >= (20)::numeric) AND (weight <= (300)::numeric))),
  constraint journal_workout_check CHECK ((char_length(workout) <= 1000))
);
create table if not exists public.meetups (
  id bigint not null default nextval('meetups_id_seq'::regclass),
  starts_at timestamp with time zone not null,
  place text not null,
  plan text not null default ''::text,
  created_at timestamp with time zone not null default now(),
  constraint meetups_pkey PRIMARY KEY (id),
  constraint meetups_place_check CHECK (((char_length(place) >= 1) AND (char_length(place) <= 60))),
  constraint meetups_plan_check CHECK ((char_length(plan) <= 120))
);
create table if not exists public.members (
  id uuid not null,
  nickname text not null,
  sport text,
  created_at timestamp with time zone not null default now(),
  avatar_url text,
  notify_on boolean not null default true,
  constraint members_nick_len CHECK (((nickname IS NULL) OR (char_length(nickname) <= 30))) NOT VALID,
  constraint members_nickname_check CHECK (((char_length(nickname) >= 1) AND (char_length(nickname) <= 20))),
  constraint members_pkey PRIMARY KEY (id)
);
create table if not exists public.membership_requests (
  id bigint not null default nextval('membership_requests_id_seq'::regclass),
  user_id uuid not null default auth.uid(),
  name text not null,
  contact text not null,
  status text not null default 'new'::text,
  created_at timestamp with time zone not null default now(),
  mailed_at timestamp with time zone,
  plan text not null default 'coach'::text,
  constraint membership_requests_contact_check CHECK (((char_length(contact) >= 3) AND (char_length(contact) <= 60))),
  constraint membership_requests_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 30))),
  constraint membership_requests_pkey PRIMARY KEY (id),
  constraint membership_requests_plan_check CHECK ((plan = ANY (ARRAY['meet'::text, 'coach'::text, 'private'::text]))),
  constraint membership_requests_status_check CHECK ((status = ANY (ARRAY['new'::text, 'done'::text])))
);
create table if not exists public.memberships (
  user_id uuid not null,
  ends_on date not null,
  updated_at timestamp with time zone not null default now(),
  plan text not null default 'coach'::text,
  constraint memberships_pkey PRIMARY KEY (user_id),
  constraint memberships_plan_check CHECK ((plan = ANY (ARRAY['meet'::text, 'coach'::text, 'private'::text])))
);
create table if not exists public.notifications (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  actor_id uuid,
  kind text not null,
  post_id uuid,
  body text,
  read boolean not null default false,
  created_at timestamp with time zone not null default now(),
  constraint notifications_kind_check CHECK ((kind = ANY (ARRAY['like'::text, 'comment'::text]))),
  constraint notifications_pkey PRIMARY KEY (id)
);
create table if not exists public.post_comments (
  id uuid not null default gen_random_uuid(),
  post_id uuid not null,
  user_id uuid not null default auth.uid(),
  body text not null,
  created_at timestamp with time zone not null default now(),
  constraint comments_body_len CHECK ((char_length(body) <= 1000)) NOT VALID,
  constraint post_comments_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 500))),
  constraint post_comments_pkey PRIMARY KEY (id)
);
create table if not exists public.post_likes (
  post_id uuid not null,
  user_id uuid not null default auth.uid(),
  created_at timestamp with time zone not null default now(),
  constraint post_likes_pkey PRIMARY KEY (post_id, user_id)
);
create table if not exists public.post_reports (
  id uuid not null default gen_random_uuid(),
  post_id uuid,
  comment_id uuid,
  reporter uuid not null default auth.uid(),
  reason text not null,
  status text not null default 'new'::text,
  created_at timestamp with time zone not null default now(),
  handled boolean not null default false,
  constraint post_reports_pkey PRIMARY KEY (id),
  constraint post_reports_reason_check CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 300)))
);
create table if not exists public.posts (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  body text,
  media jsonb not null default '[]'::jsonb,
  activity_id uuid,
  visibility text not null default 'friends'::text,
  created_at timestamp with time zone not null default now(),
  pinned_at timestamp with time zone,
  constraint posts_body_check CHECK (((body IS NULL) OR (char_length(body) <= 1000))),
  constraint posts_body_len CHECK (((body IS NULL) OR (char_length(body) <= 2000))) NOT VALID,
  constraint posts_pkey PRIMARY KEY (id),
  constraint posts_visibility_check CHECK ((visibility = ANY (ARRAY['public'::text, 'friends'::text, 'private'::text])))
);
create table if not exists public.referrals (
  referee uuid not null,
  referrer uuid not null,
  coupon_id bigint,
  created_at timestamp with time zone not null default now(),
  constraint referrals_not_self CHECK ((referee <> referrer)),
  constraint referrals_pkey PRIMARY KEY (referee)
);
create table if not exists public.strava_tokens (
  user_id uuid not null,
  athlete_id bigint,
  athlete_name text,
  access_token text not null,
  refresh_token text not null,
  expires_at bigint not null,
  scope text,
  updated_at timestamp with time zone not null default now(),
  constraint strava_tokens_pkey PRIMARY KEY (user_id)
);
create table if not exists public.subscriptions (
  user_id uuid not null,
  plan text not null default 'free'::text,
  until timestamp with time zone,
  source text,
  updated_at timestamp with time zone not null default now(),
  constraint subscriptions_pkey PRIMARY KEY (user_id),
  constraint subscriptions_plan_check CHECK ((plan = ANY (ARRAY['free'::text, 'pro'::text])))
);
create table if not exists public.training_sessions (
  id uuid not null default gen_random_uuid(),
  created_at timestamp with time zone not null default now(),
  date date not null,
  start_time time without time zone,
  title text not null,
  category text not null default '기타'::text,
  duration_min integer,
  intensity text,
  notes text,
  completed boolean not null default false,
  user_id uuid default auth.uid(),
  constraint training_sessions_duration_min_check CHECK (((duration_min IS NULL) OR (duration_min >= 0))),
  constraint training_sessions_intensity_check CHECK (((intensity IS NULL) OR (intensity = ANY (ARRAY['낮음'::text, '보통'::text, '높음'::text])))),
  constraint training_sessions_pkey PRIMARY KEY (id)
);
create table if not exists public.user_blocks (
  blocker uuid not null default auth.uid(),
  blocked uuid not null,
  created_at timestamp with time zone not null default now(),
  constraint user_blocks_check CHECK ((blocker <> blocked)),
  constraint user_blocks_pkey PRIMARY KEY (blocker, blocked)
);
create table if not exists public.zone_settings (
  id integer not null default 1,
  ticket_from date,
  ticket_days integer,
  updated_at timestamp with time zone not null default now(),
  constraint zone_settings_id_check CHECK ((id = 1)),
  constraint zone_settings_pkey PRIMARY KEY (id),
  constraint zone_settings_ticket_days_check CHECK (((ticket_days >= 1) AND (ticket_days <= 365)))
);

-- ===== 표 연결 (외래키) =====
alter table public.activities add constraint activities_session_id_fkey FOREIGN KEY (session_id) REFERENCES training_sessions(id) ON DELETE SET NULL;
alter table public.activities add constraint activities_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.activity_routes add constraint activity_routes_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE;
alter table public.activity_routes add constraint activity_routes_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.app_admins add constraint app_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.banned_users add constraint banned_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.coupons add constraint coupons_meetup_id_fkey FOREIGN KEY (meetup_id) REFERENCES meetups(id) ON DELETE SET NULL;
alter table public.coupons add constraint coupons_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.feedback add constraint feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.follows add constraint follows_followee_fkey FOREIGN KEY (followee) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.follows add constraint follows_follower_fkey FOREIGN KEY (follower) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.friendships add constraint friendships_addressee_fkey FOREIGN KEY (addressee) REFERENCES members(id) ON DELETE CASCADE;
alter table public.friendships add constraint friendships_requester_fkey FOREIGN KEY (requester) REFERENCES members(id) ON DELETE CASCADE;
alter table public.journal add constraint journal_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.members add constraint members_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.membership_requests add constraint membership_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.memberships add constraint memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.notifications add constraint notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.notifications add constraint notifications_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.post_comments add constraint post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
alter table public.post_comments add constraint post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.post_likes add constraint post_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
alter table public.post_likes add constraint post_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.post_reports add constraint post_reports_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE;
alter table public.post_reports add constraint post_reports_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
alter table public.post_reports add constraint post_reports_reporter_fkey FOREIGN KEY (reporter) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.posts add constraint posts_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE SET NULL;
alter table public.posts add constraint posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.referrals add constraint referrals_referee_fkey FOREIGN KEY (referee) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.referrals add constraint referrals_referrer_fkey FOREIGN KEY (referrer) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.strava_tokens add constraint strava_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES members(id) ON DELETE CASCADE;
alter table public.subscriptions add constraint subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_blocks add constraint user_blocks_blocked_fkey FOREIGN KEY (blocked) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_blocks add constraint user_blocks_blocker_fkey FOREIGN KEY (blocker) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ===== 색인 =====
create index if not exists training_sessions_date_idx ON public.training_sessions USING btree (date);
create index if not exists activities_started_idx ON public.activities USING btree (started_at DESC);
create index if not exists activities_user_idx ON public.activities USING btree (user_id, started_at DESC);
create index if not exists posts_created_idx ON public.posts USING btree (created_at DESC);
create index if not exists posts_user_idx ON public.posts USING btree (user_id, created_at DESC);
create index if not exists post_comments_idx ON public.post_comments USING btree (post_id, created_at);
create index if not exists training_sessions_user_idx ON public.training_sessions USING btree (user_id, date);
create unique index if not exists activities_external_uidx ON public.activities USING btree (user_id, external_id) WHERE (external_id IS NOT NULL);
create index if not exists follows_followee_idx ON public.follows USING btree (followee);
create index if not exists posts_pinned_idx ON public.posts USING btree (user_id, pinned_at DESC) WHERE (pinned_at IS NOT NULL);
create index if not exists notifications_user_idx ON public.notifications USING btree (user_id, created_at DESC);
create index if not exists referrals_referrer_idx ON public.referrals USING btree (referrer);
create unique index if not exists coupons_one_per_month ON public.coupons USING btree (source, period) WHERE (source <> 'referral'::text);
create index if not exists email_log_who_time ON public.email_log USING btree (who, created_at);
create index if not exists email_log_time ON public.email_log USING btree (created_at);

-- ===== 함수 =====
CREATE OR REPLACE FUNCTION public.admin_decide_coupon(cid bigint, ok boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  update public.coupons set status = case when ok then 'approved' else 'rejected' end, decided_at = now()
    where id = cid and status = 'pending' returning user_id into u;
  return case when u is null then 'none' else 'ok' end;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_give_coupon(target uuid, why text, n integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cid bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no user'; end if;
  if n not in (30, 365) then raise exception 'days must be 30 or 365'; end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (target, 'gift', left(coalesce(nullif(btrim(why), ''), '운영자 선물'), 60), 'approved', now(), n)
    returning id into cid;
  return cid;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_give_coupon(target uuid, why text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cid bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no user'; end if;
  insert into public.coupons(user_id, source, note, status, decided_at)
    values (target, 'gift', left(coalesce(nullif(btrim(why), ''), '운영자 선물'), 60), 'approved', now())
    returning id into cid;
  return cid;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_give_launch_coupon(target uuid, why text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cid bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no user'; end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (target, 'launch', left(coalesce(nullif(btrim(why), ''), '출시 기념 · 모임 1회 참여권'), 60), 'approved', now(), 1)
    returning id into cid;
  return cid;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_grant_month(target uuid)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'admin only'; end if;
  return public.zone_add_month(target);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_member_stats()
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then json_build_object(
    'total', (select count(*) from auth.users),
    'confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'today', (select count(*) from auth.users where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')),
    'week', (select count(*) from auth.users where created_at >= now() - interval '7 days')
  ) else null end
$function$;

CREATE OR REPLACE FUNCTION public.are_friends(a uuid, b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(a = b, false) or exists (
    select 1 from public.friendships f
    where f.status = 'accepted' and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$function$;

CREATE OR REPLACE FUNCTION public.auto_hide_reported()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if (select count(distinct r.reporter) from public.post_reports r
      join auth.users u on u.id::text = r.reporter::text
      where r.post_id = new.post_id and coalesce(r.handled, false) = false
        and u.created_at < now() - interval '3 days'
        and r.reporter::text not in (select user_id::text from public.banned_users)) >= 10 then
    insert into public.hidden_posts(post_id) values (new.post_id::text) on conflict do nothing;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.delete_my_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  -- auth.users 를 지우면 'on delete cascade' 로 연결된 표(일지·팔로우 등)도 같이 지워져요
  delete from auth.users where id = uid;
end;
$function$;

CREATE OR REPLACE FUNCTION public.find_email(p_nick text, p_tag text DEFAULT NULL::text)
 RETURNS TABLE(email text, tag text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.zone_mask_email(u.email::text) as email, t.tag
  from public.members m
  join auth.users u on u.id::text = m.id::text
  cross join lateral (select ((('x' || lpad(substr(replace(u.id::text, '-', ''), 1, 8), 16, '0'))::bit(64)::bigint % 9000) + 1000)::text as tag) t
  where m.nickname = btrim(coalesce(p_nick, ''))
    and (nullif(btrim(coalesce(p_tag, '')), '') is null or t.tag = btrim(p_tag))
  limit 5
$function$;

CREATE OR REPLACE FUNCTION public.media_path_is_mine(path text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select auth.uid() is not null and (
    ((storage.foldername(path))[1] in ('posts', 'stories') and (storage.foldername(path))[2] = auth.uid()::text)
    or path = 'avatars/' || auth.uid()::text || '.jpg'
    or exists (select 1 from public.activities a where a.id::text = (storage.foldername(path))[1] and a.user_id = auth.uid())
  )
$function$;

CREATE OR REPLACE FUNCTION public.notify_add(p_post uuid, p_actor uuid, p_kind text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare owner uuid; on_ boolean;
begin
  select p.user_id into owner from public.posts p where p.id = p_post;
  if owner is null or owner = p_actor then return; end if;
  select coalesce(m.notify_on, true) into on_ from public.members m where m.id = owner;
  if on_ is false then return; end if;
  insert into public.notifications (user_id, actor_id, kind, post_id, body) values (owner, p_actor, p_kind, p_post, p_body);
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_comment_fn()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin perform public.notify_add(new.post_id, new.user_id, 'comment', left(new.body, 80)); return new; end; $function$;

CREATE OR REPLACE FUNCTION public.notify_like_fn()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin perform public.notify_add(new.post_id, new.user_id, 'like', null); return new; end; $function$;

CREATE OR REPLACE FUNCTION public.request_coupon(cid bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  update public.coupons set requested_at = now()
    where id = cid and user_id = auth.uid() and source = 'referral' and status = 'pending' and requested_at is null
    returning user_id into u;
  return u is not null;
end $function$;

CREATE OR REPLACE FUNCTION public.set_referrer(code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); c text; ids uuid[]; ref uuid; joined timestamptz; n int; cid bigint;
begin
  if me is null then return 'login'; end if;
  c := lower(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g'));
  if left(c, 1) = 'z' then c := substr(c, 2); end if;
  if c !~ '^[0-9a-f]{8}$' then return 'bad'; end if;
  if exists (select 1 from public.referrals where referee = me) then return 'already'; end if;
  select created_at into joined from auth.users where id = me;
  if joined is null or joined < now() - interval '7 days' then return 'late'; end if;
  select array_agg(id) into ids from auth.users where replace(id::text, '-', '') like c || '%';
  if ids is null or array_length(ids, 1) <> 1 then return 'notfound'; end if;
  ref := ids[1];
  if ref = me then return 'self'; end if;
  perform pg_advisory_xact_lock(hashtext(ref::text));
  insert into public.referrals(referee, referrer) values (me, ref) on conflict (referee) do nothing;
  if not found then return 'already'; end if;
  select count(*) into n from public.referrals where referrer = ref and coupon_id is null;
  if n >= 10 then
    insert into public.coupons(user_id, source, note) values (ref, 'referral', '친구 10명 초대') returning id into cid;
    update public.referrals set coupon_id = cid
      where referee in (select referee from public.referrals where referrer = ref and coupon_id is null order by created_at limit 10);
  end if;
  return 'ok';
end $function$;

CREATE OR REPLACE FUNCTION public.use_coupon(cid bigint)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid; n int; pl text;
begin
  update public.coupons set status = 'used', used_at = now()
    where id = cid and user_id = auth.uid() and status = 'approved' and source <> 'launch'
    returning user_id, days, plan into u, n, pl;
  if u is null then return null; end if;
  return public.zone_add_days_plan(u, coalesce(n, 30), coalesce(pl, 'coach'));
end $function$;

CREATE OR REPLACE FUNCTION public.zone_add_days(target uuid, n integer)
 RETURNS date
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select public.zone_add_days_plan(target, n, 'coach') $function$;

CREATE OR REPLACE FUNCTION public.zone_add_days_plan(target uuid, n integer, p text)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d date; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  insert into public.memberships(user_id, ends_on, plan) values (target, today + n, coalesce(p, 'coach'))
  on conflict (user_id) do update set
    ends_on = greatest(public.memberships.ends_on, today) + n,
    plan = case when public.memberships.ends_on >= today
                 and public.zone_plan_rank(public.memberships.plan) >= public.zone_plan_rank(excluded.plan)
                then public.memberships.plan else excluded.plan end,
    updated_at = now()
  returning ends_on into d;
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.zone_add_month(target uuid)
 RETURNS date
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select public.zone_add_days_plan(target, 30, 'coach') $function$;

CREATE OR REPLACE FUNCTION public.zone_claim_launch_coupon()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cid bigint; joined timestamptz; f date; n int;
begin
  if auth.uid() is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext('zone_launch_' || auth.uid()::text)); -- 두 번 동시에 눌러도 한 장만
  if exists (select 1 from public.coupons where user_id = auth.uid() and source = 'launch') then
    return null;
  end if;
  select ticket_from, ticket_days into f, n from public.zone_settings where id = 1;
  if f is null or n is null then return null; end if;
  select created_at into joined from auth.users where id = auth.uid();
  if joined is null then return null; end if;
  if joined < (f::timestamp at time zone 'Asia/Seoul') or joined >= ((f + n)::timestamp at time zone 'Asia/Seoul') then
    return null;
  end if;
  insert into public.coupons(user_id, source, note, status, decided_at, days)
    values (auth.uid(), 'launch', '가입 선물 · 모임 이용권', 'approved', now(), 1)
    returning id into cid;
  return cid;
end $function$;

CREATE OR REPLACE FUNCTION public.zone_is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select auth.uid() is not null and exists (select 1 from public.app_admins a where a.user_id = auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.zone_mask_email(e text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when e is null or position('@' in e) = 0 then null
    else left(split_part(e, '@', 1), case when length(split_part(e, '@', 1)) <= 2 then 1 else 2 end)
         || '***@' || split_part(e, '@', 2) end
$function$;

CREATE OR REPLACE FUNCTION public.zone_mileage_king()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select a.user_id
  from public.activities a
  where a.started_at >= date_trunc('month', now() at time zone 'Asia/Seoul')
    and a.started_at <  (date_trunc('month', now() at time zone 'Asia/Seoul') + interval '1 month')
    and coalesce(a.source, '') <> 'strava'
    and a.distance_m between 0 and 300000
    and coalesce(a.duration_s, 0) > 0
    and a.distance_m / a.duration_s <= 20
    and a.user_id not in (select user_id from public.app_admins)
    and a.user_id not in (select user_id from public.banned_users)
  group by a.user_id
  having coalesce(sum(a.distance_m), 0) > 0
  order by sum(a.distance_m) desc
  limit 1
$function$;

CREATE OR REPLACE FUNCTION public.zone_monthly_tick()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  now_kst timestamp := now() at time zone 'Asia/Seoul';
  month text := to_char(now_kst - interval '1 month', 'YYYY-MM');
  mon timestamp := date_trunc('week', now_kst);                    -- 이번 주 월요일 0시 (한국 시간)
  week text := to_char(mon - interval '7 days', 'IYYY-"W"IW');     -- 지난주 (예: 2026-W48)
  w0 timestamptz := (mon - interval '7 days') at time zone 'Asia/Seoul';
  w1 timestamptz := mon at time zone 'Asia/Seoul';
  m0 timestamptz; m1 timestamptz;
  fu uuid; fcnt int; lu uuid; lcnt int; cid bigint;
  out json[] := '{}';
begin
  if auth.uid() is null then return '[]'::json; end if;
  if exists (select 1 from public.coupons where period = month and source = 'likes')
     and exists (select 1 from public.coupons where period = month and source = 'followers')
     and exists (select 1 from public.coupons where period = week and source = 'likes') then return '[]'::json; end if;
  perform pg_advisory_xact_lock(hashtext('zone_tick'));
  m0 := (month || '-01')::timestamp at time zone 'Asia/Seoul';
  m1 := ((month || '-01')::date + interval '1 month')::timestamp at time zone 'Asia/Seoul';

  -- 👑 지난달 팔로워 1등 → 코칭 멤버십 1개월 바로 사용
  select f.followee, count(*) into fu, fcnt
    from public.follows f join auth.users fu_u on fu_u.id::text = f.follower::text
    where f.followee not in (select user_id from public.app_admins)
      and f.followee not in (select user_id from public.banned_users)
      and f.follower::text not in (select user_id::text from public.banned_users)
      and fu_u.created_at < m1 - interval '7 days'
    group by f.followee order by count(*) desc, f.followee limit 1;
  if fu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, status, decided_at, used_at, plan, days)
      values (fu, 'followers', month, '팔로워 ' || fcnt || '명', 'used', now(), now(), 'coach', 30) on conflict do nothing returning id into cid;
    if cid is not null then
      perform public.zone_add_days_plan(fu, 30, 'coach');
      out := out || json_build_object('id', cid, 'action', 'auto');
    end if;
  end if;

  -- ❤️ 지난달 좋아요 1등 (팔로워 1등이면 다음 사람) → 모임 멤버십 1개월 쿠폰 (운영자 승인)
  select t.user_id, t.cnt into lu, lcnt from public.zone_top_liked(m0, m1, fu) t;
  if lu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, plan, days)
      values (lu, 'likes', month, '글 좋아요 ' || lcnt || '개', 'meet', 30)
      on conflict do nothing returning id into cid;
    if cid is not null then out := out || json_build_object('id', cid, 'action', 'review'); end if;
  end if;

  -- ❤️ 지난주(월~일) 좋아요 1등 → 모임 멤버십 1개월 쿠폰 (운영자 승인)
  lu := null;
  select t.user_id, t.cnt into lu, lcnt from public.zone_top_liked(w0, w1, null) t;
  if lu is not null then
    cid := null;
    insert into public.coupons(user_id, source, period, note, plan, days)
      values (lu, 'likes', week, to_char(mon - interval '7 days', 'FMMM/FMDD') || '~' || to_char(mon - interval '1 day', 'FMMM/FMDD') || ' · 글 좋아요 ' || lcnt || '개', 'meet', 30)
      on conflict do nothing returning id into cid;
    if cid is not null then out := out || json_build_object('id', cid, 'action', 'review'); end if;
  end if;
  return to_json(out);
end $function$;

CREATE OR REPLACE FUNCTION public.zone_my_requests_today()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select count(*)::int from public.membership_requests r
  where r.user_id = auth.uid() and r.created_at > now() - interval '1 day'
$function$;

CREATE OR REPLACE FUNCTION public.zone_plan_rank(p text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select case p when 'private' then 3 when 'coach' then 2 when 'meet' then 1 else 0 end $function$;

CREATE OR REPLACE FUNCTION public.zone_top_liked(t0 timestamp with time zone, t1 timestamp with time zone, skip uuid)
 RETURNS TABLE(user_id uuid, cnt integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.user_id, count(l.*)::int
    from public.posts p join public.post_likes l on l.post_id = p.id
    join auth.users lk on lk.id::text = l.user_id::text
    where p.created_at >= t0 and p.created_at < t1
      and coalesce(to_jsonb(p.media) ->> 0, '') not like 'stories/%'
      and p.id::text not in (select post_id from public.hidden_posts)
      and p.user_id not in (select user_id from public.app_admins)
      and p.user_id not in (select user_id from public.banned_users)
      and l.user_id::text not in (select user_id::text from public.banned_users)
      and l.user_id::text <> p.user_id::text
      and lk.created_at < t1 - interval '7 days'
      and (skip is null or p.user_id <> skip)
    group by p.id, p.user_id, p.created_at order by count(l.*) desc, p.created_at limit 1
$function$;

CREATE OR REPLACE FUNCTION public.zone_trim_route(r jsonb, m double precision DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.zone_use_launch_coupon(cid bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  update public.coupons set status = 'used', used_at = now()
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch'
    returning user_id into u;
  return u is not null;
end $function$;

CREATE OR REPLACE FUNCTION public.zone_use_meetup_ticket(cid bigint, mid bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  if not exists (select 1 from public.meetups where id = mid and starts_at > now()) then return false; end if;
  update public.coupons set status = 'used', used_at = now(), meetup_id = mid
    where id = cid and user_id = auth.uid() and status = 'approved' and source = 'launch'
    returning user_id into u;
  return u is not null;
end $function$;

-- ===== 트리거 =====
CREATE TRIGGER notify_comment AFTER INSERT ON public.post_comments FOR EACH ROW EXECUTE FUNCTION notify_comment_fn();
CREATE TRIGGER notify_like AFTER INSERT ON public.post_likes FOR EACH ROW EXECUTE FUNCTION notify_like_fn();
CREATE TRIGGER trg_auto_hide_reported AFTER INSERT ON public.post_reports FOR EACH ROW EXECUTE FUNCTION auto_hide_reported();

-- ===== RLS 켜기 =====
alter table public.activities enable row level security;
alter table public.activity_routes enable row level security;
alter table public.app_admins enable row level security;
alter table public.athlete_profiles enable row level security;
alter table public.banned_users enable row level security;
alter table public.coupons enable row level security;
alter table public.email_log enable row level security;
alter table public.feedback enable row level security;
alter table public.follows enable row level security;
alter table public.friendships enable row level security;
alter table public.hidden_posts enable row level security;
alter table public.journal enable row level security;
alter table public.meetups enable row level security;
alter table public.members enable row level security;
alter table public.membership_requests enable row level security;
alter table public.memberships enable row level security;
alter table public.notifications enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_reports enable row level security;
alter table public.posts enable row level security;
alter table public.referrals enable row level security;
alter table public.strava_tokens enable row level security;
alter table public.subscriptions enable row level security;
alter table public.training_sessions enable row level security;
alter table public.user_blocks enable row level security;
alter table public.zone_settings enable row level security;

-- ===== RLS 정책 =====
create policy "act delete" on public.activities for delete to authenticated
  using ((user_id = auth.uid()));
create policy "act insert" on public.activities for insert to authenticated
  with check ((user_id = auth.uid()));
create policy "act read" on public.activities for select to anon, authenticated
  using (((user_id = auth.uid()) OR (visibility = 'public'::text) OR ((visibility = 'friends'::text) AND are_friends(user_id, auth.uid()))));
create policy "act update" on public.activities for update to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "routes own" on public.activity_routes for all to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "admins public read" on public.app_admins for select to authenticated
  using (true);
create policy "admins read self" on public.app_admins for select to public
  using ((auth.uid() = user_id));
create policy "prof own delete" on public.athlete_profiles for delete to authenticated
  using ((id = (auth.uid())::text));
create policy "prof own insert" on public.athlete_profiles for insert to authenticated
  with check ((id = (auth.uid())::text));
create policy "prof own read" on public.athlete_profiles for select to authenticated
  using ((id = (auth.uid())::text));
create policy "prof own update" on public.athlete_profiles for update to authenticated
  using ((id = (auth.uid())::text))
  with check ((id = (auth.uid())::text));
create policy "admins ban users" on public.banned_users for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "admins unban users" on public.banned_users for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "anyone reads bans" on public.banned_users for select to public
  using (true);
create policy "coupon read own" on public.coupons for select to authenticated
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "admin update" on public.feedback for update to public
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "anyone can send" on public.feedback for insert to anon, authenticated
  with check (((user_id IS NULL) OR (user_id = auth.uid())));
create policy "read own or admin" on public.feedback for select to public
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "follows delete own" on public.follows for delete to authenticated
  using ((follower = auth.uid()));
create policy "follows insert own" on public.follows for insert to authenticated
  with check ((follower = auth.uid()));
create policy "follows read" on public.follows for select to authenticated
  using (true);
create policy "friends accept" on public.friendships for update to authenticated
  using ((addressee = auth.uid()))
  with check (((addressee = auth.uid()) AND (status = 'accepted'::text)));
create policy "friends ask" on public.friendships for insert to authenticated
  with check (((requester = auth.uid()) AND (status = 'pending'::text)));
create policy "friends read" on public.friendships for select to authenticated
  using (((auth.uid() = requester) OR (auth.uid() = addressee)));
create policy "friends remove" on public.friendships for delete to authenticated
  using (((auth.uid() = requester) OR (auth.uid() = addressee)));
create policy "admins unhide posts" on public.hidden_posts for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "anyone reads hidden posts" on public.hidden_posts for select to public
  using (true);
create policy "journal own" on public.journal for all to public
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "meetups admin write" on public.meetups for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))))
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "meetups read" on public.meetups for select to authenticated
  using (true);
create policy "members insert" on public.members for insert to authenticated
  with check ((id = auth.uid()));
create policy "members read" on public.members for select to authenticated
  using (true);
create policy "members update" on public.members for update to authenticated
  using ((id = auth.uid()))
  with check ((id = auth.uid()));
create policy "msreq admin update" on public.membership_requests for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))))
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "msreq daily limit" on public.membership_requests as restrictive for insert to authenticated
  with check ((zone_my_requests_today() < 3));
create policy "msreq insert own" on public.membership_requests for insert to authenticated
  with check (((user_id = auth.uid()) AND (status = 'new'::text)));
create policy "msreq read own" on public.membership_requests for select to authenticated
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "ms read own" on public.memberships for select to authenticated
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "notif delete own" on public.notifications for delete to authenticated
  using ((user_id = auth.uid()));
create policy "notif read own" on public.notifications for select to authenticated
  using ((user_id = auth.uid()));
create policy "notif update own" on public.notifications for update to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "banned cannot comment" on public.post_comments as restrictive for insert to authenticated
  with check ((NOT (EXISTS ( SELECT 1
   FROM banned_users b
  WHERE (b.user_id = auth.uid())))));
create policy "comments add" on public.post_comments for insert to authenticated
  with check (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_comments.post_id)))));
create policy "comments admin delete" on public.post_comments for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "comments read" on public.post_comments for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_comments.post_id))));
create policy "comments remove" on public.post_comments for delete to authenticated
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = post_comments.post_id) AND (p.user_id = auth.uid()))))));
create policy "likes add" on public.post_likes for insert to authenticated
  with check (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_likes.post_id)))));
create policy "likes read" on public.post_likes for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_likes.post_id))));
create policy "likes remove" on public.post_likes for delete to authenticated
  using ((user_id = auth.uid()));
create policy "admins read reports" on public.post_reports for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "admins update reports" on public.post_reports for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))))
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "report admin read" on public.post_reports for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "report admin update" on public.post_reports for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "report insert own" on public.post_reports for insert to authenticated
  with check ((reporter = auth.uid()));
create policy "reports only as self" on public.post_reports as restrictive for insert to authenticated
  with check (((reporter)::text = (auth.uid())::text));
create policy "admins delete posts" on public.posts for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "banned cannot post" on public.posts as restrictive for insert to authenticated
  with check ((NOT (EXISTS ( SELECT 1
   FROM banned_users b
  WHERE (b.user_id = auth.uid())))));
create policy "posts admin delete" on public.posts for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "posts delete" on public.posts for delete to authenticated
  using ((user_id = auth.uid()));
create policy "posts insert" on public.posts for insert to authenticated
  with check ((user_id = auth.uid()));
create policy "posts read" on public.posts for select to authenticated
  using (((user_id = auth.uid()) OR (visibility = 'public'::text) OR ((visibility = 'friends'::text) AND are_friends(user_id, auth.uid()))));
create policy "posts update" on public.posts for update to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "ref read own" on public.referrals for select to authenticated
  using (((referrer = auth.uid()) OR (referee = auth.uid()) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "sub admin all" on public.subscriptions for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))))
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "sub read own" on public.subscriptions for select to authenticated
  using ((user_id = auth.uid()));
create policy "ts own delete" on public.training_sessions for delete to authenticated
  using ((user_id = auth.uid()));
create policy "ts own insert" on public.training_sessions for insert to authenticated
  with check ((user_id = auth.uid()));
create policy "ts own read" on public.training_sessions for select to authenticated
  using ((user_id = auth.uid()));
create policy "ts own update" on public.training_sessions for update to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "blocks own" on public.user_blocks for all to authenticated
  using ((blocker = auth.uid()))
  with check ((blocker = auth.uid()));
create policy "settings admin write" on public.zone_settings for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))))
  with check ((EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid()))));
create policy "settings read" on public.zone_settings for select to authenticated
  using (true);
create policy "media delete" on storage.objects for delete to authenticated
  using (((bucket_id = 'media'::text) AND (owner_id = (auth.uid())::text)));
create policy "media only own folder delete" on storage.objects as restrictive for delete to public
  using (((bucket_id <> 'media'::text) OR media_path_is_mine(name) OR (EXISTS ( SELECT 1
   FROM app_admins a
  WHERE (a.user_id = auth.uid())))));
create policy "media only own folder insert" on storage.objects as restrictive for insert to public
  with check (((bucket_id <> 'media'::text) OR media_path_is_mine(name)));
create policy "media only own folder select" on storage.objects as restrictive for select to public
  using (((bucket_id <> 'media'::text) OR media_path_is_mine(name) OR zone_is_admin()));
create policy "media only own folder update" on storage.objects as restrictive for update to public
  using (((bucket_id <> 'media'::text) OR media_path_is_mine(name)))
  with check (((bucket_id <> 'media'::text) OR media_path_is_mine(name)));
create policy "media read" on storage.objects for select to anon, authenticated
  using ((bucket_id = 'media'::text));
create policy "media update" on storage.objects for update to authenticated
  using (((bucket_id = 'media'::text) AND (owner_id = (auth.uid())::text)));
create policy "media upload" on storage.objects for insert to authenticated
  with check ((bucket_id = 'media'::text));

-- ===== 표 권한 (anon = 로그인 안 한 사람 · authenticated = 로그인한 회원) =====
revoke all on public.activities from anon;
revoke all on public.activities from authenticated;
revoke all on public.activity_routes from anon;
revoke all on public.activity_routes from authenticated;
revoke all on public.app_admins from anon;
revoke all on public.app_admins from authenticated;
revoke all on public.athlete_profiles from anon;
revoke all on public.athlete_profiles from authenticated;
revoke all on public.banned_users from anon;
revoke all on public.banned_users from authenticated;
revoke all on public.coupons from anon;
revoke all on public.coupons from authenticated;
revoke all on public.email_log from anon;
revoke all on public.email_log from authenticated;
revoke all on public.feedback from anon;
revoke all on public.feedback from authenticated;
revoke all on public.follows from anon;
revoke all on public.follows from authenticated;
revoke all on public.friendships from anon;
revoke all on public.friendships from authenticated;
revoke all on public.hidden_posts from anon;
revoke all on public.hidden_posts from authenticated;
revoke all on public.journal from anon;
revoke all on public.journal from authenticated;
revoke all on public.meetups from anon;
revoke all on public.meetups from authenticated;
revoke all on public.members from anon;
revoke all on public.members from authenticated;
revoke all on public.membership_requests from anon;
revoke all on public.membership_requests from authenticated;
revoke all on public.memberships from anon;
revoke all on public.memberships from authenticated;
revoke all on public.notifications from anon;
revoke all on public.notifications from authenticated;
revoke all on public.post_comments from anon;
revoke all on public.post_comments from authenticated;
revoke all on public.post_likes from anon;
revoke all on public.post_likes from authenticated;
revoke all on public.post_reports from anon;
revoke all on public.post_reports from authenticated;
revoke all on public.posts from anon;
revoke all on public.posts from authenticated;
revoke all on public.referrals from anon;
revoke all on public.referrals from authenticated;
revoke all on public.strava_tokens from anon;
revoke all on public.strava_tokens from authenticated;
revoke all on public.subscriptions from anon;
revoke all on public.subscriptions from authenticated;
revoke all on public.training_sessions from anon;
revoke all on public.training_sessions from authenticated;
revoke all on public.user_blocks from anon;
revoke all on public.user_blocks from authenticated;
revoke all on public.zone_settings from anon;
revoke all on public.zone_settings from authenticated;
grant references, select, trigger, truncate on public.activities to anon;
grant delete, insert, references, select, trigger, truncate, update on public.activities to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.activity_routes to anon;
grant delete, insert, references, select, trigger, truncate, update on public.activity_routes to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.app_admins to anon;
grant delete, insert, references, select, trigger, truncate, update on public.app_admins to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.athlete_profiles to authenticated;
grant delete, insert, references, trigger, truncate, update on public.banned_users to anon;
grant delete, insert, references, trigger, truncate, update on public.banned_users to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.coupons to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.feedback to anon;
grant delete, insert, references, select, trigger, truncate, update on public.feedback to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.follows to anon;
grant delete, insert, references, select, trigger, truncate, update on public.follows to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.friendships to anon;
grant delete, insert, references, select, trigger, truncate, update on public.friendships to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.hidden_posts to anon;
grant delete, insert, references, select, trigger, truncate, update on public.hidden_posts to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.journal to anon;
grant delete, insert, references, select, trigger, truncate, update on public.journal to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.meetups to anon;
grant delete, insert, references, select, trigger, truncate, update on public.meetups to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.members to anon;
grant delete, insert, references, select, trigger, truncate, update on public.members to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.membership_requests to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.memberships to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.notifications to anon;
grant delete, insert, references, select, trigger, truncate, update on public.notifications to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.post_comments to anon;
grant delete, insert, references, select, trigger, truncate, update on public.post_comments to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.post_likes to anon;
grant delete, insert, references, select, trigger, truncate, update on public.post_likes to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.post_reports to anon;
grant delete, insert, references, select, trigger, truncate, update on public.post_reports to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.posts to anon;
grant delete, insert, references, select, trigger, truncate, update on public.posts to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.referrals to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.subscriptions to anon;
grant delete, insert, references, select, trigger, truncate, update on public.subscriptions to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.training_sessions to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.user_blocks to anon;
grant delete, insert, references, select, trigger, truncate, update on public.user_blocks to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.zone_settings to anon;
grant delete, insert, references, select, trigger, truncate, update on public.zone_settings to authenticated;
grant select (banned_at) on public.banned_users to anon;
grant select (user_id) on public.banned_users to anon;
grant select (banned_at) on public.banned_users to authenticated;
grant select (user_id) on public.banned_users to authenticated;

-- ===== 함수 권한 (여기 없는 함수는 서버 안에서만 써요) =====
-- 먼저 모두 막고, 필요한 것만 열어요
do $$ declare f record; begin for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' loop execute 'revoke all on function ' || f.sig || ' from public, anon, authenticated'; end loop; end $$;
grant execute on function public.admin_decide_coupon(bigint,boolean) to authenticated;
grant execute on function public.admin_give_coupon(uuid,text) to authenticated;
grant execute on function public.admin_give_coupon(uuid,text,integer) to authenticated;
grant execute on function public.admin_give_launch_coupon(uuid,text) to authenticated;
grant execute on function public.admin_grant_month(uuid) to authenticated;
grant execute on function public.admin_member_stats() to authenticated;
grant execute on function public.are_friends(uuid,uuid) to anon, authenticated;
grant execute on function public.auto_hide_reported() to anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.find_email(text,text) to anon, authenticated;
grant execute on function public.media_path_is_mine(text) to anon, authenticated;
grant execute on function public.notify_comment_fn() to anon, authenticated;
grant execute on function public.notify_like_fn() to anon, authenticated;
grant execute on function public.request_coupon(bigint) to authenticated;
grant execute on function public.set_referrer(text) to authenticated;
grant execute on function public.use_coupon(bigint) to authenticated;
grant execute on function public.zone_claim_launch_coupon() to authenticated;
grant execute on function public.zone_is_admin() to anon, authenticated;
grant execute on function public.zone_mask_email(text) to anon, authenticated;
grant execute on function public.zone_mileage_king() to authenticated;
grant execute on function public.zone_monthly_tick() to authenticated;
grant execute on function public.zone_my_requests_today() to authenticated;
grant execute on function public.zone_plan_rank(text) to anon, authenticated;
grant execute on function public.zone_trim_route(jsonb,double precision) to anon, authenticated;
grant execute on function public.zone_use_launch_coupon(bigint) to authenticated;
grant execute on function public.zone_use_meetup_ticket(bigint,bigint) to authenticated;

-- ===== 사진 저장소 =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('media', 'media', true, 20971520, array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/quicktime','video/webm','video/3gpp','video/x-m4v']) on conflict (id) do nothing;

notify pgrst, 'reload schema';
