import cv2, numpy as np
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
G=np.vstack([np.hstack([cv2.imread(f'work/dl/gibs/t_{la0}_{lo}.jpg') for lo in (-180,-90,0,90)]) for la0 in (0,-90)]).astype(np.float32)/255
D=np.array(Image.open('assets/tex/day_16k.jpg')).astype(np.float32)/255
mn=G.min(2); mx=G.max(2); sat=(mx-mn)/(mx+1e-4); dm=cv2.GaussianBlur(D.min(2),(0,0),3)
d=mn-dm*1.05-0.10
a=ss(0.0,0.62,d)*(1-0.8*ss(0.25,0.55,sat))
H=a.shape[0]; lat=90-180*(np.arange(H)+0.5)/H
a*=ss(-62,-50,lat)[:,None]*(1-0.7*ss(74,84,lat)[:,None])
a=np.clip(a*1.12,0,1)
cv2.imwrite('assets/tex/clouds_16k.png',(a*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
s=cv2.resize(a,(8192,4096),interpolation=cv2.INTER_AREA); cv2.imwrite('assets/tex/clouds_8k.png',(s*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
cv2.imwrite('work/frames/t_clouds.jpg',(cv2.resize(s,(1600,800),interpolation=cv2.INTER_AREA)*255).astype(np.uint8))
