#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
/charts/halving-cycles/ — Bitcoin's halving cycles stacked one under the other (assets/obs/epochs.js draws them).

No new source and no network: it reads only files the site already collects —
    data/obs/chain_btc.json    (scripts/obs_chain.py, Coin Metrics community data, CC BY-NC 4.0): the daily price since
                               2010-07-18 and the MVRV, so realized price = price / MVRV
    data/ohlc/BTC/1d/*.json    (scripts/ohlc_store.py, Binance spot daily candles since 2017-08-17): the day's high and
                               low, so the tops and bottoms are the real extremes of the day, not the day's close
    data/btcinfo.json          (scripts/btcinfo.py, mempool.space): the chain tip, to date the next halving
and writes data/obs/cycles_btc.json, small enough for a slow connection (one rounded number a day).

Every cut (peaks, lows, phases, percentages) is made in the visitor's browser from this file, so the page stays right
the day a new top or bottom prints. The file is rewritten only when its numbers changed.
Self-test: python3 tests/test_obs_cycles.py
"""
import glob
import json
import os
from datetime import date, datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OBS = os.path.join(ROOT, "data", "obs")
OUT = os.path.join(OBS, "cycles_btc.json")
SOURCE = "Coin Metrics community data (coinmetrics.io), CC BY-NC 4.0 · Binance daily candles · mempool.space"


def sig(x, n=5):
    """a price to n significant figures: the chart cannot show more, and the file stays small"""
    if x is None or not (x > 0):
        return None
    v = float(f"{x:.{n}g}")
    return int(v) if v.is_integer() else v


def _unpack(col, n_days):
    """obs_chain's compact column {o: first day's offset, v: values} → one value per day from t0"""
    out = [None] * n_days
    o = col.get("o", 0)
    for i, v in enumerate(col.get("v", [])):
        if 0 <= o + i < n_days:
            out[o + i] = v
    return out


def build(chain, candles, btcinfo):
    t0 = date.fromisoformat(chain["t0"])
    n = int(chain["n"])
    price = _unpack(chain["cols"]["price"], n)
    mvrv = _unpack(chain["cols"]["mvrv"], n)
    first = next(i for i, v in enumerate(price) if v)
    d0 = t0 + timedelta(days=first)

    # the day's high and low from Binance's daily candles (open time 00:00 UTC = that day)
    hl = {}
    for row in candles:
        try:
            day = datetime.fromtimestamp(int(row[0]), timezone.utc).date()
            o, h, l, c = float(row[1]), float(row[2]), float(row[3]), float(row[4])
        except (TypeError, ValueError, IndexError):
            continue
        if h > 0 and l > 0 and c > 0 and l <= h:
            hl[day] = (h, l, c)

    last_cm = max(i for i, v in enumerate(price) if v)
    last_day = t0 + timedelta(days=last_cm)
    if hl:
        last_day = max(last_day, max(hl))
    days = (last_day - d0).days + 1

    close, real, hi, lo = [], [], [], []
    hl0 = min(hl) if hl else None
    for k in range(days):
        day = d0 + timedelta(days=k)
        i = (day - t0).days
        p = price[i] if 0 <= i < n else None
        m = mvrv[i] if 0 <= i < n else None
        if not p and day in hl:
            p = hl[day][2]                      # past Coin Metrics' last day: the candle's close
        if not p:
            p = close[-1] if close else None    # a gap (none in practice): carry the last price
        close.append(sig(p))
        real.append(sig(p / m) if (p and m and m > 0) else None)
        if hl0 and day >= hl0:
            h, l, _ = hl.get(day, (p, p, p))
            hi.append(sig(max(h, p)))
            lo.append(sig(min(l, p)))
    # trailing days without a realized price stay out of the column
    while real and real[-1] is None:
        real.pop()

    tip = None
    blocks = (btcinfo or {}).get("blocks") or []
    if blocks:
        b = max(blocks, key=lambda x: x.get("height", 0))
        if b.get("height") and b.get("timestamp"):
            tip = {"h": int(b["height"]), "t": int(b["timestamp"])}

    return {
        "source": SOURCE,
        "d0": d0.isoformat(),
        "c": close,
        "r": real,
        "hl0": hl0.isoformat() if hl0 else None,
        "h": hi,
        "l": lo,
        "tip": tip,
    }


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def main():
    chain = load(os.path.join(OBS, "chain_btc.json"))
    if not chain or "cols" not in chain:
        print("cycles: no data/obs/chain_btc.json, nothing written")
        return 0
    candles = []
    for p in sorted(glob.glob(os.path.join(ROOT, "data", "ohlc", "BTC", "1d", "*.json"))):
        candles += load(p, []) or []
    out = build(chain, candles, load(os.path.join(ROOT, "data", "btcinfo.json"), {}))
    if len(out["c"]) < 5000:
        print("cycles: the price history looks short, the last good file stays")
        return 0
    old = load(OUT, {}) or {}
    same = {k: v for k, v in old.items() if k != "updated_at"} == out
    if same:
        print("cycles: nothing changed")
        return 0
    out["updated_at"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"cycles: {len(out['c'])} days from {out['d0']}, highs/lows from {out['hl0']}, {os.path.getsize(OUT)} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
