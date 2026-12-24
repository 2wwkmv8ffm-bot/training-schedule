// 💳 토스페이먼츠 정기결제(빌링) — 프런트 모듈
//   start(plan)  : 결제하기 → 토스 카드 등록창 (성공하면 billing-return.html 로 돌아옴)
//   finish(url)  : 돌아온 페이지에서 호출 → 서버(Edge Function)가 빌링키 발급 + 첫 결제
//   status()     : 내 정기결제 상태 (plan·다음 결제일·카드)  ·  cancel() : 해지
//   ⚠️ 뼈대예요. 토스 가입·키 발급(config.js의 TOSS_CONFIG) + 서버 함수 배포 후에 실제로 작동해요.
(function () {
  const TS = window.TS; if (!TS) return;
  const db = () => TS.db;
  const CFG = window.TOSS_CONFIG || {};
  const PLANS = { meet: { name: "모임 멤버십", amount: 79000 }, coach: { name: "코칭 멤버십", amount: 99000 }, private: { name: "프라이빗 코칭", amount: 199000 } };

  // 토스 SDK 는 카드 결제를 누를 때만 불러와요 (앱을 켤 때마다 다른 회사 서버를 기다리지 않게)
  let _toss = null, _sdk = null;
  const sdk = () => _sdk || (_sdk = new Promise((ok, no) => {
    if (window.TossPayments) return ok();
    const s = document.createElement("script"); s.src = "https://js.tosspayments.com/v1/payment";
    s.onload = ok; s.onerror = () => { _sdk = null; s.remove(); no(new Error("toss-sdk-missing")); };
    document.head.appendChild(s);
  }));
  async function toss() {
    if (_toss) return _toss;
    if (!CFG.clientKey) { throw new Error("toss-clientkey-missing"); }
    await sdk();
    _toss = window.TossPayments(CFG.clientKey);
    return _toss;
  }
  // 결제 버튼을 보여도 되는지 — 실제 클라이언트키가 들어와 있어야 true
  //   (테스트/라이브 키를 config.js 에 넣기 전까지는 버튼이 안 떠서 실수로 눌릴 일이 없어요)
  function ready() {
    return !!(CFG.clientKey && !/REPLACE_ME/.test(CFG.clientKey));
  }
  const me = () => (TS.auth && TS.auth.user && TS.auth.user.id) || null;
  // 회원마다 고정된 고객키 (추측 어렵게 user id 기반)
  const customerKey = () => "zone_" + String(me() || "").replace(/-/g, "");

  // 1) 결제하기 → 카드 등록창 (성공 시 successUrl 로 리디렉션)
  async function start(plan) {
    if (!me()) { TS.ask && TS.ask("로그인 후에 멤버십을 신청할 수 있어요."); return; }
    const key = PLANS[plan] ? plan : "coach";
    let t; try { t = await toss(); } catch (e) { TS.ask && TS.ask("결제 모듈을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
    try { localStorage.setItem("zone.pay.plan", key); } catch (e) { /* 무시 */ }
    const ret = CFG.returnUrl || new URL("billing-return.html", location.href).href;
    // 카드 등록(빌링 인증) — 성공하면 successUrl 로 authKey·customerKey 가 붙어 돌아와요
    await t.requestBillingAuth("카드", {
      customerKey: customerKey(),
      successUrl: ret + "?plan=" + encodeURIComponent(key),
      failUrl: ret + "?fail=1",
    });
  }

  // 2) 복귀 페이지에서: authKey → 서버가 빌링키 발급 + 첫 결제 + 멤버십 시작
  async function finish(search) {
    const q = new URLSearchParams(search || location.search);
    if (q.get("fail")) return { ok: false, reason: "canceled" };
    const authKey = q.get("authKey"), ckey = q.get("customerKey");
    let plan = q.get("plan") || "coach";
    try { plan = localStorage.getItem("zone.pay.plan") || plan; } catch (e) { /* 무시 */ }
    if (!authKey || !ckey) return { ok: false, reason: "no-authkey" };
    const { data, error } = await db().functions.invoke("toss-billing", { body: { action: "issue", authKey, customerKey: ckey, plan } });
    if (error || !data || !data.ok) return { ok: false, reason: (data && data.reason) || "fail" };
    try { localStorage.removeItem("zone.pay.plan"); } catch (e) { /* 무시 */ }
    return data; // { ok, plan, ends_on, next_charge_on }
  }

  // 내 정기결제 상태 (앱 '나 → 멤버십' 화면에서 사용)
  async function status() {
    try { const { data } = await db().rpc("my_billing"); return (data && data[0]) || null; } catch (e) { return null; }
  }
  // 해지 (남은 기간은 유지, 다음 달부터 청구 안 함)
  async function cancel() {
    const ok = TS.ask ? await TS.ask("정기결제를 해지할까요?\n남은 멤버십 기간까지는 그대로 이용할 수 있어요.", "해지하기", "닫기") : confirm("해지할까요?");
    if (!ok) return false;
    const { data, error } = await db().functions.invoke("toss-billing", { body: { action: "cancel" } });
    const done = !error && data && data.ok;
    if (done && TS.toast) TS.toast("정기결제를 해지했어요");
    return done;
  }

  TS.billing = { start, finish, status, cancel, ready, PLANS };
})();
