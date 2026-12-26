"""S10: radiators push heat out as infrared. out frames 804..932"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.45,glare=(1.0,0.40,0.62))
F0,F1=804,935; R=600; H=60

sat=make_satellite(wings=3); sr=sat["root"]; sr.rotation_mode="XYZ"
az=math.radians(-60); view=Vector((-math.cos(az),-math.sin(az),0)); up=Vector((0,0,1)); right=Vector((view.y,-view.x,0))
sun=(view*0.80-right*0.58-up*0.13).normalized()
make_earth(R,(0,0,-(R+H)),sun,rot=(math.radians(float(a.get('rx',58))),math.radians(float(a.get('ry',0))),math.radians(float(a.get('rz',-20)))),hi=False,atmo=1.0,night=16.0,sea_spec=0.3,dusk=((0.05,0.13,0.36),(0.13,0.33,0.80)))
add_sun(sun,4.2); world_stars(0.5,(1.0,0.4,0.3))
right=Vector((view.y,-view.x,0))
add_area(tuple(right*9-view*12+up*3),(0,0,0),8,420,(0.62,0.74,1.0)); add_area(tuple(-up*14),(0,0,0),12,260,(0.35,0.5,1.0))
# infrared wavefronts leaving both faces of every radiator
mw=mat("wave"); t=T(mw.node_tree); t.n.clear(); oi=t.new("ShaderNodeObjectInfo"); e=t.new("ShaderNodeEmission"); e.inputs[0].default_value=(1.0,0.20,0.035,1); e.inputs[1].default_value=3.2
tr=t.new("ShaderNodeBsdfTransparent"); mx=t.new("ShaderNodeMixShader"); t.link(oi.outputs["Alpha"],mx.inputs[0]); t.link(tr.outputs[0],mx.inputs[1]); t.link(e.outputs[0],mx.inputs[2]); o_=t.new("ShaderNodeOutputMaterial"); t.link(mx.outputs[0],o_.inputs[0])
waves=[]; L=3*1.25+2*0.05; W=2.3
for sgn in (1,-1):
    host=empty("wh",sr,(0,1.62,sgn*(0.43+0.35+L/2)))
    for face in (-1,1):
        for k in range(6):
            pts=[(x,0,y) for x,y in rrect_pts(W,L,0.16,6)]
            o=tube("wv",pts,0.013,mw,host,cyclic=True,smooth=False); o.visible_shadow=False; o.color=(1,1,1,0); waves.append((o,face,k))
cam=camera((10,-14,4),(0,0,0),50)
for f in range(F0-1,F1+2):
    t_=prog(f,F0,F1)
    heat=lerp(0.0,1.75,ease(prog(f,812,896)))
    for o in sat["rads"]: o.color=(1,1,1,heat); o.keyframe_insert("color",frame=f)
    for o,face,k in waves:
        per=66.0; ph=((f-858)/per+k/6.0)%1.0; born=(f-858)-( ph*per )      # slow, one after another
        d=ph*3.4; vis=(math.sin(min(1,ph*6)*math.pi/2))*(1-ph)**1.5 if f>858-0 and (f-ph*per)>=852 else 0.0
        o.location=(0,face*(0.10+d),0); o.scale=(1+0.10*ph,1,1+0.06*ph); o.color=(1,1,1,0.62*vis)
        for pth in ("location","scale","color"): o.keyframe_insert(pth,frame=f)
    sr.rotation_euler=(math.radians(2),math.radians(-3),math.radians(lerp(-9,3,t_))); sr.keyframe_insert("rotation_euler",frame=f)
    e_=ease(t_); aa=az+math.radians(lerp(-16,6,e_)); v=Vector((-math.cos(aa),-math.sin(aa),0)); el=math.radians(lerp(6,9,e_)); dist=lerp(21.5,24.5,e_)
    p=-v*dist*math.cos(el)+up*dist*math.sin(el); tgt=Vector((0,0.9,-1.35)); key_cam(cam,f,p,tgt)
linear_all(); fix_quats()
export_anchors("G",{"srv":(sr,(0,-1.0,0)),"radu":(sr,(0,1.62,2.9)),"radut":(sr,(1.15,1.62,4.4)),"radd":(sr,(0,1.62,-2.9)),"radr":(sr,(1.15,1.62,2.2))},F0,F1)
run(a,F0,F1,"G")
