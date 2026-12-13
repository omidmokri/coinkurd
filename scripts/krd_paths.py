#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kurdish at Kurdistan's own name: entekhab.net/krd/ for both dialects.

The owner, 2026-12-13: «وقتی زبان کوردی انتخاب میشود برای هر دو لهجه باید روی ckb نرود و به اسم krd تغییر پیدا کند،
چرا که دامین کوردستان krd است». So every Kurdish address a visitor sees uses krd:

  /ckb/…            ->  /krd/…           Sorani: the main pages, the translated posts (/krd/p/<id>/), /krd/feed.xml
  /kmr/…            ->  /krd/kmr/…       Kurmanji
  /market/ckb/      ->  /market/krd/     (a forward to /market/?lang=krd)
  /market/kmr/      ->  /market/krd/kmr/
  ?lang=ckb         ->  ?lang=krd        in links (assets/pro/app.js reads both)
  /encyclopedia/t/ckb/ -> /encyclopedia/t/krd/   moved in the repo itself (the old files are forwards; see below)

Only addresses change. Language codes are not addresses and stay valid codes, as the standards require: <html lang>,
hreflang, og:locale and the news sitemap keep ckb / kmr / ku (krd is not a language code, and Google rejects an
invalid hreflang). The language a visitor saved (ck_lang = ckb in localStorage) keeps working as it is.

How: every builder keeps writing the language folders under their codes (ckb/, kmr/, market/ckb/ …), so none of the
many steps that read a page's language from its folder (sitemaps, breadcrumbs, search index, Arabic and globe layers)
has to change. This step runs last on the built site, after the site-wide sitemap and before the leak guard, in both
workflows that deploy (pages.yml, update.yml). It

  1. moves each built Kurdish folder to its krd address (file by file, so a rerun is harmless);
  2. rewrites every link to the old addresses in the built pages, sitemaps, feeds, robots.txt and JSON (search index):
     only addresses that start at the site's root (https://entekhab.net/ckb/…, "/ckb/…", '/kmr/…'), so /coins/ckb/
     (the CKB coin), /tts/ckb/ and text such as "fa/ckb/en" are left alone;
  3. leaves a forward at every old address (canonical + meta refresh 0 + location.replace, which search engines treat
     as a permanent redirect; GitHub Pages has no server redirects), so links already shared in Telegram, bookmarks
     and search results keep working and their ranking moves to the new address. A feed cannot forward, so
     /ckb/feed.xml stays as a copy of /krd/feed.xml. 404.html catches any old Kurdish address not built any more.

