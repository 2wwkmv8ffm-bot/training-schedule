// Supabase 연결 정보
// 공개키(publishable key)는 브라우저에 노출되어도 되는 키입니다.
// 데이터 보호는 schema.sql 의 RLS 정책이 담당합니다.
window.SUPABASE_CONFIG = {
  url: "https://urhxwkkemzhiwbwqcspn.supabase.co",
  publishableKey: "sb_publishable_IIBZGVLcShqDGOyGo2cjIA_HU2vGL2z",
};

// 💳 토스페이먼츠 정기결제(빌링) — 클라이언트 키는 공개키라 브라우저에 있어도 돼요.
//   먼저 '테스트 클라이언트키'(test_ck_...)로 넣고 테스트 → 다 되면 라이브키(live_ck_...)로 교체.
//   시크릿키는 여기 넣지 말고 Supabase Edge Functions Secrets(TOSS_SECRET_KEY)에만 넣어요.
//   returnUrl 은 billing-return.html 의 실제 배포 주소여야 해요.
window.TOSS_CONFIG = {
  clientKey: "test_ck_REPLACE_ME",
  returnUrl: "https://2wwkmv8ffm-bot.github.io/training-schedule/billing-return.html",
};
