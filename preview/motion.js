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

  // ---- 화면이 바뀔 때마다 새로 생긴 버튼 묶음 · 숫자를 찾아요 ----
  let queued = false;
  function scan() {
    queued = false;
    document.querySelectorAll(SEG_SEL).forEach(enhanceSeg);
    document.querySelectorAll(".stat b, .prof-st b").forEach(rollNumber);
  }
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  function start() {
    dock();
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
