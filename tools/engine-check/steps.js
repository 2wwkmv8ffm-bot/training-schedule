// 훈련 순서 화면 점검: 무작위 사람의 계획을 steps.js로 그려서, 훈련 글의 숫자·낱말이 화면에서 빠지지 않았는지 봐요
// 쓰는 법: node tools/engine-check/steps.js [씨앗] [사람수]  (engine.js·steps.js를 고치면 한 번씩)
const { load } = require("./load.js"), fs = require("fs"), path = require("path"), vm = require("vm");
const E = load(path.join(__dirname, "../../engine.js"));
const win = { TS: {}, ZONE: { list: [1, 2, 3, 4, 5].map((z) => ({ pct: [40 + z * 10, 50 + z * 10], rpe: "1–2" })) } }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../../steps.js"), "utf8"), { window: win, TS: win.TS, console });
let seed = +(process.argv[2] || 1); const N = +(process.argv[3] || 150);
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = (a) => a[Math.floor(rnd() * a.length)];
const CAT = { swim: "수영", bike: "사이클", run: "러닝", brick: "브릭" };
const tok = (s) => (s.replace(/@(?=\d)/g, " ").replace(/([가-힣])(?=\d)|(\d)(?=[가-힣])/g, "$1$2 ").match(/\d+(?:[.,:']\d+)*|[A-Za-z]+\d*|[가-힣]+/g) || []).map((x) => x.replace(/,/g, ""));
// 자리를 옮기면서 일부러 뺀 말 (합계는 맨 위 '거리', 총·요약은 오른쪽 숫자)
const SKIP = /^(가지|총|이번|러닝|가이드|요약|심박|회|합계|개는|이|운동|그대로|라이딩|사이드킥|백킥|뒤돌아|누워서|F|S|B|Z\d)$/;
const seen = new Set(), bad = {}; let n = 0, err = 0;
for (let q = 0; q < N; q++) {
  const sport = pick(["철인3종", "육상", "수영", "자전거"]), nd = pick([2, 3, 4, 5, 6, 7]), days = [0, 1, 2, 3, 4, 5, 6].sort(() => rnd() - 0.5).slice(0, nd).sort(), lv = pick(["beginner", "normal", "inter", "adv", "elite"]);
  let P; try { P = E.buildPlan({ sport, sex: pick(["m", "f"]), age: pick([15, 24, 32, 45, 63]), weight: "68", days, daysPerWeek: nd, sessionMin: pick([30, 45, 60, 90, 120]), tests: { runLevel: lv, swimLevel: lv, bikeLevel: lv }, records: {}, races: [], goal: {}, philosophy: pick(["polarized", "norwegian", "maffetone"]), volume: {}, dayOpts: {} }); } catch (e) { continue; }
  for (const w of [0, 2, 5, 8, 11]) for (const s of P.week(w).sessions) for (const a of [s, s.alt]) {
    if (!a || !a.steps || seen.has(a.steps.join())) continue; seen.add(a.steps.join()); n++;
    let h; try { h = win.TS.stepTable(a.steps, a.lvl || s.lvl, CAT[s.disc], s.dist) + win.TS.strCard(a.steps); } catch (e) { err++; console.log("오류", e.message, a.steps); continue; }
    const out = h.replace(/<wbr>/g, "").replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]*>/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"), flat = out.replace(/\s+/g, ""), have = new Set(tok(out));
    if (/undefined|NaN|null|\[object/.test(out)) { err++; console.log("이상한 글자", a.steps); }
    a.steps.forEach((t) => {
      if (/^합계|^요약/.test(t)) return;
      const miss = tok(t.replace(/ × 1세트/, "").replace(/홀=/g, "홀수 ").replace(/짝=/g, "짝수 ").replace(/\bz(?=\d)/g, "Z")).filter((x) => !SKIP.test(x) && !have.has(x) && !flat.includes(x));
      if (miss.length) (bad[miss.join(" ")] = bad[miss.join(" ")] || [0, t])[0]++;
    });
  }
}
console.log(`훈련 ${n}개 · 오류 ${err} · 빠진 글 ${Object.keys(bad).length}가지`);
Object.entries(bad).sort((a, b) => b[1][0] - a[1][0]).slice(0, 20).forEach(([k, [c, t]]) => console.log(c, `[${k}]`, t));
