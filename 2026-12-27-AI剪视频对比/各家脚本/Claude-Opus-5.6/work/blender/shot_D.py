"""S6: dawn-dusk sun-synchronous orbit. out frames 394..502"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.35,glare=(1.1,0.35,0.6))
F0,F1=394,502; R=10.0; RO=R*1.17
# camera looks along +Y ; sun from the left, a little towards the camera
sun=Vector((-0.955,-0.27,0.12)).normalized()
E=make_earth(R,(0,0,0),sun,rot=(0,0,0),hi=False,night=9.0,atmo=1.15,seg=320)
E["spin"].rotation_mode="XYZ"
add_sun(sun,5.2); world_stars(0.5,(0.2,0.5,2.2))
cam=camera((0,-68,6),(0,0,0),50)
# orbit frame: normal = sun
n=sun; u=(Vector((0,0,1))-n*n.z).normalized(); v=n.cross(u).normalized()
def orb(th,r=RO): return (u*math.cos(th)+v*math.sin(th))*r
def emis_alpha(name,color,strength):
    m=mat(name); t=T(m.node_tree); t.n.clear(); oi=t.new("ShaderNodeObjectInfo"); e=t.new("ShaderNodeEmission"); e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=strength
    tr=t.new("ShaderNodeBsdfTransparent"); mx=t.new("ShaderNodeMixShader"); t.link(oi.outputs["Alpha"],mx.inputs[0]); t.link(tr.outputs[0],mx.inputs[1]); t.link(e.outputs[0],mx.inputs[2]); o=t.new("ShaderNodeOutputMaterial"); t.link(mx.outputs[0],o.inputs[0]); return m
segs=180; ml=emis_alpha("orb",(1.0,0.55,0.20),2.6); ring_parts=[]
for i in range(segs):
    p0,p1=orb(2*math.pi*i/segs),orb(2*math.pi*(i+1)/segs)
    o=tube("os",[tuple(p0),tuple(p1)],0.030,ml,smooth=False); o.visible_shadow=False; o.color=(1,1,1,0); ring_parts.append(o)
sat=make_satellite(wings=3,radiators=True); sr=sat["root"]; sr.scale=(0.40,)*3; sr.rotation_mode="QUATERNION"
# bright sun-facing glint light just for the satellite is not needed: it is always in sunlight
TH0,TH1=math.radians(-128),math.radians(62)
for f in range(F0-1,F1+2):
    t=prog(f,F0,F1); th=lerp(TH0,TH1,1-(1-t)**1.35)
    p=orb(th); tan=(orb(th+0.01)-orb(th-0.01)).normalized(); 
    X=tan; Z=n; Y=Z.cross(X).normalized(); X=Y.cross(Z).normalized()
    M=Matrix((X,Y,Z)).transposed().to_4x4(); sr.location=p; sr.rotation_quaternion=M.to_quaternion()
    sr.keyframe_insert("location",frame=f); sr.keyframe_insert("rotation_quaternion",frame=f)
    E["spin"].rotation_euler=(math.radians(0),math.radians(-14),math.radians(-14+14*t)); E["spin"].keyframe_insert("rotation_euler",frame=f)
    draw=ease(prog(f,F0-6,F0+44))
    for i,o in enumerate(ring_parts):
        pa=2*math.pi*(i+0.5)/segs; rel=(pa-TH0)%(2*math.pi)            # grows from the start point
        base=1.0 if rel/(2*math.pi)<draw else 0.0
        behind=(th-pa)%(2*math.pi); tr=max(0,1-behind/1.5)**1.6
        o.color=(1,1,1,base*(0.22+0.78*tr)); o.keyframe_insert("color",frame=f)
    k=ease(t); azi=math.radians(lerp(-3,-14,k)); dist=lerp(74,66,k); el=math.radians(lerp(9,12,k))
    c=Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el)))*dist
    key_cam(cam,f,c,Vector((0,0,-4.1)))
linear_all(); fix_quats()
import random; rnd=random.Random(5); anc={"c":(None,(0,0,0)),"sat":(sr,(0,1.2,0)),"top":(None,(0,0,R)),"bot":(None,(0,0,-R))}
for i in range(22):
    ang=2*math.pi*i*0.381966; rr=RO*1.02*math.sqrt((i+0.5)/22); q=u*math.cos(ang)*rr+v*math.sin(ang)*rr
    hit=n*math.sqrt(max(0,R*R-rr*rr)) if rr<R else Vector((0,0,0))
    anc["ra%d"%i]=(None,tuple(q+n*46)); anc["rb%d"%i]=(None,tuple(q+hit))
export_anchors("D",anc,F0,F1)
run(a,F0,F1,"D")
