#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
No page that is live may fall off the site because one builder stopped.

On 2026-12-24 the map's builder stopped on one lesson, the builders after it never ran, and the deploy went out
without /journal/, /floor/, /notes/ and others: 404 for the visitors. This step runs last, on the finished site, just
before the upload, in both workflows that deploy (pages.yml, update.yml):

  1. it reads the list of pages of the site that is live now (/pages-list.txt, written by the deploy before);
  2. a main page (/journal/, /de/journal/, /krd/journal/ ...) that is live and missing from this build, or a whole part
     of a section (5 pages or more, and over a fifth of it), gets its last good copy back, read from the live site;
  3. if such a copy cannot be read, the step fails, so nothing is deployed and the live site stays as it is;
  4. it writes the new list for the next deploy.

A page taken off on purpose goes into scripts/pages_removed.txt, one address to a line, a folder with all below it.
Single deeper pages that go (a renamed article) are only named in the log. A page the live site does not have either
(404) has nothing to keep. An error in this step itself never holds up a deploy.

Run: python3 scripts/pages_keep.py [--root DIR] [--site https://entekhab.net]      Test: python3 tests/test_pages_keep.py
"""
import argparse
import concurrent.futures
import os
import re
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE = "https://entekhab.net"
LIST = "pages-list.txt"
REMOVED = os.path.join(HERE, "pages_removed.txt")
CORE = os.path.join(HERE, "pages_core.txt")      # read when the live list cannot be: the main pages
SKIP = {"lite", ".git", ".github", "node_modules", "scripts", "tests", "server", "cloudflare"}
MIN_PART, PART = 5, 0.20                         # a section loses this much: not a rename, a builder that stopped
MOST = 4000                                      # more than this missing: the build itself is broken
SAFE = re.compile(r"^[^\\?#%\x00-\x1f]+$")


def read_list(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return [x for x in (line.split("#", 1)[0].strip().strip("/") for line in f) if x]


def clean(paths):
    return {p for p in paths if p and SAFE.match(p) and not any(s in ("", ".", "..") for s in p.split("/"))
            and p.split("/")[0] not in SKIP}


def built(root):
    out = set()
    for dp, dirs, files in os.walk(root):
        if dp == root:
            dirs[:] = [d for d in dirs if d not in SKIP and not d.startswith(".")]
        if "index.html" in files and dp != root:
            out.add(os.path.relpath(dp, root).replace(os.sep, "/"))
    return clean(out)


def languages(pages):
    return {p.split("/")[0] for p in pages if p.count("/") == 1 and p.endswith("/heatmap")}


def split(page, langs):
    """(is it a main page, its section): de/journal -> (True, de:journal), academy/s1/x -> (False, academy)"""
    seg, pre = page.split("/"), ""
    while len(seg) > 1 and (seg[0] in langs or (pre and seg[0] == "kmr")):
        pre += seg.pop(0) + ":"
    return len(seg) == 1, pre + seg[0]


def to_keep(live, here, removed=()):
    """(pages to bring back, main ones among them, single pages that only go into the log)"""
    gone = {p for p in live - here if not any(p == r or p.startswith(r + "/") for r in removed)}
    langs, size, lost = languages(live | here), {}, {}
    for p in live:
        s = split(p, langs)[1]
        size[s] = size.get(s, 0) + 1
    for p in gone:
        lost.setdefault(split(p, langs)[1], set()).add(p)
    main = {p for p in gone if split(p, langs)[0]}
    back = set(main)
    for s, ps in lost.items():
        if len(ps) >= MIN_PART and len(ps) > PART * size[s]:
            back |= ps
    return back, main, gone - back


def get(url, tries=3):
    """(status, bytes): 200, 404, or 0 when it could not be read"""
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "entekhab.net site build", "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.status, r.read(12_000_000)
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return 404, b""
        except Exception:
            pass
        time.sleep(1.5 * (i + 1))
    return 0, b""


def fetch(site, root, page):
    st, body = get(f"{site}/{urllib.request.quote(page)}/")
    if st == 404:
        return page, "gone"
    if st != 200 or len(body) < 200 or b"</html>" not in body[-4000:].lower():
        return page, "fail"
    to = os.path.join(root, *page.split("/"))
    os.makedirs(to, exist_ok=True)
    with open(os.path.join(to, "index.html"), "wb") as f:
        f.write(body)
    return page, "ok"


def run(root, site, removed=REMOVED, core=CORE):
    here = built(root)
    st, body = get(f"{site}/{LIST}?v={int(time.time())}")
    live = clean(body.decode("utf-8", "replace").split("\n")) if st == 200 else set()
    if len(live) < 50:
        live = clean(read_list(core))
        print(f"pages: the live list could not be read ({st}); the main pages of pages_core.txt are checked")
    back, main, rest = to_keep(live, here, read_list(removed))
    if len(back) > MOST:
        print(f"::error::pages: {len(back)} live pages are missing from this build; nothing is deployed")
        return 1
    got = {"ok": [], "gone": [], "fail": []}
    if back:
        with concurrent.futures.ThreadPoolExecutor(12) as pool:
            for page, how in pool.map(lambda p: fetch(site, root, p), sorted(back)):
                got[how].append(page)
    if got["ok"]:
        print(f"::warning::pages: {len(got['ok'])} live pages were not built this time; their last good copy stays: "
              + ", ".join(sorted(got["ok"], key=lambda p: (p.count('/'), p))[:25]))
    if got["fail"]:
        print(f"::error::pages: {len(got['fail'])} live pages were not built and their live copy could not be read, "
              "so nothing is deployed and the live site stays as it is: " + ", ".join(got["fail"][:25]))
        return 1
    if rest:
        print(f"pages: {len(rest)} single pages are no longer built: " + ", ".join(sorted(rest)[:15]))
    now = sorted(here | set(got["ok"]))
    with open(os.path.join(root, LIST), "w", encoding="utf-8") as f:
        f.write("\n".join(now) + "\n")
    print(f"pages: {len(now)} pages in this deploy, {len(live)} checked against the live site, {len(got['ok'])} kept")
    return 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--root", default=ROOT)
    a.add_argument("--site", default=SITE)
    a = a.parse_args()
    try:
        return run(a.root, a.site.rstrip("/"))
    except Exception as e:
        print(f"::warning::pages: the check itself stopped ({type(e).__name__}: {e}); the deploy goes on")
        return 0


if __name__ == "__main__":
    sys.exit(main())
