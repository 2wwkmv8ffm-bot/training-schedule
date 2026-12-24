from pose import *
from moves_str import mv,MV,lunge,sideplank,hips
import scene as S
# 손에 든 덤벨: 손목·손 방향에서 위치 계산
def grip(O,rg,k,off=.085):
    M=O['wrist.'+k]; f0,n0=rg.hand[k]; f=M[:3,:3]@f0; n=M[:3,:3]@n0; w=ap(M,rg.h('wrist.'+k)); ax=np.cross(f,n); c=w+f*off+n*.030; G=np.eye(4); G[:3,1]=ax; G[:3,2]=f; G[:3,0]=np.cross(ax,f); G[:3,3]=c; return G
def hold(t,rg,O,P,pr):
    for k in 'LR':
        if not pr: continue
        G=grip(O,rg,k); F=P.get('db'+k); w=P.get('dbw',0)
        if F is not None and w>0:   # 내려놓기·집기: 손 ↔ 바닥
            M=G*(1-w)+F*w; u_,_,v_=np.linalg.svd(M[:3,:3]); M[:3,:3]=u_@v_; M[2,3]=G[2,3]+(F[2,3]-G[2,3])*w*w; G=M
        S.put(pr[k],G)
GR=(.75,.95,.6)
@mv('sideup',(-.9,-4.5,1.05),(0,0,.5),['obl','gmed'],['abs','delt','glute'],4.4,sym=True)
def sideup(t,rg):
    s=K(t,(0,0),(.10,0),(.42,1),(.66,1),(.93,0)); P=sideplank(.5,rg); q=P['pel']
    P['legR']['to']=lerp(P['legR']['to'],A(q[0]-.76,.0,.60),s); P['legR']['fu']=lerp((-1,.1,.1),(-1,0,.8),s)
    P['armR']=dict(dir=lerp((-.9,-.25,.05),(.10,-.02,1),s),ext=.985,pole=(-.2,1,0),palm=(0,-1,0),curl=.05); return P
@mv('sldl',(-4.5,-2.3,1.4),(0,0,1.0),['ham','glute'],['back','delt','tri','calf'],6.0,props='dbs',fix=hold)
def sldl(t,rg):
    h=K(t,(0,0),(.04,0),(.26,1),(.32,1),(.52,0),(1,0)); p=K(t,(0,0),(.54,0),(.72,1),(.80,1),(.97,0))
    ln=lerp(0,80,h); pel=lerp((.07,.0,.888),(.07,.17,.835),h)
    P=dict(pel=pel,prot=R(ln),chest=R(ln*.97),head=R(ln*.72)); P['legL']=foot(.105,.0,yaw=4,pole=(.1,-1,0))
    d=rot((1,0,0),ln*1.03)@A(-.02,.10 if h>0 else 0,-1); P['legR']=dict(dir=lerp((-.05,.10,-1),d,h),ext=lerp(.975,.985,h),pole=R(ln)@A(0,-1,0),plant=lerp(0,10,h))
    sh=.0
    for k,g in (('L',1),('R',-1)):
        if p<=0: P['arm'+k]=dict(dir=lerp((g*.13,-.05,-1),(g*.03,.02,-1),h),ext=.985,pole=(g*.4,1,0),palm=lerp((-g,.0,0),(0,1,0),h) ,curl=GR,fd=(0,0,-1))
        else:
            # 어깨 높이로 접었다가 머리 위로
            u1=min(p/.38,1); u2=max((p-.38)/.62,0); a=lerp((g*.13,-.05,-1),(g*.34,-.42,.10),ease(u1)); e=lerp(.985,.52,ease(u1))
            if u2>0: a=lerp((g*.34,-.42,.10),(g*.10,-.02,1),u2); e=lerp(.52,.975,u2)
            P['arm'+k]=dict(dir=a,ext=e,pole=lerp((g*.4,1,0),(g*.6,.1,-1),ease(u1)),palm=(-g,-.25*u1*max(u2,0),0),fd=lerp((0,0,-1),(0,.0,1),ease(u1)) if u1>.5 else lerp((0,0,-1),(0,-1,0),ease(u1*2)),curl=GR)
            if .5<u1<1: P['arm'+k]['fd']=lerp((0,-1,0),(0,0,1),ease(u1*2-1))
    return P
