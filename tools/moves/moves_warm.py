"""준비 체조: 수영·자전거·육상 (이름은 w로 시작)"""
from pose import *
from moves_str import mv,MV,squat_core,hips
from moves_run import gait
from moves_swim import arm as stroke
FRONT=(-1.9,-4.4,1.3); SIDEF=(-4.4,-2.2,1.35); BACK=(-2.3,4.2,1.35)
st=lambda x=.10,yaw=6: {('leg'+k):foot(g*x,0,yaw=g*yaw,pole=(g*.12,-1,0)) for k,g in (('L',1),('R',-1))}
LR=(('L',1),('R',-1))
def swingup(u,g,out=.16,top=.10):
    """팔을 앞으로 돌려 위로: u 0(아래)~1(머리 위)"""
    a=math.pi*u; return A(g*(out+(top-out)*u),-math.sin(a),-math.cos(a))
UPPOLE=lambda g,u: lerp((g*.4,1,-.1),(g*.75,-.35,-.5),ease(u))
def stream(P,chest):
    """유선형: 두 손을 포개 머리 위로"""
    for k,g in LR: P['arm'+k]=dict(dir=chest@A(-g*.285,.02,1),ext=.99,pole=chest@A(g*1,-.5,-.1),palm=chest@A(0,-1,0),fd=chest@A(-g*.06,.0,1),curl=.02)
    return P
def mid(rg,P):
    Q=dict(P); 
    for k in 'LR': Q.setdefault('arm'+k,dict())
    rg.solve(Q); return (rg.jo['shL']+rg.jo['shR'])/2
# ---------------------------------------------------------------- 열 올리기
@mv('wmarch',SIDEF,(0,0,.9),['delt','hipflex'],['quad','glute','calf'],1.5)
def wmarch(t,rg): return gait(t,rg,[(0,86),(.13,66),(.27,8),(.36,0),(.5,0),(.62,0),(.73,8),(.87,64)],[(0,92),(.13,74),(.27,10),(.36,3),(.5,3),(.62,3),(.73,22),(.87,80)],[(0,2),(.14,4),(.27,3),(.36,0),(.5,0),(.62,0),(.73,26),(.87,14)],lean=2,armA=92,arm0=44,elbow=14,yaw=4)
@mv('wjack',FRONT,(0,0,1.0),['delt','gmed'],['calf','quad','add'],1.3)
def wjack(t,rg):
    o=K(t,(0,0),(.09,0),(.42,1),(.59,1),(.92,0)); hop=0; cr=0
    for a,b in ((.10,.40),(.60,.90)):
        if a<t<b: u=(t-a)/(b-a); hop=.075*4*u*(1-u)
    for a,b in ((-.10,.10),(.40,.60),(.90,1.10)):
        if a<=t<=b: cr=math.sin(math.pi*(t-a)/(b-a))
    pf=lerp(8,44,hop/.075); P=dict(pel=(0,.02+.03*cr,.885-.035*o-.05*cr+hop+.03),prot=R(2+5*cr),chest=R(2+5*cr),head=R(0))
    for k,g in LR:
        P['leg'+k]=foot(g*lerp(.075,.33,o),0,hop,r=pf,yaw=g*lerp(4,20,o),pole=(g*lerp(.05,.5,o),-1,0),toe=pf if hop<=.001 else pf*.3)
        a=math.radians(lerp(9,168,o)); P['arm'+k]=dict(dir=(g*math.sin(a),-.06,-math.cos(a)),ext=.95,pole=lerp((g*.1,1,-.3),(g*1,.25,-.2),ease(o)),palm=lerp((-g,-.1,0),(0,-1,-.1),min(o*2,1)) if o<.5 else lerp((0,-1,-.1),(-g*.7,-.7,0),o*2-1),curl=.05)
    return P
@mv('wstep',FRONT,(0,0,1.0),['delt','gmed'],['quad','calf','add'],3.2)
def wstep(t,rg):
    a=K(t,(0,0),(.03,0),(.20,1),(.27,1),(.46,0),(1,0)); b=K(t,(0,0),(.53,0),(.70,1),(.77,1),(.96,0)); q=max(a,b); s=a-b   # a: 왼발, b: 오른발
    P=dict(pel=(s*.10,.03*q+.01,.888-.062*q),prot=R(3+5*q,s*2),chest=R(3+4*q,-s*2),head=R(0))
    P['legL']=foot(.09+.36*a,0,.05*math.sin(math.pi*a),r=10*math.sin(math.pi*a),yaw=6+10*a,pole=(.1+.35*a,-1,0)); P['legR']=foot(-.09-.36*b,0,.05*math.sin(math.pi*b),r=10*math.sin(math.pi*b),yaw=-6-10*b,pole=(-.1-.35*b,-1,0))
    for k,g in LR:
        h=math.radians(lerp(9,165,q)); P['arm'+k]=dict(dir=(g*math.sin(h),-.08,-math.cos(h)),ext=.95,pole=lerp((g*.1,1,-.3),(g*1,.25,-.2),ease(q)),palm=lerp((-g,-.1,0),(0,-1,-.1),min(q*2,1)) if q<.5 else lerp((0,-1,-.1),(-g*.7,-.7,0),q*2-1),curl=.05)
    return P
