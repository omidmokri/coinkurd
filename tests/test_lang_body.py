#!/usr/bin/env python3
"""Tests for scripts/lang_body.py (a language copy's own text, written into the page at build time) and
scripts/sitemap_all.py (every indexable page in the sitemap).

lang_body: the wanted language block is shown and the others hidden, text and .ek-i labels are translated from the
dictionary, a data-t element is filled from its inline table, nothing outside <main> or inside the site chrome is
scored, the page comes back byte for byte when there is nothing to change, and Persian/Sorani keep their own blocks.
sitemap_all: a small site in a temporary folder; noindex, Disallow, redirect and other-canonical pages stay out,
new pages are added with their date, listed entries keep their place and lastmod, the index and robots lines are written.
Run: python3 tests/test_lang_body.py
"""
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "scripts"))
import lang_body as LB  # noqa: E402
import sitemap_all as SM  # noqa: E402

FAILS = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name + (("  " + extra) if extra and not ok else ""))
    if not ok:
        FAILS.append(name)


def mk_dict(table):
    return LB.Dict(table)


PAGE = """<!doctype html><html lang="fa"><head><title>t</title></head><body>
<header id="ekh"><a>Home page link</a></header>
<main>
<div data-lang="fa">متن فارسی صفحه برای خواننده</div>
<div data-lang="en" hidden>The market is open today</div>
<p><span class="ek-i" data-fa="بازار" data-ckb="بازاڕ" data-en="Market">بازار</span></p>
<p data-t="intro"></p>
<script>var T={fa:{intro:'مقدمه'},ckb:{intro:'پێشەکی'},en:{intro:'Short introduction text'}};</script>
</main></body></html>"""

DE = {"The market is open today": "Der Markt ist heute geöffnet", "Market": "Markt",
      "Short introduction text": "Kurzer Einführungstext", "Home page link": "Startseite"}


def test_body():
    D = mk_dict(DE)
    out, st = LB.body(PAGE, "de", D)
    check("en block shown for de", '<div data-lang="en">Der Markt ist heute geöffnet</div>' in out, out[:600])
    check("fa block hidden for de", '<div data-lang="fa" hidden>' in out)
    check("ek-i label translated", ">Markt</span>" in out and 'data-en="Markt"' in out)
    check("data-t filled from its table", "Kurzer Einführungstext" in out)
    check("chrome not touched", "Home page link" in out)
    check("letters counted", st.get("ok", 0) > 0)
    cov = LB.coverage(st)
    check("coverage high when everything is translated", cov >= 0.8, str(cov))

    out2, st2 = LB.body(PAGE, "de", mk_dict({}))
    cov2 = LB.coverage(st2)
    check("coverage low with an empty dictionary", cov2 < 0.8, str(cov2))

    fa, _ = LB.body(PAGE, "fa", None)
    check("Persian copy keeps the Persian block", '<div data-lang="fa">متن فارسی' in fa)
    ckb, _ = LB.body(PAGE, "ckb", None)
    check("Sorani copy fills data-t from its own entry", "پێشەکی" in ckb)

    plain = "<!doctype html><html><body><main><p>123</p></main></body></html>"
    same, _ = LB.body(plain, "de", D)
    check("page with nothing to change comes back unchanged", same == plain)

    rtl, _ = LB.body(PAGE.replace('<div data-lang="en" hidden>', '<div data-lang="en" dir="ltr" hidden>'), "ps", mk_dict({}), rtl=True)
    check("shown English block marked ltr turns rtl in an rtl language", '<div data-lang="en" dir="rtl">' in rtl)


def write(root, rel, text):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(text)


def pg(url, extra=""):
    return f'<!doctype html><html><head><link rel="canonical" href="{SM.SITE}{url}">{extra}</head><body>x</body></html>'


def test_sitemap():
    root = tempfile.mkdtemp()
    try:
        write(root, "index.html", pg("/"))
        write(root, "world/index.html", pg("/world/", '<meta property="article:modified_time" content="2026-12-01T10:00:00Z">'))
        write(root, "time/index.html", pg("/time/"))
        write(root, "me/index.html", pg("/me/", '<meta name="robots" content="noindex">'))
        write(root, "hidden/index.html", pg("/hidden/"))
        write(root, "old/index.html", '<html><head><meta http-equiv="refresh" content="0;url=/"></head></html>')
        write(root, "dup/index.html", pg("/world/"))
        write(root, "de/heatmap/index.html", pg("/de/heatmap/"))
        write(root, "sitemap-langs.xml", f"<urlset><url><loc>{SM.SITE}/de/heatmap/</loc></url></urlset>")
        write(root, "en/p/5/index.html", pg("/en/p/5/"))
        write(root, "ckb/academy/f1/index.html", pg("/ckb/academy/f1/"))      # a language page sitemap-langs.xml has not
        write(root, "404.html", pg("/404.html"))
        write(root, "robots.txt", "User-agent: *\nAllow: /\nDisallow: /hidden/\nSitemap: https://entekhab.net/sitemap.xml\n")
        write(root, "sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
              f'<url><loc>{SM.SITE}/</loc><lastmod>2026-11-01</lastmod></url>\n'
              f'<url><loc>{SM.SITE}/gone/</loc></url>\n<url><loc>{SM.SITE}/</loc></url>\n</urlset>\n')
        write(root, "news-sitemap.xml", "<urlset/>")
        r = SM.main(root)
        sm = open(os.path.join(root, "sitemap.xml"), encoding="utf-8").read()
        for u in ("/world/", "/time/", "/en/p/5/", "/ckb/academy/f1/"):
            check(f"{u} added", f"<loc>{SM.SITE}{u}</loc>" in sm)
        for u in ("/me/", "/hidden/", "/old/", "/dup/", "/de/heatmap/", "/gone/", "/404.html"):
            check(f"{u} left out", f"<loc>{SM.SITE}{u}</loc>" not in sm)
        check("listed page keeps its lastmod", f"<loc>{SM.SITE}/</loc><lastmod>2026-11-01</lastmod>" in sm)
        check("new page gets its own date", "<lastmod>2026-12-01T10:00:00Z</lastmod>" in sm)
        check("dropped reported", r["dropped"] == [SM.SITE + "/gone/"], str(r["dropped"]))
        idx = open(os.path.join(root, "sitemap-index.xml"), encoding="utf-8").read()
        check("index lists the sitemaps that exist", "/sitemap.xml</loc>" in idx and "/news-sitemap.xml</loc>" in idx
              and "/sitemap-langs.xml</loc>" in idx and "encyclopedia" not in idx)
        check("an address two builders listed stays once", sm.count(f"<loc>{SM.SITE}/</loc>") == 1)
        rb = open(os.path.join(root, "robots.txt"), encoding="utf-8").read()
        check("robots points to the index", "Sitemap: https://entekhab.net/sitemap-index.xml" in rb)
        check("robots lines not doubled", rb.count("Sitemap: https://entekhab.net/sitemap.xml") == 1)
        SM.main(root)
        check("second run gives the same sitemap", open(os.path.join(root, "sitemap.xml"), encoding="utf-8").read() == sm)
        import xml.dom.minidom as md
        md.parseString(sm)
        md.parseString(idx)
        check("both files are valid XML", True)
    finally:
        shutil.rmtree(root)


if __name__ == "__main__":
    test_body()
    test_sitemap()
    print("all passed" if not FAILS else f"{len(FAILS)} failed: {FAILS}")
    sys.exit(1 if FAILS else 0)
