'use strict';
/* deterministic overlay: renderFrame(n) sets every property from the frame number only */
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), P=(n,a,b)=>cl((n-a)/(b-a)), mix=(a,b,t)=>a+(b-a)*t;
const o3=t=>1-(1-t)**3, o4=t=>1-(1-t)**4, o5=t=>1-(1-t)**5, i3=t=>t**3, io=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2, ss=t=>t*t*(3-2*t);
const ein2=t=>t*t; const back=(t,s=1.5)=>1+(s+1)*(t-1)**3+s*(t-1)**2;
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const LB=document.getElementById('B'), LF=document.getElementById('F');
const cb=LB.querySelector('canvas').getContext('2d'), cf=LF.querySelector('canvas').getContext('2d'), sb=LB.querySelector('svg'), sf=LF.querySelector('svg');
const NS='http://www.w3.org/2000/svg';
const el=(p,cls='',html='',css={})=>{const e=document.createElement('div');e.className=cls;e.innerHTML=html;Object.assign(e.style,css);p.appendChild(e);return e};
const sv=(p,t,at={})=>{const e=document.createElementNS(NS,t);for(const k in at)e.setAttribute(k,at[k]);p.appendChild(e);return e};
const ico=(k,c='currentColor',w=2)=>(D.icons[k]||'').replace(/stroke="currentColor"/,`stroke="${c}"`).replace(/stroke-width="2"/,`stroke-width="${w}"`);
const S=[]; // scenes
const scene=(a,b,build)=>{const rb=el(LB,'','',{position:'absolute',inset:0}),rf=el(LF,'','',{position:'absolute',inset:0}),gb=sv(sb,'g'),gf=sv(sf,'g');const up=build(rb,rf,gb,gf);S.push({a,b,rb,rf,gb,gf,up,on:null})};
const A=(shot,key,n)=>{const s=D.anch[shot];const q=s.pts[key][cl(n-s.first,0,s.last-s.first)];return q};
const T=(e,x,y,s=1,extra='')=>{e.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(4)}) ${extra}`};
const op=(e,v)=>{e.style.opacity=cl(v).toFixed(3)};
/* split into characters */
const chars=(e)=>{const out=[];const walk=(nd)=>{[...nd.childNodes].forEach(c=>{if(c.nodeType===3){const f=document.createDocumentFragment();[...c.textContent].forEach(k=>{const s=document.createElement('span');s.className='ch';s.textContent=k===' '?'\u00a0':k;f.appendChild(s);out.push(s)});nd.replaceChild(f,c)}else walk(c)})};walk(e);return out};
/* title in/out by character */
const charIn=(cs,n,t0,{st=1.3,d=12,dy=46,bl=9}={})=>cs.forEach((c,i)=>{const t=o4(P(n,t0+i*st,t0+i*st+d));c.style.transform=`translateY(${((1-t)*dy).toFixed(2)}px)`;c.style.opacity=cl(t*1.25).toFixed(3);c.style.filter=t<.995?`blur(${((1-t)*bl).toFixed(2)}px)`:'none'});
const charOut=(cs,n,t0,{st=.6,d=9,dy=-60,bl=10}={})=>cs.forEach((c,i)=>{const t=i3(P(n,t0+i*st,t0+i*st+d));if(t<=0)return;c.style.transform=`translateY(${(t*dy).toFixed(2)}px)`;c.style.opacity=(1-t).toFixed(3);c.style.filter=`blur(${(t*bl).toFixed(2)}px)`});
/* callout: dot on the object, elbow line, tag */
function callout(rf,gf,{html,color='var(--w)',x,y,ax='l'}){
  const g=sv(gf,'g'); const ln=sv(g,'path',{fill:'none',stroke:'#fff','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round',opacity:.92});
  const sh=sv(g,'path',{fill:'none',stroke:'#000','stroke-width':8,opacity:.22,'stroke-linecap':'round'}); g.insertBefore(sh,ln);
  const r=sv(g,'circle',{r:18,fill:'none',stroke:'#fff','stroke-width':2.5}), d=sv(g,'circle',{r:8,fill:'#fff'});
  const tag=el(rf,'tag',html,{left:'0px',top:'0px',color}); let wh=null;
  return (n,t0,t1,px,py,X=x,Y=y)=>{ wh=wh||[tag.offsetWidth,tag.offsetHeight]; const [w,h]=wh; const k=o4(P(n,t0,t0+12)), kt=o4(P(n,t0+5,t0+17)), q=1-ss(P(n,t1,t1+8));
    const tx=ax==='l'?X:X-w, ty=Y-h/2; const ex=px<tx?tx:(px>tx+w?tx+w:cl(px,tx+30,tx+w-30)); const inside=px>=tx&&px<=tx+w; const ey=inside?(py<ty?ty:ty+h):Y; const mx=inside?px:(px+(ex-px)*.42);
    const pts=inside?[[px,py],[ex,ey]]:[[px,py],[mx,ey],[ex,ey]]; let L=0;for(let i=1;i<pts.length;i++)L+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    const dd='M'+pts.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L'); for(const e of[ln,sh]){e.setAttribute('d',dd);e.setAttribute('stroke-dasharray',`${(L*k).toFixed(1)} ${(L+10).toFixed(1)}`)}
    const b=back(P(n,t0-2,t0+8),2.2); d.setAttribute('cx',px);d.setAttribute('cy',py);d.setAttribute('r',Math.max(0,8*b)); r.setAttribute('cx',px);r.setAttribute('cy',py); const pu=n>=t0?((n-t0)%40)/40:0; r.setAttribute('r',10+22*o3(pu));r.setAttribute('opacity',(.75*(1-pu)*(n>=t0?1:0)).toFixed(3));
    g.setAttribute('opacity',(n<t0-2?0:q).toFixed(3)); T(tag,tx+(ax==='l'?-1:1)*(1-kt)*22,ty); op(tag,kt*q)}}
/* rolling number */
const fmt=v=>String(Math.round(v));

/* ============ S1 hook title (behind the head) ============ */
scene(0,74,(rb)=>{
  const w=el(rb,'','',{position:'absolute',left:0,top:0,width:'1080px',transformOrigin:'540px 380px'});
  const p=el(w,'sh','英伟达 <span style="color:var(--dim);font-weight:500;margin:0 10px">×</span> SpaceX',{position:'absolute',left:0,width:'1080px',top:'146px',textAlign:'center',fontSize:'54px',fontWeight:600,letterSpacing:'2px'});
  const a=el(w,'','把AI机房',{position:'absolute',left:0,width:'1080px',top:'212px',textAlign:'center',fontSize:'186px',fontWeight:900,lineHeight:'200px',letterSpacing:'-2px',textShadow:'0 6px 40px rgba(0,0,0,.55)'});
  const b=el(w,'','送上太空',{position:'absolute',left:0,width:'1080px',top:'398px',textAlign:'center',fontSize:'186px',fontWeight:900,lineHeight:'200px',letterSpacing:'2px',color:'#BFE2FF',textShadow:'0 0 60px rgba(70,150,255,.55),0 6px 40px rgba(0,0,0,.5)'});
  const cp=chars(p),ca=chars(a),cbx=chars(b);
  return n=>{ T(w,0,-6*P(n,0,50),1+.022*P(n,0,60)); [cp,ca,cbx].forEach(c=>c.forEach(e=>{e.style.transform='none';e.style.opacity=1;e.style.filter='none'}));
    // light sweep across the lettering during the first second
    const sw=mix(-400,1500,io(P(n,3,34))); [...ca,...cbx].forEach(e=>{const x=(e._x??=e.getBoundingClientRect().left+e.offsetWidth/2)+(ca.includes(e)?0:120);const g=Math.max(0,1-Math.abs(x-sw)/170);e.style.filter=g>.01?`brightness(${(1+.5*g).toFixed(3)}) drop-shadow(0 0 ${(26*g).toFixed(1)}px rgba(170,215,255,.9))`:'none'});
    // letters lift off, bottom line first
    cbx.forEach((e,i)=>{const t=i3(P(n,40+i*1.6,60+i*1.6));if(t>0){e.style.transform=`translateY(${(-520*t).toFixed(1)}px) scale(${(1-.25*t).toFixed(3)})`;e.style.opacity=(1-ss(P(t,.25,.95))).toFixed(3);e.style.filter=`blur(${(8*t).toFixed(1)}px)`}});
    ca.forEach((e,i)=>{const t=i3(P(n,38+i*1.4,56+i*1.4));if(t>0){e.style.transform=`translateY(${(-420*t).toFixed(1)}px) scale(${(1-.2*t).toFixed(3)})`;e.style.opacity=(1-ss(P(t,.2,.9))).toFixed(3);e.style.filter=`blur(${(8*t).toFixed(1)}px)`}});
    op(p,1-ss(P(n,36,48)))}
});

/* ============ S2 the machine: callouts ============ */
scene(84,206,(rb,rf,gb,gf)=>{
  const h=el(rf,'abs sh','',{left:'72px',top:'176px'}); const t1=el(h,'semi','Kyber Galaxy',{fontSize:'64px',fontWeight:700,lineHeight:'72px',letterSpacing:'.5px'}); const t2=el(h,'','英伟达 × SpaceX<br>2026.12.01 发布',{fontSize:'34px',fontWeight:500,color:'#D5DEEA',marginTop:'6px',lineHeight:'46px'});
  const c1=chars(t1);
  const w=callout(rf,gf,{html:ico('solar-panel','#FFB54A')+'太阳能板',x:64,y:640}), r=callout(rf,gf,{html:ico('flame','#FF7A4D')+'散热板',x:1016,y:330,ax:'r'}), s=callout(rf,gf,{html:ico('server-2','#86CDFF')+'AI 服务器',x:64,y:760});
  return n=>{ charIn(c1,n,122,{st:1,d:12,dy:30,bl:6}); const q=1-ss(P(n,188,196)); op(t2,o3(P(n,132,144))*q); op(t1,q);
    const a=A('A','wl0',n); w(n,138,188,a[0]-190,a[1]-4,64,mix(604,628,P(n,130,190)));
    const b=A('A','rt1',n); r(n,143,188,b[0]+92,Math.max(b[1]+60,150),1016,316);
    const c=A('A','fbl',n); const f=A('A','front',n); s(n,158,188,mix(c[0],f[0],.35),mix(c[1],f[1],.1),64,mix(742,768,P(n,150,190)))}
});

/* ============ S3 72 GPUs, one third of the volume ============ */
scene(204,322,(rb,rf,gb,gf)=>{
  const g=el(rf,'','',{position:'absolute',left:0,top:0}); const num=el(g,'abs num','0',{left:'56px',top:'470px',fontSize:'372px',textShadow:'0 0 70px rgba(80,160,255,.45),0 8px 30px rgba(0,0,0,.5)'});
  const l1=el(g,'abs sh','颗 GPU',{left:'66px',top:'800px',fontSize:'68px',fontWeight:700}); const l2=el(g,'abs sh','18 块刀片 × 4 颗',{left:'68px',top:'890px',fontSize:'36px',fontWeight:500,color:'var(--dim)'});
  const tE=callout(rf,gf,{html:'地面版',x:64,y:300}), tS=callout(rf,gf,{html:ico('satellite','#86CDFF')+'太空版',x:938,y:880,ax:'r'});
  const br=sv(gf,'g'); const seg=[0,1,2].map(()=>sv(br,'path',{fill:'none','stroke-width':5,'stroke-linecap':'round',stroke:'#fff'}));
  const f=el(rf,'abs','',{left:'560px',top:'400px'}); const fr=el(f,'num','<span>1</span><span style="font-weight:600;margin:0 .02em;color:var(--dim)">/</span><span>3</span>',{fontSize:'360px',color:'var(--amber)',textShadow:'0 0 80px rgba(255,150,40,.5),0 8px 30px rgba(0,0,0,.5)'}); const fl=el(f,'sh','体积约为地面版的',{fontSize:'42px',fontWeight:600,marginBottom:'26px'});f.insertBefore(fl,fr);
  return n=>{ let c=0;for(let i=0;i<18;i++)for(let k=0;k<4;k++)if(n>=205+i*1.25+k*.35+1.2)c++; const out=ss(P(n,244,254)); num.textContent=c; const hit=n>=229?Math.exp(-(n-229)*.22):0;
    op(num,P(n,205,210)*(1-out)); T(num,-out*60,0,1+.05*hit); num.style.transformOrigin='0 60%'; const a=o4(P(n,219,231)); op(l1,a*(1-out)); T(l1,(1-a)*-24-out*60,0); const b=o4(P(n,228,240)); op(l2,b*(1-out)); T(l2,(1-b)*-24-out*60,0);
    const rt=A('B','rack_top',n), rr=A('B','rack_tr',n), rl=A('B','rack_tl',n); tE(n,262,289,mix(rl[0],rr[0],.62),mix(rl[1],rr[1],.62),72,Math.min(rr[1]-120,420));
    const st=A('B','space_top',n); tS(n,268,300,st[0]-40,st[1]+2,938,Math.max(st[1]-128,880));
    // three equal thirds measured on the rack
    const pl=[A('B','r0_r',n),A('B','r13_r',n),A('B','r23_r',n),A('B','rack_tr',n)]; seg.forEach((e,i)=>{const t=o3(P(n,272+i*3,280+i*3));const a=pl[i],b=pl[i+1];const x=a[0]+26,y0=a[1]-8,y1=mix(y0,b[1]+8,t);const x1=mix(x,b[0]+26,t);e.setAttribute('d',`M${x-14} ${y0}L${x} ${y0}L${x1} ${y1}L${x1-14} ${y1}`);const ke=i===0?1:1-P(n,286+(2-i)*4,292+(2-i)*4);e.setAttribute('stroke',i===0?'#FFB54A':'#fff');e.setAttribute('opacity',(t>0?.95*ke*(1-P(n,306,312)):0).toFixed(3))});
    const k=o4(P(n,288,300)), z=back(P(n,289,301),1.6), q=1-ss(P(n,307,314)); op(f,k*q); T(f,0,(1-k)*30); fr.style.transformOrigin='0 100%'; T(fr,0,0,.82+.18*z)}
});

/* ============ S4 why go up / electricity ============ */
scene(312,412,(rb)=>{
  const h=el(rb,'','为什么要上天？',{position:'absolute',left:0,width:'1080px',top:'262px',textAlign:'center',fontSize:'146px',fontWeight:900,lineHeight:'180px',letterSpacing:'-3px',textShadow:'0 6px 40px rgba(0,0,0,.6)'}); const ch=chars(h);
  // horizontal bars, zero baseline, one hue; the 2030 value is a projection so it is hatched
  const g=el(rb,'','',{position:'absolute',left:'72px',top:'176px',width:'936px'}); const X0=124, PX=600/945;
  const ti=el(g,'sh','全球数据中心用电，6 年翻一倍多',{fontSize:'46px',fontWeight:700,lineHeight:'56px'});
  const mk=(y,yr,s2,v,proj)=>{const lb=el(g,'abs',`<div class="semi" style="font-weight:600;font-size:46px;line-height:46px">${yr}</div>`+(s2?`<div style="font-size:26px;color:var(--dim);line-height:30px">${s2}</div>`:''),{left:0,top:(y+(s2?-6:8))+'px'});
    const b=el(g,'abs','',{left:X0+'px',top:y+'px',height:'62px',width:v*PX+'px',borderRadius:'0 8px 8px 0',background:proj?'repeating-linear-gradient(135deg,rgba(255,165,58,.95) 0 14px,rgba(255,165,58,.55) 14px 28px)':'linear-gradient(90deg,#FF9A34,#FFB54A)',boxShadow:proj?'0 0 0 3px rgba(255,190,100,.95) inset,0 0 46px rgba(255,140,30,.35)':'0 0 40px rgba(255,140,30,.30)',transformOrigin:'0 50%'});
    const t=el(g,'abs sh',`<span class="num" style="font-size:92px">0</span><span style="font-size:30px;font-weight:500;margin-left:10px;color:#E6ECF4">太瓦时</span>`,{left:0,top:(y-7)+'px'}); return {lb,b,t,v,num:t.firstChild}};
  const r1=mk(84,'2024','',415,false), r2=mk(180,'2030','预测',945,true); const ax=el(g,'abs','',{left:(X0-2)+'px',top:'72px',width:'2px',height:'182px',background:'rgba(255,255,255,.55)',transformOrigin:'0 0'});
  const so=el(g,'src','来源：国际能源署 IEA《Energy and AI》',{left:0,top:'272px'});
  return n=>{ charIn(ch,n,315,{st:.8,d:9,dy:60}); charOut(ch,n,343,{st:.3,d:6}); if(n<315)ch.forEach(c=>c.style.opacity=0);
    const q=1-ss(P(n,394,402)); const a=o4(P(n,350,360)); op(ti,a*q); T(ti,(1-a)*-26,0); ax.style.transform=`scaleY(${o4(P(n,351,360))})`; op(ax,q*P(n,351,353));
    [[r1,353,12],[r2,358,20]].forEach(([r,t0,d])=>{const t=o4(P(n,t0,t0+d)); r.b.style.transform=`scaleX(${Math.max(t,.0001).toFixed(4)})`; op(r.b,P(n,t0,t0+2)*q); op(r.lb,o3(P(n,t0-4,t0+4))*q); r.num.textContent=fmt(r.v*t); T(r.t,X0+r.v*PX*t+18,0); op(r.t,P(n,t0+1,t0+6)*q)});
    op(so,o3(P(n,362,372))*q)}
});

/* ============ S5 dawn-dusk orbit ============ */
scene(400,512,(rb,rf,gb,gf)=>{
  const h=el(rf,'abs sh','',{left:'72px',top:'178px'}); const t1=el(h,'','晨昏太阳同步轨道',{fontSize:'76px',fontWeight:900,lineHeight:'90px'}); const t2=el(h,'','一直沿着昼夜交界线飞',{fontSize:'40px',fontWeight:500,color:'#D5DEEA',marginTop:'2px'}); const c=chars(t1);
  const sunT=el(rf,'tag',ico('sun','#FFB54A',2.2)+'阳光',{left:'60px',top:'500px'});
  const g=el(rb,'','',{position:'absolute',left:'72px',top:'1256px',width:'870px'}); /* behind the presenter, who rises in front of it */ const W=690,X=176;
  const row=(y,name,html,cs)=>{const l=el(g,'abs sh',name,{left:0,top:y+'px',fontSize:'40px',fontWeight:600,lineHeight:'56px'}); const w=el(g,'abs','',{left:X+'px',top:y+'px',width:W+'px',height:'56px',borderRadius:'10px',overflow:'hidden',boxShadow:'0 0 0 1.5px rgba(255,255,255,.22) inset',background:'rgba(10,16,30,.7)'}); const f=el(w,'','',{position:'absolute',left:0,top:0,height:'100%',width:W+'px',...cs}); const tx=el(w,'abs',html,{left:0,top:0,width:W+'px',height:'56px',fontSize:'32px',fontWeight:600,lineHeight:'55px'}); return{l,w,f,tx}};
  const DAY='linear-gradient(180deg,#FFC565,#FF9A34)';
  const r1=row(0,'地面','<span style="position:absolute;left:0;width:50%;text-align:center;color:#3A1D00">白天</span><span style="position:absolute;left:50%;width:50%;text-align:center;color:#9FB2CC">黑夜</span>',{background:`linear-gradient(90deg,#FFB54A 0 46%,#5a4632 50%,#121b2e 54%)`});
  const r2=row(76,'这条轨道','<span style="position:absolute;left:0;width:100%;text-align:center;color:#3A1D00">几乎全天有太阳</span>',{background:DAY});
  const cap=el(g,'abs sh','一天 24 小时',{left:X+'px',width:W+'px',textAlign:'right',top:'-50px',fontSize:'30px',fontWeight:500,color:'#C9D5E4'});
  return n=>{ const q=1-ss(P(n,492,500)); charIn(c,n,404,{st:1,d:12,dy:40}); op(t1,q); op(t2,o3(P(n,418,430))*q);
    // sunlight: parallel rays with travelling pulses
    const lit=o3(P(n,426,446))*q; if(lit>0){cf.save();cf.globalCompositeOperation='lighter';for(let i=0;i<22;i++){const a=A('D','ra'+i,n),b=A('D','rb'+i,n);const dx=b[0]-a[0],dy=b[1]-a[1];const L=Math.hypot(dx,dy);const ux=dx/L,uy=dy/L;const len=L;if(a[1]+(330-a[0])*uy/ux<345)continue; /* keep the title clear of rays */const s0=Math.max(0,(-60-a[0])/ux);const vis=len-s0;const gr=cf.createLinearGradient(a[0]+ux*s0,a[1]+uy*s0,b[0],b[1]);gr.addColorStop(0,`rgba(255,190,90,${.34*lit})`);gr.addColorStop(1,`rgba(255,190,90,${.05*lit})`);cf.strokeStyle=gr;cf.lineWidth=2.5;cf.beginPath();cf.moveTo(a[0]+ux*s0,a[1]+uy*s0);const e=s0+vis*o3(P(n,426+i%5,446+i%5));cf.lineTo(a[0]+ux*e,a[1]+uy*e);cf.stroke();
        for(let k=0;k<2;k++){const ph=((n*17+i*131+k*260)%520);const c0=s0+ph,c1=Math.min(c0+74,len);if(c0<len){const g2=cf.createLinearGradient(a[0]+ux*c0,a[1]+uy*c0,a[0]+ux*c1,a[1]+uy*c1);g2.addColorStop(0,'rgba(255,200,110,0)');g2.addColorStop(1,`rgba(255,226,170,${.95*lit})`);cf.strokeStyle=g2;cf.lineWidth=4.5;cf.lineCap='round';cf.beginPath();cf.moveTo(a[0]+ux*c0,a[1]+uy*c0);cf.lineTo(a[0]+ux*c1,a[1]+uy*c1);cf.stroke()}}}cf.restore()}
    const s=o4(P(n,428,440)); op(sunT,s*q); T(sunT,(1-s)*-40,0);
    const k0=o4(P(n,438,450)); op(cap,k0*q); [r1,r2].forEach((r,i)=>{const t=o4(P(n,438+i*6,450+i*6)); op(r.l,t*q); T(r.l,(1-t)*-20,0); op(r.w,P(n,438+i*6,442+i*6)*q); const w=io(P(n,442+i*8,470+i*8)); r.f.style.clipPath=`inset(0 ${((1-w)*100).toFixed(2)}% 0 0)`; [...r.tx.children].forEach((e,j)=>op(e,P(w,.35+j*.4,.6+j*.4)))})}
});

