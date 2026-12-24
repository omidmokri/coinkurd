#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Tests for scripts/pages_trim.py: what is listed leaves the package and comes back unchanged, the live files stay, and
nothing a browser, an app or the offline copy loads is on the list.
Run: python3 tests/test_pages_trim.py"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(REPO, "scripts"))
import mesh_bundle  # noqa: E402
import pages_trim as T  # noqa: E402

FAILS = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name + (("  " + str(extra)) if not ok else ""))
    if not ok:
        FAILS.append(name)


def tree(d):
    return {os.path.relpath(os.path.join(dp, f), d): open(os.path.join(dp, f), "rb").read() for dp, _d, fs in os.walk(d) for f in fs}


tmp = tempfile.mkdtemp(prefix="trim_")
try:
    root, keep = os.path.join(tmp, "site"), os.path.join(tmp, "keep")
    for p in ("data/i18n/de.json", "data/i18n/fr.json", "data/i18n_ar.json", "data/yt-book/fa/ch/1.json", "data/quotes.json",
              "data/i18n_glossary.json", "i18n/de/common.json", "index.html", "tests/mesh-emu/index.html"):
        os.makedirs(os.path.join(root, os.path.dirname(p)), exist_ok=True)
        open(os.path.join(root, p), "w").write(p)
    before = tree(root)
    T.hold(root, keep)
    check("the caches are gone, the site's files are not", sorted(tree(root)) == sorted(
        ["data/quotes.json", "data/i18n_glossary.json", "i18n/de/common.json", "index.html", "tests/mesh-emu/index.html"]), sorted(tree(root)))
    check("put back exactly as it was", T.restore(root, keep) == 3 and tree(root) == before)
    bad = os.path.join(tmp, "bad.txt")
    for line in ("data", "../x", "assets", "data/../assets"):
        open(bad, "w").write(line + "\n")
        try:
            T.paths(bad)
            check(f"{line!r} is refused", False)
        except SystemExit:
            check(f"{line!r} is refused", True)
finally:
    shutil.rmtree(tmp, ignore_errors=True)

L = T.paths()
hit = lambda p: [x for x in L if p.strip("/") == x or p.strip("/").startswith(x + "/")]  # noqa: E731
check("the Bluetooth copy needs none of them", not [p for p in mesh_bundle.DATA + mesh_bundle.CORE if hit(p)])
files = subprocess.run(["git", "-C", REPO, "ls-files", "*.js", "*.mjs", "*.html", "*.java", "*.cs", "*.kt", "*.sh", "*.webmanifest"],
                       capture_output=True, text=True).stdout.splitlines()
rx = re.compile(r"(?<![\w-])data/(?:" + "|".join(re.escape(x[5:]) for x in L) + r")(?=[/\"'`?.\s]|$)")
found = []
for f in files:
    if f.startswith(("data/", "scripts/", "tests/")):
        continue
    s = open(os.path.join(REPO, f), encoding="utf-8", errors="replace").read()
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    found += [(f, m.group(0)) for m in rx.finditer(s)]
check(f"no page, app or server file names one ({len(files)} files read)", not found, found[:5])
print("\nall passed" if not FAILS else f"\n{len(FAILS)} failed")
sys.exit(1 if FAILS else 0)
