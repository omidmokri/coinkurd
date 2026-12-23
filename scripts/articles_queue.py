#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The owner's queue of 1000 articles for /learn/articles/ (his message of 2026-12-23).

He sent 500 titles (data/articles/queue/omid-500.txt) and asked for 500 more in the same spirit, 1000 new articles in
Persian under his name, each with a chart, appearing on the site one every four hours. He also asked for speed and
parallel work, so several writers run side by side, each on its own slice of the free Gemini key pool.

    python scripts/articles_queue.py --titles                 # make the queue reach 1000 titles (Gemini, deduplicated)
    python scripts/articles_queue.py --write 0/4 --count 6 --out DIR
                                                              # writer 0 of 4: the next titles of its share, into DIR
    python scripts/articles_queue.py --collect DIR [DIR ...]  # take the writers' articles, give each its 4-hour slot,
                                                              # rebuild data/articles/index.json
    python scripts/articles_queue.py --reindex                # only rebuild index.json from the article files
    python scripts/articles_queue.py --status

Every article goes through scripts/articles.py unchanged in what it checks: every number from a source excerpt, every
calculation re-done, every link opened. An article that fails a check is not saved; its title is tried again later
(at most three times). An article is hidden (publish_at "pending") until --collect gives it its slot; the site's
builders show nothing before that moment (scripts/article_sched.py).
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import shutil
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import article_sched as AS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADIR = os.path.join(ROOT, "data", "articles")
QDIR = os.path.join(ADIR, "queue")
QFILE = os.path.join(QDIR, "queue.json")
OMID = os.path.join(QDIR, "omid-500.txt")
TARGET = 1000
SLOT_HOURS = 4
SLOT_OFFSET_MIN = 30          # slots at 00:30, 04:30 … UTC = 04:00, 08:00, 12:00, 16:00, 20:00, 00:00 Tehran
MAX_FAILS = 3

# his categories by his own number ranges
RANGES = [(1, 90, "forex"), (91, 200, "stocks"), (201, 270, "commodities"), (271, 330, "macro"),
          (331, 410, "risk"), (411, 460, "psychology"), (461, 500, "crypto")]
CAT_FA = {"forex": "فارکس", "stocks": "سهام و شاخص‌ها", "commodities": "کالاها", "macro": "اقتصاد کلان و نرخ بهره",
          "risk": "مدیریت ریسک و روش/ابزار", "psychology": "روان‌شناسی ترید و رفتاری", "crypto": "کریپتو و دارایی‌های دیجیتال"}


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def iso(t):
    return t.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ------------------------------------------------------------------------------------------------ the queue
def omid_titles():
    out = []
    with open(OMID, encoding="utf-8") as fh:
        for line in fh:
            m = re.match(r"\s*(\d+)\.\s+(.+?)\s*$", line)
            if not m:
                continue
            n = int(m.group(1))
            cat = next(c for a, b, c in RANGES if a <= n <= b)
            out.append({"n": n, "cat": cat, "title": m.group(2), "by": "omid"})
    if len(out) != 500 or sorted(x["n"] for x in out) != list(range(1, 501)):
        raise SystemExit(f"omid-500.txt holds {len(out)} titles, not 1..500")
    return out


def load_queue():
    q = load(QFILE)
    if not q or not q.get("items"):
        q = {"items": omid_titles(), "fails": {}}
    q.setdefault("fails", {})
    return q


def save_queue(q):
    q["updated_at"] = iso(dt.datetime.now(dt.timezone.utc))
    dump(QFILE, q)


def norm(t):
    t = re.sub(r"[\u200c\u200f\u200e]", " ", str(t))
    t = t.replace("ي", "ی").replace("ك", "ک").replace("ّ", "")
    t = re.sub(r"[^\w\s]", " ", t.lower())
    return re.sub(r"\s+", " ", t).strip()


STOP = set("و در بر به از با برای که یا را این آن های ها مبتنی اساس استفاده تحلیل اندازه گیری کمی سازی مدل سازی "
           "استراتژی های تاثیر تأثیر اثر رفتار".split())


def toks(t):
    return {w for w in norm(t).split() if w not in STOP and len(w) > 1}


def too_close(t, others, limit=0.72):
    a = toks(t)
    if not a:
        return True
    for o in others:
        b = toks(o)
        if b and len(a & b) / len(a | b) >= limit:
            return True
    return False


