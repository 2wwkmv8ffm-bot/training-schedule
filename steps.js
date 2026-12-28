// steps.js — 📋 훈련 순서: 글로 저장된 훈련(구성)을 '위에서 아래로 번호만 따라가면 되는' 모양으로 그려요 (자세히 화면·훈련 계획 화면이 같이 써요)
//  글(엔진·코치가 만든 줄)은 바꾸지 않아요. 한 줄을 이름 · 거리/시간 · 세트 · 출발/휴식 · 강도 · 설명으로 나눠서 자리만 잡아 줘요.
//  못 알아본 글은 버리지 않고 설명 자리에 그대로 보여 줘요. 점검: node tools/engine-check/steps.js 씨앗 사람수 (빠진 글자가 있는지)
(function () {
  const TS = (window.TS = window.TS || {});
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SP = { 수영: "swim", swim: "swim", 러닝: "run", run: "run", 사이클: "bike", bike: "bike", 브릭: "brick", brick: "brick" };
  const DOT = ["#4f93f5", "#22a656", "#cf9206", "#f97316", "#ef4444"]; // 동그라미 색 = 강도 (흰 숫자가 잘 보이게 조금 진하게)
  const CLK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.500 2M9.500 2.500h5"/></svg>';
  const EASY = { swim: "이지 수영", bike: "이지 라이딩", run: "이지 조깅", brick: "이지" };
  // 어려운 동작의 짧은 뜻 · 페이스 글자의 뜻
  const GLOSS = {
    "A스킵": "무릎 번갈아 높이 들며 가볍게", "B스킵": "무릎 들었다 앞으로 차 내리기", "하이니": "제자리서 빨리 뛰며 무릎 올리기", "버트킥": "뒤꿈치로 엉덩이 차기",
    "카리오카": "옆으로 다리 교차하며 가기", "바운딩": "크게 튕기듯 멀리 뛰며 가기", "스트라이드": "짧고 시원하게 가속 (전력 아님)", "스핀업": "페달을 점점 빠르게 돌리기",
  };
  const PACE = { E: "쉬움·대화 가능", M: "마라톤 목표 속도", T: "역치 (20~30분 버틸 강도)", I: "최대산소 (3~5분 전력 느낌)", R: "짧고 빠른 전력" };

  // 괄호·대괄호 '안'의 구분자는 건드리지 않고 '밖'에서만 나눠요
  function split(s, sep) {
    const out = []; let depth = 0, buf = "";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "(" || c === "[") depth++; else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
      if (depth === 0 && s.startsWith(sep, i)) { out.push(buf); buf = ""; i += sep.length - 1; continue; }
      buf += c;
    }
    out.push(buf); return out.map((x) => x.trim()).filter(Boolean);
  }
  const num = (x) => +String(x).replace(/,/g, "");
  const big = (m) => `${Math.round(m).toLocaleString("en-US")}m`;
  const dist = (m, sp) => (sp === "swim" || m < 1000 ? big(m) : `${Math.round(m / 100) / 10}km`);
  const chip = (a, b) => { const lo = Math.min(a, b || a), hi = Math.max(a, b || a); return `<em class="zc no-easy" style="--a:var(--z${Math.min(5, lo)});--b:var(--z${Math.min(5, hi)})">Z${lo}${hi !== lo ? `~Z${hi}` : ""}</em>`; };
  // 글 속의 (z4) · Z2~Z3 는 강도 칩으로, 속도(3:55/km)·힘(130W)은 굵게
  const ZR = /\(\s*[zZ]([1-6])(?:\s*[~–-]\s*[zZ]?([1-6]))?\s*(?:\+\s*([^)]*))?\)|\b[zZ]([1-6])(?:\s*[~–-]\s*[zZ]?([1-6]))?(?!\d)/g;
  function rich(t) {
    let out = "", at = 0, m; ZR.lastIndex = 0;
    const plain = (x) => esc(x).replace(/\((\d:\d\d(?:\s?[~–-]\s?\d:\d\d)?\/km)\)/g, "$1").replace(/(\d{1,2}:\d\d(?:\s?[~–-]\s?\d{1,2}:\d\d)?\/km|\d+(?:[~–-]\d+)?W)(?![\w/])/g, "<b>$1</b>");
    while ((m = ZR.exec(t))) {
      const pre = t.slice(at, m.index); at = m.index + m[0].length;
      out += plain(pre) + (pre && !/[\s(·]$/.test(pre) ? " " : "") + chip(+(m[1] || m[4]), +(m[2] || m[5]) || 0) + (m[3] ? ` (${esc(m[3])})` : "");
      if (t[at] && /[^\s),.·]/.test(t[at])) out += " ";
    }
    return out + plain(t.slice(at));
  }
  // 떼어내고 남은 글 다듬기: 남은 쉼표·괄호만 정리해요
  const tidy = (s) => {
    let t = String(s).replace(/\(\s*[,·]?\s*\)/g, "").replace(/\(\s*,\s*/g, "(").replace(/,\s*\)/g, ")").replace(/\s+([,:)])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,·:+—]+|[\s,·:+—]+$/g, "").trim();
    if (/^\([^()]*(?:\([^()]*\)[^()]*)*\)$/.test(t) && !/^\([zZ]\d/.test(t)) t = t.slice(1, -1).trim();
    return t;
  };

  // ---------- 이름과 내용 나누기 ----------
  function naming(t) {
    let m = /^(\d+)\.\s*메인\s*[:：]\s*(.+)$/.exec(t); if (m) return ["메인 " + m[1], m[2]];
    m = /^([^:：]{1,14})[:：]\s*(.+)$/.exec(t);
    if (m && (!/\d/.test(m[1]) || /^(자전거|달리기|수영|메인)/.test(m[1]))) return [m[1].trim(), m[2]];
    m = /^(자전거|달리기|수영)\s+(.+)$/.exec(t); if (m) return [m[1], m[2]];
    if (/^바로 T2 전환/.test(t)) return ["전환 (T2)", t.replace(/^바로 T2 전환\s*—?\s*/, "바로 · ")];
    if (/^\S+ 레이스$/.test(t)) return ["대회", t];
    if (/÷|m당 CSS/.test(t)) return ["참고", t];
    if (/최대 노력|최대로|전력으로/.test(t)) return ["측정", t];
    if (/^(끝까지|끝나고|남은|마지막|오르내림|야외라면|언덕은|중간에|보급)/.test(t)) return ["", t];
    m = /^(워밍업|쿨다운)\s+(.+)$/.exec(t) || /^(.+?)\s+(워밍업|쿨다운)$/.exec(t); if (m) return /^(워밍업|쿨다운)$/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    if (/천천히\s*회복/.test(t)) return ["회복", t];
    return ["메인", t];
  }
  // '메인'만 봐선 뭘 하는지 몰라서 글을 보고 종류를 붙여요 (수영은 세트가 그대로 보이니 안 붙여요)
  function kind(b, sp) {
    if (sp === "swim") return "";
    if (/언덕|오르막/.test(b)) return "언덕";
    if (/빠르게[^]*\/[^]*조깅|파틀렉/.test(b)) return "파틀렉";
    if (/점점 빠르게|빌드/.test(b)) return "점점 빠르게";
    if (/지속주/.test(b)) return "지속주";
    if (/스윗스팟/.test(b)) return "스윗스팟";
    if (/큰 기어/.test(b)) return "근력";
    if (/I 페이스/.test(b)) return "인터벌";
    if (/R 페이스/.test(b)) return "반복";
    if (/T 페이스|T \+|템포|역치/.test(b)) return "템포";
    return "";
  }

  // ---------- 강도: 심박 · 힘든 정도 · 속도 ----------
  function band(body, lvl) { // 글에서 강도 찾기: 존 표시 → 속도 이름 → 훈련 전체 강도 → 글의 느낌
    const re = /z\s*([1-5])(?:\s*[~–-]\s*z?\s*([1-5]))?/gi; let m, best = null;
    while ((m = re.exec(body))) { const lo = Math.min(+m[1], +(m[2] || m[1])), hi = Math.max(+m[1], +(m[2] || m[1])); best = best ? { lo: Math.min(lo, best.lo), hi: Math.max(hi, best.hi) } : { lo, hi }; }
    if (best) return best;
    const pz = [...String(body).matchAll(/(?:^|[^A-Za-z])([EMTIR]) 페이스/g)].map((x) => ({ E: 2, M: 3, T: 4, I: 5, R: 5 })[x[1]]);
    if (pz.length) return { lo: Math.min(...pz), hi: Math.max(...pz) };
    if (lvl >= 1 && lvl <= 5) return { lo: lvl, hi: lvl };
    const z = /VO2|인터벌|전력/.test(body) ? 5 : /템포|역치|크루즈|T \+/.test(body) ? 4 : /지속주|점점 빠르게|레이스 페이스/.test(body) ? 3 : 2;
    return { lo: z, hi: z };
  }
  function feel(lo, hi, body, sp) { // { hr: "156~176", unit: "bpm", rpe: "7~8", aim: "1:30~1:26/100m" }
    const Z = window.ZONE, L = Z && Z.list; if (!L) return null;
    if (sp === "brick") sp = /달리기|페이스/.test(body) ? "run" : "bike";
    const own = sp === "run" && Z.hrOf ? Z.hrOf(body, lo, hi) : null, a = L[lo - 1], b = L[hi - 1], M = Z.maxHr && Z.maxHr();
    const p = own ? [own[0], own[1]] : [a.pct[0], b.pct[1]], v = (x) => (M && M.v ? Math.round((M.v * x) / 100) : x);
    const aim = Z.target && !/언덕|오르막|\d\s*W\b/.test(body) ? Z.target(sp, lo, hi, body) : ""; // 와트가 적힌 훈련·언덕은 따로 안 적어요
    return { hr: `${v(p[0])}~${v(p[1])}`, unit: M && M.v ? "bpm" : "%", rpe: own ? own[2] : `${a.rpe.split(/[–-]/)[0]}~${b.rpe.split(/[–-]/).pop()}`, aim };
  }
  const paceTxt = (v) => (/\/100m$/.test(v) ? `100m당 <b>${esc(v.replace("/100m", ""))}</b>` : `<b>${esc(v)}</b>`);

  // ---------- [홀=… · 짝=…] · [앞 4개 (z2) → 마지막 1개 (z4)] 를 줄로 ----------
  const PURE = /^\(?\s*[zZ]([1-5])(?:\s*[~–-]\s*[zZ]?([1-5]))?\s*\)?$/;
  function rowsOf(s) {
    s = s.trim(); let pre = "", R = null;
    if (/^홀=/.test(s)) R = s.split(/\s*[,·]\s*(?=짝=)/).map((x) => [x[0] === "홀" ? "홀수" : "짝수", x.slice(2)]);
    else if (/^1=/.test(s)) R = s.split(/\s*,\s*(?=\d+=)/).map((x) => { const m = /^(\d+)=(.*)$/.exec(x); return [`${m[1]}번째`, m[2]]; });
    else if (/^앞 절반 .+ → 뒤 절반 /.test(s)) R = s.split(" → ").map((x) => [x.slice(0, 4), x.slice(5)]);
    else if (/^앞 \d+개는 .+, 뒤 \d+개는 /.test(s)) R = s.split(/,\s*(?=뒤 )/).map((x) => { const m = /^(\S+ \d+개)는 (.*)$/.exec(x); return [m[1], m[2]]; });
    else {
      const c = /^([^()]+):\s+(.+)$/.exec(s); if (c) { pre = c[1]; s = c[2]; }
      const P = split(s, " → ").length > 1 ? split(s, " → ") : split(s, ", "), M = P.map((x) => /^(.+?)\s*(\([zZ][^)]*\))(\s*일정하게)?$/.exec(x));
      if (M.every(Boolean)) R = M.map((m, i) => [M.length === 2 && /^세트마다 \d+개$/.test(M[0][1]) ? (i ? `뒤 ${m[1]}` : m[1].replace("세트마다 ", "세트마다 앞 ")) : m[1], m[2] + (m[3] || "")]);
    }
    return R ? { pre, rows: R.map(([k, v]) => { const m = PURE.exec(v); return { k, v, z: m ? [+m[1], +(m[2] || m[1])] : null }; }) } : null;
  }

  // ---------- 한 줄 읽기 ----------
  const QTY = /(^|[\s(])(약\s)?((?:\d+~)?\d[\d,]*(?:\.\d+)?\s?(?:km|m|분(?:\s\d+초)?|초))(?=$|[\s,:)·](?!중\s))/;
  function read(raw, sp, lvl) {
    let t = String(raw).replace(/\s*—\s*(📖|💪)[^—]*$/, "").trim();
    const S = { raw, name: "", kind: "", tot: "", ap: "", set: "", go: [], text: [], rows: null, notes: [], drills: null, moves: null, pw: null, hr: null, z: 0, one: false };
    let m = /\s*·?\s*심박 Z([1-5])(?:\s*([\d~–-]+)\s*bpm)?\s*유지\s*$/.exec(t);
    if (m) { S.hr = +m[1]; t = t.slice(0, m.index); }
    const [label, body0] = naming(t); let w = body0; S.label = label; S.body = body0;
    S.name = /^이지/.test(label) ? EASY[sp] || "이지" : /^보강/.test(label) ? "보강 운동" : label;
    if (/^메인/.test(label)) S.kind = kind(body0, sp);

    if (/^드릴/.test(label) && readDrill(S, w)) return S;
    if (/^보강/.test(label) && readMoves(S, w)) return S;
    if (!label || /^(참고|팁|레이스 강도|같이 측정)$/.test(label)) { S.note = true; S.text.push(w); return S; }

    // 어디에 있어도 같은 뜻인 조각 떼어내기: 총거리 · 출발 · 휴식 · 사이
    const pull = (s) => s
      .replace(/\s*\((빠른 구간 )?총\s*([\d,.]+\s?(?:km|m))\)/, (q, a, v) => { S.tot = v; if (a) S.notes.push("총거리는 빠른 구간만"); return ""; })
      .replace(/\s*\(=\s*([\d,]+)m × 1\)/, (q, v) => { S.tot = big(num(v)); return ""; })
      .replace(/\s*\([TI] 합계\s*([\d.]+km)\)/, (q, v) => { S.tot = v; return ""; })
      .replace(/\s*@(\d+'\d{2}")/, (q, v) => { S.go.push(`출발 ${v}`); return ""; })
      .replace(/\s*[,(]\s*세트 사이\s*([^,()]+)\)?/, (q, v) => { S.notes.push(`세트 사이 ${v.trim()}`); return ""; })
      .replace(/[,\s]*\(?휴식\s*([\d~]+초)\)?/, (q, v) => { S.go.push(`휴식 ${v}`); return ""; })
      .replace(/(,\s*|\(\s*)사이\s+(?!회복 합계)([^,()—]+?)\s*(?=[),]|$)/, (q, a, v) => { S.go.push(`사이 ${v}`); return a[0] === "(" ? "(" : ""; });
    { // 자전거에서 이어서 하는 구간들: "2분 @ 120W / 2분 @ 85W · 90rpm / …"
      const a = sp === "bike" && / \/ /.test(w) && !/회\s*×/.test(w) ? split(w, " / ") : [];
      if (a.length > 1 && a.every(wattOf)) { S.loop = a; const n = a.reduce((q, x) => q + secOf(wattOf(x).t), 0); S.tot = `${Math.floor(n / 60)}분${n % 60 ? ` ${n % 60}초` : ""}`; return S; }
    }
    const tails = split(w, " — "); w = tails.shift() || "";
    const more = split(w, " · "); w = pull(more.shift() || "").replace(/^○/, "");

    // 세트마다 몇 개씩: "= 2세트 × 8개 (세트마다 …)"
    w = w.replace(/\s*=\s*(\d+세트 × \d+개)\s*\((세트마다 .+?\))\)/, (q, a, b) => { const r = rowsOf(b); S.notes.unshift(a); if (r) S.rows = r.rows; else S.text.push(b); return ""; });
    // 대괄호
    w = w.replace(/\s*\[([^\]]+)\]/, (q, a) => { const r = rowsOf(a); if (r) { S.rows = r.rows; if (r.pre) S.notes.push(r.pre); } else S.text.push(a); return ""; });
    // 물에서 출발 연습: "Start 100m × 4 Drafting"
    if (/^Start\s/.test(w) && /Drafting/.test(w)) { S.text.push("Start · Drafting"); w = w.replace(/^Start\s+/, "").replace(/\s*Drafting/, ""); }

    // 세트(몇 번 반복) 또는 거리·시간 하나
    if (label === "대회" && w.length < 14) { S.set = w; S.one = true; w = ""; }
    else if ((m = /^(\d+)회\s*×\s*\((.+)\)$/.exec(w))) { S.set = `${m[1]}회 반복`; S.loop = split(m[2], " / "); w = ""; } // 자전거 인터벌
    else if ((m = /^(.+?)\s*\/\s*(.+?)\s*×\s*(\d+)회$/.exec(w))) { S.set = `${m[3]}회 반복`; S.loop = [m[1], m[2]]; const q = /([\d.]+)\s?(km|m)/.exec(m[1]); if (q) S.tot = dist(num(q[1]) * (q[2] === "km" ? 1000 : 1) * +m[3], sp); w = ""; } // 파틀렉
    else if ((m = /(사다리|피라미드)\s+([\d-]+m)(?:\s*×\s*(\d+)세트)?/.exec(w))) { S.set = m[2]; if (m[3]) S.notes.unshift(`${m[3]}세트`); S.kind = m[1]; w = w.replace(m[0], ""); }
    else if (sp === "run" && (m = /\(((?:[\d.]+(?:km|m))(?: \+ [\d.]+(?:km|m))+)\)\s*×\s*(\d+)세트/.exec(w))) { // 달리기 사다리: "(1km + 800m + 600m) × 2세트"
      const a = m[1].split(" + "); S.set = a.join(" → "); if (+m[2] > 1) S.notes.unshift(`${m[2]}세트`);
      S.tot = dist(a.reduce((q, x) => q + parseFloat(x) * (/km$/.test(x) ? 1000 : 1), 0) * +m[2], sp); w = w.replace(m[0], "");
    }
    else if (/^(워밍업|쿨다운)/.test(label) && split(w, "+").length > 1) { const q = /([\d.,]+)\s?(km|m)\b/.exec(w) || /(\d+)(분)/.exec(w); if (q) { const all = sp === "swim" ? [...w.matchAll(/(\d+)m(?:\s*×\s*(\d+))?/g)].reduce((a, x) => a + +x[1] * +(x[2] || 1), 0) : 0; S.tot = all ? big(all) : q[1] + q[2]; } } // 여러 가지를 이어서 할 땐 글 그대로
    else if ((m = /((?:\d+~)?\d[\d,]*(?:\.\d+)?)\s?(km|m|분|초)\s*×\s*(\d+)(?:회)?((?:\s*\+\s*\d+\s?(?:km|m))?)/.exec(w))) {
      const n = num(m[1].replace(/^\d+~/, "")), u = m[2], r = +m[3], add = /(\d+)\s?(km|m)/.exec(m[4]);
      if (r === 1) { S.set = m[1] + u; S.one = true; }
      else {
        S.set = `${m[1]}${u} × ${r}${m[4]}`;
        if (!S.tot && u !== "초") S.tot = u === "분" ? `${n * r}분` : dist((u === "km" ? 1000 * n : n) * r + (add ? num(add[1]) * (add[2] === "km" ? 1000 : 1) : 0), sp);
      }
      w = w.replace(m[0], "");
      w = w.replace(/\s*\(약\s*([^)]+)\)/, (q, v) => { S.ap = `약 ${v}`; return ""; });
    } else if ((m = QTY.exec(w)) && !(split(w, " → ").length > 1 && (w.match(/\d+분/g) || []).length > 1)) {
      S.set = (m[2] || "") + m[3].replace(/(\d)\s(km|m)$/, "$1$2"); S.one = true;
      w = w.slice(0, m.index) + m[1] + w.slice(m.index + m[0].length);
      w = w.replace(/\s*\(약\s*([^)]+)\)/, (q, v) => { S.ap = `약 ${v}`; return ""; });
    }
    if (S.one && sp === "swim") S.set = S.set.replace(/^(\d+)m$/, (q, n) => big(+n));
    // 자전거 힘: "@ 130W (Z4 역치)"
    w = w.replace(/\s*@\s*(\d+W)(?:\s*\(Z([1-6])\s*([^)]*)\))?/, (q, v, z, n) => { S.pw = { w: v, z: +z || 0, n: n || "" }; return ""; });

    // 남은 글
    const legend = tails.findIndex((x) => /^F=.+S=.+B=/.test(x)); // 킥 순서 "F-S-B-F"는 뜻을 풀어서
    if (legend >= 0) {
      const D = {}; tails[legend].split(/,\s*(?=[A-Z]=)/).forEach((x) => { D[x[0]] = x.slice(2); }); tails.splice(legend, 1);
      w = w.replace(/\(?\b([FSB](?:-[FSB])+)\b\)?/, (q, a) => a.split("-").map((k) => `${k} ${D[k]}`).join(" → "));
    }
    w = w.replace(/^점점 빠르게\s*:\s*(앞 절반 .+)$/, (q, a) => { const r = rowsOf(a); if (r) { S.rows = r.rows; return "점점 빠르게"; } return q; });
    w = w.replace(/\((T \+[^()]*?\/km):\s*([\d:]+(?:–[\d:]+)?\/km)(?:\s*—\s*([^()]+))?\)/, (q, a, b, c) => { if (c) S.notes.push(c); return `${a} · ${b}`; }); // "(T +3~6초/km: 4:29–4:32/km)"
    w = w.replace(/^(T 페이스|E 페이스)?\s*—\s*/, "$1 ");
    if (/^전환/.test(label)) { S.text.push(tidy(w), ...more, ...tails); return S; }
    if ((m = PURE.exec(tidy(w))) && !S.pw) S.band = [+m[1], +(m[2] || m[1])]; // 강도만 적혀 있으면 강도 줄에서 한 번만
    else if (tidy(w)) S.text.unshift(tidy(w));
    more.concat(tails).forEach((x) => {
      if ((m = /^총\s*([\d분초\s]+)$/.exec(x))) { S.tot = m[1].trim(); return; }
      if ((m = /^끊지 않고:\s*(.+)$/.exec(x))) { const r = rowsOf(m[1]); if (r) { S.rows = r.rows; S.text.push("끊지 않고"); return; } }
      const r = /^앞 \d+개는 /.test(x) && rowsOf(x); if (r) { S.rows = r.rows; return; }
      let v = tidy(pull(x)); if (!v) return;
      if ((m = /^([zZ][1-5](?:\s*[~–-]\s*[zZ]?[1-5])?) · (.+)$/.exec(v))) { S.notes.push(m[2]); v = m[1]; } // "Z2~Z3 · 오픈워터처럼 …"
      if ((m = PURE.exec(v))) { S.band = [+m[1], +(m[2] || m[1])]; return; } // "Z2~Z3"만 적힌 꼬리
      S.notes.push(v);
    });
    return S;
  }
  function readDrill(S, w) {
    const P = split(w, " — ");
    if (P.length < 2) return false;
    let m = /드릴 (\d+)가지 × (\d+)m(.*?)\(총 ([\d,]+)m\)\s*(?:휴식\s*(\S+))?$/.exec(P[0]);
    if (m) { // 수영 드릴
      const one = +m[2], tot = num(m[4]), extra = /중점 드릴 (\d+)m × (\d+)/.exec(m[3]), f = (P.find((x) => /^이번 주 중점:/.test(x)) || "").replace(/^이번 주 중점:\s*/, "");
      S.set = `${one}m × ${tot / one}`; S.tot = big(tot); if (m[5]) S.go.push(`휴식 ${m[5]}`);
      S.drills = split(P[1], " · ").map((x) => x.replace(/^\d+\)\s*/, "")).map((n) => ({ n, on: n === f, tag: n === f ? "중점" : "" }));
      if (f && !S.drills.some((x) => x.on)) S.notes.push(`이번 주 중점: ${f}`);
      if (extra) S.text.push(`${m[1]}가지 한 번씩 + 중점 드릴 ${extra[2]}번 더`);
      P.slice(2).filter((x) => !/^이번 주 중점:/.test(x)).forEach((x) => S.notes.push(x));
      return true;
    }
    // 달리기 드릴: "러닝 드릴 약 8분 — A스킵 → B스킵 → …, 각 20m × 2 · 사이 걸어서 돌아오기"
    m = /^(.*?)\s*((?:약 )?\d+(?:~\d+)?분)$/.exec(P[0]); if (m) S.tot = m[2];
    let list = P[1]; const way = split(list, " · ").filter((x) => /^사이 /.test(x)); list = split(list, " · ").filter((x) => !/^사이 /.test(x)).join(" · ");
    const ea = /[,\s]*각\s*(\d+m × \d+)\s*$/.exec(list); if (ea) { S.set = `각 ${ea[1]}`; list = list.slice(0, ea.index); }
    S.go.push(...way);
    S.drills = split(list, list.includes(" → ") ? " → " : " · ").map((n) => ({ n, g: "" })); // 동작 뜻은 드릴 가이드에서 (화면 글 줄이기)
    P.slice(2).forEach((x) => S.notes.push(x));
    return true;
  }
  function readMoves(S, w) {
    const P = split(w, " — "); if (P.length < 2) return false;
    const m = /^(.*?)\s*(\d+(?:~\d+)?분)$/.exec(P[0]); S.tot = m ? m[2] : ""; S.text.push(m ? m[1] : P[0]);
    S.moves = split(P[1], " · ").map((x) => {
      const n = /\s+\(([^()]{8,})\)$/.exec(x); if (n) { S.notes.push(n[1]); x = x.slice(0, n.index); } // 마지막 동작 뒤에 붙은 메모
      const q = /^(.+?)\s+((?:각\s*)?\d+(?:~\d+)?(?:개|초|분|m|회).*)$/.exec(x); return q ? [q[1], q[2]] : [x, ""];
    });
    P.slice(2).forEach((x) => S.notes.push(x));
    return true;
  }

  // ---------- 동그라미 색 (그래프와 같은 기준: 가장 오래 하는 강도) ----------
  function zoneOf(S, sp, lvl, ftp) {
    if (/^(보강|전환)/.test(S.label)) return 0;
    if (LAZY.test(S.body)) return 1;
    if (S.label === "대회") return lvl || 5;
    if (S.pw) return Math.min(5, S.pw.z || (ftp && window.BIKELIB ? BIKELIB.zoneOf((parseInt(S.pw.w, 10) / ftp) * 100) : 1));
    if (S.loop && ftp && window.BIKELIB && /@/.test(S.raw)) return Math.min(5, Math.max(...S.loop.map((x) => BIKELIB.zoneOf(((wattOf(x) || { v: 0 }).v / ftp) * 100))));
    let G = null; try { G = window.GRAPH && GRAPH.build([S.raw], sp, lvl); } catch (e) { /* 그래프로 못 그리는 줄 */ }
    if (G) { const q = {}; G.blocks.forEach((b) => { if (b.rest) return; const z = Math.max(1, Math.min(5, Math.ceil(b.lv - 0.5))); q[z] = (q[z] || 0) + b.m; }); const k = Object.keys(q).sort((a, b) => q[b] - q[a])[0]; if (k) return +k; }
    if (/^(워밍업|쿨다운|스컬링|드릴|회복|휴식)/.test(S.label)) return 1;
    return S.note ? 1 : band(S.body, /^(메인|인터벌|본 구간|구간|측정|대회|마무리)/.test(S.label) ? lvl : 2).hi;
  }
  const LAZY = /스트레칭|산책|완전 휴식/; // 쉬는 줄에는 심박·속도를 안 붙여요
  const amount = (S) => { const m = /(\d[\d,]*(?:\.\d+)?)\s?(km|m|분)/.exec(S.tot || S.set || ""); return m ? num(m[1]) * (m[2] === "km" ? 1000 : m[2] === "분" ? 180 : 1) : 0; };

  // ---------- 그리기 ----------
  const go = (S) => S.go.map((x) => `<span class="tl-g">${CLK}<span>${rich(x)}</span></span>`).join("");
  const hrTxt = (F) => (F.unit === "bpm" ? `<b>${F.hr}</b>bpm` : `최대심박 <b>${F.hr}</b>%`);
  const zline = (lo, hi, F) => (F ? `<div class="tl-z">${chip(lo, hi)}<span>${hrTxt(F)}</span><span>힘든 정도 <b>${F.rpe}</b></span></div>` : "");
  function rowsHtml(S, sp) {
    const R = S.rows; if (!R) return "";
    const F = R.every((r) => r.z) && window.ZONE ? R.map((r) => feel(r.z[0], r.z[1], S.body, sp)) : null;
    if (!F || !F[0]) return `<div class="tl-oe">${R.map((r) => `<i>${esc(r.k)}</i><span>${rich(r.v)}</span>`).join("")}</div>`;
    const aim = R.map((r, i) => (F[i].aim ? `<span>${esc(r.k)} <b>${esc(F[i].aim.replace("/100m", ""))}</b></span>` : "")).join("");
    return `<table class="tl-t"><tr><th></th><th>강도</th><th>심박</th><th>힘든 정도</th></tr>${R.map((r, i) => `<tr><td>${esc(r.k)}</td><td>${chip(r.z[0], r.z[1])}</td><td>${F[i].hr}</td><td>${F[i].rpe}</td></tr>`).join("")}</table>${aim ? `<div class="tl-a"><em>${/\/100m$/.test(F[0].aim) ? "100m당" : "속도"}</em>${aim}</div>` : ""}`;
  }
  // "2분 @ 180W→210W · 90rpm" → 시간·와트(시작·끝·가운데)·회전수
  function wattOf(x) { const m = /^([\d분초\s]+)@\s*(\d+)W(?:→(\d+)W)?(?:\s*·\s*(\d+)rpm)?$/.exec(x); return m ? { t: m[1].trim(), a: +m[2], b: +m[3] || 0, v: m[3] ? (+m[2] + +m[3]) / 2 : +m[2], r: +m[4] || 0 } : null; }
  const secOf = (t) => (+(/(\d+)분/.exec(t) || [0, 0])[1]) * 60 + +(/(\d+)초/.exec(t) || [0, 0])[1];
  function loopHtml(S, ftp) {
    if (!S.loop) return "";
    const W = S.loop.map(wattOf);
    if (W.every(Boolean)) {
      const t = W[0].t, L = W[W.length - 1], same = W.length > 5 && W.slice(0, -1).every((x) => x.t === t), ar = (a, u) => `${a.slice(0, -1).map((x) => `<b>${x}</b> → `).join("")}<span class="nw"><b>${a[a.length - 1]}</b>${u}</span>`;
      const two = (k, v) => `<i>${k}</i><span>${v}</span>`; // 같은 시간씩 이어지는 긴 줄은 한 줄로 (표로 그리면 너무 길어요)
      if (same && W.every((x, i) => x.b && (!i || x.a === W[i - 1].b))) { const e = L.t !== t; return `<div class="tl-oe w">${two(`${esc(t)}씩`, ar([W[0].a, ...(e ? W.slice(0, -1) : W).map((x) => x.b)], "W"))}${e ? two(`끝 ${esc(L.t)}`, ar([L.a, L.b], "W")) : ""}</div>`; }
      if (same && L.t === t && W.every((x) => x.r && !x.b && x.a === W[0].a)) return `<div class="tl-oe w">${two("파워", ar([W[0].a], "W"))}${two(`${esc(t)}씩`, ar(W.map((x) => x.r), "rpm"))}</div>`;
      const rpm = W.some((x) => x.r);
      return `<table class="tl-t"><tr><th>시간</th><th>강도</th>${rpm ? "<th>회전수</th>" : ""}<th>파워</th></tr>${W.map((x) => { const z = ftp && window.BIKELIB ? BIKELIB.zoneOf((x.v / ftp) * 100) : 0; return `<tr><td>${esc(x.t)}</td><td>${z ? chip(Math.min(5, z)) : ""}</td>${rpm ? `<td>${x.r ? `${x.r}rpm` : ""}</td>` : ""}<td>${x.a}${x.b ? `→${x.b}` : ""}W</td></tr>`; }).join("")}</table>`;
    }
    return `<div class="tl-oe">${S.loop.map((x) => { const m = /^([\d.]+\s?(?:km|m|분|초))\s*(.+)$/.exec(x); return m ? `<i>${esc(m[1])}</i><span>${rich(m[2])}</span>` : `<i>·</i><span>${rich(x)}</span>`; }).join("")}</div>`;
  }
  const listHtml = (S) => (S.drills ? `<div class="tl-d${S.drills.some((x) => x.g) ? " g" : ""}">${S.drills.map((x, i) => `<span${x.on ? ' class="on"' : ""}><i>${i + 1}</i><b>${esc(x.n)}${x.tag ? ` <em>${x.tag}</em>` : ""}</b>${x.g ? `<small>${esc(x.g)}</small>` : ""}</span>`).join("")}</div>` : "")
    + (S.moves ? `<div class="tl-m">${S.moves.map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("")}</div>` : "");
  const seenGloss = (S) => Object.keys(GLOSS).filter((k) => /스트라이드|스핀업/.test(k) && S.body.includes(k)).map((k) => GLOSS[k]);
  const note = (a) => (a.length ? `<div class="tl-n">${a.map((x) => `<div>${rich(x)}</div>`).join("")}</div>` : "");
  // 세트 글자가 길면(사다리·피라미드) 작게, 줄은 '-' 뒤에서만 나눠요
  const setHtml = (S) => `<b class="tl-b${S.set.length > 13 ? " l" : ""}">${esc(S.set).replace(/-/g, "-<wbr>")}</b>`;

  function draw(S, i, sp, lvl, ftp) {
    const c = S.z ? DOT[S.z - 1] : "#64748b";
    if (S.note) return `<div class="tl-s e" style="--c:${c}"><i></i><p>${S.label && S.label !== "참고" ? `<b>${esc(S.label)}</b> ` : ""}${S.text.map(rich).join(" ")}</p></div>`;
    if (S.small) { if (S.band) S.text.push(`Z${S.band[0]}`); const tx = S.text.concat(S.notes).join(" · "); return `<div class="tl-s e" style="--c:${c}"><i></i><h4><span>${esc(S.name)}${tx ? ` <small>${rich(tx)}</small>` : ""}</span><span class="tl-r">${esc(S.tot || S.set)}</span></h4></div>`; }
    const nm = `<span>${esc(S.name)}${S.kind ? ` <small>${esc(S.kind)}</small>` : ""}</span>`;
    const hz = S.hr, hF = hz ? feel(hz, hz, "", "bike") : null, hrIn = hF && S.pw && S.pw.z === hz ? `<span>${hrTxt(hF)} 유지</span>` : ""; // 힘과 심박이 같은 존이면 한 줄로
    const pw = S.pw ? `<div class="tl-z"><span><b>${esc(S.pw.w)}</b></span>${S.pw.z ? chip(Math.min(5, S.pw.z)) : ""}${S.pw.n && !S.label.includes(S.pw.n) ? `<span>${esc(S.pw.n)}</span>` : ""}${hrIn}</div>` : "";
    const hr = hF && !hrIn ? `<div class="tl-z">${hF.unit === "bpm" ? "<span>심박</span>" : ""}${chip(hz)}<span>${hrTxt(hF)} 유지</span></div>` : "";
    if (S.band && !S.card) S.text.push(`Z${S.band[0]}${S.band[1] !== S.band[0] ? `~Z${S.band[1]}` : ""}`);
    const tx = S.text.length ? `<p>${S.text.map(rich).join(" · ")}</p>` : "", gl = seenGloss(S), nt = note(S.notes.concat(gl.length && !S.drills ? gl : []));
    if (S.card) {
      const B = S.band ? { lo: S.band[0], hi: S.band[1] } : band(S.body.replace(/마지막만 [zZ]\d|사이 [^,)]*/g, ""), lvl), table = S.rows && S.rows.every((r) => r.z);
      const F = S.pw || S.hr || table || /^(대회|측정)/.test(S.label) ? null : feel(B.lo, B.hi, S.body, sp), own = /\d:\d\d[^,]*\/km/.test(S.body); // 글에 속도가 적혀 있으면 한 번만
      const right = S.one || !S.tot ? "" : S.tot, at = F && F.aim && !own && /페이스$/.test(S.text[S.text.length - 1] || ""); // "E 페이스" 옆에 바로 속도
      const line = at ? tx.replace(/<\/p>$/, ` ${paceTxt(F.aim)}</p>`) : tx;
      return `<div class="tl-s m" style="--c:${c}"><i>${i}</i><h4>${nm}<span class="tl-r">${esc(right)}</span></h4><div class="tl-c">${S.set || S.go.length ? `<div class="tl-k">${S.set ? setHtml(S) : ""}${S.ap ? `<small>${esc(S.ap)}</small>` : ""}${go(S)}</div>` : ""}${line}${pw}${rowsHtml(S, sp)}${loopHtml(S, ftp)}${hr}${F ? zline(B.lo, B.hi, F) + (F.aim && !own && !at ? `<div class="tl-a"><span>${paceTxt(F.aim)}</span></div>` : "") : ""}${nt}</div></div>`;
    }
    const one = S.one || (!S.set && S.tot), right = S.tot || (S.one ? S.set : "");
    return `<div class="tl-s" style="--c:${c}"><i>${i}</i><h4>${nm}<span class="tl-r">${S.ap ? `<small>${esc(S.ap)}</small> ` : ""}${esc(right)}</span></h4>${!one && S.set || S.go.length ? `<div class="tl-k">${!one && S.set ? setHtml(S) : ""}${go(S)}</div>` : ""}${tx}${pw}${rowsHtml(S, sp)}${loopHtml(S, ftp)}${listHtml(S)}${hr}${nt}</div>`;
  }
  // steps = 훈련 줄들, lvl = 훈련 전체 강도(없으면 0), cat = 종목(러닝·사이클·수영·브릭)
  // dist = 위에 이미 보여준 거리 (합계와 같으면 아래에 또 적지 않아요)
  function stepTable(steps, lvl, cat, dist) {
    const all = steps.join(" "), sp = SP[cat] || (/[EMTIR] 페이스|러닝 드릴|조깅|트레드밀/.test(all) ? "run" : /페달|케이던스|FTP|\d+W\b/.test(all) ? "bike" : /○|스컬링|수영|CSS/.test(all) ? "swim" : "run");
    const ftp = +(/FTP\s*(\d+)W/.exec(all) || [])[1] || 0;
    let gear = [], foot = []; const L = [];
    steps.forEach((x) => {
      if (/^보강:/.test(x)) return; // 훈련 순서가 아니에요 → strCard
      let m = /^합계:\s*([^·]+?)(?:\s*·\s*🧰\s*장비:\s*(.+))?$/.exec(x);
      if (m) { if (/\(/.test(m[1]) || String(dist || "").replace(/\D/g, "") !== m[1].replace(/\D/g, "")) foot.push(`합계 ${m[1]}`); if (m[2]) gear = split(m[2], " · "); return; }
      if ((m = /^요약:\s*(.+)$/.exec(x))) { foot.push(m[1].replace(/^\d+분 · /, "").replace(/ — 이 운동 그대로 라이딩$/, "")); return; }
      L.push(read(x, sp, lvl));
    });
    // 큰 카드로 보여줄 줄: 메인·인터벌·본 구간. 없으면 가장 긴 구간 하나
    L.forEach((S) => { S.z = zoneOf(S, sp, lvl, ftp); S.card = /^(메인|인터벌|본 구간|구간|측정|대회)/.test(S.label) || (sp === "brick" && /^(자전거|달리기)$/.test(S.label)); });
    if (!L.some((S) => S.card)) { const q = L.filter((S) => !S.note && !LAZY.test(S.body) && /^(이지|지구력|회복|이어서)/.test(S.label) && S.set).sort((a, b) => amount(b) - amount(a))[0]; if (q) q.card = true; }
    L.forEach((S) => { S.small = !S.card && !S.note && S.one && ((/^이지/.test(S.label) && sp === "swim") || (/^회복/.test(S.label) && !S.pw)); });
    let n = 0; const html = L.map((S, k) => draw(S, S.note || S.small ? 0 : ++n, sp, lvl, ftp).replace('class="tl-s', k === L.length - 1 ? 'class="tl-s z' : 'class="tl-s')).join("");
    // 페이스 글자 뜻(E = …) 줄은 뺐어요: 초보용은 이미 쉬운 말로 바뀌고, 고급용은 용어를 누르면 뜻이 나와요
    return `<div class="tl">${gear.length ? `<div class="tl-q"><em>장비</em>${gear.map((g) => `<b>${esc(g)}</b>`).join("")}</div>` : ""}${html}${foot.length ? `<div class="tl-f">${foot.map((x) => `<div>${esc(x)}</div>`).join("")}</div>` : ""}</div>`;
  }
  // ---------- 💪 보강 추천: 훈련 순서·시간에 넣지 않고, 하면 좋은 날에만 따로 보여줘요 ----------
  // strOf(훈련 줄들) → { name: "맨몸 보강", why: "", time: "15~20분", moves, notes } (없으면 null)
  function strOf(steps) {
    const x = (steps || []).find((t) => /^보강:/.test(t)); if (!x) return null;
    const S = read(x, "run", 0), t = S.text[0] || "보강 운동", m = /^(.+?)\s*\(([^)]*)\)$/.exec(t);
    return { name: m ? m[1] : t, why: m ? m[2] : "", time: S.tot, S };
  }
  function strCard(steps) {
    const o = strOf(steps); if (!o) return "";
    return `<section class="tl-str"><div class="tl-sh"><span class="cx-ic">${(TS.ICO || {}).strength || ""}</span><div><b>보강 추천</b><span>${esc(o.name)}${o.why ? ` · ${esc(o.why)}` : ""}</span></div>${o.time ? `<em>따로 ${esc(o.time)}</em>` : ""}</div>${listHtml(o.S)}${note(o.S.notes)}</section>`;
  }
  // ---------- 훈련 맨 위: 이름 · 강도 → 거리 · 시간 · 힘든 정도 → 강도 막대 ----------
  function sessTop(o) {
    const d = String(o.dist || "").replace(/(수영|자전거|달리기)\s*/g, "").replace(/\s*\(.*?\)/g, "").trim(), m = /^([\d.,]+)\s*(km|m)$/.exec(d);
    const cell = (v, u, k) => `<div><b${v.length > 8 ? ' class="s"' : ""}>${esc(v)}${u ? `<i>${u}</i>` : ""}</b><span>${k}</span></div>`;
    const t = String(o.time || ""), r = String(o.rpe || "");
    const N = [m ? cell(m[2] === "m" ? num(m[1]).toLocaleString("en-US") : m[1], m[2], "거리") : d ? cell(d, "", "거리") : "", t ? cell(t.replace(/분$/, ""), "분", "시간") : "", r ? cell(r, "", "힘든 정도") : o.level ? cell(o.level, "", "강도") : ""].filter(Boolean);
    return `<div class="tl-h">${o.small ? `<small>${esc(o.small)}${o.done ? '<em>완료</em>' : ""}</small>` : ""}<b class="t">${o.race ? TS.tic("flag") : ""}${esc(o.name)}</b>${o.badge || ""}</div>${o.start || ""}${N.length ? `<div class="hm-n tl-x">${N.join("")}</div>` : ""}${o.bar || ""}`;
  }
  // 다른 선택(대안 훈련): 한 줄로 접어 두고 누르면 그 자리에서 펼쳐요
  const DN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const sessAlt = (name, why, html) => `<details class="tl-v"><summary><span>대신 할 수 있는 훈련<b>${esc(name)}</b>${why ? `<small>${esc(why)}</small>` : ""}</span>${DN}</summary>${html}</details>`;
  // 강도 막대 옆 '그래프' 버튼 (누르면 hub.js가 크게 띄워요)
  const graphOpen = ({ zw, gs }) => `<button type="button" class="tl-go" data-graphview="1" data-${zw ? "zw" : "gs"}="${esc(JSON.stringify(zw || gs))}">그래프<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
  // 더 보기: 보강·가이드·다른 훈련을 한 줄로 접어 둬요 (처음 보이는 글을 줄이려고)
  const sessMore = (html, what) => (String(html).trim() ? `<details class="tl-v tl-more"><summary><span><b>더 보기</b>${what ? `<small>${esc(what)}</small>` : ""}</span>${DN}</summary>${html}</details>` : "");
  Object.assign(TS, { stepTable, strOf, strCard, sessTop, sessAlt, sessMore, graphOpen });
})();
