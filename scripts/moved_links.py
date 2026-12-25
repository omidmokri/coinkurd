#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Outside addresses that moved or died, and where the reader is sent instead.

Posts of the channel and the published articles keep the address they were written with (data/ is never edited by hand).
Every address of the site was asked one by one on 2026-12-25 (4,374 addresses on 283 sites); the ones that answered «not
found» or no longer exist are listed here, and the page builders pass every outside link through good():

    good(url) -> the address to link to; "" when nothing can stand in for it (the words stay, without a link)

Rules: a source is replaced only by the same document at its publisher or by its DOI, never by a look-alike; a TradingView
script that is no longer published leads to the indicator's own page here; an address of this site is written the way the
site writes it (no redirect on the way); plain http becomes https (every http address on the site was tried and answers on
https). Test: python3 tests/test_moved_links.py
"""
import re

KELLY = "https://doi.org/10.1002/j.1538-7305.1956.tb03809.x"
MOVED = {
    # a course folder that is gone: the paper at its publisher
    "https://homepage.sns.it/marmi/esameIUE/kelly.pdf": KELLY,
    "https://psych.fullerton.edu/mbirnbaum/psych466/articles/Tversky_Kahneman_JRU_92.pdf": "https://doi.org/10.1007/BF00122574",
    # his own scripts that TradingView no longer lists: the indicator's page on this site
    "https://www.tradingview.com/script/8JfeqcZ2-Kurdistani-Quantum-Trend-Matrix/": "/indicators/kurdistani-quantum-trend-matrix/",
    "https://www.tradingview.com/script/HDL37stI-Kurdistani-Scalp-Strategy/": "/indicators/kurdistani-scalp-strategy-v11/",
    "https://www.tradingview.com/script/KhSDoNLr-Kurdistani-Trend-Line-Strategy/": "/indicators/kurdistani-trend-line-strategy/",
    "https://www.tradingview.com/script/VQPLOk8G-Kurdistani-BTC-Quant/": "/indicators/kurdistani-btc-quant/",
    "https://www.tradingview.com/script/e1bzC8B0-Kurdistani-CIYA/": "/indicators/kurdistani-ciya/",
    "https://www.tradingview.com/script/yCGyXELE-Kurdistani-Market-Cycle/": "/indicators/kurdistani-market-cycle/",
}
GONE = {
    # the author's university page is closed and the journal (Financial Practice and Education, 1992) has no online copy
    "https://site.warrington.ufl.edu/miles-livingston/files/2019/07/Relative-Impact-of-Duration-and-Convexity-on-Bond-Price-Changes.pdf",
    "https://app.step.finance/",   # the service closed; its name no longer resolves
    "https://sound.xyz/",          # answers with an endless redirect
    # words that Telegram turned into links by itself: the first is the bridge the post warns about after it was hacked
    "https://doge.gay/",
}
OWN = re.compile(r"^https?://(?:www\.)?entekhab\.net(/[^?#]*)?([?#].*)?$", re.I)
_key = lambda u: re.sub(r"^https?://", "https://", u.strip(), flags=re.I)


def _norm(u):
    m = re.match(r"^(https://)([^/?#]+)(.*)$", _key(u))
    return (m.group(1) + m.group(2).lower() + (m.group(3) or "/")) if m else u


_MOVED = {_norm(k): v for k, v in MOVED.items()}
_GONE = {_norm(k) for k in GONE}


def good(u):
    """the address to use for an outside link found in a post or a source list"""
    u = str(u or "").strip()
    m = OWN.match(u)
    if m:   # our own page: relative, with the closing slash of a folder address
        p, rest = m.group(1) or "/", m.group(2) or ""
        if not p.endswith("/") and "." not in p.rsplit("/", 1)[-1]:
            p += "/"
        return p + rest
    k = _norm(u)
    if k in _GONE or k.rstrip("/") + "/" in _GONE:
        return ""
    for x in (k, k.rstrip("/") + "/", k.rstrip("/")):
        if x in _MOVED:
            return _MOVED[x]
    return _key(u) if u.lower().startswith("http://") else u
