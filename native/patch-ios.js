// 'npx cap add ios' 다음에 실행 (맥에서): 아이폰 앱에 권한 설명 문구(한국어)와 백그라운드 위치를 넣어요.
// 애플 심사: 권한을 물을 때 '왜 필요한지'를 구체적으로 적어야 통과해요. 문구가 없으면 앱이 바로 꺼지거나 심사에서 거절돼요.
const fs = require("fs");
const path = require("path");

const plist = path.join(__dirname, "ios", "App", "App", "Info.plist");
if (!fs.existsSync(plist)) {
  console.error("ios 폴더가 없어요. 먼저 맥에서 'npx cap add ios'를 실행하세요.");
  process.exit(1);
}
let xml = fs.readFileSync(plist, "utf8");

const strings = {
  // 📍 위치 — 운동 기록 중에만 사용
  NSLocationWhenInUseUsageDescription: "운동을 기록하는 동안 달린 거리·페이스·경로를 재기 위해 위치(GPS)를 사용해요. 기록하지 않을 때는 위치를 쓰지 않아요.",
  NSLocationAlwaysAndWhenInUseUsageDescription: "운동 기록 중 화면이 꺼지거나 다른 앱을 써도 거리·페이스를 계속 재기 위해 위치를 사용해요. 기록을 끝내면 위치 사용도 멈춰요.",
  NSLocationAlwaysUsageDescription: "운동 기록 중 화면이 꺼져도 거리·페이스를 계속 재기 위해 위치를 사용해요. 기록을 끝내면 위치 사용도 멈춰요.",
  // 📷 사진 — 커뮤니티 글·프로필 사진 올리기
  NSCameraUsageDescription: "커뮤니티 글이나 프로필에 올릴 사진을 찍기 위해 카메라를 사용해요.",
  NSPhotoLibraryUsageDescription: "커뮤니티 글이나 프로필에 올릴 사진을 고르기 위해 사진 보관함을 사용해요.",
  NSPhotoLibraryAddUsageDescription: "기록 공유 이미지를 사진 보관함에 저장하기 위해 사용해요.",
  // ❤️ 심박계 연결 (블루투스)
  NSBluetoothAlwaysUsageDescription: "블루투스 심박계를 연결해 운동 중 심박수를 보여 주기 위해 사용해요.",
  // 🍎 애플 건강(HealthKit) — 운동·심박·거리 기록을 읽어 내 훈련 기록·통계에 반영 (읽기 전용, 아이폰 전용)
  // ⚠️ 이 문구만으로는 안 돼요: Xcode에서 'HealthKit' capability 켜기 + HealthKit 플러그인 설치 + 실기기 테스트 필요
  NSHealthShareUsageDescription: "애플 건강앱의 운동·심박·거리 기록을 가져와 내 훈련 기록과 통계에 반영하기 위해 건강 데이터를 읽어요. (읽기만 하며, ZONE이 건강앱에 쓰지는 않아요)",
};

let added = 0;
for (const [k, v] of Object.entries(strings)) {
  const re = new RegExp(`<key>${k}</key>\\s*<string>[^<]*</string>`);
  const entry = `<key>${k}</key>\n\t<string>${v}</string>`;
  if (re.test(xml)) xml = xml.replace(re, entry);
  else { xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, `\t${entry}\n</dict>\n</plist>\n`); added++; }
}

// 🔁 백그라운드에서도 운동 기록(위치)이 계속되게
if (!/<key>UIBackgroundModes<\/key>/.test(xml)) {
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>location</string>\n\t</array>\n</dict>\n</plist>\n");
  added++;
} else if (!/<string>location<\/string>/.test(xml.split("<key>UIBackgroundModes</key>")[1].split("</array>")[0])) {
  xml = xml.replace(/(<key>UIBackgroundModes<\/key>\s*<array>)/, "$1\n\t\t<string>location</string>");
  added++;
}
// 🇰🇷 앱 기본 언어: 한국어 (권한 창 버튼도 한국어로)
if (!/<key>CFBundleDevelopmentRegion<\/key>\s*<string>ko<\/string>/.test(xml)) {
  if (/<key>CFBundleDevelopmentRegion<\/key>/.test(xml)) xml = xml.replace(/(<key>CFBundleDevelopmentRegion<\/key>\s*<string>)[^<]*(<\/string>)/, "$1ko$2");
  else xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>CFBundleDevelopmentRegion</key>\n\t<string>ko</string>\n</dict>\n</plist>\n");
}

