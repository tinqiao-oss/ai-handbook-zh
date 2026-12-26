"""remove smooth sun-glint bands from the cloud map: subtract a slowly varying floor where it is dim, keep real overcast"""
import cv2, numpy as np
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
a=cv2.imread('work/tex_old/clouds_16k_v2.png',0).astype(np.float32)/255
H,W=a.shape
s=cv2.resize(a,(W//4,H//4),interpolation=cv2.INTER_AREA)
p=96; s=np.hstack([s[:,-p:],s,s[:,:p]])                       # wrap
med=cv2.GaussianBlur(s,(0,0),2)
fl=cv2.erode(med,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
fl=cv2.GaussianBlur(cv2.dilate(fl,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31))),(0,0),12)
# also a robust mid level: glint has low local contrast
mu=cv2.GaussianBlur(s,(0,0),14); sd=np.sqrt(np.maximum(cv2.GaussianBlur(s*s,(0,0),14)-mu*mu,0))
flat=1-ss(0.05,0.16,sd)                                       # 1 = featureless
dim=1-ss(0.50,0.80,mu)                                        # 1 = not a solid deck
lat=90-180*(np.arange(s.shape[0])+0.5)/s.shape[0]; trop=(ss(-50,-38,lat)*(1-ss(38,50,lat)))[:,None]
bg=np.maximum(fl,mu*0.92*flat)*dim*trop
bg=cv2.GaussianBlur(bg,(0,0),6)[:,p:-p]
bg=cv2.resize(bg,(W,H),interpolation=cv2.INTER_CUBIC)
b=np.clip((a-bg)/(1-bg*0.8+1e-3),0,1)
b=np.clip(b*1.02,0,1)**1.25                                    # thin veils become thinner
cv2.imwrite('assets/tex/clouds_16k.png',(b*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
s8=cv2.resize(b,(8192,4096),interpolation=cv2.INTER_AREA); cv2.imwrite('assets/tex/clouds_8k.png',(s8*255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3])
o=cv2.resize(a,(2000,1000),interpolation=cv2.INTER_AREA); n=cv2.resize(b,(2000,1000),interpolation=cv2.INTER_AREA)
cv2.imwrite('work/frames/t_clouds3.jpg',(np.vstack([o[200:800],n[200:800]])*255).astype(np.uint8))
