#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/krd_paths.py: Kurdish addresses move to /krd/, links follow, old addresses forward, codes stay codes."""
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import krd_paths as K  # noqa: E402

fails = []


def check(ok, msg):
    if not ok:
        fails.append(msg)


def put(root, rel, s):
    p = os.path.join(root, *rel.split("/"))
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


def rd(root, rel):
    with open(os.path.join(root, *rel.split("/")), encoding="utf-8") as f:
        return f.read()


PAGE = ('<!doctype html><html lang="{lang}" dir="rtl"><head><title>{t}</title>'
        '<link rel="canonical" href="https://entekhab.net{u}">'
        '<link rel="alternate" hreflang="ckb" href="https://entekhab.net/ckb/heatmap/">'
        '<link rel="alternate" hreflang="kmr" href="https://entekhab.net/kmr/heatmap/">'
        '<meta property="og:locale" content="ckb_IQ">'
        '<script>var E=window.EKLP={{"c":"ckb","alt":{{"ckb":"/ckb/heatmap/","kmr":"/kmr/heatmap/","fa":"/heatmap/"}}}};'
        'localStorage.setItem("ck_lang","ckb")</script></head><body>'
        '<a href="/ckb/etf/">etf</a><a href="/kmr/etf/">etf</a><a href="/market/kmr/">m</a><a href="/market/?lang=ckb">m</a>'
        '<a href="/coins/ckb/">CKB coin</a><a href="/dna/ckb/">CKB dna</a><img src="/tts/ckb/x.png">'
        '<p>fa/ckb/en in the text</p><a href="/encyclopedia/t/ckb/whale.html">w</a></body></html>')


