"""ON TRIAL. python -I actions.py <folder with a set in it> <out.wav> [song.wav]
One action, one sound, every time, and every action gets one. The recordings are studio masters and nothing is done to them but turning them up or down.
  go      the camera travels               land    anything is set down: a window, a card, a booking, the logo
  appear  a message or a note pops up      press   a button, a card picked up, a window lighting up, the full stop
  flip    a row turns over, each one quieter     keys    an iPhone keyboard, from keys.wav next to the set's folder
Words arriving are silent, always. Nothing else is."""
import sys,glob,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt
from scipy.ndimage import maximum_filter1d
SR=48000
def load(f): x,r=sf.read(f,always_2d=True); x=x.mean(1); return resample_poly(x,160,147) if r==44100 else x
def ear(y):                                       # how loud its loudest 60 ms is, the way an ear and a phone hear it
    z=sosfilt(butter(1,300,'high',fs=SR,output='sos'),np.pad(y,(0,4800))); return np.sqrt(np.convolve(z**2,np.ones(2880)/2880).max())
LEVEL=dict(go=-5,land=0,appear=-1,press=-5,flip=-2,keys=-9)
START=[('go',.36,'the first word flies back'),('land',.52,'and lands'),('press',1.62,'the full stop'),
 ('go',2.93,'through the letter'),('land',3.02,'the customers'),('go',3.76,'in close'),('keys',(3.95,4.57),'a note'),('press',4.78,'a card is picked up'),('go',5.05,'along with it'),('land',5.45,'and put down'),('go',5.76,'back out'),('appear',5.92,'updated by your AI'),('press',6.0,'a card is picked up'),('land',6.2,'and put down'),
 ('go',6.88,'across'),('land',7.08,'messages'),('appear',7.26,'a message'),('keys',(7.5,8.28),'the answer'),('press',8.42,'send'),('appear',8.56,'a message'),('appear',8.84,'a message'),
 ('go',9.38,'across'),('land',9.58,'the week'),('land',10.02,'a booking'),('go',10.27,'round'),('land',10.52,'a booking'),('go',10.85,'round'),('land',11.02,'a booking'),
 ('go',11.9,'across'),('land',12.1,'follow-ups'),*[('flip',12.72+.125*i,'a row turns') for i in range(7)],('appear',13.6,'a reply'),('appear',14.05,'a reply'),
 ('go',14.45,'all the way back'),('land',14.7,'all four'),('press',15.53,'a window lights up, and the full stop'),('press',15.77,'a window lights up'),('press',16.02,'a window lights up'),('press',16.27,'a window lights up'),
 ('go',16.72,'into the square'),('land',16.98,'the square'),('go',17.12,'the leaves open'),('land',17.78,'the logo')]
SMALL={'in close':-4,'along with it':-4,'back out':-4,'round':-5,'and put down':-3,'a booking':-2}
def build(which,events,length):
    f=lambda n: load(glob.glob(f'{which}/{n}.*')[0]); S={n:f(n) for n in ('go','land','appear','press','flip')}; S={n:y/ear(y) for n,y in S.items()}
    k=load(which.rstrip('/')+'/../keys.wav'); k=k[:SR*8]; v=np.abs(k); e=maximum_filter1d(v,480); n=[int(i) for i in np.where((v==e)&(e>.25*v.max()))[0] if 480<i<len(k)-6000]; n=[p for p,q in zip(n,[-9999]+n) if p-q>5000]; K=[k[p-240:p+4300].copy() for p in n]
    for y in K: y[:96]*=np.linspace(0,1,96); y[-960:]*=np.linspace(1,0,960)
    K=[y/ear(y) for y in K]; o=np.zeros(int((length+4)*SR)); R=np.random.default_rng(2); fl=0
    def put(y,t,g): a=int(t*SR); o[a:a+len(y)]+=y*10**(g/20)
    for kind,t,what in events:
        if kind=='keys':
            u=t[0]; j=0
            while u<t[1]-.02: put(K[j%len(K)],u-.005,LEVEL['keys']+R.uniform(-1.5,1)); j+=1; u+=.075*R.uniform(.8,1.25)
            continue
        y=S[kind]; q=int(np.abs(y).argmax()) if kind=='go' else int(np.argmax(np.abs(y)>.2*np.abs(y).max())); g=LEVEL[kind]+SMALL.get(what,0)
        if kind=='flip': g-=2.4*fl; fl+=1
        put(y,max(0,t-q/SR),g)
    return o[:int(length*SR)],S
if __name__=='__main__':
    o,S=build(sys.argv[1],START,19.5); o*=.116; k=.9; o=np.where(np.abs(o)>.6,np.sign(o)*(.6+(k-.6)*np.tanh((np.abs(o)-.6)/(k-.6))),o); sf.write(sys.argv[2],np.c_[o,o],SR,subtype='PCM_24'); 
    if len(sys.argv)>3:
        m,_=sf.read(sys.argv[3]); a=int(13.04*SR); y=m[a:a+len(o)]; y=np.c_[y,y] if y.ndim==1 else y; z=np.zeros((len(o),2)); z[:len(y)]=y; z*=.13/np.sqrt((z**2).mean()); z[:240]*=np.linspace(0,1,240)[:,None]; z[-52800:]*=np.linspace(1,0,52800)[:,None]**1.5; b=z+.85*o[:,None]; b=np.where(np.abs(b)>.6,np.sign(b)*(.6+.35*np.tanh((np.abs(b)-.6)/.35)),b); sf.write(sys.argv[2].replace('.wav','-song.wav'),b,SR,subtype='PCM_24')
    print(sys.argv[1],{n:float(round(20*np.log10(np.abs(y).max()*10**(LEVEL[n]/20)),1)) for n,y in S.items()})
