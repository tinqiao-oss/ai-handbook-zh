import cv2, numpy as np, os
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
os.environ['OPENCV_IO_MAX_IMAGE_PIXELS']=str(2**40)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
rows=[]
for la0 in (0,-90):
    rows.append(np.hstack([cv2.imread(f'work/dl/gibs/t_{la0}_{lo}.jpg') for lo in (-180,-90,0,90)]))
G=np.vstack(rows); print(G.shape)
g=G.astype(np.float32)/255; mn=g.min(2); mx=g.max(2); sat=(mx-mn)/(mx+1e-4)
a=ss(0.30,0.82,mn)*(1-ss(0.16,0.42,sat))
H=a.shape[0]; lat=90-180*(np.arange(H)+0.5)/H
a*=ss(-62,-50,lat)[:,None]              # no data in the polar night
a*=1-0.55*ss(66,80,lat)[:,None]         # arctic ice is already in the surface map
a=np.clip(a,0,1)**0.9
cv2.imwrite('assets/tex/clouds_16k.png',(a*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
cv2.imwrite('assets/tex/clouds_8k.png',(cv2.resize(a,(8192,4096),interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
del G,g,mn,mx,sat
D=np.array(Image.open('assets/tex/earth_day_21600.jpg').convert('RGB')); print('day',D.shape)
D=cv2.resize(D,(16384,8192),interpolation=cv2.INTER_AREA)
f=D.astype(np.float32)/255
luma=f@np.array([.3,.59,.11],np.float32)
ocean=ss(0.0,0.06,f[...,2]-f[...,0])*(1-ss(0.25,0.45,luma))
ocean=cv2.GaussianBlur(ocean,(0,0),1.2)
cv2.imwrite('assets/tex/ocean_8k.png',(cv2.resize(ocean,(8192,4096),interpolation=cv2.INTER_AREA)*255).astype(np.uint8))
Image.fromarray(D).save('assets/tex/day_16k.jpg',quality=94,subsampling=0)
Image.fromarray(cv2.resize(D,(8192,4096),interpolation=cv2.INTER_AREA)).save('assets/tex/day_8k.jpg',quality=95,subsampling=0)
N=np.array(Image.open('assets/tex/earth_night_13500.jpg').convert('L')); print('night',N.shape,N.max(),np.percentile(N,[50,90,99]))
n=cv2.resize(N,(8192,4096),interpolation=cv2.INTER_AREA).astype(np.float32)/255; n=np.clip((n-0.09)/0.8,0,1)
cv2.imwrite('assets/tex/night_8k.png',(n*255).astype(np.uint8))
# previews
def pv(p,o): im=Image.open(p); im.thumbnail((1600,800)); im.convert('RGB').save(o,quality=88)
pv('assets/tex/clouds_8k.png','work/frames/t_clouds.jpg'); pv('assets/tex/ocean_8k.png','work/frames/t_ocean.jpg'); pv('assets/tex/night_8k.png','work/frames/t_night.jpg')
