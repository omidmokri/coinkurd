# Omid Dabbaghchi Mokri: the newest step trades of Mokri Strategy and what the chart writes for the newest one (nothing is sent)
import sys, time, os, json, requests, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
T = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t))
def g(k):
    try: return k, requests.get(B.ENGINES[0] + "scene/" + B.MOKRI, params={"s": k[0], "tf": k[1]}, timeout=25, headers=dict(B.UA, origin=B.SITE)).json()
    except Exception as e: return k, {}
K = [(s, tf) for s in B.COINS if s != "TON" for tf in ("15m", "1h", "4h", "1d")]; D = dict(ThreadPoolExecutor(5).map(g, K)); best = None
for k, d in D.items():
    tr = [t for t in d.get("TR") or [] if t["ei"].startswith("T")]; w = [t for t in tr if t["et"] > now - 30 * 86400]
    print(k, "run to", T(d.get("a", 0)), "steps", len(tr), "in 30 days", len(w), "last 7 days", len([t for t in tr if t["et"] > now - 7 * 86400]), [(t["ei"], T(t["et"]), t["ep"], round(t["q"], 4), t["ec"], t.get("xi"), t.get("xc"), t.get("xp"), t.get("xt") and T(t["xt"])) for t in tr[-2:]])
    for t in tr:
        if not best or t["et"] > best[1]["et"]: best = (k, t)
k, t = best; d = D[k]; print("BEST", k, t)
c = lambda s: str(s)
print("L", [(T(q["x"]), q["y"], q["tx"]) for q in d["L"] if q["x"] >= t["et"] - 40 * B.SEC[k[1]]][-60:])
print("G", [(T(q["x1"]), T(q["x2"]), q["y1"], q["y2"], q.get("c"), q.get("w")) for q in d["G"] if q["x1"] >= t["et"] - 3 * B.SEC[k[1]]][-40:])
print("T", [[q.get("tx") for q in z["cells"]] for z in d["T"]])
