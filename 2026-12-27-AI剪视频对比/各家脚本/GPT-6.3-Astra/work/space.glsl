#version 330
out vec4 frag;
uniform sampler2D daylight,cloud,black,person;
uniform vec3 sphere,sun,light,port;
uniform vec4 scene;
uniform float time,lon,tilt,bright,face,zoom,mask;
const float pi=3.14159265;
vec2 hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.xx+a.yz)*a.zy);
}
float stars(vec2 p,float d,float seed) {
 vec2 i=floor(p/d); vec2 f=fract(p/d);
 vec2 k=hash(i+seed);
 vec2 q=(f-k*.78-.11)*d;
 float r=dot(q,q);float z=hash(i+123.57).r;
 float v=exp(-r/(.45+1.9*z))+.084*exp(-r/(5.+z*16.));
 return v*z*z*z*(.71+.29*sin(z*112.+time*(.77+k.x)));
}
void main(){
 vec2 P=gl_FragCoord.xy,uv=P/vec2(1080.,1920.);
 vec2 U=(P-vec2(545.,861.))/850.;vec2 p=P+vec2(time*6.,time*2.);
 float vignette=length(U);
 vec3 c=vec3(.009,.023,.052)+vec3(.026,.059,.109)*exp(-dot(U,U)*1.2);
 c+=vec3(.02,.075,.116)*exp(-length(U-vec2(-.6,-.45))*1.75);
 c+=vec3(.90,.96,1.)*(.52*stars(p,41.,17.)+.89*stars(p*1.06,85.,90.)+.18*stars(p*1.4,23.,1.));
 vec2 q=(P-sphere.xy)*vec2(1.,-1.)/max(sphere.z,1.);
 float d=length(q);
 if(sphere.z>0.){
  float dist=abs(d-1.)*sphere.z;
  vec3 n=vec3(q,sqrt(max(.0,1.-d*d)));
  vec3 L=normalize(light);
  float ndl=dot(L,n);
  float sunlit=smoothstep(-.155,.20,ndl);
  float skyGlow=.14+.9*smoothstep(-.22,.72,ndl);
  float z=max(0.,1.-n.z);
  vec3 air=vec3(.11,.55,1.);
  if(d<1.){
   vec3 w=n;
   w.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*w.yz;
   vec2 map=vec2(fract(lon+atan(w.x,w.z)/(2.*pi)),.5-asin(clamp(w.y,-1.,1.))/pi);
   vec3 day=textureLod(daylight,map,0.).rgb;
   vec3 night=textureLod(black,map,0.).rgb;
   float cl=textureLod(cloud,map+vec2(time*.00037,0.),0.).r;
   float shade=textureLod(cloud,map+vec2(time*.00037,0.)+L.xy*vec2(-.0015,.0015),0.).r;
   vec3 land=day*vec3(.66,.77,1.02);
   float ocean=smoothstep(.015,.11,day.b-day.g);
   land=mix(land,vec3(.012,.077,.175)+day.b*vec3(.017,.12,.27),ocean);
   float glint=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),22.);
   land+=vec3(.62,.81,.97)*glint*ocean*.85;
   land=mix(land*(1.-.3*shade),vec3(.88,.93,1.),smoothstep(.05,.94,cl)*.86);
   land*=.21+.92*pow(max(ndl,0.),.55);
   vec3 cities=vec3(.018,.034,.082)+night*vec3(1.92,1.31,.83)*smoothstep(.094,.39,night.r)+day*vec3(.028,.048,.077)+cl*vec3(.039,.053,.082);
   c=mix(cities,land,sunlit);
   c+=pow(z,2.4)*vec3(.071,.29,.59)*skyGlow+vec3(.013,.07,.13)*sunlit;
   c=mix(c,vec3(.63,.86,1.),pow(z,5.)*skyGlow*.87);
   c+=air*.52*skyGlow*exp(-dist/7.);
   c*=bright;
  }else{
   float a=clamp(sphere.z/1200.,.42,1.4);
   c+=skyGlow*(air*(.62*exp(-dist/(a*7.))+.24*exp(-dist/(a*33.))+.15*exp(-dist/(a*100.)))+vec3(.72,.82,.97)*exp(-dist/(a*2.5))*.58);
  }
 }
 if(sun.z>0.) {
  vec2 u=(P-sun.xy);float r=length(u);
  vec3 flare=vec3(1.,.653,.28)*(1.1*exp(-r*.012)+.24*exp(-r*.0036));
  flare+=vec3(1.,.89,.7)*(1.8*exp(-r*.032)+.5*exp(-abs(u.y)*.19-abs(u.x)*.004));
  flare+=vec3(1.,.83,.59)*smoothstep(24.,18.,r);
  flare+=vec3(.92,.70,.48)*exp(-abs(u.x+u.y*.47)*.16-abs(u.y)*.007)*.18;
  c+=flare*sun.z;
 }
 if(scene.w>0.) {
  vec2 s=P-scene.xy; float r=length(s);c+=vec3(.082,.25,.34)*exp(-r/scene.z)*scene.w;
 }
 c*=1.-.2*smoothstep(.64,1.42,vignette);
 if(face>0.){
  vec2 fuv=(P-vec2(540.,port.y))/vec2(1500.,1800.)/zoom+vec2(port.x,.50);
  vec3 s=texture(person,clamp(fuv,0.,1.)).rgb;
  s=clamp((s-.40)*1.035+.4,0.,1.);
  s=pow(s,vec3(1.045,1.008,.957));
  s+=vec3(.0,.012,.022)*(1.-s.r);
  s*=1.-.28*pow(min(1.,length((P-vec2(540.,860.))/1100.)),2.);
  float mixA=smoothstep(port.z-250.,port.z+74.,P.y)*smoothstep(-.01,.065,fuv.y)*(1.-smoothstep(.78,1.,fuv.y));
  c=mix(c,s,mixA*face);
 }
 c*=1.-mask*.75*smoothstep(1250.,1570.,P.y);
 c+=.0075*(hash(P+mod(time*17.,64.)).r-.5);
 frag=vec4(c,1.);
}