@mv('wsqreach',(-4.3,-2.4,1.35),(0,0,1.0),['quad','glute'],['delt','calf','back'],3.4)
def wsqreach(t,rg):
    s=K(t,(0,0),(.05,0),(.38,1),(.46,1),(.78,0)); u=K(t,(0,1),(.06,1),(.40,0),(.46,0),(.80,1)); r=K(t,(0,26),(.04,24),(.16,0),(.70,0),(.90,28))
    P=squat_core(s,rg); P['pel']=A(*P['pel'])+A(0,-.02*r/28,.0)
    F=foot(.15,.02,r=r); P['pel'][2]=max(P['pel'][2]+(F['to'][2]-.069),.3) if s<.3 else P['pel'][2]+(F['to'][2]-.069)
    for k,g in LR:
        P['leg'+k]=foot(g*.155,.02,r=r,yaw=g*18,pole=(g*.42,-1,0)); d=swingup(.18+.82*u,g,.05,.14); P['arm'+k]=dict(dir=d,ext=.97,pole=UPPOLE(g,u),palm=(-g,-.05,0),curl=.05)
    return P
@mv('wjog',SIDEF,(0,0,.9),['calf','quad'],['ham','glute','hipflex'],.8)
def wjog(t,rg): return gait(t,rg,[(0,34),(.13,24),(.27,9),(.38,5),(.50,-2),(.62,-3),(.78,8),(.90,27)],[(0,56),(.13,36),(.27,14),(.38,20),(.50,12),(.62,54),(.78,88),(.90,80)],[(0,6),(.14,4),(.27,12),(.38,12),(.50,34),(.62,30),(.76,20),(.90,10)],lean=4,flights=((.04,.24,.045),(.54,.74,.045)),armA=60,elbow=92)
@mv('wsci',SIDEF,(0,0,1.0),['quad','delt'],['calf','ham','glute','hipflex'],1.36)
def wsci(t,rg):
    c=K(t,(0,1),(.08,1),(.42,-1),(.58,-1),(.92,1)); hop=0; cr=0    # c=1 왼발 앞
    for a,b in ((.10,.40),(.60,.90)):
        if a<t<b: u=(t-a)/(b-a); hop=.07*4*u*(1-u)
    for a,b in ((-.10,.10),(.40,.60),(.90,1.10)):
        if a<=t<=b: cr=math.sin(math.pi*(t-a)/(b-a))
    P=dict(pel=(0,.02,.845-.05*cr+hop),prot=R(6+4*cr,0,-c*8),chest=R(5+4*cr,0,c*10),head=R(0))
    for k,g in LR:
        f=g*c; r=lerp(34,6,(f+1)/2)+hop/.07*16; P['leg'+k]=foot(g*.10,-.26*f,hop,r=r,yaw=g*4,pole=(g*.08,-1,0),toe=r if hop<=.001 else r*.4)
        fl=lerp(150,-24,(f+1)/2); P['arm'+k]=dict(flex=fl,abd=8,elbow=14,rot=6,curl=.2)
    return P
@mv('wfast',SIDEF,(0,0,.9),['calf','quad'],['hipflex','glute','ham'],.6)
def wfast(t,rg): return gait(t,rg,[(0,46),(.13,38),(.27,22),(.38,18),(.50,14),(.62,16),(.78,30),(.90,42)],[(0,66),(.13,52),(.27,32),(.38,36),(.50,30),(.62,46),(.78,66),(.90,72)],[(0,10),(.14,12),(.27,14),(.38,14),(.50,28),(.62,26),(.76,16),(.90,10)],lean=14,flights=((.03,.23,.014),(.53,.73,.014)),armA=70,elbow=92,yaw=2)
@mv('whop',SIDEF,(0,0,.95),['calf'],['tib','quad'],.55)
def whop(t,rg):
    g_=.34; u=t/g_ if t<g_ else 0; cr=math.sin(math.pi*u) if t<g_ else 0; v=(t-g_)/(1-g_) if t>=g_ else 0; z=.075*4*v*(1-v); pf=18+34*math.sin(math.pi*v)
    P=dict(pel=(0,.005+.015*cr,.932-.035*cr+z),prot=R(3),chest=R(3),head=R(0))
    for k,g in LR:
        P['leg'+k]=foot(g*.085,.0,z,r=pf,yaw=g*4,pole=(g*.1,-1,0),toe=pf if z<=.001 else pf*.4); P['arm'+k]=dict(flex=8+16*(1-cr)*(1 if t>=g_ else .6)-6*cr,abd=14,elbow=84+8*cr,rot=6,curl=(.7,.85,.6))
    return P
