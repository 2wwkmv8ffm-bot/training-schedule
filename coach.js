// 🧑‍🏫 코치 — AI·서버 없이 앱 안에서 코칭 규칙으로 답해요 (비용 0원)
// 내 페이스·FTP·CSS·심박, 이번 주 달력, 최근 2주 기록을 보고
//  ① 질문에 주제별로 답하고  ② 오늘 훈련의 강도를 바꿔요.
(function () {
  const TS = window.TS;
  const { db, iso, addDays, mondayOf, escapeHtml: esc } = TS;
  const ICO = TS.ICO || {}; // 무채색 라인 아이콘 (hub.js에서 먼저 등록돼요)
  const ico = (k) => (ICO[k] ? `<span class="cg-ic">${ICO[k]}</span>` : "");
  const HIST_KEY = "zone.coachChat";
  let hist = [];
  try { hist = JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); } catch (e) { hist = []; }
  const saveHist = () => { try { localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(-30))); } catch (e) { /* 무시 */ } };

  const mmss = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "-");
  const r1 = (x) => Math.round(x * 10) / 10;
  const HARD = /\b(T|I|R|M|T−|SS|Z4|Z5|Z6–7|VO2|CSS|CSS 롱|CSS\+|더블 T|레이스|테스트|언덕|파틀렉|지속주|E\+M|M 롱|근력|Z3)\b/;

  // ---------- 내 정보 모으기 ----------
  async function gather(dayIso) {
    const p = TS.getProfile ? TS.getProfile() : null;
    let c = null, plan = null;
    try { if (p) { plan = TS.E.buildPlan(p); c = plan.ctx; } } catch (e) { /* 무시 */ }
    let week = [];
    try {
      const mon = mondayOf(new Date((dayIso || iso(new Date())) + "T00:00:00"));
      const { data } = await TS.weekSessions(mon);
      week = data || [];
    } catch (e) { /* 무시 */ }
    let acts = [];
    try { acts = (await TS.listActivities()).filter((a) => Date.now() - new Date(a.started_at) < 14 * 864e5); } catch (e) { /* 무시 */ }
    return { p, c, plan, week, acts, today: iso(new Date()) };
  }
  const zoneOf = (s) => { const m = /\bZ(\d)/.exec((s.notes || "").split("\n")[0] || ""); return m ? +m[1] : null; };
  const isHard = (s) => (zoneOf(s) || 0) >= 4 || HARD.test(((s.notes || "").split("\n")[0] || "").split("·")[1] || "");
  const kmOf = (acts, sp, days) => acts.filter((a) => a.sport === sp && Date.now() - new Date(a.started_at) < days * 864e5).reduce((x, a) => x + (a.distance_m || 0), 0) / 1000;

  // ---------- 페이스·존 안내 ----------
  function paceLines(I) {
    const { c } = I, out = [];
    if (!c) return ["문진표를 먼저 작성하면 내 페이스·존을 계산해 드려요."];
    if (c.run) out.push(`🏃 달리기 (VDOT ${r1(c.run.vdot)})\n· E(이지) ${mmss(c.run.E[0])}–${mmss(c.run.E[1])}/km — 대화되는 속도, 주간 거리 대부분\n· M(마라톤) ${mmss(c.run.M)}/km\n· T(역치) ${mmss(c.run.T)}/km — 20분 템포·크루즈 인터벌\n· I(인터벌) ${mmss(c.run.I)}/km — 3~5분 반복\n· R(반복) ${mmss(c.run.R)}/km — 200~400m 짧게`);
    if (c.bike) { const f = c.bike.ftp, w = (a, b) => `${Math.round((f * a) / 100)}–${Math.round((f * b) / 100)}W`;
      out.push(`🚴 자전거 (FTP ${f}W)\n· Z2 지구력 ${w(56, 75)}\n· Z3 템포 ${w(76, 90)} · 스윗스팟 ${w(88, 93)}\n· Z4 역치 ${w(91, 105)}\n· Z5 VO2max ${w(106, 120)}`); }
    if (c.swim) { const s = c.swim.css; out.push(`🏊 수영 (CSS ${mmss(s)}/100m)\n· 지구력 ${mmss(s + 5)}–${mmss(s + 10)}/100m\n· CSS 세트 ${mmss(s)}/100m (휴식 15초)\n· 스피드 ${mmss(s - 6)}–${mmss(s - 3)}/100m`); }
    const H = c.H || {};
    if (H.lthrRun || H.maf) out.push(`❤️ 심박\n${H.lthrRun ? `· 달리기 LTHR ${H.lthrRun} → 쉬운 날은 ${Math.round(H.lthrRun * 0.85)} 이하\n` : ""}${H.maf ? `· MAF 상한 ${H.maf}` : ""}`.trim());
    if (!out.length) out.push("문진표에서 수영·자전거·달리기 수준을 고르면 페이스·파워를 계산해 드려요.");
    return out;
  }

  // ---------- 질문에 답하기 (주제별 규칙) ----------
  const TOPICS = [
    { k: "review", re: /평가|리뷰|점검|어때|어땠|잘하고|이번 ?주/, t: "이번 주 평가" },
    { k: "pace", re: /페이스|파워|존|zone|강도|심박|와트|ftp|css|vdot|몇 ?분/i, t: "내 페이스·존" },
    { k: "pain", re: /아파|아픈|통증|부상|무릎|발목|정강|아킬레스|허리|햄스트|종아리|발바닥|족저|어깨|고관절|엉덩/, t: "통증이 있어요" },
    { k: "sick", re: /감기|열이|기침|콧물|몸살|목이|인후|코로나|독감/, t: "감기 기운" },
    { k: "tired", re: /피곤|피로|지쳐|잠|수면|힘들|무거|컨디션/, t: "피곤해요" },
    { k: "race", re: /대회|레이스|시합|테이퍼|D-|디데이|마라톤 전/, t: "대회 준비" },
    { k: "food", re: /먹|보급|영양|젤|탄수|단백|물|수분|식단|카페인/, t: "보급·영양" },
    { k: "weather", re: /비 ?와|비 ?오|비가|더워|더위|추워|추위|날씨|미세먼지|실내|트레드밀|로라/, t: "날씨·실내" },
    { k: "missed", re: /못 ?했|놓쳤|빠졌|건너|밀렸|바빠|시간이 ?없|시간 ?부족|밖에 ?없/, t: "훈련을 놓쳤어요" },
    { k: "strength", re: /근력|웨이트|코어|스쿼트|보강|스트레칭|요가/, t: "보강 운동" },
    { k: "recover", re: /회복|쉬는 ?날|휴식|마사지|폼롤/, t: "회복" },
  ];
  function nextKey(I) {
    return I.week.find((s) => s.date >= I.today && !s.completed && isHard(s));
  }
  // ---------- 더 많은 주제 (먼저 확인해요) ----------
  const DOW = "일월화수목금토";
  const fmtT = (s) => TS.E.fmt(Math.round(s));
  const sessLine = (s) => {
    const z = zoneOf(s);
    const dist = ((s.notes || "").split("\n").find((l) => l.startsWith("목표: 권장 거리 ")) || "").replace("목표: 권장 거리 ", "");
    return `${s.date.slice(5).replace("-", "/")}(${DOW[new Date(s.date + "T00:00:00").getDay()]}) ${s.title.replace(/^.*?· /, "")}${z ? ` · Z${z}` : ""}${s.duration_min ? ` · ${s.duration_min}분` : ""}${dist ? ` · ${dist}` : ""}${s.completed ? " ✓" : ""}`;
  };
  const MORE = [
    { k: "postrace", re: /대회 ?(끝|후|뒤|마치)|끝나고.*(언제|다시)|회복 ?기간/, t: "대회 후 회복" },
    { k: "easy", re: /쉬운 ?날|천천히 ?뛰|80 ?\/ ?20|느리게 뛰|왜 ?(천천히|느리게)/, t: "왜 쉬운 날은 천천히?" },
    { k: "predict", re: /예측|예상 ?기록|몇 ?분.*(나올|가능)|기록.*(나올|가능)|가능할까/, t: "대회 기록 예측" },
    { k: "goal", re: /목표 ?(기록|페이스)|목표.*(현실|가능|무리)|서브 ?[34]|sub/i, t: "내 목표가 현실적인지" },
    { k: "level", re: /레벨|내 수준|몇 급|초보|중급|상급/, t: "내 레벨" },
    { k: "today", re: /오늘.*(훈련|뭐|운동)|내일.*(훈련|뭐|운동)|남은 훈련|이번 ?주 ?(일정|스케줄|계획)/, t: "오늘·내일 훈련" },
    { k: "taper", re: /테이퍼|조정기|대회 ?(2|두) ?주|대회 ?주간|대회 ?전 ?주/, t: "대회 2주 전 조정기" },
    { k: "carbo", re: /카보|로딩|글리코겐|대회 전 ?(식사|음식|뭐 먹)/, t: "카보로딩·대회 전 식사" },
    { k: "raceday", re: /당일|레이스 ?(전략|운영|페이스)|페이스 ?(전략|운영|조절)|출발.*(빠르|느리)|네거티브/, t: "대회 당일 전략" },
    { k: "workout", re: /^(?!.*페이스).*(인터벌|템포|역치|크루즈|vo2|롱런|lsd|파틀렉|언덕|스트라이드|R ?반복)/i, t: "훈련 종류 설명 (인터벌·템포·롱런)" },
    { k: "zone", re: /^(?!.*페이스).*(존|zone|심박 ?구간|최대 ?심박)/i, t: "심박 존" },
    { k: "form", re: /^(?!.*(자전거|수영|페달)).*(케이던스|자세|보폭|착지|팔치기|러닝 ?폼)/, t: "러닝 자세·케이던스" },
    { k: "shoes", re: /신발|러닝화|카본|운동화/, t: "러닝화" },
    { k: "swimtech", re: /호흡.*(수영|물)|수영.*(자세|호흡|느려|팔)|물 ?잡기|드릴|자유형/, t: "수영 기술" },
    { k: "bikeTech", re: /페달|자전거.*케이던스|ftp ?테스트|피팅|안장|파워미터/i, t: "자전거 기술·FTP" },
    { k: "brick", re: /브릭|바꿈터|트랜지션|\bt[12]\b/i, t: "브릭·바꿈터" },
    { k: "ow", re: /오픈 ?워터|바다|웻 ?슈트|사이팅/, t: "오픈워터" },
    { k: "overtrain", re: /과훈련|오버 ?트레이닝|정체|기록이 안|늘지 않|번아웃/, t: "기록 정체·과훈련" },
    { k: "comeback", re: /복귀|다시 시작|오래 쉬|쉬다가|공백|쉬었/, t: "쉬다가 복귀" },
    { k: "weight", re: /체중|다이어트|살 ?빼|살이|몸무게/, t: "체중 관리" },
    { k: "warm", re: /워밍업|준비 ?운동|쿨다운|정리 ?운동/, t: "워밍업·쿨다운" },
    { k: "doms", re: /근육통|알이 ?배|뭉쳤|다리가 ?무거/, t: "근육통" },
    { k: "cross", re: /크로스|다른 ?운동|등산|축구|헬스|필라테스/, t: "다른 운동과 같이 하기" },
    { k: "motiv", re: /동기|하기 ?싫|귀찮|의욕|꾸준/, t: "동기부여·꾸준함" },
    { k: "age", re: /나이|[456]0대|마스터즈/, t: "나이와 훈련" },
    { k: "breath", re: /숨이|호흡이|숨 ?쉬|옆구리/, t: "달릴 때 호흡·옆구리 통증" },
  ];
  async function answerMore(q, I) {
    const tp = MORE.find((x) => x.re.test(q));
    if (!tp) return null;
    const { p, c, plan, week } = I;
    const R = c && c.run;
    switch (tp.k) {
      case "postrace": {
        const races = ((p && p.races) || []).sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const r = races.find((x) => x.date && x.date <= I.today) || races[0];
        const n = r && TS.E.recoveryDays ? TS.E.recoveryDays(r, TS.E.sportKey(p.sport)) : 7;
        const rest = Math.max(1, Math.round(n * 0.25));
        return `🛌 대회 후 회복${r ? ` (${r.name || "대회"} ${r.event || ""})` : ""}\n· 회복 기간 약 ${n}일 — 처음 ${rest}일은 휴식·산책·아주 가벼운 조깅, 그 뒤 ${n - rest}일은 쉬운 강도만\n· 대략 '대회 거리 km ÷ 3일' 동안은 질 훈련 없이 (10K → 3일, 하프 → 7일, 풀 → 2주)\n· 다리가 가볍게 느껴져도 근육·힘줄은 아직 회복 중이에요 — 이때 다치기 쉬워요\n· 잠·단백질·탄수화물 충분히, 마사지·폼롤러는 2~3일 뒤부터 가볍게\n· 앱 계획에는 이 회복 기간이 자동으로 들어가 있어요 (대회 날짜 기준)`;
      }
      case "easy": return "🐢 왜 쉬운 날은 천천히?\n· 지구력의 바탕(미토콘드리아·모세혈관·지방 대사)은 Z2 쉬운 강도에서 가장 많이, 피로는 가장 적게 쌓여요\n· 쉬운 날을 조금 빨리 뛰면(회색 지대) 효과는 비슷한데 피로만 쌓여서, 정작 힘든 날(인터벌·템포)을 제대로 못 해요\n· 엘리트도 훈련의 약 80%를 쉬운 강도로 해요 (80/20 원칙)\n· 기준: 대화가 되는 속도, 최대심박의 60~70%, RPE 3~4\n· '너무 느린 것 같은데?' 싶으면 딱 맞는 거예요";
      case "predict": {
        if (!TS.predict) return "기록 예측 기능을 불러오지 못했어요.";
        const o = await TS.predict.compute();
        if (!o.rows) return "예측할 정보가 부족해요. 문진표에서 달리기 페이스를 고르거나 달리기 기록을 3회 이상 쌓아 주세요.";
        const lines = [`🔮 지금 예상 기록 (VDOT ${o.vdot.toFixed(1)} · 신뢰도 ${o.conf[0]})`, ...o.rows.map((r) => `· ${r.nm} ${fmtT(r.t)} (${fmtT(r.pace)}/km)`)];
        if (o.race) lines.push(`🏁 ${o.race.r.name || "목표 대회"}: ${fmtT(o.race.row.t)}${o.race.goal ? ` — 목표 ${fmtT(o.race.goal)} ${o.race.goal >= o.race.row.t ? "가능 ✅" : `까지 ${fmtT(o.race.row.t - o.race.goal)} 더 필요`}` : ""}`);
        lines.push("자세한 분석(방법별 계산·구간 기록표·주간 거리를 늘리면?)은 활동 탭 위 '🔮 기록 예측'에서 볼 수 있어요.");
        return lines.join("\n");
      }
      case "goal": {
        const f = plan && plan.feas;
        if (!f) return "목표 기록과 현재 최고기록을 넣으면 현실적인지 계산해 드려요. 나 → 목표 대회에서 적어 주세요.";
        const msg = { "이미 가능": "지금 기록으로도 충분해요 — 목표를 조금 올려도 돼요.", 현실적: "계획대로 꾸준히 하면 충분히 가능해요.", 도전적: "가능하지만 빠짐없이 훈련해야 해요. 질 훈련을 놓치지 마세요.", 무리: "이번 대회엔 무리예요. 중간 목표를 잡고 다음 대회에 도전하는 걸 추천해요.", "기간 미정": "대회 날짜를 넣으면 판단할 수 있어요." }[f.verdict];
        return `🎯 목표 판단: ${f.verdict}\n· 지금 VDOT ${f.now.toFixed(1)} → 목표 VDOT ${f.need.toFixed(1)} (${f.diff > 0 ? "+" : ""}${f.diff.toFixed(1)})\n· 목표 레이스 페이스 ${fmtT(f.pace)}/km\n${f.weeksLeft ? `· 보통 ${f.weeksNeed}주 필요 · 대회까지 ${f.weeksLeft}주\n` : ""}${msg}\n계획은 지금 기록 페이스로 시작해서 4주마다 VDOT을 올려 목표 페이스에 다가가요.`;
      }
      case "level": {
        const L = plan && plan.level;
        if (!L) return "문진표에서 수준을 고르거나 주간 거리를 넣으면 레벨(1~10)을 알려 드려요.";
        const Z = TS.mix ? TS.mix.recOf(TS.getProfile(), 0) : null;
        return `레벨 ${L.lv}/10 · ${L.name}${L.comeback ? ` (🔄 ${L.comeback.name} — 복귀 기간이라 낮춰 잡았어요)` : ""}\n${Object.entries(L.per).map(([x, v]) => `· ${{ run: "달리기", bike: "자전거", swim: "수영" }[x]} 레벨 ${v.lv} — ${v.perf != null ? `${v.perfTxt} → ${v.perf}` : "기록 없음"}, ${v.volLv != null ? `주 ${x === "swim" ? v.vol.toLocaleString() + "m" : v.vol + "km"} → ${v.volLv}` : "주간 거리 없음"}`).join("\n")}\n레벨 = 기록 60% + 주간 거리 40%. 1은 처음 시작, 10은 엘리트 상위 그룹이에요.\n질 훈련 ${L.q}${Z ? ` · 추천 비율 Z1~Z5 ${Z.map(Math.round).join(" / ")}` : ""}. ${L.desc}\n${L.next}\n계획 화면의 '레벨 기준표'에서 종목별 1~10레벨 기록을 볼 수 있어요.`;
      }
      case "today": {
        const tmr = iso(addDays(new Date(), 1));
        const todayS = week.filter((s) => s.date === I.today), tmrS = week.filter((s) => s.date === tmr);
        const left = week.filter((s) => s.date >= I.today && !s.completed);
        return [`📅 오늘: ${todayS.length ? todayS.map(sessLine).join(" / ") : "휴식"}`, `📅 내일: ${tmrS.length ? tmrS.map(sessLine).join(" / ") : "휴식 (또는 다음 주 일정)"}`,
          left.length ? `이번 주 남은 훈련 ${left.length}개:\n${left.map((s) => "· " + sessLine(s)).join("\n")}` : "이번 주 남은 훈련이 없어요 👍"].join("\n");
      }
      case "taper": {
        const races = ((p && p.races) || []).filter((r) => r.date >= I.today).sort((a, b) => (a.date < b.date ? -1 : 1));
        if (!races.length) return "등록된 대회가 없어요. 대회를 넣으면 2주 전부터 조정기 안내를 해 드려요.";
        const r = races[0], dd = Math.round((new Date(r.date + "T00:00:00") - new Date(I.today + "T00:00:00")) / 864e5);
        const a = TS.E.prepAdvice(r, Math.min(Math.max(dd, 1), 14), TS.E.sportKey(p.sport));
        return `${dd > 14 ? `🏁 ${r.name || "대회"}까지 D-${dd} — 조정기는 D-14부터 시작해요. 그때 할 일:\n` : ""}${a ? `${a.title}\n${a.lines.map((l) => "· " + l).join("\n")}` : ""}`;
      }
      case "carbo": return "🍝 카보로딩 (하프·풀코스·하프 아이언맨 이상)\n· D-3 ~ D-1: 체중 1kg당 하루 탄수화물 7~10g (60kg이면 420~600g) — 밥·면·빵·떡·바나나·감자\n· 양을 늘리는 대신 지방·섬유질(채소·튀김)은 줄여 속을 편하게\n· 물도 평소보다 조금 더. 체중이 1~2kg 느는 건 글리코겐·수분이라 정상이에요\n· 대회 당일 아침: 출발 3~4시간 전 익숙한 탄수화물 식사, 1시간 전 이후엔 물·젤 정도만\n· 10K 이하는 따로 로딩할 필요 없어요 — 전날 평소처럼 탄수화물 위주면 충분";
      case "raceday": {
        const o = TS.predict ? await TS.predict.compute() : null;
        const row = o && o.race ? o.race.row : null, long = row && row.d > 20000;
        return `🏁 대회 당일 전략\n· 출발 2~3시간 전까지 식사, 30~40분 전 워밍업 (10K 이하: 10분 조깅 + 스트라이드 4회 / 하프·풀: 5분 걷기·조깅)\n· 처음 ${long ? "5km" : "1~2km"}는 목표보다 3~5초/km 느리게 — 초반 오버페이스가 가장 흔한 실패 원인이에요\n· 중반은 일정하게, 마지막 ${long ? "10km" : "2km"}에서 남은 힘으로 올리기 (네거티브 스플릿)\n${row ? `· 지금 예상 기록 ${fmtT(row.t)} → 평균 페이스 ${fmtT(row.pace)}/km (구간표는 '🔮 기록 예측'에서)\n` : ""}· 하프 이상은 급수대마다 물 몇 모금, 젤은 ${row && row.d > 40000 ? "7~10km마다" : "10~12km쯤 1개"}\n· 쥐가 나면 속도를 줄이고 걷기 → 소금·물 보충`;
      }
      case "workout": return `🏃 훈련 종류 (내 페이스 기준)\n· E 이지 런${R ? ` ${fmtT(R.E[0])}–${fmtT(R.E[1])}/km` : ""} — 대화 가능, 주간 거리의 대부분. 심장·모세혈관·지방 대사\n· 롱런 — E 페이스로 길게. 지구력·보급 연습. 주간 거리의 25~30% 이하\n· T 템포·크루즈 인터벌${R ? ` ${fmtT(R.T)}/km` : ""} — '편하게 힘든' 1시간 레이스 강도. 젖산 역치 ↑ (10K~하프 핵심)\n· I 인터벌${R ? ` ${fmtT(R.I)}/km` : ""} — 3~5분 반복, 휴식은 같은 시간 조깅. VO2max ↑ (5K·10K 핵심)\n· R 반복${R ? ` ${fmtT(R.R)}/km` : ""} — 200~400m 빠르게, 완전 회복. 스피드·자세\n· 파틀렉·언덕 — 느낌으로 하는 속도 놀이, 언덕은 근력+자세 (기초기)\n· 스트라이드 — 이지 런 끝에 20초 빠르게 × 6. 다리를 가볍게`;
      case "zone": {
        const M = window.ZONE && window.ZONE.maxHr();
        return `❤️ 심박 존 (최대심박의 %)${M ? ` — 최대 ${M.v}bpm 기준` : ""}\n${(window.ZONE ? window.ZONE.list : []).map((z) => `· Z${z.z} ${z.name} ${window.ZONE.pctOf(z.z).join("–")}%${M ? ` (${window.ZONE.bpmOf(window.ZONE.pctOf(z.z), M.v)})` : ""} · RPE ${z.rpe} — ${z.good[0]}`).join("\n")}${R && window.ZONE.pctOf(2)[0] !== window.ZONE.runHr(2)[0] ? "\n달리기는 다니엘스 기준: 이지 65~79% · 마라톤 80~88% · 역치 88~92% · 인터벌 95~100%" : ""}\n자세한 설명과 최대심박 계산기는 홈 오른쪽 위 '심박 존'에서 볼 수 있어요.`;
      }
      case "form": return "👟 러닝 자세·케이던스\n· 케이던스(분당 걸음 수) 170~185가 보통 — 지금보다 5% 올리면 착지 충격과 무릎 부담이 줄어요\n· 발이 몸 바로 아래에 떨어지게 (앞으로 멀리 뻗지 않기)\n· 상체는 살짝 앞으로, 어깨 힘 빼고 팔은 90도로 앞뒤로\n· 시선은 15~20m 앞, 턱 당기기\n· 연습: 이지 런 끝 스트라이드 20초 × 6, 주 2회 러닝 드릴(A스킵·B스킵·하이니) 10분";
      case "shoes": return "👟 러닝화\n· 쿠션화: 이지 런·롱런 (주력) / 가벼운 레이싱화·카본화: 템포·인터벌·대회\n· 카본화는 대회와 핵심 훈련에만 — 매일 신으면 종아리·아킬레스 부담이 커요\n· 수명 약 600~800km. 밑창이 한쪽만 닳거나 쿠션이 꺼지면 교체\n· 2켤레를 번갈아 신으면 부상 위험이 줄어요\n· 대회 신발은 대회 전 롱런·템포에서 최소 2번 이상 신어 보기";
      case "swimtech": return "🏊 수영 기술\n· 숨은 물속에서 코로 계속 내쉬기 — 고개 돌렸을 때는 들이마시기만 (숨이 차는 가장 큰 원인)\n· 몸이 가라앉으면: 머리를 들지 말고 시선은 바닥, 킥은 작고 빠르게\n· 물잡기: 손이 들어간 뒤 팔꿈치를 높게 두고 손바닥·팔뚝으로 물을 뒤로 밀기\n· 드릴: 사이드 킥 → 한 팔 수영 → 캐치업 → 손끝 끌기 (각 50m)\n· 25m 스트로크 수를 세서 매번 1개씩 줄여 보기 = 효율 ↑\n· CSS 테스트(400m·200m)를 4~8주마다 해서 페이스 업데이트";
      case "bikeTech": return `🚴 자전거 기술·FTP${c && c.bike ? ` (지금 FTP ${c.bike.ftp}W)` : ""}\n· 케이던스 85~95rpm이 효율적 — 언덕은 기어를 가볍게 해서 유지\n· FTP 테스트: 워밍업 20분 → 5분 강하게 → 10분 회복 → 20분 최대 → 평균 파워 × 0.95 = FTP (4~8주마다)\n· 피팅: 페달이 가장 아래일 때 무릎이 살짝(25~35°) 굽혀지게 안장 높이. 무릎·허리가 아프면 피팅부터\n· 파워미터가 없으면 심박과 RPE로 — 존은 홈 '심박 존'에서\n· 실내 트레이너는 시간 대비 효과가 커요 (선풍기 필수)`;
      case "brick": return "🔁 브릭·바꿈터 (철인3종)\n· 브릭 = 자전거 직후 바로 달리기. 다리가 무거운 느낌에 적응하는 훈련 — 2주에 1번, 대회 2달 전부터 주 1번\n· 달리기 첫 1km는 짧은 보폭·빠른 케이던스로, 페이스는 2km부터 올리기\n· T1(수영→자전거): 수경 이마로 → 웻슈트 상체 벗으며 이동 → 헬멧 먼저 채우고 자전거\n· T2(자전거→달리기): 물건은 순서대로, 연습 때 2~3번 리허설";
      case "ow": return "🌊 오픈워터\n· 6~8스트로크마다 고개를 앞으로 살짝 들어 방향 확인 (사이팅) — 수영장에서도 연습\n· 출발은 무리 옆이나 뒤에서 — 처음 200m는 숨을 고르며\n· 앞사람 발끝 뒤(드래프팅)에 붙으면 힘이 10~20% 덜 들어요\n· 웻슈트는 대회 전에 최소 2~3번 입고 연습, 목 쓸림에 바셀린\n· 절대 혼자 들어가지 말고, 눈에 띄는 수모·부이 사용";
      case "comeback": {
        const L = plan && plan.level, cb = L && L.comeback;
        return `🔄 쉬다가 복귀하기${cb ? `\n· 지금 설정: ${cb.name} — 복귀 ${cb.weeks}주 중 ${cb.since + 1}주차` : ""}\n· 2~4주 쉼: 페이스 약 4% 느리게, 2주 동안 양 70% → 85%\n· 1~3개월: 약 8% 느리게, 4주 동안 55% → 88%, 레벨 1단계 낮춰서\n· 3~6개월: 약 12% 느리게, 6주 동안 45% → 90%, 레벨 2단계 낮춰서\n· 6개월 이상: 약 17% 느리게, 8주 동안 40% → 92%, 레벨 3단계 낮춰서\n· 복귀 기간 앞 절반은 쉬운 강도(Z1~Z2)만, 뒤 절반은 가벼운 템포·언덕·파틀렉 1회만\n· 근육보다 힘줄·뼈가 늦게 돌아와요 — 처음 2주 통증이 생기면 하루 더 쉬기\n${cb ? "" : "문진표 '주간 훈련량' 단계에서 쉰 기간을 고르면 계획이 자동으로 바뀌어요."}`;
      }
      case "overtrain": {
        const prev = kmOf(I.acts, "run", 14) - kmOf(I.acts, "run", 7), now = kmOf(I.acts, "run", 7);
        return `📉 기록 정체·과훈련 체크\n· 아침 안정시 심박이 평소보다 5~10 높음, 잠이 안 옴, 의욕 없음, 같은 페이스가 더 힘듦 → 과훈련 신호\n· 이럴 땐 1주를 회복 주(양 50~60%, 강도 없이)로 — 쉬고 나면 오히려 기록이 좋아져요\n· 정체의 흔한 원인: 쉬운 날을 너무 빨리 뜀(회색 지대), 매주 같은 훈련, 잠·영양 부족\n· 해결: 80/20 지키기, 훈련 종류 바꾸기(앱이 자동으로 해요), 3주 올리고 1주 쉬기${prev > 5 ? `\n· 최근 달리기: 지난주 ${prev.toFixed(1)}km → 이번 주 ${now.toFixed(1)}km` : ""}`;
      }
      case "weight": return "⚖️ 체중 관리 (지구력 운동)\n· 훈련 많은 날 굶으면 회복·면역이 떨어져요 — 하루 300~500kcal 정도만 적게, 주 0.5kg 이내 감량\n· 감량은 비시즌·기초기에, 대회 4주 전부터는 체중보다 컨디션\n· 단백질 체중 1kg당 1.6g 정도, 탄수화물은 훈련량에 맞춰 (힘든 날 많이·쉬는 날 적게)\n· 질 훈련 전엔 꼭 먹기\n· 생리 불순·잦은 부상·계속되는 피로는 너무 적게 먹는 신호 — 먹는 양을 늘리세요";
      case "warm": return "🔥 워밍업·쿨다운\n· 쉬운 날도 꼭 10분: 걷기로 시작해 아주 천천히 조깅 (부상 예방)\n· 질 훈련·대회: 10~15분 조깅 → 동적 스트레칭(레그 스윙·런지) → 스트라이드 20초 × 4 → 본 훈련\n· 짧은 대회일수록 워밍업을 길게 (5K: 20분, 마라톤: 5~10분 걷기·조깅)\n· 쿨다운: 5~10분 천천히 → 정적 스트레칭은 운동 후에";
      case "doms": return "🦵 근육통(DOMS)\n· 운동 1~3일 뒤 뻐근한 건 정상 — 새 훈련·내리막·빠른 속도 뒤에 잘 생겨요\n· 완전히 쉬기보다 가벼운 회복 조깅·자전거 20~30분이 더 빨리 풀려요\n· 폼롤러·가벼운 마사지, 잠·단백질 충분히\n· 한 곳만 날카롭게 아프거나 붓거나 3~4일 넘게 가면 부상일 수 있어요 → '통증' 질문 참고\n· 오늘 훈련은 '컨디션 맞춤'에서 🦵 근육통을 고르면 자동으로 바꿔 드려요";
      case "cross": return "🏋️ 다른 운동과 같이 하기\n· 근력(웨이트·필라테스)은 주 2회 — 질 훈련 하는 날 저녁에 붙이면 쉬운 날이 진짜 쉬워져요\n· 등산·축구 같은 강한 운동은 '고강도'로 생각하고, 다음 날 질 훈련은 피하기\n· 요가·스트레칭은 쉬는 날 OK\n· 부상으로 못 뛸 땐 자전거·수영·아쿠아 조깅으로 유산소 유지";
      case "motiv": return "🔥 꾸준함이 실력이에요\n· 하기 싫은 날은 '10분만 하자'로 시작 — 대부분 끝까지 하게 돼요\n· 목표 대회를 정하고 달력에 넣기 → 날짜가 생기면 동기가 생겨요\n· 커뮤니티에 기록 올리기, 친구와 같이 뛰기\n· 완벽한 주보다 '빠지지 않는 주'가 중요해요 — 놓친 날은 보내고 다음 훈련만\n· 4주 단위로 작은 목표 (예: 롱런 15km 완주, 5K 30초 단축)";
      case "age": return "🎂 나이와 훈련\n· 40대 이후엔 회복이 느려져요 — 질 훈련 사이 48~72시간, 3주 올리고 1주 쉬기를 꼭 지키기\n· 근력 운동 주 2회는 필수 (근육량 감소 방지, 부상 예방)\n· 최대심박은 나이로 추정하면 오차가 커요 — 직접 재서 넣으면 존이 정확해져요\n· 양을 조금 줄이고 질을 지키는 게 나이 든 선수에게 효과적이에요";
      case "breath": return "😮‍💨 달릴 때 호흡·옆구리 통증\n· 이지 런에서 숨이 차면 너무 빠른 거예요 — 대화가 될 만큼 느리게\n· 입과 코 같이 써도 돼요. 2~3걸음 들이쉬고 2~3걸음 내쉬는 리듬\n· 옆구리 통증: 속도 줄이고 길게 내쉬기, 아픈 곳을 살짝 누르기\n· 운동 1~2시간 전엔 많이 먹지 않기, 단 음료 피하기";
    }
    return null;
  }
  function answer(q, I) {
    const tp = TOPICS.find((x) => x.re.test(q));
    const { p, c, week, acts } = I;
    if (!tp) return `🤔 이 질문은 아직 정확히 답하기 어려워요.
아래 '💡 이런 걸 물어보시면 바로 답해 드려요'에서 비슷한 질문을 눌러 보세요 (질문 ${QCOUNT}개).

답할 수 있는 주제: ${[...MORE, ...TOPICS].map((x) => x.t).join(" · ")}`;
    switch (tp.k) {
      case "review": {
        const done = week.filter((s) => s.completed), past = week.filter((s) => s.date < I.today), missed = past.filter((s) => !s.completed);
        const mins = week.reduce((a, s) => a + (s.duration_min || 0), 0), dmin = done.reduce((a, s) => a + (s.duration_min || 0), 0);
        const hard = week.filter(isHard), hardDone = hard.filter((s) => s.completed);
        const v = (p && p.volume) || {};
        const lines = [`📋 이번 주: 계획 ${week.length}회 중 ${done.length}회 완료 (${dmin}/${mins}분)`];
        if (missed.length) lines.push(`· 지난 날 중 ${missed.length}회를 못 했어요. 몰아서 보충하지 말고 남은 계획대로 가요.`);
        if (hard.length) lines.push(`· 핵심 훈련 ${hard.length}개 중 ${hardDone.length}개 완료${hard.length > hardDone.length ? " — 남은 핵심 훈련은 꼭 챙기고, 나머지 날은 쉽게!" : " 👍"}`);
        [["run", "달리기", "km"], ["bike", "자전거", "km"], ["swim", "수영", "m"]].forEach(([k, n, u]) => {
          const got = kmOf(acts, k, 7);
          if (+v[k] || got) lines.push(`· 최근 7일 ${n} ${u === "m" ? Math.round(got * 1000) + "m" : r1(got) + "km"}${+v[k] ? ` / 목표 ${v[k]}${u}` : ""}`);
        });
        const prev = kmOf(acts, "run", 14) - kmOf(acts, "run", 7), now = kmOf(acts, "run", 7);
        if (prev > 5 && now > prev * 1.3) lines.push(`⚠️ 달리기 양이 지난주보다 ${Math.round((now / prev - 1) * 100)}% 늘었어요. 주당 10% 안팎으로 늘리는 게 부상 위험이 적어요.`);
        if (!week.length) lines.push("이번 주 달력이 비어 있어요. 계획 → '달력에 넣기'로 채워 주세요.");
        return lines.join("\n");
      }
      case "pace": {
        const n = nextKey(I);
        return [...paceLines(I), n ? `👉 다음 핵심 훈련: ${n.date.slice(5)} ${n.title}` : ""].filter(Boolean).join("\n\n");
      }
      case "pain": {
        const part = (q.match(/무릎|발목|정강이?|아킬레스|허리|햄스트링?|종아리|발바닥|족저|어깨|고관절|엉덩이?/) || [""])[0];
        const tip = {
          무릎: "착지가 몸 앞으로 멀리 떨어지지 않게 보폭을 줄이고 케이던스를 5% 올려 보세요. 내리막·계단은 피하고, 엉덩이(중둔근) 강화가 도움돼요.",
          정강: "정강이 안쪽 통증은 양을 갑자기 늘렸을 때 흔해요. 딱딱한 길 대신 흙길, 1~2주는 달리기를 줄이고 자전거·수영으로 대체하세요. 한 곳을 눌러서 아프면 피로골절 가능성이 있으니 진료!",
          아킬레스: "언덕·스피드 훈련을 잠시 빼고, 종아리 편심 운동(뒤꿈치 천천히 내리기 3×15)을 해 보세요. 아침에 뻣뻣하면 무리하지 마세요.",
          발바닥: "족저근막염 가능성이 있어요. 아침 첫발이 아프면 양을 줄이고, 종아리 스트레칭·발바닥 공 마사지를 하세요.",
          족저: "아침 첫발이 아프면 양을 줄이고, 종아리 스트레칭·발바닥 공 마사지를 하세요.",
          허리: "코어(플랭크·버드독) 보강이 도움돼요. 자전거라면 안장 높이·핸들 거리를 확인하세요.",
          어깨: "수영 어깨 통증은 손 입수가 몸 중앙을 넘거나 엄지부터 들어갈 때 흔해요. 풀부이·패들은 잠시 빼고 킥·드릴 위주로.",
          종아리: "종아리 당김은 쉬운 강도로 줄이고, 폼롤러·스트레칭. 신발 교체 시기(600~800km)도 확인하세요.",
        }[Object.keys({ 무릎: 1, 정강: 1, 아킬레스: 1, 발바닥: 1, 족저: 1, 허리: 1, 어깨: 1, 종아리: 1 }).find((k) => part.startsWith(k))] || "";
        return `🩹 ${part ? part + " " : ""}통증 대처 (코치 기준)\n· 뛰면서 점점 심해지거나, 날카롭거나, 붓거나, 절뚝이게 되면 → 그 부위 쓰는 운동은 멈추세요.\n· 운동 중 0~3점(10점 만점)으로 약하고 다음 날 더 심해지지 않으면 → 쉬운 강도로 짧게는 괜찮아요.\n· 2~3일 쉬어도 그대로면 정형외과·스포츠의학 진료를 받으세요.\n${tip ? "· " + tip + "\n" : ""}· 그동안은 통증 없는 종목(수영·자전거)으로 유산소를 유지해요. 오늘 훈련은 '컨디션 맞춤'에서 🦵 근육통을 고르면 바꿔 드려요.`;
      }
      case "sick": return "🤒 '목 기준' 규칙\n· 목 위(콧물·코막힘·가벼운 인후통)만 있으면 → 쉬운 강도로 평소의 절반만. 하면서 나빠지면 중단.\n· 목 아래(열·몸살·기침·가슴 답답함·설사)면 → 무조건 휴식. 열 내리고 1~2일 뒤부터 쉬운 강도로 다시 시작.\n· 아픈 동안 놓친 훈련은 보충하지 않아요. 복귀 첫 주는 양 70% 정도로.";
      case "tired": {
        const n = nextKey(I), rest = c && c.H && c.H.rest;
        return `😮‍💨 피곤할 때 코치 판단\n· 오늘 계획이 쉬운 훈련이면 → 시간을 20~30% 줄이고 E 페이스보다 느리게.\n· 오늘이 질 훈련이면 → 오늘은 쉽게 하고 질 훈련은 이틀 뒤 쉬운 날과 맞바꿔요 (질 훈련끼리는 48시간 이상 띄우기).\n· 잠을 6시간 못 잤거나 ${rest ? `아침 안정시 심박이 평소(${rest})보다 5 이상 높으면` : "아침 안정시 심박이 평소보다 5 이상 높으면"} 강도는 빼세요.\n· 3일 넘게 계속 피곤하면 이번 주를 회복 주(양 60~70%)로 바꾸는 게 좋아요.${n ? `\n👉 이번 주 남은 핵심 훈련: ${n.date.slice(5)} ${n.title}` : ""}`;
      }
      case "race": {
        const races = ((p && p.races) || []).filter((r) => r.date >= I.today).sort((a, b) => (a.date < b.date ? -1 : 1));
        if (!races.length) return "등록된 대회가 없어요. 문진표 → 대회 일정에 넣으면 시기별로 계획이 맞춰져요.";
        const r = races[0], dd = Math.round((new Date(r.date + "T00:00:00") - new Date(I.today + "T00:00:00")) / 864e5);
        const pred = c && c.run && c.run.pred ? c.run.pred : null;
        const ev = String(r.event || "").toLowerCase();
        const pt = pred ? (/half|하프/.test(ev) ? pred["하프"] : /full|풀|마라톤/.test(ev) ? pred["풀코스"] : /10/.test(ev) ? pred["10K"] : /5/.test(ev) ? pred["5K"] : null) : null;
        const tip = dd > 56 ? "아직 기초·강화기예요. 지금은 꾸준함이 가장 중요해요 — 매주 계획의 90% 이상 지키기."
          : dd > 21 ? "레이스 특화 시기예요. 대회 페이스 훈련과 롱 세션에서 보급·장비를 대회 날처럼 연습하세요."
          : dd > 7 ? "테이퍼 시작! 양은 40~60% 줄이고, 짧은 레이스 페이스 자극은 유지. 잠을 충분히."
          : dd > 2 ? "대회 주예요. 새로운 건 아무것도 하지 마세요(신발·젤·음식). 2~3일 전 짧은 오프너(1분 × 4 레이스 페이스)만."
          : "대회 직전! 전날은 쉬거나 20분 가볍게, 탄수화물 위주 식사, 장비 미리 챙기기. 초반에 절대 오버페이스 금지.";
        return `🏁 ${r.name || "대회"} (${r.event || ""}) D-${dd}\n${tip}${pt ? `\n· 지금 기록 기준 예상 기록: ${TS.E.fmt(Math.round(pt))}` : ""}`;
      }
      case "food": return "🍌 보급·영양 기본\n· 60분 이하: 물만으로 충분해요.\n· 60~90분: 물 + 원하면 탄수화물 조금.\n· 90분 이상: 시간당 탄수화물 60g 안팎(젤 2~3개), 물 400~800ml, 더우면 전해질.\n· 운동 후 30분 안에 탄수화물 + 단백질 20~30g (예: 우유+바나나, 밥+계란).\n· 대회 2~3일 전부터 탄수화물 비중을 늘리고, 대회 날 아침은 3시간 전에 익숙한 음식으로.\n· 새로운 젤·음식은 꼭 훈련에서 먼저 시험해 보세요.";
      case "weather": {
        const r = c && c.run;
        return `🌦 날씨·실내\n· 더운 날(27℃↑): 페이스 대신 심박·노력으로. 페이스가 10~20초/km 느려지는 건 정상. 질 훈련은 아침 일찍.\n· 비·미세먼지(나쁨): 실내로. 트레드밀은 경사 1%로 하면 야외와 비슷해요${r ? ` (E ${mmss(r.E[0])}–${mmss(r.E[1])}/km = 시속 ${r1(3600 / r.E[1])}–${r1(3600 / r.E[0])}km)` : ""}.\n· 실내 자전거는 시간 대비 효과가 커요 — 야외 Z2 90분 ≈ 실내 70~75분.\n· 추운 날: 워밍업을 5~10분 늘리고, 인터벌 사이 쉬는 시간에 체온 유지.`;
      }
      case "missed": {
        const n = nextKey(I);
        return `📅 훈련을 놓쳤을 때\n· 지나간 훈련은 보내 주세요. 몰아서 하면 피로만 쌓여요.\n· 놓친 게 핵심(질) 훈련이면 → 이번 주 남은 쉬운 날 하나와 맞바꾸되, 질 훈련끼리 48시간 이상 띄우기.\n· 시간이 부족한 날은 워밍업·쿨다운은 지키고 메인만 줄이세요. 20분이라도 하면 흐름이 유지돼요.\n· 일주일 넘게 쉬었다면 첫 주는 양 70%로 다시 시작.${n ? `\n👉 남은 핵심 훈련: ${n.date.slice(5)} ${n.title}` : ""}`;
      }
      case "strength": return "💪 보강 운동 (주 2회, 20~30분)\n· 하체: 스쿼트·런지·한발 데드리프트 3×10\n· 엉덩이: 사이드 브릿지·클램쉘·밴드 워크 3×15\n· 종아리: 뒤꿈치 들기(천천히 내리기) 3×15\n· 코어: 플랭크 3×40초·버드독·데드버그\n· 질 훈련 하는 날 저녁에 붙여서 '힘든 날은 힘들게, 쉬운 날은 쉽게'. 대회 10일 전부터는 가볍게만.";
      case "recover": return "😴 회복 체크\n· 잠이 최고의 회복이에요 — 7~9시간.\n· 쉬는 날은 완전 휴식 또는 20~30분 산책·가벼운 스트레칭.\n· 쉬운 날이 정말 쉬워야 힘든 날을 잘할 수 있어요 (80/20).\n· 3주 훈련 후 1주는 양을 30~40% 줄여요 — 앱 계획에 이미 들어가 있어요.\n· 폼롤러는 근육 위주로 1~2분씩, 통증 부위를 세게 누르진 마세요.";
    }
    return "";
  }

  // ---------- 🎚 강도 조절: 고른 강도(Z1~Z5)와 시간으로 훈련을 새로 짜요 (내 페이스·파워 기준, 글 모양은 engine.js와 같게 → 그래프·표가 그대로 그려져요) ----------
  const DISC_OF = { 러닝: "run", 사이클: "bike", 브릭: "brick", 수영: "swim" }, CAT_OF = { run: "러닝", bike: "사이클", brick: "브릭", swim: "수영" };
  const r5 = (v) => Math.round(v / 5) * 5, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RPE_OF = ["", "2–3", "3–4", "5–6", "7–8", "9"];
  const POINT = ["", "숨이 전혀 차지 않게, 다리를 풀어 주는 날이에요.", "대화가 되는 편한 속도로 끝까지 가요.", "조금 숨차지만 일정하게. 짧은 문장은 말할 수 있어야 해요.", "힘들지만 버틸 수 있는 세기로. 마지막 반복까지 같은 속도가 목표예요.", "아주 힘든 구간이에요. 자세가 무너지면 바로 멈춰요."];
  // 고강도·저강도 거리 한 줄 (자세히 화면의 막대가 읽어요)
  const mixTxt = (hi, all, u) => { const pc = all ? Math.round((hi / all) * 100) : 0, f = (v) => (u === "m" ? `${Math.round(v)}m` : `${r1(v)}km`); return `고강도 ${pc}% ${hi ? f(hi) : "0" + u} · 저강도 ${100 - pc}% ${f(Math.max(0, all - hi))}`; };
  const lowLv = (I) => { const L = I.p && TS.E && TS.E.levelOf ? TS.E.levelOf(I.p) : null; return !!(L && L.lv <= 3 && !(I.p && I.p.allowHi)); }; // 레벨 1~3은 Z3까지만 (문진표에서 Z4·Z5를 고른 사람은 제외)
  const minOf = (z, disc) => (disc === "brick" ? 40 : disc === "bike" && z >= 4 ? 35 : z >= 3 ? 30 : 20); // 워밍업 10분을 넣고도 훈련이 되는 가장 짧은 시간
  function buildRun(z, min, c, low, keep) {
    const R = c.run, e = R ? (R.E[0] + R.E[1]) / 2 : 430, z3 = R ? TS.E.zonePace(R, 3) : [e * 0.9, e * 0.9], sp = [e * 1.25, e * 1.12, e, (z3[0] + z3[1]) / 2, R ? R.T : e * 0.8, R ? R.I : e * 0.74], km = (m, q) => (m * 60) / sp[q]; // sp[0] = 워밍업(걷기·아주 천천히)
    const at = (k) => (R ? ` (${mmss(R[k])}/km)` : "");
    let dk = z === 1 ? 0 : keep.reduce((a, t) => a + +((/(\d+)분/.exec(t) || [0, 0])[1]), 0); if (min - dk < (z <= 2 ? 25 : 35)) { dk = 0; keep = []; } // 드릴도 시간에 넣고, 짧은 날은 빼요
    if (z <= 2) { const m = min - 10 - dk; return { name: z === 1 ? "회복 조깅" : "이지 런", tag: z === 1 ? "회복" : "E", steps: [`워밍업: 10분 (약 ${r1(km(10, 0))}km) — 걷기로 시작해 아주 천천히 조깅`, ...(z === 2 ? keep : []), z === 1 ? `메인: ${m}분 (약 ${r1(km(m, 1))}km) 아주 천천히` : `메인: E 페이스 ${m}분 (약 ${r1(km(m, 2))}km)`], main: `워밍업 10분 → ${m}분 ${z === 1 ? "아주 천천히" : "편하게"}`, dist: +r1(km(10, 0)) + +r1(km(m, z)), hi: 0 }; }
    let wu = clamp(r5(min * 0.2), 10, 15); const cd = wu > 10 ? 10 : 5, room = min - wu - cd - dk; let used, line, main, tag, name;
    if (z === 3) { used = Math.min(room, low ? 25 : 40); name = "지속주"; tag = "지속주"; line = `메인: ${used}분 지속주 (조금 숨차게)`; main = `${used}분 쭉 · 쉬지 않고`; }
    else if (z === 4) { const n = clamp(Math.floor((room + 1) / 6), 2, 6); used = n * 6 - 1; name = "역치 인터벌"; tag = "T"; line = `메인: 5분 × ${n}회 T 페이스${at("T")}, 사이 1분 조깅`; main = `5분 × ${n}번 · 사이 1분 조깅`; }
    else { const n = clamp(Math.floor((room + 2) / 5), 3, 6); used = n * 5 - 2; name = "VO2max 인터벌"; tag = "I"; line = `메인: 3분 × ${n}회 I 페이스${at("I")}, 사이 2분 조깅`; main = `3분 × ${n}번 · 사이 2분 조깅`; }
    let ez = room - used; if (ez < 5) { wu += ez; ez = 0; }
    const work = z === 3 ? used : z === 4 ? ((used + 1) / 6) * 5 : ((used + 2) / 5) * 3, hi = km(work, z), dist = km(wu, 0) + km(cd, 1) + km(ez, 2) + hi + km(used - work, 1);
    return { name, tag, main, dist, hi, steps: [`워밍업: ${wu}분 천천히`, ...keep, line, ...(ez ? [`이지: ${ez}분 편하게 (Z2)`] : []), `쿨다운: ${cd}분 천천히`] };
  }
  function buildSwim(z, min, c, drill) {
    const css = c.swim ? c.swim.css : 125, sec = [0, css + 18, css + 8, css + 3, css, css - 5], t = (m, q) => ((m / 100) * sec[q]) / 60; // 분
    const wu = min >= 45 ? 400 : 200, cd = min >= 30 ? 200 : 100, dr = drill && min >= 30 ? +((/총 ([\d,]+)m/.exec(drill) || [0, "0"])[1].replace(",", "")) : 0;
    const fixed = t(wu + cd, 1) + (dr ? t(dr, 1) * 1.2 + (dr / 50 - 1) / 3 : 0);
    const [d, rest] = [0, [100, 20], [200, 20], [200, 20], [100, 15], [50, 30]][z], every = Math.ceil((t(d, z) * 60 + rest) / 5) * 5;
    const n = clamp(Math.floor(((min - fixed) * 60) / every), z === 5 ? 6 : d === 200 || z === 1 ? 2 : 4, z === 5 ? 16 : z === 4 ? 15 : 60), left = min - fixed - (n * every) / 60;
    // 남는 시간은 편한 수영으로 (길면 200m씩 나눠서)
    const e2 = left > t(400, 2) ? Math.floor(left / (t(200, 2) + 0.25)) : 0, ez = e2 ? e2 * 200 : left > 2 ? Math.floor(((left / t(100, 2)) * 100) / 50) * 50 : 0, all = wu + cd + dr + n * d + ez, hi = z >= 3 ? n * d : 0;
    return { name: ["", "회복 수영", "지구력 수영", "템포 세트", "CSS 역치 세트", "스피드 세트"][z], tag: ["", "회복", "EN", "템포", "CSS", "VO2"][z], main: `${d}m × ${n}번 · ${every >= 60 ? `${Math.floor(every / 60)}분` : ""}${every % 60 ? `${every >= 60 ? " " : ""}${every % 60}초` : ""}마다 출발`, m: all, hi,
      steps: [`워밍업: ${wu}m (자유형 위주로 편하게)`, ...(dr ? [drill] : []), `메인: ○${d}m × ${n} @${Math.floor(every / 60)}'${String(every % 60).padStart(2, "0")}" (z${z})`, ...(e2 ? [`이지: 200m × ${e2} 휴식 15초 편하게 (z2)`] : ez ? [`이지: 편하게 ${ez}m (z2)`] : []), `쿨다운: ${cd}m (편하게)`, `합계: ${all.toLocaleString()}m · 🧰 장비: 없음`] };
  }
  function buildBike(z, min, c) {
    const B = window.BIKELIB; if (!B) return null;
    const ftp = c.bike && c.bike.ftp ? Math.max(60, c.bike.ftp - 20) : null, f = ["", "recovery", "endurance", "tempo", "threshold", "vo2"][z]; // 엔진과 같은 기준
    let wu = clamp(r5(min * 0.2), 10, 15); const cd = wu > 10 ? 10 : 5, room = min - wu - cd, segs = [];
    let main;
    if (z <= 2) { segs.push({ m: room, p: z === 1 ? 52 : 68 }); main = `${min}분 쭉 · ${z === 1 ? "가볍게" : "편하게"}`; }
    else {
      const [on, p, off, q, lo, hi] = [0, 0, 0, [min >= 45 ? 10 : 8, 83, 3, 60, 1, 4], [min >= 45 ? 8 : 5, 97, 4, 55, 2, 4], [3, 113, 3, 50, 3, 6]][z], n = clamp(Math.floor((room + 0.1) / (on + off)), lo, hi);
      let ez = room - n * (on + off); if (ez < 5) { wu += ez; ez = 0; }
      segs.push({ r: n, on: [on, p], off: [off, q] }); if (ez > 0) segs.push({ m: ez, p: 65 });
      main = n > 1 ? `${on}분 × ${n}번 · 사이 ${off}분 가볍게` : `${on}분 쭉`;
    }
    segs.unshift({ m: wu, w: true, p: 60 }); segs.push({ m: cd, cd: true, p: 50 });
    const name = B.koName({ n: "", f }, segs), all = Math.round(B.total(segs));
    return { name, tag: ["", "회복", "지구력", "템포", "역치", "VO2max"][z], min: all, main, ride: { n: name, segs, ftp }, steps: [...B.stepsText(segs, ftp), `요약: ${all}분${ftp ? ` · FTP ${ftp}W 기준` : ""} — 이 운동 그대로 라이딩`] };
  }
  function buildBrick(z, min, c) {
    const R = c.run, e = R ? (R.E[0] + R.E[1]) / 2 : 390, run = clamp(r5(min * 0.3), 10, 30), bike = min - run, W = window.ZONE && window.ZONE.target ? window.ZONE.target("bike", z) : "", w = W ? ` (${W})` : "";
    const n = clamp(Math.floor((bike - 10) / 8), 2, 5), ez = bike - 10 - (n * 8 - 3), b = z <= 2 ? ["워밍업: 자전거 10분 Z1", `자전거: ${bike - 10}분 Z${z}${w}`] : z === 3 ? ["워밍업: 자전거 10분 Z1", `자전거: ${bike - 10}분 Z3${w}`] : [`워밍업: 자전거 ${10 + Math.max(0, ez)}분 Z1`, `자전거: 5분 × ${n}회 Z4${w}, 사이 3분 가볍게`];
    const rk = z >= 4 ? "T" : z === 3 ? "Z3" : "E", hard = z >= 3 ? Math.min(run - 5, 15) : 0, z3 = R ? TS.E.zonePace(R, 3) : [e * 0.9, e * 0.9], sp = rk === "E" ? e : rk === "Z3" ? (z3[0] + z3[1]) / 2 : R ? R.T : e * 0.85, d = (hard * 60) / sp + ((run - hard) * 60) / e;
    return { name: "", tag: "브릭", main: `자전거 ${bike}분 → 달리기 ${run}분`, dist: 0, steps: [...b, "바로 T2 전환 — 최대한 빠르게", hard ? `달리기: ${hard}분 ${rk === "Z3" ? `Z3 조금 숨차게${R ? ` (${mmss(z3[0])}~${mmss(z3[1])}/km)` : ""}` : `T 페이스${R ? ` (${mmss(R.T)}/km)` : ""}`}` : `달리기: E 페이스 ${run}분`, ...(hard ? [`쿨다운: 달리기 ${run - hard}분 천천히`] : [])], runKm: d };
  }
  // base = 원래 훈련(없으면 새로 만들기). 돌려주는 값은 달력에 바로 넣을 수 있는 한 줄 + 화면에 쓸 짧은 설명
  function buildAt(base, disc, z, min, I) {
    const c = I.c || {}, old = base ? stepsOf(base) : [], keep = old.filter((t) => /^드릴:/.test(t)), str = old.filter((t) => /^보강:/.test(t)), pre = ((base && /^[^\wㄱ-힣]*(?:새벽|오전|오후|야간) · /.exec(base.title)) || [""])[0]; // "오전 · " 같은 시간대 표시는 그대로
    if (!z) return { row: { title: "😴 휴식", category: "휴식", duration_min: null, intensity: "낮음" }, main: "푹 쉬어요", z: 0, steps: [], tag: "휴식" };
    const low = lowLv(I), o = disc === "swim" ? buildSwim(z, min, c, keep[0]) : disc === "bike" ? buildBike(z, min, c) : disc === "brick" ? buildBrick(z, min, c) : buildRun(z, min, c, low, keep);
    if (!o) return null;
    const dur = o.min || min, same = base && z === zoneOf(base) && z <= 2 && disc !== "bike" && /(이지 런|롱런|회복 조깅|장거리 수영|지구력 수영)$/.test(base.title) ? base.title : null; // 편한 훈련의 시간만 바꾸면 이름은 그대로
    const title = same || (disc === "brick" ? `${pre}🚴🏃 브릭 (자전거→달리기)` : `${pre}${{ run: "🏃 달리기", bike: "🚴 자전거", swim: "🏊 수영" }[disc]} · ${o.name}`);
    return { row: { title, category: CAT_OF[disc], duration_min: dur, intensity: z <= 2 ? "낮음" : z === 3 ? "보통" : "높음" }, main: o.main, z, tag: o.tag, steps: [...o.steps, ...(z === 1 ? [] : str)], ride: o.ride,
      dist: o.m ? `수영 ${o.m.toLocaleString()}m` : o.dist ? `달리기 ${r1(o.dist)}km` : "", mix: o.m ? mixTxt(o.hi, o.m, "m") : o.dist ? mixTxt(o.hi, o.dist, "km") : "" };
  }
  const stepsOf = (s) => { const out = []; let on = false; String(s.notes || "").split("\n").forEach((l) => { if (l.startsWith("구성:")) on = true; else if (on && l.startsWith("- ")) out.push(l.slice(2)); else if (on && !l.trim()) on = false; }); return out; };
  const notesOf = (o, why) => !o.z ? `[자동 계획] 휴식\n포인트: 쉬는 것도 훈련이에요. 물을 충분히 마시고 푹 주무세요.\n\n🧑‍🏫 코치: ${why}` : [`[자동 계획] Z${o.z || 1} · ${o.tag} · RPE ${RPE_OF[o.z]}`, `포인트: ${POINT[o.z]}`, "", "구성:", ...o.steps.map((x) => `- ${x}`), "",
    o.dist ? `목표: 권장 거리 ${o.dist}` : null, o.mix ? `목표: 강도 거리 ${o.mix}` : null, o.ride ? `라이딩데이터: ${JSON.stringify(o.ride)}` : null, "", `🧑‍🏫 코치: ${why}`].filter((x) => x !== null).join("\n"); // '코치:' 줄이 있어야 자동 계획이 다시 짜여도 이 날은 그대로 남아요

  // ---------- 화면 ----------
  function dlg() {
    let d = document.getElementById("coachDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "coachDlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    return d;
  }
  const SUGGEST = ["이번 주 평가해 주세요", "내 대회 기록 예측해 줘", "내 목표 현실적이야?", "오늘 내일 훈련 뭐야?", "내 레벨은?", "인터벌이랑 템포 차이", "카보로딩 어떻게 해?", "대회 당일 전략", "무릎이 살짝 아파요", "기록이 안 늘어요"];
  const SUGGEST_GROUPS = [
    [`${ico("plan")}내 훈련`, "오늘·내일 할 훈련, 이번 주 평가, 레벨, 페이스", ["오늘 내일 훈련 뭐야?", "이번 주 남은 훈련 알려줘", "이번 주 평가해 주세요", "내 레벨은?", "오래 쉬다가 복귀하는데 어떻게 해요?", "내 페이스·존 알려 주세요", "다음 핵심 훈련 페이스는?", "훈련을 놓쳤어요", "시간이 30분밖에 없어요", "기록이 안 늘어요", "이번 주 훈련 너무 많지 않아?"]],
    [`${ico("flag")}대회 준비`, "기록 예측, 목표 판단, 조정기, 당일 전략, 회복", ["내 대회 기록 예측해 줘", "하프 마라톤 몇 분 나올까?", "내 목표 현실적이야?", "대회 2주 전 조정기 뭐 해요?", "대회 전날 뭐 해요?", "대회 당일 전략", "레이스 페이스 어떻게 정해요?", "카보로딩 어떻게 해?", "대회 준비 어떻게 해요?", "대회 끝나고 언제 다시 달려요?"]],
    [`${ico("run")}훈련 이해`, "인터벌·템포·롱런, 심박 존, 80/20, 보강", ["인터벌이랑 템포 차이", "역치가 뭐예요?", "VO2max 올리는 법", "롱런은 얼마나 길게?", "파틀렉이 뭐예요?", "심박 존이 뭐예요?", "왜 쉬운 날을 천천히 뛰어요?", "80/20이 뭐예요?", "스트라이드가 뭐예요?", "언덕 훈련 효과는?", "워밍업 어떻게 해요?", "보강 운동 뭐 해요?"]],
    [`${ico("pill")}몸 관리`, "통증·부상, 피로, 감기, 근육통, 회복", ["무릎이 살짝 아파요", "정강이가 아파요", "발바닥이 아파요", "아킬레스건이 아파요", "허리가 아파요", "근육통이 있어요", "피곤해요", "잠을 못 잤어요", "감기 기운이 있어요", "과훈련 증상", "회복은 어떻게 해요?", "옆구리가 아파요"]],
    [`${ico("nutrition")}영양·생활`, "먹는 것·보급·물, 체중, 신발, 날씨, 동기", ["달리기 전에 뭐 먹어요?", "보급은 언제 해요?", "물은 얼마나 마셔요?", "카페인 먹어도 돼요?", "체중 줄이고 싶어요", "러닝화 언제 바꿔요?", "카본화 신어도 돼요?", "더운 날 달리기", "미세먼지 심한 날", "하기 싫은 날은 어떻게 해요?", "40대인데 훈련 어떻게 해요?", "다른 운동이랑 같이 해도 돼요?"]],
    [`${ico("multi")}수영·자전거·철인`, "수영 기술·CSS, FTP·케이던스, 브릭·바꿈터, 오픈워터", ["수영 호흡이 힘들어요", "수영 자세 팁", "CSS가 뭐예요?", "FTP 테스트 어떻게 해요?", "자전거 케이던스는?", "실내 로라 훈련", "브릭 훈련 어떻게 해요?", "바꿈터 연습", "오픈워터 팁", "웻슈트 팁", "러닝 자세 교정", "비 오는 날은요?"]],
  ];
  const QCOUNT = SUGGEST_GROUPS.reduce((a, g) => a + g[2].length, 0);
  function guideHtml(open) {
    return `<div class="coach-guide${open ? " open" : ""}">
      <div class="cg-h">${ico("list")}이런 걸 물어보시면 바로 답해 드려요 <span>질문 ${QCOUNT}개 · 주제 ${MORE.length + TOPICS.length}가지</span></div>
      <p class="cg-sub">내 페이스·이번 주 계획·최근 기록·대회 일정을 보고 답해요. 아래 질문을 누르거나, 비슷하게 직접 써도 돼요.</p>
      ${SUGGEST_GROUPS.map(([g, sub, qs], gi) => `<details class="sg" ${open && gi === 0 ? "open" : ""}><summary><b>${g}</b> <span class="hint">${esc(sub)} · ${qs.length}</span></summary><div class="sg-q">${qs.map((s) => `<button type="button" class="pill" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div></details>`).join("")}
      <details class="sg"><summary><b>🗂 답할 수 있는 주제 전체</b> <span class="hint">${MORE.length + TOPICS.length}가지</span></summary><div class="cg-topics">${[...MORE, ...TOPICS].map((t) => `<span>${esc(t.t)}</span>`).join("")}</div></details>
    </div>`;
  }
  // 👤 코치 소개 (앱을 만든 사람)
  const ABOUT = [
    "안녕하세요. 전 국가대표이자 여러분의 즐거운 성장을 도울 코치입니다.",
    "항저우 아시안게임 국가대표 및 다수의 전국·국제대회 입상, 그리고 한·일 국가대표팀 및 올림픽 금메달리스트들과 함께 훈련하며 세계 수준의 훈련 노하우를 몸소 익혔습니다.",
    "은퇴 후 지도자와 개발자로서 수영·사이클·육상 훈련법을 원점부터 다시 공부하며 딱 한 가지를 고민했습니다. **'바쁜 동호인들이 부상 없이, 무리하지 않고 편하게 운동하면서도 기록을 낼 수 있는 방법'**입니다.",
    "기록 단축은 무작정 고통스럽게 훈련한다고 이루어지지 않습니다. 내 몸에 맞는 정확한 강도로 즐겁게 훈련할 때, 부상 위험은 줄고 기록은 한결 편하게 좋아집니다.",
    "**\"초보자도, 기록 단축을 원하는 분도 다치지 않고 웃으며 완주할 수 있는 스케줄\"**",
    "엘리트 무대에서 검증된 진짜 훈련법을 누구나 쉽고 재미있게 따라 할 수 있도록 담았습니다. 여러분이 운동의 진짜 재미와 기록 향상의 기쁨을 동시에 누리실 수 있도록 끝까지 함께하겠습니다.",
    "📷 인스타그램 **@zone_180km**",
  ];
  const aboutHtml = () => `<details class="sg coach-about" open><summary><b>${ico("user")}코치 소개</b> <span class="hint">이 앱을 만든 사람</span></summary>
    <div style="display:grid;gap:8px;padding:8px 2px;line-height:1.7;font-size:14px">${ABOUT.map((t) => `<p style="margin:0">${esc(t).replace(/\*\*(.+?)\*\*/g, '<b class="ab-b">$1</b>')}</p>`).join("")}</div></details>`;
  // 💡 질문 목록 한눈에 보기: 화면을 가득 채워 모든 질문을 묶음별로 보여 주고, 누르면 바로 물어봐요
  function openQuestions(onPick) {
    let q = document.getElementById("qDlg");
    if (!q) { q = document.createElement("dialog"); q.id = "qDlg"; q.className = "wide-dlg"; document.body.appendChild(q); }
    q.innerHTML = `<div class="wide-hd"><b>${ico("list")}질문 목록 한눈에 보기</b><span class="hint">질문 ${QCOUNT}개 · 누르면 바로 물어봐요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="wide-body">${SUGGEST_GROUPS.map(([g, sub, qs]) => `<section class="q-grp"><div class="q-h"><b>${g}</b> <span class="hint">${esc(sub)}</span></div>
        <div class="q-list">${qs.map((s) => `<button type="button" class="q-it" data-pick="${esc(s)}">${esc(s)}</button>`).join("")}</div></section>`).join("")}</div>`;
    q.querySelector(".wide-x").onclick = () => q.close();
    q.querySelectorAll("[data-pick]").forEach((b) => { b.onclick = () => { q.close(); onPick(b.dataset.pick); }; });
    if (!q.open) q.showModal();
  }
  let showAbout = false;
  function openChat() {
    showAbout = false; // 코치 소개는 '👤 코치 소개'를 눌렀을 때만
    const d = dlg();
    const draw = () => {
      d.innerHTML = `<div style="display:flex;flex-direction:column;height:min(80vh,640px)">
        <div class="coach-hd">
          <div class="coach-title"><b>${ico("coach")}코치에게 물어보기</b><button type="button" class="coach-x" data-c="x" aria-label="닫기">✕</button></div>
          <div class="coach-tools"><button type="button" class="${showAbout ? "on" : ""}" data-c="about">${ico("user")}코치 소개</button><button type="button" data-c="guide">${ico("list")}질문 목록</button><button type="button" data-c="clear">${ico("trash")}대화 지우기</button></div>
        </div>
        <div id="coachLog" style="flex:1;overflow-y:auto;padding:12px 16px;display:grid;gap:10px;align-content:start">
          ${showAbout ? aboutHtml() : ""}
          ${guideHtml(false)}
          ${hist.map((m) => `<div class="cmsg ${m.role === "user" ? "me" : "ai"}">${esc(m.content)}</div>`).join("")}
          ${hist.length ? `<button type="button" class="pill coach-again" data-c="again">${ico("again")}질문 다시하기</button>` : ""}
        </div>
        <form id="coachForm" style="display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--line)">
          <button type="button" class="pill" data-c="guide2" title="질문 목록" aria-label="질문 목록" style="flex:none;padding:0 12px;display:inline-flex;align-items:center">${ico("list")}</button>
          <input id="coachIn" placeholder="예: 내일 인터벌 페이스는?" autocomplete="off" style="flex:1;min-width:0" />
          <button class="primary">보내기</button></form>
        <p class="hint" style="margin:0 12px 10px;font-size:11px">일반적인 코칭 기준의 자동 답변이에요. 통증이 계속되면 전문가 진료를 받으세요.</p>
      </div>`;
      const log = d.querySelector("#coachLog"); log.scrollTop = log.scrollHeight;
      d.querySelector('[data-c="x"]').onclick = () => d.close();
      d.querySelector('[data-c="clear"]').onclick = () => { hist = []; saveHist(); draw(); };
      const ag = d.querySelector('[data-c="again"]'); if (ag) ag.onclick = () => { hist = []; saveHist(); showAbout = false; draw(); d.querySelector("#coachLog").scrollTop = 0; }; // 처음 들어온 것처럼 다시 시작
      d.querySelector('[data-c="about"]').onclick = () => { showAbout = !showAbout; draw(); if (showAbout) d.querySelector("#coachLog").scrollTop = 0; };
      d.querySelector('[data-c="guide"]').onclick = () => openQuestions((q) => send(q)); // 💡 질문 목록 한눈에 보기 (화면 가득)
      d.querySelector('[data-c="guide2"]').onclick = () => openQuestions((q) => send(q)); // 입력칸 옆 💡 — 위로 올리지 않고 바로 다른 질문
      d.querySelectorAll("[data-q]").forEach((b) => { b.onclick = () => send(b.dataset.q); });
      d.querySelector("#coachForm").onsubmit = (e) => { e.preventDefault(); send(d.querySelector("#coachIn").value); };
    };
    async function send(q) {
      q = String(q || "").trim();
      if (!q) return;
      const I = await gather();
      const up = /강하게|세게|강한 운동|강한 훈련|더 힘들게|빡세게|강도.*(올려|올리|높여|높이)/.test(q), down = /더 쉽게|약하게|강도.*(내려|내리|낮춰|낮추)/.test(q);
      if (up || down) { // 🎚 강도를 바꿔 달라는 말 → 오늘 훈련의 '강도 조절하기'를 바로 열어요 (닫으면 대화로 돌아와요)
        const today = iso(new Date()), sess = (I.week || []).find((s) => s.date === today && !s.completed && DISC_OF[s.category]) || null;
        hist.push({ role: "user", content: q }, { role: "assistant", content: sess ? `오늘 훈련(${sess.title})을 한 단계 ${up ? "세게" : "쉽게"} 바꿔 봤어요. 마음에 들면 '이걸로 바꾸기'를 눌러 주세요.` : "오늘은 달력에 훈련이 없어요. 새로 하나 만들어 봤어요. '달력에 넣기'를 누르면 들어가요." });
        saveHist(); draw(); openAdjust(today, sess, { step: up ? 1 : -1 });
        return;
      }
      const more = await answerMore(q, I).catch(() => null);
      hist.push({ role: "user", content: q }, { role: "assistant", content: more || answer(q, I) });
      saveHist(); draw();
    }
    draw();
    if (!d.open) d.showModal();
  }

  // 바꾸기 전 훈련을 이 기기에 기억해 둬서 언제든 되돌릴 수 있어요 { 훈련번호: { row, to(바꾼 글) } }
  const ADJ = "zone.adj", ROWK = ["title", "category", "duration_min", "intensity", "notes"];
  const adjAll = () => { try { return JSON.parse(localStorage.getItem(ADJ) || "{}"); } catch (e) { return {}; } };
  const adjSave = (id, v) => { const a = adjAll(); if (v) a[id] = v; else delete a[id]; const k = Object.keys(a); k.slice(0, Math.max(0, k.length - 40)).forEach((x) => delete a[x]); try { localStorage.setItem(ADJ, JSON.stringify(a)); } catch (e) { /* 저장 공간 없음 */ } };
  // 🎚 강도 조절하기: 다섯 막대에서 강도를 고르고 −·+로 시간을 바꾸면 아래 훈련이 바로 바뀌어요. opt = { z: 처음 고를 강도(+1 = 한 단계 세게), done(바뀐 훈련) }
  async function openAdjust(dayIso, sess, opt) {
    opt = opt || {};
    const day = dayIso || iso(new Date()), I = await gather(day), U = TS.ui, saved = sess && adjAll()[sess.id];
    const base = saved && saved.to === sess.notes ? Object.assign({}, sess, saved.row) : sess || null; // 원래 계획 (전에 바꿨으면 그 전 것)
    const zS = (s) => (s.category === "휴식" ? 0 : zoneOf(s) || { 낮음: 2, 보통: 3, 높음: 4 }[s.intensity] || 2);
    const disc = base ? DISC_OF[base.category] || "run" : I.p && TS.discsOf ? TS.discsOf(I.p.sport)[0] : "run", low = lowLv(I), top = low ? 3 : disc === "brick" ? 4 : 5;
    const z0 = base ? zS(base) : 0, m0 = base ? +base.duration_min || 45 : 0, zN = sess ? zS(sess) : -1, mN = sess ? +sess.duration_min || (zN ? 45 : 0) : 0;
    let z = clamp(sess ? zN + (opt.step || 0) : 2 + (opt.step || 0), sess ? 0 : 1, 5), m = mN || m0 || 40, lock = "", touched = false;
    if (z > top && z !== zN) { lock = "lv"; z = Math.max(top, zN); }
    const maxM = Math.max(120, Math.min(300, m0 + 30)), near = (k) => { const q = new Date(day + "T00:00:00"); q.setDate(q.getDate() + k); const t = iso(q); return (I.week || []).some((s) => s.date === t && isHard(s)); };
    const race = ((I.p && I.p.races) || []).map((r) => Math.round((new Date(r.date + "T00:00:00") - new Date(day + "T00:00:00")) / 864e5)).filter((d) => d >= 0 && d <= 3).sort((a, b) => a - b)[0];
    const FEEL = U.FEEL, col = (window.ZONE && window.ZONE.colors) || [];
    const make = () => {
      if (sess && z === zN && (m === mN || !z)) return { s: sess, same: true };
      if (base && z === z0 && (m === m0 || !z)) return { s: Object.assign({}, base), undo: true };
      const o = buildAt(base, disc, z, Math.max(m, z ? minOf(z, disc) : 0), I); if (!o) return null;
      const why = !base ? `${FEEL[z]} 강도로 새로 넣은 훈련이에요.` : !z ? "쉬는 날로 바꿨어요." : z === z0 ? `시간을 ${m0}분에서 ${o.row.duration_min}분으로 바꿨어요.` : `강도를 '${FEEL[z0] || "휴식"}'에서 '${FEEL[z]}'로 바꿨어요.`;
      return { s: Object.assign({}, sess || {}, o.row, { notes: notesOf(o, why) }), main: o.main };
    };
    const tip = () => {
      if (lock) return lock === "lv" ? `지금 레벨에서는 '${FEEL[3]}'까지가 안전해요. 문진표에서 Z4·Z5를 켜면 더 세게 할 수 있어요.` : `브릭은 '${FEEL[4]}'까지 고를 수 있어요.`;
      if (z >= 3 && race != null && race <= 3) return race ? `대회가 ${race}일 남았어요. 쉽게 하는 게 좋아요.` : "대회 날이에요. 훈련은 쉬어 주세요.";
      if (z >= 4 && z > z0 && near(-1)) return "어제도 강한 훈련이 있었어요. 하루는 쉽게 해 주세요.";
      if (z >= 4 && z > z0 && near(1)) return "내일도 강한 훈련이 있어요. 내일은 한 단계 낮춰 주세요.";
      return "";
    };
    const btn = `<button type="button" class="ap-go" data-go></button>`;
    const d = TS.meSheet("adjDlg", "강도 조절하기", `<div class="aj"></div>`, `<div class="ap aj-f">${sess ? `<button type="button" data-rest>쉬기</button>` : ""}${btn}</div>`), box = d.querySelector(".aj"), go = d.querySelector("[data-go]");
    let cur;
    const draw = () => {
      cur = make(); const s = cur && cur.s, n = s && TS.parseNotes(s), tp = tip(), aim = z && window.ZONE && window.ZONE.target && disc !== "brick" && !(s && /언덕|오르막/.test(s.title)) ? window.ZONE.target(disc, z, z, disc === "run" ? ["", "", "", "", "T 페이스", "I 페이스"][z] : "") : "";
      const rd = n && n.ride && n.ride.ftp && n.ride.segs, g = rd && (rd.find((x) => x.r > 1) || rd.filter((x) => !x.w && !x.cd).sort((a, q) => q.m - a.m)[0]), pw = g && (g.seq ? Math.max(...g.seq.map((x) => x[1])) : g.on ? g.on[1] : g.p); // 자전거는 그 운동에서 실제로 밟을 와트
      const bars = s && z ? U.blocksOf(s) : [], km = s && z ? U.distOf(s) : "", two = [...km.matchAll(/([\d.]+)km/g)].map((x) => x[1]), kn = two.length === 2 ? [0, two.join("+"), "km"] : /^([\d.,~]+)\s*(.*)$/.exec(km), an = /^(.+?)(\/km|\/100m|W)$/.exec(aim);
      const nums = [kn ? [kn[1], kn[2], two.length === 2 ? "자전거 + 달리기" : "거리"] : 0, pw ? [String(window.BIKELIB.watt(pw, n.ride.ftp)), "W", "파워"] : an ? [an[1], an[2] === "W" ? "W" : "", an[2] === "W" ? "파워" : an[2] === "/km" ? "페이스 (1km)" : "페이스 (100m)"] : 0, n && z ? [String(n.rpe || RPE_OF[z]).replace("–", "~"), "/10", "힘든 정도"] : 0].filter(Boolean);
      box.innerHTML = `<div class="aj-z" role="radiogroup" aria-label="강도">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" aria-checked="${k === z}" class="${k === z ? "on" : ""}${k > top && k !== zN ? " no" : ""}" data-z="${k}" style="--c:${col[k - 1] || "#60a5fa"};--h:${22 + k * 13}px"><i></i><b>${FEEL[k].replace(" ", "<br>")}</b>${base && k === z0 ? "<u>계획</u>" : ""}</button>`).join("")}</div>
        <div class="aj-t${z ? "" : " off"}"><span>시간</span><button type="button" data-m="-5" aria-label="5분 줄이기"${!z || m <= minOf(z, disc) ? " disabled" : ""}>−</button><b>${z ? s ? s.duration_min || m : m : 0}<small>분</small></b><button type="button" data-m="5" aria-label="5분 늘리기"${!z || m >= maxM ? " disabled" : ""}>+</button></div>
        <div class="aj-c"><div class="aj-h"><b>${esc(s ? (z ? U.bare(s) : "휴식") : "만들 수 없어요")}</b>${z ? `<span style="--c:${col[z - 1]}">Z${z}</span>` : ""}</div>
          ${bars.length ? `<div class="aj-g" aria-hidden="true">${bars.map((q) => `<i style="flex:${q.m.toFixed(2)};height:${Math.round(Math.max(0.1, q.rest ? 0.08 : q.lv / 5) * 100)}%;background:${q.c}"></i>`).join("")}</div>` : ""}
          <p>${!z ? "푹 쉬고 다음 훈련을 준비해요." : cur && cur.main ? esc(cur.main) : ["", "노래도 부를 수 있는 세기", "편하게 대화할 수 있는 세기", "짧은 문장만 말할 수 있는 세기", "몇 마디만 겨우 하는 세기", "말을 할 수 없는 세기"][z]}</p>
          ${nums.length ? `<div class="hm-n">${nums.map(([v, u, k]) => `<div><b>${esc(v)}${u ? `<i>${u}</i>` : ""}</b><span>${k}</span></div>`).join("")}</div>` : ""}</div>
        ${tp ? `<p class="aj-n">${tp}</p>` : ""}`;
      go.disabled = !cur || !!cur.same; go.textContent = !cur || cur.same ? "지금 계획이에요" : cur.undo ? "원래 계획으로 되돌리기" : !sess ? "달력에 넣기" : z ? "이걸로 바꾸기" : "쉬는 날로 바꾸기";
      const rs = d.querySelector("[data-rest]"); if (rs) rs.classList.toggle("on", !z);
      box.querySelectorAll("[data-z]").forEach((b) => { b.onclick = () => { const k = +b.dataset.z; lock = ""; if (k > top && k !== zN) lock = low ? "lv" : "brick"; else { z = k; if (!touched) m = k === zN ? mN || m : k === z0 ? m0 || m : m; m = clamp(m, minOf(z, disc), maxM); } draw(); }; }); // 시간을 손대지 않았으면 원래 계획 강도를 고를 때 시간도 원래대로
      box.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => { touched = true; m = clamp((+b.dataset.m > 0 ? Math.floor(m / 5) : Math.ceil(m / 5)) * 5 + +b.dataset.m, minOf(z, disc), maxM); draw(); }; });
    };
    const rest = d.querySelector("[data-rest]"); if (rest) rest.onclick = () => { lock = ""; z = z ? 0 : zN || z0 || 2; draw(); };
    go.onclick = async () => {
      if (z > z0 && base && TS.plan && !TS.plan.can("coachHarder")) return;
      go.disabled = true;
      const s = cur.s, row = {}; ROWK.forEach((k) => { row[k] = s[k] == null ? null : s[k]; });
      const { error } = await (sess && sess.id ? db.from(TS.TABLE).update(row).eq("id", sess.id) : db.from(TS.TABLE).insert({ ...row, date: day, completed: false }));
      if (error) { go.disabled = false; TS.ask(TS.explainError(error).replace(/<[^>]+>/g, ""), "확인", null); return; }
      if (sess && sess.id) { const org = {}; ROWK.forEach((k) => { org[k] = base[k] == null ? null : base[k]; }); adjSave(sess.id, cur.undo ? null : { row: org, to: row.notes }); }
      d.close(); TS.reload();
      if (opt.done) opt.done(Object.assign({}, sess || {}, row));
    };
    draw();
  }

  TS.coach = { openChat, openAdjust, answer, buildAt, gather };
})();
