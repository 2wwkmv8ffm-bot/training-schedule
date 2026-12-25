import scene as S, numpy as np
def F(o): o['frame']=1; return o
def step15(): return dict(b=S.box((0,-.30,.075),(.62,.40,.15),S.GREY()))
def box40(): return dict(b=F(S.box((0,-.50,.20),(.62,.42,.40),S.GREY())))
def dbs(): return dict(L=S.dumbbell('dbL'),R=S.dumbbell('dbR'))
def bench(y=.62,h=.42):
    o=[F(S.box((0,y,h-.045),(.95,.30,.09),S.PAD(),.03))]
    for x in (-.36,.36): o+=[S.tube((x,y-.10,.02),(x,y+.0,h-.09),.018,S.METAL()),S.tube((x,y+.10,.02),(x,y-.0,h-.09),.018,S.METAL())]
    return o
def bulg(): bench(.66,.44); return dbs()
def bar():
    z=2.03; F(S.tube((-.78,0,z),(.78,0,z),.017,S.METAL()))
    for x in (-.78,.78): S.tube((x,0,0),(x,0,z+.05),.03,S.GREY()); S.box((x,0,.02),(.10,.7,.04),S.GREY())
    return {}
def plates():
    r={}
    for x in (-.13,.13): S.tube((x,-.56,0),(x,-.56,.045),.115,S.DARK(),64); S.tube((x,-.56,.044),(x,-.56,.050),.05,S.METAL(),48)
    return r
def dashes():
    return dict(d=[S.box((x,i*.9,.002),(.045,.36,.004),S.GREY(),.001) for i in range(-4,5) for x in (-.62,.62)])
def dashx():
    return dict(d=[S.box((i*.9,y,.002),(.36,.045,.004),S.GREY(),.001) for i in range(-4,5) for y in (-.62,.62)])
