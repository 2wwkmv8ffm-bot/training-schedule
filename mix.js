// ⚖️ 강도 비율 표 (훈련 방식 '목표 맞춤'의 기본. 노르웨이·MAF 방식은 engine.js 그대로 · 프로필에 zoneMix: "off"를 넣으면 예전 방식)
// 종목 × 목표 거리 × 레벨마다 정한 Z1~Z5 시간 비율(사용자가 준 참고 표)에 맞춰, engine.js가 짠 한 주의 '강한 날'과 '쉬운 날'을 다시 채워요.
// 지키는 것: 첫 훈련일은 편하게 · 강한 날 이틀 연속 없음 · 회복 주/조정기/대회 주/복귀 주는 그대로 · 워밍업 10분 이상 · 그날 시간 그대로
(() => {
  const TS = (window.TS = window.TS || {});
  const E = TS.E; if (!E) return;
  // 레벨 1~7(7 = 7~10) 순서, 칸 순서는 Z1/Z2/Z3/Z4/Z5
  const T = (cols, txt) => { const rows = txt.trim().split("\n").map((l) => l.trim().split(/\s+/).map((c) => c.split("/").map(Number))), o = {}; cols.forEach((k, j) => { o[k] = rows.map((r) => r[j]); }); return o; };
  const avg = (a, b) => a.map((r, i) => r.map((v, j) => (v + b[i][j]) / 2));
  const S0 = T(["50", "100", "200", "400", "800", "1500", "ow"], `60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0
    49/49/2/0/0 49/49/2/0/0 49/48/3/0/0 48/48/4/0/0 48/47/5/0/0 48/47/5/0/0 48/47/5/0/0
    43/52/3/2/0 42/52/3/3/0 41/51/5/3/0 41/50/7/2/0 41/50/8/1/0 41/50/8/1/0 41/49/9/1/0
    35/53/4/4/4 35/53/4/5/3 34/52/7/5/2 34/52/9/4/1 34/51/11/3/1 34/52/11/2/1 34/51/13/2/0
    30/51/4/6/9 30/52/5/7/6 30/51/9/7/3 30/52/11/5/2 30/52/13/4/1 30/52/14/3/1 30/51/15/3/1
    26/49/5/7/13 27/49/6/9/9 27/49/10/9/5 28/51/13/6/2 28/51/15/4/2 28/51/16/3/2 27/51/18/3/1
    30/40/5/8/17 30/42/6/10/12 28/46/10/10/6 25/52/13/7/3 25/53/15/5/2 25/53/16/4/2 25/52/18/4/1`);
  const B0 = T(["tt", "road", "gran"], `60/40/0/0/0 60/40/0/0/0 60/40/0/0/0
    48/47/5/0/0 48/47/5/0/0 48/47/5/0/0
    40/49/9/2/0 40/49/9/2/0 41/49/9/1/0
    33/49/13/4/1 34/50/13/3/0 34/52/12/2/0
    29/49/15/6/1 30/50/15/4/1 30/52/14/3/1
    26/47/18/7/2 27/49/18/5/1 28/51/17/3/1
    25/47/18/8/2 25/50/18/6/1 25/53/17/4/1`);
  const REF = {
    swim: { sprint: avg(S0["50"], S0["100"]), middle: avg(S0["200"], S0["400"]), distance: avg(S0["800"], S0["1500"]), ow: S0.ow }, // 앱의 목표 칸(50~100m · 200~400m · 800~1500m · 오픈워터)에 맞춰 두 거리의 가운데 값
    bike: { ...B0, crit: B0.tt },
    run: T(["5K", "10K", "half", "full"], `60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0
    49/49/2/0/0 49/48/3/0/0 48/48/4/0/0 48/47/5/0/0
    42/52/4/2/0 42/51/5/2/0 41/51/7/1/0 41/50/8/1/0
    36/53/6/4/1 35/53/7/4/1 35/52/9/3/1 35/52/11/2/0
    31/54/7/6/2 31/53/9/5/2 31/53/11/4/1 31/52/13/3/1
    29/53/8/7/3 29/53/10/6/2 28/53/13/4/2 28/53/15/3/1
    30/50/8/8/4 30/50/10/7/3 28/52/13/5/2 28/52/15/4/1`),
    tri: T(["sprint", "olympic", "half", "full"], `60/40/0/0/0 60/40/0/0/0 60/40/0/0/0 60/40/0/0/0
    49/49/2/0/0 49/48/3/0/0 48/48/4/0/0 48/48/4/0/0
    42/51/4/3/0 42/51/5/2/0 41/51/7/1/0 41/51/7/1/0
    35/53/6/5/1 36/53/6/4/1 35/52/10/3/0 35/53/10/2/0
    31/53/7/7/2 31/53/8/6/2 31/52/12/4/1 31/54/12/2/1
    28/52/8/9/3 29/53/9/7/2 28/53/14/4/1 29/53/14/3/1
    28/50/8/10/4 28/52/9/8/3 28/52/14/5/1 30/52/14/3/1`),
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r5 = (v) => Math.round(v / 5) * 5, r1 = (v) => Math.round(v * 10) / 10, sum = (a) => a.reduce((x, y) => x + y, 0);
  const f = (s) => E.fmt(Math.round(s));
  // 표의 한 칸. 레벨 1~3은 앱 규칙(Z3까지)대로 Z4를 Z3에 합쳐요. low = 계획 화면에서 직접 고른 쉬운 훈련(Z1+Z2) %
  const lowOf = (z) => z[0] + z[1];
  function target(sk, key, lv, allowHi, low) {
    const t = REF[sk] && (REF[sk][key] || Object.values(REF[sk])[1]); if (!t) return null;
    const z = t[clamp(lv, 1, 7) - 1].slice(); if (lv <= 3 && !allowHi) { z[2] += z[3] + z[4]; z[3] = z[4] = 0; }
    const L0 = lowOf(z); if (!low || Math.abs(low - L0) < 1) return z;
    const L = Math.max(low, lv <= 3 ? 100 - [0, 5, 8, 10][lv] : 50), h0 = 100 - L0, h = 100 - L; // 레벨 1~3은 직접 골라도 5·8·10%까지
    return z.map((v, i) => (i < 2 ? (v * L) / L0 : h0 > 0 ? (v * h) / h0 : i === 2 ? h : 0));
  }

  // ---- 한 번에 할 수 있는 양 (분) : 레벨 1~10 ----
  const LIM = {
    run: { key: [0, 0, 12, 18, 24, 28, 32, 41, 46, 50, 52], z4: [0, 0, 0, 0, 20, 25, 30, 33, 38, 42, 45], z5: [0, 0, 0, 0, 9, 12, 15, 18, 21, 25, 28], z3: [0, 0, 20, 25, 30, 40, 45, 50, 60, 70, 80], long: 0.42 },
    bike: { key: [0, 0, 20, 30, 30, 35, 40, 45, 50, 55, 60], z4: [0, 0, 0, 0, 24, 30, 32, 36, 40, 45, 48], z5: [0, 0, 0, 0, 9, 12, 15, 18, 20, 22, 24], z3: [0, 0, 20, 30, 40, 45, 50, 55, 60, 60, 60], long: 0.65 },
    swim: { key: [0, 0, 8, 12, 16, 20, 25, 32, 38, 44, 50], z4: [0, 0, 0, 0, 14, 18, 22, 26, 30, 34, 38], z5: [0, 0, 0, 0, 7, 9, 12, 15, 17, 19, 21], z3: [0, 0, 10, 14, 18, 24, 30, 36, 42, 48, 54], long: 0.55 },
  };
  const MIN = { run: [0, 0, 8, 8, 6], bike: [0, 0, 10, 8, 6], swim: [0, 0, 4, 4, 4] }; // 너무 짧은 자극은 넣지 않고 다음 주로 넘겨요
  // 일주일에 그 종목을 며칠 하는지 → 강한 날(Z4·Z5) 수 / 조금 숨찬 날(Z3) 수
  const DAYSN = { run: { k: [0, 1, 1, 1, 1, 2, 2, 2], m: [0, 0, 1, 1, 1, 1, 1, 1] }, bike: { k: [0, 1, 1, 1, 1, 1, 2, 2], m: [0, 0, 1, 1, 1, 1, 2, 2] }, swim: { k: [0, 1, 1, 1, 2, 2, 2, 3], m: [0, 0, 1, 1, 1, 2, 2, 2] } };
  const SKIP = ["Test", "Opener", "Race"];

  const zonesOf = (s) => {
    const z = [0, 0, 0, 0, 0];
    if (s.zwift) { s.zwift.zones.forEach((p, i) => { z[Math.min(4, i)] += (p * s.minutes) / 100; }); return z; }
    const G = window.GRAPH && window.GRAPH.build(s.steps, s.disc, s.lvl); if (!G) return z;
    G.blocks.forEach((b) => { if (!b.rest) z[clamp(Math.ceil(b.lv - 0.5), 1, 5) - 1] += b.m; }); return z;
  };
  const keep = (s, re) => (s.steps || []).filter((t) => re.test(t));
  const RPE = ["", "2–3", "3–4", "5–6", "7–8", "9"];
  const POINT = {
    3: "조금 숨차지만 일정하게. 짧은 문장은 말할 수 있어야 해요.", 4: "힘들지만 버틸 수 있는 세기로. 마지막까지 같은 속도가 목표예요.", 5: "짧고 빠르게. 자세가 무너지면 바로 멈춰요.",
    two: "두 가지를 이어서 하는 날이에요. 메인 1에서 힘을 남겨 두세요.", easy: "대화가 되는 강도. 빨리 가고 싶어도 참는 게 핵심이에요.", rec: "숨이 차지 않게. 몸을 풀어 주는 날이에요.", long: "이번 주 가장 긴 날. 앞은 편하게, 끝부분만 조금 숨차게.",
  };
  const EFF = { 3: "오래 버티는 힘 (대회 페이스 적응)", 4: "젖산 역치 향상 — 빠른 속도를 더 오래", 5: "최대 산소 섭취량·스피드", 0: "심장·모세혈관·미토콘드리아 발달", 1: "혈류를 늘려 회복을 앞당겨요" };
  const dress = (s, o) => { ["alt", "type2", "name1", "tag1", "point1", "rhythm", "used", "recWhy", "hiText"].forEach((k) => delete s[k]); Object.assign(s, o); s.rpe = RPE[s.lvl]; return s; };
  const head = { run: "🏃 달리기 · ", bike: "🚴 자전거 · ", swim: "🏊 수영 · " };
  const titleOf = (s, name) => { const i = s.title.indexOf(head[s.disc]); return (i > 0 ? s.title.slice(0, i) : "") + head[s.disc] + name; };
  const rot = (L, v) => L[((v % L.length) + L.length) % L.length];

  // ================= 🏃 달리기 =================
  function runBlock(z, m, R, v, ev, ph) { // 존 z로 약 m분 → {글, 실제 분, 거리, 쉬는 분}
    if (z === 3) { const sp = (E.zonePace(R, 3)[0] + E.zonePace(R, 3)[1]) / 2, M = R.M, km = Math.max(1, r1((m * 60) / M)); void sp;
      if (m >= 24 && v % 3 === 1) { const h = r1(km / 2); return { t: `M 페이스 ${h}km × 2회 (${f(M)}/km), 사이 1km E 조깅`, m: (h * 2 * M) / 60, km: h * 2 + 1, rest: R.E[1] / 60, n: "M 페이스" }; }
      return { t: `M 페이스 ${km}km 지속 (${f(M)}/km)`, m: (km * M) / 60, km, rest: 0, n: "M 페이스" }; }
    if (z === 4) { const P = R.T, all = (m * 60) / P; // km
      const L = all >= 6 ? [2, 1.6, 1, 3] : all >= 3.2 ? [1, 1.6, 0.8] : [1, 0.8, 0.6], u = rot(L, v), n = Math.max(2, Math.round(all / u)), rs = u >= 2 ? 90 : 60;
      return { t: `${u < 1 ? `${u * 1000}m` : `${u}km`} × ${n}회 T 페이스 (${f(P)}/km), 사이 ${rs === 60 ? "1분" : "90초"} 조깅`, m: (n * u * P) / 60, km: n * u + ((n - 1) * rs) / 420, rest: ((n - 1) * rs) / 60, n: "역치" }; }
    const fast = ph === "r2" ? true : ph === "r3" ? false : ph === "r1" || ev === "5K" || ev === "sprint" ? v % 2 === 1 : v % 3 === 2; // 2단계는 스피드(R), 3단계는 인터벌(I), 나머지는 섞어서 (짧은 거리일수록 R을 자주)
    if (fast) { const P = R.R, u = rot([0.4, 0.2, 0.3], v), n = clamp(Math.round((Math.min(m, 14) * 60) / P / u), 4, 24); return { t: `${u * 1000}m × ${n}회 R 페이스 (${f(P)}/km), 사이 같은 거리 천천히 조깅`, m: (n * u * P) / 60, km: (2 * n - 1) * u, rest: ((n - 1) * u * R.E[1] * 1.12) / 60, n: "스피드" }; }
    const P = R.I, u = rot(m >= 12 ? [1, 0.8, 1.2] : [0.6, 0.8, 0.4], v), n = clamp(Math.round((m * 60) / P / u), 3, 12);
    return { t: `${u * 1000}m × ${n}회 I 페이스 (${f(P)}/km), 사이 2분 조깅`, m: (n * u * P) / 60, km: n * u + ((n - 1) * 120) / 420, rest: (n - 1) * 2, n: "인터벌" };
  }
  const WU = "워밍업: 10분";
  function writeRun(s, R, z, v, ev, kind, ph) { // z = {3:분, 4:분, 5:분}, kind = key | long | easy | rec
    const e = (R.E[0] + R.E[1]) / 2, M = s.minutes, str = keep(s, /^보강:/), D = +((/([\d.]+)km/.exec(s.dist || "") || [0, 0])[1]) || r1((M * 60) / e); // 그날 거리는 그대로 (주간 거리도 그대로)
    const w0 = r1(600 / (e * 1.25)), walk = D < w0 + 0.7, wkm = walk ? 0 : w0, wu = walk ? "워밍업: 걷기 10분 — 천천히 시작해 점점 빠르게" : `${WU} (약 ${wkm}km) — 걷기로 시작해 아주 천천히 조깅`; // 아주 짧은 날은 걷기로 몸을 풀어요
    if (kind === "easy" || kind === "rec") {
      const dr = kind === "easy" ? keep(s, /^드릴:/) : [], dm = dr.reduce((a, t) => a + +((/(\d+)분/.exec(t) || [0, 0])[1]), 0), pc = kind === "rec" ? e * 1.12 : e, km = Math.max(0.5, r1(D - wkm)), ms = Math.max(5, Math.round((km * pc) / 60));
      return dress(s, { type: kind === "rec" ? "Rec" : "E", lvl: kind === "rec" ? 1 : 2, tag: kind === "rec" ? "회복" : "E", name: kind === "rec" ? "회복 조깅" : "이지 런", title: titleOf(s, kind === "rec" ? "회복 조깅" : "이지 런"), point: POINT[kind], effect: EFF[kind === "rec" ? 1 : 0], hiMin: 0, hiFrac: 0, minutes: 10 + dm + ms,
        steps: [wu, ...dr, kind === "rec" ? `메인: ${ms}분 (약 ${km}km) 아주 천천히` : `메인: E 페이스 ${ms}분 (약 ${km}km)`, ...str], km: r1(wkm + km), dist: `달리기 ${r1(wkm + km)}km` });
    }
    const B = [5, 4, 3].filter((k) => z[k] > 0).map((k) => [k, runBlock(k, z[k], R, v + k, ev, ph)]);
    if (kind === "long") {
      const b = B[0][1], cd = 5, ck = (cd * 60) / (e * 1.12), tiny = D - wkm - b.km - ck < 600 / e, wk = tiny ? 0 : wkm, main = Math.max(10, Math.round(((D - wk - b.km - ck) * e) / 60)), km = r1(wk + (main * 60) / e + b.km + ck), nm = "롱런 + M 페이스";
      return dress(s, { type: "Long", lvl: 3, tag: "롱 M", name: nm, title: titleOf(s, nm), point: POINT.long, effect: EFF[3], minutes: Math.round(10 + main + b.m + b.rest + cd), hiMin: Math.round(b.m), steps: [tiny ? "워밍업: 걷기 10분 — 천천히 시작해 점점 빠르게" : wu, `이지: E 페이스 ${main}분 (약 ${r1((main * 60) / e)}km)`, `메인: ${b.t}`, `쿨다운: ${cd}분 천천히`, ...str], km, dist: `달리기 ${km}km` });
    }
    B.sort((a, b) => b[1].m - a[1].m); // 양이 많은 것부터
    const hard = sum(B.map((b) => b[1].m + b[1].rest)) + (B.length > 1 ? 3 : 0), top = Math.max(...B.map((b) => b[0]));
    const dr0 = keep(s, /^드릴:/), dm0 = dr0.length ? 8 : 0, ezMin = ((D - sum(B.map((b) => b[1].km)) - (B.length > 1 ? 0.4 : 0)) * e * 1.08) / 60, dr = ezMin >= 20 ? dr0 : [], dm = dr.length ? dm0 : 0; // ezMin = 강한 구간을 뺀 나머지 거리에 걸리는 시간
    let left = Math.round(ezMin - 10 - 5), wm = 10, cd = 5; if (left > 5) { const a = Math.min(5, left); wm += a; left -= a; } if (left > 5) { const a = Math.min(5, left); cd += a; left -= a; } if (left < 8) { cd += Math.max(0, left); left = 0; }
    const km = r1((wm * 60) / (e * 1.2) + (cd * 60) / (e * 1.12) + (left * 60) / e + sum(B.map((b) => b[1].km)) + (B.length > 1 ? 0.4 : 0)), nm = B.length > 1 ? `${B[0][1].n} + ${B[1][1].n}` : { 역치: "역치 인터벌", 인터벌: "VO2max 인터벌", 스피드: "스피드 반복", "M 페이스": "M 페이스 지속주" }[B[0][1].n];
    const ty = (b) => ({ 역치: "T_cruise", 인터벌: "I", 스피드: "R", "M 페이스": "M_mid" }[b[1].n]), tg = (b) => ({ 역치: "T", 인터벌: "I", 스피드: "R", "M 페이스": "M" }[b[1].n]);
    return dress(s, { type: ty(B[0]), lvl: top, tag: B.map(tg).join("+"), name: nm, title: titleOf(s, nm), point: B.length > 1 ? POINT.two : POINT[top], effect: EFF[top], minutes: Math.round(wm + cd + dm + left + hard), hiMin: Math.round(sum(B.map((b) => b[1].m))), km, dist: `달리기 ${km}km`,
      steps: [`워밍업: ${wm}분 천천히`, ...dr, ...(B.length > 1 ? [`메인 1: ${B[0][1].t}`, "회복: 3분 아주 천천히 조깅", `메인 2: ${B[1][1].t}`, ...B.slice(2).flatMap((b) => ["회복: 3분 아주 천천히 조깅", `메인 3: ${b[1].t}`])] : [`메인: ${B[0][1].t}`]), ...(left ? [`이지: ${left}분 편하게 (Z2)`] : []), `쿨다운: ${cd}분 천천히`, ...str] });
  }

  // ================= 🚴 자전거 =================
  function writeBike(s, ftp, z, v, kind) {
    const B = window.BIKELIB, M = clamp(s.minutes, 30, 90), segs = [{ w: 1, m: 10 }]; let cd = M >= 60 ? 8 : 5;
    const push = (k, m) => {
      if (k === 3) { const u = m >= 24 ? rot([12, 15, 10], v) : m >= 14 ? rot([8, 7], v) : m, n = Math.max(1, Math.round(m / u)); segs.push(n > 1 ? { r: n, on: [u, rot([84, 86, 82], v)], off: [3, 60] } : { m: Math.round(m), p: 84 }); }
      else if (k === 4) { const u = m >= 20 ? rot([8, 10, 6], v) : m >= 12 ? rot([6, 5], v) : 4, n = Math.max(2, Math.round(m / u)); segs.push({ r: n, on: [u, rot([97, 98, 100], v)], off: [u >= 8 ? 4 : 3, 55] }); }
      else { const u = m >= 9 ? rot([3, 2], v) : rot([2, 1.5], v), n = Math.max(3, Math.round(m / u)); segs.push({ r: n, on: [u, u >= 3 ? 113 : 117], off: [u, 55] }); }
    };
    let f0;
    if (kind === "rec") { segs.push({ m: M - 10 - cd, p: 52 }); f0 = "recovery"; }
    else if (kind === "easy") { segs.push({ m: M - 10 - cd, p: 68 }); f0 = "endurance"; }
    else {
      const ks = [5, 4, 3].filter((k) => z[k] > 0).sort((a, b) => (kind === "long" ? 0 : (b === 4) - (a === 4)) || b - a);
      for (;;) { ks.forEach((k, i) => { if (i) segs.push({ m: 4, p: 55 }); push(k, z[k]); }); if (ks.length > 1 && B.total(segs) + cd > M * 1.12 + 2) { segs.length = 1; ks.pop(); } else break; }
      { const g = segs.find((x) => x.r); while (g && g.r > 2 && B.total(segs) + cd > M * 1.12 + 2) g.r--; }
      const left = Math.round(M - cd - B.total(segs)); if (left >= 5) { if (kind === "long") segs.splice(1, 0, { m: left, p: 68 }); else segs.push({ m: left, p: 68 }); } else if (left > 0) cd += left;
      f0 = { 3: "tempo", 4: "threshold", 5: "vo2" }[ks[0]]; if (ks.length > 1) f0 += "+" + { 3: "tempo", 4: "threshold", 5: "vo2" }[ks[1]];
    }
    segs.push({ cd: 1, m: cd, p: 50 });
    const [a, b] = f0.split("+"), KO = { tempo: "템포", threshold: "역치", vo2: "인터벌" }, wm = Math.round(B.total(segs)), z6 = B.zones(segs), nm = b ? `${KO[a]} + ${KO[b]}` : B.koName({ n: "", f: a }, segs), hi = (z6[3] + z6[4] + z6[5]) / 100, lvl = { recovery: 1, endurance: 2, tempo: 3, threshold: 4, vo2: 5 }[a];
    const it = [1, 2, 2.5, 4, 4.5][lvl - 1];
    return dress(s, { type: { 1: "Rec", 2: "Z2", 3: "Tempo", 4: "Thr", 5: "VO2" }[lvl], lvl: Math.max(lvl, b === "vo2" ? 5 : 0), name: nm, title: titleOf(s, nm), tag: { recovery: "회복", endurance: "지구력", tempo: "템포", threshold: "역치", vo2: "VO2max" }[a], minutes: wm, range: [wm, wm], hiFrac: hi, hiMin: Math.round(wm * hi), hiText: null, dist: null, point: b ? POINT.two : lvl >= 3 ? POINT[lvl] : POINT[lvl === 1 ? "rec" : "easy"], effect: EFF[lvl >= 3 ? lvl : lvl === 1 ? 1 : 0],
      zwift: { zones: z6, segs, ftp, intensity: it, sp: B.sp(segs), min: wm, focus: a }, steps: [...B.stepsText(segs, ftp), `요약: ${wm}분 · 운동 강도 ${it}/5 · ${B.sp(segs)} SP${ftp ? ` · FTP ${ftp}W 기준` : ""} — 이 운동 그대로 라이딩`, ...keep(s, /^보강:/)] });
  }

  // ================= 🏊 수영 =================
  const iv = (d, sec, rest) => { const t = Math.ceil(((d / 100) * sec + rest) / 5) * 5; return `@${Math.floor(t / 60)}'${String(t % 60).padStart(2, "0")}"`; };
  function writeSwim(s, css, z, v, kind) {
    const D = +((/합계:\s*([\d,]+)m/.exec((s.steps || []).join("\n")) || [0, "0"])[1].replace(/,/g, "")) || +((/([\d,]+)m/.exec(s.dist || "") || [0, "0"])[1].replace(/,/g, "")); if (!D) return s;
    const sec = [0, css + 18, css + 8, css + 3, css, css - 5], wu = D >= 3000 ? 600 : D >= 1500 ? 400 : D >= 800 ? 200 : 100, cd = D >= 3000 ? 300 : D >= 1500 ? 200 : 100;
    const drill = D >= 1200 ? keep(s, /^드릴:/)[0] : null, dm = drill ? +((/총 ([\d,]+)m/.exec(drill) || [0, "0"])[1].replace(/,/g, "")) : 0;
    let room = D - wu - cd - dm; const main = [], ks = [5, 4, 3].filter((k) => z[k] > 0).sort((a, b) => z[b] - z[a]); let hi = 0;
    ks.forEach((k) => {
      const want = Math.min(room, (z[k] * 60 * 100) / sec[k]), L = k === 5 ? (want >= 400 ? [50, 100, 50, 25] : [50, 25]) : k === 4 ? (want >= 1200 ? [100, 200, 150] : want >= 500 ? [100, 50] : [50]) : want >= 1200 ? [200, 400, 300] : want >= 400 ? [200, 100] : [100, 50], u = rot(L, v); let n = Math.max(2, Math.min(40, Math.round(want / u))); if (u === 25 && n % 2) n++;
      if (n * u > room) n = Math.floor(room / u); if (n < 1) return; room -= n * u; hi += n * u;
      main.push([k, `○${u}m × ${n} ${iv(u, sec[k], k === 5 ? (u >= 100 ? 40 : 25) : k === 4 ? (u >= 200 ? 20 : 15) : 15)} (z${k})`]);
    });
    room = Math.round(room / 50) * 50; const ez = []; if (room >= 400) { const u = room >= 1600 ? rot([400, 300, 200], v) : 200, n = Math.floor(room / u); ez.push(`이지: ○${u}m × ${n} ${iv(u, sec[2], 15)} (z2)`); room -= n * u; } if (room > 0) ez.push(`이지: 편하게 ${room}m (z2)`);
    const all = wu + cd + dm + hi + (D - wu - cd - dm - hi > 0 ? Math.round((D - wu - cd - dm - hi) / 50) * 50 : 0), top = ks.length ? ks[0] : 2, KO = { 3: "템포", 4: "CSS 역치", 5: "스피드" };
    const nm = kind === "long" ? "장거리 수영 + 템포" : main.length > 1 ? `${KO[main[0][0]]} + ${KO[main[1][0]]}` : { 3: "템포 세트", 4: "CSS 역치 세트", 5: "스피드 세트" }[top] || "지구력 수영";
    return dress(s, { type: { 3: "EN", 4: "CSS", 5: "VO2" }[top] || "EN", lvl: Math.max(...(ks.length ? ks : [2])), name: nm, title: titleOf(s, nm), tag: { 3: "템포", 4: "CSS", 5: "VO2" }[top] || "EN", point: main.length > 1 ? POINT.two : POINT[top] || POINT.easy, effect: EFF[top] || EFF[0], hiFrac: hi / all, hiMin: Math.round(sum(ks.map((k) => z[k]))), dist: `수영 ${all}m`,
      steps: [`워밍업: ${wu}m (자유형 위주로 편하게)`, ...(drill ? [drill] : []), ...(kind === "long" ? ez : []), ...(main.length > 1 ? main.map((x, i) => `${i + 1}. 메인: ${x[1]}`) : main.map((x) => `메인: ${x[1]}`)), ...(kind === "long" ? [] : ez), `쿨다운: ${cd}m (편하게)`, `합계: ${all.toLocaleString()}m · 🧰 장비: 없음`, ...keep(s, /^보강:/)] });
  }

  // 새로 쓴 훈련의 '강도 목표' 줄·부하(TSS)·힘든 정도를 그 훈련에 맞게
  const AIM = { M: ["M", 3], T: ["T", 4], I: ["I", 5], R: ["R", 5] };
  function finish(s, cx) {
    const T = (l, k) => E.targetsOf(s.disc, l, cx, k), z = zonesOf(s), all = sum(z) || 1;
    if (s.disc === "run") { const ks = s.type === "Long" ? ["M"] : s.tag.split("+").filter((k) => AIM[k]); s.targets = ks.length ? ks.flatMap((k) => T(AIM[k][1], AIM[k][0])) : s.lvl === 1 ? T(1, "Rec") : T(2, "E"); if (s.type === "Long") s.targets.push(T(2, "E")[0]); s.range = [s.minutes, s.minutes]; }
    else { const L = [5, 4, 3].filter((k) => z[k - 1] >= 1); s.targets = (L.length ? L : [Math.min(2, s.lvl)]).flatMap((k) => T(k)); }
    s.hiFrac = sum(z.slice(2)) / all; s.hiMin = Math.round(sum(z.slice(2))); s.tss = E.tssOf(s.minutes, s.lvl, s.hiFrac);
    if (s.disc === "run" && cx.env && cx.env.run === "indoor") { s.steps = s.steps.flatMap((t) => (/^드릴:|^보강:/.test(t) ? [t] : E.treadmill([t]))); s.treadmill = true; }
    return s;
  }

  // ================= 한 주에 나눠 담기 =================
  const subsets = (a, max) => { const out = [[]]; a.forEach((x) => { out.slice().forEach((q) => { if (q.length < max) out.push([...q, x]); }); }); return out; };
  function share(disc, lv, K, M, want, base, act, L, one) { // 고른 날들에 존별 분을 나눠요 → {날: {3,4,5}}
    const got = {}, w = { 3: want[2], 4: want[3], 5: want[4] }, mn = MIN[disc], big = lv >= 7 && !one;
    const capK = (d) => Math.min(L.key[lv], act[d] * (disc === "swim" ? 0.5 : 0.55)), put = (d, z, v) => { got[d] = got[d] || { 3: 0, 4: 0, 5: 0 }; got[d][z] += v; w[z] -= v; };
    const free = (d) => capK(d) - (got[d] ? got[d][3] + got[d][4] + got[d][5] : 0), ks = K.slice().sort((a, b) => act[b] - act[a]);
    ks.forEach((d, i) => { // 첫 번째 종류
      const need = (z) => (w[z] >= mn[z - 1] && L["z" + z][lv] > 0 ? w[z] / Math.max(1, base[z - 1]) : 0), other = [4, 5].sort((a, b) => need(b) - need(a) || a - b).filter((z) => need(z) > 0 && !Object.values(got).some((g) => g[z] > 0 && ks.length > 1 && need(9 - z) > 0));
      const z = other[0] || (need(3) > 0 ? 3 : 0); if (!z) return; void i; put(d, z, Math.min(w[z], L["z" + z][lv], capK(d)));
    });
    const mt = M.slice().sort((a, b) => act[b] - act[a]);
    mt.forEach((d, i) => { const v = Math.min(w[3] / (mt.length - i), L.z3[lv], act[d] * L.long); if (v >= mn[2]) put(d, 3, v); }); // Z3는 롱런·지속주에
    if (big) ks.forEach((d) => { if (!got[d]) return; const has = [3, 4, 5].filter((z) => got[d][z] > 0); if (has.length > 1) return; const z = [5, 4, 3].filter((k) => !has.includes(k) && w[k] >= mn[k - 1]).sort((a, b) => w[b] / Math.max(1, base[b - 1]) - w[a] / Math.max(1, base[a - 1]))[0]; if (!z) return; const v = Math.min(w[z], L["z" + z][lv], free(d)); if (v >= mn[z - 1]) put(d, z, v); }); // 레벨 7~10: 같은 날 두 번째 종류
    ks.forEach((d) => { if (!got[d]) return; [4, 5, 3].forEach((z) => { if (got[d][z] > 0 && w[z] > 0) { const v = Math.min(w[z], L["z" + z][lv] - got[d][z], free(d)); if (v > 0) put(d, z, v); } }); });
    return { got, left: Math.max(0, w[3]) + 1.5 * Math.max(0, w[4]) + 1.5 * Math.max(0, w[5]) };
  }

  function applyWeek(K0, plan, p, carry) {
    const sk = plan.ctx.goal.sk, key = plan.ctx.goal.key, easyWk = K0.recovery || K0.comeback || ["taper", "race", "trans", "peak"].includes(K0.key) || (K0.races || []).length || Object.keys(K0.raceDays || {}).length;
    if (easyWk) return stats(K0, null);
    const K = Object.assign({}, K0, { sessions: K0.sessions.map((s) => Object.assign({}, s, { steps: (s.steps || []).slice() })) }), all = K.sessions, days = [...new Set(all.map((s) => s.day))].sort((a, b) => a - b), first = days[0];
    const per = (d) => { const L = plan.level; return !L ? 5 : perOf(L, d); }, dO = p.dayOpts || {};
    const cx = K0.ctxW || plan.ctx, aim = []; // aim: [종목 분, 표 비율] — 화면의 '목표' 막대
    const isHard = (s) => s.lvl >= 3 && !SKIP.includes(s.type), others = (d) => all.filter((s) => s.disc !== d && isHard(s)).map((s) => s.day);
    E.discsOf(p.sport).forEach((disc) => {
      const S = all.filter((s) => s.disc === disc && !SKIP.includes(s.type)); if (!S.length) return;
      const lv = per(disc), pct = target(sk, key, lv, p.allowHi, +p.mixLow || 0); if (!pct) return;
      const A = S.map((s) => sum(zonesOf(s))), tot = sum(A), base = pct.map((v) => (tot * v) / 100), C = (carry[disc] = carry[disc] || [0, 0, 0, 0, 0]);
      const want = base.map((v, i) => Math.max(0, v + C[i])), act = {}; S.forEach((s, i) => { act[i] = A[i]; }); aim.push([tot, pct]);
      const longI = S.findIndex((s) => s.type === "Long") >= 0 ? S.findIndex((s) => s.type === "Long") : A.indexOf(Math.max(...A)), n = Math.min(7, S.length);
      const run = disc === "run", tri = sk === "tri", wasHard = S.map(isHard);
      // 후보: 첫 훈련일(주 3일 이상)·'가볍게' 요일은 빼요
      const ok = S.map((s, i) => i).filter((i) => !(S[i].day === first && days.length > 2) && (dO[S[i].day] || {}).pref !== "easy" && !(S[i].s));
      const kn = lv <= 3 ? Math.min(1, DAYSN[disc].k[n]) : DAYSN[disc].k[n], mn = lv <= 3 ? (n >= 6 ? 1 : 0) : DAYSN[disc].m[n];
      const gap = (a, b) => Math.abs(S[a].day - S[b].day), oth = tri ? others(disc) : [];
      const lim = disc === "swim" && key === "sprint" && sk === "swim" ? { ...LIM.swim, z5: LIM.swim.z5.map((x) => x * 1.5), key: LIM.swim.key.map((x) => x * 1.1) } : LIM[disc]; // 50~100m 목표는 빠른 구간을 더 (그래도 하루 한도 안에서)
      const up = p.mixLow ? clamp((100 - lowOf(pct)) / Math.max(1, 100 - lowOf(target(sk, key, lv, p.allowHi))), 1, 1.35) : 1; // 계획 화면에서 추천보다 세게 고르면 하루 한도도 조금 늘려요
      const lm = up > 1 ? Object.fromEntries(Object.entries(lim).map(([k, x]) => [k, Array.isArray(x) ? x.map((q) => q * up) : Math.min(0.7, x * up)])) : lim;
      let best = null;
      if (base[2] + base[3] + base[4] > 0) subsets(ok.filter((i) => i !== longI || n <= 1), kn).forEach((Ks) => {
        if (Ks.some((a) => Ks.some((b) => a !== b && gap(a, b) < 2))) return;
        subsets(ok.filter((i) => !Ks.includes(i)), mn).forEach((Ms) => {
          if (Ms.some((a) => Ms.some((b) => a !== b && gap(a, b) < 2) || Ks.some((b) => gap(a, b) < 2))) return; // 강한 날과 숨찬 날도 이틀 연속으로 붙이지 않아요
          if (run && Ms.some((a) => a !== longI)) return;
          const r = share(disc, lv, Ks, Ms, want, base, act, lm, K.i === 0), used = Object.keys(r.got).length;
          const cost = r.left + used * 0.6 + Ks.filter((i) => !wasHard[i]).length * 0.8 + Ms.filter((i) => i !== longI).length * (run ? 3 : 0.5) + Ks.filter((i) => gap(i, longI) < 2).length * 0.5 + (tri ? [...Ks].filter((i) => oth.some((d) => Math.abs(d - S[i].day) < 1)).length * 4 : 0);
          if (!best || cost < best.cost - 1e-9) best = { cost, got: r.got, Ms };
        });
      });
      const got = best ? best.got : {}, v = (K.aw || K.i) + (disc === "bike" ? 1 : 0), R = cx.run || E.runFrom(38, ""), ftp = (S.find((s) => s.zwift) || { zwift: {} }).zwift.ftp || null, css = cx.swim ? cx.swim.css : 125;
      const write = (s, z, kind) => { if (disc === "bike" && !window.BIKELIB) return s; const t0 = s.steps; if (disc === "run") writeRun(s, R, z, v + s.day, key, kind, K.key); else if (disc === "bike") writeBike(s, ftp, z, v + s.day, kind); else writeSwim(s, css, z, v + s.day, kind); if (disc === "run" && !cx.run) s.steps = s.steps.map((t) => t.replace(/ \(\d+:\d\d\/km\)/g, "")); return s.steps === t0 ? s : finish(s, cx); }; // 달리기 기록이 없으면 페이스 숫자는 적지 않아요
      const plain = (s) => { if (pct[4] > 0) return; s.steps = s.steps.map((t) => t.replace(/^마무리 스프린트: ([^—]*)— [^,]*, /, "마무리 리듬: $1— 빠르지만 편안하게 (Z3), ").replace(/ \+ 스트라이드 \d+초 × \d+(?: \([^)]*\))?/, "").replace(/^마무리:[^가]*(스트라이드|스프린트).*/, "쿨다운: 5분 천천히 걷기")).filter((t) => !/^(마무리|끝나고|마지막에)[^가]*(스트라이드|스프린트)/.test(t)); if (/ \+ (스트라이드|언덕 스프린트)/.test(s.name)) { const n = s.name.replace(/ \+ .*/, ""); s.title = s.title.replace(s.name, n); s.name = n; } };
      S.forEach((s, i) => { const g = got[i]; if (g) write(s, g, best.Ms.includes(i) && i === longI ? "long" : "key"); else if (run && !wasHard[i]) { if (sum(zonesOf(s).slice(2, 4)) > 1) write(s, {}, "easy"); else plain(s); } else if (wasHard[i] || (disc === "bike" && sum(zonesOf(s).slice(2)) > 1)) { write(s, {}, disc !== "swim" && s.type === "Rec" ? "rec" : "easy"); } });
      // Z1과 Z2의 비율: 회복 날과 편한 날을 바꿔 가며 표에 가깝게 (강한 날 바로 뒤는 회복 먼저)
      const cur = () => S.map(zonesOf).reduce((a, z) => a.map((x, i) => x + z[i]), [0, 0, 0, 0, 0]), ez = S.map((s, i) => i).filter((i) => !got[i] && i !== longI);
      if (disc !== "swim") for (let t = 0; t < 4; t++) {
        const z = cur(), q = sum(z), d1 = z[0] - ((pct[0] * q) / 100 - C[0] * 0) , after = (i) => S.some((s, j) => got[j] && S[i].day - s.day === 1);
        const pool = d1 > 0 ? ez.filter((i) => S[i].type === "Rec").sort((a, b) => after(a) - after(b)) : ez.filter((i) => S[i].type !== "Rec").sort((a, b) => after(b) - after(a)); let done = false;
        for (const i of pool) { const mv = Math.max(0, act[i] - 15); if (mv < Math.abs(d1) * 1.6) { write(S[i], {}, d1 > 0 ? "easy" : "rec"); done = true; break; } } if (!done) break;
      }
      // 못 채운(넘친) 분은 다음 주로 — 최대 2주치
      const z = cur(), q = sum(z); pct.forEach((pc, i) => { const b = (q * pc) / 100; C[i] = clamp(C[i] + b - z[i], -b * 2, Math.max(b * 2, i > 1 && pc > 0 ? MIN[disc][i] * 1.2 : 0)); });
    });
    K.total = sum(all.map((s) => s.minutes || 0)); K.mix = true;
    const w = sum(aim.map((a) => a[0])) || 1; return stats(K, aim.length ? [0, 1, 2, 3, 4].map((i) => sum(aim.map((a) => a[0] * a[1][i])) / w) : null);
  }
  // 한 주의 숫자: 존별 분(zones)·종목별(zonesBy)·목표 비율(zoneTo) + 예전 화면이 쓰는 저강도 % 와 안내 글
  function stats(K0, to) {
    const K = to ? K0 : Object.assign({}, K0), by = {}, z = [0, 0, 0, 0, 0];
    K.sessions.forEach((s) => { if (s.type === "Race") return; const q = zonesOf(s), b = (by[s.disc] = by[s.disc] || [0, 0, 0, 0, 0]); q.forEach((v, i) => { z[i] += v; b[i] += v; }); });
    const t = sum(z);
    Object.assign(K, { zones: z, zonesBy: by, zoneTo: to, byDist: false, levelCap: false, ratio: null, lowPct: t ? Math.round((lowOf(z) / t) * 100) : 100, tss: sum(K.sessions.map((s) => s.tss || 0)) });
    if (to) { K.lowTarget = K.planLow = K.userLow = Math.round(lowOf(to)); }
    const bm = sum(K.sessions.filter((s) => s.zwift).map((s) => s.minutes));
    K.notes = (K.notes || []).filter((x) => !/^⚖️ 강도 비율|^🔥 레벨|^🚀 레벨|^⚠️ 레벨 [4-6]|^⚡ 이번 주 구성|^이번 주 달리기 약 [\d.]+km 기준/.test(x)).map((x) => (bm && /^🎯 이번 주 목표/.test(x) ? x.replace(/자전거 약 [^·(—]+?(?= [·(—]|$)/, `자전거 약 ${E.minLabel(bm)}`) : x));
    return K;
  }

  const build0 = E.buildPlan;
  E.buildPlan = (p) => {
    const plan = build0(p); if (!p || p.zoneMix === "off" || !["polarized", "pyramidal", undefined].includes(p.philosophy) || !window.GRAPH) return plan;
    const w0 = plan.week, C = {}, carry = {};
    plan.week = (i) => { for (let j = 0; j <= i; j++) if (!C[j]) C[j] = applyWeek(w0(j), plan, p, carry); return C[i]; };
    return plan;
  };
  // 종목 레벨 (쉬다 복귀한 사람은 전체 레벨이 내려간 만큼 같이 내려요)
  function perOf(L, d) { return L.per && L.per[d] && L.per[d].lv ? Math.max(1, L.per[d].lv - (L.before ? L.before - L.lv : 0)) : L.lv; }
  // 이 사람의 목표 비율(추천값): 종목이 여럿이면 종목 레벨의 가운데 값
  const recOf = (p, low) => { const L = E.levelOf(p), g = E.goalOf(p); if (!L || !g) return null; const T = E.discsOf(p.sport).map((d) => target(g.sk, g.key, perOf(L, d), p.allowHi, low)).filter(Boolean); return T.length ? [0, 1, 2, 3, 4].map((i) => sum(T.map((z) => z[i])) / T.length) : null; };
  TS.mix = { REF, target, zonesOf, recOf, lowOf };
})();
