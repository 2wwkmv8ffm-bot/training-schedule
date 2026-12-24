from pose import *
MV={}
def mv(key,cam,look,main,sec,dur=3.6,fov=26,sym=False,props=None,fix=None,crop=None,margin=.06,ground=True,rev=0,revs=None):
    def d(f): MV[key]=dict(key=key,cam=cam,look=look,main=main,sec=sec,dur=dur,fov=fov,sym=sym,props=props,fix=fix,f=f,crop=crop,margin=margin,ground=ground,rev=rev,revs=revs); return f
    return d
SIDE=(-4.6,-1.5,1.35); LOWS=(-4.6,-1.2,1.15)
def squat_core(s,rg,jump=0):
    pel=lerp((0,.02,.895),(0,.27,.475),s); lean=lerp(0,44,s)
    return dict(pel=pel,prot=R(lean*.95),chest=R(lean*.92),head=R(lean*.30))
@mv('squat',(-4.3,-2.3,1.3),(0,.0,.86),['quad','glute'],['ham','add','back','calf'],3.8,sym=True)
def squat(t,rg):
    s=K(t,(0,0),(.08,0),(.47,1),(.55,1),(.96,0)); P=squat_core(s,rg)
    for k,g in (('L',1),('R',-1)):
        P['leg'+k]=foot(g*.155,.02,yaw=g*18,pole=(g*.42,-1,0))
        P['arm'+k]=dict(dir=lerp((g*.18,-.12,-1),(-g*.10,-1,.10),ease(s*1.25)),ext=lerp(.985,.93,s),pole=lerp((g*.4,1,0),(g*.8,.2,-1),s),palm=lerp((-g,-.1,0),(-g*.8,0,-.6),s))
    return P
@mv('lunge',(-4.5,-2.0,1.25),(0,-.42,.86),['quad','glute'],['ham','calf','add'],4.2,sym=True)
def lunge(t,rg):
    a=K(t,(0,0),(.06,0),(.30,1),(.74,1),(.97,0)); s=K(t,(0,0),(.14,0),(.46,1),(.54,1),(.86,0))
    lift=math.sin(math.pi*a)*.10
    pel=lerp((0,0,.895),(0,-.46,.525),s); pel[1]=lerp(0,-.46,max(s,a*.62)); 
    P=dict(pel=pel,prot=R(4*s),chest=R(6*s),head=R(0))
    P['legR']=foot(-.11,-.90*a,lift,r=-18*math.sin(math.pi*a)); P['legL']=foot(.11,.0,0,r=58*max(s,a*.45),yaw=0,pole=(0,-1,-.4))
    for k in 'LR': P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
@mv('calf',(-2.5,2.9,.95),(-.02,.0,.62),['calf'],['tib'],3.6,fov=23,sym=False,props='step15',crop=(0,1.06),margin=.04)
def calf(t,rg):
    r=K(t,(0,-16),(.06,-16),(.30,46),(.40,46),(.92,-16)); y0=.0
    # 앞꿈치만 계단 끝에: 발볼 축으로 회전
    b=A(0,-.135,-.043); F=R(x=r); piv=A(-.05,-.135,.15+.026); an=piv-F@b
    P=dict(pel=(-.05+rg.pc[0]+.075,an[1]+.0,an[2]+.832),prot=R(1),chest=R(2),head=R(0))
    P['legR']=dict(to=an,fd=F@A(0,-1,0),fu=F@A(0,0,1),toe=r,pole=(0,-1,0))
    P['legL']=dict(flex=12,knee=78,abd=2,plant=25)
    for k in 'LR': P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
def supine(th,z=.115): return R(-90-th)
@mv('sbridge',(-4.4,-1.7,1.25),(0,.05,.36),['glute'],['ham','back','abs'],3.6,fov=22,sym=True)
def sbridge(t,rg):
    s=K(t,(0,0),(.06,0),(.42,1),(.58,1),(.95,0)); th=lerp(-2,33,s)
    P=dict(pel=(0,0,.12),prot=R(-90-th),chest=R(-90-th*.72),head=R(-82))
    P['legL']=foot(.10,-.44,0,pole=(0,-.4,1)); P['legR']=dict(dir=lerp((-.02,-1,1.15),(-.02,-1,.42),s),ext=.985,pole=(0,.2,1),plant=8)
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=(g*.36,.02,.062),pole=(g*.5,.4,.12),fd=(g*.1,-1,0),palm=(0,0,-1),curl=0)
    P['legL']['to'][1]=-.40
    return anchor(rg,P,'shL',(0,.47,.145),(1,2))
