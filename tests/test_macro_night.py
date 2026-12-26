"""The evening of a US release on Instagram: scripts/macro_night.py with made-up days, no network. Author: Omid Dabbaghchi Mokri.
python3 tests/test_macro_night.py"""
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import album as A  # noqa: E402
import bot_instagram as IG  # noqa: E402
import macro_night as N  # noqa: E402
import report_deck as K  # noqa: E402

ok = bad = 0


def t(name, cond):
    global ok, bad
    ok, bad = ok + bool(cond), bad + (not cond)
    if not cond:
        print("FAIL", name)


U = lambda *a: datetime(*a, tzinfo=timezone.utc)
T = {"nfp": int(U(2027, 1, 8, 13, 30).timestamp()), "cpi": int(U(2027, 1, 13, 13, 30).timestamp()), "fomc": int(U(2027, 1, 27, 19).timestamp())}
DT = {"days": {k: [datetime.fromtimestamp(v, timezone.utc).strftime("%Y-%m-%d")] for k, v in T.items()}, "t": {k: [v] for k, v in T.items()},
      "stats": {k: {"n": 111, "rng": 5.09} for k in T}}
EXP = {"nfp": {"Non-Farm Employment Change": "70K", "Unemployment Rate": "4.1%", "Average Hourly Earnings m/m": "0.3%"},
       "cpi": {"CPI y/y": "3.6%", "CPI m/m": "0.2%", "Core CPI y/y": "2.9%", "Core CPI m/m": "0.2%"}, "fomc": {"Federal Funds Rate": "4.50%"}}
PREV = {"Federal Funds Rate": "4.25%"}
ACT = {"nfp": {"Non-Farm Employment Change": "-125K", "Unemployment Rate": "4.1%", "Average Hourly Earnings m/m": "0.3%"},
       "cpi": {"CPI y/y": "3.6%", "CPI m/m": "0.2%", "Core CPI y/y": "3.0%", "Core CPI m/m": "0.2%"}, "fomc": {"Federal Funds Rate": "4.50%"}}
FED = {"hist": {"KXFEDDECISION-27JAN": [[T["fomc"] - 7200, .5, .5, 10, 87, 2], [T["fomc"] + 60, 0, 0, 0, 100, 0]]}}
SITE, DRIFT = {}, [0]


def world(kind, act=None, exp=None, rate=(4.25, 4.5, "raise"), drift=-1.4):
    a = {f"{T[kind]}|USD|{k}": {"a": v} for k, v in (ACT[kind] if act is None else act).items()}
    if kind == "fomc" and a:
        a[f"{T[kind]}|USD|Federal Funds Rate"] = {"a": f"{rate[1]:.2f}%", "lo": rate[0], "hi": rate[1], "move": rate[2]}
    SITE.update(day_types=DT, fed=FED, econ_actual={"v": a},
                ecocal={"events": [{"t": T[kind], "c": "USD", "n": k, "f": v, "p": PREV.get(k)} for k, v in (EXP[kind] if exp is None else exp).items()]})
    DRIFT[0] = drift


NOW = [None]