/* ============ S6 one panel, up to 8x ============ */
scene(498,640,(rb,rf)=>{
  const t=el(rb,'abs sh','同样一块太阳能板的发电量',{left:'72px',top:'186px',fontSize:'50px',fontWeight:700}); const so=el(rb,'src','数据：Google Research',{left:'72px',top:'256px'});
  const g1=el(rb,'abs sh','地面',{fontSize:'38px',fontWeight:600,left:0,top:0}), g2=el(rb,'abs sh','合适的轨道上',{fontSize:'38px',fontWeight:600,left:0,top:0});
  const n1=el(rb,'abs num','1<span style="font-size:.62em">×</span>',{fontSize:'150px',left:0,top:0,textShadow:'0 6px 26px rgba(0,0,0,.6)'}), n2=el(rb,'abs num','1<span style="font-size:.62em">×</span>',{fontSize:'240px',left:0,top:0,color:'var(--amber)',transformOrigin:'50% 100%',textShadow:'0 0 70px rgba(255,140,30,.5),0 6px 26px rgba(0,0,0,.6)'}), mx=el(rb,'abs sh','最高',{fontSize:'44px',fontWeight:700,left:0,top:0,color:'var(--amber)'});
  return n=>{ const q=1-ss(P(n,619,628)); const a=o4(P(n,506,518)); op(t,a*q); T(t,(1-a)*-24,0); op(so,o3(P(n,520,532))*q);
    const L=A('E','ltop',n), R=A('E','rtop',n), lp=A('E','lp',n), rp=A('E','rp',n); const k=o3(P(n,516,528));
    op(g1,k*q); T(g1,lp[0]-38,lp[1]-104); op(g2,k*q); T(g2,rp[0]-130,rp[1]-104);
    let c=0; for(let i=0;i<8;i++) if(n>=547.4+i*7.2+6.8) c=i+1; const l1=n>=554; op(n1,(l1?1:0)*q); T(n1,L[0]-52,L[1]-142,1+.10*Math.exp(-Math.max(0,n-554)*.25));
    n2.firstChild.textContent=Math.max(1,c); const last=c?547.4+(c-1)*7.2+6.8:0; const h=c?Math.exp(-(n-last)*.32):0; let cy=0; for(let i=0;i<8;i++) cy+=o3(P(n,547.4+i*7.2+3.8,547.4+i*7.2+7.8)); const top=R[1]+(8-cy)*(A('E','rmid',n)[1]-R[1])/((8*.317-1.265)/.317);
    op(n2,(c?1:0)*q); T(n2,R[0]-86,Math.min(top,A('E','rmid',n)[1]+80)-228,1+(c===8?.16:.05)*h); const m=o4(P(n,604,612)); op(mx,m*q); T(mx,R[0]-190,R[1]-112+(1-m)*14)}
});

