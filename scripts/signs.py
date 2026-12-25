#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
A sign stays on the left of its number, and a date in its own order, in a right-to-left line.

"-0.938" written in a Persian, Kurdish, Arabic or Urdu line is drawn "0.938-": the sign has no direction of its own, so it goes
to the far side of the number. 474 numbers on 17 of 73 main pages stood like that (2026-12-25): the change of a coin, the result of a
strategy, NUPL … where the sign is the point. A left-to-right mark (U+200E, nothing to see) before the sign keeps it in its place.
A date written 2026-12-06 after Persian words is drawn 06-12-2026, and 2026-W52 is drawn W52-2026, by the same law: 82 of them on 27 of
212 pages. The same mark before them keeps year, month and day in order.

This step writes the mark into the built pages of the right-to-left languages, after every step that reads their words and before the
light copy. Numbers that a page's own script writes get theirs in the browser (assets/chrome.js, «signs»), by the same rule:
a sign counts when a number follows it at once and no letter, number or closing bracket stands before it, so ج-۵, GPT-5 and 5-10
are left as they are. Running it twice changes nothing.

    python3 scripts/signs.py [root]          Test: python3 tests/test_signs.py
"""
import os
import re
import sys
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIGN = re.compile("(?<![\\w.:/)\\]\u2013\u2014\\-+\u2212\u200e\u2066])([\u2212+\\-])(?=[$\u20ae]?\\d)")
DATE = re.compile("(?<![\\w.:/\\-\u200e\u2066])(?=[\\d۰-۹]{4}-(?:[\\d۰-۹]{2}-[\\d۰-۹]{2}|W\\d\\d)(?![\\d۰-۹]))", re.A)
RAW = re.compile(r"(<script\b.*?</script\s*>|<style\b.*?</style\s*>|<template\b.*?</template\s*>|<textarea\b.*?</textarea\s*>|<pre\b.*?</pre\s*>|<code\b.*?</code\s*>|<!--.*?-->|<[^>]*>)", re.S | re.I)
RTL = re.compile(rb'<html\b[^>]*\bdir="?rtl')
SKIP = {"scripts", "tests", "server", "cloudflare", "android", "windows", "chrome-extension", "data", "content", "node_modules", ".git", "lite"}


def fix_text(t):
    return DATE.sub("\u200e", SIGN.sub("\u200e\\1", t))


def fix(doc):
    """the page with the mark before every sign of its visible text"""
    i = doc.find("<body")
    if i < 0:
        return doc
    parts = RAW.split(doc[i:])
    for k in range(0, len(parts), 2):          # the odd ones are tags, scripts, styles
        if parts[k] and (SIGN.search(parts[k]) or DATE.search(parts[k])):
            parts[k] = fix_text(parts[k])
    return doc[:i] + "".join(parts)


def one(p):
    with open(p, "rb") as f:
        raw = f.read()
    if not RTL.search(raw[:4000]):
        return 0
    doc = raw.decode("utf-8", "surrogateescape")
    new = fix(doc)
    if new == doc:
        return 0
    with open(p, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(new)
    return new.count("\u200e") - doc.count("\u200e")


def pages(root):
    for d, ds, fs in os.walk(root):
        if d == root:
            ds[:] = [x for x in ds if x not in SKIP and not x.startswith(".")]
        for f in fs:
            if f.endswith(".html"):
                yield os.path.join(d, f)


def main():
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT
    ps = list(pages(root))
    with Pool(os.cpu_count() or 2) as pool:
        got = [n for n in pool.imap_unordered(one, ps, chunksize=40) if n]
    print(f"signs: {sum(got)} signs and dates kept in their order on {len(got)} of {len(ps)} pages")


if __name__ == "__main__":
    main()
