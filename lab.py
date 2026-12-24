# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: are the engine's trades the same from one run to the next (outputs only)
import sys, time, requests
sys.path.insert(0, "scripts"); import bot_signals as B
f = lambda t: time.strftime("%d %H:%M", time.gmtime(t)) if t else "-"
K = [(B.OMID, "BTC", "1h"), (B.OMID, "SOL", "4h"), (B.OMID, "XRP", "15m"), (B.ROJ, "ADA", "1h"), (B.RSI, "BTC", "1h"), (B.OMID, "ADA", "1h")]
last = {}
for n in range(8):
    for k in K:
        for e in B.ENGINES:
            try:
                r = requests.get(e + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=dict(B.UA, origin=B.SITE), timeout=20); j = r.json()
                t = B.times(j["x"]); v = (f(t[0]), f(t[-1]), len(t), len(j["TR"]), [(q["ei"], f(q["et"]), q["ep"], f(q.get("xt")), q.get("xc")) for q in j["TR"][-3:]])
            except Exception as ex: v = repr(ex)[:80]
            if last.get((k, e)) != v: print(time.strftime("%H:%M:%S", time.gmtime()), e[8:14], k, v); last[k, e] = v
    time.sleep(12)
