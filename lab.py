# Omid Dabbaghchi Mokri: do Eagle's written signals stay where they are (two runs, 25 minutes apart); the names of the strategies' entries (nothing is sent)
import sys, time, os, json, requests, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
T = lambda t: time.strftime("%d %H:%M", time.gmtime(t))
def g(i, s, tf):
    try: return requests.get(B.ENGINES[0] + "scene/" + i, params={"s": s, "tf": tf}, timeout=25, headers=dict(B.UA, origin=B.SITE)).json()
    except Exception as e: return {}
def sig(d):
    if "x" not in d: return None
    t = B.times(d["x"]); o = {}
    for p in d["p"]:
        n = p.get("tx") if p.get("tx") in ("Buy", "Sell") else p.get("t") if p.get("t") in ("BK Buy", "BK Sell") else None
        if n: o[n] = {t[i] for i, v in enumerate(p["v"]) if v is not None and v is not False}
    return t, o
K = [(s, tf) for s in ("BTC", "ETH", "SOL", "XRP", "DOGE", "ADA", "LINK", "BNB", "AVAX") for tf in ("5m", "15m", "1h")]
snap = lambda: dict(zip(K, ThreadPoolExecutor(4).map(lambda k: sig(g("kurdistan-eagle-v2", *k)), K)))
json.dump([[k, [v[0][0], v[0][-1], {n: sorted(q) for n, q in v[1].items()}]] for k, v in snap().items() if v], open("out/snap.json", "w"))
c = collections.Counter(); ex = {}
for i in (B.MOKRI, B.ROJ, B.RSI):
    for s in ("BTC", "ETH", "SOL", "LINK"):
        for tf in ("15m", "1h", "4h", "1d"):
            for t in g(i, s, tf).get("TR") or []: c[i, t["ei"], bool(B.ECODE.match(t["ei"]))] += 1; ex[i, t["ei"]] = (s, tf, T(t["et"]), t.get("ec"), t.get("xi"), t.get("xc"))
for k, n in sorted(c.items()): print(k, n, ex[k[:2]])
