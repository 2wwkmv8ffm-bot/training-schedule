import bpy, math, numpy as np
from mathutils import Matrix, Vector
import body as B, muscle as M
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.use_denoising=True
    try: s.cycles.denoiser='OPENIMAGEDENOISE'
    except Exception: pass
    s.cycles.max_bounces=3; s.cycles.diffuse_bounces=2; s.cycles.glossy_bounces=2; s.cycles.use_adaptive_sampling=True
    s.render.use_persistent_data=True; s.render.film_transparent=True
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    return s
def person(sex='male'):
    m=B.load(sex); v=m['v']
    me=bpy.data.meshes.new('body'); me.from_pydata([tuple(p) for p in v],[],m['f']); me.update()
    ob=bpy.data.objects.new('body',me); bpy.context.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth=True
    # 근육 굴곡 과장: 매끈하게 만든 표면과의 차이를 키움
    nb=[[] for _ in v]
    for e in me.edges: a,b=e.vertices; nb[a].append(b); nb[b].append(a)
    mx=max(len(x) for x in nb); idx=np.array([x+[i]*(mx-len(x)) for i,x in enumerate(nb)]); cnt=np.array([len(x) for x in nb])[:,None]
    def sm(a,n,l=.5):
        for _ in range(n): a=a+l*((a[idx].sum(1)-a*(mx-cnt))/cnt-a)
        return a
    s=sm(v.copy(),14); d=v-s
    J=m['bones']; hz=J['neck02']['head'][2]; hand=np.zeros(len(v))
    for b,l in m['w'].items():
        if any(k in b for k in ('wrist','finger','metacarpal','toe','foot')):
            for i,x in l: hand[i]+=x
    k=np.clip((hz-v[:,2])/.05,0,1)*np.clip(1-hand,0,1)
    for i in m['eye']: k[i]=0
    vv=v+d*(k[:,None]*M.EXAG)
    m['v0']=v; m['v']=vv; me.vertices.foreach_set('co',vv.ravel()); me.update()
    e=np.zeros(len(v)); e[list(m['eye'])]=1; me.attributes.new('eye','FLOAT','POINT').data.foreach_set('value',e)
    uv=me.uv_layers.new(name='uv'); uv.data.foreach_set('uv',np.array([m['uv'][t] for f in m['ft'] for t in f]).ravel())
    m['sex']=sex; m['tx']=M.build(m,sex,f'cache_{sex}.npz')
    # 뼈대
    ar=bpy.data.armatures.new('rig'); ao=bpy.data.objects.new('rig',ar); bpy.context.collection.objects.link(ao)
    bpy.context.view_layer.objects.active=ao; ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for k_,b in J.items():
        e_=ar.edit_bones.new(k_); e_.head=b['head']; t=b['tail']; e_.tail=t if np.linalg.norm(t-b['head'])>1e-4 else b['head']+np.array([0,0,.01])
    for k_,b in J.items():
        if b['parent']: ar.edit_bones[k_].parent=ar.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    m['w']=reweight(m,idx,cnt,mx)
    for b,l in m['w'].items():
        g=ob.vertex_groups.new(name=b)
        for i,x in l: g.add([i],x,'REPLACE')
    md=ob.modifiers.new('arm','ARMATURE'); md.object=ao; md.use_deform_preserve_volume=False
    cs=ob.modifiers.new('cs','CORRECTIVE_SMOOTH'); cs.factor=.5; cs.iterations=8; cs.smooth_type='SIMPLE'; cs.use_only_smooth=False; cs.rest_source='ORCO'
    sd=ob.modifiers.new('sub','SUBSURF'); sd.levels=1; sd.render_levels=1
    m['ob']=ob; m['rig']=ao; m['mat']=skin(m); me.materials.append(m['mat'])
    m['order']=[]; 
    def walk(p):
        for k_,b in J.items():
            if b['parent']==p: m['order'].append(k_); walk(k_)
    walk(None)
    m['rest']={k_:np.array(ar.bones[k_].matrix_local) for k_ in J}
    return m
