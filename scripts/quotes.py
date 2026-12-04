#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The latest price of the markets in the site's rotating price chip (the header of every page, which is also what the
Android and Windows apps show, and the Windows app's tray): gold, silver, the main currency pairs, the US indices,
large US stocks and the main coins. Writes data/quotes.json; assets/nx.js and the Windows app read it.

Sources (free, no key, each already used by the site from GitHub's runners, see scripts/markets.py):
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
from datetime import datetime, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "quotes.json")
IDX = os.path.join(ROOT, "data", "markets", "index.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; entekhab.net quotes; +https://entekhab.net)"}
MAX_AGE = 4 * 86400

# id: (Yahoo symbol, group, decimals) — the order is the chip's order of appearance between the coins
YAHOO = {
    "GOLD": ("GC=F", "metal", 1), "SILVER": ("SI=F", "metal", 2),
    "EURUSD": ("EURUSD=X", "fx", 4), "GBPUSD": ("GBPUSD=X", "fx", 4), "USDJPY": ("JPY=X", "fx", 2),
    "NDX": ("^NDX", "index", 0), "SPX": ("^GSPC", "index", 0),
    "AAPL": ("AAPL", "stock", 2), "MSFT": ("MSFT", "stock", 2), "NVDA": ("NVDA", "stock", 2), "AMZN": ("AMZN", "stock", 2),
    "GOOGL": ("GOOGL", "stock", 2), "META": ("META", "stock", 2), "TSLA": ("TSLA", "stock", 2),
}
COINS = {"BTC": "BTCUSDT", "ETH": "ETHUSDT", "SOL": "SOLUSDT"}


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
           "note": "p latest price in USD (coins in USDT, u), pc previous close, t unix time of p; src yahoo | binance | close "
                   "(the site's last daily close, data/markets)", "q": q}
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
