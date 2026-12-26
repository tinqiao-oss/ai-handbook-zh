"""S15: 12 satellites, one rocket, linked by laser. out frames 1382..1668"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.35,glare=(1.1,0.35,0.6))
F0,F1=1382,1677; R=10.0; RO=R*float(a.get('ro',1.18))
SPIN0=math.radians(float(a.get("spin",-29)))
sun=Vector((float(a.get('sx',0.86)),float(a.get('sy',0.38)),float(a.get('sz',0.34)))).normalized()
E=make_earth(R,(0,0,0),sun,hi=True,night=float(a.get('night',16)),atmo=1.25,seg=320,cloud_gain=0.62); E["spin"].rotation_mode="XYZ"
add_sun(sun,float(a.get('se',4.2))); world_stars(0.5,(0.9,0.1,0.6))
cam=camera((0,-70,8),(0,0,0),50)
def em(name,color,st):
    m=mat(name); t=T(m.node_tree); t.n.clear(); oi=t.new("ShaderNodeObjectInfo"); e=t.new("ShaderNodeEmission"); e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=st
    tr=t.new("ShaderNodeBsdfTransparent"); mx=t.new("ShaderNodeMixShader"); t.link(oi.outputs["Alpha"],mx.inputs[0]); t.link(tr.outputs[0],mx.inputs[1]); t.link(e.outputs[0],mx.inputs[2]); o=t.new("ShaderNodeOutputMaterial"); t.link(mx.outputs[0],o.inputs[0]); return m
def spin(f): return SPIN0+math.radians(9)*prog(f,F0,F1)
def ll(lat,lon,r=R):
    ph=math.radians(lon+180); la=math.radians(lat); return Vector((math.cos(la)*math.cos(ph),math.cos(la)*math.sin(ph),math.sin(la)))*r
TILT=math.radians(float(a.get("tilt",16)))
def earth_mat(f): return Euler((TILT,0,spin(f)),"XYZ").to_matrix()
# real orbit plane: inclination 97.4 deg, contains Jiuquan at lift-off, first pass heads south (th decreases along the flight)
FL=1476; A=earth_mat(FL)@ll(40.96,100.29,R*1.002); As=A.normalized(); ax=earth_mat(FL)@Vector((0,0,1)); INC=math.radians(97.4)
e1=(ax-As*ax.dot(As)).normalized(); e2=As.cross(e1); qa=math.cos(INC)/ax.dot(e1); Lm=e1*qa-e2*math.sqrt(1-qa*qa); n=-Lm; u=As; v=n.cross(u).normalized()
print('incl',math.degrees(Lm.angle(ax)),'openness',abs(n.dot(Vector((0,-0.99,0.14)))))
def orb(th,r=RO): return (u*math.cos(th)+v*math.sin(th))*r
ro=em("orb",(0.30,0.62,1.0),2.6); parts=[]; SEG=180
for i in range(SEG):
    o=tube("os",[tuple(orb(2*math.pi*i/SEG)),tuple(orb(2*math.pi*(i+1)/SEG))],0.024,ro,smooth=False); o.visible_shadow=False; o.color=(1,1,1,0); parts.append(o)
# release point: down range, south of the launch site
TH0=math.radians(-float(a.get('rel',58)))
B=orb(TH0)
tm=em("lt",(1.0,0.55,0.20),9.0); lt=[]; NL=60
bez=lambda q:orb(TH0*q**1.7,R*1.002+(RO-R*1.002)*(1-(1-q)**2.3))      # climbs first, then turns down range
print('trail min height',min(bez(i/60).length for i in range(61))/R)
for i in range(NL):
    o=tube("lt",[tuple(bez(i/NL)),tuple(bez((i+1)/NL))],0.036,tm,smooth=False); o.color=(1,1,1,0); o.visible_shadow=False; lt.append(o)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085,segments=20,ring_count=10); head=bpy.context.object; head.data.materials.append(em("hd",(1.0,0.90,0.75),14)); head.color=(1,1,1,0)
# satellites (one mesh set instanced through a collection)
col=bpy.data.collections.new("satcol"); 
def mini(parent):
    g=empty("m",parent)
    prism("b",1.5,0.9,0.10,1.5,(0,0,0),M_alu(),bevel=0.03,parent=g)
    box("f",(1.52,1.0,0.92),(0,0.32,0),M_foil(),bevel=0.05,parent=g)
    for sg in (-1,1):
        for k in range(2): plane_uv("p",1.9,1.7,(sg*(1.95+k*1.98),0.2,0),M_solar(4,6),g,0.05,pbr("solar_back",(0.35,0.33,0.30),0.1,0.55),M_alu())
        tube("bm",[(sg*0.7,0.2,0),(sg*1.1,0.2,0)],0.05,M_steel(),g,smooth=False)
    cyl("d",0.36,0.10,(0,-0.9,0.28),M_white(),r2=0.10,rot=(math.pi/2,0,0),parent=g,seg=32)
    return g
sats=[]; beacon=em("bc",(0.45,0.78,1.0),20)
for k in range(12):
    r=empty("s%d"%k); r.rotation_mode="QUATERNION"; g=mini(r); g.scale=(0.34,)*3; sats.append(r)
    b=box("bcn",(0.045,0.045,0.045),(0,-0.26,0.12),beacon,bevel=0.01,parent=r); b.color=(1,1,1,0); r["b"]=b.name
lk=em("lk",(0.35,0.80,1.0),7.0); links=[tube("lk",[(0,0,0),(1,0,0)],0.022,lk,smooth=False) for _ in range(12)]
pk=[]; 
for k in range(12):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085,segments=14,ring_count=8); o=bpy.context.object; o.data.materials.append(em("pk",(0.75,0.93,1.0),16) if k==0 else pk[0].data.materials[0]); o.color=(1,1,1,0); pk.append(o)
for o in links: o.rotation_mode="QUATERNION"; o.visible_shadow=False
# key light that only touches the satellites, so they stay readable over the dark side
lc=bpy.data.collections.new("satlit")
def _walk(o):
    if o.type in ("MESH","CURVE"): lc.objects.link(o); o.visible_shadow=False
    for c in o.children: _walk(c)
for r in sats: _walk(r)
kl=add_sun(Vector((0.35,-0.80,0.55)),3.6,(1.0,0.97,0.93)); kl.light_linking.receiver_collection=lc
S0,S1=1492,1548
DRIFT=math.radians(26)
for f in range(F0-1,F1+2):
    t=prog(f,F0,F1)
    E["spin"].rotation_euler=(TILT,0,spin(f)); E["spin"].keyframe_insert("rotation_euler",frame=f)
    dr=ease(prog(f,F0+2,F0+58)); fade=1.0
    for i,o in enumerate(parts):
        rel=(i+0.5)/SEG; o.color=(1,1,1,0.55*(1 if rel<dr else 0)); o.keyframe_insert("color",frame=f)
    lq=prog(f,1462,1491); le=lq*lq*(3-2*lq)
    for i,o in enumerate(lt):
        q=(i+0.5)/NL; o.color=(1,1,1,(1 if q<le else 0)*max(0,1-(le-q)*0.9)*(1-prog(f,1496,1530))); o.keyframe_insert("color",frame=f)
    head.location=bez(le); head.color=(1,1,1,1 if 0<lq<1 else 0); head.keyframe_insert("location",frame=f); head.keyframe_insert("color",frame=f)
    sp=ease(prog(f,S0,S1)); base=TH0-DRIFT*prog(f,S0,F1)
    P=[]
    for k,r in enumerate(sats):
        th=base-math.radians(30)*k*sp; p=orb(th); P.append(p); tan=(orb(th+0.01)-orb(th-0.01)).normalized(); up=p.normalized()
        X=n; Y=tan; Z=X.cross(Y).normalized(); X=Y.cross(Z).normalized()
        q=Matrix((X,Y,Z)).transposed().to_quaternion(); 
        if r.get("lq") is not None:
            l=Quaternion(r["lq"]); 
            if l.dot(q)<0: q.negate()
        r["lq"]=tuple(q); r.location=p; r.rotation_quaternion=q
        vis=f>=S0-1; r.scale=(1,)*3 if vis else (0.0001,)*3
        for pth in ("location","rotation_quaternion","scale"): r.keyframe_insert(pth,frame=f)
        b=bpy.data.objects[r["b"]]; on=1.0 if f>=S0+3+k*(S1-S0-6)/12 else 0.0; b.color=(1,1,1,on*(0.75+0.25*math.sin(f*0.35+k))); b.keyframe_insert("color",frame=f)
    for k,o in enumerate(links):
        p0,p1=P[k],P[(k+1)%12]; dv=p1-p0; al=ease(prog(f,1546+k*1.6,1556+k*1.6)); o.location=p0; o.rotation_quaternion=dv.to_track_quat("X","Z"); o.scale=(max(1e-4,dv.length*al),1,1); o.color=(1,1,1,0.75*al)
        for pth in ("location","rotation_quaternion","scale","color"): o.keyframe_insert(pth,frame=f)
        ph=((f-1556)/24+k*0.37)%1.0; pk[k].location=p0+dv*ph; pk[k].color=(1,1,1,math.sin(ph*math.pi)*prog(f,1566,1578)); pk[k].keyframe_insert("location",frame=f); pk[k].keyframe_insert("color",frame=f)
    # camera: full view, then lift the globe into the stage when the presenter returns
    k1=ease(prog(f,F0,1545)); k2=ease(prog(f,1550,1586)); azi=math.radians(lerp(-9,6,k1)+4*prog(f,1550,F1)); el=math.radians(lerp(7,10,k1))
    dist=lerp(lerp(74.5,79.5,k1),116,k2); tz=lerp(lerp(-4.6,-5.0,k1),-16.4,k2)
    c=Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el)))*dist
    key_cam(cam,f,c,Vector((0,0,tz)))
for o in parts+lt+links+pk+[head]: o.visible_diffuse=False; o.visible_glossy=False      # lines are graphics, they do not light the ground
linear_all(); fix_quats()
anc={"c":(None,(0,0,0)),"rel":(None,tuple(B)),"site":(None,tuple(A)),"apex":(None,tuple(orb(math.radians(90))))}
for k,r in enumerate(sats): anc["s%d"%k]=(r,(0,0,0))
export_anchors("I",anc,F0,F1)
run(a,F0,F1,"I")