def image(name,a,rgb=False):
    im=bpy.data.images.get(name) or bpy.data.images.new(name,a.shape[1],a.shape[0],float_buffer=True,is_data=True)
    b=np.ones(a.shape[:2]+(4,),np.float32); b[...,:3]=a if a.ndim==3 else a[...,None]; im.pixels.foreach_set(b.ravel()); im.update(); return im
def reweight(m,idx,cnt,mx):
    """어깨·고관절 가중치를 넓고 부드럽게 다시 나눠서 팔·다리를 크게 움직여도 접히지 않게"""
    J=m['bones']; names=list(m['w']); n=len(m['v']); W=np.zeros((n,len(names)),np.float32); ix={b:i for i,b in enumerate(names)}
    for b,l in m['w'].items():
        for i,x in l: W[i,ix[b]]=x
    W/=np.maximum(W.sum(1,keepdims=True),1e-6); v=m['v0']; nbm=np.zeros(n)
    for k in 'LR':
        S0=J['upperarm01.'+k]['head']; E0=J['lowerarm01.'+k]['head']; d=(E0-S0)/np.linalg.norm(E0-S0); t=(v-S0)@d
        sg=1 if k=='L' else -1; lat=(v[:,0]-S0[0])*sg
        f=np.clip((lat+.035)/.07,0,1); f=f*f*(3-2*f); a,b,c=ix['shoulder01.'+k],ix['upperarm01.'+k],ix['upperarm02.'+k]
        mv=W[:,a]*f*.85; W[:,a]-=mv; W[:,b]+=mv
        r=np.linalg.norm(v-(S0+d*.01),axis=1); nbm=np.maximum(nbm,np.clip((RR-r)/(RR*.45),0,1))
        H0=J['upperleg01.'+k]['head']; r=np.linalg.norm((v-(H0+np.array([0,0,-.01])))*np.array([1,1,.9]),axis=1); nbm=np.maximum(nbm,np.clip((.17-r)/.07,0,1)*.45)
    nbm=nbm[:,None]
    for _ in range(WS):
        Q=(W[idx].sum(1)-W*(mx-cnt))/cnt; W=W+.6*nbm*(Q-W)
    W[W<.004]=0; W/=np.maximum(W.sum(1,keepdims=True),1e-6)
    return {b:[(int(i),float(W[i,j])) for i in np.nonzero(W[:,j])[0]] for b,j in ix.items()}
WS=60; RR=.22
HLN=[0]
def sidemap(m):
    if 'sd' not in m:
        from scipy import ndimage as nd
        P,ok=M.raster(m['v'],m['f'][:m['nbody']],m['ft'][:m['nbody']],m['uv'],M.N); ind=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); m['sd']=P[...,0][ind[0],ind[1]]
    return m['sd']
def highlight(m,main,sec=(),only=None):
    tx=m['tx']; a=M.mask(tx,main); b=M.mask(tx,sec); b=np.clip(b-a,0,1)
    if only: k=(sidemap(m)>0) if only=='L' else (sidemap(m)<0); a=a*k; b=b*k
    for im in [i for i in bpy.data.images if i.name.startswith(m['sex']+'_hl')]:
        if im.users==0 or im.name!=m['hln'].image.name: bpy.data.images.remove(im)
    old=m['hln'].image; HLN[0]+=1; m['hln'].image=image(f"{m['sex']}_hl{HLN[0]}",np.stack([a,b,np.zeros_like(a)],-1)); bpy.data.images.remove(old)
def setpose(m,D):
    """D: 뼈 이름 → 4x4 (쉬는 자세 → 지금 자세, 월드)"""
    pb=m['rig'].pose.bones; I=np.eye(4)
    for k in m['order']:
        p=m['bones'][k]['parent']; Dp=D.get(p,I) if p else I
        if k not in D: D[k]=Dp
        R=m['rest'][k]; pb[k].matrix_basis=Matrix(np.linalg.inv(R)@np.linalg.inv(Dp)@D[k]@R)
