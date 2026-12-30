// 뒤로 가기: 화면 왼쪽 위 '‹ 뒤로' 버튼(스크롤하면 나타남) + 휴대폰 뒤로 제스처/버튼
// 전체 화면(계획·설정·활동 상세·로그인·기록)을 열면 기록해 두고, 뒤로 하면 닫아요. 탭은 이전 탭으로 돌아가요.
(function () {
  const TS = window.TS;
  const $ = (id) => document.getElementById(id);
  const OVS = ["wizard", "planOv", "detailOv", "trackerOv", "authOv"];
  const CLOSE_BTN = { planOv: "planClose", detailOv: "dBack", wizard: "wzClose", authOv: "auClose" };
  const stack = [];
  let ignore = 0;

  // 🏠 앱은 항상 홈에서 시작하고, 홈에서 뒤로 가기를 눌러도 앱이 꺼지지 않게 맨 아래에 '받침' 기록을 하나 깔아 둬요
  try {
    if (/[?&]post=/.test(location.search)) history.replaceState(null, "", window.ZONE_HOME || location.pathname); // 공유 링크 흔적 지우기
    history.replaceState({ tab: "home", root: true }, "");
    history.pushState({ tab: "home" }, "");
  } catch (e) { /* 무시 */ }

  function plainClose(id) { $(id).classList.remove("show"); document.body.style.overflow = ""; }
  function closeOv(id) {
    if (id === "trackerOv") { // 기록 중이면 기록은 계속하고 화면만 닫기
      if (TS.isRecording && TS.isRecording()) plainClose(id);
      else if ($("tkClose")) $("tkClose").click();
      else plainClose(id);
      return;
    }
    if (id === "wizard" && !(TS.getProfile && TS.getProfile())) { // 처음 설정은 끝내야 해요
      stack.push(id);
      try { history.pushState({ ov: id }, ""); } catch (e) { /* 무시 */ }
      return;
    }
    const b = CLOSE_BTN[id] && $(CLOSE_BTN[id]);
    if (b && b.offsetParent !== null) b.click(); else plainClose(id);
  }

  // 전체 화면이 열리고 닫히는 걸 지켜보기
  const obs = new MutationObserver((ms) => ms.forEach((m) => {
    const el = m.target, open = el.classList.contains("show"), i = stack.indexOf(el.id);
    if (open && i < 0) {
      stack.push(el.id);
      try { history.pushState({ ov: el.id }, ""); } catch (e) { /* 무시 */ }
    } else if (!open && i >= 0) {
      stack.splice(i, 1);
      if (history.state && history.state.ov === el.id) { ignore++; history.back(); }
    }
    updateFab();
  }));
  OVS.forEach((id) => { if ($(id)) obs.observe($(id), { attributes: true, attributeFilter: ["class"] }); });

  window.addEventListener("popstate", (e) => {
    if (ignore) { ignore--; return; }
    const dlg = window.ZONE_TOP ? window.ZONE_TOP() : document.querySelector("dialog[open]"); // 겹쳐 열렸으면 맨 위 창만
    if (dlg) { // 작은 창이 열려 있으면 그것만 닫고 제자리
      dlg.close();
      try { history.pushState(stack.length ? { ov: stack[stack.length - 1] } : { tab: TS.currentTab ? TS.currentTab() : "home" }, ""); } catch (x) { /* 무시 */ }
      return;
    }
    if (stack.length) { closeOv(stack.pop()); updateFab(); return; }
    if (e.state && e.state.root) { // 홈에서 뒤로 → 앱을 끄지 않고 홈에 그대로
      try { history.pushState({ tab: "home" }, ""); } catch (x) { /* 무시 */ }
      if (TS.showTab) TS.showTab("home", { fromPop: true });
      updateFab(); return;
    }
    const t = (e.state && e.state.tab) || "home";
    if (TS.showTab) TS.showTab(t, { fromPop: true });
    updateFab();
  });

  // 🤖 안드로이드 앱의 뒤로 가기 버튼: 열린 창 → 이전 탭 순서로 닫고, 홈에서는 다른 앱처럼 앱을 내려요 (끄는 게 아니라서 운동 기록은 계속돼요)
  if (TS.OS === "android") try {
    const App = window.Capacitor.Plugins.App;
    App.addListener("backButton", () => {
      const ride = $("bgOv") && $("bgOv").classList.contains("show") && $("bgX"); // 라이딩 가이드는 ✕와 똑같이 (끝낼지 물어봐요)
      if (ride && !document.querySelector("dialog[open]")) { ride.click(); return; }
      if (document.querySelector("dialog[open]") || stack.length || (TS.currentTab && TS.currentTab() !== "home")) history.back();
      else App.minimizeApp();
    });
  } catch (e) { /* 부품이 없는 앱은 예전처럼 */ }

  // ---------- '‹ 뒤로' 버튼 ----------
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "back-fab";
  fab.setAttribute("aria-label", "뒤로");
  fab.innerHTML = "‹ 뒤로";
  document.body.appendChild(fab);
  fab.onclick = () => {
    if (stack.length) { history.back(); return; } // 전체화면(계획·상세 등)이 열려 있으면 뒤로(닫기)
    const sc = scroller();
    (sc || window).scrollTo({ top: 0, behavior: "smooth" }); // 탭에선 맨 위로
  };
  function scroller() { const id = stack[stack.length - 1]; return id ? $(id) : null; }
  function updateFab() {
    const sc = scroller();
    const y = sc ? sc.scrollTop : window.scrollY;
    // 전체화면이 열렸을 때만 '뒤로', 홈·커뮤니티·활동·나 등 일반 탭에선 '맨 위로'
    fab.innerHTML = stack.length ? "‹ 뒤로" : "↑ 맨 위로";
    fab.classList.toggle("show", y > 150 && (!stack.length || stack[stack.length - 1] === "trackerOv")); // 창에는 따라오는 ✕가 있으니 닫기 버튼을 두 개 띄우지 않아요
  }
  window.addEventListener("scroll", updateFab, { passive: true });
  OVS.forEach((id) => { if ($(id)) $(id).addEventListener("scroll", updateFab, { passive: true }); });

  // 📱 하단 탭바(인스타식): 아래로 스크롤하면 작아지고(라벨 숨김), 위로 올리면 다시 커져요.
  // 파란 표시(pill)는 motion.js가 크기 변화를 감지해 따라오므로 범위를 넘지 않아요.
  const tabbar = document.querySelector(".tabbar");
  if (tabbar) {
    let lastY = window.scrollY, ticking = false;
    const showBar = () => tabbar.classList.remove("tb-mini");
    const onTabScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (stack.length) { showBar(); lastY = window.scrollY; return; } // 전체화면이 열렸을 땐 건드리지 않음
        const y = Math.max(0, window.scrollY), dy = y - lastY;
        if (y < 72) showBar();                              // 맨 위 근처에선 항상 크게
        else if (dy > 10) tabbar.classList.add("tb-mini");   // 충분히 아래로 → 축소 (작은 흔들림엔 반응 안 함)
        else if (dy < -10) showBar();                        // 충분히 위로 → 확대
        lastY = y;
      });
    };
    window.addEventListener("scroll", onTabScroll, { passive: true });
    document.querySelectorAll(".tabbar button").forEach((b) => b.addEventListener("click", showBar)); // 탭 바꾸면 항상 크게
  }
  // 👉 좌우 스와이프로 하단 탭 이동 (홈 ↔ 계획 ↔ 커뮤니티 ↔ 나). 전체화면·작은창이 열려 있거나 가로 스크롤 영역에선 동작 안 함.
  (function () {
    const ORDER = ["home", "plan", "community", "me"];
    let sx = 0, sy = 0, st = 0, tracking = false, hscroll = false;
    const overlayOpen = () => !!document.querySelector("dialog[open], .ov.show");
    const inHScroller = (el) => {
      for (let n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
        if (n.scrollWidth - n.clientWidth > 6) { const ox = getComputedStyle(n).overflowX; if (ox === "auto" || ox === "scroll") return true; }
      }
      return false;
    };
    document.addEventListener("touchstart", (e) => {
      tracking = false;
      if (!e.touches || e.touches.length !== 1 || overlayOpen() || stack.length) return;
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; st = Date.now(); hscroll = inHScroller(e.target); tracking = true;
    }, { passive: true });
    document.addEventListener("touchend", (e) => {
      if (!tracking) return; tracking = false;
      if (hscroll || overlayOpen() || stack.length) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy, dt = Date.now() - st;
      if (dt > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      const cur = TS.currentTab ? TS.currentTab() : "home";
      let i = ORDER.indexOf(cur); if (i < 0) i = 0;
      const ni = dx < 0 ? i + 1 : i - 1;
      if (ni < 0 || ni >= ORDER.length) return;
      if (TS.tapHaptic) TS.tapHaptic();
      if (TS.showTab) TS.showTab(ORDER[ni]);
    }, { passive: true });
  })();

  TS.nav = { updateFab };
})();
