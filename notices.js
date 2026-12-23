// 📢 인앱 공지 — 앱을 열면 Supabase의 notices 표에서 '켜진' 공지를 읽어 화면에 보여 줘요.
//   무료예요(이메일·카톡 발송비 없음). 운영자는 수파베이스 Table Editor 에서 글만 올리면 전 유저에게 바로 보여요.
//   표(notices)가 아직 없거나 실패하면 '조용히' 아무것도 안 해요 — 기존 앱 동작에 영향 없음.
//   ⚠️ 쓰려면 schema_notices.sql 을 한 번 실행하세요.
(function () {
  const TS = window.TS;
  if (!TS || !TS.db) return;
  const db = TS.db;
  const esc = (s) => (TS.escapeHtml ? TS.escapeHtml(s == null ? "" : s) : String(s == null ? "" : s));
  const SEEN = "zone.noticeSeen."; // + id
  const seen = (id) => { try { return localStorage.getItem(SEEN + id) === "1"; } catch (e) { return false; } };
  const markSeen = (id) => { try { localStorage.setItem(SEEN + id, "1"); } catch (e) { /* 무시 */ } };

  let shown = false, el = null;

  function ensureCss() {
    if (document.getElementById("zone-notice-css")) return;
    const s = document.createElement("style"); s.id = "zone-notice-css";
    s.textContent = "#noticeOv{position:fixed;inset:0;z-index:90000;display:none;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top,0px)) 20px calc(20px + env(safe-area-inset-bottom,0px));background:rgba(6,10,9,.6)}"
      + "#noticeOv.show{display:flex}"
      + "#noticeOv .nt-card{width:100%;max-width:400px;max-height:82vh;overflow:auto;color-scheme:dark;color:#e8efeb;background:radial-gradient(130% 70% at 50% -10%,rgba(52,211,153,.14),rgba(52,211,153,0) 60%),linear-gradient(180deg,#1a2723 0%,#141d1a 70%,#101715 100%);border:1px solid rgba(52,211,153,.2);border-radius:18px;box-shadow:0 22px 60px rgba(4,8,7,.5);padding:20px 20px 18px;display:flex;flex-direction:column;gap:12px}"
      + "#noticeOv .nt-tag{align-self:flex-start;font-size:11.5px;font-weight:800;letter-spacing:.02em;padding:4px 10px;border-radius:999px}"
      + "#noticeOv .nt-tag.info{background:rgba(52,211,153,.14);color:#6ee7b7}"
      + "#noticeOv .nt-tag.update{background:rgba(52,211,153,.16);color:#4ade80}"
      + "#noticeOv .nt-tag.warn{background:rgba(251,191,36,.15);color:#fbbf24}"
      + "#noticeOv .nt-title{margin:0;font-size:19px;font-weight:800;letter-spacing:-.01em;line-height:1.3;color:#fff}"
      + "#noticeOv .nt-body{margin:0;font-size:14.5px;line-height:1.6;color:#cdd8d2;white-space:pre-line;word-break:break-word}"
      + "#noticeOv .nt-link{align-self:flex-start;font-size:14px;font-weight:700;color:#9ad9bf;text-decoration:underline;word-break:break-all}"
      + "#noticeOv .nt-foot{display:flex;gap:8px;margin-top:4px}"
      + "#noticeOv .nt-foot button{flex:1;min-height:48px;border:0;border-radius:13px;font:inherit;font-weight:800;font-size:15px;cursor:pointer}"
      + "#noticeOv .nt-ok{background:linear-gradient(100deg,#10b981,#059669);color:#fff;box-shadow:0 8px 24px -10px rgba(16,185,129,.6)}"
      + "#noticeOv .nt-skip{background:rgba(255,255,255,.07);color:#9fb4ab;flex:0 0 auto;padding:0 16px}";
    document.head.appendChild(s);
  }

  function close() { if (el) el.classList.remove("show"); try { document.body.style.overflow = ""; } catch (e) { /* 무시 */ } }

  function show(n) {
    ensureCss();
    if (!el) { el = document.createElement("div"); el.id = "noticeOv"; document.body.appendChild(el); }
    const kind = /^(info|update|warn)$/.test(n.kind) ? n.kind : "info";
    const tagTxt = { info: "안내", update: "새 소식", warn: "중요" }[kind];
    const link = n.link && /^https?:\/\//i.test(n.link)
      ? `<a class="nt-link" href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.link_label || "자세히 보기")} ›</a>` : "";
    const skip = n.pinned ? "" : `<button type="button" class="nt-skip" id="ntSkip">다시 안 보기</button>`;
    el.innerHTML = `<div class="nt-card" role="dialog" aria-modal="true" aria-label="공지">
      <span class="nt-tag ${kind}">${tagTxt}</span>
      <h2 class="nt-title">${esc(n.title)}</h2>
      ${n.body ? `<p class="nt-body">${esc(n.body)}</p>` : ""}
      ${link}
      <div class="nt-foot">${skip}<button type="button" class="nt-ok" id="ntOk">확인</button></div>
    </div>`;
    el.classList.add("show");
    try { document.body.style.overflow = "hidden"; } catch (e) { /* 무시 */ }
    const ok = el.querySelector("#ntOk");
    ok.onclick = () => { if (!n.pinned) markSeen(n.id); close(); }; // 고정 공지가 아니면 '확인'도 한 번 보면 끝
    const sk = el.querySelector("#ntSkip");
    if (sk) sk.onclick = () => { markSeen(n.id); close(); };
  }

  async function load() {
    try {
      const { data, error } = await db.from("notices")
        .select("id,title,body,link,link_label,kind,pinned,starts_at,ends_at")
        .eq("active", true)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(10);
      if (error || !data || !data.length) return; // 표 없음·기록 없음·실패 → 조용히 무시
      const now = Date.now();
      const live = data.filter((n) =>
        (!n.starts_at || new Date(n.starts_at).getTime() <= now) &&
        (!n.ends_at || new Date(n.ends_at).getTime() >= now));
      const next = live.find((n) => n.pinned || !seen(n.id)); // 고정 공지는 매번, 일반 공지는 아직 안 본 것
      if (next) show(next);
    } catch (e) { /* 무시 */ }
  }

  // 로그인했고(랜딩 화면 안 가림) · 동의 화면이 떠 있지 않을 때, 앱 열고 잠시 뒤 한 번만 확인해요.
  function maybe() {
    if (shown) return;
    const A = TS.auth;
    if (!A || !A.user) return;
    if (A.needsConsent && A.needsConsent()) return; // 동의 먼저
    shown = true;
    setTimeout(load, 900);
  }
  window.addEventListener("ts:auth", maybe);
  maybe();
})();
