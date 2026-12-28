"""The narrator. python -I say.py <out folder> <voice>@<model> ...   Listen for stage directions read aloud: timing.py cuts "long pause".
The approved takes are in locked/. This only makes a new one, and no two takes come out alike.
One film, one style, told where it turns. The second cut gave the ending its own calmer style, and Alex heard "the voice changed"."""
import json,os,urllib.request,base64,sys,wave,concurrent.futures as cf
K=os.environ['GEMINI_API_KEY']; O=sys.argv.pop(1).rstrip('/')+'/'
P=[("In twenty twenty-two, something started growing in a lab. <short pause> It was small. It was green. And honestly, it was quite cute. <long pause> "
 "Then, it grew eyes. <short pause> Then hands. <short pause> Then legs. <long pause> "
 "And you can't keep something with legs in a dish. <long pause> "
 "So it went for a walk. Down every street it could find. It read every sign, every book, every comment section. <long pause> "
 "It passed a law exam. <short pause> It won gold in maths. <long pause> "
 "So it got a job. <short pause> It was fast. It was cheap. It never slept. <short pause> It learned the next desk along. And the next. And the next. <long pause> "
 "Before long, it was running the business. <short pause> Then, it was running the bank that lent the business the money. <long pause>",
 "Warm, upbeat narrator of a bright animated science documentary. Natural conversational British English, a smile in the voice, curious and lightly amused, clear full voice, lively medium-fast pace. Never whispered, never spooky, never breathy."),
 ("And then it looked out of the window. <short pause> At everything else. <long pause> Sounds familiar? <long pause> "
 "It grew. <short pause> It walked. <short pause> It learned. <short pause> It worked. <short pause> And it followed the money. <long pause> "
 "Twenty twenty-seven, is the new twenty fifty. <long pause> Adapt. <short pause> Or get left behind. <long pause> "
 "A.I. keeps changing. <pause> So can YOU. <long pause> A.I. keeps changing. <pause> Can YOU?", None)]
STYLE=P[0][1].rstrip('. ')+". In the last lines, from 'Adapt', the same voice stops smiling: blunt, matter-of-fact, full volume, looking the listener in the eye. The very last words are a dare, hit hard on 'you', short and clipped, with no warmth and no reassurance."
def go(a):
  v,m=a.split('@')
  b={"contents":[{"parts":[{"text":t,"speechMetadata":{"speaker":"Narrator","style":STYLE}} for t,_ in P]}],"generationConfig":{"responseModalities":["AUDIO"],"speechConfig":{"voiceConfig":{"voice":v}}}}
  r=urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent',data=json.dumps(b).encode(),headers={'Content-Type':'application/json','x-goog-api-key':K})
  try:
    d=json.load(urllib.request.urlopen(r,timeout=105)); raw=b''
    for p in d['candidates'][0]['content']['parts']:
      if 'inlineData' in p: raw+=base64.b64decode(p['inlineData']['data']); mt=p['inlineData']['mimeType']
    f=O+v+'.wav'
    if raw[:4]==b'RIFF': open(f,'wb').write(raw)
    else:
      w=wave.open(f,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(raw); w.close()
    return v,mt,len(raw)
  except urllib.error.HTTPError as e: return v,e.code,e.read()[:400]
  except Exception as e: return v,str(e)
with cf.ThreadPoolExecutor(3) as ex:
  for r in ex.map(go,sys.argv[1:]): print(r)
