"""empty room plate: per pixel median over frames where the person is absent; never-seen area is filled by push-pull"""
import cv2, numpy as np, glob, os
M=sorted(glob.glob('work/face/matte/*.png')); print(len(M))
pick=M[::max(1,len(M)//70)]
acc=[]; ms=[]
for p in pick:
    k=os.path.basename(p)[:-4]; r=cv2.imread(f'work/face/rgb/{k}.jpg'); a=cv2.imread(p,0)
    a=cv2.dilate(a,np.ones((25,25),np.uint8)); acc.append(r); ms.append(a<6)
R=np.stack(acc); V=np.stack(ms); H,W=R.shape[1:3]; out=np.zeros((H,W,3),np.float32); cnt=V.sum(0)
for y0 in range(0,H,96):
    r=np.ma.array(R[:,y0:y0+96].astype(np.float32),mask=np.repeat(~V[:,y0:y0+96][...,None],3,-1)); out[y0:y0+96]=np.ma.median(r,0).filled(0)
seen=(cnt>=3).astype(np.float32); print('never seen share',1-seen.mean())
# push-pull fill
def fill(img,w):
    pyr=[(img*w[...,None],w)]
    while min(pyr[-1][1].shape)>4:
        i,ww=pyr[-1]; pyr.append((cv2.resize(i,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize(ww,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    c=pyr[-1][0]/np.maximum(pyr[-1][1],1e-4)[...,None]
    for i,ww in reversed(pyr[:-1]):
        up=cv2.resize(c,(ww.shape[1],ww.shape[0]),interpolation=cv2.INTER_LINEAR); a=np.clip(ww*1.0,0,1)[...,None]; c=np.where(a>0,i/np.maximum(ww,1e-4)[...,None],up)*a+up*(1-a)
    return c
f=fill(out,seen); s=cv2.GaussianBlur(seen,(0,0),10)[...,None]; f=out*seen[...,None]*1.0+f*(1-seen[...,None])
cv2.imwrite('work/comp/room.png',np.clip(f,0,255).astype(np.uint8)); cv2.imwrite('work/comp/room_seen.png',(seen*255).astype(np.uint8))
cv2.imwrite('work/frames/room.jpg',cv2.resize(np.clip(f,0,255).astype(np.uint8),(1080,864),interpolation=cv2.INTER_AREA))
