// bikelib.js — 자전거/철인3종 자전거 "운동 그대로 넣기" 라이브러리
// 사용자가 보내준 Zwift 운동 스크린샷(이름·시간·강도·존 분포)을 그대로 데이터화.
// 스케줄(engine.js)이 그날 '쉬운/강도' 구분 + 목표 시간에 맞는 운동을 여기서 골라 넣어요.
//
// 각 항목: { n:이름, m:분, i:강도(1~5), c:"E"(Z1·Z2 쉬운날)|"H"(강도날), f:초점, z:[Z1..Z6]% 또는 null }
//   f(초점): recovery(회복) · endurance(지구력) · tempo · ss(스윗스팟) · threshold(역치) · vo2 · anaerobic · race · mixed
// z가 있는 항목은 상세 화면(존 막대)에서 그대로 표시, 없으면 강도/초점으로 대략 구성.
(function () {
  "use strict";
  const L = [
    // ───────── 쉬운 날 (Z1·Z2) · 회복 ─────────
    { n: "Recovery Spin", m: 48, i: 1, c: "E", f: "recovery" },
    { n: "Rejuvenation", m: 60, i: 1, c: "E", f: "recovery" },
    { n: "Short and Easy Cadence Spin-Ups", m: 24, i: 1, c: "E", f: "recovery" },
    { n: "Smooth as Silk Active Recovery", m: 40, i: 1, c: "E", f: "recovery" },
    { n: "Spin the Legs", m: 15, i: 1, c: "E", f: "recovery" },
    { n: "Mend", m: 33, i: 1, c: "E", f: "recovery" },
    { n: "Quick Active Recovery", m: 20, i: 1, c: "E", f: "recovery" },
    { n: "Recovery Ride With Activations", m: 50, i: 1, c: "E", f: "recovery", z: [88, 12, 0, 0, 0, 0] },
    { n: "High Cadence Active Recovery", m: 45, i: 1, c: "E", f: "recovery" },
    { n: "Low Intensity Cadence Pyramid", m: 45, i: 1, c: "E", f: "recovery" },
    { n: "EF Pro Cycling's Red Day Workout", m: 45, i: 1, c: "E", f: "recovery" },
    { n: "Easy Hour", m: 60, i: 1, c: "E", f: "recovery" },
    { n: "Half an Hour of Relaxation", m: 20, i: 1, c: "E", f: "recovery" },
    { n: "30 Second Leg Activators", m: 47, i: 1, c: "E", f: "recovery" },
    { n: "Active Recovery", m: 115, i: 1.5, c: "E", f: "recovery" },
    { n: "Cadence Pyramid", m: 45, i: 1, c: "E", f: "recovery" },
    { n: "45min Riders Choice", m: 45, i: 1, c: "E", f: "recovery" },
    { n: "Renewal", m: 30, i: 1, c: "E", f: "recovery", z: [93, 7, 0, 0, 0, 0] },
    { n: "Pedaling Drills", m: 30, i: 1.5, c: "E", f: "recovery" },
    { n: "Fast pedaling", m: 60, i: 1.5, c: "E", f: "recovery" },
    { n: "High Cadence Drills", m: 60, i: 1, c: "E", f: "recovery" },
    { n: "High Cadence Leg Openers", m: 52, i: 1, c: "E", f: "recovery" },
    { n: "High-Cadence Builds", m: 46, i: 1, c: "E", f: "recovery" },
    { n: "Lionel Sanders' Yellow Day Workout", m: 55, i: 1.5, c: "E", f: "recovery" },
    { n: "Pre-Race With Spin-Ups", m: 44, i: 1, c: "E", f: "recovery" },
    { n: "Rocket Fuel Blitz", m: 30, i: 1, c: "E", f: "recovery" },
    { n: "Aerobic Triple Rhythm", m: 30, i: 1, c: "E", f: "recovery" },
    { n: "INEOS Pre-Race Warm-up", m: 20, i: 1.5, c: "E", f: "recovery", z: [68, 10, 10, 7, 3, 2] },
    { n: "Race Day! Warm-up", m: 20, i: 1.5, c: "E", f: "recovery", z: [58, 15, 15, 10, 0, 2] },
    { n: "Performance", m: 24, i: 1.5, c: "E", f: "recovery", z: [49, 28, 9, 8, 4, 2] },
    { n: "Pre-Race", m: 56, i: 2, c: "E", f: "recovery" },

    // ───────── 쉬운 날 (Z1·Z2) · 지구력 ─────────
    { n: "Zone 2 #1", m: 60, i: 2, c: "E", f: "endurance" },
    { n: "Steady Zone 2 Block", m: 60, i: 1, c: "E", f: "endurance" },
    { n: "Half an Hour in Zone 2", m: 45, i: 1, c: "E", f: "endurance" },
    { n: "Across the Endurance Landscape", m: 54, i: 1.5, c: "E", f: "endurance", z: [33, 64, 3, 0, 0, 0] },
    { n: "Aerobic Sustainability", m: 50, i: 2, c: "E", f: "endurance" },
    { n: "Endurance With Cadence Kicks", m: 61, i: 1.5, c: "E", f: "endurance" },
    { n: "Medium Endurance With Cadence", m: 69, i: 1.5, c: "E", f: "endurance" },
    { n: "Short Endurance with Beginner Efforts", m: 40, i: 1, c: "E", f: "endurance" },
    { n: "High Endurance Blocks", m: 60, i: 1.5, c: "E", f: "endurance" },
    { n: "Laying the Bricks One By One", m: 60, i: 1, c: "E", f: "endurance" },
    { n: "Diesel Distance Builder", m: 60, i: 1.5, c: "E", f: "endurance" },
    { n: "60min Riders Choice", m: 60, i: 1.5, c: "E", f: "endurance" },
    { n: "Foundation", m: 48, i: 1.5, c: "E", f: "endurance" },
    { n: "Aerobic Foundation Marathon", m: 90, i: 2, c: "E", f: "endurance" },
    { n: "Endurance Double Shift", m: 90, i: 2, c: "E", f: "endurance" },
    { n: "Gravel Grind", m: 61, i: 2, c: "E", f: "endurance" },
    { n: "Giza", m: 60, i: 2, c: "E", f: "endurance" },
    { n: "Following The Efforts", m: 58, i: 2, c: "E", f: "endurance" },
    { n: "Sneaky", m: 60, i: 2, c: "E", f: "endurance" },
    { n: "Openers", m: 67, i: 1.5, c: "E", f: "endurance" },
    { n: "Endurance Building Blocks", m: 67, i: 2, c: "E", f: "endurance" },
    { n: "Get It Done", m: 60, i: 2, c: "E", f: "endurance" },
    { n: "Hammie Hammer", m: 76, i: 2, c: "E", f: "endurance" },
    { n: "Purley Intensional", m: 75, i: 2, c: "E", f: "endurance" },
    { n: "Rolling Hills #1", m: 56, i: 2, c: "E", f: "endurance" },
    { n: "Elevate and Escalate", m: 35, i: 2, c: "E", f: "endurance" },
    { n: "Pre-Training Plan", m: 35, i: 2, c: "E", f: "endurance" },
    { n: "Pyramid Cadence Efforts", m: 56, i: 2, c: "E", f: "endurance" },
    { n: "No Nonsense", m: 36, i: 2, c: "E", f: "endurance" },
    { n: "Paceline Work", m: 38, i: 2, c: "E", f: "endurance" },
    { n: "Twenty Torch", m: 20, i: 2, c: "E", f: "endurance", z: [0, 58, 33, 5, 4, 0] },
    { n: "Brisk Burn", m: 16, i: 2, c: "E", f: "endurance", z: [0, 53, 28, 16, 0, 3] },
    { n: "Flash Burn", m: 27, i: 2, c: "E", f: "endurance", z: [0, 58, 30, 10, 2, 0] },
    { n: "Fit & Fun", m: 21, i: 2, c: "E", f: "endurance", z: [14, 27, 45, 14, 0, 0] },
    { n: "Alpha", m: 30, i: 2, c: "E", f: "endurance", z: [57, 14, 13, 10, 3, 3] },
    { n: "Max Fatburn", m: 75, i: 3, c: "E", f: "endurance" },
    { n: "Aerobic Overload", m: 125, i: 3, c: "E", f: "endurance" },
    { n: "Aerobic Strength Intervals", m: 123, i: 3.5, c: "E", f: "endurance" },
    { n: "Back to Basics", m: 69, i: 3, c: "E", f: "endurance" },
    { n: "Aerobic Builds", m: 90, i: 2.5, c: "E", f: "endurance" },
    { n: "Pacing #1", m: 58, i: 2.5, c: "E", f: "endurance" },
    { n: "Pacing #2", m: 68, i: 2.5, c: "E", f: "endurance" },
    { n: "Rise and Grind", m: 75, i: 2.5, c: "E", f: "endurance" },
    { n: "Norwegian Strength Training", m: 104, i: 2.5, c: "E", f: "endurance" },
    { n: "Norwegian Method Endurance", m: 120, i: 3, c: "E", f: "endurance" },
    { n: "High Cadence Heaven", m: 95, i: 2.5, c: "E", f: "endurance" },
    { n: "Extra Long FatMax Intervals", m: 128, i: 3.5, c: "E", f: "endurance" },
    { n: "Chase the Chaise", m: 61, i: 2.5, c: "E", f: "endurance" },
    { n: "Going Up The Zones", m: 60, i: 2.5, c: "E", f: "endurance" },
    { n: "The Rollercoaster", m: 60, i: 2.5, c: "E", f: "endurance" },
    { n: "Hairpin Wizard", m: 44, i: 2, c: "E", f: "endurance" },

    // ───────── 강도 날 · 스윗스팟/템포 ─────────
    { n: "SST (Med)", m: 85, i: 4.5, c: "H", f: "ss" },
    { n: "SST (Short)", m: 50, i: 3.5, c: "H", f: "ss" },
    { n: "Sweet Spot Anchor", m: 70, i: 3.5, c: "H", f: "ss" },
    { n: "Double Sweet Anchor", m: 70, i: 3.5, c: "H", f: "ss" },
    { n: "Lumpy Ramps", m: 66, i: 3.5, c: "H", f: "ss" },
    { n: "Uphill Battle", m: 60, i: 3.5, c: "H", f: "ss" },
    { n: "Spaded Sweetie", m: 60, i: 3.5, c: "H", f: "ss" },
    { n: "Over, Under and Beyond", m: 46, i: 3, c: "H", f: "ss" },
    { n: "Over The Top", m: 65, i: 2.5, c: "H", f: "ss" },
    { n: "Saw Legs", m: 77, i: 2.5, c: "H", f: "ss" },
    { n: "Grin And Bear It", m: 40, i: 2.5, c: "H", f: "ss" },
    { n: "Orange Unicorn Lite", m: 31, i: 2, c: "H", f: "ss" },
    { n: "Lavender Unicorn", m: 30, i: 3, c: "H", f: "ss", z: [25, 10, 41, 15, 7, 2] },
    { n: "Lunar Light", m: 19, i: 2.5, c: "H", f: "ss", z: [0, 36, 36, 25, 3, 0] },
    { n: "Mitochondrial Mania", m: 87, i: 3.5, c: "H", f: "tempo" },
    { n: "On the Border", m: 70, i: 3, c: "H", f: "tempo" },
    { n: "Hang Ten", m: 60, i: 3, c: "H", f: "tempo" },
    { n: "Calorie Crush", m: 25, i: 2.5, c: "H", f: "tempo", z: [16, 30, 20, 27, 7, 0] },
    { n: "Heat Wave", m: 19, i: 2.5, c: "H", f: "tempo", z: [0, 45, 32, 21, 2, 0] },
    { n: "Control The Burn", m: 15, i: 2, c: "H", f: "tempo", z: [15, 26, 38, 15, 6, 0] },
    { n: "Instant Inferno", m: 18, i: 2, c: "H", f: "tempo", z: [0, 43, 32, 25, 0, 0] },
    { n: "Micro Wave", m: 16, i: 2.5, c: "H", f: "tempo", z: [0, 19, 53, 12, 14, 2] },

    // ───────── 강도 날 · 역치(Threshold) ─────────
    { n: "2x20 FTP Intervals", m: 80, i: 4.5, c: "H", f: "threshold" },
    { n: "2x15 FTP Intervals", m: 55, i: 4, c: "H", f: "threshold" },
    { n: "The McCarthy Special", m: 60, i: 4.5, c: "H", f: "threshold" },
    { n: "Threshold Double Down", m: 70, i: 4.5, c: "H", f: "threshold" },
    { n: "TT efforts", m: 76, i: 4, c: "H", f: "threshold" },
    { n: "10/8/4min Threshold", m: 61, i: 3.5, c: "H", f: "threshold" },
    { n: "Micro Into Threshold", m: 57, i: 3.5, c: "H", f: "threshold" },
    { n: "Step By Step", m: 40, i: 3.5, c: "H", f: "threshold" },
    { n: "Two Timer", m: 56, i: 3, c: "H", f: "threshold" },
    { n: "Half Hour of Power", m: 35, i: 3, c: "H", f: "threshold" },
    { n: "TT#4 Training for the 1st 5min", m: 49, i: 2, c: "H", f: "threshold" },
    { n: "Norwegian Method Final Boss", m: 165, i: 4.5, c: "H", f: "threshold" },
    { n: "Wave Rider", m: 30, i: 3, c: "H", f: "threshold", z: [18, 16, 18, 45, 0, 3] },
    { n: "At/Overs", m: 20, i: 3.5, c: "H", f: "threshold", z: [30, 8, 0, 52, 5, 5] },
    { n: "Miracle", m: 20, i: 2, c: "H", f: "threshold", z: [43, 15, 0, 30, 10, 2] },
    { n: "Knife-edge", m: 20, i: 3.5, c: "H", f: "threshold", z: [28, 7, 0, 43, 17, 5] },

    // ───────── 강도 날 · VO2max ─────────
    { n: "The Gorby", m: 60, i: 4.5, c: "H", f: "vo2" },
    { n: "Thew", m: 60, i: 4.5, c: "H", f: "vo2" },
    { n: "Ruckus", m: 60, i: 3.5, c: "H", f: "vo2" },
    { n: "VO2 Peak Pursuit", m: 53, i: 4, c: "H", f: "vo2" },
    { n: "Anaerobic Capacity Into VO2", m: 52, i: 4.5, c: "H", f: "vo2" },
    { n: "Macro to Micro", m: 58, i: 4.5, c: "H", f: "vo2" },
    { n: "Lactate Shuttle #1", m: 61, i: 3.5, c: "H", f: "vo2" },
    { n: "High Intensity Recovery", m: 81, i: 4.5, c: "H", f: "vo2" },
    { n: "Surge Aerobics", m: 92, i: 4, c: "H", f: "vo2" },
    { n: "20-40's", m: 41, i: 3.5, c: "H", f: "vo2" },
    { n: "40/20's into FTP #1", m: 55, i: 3.5, c: "H", f: "vo2" },
    { n: "Interval Power Play", m: 31, i: 2, c: "H", f: "vo2" },
    { n: "Lactate Shuttle Short", m: 30, i: 3.5, c: "H", f: "vo2", z: [17, 43, 0, 0, 27, 13] },

    // ───────── 강도 날 · 무산소/스프린트 ─────────
    { n: "Neuromuscular + AC #1", m: 60, i: 4.5, c: "H", f: "anaerobic" },
    { n: "Circus", m: 60, i: 4.5, c: "H", f: "anaerobic" },
    { n: "First Flash of Fast", m: 86, i: 4.5, c: "H", f: "anaerobic" },
    { n: "Anaerobic Hammer Session", m: 45, i: 3.5, c: "H", f: "anaerobic" },
    { n: "Anaerobic Surge Stack", m: 38, i: 2.5, c: "H", f: "anaerobic" },
    { n: "Hard Starts #2", m: 63, i: 3.5, c: "H", f: "anaerobic" },
    { n: "Attack!", m: 60, i: 2.5, c: "H", f: "anaerobic" },
    { n: "Lightning Burst Blitz", m: 40, i: 2, c: "H", f: "anaerobic" },
    { n: "Surge Chamber Sprint", m: 32, i: 2, c: "H", f: "anaerobic" },
    { n: "Ignite", m: 25, i: 3, c: "H", f: "anaerobic", z: [68, 20, 0, 0, 0, 12] },
    { n: "Make It Sting", m: 15, i: 3.5, c: "H", f: "anaerobic", z: [64, 19, 0, 0, 0, 17] },
    { n: "Sevens", m: 30, i: 2.5, c: "H", f: "anaerobic", z: [25, 52, 0, 0, 0, 23] },
    { n: "2 by 2", m: 30, i: 3.5, c: "H", f: "anaerobic", z: [18, 49, 0, 7, 13, 13] },
    { n: "Expand", m: 30, i: 2, c: "H", f: "anaerobic", z: [20, 68, 0, 0, 0, 12] },

    // ───────── 강도 날 · 레이스/혼합 ─────────
    { n: "Race winning", m: 60, i: 4, c: "H", f: "race" },
    { n: "Mat Hayman Paris-Roubaix", m: 75, i: 4.5, c: "H", f: "race" },
    { n: "Finish Focus", m: 70, i: 4.5, c: "H", f: "race" },
    { n: "Geraint Thomas: GC Rider", m: 60, i: 3.5, c: "H", f: "race" },
    { n: "Watopia Hilly Reverse", m: 57, i: 4.5, c: "H", f: "race" },
    { n: "London Classique", m: 56, i: 4.5, c: "H", f: "race" },
    { n: "Anna van der Breggen - Road", m: 39, i: 4, c: "H", f: "race" },
    { n: "Race Simulation", m: 59, i: 3.5, c: "H", f: "race" },
    { n: "Flat and Fast", m: 150, i: 4.5, c: "H", f: "race" },
    { n: "The Egyptian", m: 70, i: 3, c: "H", f: "mixed" },
    { n: "2015", m: 86, i: 4, c: "H", f: "mixed" },
    { n: "Amalgam", m: 85, i: 4, c: "H", f: "mixed" },
    { n: "Through the Zones #1", m: 55, i: 3.5, c: "H", f: "mixed" },
    { n: "INEOS Grenadiers: All Rounder", m: 45, i: 2.5, c: "H", f: "mixed" },
    { n: "Jon's Mix", m: 54, i: 4, c: "H", f: "mixed" },
    { n: "Ham Sandwich", m: 62, i: 3.5, c: "H", f: "mixed" },
    { n: "Potpourri", m: 60, i: 3, c: "H", f: "mixed" },
    { n: "Baffling Beau", m: 60, i: 3.5, c: "H", f: "mixed" },
    { n: "The Kitchen Sink", m: 55, i: 2, c: "H", f: "mixed" },
    { n: "2004", m: 50, i: 3, c: "H", f: "mixed" },
    { n: "Rollercoaster Road", m: 150, i: 4.5, c: "H", f: "mixed" },
    { n: "Neapolitan", m: 146, i: 4.5, c: "H", f: "mixed" },
    { n: "Jon's Short Mix", m: 29, i: 4.5, c: "H", f: "mixed", z: [34, 24, 34, 0, 0, 8] },
    { n: "Emily's Short Mix", m: 30, i: 4, c: "H", f: "mixed", z: [10, 18, 32, 20, 20, 0] },
  ];

  // 엔진에서 쓰는 헬퍼: 그날 쉬운/강도 + 초점 + 목표 시간으로 가장 맞는 운동 고르기
  // engine의 bike day type(Rec/Z2/Long/SS/Thr/VO2/Ana/Race/Tempo...) → 초점 매핑
  const FOCUS_BY_TYPE = {
    Rec: "recovery", Z2: "endurance", Long: "endurance", MAF: "endurance", Tempo: "endurance", Force: "endurance",
    SS: "ss", OU: "ss", Thr: "threshold", Nor: "threshold", Double: "threshold",
    VO2: "vo2", Ana: "anaerobic", Race: "race", Test: null, Opener: "recovery",
  };
  // 초점끼리의 '가까움'(원하는 초점이 없을 때 대체 순서)
  const NEAR = {
    recovery: ["recovery", "endurance"],
    endurance: ["endurance", "recovery", "tempo"],
    tempo: ["tempo", "ss", "endurance"],
    ss: ["ss", "tempo", "threshold"],
    threshold: ["threshold", "ss", "vo2"],
    vo2: ["vo2", "threshold", "anaerobic"],
    anaerobic: ["anaerobic", "vo2", "mixed"],
    race: ["race", "mixed", "threshold", "vo2"],
    mixed: ["mixed", "race", "ss", "threshold"],
  };

  // cat:"E"|"H", focus:초점, min:목표 분, seed:회전용 숫자(주차·요일), tgtI:목표 강도(1~5) → 운동 1개 반환
  // 목표 시간 + 목표 강도에 동시에 가까운 운동을 고르고, seed로 매주 다르게 돌려가며 선택
  function pick(cat, focus, min, seed, tgtI) {
    seed = Math.abs(seed | 0);
    const pool = L.filter((w) => w.c === cat);
    if (!pool.length) return null;
    const order = (NEAR[focus] || [focus]).concat(cat === "H" ? ["mixed", "ss", "threshold", "vo2", "tempo"] : ["endurance", "recovery"]);
    const score = (w) => Math.abs(w.m - min) / 12 + (tgtI != null ? Math.abs(w.i - tgtI) * 1.6 : 0);
    for (const f of order) {
      const cands = pool.filter((w) => w.f === f);
      if (!cands.length) continue;
      cands.sort((a, b) => score(a) - score(b) || a.m - b.m);
      const topK = cands.slice(0, Math.min(cands.length, 4));
      return topK[seed % topK.length];
    }
    const all = pool.slice().sort((a, b) => score(a) - score(b) || a.m - b.m);
    const topK = all.slice(0, Math.min(all.length, 4));
    return topK[seed % topK.length];
  }

  // 존 분포로 스텝(오늘 구성) 문구 만들기 — z 있으면 그대로, 없으면 강도/초점으로 대략
  function zoneLine(w) {
    const names = ["Z1 회복", "Z2 지구력", "Z3 템포", "Z4 역치", "Z5 VO2max", "Z6 무산소"];
    if (w.z) {
      const parts = w.z.map((p, i) => (p >= 5 ? `${names[i]} ${p}%` : null)).filter(Boolean);
      return parts.join(" · ");
    }
    return null;
  }

  window.BIKELIB = { list: L, pick, zoneLine, FOCUS_BY_TYPE };
})();
