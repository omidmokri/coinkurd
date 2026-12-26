# Omid Dabbaghchi Mokri: what the engine holds for the new markets, and its state (nothing is sent)
import sys, os, json, time, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time(); print(time.strftime("%m-%d %H:%M:%S", time.gmtime(now)))
H = dict(B.UA, origin=B.SITE)
for p in ("state", "markets"):
    try: r = requests.get(B.ENGINES[0] + p, headers=H, timeout=30); open(f"out/{p}.json", "w").write(r.text); print(p, r.status_code, len(r.text), r.text[:1500])
    except Exception as e: print(p, e)
def one(k):
    s, tf, ind = k
    try:
        t0 = time.time(); r = requests.get(B.ENGINES[0] + "scene/" + ind, params={"s": s, "tf": tf}, headers=H, timeout=40); d = r.json()
        if "x" not in d: return k, r.status_code, str(d)[:160]
        t = B.times(d["x"]); return k, len(t), time.strftime("%m-%d %H:%M", time.gmtime(t[-1])), "computed", d.get("a"), "trades", len(d.get("TR") or []), round(time.time() - t0, 1)
    except Exception as e: return k, "ERR", str(e)[:100]
K = [(s, tf, i) for s in ("XAU", "XAUUSD", "GOLD", "PAXG", "UNI", "HBAR", "ZEC", "NEAR", "HYPE", "ORDI") for tf in ("15m", "1h", "4h", "1d") for i in (B.RSI, B.ROJ, B.MOKRI)]
K += [(s, tf, B.EAGLE) for s in ("XAU", "UNI", "HBAR", "HYPE", "ORDI", "ZEC") for tf in ("1d", "1w")] + [(s, tf, i) for s in B.NINE for tf in ("15m",) for i in (B.RSI, B.ROJ, B.MOKRI)]
for r in ThreadPoolExecutor(5).map(one, K): print(*r)
