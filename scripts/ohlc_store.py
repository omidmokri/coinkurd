#!/usr/bin/env python3
"""The site's own store of past candles, so a chart's history never depends on an exchange answering.

  data/ohlc/index.json                 {"t": iso, "tf": [...], "s": {SYM: {tf: [first_t, last_t, rows]}}}
  data/ohlc/<SYM>/<tf>/<chunk>.json    [[t, o, h, l, c, v, taker-buy v], ...]  closed candles only, oldest first, t in seconds (UTC)
                                       chunk: "YYYY-MM" for 1h, "YYYY" for 4h, 1d and 1w

Only closed candles are stored, exactly as Binance publishes them (the numbers are copied, never rounded or estimated).
The chart reads these files first and asks the exchange only for the candles after the last stored one, so a dead
exchange costs the visitor at most the last hour. Each run asks only for what is new; the first runs fill the whole
history back to each coin's listing, a fixed number of requests per run, and carry on from where they stopped.
A closed chunk never changes again, so the repository grows by new candles only."""
import datetime
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import market as M  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "ohlc")
TFS = {"1w": 604800, "1d": 86400, "4h": 14400, "1h": 3600}
SYMS = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT",
        "TRX", "LTC", "NEAR", "SUI", "APT", "ARB", "OP", "PEPE", "SHIB", "UNI"]
BUDGET = int(os.environ.get("OHLC_BUDGET", "400"))      # requests per run; a full first fill takes about 1,100


def chunk(tf, t):
    d = datetime.datetime.fromtimestamp(t, datetime.timezone.utc)
    return f"{d.year:04d}-{d.month:02d}" if tf == "1h" else f"{d.year:04d}"


def path(sym, tf, ck):
    return os.path.join(OUT, sym, tf, ck + ".json")


def load(p):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return []


def num(s):
    """Binance's own decimal string as the shortest float that prints back the same digits"""
    return float(s)


def save(sym, tf, rows):
    """merge closed rows into their chunks; a row already stored is replaced by the same candle (never by an older one)"""
    by = {}
    for r in rows:
        by.setdefault(chunk(tf, r[0]), []).append(r)
    for ck, add in by.items():
        p = path(sym, tf, ck)
        m = {r[0]: r for r in load(p)}
        for r in add:
            m[r[0]] = r
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            json.dump([m[k] for k in sorted(m)], f, separators=(",", ":"))


def main():
    os.makedirs(OUT, exist_ok=True)
    ip = os.path.join(OUT, "index.json")
    idx = load(ip) or {}
    idx = idx if isinstance(idx, dict) else {}
    S = idx.setdefault("s", {})
    asked, added, fails = 0, 0, 0
    now = int(time.time())
    for tf, sec in TFS.items():
        for sym in SYMS:
            e = S.setdefault(sym, {}).get(tf)
            start = (e[1] + sec) if e else 0                   # nothing stored yet: from the coin's first candle
            while asked < BUDGET and fails < 5:
                if start + sec > now:
                    break                                       # the next candle is still open
                try:
                    k = M.binance("/api/v3/klines", {"symbol": f"{sym}USDT", "interval": tf, "limit": 1000, "startTime": start * 1000})
                    asked += 1
                    fails = 0
                except Exception as x:  # noqa: BLE001
                    asked += 1
                    fails += 1
                    print(f"ohlc: {sym} {tf}: {x}")
                    break
                rows = [[int(r[0]) // 1000, num(r[1]), num(r[2]), num(r[3]), num(r[4]), num(r[5]), num(r[9])] for r in k
                        if int(r[6]) // 1000 < now]              # close time already passed: a closed candle
                rows = [r for r in rows if r[0] >= start and r[1] > 0 and r[2] >= max(r[1], r[4]) and r[3] <= min(r[1], r[4])]
                if not rows:
                    break
                save(sym, tf, rows)
                added += len(rows)
                first = e[0] if e else rows[0][0]
                n = (e[2] if e else 0) + len(rows)
                e = S[sym][tf] = [first, rows[-1][0], n]
                start = rows[-1][0] + sec
                if len(k) < 1000:
                    break
            if asked >= BUDGET or fails >= 5:
                break
        if asked >= BUDGET or fails >= 5:
            break
    idx["t"] = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
    idx["tf"] = list(TFS)
    with open(ip, "w", encoding="utf-8") as f:
        json.dump(idx, f, separators=(",", ":"))
    print(f"ohlc: {added} new candles from {asked} requests" + (" (budget used, the next run carries on)" if asked >= BUDGET else ""))


if __name__ == "__main__":
    main()
