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
  let doActiveDay = null, doPart = 1, raceCur = 0, doReveal = false; // 📅 요일별 설정: 주간 캘린더에서 지금 보고 있는 요일 + 전환 애니메이션 플래그
  // ⚡ 빠른 시작: 처음 쓰는 사람은 3장(종목 → 나이 → 요일)만 묻고 바로 계획을 보여 줘요. 나머지는 나중에 '설정'에서
  let quick = false; const QSEQ = [0, 1, 3];
  let planTab = "month", weekIdx = 0, monthIdx = 0, qIdx = 0, plan = null, openSess = null;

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
    const { data, error } = await db.from(PROFILE_TABLE).select("data,updated_at").eq("id", pid()).maybeSingle();
    if (error) { cloudOk = false; from = "error"; return local; } // 못 읽었어요 → 이 기기 값은 보여만 주고 서버에는 쓰지 않아요 (다른 휴대폰에서 바꾼 걸 덮어쓰지 않게)
    cloudOk = true;
    const at = data ? ms(data.updated_at) : 0;
    if (local && data && data.data && unsent() > at) { from = "cloud"; await saveProfile(local); return local; } // 인터넷이 끊겼을 때 고친 게 남아 있으면 그걸 올려요
    setUnsent(0); seenAt = at;
    from = data && data.data ? "cloud" : "local";
    return (data && data.data) || local;
  }
  // 📱📱 휴대폰 두 대: 서버에 있는 프로필이 진짜예요. 지금 보고 있는 게 언제 저장된 것인지(seenAt) 기억해 두고, 더 새것이 있으면 받아 와요
  let seenAt = 0, from = "";
  const ms = (t) => (t ? new Date(t).getTime() || 0 : 0);
  const UNSENT = "zone.profUnsent";
  const unsent = () => { try { return +localStorage.getItem(UNSENT) || 0; } catch (e) { return 0; } };
  const setUnsent = (v) => { try { if (v) localStorage.setItem(UNSENT, String(v)); else localStorage.removeItem(UNSENT); } catch (e) { /* 무시 */ } };
  // 다른 휴대폰에서 바꾼 게 있으면 받아서 화면에 반영 (true = 서버와 맞음, false = 인터넷이 안 됨). 문진표를 쓰는 중에는 건드리지 않아요
  async function pullProfile() {
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : "";
    if (!uid || $("wizard").classList.contains("show")) return !!uid;
    if (unsent() && profile) { await saveProfile(profile); return cloudOk; }
    const { data, error } = await db.from(PROFILE_TABLE).select("data,updated_at").eq("id", pid()).maybeSingle();
    if (error) { cloudOk = false; return false; }
    cloudOk = true;
    const at = data ? ms(data.updated_at) : 0;
    if (!data || at === seenAt) { retryCal(); return true; }
    seenAt = at;
    const p = data.data;
    if (p && p.sport && SPORTS[p.sport] && (!p.owner || p.owner === uid)) { keepLocal(p, uid); setProfile(p, true); }
    return true;
  }
  const keepLocal = (p, uid) => { try { localStorage.setItem(LS_KEY, JSON.stringify(p)); localStorage.setItem(OWNER_KEY, uid); } catch (e) { /* 무시 */ } };
  // 글자 순서와 상관없이 같은 내용이면 같은 글자로 (서버에 갔다 오면 항목 순서가 바뀌어서, 바뀐 게 없는데도 바뀐 줄 알았어요)
  const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join()}}` : JSON.stringify(v === undefined ? null : v));
  async function saveProfile(p) {
    if (p && TS.auth && TS.auth.user) p.owner = TS.auth.user.id; // 이 프로필의 주인 (계정이 바뀌면 섞이지 않게)
    try { localStorage.setItem(LS_KEY, JSON.stringify(p)); localStorage.setItem(OWNER_KEY, TS.auth && TS.auth.user ? TS.auth.user.id : ""); } catch (e) { /* 무시 */ }
    if (!(TS.auth && TS.auth.user)) return; // 로그인 전에는 서버에 저장하지 않아요
    const at = new Date();
    const { error } = await db.from(PROFILE_TABLE).upsert({ id: pid(), data: p, updated_at: at.toISOString() });
    cloudOk = !error;
    if (error) setUnsent(at.getTime()); else { setUnsent(0); seenAt = at.getTime(); }
  }
  // 📅 계획이 바뀌면 달력의 '앞으로 할' 자동 계획도 같이 바꿔요
  //  (오늘 이후 · 완료 안 한 · [자동 계획] 일정만. 완료한 날·코치로 바꾼 날·직접 넣은 일정은 그대로)
  let syncTimer = null, syncBusy = false;
  //  달력을 바꾸는 건 '설정을 바꾼 그 휴대폰'만 해요. 다른 휴대폰은 바뀐 달력을 받아 보기만 해요
  //  바꾸다가 앱이 꺼지거나 인터넷이 끊기면 표시(calDirty)가 남아서, 다음에 열 때 이어서 해요
  const dirtyKey = () => "zone.calDirty." + ((TS.auth && TS.auth.user && TS.auth.user.id) || "local");
  const setDirty = (v) => { try { if (v) localStorage.setItem(dirtyKey(), "1"); else localStorage.removeItem(dirtyKey()); } catch (e) { /* 무시 */ } };
  function scheduleSync() { setDirty(1); clearTimeout(syncTimer); syncTimer = setTimeout(() => { syncTimer = null; syncCalendar().catch(() => {}); }, 1500); }
  function retryCal() { let on = false; try { on = localStorage.getItem(dirtyKey()) === "1"; } catch (e) { /* 무시 */ } if (on && !syncTimer && !syncBusy) scheduleSync(); }
  function rowOf(s, d) {
    return { date: d, title: s.title, start_time: ({ 새벽: "05:00", 오전: "07:00", 오후: "18:30", 야간: "21:00" })[s.slot] || null,
      category: s.disc === "brick" ? "브릭" : DISC[s.disc].cat, duration_min: s.minutes || null,
      intensity: s.lvl <= 2 ? "낮음" : s.lvl === 3 ? "보통" : "높음", notes: notesText(s), completed: false };
  }
  async function syncCalendar() {
    if (profile && profile.holdSync) setDirty(0);
    if (!profile || syncBusy || profile.holdSync) return 0; // 대회를 추가하고 "나중에"를 고르면 자동으로 바꾸지 않아요
    syncBusy = true;
    try {
      // 설정이 바뀌면 → 이번 주부터 8주(대회가 있으면 대회까지) 달력·홈 일정을 새 계획 그대로 (완료한 훈련·코치가 바꾼 날은 그대로)
      const n = await applyPlanToCalendar();
      if (n) TS.toast("달력을 새 계획으로 바꿨어요");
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
        <div class="spread"><b style="font-size:17px">대회 추가</b><button type="button" class="link" data-r="x" style="font-size:20px">✕</button></div>
        <div class="fields" style="grid-template-columns:1fr 1fr"><label>대회 이름<input id="rName" value="${esc(st.name)}" placeholder="예: 춘천마라톤" /></label>
          <label>날짜<input id="rDate" type="date" min="${iso(new Date())}" value="${esc(st.date)}" /></label></div>
        ${(() => { // 종목과 대회가 안 맞으면 알려주기 (예: 수영 종목인데 마라톤 대회)
          const nm = (st.name || "").toLowerCase();
          const want = /마라톤|러닝|10k|5k|하프|풀코스/.test(nm) && !/철인|트라이|아이언/.test(nm) ? "육상" : /철인|트라이|아이언/.test(nm) ? "철인3종" : /그란폰도|자전거|사이클|라이딩/.test(nm) ? "자전거" : /수영|오픈워터/.test(nm) ? "수영" : null;
          return want && want !== profile.sport && !(want === "육상" && profile.sport === "철인3종") ? `<div class="note" style="margin:0">지금 종목은 <b>${esc(profile.sport)}</b>이에요. '${esc(st.name)}'가 ${want} 대회라면 홈 오른쪽 위 종목 버튼에서 <b>${want}</b>으로 바꾼 뒤 추가해 주세요 — 그래야 거리·훈련이 맞게 짜여요.</div>` : "";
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
        await askScheduleChange(`${st.name || "대회"} (${(goals.find((g) => g[0] === st.ev) || [0, evName])[1]}) · ${st.date.slice(5).replace("-", "/")} 를 등록했어요.`, st.pri);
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
    toastP(kind === "run" ? (v === "indoor" ? "트레드밀로 바꿨어요 — 페이스 옆에 속도(km/h), 언덕은 경사(%)로 알려 드려요" : "야외로 바꿨어요") : v === "indoor" ? "실내로 바꿨어요 — 자전거 훈련에 8분 이내 페달링 드릴이 들어가요" : "야외로 바꿨어요");
  }
  async function removeRace(idx) {
    if (!profile || !profile.races || !profile.races[idx]) return;
    const r = profile.races[idx];
    if (!await TS.ask(`${r.name || "대회"} (${r.date})를 삭제할까요?`, "삭제", "취소")) return;
    const p = clone(profile);
    p.races.splice(idx, 1);
    p.holdSync = true;
    p.bySport = p.bySport || {}; if (p.sport) p.bySport[p.sport] = pickSport(p);
    await saveProfile(p); setProfile(p);
    await askScheduleChange(`${r.name || "대회"}를 삭제했어요.`, r.priority);
  }
  async function askScheduleChange(head, pri) {
    const yes = await TS.ask(`${head}\n\n이 대회 일정에 맞춰 스케줄도 바꿀까요?\n• 대회 2주 전 조정기 · 대회 날 · 대회 후 회복이 들어가요${pri === "A" ? "\n• A 대회라 시즌 계획(기초 → 강화 → 조정기)도 이 날짜에 맞춰져요" : ""}\n• 완료한 훈련 · 코치로 바꾼 날 · 직접 넣은 일정은 그대로예요`, "네, 바꿔줘", "나중에");
    if (yes) {
      try {
        await applyPlanToCalendar();
        const p = clone(profile); delete p.holdSync; await saveProfile(p); profile = p;
        toastP("대회에 맞춰 달력을 바꿨어요");
      } catch (e) { toastP("달력을 바꾸지 못했어요. 인터넷을 확인하고 다시 해 주세요"); }
    } else toastP("대회만 저장했어요. 계획 화면에서 '지금 반영'을 누르면 언제든 스케줄에 넣을 수 있어요.");
    TS.reload();
    window.dispatchEvent(new Event("ts:profile"));
  }
  const toastP = (msg) => TS.toast(msg, 4000);
  // 오늘부터 대회(+회복)까지 (4~16주) 앞으로의 자동 계획을 새 계획으로 바꿔요
  async function applyPlanToCalendar() {
    clearTimeout(syncTimer);
    if (!(TS.auth && TS.auth.user)) return 0; // 로그인 전에는 서버 일정표를 건드리지 않아요 (권한 오류 방지)
    const P = E.buildPlan(profile); // 문진표에서 고른 훈련 방식 그대로
    const today = iso(new Date());
    const up = (profile.races || []).filter((r) => r.date >= today).map((r) => r.date).sort();
    const lastRace = up.length ? new Date(up[up.length - 1] + "T00:00:00") : null;
    // 🏷️ 문진표 종목에 맞는 일정만 남겨요 (육상이면 달리기만, 수영이면 수영만, 자전거면 자전거만, 철인3종이면 셋 + 브릭)
    const okCat = new Set(discsOf(profile.sport).map((d) => DISC[d].cat).concat(discsOf(profile.sport).length > 1 ? ["브릭"] : []));
    const SPORT_CATS = ["수영", "사이클", "러닝", "브릭"];
    const wrongSport = (s) => SPORT_CATS.includes(s.category) && !okCat.has(s.category);
    const { data: old, error: e0 } = await TS.mine(db.from(TS.TABLE).select("id,date,notes,completed,category")).like("notes", "[자동 계획]%"); // 지나간 날까지 모두 확인
    if (e0) throw e0; // 지금 달력을 모르는 채로 넣으면 훈련이 두 번씩 들어가요
    const all = old || [], w0 = P.week(0).start;
    const lastAuto = all.filter((s) => s.date >= today).reduce((a, s) => (s.date > a ? s.date : a), ""), onCal = lastAuto ? Math.ceil((new Date(lastAuto + "T00:00:00") - w0 + 864e5) / (7 * 864e5)) : 0;
    const nW = savedCalWeeks() || Math.min(52, Math.max(onCal, lastRace ? Math.min(16, Math.max(8, Math.ceil((lastRace - w0) / (7 * 864e5)) + 2)) : 8)); // 달력에 넣은 기간 그대로 (처음엔 8주, 대회가 있으면 대회까지)
    const end = iso(addDays(w0, 7 * nW - 1));
    // 종목이 바뀌었으면: 아직 안 한(완료 안 된) 예전 종목 자동 일정은 지나간 날까지 모두 지워요 (완료한 기록은 그대로)
    const stale = all.filter((s) => !s.completed && wrongSport(s));
    const future = all.filter((s) => s.date >= today && !stale.includes(s));
    const keep = new Set(future.filter((s) => s.completed || /🧑‍🏫 코치:/.test(s.notes || "")).map((s) => s.date));
    const del = stale.concat(future.filter((s) => !keep.has(s.date)));
    const rows = [];
    for (let i = 0; i < nW; i++) { const W = P.week(i); W.sessions.forEach((s) => { const dd = iso(addDays(W.start, s.day)); if (dd >= today && dd <= end && !keep.has(dd)) rows.push(rowOf(s, dd)); }); }
    // 새 훈련을 먼저 넣고, 들어간 걸 확인한 다음에 예전 걸 지워요 (중간에 인터넷이 끊겨도 달력이 비지 않게)
    if (rows.length) { const { error } = await db.from(TS.TABLE).insert(rows); if (error) throw error; }
    if (del.length) { const { error } = await db.from(TS.TABLE).delete().in("id", del.map((x) => x.id)); if (error) throw error; }
    setDirty(0);
    return rows.length;
  }
  // 훈련 엔진이 새로워지면(E.PLAN_V) 달력에 이미 넣은 앞으로의 자동 훈련도 새 글로 한 번 바꿔요
  //  (날짜와 이름, 또는 날짜와 종목·강도가 새 계획과 똑같은 것만 · 지우거나 새로 넣지 않음 · 완료한 날과 코치로 바꾼 날은 그대로)
  let fresh = false;
  async function freshNotes() {
    if (fresh || !profile || syncBusy || profile.holdSync || !(TS.auth && TS.auth.user)) return;
    const k = "zone.planV." + TS.auth.user.id;
    // ⚖️ 강도 비율 표로 바뀐 버전(7): 훈련 종류까지 달라져서, 달력에 넣은 기간만큼 한 번 새로 짜요 (계정에 표시를 남겨 다시 하지 않음 · 완료한 날과 코치로 바꾼 날은 그대로)
    //    철인3종은 버전 8도: 달리기가 하루에 몰리지 않게 요일이 달라져요
    const tri8 = +(profile.planV || 0) === 7 && sportKey(profile.sport) === "tri";
    if (+(profile.planV || 0) < 7 || tri8) {
      fresh = true;
      {
        const { data: a, error: e0 } = await TS.mine(db.from(TS.TABLE).select("id").eq("completed", false)).gte("date", iso(new Date())).like("notes", "[자동 계획]%");
        if (e0) { fresh = false; return; }
        if ((a || []).length) { await applyPlanToCalendar(); toastP(tri8 ? "달리기가 하루에 몰리지 않게 달력을 새로 짰어요" : "강도 비율이 훈련 방식에 맞게 바뀌어 달력을 새로 짰어요"); TS.reload(); }
      }
      const p = clone(profile); p.planV = E.PLAN_V; await saveProfile(p); profile = p; try { localStorage.setItem(k, E.PLAN_V); } catch (e) { /* 무시 */ }
      return;
    }
    try { if (localStorage.getItem(k) === E.PLAN_V) return; } catch (e) { return; }
    fresh = true;
    const today = iso(new Date()), { data, error } = await TS.mine(db.from(TS.TABLE).select("id,date,title,category,notes,completed")).gte("date", today).like("notes", "[자동 계획]%");
    if (error) { fresh = false; return; }
    const rows = (data || []).filter((s) => !s.completed && !/🧑‍🏫 코치:/.test(s.notes || "")), jobs = [];
    if (rows.length) {
      const P = E.buildPlan(profile), last = rows.reduce((a, s) => (s.date > a ? s.date : a), today), by = {}, near = {}, head = (s) => `${s.date}|${s.category}|${String(s.notes).split("\n")[0].replace(/ · RPE.*$/, "")}`;
      for (let i = 0; i < 20; i++) { const W = P.week(i); if (iso(W.start) > last) break; W.sessions.forEach((s) => { const r = rowOf(s, iso(addDays(W.start, s.day))); by[`${r.date}|${r.title}`] = r; if (s.name1) by[`${r.date}|${String(r.title).replace(s.name, s.name1)}`] = r; near[head(r)] = near[head(r)] ? "x" : r; }); }
      rows.forEach((s) => { const n = near[head(s)], r = by[`${s.date}|${s.title}`] || (n !== "x" && rows.filter((x) => head(x) === head(s)).length === 1 ? n : null); if (r && r.notes !== s.notes) jobs.push([s.id, { title: r.title, notes: r.notes, duration_min: r.duration_min, intensity: r.intensity }]); });
    }
    let bad = false;
    for (let i = 0; i < jobs.length; i += 8) (await Promise.all(jobs.slice(i, i + 8).map(([id, v]) => db.from(TS.TABLE).update(v).eq("id", id)))).forEach((r) => { if (r.error) bad = true; });
    if (!bad) try { localStorage.setItem(k, E.PLAN_V); } catch (e) { /* 무시 */ } else fresh = false; // 실패하면 다음에 다시
    if (jobs.length) TS.reload();
  }
  let lastSig = null;
  function setProfile(p, loaded) { // loaded = 서버에서 받아 온 것 (내가 바꾼 게 아님)
    // 예전에 "middle"처럼 내부 이름으로 저장된 대회 거리는 화면용 이름으로 바꿔서 보여줘요
    if (p && p.races && p.sport) { const G = E.GOALS[sportKey(p.sport)] || []; p.races.forEach((r) => { const g = G.find((x) => x[0] === r.event); if (g) r.event = g[1]; }); }
    if (p && p.planPick) { // 예전 A안·B안 버튼으로 다른 방식을 골라 둔 사람 → 훈련 방식 하나로 합쳐요 (문진표에서 고른 방식이 먼저)
      if (E.PHIL[p.planPick] && (!E.PHIL[p.philosophy] || p.philosophy === "polarized")) { p.philosophy = p.planPick; if (p.bySport && p.bySport[p.sport]) p.bySport[p.sport].philosophy = p.planPick; }
      delete p.planPick;
    }
    profile = p;
    if (p) { // 📅 이 휴대폰에서 설정을 바꿨을 때만 달력 계획을 다시 짜요 (앱을 다시 열거나, 다른 휴대폰에서 바꾼 걸 받아 오는 것만으로는 그대로)
      const sig = stable(Object.assign({}, p, { owner: 0, nickname: 0, holdSync: 0, updated_at: 0, planV: 0, calWeeks: 0 }));
      const k = "zone.planSig." + ((TS.auth && TS.auth.user && TS.auth.user.id) || "local");
      let prev = lastSig; try { prev = prev || localStorage.getItem(k); localStorage.setItem(k, sig); } catch (e) { /* 무시 */ }
      lastSig = sig;
      if (loaded) retryCal();
      if (!loaded && prev && prev !== sig) scheduleSync(); else setTimeout(() => { freshNotes().catch(() => { fresh = false; }); }, 3000);
    }
    TS.setSport(p ? p.sport : null);
    // #sportBtn은 상단 아이콘 버튼 → 아이콘(SVG) 그대로 둬요. (예전엔 '📋 문진표' 글자로 덮어써서 아이콘 칸 밖으로 삐져나왔음)
    window.dispatchEvent(new Event("ts:profile"));
  }

  // ---------- 설정 화면 ----------
  // 종목마다 따로 저장하는 문진표 항목 (이름·몸무게·나이·심박 같은 신체 정보는 공통)
  const SPORT_FIELDS = ["tests", "daysPerWeek", "days", "dayOpts", "weeklyHours", "sessionMin", "volume", "env", "records", "goal", "philosophy", "lowPct", "mafAdj", "races", "goalSetAt", "allowHi", "mixLow", "stroke"];
  const pickSport = (p) => { const o = {}; SPORT_FIELDS.forEach((k) => { if (p[k] !== undefined) o[k] = clone(p[k]); }); return o; };
  // 지금 종목 설정은 보관하고, 바꿀 종목의 저장된 설정을 불러와요 (없으면 지금 설정을 그대로 시작점으로)
  function withSport(p, sport) {
    const next = clone(p);
    next.bySport = next.bySport || {};
    if (p.sport) next.bySport[p.sport] = pickSport(p);
    if (next.bySport[sport]) Object.assign(next, clone(next.bySport[sport]));
    next.sport = sport;
    if (!E.GOALS[sportKey(sport)].some((g) => g[0] === (next.goal || {}).event)) next.goal = { event: "", time: "" }; // 다른 종목의 목표 기록은 가져오지 않아요
    return next;
  }
  const hasSaved = (sport) => !!(profile && (profile.sport === sport || (profile.bySport && profile.bySport[sport])));

  let only = null, onlyEnd = null, brief = false; // 앱 설정에서 고를 때: 그 질문만 (id 목록) · 닫은 뒤 할 일 · brief = 간단 문진표(몇 가지만 묻고 계획까지 새로 짜요)
  const QUICK = ["sport", "dayopts", "vol", "phil", "rec"]; // 간단하게 작성하기: 종목 → 요일·시간 → 주간 거리 → 훈련 방식 → 기록 (나머지는 지금 값 그대로)
  function openWizard(startStep = 0, sport, ids, end) {
    only = ids && profile ? ids : null; onlyEnd = only ? end || null : null; brief = only === QUICK;
    draft = Object.assign(emptyProfile(), profile ? clone(sport && sport !== profile.sport ? withSport(profile, sport) : profile) : {});
    if (!draft.nickname && TS.auth && TS.auth.member) draft.nickname = TS.auth.member.nickname; // 새 문진표: 계정 닉네임으로 시작
    if (sport && !profile) draft.sport = sport;
    draft.env = Object.assign({ swim: "indoor", bike: "outdoor", run: "outdoor" }, draft.env);
    draft.tests = draft.tests || {};
    draft.goal = draft.goal || { event: "", time: "" };
    // 🆕 '처음부터 다시 쓰기'(startStep 0, 종목 지정 없음)는 종목·요일을 아무것도 선택 안 된 빈 상태로 시작해요 (신체 정보·닉네임은 유지)
    if (startStep === 0 && !sport && !only) { draft.sport = null; draft.days = []; draft.dayOpts = {}; draft.goal = { event: "", time: "" }; draft.goalSetAt = ""; }
    // startStep>0 또는 종목을 받고 들어오면(종목 전환) 종목 질문 다음부터, 아니면 처음부터
    if (!only && (sport || startStep > 0)) { const qs = curList(), si = qs.findIndex((q) => q.id === "sport"); step = sport && si >= 0 ? Math.min(si + 1, qs.length - 1) : (si >= 0 ? si + 1 : 0); }
    else step = 0;
    $("wizard").classList.add("show");
    document.body.style.overflow = "hidden";
    $("wzClose").hidden = !profile;
    renderStep();
  }
  function closeWizard() {
    $("wizard").classList.remove("show"); document.body.style.overflow = "";
    const end = onlyEnd; only = onlyEnd = null; brief = false; if (end) end();
  }

  // ── Planfit식 한 화면 = 질문 하나 (ZONE 리디자인 시안) ──
  function qHead(title, sub) { return `<div class="qhead"><h2>${title}</h2>${sub ? `<p class="qsub">${sub}</p>` : ""}</div>`; }
  function qcard(attr, ic, title, desc, on, rec) { // ic = icons.js 이름
    return `<button type="button" class="qc${on ? " on" : ""}" ${attr}>${ic ? TS.ic(ic) : ""}<span class="qc-main"><span class="qc-t">${title}</span>${desc ? `<span class="qc-d">${desc}</span>` : ""}${rec ? say(rec) : ""}</span></button>`;
  }
  const say = (t, c) => `<span class="${c || "qc-rec"}">${TS.coachArt("face")}<span>${t}</span></span>`; // 코치 한마디 (고른 카드 안 · 화면 아래)
  function qfield(label, path, unit, ph, type) {
    const v = getPath(draft, path), isTime = type === "time";
    const attrs = isTime ? 'type="text" inputmode="decimal" data-time="1"' : `type="${type || "number"}" ${type === "text" ? "" : 'inputmode="decimal"'}`;
    return `<label class="qf"><span class="qf-l">${label}</span><span class="qf-in"><input ${attrs} data-f="${path}" value="${esc(v)}" placeholder="${esc(ph)}" />${unit ? `<span class="qf-u">${unit}</span>` : ""}</span></label>`;
  }

  function qWelcome() {
    return `<div class="wel"><h2>반가워요, ZONE 코치예요.<br>딱 맞는 계획을 위해<br>몇 가지만 물어볼게요.</h2><div class="wel-c">${TS.coachArt("full")}</div>
      <p class="wel-terms">계속하면 <b>만 14세 이상</b>이며 ZONE의 <b>이용약관</b>과 <b>개인정보처리방침</b>에 동의하는 것으로 봅니다.</p></div>`;
  }
  function qName() { // 이름 + 프로필 사진 (사진은 나 탭과 같은 사진)
    const src = TS.avatarSrc ? TS.avatarSrc() : "";
    return qHead("어떻게 불러 드릴까요?", "이름과 사진은 나중에 바꿀 수 있어요.") + `<div class="nm-q"><label class="nm-av${src ? " has" : ""}" aria-label="프로필 사진 넣기">${src ? `<img src="${esc(src)}" alt="" />` : TS.ic("cam", 1)}<input type="file" accept="image/*" id="wzAv" /></label>
      <input class="nm-in" type="text" data-f="nickname" maxlength="20" autocomplete="off" value="${esc(draft.nickname || "")}" placeholder="이름을 적어 주세요" aria-label="이름" /></div>`;
  }
  function qPurpose() {
    const opts = [["대회", "race", "목표 대회 완주·기록", "마라톤·대회를 준비해요", "대회 날짜도 이따 물어볼게요"], ["기록", "time", "기록 단축", "지금보다 더 빨라지고 싶어요", "지금 기록부터 확인해 볼게요"], ["건강", "health", "체력·건강 유지", "꾸준히 운동하는 습관을 만들어요", "오래 이어 갈 수 있게 도와드릴게요"], ["감량", "fire", "체중 감량", "운동으로 살을 빼고 건강해져요", "꾸준히 할 수 있게 도와드릴게요"], ["입문", "plant", "운동 입문", "러닝·수영을 이제 막 시작했어요", "처음부터 천천히 알려 드릴게요"]];
    return qHead("ZONE으로 무엇을 이루고 싶으세요?") + `<div class="qopts cards">${opts.map(([v, e, t, d, c]) => qcard(`data-purpose="${v}"`, e, t, d, draft.purpose === v, c)).join("")}</div>`;
  }
  const SPORT_SAY = { 수영: "영법에 맞는 드릴도 넣어 드릴게요", 자전거: "내 파워에 맞춰 짜 드릴게요", 육상: "기록에 맞는 속도를 알려 드릴게요", 철인3종: "세 종목을 골고루 섞어 드릴게요" };
  function qSport() {
    return qHead("어떤 종목을 훈련하시나요?", "종목에 맞춰 기록 칸과 훈련 계획이 만들어져요.") + `<div class="qopts cards">${Object.entries(SPORTS).map(([n, s]) => qcard(`data-sport="${n}"`, { 수영: "swim", 자전거: "bike", 육상: "run", 철인3종: "tri" }[n], n, s.desc, draft.sport === n, SPORT_SAY[n])).join("")}</div>`;
  }
  function qTermLv() {
    const m = (TS.explain && TS.explain.mode) ? TS.explain.mode() : "easy";
    return qHead("용어를 어떻게 보여 드릴까요?", "Z2·FTP·페이스 같은 운동 용어요. 나중에 바꿀 수 있어요.").replace('class="qhead"', 'class="qhead no-easy"') + `<div class="qopts no-easy">` + // 이 화면의 Z2·FTP는 보기라서 쉬운 말로 바꾸지 않아요
      qcard(`data-explain="easy"`, "easy", "쉬운 말 버전", "어려운 용어를 쉬운 말로 바꿔서 보여 줄게요", m === "easy", "천천히 쉽게 안내해 드릴게요!") +
      qcard(`data-explain="pro"`, "pro", "전문 용어 버전", "Z2·FTP 그대로, 누르면 뜻을 알려 줘요", m === "pro", "전문 용어로 바로 안내할게요!") + `</div>`;
  }

  function hrHintText() {
    const age = num(draft.age), mx = num(draft.maxHr);
    if (mx) return `측정한 최대심박 ${Math.round(mx)}bpm을 써요.`;
    if (age) return `나이로 추정한 최대심박 약 <b>${Math.round(208 - 0.7 * age)}bpm</b>, MAF 약 <b>${180 - age}</b>. 추정값이라 실제와 조금 다를 수 있어요.`;
    return "나이를 적으면 최대심박·MAF를 계산해 드려요.";
  }
  // 큰 숫자 + 아래 돌림판: 돌리거나, 숫자를 눌러 적어요. ph = 아직 안 적었을 때 돌림판이 서 있을 자리
  const NUMS = { age: { u: "세", lo: 14, hi: 90, ph: () => 30 }, height: { u: "cm", lo: 100, hi: 230, ph: () => (draft.sex === "f" ? 161 : 173) }, weight: { u: "kg", lo: 25, hi: 200, ph: () => (draft.sex === "f" ? 56 : 70) } };
  function qNum(k, more) {
    const N = NUMS[k], v = num(draft[k]) ? String(draft[k]) : "";
    setTimeout(numWheel, 0); // 화면에 붙은 뒤 돌림판을 지금 값에 맞춰요
    return `<label class="bn"><input class="bn-in${k === "age" ? " must" : ""}" type="text" inputmode="${k === "weight" ? "decimal" : "numeric"}" maxlength="5" autocomplete="off" data-f="${k}" value="${esc(v)}" placeholder="${N.ph()}" aria-label="${FNAME[k]}" /><u>${N.u}</u></label><div id="bnMore">${more ? more() : ""}</div>
      <div class="rq-w bn-w" style="--n:1"><div class="rq-col"><div class="rq-s" tabindex="0" aria-label="${FNAME[k]} 돌려서 고르기">${Array.from({ length: N.hi - N.lo + 1 }, (_, n) => `<b>${N.lo + n}</b>`).join("")}</div></div></div>`;
  }
  const bnFit = () => { const i = $("wzBody").querySelector(".bn-in"); if (i) i.style.width = Math.max(2, (i.value || i.placeholder).length) + "ch"; };
  function bnPaint() { bnFit(); const q = curList()[step]; if (q && q.more && $("bnMore")) $("bnMore").innerHTML = q.more(); if ($("wzErr")) $("wzErr").textContent = ""; }
  function numWheel() {
    const s = $("wzBody").querySelector(".bn-w .rq-s"), inp = $("wzBody").querySelector(".bn-in"); if (!s || !inp) return;
    const k = inp.dataset.f, lo = NUMS[k].lo, last = s.children.length - 1, idx = (v) => Math.min(last, Math.max(0, Math.round(v) - lo));
    let at = idx(num(inp.value) || +inp.placeholder), mine = false;
    const mark = (n) => { s.children[at].classList.remove("on"); at = n; s.children[n].classList.add("on"); };
    const save = () => { inp.value = String(lo + at); draft[k] = inp.value; inp.classList.remove("bad"); bnPaint(); };
    s.scrollTop = at * RC_H; mark(at); bnFit();
    ["pointerdown", "touchstart", "wheel", "keydown"].forEach((ev) => s.addEventListener(ev, () => { mine = true; if (document.activeElement === inp) inp.blur(); }, { passive: true }));
    s.addEventListener("scroll", () => { // 돌리는 동안 큰 숫자가 같이 바뀌어요 (저절로 맞춰 준 자리는 저장하지 않아요)
      const n = Math.min(last, Math.max(0, Math.round(s.scrollTop / RC_H))); if (n === at) return;
      mark(n); if (mine) { save(); if (TS.haptic) TS.haptic("tick"); }
    }, { passive: true });
    s.addEventListener("click", (e) => { const n = [...s.children].indexOf(e.target.closest("b")); if (n < 0) return; mine = true; if (n === at) save(); else s.scrollTo({ top: n * RC_H, behavior: "smooth" }); });
    inp.addEventListener("focus", () => inp.select());
    inp.addEventListener("input", () => { mine = false; const v = num(inp.value); if (v) { const n = idx(v); mark(n); s.scrollTop = n * RC_H; } });
  }
  function qAge() { return qHead("나이가 어떻게 되세요?", "심박·강도 구간을 계산하는 데 써요. 외부에 공개되지 않아요.") + qNum("age", ageMore); }
  const ageMore = () => `<p class="qnote bn-n" id="hrHint">${hrHintText()}</p>`;
  function qHeight() { return qHead("키가 어떻게 되세요?") + qNum("height"); }
  function qWeight() { return qHead("몸무게가 어떻게 되세요?", "자전거 파워(몸무게 대비)와 운동량을 어림할 때 써요.") + qNum("weight", bmiHtml); }
  function bmiHtml() { // 키를 적었을 때만, 지금 보이는 몸무게로 · 만 19세 이상 기준 (18.5~22.9)
    const h = num(draft.height), w = num(draft.weight) || NUMS.weight.ph(), a = num(draft.age); if (!h || !w || (a && a < 19)) return "";
    const b = Math.round(w / Math.pow(h / 100, 2) * 10) / 10, k = b < 18.5 ? 0 : b < 23 ? 1 : 2;
    return `<div class="bmi${k === 1 ? " ok" : ""}"><b>${b.toFixed(1)}</b><span><strong>${["건강한 범위보다 낮아요", "건강한 범위예요", "건강한 범위보다 높아요"][k]}</strong><small>${k === 2 ? "체질량지수(BMI) · 근육이 많아도 높게 나와요" : "체질량지수(BMI)"}</small></span></div>`;
  }
  function qSex() {
    if (!draft.sex) draft.sex = "m";
    const opts = [["m", "male", "남성"], ["f", "female", "여성"]];
    return qHead("성별이 어떻게 되세요?", "레벨 기준 기록이 성별에 따라 달라요. 외부에 공개되지 않아요.") + `<div class="qopts">${opts.map(([k, e, l]) => qcard(`data-sex="${k}"`, e, l, "", draft.sex === k)).join("")}</div>`;
  }
  function qHr() {
    return qHead("심박을 알고 계신가요?", "모르면 건너뛰어도 돼요. 나이로 어림할게요.") +
      `<div class="qform">${qfield("최대심박", "maxHr", "bpm", "예: 192")}${qfield("안정시 심박", "restHr", "bpm", "예: 52")}</div><p class="qnote" id="hrHint">${hrHintText()}</p>`;
  }

  function testPreview(sep) {
    const out = [], ds = discsOf(draft.sport); // 고른 종목의 기준점만 (수영이면 수영만, 철인3종은 세 종목)
    const b = E.bikeInfo(draft), s = E.swimInfo(draft), RF = (draft.tests || {}).recFirst || {}; // RF: 정확한 기록을 적은 종목
    if (ds.includes("swim") && s && RF.swim) out.push(`${TS.ui.em("swim")}<b>${fmt(s.css)}/100m</b>`);
    else if (ds.includes("swim") && s && (s.tested || / 수준 /.test(s.src))) out.push(s.tested ? `${TS.ui.em("swim")}CSS <b>${fmt(s.css)}/100m</b>` : `${TS.ui.em("swim")}<b>${esc(s.src)}</b>`);
    if (ds.includes("bike") && b && RF.bike) out.push(`${TS.ui.em("bike")}<b>${b.ftp}W</b>`);
    else if (ds.includes("bike") && b) out.push(/ 수준 /.test(b.src) ? `${TS.ui.em("bike")}<b>${esc(b.src)}</b>` : `${TS.ui.em("bike")}FTP <b>${b.ftp}W</b>${b.wkg ? ` (${b.wkg.toFixed(2)}W/kg)` : ""}`);
    if (ds.includes("bike") && num((draft.tests || {}).lthrBike)) out.push(`${TS.ui.em("bike")}사이클 LTHR <b>${draft.tests.lthrBike}bpm</b>`);
    const r = ds.includes("run") ? E.runInfo(draft) : null;
    if (r && RF.run) out.push(`${TS.ui.em("run")}<b>${fmt(r.T)}/km</b>`);
    else if (r && /테스트/.test(r.src)) out.push(`${TS.ui.em("run")}VDOT <b>${r.vdot.toFixed(1)}</b> (T ${fmt(r.T)}/km)`);
    else if (r && / 수준 /.test(r.src)) out.push(`${TS.ui.em("run")}<b>${esc(r.src)}</b>`);
    if (ds.includes("run") && num((draft.tests || {}).lthrRun)) out.push(`${TS.ui.em("run")}러닝 LTHR <b>${draft.tests.lthrRun}bpm</b>`);
    return out.length ? out.join(sep || " · ") : "아직 입력한 테스트가 없어요. 비워두면 기록·나이로 추정하고, 계획 첫 주에 테스트를 넣어 드려요.";
  }
  // 🏊🚴🏃 지금 수준 고르기 — 종목마다 한 화면, 질문 하나 + 버튼만 (철인3종은 수영 → 자전거 → 달리기)
  function qLevel(disc) {
    const t = draft.tests || {}, fem = draft.sex === "f";
    const [title, attr, sel, rows] = {
      swim: () => ["수영 100m 기록을 골라 주세요", "data-swimlv", t.swimLevel, E.SWIM_LV.map((l) => [l.k, l.name, fem ? l.ft : l.mt, "/100m"])],
      bike: () => ["자전거 FTP를 골라 주세요", "data-ftplv", t.ftpLevel, BIKE_LV.map((l) => { const w = fem ? l.f : l.m, kg = fem ? l.fkg : l.mkg, plus = l.plus ? "+" : ""; return [l.k, l.name, `${w[0]}~${w[1]}${plus}W`, `${kg[0].toFixed(1)}~${kg[1].toFixed(1)}${plus} W/kg`]; })],
      run: () => ["달리기 30분 평균 페이스를 골라 주세요", "data-runlv", t.runLevel, E.RUN_LV.map((l) => [l.k, l.name, fem ? l.ft : l.mt, "/km"])],
    }[disc]();
    return qHead(title) + `<div class="qopts ftplv big">${rows.map(([k, name, big, small]) => `<button type="button" class="ftplv-b${sel === k ? " on" : ""}" ${attr}="${k}"><b>${name}</b><span class="ftplv-w">${big}</span><span class="ftplv-kg">${small}</span></button>`).join("")}</div>`;
  }

  const dayMin = (d) => num(((draft.dayOpts || {})[d] || {}).min) || num(draft.sessionMin) || 60;
  const isTwice = (o) => !!(o.twice || o.slot === "both"); // 하루 2번 (옛 'both' 호환)
  const dayTotal = (d) => { const o = (draft.dayOpts || {})[d] || {}; return dayMin(d) + (isTwice(o) ? num(o.min2) || 45 : 0); };
  // 🏅 철인3종: 그날 하는 방식 — 한 종목(one) · 두 종목 이어서(link) · 두 번 나눠서(two)
  //  이어서: 자전거·달리기끼리는 disc="brick"(훈련 하나), 수영으로 시작하면 twice + link(훈련 둘, 같은 시간대). 시간은 따로 안 바꾸면 5:5(사용자 결정)
  const howOf = (o) => (isTwice(o) ? (o.link ? "link" : "two") : o.disc === "brick" ? "link" : "one");
  const half = (T) => { const b = Math.floor(T / 10) * 5; return [T - b, b]; };
  function legsOf(d) { // 이어서 하는 날: 순서 · 종목마다 몇 분 · 합계
    const o = (draft.dayOpts || {})[d] || {}, brick = !isTwice(o);
    const order = brick ? (o.brickOrder === "run_bike" ? "run_bike" : "bike_run") : `${o.disc}_${o.disc2}`, xs = order.split("_");
    const man = brick && o.brickSplit === "manual" && num(o.brickBike) && num(o.brickRun), m = brick ? (man ? { bike: num(o.brickBike), run: num(o.brickRun) } : null) : null;
    const mins = brick ? (m ? xs.map((x) => m[x]) : (xs[0] === "bike" ? half(dayMin(d)) : half(dayMin(d)).reverse())) : [dayMin(d), num(o.min2) || 45], T = mins[0] + mins[1];
    return { order, xs, mins, T, even: Math.abs(mins[0] - mins[1]) <= 5 };
  }
  function setLegs(d, order, mins, own) { // 순서·분을 한 번에 저장
    const o = Object.assign({}, draft.dayOpts[d]), xs = order.split("_"), swim = xs[0] === "swim";
    ["brickBike", "brickRun"].forEach((k) => delete o[k]);
    if (swim) Object.assign(o, { twice: true, link: 1, disc: "swim", disc2: xs[1], min: String(mins[0]), min2: String(mins[1]), slot2: o.slot || "" });
    else Object.assign(o, { twice: false, link: 0, disc: "brick", disc2: "auto", brickOrder: order, brickSplit: own ? "manual" : "auto", min: String(mins[0] + mins[1]) }, own ? { ["brick" + (xs[0] === "bike" ? "Bike" : "Run")]: String(mins[0]), ["brick" + (xs[1] === "bike" ? "Bike" : "Run")]: String(mins[1]) } : {});
    draft.dayOpts[d] = o;
  }
  function setHow(d, how) {
    draft.dayOpts = draft.dayOpts || {};
    const o = Object.assign({}, draft.dayOpts[d]), was = howOf(o), T = was === "link" ? legsOf(d).T : dayMin(d); if (was === how) return;
    if (was !== "one") { o.twice = false; o.link = 0; if (was === "two") o.slot = ""; o.disc = o.disc2 = "auto"; }
    o.min = String(T); draft.dayOpts[d] = o; doPart = 1;
    if (how === "link") return setLegs(d, "bike_run", half(T));
    if (how === "two") Object.assign(o, { twice: true, link: 0, min2: "45", slot: "am", slot2: "pm", disc2: "auto" });
    if (T === (num(draft.sessionMin) || 60)) delete o.min;
  }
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
    const mOpt = (L, v) => [...new Set([...L, v])].sort((a, b) => a - b); // 목록에 없는 시간도 보이게
    const TIMES = [["", "상관없음"], ["dawn", "새벽"], ["am", "오전"], ["pm", "오후"], ["night", "야간"]];
    const LEG_MIN = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90];
    const PREF_ICON = { hard: TS.ic("fire", 1), easy: TS.ic("plant", 1) };
    // 📅 주간 캘린더: 쉬는 날을 누르면 운동일로 추가, 운동일을 누르면 그 날 설정으로 전환.
    if (doActiveDay == null || !draft.days.includes(doActiveDay)) doActiveDay = draft.days[0];
    const act = doActiveDay;
    const strip = `<div class="do-cal">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const on = draft.days.includes(i), active = i === act, oo = o(i), twice = isTwice(oo), lk = on && tri && howOf(oo) === "link";
      const badge = lk ? `<span class="do-cal-l">${legsOf(i).xs.map((x) => TS.ui.em(x)).join("")}</span>` : on ? (twice ? "2회" : (PREF_ICON[oo.pref] || "") + Math.round(dayMin(i)) + "분") : "＋";
      return `<button type="button" class="do-cal-c${on ? " tr" : " rest"}${active ? " on" : ""}" data-doday="${i}" aria-pressed="${on}"><span class="do-cal-dow">${DAY[i]}</span><span class="do-cal-b">${badge}</span></button>`;
    }).join("")}</div>`;
    // 활성 요일 상세 (전환 때만 살짝 슬라이드-인) — 고른 날이 없으면 숨겨요
    const f = (label, html) => `<label class="do-f"><span>${label}</span>${html}</label>`;
    const rev = doReveal ? " do-reveal" : ""; doReveal = false;
    const canRemove = draft.days.length > 1; // 최소 하루는 남겨요
    const detail = !draft.days.length ? "" : (() => {
      const d = act, twice = isTwice(o(d)); if (!twice) doPart = 1;
      const part = (n, l) => `<button type="button" class="${doPart === n ? "on" : ""}" data-dopart="${n}">${l}</button>`;
      const first = f("시간대", sel(d, "slot", TIMES, o(d).slot || "")) +
        f("운동 시간", sel(d, "min", SESSION_MIN.map((m) => [m, minLabel(m)]), dayMin(d))) +
        f("강도", sel(d, "pref", [["auto", "자동"], ["hard", "강하게"], ["easy", "가볍게"]], o(d).pref || "auto")) +
        (tri ? f("종목", sel(d, "disc", [["auto", "자동"], ["swim", "수영"], ["bike", "자전거"], ["run", "달리기"]], o(d).disc || "auto")) : "");
      const how = tri ? howOf(o(d)) : "";
      const hb = (k, ic, l) => `<button type="button" class="${how === k ? "on" : ""}" data-dohow="${d}:${k}" aria-pressed="${how === k}"><span>${ic}</span>${l}</button>`;
      const howRow = tri ? `<div class="do-how">${hb("one", TS.ui.em("run"), "한 종목")}${hb("link", `${TS.ui.em("bike")}${TS.ICO.chev}${TS.ui.em("run")}`, "두 종목 이어서")}${hb("two", TS.ICO.sun + TS.ICO.moon, "두 번 나눠서")}</div>` : "";
      const linkF = how !== "link" ? "" : (() => {
        const g = legsOf(d), leg = (i) => f(`${DISC[g.xs[i]].name}${g.even ? " (5:5)" : ""}`, sel(d, "leg" + i, mOpt(LEG_MIN, g.mins[i]).map((m) => [m, m + "분"]), g.mins[i]));
        return f("시간대", sel(d, "slot", TIMES, o(d).slot || "")) + f("운동 시간 (합계)", sel(d, "legT", mOpt(SESSION_MIN, g.T).map((m) => [m, minLabel(m)]), g.T)) +
          f("순서", sel(d, "legO", [["bike_run", "자전거→달리기"], ["run_bike", "달리기→자전거"], ["swim_bike", "수영→자전거"], ["swim_run", "수영→달리기"]], g.order)) +
          f("강도", sel(d, "pref", [["auto", "자동"], ["hard", "강하게"], ["easy", "가볍게"]], o(d).pref || "auto")) + leg(0) + leg(1);
      })();
      const second = f("시간대", sel(d, "slot2", TIMES, o(d).slot2 || "")) +
        f("운동 시간", sel(d, "min2", SESSION_MIN.map((m) => [m, minLabel(m)]), num(o(d).min2) || 45)) +
        (tri ? f("종목", sel(d, "disc2", [["auto", "자동"], ["swim", "수영"], ["bike", "자전거"], ["run", "달리기"]], o(d).disc2 || "auto")) : "");
      return `<div class="do-card${rev}"><div class="do-head"><b class="do-day">${DAY[d]}요일</b>${canRemove ? `<button type="button" class="do-rest-b" data-dorest="${d}">쉬는 날로</button>` : ""}</div>
        ${howRow}${twice && how !== "link" ? `<div class="do-parts">${part(1, "첫 번째 운동")}${part(2, "두 번째 운동")}</div>` : ""}
        <div class="do-grid">${linkF || (doPart === 2 ? second : first)}</div>${tri ? "" : `
        <button type="button" class="do-twice-b${twice ? " on" : ""}" data-dotwice="${d}">${twice ? "✓ 하루 2번 운동해요 (누르면 꺼져요)" : "＋ 이 날 하루 2번 운동"}</button>`}</div>`;
    })();
    return `${strip}${detail}${say(draft.days.length
      ? `주 <b>${draft.days.length}회</b> · 합계 <b>${minLabel(draft.days.reduce((a, d) => a + dayTotal(d), 0))}</b>. ${tri && draft.days.every((d) => howOf(o(d)) === "one") ? "하루에 두 종목 하는 날도 골라 주세요." : "힘든 날과 쉬운 날은 제가 섞어 드릴게요."}`
      : "아직 고른 날이 없어요. 위에서 운동할 날을 눌러 주세요.", "do-sum")}`;
  }
  function qDayOpts() {
    return qHead("언제 · 얼마나 운동하세요?", discsOf(draft.sport).length > 1 ? "요일을 누르고, 그날 어떻게 하는지 골라 주세요." : "운동할 요일을 누르세요. 한 번 더 누르면 꺼져요.") + dayOptsCard();
  }
  function qStroke() {
    const opts = [["free", "자유형"], ["back", "배영"], ["breast", "평영"], ["fly", "접영"], ["im", "개인혼영(IM)"]];
    return qHead("주 종목(영법)은 무엇인가요?", "고른 영법에 맞는 드릴 6가지를 매번 넣어 드려요.") + `<div class="qopts">${opts.map(([v, l]) => qcard(`data-stroke="${v}"`, v, l, "", (draft.stroke || "free") === v)).join("")}</div>`;
  }

  function qVol() {
    const ds = discsOf(draft.sport);
    return qHead("요즘 주간 거리는 얼마나 되나요?", "지금 일주일에 실제로 하는 양이에요. 모르면 비워두세요.") +
      `<div class="qform rows">${ds.map((d) => qfield(`${TS.ui.em(d)}${DISC[d].name}`, `volume.${d}`, DISC[d].unit, DISC[d].ph)).join("")}</div>` +
      `<div id="lvPreview">${levelLine(E.levelOf(draft))}</div>`;
  }
  // ⏱ 더 정확한 기록 — 고른 종목만 물어요 (수영이면 수영만, 철인3종은 위에서 종목을 바꿔 가며). 숫자는 돌리거나 타자로.
  //  draft.records에 저장하고 tests.recFirst[종목]을 켜면 엔진이 '고른 수준'보다 이 기록을 먼저 써요
  const RC = {
    swim: { cat: "swim", u: ["분", "초"], out: "빠른 훈련 페이스", ks: [["swim.자유형.100", "100m"], ["swim.자유형.200", "200m"], ["swim.자유형.400", "400m", 1], ["swim.자유형.1500", "1500m"]] },
    bike: { cat: "bike", w: 1, u: ["", "", "W"], out: "편한 훈련 파워", ks: [["bike.ftp", "FTP", 1], ["bike.ftp20", "20분 최대 파워"]] },
    run: { cat: "run", u: ["시간", "분", "초"], out: "빠른 훈련 페이스", ks: [["run.5km", "5km"], ["run.10km", "10km", 1], ["run.하프마라톤", "하프"], ["run.마라톤", "마라톤"]] },
  };
  const RC_TEST = { "swim.자유형.400": "css400", "swim.자유형.200": "css200", "swim.자유형.1500": "swim1500", "bike.ftp": "ftp", "bike.ftp20": "ftp20", "run.5km": "run5k", "run.10km": "run10k" };
  let rcD = "", rcK = {}, rcType = false, rcBad = "";
  const rcKey = () => rcK[rcD] || (rcK[rcD] = (RC[rcD].ks.find(([k]) => rec(draft, k)) || RC[rcD].ks.find((x) => x[2]))[0]); // 적어 둔 거리부터, 없으면 가장 많이 쓰는 거리
  const rcHas = (d) => RC[d].ks.some(([k]) => rec(draft, k));
  const rcSec = (k) => (RC[rcD].w ? num(rec(draft, k)) : E.parseTime(rec(draft, k)));
  function rcGuess(k) { // 아직 안 적었을 때 돌림판이 서 있을 자리: 고른 수준으로 어림한 값
    const r = (v, n) => Math.round(v / n) * n;
    if (rcD === "bike") { const b = E.bikeInfo(draft), f = b ? b.ftp : 150; return r(k === "bike.ftp20" ? f / 0.95 : f, 5); }
    if (rcD === "run") { const R = E.runInfo(draft) || E.runFrom(35), D = { "run.5km": 5000, "run.10km": 10000, "run.하프마라톤": 21097, "run.마라톤": 42195 }[k]; return r(E.predict(R.vdot, D), D > 15000 ? 60 : 10); }
    const s = E.swimInfo(draft), c = s ? s.css : 135; return r({ 100: c / 1.12, 200: (c / 1.07) * 2, 400: (c / 1.03) * 4, 1500: c * 15 }[k.split(".")[2]], 5);
  }
  const rcParts = (v) => (RC[rcD].w ? [Math.floor(v / 100), Math.floor(v / 10) % 10, v % 10] : RC[rcD].u.length === 3 ? [Math.floor(v / 3600), Math.floor(v / 60) % 60, Math.floor(v) % 60] : [Math.floor(v / 60), Math.floor(v) % 60]);
  const rcJoin = (a) => (RC[rcD].w ? a[0] * 100 + a[1] * 10 + a[2] : a.reduce((x, y) => x * 60 + y, 0));
  function rcCheck(k) { // 말이 안 되는 기록이면 알려 줘요 (빈 칸은 괜찮아요)
    const raw = String(rec(draft, k) || "").trim(); if (!raw) return "";
    const w = RC[rcD].w, R = w ? E.RANGE[k] : E.T_RANGE[k], v = w ? num(raw) : E.parseTime(raw);
    return v && v >= R[0] && v <= R[1] ? "" : w ? `${R[0]}~${R[1]}W 사이로 맞춰 주세요` : `${fmt(R[0])}~${fmt(R[1])} 사이로 맞춰 주세요`;
  }
  function rcSave(k, v) { // v: 화면에 보이는 글자 ("48:00" · "220" · "")
    draft.records = draft.records || {}; draft.tests = draft.tests || {};
    draft.records[k] = Object.assign({}, draft.records[k], { pr: v });
    if (RC_TEST[k]) draft.tests[RC_TEST[k]] = ""; // 예전에 적은 테스트 값보다 지금 적은 기록이 먼저
    draft.tests.recFirst = Object.assign({}, draft.tests.recFirst, { [rcD]: rcHas(rcD) });
  }
  function rcOut() { // 아래 결과 칸: 이 기록이면 어떤 페이스로 훈련하는지
    const k = rcKey(), c = RC[rcD]; rcBad = rcCheck(k);
    if (!rec(draft, k)) return `<span class="rq-no">${rcType ? "숫자만 치면 돼요" : "숫자를 돌려 맞춰 주세요"}</span>`;
    if (rcBad) return `<span class="rq-no bad">${rcBad}</span>`;
    const R = rcD === "run" && E.runInfo(draft), S = rcD === "swim" && E.swimInfo(draft), B = rcD === "bike" && E.bikeInfo(draft);
    const v = R ? `${fmt(R.T)} /km` : S ? `${fmt(S.css)} /100m` : B ? `${Math.round(B.ftp * 0.56)}~${Math.round(B.ftp * 0.75)}W` : "";
    return `<span class="rq-rs"><small>${v ? c.out : "적었어요"}</small><b>${v || esc(rec(draft, k))}</b></span><button type="button" class="rq-del2" data-rcdel="1" aria-label="이 기록 지우기">${RC_I.x}</button>`;
  }
  const rcSvg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const RC_I = { x: rcSvg('<path d="M7 7l10 10M17 7L7 17"/>', 2.4), ck: rcSvg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3), key: rcSvg('<rect x="2.5" y="6" width="19" height="12.5" rx="2.5"/><path d="M6.500 10h.01M10.200 10h.01M13.800 10h.01M17.500 10h.01M8 14.500h8"/>', 1.9), roll: rcSvg('<path d="M8 8.500l4-4 4 4M8 15.500l4 4 4-4M5 12h14"/>', 1.9) };
  function rcBox() {
    const ds = discsOf(draft.sport), k = rcKey(), c = RC[rcD];
    const tabs = ds.length > 1 ? `<div class="rq-t" role="tablist">${ds.map((d) => `<button type="button" role="tab" aria-selected="${d === rcD}" class="${d === rcD ? "on" : ""}" data-rcd="${d}">${TS.ui.em(d)}${DISC[d].name}${rcHas(d) ? `<i>${RC_I.ck}</i>` : ""}</button>`).join("")}</div>` : "";
    const chips = `<div class="rq-c" style="--n:${c.ks.length}">${c.ks.map(([x, l]) => `<button type="button" class="${x === k ? "on" : ""}${rec(draft, x) ? " has" : ""}" data-rck="${x}">${l}</button>`).join("")}</div>`;
    const max = c.w ? [6, 9, 9] : c.u.length === 3 ? [8, 59, 59] : [89, 59];
    const wheel = () => `<div class="rq-w${c.w ? " w" : ""}" style="--n:${c.u.length}">${max.map((m, i) => `<div class="rq-col"><div class="rq-s" data-rcs="${i}" tabindex="0" aria-label="${c.w ? ["백", "십", "일"][i] + "의 자리" : c.u[i]}">${Array.from({ length: m + 1 }, (_, n) => `<b>${c.w || (i === 0) ? n : String(n).padStart(2, "0")}</b>`).join("")}</div>${c.u[i] ? `<u>${c.u[i]}</u>` : ""}</div>`).join("")}</div>`;
    const typ = () => `<label class="rq-ty"><input id="rcIn" type="text" inputmode="${c.w ? "numeric" : "decimal"}" ${c.w ? "" : 'data-time="1"'} autocomplete="off" value="${esc(rec(draft, k))}" placeholder="${c.w ? rcGuess(k) : fmt(rcGuess(k))}" aria-label="${DISC[rcD].name} 기록" />${c.w ? "<u>W</u>" : ""}</label>`;
    return tabs + chips + (rcType ? typ() : wheel()) + `<div class="rq-o"><div class="rq-ot" id="rcOut">${rcOut()}</div><button type="button" class="rq-m" data-rcm="1">${rcType ? RC_I.roll + "<span>돌려서</span>" : RC_I.key + "<span>타자로</span>"}</button></div>`;
  }
  function qRecords() {
    const ds = discsOf(draft.sport), bike = ds.includes("bike");
    if (!ds.includes(rcD)) rcD = ds[0];
    rcType = false; draft.tests = draft.tests || {}; draft.tests.recFirst = Object.fromEntries(ds.map((d) => [d, rcHas(d)])); // 이 화면에 보이는 기록대로 계획에 써요
    setTimeout(rcWheel, 0); // 화면에 붙은 뒤 돌림판을 지금 값에 맞춰요
    const sub = "아는 것만 적어 주세요. 스케줄이 더 정확해져요.";
    return `<div class="rcq${rcType ? " ty" : ""}">` + qHead("혹시 더 정확한 기록을 아시나요?", sub) + `<div id="rcBox">${rcBox()}</div>${bike ? say("자전거는 거리 대신 <b>시간</b>으로 짜 드려요. <b>30~90분</b>, 파워존 기준이에요.", "do-sum rq-n") : ""}</div>`;
  }
  // 돌림판 한 칸(--rh)은 늘 44px → 몇 번째 숫자인지 = 스크롤한 높이 ÷ 44
  const RC_H = 44;
  function rcWheel() {
    const cols = [...$("wzBody").querySelectorAll(".rq-s")]; if (!cols.length) return;
    const k = rcKey(), a = rcParts(rcSec(k) || rcGuess(k));
    cols.forEach((s, i) => {
      let at = Math.min(a[i], s.children.length - 1), mine = false, t = 0;
      const mark = (n) => { s.children[at].classList.remove("on"); at = n; s.children[n].classList.add("on"); };
      s.scrollTop = at * RC_H; mark(at);
      ["pointerdown", "touchstart", "wheel", "keydown"].forEach((ev) => s.addEventListener(ev, () => { mine = true; }, { passive: true }));
      const done = () => { // 손을 떼고 멈추면 저장 (저절로 맞춰 준 자리는 저장하지 않아요)
        if (!mine || !s.isConnected || k !== rcKey()) return;
        const v = rcJoin(cols.map((c) => Math.min(c.children.length - 1, Math.max(0, Math.round(c.scrollTop / RC_H)))));
        rcSave(k, v ? (RC[rcD].w ? String(v) : fmt(v)) : ""); rcPaint();
      };
      s.addEventListener("scroll", () => {
        const n = Math.min(s.children.length - 1, Math.max(0, Math.round(s.scrollTop / RC_H)));
        if (n !== at) { mark(n); if (mine && TS.haptic) TS.haptic("tick"); }
        clearTimeout(t); t = setTimeout(done, 110);
      }, { passive: true });
      s.addEventListener("click", (e) => { // 위아래 숫자를 누르면 그 숫자로, 가운데 숫자를 누르면 타자로
        const n = [...s.children].indexOf(e.target.closest("b")); if (n < 0) return;
        if (n === at) { e.stopPropagation(); rcMode(true); } else s.scrollTo({ top: n * RC_H, behavior: "smooth" });
      });
    });
  }
  function rcPaint() { // 숫자가 바뀔 때: 돌림판은 그대로 두고 결과 칸·표시만 새로
    const o = $("rcOut"); if (!o) return;
    o.innerHTML = rcOut();
    const k = rcKey();
    $("wzBody").querySelectorAll("[data-rck]").forEach((b) => b.classList.toggle("has", !!rec(draft, b.dataset.rck)));
    $("wzBody").querySelectorAll("[data-rcd]").forEach((b) => { const i = b.querySelector("i"), h = rcHas(b.dataset.rcd); if (h && !i) b.insertAdjacentHTML("beforeend", `<i>${RC_I.ck}</i>`); else if (!h && i) i.remove(); });
    if ($("wzErr")) $("wzErr").textContent = "";
    return k;
  }
  function rcDraw() { $("rcBox").innerHTML = rcBox(); $("wzBody").querySelector(".rcq").classList.toggle("ty", rcType); if (rcType) { const i = $("rcIn"); i.focus(); i.select(); } else rcWheel(); }
  function rcMode(on) { rcType = on; rcDraw(); if (!on) fitStep(); }
  // 누른 게 기록 화면 버튼이면 처리하고 true
  function rcClick(d) {
    if (d.rcd) { rcD = d.rcd; rcDraw(); return true; }
    if (d.rck) { rcK[rcD] = d.rck; rcDraw(); return true; }
    if (d.rcm) { rcMode(!rcType); return true; }
    if (d.rcdel) { rcSave(rcKey(), ""); rcDraw(); return true; }
    return false;
  }
  // '다음'을 누를 때: 모든 종목의 적은 기록이 말이 되는지 보고, 보이는 대로 계획에 쓰게 해요
  function rcValid() {
    const ds = discsOf(draft.sport), cur = rcD;
    for (const d of ds) for (const [k, l] of RC[d].ks) { rcD = d; const m = rcCheck(k); if (m) { rcK[d] = k; rcDraw(); return `${DISC[d].name} ${l} 기록을 ${m}.`; } }
    rcD = cur;
    return "";
  }
  function qComeback() {
    const IC = { "": "b5", w2: "b4", m1: "b3", m3: "b2", m6: "b1" }; // 배터리: 오래 쉴수록 비어요
    return qHead("규칙적으로 운동한&nbsp;지 얼마나 됐나요?", "쉬다가 다시 시작하면 처음 몇 주는 양을 줄여 몸을 깨워요.") +
      `<div class="qopts">${CB_OPTS.map(([k, l]) => qcard(`data-cb="${k}"`, IC[k], l, "", (draft.comeback || "") === k, k ? "처음 몇 주는 가볍게 시작할게요" : "좋아요, 그대로 이어 가요")).join("")}</div>`;
  }

  const swimRows = (st, ds) => ds.map((d) => [`swim.${st}.${d}`, `${d}m`, E.SWIM_PH[d]]);
  const runRows = (list) => E.RUN_EVENTS.filter((e) => !list || list.includes(e[0])).map(([l, , ph]) => [`run.${l}`, l, ph]);
  const bikeRows = () => [["bike.ftp", "FTP (W)", "250"], ["bike.wkg", "FTP (W/kg)", "5.0"], ["bike.tt40", "40km 기록", "1:00:00"]];
  function qPhil() {
    const IC = { polarized: "target", norwegian: "gauge", maf: "health" }, SHORT = { polarized: "레벨과 목표 거리에 맞춰 비율을 정해요", norwegian: "적당히 힘든 훈련을 자주 해요", maf: "심박 상한을 지키며 천천히 해요" };
    const NM = { polarized: ["목표 맞춤", "폴라라이즈드 훈련"], norwegian: ["조금 더 힘줘서 자주", "노르웨이식 훈련"], maf: ["저심박", "MAF 훈련"] }; // 쉬운 이름 + 괄호 안에 원래 이름 (쉬운 말로 안 바뀌게 no-easy)
    const bar = (k) => { try { const z = TS.mix && window.ZONE && draft.sport && draft.zoneMix !== "off" && TS.mix.recOf(Object.assign({}, draft, { philosophy: k }), 0); return z ? window.ZONE.zRows([{ z, on: 1 }]) : ""; } catch (e) { return ""; } }; // 고르면 내 강도 비율이 어떻게 되는지
    return qHead("훈련 방식을 골라 주세요", "누르면 설명이 펼쳐져요. 나중에 바꿀 수 있어요.") +
      `<div class="qopts cards">${Object.keys(E.PHIL).map((k) => qcard(`data-phil="${k}"`, IC[k], `${NM[k][0]} <span class="qc-p no-easy">(${NM[k][1]})</span>${k === "polarized" ? ' <span class="qc-badge">추천</span>' : ""}`, `${SHORT[k] || ""}${draft.philosophy === k ? `<span class="qc-full">${E.philDesc(k)}</span>` : ""}${bar(k)}`, draft.philosophy === k)).join("")}</div>${bar("polarized") ? window.ZONE.zKey() : ""}`;
  }
  function eventSuggestions() {
    const sk = sportKey(draft.sport);
    if (sk === "swim") return ["자유형 50m", "자유형 100m", "자유형 200m", "자유형 400m", "자유형 1500m", "오픈워터 3km"];
    if (sk === "bike") return ["로드레이스", "타임트라이얼(TT)", "그란폰도", "크리테리움", "힐클라임"];
    if (sk === "run") return E.RUN_EVENTS.map((e) => e[0]);
    return E.TRI_RACES.map((r) => r[1]);
  }
  // 대회가 여러 개여도 아래로 늘어나지 않게: 위 버튼으로 대회를 고르고, 고른 대회 하나만 고쳐요
  function stepRaces() {
    const rs = draft.races, PRIO = [["A", "메인", "시즌 목표예요. 이날에 맞춰 계획을 짜고, 2주 전부터 양을 줄여요."], ["B", "중요", "전력으로 뛰지만, 1~2주 전부터 양을 조금만 줄여요."], ["C", "연습", "훈련 삼아 뛰는 대회예요. 따로 양을 줄이지 않아요."]];
    raceCur = Math.min(Math.max(raceCur, 0), Math.max(rs.length - 1, 0));
    const r = rs[raceCur], i = raceCur, head = qHead("올해 나가는 대회가 있나요?", "대회 날짜에 맞춰 기초 → 강화 → 조정 → 회복까지 짜 드려요.");
    if (!r) return head + `<div class="rc-empty">${TS.ic("race")}<b>아직 등록한 대회가 없어요</b><p class="qnote">없으면 24주 뒤를 목표로 잡고 짜요.</p><button type="button" class="rc-add" data-addrace="1">＋ 대회 추가</button></div>`;
    const cur = PRIO.find((x) => x[0] === r.priority) || PRIO[1];
    const inp = (label, k, ph, attrs) => `<label class="qf"><span class="qf-l">${label}</span><span class="qf-in"><input ${attrs || 'type="text"'} data-race="${i}" data-k="${k}" value="${esc(r[k])}" placeholder="${ph}" /></span></label>`;
    return head + `<div class="rc-tabs">${rs.map((x, k) => `<button type="button" class="rc-tab${k === i ? " on" : ""}" data-racetab="${k}"><b>${esc(x.priority || "B")}</b><span>${esc(x.name || "새 대회")}</span></button>`).join("")}<button type="button" class="rc-tab add" data-addrace="1" aria-label="대회 추가">＋ 추가</button></div>
      <div class="qform rc-form">${inp("대회 이름", "name", "예: 서울마라톤")}<div class="rc-two">${inp("날짜", "date", "", 'type="date"')}${inp("종목·거리", "event", "예: 10km", 'type="text" list="evList"')}</div>
        <datalist id="evList">${eventSuggestions().map((e) => `<option value="${esc(e)}">`).join("")}</datalist>
        <div class="qf"><span class="qf-l">중요도</span><div class="do-parts rc-prio">${PRIO.map(([v, l]) => `<button type="button" class="${cur[0] === v ? "on" : ""}" data-raceprio="${v}">${v} ${l}</button>`).join("")}</div><p class="qnote">${cur[2]}</p></div>
        <button type="button" class="rc-del" data-rmrace="${i}">이 대회 삭제</button></div>`;
  }
  // 🎯 목표 거리 (대회 단계에서 분리한 별도 화면) — 목표 기록은 묻지 않아요
  function stepGoalDist() {
    const goals = E.GOALS[sportKey(draft.sport)] || [], g = E.goalOf(draft);
    return qHead("어떤 거리에 맞춰 훈련할까요?", draft.goal.event ? "이 거리에 맞춰 핵심 훈련과 강도를 정해요." : `안 고르면 <b>${esc(g.name)}</b>에 맞춰요.`) +
      `<div class="qopts cards">${goals.map(([k, n, focus, , , h]) => qcard(`data-goal="${k}"`, "", esc(n), `${esc(focus)} · 주 ${h[0]}~${h[1]}시간`, draft.goal.event === k)).join("")}</div>` +
      `<div id="goalAn">${goalAnalysis(draft)}</div>`;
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
    if (sk !== "run" || !DM[g.key]) return weeksLeft ? `<div class="goal-an">${esc(race.name || "A 대회")}까지 <b>${weeksLeft}주</b> — 이 기간에 맞춰 기초·강화·조정기를 나눠요.</div>` : "";
    const pr = parseTime(((dd.records || {})[PRK] || {}).pr), tg = g.time, D = DM[g.key];
    const now = pr ? E.vdotFrom(D, pr) : (E.runInfo(dd) || {}).vdot, need = tg ? E.vdotFrom(D, tg) : null;
    const lines = [];
    if (now) { const R = E.runFrom(now); lines.push(`지금 수준 <b>VDOT ${now.toFixed(1)}</b>${pr ? "" : " (다른 기록 기준)"} · 훈련 페이스 E ${fmt(R.E[0])}–${fmt(R.E[1])} · T ${fmt(R.T)} · I ${fmt(R.I)} /km`); }
    if (need) lines.push(`목표 ${esc(g.timeText)} → <b>VDOT ${need.toFixed(1)}</b> · 목표 레이스 페이스 <b>${fmt(tg / (D / 1000))}/km</b>`);
    if (now && need) {
      const diff = need - now, lv = (E.levelOf(dd) || { band: 2 }).band, step = lv <= 1 ? 1.5 : 1, wkNeed = diff > 0 ? Math.ceil(diff / step) * 4 : 0;
      const v = diff <= 0 ? ["이미 가능한 기록", "#16a34a"] : !weeksLeft ? ["대회 날짜를 넣으면 판단해요", "#64748b"] : wkNeed <= weeksLeft * 0.8 ? ["현실적인 목표", "#16a34a"] : wkNeed <= weeksLeft * 1.3 ? ["도전적인 목표", "#ea580c"] : ["기간에 비해 무리한 목표", "#dc2626"];
      lines.push(`<b style="color:${v[1]}">${v[0]}</b> — VDOT ${diff > 0 ? "+" : ""}${diff.toFixed(1)}, 보통 ${wkNeed}주${weeksLeft ? ` (A 대회까지 ${weeksLeft}주)` : ""}. 계획은 지금 페이스로 시작해 4주마다 VDOT +${step}씩 올려요.`);
    }
    if (!lines.length) return "";
    return `<div class="goal-an">${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
  }

  function qFrom() { // 어디서 보고 왔는지 (처음 한 번만 · 안 적어도 돼요)
    return qHead("ZONE을 어떻게 알게 됐나요?", "마지막 질문이에요.") + `<div class="qopts">${[["insta", "인스타그램"], ["tube", "유튜브"], ["friend", "지인 추천"], ["find", "검색"], ["shop", "앱스토어"], ["etc", "기타"]].map(([k, l]) => qcard(`data-from="${k}"`, k, l, "", draft.heardFrom === k)).join("")}</div>`;
  }
  function stepReview() {
    const ds = discsOf(draft.sport), g = E.goalOf(draft), h = E.hrInfo(draft);
    const vol = ds.filter((d) => num((draft.volume || {})[d])).map((d) => `${DISC[d].name} ${draft.volume[d]}${DISC[d].unit}`).join(" · ");
    const rs = draft.races.filter((r) => r.name || r.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const main = rs.find((r) => r.priority === "A") || rs[0], md = main && main.date ? main.date.split("-") : null;
    return qHead("이대로 짜 드릴까요?", "이 내용으로 연간·월간·주간 스케줄을 짜 드려요.") + `
<div class="card kv-card"><div class="kv">
        <span>종목</span><b>${esc(draft.sport)}</b>
        <span>목표</span><b>${esc(g.name)}${g.timeText ? ` · ${esc(g.timeText)}` : ""}</b>
        <span>훈련 방식</span><b>${E.PHIL[draft.philosophy || "polarized"].name}</b>
        <span>강도 비율</span><b>${ratioTxt(recLow(draft)).replace(/<\/?b>/g, "")}</b>
        <span>신체</span><b>${[draft.weight && draft.weight + "kg", draft.height && draft.height + "cm", draft.age && draft.age + "세"].filter(Boolean).join(" · ") || "-"}</b>
        <span>기준점</span><b class="kv-t">${testPreview("<br>").replace(/<\/?b>/g, "").replace(/ 수준 \([남여]성 기준 ([^)]*)\)/g, " $1")}</b>
        <span>최대심박</span><b>${h.max ? `${h.max}bpm ${h.maxMeasured ? "(측정)" : "(추정)"}` : "-"}</b>
        <span>훈련 요일</span><b>주 ${draft.days.length}회 · ${draft.days.map((d) => DAY[d]).join(", ")}</b>
        <span>운동 시간</span><b>1회 ${minLabel(+draft.sessionMin)}${num(draft.weeklyHours) ? ` · 주 ${draft.weeklyHours}시간` : ""}</b>
        <span>주간 거리</span><b>${vol || "-"}</b>
        <span>대회</span><b>${main ? `${esc(main.name || main.event || "대회")}${md ? ` ${+md[1]}/${+md[2]}` : ""}${rs.length > 1 ? ` 외 ${rs.length - 1}개` : ""}` : "없음"}</b>
      </div></div>`;
  }

  // 🔁 같은 기록을 두 번 묻지 않게: 앞에서 적은 기록을 뒤 단계에 자동으로 채워요 (반대 방향도)
  const SAME_REC = [["run5k", "run.5km"], ["run10k", "run.10km"], ["ftp", "bike.ftp"], ["css400", "swim.자유형.400"], ["css200", "swim.자유형.200"]];
  const LV_OF = { run5k: "runLevel", run10k: "runLevel", ftp: "ftpLevel", css400: "swimLevel", css200: "swimLevel" };
  function shareRecords() {
    draft.tests = draft.tests || {}; draft.records = draft.records || {};
    SAME_REC.forEach(([t, r]) => {
      const tv = String(draft.tests[t] || "").trim(), rv = String((draft.records[r] || {}).pr || "").trim();
      if (tv && !rv) draft.records[r] = Object.assign({}, draft.records[r], { pr: tv });
      else if (rv && !tv && !draft.tests[LV_OF[t]]) draft.tests[t] = rv; // 수준을 직접 골랐으면 예전 기록으로 덮지 않아요
    });
  }
  // 📋 한 화면 = 질문 하나 (코치가 물어봐요). opt = 안 적어도 되는 질문 → 아래에 '건너뛰기'가 보여요
  const QUESTIONS = [
    { id: "welcome", render: qWelcome },
    { id: "name", render: qName },
    { id: "purpose", render: qPurpose },
    { id: "sport", render: qSport, valid: () => draft.sport ? "" : "종목을 골라 주세요." },
    { id: "termLv", render: qTermLv },
    { id: "age", render: qAge, valid: () => { const a = num(draft.age); return (a >= 14 && a <= 90) ? "" : a && a < 14 ? "ZONE은 만 14세부터 쓸 수 있어요." : "나이를 맞춰 주세요. 심박 계산에 필요해요."; }, more: ageMore },
    { id: "sex", render: qSex },
    { id: "height", render: qHeight, opt: 1 },
    { id: "weight", render: qWeight, opt: 1, more: bmiHtml },
    { id: "hr", render: qHr, opt: 1 },
    ...["swim", "bike", "run"].map((d) => ({ id: "lv_" + d, render: () => qLevel(d), opt: 1, when: () => discsOf(draft.sport).includes(d) })),
    { id: "dayopts", render: qDayOpts, valid: () => (draft.days && draft.days.length) ? "" : "운동할 날을 하나 이상 골라 주세요." }, // 빈도·요일·시간을 한 화면(주간 캘린더)에서 — 최소 하루는 골라야 넘어가요
    { id: "stroke", render: qStroke, when: () => discsOf(draft.sport).includes("swim") },
    { id: "vol", render: qVol, opt: 1 },
    { id: "comeback", render: qComeback },
    { id: "phil", render: qPhil },
    { id: "race", render: stepRaces, opt: 1 },
    { id: "goaldist", render: stepGoalDist },
    { id: "rec", render: qRecords, valid: rcValid, opt: 1 },
    { id: "from", render: qFrom, opt: 1, when: () => !profile },
    { id: "review", render: stepReview },
  ];
  function qOn(q) { if (q.id === "welcome") return !profile; if (q.when && !q.when()) return false; return true; }
  function curList() { return QUESTIONS.filter((q) => qOn(q) && (!only || only.includes(q.id))); }
  // 🔋 진행바: 다음 질문으로 넘어가면 탄력 있게 차오르고(CSS transition), 도착할 때 진동 한 번
  let barStep = 0, barTimer = null;
  function fillBar(r, quiet) {
    const go = !quiet && step > barStep && $("wizard").classList.contains("show");
    barStep = step;
    $("wzBar").style.width = `${r * 100}%`;
    $("wzProg").setAttribute("aria-valuenow", Math.round(r * 100));
    clearTimeout(barTimer);
    if (go) barTimer = setTimeout(() => { if (TS.tapHaptic) TS.tapHaptic(); }, 330);
  }
  // 📐 문진표는 스크롤 없이 한 화면: 넘치면 글자·여백을 한 단계씩(f1→f4) 줄여요. 그래도 넘칠 때만 스크롤이 남아요
  const wzBox = () => $("wizard").querySelector(".ov-inner");
  function fitStep() {
    const box = wzBox(), b = $("wzBody");
    if (!$("wizard").classList.contains("show")) return;
    for (let n = 0; n <= 4; n++) {
      b.className = ["f1", "f2", "f3", "f4"].slice(0, n).join(" ");
      if (box.scrollHeight <= box.clientHeight + 1) break;
    }
  }
  const typing = () => { const a = document.activeElement; return a && $("wizard").contains(a) && /^(INPUT|TEXTAREA)$/.test(a.nodeName); };
  window.addEventListener("resize", () => { if (!typing()) fitStep(); }); // 자판이 올라온 동안에는 크기를 바꾸지 않아요
  function renderStep() {
    shareRecords();
    const qs = curList();
    if (step >= qs.length) step = qs.length - 1;
    if (step < 0) step = 0;
    const q = qs[step];
    $("wzBody").innerHTML = q.render() + '<p class="warn" id="wzErr"></p>';
    const top = $("wizard").querySelector(".wz-top");
    top.style.display = "flex"; top.classList.toggle("only", q.id === "welcome"); top.classList.toggle("one", !!only && qs.length === 1); $("wzHome").hidden = !!only && !brief; // 인사 화면은 진행 막대만 · 하나만 고칠 때는 막대도 없이
    $("wizard").querySelector(".ov-foot").style.display = ""; wzDone = false;
    fillBar((step + 1) / qs.length, q.id === "welcome");
    $("wzPrev").style.visibility = step === 0 ? "hidden" : "visible";
    const last = step === qs.length - 1;
    $("wzNext").textContent = q.id === "welcome" ? "좋아요" : last ? (only && !brief ? "저장" : "훈련 계획 만들기") : "다음";
    $("wzSkip").hidden = !q.opt || (!!only && qs.length === 1);
    fitStep(); requestAnimationFrame(fitStep); // 쉬운 말로 바뀐 뒤(easy.js) 한 번 더
    const tab = $("wzBody").querySelector(".rc-tab.on"); if (tab) tab.parentElement.scrollLeft = Math.max(0, tab.offsetLeft - 40);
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
  // ⏳ 만드는 중: 저장과 달력 넣기가 끝날 때까지 동그라미가 차올라요 (너무 빨리 지나가지 않게 2초쯤)
  let wzDone = false;
  const wzBare = () => { $("wizard").querySelector(".wz-top").style.display = "none"; $("wizard").querySelector(".ov-foot").style.display = "none"; };
  function making() {
    const L = 2 * Math.PI * 92, row = (t) => `<p>${TS.ic("wait", 1)}<span>${t}</span></p>`;
    wzBare();
    $("wzBody").innerHTML = `<div class="mk" role="status"><h2>${draft.nickname ? `${esc(draft.nickname)} 님의 계획을` : "훈련 계획을"}<br>만들고 있어요</h2><div class="mk-r"><svg viewBox="0 0 208 208" aria-hidden="true"><circle cx="104" cy="104" r="92"/><circle class="v" cx="104" cy="104" r="92" stroke-dasharray="0 ${L}"/></svg><b><span id="mkN">0</span><small>%</small></b></div><div class="mk-l">${row("레벨 계산하기")}${row("훈련 속도 맞추기")}${row("계획 짜기")}</div></div>`;
    fitStep();
    let p = 0, to = 40, end = null;
    const N = $("mkN"), arc = $("wzBody").querySelector(".mk-r .v"), rows = [...$("wzBody").querySelectorAll(".mk-l p")];
    const t = setInterval(() => {
      if (!N.isConnected) { clearInterval(t); if (end) end(); return; }
      p = Math.min(to, p + 1.6); N.textContent = Math.round(p); arc.setAttribute("stroke-dasharray", `${L * p / 100} ${L}`);
      rows.forEach((r, i) => { if (p >= [35, 70, 100][i] && !r.className) { r.className = "ok"; r.firstElementChild.outerHTML = TS.ic("ok", 1); } });
      if (p >= 100) { clearInterval(t); if (TS.haptic) TS.haptic("ok"); setTimeout(() => end && end(), 350); }
    }, 30);
    return { to: (v) => { to = v; }, done: () => new Promise((r) => { end = r; to = 100; }) };
  }
  // 🎉 완성: 내 레벨과 계획 한눈에 → '내 계획 보기'
  function showDone() {
    const L = E.levelOf(profile), g = E.goalOf(profile), lo = recLow(profile), tot = profile.days.reduce((a, d) => a + (num(((profile.dayOpts || {})[d] || {}).min) || num(profile.sessionMin) || 60) + (isTwice((profile.dayOpts || {})[d] || {}) ? num(profile.dayOpts[d].min2) || 45 : 0), 0);
    const today = iso(new Date()), up = (profile.races || []).filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date)), race = up.find((r) => r.priority === "A") || up[0];
    const wk = race ? Math.max(1, Math.round((new Date(race.date + "T00:00:00") - new Date()) / (7 * 864e5))) : 0;
    let bar = ""; try { const z = TS.mix && window.ZONE && profile.zoneMix !== "off" && TS.mix.recOf(profile, 0); if (z) bar = window.ZONE.zRows([{ z, on: 1 }]); } catch (e) { /* 막대 없이 */ }
    const cell = (a, b) => `<p><span>${a}</span><b>${b}</b></p>`;
    $("wzBody").innerHTML = `<div class="wz-dn"><h2>딱 맞는 훈련 계획이<br>준비됐어요!</h2><div class="dn-c"><div class="dn-t">${TS.ic(L ? L.ic : "race")}<small>${L ? `내 레벨 ${L.lv}` : "내 종목"}</small><b>${esc(L ? L.name : profile.sport)}</b>${TS.coachArt("full")}</div>
      <div class="dn-g">${cell("종목", esc(profile.sport))}${cell("목표", esc(g.name))}${cell("대회", wk ? `${wk}주 뒤` : "없음")}${cell("횟수", `주 ${profile.days.length}회`)}${cell("한 주 시간", minLabel(tot))}${cell("쉬운 훈련", `${lo}%`)}</div>${bar}</div></div>`;
    $("wizard").querySelector(".ov-foot").style.display = ""; $("wzSkip").hidden = true; $("wzNext").textContent = "내 계획 보기"; wzDone = true; wzBox().scrollTop = 0;
    fitStep(); requestAnimationFrame(fitStep);
  }
  // 앱 설정에서 질문 몇 개만 고쳤을 때: 바뀐 게 있으면 저장하고, 달력은 setProfile이 알아서 새 계획으로 바꿔요
  async function saveOnly() {
    const same = (a) => { const o = clone(a); delete o.updatedAt; delete o.bySport; return JSON.stringify(o); };
    const was = Object.assign(emptyProfile(), clone(profile)); was.env = Object.assign({ swim: "indoor", bike: "outdoor", run: "outdoor" }, was.env); was.tests = was.tests || {}; was.goal = was.goal || { event: "", time: "" };
    if (same(draft) === same(was)) { closeWizard(); return; }
    { const L = E.levelOf(draft); if (L && L.lv <= 3) draft.allowHi = false; }
    draft.updatedAt = new Date().toISOString();
    draft.bySport = draft.bySport || {}; draft.bySport[draft.sport] = pickSport(draft);
    delete draft.holdSync;
    $("wzNext").disabled = true;
    try { await saveProfile(draft); } finally { $("wzNext").disabled = false; }
    setProfile(clone(draft)); closeWizard(); TS.toast("저장했어요");
  }
  async function finish() {
    if (only && !brief) { await saveOnly(); return; }
    $("wzNext").disabled = true;
    const mk = making();
    draft.races = draft.races.filter((r) => r.name || r.date);
    draft.goalSetAt = draft.goalSetAt || new Date().toISOString(); // 목표를 끝까지 들었으니 계획 전에 다시 묻지 않아요
    draft.updatedAt = new Date().toISOString();
    { const L = E.levelOf(draft); if (L && L.lv <= 3) draft.allowHi = false; } // 레벨 1~3은 항상 Z3까지만 (추천값)
    draft.planV = E.PLAN_V;
    draft.detail = "full"; // 한 화면 한 질문 문진표 — 항상 전체 작성
    draft.bySport = {}; // 눌러만 보고 안 고른 종목은 저장하지 않고, 다른 종목은 예전에 저장한 그대로 둬요
    if (profile) { Object.assign(draft.bySport, clone(profile.bySport || {})); if (profile.sport) draft.bySport[profile.sport] = pickSport(profile); }
    draft.bySport[draft.sport] = pickSport(draft); // 이 종목 문진표로 저장
    delete draft.holdSync; // 문진표를 새로 저장하면 그 설정대로 바로 달력에 반영해요
    try { await saveProfile(draft); } catch (e) { renderStep(); $("wzErr").textContent = "저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요."; return; } finally { $("wzNext").disabled = false; }
    setProfile(clone(draft)); mk.to(70);
    clearTimeout(syncTimer);
    // 📅 설정한 대로: 이번 주부터 8주(대회가 있으면 대회까지) 달력·홈 일정을 새 계획으로 바꿔요 (완료한 훈련·코치가 바꾼 날은 그대로)
    try { await applyPlanToCalendar(); TS.reload(); } catch (e) { /* 무시 */ }
    await mk.done();
    if ($("mkN")) showDone(); // 그 사이 화면을 닫았으면 그대로 둬요
  }

  function onWzInput(e) {
    if (e.target.dataset && e.target.dataset.f === "lowPct") draft.lowPctTouched = true;
    const t = e.target;
    if (t.dataset.time && e.type === "input") { // 3100 → 31:00
      const f = E.autoTime(t.value);
      if (f !== t.value) { t.value = f; try { t.setSelectionRange(f.length, f.length); } catch (x) { /* 무시 */ } }
    }
    if (t.classList.contains("bn-in")) { const v = t.value.replace(t.dataset.f === "weight" ? /[^\d.]/g : /\D/g, ""); if (v !== t.value) t.value = v; } // 나이·키·몸무게는 숫자만
    if (t.id === "rcIn") { rcSave(rcKey(), t.value.trim()); rcPaint(); return; } // 더 정확한 기록: 타자로
    if (t.dataset.dopt) { // 요일별 시간·강도·종목
      const [d, key] = t.dataset.dopt.split(":");
      draft.dayOpts = draft.dayOpts || {};
      if (/^leg/.test(key)) { // 두 종목 이어서: 합계·순서를 바꾸면 5:5, 종목별 시간을 바꾸면 그대로
        if (e.type !== "change") return;
        const g = legsOf(d), od = key === "legO" ? t.value : g.order, H = (T) => (od[0] === "r" ? half(T).reverse() : half(T));
        if (key === "legT" || key === "legO") setLegs(d, od, H(key === "legT" ? +t.value : g.T)); else { const m = g.mins.slice(); m[+key[3]] = +t.value; setLegs(d, od, m, true); }
        renderStep(); return;
      }
      draft.dayOpts[d] = Object.assign({}, draft.dayOpts[d], { [key]: t.value }, key === "slot" && (draft.dayOpts[d] || {}).link ? { slot2: t.value } : {});
      if ($("timeHint")) $("timeHint").textContent = timeHint();
      if (["slot", "slot2", "min", "min2"].includes(key) && e.type === "change") { const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; } // 요일 칸·합계도 같이
      return;
    }
    if (t.dataset.f) {
      setPath(draft, t.dataset.f, t.value);
      if (e.type === "change") { const m = rangeOne(t.dataset.f); t.classList.toggle("bad", !!m); if ($("wzErr")) $("wzErr").textContent = m; }
      if (t.classList.contains("bn-in") && e.type === "input") bnPaint();
      if ($("hrHint")) $("hrHint").innerHTML = hrHintText();
      if ($("timeHint")) $("timeHint").textContent = timeHint();
      if ($("testPrev")) $("testPrev").innerHTML = testPreview();
    } else if (t.dataset.rec) {
      draft.records = draft.records || {};
      draft.records[t.dataset.rec] = Object.assign({}, draft.records[t.dataset.rec], { [t.dataset.col]: t.value });
      if (t.value && t.dataset.rec.startsWith("run.") && draft.tests) draft.tests.runLevel = ""; // 실제 기록을 적으면 고른 수준보다 먼저 써요
    } else if (t.dataset.race !== undefined && t.dataset.k) {
      draft.races[+t.dataset.race][t.dataset.k] = t.value;
      const tb = t.dataset.k === "name" && $("wzBody").querySelector(`[data-racetab="${t.dataset.race}"] span`); if (tb) tb.textContent = t.value || "새 대회"; // 위 버튼 이름도 바로
    }
    if ($("goalAn")) $("goalAn").innerHTML = goalAnalysis(draft); // 대회·목표 단계: 입력하면 바로 다시 분석
  }
  $("wzBody").addEventListener("input", (e) => { onWzInput(e); if ($("wzErr") && $("wzErr").textContent) $("wzErr").textContent = ""; const lp = $("lvPreview"); if (lp) lp.innerHTML = levelLine(E.levelOf(draft)); });
  $("wzBody").addEventListener("change", async (e) => {
    if (e.target.id === "wzAv") { const f = e.target.files[0]; e.target.value = ""; if (f && TS.setAvatar) { await TS.setAvatar(f); if ($("wzAv")) renderStep(); } return; } // 프로필 사진
    onWzInput(e);
    if (e.target.dataset.f === "goal.time") { const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; }
  });
  ["click", "change", "focusout"].forEach((t) => $("wzBody").addEventListener(t, () => requestAnimationFrame(() => { if (!typing()) fitStep(); })));
  $("wzBody").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.explain !== undefined) return; // 용어 수준은 easy.js가 처리 (선택 표시)
    if (d.lvtable) { openLevel(draft); return; }
    if (rcClick(d)) return;
    const LVB = { ftplv: ["ftpLevel", ["ftp", "ftp20"]], runlv: ["runLevel", ["run5k", "run10k"]], swimlv: ["swimLevel", ["css400", "css200", "swim1500"]] };
    const lvb = Object.keys(LVB).find((k) => d[k]);
    if (lvb) { // 🚴🏃🏊 수준 선택 → 성별 범위의 가운데 값으로 강도 설정(엔진에서 계산). 정확한 기록 칸은 비워서 '아시나요?'로 물어봐요
      const [key, exact] = LVB[lvb];
      draft.tests = draft.tests || {};
      draft.tests[key] = draft.tests[key] === d[lvb] ? "" : d[lvb]; // 다시 누르면 해제
      exact.forEach((k) => { draft.tests[k] = ""; });
      { const dd = { ftplv: "bike", runlv: "run", swimlv: "swim" }[lvb]; if (rcHas(dd)) rcD = dd; } // 예전에 적은 기록이 있으면 뒤의 기록 화면에서 이 종목부터 보여 줘요
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
    }
    if (d.sex || d.purpose || d.cb !== undefined) {
      if (d.sex) draft.sex = d.sex;
      else if (d.purpose) draft.purpose = d.purpose;
      else { draft.comeback = d.cb; draft.comebackAt = d.cb ? iso(new Date()) : ""; }
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
    }
    if (d.sport) {
      // 다른 종목을 고르면 그 종목에 저장된 문진표를 불러와요 (없으면 지금 내용에서 시작)
      if (draft.sport && draft.sport !== d.sport) {
        const kept = (draft.bySport || {})[d.sport]; draft = Object.assign(emptyProfile(), withSport(draft, d.sport));
        if (brief && !kept) draft.races = []; // 처음 고르는 종목: 간단 문진표는 대회를 묻지 않으니 앞 종목 대회를 가져오지 않아요
      }
      draft.sport = d.sport;
      draft.env = Object.assign({ swim: "indoor", bike: "outdoor", run: "outdoor" }, draft.env);
      draft.tests = draft.tests || {};
      draft.goal = draft.goal || { event: "", time: "" };
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
    }
    if (d.doday !== undefined && d.doday !== "") { // 📅 주간 캘린더 토글: 쉬는 날 탭 → 운동일로 켜고 선택 / 다른 운동일 탭 → 그 날 편집 / 이미 선택(파랑)된 날을 다시 탭 → 쉬는 날로 끔 (잘못 눌렀을 때 두 번 눌러 취소)
      const i = +d.doday;
      if (!draft.days.includes(i)) { draft.days.push(i); draft.days.sort((a, b2) => a - b2); draft.daysPerWeek = draft.days.length; doActiveDay = i; doReveal = true; }
      else if (doActiveDay === i) { draft.days = draft.days.filter((x) => x !== i); draft.daysPerWeek = draft.days.length; doActiveDay = draft.days.length ? draft.days[0] : null; doReveal = true; }
      else { doActiveDay = i; doReveal = true; }
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
    }
    if (d.dopart) { doPart = +d.dopart; doReveal = true; renderStep(); return; } // 하루 2번: 첫 번째 ↔ 두 번째 운동 설정
    if (d.racetab) { raceCur = +d.racetab; renderStep(); return; }
    if (d.raceprio) { draft.races[raceCur].priority = d.raceprio; renderStep(); return; }
    if (d.dorest !== undefined && d.dorest !== "") { // 📅 이 날을 쉬는 날로 (운동일에서 빼기 — 최소 하루는 남김)
      const i = +d.dorest;
      if (draft.days.length > 1) { draft.days = draft.days.filter((x) => x !== i); draft.daysPerWeek = draft.days.length; if (doActiveDay === i) doActiveDay = draft.days[0]; doReveal = true; }
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
    }
    if (d.dohow) { const [i, k] = d.dohow.split(":"); setHow(+i, k); renderStep(); return; } // 🏅 한 종목 · 두 종목 이어서 · 두 번 나눠서
    if (d.dotwice !== undefined && d.dotwice !== "") { // 📅 이 날 하루 2번 운동 켜고/끄기
      const i = +d.dotwice; draft.dayOpts = draft.dayOpts || {};
      const o = Object.assign({}, draft.dayOpts[i]);
      if (o.twice || o.slot === "both") { o.twice = false; if (o.slot === "both") o.slot = ""; }
      else { o.twice = true; o.min2 = o.min2 || "45"; if (!o.slot) o.slot = "am"; if (!o.slot2) o.slot2 = "pm"; doPart = 2; } // 켜면 바로 두 번째 운동을 정해요
      draft.dayOpts[i] = o;
      const y = wzBox().scrollTop; renderStep(); wzBox().scrollTop = y; return;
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
    else if (d.from) draft.heardFrom = draft.heardFrom === d.from ? "" : d.from; // 다시 누르면 해제
    else if (d.goal) { if (draft.goal.event !== d.goal) draft.goal.time = ""; draft.goal.event = d.goal; } // 거리를 바꾸면 예전 거리의 목표 기록은 지워요
    else if (d.phil) draft.philosophy = d.phil;
    else if (d.low) { draft.lowPct = d.low; draft.lowPctTouched = true; }
    else if (d.maf !== undefined) draft.mafAdj = d.maf;
    else if (d.addrace) { draft.races.push({ name: "", date: "", event: "", priority: draft.races.length ? "B" : "A" }); raceCur = draft.races.length - 1; }
    else if (d.rmrace !== undefined) draft.races.splice(+d.rmrace, 1);
    else return;
    const y = wzBox().scrollTop;
    renderStep();
    wzBox().scrollTop = y;
  });
  const goNext = () => { if (step < curList().length - 1) { step++; renderStep(); wzBox().scrollTop = 0; } else finish(); };
  $("wzNext").onclick = () => {
    if (wzDone) { closeWizard(); planTab = "month"; weekIdx = 0; monthIdx = 0; qIdx = 0; openPlan(); return; }
    const bn = $("wzBody").querySelector(".bn-in");
    if (bn && !bn.value && !bn.classList.contains("must")) draft[bn.dataset.f] = bn.placeholder; // 키·몸무게: 보이는 숫자 그대로 (모르면 '건너뛰기')
    const err = validate();
    if (err) { $("wzErr").textContent = err; if (!typing()) fitStep(); return; }
    goNext();
  };
  $("wzSkip").onclick = () => { // 안 적고 넘어가기: 잘못 적은 칸만 비우고, 맞게 적은 건 그대로 둬요
    $("wzBody").querySelectorAll("input[data-f]").forEach((el) => { if (rangeOne(el.dataset.f)) setPath(draft, el.dataset.f, ""); });
    const id = curList()[step].id;
    if (id === "vol" && rangeErr()) draft.volume = {};
    if (id === "rec") { const cur = rcD; discsOf(draft.sport).forEach((d) => RC[d].ks.forEach(([k]) => { rcD = d; if (rcCheck(k)) rcSave(k, ""); })); rcD = cur; }
    goNext();
  };
  $("wzPrev").onclick = () => {
    if (step > 0) { step--; renderStep(); wzBox().scrollTop = 0; }
  };
  $("wzClose").onclick = closeWizard;

  // ---------- 계획 화면 ----------
  // ---------- 🎯 목표 먼저: 어떤 대회 · 어떤 거리 · 목표 기록 · 현재 최고기록 ----------
  const PR_KEY = { "5K": "run.5km", "10K": "run.10km", half: "run.하프마라톤", full: "run.마라톤" };
  const DIST_M = { "5K": 5000, "10K": 10000, half: 21097, full: 42195 };
  // ---------- 🏅 레벨 1~10 카드·기준표 ----------
  const CB_OPTS = [["", "쉬지 않고 하고 있어요"], ["w2", "2~4주 쉬었어요"], ["m1", "1~3개월 쉬었어요"], ["m3", "3~6개월 쉬었어요"], ["m6", "6개월 이상 쉬었어요"]];
  // 추천하는 쉬운 훈련(Z1+Z2) %: 비율 표(mix.js)가 훈련 방식마다 다르게 정해요. 표를 껐으면 레벨 1~3 90 · 그 외 80
  const mixPhil = (p) => !!TS.mix && p.zoneMix !== "off", isMaf = (p) => !!p && p.philosophy === "maf";
  function recLow(p) { const z = p && p.sport && mixPhil(p) ? TS.mix.recOf(p, 0) : null; if (z) return Math.round(TS.mix.lowOf(z)); const L = p && p.sport ? E.levelOf(p) : null; return L && L.lv <= 3 ? 90 : 80; }
  const lvSeg = (L) => Array.from({ length: 10 }, (_, k) => `<i style="background:${k < L.lv ? `hsl(${210 - k * 21},80%,${55 - k}%)` : "var(--line)"}"></i>`).join("");
  // 문진표용 한 줄 레벨 (자세한 계산은 '레벨 기준표' 창에서)
  function levelLine(L) {
    if (!L) return `<p class="qnote">기록이나 주간 거리를 넣으면 레벨(1~10)을 계산해요.</p>`;
    return `<div class="lv-mini"><div class="spread"><b>레벨 ${L.lv}<span class="hint">/10</span> · ${esc(L.name)}</b><button type="button" class="pill" data-lvtable="1">레벨 기준표</button></div><div class="lv-bar">${lvSeg(L)}</div>
      <p class="qnote">힘든 훈련은 <b>${esc(L.q)}</b>${L.lv <= 3 ? " · <b>Z3까지만</b>" : ""}</p></div>`;
  }
  function levelCard(L, compact) {
    if (!L) return `<div class="note">기록이나 주간 거리를 넣으면 레벨(1~10)을 계산해요.</div>`;
    const rows = Object.entries(L.per).map(([x, v]) => `<div class="ratio-row"><span>${TS.ui.em(x)}${E.DISC[x].name} <b>레벨 ${v.lv}</b></span><span class="hint">${v.perf != null ? `${esc(v.perfTxt)} → ${v.perf}` : "기록 없음"} · ${v.volLv != null ? `주 ${x === "swim" ? v.vol.toLocaleString() + "m" : v.vol + "km"} → ${v.volLv}` : "주간 거리 없음"}</span></div>`).join("");
    return `<div class="lv-card"><div class="spread"><b style="font-size:16px">레벨 ${L.lv}<span class="hint">/10</span> · ${esc(L.name)}</b>${compact ? "" : '<button type="button" class="pill" data-lvtable="1">레벨 기준표</button>'}</div>
      <div class="lv-bar">${lvSeg(L)}</div>
      ${L.comeback ? `<p class="hint" style="margin:4px 0;color:#ea580c">${esc(L.comeback.name)} — 복귀 기간이라 ${L.before ? `레벨 ${L.before} → ${L.lv}로 낮춰서 ` : ""}${L.comeback.weeks - L.comeback.since}주 동안 천천히 올려요</p>` : ""}
      ${compact ? "" : `<p style="margin:4px 0;font-size:13.5px;line-height:1.6">질 훈련 <b>${esc(L.q)}</b> · ${L.lv <= 3 ? "<b>Z3까지만</b> (Z4·Z5 없음) · " : ""}${esc(L.desc)}</p>`}
      ${rows ? `<div class="ratio-box">${rows}</div>` : ""}
      <p class="hint" style="margin:6px 0 0">레벨 = 기록 60% + 주간 거리 40%${Object.keys(L.per).length > 1 ? " · 철인3종은 자전거 45 · 달리기 35 · 수영 20 비중" : ""}. ${esc(L.next)}</p></div>`;
  }
  function openLevel(p0) {
    const p = p0 || profile || {}; // 문진표 전이어도 기준표는 볼 수 있어요
    let d = $("lvDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "lvDlg"; document.body.appendChild(d); }
    const mine = p.sport ? discsOf(p.sport) : [], ds = [...mine, ...["run", "bike", "swim"].filter((x) => !mine.includes(x))]; // 내 종목 먼저, 다른 종목 기준표도 볼 수 있게
    let cur = ds[0], fem = p.sex === "f";
    // ⚖️ 목표 거리마다 레벨별 Z1~Z5 비율
    const EVN = { run: [["5K", "5km"], ["10K", "10km"], ["half", "하프"], ["full", "풀"]], swim: [["sprint", "50·100"], ["middle", "200·400"], ["distance", "800·1500"], ["ow", "오픈워터"]], bike: [["tt", "40km"], ["road", "100km"], ["gran", "160km 이상"]], tri: [["sprint", "스프린트"], ["olympic", "올림픽"], ["half", "하프"], ["full", "풀"]] };
    const tri = mine.length > 1, G = p.sport ? E.goalOf(p) : null, evs = {}, skOf = () => (tri && mine.includes(cur) ? "tri" : cur);
    const evOf = () => { const k = skOf(); return evs[k] || (G && G.sk === k ? (G.key === "crit" ? "tt" : G.key) : E.DEFAULT_GOAL ? E.DEFAULT_GOAL[k] : EVN[k][1][0]); };
    const L = p.sport ? E.levelOf(p) : null;
    function draw() {
      const t = E.levelTable(cur, fem), my = L && L.per[cur] ? L.per[cur].lv : null;
      d.innerHTML = `<div style="padding:18px;display:grid;gap:12px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">레벨 기준표</b><button type="button" class="link" data-lv="x" style="font-size:20px">✕</button></div>
        <p class="hint" style="margin:0">지금 내 몸에 맞는 훈련 단계예요. 7부터는 비율은 같고 양이 늘어요.</p>
        ${levelCard(L, true)}
        <div class="seg" style="margin:0">${ds.map((x) => `<button type="button" class="${cur === x ? "on" : ""}" data-lvd="${x}">${TS.ui.em(x)}${E.DISC[x].name}</button>`).join("")}</div>
        <div class="seg" style="margin:0"><button type="button" class="${!fem ? "on" : ""}" data-lvs="m">남자 기준</button><button type="button" class="${fem ? "on" : ""}" data-lvs="f">여자 기준</button></div>
        ${TS.mix && window.ZONE ? `<div class="lv-ev"><div class="seg" style="margin:0">${EVN[skOf()].map(([k, l]) => `<button type="button" class="${evOf() === k ? "on" : ""}" data-lve="${k}">${l}</button>`).join("")}</div>${window.ZONE.zKey()}</div>` : ""}
        <div class="lv-table">${t.map((r) => `<div class="lv-row${my === r.lv ? " me" : ""}">${TS.ic(r.ic)}<span><b class="lv-hd">레벨 ${r.lv} · ${esc(r.name)}${my === r.lv ? '<i>나</i>' : ""}</b><span class="hint">${esc(r.rec)}<br>${esc(r.vol)} · 질 훈련 ${esc(r.q)}${r.lv <= 3 ? " · Z3까지만" : ""}</span>${TS.mix && window.ZONE ? window.ZONE.zRows([{ z: TS.mix.target(skOf(), evOf(), r.lv, 0, 0, TS.mix.styleOf(p), true), on: 1 }]) : ""}</span></div>`.replace(/ · <\/span>/, "</span>")).join("")}</div>
        ${mine.length > 1 ? '<p class="hint" style="margin:0">철인3종 레벨은 세 종목 레벨을 자전거 45% · 달리기 35% · 수영 20%로 합쳐요 (완주 기록에 미치는 영향 순서).</p>' : ""}
      </div>`;
    }
    d.onclick = (e) => {
      const b = e.target.closest("[data-lv],[data-lvd],[data-lvs],[data-lve]");
      if (e.target === d || (b && b.dataset.lv === "x")) { d.close(); return; }
      if (!b) return;
      if (b.dataset.lvd) cur = b.dataset.lvd;
      if (b.dataset.lvs) fem = b.dataset.lvs === "f";
      if (b.dataset.lve) evs[skOf()] = b.dataset.lve;
      const bx = d.firstElementChild, y = bx ? bx.scrollTop : 0; draw(); if (d.firstElementChild) d.firstElementChild.scrollTop = y;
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
        const verdict = diff <= 0 ? ["이미 가능한 기록", "#16a34a"] : !weeksLeft ? ["대회 날짜를 정하면 판단해요", "#64748b"] : wkNeed <= weeksLeft * 0.8 ? ["현실적인 목표", "#16a34a"] : wkNeed <= weeksLeft * 1.3 ? ["도전적인 목표", "#ea580c"] : ["기간에 비해 무리한 목표", "#dc2626"];
        lines.push(`<b style="color:${verdict[1]}">${verdict[0]}</b> — VDOT ${diff > 0 ? "+" : ""}${diff.toFixed(1)} 필요, 보통 ${wkNeed || 0}주 걸려요${weeksLeft ? ` (대회까지 ${weeksLeft}주)` : ""}.`);
        if (diff > 0) lines.push(`계획은 지금 기록(VDOT ${now.toFixed(1)}) 페이스로 시작해서 <b>4주마다 VDOT +${step}</b>씩 올려 목표 페이스에 다가가요. 처음부터 목표 페이스로 훈련하면 부상·과훈련 위험이 커요.`);
        if (verdict[0].includes("무리")) lines.push(`추천: 이번 대회 목표를 ${(() => { const v = Math.min(need, now + step * Math.floor((weeksLeft || 4) / 4)); return TS.E.fmt(Math.round(E.predict(v, D))); })()} 정도로 잡고, 다음 시즌에 ${g0.goal.time}에 도전해요.`);
      }
      return `<div class="goal-an">${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
    }
    function draw() {
      const up = g0.races.map((r, i) => [r, i]).filter(([r]) => !r.date || r.date >= today);
      d.innerHTML = `<div style="padding:18px;display:grid;gap:14px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">목표부터 정해요</b><button type="button" class="link" data-g="x" style="font-size:20px">✕</button></div>
        <p class="hint" style="margin:0">목표 대회·거리·기록에 맞춰 훈련 페이스와 훈련 종류를 정확하게 짜요.</p>
        <div><div class="eyebrow" style="margin:0 0 6px">1. 어떤 대회를 앞두고 있나요?</div>
          <div class="chips">${up.map(([r, i]) => `<button type="button" class="chip${raceSel === i ? " on" : ""}" data-race="${i}">${esc(r.name || r.event || "대회")}${r.date ? ` · ${r.date.slice(5).replace("-", "/")}` : ""}</button>`).join("")}
            <button type="button" class="chip${raceSel === -1 ? " on" : ""}" data-race="-1">아직 없음</button><button type="button" class="chip" data-race="new">+ 대회 추가</button></div>
          ${raceSel === -2 ? `<div class="fields mt" style="grid-template-columns:1fr 1fr"><label>대회 이름<input id="gRaceName" placeholder="예: 춘천마라톤" /></label><label>날짜<input id="gRaceDate" type="date" min="${today}" /></label></div>` : ""}</div>
        <div><div class="eyebrow" style="margin:0 0 6px">2. 어떤 거리를 가장 잘하고 싶나요?</div>
          <div class="chips">${goals.map(([k, n]) => `<button type="button" class="chip${ev === k ? " on" : ""}" data-ev="${k}">${esc(n)}</button>`).join("")}</div></div>
        <div class="fields" style="grid-template-columns:1fr 1fr">
          ${sk === "run" ? `<label>3. 이 거리 최고기록<input id="gPr" inputmode="decimal" data-time="1" placeholder="${ev === "full" ? "3:45:00" : ev === "half" ? "1:45:00" : ev === "10K" ? "48:00" : "23:00"}" value="${esc(prOf())}" /></label>` : ""}
          <label>${sk === "run" ? "4" : "3"}. 목표 기록<input id="gTime" inputmode="decimal" data-time="1" placeholder="${ev === "full" ? "3:30:00" : ev === "half" ? "1:39:00" : ev === "10K" ? "45:00" : "21:30"}" value="${esc(g0.goal.time || "")}" /></label></div>
        <div id="gAn">${analysis()}</div>
        <div class="actions"><div class="right"><button type="button" data-g="x">나중에</button><button type="button" class="primary" data-g="save">계획 만들기</button></div></div>
      </div>`;
      d.querySelectorAll('[data-g="x"]').forEach((b) => { b.onclick = () => { d.close(); if (after) after(); }; });
      d.querySelectorAll("[data-race]").forEach((b) => { b.onclick = () => { raceSel = b.dataset.race === "new" ? -2 : +b.dataset.race; const r = g0.races[raceSel]; if (r) { const k = E.GOALS[sk].find((x) => new RegExp(x[0] === "half" ? "half|하프" : x[0] === "full" ? "full|풀|마라톤" : x[0], "i").test(`${r.event} ${r.name}`)); if (k) ev = k[0]; } draw(); }; });
      d.querySelectorAll("[data-ev]").forEach((b) => { b.onclick = () => { ev = b.dataset.ev; draw(); }; });
      d.querySelectorAll("[data-time]").forEach((inp) => { inp.oninput = () => {
        const f = E.autoTime(inp.value); if (f !== inp.value) inp.value = f;
        if (inp.id === "gPr" && PR_KEY[ev]) g0.records[PR_KEY[ev]] = Object.assign({}, g0.records[PR_KEY[ev]], { pr: inp.value });
        if (inp.id === "gPr" && inp.value && g0.tests) g0.tests.runLevel = ""; // 실제 기록이 고른 수준보다 먼저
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
    planTab = "month"; openSess = null; ratioDraft = null; ratioOpen = true; // 계획을 열면 월간부터, 비율 막대는 열린 채로
    plan = E.buildPlan(profile);
    renderPlan();
    $("planOv").classList.add("show");
    $("planOv").scrollTop = 0;
    document.body.style.overflow = "hidden";
  }
  function closePlan() { $("planOv").classList.remove("show"); document.body.style.overflow = ""; }
  const dlabel = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const zb = (lvl, tag) => `<span class="zb" style="background:${LV_COLOR[lvl - 1]};color:${LV_FG(lvl)}">${esc(tag)}</span>`;

  const rangeTxt = (s) => (s.range && s.range[1] > s.range[0] ? `${s.range[0]}~${s.range[1]}분` : `${s.minutes}분`);
  TS.openLevel = () => openLevel();
  TS.saveProfile = (p) => { setProfile(p); return saveProfile(p); };
  function sessionCard(s, start) { // 달력의 자세히 화면(hub.js sessHtml)과 같은 모양
    const bike = s.disc === "bike", graph = s.zwift ? TS.graphOpen({ zw: { segs: s.zwift.segs, ftp: s.zwift.ftp } }) : window.GRAPH ? window.GRAPH.btn(s.steps, s.disc, s.lvl, s.minutes) : "";
    return `<div class="card sess">
      ${TS.sessTop({ small: `${dlabel(addDays(start, s.day))} ${DAY[s.day]}요일`, name: bareT(s), badge: zb(s.lvl, `Z${s.lvl} ${s.tag}`), dist: bike ? "" : s.dist, time: s.minutes ? rangeTxt(s) : "", rpe: s.rpe,
        bar: s.type === "Race" ? "" : window.ZONE && window.ZONE.sessBar ? window.ZONE.sessBar(s.steps, s.disc, s.lvl, s.zwift, graph) : graph })}
      ${TS.stepTable(s.steps, s.lvl, s.disc, s.dist)}
      ${(TS.sessMore || ((h) => h))(`${TS.strCard(s.steps)}
      ${TS.terms ? TS.terms.guideRow(s.disc, s.drill) : ""}
      ${s.alt ? TS.sessAlt(s.alt.name, s.alt.why, TS.stepTable(s.alt.steps, s.alt.lvl || s.lvl, s.disc) + (s.alt.point ? `<p class="tl-p">${esc(s.alt.point)}</p>` : "")) : ""}`, [TS.strOf(s.steps) && "보강", TS.terms && "가이드", s.alt && "다른 훈련"].filter(Boolean).join(" · "))}
      <details class="why"><summary>설명 보기 — 포인트 · 효과${s.targets.length ? " · 강도 목표" : ""}</summary>
        ${s.targets.length ? `<div class="lbl">강도 목표</div><ul class="tg">${s.targets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <div class="lbl">훈련 포인트</div><div class="txt">${esc(s.point)}</div>
        ${s.recWhy ? `<div class="lbl">추천한 이유</div><div class="txt">${esc(s.recWhy)}</div>` : ""}
        ${s.effect ? `<div class="lbl">효과</div><div class="txt">${esc(s.effect)}</div>` : ""}
        ${s.range && s.range[1] > s.range[0] && s.type !== "Race" ? `<div class="hint mt">기본 ${s.range[0]}분, 여유가 있으면 ${s.disc === "swim" ? "지구력 수영으로" : s.disc === "bike" ? "Z2로" : "E 조깅으로"} ${s.range[1]}분까지 늘려도 좋아요</div>` : ""}
        ${s.envNotes.map((x) => `<div class="hint mt">${esc(x)}</div>`).join("")}
      </details>
    </div>`;
  }
  // ═══ 훈련 계획 화면 '흐름': 큰 숫자 → 훈련량 곡선 → 강도 막대 → 주(또는 날) 목록 ═══
  const dCat = (s) => (s.disc === "brick" ? "브릭" : DISC[s.disc].cat);
  const flIco = (s) => (s.type === "Race" ? `<i class="fl-i race">${TS.ICO.flag}</i>` : `<i class="fl-i" style="--z:${LV_COLOR[s.lvl - 1]}">${TS.spIco(dCat(s))}</i>`);
  const bareT = (s) => s.title.replace(/^[^\wㄱ-힣]*(새벽|오전|오후|야간) · /, "").replace(/^.*?· /, "").replace(/^[^\wㄱ-힣]+/, ""), slotT = (s) => (/^[^\wㄱ-힣]*(새벽|오전|오후|야간) · /.exec(s.title) || [])[1] || "";
  const mdKo = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
  const svgP = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  // 분 → "20시간 10분"을 숫자는 크게, 단위는 작게
  const bigTime = (m) => { const h = Math.floor(m / 60), r = m % 60; return `${h ? `<b>${h}</b><i>시간</i>` : ""}${r || !h ? `<b>${r}</b><i>분</i>` : ""}`; };
  // 맨 위: 기간(앞뒤로 넘기기) + 총 시간 + 곡선
  function flowTop(start, end, nav, prevOff, nextOff, total, curve) {
    return `<div class="fl-top"><span>${mdKo(start)} – ${mdKo(end)}</span>
        <button type="button" class="fl-n" data-${nav}="${nav === "mo" ? -4 : -1}" ${prevOff ? "disabled" : ""} aria-label="이전">${svgP('<path d="M15 5l-7 7 7 7"/>')}</button>
        <button type="button" class="fl-n" data-${nav}="${nav === "mo" ? 4 : 1}" ${nextOff ? "disabled" : ""} aria-label="다음">${svgP('<path d="M9 5l7 7-7 7"/>')}</button></div>
      <div class="fl-sum">${bigTime(total)}</div>${curve}`;
  }
  // ⏰ 하루 시간에 다 안 들어가는 거리는 억지로 넣지 않고 알려 줘요 (engine.js cuts)
  function cutNote(Ws) {
    const big = (x) => Ws.map((w) => (w.cuts || {})[x]).filter((r) => r && r.want - r.got >= r.want * 0.05).sort((a, b) => b.want - a.want || b.got - a.got)[0]; // 보통 주(테스트·회복 주 말고)로 보여줘요
    const n = (x, v) => (x === "swim" ? (Math.round(v / 100) * 100).toLocaleString() : Math.round(v));
    const L = ["swim", "run"].map((x) => [x, big(x)]).filter(([, c]) => c).map(([x, c]) => `<span style="white-space:nowrap">${DISC[x].name} ${n(x, c.want)} → ${n(x, c.got)}${x === "swim" ? "m" : "km"}</span>`);
    return L.length ? `<p class="fl-cut">고른 시간에 맞춰 한 주 ${L.join(", ")}로 줄였어요. 더 하려면 요일이나 시간을 늘려 주세요.</p>` : "";
  }
  // 훈련량 곡선: pts = [{ v: 분, l: 아래 글자, race }] — 0분부터 실제 비율로 그려요
  function flowCurve(pts) {
    const W = 350, H = innerHeight < 720 ? 40 : 112, n = pts.length, mx = Math.max(...pts.map((q) => q.v), 1), pad = 9;
    const X = (i) => pad + (n > 1 ? (i / (n - 1)) * (W - pad * 2) : 0), Y = (v) => 12 + (1 - v / mx) * (H - 22);
    let d = `M${X(0).toFixed(1)} ${Y(pts[0].v).toFixed(1)}`;
    for (let i = 1; i < n; i++) { const a = ((X(i) + X(i - 1)) / 2).toFixed(1); d += ` C${a} ${Y(pts[i - 1].v).toFixed(1)} ${a} ${Y(pts[i].v).toFixed(1)} ${X(i).toFixed(1)} ${Y(pts[i].v).toFixed(1)}`; }
    const top = pts.map((q) => q.v).lastIndexOf(mx), small = n > 8;
    return `<svg class="fl-c" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="훈련량 흐름: ${esc(pts.filter((q) => q.v).map((q) => `${q.l} ${E.minLabel(q.v)}`).join(", "))}">
      <defs><linearGradient id="flG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b82f6" stop-opacity=".5"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} V${H} H${X(0)}Z" fill="url(#flG)"/><path d="${d}" fill="none" stroke="#60a5fa" stroke-width="3" stroke-linecap="round"/>
      ${pts.map((q, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="${i === top ? 6.5 : small ? 3.4 : 4.3}" fill="${q.race ? "#ef4444" : i === top ? "#fff" : "#60a5fa"}" stroke="var(--bg)" stroke-width="2.5"/>`).join("")}
      ${pts.map((q, i) => (q.race ? `<path d="M6 21V4.500M6 5c2-1.200 4-1.200 6 0s4 1.200 6 0v8.500c-2 1.200-4 1.200-6 0s-4-1.200-6 0" transform="translate(${Math.min(Math.max(X(i) - 7, 0), W - 14).toFixed(1)} ${H + 3}) scale(.62)" fill="none" stroke="#f87171" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : q.l && (!small || i % 4 === 0) ? `<text x="${X(i).toFixed(1)}" y="${H + 15}" text-anchor="${i === 0 && !small && n < 7 ? "start" : i === n - 1 ? (n < 7 || small ? "end" : "middle") : i === 0 && small ? "start" : "middle"}" ${i === 0 && n < 7 ? `dx="${-pad}"` : i === n - 1 && (n < 7 || small) ? `dx="${pad}"` : ""} font-size="11.5" font-weight="600" fill="var(--faint)">${esc(q.l)}</text>` : "")).join("")}</svg>`;
  }
  // 쉬운 말로 이 주가 어떤 주인지 (회복·대회·조정이 아니면 앞 주와 훈련량을 비교)
  function wkWord(W, list) {
    if (W.races.length) return "대회";
    if (W.recovery) return "회복";
    if (W.key === "taper" || W.key === "race") return "조정";
    if (W.key === "trans") return "가볍게";
    if (W.i === 0) return "적응";
    const prev = plan.week(W.i - 1).total;
    if (W.total > prev * 1.03) return W.total === Math.max(...list.map((x) => x.total)) ? "최대" : "늘리기";
    return W.total < prev * 0.97 ? "줄이기" : "유지";
  }
  // openSess = "주:요일" 또는 "주:요일:순서"(하루 2번) — 언제나 훈련 하나만 펼쳐요
  const openAt = (wi) => { const [w, d, n] = String(openSess || "").split(":"); return openSess && +w === wi ? { d: +d, n: +(n || 0) } : { d: -1, n: 0 }; };
  const flOpen = (W, o, tabs) => {
    const ss = W.sessions.filter((s) => s.day === o.d), s = ss[o.n] || ss[0]; if (!s) return "";
    return `<div class="sess-inline">${tabs && ss.length > 1 ? `<div class="fl-two">${ss.map((x, k) => `<button type="button" class="${x === s ? "on" : ""}" data-sess="${W.i}:${o.d}:${k}">${flIco(x)}${esc([slotT(x), x.disc === "brick" ? "이어하기" : DISC[x.disc].name].filter(Boolean).join(" "))}</button>`).join("")}</div>` : ""}${sessionCard(s, W.start)}</div>`;
  };
  // 한 주 = 한 줄 (요일마다 종목 아이콘 · 강도 색). 요일을 누르면 바로 아래에 그날 훈련 하나만 펼쳐요
  function flowWeek(W, list) {
    const o = openAt(W.i), openDay = o.d;
    const cells = DAY.map((dn, k) => {
      const ss = W.sessions.filter((s) => s.day === k);
      return ss.length ? `<button type="button" class="${k === openDay ? "on" : ""}" data-sess="${k === openDay ? openSess : `${W.i}:${k}`}" aria-expanded="${k === openDay}" aria-label="${W.i + 1}주 ${dn}요일 ${esc(ss.map((s) => `${bareT(s)}${s.minutes ? ` ${s.minutes}분` : ""}`).join(", "))}">${ss.slice(0, 2).map(flIco).join("")}</button>` : "<span></span>";
    }).join("");
    return `<div class="fl-w"><div class="fl-l"><b>${W.i + 1}주</b><small>${wkWord(W, list)}</small></div><div class="fl-d">${cells}</div><span class="fl-m">${E.minLabel(W.total).replace("시간 ", "시간<wbr> ")}</span></div>${openDay >= 0 ? flOpen(W, o, true) : ""}`;
  }
  const flDow = `<div class="fl-w fl-dow" aria-hidden="true"><div></div><div class="fl-d">${DAY.map((x) => `<span>${x}</span>`).join("")}</div><span class="fl-m"></span></div>`;
  // 주간 탭의 하루 한 줄
  function flowDay(s, W) {
    const n = W.sessions.filter((x) => x.day === s.day).indexOf(s), o = openAt(W.i), key = `${W.i}:${s.day}:${n}`, open = o.d === s.day && o.n === n, d = addDays(W.start, s.day);
    return `<button type="button" class="fl-s${open ? " on" : ""}" data-sess="${key}" aria-expanded="${open}"><span class="wr-d">${n ? "" : `<small>${DAY[s.day]}</small><b>${d.getDate()}</b>`}</span>${flIco(s)}<span class="wr-b"><b>${esc(bareT(s))}</b>${TS.ui.subLine([slotT(s), s.type === "Race" ? "대회" : `${s.disc === "brick" ? "이어하기" : DISC[s.disc].name} ${s.minutes ? rangeTxt(s) : ""}`.trim(), ["", "아주 가볍게", "편하게", "조금 숨차게", "힘들게", "아주 힘들게"][TS.strOf(s.steps) ? 0 : s.lvl]].filter(Boolean).join(" · "), !!TS.strOf(s.steps))}</span><i class="fl-ch">${svgP('<path d="M6 9l6 6 6-6"/>')}</i></button>${open ? flOpen(W, o) : ""}`;
  }
  // ⚖️ 강도 칸: Z1~Z5 막대(보고 있는 기간 · 목표) + 비율 막대(처음부터 열려 있고 '조절'을 누르면 접혀요) → '바꾸기'를 누르면 계획·달력이 새 비율로
  let ratioDraft = null, ratioOpen = true;
  const ratioTxt = (v) => `쉬운 훈련 <b>${v}</b> · 힘든 훈련 <b>${100 - v}</b>`;
  const addZ = (L) => L.reduce((a, z) => a.map((x, i) => x + z[i]), [0, 0, 0, 0, 0]), zMin = (z) => z.reduce((a, b) => a + b, 0);
  const wkZ = (W) => W.zones || (TS.mix ? addZ(W.sessions.filter((s) => s.type !== "Race").map(TS.mix.zonesOf)) : [0, 0, 0, 0, 0]);
  const aimZ = (Ws) => { const L = Ws.filter((W) => W.zoneTo); return L.length ? addZ(L.map((W) => W.zoneTo.map((v) => (v * zMin(W.zones)) / 100))) : null; };
  const ratioName = () => (planTab === "week" ? (weekIdx ? `${weekIdx + 1}주` : "이번 주") : planTab === "month" ? "4주" : "3개월");
  function ratioBars(Ws, v) { // v: 조절 중인 쉬운 훈련 % → 목표 막대가 바로 따라 움직여요
    const to = v && mixPhil(profile) ? TS.mix.recOf(profile, v) : aimZ(Ws);
    return window.ZONE.zRows([{ n: ratioName(), z: addZ(Ws.map(wkZ)), on: 1 }].concat(to ? [{ n: "목표", z: to }] : []));
  }
  let ratioWs = [];
  function ratioCtl(Ws) {
    ratioWs = Ws;
    const mix = mixPhil(profile), to = mix ? aimZ(Ws) : null, rec = recLow(profile), now = Math.round((TS.mix.lowOf(addZ(Ws.map(wkZ))) / Math.max(1, zMin(addZ(Ws.map(wkZ))))) * 100);
    const cur = mix ? (profile.mixLow ? +profile.mixLow : rec) : (Ws[0] && Ws[0].lowTarget) || 80, v = ratioDraft || cur;
    const word = Ws.length === 1 && mix && !to ? (Ws[0].recovery ? "회복 주" : Ws[0].races.length || Ws[0].key === "race" ? "대회 주" : Ws[0].key === "taper" ? "조정기" : Ws[0].comeback ? "복귀 주" : "") : "";
    return `<div class="fl-int"><div class="spread"><b>강도${word ? `<small>${word}</small>` : ""}</b><span id="ratioVal">${ratioTxt(ratioDraft || now)}</span></div>
      <div id="ratioBars">${ratioBars(Ws, ratioDraft)}</div>
      ${mix && isMaf(profile) ? `<div class="fl-adj">${window.ZONE.zKey()}<span>${plan && plan.ctx && plan.ctx.H && plan.ctx.H.maf ? `심박 ${plan.ctx.H.maf}까지` : "심박 상한"}</span></div>` : `<button type="button" class="fl-adj${ratioOpen ? " op" : ""}" data-ratioopen="1" aria-expanded="${ratioOpen}">${window.ZONE.zKey()}<span>조절${svgP('<path d="M6 9l6 6 6-6"/>')}</span></button>`}
      ${ratioOpen && !(mix && isMaf(profile)) ? `<div class="fl-rg"><input type="range" id="ratioRange" min="0" max="100" step="1" value="${v}" style="--v:${v / 100}" aria-label="쉬운 훈련 비율" />
      ${Math.abs(v - rec) >= 1 ? `<button type="button" class="fl-rec" data-ratio="${rec}">추천은 ${rec}:${100 - rec}</button>` : ""}
      ${Math.abs(v - cur) < 1 ? "" : `<button type="button" class="primary" data-ratioapply="1">${v}:${100 - v}${[0, 3, 6].includes((100 - v) % 10) ? "으로" : "로"} 바꾸기</button>`}</div>` : ""}</div>`;
  }
  // 종목이 여럿이면 종목마다 막대
  const discBars = (Ws) => { const by = {}; Ws.forEach((W) => Object.entries(W.zonesBy || {}).forEach(([d, z]) => { by[d] = by[d] ? addZ([by[d], z]) : z; })); const k = ["swim", "bike", "run", "brick"].filter((d) => by[d] && zMin(by[d]) > 0); return k.length > 1 ? `<div class="zr-d">${window.ZONE.zRows(k.map((d) => ({ n: d === "brick" ? "이어하기" : DISC[d].name, z: by[d], on: 1 })))}</div>` : ""; };
  async function applyRatio(btn) {
    const v = ratioDraft;
    if (!v || !profile) return;
    btn.disabled = true;
    const p = clone(profile);
    const mix = mixPhil(p), rec = recLow(p);
    if (mix) { if (Math.abs(v - rec) < 1) delete p.mixLow; else p.mixLow = v; } else p.lowPct = String(v);
    // 레벨 4~6은 기본으로 고강도 상한이 있어요 → 직접 상한보다 센 비율을 고르면 그 비율 그대로 써요
    const L = E.levelOf(p);
    if (!mix && L && L.lv >= 4 && L.lv <= 6) p.allowHi = 100 - v > E.LEVEL_HI_MAX[L.lv];
    p.bySport = p.bySport || {};
    if (p.sport) p.bySport[p.sport] = pickSport(p);
    await saveProfile(p);
    setProfile(p);
    ratioDraft = null;
    plan = E.buildPlan(profile);
    renderPlan();
    // 달력은 설정이 바뀌면 자동으로 새 계획에 맞춰져요 (setProfile → scheduleSync)
    { const Z = mix ? Math.round(100 - (TS.mix.lowOf(addZ([0, 1, 2, 3].map((i) => wkZ(plan.week(i))))) / Math.max(1, zMin(addZ([0, 1, 2, 3].map((i) => wkZ(plan.week(i))))))) * 100) : 0; if (mix && v < rec && 100 - v - Z > 4) { toastP(`다치지 않게 힘든 훈련은 ${Z}%까지만 넣었어요`); return; } }
    toastP(L && L.lv <= 3 && 100 - v > E.LEVEL_HI_MAX[L.lv] ? `레벨 ${L.lv}이라 힘든 훈련은 ${E.LEVEL_HI_MAX[L.lv]}%까지만 넣었어요` : `강도 비율 ${v}:${100 - v} 적용했어요`);
  }
  function distBar(low, W) {
    const tg = (W && W.lowTarget) || 80;
    const easyWk = W && (W.recovery || W.key === "trans" || (W.comeback && W.comeback.easy));
    const tapWk = W && ["taper", "race"].includes(W.key);
    const ok = Math.abs(low - tg) <= 2;
    // 왜 설정한 비율과 다른지 꼭 설명해요
    const why = [];
    if (plan && plan.ctx && plan.ctx.phil === "maf") why.push("지금 훈련 방식이 MAF(심박 낮게 유지)라 기초기에는 저강도 100%로 짜요. 다른 강도도 넣으려면 아래 ‘목표 맞춤으로 바꾸기’를 누르세요");
    if (tapWk) why.push(`조정기라 운동량은 줄이고(평소의 50~90%) 고강도는 ${100 - tg}%만 넣었어요 — 레이스 페이스 감각은 유지하고 피로는 빼는 시기예요`);
    else if (W && W.levelCap && plan && plan.level) why.push(`레벨 ${plan.level.lv}(${plan.level.name})이라 고강도를 최대 ${100 - tg}%까지만 넣었어요 (설정 ${W.userLow}:${100 - W.userLow}). 몸이 적응해 레벨이 오르면 설정한 비율에 가까워져요`);
    if (W && W.comeback) why.push(`복귀 ${W.comeback.k}/${W.comeback.n}주차라 ${W.comeback.easy ? "강한 훈련 없이" : "가벼운 질 훈련 1회만"} 넣었어요`);
    const msg = ok ? `✓ 이번 주 목표 비율(${tg}:${100 - tg})에 맞췄어요`
      : low > tg ? (easyWk ? (W.recovery ? "회복 주라 쉬운 강도로만 짰어요 — 쌓인 피로를 빼고 다음 주에 다시 비율대로 해요" : "전환기·복귀 초기라 쉬운 강도로만 짰어요") : "거리 목표가 없는 종목은 시간 기준이라 조금 차이가 날 수 있어요")
      : `고강도 비중이 목표(${100 - tg}%)보다 높은 주예요 — 쉬운 날은 꼭 쉽게`;
    const fv = (x, v) => (x === "swim" ? `${(Math.round(v / 50) * 50).toLocaleString()}m` : `${Math.round(v * 10) / 10}km`);
    const rv = (x, r, v) => (r.min ? minLabel(Math.round(v)) : fv(x, v)); // 자전거는 시간
    const rows = W && W.ratio ? Object.entries(W.ratio).map(([x, r]) => `<div class="ratio-row"><span>${/^(swim|bike|run)$/.test(x) ? TS.ui.em(x) : ""} ${E.DISC[x].name} ${rv(x, r, r.total)}</span>
        <span><b style="color:#16a34a">저강도 ${rv(x, r, r.total - r.hi)}</b> · <b style="color:#ea580c">고강도 ${rv(x, r, r.hi)}</b> <span class="hint">${r.n ? `(질 훈련 ${r.n}회에 나눠서)` : ""}</span></span></div>`).join("") : "";
    return `<div class="spread" style="font-size:13px;margin-bottom:4px"><span>저강도 <b>${low}%</b></span><span class="hint">목표 ${tg} : ${100 - tg}${W && W.byDist ? " · 거리 기준" : " · 시간 기준"}</span><span>중·고강도 <b>${100 - low}%</b></span></div>
      <div class="progress" style="height:10px;background:#fde68a;position:relative"><i style="width:${low}%;background:linear-gradient(90deg,#16a34a,#4ade80)"></i>
        <span style="position:absolute;left:${tg}%;top:-3px;bottom:-3px;width:2px;background:#0f172a" title="목표"></span></div>
      ${rows ? `<div class="ratio-box">${rows}</div>` : ""}
      <p class="hint" style="margin:6px 0 0">${msg}</p>${why.map((w) => `<p class="note" style="margin:6px 0 0;font-size:13px">${esc(w)}</p>`).join("")}${plan && plan.ctx && plan.ctx.phil === "maf" ? `<button type="button" class="primary pill" data-setphil="polarized" style="margin-top:6px">목표 맞춤으로 바꾸기</button>` : ""}`;
  }

  // ❓ 수영 용어 쉬운 설명 (CSS · z1~z5 · @간격 · 드릴·킥·풀 등)
  function swimGuide() {
    if (!profile || !discsOf(profile.sport).includes("swim")) return "";
    const S = E.swimInfo ? E.swimInfo(profile) : null;
    const css = S && S.css ? `${Math.floor(S.css / 60)}:${String(Math.round(S.css % 60)).padStart(2, "0")}/100m` : "";
    const rows = [
      ["CSS", `'지치지 않고 오래 유지할 수 있는 가장 빠른 페이스'예요 (100m당 시간). 400m·200m 기록으로 계산해요.${css ? ` 내 CSS: <b>${css}</b>` : " 문진표에서 수영 100m 기록을 고르면 계산돼요."}`],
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
    return `<details class="card" style="padding:12px"><summary><b>수영 CSS · z · @ 가 뭐예요?</b> <span class="hint">눌러서 보기</span></summary>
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
    return `<details class="card" style="padding:12px"><summary><b>달리기 E · M · T · I · R 이 뭐예요?</b> <span class="hint">눌러서 보기</span></summary>
      <div style="display:grid;gap:8px;margin-top:10px">${rows.map(([k, n, d]) => `<div><b>${k} = ${n}</b>${k !== "RPE" ? P(k) : ""}<br><span class="hint">${d}</span></div>`).join("")}
      ${R ? "" : '<p class="hint" style="margin:0">문진표에서 달리기 페이스를 고르면 내 페이스(분/km)도 같이 보여요.</p>'}</div></details>`;
  }
  function renderWeekTab() {
    const W = plan.week(weekIdx), byDay = DAY.map((l, k) => ({ l, v: W.sessions.filter((s) => s.day === k).reduce((a, s) => a + (s.minutes || 0), 0), race: W.sessions.some((s) => s.day === k && s.type === "Race") }));
    const rows = W.sessions.map((s) => flowDay(s, W)).join("") || '<p class="hint">훈련 요일이 없어요.</p>';
    return { top: flowTop(W.start, addDays(W.start, 6), "wk", weekIdx === 0, weekIdx >= 51, W.total, flowCurve(byDay)) + cutNote([W]), Ws: [W], add: `${weekIdx}:1`, cta: weekIdx === 0 ? "달력에 이번 주 넣기" : "달력에 이 주 넣기",
      list: `${W.prep && W.prep.advice ? W.prep.advice.map((a) => `<details class="prep-box"><summary><b>${TS.tic("flag")}${esc(a.stage)}</b> <span class="hint">코치 안내 보기</span></summary><p style="margin:8px 0 0;font-weight:700">${esc(a.title.replace(/^🏁\s*/, ""))}</p><ul>${a.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>`).join("") : ""}
      <div class="fl-list">${rows}</div>
      <details class="card plan-more">
        <summary>이번 주 강도·양 기준${plan.level && weekIdx === 0 ? " · 내 레벨" : ""}</summary>
        <div style="margin-top:12px">
          <p class="hint" style="margin:0 0 10px;line-height:1.6"><b>${esc(W.phase.name)}</b> — ${esc(W.phase.desc)}</p>
          ${W.zones ? discBars([W]) : distBar(W.lowPct, W)}
          ${W.tss && plan.pmc ? (() => { const pw = plan.pmc(weekIdx + 1).weeks[weekIdx]; return `<p class="hint" style="margin:10px 0 0">이번 주 훈련 부하 약 <b>${W.tss} TSS</b> · 주말 예상 체력 CTL <b>${Math.round(pw.ctl)}</b> (${pw.ramp >= 0 ? "+" : ""}${pw.ramp.toFixed(1)}) · 컨디션 TSB <b>${pw.tsb >= 0 ? "+" : ""}${Math.round(pw.tsb)}</b></p>`; })() : ""}
          ${W.notes.length ? `<h3 style="margin:14px 0 4px">이번 주 강도·양 기준</h3><ul style="margin:0;padding-left:18px;line-height:1.7;font-size:14px">${W.notes.map((x) => `<li>${esc(x.replace(/^[^\wㄱ-힣'"‘“(]+/, ""))}</li>`).join("")}</ul>` : ""}
          ${plan.level && weekIdx === 0 ? `<div style="margin-top:14px">${levelCard(plan.level)}</div>` : ""}
          ${paceGuide()}
          ${swimGuide()}
        </div>
      </details>` };
  }

  const wkPts = (list) => list.map((w) => ({ v: w.total, l: `${w.i + 1}주`, race: !!w.races.length }));
  function renderMonthTab() {
    const weeks = [0, 1, 2, 3].map((k) => monthIdx + k).filter((i) => i < 52).map((i) => plan.week(i));
    return { top: flowTop(weeks[0].start, addDays(weeks[weeks.length - 1].start, 6), "mo", monthIdx === 0, monthIdx + 4 >= 52, weeks.reduce((a, w) => a + w.total, 0), flowCurve(wkPts(weeks))) + cutNote(weeks),
      Ws: weeks, add: `${monthIdx}:4`, cta: "달력에 4주 넣기", list: `<div class="fl-list">${flDow}${weeks.map((w) => flowWeek(w, weeks)).join("")}</div>` };
  }

  // 🗓️ 3개월(13주)
  function renderQuarterTab() {
    const first = qIdx * 13, all = [];
    for (let i = first; i < Math.min(52, first + 13); i++) all.push(plan.week(i));
    const totMin = all.reduce((a, w) => a + w.total, 0), maxT = Math.max(...all.map((w) => w.total), 1);
    const fv = (x, v) => (x === "swim" ? `${(Math.round(v / 100) * 100).toLocaleString()}m` : x === "bike" ? minLabel(Math.round(v)) : `${Math.round(v)}km`); // 자전거는 시간
    const disc = {}; // 종목별 3개월 거리 · 저강도/고강도
    all.forEach((w) => Object.entries(w.ratio || {}).forEach(([x, r]) => { if (x === "bike" && !r.min) return; const d = disc[x] = disc[x] || { total: 0, hi: 0 }; d.total += r.total; d.hi += r.hi; }));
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
      const rc = m.some((w) => w.races.length) ? " · 대회 있음" : m.some((w) => w.key === "taper") ? " · 조정기" : "";
      return `<b>${esc(ks.join(" → "))}</b>${rc}<br><span class="hint">중점: ${esc(ph.focus || "")}</span>`;
    };
    return { top: flowTop(all[0].start, addDays(all[all.length - 1].start, 6), "q", qIdx === 0, qIdx >= 3, totMin, flowCurve(wkPts(all))),
      Ws: all, add: `${first}:${all.length}`, cta: "달력에 3개월 넣기",
      list: `${months.map((m, mi) => `<div class="fl-list">${flDow.replace("<div></div>", `<div class="fl-mo">${mi + 1}개월</div>`)}${m.map((w) => flowWeek(w, all)).join("")}</div>`).join("")}
      <details class="card plan-more"><summary>3개월 자세한 숫자</summary><div style="margin-top:12px">
        ${all[0].zones ? discBars(all) : `<div class="spread" style="font-size:13px"><span>3개월 저강도 <b>${lowAvg}%</b> : 고강도 <b>${100 - lowAvg}%</b></span><span class="hint">목표 ${tg}:${100 - tg}</span></div>
        ${lowTrn != null && lowTrn !== lowAvg ? `<p class="hint" style="margin:2px 0 0">훈련 주(${trn.length}주)만 보면 저강도 <b>${lowTrn}%</b> : 고강도 <b>${100 - lowTrn}%</b> — 회복·대회·전환 주는 쉬운 강도만 해서 전체 평균이 조금 높아요</p>` : ""}
        <div class="progress" style="height:8px;background:#fde68a;position:relative;margin:4px 0 8px"><i style="width:${lowAvg}%;background:linear-gradient(90deg,#16a34a,#4ade80)"></i><span style="position:absolute;left:${tg}%;top:-3px;bottom:-3px;width:2px;background:#0f172a"></span></div>
        ${Object.keys(disc).length ? `<div class="ratio-box">${Object.entries(disc).map(([x, d]) => `<div class="ratio-row"><span>${/^(swim|bike|run)$/.test(x) ? TS.ui.em(x) : ""} ${E.DISC[x].name} ${fv(x, d.total)}</span><span><b style="color:#16a34a">저강도 ${fv(x, d.total - d.hi)}</b> · <b style="color:#ea580c">고강도 ${fv(x, d.hi)}</b> <span class="hint">(${Math.round((d.hi / Math.max(1, d.total)) * 100)}%)</span></span></div>`).join("")}</div>` : ""}`}
        <p class="hint" style="margin:8px 0 0">훈련 종류 ${types.size}가지 · 강한 훈련(Z4·Z5) ${hard.length}개 중 <b>${uniq}개 서로 다름</b>${races.length ? ` · ${races.map((o) => `${esc(o.r.name || o.r.event || "대회")}(${o.w.i + 1}주차)`).join(", ")}` : ""}</p>
        ${months.map((m, mi) => `<div style="margin-top:14px"><b style="font-size:14px">${mi + 1}개월째</b> <span class="hint">${m[0].i + 1}~${m[m.length - 1].i + 1}주차</span><p style="margin:4px 0;font-size:14px;line-height:1.6">${mGoal(m)}</p><p class="hint" style="margin:0">${prog(m)}</p></div>`).join("")}
      </div></details>` };
  }



  function renderPlan() {
    const p = profile, { ctx } = plan;
    const g = ctx.goal;
    if (planTab !== "week" && planTab !== "month" && planTab !== "quarter") planTab = "week";
    const T = { week: renderWeekTab, month: renderMonthTab, quarter: renderQuarterTab }[planTab]();
    $("planBody").innerHTML = `
      <div class="wz-top plan-hd"><h2>훈련 계획</h2><button type="button" id="planEdit" aria-label="계획 설정"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M18.500 7H20M4 17h1.500M11 17h9"/><circle cx="15.700" cy="7" r="2.500"/><circle cx="8.300" cy="17" r="2.500"/></svg></button><button type="button" id="planClose" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="seg">${[["week", "주간"], ["month", "월간"], ["quarter", "3개월"]].map(([k, l]) => `<button type="button" data-tab="${k}" class="${planTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
      ${T.top}
      ${ratioCtl(T.Ws)}
      ${p.holdSync ? '<div class="note" style="margin:12px 0 0">새 대회 일정이 아직 달력에 반영되지 않았어요. <button type="button" class="pill" data-syncnow="1">지금 반영</button></div>' : ""}
      ${T.list}
      ${p.detail === "quick" ? `<button type="button" class="fl-nudge" data-detail-go="1"><span><b>더 정확한 계획으로 바꾸기</b><small>지금은 빨리 끝내기로 만든 계획이에요 · 약 5분</small></span>${svgP('<path d="M9 6l6 6-6 6"/>')}</button>` : ""}
      ${cloudOk ? "" : `<div class="note" style="margin:12px 0 0">프로필이 지금은 이 기기에만 저장됐어요. 로그인하고 인터넷이 연결되면 다른 기기에서도 보여요.</div>`}
      <details class="fl-safe"><summary>안전 안내</summary><div style="margin-top:8px;line-height:1.6">이 계획은 운동 참고용이며 의료 조언이 아니에요. 가슴 통증·어지러움·숨이 비정상적으로 차거나 관절이 아프면 <b>바로 멈추고</b> 쉬거나 전문가와 상의하세요. 처음 운동하거나 지병이 있으면 먼저 의사와 상의하세요.</div></details>
      <div class="fl-cta"><button type="button" class="primary" data-add="${T.add}">${T.cta}</button></div>`;
    $("planClose").onclick = closePlan;
    $("planEdit").onclick = () => { closePlan(); openWizard(1); };
  }
  $("planBody").addEventListener("click", async (e) => {
    const el = e.target.closest("[data-planhi],[data-tab],[data-wk],[data-mo],[data-q],[data-sess],[data-add],[data-ratio],[data-ratioopen],[data-ratioapply],[data-goaledit],[data-syncnow],[data-benv],[data-renv],[data-lvtable],[data-setphil]");
    if (!el) return;
    const d = el.dataset;
    if (d.sess !== undefined) { // 📋 요일 한 줄 탭 → 그 하루만 펼침/접기 (한 번에 하나). 탭 이동 없이 제자리에서.
      openSess = openSess === d.sess && !el.closest(".fl-two") ? null : d.sess;
      const ov = $("planOv"), y = ov.scrollTop, t0 = el.getBoundingClientRect().top; renderPlan(); ov.scrollTop = y;
      const now = ov.querySelector(el.closest(".fl-two") ? `.fl-two [data-sess="${d.sess}"]` : `[data-sess="${d.sess}"]`) || ov.querySelector(`[data-sess^="${d.sess.split(":").slice(0, 2).join(":")}"]`); if (now) ov.scrollTop += now.getBoundingClientRect().top - t0; // 위쪽이 접혀도 누른 줄은 그 자리에
      return;
    }
    if (d.ratio) { ratioDraft = +d.ratio; const y = $("planOv").scrollTop; renderPlan(); $("planOv").scrollTop = y; return; }
    if (d.ratioopen) { ratioOpen = !ratioOpen; if (!ratioOpen) ratioDraft = null; const y = $("planOv").scrollTop; renderPlan(); $("planOv").scrollTop = y; return; }
    if (d.ratioapply) { applyRatio(el); return; }
    if (d.goaledit) { openGoal(() => openPlan(true)); return; }
    if (d.lvtable) { openLevel(); return; }
    if (d.setphil) { updateProfile({ philosophy: d.setphil }).then(() => { plan = E.buildPlan(profile); renderPlan(); toastP("목표 맞춤으로 바꿨어요"); }); return; }
    if (d.benv) { setBikeEnv(d.benv).then(() => { plan = E.buildPlan(profile); renderPlan(); }); return; }
    if (d.renv) { setBikeEnv(d.renv, "run").then(() => { plan = E.buildPlan(profile); renderPlan(); }); return; }
    if (d.syncnow) { el.disabled = true; applyPlanToCalendar().then(async (n) => { const p = clone(profile); delete p.holdSync; await saveProfile(p); profile = p; toastP("대회에 맞춰 달력을 바꿨어요"); TS.reload(); renderPlan(); }); return; }
    if (d.planhi !== undefined) { // 강도 올리기 / 천천히 → 계획을 다시 짜고 달력도 바꿔요 (화면 안에 그대로)
      const want = d.planhi === "1";
      if (!!profile.allowHi === want) return;
      if (want && !await TS.ask(plan.level.lv <= 3 ? "레벨 1~3에서 Z4·Z5를 넣으면 부상·과로 위험이 커요. 그래도 넣을까요?" : "설정한 비율대로 강도를 올릴까요? 피곤하거나 아픈 곳이 생기면 다시 '천천히'로 돌려 주세요.", "올리기", "취소")) return;
      const ov = $("planOv"), keepY = ov.scrollTop;
      await updateProfile({ allowHi: want });
      plan = E.buildPlan(profile);
      const n = await addToCalendar(0, savedCalWeeks() || 8, el, true, true);
      renderPlan(); ov.scrollTop = keepY;
      toastP(want ? "강도를 올린 계획으로 바꿨어요" : "천천히 올리는 계획으로 바꿨어요");
      void n; return;
    }
    if (d.tab) { if ((d.tab === "year" || d.tab === "quarter") && TS.plan && !TS.plan.can("yearPlan")) return; planTab = d.tab; openSess = null; } // 💎 유료 전환 시 잠금 (지금은 무료) · 탭 바꾸면 펼친 요일 접기
    else if (d.wk) { weekIdx = Math.max(0, Math.min(51, weekIdx + +d.wk)); openSess = null; }
    else if (d.q) qIdx = Math.max(0, Math.min(3, qIdx + +d.q));
    else if (d.mo) monthIdx = Math.max(0, Math.min(48, monthIdx + +d.mo));
    else if (d.add) { const [i, c] = d.add.split(":").map(Number); addToCalendar(i, c, el); return; }
    const ov = $("planOv"), keepY = ov.scrollTop;
    renderPlan();
    ov.scrollTop = keepY;
  });

  $("planBody").addEventListener("input", (e) => { // 슬라이더 움직이면 숫자만 바로 바꾸기
    if (e.target.id !== "ratioRange") return;
    const L = E.levelOf(profile), lo = mixPhil(profile) && L && L.lv <= 3 ? 100 - E.LEVEL_HI_MAX[L.lv] : 50; // 50~95 사이만 (레벨 1~3은 힘든 훈련 5·8·10%까지)
    const rec = recLow(profile), at = +e.target.value; // 5씩 움직이고, 추천값 근처에서는 추천값에 붙어요
    ratioDraft = Math.max(lo, Math.min(Math.max(95, rec), Math.abs(at - rec) <= 2 ? rec : Math.round(at / 5) * 5)); e.target.value = ratioDraft; $("ratioBars").innerHTML = ratioBars(ratioWs, ratioDraft);
    e.target.style.setProperty("--v", ratioDraft / 100);
    $("ratioVal").innerHTML = ratioTxt(ratioDraft);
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
  function savedCalWeeks() { if (profile && +profile.calWeeks) return +profile.calWeeks; try { return +localStorage.getItem(calWeeksKey()) || 0; } catch (e) { return 0; } } // 계정에 적힌 기간이 먼저 (휴대폰마다 다르지 않게)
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
    }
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
    const { error } = await db.from(TS.TABLE).insert(rows); // 먼저 넣고 → 들어갔으면 예전 걸 지워요 (실패해도 달력이 비지 않게)
    const { error: e2 } = !error && del.length ? await db.from(TS.TABLE).delete().in("id", del.map((x) => x.id)) : { error: null };
    btn.disabled = false;
    if (error) { alert(TS.explainError(error).replace(/<[^>]+>/g, "")); return; }
    try { localStorage.setItem(calWeeksKey(), String(last - first + 1)); } catch (e) { /* 무시 */ }
    if (profile) { profile.calWeeks = last - first + 1; saveProfile(profile).catch(() => {}); }
    if (e2) scheduleSync(); else setDirty(0); // 예전 걸 못 지웠으면 잠시 뒤 다시 맞춰요
    if (stay) { TS.reload && TS.reload(); return rows.length; } // A안·B안 바꾸기: 계획 화면 안에 그대로 있어요
    if (TS.haptic) TS.haptic("ok");
    closePlan();
    TS.setWeek(plan.week(first).start);
    if (TS.showTab) TS.showTab("plan");
    if (TS.remind) setTimeout(() => TS.remind.offer(), 700); // ⏰ 처음 넣었을 때 한 번만: 훈련 있는 날 알려 드릴까요?
  }

  // 다른 화면(심박 존 계산기 등)에서 프로필 일부만 바꿔 저장
  async function updateProfile(patch) {
    if (!profile) return;
    await pullProfile().catch(() => {}); // 다른 휴대폰에서 바꾼 게 있으면 먼저 받고, 그 위에 고쳐요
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
  // ⚙️ 앱 설정 '내 정보': 지금 값(글자)과, 그 질문만 열기
  const LVQ = ["lv_swim", "lv_bike", "lv_run", "rec"];
  TS.myInfo = () => {
    if (!profile) return null;
    const p = profile, L = E.levelOf(p), d = (p.days || []).slice().sort((a, b) => a - b);
    return { sex: p.sex === "f" ? "여성" : p.sex === "m" ? "남성" : "", age: p.age ? `${p.age}세` : "", height: p.height ? `${p.height}cm` : "", weight: p.weight ? `${p.weight}kg` : "",
      level: L ? `레벨 ${L.lv} ${L.name}` : "", days: d.length === 7 ? "매일" : d.map((i) => "월화수목금토일"[i]).join("·"), hr: num(p.maxHr) ? `최대 ${num(p.maxHr)}` : "나이로 어림", phil: (PHIL_SHORT[p.philosophy] || PHIL_SHORT.polarized) };
  };
  const PHIL_SHORT = { polarized: "목표 맞춤", norwegian: "노르웨이", maf: "MAF" };
  TS.editInfo = (k, end) => openWizard(0, null, { level: LVQ, days: ["dayopts", "vol"] }[k] || [k], end);
  TS.openQuick = () => openWizard(0, null, QUICK); // 문진표 간단하게 작성하기 (아직 문진표가 없으면 전체 문진표가 열려요)
  TS.refreshPlan = () => { if ($("planOv") && $("planOv").classList.contains("show") && plan) renderPlan(); };
  Object.assign(TS, { getProfile: () => profile, openWizard, openPlan, openGoal, pullProfile, isProfileCloud: () => cloudOk, discsOf, updateProfile, openRaceAdd, removeRace, setBikeEnv, openLevel });
  // 오른쪽 위 종목 버튼: 종목만 바꾸고 바로 스케줄 보기 (문진표는 '설정'에서만)
  function openSportQuick() {
    if (!profile) { openWizard(0); return; }
    let d = $("sportDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "sportDlg"; document.body.appendChild(d); }
    d.innerHTML = `<div style="padding:18px;display:grid;gap:12px">
      <div class="spread"><h2 style="margin:0">종목 바꾸기</h2><button type="button" data-sq="close" class="wide-x" aria-label="닫기">✕</button></div>
      <p class="hint" style="margin:0">종목을 누르면 홈이 바로 그 종목으로 바뀌어요. 문진표는 종목마다 따로 저장돼서, 각 종목의 <b>문진표</b>를 누르면 그 종목 것만 고칠 수 있어요.</p>
      <div class="sport-grid">${Object.entries(SPORTS).map(([n, s]) => `<div class="sq-cell"><button type="button" class="sport-card${profile.sport === n ? " selected" : ""}" data-sq="${n}">
          <span class="ico">${TS.ic({ 수영: "swim", 자전거: "bike", 육상: "run", 철인3종: "tri" }[n])}</span><span class="nm">${n}</span><span class="ds">${profile.sport === n ? "✓ 지금 종목" : hasSaved(n) ? "설정 저장됨" : "설정 전"}</span></button>
          <button type="button" class="pill" data-sqset="${n}">${n} 문진표</button></div>`).join("")}</div>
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
      toastP(`${josa(v, "으로", "로")} 바꿨어요`);
    };
    d.showModal();
  }
  if ($("sportBtn")) $("sportBtn").onclick = openSportQuick; // 홈 상단 종목 버튼은 제거됨(없어도 안전)
  if ($("planBtn")) $("planBtn").onclick = openPlan;
  (async () => {
    const p = await loadProfile();
    if (p && p.sport && SPORTS[p.sport]) setProfile(p, true);
    else window.dispatchEvent(new Event("ts:profile")); // 문진표는 로그인한 뒤 (새 계정이면) 열어요 — 로그아웃 상태에서는 빈 화면
  })();
  // 로그인·로그아웃하면 그 사람의 프로필로 바꾸기
  let lastUid = null;
  window.addEventListener("ts:auth", async () => {
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : null;
    if (uid === lastUid) return;
    lastUid = uid;
    let p = await loadProfile();
    if (uid && !p && from === "error") { // 서버를 못 읽었을 뿐인데 새 계정인 줄 알고 문진표를 열지 않아요 → 잠시 뒤 다시
      setTimeout(() => { if (lastUid === uid) { lastUid = null; window.dispatchEvent(new Event("ts:auth")); } }, 4000);
      return;
    }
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
      setProfile(p, true);
      if (uid && (from === "local" || (from === "cloud" && !p.owner))) saveProfile(p); // 계정에 아직 없을 때만 올려요 (이미 있으면 다시 쓰지 않아요: 다른 휴대폰에서 바꾼 걸 덮어쓸 수 있어서)
      else if (uid) keepLocal(p, uid);
      if (uid && from === "error") setTimeout(() => pullProfile().catch(() => {}), 5000);
    } else if (uid) {
      setProfile(null); // 새 계정: 다른 사람 프로필 대신 빈 상태로 시작 → 문진표를 새로 써요
      setTimeout(() => openWizard(0), 300); // 처음 가입하면 문진표부터
      try { localStorage.removeItem(LS_KEY); localStorage.setItem(OWNER_KEY, uid); } catch (e) { /* 무시 */ }
    }
  });
})();