def order(items):
    """the writing (and so the publishing) order: the categories take turns, so readers never get ninety forex
    articles in a row; within a category the titles keep their own order"""
    pri = (load(os.path.join(QDIR, "priority.json"), {}) or {}).get("first") or []
    byn = {x["n"]: x for x in items}
    head = [byn[n] for n in pri if n in byn]
    seen = {x["n"] for x in head}
    by = {}
    for c in {x["cat"] for x in items}:
        ed = [x for x in items if x["cat"] == c and x.get("by") != "omid" and x["n"] not in seen]
        om = sorted((x for x in items if x["cat"] == c and x.get("by") == "omid" and x["n"] not in seen), key=lambda x: x["n"])
        ed.sort(key=lambda x: x["n"])
        mix = []
        for i in range(max(len(ed), len(om))):
            if i < len(ed):
                mix.append(ed[i])
            if i < len(om):
                mix.append(om[i])
        by[c] = mix
    cats = [c for _, _, c in RANGES if c in by] + [c for c in by if c not in {r[2] for r in RANGES}]
    out, i = list(head), 0
    while any(i < len(by[c]) for c in cats):
        for c in cats:
            if i < len(by[c]):
                out.append(by[c][i])
        i += 1
    return out


def articles_on_disk(*dirs):
    """queue number -> article json, for every queue article already written"""
    out = {}
    for d in dirs or (ADIR,):
        for f in glob.glob(os.path.join(d, "*.json")):
            if os.path.basename(f) in ("index.json",) or os.path.basename(f).startswith("_"):
                continue
            a = load(f, {}) or {}
            if a.get("queue_n"):
                out[int(a["queue_n"])] = (f, a)
    return out


# ------------------------------------------------------------------------------------------------ --titles
def make_titles(max_calls=40, seconds=840):
    import articles as A
    A.DEADLINE = time.time() + seconds                 # leaves the job time to commit what it made
    q = load_queue()
    items = q["items"]
    if len(items) >= TARGET:
        print(f"the queue already holds {len(items)} titles")
        return
    want = {c: sum(1 for x in items if x["cat"] == c and x["by"] == "omid") for _, _, c in RANGES}
    have = {c: sum(1 for x in items if x["cat"] == c and x["by"] != "omid") for c in want}
    old = [((x.get("title") or {}).get("fa") or "") for x in (load(os.path.join(ADIR, "index.json"), {}) or {}).get("items", [])]
    calls = 0
    while len(items) < TARGET and calls < max_calls:
        cat = max(want, key=lambda c: want[c] - have[c])
        need = min(30, want[cat] - have[cat], TARGET - len(items))
        if need <= 0:
            break
        mine = [x["title"] for x in items if x["cat"] == cat]
        prompt = f"""You help the editor of entekhab.net, a professional financial-education site in Persian. The owner,
Omid Dabbaghchi Mokri, wrote the article titles below for the category «{CAT_FA[cat]}». Write {need + 8} NEW article titles
for the same category, in the same Persian style (formal, technical, quantitative, research-based; intermediate to
advanced), each one a subject a rigorous article can teach with peer-reviewed research, market data and a worked example.

Strict rules:
- Every title must be clearly different from every title below and from each other: a different concept, market,
  instrument, method or question, not the same idea reworded. Spread them over many sub-topics of the category.
- No hype, no price predictions, no investment advice, no clickbait, no numbering.
- Persian, with Latin only for standard terms and tickers as the owner does (e.g. Carry, VIX, EUR/USD, Term Premium).

The owner's titles in this category (do not repeat or reword them):
{json.dumps(mine, ensure_ascii=False)}

Articles already on the site (do not repeat):
{json.dumps([t for t in old if t][:150], ensure_ascii=False)}

Answer as JSON: {{"titles": ["...", "..."]}}"""
        calls += 1
        try:
            r, _ = A.gem(prompt, think="low", temperature=0.9, max_tokens=8000)
        except Exception as ex:  # noqa: BLE001
            print("::warning::titles call failed:", ex)
            if "time is up" in str(ex):
                break
            time.sleep(10)
            continue
        added = 0
        all_titles = [x["title"] for x in items] + [t for t in old if t]
        for t in (r or {}).get("titles") or []:
            t = re.sub(r"^\s*\d+[.)\-]\s*", "", str(t)).strip()
            if not (12 <= len(t) <= 140) or not re.search(r"[\u0600-\u06ff]", t):
                continue
            if too_close(t, all_titles):
                continue
            items.append({"n": len(items) + 1, "cat": cat, "title": t, "by": "editor"})
            all_titles.append(t)
            have[cat] += 1
            added += 1
            if have[cat] >= want[cat] or len(items) >= TARGET:
                break
        print(f"  {cat}: +{added} (now {have[cat]} of {want[cat]})")
        save_queue(q)
    print(f"the queue holds {len(items)} titles after {calls} calls")


