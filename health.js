// 🍎 애플 건강(HealthKit) 가져오기 — 아이폰·아이패드 전용.
// 건강앱의 운동 기록(달리기·자전거·수영)을 읽어 ZONE 활동으로 저장해요. 읽기 전용(건강앱에 쓰지 않음).
// 안드로이드에서는 동작하지 않아요 (안드로이드는 파일 가져오기만 — Health Connect 미사용).
// 웹·플러그인 없음·권한 거부 시 아무것도 안 해요 (기존 앱 동작에 지장 없음).
//
// ⚠️ 실제로 켜려면 (이 파일 코드 외에 필요한 설정):
//   1) HealthKit 플러그인 설치 — 맥에서 `npm i @capgo/capacitor-health@^6`
//      (Capacitor 6 호환 버전 확인 후. 플러그인마다 queryWorkouts(Capgo) 또는 queryHKitSampleType(perfood)로 다름 — 둘 다 대응함)
//   2) Xcode에서 'HealthKit' capability 켜기 (Signing & Capabilities) + NSHealthShareUsageDescription(patch-ios.js에 이미 있음)
//   3) `npx cap sync ios`, 실기기 테스트 (시뮬레이터는 건강 데이터가 비어 있어요)
//   4) 가져오기 화면(hub.js 가져오기 시트)에서 TS.health.importRecent()를 호출하는 버튼 연결 (아이폰에서만 노출)
(function () {
  const TS = window.TS;
  if (!TS) return;
  const C = window.Capacitor, P = C && C.Plugins;
  const native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const platform = (C && C.getPlatform && C.getPlatform()) || "web";
  const isIOS = native && platform === "ios"; // 아이폰 전용 (안드로이드 제외)
  // 설치된 HealthKit 플러그인 찾기 (등록 이름이 플러그인마다 달라서 몇 가지를 확인)
  const H = P && (P.CapacitorHealth || P.Health || P.CapacitorHealthkit || P.HealthKit);
  const canCapgo = !!(H && typeof H.queryWorkouts === "function");       // @capgo/capacitor-health
  const canPerfood = !!(H && typeof H.queryHKitSampleType === "function"); // @perfood/capacitor-healthkit
  function available() { return isIOS && (canCapgo || canPerfood); }

  // 애플 운동 종류 → ZONE 종목 키 (달리기·자전거·수영만, 나머지는 건너뜀)
  function toSport(t) {
    const s = String(t == null ? "" : t).toLowerCase();
    if (/run|jog|트레드|달리기|러닝/.test(s) || s === "37") return "run";       // 37 = HKWorkoutActivityTypeRunning
    if (/cycl|bik|자전거|사이클/.test(s) || s === "13") return "bike";          // 13 = Cycling
    if (/swim|수영/.test(s) || s === "46") return "swim";                      // 46 = Swimming
    return null;
  }
  function toActivity(w) {
    // Capgo: {workoutType,startDate,endDate,duration(초),totalDistance(m),totalEnergyBurned,sourceName}
    // perfood: {workoutActivityType,startDate,endDate,duration,totalDistance,totalEnergyBurned,source}
    const sport = toSport(w.workoutType != null ? w.workoutType : w.workoutActivityType);
    if (!sport) return null;
    const startIso = w.startDate ? new Date(w.startDate).toISOString() : null;
    if (!startIso) return null;
    let dur = Number(w.duration);
    if (!(dur > 0) && w.startDate && w.endDate) dur = Math.round((new Date(w.endDate) - new Date(w.startDate)) / 1000);
    const dist = Number(w.totalDistance != null ? w.totalDistance : w.distance) || 0;
    const started = new Date(startIso);
    return {
      started_at: startIso, sport,
      title: `🍎 ${TS.defaultTitle ? TS.defaultTitle(sport, started) : sport}`,
      distance_m: Math.round(dist), duration_s: Math.round(dur) || 0, rpe: null,
      route: null, splits: null,
      notes: "애플 건강에서 가져오기", source: "healthkit",
      avg_hr: null, max_hr: null, hr_series: null,
    };
  }

  async function requestAuth() {
    try {
      if (canCapgo && typeof H.requestAuthorization === "function") {
        await H.requestAuthorization({ read: ["workouts", "heartRate", "distance", "calories"], write: [] });
      } else if (canPerfood && typeof H.requestAuthorization === "function") {
        await H.requestAuthorization({ all: [], read: ["activity", "distance", "duration", "calories"], write: [] });
      }
      return true;
    } catch (e) { try { console.warn("[ZONE] health auth", e); } catch (x) { /* 무시 */ } return false; }
  }
  async function fetchWorkouts(startIso, endIso) {
    if (canCapgo) {
      const out = []; let anchor;
      for (let i = 0; i < 20; i++) { // 페이지네이션 (최대 20페이지 안전장치)
        const r = await H.queryWorkouts(Object.assign({ startDate: startIso, endDate: endIso, limit: 200 }, anchor ? { anchor } : {}));
        const ws = (r && r.workouts) || [];
        out.push(...ws);
        anchor = r && r.anchor;
        if (!anchor || !ws.length) break;
      }
      return out;
    }
    if (canPerfood) {
      const r = await H.queryHKitSampleType({ sampleName: "workoutType", startDate: startIso, endDate: endIso, limit: 0 });
      return (r && r.resultData) || [];
    }
    return [];
  }

  // 최근 N일 운동을 가져와 ZONE 활동으로 저장 (이미 있는 기록은 건너뜀). 반환: 추가한 개수
  async function importRecent(days = 60) {
    if (!available()) return { ok: 0, skipped: 0, error: "애플 건강을 쓸 수 없어요 (아이폰 + 건강 연동 필요)." };
    const okAuth = await requestAuth();
    if (!okAuth) return { ok: 0, skipped: 0, error: "건강 데이터 접근이 허용되지 않았어요." };
    const end = new Date(), start = new Date(Date.now() - days * 864e5);
    let raw;
    try { raw = await fetchWorkouts(start.toISOString(), end.toISOString()); }
    catch (e) { return { ok: 0, skipped: 0, error: (e && e.message) || "건강 기록을 읽지 못했어요." }; }
    const acts = raw.map(toActivity).filter(Boolean);
    // 이미 있는 기록과 겹치면 건너뛰기 (같은 종목 + 시작 시각 ±120초)
    let existing = [];
    try { existing = (TS.listActivities ? await TS.listActivities() : []) || []; } catch (e) { /* 무시 */ }
    const seen = existing.map((a) => ({ sport: a.sport, t: +new Date(a.started_at) }));
    let ok = 0, skipped = 0;
    for (const a of acts) {
      const t = +new Date(a.started_at);
      if (seen.some((s) => s.sport === a.sport && Math.abs(s.t - t) < 120000)) { skipped++; continue; }
      try { await TS.addActivity(a); ok++; seen.push({ sport: a.sport, t }); } catch (e) { /* 무시 */ }
    }
    return { ok, skipped };
  }

  TS.health = { available, importRecent, requestAuth };
})();
