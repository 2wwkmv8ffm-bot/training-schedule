"""ZONE 인스타 릴스 빌더. 사용: CLIPS=<원본영상폴더> python3 build_reels.py [릴스이름 ...]
파일 이름은 업로드 때 붙은 이름 기준이라, 새 세션에서는 영상을 다시 올리고 run(...) 목록의 파일명을 바꿔야 한다."""
import subprocess, sys, os
from PIL import ImageFont
U=os.environ.get("CLIPS", os.path.expanduser("~/.claude/uploads/"))+"/"  # 원본 영상 폴더
S=os.path.dirname(os.path.abspath(__file__)); OUT=os.environ.get("OUT", S+"/out"); os.makedirs(OUT+"/txt",exist_ok=True)
JUA=S+"/fonts/Jua-Regular.ttf"
BLK="/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
def fit(s, size, maxw=900):
    while ImageFont.truetype(BLK,size,index=1).getlength(s)>maxw and size>40: size-=2
    return size
def tf(name,s):
    p=f"{OUT}/txt/{name}.txt"; open(p,"w").write(s); return p.replace(":","\\:")
def src(i,f,mode):
    if mode.startswith("vf:"): return f"[{i}:v]"+mode[3:]+",fps=30,setsar=1,setpts=PTS-STARTPTS"
    if mode=="v": return f"[{i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,setpts=PTS-STARTPTS"
    if mode=="h": return f"[{i}:v]crop=ih*9/16:ih,scale=1080:1920,fps=30,setsar=1,setpts=PTS-STARTPTS"
    if mode=="band": return f"[{i}:v]scale=1080:640:force_original_aspect_ratio=increase,crop=1080:640,fps=30,setsar=1,setpts=PTS-STARTPTS"
def build(name, clips, title, lines, split=False, outro=True, labels=()):
    ins=[]; fl=[]
    for i,(f,ss,d,mode) in enumerate(clips):
        ins += ["-ss",str(ss),"-t",str(d),"-i",U+f]; fl.append(src(i,f,mode)+f"[c{i}]")
    n=len(clips)
    if split:
        total=split; parts=[]
        for b,idx in enumerate(SPLIT_MAP[name]):
            if len(idx)>1: fl.append("".join(f"[c{j}]" for j in idx)+f"concat=n={len(idx)}:v=1:a=0[b{b}]")
            else: fl.append(f"[c{idx[0]}]null[b{b}]")
        fl.append("[b0][b1][b2]vstack=3[base]")
    else:
        total=sum(c[2] for c in clips); fl.append("".join(f"[c{i}]" for i in range(n))+f"concat=n={n}:v=1:a=0[base]")
    d=[]
    for k,l in enumerate(title):
        fs=fit(l,84); d.append(f"drawtext=fontfile={BLK}:textfile={tf(f'{name}_t{k}',l)}:fontsize={fs}:fontcolor=white:box=1:boxcolor=black@0.9:boxborderw=24:x=(w-tw)/2-30:y={(250 if name.startswith('4_') else 290)+k*130}")
    if lines:
        seg=(total-0.6)/len(lines); t=0.6
        for k,l in enumerate(lines):
            a,b=t,t+seg; t=b; fs=fit(l,80)
            col="0xffe14d" if k==len(lines)-1 else "white"
            d.append(f"drawtext=fontfile={BLK}:textfile={tf(f'{name}_l{k}',l)}:fontsize={fs}:fontcolor={col}:borderw=8:bordercolor=black:x=(w-tw)/2-30:y=1200:enable='between(t,{a:.2f},{b:.2f})'")
    for k,(l,y) in enumerate(labels):
        fs=40; d.append(f"drawtext=fontfile={JUA}:textfile={tf(f'{name}_lb{k}',l)}:fontsize={fs}:fontcolor=white:borderw=3:bordercolor=black@0.75:shadowcolor=black@0.35:shadowx=2:shadowy=2:bordercolor=black:x=(w-tw)/2-30:y={y}")
    if not outro:
        fl.append("[base]"+",".join(d)+",format=yuv420p[v]")
        subprocess.run(["ffmpeg","-y","-loglevel","error",*ins,"-filter_complex",";".join(fl),"-map","[v]","-an","-c:v","libx264","-crf","19","-r","30","-movflags","+faststart",f"{OUT}/{name}.mp4"],check=True)
        print("ok",name,total); return
    fl.append("[base]"+",".join(d)+",format=yuv420p[body]")
    O=S+"/outro/"; k0=n
    for k in range(3): ins += ["-loop","1","-t","1.8","-i",O+f"o{k}.png"]; fl.append(f"[{k0+k}]fps=30,setsar=1,format=yuv420p[o{k}]")
    fl.append("[body][o0][o1][o2]concat=n=4:v=1:a=0[v]")
    subprocess.run(["ffmpeg","-y","-loglevel","error",*ins,"-filter_complex",";".join(fl),"-map","[v]","-an","-c:v","libx264","-crf","19","-r","30","-movflags","+faststart",f"{OUT}/{name}.mp4"],check=True)
    print("ok",name,round(total+5.4,1))
