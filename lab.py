# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: pictures with the new marks and numbers, before they are on the site (nothing is sent)
import sys, time, os
sys.path.insert(0, "scripts"); import bot_signals as B
from playwright.sync_api import Browser
os.makedirs("out", exist_ok=True)
nc = Browser.new_context
def new_context(self, **k):
    c = nc(self, **k)
    c.route("**/assets/pro/pine.js*", lambda r: r.fulfill(path="assets/pro/pine.js", content_type="text/javascript"))
    c.route("**/assets/pro/ours.js*", lambda r: r.fulfill(path="assets/pro/ours.js", content_type="text/javascript"))
    return c
Browser.new_context = new_context
for ind, s, tf, kind in ((B.OMID, "SOL", "4h", "entry"), (B.OMID, "BTC", "1h", "entry"), (B.ROJ, "LINK", "4h", "exit"), (B.ROJ, "ADA", "1h", "entry"), (B.RSI, "DOGE", "15m", "exit"), (B.OMID, "XRP", "15m", "exit")):
    try:
        sc = B.scene(ind, s, tf); x = [q for q in B.events(ind, s, tf, sc, time.time()) if q["kind"] == kind][-1]
        tr = B.match(x, sc); lv = B.levels(x, tr, sc); open(f"out/{ind}.{s}.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(ind, s, x["code"], lv)
    except Exception as e: print("FAILED", ind, repr(e)[:400])