def node(nt,t,**kw):
    n=nt.nodes.new(t)
    for k,v in kw.items():
        if k.startswith('i_'): n.inputs[k[2:].replace('_',' ')].default_value=v
        else: setattr(n,k,v)
    return n
BUMP=.0085; HL=(.03,.27,1.0,1); HL2=(.20,.42,.92,1)
def skin(m):
    tx=m['tx']; sx=m['sex']; mt=bpy.data.materials.new('skin'); mt.use_nodes=True; nt=mt.node_tree; nt.nodes.clear(); L=nt.links.new
    out=node(nt,'ShaderNodeOutputMaterial'); bs=node(nt,'ShaderNodeBsdfPrincipled'); L(bs.outputs[0],out.inputs[0])
    A=node(nt,'ShaderNodeTexImage',image=image(sx+'_a',np.stack([tx['base'],tx['h']*.5+.4,tx['grv']],-1)),interpolation='Cubic')
    C=node(nt,'ShaderNodeTexImage',image=image(sx+'_c',np.stack([tx['cloth'],tx['hair'],np.zeros_like(tx['hair'])],-1)))
    Hh=node(nt,'ShaderNodeTexImage',image=image(sx+'_hl',np.zeros((M.N,M.N,3),np.float32)))
    m['hln']=Hh
    sA,sC,sH=[node(nt,'ShaderNodeSeparateColor') for _ in range(3)]
    for t,x in ((A,sA),(C,sC),(Hh,sH)): L(t.outputs[0],x.inputs[0])
    def mixc(fac,a,b,mode='MIX'):
        x=node(nt,'ShaderNodeMix',data_type='RGBA',blend_type=mode)
        L(fac,x.inputs[0]) if hasattr(fac,'links') else setattr(x.inputs[0],'default_value',fac)
        for q,i in ((a,6),(b,7)): L(q,x.inputs[i]) if hasattr(q,'links') else setattr(x.inputs[i],'default_value',q)
        return x.outputs[2]
    comb=node(nt,'ShaderNodeCombineColor'); [L(sA.outputs[0],comb.inputs[k]) for k in range(3)]; base=comb.outputs[0]
    cl=node(nt,'ShaderNodeMath',operation='MULTIPLY'); L(sC.outputs[0],cl.inputs[0]); cl.inputs[1].default_value=.965
    dark=mixc(cl.outputs[0],base,(.014,.015,.018,1))
    lit=mixc(1.0,base,HL,'MULTIPLY'); lit=mixc(.35,lit,HL); lit2=mixc(1.0,base,HL2,'MULTIPLY')
    c=mixc(sH.outputs[1],dark,lit2); c=mixc(sH.outputs[0],c,lit)
    c=mixc(sC.outputs[1],c,(.012,.012,.014,1)); ey=node(nt,'ShaderNodeAttribute',attribute_name='eye'); c=mixc(ey.outputs['Fac'],c,(.5,.5,.52,1))
    L(c,bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.44; bs.inputs['Specular IOR Level'].default_value=.42
    # 옷 위에서는 근육 결을 줄여요
    k=node(nt,'ShaderNodeMath',operation='MULTIPLY_ADD'); L(sC.outputs[0],k.inputs[0]); k.inputs[1].default_value=-.85; k.inputs[2].default_value=1
    bp=node(nt,'ShaderNodeBump',i_Distance=BUMP); L(k.outputs[0],bp.inputs['Strength']); L(sA.outputs[1],bp.inputs['Height']); L(bp.outputs[0],bs.inputs['Normal'])
    return mt
def area(loc,to,size,power,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); bpy.context.collection.objects.link(o)
    o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,to,fov=26,roll=0):
    s=bpy.context.scene
    if not s.camera:
        c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); s.camera=o
    o=s.camera; o.data.angle=math.radians(fov); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def lights(cam,to,k=1.0):
    """카메라 기준 조명: 앞 위 주광 + 양쪽 뒤 테두리빛"""
    for o in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(o)
    c=np.array(cam,float); t=np.array(to,float); f=t-c; f/=np.linalg.norm(f); f2=np.array([f[0],f[1],0]); f2/=np.linalg.norm(f2); r=np.array([f2[1],-f2[0],0]); u=np.array([0,0,1.])
    area(t-f2*1.9+u*2.9-r*1.5,to,.9,78*k); area(t-f2*2.8+u*.2+r*2.6,to,2.0,10*k)
    area(t+f2*2.0+u*1.7+r*2.2,to,.9,120*k); area(t+f2*1.8+u*.9-r*2.5,to,.9,95*k); area(t+u*3.6+f2*.6,to,1.0,45*k)
    s=bpy.context.scene
    if not s.world: s.world=bpy.data.worlds.new('w')
    s.world.use_nodes=True; bg=s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.5,.55,.65,1); bg.inputs[1].default_value=.06*k
