#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The addresses of the site's earlier version that search engines still list, sent to today's page on the same subject.

entekhab.net was a WordPress site in 1402; its pages are gone, so a reader who came from a search landed on a 404. OLD
holds the addresses found in a search index on 2026-12-24, and in Search Console's list of missing pages on
2026-12-25, whose subject has a page today. An old page with no such page
(a game's guide, a coin that is not on the site) keeps its 404: sending everything to the home page counts as an error
for search engines too. They should stay a year at least.

GitHub Pages has no server redirects, so each is a small page that opens the new one at once (scripts/krd_paths.py
stub(): canonical + refresh 0), which search engines read as a permanent move. Nothing is written over a page of today's
site, nor when the new page is not there. Runs on the built site, after the sitemaps (a forward is not listed).

gone() does the same for the pages that come and go with the market. /compare/ has the pairs of the twelve busiest coins, named
in the order of their volume, /dna/ the forty busiest, /coins/, /sectors/ and /categories/ whatever the market's list holds: when
a coin left them, the pages search engines had just listed were a 404 (/compare/nvdab-vs-doge/ on 2026-12-26). The last
published sitemap says which of them there were; those missing today lead to the closest page of today (the pair the other
way round, the coin's own page, the list itself). They are remembered in /i18n/gone.json, published with the site and read
by the next build, for KEEP days, and give way at once when the page is back.
Run: python3 scripts/seo_old_addresses.py [root]          Test: python3 tests/test_seo_small.py
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import krd_paths  # noqa: E402

ROOT = krd_paths.ROOT
T = "/encyclopedia/t/fa/"
OLD = {
    "chart": "/market/",                          # چارت
    "contact": "/about/",                         # تماس با ما
    "optimism": "/coins/op/",                     # شبکه Optimism و ارز OP چیست؟
    "alonzo": "/coins/ada/",                      # آپدیت آلونزو
    "dyor": T + "due-diligence.html",             # مفهوم دیور (Dyor)
    "taproot": T + "soft-fork.html",              # تپروت (Taproot) چیست؟
    "what-is-free-mint": T + "nft.html",          # فری مینت NFT چیست؟
    # کیف پول‌های ارز دیجیتال …
    "icp": T + "crypto-wallet.html", "knc": T + "crypto-wallet.html", "zrx": T + "crypto-wallet.html",
    "dgb": T + "crypto-wallet.html", "cel": T + "crypto-wallet.html", "chz": T + "crypto-wallet.html",
    # from Search Console's "Not found (404)" list, 2026-12-25
    "what-is-hashgraph": "/coins/hbar/",                                        # هش‌گراف، شبکهٔ هدرا
    "5-alarming-reasons-ripple-might-not-be-what-you-think": "/coins/xrp/",
    "a-primer-on-how-to-identify-fake-icos": T + "initial-coin-offering.html",
    "news/افزایش-قیمت-کاردانو-در-آستانه-ارتقای-چ": "/coins/ada/",
}


def main(root=ROOT, old=None):
    """-> (forwards written, addresses left alone)"""
    done, left = [], []
    for a, to in (OLD if old is None else old).items():
        page = os.path.join(root, *to.strip("/").split("/"))
        page = page if to.endswith(".html") else os.path.join(page, "index.html")
        here = os.path.join(root, a, "index.html")
        if not os.path.isfile(page) or (os.path.exists(os.path.join(root, a)) and not krd_paths.is_stub(here)):
            left.append(a)
            continue
        with open(page, encoding="utf-8", errors="replace") as f:
            title, lang, dir_ = krd_paths.head_of(f.read(20000))
        os.makedirs(os.path.dirname(here), exist_ok=True)
        with open(here, "w", encoding="utf-8") as f:
            f.write(krd_paths.stub(krd_paths.SITE + to, title, lang=lang, dir_=dir_))
        done.append(a)
    print(f"old addresses: {len(done)} lead to today's page" + (f"; left alone: {' '.join(left)}" if left else ""))
    return done, left


STATE = "i18n/gone.json"
FAMILY = re.compile(r"/(compare|dna|coins|sectors|categories)/([a-z0-9][a-z0-9._-]{0,60})/")
KEEP, MOST = 400, 3000            # days a forward stays, and how many there may be
# the ones that left on the last three days before the builds began to remember them (read from data/dna.json's own history)
FIRST = ("2026-12-25", [f"/dna/{c}/" for c in "baby bat crclb dia gala googlb hbar korub mmt mub nvdab rvn sky sndkb soxsb spcxb towns usds wlfi".split()]
         + [f"/compare/{c}-vs-nvdab/" for c in "btc eth sol zec xrp bnb near".split()] + [f"/compare/nvdab-vs-{c}/" for c in "soxlb pepe doge ena".split()])


def _live(path):
    """a file of the site as it is published now; "" when it is not there, None when it cannot be read"""
    for i in range(3):
        try:
            rq = urllib.request.Request(f"{krd_paths.SITE}/{path}?t={int(time.time())}", headers={"User-Agent": "entekhab-build"})
            with urllib.request.urlopen(rq, timeout=25) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return ""
        except (OSError, ValueError):
            pass
        time.sleep(3 * (i + 1))
    return None


def _page(root, addr):
    """a page of today's site at this address (a forward is none)"""
    f = os.path.join(root, *addr.strip("/").split("/"), "index.html")
    return os.path.isfile(f) and not krd_paths.is_stub(f)


def closest(root, addr):
    fam, slug = FAMILY.fullmatch(addr).groups()
    a, _, b = slug.partition("-vs-")
    to = ([f"/compare/{b}-vs-{a}/"] if fam == "compare" and b else []) + ([f"/coins/{slug}/"] if fam == "dna" else []) + [f"/{fam}/"]
    return next((x for x in to if _page(root, x)), None)


def gone(root=ROOT, read=_live, today=None):
    """-> {address that left: the day it was first missing}"""
    today = today or datetime.now(timezone.utc).date().isoformat()
    before, kept = read("sitemap.xml"), read(STATE)
    if before is None or kept is None:
        print("::warning::pages that left with the market: the published site could not be read; no forwards this time")
        return None
    try:
        was = {k: v for k, v in (json.loads(kept)["u"] if kept else {}).items() if FAMILY.fullmatch(k) and re.fullmatch(r"\d{4}-\d\d-\d\d", str(v))}
    except (ValueError, KeyError, TypeError, AttributeError):
        was = {}
    was = {**dict.fromkeys(FIRST[1], FIRST[0]), **was}
    fam = {}
    for loc in re.findall(r"<loc>" + re.escape(krd_paths.SITE) + r"(/[^<]*)</loc>", before):
        m = FAMILY.fullmatch(loc)
        if m:
            fam.setdefault(m.group(1), []).append(loc)
    for name, L in fam.items():
        lost = [x for x in L if not _page(root, x)]
        if len(lost) * 2 > len(L) and len(lost) > 5:      # half a family at once is a build that went wrong, not the market
            print(f"::warning::/{name}/: {len(lost)} of {len(L)} pages are missing today; none of them is forwarded")
            continue
        for x in lost:
            was.setdefault(x, today)
    out = {}
    for addr, day in sorted(was.items(), key=lambda kv: kv[1], reverse=True)[:MOST]:
        to = None if _page(root, addr) or (date.fromisoformat(today) - date.fromisoformat(day)).days > KEEP else closest(root, addr)
        if not to:
            continue
        with open(os.path.join(root, *to.strip("/").split("/"), "index.html"), encoding="utf-8", errors="replace") as f:
            title, lang, dir_ = krd_paths.head_of(f.read(20000))
        here = os.path.join(root, *addr.strip("/").split("/"))
        os.makedirs(here, exist_ok=True)
        with open(os.path.join(here, "index.html"), "w", encoding="utf-8") as f:
            f.write(krd_paths.stub(krd_paths.SITE + to, title, lang=lang, dir_=dir_))
        out[addr] = day
    os.makedirs(os.path.join(root, os.path.dirname(STATE)), exist_ok=True)
    with open(os.path.join(root, STATE), "w", encoding="utf-8") as f:
        json.dump({"u": dict(sorted(out.items()))}, f, separators=(",", ":"))
    print(f"pages that left with the market: {len(out)} lead to the closest page of today")
    return out


if __name__ == "__main__":
    R = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT
    main(R)
    gone(R)
