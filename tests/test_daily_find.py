"""
The daily finding for Instagram (scripts/daily_find.py), on the data files of this checkout and on broken copies of them.
Author: Omid Dabbaghchi Mokri.  Run: python tests/test_daily_find.py
"""
import copy
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
os.environ["ALBUM_LOCAL"] = "1"
import album as A  # noqa: E402
import daily_find as F  # noqa: E402
import report_deck as K  # noqa: E402

n = 0


def ok(cond, what):
    global n
    if not cond:
        raise SystemExit("FAILED: " + what)
    n += 1


REAL = {k: json.load(open(os.path.join(ROOT, "data", k + ".json"), encoding="utf-8")) for k in ("opportunity", "lab", "scanstats", "anomaly", "altseason")}
now = max(A.parse_dt(REAL[k]["updated_at"]) for k in ("opportunity", "scanstats")) + timedelta(minutes=30)
D = copy.deepcopy(REAL)
A.site = lambda name, ttl=0: D.get(name)
A.klines = lambda s, t, m: [{"t": (now.timestamp() - 3600 - 86400 * (m - 1 - i)) * 1000, "c": 50000 + (i * 7919) % 3000} for i in range(m)]


def tell(key, at=None):
    try:
        f = F.FINDERS[key][0](at or now)
    except F.Skip:
        return None
    sp = F.spec(f, at or now)
    ok(len(sp["pages"]) == 3 and not K.check(sp, {}), f"{key}: three pages that pass the check {K.check(sp, {})}")
    ok("entekhab.net/" in F.caption(f) and F.FOOT in F.caption(f), f"{key}: the text has its address and its foot")
    return f


# every finder on today's real files: a finding that passes, or an honest refusal
told = [k for k in F.FINDERS if tell(k)]
ok(told, "today's files hold at least one finding")
# old files: nobody tells anything
late = now + timedelta(days=3)
ok(not [k for k in F.FINDERS if tell(k, late)], "three days later the same files tell nothing")
ok(F.make(late) is None, "and nothing is made")

# the figures, on a small world counted by hand
days = [(now.date() - timedelta(days=i)).isoformat() for i in range(120, -1, -1)]
line = lambda a, b: [a] * 120 + [b]
D["opportunity"] = {"updated_at": now.isoformat(), "days": days, "toman": {"USD": line(100, 150), "USDT": line(100, 150), "GOLD18": line(10, 12), "COIN": line(10, 11)},
                    "usd": {"BTC": line(1000, 600)}}
f = tell("toman-all")
ok([r[:4:3] for r in f["p2"]["rows"]] == [["تتر", "۱۵۰"], ["طلای ۱۸", "۱۲۰"], ["سکه", "۱۱۰"], ["بیت‌کوین", "۹۰"]], "100 million in the four places")
ok("۴۰٪" in f["text"] and "فقط ۱۰٪" in f["text"], "Bitcoin in dollars and in toman are both told")
ok(F.adds_up(-37.6, 44.6, -9.8) and not F.adds_up(-37.6, 41.4, -9.8) and not F.adds_up(-40, 50, -14), "the figures on the picture are multiplied by hand")
D["opportunity"]["toman"]["USD"][-1] = 170
ok(not tell("toman-all"), "tether and the free dollar far apart: nothing is told")
D["opportunity"]["toman"]["USD"][-1] = 150
D["opportunity"]["toman"]["COIN"][-1] = 1000
ok(not tell("toman-all"), "an impossible figure stops it")

st = lambda w, a, m=400: {"n72": m, "win72": w, "avg72": a, "win24": w, "n24": m}
D["scanstats"] = {"updated_at": now.isoformat(), "since": days[0] + "T00:00:00+00:00", "stats": {"breakout_up": st(30, -2), "breakout_up|bt": st(33, -2, 200), "breakout_up|live": st(27, -2, 200)}}
D["opportunity"] = dict(REAL["opportunity"], days=days, usd={"BTC": line(1000, 600)})
f = tell("breakout_up")
ok(f["p2"]["on"] == 30 and "فقط ۳۰ بار" in f["p2"]["b"] and "۴۰٪ افتاد" in f["text"], "a pattern that failed, and the fall of the whole market beside it")
D["scanstats"]["stats"]["breakout_up|live"] = st(56, 1, 200)
ok(not tell("breakout_up"), "two halves that disagree tell nothing")
D["scanstats"]["stats"].update({"breakout_up": st(50, 0), "breakout_up|live": st(50, 0, 200)})
ok(not tell("breakout_up"), "a coin toss tells nothing")

D["altseason"] = dict(copy.deepcopy(REAL["altseason"]), updated_at=now.isoformat(), date=now.date().isoformat(), n=48, beat=10, btc_r90=-20.0, value=21,
                      coins=[{"coin": f"C{i}", "r90": 5.0 if i < 3 else -10.0 if i < 10 else -40.0, "beat": i < 10} for i in range(48)])
f = tell("altseason")
ok("فقط ۱۰ تا" in f["p2"]["b"] and "فقط ۳ تا واقعاً سود داد" in f["text"], "ahead of Bitcoin and really up are two things")
D["altseason"]["coins"][9]["r90"] = .05
ok(not tell("altseason"), "a coin that never moves may be a stablecoin: nothing is told")

# the order: rest, and never the same family again too soon
seen, d0, got = [], date(2026, 12, 27), []
for i in range(60):
    t = datetime(2026, 12, 27, 5, 20, tzinfo=timezone.utc) + timedelta(days=i)
    q = F.queue(t, seen)
    if q:
        seen.append({"id": q[0], "day": t.date().isoformat()})
        got.append((i, q[0]))
fam = [F.FINDERS[k][2] for _, k in got]
ok(all(a != b for (i, _), (j, _), a, b in zip(got, got[1:], fam, fam[1:]) if j == i + 1), "no two days in a row alike")
for k in F.FINDERS:
    at = [i for i, x in got if x == k]
    ok(all(b - a >= F.FINDERS[k][1] for a, b in zip(at, at[1:])), f"{k} rests long enough")
ok(len(got) >= 35, f"most days have a finder that has rested ({len(got)} of 60)")
print(n, "checks passed")
