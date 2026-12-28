"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Manchester United have been replaced, <short pause> by eleven traffic cones. <long pause> "
     "Nobody noticed, <short pause> until half time. <long pause> "
     "It was nil nil. <pause> Their best half of the season. <long pause> "
     "The cones held their shape. <pause> They never gave the ball away. <long pause> "
     "And one of them got man of the match. <long pause> "
     "By Monday, <short pause> one had been sold to Saudi Arabia. <long pause> Another one had a podcast. <long pause> "
     "But say what you like about the cones. <pause> At least there were eleven of them. <long pause> ",
     "How many have you got? <long pause> "
     "Because in a small business, <short pause> it's you in goal. <pause> You in defence. <pause> You in midfield. <pause> You up front. <long pause> "
     "And on the bench? <long pause> A cone. <long pause> "
     "Eleven hours a week, just on admin. <pause> Invoices. <pause> Chasing. <pause> Typing the same thing in, twice. <long pause> "
     "That's seven full matches. <pause> Every week. <long pause> And you've never won one. <long pause> "
     "So. <pause> Make a sub. <long pause> "
     "We build A.I. that comes off the bench, <short pause> and does the paperwork. <long pause> "
     "So you can go and score. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> By a cone. <long pause> "
     "Comment 'cone', <short pause> and tell us which job you'd swap first."]
STYLE = "A British sports presenter in their thirties reading a completely absurd football story with total professional seriousness and a very dry sense of humour. Natural modern British English, crisp and clear, brisk and lively, full voice, the faint sense that they are enjoying this but would never admit it. Never whispered, never spooky, never a cartoon voice, no shouting, never laughing. 'By eleven traffic cones' is said as if it were perfectly normal. 'Their best half of the season' is sincerely impressed. 'The cones held their shape' is serious tactical analysis. 'Another one had a podcast' is perfectly deadpan. 'At least there were eleven of them' is generous, almost kind. From 'How many have you got?' the presenter looks up from the script and talks straight to one person: warm, direct, a little pointed, same volume. 'You in goal, you in defence, you in midfield, you up front' speeds up slightly, like reading out a team sheet. 'A cone' is flat. 'Make a sub' is decisive. 'So you can go and score' lifts. 'Adapt. Or get left behind.' is firm and serious. 'By a cone' is deadpan again."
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
