#!/usr/bin/env python3
"""Last build step: keep every page's search snippet inside what Google shows.

<title> over 60 characters and <meta name="description"> over 160 (JavaScript length, as audit tools count) are shortened with the same rules page() uses
(build_pages.seo_title / seo_desc: decoration removed, cut at a word boundary, "…"). Pages made by page() already
comply; this catches the hand-made pages and the builders with their own templates (kids, indicators, terminal …).
A description under 70 characters, or a missing one, gets the page title and a site line in the page language.
og:title / og:description are left whole for link previews. Idempotent: a compliant page is not touched.

Also, on every page: a stylesheet or a KaTeX script served by another host is made non-blocking
(chrome.async_css, chrome.async_katex), so a host that cannot be reached (2026-11-20, from inside Iran)
can never hold up the first paint.

And two repairs of what the finished site showed when every address on it was asked (2026-12-25, Omid Dabbaghchi Mokri):
* a page about an earlier day names coins that have left the site's list since, and their own page with them (124 coins,
  20 DNA pages): the name leads to the coin's live chart instead of «not found» (lost_coins);
* Cloudflare hides everything that looks like an e-mail address behind a script, on some pages half a sentence with it, and
  links to a page that does not exist: a page that prints such an address says so in Cloudflare's own way (plain_mail).

Run after all builders, before the site is uploaded: python3 scripts/seo_tidy.py    Test: python3 tests/test_seo_tidy.py
"""
import functools
import html
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chrome  # noqa: E402
from build_pages import jlen, seo_desc, seo_title  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {".git", "node_modules", "scripts", "tests", ".github", "android", "chrome-extension"}
T_RE = re.compile(r"<title>([^<]*)</title>")
D_RE = re.compile(r'(<meta name="description" content=")([^"]*)(")')
SUFFIX = " | entekhab.net"
LANG_RE = re.compile(r'<html[^>]*\blang="([a-z]+)')
D_MIN = 70          # audit tools flag descriptions under 70 characters
TAIL = {
    "fa": "تحلیل، اخبار روز و ابزارهای رایگان بازار رمزارز، طلا و ارز در انتخاب (entekhab.net)",
    "ckb": "شیکاری، هەواڵی ڕۆژ و ئامرازە بێبەرامبەرەکانی بازاڕی دراوی دیجیتاڵ، زێڕ و دراو لە entekhab.net",
    "en": "Daily crypto, gold and currency market analysis, news and free tools on entekhab.net",
}


def fill(desc, title, lang):
    """A description under D_MIN grows with the page title and a site line in the page's language."""
    tail = TAIL.get(lang, TAIL["fa"])
    title = title[:-len(SUFFIX)] if title.endswith(SUFFIX) else title
    d = (desc or "").strip(" —")
    if title and title not in d and jlen(d) + jlen(title) < D_MIN:
        d = (title + " — " + d).strip(" —")
    if jlen(d) < D_MIN and tail not in d:
        d = (d + " — " + tail).strip(" —")
    return seo_desc(d, 158)


def tidy(doc):
    head_end = doc.find("</head>")
    if head_end < 0:
        return doc
    head, rest = doc[:head_end], doc[head_end:]
    lm = LANG_RE.search(doc[:400])
    lang = lm.group(1) if lm else "fa"
    m = T_RE.search(head)
    title = html.unescape(m.group(1)) if m else ""
    if m and jlen(title) > 60:
        t = title[:-len(SUFFIX)] if title.endswith(SUFFIX) else title
        title = seo_title(t)
        head = head[:m.start()] + "<title>" + html.escape(title, quote=False) + "</title>" + head[m.end():]
    d = D_RE.search(head)
    if d:
        cur = html.unescape(d.group(2))
        new = seo_desc(cur) if jlen(cur) > 160 else fill(cur, title, lang) if jlen(cur) < D_MIN else cur
        if new != cur:
            head = head[:d.start()] + d.group(1) + html.escape(new) + d.group(3) + head[d.end():]
    elif m and 'name="robots" content="noindex' not in head:
        m = T_RE.search(head)
        tag = '<meta name="description" content="' + html.escape(fill("", title, lang)) + '">'
        head = head[:m.end()] + tag + head[m.end():]
    return chrome.async_katex(chrome.async_css(head + rest))


COIN_RE = re.compile(r"""(\shref=(["']))/(coins|dna)/([a-z0-9]{1,15})/\2""")
COIN_LD = re.compile(r'(, *)?"url": *"https://entekhab\.net/coins/([a-z0-9]{1,15})/"')
MAIL_RE = re.compile(r"[A-Za-z0-9._%+-]@[A-Za-z0-9-]+\.[A-Za-z]{2,}")
BODY_RE = re.compile(r"<body\b[^>]*>")


@functools.lru_cache(maxsize=None)
def has_page(kind, coin):
    return os.path.isfile(os.path.join(ROOT, kind, coin, "index.html"))


@functools.lru_cache(maxsize=None)
def built(kind):
    """the coin pages are there at all (a partial run on a desk has none: nothing is judged missing then)"""
    d = os.path.join(ROOT, kind)
    return os.path.isdir(d) and len(os.listdir(d)) > 15


def lost_coins(doc):
    def link(m):
        if not built(m.group(3)) or has_page(m.group(3), m.group(4)):
            return m.group(0)
        return f"{m.group(1)}/market/?s={m.group(4).upper()}USDT{m.group(2)}"

    doc = COIN_RE.sub(link, doc) if "/coins/" in doc or "/dna/" in doc else doc
    return COIN_LD.sub(lambda m: m.group(0) if not built("coins") or has_page("coins", m.group(2)) else "", doc) if '"url"' in doc else doc


def plain_mail(doc):
    if "<!--email_off-->" in doc or "@" not in doc:
        return doc
    m = BODY_RE.search(doc)
    end = doc.rfind("</body>")
    if not m or end < 0 or not MAIL_RE.search(re.sub(r"<script\b.*?</script\s*>|<style\b.*?</style\s*>", "", doc[m.end():end], flags=re.S)):
        return doc
    return doc[:m.end()] + "<!--email_off-->" + doc[m.end():end] + "<!--/email_off-->" + doc[end:]


def main():
    changed = seen = 0
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = [x for x in dns if x not in SKIP]
        for fn in fns:
            if not fn.endswith(".html"):
                continue
            p = os.path.join(dp, fn)
            with open(p, encoding="utf-8", errors="surrogateescape") as f:
                doc = f.read()
            seen += 1
            new = plain_mail(lost_coins(tidy(doc)))
            if new != doc:
                with open(p, "w", encoding="utf-8", errors="surrogateescape") as f:
                    f.write(new)
                changed += 1
    print(f"seo_tidy: {changed} of {seen} pages put right")


if __name__ == "__main__":
    main()
