#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
<lastmod> for the sitemap entries that have none: the day the page's own text last really changed.

Google uses <lastmod> only while it is right ("the last significant update to the page"), so the time of the build
must never stand there: the site is rebuilt every few minutes and most pages are the same as before. The language
copies (sitemap-langs.xml, ~1,900 addresses) and the single pages had no date, or the market data's.

How, for each address without a <lastmod>:
  1. an article's own date, when its page carries one (article:modified_time / published_time, or dateModified /
     datePublished in its structured data);
  2. otherwise the page's text is compared with the last published build. A fingerprint of every page (its title,
     description and the sentences of its content; no digits, no menus, no order, so a price that moved or a list that
     re-sorted is not a change) is published with the site in /i18n/lastmod.json, beside the day it last changed.
     Same fingerprint: the day stays. Different: today. A page seen for the first time gets no date until its text
     changes once, because nobody can say when it last did.

The last build's file is read from the live site. When it cannot be read (anything but "not there yet"), this build
gives no dates and publishes its fingerprints alone; dates come back as pages change.

Runs last on the built site, after scripts/krd_paths.py (final addresses), in pages.yml and update.yml.
Run: python3 scripts/seo_lastmod.py [root] [--prev FILE]          Test: python3 tests/test_seo_small.py
"""
import argparse
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://entekhab.net"
STATE = "i18n/lastmod.json"
VERSION = 1                       # bump when fingerprint() changes: the days are kept, only the fingerprints are new
SITEMAPS = ("sitemap-langs.xml", "sitemap.xml")
MIN_WORDS = 4                     # shorter texts are labels, names and values

DROP = re.compile(r"<(script|style|svg|noscript|template|nav|header|footer|select)\b.*?</\1\s*>", re.S | re.I)
MAIN = re.compile(r"<main\b[^>]*>(.*)</main>", re.S | re.I)
BODY = re.compile(r"<body\b[^>]*>(.*)", re.S | re.I)
TITLE = re.compile(r"<title>(.*?)</title>", re.S | re.I)
DESC = re.compile(r"<meta\s+name=[\"']description[\"']\s+content=(?:\"([^\"]*)\"|'([^']*)')", re.I)
MODIFIED = re.compile(r"<meta\s+property=[\"']article:modified_time[\"']\s+content=[\"']([^\"']+)[\"']", re.I)
PUBLISHED = re.compile(r"<meta\s+property=[\"']article:published_time[\"']\s+content=[\"']([^\"']+)[\"']", re.I)
LD_DATE = [re.compile(r'"' + k + r'"\s*:\s*"([^"]+)"') for k in ("dateModified", "datePublished")]      # its structured data
TAG = re.compile(r"<(?!/?(?:b|i|em|strong|a|span|small|bdi|sup|sub|code|u)\b)[^>]*>", re.I)      # a block ends a sentence
INLINE = re.compile(r"<[^>]*>")
WORD = re.compile(r"(?!\b[A-Z]{2,12}\b)\b[^\W\d_]{2,}")            # not BTC, ETH, USDT …: which coin leads a list is no change of text
ENTRY = re.compile(r"<url>\s*<loc>([^<]+)</loc>(.*?)</url>", re.S)
DAY = re.compile(r"\d{4}-\d\d-\d\d(?:T[\d:.]+(?:Z|[+-]\d\d:\d\d))?$")


def fingerprint(page):
    """what the page says, without what moves by itself"""
    head = page[:60000]
    t, d = TITLE.search(head), DESC.search(head)
    out = {" ".join(WORD.findall(html.unescape(x))) for x in ((t.group(1) if t else ""), ((d.group(1) or d.group(2) or "") if d else ""))}
    m = MAIN.search(page) or BODY.search(page)
    body = DROP.sub(" ", m.group(1) if m else page)
    for part in TAG.split(body):
        w = WORD.findall(html.unescape(INLINE.sub(" ", part)))
        if len(w) >= MIN_WORDS:
            out.add(" ".join(w))
    return hashlib.sha1("\n".join(sorted(out)).encode()).hexdigest()[:16]


def file_of(root, url):
    p = url[len(SITE):].split("?")[0].split("#")[0].lstrip("/")
    f = os.path.join(root, p)
    if p == "" or p.endswith("/") or os.path.isdir(f):
        f = os.path.join(f, "index.html")
    return f


def read(job):
    """(path of the address, its own article date or "", its fingerprint); None when there is no such page"""
    root, url = job
    try:
        with open(file_of(root, url), encoding="utf-8", errors="replace") as f:
            s = f.read()
    except OSError:
        return None
    head = s[:60000]
    own = MODIFIED.search(head) or LD_DATE[0].search(head) or PUBLISHED.search(head) or LD_DATE[1].search(head)
    own = own.group(1).strip() if own and DAY.match(own.group(1).strip()) else ""
    return url[len(SITE):], own, fingerprint(s)


def previous(path=None):
    """(the last build's {address: [fingerprint, day or ""]}, its version). An empty one when there is none yet, None
    when it cannot be read"""
    try:
        if path:
            with open(path, encoding="utf-8") as f:
                j = json.load(f)
        else:
            j = None
            for i in range(3):
                try:
                    rq = urllib.request.Request(f"{SITE}/{STATE}?t={int(time.time())}", headers={"User-Agent": "entekhab-build"})
                    with urllib.request.urlopen(rq, timeout=25) as r:
                        j = json.load(r)
                    break
                except urllib.error.HTTPError as e:
                    if e.code == 404:
                        return {}, VERSION
                    err = e
                except (OSError, ValueError) as e:
                    err = e
                time.sleep(4 * (i + 1))
            if j is None:
                print(f"::warning::sitemap dates: the last build's list could not be read ({err}); no dates this time")
                return None, 0
        u = j.get("u")
        return ({k: v for k, v in u.items() if isinstance(v, list) and len(v) == 2} if isinstance(u, dict) else {}), j.get("v")
    except FileNotFoundError:
        return {}, VERSION
    except (OSError, ValueError, AttributeError) as e:
        print(f"::warning::sitemap dates: the last build's list is not readable ({e}); no dates this time")
        return None, 0


def main(root=ROOT, prev=None, now=None):
    today = (now or datetime.now(timezone.utc)).strftime("%Y-%m-%d")
    maps, jobs = {}, []
    for name in SITEMAPS:
        p = os.path.join(root, name)
        if os.path.isfile(p):
            with open(p, encoding="utf-8") as f:
                maps[name] = f.read()
            jobs += [(root, html.unescape(u).strip()) for u, rest in ENTRY.findall(maps[name])
                     if "<lastmod>" not in rest and html.unescape(u).strip().startswith(SITE + "/")]
    jobs = list(dict.fromkeys(jobs))
    with ProcessPoolExecutor() as ex:
        rows = [r for r in ex.map(read, jobs, chunksize=8) if r]
    old, version = previous(prev)
    state, date = {}, {}
    new = changed = 0
    for path, own, fp in rows:
        if own:
            date[path] = own
            continue
        was = (old or {}).get(path)
        if not was:
            day, new = "", new + 1
        elif was[0] == fp or version != VERSION:
            day = was[1]
        else:
            day, changed = today, changed + 1
        state[path] = [fp, day]
        if day:
            date[path] = day

    def put(m):
        d = date.get(html.unescape(m.group(1)).strip()[len(SITE):])
        return m.group(0) if not d or "<lastmod>" in m.group(2) else f"<url><loc>{m.group(1)}</loc><lastmod>{html.escape(d)}</lastmod>{m.group(2)}</url>"
    for name, s in maps.items():
        with open(os.path.join(root, name), "w", encoding="utf-8") as f:
            f.write(ENTRY.sub(put, s))
    os.makedirs(os.path.join(root, os.path.dirname(STATE)), exist_ok=True)
    with open(os.path.join(root, STATE), "w", encoding="utf-8") as f:
        json.dump({"v": VERSION, "u": dict(sorted(state.items()))}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"sitemap dates: {len(rows)} addresses had none; {len(date)} have one now "
          f"({len(rows) - len(state)} articles' own, {changed} changed today, {new} seen for the first time and left without)")
    return {"date": date, "state": state, "changed": changed, "new": new}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("root", nargs="?", default=ROOT)
    ap.add_argument("--prev", help="read the last build's list from this file instead of the live site")
    o = ap.parse_args()
    main(os.path.abspath(o.root), o.prev)