ONLY=sys.argv[1:]
SPLIT_MAP={"4_국가대표_훈련량":[[0],[1],[2]]}
def run(n,*a,**k):
    if not ONLY or n in ONLY: build(n,*a,**k)
run("1_수영_오늘뭐할지",[("tczi.mp4",0,14,"h"),("6ceca96d-AJOD8086.MP4",8,10,"h")],
  ["1년째 1km 자유형만?","평생 그 속도입니다"],
  ["오늘 뭐 할지 매번 고민","그건 훈련이 아니라 습관","워밍업·드릴·메인·쿨다운","오늘 세트를 정해주는 앱","ZONE이 대신 짜드립니다"])
run("2_달리기_기록그대로",[("e19d0a68-BHGH5032.MOV",0,11,"v"),("737434fb-IMG_9304.MOV",6.5,7,"h"),("ccc82437-WKXU0916.MP4",22,6,"h")],
  ["매일 뛰는데 안 빨라진다면","계획이 틀린 겁니다"],
  ["매일 같은 속도로 뛰면","몸은 적응만 합니다","쉬운 날 80 : 힘든 날 20","8주 계획 자동 완성","ZONE이 대신 짜드립니다"])
run("3_자전거_100km",[("n2.MOV",0,3.3,"v"),("n3.MOV",0,7,"h"),("1c2a6436-NFEQ4316.MP4",0,6,"h"),("943be64f-YBWR2301.MP4",36,7,"h")],
  ["100km 타고도 안 빨라지면","그냥 오래 탄 겁니다"],
  ["얼마나가 아니라 어떻게","지구력·템포·회복","요일마다 강도를 나눠야","실내·야외 내 환경에 맞춰","ZONE이 대신 짜드립니다"])
run("5_앱소개",[("e19d0a68-BHGH5032.MOV",0,3,"v"),("3847729e-AMAW7589.MP4",5,2.5,"v"),("1c2a6436-NFEQ4316.MP4",6,2.5,"h")],
  ["전 국가대표가 만든","운동 스케줄 앱,","이제 무료로"],[])
run("4_국가대표_훈련량",
  [("n12.mov",2,10.4,"vf:crop=700:415:195:325,scale=1080:640"),
   ("1c2a6436-NFEQ4316.MP4",0,10.4,"vf:crop=1350:800:285:80,scale=1080:640"),
   ("n13.MOV",0,10.4,"vf:crop=760:450:196:58,scale=1080:640")],
  [],[],split=10.4,outro=False,
  labels=[("SWIM 12,000m (2h30)",580),("BIKE 250km (6h05)",1220),("RUN 36km (2h40)",1300)])
run("6_보강운동_결국다칩니다",
  [("n4.MOV",2,10,"v"),("n5.MOV",0,7,"v"),("n6.MOV",0,7,"v")],
  ["달리기만 하는 사람,","결국 다칩니다"],
  ["엉덩이·코어가 약하면","무릎이 대신 버팁니다","보강운동은 선택이 아니라 필수","언제 뭘 할지 스케줄에 자동으로","ZONE이 대신 짜드립니다"])
