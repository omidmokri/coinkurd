#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Subtitles for the Coin_Kurd YouTube channel, made by Gemini from the free key pool (scripts/ai.py).

For each video in data/yt-subs/queue.json that has no subtitles yet:
  1. Gemini watches the public video straight from its YouTube address, a few minutes at a time (each clip asked
     for on its own keeps the timing close; one long request drifts), and writes what is said, with times, in the
     language spoken.
  2. The lines are translated, keeping the same timing, into the other two of Persian, Sorani Kurdish and English.
  3. Three .srt files are written to data/yt-subs/<video id>/{fa,ckb,en}.srt and a note in data/yt-subs/done.json.

The owner's names and terms are fixed in every prompt: ODM is always written in Latin letters, and his name is
«مهندس امید دباغچی مکری» / «ئەندازیار ئومێد دەباغچی مکری» / "Omid Dabbaghchi Mokri".

  python scripts/yt_subs.py                # every queued video not done yet, as far as the day's quota goes
  python scripts/yt_subs.py --ids ID,ID     # only these
  python scripts/yt_subs.py --limit 5
"""
import argparse
import json
import os
import re
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, "data", "yt-subs")
QUEUE = os.path.join(DIR, "queue.json")
DONE = os.path.join(DIR, "done.json")
CHUNK = int(os.environ.get("YT_SUB_CHUNK", "300"))   # seconds of video per request
PART = os.path.join(DIR, "_part")                     # work in progress on long videos, kept between runs
T0 = time.time()
BUDGET = int(os.environ.get("YT_SUB_BUDGET", "19200"))  # stop cleanly before the job's own time limit


class OutOfTime(Exception):
    pass


def part_load(vid):
    p = os.path.join(PART, f"{vid}.json")
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None


def part_save(vid, data):
    os.makedirs(PART, exist_ok=True)
    json.dump(data, open(os.path.join(PART, f"{vid}.json"), "w", encoding="utf-8"), ensure_ascii=False)


def part_drop(vid):
    p = os.path.join(PART, f"{vid}.json")
    if os.path.exists(p):
        os.remove(p)
LANGS = {"fa": "Persian (Farsi)", "ckb": "Central Kurdish (Sorani, Arabic script)", "en": "English"}

RULES = """Fixed spellings, always:
- The book and system is called "ODM", written in Latin capitals in every language. Never «اودیم», «او دی ام», «اودی ام» or any other spelling.
- The author's name: Persian «مهندس امید دباغچی مکری», Sorani «ئەندازیار ئومێد دەباغچی مکری», English "Omid Dabbaghchi Mokri". «مکری», never «موکری».
- The channel is "Coin_Kurd"; the site is entekhab.net.
- Keep crypto and trading terms that people say in English (Bitcoin, futures, stop loss, take profit, leverage, Binance, TradingView …) in the form usual in that language; tickers (BTC, ETH, USDT) stay in Latin letters.
"""


def ts(sec):
    sec = max(0.0, sec)
    h, r = divmod(int(sec * 1000), 3600000)
    m, r = divmod(r, 60000)
    s, ms = divmod(r, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def secs(v):
    """'1:02.5', '01:02', '62.5' or a number -> seconds"""
    if isinstance(v, (int, float)):
        return float(v)
    parts = str(v).strip().replace(",", ".").split(":")
    out = 0.0
    for p in parts:
        out = out * 60 + float(p or 0)
    return out


def call(parts, max_tokens=16384, tries=3):
    """one multimodal request on the pool, rotating keys and models the way ai.generate does"""
    while True:
        k, m = ai.key(), ai.model()
        if not k:
            raise RuntimeError("no Gemini key")
        body = {"contents": [{"role": "user", "parts": parts}],
                "generationConfig": {"temperature": 0.1, "maxOutputTokens": max_tokens,
                                     "responseMimeType": "application/json",
                                     "mediaResolution": "MEDIA_RESOLUTION_LOW"}}
        tc = ai.thinking(m)
        if tc:
            body["generationConfig"]["thinkingConfig"] = tc
        last = ""
        for i in range(tries):
            gap = ai.MIN_GAP - (time.time() - ai._last.get((ai._kid(k), m), 0.0))
            if gap > 0:
                time.sleep(gap)
            ai._last[(ai._kid(k), m)] = time.time()
            try:
                r = requests.post(f"{ai.BASE}/models/{m}:generateContent", headers={"x-goog-api-key": k},
                                  json=body, timeout=600)
            except requests.exceptions.Timeout:
                last = "timeout"
                continue
            if r.status_code == 400 and "thinking" in r.text.lower():
                body["generationConfig"].pop("thinkingConfig", None)
                continue
            if r.status_code == 400 and "mediaResolution" in r.text:
                body["generationConfig"].pop("mediaResolution", None)
                continue
            if r.status_code == 429:
                if "PerDay" in r.text or "per day" in r.text.lower():
                    last = "daily quota"
                    break
                time.sleep(30 * (i + 1))
                last = "429"
                continue
            if r.status_code in (500, 503, 504):
                time.sleep(20 * (i + 1))
                last = str(r.status_code)
                continue
            if r.status_code >= 400:
                last = f"{r.status_code}: {r.text[:200]}"
                if r.status_code in (401, 403):
                    break
                raise RuntimeError(f"{r.status_code} on {m}: {r.text[:300]}")
            data = r.json()
            try:
                text = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
            except (KeyError, IndexError):
                last = "empty: " + str(data)[:200]
                continue
            text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                last = "bad json (" + (data["candidates"][0].get("finishReason") or "?") + ")"
                continue
        print(f"  key {ai._kid(k)} on {m}: {last}; next key")
        ai.retire(k, last[:80], m)
        if ai.rotate_key(m):
            continue
        fb = ai.fallbacks()
        if not fb:
            raise ai.QuotaError("every key and model spent for today")
        ai._model = fb[0]
        print(f"  moving to model {ai._model}")


def transcribe(vid, dur, spans=None):
    url = f"https://www.youtube.com/watch?v={vid}"
    lines, lang = [], None
    # clips to do, in order; a clip whose answer covers far too little of its time is split in two and done again,
    # because the model sometimes stops writing partway through a clip
    todo = [(s0, min(dur, s0 + CHUNK), 0) for s0 in range(0, dur, CHUNK)] if spans is None else \
        [(a, b, 1) for a, b in spans]          # fill mode: only these holes, already small, split once more if thin
    saved = part_load(vid) if spans is None else None
    if saved and "todo" in saved:              # a long video an earlier run got partway through
        lines, lang, todo = saved["lines"], saved.get("lang"), [tuple(x) for x in saved["todo"]]
        print(f"  {vid}: resuming, {len(lines)} lines kept, {len(todo)} clips left")
    while todo:
        if spans is None:
            part_save(vid, {"lang": lang, "lines": lines, "todo": todo})
        if time.time() - T0 > BUDGET:
            raise OutOfTime(f"{vid}: time is up, kept for the next run")
        start, end, depth = todo.pop(0)
        prompt = (f"Transcribe everything spoken in this clip of the video, from {start} s to {end} s of the whole "
                  "video, word for word in the language spoken (do not translate). Split it into subtitle lines of "
                  "at most about 12 words or 7 seconds each, ending at natural pauses. Give each line's start and end "
                  "in seconds measured from the very beginning of the whole video (so they lie between "
                  f"{start} and {end}). If nothing is spoken, return an empty list. "
                  'Answer JSON only: {"lang": "fa" | "ckb" | "kmr" | "en" | "ar" | "tr" | other ISO code, '
                  '"lines": [{"s": 12.4, "e": 15.9, "t": "..."}]}\n' + RULES)
        parts = [{"fileData": {"fileUri": url, "mimeType": "video/*"},
                  "videoMetadata": {"startOffset": f"{start}s", "endOffset": f"{end}s"}},
                 {"text": prompt}]
        out = call(parts)
        if isinstance(out, list):              # some answers are the bare list of lines, or [{"lang":..,"lines":..}]
            out = out[0] if len(out) == 1 and isinstance(out[0], dict) and "lines" in out[0] else {"lines": out}
        got = [x for x in (out.get("lines") or []) if isinstance(x, dict)]
        lang = lang or out.get("lang")
        # some answers count from the clip's start, not the video's: move them over when they all fit the clip
        ss = [secs(x.get("s", 0)) for x in got]
        if got and start > 0 and max(ss) <= (end - start) + 2 and min(ss) < start - 5:
            shift = start
        else:
            shift = 0
        clip = []
        for x in got:
            s, e = secs(x.get("s", 0)) + shift, secs(x.get("e", 0)) + shift
            t = re.sub(r"\s+", " ", str(x.get("t", ""))).strip()
            if not t or s > end + 1.5 or e < start - 1.5:
                continue                       # outside this clip: the model ran past it, the next clip has it
            s = min(max(s, start), end)
            e = min(max(e, s + 0.8), end + 1)
            clip.append({"s": s, "e": e, "t": t})
        print(f"  {vid} {start}-{end}s: {len(got)} lines ({lang})")
        span = end - start
        covered = sum(x["e"] - x["s"] for x in clip)
        last = max((x["e"] for x in clip), default=start)
        edges = [start] + [t for x in sorted(clip, key=lambda x: x["s"]) for t in (x["s"], x["e"])] + [end]
        hole = max((edges[i + 1] - edges[i] for i in range(0, len(edges) - 1, 2)), default=span)
        thin = span >= 60 and (covered < 0.4 * span or last < end - 0.35 * span or hole > max(40, 0.3 * span))
        if thin and depth < 2:
            mid = start + span // 2
            print(f"  {vid} {start}-{end}s covers only {covered:.0f}s, splitting it")
            todo[:0] = [(start, mid, depth + 1), (mid, end, depth + 1)]
            continue
        lines += clip
    lines.sort(key=lambda x: x["s"])
    for a, b in zip(lines, lines[1:]):          # no overlap: a line ends where the next begins
        if a["e"] > b["s"]:
            a["e"] = max(a["s"] + 0.5, b["s"] - 0.05)
    if spans is None:
        part_save(vid, {"lang": lang, "lines": lines, "todo": [], **({"tracks": saved["tracks"]} if saved and saved.get("tracks") else {})})
    return (lang or "fa"), lines


def _tr_batch(batch, src, dst, depth=0):
    """Translate a list of strings, keyed by number so lines can't drift; split the batch if the model slips."""
    keyed = {str(i + 1): t for i, t in enumerate(batch)}
    prompt = (f"Translate these numbered subtitle lines from {LANGS.get(src, src)} into {LANGS[dst]}. They are one "
              "video's subtitles in order, so keep the meaning across lines, but translate each numbered line on its "
              "own and keep every number. Short enough to read as a subtitle. Natural spoken language, not word for "
              "word. Never merge or split lines.\n" + RULES +
              f'Answer JSON only, with exactly the same {len(batch)} keys: {{"t": {{"1": "...", ...}}}}\n\n'
              + json.dumps(keyed, ensure_ascii=False))
    for _ in range(2):
        ans = call([{"text": prompt}], max_tokens=16384)
        got = (ans.get("t") or {}) if isinstance(ans, dict) else ans
        if isinstance(got, list) and len(got) == len(batch):
            return [str(t).strip() for t in got]
        if isinstance(got, dict) and all(k in got for k in keyed):
            return [str(got[k]).strip() for k in keyed]
        print(f"  {dst}: answer did not cover {len(batch)} lines, asking again")
    if len(batch) > 1 and depth < 4:
        h = len(batch) // 2
        return _tr_batch(batch[:h], src, dst, depth + 1) + _tr_batch(batch[h:], src, dst, depth + 1)
    raise RuntimeError(f"{dst}: line count never matched")