/* ============ S7 cold -> hot, both on the spoken word ============ */
scene(626,712,(rb)=>{
  const c=el(rb,'','冷',{position:'absolute',left:'310px',top:'114px',width:'460px',textAlign:'center',fontSize:'416px',fontWeight:900,lineHeight:'500px',background:'linear-gradient(180deg,#F2FAFF 8%,#9BD6FF 52%,#3E8FE6 96%)',WebkitBackgroundClip:'text',color:'transparent',filter:'drop-shadow(0 0 46px rgba(90,175,255,.55))'});
  const h=el(rb,'','热',{position:'absolute',left:'310px',top:'114px',width:'460px',textAlign:'center',fontSize:'416px',fontWeight:900,lineHeight:'500px',background:'linear-gradient(180deg,#FFE7B0 6%,#FF9A34 48%,#F0401C 98%)',WebkitBackgroundClip:'text',color:'transparent'});
  const t=el(rb,'abs sh','<div style="font-size:32px;font-weight:500;color:#CFE6FA">宇宙背景温度</div><div class="num" style="font-size:98px;margin-top:14px">−270<span style="font-size:.62em;font-family:Mi;font-weight:600">℃</span></div>',{left:'764px',top:'290px'});
  const rnd=rng(21), em=[...Array(34)].map(()=>[mix(250,830,rnd()),mix(420,640,rnd()),mix(2,7,rnd()),mix(3,8,rnd()),rnd()*6.28]);
  return n=>{ const a=o4(P(n,630,643)), f=P(n,673,684), q=ss(P(n,699,709)), f1=ein2(P(f,0,.5)), f2=o3(P(f,.5,1)); const hot=n>=678.5; op(c,hot?0:a); c.style.transform=`perspective(1400px) translateY(${((1-a)*70).toFixed(1)}px) rotateX(${(-90*f1).toFixed(2)}deg) scale(${(1+.025*P(n,643,673)).toFixed(4)})`;
    const g=hot?Math.exp(-(n-679)*.12):0; op(h,hot?1-q:0); h.style.transform=`perspective(1400px) translateY(${(-60*q).toFixed(1)}px) rotateX(${(90*(1-f2)).toFixed(2)}deg) scale(${(1.02+.10*g).toFixed(4)})`; h.style.filter=`drop-shadow(0 0 ${(56+60*g).toFixed(0)}px rgba(255,${(90+50*g).toFixed(0)},30,${(.65+.3*g).toFixed(2)}))`;
    const b=o4(P(n,641,652)); op(t,b*(1-ss(P(n,669,676)))); T(t,(1-b)*30,0);
    if(hot){cb.save();cb.globalCompositeOperation='lighter';em.forEach(([x,y,r,v,p])=>{const d=n-679,yy=y-d*v*2.2,al=(1-P(d,8,28))*Math.min(1,d/3);if(al<=0)return;const xx=x+Math.sin(d*.2+p)*14;const gr=cb.createRadialGradient(xx,yy,0,xx,yy,r*3);gr.addColorStop(0,`rgba(255,215,140,${al})`);gr.addColorStop(.35,`rgba(255,120,40,${al*.6})`);gr.addColorStop(1,'rgba(255,60,10,0)');cb.fillStyle=gr;cb.fillRect(xx-r*3,yy-r*3,r*6,r*6)});cb.restore()}}
});

