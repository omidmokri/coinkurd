# Omid Dabbaghchi Mokri: the long runs of the last minutes, and whether the engine answers a reader that is not the site
import sys, os, json, time, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); U = B.ENGINES[0]
seen = {}; t0 = time.time()
while time.time() - t0 < 45:
    d = requests.get(U + "state", headers=dict(B.UA), timeout=20).json()
    for x in d["deep"]["last"]: seen[tuple(map(str, x))] = x
    time.sleep(11)
print("lanes", json.dumps(d["deep"]["page"]["lanes"]), "look", d["deep"]["look"], "checked", d["deep"]["checked"], "wait", d["deep"]["wait"], "sig", d["deep"]["sig"], "late", d["deep"]["sigLate"], "ms", json.dumps(d["deep"]["ms"]))
for x in sorted(seen.values(), key=lambda x: x[0]): print(time.strftime("%H:%M:%S", time.gmtime(x[0])), x[1:])
for i, s, tf in ((B.RSI, "SOL", "1h"), (B.MOKRI, "BTC", "15m"), (B.EAGLE, "TRX", "1d")):
    for h in ({}, {"origin": B.SITE}):
        r = requests.get(U + "scene/" + i, params={"s": s, "tf": tf}, headers=dict(B.UA, **h), timeout=30); print(i, s, tf, h, r.status_code, len(r.content), r.json().get("a"))
r = requests.get(U + "scene/" + B.ROJ, params={"s": "FX_XAUUSD", "tf": "1h"}, headers=B.UA, timeout=30); d = r.json(); print("gold", r.status_code, list(d), len(d.get("x") or []), d.get("a"), (d.get("TR") or [])[-2:])
for i in (B.RSI, B.ROJ, B.MOKRI, B.EAGLE):
    for tf in ("15m", "1h", "4h", "1d", "1w"):
        d = requests.get(U + "scene/" + i, params={"s": "FX_XAUUSD", "tf": tf}, headers=B.UA, timeout=30).json(); a = d.get("a"); print("gold", i, tf, len(d.get("x") or []), a and time.strftime("%m-%d %H:%M", time.gmtime(a)), len(d.get("TR") or []), [(t["ei"], time.strftime("%m-%d %H:%M", time.gmtime(t["et"])), t["ep"], t.get("xp")) for t in (d.get("TR") or [])[-2:]], d.get("queued"))
