"""S9: a fan is useless in vacuum. out frames 692..816 ; stage = upper part"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.35,glare=(1.0,0.35,0.6))
s.render.use_border=True; s.render.use_crop_to_border=False; s.render.border_min_x=0; s.render.border_max_x=1; s.render.border_min_y=0.40; s.render.border_max_y=1
F0,F1=692,823
studio(-0.12,scale=1.0)
# ---- fan
fan=empty("fan",None,(0,0,2.15)); fan.rotation_euler=(math.radians(14),0,0)
def frame_mesh():
    cu=bpy.data.curves.new("ff","CURVE"); cu.dimensions="2D"; cu.fill_mode="BOTH"; cu.extrude=0.20; cu.bevel_depth=0.022; cu.bevel_resolution=3
    for pts in (rrect_pts(2.75,2.75,0.30,10),[(1.20*math.cos(-2*math.pi*i/96),1.20*math.sin(-2*math.pi*i/96)) for i in range(96)]):
        sp=cu.splines.new("POLY"); sp.points.add(len(pts)-1); sp.use_cyclic_u=True
        for q,p in zip(sp.points,pts): q.co=(p[0],p[1],0,1)
    cu.materials.append(pbr("fan_frame",(0.028,0.032,0.040),0.0,0.40,coat=0.35)); return link(bpy.data.objects.new("ff",cu),fan)
frame_mesh()
for sx in (-1,1):
    for sy in (-1,1): cyl("scr",0.085,0.06,(sx*1.17,sy*1.17,0.225),M_steel(),parent=fan,seg=24,bevel=0.01)
for k in range(3):
    an=math.radians(30+120*k); tube("strut",[(0.3*math.cos(an),0.3*math.sin(an),-0.17),(1.2*math.cos(an),1.2*math.sin(an),-0.17)],0.035,pbr("fan_frame",(0.03,0.03,0.04),0.0,0.4),fan,smooth=False)
rot=empty("rotor",fan)
bm=bmesh.new(); NB=9; NR,NC=14,10
for b_ in range(NB):
    g=[[None]*(NC+1) for _ in range(NR+1)]
    for i in range(NR+1):
        r=0.30+(1.145-0.30)*i/NR; sw=0.55*(i/NR)**1.4; ch=lerp(0.62,0.50,i/NR); pit=lerp(0.30,0.20,i/NR)
        for j in range(NC+1):
            q=j/NC; th=2*math.pi*b_/NB+sw+ch*(q-0.5); z=pit*(0.5-q)*1.05+0.035*math.sin(q*math.pi)
            g[i][j]=bm.verts.new((r*math.cos(th),r*math.sin(th),z))
    for i in range(NR):
        for j in range(NC): bm.faces.new((g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]))
me=bpy.data.meshes.new("blades"); bm.to_mesh(me); bm.free(); smooth_all(me); me.materials.append(pbr("fan_blade",(0.30,0.40,0.50),0.0,0.28,coat=0.6))
bl=link(bpy.data.objects.new("blades",me),rot); sd=bl.modifiers.new("s","SOLIDIFY"); sd.thickness=0.022
cyl("hub",0.33,0.34,(0,0,0.02),pbr("fan_hub",(0.045,0.050,0.060),0.0,0.35,coat=0.5),parent=rot,bevel=0.04,seg=64)
cyl("hubcap",0.20,0.02,(0,0,0.195),M_alu(),parent=rot,bevel=0.006,seg=48)
bl.cycles.motion_steps=6; bl.cycles.use_deform_motion=False
# ---- hot chip with fin stack
chip=empty("chip",None,(0,0,0))
prism("board",3.5,3.1,0.10,0.07,(0,0,-0.07),M_pcb(),bevel=0.012,parent=chip,plane="XY")
prism("sub",2.3,2.3,0.06,0.07,(0,0,0.0),pbr("substrate",(0.010,0.022,0.018),0.0,0.35,coat=0.4),bevel=0.01,parent=chip,plane="XY")
for sx in (-1,1):
    for k in range(7): box("cap",(0.12,0.20,0.12),(sx*1.45,-0.96+k*0.32,0.02),M_black(),bevel=0.015,parent=chip)
prism("base",2.0,2.0,0.05,0.12,(0,0,0.095),M_steel(),bevel=0.012,parent=chip,plane="XY")
mf=mat("fin"); t=T(mf.node_tree); b=mf.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value=(0.42,0.43,0.45,1); b.inputs["Metallic"].default_value=1; b.inputs["Roughness"].default_value=0.30
tc=t.new("ShaderNodeTexCoord"); sx_=t.new("ShaderNodeSeparateXYZ"); t.link(tc.outputs["Generated"],sx_.inputs[0]); oi=t.new("ShaderNodeObjectInfo")
grad=t.math("POWER",t.math("SUBTRACT",1.0,t.math("MULTIPLY",sx_.outputs[2],0.80)),2.4)
yc=t.math("SUBTRACT",1.0,t.math("MULTIPLY",t.math("ABSOLUTE",t.math("SUBTRACT",sx_.outputs[1],0.5)),1.25))
h=t.math("MULTIPLY",t.math("MULTIPLY",grad,yc),oi.outputs["Alpha"])
t.link(t.ramp(h,[(0,(0.35,0.01,0)),(0.35,(1.0,0.07,0.01)),(0.7,(1.0,0.24,0.03)),(1.0,(1.0,0.52,0.15))]),b.inputs["Emission Color"]); t.link(t.math("MULTIPLY",h,3.0),b.inputs["Emission Strength"])
fins=[]
for i in range(23):
    o=box("fin",(0.030,1.92,0.80),((i-11)*0.086,0,0.555),mf,bevel=0.006,parent=chip); o["c"]=1-0.55*abs(i-11)/11; fins.append(o)
glow=add_area((0,0,1.35),(0,0,3),1.7,0,(1.0,0.25,0.05)); 
cam=camera((0,-10,3),(0,0,1),50); ang=0.0
for f in range(F0-1,F1+2):
    sp=lerp(0.35,1.9,ease(prog(f,738,792)))          # rad per frame, spins up on "转得再快"
    ang+=sp; rot.rotation_euler=(0,0,ang); rot.keyframe_insert("rotation_euler",frame=f)
    heat=lerp(0.42,1.12,ease(prog(f,700,806)))+0.03*math.sin(f*0.31)
    for o in fins: o.color=(1,1,1,heat*o["c"]); o.keyframe_insert("color",frame=f)
    glow.data.energy=60*heat; glow.data.keyframe_insert("energy",frame=f)
    fan.location=(0,0.10,2.92+0.03*math.sin(f*0.12)); fan.keyframe_insert("location",frame=f)
    t_=prog(f,F0,F1); azi=math.radians(lerp(30,20,ease(t_))); el=math.radians(lerp(37,33,ease(t_))); dist=lerp(17.6,16.2,ease(t_)); tgt=Vector((0,0,-1.10))
    c=tgt+Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el)))*dist
    key_cam(cam,f,c,tgt)
linear_all(); fix_quats()
import random; anc={"fan":(fan,(0,0,0)),"fl":(fan,(-1.4,-1.4,0)),"fr":(fan,(1.4,-1.4,0)),"chip":(None,(0,0,0.5)),"chipr":(None,(1.0,-1.0,0.5)),"chipl":(None,(-1.0,-1.0,0.5))}
rnd=random.Random(2)
for i in range(16):
    an=2*math.pi*i/16; r=0.95*math.sqrt(rnd.random()*0.8+0.2)
    for j,(z,k) in enumerate(((4.6,1.5),(3.4,1.15),(2.45,1.0),(1.5,1.05),(1.05,1.5),(0.75,2.3))): anc["w%d_%d"%(i,j)]=(None,(r*k*math.cos(an),r*k*math.sin(an),z))
export_anchors("F",anc,F0,F1)
run(a,F0,F1,"F")
