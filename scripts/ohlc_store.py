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
        "TRX", "LTC", "NEAR", "SUI", "APT", "ARB", "OP", "PEPE", "SHIB", "UNI",
        "1000SATS"]                                         # Binance lists satoshis in thousands: 1000SATSUSDT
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


# ---------------------------------------------------------------------------------------------------------------------
# Perpetual futures (Binance USDⓈ-M), stored as <BASE>_PERP for /market (assets/pro/perp.js).
# Binance's futures API has no public mirror and does not answer from GitHub's runners in the US, so the past comes
# from Binance's own public archive, data.binance.vision: one zip of 1-hour candles per month, and one per day for the
# month still running (a day appears there the day after it ends). 4h, 1d and 1w are built here from those 1-hour
# candles, which is exact for open, high, low, close and volume (days and 4-hour bars start at 00:00 UTC, weeks on
# Monday, as on Binance). The chart asks the exchange only for the candles after the last stored one.
ARCH = "https://data.binance.vision/data/futures/um/"
LIST = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision"
PERPS = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "LINK",
         "XAU", "XAG", "XPT", "XPD", "COPPER", "CL", "BZ", "NATGAS", "SPY", "QQQ",
         "NVDA", "TSLA", "AAPL", "MSFT", "GOOGL", "AMZN", "META", "AMD", "NFLX", "COIN", "MSTR", "HOOD", "PLTR", "SKHYNIX", "SAMSUNG",
         # the next most traded coins (a name the archive does not have is simply skipped)
         "AVAX", "DOT", "TRX", "LTC", "NEAR", "SUI", "APT", "ARB", "OP", "UNI", "1000PEPE", "1000SHIB", "TON", "ATOM", "BCH", "ETC",
         "FIL", "AAVE", "INJ", "HYPE", "WIF", "ENA", "TIA", "SEI", "RENDER", "FET", "TAO", "ONDO", "WLD", "1000BONK", "TRUMP",
         "XLM", "HBAR", "ICP", "ZEC"]
WEEK0 = 345600                                           # 1970-01-05, a Monday


def _get(url, params=None):
    import requests
    r = requests.get(url, params=params, timeout=40, headers={"User-Agent": "entekhab.net price store (+https://entekhab.net)"})
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r


def _listing(prefix):
    """the archive's own list of files under a prefix (S3 listing, 1000 keys a page)"""
    import re
    keys, marker = [], None
    for _ in range(6):
        r = _get(LIST, {"delimiter": "/", "prefix": prefix, **({"marker": marker} if marker else {})})
        if r is None:
            break
        got = re.findall(r"<Key>([^<]+\.zip)</Key>", r.text)
        keys += got
        if "<IsTruncated>true</IsTruncated>" not in r.text or not got:
            break
        marker = re.findall(r"<Key>([^<]+)</Key>", r.text)[-1]
    return keys


def _rows(blob):
    """one archive zip -> closed 1-hour candles [t, o, h, l, c, v, taker-buy v]; anything odd is dropped"""
    import io
    import zipfile
    z = zipfile.ZipFile(io.BytesIO(blob))
    info = z.infolist()
    if len(info) != 1 or info[0].file_size > 8 * 1024 * 1024:           # one small csv, nothing else
        raise ValueError("unexpected archive")
    out = []
    for line in z.read(info[0]).decode("ascii", "replace").splitlines():
        c = line.split(",")
        if len(c) < 10 or not c[0].isdigit():
            continue                                                    # the header line
        try:
            t = int(c[0])
            t = t // 1000000 if t > 10 ** 14 else t // 1000              # microseconds in newer files
            o, h, l, cl, v, tb = float(c[1]), float(c[2]), float(c[3]), float(c[4]), float(c[5]), float(c[9])
        except ValueError:
            continue
        if t % 3600 or not (o > 0 and cl > 0 and h >= max(o, cl) and 0 < l <= min(o, cl) and v >= 0 and tb >= 0) or h != h or h == float("inf"):
            continue
        out.append([t, o, h, l, cl, v, tb])
    return out


def _bucket(tf, t):
    return t - (t - WEEK0) % 604800 if tf == "1w" else t - t % TFS[tf]


