# Omid Dabbaghchi Mokri: minutes from a candle's close to the engine's first picture that holds it (nothing is sent)
import sys, os, time, json, requests, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%H:%M", time.gmtime(t))
S = requests.Session(); S.headers.update(B.UA)
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})(); K = [k for k in B.Scan(D).keys if k[2] in ("15m", "1h") and k[0] != B.MOKRI]; run, first = {}, {}
def one(k):
    try:
        h = {"If-None-Match": run[k]} if k in run else {}; r = S.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=h, timeout=30)
        return (k, r.headers.get("etag"), r.json()) if r.status_code == 200 else (k, None, None)
    except Exception: return k, None, None
def state():
    try: d = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json()["deep"]; print(f(time.time()), json.dumps({k: d.get(k) for k in ("sig", "look", "wait", "checked")})); sys.stdout.flush()
    except Exception as e: print("state", e)
t0 = time.time(); n = 0; ev = set()
while time.time() - t0 < 37 * 60:
    now = time.time()
    if n % 6 == 0: state()
    n += 1
    for k, e, sc in ThreadPoolExecutor(6).map(one, K):
        if not e or not sc or not sc.get("x") or e == run.get(k): continue
        new = k not in run; run[k] = e; rt = int(e.strip('W/"s').split("-")[0]); sec = B.SEC[k[2]]; last = B.times(sc["x"])[-1]
        shut = last + sec if last + sec <= rt else last                       # the newest close this picture holds
        if not new: first.setdefault((k, shut), rt - shut)
        for q in sc.get("TR", []):
            for z, t in (("in", q.get("et")), ("out", q.get("xt"))):
                if t and t >= t0 - 3600 - sec: ev.add((k, z, f(t + sec), q["ep"] if z == "in" else q["xp"], q.get("ec"), q.get("xc")))
    time.sleep(max(1, 60 - (time.time() - now)))
g = collections.defaultdict(list)
for (k, shut), d in first.items(): g[(f(shut), k[2], "more" if k[1] in B.MORE else "nine", k[0][-8:])].append(round(d / 60, 1))
for q in sorted(g): print(*q, "n", len(g[q]), "of", 8 if q[2] == "more" else 9, sorted(g[q]))
for e in sorted(ev, key=str): print("TRADE", e)
state()
