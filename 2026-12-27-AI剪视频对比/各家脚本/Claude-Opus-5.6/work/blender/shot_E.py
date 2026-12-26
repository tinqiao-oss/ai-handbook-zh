"""S7: same panel, 1x on the ground vs 8x in orbit. out frames 496..624 ; stage = upper part"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.30,glare=(1.0,0.35,0.6))
s.render.use_border=True; s.render.use_crop_to_border=False; s.render.border_min_x=0; s.render.border_max_x=1; s.render.border_min_y=0.40; s.render.border_max_y=1
F0,F1=496,641
studio(-0.02,scale=1.0)
for o in bpy.data.objects:
    if o.type=='LIGHT' and (o.location.x>6 or (o.location.x<-5 and o.location.y<-4)): o.visible_glossy=False    # no white glare on the panels, no bright patch on the floor
def M_cell():
    m=mat("cell"); t=T(m.node_tree); b=m.node_tree.nodes["Principled BSDF"]
    lw=t.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value=0.42
    col=t.ramp(lw.outputs["Facing"],[(0,(1.0,0.60,0.20)),(0.55,(1.0,0.36,0.06)),(1.0,(0.75,0.14,0.01))])
    oi=t.new("ShaderNodeObjectInfo"); b.inputs["Base Color"].default_value=(0.35,0.12,0.02,1); b.inputs["Roughness"].default_value=0.18; b.inputs["Coat Weight"].default_value=1.0
    t.link(col,b.inputs["Emission Color"]); t.link(t.math("MULTIPLY",oi.outputs["Alpha"],0.95),b.inputs["Emission Strength"]); return m
MC=M_cell(); CW,CH,CG=0.98,0.265,0.052
def group(x,n):
    g=empty("grp",None,(x,0,0))
    prism("plinth",3.05,2.5,0.16,0.10,(0,0,0.03),pbr("plinth",(0.030,0.036,0.050),0.0,0.38,coat=0.3),bevel=0.02,parent=g,plane="XY")
    ph=empty("ph",g,(-0.72,0.10,0.10)); 
    tube("leg",[(0,0.18,0),(0,0.18,0.62)],0.045,M_steel(),ph,smooth=False)
    pv=empty("pv",ph,(0,0.10,0.86)); pv.rotation_euler=(math.radians(52),0,math.radians(-10))
    plane_uv("panel",1.36,1.62,(0,0,0),M_solar(4,6),pv,0.05,pbr("solar_back",(0.35,0.33,0.30),0.1,0.55),M_alu())
    cells=[]
    base=prism("dock",CW+0.12,CW+0.12,0.12,0.05,(0.78,0.0,0.105),M_alu_dark(),bevel=0.012,parent=g,plane="XY")
    for i in range(n):
        o=prism("cell",CW,CW,0.11,CH,(0.78,0.0,0.135+CH/2+i*(CH+CG)),MC,bevel=0.035,parent=g,plane="XY"); cells.append(o)
    return g,pv,cells
gl,pl,cl=group(-1.62,1); gr,pr,cr=group(1.62,8)
def drop(o,f,t0,z):
    """the block inflates on top of the stack, so nothing ever crosses the number above it"""
    tl=t0+7; k=prog(f,tl-3.2,tl+0.8); q=k-1; g=1+2.4*q**3+1.4*q*q if k>0 else 0.02
    hit=math.exp(-max(0,f-tl)*0.16) if f>=tl else 0
    o.scale=(lerp(0.80,1,min(1,k*1.6)),)*2+(max(0.02,g),); o.location=(0.78,0.0,z-CH/2+CH*g/2); o.color=(1,1,1,min(1,k*2.5)*(0.92+0.9*hit)); o.hide_render=k<=0
    for pth in ("location","scale","color","hide_render"): o.keyframe_insert(pth,frame=f)
T1=[547.4]; T8=[547.4+i*7.2 for i in range(8)]
cam=camera((0,-10,3),(0,0,1),50)
ls=add_area((-1.9,-3.4,4.6),(-2.3,0.1,0.9),1.0,150,(1.0,0.86,0.62)); rs=add_area((1.3,-3.4,4.6),(0.95,0.1,0.9),1.0,330,(1.0,0.86,0.62))
for f in range(F0-1,F1+2):
    e1=eout(prog(f,F0-4,F0+20),4); e2=eout(prog(f,F0+2,F0+26),4)
    gl.location=(-1.62,lerp(2.5,0,e1),lerp(-3.2,0,e1)); gr.location=(1.62,lerp(2.5,0,e2),lerp(-3.2,0,e2))
    gl.keyframe_insert("location",frame=f); gr.keyframe_insert("location",frame=f)
    for i,o in enumerate(cl): drop(o,f,T1[i],0.135+CH/2+i*(CH+CG))
    for i,o in enumerate(cr): drop(o,f,T8[i],0.135+CH/2+i*(CH+CG))
    # the panel on the ground sees night: its light breathes, orbit stays lit
    day=0.5+0.5*math.cos((f-F0)/34*2*math.pi); ls.data.energy=lerp(14,190,day**0.8); ls.data.keyframe_insert("energy",frame=f)
    t=prog(f,F0,F1); azi=math.radians(lerp(-7,4,ease(t))); el=math.radians(13.5); dist=lerp(20.2,18.9,ease(t)); tgt=Vector((0,0,-1.35))
    c=tgt+Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el)))*dist
    key_cam(cam,f,c,tgt)
linear_all(); fix_quats()
export_anchors("E",{"l":(gl,(0,-1.25,0.0)),"r":(gr,(0,-1.25,0.0)),"ltop":(gl,(0.78,-0.4,0.135+CH+0.1)),"rtop":(gr,(0.78,-0.4,0.135+8*(CH+CG))),"rmid":(gr,(0.78,-0.4,1.4)),"lp":(gl,(-0.72,0,1.6)),"rp":(gr,(-0.72,0,1.6))},F0,F1)
run(a,F0,F1,"E")
