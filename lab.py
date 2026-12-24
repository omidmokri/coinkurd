# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: pictures from the live site as the bot makes them (nothing is sent)
import sys, time, os, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); h = requests.get(B.SITE + "/market/").text; print("live", h.count("ours.js?v=23"), h.count("pine.js?v=18"))
for ind, s, tf, kind in ((B.ROJ, "LINK", "4h", "entry"), (B.ROJ, "LINK", "4h", "exit"), (B.RSI, "BTC", "1h", "exit"), (B.RSI, "BTC", "4h", "entry"), (B.MOKRI, "XRP", "4h", "exit"), (B.ROJ, "SOL", "15m", "entry")):
    try:
        sc = B.scene(ind, s, tf); x = [q for q in B.events(ind, s, tf, sc, time.time()) if q["kind"] == kind][-1]
        tr = B.match(x, sc); lv = B.levels(x, tr, sc); t = time.time(); open(f"out/{ind}.{s}.{kind}.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(ind, s, x["code"], round(time.time() - t), lv); open(f"out/{ind}.{s}.{kind}.txt", "w").write(B.words(x, tr, lv))
    except Exception as e: print("FAILED", ind, repr(e)[:400])
