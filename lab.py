# Omid Dabbaghchi Mokri: Eagle's marks an hour later (nothing is sent)
import sys, os, json, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
def sig(k):
    try: d = requests.get(B.ENGINES[0] + "scene/" + B.EAGLE, params={"s": k[0], "tf": k[1]}, timeout=25, headers=dict(B.UA, origin=B.SITE)).json()
    except Exception: return k, None
    if "x" not in d: return k, None
    t = B.times(d["x"]); o = {}
    for p in d["p"]:
        n = p.get("tx") if p.get("tx") in ("Buy", "Sell") else p.get("t") if p.get("t") in ("BK Buy", "BK Sell") else None
        if n: o[n] = sorted(t[i] for i, v in enumerate(p.get("v") or []) if v is not None and v is not False)
    return k, [t[0], t[-1], o]
K = [(s, tf) for s in ("BTC", "ETH", "SOL", "XRP", "DOGE", "ADA", "LINK", "BNB", "AVAX") for tf in ("5m", "15m", "1h")]
json.dump([[k, v] for k, v in ThreadPoolExecutor(5).map(sig, K) if v], open("out/snap.json", "w"))
