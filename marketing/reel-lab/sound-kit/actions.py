"""python -I actions.py <film> <folder with a set in it> <out.wav> [song.wav]      films: start-anywhere, update-available, ai-that, ai-that-short
One action, one sound, every time, in every film, and every action gets one. The recordings are studio masters and nothing is done to them but turning them up or down.
  go      the camera travels, or something opens out or folds away
  land    it arrives: a window, a card put down, a booking, the logo
  appear  something pops up on top: a message, a notification, a dialog, a badge
  press   a click: a button, a card picked up, something lighting up or filling in, an old window closing, the full stop
  flip    rows changing one after another, each one quieter
  keys    words typed letter by letter inside a window. An iPhone keyboard, from keys.wav next to the set's folder
  ring    a phone ringing, until it's answered
Headlines, the mouse pointer and lights going out are silent, always. Nothing else is."""
import sys,glob,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt
from scipy.ndimage import maximum_filter1d
SR=48000
def load(f): x,r=sf.read(f,always_2d=True); x=x.mean(1); return resample_poly(x,160,147) if r==44100 else x
def ear(y):                                       # how loud its loudest 60 ms is, the way an ear and a phone hear it
    z=sosfilt(butter(1,300,'high',fs=SR,output='sos'),np.pad(y,(0,4800))); return np.sqrt(np.convolve(z**2,np.ones(2880)/2880).max())
LEVEL=dict(go=-5,land=0,appear=-1,press=-5,flip=-2,keys=-9,ring=-8)
START=[('go',.36,'the first word flies back'),('land',.52,'and lands'),('press',1.62,'the full stop'),
 ('go',2.93,'through the letter'),('land',3.02,'the customers'),('go',3.76,'in close'),('keys',(3.95,4.57),'a note'),('press',4.78,'a card is picked up'),('go',5.05,'along with it'),('land',5.45,'and put down'),('go',5.76,'back out'),('appear',5.92,'updated by your AI'),('press',6.0,'a card is picked up'),('land',6.2,'and put down'),
 ('go',6.88,'across'),('land',7.08,'messages'),('appear',7.26,'a message'),('keys',(7.5,8.28),'the answer'),('press',8.42,'send'),('appear',8.56,'a message'),('appear',8.84,'a message'),
 ('go',9.38,'across'),('land',9.58,'the week'),('land',10.02,'a booking'),('go',10.27,'round'),('land',10.52,'a booking'),('go',10.85,'round'),('land',11.02,'a booking'),
 ('go',11.9,'across'),('land',12.1,'follow-ups'),*[('flip',12.72+.125*i,'a row turns') for i in range(7)],('appear',13.6,'a reply'),('appear',14.05,'a reply'),
 ('go',14.45,'all the way back'),('land',14.7,'all four'),('press',15.53,'a window lights up, and the full stop'),('press',15.77,'a window lights up'),('press',16.02,'a window lights up'),('press',16.27,'a window lights up'),
 ('go',16.72,'into the square'),('land',16.98,'the square'),('go',17.12,'the leaves open'),('land',17.78,'the logo')]