@mv('wsljump',(-3.9,-3.0,1.35),(0,0,1.1),['quad','glute','calf'],['delt','lat','abs'],3.0)
def wsljump(t,rg):
    s=K(t,(0,0),(.08,0),(.36,1),(.42,1),(.55,-.06),(.80,-.02),(.90,.42),(1,0)); f=(t-.54)/(.82-.54); z=0 if f<=0 or f>=1 else 4*.27*f*(1-f)
    u=K(t,(0,0),(.34,-.22),(.41,-.22),(.60,1),(.79,1),(.98,0)); P=squat_core(max(s,0),rg); P['pel']=A(*P['pel'])+A(0,0,z+(.055 if s<0 else 0)); pf=K(t,(0,0),(.44,0),(.54,52),(.63,40),(.78,26),(.85,0),(1,0)); ch=P['chest']
    for k,g in LR:
        P['leg'+k]=foot(g*.13,.02,z,r=pf,yaw=g*12,pole=(g*.3,-1,0),toe=pf if z<=0 else pf*.2); d=swingup(max(u,-.25),g,.20,-.285); w=ease(max(u,0)); P['arm'+k]=dict(dir=lerp(d,ch@A(-g*.285,.02,1),ease((u-.7)/.3)),ext=.985,pole=lerp((g*.4,1,-.1),(g*1,-.5,-.1),w),palm=lerp((-g,-.05,0),(0,-1,0),w),curl=.03)
    return P
# ---------------------------------------------------------------- 관절 돌리기
@mv('welbow',(-3.1,-3.7,1.75),(0,0,1.3),['delt','trap'],['pec','serr'],2.6,crop=(.98,2.0),margin=.10)
def welbow(t,rg):
    P=dict(pel=(0,0,.895),prot=R(1),chest=R(lerp(3,-5,.5-.5*math.cos(2*math.pi*(t-.05)))),head=R(0),**st())
    a=2*math.pi*t  # 앞 → 위 → 뒤 → 아래
    for k,g in LR:
        e=nz(A(g*.52,-math.cos(a)*(.95 if math.cos(a)>0 else .55),math.sin(a)*.80+.02)); w=nz(e*.85+A(-g*.12,-.14,.50)); q=w*.190; tip=A(-g*.012,-.020,.052); P['arm'+k]=dict(dir=w,ext=.378,pole=e,fd=tip-q,palm=e*.14+A(0,0,-.03)-q,curl=.16)
    return P
PT=0
@mv('wcircle',(-3.6,-3.2,1.45),(0,0,1.1),['delt'],['pec','lat','trap'],2.8)
def wcircle(t,rg):
    a=2*math.pi*t; P=dict(pel=(0,0,.895),prot=R(1),chest=R(1-4*math.sin(a-.6)),head=R(0),**st(.12))
    for k,g in LR:   # 팔이 도는 방향만 따라가게 (팔 비틀림이 한 바퀴 감기지 않음)
        d=nz(A(g*(.34+.12*max(0,-math.sin(a))),-math.sin(a),-math.cos(a))); S0,E0,W0=(rg.h(b+k) for b in ('upperarm01.','lowerarm01.','wrist.')); G=swing(nz(E0-S0),d); w0=nz(W0-S0); pr=nz((E0-S0)-w0*(E0-S0).dot(w0)); G=rot(d,g*PT*math.sin(a))@G
        P['arm'+k]=dict(dir=d,ext=.985,pole=G@pr,palm=G@rg.hand[k][1],fd=G@rg.hand[k][0],curl=.05)
    return P
@mv('wankle',(-3.4,-2.6,.75),(0,0,.4),['tib','calf'],['tendon'],3.0,crop=(0,.70),margin=.05)
def wankle(t,rg):
    a=2*math.pi*t; P=dict(pel=(.035,.03,.885),prot=R(2,1.5),chest=R(2),head=R(0)); P['legL']=foot(.095,0,yaw=8,pole=(.12,-1,0))
    r=44+18*math.cos(a); yw=-6+32*math.sin(a); Y=R(z=yw)@R(y=-14*math.sin(a)); F=Y@R(x=r); b=A(0,-.150,-.052); an=A(-.125,-.20,.030)-F@b; P['legR']=dict(to=an,fd=F@A(0,-1,0),fu=F@A(0,0,1),toe=r*.82,pole=(-.12+.32*math.sin(a),-1,0))
    for k,g in LR: P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
