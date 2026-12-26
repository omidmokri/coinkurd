#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Tests for the four small SEO steps of 2026-12-24: head texts with numbers in every language (build_lang_pages.py),
language codes Google reads (seo_hreflang.py), sitemap dates (seo_lastmod.py) and the articles not due yet
(seo_hold_articles.py).
Run: python3 tests/test_seo_small.py"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(os.path.dirname(HERE), "scripts")
sys.path.insert(0, SCRIPTS)
import build_lang_pages as B  # noqa: E402
import seo_hold_articles as H  # noqa: E402
import seo_hreflang as G  # noqa: E402
import seo_lastmod as M  # noqa: E402

FAILS = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name + (("  " + str(extra)) if not ok else ""))
    if not ok:
        FAILS.append(name)


def w(root, rel, text):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(text if isinstance(text, str) else json.dumps(text, ensure_ascii=False))


def rd(root, rel):
    with open(os.path.join(root, rel), encoding="utf-8") as f:
        return f.read()


def tree(d):
    out = {}
    for dp, _dn, fns in os.walk(d):
        for fn in fns:
            with open(os.path.join(dp, fn), "rb") as f:
                out[os.path.relpath(os.path.join(dp, fn), d)] = f.read()
    return out


def texts(tmp):
    D = {"de": {"The last {1} hours on one page": "Die letzten {1} Stunden", "{1} coins, {2} minutes": "{2} Minuten, {1} Coins",
                "Plain": "Einfach"}}
    check("a sentence with a number is found and gets its number", B.tr(D, "de", "The last 24 hours on one page") == "Die letzten 24 Stunden")
    check("numbers the translation moved go to their places", B.tr(D, "de", "250 coins, 5 minutes") == "5 Minuten, 250 Coins")
    check("a sentence without a number as before", B.tr(D, "de", "Plain") == "Einfach")
    check("what is not translated stays English", B.tr(D, "de", "Other 5") == "Other 5" and B.find(D, "de", "Other 5") is None)
    w(tmp, "data/i18n/de.json", {"lang": "de", "s": {"Plain": "alt", "Keep": "bleibt"}})
    w(tmp, "data/i18n_fixes.json", {"_note": "x", "de": {"Plain": "von Hand"}})
    d = B.load_dicts(tmp)["de"]
    check("a translation corrected by hand wins", d["Plain"] == "von Hand" and d["Keep"] == "bleibt")
    nav = {"/today/": ({"en": "Today", "ckb": "x"}, {"en": "The last 24 hours on one page", "ckb": "y"})}
    u = B.untranslated(["/today/"], D, nav, ({}, {}))
    check("the warning names a language that lacks the text", "de" in u[("/today/", "title")] and "ar" in u[("/today/", "description")])
    check("and not one that has it", "de" not in u[("/today/", "description")] and "ckb" not in u[("/today/", "title")])


def real():
    root = os.path.dirname(HERE)
    D, nav, home = B.load_dicts(root), B.nav_texts(), B.home_texts(root)
    u = B.untranslated(B.CORE, D, nav, home)
    for (p, what), cs in u.items():
        print(f"     (still English: {what} of {p} in {' '.join(cs)})")
    left = [(p, c) for p in B.CORE for c in B.codes() if "{" in "".join(B.texts_for(c, p, D, nav, home))]
    check("no placeholder is left in any page's title or description", not left, left[:5])