@mv('bridge',(-4.4,-1.7,1.25),(0,.05,.36),['glute','add'],['ham','back','abs'],3.6,fov=22,sym=True)
def bridge(t,rg):
    s=K(t,(0,0),(.06,0),(.42,1),(.58,1),(.95,0)); P=sbridge(t,rg); 
    for k,g in (('L',1),('R',-1)): P['leg'+k]=foot(g*.052,-.40,0,pole=(0,-.4,1))
    return anchor(rg,P,'shL',(0,.47,.145),(1,2))
@mv('stepup',(-4.4,-2.3,1.5),(0,-.18,1.02),['quad','glute'],['ham','calf'],4.4,fov=30,props='box40')
def stepup(t,rg):
    s=K(t,(0,0),(.10,0),(.42,1),(.56,1),(.90,0)); lean=K(t,(0,16),(.10,24),(.30,20),(.44,0),(.56,0),(.72,20),(.90,18)); H=.40
    pel=lerp((0,.10,.865),(-.03,-.40,H+.895),s); pel[1]=lerp(.06,-.40,ease(min(1,s*1.35)))
    P=dict(pel=pel,prot=R(lean*.8),chest=R(lean),head=R(lean*.2))
    P['legR']=foot(-.105,-.42,H,pole=(-.05,-1,0))
    u=K(t,(0,0),(.17,0),(.42,1),(.56,1),(.80,0))
    if u<=0: P['legL']=foot(.11,.12,0,r=K(t,(0,0),(.10,4),(.17,42),(.80,42),(.88,0)),pole=(0,-1,0))
    else:
        g=foot(.11,.12,0,r=42)['to']; kn=u; tgt=np.asarray(pel)+A(.105,-.34,-.46); mid=lerp(g,tgt,ease(kn)); mid[1]+=.10*math.sin(math.pi*kn); F=R(x=lerp(42,-4,kn)); P['legL']=dict(to=mid,fd=F@A(0,-1,0),fu=F@A(0,0,1),toe=lerp(42,0,min(1,kn*3)),pole=(0,-1,.25))
    for k,g in (('L',1),('R',-1)):
        sw=(1-2*u)*(-1 if k=='L' else 1); P['arm'+k]=dict(dir=(g*.22,-.42*sw*-1-.1,-1),ext=.86,pole=(g*.35,1,-.1))
    return P
def plank_line(rg,z_sh=.285,y_sh=-.50,h=0,bend=0):
    pass
@mv('plank',(-4.4,-1.9,1.2),(0,.12,.32),['abs','obl'],['glute','quad','serr','delt'],4.2,fov=23,sym=True)
def plank(t,rg):
    s=K(t,(0,0),(.08,0),(.34,1),(.70,1),(.95,0)); br=math.sin(t*math.pi*4)*.003
    ty=.86; pz=lerp(.215,.262,s)+br; 
    P=dict(pel=(0,.07,pz),prot=R(lerp(101,82,s)),chest=R(lerp(78,80,s)),head=R(lerp(58,66,s)))
    for k,g in (('L',1),('R',-1)):
        P['leg'+k]=dict(to=lerp((g*.085,.80,.13),(g*.085,.885,.145),s),fd=(0,-.25,-1),fu=(0,-1,.25),toe=72,pole=(0,-.1,-1))
        P['arm'+k]=dict(to=(g*.13,-.66,.058),pole=(g*.25,.5,-1),fd=(-g*.05,-1,0),palm=(0,0,-1),curl=.1)
    P=anchor(rg,P,'shL',(0,-.41,.305),(1,2)); return P
@mv('sideplank',(-.9,-4.5,1.05),(.0,0,.38),['obl','gmed'],['abs','delt','glute'],4.2,fov=24,sym=True)
def sideplank(t,rg,up=0):
    s=K(t,(0,0),(.08,0),(.36,1),(.68,1),(.95,0)); hz=lerp(.155,.335,s)
    # 왼쪽 팔꿈치로 버티기: 머리는 +X
    tilt=lerp(84,69,s); P=dict(pel=(0,0,hz),prot=R(y=lerp(68,73,s)),chest=R(y=lerp(42,74,s)),head=R(y=lerp(50,76,s)))
    P['legL']=dict(to=(-.80,.0,.075),fd=(-.12,-1,0),fu=(-1,.1,.15),pole=(0,-1,0)); P['legR']=dict(to=(-.80,.02,.165),fd=(-.12,-1,0),fu=(-1,.1,.1),pole=(0,-1,.0))
    P['armL']=dict(to=(.44,-.27,.045),pole=(.0,.6,-1),fd=(0,-1,0),palm=(0,0,-1),curl=.1)
    P['armR']=hips(P['pel'],P['prot'],'R')
    P=anchor(rg,P,'shL',(.42,-.01,.285),(0,1,2)); q=P['pel']; P['armR']=hips(q,P['prot'],'R')
    for k,z in (('L',.085),('R',.185)): P['leg'+k]['to']=A(q[0]-.815,0.0 if k=='L' else .02,z)
    return P
