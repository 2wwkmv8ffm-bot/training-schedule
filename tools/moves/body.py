# 인체 메시 만들기: MakeHuman CC0 기본 메시 + 타깃 → 근육질 체형, 관절 위치, 가중치
import json, numpy as np, os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'mh/makehuman/data/')
def load(sex='male', extra=None):
    V=[];VT=[];grp=None;faces={};ftx={}
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): grp=l.split()[1]
        elif l.startswith('f '):
            c=l.split()[1:]; faces.setdefault(grp,[]).append([int(x.split('/')[0])-1 for x in c]); ftx.setdefault(grp,[]).append([int(x.split('/')[1])-1 for x in c])
    V=np.array(V)
    def T(p,w):
        if not w: return
        for l in open(D+'targets/'+p+'.target'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
    for e,w in (('caucasian',.5),('asian',.5)): T(f'macrodetails/{e}-{sex}-young',w)
    if sex=='male':
        T('macrodetails/universal-male-young-maxmuscle-averageweight',.62); T('macrodetails/universal-male-young-maxmuscle-minweight',.38)
        T('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions',.75)
        ex={'torso/torso-muscle-pectoral-incr':.0,'torso/torso-muscle-dorsi-incr':.35,'stomach/stomach-tone-incr':1.0}
        for s in 'lr': ex.update({f'armslegs/{s}-upperarm-muscle-incr':.7,f'armslegs/{s}-upperarm-shoulder-muscle-incr':.4,f'armslegs/{s}-upperleg-muscle-incr':.35,f'armslegs/{s}-lowerleg-muscle-incr':.4,f'armslegs/{s}-lowerarm-muscle-incr':.3})
    else:
        T('macrodetails/universal-female-young-maxmuscle-averageweight',.55); T('macrodetails/universal-female-young-maxmuscle-minweight',.45)
        T('macrodetails/proportions/female-young-maxmuscle-averageweight-idealproportions',.7)
        ex={'stomach/stomach-tone-incr':.8}
        for s in 'lr': ex.update({f'armslegs/{s}-upperleg-muscle-incr':.25,f'armslegs/{s}-lowerleg-muscle-incr':.25,f'armslegs/{s}-upperarm-muscle-incr':.2,f'armslegs/{s}-upperarm-shoulder-muscle-incr':.2})
    ex.update(extra or {})
    for p,w in ex.items(): T(p,w)
    rig=json.load(open(D+'rigs/default.mhskel')); W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
    J={k:V[v].mean(0) for k,v in rig['joints'].items()}
    body=faces['body']; eyes=faces.get('helper-l-eye',[])+faces.get('helper-r-eye',[])
    # 미터 · Z 위 · 앞 = -Y · 왼쪽 = +X
    conv=lambda a: np.stack([a[...,0],-a[...,2],a[...,1]],-1)*.1
    Vb=conv(V); J={k:conv(v) for k,v in J.items()}
    fl=body+eyes; used=np.unique(np.concatenate([np.array(f) for f in fl])); mp=-np.ones(len(V),int); mp[used]=np.arange(len(used))
    vv=Vb[used]; z0=vv[:,2].min(); vv[:,2]-=z0
    for k in J: J[k]=J[k]-np.array([0,0,z0])
    bones={k:dict(parent=b['parent'],head=J[b['head']],tail=J[b['tail']]) for k,b in rig['bones'].items()}
    w={b:[(int(mp[i]),x) for i,x in l if mp[i]>=0] for b,l in W.items()}
    eyev=set(int(mp[i]) for f in eyes for i in f)
    return dict(v=vv,f=[[int(mp[i]) for i in f] for f in fl],bones=bones,w=w,nbody=len(body),eye=eyev,uv=np.array(VT),ft=ftx['body']+ftx.get('helper-l-eye',[])+ftx.get('helper-r-eye',[]))
if __name__=='__main__':
    for s in ('male','female'):
        m=load(s); print(s,m['v'].shape,len(m['f']),m['v'].min(0),m['v'].max(0))
        for b in ('root','spine05','spine01','neck01','head','clavicle.L','shoulder01.L','upperarm01.L','upperarm02.L','lowerarm01.L','wrist.L','finger3-1.L','upperleg01.L','upperleg02.L','lowerleg01.L','foot.L','toe1-1.L','toe3-1.L'):
            if b in m['bones']: print(' ',b,m['bones'][b]['parent'],m['bones'][b]['head'].round(3),m['bones'][b]['tail'].round(3))
