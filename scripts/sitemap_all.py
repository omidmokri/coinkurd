#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The whole site in its sitemaps: every page a reader can open and a search engine may index.

sitemap.xml used to be a list kept by hand in scripts/build_pages.py, plus what each builder remembered to add. Pages
built by a script that forgot it, or written by hand, were missing: /world/, /trade-bot/, /time/ and others (SEO audit
2026-12-04, P5), and the encyclopedia's own sitemap was not referenced anywhere.

This step runs last, on the built site, and walks every HTML page:

  * it is listed when it can be indexed: no robots noindex, no redirect, its canonical is its own address, and robots.txt
    does not keep crawlers out of it;
  * the language copies that sitemap-langs.xml lists (/de/heatmap/ …, scripts/build_lang_pages.py) are left to it and
    the encyclopedia to encyclopedia/sitemap.xml: each URL sits in one sitemap only;
  * what sitemap.xml already lists keeps its place and its <lastmod>; a page added here gets the date its own head
    gives (article:modified_time / published_time), or none;
  * /sitemap-index.xml lists every sitemap of the site, and robots.txt names it and each sitemap.

Run after scripts/build_lang_pages.py, before the leak guard.
Run: python3 scripts/sitemap_all.py [root]      Test: python3 tests/test_sitemap_all.py
"""
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

SITE = "https://entekhab.net"
# folders that hold no reader's page: code, data, downloads, the apps' sources and caches
SKIP_TOP = {".git", ".github", "node_modules", "data", "scripts", "tests", "i18n", "tts", "tts_check", "assets", "fonts",
            "img", "postimg", "android", "windows", "chrome-extension", "cloudflare", "entekhab-bot", "content", "api",
            "encyclopedia", "__pycache__"}
SKIP_FILES = {"404.html", "offline.html"}
SITEMAPS = ("sitemap.xml", "news-sitemap.xml", "sitemap-langs.xml", "encyclopedia/sitemap.xml")
ROBOTS_META = re.compile(r"<meta\s+name=[\"']robots[\"']\s+content=[\"']([^\"']*)[\"']", re.I)
REFRESH = re.compile(r"<meta\s+http-equiv=[\"']refresh[\"']", re.I)
CANON = re.compile(r"<link\s+rel=[\"']canonical[\"']\s+href=[\"']([^\"']+)[\"']", re.I)
MOD = re.compile(r"<meta\s+property=[\"']article:(?:modified|published)_time[\"']\s+content=[\"']([^\"']+)[\"']", re.I)
LOC = re.compile(r"<url>\s*<loc>([^<]+)</loc>(.*?)</url>", re.S)


def disallowed(root):
    """the paths robots.txt keeps crawlers out of"""
    out = []
    try:
        with open(os.path.join(root, "robots.txt"), encoding="utf-8") as f:
            for line in f:
                m = re.match(r"\s*Disallow:\s*(\S+)", line, re.I)
                if m:
                    out.append(m.group(1))
    except OSError:
        pass
    return out


def url_of(rel):
    """the address of a built file: folder/index.html -> /folder/, other .html as they are"""
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return SITE + "/"
    if rel.endswith("/index.html"):
        return SITE + "/" + rel[: -len("index.html")]
    return SITE + "/" + rel


def pages(root):
    """(url, lastmod or None) of every indexable page, in a stable order"""
    block = disallowed(root)
    # a language copy that sitemap-langs.xml has stays there; one it does not know (the translated posts, the Sorani
    # lessons of the academy, whatever comes next) belongs in sitemap.xml. Omid Dabbaghchi Mokri, 2026-12-25: 127
    # Sorani lessons were in no sitemap, because their folder was passed over.
    elsewhere = {u.rstrip("/") for u, _ in read_sitemap(os.path.join(root, "sitemap-langs.xml"))}
    out = []
    for dp, dns, fns in os.walk(root):
        rel = os.path.relpath(dp, root)
        parts = [] if rel == "." else rel.split(os.sep)
        if parts and (parts[0] in SKIP_TOP or parts[0].startswith(".")):
            dns[:] = []
            continue
        dns.sort()
        for fn in sorted(fns):
            if not fn.endswith(".html") or (not parts and fn in SKIP_FILES) or re.match(r"google[0-9a-f]+\.html$", fn):
                continue
            path = os.path.join(dp, fn)
            u = url_of(os.path.relpath(path, root))
            p = u[len(SITE):]
            if any(p.startswith(d) for d in block if d != "/"):
                continue
            try:
                with open(path, encoding="utf-8", errors="replace") as f:
                    head = f.read(60000)
            except OSError:
                continue
            if "<html" not in head.lower():
                continue
            m = ROBOTS_META.search(head)
            if m and "noindex" in m.group(1).lower():
                continue
            if REFRESH.search(head):
                continue
            c = CANON.search(head)
            if c:
                cu = html.unescape(c.group(1)).split("#")[0]
                if cu.rstrip("/") != u.rstrip("/"):
                    continue
                u = cu      # the page's own form of its address (a few builders write it without the last slash)
            if u.rstrip("/") in elsewhere:
                continue
            md = MOD.search(head)
            out.append((u, md.group(1) if md else None))
    return out


def read_sitemap(path):
    """[(url, rest-of-entry)] of a sitemap, in its order"""
    try:
        with open(path, encoding="utf-8") as f:
            return [(html.unescape(m.group(1)).strip(), m.group(2)) for m in LOC.finditer(f.read())]
    except OSError:
        return []


def esc(s):
    return html.escape(s, quote=True)


def main(root=ROOT):
    sm_path = os.path.join(root, "sitemap.xml")
    old = read_sitemap(sm_path)
    have = {u for u, _ in old}
    found = pages(root)
    found_set = {u for u, _ in found}
    # a listed page that is no longer indexable (now noindex, gone, or a copy) leaves the sitemap; one that two builders
    # added stays once, with the date either of them gave
    once = {}
    for u, rest in old:
        once[u] = once.get(u, "").strip() or rest
    keep = [(u, rest) for u, rest in once.items() if u in found_set or not u.startswith(SITE)]
    added = [(u, (f"<lastmod>{esc(d)}</lastmod>" if d else "")) for u, d in found if u not in have]
    rows = keep + added
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    xml += [f"<url><loc>{esc(u)}</loc>{rest.strip()}</url>" for u, rest in rows]
    xml.append("</urlset>")
    with open(sm_path, "w", encoding="utf-8") as f:
        f.write("\n".join(xml) + "\n")

    maps = [m for m in SITEMAPS if os.path.isfile(os.path.join(root, m))]
    idx = ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    idx += [f"<sitemap><loc>{SITE}/{m}</loc></sitemap>" for m in maps]
    idx.append("</sitemapindex>")
    with open(os.path.join(root, "sitemap-index.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(idx) + "\n")

    rb = os.path.join(root, "robots.txt")
    if os.path.isfile(rb):
        with open(rb, encoding="utf-8") as f:
            txt = f.read()
        lines = txt.rstrip("\n").split("\n")
        for m in ["sitemap-index.xml"] + maps:
            line = f"Sitemap: {SITE}/{m}"
            if line not in lines:
                lines.append(line)
        with open(rb, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
    print(f"sitemap: {len(rows)} pages in sitemap.xml ({len(added)} added by the site walk, "
          f"{len(old) - len(keep)} no longer indexable or listed twice left out); index lists {len(maps)} sitemaps")
    return {"rows": len(rows), "added": [u for u, _r in added], "dropped": [u for u, _r in old if u not in found_set and u.startswith(SITE)]}


if __name__ == "__main__":
    r = main(os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
    for k in ("added", "dropped"):
        if r[k]:
            print(f"  {k}: " + " ".join(u[len(SITE):] for u in r[k][:40]) + (" …" if len(r[k]) > 40 else ""))
