# Omid Dabbaghchi Mokri: every open trade: is the stop its own table states also in our levels (nothing is sent)
import sys, time, os, re
sys.path.insert(0, "scripts"); import bot_signals as B
from concurrent.futures import ThreadPoolExecutor
os.makedirs("out", exist_ok=True)
def one(k):
    sc = B.scene(*k); r = []
    if not sc: return k, None
    for t in (sc.get("TR") or []):
        if t.get("xt"): continue
        for x in B.events(*k, dict(sc, TR=[t]), time.time()):
            lv = B.levels(x, t, sc); r.append((x["code"], x["price"], {a: lv.get(a) for a in ("stop", "now", "rsi", "tps")}))
    tb = [re.sub("[\u200e\u200f\u2066-\u2069]", "", str(c.get("tx"))) for q in (sc.get("T") or []) for c in q["cells"] if re.search("@ |باز|TP · SL|RSI ↩ |⛔|💵|🛑", str(c.get("tx")))]
    return k, (r, tb[:6]) if r else None
K = [(i, s, tf) for i in (B.RSI, B.MOKRI, B.ROJ) for s in B.COINS if s != "TON" for tf in ("15m", "1h", "4h", "1d")]
with ThreadPoolExecutor(4) as ex:
    for k, v in ex.map(one, K):
        if v: print(k, *v)
x = None; sc = B.scene(B.RSI, "DOGE", "1h")
for q in B.events(B.RSI, "DOGE", "1h", sc, time.time()):
    if q["kind"] == "entry": x = q
tr = B.match(x, sc); lv = B.levels(x, tr, sc); open("out/s.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(B.words(x, tr, lv))
