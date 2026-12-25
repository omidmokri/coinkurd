#!/usr/bin/env python3
"""Real forex candles for /market: open, high, low and close of the world's most traded currency pairs.
Author: Omid Dabbaghchi Mokri

The site's reference rates (data/fx, scripts/fx_rates.py) are one value a day, so a pair drawn from them has no candle
body and no wick. This store keeps real candles for the pairs /market lists under Forex (assets/pro/markets.js, FXR),
from Dukascopy Bank's free historical data feed (datafeed.dukascopy.com, bid prices), read once an hour by the
"Price store" workflow:

  data/fxo/index.json                  {"t": iso, "src": "Dukascopy", "s": {PAIR: {tf: [first_t, last_t, rows]}},
                                        "f": {PAIR: {"m": last whole month read, "d": last whole day read}}}
  data/fxo/<PAIR>/<tf>/<chunk>.json    [[t, o, h, l, c, v], ...]  oldest first, t in seconds (UTC), v: the volume
                                       Dukascopy traded on the bid side in the candle, in millions of the first currency
                                       chunk: "YYYY-MM" for 1h, "YYYY" for 1d, the week's Monday "YYYY-MM-DD"
                                       for 15m (gold and silver since 2025, the currencies since
                                       September 2026)

1h is read from Dukascopy's monthly hour candles since January 2019, the days of the running month from its daily
minute candles, and today from its hourly tick files, so the newest candle is at most about an hour old. 1d is built
here from the 1-hour candles with the forex day of TradingView and the brokers: it starts at 17:00 New York time and
carries the date of the day it ends on. Nothing is estimated: an hour with no trading simply has no candle.
Each run reads only what is new; the first runs fill the history a fixed number of requests at a time."""
import datetime
import json
import lzma
import math
import os
import shutil
import struct
import sys
import time
from zoneinfo import ZoneInfo

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "fxo")
REF = os.path.join(ROOT, "data", "fx")
PAIRS = ["EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "EURJPY", "EURGBP", "GBPJPY",
         "EURCHF", "AUDJPY", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "AUDNZD", "GBPAUD", "GBPCAD",
         "USDTRY", "USDMXN", "USDZAR", "USDSEK", "USDNOK", "USDPLN",
         # spot gold and silver in dollars (owner 2026-12-23: «دادهای طلا ... دقیق نیست و آپدیت نیست»): last, so the
         # currencies' hourly update never waits on their first fill
         "XAUUSD", "XAGUSD"]
# Dukascopy quotes the metals in thousandths of a dollar (the reference rates have no ounce to check them against)
POINT = {"XAUUSD": 1e3, "XAGUSD": 1e3}
# the pairs that also keep 15-minute candles, from START15 on (stored by the week: data/fxo/<PAIR>/15m/<Monday>.json)
# Every pair keeps them (owner 2026-12-24: his main indicators on 15 minutes, 1 hour, 4 hours and the day on every market):
# gold and silver since 2025, the currencies since September 2026, about 7,000 candles and 0.4 MB each
M15 = tuple(PAIRS)
START15 = {"XAUUSD": datetime.date(2025, 1, 1), "XAGUSD": datetime.date(2025, 1, 1)}
START15_FX = datetime.date(2026, 9, 1)
FEED = "https://datafeed.dukascopy.com/datafeed/"
START = (2019, 1)
BUDGET = int(os.environ.get("FXO_BUDGET", "1200"))      # requests per run; the first fill takes about 3,300
WALL = time.time() + 25 * 60                            # never longer than this inside the hourly job
NY = ZoneInfo("America/New_York")
UTC = datetime.timezone.utc
S = requests.Session()
S.headers.update({"User-Agent": "entekhab.net price store"})
used = 0


VERSION = 3                                             # 3: candles carry their volume


class Spent(Exception):
    pass


class Failed(Exception):
    """a file that answered with an error or broken data three times"""


