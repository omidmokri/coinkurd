# -*- coding: utf-8 -*-
"""
Indicator alerts in the bot — the same kinds as the site's alerts in My space (assets/alert-watch.js):
RSI crossing a level, price crossing an SMA/EMA, and a fast EMA crossing a slow one, on a chosen timeframe.
Checked on closed candles only, from Binance's public market data (no keys); an alert fires once and is removed,
like the bot's price alerts.                                                    Author: Omid Dabbaghchi Mokri.

  /alert BTC rsi<30 4h     RSI(14) closes below 30          /alert BTC rsi>70 1d    closes above 70
  /alert BTC rsi30 1h      RSI crosses 30 either way (direction from where it is now)
  /alert ETH ema50 1h      price crosses EMA 50             /alert ETH sma200 1d    price crosses SMA 200
  /alert SOL ema9/21 4h    EMA 9 crosses EMA 21

Self-test: python3 scripts/bot_ialert.py
"""
import logging
import re
import time

import requests

from bot_i18n import pick

log = logging.getLogger("refbot.ialert")
UA = {"User-Agent": "CoinKurdBot/1.0 (+https://entekhab.net)"}
BINANCE = ["https://data-api.binance.vision", "https://api.binance.com"]
TFS = {"15m": 9e5, "1h": 36e5, "4h": 144e5, "1d": 864e5, "1w": 6048e5}
SPEC = re.compile(r"^rsi(?:(\d{1,2})(?=[<>]))?([<>])?(\d{1,2}(?:\.\d+)?)$|^(ema|sma)(\d{1,3})$|^ema(\d{1,3})/(\d{1,3})$")

T = {
    "set": {"fa": "🔔 هشدار اندیکاتور ثبت شد: {coin} · {what} · {tf}  (الان {now})",
            "ckb": "🔔 ئاگاداریی ئیندیکاتۆر تۆمار کرا: {coin} · {what} · {tf}  (ئێستا {now})",
            "kmr": "🔔 Hişyariya îndîkatorê hat tomarkirin: {coin} · {what} · {tf}  (niha {now})",
            "ar": "🔔 تم ضبط تنبيه المؤشر: {coin} · {what} · {tf}  (الآن {now})",
            "en": "🔔 Indicator alert set: {coin} · {what} · {tf}  (now {now})"},
    "hit": {"fa": "🚨 <b>هشدار اندیکاتور</b>\n{coin} · {what} · {tf}\nقیمت بسته‌شدن کندل: {price}",
            "ckb": "🚨 <b>ئاگاداریی ئیندیکاتۆر</b>\n{coin} · {what} · {tf}\nنرخی داخستنی مۆم: {price}",
            "kmr": "🚨 <b>Hişyariya îndîkatorê</b>\n{coin} · {what} · {tf}\nBihayê girtina mûmê: {price}",
            "ar": "🚨 <b>تنبيه المؤشر</b>\n{coin} · {what} · {tf}\nسعر إغلاق الشمعة: {price}",
            "en": "🚨 <b>Indicator alert</b>\n{coin} · {what} · {tf}\nCandle close: {price}"},
    "bad_tf": {"fa": "تایم‌فریم یکی از این‌هاست: 15m · 1h · 4h · 1d · 1w",
               "ckb": "تایمفرەیم یەکێک لەمانەیە: 15m · 1h · 4h · 1d · 1w",
               "kmr": "Timeframe yek ji van e: 15m · 1h · 4h · 1d · 1w",
               "ar": "الإطار الزمني أحد هذه: 15m · 1h · 4h · 1d · 1w",
               "en": "The timeframe is one of: 15m · 1h · 4h · 1d · 1w"},
}
UP, DN, X = "↗", "↘", "↕"


def L(k, lang, **kw):
    s = pick(T[k], lang)
    return s.format(**kw) if kw else s


def is_spec(s):
    return bool(SPEC.match((s or "").strip().lower()))


