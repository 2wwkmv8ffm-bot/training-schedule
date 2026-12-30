// 🩺 앱 오류 자동 알림 — 회원 폰에서 오류가 나면 서버에 모으고(schema_errors.sql), 새 오류면 운영자에게 메일이 가요 (메일 함수 'error')
// 보내는 것: 오류 내용 · 파일과 줄 · 화면 이름 · 기기 종류 · 앱 버전. 회원 번호 · 이름 · 이메일 · 운동 기록은 보내지 않아요.
// 다른 파일보다 먼저 불러야 다른 파일의 오류도 잡을 수 있어요 (index.html 맨 앞).
(function () {
  const W = window, KEY = "zone.err", QKEY = "zone.errQ";
  const real = W.fetch ? W.fetch.bind(W) : null;
  const OFF = !real || (!W.ZONE_ERR_TEST && (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) || /claude/i.test(location.hostname) || location.protocol === "file:"));
  // 앱 잘못이 아닌 것: 인터넷 끊김 · 스스로 취소한 요청 · 권한 거절 · 카톡/인스타 같은 앱 안 브라우저가 끼워 넣은 코드
  const SKIP = /ResizeObserver loop|^(\w*Error: )?Script error|Load failed|Failed to fetch|NetworkError|network ?connection|internet connection|timed? ?out|AbortError|aborted|NotAllowedError|not allowed by the user|play\(\)|webkit\.messageHandlers|__gCrWeb|_AutofillCallback|SDKJSBridge|zaloJS|extension:\/\//i;
  const CODE = /^(PGRST2|42703|42P01|42883|42804|23502|53|57|XX)/; // 서버 설정이 빠졌거나 서버가 고장 난 답
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } };
  const today = () => new Date(Date.now() + 324e5).toISOString().slice(0, 10);

  // 사람을 알아볼 수 있는 글자는 지워요
  const clean = (s) => String(s == null ? "" : s)
    .replace(/https?:\/\/[^\s"')]+/g, "(주소)").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "(메일)")
    .replace(/[0-9a-f]{8}-[0-9a-f-]{20,}/gi, "(번호)").replace(/eyJ[\w.-]{10,}/g, "(열쇠)").replace(/\d{7,}/g, "#")
    .replace(/"[^"]*"(\.{3})? is not valid JSON/, '"…" is not valid JSON').replace(/"[^"]{13,}"/g, '"…"').replace(/(evaluating )?'[^']{25,}'/g, (x, ev) => (ev ? x : "'…'"))
    .replace(/\s+/g, " ").trim().slice(0, 300);
  function text(r) {
    if (r == null) return "";
    if (typeof r !== "object") return String(r);
    const m = r.message || r.error_description || r.msg;
    return m ? (r.name && r.name !== "Error" ? r.name + ": " : "") + (r.code ? r.code + " " : "") + m : "객체 { " + Object.keys(r).slice(0, 6).join(", ") + " }";
  }
  // "hub.js:120:33 < app.js:88:5" 처럼 우리 파일 이름과 줄만 남겨요
  function spots(stack) {
    const out = [], re = /\/([\w.-]*?)(?:\?[^:\s)]*)?:(\d+):(\d+)/g; let m;
    while ((m = re.exec(String(stack || ""))) && out.length < 4) if (!m[1] || /\.(js|html)$/.test(m[1])) out.push(`${m[1] || "index.html"}:${m[2]}:${m[3]}`);
    return out.join(" < ");
  }
  const TAB = { home: "홈", plan: "계획", community: "커뮤니티", me: "나", activity: "활동" };
  const DLG = { authOv: "로그인", consentOv: "동의", wizard: "문진표", planOv: "훈련 계획", detailOv: "훈련 자세히", trackerOv: "운동 기록", postDlg: "글쓰기", profDlg: "프로필", notifDlg: "알림", coachDlg: "코치", drillDlg: "드릴·보강 가이드",
    appsetDlg: "앱 설정", meNotiDlg: "알림 설정", meFbDlg: "의견 보내기", meBlkDlg: "차단한 사람", meDevDlg: "기기 연결", meInvDlg: "친구 초대", giftDlg: "선물하기", redeemDlg: "선물권 등록", msDlg: "멤버십 혜택", manualDlg: "직접 기록", importDlg: "시계 기록", raceDlg: "대회" };
  function screen() {
    try {
      const o = [...document.querySelectorAll("dialog[open], .ov.show")].pop(), t = W.TS && W.TS.currentTab && W.TS.currentTab();
      return [TAB[t] || "시작", o && (DLG[o.id] || o.id)].filter(Boolean).join(" · ").slice(0, 40);
    } catch (e) { return ""; }
  }
  function device() {
    const u = navigator.userAgent, ios = /(?:iPhone|iPad|CPU) OS (\d+)[_.](\d+)/.exec(u), an = /Android (\d+)/.exec(u);
    const app = !!(W.ZONE_IN_APP || (W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform()));
    return `${ios ? `아이폰 ${ios[1]}.${ios[2]}` : an ? `안드로이드 ${an[1]}` : /iPhone|iPad/.test(u) ? "아이폰" : "컴퓨터"} · ${app ? "앱" : "웹"}`;
  }
  const version = () => [...document.scripts].map((s) => (/[?&]v=(\d{8,14})/.exec(s.src) || [])[1] || "").sort().pop() || "";

  const sent = new Set(); let queue = [], timer = 0, dead = false;
  function add(kind, msg, spot) { // kind: js 앱 오류 · api 서버 오류 · load 파일을 못 받음 · blank 빈 화면
    try {
      if (OFF || dead || SKIP.test(msg)) return; // 지우기 전 글자로 걸러요
      msg = clean(msg); if (!msg) return;
      const key = kind + "|" + msg.replace(/\d+/g, "#") + "|" + String(spot || "").split(":")[0];
      if (sent.has(key)) return; sent.add(key); // 같은 오류는 앱을 한 번 켤 때 한 번만
      let h = 5381; for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
      const st = load(KEY, {}); if (st.d !== today()) { st.d = today(); st.n = 0; }
      if ((st.n || 0) >= 15) return; // 한 폰에서 하루 15개까지
      st.n = (st.n || 0) + 1; st.k = st.k || []; const fresh = !st.k.includes(h); if (fresh) st.k = st.k.concat(h).slice(-80); save(KEY, st);
      queue.push({ k: kind, m: msg, s: String(spot || "").slice(0, 200), scr: screen(), dev: device(), v: version(), fresh });
      clearTimeout(timer); timer = setTimeout(flush, 1500);
    } catch (e) { /* 오류 알림이 또 오류를 내지 않게 */ }
  }
  const post = (path, body) => { const c = W.SUPABASE_CONFIG; return real(c.url + path, { method: "POST", keepalive: true, headers: { apikey: c.publishableKey, "Content-Type": "application/json" }, body: JSON.stringify(body) }); };
  async function flush() {
    const list = queue.splice(0); if (!list.length) return;
    let mail = false;
    while (list.length) {
      try {
        if (!W.SUPABASE_CONFIG || navigator.onLine === false) throw 0;
        const r = await post("/rest/v1/rpc/zone_log_error", list[0]);
        if (r.status === 404) { dead = true; return; } // 서버 설정(schema_errors.sql) 전
        if (r.ok && (await r.json()) === true) mail = true;
        list.shift();
      } catch (e) { save(QKEY, load(QKEY, []).concat(list).slice(-10)); break; } // 인터넷이 없으면 넣어 뒀다가 다음에
    }
    if (mail) post("/functions/v1/dynamic-processor", { action: "error" }).catch(() => {});
  }
  function resend() { const q = load(QKEY, []); if (!q.length || OFF) return; try { localStorage.removeItem(QKEY); } catch (e) { return; } queue.push(...q); clearTimeout(timer); timer = setTimeout(flush, 1500); }

  W.addEventListener("error", (e) => {
    const t = e.target;
    if (t && t !== W && t.tagName) { // 파일을 못 받음
      if (t.tagName === "SCRIPT" && t.src && t.src.startsWith(location.origin) && navigator.onLine !== false) add("load", "파일을 못 받았어요: " + t.src.split("?")[0].split("/").pop(), "");
      return;
    }
    if (e.filename && !e.filename.startsWith(location.origin)) return; // 다른 곳에서 온 코드
    const name = String(e.filename || "").split("?")[0].split("/").pop() || "index.html";
    add("js", e.error ? text(e.error) : e.message, spots(e.error && e.error.stack) || `${name}:${e.lineno || 0}:${e.colno || 0}`);
  }, true);
  W.addEventListener("unhandledrejection", (e) => { const r = e.reason, s = String((r && r.stack) || ""); if (/https?:\/\//.test(s.replace(r.message || "", "")) && !s.includes(location.origin)) return; add("js", text(r), spots(s)); });
  W.addEventListener("online", resend);
  setTimeout(resend, 6000);
  // 앱이 스스로 막아 낸 오류("[ZONE] …")도 모아요
  const warn = console.warn;
  console.warn = function (a, b) { try { if (typeof a === "string" && a.startsWith("[ZONE]") && b && !b.status && !CODE.test(b.code || "")) add("js", `${a.slice(7)} ${text(b)}`, spots(b.stack)); } catch (e) { /* 무시 */ } return warn.apply(console, arguments); };
  // 서버가 고장 난 답을 줬을 때 (비밀번호 틀림 · 권한 없음처럼 정상인 거절은 빼요)
  if (real && !OFF) W.fetch = function (input, init) {
    const p = real(input, init);
    try {
      const u = String((input && input.url) || input), base = W.SUPABASE_CONFIG && W.SUPABASE_CONFIG.url;
      if (base && u.startsWith(base)) p.then(async (r) => {
        if (r.status < 400) return;
        const path = u.slice(base.length).split("?")[0], m = /^\/(rest|functions)\/v1\/((?:rpc\/)?[\w-]+)/.exec(path), what = m ? m[2] : (path.split("/")[1] || "");
        let code = ""; try { code = String(((await r.clone().json()) || {}).code || ""); } catch (e) { /* 글이 아님 */ }
        if (r.status >= 500 || CODE.test(code)) add("api", `서버 오류 ${r.status}${code ? " " + code : ""}`, what);
      }, () => {});
    } catch (e) { /* 무시 */ }
    return p;
  };

  // ---------- 운영자: 나 → 앱 오류 ----------
  let rows = null, ready = true;
  const TSx = () => W.TS || {};
  const E = (s) => TSx().escapeHtml(s == null ? "" : s);
  const news = () => (rows || []).filter((r) => r.status === "new");
  const head = (r) => ({ js: `${r.scr || "앱"}에서 오류`, api: "서버가 답을 못 줬어요", load: "파일을 못 받았어요", blank: "빈 화면이 나왔어요" })[r.kind];
  const when = (t) => new Date(t).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" });
  async function pull() {
    const { data, error } = await TSx().db.rpc("admin_errors");
    if (error) { ready = !/PGRST202/.test(error.code || ""); rows = null; } else { ready = true; rows = data || []; }
    return !error;
  }
  const label = () => (!ready ? "켜기" : news().length ? `새 오류 ${news().length}건` : "");
  function paint() { const b = document.querySelector("#meErr"); if (!b) return; let em = b.querySelector("em"); if (!em) { em = document.createElement("em"); b.querySelector("i:last-child").before(em); } em.textContent = label(); em.hidden = !em.textContent; }
  W.addEventListener("ts:owner", () => { const T = TSx(); if (T.isOwner && T.isOwner() && rows === null && ready) pull().then(paint).catch(() => {}); });
  async function sqlLink(file) { // 내용이 채워진 수파베이스 창 (폰에서는 붙여넣기가 안 돼서)
    const f = await real(file + "?t=" + Date.now()); if (!f.ok) throw new Error("no file");
    const t = (await f.text()).split("\n").map((l) => l.replace(/\s*--.*$/, "").trim()).filter(Boolean).join("\n");
    return `https://supabase.com/dashboard/project/${/\/\/(\w+)\./.exec(W.SUPABASE_CONFIG.url)[1]}/sql/new?content=${encodeURIComponent(t)}`;
  }
  async function open() {
    const T = TSx(); if (!T.isOwner || !T.isOwner()) return;
    const ok = await pull(), L = news(), none = (t, b) => `<section class="gf-no"><i>${(T.ICO || {}).shield || ""}</i><p>${t}</p>${b || ""}</section>`; paint();
    const url = ready ? "" : await sqlLink("schema_errors.sql").catch(() => "");
    const body = !ready ? none("서버에서 한 번만 켜면 돼요<br>열리는 창에서 Run을 눌러 주세요", url ? `<a class="er-go" href="${url}" target="_blank" rel="noopener">켜러 가기</a>` : "")
      : !ok ? none("지금은 불러올 수 없어요") : !L.length ? none("새로운 오류가 없어요")
      : L.map((r) => `<section class="gf-c er"><div class="gf-h"><b>${E(head(r))}</b><span>${r.people}명 · ${r.hits}번</span></div><p class="er-m">${E(r.msg)}${r.spot ? `<br>${E(r.spot)}` : ""}</p>
        <div class="er-b"><span>${when(r.last_at)}<br>${E(r.dev)}</span><button type="button" class="pill" data-erok="${r.id}">고쳤어요</button></div></section>`).join("");
    const d = T.meSheet("errDlg", "앱 오류", body, L.length ? '<div class="ap"><button type="button" class="ap-go" data-ercp="1">모두 복사하기</button></div>' : "");
    d.querySelectorAll("[data-erok]").forEach((b) => { b.onclick = async () => { b.disabled = true; const { data } = await T.db.rpc("admin_error_done", { eid: +b.dataset.erok, v: version() }); if (!data) { b.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; } open(); }; });
    const c = d.querySelector("[data-ercp]");
    if (c) c.onclick = async () => {
      const s = `ZONE 앱 오류 ${L.length}건\n\n` + L.map((r, i) => `${i + 1}) ${head(r)} [${r.kind}] ${r.people}명 ${r.hits}번 · ${r.scr} · ${r.dev} · 버전 ${r.ver} · ${when(r.last_at)}\n${r.msg}\n${r.spot}`).join("\n\n");
      try { if (!await window.TS.copy(s)) throw new Error("copy"); c.textContent = "복사했어요 · Claude에게 붙여 넣어 주세요"; } catch (e) { if (navigator.share) navigator.share({ text: s }).catch(() => {}); else c.textContent = "복사하지 못했어요"; }
      setTimeout(() => { c.textContent = "모두 복사하기"; }, 2600);
    };
  }
  W.ZONE_ERR = { add, open, label };
})();
