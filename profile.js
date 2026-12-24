// 선수 프로필 설정(9단계) + 훈련 계획 화면(주간·월간·연간·강도 기준)
(function () {
  const TS = window.TS;
  const E = TS.E;
  const { db, SPORTS, iso, addDays, mondayOf } = TS;
  const { parseTime, fmt, minLabel, num, DISC, discsOf, sportKey } = E;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);

  const PROFILE_TABLE = "athlete_profiles";
  // 로그인하면 사람마다 따로, 아니면 이 기기 공용("me")
  const PROFILE_ID_GUEST = "me";
  const pid = () => (TS.auth && TS.auth.user ? TS.auth.user.id : PROFILE_ID_GUEST);
  const LS_KEY = "training.profile";
  const DAY = ["월", "화", "수", "목", "금", "토", "일"];
  const COLS = [["pr", "최고 기록"], ["year", "올해 목표"], ["final", "최종 목표"]];
  const ENV = {
    swim: [["indoor", "실내 수영장"], ["outdoor", "야외 오픈워터"]],
    bike: [["indoor", "실내 트레이너"], ["outdoor", "야외 도로"]],
    run: [["indoor", "트레드밀·실내 트랙"], ["outdoor", "야외 도로·트랙"]],
  };
  const SESSION_MIN = [30, 45, 60, 75, 90, 120, 150, 180];
  const STEPS = ["종목", "신체 정보", "기준점 테스트", "훈련 일정", "주간 훈련량", "기록과 목표", "훈련 방식", "대회·목표", "확인"];
  const LV_COLOR = window.ZONE ? window.ZONE.colors : ["#60a5fa", "#22c55e", "#eab308", "#f97316", "#ef4444"]; // Z1~Z5 (zones.js와 같은 색)
  const LV_FG = (l) => (l === 3 ? "#422006" : "#fff");
  // 🚴 자전거 FTP 수준 (FTP를 모를 때 고르면 그 범위 중간값으로 계획을 짜요). m=남성(높은 범위)·f=여성(낮은 범위), W와 W/kg 함께 표기
  const BIKE_LV = [
    { k: "beginner", name: "초보자", m: [80, 120], f: [50, 80], mkg: [1.5, 2.0], fkg: [1.2, 1.6] },
    { k: "normal", name: "일반인", m: [120, 160], f: [80, 120], mkg: [2.0, 2.5], fkg: [1.6, 2.0] },
    { k: "inter", name: "중급자", m: [160, 220], f: [120, 160], mkg: [2.5, 3.5], fkg: [2.0, 2.8] },
    { k: "adv", name: "상급자", m: [220, 280], f: [160, 220], mkg: [3.5, 4.5], fkg: [2.8, 3.8] },
    { k: "elite", name: "엘리트 선수", m: [280, 350], f: [200, 280], mkg: [4.5, 5.5], fkg: [3.8, 4.8], plus: true },
  ];

  let profile = null, draft = null, step = 0, cloudOk = true;
  let doActiveDay = null, doReveal = false; // 📅 요일별 설정: 주간 캘린더에서 지금 보고 있는 요일 + 전환 애니메이션 플래그
  // ⚡ 빠른 시작: 처음 쓰는 사람은 3장(종목 → 나이 → 요일)만 묻고 바로 계획을 보여 줘요. 나머지는 나중에 '설정'에서
  let quick = false; const QSEQ = [0, 1, 3];
  const NUDGE = "자세히 작성하면 내 기록·주간 거리·대회에 맞춰 <b>더욱 디테일한 연습 스케줄</b>(훈련량·속도·심박)을 짜 드릴 수 있어요!";
  let planTab = "month", weekIdx = 0, monthIdx = 0, qIdx = 0, plan = null, weekDetail = false;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function getPath(o, p) { return p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o); }
  function setPath(o, p, v) {
    const ks = p.split("."); let a = o;
    ks.slice(0, -1).forEach((k) => { if (a[k] == null || typeof a[k] !== "object") a[k] = {}; a = a[k]; });
    a[ks[ks.length - 1]] = v;
  }
  const rec = (p, key, col = "pr") => (p.records && p.records[key] ? p.records[key][col] || "" : "");
  function emptyProfile() {
    return {
      sport: null, nickname: "", weight: "", height: "", age: "", maxHr: "", restHr: "",
      tests: {}, daysPerWeek: 3, days: [], weeklyHours: "", sessionMin: 60,
      volume: {}, env: { swim: "indoor", bike: "outdoor", run: "outdoor" },
      records: {}, goal: { event: "", time: "" }, philosophy: "polarized", lowPct: "80", mafAdj: "0", races: [],
    };
  }

  // ---------- 저장 ----------
  // 이 기기에 저장된 프로필이 누구 것인지 (다른 계정으로 바꿔 로그인하면 남의 프로필을 가져오지 않게)
  const OWNER_KEY = "training.profileOwner";
  const localOwner = () => { try { return localStorage.getItem(OWNER_KEY) || ""; } catch (e) { return ""; } };
  async function loadProfile() {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) { /* 무시 */ }
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : "";
    const own = localOwner();
    if (uid && own && own !== uid) local = null; // 다른 계정의 프로필 → 쓰지 않아요
    if (!uid) return local; // 로그인 전에는 서버의 공용(손님) 프로필을 쓰지 않아요
    const { data, error } = await db.from(PROFILE_TABLE).select("data").eq("id", pid()).maybeSingle();
    if (error) { cloudOk = false; return local; }
    cloudOk = true;
    return (data && data.data) || local;
  }
  async function saveProfile(p) {
    if (p && TS.auth && TS.auth.user) p.owner = TS.auth.user.id; // 이 프로필의 주인 (계정이 바뀌면 섞이지 않게)
    try { localStorage.setItem(LS_KEY, JSON.stringify(p)); localStorage.setItem(OWNER_KEY, TS.auth && TS.auth.user ? TS.auth.user.id : ""); } catch (e) { /* 무시 */ }
    if (!(TS.auth && TS.auth.user)) return; // 로그인 전에는 서버에 저장하지 않아요
    const { error } = await db.from(PROFILE_TABLE).upsert({ id: pid(), data: p, updated_at: new Date().toISOString() });
    cloudOk = !error;
  }
  // 📅 계획이 바뀌면 달력의 '앞으로 할' 자동 계획도 같이 바꿔요
  //  (오늘 이후 · 완료 안 한 · [자동 계획] 일정만. 완료한 날·코치로 바꾼 날·직접 넣은 일정은 그대로)
  let syncTimer = null, syncBusy = false;
  function scheduleSync() { clearTimeout(syncTimer); syncTimer = setTimeout(() => { syncCalendar().catch(() => {}); }, 1500); }
  function rowOf(s, d) {
    return { date: d, title: s.title, start_time: ({ 새벽: "05:00", 오전: "07:00", 오후: "18:30", 야간: "21:00" })[s.slot] || null,
      category: s.disc === "brick" ? "브릭" : DISC[s.disc].cat, duration_min: s.minutes || null,
      intensity: s.lvl <= 2 ? "낮음" : s.lvl === 3 ? "보통" : "높음", notes: notesText(s), completed: false };
  }
  async function syncCalendar() {
    if (!profile || syncBusy || profile.holdSync) return 0; // 대회를 추가하고 "나중에"를 고르면 자동으로 바꾸지 않아요
    syncBusy = true;
    try {
      // 설정이 바뀌면 → 이번 주부터 8주(대회가 있으면 대회까지) 달력·홈 일정을 새 계획 그대로 (완료한 훈련·코치가 바꾼 날은 그대로)
      const n = await applyPlanToCalendar();
      if (n) { const el = document.createElement("div"); el.className = "toast"; el.textContent = `📅 바뀐 설정대로 달력을 새로 짰어요 (${n}개)`; document.body.appendChild(el); setTimeout(() => el.remove(), 3500); }
      TS.reload();
      return n;
    } finally { syncBusy = false; }
  }
  // 🏁 홈에서 대회 추가 → 이 대회에 맞춰 스케줄을 바꿀지 물어보기
  const RACE_PRI = [["A", "A 메인", "시즌 목표 대회 — 이 날짜에서 거꾸로 연간 계획을 짜고, 2주 조정기 + 대회 후 회복까지 넣어요. 목표 거리도 이 대회로 맞춰요."],
    ["B", "B 중요", "전력으로 뛰지만 1~2주 전부터 양을 조금만 줄여요 (A 대회 준비 흐름은 유지)."],
    ["C", "C 연습", "훈련 삼아 뛰는 대회 — 조정기 없이 강한 훈련 하루로 생각해요."]];
  function openRaceAdd() {
    if (!profile) { openWizard(0); return; }
    const sk = sportKey(profile.sport), goals = E.GOALS[sk] || [];
    const hasA = (profile.races || []).some((r) => r.priority === "A" && r.date >= iso(new Date()));
    const st = { name: "", date: "", ev: (goals.find((g) => g[0] === (profile.goal || {}).event) || goals[1] || goals[0] || [""])[0], evText: "", pri: hasA ? "B" : "A" };
    let d = $("raceDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "raceDlg"; document.body.appendChild(d); }
    const draw = () => {
      d.innerHTML = `<div style="padding:18px;display:grid;gap:12px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">🏁 대회 추가</b><button type="button" class="link" data-r="x" style="font-size:20px">✕</button></div>
        <div class="fields" style="grid-template-columns:1fr 1fr"><label>대회 이름<input id="rName" value="${esc(st.name)}" placeholder="예: 춘천마라톤" /></label>
          <label>날짜<input id="rDate" type="date" min="${iso(new Date())}" value="${esc(st.date)}" /></label></div>
        ${(() => { // 종목과 대회가 안 맞으면 알려주기 (예: 수영 종목인데 마라톤 대회)
          const nm = (st.name || "").toLowerCase();
          const want = /마라톤|러닝|10k|5k|하프|풀코스/.test(nm) && !/철인|트라이|아이언/.test(nm) ? "육상" : /철인|트라이|아이언/.test(nm) ? "철인3종" : /그란폰도|자전거|사이클|라이딩/.test(nm) ? "자전거" : /수영|오픈워터/.test(nm) ? "수영" : null;
          return want && want !== profile.sport && !(want === "육상" && profile.sport === "철인3종") ? `<div class="note" style="margin:0">💡 지금 종목은 <b>${esc(profile.sport)}</b>이에요. '${esc(st.name)}'가 ${want} 대회라면 홈 오른쪽 위 종목 버튼에서 <b>${want}</b>으로 바꾼 뒤 추가해 주세요 — 그래야 거리·훈련이 맞게 짜여요.</div>` : "";
        })()}
        <div><div class="eyebrow" style="margin:0 0 6px">어떤 거리를 뛰나요? <span class="hint">(${esc(profile.sport)} 종목 기준)</span></div>
          <div class="chips">${goals.map(([k, n]) => `<button type="button" class="chip${st.ev === k ? " on" : ""}" data-ev="${k}">${esc(n)}</button>`).join("")}<button type="button" class="chip${st.ev === "etc" ? " on" : ""}" data-ev="etc">기타</button></div>
          ${st.ev === "etc" ? `<input id="rEv" class="mt" value="${esc(st.evText)}" placeholder="예: 트레일 30km" style="width:100%" />` : ""}</div>
        <div><div class="eyebrow" style="margin:0 0 6px">얼마나 중요한 대회인가요?</div>
          <div class="chips">${RACE_PRI.map(([k, n]) => `<button type="button" class="chip${st.pri === k ? " on" : ""}" data-pri="${k}">${n}</button>`).join("")}</div>
          <p class="hint" style="margin:6px 0 0">${esc(RACE_PRI.find((x) => x[0] === st.pri)[2])}</p></div>
        <div class="actions"><div class="right"><button type="button" data-r="x">취소</button><button type="button" class="primary" data-r="save">대회 저장</button></div></div></div>`;
      const keep = () => { st.name = d.querySelector("#rName").value; st.date = d.querySelector("#rDate").value; const e = d.querySelector("#rEv"); if (e) st.evText = e.value; };
      d.querySelectorAll('[data-r="x"]').forEach((b) => { b.onclick = () => d.close(); });
      d.querySelector("#rName").onchange = () => { keep(); draw(); }; // 이름을 다 쓰면 종목이 맞는지 다시 확인
      d.querySelectorAll("[data-ev]").forEach((b) => { b.onclick = () => { keep(); st.ev = b.dataset.ev; draw(); }; });
      d.querySelectorAll("[data-pri]").forEach((b) => { b.onclick = () => { keep(); st.pri = b.dataset.pri; draw(); }; });
      d.querySelector('[data-r="save"]').onclick = async () => {
        keep();
        if (!st.date) { d.querySelector("#rDate").focus(); return; }
        const evName = st.ev === "etc" ? st.evText : ((goals.find((g) => g[0] === st.ev) || [0, st.ev])[1]); // 화면에 보이는 이름으로 저장 (예: "하프 마라톤")
        const p = clone(profile);
        p.races = (p.races || []).concat([{ name: st.name, date: st.date, event: evName, priority: st.pri }]);
        if (st.pri === "A" && st.ev !== "etc") { p.goal = Object.assign({}, p.goal, { event: st.ev }); p.races.forEach((r) => { if (r.priority === "A" && r.date !== st.date && r.date >= iso(new Date())) r.priority = "B"; }); }
        p.holdSync = true; // 바꿀지 물어보기 전까지 달력은 그대로
        p.bySport = p.bySport || {}; if (p.sport) p.bySport[p.sport] = pickSport(p);
        await saveProfile(p); setProfile(p);
        d.close();
        await askScheduleChange(`🏁 ${st.name || "대회"} (${(goals.find((g) => g[0] === st.ev) || [0, evName])[1]}) · ${st.date.slice(5).replace("-", "/")} 를 등록했어요.`, st.pri);
      };
    };
    draw();
    d.showModal();
  }
  // 🚴 자전거 실내 ↔ 야외 바꾸기 (계획·달력이 따라 바뀌어요)
  async function setBikeEnv(v, kind = "bike") { // 자전거·달리기 실내/야외
    if (!profile) return;
    const p = clone(profile);
    p.env = Object.assign({}, p.env, { [kind]: v });
    p.bySport = p.bySport || {}; if (p.sport) p.bySport[p.sport] = pickSport(p);
    await saveProfile(p); setProfile(p);
    toastP(kind === "run" ? (v === "indoor" ? "🏠 트레드밀로 바꿨어요 — 페이스 옆에 속도(km/h), 언덕은 경사(%)로 알려 드려요" : "🌳 야외로 바꿨어요") : v === "indoor" ? "🏠 실내로 바꿨어요 — 자전거 훈련에 8분 이내 페달링 드릴이 들어가요" : "🌳 야외로 바꿨어요");
  }
  async function removeRace(idx) {
    if (!profile || !profile.races || !profile.races[idx]) return;
    const r = profile.races[idx];
    if (!await TS.ask(`🏁 ${r.name || "대회"} (${r.date})를 삭제할까요?`, "삭제", "취소")) return;
    const p = clone(profile);
    p.races.splice(idx, 1);
    p.holdSync = true;
    p.bySport = p.bySport || {}; if (p.sport) p.bySport[p.sport] = pickSport(p);
    await saveProfile(p); setProfile(p);
    await askScheduleChange(`🗑 ${r.name || "대회"}를 삭제했어요.`, r.priority);
  }
  async function askScheduleChange(head, pri) {
    const yes = await TS.ask(`${head}\n\n이 대회 일정에 맞춰 스케줄도 바꿀까요?\n• 대회 2주 전 조정기 · 대회 날 · 대회 후 회복이 들어가요${pri === "A" ? "\n• A 대회라 시즌 계획(기초 → 강화 → 조정기)도 이 날짜에 맞춰져요" : ""}\n• 완료한 훈련 · 코치로 바꾼 날 · 직접 넣은 일정은 그대로예요`, "네, 바꿔줘", "나중에");
    if (yes) {
      const n = await applyPlanToCalendar();
      const p = clone(profile); delete p.holdSync; await saveProfile(p); profile = p;
      toastP(`📅 대회에 맞춰 스케줄을 바꿨어요 (${n}개)`);
    } else toastP("대회만 저장했어요. 계획 화면에서 '지금 반영'을 누르면 언제든 스케줄에 넣을 수 있어요.");
    TS.reload();
    window.dispatchEvent(new Event("ts:profile"));
  }
  function toastP(msg) { const el = document.createElement("div"); el.className = "toast"; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 4000); }
  // 오늘부터 대회(+회복)까지 (4~16주) 앞으로의 자동 계획을 새 계획으로 바꿔요
  async function applyPlanToCalendar() {
    clearTimeout(syncTimer);
    if (!(TS.auth && TS.auth.user)) return 0; // 로그인 전에는 서버 일정표를 건드리지 않아요 (권한 오류 방지)
    const VS = makeVariants(profile), P = VS[pickIdx(VS)].plan; // 고른 안(A·B) 그대로
    const today = iso(new Date());
    const up = (profile.races || []).filter((r) => r.date >= today).map((r) => r.date).sort();
    const lastRace = up.length ? new Date(up[up.length - 1] + "T00:00:00") : null;
    const nW = savedCalWeeks() || (lastRace ? Math.min(16, Math.max(8, Math.ceil((lastRace - P.week(0).start) / (7 * 864e5)) + 2)) : 8); // 달력에 넣은 기간 그대로 (처음엔 8주, 대회가 있으면 대회까지)
    const end = iso(addDays(P.week(0).start, 7 * nW - 1));
    // 🏷️ 문진표 종목에 맞는 일정만 남겨요 (육상이면 달리기만, 수영이면 수영만, 자전거면 자전거만, 철인3종이면 셋 + 브릭)
    const okCat = new Set(discsOf(profile.sport).map((d) => DISC[d].cat).concat(discsOf(profile.sport).length > 1 ? ["브릭"] : []));
    const SPORT_CATS = ["수영", "사이클", "러닝", "브릭"];
    const wrongSport = (s) => SPORT_CATS.includes(s.category) && !okCat.has(s.category);
    const { data: old } = await TS.mine(db.from(TS.TABLE).select("id,date,notes,completed,category")).like("notes", "[자동 계획]%"); // 지나간 날까지 모두 확인
    const all = old || [];
    // 종목이 바뀌었으면: 아직 안 한(완료 안 된) 예전 종목 자동 일정은 지나간 날까지 모두 지워요 (완료한 기록은 그대로)
    const stale = all.filter((s) => !s.completed && wrongSport(s));
    const future = all.filter((s) => s.date >= today && !stale.includes(s));
    const keep = new Set(future.filter((s) => s.completed || /🧑‍🏫 코치:/.test(s.notes || "")).map((s) => s.date));
    const del = stale.concat(future.filter((s) => !keep.has(s.date)));
    if (del.length) await db.from(TS.TABLE).delete().in("id", del.map((x) => x.id));
    const rows = [];
    for (let i = 0; i < nW; i++) { const W = P.week(i); W.sessions.forEach((s) => { const dd = iso(addDays(W.start, s.day)); if (dd >= today && dd <= end && !keep.has(dd)) rows.push(rowOf(s, dd)); }); }
    if (rows.length) await db.from(TS.TABLE).insert(rows);
    return rows.length;
  }
  function setProfile(p) {
    // 예전에 "middle"처럼 내부 이름으로 저장된 대회 거리는 화면용 이름으로 바꿔서 보여줘요
    if (p && p.races && p.sport) { const G = E.GOALS[sportKey(p.sport)] || []; p.races.forEach((r) => { const g = G.find((x) => x[0] === r.event); if (g) r.event = g[1]; }); }
    profile = p;
    if (p) { // 📅 내가 설정을 바꿨을 때만 달력 계획을 다시 짜요 (앱을 나갔다 들어오는 것만으로는 그대로)
      const sig = JSON.stringify(Object.assign({}, p, { owner: 0, nickname: 0, holdSync: 0, updated_at: 0 }));
      const k = "zone.planSig." + ((TS.auth && TS.auth.user && TS.auth.user.id) || "local");
      let prev = null; try { prev = localStorage.getItem(k); localStorage.setItem(k, sig); } catch (e) { /* 무시 */ }
      if (prev && prev !== sig) scheduleSync();
    }
    TS.setSport(p ? p.sport : null);
    // #sportBtn은 상단 아이콘 버튼 → 아이콘(SVG) 그대로 둬요. (예전엔 '📋 문진표' 글자로 덮어써서 아이콘 칸 밖으로 삐져나왔음)
    window.dispatchEvent(new Event("ts:profile"));
  }

  // ---------- 설정 화면 ----------
  // 종목마다 따로 저장하는 문진표 항목 (이름·몸무게·나이·심박 같은 신체 정보는 공통)
  const SPORT_FIELDS = ["tests", "daysPerWeek", "days", "dayOpts", "weeklyHours", "sessionMin", "volume", "env", "records", "goal", "philosophy", "lowPct", "mafAdj", "races", "goalSetAt", "allowHi", "stroke"];
  const pickSport = (p) => { const o = {}; SPORT_FIELDS.forEach((k) => { if (p[k] !== undefined) o[k] = clone(p[k]); }); return o; };
  // 지금 종목 설정은 보관하고, 바꿀 종목의 저장된 설정을 불러와요 (없으면 지금 설정을 그대로 시작점으로)
  function withSport(p, sport) {
    const next = clone(p);
    next.bySport = next.bySport || {};
    if (p.sport) next.bySport[p.sport] = pickSport(p);
    if (next.bySport[sport]) Object.assign(next, clone(next.bySport[sport]));
    next.sport = sport;
    if (!E.GOALS[sportKey(sport)].some((g) => g[0] === (next.goal || {}).event)) next.goal = { event: "", time: (next.goal || {}).time || "" };
    return next;
  }
  const hasSaved = (sport) => !!(profile && (profile.sport === sport || (profile.bySport && profile.bySport[sport])));

  function openWizard(startStep = 0, sport) {
    draft = Object.assign(emptyProfile(), profile ? clone(sport && sport !== profile.sport ? withSport(profile, sport) : profile) : {});
    if (!draft.nickname && TS.auth && TS.auth.member) draft.nickname = TS.auth.member.nickname; // 새 문진표: 계정 닉네임으로 시작
    if (sport && !profile) draft.sport = sport;
    draft.env = Object.assign({ swim: "indoor", bike: "outdoor", run: "outdoor" }, draft.env);
    draft.tests = draft.tests || {};
    draft.goal = draft.goal || { event: "", time: "" };
    // 🆕 '처음부터 다시 쓰기'(startStep 0, 종목 지정 없음)는 종목·요일을 아무것도 선택 안 된 빈 상태로 시작해요 (신체 정보·닉네임은 유지)
    if (startStep === 0 && !sport) { draft.sport = null; draft.days = []; draft.dayOpts = {}; draft.goal = { event: "", time: "" }; draft.goalSetAt = ""; }
    // startStep>0 또는 종목을 받고 들어오면(종목 전환) 종목 질문 다음부터, 아니면 처음부터
    if (sport || startStep > 0) { const qs = curList(), si = qs.findIndex((q) => q.id === "sport"); step = sport && si >= 0 ? Math.min(si + 1, qs.length - 1) : (si >= 0 ? si + 1 : 0); }
    else step = 0;
    $("wizard").classList.add("show");
    document.body.style.overflow = "hidden";
    $("wzClose").style.visibility = profile ? "visible" : "hidden";
    renderStep();
  }
  function closeWizard() { $("wizard").classList.remove("show"); document.body.style.overflow = ""; }

  // type "time": 숫자만 쳐도 31:00처럼 자동으로 콜론이 들어가요
  function field(label, path, unit, ph, type = "number") {
    const v = getPath(draft, path);
    const isTime = type === "time";
    const attrs = isTime ? 'type="text" inputmode="decimal" data-time="1"' : `type="${type}" ${type === "number" ? 'inputmode="decimal"' : ""}`;
    return `<label>${label}<div class="unit"><input ${attrs} data-f="${path}" value="${esc(v)}" placeholder="${esc(ph)}" />${unit ? `<span>${unit}</span>` : ""}</div></label>`;
  }

  // ── Planfit식 한 화면 = 질문 하나 (ZONE 리디자인 시안) ──
  function qHead(title, sub) { return `<div class="qhead"><h2>${title}</h2>${sub ? `<p class="qsub">${sub}</p>` : ""}</div>`; }
  function qcard(attr, emoji, title, desc, on, rec) {
    return `<button type="button" class="qc${on ? " on" : ""}" ${attr}>${emoji ? `<span class="qc-e">${emoji}</span>` : ""}<span class="qc-main"><span class="qc-t">${title}</span>${desc ? `<span class="qc-d">${desc}</span>` : ""}${rec ? `<span class="qc-rec">${rec}</span>` : ""}</span></button>`;
  }
  function qfield(label, path, unit, ph, type) {
    const v = getPath(draft, path), isTime = type === "time";
    const attrs = isTime ? 'type="text" inputmode="decimal" data-time="1"' : `type="${type || "number"}" ${type === "text" ? "" : 'inputmode="decimal"'}`;
    return `<label class="qf"><span class="qf-l">${label}</span><span class="qf-in"><input ${attrs} data-f="${path}" value="${esc(v)}" placeholder="${esc(ph)}" />${unit ? `<span class="qf-u">${unit}</span>` : ""}</span></label>`;
  }

  function qWelcome() {
    return `<div class="wel"><div class="wel-glow"></div>
      <div class="wel-hero">
        <div class="wel-mark"><svg viewBox="0 0 104 104" width="104" height="104" fill="none" aria-hidden="true"><defs><linearGradient id="zgw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient></defs><circle cx="52" cy="52" r="47" stroke="url(#zgw)" stroke-width="3" opacity=".22"/><circle cx="52" cy="52" r="36" stroke="url(#zgw)" stroke-width="3.5" opacity=".4"/><circle cx="52" cy="52" r="25" stroke="url(#zgw)" stroke-width="4" opacity=".65"/><circle cx="52" cy="52" r="9" fill="url(#zgw)"/></svg></div>
        <div class="wel-logo">ZONE</div>
        <p class="wel-tag">러닝 · 수영 · 자전거 · 철인3종<br><b>내 기록에 맞춘 단 하나의 훈련 계획</b></p>
      </div>
      <div class="wel-feats">
        <div class="wel-feat"><span class="wf-ic"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4M8 14h3"/></svg></span><div><div class="wt">요일·시간만 알려주면</div><div class="wd">이번 주 할 운동을 거리·페이스까지 짜 드려요</div></div></div>
        <div class="wel-feat"><span class="wf-ic"><svg viewBox="0 0 24 24"><path d="M3 12h4l2 6 4 -14 2 8 2 -3h4"/></svg></span><div><div class="wt">내 심박·기록 기준</div><div class="wd">5개 강도 존으로 딱 맞는 강도를 알려줘요</div></div></div>
        <div class="wel-feat"><span class="wf-ic"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 6.2a3 3 0 0 1 0 5.6M18 20a5.5 5.5 0 0 0 -3 -5"/></svg></span><div><div class="wt">함께 달리는 커뮤니티</div><div class="wd">친구 기록을 보고 좋아요·댓글로 응원해요</div></div></div>
      </div>
      <p class="wel-terms">계속하면 <b>만 14세 이상</b>이며 ZONE의 <b>이용약관</b>과 <b>개인정보처리방침</b>에 동의하는 것으로 봅니다.</p></div>`;
  }
  function qPurpose() {
    const opts = [["대회", "🏁", "목표 대회 완주·기록", "마라톤·대회를 준비해요"], ["기록", "⚡", "기록 단축", "지금보다 더 빨라지고 싶어요"], ["건강", "💪", "체력·건강 유지", "꾸준히 운동하는 습관을 만들어요"], ["감량", "🔥", "체중 감량", "운동으로 살을 빼고 건강해져요"], ["입문", "🌱", "운동 입문", "러닝·수영을 이제 막 시작했어요"]];
    return qHead("ZONE으로 무엇을 이루고 싶으세요?", "목적에 맞춰 훈련 방향과 추천이 달라져요.") + `<div class="qopts cards">${opts.map(([v, e, t, d]) => qcard(`data-purpose="${v}"`, e, t, d, draft.purpose === v)).join("")}</div>`;
  }
  function qSport() {
    return qHead("어떤 종목을 훈련하시나요?", "종목에 맞춰 기록 칸과 훈련 계획이 만들어져요.") + `<div class="qopts cards">${Object.entries(SPORTS).map(([n, s]) => qcard(`data-sport="${n}"`, s.icon, n, s.desc, draft.sport === n)).join("")}</div>`;
  }
  function qTermLv() {
    const m = (TS.explain && TS.explain.mode) ? TS.explain.mode() : "easy";
    return qHead("용어를 어떻게 보여드릴까요?", "Z2·FTP·페이스 같은 운동 용어요. 나중에 바꿀 수 있어요.") + `<div class="qopts">` +
      qcard(`data-explain="easy"`, "🐣", "쉬운 말 버전", "어려운 용어를 쉬운 말로 바꿔서 보여줄게요", m === "easy", "천천히 쉽게 안내해 드릴게요!") +
      qcard(`data-explain="pro"`, "🎓", "전문 용어 버전", "Z2·FTP 그대로 — 누르면 정확한 뜻·기준을 알려줘요", m === "pro", "전문 용어로 바로 안내할게요!") + `</div>`;
  }

  function hrHintText() {
    const age = num(draft.age), mx = num(draft.maxHr);
    if (mx) return `측정한 최대심박 ${Math.round(mx)}bpm을 써요.`;
    if (age) return `나이로 추정한 최대심박 약 <b>${Math.round(208 - 0.7 * age)}bpm</b>, MAF 약 <b>${180 - age}</b>. 추정값은 틀릴 수 있어서, 다음 단계의 LTHR 테스트를 권해요.`;
    return "나이를 적으면 최대심박·MAF를 계산해 드려요.";
  }
  function qAge() {
    return qHead("나이가 어떻게 되시나요?", "심박·강도 구간을 계산하는 데 써요. 외부에 공개되지 않아요.") +
      `<div class="qform">${qfield("닉네임", "nickname", "", "예: 찬욱", "text")}${qfield("나이", "age", "세", "예: 32")}</div><p class="qnote" id="hrHint">${hrHintText()}</p>`;
  }
  function qSex() {
    if (!draft.sex) draft.sex = "m";
    const opts = [["m", "", "남성"], ["f", "", "여성"]];
    return qHead("성별이 어떻게 되시나요?", "레벨 기준 기록이 성별에 따라 달라요. 외부에 공개되지 않아요.") + `<div class="qopts">${opts.map(([k, e, l]) => qcard(`data-sex="${k}"`, e, l, "", draft.sex === k)).join("")}</div>`;
  }
  function qBody() {
    return qHead("키와 몸무게를 알려주세요", "자전거 파워(몸무게 대비)와 운동량 추정에 써요. 모르면 비워도 돼요.") +
      `<div class="qform">${qfield("키", "height", "cm", "예: 175")}${qfield("몸무게", "weight", "kg", "예: 68")}</div>`;
  }
  function qHr() {
    return qHead("심박을 알고 계신가요?", "모르면 건너뛰어도 돼요 — 나이로 추정할게요.") +
      `<div class="qform">${qfield("최대심박", "maxHr", "bpm", "예: 192")}${qfield("안정시 심박", "restHr", "bpm", "예: 52")}</div><p class="qnote" id="hrHint">${hrHintText()}</p>`;
  }

  function testPreview() {
    const out = [], ds = discsOf(draft.sport); // 고른 종목의 기준점만 (수영이면 수영만, 철인3종은 세 종목)
    const b = E.bikeInfo(draft), s = E.swimInfo(draft);
    if (ds.includes("swim") && s && s.tested) out.push(`🏊 CSS <b>${fmt(s.css)}/100m</b>`);
    if (ds.includes("bike") && b) out.push(`🚴 FTP <b>${b.ftp}W</b>${b.wkg ? ` (${b.wkg.toFixed(2)}W/kg)` : ""}`);
    if (ds.includes("bike") && num((draft.tests || {}).lthrBike)) out.push(`🚴 사이클 LTHR <b>${draft.tests.lthrBike}bpm</b>`);
    const r = ds.includes("run") ? E.runInfo(draft) : null;
    if (r && /테스트/.test(r.src)) out.push(`🏃 VDOT <b>${r.vdot.toFixed(1)}</b> (T ${fmt(r.T)}/km)`);
    if (ds.includes("run") && num((draft.tests || {}).lthrRun)) out.push(`🏃 러닝 LTHR <b>${draft.tests.lthrRun}bpm</b>`);
    return out.length ? out.join(" · ") : "아직 입력한 테스트가 없어요. 비워두면 기록·나이로 추정하고, 계획 첫 주에 테스트를 넣어 드려요.";
  }
  function stepTests() {
    const ds = discsOf(draft.sport);
    const fem = draft.sex === "f", curFtp = num((draft.tests || {}).ftp), lvSel = (draft.tests || {}).ftpLevel;
    // 🚴 FTP 수준 선택 칩 (성별 기준 W·W/kg 범위). 고른 수준으로 계획 강도를 맞춰요.
    const bikeLvPicker = `<p class="hint" style="margin:8px 0 6px"><b>지금 수준</b>을 골라주세요 — 맞게 강도를 짜드려요. <span style="color:var(--muted,#a4aec0)">(${fem ? "여성" : "남성"} 기준)</span></p>
      <div class="ftplv">${BIKE_LV.map((l) => { const w = fem ? l.f : l.m, kg = fem ? l.fkg : l.mkg, plus = l.plus ? "+" : "", on = lvSel === l.k; return `<button type="button" class="ftplv-b${on ? " on" : ""}" data-ftplv="${l.k}"><b>${l.name}</b><span class="ftplv-w">${w[0]}~${w[1]}${plus}W</span><span class="ftplv-kg">${kg[0].toFixed(1)}~${kg[1].toFixed(1)}${plus} W/kg</span></button>`; }).join("")}</div>`;
    // 수준 선택/직접 입력 상태에 맞춘 FTP 질문
    const ftpQ = curFtp ? `✅ FTP <b>${curFtp}W</b> 기준으로 계획을 짜요.`
      : lvSel ? `✅ <b>${(BIKE_LV.find((x) => x.k === lvSel) || {}).name || ""}</b> 수준으로 강도를 맞췄어요. <b>정확한 FTP를 아시나요?</b> 알면 넣으면 더 정확해져요.`
      : `<b>정확한 FTP를 아시나요?</b> 알면 넣으세요. 모르면 위에서 수준을 골라주세요.`;
    const card = {
      run: `<div class="card"><h3>🏃 달리기 — VDOT · LTHR</h3>
        <p class="hint" style="margin-top:0">최근 5K·10K를 <b>최대로 달린 기록</b>을 적으면 VDOT와 E/M/T/I/R 페이스를 계산해요. 대회 기록이나 혼자 잰 타임트라이얼 모두 괜찮아요.</p>
        <div class="fields">${field("5K 기록", "tests.run5k", "", "예: 22:30", "time")}${field("10K 기록", "tests.run10k", "", "예: 47:00", "time")}</div>
        <p class="hint mt" style="margin-bottom:6px"><b>LTHR:</b> 혼자 30분 최대로 달리기 → 10분째 랩 버튼 → 마지막 20분 평균 심박</p>
        <div class="fields">${field("러닝 LTHR", "tests.lthrRun", "bpm", "예: 172")}</div></div>`,
      bike: `<div class="card"><h3>🚴 자전거 — FTP</h3>
        ${bikeLvPicker}
        <p class="hint" style="margin:14px 0 6px">${ftpQ}</p>
        <div class="fields">${field("FTP", "tests.ftp", "W", "예: 247")}</div>
        <details class="q-detail"><summary>20분 테스트로 재는 법 · 심박</summary>
        <p class="hint" style="margin-top:8px">충분히 워밍업 → <b>20분 최대</b>로 타기 → 평균 파워 × 0.95 = FTP. 예: 260W → 247W.</p>
        <div class="fields">${field("20분 테스트 평균", "tests.ftp20", "W", "예: 260")}${field("사이클 LTHR", "tests.lthrBike", "bpm", "예: 165")}</div></details></div>`,
      swim: `<div class="card"><h3>🏊 수영 — CSS</h3>
        <p class="hint" style="margin-top:0">다이빙 없이 벽을 밀고 <b>400m 최대 → 완전 회복 → 200m 최대</b>. (400 − 200) ÷ 2 = 100m당 CSS. 예: 6:30, 3:10 → 1:40/100m</p>
        <div class="fields">${field("400m 테스트", "tests.css400", "", "예: 6:30", "time")}${field("200m 테스트", "tests.css200", "", "예: 3:10", "time")}</div>
        <p class="hint mt" style="margin-bottom:6px">CSS 테스트를 안 했다면 <b>1500m 대회(또는 최대) 기록</b>으로도 계산해요 (CSS ≈ 1500m 평균 페이스).</p>
        <div class="fields">${field("1500m 대회 기록", "tests.swim1500", "", "예: 26:40", "time")}</div></div>`,
    };
    return `<h2>기준점 테스트</h2>
      ${ds.map((d) => card[d]).join("")}`;
  }

  const dayMin = (d) => num(((draft.dayOpts || {})[d] || {}).min) || num(draft.sessionMin) || 60;
  const isTwice = (o) => !!(o.twice || o.slot === "both"); // 하루 2번 (옛 'both' 호환)
  const dayTotal = (d) => { const o = (draft.dayOpts || {})[d] || {}; return dayMin(d) + (isTwice(o) ? num(o.min2) || 45 : 0); };
  function timeHint() {
    const n = draft.days.length, wh = num(draft.weeklyHours);
    if (!n) return "요일을 고르면 주간 훈련 시간을 계산해 드려요.";
    const tot = draft.days.reduce((a, d) => a + dayTotal(d), 0);
    if (wh && wh * 60 < tot) return `요일별 시간 합계 ${minLabel(tot)}인데 주당 ${wh}시간이에요. 주당 시간에 맞춰 줄여서 계획할게요.`;
    return `요일별 시간 합계 주 ${minLabel(tot)}로 계획할게요.`;
  }
  function dayOptsCard() {
    draft.dayOpts = draft.dayOpts || {};
    draft.days = draft.days || [];                                 // 빈 상태로 시작 — 사용자가 직접 요일을 골라요
    draft.daysPerWeek = draft.days.length;                          // 빈도 = 고른 요일 수 (자동)
    const tri = discsOf(draft.sport).length > 1;
    (draft.days || []).forEach((d) => { const oo = draft.dayOpts[d]; if (oo && oo.slot === "both") { oo.twice = true; oo.slot = "am"; oo.slot2 = oo.slot2 || "pm"; } }); // 옛 'both' → 하루 2번(오전+오후)로 이전
    const o = (d) => draft.dayOpts[d] || {};
    const sel = (d, key, opts, cur) => `<select data-dopt="${d}:${key}">${opts.map(([v, l]) => `<option value="${v}"${String(cur) === String(v) ? " selected" : ""}>${l}</option>`).join("")}</select>`;
    const SKO = { dawn: "새벽", am: "오전", pm: "오후", night: "야간" };
    const slotLbl = (v) => SKO[v] || "시간대 자유";
    const TIMES = [["", "상관없음"], ["dawn", "새벽"], ["am", "오전"], ["pm", "오후"], ["night", "야간"]];
    const BRICK_MIN = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60].map((m) => [m, m + "분"]);
    const PREF_ICON = { hard: "🔥", easy: "🌿" };
    // 📅 주간 캘린더: 쉬는 날을 누르면 운동일로 추가, 운동일을 누르면 그 날 설정으로 전환.
    if (doActiveDay == null || !draft.days.includes(doActiveDay)) doActiveDay = draft.days[0];
    const act = doActiveDay;
    const strip = `<div class="do-cal">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const on = draft.days.includes(i), active = i === act, oo = o(i), twice = isTwice(oo);
      const badge = on ? (twice ? "2회" : (PREF_ICON[oo.pref] || "") + Math.round(dayMin(i)) + "분") : "＋";
      return `<button type="button" class="do-cal-c${on ? " tr" : " rest"}${active ? " on" : ""}" data-doday="${i}"><span class="do-cal-dow">${DAY[i]}</span><span class="do-cal-b">${badge}</span></button>`;
    }).join("")}</div>`;
    // 활성 요일 상세 (전환 때만 살짝 슬라이드-인) — 고른 날이 없으면 숨겨요
    const f = (label, html, wide) => `<label class="do-f${wide ? " wide" : ""}"><span>${label}</span>${html}</label>`;
    const rev = doReveal ? " do-reveal" : ""; doReveal = false;
    const canRemove = draft.days.length > 1; // 최소 하루는 남겨요
    const detail = !draft.days.length ? "" : (() => { const d = act, twice = isTwice(o(d)); return `<div class="do-card${rev}"><div class="do-head"><span class="do-day">${DAY[d]}</span><span class="do-sum"><b style="color:var(--text,#f2f5fa)">${DAY[d]}요일</b> · ${twice ? `${slotLbl(o(d).slot)} + ${slotLbl(o(d).slot2)} · 두 번` : slotLbl(o(d).slot)}</span>${canRemove ? `<button type="button" class="do-rest-b" data-dorest="${d}">쉬는 날로</button>` : ""}</div>
        <div class="do-grid">
          ${f("시간대", sel(d, "slot", TIMES, o(d).slot || ""))}
          ${f(twice ? "① 운동 시간" : "운동 시간", sel(d, "min", SESSION_MIN.map((m) => [m, minLabel(m)]), dayMin(d)))}
          ${f("강도", sel(d, "pref", [["auto", "자동"], ["hard", "강하게"], ["easy", "가볍게"]], o(d).pref || "auto"))}
          ${tri ? f(twice ? "① 종목" : "종목", sel(d, "disc", [["auto", "자동"], ["swim", "수영"], ["bike", "자전거"], ["run", "달리기"], ["brick", "브릭 (자전거+달리기)"]], o(d).disc || "auto")) : ""}
        </div>${o(d).disc === "brick" ? `<div class="do-sub"><div class="do-sub-t">🚴🏃 브릭 설정</div><div class="do-grid">
          ${f("순서", sel(d, "brickOrder", [["bike_run", "자전거 → 달리기"], ["run_bike", "달리기 → 자전거"]], o(d).brickOrder || "bike_run"))}
          ${f("시간 나누기", sel(d, "brickSplit", [["auto", "자동 (자전거 7:달리기 3)"], ["manual", "직접 정하기"]], o(d).brickSplit || "auto"))}
          ${o(d).brickSplit === "manual" ? f("자전거(분)", sel(d, "brickBike", BRICK_MIN, num(o(d).brickBike) || 40)) + f("달리기(분)", sel(d, "brickRun", BRICK_MIN, num(o(d).brickRun) || 20)) : ""}
        </div></div>` : ""}
        <button type="button" class="do-twice-b${twice ? " on" : ""}" data-dotwice="${d}">${twice ? "✓ 하루 2번 운동 (끄려면 누르기)" : "＋ 이 날 하루 2번 운동"}</button>${twice ? `<div class="do-sub"><div class="do-sub-t">② 두 번째 운동</div><div class="do-grid">
          ${f("시간대", sel(d, "slot2", TIMES, o(d).slot2 || ""))}
          ${f("운동 시간", sel(d, "min2", SESSION_MIN.map((m) => [m, minLabel(m)]), num(o(d).min2) || 45))}
          ${tri ? f("종목", sel(d, "disc2", [["auto", "자동"], ["swim", "수영"], ["bike", "자전거"], ["run", "달리기"]], o(d).disc2 || "auto")) : `<div class="do-f"><span>강도</span><div class="do-note">가벼운 두 번째 훈련</div></div>`}
        </div></div>` : ""}</div>`; })();
    return `<div class="card"><h3>운동 요일 · 시간</h3>
      <p class="hint" style="margin-top:0">📅 운동할 날을 눌러 켜고(＋), 그 날의 시간·강도를 정해요.${tri ? " 철인3종은 종목도요." : ""}</p>
      ${strip}
      ${detail}
      <p class="hint">${draft.days.length
        ? `지금 주 <b>${draft.days.length}회</b> 운동이에요. '자동'으로 두면 80/20 원칙에 맞춰 강한 날·쉬운 날을 띄워 배치하고, 시간이 가장 많은 날이 롱 세션이 돼요.`
        : `아직 고른 날이 없어요 — 위에서 운동할 날(＋)을 눌러 시작하세요.`}</p></div>`;
  }
  function qFreq() {
    const n = draft.daysPerWeek;
    return qHead("일주일에 몇 번 운동하세요?", "운동할 수 있는 횟수에 맞춰 계획을 짜요.") + `<div class="chips grid7">${[1, 2, 3, 4, 5, 6, 7].map((c) => `<button type="button" class="chip${c === n ? " on" : ""}" data-cnt="${c}">${c}회</button>`).join("")}</div>`;
  }
  function qDays() {
    const n = draft.daysPerWeek, dbl = draft.days.filter((d) => isTwice((draft.dayOpts || {})[d] || {}));
    return qHead("무슨 요일에 하세요?", `고른 요일에 맞춰 운동을 배치해요. <b>${n}개</b> 골라주세요 <span class="hint">(${draft.days.length}/${n})</span>`) +
      `<div class="chips grid7">${DAY.map((d, i) => `<button type="button" class="chip${draft.days.includes(i) ? " on" : ""}" data-day="${i}">${d}</button>`).join("")}</div>` +
      (draft.days.length ? `<h3 class="mt">하루에 2번 운동하는 날 <span class="hint">(없으면 넘어가세요)</span></h3><div class="chips grid7">${draft.days.map((d) => `<button type="button" class="chip${dbl.includes(d) ? " on" : ""}" data-dbl="${d}">${DAY[d]}</button>`).join("")}</div>${dbl.length ? `<p class="qnote">👉 주 ${draft.days.length}일 · 총 <b>${draft.days.length + dbl.length}회</b> (${dbl.map((d) => DAY[d]).join(", ")}요일 2번). 시간대·종목은 '요일별 설정'에서 정해요.</p>` : ""}` : "");
  }
  function qDur() {
    return qHead("한 번에 얼마나 운동하세요?", "평소 1회 운동 시간이에요.") +
      `<div class="chips">${SESSION_MIN.map((m) => `<button type="button" class="chip${+draft.sessionMin === m ? " on" : ""}" data-smin="${m}">${minLabel(m)}</button>`).join("")}</div>` +
      `<div class="qform mt">${qfield("일주일에 쓸 수 있는 시간", "weeklyHours", "시간", "예: 6")}</div><p class="qnote" id="timeHint">${timeHint()}</p>`;
  }
  function qDayOpts() {
    return qHead("언제 · 얼마나 운동하세요?", "운동할 요일을 눌러 켜고, 그 날 시간·강도를 정하면 거기에 맞춰 계획을 짜요.") + dayOptsCard();
  }
  function qPlace() {
    const ds = discsOf(draft.sport);
    return qHead("주로 어디서 훈련하세요?", ds.length > 1 ? "종목마다 실내·실외를 골라주세요." : "") +
      ds.map((d) => `<div class="mt"><div class="eyebrow" style="margin-bottom:8px">${DISC[d].icon} ${DISC[d].name}</div><div class="chips">${ENV[d].map(([v, l]) => `<button type="button" class="chip${draft.env[d] === v ? " on" : ""}" data-env="${d}:${v}">${l}</button>`).join("")}</div></div>`).join("");
  }
  function qStroke() {
    const opts = [["free", "🏊", "자유형"], ["back", "🔙", "배영"], ["breast", "🐸", "평영"], ["fly", "🦋", "접영"], ["im", "🔀", "개인혼영(IM)"]];
    return qHead("주 종목(영법)은 무엇인가요?", "고른 영법에 맞는 드릴 6가지를 매번 넣어 드려요.") + `<div class="qopts">${opts.map(([v, e, l]) => qcard(`data-stroke="${v}"`, e, l, "", (draft.stroke || "free") === v)).join("")}</div>`;
  }

  function qVol() {
    const ds = discsOf(draft.sport);
    const isBike = ds.includes("bike");
    return qHead("요즘 주간 거리는 얼마나 되나요?", "지금 일주일에 실제로 하는 양이에요. 강도별 상한 계산에 써요. 모르면 비워두세요.") +
      `<div class="qform">${ds.map((d) => qfield(`${DISC[d].icon} ${DISC[d].name} 주간 거리`, `volume.${d}`, DISC[d].unit, DISC[d].ph)).join("")}</div>` +
      `<div class="card mt" id="lvPreview">${levelCard(E.levelOf(draft))}${hiAsk(draft, E.levelOf(draft))}</div>`;
  }
  // 🚴 자전거/철인3종 자전거 안내 스텝 (문진표 끝부분) — 담백·임팩트
  function qBikeInfo() {
    return qHead("🚴 자전거 스케줄 안내", "") +
      `<div class="card" style="line-height:1.55">
        <div style="font-size:18px;font-weight:800">30~90분 · 파워존 기반</div>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;gap:10px;align-items:flex-start"><span style="font-size:17px">⏱️</span><span><b>시간 기반 스케줄</b><br><span style="color:var(--muted,#a4aec0)">거리 대신 시간으로 짜드려요.</span></span></div>
          <div style="display:flex;gap:10px;align-items:flex-start"><span style="font-size:17px">⚡</span><span><b>FTP 테스트 → 입력</b><br><span style="color:var(--muted,#a4aec0)">직접 테스트해서 FTP를 넣으면 <b style="color:var(--text,#f2f5fa)">더욱 정확한 스케줄</b>이 나와요. (기준점 테스트 화면에서 입력)</span></span></div>
        </div>
      </div>`;
  }
  function qComeback() {
    const EM = { "": "🔥", w2: "🙂", m1: "😌", m3: "🌱", m6: "🐢" };
    return qHead("규칙적으로 운동한 지 얼마나 됐나요?", "쉬다가 다시 시작하면 처음 몇 주는 양을 줄여 몸을 깨워요.") +
      `<div class="qopts">${CB_OPTS.map(([k, l]) => qcard(`data-cb="${k}"`, EM[k] || "•", l, "", (draft.comeback || "") === k)).join("")}</div>`;
  }

  // rows: [키, 이름, 예시] — 키가 "#"이면 종목 제목 줄. FTP·W/kg 말고는 모두 시간 칸(자동 콜론)
  function recTable(rows) {
    return `<div class="rec-head"><span></span>${COLS.map((c) => `<span>${c[1]}</span>`).join("")}</div>` +
      rows.map(([k, l, ph]) => k === "#" ? `<div class="rec-group">${l}</div>` : `<div class="rec-row"><span class="rec-lbl">${l}</span>${COLS.map(([c]) =>
        `<input data-rec="${k}" data-col="${c}" ${/bike\.(ftp|wkg)/.test(k) ? 'inputmode="decimal"' : 'inputmode="decimal" data-time="1"'} value="${esc(rec(draft, k, c))}" placeholder="${c === "pr" ? esc(ph || "") : ""}" />`).join("")}</div>`).join("");
  }
  const swimRows = (st, ds) => ds.map((d) => [`swim.${st}.${d}`, `${d}m`, E.SWIM_PH[d]]);
  const runRows = (list) => E.RUN_EVENTS.filter((e) => !list || list.includes(e[0])).map(([l, , ph]) => [`run.${l}`, l, ph]);
  const bikeRows = () => [["bike.ftp", "FTP (W)", "250"], ["bike.wkg", "FTP (W/kg)", "5.0"], ["bike.tt40", "40km 기록", "1:00:00"]];
  function stepRecords() {
    const s = draft.sport;
    let body;
    if (s === "수영") body = Object.entries(E.SWIM_EVENTS).map(([st, ds], i) => `<details class="card"${i === 0 ? " open" : ""}><summary>${st}</summary>${recTable(swimRows(st, ds))}</details>`).join("");
    else if (s === "자전거") body = `<div class="card">${recTable(bikeRows())}</div>`;
    else if (s === "육상") body = `<div class="card">${recTable(runRows())}<p class="hint mt">1500m 이상 기록으로 VDOT를 계산해요. 최근 레이스 기록일수록 정확해요.</p></div>`;
    else body = E.TRI_RACES.map(([k, n, dist, ph], i) => `<details class="card"${i === 1 ? " open" : ""}><summary>${n} <span class="hint">${dist}</span></summary>
        ${recTable(E.TRI_LEGS.map(([lk, ll], j) => [`tri.${k}.${lk}`, ll, ph[j]]))}</details>`).join("") +
      `<details class="card" open><summary>종목별 기록 <span class="hint">(VDOT·CSS 계산에 쓰여요)</span></summary>
        ${recTable([["#", "🏊 수영 (자유형)"], ...swimRows("자유형", [100, 200, 400, 1500]), ["#", "🚴 자전거"], ...bikeRows(), ["#", "🏃 달리기"], ...runRows(["5km", "10km", "하프마라톤", "마라톤"])])}</details>`;
    return `<h2>기록과 목표</h2>${body}`;
  }

  function qPhil() {
    const EM = { polarized: "🧭", norwegian: "🔥", maf: "❤️" };
    return qHead("훈련 방식을 골라주세요", "전체 훈련을 어떤 원리로 배분할지 정해요. 나중에 바꿀 수 있어요.") +
      `<div class="qopts cards">${Object.entries(E.PHIL).map(([k, v]) => qcard(`data-phil="${k}"`, EM[k] || "•", `${v.name}${k === "polarized" ? ' <span class="qc-badge">추천</span>' : ""}`, E.philDesc(k), draft.philosophy === k)).join("")}</div>`;
  }
  // 목표(무엇을 이루고 싶은지) + 운동 경력(얼마나 쉬었는지)으로 연습 강도(저강도 비율)를 추천
  //  - 대회·기록: 80:20 (고강도 비중 큼) · 입문: 92 (가장 편하게) · 건강·감량: 88 · 그 외 목표: 90
  //  - 오래 쉬었다 다시 시작할수록 처음엔 더 편하게(저강도↑) — 몸을 깨우는 기간
  function recRatio() {
    let base = (draft.purpose === "대회" || draft.purpose === "기록") ? 80
      : draft.purpose === "입문" ? 92
      : (draft.purpose === "건강" || draft.purpose === "감량") ? 88
      : draft.purpose ? 90 : recLow(draft);
    const cb = draft.comeback;
    if (cb === "m6") base = Math.min(95, base + 6);
    else if (cb === "m3") base = Math.min(94, base + 4);
    else if (cb === "m1") base = Math.min(93, base + 2);
    return base;
  }
  function qIntensity() {
    const rec = recRatio();
    if (!draft.lowPctTouched) draft.lowPct = String(rec);
    const cur = num(draft.lowPct) || 80;
    const note = (draft.purpose === "대회" || draft.purpose === "기록")
      ? `🏁 <b>대회·기록</b>이 목표라 <b>${rec} : ${100 - rec}</b>을 추천해요. 고강도를 조금 더 넣어 레이스 능력을 키워요.`
      : `🌱 쉬운 강도를 더 많이 쌓는 게 가장 안전하고 꾸준해요. <b>${rec} : ${100 - rec}</b>을 추천해요.`;
    return qHead("저강도 : 고강도 비율은?", "쉬운 강도(Z1–Z2)와 힘든 강도(Z3 이상)의 비율이에요. 계획이 이 비율에 맞춰 질 훈련 횟수를 정해요.") +
      `<div class="chips">${[90, 85, 80, 75, 70].map((v) => `<button type="button" class="chip${cur === v ? " on" : ""}" data-low="${v}">${v} : ${100 - v}${v === rec ? " 추천" : ""}</button>`).join("")}</div>` +
      `<p class="qnote">${note}${draft.philosophy === "maf" ? "<br>MAF 방식은 기초기 동안 고강도를 하지 않아서 이 비율보다 저강도가 더 많아요." : ""}</p>` +
      (draft.philosophy === "maf" ? `<h3 class="mt">MAF 보정 (180 − 나이 ${num(draft.age) ? `= ${180 - num(draft.age)}` : ""})</h3><div class="chips">${E.MAF_ADJ.map(([v, l]) => `<button type="button" class="chip${String(draft.mafAdj) === v ? " on" : ""}" data-maf="${v}">${l}</button>`).join("")}</div>` : "");
  }

  function eventSuggestions() {
    const sk = sportKey(draft.sport);
    if (sk === "swim") return ["자유형 50m", "자유형 100m", "자유형 200m", "자유형 400m", "자유형 1500m", "오픈워터 3km"];
    if (sk === "bike") return ["로드레이스", "타임트라이얼(TT)", "그란폰도", "크리테리움", "힐클라임"];
    if (sk === "run") return E.RUN_EVENTS.map((e) => e[0]);
    return E.TRI_RACES.map((r) => r[1]);
  }
  function stepRaces() {
    const rows = draft.races.map((r, i) => `<div class="race-row">
        <input data-race="${i}" data-k="name" value="${esc(r.name)}" placeholder="대회 이름" />
        <input type="date" data-race="${i}" data-k="date" value="${esc(r.date)}" />
        <input list="evList" data-race="${i}" data-k="event" value="${esc(r.event)}" placeholder="종목·거리" />
        <select data-race="${i}" data-k="priority">${[["A", "A 메인"], ["B", "B 중요"], ["C", "C 연습"]].map(([v, l]) => `<option value="${v}"${r.priority === v ? " selected" : ""}>${l}</option>`).join("")}</select>
        <button type="button" class="icon" data-rmrace="${i}" aria-label="삭제">✕</button></div>`).join("");
    const sk = sportKey(draft.sport), goals = E.GOALS[sk] || [], g = E.goalOf(draft);
    const PRK = { "5K": "run.5km", "10K": "run.10km", half: "run.하프마라톤", full: "run.마라톤" }[g.key];
    const PH = { "5K": ["23:00", "21:30"], "10K": ["48:00", "45:00"], half: ["1:45:00", "1:39:00"], full: ["3:45:00", "3:30:00"] }[g.key] || ["", "예: 2:20:00"];
    return `<h2>올해 나가는 대회와 목표</h2>
      <p class="sub">마지막이에요! 올해 나가는 대회를 모두 알려주세요. 대회 날짜·거리·중요도에 맞춰 <b>기초 → 강화 → 조정기(대회 2주 전) → 대회 → 회복</b>까지 스케줄을 도와드려요.</p>
      <div class="card"><h3>🏁 어떤 대회를 뛰나요?</h3>
        ${rows || '<p class="hint">아직 등록한 대회가 없어요. 대회가 없으면 24주 뒤를 시즌 목표로 잡고 짜요.</p>'}
        <datalist id="evList">${eventSuggestions().map((e) => `<option value="${esc(e)}">`).join("")}</datalist>
        <button type="button" data-addrace="1" class="mt">+ 대회 추가</button>
        <div class="note mt" style="line-height:1.7"><b>A 메인</b> — 시즌 목표. 이 날짜에서 거꾸로 연간 계획을 짜고, 2주 조정기 + 대회 후 회복까지 넣어요.<br>
          <b>B 중요</b> — 전력으로 뛰지만, 1~2주 전부터 양을 조금만 줄여요 (A 대회 준비 흐름은 유지).<br>
          <b>C 연습</b> — 훈련 삼아 뛰는 대회. 조정기 없이 강한 훈련 하루로 생각해요.</div></div>
      <div class="card"><h3>🎯 어떤 거리에 맞춰 훈련하고 싶나요?</h3>
        <p class="hint" style="margin-top:0">보통 A 대회 거리와 같게 해요. 이 거리에 맞춰 핵심 훈련·레이스 강도·페이스가 정해져요.</p>
        <div class="chips">${goals.map(([k, n]) => `<button type="button" class="chip${g.key === k && draft.goal.event ? " on" : ""}" data-goal="${k}">${n}</button>`).join("")}</div>
        <p class="hint">${draft.goal.event ? "" : `선택 안 하면 ${esc(g.from)}: <b>${esc(g.name)}</b>`}</p>
        <div class="note">핵심 훈련: <b>${esc(g.focus)}</b><br>레이스 강도: <b>${esc(g.race)}</b><br>권장 주간 시간: <b>${g.hours[0]}~${g.hours[1]}시간</b></div>
        <div class="fields mt" style="grid-template-columns:1fr 1fr">
          ${PRK ? `<label>이 거리 최고기록<div class="unit"><input type="text" inputmode="decimal" data-time="1" data-rec="${PRK}" data-col="pr" value="${esc((draft.records && draft.records[PRK] && draft.records[PRK].pr) || "")}" placeholder="${PH[0]}" /></div></label>` : ""}
          ${field("목표 기록", "goal.time", "", PH[1], "time")}</div>
        <div id="goalAn">${goalAnalysis(draft)}</div>
      </div>`;
  }
  // 목표 분석 (현재 기록 → 목표 기록, 남은 기간으로 현실적인지)
  function goalAnalysis(dd) {
    const sk = sportKey(dd.sport), g = E.goalOf(dd);
    const DM = { "5K": 5000, "10K": 10000, half: 21097, full: 42195 };
    const PRK = { "5K": "run.5km", "10K": "run.10km", half: "run.하프마라톤", full: "run.마라톤" }[g.key];
    const today = iso(new Date());
    const A = (dd.races || []).filter((r) => r.date && r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const race = A.find((r) => r.priority === "A") || A[0];
    const weeksLeft = race ? Math.max(1, Math.round((new Date(race.date + "T00:00:00") - new Date()) / (7 * 864e5))) : null;
    if (sk !== "run" || !DM[g.key]) return weeksLeft ? `<div class="goal-an">🏁 ${esc(race.name || "A 대회")}까지 <b>${weeksLeft}주</b> — 이 기간에 맞춰 기초·강화·조정기를 나눠요.</div>` : "";
    const pr = parseTime(((dd.records || {})[PRK] || {}).pr), tg = g.time, D = DM[g.key];
    const now = pr ? E.vdotFrom(D, pr) : (E.runInfo(dd) || {}).vdot, need = tg ? E.vdotFrom(D, tg) : null;
    const lines = [];
    if (now) { const R = E.runFrom(now); lines.push(`지금 수준 <b>VDOT ${now.toFixed(1)}</b>${pr ? "" : " (다른 기록 기준)"} · 훈련 페이스 E ${fmt(R.E[0])}–${fmt(R.E[1])} · T ${fmt(R.T)} · I ${fmt(R.I)} /km`); }
    else lines.push("최고기록을 넣으면 지금 수준에 맞는 훈련 페이스를 계산해요.");
    if (need) lines.push(`목표 ${esc(g.timeText)} → <b>VDOT ${need.toFixed(1)}</b> · 목표 레이스 페이스 <b>${fmt(tg / (D / 1000))}/km</b>`);
    if (now && need) {
      const diff = need - now, lv = (E.levelOf(dd) || { band: 2 }).band, step = lv <= 1 ? 1.5 : 1, wkNeed = diff > 0 ? Math.ceil(diff / step) * 4 : 0;
      const v = diff <= 0 ? ["✅ 이미 가능한 기록", "#16a34a"] : !weeksLeft ? ["📅 대회 날짜를 넣으면 판단해요", "#64748b"] : wkNeed <= weeksLeft * 0.8 ? ["✅ 현실적인 목표", "#16a34a"] : wkNeed <= weeksLeft * 1.3 ? ["💪 도전적인 목표", "#ea580c"] : ["⚠️ 기간에 비해 무리한 목표", "#dc2626"];
      lines.push(`<b style="color:${v[1]}">${v[0]}</b> — VDOT ${diff > 0 ? "+" : ""}${diff.toFixed(1)}, 보통 ${wkNeed}주${weeksLeft ? ` (A 대회까지 ${weeksLeft}주)` : ""}. 계획은 지금 페이스로 시작해 4주마다 VDOT +${step}씩 올려요.`);
    }
    return `<div class="goal-an">${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
  }

  function stepReview() {
    const ds = discsOf(draft.sport), g = E.goalOf(draft), h = E.hrInfo(draft);
    const vol = ds.filter((d) => num((draft.volume || {})[d])).map((d) => `${DISC[d].name} ${draft.volume[d]}${DISC[d].unit}`).join(" · ");
    const rs = draft.races.filter((r) => r.name || r.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return `<h2>확인</h2><p class="sub">끝까지 들었어요! 이 내용으로 연간·월간·주간 스케줄을 짜 드릴게요.</p>
      ${rs.length ? `<div class="card"><h3>🏁 올해 대회</h3>${rs.map((r) => `<div class="spread" style="padding:6px 0;border-top:1px solid var(--line)"><span><b>${esc(r.name || "대회")}</b> <span class="hint">${esc(r.event || "")}</span></span><span>${esc(r.date || "날짜 미정")} <span class="zb" style="background:${r.priority === "A" ? "#ef4444" : r.priority === "B" ? "#f97316" : "#94a3b8"}">${r.priority || "B"}</span></span></div>`).join("")}<p class="hint" style="margin:8px 0 0">A 대회 2주 전부터 조정기, 대회 뒤에는 거리에 맞는 회복 기간이 들어가요.</p></div>` : ""}
      <div class="card"><div class="kv">
        <span>종목</span><b>${SPORTS[draft.sport].icon} ${draft.sport}</b>
        <span>목표</span><b>${esc(g.name)}${g.timeText ? ` · ${esc(g.timeText)}` : ""}</b>
        <span>훈련 방식</span><b>${E.PHIL[draft.philosophy || "polarized"].name}</b>
        <span>강도 비율</span><b>저강도 ${num(draft.lowPct) || 80}% : 고강도 ${100 - (num(draft.lowPct) || 80)}%</b>
        <span>신체</span><b>${[draft.weight && draft.weight + "kg", draft.height && draft.height + "cm", draft.age && draft.age + "세"].filter(Boolean).join(" · ") || "-"}</b>
        <span>기준점</span><b>${testPreview().replace(/<[^>]+>/g, "")}</b>
        <span>최대심박</span><b>${h.max ? `${h.max}bpm ${h.maxMeasured ? "(측정)" : "(추정)"}` : "-"}</b>
        <span>훈련 요일</span><b>주 ${draft.days.length}회 · ${draft.days.map((d) => DAY[d]).join(", ")}</b>
        <span>운동 시간</span><b>1회 ${minLabel(+draft.sessionMin)}${num(draft.weeklyHours) ? ` · 주 ${draft.weeklyHours}시간` : ""}</b>
        <span>주간 거리</span><b>${vol || "-"}</b>
        <span>대회</span><b>${draft.races.filter((r) => r.name || r.date).length}개</b>
      </div></div>`;
  }

  // 🔁 같은 기록을 두 번 묻지 않게: 앞에서 적은 기록을 뒤 단계에 자동으로 채워요 (반대 방향도)
  const SAME_REC = [["run5k", "run.5km"], ["run10k", "run.10km"], ["ftp", "bike.ftp"], ["css400", "swim.자유형.400"], ["css200", "swim.자유형.200"]];
  function shareRecords() {
    draft.tests = draft.tests || {}; draft.records = draft.records || {};
    SAME_REC.forEach(([t, r]) => {
      const tv = String(draft.tests[t] || "").trim(), rv = String((draft.records[r] || {}).pr || "").trim();
      if (tv && !rv) draft.records[r] = Object.assign({}, draft.records[r], { pr: tv });
      else if (rv && !tv) draft.tests[t] = rv;
    });
  }
  // 📋 한 화면 = 질문 하나 — ZONE 리디자인 시안 순서 그대로 (목적·종목·용어·나이·성별·신체·심박·기준점·횟수·요일·시간·장소·영법·훈련량·복귀·기록·방식·비율·대회·확인)
  const QUESTIONS = [
    { id: "welcome", render: qWelcome },
    { id: "purpose", render: qPurpose },
    { id: "sport", render: qSport, valid: () => draft.sport ? "" : "종목을 골라주세요." },
    { id: "termLv", render: qTermLv },
    { id: "age", render: qAge, valid: () => { const a = num(draft.age); return (a >= 10 && a <= 90) ? "" : "심박·MAF 계산에 필요해요. 나이를 적어주세요."; } },
    { id: "sex", render: qSex },
    { id: "body", render: qBody },
    { id: "hr", render: qHr, opt: 1 },
    { id: "tests", render: stepTests, opt: 1 },
    { id: "dayopts", render: qDayOpts, valid: () => (draft.days && draft.days.length) ? "" : "운동할 날을 하나 이상 골라주세요." }, // 빈도·요일·시간을 한 화면(주간 캘린더)에서 — 최소 하루는 골라야 넘어가요
    { id: "place", render: qPlace },
    { id: "stroke", render: qStroke, when: () => discsOf(draft.sport).includes("swim") },
    { id: "vol", render: qVol, opt: 1 },
    { id: "comeback", render: qComeback },
    { id: "phil", render: qPhil },
    { id: "ratio", render: qIntensity },
    { id: "race", render: stepRaces, opt: 1 },
    { id: "bikeInfo", render: qBikeInfo, when: () => discsOf(draft.sport).includes("bike") },
    { id: "review", render: stepReview },
  ];
  function qOn(q) { if (q.id === "welcome") return !profile; if (q.when && !q.when()) return false; return true; }
  function curList() { return QUESTIONS.filter(qOn); }
  function renderStep() {
    shareRecords();
    const qs = curList();
    if (step >= qs.length) step = qs.length - 1;
    if (step < 0) step = 0;
    const q = qs[step];
    $("wzBody").innerHTML = q.render() + '<p class="warn" id="wzErr"></p>';
    const top = $("wizard").querySelector(".wz-top");
    if (top) top.style.display = q.id === "welcome" ? "none" : "flex"; // 환영 화면은 상단 진행바 숨김
    $("wzBar").style.width = `${((step + 1) / qs.length) * 100}%`;
    $("wzStep").textContent = `${step + 1}/${qs.length}`;
    $("wzPrev").style.visibility = step === 0 ? "hidden" : "visible";
    const last = step === qs.length - 1;
    $("wzNext").textContent = q.id === "welcome" ? "시작하기 →" : last ? "훈련 계획 만들기 ✨" : q.opt ? "다음 (건너뛰기 가능)" : "다음 ›";
  }
  function validate() {
    const qs = curList(), q = qs[step];
    const e = q.valid ? q.valid() : "";
    return e || rangeErr();
  }
  // 지금 화면에 보이는 칸 중 범위를 벗어난 숫자를 찾아 알려 줘요
  const FNAME = { age: "나이", weight: "몸무게", height: "키", maxHr: "최대심박", restHr: "안정시 심박", weeklyHours: "운동할 수 있는 시간", lowPct: "저강도 비율",
    "volume.run": "달리기 주간 거리", "volume.bike": "자전거 주간 거리", "volume.swim": "수영 주간 거리", "tests.ftp20": "20분 테스트 평균", "tests.ftp": "FTP",
    "tests.lthrRun": "러닝 LTHR", "tests.lthrBike": "사이클 LTHR", "tests.run5k": "5K 기록", "tests.run10k": "10K 기록", "tests.css400": "400m 테스트", "tests.css200": "200m 테스트", "tests.swim1500": "1500m 기록" };
  // 받침에 맞는 조사 (거리는 / 기록은)
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  function rangeOne(path) {
    const raw = String(getPath(draft, path) == null ? "" : getPath(draft, path)).trim();
    if (!raw) return "";
    const nm = FNAME[path] || "이 칸";
    if (E.T_RANGE[path]) {
      const t = E.parseTime(raw), [lo, hi] = E.T_RANGE[path];
      if (!t) return `${josa(nm, "은", "는")} 분:초로 적어 주세요 (예: 22:30).`;
      if (t < lo || t > hi) return `${josa(nm, "이", "가")} 너무 ${t < lo ? "빨라요" : "느려요"}. ${E.fmt(lo)} ~ ${E.fmt(hi)} 사이로 적어 주세요.`;
      return "";
    }
    const r = E.RANGE[path];
    if (!r) return "";
    const v = Number(raw.replace(/,/g, ""));
    if (!isFinite(v)) return `${nm}에는 숫자만 적어 주세요.`;
    if (v < r[0] || v > r[1]) return `${josa(nm, "은", "는")} ${r[0].toLocaleString()} ~ ${r[1].toLocaleString()}${r[2]} 사이로 적어 주세요.`;
    return "";
  }
  function rangeErr() {
    for (const el of $("wzBody").querySelectorAll("input[data-f]")) { const m = rangeOne(el.dataset.f); if (m) { el.focus(); return m; } }
    // 하루 평균이 사람이 할 수 있는 양을 넘으면 알려 줘요 (예: 주 1일에 달리기 250km)
    const nd = (draft.days || []).length || num(draft.daysPerWeek) || 0, ds = discsOf(draft.sport);
    const DAY_MAX = { run: 45, bike: 250, swim: 12000 };
    for (const d of ds) {
      const v = num((draft.volume || {})[d]); if (!v || !nd || !$("wzBody").querySelector(`[data-f="volume.${d}"]`)) continue;
      const per = v / nd;
      const DAY_MIN = { run: 2, bike: 8, swim: 400 };
      if (per < DAY_MIN[d]) return `${DISC[d].name} 주간 거리를 ${nd}일에 나누면 하루 약 ${d === "swim" ? Math.round(per).toLocaleString() + "m" : (Math.round(per * 10) / 10) + "km"}라 너무 짧아요. 운동하는 요일을 줄이거나 거리를 늘려 주세요. (하루 최소 ${d === "swim" ? "400m" : DAY_MIN[d] + "km"})`;
      if (per > DAY_MAX[d]) return `${DISC[d].name} 주간 거리를 ${nd}일에 나누면 하루 약 ${d === "swim" ? Math.round(per).toLocaleString() + "m" : Math.round(per) + "km"}예요. 너무 많아서 다칠 수 있어요. 거리를 줄이거나 운동하는 요일을 늘려 주세요.`;
    }
    return "";
  }
  async function finish() {
    $("wzNext").disabled = true;
    draft.races = draft.races.filter((r) => r.name || r.date);
    draft.goalSetAt = draft.goalSetAt || new Date().toISOString(); // 목표를 끝까지 들었으니 계획 전에 다시 묻지 않아요
    draft.updatedAt = new Date().toISOString();
    draft.detail = "full"; // 한 화면 한 질문 문진표 — 항상 전체 작성
    draft.bySport = draft.bySport || {};
    draft.bySport[draft.sport] = pickSport(draft); // 이 종목 문진표로 저장
    delete draft.holdSync; // 문진표를 새로 저장하면 그 설정대로 바로 달력에 반영해요
    await saveProfile(draft);
    $("wzNext").disabled = false;
    setProfile(clone(draft));
    clearTimeout(syncTimer);
    // 📅 설정한 대로: 이번 주부터 8주(대회가 있으면 대회까지) 달력·홈 일정을 새 계획으로 바꿔요 (완료한 훈련·코치가 바꾼 날은 그대로)
    try { const n = await applyPlanToCalendar(); if (n) toastP(`📅 문진표대로 달력을 새로 짰어요 (${n}개)`); TS.reload(); } catch (e) { /* 무시 */ }
    closeWizard();
    planTab = "month"; weekIdx = 0; monthIdx = 0; qIdx = 0; weekDetail = false;
    openPlan();
  }

  function onWzInput(e) {
    if (e.target.dataset && e.target.dataset.f === "lowPct") draft.lowPctTouched = true;
    const t = e.target;
    if (t.dataset.time && e.type === "input") { // 3100 → 31:00
      const f = E.autoTime(t.value);
      if (f !== t.value) { t.value = f; try { t.setSelectionRange(f.length, f.length); } catch (x) { /* 무시 */ } }
    }
    if (t.dataset.dopt) { // 요일별 시간·강도·종목
      const [d, key] = t.dataset.dopt.split(":");
      draft.dayOpts = draft.dayOpts || {};
      draft.dayOpts[d] = Object.assign({}, draft.dayOpts[d], { [key]: t.value });
      if ($("timeHint")) $("timeHint").textContent = timeHint();
      if (["slot", "slot2", "disc", "brickSplit"].includes(key) && e.type === "change") { const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; } // 시간대 요약·브릭 설정 칸 보이기
      return;
    }
    if (t.dataset.f) {
      setPath(draft, t.dataset.f, t.value);
      if (e.type === "change") { const m = rangeOne(t.dataset.f); t.classList.toggle("bad", !!m); if ($("wzErr")) $("wzErr").textContent = m; }
      if ($("hrHint")) $("hrHint").innerHTML = hrHintText();
      if ($("timeHint")) $("timeHint").textContent = timeHint();
      if ($("testPrev")) $("testPrev").innerHTML = testPreview();
    } else if (t.dataset.rec) {
      draft.records = draft.records || {};
      draft.records[t.dataset.rec] = Object.assign({}, draft.records[t.dataset.rec], { [t.dataset.col]: t.value });
    } else if (t.dataset.race !== undefined && t.dataset.k) draft.races[+t.dataset.race][t.dataset.k] = t.value;
    if ($("goalAn")) $("goalAn").innerHTML = goalAnalysis(draft); // 대회·목표 단계: 입력하면 바로 다시 분석
  }
  $("wzBody").addEventListener("input", (e) => { onWzInput(e); if ($("wzErr") && $("wzErr").textContent) $("wzErr").textContent = ""; const lp = $("lvPreview"); if (lp) { const L = E.levelOf(draft); lp.innerHTML = levelCard(L) + hiAsk(draft, L); } });
  $("wzBody").addEventListener("change", (e) => {
    onWzInput(e);
    if (e.target.dataset.f === "goal.time") { const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; }
  });
  $("wzBody").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.explain !== undefined) return; // 용어 수준은 easy.js가 처리 (선택 표시)
    if (d.lvtable) { openLevel(draft); return; }
    if (d.hi !== undefined) { draft.allowHi = d.hi === "1"; const lp = $("lvPreview"); if (lp) { const L = E.levelOf(draft); lp.innerHTML = levelCard(L) + hiAsk(draft, L); } return; }
    if (d.ftplv) { // 🚴 FTP 수준 선택 → 성별별 범위 중간값으로 강도 설정(엔진에서 계산). 정확한 FTP 칸은 비워 '아시나요?'로 물어봄
      draft.tests = draft.tests || {};
      draft.tests.ftpLevel = draft.tests.ftpLevel === d.ftplv ? "" : d.ftplv; // 다시 누르면 해제
      draft.tests.ftp = ""; draft.tests.ftp20 = "";
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.sex || d.purpose || d.cb !== undefined) {
      if (d.sex) draft.sex = d.sex;
      else if (d.purpose) draft.purpose = d.purpose;
      else { draft.comeback = d.cb; draft.comebackAt = d.cb ? iso(new Date()) : ""; }
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.sport) {
      // 다른 종목을 고르면 그 종목에 저장된 문진표를 불러와요 (없으면 지금 내용에서 시작)
      if (draft.sport && draft.sport !== d.sport) draft = Object.assign(emptyProfile(), withSport(draft, d.sport));
      draft.sport = d.sport;
      draft.env = Object.assign({ swim: "indoor", bike: "outdoor", run: "outdoor" }, draft.env);
      draft.tests = draft.tests || {};
      draft.goal = draft.goal || { event: "", time: "" };
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.doday !== undefined && d.doday !== "") { // 📅 주간 캘린더: 쉬는 날 탭 → 운동일 추가 / 운동일 탭 → 그 날로 전환
      const i = +d.doday;
      if (!draft.days.includes(i)) { draft.days.push(i); draft.days.sort((a, b2) => a - b2); draft.daysPerWeek = draft.days.length; }
      doActiveDay = i; doReveal = true;
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.dorest !== undefined && d.dorest !== "") { // 📅 이 날을 쉬는 날로 (운동일에서 빼기 — 최소 하루는 남김)
      const i = +d.dorest;
      if (draft.days.length > 1) { draft.days = draft.days.filter((x) => x !== i); draft.daysPerWeek = draft.days.length; if (doActiveDay === i) doActiveDay = draft.days[0]; doReveal = true; }
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.dotwice !== undefined && d.dotwice !== "") { // 📅 이 날 하루 2번 운동 켜고/끄기
      const i = +d.dotwice; draft.dayOpts = draft.dayOpts || {};
      const o = Object.assign({}, draft.dayOpts[i]);
      if (o.twice || o.slot === "both") { o.twice = false; if (o.slot === "both") o.slot = ""; }
      else { o.twice = true; o.min2 = o.min2 || "45"; if (!o.slot) o.slot = "am"; if (!o.slot2) o.slot2 = "pm"; }
      draft.dayOpts[i] = o;
      const y = $("wizard").scrollTop; renderStep(); $("wizard").scrollTop = y; return;
    }
    if (d.cnt) { draft.daysPerWeek = +d.cnt; if (draft.days.length > draft.daysPerWeek) draft.days = draft.days.slice(-draft.daysPerWeek); }
    else if (d.day !== undefined) {
      const i = +d.day;
      if (draft.days.includes(i)) draft.days = draft.days.filter((x) => x !== i);
      else { if (draft.days.length >= draft.daysPerWeek) draft.days.shift(); draft.days.push(i); }
      draft.days.sort((a, b2) => a - b2);
    }
    else if (d.dbl !== undefined) { // 하루 2번 켜고 끄기
      draft.dayOpts = draft.dayOpts || {};
      const o = Object.assign({}, draft.dayOpts[d.dbl]);
      if (o.twice || o.slot === "both") { o.twice = false; if (o.slot === "both") o.slot = ""; } // 끄기 (옛 'both' 호환)
      else { o.twice = true; o.min2 = o.min2 || "45"; if (!o.slot) o.slot = "am"; if (!o.slot2) o.slot2 = "pm"; } // 켤 때 기본 오전+오후 (바꿀 수 있어요)
      draft.dayOpts[d.dbl] = o;
    }
    else if (d.smin) { // 평소 시간을 바꾸면, 요일별 시간을 따로 안 바꾼 날도 같이 맞춰져요
      const old = +draft.sessionMin;
      draft.sessionMin = +d.smin;
      Object.values(draft.dayOpts || {}).forEach((o) => { if (+o.min === old) delete o.min; });
    }
    else if (d.env) { const [k, v] = d.env.split(":"); draft.env[k] = v; }
    else if (d.stroke) draft.stroke = d.stroke;
    else if (d.goal) draft.goal.event = d.goal;
    else if (d.phil) draft.philosophy = d.phil;
    else if (d.low) { draft.lowPct = d.low; draft.lowPctTouched = true; }
    else if (d.maf !== undefined) draft.mafAdj = d.maf;
    else if (d.addrace) draft.races.push({ name: "", date: "", event: "", priority: draft.races.length ? "B" : "A" });
    else if (d.rmrace !== undefined) draft.races.splice(+d.rmrace, 1);
    else return;
    const y = $("wizard").scrollTop;
    renderStep();
    $("wizard").scrollTop = y;
  });
  $("wzNext").onclick = () => {
    const err = validate();
    if (err) { $("wzErr").textContent = err; return; }
    if (step < curList().length - 1) { step++; renderStep(); $("wizard").scrollTop = 0; } else finish();
  };
  $("wzPrev").onclick = () => {
    if (step > 0) { step--; renderStep(); $("wizard").scrollTop = 0; }
  };
  $("wzClose").onclick = closeWizard;

  // ---------- 계획 화면 ----------
  // 계획 2개: A안(추천) + B안(다른 훈련 방식)
  let variants = [], vSel = 0;
  // 사용자가 고른 안(A·B)을 기억해요 — 설정을 바꿔도 고른 안으로 계속 짜요
  const pickIdx = (vs, p) => { const k = (p || profile || {}).planPick; const i = vs.findIndex((v) => v.key === k); return i < 0 ? 0 : i; };
  function makeVariants(p) {
    const chosen = E.PHIL[p.philosophy] ? p.philosophy : "polarized";
    const base = E.buildPlan(p);
    // 추천(A안)은 항상 폴라리제드 80:20 — 시간 대비 효과가 가장 검증되고 안전한 방식이에요.
    const rec = "polarized";
    const why = "쉬운 날·힘든 날을 확실히 나눠서, 시간 대비 효과가 가장 검증된 방식이에요.";
    // B안 = 사용자가 고른 다른 방식 (폴라리제드를 골랐으면 노르웨이를 대안으로 보여줘요)
    const other = chosen === "polarized" ? "norwegian" : chosen;
    const mk = (ph) => (ph === chosen ? base : E.buildPlan(Object.assign({}, p, { philosophy: ph })));
    return [
      { key: rec, plan: mk(rec), rec: true, why },
      { key: other, plan: mk(other), rec: false, why: E.philDesc(other) },
    ];
  }
  // A안·B안 비교: 지금 보고 있는 주(강도가 있는 주 기준) 저강도 비율·질 훈련 수·핵심 훈련
  function vWeek(v) { // 회복 주면 다음 주를 대표로
    let i = weekIdx, w = v.plan.week(i);
    while ((w.recovery || ["taper", "race"].includes(w.key)) && i < weekIdx + 3) w = v.plan.week(++i); // 회복·조정기 주는 건너뛰고 보통 주로 비교
    return w;
  }
  const vTarget = (v) => { const w = vWeek(v); return w.planLow || w.lowTarget || w.lowPct; }; // 이 안의 목표 저강도 % (대회 직전 조정기에도 A·B 원래 비율로 — 항상 5% 차이)
  function vStats(v) {
    const w = vWeek(v), q = w.sessions.filter((s) => s.lvl >= 3 && s.type !== "Test" && s.type !== "Long");
    return { low: w.lowPct, q: q.length, dbl: w.sessions.filter((s) => s.type === "Double" || /더블/.test(s.tag || "")).length, min: w.total, keys: [...new Set(q.map((s) => s.name || s.tag))] };
  }
  // 방식별 한 줄 특징 — A안·B안이 항상 다르게 읽히도록 '방식' 기준으로 설명해요
  const PHIL_TAG = {
    polarized: "쉬운 날·힘든 날을 확실히 나눠요 (고강도 주 2회, 중간 강도는 적게)",
    norwegian: "역치 바로 아래 볼륨을 많이 쌓아요 (고강도 비중 ↑, 나머지는 진짜 쉽게)",
    maf: "심박 상한 아래로만 — 유산소 기초 중심 (고강도 없음)",
  };
  function vCompare() {
    if (variants.length < 2) return "";
    const [a, b] = variants.map(vStats);
    const line = (n, v) => `<b>${n} · ${esc(E.PHIL[v.key].name)}</b><br><span class="hint">${esc(PHIL_TAG[v.key] || E.philDesc(v.key))}</span>`;
    const t0 = vTarget(variants[0]), t1 = vTarget(variants[1]);
    return `<details class="note vcmp" style="margin:8px 0 0;font-size:13px;line-height:1.7"><summary>🔍 두 안의 차이 (${weekIdx + 1}주차 기준) <span class="hint">눌러서 보기</span></summary>
      <div style="margin-top:8px">${line("A안", variants[0])}<br>${line("B안", variants[1])}<br>
      강도 비율: A안 ${t0}:${100 - t0} vs B안 ${t1}:${100 - t1} · 질 훈련: A안 주 ${a.q}회 vs B안 주 ${b.q}회</div></details>`;
  }
  // ---------- 🎯 목표 먼저: 어떤 대회 · 어떤 거리 · 목표 기록 · 현재 최고기록 ----------
  const PR_KEY = { "5K": "run.5km", "10K": "run.10km", half: "run.하프마라톤", full: "run.마라톤" };
  const DIST_M = { "5K": 5000, "10K": 10000, half: 21097, full: 42195 };
  // ---------- 🏅 레벨 1~10 카드·기준표 ----------
  const CB_OPTS = [["", "쉬지 않고 하고 있어요"], ["w2", "2~4주 쉬었어요"], ["m1", "1~3개월 쉬었어요"], ["m3", "3~6개월 쉬었어요"], ["m6", "6개월 이상 쉬었어요"]];
  // 추천 강도 비율: 레벨 1~3은 90:10 (몸이 강한 훈련에 익숙해지기 전), 그 외 80:20
  function recLow(p) { const L = p && p.sport ? E.levelOf(p) : null; return L && L.lv <= 3 ? 90 : 80; }
  // 🌱 레벨 1~3이면 Z4·Z5를 넣을지 물어봐요 (Z3까지만을 적극 추천)
  function hiAsk(p, L) {
    if (!L || L.lv > 6) return "";
    if (L.lv >= 4) { // 🔥 레벨 4~6: 천천히 올리기(추천) / 설정 비율대로 올리기
      const on = !!p.allowHi, cap = E.LEVEL_HI_MAX[L.lv];
      return `<div class="card hi-ask" style="margin:10px 0 0;padding:12px;display:grid;gap:8px">
        <b>🔥 레벨 ${L.lv}이에요 — 강도를 얼마나 올릴까요?</b>
        <div class="chips"><button type="button" class="chip${on ? "" : " on"}" data-hi="0">✅ 천천히 올리기 (추천 · 고강도 ${cap}%까지)</button><button type="button" class="chip${on ? " on" : ""}" data-hi="1">💪 강도 올리기 (설정 비율대로)</button></div></div>`;
    }
    const on = !!p.allowHi;
    return `<div class="card" style="margin:10px 0 0;padding:12px;display:grid;gap:8px">
      <b>🌱 레벨 ${L.lv}이에요 — 강한 훈련(Z4·Z5)도 넣을까요?</b>
      <div class="chips"><button type="button" class="chip${on ? "" : " on"}" data-hi="0">✅ Z3까지만 (추천)</button><button type="button" class="chip${on ? " on" : ""}" data-hi="1">Z4·Z5도 넣기</button></div>
      <p class="hint" style="margin:0;line-height:1.6"><b>Z3까지만을 적극 추천해요.</b> 지금 단계에서는 쉬운 강도로 쌓는 시간이 실력을 가장 많이 올려요. 심폐는 몇 주면 좋아지지만 힘줄·인대·뼈는 몇 달이 걸려서, 강한 훈련을 일찍 넣으면 다치기 쉽고 회복에 2~3일이 걸려 꾸준함이 무너져요. 레벨 4가 되면 강한 훈련이 자동으로 들어가요.</p>
      ${on ? '<p class="hint" style="margin:0;line-height:1.6">🌱 지금은 Z3까지만으로도 충분해요. 주간 거리가 늘고 실력이 오르면 Z4·Z5는 때가 되면 자동으로 넣어 드려요. 지금 넣더라도 통증이 있거나 다음 날까지 피곤하면 \'Z3까지만\'으로 다시 바꾸면 돼요.</p>' : ""}</div>`;
  }
  function levelCard(L, compact) {
    if (!L) return `<div class="note">기록이나 주간 거리를 넣으면 레벨(1~10)을 계산해요.</div>`;
    const seg = Array.from({ length: 10 }, (_, k) => `<i style="background:${k < L.lv ? `hsl(${210 - k * 21},80%,${55 - k}%)` : "var(--line)"}"></i>`).join("");
    const rows = Object.entries(L.per).map(([x, v]) => `<div class="ratio-row"><span>${E.DISC[x].icon} ${E.DISC[x].name} <b>레벨 ${v.lv}</b></span><span class="hint">${v.perf != null ? `${esc(v.perfTxt)} → ${v.perf}` : "기록 없음"} · ${v.volLv != null ? `주 ${x === "swim" ? v.vol.toLocaleString() + "m" : v.vol + "km"} → ${v.volLv}` : "주간 거리 없음"}</span></div>`).join("");
    return `<div class="lv-card"><div class="spread"><b style="font-size:16px">레벨 ${L.lv}<span class="hint">/10</span> · ${esc(L.name)}</b>${compact ? "" : '<button type="button" class="pill" data-lvtable="1">레벨 기준표</button>'}</div>
      <div class="lv-bar">${seg}</div>
      ${L.comeback ? `<p class="hint" style="margin:4px 0;color:#ea580c">🔄 ${esc(L.comeback.name)} — 복귀 기간이라 ${L.before ? `레벨 ${L.before} → ${L.lv}로 낮춰서 ` : ""}${L.comeback.weeks - L.comeback.since}주 동안 천천히 올려요</p>` : ""}
      <p style="margin:4px 0;font-size:13.5px;line-height:1.6">질 훈련 <b>${esc(L.q)}</b> · ${L.lv <= 3 ? "<b>Z3까지만</b> (Z4·Z5 없음)" : E.LEVEL_HI_MAX[L.lv] != null ? `고강도 최대 <b>${E.LEVEL_HI_MAX[L.lv]}%</b>` : "<b>설정한 비율 그대로</b>"} — ${esc(L.desc)}</p>
      ${rows ? `<div class="ratio-box">${rows}</div>` : ""}
      <p class="hint" style="margin:6px 0 0">레벨 = 기록 60% + 주간 거리 40%${Object.keys(L.per).length > 1 ? " · 철인3종은 자전거 45 · 달리기 35 · 수영 20 비중" : ""}. ${esc(L.next)}</p></div>`;
  }
  function openLevel(p0) {
    const p = p0 || profile || {}; // 문진표 전이어도 기준표는 볼 수 있어요
    let d = $("lvDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "lvDlg"; document.body.appendChild(d); }
    const mine = p.sport ? discsOf(p.sport) : [], ds = [...mine, ...["run", "bike", "swim"].filter((x) => !mine.includes(x))]; // 내 종목 먼저, 다른 종목 기준표도 볼 수 있게
    let cur = ds[0], fem = p.sex === "f";
    const L = p.sport ? E.levelOf(p) : null;
    function draw() {
      const t = E.levelTable(cur, fem), my = L && L.per[cur] ? L.per[cur].lv : null;
      d.innerHTML = `<div style="padding:18px;display:grid;gap:12px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">🏅 레벨 기준표 (1~10)</b><button type="button" class="link" data-lv="x" style="font-size:20px">✕</button></div>
        <p class="hint" style="margin:0">레벨은 잘하고 못하고의 순위가 아니라, 지금 내 몸에 맞는 훈련 단계예요. 1 = 막 시작한 단계 · 10 = 엘리트 상위 그룹. 기록과 주간 거리를 함께 보고 정해요. 레벨이 높을수록 질 훈련 횟수·한 번의 고강도 양·고강도 비중이 커져요.</p>
        ${levelCard(L, true)}
        <div class="seg" style="margin:0">${ds.map((x) => `<button type="button" class="${cur === x ? "on" : ""}" data-lvd="${x}">${E.DISC[x].icon} ${E.DISC[x].name}</button>`).join("")}</div>
        <div class="seg" style="margin:0"><button type="button" class="${!fem ? "on" : ""}" data-lvs="m">👨 남자 기준</button><button type="button" class="${fem ? "on" : ""}" data-lvs="f">👩 여자 기준</button></div>
        <div class="lv-table">${t.map((r) => `<div class="lv-row${my === r.lv ? " me" : ""}"><b>${r.lv}</b><span><b>${esc(r.name)}</b>${my === r.lv ? " 👈 나" : ""}<br><span class="hint">${esc(r.rec)}<br>${esc(r.vol)} · 질 훈련 ${esc(r.q)} · ${r.lv <= 3 ? "<b>Z3까지만</b> (Z4·Z5 없음)" : r.hiMax != null ? `고강도 최대 ${r.hiMax}% (원하면 올리기 가능)` : "설정한 비율 그대로 (예: 80:20)"}</span></span></div>`).join("")}</div>
        ${mine.length > 1 ? '<p class="hint" style="margin:0">철인3종 레벨은 세 종목 레벨을 자전거 45% · 달리기 35% · 수영 20%로 합쳐요 (완주 기록에 미치는 영향 순서).</p>' : ""}
      </div>`;
    }
    d.onclick = (e) => {
      const b = e.target.closest("[data-lv],[data-lvd],[data-lvs]");
      if (e.target === d || (b && b.dataset.lv === "x")) { d.close(); return; }
      if (!b) return;
      if (b.dataset.lvd) cur = b.dataset.lvd;
      if (b.dataset.lvs) fem = b.dataset.lvs === "f";
      draw();
    };
    draw();
    if (!d.open) d.showModal();
  }

  function openGoal(after) {
    if (!profile) { openWizard(0); return; }
    const g0 = clone(profile);
    const sk = sportKey(g0.sport);
    const goals = E.GOALS[sk] || [];
    g0.goal = g0.goal || { event: "", time: "" };
    g0.records = g0.records || {};
    g0.races = g0.races || [];
    const today = iso(new Date());
    let raceSel = (() => { const up = g0.races.map((r, i) => [r, i]).filter(([r]) => r.date && r.date >= today).sort((a, b) => a[0].date.localeCompare(b[0].date)); const a = up.find(([r]) => r.priority === "A") || up[0]; return a ? a[1] : -1; })();
    let ev = g0.goal.event || (goals[1] || goals[0])[0];
    let d = $("goalDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "goalDlg"; document.body.appendChild(d); }
    const prOf = () => (PR_KEY[ev] && g0.records[PR_KEY[ev]] && g0.records[PR_KEY[ev]].pr) || "";
    function analysis() {
      if (sk !== "run") {
        const r = g0.races[raceSel];
        return `<div class="goal-an"><b>${esc((goals.find((x) => x[0] === ev) || [])[1] || "")}</b> 맞춤 계획 — 핵심 훈련: ${esc((goals.find((x) => x[0] === ev) || [])[2] || "")}${r && r.date ? `<br>대회까지 <b>${Math.max(0, Math.round((new Date(r.date) - new Date()) / (7 * 864e5)))}주</b>` : ""}</div>`;
      }
      const D = DIST_M[ev], pr = parseTime(prOf()), tg = parseTime(g0.goal.time);
      if (!D) return "";
      const lines = [];
      const now = pr ? E.vdotFrom(D, pr) : null, need = tg ? E.vdotFrom(D, tg) : null;
      if (now) { const R = E.runFrom(now); lines.push(`현재 최고기록 ${prOf()} → <b>VDOT ${now.toFixed(1)}</b> · 지금 훈련 페이스 E ${fmt(R.E[0])}–${fmt(R.E[1])} · T ${fmt(R.T)} · I ${fmt(R.I)} /km`); }
      else lines.push("현재 최고기록을 넣으면 지금 수준에 딱 맞는 훈련 페이스를 계산해요. (없으면 최근 5K·10K 기록도 OK)");
      if (need) lines.push(`목표 ${g0.goal.time} → <b>VDOT ${need.toFixed(1)}</b> · 목표 레이스 페이스 <b>${fmt(tg / (D / 1000))}/km</b>`);
      if (now && need) {
        const r = g0.races[raceSel];
        const weeksLeft = r && r.date ? Math.max(1, Math.round((new Date(r.date + "T00:00:00") - new Date()) / (7 * 864e5))) : null;
        const diff = need - now, lv = (E.levelOf(g0) || { band: 2 }).band, step = lv <= 1 ? 1.5 : 1;
        const wkNeed = diff > 0 ? Math.ceil(diff / step) * 4 : 0;
        const verdict = diff <= 0 ? ["✅ 이미 가능한 기록", "#16a34a"] : !weeksLeft ? ["📅 대회 날짜를 정하면 판단해요", "#64748b"] : wkNeed <= weeksLeft * 0.8 ? ["✅ 현실적인 목표", "#16a34a"] : wkNeed <= weeksLeft * 1.3 ? ["💪 도전적인 목표", "#ea580c"] : ["⚠️ 기간에 비해 무리한 목표", "#dc2626"];
        lines.push(`<b style="color:${verdict[1]}">${verdict[0]}</b> — VDOT ${diff > 0 ? "+" : ""}${diff.toFixed(1)} 필요, 보통 ${wkNeed || 0}주 걸려요${weeksLeft ? ` (대회까지 ${weeksLeft}주)` : ""}.`);
        if (diff > 0) lines.push(`계획은 지금 기록(VDOT ${now.toFixed(1)}) 페이스로 시작해서 <b>4주마다 VDOT +${step}</b>씩 올려 목표 페이스에 다가가요. 처음부터 목표 페이스로 훈련하면 부상·과훈련 위험이 커요.`);
        if (verdict[0].includes("무리")) lines.push(`추천: 이번 대회 목표를 ${(() => { const v = Math.min(need, now + step * Math.floor((weeksLeft || 4) / 4)); return TS.E.fmt(Math.round(E.predict(v, D))); })()} 정도로 잡고, 다음 시즌에 ${g0.goal.time}에 도전해요.`);
      }
      return `<div class="goal-an">${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
    }
    function draw() {
      const up = g0.races.map((r, i) => [r, i]).filter(([r]) => !r.date || r.date >= today);
      d.innerHTML = `<div style="padding:18px;display:grid;gap:14px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">🎯 목표부터 정해요</b><button type="button" class="link" data-g="x" style="font-size:20px">✕</button></div>
        <p class="hint" style="margin:0">목표 대회·거리·기록에 맞춰 훈련 페이스와 훈련 종류를 정확하게 짜요.</p>
        <div><div class="eyebrow" style="margin:0 0 6px">1. 어떤 대회를 앞두고 있나요?</div>
          <div class="chips">${up.map(([r, i]) => `<button type="button" class="chip${raceSel === i ? " on" : ""}" data-race="${i}">🏁 ${esc(r.name || r.event || "대회")}${r.date ? ` · ${r.date.slice(5).replace("-", "/")}` : ""}</button>`).join("")}
            <button type="button" class="chip${raceSel === -1 ? " on" : ""}" data-race="-1">아직 없음</button><button type="button" class="chip" data-race="new">+ 대회 추가</button></div>
          ${raceSel === -2 ? `<div class="fields mt" style="grid-template-columns:1fr 1fr"><label>대회 이름<input id="gRaceName" placeholder="예: 춘천마라톤" /></label><label>날짜<input id="gRaceDate" type="date" min="${today}" /></label></div>` : ""}</div>
        <div><div class="eyebrow" style="margin:0 0 6px">2. 어떤 거리를 가장 잘하고 싶나요?</div>
          <div class="chips">${goals.map(([k, n]) => `<button type="button" class="chip${ev === k ? " on" : ""}" data-ev="${k}">${esc(n)}</button>`).join("")}</div></div>
        <div class="fields" style="grid-template-columns:1fr 1fr">
          ${sk === "run" ? `<label>3. 이 거리 최고기록<input id="gPr" inputmode="decimal" data-time="1" placeholder="${ev === "full" ? "3:45:00" : ev === "half" ? "1:45:00" : ev === "10K" ? "48:00" : "23:00"}" value="${esc(prOf())}" /></label>` : ""}
          <label>${sk === "run" ? "4" : "3"}. 목표 기록<input id="gTime" inputmode="decimal" data-time="1" placeholder="${ev === "full" ? "3:30:00" : ev === "half" ? "1:39:00" : ev === "10K" ? "45:00" : "21:30"}" value="${esc(g0.goal.time || "")}" /></label></div>
        <div id="gAn">${analysis()}</div>
        <div class="actions"><div class="right"><button type="button" data-g="x">나중에</button><button type="button" class="primary" data-g="save">이 목표로 계획 만들기</button></div></div>
      </div>`;
      d.querySelectorAll('[data-g="x"]').forEach((b) => { b.onclick = () => { d.close(); if (after) after(); }; });
      d.querySelectorAll("[data-race]").forEach((b) => { b.onclick = () => { raceSel = b.dataset.race === "new" ? -2 : +b.dataset.race; const r = g0.races[raceSel]; if (r) { const k = E.GOALS[sk].find((x) => new RegExp(x[0] === "half" ? "half|하프" : x[0] === "full" ? "full|풀|마라톤" : x[0], "i").test(`${r.event} ${r.name}`)); if (k) ev = k[0]; } draw(); }; });
      d.querySelectorAll("[data-ev]").forEach((b) => { b.onclick = () => { ev = b.dataset.ev; draw(); }; });
      d.querySelectorAll("[data-time]").forEach((inp) => { inp.oninput = () => {
        const f = E.autoTime(inp.value); if (f !== inp.value) inp.value = f;
        if (inp.id === "gPr" && PR_KEY[ev]) g0.records[PR_KEY[ev]] = Object.assign({}, g0.records[PR_KEY[ev]], { pr: inp.value });
        if (inp.id === "gTime") g0.goal.time = inp.value;
        $("gAn").innerHTML = analysis();
      }; });
      d.querySelector('[data-g="save"]').onclick = async (e) => {
        e.target.disabled = true;
        g0.goal.event = ev;
        if (raceSel === -2) {
          const nm = (d.querySelector("#gRaceName") || {}).value || "", dt = (d.querySelector("#gRaceDate") || {}).value || "";
          if (nm || dt) g0.races.push({ name: nm, date: dt, event: ev, priority: "A" });
        } else if (raceSel >= 0 && g0.races[raceSel]) { g0.races[raceSel].priority = "A"; if (!g0.races[raceSel].event) g0.races[raceSel].event = ev; }
        g0.goalSetAt = new Date().toISOString();
        g0.bySport = g0.bySport || {};
        if (g0.sport) g0.bySport[g0.sport] = pickSport(g0);
        await saveProfile(g0);
        setProfile(g0);
        d.close();
        if (after) after();
      };
    }
    draw();
    if (!d.open) d.showModal();
  }
  function openPlan(force) {
    if (!profile) { openWizard(0); return; }
    if (window.TS && TS.healthGate && !(TS.healthOk && TS.healthOk())) { TS.healthGate(() => openPlan(force)); return; } // ⚠️ 건강 동의 먼저 (앱스토어 1.4.1)
    // 계획을 보여주기 전에: 어떤 대회·거리를 목표로, 목표 기록·현재 최고기록이 얼마인지 먼저 확인
    if (!profile.goalSetAt && force !== true) { openGoal(() => openPlan(true)); return; }
    variants = makeVariants(profile); planTab = "month"; weekDetail = false; // 계획을 열면 월간부터
    vSel = pickIdx(variants);
    plan = variants[vSel].plan;
    renderPlan();
    $("planOv").classList.add("show");
    $("planOv").scrollTop = 0;
    document.body.style.overflow = "hidden";
  }
  function closePlan() { $("planOv").classList.remove("show"); document.body.style.overflow = ""; }
  const dlabel = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const zb = (lvl, tag) => `<span class="zb" style="background:${LV_COLOR[lvl - 1]};color:${LV_FG(lvl)}">${esc(tag)}</span>`;

  const rangeTxt = (s) => (s.range && s.range[1] > s.range[0] ? `${s.range[0]}~${s.range[1]}분` : `${s.minutes}분`);
  // 구성 한 줄 → [구간 | 내용 | 시간·거리]  예) "워밍업: E 페이스 15분 + 스트라이드" → 워밍업 | … | 15분
  function stepParts(t) {
    let m = /^([^:：]{1,14})[:：]\s*(.+)$/.exec(t);
    // "워밍업:", "메인:", "자전거 65분:" 같은 구간 이름만 왼쪽 칸으로 (세트 설명은 본문에)
    if (m && /\d/.test(m[1]) && !/^(자전거|달리기|수영|메인)/.test(m[1])) m = null; // "메인 1:"·"메인 2:"는 이름 칸으로
    const label = m ? m[1].trim() : /드릴/.test(t) ? "드릴" : /T2|전환/.test(t) ? "전환" : /쿨다운/.test(t) ? "쿨다운" : /워밍업|가볍게 풀기|몸풀기|풀어주기/.test(t) ? "워밍업"
      : /÷|m당 CSS|=\s*.*CSS/.test(t) ? "팁" // 계산식 줄(예: (400m−200m)÷2=CSS)은 운동 스텝이 아니라 '참고'
      : (!/×|세트|Z\s*[1-5]|페이스/.test(t) && /천천히\s*회복|^[\d~\s분초]*회복|가볍게\s*회복|쉬어\s*가기/.test(t)) ? "회복" // 종목 무관 '회복' (예: 5~10분 천천히 회복)
      : (!/×|세트/.test(t) && /최대 노력|전력/.test(t)) ? "측정" // 테스트 본 구간(최대 노력)은 존 배지 없이 '측정'으로
      : /^(야외라면|언덕은|오르내림|끝나고|마지막에|중간에|보급)/.test(t) ? "팁" : "메인";
    const body = m ? m[2] : t;
    const chips = [];
    const N = (x) => +String(x).replace(/,/g, ""); // "4,450" 같은 쉼표 숫자도 읽어요
    if (/÷|m당|km당/.test(body)) return { label, body, chips }; // 계산식·설명 줄 (예: (400m − 200m) ÷ 2 = 100m당 CSS)에는 거리 칸을 안 붙여요
    // ⓪ 메인 반복 세트는 '한 번 거리 × 횟수'와 '총거리'를 또렷하게 보여줘요 (예: 550m × 10회 · 5.5km) — 쉬는 시간은 칩에 안 넣어요
    if (label === "메인" && !/총\s*\d/.test(body)) {
      const fmt = (v, u) => (u === "km" ? `${Math.round(v * 10) / 10}km` : v >= 1000 ? `${(v / 1000).toFixed(1)}km` : `${Math.round(v)}m`);
      const tr = /(\d+)\s*번\s*반복/.exec(body), trd = /올리고\s*(\d+(?:\.\d+)?)\s?(km|m)\s*달리기/.exec(body); // 🏠 트레드밀 언덕: "N번 반복 … Mm 달리기"
      const far = /(\d+(?:\.\d+)?)\s?(km|m)\s*빠르게[^/]*\/[^×]*조깅\s*×\s*(\d+)\s*회/.exec(body);               // 파틀렉: "A 빠르게 / B 조깅 × R회" → 빠른 구간 합
      const rm = /(\d+(?:\.\d+)?)\s?(km|m)\s*×\s*(\d+)\s*회/.exec(body);                                       // 보통 인터벌: "Nm × R회"
      let rD = 0, rU = null, rR = 0;
      if (tr && trd) { rD = +trd[1]; rU = trd[2]; rR = +tr[1]; }
      else if (far) { rD = +far[1]; rU = far[2]; rR = +far[3]; }
      else if (rm && !/\+/.test(body.split(" — ")[0].replace(/\([^)]*\)/g, ""))) { rD = +rm[1]; rU = rm[2]; rR = +rm[3]; } // 괄호 속 페이스 메모의 '+'는 무시
      if (rR >= 2) {
        chips.push(`${rU === "km" ? rD : rD.toLocaleString()}${rU} × ${rR}회`); // 몇 개 하는지
        chips.push(fmt(rD * rR, rU));                                           // 총거리
        return { label, body, chips };
      }
      const lad = /\(([^)]*)\)\s*×\s*(\d+)\s*세트/.exec(body); // 사다리: "(200m + 400m + 600m) × 3세트"
      if (lad) {
        const ds = [...lad[1].matchAll(/(\d+(?:\.\d+)?)\s?(km|m)\b/g)];
        if (ds.length >= 2) {
          let sum = 0; ds.forEach((x) => { sum += +x[1] * (x[2] === "km" ? 1000 : 1); });
          chips.push(`× ${lad[2]}세트`);
          chips.push(fmt(sum * +lad[2], "m"));
          return { label, body, chips };
        }
      }
    }
    // ① 글에 '총 ○m'·'=○m'·합계가 적혀 있으면 그 숫자가 정답이에요 (예: 드릴 … (총 400m) · 사다리 … (=2000m × 1))
    const totM = /(?:총\s*|\(=\s*)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(km|m)\b(?!당)/.exec(body) || (label === "합계" ? /^(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(km|m)\b/.exec(body.trim()) : null);
    // ② "워밍업 400m + 빠르게 50m × 2"처럼 '+'로 이어진 줄은 모두 더해요
    let plusSum = null;
    const head = body.split(" — ")[0].replace(/\[[^\]]*\]|\([^)]*\)/g, ""); // [홀=… + …] 같은 설명 괄호는 빼고
    if (!totM && /\+/.test(head)) {
      const parts = head.split("+"); let tot2 = 0, unit = null, ok = 0;
      parts.forEach((q) => { const r1 = /(\d+(?:\.\d+)?)\s?(km|m)\b\s*×\s*(\d+)/.exec(q), r0 = /(\d+(?:\.\d+)?)\s?(km|m)\b(?![a-z/])/.exec(q);
        const hit = r1 || r0; if (!hit) return; const u = hit[2]; if (unit && u !== unit) return; unit = u; tot2 += +hit[1] * (r1 ? +r1[3] : 1); ok++; });
      if (ok >= 2) plusSum = [tot2, unit];
    }
    let rep = totM || plusSum ? null : /(\d+(?:\.\d+)?)\s?(km|m)\s*×\s*(\d+)/.exec(body);
    const rep2 = /(\d+)\s*×\s*(\d+(?:\.\d+)?)\s?(km|m)\b/.exec(body); // "7 × 100m" 순서
    if (!totM && !plusSum && !rep && rep2) rep = [rep2[0], rep2[2], rep2[3], rep2[1]];
    if (plusSum) chips.push(plusSum[1] === "km" ? `${Math.round(plusSum[0] * 10) / 10}km` : `${plusSum[0].toLocaleString()}m`);
    else if (totM) {
      const v = N(totM[1]);
      chips.push(totM[2] === "km" ? `${v}km` : `${v.toLocaleString()}m`); // 수영은 미터 그대로 (예: 4,450m)
    } else if (rep) {
      const tot = +rep[1] * +rep[3];
      chips.push(rep[2] === "km" ? `${Math.round(tot * 10) / 10}km` : tot >= 1000 ? `${(tot / 1000).toFixed(1)}km` : `${tot}m`);
    } else {
      const d = /(\d+(?:\.\d+)?)\s?km(?![/a-z])/.exec(body) || /(\d{1,3}(?:,\d{3})+|\d{2,5})m(?![a-z/당])/.exec(body);
      if (d) chips.push(d[0].replace(/\s/g, ""));
    }
    const repT = /(\d+)분\s*×\s*(\d+)/.exec(body);
    if (repT) chips.push(`${+repT[1] * +repT[2]}분`);
    else { // 쉬는 시간('세트 사이 1분'·'휴식 1분')과 출발 간격('1분 40초마다')은 운동 시간이 아니에요
      const tm = [...body.matchAll(/(\d+)분/g)].find((q) => !/(사이|휴식|쉬고)\s*$/.test(body.slice(0, q.index)) && !/^분\s*(\d+초)?\s*마다/.test(body.slice(q.index + q[1].length)));
      if (tm && !/마지막|처음/.test(body.slice(0, tm.index))) chips.push(`${tm[1]}분`);
    }
    return { label, body, chips };
  }
  // 📖 어려운 용어 짧은 뜻 (드릴 동작은 그 자리에서, 페이스 글자는 맨 아래 범례로)
  const DRILL_GLOSS = {
    "A스킵": "무릎 번갈아 높이 들며 가볍게", "B스킵": "무릎 들었다 앞으로 차 내리기",
    "하이니": "제자리서 빨리 뛰며 무릎 올리기", "버트킥": "뒤꿈치로 엉덩이 차기",
    "카리오카": "옆으로 다리 교차하며 가기", "바운딩": "크게 튕기듯 멀리 뛰며 가기",
    "스트라이드": "짧고 시원하게 가속 (전력 아님)", "스핀업": "페달을 점점 빠르게 돌리기",
  };
  const PACE_GLOSS = { E: "쉬움·대화 가능", M: "마라톤 목표 속도", T: "역치 (20~30분 버틸 강도)", I: "최대산소 (3~5분 전력 느낌)", R: "짧고 빠른 전력" };
  // 종류 이름: '메인'만 봐선 뭘 하는지 몰라서, 글을 보고 종류를 붙여줘요
  function kindName(label, body) {
    if (/^워밍업/.test(label)) return "🟢 워밍업";
    if (/^쿨다운/.test(label)) return "🟢 쿨다운";
    if (/^이지/.test(label)) return "🟢 이지 조깅";
    if (/^드릴/.test(label)) return "🔵 드릴 · 준비운동";
    if (/^보강/.test(label)) return "💪 보강 운동";
    if (/^마무리/.test(label)) return "⚡ 마무리";
    if (/^(전환|T2)/.test(label)) return "🔁 전환 (T2)";
    if (/^합계/.test(label)) return "🧮 합계";
    if (/^(팁|야외라면|언덕은|오르내림|끝나고|마지막에|중간에|보급)/.test(label)) return "💡 참고";
    if (/^회복/.test(label)) return "🟢 회복";
    if (/^측정/.test(label)) return "⏱️ 측정";
    if (/^(오전|오후|자전거|달리기|수영|추가|A\)|B\))/.test(label)) return esc(label);
    if (/^메인/.test(label)) {
      const b = body;
      if (/언덕|오르막/.test(b)) return "🔵 메인 · 언덕 반복";
      if (/빠르게[^]*\/[^]*조깅|파틀렉/.test(b)) return "🔵 메인 · 파틀렉";
      if (/점점 빠르게|빌드/.test(b)) return "🔵 메인 · 점점 빠르게";
      if (/지속주/.test(b)) return "🔵 메인 · 지속주";
      if (/스윗스팟/.test(b)) return "🔵 메인 · 스윗스팟";
      if (/큰 기어/.test(b)) return "🔵 메인 · 근력 인터벌";
      if (/× \d+\s*회|× \d+\s*세트|번 반복/.test(b)) {
        if (/I 페이스/.test(b)) return "🔵 메인 · 인터벌 (I)";
        if (/R 페이스/.test(b)) return "🔵 메인 · 반복 (R)";
        if (/T 페이스|템포|역치/.test(b)) return "🔵 메인 · 템포 (T)";
        return "🔵 메인 · 반복";
      }
      if (/아주 천천히|쉬운 강도|회복/.test(b)) return "🔵 메인 · 쉬운 강도";
      if (/Z2/.test(b)) return "🔵 메인 · Z2 지구력";
      if (/Z3|템포/.test(b)) return "🔵 메인 · 템포";
      return "🔵 메인";
    }
    return esc(label);
  }
  // 괄호·대괄호 '안'의 구분자는 건드리지 않고 '밖'에서만 나눠요 (예: "[앞 3개 → 마지막]" 안 쪼갬)
  function splitTop(s, sep) {
    const out = []; let depth = 0, buf = "";
    for (let i = 0; i < s.length; i++) { const c = s[i];
      if (c === "(" || c === "[") depth++; else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
      if (depth === 0 && s.startsWith(sep, i)) { out.push(buf); buf = ""; i += sep.length - 1; continue; }
      buf += c; }
    out.push(buf); return out;
  }
  // 긴 한 줄을 뜻 안 바꾸고 여러 줄로만 쪼개요 (못 알아보면 통째로 둬요)
  function stepLines(label, body) {
    const out = [];
    const push = (t, text, extra) => { const s = String(text == null ? "" : text).trim(); if (s) out.push(Object.assign({ t, text: s }, extra)); };
    // 꼬리 메모(📖/💪/이번 주/사이 회복 합계 등)를 떼되, ①로 시작하는 '단계' 조각은 본문에 남겨요
    const parts = splitTop(body, " — "); const headParts = [parts[0]]; const tails = [];
    for (let i = 1; i < parts.length; i++) { const p = parts[i].trim(); if (/^[①-⑩]/.test(p)) headParts.push(parts[i]); else tails.push(p); }
    const head = headParts.join(" — ");
    const isNote = (t) => /^(📖|💪)/.test(t);
    const pushTails = () => tails.forEach((tl) => push(isNote(tl) ? "link" : "tip", tl));

    // --- 드릴·보강: 동작을 불릿으로 ---
    if (/^(드릴|보강)/.test(label)) {
      const notes = [], content = [];
      splitTop(body, " — ").forEach((ch, i) => { ch = ch.trim(); if (i > 0 && (isNote(ch) || /^이번 주/.test(ch))) notes.push(ch); else content.push(ch); });
      let moves = content;
      if (content.length >= 2) { push("head", content[0]); moves = content.slice(1); } // 첫 조각이 설명(분·휴식 등)이면 머리로
      const blob = moves.join(" · ");
      splitTop(blob, " · ").forEach((mv) => splitTop(mv, " → ").forEach((b) => push("li", b)));
      notes.forEach((tl) => push(isNote(tl) ? "link" : "tip", tl));
      return out;
    }

    // --- 단계형(①②/화살표) ---
    const paceArrow = /[EMTIR]\s*→\s*[EMTIR]/.test(head) || /점점 빠르게|빌드/.test(head);
    const segs = splitTop(head, " → ");
    if (!paceArrow && (segs.length > 1 || /[①-⑩]/.test(head))) {
      segs.forEach((sg, i) => {
        sg = sg.trim();
        if (i === 0 && / — /.test(sg) && /[①-⑩]/.test(splitTop(sg, " — ").slice(1).join(" — "))) { const dd = splitTop(sg, " — "); push("head", dd[0]); sg = dd.slice(1).join(" — ").trim(); }
        else if (i === 0 && !/^[①-⑩]/.test(sg)) { push("head", sg); return; }
        const nm = sg.match(/^([①②③④⑤⑥⑦⑧⑨⑩])\s*(.+)$/);
        if (nm) return push("num", nm[2], { n: "①②③④⑤⑥⑦⑧⑨⑩".indexOf(nm[1]) + 1 });
        if (/^다시/.test(sg)) return push("loop", sg);
        push("plain", sg);
      });
      pushTails(); return out;
    }

    // --- 일반 한 줄: ', 사이' · ' / ' 에서만 부드럽게 줄바꿈 (괄호 안은 그대로) ---
    let work = head, rest = null; const si = splitTop(head, ", 사이 ");
    if (si.length >= 2) { work = si[0]; rest = "사이 " + si.slice(1).join(", 사이 "); }
    const sl = splitTop(work, " / ");
    if (sl.length === 2) { push("plain", sl[0]); push("sub", sl[1]); } else push("plain", work);
    if (rest) push("sub", rest);
    pushTails(); return out;
  }
  // 용어 뜻을 글자 그대로 둔 채 뒤에 작게 붙여요 (한 스텝에서 용어마다 한 번만)
  function withGloss(text, seen) {
    let html = esc(text);
    Object.keys(DRILL_GLOSS).forEach((term) => {
      if (!seen.has(term) && text.indexOf(term) >= 0) { seen.add(term); html += ` <span class="gl">— ${esc(DRILL_GLOSS[term])}</span>`; }
    });
    return html;
  }
  // ❤️ 스텝(메인 등)에 목표 심박%·RPE 배지 — 존 표시(z4~z5 등)를 읽어서
  function stepZoneBadge(body, fallbackLvl) {
    const ZL = window.ZONE && window.ZONE.list; if (!ZL) return "";
    const re = /z\s*([1-5])(?:\s*[~\-]\s*z?\s*([1-5]))?/gi; let m, best = null;
    while ((m = re.exec(body))) { const lo = Math.min(+m[1], +(m[2] || m[1])), hi = Math.max(+m[1], +(m[2] || m[1])); if (!best || hi > best.hi || (hi === best.hi && lo < best.lo)) best = { lo, hi }; }
    if (!best && fallbackLvl >= 1 && fallbackLvl <= 5) best = { lo: fallbackLvl, hi: fallbackLvl }; // 본문에 존 표시가 없으면 세션 전체 존으로
    if (!best) { // 세션 lvl이 없거나 이상한(아주 큰 롱런 등) 경우에도 메인에 배지가 보이게: 본문 목표 페이스로 존 추정
      const bd = String(body);
      const dl = /I 페이스|VO2|인터벌|전력/.test(bd) ? 5 : /R 페이스/.test(bd) ? 5
        : /T 페이스|템포|역치|크루즈/.test(bd) ? 4
        : /M 페이스|마라톤 페이스|지속주|점점 빠르게|레이스 페이스/.test(bd) ? 3
        : 2; // 기본은 쉬운(Z2)
      best = { lo: dl, hi: dl };
    }
    const a = ZL[best.lo - 1], b = ZL[best.hi - 1];
    const MH = window.ZONE.maxHr && window.ZONE.maxHr();
    const pct = `${a.pct[0]}~${b.pct[1]}%`;
    const rpe = `${a.rpe.split(/[–-]/)[0]}~${b.rpe.split(/[–-]/).pop()}`;
    const bpm = MH && MH.v ? ` · ${Math.round((MH.v * a.pct[0]) / 100)}~${Math.round((MH.v * b.pct[1]) / 100)}bpm` : "";
    const col = "#2dd4bf"; // 심박 배지 글자색 (청록) — 강도색 말고 고정
    return `<span class="st2-z" style="color:${col};font-size:11px;font-weight:700">최대심박 ${pct}${bpm} · 운동 자각도 ${rpe}</span>`;
  }
  function stepTable(steps, fallbackLvl) {
    const paceUsed = new Set();
    const html = steps.map((x) => {
      let step = x;
      // 📋 요약: 맨 아래, 눌러서 펼치는 한 줄
      if (/^요약:/.test(step)) {
        const sum = step.replace(/^요약:\s*/, "");
        return `<details class="st2-sum" style="margin:8px 0 0;border-top:1px solid var(--line,#3b4250);padding-top:8px"><summary style="cursor:pointer;list-style:none;color:var(--muted,#a4aec0);font-size:12.5px;font-weight:700">📋 요약 보기</summary><div style="margin-top:6px;font-size:12.5px;line-height:1.5;color:var(--muted,#a4aec0)">${esc(sum)}</div></details>`;
      }
      // ❤️ 심박 안내는 아랫줄에 다른 색으로 — 본문에서 떼어냄
      let hrTxt = ""; const hrm = step.match(/\s*·\s*(심박\s*Z[1-5][\s\S]*?유지)\s*$/);
      if (hrm) { hrTxt = hrm[1].trim(); step = step.slice(0, step.length - hrm[0].length); }
      const p = stepParts(step);
      const cls = /워밍업/.test(p.label) ? "wu" : /쿨다운/.test(p.label) ? "cd" : /드릴|스컬링/.test(p.label) ? "dr" : /이지|회복|팁|야외라면|언덕은|오르내림|끝나고|마지막에|중간에|보급/.test(p.label) ? "ez" : "main";
      "EMTIR".split("").forEach((L) => { if (new RegExp(`(^|[^A-Za-z])${L} 페이스`).test(p.body)) paceUsed.add(L); });
      // 배지: 반복이면 '총거리'만 (몇 회는 본문에 보여요)
      let badge = p.chips.slice();
      if (badge.length === 2 && /×/.test(badge[0]) && !/×/.test(badge[1])) badge = [badge[1]];
      const lines = stepLines(p.label, p.body);
      const seen = new Set();
      const body = lines.map((ln) => {
        if (ln.t === "head") return `<div class="l-head">${withGloss(ln.text, seen)}</div>`;
        if (ln.t === "num") return `<div class="l-num"><span class="l-no">${ln.n}</span><div>${withGloss(ln.text, seen)}</div></div>`;
        if (ln.t === "loop") return `<div class="l-loop">↻ ${esc(ln.text.replace(/^다시\s*/, "다시 "))}</div>`;
        if (ln.t === "li") return `<div class="l-li">${withGloss(ln.text, seen)}</div>`;
        if (ln.t === "sub") return `<div class="l-sub">${withGloss(ln.text, seen)}</div>`;
        if (ln.t === "tip") return `<div class="l-tip">${esc(ln.text)}</div>`;
        if (ln.t === "link") return `<div class="l-tip">${esc(ln.text)}</div>`;
        return `<div class="l-plain">${withGloss(ln.text, seen)}</div>`;
      }).join("");
      const zbadge = /^메인/.test(p.label) ? stepZoneBadge(p.body, fallbackLvl) : ""; // 심박 배지는 '메인' 단계에만 (마무리·보강·드릴·리듬 등 제외)
      return `<div class="st2 ${cls}"><div class="st2-h"><span class="st2-n">${kindName(p.label, p.body)}</span>${badge.length ? `<span class="st2-c">${badge.map((c) => `<b>${esc(c)}</b>`).join("")}</span>` : ""}</div>${zbadge ? `<div class="st2-zrow" style="margin:0 0 5px">${zbadge}</div>` : ""}<div class="st2-b">${body}</div>${hrTxt ? `<div class="st2-hr" style="margin-top:5px;color:var(--hr-col,#bae6fd);font-size:12px;font-weight:800">${esc(hrTxt)}</div>` : ""}</div>`;
    }).join("");
    const legend = [...paceUsed].map((L) => `<b>${L}</b> ${esc(PACE_GLOSS[L])}`).join(" · ");
    return `<div class="steps2">${html}${legend ? `<div class="st2-legend">ℹ️ 페이스 — ${legend}</div>` : ""}</div>`;
  }
  TS.stepTable = stepTable;
  TS.openLevel = () => openLevel();
  TS.saveProfile = (p) => { setProfile(p); return saveProfile(p); };
  function sessionCard(s, start) {
    const date = addDays(start, s.day);
    const zoneTxt = { 1: "회복", 2: "쉬움", 3: "보통", 4: "강함", 5: "아주 강함" }[s.lvl] || "";
    return `<div class="card sess" style="border-left-color:${LV_COLOR[s.lvl - 1]}">
      <div class="hd"><b>${DAY[s.day]} ${dlabel(date)} · ${esc(s.title)}</b>${zb(s.lvl, `Z${s.lvl} ${s.tag}`)}</div>
      <div class="tiles">
        ${s.zwift ? `<div><span>운동량</span><b>${s.zwift.sp} SP</b></div>` : `<div><span>거리</span><b>${s.dist ? esc(s.dist.replace(/(수영|자전거|달리기)\s*/g, "").replace(/\s*\(.*?\)/g, "")) : "-"}</b></div>`}
        <div><span>시간</span><b>${s.minutes ? rangeTxt(s) : "-"}</b></div>
        <div><span>강도</span><b style="color:${s.lvl === 3 ? "#a16207" : LV_COLOR[s.lvl - 1]}">${s.zwift ? `${s.zwift.intensity}/5` : `Z${s.lvl} ${zoneTxt}`}</b></div>
        <div><span>힘든 정도</span><b>RPE ${s.rpe}</b></div>
      </div>
      ${""}
      <div class="lbl">구성</div>${s.zwift && window.BIKELIB ? window.BIKELIB.chart(s.zwift) : ""}${stepTable(s.steps, s.lvl)}
      ${s.steps.some((t) => /드릴/.test(t)) ? `<button type="button" class="pill drill-btn" data-drills="${s.disc === "brick" ? "bike" : s.disc}" data-focus="${esc(s.drill || "")}">📖 드릴 가이드${s.drill ? ` · 이번 주 '${esc(s.drill)}'` : ""}</button>` : ""}
      ${s.steps.some((t) => /보강 가이드/.test(t)) ? `<button type="button" class="pill drill-btn" data-drills="str">💪 보강 가이드</button>` : ""}
      ${s.alt ? `<div class="alt-box"><div class="alt-h">✅ 추천: <b>${esc(s.name)}</b> <span class="hint">— ${esc(s.recWhy || "이번 시기 목적에 가장 잘 맞아요")}</span></div><details><summary>🔁 대안: <b>${esc(s.alt.name)}</b> <span class="hint">— ${esc(s.alt.why)}</span></summary>${stepTable(s.alt.steps, s.alt.lvl || s.lvl)}<div class="txt" style="margin-top:6px">${esc(s.alt.point || "")}</div></details></div>` : ""}
      <details class="why"><summary>설명 보기 — 포인트 · 효과${s.targets.length ? " · 강도 목표" : ""}</summary>
        ${s.targets.length ? `<div class="lbl">강도 목표</div><ul class="tg">${s.targets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <div class="lbl">훈련 포인트</div><div class="txt">${esc(s.point)}</div>
        ${s.effect ? `<div class="lbl">효과</div><div class="txt">${esc(s.effect)}</div>` : ""}
        ${s.range && s.range[1] > s.range[0] && s.type !== "Race" ? `<div class="hint mt">⏱ 기본 ${s.range[0]}분, 여유가 있으면 ${s.disc === "swim" ? "지구력 수영으로" : s.disc === "bike" ? "Z2로" : "E 조깅으로"} ${s.range[1]}분까지 늘려도 좋아요</div>` : ""}
        ${s.envNotes.map((x) => `<div class="hint mt">📍 ${esc(x)}</div>`).join("")}
      </details>
    </div>`;
  }
  // 계획 화면에서 바로 강도 비율 바꾸기 → '적용'하면 계획·달력이 새 비율로 바뀌어요
  let ratioDraft = null;
  function ratioCtl(W) {
    const cur = (W && W.lowTarget) || 80, v = ratioDraft || cur;
    return `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
      <div class="spread"><b style="font-size:14px">⚖️ 강도 비율 조절</b><span id="ratioVal" style="font-size:14px">저강도 <b>${v}</b> : 고강도 <b>${100 - v}</b></span></div>
      <input type="range" id="ratioRange" min="50" max="95" step="5" value="${v}" style="width:100%;margin:10px 0 6px;accent-color:var(--accent)" />
      <div class="chips grid5">${[90, 85, 80, 75, 70].map((x) => `<button type="button" class="chip${x === v ? " on" : ""}" data-ratio="${x}">${x}:${100 - x}${x === recLow(profile) ? "<small>추천</small>" : ""}</button>`).join("")}</div>
      ${v === cur ? `<div class="ratio-now">✅ 지금 적용 중: ${cur}:${100 - cur}</div>` : `<button type="button" class="primary" data-ratioapply="1" style="width:100%;padding:12px;border-radius:12px;margin-top:10px">✓ ${v}:${100 - v}로 적용하고 스케줄 바꾸기</button>`}
    </div>`;
  }
  async function applyRatio(btn) {
    const v = ratioDraft;
    if (!v || !profile) return;
    btn.disabled = true;
    const p = clone(profile);
    p.lowPct = String(v);
    p.bySport = p.bySport || {};
    if (p.sport) p.bySport[p.sport] = Object.assign({}, p.bySport[p.sport] || pickSport(p), { lowPct: String(v) });
    await saveProfile(p);
    setProfile(p);
    ratioDraft = null;
    variants = makeVariants(profile);
    plan = variants[Math.min(vSel, variants.length - 1)].plan;
    renderPlan();
    const W = plan.week(weekIdx);
    if (await TS.ask(`강도 비율을 ${v}:${100 - v}로 바꿨어요.\n이번 계획: 저강도 ${W.lowPct}% · 고강도 ${100 - W.lowPct}%\n\n달력의 ${weekIdx + 1}주차부터 4주 일정도 새 계획으로 바꿀까요?`, "달력도 바꾸기", "계획만 보기")) {
      const b = $("planBody").querySelector(`[data-add="${weekIdx}:4"]`) || btn;
      addToCalendar(weekIdx, 4, b, true);
    }
  }
  function distBar(low, W) {
    const tg = (W && W.lowTarget) || 80;
    const easyWk = W && (W.recovery || W.key === "trans" || (W.comeback && W.comeback.easy));
    const tapWk = W && ["taper", "race"].includes(W.key);
    const ok = Math.abs(low - tg) <= 2;
    // 왜 설정한 비율과 다른지 꼭 설명해요
    const why = [];
    if (plan && plan.ctx && plan.ctx.phil === "maf") why.push("💚 지금 훈련 방식이 MAF(심박 낮게 유지)라 기초기에는 저강도 100%로 짜요. 80:20으로 하려면 아래 ‘80/20으로 바꾸기’를 누르세요");
    if (tapWk) why.push(`🏁 조정기라 운동량은 줄이고(평소의 50~90%) 고강도는 ${100 - tg}%만 넣었어요 — 레이스 페이스 감각은 유지하고 피로는 빼는 시기예요`);
    else if (W && W.levelCap && plan && plan.level) why.push(`🏅 레벨 ${plan.level.lv}(${plan.level.name})이라 고강도를 최대 ${100 - tg}%까지만 넣었어요 (설정 ${W.userLow}:${100 - W.userLow}). 몸이 적응해 레벨이 오르면 설정한 비율에 가까워져요`);
    if (W && W.comeback) why.push(`🔄 복귀 ${W.comeback.k}/${W.comeback.n}주차라 ${W.comeback.easy ? "강한 훈련 없이" : "가벼운 질 훈련 1회만"} 넣었어요`);
    const msg = ok ? `✓ 이번 주 목표 비율(${tg}:${100 - tg})에 맞췄어요`
      : low > tg ? (easyWk ? (W.recovery ? "회복 주라 쉬운 강도로만 짰어요 — 쌓인 피로를 빼고 다음 주에 다시 비율대로 해요" : "전환기·복귀 초기라 쉬운 강도로만 짰어요") : "거리 목표가 없는 종목은 시간 기준이라 조금 차이가 날 수 있어요")
      : `고강도 비중이 목표(${100 - tg}%)보다 높은 주예요 — 쉬운 날은 꼭 쉽게`;
    const fv = (x, v) => (x === "swim" ? `${(Math.round(v / 50) * 50).toLocaleString()}m` : `${Math.round(v * 10) / 10}km`);
    const rows = W && W.ratio ? Object.entries(W.ratio).map(([x, r]) => `<div class="ratio-row"><span>${E.DISC[x].icon} ${E.DISC[x].name} ${fv(x, r.total)}</span>
        <span><b style="color:#16a34a">저강도 ${fv(x, r.total - r.hi)}</b> · <b style="color:#ea580c">고강도 ${fv(x, r.hi)}</b> <span class="hint">(질 훈련 ${r.n}회에 나눠서)</span></span></div>`).join("") : "";
    return `<div class="spread" style="font-size:13px;margin-bottom:4px"><span>저강도 <b>${low}%</b></span><span class="hint">목표 ${tg} : ${100 - tg}${W && W.byDist ? " · 거리 기준" : " · 시간 기준"}</span><span>중·고강도 <b>${100 - low}%</b></span></div>
      <div class="progress" style="height:10px;background:#fde68a;position:relative"><i style="width:${low}%;background:linear-gradient(90deg,#16a34a,#4ade80)"></i>
        <span style="position:absolute;left:${tg}%;top:-3px;bottom:-3px;width:2px;background:#0f172a" title="목표"></span></div>
      ${rows ? `<div class="ratio-box">${rows}</div>` : ""}
      <p class="hint" style="margin:6px 0 0">${msg}</p>${why.map((w) => `<p class="note" style="margin:6px 0 0;font-size:13px">${esc(w)}</p>`).join("")}${plan && plan.ctx && plan.ctx.phil === "maf" ? `<button type="button" class="primary pill" data-setphil="polarized" style="margin-top:6px">80/20으로 바꾸기</button>` : ""}`;
  }

  // ❓ 수영 용어 쉬운 설명 (CSS · z1~z5 · @간격 · 드릴·킥·풀 등)
  function swimGuide() {
    if (!profile || !discsOf(profile.sport).includes("swim")) return "";
    const S = E.swimInfo ? E.swimInfo(profile) : null;
    const css = S && S.css ? `${Math.floor(S.css / 60)}:${String(Math.round(S.css % 60)).padStart(2, "0")}/100m` : "";
    const rows = [
      ["CSS", `'지치지 않고 오래 유지할 수 있는 가장 빠른 페이스'예요 (100m당 시간). 400m·200m 기록으로 계산해요.${css ? ` 내 CSS: <b>${css}</b>` : " 문진표에 400m·200m 기록을 적으면 계산돼요."}`],
      ["z1 · z2", "아주 편하게 ~ 편하게. 숨이 차지 않아요 (CSS보다 100m당 10초 이상 느리게)."],
      ["z3", "조금 힘들게. 길게 이어 갈 수 있는 정도 (CSS보다 100m당 3~6초 느리게)."],
      ["z4", "CSS 페이스 근처. 숨이 차지만 일정하게 버틸 수 있어요."],
      ["z5", "CSS보다 빠르게. 짧게만 할 수 있는 힘든 속도."],
      ["@2'15\"", "출발 간격. 2분 15초마다 다음 반복을 출발해요 (빨리 끝나면 남은 시간이 휴식)."],
      ["R 20\"", "반복 사이 휴식 20초."],
      ["○100m × 8", "100m를 8번 반복."],
      ["Drill(드릴)", "자세를 다듬는 연습 (캐치업·스컬링 등). 속도보다 바른 동작."],
      ["Kick · Pull", "킥 = 킥판 잡고 다리만 · 풀 = 풀부이 끼우고 팔만."],
      ["W-up · CD", "W-up = 몸풀기 · CD = 쿨다운(정리 수영)."],
    ];
    return `<details class="card" style="padding:12px"><summary><b>❓ 수영 CSS · z · @ 가 뭐예요?</b> <span class="hint">눌러서 보기</span></summary>
      <div style="display:grid;gap:8px;margin-top:10px">${rows.map(([k, d]) => `<div><b>${k}</b><br><span class="hint">${d}</span></div>`).join("")}</div></details>`;
  }
  // ❓ 달리기 페이스 이름(E·M·T·I·R) 쉬운 설명 — 내 기록으로 계산한 페이스도 같이
  function paceGuide() {
    if (!profile || !discsOf(profile.sport).includes("run")) return "";
    const R = E.runInfo ? E.runInfo(profile) : null;
    const P = (k) => (R ? ` <b>${esc(E.runPaceText(R, k))}</b>` : "");
    const rows = [
      ["E", "이지 (편하게)", "옆 사람과 대화하며 달릴 수 있는 속도. 숨이 차지 않아요. 훈련의 대부분이 이 속도예요."],
      ["M", "마라톤 페이스", "풀코스 마라톤을 달리는 속도. '조금 빠르지만 오래 갈 수 있다' 정도."],
      ["T", "역치 (템포)", "'편하게 힘든' 속도. 말은 몇 마디만 할 수 있고, 약 1시간을 버틸 수 있는 정도."],
      ["I", "인터벌", "숨이 많이 차는 빠른 속도. 3~5분 달리고 같은 시간 쉬어요."],
      ["R", "반복 (스피드)", "짧고 아주 빠르게(200~400m). 완전히 숨을 고른 뒤 다음 번."],
      ["RPE", "힘든 정도 (1~10)", "1 = 아주 편함, 5 = 보통, 7 = 힘들지만 버틸 만함, 10 = 더는 못 함."],
    ];
    return `<details class="card" style="padding:12px"><summary><b>❓ 달리기 E · M · T · I · R 이 뭐예요?</b> <span class="hint">눌러서 보기</span></summary>
      <div style="display:grid;gap:8px;margin-top:10px">${rows.map(([k, n, d]) => `<div><b>${k} = ${n}</b>${k !== "RPE" ? P(k) : ""}<br><span class="hint">${d}</span></div>`).join("")}
      ${R ? "" : '<p class="hint" style="margin:0">문진표에 5K·10K 기록을 적으면 내 페이스(분/km)도 같이 보여요.</p>'}</div></details>`;
  }
  function renderWeekTab() {
    const W = plan.week(weekIdx);
    const end = addDays(W.start, 6);
    const sessN = W.sessions.length, hardN = W.sessions.filter((x) => x.lvl >= 4 && x.type !== "Race").length;
    // 월간처럼 "이번 주엔 뭐 하나요" 한 줄 설명
    const lead = `${esc(W.phase.desc)} 이번 주 집중은 <b>${esc(W.phase.focus)}</b>이고, 훈련 ${sessN}회${hardN ? ` 중 강한 훈련 ${hardN}회` : " (모두 쉬운~보통 강도)"}예요.`;
    const nav = `<div class="weeknav">
        <button type="button" class="icon" data-wk="-1" ${weekIdx === 0 ? "disabled" : ""}>‹</button>
        <div class="range">${weekIdx + 1}주차 · ${dlabel(W.start)}–${dlabel(end)}</div>
        <button type="button" class="icon" data-wk="1" ${weekIdx >= 51 ? "disabled" : ""}>›</button></div>`;
    const headCard = `<div class="card">
        <div class="spread"><span><span class="zb" style="background:${W.phase.color};color:#0f172a">${esc(W.phase.name)}</span>
          ${W.recovery ? '<span class="zb" style="background:#94a3b8">회복 주</span>' : ""}${W.races.length ? '<span class="zb z5">대회</span>' : ""}</span>
          <b>${minLabel(W.total)}</b></div>
        <p class="hint" style="line-height:1.6">${lead}</p>
        ${profile.holdSync ? `<div class="note" style="margin:10px 0 0">🏁 새 대회 일정이 아직 달력에 반영되지 않았어요. <button type="button" class="pill" data-syncnow="1">지금 반영</button></div>` : ""}
      </div>`;
    const addBtns = `<div class="plan-actions">
        <button type="button" class="primary" data-add="${weekIdx}:1">📅 이 주를 달력에 넣기</button>
        <button type="button" data-add="${weekIdx}:4">4주 한꺼번에 넣기</button></div>`;
    // 기본은 월간의 '1주차'처럼 요일별 한 줄 요약 — '자세히 보기'를 누르면 요일별 전체 구성이 보여요
    if (!weekDetail) {
      const rows = W.sessions.map((s) => `<div class="pr-row" style="align-items:center"><span>${DAY[s.day]} · ${esc(s.title)}</span><span class="row">${zb(s.lvl, `Z${s.lvl} ${s.tag}`)}<span class="hint">${s.minutes ? rangeTxt(s) : ""}</span></span></div>`).join("") || '<p class="hint">훈련 요일이 없어요.</p>';
      return `${nav}${headCard}
        <div class="card">${rows}</div>
        ${addBtns}
        <button type="button" class="primary" data-wkdetail="1" style="width:100%;margin-top:6px">자세히 보기 (요일별 구성·강도) ›</button>`;
    }
    return `${nav}
      <button type="button" class="pill" data-wkdetail="0" style="margin:0 0 10px">‹ 간단히 보기</button>
      ${headCard}
      ${W.prep && W.prep.advice ? W.prep.advice.map((a) => `<div class="prep-box"><b>${esc(a.title)}</b><span class="zb" style="background:#ef4444;margin-left:6px">${esc(a.stage)}</span><ul>${a.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`).join("") : ""}
      ${addBtns}
      ${W.sessions.map((s) => sessionCard(s, W.start)).join("") || '<p class="hint">훈련 요일이 없어요.</p>'}
      <details class="card plan-more">
        <summary>📊 이번 주 강도·양 기준${plan.level && weekIdx === 0 ? " · 내 레벨" : ""} <span class="hint">눌러서 보기</span></summary>
        <div style="margin-top:12px">
          ${distBar(W.lowPct, W)}
          ${W.tss && plan.pmc ? (() => { const pw = plan.pmc(weekIdx + 1).weeks[weekIdx]; return `<p class="hint" style="margin:10px 0 0">📈 이번 주 훈련 부하 약 <b>${W.tss} TSS</b> · 주말 예상 체력 CTL <b>${Math.round(pw.ctl)}</b> (${pw.ramp >= 0 ? "+" : ""}${pw.ramp.toFixed(1)}) · 컨디션 TSB <b>${pw.tsb >= 0 ? "+" : ""}${Math.round(pw.tsb)}</b> <span>— 연간 탭에 그래프가 있어요</span></p>`; })() : ""}
          ${W.notes.length ? `<h3 style="margin:14px 0 4px">📏 이번 주 강도·양 기준</h3><ul style="margin:0;padding-left:18px;line-height:1.7;font-size:14px">${W.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${plan.level && weekIdx === 0 ? `<div style="margin-top:14px">${levelCard(plan.level)}</div>` : ""}
          ${paceGuide()}
          ${swimGuide()}
        </div>
      </details>`;
  }

  function renderMonthTab() {
    const weeks = [0, 1, 2, 3].map((k) => monthIdx + k).filter((i) => i < 52).map((i) => plan.week(i));
    const s = weeks[0].start, e = addDays(weeks[weeks.length - 1].start, 6);
    const tot = weeks.reduce((a, w) => a + w.total, 0);
    return `<div class="weeknav">
        <button type="button" class="icon" data-mo="-4" ${monthIdx === 0 ? "disabled" : ""}>‹</button>
        <div class="range">${monthIdx + 1}~${monthIdx + weeks.length}주차 · ${dlabel(s)}–${dlabel(e)}</div>
        <button type="button" class="icon" data-mo="4" ${monthIdx + 4 >= 52 ? "disabled" : ""}>›</button></div>
      <div class="plan-actions top"><button type="button" class="primary" data-add="${monthIdx}:4">📅 월간 달력에 넣기</button></div>
      <div class="card"><div class="spread"><b>4주 블록</b><span class="hint">총 ${minLabel(tot)}</span></div>
        <p class="hint" style="margin-bottom:0">3주 동안 양을 조금씩 늘리고(적응 → 발전 → 최대) 4주째에 줄여서 회복해요 (3:1 주기). 회복 주에는 기준점 테스트를 넣어 존을 업데이트해요.</p>
        <div class="bars" style="height:90px">${weeks.map((w) => `<div class="b"><i style="height:${Math.max(6, (w.total / Math.max(...weeks.map((x) => x.total), 1)) * 100)}%;background:${w.recovery ? "#94a3b8" : w.phase.color}"></i><span>${w.i + 1}주</span></div>`).join("")}</div></div>
      ${weeks.map((w) => `<div class="card" data-goweek="${w.i}" style="cursor:pointer">
        <div class="spread"><b>${w.i + 1}주차 · ${dlabel(w.start)}~</b><span class="hint">${minLabel(w.total)} · 저강도 ${w.lowPct}%</span></div>
        <div class="row" style="margin:6px 0 8px"><span class="zb" style="background:${w.phase.color};color:#0f172a">${esc(w.phase.name)}</span>${w.recovery ? '<span class="zb" style="background:#94a3b8">회복·테스트</span>' : ""}${w.races.map((r) => `<span class="zb z5">🏁 ${esc(r.name)}</span>`).join("")}</div>
        ${w.sessions.map((x) => `<div class="pr-row" style="align-items:center"><span>${DAY[x.day]} · ${esc(x.title)}</span><span class="row">${zb(x.lvl, `Z${x.lvl} ${x.tag}`)}<span class="hint">${x.minutes ? rangeTxt(x) : ""}</span></span></div>`).join("")}
        <p class="hint" style="margin:6px 0 0">눌러서 자세히 보기 ›</p></div>`).join("")}`;
  }

  // 🗓️ 3개월(13주) 스케줄 — 주간·월간과 연간 사이
  function renderQuarterTab() {
    const first = qIdx * 13, all = [];
    for (let i = first; i < Math.min(52, first + 13); i++) all.push(plan.week(i));
    const s = all[0].start, e = addDays(all[all.length - 1].start, 6);
    const totMin = all.reduce((a, w) => a + w.total, 0), maxT = Math.max(...all.map((w) => w.total), 1);
    const fv = (x, v) => (x === "swim" ? `${(Math.round(v / 100) * 100).toLocaleString()}m` : `${Math.round(v)}km`);
    const disc = {}; // 종목별 3개월 거리 · 저강도/고강도
    all.forEach((w) => Object.entries(w.ratio || {}).forEach(([x, r]) => { const d = disc[x] = disc[x] || { total: 0, hi: 0 }; d.total += r.total; d.hi += r.hi; }));
    const lowAvg = Math.round(all.reduce((a, w) => a + w.lowPct * w.total, 0) / Math.max(1, totMin));
    const tg = all[0].lowTarget || 80;
    const trn = all.filter((w) => !w.recovery && !["trans", "taper", "race", "prep"].includes(w.key) && !w.races.length);
    const lowTrn = trn.length ? Math.round(trn.reduce((a, w) => a + w.lowPct * w.total, 0) / Math.max(1, trn.reduce((a, w) => a + w.total, 0))) : null;
    const hard = [];
    all.forEach((w) => w.sessions.forEach((x) => { if (x.lvl >= 4 && !["Race", "Test", "Opener"].includes(x.type)) hard.push({ w, x, key: `${x.name}|${(x.steps || []).filter((t) => !/워밍업|쿨다운/.test(t)).join("/")}` }); }));
    const uniq = new Set(hard.map((h) => h.key)).size;
    const types = new Set(); all.forEach((w) => w.sessions.forEach((x) => types.add(`${x.disc}|${x.name}`)));
    const segs = []; all.forEach((w) => { const l = segs[segs.length - 1]; if (l && l.key === w.key) l.ws.push(w); else segs.push({ key: w.key, phase: w.phase, ws: [w] }); });
    const races = all.flatMap((w) => w.races.map((r) => ({ r, w })));
    const months = [all.slice(0, 4), all.slice(4, 8), all.slice(8)].filter((m) => m.length);
    const prog = (m) => {
      const a = m[0], b = m[m.length - 1], out = [];
      if (a.vdotWeek && b.vdotWeek && Math.abs(b.vdotWeek - a.vdotWeek) >= 0.1) out.push(`달리기 페이스 기준 ${a.vdotWeek.toFixed(1)} → ${b.vdotWeek.toFixed(1)}`);
      out.push(`주 평균 ${minLabel(Math.round(m.reduce((x, w) => x + w.total, 0) / m.length))}`);
      out.push(`강한 훈련 ${m.reduce((x, w) => x + w.sessions.filter((t) => t.lvl >= 4 && t.type !== "Race").length, 0)}회`);
      return out.join(" · ");
    };
    const mGoal = (m) => {
      const ks = [...new Set(m.map((w) => w.phase.name))], ph = m[Math.floor(m.length / 2)].phase;
      const rc = m.some((w) => w.races.length) ? " · 🏁 대회 있음" : m.some((w) => w.key === "taper") ? " · 조정기" : "";
      return `<b>${esc(ks.join(" → "))}</b>${rc}<br><span class="hint">중점: ${esc(ph.focus || "")}</span>`;
    };
    const mainOf = (x) => { const st = x.steps || []; const mn = st.find((t) => /^메인/.test(t)) || st.find((t) => !/워밍업|쿨다운|스컬링|드릴|장비|쉬운 강도|^이지|^킥|^풀|^합계|^IM|^개인혼영|^기술/.test(t)); return mn ? ` — ${esc(mn.replace(/^[^:]+:\s*/, "").slice(0, 70))}` : ""; };
    return `<div class="weeknav">
        <button type="button" class="icon" data-q="-1" ${qIdx === 0 ? "disabled" : ""}>‹</button>
        <div class="range">${qIdx + 1}분기 · ${first + 1}~${first + all.length}주차 · ${dlabel(s)}–${dlabel(e)}</div>
        <button type="button" class="icon" data-q="1" ${qIdx >= 3 ? "disabled" : ""}>›</button></div>
      <div class="plan-actions top"><button type="button" class="primary" data-add="${first}:${all.length}">📅 이 3개월 달력에 넣기</button></div>
      <div class="card"><div class="spread"><b>3개월 한눈에</b><span class="hint">총 ${minLabel(totMin)} · ${all.length}주</span></div>
        <div style="display:flex;height:18px;border-radius:8px;overflow:hidden;margin:10px 0 4px">${segs.map((g) => `<div title="${esc(g.phase.name)}" style="flex:${g.ws.length};background:${g.phase.color}"></div>`).join("")}</div>
        <div class="row" style="flex-wrap:wrap;gap:4px;margin-bottom:8px">${segs.map((g) => `<span class="zb" style="background:${g.phase.color};color:#0f172a">${esc(g.phase.name)} ${g.ws.length}주</span>`).join("")}</div>
        <div class="bars" style="height:80px;gap:3px">${all.map((w) => `<div class="b" data-goweek="${w.i}" style="cursor:pointer"><i style="height:${Math.max(6, (w.total / maxT) * 100)}%;background:${w.races.length ? "#ef4444" : w.recovery ? "#94a3b8" : w.phase.color}"></i><span>${w.i + 1}</span></div>`).join("")}</div>
        <p class="hint" style="margin:4px 0 10px">막대 = 주간 훈련 시간 · 빨강 = 대회 · 회색 = 회복 주 (누르면 그 주로)</p>
        <div class="spread" style="font-size:13px"><span>3개월 저강도 <b>${lowAvg}%</b> : 고강도 <b>${100 - lowAvg}%</b></span><span class="hint">목표 ${tg}:${100 - tg}</span></div>
        ${lowTrn != null && lowTrn !== lowAvg ? `<p class="hint" style="margin:2px 0 0">훈련 주(${trn.length}주)만 보면 저강도 <b>${lowTrn}%</b> : 고강도 <b>${100 - lowTrn}%</b> — 회복·대회·전환 주는 쉬운 강도만 해서 전체 평균이 조금 높아요</p>` : ""}
        <div class="progress" style="height:8px;background:#fde68a;position:relative;margin:4px 0 8px"><i style="width:${lowAvg}%;background:linear-gradient(90deg,#16a34a,#4ade80)"></i><span style="position:absolute;left:${tg}%;top:-3px;bottom:-3px;width:2px;background:#0f172a"></span></div>
        ${Object.keys(disc).length ? `<div class="ratio-box">${Object.entries(disc).map(([x, d]) => `<div class="ratio-row"><span>${E.DISC[x].icon} ${E.DISC[x].name} ${fv(x, d.total)}</span><span><b style="color:#16a34a">저강도 ${fv(x, d.total - d.hi)}</b> · <b style="color:#ea580c">고강도 ${fv(x, d.hi)}</b> <span class="hint">(${Math.round((d.hi / Math.max(1, d.total)) * 100)}%)</span></span></div>`).join("")}</div>` : ""}
        <p class="hint" style="margin:8px 0 0">🔄 훈련 종류 ${types.size}가지 · 강한 훈련(Z4·Z5) ${hard.length}개 중 <b>${uniq}개 서로 다름</b>${races.length ? ` · 🏁 ${races.map((o) => `${esc(o.r.name || o.r.event || "대회")}(${o.w.i + 1}주차)`).join(", ")}` : ""}</p></div>
      ${months.map((m, mi) => `<div class="card"><div class="spread"><h3 style="margin:0">${mi + 1}개월째 <span class="hint">${m[0].i + 1}~${m[m.length - 1].i + 1}주차</span></h3><span class="hint">${minLabel(m.reduce((a, w) => a + w.total, 0))}</span></div>
        <p style="margin:6px 0;font-size:14px;line-height:1.6">${mGoal(m)}</p><p class="hint" style="margin:0 0 8px">📈 ${prog(m)}</p>
        ${m.map((w) => {
          const hs = w.sessions.filter((x) => x.lvl >= 4 && x.type !== "Race");
          const km = Object.entries(w.ratio || {}).map(([x, r]) => `${E.DISC[x].icon}${fv(x, r.total)}`).join(" ");
          return `<div class="q-wk" data-goweek="${w.i}">
            <div class="spread"><b>${w.i + 1}주 · ${dlabel(w.start)}~</b><span class="hint">${minLabel(w.total)}${km ? " · " + km : ""}</span></div>
            <div class="row" style="flex-wrap:wrap;gap:4px;margin:4px 0"><span class="zb" style="background:${w.phase.color};color:#0f172a">${esc(w.phase.name)}</span>${w.recovery ? '<span class="zb" style="background:#94a3b8">회복·테스트</span>' : ""}${w.key === "taper" ? '<span class="zb" style="background:#f59e0b">조정기</span>' : ""}${w.races.map((r) => `<span class="zb z5">🏁 ${esc(r.name || r.event || "대회")}</span>`).join("")}<span class="hint">저강도 ${w.lowPct}%</span></div>
            ${w.sessions.map((x) => `<div class="q-ses${x.lvl >= 4 ? " hard" : ""}"><span class="q-d">${DAY[x.day]}</span>${zb(x.lvl, `Z${x.lvl}`)}<span class="q-t"><b>${esc(x.title.replace(/^.*?· /, ""))}</b> <span class="hint">${x.type === "Race" ? "🏁" : `${x.minutes ? x.minutes + "분" : ""}${x.dist ? " · " + esc(String(x.dist).replace(/(수영|자전거|달리기)\s*/g, "")) : ""}`}</span>${mainOf(x) ? `<br><span class="q-m">${mainOf(x).replace(/^ — /, "")}</span>` : ""}${(x.steps || []).some((t) => /^보강/.test(t)) ? ' <span class="hint">💪 보강</span>' : ""}</span></div>`).join("")}
          </div>`;
        }).join("")}</div>`).join("")}`;
  }

  // 📈 체력·피로·컨디션 예상 그래프 (TrainingPeaks 퍼포먼스 매니지먼트 차트 · 앨런/코건 TSS 방식)
  function pmcCard() {
    if (!plan.pmc) return "";
    const P = plan.pmc(52), W = P.weeks;
    const maxV = Math.max(10, ...W.map((w) => Math.max(w.ctl, w.atl))), minT = Math.min(-30, ...W.map((w) => w.tsb)), maxT = Math.max(30, ...W.map((w) => w.tsb));
    const X = (i) => (i / (W.length - 1)) * 100, Y = (v) => 60 - (v / maxV) * 56, YT = (v) => 100 - ((v - minT) / (maxT - minT)) * 34;
    const line = (f, c, w = 1.6) => `<polyline fill="none" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke" points="${W.map((x, i) => `${X(i).toFixed(2)},${f(x).toFixed(2)}`).join(" ")}" />`;
    const ramps = W.filter((w) => w.ramp > 7);
    const races = P.races.map((r) => { const ok = r.tsb >= 5 && r.tsb <= 30; return `<div class="pr-row"><span>🏁 ${esc(r.name)} <span class="hint">${r.week + 1}주차</span></span><span>체력 CTL <b>${Math.round(r.ctl)}</b> · 컨디션 TSB <b style="color:${ok ? "#16a34a" : "#ea580c"}">${r.tsb >= 0 ? "+" : ""}${Math.round(r.tsb)}</b> ${ok ? "✅" : r.tsb < 5 ? "⚠️ 피로가 남아요" : "⚠️ 너무 쉬었어요"}</span></div>`; }).join("");
    return `<div class="card"><div class="spread"><h3 style="margin:0">📈 체력·피로·컨디션 예상</h3><span class="hint">TSS 기준</span></div>
      <svg viewBox="0 0 100 104" preserveAspectRatio="none" style="width:100%;height:180px;margin-top:8px;background:var(--panel2,#f8fafc);border-radius:10px">
        <line x1="0" x2="100" y1="${YT(0)}" y2="${YT(0)}" stroke="#94a3b8" stroke-dasharray="1 1" stroke-width=".4" vector-effect="non-scaling-stroke" />
        ${P.races.map((r) => `<line x1="${X(r.week)}" x2="${X(r.week)}" y1="0" y2="104" stroke="#ef4444" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity=".6" />`).join("")}
        ${line((w) => Y(w.atl), "#ec4899", 1.2)}${line((w) => Y(w.ctl), "#2563eb", 2.2)}${line((w) => YT(w.tsb), "#eab308", 1.6)}</svg>
      <div class="race-legend" style="margin-top:6px"><span><i style="background:#2563eb"></i>체력 CTL (42일 평균 부하)</span><span><i style="background:#ec4899"></i>피로 ATL (7일)</span><span><i style="background:#eab308"></i>컨디션 TSB = 체력 − 피로</span><span><i style="background:#ef4444"></i>대회</span></div>
      <p class="hint" style="margin:6px 0 0">체력은 천천히 오르고, 대회 전 조정기에 피로가 빠지면서 컨디션(TSB)이 플러스로 올라와요. A 대회 날 TSB +5~+25가 목표예요. 체력 상승(램프)은 주당 +5~7 이내가 안전해요.</p>
      ${races ? `<div style="margin-top:8px">${races}</div>` : ""}
      ${ramps.length ? `<div class="note" style="margin:8px 0 0">⚠️ ${ramps.map((w) => `${w.i + 1}주차`).slice(0, 4).join(", ")}에 체력이 주당 7 넘게 올라요 — 부상 위험이 있으니 컨디션을 잘 살펴보세요.</div>` : ""}</div>`;
  }
  // 💪 1년 동안의 강한 훈련(Z4·Z5) 목록 — 같은 구성이 다시 나오지 않는지 직접 확인할 수 있게
  function hardListCard(all) {
    const rows = [];
    all.forEach((w) => w.sessions.forEach((s) => {
      if (s.lvl < 4 || ["Race", "Test", "Opener"].includes(s.type)) return;
      const main = (s.steps || []).filter((t) => !/워밍업|쿨다운|스컬링|드릴|장비|쉬운 수영|^킥|^풀/.test(t)).join(" / ");
      rows.push({ w, s, main, key: `${s.name}|${(s.steps || []).filter((t) => !/워밍업|쿨다운/.test(t)).join("/")}` });
    }));
    if (!rows.length) return "";
    const uniq = new Set(rows.map((r) => r.key)).size;
    const blocks = [];
    rows.forEach((r) => { const b = Math.floor(r.w.i / 4); (blocks[b] = blocks[b] || []).push(r); });
    return `<div class="card"><div class="spread" style="flex-wrap:wrap;gap:6px"><h3 style="margin:0">💪 1년 강한 훈련 (Z4·Z5)</h3><span class="zb" style="background:${uniq === rows.length ? "#16a34a" : "#f97316"}">${rows.length}개 중 ${uniq}개 서로 다름</span></div>
      <p class="hint" style="margin:6px 0 8px">4주 블록마다 묶었어요. 쉬운 훈련(Z2)은 같아도 괜찮지만, 강한 훈련은 1년 동안 같은 구성이 다시 나오지 않게 짜요.</p>
      ${blocks.map((bl, bi) => bl ? `<details class="sg" ${bi === 0 ? "open" : ""}><summary><b>블록 ${bi + 1}</b> <span class="hint">${bi * 4 + 1}~${bi * 4 + 4}주차 · ${dlabel(all[bi * 4].start)}~ · 강한 훈련 ${bl.length}개</span></summary>
        ${bl.map((r) => `<div class="pr-row" data-goweek="${r.w.i}" style="cursor:pointer;align-items:flex-start"><span><b>${r.w.i + 1}주 ${DAY[r.s.day]}</b> ${zb(r.s.lvl, `Z${r.s.lvl}`)} ${esc(r.s.title.replace(/^.*?· /, ""))}<br><span class="hint">${esc(r.main.slice(0, 120))}</span></span></div>`).join("")}</details>` : "").join("")}
    </div>`;
  }
  function renderYearTab() {
    const ss = plan.season;
    const all = ss.weeks.map((w) => plan.week(w.i));
    const segs = [];
    all.forEach((w) => { const l = segs[segs.length - 1]; if (l && l.key === w.key) l.n++; else segs.push({ key: w.key, phase: w.phase, n: 1, start: w.start, i: w.i }); });
    const totalH = all.reduce((a, w) => a + w.total, 0) / 60;
    const maxT = Math.max(...all.map((w) => w.total), 1);
    const raceTxt = ss.virtual ? "등록한 A 대회가 없어서 24주 뒤를 시즌 목표로 잡았어요." : `A 대회 ${esc(ss.A.name)} (${ss.A.date}) — ${ss.raceIdx + 1}주차`;
    const nsf = ss.raceIdx + 3; // 이 주차부터는 대회 뒤 '다음 시즌 준비'(가벼운 기초) — 아직 다음 대회가 없어서 준비기로 채워요
    const fillerN = Math.max(0, 52 - nsf);
    return `<div class="card"><div class="spread"><b>52주 시즌 계획</b><span class="hint">총 약 ${Math.round(totalH)}시간</span></div>
        <p class="hint">${raceTxt}</p>
        ${fillerN >= 3 ? `<div class="note" style="margin:8px 0 0">🔄 ${ss.raceIdx + 1}주차 ${ss.virtual ? "목표" : "대회"} 뒤 <b>약 ${fillerN}주</b>는 '다음 시즌 준비'(가벼운 기초)로 채워 뒀어요. <b>다음 대회를 등록</b>하면 그 날짜에 맞춰 뒷부분을 새로 짜 드려요.</div>` : ""}
        <div style="display:flex;height:22px;border-radius:8px;overflow:hidden;margin:10px 0">${segs.map((s) => `<div title="${esc(s.phase.name)} ${s.n}주" style="flex:${s.n};background:${s.phase.color}"></div>`).join("")}</div>
        <div class="bars" style="height:70px;gap:1px;margin-top:6px">${all.map((w) => `<div class="b" data-goweek="${w.i}" style="cursor:pointer"><i style="height:${Math.max(4, (w.total / maxT) * 100)}%;background:${w.races.length ? "#ef4444" : w.recovery ? "#cbd5e1" : w.phase.color};border-radius:2px"></i></div>`).join("")}</div>
        <p class="hint">막대 = 주간 훈련 시간 · 빨강 = 대회 주 · 회색 = 회복 주 (막대를 누르면 그 주로 이동)</p></div>
      ${pmcCard()}
      ${hardListCard(all)}
      <div class="card"><h3>시즌 단계</h3>
        ${segs.map((s) => `<div class="pr-row" data-goweek="${s.i}" style="cursor:pointer;align-items:flex-start">
          <span><span class="zb" style="background:${s.phase.color};color:#0f172a">${esc(s.i >= nsf ? "다음 시즌 준비" : s.phase.name)}</span> <span class="hint">${s.n}주</span><br><span class="hint">${esc(s.i >= nsf ? "다음 대회를 등록하면 그 날짜에 맞춰 다시 짜 드려요" : s.phase.focus)}</span></span>
          <span class="hint" style="white-space:nowrap">${s.i + 1}주차 · ${dlabel(s.start)}~</span></div>`).join("")}</div>
      <div class="card"><h3>주별 한눈에 보기</h3><div class="yr-list">
        <div class="yr-row yr-h"><span>주</span><span>날짜</span><span>단계</span><span>시간</span></div>
        ${all.map((w) => { const note = [w.recovery ? "회복·테스트" : "", ...w.races.map((r) => `🏁 ${r.priority} ${r.name}`), w.virtualRace ? "🏁 시즌 목표(가상)" : "", (w.i >= nsf && !w.races.length) ? "다음 시즌 준비" : ""].filter(Boolean).map(esc).join(" · ");
          return `<div class="yr-row${w.races.length ? " race" : w.recovery ? " rec" : w.i >= nsf ? " rec" : ""}" data-goweek="${w.i}"><span>${w.i + 1}</span><span>${dlabel(w.start)}</span><span class="yr-ph"><i style="background:${w.phase.color}"></i>${esc(w.i >= nsf ? "다음 시즌 준비" : w.phase.name)}</span><span>${minLabel(w.total)}</span>${note ? `<small>${note}</small>` : ""}</div>`; }).join("")}
      </div></div>`;
  }

  function renderBasisTab() {
    const { ctx, gap } = plan;
    const g = ctx.goal, R = ctx.run, B = ctx.bike, S = ctx.swim, H = ctx.H;
    const ds = discsOf(profile.sport);
    const ph = E.PHIL[ctx.phil];
    let html = `<div class="card"><h3>🎯 목표: ${esc(g.name)}${g.timeText ? ` · ${esc(g.timeText)}` : ""}</h3>
        <div class="kv"><span>핵심 훈련</span><b>${esc(g.focus)}</b><span>레이스 강도</span><b>${esc(g.race)}</b>
        <span>권장 주간 시간</span><b>${g.hours[0]}~${g.hours[1]}시간 (지금 ${plan.availHours.toFixed(1)}시간)</b></div>
        ${plan.availHours < g.hours[0] ? `<div class="note">가능한 시간이 권장보다 적어요. 이 시간 안에서 핵심 훈련(질 훈련)과 롱 세션을 우선으로 짰어요. 시간을 늘릴 수 있으면 쉬운 날부터 늘리세요.</div>` : ""}
        ${gap ? `<div class="note">목표 페이스 <b>${fmt(gap.pace)}/km</b> · 필요 VDOT <b>${gap.need.toFixed(1)}</b>${gap.now ? ` · 지금 <b>${gap.now.toFixed(1)}</b>` : ""}</div>` : ""}
      </div>
      <div class="card"><h3>🧭 ${esc(ph.name)}</h3><p class="txt" style="margin:0">${esc(E.philDesc(ctx.phil))}</p></div>`;

    if (ds.includes("run")) {
      html += `<div class="card"><h3>🏃 달리기 — VDOT ${R ? `<b>${R.vdot.toFixed(1)}</b>` : ""}</h3>
        ${R ? `<p class="hint" style="margin-top:0">기준: ${esc(R.src)}</p>
          <div class="zt-wrap"><table class="zt-card zt zt-m" style="min-width:520px"><tr><th>페이스</th><th>속도</th><th>설명 · 한 주 상한</th><th>효과</th></tr>
          ${E.RUN_PACES.map(([k, n, lvl, d, eff]) => `<tr><td>${zb(lvl, k)} <b>${n}</b></td><td><b>${esc(E.runPaceText(R, k))}</b></td><td>${esc(d)}</td><td>${esc(eff)}</td></tr>`).join("")}</table></div>
          <p class="hint">예상 기록: ${Object.entries(R.pred).map(([k, v]) => `${k} ${fmt(v)}`).join(" · ")} — 4~6주마다 새 기록으로 다시 계산하세요.</p>`
          : `<p class="hint">1500m 이상 달리기 기록을 입력하면 VDOT와 E/M/T/I/R 페이스를 계산해요.</p>`}
        ${H.lthrRun ? `<h3 class="mt">❤️ 러닝 심박 (LTHR ${H.lthrRun}bpm ${H.runMeasured ? "측정" : "추정"})</h3>
          <div class="zt-wrap"><table class="zt-card zt" style="min-width:360px"><tr><th>존</th><th>심박(bpm)</th><th>% LTHR</th></tr>
          ${E.FRIEL_RUN.map((r, i) => `<tr><td><b>${r[0]}</b> ${r[1]}</td><td>${E.frielRange(E.FRIEL_RUN, H.lthrRun, i)}</td><td>${!r[2] ? `~${r[3]}%` : !r[3] ? `${r[2]}%+` : `${r[2]}–${r[3]}%`}</td></tr>`).join("")}</table></div>` : ""}
      </div>`;
    }
    if (ds.includes("bike")) {
      html += `<div class="card"><h3>🚴 자전거 — FTP ${B ? `<b>${B.ftp}W</b>${B.wkg ? ` (${B.wkg.toFixed(2)}W/kg)` : ""}` : ""}</h3>
        ${B ? `<p class="hint" style="margin-top:0">기준: ${esc(B.src)}</p><div class="zt-wrap"><table class="zt-card zt" style="min-width:460px"><tr><th>존</th><th>파워</th><th>% FTP</th><th>효과</th></tr>
          ${E.COGGAN.map(([z, n, lo, hi, lvl, eff]) => `<tr><td>${zb(lvl, z)} <b>${n}</b></td><td><b>${E.watt(B.ftp, lo, hi)}</b></td><td>${lo}${hi ? "–" + hi : "+"}%</td><td>${esc(eff)}</td></tr>`).join("")}</table></div>
          <p class="hint">스윗스팟: FTP 88~93% (${E.watt(B.ftp, 88, 93)})</p>` : `<p class="hint">FTP(또는 20분 테스트)를 입력하면 7개 파워 존을 계산해요.</p>`}
        ${H.lthrBike ? `<h3 class="mt">❤️ 사이클 심박 (LTHR ${H.lthrBike}bpm ${H.bikeMeasured ? "측정" : "추정"})</h3>
          <div class="zt-wrap"><table class="zt-card zt" style="min-width:360px"><tr><th>존</th><th>심박(bpm)</th><th>% LTHR</th></tr>
          ${E.FRIEL_BIKE.map((r, i) => `<tr><td><b>${r[0]}</b> ${r[1]}</td><td>${E.frielRange(E.FRIEL_BIKE, H.lthrBike, i)}</td><td>${!r[2] ? `~${r[3]}%` : !r[3] ? `${r[2]}%+` : `${r[2]}–${r[3]}%`}</td></tr>`).join("")}</table></div>` : ""}
      </div>`;
    }
    if (ds.includes("swim")) {
      html += `<div class="card"><h3>🏊 수영 — CSS ${S ? `<b>${fmt(S.css)}/100m</b>` : ""}</h3>
        ${S ? `<p class="hint" style="margin-top:0">기준: ${esc(S.src)}</p><div class="zt-wrap"><table class="zt-card zt zt-m" style="min-width:420px"><tr><th>구간</th><th>100m당</th><th>쓰임·효과</th></tr>
          ${E.SWIM_Z.map((z, i) => `<tr><td>${zb(z[3], z[0])}</td><td><b>${E.swimPace(S.css, i)}</b></td><td>${esc(z[4])}</td></tr>`).join("")}</table></div>`
          : `<p class="hint">CSS 테스트(400m·200m)를 입력하면 수영 페이스를 계산해요.</p>`}</div>`;
    }
    if (H.maf) html += `<div class="card"><h3>💚 MAF 심박</h3><p class="txt" style="margin:0">180 − 나이${num(profile.mafAdj) ? ` ${num(profile.mafAdj) > 0 ? "+" : "−"} ${Math.abs(num(profile.mafAdj))}` : ""} = <b>${H.maf}bpm</b> → 기초 훈련 범위 <b>${H.maf - 10}–${H.maf}bpm</b></p>
      <p class="hint">${ctx.phil === "maf" ? "MAF 방식이라 기초기에는 이 범위만 써요." : "참고용 — 쉬운 날 심박 상한으로 써도 좋아요."}</p></div>`;
    return html;
  }

  function renderPlan() {
    const p = profile, { ctx } = plan;
    const g = ctx.goal;
    const body = { week: renderWeekTab, month: renderMonthTab, quarter: renderQuarterTab, year: renderYearTab, basis: renderBasisTab }[planTab]();
    $("planBody").innerHTML = `
      <div class="wz-top plan-hd"><h2>📋 내 훈련 계획</h2><button type="button" id="planEdit">⚙️ 설정</button><button type="button" id="planClose" class="wide-x" aria-label="닫기">✕</button></div>
      ${p.detail === "quick" ? `<div class="card detail-nudge"><b>📋 지금 계획은 '빨리 끝내기'(1분)로 만든 기본 계획이에요</b>
        <p class="hint" style="margin:6px 0 10px">나이와 요일만으로 짜서 훈련량·속도가 대략적이에요. ${NUDGE}</p>
        <button type="button" class="primary" data-detail-go="1" style="width:100%">자세히 작성하기 (약 5분) ›</button></div>` : ""}
      <div class="note" style="margin:0 0 10px;font-size:12.5px">⚠️ 이 계획은 운동 참고용이며 의료 조언이 아니에요. 가슴 통증·어지러움·숨이 비정상적으로 차거나 관절이 아프면 <b>바로 멈추고</b> 쉬거나 전문가와 상의하세요. 처음 운동하거나 지병이 있으면 먼저 의사와 상의하세요.</div>
      <div class="spread" style="margin:-4px 0 10px;gap:8px"><span class="hint">설명</span>${TS.explain ? TS.explain.pickerHtml() : ""}</div>
      ${cloudOk ? "" : `<div class="note" style="margin:0 0 12px">⚠️ 프로필이 지금은 이 기기에만 저장됐어요. 로그인하고 인터넷이 연결되면 다른 기기에서도 보여요.</div>`}
      <div class="card"><div class="kv">
        <span>종목 · 목표</span><b>${SPORTS[p.sport].icon} ${esc(g.name)}${g.timeText ? ` · ${esc(g.timeText)}` : ""}</b>
        ${plan.feas ? `<span>목표 판단</span><b>VDOT ${plan.feas.now.toFixed(1)} → ${plan.feas.need.toFixed(1)} · 목표 페이스 ${fmt(plan.feas.pace)}/km · <span style="color:${plan.feas.verdict === "무리" ? "#dc2626" : plan.feas.verdict === "도전적" ? "#ea580c" : "#16a34a"}">${plan.feas.verdict}</span>${plan.feas.weeksLeft ? ` <span class="hint">(필요 약 ${plan.feas.weeksNeed}주 · 대회까지 ${plan.feas.weeksLeft}주)</span>` : ""}</b>` : ""}
        <div class="kv-act"><button type="button" class="pill" data-goaledit="1">🎯 목표 변경</button><button type="button" class="pill" data-predict="1">🔮 기록 예측</button>${plan.level ? `<button type="button" class="pill" data-lvtable="1">📊 레벨표</button>` : ""}</div>
        <span>훈련 시간</span><b>주 ${(p.days || []).length}회 · 주 최대 ${plan.availHours.toFixed(1)}시간</b>
        ${discsOf(p.sport).includes("bike") ? `<span>자전거 타는 곳</span><b><span class="mini-seg">${[["indoor", "🏠 실내"], ["outdoor", "🌳 야외"]].map(([k, l]) => `<button type="button" class="${((p.env || {}).bike || "outdoor") === k ? " on" : ""}" data-benv="${k}">${l}</button>`).join("")}</span></b>` : ""}
        ${discsOf(p.sport).includes("run") ? `<span>달리는 곳</span><b><span class="mini-seg">${[["indoor", "🏠 트레드밀"], ["outdoor", "🌳 야외"]].map(([k, l]) => `<button type="button" class="${((p.env || {}).run || "outdoor") === k ? " on" : ""}" data-renv="${k}">${l}</button>`).join("")}</span></b>` : ""}
        ${plan.level ? `<span>레벨</span><b>레벨 ${plan.level.lv}/10 · ${plan.level.name}${plan.level.comeback ? " · 🔄 복귀 중" : ""}</b>` : ""}
        ${plan.level && plan.level.lv <= 6 ? `<span>강도</span><b style="font-weight:600"><span class="chips explain-pick" style="flex-wrap:wrap">${plan.level.lv <= 3
          ? `<button type="button" class="chip${p.allowHi ? "" : " on"}" data-planhi="0">Z3까지만 (추천)</button><button type="button" class="chip${p.allowHi ? " on" : ""}" data-planhi="1">Z4·Z5도</button>`
          : `<button type="button" class="chip${p.allowHi ? "" : " on"}" data-planhi="0">천천히 (추천)</button><button type="button" class="chip${p.allowHi ? " on" : ""}" data-planhi="1">💪 강도 올리기</button>`}</span></b>` : ""}
      </div>
      <div class="eyebrow mt">계획 2가지 — 골라서 보세요</div>
      <div class="vpick">${variants.map((v, i) => { const st = vStats(v), t = vTarget(v), on = i === pickIdx(variants); return `<button type="button" data-v="${i}" class="${vSel === i ? "on" : ""}">
          <span class="vt">${i === 0 ? "A안" : "B안"}${v.rec ? " ⭐ 추천" : ""}${on ? ' <span class="v-on">✅ 적용 중</span>' : ""}</span><span class="vn">${E.PHIL[v.key].name}</span>
          <span class="v-ratio"><b>${t}</b> : <b>${100 - t}</b><small>저강도 : 고강도</small></span>
          <span class="hint" style="font-size:12px;line-height:1.5">질 훈련 주 ${st.q}회${st.dbl ? ` (더블 ${st.dbl})` : ""} · ${minLabel(st.min)}</span></button>`; }).join("")}</div>
      <p class="hint" style="margin:6px 2px 0;font-size:12px">A안·B안을 누르면 그 안으로 달력(8주)이 바로 바뀌어요.</p>
      ${ratioCtl(plan.week(weekIdx))}
      ${vCompare()}
      <div class="note">${variants[vSel].rec ? "⭐ 추천 이유: " + esc(variants[vSel].why) : esc(E.philDesc(variants[vSel].key))}</div></div>
      <div class="seg">${[["week", "주간"], ["month", "월간"], ["quarter", "3개월"], ["year", "연간"], ["basis", "강도 기준"]].map(([k, l]) => `<button type="button" data-tab="${k}" class="${planTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
      ${body}`;
    $("planClose").onclick = closePlan;
    $("planEdit").onclick = () => { closePlan(); openWizard(1); };
  }
  // ⑤⑥ 월간·분기·연간에서 주를 누르면 — 탭을 바꾸지 않고 그 자리에서 팝업으로 그 주를 보여줘요
  function openWeekPeek(wi) {
    if (!plan) return;
    const W = plan.week(wi);
    const end = addDays(W.start, 6);
    const rows = W.sessions.map((s) => {
      const c = LV_COLOR[s.lvl - 1], tm = s.minutes ? rangeTxt(s) : "";
      return `<div style="display:flex;gap:9px;align-items:center;background:var(--panel);border-radius:9px;padding:9px 11px">
        <span style="width:8px;height:8px;border-radius:99px;background:${c};flex:none"></span>
        <b style="flex:none">${DAY[s.day]}</b>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.title)}</span>
        ${zb(s.lvl, `Z${s.lvl}`)}<span class="hint" style="flex:none">${tm}</span></div>`;
    }).join("") || '<p class="hint">훈련 요일이 없어요.</p>';
    const dlg = document.createElement("dialog");
    dlg.className = "wk-peek";
    dlg.innerHTML = `<div style="display:grid;gap:9px;padding:14px">
      <div style="display:flex;align-items:center;gap:8px">
        <b style="font-size:15px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${wi + 1}주차 · ${esc(W.phase.name)}</b>
        <button type="button" class="wide-x" aria-label="닫기" data-pk="x">✕</button></div>
      <div class="hint" style="margin:-4px 0 2px">${dlabel(W.start)}–${dlabel(end)} · ${minLabel(W.total)}${W.recovery ? " · 회복 주" : ""}${W.races.length ? " · 🏁 대회" : ""}</div>
      <p class="hint" style="margin:0;line-height:1.55">${esc(W.phase.desc)} 집중: <b>${esc(W.phase.focus)}</b></p>
      ${rows}
      <button type="button" class="primary" data-pk="go" style="width:100%;margin-top:4px">주간 탭에서 자세히 보기 ›</button></div>`;
    document.body.appendChild(dlg);
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pk]");
      if (!b) { if (e.target === dlg) close(); return; } // 바깥(backdrop) 누르면 닫기
      if (b.dataset.pk === "x") return close();
      if (b.dataset.pk === "go") { close(); weekIdx = wi; planTab = "week"; weekDetail = true; renderPlan(); const ov = $("planOv"), sg = ov && ov.querySelector("#planBody .seg"); if (ov) ov.scrollTop = sg ? Math.max(0, sg.offsetTop - 8) : 0; }
    });
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc
    dlg.showModal();
    dlg.scrollLeft = 0; dlg.scrollTop = 0; // showModal이 ✕(오른쪽)에 자동 포커스하며 가로로 밀리는 것 방지
  }
  $("planBody").addEventListener("click", async (e) => {
    const el = e.target.closest("[data-planhi],[data-tab],[data-wk],[data-mo],[data-q],[data-goweek],[data-wkdetail],[data-add],[data-v],[data-ratio],[data-ratioapply],[data-goaledit],[data-syncnow],[data-benv],[data-renv],[data-lvtable],[data-setphil]");
    if (!el) return;
    const d = el.dataset;
    if (d.ratio) { ratioDraft = +d.ratio; const y = $("planOv").scrollTop; renderPlan(); $("planOv").scrollTop = y; return; }
    if (d.ratioapply) { applyRatio(el); return; }
    if (d.goaledit) { openGoal(() => openPlan(true)); return; }
    if (d.lvtable) { openLevel(); return; }
    if (d.setphil) { updateProfile({ philosophy: d.setphil, planPick: d.setphil }).then(() => { variants = makeVariants(profile); vSel = pickIdx(variants); plan = variants[vSel].plan; renderPlan(); toastP("⚖️ 폴라리제드 80/20으로 바꿨어요"); }); return; }
    if (d.benv) { setBikeEnv(d.benv).then(() => { variants = makeVariants(profile); plan = variants[Math.min(vSel, variants.length - 1)].plan; renderPlan(); }); return; }
    if (d.renv) { setBikeEnv(d.renv, "run").then(() => { variants = makeVariants(profile); plan = variants[Math.min(vSel, variants.length - 1)].plan; renderPlan(); }); return; }
    if (d.syncnow) { el.disabled = true; applyPlanToCalendar().then(async (n) => { const p = clone(profile); delete p.holdSync; await saveProfile(p); profile = p; toastP(`📅 대회에 맞춰 스케줄을 바꿨어요 (${n}개)`); TS.reload(); renderPlan(); }); return; }
    if (d.planhi !== undefined) { // 강도 올리기 / 천천히 → 계획을 다시 짜고 달력도 바꿔요 (화면 안에 그대로)
      const want = d.planhi === "1";
      if (!!profile.allowHi === want) return;
      if (want && !await TS.ask(plan.level.lv <= 3 ? "레벨 1~3에서 Z4·Z5를 넣으면 부상·과로 위험이 커요. 그래도 넣을까요?" : "설정한 비율대로 강도를 올릴까요? 피곤하거나 아픈 곳이 생기면 다시 '천천히'로 돌려 주세요.", "올리기", "취소")) return;
      const ov = $("planOv"), keepY = ov.scrollTop;
      await updateProfile({ allowHi: want });
      variants = makeVariants(profile); vSel = pickIdx(variants); plan = variants[vSel].plan;
      const n = await addToCalendar(0, savedCalWeeks() || 8, el, true, true);
      renderPlan(); ov.scrollTop = keepY;
      toastP(want ? "💪 강도를 올린 계획으로 바꿨어요" : "✅ 천천히 올리는 계획으로 바꿨어요");
      void n; return;
    }
    if (d.v !== undefined) { // A안·B안을 누르면 → 그 안으로 앞으로 8주 달력을 바로 바꿔요
      const i = +d.v, v = variants[i];
      if (!v) return;
      if (i === vSel && profile.planPick === v.key) { toastP(`✅ 지금 ${i === 0 ? "A안" : "B안"}이 적용돼 있어요`); return; }
      const name = `${i === 0 ? "A안" : "B안"} · ${E.PHIL[v.key].name} (저강도 ${vTarget(v)} : 고강도 ${100 - vTarget(v)})`;
      if (!await TS.ask(`${name}으로 바꿀까요?\n이번 주부터 8주 동안의 자동 계획이 이 안으로 바뀌어요. 이미 완료한 훈련은 그대로 둬요.`, "바꾸기", "취소")) return;
      vSel = i; plan = v.plan;
      await updateProfile({ planPick: v.key });
      variants = makeVariants(profile); vSel = pickIdx(variants); plan = variants[vSel].plan;
      const ov = $("planOv"), keepY = ov.scrollTop;
      const n = await addToCalendar(0, savedCalWeeks() || 8, el, true, true);
      renderPlan(); ov.scrollTop = keepY;
      toastP(`✅ ${i === 0 ? "A안" : "B안"}으로 바꿨어요${n ? ` · 달력 ${n}개 새로 넣음` : ""}`);
      return;
    }
    if (d.goweek !== undefined) { openWeekPeek(+d.goweek); return; } // ⑤⑥ 월간·분기에서 주를 누르면 탭 이동 대신 팝업으로
    if (d.wkdetail !== undefined) { // 주간: 간단 ↔ 자세히. '자세히 보기'를 누르면 맨 위로 튕기지 않고 스케줄(요일별 세션)이 바로 보이게 스크롤
      weekDetail = d.wkdetail === "1"; const ov = $("planOv"), y = ov.scrollTop; renderPlan();
      if (weekDetail) { const sg = ov.querySelector("#planBody .seg"); ov.scrollTop = sg ? Math.max(0, sg.offsetTop - 8) : y; } else ov.scrollTop = y;
      return;
    }
    if (d.tab) { if ((d.tab === "year" || d.tab === "quarter") && TS.plan && !TS.plan.can("yearPlan")) return; if (d.tab === "week") weekDetail = false; planTab = d.tab; } // 💎 유료 전환 시 잠금 (지금은 무료) · 주간 탭은 간단히 먼저
    else if (d.wk) weekIdx = Math.max(0, Math.min(51, weekIdx + +d.wk));
    else if (d.q) qIdx = Math.max(0, Math.min(3, qIdx + +d.q));
    else if (d.mo) monthIdx = Math.max(0, Math.min(48, monthIdx + +d.mo));
    else if (d.add) { const [i, c] = d.add.split(":").map(Number); addToCalendar(i, c, el); return; }
    const ov = $("planOv"), keepY = ov.scrollTop;
    renderPlan();
    ov.scrollTop = keepY;
  });

  $("planBody").addEventListener("input", (e) => { // 슬라이더 움직이면 숫자만 바로 바꾸기
    if (e.target.id !== "ratioRange") return;
    ratioDraft = +e.target.value;
    $("ratioVal").innerHTML = `저강도 <b>${ratioDraft}</b> : 고강도 <b>${100 - ratioDraft}</b>`;
  });
  $("planBody").addEventListener("change", (e) => {
    if (e.target.id !== "ratioRange") return;
    const y = $("planOv").scrollTop; renderPlan(); $("planOv").scrollTop = y;
  });

  function notesText(s) {
    return [
      `[자동 계획] Z${s.lvl} · ${s.tag} · RPE ${s.rpe}`,
      `포인트: ${s.point}`, "", "구성:", ...s.steps.map((x) => `- ${x}`), "",
      ...s.targets.map((x) => `목표: ${x}`), s.dist ? `목표: 권장 거리 ${s.dist}` : null, s.hiText ? `목표: 강도 거리 ${s.hiText}` : null, "",
      s.effect ? `효과: ${s.effect}` : null, ...s.envNotes,
      s.zwift ? `라이딩데이터: ${JSON.stringify({ n: s.name, segs: s.zwift.segs, ftp: s.zwift.ftp })}` : null, // 🚴 라이딩 시작(인라이드 가이드)에서 구간을 그대로 재생하려고 저장
      ...(s.alt ? ["", `대안: ${s.alt.name} — ${s.alt.why}`, "대안구성:", ...s.alt.steps.map((x) => `- ${x}`)] : []),
    ].filter((x) => x !== null).join("\n");
  }
  // 📅 달력에 넣은 기간(주 수)을 기억해요 — 설정이 바뀌어 자동으로 다시 짤 때도 그 기간만큼만 넣어요
  const calWeeksKey = () => "zone.calWeeks." + ((TS.auth && TS.auth.user && TS.auth.user.id) || "local");
  function savedCalWeeks() { try { return +localStorage.getItem(calWeeksKey()) || 0; } catch (e) { return 0; } }
  async function addToCalendar(first, count, btn, noAsk, stay) {
    clearTimeout(syncTimer); // 직접 넣는 중에는 자동 맞춤을 잠시 멈춰요
    const last = Math.min(51, first + count - 1);
    const from = iso(plan.week(first).start), to = iso(addDays(plan.week(last).start, 6)), today = iso(new Date());
    const low = from < today ? from : today; // 이 기간 + 오늘 이후 자동 계획은 모두 새로 — 고른 기간만 달력에 남아요
    btn.disabled = true;
    const { data: old, error: e1 } = await TS.mine(db.from(TS.TABLE).select("id,date,notes,completed")).gte("date", low).like("notes", "[자동 계획]%");
    if (e1) { alert(TS.explainError(e1).replace(/<[^>]+>/g, "")); btn.disabled = false; return; }
    const keepRow = (x) => x.completed || /🧑‍🏫 코치:/.test(x.notes || ""); // 완료한 훈련·코치가 고친 날은 그대로
    const del = (old || []).filter((x) => !keepRow(x) && (x.date >= today || (x.date >= from && x.date <= to)));
    if (del.length) {
      if (!noAsk && !await TS.ask(`달력에 있던 자동 계획 ${del.length}개를 지우고, 고른 기간(${count}주)만 새로 넣을게요. 완료한 훈련은 그대로 둬요.`, "넣기", "취소")) { btn.disabled = false; return; }
      await db.from(TS.TABLE).delete().in("id", del.map((x) => x.id));
    }
    try { localStorage.setItem(calWeeksKey(), String(last - first + 1)); } catch (e) { /* 무시 */ }
    const done = new Set((old || []).filter(keepRow).map((x) => x.date)), rows = [];
    for (let i = first; i <= last; i++) {
      const W = plan.week(i);
      W.sessions.filter((s) => !done.has(iso(addDays(W.start, s.day)))).forEach((s) => rows.push({
        date: iso(addDays(W.start, s.day)), title: s.title,
        start_time: ({ 새벽: "05:00", 오전: "07:00", 오후: "18:30", 야간: "21:00" })[s.slot] || null, // 시간대 순서대로 보이게
        category: s.disc === "brick" ? "브릭" : DISC[s.disc].cat,
        duration_min: s.minutes || null,
        intensity: s.lvl <= 2 ? "낮음" : s.lvl === 3 ? "보통" : "높음",
        notes: notesText(s), completed: false,
      }));
    }
    const { error } = await db.from(TS.TABLE).insert(rows);
    btn.disabled = false;
    if (error) { alert(TS.explainError(error).replace(/<[^>]+>/g, "")); return; }
    if (stay) { TS.reload && TS.reload(); return rows.length; } // A안·B안 바꾸기: 계획 화면 안에 그대로 있어요
    closePlan();
    TS.setWeek(plan.week(first).start);
    if (TS.showTab) TS.showTab("plan");
  }

  // 다른 화면(심박 존 계산기 등)에서 프로필 일부만 바꿔 저장
  async function updateProfile(patch) {
    if (!profile) return;
    const p = Object.assign(clone(profile), patch);
    await saveProfile(p);
    setProfile(p);
  }
  // 📋 '자세히 작성하기'로 이어서: 기준점 테스트(기록) 장부터, 이미 적은 건 그대로
  TS.openDetail = () => { if ($("planOv").classList.contains("show")) closePlan(); openWizard(1); };
  document.addEventListener("click", (e) => { if (e.target.closest("[data-detail-go]")) { e.preventDefault(); TS.openDetail(); } });
  // 🔄 문진표 처음부터: 처음 가입한 것처럼 빈 상태로 (완료한 기록·활동·커뮤니티 글은 그대로, 앞으로의 자동 계획만 지워요)
  TS.resetProfile = async () => {
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : "";
    if (!uid) return false;
    const { error } = await db.from(PROFILE_TABLE).upsert({ id: uid, data: { owner: uid }, updated_at: new Date().toISOString() });
    if (error) return false;
    await TS.mine(db.from(TS.TABLE).delete()).gte("date", iso(new Date())).eq("completed", false).like("notes", "[자동 계획]%");
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* 무시 */ }
    setProfile(null); TS.reload && TS.reload();
    if ($("planOv").classList.contains("show")) closePlan();
    openWizard(0);
    return true;
  };
  TS.refreshPlan = () => { if ($("planOv") && $("planOv").classList.contains("show") && plan) renderPlan(); };
  Object.assign(TS, { getProfile: () => profile, openWizard, openPlan, openGoal, isProfileCloud: () => cloudOk, discsOf, updateProfile, openRaceAdd, removeRace, setBikeEnv, openLevel });
  // 오른쪽 위 종목 버튼: 종목만 바꾸고 바로 스케줄 보기 (문진표는 '설정'에서만)
  function openSportQuick() {
    if (!profile) { openWizard(0); return; }
    let d = $("sportDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "sportDlg"; document.body.appendChild(d); }
    d.innerHTML = `<div style="padding:18px;display:grid;gap:12px">
      <div class="spread"><h2 style="margin:0">종목 바꾸기</h2><button type="button" data-sq="close" class="wide-x" aria-label="닫기">✕</button></div>
      <p class="hint" style="margin:0">종목을 누르면 홈이 바로 그 종목으로 바뀌어요. 문진표는 종목마다 따로 저장돼서, 각 종목의 <b>✏️ 문진표</b>를 누르면 그 종목 것만 고칠 수 있어요.</p>
      <div class="sport-grid">${Object.entries(SPORTS).map(([n, s]) => `<div class="sq-cell"><button type="button" class="sport-card${profile.sport === n ? " selected" : ""}" data-sq="${n}">
          <span class="ico">${s.icon}</span><span class="nm">${n}</span><span class="ds">${profile.sport === n ? "✓ 지금 종목" : hasSaved(n) ? "설정 저장됨" : "설정 전"}</span></button>
          <button type="button" class="pill" data-sqset="${n}">✏️ ${n} 문진표</button></div>`).join("")}</div>
      <p class="hint" style="margin:0;text-align:center">이름·몸무게·나이·심박은 모든 종목 공통이에요.</p></div>`;
    d.onclick = async (e) => {
      if (e.target === d) { d.close(); return; }
      const set = e.target.closest("[data-sqset]");
      if (set) { d.close(); openWizard(1, set.dataset.sqset); return; } // 그 종목 문진표를 바로 (종목 고르는 장은 건너뛰고)
      const b = e.target.closest("[data-sq]");
      if (!b) return;
      const v = b.dataset.sq;
      d.close();
      if (v === "close" || v === profile.sport) return;
      if (!hasSaved(v)) { openWizard(1, v); return; } // 처음 고르는 종목은 문진표부터
      const next = withSport(profile, v);
      next.updatedAt = new Date().toISOString();
      await saveProfile(next);
      setProfile(next);
      toastP(`${SPORTS[v].icon} ${v}(으)로 바꿨어요`);
    };
    d.showModal();
  }
  if ($("sportBtn")) $("sportBtn").onclick = openSportQuick; // 홈 상단 종목 버튼은 제거됨(없어도 안전)
  if ($("planBtn")) $("planBtn").onclick = openPlan;
  (async () => {
    const p = await loadProfile();
    if (p && p.sport && SPORTS[p.sport]) setProfile(p);
    else window.dispatchEvent(new Event("ts:profile")); // 문진표는 로그인한 뒤 (새 계정이면) 열어요 — 로그아웃 상태에서는 빈 화면
  })();
  // 로그인·로그아웃하면 그 사람의 프로필로 바꾸기
  let lastUid = null;
  window.addEventListener("ts:auth", async () => {
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : null;
    if (uid === lastUid) return;
    lastUid = uid;
    let p = await loadProfile();
    if (p && uid) {
      // 다른 계정 것인지 확인: 주인 표시가 다르거나, (예전 데이터) 문진표 이름이 계정 닉네임과 다르면 남의 프로필이에요
      const nick = TS.auth.member && TS.auth.member.nickname;
      const foreign = !!(p.owner && p.owner !== uid); void nick; // 닉네임을 바꿔도 내 계획은 지우지 않아요 (계정 주인 표시로만 확인)
      if (foreign) {
        p = null;
        // 잘못 복사된 프로필을 빈 프로필(주인 표시만)로 덮어써요 → 문진표를 처음부터
        await db.from(PROFILE_TABLE).upsert({ id: uid, data: { owner: uid }, updated_at: new Date().toISOString() });
        const today = iso(new Date()); // 그 프로필로 넣은 앞으로의 자동 계획도 지우기 (완료한 기록은 그대로)
        await TS.mine(db.from(TS.TABLE).delete()).gte("date", today).eq("completed", false).like("notes", "[자동 계획]%");
        // 이 기기에 남은 이전 사람의 일지·활동·사진도 비우고 새로 열어요
        try { ["training.profile", "training.journal", "training.activities", "training.savedPosts", "training.avatar", "training.stravaState"].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* 무시 */ }
        let again = false; try { again = sessionStorage.getItem("zone.reset." + uid) === "1"; sessionStorage.setItem("zone.reset." + uid, "1"); } catch (e) { /* 무시 */ }
        if (!again) { location.reload(); return; } // 한 번만 (계속 새로고침되지 않게)
      }
    }
    if (p && p.sport && SPORTS[p.sport]) {
      setProfile(p);
      if (uid) saveProfile(p); // 이 기기 프로필을 내 계정에도 저장 (이때 이 기기 프로필의 주인도 이 계정으로 표시돼요)
    } else if (uid) {
      setProfile(null); // 새 계정: 다른 사람 프로필 대신 빈 상태로 시작 → 문진표를 새로 써요
      setTimeout(() => openWizard(0), 300); // 처음 가입하면 문진표부터
      try { localStorage.removeItem(LS_KEY); localStorage.setItem(OWNER_KEY, uid); } catch (e) { /* 무시 */ }
    }
  });
})();