UPDATE=[('appear',.32,'update available'),('press',2.0,'later'),('appear',2.52,'a dialog'),('press',3.5,'later'),('appear',4.02,'a dialog'),('press',4.5,'later'),('appear',4.77,'a dialog'),('press',5.0,'later'),('appear',5.27,'a dialog'),('press',5.5,'later'),('appear',5.645,'a dialog'),('press',5.75,'later'),('appear',5.895,'a dialog'),('press',6.0,'later'),
 *[('appear',t,'a notification') for t in (6.53,7.03,7.28,7.53)],('appear',8.03,'four versions behind'),('press',9.5,'adapt'),*[('press',t,'an old window closes') for t in (9.85,10.1,10.22,10.34,10.5,10.75)],
 ('go',12.03,'it opens out'),('land',12.17,'the new one'),('appear',13.02,'someone new'),('go',14.53,'across'),('land',14.9,'the person'),*[('press',t,'a detail fills in') for t in (15.03,15.53,16.03,16.53,17.03)],
 ('go',18.27,'down'),('keys',(18.75,20.35),'the answer'),('press',21.0,'send'),('appear',21.1,'a message'),('appear',21.54,'a message'),('land',21.87,'a booking'),
 ('go',22.8,'across'),('land',23.05,'the board'),('press',23.4,'a card is picked up'),('land',23.95,'and put down'),('appear',24.3,'a reminder'),
 ('go',25.48,'across'),('land',25.7,'the question'),('keys',(26.0,26.61),'asking'),('appear',27.05,'the answer'),('appear',27.62,'a name'),('appear',27.85,'a name'),('appear',28.1,'a button'),
 ('go',30.02,'all the way back'),('land',30.28,'the whole thing'),('go',31.12,'back out'),*[('land',t,'a window') for t in (32.1,33.1,34.1,34.85,35.6,36.35,37.1)],
 ('go',38.12,'all the way back'),('land',38.35,'all seven'),*[('press',t,'the windows light up') for t in (38.9,39.4,39.9)],('go',40.25,'into the square'),('land',40.36,'the square'),('appear',40.55,'up to date'),('press',43.35,'OK'),
 ('go',43.72,'round'),('land',44.0,'the square'),('go',44.12,'the leaves open'),('land',44.78,'the logo'),('appear',46.53,'a button')]
AITHAT=[*[('flip',(i+.4)/5.2,'a row lights up') for i in range(8)],('go',.52,'back out to the list'),('land',.92,'the list'),
 ('go',2.55,'across'),('land',2.85,'the crowd'),('press',3.46,'found'),('press',3.77,'found'),('press',4.08,'found'),('go',4.48,'in close'),('land',4.66,'the card'),('appear',5.03,'a good fit'),
 ('go',6.34,'across'),('land',6.47,'the message'),('keys',(6.5,6.97),'writing'),('press',7.05,'approved'),('appear',7.84,'a message'),
 ('go',8.78,'across'),('land',9.05,'the replies'),('press',9.75,'a card is picked up'),('land',10.05,'and put down'),('go',11.33,'across'),('land',11.6,'the week'),('go',12.28,'in close'),('land',12.62,'a booking'),
 ('go',13.87,'across'),('land',14.08,'the call'),('keys',(14.3,15.18),'what they say'),('appear',15.35,'a hint'),('press',16.48,'the hint lights up'),('keys',(16.88,17.45),'what they say'),
 ('go',18.82,'across'),('appear',18.97,'a message'),('appear',20.05,'a message'),('appear',21.3,'a message'),('go',22.6,'across'),('land',22.88,'the customers'),('press',23.46,'a card is picked up'),('go',23.63,'along with it'),('land',24.05,'and put down'),
 ('go',25.12,'across'),('land',25.38,'everyone'),('go',26.38,'in close'),('land',26.54,'the card'),('appear',26.92,'a message'),('keys',(26.98,27.34),'asking'),('appear',27.85,'a message'),
 ('go',29.43,'across'),('land',29.7,'the list'),*[('press',t,'a row lights up') for t in (30.02,30.64,31.27,31.93)],('go',33.55,'into the square'),('land',33.73,'the square'),('go',33.87,'the leaves open'),('land',34.53,'the logo')]
SHORT=[('ring',(0,1.89),'ringing'),('ring',(1.25,1.89),'ringing'),('go',.83,'back out to the phone'),('land',1.07,'the phone'),('press',1.89,'answered'),('keys',(2.19,2.88),'what they say'),('keys',(2.99,3.86),'what it says'),('keys',(4.14,4.42),'what they say'),
 ('go',5.15,'across'),('land',5.42,'the month'),('press',5.94,'a day lights up'),('go',6.12,'in close'),('land',6.5,'the card'),('land',6.92,'a booking'),
 ('go',7.6,'across'),('land',7.88,'the customers'),('press',8.62,'a card is picked up'),('go',8.78,'along with it'),('land',9.22,'and put down'),('go',10.08,'across'),('land',10.24,'the card'),
 *[('keys',(t,t+d),'filling in') for t,d in ((10.3,.27),(10.62,.24),(10.94,.22),(11.25,.3))],('appear',11.72,'updated'),('go',12.57,'across'),('appear',12.72,'a message'),('appear',13.17,'a message'),('appear',13.8,'a message'),('keys',(13.86,14.25),'typing'),('appear',14.5,'a message')]