/* ============ S8 no air, the fan is useless ============ */
scene(696,820,(rb,rf,gb,gf)=>{
  const paths=[...Array(16)].map((_,i)=>[...Array(6)].map((_,j)=>`w${i}_${j}`)); const rnd=rng(11), ph=paths.map(()=>rnd());
  const cr=(p,t)=>{const m=p.length-1,x=cl(t)*m,i=Math.min(m-1,Math.floor(x)),u=x-i,g=k=>p[cl(k,0,m)];const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return[0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u))};
  const air=el(rb,'tag',ico('wind','#A9DBFF')+'<span>空气</span>',{left:0,top:0}), no=el(rb,'tag',ico('wind-off','#FF6A55')+'<span style="color:#FF8B78">没有空气</span>',{left:0,top:0});
  // two vertical meters: fan speed goes up, heat carried away stays at zero
  const M=el(rb,'','',{position:'absolute',left:0,top:0}); const met=(x,name,col)=>{const w=el(M,'abs','',{left:x+'px',top:'470px',width:'40px',height:'300px',borderRadius:'10px',background:'rgba(14,20,34,.72)',boxShadow:'0 0 0 2px rgba(255,255,255,.22) inset',overflow:'hidden'}); const f=el(w,'','',{position:'absolute',left:0,bottom:0,width:'100%',height:'100%',background:col,transformOrigin:'50% 100%'}); const l=el(M,'abs sh',name,{left:(x-40)+'px',top:'786px',width:'120px',textAlign:'center',fontSize:'30px',fontWeight:600,lineHeight:'36px',whiteSpace:'normal'}); return{w,f,l}};
  const m1=met(860,'风扇<br>转速','linear-gradient(0deg,#3E9BFF,#BFE6FF)'), m2=met(972,'带走<br>热量','linear-gradient(0deg,#FF5B45,#FFB54A)'); const z=el(M,'abs num sh','≈0',{left:'956px',top:'404px',fontSize:'62px',color:'#FF8B78'});
  return n=>{ const q=1-ss(P(n,806,814)); const al=o3(P(n,700,710))*(1-ss(P(n,716,734)));
    if(al>0.003){cb.save();cb.globalCompositeOperation='lighter';paths.forEach((p,i)=>{const pt=p.map(k=>A('F',k,n));for(let r=0;r<3;r++){const u=((n-690)*.026+ph[i]+r*.417)%1.25-.12;const wb=(t)=>9*Math.sin(t*9+i*1.7+r*2+n*.06);const segs=22,ln=.26;const pts=[];for(let s=0;s<=segs;s++){const t=u-ln*(1-s/segs);const p=cr(pt,cl(t));pts.push([p[0]+wb(t),p[1],t])}
        for(const [kw,ka] of [[2.7,.20],[1,1]])for(let s=0;s<segs;s++){const a=pts[s],b=pts[s+1];if(b[2]<0||a[2]>1)continue;const fade=Math.sin(cl((a[2]+b[2])/2)*Math.PI)**.6;const v=(s+1)/segs;cb.strokeStyle=`rgba(178,224,255,${(.50*al*fade*v**1.3*(r===2?.6:1)*ka).toFixed(3)})`;cb.lineWidth=(2+9*v*(r===1?.55:1))*kw;cb.lineCap='butt';cb.beginPath();cb.moveTo(a[0],a[1]);cb.lineTo(b[0],b[1]);cb.stroke()}}});cb.restore()}
    const fr=A('F','fr',n); const a=o4(P(n,702,712)), b=o4(P(n,718,728)); op(air,a*(1-P(n,716,721))*q); T(air,64+(1-a)*-20,176); op(no,b*(n>=717?1:0)*q); T(no,64,176,.94+.06*back(P(n,718,728),2));
    const k=o4(P(n,734,746)); op(M,k*q); T(M,(1-k)*36,0); const sp=mix(.18,1,io(P(n,740,790))); m1.f.style.transform=`scaleY(${(sp+(n>785?.012*Math.sin(n*1.7):0)).toFixed(4)})`; m2.f.style.transform=`scaleY(${(.018+.008*Math.sin(n*.9)).toFixed(4)})`; const c=back(P(n,780,792),2.2); op(z,P(n,780,785)); T(z,0,0,Math.max(.01,c))}
});