@mv('wneck',(-1.7,-4.3,1.7),(0,0,1.4),['trap'],['delt'],4.8,crop=(1.0,2.0),margin=.10)
def wneck(t,rg):
    s=K(t,(0,-1),(.05,-1),(.46,1),(.54,1),(.95,-1)); a=math.radians(90*s); P=dict(pel=(0,0,.895),prot=R(1),chest=R(1),head=R(34*math.cos(a)+2,-32*math.sin(a),0),**st())
    for k,g in LR: P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
@mv('whip',(-3.2,-3.6,1.4),(0,0,.95),['obl','glute'],['abs','back','gmed'],2.8)
def whip(t,rg):
    a=2*math.pi*t; dx,dy=.125*math.sin(a),-.100*math.cos(a); d=lambda v: math.degrees(v/.46); P=dict(pel=(dx,dy,.868),prot=R(d(dy)*.9,-d(dx)*.8),chest=R(d(dy)*1.1,-d(dx)*1.1),head=R(0))
    for k,g in LR: P['leg'+k]=foot(g*.15,0,yaw=g*10,pole=(g*.2,-1,0)); 
    for k,g in LR: P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
@mv('wknee',(-3.2,-3.4,1.0),(0,0,.6),['quad'],['ham','calf','add'],2.8)
def wknee(t,rg):
    a=2*math.pi*t; sx,cy=math.sin(a),math.cos(a); P=dict(pel=(.045*sx,.265-.05*cy,.665-.04*cy),prot=R(58),chest=R(60),head=R(30))
    for k,g in LR: P['leg'+k]=foot(g*.062,0,yaw=0,pole=(.55*sx,-1,0))
    mid(rg,P); J=dict(rg.jo)
    for k,g in LR: P['arm'+k]=dict(to=J['knee'+k]+A(g*.045,.035,.085),pole=(g*.9,.5,.1),fd=(-g*.12,-.75,-.75),palm=(0,.55,-.8),curl=.22)
    return P
@mv('whurdle',(-2.6,-4.0,1.35),(0,0,.95),['hipflex','gmed'],['glute','add','quad'],5.6)
def whurdle(t,rg):
    P=dict(prot=R(0),chest=R(0),head=R(0)); h=t%.5*2; s=1 if t<.5 else -1; k1,k2=('L','R') if s>0 else ('R','L')
    u=K(h,(0,0),(.05,0),(.30,1),(.62,1),(.92,0)) if h<1 else 0; ps=math.radians(K(h,(0,-4),(.28,-4),(.62,78),(.80,70),(.98,-4))); w=K(h,(0,0),(.10,1),(.86,1),(.98,0))
    P['pel']=(-s*.045*w,0,.890); P['prot']=R(-2*u,-s*(-2.5)*w,s*6*math.sin(ps)*u); P['chest']=R(0); g=s
    P['leg'+k2]=foot(-g*.085,0,yaw=-g*6,pole=(-g*.1,-1,0)); H=A(*P['pel'])+P['prot']@A(g*.104,0,0); th=nz(A(g*math.sin(ps),-math.cos(ps),.06)); Kn=H+th*rg.L1; sh=nz(A(0,.10,-1)+th*-.05); up=Kn+sh*rg.L2; F0=foot(g*.10,0,yaw=g*6,pole=(g*.12,-1,0)); e=u
    fw=nz(A(g*math.sin(ps)*.9,-math.cos(ps*.9),-.12)); to=lerp(F0['to'],up,e)+A(0,.05*math.sin(math.pi*e)*(1 if h<.45 else 0),0)
    P['leg'+k1]=dict(to=to,pole=lerp(F0['pole'],th,min(e*2,1)),fd=lerp(F0['fd'],fw,e),fu=lerp(F0['fu'],(0,0,1),e),toe=0)
    for k,q in LR: P['arm'+k]=hips(P['pel'],P['prot'],k)
    return P
