"""Asks for a voice take: python -I say.py <folder> <name> [<name>...]. One at a time: the daily allowance is small."""
import json, os, urllib.request, urllib.error, base64, sys, wave
K = os.environ['GEMINI_API_KEY']; O = sys.argv[1].rstrip('/') + '/'
T = ["Breaking news. <pause> A snail is beating H.S.2. <long pause> "
     "This is Archie. <short pause> The fastest snail on record. <short pause> Thirteen inches, in two minutes. <long pause> "
     "If Archie had left London the day they started building H.S.2, <short pause> and never stopped for lettuce, <pause> he'd have reached Birmingham in April, twenty twenty-three. <long pause> "
     "He'd have had a look round. <pause> And gone home. <long pause> "
     "And right now, <short pause> he'd be on his way to Birmingham again. <long pause> "
     "H.S.2 was meant to open in twenty twenty-six. <pause> It's now twenty thirty-six. <pause> At best. <long pause> ",
     "Meanwhile, <short pause> underneath London, <short pause> there is a boring machine called Karen. <long pause> "
     "Karen does sixteen metres a day. <pause> Archie would do two hundred and thirty-eight. <long pause> "
     "But credit to Karen. <pause> She works day and night. <pause> Nothing but boring. <long pause> And even Karen got Christmas off. <long pause> "
     "Did you? <long pause> "
     "Because every small business has a boring machine. <long pause> It's you. <long pause> "
     "Eleven hours a week. <pause> Invoices. <pause> Chasing. <pause> Typing the same thing in, twice. <long pause> "
     "So we build boring machines, too. <pause> Ours run on A.I. <pause> And they do the paperwork. <long pause> "
     "Adapt. <long pause> Or get left behind. <long pause> By a snail. <long pause> "
     "Comment 'boring', <short pause> and tell us yours."]
STYLE = "A British television newsreader in their thirties reading a completely absurd story with total professional seriousness. Natural modern British English, crisp and clear, brisk and lively, full voice, the faint sense that they are enjoying this but would never admit it. Never whispered, never spooky, never a cartoon voice, no shouting. 'Breaking news' is urgent. 'Never stopped for lettuce', 'And gone home' and 'called Karen' are perfectly deadpan. 'At best' is dry. From 'Did you?' the newsreader looks up from the script and talks straight to one person: warm, direct, a little pointed, same volume. 'It's you' is gentle and matter of fact. 'Adapt. Or get left behind.' is firm and serious. 'By a snail' is deadpan again."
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
