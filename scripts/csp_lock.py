#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Only the scripts we wrote may run: the last word of the site's security policy.

Every page ships some code inline (the design switch, the language switch, the page's own app), so its policy
(scripts/chrome.py CSP) had to say 'unsafe-inline': any script that found its way into a page, through a post, a chat
message or a hole nobody knows yet, would have been allowed too. This step reads the finished page, works out the
SHA-256 of each inline script that is really in it and writes them into the page's policy. A browser that sees a hash
ignores 'unsafe-inline' (it stays only for browsers older than hashes), so a script that was not there when the page was
built does not run.

* An inline handler (onclick="…", onerror="…") counts as a script. The few that are left, in a page or in the HTML a
  script of ours writes, are allowed one by one by their own hash ('unsafe-hashes'). One that is put together from
  pieces cannot be known here: it is reported, and tests/test_csp_lock.py fails on it.
* The menu asks the browser to fetch the next page a moment early with one fixed line of rules (assets/ui2.js, RULES). It
  is allowed by its own hash; Chrome no longer honours 'inline-speculation-rules' beside hashes, the word stays for others.
* The one outside host a script may come from (TradingView's chart on the coin pages) is named on those pages only.
* A page that had no policy at all (the encyclopedia and its 1,518 term pages, the forwards of old addresses) gets the
  site's own.
* /lite/, /swap/, /dex/ and /time/ allow no inline script at all and are left as they are.

It must be the last step that touches a page: a script changed after it would not run. In pages.yml and update.yml it
stands right before pages_keep.py.
Run: python3 scripts/csp_lock.py [root]          Test: python3 tests/test_csp_lock.py
"""
import base64
import hashlib
import html
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chrome  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {"lite", "tests", "scripts", "server", "cloudflare", "android", "windows", "chrome-extension", "node_modules", "content"}
META = re.compile(r'(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(">)')
SCRIPT = re.compile(r"<script\b([^>]*)>(.*?)</script\s*>", re.S | re.I)
SRC = re.compile(r"\ssrc\s*=", re.I)
TYPE = re.compile(r"""\stype\s*=\s*["']?([^"'\s>]+)""", re.I)
DATA = re.compile(r"json|template|text/plain|x-shader", re.I)          # not code: never run, never checked
HANDLER = re.compile(r"""\son[a-z]{3,}\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.I)
TAG = re.compile(r"<[a-zA-Z][^<>]*\son[a-z]{3,}\s*=[^<>]*>")
# a handler inside a string of our own code: onerror="…" with the string's own escapes
IN_CODE = re.compile(r"""\bon(?:click|error|load|change|input|submit|focus|blur|toggle|key[a-z]+|mouse[a-z]+|pointer[a-z]+|touch[a-z]+)=(\\?["'])(.*?)\1""")
PIECES = re.compile(r"""['"`]\s*\+|\+\s*['"`]|\$\{""")
STRICT = re.compile(r"script-src[^;]*")
OUTSIDE = "https://s3.tradingview.com"


def sha(text):
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode("utf-8", "surrogateescape")).digest()).decode() + "'"


def code_handlers(src):
    """(the constant inline handlers our own scripts write into HTML, the ones made of pieces)"""
    good, odd = set(), set()
    for q, body in IN_CODE.findall(src):
        if PIECES.search(body.replace("\\'", "").replace('\\"', "")):
            odd.add(body)
        elif body.strip():
            good.add(html.unescape(re.sub(r"\\(['\"])", r"\1", body)))
    return good, odd


def prefetch_rules(root):
    """the menu's fixed line of speculation rules, read from the script that writes it"""
    try:
        with open(os.path.join(root, "assets", "ui2.js"), encoding="utf-8") as f:
            m = re.search(r"var RULES ?= ?'([^'\\]+)';", f.read())      # with or without the blanks (scripts/squeeze_assets.mjs)
    except OSError:
        return None
    return m.group(1) if m else None


def shared_handlers(root):
    good, odd = set(), set()
    for at, dirs, files in os.walk(root):
        rel = os.path.relpath(at, root)
        dirs[:] = [d for d in dirs if d not in ("vendor", "node_modules", "l10n", "data") and not d.startswith(".") and not (rel == "." and d in SKIP | {"tts", "i18n", "p", "en", "ar", "krd"})]
        for f in files:
            if f.endswith((".js", ".mjs")) and not f.endswith(".min.js"):
                with open(os.path.join(at, f), encoding="utf-8", errors="replace") as h:
                    s = h.read()
                if "on" in s:
                    a, b = code_handlers(s)
                    good |= a
                    odd |= {f"{os.path.relpath(os.path.join(at, f), root)}: {x[:80]}" for x in b}
    return good, odd


def lock(doc, shared=(), rules=None):
    """the page with its policy closed around the scripts it has"""
    m = META.search(doc)
    if m and "'unsafe-inline'" not in (STRICT.search(m.group(2)) or [""])[0]:
        return doc                                            # its own policy allows no inline script
    if not m:
        if chrome.own_csp(doc):
            return doc
        c = re.search(r'<meta charset="?utf-8"?\s*/?>', doc, re.I) or re.search(r"<head\b[^>]*>", doc, re.I)
        if not c:
            return doc
        doc = doc[:c.end()] + f'<meta http-equiv="Content-Security-Policy" content="{chrome.CSP}">' + doc[c.end():]
        m = META.search(doc)
    hashes, handlers = [], set(shared)
    bare = []
    at = 0
    for s in SCRIPT.finditer(doc):
        bare.append(doc[at:s.start()])
        at = s.end()
        attrs, code = s.group(1), s.group(2)
        t = TYPE.search(attrs)
        if SRC.search(attrs) or (t and DATA.search(t.group(1))) or not code.strip():
            continue
        h = sha(code.replace("\r\n", "\n").replace("\r", "\n"))
        if h not in hashes:
            hashes.append(h)
        if "on" in code:
            handlers |= code_handlers(code)[0]
    bare.append(doc[at:])
    for tag in TAG.findall("".join(bare)):
        for a, b in HANDLER.findall(tag):
            if (a or b).strip():
                handlers.add(html.unescape(a or b))
    # the one outside script host is TradingView's, for the chart on the coin pages: only the pages that load it name it
    drop = set() if OUTSIDE in "".join(bare).replace(m.group(0), "") or any(OUTSIDE in s.group(1) for s in SCRIPT.finditer(doc)) else {OUTSIDE}
    if rules and sha(rules) not in hashes:
        hashes.append(sha(rules))
    extra = ["'inline-speculation-rules'"] + hashes
    if handlers:
        extra += ["'unsafe-hashes'"] + [h for h in sorted(map(sha, handlers)) if h not in hashes]

    def close(p):
        words = [w for w in p.group(0).split() if not w.startswith("'sha256-") and w not in ("'unsafe-hashes'", "'inline-speculation-rules'") and w not in drop]
        return " ".join(words + extra)

    policy = STRICT.sub(close, m.group(2), count=1)
    return doc[:m.start()] + m.group(1) + policy + m.group(3) + doc[m.end():]


def pages(root):
    for at, dirs, files in os.walk(root):
        rel = os.path.relpath(at, root)
        dirs[:] = [d for d in dirs if not d.startswith(".") and not (rel == "." and d in SKIP | {"data", "assets"})]
        for f in files:
            if f.endswith(".html"):
                yield os.path.join(at, f)


def _one(job):
    p, shared, rules = job
    with open(p, encoding="utf-8", errors="surrogateescape", newline="") as f:
        doc = f.read()
    new = lock(doc, shared, rules)
    if new == doc:
        return 0
    with open(p, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(new)
    return 1


def security_txt(root):
    """/.well-known/security.txt (RFC 9116): where to report a hole. Its end date is moved on by every build, so it never runs out"""
    end = (datetime.now(timezone.utc) + timedelta(days=300)).strftime("%Y-%m-%dT00:00:00Z")
    d = os.path.join(root, ".well-known")
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "security.txt"), "w", encoding="utf-8") as f:
        f.write("# entekhab.net: found a security problem? Please tell us first; thank you.\n"
                "Contact: https://t.me/Kurdistan_Coin\nContact: https://entekhab.net/about/\n"
                f"Expires: {end}\nPreferred-Languages: fa, ckb, en\nCanonical: https://entekhab.net/.well-known/security.txt\n")


def main():
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT
    security_txt(root)
    shared, odd = shared_handlers(root)
    rules = prefetch_rules(root)
    if not rules:
        print("::warning::csp_lock: the menu's prefetch rules were not found in assets/ui2.js")
    todo = [(p, tuple(sorted(shared)), rules) for p in pages(root)]
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as ex:
        done = sum(ex.map(_one, todo, chunksize=200))
    print(f"csp_lock: {done} of {len(todo)} pages closed; {len(shared)} inline handlers of our own scripts allowed by hash")
    for x in sorted(odd):
        print("::warning::csp_lock: a handler made of pieces cannot run:", x)
    return 0


if __name__ == "__main__":
    sys.exit(main())
