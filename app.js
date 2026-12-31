(function () {
  const TABLE = "training_sessions";
  const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  const COLORS = {
    러닝: "#2563eb", 수영: "#0891b2", 근력: "#dc2626", 사이클: "#d97706",
    유연성: "#7c3aed", 구기: "#16a34a", 휴식: "#9ca3af", 기타: "#64748b",
    브릭: "#db2777",
  };
  // 종목별로 고를 수 있는 훈련 종류 (첫 번째가 기본값)
  const SPORTS = {
    수영:    { icon: "🏊", desc: "수영 중심 훈련",       cats: ["수영", "근력", "유연성", "휴식", "기타"] },
    자전거:  { icon: "🚴", desc: "사이클 중심 훈련",     cats: ["사이클", "근력", "유연성", "휴식", "기타"] },
    육상:    { icon: "🏃", desc: "러닝·트랙 중심 훈련",  cats: ["러닝", "근력", "유연성", "휴식", "기타"] },
    철인3종: { icon: "🏅", desc: "수영 + 자전거 + 러닝", cats: ["수영", "사이클", "러닝", "브릭", "근력", "유연성", "휴식", "기타"] },
  };
  const $ = (id) => document.getElementById(id);
  const cfg = window.SUPABASE_CONFIG;
  // 📤 안드로이드 앱에는 휴대폰 공유창(navigator.share)이 없어요 → 앱 부품(@capacitor/share)으로 아이폰과 똑같이 공유창이 뜨게
  (function () {
    const C = window.Capacitor, P = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins, S = P && P.Share, F = P && P.Filesystem;
    if (!S || navigator.share) return;
    const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });
    const set = (k, v) => { try { Object.defineProperty(navigator, k, { configurable: true, value: v }); } catch (e) { /* 무시 */ } };
    set("canShare", (d) => !(d && d.files && d.files.length) || !!F);
    set("share", async (d) => {
      const o = { title: d.title, text: d.text, url: d.url, dialogTitle: d.dialogTitle || "공유하기" };
      if (d.files && d.files.length) {
        o.files = [];
        for (const f of d.files) { const w = await F.writeFile({ path: f.name, data: await b64(f), directory: "CACHE" }); o.files.push(w.uri); }
      }
      Object.keys(o).forEach((k) => { if (o[k] == null) delete o[k]; });
      try { await S.share(o); } catch (e) { if (/cancel/i.test((e && e.message) || "")) throw new DOMException("닫음", "AbortError"); throw e; }
    });
  })();
  const OS = (() => { const C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() ? C.getPlatform() : ""; })(); // 앱이면 "ios" · "android", 인터넷 창이면 ""
  // 📋 복사는 여기 하나로: 오래된 안드로이드는 새 방식을 막아서 예전 방식으로 한 번 더 해요 (창이 떠 있을 때 창 밖의 칸은 고를 수 없으니 맨 위 창 안에서)
  async function copyTxt(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 아래 방법으로 */ }
    const ta = document.createElement("textarea"), was = document.activeElement;
    ta.value = text; ta.readOnly = true; ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
    ((window.ZONE_TOP && window.ZONE_TOP()) || document.body).appendChild(ta);
    let ok = false;
    try { ta.focus({ preventScroll: true }); ta.select(); ok = document.activeElement === ta && document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove(); if (was && was.focus && was !== document.body) try { was.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    return ok;
  }
  // 🖼️ 사진 저장: 앱에서는 인터넷 창처럼 '내려받기'가 안 돼요 → 안드로이드는 앨범(Pictures/ZONE)에 바로, 아이폰은 공유창의 '이미지 저장'으로
  // 돌려주는 값: "album"(앨범에 저장함) · "sheet"(공유창을 띄움) · "file"(내려받음) · ""(못 함)
  async function savePhoto(file) {
    if (!OS) { const u = URL.createObjectURL(file), a = document.createElement("a"); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); return "file"; }
    const F = OS === "android" && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem;
    if (F) try {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(file); });
      await F.writeFile({ path: `Pictures/ZONE/${file.name.replace(/(\.\w+)$/, `_${Date.now()}$1`)}`, data, directory: "EXTERNAL_STORAGE", recursive: true });
      return "album";
    } catch (e) { /* 안드로이드 10 이하는 앨범에 바로 못 써요 → 공유창으로 */ }
    try { await navigator.share({ files: [file] }); return "sheet"; } catch (e) { return e && e.name === "AbortError" ? "sheet" : ""; }
  }
  // 🌐 인터넷이 끊기면 안내를 띄우고, 서버가 너무 오래 답하지 않으면(20초) 기다리지 않고 멈춰요
  //    (사진·영상 올리기는 오래 걸릴 수 있어서 시간 제한 없이, 메일 같은 서버 함수는 60초)
  const NET_MSG = "인터넷 연결이 끊어졌어요. 연결을 확인하고 다시 접속해 주세요.";
  let netBar = null;
  function showNet(on) {
    if (!on) { if (netBar) { netBar.remove(); netBar = null; } return; }
    if (netBar) return;
    netBar = document.createElement("div");
    netBar.setAttribute("role", "alert"); netBar.className = "net-bar"; // 탭바 바로 위에 떠요 (맨 위에 두면 제목과 버튼이 가려져요)
    netBar.innerHTML = '<span>인터넷 연결이 끊어졌어요</span><button type="button">다시 접속</button>';
    netBar.querySelector("button").onclick = () => location.reload();
    // 5초 뒤에는 탭바 위 가장자리의 작은 표시로 줄어요 (끊긴 채로도 '시작하기'를 눌러 기록할 수 있게 버튼을 가리지 않아요). 누르면 다시 펼쳐져요
    const el = netBar, sp = el.querySelector("span"); let t = 0;
    const wide = (v) => { clearTimeout(t); el.classList.toggle("min", !v); sp.textContent = v ? "인터넷 연결이 끊어졌어요" : "인터넷 끊김"; if (v) t = setTimeout(() => wide(false), 5000); };
    el.onclick = () => { if (el.classList.contains("min")) wide(true); };
    wide(true); document.body.appendChild(el);
  }
  window.addEventListener("offline", () => showNet(true));
  if (navigator.onLine === false) setTimeout(() => { if (navigator.onLine === false) showNet(true); }, 0); // 끊긴 채로 켰을 때
  window.addEventListener("online", () => { // 다시 연결되면 안내를 닫고 지금 화면을 새로 불러와요
    const was = !!netBar; showNet(false);
    try { if (window.TS && TS.reload) TS.reload(); notifyActs(); if (was && window.TS && TS.showTab && TS.currentTab) TS.showTab(TS.currentTab()); } catch (e) { /* 무시 */ }
  });
  function netFetch(input, init) {
    init = init || {};
    const url = String((input && input.url) || input);
    const method = String(init.method || (input && input.method) || "GET").toUpperCase();
    // ⏱️ 시간 제한은 '불러오기'에만 — 저장(기록·사진 올리기 등)은 느려도 끝까지 기다려요
    //    (중간에 포기하면 서버에는 저장됐는데 앱은 실패로 알아서, 같은 기록이 2개 생길 수 있어요)
    const read = method === "GET" || method === "HEAD";
    const limit = !read ? 0 : /\/functions\/v1\//.test(url) ? 60000 : 20000;
    let signal = init.signal, timer = null, ctl = null;
    if (limit && typeof AbortController !== "undefined") {
      ctl = new AbortController();
      timer = setTimeout(() => ctl.abort(), limit);
      if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener("abort", () => ctl.abort()); }
      signal = ctl.signal;
    }
    return fetch(input, Object.assign({}, init, signal ? { signal } : {})).then((res) => {
      clearTimeout(timer);
      if (netBar && navigator.onLine !== false) showNet(false);
      return res;
    }, (err) => {
      clearTimeout(timer);
      const mine = init.signal && init.signal.aborted; // 앱이 스스로 취소한 건 안내하지 않아요
      if (!mine) showNet(true);
      throw err;
    });
  }
  const db = window.supabase.createClient(cfg.url, cfg.publishableKey, { global: { fetch: netFetch } });

  // 로그인한 사람 (auth.js가 정해줌) — 훈련 일정·활동을 사람별로 나눠요
  const session = { user: null };
  function mine(q) {
    if (!session.user) return q.eq("user_id", "00000000-0000-0000-0000-000000000000"); // 로그인 전에는 아무 일정도 안 보여요
    // 🔒 어떤 경우에도 내 일정만 (예전엔 확인이 실패하면 모든 사람 일정이 보일 수 있었어요)
    return session.user ? q.eq("user_id", session.user.id) : q.eq("user_id", "00000000-0000-0000-0000-000000000000"); // 로그인 전에는 아무 일정도 안 보여요 (손님 일정 공유 방지)
  }

  let weekStart = mondayOf(new Date());
  let sessions = [];
  let editingId = null;
  let sport = null; // profile.js 가 프로필을 읽고 정해줌

  function sportCats() {
    return sport ? SPORTS[sport].cats : Object.keys(COLORS);
  }

  // ---------- 날짜 유틸 ----------
  function mondayOf(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = (x.getDay() + 6) % 7; // 월=0
    x.setDate(x.getDate() - diff);
    return x;
  }
  function addDays(d, n) {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  }
  function iso(d) {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }
  function label(d) {
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  // ---------- 상태 표시 ----------
  function setStatus(ok, text) {
    $("dot").className = "dot " + (ok ? "ok" : "err");
    $("statusText").textContent = text;
  }
  function showBanner(html) {
    $("banner").innerHTML = html;
    $("banner").classList.toggle("show", !!html);
  }
  function explainError(err) {
    const msg = (err && err.message) || String(err);
    // 사용자에게는 쉬운 말로 (자세한 원인은 개발자 도구 콘솔에 남겨요)
    try { console.warn("[ZONE] 저장소 오류:", err); } catch (e) { /* 무시 */ }
    if (err && (err.code === "42P01" || err.code === "PGRST205" || /does not exist|schema cache/i.test(msg))) {
      return "서버가 아직 준비되지 않았어요. 잠시 뒤 다시 열어 주세요. 계속되면 앱 관리자에게 알려 주세요.";
    }
    if (err && err.code === "42501") return "이 작업을 할 권한이 없어요. 로그인했는지 확인해 주세요.";
    if (/Failed to fetch|NetworkError|network/i.test(msg)) return "인터넷 연결을 확인해 주세요. 연결되면 자동으로 다시 불러와요.";
    return "저장 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.";
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------- 주간 / 월간(캘린더) 보기 ----------
  let monthCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selDay = null, calFold = false; // calFold: 달력을 고른 주 한 줄로 접기 (아래 목록은 그 주 전체)
  // 🌙 앱을 켜 둔 채 날짜가 바뀌면, 어제를 보고 있던 달력을 오늘로 옮겨요 (다른 날을 골라 보고 있었으면 그대로)
  let dayNow = iso(new Date());
  function newDay() { // 날짜가 바뀌었으면 true
    const was = dayNow; dayNow = iso(new Date());
    if (was === dayNow) return false;
    if (!selDay || selDay === was) { const n = new Date(); weekStart = mondayOf(n); monthCursor = new Date(n.getFullYear(), n.getMonth(), 1); selDay = dayNow; }
    load();
    return true;
  }
  function monthGrid() {
    const y = monthCursor.getFullYear(), m = monthCursor.getMonth();
    const start = mondayOf(monthCursor);
    const end = addDays(mondayOf(new Date(y, m + 1, 0)), 6);
    return { y, m, start, end };
  }

  // ---------- 데이터 ----------
  // 🔁 달력을 여러 곳에서 연달아 새로 그려 달라고 해도 서버에는 한 번만 물어요
  //    (불러오는 중에 또 부르면 끝난 뒤 딱 한 번 더 — 최신 내용은 그대로 보여요)
  let loadP = null, loadAgain = false;
  function load() {
    if (loadP) { loadAgain = true; return loadP; }
    loadP = (async () => {
      await new Promise((r) => setTimeout(r, 0)); // 같은 순간에 몰린 요청은 하나로
      do { loadAgain = false; await loadNow(); } while (loadAgain);
    })().finally(() => { loadP = null; });
    return loadP;
  }
  // 📅 이번 주 일정 — 홈·나·코치가 같은 걸 따로 물어보지 않게 잠깐(3초) 나눠 써요. 달력을 새로 불러오면 그 결과로 바로 바뀌어요
  const wkCache = new Map();
  let got = null, loadErr = false; // got: 지금 sessions에 담긴 날짜 범위 · loadErr: 방금 불러오기에 실패했는지
  const pending = () => { try { return !session.user && !!(TS.auth && TS.auth.pending && TS.auth.pending()); } catch (e) { return false; } }; // 로그인한 사람인데 아직 확인 중 (인터넷이 느릴 때)
  const hasRange = (from, to) => (!session.user && !pending()) || !!(got && got.from <= from && got.to >= to); // 그 기간을 불러온 적이 있나 ('훈련이 없어요'와 '못 불러왔어요'를 가르려고)
  function weekSessions(mon) {
    if (!session.user) return Promise.resolve({ data: [], error: null }); // 로그인 전에는 서버에 묻지 않아요 (어차피 빈 일정)
    const key = (session.user ? session.user.id : "-") + iso(mon);
    const hit = wkCache.get(key);
    if (hit && Date.now() - hit.t < 3000) return hit.p;
    const p = mine(db.from(TABLE).select("*")).gte("date", iso(mon)).lte("date", iso(addDays(mon, 6)))
      .order("date").order("start_time", { nullsFirst: true })
      .then((r) => { if (r.error) wkCache.delete(key); return r; });
    wkCache.set(key, { t: Date.now(), p });
    return p;
  }
  async function loadNow() {
    const g = monthGrid();
    const from = iso(g.start), to = iso(g.end);
    wkCache.clear(); // 일정이 바뀌었을 수 있으니 나눠 쓰던 이번 주 일정은 버려요
    if (!session.user) { sessions = []; got = null; loadErr = false; render(); return; } // 로그인 전에는 서버의 손님 일정을 불러오지 않아요
    const { data, error } = await mine(db
      .from(TABLE)
      .select("*"))
      .gte("date", from)
      .lte("date", to)
      .order("date")
      .order("start_time", { nullsFirst: true });
    if (error) {
      setStatus(false, "연결 오류"); loadErr = true;
      showBanner(netBar ? "" : explainError(error)); // (인터넷이 끊긴 거면 아래 안내 하나로 충분해요) 이미 보고 있던 일정은 그대로 둬요 (인터넷이 잠깐 끊겨도 달력이 비지 않게)
    } else {
      setStatus(true, "저장됨");
      showBanner("");
      sessions = data; got = { from, to }; loadErr = false;
      const mon = mondayOf(new Date()), mf = iso(mon), mt = iso(addDays(mon, 6));
      if (from <= mf && to >= mt) { // 방금 불러온 범위에 이번 주가 들어 있으면 홈·나·코치가 그대로 써요
        wkCache.set(session.user.id + mf, { t: Date.now(), p: Promise.resolve({ data: data.filter((x) => x.date >= mf && x.date <= mt), error: null }) });
      }
    }
    render();
    window.dispatchEvent(new Event("ts:sessions"));
  }

  async function save(row) {
    const q = editingId
      ? db.from(TABLE).update(row).eq("id", editingId)
      : db.from(TABLE).insert(row);
    const { error } = await q;
    if (error) { alert(explainError(error).replace(/<[^>]+>/g, "")); return false; }
    return true;
  }

  async function remove(id) {
    const { error } = await db.from(TABLE).delete().eq("id", id);
    if (error) { alert(explainError(error).replace(/<[^>]+>/g, "")); return false; }
    return true;
  }

  async function toggleDone(s) {
    const { error } = await db.from(TABLE).update({ completed: !s.completed }).eq("id", s.id);
    if (error) alert(explainError(error).replace(/<[^>]+>/g, "")); else if (!s.completed && TS.haptic) TS.haptic("ok");
    load();
  }

  // ---------- 화면 ----------
  // 🏁 대회·조정기 정보 (문진표의 대회 일정에서)
  function raceCtx() {
    const races = ((TS.getProfile && TS.getProfile() && TS.getProfile().races) || []).filter((r) => r.date);
    const raceOn = {}, taperOn = {};
    races.forEach((r) => {
      raceOn[r.date] = r;
      if (r.priority === "C") return;
      const rd = new Date(r.date + "T00:00:00");
      for (let k = 1; k <= 14; k++) { const t = iso(addDays(rd, -k)); if (!taperOn[t] || taperOn[t].k > k) taperOn[t] = { r, k }; }
    });
    const today = iso(new Date());
    const next = races.filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
    return { races, raceOn, taperOn, next, dd: next ? Math.round((new Date(next.date + "T00:00:00") - new Date(today + "T00:00:00")) / 864e5) : null };
  }
  // 달력 위 대회 카운트다운 (D-14부터는 조정기 안내를 크게)
  const tic = (k) => (TS.tic ? TS.tic(k) : ""); // 글자 옆 선 아이콘 (hub.js가 나중에 불려요)
  function raceBannerHtml(max) {
    const { next, dd } = raceCtx();
    if (!next || dd > max) return "";
    const nm = escapeHtml(next.name || next.event || "대회"), dt = next.date.slice(5).replace("-", "/");
    if (dd === 0) return `<div class="race-banner today"><div class="rb-big">${tic("flag")}오늘은 ${nm}!</div><div>준비한 대로, 처음은 천천히 — 후반에 올리기. 파이팅!</div></div>`;
    if (dd > 14) return `<div class="race-banner line"><b>${tic("flag")}${nm}</b><span>${dt}</span><em>D-${dd}</em></div>`;
    const sk = TS.E && TS.E.sportKey ? TS.E.sportKey((TS.getProfile() || {}).sport) : "run";
    const a = TS.E && TS.E.prepAdvice ? TS.E.prepAdvice(next, dd, sk) : null;
    return `<details class="race-banner hot"><summary><b>${tic("flag")}${nm}</b><span>조정기 ${15 - dd}/14일</span><em>D-${dd}</em></summary>
      <div class="rb-sub">${dt} 대회에 맞춰 훈련량을 줄이고 컨디션을 끌어올리는 <b>조정기</b>예요.</div>
      ${a ? `<ul>${a.lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>` : ""}</details>`;
  }
  function renderRaceBanner() {
    const box = $("raceBanner");
    if (!box) return;
    box.innerHTML = raceBannerHtml(60);
    const d = box.querySelector("details"); if (d) d.addEventListener("toggle", fitPlan);
  }
  function render() { renderRaceBanner(); renderMonth(); }
  addEventListener("resize", () => fitPlan());
  if (window.ResizeObserver) { // 탭을 열 때(숨김 → 보임)·탭바 크기가 정해졌을 때 다시 맞춤
    const bar = document.querySelector(".tabbar"); let k0 = "";
    const ro = new ResizeObserver(() => { if (bar && bar.classList.contains("tb-mini")) return; const k = $("week").offsetWidth + "|" + (bar ? bar.offsetHeight : 0); if (k !== k0) { k0 = k; fitPlan(); } });
    ro.observe($("week")); if (bar) ro.observe(bar);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitPlan());
  if (document.fonts && document.fonts.addEventListener) { let ft = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(ft); ft = setTimeout(() => fitPlan(), 60); }); }

  // 📅 계획 탭 = 위는 한 달 달력, 아래는 고른 날이 들어 있는 주의 훈련 목록
  // 강도(존) 색: Z1 파랑 · Z2 초록 · Z3 노랑 · Z4 주황 · Z5 빨강
  const ZCOL = window.ZONE ? window.ZONE.colors : ["#6ea8f7", "#36b374", "#eabf4a", "#ee8a42", "#dd4a62"];
  const zoneOf = (s) => (window.ZONE ? window.ZONE.zoneOfSession(s) : null);
  const SICON = { 수영: "🏊", 사이클: "🚴", 러닝: "🏃", 브릭: "🚴🏃" }; // 공유 글·한눈에 보기용
  const SPNAME = { 수영: "수영", 사이클: "자전거", 러닝: "달리기", 브릭: "이어하기" };
  const SPCOL = { 수영: "#45c8dc", 사이클: "#4a8cf5", 러닝: "#cfdcf8" }; // 이번 주 링 색
  const FEEL = { 1: "아주 가볍게", 2: "편하게", 3: "조금 숨차게", 4: "힘들게", 5: "아주 힘들게" };
  const svgI = (d, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SP_ICO = {
    러닝: '<circle cx="14.5" cy="4" r="1.7"/><path d="M8 9.5l3.5-2 3 2.2-2.5 4 3 2.3-1 5M12 13.7L9.5 17h-4M14.5 9.7l2 2h2.7"/>',
    사이클: '<circle cx="18" cy="16.5" r="3.7"/><circle cx="6" cy="16.5" r="3.7"/><path d="M6 16.5l3.5-7h6l2.5 7M9.5 9.5l3 7 3-7M8 9.5h2.5M15.5 9.5l-.7-3H17"/>',
    수영: '<circle cx="17" cy="8" r="1.9"/><path d="M4 12.5l5.5-5 4.5 4.5M2.5 16.5c1.6 0 1.6-1.3 3.2-1.3s1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3 1.3M2.5 20.5c1.6 0 1.6-1.3 3.2-1.3s1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3 1.3"/>',
    기타: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
    휴식: '<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4a8.300 8.300 0 1 0 10.500 10.500z"/>',
  };
  const isRest = (s) => s.category === "휴식"; // 강도 조절에서 쉬는 날로 바꾼 날
  // 작은 설명 한 줄. 보강을 추천하는 날이면 오른쪽에 '보강' 표시가 잘리지 않고 붙어요
  const subLine = (txt, str) => (str ? `<span class="str-l"><i>${escapeHtml(txt)}</i><em>${tic("strength")}<u>보강</u></em></span>` : `<span>${escapeHtml(txt)}</span>`), hasStr = (s) => /^- 보강:/m.test(s.notes || "");
  const spIco = (cat) => svgI(SP_ICO[cat === "브릭" ? "사이클" : cat] || SP_ICO.기타);
  // 제목에서 이모지·종목 이름을 뺀 훈련 이름 ("오전 · 🏊 수영 · 지구력 수영" → "지구력 수영"), 시간대는 따로
  const slotOf = (s) => (/^[^\wㄱ-힣]*(새벽|오전|오후|야간) · /.exec(s.title || "") || [])[1] || "";
  const bare = (s) => String(s.title || "").replace(/^[^\wㄱ-힣]*(새벽|오전|오후|야간) · /, "").replace(/^[^\wㄱ-힣]+/, "").replace(/^(달리기|자전거|수영|브릭)\s*·\s*/, "").replace(/^브릭/, "이어하기"); // 예전에 넣은 훈련 이름도 쉬운 말로
  // 달력 칸에 넣는 2~3글자 이름 — 무슨 훈련인지 한눈에
  const WORDS = [[/테스트|타임트라이얼/, "테스트"], [/(대회|레이스) (후|뒤)/, "회복"], [/브릭|이어하기/, "이어서"], [/회복/, "회복"], [/컨디션/, "가볍게"], [/롱런/, "롱런"], [/장거리/, "장거리"], [/빌드업/, "빌드업"], [/^이지/, "이지"], [/기술/, "기술"],
    [/언덕/, "언덕"], [/파틀렉/, "파틀렉"], [/역치|크루즈|CSS|FTP/, "역치"], [/VO2|인터벌/, "인터벌"], [/스프린트|스피드|반복/, "스피드"], [/템포|지속주|스윗스팟/, "템포"], [/레이스|대회/, "레이스"], [/지구력|Z2/, "지구력"]];
  const ZWORD = { 1: "회복", 2: "이지", 3: "템포", 4: "역치", 5: "인터벌" };
  function wordOf(s) {
    if (isRest(s)) return "휴식";
    const t = bare(s), hit = WORDS.find(([re]) => re.test(t));
    return hit ? hit[1] : ZWORD[zoneOf(s)] || (SPNAME[s.category] ? t.slice(0, 3) : s.category) || "훈련";
  }
  const distOf = (s) => { const l = (s.notes || "").split("\n").find((x) => x.startsWith("목표: 권장 거리 ")); return l ? l.replace("목표: 권장 거리 ", "").replace(/(수영|자전거|달리기)\s*/g, "").replace(/\s*\(.*?\)/g, "") : ""; };
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);
  // 강도 색 동그라미 + 종목 아이콘 (끝낸 훈련은 옅게)
  const chip = (s, cls) => { const z = isRest(s) ? 0 : zoneOf(s), c = z ? ZCOL[z - 1] : "#94a3b8"; return `<span class="cx-ic${s.completed ? " dn" : ""}${cls || ""}" style="--z:${c}">${spIco(s.category)}</span>`; };

  // 종목별로 이번 주에 얼마나 채웠는지 (분) — 하는 종목만큼만 링이 생겨요
  // 이번 주 요약: 링 + 종목별 분 → { ring, lg }
  function weekRings(list) {
    const cats = ["수영", "사이클", "러닝"].map((c) => {
      const L = list.filter((s) => s.category === c || (s.category === "브릭" && c !== "수영"));
      const part = (s) => { const m = s.duration_min || 0, b = +((/자전거 (\d+)분 \+ 달리기/.exec(s.notes || "") || [0, Math.round(m / 2)])[1]); return s.category !== "브릭" ? m : c === "사이클" ? Math.min(m, b) : Math.max(0, m - b); }; // 이어하기는 자전거·달리기에 나눠 세요
      const min = (a) => a.reduce((q, s) => q + part(s), 0);
      return { c, tot: min(L), done: min(L.filter((s) => s.completed)) };
    }).filter((x) => x.tot);
    if (!cats.length) return { ring: "", lg: "" };
    const one = cats.length === 1, w = one ? 9 : 7.5;
    const arcs = cats.map((x, i) => {
      const r = 38 - i * 10.5, L = 2 * Math.PI * r, p = Math.min(1, x.done / x.tot);
      return `<circle cx="44" cy="44" r="${r}" stroke="${SPCOL[x.c]}" stroke-opacity=".18"/>${p ? `<circle cx="44" cy="44" r="${r}" stroke="${SPCOL[x.c]}" stroke-linecap="round" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 44 44)"/>` : ""}`;
    }).join("");
    const pct = one ? `<text x="44" y="44" text-anchor="middle" dominant-baseline="central" font-weight="800" fill="var(--text)" stroke="none">${Math.round((cats[0].done / cats[0].tot) * 100)}%</text>` : "";
    return { ring: `<svg class="wk-r" viewBox="0 0 88 88" fill="none" stroke-width="${w}" aria-hidden="true">${arcs}${pct}</svg>`,
      lg: `<div class="wr-lg">${cats.map((x) => `<div><span style="color:${SPCOL[x.c]}">${spIco(x.c)}</span><b>${SPNAME[x.c]}</b><em><b>${x.done}</b> / ${x.tot}분</em></div>`).join("")}</div>` };
  }
  // 훈련을 그래프 덩어리로: [{ m: 분, lv: 강도 1~5, rest, h: 높이 0~1, c: 색 }] — 홈의 큰 그래프, 계획 탭의 작은 그래프, 강도 조절 창이 모두 이걸 써서 늘 같은 모양이에요
  function blocksOf(s) {
    const n = TS.parseNotes && TS.parseNotes(s); if (!n) return [];
    let b = [];
    if (n.ride && n.ride.segs && window.BIKELIB) window.BIKELIB.blocksOf(n.ride.segs).forEach((x) => { // 자전거는 와트 구간 그대로 (같은 강도가 이어지면 한 덩어리)
      const lv = x.wu || x.cd || x.p < 56 ? 1 : x.p < 76 ? 2 : x.p < 91 ? 3 : x.p < 106 ? 4 : 5, p = b[b.length - 1];
      if (p && p.lv === lv) p.m += x.m; else b.push({ m: x.m, lv });
    });
    else if (s.category !== "사이클") { const G = window.GRAPH && window.GRAPH.build(n.steps, s.category, n.z); if (G) b = G.view; }
    b = b.filter((x) => x.m > 0);
    const top = Math.max(3, Math.ceil(Math.max(0, ...b.map((x) => (x.rest ? 0 : x.lv)))));
    return b.map((x) => ({ m: x.m, lv: x.lv, rest: !!x.rest, top, h: x.rest ? 0 : Math.max(0.4, x.lv) / top, c: x.rest ? "var(--faint)" : ZCOL[Math.max(1, Math.min(5, Math.ceil(x.lv - 0.5))) - 1] }));
  }
  // 그래프 막대 (가로 = 시간, 높이·색 = 강도): 크기만 다르고 모양은 하나. 자리(<i>)는 시간대로만 나누고 색 막대(<s>)가 그 안에서 틈을 둬서, 작게 그려도 비율이 같아요
  const barsHtml = (b, lab) => b.map((x, k) => `<i style="flex-grow:${x.m.toFixed(2)}"><s class="${x.rest ? "r" : k && !b[k - 1].rest ? "g" : ""}" style="${x.rest ? "" : `height:${(x.h * 100).toFixed(1)}%;`}background:${x.c}"></s>${lab ? lab(x) : ""}</i>`).join("");
  function miniBars(s) { // 계획 탭 고른 날 카드 오른쪽
    const b = blocksOf(s);
    return b.length ? `<span class="dc-g" aria-hidden="true">${barsHtml(b)}</span>` : "";
  }
  // 📅 계획 탭은 한 화면에 딱 맞게: 남는 높이를 재서 달력 칸 높이와 아래 카드 크기를 정해요 (탭바 뒤로 잘려 보이는 부분이 없게)
  // 긴 훈련 이름은 잘리지 않게 글자를 조금 줄여요 (줄 높이는 그대로라 카드 크기는 안 변해요)
  function fitNames(root) {
    root.querySelectorAll(".dc-b > b, .wr-b > b, .wr-b > span").forEach((el) => {
      el.style.fontSize = el.style.lineHeight = ""; const w = el.clientWidth, over = el.scrollWidth;
      if (!w || over <= w) return;
      const c = getComputedStyle(el), fs = parseFloat(c.fontSize);
      el.style.lineHeight = c.lineHeight; el.style.fontSize = `${Math.max(fs * 0.62, Math.min(12.5, fs * 0.9), Math.floor((fs * w / over) * 4) / 4 - 0.25)}px`;
    });
  }
  function fitPlan() { fitPlanSize(); const w = $("week"); if (w && w.offsetWidth) fitNames(w); }
  function fitPlanSize() {
    const week = $("week"), wk = week && week.querySelector(".wk"), bar = document.querySelector(".tabbar");
    if (!wk || !week.offsetWidth) return;
    const barTop = (bar && parseFloat(getComputedStyle(bar).bottom) || 14) + (bar ? (bar.classList.contains("tb-mini") ? 64 : bar.offsetHeight) : 0);
    let y = 0; for (let e = week; e; e = e.offsetParent) y += e.offsetTop; // 탭 전환 애니메이션 중에도 맞는 자리
    const room = Math.floor(innerHeight - barTop - 10 - y) - 26 - 10; // 요일 줄 26 · 카드 위 틈 10
    const rows = [...week.querySelectorAll(".cw")], fold = calFold;
    const nE = fold ? 0 : rows.filter((r) => r.classList.contains("no")).length, nF = fold ? 1 : rows.length - nE;
    const H = (cls) => { wk.className = `wk ${cls}`; return wk.offsetHeight; };
    let ch = 75, eh = 40, h;
    const tab = week.closest(".tab"), hideBar = (v) => tab.classList.toggle("nobar", v);
    hideBar(false);
    if (fold) {
      // 목록이 길면 차례로: 큰 링 → 작은 링 → 낮은 줄 → 달력 줄 숨김 → 대회 배너도 숨김. 그래도 넘치면 달력 줄은 두고 스크롤
      const bn = $("raceBanner").offsetHeight + ($("raceBanner").firstElementChild ? 8 : 0), fit = [["big", 75, 0], ["", 75, 0], ["tight", 75, 0], ["tight mini", 75, 0], ["solo", -36, 0], ["tight solo", -36, 0], ["tight mini solo", -36, 0], ["tight mini solo", -36, bn]].find(([c, k, more]) => { h = H(c); ch = k; return h + k <= room + more; });
      if (!fit) { h = H("tight"); ch = 75; } else hideBar(fit[2] > 0);
      if (fit && fit[2]) h -= fit[2];
    }
    else {
      h = H("big"); if (h + nE * 38 + nF * 70 > room) h = H(""); if (h + nE * 34 + nF * 55 > room) h = H("xs");
      const left = room - h;
      // 자리가 남으면 달력을 더 키워서 아래 카드까지 채워요 (훈련 있는 주 먼저, 없는 주도 54까지는 같이)
      ch = nF ? Math.max(54, Math.min(86, Math.floor((left - nE * 38) / nF)), Math.min(110, Math.floor((left - nE * 54) / nF))) : 96;
      eh = nE ? Math.max(34, Math.min(nF ? 88 : 96, Math.floor((left - nF * ch) / nE))) : 40;
    }
    week.style.setProperty("--ch", Math.max(ch, 54) + "px"); week.style.setProperty("--eh", eh + "px");
    const used = h + nF * ch + nE * eh;
    wk.style.marginTop = `${ch < 0 ? 0 : 10 + (fold ? 0 : Math.max(0, room - used))}px`; // 카드는 늘 탭바 바로 위
    const pad = parseFloat(getComputedStyle(week.closest(".app")).paddingBottom) || 0;
    week.style.marginBottom = used <= room ? `${Math.min(0, Math.floor(barTop + 10 - pad) - 1)}px` : "0px"; // 딱 맞으면 스크롤도 생기지 않게
  }

  function renderMonth() {
    const { y, m, start, end } = monthGrid(), ym = `${y}-${String(m + 1).padStart(2, "0")}`;
    const now = new Date(), todayIso = iso(now);
    $("range").innerHTML = `${m + 1}월${y === now.getFullYear() ? "" : ` <small>${y}</small>`}`;
    $("today").hidden = todayIso.slice(0, 7) === ym;
    if (!selDay || selDay.slice(0, 7) !== ym) selDay = todayIso.slice(0, 7) === ym ? todayIso : iso(monthCursor);
    const visible = sessions.slice(), on = (d) => visible.filter((s) => s.date === d); // 종목을 바꿔도 달력의 일정은 모두 보여요
    const { raceOn, taperOn } = raceCtx();
    const selMon = iso(mondayOf(new Date(selDay + "T00:00:00")));
    let rows = "";
    for (let mon = new Date(start); mon <= end; mon = addDays(mon, 7)) {
      let cells = "";
      for (let i = 0; i < 7; i++) {
        const d = addDays(mon, i), dIso = iso(d), items = on(dIso), rc = raceOn[dIso], tp = !rc && taperOn[dIso];
        const jm = TS.journal && TS.journal.mark(dIso), hardest = items.slice().sort((a, b) => (zoneOf(b) || 0) - (zoneOf(a) || 0))[0];
        const say = [`${d.getMonth() + 1}월 ${d.getDate()}일`, rc ? `대회 ${rc.name || ""}` : tp ? `대회 ${tp.k}일 전` : "", ...items.map((s) => `${SPNAME[s.category] || s.category} ${bare(s)} ${s.duration_min || ""}분${s.completed ? " 완료" : ""}`)].filter(Boolean).join(", ");
        cells += `<button type="button" class="cx${d.getMonth() !== m ? " out" : ""}${dIso === todayIso ? " today" : ""}${dIso === selDay ? " sel" : ""}${tp ? " tp" : ""}" data-day="${dIso}" aria-label="${escapeHtml(say)}">
          <span class="cx-n">${d.getDate()}</span>${jm ? `<span class="cx-j">${jm}</span>` : ""}
          ${rc ? `<span class="cx-ic race">${(TS.ICO || {}).flag || ""}</span><span class="cx-t">대회</span>`
            : items.length ? `<span class="cx-g${items.length > 1 ? " two" : ""}">${items.slice(0, 2).map((s) => chip(s)).join("")}</span><span class="cx-t">${items.length > 2 ? `+${items.length - 2}` : escapeHtml(wordOf(hardest))}</span>` : ""}</button>`;
      }
      rows += `<div class="cw${iso(mon) === selMon ? " cur" : ""}${/cx-t/.test(cells) ? "" : " no"}"><div>${cells}</div></div>`;
    }

    // 고른 날이 들어 있는 주
    const wMon = new Date(selMon + "T00:00:00"), wkList = visible.filter((s) => s.date >= selMon && s.date <= iso(addDays(wMon, 6)));
    const isNow = selMon === iso(mondayOf(now)), trList = wkList.filter((s) => !isRest(s)), doneN = trList.filter((s) => s.completed).length;
    let list = "";
    for (let i = 0; i < 7; i++) {
      const d = addDays(wMon, i), dIso = iso(d), items = on(dIso), sel = dIso === selDay;
      const day = `<div class="wr-d"><small>${dIso === todayIso ? "오늘" : DAYS[i]}</small><b>${d.getDate()}</b>${!raceOn[dIso] && taperOn[dIso] ? `<em>D-${taperOn[dIso].k}</em>` : ""}</div>`;
      const cls = `wr${sel ? " sel" : ""}`;
      list += items.length ? items.map((s, k) => { const z = zoneOf(s);
        if (isRest(s)) return `<div class="${cls} rest" data-id="${s.id}" role="button" tabindex="0">${k ? '<div class="wr-d"></div>' : day}<span class="wr-b">휴식</span><span class="wr-p">${svgI('<path d="M9 6l6 6-6 6"/>', 2)}</span></div>`;
        return `<div class="${cls}${s.completed ? " done" : ""}" data-id="${s.id}" role="button" tabindex="0">${k ? '<div class="wr-d"></div>' : day}${chip(s)}
          <div class="wr-b"><b>${escapeHtml(bare(s))}</b>${subLine([slotOf(s), `${SPNAME[s.category] || s.category || ""} ${s.duration_min ? s.duration_min + "분" : ""}`.trim(), distOf(s), z && !hasStr(s) ? FEEL[z] : ""].filter(Boolean).join(" · "), hasStr(s))}</div>
          <button type="button" class="wr-c" data-done="${s.id}" aria-label="${s.completed ? "완료 취소" : "완료로 표시"}" aria-pressed="${!!s.completed}">${svgI('<path d="M5 12.500l4.5 4.500L19 7.5"/>', 2.8)}</button></div>`; }).join("")
        : `<div class="${cls} rest" data-add="${dIso}" role="button" tabindex="0" aria-label="${d.getMonth() + 1}월 ${d.getDate()}일에 훈련 추가">${day}<span class="wr-b">${raceOn[dIso] ? `${tic("flag")}${escapeHtml(raceOn[dIso].name || "대회")}` : "휴식"}</span><span class="wr-p">${svgI('<path d="M12 5v14M5 12h14"/>', 2)}</span></div>`;
    }
    // 고른 날 카드
    const wLab = isNow ? "이번 주" : `${label(wMon)}–${label(addDays(wMon, 6))}`;
    const sd = new Date(selDay + "T00:00:00"), gap = Math.round((sd - new Date(todayIso + "T00:00:00")) / 864e5), dItems = on(selDay).slice().sort((p, q) => String(p.start_time || "").localeCompare(String(q.start_time || "")));
    const dLab = gap === 0 ? "오늘" : gap === 1 ? "내일" : gap === -1 ? "어제" : `${sd.getMonth() + 1}/${sd.getDate()} ${DAYS[(sd.getDay() + 6) % 7]}`;
    const has = hasRange(selMon, iso(addDays(wMon, 6))); // 이 주를 불러왔나
    const race = raceOn[selDay], tpr = !race && taperOn[selDay], one = dItems.length === 1 && !race, todo = dItems.find((s) => !s.completed && !isRest(s));
    const dLine = (s) => isRest(s) ? "쉬는 날" : [s.completed ? "완료" : "", slotOf(s), `${SPNAME[s.category] || s.category || ""} ${s.duration_min ? s.duration_min + "분" : ""}`.trim(), distOf(s)].filter(Boolean).join(" · ");
    const chev = svgI('<path d="M9 6l6 6-6 6"/>', 2.2);
    let dc = race ? `<div class="dc-r"><span class="cx-ic race">${(TS.ICO || {}).flag || ""}</span><div class="dc-b"><span>${dLab} · 대회</span><b>${escapeHtml(race.name || race.event || "대회")}</b></div></div>` : "";
    dc += dItems.slice(0, race ? 1 : 2).map((s, k) => `<div class="dc-r${s.completed ? " done" : ""}" data-id="${s.id}" role="button" tabindex="0">${chip(s)}<div class="dc-b">${subLine((k || race ? "" : `${dLab}${tpr ? ` D-${tpr.k}` : ""} · `) + dLine(s), hasStr(s))}<b>${escapeHtml(bare(s))}</b></div>${(one && miniBars(s)) || `<i class="dc-c">${chev}</i>`}</div>`).join("");
    if (!dc) dc = `<div class="dc-r rest"><span class="cx-ic">${svgI('<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4a8.300 8.300 0 1 0 10.500 10.500z"/>', 1.9)}</span><div class="dc-b"><span>${dLab}${tpr ? ` D-${tpr.k}` : ""}</span><b>${wkList.length ? "휴식" : has ? "훈련이 없어요" : loadErr ? "불러오지 못했어요" : "불러오는 중…"}</b></div></div>`;
    const more = dItems.length - (race ? 1 : 2), jm = TS.journal && gap <= 0 ? (TS.journal.mark(selDay) || svgI('<path d="M5 19h3.500L19 8.500 15.500 5 5 15.500zM13 7.500l3.500 3.500"/>', 1.9)) : "";
    const acts = [
      wkList.length ? "" : has ? '<button type="button" class="primary" data-plan="1">자동 계획 넣기</button>' : loadErr ? '<button type="button" class="primary" data-again="1">다시 불러오기</button>' : "",
      gap === 0 && todo ? `<button type="button" class="primary" data-go="${todo.id}">${todo.category === "수영" ? "" : svgI('<path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="none"/>')}${todo.category === "수영" ? "기록하기" : "시작하기"}</button>` : "",
      gap < 0 && one && todo ? `<button type="button" data-done="${todo.id}">완료로 표시</button>` : "",
      one ? `<button type="button" data-view="${dItems[0].id}">자세히</button>` : "",
      more > 0 ? `<button type="button" data-fold="1">${more}개 더 보기</button>` : "",
      !dItems.length && has ? `<button type="button" data-add="${selDay}">${wkList.length ? "훈련 추가" : "직접 추가"}</button>` : "",
      jm ? `<button type="button" class="dc-j" data-jn="${selDay}" aria-label="일지 쓰기">${jm}</button>` : ""].join("");

    const { ring, lg } = weekRings(wkList), week = $("week");
    week.className = `pl${calFold ? " fold" : ""}`;
    week.innerHTML = `<div class="cal"><div class="cw-h">${DAYS.map((x) => `<span>${x}</span>`).join("")}</div>${rows}</div>
      <section class="wk">${wkList.length ? '<button type="button" class="wk-grab" aria-label="달력 접기 펼치기"><i></i></button>' : '<span class="wk-grab"></span>' /* 비어 있는 주는 접을 게 없어요 */}
        <div class="wk-h${ring ? "" : " nr"}">${ring}<div class="wk-t"><h2>${wLab}</h2><span>${wkList.length ? `${trList.length}회 중 <b>${doneN}회</b> 완료` : has ? "비어 있어요" : ""}</span></div>
          ${wkList.length ? '<button type="button" class="wk-o" data-fold="1"></button>' : ""}${lg}</div>
        <div class="wk-d">${dc}<div class="dc-a">${acts}</div></div>
        <div class="wk-l">${list}</div>
      </section>`;
    const byId = (id) => sessions.find((x) => String(x.id) === id);
    week.querySelectorAll(".cx").forEach((b) => { b.onclick = () => { selDay = b.dataset.day; if (selDay.slice(0, 7) !== ym) { monthCursor = new Date(+selDay.slice(0, 4), +selDay.slice(5, 7) - 1, 1); load(); } else renderMonth(); }; });
    week.querySelectorAll("[data-done]").forEach((c) => { c.onclick = (e) => { e.stopPropagation(); const s = byId(c.dataset.done); if (s) toggleDone(s); }; });
    const press = (el, fn) => { el.onclick = fn; if (el.tagName !== "BUTTON") el.onkeydown = (e) => { if (e.target === el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fn(); } }; };
    const show = (id) => { const s = byId(id); if (s) (TS.sessHtml ? openView(s) : openForm(s)); };
    week.querySelectorAll("[data-id]").forEach((el) => press(el, () => show(el.dataset.id)));
    week.querySelectorAll("[data-view]").forEach((el) => press(el, () => show(el.dataset.view)));
    week.querySelectorAll("[data-go]").forEach((el) => press(el, () => TS.startSession(byId(el.dataset.go))));
    week.querySelectorAll("[data-add]").forEach((el) => press(el, () => openForm(null, el.dataset.add)));
    const ag = week.querySelector("[data-again]"); if (ag) ag.onclick = () => { ag.disabled = true; load(); };
    const pb = week.querySelector("[data-plan]"); if (pb) pb.onclick = () => $("planBtn").click();
    if (TS.journal) TS.journal.bind(week);
    // '스케줄 보기' = 달력은 이번 주 한 줄로 접고, 그 주 훈련을 모두 보여줘요 · 손잡이를 위아래로 밀어도 같아요
    const grab = week.querySelector(".wk-grab"), sec = week.querySelector(".wk"), wo = week.querySelector(".wk-o");
    const say = () => { if (!wo) return; grab.setAttribute("aria-expanded", String(!calFold)); wo.innerHTML = `${calFold ? "달력 보기" : "스케줄 보기"}${svgI(calFold ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>', 2.4)}`; wo.setAttribute("aria-label", calFold ? "한 달 달력 보기" : `${wLab} 스케줄 보기`); };
    const fold = (v) => { if (v && !wkList.length) return; calFold = v; week.classList.toggle("fold", v); say(); if (scrollY) scrollTo(0, 0); fitPlan(); };
    if (calFold && !wkList.length) { calFold = false; week.classList.remove("fold"); }
    say();
    let y0 = null, moved = false;
    [grab, week.querySelector(".wk-h")].forEach((el) => {
      el.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; moved = false; }, { passive: true });
      el.addEventListener("touchend", (e) => { const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dy) > 14) { moved = true; fold(dy < 0); } }, { passive: true });
    });
    grab.onclick = () => { if (moved) { moved = false; return; } fold(!calFold); };
    week.querySelectorAll("[data-fold]").forEach((b) => { b.onclick = () => { if (moved) { moved = false; return; } fold(!calFold); }; });
    fitPlan();

    const inMonth = visible.filter((s) => s.date.slice(0, 7) === ym), mins = inMonth.reduce((a, s) => a + (s.duration_min || 0), 0);
    $("planStat").textContent = inMonth.length ? `${m + 1}월 훈련 ${inMonth.length}회 · 완료 ${inMonth.filter((s) => s.completed).length}회 · ${hm(mins)}` : `${m + 1}월에는 훈련이 없어요`;
  }

  // ---------- 📤 스케줄 공유 · 🔍 한눈에 보기 (지금 보고 있는 달) ----------
  function shownList() {
    const from = iso(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1)), to = iso(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0));
    return { from, to, list: sessions.filter((s) => s.date >= from && s.date <= to).sort((a, b) => (a.date + (a.start_time || "")).localeCompare(b.date + (b.start_time || ""))) };
  }
  const dayLab = (d) => { const t = new Date(d + "T00:00:00"); return `${t.getMonth() + 1}/${t.getDate()}(${"일월화수목금토"[t.getDay()]})`; };
  const lineOf = (s) => { const z = zoneOf(s); return `${SICON[s.category] || "•"} ${s.title}${s.duration_min ? ` · ${s.duration_min}분` : ""}${z ? ` · Z${z}` : ""}${s.completed ? " ✅" : ""}`; };
  async function shareSchedule() {
    const { from, to, list } = shownList();
    const byDay = {}; list.forEach((s) => { (byDay[s.date] = byDay[s.date] || []).push(s); });
    const days = Object.keys(byDay).sort();
    const title = `📅 ZONE 훈련 스케줄 ${dayLab(from)} ~ ${dayLab(to)}`;
    const text = [title, ...days.map((d) => `\n${dayLab(d)}\n${byDay[d].map((s) => "  " + lineOf(s)).join("\n")}`), "\n🏊🚴🏃 ZONE에서 같이 훈련해요", "https://2wwkmv8ffm-bot.github.io/training-schedule/"].join("\n");
    if (!list.length) { alert("이 기간에 공유할 훈련이 없어요."); return; }
    if (navigator.share) { try { await navigator.share({ title: "ZONE 훈련 스케줄", text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    if (await copyTxt(text)) alert("스케줄을 복사했어요! 카톡·문자 창에 붙여넣기 해 주세요."); else prompt("아래 내용을 복사해 주세요", text);
  }
  function openWide() {
    const { from, to, list } = shownList();
    let d = document.getElementById("wideDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "wideDlg"; d.className = "wide-dlg"; document.body.appendChild(d); }
    const days = []; for (let t = new Date(from + "T00:00:00"); iso(t) <= to; t = addDays(t, 1)) days.push(iso(t));
    const today = iso(new Date());
    d.innerHTML = `<div class="wide-hd"><b>${monthCursor.getMonth() + 1}월 한눈에 보기</b><span class="hint">${dayLab(from)} ~ ${dayLab(to)}</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="wide-body">${days.map((dd) => { const its = list.filter((s) => s.date === dd);
        return `<div class="wide-row${dd === today ? " today" : ""}"><div class="wide-day">${dayLab(dd)}</div><div class="wide-items">${its.length ? its.map((s) => { const z = zoneOf(s); return `<span class="wide-it${s.completed ? " dn" : ""}" style="border-left-color:${z ? ZCOL[z - 1] : COLORS[s.category] || COLORS.기타}">${escapeHtml(lineOf(s))}</span>`; }).join("") : '<span class="hint">휴식</span>'}</div></div>`; }).join("")}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    if (!d.open) d.showModal();
  }
  // 📤 하루 훈련 공유 (그날의 모든 훈련)
  async function shareDay(date) {
    const list = sessions.filter((x) => x.date === date).sort((a, b) => (a.start_time || "").localeCompare(b.start_time || ""));
    if (!list.length) return;
    const text = [`📅 ${dayLab(date)} 훈련 — ZONE`, ...list.map((x) => `${lineOf(x)}${x.notes ? `\n${String(x.notes).split("\n").filter((l) => l && !/^\[자동 계획\]/.test(l)).slice(0, 6).map((l) => "  · " + l.replace(/^[·•-]\s*/, "")).join("\n")}` : ""}`), "", "🏊🚴🏃 ZONE에서 같이 훈련해요", "https://2wwkmv8ffm-bot.github.io/training-schedule/"].join("\n");
    if (navigator.share) { try { await navigator.share({ title: "ZONE 훈련", text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    if (await copyTxt(text)) alert("이날 훈련을 복사했어요! 카톡·문자 창에 붙여넣기 해 주세요."); else prompt("아래 내용을 복사해 주세요", text);
  }
  // ⛶ 훈련 하나를 화면 가득 크게 (구성·강도·대안을 모두 펼쳐서)
  function openBig(s, isToday) {
    let d = document.getElementById("bigDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "bigDlg"; d.className = "wide-dlg"; document.body.appendChild(d); }
    d.innerHTML = `<div class="wide-hd"><b>${dayLab(s.date)}</b><span class="hint"></span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="wide-body big-body">${TS.sessHtml(s, isToday)}</div>`;
    d.querySelectorAll("details").forEach((x) => { x.open = true; });
    d.querySelector(".wide-x").onclick = () => d.close();
    if (!d.open) d.showModal();
  }
  setTimeout(() => { window.TS.shareSchedule = shareSchedule; window.TS.openWide = openWide; }, 0); // 앱 준비(window.TS)가 끝난 뒤에 연결

  // ---------- 훈련 보기 (홈처럼 깔끔하게: 거리·시간·강도·RPE → 구성 → 포인트) ----------
  function openView(s, at) { // at = 열자마자 보여줄 칸 (보강 추천)
    let d = document.getElementById("viewDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "viewDlg"; document.body.appendChild(d); }
    const y = d.open && d.dataset.id === String(s.id) ? d.querySelector(".vw-b").scrollTop : 0; d.dataset.id = s.id; // 고치고 다시 그려도 보던 자리 그대로
    if (d.open) d.close();
    const dt = new Date(s.date + "T00:00:00");
    const isToday = s.date === iso(new Date());
    const when = `${dt.getMonth() + 1}월 ${dt.getDate()}일 ${"일월화수목금토"[dt.getDay()]}요일${s.start_time ? " · " + s.start_time.slice(0, 5) : ""}`;
    d.innerHTML = `<div class="vw"><header class="vw-h"><span>${isToday ? "오늘 · " : ""}${escapeHtml(when)}</span>
        <span class="view-tools"><button type="button" data-v="share" aria-label="이날 훈련 공유" title="이날 훈련 공유"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.5M7.5 7.5L12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/></svg></button><button type="button" data-v="big" aria-label="크게 보기" title="크게 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4H20v5.5M20 4l-6.5 6.5M9.5 20H4v-5.5M4 20l6.5-6.5"/></svg></button><button type="button" class="x-btn" data-v="x" aria-label="닫기">✕</button></span></header>
      <div class="vw-b">${TS.sessHtml(s, isToday)}</div>
      <footer class="view-acts">
        <button type="button" data-v="edit">${TS.ICO.edit}수정</button>
        ${TS.coach && !s.completed && !/🏁/.test(s.title) && ["수영", "사이클", "러닝", "브릭", "휴식"].includes(s.category) ? `<button type="button" data-v="ai">${TS.ICO.level}강도 조절하기</button>` : ""}
        ${isRest(s) && !s.completed ? "" : `<button type="button" class="${s.completed || (isToday && !isRest(s)) ? "" : "primary"}" data-v="done">${s.completed ? "완료 취소" : `${TS.ICO.check}완료`}</button>`}</footer>
    </div>`;
    d.querySelector('[data-v="x"]').onclick = () => d.close();
    d.querySelector('[data-v="share"]').onclick = () => shareDay(s.date); // 📤 이날 훈련만 공유
    d.querySelector('[data-v="big"]').onclick = () => openBig(s, isToday); // ⛶ 구성·강도·대안까지 화면 가득
    d.querySelector('[data-v="edit"]').onclick = () => openForm(s); // 보던 창은 그대로 두고 위에 열어요 → 닫으면 여기로 돌아와요
    const dn = d.querySelector('[data-v="done"]'); if (dn) dn.onclick = () => { d.close(); toggleDone(s); };
    const ai = d.querySelector('[data-v="ai"]');
    if (ai) ai.onclick = () => TS.coach.openAdjust(s.date, s, { done: (n) => { if (d.open) openView(n); } }); // 바꾸면 바뀐 훈련을 그 자리에서 보여줘요
    const st = d.querySelector("[data-start]");
    if (st) st.onclick = () => { d.close(); TS.startSession(s); };
    d.onclick = (e) => { if (e.target === d) d.close(); };
    d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true }); const vb = d.querySelector(".vw-b"), to = at && vb.querySelector(at); vb.scrollTop = to ? to.getBoundingClientRect().top - vb.getBoundingClientRect().top - 12 : y; // 첫 버튼(공유)에 파란 테두리가 켜진 채 열리지 않게
  }

  // ---------- 입력 폼 ----------
  const noEmo = (t) => String(t || "").replace(/\p{Extended_Pictographic}[\uFE0F\u200D]*\s*/gu, "").trim(); // 이름 칸에는 그림 글자를 빼고 보여줘요 (저장할 땐 앞머리 그대로)
  function openForm(s, dateIso) {
    const f = $("form");
    f.reset();
    editingId = s ? s.id : null;
    $("formTitle").textContent = s ? "훈련 수정" : "훈련 추가";
    $("del").style.visibility = s ? "visible" : "hidden";
    f.title.value = s ? noEmo(s.title) : "";
    f.date.value = s ? s.date : dateIso || iso(new Date());
    f.start_time.value = s && s.start_time ? s.start_time.slice(0, 5) : "";
    const cats = sportCats().slice();
    if (s && !cats.includes(s.category)) cats.push(s.category);
    f.category.innerHTML = cats.map((c) => `<option value="${escapeHtml(c)}">${c === "브릭" ? "이어하기 (자전거→달리기)" : escapeHtml(c)}</option>`).join("");
    f.category.value = s ? s.category : cats[0];
    f.duration_min.value = s && s.duration_min != null ? s.duration_min : "";
    f.intensity.value = s && s.intensity ? s.intensity : "";
    f.notes.value = s && s.notes ? s.notes : "";
    f.completed.checked = !!(s && s.completed);
    $("dlg").showModal();
    f.querySelector(".sh-b").scrollTop = 0;
  }

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const row = {
      title: f.title.value.trim(),
      date: f.date.value,
      start_time: f.start_time.value || null,
      category: f.category.value,
      duration_min: f.duration_min.value === "" ? null : Number(f.duration_min.value),
      intensity: f.intensity.value || null,
      notes: f.notes.value.trim() || null,
      completed: f.completed.checked,
    };
    if (!row.title || !row.date) return;
    const old = editingId && sessions.find((x) => x.id === editingId);
    if (old && noEmo(old.title) !== old.title) row.title = noEmo(old.title) === row.title ? old.title : (/^[^\wㄱ-힣]+/.exec(old.title) || [""])[0] + row.title;
    $("save").disabled = true;
    const ok = await save(row);
    $("save").disabled = false;
    if (ok) {
      const vd = document.getElementById("viewDlg"), was = editingId && sessions.find((x) => x.id === editingId);
      $("dlg").close();
      if (vd && vd.open) openView(Object.assign({}, was || { id: editingId }, row)); // 자세히 화면에서 고쳤으면 고친 내용으로 다시
      weekStart = mondayOf(new Date(row.date + "T00:00:00"));
      monthCursor = new Date(+row.date.slice(0, 4), +row.date.slice(5, 7) - 1, 1);
      selDay = row.date;
      load();
    }
  });

  $("del").onclick = async () => {
    if (!editingId || !await ask("이 훈련을 삭제할까요?")) return;
    if (await remove(editingId)) { $("dlg").close(); const vd = document.getElementById("viewDlg"); if (vd && vd.open) vd.close(); load(); }
  };
  $("cancel").onclick = () => $("dlg").close();
  $("add").onclick = () => openForm(null, selDay);
  const shiftMonth = (k) => { monthCursor = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + k, 1); selDay = null; load(); };
  $("prev").onclick = () => shiftMonth(-1);
  $("next").onclick = () => shiftMonth(1);
  // ⋯ 메뉴: 자주 안 쓰는 버튼은 여기로 (자동 계획 보기 #planBtn 은 profile.js가 연결)
  $("planMore").onclick = () => $("planMoreDlg").showModal();
  $("planMoreDlg").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b && e.target !== $("planMoreDlg")) return;
    $("planMoreDlg").close();
    if (b && b.dataset.pm === "wide") openWide();
    if (b && b.dataset.pm === "share") shareSchedule();
  });
  $("today").onclick = () => { weekStart = mondayOf(new Date()); monthCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1); selDay = iso(new Date()); load(); };

  // ---------- 활동 기록 저장소 (Supabase, 테이블이 없으면 이 기기에 저장) ----------
  const ACT = "activities";
  const LS_ACT = "training.activities";
  const ACT_SPORTS = {
    run:  { name: "달리기", icon: "🏃", cat: "러닝" },
    bike: { name: "자전거", icon: "🚴", cat: "사이클" },
    swim: { name: "수영",   icon: "🏊", cat: "수영" },
    walk: { name: "걷기",   icon: "🚶", cat: "기타" },
    tri:  { name: "철인3종", icon: "🏅", cat: "브릭" },
  };
  // cloud: 로그인 + schema_community.sql 실행 시 Supabase에 저장 / reason: 왜 이 기기에만 저장되는지
  const store = { cloud: false, reason: "login" };
  function lsActs() { try { return JSON.parse(localStorage.getItem(LS_ACT) || "[]"); } catch (e) { return []; } }
  function lsSaveActs(a) { try { localStorage.setItem(LS_ACT, JSON.stringify(a)); return true; } catch (e) { return false; } } // false = 휴대폰 저장 공간 없음
  function notifyActs() { actsCache = null; window.dispatchEvent(new Event("ts:activities")); }
  // 💾 내 활동 목록(GPS 경로 포함)은 한 번 받으면 기억해 둬요 — 추가·삭제·공개 범위를 바꾸면(notifyActs) 다시 받아요
  //    다른 기기에서 올린 기록도 보이게, 앱을 2분 넘게 안 보다가 다시 열면 새로 받아요
  let actsCache = null, actsUser = null, hiddenAt = 0, lastCloud = null; // lastCloud: 마지막으로 잘 불러온 내 기록
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 2 * 60e3 && session.user) notifyActs();
    hiddenAt = 0;
  });

  // 공개 설정 (기본: 나만 · 출발/도착 200m 가리기)
  const PRIV_KEY = "training.privacy";
  function privacy() {
    try {
      const p = Object.assign({ visibility: "private" }, JSON.parse(localStorage.getItem(PRIV_KEY) || "{}"), { hideEnds: true }); // 🔒 출발·도착 200m는 항상 숨겨요 (집 위치 보호)
      if (p.visibility !== "public" && p.visibility !== "private") p.visibility = "private"; // 예전 '친구만' 값 → 나만으로
      return p;
    }
    catch (e) { return { visibility: "private", hideEnds: true }; }
  }
  function setPrivacy(p, pulled) { try { localStorage.setItem(PRIV_KEY, JSON.stringify(Object.assign(privacy(), p))); } catch (e) { /* 무시 */ } if (!pulled && window.TS && TS.auth && TS.auth.setPref) TS.auth.setPref({ vis: privacy().visibility }); }
  // 출발·도착 근처 m미터를 잘라 집 위치가 드러나지 않게
  function trimRoute(route, m = 200) {
    if (!route || route.length < 3) return route;
    const cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + hav(route[i - 1][0], route[i - 1][1], route[i][0], route[i][1]));
    const tot = cum[cum.length - 1];
    if (tot < m * 3) return null;
    return route.filter((_, i) => cum[i] >= m && cum[i] <= tot - m);
  }

  const fullRoute = (a) => { const r = a.activity_routes; const x = Array.isArray(r) ? r[0] : r; return x && x.route; };
  async function listActivities() {
    const uid = session.user ? session.user.id : null;
    if (!actsCache || actsUser !== uid) {
      actsUser = uid;
      const p = actsCache = fetchActivities();
      p.catch(() => { if (actsCache === p) actsCache = null; });
    }
    const all = await actsCache;
    return all.slice(); // 받는 쪽이 목록을 정렬·자르기해도 기억해 둔 목록은 그대로
  }
  async function fetchActivities() {
    const local = lsActs().map((x) => ({ ...x, local: true }));
    let cloud = [];
    if (!session.user) { store.cloud = false; store.reason = "login"; lastCloud = null; }
    else {
      const { data, error } = await db.from(ACT).select("*, activity_routes(route)").eq("user_id", session.user.id)
        .order("started_at", { ascending: false }).limit(2000);
      if (error) { store.cloud = false; store.reason = "sql"; actsCache = null; if (lastCloud && lastCloud.uid === session.user.id) cloud = lastCloud.list; } // 실패는 기억하지 않아요 (다음에 다시 시도) · 아까 불러온 기록은 그대로 보여줘요
      else {
        store.cloud = true;
        cloud = data.map((a) => { const full = fullRoute(a); const { activity_routes, ...rest } = a; void activity_routes; return full ? { ...rest, route: full } : rest; });
        lastCloud = { uid: session.user.id, list: cloud };
        if (local.some(mineLocal)) setTimeout(() => sendLocal().catch(() => {}), 0); // 인터넷이 돌아왔어요 → 이 기기에만 남은 내 기록을 올려요
      }
    }
    const all = [...cloud, ...local].map((a) => (/^[🍎⌚🚴]/u.test(a.title || "") ? { ...a, title: a.title.replace(/^[^\wㄱ-힣]+/, "") } : a)); // 예전 기록 제목 앞의 그림 글자는 빼고 보여줘요
    all.sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));
    return all;
  }
  async function cloudInsert(a) {
    const u = session.user;
    const pv = privacy();
    const full = a.route && a.route.length > 1 ? a.route : null;
    const pub = full && pv.hideEnds ? trimRoute(full) : full;
    const { local, id, created_at, uid, ...clean } = a;
    void local; void id; void created_at; void uid;
    // 스트라바 약관: 스트라바에서 받은 기록은 본인만 볼 수 있게 항상 '나만'
    const vis = a.source === "strava" ? "private" : a.visibility || pv.visibility;
    let row = { ...clean, visibility: vis, route: pub && pub.length > 1 ? pub : null, user_id: u.id };
    let { data, error } = await db.from(ACT).insert(row).select().single();
    // 아직 SQL을 안 돌려서 없는 칸(심박, external_id 등)이 있으면 그 칸만 빼고 다시 저장
    for (let i = 0; i < 6 && error && error.code === "PGRST204"; i++) {
      const m = /'([a-z_]+)' column/.exec(error.message || "");
      if (!m || !(m[1] in row)) break;
      if (/hr|device/.test(m[1])) store.missingHrCols = true;
      const { [m[1]]: _drop, ...rest } = row;
      void _drop;
      row = rest;
      ({ data, error } = await db.from(ACT).insert(row).select().single());
    }
    if (error || !data) return { error: error || { message: "저장 결과를 받지 못했어요" } };
    if (full) await db.from("activity_routes").insert({ activity_id: data.id, user_id: u.id, route: full });
    // 기록은 저장만 해요 — 커뮤니티에는 내가 ✍️ 올리기로 직접 올릴 때만 올라가요
    void vis;
    return { data: { ...data, route: full || data.route } };
  }
  // ✅ 계획 → 기록 연결: 같은 날 같은 종목의 계획 훈련을 자동으로 '완료'로 바꿔요
  async function autoDone(a) {
    const sp = ACT_SPORTS[a.sport]; if (!sp || !a.started_at) return;
    const d = new Date(a.started_at), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const s = (sessions || []).find((x) => x.date === day && !x.completed && (x.category === sp.cat || x.category === "브릭"));
    if (!s) return;
    const { error } = await db.from(TABLE).update({ completed: true }).eq("id", s.id);
    if (!error) { load(); const el = document.createElement("div"); el.className = "toast"; el.textContent = `오늘 계획 '${bare(s)}' 완료로 표시했어요`; document.body.appendChild(el); setTimeout(() => el.remove(), 3500); }
  }
  async function addActivity(a) {
    if (session.user) {
      const { data, error } = await cloudInsert(a);
      if (!error) { store.cloud = true; notifyActs(); autoDone(a).catch(() => {}); return data; }
      store.cloud = false; store.reason = "sql";
    }
    const row = { ...a, id: "local-" + Date.now(), created_at: new Date().toISOString(), local: true, ...(session.user ? { uid: session.user.id } : {}) }; // uid: 누구 기록인지 (다시 연결되면 그 계정으로 저절로 올려요)
    const all = lsActs(); all.unshift(row);
    if (!lsSaveActs(all)) return { ...row, unsaved: true }; // 서버도 기기도 저장 못 함 → 부른 쪽에서 안내하고 기록을 지키게
    notifyActs();
    return row;
  }
  // 이 기기에만 있던 기록을 로그인한 계정으로 올리기
  const mineLocal = (a) => !!(a.uid && session.user && a.uid === session.user.id); // 이 계정으로 저장하려다 못 올린 기록
  let sending = null; // 동시에 두 번 올려서 같은 기록이 두 개 생기지 않게
  function sendLocal(all) { // all: 로그인하기 전에 이 기기에 남긴 기록까지
    if (sending) return sending;
    sending = (async () => {
      const u = session.user; let ok = 0, fail = 0;
      if (!u) return { ok, fail };
      for (const a of lsActs().filter((x) => all || mineLocal(x))) {
        // 저장은 됐는데 답만 못 받은 기록일 수 있어요 → 서버에 똑같은 게 있으면 또 넣지 않아요
        const { data: has, error: e0 } = await db.from(ACT).select("id").eq("user_id", u.id).eq("started_at", a.started_at).eq("sport", a.sport).eq("duration_s", a.duration_s).limit(1);
        const e = e0 || (has && has.length ? null : (await cloudInsert(a)).error);
        if (e) { fail++; if (/fetch|network|abort/i.test(e.message || "")) break; continue; }
        ok++;
        lsSaveActs(lsActs().filter((x) => x.id !== a.id)); // 올린 것만 빼요 (그사이 새로 저장한 기록은 그대로)
        if (a.session_id) { await db.from(TABLE).update({ completed: true }).eq("id", a.session_id); load(); } else autoDone(a).catch(() => {});
      }
      return { ok, fail };
    })().finally(() => { sending = null; });
    return sending.then((r) => { if (r.ok) notifyActs(); return r; });
  }
  async function uploadLocal() {
    if (sending) await sending.catch(() => {});
    return sendLocal(true);
  }
  async function deleteActivity(a) {
    if (a.local) lsSaveActs(lsActs().filter((x) => x.id !== a.id));
    else {
      const { error } = await db.from(ACT).delete().eq("id", a.id);
      if (error) { alert(explainError(error).replace(/<[^>]+>/g, "")); return false; }
    }
    notifyActs();
    return true;
  }
  async function setVisibility(a, v) {
    if (a.local) return false;
    if (a.source === "strava" && v !== "private") { alert("스트라바에서 가져온 기록은 스트라바 약관상 본인만 볼 수 있어요."); return false; }
    const { error } = await db.from(ACT).update({ visibility: v }).eq("id", a.id);
    if (error) { alert(explainError(error).replace(/<[^>]+>/g, "")); return false; }
    // 커뮤니티 글도 같은 공개 범위로 (없으면 새로 올리기)
    const { data: posts } = await db.from("posts").select("id").eq("activity_id", a.id);
    if (posts && posts.length) await db.from("posts").update({ visibility: v }).eq("activity_id", a.id);
    // (활동에서는 커뮤니티 글을 새로 만들지 않아요)
    a.visibility = v;
    notifyActs();
    return true;
  }

  // ---------- 숫자 표시 ----------
  const pad = (n) => String(n).padStart(2, "0");
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }
  function fmtPace(spk) { // 1km당 초 → 5'10"
    if (!spk || !isFinite(spk) || spk <= 0 || spk >= 3600) return "-'--\"";
    let m = Math.floor(spk / 60), s = Math.round(spk % 60);
    if (s === 60) { m += 1; s = 0; }
    return `${m}'${pad(s)}"`;
  }
  const fmtKm = (m) => ((m || 0) / 1000).toFixed(2);
  function hav(lat1, lng1, lat2, lng2) { // 두 지점 사이 거리(m)
    const R = 6371000, r = (x) => (x * Math.PI) / 180;
    const dLat = r(lat2 - lat1), dLng = r(lng2 - lng1);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // ---------- 💡 로딩 중 ZONE 꿀팁 ----------
  // 화면이 0.5초 넘게 '불러오는 중…'이면 앱 사용·설정 꿀팁을 하나 보여 줘요 (빨리 뜨면 안 보여요)
  const TIPS = [
    "홈에서 '운동 시작'을 누르면 GPS로 거리 · 페이스 · 경로가 자동으로 기록돼요.",
    "나 → 심박 존 가이드에서 나이만 넣으면 내 심박 존을 계산해 줘요.",
    "친구 10명을 초대하면 코칭 멤버십 한 달 무료 쿠폰을 받아요.",
    "글을 올릴 때 공개 범위를 전체 공개 · 친구만 · 나만 중에서 고를 수 있어요.",
    "다른 사람 프로필에서 팔로우하면 그 사람 운동이 내 피드에 떠요.",
    "나 → 앱 설정에서 새 기록의 기본 공개 범위를 정할 수 있어요.",
    "나 → 앱 설정 → 알림에서 좋아요 · 댓글 알림을 켜고 끌 수 있어요.",
  ];
  // 🏃 화면 가운데에서 달리는 그림 (앱 아이콘과 같은 선 그림 · 움직임은 index.html .rn 묶음)
  const RUNNER = (document.querySelector("#boot .rn") || {}).outerHTML || ""; // 그림은 index.html 맨 위 #boot에 한 번만 적어 두고 같이 써요
  function loadingHtml() {
    return `<div class="ld" role="status">${RUNNER}<b>불러오는 중…</b><p class="zone-tip"></p></div>`;
  }
  function startTip(box) { // loadingHtml을 넣은 뒤 불러요
    const el = box && box.querySelector(".zone-tip");
    if (!el) return;
    setTimeout(() => { if (el.isConnected) { el.innerHTML = "<b>ZONE 꿀팁</b> · 혹시 아셨나요? " + escapeHtml(TIPS[Math.floor(Math.random() * TIPS.length)]); el.classList.add("on"); } }, 500);
  }

  // ---------- 앱 안 확인창 ----------
  // 브라우저 기본 confirm/alert 창은 일부 브라우저·앱 안 브라우저에서 막혀서(바로 '취소'로 처리됨) 앱이 직접 띄워요.
  function ask(msg, okLabel = "확인", cancelLabel = "취소") {
    return new Promise((resolve) => {
      let d = document.getElementById("askDlg");
      if (!d) { d = document.createElement("dialog"); d.id = "askDlg"; document.body.appendChild(d); }
      if (d.open) d.close();
      d.innerHTML = `<div style="padding:20px;display:grid;gap:16px"><p style="margin:0;white-space:pre-line;line-height:1.6;font-size:15px">${escapeHtml(msg)}</p>
        <div class="actions"><div class="right">${cancelLabel ? `<button type="button" data-a="0">${cancelLabel}</button>` : ""}
        <button type="button" class="primary" data-a="1">${okLabel}</button></div></div></div>`;
      const done = (v) => { d.close(); resolve(v); };
      d.querySelectorAll("[data-a]").forEach((b) => { b.onclick = () => done(b.dataset.a === "1"); });
      d.oncancel = (e) => { e.preventDefault(); done(false); };
      d.showModal();
    });
  }
  window.alert = (m) => { ask(String(m), "확인", null); };

  // 다른 파일(profile.js, tracker.js, hub.js)에서 쓰는 공용 도구
  window.TS = {
    OS, copy: copyTxt, savePhoto, // 아이폰 · 안드로이드 차이는 여기서 한 번에 맞춰요
    spIco, // 종목 선 아이콘 (훈련 계획 화면에서도 같은 그림)
    // 🎨 계획 탭과 같은 부품 — 홈·나·커뮤니티가 같은 모양을 쓰도록
    ui: { fitNames, subLine, svg: svgI, chip, wordOf, bare, slotOf, distOf, blocksOf, barsHtml, weekRings, raceBannerHtml, FEEL, SPNAME, view: (s, at) => openView(s, at), done: (s) => toggleDone(s), add: (d) => openForm(null, d),
      act: (k) => { const c = { run: "러닝", bike: "사이클", swim: "수영" }[k]; return { ico: spIco(c || "기타"), col: SPCOL[c] || "#a5b4fc" }; }, // 기록(활동)의 종목 아이콘·색
      em: (k) => { const c = { run: "러닝", bike: "사이클", swim: "수영" }[k]; return `<span class="sp-em" style="color:${SPCOL[c]}">${spIco(c)}</span>`; } }, // 글자 옆에 붙이는 종목 아이콘 (달력과 같은 그림)
    db, SPORTS, COLORS, DAYS, TABLE, ACT_SPORTS, store,
    iso, addDays, mondayOf, escapeHtml, explainError,
    fmtDur, fmtPace, fmtKm, hav, pad,
    ask, NET_MSG, loadingHtml, startTip, isNetErr: (e) => !!e && (navigator.onLine === false || /fetch|network|abort|load failed/i.test(String((e && e.message) || e))),
    listActivities, addActivity, deleteActivity, uploadLocal, setVisibility, privacy, setPrivacy, trimRoute, mine, session,
    lsLocalCount: () => lsActs().length,
    toast(msg, ms) { // 짧은 알림: 창이 열려 있으면 그 창 위에 (안 그러면 창 뒤에 가려져요)
      const el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); el.textContent = msg;
      ((window.ZONE_TOP && window.ZONE_TOP()) || document.body).appendChild(el); setTimeout(() => el.remove(), ms || 2600);
    },
    async setUser(u) { // auth.js가 로그인 상태가 바뀔 때 불러요
      const other = (session.user && session.user.id) !== (u && u.id);
      if (other) { sessions = []; got = null; loadErr = false; }
      session.user = u || null;
      if (other && u) { render(); if (TS.homeWait) TS.homeWait(); } // 로그인했는데 일정이 아직 안 왔으면 '계획이 없어요' 대신 '불러오는 중'
      actsCache = null;
      await load();
      notifyActs();
    },
    getWeekStart: () => weekStart,
    setWeek(d) { weekStart = mondayOf(d); const now = new Date(), t = iso(weekStart) === iso(mondayOf(now)) ? now : d; monthCursor = new Date(t.getFullYear(), t.getMonth(), 1); selDay = iso(t); load(); }, // 이번 주면 오늘을 골라 보여줘요
    newDay, hasRange, pending,
    reload: load,
    weekSessions,
    getSessions: () => sessions,
    setSport(name) { sport = SPORTS[name] ? name : null; render(); },
  };

  window.addEventListener("ts:journal", () => render()); // 일지를 쓰면 달력 표시(📝·컨디션)도 바로
  load();
})();