def get(url):
    """the file's records (decompressed bytes), b"" for an empty file, None when it is not published.
    Any other answer, after three tries, raises Failed; the caller reads that stretch another way or later."""
    global used
    if used >= BUDGET or time.time() > WALL:
        raise Spent()
    used += 1
    why = ""
    for attempt in range(3):
        try:
            r = S.get(url, timeout=30)
            if r.status_code == 404:
                return None
            if r.status_code == 200:
                return lzma.decompress(r.content) if r.content else b""
            why = f"HTTP {r.status_code}"
        except Exception as e:  # noqa: BLE001
            why = type(e).__name__
        time.sleep(2 * 2 ** attempt)
    print(f"[fxo] {why}: {url}", file=sys.stderr)
    raise Failed(why)


def candles(raw, t0, step):
    out = []
    for i in range(0, len(raw) - len(raw) % 24, 24):
        t, o, c, l, h, v = struct.unpack(">5if", raw[i:i + 24])
        if o > 0 and c > 0 and l > 0 and h > 0 and v > 0:          # no volume: the market was shut (weekends, holidays)
            out.append((t0 + t - (t % step if step else 0), o, h, l, c, v))
    return out


def ticks_hour(raw, t0):
    """one hour of ticks → its bid candle"""
    o = h = l = c = None
    v = 0.0
    for i in range(0, len(raw) - len(raw) % 20, 20):
        _ms, _ask, bid, _av, bv = struct.unpack(">3i2f", raw[i:i + 20])
        if bid <= 0:
            continue
        if o is None:
            o = h = l = bid
        h, l, c = max(h, bid), min(l, bid), bid
        v += max(bv, 0.0)
    return [(t0, o, h, l, c, v)] if o is not None else []


def ticks_q(raw, t0):
    """one hour of ticks → its four 15-minute bid candles (a quarter with no tick has none)"""
    by = {}
    for i in range(0, len(raw) - len(raw) % 20, 20):
        ms, _ask, bid, _av, bv = struct.unpack(">3i2f", raw[i:i + 20])
        if bid <= 0 or ms < 0 or ms >= 3600000:
            continue
        k = t0 + ms // 900000 * 900
        b = by.get(k)
        if b is None:
            by[k] = [k, bid, bid, bid, bid, max(bv, 0.0)]
        else:
            b[2], b[3], b[4] = max(b[2], bid), min(b[3], bid), bid
            b[5] += max(bv, 0.0)
    return [tuple(by[k]) for k in sorted(by)]


def to_q(mins):
    by = {}
    for t, o, h, l, c, v in mins:
        k = t - t % 900
        b = by.get(k)
        if b is None:
            by[k] = [k, o, h, l, c, v]
        else:
            b[2], b[3], b[4] = max(b[2], h), min(b[3], l), c
            b[5] += v
    return [tuple(by[k]) for k in sorted(by)]


def to_hours(mins):
    by = {}
    for t, o, h, l, c, v in mins:
        k = t - t % 3600
        b = by.get(k)
        if b is None:
            by[k] = [k, o, h, l, c, v]
        else:
            b[2], b[3], b[4] = max(b[2], h), min(b[3], l), c
            b[5] += v
    return [tuple(by[k]) for k in sorted(by)]


REFS = {}


def ref_rate(pair, t):
    """the site's own daily reference rate for the pair on the day of t, to find where Dukascopy's integer prices put the
    point. The rate of that same day, never today's: the lira of 2019 read against today's rate put the point one place
    off, and the whole USDTRY store was ten times too high until 2026-12-25"""
    def rate(code):
        if code == "USD":
            return 1.0
        if code not in REFS:
            REFS[code] = load(os.path.join(REF, code + ".json"), {})
        v = REFS[code].get("v") or []
        try:
            i = (datetime.datetime.fromtimestamp(t, UTC).date() - datetime.date.fromisoformat(REFS[code]["from"])).days
        except Exception:  # noqa: BLE001
            return None
        near = [x for x in v[max(0, min(i, len(v) - 1) - 7):max(0, i) + 1] if x]
        return float(near[-1]) if near and i >= 0 else None
    b, q = rate(pair[:3]), rate(pair[3:])
    return q / b if b and q else None


def off(pair, price, t):
    """how many places the point of a stored price is off against that day's reference rate (0: right, or no reference)"""
    r = None if pair in POINT else ref_rate(pair, t)
    return round(math.log10(price / r)) if r and price > 0 else 0