def _derive(key, S, since):
    """4h, 1d and 1w candles from the stored 1-hour ones, from the bucket holding `since` on; only finished buckets"""
    e1 = S[key]["1h"]
    for tf in ("4h", "1d", "1w"):
        sec, t0 = TFS[tf], _bucket(tf, since)
        d0 = datetime.datetime.fromtimestamp(t0, datetime.timezone.utc)
        hours, y, m = [], d0.year, d0.month
        end = datetime.datetime.fromtimestamp(e1[1], datetime.timezone.utc)
        while (y, m) <= (end.year, end.month):
            hours += [r for r in load(path(key, "1h", f"{y:04d}-{m:02d}")) if r[0] >= t0]
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)
        by = {}
        for r in hours:
            b = _bucket(tf, r[0])
            c = by.get(b)
            if c is None:
                by[b] = [b, r[1], r[2], r[3], r[4], r[5], r[6]]
            else:
                c[2], c[3], c[4], c[5], c[6] = max(c[2], r[2]), min(c[3], r[3]), r[4], c[5] + r[5], c[6] + r[6]
        rows = [by[b] for b in sorted(by) if b + sec <= e1[1] + 3600]      # the bucket's last hour is stored: it is closed
        if not rows:
            continue
        save(key, tf, rows)
        old = S[key].get(tf)
        first = old[0] if old else rows[0][0]
        n = sum(len(load(os.path.join(OUT, key, tf, f))) for f in os.listdir(os.path.join(OUT, key, tf)))
        S[key][tf] = [first, rows[-1][0], n]


def perps(idx, budget):
    S = idx.setdefault("s", {})
    P = idx.setdefault("p", {})                           # per symbol: the archive files already taken in
    used, added, now = 0, 0, int(time.time())
    for base in PERPS:
        if used >= budget:
            break
        key, sym = base + "_PERP", base + "USDT"
        st = P.setdefault(key, {"m": [], "d": []})
        try:
            months = sorted(_listing(f"data/futures/um/monthly/klines/{sym}/1h/"))
            d1 = datetime.datetime.now(datetime.timezone.utc).replace(day=1)
            d0 = (d1 - datetime.timedelta(days=1)).replace(day=1)
            days = sorted(sum((_listing(f"data/futures/um/daily/klines/{sym}/1h/{sym}-1h-{d.year:04d}-{d.month:02d}") for d in (d0, d1)), []))
            used += 3
        except Exception as x:  # noqa: BLE001
            print(f"ohlc perps: {sym}: list: {x}")
            used += 1
            continue
        have_m = set(st["m"])
        todo = [k for k in months if k.rsplit("/", 1)[1] not in have_m]
        # a day file is needed only when its month's file is not out yet
        mdone = {k.rsplit("-1h-", 1)[1][:7] for k in months}
        todo += [k for k in days if k.rsplit("-1h-", 1)[1][:7] not in mdone and k.rsplit("/", 1)[1] not in set(st["d"])]
        since = None
        for k in todo:
            if used >= budget:
                break
            name = k.rsplit("/", 1)[1]
            try:
                r = _get("https://data.binance.vision/" + k)
                used += 1
                rows = [x for x in (_rows(r.content) if r is not None else []) if x[0] + 3600 <= now]
            except Exception as x:  # noqa: BLE001
                print(f"ohlc perps: {name}: {x}")
                used += 1
                break
            if rows:
                save(key, "1h", rows)
                added += len(rows)
                since = rows[0][0] if since is None else min(since, rows[0][0])
                e = S.setdefault(key, {}).get("1h")
                d = os.path.join(OUT, key, "1h")
                S[key]["1h"] = [min(e[0], rows[0][0]) if e else rows[0][0], max(e[1], rows[-1][0]) if e else rows[-1][0],
                                sum(len(load(os.path.join(d, f))) for f in os.listdir(d))]
            (st["m"] if "/monthly/" in k else st["d"]).append(name)
        st["d"] = st["d"][-70:]
        if since is not None:
            _derive(key, S, since)
    print(f"ohlc perps: {added} new 1h candles from {used} requests" + (" (budget used, the next run carries on)" if used >= budget else ""))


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
    try:
        perps(idx, max(0, BUDGET - asked))
    except Exception as x:  # noqa: BLE001  the futures store never breaks the spot store
        print(f"ohlc perps: failed: {x}")
    idx["t"] = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
    idx["tf"] = list(TFS)
    with open(ip, "w", encoding="utf-8") as f:
        json.dump(idx, f, separators=(",", ":"))
    print(f"ohlc: {added} new candles from {asked} requests" + (" (budget used, the next run carries on)" if asked >= BUDGET else ""))


if __name__ == "__main__":
    main()
