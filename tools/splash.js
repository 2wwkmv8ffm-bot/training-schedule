// 🚀 아이폰 앱 시작 그림(native/splash.png) 만들기: index.html 맨 위 #boot 화면의 첫 장면을 그대로 찍어요.
// #boot 그림·색을 바꾸면 다시 실행 → node tools/splash.js  (playwright 필요 · 바뀐 그림은 아이폰 빌드를 새로 해야 보여요)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
(async () => {
  const root = path.resolve(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const boot = html.match(/<div id="boot"[\s\S]*?<\/div>/)[0];
  const css = html.match(/<style>[\s\S]*?<\/style>/g).join("\n");
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: 1366, height: 1366 }, deviceScaleFactor: 2 });
  await p.setContent(`<!doctype html><html><head>${css}</head><body>${boot}</body></html>`);
  await p.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; }));
  await p.screenshot({ path: path.join(root, "native", "splash.png") });
  await b.close();
})();
