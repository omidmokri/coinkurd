#!/usr/bin/env python3
"""The vendored games under games/ load nothing from other hosts, keep their licence, and stay out of search
(the /games/ page is the indexed one). Run: python3 tests/test_games.py"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAMES = {"trading-game": "Michael Schwartz"}


def main():
    bad = []
    for name, author in GAMES.items():
        d = os.path.join(ROOT, "games", name)
        lic = open(os.path.join(d, "LICENSE.md"), encoding="utf-8").read()
        if "MIT" not in lic or author not in lic:
            bad.append(f"{name}: LICENSE.md lost the MIT notice or the author")
        h = open(os.path.join(d, "index.html"), encoding="utf-8").read()
        for m in re.finditer(r'<(?:script|link(?![^>]*rel="canonical"))\b[^>]*\b(?:src|href)="([^"]+)"', h):
            if re.match(r"(?:https?:)?//", m.group(1)):
                bad.append(f"{name}: loads {m.group(1)} from another host")
        if re.search(r"<script\b(?![^>]*\bsrc=)[^>]*>", h):
            bad.append(f"{name}: inline script (its CSP allows only script files from this site)")
        if re.search(r'\sstyle="', h):
            bad.append(f"{name}: inline style attribute (its CSP blocks it)")
        if "Content-Security-Policy" not in h or 'content="noindex' not in h:
            bad.append(f"{name}: CSP or noindex missing")
        if "serviceWorker" in h:
            bad.append(f"{name}: registers its own service worker")
    print("\n".join(bad) or f"games ok: {', '.join(GAMES)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
