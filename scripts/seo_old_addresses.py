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
Run: python3 scripts/seo_old_addresses.py [root]          Test: python3 tests/test_seo_small.py
"""
import os
import sys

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


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