/* ============ S9 radiators ============ */
scene(812,930,(rb,rf,gb,gf)=>{
  const r=callout(rf,gf,{html:ico('flame','#FF8A5C')+'散热板',x:72,y:360}); const w=el(rf,'tag',ico('wave-sine','#FF8A5C')+'<span>红外线<br><small>把热量辐射进太空</small></span>',{left:0,top:0});
  return n=>{ const a=A('G','radu',n), b=A('G','radr',n); r(n,834,908,a[0]-86,a[1]-40,72,mix(336,356,P(n,830,920))); const k=o4(P(n,872,884)); w._w=w._w||w.offsetWidth; op(w,k*(1-ss(P(n,908,916)))); T(w,1012-w._w+(1-k)*-30,mix(748,756,P(n,870,920)))}
});

/* ============ S10 cosmic rays (behind and in front of the presenter) ============ */
scene(912,980,(rb)=>{
  const h=el(rb,'','宇宙射线',{position:'absolute',left:0,width:'1080px',top:'262px',textAlign:'center',fontSize:'204px',fontWeight:900,lineHeight:'240px',letterSpacing:'2px',color:'#EDE6FF',textShadow:'0 0 70px rgba(140,100,255,.75),0 6px 40px rgba(0,0,0,.5)'}); const c=chars(h); const rnd=rng(5);
  const rays=[...Array(46)].map((_,i)=>({t:908+i*1.35+rnd()*3,x:mix(-250,1500,rnd()),y:mix(-300,900,rnd()),l:mix(260,900,rnd()),v:mix(120,230,rnd()),w:mix(2,6.5,rnd()**2),f:rnd()<.26,h:rnd()}));
  return n=>{ charIn(c,n,928,{st:2,d:9,dy:0,bl:22}); op(h,1-ss(P(n,964,972)));
    const ux=-.56,uy=.83; rays.forEach(r=>{const d=(n-r.t);if(d<0||d>16)return;const X=r.x+560+ux*r.v*d,Y=r.y-760+uy*r.v*d;const g=r.f?cf:cb;const a=(r.f?.8:.95)*Math.min(1,d/2)*(1-P(d,11,16))*(1-P(n,966,976));const gr=g.createLinearGradient(X-ux*r.l,Y-uy*r.l,X,Y);const col=r.h<.5?'176,140,255':'150,200,255';gr.addColorStop(0,`rgba(${col},0)`);gr.addColorStop(.85,`rgba(${col},${a*.8})`);gr.addColorStop(1,`rgba(255,255,255,${a})`);g.save();g.globalCompositeOperation='lighter';g.lineCap='round';g.strokeStyle=gr;g.shadowColor=`rgba(${col},.9)`;g.shadowBlur=18;g.lineWidth=r.w;g.beginPath();g.moveTo(X-ux*r.l,Y-uy*r.l);g.lineTo(X,Y);g.stroke();g.restore()})}
});

/* ============ S11 the hit ============ */
scene(972,1018,(rb,rf,gb,gf)=>{
  const a=callout(rf,gf,{html:ico('cpu','#86CDFF')+'芯片',x:72,y:560}); const b=el(rf,'tag',ico('bolt','#C9A8FF')+'高能粒子',{left:0,top:0});
  return n=>{ a(n,976,1003,430,905,72,mix(640,660,P(n,976,1010))); const k=o4(P(n,985,993)); const h=A('H','hit',n), i=A('H','in',n); op(b,k*(1-ss(P(n,1003,1009)))); T(b,mix(720,672,P(n,985,1003)),mix(430,470,P(n,985,1003)))}
});

