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

// 🔔 '오늘 훈련 알림'이 위쪽 상태 줄에 보일 때 쓰는 흰색 Z 그림 (없으면 안드로이드 기본 느낌표가 나와요) — capacitor.config.json 의 smallIcon 이름과 같아야 해요
const icDir = path.join(__dirname, "android", "app", "src", "main", "res", "drawable");
fs.mkdirSync(icDir, { recursive: true });
fs.writeFileSync(path.join(icDir, "ic_stat_zone.xml"), '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n    <path android:fillColor="#FFFFFFFF" android:pathData="M5,4h14v3.4L9.9,16.6H19V20H5v-3.4L14.1,7.4H5z" />\n</vector>\n');
console.log("알림 그림(ic_stat_zone)을 넣었어요.");

// 📋 앱 아이콘(훈련판 Z)을 넣어요 — 그림은 native/icon-android/ (node tools/icon.js 로 다시 만들어요). 전에 있던 아이콘은 형식이 달라도(webp 등) 이름이 겹치면 빌드가 안 되니 먼저 지워요
try {
  const from = path.join(__dirname, "icon-android"), res = path.join(__dirname, "android", "app", "src", "main", "res");
  if (fs.existsSync(from) && fs.existsSync(res)) {
    fs.readdirSync(res).filter((d) => /^mipmap/.test(d)).forEach((d) => fs.readdirSync(path.join(res, d)).filter((f) => /^ic_launcher(_round)?\.(png|webp|xml)$/.test(f)).forEach((f) => fs.unlinkSync(path.join(res, d, f))));
    fs.readdirSync(from).forEach((d) => { fs.mkdirSync(path.join(res, d), { recursive: true }); fs.readdirSync(path.join(from, d)).forEach((f) => fs.copyFileSync(path.join(from, d, f), path.join(res, d, f))); });
    const xml = fs.readFileSync(manifest, "utf8");
    if (xml.includes('android:icon="@mipmap/ic_launcher"')) console.log("앱 아이콘을 넣었어요.");
    else console.warn("⚠️ AndroidManifest.xml의 아이콘 이름이 ic_launcher가 아니에요. 앱 아이콘이 안 바뀔 수 있어요.");
  } else console.warn("⚠️ icon-android 폴더를 못 찾아 앱 아이콘은 건너뛰었어요.");
} catch (e) { console.warn("⚠️ 앱 아이콘을 넣지 못했어요:", e.message); }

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

// 🌑 앱을 켤 때 하얗게 번쩍이지 않게: 시작 화면·창 바탕을 ZONE 배경색으로, 기본 시작 그림(흰 바탕) 대신 달리는 사람 + ZONE
try {
  const res = path.join(__dirname, "android", "app", "src", "main", "res"), styles = path.join(res, "values", "styles.xml"), pic = path.join(__dirname, "splash-android.png");
  if (fs.existsSync(styles) && fs.existsSync(pic)) {
    fs.writeFileSync(path.join(res, "values", "zone_colors.xml"), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="zone_bg">#2a2f3a</color>\n</resources>\n');
    fs.readdirSync(res).filter((d) => /^drawable/.test(d)).forEach((d) => { const f = path.join(res, d, "splash.png"); if (fs.existsSync(f)) fs.unlinkSync(f); }); // 앱 도구가 넣어 둔 기본 그림(화면 크기마다 하나씩)
    fs.mkdirSync(path.join(res, "drawable-xxhdpi"), { recursive: true }); fs.copyFileSync(pic, path.join(res, "drawable-xxhdpi", "zone_splash.png"));
    fs.mkdirSync(path.join(res, "drawable"), { recursive: true });
    fs.writeFileSync(path.join(res, "drawable", "splash.xml"), '<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n    <item android:drawable="@color/zone_bg" />\n    <item>\n        <bitmap android:gravity="center" android:src="@drawable/zone_splash" />\n    </item>\n</layer-list>\n');
    let st = fs.readFileSync(styles, "utf8");
    const put = (name, item) => { // 그 스타일 안에 아직 없으면 넣어요
      const re = new RegExp(`(<style name="${name.replace(/\./g, "\\.")}"[^>]*>)([\\s\\S]*?)(</style>)`), m = re.exec(st), key = item.match(/name="([^"]+)"/)[1];
      if (!m) { console.warn(`⚠️ styles.xml에서 ${name}을 못 찾았어요.`); return; }
      if (!m[2].includes(`name="${key}"`)) st = st.replace(re, (_, a, b, c) => `${a}\n        ${item}${b}${c}`);
    };
    put("AppTheme.NoActionBarLaunch", '<item name="windowSplashScreenBackground">@color/zone_bg</item>');
    put("AppTheme.NoActionBar", '<item name="android:windowBackground">@color/zone_bg</item>');
    fs.writeFileSync(styles, st);
    console.log("앱 시작 화면을 어둡게 바꿨어요.");
  } else console.log("styles.xml이나 splash-android.png를 못 찾아 시작 화면은 건너뛰었어요.");
} catch (e) { console.warn("시작 화면 설정은 건너뛰었어요:", e.message); }