import math
BB=np.array([0,.02,.315]); CR=.17
def bike(arc=False,rest=False):
    M,D,G=S.METAL(),S.DARK(),S.GREY(); b=BB; T=lambda a,c,r,m: F(S.tube(tuple(a),tuple(c),r,m))
    P=lambda y,z,x=0: np.array([x,b[1]+y,b[2]+z])
    seat=P(.185,.60); top=P(.165,.53); headt=P(-.40,.56); headb=P(-.425,.44); ra=P(.42,.025); fa=P(-.62,.025)
    T(P(0,0),seat,.019,M); T(top,headt,.018,M); T(P(0,0),headb,.022,M); T(headt,headb,.022,M)
    for x in (-.055,.055):
        T(P(0,0,x*.5),ra+[x,0,0],.010,M); T(top+[x*.3,0,0],ra+[x,0,0],.009,M); T(headb+[x*.6,0,0],fa+[x*.8,0,0],.011,M)
    F(S.box(tuple(P(.20,.625)),(.13,.26,.04),D,.018)); T(headt,P(-.47,.60),.014,D); T(P(-.47,.60,-.20),P(-.47,.60,.20),.014,D)
    for x in (-.19,.19): T(P(-.47,.60,x),P(-.56,.615,x),.015,D); T(P(-.56,.615,x),P(-.575,.52,x),.014,D); T(P(-.575,.52,x),P(-.46,.47,x),.014,D)
    for c in (ra,fa):
        F(S.ring(tuple(c),.325,.014,D)); S.ring(tuple(c),.306,.007,M); T(c-[.035,0,0],c+[.035,0,0],.018,M)
        for a in range(12):
            q=math.radians(a*30); S.tube(tuple(c),tuple(c+[0,.30*math.cos(q),.30*math.sin(q)]),.0016,M,6)
    # 트레이너 받침
    for x in (-.24,.24): T(ra+[x*.35,0,0],(x,ra[1]+.10,.02),.014,G); T((x,ra[1]-.16,.018),(x,ra[1]+.22,.018),.015,G)
    T((-.24,ra[1]+.10,.02),(.24,ra[1]+.10,.02),.014,G); F(S.box((0,fa[1],.012),(.18,.34,.024),D,.01))
    S.tube(tuple(P(0,0,-.060)),tuple(P(0,0,-.052)),.085,D,48)
    cr=S.group([S.tube((0,0,0),(0,0,CR),.013,M),S.tube((0,0,CR),(-.075,0,CR),.007,D),S.box((-.085,0,CR),(.085,.075,.016),D,.004)],'crR')
    cl=S.group([S.tube((0,0,0),(0,0,CR),.013,M),S.tube((0,0,CR),(.075,0,CR),.007,D),S.box((.085,0,CR),(.085,.075,.016),D,.004)],'crL')
    r=dict(R=cr,L=cl)
    if rest: F(S.box((.21,ra[1]+.05,.19),(.24,.30,.38),G))
    if arc:
        import bpy
        m=bpy.data.materials.new('arc'); m.use_nodes=True; n=m.node_tree.nodes['Principled BSDF']; n.inputs['Emission Color'].default_value=(1,1,1,1); n.inputs['Emission Strength'].default_value=.75; n.inputs['Base Color'].default_value=(.8,.8,.8,1)
        cu=bpy.data.curves.new('arc','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0095; cu.use_fill_caps=True; sp=cu.splines.new('POLY'); A=np.linspace(270,358,30); sp.points.add(29)
        for i,a in enumerate(A): q=math.radians(a); sp.points[i].co=(-.15,b[1]-math.sin(q)*.265,b[2]+math.cos(q)*.265,1)
        o=bpy.data.objects.new('arc',cu); bpy.context.collection.objects.link(o); cu.materials.append(m)
        q=math.radians(358); bpy.ops.mesh.primitive_cone_add(radius1=.026,depth=.055,location=(-.15,b[1]-math.sin(q)*.265-.02,b[2]+math.cos(q)*.265),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(m)
    return r
def bikeA(): return bike(True)
def bikeR(): return bike(False,True)
W=1.0
def water():
    """물: 위에서 보면 살짝 푸르고, 잔물결 무늬가 보이는 면. 가장자리는 스르르 사라져요"""
    import bpy
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-.05,W)); o=bpy.context.object; o.scale=(2.9,4.3,1); m=bpy.data.materials.get('water')
    if not m:
        m=bpy.data.materials.new('water'); m.use_nodes=True; nt=m.node_tree; L=nt.links.new; b=nt.nodes['Principled BSDF']; N=lambda t,**k: _n(nt,t,k)
        b.inputs['Roughness'].default_value=.5; b.inputs['Specular IOR Level'].default_value=0; b.inputs['Base Color'].default_value=(.02,.10,.20,1)
        tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.name='mv'; mp.inputs['Scale'].default_value=(2.9,4.3,1); L(tc.outputs['Generated'],mp.inputs[0])
        nz=N('ShaderNodeTexNoise'); nz.noise_dimensions='4D'; nz.name='vo'; nz.inputs['Scale'].default_value=2.6; nz.inputs['Detail'].default_value=.6; nz.inputs['Distortion'].default_value=.9; L(mp.outputs[0],nz.inputs['Vector'])
        sb=N('ShaderNodeMath'); sb.operation='SUBTRACT'; sb.inputs[1].default_value=.5; L(nz.outputs[0],sb.inputs[0]); ab=N('ShaderNodeMath'); ab.operation='ABSOLUTE'; L(sb.outputs[0],ab.inputs[0])
        r=N('ShaderNodeMapRange'); r.inputs[1].default_value=0; r.inputs[2].default_value=.055; r.inputs[3].default_value=1; r.inputs[4].default_value=0; r.interpolation_type='SMOOTHSTEP'; L(ab.outputs[0],r.inputs[0])
        em=N('ShaderNodeVectorMath'); em.operation='SCALE'; em.inputs[0].default_value=(.13,.33,.56); L(r.outputs[0],em.inputs['Scale']); L(em.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.42
        bp=N('ShaderNodeBump'); bp.inputs['Distance'].default_value=.03; bp.inputs['Strength'].default_value=.4; L(nz.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
        m2=N('ShaderNodeMapping'); m2.inputs['Location'].default_value=(-1,-1,0); m2.inputs['Scale'].default_value=(2,2,0); L(tc.outputs['Generated'],m2.inputs[0]); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'; L(m2.outputs[0],ln.inputs[0])
        rm=N('ShaderNodeMapRange'); rm.interpolation_type='SMOOTHSTEP'; rm.inputs[1].default_value=.45; rm.inputs[2].default_value=1.0; rm.inputs[3].default_value=1; rm.inputs[4].default_value=0; L(ln.outputs['Value'],rm.inputs[0])
        a1=N('ShaderNodeMath'); a1.operation='MULTIPLY_ADD'; a1.inputs[1].default_value=.22; a1.inputs[2].default_value=.42; L(r.outputs[0],a1.inputs[0]); a2=N('ShaderNodeMath'); a2.operation='MULTIPLY'; L(a1.outputs[0],a2.inputs[0]); L(rm.outputs[0],a2.inputs[1]); L(a2.outputs[0],b.inputs['Alpha'])
    o.data.materials.append(m); return dict(w=m)
def _n(nt,t,k):
    n=nt.nodes.new(t)
    for a,v in k.items(): setattr(n,a,v)
    return n

def roll():
    """폼롤러: 지름 14cm, 길이 45cm. 홈이 있어서 구르는 게 보여요 (길이 방향 X)"""
    o=[F(S.tube((-.225,0,0),(.225,0,0),.066,S.GREY(),64)),S.tube((-.227,0,0),(.227,0,0),.040,S.DARK(),48)]
    for i in range(12):
        q=math.radians(i*30)
        for j in range(5): x=-.18+j*.09; o.append(S.box((x,.0655*math.cos(q),.0655*math.sin(q)),(.066,.020,.010),S.GREY(),.003)); o[-1].rotation_euler=(q-math.pi/2,0,0)
    return dict(r=S.group(o,'r'))

def _rail(P):
    """잡고 서는 난간"""
    P=[np.array(q,float) for q in P]; S.tube(tuple(P[0]),tuple(P[1]),.019,S.METAL())
    for q in (P[0]*.93+P[1]*.07,P[0]*.07+P[1]*.93): S.tube((q[0],q[1],0),tuple(q),.016,S.METAL()); S.tube((q[0],q[1],0),(q[0],q[1],.014),.07,S.DARK(),40)
    return {}
def railx(): return _rail([(.44,-.80,1.0),(.44,.62,1.0)])
def raily(): return _rail([(-.70,-.44,1.0),(.76,-.44,1.0)])
