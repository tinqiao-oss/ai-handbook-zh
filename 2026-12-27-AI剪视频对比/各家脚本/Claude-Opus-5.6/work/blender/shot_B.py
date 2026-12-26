"""S3-S4: 18 blades x 4 GPU, collapse to chassis, volume 1/3. out frames 190..320"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1080,1920,a,exposure=0.25)
studio(-0.52,scale=1.0)
for o in bpy.data.objects:
    if o.type=='LIGHT' and o.location.x<-7 and o.location.y>3: o.visible_glossy=False
F0,F1=190,320
H=0.98
# --- space version
grp=empty("space"); srv=make_server(grp,led=1.0)
shell=[o for o in srv.children]
blades=[]
for i in range(18):
    g,d=make_blade(grp,w=1.62,d=1.02); blades.append((g,d))
# --- ground rack: three equal volumes stacked = 3x chassis
rack=empty("rack")
def rack_module(z,kind):
    g=empty("mod",rack,(0,0,z)); W,D=2.0,2.0
    prism("rb",W,D,0.05,H-0.012,(0,0.03,0),M_black(),bevel=0.012,parent=g,plane="XY",seg=4)
    for sx in (-1,1): box("post",(0.10,0.05,H-0.012),(sx*(W/2-0.05),-D/2+0.01,0),M_alu_dark(),bevel=0.006,parent=g)
    n=11; sh=(H-0.04)/n
    tm=pbr("tray_f",(0.16,0.165,0.18),1.0,0.42,aniso=0.3,rough_noise=0.1)
    for i in range(n):
        zz=(H-0.04)/2-sh*(i+0.5)
        box("tr",(W-0.24,0.03,sh-0.012),(0,-D/2-0.004,zz),tm,bevel=0.004,parent=g)
        for k in range(7): box("vent",(0.13,0.004,sh*0.34),(-0.42+k*0.17,-D/2-0.0205,zz),M_port(),parent=g)
        for sx in (-1,1): box("hd",(0.03,0.03,sh*0.62),(sx*(W/2-0.16),-D/2-0.03,zz),M_alu(),bevel=0.004,parent=g)
        box("led",(0.012,0.006,0.012),(-0.60,-D/2-0.021,zz),emission("led_g",(0.25,1.0,0.45),7),parent=g)
        box("led",(0.012,0.006,0.012),(-0.565,-D/2-0.021,zz),emission("led_i",ICE,9),parent=g)
    return g
mods=[rack_module(i*H,i) for i in range(3)]
cam=camera((4,-9,3),(0,0,1),50)
def seg(f,a_,b_): return ease(prog(f,a_,b_))
SP=0.285
for f in range(F0-1,F1+2):
    # tower spread
    up_=seg(f,198,220)*(1-seg(f,247,263))
    for i,(g,d) in enumerate(blades):
        rest=-H/2+0.075+i*0.047
        g.location=(0,lerp(-0.42,0.0,up_),lerp(rest,-0.30+i*SP,up_)); g.keyframe_insert("location",frame=f)
        t0=205+i*1.25
        for k,o in enumerate(d):
            on=eout(prog(f,t0+k*0.35,t0+k*0.35+4)); boost=1+1.6*(1-prog(f,t0+k*0.35+1,t0+k*0.35+12))*on
            off=1-seg(f,247,260)
            o.color=(0.10,0.46,1.0,on*boost*1.5*off); o.keyframe_insert("color",frame=f)
    # shell splits: lifts away sideways/back while tower is open
    sh=1.0 if f<248 else 1-eout(prog(f,248,265),2.6)   # opens already without its shell: the cross-fade from shot A works like an x-ray
    srv.location=(0,0,lerp(0,10.5,sh)); srv.keyframe_insert("location",frame=f)
    for o in shell:
        o.hide_render=f<248; o.keyframe_insert('hide_render',frame=f)     # parked shell must not show up in the floor reflection
    # compare layout
    c=seg(f,250,276)
    grp.location=(lerp(0,1.32,c),lerp(0,-0.35,c),0); grp.keyframe_insert("location",frame=f)
    rk=eout(prog(f,256,280),4)
    rack.location=(-1.28,lerp(3.0,0.25,rk),lerp(-3.4,0,rk)); rack.keyframe_insert("location",frame=f)
    for m_ in mods:
        for o in m_.children: o.hide_render=f<256; o.keyframe_insert('hide_render',frame=f)
    # upper two thirds slide off
    for i in (1,2):
        q=ein(prog(f,287+(2-i)*4,303+(2-i)*4),2.6)
        mods[i].location=(0,0,i*H+q*7.5); mods[i].keyframe_insert("location",frame=f)
    # camera
    tw=seg(f,197,221); k=seg(f,248,280); dr=prog(f,F0,F1)
    azi=math.radians(lerp(lerp(27,29,tw),24,k)-6*prog(f,200,250)*(1-k)-5*prog(f,262,320)*k)
    el=math.radians(lerp(lerp(16,20,tw),11,k)); dist=lerp(lerp(9.6,12.6,tw),13.3,k)-0.7*prog(f,214,250)*(1-k)-0.8*prog(f,270,320)*k
    dv=Vector((math.sin(azi)*math.cos(el),-math.cos(azi)*math.cos(el),math.sin(el))); rt=Vector((math.cos(azi),math.sin(azi),0)); upv=dv.cross(rt)
    fpx=50/36*1920; t0=Vector((0,-0.93,-0.06))-rt*((452-540)*dist/fpx)-upv*((960-556)*dist/fpx)
    t1=Vector((lerp(-0.42,0.05,k),0,lerp(1.62,0.62,k))); tgt=t0.lerp(t1,tw)
    p=tgt+dv*dist
    key_cam(cam,f,p,tgt)
linear_all(); fix_quats()
export_anchors("B",{"space_top":(grp,(0,-1.0,H/2)),"space_bot":(grp,(0,-1.0,-H/2)),"space_l":(grp,(-1.0,-1.0,H/2)),"space_r":(grp,(1.0,-1.0,H/2)),
  "rack_bot":(rack,(0,-1.0,-H/2)),"rack_top":(rack,(0,-1.0,2.5*H)),"rack_tl":(rack,(-1.0,-1.0,2.5*H)),"rack_tr":(rack,(1.0,-1.0,2.5*H)),
  "r13_l":(rack,(-1.0,-1.0,H/2)),"r13_r":(rack,(1.0,-1.0,H/2)),"r23_l":(rack,(-1.0,-1.0,1.5*H)),"r23_r":(rack,(1.0,-1.0,1.5*H)),"r0_l":(rack,(-1.0,-1.0,-H/2)),"r0_r":(rack,(1.0,-1.0,-H/2)),
  "tw_top":(blades[17][0],(-0.8,-0.5,0)),"tw_bot":(blades[0][0],(-0.8,-0.5,0))},F0,F1)
run(a,F0,F1,"B")
