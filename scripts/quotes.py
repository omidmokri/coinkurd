#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The latest price of the markets in the site's rotating price chip (the header of every page, which is also what the
Android and Windows apps show, and the Windows app's tray): gold, silver, the main currency pairs, the US indices,
large US stocks and the main coins. Writes data/quotes.json; assets/nx.js and the Windows app read it.

Sources (free, no key, each already used by the site from GitHub's runners, see scripts/markets.py):
  - Gold and silver: the spot ounce (XAU/USD, XAG/USD), as on /market and TradingView's OANDA:XAUUSD, not COMEX
    futures (which run about $10 above it): Swissquote's public quote (bid), the previous forex day's close from the
    site's own Dukascopy store (data/fxo, scripts/fx_ohlc.py). When Swissquote fails, the store's last hour.
  - Yahoo Finance chart API (meta.regularMarketPrice): futures, FX, indices, stocks. Unofficial, so when it fails
    the site's own last daily close (data/markets/index.json, scripts/markets.py) is used and marked "close".
  - Binance public market data: the coins (the browser replaces them with the live socket price anyway).
Every value is checked (finite, positive, previous close too); a failed one keeps the last good value with its time,
and a value older than 4 days is dropped rather than shown as today's. Never fails the workflow.
"""
import json
import math
import os
import time
from datetime import datetime, timedelta, timezone

import requests
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "quotes.json")
IDX = os.path.join(ROOT, "data", "markets", "index.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; entekhab.net quotes; +https://entekhab.net)"}
MAX_AGE = 4 * 86400

# id: (Yahoo symbol, group, decimals) — the order is the chip's order of appearance between the coins
YAHOO = {
    "EURUSD": ("EURUSD=X", "fx", 4), "GBPUSD": ("GBPUSD=X", "fx", 4), "USDJPY": ("JPY=X", "fx", 2),
    "NDX": ("^NDX", "index", 0), "SPX": ("^GSPC", "index", 0),
    "AAPL": ("AAPL", "stock", 2), "MSFT": ("MSFT", "stock", 2), "NVDA": ("NVDA", "stock", 2), "AMZN": ("AMZN", "stock", 2),
    "GOOGL": ("GOOGL", "stock", 2), "META": ("META", "stock", 2), "TSLA": ("TSLA", "stock", 2),
}
COINS = {"BTC": "BTCUSDT", "ETH": "ETHUSDT", "SOL": "SOLUSDT"}
# id: (metal, decimals) — spot gold and silver in US dollars per ounce (Omid Dabbaghchi Mokri, 2026-12-23)
SPOT = {"GOLD": ("XAU", 1), "SILVER": ("XAG", 2)}
FXO = os.path.join(ROOT, "data", "fxo")
NY = ZoneInfo("America/New_York")


def ok(v):
    return isinstance(v, (int, float)) and math.isfinite(v) and v > 0


def yahoo(sym):
    r = requests.get("https://query1.finance.yahoo.com/v8/finance/chart/" + requests.utils.quote(sym, safe=""),
                     params={"range": "1d", "interval": "1d"}, headers=UA, timeout=15)
    r.raise_for_status()
    res = ((r.json().get("chart") or {}).get("result") or [None])[0] or {}
    m = res.get("meta") or {}
    p, pc, t = m.get("regularMarketPrice"), m.get("chartPreviousClose") or m.get("previousClose"), m.get("regularMarketTime")
    if not ok(p) or not isinstance(t, int):
        raise ValueError("no price")
    return {"p": float(p), "pc": float(pc) if ok(pc) else None, "t": t, "src": "yahoo"}


def binance(sym):
    for base in ("https://data-api.binance.vision", "https://api.binance.com"):
        try:
            r = requests.get(base + "/api/v3/ticker/24hr", params={"symbol": sym, "type": "MINI"}, headers=UA, timeout=12)
            r.raise_for_status()
            j = r.json()
            p, o, t = float(j["lastPrice"]), float(j["openPrice"]), int(j["closeTime"]) // 1000
            if ok(p):
                return {"p": p, "pc": o if ok(o) else None, "t": t, "src": "binance", "u": "USDT"}
        except (requests.RequestException, KeyError, ValueError, TypeError):
            continue
    raise ValueError("binance failed")


def fx_day(t):
    """the forex day a moment belongs to: 17:00 to 17:00 New York, dated by the day it ends on (as scripts/fx_ohlc.py)"""
    d = (datetime.fromtimestamp(t, timezone.utc).astimezone(NY) + timedelta(hours=7)).date()
    return int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp())


def store_rows(pair, tf, n=2):
    """the newest rows of the site's own spot store (data/fxo/<pair>/<tf>/<chunk>.json), oldest first"""
    d = os.path.join(FXO, pair, tf)
    out = []
    try:
        names = sorted(f for f in os.listdir(d) if f.endswith(".json"))
    except OSError:
        return out
    for fn in reversed(names[-n:]):
        try:
            with open(os.path.join(d, fn), encoding="utf-8") as f:
                rows = [r for r in json.load(f) if isinstance(r, list) and len(r) >= 5 and ok(r[4])]
        except (OSError, ValueError):
            continue
        out = rows + out
    return out


def spot(metal, now):
    """spot price of an ounce: Swissquote's bid now, the previous forex day's close from the store"""
    pair = metal + "USD"
    days = [r for r in store_rows(pair, "1d") if r[0] < fx_day(now)]
    pc = float(days[-1][4]) if days and fx_day(now) - days[-1][0] <= 4 * 86400 else None
    try:
        r = requests.get("https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/%s/USD" % metal,
                         headers=UA, timeout=12)
        r.raise_for_status()
        best = None                                             # as the server's live candles read it (markets.mjs spotRead)
        for pl in r.json():
            L = [x for x in (pl.get("spreadProfilePrices") or []) if isinstance(x, dict)] if isinstance(pl, dict) else []
            sp = next((x for x in L if x.get("spreadProfile") == "prime"), L[0] if L else None)
            ts = pl.get("ts") if isinstance(pl, dict) else None
            if sp and ok(sp.get("bid")) and isinstance(ts, (int, float)) and ts > 0:
                best = (float(sp["bid"]), ts)
                break
        if best and now - best[1] / 1000 <= MAX_AGE:
            return {"p": best[0], "pc": pc, "t": int(best[1] / 1000), "src": "swissquote"}
        raise ValueError("no quote")
    except (requests.RequestException, ValueError, TypeError, AttributeError) as e:
        hours = store_rows(pair, "1h")
        if hours:
            return {"p": float(hours[-1][4]), "pc": pc, "t": int(hours[-1][0]) + 3599, "src": "close"}
        raise ValueError("spot failed: %s" % str(e)[:60])


def daily():
    try:
        with open(IDX, encoding="utf-8") as f:
            return {x["id"]: x for x in json.load(f).get("items", []) if isinstance(x, dict) and x.get("id")}
    except (OSError, ValueError):
        return {}


def main():
    now = int(time.time())
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f).get("q") or {}
    except (OSError, ValueError):
        old = {}
    D, q, errs = daily(), {}, []
    for k, (metal, dg) in SPOT.items():
        try:
            v = spot(metal, now)
        except Exception as e:                                  # noqa: BLE001
            errs.append("%s: %s" % (k, str(e)[:80]))
            v = old.get(k) if (old.get(k) or {}).get("src") in ("swissquote", "close") else None
        if v and now - int(v.get("t") or 0) <= MAX_AGE:
            v.update({"g": "metal", "d": dg})
            q[k] = v
    for k, (ys, grp, dg) in YAHOO.items():
        v = None
        try:
            v = yahoo(ys)
        except Exception as e:                                  # noqa: BLE001 — any failure falls back the same way
            errs.append("%s: %s" % (k, str(e)[:80]))
            d = D.get(k) or {}
            last = d.get("last") or []
            if d.get("status") in ("ok", "stale") and len(last) == 2 and ok(last[1]):
                v = {"p": float(last[1]), "pc": float(d["prev"]) if ok(d.get("prev")) else None, "t": int(last[0]) + 86399,
                     "src": "close"}
            elif k in old:
                v = old[k]
        if v and now - int(v.get("t") or 0) <= MAX_AGE:
            v.update({"g": grp, "d": dg})
            q[k] = v
        time.sleep(0.4)
    for k, s in COINS.items():
        try:
            v = binance(s)
        except Exception as e:                                  # noqa: BLE001
            errs.append("%s: %s" % (k, str(e)[:80]))
            v = old.get(k)
        if v and now - int(v.get("t") or 0) <= MAX_AGE:
            v.update({"g": "crypto", "d": 0 if v["p"] >= 1000 else 2})
            q[k] = v
    for v in q.values():
        for f in ("p", "pc"):
            if v.get(f) is not None:
                v[f] = round(v[f], 6)
    out = {"t": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "note": "p latest price in USD (coins in USDT, u), pc previous close, t unix time of p; src yahoo | binance | swissquote "
                   "(spot gold and silver) | close (the site's last daily close, data/markets, or spot hour, data/fxo)", "q": q}
    if errs:
        out["errors"] = errs[:20]
    if len(q) < 3 and old:
        print("quotes: too few prices this run, file kept:", errs[:5])
        return
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("quotes: %d prices, %d errors" % (len(q), len(errs)))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:                                      # noqa: BLE001 — never fail the workflow
        print("quotes failed:", e)
