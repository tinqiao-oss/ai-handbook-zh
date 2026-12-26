"""voice + edited music + sound effects -> work/audio/mix.wav (48 kHz stereo)"""
import numpy as np, soundfile as sf, soxr, sys, json
from scipy.signal import butter, sosfilt, lfilter
from scipy.ndimage import minimum_filter1d
sys.path.insert(0,'work/scripts'); SR=48000; TOT=61.44; N=int(round(TOT*SR)); fr=lambda f:f/30.0
db=lambda x:10**(x/20)
def st(x): return np.stack([x,x],1) if x.ndim==1 else x
def rbj(kind,f,g,q):
    A=10**(g/40); w=2*np.pi*f/SR; c,s=np.cos(w),np.sin(w); al=s/(2*q)
    if kind=='peak': b=[1+al*A,-2*c,1-al*A]; a=[1+al/A,-2*c,1-al/A]
    elif kind=='ls': k=2*np.sqrt(A)*al; b=[A*((A+1)-(A-1)*c+k),2*A*((A-1)-(A+1)*c),A*((A+1)-(A-1)*c-k)]; a=[(A+1)+(A-1)*c+k,-2*((A-1)+(A+1)*c),(A+1)+(A-1)*c-k]
    return np.array(b)/a[0],np.array(a)/a[0]
def limit(x,ceil_db,look=.004,rel=.06):
    """look-ahead limiter on 4x peaks"""
    c=db(ceil_db); up=soxr.resample(x,SR,SR*4); pk=np.abs(up).max(1); L=len(x); pk=pk[:L*4] if len(pk)>=L*4 else np.pad(pk,(0,L*4-len(pk))); pk=pk.reshape(L,4).max(1)
    g=np.minimum(1,c/np.maximum(pk,1e-9)); w=int(look*SR); g=minimum_filter1d(g,2*w+1); r=np.exp(-1/(rel*SR)); o=np.empty(L); e=1.0
    for i in range(L): v=g[i]; e=v if v<e else 1-(1-e)*r if 1-(1-e)*r<v else v; o[i]=e
    k=np.hanning(2*w+1); o=np.convolve(np.pad(o,(w,w),'edge'),k/k.sum(),'valid'); return x*o[:,None],20*np.log10(o.min())
# ---------------- voice ----------------
v,_=sf.read('work/audio/voice_proc.wav'); v=np.pad(v,(0,max(0,N-len(v))))[:N]
def envf(z,at,rl):
    z=np.abs(z); o=np.empty_like(z); ca,cr=np.exp(-1/(at*SR)),np.exp(-1/(rl*SR)); e=0.0
    for i,q in enumerate(z): c=ca if q>e else cr; e=c*e+(1-c)*q; o[i]=e
    return o
v=v*db(12.5); e=20*np.log10(envf(v,.0012,.07)+1e-9); v=v*db(1)**0*10**((-np.maximum(0,e+13)*(1-1/3.5))/20)            # fast stage catches plosive peaks
vs,gr=limit(st(v),-2.5); print('voice limiter max GR',round(gr,1)); voice=vs
# ---------------- music ----------------
b,sb=sf.read('bgm.wav'); b=soxr.resample(b,sb,SR); m=np.zeros((N+SR,2)); f3=int(.003*SR)
def put(src0,src1,dst,fi=.003,fo=.015,tail=0.0):
    a=int(round(src0*SR)); z=int(round((src1+tail)*SR)); x=b[a:min(z,len(b))].copy(); i=int(fi*SR); o=int((tail or fo)*SR); x[:i]*=np.linspace(0,1,i)[:,None]; x[-o:]*=(np.cos(np.linspace(0,np.pi,o))*.5+.5)[:,None]; d=int(round(dst*SR)); x=x[:len(m)-d]; m[d:d+len(x)]+=x