@mv('deadbug',(-4.3,-1.9,1.75),(0,.02,.40),['abs'],['hipflex','obl','quad'],5.2,fov=25)
def deadbug(t,rg):
    a=K(t,(0,0),(.05,0),(.23,1),(.29,1),(.48,0),(1,0)); b=K(t,(0,0),(.53,0),(.73,1),(.79,1),(.98,0))
    P=dict(pel=(0,-.05,.090),prot=R(-94),chest=R(-88),head=R(-84))
    for k,g,u,v in (('L',1,a,b),('R',-1,b,a)):   # a: 왼다리+오른팔
        P['leg'+k]=dict(to=lerp((g*.10,-.42-.05,.545),(g*.10,-.875,.155),u),pole=lerp((0,-.25,1),(0,-.1,1),u),fd=lerp((0,-.35,1),(0,-.25,1),u),fu=(0,1,.3))
        P['arm'+k]=dict(dir=lerp((g*.02,-.10,1),(g*.10,1,.12),v),ext=.985,pole=(g*1,-.1,.1),palm=(-g,0,0),curl=.1)
    # a 일 때 오른팔이 넘어가게
    return P
@mv('birddog',(-4.4,-2.0,1.45),(0,.0,.42),['glute','back'],['ham','delt','abs'],5.2,fov=25)
def birddog(t,rg):
    a=K(t,(0,0),(.05,0),(.22,1),(.30,1),(.47,0),(1,0)); b=K(t,(0,0),(.53,0),(.72,1),(.80,1),(.97,0))
    P=dict(pel=(0,.26,.50),prot=R(87),chest=R(82),head=R(70))
    for k,g,u,v in (('L',1,a,b),('R',-1,b,a)):
        if u<=0: P['leg'+k]=dict(to=(g*.09,.665,.066),pole=(0,-.3,-1),fd=(0,1,-.18),fu=(0,-.18,-1))
        else: P['leg'+k]=dict(to=lerp((g*.09,.665,.066),(g*.08,1.085,.50),u)+A(0,0,.05*math.sin(math.pi*u)),pole=lerp((0,-.3,-1),(0,-.05,-1),u),fd=lerp((0,1,-.18),(0,.55,-1),u),fu=lerp((0,-.18,-1),(0,-1,-.5),u))
        W0=A(g*.19,-.205,.052); W1=A(g*.17,-.72,.56)
        P['arm'+k]=dict(to=lerp(W0,W1,v)+A(0,0,.03*math.sin(math.pi*v)),pole=(g*.6,.5,-.2),fd=lerp((0,-1,0),(0,-1,.05),v),palm=lerp((0,0,-1),(-g,0,-.6),v),curl=0.02)
    return P
@mv('jumpsquat',(-4.4,-2.4,1.35),(0,.02,1.0),['quad','glute','calf'],['ham','add'],2.9,fov=30)
def jumpsquat(t,rg):
    s=K(t,(0,.0),(.36,1),(.42,1),(.54,-.06),(.82,-.02),(.90,.45),(1,0)) 
    f=(t-.53)/(.83-.53); z=0 if f<=0 or f>=1 else 4*.30*f*(1-f)
    P=squat_core(max(s,0),rg); P['pel']=A(*P['pel'])+A(0,0,z+(.055 if s<0 else 0)); pf=K(t,(0,0),(.44,0),(.53,52),(.62,38),(.80,24),(.86,0),(1,0))
    for k,g in (('L',1),('R',-1)):
        l=foot(g*.155,.02,z,r=pf,yaw=g*14,pole=(g*.35,-1,0),toe=pf if z<=0 else pf*.2); P['leg'+k]=l
        P['arm'+k]=dict(dir=lerp((g*.2,K(t,(0,-.1),(.42,-.1),(.54,-.38),(.84,-.38),(1,-.1)),-1),(g*.22,.62,-.75),ease(max(s,0))),ext=.93,pole=(g*.4,1,0))
    return P
