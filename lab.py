# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: the live scan with a stand-in for Telegram (nothing is sent)
import sys, time, os, logging, collections
sys.path.insert(0, "scripts"); import bot_signals as B
out = "out"; os.makedirs(out, exist_ok=True)
logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s %(message)s"); logging.getLogger("urllib3").setLevel(30)
n = [500]
def post(text, img, root):
    n[0] += 1; print("POST", n[0], "root", root, "img", len(img or b"") // 1024, text.replace("\n", " | ")); open(f"{out}/{n[0]}.jpg", "wb").write(img or b""); return "ok", n[0]
B.LATEST = 86400; SEC = dict(B.SEC)
D = B.Desk("/tmp/desk", post, lambda *a: True, print); D.d["esince"] = time.time() - 9 * 3600; D.d["since"] = time.time()
S = B.Scan(D); T0 = time.time(); END = float(os.environ.get("LAB", "75"))
full = D.offer
def offer(xs, now=None):
    for x in xs:
        if x["at"] > D.d["esince"] and x["id"] not in D.d["sent"]: print("EVENT", x["id"], x["kind"], x["price"], time.strftime("%H:%M", time.gmtime(x["at"])), B.fits_candle(x))
    full(xs, now)
D.offer = offer
while time.time() - T0 < END:
    a = time.time(); S.round(many=12); D.step(); print("round", round(time.time() - a, 1), S.n, "fresh", sum(1 for q in S.due.values() if not q[1])); time.sleep(2)
print("left", collections.Counter((k[0], k[2], q[1]) for k, q in S.due.items() if q[1]).most_common(40)); print(D.d["new"])