@mv('wtorso',(-2.6,-4.0,1.4),(0,0,1.0),['obl'],['abs','back','serr'],2.8)
def wtorso(t,rg):
    z=math.sin(2*math.pi*t); P=dict(pel=(.02*z,0,.882),prot=R(2,0,22*z),chest=R(3,0,58*z),head=R(0,0,30*z))
    for k,g in LR:
        q=max(0,-g*z); P['leg'+k]=foot(g*.15,0,r=26*q,yaw=g*8+z*22*q,pole=(g*.15+z*.4*q,-1,0))
    m=mid(rg,P); C=P['chest']
    for k,g in LR: P['arm'+k]=dict(to=m+C@A(g*.045,-.27,-.03+(.012 if g>0 else -.012)),pole=C@A(g*1,.05,.05),fd=C@A(-g*1,-.12,0),palm=C@A(0,.2,-1),curl=.06)
    return P
# ---------------------------------------------------------------- 동적 스트레칭
@mv('whug',(-2.3,-4.0,1.6),(0,0,1.25),['pec','delt'],['back','trap','bi'],5.6,crop=(.80,2.0),margin=.06)
def whug(t,rg):
    h=t%.5*2; top=1 if t<.5 else -1; P=dict(pel=(0,0,.895),prot=R(1),chest=R(K(h,(0,-7),(.08,-7),(.50,9),(.58,9),(.98,-7))),head=R(2),**st(.12)); m=mid(rg,P); S={k:np.array(rg.jo['sh'+k]) for k in 'LR'}
    u=K(h,(0,0),(.06,0),(.50,1),(.58,1),(.97,0))
    for k,g in LR:
        a=math.radians(lerp(-24,112,u)); o=S[k]+A(g*math.cos(a)*.485,-math.sin(a)*.485,.01)+A(g*.02,0,0); H=m+A(-g*.215,-.115-(.035 if g==top else 0),.035+(.035 if g==top else -.045)); v=ease((u-.15)/.85); pa=lerp(a,math.radians(172),v); fa=lerp(a,math.radians(198),v); to=lerp(o,H,v)+A(0,-.10*math.sin(math.pi*v),0)
        P['arm'+k]=dict(to=to,pole=(math.sin(pa)*g,math.cos(pa),lerp(-.55,-.12,v)),fd=(math.cos(fa)*g,-math.sin(fa),.10*v),palm=(-math.sin(fa)*g,-math.cos(fa),0),curl=.08)
    return P
@mv('wside',(-1.2,-4.6,1.3),(0,0,1.1),['obl','lat'],['serr','tri','gmed'],4.6)
def wside(t,rg):
    s=K(t,(0,0),(.04,0),(.22,1),(.29,1),(.50,0),(.54,0),(.72,-1),(.79,-1),(1,0)); P=dict(pel=(-.075*s,0,.888),prot=R(0,5*s),chest=R(0,30*s),head=R(0,27*s))
    for k,g in LR: P['leg'+k]=foot(g*.13,0,yaw=g*8,pole=(g*.15,-1,0))
    return stream(P,P['chest'])
@mv('wfree',(-4.2,-2.6,1.25),(0,0,.8),['lat','delt'],['back','tri','obl'],3.2)
def wfree(t,rg):
    ro=30*math.sin(2*math.pi*(t+.25-.5)); T=R(-16); B=R(74); G=T@R(y=ro)@T.T; P=dict(pel=(0,.20,.845),prot=R(y=ro*.25)@R(56),chest=G@B,head=R(y=ro*.15)@R(56))
    for k,g in LR: P['leg'+k]=foot(g*.17,0,yaw=g*8,pole=(g*.2,-1,0))
    O=rg.solve(dict(P,armL=dict(flex=120,elbow=5),armR=dict(flex=120,elbow=5)))
    for k,g,ph in (('L',1,t+.75),('R',-1,t+.25)):
        off,pol,fd,pm=stroke(ph%1,g); P['arm'+k]=dict(to=rg.jo['sh'+k]+T@off,pole=T@pol,fd=T@fd,palm=T@pm,curl=.05)
    return P
