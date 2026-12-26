import soundfile as sf, numpy as np, sys
sys.path.insert(0,'work/scripts')
from edl import EDL,TOTAL
a,sr=sf.read('work/audio/raw48k.wav',dtype='float64')
print('LR corr',np.corrcoef(a[:,0],a[:,1])[0,1])
mono=a.mean(1)
out=np.zeros(int(round(TOTAL*sr))+sr)
for s in EDL:
    i0=int(round(s['src_in']*sr)); i1=int(round(s['src_out']*sr))
    x=mono[i0:i1].copy(); f=int(0.012*sr)
    x[:f]*=np.sin(np.linspace(0,np.pi/2,f))**2; x[-f:]*=np.cos(np.linspace(0,np.pi/2,f))**2
    o=int(round(s['out_in']*sr)); x=x[:max(0,len(out)-o)]; out[o:o+len(x)]+=x
out=out[:int(round(TOTAL*sr))]
sf.write('work/audio/voice_edit_raw.wav',out,sr,subtype='PCM_24')
import soxr; sf.write('work/audio/voice_edit_16k.wav',soxr.resample(out,sr,16000),16000)
print('len',len(out)/sr,'peak',20*np.log10(abs(out).max()))
