# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: how many signals each of his indicators gave on the engine lately (outputs only)
import sys, time, json, collections, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts")
import bot_signals as B
IND = ["kurdistan-roj", "kurdistani-mokri-strategy", "kurdistani-mokri", "kurdistan-omid-d-mokri", "kurdistan-eagle-v2", "kurdistani-rsi-helper", "kurdistan-roj-rsi"]
now = time.time(); T0 = time.time()
def one(k):
    i, s, tf = k
    if time.time() - T0 > 75: return k, "late", None
    try:
        r = requests.get(B.ENGINES[0] + "scene/" + i, params={"s": s, "tf": tf}, headers=dict(B.UA, origin=B.SITE), timeout=15)
        q = requests.get(B.ENGINES[0] + "ind/" + i, params={"s": s, "tf": tf}, headers=dict(B.UA, origin=B.SITE), timeout=15)
        return k, r.json() if r.ok else r.status_code, q.json() if q.ok else q.status_code
    except Exception as e: return k, type(e).__name__, None
K = [(i, s, tf) for tf in ("1h", "4h", "15m", "1d") for i in IND for s in ("BTC", "ETH", "SOL", "ADA", "LINK")]
with ThreadPoolExecutor(6) as ex: R = list(ex.map(one, K))
f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t))
agg = collections.defaultdict(list)
for (i, s, tf), a, b in R:
    if not isinstance(a, dict): agg[i, tf].append(f"{s}:{a}"); continue
    D = 14 * 86400 if tf != "1d" else 60 * 86400
    tr = a.get("TR") or []; t = B.times(a["x"])
    en = len({(q["ei"], q["et"]) for q in tr if q["et"] > now - D}); xt = len({(q.get("xi"), q["xt"]) for q in tr if q.get("xt") and q["xt"] > now - D})
    sg = collections.Counter(q["side"] for q in (b or {}).get("signals", []) if q["t"] > now - D) if isinstance(b, dict) else b
    agg[i, tf].append(f"{s}: last {f(t[-1])} TR {len(tr)} in{en}/out{xt} sig{dict(sg) if hasattr(sg,'items') else sg}")
for k, v in agg.items(): print(k, *v, sep="\n    ")
for i in IND:
    j = next((a for (q, s, tf), a, b in R if q == i and isinstance(a, dict) and a.get("TR")), None)
    if j: print(i, json.dumps(j["TR"][-4:], ensure_ascii=False)[:900]); print("  d", json.dumps(j["d"])[:200])
    j = next((a for (q, s, tf), a, b in R if q == i and isinstance(a, dict)), None)
    if j:
        print("   labels", [str(l.get("tx"))[:40] for l in (j.get("L") or [])[-12:]])
        for t in j.get("T") or []: print("   table", str([c.get("tx") for c in t.get("cells", [])])[:600])
