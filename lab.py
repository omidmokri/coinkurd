# Omid Dabbaghchi Mokri: which added charts the bot itself opens now, by its own code and the engine's own list (nothing is sent)
import sys, os, time, types, collections
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
d = types.SimpleNamespace(d={"new": [], "sent": {}, "on": {}}, jobs={}, offer=lambda xs, n: None, save=lambda *a: None)
S = B.Scan(d); got = collections.Counter()
def get(i, s, tf, tag):
    got[("added" if s in B.MORE else "nine", tf, i)] += 1; return B.scene(i, s, tf)
try: S.round(now, get=get)
except Exception as e: print(repr(e))
print("engine list:", S.more); [print(k, n) for k, n in sorted(got.items())]
print("switched on:", sorted(k for k in d.d["on"]))
