// GPS 기록 (거리·페이스·시간 실시간 측정, km 구간 알림, 저장) + 직접 기록
(function () {
  const TS = window.TS;
  const { fmtDur, fmtPace, fmtKm, hav, iso } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const ov = $("trackerOv");
  const SP = TS.ACT_SPORTS;
  const VOICE_KEY = "training.voice";
  // 컴퓨터에서 테스트할 때: 주소 끝에 ?demo — 🔒 내 컴퓨터(localhost)에서만 켜져요 (운영 앱에서 가짜 GPS 기록 막기)
  const DEMO = /[?&#]demo/.test(location.search + location.hash) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

  const RPE_TXT = {
    1: "아주 쉬움 · Z1", 2: "쉬움 · Z1", 3: "편함 · Z2", 4: "편함 · Z2", 5: "약간 힘듦 · Z3",
    6: "약간 힘듦 · Z3", 7: "힘듦 · Z4", 8: "많이 힘듦 · Z4", 9: "거의 최대 · Z5", 10: "최대 · Z5",
  };

  let st = null;

  function fresh() {
    return {
      sport: "run", status: "ready", points: [], cum: [], dist: 0, acc: 0, lastResume: 0,
      splits: [], nextSplit: 1000, gap: false, watch: null, tick: null, lock: null, fix: null,
      sessionId: null, sessionTitle: "", sessionNote: "", startedAt: null, demoT: null, hrs: [],
      laps: [], lapT: 0, lapD: 0, page: 0, // 🏁 랩 (랩 버튼을 누를 때마다 한 바퀴)
      plan: null, auto: false, // 달리기 스케줄 (오늘 훈련의 구간들) · auto = 훈련을 안 고르고 열어서 오늘 것을 찾아 붙인 경우
    };
  }

  // ---------- 블루투스 심박 (가민 시계 '심박 전송' / 심박 벨트) ----------
  function hrBoxHtml() {
    const H = TS.HR;
    if (!H) return "";
    if (!H.supported) return `<div class="note" style="margin-top:12px">이 브라우저는 블루투스 연결을 지원하지 않아요. 가민 심박 연결은 <b>안드로이드 크롬</b>이나 <b>PC 크롬·엣지</b>에서 돼요 (아이폰은 불가). 기록은 '홈 → 시계 기록'로 옮길 수 있어요.</div>`;
    if (H.status === "on") return `<div class="note" style="margin-top:12px">${TS.tic("heart")}<b>${TS.escapeHtml(H.name)}</b> 연결됨 · ${H.bpm ? `<b>${H.bpm}bpm</b>` : "심박 기다리는 중…"} <button type="button" class="link" id="tkHrOff">연결 끊기</button></div>`;
    if (H.status === "connecting") return `<div class="note" style="margin-top:12px">연결 중…</div>`;
    return `<div style="margin-top:12px;text-align:center"><button type="button" class="pill" id="tkHrOn">${TS.tic("heart")}가민 시계 심박 연결</button>
      <p class="hint" style="margin:6px 0 0">시계에서 <b>설정 → 센서 및 액세서리(또는 심박) → 심박 전송</b>을 켠 뒤 눌러 주세요.${H.error ? `<br>${TS.escapeHtml(H.error)}` : ""}</p></div>`;
  }
  function bindHrBox() {
    if ($("tkHrOn")) $("tkHrOn").onclick = () => TS.HR.connect().catch(() => {});
    if ($("tkHrOff")) $("tkHrOff").onclick = () => TS.HR.disconnect();
  }
  function hrLiveHtml() {
    const bpm = TS.HR && TS.HR.current();
    if (!TS.HR || TS.HR.status !== "on") return "";
    const z = bpm && TS.hrZone ? TS.hrZone(bpm, st.sport) : null;
    return `<span class="tk-ht">${TS.ICO.heart}</span><b class="num" style="font-size:40px">${bpm || "--"}</b> <span class="hint">bpm</span>${z ? ` <span class="zb" style="background:${["#94a3b8", "#16a34a", "#ca8a04", "#ea580c", "#dc2626", "#dc2626", "#991b1b"][z.i]}">${z.z} ${z.name}</span>` : ""}`;
  }
  if (TS.HR) TS.HR.on(() => {
    if ($("tkHrBox")) { $("tkHrBox").innerHTML = hrBoxHtml(); bindHrBox(); }
    if ($("tkHr")) $("tkHr").innerHTML = hrLiveHtml();
  });
  const voiceOn = () => { try { return localStorage.getItem(VOICE_KEY) === "on"; } catch (e) { return false; } };
  function speak(_text) { /* 음성 안내 제거됨 (no-op) */ }
  const splitUnit = () => (st.sport === "bike" ? 5000 : 1000);
  const elapsed = () => st.acc + (st.status === "running" ? Date.now() - st.lastResume : 0);

  // 💾 기록 중 앱이 꺼져도(전화·배터리·아이폰이 앱을 닫음) 지금까지 달린 기록을 이 기기에 계속 보관해 둬요
  const DRAFT = "zone.trackDraft";
  let draftAt = 0;
  function saveDraft(force) {
    if (!st || DEMO || !st.startedAt || st.points.length < 2) return;
    if (!force && Date.now() - draftAt < 10000) return; // 10초마다
    draftAt = Date.now();
    try { localStorage.setItem(DRAFT, JSON.stringify({ v: 1, savedAt: Date.now(), sport: st.sport, startedAt: st.startedAt, dur: Math.round(elapsed() / 1000), dist: st.dist, points: st.points, splits: st.splits.concat(st.laps), hrs: st.hrs, sessionId: st.sessionId, uid: curUid() })); } catch (e) { /* 저장 공간 부족 등은 무시 */ }
  }
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch (e) { /* 무시 */ } };
  function curUid() { return (TS.auth && TS.auth.user && TS.auth.user.id) || null; }
  // 지금 로그인한 사람이 저장할 수 있는 보관 기록 (다른 계정으로 기록한 건 보여 주지 않아요 · 로그인 없이 기록한 건 누구든 이 기기 주인)
  function readDraft() {
    let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT) || "null"); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.points) || d.points.length < 2) { if (d !== null) clearDraft(); return null; }
    if (Date.now() - d.savedAt > 3 * 864e5) { clearDraft(); return null; } // 3일 넘은 건 버려요
    if (d.uid && d.uid !== curUid()) return null; // 다른 계정(또는 로그아웃 상태)이면 그 사람이 로그인할 때까지 그대로 둬요
    return d;
  }
  let draftAsked = false;
  async function offerDraft() { // 저장하지 못한 기록이 남아 있으면 한 번 물어봐요
    if (draftAsked || (st && st.status !== "ready")) return false;
    const d = readDraft();
    if (!d) return false;
    draftAsked = true;
    const km = (d.dist / 1000).toFixed(2), when = new Date(d.startedAt);
    const ok = await TS.ask(`저장하지 못한 운동 기록이 있어요.\n\n${when.getMonth() + 1}/${when.getDate()} ${TS.pad(when.getHours())}:${TS.pad(when.getMinutes())} · ${km}km · ${Math.round(d.dur / 60)}분\n(기록 중에 앱이 꺼졌던 것 같아요)\n\n이 기록을 저장할까요?`, "저장하기", "버리기");
    if (!ok) { if (await TS.ask("정말 버릴까요? 되돌릴 수 없어요.", "버리기", "남겨 두기")) clearDraft(); else draftAsked = false; return true; }
    let saved = null;
    try { saved = await TS.addActivity({ started_at: d.startedAt, sport: d.sport, title: defaultTitle(d.sport, when), distance_m: Math.round(d.dist), duration_s: d.dur, rpe: 5,
      route: d.points, splits: d.splits || [], notes: "앱이 꺼져서 자동으로 보관해 둔 기록이에요", visibility: TS.privacy().visibility, source: "gps", session_id: d.sessionId || null }); } catch (e) { saved = null; }
    if (!saved || saved.error || saved.unsaved) { draftAsked = false; TS.ask("지금은 저장하지 못했어요. 기록은 이 기기에 그대로 남아 있어요 — 다음에 앱을 열면 다시 물어볼게요.", "확인", null); return true; }
    clearDraft();
    if (TS.showTab) TS.showTab("activity");
    if (saved && TS.openActivity) TS.openActivity(saved, true);
    return true;
  }
  // 로그인 확인이 끝날 때마다 (처음 열 때 · 나중에 로그인할 때) 한 번 물어봐요 — 한 번 물어봤으면 다시 자동으로 묻지 않아요 (기록 열 때는 다시 물어요)
  let draftAuto = false;
  window.addEventListener("ts:auth", () => { if (!draftAuto) setTimeout(() => offerDraft().then((asked) => { if (asked) draftAuto = true; }).catch(() => {}), 1500); });

  // ---------- 열기/닫기 ----------
  TS.openTracker = function (opts = {}) {
    if (st && (st.status === "running" || st.status === "paused" || st.status === "count")) { show(); return; }
    if (!opts._noDraft && !draftAsked && readDraft()) { offerDraft().then((asked) => { if (!asked) TS.openTracker(Object.assign({}, opts, { _noDraft: true })); }).catch(() => {}); return; } // (묻지 않았으면 다시 확인하지 않고 바로 열어요 — 같은 확인을 끝없이 반복하지 않게)
    st = fresh();
    if (opts.sport && SP[opts.sport] && opts.sport !== "swim") st.sport = opts.sport;
    st.sessionId = opts.sessionId || null;
    st.sessionTitle = opts.title || "";
    st.sessionNote = opts.note || "";
    // 계획에 거리가 있으면 그 거리를 목표로 (예: "권장 거리 달리기 9.5km")
    const gm = /권장 거리[^\n]*?(\d+(?:\.\d+)?)\s?km/.exec(st.sessionNote);
    st.goalM = gm ? Math.round(+gm[1] * 1000) : null;
    st.goalFromPlan = !!gm;
    if (opts.sess) st.plan = runPlan(opts.sess);
    else if (!opts.sessionId && st.sport === "run") attachToday(st);
    show();
    // 📍 처음 한 번: 위치(GPS)를 왜·언제 쓰는지 먼저 알려 드리고 동의를 받아요 (앱스토어·플레이스토어 필수 안내)
    let locOk = false; try { locOk = !!localStorage.getItem("zone.locOk"); } catch (e) { locOk = true; }
    if (!locOk) {
      ov.innerHTML = `<div class="trk"><div class="trk-top"><button type="button" class="icon" id="lcX" aria-label="닫기">✕</button></div>
        <div class="card" style="margin-top:20px"><div class="tk-pin">${TS.ICO.pin}</div>
          <h3 style="text-align:center">위치 정보 사용 안내</h3>
          <ul class="rules-list">
            <li>ZONE은 <b>운동을 기록하는 동안에만</b> 위치(GPS)를 써서 거리·페이스·경로를 재요.</li>
            ${TS.nativeGps ? "<li>기록 중에는 <b>화면이 꺼지거나 앱을 내려도</b> 위치를 계속 재요. " + (TS.OS === "ios" ? "이때 화면 위쪽에 파란 위치 표시가 떠요." : "이때 알림창에 'ZONE 기록 중'이 보여요.") + "</li>" : ""}
            <li>기록을 끝내면 위치 사용도 멈춰요. 다른 때에는 위치를 쓰지 않아요.</li>
            <li>기록한 경로는 내 기록에 저장되고, 고른 공개 범위(전체·나만)에 따라 다른 사람에게 보일 수 있어요.</li>
          </ul>
          <p class="hint" style="margin:0 0 12px">다음 화면에서 휴대폰이 위치 권한을 물으면 '앱 사용 중 허용'을 눌러 주세요. 자세한 내용은 <a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>에 있어요.</p>
          <button type="button" class="primary" id="lcOk" style="width:100%">동의하고 계속</button></div></div>`;
      const go = () => { try { localStorage.setItem("zone.locOk", new Date().toISOString()); } catch (e) { /* 무시 */ } { const A = TS.auth || {}, c = A.consent && A.consent(); if (c && !c.location) A.setConsent("location", true).catch(() => {}); } renderReady(); askNoti().then(() => { if (st && st.status === "ready") startWatch(); }); };
      $("lcOk").onclick = go;
      $("lcX").onclick = () => { st = null; hide(); };
      return;
    }
    renderReady();
    startWatch();
  };
  // 🔔 안드로이드 13부터는 알림을 허용해야 'ZONE 기록 중' 표시가 보여요 (안 해도 기록은 돼요) → 처음 한 번만 물어봐요. 위치 창과 겹치지 않게 끝난 뒤에 GPS를 켜요
  async function askNoti() {
    const N = TS.OS === "android" && CAP.Plugins && CAP.Plugins.LocalNotifications;
    if (N) try { if (((await N.checkPermissions()) || {}).display === "prompt") await N.requestPermissions(); } catch (e) { /* 무시 */ }
  }
  TS.isRecording = () => !!(st && (st.status === "running" || st.status === "paused"));
  function show() { ov.classList.add("show"); document.body.style.overflow = "hidden"; }
  function hide() { ov.classList.remove("show"); document.body.style.overflow = ""; }
  function closeAll() { stopWatch(); releaseLock(); clearInterval(st.tick); st = null; clearDraft(); hide(); }

  // ---------- GPS ----------
  function setGps(level, text) {
    const g = $("tkGps");
    if (g) g.innerHTML = `<span class="dot ${level === "ok" ? "ok" : level === "mid" ? "mid" : "err"}"></span>${esc(text)}`;
  }
  // 앱(안드로이드)으로 설치했을 때: 화면이 꺼져도 계속 재는 백그라운드 GPS 플러그인 사용
  const CAP = window.Capacitor;
  const NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  const BG = NATIVE ? ((CAP.Plugins && CAP.Plugins.BackgroundGeolocation) || (CAP.registerPlugin && CAP.registerPlugin("BackgroundGeolocation"))) : null;
  TS.nativeGps = !!BG;
  // 📍 앱의 GPS는 끄라고 할 때까지 계속 켜져 있어요 → 켤 때 받은 번호를 꼭 적어 두고, 끝나면 그 번호로 꺼요
  //    (휴대폰에 적어 두는 까닭: 기록 중에 화면이 새로 열리면 번호를 잃어버려서 GPS가 안 꺼져요 → 다음에 열 때 꺼요)
  const BG_ID = "zone.bgWatch";
  const bgSaved = () => { try { return localStorage.getItem(BG_ID) || ""; } catch (e) { return ""; } };
  function bgOff(id) {
    if (!BG || !id) return;
    try { Promise.resolve(BG.removeWatcher({ id })).catch(() => {}); } catch (e) { /* 이미 꺼짐 */ }
    if (bgSaved() === String(id)) try { localStorage.removeItem(BG_ID); } catch (e) { /* 무시 */ }
  }
  bgOff(bgSaved()); // 지난번에 못 끈 GPS가 남아 있으면 앱을 열자마자 꺼요
  function startWatch() {
    if (DEMO) { startDemo(); return; }
    if (BG) {
      setGps("mid", "GPS 신호 찾는 중… (앱 · 백그라운드 측정)");
      const mine = st; // 이 기록에서 켠 GPS만 이 기록에 써요
      const got = (id) => {
        if (!id) return;
        if (st !== mine || mine.bgEnd) { bgOff(id); return; } // 켜지는 동안 기록 창을 닫았어요
        mine.bgId = id;
        try { localStorage.setItem(BG_ID, String(id)); } catch (e) { /* 무시 */ }
      };
      const w = BG.addWatcher({
        backgroundTitle: "ZONE 기록 중",
        backgroundMessage: "화면이 꺼져도 거리·페이스를 계속 재고 있어요",
        requestPermissions: true, stale: false, distanceFilter: 0,
      }, (loc, err) => {
        if (st !== mine) return;
        if (err) {
          setGps("err", err.code === "NOT_AUTHORIZED" ? "위치 권한이 꺼져 있어 거리·경로를 잴 수 없어요. 원하시면 휴대폰 설정에서 ZONE 위치 권한을 켜 주세요." : "GPS 신호 찾는 중…");
          return;
        }
        if (loc) onPos({ timestamp: loc.time, coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy } });
      });
      if (w && typeof w.then === "function") w.then(got, () => {}); else got(w); // 앱에서는 번호를 바로 돌려줘요 (기다리는 약속이 아니에요 — .then을 바로 부르면 오류가 나고 GPS가 안 꺼져요)
      return;
    }
    if (!("geolocation" in navigator)) { setGps("err", "이 기기는 위치 기능을 쓸 수 없어요"); return; }
    setGps("mid", "GPS 신호 찾는 중…");
    st.watch = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }
  function stopWatch() {
    if (!st) return;
    if (st.watch != null && navigator.geolocation) navigator.geolocation.clearWatch(st.watch);
    st.bgEnd = true;
    if (BG && st.bgId) { bgOff(st.bgId); st.bgId = null; }
    st.watch = null;
    clearInterval(st.demoT);
  }
  function onErr(e) {
    setGps("err", e.code === 1 ? "위치 권한이 꺼져 있어요 — 브라우저 설정에서 허용해 주세요" : "GPS 신호 찾는 중…");
  }
  function onPos(pos) {
    if (!st) return;
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;
    st.fix = { lat, lng, accuracy };
    const lv = accuracy <= 20 ? "ok" : accuracy <= 40 ? "mid" : "bad";
    setGps(lv, `GPS ${lv === "ok" ? "좋음" : lv === "mid" ? "보통" : "약함"} (±${Math.round(accuracy)}m)`);
    const at = measuredAt(pos.timestamp);
    if (accuracy > 40) return;
    // 잰 순간이 몇 초째였는지. 시작·'계속' 전에 잰 것과, 멈춘 뒤에 잰 것은 넣지 않아요
    if (st.status === "running") { if (at >= st.lastResume) addPoint(lat, lng, (st.acc + at - st.lastResume) / 1000, Date.now() - at > 15000); }
    else if (st.status === "paused" && st.pausedAt && at >= st.lastResume && at < st.pausedAt) addPoint(lat, lng, (st.acc - (st.pausedAt - at)) / 1000, true);
  }
  // 📍 안드로이드는 화면이 꺼진 동안 잰 위치를 모아 뒀다가 한꺼번에 줄 때가 있어요. '받은 시각'으로 세면 1초에 몇 km를 간 셈이라 전부 버려져서 거리가 모자랐어요
  //    → '잰 시각'으로 세요. (위성 시계와 휴대폰 시계가 조금 달라서, 가장 빨리 온 것을 기준으로 얼마나 늦었는지 봐요)
  function measuredAt(ts) {
    const now = Date.now();
    if (!(ts > 0)) return now;
    const gap = now - ts;
    st.skew = st.skew == null ? gap : Math.min(st.skew, gap);
    const late = gap - st.skew, L0 = st.lateFrom;
    if (late <= 1500) { st.lateFrom = null; return now; }
    if (!L0) st.lateFrom = { at: now, late };
    else if (now - L0.at > 10000) { // 모아 둔 것이면 금방 다 와요. 10초 넘게 똑같이 늦으면 시계가 바뀐 것 → 기준을 새로 잡아요 (이상한 시각 하나 때문에 기록이 멈추지 않게)
      if (Math.abs(late - L0.late) < 3000) { st.skew = gap; st.lateFrom = null; return now; }
      st.lateFrom = { at: now, late };
    }
    return now - late;
  }
  function addPoint(lat, lng, at, late) {
    const last = st.points[st.points.length - 1];
    const t = Math.max(at == null ? elapsed() / 1000 : at, last ? last[2] : 0);
    let d = 0;
    if (last && !st.gap) {
      d = hav(last[0], last[1], lat, lng);
      if (d < 3) return; // 제자리 흔들림 무시
      const maxV = st.sport === "bike" || st.sport === "tri" ? 25 : st.sport === "walk" ? 4 : 12;
      if (d / Math.max(t - last[2], 0.1) > maxV) return; // 순간이동(튀는 값) 무시
    }
    st.gap = false;
    st.dist += d;
    st.points.push([+lat.toFixed(6), +lng.toFixed(6), +t.toFixed(1), (!late && TS.HR && TS.HR.current()) || null]);
    st.cum.push(st.dist);
    stepPlan(t, late); // 화면이 꺼져 있어도 구간이 넘어가게
    saveDraft();
    while (st.dist >= st.nextSplit) {
      const prevT = st.splits.reduce((a, s) => a + s.sec, 0);
      const sp = { km: st.nextSplit / 1000, sec: Math.round(t - prevT) };
      st.splits.push(sp);
      st.nextSplit += splitUnit();
      if (!late) announce(sp); // 늦게 한꺼번에 온 것은 진동을 줄줄이 울리지 않아요
    }
  }
  function announce(sp) {
    if (TS.buzz) TS.buzz([200, 100, 200]);
    const unit = splitUnit() / 1000;
    const per = sp.sec / unit;
    if (st.sport === "bike") speak(`${sp.km}킬로미터. 구간 평균 시속 ${Math.round((unit * 3600) / sp.sec)}킬로미터`);
    else speak(`${sp.km}킬로미터. 구간 페이스 ${Math.floor(per / 60)}분 ${Math.round(per % 60)}초`);
  }
  function startDemo() { // 테스트용: 가짜 위치를 1초마다 만들어요
    let lat = 37.5283, lng = 126.9327, ang = 0;
    setGps("ok", "테스트 모드 (가짜 GPS)");
    st.demoT = setInterval(() => {
      ang += 0.02;
      const v = st.sport === "bike" ? 8 : 3.2;
      lat += (Math.cos(ang) * v) / 111000;
      lng += (Math.sin(ang) * v) / 88000;
      onPos({ coords: { latitude: lat, longitude: lng, accuracy: 5 } });
    }, 1000);
  }

  // ---------- 화면 켜짐 유지 ----------
  // 🔋 화면 꺼짐 막기는 웹(브라우저)에서만 — 앱은 화면이 꺼져도 백그라운드 GPS로 계속 재서 배터리를 아껴요
  async function lock() { if (BG) return; try { if ("wakeLock" in navigator) st.lock = await navigator.wakeLock.request("screen"); } catch (e) { /* 지원 안 함 */ } }
  function releaseLock() { try { if (st && st.lock) st.lock.release(); } catch (e) { /* 무시 */ } }
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  document.addEventListener("visibilitychange", () => {
    if (!st || st.status !== "running" || TS.nativeGps) return;
    if (document.visibilityState === "hidden") { st.hiddenAt = Date.now(); saveDraft(true); return; }
    lock();
    // 화면이 꺼졌던 동안은 GPS가 끊겼을 수 있어요 → 돌아오면 알려주기
    const gap = st.hiddenAt ? (Date.now() - st.hiddenAt) / 1000 : 0;
    st.hiddenAt = null;
    if (gap > 15) {
      const el = document.createElement("div"); el.className = "toast";
      el.textContent = `화면이 꺼져 있던 ${gap >= 60 ? Math.round(gap / 60) + "분" : Math.round(gap) + "초"} 동안은 GPS가 끊겼을 수 있어요. 기록 중에는 화면을 켜 두세요.`;
      document.body.appendChild(el); setTimeout(() => el.remove(), 6000);
      if (TS.buzz) TS.buzz([200, 100, 200]);
    }
  });

  // 목표 거리 고르기 (m)
  function goalOptions() {
    const base = st.sport === "run"
      ? [[0, "없음"], [3000, "3km"], [5000, "5km"], [10000, "10km"], [21097, "하프"], [42195, "풀"]]
      : [[0, "없음"], [20000, "20km"], [40000, "40km"], [60000, "60km"], [90000, "90km"]];
    if (st.goalM && !base.some((b) => b[0] === st.goalM)) base.push([st.goalM, `${(st.goalM / 1000).toFixed(st.goalM % 1000 ? 1 : 0)}km`]);
    return base;
  }

  // ---------- 🏃 달리기 스케줄: 훈련 글을 구간으로 나눠, 자전거 라이딩 가이드처럼 하나씩 보여줘요 ----------
  const zOf = (lv) => Math.max(1, Math.min(5, Math.ceil(lv - 0.5)));
  const zCol = (z) => ((window.ZONE && window.ZONE.colors) || ["#6ea8f7", "#36b374", "#eabf4a", "#ee8a42", "#dd4a62"])[z - 1];
  const ZNAME = ["", "회복", "편하게", "템포", "역치", "인터벌"], ZFEEL = ["", "천천히", "편하게", "조금 숨차게", "힘들게", "전력으로"];
  const clock = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
  const mTxt = (m) => (m >= 1000 ? `${+(m / 1000).toFixed(2)}km` : `${Math.max(0, Math.round(m / 10) * 10)}m`);
  const segTxt = (q) => { if (q.mt) return mTxt(q.mt); const s = Math.round(q.sec); return s < 60 ? `${s}초` : s % 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s / 60}분`; };
  const P = () => (st && st.sport === "run" ? st.plan : null);
  function runPlan(s) {
    if (!s || s.category !== "러닝" || !TS.parseNotes || !window.GRAPH) return null;
    let n, G; try { n = TS.parseNotes(s); G = window.GRAPH.build(n.steps, "러닝", n.z); } catch (e) { return null; }
    if (!G) return null;
    const Z = window.ZONE, prof = (TS.getProfile && TS.getProfile()) || {}, MH = Z && Z.maxHr ? Z.maxHr() : null, segs = [];
    let maf = 0; try { maf = TS.E.hrInfo(prof).maf || 0; } catch (e) { /* 나이를 안 적은 사람 */ }
    G.groups.forEach((g) => {
      const x = g.text, top = Math.max(...g.out.map((b) => b.lv)), rest = (/사이\s*([^()]*)/.exec(x) || [])[1] || "";
      const wu = /^워밍업/.test(g.name), cd = /^쿨다운/.test(g.name), dr = g.name === "드릴", hill = /언덕|오르막/.test(x);
      const name = /T 페이스|T \+/.test(x) ? "역치" : /I 페이스/.test(x) ? "인터벌" : /R 페이스/.test(x) ? "스피드" : /M 페이스/.test(x) ? "마라톤 페이스" : /레이스 페이스/.test(x) ? "대회 페이스" : /최대 노력/.test(x) ? "기록 재기" : /MAF/.test(x) ? "MAF" : /마지막 빌드업/.test(g.name) ? "조금씩 빠르게" : "";
      const part = g.out.map((b) => {
        const z = zOf(b.lv), off = g.out.length > 1 && b.lv === 1 && top > 1, sprint = b.lv === 5 && !!b.m && !b.mt && b.m <= 0.6;
        const lo = Math.max(1, Math.floor(b.lv)), hi = Math.max(1, Math.min(5, Math.ceil(b.lv)));
        const q = { z, lv: b.lv, m: b.m, mt: b.mt || 0, sec: b.mt ? 0 : Math.round(b.m * 60), name: ZNAME[z], pace: "", feel: ZFEEL[z], hr: "" };
        if (dr) { q.name = "드릴"; q.feel = "러닝 드릴"; return q; }
        if (off || /^회복/.test(g.name)) { q.z = q.lv = 1; q.name = "회복"; q.feel = /걷/.test(off ? rest : x) ? "걷기" : "천천히"; return q; }
        if (sprint) { q.name = hill ? "언덕 스프린트" : "스트라이드"; q.feel = hill ? "오르막 전력" : "가볍고 빠르게"; q.rep = 1; return q; }
        if (wu || cd) { q.name = wu ? "워밍업" : "쿨다운"; const w = /(\d+)분 \(약 ([\d.]+)km\)/.exec(x), v = w ? (w[1] * 60) / w[2] : 0; q.pace = /E 페이스/.test(x) && Z ? Z.target("run", 2, 2, x) : Z ? Z.target("run", 1, 1, "") : ""; if (!q.pace && v && v < 600) q.pace = `${fmtPace(v + 15)}~${fmtPace(v - 5)}`; }
        else {
          if (name) q.name = name;
          if (g.out.length > 1) q.rep = 1;
          if (hill) q.feel = "오르막 힘차게"; else q.pace = Z && Z.target ? Z.target("run", lo, hi, x) : "";
          if (/MAF/.test(x)) { q.pace = ""; if (maf) q.bpm = `${maf - 10}–${maf}`; return q; } // MAF는 속도가 아니라 심박을 지키는 훈련
          const h = MH && MH.v && Z.hrOf ? (Z.hrOf(x, lo, hi) || []).slice(0, 2).map((p) => Math.round((MH.v * p) / 100)) : [];
          if (h.length === 2 && !hill) q.hr = `심박 ${h[0]}–${h[1]}`;
        }
        q.pace = q.pace.replace(/\/km$/, "").replace(/['"]/g, (c) => (c === "'" ? ":" : ""));
        return q;
      });
      const N = part.filter((q) => q.rep).length; let k = 0; // 반복은 몇 번째인지 (2/4)
      part.forEach((q) => { if (q.rep && N > 1) q.no = `${++k}/${N}`; segs.push(q); });
    });
    return segs.length ? { name: String(s.title || "").replace(/^.*?· /, ""), segs, i: 0, t0: 0, d0: 0, total: segs.reduce((a, q) => a + q.m, 0), over: false } : null;
  }
  async function attachToday(me) { // 훈련을 고르지 않고 '기록 시작'으로 열어도, 오늘 달리기 훈련이 있으면 그 스케줄을 붙여요
    let list = [];
    try { const { data } = await TS.mine(TS.db.from(TS.TABLE).select("id,title,category,notes,completed")).eq("date", iso(new Date())); list = data || []; } catch (e) { return; }
    const s = list.find((x) => x.category === "러닝" && !x.completed), plan = s && runPlan(s);
    if (!plan || st !== me || st.status !== "ready" || st.sessionId || st.sport !== "run") return;
    st.plan = plan; st.auto = true; st.sessionId = s.id; st.sessionTitle = s.title;
    const gm = /권장 거리[^\n]*?(\d+(?:\.\d+)?)\s?km/.exec(s.notes || ""); if (gm && !st.goalM) { st.goalM = Math.round(+gm[1] * 1000); st.goalFromPlan = true; }
    if ($("tkGo")) renderReady();
  }
  const dropPlan = () => { st.plan = null; if (st.auto) { st.auto = false; st.sessionId = null; st.sessionTitle = ""; if (st.goalFromPlan) { st.goalM = null; st.goalFromPlan = false; } } };
  // 막대 그래프 (가로 = 시간, 높이·색 = 강도). 지나간 구간은 흐리게
  const planBars = (p) => { let x = 0; const W = 340, H = 84; return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${p.segs.map((q, i) => { const w = (q.m / p.total) * W, h = Math.max(8, (q.lv / 5) * H), r = `<rect data-i="${i}" x="${x.toFixed(2)}" y="${(H - h).toFixed(1)}" width="${Math.max(0.8, w - (w > 3 ? 1 : 0.2)).toFixed(2)}" height="${h.toFixed(1)}" rx="1" fill="${zCol(q.z)}"/>`; x += w; return r; }).join("")}</svg>`; };
  const planLegend = (p) => { const m = [0, 0, 0, 0, 0]; p.segs.forEach((q) => { m[q.z - 1] += q.m; }); return m.map((v, i) => (v > 0 ? `<span><i style="background:${zCol(i + 1)}"></i>Z${i + 1} <b>${Math.max(1, Math.round((v / p.total) * 100))}%</b></span>` : "")).join(""); };
  const segBig = (q) => (q.bpm ? `심박 ${q.bpm}` : q.pace || q.feel);
  function planPage(p) {
    return `<div class="tk-page tk-plan">
      <div class="pl-h"><b>${esc(TS.plain ? TS.plain(p.name) : p.name)}</b><span>종료까지 <b id="plTot"></b></span></div>
      <div class="pl-g" id="plG">${planBars(p)}</div><div class="pl-lg">${planLegend(p)}</div>
      <div class="bg-now" id="plNow"></div>
      <div class="pl-nx"><div class="bg-next" id="plNext"></div><button type="button" class="pill" id="plSkip">넘기기</button></div>
      <div class="bg-list" id="plList">${p.segs.map((q, i) => `<div class="bg-row" data-seg="${i}"><span class="bg-dot" style="background:${zCol(q.z)}"></span><span class="bg-rl"><b>${esc(segBig(q))}</b> · ${esc(q.name)}${q.no ? ` ${q.no}` : ""}</span>${q.hr ? `<span class="bg-rh">${esc(q.hr)}</span>` : ""}<span class="bg-rt">${segTxt(q)}</span></div>`).join("")}</div>
      <div class="bg-ctrl">${st.status === "paused" ? '<button type="button" class="go-on" data-act="resume">계속</button>' : '<button type="button" class="pause" data-act="pause">일시정지</button>'}<button type="button" class="stop" data-act="stop">종료</button></div>
    </div>`;
  }
  // 지금 구간이 끝났으면 다음으로 (시간 구간은 시간, 거리 구간은 GPS 거리로)
  function stepPlan(at, quiet) {
    const p = P(); if (!p || p.over || st.status !== "running") return;
    const t = at == null ? elapsed() / 1000 : at, was = p.i;
    while (!p.over) {
      const q = p.segs[p.i];
      if (q.mt) { if (st.dist - p.d0 < q.mt) break; p.d0 += q.mt; p.t0 = t; } else { if (t - p.t0 < q.sec) break; p.t0 += q.sec; p.d0 = st.dist; }
      if (p.i === p.segs.length - 1) p.over = true; else p.i++;
    }
    if ((p.i !== was || p.over) && !quiet && TS.buzz) TS.buzz(p.over ? [300, 150, 300, 150, 300] : p.segs[p.i].lv >= 3 ? [250, 100, 250] : 250);
  }
  function goSeg(i) { const p = P(); if (!p || i < 0 || i >= p.segs.length) return; p.over = false; p.i = i; p.t0 = elapsed() / 1000; p.d0 = st.dist; if (TS.buzz) TS.buzz(80); paintPlan(); }
  function paintPlan() {
    const p = P(), now = $("plNow"); if (!p || !now) return;
    const q = p.segs[p.i], nx = p.segs[p.i + 1], t = elapsed() / 1000, bpm = TS.HR && TS.HR.status === "on" ? TS.HR.current() : null;
    const left = q.mt ? Math.max(0, q.mt - (st.dist - p.d0)) : Math.max(0, q.sec - (t - p.t0)), share = q.mt ? left / q.mt : left / q.sec;
    const rem = p.over ? 0 : q.m * share + p.segs.slice(p.i + 1).reduce((a, y) => a + y.m, 0);
    $("plTot").textContent = p.over ? "끝" : `약 ${Math.max(1, Math.round(rem))}분`;
    now.style.borderColor = p.over ? "var(--accent)" : zCol(q.z);
    if (p.over) now.innerHTML = '<div class="bg-watt pl-w">스케줄 끝</div><div class="bg-left">종료를 누르면 저장해요</div>';
    else {
      const v = curSpeed(), sec = v > 0.6 ? 1000 / v : 0, lim = (/(\d+):(\d+)~(\d+):(\d+)/.exec(q.pace) || []).slice(1).map(Number); // 지금 페이스가 목표보다 빠른지·느린지
      const cue = sec && lim.length === 4 && t - p.t0 > 20 ? (sec < lim[2] * 60 + lim[3] - 5 ? " · 조금 빨라요" : q.lv >= 2.6 && sec > lim[0] * 60 + lim[1] + 5 ? " · 조금 느려요" : "") : "";
      now.innerHTML = `<div class="bg-zline" style="color:${zCol(q.z)}">Z${q.z} ${esc(q.name)}${q.no ? ` ${q.no}` : ""}${q.hr ? `<em>${esc(q.hr)}</em>` : ""}</div>
        <div class="bg-watt${q.pace || q.bpm ? "" : " pl-w"}">${esc(q.bpm || segBig(q))}${q.bpm ? "<small>bpm</small>" : q.pace ? "<small>/km</small>" : ""}</div>
        <div class="bg-left">${q.mt ? mTxt(left) : clock(left)} 남음</div>
        <div class="bg-hr">${sec || bpm ? `<span class="live">지금 ${[sec ? fmtPace(sec).replace("'", ":").replace('"', "") : "", bpm ? `심박 ${bpm}` : ""].filter(Boolean).join(" · ")}${cue}</span>` : ""}</div>`;
    }
    $("plNext").innerHTML = p.over ? "" : nx ? `다음 ▸ <b>${esc(segBig(nx))}</b> · ${segTxt(nx)} (${esc(nx.name)}${nx.no ? ` ${nx.no}` : ""})` : "마지막 구간이에요";
    $("plSkip").style.visibility = p.over || !nx ? "hidden" : "";
    const at = p.over ? p.segs.length : p.i;
    if ($("plList").dataset.at === String(at)) return;
    const list = $("plList"), rows = [...list.children], cur = rows[Math.min(at, rows.length - 1)]; list.dataset.at = at;
    rows.forEach((r, k) => { r.classList.toggle("cur", k === at); r.classList.toggle("done", k < at); });
    $("plG").querySelectorAll("rect").forEach((r) => { r.style.opacity = +r.dataset.i < at ? 0.35 : 1; });
    list.scrollTop = cur.offsetTop - (list.clientHeight - cur.offsetHeight) / 2; // (scrollIntoView는 옆으로 넘긴 화면까지 되돌려 놓아서 안 써요)
  }

  // ---------- 준비 화면 ----------
  function renderReady() {
    const pl = P();
    const hint = pl ? `<div class="card pl-card" style="margin-top:14px"><div class="spread"><b>${esc(TS.plain ? TS.plain(pl.name) : pl.name)}</b><button type="button" class="pill" id="tkNoPlan">스케줄 빼기</button></div>
      <div class="pl-g">${planBars(pl)}</div><div class="pl-lg">${planLegend(pl)}</div></div>` : st.sessionTitle && !(st.auto && st.sport !== "run") ? `<div class="card" style="margin-top:14px"><div class="eyebrow">오늘의 훈련</div><b>${esc(st.sessionTitle)}</b>
      ${st.sessionNote ? `<div class="hint mt" style="white-space:pre-line">${esc(st.sessionNote)}</div>` : ""}</div>` : "";
    ov.innerHTML = `<div class="trk">
      <div class="trk-top">
        <span class="row"><button type="button" class="icon" id="tkClose" aria-label="닫기">✕</button>
          <button type="button" class="pill" id="tkHome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>홈</button></span>
        <div class="gps" id="tkGps"><span class="dot"></span>GPS 확인 중…</div>
      </div>
      ${hint}
      <div class="chips center mt">${["run", "bike", "tri"].map((k) =>
        `<button type="button" class="chip${st.sport === k ? " on" : ""}" data-sp="${k}">${k === "tri" ? TS.ic("tri", 1) : TS.ui.em(k)}${SP[k].name}</button>`).join("")}</div>
      <div class="goal-pick"><div class="eyebrow" style="text-align:center">목표 거리 ${st.goalFromPlan ? "<span class='hint'>(오늘 계획)</span>" : ""}</div>
        <div class="chips center">${goalOptions().map(([m, l]) => `<button type="button" class="chip${(st.goalM || 0) === m ? " on" : ""}" data-goal="${m}">${l}</button>`).join("")}
          <span class="unit" style="width:auto"><input type="number" inputmode="decimal" id="tkGoalIn" min="0" step="0.1" placeholder="직접" style="width:72px;padding:6px 8px" /><span>km</span></span></div></div>
      ${TS.nativeGps ? "" : `<div class="gps-warn">
        <b>${IOS ? "아이폰은" : "웹에서는"} 화면이 꺼지거나 다른 앱으로 넘어가면 GPS 기록이 멈춰요</b>
        <span>기록하는 동안 화면이 꺼지지 않게 해 둘게요. <b>휴대폰을 잠그지 말고, 다른 앱을 켜지 마세요.</b></span>
        ${"wakeLock" in navigator || BG ? "" : `<span>이 브라우저는 화면 꺼짐을 막을 수 없어요 — <b>설정 → 디스플레이 및 밝기 → 자동 잠금 → '안 함'</b>으로 바꾼 뒤 시작해 주세요.</span>`}
      </div>`}
      <button type="button" class="go" id="tkGo">시작</button>
      <p class="hint" style="text-align:center">${TS.nativeGps
        ? "화면을 꺼도 GPS가 계속 기록돼요. 휴대폰은 팔·허리·주머니 어디든 괜찮아요."
        : "GPS가 '좋음'이 되면 시작하세요. 웹에서는 <b>기록 중 화면을 켜 두세요</b> — 화면이 꺼지면 측정이 멈출 수 있어요 (ZONE 앱을 설치하면 꺼져도 돼요)."}</p>
      <button type="button" class="link" id="tkManual" style="margin:8px auto 0">GPS 없이 직접 기록하기 (수영·실내 훈련)</button>
    </div>`;
    if (st.fix) onPos({ coords: { latitude: st.fix.lat, longitude: st.fix.lng, accuracy: st.fix.accuracy } });
    if (DEMO) setGps("ok", "테스트 모드 (가짜 GPS)");
    $("tkClose").onclick = closeAll;
    $("tkHome").onclick = () => { closeAll(); if (TS.goHome) TS.goHome(); };
    ov.querySelectorAll("[data-sp]").forEach((b) => { b.onclick = () => { st.sport = b.dataset.sp; st.nextSplit = splitUnit(); renderReady(); }; });
    ov.querySelectorAll("[data-goal]").forEach((b) => {
      b.onclick = () => { st.goalM = +b.dataset.goal || null; st.goalFromPlan = false; renderReady(); };
    });
    $("tkGoalIn").onchange = (e) => {
      const v = parseFloat(e.target.value);
      if (v > 0) { st.goalM = Math.round(v * 1000); st.goalFromPlan = false; renderReady(); }
    };
    $("tkManual").onclick = () => { const s = st.sport; closeAll(); TS.openManual({ sport: s }); };
    $("tkGo").onclick = begin; // 카운트다운 없이 바로 시작
    if ($("tkNoPlan")) $("tkNoPlan").onclick = () => { dropPlan(); renderReady(); };
    bindHrBox();
  }

  function begin() {
    st.nextSplit = splitUnit();
    if (st.auto && st.sport !== "run") dropPlan(); // 다른 종목으로 바꿨으면 오늘 달리기 훈련과 잇지 않아요
    st.status = "running";
    st.startedAt = new Date().toISOString();
    st.acc = 0;
    st.lastResume = Date.now();
    if (TS.buzz) TS.buzz(150);
    lock();
    renderLive();
    if (st.fix && st.fix.accuracy <= 40) addPoint(st.fix.lat, st.fix.lng);
    st.tick = setInterval(updateLive, 1000);
  }

  // ---------- 측정 화면 ----------
  function renderLive() {
    const bike = st.sport === "bike", pl = P(), base = pl ? 1 : 0; // 스케줄이 있으면 첫 화면은 스케줄, 넘기면 기록 → 랩
    if (pl && TS.guideCss) TS.guideCss();
    const ctrl = `<div class="ctrl">${st.status === "paused"
        ? `<button type="button" class="white" data-act="stop">종료</button><button type="button" class="primary" data-act="resume">계속</button>`
        : `<button type="button" class="white b-lap" data-act="lap">${(TS.ICO && TS.ICO.flag) || ""}<span>랩</span></button><button type="button" class="white" data-act="pause">일시<br>정지</button>`}</div>`;
    const tab = (n, name) => `<button type="button" data-pg="${n}" class="${st.page === n ? "on" : ""}">${"①②③"[n]} ${name}</button>`;
    ov.innerHTML = `<div class="trk${st.status === "paused" ? " paused" : ""}${pl ? " pl" : ""}" id="tkLive">
      <div class="trk-top"><span class="row"><button type="button" class="pill" id="tkHomeLive" title="기록은 계속돼요"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>홈</button>
        <span class="eyebrow tk-sp" style="margin:0">${/^(run|bike|swim)$/.test(st.sport) && TS.ui && TS.ui.em ? TS.ui.em(st.sport) : SP[st.sport].icon} ${SP[st.sport].name}${st.status === "paused" ? " · 일시정지" : ""}</span></span>
        <div class="gps" id="tkGps"><span class="dot"></span>GPS</div></div>
      <div class="tk-tabs">${pl ? tab(0, "스케줄") : ""}${tab(base, "기록")}${tab(base + 1, `랩 <span id="tkLapN">${st.laps.length ? st.laps.length : ""}</span>`)}</div>
      <div class="tk-pages" id="tkPages">
      ${pl ? planPage(pl) : ""}
      <div class="tk-page" id="tkRec">
      <div class="live-dist num" id="tkDist">${fmtKm(st.dist)}</div>
      <div class="live-unit">킬로미터</div>
      ${st.goalM ? `<div class="goal-live"><div class="spread"><span id="tkGoalTxt">목표 ${fmtKm(st.goalM)}km</span><span id="tkGoalLeft" class="hint"></span></div>
        <div class="progress"><i id="tkGoalBar" style="width:0%"></i></div></div>` : ""}
      <div class="live-grid">
        <div><b class="num" id="tkAvg">-</b><span>${bike ? "평균 속도 km/h" : "평균 페이스"}</span></div>
        <div><b class="num" id="tkTime">0:00</b><span>시간</span></div>
        <div><b class="num" id="tkCur">-</b><span>${bike ? "현재 속도 km/h" : "현재 페이스"}</span></div>
      </div>
      <div id="tkHr" style="text-align:center;margin-bottom:14px">${hrLiveHtml()}</div>
      <div class="card" id="tkSplits" style="display:none"></div>
      ${pl ? ctrl : ""}
      </div>
      <div class="tk-page">
        <div class="lap-now"><div><b class="num" id="tkLapT">0:00</b><span>이번 랩 시간</span></div><div><b class="num" id="tkLapD">0.00</b><span>이번 랩 거리 km</span></div><div class="lap-avgbox"><b class="num" id="tkLapA">-</b><span id="tkLapAL">${bike ? "랩 평균 속도 km/h" : "랩 평균 페이스"}</span></div></div>
        <div class="card lap-list" id="tkLaps"></div>
        ${pl ? ctrl : ""}
      </div>
      </div>
      ${pl ? "" : ctrl}
    </div>`;
    const pages = $("tkPages");
    const goPg = (n) => { st.page = n; pages.scrollTo({ left: n * pages.clientWidth, behavior: "smooth" }); ov.querySelectorAll("[data-pg]").forEach((b) => b.classList.toggle("on", +b.dataset.pg === n)); };
    ov.querySelectorAll("[data-pg]").forEach((b) => { b.onclick = () => goPg(+b.dataset.pg); });
    pages.addEventListener("scroll", () => { const n = Math.round(pages.scrollLeft / Math.max(1, pages.clientWidth)); if (n !== st.page) { st.page = n; ov.querySelectorAll("[data-pg]").forEach((b) => b.classList.toggle("on", +b.dataset.pg === n)); } }, { passive: true });
    if (st.page) { const n = st.page, at = () => { pages.scrollLeft = n * pages.clientWidth; }; at(); requestAnimationFrame(at); }
    const ACT = { lap: () => lap(), pause, resume, stop };
    ov.querySelectorAll("[data-act]").forEach((b) => { b.onclick = ACT[b.dataset.act]; });
    if (pl) {
      $("plSkip").onclick = () => goSeg(pl.i + 1);
      ov.querySelectorAll("[data-seg]").forEach((r) => { r.onclick = async () => { const i = +r.dataset.seg, q = pl.segs[i]; if ((i !== pl.i || pl.over) && await TS.ask(`'${q.name}${q.no ? ` ${q.no}` : ""} · ${segTxt(q)}' 구간으로 옮길까요?`, "옮기기")) goSeg(i); }; });
    }
    if (st.fix) onPos({ coords: { latitude: st.fix.lat, longitude: st.fix.lng, accuracy: st.fix.accuracy } });
    if (DEMO) setGps("ok", "테스트 모드 (가짜 GPS)");
    $("tkHomeLive").onclick = () => { hide(); if (TS.goHome) TS.goHome(); }; // 기록은 계속, 홈의 '기록 중 — 돌아가기'로 다시 열기
    updateLive();
  }
  function curSpeed() { // 최근 20초 평균 (m/s)
    const n = st.points.length;
    if (n < 2) return 0;
    const tNow = st.points[n - 1][2];
    let i = n - 1;
    while (i > 0 && tNow - st.points[i - 1][2] <= 20) i--;
    const dt = tNow - st.points[i][2], dd = st.cum[n - 1] - st.cum[i];
    return dt > 0 ? dd / dt : 0;
  }
  function updateLive() {
    if (!st) return;
    stepPlan();
    if (!$("tkDist")) return;
    paintPlan();
    const sec = elapsed() / 1000;
    const bike = st.sport === "bike";
    $("tkDist").textContent = fmtKm(st.dist); $("tkDist").classList.toggle("lg", st.dist >= 99995);
    $("tkTime").textContent = fmtDur(sec);
    const bpm = TS.HR && TS.HR.current();
    if (bpm && st.status === "running" && (!st.hrs.length || sec - st.hrs[st.hrs.length - 1][0] >= 5)) st.hrs.push([Math.round(sec), bpm]);
    const avgV = sec > 0 ? st.dist / sec : 0, cur = curSpeed();
    $("tkAvg").textContent = bike ? (avgV * 3.6).toFixed(1) : st.dist > 20 ? fmtPace(1000 / avgV) : "-'--\"";
    $("tkCur").textContent = bike ? (cur * 3.6).toFixed(1) : cur > 0.3 ? fmtPace(1000 / cur) : "-'--\"";
    // 목표 거리 진행
    if (st.goalM && $("tkGoalBar")) {
      const pct = Math.min(100, (st.dist / st.goalM) * 100);
      const left = Math.max(0, st.goalM - st.dist);
      $("tkGoalBar").style.width = pct + "%";
      $("tkGoalTxt").textContent = `목표 ${fmtKm(st.goalM)}km 중 ${Math.round(pct)}%`;
      $("tkGoalLeft").textContent = left > 0 ? `남은 ${fmtKm(left)}km${avgV > 0.5 ? ` · 약 ${fmtDur(left / avgV)} 더` : ""}` : "목표 달성!";
      if (!st.half && pct >= 50) { st.half = true; speak("목표 거리의 절반을 지났어요"); }
      if (!st.goalDone && left <= 0) { st.goalDone = true; if (TS.buzz) TS.buzz([300, 150, 300, 150, 300]); speak("목표 거리 달성! 수고했어요"); }
    }
    if ($("tkLapT")) { $("tkLapT").textContent = fmtDur(sec - st.lapT); $("tkLapD").textContent = ((st.dist - st.lapD) / 1000).toFixed(2); const lb = $("tkLaps"), h = lapsHtml(st.laps, bike); if (lb.dataset.n !== String(st.laps.length)) { lb.innerHTML = h; lb.dataset.n = st.laps.length; const tS = st.laps.reduce((a, l) => a + l.sec, 0), tM = st.laps.reduce((a, l) => a + l.m, 0); $("tkLapA").textContent = st.laps.length && tM > 20 ? (bike ? ((tM / tS) * 3.6).toFixed(1) : fmtPace((tS * 1000) / tM)) : "-"; $("tkLapAL").textContent = (bike ? "랩 평균 속도 km/h" : "랩 평균 페이스") + (st.laps.length ? ` · ${st.laps.length}랩` : " · 랩을 찍으면 보여요"); } }
    const box = $("tkSplits");
    if (st.splits.length) {
      box.style.display = "";
      const unit = splitUnit() / 1000;
      const rows = (n) => { box.innerHTML = `<div class="eyebrow">구간 기록</div>` + st.splits.slice(-n).reverse().map((s) =>
        `<div class="pr-row"><span>${s.km}km</span><b>${bike ? `${((unit * 3600) / s.sec).toFixed(1)} km/h` : fmtPace(s.sec / unit)}</b></div>`).join(""); };
      for (let n = 3; n; n--) { rows(n); if (P() ? $("tkRec").scrollHeight <= $("tkRec").clientHeight : $("tkLive").offsetHeight <= ov.clientHeight) break; if (n === 1) box.style.display = "none"; } // 랩·일시정지 버튼이 화면 밖으로 밀리지 않게, 자리가 모자라면 줄 수를 줄여요
    }
  }
  // 🏁 랩: 누를 때마다 이번 바퀴의 시간·거리를 기록해요 (② 랩 페이지에서 봐요)
  function lap(quiet) {
    if (!st) return;
    const t = elapsed() / 1000;
    const L = { lap: st.laps.length + 1, sec: Math.round(t - st.lapT), m: Math.round(st.dist - st.lapD) };
    st.laps.push(L); st.lapT = t; st.lapD = st.dist;
    if (quiet === true) return;
    if (TS.buzz) TS.buzz(150);
    speak(`랩 ${L.lap}. ${fmtDur(L.sec)}`);
    if ($("tkLapN")) $("tkLapN").textContent = st.laps.length;
    updateLive();
  }
  function lapsHtml(laps, bike) {
    if (!laps.length) return '<p class="hint" style="margin:0;text-align:center">랩 버튼을 누르면 여기에 바퀴마다 시간·거리가 쌓여요.</p>';
    const best = Math.min(...laps.map((l) => l.sec));
    const tS = laps.reduce((a, l) => a + l.sec, 0), tM = laps.reduce((a, l) => a + l.m, 0);
    const avg = `<div class="lap-row lap-avg"><span>평균</span><b>${fmtDur(Math.round(tS / laps.length))}</b><b>${(tM / laps.length / 1000).toFixed(2)}km</b><b>${tM > 20 ? (bike ? ((tM / tS) * 3.6).toFixed(1) + "km/h" : fmtPace((tS * 1000) / tM)) : "-"}</b></div>`;
    return avg + `<div class="lap-row lap-h"><span>랩</span><span>시간</span><span>거리</span><span>${bike ? "속도" : "페이스"}</span></div>` +
      laps.slice().reverse().map((l) => `<div class="lap-row${l.sec === best && laps.length > 1 ? " best" : ""}"><span>${l.lap}</span><b>${fmtDur(l.sec)}</b><span>${(l.m / 1000).toFixed(2)}km</span><span>${l.m > 20 ? (bike ? ((l.m / l.sec) * 3.6).toFixed(1) + "km/h" : fmtPace((l.sec * 1000) / l.m)) : "-"}</span></div>`).join("");
  }
  TS.lapsHtml = lapsHtml;
  function pause() {
    st.pausedAt = Date.now();
    st.acc += st.pausedAt - st.lastResume;
    st.status = "paused";
    speak("일시정지");
    renderLive();
  }
  function resume() {
    st.lastResume = Date.now();
    st.status = "running";
    st.gap = true;
    speak("다시 시작합니다");
    renderLive();
  }
  async function stop() {
    if (!await TS.ask("운동을 끝낼까요?", "끝내기")) return;
    st.status = "done";
    clearInterval(st.tick);
    stopWatch();
    releaseLock();
    if (st.laps.length && st.dist - st.lapD > 5) lap(true); // 마지막 바퀴도 랩으로
    speak(`운동 완료. ${fmtKm(st.dist)}킬로미터`);
    renderDone();
  }

  // ---------- 완료·저장 ----------
  function routeSvg(points, w = 300, h = 180) {
    if (!points || points.length < 2) return "";
    const la = points.map((p) => p[0]), lo = points.map((p) => p[1]);
    let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity; // 하나씩 비교: 아주 긴 기록도 오류 없이
    for (let i = 0; i < la.length; i++) { if (la[i] < minLa) minLa = la[i]; if (la[i] > maxLa) maxLa = la[i]; if (lo[i] < minLo) minLo = lo[i]; if (lo[i] > maxLo) maxLo = lo[i]; }
    const k = Math.cos((((minLa + maxLa) / 2) * Math.PI) / 180);
    const sx = (maxLo - minLo) * k || 1e-6, sy = maxLa - minLa || 1e-6;
    const s = Math.min((w - 20) / sx, (h - 20) / sy);
    const ox = (w - sx * s) / 2, oy = (h - sy * s) / 2;
    const pts = points.map((p) => `${(ox + (p[1] - minLo) * k * s).toFixed(1)},${(h - oy - (p[0] - minLa) * s).toFixed(1)}`).join(" ");
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-height:${h}px"><polyline points="${pts}" fill="none" stroke="#1d6bf3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  TS.routeSvg = routeSvg;

  function defaultTitle(sport, d = new Date()) {
    const h = d.getHours();
    const when = h < 5 ? "새벽" : h < 11 ? "아침" : h < 14 ? "점심" : h < 18 ? "오후" : h < 21 ? "저녁" : "밤";
    return `${TS.DAYS[(d.getDay() + 6) % 7]}요일 ${when} ${SP[sport].name}`;
  }
  TS.defaultTitle = defaultTitle;

  async function todaysSessions() {
    const { data } = await TS.mine(TS.db.from(TS.TABLE).select("id,title,completed")).eq("date", iso(new Date()));
    return (data || []).filter((s) => !s.completed);
  }

  function hrStat() {
    const v = (st && st.hrs || []).map((x) => x[1]);
    return v.length ? { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: v.reduce((m, x) => (x > m ? x : m), -Infinity) } : {};
  }
  // 힘든 정도(RPE) 막대: 숫자 · 말 · 색을 같이 바꿔요 (직접 기록하기 · 운동 끝 화면)
  function paintRpe(el, out) {
    const v = +el.value, [t, z] = RPE_TXT[v].split(" · Z"), box = el.closest(".rp");
    box.style.setProperty("--rc", (window.ZONE ? window.ZONE.colors : [])[z - 1] || "#3b82f6"); el.style.setProperty("--pn", ((v - 1) / 9).toFixed(3));
    out.innerHTML = `<u>${v}</u>${t}`;
  }
  async function renderDone() {
    const sec = elapsed() / 1000;
    const bike = st.sport === "bike";
    const sess = await todaysSessions();
    ov.innerHTML = `<div class="trk">
      <div class="eyebrow">운동 완료</div>
      <div class="num hero">${fmtKm(st.dist)}</div><div class="hero-unit">킬로미터</div>
      <div class="trio">
        <div><b class="num">${bike ? ((st.dist / Math.max(sec, 1)) * 3.6).toFixed(1) : fmtPace(st.dist > 0 ? (sec * 1000) / st.dist : 0)}</b><span>${bike ? "평균 km/h" : "평균 페이스"}</span></div>
        <div><b class="num">${fmtDur(sec)}</b><span>시간</span></div>
        <div><b class="num">${hrStat().avg || st.splits.length}</b><span>${hrStat().avg ? "평균 심박" : "구간"}</span></div>
      </div>
      ${hrStat().avg ? `<p class="hint" style="text-align:center">평균 ${hrStat().avg}bpm · 최고 ${hrStat().max}bpm (가민 시계 심박)</p>` : ""}
      <div class="card mt">${routeSvg(st.points) || '<p class="hint">GPS 경로가 없어요.</p>'}</div>
      ${st.laps.length ? `<div class="card lap-list"><div class="eyebrow">랩 기록 (${st.laps.length})</div>${lapsHtml(st.laps, bike)}</div>` : ""}
      <div style="display:grid;gap:12px">
        <label>제목 <input id="tkTitle" value="${esc(defaultTitle(st.sport, new Date(st.startedAt)))}" maxlength="100" /></label>
        <label class="rp">힘든 정도<b id="tkRpeV"></b><input type="range" id="tkRpe" min="1" max="10" value="5" /></label>
        <label>오늘의 계획과 연결 (완료로 표시돼요)
          <select id="tkSess"><option value="">연결 안 함</option>${sess.map((s) =>
            `<option value="${esc(s.id)}"${s.id === st.sessionId ? " selected" : ""}>${esc(s.title)}</option>`).join("")}</select></label>
        <label>메모 <textarea id="tkNote" rows="3" placeholder="컨디션, 날씨, 코스 등"></textarea></label>
      </div>
      <div class="ctrl" style="gap:10px">
        <button type="button" class="danger" id="tkDiscard" style="width:auto;height:auto;border-radius:12px;padding:14px 18px">버리기</button>
        <button type="button" class="primary" id="tkSave" style="width:auto;height:auto;border-radius:12px;padding:14px 28px;flex:1">저장</button>
      </div>
    </div>`;
    $("tkRpe").oninput = () => paintRpe($("tkRpe"), $("tkRpeV")); $("tkRpe").oninput();
    $("tkDiscard").onclick = async () => { if (await TS.ask("이 기록을 버릴까요? 되돌릴 수 없어요.", "버리기")) closeAll(); };
    $("tkSave").onclick = save;
  }

  async function linkSession(id) {
    if (!id) return;
    await TS.db.from(TS.TABLE).update({ completed: true }).eq("id", id);
    TS.reload();
  }

  async function save() {
    $("tkSave").disabled = true;
    const sid = $("tkSess").value || null;
    const row = {
      started_at: st.startedAt,
      sport: st.sport,
      title: $("tkTitle").value.trim() || defaultTitle(st.sport),
      distance_m: Math.round(st.dist),
      duration_s: Math.round(elapsed() / 1000),
      rpe: +$("tkRpe").value,
      route: st.points,
      splits: st.splits.concat(st.laps), // 랩도 같이 저장 (lap 표시가 붙어 있어요)
      notes: $("tkNote").value.trim() || null,
      visibility: TS.privacy().visibility, // 커뮤니티에는 자동으로 안 올려요 (저장만)
      source: DEMO ? "demo" : "gps",
      session_id: sid,
    };
    const hs = hrStat();
    if (hs.avg) Object.assign(row, { avg_hr: hs.avg, max_hr: hs.max, hr_series: st.hrs, device: TS.HR.name || "심박 센서" });
    const saved = await TS.addActivity(row);
    if (!saved || saved.unsaved) {
      // 💾 서버에도 휴대폰에도 저장하지 못했어요 — 기록(임시 보관본)을 지우지 않고 다시 시도할 수 있게 둬요
      saveDraft(true);
      $("tkSave").disabled = false;
      alert("기록을 아직 저장하지 못했어요.\n인터넷 연결과 휴대폰 저장 공간을 확인한 뒤 [저장]을 다시 눌러 주세요.\n(앱을 닫아도 이 기록은 보관돼 있어요)");
      return;
    }
    await linkSession(sid);
    closeAll();
    if (TS.showTab) TS.showTab("activity");
    if (TS.openActivity) TS.openActivity(saved, true);
    // ⭐ 운동 끝낸 좋은 순간에 가끔(반년에 1번) 앱 평가 살짝 부탁 — 이미 평가했으면 안 떠요
    if (TS.maybeAskReview) setTimeout(() => TS.maybeAskReview(), 1500);
  }

  // ---------- 직접 기록 ----------
  const mf = $("manualForm");
  $("mSport").innerHTML = [["run", "달리기"], ["bike", "자전거"], ["swim", "수영"], ["tri", "철인3종"]].map(([k, t], i) => `<label><input type="radio" name="sport" value="${k}"${i ? "" : " checked"} /><i>${k === "tri" ? TS.ic("tri", 1) : TS.spIco(SP[k].cat)}</i>${t}</label>`).join("");
  function syncManualUnit() { const m = mf.sport.value === "swim"; $("mDistU").textContent = m ? "m" : "km"; mf.distance.placeholder = m ? "1500" : "10"; }
  const syncManualRpe = () => paintRpe(mf.rpe, $("mRpeT"));
  TS.openManual = function (opts = {}) {
    mf.reset();
    mf.sport.value = opts.sport && SP[opts.sport] ? opts.sport : "run";
    mf.date.value = iso(new Date());
    const now = new Date();
    mf.time.value = `${TS.pad(now.getHours())}:${TS.pad(now.getMinutes())}`;
    mf.title.value = opts.title || "";
    mf.dataset.session = opts.sessionId || "";
    mf.vis.value = TS.privacy().visibility;
    syncManualUnit(); syncManualRpe();
    $("manualDlg").showModal();
  };
  $("mSport").onchange = syncManualUnit;
  mf.duration.addEventListener("input", () => { // 4530 → 45:30
    const v = TS.E ? TS.E.autoTime(mf.duration.value) : mf.duration.value;
    if (v !== mf.duration.value) mf.duration.value = v;
  });
  mf.rpe.oninput = syncManualRpe;
  $("mCancel").onclick = () => $("manualDlg").close();
  let mfBusy = false; // 저장하는 동안 한 번 더 눌러도 기록이 두 개 생기지 않게
  mf.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (mfBusy) return;
    const dur = TS.parseTime(mf.duration.value);
    if (!dur) { alert("운동 시간을 45:30 또는 1:05:00처럼 적어 주세요."); return; }
    const raw = parseFloat(mf.distance.value);
    const distM = isFinite(raw) ? (mf.sport.value === "swim" ? raw : raw * 1000) : 0;
    const started = new Date(`${mf.date.value}T${mf.time.value || "07:00"}:00`);
    const row = {
      started_at: started.toISOString(),
      sport: mf.sport.value,
      title: mf.title.value.trim() || defaultTitle(mf.sport.value, started),
      distance_m: Math.round(distM),
      duration_s: Math.round(dur),
      rpe: +mf.rpe.value,
      route: null, splits: null,
      notes: mf.notes.value.trim() || null,
      visibility: mf.vis.value,
      source: "manual",
      session_id: mf.dataset.session || null,
    };
    const go = mf.querySelector('[type="submit"]');
    mfBusy = true; if (go) go.disabled = true;
    let saved = null; try { saved = await TS.addActivity(row); } catch (err) { /* 아래에서 알려요 */ } finally { mfBusy = false; if (go) go.disabled = false; }
    if (!saved || saved.unsaved) { alert("기록을 아직 저장하지 못했어요.\n인터넷 연결과 휴대폰 저장 공간을 확인한 뒤 다시 저장해 주세요."); return; } // 적은 내용은 창에 그대로 남아요
    await linkSession(row.session_id);
    $("manualDlg").close();
    if (TS.showTab) TS.showTab("activity");
    if (TS.openActivity) TS.openActivity(saved, true);
  });
  TS.RPE_TXT = RPE_TXT; TS.paintRpe = paintRpe;
})();

