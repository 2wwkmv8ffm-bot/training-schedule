import sys,time,importlib,os,json,numpy as np,bpy,scene as S
from pose import *
MV={}
for n in ('moves_str','moves_cir','moves_run','moves_bike','moves_swim','moves_roll','moves_warm'):
    if os.path.exists(n+'.py'): MV.update(importlib.import_module(n).MV)
def props(name):
    if not name: return {}
    import propset; return getattr(propset,name)()
def setup(mv,m,rg,W=720,H=432):
    for o in [o for o in bpy.data.objects if o.name not in ('body','rig','c') and o.type in ('MESH','EMPTY','CURVE')]: bpy.data.objects.remove(o)
    S.ground(9) if mv['ground'] else None; S.highlight(m,mv['main'],mv['sec'],mv.get('only')); pr=props(mv['props']); pts=[]; lo=[9]
    for t in np.linspace(0,1,12,endpoint=False):
        pose(mv,m,rg,t,pr); bpy.context.view_layer.update(); v=S.meshz(m)[::23]; lo.append(v[:,2].min()); pts.append(v)
    P=np.concatenate(pts); c=mv.get('crop')
    if c: P=P[(P[:,2]>c[0])&(P[:,2]<c[1])]
    ex=[]
    for o in bpy.data.objects:
        if o.type=='MESH' and o.get('frame'): ex+=[np.array(o.matrix_world@S.Vector(b)) for b in o.bound_box]
    if ex: P=np.concatenate([P,np.array(ex)])
    cam,look=S.autoframe(mv['cam'],mv['look'],P,W/H,mv.get('margin',.07)); mv['z']=min(lo)
    d=np.array(mv['cam'],float)-np.array(mv['look'],float); L=look+d/np.linalg.norm(d)*4.6; S.lights(L,look); border(mv,P,W,H); return pr
def border(mv,P,W,H):
    """몸이 지나가는 자리만 그려요 (빈 바닥은 건너뜀). 가장자리는 합칠 때 스르르 사라지게"""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s=bpy.context.scene; s.render.resolution_x=W; s.render.resolution_y=H; bpy.context.view_layer.update(); q=np.array([w2c(s,s.camera,S.Vector(p)) for p in P[::3]])[:,:2]
    a=q.min(0)-[.10,.13]; b=q.max(0)+[.10,.10]; pr=mv['props'] or ''
    if pr in ('dashes','dashx'): a[0],b[0]=0,1; a[1]=0
    if pr=='step15': b[0]=1; a[1]=0
    if pr=='water': a[0],b[0]=0,1; a[1]-=.02; b[1]+=.06
    a=np.clip(a,0,1); b=np.clip(b,0,1); r=s.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_min_y=a; r.border_max_x,r.border_max_y=b; mv['border']=[*map(float,a),*map(float,b)]
TR={}
def track(k,N,fps,rg,sig=None):
    """한 바퀴 전체 자세를 미리 풀고, 시간 방향으로 살짝 부드럽게(뼈마다 부모 기준 회전을 섞음)"""
    mv=MV[k]; Ps=[mv['f'](j/N,rg) for j in range(N)]; Os=[{b:np.array(M) for b,M in rg.solve(P).items()} for P in Ps]
    for P,O in zip(Ps,Os): P['jo']=0
    sig=(0 if (mv['props'] or '').startswith('bike') else .034) if sig is None else sig
    if sig:
        J=rg.J; sf=sig*fps; r=max(int(sf*3+1),1); w=np.exp(-.5*(np.arange(-r,r+1)/sf)**2); w/=w.sum(); ks=list(Os[0]); A4=np.eye(4)
        order=[b for b in rg.m['order'] if b in Os[0]]; new=[{} for _ in range(N)]
        def par(b):
            p=J[b]['parent']
            while p and p not in Os[0]: p=J[p]['parent']
            return p
        for b in order:
            p=par(b); h=np.asarray(rg.h(b),float); W=np.array([O[b] for O in Os]); Pm=np.array([O[p] for O in Os]) if p else np.tile(A4,(N,1,1))
            L=np.einsum('nji,njk->nik',Pm[:,:3,:3],W[:,:3,:3]); hp=np.einsum('nij,j->ni',W[:,:3,:3],h)+W[:,:3,3]; hq=np.einsum('nij,j->ni',Pm[:,:3,:3],h)+Pm[:,:3,3]
            L=sum(wi*np.roll(L,-o,0) for wi,o in zip(w,range(-r,r+1))); U,_,V=np.linalg.svd(L); L=U@V
            off=np.einsum('nji,nj->ni',Pm[:,:3,:3],hp-hq); off=sum(wi*np.roll(off,-o,0) for wi,o in zip(w,range(-r,r+1)))
            for n in range(N):
                Dp=new[n][p] if p else A4; R3=Dp[:3,:3]@L[n]; q=Dp[:3,:3]@h+Dp[:3,3]+Dp[:3,:3]@off[n]; M=np.eye(4); M[:3,:3]=R3; M[:3,3]=q-R3@h; new[n][b]=M
        Os=new
    return Ps,Os
FR=30
def pose(mv,m,rg,t,pr):
    k=mv['key']; fps=mv.get('fps',FR); N=mv.get('N') or round(mv['dur']*fps)
    if (k,N) not in TR: TR.clear(); TR[k,N]=track(k,N,fps,rg)
    P,O=(x[round(t*N)%N] for x in TR[k,N]); S.setpose(m,O)
    if mv['fix']: mv['fix'](t,rg,O,P,pr)
if __name__=='__main__':
    keys=sys.argv[1].split(','); phases=[float(x) for x in sys.argv[2].split(',')]; W,H,sp=(int(x) for x in sys.argv[3].split('x'))
    s=S.reset(); m=S.person('male'); rg=Rig(m)
    for k in keys:
        mv=MV[k]; pr=setup(mv,m,rg,W,H)
        for i,t in enumerate(phases):
            pose(mv,m,rg,t,pr); bpy.context.view_layer.update(); z=S.meshz(m)[:,2].min(); print(k,t,'최저 z',round(float(z),3)); T=time.time(); S.render(f'o/p_{k}_{i}.png',W,H,sp); print('  걸린 시간',round(time.time()-T,2))
