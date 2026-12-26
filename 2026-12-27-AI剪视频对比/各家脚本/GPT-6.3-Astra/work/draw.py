from engine import *
from functools import lru_cache
from math import atan2,hypot
def colf(c):return tuple(rgb(c))
MINT='63f4e0';AQUA='75dfff';CREAM='fffafa';DIM='b0c5d6';AMBER='ffb358';RED='ff775c'
# Screen-space antialiased round segments, strokes and soft light.
vert="""#version 330
uniform vec2 C,S,axis;
out vec2 uv,local;
void main(){
 uv=vec2(gl_VertexID&1,gl_VertexID>>1);
 local=(uv-.5)*S;
 vec2 P=mat2(axis.x,axis.y,-axis.y,axis.x)*local+C;
 gl_Position=vec4(P/vec2(540.,960.)-1.,0.,1.);
}
"""
flat=program(vert,"""#version 330
in vec2 local,uv;
out vec4 frag;
uniform vec4 color;
uniform vec4 data;
uniform float rad;
void main(){
 float k=1.;
 if(data.w==0.) {
   vec2 d=abs(local)-data.xy;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-rad;
   k=1.-smoothstep(-.82,.82,sd);
 } else if (data.w==1.){
   float d=length(local/data.xy);
   float a=atan(local.y/data.y,local.x/data.x)+3.141593;
   k=(1.-smoothstep(-.85,.85,abs(d-1.)*min(data.x,data.y)-rad))*smoothstep(-.002,.002,data.z-a);
 } else if (data.w==2.) {
   float x=length(local/data.xy);
   k=exp(-x*x*4.)*(1.-smoothstep(.8,1.,x));
 } else if (data.w==3.) k=smoothstep(0.,1.,uv.y);
 else if(data.w==4.) k=1.-smoothstep(0.,1.,uv.y);
 frag=vec4(color.rgb,k*color.a);
}
""")
fl=ctx.vertex_array(flat,[])
ty=program(vert,"""#version 330
in vec2 local,uv;out vec4 frag;
uniform sampler2D sheet;
uniform vec4 ink;
void main(){
 vec3 a=texture(sheet,uv).rgb;
 float shadow=a.g*.86;float alpha=a.r+shadow*(1.-a.r);
 frag=vec4(ink.rgb*a.r/max(.001,alpha),alpha*ink.a);
}
""")
ty['sheet']=5
tl=ctx.vertex_array(ty,[])
def ui():
 ctx.disable(gl.DEPTH_TEST)
 ctx.enable(gl.BLEND)
def geo(x,y,w,h,col,a=1,rot=0,mode=0,rad=0,progress=1):
 if a<=0 or min(w,h)<=.01:return
 flat['axis'].value=(cos(rot),sin(rot));flat['C'].value=(x,y);flat['S'].value=(w+4+rad*2,h+4+rad*2)
 flat['data'].value=(w*.5,h*.5,progress*pi*2,mode);flat['color'].value=(*colf(col),a);flat['rad'].value=rad
 fl.render(gl.TRIANGLE_STRIP,vertices=4)
def line(x,y,u,v,col,w=2,a=1):
 geo((x+u)/2,(y+v)/2,hypot(x-u,y-v),.01+.001,col,a,atan2(v-y,u-x),rad=w*.5)
def bar(x,y,w,h,col,a=1,r=0,rot=0):
 geo(x,y,w-2*r,h-2*r,col,a,rot,0,r)
def glow(x,y,r,col=MINT,a=.65,h=None):
 geo(x,y,2*r,2*(h or r),col,a,0,2)
def dot(x,y,r,col=MINT,a=1):
 geo(x,y,.1,.1,col,a,0,0,r)
def ellipse(x,y,rx,ry,col,w=2,a=1,rot=0,pr=1):
 geo(x,y,2*rx,2*ry,col,a,rot,1,w*.5,pr)
def path(points,col,w=2,a=1):
 for A,B in zip(points,points[1:]):line(*A,*B,col,w,a)
def ping(x,y,r,col=MINT,a=1):
 glow(x,y,r*6,col,.58*a);dot(x,y,r,col,a);dot(x,y,r*.5,CREAM,a)