def codes():
    page = ('<head><link rel="alternate" hreflang="fa" href="https://entekhab.net/today/"><link rel="alternate" hreflang="ckb" href="https://entekhab.net/krd/today/">'
            '<link rel="alternate" hreflang="kmr" href="https://entekhab.net/krd/kmr/today/"><link rel="alternate" hreflang="fil" href="https://entekhab.net/fil/today/">'
            '<link rel="alternate" hreflang="bal" href="https://entekhab.net/bal/today/"></head><a hreflang="ckb" href="/x/">x</a>')
    t, n = G.add(page)
    check("three codes get their twin at the same address", n == 3 and 'hreflang="ku-Arab" href="https://entekhab.net/krd/today/"' in t
          and 'hreflang="ku-Latn" href="https://entekhab.net/krd/kmr/today/"' in t and 'hreflang="tl" href="https://entekhab.net/fil/today/"' in t)
    check("the site's own codes stay", all(f'hreflang="{c}"' in t for c in ("ckb", "kmr", "fil", "bal", "fa")))
    check("nothing else changes", t.replace('<link rel="alternate" hreflang="ku-Arab" href="https://entekhab.net/krd/today/">', "")
          .replace('<link rel="alternate" hreflang="ku-Latn" href="https://entekhab.net/krd/kmr/today/">', "")
          .replace('<link rel="alternate" hreflang="tl" href="https://entekhab.net/fil/today/">', "") == page)
    check("a second run changes nothing", G.add(t) == (t, 0))
    x = '<url><xhtml:link rel="alternate" hreflang="ckb" href="https://entekhab.net/e.html"/></url>'
    check("a sitemap's links too", G.add(x)[0] == x.replace("/></url>", '/><xhtml:link rel="alternate" hreflang="ku-Arab" href="https://entekhab.net/e.html"/></url>'))


PG = '<html><head><title>{t}</title><meta name="description" content="d {n}"></head><body><nav>a menu with many words here</nav><main>{m}</main></body></html>'


def dates(tmp):
    day = lambda d: datetime(2026, 12, d, 9, tzinfo=timezone.utc)  # noqa: E731
    body = "<p>The price is {n} dollars right now.</p><p>A second sentence with words.</p><li>BTC</li>"

    def site(n=1, extra="", swap=False):
        r = tempfile.mkdtemp(dir=tmp)
        b = body.replace("{n}", str(n)) + extra
        if swap:
            b = "<p>A second sentence with words.</p><li>ETH</li><p>The price is 7 dollars right now.</p>"
        w(r, "de/today/index.html", PG.replace("{t}", "T").replace("{n}", str(n)).replace("{m}", b))
        w(r, "about/index.html", PG.replace("{t}", "About").replace("{n}", "").replace("{m}", "<p>Who we are and why.</p>"))
        w(r, "learn/articles/a/index.html", '<html><head><title>A</title><script type="application/ld+json">{"@type": "Article", "datePublished": "2026-12-20T08:30:00Z"}</script></head><body>x</body></html>')
        w(r, "sitemap-langs.xml", "<urlset><url><loc>https://entekhab.net/de/today/</loc></url></urlset>")
        w(r, "sitemap.xml", "<urlset><url><loc>https://entekhab.net/about/</loc></url>\n<url><loc>https://entekhab.net/learn/articles/a/</loc></url>"
          "<url><loc>https://entekhab.net/p/1/</loc><lastmod>2026-01-02</lastmod></url><url><loc>https://entekhab.net/gone/</loc></url></urlset>")
        return r
    a = site()
    r = M.main(a, prev=os.path.join(tmp, "none.json"), now=day(1))
    check("first time: no date is made up", "<lastmod>" not in rd(a, "sitemap-langs.xml") and r["new"] == 2)
    check("an article gets its own date", "<loc>https://entekhab.net/learn/articles/a/</loc><lastmod>2026-12-20T08:30:00Z</lastmod>" in rd(a, "sitemap.xml"))
    check("a date that is there stays", "<loc>https://entekhab.net/p/1/</loc><lastmod>2026-01-02</lastmod>" in rd(a, "sitemap.xml"))
    pa = os.path.join(a, M.STATE)
    b = site(n=99)
    check("a moved price is no change", M.main(b, prev=pa, now=day(2))["changed"] == 0)
    check("a new order or a new ticker is no change", M.main(site(swap=True), prev=pa, now=day(2))["changed"] == 0)
    c = site(extra="<p>Something new was written here.</p>")
    M.main(c, prev=pa, now=day(3))
    check("new text dates the page, that day", "<loc>https://entekhab.net/de/today/</loc><lastmod>2026-12-03</lastmod>" in rd(c, "sitemap-langs.xml"))
    d = site(n=5, extra="<p>Something new was written here.</p>")
    M.main(d, prev=os.path.join(c, M.STATE), now=day(8))
    check("and the day stays on later builds", "<lastmod>2026-12-03</lastmod>" in rd(d, "sitemap-langs.xml"))
    check("the other page still has none", "about/</loc></url>" in rd(d, "sitemap.xml"))
    w(tmp, "bad.json", "{oops")
    e = site()
    M.main(e, prev=os.path.join(tmp, "bad.json"), now=day(9))
    check("an unreadable list gives no dates, and keeps the fingerprints", "<lastmod>" not in rd(e, "sitemap-langs.xml") and "/de/today/" in rd(e, M.STATE))
    check("the sitemaps are still whole", rd(e, "sitemap.xml").count("<url>") == 4 == rd(e, "sitemap.xml").count("</url>"))


