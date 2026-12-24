from pose import *
from moves_str import mv,MV
PT={}
def low(rg,O):
    """두 발에서 가장 낮은 점"""
    r=[]
    for k in 'LR':
        a=rg.h('foot.'+k); t=rg.h('toe3-1.'+k); M=O['foot.'+k]; N=O[ 'toe3-1.'+k]
        r.append(min(ap(M,A(a[0],.035,0))[2],ap(M,A(t[0],t[1]+.01,0))[2],ap(N,A(t[0],t[1]-.055,.004))[2]))
    return r
def gait(t,rg,flex,knee,plant,lean=6,armA=42,elbow=95,flights=(),hop=.05,abd=2,yaw=5,head=0,arm0=2):
    def body(t):
        P=dict(pel=(0,0,0),prot=R(lean*.7),chest=R(lean),head=R(head)); fl={}
        for k,g,o in (('L',1,0),('R',-1,.5)):
            f=Cy(t+o,*flex); fl[k]=f; P['leg'+k]=dict(flex=f+lean*.7,knee=max(Cy(t+o,*knee),2),plant=Cy(t+o,*plant),abd=abd)
        d=(fl['L']-fl['R'])/90; y=yaw*d; P['prot']=R(lean*.7,0,-y); P['chest']=R(lean,0,y*.9)
        for k,g in (('L',1),('R',-1)):
            a=-g*d*armA+arm0; P['arm'+k]=dict(flex=a+lean,abd=13,elbow=elbow+(a*.30 if a>0 else a*.25),rot=8,curl=(.7,.85,.6))
        return P
    P=body(t); O=rg.solve(P); l=low(rg,O)
    for k,z in zip('LR',l):   # 바닥에 닿은 발은 발가락을 바닥에 평평하게
        M=O['foot.'+k][:3,:3]; pit=math.degrees(math.asin(np.clip(-(M@A(0,-1,0))[2],-1,1))); P['leg'+k]['toe']=np.clip(pit,0,55)*np.clip(1-(z-min(l))/.05,0,1)
    O=rg.solve(P); z0=-min(low(rg,O)); z=z0
    for a,b,h in flights:
        for s in (-1,0,1):
            if a+s<t<b+s:
                u=(t-a-s)/(b-a); za=-min(low(rg,rg.solve(body(a%1)))); zb=-min(low(rg,rg.solve(body(b%1)))); z=max(z0+.012*math.sin(math.pi*u),za+(zb-za)*u+4*h*u*(1-u))
    P['pel']=(0,0,z); return P