@mv('backlunge',(-3.4,-3.6,1.35),(0,.1,.9),['quad','glute'],['ham','gmed','calf','add'],6.4,props='dbs',fix=hold)
def backlunge(t,rg):
    a=K(t,(0,0),(.04,0),(.17,1),(.32,1),(.46,0),(1,0)); s=K(t,(0,0),(.08,0),(.23,1),(.27,1),(.42,0),(1,0))
    b=K(t,(0,0),(.52,0),(.66,1),(.82,1),(.96,0)); c=K(t,(0,0),(.57,0),(.72,1),(.77,1),(.92,0)); q=max(a,b); w=max(s,c)
    pel=lerp((0,0,.895),(0,.27,.535),w)+A(.05*w,0,0); P=dict(pel=pel,prot=R(8*w,0,-10*c),chest=R(10*w),head=R(0))
    P['legL']=foot(.10,0,yaw=3,pole=(.08,-1,0)); tx=lerp(-.10,-.10,a)+ .42*b; ty=.80*q-.06*b
    P['legR']=foot(tx,ty,.08*math.sin(math.pi*q),r=lerp(0,56,q),pole=(.0-.2*b,-1,-.3),yaw=-14*b)
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(dir=(g*.17,.02,-1),ext=.985,pole=(g*.4,1,0),fd=(0,0,-1),palm=(-g,0,0),curl=GR)
    return P
@mv('bulgarian',(-4.4,-2.2,1.35),(0,.1,.95),['quad','glute'],['ham','calf','add'],6.6,props='bulg',fix=hold)
def bulgarian(t,rg):
    s=K(t,(0,0),(.04,0),(.24,1),(.29,1),(.46,0),(.54,0),(.68,.85),(.72,.85),(.79,-.05),(.90,-.05),(.955,.80),(1,0)); two=t>.50; w=K(t,(0,0),(.655,0),(.705,1),(.945,1),(.972,0),(1,0),ease=False)
    f=(t-.785)/(.925-.785); z=0 if f<=0 or f>=1 else .62*f*(1-f)
    pel=lerp((0,.10,.862),(0,.20,.535),s)+A(0,0,z); P=dict(pel=pel,prot=R(6+14*max(s,0)),chest=R(5+17*max(s,0)),head=R(3))
    pf=0 if f<=-.25 or f>=1.1 else 40*math.sin(math.pi*min(max((f+.25)/1.35,0),1))
    P['legL']=foot(.10,-.20,z,r=pf,yaw=3,pole=(.06,-1,0)); P['legR']=dict(to=(-.10,.60+.03*max(s,0),.505+z*.25),fd=(0,.94,-.35),fu=(0,-.35,-.94),pole=(0,-.6,-1),toe=0)
    for k,g in (('L',1),('R',-1)):
        if not two: P['arm'+k]=dict(dir=(g*.17,.02,-1),ext=.985,pole=(g*.4,1,0),fd=(0,0,-1),palm=(-g,0,0),curl=GR)
        else:
            u=K(t,(0,0),(.54,0),(.655,.0),(.70,.9),(.79,-.9),(.90,-.5),(.945,0),(1,0)); P['arm'+k]=dict(dir=lerp((g*.18,.02,-1),(g*.2,.75,-.7),max(u,0)) if u>=0 else lerp((g*.18,.02,-1),(g*.12,-.8,.45),-u),ext=lerp(.985,.86,abs(u)),pole=lerp((g*.4,1,-.2),(g*.6,.1,-1),min(max(-u,0)*1.4,1)),curl=lerp(.75,.2,w))
            G=np.eye(4); G[:3,3]=(g*.42,-.10,.052); P['db'+k]=G; P['dbw']=w
    return P
@mv('pullup',(3.0,3.6,1.9),(0,0,1.4),['lat','bi'],['trap','fore','delt','calf'],5.0,props='bar',margin=.03)
def pullup(t,rg):
    zb=2.03; g_=.30
    # 0 매달리기 직전 서기 → 살짝 앉기 → 점프해서 턱을 봉 위로 → 2초 버티며 내려오기 → 착지
    pz=K(t,(0,.885),(.08,.80),(.12,.80),(.26,1.455),(.34,1.455),(.86,.945),(.93,.86),(1,.885)); kn=K(t,(0,2),(.08,26),(.12,26),(.20,4),(.32,22),(.75,20),(.88,6),(1,2))
    ln=K(t,(0,0),(.10,14),(.24,-8),(.34,-10),(.86,-2),(1,0)); py=K(t,(0,.04),(.26,.15),(.34,.15),(.86,.05),(1,.04))
    P=dict(pel=(0,py,pz),prot=R(ln),chest=R(ln*1.2),head=R(K(t,(0,-24),(.24,-4),(.36,-4),(.86,-24),(1,-24))))
    for k,g in (('L',1),('R',-1)):
        gz=.069; lo=pz-.838
        if pz<.97: P['leg'+k]=foot(g*.10,.0,0,pole=(g*.2,-1,0),r=38*min(max((pz-.885)/.085,0),1))
        else: P['leg'+k]=dict(flex=kn*.5,knee=kn,abd=2,plant=38)
        P['arm'+k]=dict(to=(g*g_,.012,zb-.085+.0),pole=(g*.9,.55,-1),fd=(0,-.18,1),palm=(0,-1,-.1),curl=GR)
    return P
