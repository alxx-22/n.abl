"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Click all the traffic lights. <short pause> Easy. <long pause> Does the pole count? <pause> Nobody knows. <long pause> "
     "Now the buses. <short pause> Now the bikes. <short pause> Now the fire hydrants. <pause> You have never seen a fire hydrant in your life. <long pause> "
     "You've been doing this since school, to prove you're not a robot. <long pause> "
     "But it was never just a test. <pause> It was a lesson. <pause> And you were the teacher. <long pause> "
     "You read it old books, one wobbly word at a time. <pause> You read it the numbers on people's front doors. <pause> "
     "You showed it every bus. <short pause> Every bike. <short pause> Every crossing. <pause> Millions of times a day. <long pause> "
     "You did its homework. <pause> For free. <long pause> ",
     "Then somebody gave the computer the test. <long pause> It got a hundred per cent. <long pause> You still don't know about the pole. <long pause> "
     "One more. <long pause> Click the human. <long pause> "
     "Not the driver. <pause> Not the cleaner. <pause> Not the striker. <long pause> There you are. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> A.I. keeps changing. <pause> So can YOU."]
STYLE = "Narrator of a sharp, modern science documentary made for people in their twenties. Natural conversational British English, dry and quick-witted, as if letting a friend in on something they should have noticed years ago. Clear full voice, lively medium-fast pace. Never whispered, never spooky, never breathy. 'Nobody knows' is deadpan. From 'One more' the same voice stops joking: level, matter-of-fact, full volume, each short line on its own. 'There you are' is calm, a small recognition. The very last words are a dare, hit hard on 'you', never soothing."
b = {"contents": [{"parts": [{"text": t, "speechMetadata": {"speaker": "Narrator", "style": STYLE}} for t in T]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": "en-gb-advisor-8"}}}}
for i in sys.argv[2:]:
    r = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent', data=json.dumps(b).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': K})
    try:
        d = json.load(urllib.request.urlopen(r, timeout=100)); raw = b''.join(base64.b64decode(p['inlineData']['data']) for p in d['candidates'][0]['content']['parts'] if 'inlineData' in p); f = O + i + '.wav'
        if raw[:4] == b'RIFF': open(f, 'wb').write(raw)
        else: w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(raw); w.close()
        print(i, len(raw))
    except urllib.error.HTTPError as e: print(i, e.code, e.read()[:300])
    except Exception as e: print(i, e)
