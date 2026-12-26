from draw import *
def orb_xy(x,y,w,h,ang,t):
 a=w*cos(t);b=h*sin(t)
 return x+a*cos(ang)-b*sin(ang),y+a*sin(ang)+b*cos(ang)
def orbit(x,y,w,h,ang,start,end,col,stroke=2,alpha=1):
 P=[orb_xy(x,y,w,h,ang,start+(end-start)*i/85) for i in range(86)]
 path(P,col,stroke,alpha)
 return P[-1]
def corner(x,y,L,c,a=1):
 for i in [-1,1]:
  for j in [-1,1]:
   path([(x+L*i-L*i*.21,y+L*j),(x+L*i,y+L*j),(x+L*i,y+L*j-L*j*.21)],c,3,a)
def talking(t,start,typ):
 dt=t-start
 h=1-ease(dt/.4)
 zoom=.955+.038*sin(dt*.95)
 cx=.495
 if typ==0:zoom=.982+.017*dt;cx=.482
 if typ==1:cx=.497;zoom=.945+.065*ramp(dt,.8,1.43)
 if typ==2:cx=.493;zoom=.955+.056*ramp(dt,1.05,1.78)
 if typ==3:cx=.493;zoom=.939+.045*dt
 if typ==4:cx=.491;zoom=.98
 if typ==5:cx=.477;zoom=.951+.05*dt
 if typ==6:cx=.496;zoom=.935+.062*ramp(dt,.88,2.47)
 drop=ramp(t,2.23,2.57) if typ==0 else 0
 sky(t,(1070,3010-drop*510,1290),(59,1736-drop*445,.49),face=1-drop,zoom=zoom,port=(cx,837+215*drop,364 if typ==0 else 302),mask=.81,light=(-.69,.86,-.06),lon=.85+t*.003)
 ui()
 if typ==0:
  a=1-drop
  p=dt*.80
  X,Y=540,206-210*drop
  A=orbit(X,Y,461,98,-.099,3.17,6.17,MINT,2,.48*a)
  B=orbit(X,Y,461,98,-.099,.02,3.19,AQUA,2,.55*a)
  pos=orb_xy(X,Y,461,98,-.099,3.66+p)
  ping(*pos,8,MINT,a)
  text('AI 机房',514,Y-4,110,CREAM,880,a,'r',1+.023*ease(dt/.42))
  text('上太空',531,Y-4,110,MINT,880,a,'l',1+.023*ease(dt/.42))
 elif typ in (1,2,3):
  n=['','01','02','03'][typ];title=['','供电','散热','宇宙射线'][typ];C=[MINT,MINT,AMBER,AQUA][typ]
  p=ease((dt+.07)/.32)
  x=511-((len(title)-2)*40)
  text(n,x-72,192+21*(1-p),66,C,550,p,'r')
  line(x-38,168,x-52,219,C,4,p)
  text(title,x-14,190+13*(1-p),69,CREAM,820,p,'l')
 elif typ==4:
  text('什么时候发射？',522,199+14*h,69,CREAM,790,1-h)
 elif typ==5:
  text('中国进展',521,199+14*h,72,MINT,810,1-h)
 elif typ==6:
  a=1-ramp(dt,1.93,2.25)
  P=orbit(536,202,415,71,-.13,.12,3.34,AQUA,2,a*.57)
  t0=dt*1.37+.33
  ping(*orb_xy(536,202,415,71,-.13,t0),8,MINT,a)
  text('再过几年…',514,180,71,CREAM,740,a,'c')
def hero(t):
 d=t-2.5333
 a=ease(d/.87);z=ramp(d,2.53,3.77)
 sky(t,(880+35*d,2580+140*(1-a)+37*d,1660+29*d),(242-52*d,1094+154*(1-a)-23*d,.83),light=(-.78,.37,-.17+.095*d),lon=.744+.012*d,tilt=.61)
 R=rz(.524+.092*sin(.93*d))@ry(-.58+.205*d)@rx(.43-.03*d)
 x,y=507+24*sin(d),833+384*(1-a)-39*d+42*z
 satellite(x,y,112+26*a+17*d+64*z,R,.43+.57*ease(d/.92),-.1-.15*sin(.9*d))
 ui()
 p=ease((d+.05)/.5)
 tag('NVIDIA   ×   SpaceX',d)
 heading('太空 AI 服务器',d-.04)
 if d>=.95:
  r=ease((d-.95)/.52);y1=y+155+(18*d)
  path([(x,y+124),(x-129,y1+95),(x-359,y1+95)],MINT,2.5,r)
  ping(x,y+124,7,MINT,r)
  text('Kyber Galaxy',x-359,y1+140,39,CREAM,650,r,'l')
 footer(d)
