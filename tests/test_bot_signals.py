#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The signal posts of scripts/bot_signals.py against a made-up feed, engine and Telegram: nothing leaves this machine.
Author: Omid Dabbaghchi Mokri.      Run: python3 tests/test_bot_signals.py
"""
import json, os, re, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import bot_signals as B  # noqa: E402

N = [0, 0]


def ok(c, what):
    N[0 if c else 1] += 1
    if not c:
        print("FAILED:", what)


T0 = 1798000000 // 14400 * 14400                      # a 4-hour candle
A = lambda at, code, side, price, sym="LINKUSDT", tf="240", name="روژ کردستان": {"at": int(at * 1000), "symbol": sym, "tf": tf, "side": side, "price": price, "text": f"{name} | {code}"}
e, la, lb = A(T0 + 14402, "L", "buy", 7.879), A(T0 + 50000, "La", "sell", 8.001), A(T0 + 50240, "Lb", "sell", 8.063)
leg = lambda q, xi=None, xt=None, xp=None, xc=None: {k: v for k, v in dict(et=T0, ep=7.8781, q=q, ei="L", ec="▲ style 13T", xi=xi, xt=xt, xp=xp, xc=xc).items() if v is not None}
flat = lambda y, x1=T0: {"x1": x1, "y1": y, "x2": x1 + 150000, "y2": y, "w": 1}
SC = {"v": 3, "x": [T0 - 14400 * 300, 60] + [240] * 320, "L": [], "TR": [leg(16.56, "La", T0 + 43200, 8.0007, "TP1 🎯"), leg(16.56, "Lb", T0 + 43200, 8.0621, "TP2 🎯"), leg(22.08)],
      "G": [{"x1": T0 - 400000, "y1": 8.088, "x2": T0, "y2": 7.68, "w": 1}, flat(7.50866), flat(8.00071), flat(8.06207), flat(9.9, T0 - 14400)],
      "T": [{"cells": [{"tx": "▲ خرید @ 7.8781"}, {"tx": "🎯 8.0007 / 8.0621"}, {"tx": "⛔ 7.8944"}]}]}

# ---- reading an alert
x = B.read(e)
ok(x and (x["sym"], x["tf"], x["dir"], x["kind"], x["mk"]) == ("LINK", "4h", "long", "entry", False), "entry read")
ok(B.read(la)["kind"] == "exit" and B.read(la)["dir"] == "long", "a sell that closes a buy")
ok(B.read(A(T0, "MKSx", "buy", 1))["dir"] == "short", "a buy that closes a sell")
ok(B.read(A(T0, "L", "sell", 1)) is None, "code against side")
ok(B.read(A(T0, "L", "buy", 1, sym="EVILUSDT")) is None, "unknown coin")
ok(B.read({"at": 1, "symbol": "TEST", "tf": "", "price": None, "side": "", "text": "x"}) is None, "test alert")
ok(B.read(A(T0, "Close entry(s) order strategy.close_0", "buy", 1))["dir"] == "short", "TradingView's own exit name")
bad = B.words(B.read(A(T0, "<a href=x>join</a> t.me/scam", "buy", 1, name="@scam")))
ok("scam" not in bad and "join" not in bad, "text of a stranger never reaches the post")

# ---- the engine's trade and its levels
tr = B.match(x, SC)
lv = B.levels(x, tr, SC)
ok(tr and lv["stop"] == 7.50866 and lv["tps"] == [8.00071, 8.06207] and round(lv["rr"], 2) == 0.5, "entry levels")
ok(B.match(dict(x, price=7.5), SC) is None, "another price is another trade")
ok(B.match(dict(x, at=x["at"] + 14400 * 3), SC) is None, "another candle is another trade")
xa, xb = B.read(la), B.read(lb)
va, vb = B.levels(xa, B.match(xa, SC), SC), B.levels(xb, B.match(xb, SC), SC)
ok((va["share"], va["left"], va["now"]) == (30, 70, 7.8944) and (vb["share"], vb["left"]) == (30, 40), "parts of the position")
mk = {"v": 3, "TR": [{"et": T0, "ep": 0.1278, "q": 5, "ei": "MKL", "ec": "▲ ◭ Z4"}], "L": [{"tx": "پایه  0.1277"}, {"tx": "TP1  0.1290"}, {"tx": "✓ TP2  0.1303  · ریسک‌فری"}, {"tx": "TP3  0.1315  (مشروط)"}],
      "G": [flat(0.1277)], "T": [{"cells": [{"tx": "حداکثر هدف"}, {"tx": "TP2"}]}, {"cells": [{"tx": "▲ خرید @ 0.1278"}, {"tx": "🎯 0.2"}, {"tx": "⛔ 0.19"}]}]}
xm = B.read(A(T0 + 14403, "MKL", "buy", 0.1278, sym="ADAUSDT"))
vm = B.levels(xm, B.match(xm, mk), mk)
ok(vm["tps"] == [0.129, 0.1303] and vm["stop"] is None and vm["now"] is None, "pattern ladder; the strip's stale numbers stay out")
mk["G"] = [flat(0.1277, T0 - 90000)]
ok(B.levels(xm, B.match(xm, mk), mk)["tps"] == [], "the ladder of another pattern is not this trade's")

# ---- the words
vis = lambda s: re.sub(r"<[^>]+>", "", s).replace("&amp;", "&")
for q, t, v in ((x, tr, lv), (xa, B.match(xa, SC), va), (xb, B.match(xb, SC), vb), (xm, mk["TR"][0], vm), (x, None, None), (xa, None, None)):
    w = B.words(q, t, v, 7.879)
    ok(len(vis(w).encode("utf-16-le")) // 2 <= 1024, "caption fits a picture")
    ok("None" not in w and "nan" not in w and w.count("<b>") == w.count("</b>"), "clean words")
ok("حد ضرر" not in B.words(x), "no level without the engine")
ok("خروج از خرید" in B.words(xa) and "بستن همون خرید" in B.words(xa), "an exit is called an exit")
sh = B.words(B.read(A(T0, "Sr", "buy", 90)), None, None, 100)
ok("سود" in sh and "۱۰٫۰٪" in sh, "a short earns when the price falls")

# ---- the desk
sent, edits, eng = [], [], {"sc": None}
B.fits_market = lambda x: eng.get("fits", True)
B.scene = lambda *a: eng["sc"]
B.picture = lambda x, tr=None, sc=None, lv=None: eng.get("pic", b"jpg") if not eng.get("boom") else 1 / 0
state = ["ok"]


def post(text, img, root):
    if state[0] != "ok":
        return state[0], 0
    sent.append((text, img, root))
    return "ok", 100 + len(sent)


def edit(mid, text, img):
    edits.append((mid, text))
    return True


home = tempfile.mkdtemp()
told = []
D = B.Desk(home, post, edit, told.append)
D.d["since"] = T0 + 100
old = A(T0, "L", "buy", 7)
now = T0 + 14410
D.look([old, e], now)
ok(len(D.jobs) == 1, "an old alert is never sent")
D.step(now)
ok(not sent, "waits for the indicator's picture")
eng["sc"] = SC
D.step(now + 20)
ok(len(sent) == 1 and "7.5087" in sent[0][0] and sent[0][2] is None, "entry posted with its levels")
D.look([old, e], now + 40)
D.step(now + 40)
ok(len(sent) == 1, "never twice")
D2 = B.Desk(home, post, edit, told.append)
D2.look([lb, la, e], T0 + 50300)
D2.step(T0 + 50300)
ok([s[2] for s in sent[1:]] == [101, 101] and "La" in sent[1][0] and "Lb" in sent[2][0], "after a restart: both exits, in order, answer the entry")
eng["sc"], ada = None, A(T0 + 60000, "MKL", "buy", 0.12, sym="ADAUSDT", tf="60")
D2.look([ada], T0 + 60001); D2.step(T0 + 60001); D2.step(T0 + 60080)
ok(len(sent) == 4 and sent[3][1] == b"jpg" and "0.12" in sent[3][0] and len(D2.d["later"]) == 1, "no engine: plain chart in time, the rest later")
eng["sc"] = {"v": 3, "TR": [{"et": (T0 + 60000) // 3600 * 3600 - 3600, "ep": 0.12, "q": 5, "ei": "MKL", "ec": "▲ ▱ tunnel"}], "L": [], "G": [], "T": []}
D2.step(T0 + 60200)
ok(len(edits) == 1 and edits[0][0] == 104 and "تونل" in edits[0][1] and not D2.d["later"], "the indicator's picture comes onto the same post")
eng["boom"] = 1
D2.look([A(T0 + 70000, "Sh", "buy", 0.11, sym="ADAUSDT")], T0 + 70001); D2.step(T0 + 70100)
ok(len(sent) == 5 and sent[4][1] is None, "no picture at all: the text still goes out")
eng["boom"] = 0
state[0] = "no"
z = A(T0 + 80000, "S", "sell", 0.11, sym="ADAUSDT")
D2.look([z], T0 + 80001); D2.step(T0 + 80100)
ok(len(D2.jobs) == 1, "refused: stays in the line")
state[0] = "ok"
D2.step(T0 + 80110)
ok(len(sent) == 6 and not D2.jobs, "and goes out on the next round")
state[0] = "unknown"
z = A(T0 + 81000, "Sh", "buy", 0.105, sym="ADAUSDT")
D2.look([z], T0 + 81001); D2.step(T0 + 81100); state[0] = "ok"; D2.step(T0 + 81200); D2.look([z], T0 + 81300); D2.step(T0 + 81400)
ok(len(sent) == 6, "no answer from Telegram: not repeated")
eng["fits"] = False
D2.look([A(T0 + 90000, "L", "buy", 99, sym="ADAUSDT")], T0 + 90001); D2.step(T0 + 90100)
ok(len(sent) == 6 and len(told) == 1, "a price the market never had is not posted, the admins are told")
eng["fits"] = None
D2.look([A(T0 + 91000, "L", "buy", 0.1, sym="ADAUSDT")], T0 + 91001)
ok(not D2.jobs, "Binance silent: asked again"); D2.look([A(T0 + 91000, "L", "buy", 0.1, sym="ADAUSDT")], T0 + 91700); ok(len(D2.jobs) == 1, "and after ten minutes it goes on")
os.environ.pop("STATE_GIT", None)
ok(B.home() is None, "off away from the server")
print(f"{N[0]} passed, {N[1]} failed")
sys.exit(1 if N[1] else 0)
