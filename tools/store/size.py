from PIL import Image, ImageDraw
import os, sys
V = sys.argv[1] if len(sys.argv) > 1 else '1'; out = sys.argv[2] if len(sys.argv) > 2 else 'v2/ZONE_앱스토어_시안1'
# 필수는 '중형 아이폰'과 아이패드. 큰 아이폰 두 칸은 '미디어 관리'에서 따로 (안 넣으면 예전 사진이 남아요)
SZ = {'1_아이폰_중형': ('ip', 1206, 2622), '2_아이패드': ('pad', 2064, 2752), '3_아이폰_대형': ('ip', 1320, 2868), '4_아이폰_FaceID_대형': ('ip', 1284, 2778)}
for nm, (d, w, h) in SZ.items():
    os.makedirs(f'{out}/{nm}', exist_ok=True)
    for n in range(1, 9):
        i = Image.open(f'v2/app{V}-{d}/{n}.png').convert('RGB'); k = max(w / i.width, h / i.height)
        if k != 1: i = i.resize((max(w, round(i.width * k)), max(h, round(i.height * k))), Image.LANCZOS); x = (i.width - w) // 2; i = i.crop((x, 0, x + w, h))
        assert i.size == (w, h) and i.mode == 'RGB'; i.save(f'{out}/{nm}/사진{n}.png', optimize=False)
for d, a, b in (('ip', 1320, 2868), ('pad', 2064, 2752)):
    h = 990; w = int(a * h / b); m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), 40, fill=255); s = Image.new('RGB', (w * 4 + 100, h * 2 + 60), '#000')
    for n in range(8): s.paste(Image.open(f'v2/app{V}-{d}/{n+1}.png').convert('RGB').resize((w, h), Image.LANCZOS), (20 + n % 4 * (w + 20), 20 + n // 4 * (h + 20)), m)
    s.save(f'v2/sheet-{d}.png')
