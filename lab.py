# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: pictures after the change of view (nothing is sent)
import sys, time, os, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
print("site ours.js", requests.get(B.SITE + "/market/").text.count("ours.js?v=23"))
for ind, s, tf in ((B.OMID, "SOL", "4h"), (B.OMID, "BTC", "1h"), (B.ROJ, "LINK", "4h"), (B.RSI, "BTC", "4h"), (B.MOKRI, "BTC", "1d"), (B.ROJ, "ADA", "1h")):
    try:
        sc = B.scene(ind, s, tf); x = [q for q in B.events(ind, s, tf, sc, time.time()) if q["kind"] == "entry"][-1]
        tr = B.match(x, sc); lv = B.levels(x, tr, sc); t = time.time(); open(f"out/{ind}.{s}.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(ind, s, x["code"], time.strftime("%d %H:%M", time.gmtime(x["at"])), lv, round(time.time() - t))
        if ind == B.OMID: print(B.words(x, tr, lv))
    except Exception as e: print("FAILED", ind, repr(e)[:400])
