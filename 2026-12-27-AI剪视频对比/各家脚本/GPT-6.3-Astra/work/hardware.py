import numpy as np,math,random
from math import sin,cos,pi
from functools import lru_cache
import fan
def rgb(col):
 if isinstance(col,str):return np.array(tuple(bytes.fromhex(col)))/255
 return np.array(col)
def norm(v): return v/np.linalg.norm(v)
def rx(t):
 c,s=cos(t),sin(t)
 return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(t):
 c,s=cos(t),sin(t)
 return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(t):
 c,s=cos(t),sin(t)
 return np.array([[c,-s,0],[s,c,0],[0,0,1]])
class Model:
 def __init__(self): self.ar=[]
 def mesh(self):return np.array(self.ar,dtype='f4').reshape(-1,9)
 def join(self,m,rot=np.eye(3),origin=(0,0,0),scale=1):
  d=m.mesh() if type(m)==Model else m
  self.ar.extend(np.column_stack((d[:,:3]@rot.T*scale+origin,d[:,3:6]@rot.T,d[:,6:])))
 def quad(self,a,b,c,d,col):
  n=norm(np.cross(np.subtract(b,a),np.subtract(c,a)))
  k=(*n,*rgb(col))
  self.ar.extend([(*v,*k) for v in (a,b,c,a,c,d)])
 def box(self,pos,size,col,bev=0):
  x,y,z=pos;w,h,d=[a/2 for a in size]
  if not bev:
   C=rgb(col)
   for u,v,i in [(0,1,2),(1,2,0),(2,0,1)]:
    for k in [-1,1]:
     n=[0,0,0];n[i]=k
     for a,b in [(-1,-1),(1,-1),(1,1),(-1,-1),(1,1),(-1,1)]:
      p=list(pos);p[u]+=a*size[u]*.5;p[v]+=b*size[v]*.5;p[i]+=k*size[i]*.5
      self.ar.append((*p,*n,*C))
   return
  q=min(w*.55,h*.55,bev);e=min(d*.44,q*.33)
  def ring(t,f):
   a=w-f;b=h-f;r=q-f*.5
   return [(x+u,y+v,z+t) for u,v in [(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]]
  rings=[ring(-d,e),ring(-d+e,0),ring(d-e,0),ring(d,e)]
  for i in range(8):
   for j in range(3):
    a,b=rings[j],rings[j+1];self.quad(a[i-1],a[i],b[i],b[i-1],col)
   for j,sign in [(0,-1),(3,1)]:
    k=(0,0,sign,*rgb(col))
    self.ar.extend([(*v,*k) for v in [(x,y,z+d*sign),rings[j][i-1],rings[j][i]]])
 def cyl(self,p,r,h,col,N=36,r2=None):
  x,y,z=p; r2=r if r2==None else r2
  for i in range(N):
   a,b=i*2*pi/N,(i+1)*2*pi/N; u,v=(x+r*cos(a),y+r*sin(a),z-h/2),(x+r*cos(b),y+r*sin(b),z-h/2);s,t=(x+r2*cos(a),y+r2*sin(a),z+h/2),(x+r2*cos(b),y+r2*sin(b),z+h/2)
   self.quad(u,v,t,s,col)
   for sign,U,V in [(-1,u,v),(1,s,t)]:
    k=(0,0,sign,*rgb(col))
    self.ar.extend([(*q,*k) for q in [(x,y,z+sign*h/2),U,V]])
 def rod(self,p,q,r,col,N=8):
  v=np.subtract(q,p)
  if np.linalg.norm(v)<1e-7:return
  n=norm(v);b=norm(np.cross(n,[1,0,0] if abs(n[0])<.8 else [0,1,0]));c=np.cross(n,b)
  for i in range(N):
   a=i*2*pi/N;d=a+2*pi/N;u=r*(b*cos(a)+c*sin(a));w=r*(b*cos(d)+c*sin(d))
   self.quad(p+u,p+w,q+w,q+u,col)
silver='c6d2dc';white='e9eced';titan='64748a';black='101a26';cyan='51f6ff';copper='e49643';gold='f5ba60';navy='293c58'; circuit='436782'
def wing():
 m=Model();b=m.box
 b((0,0,0),(1.30,1.39,.067),silver,.039)
 b((0,0,.037),(1.266,1.362,.014),navy)
 for j in range(8):
  for i in range(6):
   x=(i-2.5)*.21;y=(j-3.5)*.169
   b((x,y,.048),(.201,.161,.01),['14317e','1c408c','153779','203581'][(i*2+j*j+i*j)%4],.011)
   for k in [-1,0,1]:b((x+k*.059,y,.054),(.0027,.155,.002),'669de7')
 for j in [-1,1]:
  for i in [-1,1]:b((i*.645,j*.58,.013),(.045,.14,.126),gold)
  b((0,j*.69,.04),(1.29,.017,.026),white)
 return m.mesh()
def craft():
 m=Model();b=m.box;c=m.cyl
 # Insulated bus and its ribbed framework
 b((0,0,0),(1.38,1.55,1.06),titan,.10)
 rnd=random.Random(852)
 for side in [-1,1]:
  b((side*.70,0,0),(.045,1.45,1.02),copper)
  for j in range(10):b((side*.728,(j-4.5)*.14,0),(.028,.023,.98),gold)
  for j in [-1,1]:
   b((side*.65,j*.73,0),(.095,.09,1.15),silver)
   b((side*.645,0,j*.51),(.12,1.56,.083),white)
   b((0,side*.724,j*.515),(1.37,.1,.11),silver)
  b((0,side*.77,-.1),(1.21,.035,.75),black)
  for k in range(20): b(((k-9.5)*.06,side*.805,-.1),(.028,.08,.70),silver)
  m.rod((side*.56,0,0),(side*1.09,0,0),.062,silver,16)
  for j in [-1,1]:
   m.rod((side*.715,.04*j,0),(side*.995,j*.45,0),.021,silver)
   m.rod((side*.905,-.09,0),(side*.905,.09,0),.081,copper,12)
  b((side*.46,0,.543),(.27,1.37,.053),gold,.035)
  for k in range(12):
   b((side*.46,(k-5.5)*.11,.575),(.265,.011,.017),copper)
  for j in [-1,1]:
   b((side*.48,j*.51,.59),(.245,.225,.069),silver,.031)
   for k in range(4): b((side*.48,j*.51+(k-1.5)*.042,.627),(.19,.022,.008),black)
  for k in range(4):
   b((side*.636,(k-1.5)*.425,.572),(.066,.08,.07),navy)
   c((side*.636,(k-1.5)*.425,.617),.019,.035,white,8)
 for j in range(3):
  b((0,(j-1)*.44,.563),(.607,.415,.115),white,.04)
  for k in range(3):b((-.195+k*.19,(j-1)*.44+.115,.629),(.13,.045,.02),titan)
  b((0,(j-1)*.44-.045,.631),(.52,.139,.03),navy,.018)
  for k in range(8):b(((k-3.5)*.061,(j-1)*.44-.045,.65),(.026,.102,.016),cyan if (k+j)%3==0 else titanium)
 for side in [-1,1]:
  for j in [-1,1]:
   b((side*.32,j*.77,.445),(.08,.05,.32),gold)
   m.rod((side*.44,side*.72,.29),(side*.44,side*1.085,.29),.032,silver)
   m.rod((side*.44,side*1.07,.29),(side*.44,side*1.43,.29),.011,white)
 # dish
 D=Model()
 D.cyl((0,0,-.18),.082,.32,titan,20)
 for i in range(8):
  r=i*.048;R=r+.048
  for k in range(48):
   P=lambda v,j:(v*cos(j*pi/24),v*sin(j*pi/24),v*v*1.16)
   if i>0:D.quad(P(r,k),P(R,k),P(R,k+1),P(r,k+1),white)
   if i==7:D.quad(P(R,k),(*P(R,k)[:2],.132),(*P(R,k+1)[:2],.132),P(R,k+1),gold)
 D.cyl((0,0,.166),.023,.329,titan)
 D.cyl((0,0,.342),.057,.08,gold)
 for i in range(3):
  a=i*2*pi/3;D.rod((.375*cos(a),.375*sin(a),.163),(0,0,.34),.008,titan)
 m.join(D,rx(-1.06)@ry(.3),(-.135,1.04,.08))
 c((.36,-.74,.43),.217,.28,titan);c((.36,-.74,.609),.202,.08,silver)
 c((.36,-.74,.655),.167,.04,black);c((.36,-.74,.68),.118,.026,'255593')
 c((.36,-.74,.702),.096,.023,'05152c')
 return m.mesh()
titanium=titan
def tray():
 m=Model();b=m.box
 b((0,0,0),(2.02,.121,1.27),silver,.038)
 b((0,.07,0),(1.934,.025,1.16),'105567')
 for i in range(4):
  for k in range(2):
   x=(i-1.5)*.467;z=(k-.5)*.528
   b((x,.105,z),(.402,.055,.404),black)
   b((x,.142,z),(.34,.027,.34),cyan)
   b((x,.16,z),(.257,.018,.257),'4fa6bf')
   for v in [-1,1]:
    b((x+v*.19,.14,z),(.024,.035,.373),gold)
 b((0,0,.643),(1.94,.098,.045),black)
 for i in range(4):
  x=(i-1.5)*.467
  b((x,0,.669),(.43,.085,.018),titan)
  for j in range(6):b((x+(j-2.5)*.06,0,.681),(.041,.069,.012),cyan if j==0 else black)
 for i in [-1,1]:b((i*.988,.04,.63),(.034,.177,.097),white)
 return m.mesh()
def processor():
 m=Model();b=m.box;r=random.Random(301)
 b((0,0,-.19),(6.55,6.55,.22),'0d2233')
 for j in range(4):
  layer=Model()
  B=layer.box
  for i in range(-23,24):
   x=i*.048;y=1.32+r.uniform(.01,.48);X=x*1.48;Y=y+abs(X-x)
   col=r.choice(['376389','1b485b','26516a','226279',copper,'367986'])
   layer.rod((x,1.1,-.074),(x,y,-.074),.006,col,5);layer.rod((x,y,-.074),(X,Y,-.074),.006,col,5);layer.rod((X,Y,-.074),(X,3.22,-.074),.006,col,5)
   layer.cyl((X,Y,-.076),.015,.018,gold,7)
   if i%3==0:
    y=Y+.15+r.random()*.65
    B((X,y,-.05),(.079,.148,.068),black)
    for s in [-1,1]: B((X,y+s*.062,-.047),(.085,.035,.075),silver)
  for i in [-1,1]:
   for k in range(3):
    x=i*(1.64+.47*k)
    B((x,.567,-.019),(.395,.913,.126),black,.045)
    B((x,.567,.049),(.35,.837,.02),navy,.025)
    for h in range(13):
     B((x,(h-6)*.059+.55,.061),(.31,.018,.02),titan)
  m.join(layer,rz(j*pi/2))
 for j in range(4):
  K=Model()
  for i in range(35):
   K.box(((i-17)*.06,1.178,.022),(.026,.188,.048),gold)
  m.join(K,rz(j*pi/2))
 b((0,0,.03),(2.3,2.3,.195),black,.128)
 b((0,0,.13),(2.17,2.17,.067),silver,.103)
 b((0,0,.17),(2.09,2.09,.043),titan,.087)
 b((0,0,.19),(2.03,2.03,.02),black,.081)
 for i in range(2):
  for j in range(2):
   x=(i-.5)*.982;y=(j-.5)*.982
   b((x,y,.205),(.955,.955,.021),'164063',.034)
   for k in range(7):
    for h in range(9):
     b((x+(k-3)*.127,y+(h-4)*.098,.22),(.116,.083,.015),r.choice(['295486','283d70','456692','236589','215880']))
 return m.mesh()
def radiator():
 m=Model();b=m.box
 b((0,0,0),(2.7,1.71,.134),silver,.058)
 for i in range(6):
  x=(i-2.5)*.44
  b((x,0,.075),(.427,1.621,.073),titan,.02)
  for j in range(11):
   b((x+(j-5)*.0368,0,.12),(.027,1.542,.043),'eff5ff')
  for k in [-1,1]:
   b((x,k*.742,.134),(.39,.024,.06),silver)
   b((x,k*.82,.063),(.112,.097,.113),gold)
 for k in [-1,1]:
  m.rod((k*1.3,-.865,-.091),(k*1.3,.861,-.091),.051,copper)
 return m.mesh()
def build():
 housing,rotor=fan.meshes()
 return dict(bus=craft(),wing=wing(),tray=tray(),chip=processor(),housing=housing,rotor=rotor,rad=radiator())

