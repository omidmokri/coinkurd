#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Reads the film's lines with the podcast's Persian voice (Pocket-TTS, the voice Omid chose), listens back with
Whisper, and keeps the clearest of several takes. voice.py PART PARTS OUT [ids]"""
import json, os, re, sys, time
import numpy as np, soundfile as sf
R = os.environ["REPO"]; sys.path.insert(0, R + "/scripts/podcast"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tts, asr, narration
try: import fixes; FIX = fixes.PH; REP = fixes.SPOKEN
except ImportError: FIX = []; REP = {}
part, parts, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; only = sys.argv[4].split(",") if len(sys.argv) > 4 and sys.argv[4] else None
os.makedirs(out, exist_ok=True); PROMPT = R + "/assets/voice/fa_male_prompt.wav"; TRIES = int(os.environ.get("TRIES", "7"))
GAP = {"،": .20, ":": .26, "؛": .28, ".": .42, "؟": .42, "!": .42, "": .04}
def pieces(ph):
    w, o, c = ph.split(), [], ""
    for x in w:
        if c and len(c) + 1 + len(x) > 78: o.append(c); c = x
        else: c = (c + " " + x).strip()
    return o + ([c] if c else [])
def trim(a, sr):
    e = np.abs(a); th = .012; i = np.where(e > th)[0]
    if not len(i): return a
    return a[max(0, i[0] - int(.03 * sr)):min(len(a), i[-1] + int(.09 * sr))]
model = state = None; rep = []
def hear(a, sr, ref):
    """what Whisper makes of it; the silence after the voice keeps the last word, but too much of it makes Whisper repeat itself"""
    out = []
    for pad in (1.2, 4):
        h = asr.transcribe(np.concatenate([np.zeros(int(.25 * sr), np.float32), a, np.zeros(int(pad * sr), np.float32)]), sr, "fa").replace("21", "بیست و یک").replace("۲۱", "بیست و یک").replace("200", "دویست").replace("100", "صد")
        h = re.sub(r"(\S+(?:\s+\S+){0,3}?)(?:\s+\1){2,}.*$", r"\1", h); out.append((asr.cer(ref, h, "fa"), h))
        if out[-1][0] < .05: break
    c, h = min(out); return h, c
def load():
    import subprocess; from pocket_tts import TTSModel
    m = TTSModel.load_model(config="hf://" + tts.POCKET_REPO + "/model.yaml"); cut = "/tmp/prompt5.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", PROMPT, "-t", "5", cut], check=True)
    return m, m.get_state_for_audio_prompt(cut)
jobs = [l for l in narration.L if not only or l[0] in only][part::parts]
for l in jobs:
    lid, text = l[0], REP.get(l[0]) or (l[2] if len(l) > 2 else l[1]); text = text.replace("«", "").replace("»", ""); segs = re.findall(r"[^،:؛.؟!]+[،:؛.؟!]?", text); aud = []; phs = []; t0 = time.time(); worst = 0
    # short clauses are read with the one after them: a voice given two words alone sounds cut off
    js, cur = [], ""
    for s in segs:
        cur += s
        if len(cur.strip()) >= 22 or s.strip()[-1:] in ".؟!": js.append(cur.strip()); cur = ""
    if cur.strip(): js.append(cur.strip())
    for s in js:
        if not re.search(r"\w", s): continue
        end = s[-1] if s[-1] in GAP else ""
        ph = tts.pocket_phonemise(s)
        for a, b in FIX: ph = re.sub(a, b, ph)
        phs.append(ph); ps = pieces(ph); ref = s
        if model is None: model, state = load()
        sr = model.sample_rate; best = None
        for k in range(TRIES):
            chunk = []
            for i, p in enumerate(ps):
                a = model.generate_audio(state, p).numpy().astype(np.float32).reshape(-1)
                chunk.append(trim(a, sr)); chunk.append(np.zeros(int(.06 * sr), np.float32))
            a = np.concatenate(chunk[:-1]); hyp, c = hear(a, sr, ref); rate = len(a) / sr / max(1, len(ph))
            sc = c + (0.5 if rate > .14 or rate < .045 else 0)
            if best is None or sc < best[0]: best = (sc, a, hyp, round(rate, 3))
            if sc < .035 or (k >= 3 and sc < .09): break
        worst = max(worst, best[0]); rep.append(dict(id=lid, ref=ref, ph=ph, hyp=best[2], cer=round(best[0], 3), rate=best[3], n=k + 1))
        aud += [best[1], np.zeros(int(GAP[end] * sr), np.float32)]
    a = np.concatenate(aud[:-1]); sf.write(f"{out}/{lid}.wav", a, sr, subtype="PCM_16")
    print(lid, round(len(a) / sr, 2), "s", "worst", round(worst, 2), "|", " / ".join(phs), "|", round(time.time() - t0), "s", flush=True)
json.dump(rep, open(f"{out}/report-{part}.json", "w"), ensure_ascii=False, indent=0)
