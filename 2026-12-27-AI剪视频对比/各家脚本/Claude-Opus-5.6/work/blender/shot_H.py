"""S12a: a high energy particle hits the die. out frames 958..1030"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.30,glare=(0.9,0.42,0.62))
F0,F1=958,1030; HIT=1000
studio(-0.30,scale=1.0,rim=(0.45,0.60,1.0))
g=empty("pkg")
prism("board",9,9,0.1,0.10,(0,0,-0.16),M_pcb(),parent=g,plane="XY")
prism("sub",3.7,3.7,0.08,0.12,(0,0,-0.04),pbr("substrate",(0.010,0.022,0.018),0.0,0.35,coat=0.4),bevel=0.015,parent=g,plane="XY")
bm=bmesh.new(); 
fr=[prism("fr%d"%i,*q,parent=g,plane="XY",m=M_steel(),bevel=0.02) for i,q in enumerate([(3.6,0.34,0.06,0.10,(0,1.63,0.06)),(3.6,0.34,0.06,0.10,(0,-1.63,0.06)),(0.34,3.0,0.06,0.10,(1.63,0,0.06)),(0.34,3.0,0.06,0.10,(-1.63,0,0.06))])]
prism("inter",2.75,2.7,0.03,0.05,(0,0,0.045),pbr("interposer",(0.05,0.055,0.075),0.8,0.25,coat=0.5),bevel=0.006,parent=g,plane="XY")
dies=[]
for sx in (-1,1):
    o=box("die",(0.80,1.62,0.07),(sx*0.42,0,0.105),M_die(),bevel=0.008,parent=g); o.color=(0.12,0.5,1.0,0.0); dies.append(o)
hb=pbr("hbm",(0.055,0.058,0.070),0.5,0.22,coat=0.8)
for sx in (-1,1):
    for k in range(4):
        for l in range(4): box("hbm",(0.34,0.56,0.022),(sx*1.08,-0.93+k*0.62,0.082+l*0.025),hb,bevel=0.004,parent=g)
import random; rnd=random.Random(8)
for i in range(170):
    an=rnd.random()*2*math.pi; r=rnd.uniform(2.05,4.3); x,y=r*math.cos(an),r*math.sin(an)
    if abs(x)<1.95 and abs(y)<1.95: continue
    w=rnd.choice([(0.10,0.20,0.09),(0.20,0.10,0.09),(0.07,0.12,0.06),(0.24,0.24,0.12)]); box("smd",w,(round(x/0.13)*0.13,round(y/0.13)*0.13,-0.11+w[2]/2),rnd.choice([M_black(),pbr("cap_tan",(0.22,0.15,0.09),0.0,0.45),M_steel()]),bevel=0.01,parent=g)
hit=Vector((0.50,-0.18,0.142)); d_in=Vector((0.62,0.42,1.0)).normalized()
def em(name,color,st):
    m=mat(name); t=T(m.node_tree); t.n.clear(); oi=t.new("ShaderNodeObjectInfo"); e=t.new("ShaderNodeEmission"); e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=st
    tr=t.new("ShaderNodeBsdfTransparent"); mx=t.new("ShaderNodeMixShader"); t.link(oi.outputs["Alpha"],mx.inputs[0]); t.link(tr.outputs[0],mx.inputs[1]); t.link(e.outputs[0],mx.inputs[2]); o=t.new("ShaderNodeOutputMaterial"); t.link(mx.outputs[0],o.inputs[0]); return m
mt=em("trail",(0.62,0.35,1.0),16); mc=em("core",(0.95,0.90,1.0),40)
trail=[]
for i in range(26):
    o=tube("tr",[tuple(d_in*(i*0.34)),tuple(d_in*((i+1)*0.34))],0.020,mt,smooth=False); o.location=hit; o.color=(1,1,1,0); o.visible_shadow=False; trail.append(o)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.055,segments=24,ring_count=12); core=bpy.context.object; core.data.materials.append(mc); core.color=(1,1,1,0)
rings=[]
for k in range(3):
    o=ring("rp",1.0,0.012,em("rp%d"%k,(0.65,0.40,1.0),9),seg=96); o.location=hit+Vector((0,0,0.006)); o.color=(1,1,1,0); rings.append(o)
sparks=[]
for i in range(20):
    an=rnd.random()*2*math.pi; el=rnd.uniform(0.25,1.2); v=Vector((math.cos(an)*math.cos(el),math.sin(an)*math.cos(el),math.sin(el)))*rnd.uniform(0.5,1.5); o=tube("sp",[(0,0,0),tuple(v.normalized()*0.10)],0.006,mt,smooth=False); o.color=(1,1,1,0); sparks.append((o,v))
fl=bpy.data.lights.new("fl","POINT"); fl.color=(0.62,0.42,1.0); fl.energy=0; fl.shadow_soft_size=0.12; flo=link(bpy.data.objects.new("fl",fl)); flo.location=hit+Vector((0,0,0.35)); flo.visible_glossy=False
cam=camera((2,-5,3),(0,0,0),50,fstop=1.6,focus=5)
for f in range(F0-1,F1+2):
    head=(HIT-f)*0.62                                 # distance of the particle from impact
    on=f>=HIT-13
    core.location=hit+d_in*max(0,head); core.color=(1,1,1,1.0 if on and f<=HIT+1 else 0.0)
    for pth in ("location","color"): core.keyframe_insert(pth,frame=f)
    for i,o in enumerate(trail):
        s0=i*0.34; al=0
        if on and s0>=head: al=max(0,1-(s0-max(0,head))/6.0)**1.4*(1 if f<=HIT else math.exp(-(f-HIT)*0.24))
        o.color=(1,1,1,al); o.keyframe_insert("color",frame=f)
    q=f-HIT; pulse=math.exp(-max(0,q)*0.13) if q>=0 else 0
    fl.energy=420*pulse if q>=0 else (30*math.exp(head*-0.5) if on else 0); fl.keyframe_insert("energy",frame=f)
    for k,o in enumerate(rings):
        r=max(0.001,(q-k*3.5)*0.052); o.scale=(r,r,1); o.color=(1,1,1,max(0,1-r/0.80)*0.9 if q-k*3.5>0 else 0)
        for pth in ("scale","color"): o.keyframe_insert(pth,frame=f)
    for o,v in sparks:
        tt=max(0,q)*0.05; o.location=hit+v*tt-Vector((0,0,0.8))*tt*tt; o.color=(1,1,1,max(0,1-q/14) if q>=0 else 0)
        for pth in ("location","color"): o.keyframe_insert(pth,frame=f)
    dies[0].color=(0.10,0.42,1.0,0.085+0.006*math.sin(f*0.7)); c=lerp(0,1,pulse); dies[1].color=(lerp(0.10,0.62,c),lerp(0.42,0.25,c),1.0,0.085+1.25*pulse)
    for o in dies: o.keyframe_insert("color",frame=f)
    k=ease(prog(f,F0,HIT+4)); k2=ein(prog(f,HIT+6,F1),2.0); sh=0.03*math.exp(-max(0,q)*0.22)*(1 if q>=0 else 0)
    dist=lerp(lerp(8.6,6.4,k),1.55,k2); azi=math.radians(lerp(lerp(38,22,k),10,k2)); el=math.radians(lerp(lerp(27,36,k),70,k2)); tgt=Vector((lerp(0.05,0.44,k2),lerp(-0.05,-0.12,k2),lerp(0.10,0.12,k2)))+Vector((sh*math.sin(q*2.1),sh*math.cos(q*2.7),0))
    tv=tgt+Vector((0,0,-0.02)); c_=tgt+Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el)))*dist
    key_cam(cam,f,c_,tv); cam.data.dof.focus_distance=dist-0.1; cam.data.dof.keyframe_insert("focus_distance",frame=f)
linear_all(); fix_quats()
export_anchors("H",{"hit":(None,tuple(hit)),"in":(None,tuple(hit+d_in*3.0))},F0,F1)
run(a,F0,F1,"H")