// ===================================================================
// 🚴 자전거 라이딩 가이드 (즈위프트식 인라이드) — "이 훈련 시작"에서 열림
//   · 몇 초에 몇 W 밟아야 하는지 구간을 한 개씩, 카운트다운과 함께 보여줘요
//   · 강도 구간(Z2~Z5)에는 유지할 심박을 옆에 적어요 (워밍업·회복은 생략)
// ===================================================================
(function () {
  const TS = window.TS; if (!TS) return;
  const $ = (id) => document.getElementById(id);
  const B = () => window.BIKELIB;
  const HZ = [0, 1, 2, 3, 4, 5, 5]; // 파워존(1~6) → 심박존(1~5) 대응
  let ov, state = null, timer = null;

  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  function fmtClock(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  function fmtDur(sec) { sec = Math.round(sec); if (sec < 60) return sec + "초"; const m = Math.floor(sec / 60), s = sec % 60; return s ? m + "분 " + s + "초" : m + "분"; }
  const wattOf = (pct, ftp) => (ftp ? Math.max(5, Math.round((pct / 100 * ftp) / 5) * 5) : null);
  const zoneOf = (pct) => (B() ? B().zoneOf(pct) : 1);
  const PZ = () => (B() ? B().PZ : []);
  function powerTxt(pct, ftp) { const w = wattOf(pct, ftp); return w ? w + "W" : Math.round(pct) + "%"; }
  const rowTxt = (b, ftp) => (b.to ? `${powerTxt(b.pct, ftp).replace("W", "")}→${powerTxt(b.to, ftp)}` : powerTxt(b.pct, ftp)); // 서서히 오르내리는 구간은 처음→끝
  const nowPct = (b, left) => (b.to ? b.pct + (b.to - b.pct) * (1 - left / b.sec) : b.pct); // 지금 이 순간의 목표
  // 강도 구간에 유지할 심박 (워밍업·Z1 회복은 생략 — 사용자 요청)
  function hrGuide(pct, kind) {
    if (kind === "wu") return "";
    const pz = zoneOf(pct); if (pz < 2 || pz > 5) return ""; // Z2~Z5만 심박 안내 (워밍업·회복 Z1·전력 Z6 제외)
    if (!window.ZONE || !window.ZONE.maxHr) return "";
    const M = window.ZONE.maxHr(); if (!M || !M.v) return "";
    return "심박 Z" + HZ[pz] + " " + window.ZONE.bpm(HZ[pz], M.v);
  }
  // 세그먼트를 1개씩(반복·시퀀스 펼침)으로 — 각 블록 {sec, pct, kind, label}
  function expand(segs) {
    const out = []; const add = (sec, pct, kind, to, rpm) => { sec = Math.round(sec * 60); if (sec > 0) out.push({ sec, pct, kind, to: to || 0, rpm: rpm || 0 }); };
    (segs || []).forEach((s) => {
      if (s.w) add(s.m, s.to ? s.p : 50, "wu", s.to || 70);
      else if (s.cd) add(s.m, s.p || 50, "cd", s.to);
      else if (s.r) { for (let i = 0; i < s.r; i++) (s.seq || [s.on, s.off]).forEach(([m, p, to, c]) => add(m, p, "work", to, c)); }
      else add(s.m, s.p, "steady", s.to, s.c);
    });
    return out;
  }
  function kindLabel(b) {
    const pz = zoneOf(b.to ? (b.pct + b.to) / 2 : b.pct);
    if (b.kind === "wu") return "워밍업";
    if (b.kind === "cd") return "쿨다운";
    if (pz >= 4) return "강하게";
    if (pz === 3) return "템포";
    if (pz <= 1) return "회복";
    return "지구력";
  }

  function ensure() {
    if (ov) return;
    ov = document.createElement("div"); ov.id = "bgOv"; document.body.appendChild(ov);
    TS.guideCss();
  }
  let cssOn = false;
  TS.guideCss = function () { // 달리기 스케줄 화면(위 renderLive)도 같은 모양을 써요
    if (cssOn) return; cssOn = true;
    const css = document.createElement("style"); css.textContent = `
      #bgOv{position:fixed;inset:0;z-index:4000;display:none;flex-direction:column;
        background:var(--bg,#24262b);color:var(--text,#f3f5f9);
        padding-top:var(--safe-top,env(safe-area-inset-top,0px));padding-bottom:env(safe-area-inset-bottom,0px)}
      #bgOv.show{display:flex}
      .bg-top{display:flex;align-items:center;gap:10px;padding:9px 16px;border-bottom:1px solid var(--line,#393b41);flex:0 0 auto}
      .bg-top .x{display:flex;align-items:center;justify-content:center;background:var(--panel2,#3e4147);color:var(--text,#f3f5f9);border:0;border-radius:10px;width:34px;height:34px;font-size:17px;line-height:1;padding:0;cursor:pointer;flex:0 0 auto}
      .bg-name{font-weight:800;font-size:15px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bg-total{font-size:13px;color:var(--muted,#abb0b9);flex:0 0 auto}
      .bg-total b{color:var(--text,#f3f5f9);font-variant-numeric:tabular-nums}
      .bg-now{flex:0 0 auto;margin:8px 16px 4px;border:2px solid var(--accent,#3b82f6);border-radius:14px;padding:10px 14px;text-align:center;background:var(--panel,#313339)}
      .bg-zline{font-size:13px;font-weight:800;letter-spacing:.3px}
      .bg-watt{font-size:42px;font-weight:900;line-height:1.02;margin:1px 0;font-variant-numeric:tabular-nums}
      .bg-left{font-size:17px;font-weight:700;color:var(--text,#f3f5f9);font-variant-numeric:tabular-nums}
      .bg-hr{margin-top:5px;font-size:13px;font-weight:800;color:var(--hr-col,#bae6fd)}
      .bg-hr .live{color:var(--muted,#abb0b9);font-weight:600;margin-left:6px}
      .bg-rh{color:var(--hr-col,#bae6fd);font-weight:700;font-size:12px;flex:0 0 auto}
      .bg-cad{margin-top:4px;font-size:12.5px;color:var(--muted,#abb0b9)}
      .bg-next{flex:0 0 auto;margin:4px 16px 0;font-size:13px;color:var(--muted,#abb0b9);text-align:center}
      .bg-next b{color:var(--text,#f3f5f9)}
      .bg-list{flex:1 1 auto;min-height:0;overflow-y:auto;margin:6px 0 0;padding:0 12px 8px}
      .bg-row{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;font-size:13px;opacity:.6}
      .bg-row.cur{opacity:1;background:var(--panel2,#3e4147);box-shadow:inset 0 0 0 1.5px var(--line2,#4b4e54)}
      .bg-row.done{opacity:.32}
      .bg-dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto}
      .bg-rl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bg-rl b{font-weight:800}
      .bg-rt{color:var(--muted,#abb0b9);font-variant-numeric:tabular-nums;flex:0 0 auto}
      .bg-ctrl{flex:0 0 auto;display:flex;gap:10px;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line,#393b41)}
      .bg-ctrl button{flex:1;border:0;border-radius:14px;padding:15px;font-size:16px;font-weight:800;cursor:pointer}
      .bg-ctrl .pause{background:var(--panel2,#3e4147);color:var(--text,#f3f5f9)}
      .bg-ctrl .stop{background:#ef4444;color:#fff}
      .bg-done{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:24px}
      .bg-done .big{display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:rgba(59,130,246,.2);color:#8ab4ff} .bg-done .big svg{width:38px;height:38px;color:inherit}
      .bg-done .t{font-size:20px;font-weight:800}
      .bg-done .s{color:var(--muted,#abb0b9);font-size:14px}
      .bg-chart{flex:0 0 auto;margin:6px 16px 2px}
    `;
    document.head.appendChild(css);
  }

  function show() { ov.classList.add("show"); document.body.style.overflow = "hidden"; }
  function hide() { ov.classList.remove("show"); document.body.style.overflow = ""; }
  function release() { try { if (state && state.lock) state.lock.release(); } catch (e) { /* 무시 */ } }
  function vib(ms) { if (TS.buzz) TS.buzz(ms); }

  TS.openBikeGuide = function (plan) {
    if (!B() || !plan || !plan.segs) return;
    ensure();
    const blocks = expand(plan.segs); if (!blocks.length) return;
    const cum = []; let acc = 0; blocks.forEach((b) => { acc += b.sec; cum.push(acc); });
    state = { plan, blocks, cum, total: acc, elapsed: 0, paused: true, i: 0, hrs: [], lock: null, sessionId: plan.sessionId || null };
    renderShell(); show();
    try { if ("wakeLock" in navigator) navigator.wakeLock.request("screen").then((l) => { if (state) state.lock = l; }).catch(() => {}); } catch (e) { /* 무시 */ }
  };

  function renderShell() {
    const p = state.plan, ftp = p.ftp;
    const chart = B().chart ? B().chart({ segs: p.segs, ftp: ftp, zones: B().zones(p.segs) }) : "";
    const rows = state.blocks.map((b, i) => {
      const p0 = b.to ? (b.pct + b.to) / 2 : b.pct, z = zoneOf(p0), col = (PZ()[z - 1] || {}).c || "#888", hr = hrGuide(p0, b.kind);
      return `<div class="bg-row" data-i="${i}"><span class="bg-dot" style="background:${col}"></span>
        <span class="bg-rl"><b>${esc(rowTxt(b, ftp))}</b> · ${esc(kindLabel(b))}${b.rpm ? ` · ${b.rpm}rpm` : ""}</span>
        ${hr ? `<span class="bg-rh">${esc(hr)}</span>` : ""}<span class="bg-rt">${esc(fmtDur(b.sec))}</span></div>`;
    }).join("");
    ov.innerHTML = `
      <div class="bg-top"><button type="button" class="x" id="bgX" aria-label="닫기">✕</button>
        <div class="bg-name">${esc(p.name || "라이딩")}</div>
        <div class="bg-total">종료까지 <b id="bgTotal">${fmtClock(state.total)}</b></div></div>
      ${chart ? `<div class="bg-chart">${chart}</div>` : ""}
      <div class="bg-now" id="bgNow"></div>
      <div class="bg-next" id="bgNext"></div>
      <div class="bg-list" id="bgList">${rows}</div>
      <div class="bg-ctrl"><button type="button" class="pause" id="bgPause">시작</button>
        <button type="button" class="stop" id="bgStop">종료</button></div>`;
    state.rows = Array.prototype.slice.call(ov.querySelectorAll(".bg-row"));
    $("bgX").onclick = () => quit(true);
    $("bgStop").onclick = () => finish();
    $("bgPause").onclick = togglePause;
    paint();
  }

  function curIndex() { const e = state.elapsed; for (let i = 0; i < state.cum.length; i++) if (e < state.cum[i]) return i; return state.cum.length - 1; }

  function paint() {
    if (!state) return;
    const ftp = state.plan.ftp, i = curIndex(), b = state.blocks[i];
    const left = Math.max(0, state.cum[i] - state.elapsed), pct = nowPct(b, left);
    const z = zoneOf(pct), pz = PZ()[z - 1] || { c: "#888", name: "" };
    const hr = hrGuide(pct, b.kind);
    const liveBpm = (TS.HR && TS.HR.status === "on" && TS.HR.current()) ? TS.HR.current() : null;
    const now = $("bgNow");
    now.style.borderColor = pz.c;
    now.innerHTML = `<div class="bg-zline" style="color:${pz.c}">Z${z} ${esc(pz.name)}${b.kind === "wu" ? " · 워밍업" : b.kind === "cd" ? " · 쿨다운" : ""}</div>
      <div class="bg-watt">${esc(powerTxt(pct, ftp))}</div>
      <div class="bg-left">${fmtClock(left)} 남음${b.rpm ? ` · ${b.rpm}rpm` : b.to && b.kind !== "wu" && b.kind !== "cd" ? ` · ${b.to > b.pct ? "서서히 올리기" : "서서히 내리기"}` : ""}</div>
      ${hr ? `<div class="bg-hr">${esc(hr)} 유지${liveBpm ? `<span class="live">지금 ${liveBpm}</span>` : ""}</div>` : (liveBpm ? `<div class="bg-hr"><span class="live">심박 ${liveBpm}</span></div>` : "")}`;
    const nb = state.blocks[i + 1];
    $("bgNext").innerHTML = nb ? `다음 ▸ <b>${esc(rowTxt(nb, ftp))}</b> · ${esc(fmtDur(nb.sec))} (${esc(kindLabel(nb))})` : "마지막 구간이에요 — 끝까지!";
    $("bgTotal").textContent = fmtClock(state.total - state.elapsed);
    if (state.rows) state.rows.forEach((r, k) => { r.classList.toggle("cur", k === i); r.classList.toggle("done", k < i); });
    if (state.rows && state.rows[i] && state.lastCur !== i) { try { state.rows[i].scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ } }
    state.lastCur = i;
  }

  function tick() {
    if (!state || state.paused) return;
    state.elapsed++;
    if (TS.HR && TS.HR.status === "on") { const v = TS.HR.current(); if (v) state.hrs.push(v); }
    const prev = state.i; const now = curIndex();
    if (now !== prev) { state.i = now; vib(70); } // 구간이 바뀌면 짧게 진동
    if (state.elapsed >= state.total) { paint(); finish(); return; }
    paint();
  }

  function togglePause() {
    if (!state) return;
    state.paused = !state.paused;
    $("bgPause").textContent = state.paused ? "계속" : "일시정지";
    if (!state.paused && !timer) timer = setInterval(tick, 1000);
    if (state.paused && timer) { clearInterval(timer); timer = null; }
  }

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  async function quit(ask) {
    if (ask && state && state.elapsed > 5 && !state.done) { if (!await TS.ask("라이딩을 끝낼까요? 기록은 저장되지 않아요.", "끝내기")) return; }
    stopTimer(); release(); state = null; hide();
  }

  function hrStat() {
    const a = (state.hrs || []).filter((x) => x > 0); if (!a.length) return {};
    return { avg: Math.round(a.reduce((x, y) => x + y, 0) / a.length), max: Math.max.apply(null, a) };
  }

  async function finish() {
    if (!state) return;
    stopTimer(); release(); state.done = true;
    const dur = Math.max(1, Math.round(state.elapsed));
    const list = $("bgList"); if (list) list.remove();
    const now = $("bgNow"); const next = $("bgNext"); if (next) next.remove();
    ov.querySelector(".bg-ctrl").innerHTML = `<button type="button" class="stop" id="bgSave" style="background:var(--accent,#3b82f6)">기록 저장</button>
      <button type="button" class="pause" id="bgClose">닫기</button>`;
    if (now) now.outerHTML = `<div class="bg-done"><div class="big">${TS.ICO.check}</div><div class="t">라이딩 완료!</div>
      <div class="s">${esc(state.plan.name || "")} · ${fmtClock(dur)}${hrStat().avg ? ` · 평균 심박 ${hrStat().avg}bpm` : ""}</div></div>`;
    $("bgClose").onclick = () => quit(false);
    $("bgSave").onclick = async () => {
      $("bgSave").disabled = true;
      const row = {
        started_at: new Date(Date.now() - dur * 1000).toISOString(),
        sport: "bike", title: state.plan.title || (state.plan.name || "라이딩"),
        distance_m: 0, duration_s: dur, rpe: 5, route: null, splits: null,
        notes: "라이딩 가이드로 완료: " + (state.plan.name || ""),
        visibility: (TS.privacy && TS.privacy().visibility) || "all",
        source: "guide", session_id: state.sessionId || null,
      };
      const hs = hrStat(); if (hs.avg) Object.assign(row, { avg_hr: hs.avg, max_hr: hs.max, hr_series: state.hrs, device: (TS.HR && TS.HR.name) || "심박 센서" });
      const saved = await TS.addActivity(row);
      if (!saved || saved.unsaved) { $("bgSave").disabled = false; alert("기록을 아직 저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요."); return; }
      if (state.sessionId) { try { await TS.db.from(TS.TABLE).update({ completed: true }).eq("id", state.sessionId); TS.reload(); } catch (e) { /* 무시 */ } }
      quit(false);
      if (TS.showTab) TS.showTab("activity");
      if (TS.openActivity) TS.openActivity(saved, true);
    };
  }
})();