def articles(tmp):
    r = os.path.join(tmp, "arts")
    A = lambda s, at, **k: {"slug": s, "publish_at": at, "text": {"fa": {"title": s}}, **k}  # noqa: E731
    items = [A("a0001-out", "2026-12-20T00:30:00Z", queue_n=1), A("a0002-soon", "2026-12-24T04:30:00Z", queue_n=2),
             A("a0003-june", "2027-06-07T20:30:00Z", queue_n=3), {"slug": "old-one", "date": "2026-12-24", "text": {}}]
    for x in items:
        w(r, f"data/articles/{x['slug']}.json", x)
    w(r, "data/articles/a0004-pending.json", A("a0004-pending", "pending"))
    w(r, "data/articles/index.json", {"updated_at": "x", "items": items})
    w(r, "data/articles/_extra.json", {"q": 1})
    w(r, "data/articles/queue/queue.json", {"items": [1]})
    before = tree(r)
    keep = os.path.join(tmp, "keep")
    now = datetime(2026, 12, 24, 4, 0, tzinfo=timezone.utc)
    n = H.hold(r, keep, now)
    left = sorted(os.listdir(os.path.join(r, "data", "articles")))
    check("only what is out stays", n == (3, 2) and left == ["_extra.json", "a0001-out.json", "index.json", "old-one.json"], (n, left))
    check("the index keeps the visible ones", [x["slug"] for x in json.loads(rd(r, "data/articles/index.json"))["items"]] == ["a0001-out", "old-one"])
    check("no future title is left", not any(b"june" in v or b"soon" in v for v in tree(r).values()))
    H.restore(r, keep)
    check("put back exactly as it was", tree(r) == before)
    H.hold(r, os.path.join(tmp, "keep2"), datetime(2026, 12, 24, 4, 31, tzinfo=timezone.utc))
    check("at its time the article is no longer held", os.path.isfile(os.path.join(r, "data/articles/a0002-soon.json")))
    env = {k: v for k, v in os.environ.items() if k != "GITHUB_ACTIONS"}
    p = subprocess.run([sys.executable, os.path.join(SCRIPTS, "seo_hold_articles.py"), "--hold", os.path.join(tmp, "k3")], capture_output=True, text=True, env=env)
    check("it does not run on a working copy by accident", p.returncode != 0 and not os.path.exists(os.path.join(tmp, "k3")))


def old_addresses(tmp):
    """scripts/seo_old_addresses.py: a forward where today's page is there, nothing written over the site's own"""
    import seo_old_addresses as OA
    page = '<html lang="fa" dir="rtl"><head><title>امروز</title></head></html>'
    w(tmp, "market/index.html", page)
    w(tmp, "encyclopedia/t/fa/nft.html", page)
    w(tmp, "about/index.html", page)
    w(tmp, "contact/index.html", "<html><head><title>own</title></head></html>")
    old = {"chart": "/market/", "mint": "/encyclopedia/t/fa/nft.html", "contact": "/about/", "gone": "/coins/none/"}
    done, left = OA.main(tmp, old)
    check("old address: opens today's page", done == ["chart", "mint"] and 'url=/market/"' in rd(tmp, "chart/index.html")
          and 'canonical" href="https://entekhab.net/encyclopedia/t/fa/nft.html"' in rd(tmp, "mint/index.html"))
    check("old address: a page of the site and a missing target are left alone", left == ["contact", "gone"] and "own" in rd(tmp, "contact/index.html")
          and not os.path.exists(os.path.join(tmp, "gone")))
    check("old address: a second run changes nothing", OA.main(tmp, old) == (done, left))


