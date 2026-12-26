#!/usr/bin/env python3
"""The pictures of posts and cards: the small copies exist before the pages that name them, and every page asks for the small one.

2026-12-26: the full release made the WebP copies after the pages. build_pages.py names a copy only when it is there, so 290 post pages
asked for the original (364 KB on average) instead of a copy (92 KB); the light rebuild had the right order, and the site changed between
the two. Author: Omid Dabbaghchi Mokri.
"""
import os
import re
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
bad = 0


def ok(name, cond):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + name)


for f in ("update.yml", "pages.yml"):
    s = open(os.path.join(ROOT, ".github", "workflows", f), encoding="utf-8").read()
    a, b = s.find("scripts/webp.py"), s.find("run: python scripts/build_pages.py")
    ok(f"{f}: the small copies are made before the pages", 0 < a < b)

w = open(os.path.join(ROOT, "scripts", "webp.py"), encoding="utf-8").read()
ok("the pictures of the dossier and of /onchain/ get small copies", 'glob("data/deepimg/*.jpg")' in w and 'glob("data/analysis/*.jpg")' in w)

import build_pages as BP  # noqa: E402
from PIL import Image  # noqa: E402

keep = BP.ROOT
with tempfile.TemporaryDirectory() as t:
    BP.ROOT = t
    BP._DIMS.clear()
    os.makedirs(os.path.join(t, "data", "analysis"))
    im = Image.new("RGB", (1080, 1350), (20, 20, 24))
    im.save(os.path.join(t, "data", "analysis", "1.jpg"))
    h = BP.card_img("/data/analysis/1.jpg")
    ok("no copy there: the original alone, its room kept", h.startswith("<img ") and 'width="1080" height="1350"' in h and "webp" not in h)
    im.save(os.path.join(t, "data", "analysis", "1.webp"))
    im.resize((540, 675)).save(os.path.join(t, "data", "analysis", "1-540.webp"))
    h = BP.card_img("/data/analysis/1.jpg")
    ok("copies there: both are offered, the original stays for old browsers",
       "/data/analysis/1-540.webp 540w, /data/analysis/1.webp 1080w" in h and 'src="/data/analysis/1.jpg"' in h and "sizes=" in h)
    ok("a card further down waits until the reader comes near", 'loading="lazy"' in h and "fetchpriority" not in h)
    h = BP.card_img("/data/analysis/1.jpg", lead=True)
    ok("the first card's picture loads first", 'fetchpriority="high"' in h and "lazy" not in h)
    BP.ROOT = keep
    BP._DIMS.clear()

src = open(os.path.join(ROOT, "scripts", "build_pages.py"), encoding="utf-8").read()
ok("the dossier and /onchain/ use the helper", len(re.findall(r"card_img\(img, lead=|, card_img\)", src)) == 2)
print("\nALL PASS" if not bad else f"\n{bad} FAILED")
sys.exit(1 if bad else 0)
