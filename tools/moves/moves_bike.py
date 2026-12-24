from pose import *
from moves_str import mv,MV
import scene as S
from propset import BB,CR
CB=(-4.7,-1.5,1.35); LK=(0,-.05,.75)
def crank(t,rg,O,P,pr):
    for k in 'RL':
        if k in pr:
            a=P['phi'][k]; M=np.eye(4); M[:3,:3]=rot((1,0,0),math.degrees(a)); M[:3,3]=BB+A(-.066 if k=='R' else .066,0,0); S.put(pr[k],M)
def ride(t,rg,lean=47,one=False,ank=12,amp=9,rock=1.2,drop=0):
    ph=2*math.pi*t; hip=BB+A(0,.215,.725)
    P=dict(pel=hip,prot=R(lean*.62,rock*math.sin(ph),0),chest=R(lean+4),head=R(lean*.42),sp=(.15,.4,.65,.88,1)); P['phi']=dict(R=ph,L=ph+math.pi)
    for k,g in (('L',1),('R',-1)):
        a=P['phi'][k]
        if one and k=='L':
            P['legL']=dict(to=(.20,BB[1]+.44,.38+.075),fd=(.1,-1,0),fu=(0,0,1),pole=(.35,-1,-.1),toe=0); continue
        ped=BB+A(g*.151,-CR*math.sin(a),CR*math.cos(a)); r=ank+amp*math.sin(a-math.pi*1.05)*1.0+6*math.cos(a)
        F=R(x=r); ball=ped+A(0,0,.030); b=A(0,-.120,-.040); P['leg'+k]=dict(to=ball-F@b,fd=F@A(0,-1,0),fu=F@A(0,0,1),toe=4,pole=(g*.05,-1,.2))
    for k,g in (('L',1),('R',-1)): P['arm'+k]=dict(to=BB+A(g*.19,-.485,.690),pole=(g*.5,.4,-1),fd=(-g*.02,-1,-.10),palm=(-g*.55,0,-1),curl=(.45,.75,.4))
    return P
@mv('oneleg',CB,LK,[],[],1.7,props='bikeR',fix=crank,rev=3)
def oneleg(t,rg): return ride(t,rg,one=True)
@mv('spinup',CB,LK,[],[],1.0,props='bike',fix=crank,revs=('up',5.2,6))
def spinup(t,rg): return ride(t,rg,ank=16,amp=6)
@mv('lowcad',CB,LK,[],[],2.6,props='bike',fix=crank,rev=2)
def lowcad(t,rg): return ride(t,rg,lean=52,ank=8,amp=11)
@mv('scrape',CB,LK,[],[],2.2,props='bikeA',fix=crank,rev=2)
def scrape(t,rg): return ride(t,rg,ank=13,amp=15)
@mv('ladder',CB,LK,[],[],1.0,props='bike',fix=crank,revs=('step',6.0,6))
def ladder(t,rg): return ride(t,rg,ank=14,amp=8)
