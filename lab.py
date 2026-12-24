# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: the engine's trades against Binance, and how soon a closed candle is in its answer (nothing is sent)
import sys, time, os, collections, requests
sys.path.insert(0, "scripts"); import bot_signals as B
from concurrent.futures import ThreadPoolExecutor
f = lambda t: time.strftime("%d %H:%M", time.gmtime(t))
def one(k):
    i, s, tf = k; sc = B.scene(i, s, tf); g, bad = 0, []
    if not sc: return k, None, []
    kl = requests.get(B.BINANCE[0] + "/api/v3/klines", params={"symbol": s + "USDT", "interval": tf, "limit": 1000}, timeout=15).json()
    K = {int(q[0]) // 1000: q for q in kl}
    for x in B.events(i, s, tf, sc, time.time()):
        if x["bar"] not in K: continue
        real = B.requests.get
        class R: ok = True; json = staticmethod(lambda: [K[x["bar"]]])
        o = B.fits_candle.__globals__["requests"]
        B.fits_candle.__globals__["requests"] = type("Q", (), {"get": staticmethod(lambda *a, **k: R)})
        try: ok = B.fits_candle(x)
        finally: B.fits_candle.__globals__["requests"] = o
        if ok: g += 1
        else: bad.append((x["kind"], x["code"], x["price"], K[x["bar"]][1:5]))
    return k, g, bad
R = [one((i, s, tf)) for i in B.SCAN for s in ("BTC", "ETH", "SOL", "XRP") for tf in ("15m", "1h", "4h")]
print("CHECK ok", sum(g or 0 for k, g, b in R), "none", [k for k, g, b in R if g is None], "bad", [(k, b[:2]) for k, g, b in R if b])
W = [(B.MOKRI, "BTC", "4h"), (B.MOKRI, "SOL", "1h"), (B.MOKRI, "BNB", "1h"), (B.OMID, "SOL", "4h"), (B.RSI, "DOGE", "1h"), (B.OMID, "XRP", "15m"), (B.ROJ, "DOGE", "15m")]
for n in range(5):
    for k in W:
        r = requests.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=dict(B.UA, origin=B.SITE), timeout=30); j = r.json()
        print(n, time.strftime("%H:%M:%S", time.gmtime()), k, r.status_code, f(B.times(j["x"])[-1]) if "x" in j else j, {a: (b if len(str(b)) < 60 else "…") for a, b in j.items() if a not in "xLGBT" and a != "TR"}, dict(r.headers).get("age"))
    time.sleep(20)
