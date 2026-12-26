// 🎨 훈련 종류 모음 — 같은 강도·같은 시간 안에서 '내용'을 바꿔 줘요 (편한 날도 힘든 날도 매주 다르게)
// 강도 비율과 하루 양은 mix.js가 정하고, 여기는 그 안에 무엇을 할지만 골라요. engine.js 다음, mix.js 앞에서 불러와요.
//  · 편한 날도 힘든 날도 '가장 오래 안 한 것'부터 (mem = 언제 했는지 기억, 처음 자리는 달력의 주 번호로) → 할 수 있는 걸 다 돌고 나서야 다시 나옴
//  · 힘든 날: 그날 채울 존·분에 맞는 것만 후보로 둠. 만든 뒤 존별 분을 재서 벗어나면 버림 (그래서 비율이 그대로)
// 새 종류를 넣을 땐 목록에 한 줄. nm = 이름, p = 하는 법, e = 좋은 점, lv = 이 레벨부터
//  조건: hot(짧은 전력이 들어감: Z5가 있는 레벨만, 힘든 날 바로 뒤에는 안 함) · firm(다리에 힘이 들어감: 힘든 날 앞뒤에는 안 함) · eve(내일이 힘든 날일 때만) · out(야외만) · calm(회복 주·첫 훈련일에도 됨)
(() => {
  const TS = (window.TS = window.TS || {});
  const E = TS.E; if (!E) return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = (v) => Math.round(v * 10) / 10, h5 = (v) => Math.round(v * 2) / 2, sum = (a) => a.reduce((x, y) => x + y, 0);
  const f = (s) => E.fmt(Math.round(s)), B = () => window.BIKELIB;
  // 차례대로 돌리기: 두 칸씩 건너뛰는 주기(격주)여도 언젠가는 모든 칸을 지나가요
  const turn = (L, v) => { const n = L.length, x = Math.abs(v); return L[(x + (n > 2 ? Math.floor(x / n) : 0)) % n]; };
  const order = (L, v) => { const n = L.length, x = Math.abs(v), s = (x + Math.floor(x / n)) % n; return L.map((_, i) => L[(s + i) % n]); };
  // 안 지겹게: 가장 오래 안 한 종류부터 (한 번도 안 한 게 맨 먼저). mem = { wk: 이번 주 번호, last: {종류: 마지막으로 한 주}, cnt: {종류: 몇 번 했나}, w0 }
  const idOf = (k) => k.tag || k.nm, ago = (k, mem) => (mem.last[idOf(k)] === undefined ? 99 : (mem.wk - mem.last[idOf(k)]) * (k.often || 1));
  const fresh = (R, mem) => (mem ? R.map((k, i) => [k, i, ago(k, mem)]).sort((a, b) => b[2] - a[2] || a[1] - b[1]).map((x) => x[0]) : R);
  const note = (mem, k) => { if (mem) { const d = idOf(k); mem.last[d] = mem.wk; mem.cnt[d] = (mem.cnt[d] || 0) + 1; } };
  const shape = (mem, k, v) => (mem ? mem.w0 + (mem.cnt[idOf(k)] || 0) : Math.floor(Math.abs(v) / 2)); // 같은 종류를 또 할 땐 반복 길이를 바꿔요

  // ════════════════════ 🏃 달리기 · 편한 날 ════════════════════
  // go(ms, km, o) → 메인 줄들. ms = 메인에 쓸 분, km = 그 거리, o = { e: E 페이스(초/km) }. 되돌릴 값: { t: [줄], km: 메인 거리, m: 메인 분 }
  const about = (km) => `(약 ${r1(km)}km)`;
  const SAME = (txt, tail) => (ms, km) => ({ t: [`메인: ${txt.replace("#", `${ms}분 ${about(km)}`)}${tail ? ` — ${tail}` : ""}`], km, m: ms });
  const WALKRUN = (body, on) => (ms, km, o) => { const u = ms >= 60 ? on + 4 : on, n = Math.max(2, Math.round((ms + km * 0.05 * (o.pc / 60) + 1) / (u + 1))), k = r1((n * u * 60) / o.pc + (n - 1) * 0.09); return { t: [`메인: ${u}분 × ${n}회 ${body} ${about(k)}, 사이 1분 걷기`], km: k, m: n * u + n - 1 }; };
  const finMin = (sec, n, rest) => Math.round((n * sec + (n - 1) * rest) / 60); // 끝에 붙는 짧은 전력(쉬는 시간까지) 몇 분인지
  const STRIDE = (sec, n, how) => (ms, km, o) => ({ t: [`메인: ${o.txt.replace("#", `${ms}분 ${about(km)}`)}`, `마무리: 스트라이드 ${sec}초 × ${n} (${how}, 사이 ${sec > 15 ? "40초" : "1분"} 걷기)`], km, m: ms + finMin(sec, n, sec > 15 ? 40 : 60) });
  const RUN_E = [
    { nm: "이지 런", calm: 1, go: SAME("E 페이스 #"), p: "대화가 되는 강도. 빨리 가고 싶어도 참는 게 핵심이에요.", e: "심장·모세혈관·미토콘드리아 발달" },
    { nm: "이지 빠른 발 런", min: 9, calm: 1, go: SAME("E 페이스 #", "3분마다 1분씩 발을 조금 더 자주 (속도는 그대로, 보폭만 짧게)"), p: "빨라지는 게 아니라 잘게 뛰는 연습이에요. 발이 몸 바로 아래에 떨어지게요.", e: "무릎·엉덩이에 실리는 충격을 줄여 줘요" },
    { nm: "이지 런 + 스트라이드", min: 15, hot: 1, often: 1.5, go: STRIDE(20, 6, "가볍고 빠르게"), p: "끝에 20초씩만 시원하게. 전력의 90%까지, 힘은 빼고요.", e: "편한 날에도 빠른 발놀림을 잊지 않게 해요" },
    { nm: "이지 런 + 드릴", drill: 1, calm: 1, go: SAME("E 페이스 #"), p: "드릴은 천천히 정확하게. 끝나면 그 느낌 그대로 편하게 달려요.", e: "발목 탄력과 자세 — 같은 힘으로 더 멀리" },
    { nm: "이지 언덕 런", min: 12, out: 1, firm: 1, go: SAME("오르내리는 길에서 E 페이스 #", ""), add: "언덕은 속도가 아니라 숨으로 맞춰요 — 오르막은 보폭을 짧게, 내리막은 가볍게", p: "오르막에서 느려지는 게 정상이에요. 숨이 차면 걸어도 돼요.", e: "다리 힘과 자세를 편한 강도로 키워요" },
    { nm: "이지 왕복 런", min: 12, out: 1, go: SAME("E 페이스 #", "반환점까지 천천히, 돌아올 때 1km에 10초쯤 빠르게"), p: "갈 때 아끼고 올 때 살짝. 돌아올 때도 대화는 돼야 해요.", e: "처음에 참는 힘, 대회 페이스 조절 연습" },
    { nm: "이지 런 + 걷기", min: 11, calm: 1, go: WALKRUN("E 페이스", 5), p: "힘들어서 걷는 게 아니라 정해 두고 걸어요. 걷기 1분은 활기차게요.", e: "다리 피로를 줄이면서 오래 움직여요" },
    { nm: "이지 빌드업 런", min: 20, go: (ms, km, o) => { const x = 10, k = (x * 60) / (o.e * 0.96); return { t: [`메인: E 페이스 ${ms - x}분 ${about(Math.max(0.5, km - k))}`, `마지막 ${x}분 ${about(k)}은 E 페이스 빠른 쪽으로 조금씩 올리기 (빌드업, 숨차지 않게)`], km, m: ms }; }, p: "끝 10분만 조금씩 올려요. 숨이 차기 시작하면 거기서 멈춰요.", e: "지친 다리로도 자세를 지키는 힘" },
    { nm: "이지 코 호흡 런", min: 6, calm: 1, go: (ms, km) => ({ t: [`메인: E 페이스 ${ms}분 ${about(km)} — ${ms >= 14 ? "앞 10분은" : "되는 데까지"} 코로만 숨 쉬기 (답답하면 속도를 줄여요)`], km, m: ms }), p: "코로 숨 쉬기 힘들면 너무 빠른 거예요. 속도를 줄이라는 신호로 써요.", e: "편한 강도를 몸으로 익혀요" },
    { nm: "이지 런 + 언덕 스프린트", min: 23, lv: 4, hot: 1, out: 1, go: (ms, km, o) => { const m = ms - 6, k = r1(km - 360 / o.pc); return { t: [`메인: E 페이스 ${m}분 ${about(k)}`, "마무리: 언덕 스프린트 10초 × 6 (오르막 전력, 사이 2분 걷기로 완전 회복)"], km: k, m: m + finMin(10, 6, 120) }; }, p: "10초만 온 힘으로, 내려올 땐 걸어서 완전히 쉬어요.", e: "근육·힘줄을 튼튼하게, 달리기 효율 향상" },
    { nm: "이지 흙길 런", min: 6, calm: 1, out: 1, go: SAME("흙길이나 공원 길에서 E 페이스 #"), p: "부드러운 길에서 힘을 빼고 달려요. 발밑을 보며 보폭은 짧게요.", e: "딱딱한 길에서 쌓인 충격을 쉬게 하고 발목을 단단하게" },
    { nm: "이지 파도 런", min: 14, go: (ms, km, o) => { const n = Math.max(2, Math.round((ms + 2) / 8)), u = Math.max(4, Math.round((ms + 2) / n) - 2); const k = r1((n * u * 60) / (o.e * 0.97) + ((n - 1) * 120) / (o.e * 1.15)); return { t: [`메인: ${u}분 × ${n}회 E 페이스 빠른 쪽 ${about(k)}, 사이 2분 천천히 조깅`], km: k, m: n * u + (n - 1) * 2 }; }, p: "편하게와 아주 천천히를 오가요. 두 속도의 차이를 느껴 보세요.", e: "속도 감각을 키우고 지루함을 줄여요" },
    { nm: "이지 자세 점검 런", min: 10, calm: 1, go: SAME("E 페이스 #", "5분마다 하나씩: 어깨 힘 빼기 → 팔꿈치 뒤로 → 배에 힘 → 발은 몸 바로 아래"), p: "한 번에 하나만 생각해요. 다 고치려고 하면 오히려 굳어요.", e: "지쳐도 무너지지 않는 자세" },
    { nm: "이지 새 길 런", calm: 1, out: 1, go: SAME("안 가 본 길이나 반대 방향으로 E 페이스 #"), p: "길만 바꿔도 시간이 빨리 가요. 속도 대신 주변을 봐요.", e: "똑같은 길에서 쌓인 지루함과 한쪽 피로를 덜어요" },
  ];
  const RUN_R = [
    { nm: "회복 조깅", calm: 1, go: SAME("# 아주 천천히"), p: "숨이 차지 않게. 몸을 풀어 주는 날이에요.", e: "혈류를 늘려 회복을 앞당겨요" },
    { nm: "회복 조깅 + 걷기", min: 9, calm: 1, go: WALKRUN("아주 천천히 조깅", 4), p: "4분 뛰고 1분 걸어요. 끝나고 다리가 가벼워야 성공이에요.", e: "충격은 적게, 피는 잘 돌게" },
    { nm: "흙길 회복 조깅", calm: 1, out: 1, go: SAME("흙길이나 잔디에서 # 아주 천천히"), p: "딱딱한 길 대신 부드러운 길에서. 시계는 안 봐도 돼요.", e: "다리에 쌓인 충격을 쉬게 해요" },
    { nm: "코 호흡 회복 조깅", calm: 1, go: SAME("# 아주 천천히", "코로만 숨 쉬기, 답답하면 걷기"), p: "코로만 숨 쉴 수 있는 속도가 오늘의 가장 빠른 속도예요.", e: "너무 빨라지는 걸 막아 진짜 회복이 돼요" },
    { nm: "조용한 발 회복 조깅", calm: 1, go: SAME("# 아주 천천히", "발소리가 안 나게, 보폭은 평소의 반으로"), p: "발소리가 커지면 힘이 들어간 거예요. 더 천천히, 더 잘게요.", e: "발목·종아리에 힘을 빼는 연습" },
    { nm: "대화 회복 조깅", calm: 1, go: SAME("# 아주 천천히", "옆 사람과 쉬지 않고 이야기할 수 있는 숨으로"), p: "혼자라면 노래를 흥얼거려 봐요. 말이 끊기면 빠른 거예요.", e: "마음까지 쉬는 회복" },
    { nm: "회복 조깅 + 다리 깨우기", min: 9, hot: 1, eve: 1, go: STRIDE(15, 4, "힘 빼고 가볍게"), p: "내일 힘든 날을 위해 15초씩 4번만 가볍게 다리를 깨워요.", e: "다음 날 강한 훈련에서 다리가 가벼워요" },
  ];
  const RUN_M = [ // MAF: 심박 상한만 지켜요 (같은 심박에서 빨라지는지 보는 훈련)
    { nm: "MAF 런", calm: 1, go: SAME("# 내내 MAF 심박 범위"), p: "심박이 MAF 상한을 넘으면 속도를 줄이거나 걸어요." },
    { nm: "MAF 빠른 발 런", min: 9, calm: 1, go: SAME("# 내내 MAF 심박 범위", "3분마다 1분씩 발을 조금 더 자주"), p: "발만 잘게, 심박은 그대로. 오르면 보폭을 더 줄여요." },
    { nm: "MAF 런 + 걷기", min: 11, calm: 1, go: WALKRUN("MAF 심박 범위", 5), p: "1분 걷는 동안 심박을 내리고 다시 시작해요." },
    { nm: "MAF 흙길 런", calm: 1, out: 1, go: SAME("흙길이나 공원 길에서 # 내내 MAF 심박 범위"), p: "부드러운 길에서 심박 상한만 지켜요. 속도는 보지 않아요." },
    { nm: "MAF 코 호흡 런", calm: 1, go: SAME("# 내내 MAF 심박 범위", "코로만 숨 쉬기, 답답하면 걷기"), p: "코로만 숨이 쉬어지면 심박도 상한 아래에 있어요." },
    { nm: "MAF 왕복 런", min: 12, out: 1, go: SAME("# 내내 MAF 심박 범위", "반환점까지 갈 때와 돌아올 때 심박을 똑같이"), p: "심박이 같은데 돌아올 때 느려졌다면 처음에 빨랐던 거예요." },
    { nm: "MAF 오르내림 런", min: 12, out: 1, firm: 1, go: SAME("오르내리는 길에서 # 내내 MAF 심박 범위"), add: "언덕은 심박이 상한에 닿으면 걸어서 넘어요", p: "오르막에서 걷는 게 규칙이에요. 심박이 먼저예요." },
    { nm: "MAF 세 토막 런", min: 12, go: SAME("# 내내 MAF 심박 범위", "세 토막으로: 상한보다 10 낮게 → 5 낮게 → 상한 바로 아래"), p: "심박을 계단처럼 올려요. 마지막 토막도 상한은 넘지 않아요." },
    { nm: "MAF 조용한 발 런", calm: 1, go: SAME("# 내내 MAF 심박 범위", "발소리가 안 나게 가볍게"), p: "발소리가 커지면 힘이 들어간 거예요. 심박도 같이 내려가요." },
    { nm: "MAF 새 길 런", calm: 1, out: 1, go: SAME("안 가 본 길이나 반대 방향으로 # 내내 MAF 심박 범위"), p: "길은 새롭게, 심박은 똑같이. 속도는 끝나고만 봐요." },
  ];
  const RUN_L = [ // 롱런: 메인은 그대로, 하는 법을 바꿔요. tail = 메인 아래 한 줄
    { nm: "롱런", calm: 1, tail: "끝까지 같은 페이스 유지", p: "이번 주 가장 긴 달리기. 끝나고도 더 뛸 수 있을 만큼 편하게요." },
    { nm: "빌드업 롱런", min: 24, up: 1, p: "앞은 아끼고 끝부분만 조금씩. 숨이 차면 거기서 멈춰요." },
    { nm: "보급 연습 롱런", min: 70, calm: 1, tail: "보급 연습 — 20분마다 물 2~3모금, 40분마다 에너지 젤 1개 (젤은 물과 같이)", p: "배가 고프거나 목마르기 전에 먼저 먹어요. 대회 때 먹을 걸로 연습해요." },
    { nm: "언덕 롱런", min: 16, out: 1, firm: 1, tail: "오르내림 있는 코스 — 오르막은 페이스 대신 노력(RPE 4)으로", p: "오르막에서 느려져도 괜찮아요. 숨의 세기를 똑같이 맞춰요." },
    { nm: "왕복 롱런", min: 12, out: 1, tail: "중간에 반환점을 두고 — 갈 때는 천천히, 올 때는 1km에 10초쯤 빠르게", p: "갈 때 너무 편하다 싶은 게 맞아요. 올 때 힘이 남아 있어야 해요." },
    { nm: "롱런 + 걷기", min: 29, calm: 1, walk: 1, p: "정해 둔 대로 걸어요. 걷는 1분에 물을 마시면 좋아요." },
    { nm: "흙길 롱런", calm: 1, out: 1, tail: "끝까지 흙길이나 공원 길에서 — 딱딱한 길보다 다리가 덜 지쳐요", p: "부드러운 길에서 오래. 발목이 흔들리면 보폭을 줄여요." },
    { nm: "롱런 + 스트라이드", min: 45, lv: 5, hot: 1, sprint: 1, p: "지친 다리로 20초씩 4번만 가볍게. 자세를 되찾는 연습이에요." },
    { nm: "세 토막 롱런", min: 12, calm: 1, tail: "세 토막으로 나눠서: 앞은 천천히 → 가운데는 편하게 → 끝은 자세에 집중", p: "긴 거리도 셋으로 나누면 짧아요. 지금 토막만 생각해요." },
    { nm: "빠른 발 롱런", min: 12, calm: 1, tail: "틈틈이 100걸음씩 발을 조금 더 자주 (속도는 그대로, 보폭만 짧게)", p: "오래 뛰면 보폭이 늘어져요. 100걸음씩 잘게 뛰며 리듬을 되찾아요." },
    { nm: "새 길 롱런", calm: 1, out: 1, tail: "안 가 본 길이나 반대 방향으로", p: "길만 바꿔도 시간이 빨리 가요. 돌아올 길은 미리 봐 두세요." },
    { nm: "시계 없이 롱런", calm: 1, tail: "시계는 끝나고만 보기, 옆 사람과 이야기할 수 있는 숨으로", p: "숫자 대신 숨을 들어요. 끝나고 페이스를 맞혀 보세요." },
  ];
  // 롱런 안에 M 페이스를 넣는 날 (강한 분·거리는 그대로, 넣는 자리와 모양만 달라요). at = 앞에 두는 이지의 몫 (1 = 전부 앞에)
  const RUN_LM = [
    { nm: "롱런 + M 페이스", at: 1, k: "지속" },
    { nm: "롱런 속 M 페이스", at: 0.55, k: "지속", p: "M 페이스가 가운데예요. 끝나고도 편하게 이어 달려야 하니 힘을 다 쓰지 않아요.", e: "대회 페이스 뒤에도 무너지지 않는 다리" },
    { nm: "롱런 + M 나눠 달리기", at: 1, k: "나눠", p: "나눠 달려도 속도는 똑같이. 마지막 한 번이 가장 고르면 잘한 거예요." },
    { nm: "롱런 + M 교대", at: 1, k: "교대", p: "5분은 대회 속도, 3분은 편하게. 쉬는 3분도 걷지 않아요.", e: "달리면서 회복하는 힘" },
    { nm: "롱런 + 파틀렉", at: 1, k: "파틀렉", p: "2분씩 짧게 올렸다가 풀어요. 지친 다리로 속도를 바꾸는 연습이에요.", e: "지친 뒤에도 속도를 바꾸는 힘" },
    { nm: "롱런 + M 사다리", at: 1, k: "사다리", p: "긴 것부터 끝내고 점점 짧게. 짧아져도 속도는 똑같이요.", e: "뒤로 갈수록 마음이 편해지는 M 페이스" },
    { nm: "언덕 롱런 + M 노력", at: 1, k: "언덕", out: 1, early: 1, p: "뒷부분은 오르내리는 길에서. 시계보다 숨으로 맞춰요.", e: "언덕이 있는 대회를 버티는 다리" },
  ];

  // ════════════════════ 🏃 달리기 · 힘든 날 ════════════════════
  // 존 z를 약 m분 채우는 방법들 → { t: 글, m: 실제 분, km: 거리(쉬는 조깅까지), rest: 쉬는 분, n: 묶음 이름(두 가지 날의 이름에 씀), nm: 하루 이름, p, e }
  const best = (P, want, tol) => { // 사다리 모양 고르기: 모양 × 세트 수 중 거리가 가장 가까운 것
    let o = null; P.forEach((a) => { for (let s = 1; s <= 4; s++) { const d = Math.abs(sum(a) * s - want) / want; if (d <= tol && (!o || d < o.d - 0.02)) o = { a, s, d }; } }); return o;
  };
  const kmT = (u) => (u < 1 ? `${Math.round(u * 1000)}m` : `${u}km`), stair = (o) => `(${o.a.map(kmT).join(" + ")}) × ${o.s}세트`;
  function stairs(P, want, tol, pace, rs, o) { // rs = 사이에 쉬는 초, 또는 "same"(같은 거리 조깅)
    const b = best(P, want, tol); if (!b) return null; const n = b.a.length * b.s, L = Array.from({ length: b.s }, () => b.a).flat(), km = sum(L), same = rs === "same", jog = o.R.E[1] * 1.12;
    const rk = same ? sum(L.slice(0, -1)) : ((n - 1) * rs) / 420, rm = same ? (rk * jog) / 60 : ((n - 1) * rs) / 60;
    return { b, m: (km * pace) / 60, km: km + rk, rest: rm };
  }
  const EVERY = (u, rs, lo, hi) => (m, o) => { const n = Math.round(m / u); return n < lo || n > hi ? null : { t: `${u}분 × ${n}회 M 페이스 (${f(o.R.M)}/km), 사이 ${rs}분 조깅`, m: n * u, km: r1((n * u * 60) / o.R.M + ((n - 1) * rs * 60) / 420), rest: (n - 1) * rs }; };
  const RUN3 = [
    { nm: "M 페이스 지속주", go: (m, o) => { const km = Math.max(1, r1((m * 60) / o.R.M)); return { t: `M 페이스 ${km}km 지속 (${f(o.R.M)}/km)`, m: (km * o.R.M) / 60, km, rest: 0 }; }, p: "조금 숨차지만 일정하게. 짧은 문장은 말할 수 있어야 해요." },
    { nm: "M 페이스 교대주", lv: 3, key: 1, go: (m, o) => { const n = Math.round((m * 60) / o.R.M); if (n < 3) return null; return { t: `1km × ${n}회 M 페이스 (${f(o.R.M)}/km), 사이 500m 조깅`, m: (n * o.R.M) / 60, km: n + (n - 1) * 0.5, rest: ((n - 1) * 0.5 * o.R.E[1] * 1.12) / 60 }; }, p: "1km는 대회 속도, 500m는 편하게. 쉬는 구간도 걷지 않고 이어 가요.", e: "달리면서 회복하는 힘 — 대회에서 흔들려도 다시 페이스로" },
    { nm: "M 페이스 나눠 달리기", go: (m, o) => { if (m < 16) return null; const s = m >= 36 ? 3 : 2, h = r1((m * 60) / o.R.M / s); return { t: `M 페이스 ${h}km × ${s}회 (${f(o.R.M)}/km), 사이 1km E 조깅`, m: (h * s * o.R.M) / 60, km: h * s + (s - 1), rest: ((s - 1) * o.R.E[1]) / 60 }; }, p: "나눠 달려도 속도는 똑같이. 두 번째가 더 편하면 잘한 거예요." },
    { nm: "언덕 지속주", key: 1, out: 1, early: 1, go: (m, o) => { const M = Math.round(m); return M < 8 ? null : { t: `오르내리는 길에서 M 페이스 노력으로 ${M}분 지속`, m: M, km: r1((M * 60) / (o.R.M * 1.04)), rest: 0 }; }, p: "시계보다 숨으로 맞춰요. 오르막에서도 숨의 세기를 똑같이요.", e: "다리 힘과 버티는 힘을 함께 키워요" },
    { nm: "M 페이스 파틀렉", key: 1, go: (m, o) => (m >= 16 ? EVERY(3, 2, 4, 10) : EVERY(2, 1, 4, 8))(m, o), p: "시계가 울릴 때마다 속도를 바꿔요. 쉬는 구간도 걷지 않아요.", e: "속도를 올렸다 내렸다 하는 감각" },
    { nm: "M 페이스 사다리", key: 1, go: (m, o) => { const x = stairs([[3, 2, 1], [4, 3, 2, 1], [2, 1.6, 1.2, 0.8], [2, 1.5, 1], [1.6, 1.2, 0.8], [1.2, 0.8, 0.4], [1, 0.8, 0.6], [0.8, 0.6, 0.4], [3, 2, 1, 1]], (m * 60) / o.R.M, 0.12, o.R.M, 60, o); return x && { t: `M 페이스 ${stair(x.b)} (${f(o.R.M)}/km), 사이 1분 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "가장 긴 것부터 끝내요. 짧아져도 속도는 그대로예요.", e: "일정한 페이스 감각 — 뒤로 갈수록 마음이 편해요" },
    { nm: "M 페이스 5분 반복", key: 1, go: EVERY(5, 1, 2, 9), p: "5분 달리고 1분만 천천히. 짧게 쉬니 처음부터 빠르지 않게요.", e: "대회 페이스를 부담 없이 많이 달려요" },
  ];
  const LONG3 = { 지속: RUN3[0].go, 나눠: RUN3[2].go, 교대: EVERY(5, 3, 2, 8), 파틀렉: EVERY(2, 2, 4, 14), 사다리: RUN3.find((k) => k.nm === "M 페이스 사다리").go, 언덕: RUN3[3].go };
  // 롱런 속 M 페이스 약 m분: 이번에 할 모양 하나 → { nm, at, t, m, km, rest, p, e }
  function runLong(m, o) {
    const late = ["r4", "peak"].includes(o.ph), ok = RUN_LM.filter((k) => !(k.out && o.indoor) && !(k.early && late));
    for (const k of fresh(order(ok, o.v), o.mem)) { const x = LONG3[k.k](m, { R: o.R, w: 0 }); if (x && Math.abs(x.m - m) <= Math.max(2.5, m * 0.16)) { note(o.mem, k); return Object.assign({}, x, { nm: k.nm, at: k.at, p: k.p, e: k.e }); } }
    return Object.assign(LONG3.지속(m, { R: o.R }), { nm: RUN_LM[0].nm, at: 1 });
  }
  const RUN4 = [
    { nm: "역치 인터벌", go: (m, o) => { const P = o.R.T, all = (m * 60) / P, u = turn(all >= 6 ? [2, 1.6, 1, 3] : all >= 3.2 ? [1, 1.6, 0.8] : [1, 0.8, 0.6], o.w), n = Math.max(2, Math.round(all / u)), rs = u >= 2 ? 90 : 60; return { t: `${kmT(u)} × ${n}회 T 페이스 (${f(P)}/km), 사이 ${rs === 60 ? "1분" : "90초"} 조깅`, m: (n * u * P) / 60, km: n * u + ((n - 1) * rs) / 420, rest: ((n - 1) * rs) / 60 }; }, p: "힘들지만 버틸 수 있는 세기로. 마지막까지 같은 속도가 목표예요." },
    { nm: "템포런", go: (m, o) => { const P = o.R.T, M = Math.round(m); if (M < 10 || M > 44) return null; if (M <= 25) return { t: `T 페이스 ${M}분 지속 (${f(P)}/km)`, m: M, km: r1((M * 60) / P), rest: 0 }; const h = Math.round(M / 2); return { t: `${h}분 × 2회 T 페이스 (${f(P)}/km), 사이 3분 조깅`, m: h * 2, km: r1((h * 120) / P + 0.4), rest: 3 }; }, p: "'편하게 힘든' 속도로 쭉. 처음 3분은 일부러 살짝 느리게 들어가요.", e: "젖산 역치 향상 — 쉬지 않고 버티는 힘" },
    { nm: "역치 사다리", go: (m, o) => { const x = stairs([[3, 2, 1], [2, 1.6, 1.2, 0.8], [1.6, 1.2, 0.8], [1.2, 1, 0.8], [1, 0.8, 0.6], [2, 1.6, 1.2, 1, 0.6], [1.2, 0.8, 0.4], [3, 2, 1.6, 1]], (m * 60) / o.R.T, 0.12, o.R.T, 60, o); return x && { t: `T 페이스 ${stair(x.b)} (${f(o.R.T)}/km), 사이 1분 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "점점 짧아져요. 짧아져도 더 빨리 가지 말고 같은 속도로요.", e: "젖산 역치 향상 — 긴 것부터 끝내 마음이 편해요" },
    { nm: "오버언더 역치", lv: 5, key: 1, go: (m, o) => { const n = Math.round(m / 6); return n < 2 || n > 7 ? null : { t: `6분 × ${n}회 T 페이스 (${f(o.R.T)}/km), 사이 2분 조깅 — 1분씩 번갈아 5초 느리게 · 5초 빠르게`, m: n * 6, km: r1((n * 360) / o.R.T + ((n - 1) * 120) / 420), rest: (n - 1) * 2 }; }, p: "역치를 살짝 넘었다가 다시 내려와요. 느린 1분에 숨을 되찾는 게 목표예요.", e: "젖산이 쌓여도 달리면서 치우는 힘" },
    { nm: "언덕 역치", lv: 5, key: 1, out: 1, early: 1, go: (m, o) => { const n = Math.round(m / 3); return n < 3 || n > 10 ? null : { t: `오르막 3분 × ${n}회 T 페이스 노력, 사이 2분 30초 내려오며 조깅`, m: n * 3, km: r1((n * 180) / (o.R.T * 1.15) + ((n - 1) * 150) / 420), rest: (n - 1) * 2.5 }; }, p: "완만한 오르막에서. 속도는 느려져도 숨은 역치 세기 그대로예요.", e: "무릎 충격은 적게, 엉덩이·종아리 힘은 크게" },
  ];
  const RUN4N = [ // 노르웨이: 역치보다 3~6초 느리게, 짧게 쉬며 많이
    { nm: "역치 바로 아래 인터벌", go: (m, o) => { const P = o.R.T + 4.5, all = (m * 60) / P, L = o.short ? [0.4, 0.8, 0.6] : all >= 6 ? [1.6, 2, 1, 3] : all >= 3.2 ? [1, 1.6, 1.2] : [0.8, 1, 0.6], u = turn(L, o.w), n = Math.max(2, Math.round(all / u)), rs = u <= 0.6 ? 30 : 60; return { t: `${kmT(u)} × ${n}회 (T +3~6초/km: ${f(o.R.T + 3)}–${f(o.R.T + 6)}/km), 사이 ${rs === 60 ? "1분" : "30초"} 조깅`, m: (n * u * P) / 60, km: n * u + ((n - 1) * rs) / 420, rest: ((n - 1) * rs) / 60 }; }, p: "역치 바로 아래예요. 마지막 반복이 처음보다 힘들면 너무 빠른 거예요." },
    { nm: "역치 바로 아래 시간 반복", go: (m, o) => { const u = turn(m >= 24 ? [6, 8, 10] : m >= 12 ? [6, 4] : [3], o.w), n = Math.max(2, Math.round(m / u)), rs = u >= 10 ? 2 : 1; return { t: `${u}분 × ${n}회 (T +3~6초/km: ${f(o.R.T + 3)}–${f(o.R.T + 6)}/km), 사이 ${rs}분 조깅`, m: n * u, km: r1((n * u * 60) / (o.R.T + 4.5) + ((n - 1) * rs * 60) / 420), rest: (n - 1) * rs }; }, p: "거리 말고 시간으로. 속도가 조금 달라져도 숨의 세기만 똑같이요.", e: "피로는 적게, 역치 훈련량은 많이" },
    { nm: "역치 바로 아래 400m 반복", go: (m, o) => { const P = o.R.T + 4.5, n = Math.round((m * 60) / P / 0.4); return n < 6 || n > 25 ? null : { t: `400m × ${n}회 (T +3~6초/km: ${f(o.R.T + 3)}–${f(o.R.T + 6)}/km), 사이 30초 조깅`, m: (n * 0.4 * P) / 60, km: r1(n * 0.4 + ((n - 1) * 30) / 420), rest: (n - 1) / 2 }; }, p: "짧아도 빨리 뛰지 않는 게 핵심이에요. 처음 5개는 일부러 여유 있게요.", e: "다리 피로는 적게, 역치 속도는 많이" },
    { nm: "역치 바로 아래 사다리", go: (m, o) => { const P = o.R.T + 4.5, x = stairs([[3, 2, 1], [2, 1.6, 1.2, 0.8], [1.6, 1.2, 0.8], [1.2, 1, 0.8], [1, 0.8, 0.6], [0.8, 0.6, 0.4], [3, 2, 2, 1]], (m * 60) / P, 0.12, P, 60, o); return x && { t: `${stair(x.b)} (T +3~6초/km: ${f(o.R.T + 3)}–${f(o.R.T + 6)}/km), 사이 1분 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "점점 짧아져도 속도는 똑같이. 빨라지고 싶은 마음을 참는 날이에요.", e: "긴 것부터 끝내 끝까지 고르게" },
    { nm: "역치 바로 아래 언덕", key: 1, out: 1, early: 1, go: (m, o) => { const n = Math.round(m / 4); return n < 3 || n > 8 ? null : { t: `오르막 4분 × ${n}회 T 페이스보다 살짝 약한 노력, 사이 2분 30초 내려오며 조깅`, m: n * 4, km: r1((n * 240) / (o.R.T * 1.18) + ((n - 1) * 150) / 420), rest: (n - 1) * 2.5 }; }, p: "완만한 오르막에서 숨만 맞춰요. 느려 보여도 심장은 똑같이 일해요.", e: "충격은 적게, 역치와 다리 힘을 함께" },
  ];
  const RUN5I = [
    { nm: "VO2max 인터벌", go: (m, o) => { const P = o.R.I, u = turn(m >= 12 ? [1, 0.8, 1.2] : [0.6, 0.8, 0.4], o.w), n = clamp(Math.round((m * 60) / P / u), 3, 12); return { t: `${u * 1000}m × ${n}회 I 페이스 (${f(P)}/km), 사이 2분 조깅`, m: (n * u * P) / 60, km: n * u + ((n - 1) * 120) / 420, rest: (n - 1) * 2 }; }, p: "짧고 빠르게. 자세가 무너지면 바로 멈춰요." },
    { nm: "피라미드 인터벌", go: (m, o) => { const x = stairs([[0.4, 0.8, 1.2, 0.8, 0.4], [0.4, 0.6, 0.8, 0.6, 0.4], [0.6, 0.8, 1, 0.8, 0.6], [0.4, 0.8, 1, 1.2, 1, 0.8, 0.4], [0.2, 0.4, 0.6, 0.4, 0.2], [0.4, 0.8, 0.4]], (m * 60) / o.R.I, 0.12, o.R.I, 120, o); return x && { t: `I 페이스 ${stair(x.b)} (${f(o.R.I)}/km), 사이 2분 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "길어졌다가 다시 짧아져요. 가운데가 가장 힘드니 앞에서 아껴요.", e: "최대 산소 섭취량 향상 — 거리마다 페이스 감각도" },
    { nm: "3분 인터벌", go: (m, o) => { const n = Math.round(m / 3); return n < 3 || n > 10 ? null : { t: `3분 × ${n}회 I 페이스 (${f(o.R.I)}/km), 사이 2분 조깅`, m: n * 3, km: r1((n * 180) / o.R.I + ((n - 1) * 120) / 420), rest: (n - 1) * 2 }; }, p: "거리 말고 시간으로. 어디서든 할 수 있고, 마지막 1분에 자세를 지켜요.", e: "심장이 가장 세게 뛰는 시간을 늘려요" },
    { nm: "30-30 인터벌", lv: 5, go: (m, o) => { const n = Math.round(m / 0.5 / 2) * 2; if (n < 10 || n > 40) return null; const s = n >= 24 ? 2 : 1; return { t: `30초 × ${n}회 I 페이스 (${f(o.R.I)}/km), 사이 30초 조깅${s > 1 ? " (2세트로 나눠서, 세트 사이 3분)" : ""}`, m: n / 2, km: r1((n * 30) / o.R.I + ((n - 1) * 30) / 420), rest: (n - 1) / 2 + (s > 1 ? 2.5 : 0) }; }, p: "30초 빠르게, 30초 천천히. 전력이 아니라 끝까지 같은 속도로요.", e: "덜 지치면서 최대 산소 섭취량 근처에 오래 머물러요" },
    { nm: "사다리 인터벌", go: (m, o) => { const x = stairs([[1.2, 1, 0.8, 0.6, 0.4], [1, 0.8, 0.6, 0.4], [1.6, 1.2, 0.8, 0.4], [0.8, 0.6, 0.4], [1.2, 0.8, 0.4], [0.6, 0.4, 0.2]], (m * 60) / o.R.I, 0.12, o.R.I, 120, o); return x && { t: `I 페이스 ${stair(x.b)} (${f(o.R.I)}/km), 사이 2분 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "가장 긴 것부터 시작해요. 짧아질수록 자세에 더 집중해요.", e: "최대 산소 섭취량 향상 — 지친 뒤에도 빠른 발" },
    { nm: "1분 인터벌", go: (m, o) => { const n = Math.round(m); return n < 5 || n > 14 ? null : { t: `1분 × ${n}회 I 페이스 (${f(o.R.I)}/km), 사이 1분 조깅`, m: n, km: r1((n * 60) / o.R.I + ((n - 1) * 60) / 420), rest: n - 1 }; }, p: "1분만 집중하면 돼요. 처음 두 번은 몸풀기처럼 살짝 여유 있게요.", e: "빠른 속도에 부담 없이 익숙해져요" },
    { nm: "언덕 인터벌", key: 1, out: 1, early: 1, go: (m, o) => { const n = Math.round(m / 2); return n < 3 || n > 9 ? null : { t: `오르막 2분 × ${n}회 I 페이스 노력, 사이 2분 내려오며 조깅`, m: n * 2, km: r1((n * 120) / (o.R.I * 1.18) + ((n - 1) * 120) / 420), rest: (n - 1) * 2 }; }, p: "무릎을 들고 팔을 힘차게. 속도는 안 봐도 돼요.", e: "심장은 세게, 다리 충격은 적게" },
  ];
  const RUN5R = [
    { nm: "스피드 반복", go: (m, o) => { const P = o.R.R, u = turn([0.4, 0.2, 0.3], o.w), n = clamp(Math.round((Math.min(m, 14) * 60) / P / u), 4, 24); return { t: `${u * 1000}m × ${n}회 R 페이스 (${f(P)}/km), 사이 같은 거리 천천히 조깅`, m: (n * u * P) / 60, km: (2 * n - 1) * u, rest: ((n - 1) * u * o.R.E[1] * 1.12) / 60 }; }, p: "짧고 빠르게, 완전히 쉬고 다음. 자세가 무너지면 바로 멈춰요." },
    { nm: "스피드 사다리", go: (m, o) => { const x = stairs([[0.2, 0.3, 0.4, 0.3, 0.2], [0.2, 0.4, 0.6, 0.4, 0.2], [0.4, 0.3, 0.2], [0.2, 0.3, 0.2], [0.4, 0.3, 0.2, 0.2]], (Math.min(m, 14) * 60) / o.R.R, 0.15, o.R.R, "same", o); return x && { t: `R 페이스 ${stair(x.b)} (${f(o.R.R)}/km), 사이 같은 거리 천천히 조깅`, m: x.m, km: x.km, rest: x.rest }; }, p: "거리가 바뀌어도 속도는 똑같이. 달린 만큼 천천히 쉬어요.", e: "빠른 발놀림과 달리기 효율" },
    { nm: "스피드 세트", go: (m, o) => { const x = stairs([[0.2, 0.2, 0.4]], (Math.min(m, 14) * 60) / o.R.R, 0.15, o.R.R, "same", o); return x && x.b.s >= 2 ? { t: `R 페이스 ${stair(x.b)} (${f(o.R.R)}/km), 사이 같은 거리 천천히 조깅`, m: x.m, km: x.km, rest: x.rest } : null; }, p: "200m 두 번으로 속도를 만들고, 400m에서 그 속도를 지켜요.", e: "빠른 속도를 조금 더 길게 유지하는 힘" },
    { nm: "언덕 스피드", key: 1, out: 1, early: 1, go: (m, o) => { const n = Math.round(m / 0.75); return n < 5 || n > 12 ? null : { t: `오르막 45초 × ${n}회 (RPE 9), 사이 2분 내려오며 조깅`, m: n * 0.75, km: r1((n * 45) / (o.R.R * 1.2) + ((n - 1) * 120) / 420), rest: (n - 1) * 2 }; }, p: "짧은 언덕을 힘차게. 내려올 땐 충분히 쉬어요.", e: "스프린트 힘을 부상 위험 적게 키워요" },
  ];
  const BASE = { 3: ["M 페이스", RUN3], 4: ["역치", RUN4], N: ["노르웨이", RUN4N], I: ["인터벌", RUN5I], R: ["스피드", RUN5R] };
  // z = 존, m = 분, o = { R: 페이스, v: 순서 숫자, lv, ev: 목표, ph: 기간, nor, single: 하루에 이것 하나뿐인가, long: 롱런 안에 넣나, indoor }
  function runHard(z, m, o) {
    let key = z; if (z === 4 && o.nor) key = "N";
    if (z === 5) key = (o.ph === "r2" ? true : o.ph === "r3" ? false : o.ph === "r1" || o.ev === "5K" || o.ev === "sprint" ? o.v % 2 === 1 : o.v % 3 === 2) ? "R" : "I"; // 2단계는 스피드(R), 3단계는 인터벌(I), 나머지는 섞어서 (짧은 거리일수록 R을 자주)
    const [n, L] = BASE[key], late = ["r4", "peak"].includes(o.ph), w = Math.floor(Math.abs(o.v) / 2); // 대회가 가까우면 언덕 대신 평지에서 대회 속도로
    const ok = L.filter((k) => (o.lv || 5) >= (k.lv || 1) && !(k.key && !o.single) && !(k.out && o.indoor) && !(k.early && late) && !(o.long && k.nm === "M 페이스 교대주"));
    for (const k of fresh(order(ok, o.v), o.mem)) { const x = k.go(m, { R: o.R, w: shape(o.mem, k, o.v), short: o.nor === "short" }); if (x && Math.abs(x.m - m) <= Math.max(2.5, m * 0.16)) { note(o.mem, k); return Object.assign(x, { n, nm: k.nm, p: k.p, e: k.e }); } }
    const k = L[0], x = k.go(m, { R: o.R, w, short: o.nor === "short" }); return Object.assign(x, { n, nm: k.nm, p: k.p, e: k.e });
  }

  // ════════════════════ 🚴 자전거 ════════════════════
  // 구간 값: [분, FTP %, 끝 % (서서히 바뀔 때, 아니면 0), rpm]. 편한 날 go(mid) → 워밍업·쿨다운을 뺀 구간들
  const reps = (mid, one, seg, pad) => { const n = Math.floor(mid / one), left = h5(mid - n * one); return n < 2 ? null : [...(left >= 1 ? [{ m: left, p: pad }] : []), seg(n)]; };
  const BIKE_R = [
    { nm: "회복 라이딩", calm: 1, go: (mid) => [{ m: mid, p: 52 }], p: "숨이 차지 않게. 페달만 가볍게 돌려요.", e: "혈류를 늘려 회복을 앞당겨요" },
    { nm: "회복 라이딩 + 다리 깨우기", min: 20, wu: [39, 60], cd: [50, 39], go: (mid) => { const n = Math.floor((mid - 5) / 5), x = h5(mid - n * 5); return [{ m: x, p: 50 }, { r: n, on: [1, 70], off: [4, 50] }]; }, p: "4분은 아주 가볍게, 1분만 살짝 힘을 줘요. 힘든 날 전날에 좋아요.", e: "다리를 깨우되 피로는 남기지 않아요" },
    { nm: "오르내림 회복 라이딩", min: 24, wu: [30, 58], cd: [45, 30], go: (mid) => { // 오르막 계단 → 짧은 물결 → 다시 계단
      const UP = [[3, 45], [3, 50], [3, 55], [3, 59], [3, 64], [4, 45]]; if (mid < 43) { const n = Math.floor((mid - 19) / 2); return n < 2 ? null : [{ r: 1, seq: UP }, { r: n, on: [40 / 60, 55], off: [80 / 60, 45] }, ...(mid - 19 - n * 2 >= 0.5 ? [{ m: h5(mid - 19 - n * 2), p: 45 }] : [])]; }
      const n = clamp(Math.floor((mid - 39) / 2), 2, 8), x = h5(mid - 39 - n * 2); return n < 2 ? null : [...(x >= 0.5 ? [{ m: x, p: 45 }] : []), { r: 1, seq: UP }, { r: n, on: [40 / 60, 55], off: [80 / 60, 45] }, { r: 1, seq: [[4, 45], ...UP.slice(1)] }]; }, p: "힘을 조금씩 올렸다가 내려요. 밀지 말고 페달에 리듬만 실어요.", e: "지루하지 않게 다리를 풀어요" },
    { nm: "부드러운 회복 라이딩", calm: 1, max: 32, wu: [35, 50], cd: [50, 35], cdm: 10, go: (mid) => [{ m: mid, p: 50 }], p: "천천히 올리고 천천히 내려요. 시간이 없는 날에도 딱 좋아요.", e: "훈련 효과가 몸에 자리 잡게 도와요" },
    { nm: "빠른 발 회복 라이딩", min: 12, calm: 1, go: (mid) => reps(mid, 4, (n) => ({ r: n, on: [1, 52, 0, 105], off: [3, 50, 0, 88] }), 50), p: "가벼운 기어로 1분만 빠르게 돌려요. 엉덩이가 튀면 조금 늦춰요.", e: "힘은 안 쓰고 페달링만 부드럽게" },
    { nm: "회전수 사다리 회복 라이딩", min: 12, calm: 1, go: (mid) => { const t = clamp(Math.floor((mid / 6) * 2) / 2, 2, 6), x = h5(mid - t * 6); return [{ r: 1, seq: [85, 90, 95, 100, 95, 90].map((c) => [t, 52, 0, c]) }, ...(x >= 0.5 ? [{ m: x, p: 50 }] : [])]; }, p: "힘은 그대로, 발만 점점 빠르게 갔다가 돌아와요.", e: "어떤 회전수에서도 편한 페달링" },
  ];
  const BIKE_E = [
    { nm: "지구력 라이딩", calm: 1, maf: "MAF 라이딩", go: (mid) => [{ m: mid, p: 68 }], p: "대화가 되는 강도. 빨리 가고 싶어도 참는 게 핵심이에요.", e: "심장·모세혈관·미토콘드리아 발달" },
    { nm: "파도 지구력 라이딩", min: 20, calm: 1, maf: "MAF 파도 라이딩", go: (mid) => reps(mid, 10, (n) => ({ r: n, on: [6, 72], off: [4, 62] }), 66), p: "6분은 살짝 힘 있게, 4분은 편하게. 둘 다 대화가 돼야 해요.", e: "오르내리는 길에서도 편하게 오래 타는 힘" },
    { nm: "회전수 사다리 지구력 라이딩", min: 14, calm: 1, maf: "MAF 회전수 사다리", go: (mid) => { const t = clamp(Math.floor((mid / 7) * 2) / 2, 2, 8), x = h5(mid - t * 7); return [{ r: 1, seq: [80, 85, 90, 95, 100, 95, 90].map((c) => [t, 68, 0, c]) }, ...(x >= 0.5 ? [{ m: x, p: 66 }] : [])]; }, p: "힘은 그대로 두고 발의 빠르기만 바꿔요. 나에게 가장 편한 회전수를 찾아보세요.", e: "다리와 심장이 힘을 나눠 쓰는 법" },
    { nm: "계단 지구력 라이딩", min: 14, maf: "MAF 계단 라이딩", go: (mid) => { const r = mid >= 48 ? 2 : 1, t = clamp(Math.floor((mid / (4 * r)) * 2) / 2, 3.5, 9), x = h5(mid - t * 4 * r); return [{ r, seq: [[t, 60], [t, 65], [t, 70], [t, 74]] }, ...(x >= 0.5 ? [{ m: x, p: 64 }] : [])]; }, p: "한 계단씩 천천히 올려요. 마지막 계단도 숨이 차면 안 돼요.", e: "뒤로 갈수록 힘을 내는 지구력" },
    { nm: "빠른 발 지구력 라이딩", min: 12, calm: 1, maf: "MAF 빠른 발 라이딩", go: (mid) => reps(mid, 6, (n) => ({ r: n, on: [2, 68, 0, 102], off: [4, 68, 0, 88] }), 66), p: "2분 동안 기어를 가볍게 하고 발을 빠르게. 힘(와트)은 그대로예요.", e: "부드러운 페달링, 다리 근육 피로 감소" },
    { nm: "두 덩이 지구력 라이딩", min: 24, calm: 1, maf: "MAF 두 덩이 라이딩", go: (mid) => { const a = h5((mid - 4) / 2), b = h5(mid - 4 - a); return [{ m: a, p: 68 }, { m: 4, p: 55 }, { m: b, p: 72 }]; }, p: "중간에 4분 쉬면서 물을 마셔요. 뒤 덩이는 조금 더 힘 있게요.", e: "긴 시간을 나눠서 편하게 채워요" },
    { nm: "묵직한 페달 지구력 라이딩", min: 20, lv: 3, firm: 1, go: (mid) => reps(mid, 10, (n) => ({ r: n, on: [5, 73, 0, 65], off: [5, 64, 0, 90] }), 66), p: "무거운 기어로 5분, 65rpm으로 꾹꾹. 무릎이 아프면 바로 가볍게 바꿔요.", e: "오르막에서 버티는 다리 힘" },
    { nm: "피라미드 지구력 라이딩", min: 18, maf: "MAF 피라미드 라이딩", go: (mid) => { const a = clamp(Math.floor((mid / 9) * 2) / 2, 2, 9), x = h5(mid - a * 9); return [{ r: 1, seq: [[a, 60], [a * 2, 67], [a * 3, 73], [a * 2, 67], [a, 60]] }, ...(x >= 0.5 ? [{ m: x, p: 60 }] : [])]; }, p: "가운데가 가장 길고 힘 있어요. 올라갈 때 서두르지 않아요.", e: "강도를 조절하며 오래 타는 힘" },
    { nm: "지구력 라이딩 + 10초 스퍼트", min: 25, lv: 4, hot: 1, firm: 1, go: (mid) => { const n = Math.min(8, Math.floor(mid / 5)), x = h5(mid - n * 5); return [...(x >= 1 ? [{ m: x, p: 68 }] : []), { r: n, on: [10 / 60, 150], off: [290 / 60, 68] }]; }, p: "10초만 온 힘으로, 나머지는 편하게. 지치지 않게 완전히 쉬어요.", e: "오래 타면서 순발력도 잃지 않아요" },
    { nm: "일어서기 지구력 라이딩", min: 14, lv: 3, go: (mid) => reps(mid, 6, (n) => ({ r: n, on: [1, 74, 0, 65], off: [5, 67, 0, 90] }), 66), p: "65rpm인 1분은 안장에서 일어서서. 손은 가볍게, 몸무게로 밟아요.", e: "엉덩이·허리를 풀고 언덕 자세를 익혀요" },
    { nm: "천천히 올리는 지구력 라이딩", min: 10, calm: 1, maf: "MAF 천천히 올리기", go: (mid) => [{ r: 1, seq: [[mid, 62, 74]] }], p: "아주 조금씩만 올라가요. 끝날 때도 대화가 되면 딱 맞아요.", e: "처음에 아끼고 끝까지 고르게 타는 힘" },
    { nm: "회전수 교대 지구력 라이딩", min: 10, calm: 1, maf: "MAF 회전수 교대", go: (mid) => reps(mid, 4, (n) => ({ r: n, on: [2, 68, 0, 80], off: [2, 68, 0, 98] }), 66), p: "2분은 묵직하게, 2분은 가볍게. 힘(와트)은 그대로 두고 기어만 바꿔요.", e: "길이 바뀌어도 편한 회전수를 찾는 감각" },
    { nm: "톱니 지구력 라이딩", min: 14, maf: "MAF 톱니 라이딩", go: (mid) => { const n = Math.max(2, Math.floor(mid / 7)), t = Math.min(10, Math.floor((mid / n) * 2) / 2), x = h5(mid - n * t); return [{ r: n, seq: [[t, 60, 74]] }, ...(x >= 0.5 ? [{ m: x, p: 62 }] : [])]; }, p: "천천히 올랐다가 툭 놓아요. 놓을 때 어깨와 손의 힘도 같이 풀어요.", e: "힘을 주고 빼는 리듬" },
    { nm: "두 봉우리 지구력 라이딩", min: 15, maf: "MAF 두 봉우리 라이딩", go: (mid) => { const a = clamp(Math.floor((mid / 5) * 2) / 2, 3, 15), x = h5(mid - a * 5); return [{ r: 1, seq: [[a, 62], [a, 73], [a, 65], [a, 73], [a, 62]] }, ...(x >= 0.5 ? [{ m: x, p: 60 }] : [])]; }, p: "낮은 언덕 두 개를 넘는다고 생각해요. 두 번째도 첫 번째와 같은 힘으로요.", e: "쉬었다가 다시 힘을 내는 지구력" },
    { nm: "낮은 자세 지구력 라이딩", min: 16, calm: 1, maf: "MAF 낮은 자세 라이딩", go: (mid) => reps(mid, 8, (n) => ({ r: n, on: [5, 70, 0, 90], off: [3, 62, 0, 90] }), 64), p: "5분은 몸을 낮추고, 3분은 편하게 세워요. 허리가 아프면 바로 세워요.", e: "바람을 덜 받는 자세에 익숙해져요" },
  ];
  const minZ = (segs) => { const z = [0, 0, 0, 0, 0], T = B().total(segs); B().zones(segs).forEach((p, i) => { z[Math.min(4, i)] += (p * T) / 100; }); return z; };
  const set = (n, seg, gap) => Array.from({ length: n }, (_, i) => (i ? [gap, seg] : [seg])).flat();
  // 힘든 날: 존 하나를 약 m분 (o = { w, nor, lv })
  const BIKE3 = [
    { nm: "템포 훈련", base: 1, go: (m, o) => { const u = m >= 24 ? turn([12, 15, 10], o.w) : m >= 14 ? turn([8, 7], o.w) : m, n = Math.max(1, Math.round(m / u)); return [n > 1 ? { r: n, on: [u, turn([84, 86, 82], o.w)], off: [3, 60] } : { m: Math.round(m), p: 84 }]; }, p: "조금 숨차지만 일정하게. 짧은 문장은 말할 수 있어야 해요." },
    { nm: "스윗스팟 훈련", go: (m, o) => { const u = m >= 24 ? turn([10, 8, 12], o.w) : m >= 14 ? 8 : 6, n = Math.round(m / u); return n < 2 ? null : [{ r: n, on: [u, 89], off: [3, 58] }]; }, p: "역치보다 살짝 아래, 가장 효율 좋은 세기예요. 꾹 참고 일정하게요.", e: "적은 피로로 FTP를 끌어올려요" },
    { nm: "템포 파도", go: (m) => { const n = Math.round(m / 10); return n < 1 ? null : [{ r: n, seq: [[3, 79], [2, 88], [3, 79], [2, 88], [3, 58]] }]; }, p: "3분은 눌러 타고 2분은 조금 더. 내려올 때 숨을 고르는 연습이에요.", e: "속도가 바뀌는 길에서 버티는 힘" },
    { nm: "묵직한 템포", lv: 3, go: (m, o) => { const u = turn([6, 5, 8], o.w), n = Math.round(m / u); return n < 2 ? null : [{ r: n, on: [u, 84, 0, 65], off: [3, 58, 0, 90] }]; }, p: "무거운 기어로 65rpm. 상체는 가만히, 다리로만 밟아요.", e: "언덕을 오르는 다리 힘" },
    { nm: "계단 템포", go: (m) => { const n = Math.round(m / 12); return n < 1 ? null : [{ r: n, seq: [[4, 78], [4, 83], [4, 88], [3, 58]] }]; }, p: "4분마다 한 계단씩 올려요. 마지막 계단까지 페달을 부드럽게요.", e: "지친 뒤에 더 힘을 내는 연습" },
    { nm: "긴 템포", go: (m) => (m < 15 || m > 45 ? null : [{ m: Math.round(m), p: 81 }]), p: "쉬지 않고 한 번에. 물은 타면서 마셔요.", e: "끊기지 않는 집중력과 근지구력" },
    { nm: "템포 피라미드", go: (m) => { const a = h5(m / 23 * 3), b = h5(m / 23 * 5), c = h5(m / 23 * 7); return m < 16 || m > 46 ? null : [{ r: 1, seq: [[a, 80], [2, 58], [b, 84], [2, 58], [c, 87], [2, 58], [b, 84], [2, 58], [a, 80]] }]; }, p: "길어질수록 조금 더 세게, 다시 짧아지며 편하게 내려와요.", e: "길이와 세기를 조절하는 감각" },
  ];
  // 사진으로 받은 Zwift 운동 모양 셋 (분만 그날 레벨에 맞게): 계단 3단 · 셔틀 · 오르내림
  const mcc = (a, b, c, n, room) => { const off = [9, 7, 5, 4].find((x) => (a + b + c + x) * n - x <= room) || 0; return !off || a < 1 || b < 1 || c < 1 ? null : [{ r: n - 1, seq: [[a, 100], [b, 111], [c, 125], [off, 59]] }, { r: 1, seq: [[a, 100], [b, 111], [c, 125]] }]; };
  const shut = (z4, z5, room) => { for (const s of [2, 3, 4]) { const n = Math.round(z4 / s / 1.5), a = h5(z5 / s); if (n < 3 || n > 8 || a < 2 || a > 5) continue; const S = { r: n, on: [1.5, 102], off: [0.75, 64] }, x = Array.from({ length: s }, (_, i) => [{ r: 1, seq: [...(i ? [[5, 50]] : []), [a, 109], [1, 50]] }, S]).flat(), T = B().total(x); if (T > room * 1.1 + 2) continue; return room - T >= 12 ? [{ r: 1, seq: [[1, 64], [1, 80], [1, 106], [2, 50], [4, 84], [3, 50]] }, ...x] : x; } return null; };
  const lump = (m, room) => { const n = clamp(Math.round(m / 18), 1, 3), t = clamp(h5(m / n / 9), 1.5, 2.5), S = [[65, 75], [75, 85], [85, 75], [75, 85], [85, 95], [95, 85], [85, 95], [95, 105], [105, 95], [95, 105]].map(([a, b]) => [t, a, b]).concat([[1, 105, 115]]), x = set(n, { r: 1, seq: S }, { m: 5, p: 41 }); return B().total(x) > room * 1.1 + 2 ? null : x; };
  const P3 = { p: "역치 → 숨 가쁘게 → 전력으로 한 계단씩. 레이스 막판처럼 점점 세져요.", e: "마지막 승부에서 버티는 힘과 FTP" }, PS = { p: "먼저 세게 밟아 다리를 무겁게 만들고, 짧은 반복으로 그걸 풀어내요.", e: "젖산을 견디고 다시 쓰는 힘" }, PL = { p: "힘이 계속 오르내려요. 숫자를 쫓지 말고 천천히 따라가듯 바꿔요.", e: "산길·대회처럼 쉴 틈 없이 바뀌는 강도에 적응" };
  const BIKE4 = [
    { nm: "역치 인터벌", base: 1, nor: 1, go: (m, o) => { const u = m >= 20 ? turn([8, 10, 6], o.w) : m >= 12 ? turn([6, 5], o.w) : 4, n = Math.max(2, Math.round(m / u)); return [{ r: n, on: [u, o.nor ? 92 : turn([97, 98, 100], o.w)], off: [u >= 8 ? 4 : 3, 55] }]; }, p: "힘들지만 버틸 수 있는 세기로. 마지막까지 같은 힘이 목표예요." },
    { nm: "오버언더 역치", go: (m) => { const n = Math.round(m / 9); return n < 1 ? null : [{ r: n, seq: [[2, 95], [1, 105], [2, 95], [1, 105], [2, 95], [1, 105], [4, 55]] }]; }, p: "역치를 살짝 넘었다가 바로 아래로. 아래 2분에서 숨을 되찾아요.", e: "젖산이 쌓여도 타면서 치우는 힘" },
    { nm: "역치 사다리", nor: 1, go: (m, o) => { const P = o.nor ? 92 : 97, a = h5((m * 3) / 15), b = h5(m / 3), c = h5((m * 7) / 15), S = o.w % 2 ? [a, b, c] : [c, b, a]; return m < 9 || c > 16 ? null : [{ r: 1, seq: [[S[0], P], [3, 55], [S[1], P], [3, 55], [S[2], P]] }]; }, p: "길이가 달라져도 힘은 똑같이. 가장 긴 구간에서 무너지지 않는 게 목표예요.", e: "긴 역치 구간에 익숙해져요" },
    { nm: "셔틀 역치", lv: 4, go: (m) => { const s = m >= 26 ? 3 : m >= 14 ? 2 : 1, n = Math.round(m / 1.5 / s); return n < 4 || n > 8 ? null : set(s, { r: n, on: [1.5, 102], off: [0.75, 64] }, { m: 5, p: 50 }); }, p: "1분 30초 힘차게, 45초만 살짝 풀어요. 쉬는 동안에도 페달을 놓지 않아요.", e: "젖산을 에너지로 다시 쓰는 힘" },
    { nm: "오르내림 물결 훈련", lv: 4, mix: 1, go: (m, o) => (m < 12 ? null : lump(m * 2, o.room)), ...PL },
    { nm: "계단 역치", go: (m) => { const n = Math.round(m / 8); return n < 1 ? null : [{ r: n, seq: [[3, 92], [3, 97], [2, 103], [4, 55]] }]; }, p: "3분·3분·2분, 뒤로 갈수록 조금씩 세게. 마지막 2분이 진짜예요.", e: "지친 뒤 한 번 더 미는 힘" },
    { nm: "짧은 휴식 역치", nor: 1, go: (m, o) => { const u = m >= 24 ? turn([6, 5], o.w) : m >= 15 ? 5 : 4, n = Math.round(m / u); return n < 2 || n > 9 ? null : [{ r: n, on: [u, o.nor ? 92 : 95], off: [1, 55] }]; }, p: "1분만 쉬고 바로 이어 가요. 처음 두 번이 쉬워야 끝까지 가요.", e: "쉬는 시간이 짧아도 지키는 힘" },
    { nm: "물결 역치", nor: 1, go: (m, o) => { const n = Math.round(m / 10), a = o.nor ? 91 : 94, b = o.nor ? 95 : 100; return n < 1 ? null : [{ r: n, seq: [[3, a], [2, b], [3, a], [2, b], [3, 55]] }]; }, p: "3분은 눌러 타고 2분은 살짝 더. 둘 사이에서 숨을 되찾아요.", e: "세기가 바뀌어도 흔들리지 않는 역치" },
    { nm: "묵직한 역치", lv: 5, nor: 1, go: (m, o) => { const u = m >= 15 ? 5 : 4, n = Math.round(m / u); return n < 2 ? null : [{ r: n, on: [u, o.nor ? 92 : 96, 0, 70], off: [3, 55, 0, 90] }]; }, p: "오르막을 오르듯 70rpm으로. 무릎이 아프면 기어를 가볍게 바꿔요.", e: "긴 언덕에서 버티는 힘" },
    { nm: "셔틀 인터벌", lv: 5, mix: 1, go: (m, o) => (m < 12 ? null : shut(m, 4, o.room)), ...PS },
    { nm: "긴 역치 인터벌", nor: 1, go: (m, o) => { const u = Math.round(m / 2); return u < 10 || u > 20 ? null : [{ r: 2, on: [u, o.nor ? 91 : 95], off: [5, 55] }]; }, p: "두 번만 길게. 첫 번째를 아껴야 두 번째가 버텨져요.", e: "FTP를 올리는 가장 기본 훈련" },
  ];
  const BIKE5 = [
    { nm: "VO2max 인터벌", base: 1, go: (m, o) => { const u = m >= 9 ? turn([3, 2], o.w) : turn([2, 1.5], o.w), n = Math.max(3, Math.round(m / u)); return [{ r: n, on: [u, u >= 3 ? 113 : 117], off: [u, 55] }]; }, p: "짧고 세게. 마지막까지 같은 힘으로 버텨요." },
    { nm: "30-30 인터벌", go: (m) => { const all = Math.round(m * 2), s = all >= 27 ? 3 : all >= 15 ? 2 : 1, n = Math.round(all / s); return n < 8 || n > 14 ? null : set(s, { r: n, on: [0.5, 118], off: [0.5, 55] }, { m: 4, p: 55 }); }, p: "30초 세게, 30초 가볍게. 전력이 아니라 끝까지 같은 힘으로요.", e: "덜 지치면서 숨이 가장 찬 시간을 늘려요" },
    { nm: "3단 계단 인터벌", lv: 4, mix: 1, go: (m, o) => { const n = m >= 15 ? 3 : 2, a = h5(m / 2 / n); return mcc(a, a, a, n, o.room); }, ...P3 },
    { nm: "계단 인터벌", go: (m) => { const n = Math.round(m / 3); return n < 3 ? null : [{ r: n, seq: [[1, 108], [1, 113], [1, 119], [3, 55]] }]; }, p: "1분마다 한 계단씩 올려요. 마지막 1분에 자세가 흔들리지 않게요.", e: "마지막에 더 세게 미는 힘" },
    { nm: "피라미드 인터벌", go: (m) => { const n = Math.round(m / 9); return n < 1 ? null : [{ r: n, seq: [[1, 118], [1, 55], [2, 115], [2, 55], [3, 111], [3, 55], [2, 115], [2, 55], [1, 118], [4, 55]] }]; }, p: "1·2·3·2·1분. 가운데 3분이 고비니 앞에서 아껴요.", e: "최대 산소 섭취량 향상" },
    { nm: "4분 인터벌", lv: 5, go: (m) => { const n = Math.round(m / 4); return n < 3 || n > 6 ? null : [{ r: n, on: [4, 109], off: [3, 55] }]; }, p: "4분을 끝까지 같은 힘으로. 첫 번째가 조금 쉬우면 딱 맞아요.", e: "최대 산소 섭취량을 올리는 대표 훈련" },
    { nm: "40-20 인터벌", lv: 5, go: (m) => { const all = Math.round((m * 60) / 40), s = all >= 24 ? 3 : all >= 13 ? 2 : 1, n = Math.round(all / s); return n < 7 || n > 12 ? null : set(s, { r: n, on: [40 / 60, 116], off: [20 / 60, 55] }, { m: 4, p: 55 }); }, p: "40초 세게, 20초 숨 고르기. 쉬는 시간이 짧은 게 핵심이에요.", e: "덜 회복된 채로 다시 미는 힘" },
    { nm: "1분 전력 반복", lv: 6, go: (m) => { const n = Math.round(m); return n < 4 || n > 9 ? null : [{ r: n, on: [1, 125], off: [3, 50] }]; }, p: "1분 온 힘으로, 3분은 거의 놀듯이. 개수보다 힘이 먼저예요.", e: "짧은 언덕·추격에서 터지는 힘" },
  ];
  // 두 존을 함께 채우는 날 (z = {3,4,5: 분})
  const BIKE2 = [
    { nm: "3단 계단 인터벌", on: "45", go: (z, o) => { const n = clamp(Math.round((z[4] + z[5]) / 9), 2, 4); return mcc(h5(z[4] / n), h5(z[5] / 2 / n), h5(z[5] / n - h5(z[5] / 2 / n)), n, o.room); }, ...P3 },
    { nm: "셔틀 인터벌", on: "45", go: (z, o) => shut(z[4], z[5], o.room), ...PS },
    { nm: "오르내림 물결 훈련", on: "34", go: (z, o) => lump(z[3] + z[4], o.room), ...PL },
    { nm: "템포와 역치 물결", on: "34", go: (z) => { const n = clamp(Math.round((z[3] + z[4]) / 12), 1, 5), a = h5(z[3] / n / 2), b = h5(z[4] / n / 2); return a < 1 || b < 1 ? null : [{ r: n, seq: [[a, 84], [b, 98], [a, 84], [b, 98], [4, 55]] }]; }, p: "눌러 타다가 역치로, 다시 눌러 타기. 쉬지 않고 이어 가요.", e: "강도가 바뀌어도 무너지지 않는 다리" },
    { nm: "템포 속 가속", on: "35", go: (z) => { const n = clamp(Math.round(z[5] / 2), 2, 8), a = h5(z[3] / n / 2); return a < 1.5 || a > 8 ? null : [{ r: n, seq: [[a, 84], [1, 115], [a, 84], [1, 115], [3, 55]] }]; }, p: "템포로 달리다 1분 치고 나가고, 다시 템포로 돌아와요.", e: "그룹 라이딩·대회에서 따라붙는 힘" },
  ];
  // o = { v, lv, nor, room: 워밍업·쿨다운을 뺀 시간(분), long } → { segs, nm, p, e } (맞는 게 없으면 null → mix.js의 기본 모양)
  function bikeHard(z, o) {
    if (!B()) return null; const ks = [3, 4, 5].filter((k) => z[k] > 0);
    const fits = (segs, mix) => { const t = minZ(segs), T = B().total(segs); return T <= o.room * 1.06 + 1 && ks.every((k) => Math.abs(t[k - 1] - z[k]) <= Math.max(3, z[k] * 0.25)) && (mix || [3, 4, 5].every((k) => ks.includes(k) || t[k - 1] <= (k === 3 ? 6 : k === 4 ? 2 : 2.5))); }; // mix = 여러 강도가 섞인 종류 (더 한 분은 mix.js가 다음 주에서 빼요)
    if (ks.length === 1) {
      const L = ({ 3: BIKE3, 4: BIKE4, 5: BIKE5 })[ks[0]].filter((k) => o.lv >= (k.lv || 1) && !(o.nor && ks[0] === 4 && !k.nor) && !(o.long && /긴 템포|피라미드/.test(k.nm)));
      for (const k of fresh(order(L, o.v), o.mem)) { const segs = k.go(z[ks[0]], { w: shape(o.mem, k, o.v), nor: o.nor, room: o.room }); if (segs && fits(segs, k.mix)) { note(o.mem, k); return { segs, nm: k.nm, base: k.base, p: k.p, e: k.e }; } }
      return null;
    }
    if (ks.length !== 2 || o.nor || o.long || o.v % 3 === 0) return null; // 세 번에 한 번은 두 가지를 따로 이어서
    for (const k of fresh(order(BIKE2.filter((x) => x.on === ks.join("")), o.v), o.mem)) { const segs = k.go(z, { room: o.room }); if (segs && fits(segs, 1)) { note(o.mem, k); return { segs, nm: k.nm, p: k.p, e: k.e }; } }
    return null;
  }
  // 존 하나짜리 구간 (두 가지를 이어서 하는 날): 무엇이든 한 가지
  function bikePart(k, m, o) { const L = ({ 3: BIKE3, 4: BIKE4, 5: BIKE5 })[k].filter((x) => !x.mix && o.lv >= (x.lv || 1) && !(o.nor && k === 4 && !x.nor)); for (const x of fresh(order(L, o.v), o.mem)) { const s = x.go(m, { w: shape(o.mem, x, o.v), nor: o.nor }); if (s && Math.abs(minZ(s)[k - 1] - m) <= Math.max(2.5, m * 0.2)) { note(o.mem, x); return s; } } return L[0].go(m, { w: shape(o.mem, L[0], o.v), nor: o.nor }); }

  // ════════════════════ 🏊 수영 · 편한 날 ════════════════════
  // go(m1) → [반복 거리, 휴식 초, 뒤에 붙는 글, 장비]. 메인 거리(m1)는 그대로 두고 내용만 바꿔요
  const u4 = (m, L) => L.find((u) => m >= u * 2) || 50, HO = (a, b) => `[홀=${a} (z2), 짝=${b} (z2)]`;
  const SWIM_E = [
    { nm: "", calm: 1 }, // 엔진이 짠 모양 그대로 (피라미드·사다리·논스톱이면 이름에 적어 줘요)
    { nm: "호흡 연습", min: 100, calm: 1, go: (m) => [u4(m, [100, 50]), 15, "(z2) — 25m마다 3번 · 5번 저을 때 한 번 숨쉬기 (힘들면 3번만)"], p: "숨을 참는 게 아니라 천천히 내쉬는 연습이에요. 물속에서 계속 뱉어요.", e: "양쪽 호흡과 여유 있는 숨" },
    { nm: "스트로크 줄이기", min: 100, calm: 1, go: () => [50, 15, "(z2) — 25m에 몇 번 젓는지 세고, 같은 속도로 1번씩 줄여 보기"], p: "빨리 젓지 말고 멀리 나가요. 숫자가 줄면 잘하고 있는 거예요.", e: "한 번 저을 때 더 멀리 — 힘을 아껴요" },
    { nm: "후반 가속", min: 200, go: (m) => [u4(m, [200, 100]), 20, "(z2) — 뒤 절반을 2~3초 앞당기기 (숨은 여유 있게)"], p: "앞 절반을 일부러 천천히. 뒤에서 빨라져도 숨은 편해야 해요.", e: "처음에 아끼는 페이스 조절" },
    { nm: "영법 섞기", min: 100, pool: 1, calm: 1, go: (m) => [u4(m, [100, 50]), 20, HO("자유형", "배영이나 평영")], p: "다른 영법으로 어깨를 쉬게 해요. 느려도 괜찮아요.", e: "안 쓰던 근육을 쓰고 어깨 부담을 나눠요" },
    { nm: "풀부이", min: 100, calm: 1, gear: "풀부이", z3: " · 풀부이 끼고", go: (m) => [u4(m, [100, 50]), 15, HO("풀부이 끼고", "그냥 자유형")], p: "풀부이를 끼면 다리가 떠요. 그 높이를 그냥 수영할 때도 지켜요.", e: "팔 힘과 물에 뜨는 자세" },
    { nm: "짧은 휴식", min: 200, go: (m) => [u4(m, [100, 50]), 10, "(z2) — 벽에서 10초만 쉬고 바로 출발"], p: "쉬는 시간이 짧으니 속도를 더 늦춰요. 마지막까지 같은 속도로요.", e: "쉬지 않고 오래 가는 힘" },
    { nm: "오리발", min: 100, gear: "오리발", calm: 1, go: (m) => [u4(m, [100, 50]), 15, HO("오리발 끼고 작은 킥", "오리발 빼고 그 느낌 그대로")], p: "무릎이 아니라 엉덩이에서 차요. 발목은 힘을 빼고요.", e: "발목이 부드러워지고 자세가 떠올라요" },
    { nm: "전방주시", min: 100, open: 1, calm: 1, go: (m) => [u4(m, [200, 100, 50]), 15, "(z2) — 25m마다 2번 눈만 살짝 내밀어 앞 보기"], p: "고개를 드는 게 아니라 눈만 내밀어요. 보고 바로 숨쉬기로 이어요.", e: "바다에서 똑바로 가는 힘" },
    { nm: "시간 맞추기", min: 200, calm: 1, z3: " — 같은 세기끼리는 같은 시간에 들어오기 (1초 안쪽으로)", go: (m) => [u4(m, [100, 50]), 15, "(z2) — 모든 반복을 같은 시간에 들어오기 (1초 안쪽으로)"], p: "첫 번째를 가장 느리게. 시계를 보기 전에 몇 초일지 먼저 맞혀 봐요.", e: "시계 없이도 아는 속도 감각" },
    { nm: "자세 점검", min: 200, calm: 1, z3: " — 한 번에 하나씩: 머리 낮게 → 팔꿈치 높게 → 몸통 돌리기 → 작은 킥", go: (m) => [u4(m, [100, 50]), 15, "(z2) — 한 번에 하나씩: 머리 낮게 → 팔꿈치 높게 → 몸통 돌리기 → 작은 킥"], p: "네 가지를 돌아가며 하나만 생각해요. 나머지는 잊어도 돼요.", e: "지쳐도 무너지지 않는 자세" },
  ];
  const SWIM_T = [ // 기술 세션: '기술' 세트(없는 짧은 날은 메인)를 한 가지에 집중 · 그래프가 읽도록 강도는 (z2)로
    { nm: "물잡기", calm: 1, t: "[홀=25m 주먹 쥐고 + 25m 손 펴고 (z2) · 짝=25m 앞 스컬링 + 25m 자유형 (z2)]", p: "손이 아니라 팔뚝 전체로 물을 밀어요. 팔꿈치는 높게요.", e: "같은 힘으로 더 멀리 나가요" },
    { nm: "킥", calm: 1, t: "[홀=25m 왼쪽 사이드킥 + 25m 오른쪽 사이드킥 (z2) · 짝=25m 킥 + 25m 자유형 (z2)]", p: "작게, 끊기지 않게 차요. 무릎이 많이 굽으면 멈추고 다시요.", e: "몸이 뜨고 옆으로 도는 힘" },
    { nm: "호흡", calm: 1, t: "[홀=25m 6킥 스위치 + 25m 자유형 (z2) · 짝=50m 3번 저을 때 한 번 숨쉬기 (z2)]", p: "고개를 드는 게 아니라 몸과 같이 돌아요. 한쪽 눈은 물속에 있어요.", e: "숨 쉴 때 가라앉지 않아요" },
    { nm: "글라이드", calm: 1, t: "[홀=50m 스트로크 수 세기 (z2) · 짝=50m 1번 적게 저어서 같은 시간에 (z2)]", p: "앞으로 뻗은 손을 잠깐 기다려요. 미끄러지는 느낌을 찾아요.", e: "적게 젓고 멀리 — 긴 거리가 쉬워져요" },
    { nm: "턴", calm: 1, pool: 1, t: "[홀=벽 밀고 10m 스트림라인 + 40m 자유형 (z2) · 짝=25m 벽에서 턴 연습 (z2)]", p: "벽을 민 뒤 두 팔을 귀 뒤에 붙이고 쭉 뻗어요.", e: "바퀴마다 1~2초를 공짜로 벌어요" },
    { nm: "한 팔", calm: 1, t: "[홀=25m 왼팔 + 25m 오른팔 (z2) · 짝=25m 캐치업 + 25m 자유형 (z2)]", p: "안 젓는 팔은 앞으로 뻗어 두고, 젓는 팔만 느껴요.", e: "좌우 균형과 팔 동작 하나하나" },
    { nm: "변속", t: "[홀=25m 천천히 + 25m 조금 힘 있게 (z2) · 짝=25m 조금 힘 있게 + 25m 천천히 (z2)]", p: "속도를 바꿔도 자세는 그대로. 힘을 줄 때 물이 헛돌지 않게요.", e: "속도를 바꾸는 감각" },
    { nm: "손끝 스치기", calm: 1, t: "[홀=25m 핑거팁 드래그 + 25m 자유형 (z2) · 짝=50m 팔꿈치를 높게 들고 자유형 (z2)]", p: "손끝이 물 위를 살짝 스치게. 팔이 아니라 팔꿈치를 들어요.", e: "어깨에 무리 없는 팔 돌리기" },
    { nm: "몸통 돌리기", calm: 1, t: "[홀=25m 10/10 킥 + 25m 자유형 (z2) · 짝=50m 배꼽까지 좌우로 돌리며 자유형 (z2)]", p: "팔이 아니라 배꼽이 먼저 돌아요. 머리는 가만히 있고요.", e: "팔 힘을 아끼고 온몸으로 나가요" },
    { nm: "타이밍", calm: 1, t: "[홀=25m 캐치업 + 25m 자유형 (z2) · 짝=50m 앞손을 1초 기다렸다 젓기 (z2)]", p: "두 손이 앞에서 만날 때까지 기다려요. 급하면 숨이 먼저 차요.", e: "끊기지 않고 미끄러지는 수영" },
  ];
  // 힘든 날 (k = 존, want = 채울 m, o = { v, w, room, sec: 100m당 초, tri(바다·철인3종) }) → { t: 글, hi: 강한 거리, m: 쓴 거리, tag, p, e, gear }
  const iv = (d, sec, rest) => { const t = Math.ceil(((d / 100) * sec + rest) / 5) * 5; return `@${Math.floor(t / 60)}'${String(t % 60).padStart(2, "0")}"`; };
  const PYR = [[50, 100, 150, 100, 50], [50, 100, 50], [100, 200, 100], [100, 200, 300, 200, 100], [50, 100, 200, 100, 50], [100, 200, 300, 400, 300, 200, 100], [100, 150, 200, 150, 100], [50, 75, 100, 75, 50]];
  const LAD = [[400, 300, 200, 100], [300, 200, 100], [200, 150, 100, 50], [150, 100, 50], [400, 200, 100], [200, 100, 50], [400, 300, 200, 100, 100], [100, 75, 50, 25]];
  const PYR5 = [[25, 50, 75, 50, 25], [25, 50, 100, 50, 25], [50, 100, 150, 100, 50], [25, 50, 75, 100, 75, 50, 25], [25, 50, 25]], LAD5 = [[100, 75, 50, 25], [75, 50, 25], [200, 100, 50, 50], [100, 50, 50]];
  const swStair = (word, P, rest) => (k, want, o) => { const b = best(P.filter((a) => o.pool50 !== 1 || a.every((x) => x % 50 === 0)), want, 0.15); if (!b) return null; const T = sum(b.a) * b.s; return T % 50 || T > o.room || sum(b.a) < 100 ? null : { t: `○${word} ${b.a.join("-")}m${b.s > 1 ? ` × ${b.s}세트 (세트 사이 1분)` : ""} (=${T}m × 1) 휴식 ${rest}초 (z${k})`, hi: T, m: T }; };
  const swSets = (u, per, rest, gap) => (k, want, o) => { const s = Math.round(want / (u * per)), T = s * u * per; return s < 2 || s > 6 || T > o.room ? null : { t: `○${u}m × ${s * per} ${iv(u, o.sec, rest)} = ${s}세트 × ${per}개, 세트 사이 ${gap} (z${k})`, hi: T, m: T }; };
  const swAlt = (u, rest) => (k, want, o) => { const n = Math.round(want / u) * 2; return n < 4 || n > 24 || n * u > o.room ? null : { t: `○${u}m × ${n} ${iv(u, o.sec + 5, rest)} [홀=(z${k}), 짝=(z2)]`, hi: (n * u) / 2, m: n * u }; };
  const swEven = (L, rest, tail, gear) => (k, want, o) => { const u = L.find((x) => want >= x * 3); if (!u) return null; const n = Math.round(want / u); return n * u > o.room || n > 30 ? null : { t: `○${u}m × ${n} ${iv(u, o.sec, rest)} (z${k})${tail || ""}`, hi: n * u, m: n * u, gear }; };
  const SWIM3 = [
    { tag: "세트", base: 1, p: "조금 숨차지만 일정하게. 짧은 문장은 말할 수 있어야 해요." },
    { tag: "피라미드", go: swStair("피라미드", PYR, 20), p: "길어졌다가 다시 짧아져요. 가장 긴 구간에서도 자세를 지켜요.", e: "거리가 바뀌어도 같은 속도를 지키는 감각" },
    { tag: "교대 세트", go: swAlt(100, 15), p: "홀수는 숨차게, 짝수는 편하게. 편한 100m에서 자세를 다시 잡아요.", e: "헤엄치면서 회복하는 힘" },
    { tag: "사다리", go: swStair("사다리", LAD, 20), p: "긴 것부터 끝내고 점점 짧게. 짧아질수록 조금씩 힘을 더해요.", e: "지친 뒤에도 속도를 지키는 힘" },
    { tag: "짧은 휴식 세트", go: swEven([100, 50], 8), p: "쉬는 시간이 거의 없어요. 처음 두 번은 일부러 느리게요.", e: "쉬지 않고 버티는 힘" },
    { tag: "풀부이 세트", go: swEven([200, 100, 50], 15, " · 풀부이 끼고", "풀부이"), p: "팔로만 물을 밀어요. 몸이 좌우로 흔들리지 않게 배에 힘을 줘요.", e: "당기는 힘과 어깨 지구력" },
  ];
  const SWIM4 = [
    { tag: "세트", base: 1, nor: 1, p: "힘들지만 버틸 수 있는 속도로. 마지막까지 같은 시간에 들어와요." },
    { tag: "묶음 세트", nor: 1, go: (k, want, o) => (want >= 800 ? swSets(100, 4, 10, "1분") : swSets(50, 4, 10, "1분"))(k, want, o), p: "짧게 쉬며 4개를 이어 가고, 세트 사이에만 길게 쉬어요.", e: "긴 거리를 같은 속도로 나눠 헤엄쳐요" },
    { tag: "변속 세트", go: (k, want, o) => { const u = want >= 1000 ? 200 : 100, n = Math.round(want / u); return n < 3 || n * u > o.room ? null : { t: `○${u}m × ${n} ${iv(u, o.sec, 20)} (z4) — 앞 절반은 2초 느리게, 뒤 절반은 2초 빠르게`, hi: n * u, m: n * u }; }, p: "역치 위아래를 오가요. 뒤 절반에서 팔이 빨라져도 길게 저어요.", e: "마지막에 속도를 올리는 힘" },
    { tag: "피라미드", nor: 1, go: swStair("피라미드", PYR, 15), p: "가운데가 고비예요. 모든 구간을 같은 속도로 맞춰요.", e: "역치 속도 감각" },
    { tag: "사다리", nor: 1, go: swStair("사다리", LAD, 15), p: "긴 구간을 먼저. 짧아져도 갑자기 빨라지지 않게요.", e: "역치 속도로 오래 버티는 힘" },
    { tag: "짧은 휴식 세트", nor: 1, go: swEven([100, 50], 10), p: "10초만 쉬어요. 시간이 밀리기 시작하면 거기서 끝내요.", e: "쉬는 시간이 짧아도 지키는 속도" },
    { tag: "풀부이 세트", go: swEven([200, 100, 50], 15, " · 풀부이 끼고", "풀부이"), p: "다리를 쉬게 하고 팔에 집중해요. 팔꿈치는 높게요.", e: "당기는 힘으로 역치를 끌어올려요" },
  ];
  const SWIM5 = [
    { tag: "세트", base: 1, p: "짧고 빠르게. 자세가 무너지면 바로 멈춰요." },
    { tag: "변속 세트", go: swAlt(50, 20), p: "홀수는 온 힘으로, 짝수는 아주 편하게. 편한 50m에서 완전히 풀어요.", e: "빠른 속도와 회복을 오가는 힘" },
    { tag: "피라미드", go: swStair("피라미드", PYR5, 30), p: "25m는 전력, 길어질수록 살짝 아껴요.", e: "거리마다 다른 스피드 감각" },
    { tag: "묶음 세트", go: (k, want, o) => (want >= 400 ? swSets(50, 4, 25, "2분") : swSets(25, 4, 20, "1분"))(k, want, o), p: "4개를 빠르게 묶고 세트 사이에 충분히 쉬어요.", e: "속도를 떨어뜨리지 않고 반복하는 힘" },
    { tag: "사다리", go: swStair("사다리", LAD5, 30), p: "짧아질수록 더 빠르게. 마지막 25m는 자세를 지키며 전력으로요.", e: "마지막 스퍼트" },
  ];
  function swimHard(k, want, o) { // 맞는 게 없으면 null → mix.js의 기본 반복
    const L = ({ 3: SWIM3, 4: SWIM4, 5: SWIM5 })[k].filter((x) => !(o.nor && k === 4 && !x.nor));
    for (const x of fresh(order(L, o.v), o.mem)) { if (x.base) { const w = shape(o.mem, x, o.v); note(o.mem, x); return { base: 1, tag: x.tag, p: x.p, w }; } const r = x.go(k, want, o); if (r && Math.abs(r.hi - want) <= Math.max(75, want * 0.2)) { note(o.mem, x); return Object.assign(r, { tag: x.tag, p: x.p, e: x.e }); } }
    return null;
  }

  // ════════════════════ 편한 날 고르기 ════════════════════
  // o = { a: 주 번호, n: 이번 주 그 갈래의 날 수, j: 그중 몇 번째, min: 메인 분(수영은 m), lv, hot: Z5가 있는 레벨인가, calm: 편한 것만, before: 내일이 힘든 날인가, after: 어제가 힘든 날이었나, indoor, open, mem: 언제 무엇을 했나 }
  // put(종류) = 그 종류로 써 보기 (안 맞으면 false → 다음 것). 가장 오래 안 한 것부터
  function pick(L, o, put) {
    const S = L.filter((k) => o.lv >= (k.lv || 1) && !(k.hot && !o.hot) && !(k.out && o.indoor) && !(k.open && !o.open) && !(k.pool && o.open)), n = S.length, s = (Math.abs(o.a) * Math.max(1, o.n) + o.j) % n;
    const ok = (k) => o.min >= (k.min || 0) && o.min <= (k.max || 1e9) && !(o.calm && !k.calm) && !(o.after && ((k.hot && !k.eve) || k.firm)) && !(o.before && k.firm) && !(k.eve && !o.before);
    for (const k of fresh(S.map((_, i) => S[(s + i) % n]).filter(ok), o.mem)) if (put(k) !== false) { note(o.mem, k); return k; }
    put(L[0]); return L[0];
  }
  TS.kinds = { RUN_E, RUN_R, RUN_M, RUN_L, RUN_LM, RUN3, RUN4, RUN4N, RUN5I, RUN5R, BIKE_R, BIKE_E, BIKE3, BIKE4, BIKE5, BIKE2, SWIM_E, SWIM_T, SWIM3, SWIM4, SWIM5, runHard, runLong, finMin, bikeHard, bikePart, swimHard, pick, iv, turn };
})();
