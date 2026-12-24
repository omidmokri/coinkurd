# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: do two runs over different stretches of candles give the same trades (outputs only)
import sys, time, collections
sys.path.insert(0, "scripts"); import bot_signals as B
import requests
from concurrent.futures import ThreadPoolExecutor
def get(e, k):
    try:
        r = requests.get(e + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=dict(B.UA, origin=B.SITE), timeout=20); return r.json() if r.ok else None
    except Exception: return None
C = collections.defaultdict(collections.Counter); bad = collections.defaultdict(list)
K = [(i, s, tf) for i in (B.ROJ, B.RSI, B.MOKRI, B.OMID) for s in B.COINS for tf in ("15m", "1h", "4h", "1d")]
def one(k): return k, get(B.ENGINES[0], k), get(B.ENGINES[1], k)
f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t))
with ThreadPoolExecutor(5) as ex:
    for k, a, b in ex.map(one, K):
        if not a or not b or "x" not in a or "x" not in b: C[k[0]]["one side missing"] += 1; continue
        ta, tb = B.times(a["x"]), B.times(b["x"]); sec = B.SEC[k[2]]; lo, hi = max(ta[0], tb[0]) + 300 * sec, min(ta[-1], tb[-1])
        if hi - lo < 100 * sec or ta[0] == tb[0]: C[k[0]]["same or no overlap"] += 1; continue
        E = lambda j: {(q["ei"], q["et"]) for q in j["TR"] if lo < q["et"] < hi}
        x, y = E(a), E(b); C[k[0]]["agree"] += len(x & y); C[k[0]]["differ"] += len(x ^ y); C[k[0]]["markets"] += 1
        if x ^ y: bad[k[0]].append((k[1], k[2], (ta[0] - tb[0]) // sec, [(q[0], f(q[1]), "A" if q in x else "B") for q in sorted(x ^ y, key=lambda q: q[1])][:4]))
for i in C: print(i, dict(C[i])); print("   ", bad[i][:8])