def stack(t):
 d=t-5.9
 a=ramp(d,2.32,3.32)
 sky(t,scene=(526,870,562,1.17))
 R=rx(.68-.114*d)@ry(-.63+.159*d)
 for j in range(9):
  p=ease((d+.181-.109*j)/.622)
  y=(j-4)*(.285+.032*sin(d))*(1-a)+((j-4)*.199)*a
  v=245+26*min(1,d)+23*a
  if p>.001:model('tray',513+1170*(1-p),916+87*a,v,R,(0,y,0),mode=(0,0,(1-p)*.43))
 ui()
 b=ramp(d,2.78,2.99)
 if d<2.78:
  tag('算力配置',d)
  text('72',84,361-55*b,157,MINT,830,(1-ramp(d,2.54,2.78))*ease(d/.55),'l',.94+.06*ease(d/.6))
  text('颗 GPU',302,383-55*b,72,CREAM,750,(1-ramp(d,2.54,2.78))*ease(d/.55),'l')
 if b>0:
  tag('服务器体积目标',d-2.77)
  text('地面版的',88,361+36*(1-b),64,CREAM,760,b,'l')
  text('1/3',366,331+36*(1-b),144,MINT,820,b,'l')
  y=528
  for i in range(3):
   bar(211+i*267,y,253,33,'385066',b,6)
  size=786-533*ramp(d,3,3.97)
  bar(85+size/2,y,size,33,MINT,b,6)
  for i in [1,2]:bar(85+267*i-7,y,14,38,'0b1728',b)
  text('地面版',869,461,35,DIM,550,b,'r')
 footer(d)
def solar(t):
 d=t-13.56667
 a=ramp(d,2.32,3.53)
 x=554+334*a;y=921+1203*a;rad=367+1153*a
 sky(t,(x,y,rad),(105+95*a,605+94*a,.99),light=(-.83,.38,.38),lon=.737+.019*d,tilt=.53,bright=1-.63*a)
 ui()
 theta=2.86-.747*d
 phi=-.66
 if a<.112:
  strength=1-ramp(a,0.,.11)
  orbit(x,y,507,230,phi,0,pi,'a2dce6',2,.9*strength)
  orbit(x,y,507,230,phi,pi,3.36,MINT,2,.63*strength)
  u,v=orbit(x,y,507,230,phi,3.13,theta,MINT,4,.95*strength)
  for offset in [-29,0,29]:
   line(105+95*a,605+94*a+offset,u-33,v+offset,AMBER,2,strength*.63)
 u,v=orb_xy(x,y,507,230,phi,theta)
 sx=(1-a)*u+a*(514+42*sin(d));sy=(1-a)*v+a*(839-16*(d-3.5))
 ctx.disable(gl.BLEND);ctx.enable(gl.DEPTH_TEST)
 satellite(sx,sy,(1-a)*(25+20*sin(theta))+a*(120+19*(d-3.3)),rz(.39-.15*sin(d)-.21*ramp(d,3.16,4.94))@ry(-.53+.11*d)@rx(.26),angle=-.32)
 ui()
 if a<.98:
  tag('轨道供电',d)
  heading('几乎全天受光',d-.25)
 else:
  gradient(1050,1560,'020912',.53)
  gradient(630,0,'030814',.94)
  tag('同一块太阳能板',d-3.4,AMBER)
  heading('发电量最高',d-3.46,CREAM,y=330,size=66)
  tt=ease((d-3.72)/.81)
  text('8',454,311+31*(1-tt),158,AMBER,830,tt,'l',.85+.15*tt)
  text('倍',568,332,63,CREAM,750,tt,'l')
  p=ramp(d,4.55,5.12)
  for j in range(2):
   y=1100+106*j
   text(['地面','轨道'][j],95,y,41,CREAM,690,p,'l')
   x=215
   for i in range([1,8][j]):
    k=ease((d-4.55-.105*i)/.39)
    bar(x+i*83+38,y,75,46,[CREAM,AMBER][j],k*.97,5)
  text('Google 研究估算',93,1301,35,CREAM,570,p,'l')
