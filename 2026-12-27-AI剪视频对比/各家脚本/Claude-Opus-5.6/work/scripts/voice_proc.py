"""voice chain: hpf -> section levelling -> eq -> de-ess -> compressor -> gentle expander -> limiter"""
import numpy as np, soundfile as sf, sys
from scipy.signal import butter, sosfilt, sosfiltfilt, lfilter, oaconvolve
sys.path.insert(0,'work/scripts')
x,sr=sf.read('work/audio/voice_edit_raw.wav')
def rbj(kind,f,g,q):
    A=10**(g/40); w=2*np.pi*f/sr; c,s=np.cos(w),np.sin(w); al=s/(2*q)
    if kind=='peak': b=[1+al*A,-2*c,1-al*A]; a=[1+al/A,-2*c,1-al/A]
    elif kind=='hs':
        k=2*np.sqrt(A)*al; b=[A*((A+1)+(A-1)*c+k),-2*A*((A-1)+(A+1)*c),A*((A+1)+(A-1)*c-k)]; a=[(A+1)-(A-1)*c+k,2*((A-1)-(A+1)*c),(A+1)-(A-1)*c-k]
    return np.array(b)/a[0],np.array(a)/a[0]
y=sosfilt(butter(3,80,'high',fs=sr,output='sos'),x)
# section levelling (dB offsets towards a common speech level, limited to +-2.5 dB)
seg=[(0.0,6.40),(6.40,10.56),(10.56,13.2),(13.2,16.6),(16.6,20.65),(20.65,23.15),(23.15,30.8),(30.8,37.8),(37.8,45.2),(45.2,52.1),(52.1,55.35),(55.35,61.44)]
def rms_active(z):
    n=int(.05*sr); r=np.array([np.sqrt(np.mean(z[i:i+n]**2)) for i in range(0,len(z)-n,n)]); r=r[r>10**(-38/20)]; return 20*np.log10(np.sqrt(np.mean(r**2)))
lv=[rms_active(y[int(a*sr):int(b*sr)]) for a,b in seg]; tgt=np.median(lv); off=[float(np.clip(tgt-l,-2.5,2.5)) for l in lv]
print('levels',np.round(lv,1),'offsets',np.round(off,1))
g=np.zeros(len(y))
for (a,b),o in zip(seg,off): g[int(a*sr):int(b*sr)]=o
k=int(.10*sr); g=np.convolve(np.pad(g,(k,k),'edge'),np.hanning(2*k+1)/np.hanning(2*k+1).sum(),'same')[k:-k]
y=y*10**(g/20)
for args in (('peak',240,-2.5,0.9),('peak',520,-1.5,1.2),('peak',3300,2.8,0.8),('hs',6800,4.5,0.7)):
    b,a=rbj(*args); y=lfilter(b,a,y)
def env(z,at,rl):
    z=np.abs(z); o=np.empty_like(z); ca,cr=np.exp(-1/(at*sr)),np.exp(-1/(rl*sr)); e=0.0
    for i,v in enumerate(z): c=ca if v>e else cr; e=c*e+(1-c)*v; o[i]=e
    return o
# de-ess: split band 5-10k
hb=sosfiltfilt(butter(2,[5200,11000],'band',fs=sr,output='sos'),y); e=env(hb,.001,.05); th=10**(-31/20)
gd=np.minimum(1,(th/np.maximum(e,1e-6))**0.6); y=y-hb+hb*gd; print('de-ess max',20*np.log10(gd.min()))
# compressor 2.6:1
e=env(y,.006,.14); ed=20*np.log10(e+1e-9); T=-25.0; over=np.maximum(0,ed-T); gr=-over*(1-1/2.6); print('comp max GR',gr.min(),'mean active',gr[ed>-35].mean())
y=y*10**((gr+6)/20)
# expander: lower the pauses a little
e=env(y,.004,.18); ed=20*np.log10(e+1e-9); gx=np.clip((ed+44)*0.7,-9,0); gx=np.convolve(gx,np.ones(480)/480,'same'); y=y*10**(gx/20)
sf.write('work/audio/voice_proc.wav',y*10**(-3/20),sr,subtype='PCM_24')
