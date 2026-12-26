# Omid Dabbaghchi Mokri: Roj RSI on HYPE and UNI, and every key's freshness (nothing is sent)
import sys, os, time, requests, json
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); U = B.ENGINES[0]; f = lambda t: t and time.strftime("%m-%dT%H:%M", time.gmtime(t))
for i, s, tf in ((B.RSI, "UNI", "4h"), (B.RSI, "HYPE", "1h"), (B.RSI, "HYPE", "4h")):
    d = requests.get(U + "scene/" + i, params={"s": s, "tf": tf}, headers=B.UA, timeout=30).json(); T = d.get("TR") or []
    print(i, s, tf, "last bar", f(d.get("a")), len(T)); [print("  ", t.get("ec"), f(t["et"]), t["ep"], t.get("xc"), f(t.get("xt"))) for t in T[-7:]]
d = requests.get(U + "state", headers=B.UA, timeout=20).json()["deep"]; print(d["look"], d["wait"], d["sig"], d["sigLate"], d["checked"]); [print(time.strftime("%H:%M:%S", time.gmtime(x[0])), x[1:4]) for x in d["last"]]
