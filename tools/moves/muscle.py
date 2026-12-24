# 근육 지도: 근육마다 '시작점→끝점' 줄기를 몸 표면에 그려 두고, 텍스처의 각 점을 가장 가까운 줄기에 배정
import numpy as np, math, os
from mathutils.bvhtree import BVHTree
from mathutils import Vector
EXAG=.55; N=2048
# (그룹, 이름, [(좌표...)], 결 방향 보통 / 힘줄이면 tendon)
# 좌표: ('L',u,각도,폭cm) 허벅지 · ('S',..) 종아리 · ('A',..) 위팔 · ('R',..) 아래팔 · ('F',x,h,폭) 몸통 앞 · ('K',x,h,폭) 몸통 뒤 · ('T',h,각도,폭) 몸통 둘레
MUS=[
 ('quad','rf',[('L',.02,8,2.0),('L',.35,6,3.4),('L',.7,2,3.0),('L',.9,0,1.6)]),
 ('quad','vl',[('L',.12,62,2.6),('L',.45,52,4.0),('L',.8,42,2.8),('L',.93,30,1.4)]),
 ('quad','vm',[('L',.42,-38,1.8),('L',.68,-42,3.0),('L',.88,-40,2.8),('L',.96,-28,1.6)]),
 ('hipflex','sart',[('L',-.12,48,1.5),('L',.12,-8,1.5),('L',.4,-62,1.5),('L',.75,-88,1.5),('L',1.02,-80,1.2)]),
 ('hipflex','tfl',[('T',.16,72,2.6),('L',.05,66,2.8),('L',.2,80,1.8)]),
 ('itb','itb',[('L',.2,86,1.5),('L',.6,84,1.4),('L',.98,76,1.3)]),
 ('add','add1',[('L',.02,-42,2.6),('L',.25,-62,3.4),('L',.5,-78,2.6)]),
 ('add','grac',[('L',.06,-95,2.6),('L',.45,-108,2.2),('L',.95,-104,1.4)]),
 ('ham','bf',[('L',.2,166,2.6),('L',.5,156,3.4),('L',.8,140,2.4),('L',1.03,122,1.2)]),
 ('ham','st',[('L',.2,196,2.6),('L',.5,202,3.2),('L',.8,218,2.4),('L',1.03,236,1.2)]),
 ('glute','gmax',[('K',.030,.13,3.6),('K',.080,.02,6.6),('L',.06,146,5.6),('L',.2,112,2.4)]),
 ('glute','gmax2',[('K',.022,-.02,3.8),('K',.075,-.13,5.0),('L',.16,150,3.2)]),
 ('gmed','gmed',[('T',.25,118,4.0),('T',.12,104,4.4),('L',.02,92,2.4)]),
 ('tib','ta',[('S',.04,28,1.6),('S',.35,20,2.0),('S',.65,8,1.4),('S',.95,-18,.8)]),
 ('tib','per',[('S',.04,76,1.5),('S',.45,80,1.8),('S',.9,112,1.0)]),
 ('calf','gl',[('S',-.02,156,2.2),('S',.22,146,3.2),('S',.42,154,2.4)]),
 ('calf','gm',[('S',-.02,204,2.2),('S',.25,214,3.4),('S',.47,206,2.4)]),
 ('calf','sol1',[('S',.3,112,1.4),('S',.6,134,1.8),('S',.78,158,1.0)]),
 ('calf','sol2',[('S',.35,252,1.4),('S',.62,226,1.8),('S',.78,202,1.0)]),
 ('tendon','ach',[('S',.55,180,1.5),('S',.8,180,1.1),('S',1.02,180,1.2)]),
 ('tendon','tibia',[('S',.02,-22,1.6),('S',.4,-38,1.2),('S',.95,-55,1.0)]),
 ('tendon','pat',[('L',.97,0,2.6),('S',.05,0,1.8)]),
 ('bi','bi1',[('A',.12,18,1.6),('A',.5,14,2.3),('A',.82,8,1.7),('R',.04,0,.9)]),
 ('bi','bi2',[('A',.2,-22,1.6),('A',.5,-20,2.2),('A',.82,-12,1.6)]),
 ('bi','brach',[('A',.55,58,1.2),('A',.8,52,1.4),('A',.98,34,1.0)]),
 ('tri','tl',[('A',.16,128,1.8),('A',.42,126,2.5),('A',.68,146,1.6)]),
 ('tri','tlong',[('A',.10,214,2.2),('A',.4,206,2.8),('A',.68,196,1.8)]),
 ('tri','tm',[('A',.62,238,1.4),('A',.88,226,1.4)]),
 ('tendon','tt',[('A',.62,172,1.3),('A',.98,178,1.5)]),
 ('delt','da',[('F',.120,1.06,2.2),('A',-.02,30,3.0),('A',.24,44,2.4),('A',.42,66,1.1)]),
 ('delt','dm',[('A',-.16,92,2.0),('A',.08,84,3.0),('A',.3,80,2.4),('A',.46,76,1.0)]),
 ('delt','dp',[('K',.120,1.02,2.2),('A',.0,138,3.0),('A',.22,112,2.4),('A',.42,88,1.0)]),
 ('fore','brd',[('A',.84,62,1.4),('R',.12,48,1.9),('R',.5,30,1.3),('R',.9,30,.8)]),
 ('fore','fl1',[('R',.02,-40,1.6),('R',.25,-32,2.2),('R',.6,-14,1.6),('R',.95,-6,1.2)]),
 ('fore','fl2',[('R',.02,-90,1.6),('R',.25,-88,2.2),('R',.6,-80,1.6),('R',.95,-70,1.0)]),
 ('fore','ex1',[('R',.0,92,1.6),('R',.25,96,2.0),('R',.6,100,1.6),('R',.95,96,1.2)]),
 ('fore','ex2',[('R',.03,150,1.5),('R',.3,152,2.0),('R',.7,148,1.5),('R',.95,140,1.0)]),
 ('fore','uln',[('R',.02,204,1.5),('R',.3,212,2.0),('R',.75,216,1.4)]),
 ('pec','p1',[('F',.045,1.06,2.0),('F',.105,.985,3.2),('F',.158,.93,2.6),('A',.14,-14,1.4)]),
 ('pec','p2',[('F',.018,.955,2.6),('F',.085,.90,3.8),('F',.150,.89,2.8),('A',.16,-24,1.3)]),
 ('pec','p3',[('F',.022,.83,2.6),('F',.085,.815,3.4),('F',.145,.85,2.6),('A',.17,-32,1.2)]),
 ('abs','a1',[('F',.030,.66,2.8),('F',.030,.72,2.6)]),
 ('abs','a2',[('F',.030,.52,2.8),('F',.030,.565,2.8)]),
 ('abs','a3',[('F',.030,.38,2.8),('F',.030,.43,2.8)]),
 ('abs','a4',[('F',.030,.20,2.7),('F',.028,.29,2.8)]),
 ('abs','a5',[('F',.022,-.02,2.0),('F',.027,.11,2.6)]),
 ('obl','o1',[('T',.70,58,1.9),('T',.60,42,1.9)]),
 ('obl','o2',[('T',.62,72,2.0),('T',.50,46,2.2)]),
 ('obl','o3',[('T',.53,86,2.0),('T',.38,48,2.4)]),
 ('obl','o4',[('T',.44,98,2.2),('T',.27,52,2.6)]),
 ('obl','o5',[('T',.33,104,2.2),('T',.20,74,2.6),('F',.085,.07,2.4)]),
 ('serr','s1',[('T',.88,82,1.3),('T',.82,64,1.3)]),
 ('serr','s2',[('T',.81,86,1.3),('T',.745,66,1.3)]),
 ('serr','s3',[('T',.74,90,1.3),('T',.67,72,1.3)]),
 ('trap','t1',[('K',.018,1.34,2.2),('K',.055,1.19,2.8),('K',.120,1.10,2.0),('F',.110,1.10,1.4)]),
 ('trap','t2',[('K',.014,1.08,2.8),('K',.070,1.03,2.6),('K',.115,1.04,1.6)]),
 ('trap','t3',[('K',.012,.72,1.8),('K',.026,.86,2.4),('K',.055,.97,2.2)]),
 ('lat','rh',[('K',.055,.90,1.8),('K',.075,.96,1.6)]),
 ('delt','inf',[('K',.075,.87,2.6),('K',.120,.93,2.6),('A',.04,170,1.8)]),
 ('lat','ter',[('K',.105,.79,2.2),('K',.150,.86,2.4),('A',.12,232,1.4)]),
 ('lat','l1',[('K',.030,.62,2.6),('K',.080,.68,3.4),('T',.76,118,3.4),('T',.88,104,2.4)]),
 ('lat','l2',[('K',.034,.45,2.4),('K',.085,.53,3.2),('T',.64,112,3.0),('T',.78,102,2.2)]),
 ('lat','l3',[('K',.060,.30,2.0),('T',.42,122,2.6),('T',.55,108,2.2)]),
 ('back','es',[('K',.022,.16,2.4),('K',.026,.35,2.5),('K',.022,.54,2.0)]),
 ('neck','scm',[('H',.060,.010,1.4),('F',.030,1.17,1.3),('F',.012,1.09,.9)]),
 ('neck','nk',[('F',.012,1.26,1.6),('F',.012,1.14,1.2)]),
 ('neck','nk2',[('K',.045,1.30,1.8),('T',1.20,95,1.6)]),
]
GROUPS=sorted({g for g,_,_ in MUS})
def raster(V,F,FT,UV,n):
    P=np.zeros((n,n,3),np.float32); ok=np.zeros((n,n),bool); fi=-np.ones((n,n),np.int32)
    tri=[]; 
    for f,(a,t) in enumerate(zip(F,FT)):
        for k in range(1,len(a)-1): tri.append((a[0],a[k],a[k+1],t[0],t[k],t[k+1],f))
    for a,b,c,ta,tb,tc,f in tri:
        u=UV[[ta,tb,tc]]*n-.5; lo=np.maximum(np.floor(u.min(0)-1).astype(int),0); hi=np.minimum(np.ceil(u.max(0)+1).astype(int),n-1)
        if (hi<lo).any(): continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); d=(u[1,0]-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(u[1,1]-u[0,1])
        if abs(d)<1e-9: continue
        l1=((X-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(Y-u[0,1]))/d; l2=((u[1,0]-u[0,0])*(Y-u[0,1])-(X-u[0,0])*(u[1,1]-u[0,1]))/d; l0=1-l1-l2
        e=-.55 if max(hi-lo)<8 else -.12
        q=(l0>e)&(l1>e)&(l2>e)&~(ok[Y,X]&((l0<0)|(l1<0)|(l2<0)))
        if not q.any(): continue
        y,x=Y[q],X[q]; P[y,x]=l0[q][:,None]*V[a]+l1[q][:,None]*V[b]+l2[q][:,None]*V[c]; ok[y,x]=True; fi[y,x]=f
    return P,ok
def surf(m):
    v,f=m['v'],m['f'][:m['nbody']]; bvh=BVHTree.FromPolygons([tuple(p) for p in v],[tuple(q) for q in f])
    J=m['bones']; h=lambda b: J[b]['head']
    hip,kn,an=h('upperleg01.L'),h('lowerleg01.L'),h('foot.L'); sh,el,wr=h('upperarm01.L'),h('lowerarm01.L'),h('wrist.L')
    fl=wr-el; axA=(el-sh)/np.linalg.norm(el-sh); fA=fl-axA*fl.dot(axA); fA/=np.linalg.norm(fA)
    axR=(wr-el)/np.linalg.norm(wr-el); up=sh-el; fR=up-axR*up.dot(axR); fR/=np.linalg.norm(fR)
    zh,zs=hip[2],sh[2]
    def cast(o,d):
        r=bvh.ray_cast(Vector(o),Vector(d)); 
        if r[0] is None: raise ValueError((o,d))
        return np.array(r[0])
    def limb(a,b,front,u,th):
        ax=(b-a)/np.linalg.norm(b-a); fr=front-ax*front.dot(ax); fr/=np.linalg.norm(fr); lat=np.cross(ax,fr); 
        if lat[0]<0: lat=-lat
        c=a+(b-a)*u; t=math.radians(th); return cast(c,fr*math.cos(t)+lat*math.sin(t))
    sc=(zs-zh)/.44
    def pt(p):
        k=p[0]
        if k=='L': return limb(hip,kn,np.array([0,-1.,0]),p[1],p[2])
        if k=='S': return limb(kn,an,np.array([0,-1.,0]),p[1],p[2])
        if k=='A':
            c=sh+(el-sh)*p[1]; lat=np.cross(axA,fA); lat=lat if lat[2]>0 else -lat; t=math.radians(p[2]); return cast(c,fA*math.cos(t)+lat*math.sin(t))
        if k=='R':
            c=el+(wr-el)*p[1]; lat=np.cross(axA,fA); lat=lat if lat[2]>0 else -lat; lat=lat-axR*lat.dot(axR); lat/=np.linalg.norm(lat); t=math.radians(p[2]); return cast(c,fR*math.cos(t)+lat*math.sin(t))
        if k in 'FK':
            z=zh+(zs-zh)*p[2]; s=-1 if k=='F' else 1; return cast((p[1]*sc,s*1.,z),(0,-s,0))
        if k=='T':
            z=zh+(zs-zh)*p[1]; t=math.radians(p[2]); return cast((0,.0,z),(math.sin(t),-math.cos(t),0))
        if k=='H':
            hd=h('head'); return cast(hd+np.array([1.,.045,p[2]]),(-1,0,0))
    return pt,sc
def noise2(x,y,seed):
    r=np.random.RandomState(seed); g=r.rand(256,256).astype(np.float32); xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); fx=x-xi; fy=y-yi; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy)
    a=g[yi&255,xi&255]; b=g[yi&255,(xi+1)&255]; c=g[(yi+1)&255,xi&255]; d=g[(yi+1)&255,(xi+1)&255]; return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