// ☀️ 휴대폰이 다크 모드여도 ZONE 앱은 항상 라이트 모드로
// (다크 모드에서는 아이폰이 앱 맨 위 시계 줄에 어두운 흐림 효과를 넣어서, 흰 화면 위에 회색 그림자처럼 보였어요 · 12/6 확인)
if (/<key>UIUserInterfaceStyle<\/key>/.test(xml)) xml = xml.replace(/(<key>UIUserInterfaceStyle<\/key>\s*<string>)[^<]*(<\/string>)/, "$1Light$2");
else { xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>UIUserInterfaceStyle</key>\n\t<string>Light</string>\n</dict>\n</plist>\n"); added++; }

// 📱 아이폰에서는 세로로만 (안드로이드도 patch-android.js 에서 똑같이 · 아이패드는 그대로 돌아가요)
xml = xml.replace(/(<key>UISupportedInterfaceOrientations<\/key>\s*<array>)[\s\S]*?(<\/array>)/, "$1\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t$2");

// 🔐 수출(암호화) 규정: 표준 HTTPS만 쓰므로 '비면제 암호화 없음'(false)으로 자동 응답
// → TestFlight에서 'Missing Compliance'로 멈추지 않고 업로드 즉시 테스트 가능해져요.
if (!/<key>ITSAppUsesNonExemptEncryption<\/key>/.test(xml)) {
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n</dict>\n</plist>\n");
  added++;
}

// 📂 '공유 → ZONE'으로 시계 기록 파일(FIT·GPX·TCX·ZIP)을 열 수 있게 (파일연결)
// 다른 앱에서 기록 파일을 공유하면 ZONE이 목록에 떠요 · 열면 앱이 바로 가져오기를 시작해요
if (!/<key>CFBundleDocumentTypes<\/key>/.test(xml)) {
  const docTypes = [
    "\t<key>CFBundleDocumentTypes</key>",
    "\t<array>",
    "\t\t<dict>",
    "\t\t\t<key>CFBundleTypeName</key>",
    "\t\t\t<string>운동 기록 파일</string>",
    "\t\t\t<key>LSHandlerRank</key>",
    "\t\t\t<string>Alternate</string>",
    "\t\t\t<key>LSItemContentTypes</key>",
    "\t\t\t<array>",
    "\t\t\t\t<string>public.zip-archive</string>",
    "\t\t\t\t<string>public.xml</string>",
    "\t\t\t\t<string>com.garmin.fit</string>",
    "\t\t\t\t<string>com.topografix.gpx</string>",
    "\t\t\t\t<string>com.garmin.tcx</string>",
    "\t\t\t</array>",
    "\t\t</dict>",
    "\t</array>",
    "\t<key>UTImportedTypeDeclarations</key>",
    "\t<array>",
    "\t\t<dict>",
    "\t\t\t<key>UTTypeIdentifier</key>",
    "\t\t\t<string>com.garmin.fit</string>",
    "\t\t\t<key>UTTypeDescription</key>",
    "\t\t\t<string>가민 FIT 기록</string>",
    "\t\t\t<key>UTTypeConformsTo</key>",
    "\t\t\t<array><string>public.data</string></array>",
    "\t\t\t<key>UTTypeTagSpecification</key>",
    "\t\t\t<dict>",
    "\t\t\t\t<key>public.filename-extension</key>",
    "\t\t\t\t<array><string>fit</string></array>",
    "\t\t\t</dict>",
    "\t\t</dict>",
    "\t\t<dict>",
    "\t\t\t<key>UTTypeIdentifier</key>",
    "\t\t\t<string>com.topografix.gpx</string>",
    "\t\t\t<key>UTTypeDescription</key>",
    "\t\t\t<string>GPX 기록</string>",
    "\t\t\t<key>UTTypeConformsTo</key>",
    "\t\t\t<array><string>public.xml</string><string>public.text</string></array>",
    "\t\t\t<key>UTTypeTagSpecification</key>",
    "\t\t\t<dict>",
    "\t\t\t\t<key>public.filename-extension</key>",
    "\t\t\t\t<array><string>gpx</string></array>",
    "\t\t\t</dict>",
    "\t\t</dict>",
    "\t\t<dict>",
    "\t\t\t<key>UTTypeIdentifier</key>",
    "\t\t\t<string>com.garmin.tcx</string>",
    "\t\t\t<key>UTTypeDescription</key>",
    "\t\t\t<string>TCX 기록</string>",
    "\t\t\t<key>UTTypeConformsTo</key>",
    "\t\t\t<array><string>public.xml</string><string>public.text</string></array>",
    "\t\t\t<key>UTTypeTagSpecification</key>",
    "\t\t\t<dict>",
    "\t\t\t\t<key>public.filename-extension</key>",
    "\t\t\t\t<array><string>tcx</string></array>",
    "\t\t\t</dict>",
    "\t\t</dict>",
    "\t</array>",
  ].join("\n");
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, docTypes + "\n</dict>\n</plist>\n");
  added++;
}

