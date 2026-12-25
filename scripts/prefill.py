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
visitor's language, exactly as before; nothing else changes. Works on the built tree only and is never committed, so a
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
            t = lang_body.js_table(src, m.group(3))
            if not t or not t["fa"].strip() or "<script" in t["fa"].lower() or "${" in t["fa"]:
                miss.append(m.group(3))
                return m.group(0)
            n += 1
            return m.group(1) + t["fa"] + m.group(4)

        parts[i] = EMPTY.sub(put, parts[i])
    return "".join(parts), n, miss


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
