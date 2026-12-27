#!/usr/bin/env python3
"""Watch a reel the way a person on a phone does, and write down what they get.

    python3 marketing/reel-lab/watch.py film.mp4 --out build/film [--words]

A model is shown stills. A person sees movement, hears the hit land and has
about two seconds to read a line at arm's length. This measures those things
from the file and draws them on one timeline, so they can be looked at:

  hook.jpg      the first three seconds, six frames a second
  timeline.jpg  frames, movement, sound, text on screen and speech on one clock
  report.md     the hook, the pace, the sync, and each line of text: how big it
                is on a phone, how long it stays, and whether that is enough
  report.json   the same, for comparing one reel with another

Everything runs on this machine. Needs ffmpeg, numpy and Pillow; reads text
with rapidocr-onnxruntime and speech with faster-whisper when they are there.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FPS = 30                 # movement is measured at this rate
PHONE = 390              # points across a common phone
# What Instagram draws over a 1080 x 1920 reel, as margins (scripts/reel/README.md)
SAFE = dict(top=250 / 1920, bottom=480 / 1920, left=60 / 1080, right=120 / 1080)
WPS = 3.0                # words a second a viewer can read while also watching
SETTLE = 0.4             # seconds to find a line before reading it
MESSAGE = 16             # points: text this big is meant to be read, smaller is part of the picture


def sh(*a, **k):
    return subprocess.run([str(x) for x in a], check=True, capture_output=True, **k).stdout


def probe(f):
    d = json.loads(sh("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", f))
    v = next(s for s in d["streams"] if s["codec_type"] == "video")
    n, m = map(int, v["avg_frame_rate"].split("/"))
    return dict(w=int(v["width"]), h=int(v["height"]), fps=round(n / max(m, 1), 2),
                dur=float(d["format"]["duration"]), audio=any(s["codec_type"] == "audio" for s in d["streams"]))


def frames(f, fps, w, h, pix="gray", start=0, dur=None):
    a = ["ffmpeg", "-v", "error", "-ss", start] + (["-t", dur] if dur else []) + \
        ["-i", f, "-vf", f"fps={fps},scale={w}:{h}", "-pix_fmt", pix, "-f", "rawvideo", "-"]
    c = 3 if pix == "rgb24" else 1
    b = np.frombuffer(sh(*a), np.uint8)
    return b.reshape(-1, h, w, c) if c == 3 else b.reshape(-1, h, w)


def movement(f):
    g = frames(f, FPS, 90, 160).astype(np.int16)
    d = np.abs(np.diff(g, axis=0)).mean(axis=(1, 2))
    # A cut changes most of the frame at once and the change does not carry on
    cuts = []
    for i in range(1, len(d) - 1):
        # and a fast move does carry on, for two or three frames
        near = np.median(d[max(0, i - 8):i + 9])
        beside = max(d[i - 1], d[i + 1])
        if d[i] > 14 and d[i] > 5 * max(near, .6) and beside < .45 * d[i]:
            cuts.append((i + 1) / FPS)
    return np.r_[0, d], cuts, g


def hits(env, rate, floor, gap):
    """Moments something starts: local peaks of a rise, at least `gap` apart."""
    out = []
    for i in range(2, len(env) - 2):
        if env[i] >= floor and env[i] == env[max(0, i - 2):i + 3].max() and (not out or i / rate - out[-1] >= gap):
            out.append(i / rate)
    return out


def sound(f):
    sr = 22050
    x = np.frombuffer(sh("ffmpeg", "-v", "error", "-i", f, "-ac", 1, "-ar", sr, "-f", "f32le", "-"), np.float32)
    hop = sr // 100
    n = len(x) // hop
    win = np.hanning(1024)
    spec = np.array([np.abs(np.fft.rfft(np.pad(x[i * hop:i * hop + 1024], (0, max(0, 1024 - len(x[i * hop:i * hop + 1024])))) * win))
                     for i in range(n)])
    l = np.log1p(40 * spec)
    flux = np.r_[0, np.maximum(0, np.diff(l, axis=0)).mean(axis=1)]
    rms = np.sqrt(np.array([np.mean(x[i * hop:(i + 1) * hop] ** 2) for i in range(n)]) + 1e-12)
    m = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    lufs = float(re.search(r'"input_i"\s*:\s*"(-?[\d.]+|-inf)"', m).group(1).replace("-inf", "-99"))
    # Tempo: the lag at which the onsets best line up with themselves
    e = flux - flux.mean()
    ac = np.correlate(e, e, "full")[len(e):]
    lags = np.arange(30, 101)
    lag = lags[np.argmax(ac[lags - 1])]
    return dict(flux=flux, rms=rms, lufs=lufs, bpm=round(6000 / lag, 1), x=x, sr=sr,
                hits=hits(flux, 100, flux.mean() + 1.5 * flux.std(), .12))


def text(f, meta):
    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError:
        return None
    w, h = 540, int(round(540 * meta["h"] / meta["w"] / 2) * 2)
    rate = 3
    ocr = RapidOCR(intra_op_num_threads=4)
    seen, last, res = [], None, []
    for i, im in enumerate(frames(f, rate, w, h, "rgb24")):
        # The same picture reads the same: only look again when it has changed
        if last is None or np.abs(im.astype(np.int16) - last).mean() > .8:
            res = ocr(im[:, :, ::-1].copy())[0] or []
            last = im.astype(np.int16)
        for box, t, conf in res:
            t = t.strip()
            if float(conf) < .6 or len(t) < 2:
                continue
            b = np.array(box)
            x0, y0, x1, y1 = b[:, 0].min() / w, b[:, 1].min() / h, b[:, 0].max() / w, b[:, 1].max() / h
            key = re.sub(r"\W", "", t.lower())
            m = next((s for s in seen if i / rate - s["end"] < .8 and (key.startswith(s["key"]) or s["key"].startswith(key))
                      and abs(s["y"] - y0) < .08), None)
            pt = (y1 - y0) * h / w * PHONE
            if m:
                m["end"] = i / rate
                m["pt"] = max(m["pt"], pt)
                if len(key) > len(m["key"]):
                    m.update(text=t, key=key, full=i / rate)
                m["x0"], m["x1"] = min(m["x0"], x0), max(m["x1"], x1)
            else:
                seen.append(dict(text=t, key=key, start=i / rate, full=i / rate, end=i / rate, x0=x0, x1=x1, y=y0, y1=y1, pt=pt))
    out = []
    for s in seen:
        n = len(re.findall(r"[A-Za-z0-9£$%']+", s["text"]))
        held = s["end"] - s["start"] + 1 / rate
        need = SETTLE + n / WPS
        cov = []
        if s["y"] < SAFE["top"] * .55: cov.append("top bar")
        if s["y1"] > 1 - SAFE["bottom"]: cov.append("caption area")
        if s["x1"] > 1 - SAFE["right"] and s["y"] > .45: cov.append("buttons")
        out.append(dict(text=s["text"], start=round(s["start"], 2), whole=round(s["full"], 2), held=round(held, 2), need=round(need, 2),
                        pt=round(s["pt"], 1), covered=cov, words=n))
    return out


def speech(x, sr):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    n = int(len(x) * 16000 / sr)
    y = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)
    segs, _ = WhisperModel("base.en", device="cpu", compute_type="int8").transcribe(y, word_timestamps=True, vad_filter=True)
    return [dict(w=w.word.strip(), t=round(w.start, 2), e=round(w.end, 2)) for s in segs for w in s.words]


def font(n):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"):
        if Path(p).exists(): return ImageFont.truetype(p, n)
    return ImageFont.load_default()


def draw(f, meta, mv, cuts, snd, vis, txt, words, out):
    ar = meta["h"] / meta["w"]
    fw, fh = 200, int(200 * ar)
    hook = frames(f, 6, fw, fh, "rgb24", 0, 3)[:18]
    W = Image.new("RGB", (9 * (fw + 4), 2 * (fh + 22)), "white"); d = ImageDraw.Draw(W)
    for i, im in enumerate(hook):
        x, y = (i % 9) * (fw + 4), (i // 9) * (fh + 22)
        W.paste(Image.fromarray(im), (x, y + 18)); d.text((x + 2, y + 2), f"{i/6:.2f}s", fill="black", font=font(13))
    W.save(out / "hook.jpg", quality=88)

    dur = meta["dur"]; rows = max(1, int(np.ceil((dur - .2) / 10))); pw = 1800; sc = pw / 10
    tw = int(pw / 16); th = int(tw * ar); lane = 60; rh = th + 3 * lane + 150
    W = Image.new("RGB", (pw + 20, rows * rh), "white"); d = ImageDraw.Draw(W)
    th_f = frames(f, 1.6, tw - 2, th // 2 * 2, "rgb24")
    top = np.percentile(mv, 99) or 1; r = snd["rms"] if snd else None
    for k in range(rows):
        y = k * rh; X = lambda t: 10 + (t - k * 10) * sc
        inrow = lambda t: k * 10 <= t < (k + 1) * 10
        for j in range(16):
            i = k * 16 + j
            if i < len(th_f): W.paste(Image.fromarray(th_f[i]), (10 + j * tw, y + 16))
        for s in range(11): d.text((X(k * 10 + s), y + 1), f"{k*10+s}s", fill="#555", font=font(12))
        a = y + 20 + th
        for i, v in enumerate(mv):
            t = i / FPS
            if inrow(t): d.line([X(t), a + lane, X(t), a + lane - min(1, v / top) * lane], fill="#c8641e", width=4)
        for c in cuts:
            if inrow(c): d.line([X(c), a, X(c), a + lane * 2 + 8], fill="#000", width=2)
        b = a + lane + 8
        if snd:
            m = r.max()
            for i, v in enumerate(r):
                t = i / 100
                if inrow(t): d.line([X(t), b + lane, X(t), b + lane - v / m * lane], fill="#3a78b8", width=2)
            for t in snd["hits"]:
                if inrow(t): d.line([X(t), b, X(t), b + 8], fill="#1a3f66", width=2)
        d.text((12, a - 1), "movement", fill="#803c0c", font=font(11)); d.text((12, b - 1), "sound", fill="#1a3f66", font=font(11))
        c0 = b + lane + 6
        for w in words or []:
            if inrow(w["t"]): d.text((X(w["t"]), c0), w["w"], fill="#1a3f66", font=font(12))
        ends = [0] * 7
        for s in txt or []:
            e = s["start"] + s["held"]
            if s["start"] < (k + 1) * 10 and e > k * 10:
                x0, x1 = max(10, X(s["start"])), min(pw + 10, X(e))
                q = next((i for i in range(7) if ends[i] <= x0), None)
                if q is None: continue
                ends[q] = x1 + 4
                short = s["held"] < s["need"]
                d.rectangle([x0, c0 + 18 + q * 15, x1, c0 + 31 + q * 15], fill="#f3c9b5" if short else "#e4ead9")
                d.text((x0 + 3, c0 + 18 + q * 15), s["text"][:max(3, int((x1 - x0) / 7))], fill="black", font=font(11))
    W.save(out / "timeline.jpg", quality=88)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("file"); ap.add_argument("--out", required=True)
    ap.add_argument("--words", action="store_true", help="also transcribe the speech")
    ap.add_argument("--first", type=float, help="only the first N seconds, for looking at a hook")
    a = ap.parse_args()
    f, out = Path(a.file).resolve(), Path(a.out); out.mkdir(parents=True, exist_ok=True)
    if a.first:
        clip = out / "opening.mp4"
        sh("ffmpeg", "-v", "error", "-y", "-i", f, "-t", a.first, "-c:v", "libx264", "-preset", "veryfast", "-crf", 18, "-c:a", "aac", clip)
        name, f = f.name, clip
    meta = probe(f); name = name if a.first else f.name
    mv, cuts, g = movement(f)
    snd = sound(f) if meta["audio"] else None
    # A visual hit is movement starting: the rise, not the height
    rise = np.maximum(0, np.diff(np.r_[0, mv]))
    vis = sorted(set(hits(rise, FPS, max(1.2, rise.mean() + 2 * rise.std()), .2)))
    off = [min((h - v for h in snd["hits"]), key=abs) for v in vis] if snd and snd["hits"] else []
    still, run = [], 0
    for i, v in enumerate(np.r_[mv, 99]):
        if v < .12: run += 1
        else:
            if run >= FPS * 1.0: still.append([round((i - run) / FPS, 2), round(run / FPS, 2)])
            run = 0
    txt = text(f, meta); words = speech(snd["x"], snd["sr"]) if a.words and snd else None
    first = min((s["start"] for s in txt or []), default=None)
    big = [s for s in txt or [] if s["words"] >= 2 and s["pt"] >= MESSAGE]
    small = [s for s in txt or [] if s["pt"] < MESSAGE]
    # When the opening line is all there: a viewer cannot be hooked by half a sentence
    head = next((s for s in big if s["start"] < 3), None)
    r = dict(file=name, **{k: meta[k] for k in ("w", "h", "fps", "dur")},
             hook=dict(first_text=first, first_line=head and head["text"], line_whole=head and head["whole"], text_by_3s=[s["text"] for s in big if s["start"] < 3],
                       first_word=words[0]["t"] if words else None, cuts=sum(c < 3 for c in cuts),
                       movement=round(float(mv[:FPS * 3].mean()), 2), first_move=round(float(np.argmax(mv > 1) / FPS), 2) if (mv > 1).any() else None,
                       dark_open=round(float(g[0].mean()), 1)),
             pace=dict(cuts=len(cuts), movement=round(float(mv.mean()), 2), hits=len(vis), still=still),
             sound=dict(lufs=snd["lufs"], bpm=snd["bpm"], hits=len(snd["hits"]),
                        on_the_hit=round(float(np.mean(np.abs(off) <= .067)), 2) if off else None) if snd else None,
             text=txt, words=words)
    (out / "report.json").write_text(json.dumps(r, indent=1, ensure_ascii=False))
    draw(f, meta, mv, cuts, snd, vis, txt, words, out)
    L = [f"# {name}", "", f"{meta['w']} x {meta['h']}, {meta['fps']} fps, {meta['dur']:.1f} s", "", "## The first three seconds", ""]
    H = r["hook"]
    L += [f"- First text: {H['first_text']} s, its first line complete at {H['line_whole']} s" if first is not None else "- No text", f"- Reads: {' / '.join(H['text_by_3s']) or 'nothing'}",
          f"- First spoken word: {H['first_word']} s" if words else "- No speech measured", f"- Movement {H['movement']} (whole film {r['pace']['movement']}), first at {H['first_move']} s, {H['cuts']} cuts",
          f"- Opening frame brightness {H['dark_open']} of 255", "", "## Pace and sound", "",
          f"- {len(cuts)} hard cuts, {len(vis)} visual hits", f"- Still for a second or more: {', '.join(f'{x[0]} s for {x[1]} s' for x in still) or 'never'}"]
    if snd: L += [f"- {snd['lufs']} LUFS, about {snd['bpm']} BPM (or half or double that), {round(100*(r['sound']['on_the_hit'] or 0))}% of visual hits within two frames of a sound"]
    L += ["", "## Text on screen", "", "| At | Held | Needs | Size on a phone | Text | Problem |", "|---|---|---|---|---|---|"]
    for s in big:
        p = ([] if s["held"] >= s["need"] else ["too quick"]) + [f"under the {c}" for c in s["covered"]]
        L.append(f"| {s['start']} | {s['held']} | {s['need']} | {s['pt']} pt | {s['text']} | {', '.join(p)} |")
    L += ["", f"Also {len(small)} pieces of text under {MESSAGE} pt, which most people will take as part of the picture and not read."]
    (out / "report.md").write_text("\n".join(L) + "\n")
    print("\n".join(L[:22])); print(f"{sum(1 for s in big if s['held'] < s['need'])} of {len(big)} messages too quick to read; {len(small)} pieces of small text in the picture")


if __name__ == "__main__":
    main()
