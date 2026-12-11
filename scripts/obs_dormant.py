#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dormant-coin watch for the Observatory — old bitcoin waking up: /charts/dormant/.

What it answers: how many coins that had not moved for seven years or more were spent today, how that compares
with a normal day, and how old they were. Coins that sat still for a decade and then move are the clearest
signal of an old holder acting, so a day far above the usual level is worth a page of its own.

Source: bitview.space, the free public instance of the Bitcoin Research Kit (open source, MIT, no key, no
account), which reads every block of the chain itself. The same source already behind data/obs/age_btc.json
and the vintage page of data/obs/rare/.

What a number here means, exactly:
  a "waking" is one spent output whose coins had sat unmoved for at least seven years. BRK counts spent
  outputs (UTXOs), not wallets: one person emptying five old outputs counts five. That is a different unit
  from a wallet count and the page says so rather than calling it wallets.

Bands, taken from the source's own cohorts so nothing is re-cut here:
  7–10 years   age_7y_to_8y + age_8y_to_10y
  10–12 years  age_10y_to_12y
  12–15 years  age_12y_to_15y
  15+ years    age_over_15y              (coins created before roughly the same month fifteen years ago)

Also kept, when the source offers them: the bitcoin and the dollar value those spends carried, and coin-days
destroyed by the year each coin was created, so the page can say which era is moving.

Nothing is estimated. A measure whose inputs cannot be read in full is not written: the last good file stays
and the reason is printed. The source is asked at most every few hours.

Writes  data/obs/dormant.json      daily columns since 2013 + the names of every series actually used
        data/obs/dormant_now.json  the latest closed day, the running day, and how both compare with the past

CATALOGUE: BRK has ~62,000 series and publishes no index of its cohort names, so the names above were read
from the source with `python3 scripts/obs_dormant.py --probe`, which prints matches and writes nothing.

