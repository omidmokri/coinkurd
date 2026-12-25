#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Checks for the lite copy of the site (scripts/build_lite.py) on a small made-up site.
Run: python3 tests/test_lite.py"""
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "scripts"))
import build_lite as B  # noqa: E402

PAGE = """<!DOCTYPE html><html lang="{lang}" dir="{dir}"><head><meta charset="utf-8"><title>{title} | entekhab.net</title>
<meta name="description" content="توضیح صفحه">
<script>var heavy=1</script><style>body{{color:red}}</style><link rel="stylesheet" href="/assets/x.css"></head><body>
<!--ek:header--><header><a href="/">منو</a><a href="/market/">بازار</a></header><!--/ek:header-->
<main><h1>{title}</h1><p>متن اول <b>مهم</b> با <a href="/about/">پیوند</a> و <a href="https://example.com/x">بیرونی</a>
و <a href="javascript:alert(1)">بد</a>.</p><img src="/a.webp" alt="عکس"><svg><text>svg</text></svg>
<div><div><div><p>تو در تو</p></div></div></div><div data-rl="fa">فارسی</div><div data-rl="en" hidden>English</div>
<div hidden>پنهان</div><canvas>c</canvas><table><tr><td>یک</td><td>دو</td></tr></table>{extra}</main>
<!--ek:footer--><div>فوتر</div><!--/ek:footer--></body></html>"""


def site():
    root = tempfile.mkdtemp()
    os.makedirs(os.path.join(root, "about"))
    os.makedirs(os.path.join(root, "market"))
    os.makedirs(os.path.join(root, "old"))
    os.makedirs(os.path.join(root, "data"))
    os.makedirs(os.path.join(root, "scripts"))
    long = "<p>" + "متن خواندنی " * 60 + "</p>"
    jump = ('<p><a href="#t2">فهرست</a> <a href="#none">هیچ</a> <a href="/market/#box">جعبه</a> <a href="/market/#live">زنده</a></p>'
            '<h2 id="t2">دوم</h2><p id="unused">متن</p>')
    for rel, t, extra in (("index.html", "خانه", long), ("about/index.html", "درباره", long + jump),
                          ("market/index.html", "بازار", '<div><section id="box"><h2>جعبه</h2></section></div><div id="live"></div>')):
        with open(os.path.join(root, rel), "w", encoding="utf-8") as f:
            f.write(PAGE.format(lang="fa", dir="rtl", title=t, extra=extra))
    with open(os.path.join(root, "old/index.html"), "w", encoding="utf-8") as f:
        f.write('<html><head><meta http-equiv="refresh" content="0;url=/about/"></head></html>')
    with open(os.path.join(root, "scripts/index.html"), "w", encoding="utf-8") as f:
        f.write("<html><body>code</body></html>")
    with open(os.path.join(root, "data/ticker.json"), "w", encoding="utf-8") as f:
        f.write('{"c":{"BTC":{"p":45000.4,"ch":1.2},"ETH":{"p":1500,"ch":-0.5}},"g":{"mcap":1.7e12,"btc_d":53.3},"fng":{"v":12}}')
    return root


def main():
    root = site()
    fails = 0

    def ok(cond, what):
        nonlocal fails
        print(("ok   " if cond else "FAIL ") + what)
        fails += 0 if cond else 1
    try:
        B.main(root)
        read = lambda p: open(os.path.join(root, p), encoding="utf-8").read()  # noqa: E731
        a = read("lite/about/index.html")
        ok("<script>" not in a and "heavy" not in a and "<style>body{color:red}" not in a, "page scripts and styles left out")
        ok('<script src="/lite/l.js?v=' in a, "only the lite script")
        ok("svg" not in a.split("<main>")[1] and "<canvas" not in a and "<img" not in a, "no svg, canvas or pictures")
        ok("منو" not in a and "فوتر" not in a, "the full site's header and footer left out")
        ok('<a href="/lite/about/">پیوند</a>' in a, "internal links go to the lite twin")
        ok('href="https://example.com/x" rel="noopener"' in a, "outside links kept, with noopener")
        ok("javascript:" not in a, "javascript: links dropped")
        ok("فارسی" in a and "English" not in a and "پنهان" not in a, "other-language and hidden blocks left out")
        ok("<div><div>" not in a, "boxes inside boxes collapsed")
        ok("<td>یک</td>" in a, "tables kept")
        ok('content="noindex,follow"' in a, "lite pages not indexed")
        ok("/about/?lite=0" in a, "link back to the full page")
        ok("$۴۵,۰۰۰" in a and 'data-k="BTC"' in a, "prices at build time, in the page's digits")
        ok('<h2 id="t2">' in a and '<a href="#t2">' in a and 'id="unused"' not in a, "a jump inside the page lands, other ids are left out")
        ok('href="#none"' not in a and "هیچ" in a, "a jump to nothing keeps its words only")
        m = read("lite/market/index.html")
        ok('id="box"' in m and 'href="/lite/market/#box"' in a, "a jump to another page lands")
        ok('href="/lite/market/"' in a and "#live" not in a, "a jump to a live part opens the page itself")
        ok("/market/?full=1" in m, "a live page links to its full version")
        h = read("lite/index.html")
        ok('<h2 id="s">' in h, "the lite home lists the sections")
        ok(not os.path.exists(os.path.join(root, "lite/old/index.html")), "forward pages are not copied")
        ok(not os.path.exists(os.path.join(root, "lite/scripts/index.html")), "code folders are not copied")
        for p in ("lite/l.js", "lite/sw.js", "lite/offline.html", "lite/langs/index.html"):
            ok(os.path.exists(os.path.join(root, p)), p)
        full = read("about/index.html")
        ok(full.count('<script id="ek-lite">') == 1 and full.index('id="ek-lite"') < full.index("var heavy"), "full page learns its twin, first in <head>")
        B.main(root)
        ok(read("about/index.html").count('<script id="ek-lite">') == 1, "a second run changes nothing twice")
        ok(len(a.encode()) < 8000, f"lite page is small ({len(a.encode())} bytes)")
    finally:
        shutil.rmtree(root, ignore_errors=True)
    print("FAILED" if fails else "all passed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
