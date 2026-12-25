"""
Old figures are never printed as today's (scripts/fresh.py), without the network. Author: Omid Dabbaghchi Mokri.
Run: python tests/test_fresh.py
"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
os.environ["ALBUM_LOCAL"] = "1"
import album as A  # noqa: E402
import bot_data as D  # noqa: E402
import bot_studio as S  # noqa: E402
import fresh as F  # noqa: E402
import onchain_data as OD  # noqa: E402
import bot_onchain as B  # noqa: E402

NOW = datetime(2026, 12, 25, 16, 0, tzinfo=timezone.utc)
DAY0 = int(NOW.replace(hour=0).timestamp())
n = 0


def ok(cond, what):
    global n
    if not cond:
        raise SystemExit("FAILED: " + what)
    n += 1


def dead():
    raise OSError("no network")


def file(at, chg24, day=0, **g):
    coins = [{"coin": s, "price": 100.0, "chg24": c, "rsi": 60, "spark": [1, 2]} for s, c in chg24.items()]
    return {"updated_at": at.isoformat(), "coins": coins, "opportunities": [{"coin": "BTC"}],
            "global": dict({"mcap": 1.8e12, "vol": 7e10, "btc_d": 54.0, "eth_d": 10.0, "stable_d": 13.0, "mcap_chg24": 3.11}, **g),
            "fng": {"value": 13, "class": "Extreme Fear", "history": [[DAY0 - 86400 * (29 - i + day), 13] for i in range(30)]}}


UP = {s: 3.0 for s in F.MAJORS}
LOW = {s: -.8 for s in F.MAJORS}

# a fresh file
m = F.market(file(NOW - timedelta(minutes=50), UP), dead, NOW, live=dead)
ok(m["global"]["mcap_chg24"] == 3.11 and m["fng"]["value"] == 13 and m["opportunities"], "a fresh file that fits stays as it is")
ok(F.market(file(NOW, LOW), dead, NOW)["global"]["mcap_chg24"] is None, "+3.11% beside eight falling coins is not printed")
ok(F.market(file(NOW, {s: .4 for s in F.MAJORS}), dead, NOW)["global"]["mcap_chg24"] is None, "nor +3.11% beside coins that barely moved")
ok(F.fits(.03, {"btc_d": 54, "eth_d": 10, "stable_d": 13}, LOW | {"BTC": .3}) , "a change that rounds to nothing is no contradiction")
ok(not F.fits(1.0, {}, UP), "without the shares nothing can be checked, so nothing is printed")

# the file of 2026-12-24 23:30, read on the 25th at 16:00
old = file(datetime(2026, 12, 24, 23, 30, tzinfo=timezone.utc), UP, day=1)
px = {s: (99.0, -.8) for s in F.MAJORS}
m = F.market(old, lambda: px, NOW, coin=lambda s: {"coin": s, "rsi": 45, "spark": [9], "price": 1}, live=dead)
g = m["global"]
ok(g["mcap_chg24"] == round(.87 * -.8, 2) and abs(g["mcap"] / 1.8e12 - (1 - .0087)) < 1e-9, "an old total is moved by its coins and gets their change")
ok("vol" not in g and m["opportunities"] == [] and m["fng"] == {}, "old volume, findings and Fear & Greed are gone")
ok(all(c["price"] == 99.0 and c["rsi"] == 45 for c in m["coins"]), "the big coins are read again")
m = F.market(old, lambda: px, NOW, coin=lambda s: dead(), live=dead)
ok(all(set(c) == {"coin", "price", "chg24"} for c in m["coins"]), "candles that do not come leave price and change only")
ok(F.market(old, lambda: {}, NOW, live=dead)["coins"] == [] and F.market(old, lambda: {}, NOW, live=dead)["global"] == {}, "no live price: nothing old is shown")
ok(old["global"]["mcap_chg24"] == 3.11, "the file itself is not changed")
today = {"value": 9, "class": "Extreme Fear", "history": [[DAY0, 9]]}
ok(F.fear(old["fng"], NOW, lambda: today) == today, "Fear & Greed of today is read from its publisher")
ok(F.fear(old["fng"], NOW, lambda: old["fng"]) == {}, "yesterday's is not taken for today's")

# the bot and the studio
D._cache.clear()
D.LOCAL, D.live_prices = ROOT + "/tests/none", lambda: {}
D.requests = type("R", (), {"get": staticmethod(lambda *a, **k: type("A", (), {"ok": True, "json": staticmethod(lambda: json.loads(json.dumps(old)))}))})
F.fear_live = dead
ok(D.load("market")["global"] == {}, "the bot asks the guard")
ok("3.11" not in D.sec_market("fa") and "13" not in D.sec_market("en"), "the bot's market page shows no old figure")
ok(S.market_lines({"g": {}, "dom": {}, "fng": {}, "dv": {}}) == [], "the channel's writer gets no line for what is not known")

# the channel's analysis waits
sent, st = [], {}
OD.old = lambda: ["market.json"]
B.publish = lambda *a: sent.append("post")
B.SLOTS_UTC = [(datetime.now(timezone.utc).hour, 0)]
B.tick(st, lambda a, t, **k: sent.append(t), "@c", [1], None, None)
B.tick(st, lambda a, t, **k: sent.append(t), "@c", [1], None, None)
ok(len(sent) == 1 and sent[0].startswith("⏸"), "old data: one word to the owner, no analysis")
OD.old = lambda: []
B.tick(st, lambda a, t, **k: sent.append(t), "@c", [1], None, None)
ok(sent[-1] == "post", "renewed within the hour: the analysis goes")

# the ten pictures without the figures that are not known
f = {"global": {"mcap": 1.8e12, "mcap_chg24": None}, "fng": {"v": None, "cls": None}, "btc": {"trend_s": "down"}}
ok(A.mood(f) == "نزولی" and A.fng_fa(f) == "", "no Fear & Greed: the trend of Bitcoin says the mood")
# the bot tells once when the data stops being saved, and once when it moves again
import bot_syncwatch as SY  # noqa: E402
told, st = [], {}
for h in (.5, 1.9, 2.1, None, .6, 2.1, 2.3, 9.0, 17.0, .4, .5, .6):
    SY.look(st, told.append, lambda: h)
ok(len(told) == 2 and told[0].startswith("⚠️") and told[1].startswith("✅"), "one word at the stop, one at the return")
print(n, "checks passed")