// 📂 파일 여는 방식: 다른 앱의 원본을 직접 고치지 않고, ZONE이 받은 복사본을 열어요 (안 적으면 애플이 ITMS-90737 경고 메일을 보내요)
if (!/<key>LSSupportsOpeningDocumentsInPlace<\/key>/.test(xml)) {
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>LSSupportsOpeningDocumentsInPlace</key>\n\t<false/>\n</dict>\n</plist>\n");
  added++;
}

// 🚀 iOS 26/27 필수: UIScene 생명주기 선언 (없으면 최신 iOS에서 실행 즉시 크래시)
// 창·루트 화면은 메인 스토리보드로 UIKit이 자동 생성 (기존 심사통과 빌드와 동일 구성 → 안전).
// 스토리보드 이름은 추측하지 않고 실제 파일을 찾아서 써요.
let mainStoryboard = "Main";
try {
  const appDir = path.join(__dirname, "ios", "App", "App");
  const found = [];
  (function scan(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      const st = fs.statSync(p);
      if (st.isDirectory()) scan(p);
      else if (f.endsWith(".storyboard")) found.push(f.replace(/\.storyboard$/, ""));
    }
  })(appDir);
  const main = found.find((n) => !/launch/i.test(n));
  if (main) mainStoryboard = main;
  console.log(`메인 스토리보드: ${mainStoryboard} (발견: ${found.join(", ") || "없음"})`);
} catch (e) { console.warn("스토리보드 감지 실패, 기본값 Main 사용:", e.message); }
if (!/<key>UIApplicationSceneManifest<\/key>/.test(xml)) {
  const sceneManifest = [
    "\t<key>UIApplicationSceneManifest</key>",
    "\t<dict>",
    "\t\t<key>UIApplicationSupportsMultipleScenes</key>",
    "\t\t<false/>",
    "\t\t<key>UISceneConfigurations</key>",
    "\t\t<dict>",
    "\t\t\t<key>UIWindowSceneSessionRoleApplication</key>",
    "\t\t\t<array>",
    "\t\t\t\t<dict>",
    "\t\t\t\t\t<key>UISceneConfigurationName</key>",
    "\t\t\t\t\t<string>Default Configuration</string>",
    "\t\t\t\t\t<key>UISceneDelegateClassName</key>",
    "\t\t\t\t\t<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>",
    "\t\t\t\t\t<key>UISceneStoryboardFile</key>",
    "\t\t\t\t\t<string>" + mainStoryboard + "</string>",
    "\t\t\t\t</dict>",
    "\t\t\t</array>",
    "\t\t</dict>",
    "\t</dict>",
  ].join("\n");
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, sceneManifest + "\n</dict>\n</plist>\n");
  added++;
}

