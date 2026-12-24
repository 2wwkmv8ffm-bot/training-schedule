// ✨ ZONE 움직임 (디자인 2.0)
// 보내 주신 DesignBookmark 모션 예시에서 가져온 것들을 앱 화면에 입혀요. 앱 기능 코드는 건드리지 않고, 화면에 있는 버튼을 찾아 움직임만 더해요.
//  · 하단 탭: Rubber Dock — 파란 알약이 탭 사이를 고무처럼 늘어나며 옮겨 가요 (앞쪽 끝은 빠르고 뒤쪽 끝은 느리게)
//  · 주간/월간 같은 골라 누르는 버튼: Plan Switch — 흰 알약이 미끄러지며 옮겨 가요
//  · 계획 탭 숫자(훈련 수 · 완료 · 시간): Rolling Counter — 숫자가 굴러가며 바뀌고 톡 튀어요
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
      const wasOn = b.classList.contains("on") || b.textContent.includes("❤️");
      pop(b, 1.3);
      if (!wasOn) burst(b, BURST_LIKE);
    }
    // 칩 · 알약 · 세그먼트를 고르면 톡
    const ch = e.target.closest(".chip, .pill, .qopt, .sport-card");
    if (ch) requestAnimationFrame(() => { if (ch.classList.contains("on") || ch.classList.contains("selected")) pop(ch, 1.06); });
  }, true);

  // 훈련 완료 체크 ✅
  document.addEventListener("change", (e) => {
    const cb = e.target;
    if (cb.matches && cb.matches('.item input[type="checkbox"], input[type="checkbox"][data-done]') && cb.checked) { pop(cb, 1.35); burst(cb, BURST_DONE); }
  }, true);

  // ---- ① 당겨서 새로고침 (Pull to Refresh) ----
  // 맨 위에서 아래로 당기면 화면이 고무처럼 따라오고, 파란 방울이 커져요. 기준선을 넘기고 놓으면 방울이 돌며 새로 불러와요.
  function pullToRefresh() {
    const TS = window.TS || {};
    const TH = 72, HOLD = 56;
    const drop = document.createElement("div");
    drop.className = "ptr"; drop.setAttribute("aria-hidden", "true");
    drop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4 4v5h5"/></svg>';
    document.body.appendChild(drop);
    const P = S(0, 260, 18); tune(P, 260, 18);
    let start = null, pulling = false, busy = false, armed = false;
    const rubber = (d) => (d <= 160 ? d * 0.55 : 88 + 50 * (1 - 1 / ((d - 160) * 0.55 / 50 + 1)));
    const tabEl = () => document.querySelector(".tab.show");
    const blocked = () => document.querySelector("dialog[open], .ov.show") || window.scrollY > 0 || (TS && TS.isRecording && TS.isRecording());
    const c = {
      frame(dt) { step(P, dt); }, snap() { P.x = P.t; P.v = 0; },
      render() {
        const y = Math.max(0, P.x), t = tabEl();
        if (t) t.style.transform = y > 0.5 ? `translateY(${y.toFixed(1)}px)` : "";
        const k = Math.min(1, y / TH);
        drop.style.opacity = k.toFixed(3);
        drop.style.transform = `translate(-50%, ${(y * 0.5 - 20).toFixed(1)}px) scale(${(0.4 + 0.6 * k).toFixed(3)}) rotate(${busy ? 0 : (y * 3).toFixed(0)}deg)`;
      },
      done() { return still(P) && !pulling; },
    };
    async function refresh() {
      busy = true; drop.classList.add("spin"); P.t = HOLD; kick(c);
      const cur = TS.currentTab && TS.currentTab();
      const t0 = performance.now();
      try {
        if (cur === "community" && TS.community) await TS.community.render();
        else if (cur === "plan" && TS.reload) await TS.reload();
        else if (TS.showTab) TS.showTab(cur);
      } catch (e) { /* 실패해도 화면은 원래대로 */ }
      const wait = Math.max(0, 700 - (performance.now() - t0));
      setTimeout(() => { busy = false; drop.classList.remove("spin"); P.t = 0; kick(c); }, wait);
    }
    addEventListener("touchstart", (e) => {
      if (busy || e.touches.length !== 1 || blocked() || !e.target.closest(".app")) { start = null; return; }
      start = e.touches[0].clientY; pulling = false; armed = false;
    }, { passive: true });
    addEventListener("touchmove", (e) => {
      if (start == null || busy) return;
      const d = e.touches[0].clientY - start;
      if (d <= 0 || window.scrollY > 0) { if (pulling) { P.t = 0; kick(c); } pulling = false; return; }
      pulling = true;
      if (e.cancelable) e.preventDefault(); // 브라우저 자체 새로고침 대신 우리 것만
      tune(P, 900, 50); P.t = rubber(d); kick(c);
      const over = P.t >= TH;
      if (over !== armed) { armed = over; drop.classList.toggle("armed", over); if (over && navigator.vibrate) navigator.vibrate(8); }
    }, { passive: false });
    const end = () => {
      if (start == null) return;
      start = null;
      if (!pulling) return;
      pulling = false; drop.classList.remove("armed"); tune(P, 260, 18);
      if (armed) refresh(); else { P.t = 0; kick(c); }
    };
    addEventListener("touchend", end); addEventListener("touchcancel", end);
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
        if (navigator.vibrate) navigator.vibrate(18);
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
    document.querySelectorAll(".stat b, .prof-st b").forEach(rollNumber);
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
