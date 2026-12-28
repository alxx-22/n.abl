"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Last night, <short pause> Manchester United played Manchester United. <long pause> And lost. <long pause> "
     "When United scored, <short pause> the fans posted: <short pause> we are so back. <long pause> When United conceded, <short pause> the fans posted: <short pause> it's so over. <long pause> It was the same goal. <long pause> "
     "The left back got injured, <short pause> in the coin toss. <long pause> "
     "The winger spun round three times, <short pause> and passed it to nobody. <long pause> "
     "And the captain had a blazing row, <short pause> with the captain. <long pause> "
     "At half time, <short pause> they sacked both managers. <long pause> Then gave them each other's jobs. <long pause> "
     "By full time, <short pause> they'd had eleven. <long pause> Which is a whole team. <pause> They'd have won. <long pause> "
     "And the ninety million pound striker <short pause> finally scored. <long pause> In Saudi Arabia. <long pause> "
     "But that's the problem with playing yourself. <pause> You can't win. <long pause> ",
     "And you do it every night. <long pause> "
     "You win the job. <pause> Then you lose the evening, <short pause> doing the paperwork. <long pause> "
     "Eleven hours a week. <pause> You, <short pause> against you. <long pause> "
     "So we build A.I. <short pause> that plays on your side. <long pause> "
     "It stays late. <pause> You go home. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> By yourself. <long pause> "
     "Comment 'pass', <short pause> and tell us what you'd pass on first."]
STYLE = "A British sports presenter in their thirties reading a completely absurd football story with total professional seriousness and a very dry sense of humour. Natural modern British English, crisp and clear, brisk and lively, full voice, the faint sense that they are enjoying this but would never admit it. Never whispered, never spooky, never a cartoon voice, no shouting, never laughing. 'Manchester United played Manchester United' is said as if it were perfectly normal. 'And lost' is flat, after a beat. 'We are so back' is read off a phone with polite, formal enthusiasm, and 'it's so over' with polite, formal despair. 'It was the same goal' is deadpan. 'In the coin toss' and 'with the captain' are quick, flat punchlines. 'They'd have won' is a dry aside. 'In Saudi Arabia' is deadpan. 'You can't win' is matter of fact. From 'And you do it every night' the presenter looks up from the script and talks straight to one person: warm, direct, a little pointed, same volume, same speed. 'You, against you' is quiet but full voiced. 'It stays late. You go home.' lifts, light and easy. 'Adapt. Or get left behind.' is firm and serious. 'By yourself' lands last, plain and pointed."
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