/* ============ S12 bit flip, detect, recover ============ */
scene(1016,1262,(rb,rf,gb)=>{
  const f=el(rb,'','',{position:'absolute',left:0,top:0,width:'1080px'}); const q1=el(f,'abs num','6 × 7 =',{left:'146px',top:'236px',fontSize:'178px',color:'#E8EEF7',wordSpacing:'-.08em'}); const rs=el(f,'abs num','42',{left:'556px',top:'236px',fontSize:'178px',transformOrigin:'0 60%'}); const mk=el(f,'abs','',{left:'800px',top:'226px',width:'140px',height:'140px'});
  const okI=ico('check','#5DE6A4',3), noI=ico('x','#FF5B45',3); mk.innerHTML=`<div style="position:absolute;inset:0">${okI}</div><div style="position:absolute;inset:0">${noI}</div>`; mk.querySelectorAll('svg').forEach(s=>{s.style.width='150px';s.style.height='150px'});
  const cw=104,gp=12,x0=(1080-(8*cw+7*gp))/2,y0=478,ch=138; const bits=[0,0,1,0,1,0,1,0]; const cells=bits.map((b,i)=>{const c=el(rb,'','',{position:'absolute',left:(x0+i*(cw+gp))+'px',top:y0+'px',width:cw+'px',height:ch+'px',borderRadius:'18px',background:'linear-gradient(180deg,rgba(38,58,92,.92),rgba(16,25,44,.94))',boxShadow:'0 0 0 2px rgba(150,190,240,.26) inset,0 18px 40px rgba(0,0,0,.45)',transformOrigin:'50% 50%'}); const t=el(c,'num','',{position:'absolute',inset:0,textAlign:'center',fontSize:'112px',lineHeight:ch+'px',overflow:'hidden'}); t.textContent=b; return{c,t}});
  const cap=el(rb,'abs sh','芯片里存着的结果',{left:x0+'px',top:'636px',fontSize:'34px',fontWeight:500,color:'var(--dim)'});
  const tg=[['bolt','#C9A8FF','单粒子翻转','一个粒子，改写一个比特'],['radar-2','#FFB54A','发现错误','自检每一位'],['refresh','#5DE6A4','自动恢复','改回来，接着算']].map(([i,c,a,b])=>el(rb,'tag',ico(i,c,2.2)+`<span>${a}　<small>${b}</small></span>`,{left:0,top:0}));
  const scan=el(rb,'','',{position:'absolute',left:0,top:(y0-26)+'px',width:'150px',height:(ch+52)+'px',background:'linear-gradient(90deg,rgba(255,181,74,0),rgba(255,181,74,.34) 88%,#FFD699 97%,rgba(255,214,153,0))'});
  const box=sv(gb,'g'); const bk=sv(box,'path',{fill:'none',stroke:'#FFB54A','stroke-width':6,'stroke-linecap':'round','stroke-linejoin':'round'}); const K=1, FL=1053, ER=1113, SC=1146, DT=1172, FX=1220, rnd=rng(9), sp=[...Array(18)].map(()=>[rnd()*6.283,mix(60,210,rnd()),mix(2,5,rnd())]);
  return n=>{ const q=1-ss(P(n,1246,1256)); cells.forEach((o,i)=>{const t=o4(P(n,1022+i*1.6,1036+i*1.6)); const bad=i===K; const fl=bad?P(n,FL-4,FL+4):0, bk2=bad?P(n,FX-4,FX+4):0; const st=bad&&n>=FL&&n<FX; const rx=fl>0&&fl<1?(fl<.5?fl*180:(fl-1)*180):(bk2>0&&bk2<1?(bk2<.5?bk2*180:(bk2-1)*180):0);
      o.t.textContent=bad?(n>=FL&&n<FX?1:0):bits[i]; const calc=n>=1078&&n<1106?Math.max(0,1-Math.abs(x0+i*(cw+gp)+cw/2-mix(x0-80,x0+1080,(n-1078)/24))/140):0; const pass=n<SC?calc:n>=SC&&n<FX?Math.max(0,1-Math.abs(x0+i*(cw+gp)+cw/2-mix(x0-60,x0+1000,(n-SC)/40))/90):0;
      const sh=bad&&n>=FL?Math.exp(-(n-FL)*.16)*Math.sin((n-FL)*2.4)*10:0; const g2=bad&&n>=FX?Math.exp(-(n-FX)*.09):0;
      o.c.style.transform=`translate(${sh.toFixed(2)}px,${((1-t)*90).toFixed(1)}px) perspective(700px) rotateX(${rx.toFixed(1)}deg) scale(${(1+(bad?.10*Math.exp(-Math.max(0,n-FL)*.12)*(n>=FL?1:0):0)).toFixed(3)})`; op(o.c,t*q);
      o.c.style.background=st?'linear-gradient(180deg,#FF6A4C,#B9271A)':(g2>.02?`linear-gradient(180deg,rgba(${mix(38,60,g2)|0},${mix(58,190,g2)|0},${mix(92,130,g2)|0},.95),rgba(16,${mix(25,90,g2)|0},${mix(44,66,g2)|0},.95))`:'linear-gradient(180deg,rgba(38,58,92,.92),rgba(16,25,44,.94))');
      o.c.style.boxShadow=st?'0 0 0 2px rgba(255,190,170,.6) inset,0 0 60px rgba(255,80,50,.65)':`0 0 0 ${(2+(n<SC?2*pass:0)).toFixed(1)}px rgba(${mix(150,n<SC?205:255,pass)|0},${mix(190,n<SC?232:214,pass)|0},${mix(240,n<SC?255:150,pass)|0},${(.26+.6*pass).toFixed(2)}) inset,0 18px 40px rgba(0,0,0,.45),0 0 ${(60*g2).toFixed(0)}px rgba(93,230,164,${(.7*g2).toFixed(2)})`; o.t.style.color=bits[i]&&!bad||st?'#fff':(g2>.05?'#D8FFEC':'#8FA3BF')});
    const a=o4(P(n,1028,1042)); op(q1,a*q); T(q1,0,(1-a)*30); const er=n>=1099&&n<FX+6; let v=42; if(n>=1099&&n<FX) v=Math.round(mix(42,106,ss(P(n,1099,1116)))); if(n>=FX) v=Math.round(mix(106,42,o3(P(n,FX+2,FX+11)))); rs.textContent=v; rs.style.color=er&&v>42&&n>=1108?'#FF6B55':(n>=FX+8?'#7CF0B8':'#fff'); const z=(n>=ER?Math.exp(-(n-ER)*.2)*.12:0)+(n>=FX+8?Math.exp(-(n-FX-8)*.2)*.10:0); op(rs,a*q); T(rs,0,(1-a)*30,1+z);
    const [i1,i2]=mk.children; const b1=back(P(n,1040,1050),2), b2=back(P(n,ER+2,ER+11),2.4), b3=back(P(n,FX+9,FX+18),2.4); op(i1,(n<ER+2?P(n,1040,1044)*(1-P(n,1093,1099)):P(n,FX+9,FX+12))*q); i1.style.transform=`scale(${n<ER+2?b1:b3})`; op(i2,(n>=ER+2&&n<FX+4?1:0)*q); i2.style.transform=`scale(${b2})`;
    op(cap,o3(P(n,1036,1048))*(1-P(n,FL,FL+6))*q);
    const seq=[[FL+4,SC+16],[DT+4,FX-6],[FX+6,1250]]; tg.forEach((e,i)=>{const [s,t]=seq[i];const k=o4(P(n,s,s+11)),o=1-ss(P(n,t,t+7));e._w=e._w||e.offsetWidth;op(e,k*o*q);T(e,i===0?x0:(i===1?x0:x0),664+(1-k)*18)});
    const sx=mix(x0-150,x0+930,P(n,SC,SC+40)); op(scan,(n>=SC&&n<SC+40?1:0)*.95*q*Math.min(1,P(n,SC,SC+4)*1)*(1-P(n,SC+35,SC+40))); T(scan,sx-110,0);
    const cx=x0+K*(cw+gp), k=back(P(n,DT-2,DT+8),1.8), m=mix(40,14,k), L=34; const X0=cx-m,X1=cx+cw+m,Y0=y0-m,Y1=y0+ch+m; bk.setAttribute('d',`M${X0} ${Y0+L}V${Y0}H${X0+L}M${X1-L} ${Y0}H${X1}V${Y0+L}M${X1} ${Y1-L}V${Y1}H${X1-L}M${X0+L} ${Y1}H${X0}V${Y1-L}`); box.setAttribute('opacity',(n>=DT-2&&n<FX+10?Math.min(1,P(n,DT-2,DT+2))*(1-P(n,FX+2,FX+10))*q:0).toFixed(3)); bk.setAttribute('stroke',n>=FX?'#5DE6A4':'#FFB54A');
    if(n>=FL-7&&n<FL+16){ const X=cx+cw/2,Y=y0+ch/2; cb.save();cb.globalCompositeOperation='lighter';cb.lineCap='round'; if(n<FL+5){const t=P(n,FL-7,FL);const ux=.56,uy=-.83,far=1100*(1-t);const a=1-P(n,FL,FL+5);const g=cb.createLinearGradient(X+ux*(far+560),Y+uy*(far+560),X+ux*far,Y+uy*far);g.addColorStop(0,'rgba(170,130,255,0)');g.addColorStop(1,`rgba(240,230,255,${a})`);cb.strokeStyle=g;cb.lineWidth=9;cb.shadowColor='rgba(160,110,255,1)';cb.shadowBlur=30;cb.beginPath();cb.moveTo(X+ux*(far+560),Y+uy*(far+560));cb.lineTo(X+ux*far,Y+uy*far);cb.stroke()}
      if(n>=FL){const d=n-FL,a=1-d/16;sp.forEach(([an,r,w])=>{const e=o3(d/16);const r0=r*e*1.0+20,r1=r0+34*(1-e);cb.strokeStyle=`rgba(210,180,255,${a})`;cb.lineWidth=w;cb.beginPath();cb.moveTo(X+Math.cos(an)*r0,Y+Math.sin(an)*r0);cb.lineTo(X+Math.cos(an)*r1,Y+Math.sin(an)*r1);cb.stroke()});const g=cb.createRadialGradient(X,Y,0,X,Y,210);g.addColorStop(0,`rgba(220,200,255,${.9*a*a})`);g.addColorStop(1,'rgba(140,90,255,0)');cb.fillStyle=g;cb.fillRect(X-210,Y-210,420,420)}cb.restore()}
    else if(n<FL-7||n>FL+16){}
  }
});