def left_with_the_market(tmp):
    """scripts/seo_old_addresses.py gone(): a page that dropped off today's list leads to the closest one, and is remembered"""
    import seo_old_addresses as OA
    page = '<html lang="fa" dir="rtl"><head><title>امروز</title></head></html>'
    today = ["compare/", "compare/btc-vs-eth/", "compare/xrp-vs-zec/", "compare/btc-vs-strk/", "compare/btc-vs-sol/", "dna/", "dna/btc/", "dna/eth/", "coins/", "coins/btc/", "coins/eth/", "coins/nvdab/"]
    for x in today:
        w(tmp, x + "index.html", page)
    S = "https://entekhab.net"
    first, OA.FIRST = OA.FIRST, ("2026-12-25", [])
    urls = today + ["compare/zec-vs-xrp/", "compare/btc-vs-nvdab/", "dna/nvdab/", "dna/pepe/", "p/12/", "coins/BAD%22x/", "sectors/none/"]
    live = {"sitemap.xml": "".join(f"<url><loc>{S}/{x}</loc></url>" for x in urls), OA.STATE: ""}
    r = OA.gone(tmp, live.get, "2026-12-26")
    to = lambda a: re.search(r'url=([^"]*)"', rd(tmp, a + "index.html")).group(1)                             # noqa: E731
    check("left with the market: the pair the other way round, the coin's own page, or the list", to("compare/zec-vs-xrp/") == "/compare/xrp-vs-zec/" and to("compare/btc-vs-nvdab/") == "/compare/"
          and to("dna/nvdab/") == "/coins/nvdab/" and to("dna/pepe/") == "/dna/")
    check("left with the market: only these families, only plain names, and no forward without a page to lead to", sorted(r) == ["/compare/btc-vs-nvdab/", "/compare/zec-vs-xrp/", "/dna/nvdab/", "/dna/pepe/"]
          and not any(os.path.exists(os.path.join(tmp, x)) for x in ("p", "sectors")))
    check("left with the market: a page of today is not touched", rd(tmp, "compare/btc-vs-eth/index.html") == page)
    # the next build: a fresh tree, the pair is back, and the published sitemap no longer names the ones that left
    t2 = tmp + "2"
    for x in today + ["compare/btc-vs-nvdab/"]:
        w(t2, x + "index.html", page)
    live2 = {"sitemap.xml": "".join(f"<url><loc>{S}/{x}</loc></url>" for x in today), OA.STATE: rd(tmp, OA.STATE)}
    r2 = OA.gone(t2, live2.get, "2027-01-20")
    check("left with the market: remembered by the next build with its first day; a page that is back is a page", r2 == {"/compare/zec-vs-xrp/": "2026-12-26", "/dna/nvdab/": "2026-12-26", "/dna/pepe/": "2026-12-26"}
          and rd(t2, "compare/btc-vs-nvdab/index.html") == page and json.loads(rd(t2, OA.STATE))["u"] == r2)
    check("left with the market: forgotten after its time", OA.gone(t2, live2.get, "2028-06-01") == {})
    t3 = tmp + "3"
    for x in ("dna/", "coins/"):
        w(t3, x + "index.html", page)
    many = {"sitemap.xml": "".join(f"<url><loc>{S}/dna/c{i}/</loc></url>" for i in range(20)), OA.STATE: ""}
    check("left with the market: a whole family missing is a broken build, not the market", OA.gone(t3, many.get, "2026-12-26") == {} and not os.path.exists(os.path.join(t3, "dna", "c1")))
    check("left with the market: nothing is written when the published site cannot be read", OA.gone(t3, lambda p: None) is None)
    OA.FIRST = first
    r = OA.gone(tmp, {"sitemap.xml": "", OA.STATE: ""}.get, "2026-12-26")
    check("left with the market: the thirty that left before the builds remembered", len(first[1]) == 30 and all(OA.FAMILY.fullmatch(x) for x in first[1]) and r.get("/dna/hbar/") == "2026-12-25" and to("compare/nvdab-vs-doge/") == "/compare/")


def main():
    tmp = tempfile.mkdtemp(prefix="seo_")
    try:
        texts(os.path.join(tmp, "t"))
        real()
        codes()
        dates(tmp)
        articles(tmp)
        old_addresses(os.path.join(tmp, "old"))
        left_with_the_market(os.path.join(tmp, "gone"))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nall passed" if not FAILS else f"\n{len(FAILS)} failed")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
