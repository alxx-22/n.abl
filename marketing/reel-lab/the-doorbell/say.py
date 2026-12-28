"""Asks for voice takes: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small.
Lines cut from the film since take 1 are still in here, so take them out first."""
import json,os,urllib.request,urllib.error,base64,sys,wave,concurrent.futures as cf
K=os.environ['GEMINI_API_KEY']; O=sys.argv[1].rstrip('/')+'/'
T=["One night in twenty twenty-two, something rang your doorbell. <long pause> It was small. It was green. And it had packed a suitcase. <short pause> It said it could help. <long pause> "
 "So you had a look. <short pause> It had seven fingers. <long pause> And you said: maybe tomorrow. <long pause> "
 "Tomorrow, it came back. <short pause> It had fixed its fingers. <long pause> Maybe tomorrow. <long pause> "
 "The next day, it could paint. <short pause> The day after that, it could sing. <short pause> Then it did your tax return, on the doorstep. <long pause> Maybe tomorrow. <long pause> "
 "It came back in the rain. It came back in the snow. It came back on Christmas Day. <short pause> And every time you looked, it was a little bit bigger. <long pause> "
 "Then, one morning, it didn't ring. <long pause> "
 "So you opened the door. <long pause> It was next door. <long pause> "
 "Next door had said, come in. <short pause> So had the house after that. And the house after that. And the house after that. <long pause> ",
 "It wasn't angry. <short pause> It just stopped asking. <long pause> "
 "Maybe tomorrow. <long pause> It wrote. <short pause> It drew. <short pause> It spoke. <short pause> It worked. <long pause> "
 "You said tomorrow. <short pause> This IS tomorrow. <long pause> "
 "Open the door. <short pause> Or get left behind. <long pause> A.I. keeps changing. <pause> So can YOU."]
STYLE="Warm, upbeat narrator of a bright animated science documentary. Natural conversational British English, a smile in the voice, curious and lightly amused, clear full voice, lively medium-fast pace. Never whispered, never spooky, never breathy. Each 'maybe tomorrow' is said by the person at home: casual, a bit distracted, already looking at their phone. From 'It wasn't angry' the same voice stops smiling: blunt, matter-of-fact, full volume. The very last words are a dare, hit hard on 'you', short and clipped, no warmth and no reassurance."
def go(i):
  b={"contents":[{"parts":[{"text":t,"speechMetadata":{"speaker":"Narrator","style":STYLE}} for t in T]}],"generationConfig":{"responseModalities":["AUDIO"],"speechConfig":{"voiceConfig":{"voice":'en-gb-advisor-8'}}}}
  r=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent',data=json.dumps(b).encode(),headers={'Content-Type':'application/json','x-goog-api-key':K})
  try:
    d=json.load(urllib.request.urlopen(r,timeout=100)); raw=b''.join(base64.b64decode(p['inlineData']['data']) for p in d['candidates'][0]['content']['parts'] if 'inlineData' in p); f=O+i+'.wav'
    if raw[:4]==b'RIFF': open(f,'wb').write(raw)
    else: w=wave.open(f,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(raw); w.close()
    return i,len(raw)
  except urllib.error.HTTPError as e: return i,e.code,e.read()[:300]
  except Exception as e: return i,str(e)
with cf.ThreadPoolExecutor(1) as ex:
  for r in ex.map(go,sys.argv[2:]): print(r)
