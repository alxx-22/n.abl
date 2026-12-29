"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Manchester United <short pause> have run out of teams to lose to. <long pause> So they played themselves. <long pause> And lost. <long pause> "
     "Every time Diogo Dalot got the ball, <short pause> the whole stadium shouted: <short pause> shoot! <long pause> So he did. <long pause> "
     "Bruno Fernandes complained to the referee. <long pause> About Bruno Fernandes. <long pause> "
     "Benjamin Šeško, <short pause> the seventy four million pound striker, <short pause> finally got in the box. <long pause> Unexpected item in the penalty area. <long pause> "
     "At half time, they made three changes. <long pause> All managers. <long pause> Same system. <long pause> "
     "In the last minute, Harry Maguire went up front. <long pause> For both teams. <long pause> "
     "And then, <pause> Dalot's shot came back down. <long pause> Own goal. <long pause> "
     "That's the problem with playing yourself. <pause> Even when you score, <short pause> you lose. <long pause> ",
     "And you do it every day. <long pause> "
     "Battling yourself. <pause> Battling your own team. <long pause> "
     "It's not the players. <pause> It's the system. <long pause> "
     "So we build A.I. <short pause> that plays on your side. <long pause> "
     "Start with one signing. <pause> Then build the team around it. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> "
     "Comment 'system', <short pause> and tell us what you'd fix first."]
STYLE = "A British sports presenter in their thirties reading a completely absurd football story with total professional seriousness and a very dry sense of humour. Natural modern British English, crisp and clear, brisk and lively, full voice, the faint sense that they are enjoying this but would never admit it. Great comic timing: a straight setup, a tiny beat, a flat punchline. Never whispered, never spooky, never a cartoon voice, no shouting, never laughing. Names are said the way a British football commentator says them: Diogo Dalot is dee-OH-goo dah-LOH, the final t is silent; Bruno Fernandes is BROO-noh fer-NAN-dez; Benjamin Šeško is BEN-jamin SHESH-koh; Harry Maguire is mug-WIRE. 'Run out of teams to lose to' is a calm statement of fact. 'So they played themselves' is perfectly reasonable. 'And lost' is flat. 'Shoot!' is read politely, as a quotation. 'So he did' is ominous and dry. 'About Bruno Fernandes' is a helpful clarification. 'Finally got in the box' is proud. 'Unexpected item in the penalty area' is said exactly like the pleasant, even, automatic voice of a supermarket self checkout, still the same presenter. 'All managers' and 'Same system' are flat. 'For both teams' is flat. 'And then, Dalot's shot came back down' is quiet awe, 'Own goal' is instant and flat. 'You lose' is matter of fact. From 'And you do it every day' the presenter looks up from the script and talks straight to one person: warm, direct, a little pointed, same volume, same speed. 'It's not the players. It's the system.' is certain. 'Start with one signing. Then build the team around it.' lifts, light and easy. 'Adapt. Or get left behind.' is firm and serious, and every letter of 'Adapt' is clear."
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