def render(path,w=640,h=480,samples=16):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.cycles.samples=samples
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=path; bpy.ops.render.render(write_still=True)

# ---- 소품
def mat(name,col,rough=.5,metal=0,alpha=1):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Alpha'].default_value=alpha; return m
METAL=lambda: mat('metal',(.62,.63,.66),.35,.15); DARK=lambda: mat('dark',(.022,.024,.028),.45); PAD=lambda: mat('pad',(.045,.048,.055),.6); GREY=lambda: mat('grey',(.20,.21,.235),.55)
def _add(ob,mt,smooth=True):
    ob.data.materials.append(mt); 
    if smooth:
        for p in ob.data.polygons: p.use_smooth=True
    return ob
def box(c,size,mt,bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.scale=size; bpy.ops.object.transform_apply(location=False,scale=True)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; return _add(o,mt,True)
def tube(a,b,r,mt,v=24):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=(b-a).length,location=(a+b)/2,vertices=v); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(b-a).to_track_quat('Z','Y')
    bv=o.modifiers.new('b','BEVEL'); bv.width=min(r*.25,.008); bv.segments=2; bv.limit_method='ANGLE'; return _add(o,mt)
def ring(c,r,t,mt,axis='X'):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,location=c,major_segments=72,minor_segments=12,rotation=(0,math.pi/2,0) if axis=='X' else (0,0,0)); return _add(bpy.context.object,mt)
def group(objs,name='g'):
    e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent=e
    return e
def dumbbell(name='db'):
    """가운데가 원점, 손잡이는 Y축"""
    o=[tube((0,-.075,0),(0,.075,0),.014,METAL())]
    for s in (-1,1): o+= [tube((0,s*.062,0),(0,s*.118,0),.052,DARK()),tube((0,s*.118,0),(0,s*.128,0),.030,METAL())]
    return group(o,name)
def put(e,M4): e.matrix_world=Matrix(M4)
def ground(size=6):
    bpy.ops.mesh.primitive_plane_add(size=size,location=(0,0,0)); o=bpy.context.object; o.is_shadow_catcher=True; _add(o,mat('floor',(.5,.5,.5),.9),False); return o
def meshz(m):
    dg=bpy.context.evaluated_depsgraph_get(); e=m['ob'].evaluated_get(dg); me=e.data; a=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',a); return a.reshape(-1,3)

def autoframe(cam,look,pts,aspect,margin=.07,fov=24):
    """점들이 화면에 꽉 차게: 보는 방향은 그대로, 거리·중심만 맞춤"""
    c=np.array(cam,float); f=np.array(look,float)-c; f/=np.linalg.norm(f); r=np.cross(f,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,f)
    P=np.asarray(pts); th=math.tan(math.radians(fov/2)); tv=th/aspect; k=1-2*margin; ctr=P.mean(0); d=5.
    for _ in range(12):
        q=P-ctr; z=q@f+d; x=(q@r)/z; y=(q@u)/z; cx=(x.max()+x.min())/2; cy=(y.max()+y.min())/2; ctr=ctr+r*cx*d+u*cy*d
        s=max((x.max()-x.min())/(2*th*k),(y.max()-y.min())/(2*tv*k)); d*=s
    o=camera(ctr-f*d,ctr,fov); return ctr-f*d,ctr
