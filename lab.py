# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: the engine's scan against the live market with a stand-in for Telegram (nothing is sent)
import sys, time, os, logging, threading, collections
sys.path.insert(0, "scripts"); import bot_signals as B
out = sys.argv[1] if len(sys.argv) > 1 else "out"; os.makedirs(out, exist_ok=True)
logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s %(message)s"); logging.getLogger("urllib3").setLevel(30)
def pics():
    done = 0
    for ind in (B.RSI, B.OMID, B.MOKRI):
        best = None
        for s, tf in (("BTC", "1h"), ("ETH", "1h"), ("SOL", "4h"), ("LINK", "1h"), ("BTC", "1d")):
            sc = B.scene(ind, s, tf)
            if not sc: continue
            for x in B.events(ind, s, tf, sc, time.time()):
                n = B.next_ if 0 else None
                tr = B.match(x, sc); lv = B.levels(x, tr, sc); w = (x["kind"] == "entry", bool(lv["tps"]) + bool(lv["stop"]), x["at"])
                if time.time() - x["at"] < 60 * B.SEC[tf] and (best is None or w > best[0]): best = (w, x, tr, sc, lv)
        if not best: print("no recent", ind); continue
        _, x, tr, sc, lv = best; f = f"{out}/{ind}-{x['sym']}-{x['tf']}-{x['kind']}"
        print(x, tr, lv, B.fits_candle(x)); open(f + ".txt", "w").write(B.words(x, tr, lv, None)); t = time.time()
        try: open(f + ".jpg", "wb").write(B.picture(x, tr, sc, lv)); print("picture", round(time.time() - t, 1), "s")
        except Exception as e: print("PICTURE FAILED", ind, repr(e)[:300])
th = threading.Thread(target=pics); th.start()
n = [500]
def post(text, img, root): n[0] += 1; print("POST", n[0], "root", root, "img", len(img or b"") // 1024, text[:90].replace("\n", " | ")); return "ok", n[0]
D = B.Desk("/tmp/desk", post, lambda *a: print("EDIT", a[0]) or True, print); D.d["esince"] = time.time() - 5400; D.d["since"] = time.time() - 5400
S = B.Scan(D); T0 = time.time(); lag = {}; t9 = 0
while time.time() - T0 < 150:
    a = time.time(); before = dict(S.due); S.round(); 
    if D.jobs: print("jobs", list(D.jobs))
    D.look(__import__("requests").get(B.FEED, params={"limit": 200, "by": "lab"}, headers=B.UA, timeout=20).json()["alerts"]) if a - t9 > 60 else None; t9 = a if a - t9 > 60 else t9
    D.step(); print("round", round(time.time() - a, 1), S.n, "fresh", sum(1 for q in S.due.values() if not q[1]), "of", len(S.keys)); time.sleep(4)
th.join()
print("never", [k for k in S.keys if k not in S.due][:5]); print("tries", collections.Counter((k[0], k[2], q[1]) for k, q in S.due.items() if q[1]).most_common(40))
