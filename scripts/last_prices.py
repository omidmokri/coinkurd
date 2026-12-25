#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""
The last known price of every market the site itself keeps, in one small file, so that a list on /market/ never shows a
row without a price (owner 2026-12-25: «نباید اینگونه باشه، همیشه داده بیاد»).

  data/last.json   {"t": iso, "p": {SYMBOL: [time, close, previous close, high, low]}}
                   time: when that price was made (unix seconds, UTC), never when this file was written, so the page can
                   say how old it is. SYMBOL is the page's own (FX_XAUUSD, FX_USDCNY, BTC_PERP, BTC, IR_USD, IR_GFAYAR).

Nothing is downloaded here: the numbers are read from the files the site already has.
  forex, gold, silver   data/fxo (Dukascopy's bid candles): the newest quarter or hour, the forex day before it
  yuan, rupee, real, won, rouble   data/fx (ECB and exchange-api reference rates): the last day the rate really changed
  coins and perpetuals  data/ohlc: the newest hour, the UTC day before it
  indices, stocks       data/markets/index.json: the last closed day (the crypto indices: the last hour)
  toman markets         data/iran_daily.json, and data/funds for the gold funds

A price is never taken from another instrument, and a market with no file has no row. Made at every site build, not
committed. An old file is left in place when nothing could be read.
Run: python3 scripts/last_prices.py          Test: python3 tests/test_last_prices.py
"""
import datetime as dt
import json
import os
import sys
import zoneinfo

ROOT = os.environ.get("EK_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
UTC, NY = dt.timezone.utc, zoneinfo.ZoneInfo("America/New_York")
REF = ("USDCNY", "USDINR", "USDBRL", "USDKRW", "USDRUB")          # as in assets/pro/markets.js (FXP without FXR)
IRAN = {"USD": "USD", "USDT": "USDT", "GOLD18": "GERAM18", "COIN": "SEKEE"}


def load(*p):
    try:
        with open(os.path.join(D, *p), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def ok(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and 0 < x < 1e15


def rows(base, tf, files=2):
    """the newest candles of one market and timeframe of a store, oldest first; a broken or empty file is passed over"""
    d = os.path.join(D, *base, tf)
    try:
        names = sorted((n for n in os.listdir(d) if n.endswith(".json")), reverse=True)
    except OSError:
        return []
    out, got = [], 0
    for n in names:
        a = load(*base, tf, n)
        a = [r for r in a if isinstance(r, list) and len(r) >= 5 and all(ok(x) for x in r[:5])] if isinstance(a, list) else []
        if not a:
            continue
        out, got = a + out, got + 1
        if got >= files:
            break
    return sorted(out, key=lambda r: r[0])


def fx_day(t):
    """the forex day a moment belongs to, 17:00 to 17:00 New York (as scripts/fx_ohlc.py)"""
    d = (dt.datetime.fromtimestamp(t, UTC).astimezone(NY) + dt.timedelta(hours=7)).date()
    return int(dt.datetime(d.year, d.month, d.day, tzinfo=UTC).timestamp())


def utc_day(t):
    return t - t % 86400


def newest(base, tfs, day):
    """[time, close, previous close, high, low] from the timeframe whose last candle ends latest"""
    best = None
    for tf, sec in tfs:
        r = rows(base, tf)
        if r and (best is None or r[-1][0] + sec > best[0]):
            best = (r[-1][0] + sec, r, sec)
    if not best:
        return None
    end, r, sec = best
    d = day(r[-1][0])
    today = [x for x in r if day(x[0]) == d]
    before = [x for x in rows(base, "1d") if x[0] < d]
    earlier = [x for x in r if day(x[0]) < d]
    prev = before[-1][4] if before else (earlier[-1][4] if earlier else today[0][1])
    return [int(end), r[-1][4], prev, max(x[2] for x in today), min(x[3] for x in today)]


def reference(quote, latest, usdt, now):
    """dollars in a currency from the daily reference rates: the last day the rate really changed (weekends and holidays
    only repeat it) and the one before"""
    a = (latest or {}).get("r", {}).get(quote)
    if not a or not usdt:
        return None
    d0 = dt.date.fromisoformat(latest["from"])
    u0, uv = dt.date.fromisoformat(usdt["from"]), usdt["v"]
    days = []
    for i, v in enumerate(a[1:]):
        d = d0 + dt.timedelta(days=i)
        j = (d - u0).days
        u = uv[j] if 0 <= j < len(uv) else None
        if ok(v) and ok(u):
            x = v / u
            if not days or abs(x / days[-1][1] - 1) > 2e-5:       # both numbers are written with six digits
                days.append((d, x))
    if not days:
        return None
    d, c = days[-1]
    end = int(dt.datetime(d.year, d.month, d.day, tzinfo=UTC).timestamp()) + 86400
    p = days[-2][1] if len(days) > 1 else c
    c, p = float("%.7g" % c), float("%.7g" % p)
    return [min(end, now), c, p, max(c, p), min(c, p)]


def stamp(iso, now):
    """when a file was made, as unix seconds; now when it does not say"""
    try:
        t = dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        return min(now, int((t if t.tzinfo else t.replace(tzinfo=UTC)).timestamp()))
    except ValueError:
        return now


def closes(by, now):
    """a daily series {day: close} or [[t, c], ...]: its last close and the one before"""
    if isinstance(by, dict):
        by = [[int(dt.datetime.fromisoformat(k).replace(tzinfo=UTC).timestamp()), v] for k, v in by.items()]
    by = sorted([r[0], r[-1]] for r in by if ok(r[0]) and ok(r[-1]))
    if not by:
        return None
    c, p = by[-1][1], by[-2][1] if len(by) > 1 else by[-1][1]
    return [min(int(by[-1][0]) + 86400, now), c, p, max(c, p), min(c, p)]


def sane(pair, v):
    """a pair's price only when it is near the reference rate of the two currencies (a second, separate source): a
    price with its point in the wrong place never reaches the list. No reference (gold, silver): as it is"""
    def rate(code):
        w = [x for x in (load("fx", code + ".json") or {}).get("v") or [] if ok(x)] if code != "USD" else [1.0]
        return w[-1] if w else None
    a, b = rate(pair[:3]), rate(pair[3:])
    if v and a and b and not 0.6 < v[1] * a / b < 1.7:
        raise ValueError("%s is far from the reference rate %.6g" % (v[1], b / a))
    return v


def collect(now):
    out = {}

    def put(sym, f):
        try:
            v = f()
        except Exception as e:  # noqa: BLE001  one broken file never costs the others their price
            print("last: %s: %s" % (sym, str(e)[:80]), file=sys.stderr)
            return
        if v and all(ok(x) for x in v) and v[0] <= now + 3600:
            out[sym] = v

    for pair in sorted((load("fxo", "index.json") or {}).get("s") or {}):
        put("FX_" + pair, lambda: sane(pair, newest(("fxo", pair), (("15m", 900), ("1h", 3600)), fx_day)))
    latest, usdt = load("fx", "latest.json"), load("fx", "USDT.json")
    for pair in REF:
        put("FX_" + pair, lambda: reference(pair[3:], latest, usdt, stamp((latest or {}).get("at"), now)))
    for sym in sorted((load("ohlc", "index.json") or {}).get("s") or {}):
        put(sym, lambda: newest(("ohlc", sym), (("1h", 3600),), utc_day))
    gm = (load("markets", "index.json") or {}).get("items") or []
    for x in gm if isinstance(gm, list) else []:
        a = x.get("last") if isinstance(x, dict) else None
        if x.get("id") and isinstance(a, list) and len(a) >= 2 and ok(a[1]):
            c, q = a[1], x["prev"] if ok(x.get("prev")) else a[1]
            put("GM_" + x["id"], lambda: [min(now, int(a[0]) + (3600 if a[0] % 86400 else 86400)), c, q, max(c, q), min(c, q)])
    iran = load("iran_daily.json") or {}
    series, made = iran.get("series") or {}, stamp(iran.get("updated_at"), now)
    for k, sym in IRAN.items():
        put("IR_" + sym, lambda: closes(series.get(k) or {}, made))
    try:
        funds = sorted(n[:-5] for n in os.listdir(os.path.join(D, "funds")) if n.endswith(".json"))
    except OSError:
        funds = []
    for k in funds:
        put("IR_" + k, lambda: fund(k, now))
    return out


def fund(k, now):
    """data/funds/<KEY>.json: daily candles [day number since 1970, open, high, low, close]"""
    a = (load("funds", k + ".json") or {}).get("bars") or []
    return closes([[r[0] * 86400, r[4]] for r in a if isinstance(r, list) and len(r) >= 5 and ok(r[0]) and r[0] < 1e5], now)


def main():
    now = int(dt.datetime.now(UTC).timestamp())
    p = collect(now)
    if not p:
        print("last: nothing could be read, the old file stays", file=sys.stderr)
        return 1
    tmp = os.path.join(D, "last.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"t": dt.datetime.fromtimestamp(now, UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), "p": p}, f, separators=(",", ":"))
    os.replace(tmp, os.path.join(D, "last.json"))
    print("last: %d markets, %d bytes" % (len(p), os.path.getsize(os.path.join(D, "last.json"))))
    return 0


if __name__ == "__main__":
    sys.exit(main())
