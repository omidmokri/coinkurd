#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Is a figure still today's figure? Every report and channel post asks here before it prints the market data.
Author: Omid Dabbaghchi Mokri.

data/market.json is written about every 40 minutes. On 2026-12-25 it stood still for 16 hours and the reports printed
"the whole market +3.3% in 24 hours" while every big coin was down. So:
  * older than two hours, its figures are read live (prices and candles from Binance, Fear & Greed from its publisher),
    and what cannot be read live is left out: an old number is never printed as today's
  * the whole market's 24-hour change must fit the coins it is made of. Against most of the big coins, or far from their
    weighted move, it is left out (None), fresh or not
"""
import copy
import logging
import statistics
from datetime import datetime, timedelta, timezone

log = logging.getLogger("fresh")
HOURS = 2.0                                                # older than this, the market file is not "now"
MAJORS = ("BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "TRX")
APART = 0.7                                                # points the total may differ from its coins' weighted move, and
SLACK = 0.15                                               # so much more for every point of that move. It was 2.0 until 26 Dec 2026,
                                                           # when -2.0% was printed while the coins said -0.2%


def when(d, key="updated_at"):
    try:
        t = datetime.fromisoformat(str(d[key]).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=timezone.utc)
    except (KeyError, TypeError, ValueError):
        return None


def ok(d, hours=HOURS, now=None, key="updated_at"):
    """was this file written within so many hours?"""
    t = when(d, key)
    return bool(t) and (now or datetime.now(timezone.utc)) - t <= timedelta(hours=hours)


def weighted(g, chg):
    """the whole market's 24-hour change from its coins: BTC and ETH by their shares, the rest by the median coin,
    stablecoins still. None without BTC, ETH or their shares."""
    b, e, s = g.get("btc_d"), g.get("eth_d"), g.get("stable_d") or 0
    if not b or not e or chg.get("BTC") is None or chg.get("ETH") is None:
        return None
    rest = [v for k, v in chg.items() if k not in ("BTC", "ETH") and v is not None]
    med = statistics.median(rest) if rest else chg["BTC"]
    return (b * chg["BTC"] + e * chg["ETH"] + max(0.0, 100 - b - e - s) * med) / 100


def fits(v, g, chg):
    """may this 24-hour change of the whole market be printed beside these coins?"""
    big = [chg[s] for s in MAJORS if chg.get(s) is not None]
    if v is None or len(big) < 5:
        return False
    if abs(v) >= .05 and sum(1 for x in big if x * v < 0) * 2 > len(big):
        return False
    w = weighted(g, chg)
    return w is not None and abs(w - v) <= APART + SLACK * abs(w)


def change(g, chg, old):
    """the 24-hour change that may be printed, or None"""
    v = weighted(g, chg) if old else g.get("mcap_chg24")
    if fits(v, g, chg):
        return round(v, 2)
    log.warning("the whole market's 24-hour change (%s) does not fit the big coins; left out", v)
    return None


def fear_live():
    import requests
    r = requests.get("https://api.alternative.me/fng/", params={"limit": 30}, timeout=15)
    r.raise_for_status()
    f = r.json()["data"]
    return {"value": int(f[0]["value"]), "class": f[0]["value_classification"],
            "history": [[int(x["timestamp"]), int(x["value"])] for x in f][::-1]}


def fear(f, now=None, live=None):
    """Fear & Greed when its newest value is of the last 26 hours (it comes out once a day at 00:00 UTC); otherwise
    read live, otherwise {}"""
    now = now or datetime.now(timezone.utc)

    def today(x):
        h = (x or {}).get("history") or []
        return bool(h) and -3600 < now.timestamp() - h[-1][0] < 26 * 3600 and h[-1][1] == x.get("value")
    if today(f):
        return f
    try:
        f = (live or fear_live)()
        if today(f):
            return f
    except Exception as ex:  # noqa: BLE001
        log.warning("Fear & Greed could not be read live: %s", ex)
    return {}


def _coin(sym):
    import market as M
    k = M.klines(sym, limit=150)
    if not k or datetime.now(timezone.utc).timestamp() * 1000 - k[-1]["t"] > 3 * 3600 * 1000:
        raise ValueError("old candles")
    return M.analyse(sym, k)[0]


def market(mk, prices, now=None, coin=_coin, live=None):
    """data/market.json as it may be shown now. `prices()` gives {SYMBOL: (price, 24-hour change)} from Binance and is
    only asked when the file is old. A fresh file comes back as it is, apart from a total that does not fit."""
    if not isinstance(mk, dict) or not mk.get("coins"):
        return mk
    now, out = now or datetime.now(timezone.utc), dict(mk)
    g = dict(mk.get("global") or {})
    out["fng"] = fear(mk.get("fng"), now, live)
    if ok(mk, now=now):
        g["mcap_chg24"] = change(g, {c.get("coin"): c.get("chg24") for c in mk["coins"]}, False)
        return dict(out, **{"global": g})
    log.warning("market.json is of %s: its figures are read live or left out", mk.get("updated_at"))
    px, coins, was = prices() or {}, [], {}
    for c in mk["coins"]:
        s = c.get("coin")
        if s not in px or not px[s][0]:
            continue
        was[s] = c.get("price")
        new = {"coin": s, "price": px[s][0], "chg24": px[s][1]}
        if s in MAJORS:                                     # their RSI, averages and 48-hour line, from today's candles
            try:
                new = dict(copy.copy(coin(s)), price=px[s][0], chg24=px[s][1])
            except Exception as ex:  # noqa: BLE001
                log.warning("%s: %s", s, ex)
        coins.append(new)
    chg = {c["coin"]: c["chg24"] for c in coins}
    moved = weighted(g, {s: (px[s][0] / p - 1) * 100 for s, p in was.items() if p})
    if moved is None or not g.get("mcap"):
        g = {}
    else:
        k = 1 + moved / 100
        g = {"mcap": g["mcap"] * k, "btc_d": round(g["btc_d"] * px["BTC"][0] / was["BTC"] / k, 2),
             "eth_d": round(g["eth_d"] * px["ETH"][0] / was["ETH"] / k, 2), "stable_d": round((g.get("stable_d") or 0) / k, 2)}
        g["mcap_chg24"] = change(g, chg, True)
    out.update({"global": g, "coins": coins, "opportunities": [], "refreshed": True})
    return out
