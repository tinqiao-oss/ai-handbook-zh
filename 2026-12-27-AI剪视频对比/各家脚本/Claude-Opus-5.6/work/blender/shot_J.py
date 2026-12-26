"""S16: looking up, the satellite passes overhead. out frames 1690..1843"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.40,glare=(1.0,0.35,0.6))
s.render.use_border=True; s.render.use_crop_to_border=False; s.render.border_min_x=0; s.render.border_max_x=1; s.render.border_min_y=0.38; s.render.border_max_y=1
F0,F1=1648,1843
sat=make_satellite(wings=3,led=2.2); sr=sat["root"]; sr.rotation_mode="XYZ"
cam=camera((0,-40,-26),(0,0,0),50)
fwd=(Vector((0,0,0))-Vector(cam.location)).normalized(); right=Vector((1,0,0)); up=right.cross(fwd).normalized()*1
sun=(right*-0.62-fwd*0.62+up*0.48).normalized()
for w in sat['tilt']: w.rotation_euler=(math.radians(float(a.get('wt',118))),0,0)
for o in sat['rads']: o.color=(1,1,1,0.55)
add_sun(sun,float(a.get('se',7.5)),(1.0,0.90,0.78)); world_stars(0.85,(0.55,0.15,1.35))
add_area(tuple(-up*30+right*8-fwd*14),(0,0,0),18,9000,(0.42,0.62,1.0))
add_area(tuple(up*14+right*20+fwd*16),tuple(up*10),10,9000,(0.60,0.80,1.0))
for f in range(F0-1,F1+2):
    t=prog(f,F0,F1); k=eout(prog(f,1685,1760),3)
    # screen space placement: x right, y up (units at the satellite distance)
    x=lerp(19.0,0.9,k)-1.5*prog(f,1740,F1); y=lerp(18.5,11.0,k)+0.4*prog(f,1740,F1)
    sr.location=right*x+up*y
    sr.rotation_euler=(math.radians(lerp(8,16,t)),math.radians(lerp(26,14,t)),math.radians(lerp(34,14,t)))
    for pth in ("location","rotation_euler"): sr.keyframe_insert(pth,frame=f)
    key_cam(cam,f,(0,-40,-26),(0,0,0),roll=math.radians(lerp(-1.5,1.5,t)))
linear_all(); fix_quats()
export_anchors("J",{"sat":(sr,(0,0.4,0)),"bot":(sr,(0,0,-0.6))},F0,F1)
run(a,F0,F1,"J")
