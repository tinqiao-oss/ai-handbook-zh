import torch, sys, os, numpy as np, cv2, time, subprocess
sys.path.insert(0,'work/scripts'); os.environ['HF_HOME']=os.path.abspath('work/cache/hf')
from framemap import MAP
from transformers import AutoModelForImageSegmentation
X0,CW,CH=660,2700,2160; OW,OH=2160,1728
os.makedirs('work/face/rgb',exist_ok=True); os.makedirs('work/face/matte',exist_ok=True)
need=sorted(set(MAP)); print('need',len(need),need[0],need[-1],flush=True)
m=AutoModelForImageSegmentation.from_pretrained('models/BiRefNet_HR-matting',trust_remote_code=True).cuda().eval().half()
mean=torch.tensor([.485,.456,.406],device='cuda').view(1,3,1,1); std=torch.tensor([.229,.224,.225],device='cuda').view(1,3,1,1)
last=need[-1]
p=subprocess.Popen(['ffmpeg','-v','error','-i','raw.mp4','-an','-vf',f'crop={CW}:{CH}:{X0}:0,scale={CW}:{CH}:in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=rgb24','-fps_mode','passthrough','-frames:v',str(last+1),'-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=CW*CH*3*4)
S=set(need); t0=time.time(); k=0
for i in range(last+1):
    b=p.stdout.read(CW*CH*3)
    if len(b)<CW*CH*3: print('EOF at',i); break
    if i not in S: continue
    fm=f'work/face/matte/{i:05d}.png'; fr=f'work/face/rgb/{i:05d}.jpg'; k+=1
    if os.path.exists(fm) and os.path.exists(fr): continue
    im=np.frombuffer(b,np.uint8).reshape(CH,CW,3)
    cv2.imwrite(fr,cv2.resize(im,(OW,OH),interpolation=cv2.INTER_AREA)[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,95,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    x=torch.from_numpy(im.copy()).cuda().permute(2,0,1)[None].float()/255
    y=(torch.nn.functional.interpolate(x,size=(2048,2048),mode='bilinear',antialias=True)-mean)/std
    with torch.no_grad(): a=m(y.half())[-1].sigmoid().float()
    a=torch.nn.functional.interpolate(a,size=(OH,OW),mode='bicubic',antialias=True).clamp(0,1)[0,0]
    cv2.imwrite(fm,(a*255+0.5).byte().cpu().numpy(),[cv2.IMWRITE_PNG_COMPRESSION,3])
    if k%50==0: print(k,'/',len(need),'%.2f s/f'%((time.time()-t0)/k),flush=True)
print('done',k,time.time()-t0,flush=True)
