#version 330
in vec3 normal,col,view,local;
uniform vec3 mode;
out vec4 frag;
void main() {
 vec3 n=normalize(normal),v=normalize(view);
 vec3 l=normalize(vec3(-.61,.78,.52)),r=normalize(vec3(.31,-.3,.62));
 float a=max(dot(n,l),0.),b=max(dot(n,r),0.);
 vec3 h=normalize(l+v);
 vec3 c=col*(vec3(.148,.195,.28)+vec3(.94,.897,.84)*a+b*vec3(.32,.45,.56));
 float fres=pow(1.-abs(dot(n,v)),3.);
 vec3 reflec=reflect(-v,n);
 float st=dot(reflec,normalize(vec3(-.85,.4,.13)));
 float sky=smoothstep(.27,.47,reflec.y);
 float env=.087*sky+.14*smoothstep(.69,.99,st)+.175*exp(-abs(reflec.y+.31)*16.);
 c+=env*vec3(.58,.78,1.)*(.19+length(col)*.6);
 c+=pow(max(dot(h,n),0.),38.)*.39*vec3(1.,.89,.7);
 c+=vec3(.25,.49,.77)*fres*.68;
 c+=vec3(.34,.59,.84)*pow(max(dot(n,normalize(vec3(.87,.37,-.3))),0.),6.)*.94;
 if(col.g>.94&&col.r<.4)c=col*1.18;
 float w=smoothstep(-.74,.92,local.y);
 c*=1.-mode.x*vec3(.24,.68,.87);
 c+=mode.x*vec3(.88,.153,.019)*(.5+.55*w)*(1.-.32*col.b);
 if(mode.y>0.){
  float u=length(local.xy);
  c+=vec3(.035,.34,.51)*(1.-smoothstep(.0,1.15,u))*mode.y;
 }
 c+=vec3(.67,.86,1.)*mode.z;
 frag=vec4(c,1.);
}