def translate(lines, src, dst):
    out = []
    for i in range(0, len(lines), 30):
        batch = [x["t"] for x in lines[i:i + 30]]
        out += _tr_batch(batch, src, dst)
    return [dict(x, t=t) for x, t in zip(lines, out)]


BAD = re.compile(r"او\s?دی\s?ام|اودیم|ئۆ\s?دی\s?ئێم|موکری")


def fix(t):
    t = re.sub(r"او\s?دی\s?ام|اودیم|ئۆ\s?دی\s?ئێم", "ODM", t)
    return t.replace("موکری", "مکری")


def srt(lines):
    return "\n".join(f"{i}\n{ts(x['s'])} --> {ts(x['e'])}\n{fix(x['t'])}\n" for i, x in enumerate(lines, 1))


def read_srt(path):
    out = []
    for blk in open(path, encoding="utf-8").read().strip().split("\n\n"):
        ls = blk.strip().split("\n")
        if len(ls) < 3 or "-->" not in ls[1]:
            continue
        a, b = [secs(x.strip().replace(",", ".")) for x in ls[1].split("-->")]
        out.append({"s": a, "e": b, "t": " ".join(ls[2:])})
    return out


def holes(lines, dur, gap=30):
    """Stretches of more than `gap` seconds with no subtitle line (start and end of the video included)."""
    edges = [0.0] + [t for x in lines for t in (x["s"], x["e"])] + [float(dur)]
    out = []
    for i in range(0, len(edges) - 1, 2):
        a, b = edges[i], edges[i + 1]
        if b - a > gap:
            out.append((max(0, int(a) - 1), min(dur, int(b) + 2)))
    return out