def build(m,sex,cache):
    """텍스처: base(흑백), h(높이), id(근육 번호), 옷·머리 마스크"""
    if os.path.exists(cache): return dict(np.load(cache,allow_pickle=True))
    P,ok=raster(m['v'],m['f'][:m['nbody']],m['ft'][:m['nbody']],m['uv'],N)
    X=P[ok].astype(np.float32); side=X[:,0]<0; X[side,0]*=-1
    pt,sc=surf(m); n=len(X); best=np.full(n,9e9,np.float32); sec=best.copy(); bid=np.zeros(n,np.int16); S=np.zeros(n,np.float32); Tt=np.zeros(n,np.float32); Wd=np.ones(n,np.float32)
    cen=m['v'].mean(0)
    for i,(g,nm,pts) in enumerate(MUS):
        q=np.array([pt(p) for p in pts],np.float32); w=np.array([p[3] for p in pts],np.float32)*.01*sc
        lo=q.min(0)-w.max()*3.2; hi=q.max(0)+w.max()*3.2; c=np.where(((X>lo)&(X<hi)).all(1))[0]; x=X[c]
        bd=np.full(len(c),9e9,np.float32); bs=np.zeros(len(c),np.float32); bt=bs.copy(); bw=bs+1; L=0
        for a,b,wa,wb in zip(q[:-1],q[1:],w[:-1],w[1:]):
            ab=b-a; l=np.linalg.norm(ab); t=((x-a)@ab)/(l*l); tc=np.clip(t,0,1); r=x-(a+tc[:,None]*ab); d=np.linalg.norm(r,axis=1); ww=wa+(wb-wa)*tc; dn=d/ww
            cr=np.cross(ab/l,a-np.array([0,.0,a[2]]) if g!='x' else ab); cr/=np.linalg.norm(cr)+1e-9
            u=dn<bd; bd[u]=dn[u]; bs[u]=(r@cr)[u]; bt[u]=(L+tc*l)[u]; bw[u]=ww[u]; L+=l
        u=bd<best[c]; ci=c[u]; sec[ci]=best[ci]; best[ci]=bd[u]; bid[ci]=i+1; S[ci]=bs[u]; Tt[ci]=bt[u]; Wd[ci]=bw[u]
        u2=~u&(bd<sec[c]); sec[c[u2]]=bd[u2]
    # 손·발·머리는 근육 대신 매끈하게
    J=m['bones']; ex=m['texw'](P,ok) if 'texw' in m else None
    gap=(sec-best)*Wd  # 경계까지의 거리(대략 m)
    groove=np.exp(-(gap/.0030)**1.5)*(best<2.4)
    fade=1-np.clip((best-1.25)/.5,0,1)
    fib=noise2(S*620+bid*37.3,Tt*22+bid*11.1,1)*.6+noise2(S*1500+bid*13.7,Tt*45,2)*.4
    grp=np.array(['']+[g for g,_,_ in MUS]); ten=np.isin(grp[bid],['tendon','itb'])
    X0=P[ok]; hd=J['head']['head']; zn=J['neck02']['head'][2]
    dist=lambda a: np.linalg.norm(X-a,axis=1)
    wr=J['wrist.L']['head']; el=J['lowerarm01.L']['head']; ax=(wr-el)/np.linalg.norm(wr-el); hu=(X-el)@ax/np.linalg.norm(wr-el); arm=dist(wr)<.26; hand=np.clip((hu-.90)/.12,0,1)*arm
    an=J['foot.L']['head']; foot=np.clip((an[2]+.035-X[:,2])/.05,0,1); head=np.clip((X[:,2]-(zn+.012)-(.0-X[:,1])*.0)/.03,0,1)*(np.abs(X[:,0])<.14)
    plain=np.maximum(np.maximum(hand,foot),head); act=fade*(1-plain)
    bulge=np.sqrt(np.clip(1-np.clip(best/1.25,0,1)**2,0,1))
    H=act*(bulge*.62*(~ten)+.30*ten - groove*.55 + (fib-.5)*np.where(ten,.05,.17)) + (1-act)*.3
    soft=np.exp(-(gap/.0095)**1.4)*(best<2.4); base=.78-act*(groove*.50+soft*.26*(~ten)+(.5-fib)*np.where(ten,.10,.46)+(1-bulge)*.10*(~ten)); base=np.where(ten,np.maximum(base,.74-.45*groove*act),base)
    base=np.clip(base,.05,.9)*(1-plain)+plain*.70
    # 옷·머리카락
    zh=J['upperleg01.L']['head'][2]; kn=J['lowerleg01.L']['head'][2]; edge=lambda a,w=.004: np.clip(a/w+.5,0,1)
    z=X[:,2]; body=np.abs(X[:,0])<.27
    cloth=edge(z-(zh-(zh-kn)*(.40 if sex=='male' else .30)+ (X[:,0]-.1)*.10))*edge(zh+(.075 if sex=='male' else .085)-z+ (X[:,1])*.10)*body
    if sex=='female':
        zs=J['upperarm01.L']['head'][2]; f=(z-zh)/(zs-zh); tor=(X[:,0]<.118*sc+.018)
        top=edge(f-.655,.01)*edge(.90-f+np.where(X[:,1]>0,.06,.0),.01)*(X[:,0]<.165*sc); strap=edge(f-.85,.01)*(np.abs(X[:,0]-.075*sc)<.017)*(f<1.25)*(f>.6)
        cloth=np.maximum(cloth,np.maximum(top,strap))
    r=X-hd; hl=hd[2]
    # 머리선: 이마 위 → 귀 위 → 목덜미
    yy=r[:,1]; zz=r[:,2]; line=np.interp(yy,[-.13,-.095,-.06,-.02,.02,.05,.09,.13],[.128,.112,.082,.060,.040,.012,-.022,-.03])
    hair=edge(zz-line+(noise2(X[:,0]*900,(X[:,1]+X[:,2])*900,5)-.5)*.006,.008)*(z>zn)
    img=lambda a: (lambda o:(o.__setitem__(ok,a),o)[1])(np.zeros((N,N),np.float32))
    out=dict(ok=ok,base=img(base),h=img(H),id=img(np.where(plain>.5,0,np.where(best<1.9,bid,0))),cloth=img(cloth),hair=img(hair),grv=img(groove*act))
    # 이음새 밖으로 번지기
    from scipy import ndimage as nd
    ind=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True)
    for k in ('base','h','id','cloth','hair','grv'): out[k]=out[k][ind[0],ind[1]]
    np.savez(cache,**out); return out
def mask(tx,groups):
    from scipy import ndimage as nd
    ids=[i+1 for i,(g,_,_) in enumerate(MUS) if g in groups]; a=np.isin(tx['id'].astype(int),ids).astype(np.float32); return nd.gaussian_filter(a,1.6)
