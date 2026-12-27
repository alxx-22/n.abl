"""The thing in the dish: a branching network, grown along shortest paths from the middle.
Bakes three maps the shader reads: distance to the nearest vein over its width, when that vein
arrives, and how thick it ends up."""
import numpy as np, time, sys
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import cv2
t0=time.time()
rng=np.random.default_rng(11)
W,H=1080,1920                       # map covers the frame; the dish is a circle in the middle
K=1.0; w,h=int(W*K),int(H*K)
cx,cy=w/2,h*0.47; Rd=0.44*w
# points: denser inside the dish
def jitter(n,x0,x1,y0,y1): return np.c_[rng.uniform(x0,x1,n),rng.uniform(y0,y1,n)]
P=[np.array([[cx,cy]]),jitter(26000,-60,w+60,-60,h+60)]
a=rng.uniform(0,2*np.pi,16000); r=Rd*np.sqrt(rng.uniform(0,1,16000)); P.append(np.c_[cx+r*np.cos(a),cy+r*np.sin(a)])
P=np.vstack(P)
tri=Delaunay(P).simplices
E=np.unique(np.sort(np.vstack([tri[:,[0,1]],tri[:,[1,2]],tri[:,[0,2]]]),1),axis=0)
L=np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1)
cost=L*np.exp(rng.normal(0,0.55,len(E)))          # rough ground: some ways are much easier
mid=(P[E[:,0]]+P[E[:,1]])/2; rad=np.hypot(mid[:,0]-cx,mid[:,1]-cy)
wall=(np.abs(rad-Rd)<16)                           # the glass is hard to climb
cost=cost*np.where(wall,3.2,1.0)
G=coo_matrix((cost,(E[:,0],E[:,1])),shape=(len(P),)*2).tocsr()
D,pred=dijkstra(G,directed=False,indices=0,return_predecessors=True)
order=np.argsort(-D); flow=np.ones(len(P))
for i in order:
    if pred[i]>=0: flow[pred[i]]+=flow[i]
print('paths',round(time.time()-t0,1),'max',D.max())
S=2; hh,ww=h*S,w*S
best=np.full((hh,ww),1e3,np.float32); arr=np.full((hh,ww),1e9,np.float32); wid=np.zeros((hh,ww),np.float32)
idx=[i for i in np.argsort(flow) if pred[i]>=0 and flow[i]>=2]
for i in idx:
    j=pred[i]; f=flow[i]; wd=(0.55+0.62*f**0.36)*S; wd=min(wd,15*S)
    A=P[i]*S; B=P[j]*S; R=wd*3.2+3
    x0,x1=int(max(0,min(A[0],B[0])-R)),int(min(ww,max(A[0],B[0])+R+1)); y0,y1=int(max(0,min(A[1],B[1])-R)),int(min(hh,max(A[1],B[1])+R+1))
    if x0>=x1 or y0>=y1: continue
    yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32)
    d=B-A; q=np.clip(((xx-A[0])*d[0]+(yy-A[1])*d[1])/(d@d+1e-6),0,1)
    ds=np.hypot(xx-(A[0]+q*d[0]),yy-(A[1]+q*d[1]))/wd
    s=best[y0:y1,x0:x1]; m=ds<s
    s[m]=ds[m]; arr[y0:y1,x0:x1][m]=(D[i]+q*(D[j]-D[i]))[m].astype(np.float32); wid[y0:y1,x0:x1][m]=wd/S
print('drawn',len(idx),round(time.time()-t0,1))
f=lambda a:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA)
inside=np.hypot(P[:,0]-cx,P[:,1]-cy)<Rd-10
print('reaches the glass at',np.percentile(D[inside],[50,90,99]),'frame corners',np.percentile(D,99))
b=np.clip(best/3.2,0,1); arr=np.where(arr>1e8,D.max(),arr)
sc=np.percentile(D,99.8)
out=np.dstack([np.clip(wid/15,0,1)*255, 0*wid, b*255])   # placeholder order B,G,R
a16=np.clip(arr/sc,0,1)*65535
# R = distance, G/B = arrival high and low byte, in a second image the width
d8=np.clip(b*255,0,255).astype(np.uint8)
d=np.dstack([(a16.astype(np.uint16)&255).astype(np.uint8),(a16.astype(np.uint16)>>8).astype(np.uint8),d8])
o=sys.argv[1]; cv2.imwrite(o+'/grow.png',d); cv2.imwrite(o+'/width.png',cv2.resize(np.clip(wid/15*255,0,255).astype(np.uint8),(ww,hh)))
np.save(o+'/scale.npy',np.array([sc,np.percentile(D[inside],50),np.percentile(D[inside],97)]))
prev=np.where((best<1)&(arr<np.percentile(D[inside],97)),255*(1-best**2*.6),0).astype(np.uint8); cv2.imwrite(o+'/prev.png',cv2.resize(prev,(w//2,h//2),interpolation=cv2.INTER_AREA))
print('done',round(time.time()-t0,1))
