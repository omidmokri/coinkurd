# Omid Dabbaghchi Mokri: last trades of the added markets, to hold against TradingView (nothing is sent)
import sys, os, time, requests, json
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); U = B.ENGINES[0]; f = lambda t: t and time.strftime("%Y-%m-%dT%H:%M", time.gmtime(t))
for i, s, tf in ((B.MOKRI, "UNI", "4h"), (B.ROJ, "UNI", "4h"), (B.RSI, "UNI", "4h"), *((i, B.GOLD, tf) for i in (B.ROJ, B.RSI) for tf in ("4h", "1h", "15m", "1d"))):
    d = requests.get(U + "scene/" + i, params={"s": s, "tf": tf}, headers=B.UA, timeout=30).json(); T = d.get("TR") or []
    print(i, s, tf, "last bar", f(d.get("a")), len(T), [(t.get("ec"), f(t["et"]), t["ep"], t.get("xc"), f(t.get("xt")), t.get("xp")) for t in T[-7:]])
d = requests.get(U + "state", headers=B.UA, timeout=20).json()["deep"]; print(d["look"], d["wait"], d["sig"], d["sigLate"], d["checked"])
