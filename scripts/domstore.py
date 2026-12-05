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
}
LABEL = "CoinGecko /global, recorded by entekhab.net"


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
    return {"t": t, "mcap": m, "btc": b, "eth": e, "stable": s}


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
    items = [x for x in idx.get("items", []) if isinstance(x, dict) and x.get("id") not in SERIES]
    fresh = now.timestamp() - pts[-1]["t"] < 6 * 3600
    for key, (name, unit, dec, fn) in SERIES.items():
        path = os.path.join(OUT, key + ".json")
        old = load(path, {}) or {}
        daily = merge(old.get("bars"), candles(pts, fn, 86400, dec))
        hourly = merge(old.get("hbars"), candles(pts, fn, 3600, dec))[-KEEP_H:]
        o = {"id": key, "name": name, "unit": unit, "group": "crypto", "tf": "1d", "by": "domstore",
             "checked_at": now.isoformat(timespec="seconds"), "status": "ok" if fresh else "stale",
             "src": {"id": "coingecko", "sym": "global", "label": LABEL},
             "last_ok": datetime.fromtimestamp(pts[-1]["t"], timezone.utc).isoformat(timespec="seconds"),
             "close_only": False, "live": True, "bars": daily, "hbars": hourly}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
        # the list price: the latest reading against the reading a day before it (not yesterday's close)
        day_ago = [r for r in hourly if r[0] <= hourly[-1][0] - 86400]
        items.append({"id": key, "name": name, "unit": unit, "group": "crypto", "by": "domstore", "status": o["status"], "src": LABEL,
                      "n": len(daily), "from": daily[0][0], "last": [hourly[-1][0], hourly[-1][4]],
                      "prev": day_ago[-1][4] if day_ago else (daily[-2][4] if len(daily) > 1 else None),
                      "close_only": False, "sources": 1, "working": 1})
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
