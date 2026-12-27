# Omid Dabbaghchi Mokri: which added charts the bot itself opens now, by its own code and the engine's own list (nothing is sent)
import sys, os, time, types, collections
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
d = types.SimpleNamespace(d={"new": [], "sent": {}, "on": {}}, jobs={}, offer=lambda xs, n: None, save=lambda *a: None)
S = B.Scan(d); S.ask(now); print("engine list:", S.more)
c = collections.Counter((k[0], k[2]) for k in S.keys if k[1] in B.MORE and S.open(k)); [print(k, n) for k, n in sorted(c.items())]
print("switched on:", len(d.d["on"]), "all charts:", sum(S.open(k) for k in S.keys))
for t, n in (("15m", 0), ("1h", 0)):
    for k in [k for k in S.keys if k[1] in B.MORE and k[2] == t and S.open(k)]:
        sc = B.scene(*k); ev = [x for x in B.events(*k, sc, now) if x["at"] >= 1798347600] if sc else None
        print(k, "events since 05:00:", None if ev is None else [(x["kind"], x["dir"], time.strftime("%H:%M", time.gmtime(x["at"])), x["price"]) for x in ev])
