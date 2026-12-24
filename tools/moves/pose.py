# 자세 시스템: 골반·가슴·머리 방향 + 손발 목표점(IK) → 뼈마다 4x4 변환
import numpy as np, math
from scipy.spatial.transform import Rotation as Ro, Slerp
A=lambda *a: np.array(a,float)
nz=lambda v: v/(np.linalg.norm(v)+1e-12)
def R(x=0,y=0,z=0):  # 도. x=앞으로 숙이기, y=왼쪽(+X)으로 기울기, z=돌기(왼쪽으로)
    return Ro.from_euler('xyz',[x,y,z],degrees=True).as_matrix()
def rot(ax,deg): return Ro.from_rotvec(nz(np.asarray(ax,float))*math.radians(deg)).as_matrix()
def sl(a,b,t): return Slerp([0,1],Ro.from_matrix([a,b]))(np.clip(t,0,1)).as_matrix()
def frame(d,a):  # d 방향, a 축(직교화)
    d=nz(d); a=nz(a-d*a.dot(d)); return np.stack([a,d,np.cross(a,d)],1)
def D(G,p0,p): M=np.eye(4); M[:3,:3]=G; M[:3,3]=p-G@p0; return M
ap=lambda M,p: M[:3,:3]@p+M[:3,3]
def swing(a,b):
    a,b=nz(a),nz(b); c=np.cross(a,b); s=np.linalg.norm(c); return np.eye(3) if s<1e-8 else rot(c,math.degrees(math.atan2(s,a.dot(b))))
