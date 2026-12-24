from pose import *
from moves_str import mv,MV
W=1.0; CS=(-4.6,-1.3,2.35); LS=(0,0,W)
def arm(ph,g,sh_up=0,drag=False,fist=False):
    """팔 한 바퀴. ph 0=앞으로 뻗음 → 물 잡기 → 당기기 → 밀기(.55) → 되돌리기 → 1"""
    off=Cy(ph,(0,(.00,.500,-.02)),(.10,(.01,.485,-.09)),(.22,(.05,.36,-.29)),(.35,(.02,.09,-.41)),(.47,(.02,-.22,-.37)),(.56,(.05,-.42,-.16)),(.66,(.17,-.34,.05)),(.77,(.24,-.06,.13)),(.88,(.15,.28,.13)),(.95,(.05,.44,.05)))
    pol=Cy(ph,(0,(.7,-.1,.5)),(.10,(.8,.0,.6)),(.22,(1,.1,.55)),(.35,(1,-.1,.3)),(.47,(.9,.2,.3)),(.56,(.7,.1,.8)),(.66,(.5,.0,1.2)),(.77,(.5,.2,1.3)),(.88,(.5,.1,1.2)),(.95,(.6,.0,.9)))
    fd=Cy(ph,(0,(0,1,-.05)),(.10,(0,1,-.35)),(.22,(0,.45,-1)),(.35,(0,.0,-1)),(.47,(0,-.25,-1)),(.56,(0,-.9,-.6)),(.66,(0,-.35,-1)),(.77,(0,.35,-.95)),(.88,(0,.9,-.55)),(.95,(0,1,-.25)))
    pm=Cy(ph,(0,(0,-.05,-1)),(.10,(0,-.4,-1)),(.22,(0,-1,-.4)),(.35,(0,-1,.0)),(.47,(0,-1,.2)),(.56,(-.4,-.6,.8)),(.66,(-.4,-.8,.4)),(.77,(-.3,-1,-.2)),(.88,(0,-.6,-1)),(.95,(0,-.25,-1)))
    f=lambda v: A(g*v[0],-v[1],v[2]); return f(off),f(pol),f(fd),f(pm)
def swim(t,rg,phR,phL,roll,kicks,fist=False,drag=False,tilt=2.5,dz=-.115,head=None):
    B=R(90-tilt); G=R(y=roll); br=.004*math.sin(4*math.pi*t)
    P=dict(pel=(0,.10,W+dz+br),prot=R(y=roll*.72)@B,chest=G@R(90-tilt-5),head=(R(y=roll*.12)@R(74)) if head is None else head)
    for k,g,o in (('L',1,0),('R',-1,.5)):
        a=2*math.pi*(kicks*t+o); P['leg'+k]=dict(flex=6+6*math.sin(a),knee=8-7*math.sin(a+.9),plant=50,abd=1.5)
    O=rg.solve(dict(P,armL=dict(flex=170,elbow=1),armR=dict(flex=170,elbow=1)))
    for k,g,ph in (('L',1,phL),('R',-1,phR)):
        off,pol,fd,pm=arm(ph%1,g); S0=rg.jo['sh'+k]; T=S0+off
        if drag and .58<ph%1<.94:
            w=min((ph%1-.58)/.08,(.94-ph%1)/.08,1); T[2]=T[2]*(1-w)+(W+.165)*w; T[0]-=g*.02*w; fd=fd*(1-w)+A(0,-.18,-1)*w; pol=pol+A(0,0,.6)*w
        P['arm'+k]=dict(to=T,pole=pol,fd=fd,palm=pm,curl=(1,1,.8) if fist else .06)
    return P
def wav(t,rg,O,P,pr):
    # 4D 무늬를 원을 따라 돌려서 처음과 끝이 이어지게. 물은 뒤로(+Y) 흘러요: 두 무늬를 섞지 않고 살살 일렁이기만
    nt=pr['w'].node_tree; nt.nodes['vo'].inputs['W'].default_value=.9*math.sin(2*math.pi*t); nt.nodes['mv'].inputs['Location'].default_value=(.12*math.cos(2*math.pi*t),.18*math.sin(2*math.pi*t),0)
KW=dict(props='water',fix=wav,ground=False,fov=24)
@mv('fingertip',CS,LS,[],[],3.6,**KW)
def fingertip(t,rg): return swim(t,rg,t+.25,t+.75,38*math.sin(2*math.pi*(t+.25-.5)),6,drag=True)
@mv('fist',CS,LS,[],[],3.4,**KW)
def fist(t,rg): return swim(t,rg,t+.25,t+.75,34*math.sin(2*math.pi*(t+.25-.5)),6,fist=True)
def half(u): return ease(u) if False else u
@mv('catchup',CS,LS,[],[],4.6,**KW)
def catchup(t,rg):
    r=min(t/.46,1) if t<.5 else 0; l=min((t-.5)/.46,1) if t>=.5 else 0
    ro=(-math.sin(2*math.pi*r)*30 if 0<r<1 else 0)+(math.sin(2*math.pi*l)*30 if 0<l<1 else 0)
    return swim(t,rg,r,l,ro,9)
@mv('onearm',CS,LS,[],[],3.0,rev=2,**KW)
def onearm(t,rg): u=min(t/.92,1); return swim(t,rg,u,0,-math.sin(2*math.pi*u)*32-4,6)
def switch(t,rg,ang,kicks,glide):
    # 0~glide: 오른쪽 아래로 옆으로 누워 글라이딩(오른팔 앞) → 스트로크 한 번 → 반대쪽
    h=t%.5; g=glide/2; u=0 if h<g else ease((h-g)/(.5-g)); a=0+.575*u; b=.575+.425*u; s=1 if t<.5 else -1
    roll=-ang*s*(1-2*u); R_,L_=(a,b) if t<.5 else (b,a); return swim(t,rg,R_,L_,roll,kicks,tilt=2,dz=-.10)
@mv('sixkick',CS,LS,[],[],6.4,**KW)
def sixkick(t,rg): return switch(t,rg,72,8,.74)
@mv('tenkick',CS,LS,[],[],7.2,**KW)
def tenkick(t,rg): return switch(t,rg,48,12,.80)
