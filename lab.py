# Omid Dabbaghchi Mokri: minutes from a candle's close to the engine's new picture; and the ADA trade itself (nothing is sent)
import sys, os, time, json, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t))
S = requests.Session(); S.headers.update(B.UA)
sc = B.scene("kurdistan-roj", "ADA", "15m")
for q in sc["TR"][-3:]: print({k: v for k, v in q.items() if not isinstance(v, (list, dict))})
last = B.times(sc["x"]); import re
print("DR", json.dumps(sc, ensure_ascii=False).count("TP"))
def walk(o, path=""):
    if isinstance(o, dict):
        t = " ".join(str(v) for v in o.values() if isinstance(v, str))
        if re.search(r"TP|هدف|Target", t): print(path, json.dumps(o, ensure_ascii=False)[:420])
        else: [walk(v, path + "/" + k) for k, v in o.items()]
    elif isinstance(o, list):
        if any(isinstance(v, str) and re.search(r"TP|هدف", v) for v in o): print(path, json.dumps(o, ensure_ascii=False)[:420])
        else: [walk(v, path + f"/{i}") for i, v in enumerate(o)]
walk({k: v for k, v in sc.items() if k != "x"})
for x in B.events("kurdistan-roj", "ADA", "15m", sc, time.time()):
    if x["at"] > 1798300000: print("EV", {k: v for k, v in x.items() if isinstance(v, (str, int, float))}, B.levels(sc, x) if hasattr(B, "levels") else "")
sys.stdout.flush()
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})(); K = [k for k in B.Scan(D).keys if k[2] in ("15m", "1h")]; run, seen = {}, {}
def one(k):
    try:
        h = {"If-None-Match": run[k]} if k in run else {}; r = S.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=h, timeout=30)
        return k, r.headers.get("etag") if r.status_code == 200 else None, r.json() if r.status_code == 200 else None
    except Exception: return k, None, None
t0 = time.time(); ev = []
while time.time() - t0 < 31 * 60:
    now = time.time()
    for k, e, sc in ThreadPoolExecutor(6).map(one, K):
        if not e or e == run.get(k): continue
        first = k not in run; run[k] = e; rt = int(e.strip('W/"s').split("-")[0]); sec = B.SEC[k[2]]
        if not first: seen.setdefault(("more " if k[1] in B.MORE else "nine ") + k[2] + " " + k[0], []).append(f"{k[1]} {(rt % sec) // 60}")
        if sc and sc.get("x"):
            for q in sc.get("TR", []):
                for z, t in (("in", q.get("et")), ("out", q.get("xt"))):
                    if t and t >= t0 - 5400 - sec: ev.append((k, z, f(t), "run", f(rt)))
    time.sleep(max(1, 75 - (time.time() - now)))
for g in sorted(seen): print(g, "|", ", ".join(seen[g]))
for e in sorted(set(ev)): print(e)
d = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json()["deep"]; print(f(time.time()), json.dumps({k: d.get(k) for k in ("sig", "look", "wait", "checked", "crash")}))
