#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The second host of the site's heavy files: https://data.entekhab.net (repository omidmokri/coinkurd-data).

GitHub Pages takes at most 1 GB per site. That repository reads data/ohlc, data/fxo, data/deepimg and data/postimg from
this one twice a day and publishes them on a site of its own, with a manifest of every file. So the main site can leave
the old, closed price files out of its own upload:

  data/ohlc|fxo/<SYM>/1h/YYYY-MM.json      older than the running month and the KEEP_M months before it
  data/ohlc/<SYM>/4h/YYYY.json             older than last year
  data/fxo/<PAIR>/15m/YYYY-MM-DD.json      older than KEEP_D days

Everything a page needs at once stays here: both index files, all daily and weekly candles, and the recent months.
assets/pro/data.js (P.storeFile) reads an old file from the second host and falls back to this one, and the other way
round; far() there and far() here say the same thing.

A file is left out only when the second host's manifest lists it with the same checksum. No manifest, an old one or a
different file: it stays in the upload, so the site is never missing a candle.

  --hold DIR      moves those files out of data/ into DIR; run just before the upload, on a CI run's own copy
  --restore DIR   puts everything back exactly as it was
  --plan          only says what would be left out

Run: python3 scripts/data_host.py --hold DIR | --restore DIR | --plan [--root DIR] [--manifest FILE]
Test: python3 tests/test_data_host.py
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = "https://data.entekhab.net"
KEEP_M = 3                                      # the homepage's 1-hour chart reads the running month and the two before it
KEEP_D = 100
STALE = 4 * 86400                               # a manifest older than this: the second host has stopped, hold nothing
PAT = re.compile(r"^data/(ohlc|fxo)/([A-Z0-9_]+)/(1h|4h|15m)/(\d{4}(?:-\d\d(?:-\d\d)?)?)\.json$")


def far(rel, now):
    """True when the file is old enough to live on the second host only (the same rule as far() in assets/pro/data.js)"""
    m = PAT.match(rel)
    if not m:
        return False
    tf, k = m.group(3), m.group(4)
    if tf == "1h" and len(k) == 7:
        return int(k[:4]) * 12 + int(k[5:]) - 1 < now.year * 12 + now.month - 1 - KEEP_M
    if tf == "4h" and len(k) == 4:
        return int(k) < now.year - 1
    if tf == "15m" and len(k) == 10:
        return k < (now - datetime.timedelta(days=KEEP_D)).strftime("%Y-%m-%d")
    return False


def manifest(path=None, now=None):
    """the second host's list of files -> {path: checksum}, empty when it cannot be trusted"""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    blob = None
    if path:
        blob = open(path, "rb").read()
    else:
        for i in range(3):
            try:
                q = urllib.request.Request(f"{HOST}/manifest.json?v={int(time.time())}", headers={"User-Agent": "entekhab.net build"})
                with urllib.request.urlopen(q, timeout=40) as r:
                    blob = r.read(20 * 1024 * 1024)
                break
            except Exception as ex:  # noqa: BLE001
                print(f"data_host: manifest try {i + 1}: {ex}")
                time.sleep(4 * (i + 1))
    try:
        m = json.loads(blob or b"")
        t = datetime.datetime.strptime(m["t"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
        if (now - t).total_seconds() > STALE:
            print(f"::warning::data_host: the second host's manifest is from {m['t']}: nothing is left out")
            return {}
        return {k: v for k, v in m["f"].items() if isinstance(k, str) and isinstance(v, str)}
    except Exception as ex:  # noqa: BLE001
        print(f"::warning::data_host: no usable manifest ({ex}): nothing is left out")
        return {}


def plan(root, there, now=None):
    """-> (files to leave out, their bytes, old files that stay because the second host does not have the same one)"""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    out, size, kept = [], 0, 0
    for base in ("data/ohlc", "data/fxo"):
        for folder, _, names in os.walk(os.path.join(root, base)):
            for n in names:
                p = os.path.join(folder, n)
                rel = os.path.relpath(p, root).replace(os.sep, "/")
                if not far(rel, now):
                    continue
                blob = open(p, "rb").read()
                if there.get(rel) == hashlib.sha256(blob).hexdigest()[:16]:
                    out.append(rel)
                    size += len(blob)
                else:
                    kept += 1
    return sorted(out), size, kept


def move(files, a, b):
    for rel in files:
        dst = os.path.join(b, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.move(os.path.join(a, rel), dst)


def restore(root, keep):
    files = [os.path.relpath(os.path.join(f, n), keep) for f, _, ns in os.walk(keep) for n in ns]
    move(files, keep, root)
    return len(files)


def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--hold")
    g.add_argument("--restore")
    g.add_argument("--plan", action="store_true")
    ap.add_argument("--root")
    ap.add_argument("--manifest")
    a = ap.parse_args()
    if not a.plan and not a.root and not os.environ.get("GITHUB_ACTIONS"):
        sys.exit("only on a CI run's own copy (GITHUB_ACTIONS), or on a folder given with --root")
    root = os.path.abspath(a.root or ROOT)
    if a.restore:
        print(f"data_host: {restore(root, a.restore)} files put back")
        return
    files, size, kept = plan(root, manifest(a.manifest))
    if a.hold:
        if os.path.isdir(a.hold) and os.listdir(a.hold):
            sys.exit(f"{a.hold} is not empty: something is held there already")
        move(files, root, a.hold)
    print(f"data_host: {len(files)} old price files ({size / 1e6:.0f} MB) are read from {HOST}; {kept} old ones stay here")


if __name__ == "__main__":
    main()
