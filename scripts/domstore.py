#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The site's own history of crypto dominance and total market value, for charts on /market (GM_BTCD, GM_TOTAL ...).

No free, keyless service gives the past of these series, so the site keeps its own: every run of the data workflow
already reads CoinGecko /global (scripts/market.py) and scripts/flows.py keeps the last 30 days of those hourly
readings in data/flows.json. This script turns the readings into hourly and daily candles and keeps them for good:

  data/markets/<ID>.json   {"bars": daily [[t, o, h, l, c, 0]...], "hbars": hourly, same shape, ...}
  data/markets/index.json  one item per series, marked "by": "domstore" (scripts/markets.py leaves those in place)

  BTCD, ETHD, STBD, OTHD   share of the total market value in percent: Bitcoin, Ether, stablecoins, everything else
  TOTAL, TOTAL2, TOTAL3    total market value in billions of dollars: all coins, without Bitcoin, without Bitcoin and Ether
  TOTAL2ES, TOTAL3ES       the same two without the stablecoins;  OTHERS: without the ten largest coins

Rules: a candle is built only from readings the site really took (open = the reading the hour or day began with, close =
the last, high and low = the largest and smallest). A stored candle older than the readings still at hand is never
touched; nothing is interpolated, so an hour without a reading has no candle. The history therefore starts on the day
the site began recording (early November 2026) and grows from there.
"""
import json
import os
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "markets")
KEEP_H = 3 * 366 * 24                                    # hourly candles kept: three years; daily candles: all


def N(fa, ckb, ar, en):
    return {"fa": fa, "ckb": ckb, "ar": ar, "en": en}


def _others(p):
    """what is left once the ten largest coins are taken out. CoinGecko /global names those ten and the site has been
    recording their shares since 2026-12-05, so this series starts there; a reading without the full ten is skipped."""
    d = p.get("d") or {}
    if len(d) < 8:
        return 0
    rest = 100 - p["btc"] - p["eth"] - sum(d.values())
    return p["mcap"] * rest / 100 / 1e9 if 0 < rest < 100 else 0


SERIES = {
    "BTCD": (N("دامیننس بیت‌کوین", "دۆمینانسی بیتکۆین", "هيمنة بيتكوين", "Bitcoin dominance"), "%", 2, lambda p: p["btc"]),
    "ETHD": (N("دامیننس اتریوم", "دۆمینانسی ئیسیریۆم", "هيمنة إيثريوم", "Ether dominance"), "%", 2, lambda p: p["eth"]),
    "STBD": (N("دامیننس استیبل‌کوین‌ها", "دۆمینانسی ستەیبڵکۆینەکان", "هيمنة العملات المستقرة", "Stablecoin dominance"), "%", 2, lambda p: p["stable"]),
    "OTHD": (N("دامیننس آلت‌کوین‌ها (بدون BTC، ETH و استیبل)", "دۆمینانسی ئاڵتکۆینەکان (بێ BTC، ETH و ستەیبڵ)",
               "هيمنة العملات البديلة (دون BTC وETH والمستقرة)", "Altcoin dominance (ex BTC, ETH, stablecoins)"), "%", 2,
             lambda p: 100 - p["btc"] - p["eth"] - p["stable"]),
    "TOTAL": (N("ارزش کل بازار کریپتو", "کۆی بەهای بازاڕی کریپتۆ", "القيمة السوقية الكلية للكريبتو", "Total crypto market cap"), "B$", 2,
              lambda p: p["mcap"] / 1e9),
    "TOTAL2": (N("ارزش بازار بدون بیت‌کوین", "بەهای بازاڕ بێ بیتکۆین", "القيمة السوقية دون بيتكوين", "Market cap without Bitcoin"), "B$", 2,
               lambda p: p["mcap"] * (100 - p["btc"]) / 100 / 1e9),
    "TOTAL3": (N("ارزش بازار بدون بیت‌کوین و اتریوم", "بەهای بازاڕ بێ بیتکۆین و ئیسیریۆم", "القيمة السوقية دون بيتكوين وإيثريوم",
                 "Market cap without Bitcoin and Ether"), "B$", 2, lambda p: p["mcap"] * (100 - p["btc"] - p["eth"]) / 100 / 1e9),
    "TOTAL2ES": (N("ارزش بازار بدون بیت‌کوین و استیبل‌کوین‌ها", "بەهای بازاڕ بێ بیتکۆین و ستەیبڵکۆینەکان",
                   "القيمة السوقية دون بيتكوين والعملات المستقرة", "Market cap without Bitcoin and stablecoins"), "B$", 2,
                 lambda p: p["mcap"] * (100 - p["btc"] - p["stable"]) / 100 / 1e9),
    "TOTAL3ES": (N("ارزش بازار بدون بیت‌کوین، اتریوم و استیبل‌کوین‌ها", "بەهای بازاڕ بێ بیتکۆین، ئیسیریۆم و ستەیبڵکۆینەکان",
                   "القيمة السوقية دون بيتكوين وإيثريوم والعملات المستقرة", "Market cap without Bitcoin, Ether and stablecoins"), "B$", 2,
                 lambda p: p["mcap"] * (100 - p["btc"] - p["eth"] - p["stable"]) / 100 / 1e9),
    "OTHERS": (N("ارزش بازار بدون ده کوین بزرگ", "بەهای بازاڕ بێ دە کۆینی گەورە",
                 "القيمة السوقية دون العملات العشر الكبرى", "Market cap without the ten largest coins"), "B$", 2,
               lambda p: _others(p)),
}
LABEL = "CoinGecko /global, recorded by entekhab.net"

# one coin's own share of the market. CoinGecko /global publishes it for its ten largest coins, and the site records it
# from 2026-12-05 on. The 30 days before that are worked out once, when a series is first made: the coin's hourly market
# value (CoinGecko market_chart) divided by the total market value the site recorded in that same hour.
COINS = {
    "USDTD": ("usdt", "tether", N("دامیننس تتر (USDT)", "دۆمینانسی تەتەر (USDT)", "هيمنة تيثر (USDT)", "Tether dominance (USDT)")),
    "USDCD": ("usdc", "usd-coin", N("دامیننس یو‌اس‌دی‌سی (USDC)", "دۆمینانسی USDC", "هيمنة USDC", "USDC dominance")),
    "BNBD": ("bnb", "binancecoin", N("دامیننس بی‌ان‌بی", "دۆمینانسی BNB", "هيمنة BNB", "BNB dominance")),
    "SOLD": ("sol", "solana", N("دامیننس سولانا", "دۆمینانسی سۆلانا", "هيمنة سولانا", "Solana dominance")),
    "XRPD": ("xrp", "ripple", N("دامیننس ریپل (XRP)", "دۆمینانسی XRP", "هيمنة XRP", "XRP dominance")),
    "DOGED": ("doge", "dogecoin", N("دامیننس دوج‌کوین", "دۆمینانسی دۆجکۆین", "هيمنة دوجكوين", "Dogecoin dominance")),
    "TRXD": ("trx", "tron", N("دامیننس ترون", "دۆمینانسی ترۆن", "هيمنة ترون", "TRON dominance")),
}
for _id, (_k, _cg, _n) in COINS.items():
    SERIES[_id] = (_n, "%", 3, (lambda k: lambda p: (p.get("d") or {}).get(k) or 0)(_k))
CLABEL = "CoinGecko: the coin's market value / the total recorded by entekhab.net"
CLABEL2 = "CoinGecko (the coin's market value) / the rebuilt total market value"

# ---------------------------------------------------------------------------------------------------------------- the
# daily history, back to December 2022. The site's own readings only go back to the day it started recording, so the
# daily candles are rebuilt from three free sources that need no key, each giving one real series:
#   bitcoin-data.com  Bitcoin's dominance, one value a day since 2022-12-06 (this is the measured series, not computed)
#   Coin Metrics Community API  each coin's market value (price x supply), one value a day
#   DefiLlama  the stablecoins' total market value, one value a day
# Everything else is arithmetic on those three, never a guess:
#   total market value = Bitcoin's market value / its dominance;  a coin's dominance = its market value / that total;
#   the altcoins' share = 100 - Bitcoin - Ether - stablecoins.
# Each run checks the rebuilt series against the site's own readings of the same days and prints how far apart they are.
DOM_URL = "https://bitcoin-data.com/v1/bitcoin-dominance"
CM_URL = "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
LL_URL = "https://stablecoins.llama.fi/stablecoincharts/all"
DLABEL = "bitcoin-data.com (dominance) · Coin Metrics Community (market value) · DefiLlama (stablecoins)"
DVER = 3                                                 # bump to rebuild every stored daily series from scratch
CM_ASSETS = {"BTCD": "btc", "ETHD": "eth", "USDTD": "usdt", "USDCD": "usdc", "XRPD": "xrp", "DOGED": "doge"}

# crypto indices that have a free, keyless history: one value a day, kept here for good
#   FNG     Fear & Greed (alternative.me, daily since 2018)
#   ALTS    CoinMarketCap altcoin season index;  CMC100, CMC20: CoinMarketCap's market indices (keyless public API)
#   DIFF, HRATE, MIREV   Bitcoin's mining difficulty, hash rate and total miner revenue (blockchain.com charts, daily)
#   RCAP    Bitcoin's realised market value (Coin Metrics Community CapRealUSD, daily)
#   DVOL    Deribit's Bitcoin 30-day implied volatility index (Deribit public API, daily)
#   LONGS, SHORTS   open BTC/USD margin positions on Bitfinex (Bitfinex public API, daily)
CMC = "https://pro-api.coinmarketcap.com/public-api"
BC_URL = "https://api.blockchain.info/charts/%s?timespan=all&format=json&sampled=false"
BC_LABEL = "blockchain.com charts"
DAILY = {
    "DIFF": (N("سختی شبکه بیت‌کوین", "قورسی تۆڕی بیتکۆین", "صعوبة شبكة بيتكوين", "Bitcoin mining difficulty"), "T", 3, BC_LABEL),
    "HRATE": (N("هش‌ریت بیت‌کوین", "هاشڕەیتی بیتکۆین", "معدل تجزئة بيتكوين", "Bitcoin hash rate"), "EH/s", 2, BC_LABEL),
    "MIREV": (N("درآمد ماینرهای بیت‌کوین", "داهاتی ماینەرەکانی بیتکۆین", "إيرادات معدّني بيتكوين", "Bitcoin miners revenue"), "M$/day", 2, BC_LABEL),
    "RCAP": (N("ارزش تحقق‌یافته بیت‌کوین", "بەهای پێکهاتووی بیتکۆین", "القيمة المحققة لبيتكوين", "Bitcoin realised market value"), "B$", 2,
             "Coin Metrics Community (price x supply / MVRV)"),
    "DVOL": (N("شاخص نوسان ضمنی بیت‌کوین (دریبیت)", "پێوەری ناڕەوانی بیتکۆین (دێریبیت)", "مؤشر التقلب الضمني لبيتكوين (ديريبت)",
               "Bitcoin implied volatility index (Deribit)"), "%", 2, "Deribit DVOL"),
    "LONGS": (N("پوزیشن‌های لانگ بیت‌کوین (بیتفینکس)", "پۆزیشنە لۆنگەکانی بیتکۆین (بیتفینێکس)", "مراكز الشراء لبيتكوين (بيتفينكس)",
                "Bitcoin long positions (Bitfinex)"), "BTC", 1, "Bitfinex margin positions"),
    "SHORTS": (N("پوزیشن‌های شورت بیت‌کوین (بیتفینکس)", "پۆزیشنە شۆرتەکانی بیتکۆین (بیتفینێکس)", "مراكز البيع لبيتكوين (بيتفينكس)",
                 "Bitcoin short positions (Bitfinex)"), "BTC", 1, "Bitfinex margin positions"),
    "FNG": (N("شاخص ترس و طمع", "پێوەری ترس و چاوچنۆکی", "مؤشر الخوف والطمع", "Fear & Greed index"), "pts", 0, "alternative.me Fear & Greed"),
    "ALTS": (N("شاخص فصل آلت‌کوین", "پێوەری وەرزی ئاڵتکۆین", "مؤشر موسم العملات البديلة", "Altcoin season index"), "pts", 0, "CoinMarketCap altcoin season index"),
    "CMC100": (N("شاخص CMC 100", "پێوەری CMC 100", "مؤشر CMC 100", "CoinMarketCap 100 index"), "pts", 2, "CoinMarketCap 100 index"),
    "CMC20": (N("شاخص CMC 20", "پێوەری CMC 20", "مؤشر CMC 20", "CoinMarketCap 20 index"), "pts", 2, "CoinMarketCap 20 index"),
}


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def good(p):
    """a reading that can be used: a time, a market value and shares that make sense together"""
    try:
        t, m, b, e, s = int(p["t"]), float(p["mcap"]), float(p["btc"]), float(p["eth"]), float(p.get("stable") or 0)
    except (KeyError, TypeError, ValueError):
        return None
    if not (t > 1500000000 and m > 1e10 and 5 < b < 100 and 0 < e < 100 and 0 <= s < 100 and b + e + s <= 100):
        return None
    d = {str(k): float(v) for k, v in (p.get("d") or {}).items() if isinstance(v, (int, float)) and 0 < v < 100} if isinstance(p.get("d"), dict) else {}
    return {"t": t, "mcap": m, "btc": b, "eth": e, "stable": s, "d": d}


def candles(points, fn, sec, dec):
    """readings -> candles of `sec` seconds, from the readings alone. A candle opens at the last reading taken before
    it, when that reading is no older than one candle (the value the hour or day began with); otherwise at its own
    first reading. High and low cover the open and every reading inside the candle."""
    out, k, prev = {}, 10 ** dec, None
    for p in points:
        v = fn(p)
        if not (v == v and v > 0):
            continue
        v = round(v * k) / k
        t = p["t"] - p["t"] % sec
        c = out.get(t)
        if c is None:
            o = prev[1] if prev and t - prev[0] <= sec else v
            out[t] = [t, o, max(o, v), min(o, v), v, 0]
        else:
            c[2], c[3], c[4] = max(c[2], v), min(c[3], v), v
        prev = (p["t"], v)
    return [out[t] for t in sorted(out)]


def _json(url, params=None):
    import requests
    r = requests.get(url, params=params, timeout=30, headers={"User-Agent": "entekhab.net market data (+https://entekhab.net)", "Accept": "application/json"})
    r.raise_for_status()
    return r.json()


def _ts(x):
    """a unix time from seconds, milliseconds or an ISO string"""
    try:
        v = float(x)
        return int(v / 1000 if v > 1e11 else v)
    except (TypeError, ValueError):
        return int(datetime.fromisoformat(str(x).replace("Z", "+00:00")).timestamp())


def cg_fill(key, total):
    """a coin Coin Metrics does not carry: its market value from CoinGecko (a year, free and keyless) over the
    rebuilt total. One call per coin, and a failure only means this coin keeps what it already had."""
    import time
    cg = COINS[key][1]
    caps = _json("https://api.coingecko.com/api/v3/coins/%s/market_chart" % cg, {"vs_currency": "usd", "days": 365, "interval": "daily"})["market_caps"]
    time.sleep(4)                                            # CoinGecko's free limit
    out = {}
    for t, v in caps:
        day = _day(t)
        tot = total.get(day)
        if day and tot and v:
            pct = float(v) / (tot * 1e9) * 100
            if 0 < pct < 60:
                out[day] = pct
    return out


BC_CHART = {"DIFF": ("difficulty", 1e12), "HRATE": ("hash-rate", 1e6), "MIREV": ("miners-revenue", 1e6)}


def _at(col, i):
    """one day of a data/obs column: its values start at the column's own offset"""
    v = (col or {}).get("v") or []
    j = i - int((col or {}).get("o") or 0)
    x = v[j] if 0 <= j < len(v) else None
    return float(x) if isinstance(x, (int, float)) and x == x and x > 0 else None