// 🏷️ 플레이스토어 기준(타겟 SDK 36, 최소 SDK 24 = 안드로이드 7.0: 구글 '자동 보호'가 24 미만은 받지 않음)과 버전 번호 · 서명 (Codemagic에서 만들 때 쓰는 값은 codemagic.yaml 참고)
//   보이는 버전(1.0)은 아이폰과 똑같이 맞춰요. 버전 번호는 2026년 1월 1일부터 지난 '분'이라 만들 때마다 저절로 커져요. 서명 열쇠와 비밀번호는 Codemagic에만 있고 여기에는 적지 않아요
{
  const and = path.join(__dirname, "android");
  const edit = (file, list) => {
    const f = path.join(and, file); let s = fs.readFileSync(f, "utf8");
    for (const [re, to] of list) { if (!re.test(s)) console.warn(`⚠️ ${file}에서 ${re}를 못 찾았어요.`); s = s.replace(re, to); }
    fs.writeFileSync(f, s);
  };
  edit("variables.gradle", [[/minSdkVersion = \d+/, "minSdkVersion = 24"], [/compileSdkVersion = \d+/, "compileSdkVersion = 36"], [/targetSdkVersion = \d+/, "targetSdkVersion = 36"]]);
  edit("build.gradle", [[/com\.android\.tools\.build:gradle:[\d.]+/, "com.android.tools.build:gradle:8.9.1"]]); // SDK 36은 이 버전부터 돼요
  edit("gradle/wrapper/gradle-wrapper.properties", [[/gradle-[\d.]+-(all|bin)\.zip/, "gradle-8.11.1-bin.zip"]]);
  const code = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000);
  edit("app/build.gradle", [[/versionCode \d+/, `versionCode ${code}`], [/versionName "[^"]*"/, 'versionName "1.0"']]);
  // 📱 휴대폰에서는 세로로만 (아이폰도 patch-ios.js 에서 똑같이)
  const m = fs.readFileSync(manifest, "utf8");
  if (!m.includes("android:screenOrientation")) fs.writeFileSync(manifest, m.replace(/(<activity\s)/, '$1android:screenOrientation="portrait" '));
  const f = path.join(and, "app", "build.gradle"); let g = fs.readFileSync(f, "utf8");
  if (!g.includes("CM_KEYSTORE_PATH")) {
    g = g.replace(/\n    buildTypes \{\n        release \{\n/, `
    signingConfigs {
        release {
            if (System.getenv("CM_KEYSTORE_PATH")) {
                storeFile file(System.getenv("CM_KEYSTORE_PATH"))
                storePassword System.getenv("CM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("CM_KEY_ALIAS")
                keyPassword System.getenv("CM_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            if (System.getenv("CM_KEYSTORE_PATH")) signingConfig signingConfigs.release
`);
    if (!g.includes("CM_KEYSTORE_PATH")) console.warn("⚠️ 서명 설정을 넣지 못했어요 (app/build.gradle 모양이 달라요).");
    fs.writeFileSync(f, g);
  }
  console.log(`버전 번호를 ${code}(으)로, 타겟 SDK를 36으로 맞췄어요.`);
}
