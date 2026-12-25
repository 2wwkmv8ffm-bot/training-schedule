"""본 렌더: final.py i n  — 할 일을 n개로 나눈 것 중 i번째. 이미 만든 장면은 건너뜀"""
import sys,os,json,time,run as RN
from run import *
W,H,SP=672,448,6
FPS=dict(moves_str=24,moves_cir=24,moves_swim=36,moves_run=40,moves_bike=30,moves_roll=24,moves_warm=24)
NODEDUP=lambda mv: mv['props'] in ('dashes','dashx','bike','bikeA','bikeR','water')
SAME=dict(ladder='spinup')
FAST=('jumpsquat','pogo','plyopush','wjack','wsci','wsljump'); RUN40=('wmarch','wjog','wfast','whop','wstep','wsqreach','whug','wlungereach','wsweep')   # 빠른 동작은 촘촘히
def nfr(k):
    mv=MV[k]
    if k=='spinup': return 72
    return round(mv['dur']*(48 if k in FAST else 40 if k in RUN40 else FPS[mv['f'].__module__])) # 빠른 동작은 촘촘히
def P_dbw(P): return float(P.get('dbw',0))
if __name__=='__main__':
    i,n=int(sys.argv[1]),int(sys.argv[2]); only=sys.argv[3].split(',') if len(sys.argv)>3 else None
    keys=[k for k in MV if k not in SAME and (not only or k in only)]; ORD='squat askip onearm lowcad birddog deadbug lunge plank bridge'.split(); keys.sort(key=lambda k:ORD.index(k) if k in ORD else 99)
    s=S.reset(); m=S.person('male'); rg=Rig(m)
    for k in keys:
        d=f'fr/{k}'; os.makedirs(d,exist_ok=True); mv=MV[k]; N=nfr(k); pr=None; reps=[]; mp=[]
        # 같은 자세 찾기
        mv['N']=N; TR.clear(); TR[k,N]=track(k,N,N/mv['dur'],rg); Os=TR[k,N][1]
        for j in range(N):
            if NODEDUP(mv): mp.append(j); continue
            O=Os[j]; h=np.array([rg.h(b) for b in O]); M=np.array([O[b] for b in O]); v=np.concatenate([np.einsum('nij,nj->ni',M[:,:3,:3],h+o)+M[:,:3,3] for o in ([0,0,0],[.08,.08,.08])]); q=round(P_dbw(TR[k,N][0][j]),3)
            hit=next((a for a,w,z in reps if z==q and np.abs(w-v).max()<.0012),None)
            if hit is None: reps.append((j,v,q)); mp.append(j)
            else: mp.append(hit)
        json.dump(mp,open(d+f'/map.json.{i}','w')); os.replace(d+f'/map.json.{i}',d+'/map.json')
        todo=[j for j in sorted(set(mp))][i::n]; todo=[j for j in todo if os.environ.get('AGAIN') or not os.path.exists(f'{d}/{j:04d}.png')]   # AGAIN=1 이면 처음부터 다시
        T=time.time()
        for j in todo:
            if pr is None: pr=setup(mv,m,rg,W,H); json.dump(mv['border'],open(d+f'/border.json.{i}','w')); os.replace(d+f'/border.json.{i}',d+'/border.json')
            pose(mv,m,rg,j/N,pr); S.render(f'{d}/_{i}.png',W,H,SP); os.replace(f'{d}/_{i}.png',f'{d}/{j:04d}.png')
        print(k,'전체',N,'그릴 것',len(set(mp)),'이번',len(todo),round(time.time()-T,1),flush=True)
