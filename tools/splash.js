// 🚀 앱 시작 그림 만들기: index.html 맨 위 #boot 화면의 첫 장면을 그대로 찍어요.
//   native/splash.png = 아이폰(화면 가득, 2048px — 더 크면 아이폰이 시작 화면에서 그림을 빼고 바탕만 보여 줄 수 있어요)
//   native/splash-android.png = 안드로이드 11 이하(가운데 그림만). 안드로이드 12부터는 어두운 바탕 + 앱 아이콘이 나와요
// #boot 그림·색을 바꾸면 다시 실행 → node tools/splash.js  (playwright 필요 · 바뀐 그림은 앱을 새로 빌드해야 보여요)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
(async () => {
  const root = path.resolve(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const boot = html.match(/<div id="boot"[\s\S]*?<\/div>/)[0];
  const css = html.match(/<style>[\s\S]*?<\/style>/g).join("\n");
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  const shot = async (w, h, scale, opt) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    await p.setContent(`<!doctype html><html><head>${css}</head><body>${boot}</body></html>`);
    await p.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; }));
    await p.screenshot(opt); await p.close();
  };
  await shot(1024, 1024, 2, { path: path.join(root, "native", "splash.png") });
  await shot(400, 800, 3, { path: path.join(root, "native", "splash-android.png"), clip: { x: 110, y: 290, width: 180, height: 220 } });
  await b.close();
})();
