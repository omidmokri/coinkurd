#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
A language code Google understands beside each one it does not.

Google reads hreflang only as an ISO 639-1 (two-letter) code with an optional ISO 15924 script. The site's own codes
for Sorani (ckb), Kurmanji (kmr) and Filipino (fil) have three letters, so Google passes over those links. The codes
stay: browsers, screen readers, other search engines and the site's own language switch (assets/chrome.js, assets/ar.js)
use them. This step adds a second link to the same address right after each:

    ckb -> ku-Arab     Kurdish in the Arabic script
    kmr -> ku-Latn     Kurdish in the Latin script
    fil -> tl          Tagalog, the two-letter code Filipino is listed under

Balochi (bal) has no two-letter code and stays as it is. Only the links in <head> and the ones in a sitemap
(xhtml:link) are touched; addresses, <html lang> and everything a reader sees stay the same.

Runs on the built site after scripts/krd_paths.py (so the addresses are final), in pages.yml and update.yml. A second
run changes nothing.
Run: python3 scripts/seo_hreflang.py [root]          Test: python3 tests/test_seo_small.py
"""
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GOOGLE = {"ckb": "ku-Arab", "kmr": "ku-Latn", "fil": "tl"}
SKIP_TOP = {".git", ".github", "node_modules", "__pycache__", "scripts", "tests", "data", "assets", "tts", "tts_check", "i18n",
            "android", "windows", "chrome-extension", "cloudflare", "content", "fonts", "img", "postimg", "lite", "offline"}
LINK = re.compile(r'<(xhtml:link|link)\s+rel="alternate"\s+hreflang="(' + "|".join(GOOGLE) + r')"\s+href="([^"]*)"\s*(/?)>')


def add(s):
    """the page (or sitemap) with a Google code after each code Google does not know -> (text, links added)"""
    n = 0

    def twin(m):
        nonlocal n
        t = f'<{m.group(1)} rel="alternate" hreflang="{GOOGLE[m.group(2)]}" href="{m.group(3)}"{m.group(4)}>'
        if s.startswith(t, m.end()):
            return m.group(0)
        n += 1
        return m.group(0) + t
    return LINK.sub(twin, s), n


def one(path):
    try:
        with open(path, encoding="utf-8") as f:
            s = f.read()
    except (OSError, UnicodeDecodeError):
        return 0
    if 'hreflang="' not in s:
        return 0
    t, n = add(s)
    if n:
        with open(path, "w", encoding="utf-8") as f:
            f.write(t)
    return n


def files(root):
    for dp, dns, fns in os.walk(root):
        rel = os.path.relpath(dp, root)
        if rel == ".":
            dns[:] = [d for d in dns if d not in SKIP_TOP and not d.startswith(".")]
        for fn in fns:
            if fn.endswith(".html") or (fn.endswith(".xml") and "sitemap" in fn):
                yield os.path.join(dp, fn)


def main(root=ROOT):
    fs = list(files(root))
    with ProcessPoolExecutor() as ex:
        done = list(ex.map(one, fs, chunksize=64))
    print(f"hreflang: {sum(done)} links with a code Google reads added in {sum(1 for n in done if n)} files (of {len(fs)})")
    return sum(done)


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