def slide(n):
    def f(t,rg,O,P,pr):
        for i,o in enumerate(pr['d']): o.location[1]=(i//2-4)*.9+(t*n*.9)%.9
    return f
CAM=(-4.6,-2.1,1.25)
@mv('askip',CAM,(0,0,.9),[],[],1.5,props='dashes',fix=slide(1),rev=2)
def askip(t,rg): return gait(t,rg,[(0,92),(.10,80),(.24,10),(.40,-6),(.55,-6),(.68,2),(.82,48),(.92,84)],[(0,98),(.10,88),(.24,14),(.40,10),(.55,8),(.68,26),(.82,80),(.92,98)],[(0,-8),(.12,-6),(.24,8),(.36,10),(.5,34),(.62,14),(.75,10),(.88,-6)],lean=4,flights=((-.10,.10,.075),(.40,.60,.075)))
@mv('bskip',CAM,(0,0,.9),[],[],1.7,props='dashes',fix=slide(1),rev=2)
def bskip(t,rg): return gait(t,rg,[(0,88),(.07,84),(.14,66),(.25,16),(.40,-6),(.55,-6),(.68,2),(.82,48),(.93,86)],[(0,72),(.07,26),(.14,8),(.25,8),(.40,10),(.55,8),(.68,26),(.82,82),(.93,98)],[(0,-8),(.14,-10),(.25,4),(.36,10),(.5,34),(.62,14),(.75,10),(.88,-6)],lean=3,flights=((-.10,.10,.07),(.40,.60,.07)))
@mv('highknee',CAM,(0,0,.9),[],[],1.0,props='dashes',fix=slide(1),rev=3)
def highknee(t,rg): return gait(t,rg,[(0,94),(.12,72),(.26,14),(.40,-4),(.52,-10),(.64,8),(.78,52),(.90,86)],[(0,100),(.12,78),(.26,16),(.40,14),(.52,14),(.64,60),(.78,102),(.90,108)],[(0,-4),(.14,-2),(.26,14),(.38,14),(.50,36),(.62,26),(.76,8),(.90,-2)],lean=4,flights=((.02,.24,.035),(.52,.74,.035)),armA=46)
@mv('buttkick',CAM,(0,0,.9),[],[],1.0,props='dashes',fix=slide(1),rev=3)
def buttkick(t,rg): return gait(t,rg,[(0,6),(.12,16),(.27,14),(.40,2),(.52,-10),(.66,-10),(.80,-4),(.90,0)],[(0,136),(.12,92),(.27,16),(.40,14),(.52,16),(.66,72),(.80,122),(.90,140)],[(0,18),(.14,8),(.27,10),(.38,12),(.50,36),(.62,34),(.76,26),(.90,20)],lean=6,flights=((.04,.25,.035),(.54,.75,.035)),armA=34)
@mv('bounding',CAM,(0,0,1.0),[],[],1.9,props='dashes',fix=slide(4),rev=2)
def bounding(t,rg): return gait(t,rg,[(0,74),(.10,58),(.20,30),(.30,4),(.40,-26),(.50,-32),(.62,-12),(.75,36),(.88,72)],[(0,72),(.10,42),(.20,16),(.30,26),(.40,8),(.50,30),(.62,82),(.75,106),(.88,94)],[(0,-4),(.10,-8),(.20,4),(.30,6),(.40,38),(.50,40),(.62,28),(.75,10),(.88,-2)],lean=7,flights=((.40,.70,.17),(-.10,.20,.17)),armA=52,elbow=88,yaw=8)
def slidex(n):
    def f(t,rg,O,P,pr):
        for i,o in enumerate(pr['d']): o.location[0]=(i//2-4)*.9-(t*n*.9)%.9
    return f
@mv('carioca',(-1.1,-4.9,1.35),(0,0,.9),[],[],2.6,props='dashx',fix=slidex(1),rev=2)
def carioca(t,rg):
    # 화면 오른쪽(왼발 쪽)으로 이동: 오른발이 앞 → 왼발 옆 → 오른발이 뒤 → 왼발 옆
    st=.225
    def leg(t,ev):  # ev: [(착지시각, x, y)] 두 번
        for i,(a,x,y) in enumerate(ev):
            for s in (0,1):
                u=t-a+s
                if 0<=u<.30: v=u/.30; return A(x-.9*u,y),0,v,i
        for i,(a,x,y) in enumerate(ev):
            j=(i+1)%2; b,xb,yb=ev[j]; e=a+.30; L=(b-e)%1
            for s in (0,1):
                u=t-e+s
                if 0<=u<L: v=u/L; w=v*v*(3-2*v); return A(x-.27,y)*(1-w)+A(xb,yb)*w,math.sin(math.pi*v)**2,v,i
    eR=[(0,.20,-.17),(.5,.17,.19)]; eL=[(.25,.25,.0),(.75,.25,.0)]
    q,hR,vR,iR=leg(t,eR); p,hL,vL,iL=leg(t,eL)
    y=30*math.cos(2*math.pi*(t-.04)); bob=.018*math.cos(4*math.pi*(t-.13)*1.0)
    P=dict(pel=(0,.0,.872+bob),prot=R(5,0,y),chest=R(4,0,-y*.12),head=R(0))
    lift=.26 if iR==1 else .10
    P['legR']=foot(q[0],q[1],hR*lift,r=18+16*hR,yaw=y*.75,pole=(math.sin(math.radians(y))*.7-.05,-1,0)); P['legL']=foot(p[0],p[1],hL*.09,r=18+12*hL,yaw=y*.55+4,pole=(math.sin(math.radians(y))*.6+.08,-1,0))
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(dir=(g*1,-.22+g*.10*math.cos(2*math.pi*t),-.18),ext=.95,pole=(g*.1,.5,-1),palm=(0,0,-1),curl=.2)
    return P
