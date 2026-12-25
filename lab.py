# Omid Dabbaghchi Mokri: the biggest coins, Eagle's day and week on them, how often each strategy trades (nothing is sent)
import sys, time, os, json, requests, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
T = lambda t: time.strftime("%y-%m-%d %H:%M", time.gmtime(t))
r = requests.get("https://api.coingecko.com/api/v3/coins/markets", params={"vs_currency": "usd", "order": "market_cap_desc", "per_page": 45}, timeout=20, headers=B.UA)
bi = {q["symbol"] for q in requests.get(B.BINANCE[0] + "/api/v3/exchangeInfo", params={"permissions": "SPOT"}, timeout=40).json()["symbols"] if q["status"] == "TRADING"}
L = [(q["symbol"].upper(), q["name"], round(q["market_cap"] / 1e9, 1), q["symbol"].upper() + "USDT" in bi, round(q["current_price"], 3)) for q in r.json()]
def g(k):
    try: return k, requests.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, timeout=25, headers=dict(B.UA, origin=B.SITE)).json()
    except Exception as e: return k, {}
W = [q[0] for q in L if q[3] and not 0.97 < q[4] < 1.03][:20]; print(W)
print(W[:15]); ex = ThreadPoolExecutor(5)
for k, d in ex.map(g, [("kurdistan-eagle-v2", s, tf) for s in W for tf in ("1d", "1w")]):
    if "x" not in d: print(k[1:], d); continue
    t = B.times(d["x"]); m = [(T(t[i])[:8], p.get("tx") or p.get("t")) for p in d["p"] for i, v in enumerate(p.get("v") or []) if p.get("k") == "s" and v and (p.get("tx") in ("Buy", "Sell") or p.get("t") in ("BK Buy", "BK Sell"))]
    print(k[1:], "to", T(t[-1]), "ran", T(d.get("a", 0)), len(m), sorted(m)[-4:])
c = collections.Counter()
for k, d in ex.map(g, [(i, s, tf) for i in (B.ROJ, B.RSI, B.MOKRI) for s in B.COINS if s != "TON" for tf in ("15m", "1h", "4h", "1d")]):
    for e in {(t["et"], t["ei"]) for t in d.get("TR") or [] if t["et"] > now - 10 * 86400}: c[k[0], k[2]] += 1
print("entries in 10 days, 9 coins", dict(c))

_, d = g(("kurdistan-eagle-v2", "BTC", "1d")); print([(q.get("t"), q.get("g"), q.get("v"), str(q.get("tt"))[:90]) for q in d["in"] if "BK" in json.dumps(q) or "uy" in json.dumps(q) or "Sell" in json.dumps(q) or "Signal" in str(q.get("g"))])
print("groups", sorted({str(q.get("g")) for q in d["in"]}))