def repair(pair, f):
    """a store whose point is off is put right in place, row by row; True when something changed"""
    def tail(tf):
        d = os.path.join(OUT, pair, tf)
        fs = sorted(n for n in os.listdir(d) if n.endswith(".json")) if os.path.isdir(d) else []
        return (load(os.path.join(d, fs[-1]), []) or [None])[-1] if fs else None
    if not any(r and off(pair, r[4], r[0]) for r in map(tail, ("15m", "1h", "1d"))):
        return False
    n = 0
    for tf in ("15m", "1h", "1d"):
        d = os.path.join(OUT, pair, tf)
        for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            p = os.path.join(d, fn)
            rows, hit = load(p, []), 0
            for r in rows:
                k = off(pair, r[4], r[0])
                if k:
                    r[1:5] = [num(x / 10 ** k) for x in r[1:5]]
                    hit += 1
            if hit:
                n += hit
                with open(p, "w", encoding="utf-8") as g:
                    json.dump(rows, g, separators=(",", ":"))
    f.pop("pt", None)                                   # read again from the next prices
    print(f"[fxo] {pair}: the point of {n} stored candles put right")
    return n > 0


def scale(pair, sample, t):
    """Dukascopy's prices are integers in points: 1e-3 for yen pairs, 1e-5 for the rest; checked against the
    reference rate of the same day, so a pair quoted with other decimals is still read right"""
    if pair in POINT:
        return POINT[pair]
    d = 1e3 if pair.endswith("JPY") else 1e5
    r = ref_rate(pair, t)
    if r and sample:
        k = round(math.log10(sample / d / r))
        if k:
            d *= 10 ** k
    return d


def chunk(tf, t):
    d = datetime.datetime.fromtimestamp(t, UTC)
    if tf == "15m":
        return (d.date() - datetime.timedelta(days=d.weekday())).isoformat()
    return f"{d.year:04d}-{d.month:02d}" if tf == "1h" else f"{d.year:04d}"


def path(pair, tf, ck):
    return os.path.join(OUT, pair, tf, ck + ".json")


def load(p, dflt):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return dflt


def num(x):
    return float(f"{x:.6g}")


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


def rows_all(pair, tf):
    d = os.path.join(OUT, pair, tf)
    out = []
    if os.path.isdir(d):
        for fn in sorted(os.listdir(d)):
            if fn.endswith(".json"):
                out += load(os.path.join(d, fn), [])
    return out


def span(pair, tf):
    a = rows_all(pair, tf)
    return [a[0][0], a[-1][0], len(a)] if a else None


def fx_day(t):
    """the forex day an hour belongs to: from 17:00 New York to 17:00 New York, dated by the day it ends on"""
    d = (datetime.datetime.fromtimestamp(t, UTC).astimezone(NY) + datetime.timedelta(hours=7)).date()
    return int(datetime.datetime(d.year, d.month, d.day, tzinfo=UTC).timestamp())


def build_daily(pair):
    by = {}
    for r in rows_all(pair, "1h"):
        t, o, h, l, c = r[:5]
        v = r[5] if len(r) > 5 else 0
        k = fx_day(t)
        b = by.get(k)
        if b is None:
            by[k] = [k, o, h, l, c, v]
        else:
            b[2], b[3], b[4] = max(b[2], h), min(b[3], l), c
            b[5] += v
    save(pair, "1d", [b[:5] + [num(b[5])] for b in (by[k] for k in sorted(by))])


def store(pair, rows, d, tf="1h"):
    save(pair, tf, [[t, num(o / d), num(h / d), num(l / d), num(c / d), num(v)] for t, o, h, l, c, v in rows])


