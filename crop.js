// ✂️ 사진 맞추기 — 올리기 전에 '여기까지 올라가요'를 그대로 보여 주고, 옮기기 · 크게/작게 · 모양 바꾸기
// TS.crop.edit(사진들, 처음 볼 번호) → 완료하면 true (각 사진에 blob·url·r이 생겨요), 닫으면 false (바뀐 것 없음)
// 사진 하나 = { file, blob, url, r, ed } · r은 글 하나가 같이 쓰는 모양이고 파일 이름 끝(_r45.jpg)에 적어 둬서 피드가 같은 모양으로 보여 줘요
(function () {
  const TS = window.TS;
  const SHAPE = { 45: { r: 4 / 5, w: 1080, h: 1350, t: "세로" }, 11: { r: 1, w: 1080, h: 1080, t: "정사각" }, 43: { r: 4 / 3, w: 1440, h: 1080, t: "가로" } };
  const ORDER = ["45", "11", "43"], MAX = 2000, ZOOM = 3;
  const LOSE = 0.22; // 꽉 채우면 이만큼 넘게 잘리는 사진(기록 캡처 등)은 처음부터 전체가 보이게
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // 파일 → 캔버스 (긴 쪽 2000px까지, 다시 그리면서 찍은 위치 같은 정보는 사라져요)
  async function load(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const W = im.naturalWidth, H = im.naturalHeight, s = Math.min(1, MAX / Math.max(W, H)), c = document.createElement("canvas");
      if (!W || !H) throw new Error("size");
      c.width = Math.max(1, Math.round(W * s)); c.height = Math.max(1, Math.round(H * s));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); // 투명한 사진은 흰 바탕
      x.drawImage(im, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  // 위치는 '틀 너비 = 1'로 재요. k = 사진 너비, x·y = 틀 가운데에서 사진 가운데까지
  const lim = (a, r) => { const full = Math.max(1, a / r), fit = Math.min(1, a / r); return { full, fit, max: full * ZOOM }; };
  function tidy(ed, a, r) {
    const L = lim(a, r); ed.k = clamp(ed.k, L.fit, L.max);
    const mx = Math.max(0, (ed.k - 1) / 2), my = Math.max(0, (ed.k / a - 1 / r) / 2);
    ed.x = clamp(ed.x, -mx, mx); ed.y = clamp(ed.y, -my, my);
    return ed;
  }
  function first(a, r) { const L = lim(a, r); return { k: 1 - L.fit / L.full > LOSE ? L.fit : L.full, x: 0, y: 0 }; }
  // 빈 곳은 같은 사진을 크게 흐려서 채워요 (아주 작게 그렸다가 키우면 흐려져요 — 아이폰도 되는 방법)
  function backdrop(ctx, src, w, h) {
    const step = (from, sw, sh, dw, dh) => { const c = document.createElement("canvas"); c.width = dw; c.height = dh; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(from, (from.width - sw) / 2, (from.height - sh) / 2, sw, sh, 0, 0, dw, dh); return c; };
    const r = w / h, a = src.width / src.height, sw = a > r ? src.height * r : src.width, sh = a > r ? src.height : src.width / r;
    let c = step(src, sw, sh, 160, Math.round(160 / r));
    for (const n of [40, 14, 40, 160]) c = step(c, c.width, c.height, n, Math.max(2, Math.round(n / r)));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(c, 0, 0, w, h);
    ctx.fillStyle = "rgba(20,24,32,.42)"; ctx.fillRect(0, 0, w, h);
  }
  function render(src, ed, r, w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"), a = src.width / src.height, dw = ed.k * w, dh = dw / a;
    if (dw < w - 1 || dh < h - 1) backdrop(x, src, w, h);
    x.imageSmoothingQuality = "high"; x.drawImage(src, w / 2 + ed.x * w - dw / 2, h / 2 + ed.y * w - dh / 2, dw, dh);
    return c;
  }

  let busy = false;
  async function edit(items, at) {
    if (busy || !items.length) return false;
    busy = true;
    try { return await open(items, at || 0); } finally { busy = false; }
  }
  async function open(items, at) {
    const src = [];
    for (const it of items) {
      try { src.push(await load(it.file)); }
      catch (e) { const heic = /hei[cf]/i.test(it.file.type) || /\.hei[cf]$/i.test(it.file.name || ""), er = new Error(heic ? "이 휴대폰에서는 HEIC 사진을 바꿀 수 없어요. '앨범에서 고르기'나 '카메라로 찍기'로 올려 주세요." : "이 사진은 열 수 없어요. 다른 사진을 골라 주세요."); er.userMsg = true; throw er; }
    }
    const asp = src.map((c) => c.width / c.height);
    let shape = (items.find((it) => SHAPE[it.r]) || {}).r || (asp[0] < 0.9 ? "45" : asp[0] > 1.15 ? "43" : "11");
    const S = () => SHAPE[shape];
    const eds = items.map((it, i) => (it.ed && it.r === shape ? tidy({ ...it.ed }, asp[i], S().r) : first(asp[i], S().r)));
    let i = clamp(at, 0, items.length - 1);

    let d = document.getElementById("cropDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "cropDlg"; d.className = "cr"; document.body.appendChild(d); }
    d.innerHTML = `<header><button type="button" class="pg-ic" data-x aria-label="닫기">${TS.ICO.x}</button><b>사진 맞추기</b><span>${items.length > 1 ? `<i>1</i>/${items.length}` : ""}</span></header>
      <div class="cr-st"><canvas class="cr-bg"></canvas><div class="cr-im"></div><div class="cr-fr"><u></u><u></u><b class="zmk" aria-hidden="true">Z<i>O</i>NE</b></div></div>
      <p>밝은 곳만 올라가요</p>
      <div class="cr-z">${IC(13)}<input type="range" min="0" max="100" step="0.5" aria-label="사진 크기" />${IC(21)}</div>
      <div class="cr-r"><div class="seg" role="group" aria-label="사진 모양">${ORDER.map((k) => `<button type="button" data-r="${k}">${SHAPE[k].t}</button>`).join("")}</div><button type="button" class="cr-f" data-f></button></div>
      ${items.length > 1 ? `<div class="cr-th">${items.map((_, n) => `<button type="button" data-n="${n}" aria-label="${n + 1}번 사진"></button>`).join("")}</div>` : ""}
      <button type="button" class="primary cr-go" data-ok>완료</button>`;
    const q = (s) => d.querySelector(s), st = q(".cr-st"), fr = q(".cr-fr"), im = q(".cr-im"), bg = q(".cr-bg"), rg = q("input"), fb = q("[data-f]");
    let fw = 0, fh = 0;
    const paint = () => { // 사진 자리·크기, 막대, 단추
      const e = eds[i], a = asp[i], L = lim(a, S().r), w = e.k * fw;
      im.style.transform = `translate3d(${e.x * fw - w / 2}px, ${e.y * fw - w / a / 2}px, 0) scale(${w / src[i].width})`;
      const t = (Math.log(e.k / L.fit) / Math.log(L.max / L.fit)) * 100; if (document.activeElement !== rg || Math.abs(+rg.value - t) > 1) rg.value = t; rg.style.setProperty("--p", `${t}%`);
      const same = L.full / L.fit < 1.01, whole = e.k < L.fit * 1.005;
      fb.disabled = same; fb.textContent = whole && !same ? "꽉 채우기" : "전체 보이기"; fb.dataset.f = whole ? "full" : "fit"; // 사진과 틀 모양이 같으면 바꿀 게 없어요
    };
    const size = () => {
      const w = st.clientWidth - 32, h = st.clientHeight - 20;
      fw = Math.floor(Math.min(w, h * S().r)); fh = Math.round(fw / S().r);
      fr.style.width = bg.style.width = `${fw}px`; fr.style.height = bg.style.height = `${fh}px`;
      paint();
    };
    const thumb = (n) => { const b = q(`[data-n="${n}"]`); if (!b) return; const h = 132, c = render(src[n], eds[n], S().r, Math.round(h * S().r), h); b.replaceChildren(c); };
    const show = (n) => {
      i = n; im.replaceChildren(src[i]);
      bg.width = 270; bg.height = Math.round(270 / S().r); backdrop(bg.getContext("2d"), src[i], bg.width, bg.height);
      const c = q("header i"); if (c) c.textContent = n + 1;
      d.querySelectorAll("[data-n]").forEach((b) => b.classList.toggle("on", +b.dataset.n === n));
      d.querySelectorAll("[data-r]").forEach((b) => { b.classList.toggle("on", b.dataset.r === shape); b.setAttribute("aria-pressed", b.dataset.r === shape); });
      size();
    };
    const zoom = (k, cx, cy) => { // 손가락(또는 틀) 가운데를 붙잡고 크기 바꾸기
      const e = eds[i], L = lim(asp[i], S().r), n = clamp(k, L.fit, L.max), m = n / e.k;
      e.x = cx - (cx - e.x) * m; e.y = cy - (cy - e.y) * m; e.k = n; tidy(e, asp[i], S().r); paint();
    };
    // 👆 한 손가락 = 옮기기, 두 손가락 = 크기
    const P = new Map(); let base = null;
    const grab = () => { const v = [...P.values()], r = fr.getBoundingClientRect(), n = v.length || 1; base = { ...eds[i], cx: (v.reduce((s, p) => s + p.x, 0) / n - r.left - r.width / 2) / fw, cy: (v.reduce((s, p) => s + p.y, 0) / n - r.top - r.height / 2) / fw, d: v.length > 1 ? Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) : 0 }; };
    st.onpointerdown = (e) => { if (P.size > 1) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { st.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } grab(); fr.classList.add("hold"); };
    st.onpointermove = (e) => {
      if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const b0 = base; grab(); const now = base; base = b0; // 처음 잡은 자리와 지금 자리를 비교
      const ed = eds[i], L = lim(asp[i], S().r), k = b0.d && now.d ? clamp((b0.k * now.d) / b0.d, L.fit, L.max) : b0.k, m = k / b0.k;
      ed.k = k; ed.x = now.cx - (b0.cx - b0.x) * m; ed.y = now.cy - (b0.cy - b0.y) * m; tidy(ed, asp[i], S().r); paint();
    };
    st.onpointerup = st.onpointercancel = (e) => { if (!P.delete(e.pointerId)) return; if (P.size) grab(); else { fr.classList.remove("hold"); thumb(i); } };
    st.onwheel = (e) => { e.preventDefault(); zoom(eds[i].k * Math.exp(-e.deltaY / 400), 0, 0); thumb(i); };
    rg.oninput = () => { const L = lim(asp[i], S().r); fr.classList.add("hold"); zoom(L.fit * Math.pow(L.max / L.fit, +rg.value / 100), 0, 0); };
    rg.onchange = () => { fr.classList.remove("hold"); thumb(i); };
    fb.onclick = () => { const L = lim(asp[i], S().r); im.classList.add("mv"); setTimeout(() => im.classList.remove("mv"), 260); zoom(L[fb.dataset.f], 0, 0); thumb(i); };
    d.querySelectorAll("[data-r]").forEach((b) => { b.onclick = () => { if (shape === b.dataset.r) return; shape = b.dataset.r; eds.forEach((_, n) => { eds[n] = first(asp[n], S().r); }); show(i); items.forEach((_, n) => thumb(n)); }; });
    d.querySelectorAll("[data-n]").forEach((b) => { b.onclick = () => show(+b.dataset.n); });

    return new Promise((done) => {
      let out = false;
      const ro = new ResizeObserver(() => size());
      q("[data-x]").onclick = () => d.close();
      q("[data-ok]").onclick = async (e) => {
        const go = e.currentTarget; go.disabled = true; go.textContent = "준비 중…";
        try {
          const made = [];
          for (let n = 0; n < items.length; n++) {
            const blob = await new Promise((ok) => render(src[n], eds[n], S().r, S().w, S().h).toBlob(ok, "image/jpeg", 0.9));
            if (!blob) throw new Error("blob"); made.push(blob);
          }
          items.forEach((it, n) => { if (it.url) URL.revokeObjectURL(it.url); it.blob = made[n]; it.url = URL.createObjectURL(made[n]); it.r = shape; it.ed = { ...eds[n] }; });
          out = true; d.close();
        } catch (x) { go.disabled = false; go.textContent = "완료"; alert("사진을 준비하지 못했어요. 다시 눌러 주세요."); }
      };
      d.onclose = () => { ro.disconnect(); d.onclose = null; d.innerHTML = ""; done(out); };
      d.showModal(); show(i); ro.observe(st);
      items.forEach((_, n) => thumb(n));
      const on = q(".cr-th .on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
    });
  }
  // 작은 사진 · 큰 사진 그림 (크기 막대 양 끝)
  function IC(s) { return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3.500"/><circle cx="8.500" cy="9.500" r="1.600"/><path d="m4 18 5.500-5 3.500 3 3-2.500 4.500 4"/></svg>`; }

  // 피드: 파일 이름 끝에서 모양 읽기 (예전 사진은 없음 → 지금처럼 정사각)
  const shapeOf = (path) => { const m = /_r(45|11|43)\.jpg$/.exec(String(path || "")); return m ? SHAPE[m[1]].r : 1; };
  // 예전에 올린 길쭉한 사진(기록 캡처 등)이 위아래로 잘려 보이면, 전체를 보여 주고 남는 곳은 흐린 사진으로 채워요
  document.addEventListener("load", (e) => {
    const im = e.target, s = im && im.tagName === "IMG" && im.parentElement;
    if (!s || !s.classList.contains("slide") || !im.naturalWidth || !s.clientHeight) return;
    const a = im.naturalWidth / im.naturalHeight, r = s.clientWidth / s.clientHeight;
    if (1 - Math.min(a / r, r / a) > 0.3) { s.style.setProperty("--u", `url("${im.currentSrc || im.src}")`); s.classList.add("fit"); }
  }, true);
  TS.crop = { edit, shapeOf };
})();