FILMS={'start-anywhere':(START,19.5),'update-available':(UPDATE,50),'ai-that':(AITHAT,37),'ai-that-short':(SHORT,16)}
SMALL={'down':-4,'in close':-4,'along with it':-4,'back out':-4,'round':-5,'and put down':-3,'a booking':-2}
def build(which,events,length):
    f=lambda n: load(glob.glob(f'{which}/{n}.*')[0]); S={n:f(n) for n in ('go','land','appear','press','flip')+(('ring',) if any(e[0]=='ring' for e in events) else ())}; S={n:y/ear(y) for n,y in S.items()}
    k=load(which.rstrip('/')+'/../keys.wav'); k=k[:SR*8]; v=np.abs(k); e=maximum_filter1d(v,480); n=[int(i) for i in np.where((v==e)&(e>.25*v.max()))[0] if 480<i<len(k)-6000]; n=[p for p,q in zip(n,[-9999]+n) if p-q>5000]; K=[k[p-240:p+4300].copy() for p in n]
    for y in K: y[:96]*=np.linspace(0,1,96); y[-960:]*=np.linspace(1,0,960)
    K=[y/ear(y) for y in K]; o=np.zeros(int((length+4)*SR)); R=np.random.default_rng(2); fl=0; last=-9
    def put(y,t,g): a=int(t*SR); o[a:a+len(y)]+=y*10**(g/20)
    for kind,t,what in events:
        if kind=='keys':
            u=t[0]; j=0
            while u<t[1]-.02: put(K[j%len(K)],u-.005,LEVEL['keys']+R.uniform(-1.5,1)); j+=1; u+=.075*R.uniform(.8,1.25)
            continue
        if kind=='ring':                          # the whole ring, or as much of it as there is before they answer
            y=S['ring'][:int((t[1]-t[0])*SR)].copy(); y[-960:]*=np.linspace(1,0,960); put(y,t[0],LEVEL['ring']); continue
        y=S[kind]; q=int(np.abs(y).argmax()) if kind=='go' else int(np.argmax(np.abs(y)>.2*np.abs(y).max())); g=LEVEL[kind]+SMALL.get(what,0)
        if kind=='flip': fl=fl+1 if t-last<1 else 0; last=t; g-=2.4*fl
        put(y,max(0,t-q/SR),g)
    return o[:int(length*SR)],S
if __name__=='__main__':
    film,kit,out=sys.argv[1:4]; o,S=build(kit,*FILMS[film]); o*=.116; k=.9; o=np.where(np.abs(o)>.6,np.sign(o)*(.6+(k-.6)*np.tanh((np.abs(o)-.6)/(k-.6))),o); sf.write(out,np.c_[o,o],SR,subtype='PCM_24'); 
    if len(sys.argv)>4:
        m,_=sf.read(sys.argv[4]); a=int(13.04*SR); y=m[a:a+len(o)]; y=np.c_[y,y] if y.ndim==1 else y; z=np.zeros((len(o),2)); z[:len(y)]=y; z*=.13/np.sqrt((z**2).mean()); z[:240]*=np.linspace(0,1,240)[:,None]; z[-52800:]*=np.linspace(1,0,52800)[:,None]**1.5; b=z+.85*o[:,None]; b=np.where(np.abs(b)>.6,np.sign(b)*(.6+.35*np.tanh((np.abs(b)-.6)/.35)),b); sf.write(out.replace('.wav','-song.wav'),b,SR,subtype='PCM_24')
    print(film,len(FILMS[film][0]),'sounds')