def fill15(pair, f):
    """the 15-minute candles of whole past days, from Dukascopy's daily minute candles: the newest days first (so a chart
    has its recent weeks at once), then back to START15. f["qr"] is the run of days already read, [first, last];
    f["q"] (older stores) the days read forward from START15. The hours after the last whole day come from the tick files"""
    d = f.get("pt")
    if pair not in M15 or not d or not f.get("d"):
        return False
    last = datetime.date.fromisoformat(f["d"])
    one = datetime.timedelta(days=1)
    qr = f.get("qr") or [last.isoformat(), (last - one).isoformat()]
    floor = datetime.date.fromisoformat(f["q"]) + one if f.get("q") else START15.get(pair, START15_FX)
    changed = False

    def read(day):
        nonlocal changed
        if day.weekday() == 5:                           # Saturday: the market is shut
            return True
        try:
            raw = get(f"{FEED}{pair}/{day.year:04d}/{day.month - 1:02d}/{day.day:02d}/BID_candles_min_1.bi5")
        except Failed:
            return False                                 # asked again on the next run
        if raw:
            t0 = int(datetime.datetime(day.year, day.month, day.day, tzinfo=UTC).timestamp())
            rows = to_q(candles(raw, t0, 0))
            if rows:
                store(pair, rows, d, "15m")
                changed = True
        return True

    try:
        day = datetime.date.fromisoformat(qr[1]) + one   # 1. the days that ended since the last run
        while day <= last:
            if not read(day):
                return changed
            qr[1] = day.isoformat()
            day += one
        day = datetime.date.fromisoformat(qr[0]) - one   # 2. back towards START15
        while day >= floor:
            if not read(day):
                return changed
            qr[0] = day.isoformat()
            day -= one
    finally:
        f["qr"] = qr
    return changed

def read_day(pair, day, f):
    """one whole past day as 1-hour candles from its minute candles; a day that fails is kept in f["miss"]
    and asked again on the next runs, five times at most"""
    miss = f.setdefault("miss", {})
    iso = day.isoformat()
    try:
        raw = get(f"{FEED}{pair}/{day.year:04d}/{day.month - 1:02d}/{day.day:02d}/BID_candles_min_1.bi5")
    except Failed:
        miss[iso] = miss.get(iso, 0) + 1
        if miss[iso] >= 5:
            print(f"[fxo] {pair} {iso}: given up after 5 runs", file=sys.stderr)
            del miss[iso]
        return []
    miss.pop(iso, None)
    t0 = int(datetime.datetime(day.year, day.month, day.day, tzinfo=UTC).timestamp())
    return to_hours(candles(raw or b"", t0, 0))


def month_iter(y, m):
    while True:
        yield y, m
        m += 1
        if m > 12:
            y, m = y + 1, 1


