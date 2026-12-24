# 폼롤러 10가지: 롤러는 바닥을 구르며 몸의 절반만큼 움직여요 (미끄러지지 않게)
from pose import *
from moves_str import mv,MV
import scene as S
RR=.07
def roller(t,rg,O,P,pr):
    c,ax,d=P['rl']; M=np.eye(4); c=A(*c)
    if ax=='x': M[:3,:3]=rot((1,0,0),math.degrees(-d/RR))
    else: M[:3,:3]=rot((0,1,0),math.degrees(d/RR))@R(z=90)
    M[:3,3]=c; S.put(pr['r'],M)
KW=dict(props='roll',fix=roller,sym=True,margin=.07)
import json,os
ADJ=json.load(open('adj.json')) if os.path.exists('adj.json') else {}
def q(k,s): return float(np.interp(s,(0,.25,.5,.75,1),ADJ.get(k,(0,)*5)))   # 롤러에 딱 닿게 하는 높이 보정(m)
dg=lambda d,l: math.degrees(d/l)
sw=lambda t: .5-.5*math.cos(2*math.pi*t)          # 천천히 갔다 오기
def hands_back(P,y,w=.24):
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=(g*w,y,.055),pole=(g*.35,1,-.1),fd=(g*.75,.65,0),palm=(0,0,-1),curl=.03)
def fore(P,rg,E,x=.0,w=.15):
    """팔꿈치를 바닥에 대고 버티기"""
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=(g*w+x,E-rg.A2,.060),pole=(g*.05,.3,-1),fd=(-g*.05,-1,0),palm=(0,0,-1),curl=.12)
def sit(t,rg,D,hz,lean,ankz,ry,key):
    s=sw(t); d=D*(s-.5); e=q(key,s); hz+=e; ankz+=e; P=dict(pel=(0,d,hz),prot=R(-lean),chest=R(-lean*.55),head=R(-4)); hands_back(P,.40)
    for k,g in (('L',1),('R',-1)): P['leg'+k]=dict(to=(g*.085,d-.822,ankz),pole=(g*.05,0,1),fd=(g*.12,-.30,1),fu=(0,1,.3))
    P['rl']=((0,ry+d/2,RR),'x',d/2); return P
CS=(-4.4,-1.9,1.35)
@mv('frcalf',CS,(0,-.2,.35),['calf'],[],5.0,**KW)
def frcalf(t,rg): return sit(t,rg,.26,.185,34,.215,-.60,'frcalf')
@mv('frham',CS,(0,-.2,.35),['ham'],['glute'],5.0,**KW)
def frham(t,rg): return sit(t,rg,.26,.235,38,.205,-.28,'frham')
@mv('frglute',(-4.3,2.0,1.35),(0,-.1,.4),['glute','gmed'],['ham'],5.0,**KW)
def frglute(t,rg):
    s=sw(t); d=.15*(s-.5); P=dict(pel=(0,d,.262+q('frglute',s)),prot=R(-34,-10,0),chest=R(-20,-4,0),head=R(-4)); hands_back(P,.42,.25)
    P['legL']=foot(.12,-.50,0,pole=(.1,-.4,1)); P['legR']=dict(flex=10,knee=20); rg.solve(P); kn=rg.jo['kneeL']
    P['legR']=dict(to=kn+A(.03,-.02,.088),pole=(-1,-.25,.05),fd=(.75,-.55,.45),fu=(-.2,.6,.9)); P['rl']=((0,.0+d/2,RR),'x',d/2); return P
def prone(t,rg,D,shy,pit,ry,knee=14,E=-.62):
    s=sw(t); d=D*(s-.5); dy=d+shy; pit+=dg(q('frquad',s),.72); z=.058+math.sqrt(max(rg.A1**2-dy**2,.01)); P=dict(pel=(0,.1,.25),prot=R(pit),chest=R(pit-7),head=R(pit-22)); fore(P,rg,E)
    for k,g in (('L',1),('R',-1)): P['leg'+k]=dict(flex=2,abd=2,knee=knee,plant=48)
    P=anchor(rg,P,'shL',(0,E+dy,z),(1,2)); P['rl']=((0,ry+d/2,RR),'x',d/2); return P
@mv('frquad',CS,(0,.1,.3),['quad'],['hipflex'],5.0,**KW)
def frquad(t,rg): return prone(t,rg,.24,.0,86,.22)
@mv('frback',CS,(0,0,.35),['trap'],['lat'],5.0,**KW)
def frback(t,rg):
    s=sw(t); d=.20*(s-.5); P=dict(pel=(0,d,.27+q('frback',s)),prot=R(-90),chest=R(-84),head=R(-62))
    for k,g in (('L',1),('R',-1)): P['leg'+k]=foot(g*.12,-.52,0,pole=(g*.08,-.4,1))
    rg_hold(P,rg); P['rl']=((0,.36+d/2,RR),'x',d/2); return P
def rg_hold(P,rg):
    """두 손을 머리 뒤에 받치기"""
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(flex=60,abd=20,elbow=30)
    O=rg.solve(P); H=O['head']; h=rg.h('head')
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=ap(H,h+A(g*.085,.085,.05)),pole=H[:3,:3]@A(g*1,-.35,.1),fd=H[:3,:3]@A(-g*1,.25,.25),palm=H[:3,:3]@A(-g*.2,-1,0),curl=.15)
@mv('frext',CS,(0,0,.35),['trap'],['lat'],5.2,**KW)
def frext(t,rg):
    s=K(t,(0,0),(.06,0),(.42,1),(.56,1),(.94,0)); e=dg(q('frext',s),.33); P=dict(pel=(0,-.02,.118),prot=R(lerp(-66,-68,s)+e),chest=R(lerp(-60,-98,s)+e),head=R(lerp(-36,-100,s)+e),sp=(.05,.2,.45,.8,1))
    for k,g in (('L',1),('R',-1)): P['leg'+k]=foot(g*.12,-.50,0,pole=(g*.08,-.4,1))
    rg_hold(P,rg); P['rl']=((0,.335,RR),'x',0); return P
