// ZONE 서비스 워커 — 안드로이드(갤럭시)에서 '앱 설치'가 되게 하고, 인터넷이 끊겼을 때 마지막 화면을 보여 줘요.
// ⚡ 버전 번호(?v=)가 붙은 파일과 vendor(버전 폴더) 파일은 한 번 받으면 폰에 저장해 둔 걸 바로 써요 (앱이 빨리 켜져요)
//    → 새 버전을 올릴 때 index.html 의 ?v= 숫자를 꼭 올려야 새 파일을 받아요 (라이브 배포 순서에 들어 있어요)
// 그 밖의 파일(index.html 등)은 지금처럼 '인터넷 먼저' — 업데이트를 올리면 바로 새 화면이 보여요. (서버 데이터·로그인 요청은 건드리지 않아요)
const CACHE = "zone-shell-v63";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys() // 🧹 예전 버전 저장분은 지워요 (폰 저장 공간이 계속 늘지 않게)
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("zone-shell-") && k !== CACHE).map((k) => caches.delete(k))))
    .catch(() => {})
    .then(() => self.clients.claim())
));
const keep = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // 같은 사이트 파일만
  if (url.pathname.endsWith(".mp4")) return; // 🎬 영상은 브라우저가 직접 받게 (아이폰은 조각으로 나눠 받아야 재생돼요)
  const fixed = url.searchParams.has("v") || url.pathname.includes("/vendor/"); // 내용이 바뀌면 주소도 바뀌는 파일
  if (fixed) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => keep(req, res))));
    return;
  }
  // 첫 화면(index.html)은 브라우저가 10분 동안 기억해 둔 것 대신 서버에 새 것이 있는지 꼭 물어봐요
  e.respondWith(
    (req.mode === "navigate" ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(req))
      .then((res) => keep(req, res))
      .catch(() => caches.match(req).then((r) => r || caches.match("./")))
  );
});
