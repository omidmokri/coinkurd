# Omid Dabbaghchi Mokri: trades of the candles that closed at 00:00, on every chart the bot follows (nothing is sent)
import sys, os, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t)); now = time.time(); print(f(now))
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})(); K = [k for k in B.Scan(D).keys if k[1] not in B.MORE or k[2] not in B.FAST]; n = {}
def one(k): return k, B.scene(*k)
for k, sc in ThreadPoolExecutor(5).map(one, K):
    c = n.setdefault(k[2], [0, 0]); c[1] += 1
    if not sc: continue
    last, shut = B.times(sc["x"])[-1], k[0] in B.CLOSED or B.shut_run(sc, k[2]); c[0] += last >= B.start_of(now, k[2]) - (B.SEC[k[2]] if shut else 0)
    for x in B.events(*k, sc, now):
        if x["at"] >= 1798329600 - 1800: print(k, x["kind"], x["dir"], f(x["at"]), x["price"], "closed run", shut)
print("fresh of all, by timeframe", n)
