-- 🔍 ZONE 서버 점검: 앱이 쓰는 표·함수·칼럼·버킷이 다 깔렸는지 확인
-- 읽기만 해요 — 아무것도 바꾸지 않아요. (수파베이스 → SQL Editor → 붙여넣고 Run)
-- 결과에서 '없음 ❌'이 하나도 없어야 정상이에요. 있으면 그 줄이 맨 위에 떠요.

with expect(kind, name) as (values
  -- 표(table) 23개
  ('표','activity_routes'),('표','app_admins'),('표','banned_users'),('표','coupons'),
  ('표','feedback'),('표','follows'),('표','friendships'),('표','hidden_posts'),
  ('표','journal'),('표','meetups'),('표','members'),('표','membership_requests'),
  ('표','memberships'),('표','notifications'),('표','post_comments'),('표','post_likes'),
  ('표','post_reports'),('표','posts'),('표','referrals'),('표','subscriptions'),
  ('표','user_blocks'),('표','zone_settings'),('표','email_log'),
  -- 함수(function) 16개
  ('함수','admin_decide_coupon'),('함수','admin_give_coupon'),('함수','admin_give_launch_coupon'),
  ('함수','admin_grant_month'),('함수','admin_member_stats'),('함수','delete_my_account'),
  ('함수','find_email'),('함수','request_coupon'),('함수','set_referrer'),('함수','use_coupon'),
  ('함수','zone_claim_launch_coupon'),('함수','zone_like_champs'),('함수','zone_mileage_king'),
  ('함수','zone_monthly_tick'),('함수','zone_my_feedback_today'),('함수','zone_use_meetup_ticket'),
  -- 최근 추가된 칼럼(column) — 이게 없으면 모임·멤버십 기능이 깨져요
  ('칼럼','coupons.meetup_id'),('칼럼','coupons.days'),('칼럼','membership_requests.plan'),
  ('칼럼','zone_settings.ticket_from'),('칼럼','membership_requests.months'),('칼럼','gift_codes.code'),
  ('함수','gift_buy'),('함수','gift_redeem'),('함수','admin_grant_plan')
),
chk as (
  select e.kind, e.name,
    case
      when e.kind = '표'   then to_regclass('public.' || e.name) is not null
      when e.kind = '함수' then exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                        where n.nspname = 'public' and p.proname = e.name)
      when e.kind = '칼럼' then exists (select 1 from information_schema.columns
                                        where table_schema = 'public'
                                          and table_name  = split_part(e.name, '.', 1)
                                          and column_name = split_part(e.name, '.', 2))
    end as ok
  from expect e
)
select kind as "종류", name as "이름",
       case when ok then '있음 ✅' else '없음 ❌ ← 실행 필요' end as "상태"
from chk
order by ok nulls first, kind, name;
