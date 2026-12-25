#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Test for scripts/sitemap_check.py: a small sound site gives no warning, and every fault put into it is named.
Run: python3 tests/test_sitemap_check.py"""
import os
import shutil
import sys
import tempfile
import types

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
sys.modules["chrome"] = types.SimpleNamespace(NAV=[{"items": [("/a/",), ("/#feed",)]}])      # the small site's own menu
import sitemap_all as SM  # noqa: E402
import sitemap_check as C  # noqa: E402

FAILS = []
S = SM.SITE


def ok(name, good, extra=""):
    print(("ok   " if good else "FAIL ") + name + (f"  {extra}" if not good else ""))
    if not good:
        FAILS.append(name)


def write(root, rel, text):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(text)


def pg(url, extra="", body="x"):
    return f'<!doctype html><html><head><link rel="canonical" href="{S}{url}">{extra}</head><body>{body}</body></html>'


def alt(*pairs):
    return "".join(f'<link rel="alternate" hreflang="{h}" href="{S}{u}">' for h, u in pairs)


def site(root):
    two = alt(("fa", "/a/"), ("de", "/de/a/"))
    write(root, "index.html", pg("/", body='<header><nav><a href="/a/">a</a><a href="/me/">m</a><a href="https://t.me/x">t</a></nav></header>'))
    write(root, "a/index.html", pg("/a/", two))
    write(root, "de/a/index.html", pg("/de/a/", two))
    write(root, "me/index.html", pg("/me/", '<meta name="robots" content="noindex">'))
    write(root, "lite/a/index.html", pg("/a/"))
    write(root, "google0a1b.html", "google-site-verification: google0a1b.html")
    write(root, "robots.txt", "User-agent: *\nAllow: /\n")
    write(root, "sitemap.xml", f"<urlset><url><loc>{S}/</loc><lastmod>2026-12-01</lastmod></url></urlset>")
    write(root, "news-sitemap.xml", "<urlset></urlset>")
    write(root, "sitemap-langs.xml", f"<urlset><url><loc>{S}/de/a/</loc></url></urlset>")
    write(root, "encyclopedia/sitemap.xml", f"<urlset><url><loc>{S}/encyclopedia/</loc></url></urlset>")
    write(root, "encyclopedia/index.html", '<html><head><link rel="canonical" href="./"></head></html>')
    SM.main(root)


def main():
    root = tempfile.mkdtemp()
    try:
        site(root)
        bad, n = C.check(root)
        ok("a sound site gives no warning", not bad, str(bad))
        ok("counts", n["listed"] == 4 and n["indexable"] == 4 and n["menu"] == 3, str(n))

        def fault(kind, do):
            shutil.rmtree(root)
            os.makedirs(root)
            site(root)
            do()
            got = C.check(root)[0]
            ok(kind, kind in got, str(got))
        sm = os.path.join(root, "sitemap.xml")

        def add(u, rest=""):
            s = open(sm, encoding="utf-8").read()
            write(root, "sitemap.xml", s.replace("</urlset>", f"<url><loc>{S}{u}</loc>{rest}</url></urlset>"))
        fault("menu link with no page", lambda: shutil.rmtree(os.path.join(root, "me")))
        fault("menu link to a forward", lambda: write(root, "a/index.html", '<html><head><meta http-equiv="refresh" content="0;url=/"></head></html>'))
        fault("indexable page in no sitemap", lambda: write(root, "new/index.html", pg("/new/")))
        fault("menu page in no sitemap", lambda: write(root, "me/index.html", pg("/me/")))
        fault("address in a sitemap with no page", lambda: add("/gone/"))
        fault("address listed twice", lambda: add("/a/"))
        fault("noindex page in a sitemap", lambda: add("/me/"))
        fault("forward in a sitemap", lambda: (write(root, "f/index.html", '<html><meta http-equiv="refresh" content="0"></html>'), add("/f/")))
        fault("copy of another page in a sitemap", lambda: (write(root, "c/index.html", pg("/a/")), add("/c/")))
        fault("date that is no date or in the future", lambda: (write(root, "n/index.html", pg("/n/")), add("/n/", "<lastmod>2999-01-01</lastmod>")))
        fault("language link that is not answered", lambda: write(root, "de/a/index.html", pg("/de/a/")))
        fault("language link to a page that is not there or not indexable", lambda: write(root, "a/index.html", pg("/a/", alt(("fr", "/fr/a/")))))
        fault("address that robots.txt closes", lambda: write(root, "robots.txt", f"Disallow: /a/\nSitemap: {S}/sitemap-index.xml\n"))
        fault("sitemap that was not built", lambda: os.remove(os.path.join(root, "sitemap-langs.xml")))
        fault("sitemap missing from sitemap-index.xml or robots.txt", lambda: write(root, "sitemap-index.xml", ""))
        fault("Search Console ownership file with something else in it", lambda: write(root, "google0a1b.html", "google-site-verification: google0a1b.html<script></script>"))
        C.main(root)
    finally:
        shutil.rmtree(root)
    print("\n" + (f"{len(FAILS)} failed: {FAILS}" if FAILS else "all passed"))
    return bool(FAILS)


if __name__ == "__main__":
    sys.exit(main())