// 🔗 소셜 로그인 복귀용 커스텀 URL 스킴 (com.zonetraining.app://login-callback)
// 구글·카카오·애플 로그인을 시스템 브라우저로 한 뒤, 이 스킴으로 앱에 돌아와 로그인을 마무리해요.
// (Supabase Auth → URL Configuration → Redirect URLs 에도 com.zonetraining.app://login-callback 를 넣어야 해요)
if (!/<key>CFBundleURLTypes<\/key>/.test(xml)) {
  const urlTypes = [
    "\t<key>CFBundleURLTypes</key>",
    "\t<array>",
    "\t\t<dict>",
    "\t\t\t<key>CFBundleURLName</key>",
    "\t\t\t<string>com.zonetraining.app</string>",
    "\t\t\t<key>CFBundleURLSchemes</key>",
    "\t\t\t<array>",
    "\t\t\t\t<string>com.zonetraining.app</string>",
    "\t\t\t</array>",
    "\t\t</dict>",
    "\t</array>",
  ].join("\n");
  xml = xml.replace(/<\/dict>\s*<\/plist>\s*$/, urlTypes + "\n</dict>\n</plist>\n");
  added++;
  console.log("소셜 로그인 복귀용 URL 스킴(com.zonetraining.app)을 넣었어요.");
}

// 🍎 애플 로그인 권한(entitlement): 이게 있어야 아이폰의 애플 로그인 창이 떠요
// (Apple Developer → Identifiers → com.zonetraining.app 에 'Sign in with Apple'이 켜져 있어야 서명이 돼요)
try {
  const proj = path.join(__dirname, "ios", "App", "App.xcodeproj", "project.pbxproj");
  fs.writeFileSync(path.join(__dirname, "ios", "App", "App", "App.entitlements"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>com.apple.developer.applesignin</key>
\t<array>
\t\t<string>Default</string>
\t</array>
</dict>
</plist>
`);
  const pj = fs.readFileSync(proj, "utf8");
  if (!/CODE_SIGN_ENTITLEMENTS/.test(pj)) {
    const pj2 = pj.replace(/^(\s*)INFOPLIST_FILE = App\/Info\.plist;/gm, "$1CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n$1INFOPLIST_FILE = App/Info.plist;");
    if (pj2 === pj) throw new Error("프로젝트에서 넣을 자리를 못 찾았어요");
    fs.writeFileSync(proj, pj2);
  }
  console.log("애플 로그인 권한을 넣었어요.");
} catch (e) { console.error("애플 로그인 권한을 넣지 못했어요:", e.message); process.exit(1); } // 이게 빠지면 애플 버튼이 안 돼서, 조용히 넘어가지 않고 멈춰요

fs.writeFileSync(plist, xml);
console.log(`아이폰 권한 설명 문구를 넣었어요 (새로 추가 ${added}개, 나머지는 최신 문구로 바꿨어요).`);

// 🔢 빌드 번호(CFBundleVersion) = 날짜시간(예: 202612091640) → TestFlight에 같은 번호가 중복 업로드돼 거절되는 걸 막아요.
// (마케팅 버전 1.0은 그대로 두고, 빌드 번호만 매번 올려요. 안 되면 건너뛰어 빌드가 멈추지 않게 try로 감쌌어요.)
try {
  const pbx = path.join(__dirname, "ios", "App", "App.xcodeproj", "project.pbxproj");
  if (fs.existsSync(pbx)) {
    let p = fs.readFileSync(pbx, "utf8");
    const bn = (process.env.ZONE_BUILD || "").replace(/\D/g, "") || new Date().toISOString().replace(/\D/g, "").slice(0, 12);
    if (/CURRENT_PROJECT_VERSION = [^;]+;/.test(p)) {
      p = p.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${bn};`);
      console.log(`빌드 번호를 ${bn}(으)로 설정했어요.`);
    } else {
      console.log("빌드 번호 항목을 못 찾아 그대로 뒀어요 (빌드엔 지장 없어요).");
    }
    // 📱 앱 최소 iOS 버전 13.0 → 15.0 (최신 Xcode는 13.0 빌드를 지원 안 해요)
    if (/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/.test(p)) {
      p = p.replace(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g, "IPHONEOS_DEPLOYMENT_TARGET = 15.0;");
      console.log("앱 최소 iOS 버전을 15.0으로 설정했어요.");
    }
    fs.writeFileSync(pbx, p);
  }
} catch (e) { console.warn("빌드 번호/최소버전 설정은 건너뛰었어요:", e.message); }

