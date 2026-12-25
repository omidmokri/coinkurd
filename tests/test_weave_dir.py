#!/usr/bin/env python3
"""Warp and Weft's direction forecast (scripts/weave_dir.py). Author: Omid Dabbaghchi Mokri
1 a forecast made with nothing after its moment equals the one in the page's own record, and equals the walk-forward test
  (WDIR_TEST=<csv T,sym,p,v> compares with that too)   2 the ledger: written before the outcome, completed once, never changed
3 due(): run / wait / no.   Run: python3 tests/test_weave_dir.py"""
import csv, os, sys, tempfile, warnings
warnings.filterwarnings("ignore")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "scripts"))
import weave_dir as W
bad = 0
def ok(n, c, x=""):
    global bad
    bad += not c; print(("ok   " if c else "FAIL ") + n + ("" if c else f"  {x}"))
def old(sym, T):
    a = W.store(sym, 4); a = a[a[:, 0] + 3600 <= T][-W.NEED:]; assert a[-1, 0] + 3600 == T; return a
last = min(int(W.store(s, 1)[-1, 0]) + 3600 for s in W.SYMS) // W.SEC * W.SEC
f = os.environ.get("WDIR_TEST"); ref = {}
if f:
    for r in csv.DictReader(open(f)): ref[int(r["T"]), r["sym"]] = (float(r["p"]), int(r["v"]))
d = W.load(); log = {x[0]: x[1] for x in d.get("log", [])}
for T in [last - W.SEC * k for k in (8, 19, 40)]:
    P, A, m = W.predict(T, old); assert all(a[-1, 0] + 3600 == T for a in A.values())
    if ref: ok(f"walk-forward test {T}", all(abs(P[s][0] - ref[T, s][0]) < 2e-3 and P[s][1] == ref[T, s][1] for s in W.SYMS), {s: (P[s], ref[T, s]) for s in W.SYMS if abs(P[s][0] - ref[T, s][0]) >= 2e-3 or P[s][1] != ref[T, s][1]})
    if T in log: ok(f"page's record {T}", all(abs(P[s][0] - log[T][i][0]) < 3e-3 for i, s in enumerate(W.SYMS)))
with tempfile.TemporaryDirectory() as t:
    W.LED, T = os.path.join(t, "led"), last - W.SEC * 3
    P = {s: (.6, 1) for s in W.SYMS}; r = W.ledger(T, T + 60, P, {s: old(s, T) for s in W.SYMS}); rows = list(csv.reader(open(W.LED + "/" + os.listdir(W.LED)[0])))
    ok("written before the outcome", r == (0, 0) and len(rows) == 21 and all(x[5:] == ["", "", ""] for x in rows[1:]))
    n, h = W.ledger(T + W.SEC, T + W.SEC + 60, {s: (.4, 0) for s in W.SYMS}, {s: old(s, T + W.SEC) for s in W.SYMS}); rows = list(csv.reader(open(W.LED + "/" + os.listdir(W.LED)[0])))
    up = sum(float(x[6]) > float(x[5]) for x in rows[1:21]); ties = sum(x[6] == x[5] for x in rows[1:21]); ok("completed when the period is over", (n, h) == (20 - ties, up) and len(rows) == 41 and rows[1][3] == "0.6000", (n, h, up))
    b = open(W.LED + "/" + os.listdir(W.LED)[0]).read(); W.ledger(T + W.SEC, T + W.SEC + 90, P, {s: old(s, T + W.SEC) for s in W.SYMS}); ok("a second run changes nothing", b == open(W.LED + "/" + os.listdir(W.LED)[0]).read())
W.load = lambda: {"T": 14400 * 10}
ok("due", [W.due(14400 * 11 + 5), W.due(14400 * 10 + 60), W.due(14400 * 11 - 600)] == ["run", "no", "wait 612"], [W.due(14400 * 11 + 5), W.due(14400 * 10 + 60), W.due(14400 * 11 - 600)])
print("FAILED" if bad else "all right"); sys.exit(bad > 0)
