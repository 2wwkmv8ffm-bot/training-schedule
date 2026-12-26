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
    { n: "Lumpy Ramps", m: 66, i: 3.5, c: "H", f: "threshold" },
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
    { n: "2x20 FTP Intervals", m: 90, i: 4.5, c: "H", f: "threshold" },
    { n: "2x15 FTP Intervals", m: 75, i: 4, c: "H", f: "threshold" },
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
    { n: "Lactate Shuttle #1", m: 67, i: 3.5, c: "H", f: "vo2" },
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
  function pick(cat, focus, min, seed, tgtI) {
    seed = Math.abs(seed | 0);
    const pool = L.filter((w) => w.c === cat);
    if (!pool.length) return null;
    const order = (NEAR[focus] || [focus]).concat(cat === "H" ? ["mixed", "ss", "threshold", "vo2", "tempo"] : ["endurance", "recovery"]);
    // 강도 날(H)엔 사진 구조(EXACT)가 있는 운동을 우선 — Z4·Z5 날에 보내준 사진이 실제로 붙도록
    const score = (w) => Math.abs(w.m - min) / 12 + (tgtI != null ? Math.abs(w.i - tgtI) * 1.6 : 0) - (cat === "H" && EXACT[w.n] ? 3 : 0);
    for (const f of order) {
      const cands = pool.filter((w) => w.f === f);
      if (!cands.length) continue;
      cands.sort((a, b) => score(a) - score(b) || a.m - b.m);
      const topK = cands.slice(0, Math.min(cands.length, cat === "E" ? 8 : 5)); // 쉬운 날은 후보 폭을 넓혀 같은 주 반복을 줄임
      return topK[seed % topK.length];
    }
    const all = pool.slice().sort((a, b) => score(a) - score(b) || a.m - b.m);
    const topK = all.slice(0, Math.min(all.length, cat === "E" ? 8 : 5));
    return topK[seed % topK.length];
  }

  // ───────── 파워존(코건 FTP %) ─────────
  const PZ = [
    { z: 1, name: "회복", c: "#6b7280", hi: 55 },
    { z: 2, name: "지구력", c: "#3b82f6", hi: 75 },
    { z: 3, name: "템포", c: "#22c55e", hi: 90 },
    { z: 4, name: "역치", c: "#eab308", hi: 105 },
    { z: 5, name: "VO2max", c: "#f97316", hi: 120 },
    { z: 6, name: "무산소", c: "#ef4444", hi: 9999 },
  ];
  const mid = (p, to) => (to ? (p + to) / 2 : p); // 오르내리는 구간의 가운데 값
  const zoneOf = (pct) => { for (let i = 0; i < PZ.length; i++) if (pct <= PZ[i].hi) return i + 1; return 6; };
  const watt = (pct, ftp) => Math.max(5, Math.round((pct / 100 * ftp) / 5) * 5);
  const R = (v) => Math.max(0.5, Math.round(v * 2) / 2); // 0.5분 단위
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const durTxt = (m) => { const s = Math.round(m * 60); if (s % 60 === 0) return s / 60 + "분"; if (s < 60) return s + "초"; return Math.floor(s / 60) + "분 " + (s % 60) + "초"; };

  // 세그먼트 종류: {w:1,m} 워밍업 · {cd:1,m} 쿨다운 · {m,p} 지속(%FTP)
  //   {r,on:[분,%],off:[분,%]} 2단 인터벌 · {r,seq:[[분,%],...]} 다단 인터벌(사진의 3단 반복 등)
  // 사용자가 보내준 Zwift 라이딩 화면(인터벌 구조)을 그대로 데이터화 (와트는 Zwift FTP 280 기준 → %로 저장, 내 FTP로 환산)
  const EXACT = {
    "2x20 FTP Intervals": [{ w: 1, m: 10 }, { m: 5, p: 65 }, { r: 2, on: [20, 100], off: [10, 50] }, { cd: 1, m: 15 }],
    "2x30 FTP Intervals": [{ w: 1, m: 10 }, { m: 5, p: 65 }, { r: 2, on: [30, 100], off: [10, 50] }, { cd: 1, m: 15 }],
    "2x15 FTP Intervals": [{ w: 1, m: 10 }, { m: 5, p: 65 }, { r: 2, on: [15, 100], off: [10, 50] }, { cd: 1, m: 10 }],
    "30 Second Leg Activators": [{ w: 1, m: 10 }, { m: 5, p: 50 }, { r: 6, on: [0.5, 72], off: [4, 50] }, { cd: 1, m: 5 }],
    // 2 by 2 (사진): 워밍업8 · 2@280 · 2@180 · 4×(1@305 / 1@365 / 2@180) · 쿨2
    "2 by 2": [{ w: 1, m: 8 }, { m: 2, p: 100 }, { m: 2, p: 64 }, { r: 4, seq: [[1, 109], [1, 130], [2, 64]] }, { cd: 1, m: 2 }],
    // 20-40's (사진): 워밍업5 · 2@140 · 4블록 [5×(20초@445 / 40초@110)] 사이 3@140 · 쿨5
    "20-40's": [{ w: 1, m: 5 }, { m: 2, p: 50 }, { r: 5, on: [20 / 60, 159], off: [40 / 60, 39] }, { m: 3, p: 50 }, { r: 5, on: [20 / 60, 159], off: [40 / 60, 39] }, { m: 3, p: 50 }, { r: 5, on: [20 / 60, 159], off: [40 / 60, 39] }, { m: 3, p: 50 }, { r: 5, on: [20 / 60, 159], off: [40 / 60, 39] }, { cd: 1, m: 5 }],
    // 2015 (사진): 워밍업8 · 2@125 · 30분 자유라이딩 · 5×(3@280 / 3@210) · 4@110 · 6분 강도상향 · 1@70 · 쿨5
    "2015": [{ w: 1, m: 8 }, { m: 2, p: 45 }, { m: 30, p: 60 }, { r: 5, on: [3, 100], off: [3, 75] }, { m: 4, p: 39 }, { r: 1, seq: [[1.5, 90], [1.5, 105], [1.5, 120], [1.5, 133]] }, { m: 1, p: 25 }, { cd: 1, m: 5 }],
  };
  // 사용자가 보내준 Zwift 화면 6개 (FTP 280 기준 와트 → %). [분, %, 끝 %] = 서서히 오르내리는 구간
  const LUMP = [[2, 65, 75], [2, 75, 85], [2, 85, 75], [2, 75, 85], [2, 85, 95], [2, 95, 85], [2, 85, 95], [2, 95, 105], [2, 105, 95], [2, 95, 105], [1, 105, 115]];
  Object.assign(EXACT, {
    // 워밍업10 · 5@140 · 6×(1@195 / 4@140) · 쿨5
    "Recovery Ride With Activations": [{ w: 1, m: 10, p: 39, to: 60 }, { m: 5, p: 50 }, { r: 6, on: [1, 70], off: [4, 50] }, { cd: 1, m: 5, p: 50, to: 39 }],
    // 워밍업10 · 3분씩 125·140·155·165·180 · 4@125 · 4×(40초@155 / 1분20초@125) · 4@125 · 3분씩 140·155·165·180 · 4@125 · 쿨3
    "Rejuvenation": [{ w: 1, m: 10, p: 30, to: 58 }, { r: 1, seq: [[3, 45], [3, 50], [3, 55], [3, 59], [3, 64], [4, 45]] }, { r: 4, on: [40 / 60, 55], off: [80 / 60, 45] }, { r: 1, seq: [[4, 45], [3, 50], [3, 55], [3, 59], [3, 64], [4, 45]] }, { cd: 1, m: 3, p: 45, to: 30 }],
    // 워밍업10 · 20@140 · 쿨10
    "Smooth as Silk Active Recovery": [{ w: 1, m: 10, p: 35, to: 50 }, { m: 20, p: 50 }, { cd: 1, m: 10, p: 50, to: 35 }],
    // 워밍업10 · 3분씩 280·310·350 · 9@165 (×3, 마지막 뒤는 바로 쿨다운) · 쿨5
    "The McCarthy Special": [{ w: 1, m: 10, p: 29, to: 68 }, { r: 2, seq: [[3, 100], [3, 111], [3, 125], [9, 59]] }, { r: 1, seq: [[3, 100], [3, 111], [3, 125]] }, { cd: 1, m: 5, p: 68, to: 29 }],
    // 3@140 · 1분씩 165·180·225·295 · 2@140 · 4@235 · 3@140 · [3@305 · 1@140 · 6×(1분30초@285 / 45초@180)] ×2 (사이 5@140) · 5@140 (워밍업은 10분으로)
    "Lactate Shuttle #1": [{ w: 1, m: 10, p: 40, to: 60 }, { r: 1, seq: [[1, 64], [1, 80], [1, 106], [2, 50], [4, 84], [3, 50], [3, 109], [1, 50]] }, { r: 6, on: [1.5, 102], off: [0.75, 64] }, { r: 1, seq: [[5, 50], [3, 109], [1, 50]] }, { r: 6, on: [1.5, 102], off: [0.75, 64] }, { cd: 1, m: 5, p: 50 }],
    // 워밍업10 · 1@140 · 10초@305 · 2@140 · 2분씩 오르내리며 180→295 · 마지막 1분 322까지 · 5@115 (한 번 더) · 쿨6
    "Lumpy Ramps": [{ w: 1, m: 10, p: 25, to: 75 }, { r: 1, seq: [[1, 50], [10 / 60, 109], [2, 50]] }, { r: 1, seq: LUMP.concat([[5, 41]]) }, { r: 1, seq: LUMP }, { cd: 1, m: 6, p: 55, to: 25 }],
  });
  // 세그먼트 총 시간(분) — seq/2단 인터벌 포함
  const total = (segs) => segs.reduce((a, s) => a + (s.r ? s.r * (s.seq ? s.seq.reduce((x, y) => x + y[0], 0) : s.on[0] + s.off[0]) : s.m), 0);

  // 이름 → 안정적 해시 (같은 이름은 늘 같은 구조, 이름이 다르면 다른 구조 → 단조로움 해소)
  const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

  // 초점별 '메인세트' — 초점마다 여러 변형(즈위프트식)을 두고 이름 해시로 하나 선택.
  //  변형들은 대략 mid분을 채우고, 초과분은 segsFor에서 비율 축소/지구력 블록이 흡수.
  function mainSet(focus, mid, seed) {
    seed = Math.abs(seed | 0);
    const rp = (cycle, lo, hi) => clamp(Math.round(mid / cycle), lo, hi); // mid를 채우는 반복수
    const A = R(mid * 0.45), B = R(mid * 0.3);
    const V = {
      recovery: [
        [{ m: R(mid), p: 52 }],                                                   // 꾸준한 Z1 스핀
        [{ r: rp(6, 2, 10), on: [0.5, 80], off: [5.5, 52] }],                     // 케이던스 스핀업
        [{ m: A, p: 55 }, { r: rp(4, 3, 8), on: [0.5, 88], off: [3.5, 50] }],     // 가벼운 활성화
        [{ r: rp(5, 3, 10), on: [1, 68], off: [4, 50] }],                         // 롤링 Z1~Z2
      ],
      endurance: [
        [{ m: R(mid), p: 70 }],                                                   // 꾸준한 Z2
        [{ m: A, p: 70 }, { m: 3, p: 58 }, { m: A, p: 74 }],                      // 2블록 지구력
        [{ r: rp(8, 3, 6), on: [6, 72], off: [2, 84] }],                          // 케이던스 킥(짧은 서지)
        [{ r: rp(9, 3, 5), on: [6, 78], off: [3, 64] }],                          // 롤링 템포터치
        [{ m: B, p: 68 }, { r: rp(8, 3, 4), on: [5, 82], off: [3, 64] }, { m: B, p: 70 }], // 지구력+서지
      ],
      tempo: [
        [{ r: rp(13, 2, 4), on: [10, 84], off: [3, 64] }],                        // 10분 템포
        [{ r: rp(11, 2, 4), on: [8, 86], off: [3, 64] }],                         // 8분 템포
        [{ r: rp(18, 2, 3), on: [14, 83], off: [4, 64] }],                        // 긴 템포
        [{ r: rp(8, 3, 5), on: [5, 87], off: [3, 64] }],                          // 5분 반복
      ],
      ss: [
        [{ r: rp(14, 2, 4), on: [10, 91], off: [4, 64] }],                        // 10분 스윗스팟
        [{ r: rp(11, 2, 4), on: [8, 92], off: [3, 64] }],                         // 8분 반복
        [{ r: rp(9, 3, 5), on: [6, 93], off: [3, 64] }],                          // 6분 반복
        [{ r: rp(14, 2, 4), seq: [[4, 88], [2, 97], [4, 88]] }],                  // 오버언더
      ],
      threshold: [
        [{ m: 5, p: 65 }, { r: 2, on: [clamp(R((mid - 13) / 2), 8, 24), 100], off: [8, 62] }], // 긴 역치 2세트
        [{ r: rp(12, 3, 4), on: [8, 100], off: [4, 64] }],                        // 8분 반복
        [{ r: rp(15, 2, 4), on: [10, 100], off: [5, 64] }],                       // 10분 반복
        [{ r: rp(10, 2, 4), seq: [[3, 95], [2, 106], [3, 95]] }],                 // 오버언더
        [{ r: rp(7, 3, 6), on: [4, 102], off: [2, 64] }],                         // 4분 반복
      ],
      vo2: [
        [{ r: rp(6, 4, 7), on: [3, 114], off: [3, 62] }],                         // 3분 VO2
        [{ r: rp(8, 4, 6), on: [4, 116], off: [4, 62] }],                         // 4분 VO2
        [{ r: rp(4, 5, 8), on: [2, 118], off: [2, 60] }],                         // 2분 VO2
        [{ r: rp(2, 6, 10), on: [1, 120], off: [1, 60] }],                        // 1분 VO2
      ],
      anaerobic: [
        [{ r: rp(3, 5, 10), on: [0.5, 140], off: [2.5, 52] }],                    // 30초 스프린트
        [{ r: rp(4, 4, 8), on: [1, 130], off: [3, 55] }],                         // 1분 반복
        [{ r: rp(2, 6, 10), on: [0.5, 150], off: [1.5, 55] }],                    // 30초 전력
      ],
      race: [
        [{ r: rp(5, 2, 4), on: [2, 96], off: [1, 62] }, { r: rp(5, 2, 4), on: [1, 113], off: [2, 60] }], // 공격+반격
        [{ r: rp(6, 2, 5), on: [3, 99], off: [2, 64] }],                          // 지속 공격
        [{ r: rp(4, 3, 6), on: [1, 118], off: [2, 60] }, { m: B, p: 88 }],        // 스프린트+마무리
      ],
      mixed: [
        [{ r: rp(4, 2, 4), on: [1, 112], off: [1, 58] }, { m: A, p: 85 }, { m: 3, p: 64 }, { m: B, p: 100 }], // 혼합
        [{ m: B, p: 75 }, { r: rp(12, 2, 4), on: [6, 100], off: [3, 64] }, { m: B, p: 90 }],            // 역치+마무리
        [{ r: rp(10, 2, 4), on: [5, 92], off: [3, 64] }, { r: rp(6, 2, 4), on: [2, 116], off: [2, 60] }], // 템포→VO2
      ],
    };
    const arr = V[focus] || V.mixed;
    return arr[seed % arr.length];
  }

  // 운동 → 세그먼트 목록 (정확히 아는 건 그대로, 아니면 초점·시간·이름으로 생성)
  function segsFor(w, M) {
    if (EXACT[w.n]) { const ex = EXACT[w.n].map((s) => (s.w && s.m < 10 ? { ...s, m: 10 } : s)); if (total(ex) <= M * 1.12 + 2 && total(ex) >= M * 0.8) return ex; } // 워밍업은 언제나 10분 이상 (부상 예방). 그날 시간과 많이 다르면 아래에서 같은 종류를 시간에 맞게 새로 짜요
    const isHard = !(w.f === "recovery" || w.f === "endurance"); // 강도 운동은 쿨다운을 줄여 '목표 존'이 그래프에서 더 크게
    const wu = 10; // 워밍업은 쉬운 날도 10분 (부상 예방)
    const cdBase = M < 25 ? 3 : w.f === "threshold" ? (M >= 70 ? 12 : 8) : isHard ? (M >= 55 ? 8 : 6) : (M >= 70 ? 10 : M >= 40 ? 7 : 5);
    const mid = Math.max(6, R(M - wu - cdBase));
    const scaleSeg = (s, f) => s.seq ? { r: s.r, seq: s.seq.map(([m, p]) => [Math.max(0.25, R(m * f)), p]) }
      : s.r ? { r: s.r, on: [Math.max(0.25, R(s.on[0] * f)), s.on[1]], off: [Math.max(0.5, R(s.off[0] * f)), s.off[1]] }
      : { m: Math.max(0.5, R(s.m * f)), p: s.p };
    let main = mainSet(w.f, mid, hashStr(w.n));
    const sm = total(main); // 메인이 목표보다 길면 비율로 줄여서 총시간 초과 방지
    if (sm > mid) { const f = mid / sm; main = main.map((s) => scaleSeg(s, f)); }
    const out = [{ w: 1, m: wu }].concat(main);
    let rest = R(M - wu - total(main)); // 워밍업·메인 뒤 남는 시간
    if (rest > cdBase + 2) { out.push({ m: R(rest - cdBase), p: w.f === "recovery" ? 55 : isHard ? 80 : 68 }); rest = cdBase; } // 남는 시간은 지구력(쉬운날)·템포(강도날) 블록으로 채워 존이 밋밋하지 않게
    out.push({ cd: 1, m: clamp(rest, 3, 15), p: 50 });
    return out;
  }

  // 레벨 7~10 강한 날: 메인 뒤에 다른 종류의 강한 구간을 이어 붙여요 (날을 늘리지 않고 그날 Z4 이상 시간을 want분까지, 전체는 cap분 안에서)
  const hardMin = (segs) => segs.reduce((a, s) => a + (s.w || s.cd ? 0 : s.r ? s.r * (s.seq || [s.on, s.off]).reduce((x, y) => x + (y[1] > 90 ? y[0] : 0), 0) : s.p > 90 ? s.m : 0), 0);
  function addSecond(segs, focus, want, cap, seed) {
    const cd = segs[segs.length - 1]; if (!cd || !cd.cd) return segs;
    const body = segs.slice(0, -1), last = body[body.length - 1]; if (body.length > 2 && !last.r && !last.w && last.p > 75 && last.p <= 90) body.pop(); // 남는 시간을 채우던 템포 구간 자리에
    const need = want - hardMin(body), c = Math.min(cd.m, 8); if (need < 4) return segs;
    const V = /vo2|anaerobic|race/.test(focus) ? [[8, 98, 4], [6, 100, 3], [5, 102, 2]] : [[3, 114, 3], [1, 120, 1], [2, 117, 2]], [on, p, off] = V[Math.abs(seed | 0) % V.length];
    const n = Math.min(12, Math.round(Math.min(need, /vo2|anaerobic|race/.test(focus) ? 30 : 15) / on), Math.floor((cap - total(body) - c - 4) / (on + off)));
    if (n < 2 || n * on < 4) return segs;
    return body.concat([{ m: 4, p: 55 }, { r: n, on: [on, p], off: [off, 55] }, { cd: 1, m: c, p: 50 }]);
  }

  // 강도 구간(Z2~Z5)에 유지할 심박 한 줄 — 워밍업·회복 Z1·전력 Z6은 생략(사용자 요청)
  const HZMAP = [0, 1, 2, 3, 4, 5, 5]; // 파워존(1~6) → 심박존(1~5)
  function hrHint(pct) {
    const pz = zoneOf(pct); if (pz < 2 || pz > 5) return "";
    const hz = HZMAP[pz]; let bpm = "";
    try { if (typeof window !== "undefined" && window.ZONE && window.ZONE.maxHr) { const M = window.ZONE.maxHr(); if (M && M.v) bpm = " " + window.ZONE.bpm(hz, M.v); } } catch (e) { /* 무시 */ }
    return `심박 Z${hz}${bpm} 유지`;
  }
  // 한 인터벌 블록의 총 시간(분) = 반복수 × (한 세트 시간). "20분 × 2 = 40분"처럼 총시간을 보여주려고.
  const blockMin = (s) => s.r * (s.seq ? s.seq.reduce((a, b) => a + b[0], 0) : s.on[0] + s.off[0]);
  // 세그먼트 → 스텝 문구(와트) · stepTable이 '라벨: 본문'으로 예쁘게 그려줌
  function stepsText(segs, ftp) {
    const W = (p) => (ftp ? watt(p, ftp) + "W" : p + "% FTP");
    const one = ([m, p, to, c]) => `${durTxt(m)} @ ${W(p)}${to ? `→${W(to)}` : ""}${c ? ` · ${c}rpm` : ""}`; // 한 구간: "2분 @ 150W→170W · 90rpm"
    return segs.map((s) => {
      if (s.w) return `워밍업: ${durTxt(s.m)} — 천천히 올리기 (${W(s.p || 50)}→${W(s.to || 70)})`;
      if (s.cd) return `쿨다운: ${durTxt(s.m)} @ ${W(s.p || 50)}${s.to ? " — 천천히 내리기" : ""}`;
      if (s.r) {
        const Q = s.seq || [s.on, s.off], body = Q.map(one).join(" / ");
        // 유지할 심박: 힘든 쪽 구간들의 평균 강도로. 여러 강도를 오가거나(세 가지 넘게) 한 번만 하는 묶음, 쉬운 날의 짧은 자극은 심박이 못 따라와서 생략
        const P = Q.map(([m, p, to]) => [m, mid(p, to)]), top = Math.max(...P.map((x) => x[1])), hot = P.filter((x) => x[1] >= top * 0.86), hm = hot.reduce((a, x) => a + x[0], 0), hp = hot.reduce((a, x) => a + x[0] * x[1], 0) / hm, wz = zoneOf(hp);
        const mixd = new Set(P.map((x) => zoneOf(x[1]))).size > 3 || (s.r === 1 && Q.length > 1);
        const hh = hrHint(wz <= 1 || mixd || (wz <= 3 && hm < 2) ? 0 : wz === 2 ? 70 : wz === 3 ? 85 : wz === 4 ? 100 : wz === 5 ? 115 : 130); // 존 대표값으로 심박 산출
        const tot = s.r > 1 ? ` · 총 ${durTxt(blockMin(s))}` : ""; // 총시간(반복 포함)
        const tail = hh ? ` · ${hh}` : "";
        return s.r > 1 ? `인터벌: ${s.r}회 × (${body})${tot}${tail}` : `구간: ${body}${tail}`;
      }
      const z = zoneOf(s.p), lab = z <= 1 ? "회복" : z === 2 ? "지구력" : "본 구간";
      const hh = hrHint(s.p), tail = hh ? ` · ${hh}` : "";
      return `${lab}: ${durTxt(s.m)} @ ${W(s.p)} (Z${z} ${PZ[z - 1].name})${s.c ? ` · ${s.c}rpm` : ""}${tail}`;
    });
  }
  // 영어 운동 이름을 한국어로 풀어 보여주기 (내부 로직은 원래 이름 w.n 그대로 씀)
  function koName(w, segs) {
    const base = { recovery: "회복 라이딩", endurance: "지구력 라이딩", tempo: "템포 훈련", ss: "스윗스팟 훈련", threshold: "역치 인터벌", vo2: "VO2max 인터벌", anaerobic: "스프린트 훈련", race: "레이스 훈련", mixed: "혼합 인터벌" }[w.f] || "자전거 훈련";
    const iv = (segs || []).find((s) => s.r);
    if (!iv) return base.replace(" 인터벌", " 라이딩").replace(" 훈련", " 라이딩"); // 인터벌 없는 지속 라이딩
    const on = iv.seq ? iv.seq.reduce((a, b) => a + b[0], 0) : iv.on[0];
    const dur = durTxt(on);
    return iv.r > 1 ? `${base} ${dur}×${iv.r}` : base;
  }

  // 세그먼트 → Z1~Z6 시간 비율(%)
  function zones(segs) {
    const t = [0, 0, 0, 0, 0, 0]; let tot = 0;
    const add = (zi, m) => { t[zi - 1] += m; tot += m; };
    const put = (m, p, to) => { if (!to) { add(zoneOf(p), m); return; } for (let k = 0; k < 10; k++) add(zoneOf(p + ((to - p) * (k + 0.5)) / 10), m / 10); };
    segs.forEach((s) => {
      if (s.w || s.cd) add(1, s.m);
      else if (s.r) (s.seq || [s.on, s.off]).forEach(([m, p, to]) => put(s.r * m, p, to));
      else put(s.m, s.p, s.to);
    });
    const pc = t.map((x) => (tot ? Math.round((x / tot) * 100) : 0));
    const d = 100 - pc.reduce((a, b) => a + b, 0); // 반올림 오차를 가장 큰 존에 보정
    if (d) { let mi = 0; pc.forEach((v, i) => { if (v > pc[mi]) mi = i; }); pc[mi] = Math.max(0, pc[mi] + d); }
    return pc;
  }

  // 대략적인 SP(운동량 점수) — 코스메틱
  function sp(segs) {
    let xp = 0;
    const f = (p, m) => { xp += m * Math.pow(p / 100, 2); };
    segs.forEach((s) => { if (s.w) f(55, s.m); else if (s.cd) f(s.p || 50, s.m); else if (s.r) (s.seq || [s.on, s.off]).forEach(([m, p, to]) => f(mid(p, to), s.r * m)); else f(mid(s.p, s.to), s.m); });
    return Math.round(xp * 1.7);
  }

  // 세그먼트 → 그래프용 블록 (인터벌은 반복만큼 펼쳐서 톱니 모양이 보이게)
  function blocksOf(segs) {
    const b = [];
    segs.forEach((s) => {
      const add = ([m, p, to, c]) => b.push(Object.assign({ m, p: mid(p, to) }, to ? { a: p, b: to } : {}, c ? { c } : {}));
      if (s.w) b.push(Object.assign({ m: s.m, p: s.to ? mid(s.p, s.to) : 60, wu: 1 }, s.to ? { a: s.p, b: s.to } : { a: 50, b: 70 }));
      else if (s.cd) b.push(Object.assign({ m: s.m, p: mid(s.p || 50, s.to), cd: 1 }, s.to ? { a: s.p, b: s.to } : {}));
      else if (s.r) { for (let i = 0; i < s.r; i++) (s.seq || [s.on, s.off]).forEach(add); }
      else add([s.m, s.p, s.to, s.c]);
    });
    return b;
  }
  // 막대 하나를 그림 조각으로: 평평하면 네모, 오르내리면 비스듬하게 (존이 바뀌는 곳에서 색도 바뀜)
  function shape(b, x0, x1, fy, base) {
    const R1 = (v) => v.toFixed(1); if (!b.a || b.wu || b.cd) { // 워밍업·쿨다운은 한 가지 색
      const z = zoneOf(b.wu || b.cd ? Math.min(b.p, 55) : b.p), A = b.a || b.p, B = b.b || b.p;
      return `<path d="M${R1(x0)} ${R1(base)}V${R1(fy(A))}L${R1(Math.max(x0 + 0.8, x1 - 0.4))} ${R1(fy(B))}V${R1(base)}z" fill="${PZ[z - 1].c}"/>`; }
    const cut = [b.a, ...PZ.map((q) => q.hi).filter((h) => h > Math.min(b.a, b.b) && h < Math.max(b.a, b.b)).sort((p, q) => (b.b > b.a ? p - q : q - p)), b.b], X = (p) => x0 + ((p - b.a) / (b.b - b.a)) * (x1 - 0.4 - x0);
    return cut.slice(1).map((p, i) => `<path d="M${R1(X(cut[i]))} ${R1(base)}V${R1(fy(cut[i]))}L${R1(X(p))} ${R1(fy(p))}V${R1(base)}z" fill="${PZ[zoneOf((cut[i] + p) / 2) - 1].c}"/>`).join("");
  }

  // 파워 프로필 그래프 (Zwift 상세화면식): 가로=시간, 세로=파워, 색=존, FTP 점선
  function profileGraph(segs, ftp) {
    const blocks = blocksOf(segs);
    const T = blocks.reduce((a, b) => a + b.m, 0) || 1;
    const W = 320, H = 88, MAXP = 150, fy = (p) => H - (Math.min(p, MAXP) / MAXP) * H;
    let x = 0;
    const rects = blocks.map((b) => {
      const w = (b.m / T) * W, r = shape(b, x, x + w, fy, H);
      x += w; return r;
    }).join("");
    const fYy = fy(100).toFixed(1);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" style="display:block;height:90px;border-radius:6px;background:var(--panel2,#434b5b)">
      <line x1="0" y1="${fYy}" x2="${W}" y2="${fYy}" stroke="var(--faint,#9aa3b2)" stroke-width="1" stroke-dasharray="4 3"/>${rects}</svg>`;
  }

  // 자전거 세션 상세 차트: 프로필 그래프 + FTP + Z1~Z6 범례 (self-contained 인라인 스타일)
  function chart(zw) {
    if (!zw) return "";
    const z = zw.zones || [], names = ["Z1", "Z2", "Z3", "Z4", "Z5", "Z6"];
    const leg = z.map((p, i) => (p > 0 ? `<span style="display:inline-flex;align-items:center;gap:3px;margin:0 7px 3px 0;font-size:11px"><i style="width:9px;height:9px;border-radius:2px;background:${PZ[i].c};display:inline-block"></i>${names[i]} <b>${p}%</b></span>` : "")).join("");
    const graph = zw.segs ? profileGraph(zw.segs, zw.ftp) : "";
    return `<div style="margin:6px 0 2px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:11px;color:var(--muted,#a4aec0);margin-bottom:4px"><span>파워 프로필</span>${zw.ftp ? `<span>나의 FTP <b style="color:var(--text,#f2f5fa)">${zw.ftp}W</b></span>` : ""}</div>
      ${graph}
      <div style="margin-top:6px;display:flex;flex-wrap:wrap;color:var(--text,#f2f5fa)">${leg}</div></div>`;
  }

  // (구버전 호환) Z1~Z6 막대만
  function zoneBar(z, ftp) { return chart({ zones: z, ftp }); }

  // 📈 '그래프로 보기' — 운동 시작 때 나오는 파워·시간 그래프를 크게 (가로=시간, 세로=파워, FTP선 표시)
  function bigChart(zw) {
    if (!zw) return "";
    const segs = zw.segs, ftp = zw.ftp || 0;
    if (!segs || !segs.length) return chart(zw);
    const blocks = blocksOf(segs);
    const T = blocks.reduce((a, b) => a + b.m, 0) || 1;
    const ML = 38, MR = 8, MT = 10, MB = 30, PW = 360, plotW = PW - ML - MR, plotH = 150, PH = plotH + MT + MB;
    const peak = Math.max(150, ...blocks.map((b) => b.p));
    const MAXP = Math.ceil((peak + 8) / 25) * 25;
    const fy = (p) => MT + plotH - (Math.min(p, MAXP) / MAXP) * plotH;
    const fx = (m) => ML + (m / T) * plotW;
    // 막대(구간)별 사각형 + 그 막대 밑에 '몇 분'인지 라벨 (너무 좁은 막대는 겹침 방지로 생략)
    let cum = 0; const rects = [], barLbls = [];
    blocks.forEach((b) => {
      const x0 = fx(cum), x1 = fx(cum + b.m), bw = x1 - x0;
      rects.push(shape(b, x0, x1, fy, MT + plotH));
      if (bw >= (b.m % 1 ? 15 : 9)) barLbls.push(`<text x="${((x0 + x1) / 2).toFixed(1)}" y="${(MT + plotH + 12).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="var(--muted,#a4aec0)">${Math.round(b.m * 10) / 10}</text>`);
      cum += b.m;
    });
    const yvals = [50, 100, 150].filter((v) => v <= MAXP); if (MAXP > 150) yvals.push(MAXP);
    const ygrid = yvals.map((v) => { const y = fy(v), lbl = ftp ? Math.round(ftp * v / 100) + "W" : v + "%", em = v === 100; return `<line x1="${ML}" y1="${y.toFixed(1)}" x2="${ML + plotW}" y2="${y.toFixed(1)}" stroke="${em ? "var(--text,#f2f5fa)" : "var(--line2,#4b5465)"}" stroke-width="${em ? 1.2 : 0.7}" stroke-dasharray="${em ? "5 3" : "2 3"}" opacity="${em ? 0.7 : 1}"/><text x="${ML - 4}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--muted,#a4aec0)">${lbl}</text>`; }).join("");
    const totTxt = `<text x="${(ML + plotW).toFixed(1)}" y="${(MT + plotH + 25).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--faint,#747f90)">총 ${Math.round(T)}분</text>`;
    const svg = `<svg viewBox="0 0 ${PW} ${PH}" width="100%" style="display:block;background:var(--panel2,#434b5b);border-radius:8px">${ygrid}${rects.join("")}${barLbls.join("")}${totTxt}</svg>`;
    const names = ["Z1", "Z2", "Z3", "Z4", "Z5", "Z6"], z = zw.zones || zones(segs) || [];
    const leg = z.map((p, i) => (p > 0 ? `<span style="display:inline-flex;align-items:center;gap:4px;margin:0 9px 4px 0;font-size:12px"><i style="width:10px;height:10px;border-radius:2px;background:${PZ[i].c};display:inline-block"></i>${names[i]} <b>${p}%</b></span>` : "")).join("");
    // 구간별 상세 목록 (라이딩 화면처럼 와트 · 단계 · 심박 · 시간을 줄줄이)
    const lblOf = (b, zn) => b.wu ? "워밍업" : b.cd ? "쿨다운" : zn <= 1 ? "회복" : zn === 2 ? "지구력" : zn === 3 ? "템포" : zn === 4 ? "역치" : zn === 5 ? "VO2max" : "전력";
    const steps = blocks.map((b) => {
      const zn = b.wu || b.cd ? Math.min(2, zoneOf(b.p)) : zoneOf(b.p), wt = (p) => (ftp ? watt(p, ftp) + "W" : p + "%"), w = b.a ? `${wt(b.a)}→${wt(b.b)}` : ftp ? watt(b.p, ftp) + "W" : b.p + "% FTP", hh = b.wu || b.cd ? "" : hrHint(b.p);
      return `<div style="display:flex;align-items:center;gap:8px;padding:9px 2px;border-top:1px solid var(--line,#3b4250)">`
        + `<i style="width:9px;height:9px;border-radius:50%;background:${PZ[zn - 1].c};display:inline-block;flex:none"></i>`
        + `<b style="color:var(--text,#f2f5fa);white-space:nowrap">${w}</b>`
        + `<span style="color:var(--muted,#a4aec0);white-space:nowrap">· ${lblOf(b, zn)}${b.c ? ` · ${b.c}rpm` : ""}</span>`
        + `<span style="flex:1;min-width:0;color:var(--accent2,#38bdf8);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${hh ? hh.replace(" 유지", "") : ""}</span>`
        + `<span style="color:var(--muted,#a4aec0);white-space:nowrap;font-weight:700">${durTxt(b.m)}</span></div>`;
    }).join("");
    const stepList = `<div style="margin-top:14px"><div style="font-size:12.5px;font-weight:700;color:var(--muted,#a4aec0);margin-bottom:2px">구간별 계획 <span style="font-weight:400">· 총 ${Math.round(T)}분</span></div>${steps}</div>`;
    return `<div><div style="display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--muted,#a4aec0);margin-bottom:6px"><span>세로 = 파워 · 막대 밑 숫자 = 분</span>${ftp ? `<span>나의 FTP <b style="color:var(--text,#f2f5fa)">${ftp}W</b></span>` : ""}</div>${svg}<div style="margin-top:10px;display:flex;flex-wrap:wrap;color:var(--text,#f2f5fa)">${leg}</div>${stepList}<p style="margin:12px 0 0;font-size:12px;color:var(--muted,#a4aec0);line-height:1.5">운동을 시작하면 이 그래프 위에 <b style="color:var(--text,#f2f5fa)">지금 내 파워</b>가 실시간으로 그려져요.</p></div>`;
  }

  window.BIKELIB = { blocksOf, list: L, pick, segsFor, addSecond, stepsText, koName, zones, sp, total, chart, zoneBar, profileGraph, bigChart, watt, zoneOf, PZ };
})();
