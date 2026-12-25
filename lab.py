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
    print(i, tf, "fresh", len(ok), "of", len(v), ok, [(q, time.strftime("%H:%M", time.gmtime(a))) for q, a in v if a and q not in ok], "newest of the stale", time.strftime("%d %H:%M", time.gmtime(max([a for s, a in v if a and s not in ok] or [0]))))

try: print(requests.get("https://77-216-236-152.sslip.io/v1/health", timeout=10).text[:900])
except Exception as e: print(e)

def ev(k):
    try:
        sc = B.scene(*k); return [(x["id"], x["kind"], time.strftime("%d %H:%M", time.gmtime(x["at"])), x["price"], "age when looked at", round((now - x["at"]) / 60)) for x in B.events(*k, sc, now) if x["at"] > 1798172000] if sc else []
    except Exception as e: return [(k, str(e)[:80])]
with ThreadPoolExecutor(6) as ex:
    for r in ex.map(ev, K): [print("EVENT", q) for q in r]
sc = B.scene(B.RSI, "ETH", "4h"); print("ETH", [t for t in sc["TR"] if t.get("et", 0) >= 1798142400])
al = requests.get(B.FEED, params={"limit": 200}, headers=B.UA, timeout=20).json()["alerts"]; print("alerts", len(al), time.strftime("%d %H:%M", time.gmtime(max(a["at"] for a in al) / 1000)))
