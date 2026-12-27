# Omid Dabbaghchi Mokri: the engine's own figures (nothing is sent)
import sys, os, time, json, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%m-%d %H:%M:%S", time.gmtime(t))
j = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json(); d = j["deep"]
print("now", f(time.time()), "signedAt", f(j["signedAt"]), "mem", j.get("mem"), "big", j.get("big"), "peak", d.get("peak"), "crash", d.get("crash"), "before", str(d.get("before"))[:400], "rounds", (j.get("warm") or {}).get("rounds"))
print({k: str(j[k])[:160] for k in j if k not in ("deep", "want", "warm")})
print("sig", d.get("sig")); print("look", d.get("look"), "wait", d.get("wait"), "checked", d.get("checked"), "more", d.get("more"))
