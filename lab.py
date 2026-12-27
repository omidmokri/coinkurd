# Omid Dabbaghchi Mokri: the engine's own figures every two minutes (nothing is sent)
import sys, os, time, json, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%H:%M", time.gmtime(t))
def state(full=False):
    try:
        j = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json(); d = j["deep"]
        if full: print({k: (v if len(str(v)) < 300 else str(v)[:300]) for k, v in j.items() if k != "deep"}); print({k: str(v)[:260] for k, v in d.items()})
        s = d.get("sig") or {}; print(f(time.time()), "mem", j.get("mem"), {k: s.get(k) for k in ("15m", "1h", "1h more", "1h roj", "1h roj more")}, d.get("look"), d.get("wait"), "crash", d.get("crash"), "peak", d.get("peak"))
    except Exception as e: print(f(time.time()), "state", repr(e)[:90])
    sys.stdout.flush()
state(True); t0 = time.time()
while time.time() - t0 < 31 * 60: time.sleep(120); state()