Self-test: python3 tests/test_obs_dormant.py
"""
import json
import os
import sys
import time
from datetime import date, datetime, timedelta, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OBS = os.path.join(ROOT, "data", "obs")
OUT = os.path.join(OBS, "dormant.json")
OUT_NOW = os.path.join(OBS, "dormant_now.json")
BRK = "https://bitview.space/api"
DAY0 = date(2009, 1, 1)
START = date(2013, 1, 1)
UA = {"User-Agent": "entekhab.net/1.0 (+https://entekhab.net)"}
EVERY = 3 * 3600
TIMEOUT = 45
SRC = "bitview.space (Bitcoin Research Kit, open source)"

# the four bands of the page, each built from the source's own cohorts
BANDS = [
    ("b7_10", ["age_7y_to_8y", "age_8y_to_10y"]),
    ("b10_12", ["age_10y_to_12y"]),
    ("b12_15", ["age_12y_to_15y"]),
    ("b15", ["age_over_15y"]),
]
# suffixes tried in order for each cohort; the first that answers is used and recorded
COUNT_SUFFIX = ["_spent_utxo_count_sum_24h", "_spent_utxo_count"]
BTC_SUFFIX = ["_transfer_volume_sum_24h", "_transfer_volume"]
# No dollar series is taken from the source: BRK's "_value_destroyed_" is not the dollars that moved (95
# fifteen-year-old outputs came back as $1,394), and its "_supply_usd" is a stock, not a day's flow. The page
# shows "about $X at today's price" from the bitcoin figure instead, and says that is what it is.
USD_SUFFIX = []

L = {
    "fa": {
        "title": "کوین‌های خفته که بیدار می‌شوند",
        "sub": "هر روز چند خروجی که دست‌کم هفت سال تکان نخورده بود خرج شد، به تفکیک سن کوین",
        "unit": "خروجی خرج‌شده در روز",
        "b7_10": "۷ تا ۱۰ سال", "b10_12": "۱۰ تا ۱۲ سال", "b12_15": "۱۲ تا ۱۵ سال", "b15": "بیش از ۱۵ سال",
        "note": ("شمارش خروجی است نه کیف‌پول: اگر کسی پنج خروجی قدیمی را یک‌جا خرج کند، پنج بار شمرده می‌شود. "
                 "منبع خودش هر بلاک زنجیره را می‌خواند و باندهای سنی از خود منبع می‌آید، نه از محاسبهٔ ما. "
                 "روزها به وقت جهانی است و روزی که هنوز تمام نشده جدا نشان داده می‌شود."),
        "edu": "آموزشی است، توصیهٔ مالی نیست. حرکت کوین قدیمی لزوماً فروش نیست؛ جابه‌جایی بین کیف‌پول‌های خود شخص هم همین شکل را دارد.",
    },
    "ckb": {
        "title": "کۆینە نوستووەکان کە هەڵدەستنەوە",
        "sub": "هەر ڕۆژ چەند دەرچوویەک کە لانیکەم حەوت ساڵ نەجوڵابوو خەرج کرا، بەپێی تەمەنی کۆین",
        "unit": "دەرچووی خەرجکراو لە ڕۆژێکدا",
        "b7_10": "٧ بۆ ١٠ ساڵ", "b10_12": "١٠ بۆ ١٢ ساڵ", "b12_15": "١٢ بۆ ١٥ ساڵ", "b15": "زیاتر لە ١٥ ساڵ",
        "note": ("ژمارەی دەرچووە نەک جزدان: ئەگەر کەسێک پێنج دەرچووی کۆن پێکەوە خەرج بکات، پێنج جار دەژمێردرێت. "
                 "سەرچاوەکە خۆی هەموو بلۆکێکی زنجیرەکە دەخوێنێتەوە و تەمەنەکان لە خودی سەرچاوەوە دێن. "
                 "ڕۆژەکان بە کاتی جیهانین و ئەو ڕۆژەی هێشتا تەواو نەبووە جیا نیشان دەدرێت."),
        "edu": "فێرکارییە، ئامۆژگاریی دارایی نییە. جوڵانی کۆینی کۆن بە مەرج نییە فرۆشتن بێت.",
    },
    "ar": {
        "title": "العملات النائمة حين تستيقظ",
        "sub": "كم مخرجاً لم يتحرك سبع سنوات فأكثر أُنفق كل يوم، بحسب عمر العملة",
        "unit": "مخرجات مُنفقة في اليوم",
        "b7_10": "7 إلى 10 سنوات", "b10_12": "10 إلى 12 سنة", "b12_15": "12 إلى 15 سنة", "b15": "أكثر من 15 سنة",
        "note": ("العدّ للمخرجات لا للمحافظ: من ينفق خمسة مخرجات قديمة معاً يُحسب خمس مرات. "
                 "المصدر يقرأ كل كتلة بنفسه، والنطاقات العمرية من المصدر لا من حسابنا. "
                 "الأيام بالتوقيت العالمي، واليوم الجاري يُعرض على حدة."),
        "edu": "للتعلّم فقط وليس نصيحة مالية. تحرّك عملة قديمة ليس بالضرورة بيعاً.",
    },
    "en": {
        "title": "Dormant coins waking up",
        "sub": "Spent outputs that had not moved for seven years or more, per day, by age of the coins",
        "unit": "Spent outputs per day",
        "b7_10": "7 to 10 years", "b10_12": "10 to 12 years", "b12_15": "12 to 15 years", "b15": "15+ years",
        "note": ("These are spent outputs, not wallets: one person emptying five old outputs counts five. "
                 "The source reads every block of the chain itself and the age bands are its own, not our "
                 "re-cutting. Days are UTC, and the day still running is shown apart."),
        "edu": "Educational, not financial advice. An old coin moving is not necessarily a sale; a holder moving "
               "coins between their own wallets looks the same on chain.",
    },
}


def now_utc():
    return datetime.now(timezone.utc)


def get(url, params=None):
    r = requests.get(url, params=params, headers=UA, timeout=TIMEOUT)
    r.raise_for_status()
    return r.json()


def series(name):
    """A whole daily series as (first day index, [values]), or None when the source does not have it."""
    try:
        j = get(f"{BRK}/series/{name}/day1")
    except Exception:
        return None
    if not isinstance(j, dict):
        return None
    data = j.get("data")
    if not isinstance(data, list) or not data:
        return None
    start = j.get("start")
    if not isinstance(start, int):
        return None
    out = []
    for v in data:
        out.append(float(v) if isinstance(v, (int, float)) else None)
    return start, out


def first_of(cohort, suffixes, used, kind):
    """The first suffix the source answers for this cohort; what was used is recorded for the page to show."""
    for sfx in suffixes:
        got = series(cohort + sfx)
        if got:
            used.setdefault(kind, {})[cohort] = cohort + sfx
            return got
    return None


def align(parts, n):
    """Add several (start, values) series onto one timeline of n days; None where no part had a number."""
    out = [None] * n
    for start, vals in parts:
        for i, v in enumerate(vals):
            d = start + i
            if 0 <= d < n and v is not None:
                out[d] = (out[d] or 0) + v
    return out


def probe():
    """Print what the source offers, so cohort names are read from it rather than guessed. Writes nothing."""
    for q in ["spent supply", "age sent", "supply sum 24h", "value destroyed", "spent value", "age_over_15y"]:
        print(f"\n=== search: {q}")
        try:
            j = get(f"{BRK}/series/search", {"q": q})
        except Exception as exc:
            print("   failed:", exc)
            continue
        items = j if isinstance(j, list) else (j.get("results") or j.get("series") or j.get("data") or [])
        if isinstance(items, dict):
            items = list(items.keys())
        print(f"   {len(items)} hits")
        for it in items[:40]:
            name = it if isinstance(it, str) else (it.get("name") or it.get("id") or "")
            desc = "" if isinstance(it, str) else (it.get("description") or it.get("title") or "")
            print(f"   - {name}   {desc[:90]}")


def due():
    if os.environ.get("OBS_DORMANT_FORCE"):
        return True
    try:
        return time.time() - os.path.getmtime(OUT) > EVERY
    except OSError:
        return True


def build():
    today = now_utc().date()
    ti = (today - DAY0).days                          # today's own index; the running day is kept apart
    n = ti + 1                                        # length of every daily column
    i0 = (START - DAY0).days
    used = {}

    counts, btc, usd = {}, {}, {}
    for key, cohorts in BANDS:
        parts = [p for p in (first_of(c, COUNT_SUFFIX, used, "count") for c in cohorts) if p]
        if len(parts) != len(cohorts):
            raise RuntimeError(f"band {key}: the source did not answer for every cohort")
        counts[key] = align(parts, n)
        bp = [p for p in (first_of(c, BTC_SUFFIX, used, "btc") for c in cohorts) if p]
        if len(bp) == len(cohorts):
            btc[key] = align(bp, n)
        up = [p for p in (first_of(c, USD_SUFFIX, used, "usd") for c in cohorts) if p]
        if len(up) == len(cohorts):
            usd[key] = align(up, n)

    closed = ti - 1                                   # yesterday: the last day the source has in full
    tot = [sum(v for v in (counts[k][d] for k, _ in BANDS) if v) for d in range(n)]
    if not any(tot[i0:]):
        raise RuntimeError("no day since 2013 carried a number")

    hist = [(d, tot[d]) for d in range(i0, closed + 1) if tot[d]]
    if len(hist) < 400:
        raise RuntimeError("too little history to compare a day against")
    vals = sorted(v for _, v in hist)
    yr = [v for d, v in hist if d >= closed - 365]
    peak_d, peak_v = max(hist[:-1], key=lambda x: x[1]) if len(hist) > 1 else hist[0]

    def day(d):
        if d < 0 or d >= n:
            return None
        o = {"date": (DAY0 + timedelta(days=d)).isoformat(),
             "total": tot[d], "bands": {k: counts[k][d] for k, _ in BANDS}}
        if btc:
            o["btc"] = {k: btc[k][d] for k in btc}
        if usd:
            o["usd"] = {k: usd[k][d] for k in usd}
        return o

    doc = {
        "src": SRC, "unit": "spent outputs",
        "t0": START.isoformat(), "days": n - i0,
        "cols": {k: counts[k][i0:] for k, _ in BANDS},
        "btc": {k: btc[k][i0:] for k in btc} or None,
        "usd": {k: usd[k][i0:] for k in usd} or None,
        "series_used": used,
        "text": {lg: L[lg] for lg in L},
        "built": now_utc().replace(microsecond=0).isoformat(),
    }
    now = {
        "src": SRC,
        "closed": day(closed),
        "running": day(ti),                           # the day still going; always shown as partial
        "peak": {"date": (DAY0 + timedelta(days=peak_d)).isoformat(), "total": peak_v},
        "median_all": vals[len(vals) // 2],
        "mean_year": round(sum(yr) / len(yr), 1) if yr else None,
        "built": doc["built"],
    }
    return doc, now


def main():
    if "--probe" in sys.argv or os.environ.get("OBS_DORMANT_PROBE"):
        probe()
        return 0
    if not due():
        print("dormant: not due")
        return 0
    try:
        doc, now = build()
    except Exception as exc:                          # a source that cannot be read leaves the last good file
        print("dormant: not written —", exc)
        return 0
    os.makedirs(OBS, exist_ok=True)
    for path, obj in ((OUT, doc), (OUT_NOW, now)):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    c = now["closed"] or {}
    print(f"dormant: {doc['days']} days, latest {c.get('date')} = {c.get('total')} spent outputs "
          f"(peak {now['peak']['total']} on {now['peak']['date']}, year mean {now['mean_year']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