def klines(sym, tf, n):
    now = int(NOW[0].timestamp())
    if tf == "1d":
        return [{"t": now // 86400 * 86400000, "o": 50000, "h": 51000, "l": 49000, "c": 50000, "v": 1}]
    last = now // 900 * 900
    rel = next(v for v in T.values() if v // 86400 == now // 86400)
    out = []
    for i in range(n):
        s = last - (n - 1 - i) * 900
        c = 50000 * (1 + (DRIFT[0] / 100 if s >= rel else 0))
        out.append({"t": s * 1000, "o": 50000 if s <= rel else c, "h": 50100, "l": min(c, 50000) - 100, "c": c, "v": 1})
    return out


A.site, A.klines = lambda name, ttl=0: SITE.get(name), klines
N._get = lambda *a, **k: (_ for _ in ()).throw(OSError("no network in a test"))


def one(kind, **kw):
    world(kind, **kw)
    NOW[0] = N.slot(datetime.fromtimestamp(T[kind], timezone.utc)) - timedelta(minutes=10)
    f = N.build(NOW[0], kind, T[kind])
    return f, N.spec(f, NOW[0]), N.F.caption(f)


def refuses(f):
    try:
        f()
    except N.Skip:
        return True
    return False


world("nfp")
t("jobs evening", N.slot(U(2027, 1, 8, 0, 5)) == U(2027, 1, 8, 18, 30))
t("Fed evening", N.slot(U(2027, 1, 27, 6)) == U(2027, 1, 27, 20, 15))
t("an ordinary day", N.slot(U(2027, 1, 9, 12)) is None and N.slot(U(2027, 3, 17, 12)) is None)
moved = {"days": {**DT["days"], "nfp": ["2027-01-15"]}, "t": {**DT["t"], "nfp": [T["nfp"] + 7 * 86400]}}
SITE["day_types"] = moved
t("a release that moved is not told on the old day", N.slot(U(2027, 1, 8, 12)) is None)
for kind in T:
    f, sp, cap = one(kind)
    t(f"{kind}: three pages", len(sp["pages"]) == 3 and K.check(sp, {}) == [])
    t(f"{kind}: down 1.4", "۱٫۴٪ افتاد" in cap)
f, sp, cap = one("nfp")
t("fewer jobs", sp["pages"][0]["b"] == "۱۲۵ هزار شغل کم شد." and "انتظار ۷۰ هزار" in cap)
t("one of three was off", sp["pages"][1]["note"].startswith("۱ تا از ۳"))
t("below zero is a word in every sentence, no sign that changes sides", "منفی ۱۲۵ هزار" in cap and not any("−" in w for w in [cap, *K.words(sp["pages"][1:])]))
f, sp, cap = one("cpi", act={**ACT["cpi"], "CPI m/m": "-0.1%"})
t("the same for a percentage", "منفی ۰٫۱٪" in cap and "منفی ۰٫۱٪" in list(K.words(sp["pages"][1])))
f, sp, cap = one("cpi")
t("as expected", "طبق انتظار" in sp["pages"][0]["b"])
f, sp, cap = one("cpi", act={**ACT["cpi"], "CPI y/y": "4.1%"})
t("above", "بالاتر از انتظار" in sp["pages"][0]["b"])
f, sp, cap = one("cpi", exp={})
t("nothing expected, nothing claimed", "انتظار" not in sp["pages"][0]["b"] and "انتظار" not in cap)
f, sp, cap = one("fomc")
t("the odds before, not after", sp["pages"][1]["b"].startswith("۸۹٪") and "روی ۴٫۵٪" in sp["pages"][0]["b"])
f, sp, cap = one("fomc", rate=(4.0, 4.25, "maintain"))
t("a hold", sp["pages"][0]["b"] == "همون ۴٫۲۵٪ موند." and sp["pages"][1]["b"].startswith("۱۰٪"))
t("a hold surprised", any("غافلگیر شد" in r for r in sp["pages"][2]["rows"]))
t("the statement and the calendar disagree", refuses(lambda: one("fomc", rate=(4.0, 4.25, "raise"))))
t("no official figure, no post", refuses(lambda: one("nfp", act={})))
f, sp, cap = one("nfp", drift=.05)
t("flat", "تقریباً تکون نخورد" in cap)

# the bot: off by default; on, tonight's post takes the day's one place and is handed over once
got = []
N_make, N.make = N.make, lambda now, seen=None: (got.append(now), ([b"\xff\xd8\xff" + bytes([i]) for i in range(3)], "متن", {"id": "night-nfp", "day": "2027-01-08"}))[1]
world("nfp")
with tempfile.TemporaryDirectory() as h:
    os.makedirs(os.path.join(h, "bot"))
    t("both switches are on: his typed yes of 26 Dec 2026", IG.NIGHT_APPROVED is True and IG.DAILY_APPROVED is True)
    IG.NIGHT_APPROVED = False
    t("off", IG.daily(h, U(2027, 1, 8, 18, 25)) is False and not got)
    IG.NIGHT_APPROVED = True
    IG.CFG["daily"] = lambda *a: 1 / 0
    t("no morning finding that day", IG.daily(h, U(2027, 1, 8, 5, 30)) is False and not os.path.exists(os.path.join(h, "bot", "daily_last.json")))
    t("in the evening", IG.daily(h, U(2027, 1, 8, 18, 21)) is True and len(got) == 1)
    t("once", IG.daily(h, U(2027, 1, 8, 18, 40)) is False and len(got) == 1)
    import json
    ed = json.load(open(os.path.join(h, "bot", "pending-daily", "edition.json")))
    t("the poster takes it", ed["key"] == "2027-01-08:d" and ed["approved"] is True and ed["slot"] == U(2027, 1, 8, 18, 30).isoformat() and len(ed["files"]) == 3)
print(f"{ok}/{ok + bad} ok")
sys.exit(1 if bad else 0)
