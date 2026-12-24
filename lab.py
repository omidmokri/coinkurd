# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: real trades of the engine replayed through the desk, a stand-in for Telegram (nothing is sent)
import sys, time, os, logging
sys.path.insert(0, "scripts"); import bot_signals as B
out = "out"; os.makedirs(out, exist_ok=True)
logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s %(message)s"); logging.getLogger("urllib3").setLevel(30)
n = [500]
def post(text, img, root):
    n[0] += 1; print("POST", n[0], "root", root, "img", len(img or b"") // 1024, text.replace("\n", " | ")); open(f"{out}/{n[0]}.jpg", "wb").write(img or b""); return "ok", n[0]
D = B.Desk("/tmp/desk", post, lambda *a: True, print); D.d["esince"] = time.time() - 40 * 86400
T0 = time.time()
for ind, s, tf in ((B.MOKRI, "SOL", "1d"), (B.OMID, "SOL", "4h"), (B.RSI, "DOGE", "15m"), (B.MOKRI, "XRP", "4h")):
    sc = B.scene(ind, s, tf); ev = B.events(ind, s, tf, sc, time.time()) if sc else []
    en = [x for x in ev if x["kind"] == "entry"][-1:]
    for x in en + [y for y in ev if y["kind"] == "exit" and en and y["ent"] == en[0]["ent"]][:1]:
        D.offer([x], x["at"] + 30); print(ind, s, tf, len(D.jobs)); D.step()
    print("t", round(time.time() - T0))
