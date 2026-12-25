#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""
A bad data file is never published (owner 2026-12-25: «جلوی موارد اینچنین رو بگیر … که از اشتباهات اینچنین تکرار نکنه»).

Every file this looks at is held against its last good copy. A file that does not open, is broken off half way, is empty
where the last one was not (market files), has lost a large part of its markets, or is older than the last one is thrown away and the
last good copy takes its place; what happened is printed as a warning and kept in data/keep.json for scripts/health.py.

  python3 scripts/data_keep.py --commit    before a workflow commits data: every changed data/**.json against the
                                           repository's own last version (git HEAD)
  python3 scripts/data_keep.py --publish   on the finished site, before the upload: the files /market/ cannot do without
                                           (CORE below) and its scripts. The last good copy is the repository's, else the
                                           live site's. When one is bad and no good copy can be read, this step fails and
                                           nothing is deployed: the live site stays as it is.

A candle file of a store (data/ohlc, data/fxo) that goes back takes its market's entry in the store's index with it, so
the next run asks again for the candles that were lost. A file taken away on purpose is left alone unless it is in CORE.
Test: python3 tests/test_data_keep.py
"""
import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request

ROOT = os.environ.get("EK_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("EK_SITE") or "https://entekhab.net"
# file → (where its markets are, the least share of the last count it may have, where its time is)
CORE = {
    "data/logos/index.json": ("", 0.8, ""),
    "data/last.json": ("p", 0.8, "t"),
    "data/market.json": ("coins", 0.6, "updated_at"),
    "data/mm.json": ("c", 0.6, "t"),
    "data/markets/index.json": ("items", 0.8, "updated_at"),
    "data/fx/latest.json": ("r", 0.8, "at"),
    "data/fx/USDT.json": ("v", 0.9, "to"),
    "data/iran_daily.json": ("series", 0.8, "updated_at"),
    "data/quotes.json": ("q", 0.6, "t"),
    "data/ohlc/index.json": ("s", 0.9, "t"),
    "data/fxo/index.json": ("s", 0.9, "t"),
}
MARKET = re.compile(r"^data/(ohlc|fxo|fx|markets|funds|candles|logos)/")      # an empty file there is never right; elsewhere (a queue that was worked off) it can be
CHUNK = re.compile(r"^data/(ohlc|fxo)/([A-Z0-9_]+)/([0-9a-z]+)/[^/]+\.json$")


def when(x):
    try:
        t = dt.datetime.fromisoformat(str(x).replace("Z", "+00:00"))
        return (t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)).timestamp()
    except ValueError:
        return None


def parse(raw):
    try:
        return json.loads(raw)
    except (ValueError, TypeError):
        return None


def size(v):
    return len(v) if isinstance(v, (list, dict, str)) else 1


def why(path, new, old):
    """what is wrong with the new bytes of a file, given the last good ones (None: there are none); '' when nothing is"""
    if not new or not new.strip():
        return "empty"
    n, o = parse(new), parse(old) if old else None
    if n is None:
        return "does not open (broken off or not JSON)" if new.strip() != b"null" or (o not in (None,)) else ""
    if (path in CORE or MARKET.match(path)) and isinstance(o, (list, dict)) and size(o) and not (isinstance(n, type(o)) and size(n)):
        return "empty, the last one had %d" % size(o)
    m = CHUNK.match(path)
    if m:
        if not isinstance(n, list) or not n:
            return "no candles"
        t = [r[0] for r in n if isinstance(r, list) and len(r) >= 5 and all(isinstance(x, (int, float)) for x in r[:5]) and min(r[1:5]) > 0]
        if len(t) != len(n) or any(b <= a for a, b in zip(t, t[1:])):
            return "candles out of order or without a price"
        if o and (len(n) < len(o) or n[-1][0] < o[-1][0]):       # closed candles only ever get more
            return "%d candles, the last one had %d" % (len(n), len(o))
        return ""
    if path in CORE:
        key, least, tk = CORE[path]
        a = n.get(key) if key and isinstance(n, dict) else n
        b = o.get(key) if key and isinstance(o, dict) else o
        if not isinstance(a, (list, dict)) or not a:
            return "nothing in «%s»" % (key or "the list")
        if isinstance(b, (list, dict)) and size(a) < least * size(b):
            return "%d entries, the last one had %d" % (size(a), size(b))
        if tk and isinstance(o, dict):
            x, y = when(n.get(tk)), when(o.get(tk))
            if y and (x is None or x < y - 60):
                return "older than the last one (%s, %s)" % (n.get(tk), o.get(tk))
    return ""


def git(*a):
    r = subprocess.run(["git", "-C", ROOT, *a], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def head(path):
    return git("show", "HEAD:" + path)


def read(path):
    try:
        with open(os.path.join(ROOT, path), "rb") as f:
            return f.read()
    except OSError:
        return b""


def write(path, raw):
    p = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".keep", "wb") as f:
        f.write(raw)
    os.replace(p + ".keep", p)


def live(path):
    try:
        q = urllib.request.Request(SITE + "/" + path + "?keep=1", headers={"User-Agent": "entekhab.net site build", "Cache-Control": "no-cache"})
        with urllib.request.urlopen(q, timeout=25) as r:
            return r.read(20_000_000) if r.status == 200 else None
    except Exception:  # noqa: BLE001
        return None


def note(kept):
    """data/keep.json: the last things put back, for health.py and the next look"""
    for path, w in kept:
        print("::warning title=Last good copy kept::%s: %s" % (path, w))
    if not kept:
        return
    old = parse(read("data/keep.json"))
    log = old.get("log", []) if isinstance(old, dict) else []
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    log = [{"t": now, "f": p, "why": w} for p, w in kept] + [x for x in log if isinstance(x, dict)]
    write("data/keep.json", json.dumps({"by": "Omid Dabbaghchi Mokri", "log": log[:60]}, ensure_ascii=False, indent=1).encode())


def back_in_index(store, sym, tf):
    """the store's index says again what the kept candle file holds"""
    p = "data/%s/index.json" % store
    n, o = parse(read(p)), parse(head(p) or b"")
    if not isinstance(n, dict) or not isinstance(o, dict):
        return
    was = ((o.get("s") or {}).get(sym) or {}).get(tf)
    if was:
        n.setdefault("s", {}).setdefault(sym, {})[tf] = was
    for k in ("f", "p"):                                         # where the next run goes on from
        if isinstance(n.get(k), dict) and isinstance(o.get(k), dict) and sym in o[k]:
            n[k][sym] = o[k][sym]
    write(p, json.dumps(n, separators=(",", ":")).encode())


def commit():
    ch = git("status", "--porcelain", "--untracked-files=no", "--", "data") or b""
    kept, new = [], git("ls-files", "--others", "--exclude-standard", "--", "data") or b""
    files = [(ln[3:].strip().strip('"'), ln[:2]) for ln in ch.decode("utf-8", "replace").splitlines() if ln[3:].strip()]
    files += [(p, "??") for p in new.decode("utf-8", "replace").splitlines() if p]
    for path, st in files:
        if not path.endswith(".json") or path == "data/keep.json":
            continue
        gone = not os.path.exists(os.path.join(ROOT, path))
        if gone and path not in CORE:
            continue
        old = None if st == "??" else head(path)
        w = "gone" if gone else why(path, read(path), old)
        if not w:
            continue
        if old:
            write(path, old)
        else:                                                    # a new file that is broken from its first day
            os.remove(os.path.join(ROOT, path))
        kept.append((path, w))
        m = CHUNK.match(path)
        if m:
            back_in_index(*m.groups())
    note(kept)
    print("data_keep: %d changed files looked at, %d put back" % (len(files), len(kept)))
    return 0


def scripts():
    """every script /market/ opens is there and is whole JavaScript"""
    try:
        with open(os.path.join(ROOT, "market", "index.html"), encoding="utf-8") as f:
            page = f.read()
    except OSError:
        return ["market/index.html: missing"]
    bad, node = [], shutil.which("node")
    for src in sorted(set(re.findall(r'<script[^>]+src="(/assets/[^"?]+\.js)', page))):
        p = os.path.join(ROOT, src.lstrip("/"))
        if not os.path.exists(p) or os.path.getsize(p) < 20:
            bad.append(src + ": missing or empty")
        elif node:
            r = subprocess.run([node, "--check", p], capture_output=True, text=True)
            if r.returncode:
                bad.append("%s: %s" % (src, (r.stderr.strip().splitlines() or ["does not parse"])[-1][:160]))
    return bad


def publish():
    kept, lost = [], []
    for path in CORE:
        now, h = read(path), head(path)
        w = why(path, now, h)
        if not w:
            continue
        good = h if h and not why(path, h, None) else None
        if not good:
            good = live(path)
            good = good if good and not why(path, good, None) else None
        if good:
            write(path, good)
            kept.append((path, w or "missing"))
        else:
            lost.append("%s: %s, and no good copy could be read" % (path, w))
    lost += scripts()
    note(kept)
    for x in lost:
        print("::error title=Not published::" + x)
    print("data_keep: %d core files, %d put back, %d lost" % (len(CORE), len(kept), len(lost)))
    return 1 if lost else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--commit", action="store_true")
    a.add_argument("--publish", action="store_true")
    a = a.parse_args()
    try:
        return commit() if a.commit else publish()
    except Exception as e:  # noqa: BLE001   an error in the guard itself never holds the site up
        print("::warning title=data_keep::%s: %s" % (type(e).__name__, str(e)[:200]))
        return 0


if __name__ == "__main__":
    sys.exit(main())