@mv('winch',(-4.4,-2.0,1.35),(0,-.6,.8),['ham','abs'],['delt','calf','pec','serr'],8.4)
def winch(t,rg):
    # 서기 → 손 짚기 → 손으로 걸어 나가 플랭크 → 걸어 돌아와 서기
    dn=K(t,(0,0),(.03,0),(.15,1),(.86,1),(.98,0)); Y0,Y1=-.40,-1.24; n=6; T0,T1,T2,T3=.165,.455,.555,.845; yy=[Y0,Y0]; zz=[0,0]
    def walk(j,u):   # u 0~6 걸음: 왼손이 먼저, 번갈아
        y=0
        for i in range(n):
            if i%2==j:
                w=ease(u-i); L=(Y1-Y0)/3*(1 if 0<i<n-1 else 1); y+=L*w
                if 0<u-i<1: zz[j]=max(zz[j],.05*math.sin(math.pi*(u-i)))
        return Y0+y
    u=0 if t<T0 else (t-T0)/(T1-T0)*n if t<T1 else n if t<T2 else (1-(t-T2)/(T3-T2))*n if t<T3 else 0
    yy=[walk(0,u),walk(1,u)]; c=(yy[0]+yy[1])/2; q=(c-Y0)/(Y1-Y0); r=K(t,(0,0),(.20,0),(.44,40),(.57,40),(.82,0),(1,0)); F=foot(.09,0,r=r); an=F['to']
    L1=(rg.L1+rg.L2)*.985; L2=.55; dl=0; th=math.radians(float(np.interp(q,[0,.35,.7,1],[104,117,112,92]))); bend=lerp(22,2,q); An=A(0,an[1],an[2]); u=ease(dn)
    def body(pl,pit,w):
        ch=pit+bend*.55; P=dict(pel=lerp((0,0,.895),pl,w)+A(0,.06*math.sin(math.pi*w),0),prot=R(lerp(0,pit-bend,w)),chest=R(lerp(0,ch,w)),head=R(lerp(0,lerp(ch+4,ch-14,q),w)))
        for k,g in LR: P['leg'+k]=foot(g*.09,0,r=r,pole=(g*.05,-1,0) if q<.5 else (g*.05,-.6,-.8))
        for j,(k,g) in enumerate(LR):
            fl=A(g*.17,yy[j],.052+zz[j]); hang=A(g*.20,-.10,.775); to=lerp(hang,fl,w)+A(0,-.30*math.sin(math.pi*w),.0); P['arm'+k]=dict(to=to,pole=lerp((g*.4,1,0),(g*.6,1,-.2),w),fd=lerp((0,-.15,-1),(g*.08,-1,0),ease((w-.55)/.45)),palm=lerp((-g,0,0),(0,0,-1),ease((w-.3)/.7)),curl=.04)
        return P
    for _ in range(6):   # 다리 길이·몸통 길이를 지키면서 어깨가 손 위에 오게
        Sh=A(0,c-math.cos(th)*.478,.052+math.sin(th)*.478); d=Sh-An; D_=np.linalg.norm(d); Lm=(L1+L2)*.9985
        if D_>Lm: Sh=An+d/D_*Lm; d=Sh-An; D_=Lm
        e=d/D_; x=(L1*L1-L2*L2+D_*D_)/(2*D_); hh=math.sqrt(max(L1*L1-x*x,0)); nn=np.cross(A(1,0,0),e); nn=nn if nn[2]>0 else -nn; pl=An+e*x+nn*hh; tv=Sh-pl; pt=math.degrees(math.atan2(-tv[1],tv[2]))
        rg.solve(body(pl,pt+dl,1)); av=(rg.jo['shL']+rg.jo['shR'])/2-pl; av[0]=0; L2=np.linalg.norm(av); dl+=((pt-math.degrees(math.atan2(-av[1],av[2]))+180)%360-180)
    return body(pl,pt+dl,u)
@mv('wcat',(-4.4,-1.7,1.2),(0,.0,.42),['back','abs'],['trap','serr','glute'],5.0)
def wcat(t,rg):
    s=K(t,(0,0),(.05,0),(.42,1),(.55,1),(.95,0)); P=dict(pel=(0,.26,.50),prot=R(lerp(104,34,s)),chest=R(lerp(60,112,s)),head=R(lerp(22,142,s)))
    for k,g in LR: P['leg'+k]=dict(to=(g*.09,.665,.066),pole=(0,-.3,-1),fd=(0,1,-.18),fu=(0,-.18,-1)); P['arm'+k]=dict(to=(g*.18,-.165,.052),pole=(g*.6,1,.1),fd=(g*.05,-1,0),palm=(0,0,-1),curl=.02)
    return P
@mv('wthread',(-3.9,-2.6,1.5),(0,0,.5),['obl','back'],['delt','pec','serr'],5.4)
def wthread(t,rg):
    u=K(t,(0,0),(.04,0),(.46,1),(.56,1),(.97,0)); be=lerp(-26,50,u); G=lambda q: R(y=q); P=dict(pel=(0,.26,.50),prot=G(be*.12)@R(87),chest=G(be)@R(84),head=G(be*.9)@R(80))
    for k,g in LR: P['leg'+k]=dict(to=(g*.10,.665,.066),pole=(0,-.3,-1),fd=(0,1,-.18),fu=(0,-.18,-1))
    P['armL']=dict(to=(.16,-.215,.052),pole=(.7,.7,.0),fd=(.05,-1,0),palm=(0,0,-1),curl=.02)
    # 오른팔: 몸 아래(왼쪽) → 옆 아래 → 옆 → 천장
    a=math.radians(lerp(62,-172,u)); dv=nz(A(math.sin(a),-.10-.22*math.sin(math.pi*u),-math.cos(a))); S=mid(rg,P)*0+rg.jo['shR']; ln=min(.985*(rg.A1+rg.A2),(S[2]-.115)/max(-dv[2],.05)); P['armR']=dict(to=S+dv*ln,pole=(0,1,.15),palm=lerp((0,-.2,1),(0,-1,0),u),curl=.04)
    return P
