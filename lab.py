# Omid Dabbaghchi Mokri: the engine's own figures, before and after midnight (nothing is sent)
import sys, os, time, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%d %H:%M:%S", time.gmtime(t))
for i in range(5):
    j = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json(); d = j["deep"]; s = d.get("sig") or {}
    print(f(time.time()), "signed", f(j["signedAt"]), "rounds", j["warm"]["rounds"], "mem", j["mem"], "peak", d["peak"], "before", d.get("before"), "crash", d.get("crash"), "big", [(b[0], b[1], f(b[2])) for b in j.get("big") or []], "sig", {k: s.get(k) for k in ("15m", "1h", "1h more", "1h roj more")}, "look", d["look"], "wait", d["wait"], "m15", d["more"].get("m15")); sys.stdout.flush()
    if i < 4: time.sleep(30)
