# 몸과 롤러가 닿는 깊이를 재고, 살짝(약 6mm) 눌리게 높이를 맞춰요
import sys,json,os; from run import *; import moves_roll as MR
keys=sys.argv[1].split(','); s=S.reset(); m=S.person('male'); rg=Rig(m); T=.006; res={}
def gap(k,t):
    mv=MV[k]; P=mv['f'](t,rg); O=rg.solve(P); S.setpose(m,O); bpy.context.view_layer.update(); v=S.meshz(m)[:m['nbody'] if m.get('nbody') and m['nbody']<9e5 else None]; c,ax,_=P['rl']; c=np.array(c,float)
    i,j=(0,1) if ax=='x' else (1,0); u=v[np.abs(v[:,i]-c[i])<.225]; r=np.hypot(u[:,j]-c[j],u[:,2]-c[2]); w=u[r.argmin()]; return r.min()-MR.RR,w-c,v[:,2].min()
for k in keys:
    a=np.zeros(5); MR.ADJ[k]=a.tolist(); ts=[math.acos(1-2*x)/(2*math.pi) for x in (0,.25,.5,.75,1)]
    for it in range(4):
        g=np.array([gap(k,t)[0] for t in ts]); a=a-(g+T)*(.9 if it else .8); MR.ADJ[k]=np.clip(a,-.12,.12).tolist()
    out=[gap(k,t) for t in ts]; res[k]=MR.ADJ[k]; print(k,'보정',np.round(a*1000).astype(int),'틈(mm)',[round(float(o[0])*1000) for o in out],'닿는 곳',[tuple(np.round(o[1]*100).astype(int)) for o in out[::2]],'바닥',[round(float(o[2])*1000) for o in out],flush=True)
json.dump(res,open(f'adj_{keys[0]}.json','w'))