def fan_shot(t):
 d=t-23.7
 p=ease(d/.79);hot=ramp(d,1.6,3.)
 sky(t,(1875+28*d,2386-41*d,1590),scene=(517,928,390,.74),lon=.828+.008*d)
 R=rx(.36-.09*d)@ry(-.97+.62*p+.117*d)@rz(-.135+.065*d)
 s=305+43*p
 model('housing',516,860+94*(1-p),s,R)
 model('rotor',516,860+94*(1-p),s,R@rz(-2.2*d-.62*d*d))
 ui()
 tag('真空环境',d,AMBER)
 heading('没有空气',d)
 a=ease((d-1.49)/.49)
 if a>0:
  w=288*a
  glow(517,1309,446,'091728',.87,117)
  text('无法靠对流散热',508,1304,48,AMBER,750,a)
  line(528-w,1361,528+w,1361,AMBER,2.6,a)
def heat(t):
 d=t-27.533
 a=ease(d/.74)
 sky(t,(1800+72*d,2540,1570),(135,1090,.23),light=(-.79,.71,.26),lon=.781+.007*d,scene=(386,877,661,.65))
 R=rz(-.184+.077*d)@rx(-.87+.056*d)@ry(.25-.105*d)
 x=521;y=976;s=263+48*a
 model('rad',x,y,s,R,(0,0,0),(.6+.16*sin(d*4),0,0))
 ui()
 tag('散热板',d,AMBER)
 heading('热辐射',d)
 # wisps track five emitting sites on the radiator
 for i in range(5):
  w=(i-2)*.458;ox,oy,oz=R@np.array([w,0,.13])*s
  xx=540+(x-540+ox)/(1-oz/2450);yy=960+(960-960-oy+y-960)/(1-oz/2450)
  glow(xx,yy,211,RED,.34,172)
  for k in range(2):
   u=(d*.652+.5*k-.078*i)%1
   b=ramp(d,.21,.7)*sin(pi*u)**.7
   pts=[]
   for j in range(24):
    v=u*.8+j/24*.33;pts.append((xx+26*sin(v*17-3*d+i*.2)+33*v,yy-420*v))
   path(pts,AMBER,4,b)
   ping(*pts[-1],5,AMBER,b)
 text('向太空释放热量',524,1302,42,AMBER,670,ramp(d,1.14,1.59))

def particles(t):
 d=t-32.5666667
 f=d-1.16;hit=max(0,1-abs(f)/.33)
 z=ramp(d,.97,2.45)
 flip=ramp(d,2.99,3.26)
 scan=ramp(d,5.75,7.2)
 fix=ramp(d,8.17,8.5)
 bad=flip-fix
 sky(t,scene=(504,867,435,1.05))
 r=rx(.63-.57*z-.056*sin(d))@rz(-.54+.54*z+.049*sin(1.43*d))
 size=268+115*z+8*d
 model('chip',514,945+48*(1-z),size,r,mode=(.17*bad,.74+hit*.65,.44*hit*hit))
 ui()
 gradient(692,-13,'020815',.98)
 gradient(1120,1925,'020815',1.)
 if d<1.78:
  tag('宇宙射线',d)
  heading('高能粒子',d)
  if f<.052:
   x=492-375*f;y=927+841*f
   for k in range(16):
    k1=k*14;k2=k1+14
    line(x+.446*k1,y-k1,x+.446*k2,y-k2,AMBER,8*(1-k/16),1-k/16)
   ping(x,y,16,AMBER)
   glow(x,y,138,AMBER,.43)
  if f>0:
   glow(493,927,533,AMBER,.97*hit)
   ellipse(493,927,570*f,570*f,AMBER,5,1-f/.63)
   rnd=random.Random(44)
   for _ in range(31):
    az=rnd.random()*2*pi;v=150+rnd.random()*560
    j=sin(az);i=cos(az);k=v*(f**.72)
    line(493+i*k,927+j*k,493+i*k*.77,927+j*k*.77,AMBER,3,1-f/.63)
 else:
  tag('芯片中的一位数据',d-1.78)
  if d<5.69:
   heading('单粒子翻转',d-1.78)
  elif d<8.19:
   heading('检测错误',d-5.69,AMBER)
  else:heading('恢复数据',d-8.19,MINT)
 a=ramp(d,1.51,2.04)
 if a>0:
  # Small data word, with the selected bit magnified
  glow(519,917,679,'020b1c',.94,464)
  for j in range(-3,4):
   x=520+j*121+(45 if j>0 else -45 if j<0 else 0)
   y=902
   if j==0:
    C=RED if bad>.5 else MINT
    gl=.35+.14*sin(d*4)
    glow(x,y,232,C,gl*a,255)
    corner(x,y,122,C,a)
    b=ramp(d,3.02,3.29)-ramp(d,8.21,8.49)
    if b<1:text('0',x,y-27*b,188,MINT,810,a*(1-b),scale=1-.19*b)
    if b>0:text('1',x,y+31*(1-b),188,RED,810,a*b,scale=1+.22*(1-b))
   else:
    bit='1000011'[j+3]
    text(bit,x,y,85,'d2e8f3',600,a*.91)
  a0=ramp(d,3.27,3.75)
  if d<5.78:
   text('0  →  1',520,1168,69,RED,760,a0)
   text('计算结果出错',520,1280,44,CREAM,680,ramp(d,3.87,4.35))
  elif d<8.3:
   x=80+440*scan
   b0=ramp(d,5.8,6)*ramp(d,8.28,8.)
   glow(x,912,78,AMBER,.38*b0,475)
   line(x,595,x,1140,AMBER,4,b0)
   text('发现异常',520,1227,51,AMBER,690,ramp(d,6.92,7.3))
  else:
   text('1  →  0',520,1176,69,MINT,770,fix)
   ellipse(520,901,135+267*fix,135+267*fix,MINT,3,1-fix)
