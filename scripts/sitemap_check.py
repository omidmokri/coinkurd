#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The sitemap and the menu, checked against the site as it was built. It only warns; nothing here holds up the publishing.

The sitemaps build themselves from the pages on every build (scripts/sitemap_all.py, build_lang_pages.py, the
encyclopedia's builder), so a new page or a changed menu needs no work here. This check, last on the built site, says
when the two have come apart (owner, 2026-12-25: the sitemap must not be broken by the menu and the changes to the site):

  1. every menu, header and footer link of the home page opens a page, and one that may be indexed is in a sitemap;
  2. every address of every sitemap is a real page at its final address: there, no forward, no noindex, its canonical is
     itself, not closed by robots.txt, listed once in all the sitemaps, with a date that is a date and not in the future;
  3. every page that may be indexed is in a sitemap;
  4. language links (hreflang) lead to real pages and are answered: if A names B as its other language, B names A;
  5. the ownership file of Google Search Console holds exactly the line Google asks for;
  6. sitemap-index.xml and robots.txt name every sitemap, and each keeps to Google's 50,000 addresses and 50 MB.

Run: python3 scripts/sitemap_check.py [root] [--list]          Test: python3 tests/test_sitemap_check.py
"""
import html
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote, urljoin

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sitemap_all as S  # noqa: E402

SITE = S.SITE
SKIP = S.SKIP_TOP - {"encyclopedia"}
LITE = "lite"                                       # the light copies: their canonical is the full page
ALT = re.compile(r"<link\b(?=[^>]*\brel=[\"']alternate[\"'])[^>]*>", re.I)
ATTR = re.compile(r"\b(hreflang|href)=[\"']([^\"']+)[\"']", re.I)
SM = re.compile(r"<sitemap>\s*<loc>([^<]+)</loc>")
LASTMOD = re.compile(r"<lastmod>([^<]*)</lastmod>")
CHROME = re.compile(r"<(header|nav|footer)\b.*?</\1\s*>", re.S | re.I)
LINK = re.compile(r"<a\b[^>]*?\bhref=[\"']([^\"'#?]+)", re.I)
TOP = 60000


def norm(u):
    """one spelling of an address, for comparing"""
    u = html.unescape(u).strip().split("#")[0].split("?")[0]
    return u + "/" if u == SITE else u


def page(job):
    """what one built page says of itself: (address, state, canonical, [(language, address)])"""
    root, rel = job
    with open(os.path.join(root, rel), encoding="utf-8", errors="replace") as f:
        s = f.read(TOP)
    u = S.url_of(rel)
    if "<html" not in s.lower():
        return u, "nopage", u, []
    m = S.ROBOTS_META.search(s)
    c = S.CANON.search(s)
    canon = norm(urljoin(u, html.unescape(c.group(1)))) if c else u
    state = "noindex" if m and "noindex" in m.group(1).lower() else "forward" if S.REFRESH.search(s) else \
        "ok" if canon.rstrip("/") == u.rstrip("/") else "copy"
    alts = []
    for tag in ALT.findall(s) if state == "ok" else ():
        a = {k.lower(): v for k, v in ATTR.findall(tag)}
        if a.get("hreflang") and a.get("href"):
            alts.append((a["hreflang"].lower(), norm(urljoin(u, html.unescape(a["href"])))))
    return u, state, canon if state == "ok" else u, alts


def files(root):
    out = []
    for dp, dns, fns in os.walk(root):
        rel = os.path.relpath(dp, root)
        top = "" if rel == "." else rel.split(os.sep)[0]
        if top and (top in SKIP or top == LITE or top.startswith(".")):
            dns[:] = []
            continue
        out += [os.path.normpath(os.path.join(rel, f)) for f in fns
                if f.endswith(".html") and not (rel == "." and (f in S.SKIP_FILES or re.match(r"google[0-9a-f]+\.html$", f)))]
    return sorted(out)


def read(p):
    try:
        with open(p, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def check(root=S.ROOT, now=None):
    """-> {kind of fault: [addresses]}, {counts}"""
    bad = {}

    def say(kind, what):
        bad.setdefault(kind, []).append(what)
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(page, [(root, r) for r in files(root)], chunksize=32))
    state = {u.rstrip("/"): (u, st, c, alts) for u, st, c, alts in rows}
    block = [d for d in S.disallowed(root) if d != "/"]
    shut = lambda u: any(u[len(SITE):].startswith(d) for d in block)            # noqa: E731
    late = ((now or datetime.now(timezone.utc)) + timedelta(days=1)).strftime("%Y-%m-%d")

    # the sitemaps
    index = [norm(x) for x in SM.findall(read(os.path.join(root, "sitemap-index.xml")))]
    robots = read(os.path.join(root, "robots.txt"))
    listed, dated, counts = {}, 0, {}
    for name in S.SITEMAPS:
        path = os.path.join(root, name)
        if not os.path.isfile(path):
            say("sitemap that was not built", name)
            continue
        if f"{SITE}/{name}" not in index or f"{SITE}/sitemap-index.xml" not in robots:
            say("sitemap missing from sitemap-index.xml or robots.txt", name)
        es = S.read_sitemap(path)
        counts[name] = len(es)
        if len(es) > 50000 or os.path.getsize(path) > 50 * 2 ** 20:
            say("sitemap over Google's limit (50,000 addresses, 50 MB)", name)
        for u, rest in es:
            n, k = norm(u), norm(u).rstrip("/")
            d = LASTMOD.search(rest)
            dated += bool(d)
            if d and (not re.match(r"\d{4}-\d\d-\d\d", d.group(1)) or d.group(1)[:10] > late):
                say("date that is no date or in the future", u)
            # news-sitemap.xml repeats the last two days' posts on purpose: Google News reads that one alone
            if name != "news-sitemap.xml":
                if k in listed:
                    say("address listed twice", u)
                listed[k] = name
            r = state.get(k)
            if not r:
                say("address in a sitemap with no page", u)
            elif r[1] != "ok":
                say({"noindex": "noindex page in a sitemap", "forward": "forward in a sitemap"}.get(
                    r[1], "copy of another page in a sitemap"), u)
            elif r[2] != n:
                say("address that is not written as its page's canonical", u)
            elif shut(n):
                say("address that robots.txt closes", u)

    # the pages
    for k, (u, st, c, alts) in state.items():
        if st != "ok" or shut(u):
            continue
        if k not in listed:
            say("indexable page in no sitemap", u)
        for lang, a in alts:
            b = state.get(a.rstrip("/"))
            if not a.startswith(SITE):
                continue
            if not b or b[1] != "ok":
                say("language link to a page that is not there or not indexable", f"{u} -> {a} ({lang})")
            elif c.rstrip("/") not in {x.rstrip("/") for _l, x in b[3]}:
                say("language link that is not answered", f"{u} -> {a} ({lang})")

    # the menu, header and footer, as the home page was really built, and the list they are made from
    home = read(os.path.join(root, "index.html"))
    menu = {m for part in CHROME.finditer(home) for m in LINK.findall(part.group(0))}
    try:
        import chrome
        menu |= {i[0].split("#")[0].split("?")[0] for g in chrome.NAV for i in g["items"]}
    except Exception as e:                                                      # noqa: BLE001
        say("menu list that could not be read", str(e))
    n_menu = 0
    for h in sorted(menu):
        h = html.unescape(h)
        h = h[len(SITE):] if h.startswith(SITE) else h
        if not h.startswith("/") or h.startswith("//"):
            continue
        n_menu += 1
        r = state.get((SITE + h).rstrip("/"))
        f = os.path.join(root, *unquote(h).strip("/").split("/"))
        if not r and not os.path.isfile(f) and not os.path.isfile(os.path.join(f, "index.html")):
            say("menu link with no page", h)
        elif r and r[1] == "forward":
            say("menu link to a forward", h)
        elif r and r[1] == "ok" and not shut(r[0]) and r[2].rstrip("/") not in listed:
            say("menu page in no sitemap", h)

    for f in os.listdir(root):
        if re.match(r"google[0-9a-f]+\.html$", f) and read(os.path.join(root, f)).strip() != "google-site-verification: " + f:
            say("Search Console ownership file with something else in it", f)
    return bad, {"menu": n_menu, "listed": len(listed), "dated": dated, "indexable": sum(
        1 for u, st, _c, _a in state.values() if st == "ok" and not shut(u)), **counts}


def main(root=S.ROOT, show=6):
    bad, n = check(root)
    print("sitemap check: " + ", ".join(f"{k} {v}" for k, v in n.items()))
    for kind, xs in bad.items():
        more = f" and {len(xs) - show} more" if len(xs) > show else ""
        print(f"::warning::sitemap check: {kind} ({len(xs)}): " + "  ".join(xs[:show]) + more)
    if not bad:
        print("sitemap check: menu, pages and sitemaps agree")
    return bad


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    main(os.path.abspath(a[0]) if a else S.ROOT, 10 ** 6 if "--list" in sys.argv else 6)