Run: python3 scripts/krd_paths.py [root]          Test: python3 tests/test_krd_paths.py
"""
import html
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://entekhab.net"
MARK = "<!--ek:krd-fwd-->"

# old folder (from the root) -> new folder; the order matters: /krd/ first, then Kurmanji inside it
MOVES = (("ckb", "krd"), ("kmr", "krd/kmr"), ("market/ckb", "market/krd"), ("market/kmr", "market/krd/kmr"))
NEW_OF = dict(MOVES)

TEXT_EXT = (".html", ".xml", ".json", ".txt", ".webmanifest")
SKIP_TOP = {".git", "tts", "tts_check", "node_modules", "__pycache__", "_episode", "_world_post", "scripts", "tests"}

# an address of an old Kurdish folder: at the site's root, either after the host or right after a quote, "(", "=",
# a space, ">", "," or "[" (an attribute, a JSON string, a CSS url(), a sitemap <loc>, srcset)
ADDR = re.compile(r"(?:(?<=https://entekhab\.net)|(?<=http://entekhab\.net)|(?<=[\"'(=\s>,\[`]))"
                  r"/(market/ckb|market/kmr|encyclopedia/t/ckb|ckb|kmr)(?=[/\"'?#<)\s,`]|$)")
QLANG = re.compile(r"(?<=[?&])lang=ckb\b")


def new_addr(old):
    return "encyclopedia/t/krd" if old == "encyclopedia/t/ckb" else NEW_OF[old]


def rewrite(s):
    """every link to an old Kurdish address -> its krd address"""
    if "/ckb" not in s and "/kmr" not in s and "lang=ckb" not in s:
        return s
    s = ADDR.sub(lambda m: "/" + new_addr(m.group(1)), s)
    return QLANG.sub("lang=krd", s)


def stub(new_url, title="entekhab.net", desc="", lang="ckb", dir_="rtl"):
    """a page at an old address that sends the visitor (with ?query and #hash) and search engines to the new one"""
    u = html.escape(new_url, quote=True)
    t = html.escape(title or "entekhab.net")
    d = f'<meta name="description" content="{html.escape(desc, quote=True)}">' if desc else ""
    path = new_url[len(SITE):] if new_url.startswith(SITE) else new_url
    return (f'<!doctype html><html lang="{html.escape(lang)}" dir="{dir_}">{MARK}<head><meta charset="utf-8">'
            f'<title>{t}</title>{d}<link rel="canonical" href="{u}">'
            f'<meta http-equiv="refresh" content="0;url={html.escape(path, quote=True)}">'
            f'<script>location.replace({path!r}+location.search+location.hash)</script></head>'
            f'<body><a href="{html.escape(path, quote=True)}">{t}</a></body></html>\n')


def url_of(rel):
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return SITE + "/"
    if rel.endswith("/index.html"):
        return SITE + "/" + rel[: -len("index.html")]
    return SITE + "/" + rel


def is_stub(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return MARK in f.read(400)
    except OSError:
        return False


def head_of(h):
    t = re.search(r"<title>(.*?)</title>", h, re.S)
    lg = re.search(r'<html\b[^>]*\blang="([^"]*)"', h)
    dr = re.search(r'<html\b[^>]*\bdir="([^"]*)"', h)
    return (html.unescape(t.group(1)).strip() if t else "entekhab.net", lg.group(1) if lg else "ckb",
            dr.group(1) if dr else "rtl")


def move(root, old, new):
    """old/… -> new/… file by file; the old place keeps a forward (pages) or a copy (feeds and other files).
       Returns the number of pages moved. A folder holding only forwards already is skipped (a rerun)."""
    src = os.path.join(root, *old.split("/"))
    if not os.path.isdir(src):
        return 0
    n = 0
    for dp, dns, fns in os.walk(src):
        rel = os.path.relpath(dp, src)
        for fn in fns:
            f = os.path.join(dp, fn)
            if fn.endswith(".html") and is_stub(f):
                continue
            to = os.path.normpath(os.path.join(root, *new.split("/"), rel, fn))
            os.makedirs(os.path.dirname(to), exist_ok=True)
            shutil.copyfile(f, to)
            if fn.endswith(".html"):
                with open(f, encoding="utf-8", errors="replace") as fh:
                    title, lang, dir_ = head_of(fh.read(20000))
                with open(f, "w", encoding="utf-8") as fh:
                    fh.write(stub(url_of(os.path.relpath(to, root)), title, lang=lang, dir_=dir_))
                n += 1
    return n


def walk_text(root):
    for dp, dns, fns in os.walk(root):
        rel = os.path.relpath(dp, root)
        top = "" if rel == "." else rel.split(os.sep)[0]
        if top in SKIP_TOP or top.startswith("."):
            dns[:] = []
            continue
        for fn in fns:
            if fn.endswith(TEXT_EXT):
                yield os.path.join(dp, fn)


def main(root=ROOT):
    moved = {old: move(root, old, new) for old, new in MOVES}
    changed = 0
    for f in walk_text(root):
        if f.endswith(".html") and is_stub(f):
            continue
        try:
            with open(f, encoding="utf-8") as fh:
                s = fh.read()
        except (OSError, UnicodeDecodeError):
            continue
        t = rewrite(s)
        if t != s:
            with open(f, "w", encoding="utf-8") as fh:
                fh.write(t)
            changed += 1
    print("krd addresses: " + ", ".join(f"/{o}/ -> /{NEW_OF[o]}/ {n} pages" for o, n in moved.items())
          + f"; links rewritten in {changed} files")
    return moved, changed


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
