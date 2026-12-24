import sys; import numpy as np; from run import *
import body
m=dict(zip('x',[0])); s=S.reset(); m=S.person('male'); rg=Rig(m)
for k in list(MV)[int(sys.argv[1])::2]:
    mv=MV[k]
    N=round(mv['dur']*30); V=[]
    Ps,Os=track(k,N,30,rg)
    for O in Os:
        V.append([O[b][:3,:3]@np.asarray(rg.h(b),float)+O[b][:3,3] for b in O])
    B=list(O); V=np.array(V); d=np.roll(V,-1,0)-V; a=np.linalg.norm(d-np.roll(d,1,0),axis=2); sp=np.linalg.norm(d,axis=2)
    j,b=np.unravel_index(a.argmax(),a.shape); med=np.percentile(a.max(1),80)
    print(f"{k:10s} 한 칸 최대이동 {sp.max()*100:5.1f}cm · 급변 {a.max()*100:5.1f}cm @{j/N:.2f} {B[b]} (보통 {med*100:.1f})", '⚠' if a.max()>.05 and a.max()>3*med else '',flush=True)
