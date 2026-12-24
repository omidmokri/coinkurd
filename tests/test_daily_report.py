"""
The one daily market report for Instagram (scripts/daily_report.py), without the network. Author: Omid Dabbaghchi Mokri.
Run: python tests/test_daily_report.py
"""
import copy
import io
import os
import sys
from datetime import datetime, timedelta, timezone

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
os.environ["ALBUM_LOCAL"] = "1"
import album as A  # noqa: E402
import bot_instagram as IG  # noqa: E402
import daily_report as D  # noqa: E402

NOW = datetime(2026, 12, 25, 5, 21, tzinfo=timezone.utc)
HOUR = int(NOW.replace(minute=0).timestamp())
n = 0


def ok(cond, what):
    global n
    if not cond:
        raise SystemExit("FAILED: " + what)
    n += 1


def world():
    price = {"BTC": 48519.6, "ETH": 1571.2, "BNB": 465.4, "SOL": 60.57, "XRP": .792, "DOGE": .0503, "ADA": .131, "TRX": .2862}
    return {
        "tick": {s: {"price": p, "chg": 2.34} for s, p in price.items()},
        "k": [{"t": (HOUR - 3600 * (47 - i)) * 1000, "h": 48900 + i, "l": 47800 + i, "c": 48000 + i * 11} for i in range(48)],
        "market": {"updated_at": (NOW - timedelta(minutes=50)).isoformat(), "coins": [{"coin": "BTC", "price": 48400}],
                   "fng": {"value": 13, "history": [[HOUR - 5 * 3600 - 86400 * (39 - i), 13 if i == 39 else 10 + i % 9] for i in range(40)]}},
        "ecocal": {"updated_at": (NOW - timedelta(hours=2)).isoformat(), "events": [
            {"t": HOUR + 90000, "c": "USD", "i": "M", "tr": {"fa": "نرخ بیکاری آمریکا"}},
            {"t": HOUR + 80000, "c": "EUR", "i": "M", "tr": {"fa": "رویداد متوسط اروپا"}},
            {"t": HOUR + 70000, "c": "JPY", "i": "H", "tr": {"fa": "تصمیم نرخ بهرهٔ ژاپن"}},
            {"t": HOUR + 60000, "c": "USD", "i": "H", "tr": {}},
            {"t": HOUR - 60, "c": "USD", "i": "H", "tr": {"fa": "گذشته"}},
            {"t": HOUR + 100000, "c": "USD", "i": "H", "tr": {"fa": "سومی"}},
            {"t": HOUR + 49 * 3600, "c": "USD", "i": "H", "tr": {"fa": "دور"}}]}}


def use(w):
    A.tickers, A.klines, A.site = lambda: w["tick"], lambda s, tf, c: w["k"], lambda name, ttl=240: w[name]


def stops(change, what):
    w = copy.deepcopy(world())
    change(w)
    use(w)
    try:
        D.make(NOW)
    except Exception:
        return ok(True, what)
    ok(False, what)


use(world())
pics, cap = D.make(NOW)
ok(len(pics) == 3 and all(Image.open(io.BytesIO(b)).size == (1080, 1350) and Image.open(io.BytesIO(b)).format == "JPEG" for b in pics), "three 1080×1350 JPEGs")
ok(all(len(b) < 2_000_000 for b in pics), "small enough")
ok("جمعه ۴ دی" in cap and "۴۸٬۵۲۰ دلار" in cap and "۲٫۳٪ بالاتر از دیروز" in cap and "۱۳، یعنی ترس شدید" in cap, "the text says today's numbers")
ok(cap.count("#") == 3 and IG.caption_for(cap) == cap and "http" not in cap, "three hashtags, no link, passes the Instagram text check")
ev = D.gather(NOW)["events"]
ok([e["name"] for e in ev] == ["تصمیم نرخ بهرهٔ ژاپن", "نرخ بیکاری آمریکا"], "two events: big or American, named in Persian, in the next 48 hours, soonest first")

for v, name in ((0, "ترس شدید"), (24, "ترس شدید"), (25, "ترس"), (45, "خنثی"), (55, "خنثی"), (56, "طمع"), (76, "طمع شدید"), (100, "طمع شدید")):
    ok(D.mood_name(v) == name, f"mood {v}")
w = world(); w["tick"]["BTC"]["chg"] = -.04; use(w); ok("تقریباً مثل دیروز" in D.make(NOW)[1], "no change is not called a rise or a fall")
w = world(); w["tick"]["BTC"]["chg"] = -5.55; use(w); ok("پایین‌تر از دیروز" in D.make(NOW)[1], "a fall")
w = world(); w["ecocal"]["updated_at"] = "2026-12-20T00:00:00+00:00"; use(w); ok(D.gather(NOW)["events"] == [], "an old calendar is left out")
w = world(); w["ecocal"] = None; use(w); ok(len(D.make(NOW)[0]) == 3, "no calendar: the report still goes")
w = world(); w["ecocal"]["events"][0]["tr"]["fa"] = "تورم ماهانهٔ هستهٔ هزینه‌های مصرف شخصی آمریکا بدون خوراک و انرژی"; use(w); ok(len(D.make(NOW)[0]) == 3, "a long name fits")

stops(lambda w: w["tick"].pop("ADA"), "a missing coin")
stops(lambda w: w["tick"]["SOL"].update(price=0), "a zero price")
stops(lambda w: w["k"].pop(), "a short line")
stops(lambda w: [x.update(t=x["t"] - 86400000) for x in w["k"]], "an old line")
stops(lambda w: w["tick"]["BTC"].update(price=99999.0), "a price far from its own line")
stops(lambda w: w["market"]["coins"][0].update(price=30000), "Binance and the site disagree")
stops(lambda w: w["market"].update(fng=None), "no Fear & Greed")
stops(lambda w: [x.__setitem__(0, x[0] - 3 * 86400) for x in w["market"]["fng"]["history"]], "an old Fear & Greed")
stops(lambda w: w["market"]["fng"].update(value=40), "Fear & Greed that contradicts itself")

ok(IG.DAILY_AT == (5, 30), "05:30 UTC")
IG.CFG["daily"] = None
ok(IG.DAILY_APPROVED or not IG.daily("/nowhere", NOW.replace(minute=30)), "nothing goes to Instagram before Omid's yes")
print(f"{n} checks passed")
