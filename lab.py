# Omid Dabbaghchi Mokri: Eagle's thirty runs, how fresh they are (nothing is sent)
import sys, os, json, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
def one(k):
    sc = B.scene(B.EAGLE, *k); return k, sc and time.strftime("%m-%d %H:%M", time.gmtime(B.times(sc["x"])[-1])), [(x["side"], x["marks"], time.strftime("%m-%d", time.gmtime(x["at"]))) for x in B.marks(*k, sc, now)] if sc else None
for r in ThreadPoolExecutor(5).map(one, [(s, tf) for tf in ("1d", "1w") for s in B.FIFTEEN]): print(*r)