def run_pair(pair, F):
    now = datetime.datetime.now(UTC)
    f = F.setdefault(pair, {})
    d = f.get("pt")
    changed = False
    for iso in sorted(f.get("miss") or {}):
        rows = read_day(pair, datetime.date.fromisoformat(iso), f)
        if rows and d is None:
            d = f["pt"] = scale(pair, rows[-1][4], rows[-1][0])
        if rows:
            store(pair, rows, d)
            changed = True
    # 1. whole months, from January 2019 to the month before this one
    ym = f.get("m")
    y, m = (int(ym[:4]), int(ym[5:])) if ym else START
    it = month_iter(y, m)
    if ym:
        next(it)
    for y, m in it:
        if (y, m) >= (now.year, now.month):
            break
        try:
            raw = get(f"{FEED}{pair}/{y:04d}/{m - 1:02d}/BID_candles_hour_1.bi5")
        except Failed:
            raw = False
        if raw is None:
            if (now - datetime.datetime(y, m, 1, tzinfo=UTC)).days < 45:
                break                                    # the month just ended is not published yet: the days below cover it
            raw = b""
        if raw is False:                                 # the month file is broken: read its days one by one
            day = datetime.date(y, m, 1)
            rows = []
            while day.month == m:
                rows += read_day(pair, day, f)
                day += datetime.timedelta(days=1)
        else:
            t0 = int(datetime.datetime(y, m, 1, tzinfo=UTC).timestamp())
            rows = candles(raw, t0, 0)
        if rows and d is None:
            d = f["pt"] = scale(pair, rows[-1][4], rows[-1][0])
        if rows:
            store(pair, rows, d)
            changed = True
        f["m"] = f"{y:04d}-{m:02d}"
    # 2. whole days after the last whole month, up to yesterday, from minute candles
    ym = f.get("m")
    if ym:
        y, m = int(ym[:4]), int(ym[5:])
        first = (datetime.date(y + (m == 12), m % 12 + 1, 1))
    else:
        first = datetime.date(*START, 1)
    dd = f.get("d")
    day = max(first, datetime.date.fromisoformat(dd) + datetime.timedelta(days=1)) if dd else first
    today = now.date()
    while day < today:
        if (today - day).days < 4:
            try:
                raw = get(f"{FEED}{pair}/{day.year:04d}/{day.month - 1:02d}/{day.day:02d}/BID_candles_min_1.bi5")
            except Failed:
                break                                    # a recent day: the ticks below cover it
            if raw is None:
                break                                    # not published yet: the ticks below cover the last days
            t0 = int(datetime.datetime(day.year, day.month, day.day, tzinfo=UTC).timestamp())
            rows = to_hours(candles(raw, t0, 0))
        else:
            rows = read_day(pair, day, f)
        if rows and d is None:
            d = f["pt"] = scale(pair, rows[-1][4], rows[-1][0])
        if rows:
            store(pair, rows, d)
            changed = True
        f["d"] = day.isoformat()
        day += datetime.timedelta(days=1)
    # 3. the hours after the last whole day, up to the last hour that has ended, from tick files
    sp = span(pair, "1h")
    have = set()
    t_from = int(datetime.datetime(day.year, day.month, day.day, tzinfo=UTC).timestamp())
    if day < today - datetime.timedelta(days=4):
        return changed                                   # whole days are still being read in: ticks only for the last days
    if sp and sp[1] >= t_from:
        have = {r[0] for r in rows_all(pair, "1h") if r[0] >= t_from}
        if pair in M15:                                  # an hour counts as read when its quarters are stored too
            q15 = {r[0] - r[0] % 3600 for r in rows_all(pair, "15m") if r[0] >= t_from}
            have &= q15
    t_end = int(now.timestamp()) // 3600 * 3600
    t = max(t_from, int(f.get("tk") or 0) - 7200)         # an hour asked before and still empty had no trading
    while t < t_end:
        if t not in have and datetime.datetime.fromtimestamp(t, UTC).weekday() != 5:   # Saturday: the market is shut
            h = datetime.datetime.fromtimestamp(t, UTC)
            try:
                raw = get(f"{FEED}{pair}/{h.year:04d}/{h.month - 1:02d}/{h.day:02d}/{h.hour:02d}h_ticks.bi5")
            except Failed:
                f["tk"] = t + 7200                               # ask this hour again on the next run
                return changed
            if raw:
                rows = ticks_hour(raw, t)
                if rows and d is None:
                    d = f["pt"] = scale(pair, rows[-1][4], rows[-1][0])
                if rows:
                    store(pair, rows, d)
                    changed = True
                if rows and pair in M15:
                    store(pair, ticks_q(raw, t), d, "15m")
        t += 3600
    f["tk"] = t_end
    return changed


def main():
    os.makedirs(OUT, exist_ok=True)
    ix = load(os.path.join(OUT, "index.json"), {})
    if ix.get("v") != VERSION:                          # an earlier way of reading: start the store again
        for pair in PAIRS:
            shutil.rmtree(os.path.join(OUT, pair), ignore_errors=True)
        ix = {}
    F = ix.get("f") or {}
    Sx = ix.get("s") or {}
    done = 0
    try:
        for pair in PAIRS:
            fixed = repair(pair, F.setdefault(pair, {}))
            if run_pair(pair, F) or fixed:
                build_daily(pair)
            for tf in ("15m", "1h", "1d"):
                sp = span(pair, tf)
                if sp:
                    Sx.setdefault(pair, {})[tf] = sp
            done += 1
        # the quarters of past days last, gold and silver first, so their first fill never holds back anyone's newest hours
        for pair in sorted(PAIRS, key=lambda p: p not in START15):
            fill15(pair, F.setdefault(pair, {}))
            sp = span(pair, "15m")
            if sp:
                Sx.setdefault(pair, {})["15m"] = sp
    except Spent:
        # the pair that was cut short keeps what it stored; its daily candles follow on the next run
        print(f"[fxo] request budget reached after {done} pairs; the next run carries on", file=sys.stderr)
        for pair in PAIRS:
            for tf in ("15m", "1h", "1d"):
                sp = span(pair, tf)
                if sp:
                    Sx.setdefault(pair, {})[tf] = sp
    ix = {"v": VERSION, "t": datetime.datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), "src": "Dukascopy", "s": Sx, "f": F}
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(ix, f, separators=(",", ":"))
    print(f"[fxo] {used} requests; {len(Sx)} pairs stored")


if __name__ == "__main__":
    main()