def fill(v, done):
    """Fill the holes in a video's existing tracks: transcribe only the empty stretches, translate, merge."""
    vid, dur = v["id"], int(v["dur"])
    lang = done[vid]["lang"]
    have = {lg: read_srt(os.path.join(DIR, vid, f"{lg}.srt")) for lg in LANGS}
    spans = holes(have[lang], dur)
    if not spans:
        print(f"  {vid}: no holes")
        return 0
    print(f"  {vid}: holes {spans}")
    _, new = transcribe(vid, dur, spans)
    new = [x for x in new if not any(y["s"] < x["e"] - 0.3 and x["s"] < y["e"] - 0.3 for y in have[lang])]
    if not new:
        return 0
    add = {lang: new}
    for dst in LANGS:
        if dst != lang:
            add[dst] = translate(new, lang, dst)
    for lg in LANGS:
        ls = sorted(have[lg] + add[lg], key=lambda x: x["s"])
        for a, b in zip(ls, ls[1:]):
            if a["e"] > b["s"]:
                a["e"] = max(a["s"] + 0.5, b["s"] - 0.05)
        body = srt(ls)
        assert not BAD.search(body), f"{vid}/{lg}: a forbidden spelling survived"
        open(os.path.join(DIR, vid, f"{lg}.srt"), "w", encoding="utf-8").write(body)
    done[vid]["lines"] = len(have[lang]) + len(new)
    done[vid]["filled"] = time.strftime("%Y-%m-%d")
    return len(new)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default="")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--fill", default="", help="ids whose existing tracks have holes to fill")
    a = ap.parse_args()
    if a.fill:
        queue = {x["id"]: x for x in json.load(open(QUEUE, encoding="utf-8"))}
        done = json.load(open(DONE, encoding="utf-8"))
        print(ai.pool_note())
        for vid in [i.strip() for i in a.fill.split(",") if i.strip()]:
            print(f"== fill {vid}")
            try:
                print(f"  {vid}: {fill(queue[vid], done)} lines added")
            except ai.QuotaError as e:
                print(f"stopping: {e}")
                break
            except Exception as e:  # noqa: BLE001
                print(f"  {vid} failed: {e}")
            finally:
                json.dump(done, open(DONE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(ai.pool_report())
        return
    queue = json.load(open(QUEUE, encoding="utf-8"))
    done = json.load(open(DONE, encoding="utf-8")) if os.path.exists(DONE) else {}
    want = [x for x in queue if x["id"] not in done]
    if a.ids:
        ids = [i.strip() for i in a.ids.split(",") if i.strip()]
        want = [x for x in queue if x["id"] in ids]
    if a.limit:
        want = want[:a.limit]
    print(ai.pool_note())
    made = 0
    for v in want:
        vid, dur = v["id"], int(v["dur"])
        print(f"== {vid} ({dur}s) {v.get('title', '')[:50]}")
        try:
            lang, lines = transcribe(vid, dur)
            if not lines:
                done[vid] = {"lang": lang, "lines": 0, "note": "nothing spoken"}
                part_drop(vid)
                continue
            saved = part_load(vid) or {}
            tracks = saved.get("tracks") or {lang: lines}   # the spoken language's own track, whatever it is
            for dst in LANGS:
                if dst != lang and dst not in tracks:
                    if time.time() - T0 > BUDGET:
                        raise OutOfTime(f"{vid}: time is up, kept for the next run")
                    tracks[dst] = translate(lines, lang, dst)
                    part_save(vid, {"lang": lang, "lines": lines, "todo": [], "tracks": tracks})
            os.makedirs(os.path.join(DIR, vid), exist_ok=True)
            for lg, ls in tracks.items():
                body = srt(ls)
                assert not BAD.search(body), f"{vid}/{lg}: a forbidden spelling survived"
                open(os.path.join(DIR, vid, f"{lg}.srt"), "w", encoding="utf-8").write(body)
            done[vid] = {"lang": lang, "lines": len(lines), "at": time.strftime("%Y-%m-%d")}
            part_drop(vid)
            made += 1
        except (ai.QuotaError, OutOfTime) as e:
            print(f"stopping: {e}")
            break
        except Exception as e:  # noqa: BLE001
            print(f"  {vid} failed: {e}")
            continue
        finally:
            json.dump(done, open(DONE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"made subtitles for {made} video(s)")
    print(ai.pool_report())


if __name__ == "__main__":
    main()
