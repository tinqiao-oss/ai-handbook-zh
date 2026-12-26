import cv2, numpy as np
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
a=cv2.imread('work/tex_old/clouds_16k_v2.png',0).astype(np.float32)/255
oc=cv2.resize(cv2.imread('assets/tex/ocean_8k.png',0),(3600,1800),interpolation=cv2.INTER_AREA).astype(np.float32)/255
H,W=a.shape
s=cv2.resize(a,(3600,1800),interpolation=cv2.INTER_AREA)      # 0.1 deg per px
mu=cv2.GaussianBlur(s,(0,0),7); lo=cv2.erode(cv2.GaussianBlur(s,(0,0),1.5),np.ones((13,13)))   # glint lifts the local minimum
lat=90-(np.arange(1800)+0.5)*0.1; lon=-180+(np.arange(3600)+0.5)*0.1
rows=[r for r in range(1800) if 8<lat[r]<30][::4]
best=None; P=360/14.2
for P in (25.2,25.35,25.5,25.7):
  for sl in np.arange(-0.45,0.46,0.05):
    for x0 in np.arange(0,P,0.3):
        v=[];
        for r in rows:
            c=(x0+sl*(lat[r]-19)+P*np.arange(15)); c=c[c<360]; ix=(c*10).astype(int)%3600
            v.append((lo[r,ix]*(oc[r,ix]>0.9)).sum())
        m=np.mean(v)
        if best is None or m>best[0]: best=(m,P,sl,x0)
print(best)
_,P,sl,x0=best
LON,LAT=np.meshgrid(lon+180,lat)
rel=(LON-x0-sl*(LAT-19)+P/2)%P-P/2
np.save('work/tex_old/rel.npy',rel.astype(np.float32))
prof=[(round(d,1),round(float(lo[(np.abs(rel-d)<0.25)&(oc>0.9)&(LAT>8)&(LAT<30)].mean()),3)) for d in np.arange(-8,8.1,1)]
print(prof)
w=(1-ss(2.4,4.6,np.abs(rel+0.3)))*ss(-8,2,LAT)*(1-ss(36,43,LAT))
w=w*ss(0.03,0.12,cv2.GaussianBlur(cv2.dilate(lo,np.ones((9,9))),(0,0),5))
g=np.maximum(cv2.GaussianBlur(oc,(0,0),6),0.0); w=w*ss(0.15,0.6,g)
w=cv2.GaussianBlur(w,(0,0),4)
# donor: the same latitude, shifted by +-12.6 deg (middle between two bands)
W16=cv2.resize(w,(W,H),interpolation=cv2.INTER_LINEAR)
sh=int(round(P/2/360*W)); side=np.roll(a,-sh,1)
b=a*(1-W16)+side*W16
b=np.clip(b,0,1)**1.3
cv2.imwrite('assets/tex/clouds_16k.png',(b*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
s8=cv2.resize(b,(8192,4096),interpolation=cv2.INTER_AREA); cv2.imwrite('assets/tex/clouds_8k.png',(s8*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
n=cv2.resize(b,(2000,1000),interpolation=cv2.INTER_AREA); m=cv2.resize(w,(2000,1000))
cv2.imwrite('work/frames/t_clouds4.jpg',(np.vstack([n[200:800],m[200:800]])*255).astype(np.uint8))
