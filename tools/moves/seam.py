# 영상 확인: 끝→처음 이음매가 보통 프레임 차이보다 튀는지, 재생 규격, 목록 그림 모음
import sys,subprocess,glob,os,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
D=sys.argv[1] if len(sys.argv)>1 else 'outm'
def one(p):
    r=subprocess.run(['ffmpeg','-v','error','-threads','1','-i',p,'-vf','scale=168:112,format=gray','-f','rawvideo','-'],capture_output=True).stdout; a=np.frombuffer(r,np.uint8).reshape(-1,112,168).astype(float); d=np.abs(np.roll(a,-1,0)-a).mean((1,2)); i=subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=profile,level,pix_fmt,r_frame_rate,width,height','-of','csv=p=0',p],capture_output=True,text=True).stdout.strip()
    return f"{os.path.basename(p):16s} {len(a):4d}장 이음매 {d[-1]:.2f} 최대 {d[:-1].max():.2f}@{d[:-1].argmax()/len(a):.2f} 중간값 {np.median(d):.2f} {'⚠' if d[-1]>d[:-1].max()*1.05 else ''} {i}"
with ThreadPoolExecutor(3) as e: print('\n'.join(e.map(one,sorted(glob.glob(D+'/*.mp4')))))
t=sorted(glob.glob(D+'/*-t.webp')); S=Image.new('RGB',(12*172,((len(t)+11)//12)*172),(54,61,75))
for i,p in enumerate(t): S.paste(Image.open(p),(i%12*172+2,i//12*172+2))
S.save('o/thumbs.png')
