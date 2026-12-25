"""장면(PNG) → 영상(mp4)·첫 장면(webp)·목록 그림(webp).  enc.py 출력폴더 키..."""
import sys,os,json,subprocess,shutil,tempfile,math,numpy as np
from PIL import Image
BG=np.array([30,34,43],float); W,H=672,448
FPS=dict(run=40,bike=30)
START=dict(squat=.44,lunge=.48,calf=.38,sbridge=.5,bridge=.5,stepup=.46,plank=.5,sideplank=.5,deadbug=.26,birddog=.26,jumpsquat=.38,sideup=.5,sldl=.29,backlunge=.25,bulgarian=.27,pullup=.30,plyopush=.24,pogo=.74,askip=0,bskip=.05,highknee=0,buttkick=0,carioca=.5,bounding=.05,oneleg=.2,spinup=.2,lowcad=.25,scrape=.85,ladder=.2,fingertip=.42,fist=.4,catchup=.25,onearm=.25,sixkick=.45,tenkick=.45,frcalf=0,frham=.5,frglute=0,frquad=.5,frlat=.5,fradd=0,frshin=0,frback=0,frext=.5,frtfl=0,dance=.2,aero=.2,wmarch=.25,wjack=.5,welbow=.3,wcircle=.38,wankle=0,whug=0,wside=.25,wfree=.27,winch=.5,wsljump=.6,wstep=.25,wsqreach=.5,wneck=.25,whip=.25,wknee=.25,wcat=.5,wthread=.5,wlungereach=.25,wsweep=.27,wfast=0,wjog=0,wsci=0,whurdle=.25,wtorso=.25,wlegf=.5,wlegs=.0,wkneehug=.25,wlungetwist=.25,whop=.25)
RUN='askip bskip highknee buttkick carioca bounding wmarch wjog wfast whop wstep wsqreach whug wlungereach wsweep'.split(); BIKE='oneleg spinup lowcad scrape ladder dance aero'.split()
REV=dict(askip=3,bskip=3,highknee=4,buttkick=4,carioca=2,bounding=2,oneleg=3,lowcad=2,scrape=2,onearm=2,dance=2,aero=3,wmarch=3,wjog=5,wfast=6,whop=6,wjack=3,wsci=3)
def feather(b):
    m=np.ones((H,W)); x0,y0,x1,y1=b[0]*W,(1-b[3])*H,b[2]*W,(1-b[1])*H; X=np.arange(W)+.5; Y=np.arange(H)+.5; f=lambda d: np.clip(d/38,0,1)**2*(3-2*np.clip(d/38,0,1))
    if x0>1: m*=f(X-x0)[None]
    if x1<W-1: m*=f(x1-X)[None]
    if y0>1: m*=f(Y-y0)[:,None]
    if y1<H-1: m*=f(y1-Y)[:,None]
    return m[...,None]
def comp(p,m,dy=0):
    a=np.asarray(Image.open(p).convert('RGBA'),float)*np.concatenate([np.ones((H,W,3)),m],-1); a=np.roll(a,dy,0); a[:max(dy,0)]=0; m=1; al=a[...,3:]/255*m; return Image.fromarray(np.clip(a[...,:3]*al+BG*(1-al)+.5,0,255).astype(np.uint8)),al[...,0],a
def phases(k,N):
    if k=='spinup': T,n,f=5.2,6,lambda u: 1-math.cos(2*math.pi*u)      # 점점 빠르게 → 다시 천천히
    else: T,n,f=6.4,6,lambda u: sum(1/(1+math.exp(-(u-c)*60)) for c in (.2,.4))-sum(1/(1+math.exp(-(u-c)*60)) for c in (.6,.8)) # 계단처럼
    M=round(T*30); w=np.array([(1+.55*f(j/M)) if k=='spinup' else (1+.42*f(j/M)) for j in range(M)]); p=np.cumsum(w)-w; p=p/w.sum()*n; return [int(round(x*N))%N for x in p]
def build(k,out):
    src='spinup' if k=='ladder' else k; d=f'fr/{src}'; mp=json.load(open(d+'/map.json')); N=len(mp); m=feather(json.load(open(d+'/border.json'))); s=round(START[k]*N)
    if k in('spinup','ladder'): seq=[(x+s)%N for x in phases(k,N)]
    else: seq=[(j+s)%N for j in range(N)]*REV.get(k,1)
    t=tempfile.mkdtemp(dir='.'); done={}; dy=34 if k in('fingertip','fist','catchup','onearm','sixkick','tenkick') else 0
    for q in sorted({mp[x] for x in seq}):
        im,al,a=comp(f'{d}/{q:04d}.png',m,dy); done[q]=f'{t}/c{q}.png'; im.save(done[q],compress_level=1)
    FAST=k in('jumpsquat','pogo','plyopush','wjack','wsci','wsljump'); SW=k in('fingertip','fist','catchup','onearm','sixkick','tenkick'); interp=not SW and k not in RUN and k not in BIKE and not FAST; pre=3 if interp else 0; L=len(seq); full=[seq[(i-pre)%L] for i in range(L+2*pre)]
    for i,x in enumerate(full): os.link(done[mp[x]],f'{t}/{i:04d}.png')
    fps=40 if k in RUN else 30 if k in BIKE else 48 if FAST else 36 if SW else 24; vf='format=yuv420p'
    if interp: vf=f'minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,trim=start={pre/24}:end={(pre+L)/24},setpts=PTS-STARTPTS,format=yuv420p'
    os.makedirs(out,exist_ok=True)
    subprocess.run(['ffmpeg','-y','-v','error','-threads','1','-framerate',str(fps),'-i',f'{t}/%04d.png','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'+vf,'-an','-c:v','libx264','-profile:v','high','-level','3.1','-preset','veryslow','-tune','animation','-crf','25','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',f'{out}/{k}.mp4'],check=True)
    q=mp[seq[0]]; im=Image.open(done[q]); im.save(f'{out}/{k}.webp',quality=82,method=6)
    # 목록 그림: 몸 둘레에 맞춰 정사각형으로
    im2,al,a=comp(f'{d}/{q:04d}.png',m,dy); lum=a[...,:3].max(-1); body=(a[...,3]>200)&(lum>60); from scipy import ndimage as nd; lb,nn=nd.label(nd.binary_dilation(body,iterations=2)); body&=lb==1+int(np.argmax(nd.sum(body,lb,range(1,nn+1))))
    if os.path.exists(d+'/bbox.json'): pass
    ys,xs=np.where(body); x0,x1,y0,y1=np.percentile(xs,.3),np.percentile(xs,99.7),np.percentile(ys,.3),np.percentile(ys,99.7); c=((x0+x1)/2,(y0+y1)/2); r=max(x1-x0,y1-y0)/2*1.12
    cv=Image.new('RGB',(W*2,H*3),tuple(int(v) for v in BG)); cv.paste(im,(W//2,H)); c=(c[0]+W//2,c[1]+H); cv.crop((int(c[0]-r),int(c[1]-r),int(c[0]+r),int(c[1]+r))).resize((168,168),Image.LANCZOS).save(f'{out}/{k}-t.webp',quality=82,method=6)
    shutil.rmtree(t); print(k,'장면',len(done),'길이',round(L/fps,1),'초',os.path.getsize(f'{out}/{k}.mp4')//1024,'KB',os.path.getsize(f'{out}/{k}.webp')//1024,os.path.getsize(f'{out}/{k}-t.webp')//1024,flush=True)
if __name__=='__main__':
    for k in sys.argv[2:]: build(k,sys.argv[1])
