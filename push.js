// 📣 푸시 알림 (FCM/APNs) — 앱(아이폰·안드로이드)에서만 동작해요.
// ⛔ 지금은 index.html에서 부르지 않아요 (좋아요·댓글 푸시를 만들 때 다시 씀).
//    안드로이드 앱에 google-services.json(Firebase)이 없는 채로 register()를 부르면 앱이 꺼져요 → 아래 설정을 다 마친 뒤에만 다시 부를 것.
//    '오늘 훈련 알림'은 서버가 필요 없는 remind.js가 해요.
// 로그인하면 기기의 푸시 토큰을 받아 계정에 저장(push_tokens)하고, 알림을 탭하면 앱을 열어요.
// 웹·권한 거부·플러그인 없음일 때는 아무것도 하지 않아요 (기존 앱 동작에 지장 없음).
//
// ⚠️ 실제로 켜려면 (이 파일 코드 외에 필요한 설정):
//   1) @capacitor/push-notifications 를 native/package.json 에 다시 넣고 `npm i` → `npx cap sync` (아이폰은 patch-ios.js 의 백그라운드 모드에 remote-notification 도)
//   2) Firebase 프로젝트 만들고: 안드로이드 android/app/google-services.json,
//      아이폰 GoogleService-Info.plist + APNs 인증 키(.p8) 업로드, Xcode에서 'Push Notifications' capability 켜기
//   3) Supabase 에서 schema_push.sql 실행 (토큰 저장 표)
//   4) 실기기 테스트 (시뮬레이터는 푸시가 제한적)
//   ※ 알림을 '보내는' 쪽(서버 또는 Supabase Edge Function)은 별도 작업이에요.
(function () {
  const TS = window.TS;
  if (!TS || !TS.db) return;
  const db = TS.db;
  const C = window.Capacitor, P = C && C.Plugins;
  const native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const Push = P && P.PushNotifications;
  const platform = (C && C.getPlatform && C.getPlatform()) || "web";
  if (!native || !Push) return; // 앱 + 플러그인이 있을 때만

  let registered = false, lastToken = null;

  async function saveToken(token) {
    if (!token) return;
    lastToken = token;
    const u = TS.auth && TS.auth.user;
    if (!u) return; // 로그인 후에만 저장 (ts:auth 에서 다시 시도)
    try {
      await db.from("push_tokens").upsert(
        { token, user_id: u.id, platform, updated_at: new Date().toISOString() },
        { onConflict: "token" }
      );
    } catch (e) { try { console.warn("[ZONE] push saveToken", e); } catch (x) { /* 무시 */ } }
  }

  async function enable() {
    if (!(TS.auth && TS.auth.user)) return;
    if (registered) { if (lastToken) saveToken(lastToken); return; }
    registered = true;
    try {
      let perm = await Push.checkPermissions();
      if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await Push.requestPermissions();
      if (perm.receive !== "granted") { registered = false; return; } // 거부해도 앱은 그대로 써요
      try { Push.removeAllListeners && await Push.removeAllListeners(); } catch (e) { /* 무시 */ }
      Push.addListener("registration", (t) => saveToken(t && t.value));
      Push.addListener("registrationError", (e) => { try { console.warn("[ZONE] push reg error", e); } catch (x) { /* 무시 */ } });
      // 알림을 탭하면 앱을 열어요 (데이터에 따라 탭 이동은 추후 확장)
      Push.addListener("pushNotificationActionPerformed", (a) => {
        try {
          const tab = a && a.notification && a.notification.data && a.notification.data.tab;
          if (tab && TS.showTab) TS.showTab(tab);
        } catch (e) { /* 무시 */ }
      });
      await Push.register();
    } catch (e) { registered = false; try { console.warn("[ZONE] push enable", e); } catch (x) { /* 무시 */ } }
  }

  // 로그인하면 등록을 시도해요 (이미 등록됐으면 토큰만 다시 저장)
  window.addEventListener("ts:auth", () => { if (TS.auth && TS.auth.user) enable(); });
  if (TS.auth && TS.auth.user) enable();

  TS.push = { enable, get token() { return lastToken; } };
})();