@mv('plyopush',(-4.2,-2.6,1.6),(0,0,.35),['pec','tri'],['delt','abs','serr'],3.4,props='plates')
def plyopush(t,rg):
    # 넓게 푸시업 → 튕겨서 가운데 원판 → 다시 넓게
    d=K(t,(0,0),(.05,0),(.22,1),(.26,1),(.36,-.12),(.44,-.12),(.52,.35),(.62,.5),(.70,-.12),(.78,-.12),(.86,.3),(1,0)); x=K(t,(0,.36),(.33,.36),(.45,.13),(.66,.13),(.80,.36),(1,.36))
    f1=(t-.335)/(.455-.335); f2=(t-.665)/(.795-.665); hz=0
    for f in (f1,f2):
        if 0<f<1: hz=.13*4*f*(1-f)
    pl=.05*min(max((.30-x)/.12,0),1); wz=.052+pl+hz
    th=lerp(75.5,87,max(d,0))-1.5*max(-d,0)*4
    P=dict(pel=(0,.1,.3),prot=R(th),chest=R(th-1),head=R(th-16))
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=(g*x,-.50,wz),pole=(g*.75,1,.15),fd=(g*.12,-1,0) if hz<.03 else (g*.1,-1,-.35),palm=(0,0,-1),curl=.02)
    shz=.052+pl*.9+ (.475 if x<.2 else .43)-(.27 if x>=.2 else .24)*max(d,0)+.6*max(-d,0)*.25
    for k,g in (('L',1),('R',-1)): P['leg'+k]=dict(to=(g*.07,.98,.145),fd=(0,-.28,-1),fu=(0,-1,.28),toe=70,pole=(0,-.1,-1))
    P=anchor(rg,P,'shL',(0,-.46,shz),(1,2)); return P
@mv('pogo',(-4.4,-2.2,1.35),(0,0,1.1),['calf'],['quad','hipflex','glute','abs'],4.2)
def pogo(t,rg):
    # 낮게 통통 3번 + 높게 무릎 당기기 1번
    seg=[(0,.17,.085),(.17,.34,.085),(.34,.51,.085),(.51,.60,0),(.60,.90,.36),(.90,1.0,0)]; z=0;tk=0;cr=0;pf=0
    for a,b,h in seg:
        if a<=t<b:
            u=(t-a)/(b-a)
            if h==.085:
                g=.30; 
                if u<g: cr=math.sin(math.pi*u/g)*.35; pf=16
                else: v=(u-g)/(1-g); z=4*h*v*(1-v); pf=16+34*math.sin(math.pi*v)
            elif h==0 and a<.55: cr=math.sin(math.pi*min(u*1.0,1))*1.0; pf=16
            elif h>.3: z=4*h*u*(1-u); tk=max(0,math.sin(math.pi*min(max((u-.08)/.84,0),1)))**1.3; pf=16+30*math.sin(math.pi*u)*(1-tk)
            else: cr=math.sin(math.pi*u)*.9; pf=16
    P=dict(pel=(0,.0+.05*cr,.915-.13*cr+z),prot=R(4+14*cr+8*tk),chest=R(2+16*cr+16*tk),head=R(2))
    for k,g in (('L',1),('R',-1)):
        F0=foot(g*.085,.02,z,r=pf,pole=(g*.1,-1,0),toe=pf if z<=.001 else pf*.3)
        if tk>0:
            tg=P['pel']+A(g*.10,-.22,-.40); F0['to']=lerp(F0['to'],tg,tk); F0['pole']=lerp((g*.1,-1,0),(g*.1,-1,.6),tk); 
        P['leg'+k]=F0
        P['arm'+k]=dict(dir=lerp(lerp((g*.25,-.12,-1),(g*.25,.7,-.75),cr),(g*.12,-1,-.35),tk),ext=lerp(.88,.80,tk),pole=lerp((g*.5,1,-.2),(g*.7,.1,-1),tk),curl=.35)
    return P
