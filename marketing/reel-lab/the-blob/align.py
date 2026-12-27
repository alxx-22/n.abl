import sys,json,subprocess,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel('base.en',compute_type='int8',cpu_threads=4)
for p in sys.argv[1:]:
  a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
  s,_=m.transcribe(a,word_timestamps=True,language='en',beam_size=3); W=[(w.word.strip(),round(w.start,2),round(w.end,2)) for x in s for w in x.words]
  json.dump(W,open(p.replace('.wav','.json'),'w')); print(p.split('/')[-1],' '.join(f'{w}@{b}-{e}' for w,b,e in W))
