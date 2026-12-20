#!/usr/bin/env python3
"""Real forex candles for /market: open, high, low and close of the world's most traded currency pairs.
Author: Omid Dabbaghchi Mokri

The site's reference rates (data/fx, scripts/fx_rates.py) are one value a day, so a pair drawn from them has no candle
body and no wick. This store keeps real candles for the pairs /market lists under Forex (assets/pro/markets.js, FXP),
from Yahoo Finance's public chart data, read once an hour by the "Price store" workflow:

  data/fxo/index.json                  {"t": iso, "src": "Yahoo Finance", "s": {PAIR: {tf: [first_t, last_t, rows]}}}
  data/fxo/<PAIR>/<tf>/<chunk>.json    [[t, o, h, l, c], ...]  oldest first, t in seconds (UTC)
                                       chunk: "YYYY-MM" for 1h, "YYYY" for 1d

1h covers the last two years (all Yahoo keeps at that size), 1d goes back as far as Yahoo has the pair. A daily candle
is dated by its day (00:00 UTC). The newest row of each timeframe is the candle still forming when the run read it, as
on any chart. Each run asks only for the last days and merges them in, so only the newest chunk of a pair changes."""
import datetime
import json
import os
import sys
import time

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "fxo")
PAIRS = ["EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "EURJPY", "EURGBP", "GBPJPY",
         "EURCHF", "AUDJPY", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "AUDNZD", "GBPAUD", "GBPCAD", "USDCNY",
         "USDTRY", "USDINR", "USDBRL", "USDMXN", "USDZAR", "USDSEK", "USDNOK", "USDPLN", "USDKRW", "USDRUB"]
TFS = {"1h": ("60m", "730d", "5d", 3600), "1d": ("1d", "max", "1mo", 86400)}
HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"]
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept": "application/json"}


def chunk(tf, t):
    d = datetime.datetime.fromtimestamp(t, datetime.timezone.utc)
    return f"{d.year:04d}-{d.month:02d}" if tf == "1h" else f"{d.year:04d}"


def path(pair, tf, ck):
    return os.path.join(OUT, pair, tf, ck + ".json")


def load(p, dflt):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return dflt


def num(x):
    """Yahoo sends single-precision values (1.0823999643325806): six significant digits are the quoted price"""
    return float(f"{x:.6g}")


def fetch(pair, interval, rng):
    last = None
    for attempt in range(3):
        for host in HOSTS:
            try:
                r = requests.get(f"{host}/v8/finance/chart/{pair}=X",
                                 params={"interval": interval, "range": rng, "includePrePost": "false"}, headers=UA, timeout=30)
                if r.status_code == 200:
                    res = (r.json().get("chart") or {}).get("result") or []
                    if res:
                        return res[0]
                last = f"http {r.status_code}"
            except Exception as e:  # noqa: BLE001
                last = str(e)[:120]
        time.sleep(3 + attempt * 4)
    print(f"[fxo] {pair} {interval} {rng}: {last}", file=sys.stderr)
    return None


def rows_of(res, sec):
    ts = res.get("timestamp") or []
    q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
    O, H, L, C = q.get("open") or [], q.get("high") or [], q.get("low") or [], q.get("close") or []
    out = {}
    for i, t in enumerate(ts):
        try:
            o, h, l, c = O[i], H[i], L[i], C[i]
        except IndexError:
            continue
        if None in (o, h, l, c) or not (o > 0 and h > 0 and l > 0 and c > 0):
            continue
        # a day is dated by its UTC midnight (Yahoo dates it at midnight London time); an hour by its start
        t = int(round(t / 86400.0)) * 86400 if sec == 86400 else int(t) - int(t) % 3600
        o, h, l, c = num(o), num(h), num(l), num(c)
        out[t] = [t, o, max(h, o, c), min(l, o, c), c]
    return [out[k] for k in sorted(out)]


def save(pair, tf, rows):
    by = {}
    for r in rows:
        by.setdefault(chunk(tf, r[0]), []).append(r)
    for ck, add in by.items():
        p = path(pair, tf, ck)
        m = {r[0]: r for r in load(p, [])}
        old = [m[k] for k in sorted(m)]
        for r in add:
            m[r[0]] = r
        new = [m[k] for k in sorted(m)]
        if new == old:
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(new, f, separators=(",", ":"))


def span(pair, tf):
    d = os.path.join(OUT, pair, tf)
    if not os.path.isdir(d):
        return None
    first, last, n = None, None, 0
    for fn in sorted(os.listdir(d)):
        if not fn.endswith(".json"):
            continue
        a = load(os.path.join(d, fn), [])
        if not a:
            continue
        first = a[0][0] if first is None else min(first, a[0][0])
        last = a[-1][0] if last is None else max(last, a[-1][0])
        n += len(a)
    return [first, last, n] if n else None


def main():
    os.makedirs(OUT, exist_ok=True)
    ix = load(os.path.join(OUT, "index.json"), {})
    S = ix.get("s") or {}
    ok = 0
    for pair in PAIRS:
        for tf, (iv, full, recent, sec) in TFS.items():
            have = (S.get(pair) or {}).get(tf)
            res = fetch(pair, iv, recent if have else full)
            if res:
                rows = rows_of(res, sec)
                if rows:
                    save(pair, tf, rows)
                    ok += 1
            sp = span(pair, tf)
            if sp:
                S.setdefault(pair, {})[tf] = sp
            time.sleep(0.4)
    ix = {"t": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "src": "Yahoo Finance", "s": S}
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(ix, f, separators=(",", ":"))
    print(f"[fxo] {ok} of {len(PAIRS) * len(TFS)} series updated; {len(S)} pairs stored")


if __name__ == "__main__":
    main()
