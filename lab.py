# Omid Dabbaghchi Mokri: the engine's figures every two minutes over the 12:00, 12:15 and 12:30 candles (nothing is sent)
import sys, os, time, json, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%H:%M:%S", time.gmtime(t)); t0 = time.time()
print("deep keys", sorted(requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json()["deep"]))
while time.time() - t0 < 30 * 60:
    try:
        j = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json(); d = j["deep"]; s = d.get("sig") or {}
        print(f(time.time()), "signed", f(j["signedAt"]), "mem", j.get("mem"), {k: s.get(k) for k in ("15m", "1h", "1h more", "1h roj", "1h roj more", "4h", "4h more")}, d["look"], d["wait"], "peak", d["peak"], "big", len(j.get("big") or []))
    except Exception as e: print(f(time.time()), repr(e)[:80])
    sys.stdout.flush(); time.sleep(120)