TH1,TH2,TH3,TH4=-30,30,40,38; LF=.45; LM=-16; SF=2.2
class Rig:
    def __init__(s,m):
        s.m=m; s.J=m['bones']; h=s.h=lambda b: s.J[b]['head']
        s.pc=(h('upperleg01.L')+h('upperleg01.R'))/2
        s.L1=np.linalg.norm(h('lowerleg01.L')-h('upperleg01.L')); s.L2=np.linalg.norm(h('foot.L')-h('lowerleg01.L'))
        s.A1=np.linalg.norm(h('lowerarm01.L')-h('upperarm01.L')); s.A2=np.linalg.norm(h('wrist.L')-h('lowerarm01.L'))
        s.sw=h('upperarm01.L')[0]; s.shz=h('upperarm01.L')[2]-s.pc[2]
        s.hand={}
        for k in 'LR':
            w=h('wrist.'+k); f=nz(h('finger3-1.'+k)-w); i=h('finger2-1.'+k)-w; p=h('finger5-1.'+k)-w; n=nz(np.cross(i,p)); n=n if k=='L' else -n
            # 손바닥 쪽: 엄지·굽은 손가락이 향하는 쪽
            tip=h('finger3-3.'+k)-h('finger3-1.'+k); n=n if n.dot(tip-f*tip.dot(f))>0 else -n; s.hand[k]=(f,n)
    def ik(s,S,T,pole,l1,l2):
        d=T-S; L=np.linalg.norm(d); Lm=(l1+l2)*.9995
        if L>Lm: d=d/L*Lm; L=Lm
        u=d/L; x=(l1*l1-l2*l2+L*L)/(2*L); hh=math.sqrt(max(l1*l1-x*x,1e-10)); p=nz(pole-u*pole.dot(u)); return S+u*x+p*hh,S+d,np.cross(p,u)
    def solve(s,P):
        h=s.h; O={}; g=P.get
        Gp=g('prot',np.eye(3)); Gc=g('chest',Gp); Gh=g('head',Gc); pel=np.asarray(P['pel'],float)
        Dp=D(Gp,s.pc,pel); O['root']=Dp; O['pelvis.L']=O['pelvis.R']=Dp; prev=Dp
        for b,f in zip(('spine05','spine04','spine03','spine02','spine01'),g('sp',(.08,.3,.58,.85,1.0))):
            G=sl(Gp,Gc,f); prev=O[b]=D(G,h(b),ap(prev,h(b)))
        O['breast.L']=O['breast.R']=O['spine02']
        for b,f in zip(('neck01','neck02','neck03','head'),(.2,.45,.75,1.)):
            G=sl(Gc,Gh,f); prev=O[b]=D(G,h(b),ap(prev,h(b)))
        s.jo={}
        for k,sg in (('L',1),('R',-1)):
            s.leg(O,P,k,sg,Gp); s.arm(O,P,k,sg,Gc)
        return O
    def leg(s,O,P,k,sg,Gp):
        h=s.h; l=P['leg'+k]; H0,K0,A0=h('upperleg01.'+k),h('lowerleg01.'+k),h('foot.'+k); H=ap(O['pelvis.'+k],H0); ex=A(1,0,0)
        if 'dir' in l: l=dict(l,to=H+nz(np.asarray(l['dir'],float))*(s.L1+s.L2)*l.get('ext',.999))
        if 'to' in l: K,An,ax=s.ik(H,np.asarray(l['to'],float),np.asarray(l.get('pole',Gp@A(0,-1,0)),float),s.L1,s.L2)
        else: # FK: flex(앞으로 들기) abd(벌리기) knee(굽히기) yaw(허벅지 돌림)
            G=Gp@rot((0,1,0),-sg*l.get('abd',0))@rot((1,0,0),-l.get('flex',0))@rot((0,0,1),sg*l.get('yaw',0))
            d=G@A(0,0,-1); ax=G@ex; K=H+d*s.L1; An=K+(rot(ax,l.get('knee',0))@d)*s.L2
            if l.get('knee',0)<0: pass
        G1=frame(K-H,ax)@frame(K0-H0,ex).T; G2=frame(An-K,ax)@frame(A0-K0,ex).T
        for b in ('upperleg01.','upperleg02.'): O[b+k]=D(G1,H0,H)
        for b in ('lowerleg01.','lowerleg02.'): O[b+k]=D(G2,K0,K)
        fr0=np.stack([ex,A(0,-1,0),A(0,0,1)],1)
        if 'fd' in l:
            fd=nz(np.asarray(l['fd'],float)); fu=np.asarray(l.get('fu',(0,0,1)),float); fu=nz(fu-fd*fu.dot(fd)); Gf=np.stack([np.cross(fd,fu),fd,fu],1)@fr0.T
        else: Gf=rot(ax,l.get('plant',0))@G2
        O['foot.'+k]=D(Gf,A0,An); tx=Gf@ex; Gt=rot(tx,-l.get('toe',0))@Gf
        for i in range(1,6):
            for j in range(1,4):
                b=f'toe{i}-{j}.{k}'
                if b in s.J: O[b]=D(Gt,h(b),ap(O[s.J[b]['parent']],h(b)))
        s.jo['hip'+k],s.jo['knee'+k],s.jo['ank'+k]=H,K,An
    def arm(s,O,P,k,sg,Gc):
        h=s.h; a=P['arm'+k]; S0,E0,W0=h('upperarm01.'+k),h('lowerarm01.'+k),h('wrist.'+k); C0=h('clavicle.'+k); Q0=h('shoulder01.'+k)
        o=E0-S0; d0=nz(W0-S0); pr=nz(o-d0*o.dot(d0)); ax0=np.cross(pr,d0)
        up=g=None; lift=0; fwd=0
        for it in range(3):
            Gcl=Gc@rot((0,1,0),-sg*lift)@rot((0,0,1),-sg*fwd); Gsh=Gc@rot((0,1,0),-sg*lift*(SF if lift<0 else 1.5))@rot((0,0,1),-sg*fwd*1.4)
            Dc=D(Gcl,C0,ap(O['spine01'],C0)); Ds=D(Gsh,Q0,ap(Dc,Q0)); S=ap(Ds,S0)
            if 'dir' in a: a=dict(a,to=S+nz(np.asarray(a['dir'],float))*(s.A1+s.A2)*a.get('ext',.995))
            if 'to' in a: E,W,ax=s.ik(S,np.asarray(a['to'],float),np.asarray(a.get('pole',Gc@A(sg*.5,1,-.3)),float),s.A1,s.A2)
            else: # FK: flex(앞으로 들기) abd(옆으로 들기) rot(위팔 돌림) elbow(굽히기). 0 = 팔을 몸 옆에 늘어뜨림, 팔꿈치는 앞으로 굽음
                G=Gc@rot((1,0,0),-a.get('flex',0))@rot((0,1,0),-sg*a.get('abd',6))@rot((0,0,1),-sg*a.get('rot',0)); d=G@A(0,0,-1); ax=G@A(-1,0,0)
                E=S+d*s.A1; W=E+(rot(ax,a.get('elbow',12))@d)*s.A2; ax=-ax; ax=-ax
                ax=np.cross(nz((E-S)-nz(W-S)*(E-S).dot(nz(W-S))),nz(W-S)) if a.get('elbow',12)>1 else G@A(-1,0,0)
            r=Gc.T@nz(E-S); el=math.degrees(math.acos(np.clip(-r[2],-1,1))); lift=np.clip((el-46)*LF,LM,36)+a.get('shrug',0); fwd=np.clip(-r[1]*16,-14,18)+a.get('reach',0)
        O['clavicle.'+k]=Dc; O['shoulder01.'+k]=Ds
        G1=frame(E-S,ax)@frame(E0-S0,ax0).T; G2=frame(W-E,ax)@frame(W0-E0,ax0).T
        Gs=swing(Gsh@(E0-S0),E-S)@Gsh; Gh=sl(Gs,G1,.5)
        O['upperarm01.'+k]=D(Gh,S0,S); O['upperarm02.'+k]=D(G1,S0,S); O['lowerarm01.'+k]=D(G2,E0,E)
        f0,n0=s.hand[k]; f=np.asarray(a.get('fd',W-E),float)
        if a.get('palm',1) is not None: Gw=frame(f,np.asarray(a.get('palm',Gc@A(-sg,-.15,0)),float))@frame(f0,n0).T
        else: Gw=swing(G2@f0,nz(f))@G2 if 'fd' in a else swing(G2@f0,nz(W-E)*.8+nz(G2@f0)*.2)@G2; 
        if 'pron' in a: Gw=rot(W-E,a['pron'])@Gw
        # 아래팔 비틀림은 손 방향의 절반만
        q=G2.T@Gw; tw=Ro.from_matrix(q).as_rotvec(); d2=nz(W0-E0); t=math.degrees(tw.dot(d2)); O['lowerarm02.'+k]=D(G2@rot(d2,t*.55),E0,E)
        hs=1 if k=='L' else -1; O['wrist.'+k]=D(Gw,W0,W); ca=np.cross(f0,n0); c=a.get('curl',.12); cu=c if hasattr(c,'__len__') else (c,)*3
        for i in range(1,6):
            G=Gw
            if i>1:
                b=f'metacarpal{i-1}.{k}'; O[b]=O['wrist.'+k]
            for j in range(1,4):
                b=f'finger{i}-{j}.{k}'; q=min(max((np.mean(cu)-.3)/.3,0),1); G=G@(rot(ca,cu[j-1]*90) if i>1 else rot(ca,cu[j-1]*31*(1-q)+q*(TH1 if j==1 else TH2 if j==2 else TH3))@rot(f0,(TH4*q*hs if j==1 else 0)))
                O[b]=D(G,h(b),ap(O[s.J[b]['parent']],h(b)))
        s.jo['sh'+k],s.jo['el'+k],s.jo['wr'+k]=S,E,W