# ------------------------------------------------------------------ indicator math (as the site computes it)
def ema(v, n):
    k, o, s, p = 2 / (n + 1), [], 0.0, None
    for i, x in enumerate(v):
        if i < n - 1:
            s += x
            o.append(None)
            continue
        if p is None:
            s += x
            p = s / n
        else:
            p = x * k + p * (1 - k)
        o.append(p)
    return o


def sma(v, n):
    o, s = [], 0.0
    for i, x in enumerate(v):
        s += x
        if i >= n:
            s -= v[i - n]
        o.append(s / n if i >= n - 1 else None)
    return o


def rsi(v, n):
    o, g, l = [None], 0.0, 0.0
    for i in range(1, len(v)):
        d = v[i] - v[i - 1]
        up, dn = max(d, 0), max(-d, 0)
        if i <= n:
            g += up
            l += dn
            if i == n:
                g /= n
                l /= n
                o.append(100.0 if l == 0 else 100 - 100 / (1 + g / l))
            else:
                o.append(None)
        else:
            g = (g * (n - 1) + up) / n
            l = (l * (n - 1) + dn) / n
            o.append(100.0 if l == 0 else 100 - 100 / (1 + g / l))
    return o


def series(a, c):
    """-> (signal, reference) series for one alert; RSI's reference is its level"""
    if a["ind"] == "rsi":
        return rsi(c, a.get("len", 14)), None
    if a["ind"] == "ma":
        return c, (sma if a.get("ma") == "sma" else ema)(c, a["len"])
    return ema(c, a["len"]), ema(c, a["len2"])


def hit(a, c):
    """c: closes of closed candles, oldest first. True when the last closed candle made the alert's move."""
    if len(c) < 3:
        return False
    s, ref = series(a, c)
    i, j = len(c) - 1, len(c) - 2
    if s[i] is None or s[j] is None:
        return False
    if ref is None:
        lv = float(a["v"])
        r0, r1 = lv, lv
    else:
        if ref[i] is None or ref[j] is None:
            return False
        r0, r1 = ref[j], ref[i]
    if a["c"] == "up":
        return s[j] < r0 and s[i] >= r1
    if a["c"] == "down":
        return s[j] > r0 and s[i] <= r1
    return (s[j] < r0 and s[i] >= r1) or (s[j] > r0 and s[i] <= r1)


def what(a):
    arrow = {"up": UP, "down": DN}.get(a["c"], X)
    if a["ind"] == "rsi":
        return f"RSI {a.get('len', 14)} {arrow} {a['v']:g}"
    if a["ind"] == "ma":
        return f"{'SMA' if a.get('ma') == 'sma' else 'EMA'} {a['len']} {arrow}"
    return f"EMA {a['len']}/{a['len2']} {arrow}"


def spec(a):
    return f"{what(a)} · {a['tf']}"


# ------------------------------------------------------------------ data
def closes(coin, tf, limit=400):
    """closed candles only: [(open_time_ms, close)], oldest first; [] when Binance cannot be reached"""
    for base in BINANCE:
        try:
            r = requests.get(base + "/api/v3/klines", params={"symbol": coin + "USDT", "interval": tf, "limit": limit},
                             headers=UA, timeout=15)
            if r.status_code != 200:
                continue
            now = time.time() * 1000
            return [(int(k[0]), float(k[4])) for k in r.json() if int(k[6]) < now]
        except Exception:
            log.debug("klines %s %s failed on %s", coin, tf, base)
    return []