put(0,55.68,0,fi=.002,fo=.02); put(184.32,185.28,55.68,tail=.30); put(188.16,193.98,56.64)      # last chord lands on 60.48, after the last word
m=m[:N+SR]
# the closing chord rings out: short synthetic hall on the last note only
i0=int(60.44*SR); tail=m[i0:].copy(); r=np.random.default_rng(3); q=np.arange(int(2.2*SR))/SR; ir=r.standard_normal((len(q),2))*np.exp(-q*2.6)[:,None]; ir=sosfilt(butter(2,[180,5200],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
from scipy.signal import oaconvolve
wet=oaconvolve(tail,ir,axes=0)[:len(m)-i0]; m[i0:]+=wet*.85
m=m[:N]
B,A=rbj('peak',2600,-3.0,.7); m=lfilter(B,A,m,axis=0)
low=m.copy(); B,A=rbj('ls',110,-5.0,.7); low=lfilter(B,A,low,axis=0); t=np.arange(N)/SR
def curve(pts): p=np.array(pts,float); return np.interp(t,p[:,0],p[:,1])
w=curve([(0,0),(30.6,0),(30.8,1),(46.0,1),(46.1,0),(61.44,0)])[:,None]; m=m*(1-w)+low*w
# section trims (dB)
tr=curve([(0,-3.0),(15.3,-3.0),(15.4,-8.0),(30.68,-8.0),(30.76,-7.0),(46.04,-7.0),(46.1,-1.5),(47.98,-1.5),(48.02,-8.5),(55.66,-8.5),(55.70,-2.5),(60.2,-2.5),(60.46,-1.0),(61.44,-1.0)])
act=envf(sosfilt(butter(2,[200,5000],'band',fs=SR,output='sos'),voice[:,0]),.02,.30); act=20*np.log10(act+1e-9); duck=-7.5*np.clip((act+42)/16,0,1); k=int(.09*SR); duck=np.convolve(np.pad(duck,(k,k),'edge'),np.hanning(2*k+1)/np.hanning(2*k+1).sum(),'valid')
fade=np.clip((TOT-t)/.55,0,1)**1.2; mus=m*db(1)**0*(10**((tr+duck)/20)*fade)[:,None]
# ---------------- effects ----------------
fx=np.zeros((N+4*SR,2)); log=[]
def load(i): x,s=sf.read(f'work/sfxwav/{i}.wav'); return st(x)
def place(x,at,g,pan=0.0,name=''):
    d=int(round(at*SR)); x=st(x)*db(g); x=x*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*2**.5; s0=max(0,-d); x=x[s0:]; d=max(0,d); e=min(len(fx),d+len(x)); fx[d:e]+=x[:e-d]; log.append((round(at,2),name,round(20*np.log10(np.abs(x).max()+1e-9),1)))
def norm(x): return x/np.abs(x).max()
def sfx(i,at,g,peak=None,pitch=1.0,a=0.0,b_=None,hp=None,lp=None,pan=0.0,fo=.08,fi=.004):
    """place sound i so that its loudest moment (peak, seconds in the file) lands on `at`"""
    x=load(i); x=x[int(a*SR):int(b_*SR) if b_ else None]; pk=(peak-a) if peak is not None else 0.0
    if pitch!=1: x=soxr.resample(x,SR*pitch,SR); pk/=pitch
    if hp: x=sosfilt(butter(2,hp,'high',fs=SR,output='sos'),x,axis=0)
    if lp: x=sosfilt(butter(2,lp,'low',fs=SR,output='sos'),x,axis=0)
    x=norm(x); n=int(fo*SR); x[-n:]*=np.linspace(1,0,n)[:,None]; n=int(fi*SR); x[:n]*=np.linspace(0,1,n)[:,None]; place(x,at-pk,g,pan,str(i))
HZ=lambda m_:440*2**((m_-69)/12)
def bell(note,d=.9,br=1.0):
    q=np.arange(int(d*SR))/SR; f=HZ(note); x=sum(a*np.sin(2*np.pi*f*r*q+p)*np.exp(-q*k) for r,a,k,p in ((1,1,5.5,0),(2.0,.42*br,9,0),(3.01,.20*br,14,.3),(5.4,.09*br,26,.6))); x*=np.minimum(1,q/.002); return norm(x)
def wood(note,d=.28):
    q=np.arange(int(d*SR))/SR; f=HZ(note); x=np.sin(2*np.pi*f*q)*np.exp(-q*22)+.35*np.sin(2*np.pi*f*3.9*q)*np.exp(-q*60)+.5*np.sin(2*np.pi*(f*.5+60*np.exp(-q*60))*q)*np.exp(-q*30); r=np.random.default_rng(note); x+=.12*r.standard_normal(len(q))*np.exp(-q*220); x*=np.minimum(1,q/.001); return norm(x)
def tick(f=2400,d=.03,seed=1):
    q=np.arange(int(d*SR))/SR; r=np.random.default_rng(seed); x=np.sin(2*np.pi*f*q)*np.exp(-q*190)+.3*r.standard_normal(len(q))*np.exp(-q*420); return norm(x)
# --- hook: ceiling opens, server rises
sfx(1493,fr(58),-19,peak=1.96,hp=160); sfx(1714,fr(66),-22,peak=1.08,lp=900,b_=2.6,fo=.6)
sfx(3180,fr(126),-27,peak=1.2,hp=250); sfx(2858,fr(147),-27,peak=.22,hp=300)
for f in (139,144,159): place(tick(1900),fr(f)+.02,-27)
sfx(1490,fr(200),-21,peak=.72,hp=150)
# --- 72 GPUs: one tick per blade, then the count lands
for i in range(18): place(tick(1500+70*i,.035,i),fr(205+i*1.25+1),-27+i*.25,pan=-.25+i*.028)
sfx(757,fr(229),-20,peak=.20,lp=1800,fo=.3); place(bell(86,.8),fr(229),-28)
sfx(164,fr(255),-27,peak=.44,hp=200); sfx(2858,fr(263),-28,peak=.22,hp=200); sfx(1492,fr(301),-22,peak=1.06,hp=150); place(wood(62),fr(290),-19)
sfx(1489,fr(320),-25,peak=.70)
# --- power use
sfx(2596,fr(372),-27,peak=.76,hp=400,lp=9000); place(tick(1300),fr(354),-26); place(tick(1500),fr(359),-26)
sfx(1490,fr(403),-22,peak=.72,hp=150); sfx(2350,fr(436),-31,peak=.44,pitch=.8)
sfx(1489,fr(499),-25,peak=.70)
# --- eight blocks climb a D major scale with the beat
sc=[62,64,66,69,71,74,76,78]
for i,nn in enumerate(sc): place(wood(nn),fr(547.4+i*7.2+7),-18.5+i*.35,pan=.15)
place(wood(50),fr(554.4),-21,pan=-.2); place(bell(86,1.3),fr(604.8),-24); place(bell(90,1.1),fr(604.8)+.012,-28)
# --- cold / hot
sfx(1489,fr(629),-26,peak=.70); sfx(3108,fr(638),-29,peak=.22,pitch=1.25); sfx(164,fr(679),-20,peak=.44); sfx(757,fr(679),-17,peak=.20,lp=1500,fo=.3)
sfx(1489,fr(702),-26,peak=.70)
# --- the fan is audible only while there is air: it fades to silence although it spins faster
fan=load(1813)[int(3*SR):int(8*SR)]; fan=norm(fan); q=np.arange(len(fan))/SR+fr(694); g=np.interp(q,[fr(694),fr(706),fr(717),fr(736)],[0,1,1,0])**1.4; place(fan*g[:,None],fr(694),-16.5,name='fan')
sfx(1489,fr(814),-23,peak=.70,pitch=.8)
hum=norm(load(2137)[int(20*SR):int(26*SR)]); q=np.arange(len(hum))/SR+fr(824); g=np.interp(q,[fr(824),fr(880),fr(908),fr(928)],[0,1,1,0]); place(hum*g[:,None],fr(824),-25,name='hum')
# --- rays, hit
sfx(1490,fr(921),-23,peak=.72,hp=150); sfx(2825,fr(931),-29,peak=.10,hp=500,pan=.3); sfx(2825,fr(946),-31,peak=.10,pitch=1.2,hp=500,pan=-.3)
sfx(1493,fr(1000),-22,peak=1.96,hp=300,b_=2.0,fo=.02); sfx(774,fr(1000)+.04,-13,peak=.06,fo=.8); sfx(2594,fr(1000),-23,peak=.02,hp=500)
sfx(1489,fr(1021),-26,peak=.70)
# --- bits
for i in range(8): place(tick(1100+60*i,.03,40+i),fr(1026+i*1.6),-29)
for i in range(8): place(tick(1300+50*i,.03,60+i),fr(1081.3+i*2.6),-31)
sfx(2595,fr(1053),-24,peak=0,hp=400,lp=9000,b_=.4); place(wood(57),fr(1053),-17); sfx(946,fr(1113),-24,peak=.02,b_=1.1,fo=.3)
sfx(3114,fr(1166),-31,peak=.38,pitch=.55); place(bell(81,.25,.4),fr(1172),-25); place(bell(81,.25,.4),fr(1176.5),-25)
place(wood(69),fr(1220),-19); place(bell(78,.7),fr(1229),-24); place(bell(81,.9),fr(1232.6),-24)
# --- real launch footage gets a real rumble
ru=load(1715)[int(2.0*SR):int(7.2*SR)]; ru=norm(ru); q=np.arange(len(ru))/SR+fr(1244); g=np.interp(q,[fr(1244),fr(1262),fr(1300),fr(1335),fr(1352),fr(1370)],[0,.28,.42,.95,1,0]); place(ru*g[:,None],fr(1244),-13,name='rumble')
sfx(757,fr(1306),-20,peak=.20,lp=1500,fo=.3); sfx(1490,fr(1250),-24,peak=.72,hp=150)
# --- constellation
sfx(167,fr(1392),-23,peak=.80,hp=120,fo=.5); place(bell(74,1.2),fr(1421),-28); place(bell(81,1.2),fr(1421)+.12,-30)
sfx(1714,fr(1484),-21,peak=1.08,hp=90,b_=2.4,fo=.6)
for i,nn in enumerate([62,66,69,74,78,81,74,78,81,86,90,93]): place(bell(nn,.55,.8),fr(1497.6+i*3.6),-25.5+i*.2,pan=np.sin(i*.9)*.45)
sfx(2350,fr(1556),-32,peak=.44); sfx(1489,fr(1566),-26,peak=.70)
place(wood(62),fr(1591),-20)
for i in range(6): sfx(2354,fr(1605+i*5),-30,peak=.04,pitch=1.0+.05*i,b_=.12,fo=.03)
# --- one question, one answer
sfx(167,fr(1668),-24,peak=.80,hp=120,fo=.5); sfx(2358,fr(1692),-22,peak=.02,b_=.34,fo=.05)
sfx(1492,fr(1745),-26,peak=1.06,hp=500,pitch=1.25,pan=.2); place(bell(86,1.2),fr(1747),-24); place(bell(93,1.0),fr(1747)+.05,-29)
sfx(1492,fr(1783),-28,peak=1.06,hp=500,pitch=1.35,pan=-.2); sfx(2358,fr(1786),-21,peak=.02,pitch=1.19,b_=.34,fo=.05); place(bell(78,1.4),fr(1786),-27)
fx=fx[:N]; ed=envf(voice[:,0],.01,.18); ed=20*np.log10(ed+1e-9); fd=-3.0*np.clip((ed+36)/14,0,1); fx=fx*(10**(fd/20))[:,None]
fx=fx*db(2.0); mix=voice*db(0)+mus+fx
for nm,x in (('voice',voice),('music',mus),('fx',fx)): sf.write(f'work/audio/stem_{nm}.wav',x,SR,subtype='PCM_24')
import subprocess,re
def lufs(p): o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128=peak=true:framelog=quiet','-f','null','-'],capture_output=True,text=True).stderr; return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',o)[-1]),float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',o)[-1]),float(re.findall(r'LRA:\s+(-?[\d.]+) LU',o)[-1])
g=0.0
for _ in range(4):
    y,gr=limit(mix*db(g),-1.6); sf.write('work/audio/mix.wav',y,SR,subtype='PCM_24'); I,TP,LRA=lufs('work/audio/mix.wav'); print(f'gain {g:.2f} -> {I} LUFS TP {TP} LRA {LRA} limiter {gr:.1f} dB'); 
    if abs(I+14)<.15: break
    g+=(-14-I)
for nm in ('voice','music','fx'): print(nm,lufs(f'work/audio/stem_{nm}.wav'))
json.dump(sorted(log),open('work/audio/fx_log.json','w'))