@mv('wlungereach',(-4.1,-2.9,1.35),(0,.2,1.0),['hipflex','quad','glute'],['obl','delt','lat','ham'],6.8)
def wlungereach(t,rg):
    h=t%.5*2; g=1 if t<.5 else -1; bk,fr=('R','L') if g>0 else ('L','R'); a=K(h,(0,0),(.05,0),(.34,1),(.62,1),(.92,0)) if h<1 else 0; s=K(h,(0,0),(.12,0),(.42,1),(.56,1),(.86,0)); r=K(h,(0,0),(.14,0),(.46,1),(.58,1),(.88,0))
    P=dict(pel=lerp((0,0,.895),(0,.25,.525),s)+A(g*.02*a,0,0),prot=R(lerp(0,-3,s)),chest=R(lerp(0,-9,r),g*13*r),head=R(lerp(0,-8,r),g*8*r))
    P['leg'+fr]=foot(g*.105,0,yaw=g*3,pole=(g*.08,-1,0)); P['leg'+bk]=foot(-g*.105,.80*a,.08*math.sin(math.pi*a),r=lerp(0,58,a),yaw=0,pole=(-g*.05,-1,-.35))
    for k,q in LR: u=max(r,0); P['arm'+k]=dict(dir=P['chest']@swingup(u,q,.17,.13) if u>.02 else swingup(u,q,.17,.13),ext=.97,pole=UPPOLE(q,u),palm=(-q,-.05,0),curl=.06)
    return P
@mv('wsweep',(-4.4,-2.1,1.25),(0,0,.85),['ham'],['glute','calf','back'],5.2)
def wsweep(t,rg):
    h=t%.5*2; g=1 if t<.5 else -1; fr,bk=('L','R') if g>0 else ('R','L'); a=K(h,(0,0),(.04,0),(.26,1),(.74,1),(.96,0)); s=K(h,(0,0),(.12,0),(.44,1),(.52,1),(.84,0))
    P=dict(pel=(0,lerp(0,.12,s)-.05*a,lerp(.893,.775,s)-.022*a),prot=R(lerp(0,58,s)),chest=R(lerp(0,72,s)),head=R(lerp(0,50,s)))
    P['leg'+fr]=foot(g*.10,-.30*a,.05*math.sin(math.pi*a),r=-24*a,yaw=g*3,pole=(g*.05,-1,0)); P['leg'+bk]=foot(-g*.10,.04*a,0,yaw=-g*8,pole=(-g*.15,-1,0))
    sw=K(h,(0,0),(.10,-.10),(.26,-.26),(.48,.10),(.70,.42),(.82,.36),(.98,0))
    for k,q in LR: d=swingup(sw,q,.10,.10); P['arm'+k]=dict(dir=d,ext=.97,pole=(q*.5,math.cos(math.pi*sw),-math.sin(math.pi*sw)),palm=A(-q*1,-.3*math.cos(math.pi*sw),.3*math.sin(math.pi*sw)),curl=.06)
    return P
@mv('wlegf',(-4.6,-1.7,1.25),(0,0,.9),['hipflex','ham'],['glute','quad'],2.2,props='railx')
def wlegf(t,rg):
    c=math.cos(2*math.pi*t); fl=18-46*c; P=dict(pel=(.03,.0,.893),prot=R(5*c,1.5),chest=R(3*c),head=R(0))
    P['legL']=foot(.10,0,yaw=4,pole=(.1,-1,0)); P['legR']=dict(flex=fl+5*c,knee=max(10+12*c+36*(1-c*c),2),abd=2,plant=3+17*max(c,0)**2)
    P['armR']=hips(P['pel'],P['prot'],'R'); P['armL']=dict(to=(.415,-.10,1.035),pole=(.5,1,-.3),fd=(.18,-1,-.12),palm=(.1,0,-1),curl=.35); return P
