# Omid Dabbaghchi Mokri: how old is the engine's newest candle per strategy and timeframe; RSI 17 of ETH 4h (nothing is sent)
import sys, time, os, requests, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
K = [(i, s, tf) for i in (B.RSI, B.MOKRI, B.ROJ) for s in B.COINS if s != "TON" for tf in ("15m", "1h", "4h")]
def one(k):
    try:
        d = requests.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, timeout=15, headers=dict(B.UA, origin=B.SITE)).json()
        return k, d.get("a")
    except Exception: return k, None
now = time.time(); c = collections.defaultdict(list)
with ThreadPoolExecutor(6) as ex:
    for k, a in ex.map(one, K): c[k[0], k[2]].append((k[1], a))
for (i, tf), v in c.items():
    sec = B.SEC[tf]; bar = now // sec * sec
    ok = [s for s, a in v if a and a >= bar - sec]
    print(i, tf, "fresh", len(ok), "of", len(v), ok, "newest of the stale", time.strftime("%d %H:%M", time.gmtime(max([a for s, a in v if a and s not in ok] or [0]))))
k = requests.get("https://data-api.binance.vision/api/v3/klines", params={"symbol": "ETHUSDT", "interval": "4h", "limit": 500}, timeout=20).json()
C = [float(q[4]) for q in k]; g = l = None; n = 17
D = [b - a for a, b in zip(C, C[1:])]
g = sum(max(d, 0) for d in D[:n]) / n; l = sum(max(-d, 0) for d in D[:n]) / n; R = []
for d in D[n:]:
    g = (g * (n - 1) + max(d, 0)) / n; l = (l * (n - 1) + max(-d, 0)) / n; R.append(100 - 100 / (1 + g / l))
print([(time.strftime("%d %H:%M", time.gmtime(q[0] / 1000)), round(r, 1)) for q, r in list(zip(k[-len(R):], R))[-7:]])
