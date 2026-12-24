# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: how a picture looks when the signal is on the newest candle (nothing is sent)
import sys, time, os
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
for ind, s, tf in ((B.MOKRI, "BTC", "1d"), (B.OMID, "SOL", "4h"), (B.RSI, "BTC", "1h"), (B.MOKRI, "BNB", "1h")):
    try:
        sc = B.scene(ind, s, tf); x = [q for q in B.events(ind, s, tf, sc, time.time()) if q["kind"] == "entry"][-1]
        tr = B.match(x, sc); lv = B.levels(x, tr, sc); print(ind, x["at"], lv); open(f"out/{ind}.{s}.jpg", "wb").write(B.picture(dict(x, at=time.time()), tr, sc, lv))
    except Exception as e: print("FAILED", ind, repr(e)[:300])