@mv('wlegs',(-1.9,4.4,1.3),(0,0,.9),['gmed','add'],['glute','hipflex'],2.2,props='raily')
def wlegs(t,rg):
    c=math.cos(2*math.pi*t); ab=9+41*c; P=dict(pel=(.055-.012*c,.0,.892),prot=R(3,-4*c),chest=R(5,3*c),head=R(2)); P['legL']=foot(.075,0,yaw=4,pole=(.1,-1,0)); P['legR']=dict(flex=17-3*c,knee=15,abd=ab-4*c,plant=6)
    for k,g in LR: P['arm'+k]=dict(to=(g*.20+.03,-.395,1.035),pole=(g*.8,.9,-.5),fd=(0,-1,-.1),palm=(0,0,-1),curl=.35)
    return P
@mv('wkneehug',(-3.9,-2.9,1.3),(0,0,.95),['glute','calf'],['ham','back'],5.6)
def wkneehug(t,rg):
    h=t%.5*2; s=1 if t<.5 else -1; k1,k2=('L','R') if s>0 else ('R','L'); u=K(h,(0,0),(.05,0),(.36,1),(.66,1),(.94,0)); w=K(h,(0,0),(.12,1),(.84,1),(.97,0)); r=K(h,(0,0),(.30,0),(.46,34),(.60,34),(.76,0),(1,0)); g=s
    F=foot(-g*.085,0,r=r,yaw=-g*4,pole=(-g*.1,-1,0)); P=dict(pel=(-g*.045*w,F['to'][1]*.9-.0,F['to'][2]+.823),prot=R(-4*u,g*2*w),chest=R(2),head=R(0)); P['leg'+k2]=F; H=A(*P['pel'])+P['prot']@A(g*.104,0,0)
    th=nz(A(-g*.06,-.90,.50)); sh=nz(A(0,.36,-1)); Kn=H+th*rg.L1; up=Kn+sh*rg.L2; F0=foot(g*.10,0,yaw=g*5,pole=(g*.1,-1,0)); to=lerp(F0['to'],up,u)+A(0,.10*math.sin(math.pi*u),0); po=lerp((g*.1,-1,0),th,u); P['leg'+k1]=dict(to=to,pole=po,fd=lerp(F0['fd'],(0,-1,-.30),u),fu=lerp(F0['fu'],(0,-.3,1),u),toe=0)
    mid(rg,P); J=dict(rg.jo); kn,an=J['knee'+k1],J['ank'+k1]; sd=nz(an-kn); fv=nz(A(0,-1,0)-sd*A(0,-1,0).dot(sd)); v=ease((u-.45)/.55)
    for k,q in LR:
        hang=J['sh'+k]+A(q*.06,-.10,-.475); ho=kn+sd*(.075+(.03 if q>0 else 0))+fv*(.075+(.022 if q>0 else 0))+A(q*.075,0,0); P['arm'+k]=dict(to=lerp(hang,ho,v)+A(q*.05,-.16,0)*math.sin(math.pi*v),pole=lerp((q*.4,1,-.1),(q*1,.55,-.35),v),fd=lerp((0,-.2,-1),(-q*1,.0,-.05),v),palm=lerp((-q,0,0),-fv,v),curl=lerp(.12,.38,v))
    return P
@mv('wlungetwist',(-3.7,-3.3,1.4),(0,-.35,.95),['hipflex','obl'],['quad','glute','delt','back'],8.0)
def wlungetwist(t,rg):
    h=t%.5*2; g=-1 if t<.5 else 1; fr,bk=('R','L') if g<0 else ('L','R'); a=K(h,(0,0),(.04,0),(.24,1),(.74,1),(.95,0)); s=K(h,(0,0),(.10,0),(.32,1),(.66,1),(.88,0)); z=K(h,(0,0),(.32,0),(.48,1),(.55,1),(.69,0),(1,0)); u=K(h,(0,0),(.08,0),(.32,1),(.68,1),(.90,0))
    pel=lerp((0,0,.895),(0,-.46,.545),s); pel[1]=lerp(0,-.46,max(s,a*.62)); C=R(4*s,0,g*52*z); P=dict(pel=pel,prot=R(3*s,0,g*10*z),chest=C,head=R(0,0,g*46*z)); lift=math.sin(math.pi*a)*.10
    P['leg'+fr]=foot(g*.11,-.90*a,lift,r=-18*math.sin(math.pi*a)); P['leg'+bk]=foot(-g*.11,0,0,r=58*max(s,a*.45),pole=(0,-1,-.4))
    for k,q in LR: b=math.radians(lerp(9,90,u)); P['arm'+k]=dict(dir=C@A(q*math.sin(b),-.10*u,-math.cos(b)),ext=.975,pole=C@lerp((q*.3,1,-.1),(0,.6,-1),u),palm=C@lerp((-q,-.1,0),(0,-.5,-1),u),curl=.05)
    return P