/* ============ S13 2027 ============ */
scene(1254,1368,(rb,rf)=>{
  const sc=el(rf,'','',{position:'absolute',left:0,top:0,width:'1080px',height:'1920px',background:'linear-gradient(90deg,rgba(6,10,20,.58) 0,rgba(6,10,20,.30) 34%,rgba(6,10,20,0) 62%)'});
  const m=el(rf,'abs sh','马斯克的说法',{left:'72px',top:'300px',fontSize:'46px',fontWeight:600}); const l=el(rf,'abs sh','最早',{left:'72px',top:'378px',fontSize:'76px',fontWeight:900}); const y=el(rf,'abs num','2027',{left:'60px',top:'486px',fontSize:'340px',color:'#fff',textShadow:'0 8px 50px rgba(0,0,0,.55)'}); const cy=chars(y);
  const b=el(rf,'abs sh','首次发射',{left:'72px',top:'790px',fontSize:'76px',fontWeight:900}); const cr=el(rf,'src','资料画面：NASA，猎鹰 9 号 Crew-10',{left:'60px',top:'1366px',padding:'5px 14px 6px 12px',borderRadius:'9px',background:'rgba(6,10,20,.46)',fontSize:'28px',lineHeight:'36px',color:'rgba(244,247,252,.95)'});
  return n=>{ const q=1-ss(P(n,1350,1360)); op(sc,P(n,1258,1272)*q); const a=o4(P(n,1260,1272)); op(m,a*q); T(m,(1-a)*-26,0); const k=o4(P(n,1292,1303)); op(l,k*q); T(l,(1-k)*-26,0);
    cy.forEach((c,i)=>{const t=o5(P(n,1304+i*2.2,1320+i*2.2));c.style.transform=`translateY(${((1-t)*150).toFixed(1)}px)`;c.style.opacity=(cl(t*1.3)*q).toFixed(3);c.style.filter=t<.99?`blur(${((1-t)*14).toFixed(1)}px)`:'none'}); const z=o4(P(n,1334,1345)); op(b,z*q); T(b,(1-z)*-26,0); op(cr,P(n,1264,1274)*q)}
});

/* ============ S15 the constellation ============ */
scene(1392,1580,(rb,rf,gb,gf)=>{
  const h=el(rf,'abs sh','',{left:'72px',top:'176px'}); const t0=el(h,'','之江实验室',{fontSize:'44px',fontWeight:600,color:'#D5DEEA'}); const t1=el(h,'','三体计算星座',{fontSize:'124px',fontWeight:900,lineHeight:'146px',letterSpacing:'-1px'}); const c=chars(t1);
  const d=el(rf,'abs sh','<div class="semi" style="font-size:78px;font-weight:700;letter-spacing:1px;line-height:84px">2025.05.14</div><div style="font-size:36px;font-weight:500;color:#D5DEEA;line-height:52px">酒泉 · 长征二号丁</div>',{left:'72px',top:'1256px'});
  const k=el(rf,'','',{position:'absolute',left:'560px',top:'1252px'}); const num=el(k,'abs num','0',{left:0,top:0,fontSize:'178px',color:'var(--ice)',textShadow:'0 0 60px rgba(80,160,255,.6),0 6px 26px rgba(0,0,0,.6)',transformOrigin:'0 70%'}); const lb=el(k,'abs sh','颗计算卫星<br>一箭送上天',{left:'180px',top:'18px',fontSize:'44px',fontWeight:700,lineHeight:'58px'});
  const rg=[...Array(12)].map(()=>[sv(gf,'circle',{fill:'none',stroke:'#BFE6FF','stroke-width':3}),sv(gf,'circle',{fill:'none',stroke:'#86CDFF','stroke-width':2.5})]);
  const ho=callout(rf,gf,{html:ico('rocket','#FFB54A')+'酒泉',x:64,y:560});
  return n=>{ const q=1-ss(P(n,1556,1566)); const a=o4(P(n,1394,1406)); op(t0,a*q); T(t0,(1-a)*-24,0); charIn(c,n,1418,{st:1.6,d:13,dy:54}); op(t1,q);
    const b=o4(P(n,1458,1470)); op(d,b*q); T(d,0,(1-b)*22); let m=0; for(let i=0;i<12;i++) if(n>=1497.6+i*3.6) m=i+1; const l=1497.6+(m-1)*3.6; num.textContent=m; op(num,(m?1:0)*q); T(num,0,0,1+(m?.07*Math.exp(-(n-l)*.35):0)); lb.style.left=(m>=10?160:92)+'px'; op(lb,o3(P(n,1500,1512))*q);
    const C=A('I','c',n); rg.forEach(([r1,r2],i)=>{const t=1497.6+i*3.6;const p=A('I','s'+i,n);const hid=p[2]>C[2]&&Math.hypot(p[0]-C[0],p[1]-C[1])<26667/C[2]*1.01;const u=P(n,t,t+18);const on=n>=t?1:0;r1.setAttribute('cx',p[0]);r1.setAttribute('cy',p[1]);r1.setAttribute('r',20+70*o3(u));r1.setAttribute('opacity',(on*(1-u)*.9*q).toFixed(3));r2.setAttribute('cx',p[0]);r2.setAttribute('cy',p[1]);r2.setAttribute('r',hid?9:44);r2.setAttribute('stroke-dasharray',hid?'4 5':'14 9');r2.setAttribute('stroke-dashoffset',(n*.6).toFixed(1));r2.setAttribute('opacity',(on*P(n,t+4,t+12)*(hid?.45:.8)*q*(1-P(n,1552,1560))).toFixed(3))});
    const s=A('I','site',n); ho(n,1462,1496,s[0],s[1],64,mix(500,520,P(n,1460,1500)))}
});

