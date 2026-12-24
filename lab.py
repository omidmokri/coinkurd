# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: how often the levels of the newest entry are found, and one finished sample (nothing is sent)
import sys, time, os
sys.path.insert(0, "scripts"); import bot_signals as B
from concurrent.futures import ThreadPoolExecutor
os.makedirs("out", exist_ok=True)
def one(k):
    sc = B.scene(*k); e = [q for q in B.events(*k, sc, time.time()) if q["kind"] == "entry"] if sc else []
    if not e: return k, None
    x = e[-1]; tr = B.match(x, sc); return k, (x["code"], x["price"], time.strftime("%d %H:%M", time.gmtime(x["at"])), "open" if not tr.get("xt") else "shut", B.levels(x, tr, sc))
K = [(i, s, tf) for i in (B.OMID, B.RSI, B.MOKRI) for s in ("BTC", "SOL", "ADA", "XRP", "DOGE") for tf in ("4h", "1h", "15m", "1d")]
with ThreadPoolExecutor(4) as ex:
    for k, v in ex.map(one, K):
        if v and v[3] == "open": print(k, v)
ind, s, tf = B.OMID, "SOL", "4h"
sc = B.scene(ind, s, tf); x = [q for q in B.events(ind, s, tf, sc, time.time()) if q["kind"] == "entry"][-1]; tr = B.match(x, sc); lv = B.levels(x, tr, sc)
open("out/s.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(B.words(x, tr, lv, None, B.price_now(s)))
