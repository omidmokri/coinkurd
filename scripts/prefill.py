#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Persian text written into the pages that used to arrive empty.

Eighteen pages (the tools, the lab, «my space», the dashboards, the home page's lower half …) and the pages made from
them (one per indicator, one per coin's DNA) carry their words in a small
fa/ckb/en table inside a script and fill <… data-t="key"></…> or data-i="key" with it once the script runs. Until then the
page was bare: 560 labels in all. A search engine or a reader without the script saw nothing, a slow phone saw the page
jump as every line arrived, and the light copy (/lite/) of these pages had no words.

This step reads the same table (scripts/lang_body.py js_table, which the language copies already use) and writes the
Persian entry into each empty element of the built page. The page's own script then sets the same words again, or the
visitor's language, exactly as before; nothing else changes. /me/ gets the line of the day the same way (quote()). Works on the built tree only and is never committed, so a
table and its page cannot drift apart. A key that is not found stays empty, as it was.

Run after the language copies (they read the same tables themselves) and before the light copy (it has no script):
    python3 scripts/prefill.py [root]          Test: python3 tests/test_prefill.py
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lang_body  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = re.compile(r"(<script\b.*?</script\s*>|<style\b.*?</style\s*>|<template\b.*?</template\s*>|<!--.*?-->)", re.S | re.I)
EMPTY = re.compile(r'(<([a-zA-Z][\w-]*)\b[^<>]*?\sdata-(?:t|i)="([\w.-]+)"[^<>]*>)\s*(</\2\s*>)')
SRC = re.compile(r'<script\b[^>]*?\ssrc="([^"?#]+)', re.I)
FA = re.compile(rb'<html\b[^>]*\blang="fa"')
SHARED = re.compile(r"(^|/)assets/(vendor/|(ui2|nx|chrome|ar|i18n|deep|ask|live|offline)[\w-]*\.js)")
SKIP = {"encyclopedia", "lite", "tests", "scripts", "server", "cloudflare", "android", "windows", "chrome-extension", "data", "content", ".git"}


def tables(doc, folder, root):
    """the page with its own scripts behind it: the table is inline on some pages and in the page's script on others"""
    out = [doc]
    for u in SRC.findall(doc):
        if u.startswith(("http:", "https:", "//")):
            continue
        p = os.path.normpath(os.path.join(root, u.lstrip("/")) if u.startswith("/") else os.path.join(folder, u))
        if p.startswith(root) and not SHARED.search(p.replace(os.sep, "/")) and os.path.isfile(p):
            with open(p, encoding="utf-8", errors="replace") as f:
                out.append(f.read())
    return "\n".join(out)


def words(src, key):
    """the table's entry; also one without a Persian letter (a brand name, a number, a tag that is the same in every language), which
    lang_body.js_table refuses because it cannot tell the languages apart: only when the key stands in the scripts three times, no more"""
    t = lang_body.js_table(src, key)
    if t:
        return t
    k = re.escape(key)
    v = [a or b for a, b in re.findall(r"""(?:(?<![\w$."'])""" + k + r'|"' + k + r'"|\'' + k + r"""')\s*:\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")""", src)]
    if len(v) != 3 or not all(x.strip() for x in v) or any("\\" in x for x in v):
        return None
    num = re.compile(r"[\d۰-۹٠-٩][\d۰-۹٠-٩.,٫٬%٪]*")
    return dict(zip(("fa", "ckb", "en"), v)) if len(set(v)) == 1 or all(num.fullmatch(x) for x in v) or (lang_body.ARAB.search(v[1]) and lang_body.LATW.search(v[2]) and not lang_body.ARAB.search(v[2])) else None


def fill(doc, folder, root=ROOT):
    """(the page with its Persian words in place, how many were written, the keys that were not found)"""
    parts, src, n, miss = RAW.split(doc), None, 0, []
    for i in range(0, len(parts), 2):
        if ' data-t="' not in parts[i] and ' data-i="' not in parts[i]:
            continue

        def put(m):
            nonlocal src, n
            if src is None:
                src = tables(doc, folder, root)
            t = words(src, m.group(3))
            if not t or not t["fa"].strip() or "<script" in t["fa"].lower() or "${" in t["fa"]:
                miss.append(m.group(3))
                return m.group(0)
            n += 1
            return m.group(1) + t["fa"] + m.group(4)

        parts[i] = EMPTY.sub(put, parts[i])
    return "".join(parts), n, miss


def quote(doc, folder, root=ROOT, now=None):
    """«my space» opens with the line of the day, the largest thing on a phone's first screen, and it came last: four seconds on a slow phone,
    after the scripts and the list of a thousand lines. The line of the day of the release is written into the page in the site's three
    languages, word for word as me/mine.js draws it (renderQuote; the same day index as the bot's, scripts/bot_quotes.py), and me/mine.js
    keeps it while it is still today's. assets/early.js shows each reader the one with data-rl of the reader's language before the first
    line is painted"""
    spot = '<div class="mx-q" id="mnQ"></div>'
    if doc.count(spot) != 1:
        return doc, 0
    import bot_quotes as Q
    src = tables(doc, folder, root)
    head, nxt, i = lang_body.js_table(src, "qT"), lang_body.js_table(src, "qNext"), Q.day_index(now)
    if not head or not nxt:
        return doc, 0
    out = ""
    for lg in ("fa", "ckb", "en"):
        got = Q.get(lg, i)
        if not got or got[1] != lg:          # no line in this language: the page's script finds another one, as before
            continue
        q, _code, who = got
        away = "" if lg == "fa" else " hidden"
        out += (f'<div data-rl="{lg}"{away}><small>{Q.e(head[lg])}</small><p lang="{lg}" dir="{"ltr" if lg == "en" else "rtl"}">{Q.e(" ".join(q["t"].split()))}</p>'
                f'<small class="mn-qa"><a href="/quotes/#q-{q["n"]}">— {Q.e(who)}</a></small></div>'
                f'<button class="btn mn-qn" type="button" data-rl="{lg}"{away}>↻ {Q.e(nxt[lg])}</button>')
    if 'data-rl="fa"' not in out:
        return doc, 0
    return doc.replace(spot, f'<div class="mx-q" id="mnQ" data-qn="{i + 1}"><span class="mn-qk" aria-hidden="true">❝</span>{out}</div>'), 1


def pages(root):
    """the root's own pages and every Persian page folder below it (a coin's or an indicator's page is made from its parent's
    template, so it has the same empty labels); the language copies are made later from these and are left alone"""
    for f in ("index.html", "404.html"):
        if os.path.isfile(os.path.join(root, f)):
            yield os.path.join(root, f)
    for d in sorted(os.listdir(root)):
        if d in SKIP or not os.path.isdir(os.path.join(root, d)):
            continue
        for at, dirs, files in os.walk(os.path.join(root, d)):
            dirs.sort()
            if "index.html" not in files:
                continue
            p = os.path.join(at, "index.html")
            with open(p, "rb") as f:
                raw = f.read()
            if (b' data-t="' in raw or b' data-i="' in raw) and FA.search(raw[:400]):
                yield p


def main():
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT
    total, done, left = 0, 0, {}
    for p in pages(root):
        with open(p, encoding="utf-8") as f:
            doc = f.read()
        new, n, miss = fill(doc, os.path.dirname(p), root)
        new, k = quote(new, os.path.dirname(p), root)
        n += k
        if n:
            with open(p, "w", encoding="utf-8") as f:
                f.write(new)
            total, done = total + n, done + 1
        if miss:
            left[os.path.relpath(p, root)] = miss
    print(f"prefill: {total} Persian labels written into {done} pages" + (f"; no text found for {left}" if left else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