def second(key):
    """{day: value} of the same figure from another source the site already keeps, for the days the first one does not
    have (blockchain.com's charts stood still on 2026-12-08). Difficulty: mempool.space's retargets, data/btcinfo.json;
    hash rate: Coin Metrics, data/obs/chain_btc.json. Miner revenue has none: the other source counts it 8% lower"""
    out = {}
    if key == "DIFF":
        steps = sorted((int(r[0]), float(r[2]) / 1e12) for r in (load(os.path.join(ROOT, "data", "btcinfo.json"), {}) or {}).get("diff") or [] if r[0] and r[2])
        day = steps[0][0] - steps[0][0] % 86400 + 86400 if steps else 0
        made = (load(os.path.join(ROOT, "data", "btcinfo.json"), {}) or {}).get("t") or ""
        end = datetime.fromisoformat(made.replace("Z", "+00:00")).timestamp() if made else 0
        while steps and day + 86400 <= end:
            out[day] = [d for t, d in steps if t <= day + 86400][-1]
            day += 86400
    elif key == "HRATE":
        c = load(os.path.join(ROOT, "data", "obs", "chain_btc.json"), {}) or {}
        col = (c.get("cols") or {}).get("hash")
        if c.get("t0") and col:
            base = int(datetime.strptime(c["t0"], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
            for i in range(max(0, int(c.get("n") or 0) - 200), int(c.get("n") or 0)):
                v = _at(col, i)
                if v:
                    out[base + i * 86400] = v / 1e6
    return out


def fill_gap(key, got):
    """the days after the last one of `got`, from second(); only when both agree within 3% on the days they share"""
    if key not in ("DIFF", "HRATE") or not got:
        return got
    a, b = {t - t % 86400: v for t, v in got}, second(key)
    both = sorted(t for t in b if t in a)[-10:]
    if len(both) < 5 or sum(abs(b[t] / a[t] - 1) < 0.03 for t in both) < len(both) - 2:
        return got
    return got + [(t, b[t]) for t in sorted(b) if t > max(a)]


def daily_values(key):
    """[(day, value)] oldest first, from the index's own free source"""
    if key in BC_CHART:
        chart, div = BC_CHART[key]
        # blockchain.com gives difficulty plain, the hash rate in TH/s (shown here in EH/s) and revenue in dollars
        got = [(_ts(r["x"]), float(r["y"]) / div) for r in _json(BC_URL % chart)["values"]]
        got = fill_gap(key, got)
    elif key == "RCAP":
        # the realised value is not in Coin Metrics' free tier, but the site already keeps the daily price, supply and
        # MVRV of the same source in data/obs/chain_btc.json, and realised = price x supply / MVRV
        c = load(os.path.join(ROOT, "data", "obs", "chain_btc.json"), {}) or {}
        cols, t0 = c.get("cols") or {}, c.get("t0")
        if not (t0 and cols.get("price") and cols.get("mvrv") and cols.get("sply")):
            raise ValueError("chain_btc.json has no price, supply and MVRV")
        base = int(datetime.strptime(t0, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
        pr, mv, sp = cols["price"], cols["mvrv"], cols["sply"]
        got = []
        for i in range(int(c.get("n") or 0)):
            v_p, v_m, v_s = _at(pr, i), _at(mv, i), _at(sp, i)
            if v_p and v_m and v_s:
                got.append((base + i * 86400, v_p * v_s / v_m / 1e9))
    elif key == "DVOL":
        import time as _t
        end = int(_t.time())
        got = [(int(r[0]) // 1000, float(r[4])) for r in
               _json("https://www.deribit.com/api/v2/public/get_volatility_index_data",
                     {"currency": "BTC", "start_timestamp": (end - 86400 * 2000) * 1000, "end_timestamp": end * 1000,
                      "resolution": "43200"}).get("result", {}).get("data") or []]
    elif key in ("LONGS", "SHORTS"):
        side = "long" if key == "LONGS" else "short"
        rows = _json("https://api-pub.bitfinex.com/v2/stats1/pos.size:1m:tBTCUSD:%s/hist" % side, {"limit": 10000})
        got = [(int(r[0]) // 1000, float(r[1])) for r in rows if isinstance(r, list) and len(r) >= 2]
    elif key == "FNG":
        rows = _json("https://api.alternative.me/fng/", {"limit": 0, "format": "json"})["data"]
        got = [(_ts(r["timestamp"]), float(r["value"])) for r in rows]
    elif key == "ALTS":
        rows = _json(CMC + "/v1/altcoin-season-index/historical", {"timeframe": "90d"})["data"]["points"]
        got = [(_ts(r["timestamp"]), float(r["altcoin_index"])) for r in rows]
    else:
        path, rows = "/v3/index/%s-historical" % key.lower(), None
        for n in (500, 100, 10):                             # the page size the keyless tier allows is not documented
            try:
                rows = _json(CMC + path, {"interval": "daily", "count": n})["data"]
                break
            except Exception:  # noqa: BLE001
                rows = None
        if rows is None:
            raise ValueError("no answer")
        got = [(_ts(r["update_time"]), float(r["value"])) for r in rows]
    day = {}
    for t, v in sorted(got):
        if t > 1400000000 and v == v and 0 <= v < 1e9:
            day[t - t % 86400] = v                           # the last value of each day
    return sorted(day.items())


def run_daily(items, now):
    """the daily indices: new days are added to the stored ones; a source that fails leaves its file as it is"""
    for key, (name, unit, dec, label) in DAILY.items():
        path = os.path.join(OUT, key + ".json")
        old = load(path, {}) or {}
        try:
            if old.get("checked_at") and now.timestamp() - datetime.fromisoformat(old["checked_at"]).timestamp() < 6 * 3600 and old.get("status") == "ok":
                vals, status = None, "ok"                    # asked at most every six hours
            else:
                vals, status = daily_values(key), "ok"
        except Exception as e:  # noqa: BLE001
            print("domstore: %s: %s" % (key, str(e)[:120]))
            vals, status = None, "stale" if old.get("bars") else "unavailable"
        bars = old.get("bars") or []
        if vals:
            pts = [{"t": t, "v": v} for t, v in vals if t < now.timestamp() - now.timestamp() % 86400 or key == "FNG"]
            bars = merge(bars, candles(pts, lambda p: p["v"] or 1e-9, 86400, dec))
            o = {"id": key, "name": name, "unit": unit, "group": "cidx", "tf": "1d", "by": "domstore", "checked_at": now.isoformat(timespec="seconds"),
                 "status": "ok", "src": {"id": key.lower(), "sym": key, "label": label}, "last_ok": now.isoformat(timespec="seconds"),
                 "close_only": True, "bars": bars}
            with open(path, "w", encoding="utf-8") as f:
                json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
        if bars:
            items.append({"id": key, "name": name, "unit": unit, "group": "cidx", "by": "domstore", "status": status, "src": label, "n": len(bars),
                          "from": bars[0][0], "last": [bars[-1][0], bars[-1][4]], "prev": bars[-2][4] if len(bars) > 1 else None,
                          "close_only": True, "sources": 1, "working": 1 if status == "ok" else 0})


def _day(x):
    """a day's start (UTC) from seconds or an ISO string"""
    t = _ts(x)
    return t - t % 86400 if t else None


def daily_sources():
    """the three series, each as {day: value}: Bitcoin's dominance, the market value of a few coins, stablecoins"""
    dom = {}
    for r in _json(DOM_URL):                                 # a failure here stops the rebuild: nothing else is usable
        t, v = _day(r.get("unixTs") or r.get("d")), float(r.get("bitcoinDominance") or 0)
        if t and 5 < v < 95:
            dom[t] = v
    if len(dom) < 100:
        raise ValueError("only %d dominance points" % len(dom))
    start = datetime.fromtimestamp(min(dom) - 86400, timezone.utc).strftime("%Y-%m-%d")
    cap = {}
    for r in _json(CM_URL, {"assets": ",".join(sorted(set(CM_ASSETS.values()))), "metrics": "CapMrktCurUSD",
                            "frequency": "1d", "start_time": start, "page_size": 10000}).get("data") or []:
        t, v = _day(r.get("time")), float(r.get("CapMrktCurUSD") or 0)
        if t and v > 0:
            cap.setdefault(str(r.get("asset")), {})[t] = v
    if not cap.get("btc"):
        raise ValueError("no market value for bitcoin")
    stable = {}
    for r in _json(LL_URL):
        t, c = _day(r.get("date")), r.get("totalCirculatingUSD")
        if t and isinstance(c, dict):
            v = sum(float(x) for x in c.values() if isinstance(x, (int, float)))
            if v > 0:
                stable[t] = v
    return dom, cap, stable


def derive(dom, cap, stable):
    """{series: {day: value}} — the dominance as measured, everything else worked out from the three series"""
    out = {}
    btc = cap.get("btc") or {}
    for t, d in dom.items():
        b = btc.get(t)
        if not b:
            continue
        total = b / (d / 100.0)
        e = (cap.get("eth") or {}).get(t)
        st = stable.get(t)
        put = lambda k, v: out.setdefault(k, {}).__setitem__(t, v)  # noqa: E731
        put("BTCD", d)
        put("TOTAL", total / 1e9)
        put("TOTAL2", (total - b) / 1e9)
        if e:
            put("ETHD", e / total * 100)
            put("TOTAL3", (total - b - e) / 1e9)
        if st:
            put("STBD", st / total * 100)
        if st:
            put("TOTAL2ES", (total - b - st) / 1e9)
        if e and st:
            put("TOTAL3ES", (total - b - e - st) / 1e9)
            rest = 100 - d - e / total * 100 - st / total * 100
            if rest > 0:
                put("OTHD", rest)
        for key, asset in CM_ASSETS.items():
            if key in ("BTCD", "ETHD"):
                continue
            m = (cap.get(asset) or {}).get(t)
            if m:
                put(key, m / total * 100)
    return out


def check(key, days, pts, fn):
    """how far the rebuilt days sit from the site's own readings of those same days (the last reading of each day)"""
    mine = {}
    for p in pts:
        v = fn(p)
        if v and v == v:
            mine[p["t"] - p["t"] % 86400] = v
    gap = sorted(abs(days[t] - mine[t]) for t in days if t in mine and mine[t])
    rel = sorted(abs(days[t] - mine[t]) / mine[t] * 100 for t in days if t in mine and mine[t])
    if not gap:
        return ""
    mid = len(gap) // 2
    return " | %s: %d shared days, typical gap %.3f (%.2f%%), worst %.3f" % (key, len(gap), gap[mid], rel[mid], gap[-1])


def merge(old, new):
    """stored candles before the first rebuilt one stay exactly as they are; from there on the rebuilt ones are used.
    A rebuilt candle never loses what the stored one had already seen (its open, and a wider high and low)"""
    if not new:
        return old or []
    by = {r[0]: r for r in (old or []) if isinstance(r, list) and len(r) >= 5}
    for r in new:
        o = by.get(r[0])
        if o:
            r = [r[0], o[1], max(o[2], r[2]), min(o[3], r[3]), r[4], 0]
        by[r[0]] = r
    return [by[t] for t in sorted(by)]


def main():
    now = datetime.now(timezone.utc)
    flows = load(os.path.join(ROOT, "data", "flows.json"), {}) or {}
    pts = sorted(filter(None, (good(p) for p in flows.get("dominance") or [])), key=lambda p: p["t"])
    if not pts:
        print("domstore: no readings in data/flows.json, nothing changed")
        return 0
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, "index.json")
    idx = load(idx_path, {}) or {}
    items = [x for x in idx.get("items", []) if isinstance(x, dict) and x.get("id") not in SERIES and x.get("id") not in DAILY]
    fresh = now.timestamp() - pts[-1]["t"] < 6 * 3600
    # the daily history is rebuilt once a day: when the stored one already reaches yesterday, the sources are left alone
    seen = load(os.path.join(OUT, "BTCD.json"), {}) or {}
    done = seen.get("dsrc") == DVER and (seen.get("bars") or [[0]])[-1][0] >= (now.timestamp() - now.timestamp() % 86400) - 86400
    built = {}
    if not done:
        try:
            built = derive(*daily_sources())
            print("domstore: rebuilt %d daily series, %d days" % (len(built), max(len(v) for v in built.values())))
        except Exception as e:  # noqa: BLE001  the rebuild is never allowed to lose what is already stored
            print("domstore: daily rebuild skipped: %s" % str(e)[:160])
    for key, (name, unit, dec, fn) in SERIES.items():
        path = os.path.join(OUT, key + ".json")
        old = load(path, {}) or {}
        use, label = pts, CLABEL if key in COINS else LABEL
        # the hourly candles are the site's own readings and nothing else (an older build mixed a computed fill in
        # here; those hours are dropped once, so the hourly series matches the source it names)
        hourly = merge(None if old.get("filled") else old.get("hbars"), candles(use, fn, 3600, dec))[-KEEP_H:]
        # the daily candles: one value a day from the three sources above, kept apart from the hourly readings so that
        # each timeframe has one source of its own and nothing is stitched together
        days, dsrc, note, own = built.get(key), old.get("dsrc"), "", key not in COINS or key in CM_ASSETS
        if days is None and key in COINS and built.get("TOTAL"):
            try:
                days = cg_fill(key, built["TOTAL"]) or None
            except Exception as e:  # noqa: BLE001
                print("domstore: %s: %s" % (key, str(e)[:120]))
        if days:
            k = 10 ** dec
            rows = [[t, round(days[t] * k) / k] for t in sorted(days)]
            fresh_daily = merge(None if dsrc != DVER else old.get("bars"), [[t, v, v, v, v, 0] for t, v in rows])
            note = check(key, days, use, fn)
            daily, dsrc = fresh_daily, DVER
        else:
            daily = merge(old.get("bars"), candles(use, fn, 86400, dec)) if dsrc != DVER else old.get("bars") or []
        if not daily and not hourly:
            continue                                         # nothing known about this coin yet
        if note:
            print("domstore:%s" % note)
        o = {"id": key, "name": name, "unit": unit, "group": "crypto", "tf": "1d", "by": "domstore",
             "checked_at": now.isoformat(timespec="seconds"), "status": "ok" if fresh else "stale",
             "src": {"id": "derived", "sym": key, "label": (DLABEL if own else CLABEL2) if dsrc == DVER else label}, "filled": False,
             "hsrc": {"id": "coingecko", "sym": "global", "label": label}, "dsrc": dsrc,
             "last_ok": datetime.fromtimestamp(pts[-1]["t"], timezone.utc).isoformat(timespec="seconds"),
             "close_only": dsrc == DVER, "live": True, "bars": daily, "hbars": hourly}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
        # the list price: the latest reading against the reading a day before it (not yesterday's close)
        newest = hourly or daily
        day_ago = [r for r in newest if r[0] <= newest[-1][0] - 86400]
        items.append({"id": key, "name": name, "unit": unit, "group": "crypto", "by": "domstore", "status": o["status"], "src": o["src"]["label"],
                      "n": len(daily), "from": (daily or hourly)[0][0], "last": [newest[-1][0], newest[-1][4]],
                      "prev": day_ago[-1][4] if day_ago else ((daily[-2][4] if len(daily) > 1 else None)),
                      "close_only": False, "sources": 1, "working": 1})
    run_daily(items, now)
    idx["items"] = items
    idx.setdefault("tf", "1d")
    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, indent=0, separators=(",", ":"))
    print("domstore: %d readings -> %d series, last %s" % (len(pts), len(SERIES), datetime.fromtimestamp(pts[-1]["t"], timezone.utc).isoformat()))
    return 0


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001  never break the data workflow
        print("domstore: failed: %s" % e)