@lru_cache(maxsize=80)
def font(size,wt):
 f=ImageFont.truetype('work/font.ttf',size);f.set_variation_by_axes([wt])
 return f
@lru_cache(maxsize=320)
def raster(txt,size,wt,shade):
 f=font(size,wt)
 l,t,r,b=f.getbbox(txt)
 W=r-l+52;H=b-t+52
 m=Image.new('L',(W,H))
 d=ImageDraw.Draw(m)
 d.text((26-l,26-t),txt,fill=255,font=f)
 bkg=Image.new('L',(W,H))
 if shade:
  sh=ImageDraw.Draw(bkg)
  sh.text((26-l,29-t),txt,fill=235,font=f,stroke_width=3 if shade==2 else 2,stroke_fill=220)
  bkg=bkg.filter(ImageFilter.GaussianBlur(2 if shade==2 else 4))
 im=Image.merge('RGB',(m,bkg,m))
 tex=ctx.texture((W,H),3,im.tobytes());tex.build_mipmaps()
 return tex,W,H
def text(txt,x,y,size=52,col=CREAM,wt=700,a=1,anchor='c',scale=1,shade=1,rot=0,maxw=1500):
 if a<=0 or scale<.01:return
 sheet,w,h=raster(txt,size,wt,shade);sheet.use(5)
 scale=min(scale,maxw/(w-52))
 if anchor=='l':x+=(w-52)*scale/2
 if anchor=='r':x-=(w-52)*scale/2
 ty['ink'].value=(*colf(col),a);ty['C'].value=(round(x),round(y));ty['S'].value=(w*scale,h*scale);ty['axis'].value=(cos(rot),sin(rot))
 tl.render(gl.TRIANGLE_STRIP,vertices=4)
def gradient(y1,y2,col='030913',a=.83):
 geo(540,(y1+y2)/2,1090,abs(y2-y1),col,a,mode=3 if y1<y2 else 4)
def subtitle(f):
 sf,s=sub(f);dt=(f-sf)/30
 # Constant baseline, independently accented key phrases
 priority=['AI 机房','AI 服务器','72 颗 GPU','三分之一','太费电','几乎全天','最高','宇宙射线','0 变成 1','自己恢复','最早','12 颗','10 个','一颗卫星','辐射出去','散热板','没有空气','地面的 8 倍']
 key=next((k for k in priority if k in s),None)
 if '8 倍' in s:key='8 倍'
 if '热'==s[-1]:key='热'
 if s.endswith('太空'):key='太空'
 if s.endswith('错了'):key='错了'
 if '2027' in s:key='2027 年'
 if '三体计算星座' in s:key='三体计算星座'
 size=67
 while font(size,780).getlength(s)>884:size-=1
 pieces=[(s,CREAM)]
 if key:
  L,R=s.split(key)
  pieces=[(L,CREAM),(key,AMBER if key in ['热','错了','没有空气','散热板','辐射出去'] else MINT),(R,CREAM)]
 fnt=font(size,780)
 w=sum(fnt.getlength(z) for z,col in pieces);x=515-w/2
 yc=1478+(1-ease((dt+.033)*6))*9
 for z,c in pieces:
  if z and z.strip():
   l,u,r,d=fnt.getbbox(z)
   text(z,x+(l+r)/2,yc+(u+d)/2-size*.8,size,c,780,shade=2)
  x+=fnt.getlength(z)
def tag(title,t,accent=MINT,y=208,x=86):
 p=ease((t+.02)/.4)
 line(x,y,x+49*p,y,accent,5,p)
 text(title,x+68,y-1,32,accent,610,p,'l',shade=1)
def heading(title,t,accent=CREAM,y=340,x=82,size=88,w=883):
 p=ease((t+.07)/.48)
 text(title,x,y+33*(1-p),size,accent,810,p,'l',maxw=w)
def footer(t):
 text('概念示意',82,1314,32,CREAM,520,.90*ramp(t,0,.4),'l')
def rail(t,fade=1):
 # Small timing mark near the lower title-safe boundary
 x1=405;x2=635;y=1570
 line(x1,y,x2,y,'d3e7ff',2,.20*fade)
 line(x1,y,x1+(x2-x1)*t/61.3,y,MINT,3,.87*fade)
 dot(x1+(x2-x1)*t/61.3,y,4,MINT,.94*fade)
