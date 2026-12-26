import os,sys,math,subprocess,time
from pathlib import Path
import numpy as np,moderngl as gl
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageColor
from functools import lru_cache
from hardware import *
from timeline import *
W,H=1080,1920
ctx=gl.create_standalone_context()
ctx.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
res=(W,H)
frame=ctx.simple_framebuffer(res,samples=4)
frame.use()
target=ctx.simple_framebuffer(res)
def swap():
 ctx.copy_framebuffer(target,frame)
 return target.read(components=3,alignment=1)
def program(vert,frag):return ctx.program(vertex_shader=vert,fragment_shader=frag)
def code(p):return Path('work/'+p+'.glsl').read_text(encoding='utf8')
bg=program("""#version 330
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,.99,1.);}
""",code('space'))
obj=program("""#version 330
in vec3 p,N,c;
out vec3 normal,col,view,local;
uniform mat3 rot;
uniform vec3 trans;uniform float scale;
void main(){
 vec3 world=scale*rot*p+trans;
 float perspective=1.-world.z/2450.;
 gl_Position=vec4(world.xy/vec2(540.,-960.),-world.z/2800.,perspective);
 normal=rot*N;col=c;local=p;
 view=vec3(-world.xy,2450.-world.z);
}
""",code('model'))
B=ctx.vertex_array(bg,[])
V={k:ctx.vertex_array(obj,[(ctx.buffer(m.astype('f4').tobytes()),'3f 3f 3f','p','N','c')]) for k,m in build().items()}
Image.MAX_IMAGE_PIXELS=None
maps=[]
for i,(name,f) in enumerate([('daylight','earth'),('cloud','clouds'),('black','night')]):
 im=Image.open('work/'+f+'.jpg')
 if i==2:im.draft('RGB',(5100,2500))
 im=im.convert('RGB')
 tx=ctx.texture(im.size,3,im.tobytes());tx.use(i);maps.append(tx);bg[name]=i
person=ctx.texture((1500,1800),3);person.use(3);bg['person']=3
def sky(t,sphere=(0,0,0),sun=(0,0,0),light=(-.9,.45,.04),lon=.78,tilt=.43,bright=1,face=0,zoom=1,port=(.5,850,300),mask=.9,scene=(500,900,500,0)):
 frame.use()
 frame.clear(0,0,0,1)
 ctx.disable(gl.DEPTH_TEST|gl.BLEND)
 if face:
  fn=round(where(round(t*30))*30000/1001)
  if not Path('work/speaker/%04d.jpg'%fn).exists():raise Exception((fn,t,where(round(t*30))))
  person.write(Image.open('work/speaker/%04d.jpg'%fn).convert('RGB').tobytes())
 for k,v in list(locals().items()):
  if k in bg:bg[k].value=v
 bg['time'].value=t
 B.render(vertices=3)
 ctx.enable(gl.DEPTH_TEST)
def model(name,x,y,sz,rot=np.eye(3),offset=(0,0,0),mode=(0,0,0)):
 obj['rot'].write(rot.T.astype('f4').tobytes())
 obj['scale'].value=sz
 obj['trans'].value=tuple(np.array([x-540,960-y,0])+rot@np.array(offset)*sz)
 obj['mode'].value=mode
 V[name].render()
def satellite(x,y,s,R,open=1,angle=.0):
 model('bus',x,y,s,R)
 for sign in [-1,1]:
  for i in range(2):
   mat=ry(-sign*(1-open)*1.40)
   p=R@(np.array([sign*.99,0,0])+mat@np.array([sign*(.65+i*1.34),0.,0.]))
   U=R@mat@rx(angle)
   model('wing',x,y,s,U,U.T@p)
def smooth(t):
 t=max(0,min(t,1));return t*t*(3-2*t)
def ramp(t,a,b):return smooth((t-a)/(b-a))
def ease(t):return 1-(1-max(0,min(t,1)))**3
def test():
 for i in range(6):
  t=[2.,4.,7.,14.,27.,36.][i]
  if i==0:sky(t,face=1,zoom=1,port=(.5,827,260))
  if i==1:
   sky(t,(960,2540,1660),(273,1034,.83),light=(-.96,.24,.15))
   satellite(530,827,147,rz(.51)@ry(-.24)@rx(.45),angle=-.17)
  if i==2:
   sky(t,scene=(520,900,500,.83))
   for j in range(9):model('tray',518,873,308,rx(.44)@ry(-.52),(0,(j-4)*.295,0))
  if i==3:
   sky(t,(539,911,396),(20,590,1.),light=(-.85,.35,.5),mask=.5)
   satellite(536,977,62,rz(-.23)@ry(.5)@rx(.25))
  if i==4:
   sky(t,(1960,2240,1540),scene=(531,920,400,.92))
   model('housing',530,874,346,rx(.18)@ry(-.35)@rz(-.09))
   model('rotor',530,874,346,rx(.18)@ry(-.35)@rz(1.14))
  if i==5:
   sky(t,scene=(510,800,470,.8))
   model('chip',519,961,310,rx(.6)@rz(-.63),mode=(0,.4,0))
  Image.frombytes('RGB',res,swap()).resize((486,864)).save('work/test%d.jpg'%i,quality=93)
if __name__=='__main__':test()