// 📱 Pods(플러그인) 전부의 최소 iOS 버전도 15.0으로 — 안 올리면 최신 Xcode가 전부 거부해요
try {
  const podfile = path.join(__dirname, "ios", "App", "Podfile");
  if (fs.existsSync(podfile)) {
    let pf = fs.readFileSync(podfile, "utf8");
    if (/platform :ios,\s*'[^']*'/.test(pf)) pf = pf.replace(/platform :ios,\s*'[^']*'/, "platform :ios, '15.0'");
    else pf = "platform :ios, '15.0'\n" + pf;
    const force = [
      "  installer.pods_project.targets.each do |t|",
      "    t.build_configurations.each do |c|",
      "      c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'",
      "    end",
      "  end",
    ].join("\n");
    if (!pf.includes("IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'")) {
      if (/assertDeploymentTarget\(installer\)/.test(pf)) {
        // Capacitor 기본 로직 바로 뒤에 15.0 강제를 넣어요 (최종 우선권)
        pf = pf.replace(/(assertDeploymentTarget\(installer\)[^\n]*\n)/, "$1" + force + "\n");
      } else if (/post_install do \|installer\|/.test(pf)) {
        pf = pf.replace(/(post_install do \|installer\|[^\n]*\n)/, "$1" + force + "\n");
      } else {
        pf += `\npost_install do |installer|\n${force}\nend\n`;
      }
    }
    fs.writeFileSync(podfile, pf);
    console.log("Pods 최소 iOS 버전을 15.0으로 설정했어요.");
  } else {
    console.log("Podfile을 못 찾아 건너뛰었어요.");
  }
} catch (e) { console.warn("Pods 최소버전 설정은 건너뛰었어요:", e.message); }

// 🚀 iOS 26/27 필수: SceneDelegate를 AppDelegate.swift에 추가 (별도 파일 등록 없이 바로 컴파일됨)
// - 창을 코드로 만들고 CAPBridgeViewController를 띄워요 (기존 동작 유지)
// - 공유로 들어온 파일/링크(③)를 Capacitor로 전달해요 (appUrlOpen 이 계속 작동)
try {
  const appDelegate = path.join(__dirname, "ios", "App", "App", "AppDelegate.swift");
  if (fs.existsSync(appDelegate)) {
    let ad = fs.readFileSync(appDelegate, "utf8");
    if (!/class SceneDelegate/.test(ad)) {
      if (!/import Capacitor/.test(ad)) ad = ad.replace(/import UIKit/, "import UIKit\nimport Capacitor");
      const scene = [
        "",
        "// 🚀 iOS 26/27 필수: UIScene 생명주기 채택 (없으면 실행 즉시 크래시)",
        "// 창과 루트 화면(CAPBridgeViewController)은 Info.plist의 UISceneStoryboardFile(Main)로",
        "// UIKit이 자동 생성해요 — 기존(심사 통과) 빌드와 동일한 화면 구성이라 안전해요.",
        "class SceneDelegate: UIResponder, UIWindowSceneDelegate {",
        "  var window: UIWindow?",
        "  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {",
        "    // UIKit이 만든 창을 AppDelegate와 공유 (일부 플러그인이 delegate.window를 참조)",
        "    (UIApplication.shared.delegate as? AppDelegate)?.window = window",
        "    // 웹 화면이 그려지기 전에도 하얗게 비치지 않게 창 바탕을 ZONE 배경색으로",
        "    window?.backgroundColor = UIColor(red: 42.0 / 255.0, green: 47.0 / 255.0, blue: 58.0 / 255.0, alpha: 1)",
        "    // 공유로 들어온 파일/링크를 Capacitor로 전달 (③ 기록 가져오기)",
        "    if let url = connectionOptions.urlContexts.first?.url {",
        "      _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])",
        "    }",
        "    if let activity = connectionOptions.userActivities.first {",
        "      _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })",
        "    }",
        "  }",
        "  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {",
        "    guard let url = URLContexts.first?.url else { return }",
        "    _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])",
        "  }",
        "  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {",
        "    _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })",
        "  }",
        "}",
        "",
      ].join("\n");
      ad = ad.replace(/\s*$/, "\n") + scene;
      fs.writeFileSync(appDelegate, ad);
      console.log("UIScene 생명주기(SceneDelegate)를 AppDelegate.swift에 추가했어요.");
    } else {
      console.log("SceneDelegate가 이미 있어 그대로 뒀어요.");
    }
  } else {
    console.log("AppDelegate.swift를 못 찾아 건너뛰었어요.");
  }
} catch (e) { console.warn("SceneDelegate 추가는 건너뛰었어요:", e.message); }