def rocketmesh():
 m=Model()
 # generic two-stage concept launcher pointing along Z
 for a,b,r,s,c in [(-1.54,-1.42,.192,.211,navy),(-1.42,.33,.211,.211,white),(.33,.53,.211,.211,black),(.53,.972,.208,.208,silver),(.972,1.08,.211,.255,white),(1.08,1.6,.255,.255,white),(1.60,1.80,.255,.206,white),(1.8,1.98,.206,.118,white),(1.98,2.106,.118,.012,white)]:
  m.cyl((0,0,(a+b)*.5),r,b-a,c,60,s)
 for y0 in [-1.36,-1.3,.31,.55,1.08,1.57]:
  m.cyl((0,0,y0),.257 if y0>=1.08 else .213,.014,titan,56)
 for k in range(6):
  a=k*pi/3;x=.115*cos(a);y=.115*sin(a)
  m.cyl((x,y,-1.63),.066,.21,titan,20,.034)
  m.cyl((x,y,-1.735),.057,.009,gold,20)
 for i in range(4):
  a=i*pi/2
  m.rod((.219*cos(a),.219*sin(a),-1.4),(.219*cos(a),.219*sin(a),.19),.013,titan)
 V['rocket']=ctx.vertex_array(obj,[(ctx.buffer(m.mesh().tobytes()),'3f 3f 3f','p','N','c')])
rocketmesh()
def launch(t):
 d=t-43.4;u=d/2.267
 sky(t,(853,2410+d*190,1441),(130,1172+220*d,.99),light=(-.71,.47,-.37),lon=.84+.017*d)
 a=.40+.12*u
 R=rz(-a)@rx(-pi/2)@rz(.384*d)
 s=161+51*u;x=421+296*u;y=1086-534*u*u-70*u
 model('rocket',x,y,s,R)
 ui()
 v=sin(a);w=cos(a)
 x0=x-v*1.70*s;y0=y+w*1.70*s
 for k in range(31):
  l=k*.11*s
  glow(x0-v*l,y0+w*l,s*(.21+.019*k),AMBER,.55*math.exp(-k*.145),s*.33)
 for k in range(11):
  l=k*.076*s
  glow(x0-v*l,y0+w*l,s*(.155+.002*k),CREAM,.92*math.exp(-k*.093),s*.29)
 tag('马斯克预计',d,AMBER)
 text('最早',85,367,63,CREAM,730,ease(d/.32),'l')
 text('2027',230,326,142,AMBER,820,ease(d/.52),'l')
 text('年',595,366,61,CREAM,730,ease(d/.63),'l')
 footer(d)
