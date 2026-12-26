import subprocess,os,time
from scipy.io import wavfile
import scipy.signal as sig
import numpy as np
from PIL import Image,ImageDraw
from timeline import *
import json
p='final.mp4'
def ff(s):
 return subprocess.check_output(['ffmpeg','-v','error','-i',p]+s.split())
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',p]))
print([(k,info['streams'][0][k]) for k in ('nb_frames','r_frame_rate','width','height','duration','color_space','pix_fmt','bit_rate','codec_name')])
print([(k,info['streams'][1][k]) for k in ('sample_rate','channels','duration','codec_name','bit_rate')])
print(round(os.path.getsize(p)/1e6,2),'MB')
assert int(info['streams'][0]['nb_frames'])==length
a=np.frombuffer(ff('-vn -ar 48000 -ac 2 -f f32le -'),np.float32).reshape(-1,2)
sr,b=wavfile.read('work/program.wav')
print('correlation',np.corrcoef(a[:len(b)].ravel(),b.ravel())[0,1],np.max(np.abs(a)))
_,src=wavfile.read('work/voice.wav')
a=a.mean(1)
for i in range(0,length-30,30):
 n=where(i);k=int(n*48000+.5)
 count=int(min(1,min([j/30-n for _,j in parts if j/30>n]))*48000)
 if count<4096:continue
 org=src[k:k+count]
 new=a[i*1600:i*1600+count]
 lag=np.argmax(sig.correlate(new,org,method='fft'))-len(org)+1
 assert abs(lag)<4,(i,n,lag)
print('waveform timing passed')
# Decode in display order. Make consecutive, no-skip strips. Measure each frame on the larger copy.
w,h=216,384
p1=subprocess.Popen(['ffmpeg','-v','error','-xerror','-i',p,'-vf',f'scale={w}:{h}:flags=area','-pix_fmt','rgb24','-an','-f','rawvideo','-'],stdout=subprocess.PIPE)
last=None;info=[]
a,b=72,128
cw,rh=18,12
seq=0
while True:
 data=p1.stdout.read(w*h*3)
 if not data:break
 im=Image.frombytes('RGB',(w,h),data)
 u=seq%(cw*rh)
 if u==0:page=Image.new('RGB',(cw*a,rh*b))
 page.paste(im.resize((a,b),Image.Resampling.LANCZOS),(u%cw*a,u//cw*b))
 if u==cw*rh-1 or seq==length-1:page.save('work/rev%d.jpg'%(seq//(cw*rh)),quality=93)
 gray=np.array(im.convert('L'),dtype='float32')
 if seq%15==0 or seq in [i for i,_ in subs] or seq==length-1:
  im.save('work/key%04d.png'%seq)
 info.append([seq,gray.mean(),(gray[289:304]>160).sum(),np.abs(gray-last).mean() if last is not None else 0])
 last=gray;seq+=1
assert p1.wait()==0
assert seq==length
x=np.array(info)
print('All frames',len(x),'minimum mean',x[:,1].min(),'subtitle light pixels min',x[:,2].min(),'max',x[:,2].max())
print('largest cuts',sorted([(round(float(x[i,0]/30),2),round(float(x[i,3]),1)) for i in np.argsort(-x[:,3])[:23]]))
print('identical frames',np.where(x[1:,3]==0)[0])
np.savetxt('work/analysis.csv',x,delimiter=',')
for page in range(4):
 im=Image.new('RGB',(216*8,384*4))
 for i in range(32):
  fr=(i+32*page)*15
  if fr>=length:break
  im.paste(Image.open('work/key%04d.png'%fr),(i%8*216,i//8*384))
 im.save('work/reel%d.jpg'%page,quality=96)
print('done')