// 🪟 카카오·구글 로그인 창이 안 보이던 것 고치기 (@capacitor/browser 6)
// 부품이 창을 띄울 때 어느 화면에도 붙지 않은 임시 창(presentVC)을 써서, 위의 UIScene 방식 앱에서는 떠도 보이지 않아요.
// 만든 곳도 다음 판에서 똑같이 고쳤어요(capacitor-plugins #2477 "stop using deprecated dismissVC/presentVC") → 6판에는 안 들어와서 여기서 같은 내용으로 바꿔요.
// 화면(auth.js winOk)은 이름표 ZoneShell/2(capacitor.config.json의 ios.appendUserAgent)를 보고 이 창을 써요. 둘은 항상 같이 있어야 해요.
{
  const f = path.join(__dirname, "node_modules", "@capacitor", "browser", "ios", "Sources", "BrowserPlugin", "BrowserPlugin.swift");
  let sw = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  sw = sw.replace(/bridge\?\.presentVC\(/g, "bridge?.viewController?.present(").replace(/bridge\?\.dismissVC\(/g, "bridge?.viewController?.dismiss(");
  if ((sw.match(/bridge\?\.viewController\?\.present\(/g) || []).length !== 1 || (sw.match(/bridge\?\.viewController\?\.dismiss\(/g) || []).length !== 2 || /presentVC|dismissVC/.test(sw)) {
    console.error("로그인 창 부품을 고치지 못했어요 (@capacitor/browser 모양이 달라졌어요):", f);
    process.exit(1); // 조용히 넘어가면 카카오·구글 로그인이 안 되는 앱이 만들어져요
  }
  fs.writeFileSync(f, sw);
  if (!/ZoneShell\/2/.test(fs.readFileSync(path.join(__dirname, "capacitor.config.json"), "utf8"))) { console.error("capacitor.config.json에 이름표 ZoneShell/2가 없어요"); process.exit(1); }
  console.log("카카오·구글 로그인 창이 앱 화면 위에 보이게 고쳤어요.");
}

// 🎨 진짜 ZONE 앱 아이콘 넣기 (매 빌드마다 새로 생성되는 iOS 프로젝트는 기본 placeholder라서)
// 저장소 루트의 app-icon-1024.png(1024x1024, 투명 없음)를 단일 아이콘으로 넣어요 (Xcode가 각 크기 자동 생성).
try {
  const iconSrc = path.join(__dirname, "..", "app-icon-1024.png");
  const xcassets = path.join(__dirname, "ios", "App", "App", "Assets.xcassets");
  const iconSet = path.join(xcassets, "AppIcon.appiconset");
  if (fs.existsSync(iconSrc) && fs.existsSync(xcassets)) {
    if (fs.existsSync(iconSet)) fs.rmSync(iconSet, { recursive: true, force: true });
    fs.mkdirSync(iconSet, { recursive: true });
    fs.copyFileSync(iconSrc, path.join(iconSet, "AppIcon-512@2x.png"));
    const contents = {
      images: [{ filename: "AppIcon-512@2x.png", idiom: "universal", platform: "ios", size: "1024x1024" }],
      info: { author: "xcode", version: 1 },
    };
    fs.writeFileSync(path.join(iconSet, "Contents.json"), JSON.stringify(contents, null, 2));
    console.log("ZONE 앱 아이콘을 넣었어요 (app-icon-1024.png).");
  } else {
    console.log("아이콘 원본이나 Assets.xcassets를 못 찾아 아이콘은 건너뛰었어요.");
  }
} catch (e) { console.warn("앱 아이콘 설정은 건너뛰었어요:", e.message); }

// 🏃 앱 시작 그림: 기본 그림(흰 바탕) 대신 달리는 사람 + ZONE (index.html #boot의 첫 장면과 같은 그림 → 화면이 뜨면 그대로 달리기 시작)
try {
  const app = path.join(__dirname, "ios", "App", "App");
  const splash = path.join(__dirname, "splash.png");
  const set = path.join(app, "Assets.xcassets", "Splash.imageset");
  if (fs.existsSync(splash) && fs.existsSync(set)) {
    const pngs = fs.readdirSync(set).filter((f) => f.endsWith(".png"));
    pngs.forEach((f) => fs.copyFileSync(splash, path.join(set, f)));
    console.log(`앱 시작 그림을 바꿨어요 (${pngs.length}개).`);
  } else {
    console.log("splash.png나 Splash.imageset을 못 찾아 시작 그림은 건너뛰었어요.");
  }
  // 🌑 켤 때 하얗게 번쩍이던 것: 시작 화면의 바탕이 흰색(systemBackgroundColor)이라 그림이 뜨기 전에 흰 화면이 보였어요 → ZONE 배경색으로
  //    파일 이름도 바꿔요: 아이폰은 예전 시작 화면을 이름으로 기억해 둬서, 같은 이름이면 업데이트해도 옛날 흰 화면이 남을 수 있어요
  const base = path.join(app, "Base.lproj"), oldSb = path.join(base, "LaunchScreen.storyboard"), newSb = path.join(base, "ZoneLaunch.storyboard");
  const proj = path.join(__dirname, "ios", "App", "App.xcodeproj", "project.pbxproj");
  if (fs.existsSync(oldSb)) {
    let sb = fs.readFileSync(oldSb, "utf8");
    sb = sb.replace(/<color key="backgroundColor" systemColor="systemBackgroundColor"[^>]*\/>/g, '<color key="backgroundColor" red="0.16470588235294117" green="0.18431372549019609" blue="0.22745098039215686" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>')
      .replace(/\s*<systemColor name="systemBackgroundColor">[\s\S]*?<\/systemColor>/, "");
    if (/systemBackgroundColor/.test(sb) || !/red="0\.1647/.test(sb)) console.warn("⚠️ 시작 화면 바탕색을 다 바꾸지 못했어요.");
    const pj = fs.readFileSync(proj, "utf8"), info = fs.readFileSync(plist, "utf8");
    const pj2 = pj.replace(/LaunchScreen\.storyboard/g, "ZoneLaunch.storyboard"), info2 = info.replace(/(<key>UILaunchStoryboardName<\/key>\s*<string>)LaunchScreen(<\/string>)/, "$1ZoneLaunch$2");
    if (pj2 !== pj && info2 !== info) { // 두 곳을 다 바꿀 수 있을 때만 이름을 바꿔요 (하나만 바뀌면 빌드가 멈춰요)
      fs.writeFileSync(newSb, sb); fs.unlinkSync(oldSb); fs.writeFileSync(proj, pj2); fs.writeFileSync(plist, info2);
      console.log("시작 화면 바탕을 어둡게 하고 이름을 ZoneLaunch로 바꿨어요.");
    } else {
      fs.writeFileSync(oldSb, sb);
      console.log("시작 화면 바탕을 어둡게 했어요 (이름은 그대로).");
    }
  }
} catch (e) { console.warn("시작 그림 설정은 건너뛰었어요:", e.message); }
