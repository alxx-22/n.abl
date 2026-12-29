"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Manchester United have finally found a team they can beat. <long pause> Manchester United. <long pause> They lost. <long pause> "
     "The winger did a spin. <long pause> He's still spinning. <long pause> "
     "Every time the right back got the ball, <short pause> the whole stadium shouted: <short pause> shoot! <long pause> So he did. <long pause> "
     "The ninety million pound striker <short pause> missed an open goal. <long pause> From inside it. <long pause> "
     "At half time, they sacked the manager, <short pause> and brought in the caretaker. <long pause> The actual caretaker. <long pause> He was brilliant. <long pause> So they gave him the job. <long pause> Now he's terrible. <long pause> "
     "They sold the striker to Saudi Arabia. <long pause> He scored before he'd unpacked. <long pause> "
     "That left them bottom of the league at Christmas. <long pause> So the fans turned the table upside down. <long pause> Now they're top. <long pause> The parade's on Tuesday. <long pause> "
     "But that's the problem with playing yourself. <pause> You can't win. <long pause> ",
     "And you do it every night. <long pause> "
     "You win the job. <pause> Then you lose the evening, <short pause> doing the paperwork. <long pause> "
     "Eleven hours a week. <pause> You, <short pause> against you. <long pause> "
     "So we build A.I. <short pause> that plays on your side. <long pause> "
     "It stays late. <pause> You go home. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> By yourself. <long pause> "
     "Comment 'pass', <short pause> and tell us what you'd pass on first."]
STYLE = "A British sports presenter in their thirties reading a completely absurd football story with total professional seriousness and a very dry sense of humour. Natural modern British English, crisp and clear, brisk and lively, full voice, the faint sense that they are enjoying this but would never admit it. Great comic timing: a straight setup, a tiny beat, a flat punchline. Never whispered, never spooky, never a cartoon voice, no shouting, never laughing. 'A team they can beat' is genuinely proud. The second 'Manchester United' is said as if it were perfectly normal. 'They lost' is flat. 'He's still spinning' is mild concern. 'Shoot!' is read politely, as a quotation. 'So he did' is ominous and dry. 'From inside it' is quick and flat. 'The actual caretaker' is a helpful clarification. 'He was brilliant' is truly impressed, 'Now he's terrible' is instant and flat. 'Now they're top' is delighted. 'The parade's on Tuesday' is a dry aside. 'You can't win' is matter of fact. From 'And you do it every night' the presenter looks up from the script and talks straight to one person: warm, direct, a little pointed, same volume, same speed. 'You, against you' is quiet but full voiced. 'It stays late. You go home.' lifts, light and easy. 'Adapt. Or get left behind.' is firm and serious. 'By yourself' lands last, plain and pointed."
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
