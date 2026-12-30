// ⏰ 오늘 훈련 알림 — 훈련이 있는 날, 고른 시간에 휴대폰이 알려 줘요 (나 → 앱 설정 → 알림).
// 서버가 보내는 푸시가 아니라, 앞으로 30일치를 휴대폰에 미리 맞춰 두는 방식이에요 (인터넷이 없어도 울려요).
//  · 앱을 열 때와 달력이 바뀔 때마다 새로 맞춰요: 훈련이 바뀌면 알림 글도 바뀌고, 쉬는 날·이미 끝낸 날은 안 울려요.
//  · 부품은 @capacitor/local-notifications(native/package.json) — 이게 든 앱에서만 칸이 보여요. 네이티브 빌드를 새로 해야 들어가요.
//  · 켬·시간은 휴대폰마다 따로예요 (localStorage zone.remind).
(function () {
  const TS = window.TS;
  if (!TS || !TS.db) return;
  const KEY = "zone.remind", CH = "training", DAYS = 30, ID0 = 71000; // 아이폰은 맞춰 둘 수 있는 알림이 64개까지라 30일치만
  const plug = () => { const C = window.Capacitor; return (C && C.Plugins && C.Plugins.LocalNotifications) || null; };
  const android = () => !!(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === "android");
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  const get = () => { const s = saved() || {}; return { on: !!s.on, t: /^\d\d:\d\d$/.test(s.t || "") ? s.t : "07:00" }; };
  const put = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 무시 */ } };
  const label = (t) => { const [h, m] = (t || get().t).split(":").map(Number); return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(m).padStart(2, "0")}`; };

  // 하루치 알림 글 — 대회날은 대회 이름, 훈련이 둘이면 둘 다
  function textOf(rows, race) {
    if (race) return { title: `대회날 · ${race.name || "오늘이에요"}`, body: "준비한 대로, 처음은 천천히 가요." };
    const U = TS.ui, one = (s) => `${U.SPNAME[s.category] || s.category || "훈련"}${s.duration_min ? ` ${s.duration_min}분` : ""}`;
    if (rows.length === 1) return { title: `오늘 훈련 · ${one(rows[0])}`, body: U.bare(rows[0]) || "눌러서 오늘 훈련을 확인해요." };
    return { title: `오늘 훈련 ${rows.length}개`, body: rows.map((s) => [U.slotOf(s), one(s)].filter(Boolean).join(" ")).join(" · ") };
  }
  async function build() { // 못 불러오면 null (맞춰 둔 알림은 그대로 둬요)
    const now = new Date(), from = TS.iso(now), to = TS.iso(TS.addDays(now, DAYS - 1)), [h, m] = get().t.split(":").map(Number);
    const { data, error } = await TS.mine(TS.db.from(TS.TABLE).select("date,title,start_time,category,duration_min,completed")).gte("date", from).lte("date", to).order("date").order("start_time", { nullsFirst: true });
    if (error) return null;
    const races = ((TS.getProfile && TS.getProfile()) || {}).races || [], out = [];
    for (let i = 0; i < DAYS; i++) {
      const d = TS.addDays(now, i), day = TS.iso(d), at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
      if (at <= now) continue;
      const rows = (data || []).filter((s) => s.date === day && !s.completed && s.category !== "휴식"), race = races.find((r) => r.date === day);
      if (rows.length || race) out.push(Object.assign({ id: ID0 + i, at }, textOf(rows, race)));
    }
    return out;
  }

  let busy = false, again = false, last = null, lastAt = 0, timer = 0;
  async function sync() {
    const P = plug();
    if (!P) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const on = get().on, list = on ? (TS.auth && TS.auth.user ? await build() : null) : [];
      if (list) {
        const sig = JSON.stringify(list.map((n) => [+n.at, n.title, n.body]));
        if (sig !== last) {
          const old = ((await P.getPending()) || {}).notifications || [];
          if (old.length) await P.cancel({ notifications: old.map((n) => ({ id: n.id })) });
          if (list.length) await P.schedule({ notifications: list.map((n) => Object.assign({ id: n.id, title: n.title, body: n.body, schedule: { at: n.at, allowWhileIdle: true }, extra: { tab: "home" } }, android() ? { channelId: CH } : {})) });
          last = sig;
        }
        lastAt = Date.now();
      }
    } catch (e) { try { console.warn("[ZONE] remind", e); } catch (x) { /* 무시 */ } }
    busy = false;
    if (again) { again = false; sync(); }
  }
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(sync, ms || 2500); };

  // 휴대폰이 알림을 허용했는지 ("granted" | "denied" | "prompt")
  const allowed = async () => { try { return ((await plug().checkPermissions()) || {}).display || "denied"; } catch (e) { return "denied"; } };
  async function turn(on) { // 켤 때만 휴대폰에 허용을 물어봐요. 켜졌으면 true
    const P = plug();
    if (!P) return false;
    if (on) {
      let ok = await allowed();
      if (ok !== "granted") try { ok = ((await P.requestPermissions()) || {}).display; } catch (e) { ok = "denied"; }
      if (ok !== "granted") { put({ on: false, t: get().t }); return false; }
      if (android()) try { await P.createChannel({ id: CH, name: "오늘 훈련 알림", description: "훈련이 있는 날 알려 드려요", importance: 4, visibility: 1 }); } catch (e) { /* 무시 */ }
    }
    put({ on, t: get().t }); later(1);
    return on;
  }
  const setTime = (t) => { if (!/^\d\d:\d\d$/.test(t || "")) return; put({ on: get().on, t }); later(900); };
  // 달력에 계획을 처음 넣었을 때 딱 한 번 물어봐요
  async function offer() {
    if (!plug() || saved()) return;
    if (await allowed() === "denied") return;
    const yes = await TS.ask(`훈련이 있는 날 ${label()}에 알려 드릴까요?\n시간은 앱 설정 → 알림에서 바꿀 수 있어요.`, "알려 주세요", "괜찮아요");
    if (!yes) { put({ on: false, t: get().t }); return; }
    if (await turn(true)) TS.toast("훈련이 있는 날 알려 드릴게요");
  }

  window.addEventListener("ts:sessions", () => later());
  window.addEventListener("ts:profile", () => later());
  window.addEventListener("ts:auth", () => later());
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastAt > 6 * 36e5) later(); });
  try { TS.db.auth.onAuthStateChange((ev) => { // 로그아웃하면 맞춰 둔 알림을 지워요 (다음 사람에게 울리지 않게). 다시 로그인하면 새로 맞춰요
    if (ev !== "SIGNED_OUT" || !plug()) return;
    clearTimeout(timer); last = null;
    plug().getPending().then((r) => { const n = (r && r.notifications) || []; if (n.length) return plug().cancel({ notifications: n.map((x) => ({ id: x.id })) }); }).catch(() => { /* 무시 */ });
  }); } catch (e) { /* 무시 */ }
  if (plug()) try { // 알림을 누르면 홈(오늘 훈련)으로. 창이 열려 있거나 기록 중이면 보던 화면 그대로
    plug().addListener("localNotificationActionPerformed", () => setTimeout(() => { if (TS.showTab && !(window.ZONE_TOP && window.ZONE_TOP())) TS.showTab("home"); }, 300));
  } catch (e) { /* 무시 */ }

  TS.remind = { can: () => !!plug(), get, label, turn, setTime, allowed, offer, sync };
})();
