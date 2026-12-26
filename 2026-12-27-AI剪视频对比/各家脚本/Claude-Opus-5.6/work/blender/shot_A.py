"""S1-S2: server rises into orbit and unfolds. out frames 45..200"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.15)
R=600; H=46
az=math.radians(-57); view=Vector((-math.cos(az),-math.sin(az),0)); right=Vector((view.y,-view.x,0)); up=Vector((0,0,1))
sun=(right*-0.62 - view*0.50 + up*0.60).normalized()
sat=make_satellite(wings=3)
sat["root"].rotation_mode="XYZ"
make_earth(R,(0,0,-(R+H)),sun,rot=(math.radians(float(a.get("rx",62))),math.radians(float(a.get("ry",0))),math.radians(float(a.get("rz",150)))),hi=True,atmo=1.0,sea_spec=0.35)
add_sun(sun,5.0); world_stars(0.55,(0.4,0.2,1.0))
add_area(tuple(-up*14+view*3),(0,0,0),16,900,(0.35,0.58,1.0))
add_area(tuple(right*12+up*3-view*2),(0,0,0),5,380,(0.55,0.72,1.0))
cam=camera((10,-14,4.4),(0,0,0),50)
F0,F1=0,208
def campos(dist,elev,azo):
    aa=az+azo; v=Vector((-math.cos(aa),-math.sin(aa),0)); return -v*dist*math.cos(elev)+up*dist*math.sin(elev), v
for f in range(F0-1,F1+2):
    t=prog(f,45,200)
    # slow push-in and orbit
    dist=lerp(19.5,16.2,ease(prog(f,60,200))); az_o=lerp(-0.10,0.16,t); el=math.radians(lerp(15.0,12.5,t))
    p,v=campos(dist,el,az_o)
    # look direction elevation places the satellite in the upper stage
    le=-el-math.radians(9.6)
    d=v*math.cos(le)+up*math.sin(le)
    key_cam(cam,f,p,p+d*10)
    rise=eout(prog(f,48,104),3.2)
    o=sat["root"]; o.location=(0,0,lerp(-9.0,0.0,rise)); 
    o.rotation_euler=(math.radians(lerp(16,3,rise)),math.radians(lerp(-10,-7,t)),math.radians(lerp(-26,-4,rise)+lerp(0,7,t)))
    o.keyframe_insert("location",frame=f); o.keyframe_insert("rotation_euler",frame=f)
    ph=math.radians(lerp(86,0,ease(prog(f,98,146)))); rp=math.radians(lerp(87,0,ease(prog(f,106,152))))
    sat["deploy"](ph,rp)
    for j in sat["joints"]: j.keyframe_insert("location",frame=f); j.keyframe_insert("rotation_euler",frame=f)
linear_all(); fix_quats()
g=sat["root"]; j=sat["joints"]
export_anchors("A",{"front":(g,(0,-1.03,0)),"ftl":(g,(-1,-1.03,0.49)),"ftr":(g,(1,-1.03,0.49)),"fbl":(g,(-1,-1.03,-0.49)),"fbr":(g,(1,-1.03,-0.49)),"wl0":(j[0],(0,0,0)),"wr0":(j[3],(0,0,0)),"rt0":(j[6],(0,0,0)),"rt1":(j[7],(0,0,0)),"rb0":(j[9],(0,0,0))},F0,F1)
run(a,F0,F1,"A")
