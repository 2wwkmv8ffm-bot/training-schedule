// graph.js — 📈 수영·달리기(·와트 구간이 없는 자전거) 훈련을 '강도 · 시간 그래프'로 보여줘요
//  훈련 구성은 글(스텝)로만 저장돼 있어서, 그 글을 시간 순서대로 구간 블록으로 바꿔 그려요.
//  블록 하나 = { m: 분, lv: 강도(1~5, 소수 가능), rest: 벽에서 쉬는 시간, d: 막대 밑 글자 }
//  못 알아보는 줄은 그리지 않고 건너뛰어요 (틀린 그래프보다 빈 게 나아요). 자전거의 와트 그래프는 bikelib.js 그대로.
(function () {
  const COL = () => (window.ZONE ? window.ZONE.colors : ["#60a5fa", "#22c55e", "#eab308", "#f97316", "#ef4444"]);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const zOf = (lv) => Math.max(1, Math.min(5, Math.ceil(lv - 0.5))); // 색: z2~z3(2.5)→Z2, z4~z5(4.5)→Z4 (훈련 배지와 같은 기준)
  const SPORT = { 브릭: "brick", brick: "brick", 러닝: "run", 사이클: "bike", 수영: "swim", 달리기: "run", 자전거: "bike", run: "run", bike: "bike", swim: "swim" };

  // ---------- 내 속도 (문진표 기준, 없으면 보통 속도) ----------
  function speeds() {
    const E = window.TS && window.TS.E, p = (window.TS && TS.getProfile && TS.getProfile()) || {};
    let R = null, S = null;
    try { R = E.runInfo(p); } catch (e) { /* 기본값 */ }
    try { S = E.swimInfo(p); } catch (e) { /* 기본값 */ }
    const e = R && R.E ? (R.E[0] + R.E[1]) / 2 : 390;
    return {
      run: { 1: e * 1.12, 2: e, 3: R && R.vdot && E.zonePace ? E.zonePace(R, 3).reduce((q, v) => q + v, 0) / 2 : e * 0.9, 4: (R && R.T) || e * 0.8, 5: (R && R.I) || e * 0.74 }, // 1km당 초
      swim: { 1: ((S && S.css) || 125) + 18, 2: ((S && S.css) || 125) + 8, 3: ((S && S.css) || 125) + 3, 4: (S && S.css) || 125, 5: ((S && S.css) || 125) - 5 }, // 100m당 초
      bike: { 1: 163, 2: 144, 3: 124, 4: 116, 5: 109 }, // 1km당 초 (약 22~33km/h)
    };
  }

  // ---------- 글에서 숫자 꺼내기 ----------
  const meters = (n, u) => +String(n).replace(/,/g, "") * (u === "km" ? 1000 : 1);
  const DIST = /(\d[\d,]*(?:\.\d+)?)\s?(km|m)(?![a-z/당])/;
  const MIN = /(\d+)분(?:\s*(\d+)초)?/;
  // "2분 30초" · "90초" · "8~10초" → 분
  function clock(t) {
    let m = /(\d+)분(?:\s*(\d+)초)?/.exec(t); if (m) return +m[1] + (+m[2] || 0) / 60;
    m = /(?:\d+~)?(\d+)초/.exec(t); return m ? +m[1] / 60 : null;
  }
  // (4:42/km) · 4:45–4:48/km → 1km당 초
  function paceIn(t) {
    const m = /(\d{1,2}):(\d{2})(?:\s?[–~-]\s?(\d{1,2}):(\d{2}))?\s?\/km/.exec(t);
    if (!m) return null;
    const a = +m[1] * 60 + +m[2]; return m[3] ? (a + +m[3] * 60 + +m[4]) / 2 : a;
  }
  const zoneIn = (t) => { const m = /z\s*([1-5])(?:\s*[~–-]\s*z?\s*([1-5]))?/i.exec(t); return m ? (m[2] ? (+m[1] + +m[2]) / 2 : +m[1]) : null; };
  const distTxt = (m) => (m >= 1000 && m % 100 === 0 ? `${m / 1000}km` : `${Math.round(m)}m`);

  // ---------- 달리기 (그리고 와트 구간이 없는 자전거) ----------
  function runLevel(t, base) {
    if (/최대 노력|전력|I 페이스|R 페이스|스프린트 느낌|5K 느낌|RPE [89]/.test(t)) return 5;
    if (/T 페이스|T \+|10K 느낌|RPE 7/.test(t)) return 4;
    if (/템포|역치/.test(t)) return zoneIn(t) || 4; // "20분 템포 (Z3)"처럼 강도가 적혀 있으면 그대로
    if (/레이스 페이스|레이스 강도/.test(t)) return Math.max(3, base || 4);
    if (/M 페이스|지속주/.test(t)) return 3;
    if (/아주 천천히/.test(t)) return 1;
    return zoneIn(t) || 2;
  }
  // 한 덩어리의 시간(분): 적힌 분이 있으면 그대로, 거리만 있으면 속도로 계산
  function spanMin(t, lv, sp, unit) {
    const m = MIN.exec(t); if (m) return { m: +m[1] + (+m[2] || 0) / 60, d: null };
    const d = DIST.exec(t); if (!d) return null;
    const mt = meters(d[1], d[2]);
    return { m: ((mt / unit) * sp[zOf(lv)]) / 60, d: mt };
  }
  function runStep(t, base, sp, kind) {
    const out = [], add = (m, lv, d) => { if (m > 0) out.push({ m, lv, d: d ? distTxt(d) : "", mt: d || 0 }); }; // mt = 거리로 정해진 구간의 미터 (달릴 때 스케줄 화면이 써요)
    const label = (/^([^:：]{1,12})[:：]\s*/.exec(t) || [])[1] || "";
    const body = label ? t.replace(/^[^:：]{1,12}[:：]\s*/, "") : t;
    if (/^(보강|합계|요약|팁|참고|같이 측정)/.test(label) || /^(B\)|끝까지|오르내림|야외라면|언덕은|중간에|보급|끝나고)/.test(t)) return null;
    if (/^드릴/.test(label)) { const k = clock(body); if (k) add(k, 1.5); return { name: "드릴", out }; }
    const pace = paceIn(body);
    const secOf = (lv, mt) => ((mt / 1000) * (pace && lv >= 3 ? pace : sp[zOf(lv)])) / 60;
    // 워밍업·쿨다운 (+ 짧은 가속)
    if (/^(워밍업|쿨다운)/.test(label)) {
      body.split("+").filter((q) => !/스트라이드/.test(q)).forEach((q) => { const s = spanMin(q, 1.5, sp, 1000); if (s) add(s.m, 1.5, s.d); }); // "걷기 3분 + E 페이스 1.2km"는 둘 다
      const st = /스트라이드\s*(\d+)초\s*×\s*(\d+)/.exec(body);
      if (st) for (let i = 0; i < +st[2]; i++) { add(+st[1] / 60, 5); add(40 / 60, 1); }
      return { name: label, out };
    }
    const lv = runLevel(body.replace(/ — 사이 회복.*$/, ""), base);
    const restTxt = (/(?:,|·)?\s*사이\s*(?!회복 합계)([^—(]*)/.exec(body) || [])[1] || "";
    const rest = (work, dist) => { // 쉬는 시간(분)
      if (/달린 시간만큼/.test(restTxt)) return work;
      const pc = /달린 시간의\s*(\d+)%/.exec(restTxt); if (pc) return (work * +pc[1]) / 100;
      if (/같은 거리/.test(restTxt)) return secOf(1, dist || 200);
      const c = clock(restTxt); if (c) return Math.min(c, 10);
      const d = DIST.exec(restTxt); if (d) return secOf(1, meters(d[1], d[2]));
      return /내려오며/.test(body) ? secOf(1, dist || 100) * 1.15 : 1;
    };
    // 사다리: (2km + 1km) × 3세트
    let m = /\(([^)]*\+[^)]*)\)\s*×\s*(\d+)\s*세트/.exec(body);
    if (m) {
      const ds = [...m[1].matchAll(/(\d+(?:\.\d+)?)\s?(km|m)\b/g)].map((x) => meters(x[1], x[2]));
      if (ds.length > 1) { for (let k = 0; k < +m[2]; k++) ds.forEach((d, i) => { const w = secOf(lv, d); add(w, lv, d); if (!(k === +m[2] - 1 && i === ds.length - 1)) add(rest(w, d), 1); }); return { name: label || "메인", out }; }
    }
    // 파틀렉: 1km 빠르게(10K 느낌) / 500m 조깅 × 6회
    m = /(\d+(?:\.\d+)?)\s?(km|m|분|초)\s*빠르게[^/]*\/\s*(\d+(?:\.\d+)?)\s?(km|m|분|초)[^×]*×\s*(\d+)/.exec(body);
    if (m) {
      const one = (n, u, z) => (u === "분" ? +n : u === "초" ? +n / 60 : secOf(z, meters(n, u)));
      for (let i = 0; i < +m[5]; i++) { add(one(m[1], m[2], lv), Math.max(4, lv), /m/.test(m[2]) ? meters(m[1], m[2]) : 0); add(one(m[3], m[4], 1), 1); }
      return { name: label || "메인", out };
    }
    // 점점 빠르게: E → M · 앞 절반 → 뒤 절반
    if (/점점 빠르게|빌드업/.test(body) && !/×/.test(body)) {
      const last = /^마지막/.test(t), top = /T 페이스/.test(body) ? 4 : 3;
      const s = spanMin(body, last ? 2.4 : top - 0.5, sp, 1000); if (!s) return { name: label, out };
      if (last) { add(s.m, 2.4, s.d); return { name: "마지막 빌드업", out }; }
      (top === 4 ? [3, 4] : [2, 2.5, 3]).forEach((z, i, a) => add(s.m / a.length, z, 0));
      return { name: label || "메인", out };
    }
    // 마무리 리듬: 400m × 2 + 200m — 레이스 페이스, 사이 200m 조깅
    // 반복: 1km × 8회 · 10분 × 4회 · 스트라이드 20초 × 6 · 오르막 100m × 4회
    const head = body.split(" — ")[0].replace(/\(약[^)]*\)/g, "").replace(/오르막 (\d+)m \+ [^×]*?(\d+)m 이어서 빠르게/, (q, a, b) => `오르막 ${+a + +b}m`); // 오르막 + 평지까지 이어 달리기는 합친 거리로
    const reps = [...head.matchAll(/(?:(\d+)~)?(\d+(?:\.\d+)?)\s?(km|m|분|초)(?![a-z/당])[^×+,]*×\s*(\d+)/g)];
    if (reps.length) {
      const sets = +(/=\s*(\d+)세트로|\((\d+)세트로 나눠서/.exec(body) || []).slice(1).find(Boolean) || 1, setRest = clock((/세트 사이\s*([^,)]*)/.exec(body) || [])[1] || "") || 0;
      const lift = /스트라이드|언덕 스프린트|스프린트/.test(body) ? 5 : lv;
      const L = [];
      reps.forEach((r) => { for (let i = 0; i < +r[4]; i++) L.push([+r[2], r[3]]); });
      const tail = /\+\s*(\d+)\s?(km|m)(?!\s*×)/.exec(head); if (tail) L.push([+tail[1], tail[2]]);
      L.slice(0, 80).forEach(([n, u], i) => {
        const mt = /m/.test(u) ? meters(n, u) : 0, w = u === "분" ? n : u === "초" ? n / 60 : secOf(lift, mt) * (/오르막|언덕/.test(body) ? 1.15 : 1);
        add(w, lift, mt);
        if (i < L.length - 1) add(sets > 1 && setRest && (i + 1) % Math.ceil(L.length / sets) === 0 ? setRest : rest(w, mt), 1);
      });
      return { name: label || "메인", out };
    }
    // 트레드밀 언덕: 10번 반복 … 경사 올리고 200m 달리기
    m = /(\d+)\s*번\s*반복/.exec(body);
    if (m) {
      const d = DIST.exec(body), c = clock(body);
      for (let i = 0; i < Math.min(60, +m[1]); i++) { const mt = d ? meters(d[1], d[2]) : 0, w = mt ? secOf(lv, mt) * 1.15 : c || 1; add(w, lv, mt); add(rest(w, mt), 1); }
      return { name: label || "메인", out };
    }
    // 강하게 → 편하게 (자전거 테스트)
    if (/→/.test(head) && !/페이스로|에 입력/.test(head)) { // "5km 최대 노력 → '최고 기록'에 입력"은 한 덩어리
      head.split("→").forEach((q) => { const z = /강하게/.test(q) ? 4 : /편하게/.test(q) ? 1.5 : runLevel(q, base), s = spanMin(q, z, sp, 1000); if (s) add(s.m, z, s.d); });
      if (out.length) return { name: label || "메인", out };
    }
    // 한 덩어리
    const s = MIN.test(head) || DIST.test(head) ? spanMin(head, lv, pace && lv >= 3 ? Object.assign({}, sp, { [zOf(lv)]: pace }) : sp, 1000) : null;
    if (s) add(s.m, lv, s.d);
    return { name: /최대 노력/.test(body) ? "측정" : label || "메인", out };
  }

  // ---------- 수영 ----------
  function swimStep(t0, base, sp) {
    const out = [], t = t0.replace(/^\d+\.\s*/, "");
    const label = (/^([^:：]{1,12})[:：]\s*/.exec(t) || [])[1] || "", body = label ? t.replace(/^[^:：]{1,12}[:：]\s*/, "") : t;
    if (/^(보강|합계|요약|팁|참고)/.test(label) || /÷|→ 설정|CSS →/.test(t)) return null;
    const swim = (d, lv, k) => out.push({ m: ((d / 100) * sp[zOf(lv)] * (k || 1)) / 60, lv, d: distTxt(d) });
    const wait = (m) => { if (m > 0) out.push({ m, lv: 0, rest: 1, d: "" }); };
    const iv = /@\s*(\d+)'(\d{2})?/.exec(body), every = iv ? +iv[1] + (+iv[2] || 0) / 60 : 0; // @1'55" 출발 간격
    const pause = clock((/휴식\s*([^)—·[]*)/.exec(body) || [])[1] || "") || 0;
    const rep = (d, lv, last, k) => { // 한 번 헤엄 + 벽에서 쉬기
      swim(d, lv, k); const b = out[out.length - 1];
      if (every) b.m = Math.min(b.m, every * 0.95);
      if (!last) wait(every ? every - b.m : pause || 0.25);
    };
    if (/천천히 회복/.test(body)) { const c = /(\d+)(?:~(\d+))?분/.exec(body); if (c) out.push({ m: (+c[1] + +(c[2] || c[1])) / 2, lv: 1, d: "" }); return { name: "회복", out }; }
    const easy = /워밍업|쿨다운|이지|스컬링/.test(label) || /워밍업|쿨다운|편하게/.test(body);
    if (easy) {
      body.split("+").forEach((q) => {
        const r = /(\d+)m\s*×\s*(\d+)/.exec(q) || (/(\d+)\s*×\s*(\d+)m/.exec(q) ? [0, /×\s*(\d+)m/.exec(q)[1], /(\d+)\s*×/.exec(q)[1]] : null), fast = /빠르게/.test(q);
        if (r) { for (let i = 0; i < +r[2]; i++) rep(+r[1], fast ? 5 : zoneIn(q) || 1.5, i === +r[2] - 1); return; }
        const d = DIST.exec(q); if (d) swim(meters(d[1], d[2]), /이지/.test(label) ? 2 : 1.5);
      });
      return { name: label || (/워밍업/.test(body) ? "워밍업" : /쿨다운/.test(body) ? "쿨다운" : "이지"), out };
    }
    if (/^드릴/.test(label)) {
      const n = /총\s*(\d[\d,]*)m/.exec(body), one = +(/×\s*(\d+)m/.exec(body) || [0, 50])[1], tot = n ? meters(n[1], "m") : 0;
      for (let i = 0, c = Math.round(tot / one); i < c; i++) rep(one, 2, i === c - 1, 1.2);
      return { name: "드릴", out };
    }
    const soft = (label + body).replace(/(?:조금|점점) 빠르게/g, ""); // '조금 빠르게'·'점점 빠르게'는 전력이 아니에요
    const top = /최대 노력|스프린트|빠르게/.test(soft) && !zoneIn(body) ? 5 : /점점 빠르게/.test(body) && !zoneIn(body) ? Math.max(3, base || 0) : /레이스 페이스/.test(body) ? Math.max(4, base || 4) : /CSS/.test(body) ? 3 : /개인혼영/.test(label) ? 3 : /^(기술|킥|풀)/.test(label) ? 2 : base || 2;
    const setRest = clock((/세트 사이\s*([^)\],]*)/.exec(body) || [])[1] || "") || 1;
    // 피라미드·사다리: 50-50-100-…m (× 2세트)
    let m = /(\d+(?:-\d+){2,})m(?:\s*×\s*(\d+)세트)?/.exec(body);
    if (m) {
      const ds = m[1].split("-").map(Number), n = +(m[2] || 1), hot = /\[([^\]]*)\]/.exec(body);
      const hard = hot ? (/([\d,m·]+)\s*(?:구간)?\s*\((z4[^)]*)\)/i.exec(hot[1]) || [])[1] || "" : "", hs = (hard.match(/\d+/g) || []).map(Number), all = zoneIn(body.replace(/\[[^\]]*\]/, "")) || 2.5;
      for (let k = 0; k < n; k++) { ds.forEach((d, i) => rep(d, hs.includes(d) ? 4.5 : hot ? 2.5 : all, i === ds.length - 1)); if (k < n - 1) wait(setRest); }
      return { name: label || "메인", out };
    }
    m = /(\d[\d,]*)m\s*×\s*(\d+)/.exec(body);
    if (m) {
      const d = meters(m[1], "m"), n = Math.min(100, +m[2]);
      const br = (/\[([^\]]*)\]/.exec(body) || [])[1] || "", zs = (q) => zoneIn(q);
      let lvOf = () => zoneIn(body.replace(/\[[^\]]*\]/g, "")) || top;
      let a;
      if ((a = /앞\s*(\d+)개\s*\(([^)]*)\)\s*→\s*마지막\s*\d+개\s*\(([^)]*)\)/.exec(br))) lvOf = (i) => zs(i < +a[1] ? a[2] : a[3]) || top;
      else if ((a = /(\d+)개마다 마지막 1개\s*\(([^)]*)\)[^(]*\(([^)]*)\)/.exec(br))) lvOf = (i) => zs((i + 1) % +a[1] === 0 ? a[2] : a[3]) || top;
      else if ((a = /홀=(.*?)[,·]\s*짝=(.*)$/.exec(br)) && /z\d/i.test(br)) {
        const pick = (q) => { const L = [...q.matchAll(/\(?(z\d(?:\s*~\s*z\d)?)\)?/gi)].map((x) => zs(x[1])); return L.length ? L.reduce((x, y) => x + y, 0) / L.length : 2; };
        lvOf = (i) => (i % 2 ? pick(a[2]) : pick(a[1]));
      }
      const g = /=\s*(\d+)세트\s*×\s*(\d+)개(?:\s*\(세트마다\s*(\d+)개\s*\(([^)]*)\)\s*→\s*\d+개\s*\(([^)]*)\))?/.exec(body); // 3세트 × 8개
      if (g && g[3]) lvOf = (i) => zs(i % +g[2] < +g[3] ? g[4] : g[5]) || top;
      if (n === 1 && (a = /앞\s*(\d+)m\s*\(([^)]*)\)\s*→\s*마지막\s*(\d+)m\s*\(([^)]*)\)/.exec(body))) { swim(+a[1], zs(a[2])); swim(+a[3], zs(a[4])); return { name: label || "메인", out }; }
      for (let i = 0; i < n; i++) { rep(d, lvOf(i), i === n - 1); if (g && i < n - 1 && (i + 1) % +g[2] === 0) wait(setRest); }
      return { name: label || "메인", out };
    }
    const one = DIST.exec(body);
    if (one) swim(meters(one[1], one[2]), zoneIn(body) || top);
    return { name: /최대 노력/.test(body) ? "측정" : label || "메인", out };
  }

  // 스텝 글 → { groups: [{name, text, out}], blocks, total }
  function build(steps, sport, lvl) {
    const sk = SPORT[sport]; if (!sk || !steps || !steps.length) return null;
    const all = speeds(), groups = []; let now = "bike";
    steps.forEach((t) => {
      let g = null;
      if (sk === "brick") now = /달리기/.test(t) ? "run" : /자전거/.test(t) ? "bike" : now; // 브릭은 줄마다 종목이 달라요
      const k = sk === "brick" ? now : sk, sp = all[k];
      try { g = sk === "swim" ? swimStep(String(t), lvl, sp) : runStep(String(t), lvl, sp, k); } catch (e) { g = null; }
      if (g && /^메인$/.test(g.name)) g.name = /쿨다운|마무리 조깅/.test(t) ? "쿨다운" : /워밍업|풀기/.test(t) ? "워밍업" : g.name;
      if (g && sk === "brick") g.name = `${k === "run" ? "달리기" : "자전거"}${/^(워밍업|쿨다운)/.test(g.name) ? ` ${g.name}` : ""}`;
      if (g && g.out.length) groups.push(Object.assign(g, { text: String(t) }));
    });
    const blocks = groups.reduce((a, g) => a.concat(g.out), []);
    const total = blocks.reduce((a, b) => a + b.m, 0);
    return blocks.length && total >= 1 && isFinite(total) ? { groups, blocks, view: viewOf(groups), total, sport: sk } : null;
  }
  // 그림에 쓰는 덩어리: 훈련 순서(자세히 화면의 번호)와 같게. 쉬운 줄(Z1~2)은 쉬는 시간까지 한 덩어리로 묶고,
  // 강한 줄(Z3부터)은 반복을 하나하나 보여줘요. 화면 크기와 상관없이 늘 같은 모양 (홈·계획 탭·강도 조절·그래프로 보기가 같이 써요)
  function viewOf(groups) {
    const out = [];
    groups.forEach((g) => {
      const w = g.out.filter((b) => !b.rest), m = w.reduce((a, b) => a + b.m, 0); if (!m) return;
      if (w.some((b) => b.lv >= 2.6)) { out.push(...g.out); return; }
      const mt = w.reduce((a, b) => { const d = /^([\d.]+)(km|m)$/.exec(b.d || ""); return a + (d ? +d[1] * (d[2] === "km" ? 1000 : 1) : 0); }, 0);
      out.push({ m: g.out.reduce((a, b) => a + b.m, 0), lv: Math.round((w.reduce((a, b) => a + b.lv * b.m, 0) / m) * 100) / 100, d: mt ? distTxt(mt) : "" });
    });
    return out;
  }

  // ---------- 그리기 ----------
  function svg(G, big) {
    const W = 360, L = big ? 26 : 0, R = big ? 6 : 0, T = big ? 12 : 4, H = big ? 150 : 84, B = big ? 30 : 0, pw = W - L - R, C = COL();
    const y = (lv) => T + H - (Math.max(0.12, lv) / 5) * H;
    let x = L, svgB = "", lbl = "";
    G.view.forEach((b) => {
      const w = (b.m / G.total) * pw, h = T + H - y(b.lv);
      svgB += b.rest ? `<rect x="${x.toFixed(1)}" y="${(T + H - 3).toFixed(1)}" width="${w.toFixed(2)}" height="3" fill="var(--faint,#747f90)" opacity=".7"/>`
        : `<rect x="${x.toFixed(1)}" y="${y(b.lv).toFixed(1)}" width="${Math.max(0.8, w - (w > 3 ? 0.8 : 0.2)).toFixed(2)}" height="${h.toFixed(1)}" fill="${C[zOf(b.lv) - 1]}" rx="${Math.min(3, w / 3).toFixed(1)}"/>`;
      const s = G.sport === "swim" && b.d ? b.d.replace(/m$/, "") : String(Math.round(b.m)); // 수영은 m, 나머지는 분
      if (big && !b.rest && b.m >= 0.75 && w >= s.length * 5 + 3) lbl += `<text x="${(x + w / 2).toFixed(1)}" y="${T + H + 12}" text-anchor="middle" font-size="8.5" fill="var(--muted,#a4aec0)">${s}</text>`;
      x += w;
    });
    const grid = big ? [1, 2, 3, 4, 5].map((z) => `<line x1="${L}" y1="${y(z)}" x2="${W - R}" y2="${y(z)}" stroke="var(--line2,#4b5465)" stroke-width=".7" stroke-dasharray="2 3"/><text x="${L - 5}" y="${y(z) + 9}" text-anchor="end" font-size="9.5" font-weight="700" fill="${C[z - 1]}">Z${z}</text>`).join("") : "";
    const tot = big ? `<text x="${W - R}" y="${T + H + 25}" text-anchor="end" font-size="9" fill="var(--faint,#747f90)">총 약 ${Math.round(G.total)}분</text>` : "";
    return `<svg viewBox="0 0 ${W} ${T + H + B}" width="100%" role="img" aria-label="강도 시간 그래프, 총 약 ${Math.round(G.total)}분" style="display:block;background:var(--panel2,#434b5b);border-radius:10px">${grid}${svgB}${lbl}${tot}</svg>`;
  }
  const minTxt = (m) => (m < 1 ? `${Math.max(5, Math.round((m * 60) / 5) * 5)}초` : `${Math.round(m)}분`);
  // 구간 목록의 설명 한 줄: 괄호 속 긴 메모·장비·링크는 빼고 핵심만
  const brief = (t) => t.replace(/^\d+\.\s*/, "").replace(/^[^:：]{1,12}[:：]\s*/, "").split(" — ")[0].replace(/[○]/g, "").replace(/\s*·\s*(Gear Choice.*|6~8스트로크.*|풀부이.*)$/, "").trim();
  const plain = (t) => (window.TS && TS.plain ? TS.plain(t) : t); // 초보용이면 쉬운 말로
  function big(steps, sport, lvl, planMin) {
    const G = build(steps, sport, lvl); if (!G) return "";
    const C = COL(), mins = [0, 0, 0, 0, 0]; let act = 0;
    G.blocks.forEach((b) => { if (!b.rest) { mins[zOf(b.lv) - 1] += b.m; act += b.m; } });
    const leg = mins.map((m, i) => (m > 0 ? `<span><i style="background:${C[i]}"></i>Z${i + 1} <b>${Math.max(1, Math.round((m / act) * 100))}%</b></span>` : "")).join("");
    const rows = G.groups.map((g) => {
      const work = g.out.filter((b) => !b.rest), top = Math.max(...work.map((b) => b.lv)), m = g.out.reduce((a, b) => a + b.m, 0);
      return `<div class="gr-row"><i style="background:${C[zOf(top) - 1]}"></i><div><b>${esc(g.name)}</b><span>${esc(plain(brief(g.text)))}</span></div><em>${minTxt(m)}</em></div>`;
    }).join("");
    const more = planMin && G.total - planMin >= 4 ? " · 드릴과 쉬는 시간까지 넣은 시간이에요" : "";
    return `<div class="gr"><div class="gr-cap">세로 = 강도 · 막대 밑 숫자 = ${G.sport === "swim" ? "거리(m)" : "분"}</div>${svg(G, true)}
      <div class="gr-leg">${leg}</div><div class="gr-h">구간별 계획 <span>· 총 약 ${Math.round(G.total)}분${more}</span></div>${rows}</div>`;
  }
  // '그래프로 보기' 버튼 (그릴 수 있는 훈련에만)
  const btn = (steps, sport, lvl, min) => (window.TS && TS.graphOpen && build(steps, sport, lvl) ? TS.graphOpen({ gs: { s: steps, c: SPORT[sport], z: lvl || 0, m: min || 0 } }) : "");

  window.GRAPH = { build, big, btn };
})();
