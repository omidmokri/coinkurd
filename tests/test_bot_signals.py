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

# ---- the engine's own trades: one signal, two roads
eng.update(fits=True, sc=None); B.price_now = lambda s: 11.5; B.fits_candle = lambda x: eng.get("candle", True)
H = 3600; t1 = (T0 + 20 * 86400) // H * H
def sc_of(trs, last=t1, sec=H): return {"v": 3, "x": [last - sec * 200, 60] + [sec // 60] * 200, "TR": trs, "L": [], "G": [], "T": []}
T = lambda et, ei="L", q=5, ep=10.0, **k: dict(et=et, ei=ei, q=q, ep=ep, ec="▲ style 8T", **k)
n0, home3 = len(sent), tempfile.mkdtemp()
D3 = B.Desk(home3, post, edit, told.append); D3.d.update(since=t1 - 9 * H, esince=t1 - 3 * H)
run = lambda ind, sym, tf, sc, now: (eng.update(sc=sc), D3.offer(B.events(ind, sym, tf, sc, now), now), D3.step(now))
import time as _t
real = _t.time; clock = [t1 + 10]; B.time = type("T", (), {"time": staticmethod(lambda: clock[0]), "strftime": staticmethod(_t.strftime), "gmtime": staticmethod(_t.gmtime)})
s1 = sc_of([T(t1 - 9 * H), T(t1 - H)])
run(B.ROJ, "SOL", "1h", s1, t1 + 10); run(B.ROJ, "SOL", "1h", s1, t1 + 40)
ok(len(sent) == n0 + 1, "a new trade of the engine once, the old one never")
ok(not [x for x in B.events(B.ROJ, "SOL", "1h", sc_of([T(t1)]), t1 + 60) if x["kind"] == "entry"], "the open candle gives no entry")
al = A(t1 + 2, "L", "buy", 10.001, sym="SOLUSDT", tf="60")
D3.look([al], t1 + 50); D3.step(t1 + 50)
ok(len(sent) == n0 + 1 and not D3.jobs, "its TradingView alert does not come a second time")
al = A(t1 + 2, "S", "sell", 20.0, sym="ETHUSDT", tf="60"); eng["sc"] = None
D3.look([al], t1 + 5); clock[0] = t1 + 90; D3.step(t1 + 90)
ok(len(sent) == n0 + 2, "alert first, the engine silent: posted")
run(B.ROJ, "ETH", "1h", sc_of([T(t1 - H, "S", -5, 20.0)]), t1 + 120)
ok(len(sent) == n0 + 2 and len(edits) == 2, "the engine's trade comes later: only its picture is added")
s2 = sc_of([T(t1 - H, xt=t1, xi="LX", xp=10.5, xc="TP 🎯"), T(t1 - 9 * H, xt=t1, xi="LX", xp=10.5, xc="TP 🎯")])
run(B.ROJ, "SOL", "1h", s2, t1 + 300); run(B.ROJ, "SOL", "1h", s2, t1 + 330)
ok(len(sent) == n0 + 3 and sent[-1][2] == 100 + n0 + 1 and "۵٫۰٪" in sent[-1][0], "its exit at once, under its own post; the exit of a trade nobody saw stays out")
cl = lambda ind, xc: [x["at"] for x in B.events(ind, "SOL", "1h", sc_of([T(t1 - H, xt=t1, xi="Close entry(s) order L", xp=10.5, xc=xc)]), t1 + 60) if x["kind"] == "exit"]
ok(cl(B.ROJ, "خروج زیر RF?") == [t1 + 60] and cl(B.ROJ, "◆ شکست ناموفق") == [] and cl(B.RSI, "RSI ↩ 70") == [] and cl(B.OMID, "◆ شکست ناموفق") == [t1], "an exit decided at a close waits for that close")
ok([x["at"] for x in B.events(B.OMID, "SOL", "1h", sc_of([T(t1)]), t1 + 9)] == [t1] and [x["at"] for x in B.events(B.ROJ, "SOL", "1h", sc_of([T(t1 - H)]), t1 + 9)] == [t1], "both kinds of orders are out right after the candle closes")
st = lambda n, tf="1D", **k: dict(T(t1 - H, n, **k), ec="➕1 " + tf)
a, b = B.events(B.MOKRI, "SOL", "1h", sc_of([st("T84")]), t1 + 60), B.events(B.MOKRI, "SOL", "1h", sc_of([st("T83")]), t1 + 60)
ok(len(a) == 1 and a[0]["id"] == b[0]["id"] and B.events(B.ROJ, "SOL", "1h", sc_of([st("T84")]), t1 + 60) == [], "a step of Mokri Strategy is a signal, with one name whatever its number in the run")
two = sc_of([st("T84", xt=t1, xi="PT84", xp=10.5, xc="🔒 Lock"), st("T84", xt=t1, xi="XT84", xp=10.5, xc="🔒 Lock", q=15)])
b = [x for x in B.events(B.MOKRI, "SOL", "1h", two, t1 + 60) if x["kind"] == "exit"]
ok(len(b) == 1 and B.levels(b[0], B.match(b[0], two), two)["share"] == 100 and not B.levels(b[0], B.match(b[0], two), two)["left"], "two parts that leave together are one exit of the whole")
w = B.words(a[0], st("T84"), B.levels(a[0], st("T84"), sc_of([]))); ok("پله‌ی ۱ خرید" in w and "سطح روزانه" in w and "T84" not in w, "and its words say which step")
clock[0] = t1 + 5000
run(B.MOKRI, "XRP", "1h", sc_of([T(t1)]), t1 + 5000); ok("الان: <b>11.5</b>" in sent[-1][0], "the price has moved on: the post says where it is now"); clock[0] = t1 + 90
run(B.OMID, "SOL", "1h", sc_of([T(t1)]), t1 + 340)
ok(len(sent) == n0 + 4, "two indicators, the same thing on the same candle: once")
for c in list(B.COINS)[2:]: run(B.RSI, c, "15m", sc_of([T(t1 - 900, "RL")], sec=900), t1 + 345)
ok(len(sent) == n0 + 4 + B.CAP["hour"], "at most so many in one hour")
for h in range(2, 30, 2):
    clock[0] = n = t1 + h * H + 5
    for c in ("XRP", "ADA"): run(B.RSI, c, "15m", sc_of([T(t1 + h * H - 900, "RL")], sec=900), n)
ok(sum(q[2] == "15m" for q in D3.d["new"] if t1 + 28 * H - q[0] < 86400) <= B.CAP["15m"], "and in one day")
eng["candle"] = False; k0 = len(sent)
run(B.ROJ, "BTC", "1h", sc_of([T(t1 + 27 * H)]), t1 + 28 * H + 9); ok(len(sent) == k0 and not D3.jobs, "a price Binance never had is not posted")
eng["candle"] = True
D3.offer(B.events(B.ROJ, "BTC", "1h", sc_of([T(t1 + 27 * H)]), t1 + 28 * H + 9), t1 + 28 * H + 9); eng["sc"] = sc_of([]); D3.step(t1 + 28 * H + 12); D3.step(t1 + 28 * H + 400)
ok(len(sent) == k0 and not D3.jobs, "taken back by the engine before it went out: not posted")
W = B.written(47087.09, {"L": [{"x": 5, "y": 47087.09, "tx": "🚦 \u2066+4.93%\u2069"}, {"x": 5, "y": 46160.8, "tx": "🛑 \u206646,160.78\u2069"}]})
ok(W["stop"] == 46160.8 and W["tps"] == [], "stop from the name beside its line")
W = B.written(48042.6, {"L": [{"x": 5, "y": 48042.6, "tx": "📍"}, {"x": 5, "y": 49383.1, "tx": "💰1"}, {"x": 5, "y": 50723.7, "tx": "💯2"}, {"x": 1, "y": 49588, "tx": "💰"}]})
n9 = len(D3.jobs); D3.offer(B.events(B.OMID, "ADA", "4h", sc_of([T(t1 + 28 * H)]), t1 + 28 * H + 9), t1 + 28 * H + 9)
ok(len(D3.jobs) == n9 and B.OMID not in B.SCAN, "a strategy whose trades change from run to run gives no signal")
ok(W["tps"] == [49383.1, 50723.7] and B.written(9, {"L": [{"x": 5, "y": 9, "tx": "▲ 9 +1R"}, {"x": 5, "y": 12, "tx": "💰 TP3 12"}]})["tps"] == [] and B.written(1, {"L": [{"x": 5, "y": 2, "tx": "📍"}]})["tps"] == [], "targets only of this very entry")
lab = {"L": [{"x": 5, "y": 59.45, "tx": "📍"}, {"x": 5, "y": 63.1, "tx": "💰1"}], "G": [dict(flat(59.45, T0 - 14400))]}
ok(B.written(59.791, lab, T0, 14400)["tps"] == [63.1] and B.written(59.791, lab, T0 + 90 * 14400, 14400)["tps"] == [], "a pattern's edge beside the fill: only when its line begins with this trade")
cells = lambda *q: {"T": [{"cells": [{"tx": c} for c in q]}]}
F = B.from_table(0.0493, False, cells("پوزیشن", "▼ @ \u20660.04930\u2069", "وضعیت", "RSI ↩ 45 · \u20660.05037\u2069", "TP · SL"))
ok(F == {"stop": 0.05037, "now": 0.05037, "rsi": 45}, "stop and way out from Roj RSI's own table")
ok(B.from_table(0.0493, True, cells("▼ @ 0.04930", "وضعیت", "RSI ↩ 45 · 0.05037", "TP · SL"))["stop"] is None and B.from_table(0.052, False, cells("▼ @ 0.04930", "x", "RSI ↩ 45 · 0.05037", "TP · SL"))["stop"] is None, "the table of another trade is not read")
ok(B.from_table(63088.7, False, cells("▼ فروش باز  +2.04R", "💵 57,881.65  ·  💰 TP3 39,539.53")) == {"stop": None, "now": 57881.65, "rsi": None}, "a stop already moved into profit is not the first stop")
rt = dict(T(t1, "RS", -5, ep=0.0493), ec="▼ RSI 45"); rs = dict(sc_of([rt]), **cells("▼ @ 0.04930", "x", "RSI ↩ 45 · 0.05037", "TP · SL"))
rx = B.events(B.RSI, "DOGE", "1h", rs, t1 + 2 * H)[0]; rw = B.words(rx, rt, B.levels(rx, rt, rs)).replace("\u200f", "")
ok("0.05037" in rw and "RSI به ۴۵" in rw and "با اطمینان" not in rw and "None" not in rw and "\nوەستاندنی زیان: 0.05037" in rw, "and both stand in the post")
import types
fx, fd = [], types.SimpleNamespace(d={}, save=lambda: None)
B.put_right(fd, lambda m, t: False); ok(fd.d["fixed"] == [], "a refused correction is not ticked off")
B.put_right(fd, lambda m, t: fx.append((m, t)) or True); B.put_right(fd, lambda m, t: fx.append((m, t)) or True)
ok([m for m, _ in fx] == [288703] and fx[0][1].count("0.05037") == 2 and "ننوشته" not in fx[0][1] and "نەنووسیوە" not in fx[0][1], "a correction goes once, with the stop in both languages")
asked = []; S = B.Scan(D3); S.keys = [(B.ROJ, "BTC", "1h")]
def get(*k): asked.append(k); return sc_of([], last=S.last)
S.last = t1; S.round(t1 + 30 * H + 5, get=get); S.round(t1 + 30 * H + 10, get=get); S.last = t1 + 30 * H; S.round(t1 + 30 * H + 26, get=get); S.round(t1 + 30 * H + 60, get=get)
ok(len(asked) == 2 and S.due[S.keys[0]][0] == t1 + 31 * H + 4, "asks again until the closed candle is there, then rests until the next one")
for ind, ei, ec, xc in ((B.RSI, "RL", "▲ RSI 55", "RSI ↩ 70"), (B.RSI, "RS", "▼ RSI 45", "SL"), (B.MOKRI, "L", "🚦▲ 4h", "🔒 Lock"), (B.MOKRI, "S", "🚦▼ 1D", "💰 1.5R"), (B.OMID, "MKL", "🚦▲ ◭ Z4", "💯 TP2"), (B.OMID, "MKS", "🚦▼ ▱ tunnel", "❌ پایان عمر معامله")):
    t = dict(T(t1, ei, 5 if ei[-1] == "L" else -5, xt=t1 + 2 * H, xi=ei + "x", xp=10.4, xc=xc), ec=ec); zz = sc_of([t])
    for x in B.events(ind, "SOL", "1h", zz, t1 + 9 * H):
        w = B.words(x, t, B.levels(x, t, zz)); ok("None" not in w and "{" not in w and "  " not in vis(w).replace("  🕐", "") and len(vis(w).encode("utf-16-le")) // 2 <= 1024, "words " + ei + xc); 
        if "-v" in sys.argv: print(vis(w), "\n")
# ---- Eagle: marks on closed candles, the day and the week
DAY, W0 = 86400, 345600 + 604800 * 2970                                       # a Monday
eag = lambda last, sec, **m: {"v": 3, "x": [last - sec * 100, 60] + [sec // 60] * 100, "p": [{"k": "p", "v": [1.0] * 101}] + [{"k": "s", **({"tx": n} if n in ("Buy", "Sell") else {"t": n}), "v": [None] * (101 - 1 - i) + [1] + [None] * i} for n, i in m.items()]}
ok(B.start_of(W0 + 5 * DAY, "1w") == W0 and _t.gmtime(W0).tm_wday == 0 and B.start_of(W0 + 5 * DAY + 7, "1d") == W0 + 5 * DAY, "weeks begin on Monday")
ev = B.events(B.EAGLE, "TRX", "1d", eag(W0, DAY, Buy=1, **{"BK Buy": 1, "Sell": 0}), W0 + 60)
ok(len(ev) == 1 and ev[0]["marks"] == ["Buy", "BK Buy"] and ev[0]["at"] == W0 and ev[0]["bar"] == W0 - DAY, "two marks of one side on one candle: one signal; the open candle gives none")
ok(B.events(B.EAGLE, "TRX", "1d", eag(W0, DAY, Buy=0), W0 + 9 * DAY) == [], "a run from before the close says nothing about that candle")
home4 = tempfile.mkdtemp(); clock[0] = W0 + 60; D4 = B.Desk(home4, post, edit, told.append); D4.d.update(eagle=W0 - 60, esince=W0 - 60)
def candle(x): x["price"] = 0.29; return True
fc, B.fits_candle = B.fits_candle, candle
for sc, tf in ((eag(W0, DAY, Buy=1), "1d"), (eag(W0, 7 * DAY, **{"BK Sell": 1}), "1w"), (eag(W0, DAY, Buy=4), "1d")):
    k0 = len(sent); eng["sc"] = sc
    for q in (0, 30): D4.offer(B.events(B.EAGLE, "TRX", tf, sc, W0 + 60 + q), W0 + 60 + q); D4.step(W0 + 60 + q)
    if sc["p"][1]["v"][-5]: ok(len(sent) == k0, "an old mark is never posted"); continue
    w = sent[-1][0]; ok(len(sent) == k0 + 1 and "0.29" in w and "عددی نمیده" in w and ("هفتگی" in w) == (tf == "1w") and "None" not in w and "حد ضرر: <b>" not in w, "Eagle " + tf + " once, and it says there is no stop and no exit")
B.fits_candle = fc
ek = B.Scan(D4).keys
ok(len(B.FIFTEEN) == 15 and all(c in B.COINS for c in B.FIFTEEN + B.NINE + B.MORE) and {k for k in ek if k[0] == B.EAGLE} == {(B.EAGLE, c, tf) for tf in ("1w", "1d") for c in B.FIFTEEN + B.MORE if c != B.GOLD} and len(ek) == len(set(ek)), "Eagle: the fifteen and the added markets, the week and the day, each once")
ok(all((i, s_, tf) in ek for i in (B.ROJ, B.RSI, B.MOKRI) for s_ in B.NINE + B.MORE for tf in ("15m", "1h", "4h", "1d") if (i, s_, tf) not in B.OFF), "every strategy on every market and timeframe")
# ---- added markets: from their own day on; the server is asked cheaply; gold's own candles
home5 = tempfile.mkdtemp(); json.dump({"since": 1, "sent": {}, "pos": {}, "later": {}, "esince": 1, "eagle": 1}, open(os.path.join(home5, "ledger.json"), "w")); D5 = B.Desk(home5, post, edit, told.append)
D5.d["on"]["UNI"] = D5.d["on"]["NEAR"] = 5000.0
ok([D5.since({"ind": i, "sym": c}) for i, c in ((B.ROJ, "UNI"), (B.ROJ, "BTC"), (B.EAGLE, "UNI"), (B.EAGLE, "NEAR"), (B.RSI, "NEAR"))] == [5000.0, 1, 5000.0, 1, 5000.0], "an added market begins the moment it is switched on")
tags = []; S5 = B.Scan(D5); S5.keys = [(B.ROJ, "UNI", "1h")]
S5.round(t1 + 2 * H, get=lambda *k: tags.append("too soon")); ok(tags == [], "an added market is not read on 1 hour before the engine has it on its list")
class St:
    def json(self): return {"deep": {"more": {"syms": ["UNI", B.GOLD], "m15": False}}}
rq, B.requests.get = B.requests.get, lambda *a, **k: St(); S5.ask(t1); B.requests.get = rq
ok(D5.d["on"].get(f"{B.ROJ}|UNI|1h") == t1 and D5.since({"ind": B.ROJ, "sym": "UNI", "tf": "1h"}) == t1 and D5.since({"ind": B.ROJ, "sym": "UNI", "tf": "4h"}) == 5000.0, "and begins there the moment it is")
ok(S5.open((B.RSI, B.GOLD, "15m")) and not S5.open((B.MOKRI, "UNI", "15m")) and S5.open((B.MOKRI, "UNI", "4h")) and S5.open((B.MOKRI, "BTC", "15m")) and not S5.open((B.RSI, "INJ", "1h")), "each market and timeframe by the engine's own list")
ok(not [k for k in ek if k[1] == B.GOLD and (k[0] in (B.MOKRI, B.EAGLE) or k[2] == "1d" or k[0] == B.RSI and k[2] == "4h")] and (B.ROJ, B.GOLD, "4h") in ek, "gold only where its trades are TradingView's"); pic = dict(sc_of([], last=t1), etag="a")
def get5(i, s_, tf, tag): tags.append(tag); return True if tag == "a" else pic
S5.round(t1 + 2 * H + 5, get=get5); n1 = S5.due[S5.keys[0]][0]; S5.round(n1, get=get5); n2 = S5.due[S5.keys[0]][0]; S5.round(t1 + 3 * H - 5, get=get5)
ok(tags == [None, "a", "a"] and n1 == t1 + 2 * H + 35 and n2 == n1 + 30 and S5.due[S5.keys[0]][0] == t1 + 3 * H + 4, "an unchanged picture is asked for with its tag, often after the close and again at the next one")
# a run on closed candles: a trade on its last candle goes out at once, one of a run with the candle still open waits
for made, want in ((t1 + H + 60, True), (t1 + 60, False)):
    got = []; S6 = B.Scan(D5); S6.desk = types.SimpleNamespace(d=D5.d, jobs={}, offer=lambda xs, now: got.extend(xs)); S6.keys = [(B.RSI, "XRP", "1h")]
    S6.round(t1 + H + 90, get=lambda *k: dict(sc_of([T(t1, "RL", 5)], last=t1), etag=f'"s{int(made)}-9"'))
    ok(bool(got) == want and B.shut_run(dict(sc_of([], last=t1), etag=f'"s{int(made)}-9"'), "1h") == want, "a trade on the last candle: " + ("settled, sent at once" if want else "that candle was open, not sent"))
gx = W0 - 2 * 3600; g4 = {"x": [gx - 14400 * 60, 60] + [240] * 60}
ok(B.bar_of(gx + 100, "4h", g4) == gx and B.bar_of(gx + 14400 * 2 + 5, "4h", g4) == gx + 14400 * 2 and B.bar_of(gx - 14399, "4h", g4) == gx - 14400, "gold's four hours begin at 22:00")
class R5:
    ok = True
    def json(self): return {"k": [[(gx) * 1000, "10", "10", "10", "10", "0", 1], [(gx + 14400) * 1000, "10", "12", "9", "11", "0", 1]]}
rg, B.requests.get = B.requests.get, lambda *a, **k: R5()
gd = lambda bar, p, **k: dict({"sym": B.GOLD, "tf": "4h", "bar": bar, "price": p, "kind": "entry", "ind": B.ROJ}, **k)
ok([B.fits_gold(gd(gx, 10)), B.fits_gold(gd(gx + 14400, 11)), B.fits_gold(gd(gx + 14400, 13, ind=B.RSI)), B.fits_gold(gd(gx + 28800, 11))] == [False, True, False, None], "gold: a candle that never moved carries no signal, a price must lie on its candle")
B.requests.get = rg
w = B.words(dict(B.events(B.ROJ, B.GOLD, "4h", {"x": [t1, 60, 240], "TR": [T(t1, "MKL", 5)]}, t1 + 9 * H)[0]), None, None)
ok("طلا" in w and "XAU/USD" in w and "Dukascopy" in w and "USDT" not in w and "s=FX_XAUUSD" in w, "gold's words name the ounce and the source")
# ---- Roj's targets measured anew after a pullback (ADA 15m, Dec 26 and 27, 2026: the numbers its chart shows)
tA = {"et": 1798319700, "ep": 0.1263, "q": -1590.4, "ei": "MKS", "ec": "▼ ▱ tunnel", "xt": 1798332300, "xp": 0.1261, "xi": "MKSx", "xc": "TP2 🎯", "pl": 0.117372}
lA = [{"x": 1798319700, "y": 0.1278, "tx": "▼ ▱ تونل\nشکست تونل"}, {"x": 1798322400, "y": 0.1275, "tx": "↺ PB\nپول‌بک"},
      {"x": 1798357500, "y": 0.126758, "tx": "✓ TP1  0.1268"}, {"x": 1798357500, "y": 0.126198, "tx": "✓ TP2  0.1262  · ریسک‌فری"}]
scA = {"x": [1798319700, 60] + [15] * 14, "TR": [tA], "L": lA}
xA = next(x for x in B.events(B.ROJ, "ADA", "15m", scA, 1798333260) if x["kind"] == "exit")
w = B.words(xA, tA, B.levels(xA, tA, scA)); sent.append((w,))
ok("هدف: <b>0.1262</b>" in w and "از نو" in w and "0.1261" in w, "the target that was reached, as the chart writes it after the pullback")
for name, L_ in (("no pullback", [lA[0]] + lA[2:]), ("a newer break", lA + [{"x": 1798330000, "y": 0.127, "tx": "▲ ▱ تونل\nشکست تونل"}]), ("another trade's break", lA[1:]), ("a target the price did not reach", lA[:3] + [{"x": 1, "y": 0.1253, "tx": "✓ TP2  0.1253"}])):
    ok("از نو" not in B.words(xA, tA, B.levels(xA, tA, dict(scA, L=L_))), "not said: " + name)
# ---- the direction of every line
for w in (q[0] for q in sent):
    for q in vis(w).split("\n"):
        ok(not q or q[0] == "\u200f" and not re.search("(?<![\u200fA-Za-z0-9./%_+-])(?<![A-Za-z] )[A-Za-z]|[A-Za-z][A-Za-z0-9./%_+-]*(?=[^\u200fA-Za-z0-9./%_+ -])", q), "reads from the right: " + q[:60])
os.environ.pop("STATE_GIT", None)
ok(B.home() is None, "off away from the server")
print(f"{N[0]} passed, {N[1]} failed")
sys.exit(1 if N[1] else 0)