def network(t):
 d=t-46.933333;a=ramp(d,5.22,6.20)
 x,y=528,974+80*a
 R=358+128*a
 sky(t,(x,y,R),(925+23*d,650-31*d,.47),light=(.92,.27,-.08),lon=.766+.013*d,tilt=.64,bright=.91)
 ui()
 # 12 satellites, evenly spaced on three conceptual orbital tracks
 points=[]
 for i in [-1,0,1]:
  rot=-.77+i*.38
  w=446;h=193+i*43
  e=ease((d-.2*(i+1))/.94)
  orbit(x,y,w,h,rot,0,pi*e,AQUA,2.1,.69*(1-a)*e)
  orbit(x,y,w,h,rot,pi,pi*2,CREAM,1.2,.39*(1-a)*e)
  for j in range(4):
   n=(i+1)*4+j
   angle=j*pi*.5+.64*i+.24*d+.04
   px,py=orb_xy(x,y,w,h,rot,angle)
   p=ease((d-1.05-n*.179)/.46)
   if p>0:
    glow(px,py,82,MINT,.42*p*(1-a))
    points.append((px,py,10.6*p*(1-a),rot+angle*.14))
 ctx.enable(gl.DEPTH_TEST);ctx.disable(gl.BLEND)
 for px,py,s,rot in points:
  if s>.04:satellite(px,py,s,rz(-rot)@rx(.14))
 if a>0:satellite(519+47*sin(d*1.65),904-49*a,98*a,rz(.487)@ry(.22*(d-6.91))@rx(.26))
 ui()
 tag('之江实验室',d)
 heading('三体计算星座',d,size=85)
 if a<1:
  z=ease((d-1.67)/.4)*(1-ramp(a,.05,.53))
  text('2025 年 5 月',89,471,52,DIM,590,z,'l')
  z=ease((d-2.98)/.45)*(1-ramp(a,.05,.53))
  text('12',536,452,104,MINT,810,z,'r')
  text('颗计算卫星',563,471,48,CREAM,710,z,'l')
 if a>.06:
  text('在轨验证',91,465,54,DIM,680,ramp(a,.62,1),'l')
  text('10',459,451,95,MINT,820,ramp(a,.62,1),'r')
  text('个 AI 模型和应用',481,464,51,CREAM,710,ramp(a,.62,1),'l')
 if a>0:
  for j in [-1,0,1]:
   x0=519+47*sin(d*1.65);y0=904-49*a
   U=x0+248*j;B=1241-56*abs(j)
   p=ease((d-5.96-.17*j)/.68);q=(d*1.22+j*.166)%1
   if p>0:
    line(x0,y0+100,U,B,MINT,2.1,p*.78)
    ping(x0+(U-x0)*q,y0+100+(B-100-y0)*q,5,MINT,p)
    dot(U,B,6,MINT,p)
    text(['天文','气象','遥感'][j+1],U,B+52,41,CREAM,650,p)
def end(t):
 d=t-57.9
 x=710-145*d;y=708+32*d
 sky(t,(701,2495,1380+d*45),(856,1137-66*d,.61),light=(.71,.41,-.88),lon=.781+.014*d,tilt=.577,bright=1.12)
 R=rz(.41-.221*d)@ry(-.483+.25*d)@rx(.268)
 satellite(x,y,97-7*d,R)
 ui()
 u,v=585,1235
 for i in range(3):
  r=((d+i*.62)/1.86)%1
  ellipse(u,v,133*r,43*r,MINT,3,(1-r)**.67)
 ping(u,v,9,MINT)
 for j in range(1):
  r=min(1,d/3.15)
  upper=r<.50;k=r*2 if upper else 2-2*r
  tx=x+(1-k)*(u-x);ty=y+87+(1-k)*(v-y-87)
  if j==0:line(x,y+87,u,v,AQUA,2,.49)
  ping(tx,ty,9,AMBER if upper else MINT,.91)
 a=ease((d-.26)/.68)
 text('下一条回复，来自太空？',517,296+36*(1-a),74,CREAM,810,a)
 text('地球影像  /  NASA Earth Observatory',518,408,30,DIM,540,.88*ease((d-.43)/.59))
 b=1-ramp(d,2.97,3.56)
 if b<1:bar(540,960,1100,1940,'020811',1-b)
def shot(f):
 t=f/30
 if f<76:talking(t,0,0)
 elif f<177:hero(t)
 elif f<325:stack(t)
 elif f<407:talking(t,325/30,1)
 elif f<632:solar(t)
 elif f<711:talking(t,632/30,2)
 elif f<826:fan_shot(t)
 elif f<937:heat(t)
 elif f<977:talking(t,937/30,3)
 elif f<1261:particles(t)
 elif f<1302:talking(t,1261/30,4)
 elif f<1370:launch(t)
 elif f<1408:talking(t,1370/30,5)
 elif f<1673:network(t)
 elif f<1737:talking(t,1673/30,6)
 else:end(t)
 if 977 <= f < 1261:
  gradient(1250,1713,'010610',.8)
  bar(540,1816,1084,212,'010610',.8)
 subtitle(f)
 rail(t)

