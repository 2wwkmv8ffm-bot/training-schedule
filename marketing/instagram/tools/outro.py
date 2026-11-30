import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
I=sys.argv[1]; O=sys.argv[2]
BLK="/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"; BLD="/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
f=lambda p,s: ImageFont.truetype(p,s,index=1)
BG=(13,22,38); BLUE=(29,111,245)
def rounded(im,r):
    m=Image.new("L",im.size,0); ImageDraw.Draw(m).rounded_rectangle([0,0,*im.size],r,fill=255); im.putalpha(m); return im
frames=[("12.png",["목표 대회만 정하면","이번 주 훈련이 자동으로"],None),
        ("13.png",["수영·자전거·달리기","한 달 계획이 한눈에"],None),
        ("15.png",["오늘 할 훈련까지","세트별로 정리"],(0,0,666,600))]
for k,(fn,lines,crop) in enumerate(frames):
    c=Image.new("RGB",(1080,1920),BG); d=ImageDraw.Draw(c)
    logo=Image.open(f"{I}/11.png").convert("RGB").crop((40,170,472,340)).resize((360,142))
    c.paste(rounded(logo.convert("RGBA"),28),(360,230),rounded(logo.convert("RGBA"),28))
    y=430
    for ln in lines:
        w=d.textlength(ln,font=f(BLK,78)); d.text(((1080-w)/2-30,y),ln,font=f(BLK,78),fill="white"); y+=104
    sc=Image.open(f"{I}/{fn}").convert("RGB")
    if crop: sc=sc.crop(crop)
    W=860; sc=sc.resize((W,int(sc.height*W/sc.width)))
    maxh=1380-680
    if sc.height>maxh: sc=sc.crop((0,0,W,maxh))
    sh=Image.new("RGBA",(W+60,sc.height+60),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([30,30,W+30,sc.height+30],36,fill=(0,0,0,160))
    sh=sh.filter(ImageFilter.GaussianBlur(18)); x=(1080-W)//2-30
    c.paste(sh,(x-30,680-20),sh); r=rounded(sc.convert("RGBA"),36); c.paste(r,(x,680),r)
    t="ZONE 앱 · 무료 · 프로필 링크"; w=d.textlength(t,font=f(BLK,60))
    d.rounded_rectangle([(1080-w)/2-30-40,1440,(1080+w)/2-30+40,1540],50,fill=BLUE)
    d.text(((1080-w)/2-30,1452),t,font=f(BLK,60),fill="white")
    c.save(f"{O}/o{k}.png")
print("ok")