@mv('frshin',CS,(0,.1,.45),['tib'],['calf'],5.0,**KW)
def frshin(t,rg):
    s=sw(t); d=.16*(s-.5); e=q('frshin',s); ky=.30+d; off=lerp(-.02,.05,s); hz=.200+e+math.sqrt(rg.L1**2-off**2); py=ky+off; hy=-.19; th=99.
    for _ in range(6): sy=py-rg.shz*math.sin(math.radians(th)); zs=.056+math.sqrt(max((.985*(rg.A1+rg.A2))**2-(sy-hy)**2,.01)); th=math.degrees(math.acos(np.clip((zs-hz)/rg.shz,-1,1)))
    P=dict(pel=(0,py,hz),prot=R(th-3),chest=R(th),head=R(th-24))
    for k,g in (('L',1),('R',-1)):
        P['leg'+k]=dict(to=(g*.08,ky+rg.L2,.200+e),pole=(0,-1,-.45),fd=(0,1,-.10),fu=(0,-.10,-1)); P['arm'+k]=dict(to=(g*.19,hy,.056),pole=(g*.4,1,-.2),fd=(0,-1,0),palm=(0,0,-1),curl=.02)
    P['rl']=((0,ky+.20-d/2,RR),'x',d/2); return P
CF=(-.9,-4.6,1.35)
def side(t,rg,D,rx,hz,arm,sg=1):
    pass
@mv('frtfl',CF,(0,0,.38),['itb'],['quad','gmed'],5.0,**KW)
def frtfl(t,rg):
    s=sw(t); d=.24*(s-.5); E=A(.46,-.03,.045); dx=d; z=E[2]+math.sqrt(max(rg.A1**2-dx**2,.01))
    P=dict(pel=(0,0,.24),prot=R(y=78+dg(q('frtfl',s),.62)),chest=R(y=70+dg(q('frtfl',s),.62)),head=R(y=62)); P['legL']=dict(dir=(-1,0,-.05),ext=.997,pole=(0,-1,0),fd=(-.15,-1,0),fu=(-1,.1,.1)); P['legR']=dict(flex=0,knee=0)
    P['armL']=dict(to=E+A(.03,-rg.A2,.007),pole=(0,.3,-1),fd=(0,-1,0),palm=(0,0,-1),curl=.1); P['armR']=dict(to=(.20,-.36,.052),pole=(-.6,.2,1),fd=(.35,-1,0),palm=(0,0,-1),curl=.05)
    P=anchor(rg,P,'shL',(E[0]+dx,E[1],z),(0,1,2)); P['legR']=foot(-.42,-.30,0,yaw=-20,pole=(-.25,-.9,1)); P['rl']=((-.17+d/2,0,RR),'y',d/2); return P
@mv('frlat',(-1.1,4.5,1.45),(0,0,.35),['lat'],['tri'],5.0,**KW)
def frlat(t,rg):
    s=sw(t); d=.14*(s-.5); P=dict(pel=(-.36+d,0,.155),prot=R(y=80-dg(q('frlat',s),.38)),chest=R(y=72-dg(q('frlat',s),.38)),head=R(y=80))
    P['legL']=dict(to=(-.93,-.34,.075),pole=(-.4,-1,0),fd=(-.5,-1,0),fu=(-1,.4,.15)); P['legR']=foot(-.86,-.02,0,yaw=-25,pole=(.35,-.6,1))
    P['armL']=dict(dir=(1,-.05,.10),ext=.985,pole=(0,1,-.2),palm=(0,-1,0),curl=.05); P['armR']=dict(to=(.02,-.34,.052),pole=(-.5,-.2,1),fd=(.4,-1,0),palm=(0,0,-1),curl=.05); P['rl']=((.02+d/2,0,RR),'y',d/2); return P
@mv('fradd',(3.0,-3.7,2.0),(.15,.1,.3),['add'],['quad'],5.0,**KW)
def fradd(t,rg):
    s=sw(t); d=.18*(s-.5); E=-.60; e=q('fradd',s); P=dict(pel=(d,.1,.21),prot=R(77,0,0),chest=R(72),head=R(54)); fore(P,rg,E)
    P['legR']=dict(flex=-2,abd=6,knee=8,plant=50); P['legL']=dict(flex=0,knee=0)
    P=anchor(rg,P,'shL',(d+rg.sw,E+.02,.060+rg.A1*.985),(0,1,2)); H=rg.jo['hipL']; kn=nz(A(.90,-.42,0)); K0=H+kn*rg.L1; K0[2]=.205+e; H2=K0+A(.10,.985,-.16)*rg.L2
    P['legL']=dict(to=H2,pole=(1,-.45,0),fd=(1,.10,-.05),fu=(0,-1,.15)); P['rl']=((.33+d/2,H[1]-.10,RR),'y',d/2); return P
for k in ('frglute','frtfl','frlat','fradd'): MV[k]['only']='R' if k=='frglute' else 'L'