# ------------------------------------------------------------------------------------------------ --write
CAPACITY = re.compile(r"no model answered|daily quota|quota|429|503|no Gemini key|every key|time is up|timed? ?out", re.I)


def write(shard, count, outdir, seconds):
    import articles as A
    i, k = (int(x) for x in shard.split("/"))
    os.environ["ARTICLE_KEY_SHARD"] = shard
    A.DEADLINE = time.time() + seconds
    A.MODELS = [m for m in A.MODELS if "lite" not in m]           # the lite models are the site languages' own
    q = load_queue()
    done = set(articles_on_disk(ADIR))
    todo = [x for x in order(q["items"]) if x["n"] not in done and int(q["fails"].get(str(x["n"]), 0)) < MAX_FAILS]
    mine = [x for j, x in enumerate(todo) if j % k == i]
    if not mine:
        print(f"writer {shard}: nothing left in its share")
        return
    print(f"writer {shard}: {len(mine)} titles left in its share; writing up to {count}")
    print(A.ai.pool_note())
    t = A.now()
    today = t.date().isoformat()
    ctx = {"markets": A.market_context(), "fed": A.fed_context(), "calendar": A.calendar_context(t), "news": A.headlines(t)}
    os.makedirs(outdir, exist_ok=True)
    past = A.recent_articles(ADIR)
    made, failed = [], {}
    busy = 0
    for it in mine:
        if len(made) >= count or time.time() > A.DEADLINE - 240:
            break
        for attempt in range(2):
            try:
                made.append(A.one(outdir, ctx, today, past, q=it))
                busy = 0
                break
            except Exception as ex:  # noqa: BLE001
                msg = str(ex)
                print(f"::warning::queue #{it['n']} not made: {msg}")
                if CAPACITY.search(msg):
                    # Google was busy or out of quota: not the title's fault, so it is not counted against it
                    busy += 1
                    if attempt == 0 and "daily quota" not in msg and "time is up" not in msg:
                        time.sleep(75)
                        continue
                else:
                    failed[str(it["n"])] = msg[:200]
                break
        if busy >= 2:
            if re.search(r"daily quota|quota", msg, re.I):
                failed["__spent"] = True
            print(f"writer {shard}: Google has no capacity left for now; stopping")
            break
    dump(os.path.join(outdir, "_fails.json"), failed)
    print(f"writer {shard}: {len(made)} written, {len(failed)} failed; Gemini calls {A._used['calls']}")


# ------------------------------------------------------------------------------------------------ --collect
def next_grid(t):
    """the first slot time at or after t"""
    base = t.replace(minute=0, second=0, microsecond=0)
    for h in range(0, 30):
        c = base + dt.timedelta(hours=h)
        c = c.replace(minute=SLOT_OFFSET_MIN)
        if c.hour % SLOT_HOURS == 0 and c >= t:
            return c
    return t


def schedule(now=None):
    """give every written queue article that has no slot yet the next free 4-hour slot, in the queue's order"""
    now = now or dt.datetime.now(dt.timezone.utc)
    disk = articles_on_disk(ADIR)
    q = load_queue()
    pos = {x["n"]: j for j, x in enumerate(order(q["items"]))}
    # articles already shown keep their time; every article not shown yet (no slot, or a slot still ahead) is lined
    # up again in the queue's order from the next free slot, so a removed or late article never leaves a gap
    shown = [AS.parse(a.get("publish_at")) for _, a in disk.values()]
    shown = [s for s in shown if s and s <= now]
    last = max(shown) if shown else None
    nxt = next_grid(now + dt.timedelta(minutes=10))
    if last and last + dt.timedelta(hours=SLOT_HOURS) > nxt:
        nxt = last + dt.timedelta(hours=SLOT_HOURS)
    waiting = sorted(((n, f, a) for n, (f, a) in disk.items()
                      if not AS.parse(a.get("publish_at")) or AS.parse(a.get("publish_at")) > now),
                     key=lambda x: pos.get(x[0], 10**6))
    for n, f, a in waiting:
        if a.get("publish_at") != iso(nxt):
            a["publish_at"] = iso(nxt)
            dump(f, a)
        nxt += dt.timedelta(hours=SLOT_HOURS)
    if waiting:
        print(f"scheduled {len(waiting)} articles; the last at {iso(nxt - dt.timedelta(hours=SLOT_HOURS))}")


