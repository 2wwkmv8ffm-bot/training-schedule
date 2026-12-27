// 📋 앱 아이콘 만들기 (훈련판 + Z · 사용자가 고른 7번 그대로)
//   app-icon-1024.png = 아이폰 앱·카톡 공유 그림 · icon-180/192/512.png = 홈 화면에 추가·플레이스토어(512)
//   native/icon-android/ = 안드로이드 앱 아이콘 (patch-android.js가 앱 폴더로 복사해요)
// 색이나 모양을 바꾸면 다시 실행 → node tools/icon.js  (playwright 필요 · 앱 아이콘은 앱을 새로 빌드해야 바뀌어요)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const BLUE = "#1455ff", INK = "#0a1024", WHITE = "#ffffff";
const Z = "M300 436H820V565L493.5 737H820V866H300V737L626.5 565H300Z";
const HOLE = "M300 436V565H626.5L300 737V866H820V737H493.5L820 565V436Z"; // 같은 Z를 거꾸로 돌려 그리면 구멍이 돼요 (오래된 안드로이드에서도 되는 방법)
// 판 → 집게 둘레 틈 → 집게 → Z, 전체를 왼쪽 위로 10도 기울임
const mark = `<g transform="rotate(-10 512 512)"><rect x="150" y="230" width="860" height="1600" rx="120" fill="${WHITE}"/><rect x="342" y="90" width="476" height="246" rx="58" fill="${BLUE}"/><rect x="370" y="102" width="420" height="206" rx="46" fill="${INK}"/><path d="${Z}" fill="${BLUE}"/></g>`;
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
const full = svg("0 0 1024 1024", `<rect width="1024" height="1024" fill="${BLUE}"/>${mark}`);
const cut = (shape) => svg("0 0 1024 1024", `<clipPath id="c">${shape}</clipPath><g clip-path="url(#c)"><rect width="1024" height="1024" fill="${BLUE}"/>${mark}</g>`);
const square = cut('<rect x="42" y="42" width="940" height="940" rx="210"/>'), round = cut('<circle cx="512" cy="512" r="490"/>');
// 안드로이드 8부터: 바탕색 + 그림을 따로 두고 휴대폰이 동그라미·네모로 잘라요. 108칸 중 가운데 72칸이 보이니 그림을 그만큼 넓게 그려요
const layer = svg("-256 -256 1536 1536", mark);
// 안드로이드 13 '테마 아이콘'(한 가지 색)용
const mono = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="1536" android:viewportHeight="1536">
    <group android:translateX="256" android:translateY="256">
        <group android:rotation="-10" android:pivotX="512" android:pivotY="512">
            <path android:fillColor="#FFFFFFFF" android:pathData="M270 230H342V278A58 58 0 0 0 400 336H760A58 58 0 0 0 818 278V230H890A120 120 0 0 1 1010 350V1830H150V350A120 120 0 0 1 270 230Z${HOLE}" />
            <path android:fillColor="#FFFFFFFF" android:pathData="M416 102H744A46 46 0 0 1 790 148V262A46 46 0 0 1 744 308H416A46 46 0 0 1 370 262V148A46 46 0 0 1 416 102Z" />
        </group>
    </group>
</vector>
`;
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/zone_icon_bg" />
    <foreground android:drawable="@drawable/zone_icon_fg" />
    <monochrome android:drawable="@drawable/zone_icon_mono" />
</adaptive-icon>
`;
(async () => {
  const root = path.resolve(__dirname, ".."), and = path.join(root, "native", "icon-android");
  const put = (f, s) => { const p = path.join(and, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  const shot = async (s, size, file, clear) => {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: !!clear }); await p.close();
  };
  await shot(full, 1024, path.join(root, "app-icon-1024.png"));
  for (const n of [180, 192, 512]) await shot(full, n, path.join(root, `icon-${n}.png`));
  for (const [d, n] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
    await shot(square, n, path.join(and, `mipmap-${d}`, "ic_launcher.png"), 1);
    await shot(round, n, path.join(and, `mipmap-${d}`, "ic_launcher_round.png"), 1);
  }
  await shot(layer, 432, path.join(and, "drawable-xxxhdpi", "zone_icon_fg.png"), 1);
  put("drawable/zone_icon_mono.xml", mono);
  put("mipmap-anydpi-v26/ic_launcher.xml", adaptive);
  put("mipmap-anydpi-v26/ic_launcher_round.xml", adaptive);
  put("values/zone_icon.xml", `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="zone_icon_bg">${BLUE}</color>\n</resources>\n`);
  await b.close();
})();
