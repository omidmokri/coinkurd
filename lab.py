# Omid Dabbaghchi Mokri: trades of the last two days the group should have had (nothing is sent)
import sys, os, time, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); f = lambda t: t and time.strftime("%m-%d %H:%M", time.gmtime(t)); now = time.time(); print(f(now))
K = [(i, s, tf) for i in (B.ROJ, B.RSI, B.MOKRI) for s in B.NINE for tf in ("15m", "1h", "4h", "1d")]
def one(k):
    r = requests.get(B.ENGINES[0] + "scene/" + k[0], params={"s": k[1], "tf": k[2]}, headers=B.UA, timeout=40)
    if not r.ok: return k, None, None, []
    sc = r.json(); last = B.times(sc["x"])[-1]; run = int((r.headers.get("etag") or '"s0-').strip('W/"')[1:].split("-")[0])
    return k, last, run, [x for x in B.events(*k, sc, now) if now - x["at"] < 48 * 3600]
closed = {}
for k, last, run, ev in ThreadPoolExecutor(5).map(one, K):
    if last: closed.setdefault((k[0], k[2]), []).append(run >= last + B.SEC[k[2]])
    for x in ev: print(k, x["kind"], x["dir"], "candle closed", f(x["at"]), x["price"], x["code"], "run", f(run), "last", f(last))
for q, v in closed.items(): print(q, "closed runs", sum(v), "of", len(v))
