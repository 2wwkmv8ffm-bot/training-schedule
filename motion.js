// ✨ ZONE 움직임 (디자인 2.0)
// 보내 주신 DesignBookmark 모션 예시에서 가져온 것들을 앱 화면에 입혀요. 앱 기능 코드는 건드리지 않고, 화면에 있는 버튼을 찾아 움직임만 더해요.
//  · 하단 탭: Rubber Dock — 파란 알약이 탭 사이를 고무처럼 늘어나며 옮겨 가요 (앞쪽 끝은 빠르고 뒤쪽 끝은 느리게)
//  · 주간/월간 같은 골라 누르는 버튼: Plan Switch — 흰 알약이 미끄러지며 옮겨 가요
//  · 프로필 숫자: Rolling Counter — 숫자가 굴러가며 바뀌고 톡 튀어요
//  · 좋아요 ❤️: Like Burst — 하트 둘레로 색 점들이 터져요
//  · 훈련 완료 체크: 같은 터짐을 초록색으로
//  · 칩·알약 버튼 고르기: 아이콘 팝 (spring-pop)
// '동작 줄이기'를 켠 휴대폰에서는 움직임 없이 바로 바뀌어요.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // ---- 작은 스프링 엔진 (예시 파일의 Motion과 같은 방식: 강도 k, 감쇠 c) ----
  const S = (x, k = 400, c = 30) => ({ x, v: 0, t: x, k, c });
  const tune = (s, k, c) => { s.k = k; s.c = reduce ? 2 * Math.sqrt(k) : c; };
  const step = (s, dt) => { const a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt; s.x += s.v * dt; };
  const still = (s) => Math.abs(s.x - s.t) < 0.05 && Math.abs(s.v) < 0.05;
  const LEAD = [620, 36], TRAIL = [190, 19];          // --spring-lead / --spring-trail
  const comps = new Set();
  let running = false, last = 0;
  function kick(c) { comps.add(c); if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    for (const c of comps) {
      if (reduce) c.snap(); else for (let i = 0; i < 4; i++) c.frame(dt / 4);
      c.render();
      if (c.done()) comps.delete(c);
    }
    if (comps.size) requestAnimationFrame(loop); else running = false;
  }

  // ---- 늘어나는 알약 하나 (탭바 · 세그먼트가 같이 써요) ----
  function stretchPill(host, el, inset) {
    const L = S(0), R = S(0), Y = S(0), H = S(0);
    let first = true;
    const c = {
      to(btn) {
        const x = btn.offsetLeft + inset, w = btn.offsetWidth - inset * 2;
        if (!w) return;
        const right = x > L.t;
        tune(L, ...(right ? TRAIL : LEAD)); tune(R, ...(right ? LEAD : TRAIL));
        tune(Y, 520, 40); tune(H, 520, 40);
        L.t = x; R.t = x + w; Y.t = btn.offsetTop + inset; H.t = btn.offsetHeight - inset * 2;
        if (first) { c.snap(); first = false; el.style.opacity = "1"; }
        kick(c);
      },
      frame(dt) { step(L, dt); step(R, dt); step(Y, dt); step(H, dt); },
      snap() { for (const s of [L, R, Y, H]) { s.x = s.t; s.v = 0; } },
      render() {
        const w = Math.max(R.x - L.x, 12);
        // 늘어나는 만큼 키는 살짝 줄어요 (부피가 같은 느낌)
        const sq = Math.min(1, Math.max(0.84, Math.sqrt((R.t - L.t) / w)));
        el.style.width = w.toFixed(2) + "px";
        el.style.height = H.x.toFixed(2) + "px";
        el.style.transform = `translate(${L.x.toFixed(2)}px,${Y.x.toFixed(2)}px) scaleY(${sq.toFixed(3)})`;
      },
      done() { return [L, R, Y, H].every(still); },
    };
    return c;
  }

  // ---- 하단 탭: Rubber Dock ----
  function dock() {
    const bar = document.querySelector(".tabbar");
    if (!bar) return;
    const pill = document.createElement("i");
    pill.className = "tb-pill"; pill.setAttribute("aria-hidden", "true");
    bar.prepend(pill); bar.classList.add("mx");
    const c = stretchPill(bar, pill, 2);
    const sync = () => { const on = bar.querySelector("button.on:not(.rec)"); pill.style.visibility = on ? "visible" : "hidden"; if (on) c.to(on); };
    new MutationObserver(sync).observe(bar, { subtree: true, attributes: true, attributeFilter: ["class"] });
    addEventListener("resize", sync);
    // 탭바가 축소/확대(tb-mini)될 때 버튼 크기가 애니메이션으로 변해요 → 그 동안 계속 다시 맞춰 파란 pill이 범위를 안 넘게
    if (window.ResizeObserver) { const ro = new ResizeObserver(sync); ro.observe(bar); Array.prototype.forEach.call(bar.querySelectorAll("button"), (bt) => ro.observe(bt)); }
    requestAnimationFrame(sync);
    // 누른 아이콘이 톡 튀어요
    bar.addEventListener("click", (e) => { const b = e.target.closest("button"); const ic = b && b.querySelector("svg"); if (ic) pop(ic, 1.22); });
  }

  // ---- 골라 누르는 버튼 묶음: Plan Switch ----
  const segs = new WeakMap();
  function enhanceSeg(seg) {
    let st = segs.get(seg);
    if (!st || !st.pill.isConnected) {
      const pill = document.createElement("i");
      pill.className = "seg-pill"; pill.setAttribute("aria-hidden", "true");
      seg.prepend(pill); seg.classList.add("mx");
      st = { pill, c: stretchPill(seg, pill, 0), on: null };
      segs.set(seg, st);
    }
    const on = seg.querySelector(":scope > button.on");
    st.pill.style.visibility = on ? "visible" : "hidden";
    if (on && seg.offsetWidth) { st.c.to(on); st.on = on; }
  }
  const SEG_SEL = ".seg, .mini-seg, .tk-tabs, .hot-p";

  // ---- 숫자 굴리기: Rolling Counter ----
  const rolls = new WeakMap();
  function rollNumber(el) {
    const txt = el.textContent;
    let st = rolls.get(el);
    if (st && st.writing) return;
    const nums = (txt.match(/\d+/g) || []).map(Number);
    if (!st) { rolls.set(el, { nums, tpl: txt }); return; }
    if (txt === st.shown) return;
    const from = st.nums;
    st.nums = nums; st.tpl = txt;
    if (!nums.length || from.join() === nums.join()) return;
    const sp = nums.map((n, i) => { const s = S(from[i] ?? 0, 170, 24); tune(s, 170, 24); s.t = n; return s; });
    const P = S(1.18, 520, 16); tune(P, 520, 16); P.t = 1;
    const c = {
      frame(dt) { sp.forEach((s) => step(s, dt)); step(P, dt); },
      snap() { sp.forEach((s) => { s.x = s.t; s.v = 0; }); P.x = 1; P.v = 0; },
      render() {
        let i = 0;
        const out = st.tpl.replace(/\d+/g, () => String(Math.max(0, Math.round(sp[i++].x))));
        st.writing = true; st.shown = out; el.textContent = out; st.writing = false;
        el.style.transform = `scale(${P.x.toFixed(3)})`;
      },
      done() { return sp.every(still) && still(P); },
    };
    kick(c);
  }

  // ---- 팝 · 터짐 ----
  function pop(el, k = 1.15) {
    if (reduce || !el.animate) return;
    el.animate([{ transform: "scale(1)" }, { transform: `scale(${k})`, offset: 0.35 }, { transform: "scale(.96)", offset: 0.7 }, { transform: "scale(1)" }],
      { duration: 420, easing: "cubic-bezier(.34,1.4,.5,1)" });
  }
  const BURST_LIKE = ["#ff4d6d", "#ff9f0a", "#ffd23f", "#34d17a", "#3ec9ff", "#c69bff", "#ff6ad5", "#2563eb"];
  const BURST_DONE = ["#16a34a", "#34d17a", "#2563eb", "#60a5fa", "#16a34a", "#34d17a", "#2563eb", "#60a5fa"];
  function burst(target, colors) {
    if (reduce) return;
    const r = target.getBoundingClientRect();
    const box = document.createElement("span");
    box.className = "mx-burst";
    box.style.left = r.left + r.width / 2 + "px"; box.style.top = r.top + r.height / 2 + "px";
    colors.forEach((col, i) => {
      const d = document.createElement("i");
      const a = (i / colors.length) * Math.PI * 2 + 0.2, rad = 22 + (i % 2) * 7;
      d.style.background = col;
      d.style.setProperty("--x", (Math.cos(a) * rad).toFixed(1) + "px");
      d.style.setProperty("--y", (Math.sin(a) * rad).toFixed(1) + "px");
      box.appendChild(d);
    });
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 700);
  }

  // 좋아요 ❤️ (누르기 전 상태를 보고, 켜질 때만 터져요)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-like], [data-sv='like']");
    if (b) {
      const wasOn = b.classList.contains("on");
      pop(b, 1.3);
      if (!wasOn) burst(b, BURST_LIKE);
    }
    // 칩 · 알약 · 세그먼트를 고르면 톡
    const ch = e.target.closest(".chip, .pill, .qopt, .sport-card");
    if (ch) requestAnimationFrame(() => { if (ch.classList.contains("on") || ch.classList.contains("selected")) pop(ch, 1.06); });
  }, true);

  // 훈련 완료 체크 ✅
  document.addEventListener("click", (e) => {
    const c = e.target.closest('.wr-c[aria-pressed="false"]'); // 계획 탭 목록의 동그라미
    if (c) { pop(c, 1.35); burst(c, BURST_DONE); }
  }, true);

  // ---- ① 당겨서 새로고침 (Pull to Refresh) ----
  // 맨 위에서 아래로 당기면 화면이 고무처럼 따라오고, 파란 방울이 커져요. 기준선을 넘기고 놓으면 방울이 돌며 새로 불러와요.
  // ⚠️ 손을 뗐다는 신호는 안 올 수도 있어요 (누르던 곳이 새로 그려짐 · 손가락 하나 더 · 전화 · 다른 탭으로 옮김).
  //    그래서 무엇이 끊겨도 stop() 하나로 제자리에 돌려놔요. 화면을 내린 채로 두는 길을 새로 만들지 말 것.
  function pullToRefresh() {
    const TS = window.TS || {};
    const TH = 72, HOLD = 56, WAIT = 8000;
    const drop = document.createElement("div");
    drop.className = "ptr"; drop.setAttribute("aria-hidden", "true");
    drop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4 4v5h5"/></svg>';
    document.body.appendChild(drop);
    const P = S(0, 260, 18); tune(P, 260, 18);
    let from = null;      // 손가락이 닿은 자리 { x, y, el }
    let mode = "";        // "" 가만히 · "pull" 당기는 중 · "busy" 새로 불러오는 중
    let armed = false, moved = null, turn = 0, idle = 0;
    const rubber = (d) => (d <= 160 ? d * 0.55 : 88 + 50 * (1 - 1 / ((d - 160) * 0.55 / 50 + 1)));
    const blocked = () => window.scrollY > 0 || document.querySelector("dialog[open], .ov.show") || (TS.isRecording && TS.isRecording());
    // 달력 손잡이처럼 스스로 위아래로 끄는 곳, 안쪽이 따로 스크롤되는 곳에서는 당기지 않아요
    const own = (el) => {
      if (el.closest(".wk-grab, .wk-h, input[type=range]")) return true;
      for (let n = el; n && !n.classList.contains("app"); n = n.parentElement) if (n.scrollTop > 0) return true;
      return false;
    };
    const c = {
      frame(dt) { step(P, dt); }, snap() { P.x = P.t; P.v = 0; },
      render() {
        const y = P.t === 0 && still(P) ? 0 : Math.max(0, P.x), t = document.querySelector(".tab.show");
        if (moved && moved !== t) { moved.style.transform = ""; moved = null; } // 탭을 옮겼으면 먼저 있던 화면부터 제자리로
        if (t && y > 0.5) { t.style.transform = `translateY(${y.toFixed(1)}px)`; moved = t; } else if (moved) { moved.style.transform = ""; moved = null; }
        const k = Math.min(1, y / TH);
        drop.style.opacity = k.toFixed(3);
        drop.style.transform = `translate(-50%, ${(y * 0.5 - 20).toFixed(1)}px) scale(${(0.4 + 0.6 * k).toFixed(3)}) rotate(${mode === "busy" ? 0 : (y * 3).toFixed(0)}deg)`;
      },
      done() { return still(P); },
    };
    const arm = (on) => { armed = on; drop.classList.toggle("armed", on); };
    // 제자리로. now = 움직임 없이 바로
    function stop(now) {
      letGo(); mode = ""; turn++; arm(false); drop.classList.remove("spin");
      P.t = 0; tune(P, 260, 18);
      if (now) { c.snap(); c.render(); } else kick(c);
    }
    function letGo() { clearTimeout(idle); if (from) { from.el.removeEventListener("touchend", end); from.el.removeEventListener("touchcancel", cancel); from = null; } }
    async function refresh() {
      const my = ++turn; mode = "busy"; drop.classList.add("spin"); P.t = HOLD; tune(P, 260, 18); kick(c);
      const nap = (ms) => new Promise((r) => setTimeout(r, ms));
      const cur = TS.currentTab && TS.currentTab();
      const work = (async () => {
        if (cur === "community" && TS.community) await TS.community.render();
        else if (cur === "plan" && TS.reload) await TS.reload();
        else if (TS.showTab) TS.showTab(cur);
      })().catch(() => {}); // 실패해도 화면은 원래대로
      await Promise.all([Promise.race([work, nap(WAIT)]), nap(700)]); // 인터넷이 멈춰도 방울이 계속 돌지 않게
      if (my === turn) stop();
    }
    function end() {
      if (!from) return;
      const go = mode === "pull" && armed;
      letGo();
      if (mode !== "pull") return;
      arm(false);
      if (go && !blocked()) refresh(); else stop();
    }
    function cancel() { if (mode === "pull") stop(); else letGo(); }
    addEventListener("touchstart", (e) => {
      if (mode === "busy") return;
      if (mode === "pull") stop(); else letGo(); // 손가락이 하나 더 닿았거나, 앞의 손 뗀 신호를 못 받은 거예요
      const el = e.target;
      if (e.touches.length !== 1 || !el.closest || !el.closest(".app") || blocked() || own(el)) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY, el };
      // 누르던 곳이 새로 그려져 사라지면 손 뗀 신호가 화면(window)까지 안 와요 → 누른 그 자리에서 직접 들어요
      el.addEventListener("touchend", end); el.addEventListener("touchcancel", cancel);
    }, { passive: true });
    addEventListener("touchmove", (e) => {
      if (!from) return;
      const dx = Math.abs(e.touches[0].clientX - from.x), d = e.touches[0].clientY - from.y;
      if (mode !== "pull") {
        if (d <= 0 || d < dx || !e.cancelable || window.scrollY > 0) { if (Math.max(dx, Math.abs(d)) > 6 || !e.cancelable) letGo(); return; } // 옆으로 밀기 · 스크롤은 그대로 두기
        mode = "pull";
      }
      if (window.scrollY > 0 || e.touches.length > 1) { stop(); return; }
      if (e.cancelable) e.preventDefault(); // 브라우저 자체 새로고침 대신 우리 것만
      tune(P, 900, 50); P.t = rubber(Math.max(0, d)); kick(c);
      const over = P.t >= TH;
      if (over !== armed) { arm(over); if (over && TS.haptic) TS.haptic("tap"); }
      clearTimeout(idle); idle = setTimeout(() => { if (mode === "pull") { arm(false); P.t = 0; tune(P, 260, 18); kick(c); } }, 4000); // 오래 가만히 있으면 올려 둬요 (다시 끌면 이어져요)
    }, { passive: false });
    addEventListener("touchend", end); addEventListener("touchcancel", cancel);
    // 화면을 내리기 시작했으면 제목 줄이 밀려 보이지 않게 얼른 제자리로
    addEventListener("scroll", () => { if (window.scrollY > 2 && (P.t || moved)) { if (mode === "pull") stop(); P.t = 0; tune(P, 1600, 80); kick(c); } }, { passive: true });
    addEventListener("blur", () => { if (mode === "pull") stop(); });
    document.addEventListener("visibilitychange", () => { if (mode || moved) stop(true); });
    TS.pullStop = () => { if (mode || moved) stop(true); }; // 탭을 옮길 때 hub.js showTab이 불러요
  }

  // ---- ② 길게 눌러 확인 (Hold Button) ----
  // 회원 탈퇴 버튼만 1.2초 꾹 눌러야 해요. (다른 버튼은 모두 누르면 바로 실행)
  // 누르는 동안 빨간 채움이 왼쪽부터 차오르고, 일찍 떼면 채움이 튕겨 돌아가며 버튼이 "아니에요"처럼 흔들려요.
  const HOLD_SEL = "#acDel";
  const HOLD_MS = 1200;
  let holdOk = null;
  function holdButtons() {
    let cur = null;
    const begin = (btn) => {
      if (cur || btn.disabled) return;
      btn.classList.add("hold-btn");
      const fill = btn.querySelector(":scope > .hold-fill") || btn.insertBefore(Object.assign(document.createElement("i"), { className: "hold-fill" }), btn.firstChild);
      const P = S(0, 260, 14); tune(P, 260, 14);
      let t0 = performance.now(), raf = 0, done = false;
      cur = { btn, P, stop };
      const tick = () => {
        const p = Math.min(1, (performance.now() - t0) / HOLD_MS);
        P.x = p; fill.style.transform = `scaleX(${p.toFixed(4)})`;
        if (p >= 1) { finish(); return; }
        raf = requestAnimationFrame(tick);
      };
      function finish() {
        done = true; cur = null;
        if (TS.haptic) TS.haptic("strong");
        pop(btn, 1.06);
        holdOk = btn; btn.click(); holdOk = null;
        setTimeout(() => { fill.style.transition = "transform .3s ease"; fill.style.transform = "scaleX(0)"; setTimeout(() => (fill.style.transition = ""), 320); }, 250);
      }
      function stop() {
        if (done) return;
        cancelAnimationFrame(raf); cur = null;
        // 채움이 스프링으로 돌아가고, 버튼이 고개를 젓듯 흔들려요
        P.t = 0; P.v = 0;
        const c = { frame(dt) { step(P, dt); }, snap() { P.x = 0; }, render() { fill.style.transform = `scaleX(${Math.max(0, P.x).toFixed(4)})`; }, done() { return still(P); } };
        kick(c);
        if (!reduce && btn.animate) btn.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }], { duration: 380, easing: "ease-out" });
        hint(btn);
      }
      raf = requestAnimationFrame(tick);
    };
    const release = () => { if (cur) cur.stop(); };
    document.addEventListener("pointerdown", (e) => { const b = e.target.closest(HOLD_SEL); if (b) begin(b); }, true);
    addEventListener("pointerup", release, true); addEventListener("pointercancel", release, true);
    document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { const b = e.target.closest && e.target.closest(HOLD_SEL); if (b) { e.preventDefault(); begin(b); } } }, true);
    document.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") release(); }, true);
    // 꾹 누르기를 마치지 않은 클릭은 막아요 (앱의 원래 삭제 동작은 꾹 누른 뒤에만)
    document.addEventListener("click", (e) => {
      const b = e.target.closest(HOLD_SEL);
      if (b && holdOk !== b) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    document.addEventListener("contextmenu", (e) => { if (e.target.closest(HOLD_SEL)) e.preventDefault(); }, true);
  }
  let hintEl = null, hintT = 0;
  function hint(btn) {
    if (!hintEl) { hintEl = document.createElement("div"); hintEl.className = "hold-hint"; hintEl.setAttribute("role", "status"); document.body.appendChild(hintEl); }
    const host = btn.closest("dialog[open]") || document.body; // 창 안의 버튼이면 창 위에 보이게
    if (hintEl.parentNode !== host) host.appendChild(hintEl);
    hintEl.textContent = "실수 방지를 위해 꾹 눌러 주세요 (1초)";
    const r = btn.getBoundingClientRect();
    // 안내가 창(또는 화면) 밖으로 삐져나가지 않게, 가운데를 그 안쪽으로 맞춰요
    const box = host === document.body ? { left: 0, right: innerWidth } : host.getBoundingClientRect();
    const half = Math.min(hintEl.offsetWidth || 220, box.right - box.left - 16) / 2;
    hintEl.style.left = Math.min(Math.max(r.left + r.width / 2, box.left + 8 + half), box.right - 8 - half) + "px";
    hintEl.style.top = Math.max(r.top - 44, 8) + "px";
    hintEl.classList.add("show");
    clearTimeout(hintT); hintT = setTimeout(() => hintEl.classList.remove("show"), 1800);
  }

  // ---- 화면이 바뀔 때마다 새로 생긴 버튼 묶음 · 숫자를 찾아요 ----
  let queued = false;
  function scan() {
    queued = false;
    document.querySelectorAll(SEG_SEL).forEach(enhanceSeg);
    document.querySelectorAll(".prof-st b").forEach(rollNumber);
    document.querySelectorAll(HOLD_SEL).forEach((b) => { if (!b.classList.contains("hold-btn")) b.classList.add("hold-btn"); });
    // 창 안의 ✕ 닫기 버튼은 모두 같은 동그라미 모양으로
    document.querySelectorAll("dialog button, .ov button").forEach((b) => { if (!b.classList.contains("x-btn") && b.textContent.trim() === "✕") b.classList.add("x-btn"); });
  }
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  function start() {
    dock();
    pullToRefresh();
    holdButtons();
    scan();
    new MutationObserver((list) => {
      // 코치 말풍선 (Streaming Reply): 새 말풍선이 아래에서 떠오르며 흐릿함이 걷혀요
      if (!reduce) for (const m of list) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        const bubbles = n.matches && n.matches(".cmsg") ? [n] : n.querySelectorAll ? n.querySelectorAll(".cmsg") : [];
        if (bubbles.length > 3) continue; // 대화 전체를 다시 그릴 때는 가만히
        bubbles.forEach((el) => el.animate && el.animate(
          [{ opacity: 0, transform: "translateY(10px) scale(.96)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
          { duration: 420, easing: "cubic-bezier(.23,1,.32,1)" }));
      }
      for (const m of list) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (t && t.closest && (t.closest(".seg-pill, .tb-pill, .mx-burst"))) continue;
        later(); return;
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden", "open"] });
    addEventListener("resize", () => { document.querySelectorAll(SEG_SEL).forEach(enhanceSeg); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