def K(t,*keys,ease=True):
    """(시각, 값) 목록을 부드럽게 잇기. 마지막 값은 처음으로 돌아가요(반복)"""
    ks=[(a,np.asarray(b,float)) for a,b in keys]; t=t%1
    if ks[0][0]>0: ks=[(ks[-1][0]-1,ks[-1][1])]+ks
    if ks[-1][0]<1: ks=ks+[(ks[0][0]+1 if ks[0][0]>=0 else ks[1][0]+1, ks[0][1] if ks[0][0]>=0 else ks[1][1])]
    for (a,x),(b,y) in zip(ks[:-1],ks[1:]):
        if a<=t<=b:
            u=0 if b==a else (t-a)/(b-a); u=u*u*(3-2*u) if ease else u; r=x+(y-x)*u; return float(r) if r.ndim==0 else r
    return ks[-1][1]
def Cy(t,*keys):
    """주기적인 매끈한 곡선(3차 스플라인) — 달리기·수영처럼 끊김 없는 동작"""
    from scipy.interpolate import CubicSpline
    x=[k[0] for k in keys]; y=[np.asarray(k[1],float) for k in keys]; x=x+[x[0]+1]; y=y+[y[0]]; r=CubicSpline(x,np.array(y),bc_type='periodic')((t-x[0])%1+x[0]); return float(r) if np.ndim(r)==0 else r

def ease(u): u=min(max(u,0),1); return u*u*(3-2*u)
def lerp(a,b,u): return np.asarray(a,float)*(1-u)+np.asarray(b,float)*u
def foot(x,y,z=0,r=0,yaw=0,pole=None,toe=None):
    """바닥에 놓인 발. (x,y)=발바닥을 붙였을 때 발목 자리, r=뒤꿈치 든 각도(+)·앞꿈치 든 각도(-)"""
    Y=R(z=yaw); F=Y@R(x=r); b=A(0,-.135,-.043) if r>=0 else A(0,.045,-.069); piv=A(x,y,z+.069)+Y@b; an=piv-F@b
    return dict(to=an,fd=F@A(0,-1,0),fu=F@A(0,0,1),toe=max(r,0) if toe is None else toe,pole=Y@A(0,-1,0) if pole is None else A(*pole))
def hips(pel,prot,k,open_=1):
    g=1 if k=='L' else -1; pel=A(*pel); return dict(to=pel+prot@A(g*.185,.005,.125),pole=prot@A(g*1.0,.75,.1),fd=prot@A(-g*.42,-.80,-.42),palm=prot@A(-g*.9,.25,.2),curl=.25)
def anchor(rg,P,joint,target,axes=(0,1,2)):
    """어떤 관절이 정해진 자리에 오도록 골반을 옮겨요"""
    for _ in range(2):
        rg.solve(P); d=np.asarray(target,float)-rg.jo[joint]; p=np.array(P['pel'],float)
        for a in axes: p[a]+=d[a]
        P['pel']=p
    return P
