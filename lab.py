# Omid Dabbaghchi Mokri: trades of the last day on every followed chart, to compare with what the bot posted (nothing is sent)
import sys, os, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%d %H:%M", time.gmtime(t)); now = time.time()
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})(); S = B.Scan(D); S.ask = lambda n: None
def one(k):
    for _ in range(2):
        sc = B.scene(*k)
        if sc: return k, sc
    return k, None
none = 0
for k, sc in ThreadPoolExecutor(5).map(one, [k for k in S.keys if not (k[0] == B.MOKRI and k[1] in B.MORE and k[2] == "15m")]):
    if not sc: none += 1; continue
    for x in B.events(*k, sc, now):
        if x["at"] >= 1798329600: print(f(x["at"]), k[1], k[2], k[0], x["kind"], x["dir"], x["price"])
print("no picture", none)
