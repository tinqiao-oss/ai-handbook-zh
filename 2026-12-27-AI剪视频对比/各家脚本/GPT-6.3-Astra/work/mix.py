from scipy.io import wavfile
from scipy import signal,ndimage
import numpy as np,subprocess
from timeline import *
sr=48000
_,x=wavfile.read('work/voice.wav')
def sweep(x,stage):
 return signal.sosfilt(signal.butter(2,stage,fs=sr,btype='highpass',output='sos'),x,axis=0)
x=sweep(x,74)
# gentle presence, control 6–10kHz
x=x+0.09*(sweep(x,1600)-sweep(x,5700))
def taper(x,a,b):
 y=x.copy()
 y[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2
 y[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
 return y
v=np.concatenate([taper(x[a*1600:b*1600],1400,2300) for a,b in parts])
def rms(x,ms):
 r=np.mean(x.reshape(-1,48)**2,axis=1)
 return np.sqrt(np.maximum(1e-12,ndimage.gaussian_filter1d(r,ms)))
def interp(x):return np.interp(np.arange(len(v))/48,np.arange(len(x))+.5,x)
db=lambda a:20*np.log10(1e-7+a)
amp=lambda a:10**(a/20)
env=db(rms(v,115))
g=ndimage.gaussian_filter1d(np.clip((-19.5-env)*.55,-5,2.9),42)
g+=np.clip((env+32)*.58,-7,0)
v=v*interp(amp(g))
v*=amp(-18.9-db(np.mean(v*v)**.5))
b=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i','bgm.wav','-ar','48000','-f','f32le','-']),np.float32).reshape(-1,2)[:len(v)].astype(float)
# carve out a little room for the narrator
b-=.19*(sweep(b,650)-sweep(b,4400))
g=ndimage.gaussian_filter1d(np.clip((-19.0-db(rms(b.mean(1),540)))*.79,-5,7),340)
g+=np.clip((-20-env)*.38,0,3.5)-15
g+=np.interp(np.arange(len(g))/1000,[0,1.2,12,15,21,23,33,42,49,56,59.8,60.65,61.3],[1,0,0,1.4,0,-1,0,0,1.4,0,0,4,0])
b*=taper(interp(amp(g)),900,36500)[:,None]
a=v[:,None]+b
def rmsdb(x):return np.round(db(np.mean(x*x)**.5),2)
print('raw mix RMS',rmsdb(v),rmsdb(b),rmsdb(a))
a*=amp(.7)
# look-ahead gain reduction, with short soft peak guard
p=np.max(np.abs(a.reshape(-1,96)),axis=1)
g=ndimage.minimum_filter1d(np.minimum(0,-1.85-db(p)),15)
g=np.minimum(ndimage.gaussian_filter1d(g,3),ndimage.gaussian_filter1d(ndimage.minimum_filter1d(g,60),24)*.80)
a*=interp(amp(g))[:,None]
print('peak',db(np.max(np.abs(a))),rmsdb(a))
wavfile.write('work/program.wav',sr,a.astype('float32'))

