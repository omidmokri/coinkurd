# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: the engine's trades against Binance, and the live scan with a stand-in for Telegram (nothing is sent)
import sys, time, os, logging, threading, collections, requests
sys.path.insert(0, "scripts"); import bot_signals as B
from concurrent.futures import ThreadPoolExecutor
out = sys.argv[1] if len(sys.argv) > 1 else "out"; os.makedirs(out, exist_ok=True)
logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s %(message)s"); logging.getLogger("urllib3").setLevel(30)
def one(k):
    i, s, tf = k; sc = B.scene(i, s, tf); g, bad = 0, []
    if not sc: return k, None, []
    now = time.time()
    kl = requests.get(B.BINANCE[0] + "/api/v3/klines", params={"symbol": s + "USDT", "interval": tf, "limit": 1000}, timeout=15).json()
    K = {int(q[0]) // 1000: q for q in kl}
    for x in B.events(i, s, tf, sc, now):
        q = K.get(x["bar"])
        if not q: continue
        ok = B.near(float(q[4 if i in B.AT_CLOSE else 1]), x["price"], .002) if x["kind"] == "entry" else float(q[3]) * .998 <= x["price"] <= float(q[2]) * 1.002
        if ok: g += 1
        else: bad.append((x["kind"], x["code"], x["price"], q[1:5]))
    return k, g, bad
def check():
    K = [(i, s, tf) for i in B.SCAN for s in B.COINS for tf in ("1h", "4h")]
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(one, K))
    print("CHECK ok", sum(g or 0 for k, g, b in R), "none", [k for k, g, b in R if g is None], "bad", [(k, b[:2]) for k, g, b in R if b])
th = threading.Thread(target=check); th.start()
n = [500]
def post(text, img, root):
    n[0] += 1; print("POST", n[0], "root", root, "img", len(img or b"") // 1024, text.replace("\n", " | ")); open(f"{out}/{n[0]}.jpg", "wb").write(img or b""); return "ok", n[0]
D = B.Desk("/tmp/desk", post, lambda *a: print("EDIT", a[0]) or True, print); D.d["esince"] = time.time() - 3000; D.d["since"] = time.time() - 60
S = B.Scan(D); T0 = time.time(); END = float(os.environ.get("LAB", "150"))
while time.time() - T0 < END:
    a = time.time(); S.round()
    if D.jobs: print("jobs", list(D.jobs))
    D.step(); print("round", round(time.time() - a, 1), S.n, "fresh", sum(1 for q in S.due.values() if not q[1]), "of", len(S.keys)); time.sleep(3)
th.join()
print("left", collections.Counter((k[0], k[2], q[1]) for k, q in S.due.items() if q[1]).most_common(40)); print(D.d["new"])