def reindex():
    """data/articles/index.json, rebuilt from the article files (so parallel writers never lose each other's items)"""
    path = os.path.join(ADIR, "index.json")
    old = {x.get("slug"): x for x in (load(path, {}) or {}).get("items") or []}
    items = []
    for f in glob.glob(os.path.join(ADIR, "*.json")):
        b = os.path.basename(f)
        if b == "index.json" or b.startswith("_"):
            continue
        a = load(f, {}) or {}
        if not a.get("slug") or not a.get("text"):
            continue
        tr = a["text"]
        it = dict(old.get(a["slug"]) or {})
        it.update({"slug": a["slug"], "date": a.get("date"), "author": a.get("author") or "Omid Dabbaghchi Mokri",
                   "cat": a.get("cat"), "level": a.get("level"), "markets": a.get("markets") or [],
                   "title": {lg: (tr.get(lg) or {}).get("title") for lg in tr},
                   "dek": {lg: (tr.get(lg) or {}).get("dek") for lg in tr},
                   "read_min": a.get("read_min"), "n_refs": len(a.get("refs") or [])})
        for k in ("publish_at", "queue_n", "created_at"):
            if a.get(k) is not None:
                it[k] = a[k]
        items.append(it)
    items.sort(key=lambda x: (AS.sort_key(x), x["slug"]), reverse=True)
    dump(path, {"updated_at": iso(dt.datetime.now(dt.timezone.utc)), "items": items})
    print(f"index: {len(items)} articles ({sum(1 for x in items if not AS.visible(x))} waiting for their time)")


def collect(dirs):
    q = load_queue()
    have = articles_on_disk(ADIR)
    added = writers = spent = 0
    for d in dirs:
        for f in glob.glob(os.path.join(d, "**", "*.json"), recursive=True):
            b = os.path.basename(f)
            if b == "_fails.json":
                fl = load(f, {}) or {}
                writers += 1
                spent += 1 if fl.pop("__spent", False) else 0
                for n, why in fl.items():
                    q["fails"][n] = int(q["fails"].get(n, 0)) + 1
                continue
            if b.startswith("_") or b == "index.json":
                continue
            a = load(f, {}) or {}
            n = a.get("queue_n")
            if not n or int(n) in have or not a.get("text"):
                continue
            shutil.copy(f, os.path.join(ADIR, b))
            have[int(n)] = (os.path.join(ADIR, b), a)
            q["fails"].pop(str(n), None)
            added += 1
    save_queue(q)
    print(f"collected {added} new articles")
    if writers and spent == writers and not added:
        # every writer was turned away by Google's daily limit: no more starts until the quota day turns
        dump(os.path.join(QDIR, "_spent.json"), {"quota_day": quota_day(), "at": iso(dt.datetime.now(dt.timezone.utc))})
        print("the keys are spent for this quota day")
    schedule()
    reindex()


def quota_day():
    """Google resets the free tier's daily limits at midnight Pacific time"""
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo("America/Los_Angeles")).date().isoformat()
    except Exception:  # noqa: BLE001
        return (dt.datetime.utcnow() - dt.timedelta(hours=8)).date().isoformat()


def left():
    """titles still to write (counting the ones not made yet up to 1000, leaving out titles that failed three times)"""
    q = load_queue()
    done = set(articles_on_disk(ADIR))
    dead = {int(n) for n, c in q["fails"].items() if str(n).isdigit() and int(c) >= MAX_FAILS}
    todo = sum(1 for x in q["items"] if x["n"] not in done and x["n"] not in dead)
    return todo + max(0, TARGET - len(q["items"]))


def status():
    q = load_queue()
    disk = articles_on_disk(ADIR)
    now = dt.datetime.now(dt.timezone.utc)
    shown = sum(1 for _, a in disk.values() if AS.visible(a, now))
    print(f"titles {len(q['items'])} (owner {sum(1 for x in q['items'] if x['by'] == 'omid')}), written {len(disk)}, "
          f"on the site {shown}, waiting {len(disk) - shown}, failed titles {len(q['fails'])}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--titles", action="store_true")
    ap.add_argument("--write")
    ap.add_argument("--count", type=int, default=6)
    ap.add_argument("--seconds", type=float, default=2700)
    ap.add_argument("--out", default="/tmp/articles-queue")
    ap.add_argument("--collect", nargs="*")
    ap.add_argument("--reindex", action="store_true")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--left", action="store_true", help="print how many titles are still to write")
    a = ap.parse_args()
    if a.left:
        print(left())
        return
    if a.titles:
        q = load_queue()
        if not os.path.exists(QFILE):
            save_queue(q)
        make_titles()
    if a.write:
        write(a.write, a.count, a.out, a.seconds)
    if a.collect is not None:
        collect(a.collect)
    if a.reindex:
        reindex()
    if a.status or not (a.titles or a.write or a.collect is not None or a.reindex):
        status()


if __name__ == "__main__":
    main()
