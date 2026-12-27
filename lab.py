# Omid Dabbaghchi Mokri: the engine's state and the trades of the last hours on the followed charts, as the bot sees them (nothing is sent)
import sys, os, time, json, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t)); now = time.time(); print(f(now))
d = requests.get(B.ENGINES[0] + "state", headers=B.UA, timeout=20).json()["deep"]; print(json.dumps({k: d.get(k) for k in ("sig", "look", "wait", "more", "checked", "crash", "why")}))
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})(); K = [k for k in B.Scan(D).keys if k[2] in ("15m", "1h", "4h")]; n = {}
def one(k):
    t = time.time(); r = requests.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=B.UA, timeout=40)
    return (k, r.json() if r.ok else None, r.headers.get("etag"))
for k, sc, e in ThreadPoolExecutor(6).map(one, K):
    if not sc or not sc.get("x"): n.setdefault(("none", k[2]), []).append(k[0][-10:] + k[1]); continue
    T = B.times(sc["x"]); run = int(e.strip('W/"s').split("-")[0]) if e else 0
    g = ("more " if k[1] in B.MORE else "nine ") + k[2] + " " + k[0]; n.setdefault(g, []).append(round((now - run) / 60))
    for q in sc.get("TR", []):
        for z, t in (("in", q.get("et")), ("out", q.get("xt"))):
            if t and t >= 1798322400: print(k, z, q.get("d", q.get("dir")), f(t), q.get("ep") if z == "in" else q.get("xp"), "run", f(run))
for g in sorted(n, key=str): print(g, n[g])
