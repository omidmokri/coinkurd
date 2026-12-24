# Omid Dabbaghchi Mokri: do the engine's trades stand on Binance's candles? (outputs only)
import sys, time, collections, requests
sys.path.insert(0, "scripts"); import bot_signals as B
from concurrent.futures import ThreadPoolExecutor
def one(k):
    i, s, tf = k; sc = B.scene(i, s, tf); r = []
    if not sc: return k, None
    now = time.time(); ev = [x for x in B.events(i, s, tf, sc, now) if now - x["at"] < 900 * B.SEC[tf]]
    kl = requests.get(B.BINANCE[0] + "/api/v3/klines", params={"symbol": s + "USDT", "interval": tf, "limit": 1000}, timeout=15).json()
    K = {int(q[0]) // 1000: q for q in kl}
    for x in ev:
        t = x.get("bar") or x["at"] - B.SEC[tf]; q = K.get(t)
        if not q: r.append((x["kind"], "no candle", t)); continue
        o, h, l, c = map(float, q[1:5])
        ok = B.near(c, x["price"]) if x["kind"] == "entry" else l * .998 <= x["price"] <= h * 1.002
        if not ok:
            hit = [j for j in range(-6, 7) if K.get(t + j * B.SEC[tf]) and B.near(float(K[t + j * B.SEC[tf]][4]), x["price"], 1e-4)]
            r.append((x["kind"], x["code"], time.strftime("%d %H:%M", time.gmtime(t)), x["price"], (o, h, l, c), "close of bar", hit))
        else: r.append("ok")
    return k, r
K = [(i, s, tf) for i in B.SCAN for s in ("BTC", "XRP", "SOL", "ADA", "DOGE") for tf in ("15m", "1h", "4h")]
with ThreadPoolExecutor(5) as ex: R = list(ex.map(one, K))
for k, r in R:
    if r is None: print(k, "none"); continue
    print(k, "ok", r.count("ok"), "bad", [q for q in r if q != "ok"][:4])