def main():
    root = tempfile.mkdtemp()
    try:
        put(root, "index.html", PAGE.format(lang="fa", t="home", u="/"))
        put(root, "ckb/heatmap/index.html", PAGE.format(lang="ckb", t="نەخشە", u="/ckb/heatmap/"))
        put(root, "ckb/p/12/index.html", PAGE.format(lang="ckb", t="پۆست", u="/ckb/p/12/"))
        put(root, "ckb/feed.xml", '<rss><channel><link>https://entekhab.net/ckb/</link><item><link>https://entekhab.net/ckb/p/12/</link></item></channel></rss>')
        put(root, "kmr/heatmap/index.html", PAGE.format(lang="kmr", t="Nexşe", u="/kmr/heatmap/"))
        put(root, "market/ckb/index.html", '<html lang="ckb"><head><link rel="canonical" href="https://entekhab.net/market/"><meta http-equiv="refresh" content="0;url=/market/?lang=ckb"></head></html>')
        put(root, "market/kmr/index.html", PAGE.format(lang="kmr", t="Bazar", u="/market/kmr/"))
        put(root, "sitemap.xml", "<urlset><url><loc>https://entekhab.net/ckb/p/12/</loc></url><url><loc>https://entekhab.net/market/kmr/</loc></url>"
                                 "<url><loc>https://entekhab.net/coins/ckb/</loc></url></urlset>")
        put(root, "robots.txt", "Sitemap: https://entekhab.net/ckb/feed.xml\n")
        put(root, "search.json", '[["post","/ckb/p/12/","x"],["coin","/coins/ckb/","CKB"]]')
        put(root, "coins/ckb/index.html", "<html><body>CKB</body></html>")
        put(root, "assets/x.js", "if(/ckb/.test(a))b('/ckb/')")
        K.main(root)

        # 1. the pages moved, both dialects under /krd/
        for rel in ("krd/heatmap/index.html", "krd/p/12/index.html", "krd/feed.xml", "krd/kmr/heatmap/index.html",
                    "market/krd/index.html", "market/krd/kmr/index.html"):
            check(os.path.isfile(os.path.join(root, *rel.split("/"))), "not moved: " + rel)
        h = rd(root, "krd/heatmap/index.html")
        check('href="https://entekhab.net/krd/heatmap/"' in h, "canonical not on /krd/")
        check('hreflang="ckb" href="https://entekhab.net/krd/heatmap/"' in h, "Sorani hreflang address")
        check('hreflang="kmr" href="https://entekhab.net/krd/kmr/heatmap/"' in h, "Kurmanji hreflang address")
        check('"ckb":"/krd/heatmap/"' in h and '"kmr":"/krd/kmr/heatmap/"' in h, "language switch map")
        check('href="/krd/etf/"' in h and 'href="/krd/kmr/etf/"' in h and 'href="/market/krd/kmr/"' in h, "links")
        check('href="/market/?lang=krd"' in h, "?lang=krd")
        check('href="/encyclopedia/t/krd/whale.html"' in h, "encyclopedia link")
        # 2. codes stay codes; other things named ckb are untouched
        check('<html lang="ckb"' in h and 'hreflang="ckb"' in h and 'hreflang="kmr"' in h and 'ckb_IQ' in h, "a language code changed")
        check('"c":"ckb"' in h and 'setItem("ck_lang","ckb")' in h, "the saved language changed")
        check('href="/coins/ckb/"' in h and 'href="/dna/ckb/"' in h and 'src="/tts/ckb/x.png"' in h, "the CKB coin or a resource was touched")
        check("fa/ckb/en in the text" in h, "text touched")
        check(rd(root, "assets/x.js") == "if(/ckb/.test(a))b('/ckb/')", "a script file was rewritten")
        sm = rd(root, "sitemap.xml")
        check("https://entekhab.net/krd/p/12/" in sm and "https://entekhab.net/market/krd/kmr/" in sm and "/coins/ckb/" in sm, "sitemap")
        check(rd(root, "robots.txt") == "Sitemap: https://entekhab.net/krd/feed.xml\n", "robots")
        check(rd(root, "search.json") == '[["post","/krd/p/12/","x"],["coin","/coins/ckb/","CKB"]]', "search index")
        check("https://entekhab.net/krd/p/12/" in rd(root, "krd/feed.xml"), "feed links")
        check("/market/?lang=krd" in rd(root, "market/krd/index.html"), "market forward")
        # 3. the old addresses forward, keep the query and hash, and are not counted as pages
        o = rd(root, "ckb/p/12/index.html")
        check(K.MARK in o and '<link rel="canonical" href="https://entekhab.net/krd/p/12/">' in o
              and 'content="0;url=/krd/p/12/"' in o and "location.replace('/krd/p/12/'+location.search+location.hash)" in o,
              "old post address does not forward: " + o)
        check("location.replace('/krd/kmr/heatmap/'" in rd(root, "kmr/heatmap/index.html"), "old Kurmanji address")
        check("location.replace('/market/krd/kmr/'" in rd(root, "market/kmr/index.html"), "old market address")
        check("https://entekhab.net/krd/p/12/" in rd(root, "ckb/feed.xml"), "old feed is not a copy of the new one")
        # 4. a second run changes nothing
        snap = {os.path.join(dp, f): rd(dp, f) for dp, _, fs in os.walk(root) for f in fs}
        K.main(root)
        again = {os.path.join(dp, f): rd(dp, f) for dp, _, fs in os.walk(root) for f in fs}
        check(snap == again, "a rerun changed files: " + ", ".join(k for k in again if snap.get(k) != again[k])[:300])
    finally:
        shutil.rmtree(root, ignore_errors=True)
    # the forward pages of the encyclopedia in the repo: each old address sends to its krd page and keeps the
    # description (scripts/bot_encyclopedia.py reads it there)
    repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    old, new = os.path.join(repo, "encyclopedia", "t", "ckb"), os.path.join(repo, "encyclopedia", "t", "krd")
    check(sorted(os.listdir(old)) == sorted(os.listdir(new)), "encyclopedia: an old address without a forward")
    w = rd(old, "whale.html")
    check(K.MARK in w and "/encyclopedia/t/krd/whale.html" in w and '<meta name="description" content="' in w, "encyclopedia forward")
    if fails:
        print("FAIL\n  " + "\n  ".join(fails))
        sys.exit(1)
    print("ok: krd addresses")


if __name__ == "__main__":
    main()
