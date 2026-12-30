# General flash check (WCAG 2.3.1): pairs of opposing changes of >=10% relative luminance over >=25% of the frame, max 3 a second
import cv2,numpy as np,glob,sys
FPS=int(sys.argv[2]) if len(sys.argv)>2 else 30
F=sorted(glob.glob(sys.argv[1]+'/*.jpg')); L=[]
for f in F:
  a=cv2.resize(cv2.imread(f,cv2.IMREAD_REDUCED_COLOR_8),(27,48),interpolation=cv2.INTER_AREA)[...,::-1]/255.
  a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); L.append(a@np.array([.2126,.7152,.0722]))
L=np.array(L); n,h,w=L.shape; ext=L[0].copy(); d=np.zeros((h,w)); tr=np.zeros((n,h,w),np.int8)
for i in range(1,n):
  x=L[i]; up=(x-ext>=.1)&(np.minimum(x,ext)<.8); dn=(ext-x>=.1)&(np.minimum(x,ext)<.8)
  nu=up&(d<=0); nd=dn&(d>=0); tr[i][nu]=1; tr[i][nd]=-1; d[nu]=1; d[nd]=-1
  ext=np.where(up|dn,x,np.where(d>0,np.maximum(ext,x),np.where(d<0,np.minimum(ext,x),ext)))
c=np.cumsum(tr!=0,0); best=[]
for i in range(n):
  k=c[i]-(c[i-FPS] if i>=FPS else 0); best.append(np.percentile(k,75)//2)      # flashes seen by at least a quarter of the frame
best=np.array(best); print('frames',n,'worst flashes in any second over 25% of the frame:',int(best.max()),'around',round(int(best.argmax())/FPS,1),'s; limit 3')
print('every second over the limit:',sorted({round(i/FPS) for i in range(n) if best[i]>3}))
