// 웹 앱 파일(바로 위 폴더)을 앱용 www 폴더로 복사해요. 웹을 고친 뒤 'npm run sync' 하면 앱에도 반영돼요.
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "..");
const DST = path.resolve(__dirname, "www");
const FILES = [
  "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png", "privacy.html", "terms.html", "offline.html",
];
// index.html이 부르는 js·css는 여기 적지 않아도 자동으로 모두 복사해요 (새 파일을 만들고 목록에 빠뜨리는 일 방지)
const html = fs.readFileSync(path.join(SRC, "index.html"), "utf8");
for (const m of html.matchAll(/<script[^>]*\ssrc="([^":?]+)["?]/g)) if (!m[1].startsWith("vendor/") && !FILES.includes(m[1])) FILES.push(m[1]);

fs.mkdirSync(DST, { recursive: true });
let n = 0;
for (const f of FILES) {
  const from = path.join(SRC, f);
  if (!fs.existsSync(from)) { console.warn("없음:", f); continue; }
  fs.copyFileSync(from, path.join(DST, f));
  n++;
}
fs.cpSync(path.join(SRC, "moves"), path.join(DST, "moves"), { recursive: true }); // 드릴·보강 가이드 동작 영상
fs.cpSync(path.join(SRC, "vendor"), path.join(DST, "vendor"), { recursive: true }); // 지도·로그인·압축 라이브러리
console.log(`웹 파일 ${n}개를 www 폴더로 복사했어요.`);
