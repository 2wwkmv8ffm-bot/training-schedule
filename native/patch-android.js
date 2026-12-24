// 'npx cap add android' 다음에 실행: 안드로이드 앱에 위치(GPS) 권한과 백그라운드 알림 이름을 넣어요.
const fs = require("fs");
const path = require("path");

const manifest = path.join(__dirname, "android", "app", "src", "main", "AndroidManifest.xml");
if (!fs.existsSync(manifest)) {
  console.error("android 폴더가 없어요. 먼저 'npx cap add android'를 실행하세요.");
  process.exit(1);
}
let xml = fs.readFileSync(manifest, "utf8");
const perms = [
  '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
  '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-feature android:name="android.hardware.location.gps" android:required="false" />', // GPS 없는 기기(일부 태블릿)도 설치는 되게
];
const missing = perms.filter((p) => !xml.includes(p.match(/name="([^"]+)"/)[1]));
if (missing.length) {
  xml = xml.replace("</manifest>", "    " + missing.join("\n    ") + "\n</manifest>");
  fs.writeFileSync(manifest, xml);
}
console.log(`위치 권한 ${missing.length}개를 추가했어요.`);

// 📂 '공유 → ZONE' / '열기 → ZONE'으로 시계 기록 파일(GPX·TCX·ZIP)을 열 수 있게 (파일연결)
if (!xml.includes("application/gpx+xml")) {
  const filter = [
    "",
    "            <intent-filter>",
    '                <action android:name="android.intent.action.VIEW" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <category android:name="android.intent.category.BROWSABLE" />',
    '                <data android:scheme="content" />',
    '                <data android:scheme="file" />',
    '                <data android:mimeType="application/gpx+xml" />',
    '                <data android:mimeType="application/vnd.garmin.tcx+xml" />',
    '                <data android:mimeType="application/tcx+xml" />',
    '                <data android:mimeType="application/zip" />',
    "            </intent-filter>",
  ].join("\n");
  const before = xml;
  xml = xml.replace(/(<category android:name="android\.intent\.category\.LAUNCHER"\s*\/>\s*<\/intent-filter>)/, "$1" + filter);
  if (xml !== before) { fs.writeFileSync(manifest, xml); console.log("시계 기록 파일연결(안드로이드)을 넣었어요."); }
  else console.log("⚠️ 런처 intent-filter를 못 찾아 파일연결은 건너뛰었어요 (빌드엔 지장 없어요).");
}

// 🔗 소셜 로그인 복귀용 딥링크 스킴 (com.zonetraining.app://login-callback)
// 구글·카카오·애플 로그인을 시스템 브라우저로 한 뒤, 이 스킴으로 앱에 돌아와 로그인을 마무리해요.
// (Supabase Auth → URL Configuration → Redirect URLs 에도 com.zonetraining.app://login-callback 를 넣어야 해요)
if (!xml.includes('android:scheme="com.zonetraining.app"')) {
  const oauthFilter = [
    "",
    "            <intent-filter>",
    '                <action android:name="android.intent.action.VIEW" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <category android:name="android.intent.category.BROWSABLE" />',
    '                <data android:scheme="com.zonetraining.app" />',
    "            </intent-filter>",
  ].join("\n");
  const before = xml;
  xml = xml.replace(/(<category android:name="android\.intent\.category\.LAUNCHER"\s*\/>\s*<\/intent-filter>)/, "$1" + oauthFilter);
  if (xml !== before) { fs.writeFileSync(manifest, xml); console.log("소셜 로그인 복귀용 딥링크 스킴(com.zonetraining.app)을 넣었어요."); }
  else console.log("⚠️ 런처 intent-filter를 못 찾아 로그인 딥링크는 건너뛰었어요 (빌드엔 지장 없어요).");
}

const strings = path.join(__dirname, "android", "app", "src", "main", "res", "values", "strings.xml");
if (fs.existsSync(strings)) {
  let s = fs.readFileSync(strings, "utf8");
  if (!s.includes("capacitor_background_geolocation_notification_channel_name")) {
    s = s.replace("</resources>", '    <string name="capacitor_background_geolocation_notification_channel_name">운동 기록</string>\n</resources>');
    fs.writeFileSync(strings, s);
    console.log("백그라운드 알림 이름을 넣었어요.");
  }
}

// 🖼️ '앨범'을 누르면 '내 파일' 대신 사진 앨범이 바로 열리게 (native/MainActivity.java 를 android 폴더로 복사)
const mainSrc = path.join(__dirname, "MainActivity.java");
const mainDst = path.join(__dirname, "android", "app", "src", "main", "java", "com", "zonetraining", "app", "MainActivity.java");
if (!fs.existsSync(mainDst)) {
  console.error("⚠️ MainActivity.java를 못 찾아 앨범 바로 열기는 건너뛰었어요.");
} else {
  const now = fs.readFileSync(mainDst, "utf8"), want = fs.readFileSync(mainSrc, "utf8");
  const plain = /class\s+MainActivity\s+extends\s+BridgeActivity\s*\{\s*\}/.test(now); // 처음 만들어진 그대로인지
  if (now === want) console.log("앨범 바로 열기는 이미 들어 있어요.");
  else if (plain || now.includes("ZONE 안드로이드 앱 화면")) { fs.writeFileSync(mainDst, want); console.log("앨범 바로 열기를 넣었어요."); }
  else console.error("⚠️ MainActivity.java를 따로 고친 적이 있어서 그대로 뒀어요. native/MainActivity.java 내용을 직접 합쳐 주세요.");
}