/* ============ S16 ten models and apps ============ */
scene(1572,1684,(rb,rf,gb,gf)=>{
  const h=el(rb,'','',{position:'absolute',left:0,top:0}); const num=el(h,'abs num','10',{left:'70px',top:'178px',fontSize:'196px',color:'var(--ice)',textShadow:'0 0 60px rgba(80,160,255,.6),0 6px 26px rgba(0,0,0,.6)',transformOrigin:'0 70%'}); const l=el(h,'abs sh','<div style="font-size:60px;font-weight:900;line-height:70px">个 AI 模型和应用</div><div style="font-size:36px;font-weight:500;color:#CBD7E6;line-height:52px">正在卫星上跑</div>',{left:'256px',top:'186px'});
  const items=[['satellite','遥感大模型',56,470,9],['telescope','天文时域模型',56,600,10],['cloud-rain','伏羲气象模型',56,730,11],['message-circle','千问大模型',1024,490,6],['map-2','地表要素提取',1024,620,1],['','…… 共 10 个',1024,750,0]];
  const ch=items.map(([i,t,x,y])=>el(rb,'tag',(i?ico(i,'#86CDFF'):'')+t,{left:0,top:0,fontSize:'36px'})); const ln=items.map(()=>sv(gb,'path',{fill:'none',stroke:'#86CDFF','stroke-width':2.5,opacity:0}));
  return n=>{ const q=1-ss(P(n,1652,1662)); const a=o4(P(n,1590,1602)), z=back(P(n,1590,1603),1.8); op(num,a*q); T(num,0,0,.8+.2*z); const b=o4(P(n,1598,1610)); op(l,b*q); T(l,(1-b)*-20,0);
    ch.forEach((e,i)=>{const [,,x,y,s]=items[i];const t0=1604+i*5;const k=o4(P(n,t0,t0+12));e._s=e._s||[e.offsetWidth,e.offsetHeight];const X=x<540?x:x-e._s[0];const fy=Math.sin(n*.045+i*1.3)*4;op(e,k*q);T(e,X+(x<540?-1:1)*(1-k)*30,y-e._s[1]/2+fy);const p=A('I','s'+s,n);const ex=x<540?X+e._s[0]:X,ey=y+fy;const mx=mix(ex,p[0],.5);const L=Math.hypot(p[0]-ex,p[1]-ey)*1.15;ln[i].setAttribute('d',`M${p[0]} ${p[1]}C${mx} ${p[1]} ${mx} ${ey} ${ex} ${ey}`);ln[i].setAttribute('stroke-dasharray',`${L*k} ${L+20}`);ln[i].setAttribute('opacity',(.55*q*(k>0?1:0)*(i===5?0:1)).toFixed(3))})}
});

/* ============ S17 one question, answered by the satellite overhead ============ */
scene(1680,1843,(rb,rf,gb,gf)=>{
  const bub=(html,right,bg,cl2)=>el(rf,'',html,{position:'absolute',left:0,top:0,padding:'20px 32px 22px',borderRadius:right?'34px 34px 8px 34px':'34px 34px 34px 8px',background:bg,color:cl2,fontSize:'48px',fontWeight:600,lineHeight:'58px',whiteSpace:'nowrap',boxShadow:'0 18px 50px rgba(0,0,0,.45)'});
  const Q=bub('今晚会下雨吗？',true,'linear-gradient(180deg,#4AA5FF,#1F6FE0)','#fff'), R=bub('<span style="display:flex;align-items:center;gap:16px">'+ico('satellite','#1F6FE0',2).replace('width="24"','width="50"').replace('height="24"','height="50"')+'会，记得带伞</span>',false,'linear-gradient(180deg,#FFFFFF,#E4EBF5)','#0B1220');
  const typing=chars(Q);
  const bez=(a,b,c,t)=>[0,1].map(k=>(1-t)**2*a[k]+2*t*(1-t)*b[k]+t*t*c[k]);
  const comet=(g,a,b,c,t,col,al)=>{for(let i=0;i<22;i++){const t0=t-i*.016,t1=t-(i+1)*.016;if(t0<0)break;const p=bez(a,b,c,cl(t0)),r=bez(a,b,c,cl(t1));g.strokeStyle=`rgba(${col},${(al*(1-i/22)**1.6).toFixed(3)})`;g.lineWidth=11*(1-i/24);g.beginPath();g.moveTo(...p);g.lineTo(...r);g.stroke()}const p=bez(a,b,c,cl(t));const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],46);gr.addColorStop(0,`rgba(255,255,255,${al})`);gr.addColorStop(.25,`rgba(${col},${al*.8})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(p[0]-46,p[1]-46,92,92)};
  const rings=[0,1,2].map(()=>sv(gb,'circle',{fill:'none',stroke:'#BFE3FF','stroke-width':3}));
  return n=>{ const sat=A('J','sat',n), bot=A('J','bot',n); Q._s=Q._s||[Q.offsetWidth,Q.offsetHeight]; const qx=1004-Q._s[0],qy=596; // question bubble: right
    const a=back(P(n,1690,1701),1.5), go=i3(P(n,1720,1731)); op(Q,P(n,1690,1694)*(1-P(go,.55,1))); Q.style.transformOrigin='100% 100%'; T(Q,qx-go*120,qy+(1-a)*30-go*20,Math.max(.02,(.7+.3*a)*(1-.86*go))); typing.forEach((c,i)=>op(c,P(n,1694+i*2.6,1696+i*2.6)));
    const from=[qx+Q._s[0]-170,qy+40], mid=[qx+Q._s[0]-60,420], up=P(n,1728,1748); const g=cb; if(up>0&&up<1){g.save();g.globalCompositeOperation='lighter';g.lineCap='round';comet(g,from,mid,[bot[0],bot[1]],ss(up),'150,210,255',1);g.restore()}
    [0,1,2].forEach(i=>{const t=P(n,1747+i*7,1773+i*7);rings[i].setAttribute('cx',sat[0]);rings[i].setAttribute('cy',sat[1]);rings[i].setAttribute('r',40+230*o3(t));rings[i].setAttribute('opacity',(t>0&&t<1?.85*(1-t)**1.4:0).toFixed(3))});
    // reply travels down in front, ends as a bubble
    R._s=R._s||[R.offsetWidth,R.offsetHeight]; const rx=84, ry=590; const dn=P(n,1768,1786); if(dn>0&&dn<1){cf.save();cf.globalCompositeOperation='lighter';cf.lineCap='round';comet(cf,[bot[0],bot[1]+10],[sat[0]-330,400],[rx+70,ry+50],ss(dn),'120,195,255',1);cf.restore()}
    const b=back(P(n,1784,1797),1.6); R.style.transformOrigin='0% 100%'; op(R,P(n,1784,1787)); T(R,rx,ry+Math.sin(n*.05)*3,Math.max(.02,.6+.4*b))}
});

/* ============ subtitles ============ */
const subs=D.subs.map(([a,b,t])=>({a:Math.round(a*30),b:Math.round(b*30),e:el(LF,'sub',t.replace(/\{(.+?)\}/g,'<i>$1</i>'),{zIndex:50})}));

window.renderFrame=n=>{ for(const c of[cb,cf]){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,1080,1920);c.shadowBlur=0}
  for(const s of S){const on=n>=s.a&&n<s.b; if(on!==s.on){s.on=on; for(const r of[s.rb,s.rf])r.style.display=on?'':'none'; for(const g of[s.gb,s.gf])g.style.display=on?'':'none'} if(on)s.up(n)}
  for(const s of subs){const on=n>=s.a&&n<s.b; s.e.style.display=on?'':'none'; if(on){const t=o3(P(n,s.a-1,s.a+4)); op(s.e,s.a===0?1:t); s.e.style.transform=`translateY(${(s.a===0?0:(1-t)*10).toFixed(2)}px)`}}
  return true};
window.ready=(async()=>{ await Promise.all([['Mi','400'],['Mi','500'],['Mi','600'],['Mi','700'],['Mi','900'],['Bc','600'],['Bs','500'],['Bs','600'],['Bs','700']].map(([f,w])=>document.fonts.load(`${w} 40px ${f}`,'测试AI72')));await document.fonts.ready;
  // lay everything out once so offsetWidth/Height caches are measured while visible
  for(const s of S)s.on=null; renderFrame(0); return true})();