# ------------------------------------------------------------------ create / check
def make(coin, spec_txt, tf, kl=None):
    """-> (alert, None) or (None, error key). kl: closed candles (for tests); fetched when None."""
    tf = (tf or "1h").lower()
    if tf not in TFS:
        return None, "bad_tf"
    m = SPEC.match(spec_txt.strip().lower())
    if not m:
        return None, "usage"
    if m.group(3):
        n = int(m.group(1)) if m.group(1) else 14
        lv = float(m.group(3))
        if not (2 <= n <= 50 and 0 < lv < 100):
            return None, "usage"
        a = {"ind": "rsi", "len": n, "v": lv, "c": {"<": "down", ">": "up"}.get(m.group(2), "auto")}
    elif m.group(4):
        n = int(m.group(5))
        if not 2 <= n <= 400:
            return None, "usage"
        a = {"ind": "ma", "ma": m.group(4), "len": n, "c": "auto"}
    else:
        f, s = int(m.group(6)), int(m.group(7))
        if not (2 <= f < s <= 400):
            return None, "usage"
        a = {"ind": "xma", "len": f, "len2": s, "c": "auto"}
    kl = closes(coin, tf) if kl is None else kl
    if len(kl) < 30:
        return None, "no_data"
    c = [x[1] for x in kl]
    sg, ref = series(a, c)
    cur, r = sg[-1], (a.get("v") if ref is None else ref[-1])
    if cur is None or r is None:
        return None, "no_data"
    if a["c"] == "auto":                       # cross from where it stands now
        a["c"] = "up" if cur < r else "down"
    a.update({"coin": coin, "k": "ind", "tf": tf, "t": kl[-1][0], "at": int(time.time()), "now": cur})
    return a, None


def due(a, now_ms=None):
    """a new candle has closed since the alert was last checked"""
    now_ms = now_ms or time.time() * 1000
    return now_ms >= a.get("t", 0) + 2 * TFS[a["tf"]]


def check(alerts, fetch=closes):
    """-> list of (alert, close price) that fired; updates each checked alert's last candle time"""
    fired, cache = [], {}
    for a in alerts:
        if a.get("k") != "ind" or not due(a):
            continue
        key = (a["coin"], a["tf"])
        if key not in cache:
            cache[key] = fetch(a["coin"], a["tf"])
        kl = [x for x in cache[key]]
        if len(kl) < 30 or kl[-1][0] <= a.get("t", 0):
            continue
        a["t"] = kl[-1][0]
        if hit(a, [x[1] for x in kl]):
            fired.append((a, kl[-1][1]))
    return fired


if __name__ == "__main__":
    import math
    bad = 0
    # a falling then rising series: RSI drops under 30, then climbs back
    c = [100 + 10 * math.sin(i / 6) for i in range(120)]
    kl = [(i * 36e5, x) for i, x in enumerate(c)]
    for sp, ok in [("rsi<30", True), ("rsi>70", True), ("rsi30", True), ("ema50", True), ("sma200", True), ("ema9/21", True),
                   ("rsi", False), ("ema1", False), ("ema21/9", False), ("rsi14<120", False), ("macd", False)]:
        a, err = make("BTC", sp, "1h", kl[:60]) if sp != "sma200" else make("BTC", sp, "1h", [(i * 36e5, 100.0 + i) for i in range(260)])
        if bool(a) != ok:
            print("FAIL make", sp, err); bad += 1
    if make("BTC", "rsi<30", "2h", kl)[1] != "bad_tf":
        print("FAIL tf"); bad += 1
    # walk the candles one by one and count how often each kind fires
    for sp in ("rsi<30", "rsi>70", "ema50", "ema9/21"):
        a, _ = make("BTC", sp, "1h", kl[:60])
        fires = 0
        for n in range(61, len(kl) + 1):
            a["t"] = kl[n - 2][0] - 36e5 * 2
            got = check([a], fetch=lambda *_: kl[:n])
            fires += len(got)
            if got:
                break
        if fires != 1:
            print("FAIL fire", sp, fires); bad += 1
    a, _ = make("BTC", "rsi<30", "4h", kl[:60])
    if "RSI 14 ↘ 30" not in spec(a) or "4h" not in spec(a):
        print("FAIL spec", spec(a)); bad += 1
    for lg in ("fa", "ckb", "kmr", "ar", "en"):
        if "{" in L("hit", lg, coin="BTC", what="x", tf="1h", price="1"):
            print("FAIL text", lg); bad += 1
    print(f"bot_ialert self-test: {bad} failures")
    raise SystemExit(1 if bad else 0)
