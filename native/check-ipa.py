# 새로 만든 아이폰 앱(.ipa)을 애플에 보내기 전에 살펴봐요: 쓰지 않는 '건강(HealthKit)' 흔적이 남아 있으면 여기서 멈춰요.
# 쓰는 법: python3 check-ipa.py 앱.ipa   (codemagic.yaml 이 빌드 뒤에 자동으로 불러요)
import plistlib, re, sys, zipfile

bad = []
z = zipfile.ZipFile(sys.argv[1])
info = plistlib.loads(z.read(next(n for n in z.namelist() if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", n))))
print("버전", info.get("CFBundleShortVersionString"), "빌드", info.get("CFBundleVersion"))
print("권한 문구:", ", ".join(sorted(k for k in info if k.endswith("UsageDescription"))))
for n in z.namelist():
    if n.endswith("/"):
        continue
    d = z.read(n)
    if n.endswith("Info.plist"):
        bad += [f"{n}: {k}" for k in plistlib.loads(d) if k.startswith("NSHealth") or k.startswith("NSBluetooth")]
    elif d[:4] in (b"\xcf\xfa\xed\xfe", b"\xca\xfe\xba\xbe"):  # 실행 파일 · 부품
        bad += [f"{n}: {w}" for w in ("HealthKit.framework", "CareKit.framework", "com.apple.developer.healthkit") if w.encode() in d]
    elif n.endswith(("embedded.mobileprovision",)):
        if b"com.apple.developer.healthkit" in d:
            print("알림: 애플 개발자 사이트의 App ID에 HealthKit이 켜져 있어요 (앱에는 안 들어가서 괜찮아요)")
    elif n.endswith((".js", ".html")) and b"healthkit" in d.lower():
        bad.append(f"{n}: HealthKit 글자")
if bad:
    print("❌ 멈춰요. 지워야 할 것:\n  " + "\n  ".join(bad))
    sys.exit(1)
print("✅ 건강(HealthKit) 흔적 없음")
