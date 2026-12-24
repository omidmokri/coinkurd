# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: sample posts from stored alerts; nothing is sent
import sys, json, time, traceback, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts")
import bot_signals as B
al = requests.get(B.FEED, params={"limit": 200}, headers=B.UA, timeout=20).json()["alerts"]
json.dump(al, open("out/alerts.json", "w"), ensure_ascii=False)
cache = {}
rows = []
for a in al:
    x = B.read(a)
    if not x: print("SKIP", a); continue
    k = (x["ind"], x["sym"], x["tf"])
    if k not in cache:
        cache[k] = B.scene(*k) if x["ind"] else None
    sc = cache[k]; tr = B.match(x, sc) if sc else None
    lv = B.levels(x, tr, sc) if tr else None
    rows.append((x, tr, sc, lv))
    print(time.strftime("%m-%d %H:%M", time.gmtime(x["at"])), x["sym"], x["tf"], x["side"], x["price"], x["code"], x["kind"], "| engine:", tr and (tr.get("ec"), tr.get("xc")), lv)
want = [("LINK", "L"), ("ADA", "MKLx"), ("SOL", "MKS"), ("AVAX", "Lh"), ("LINK", "Lb")]
sel = [next((r for r in rows if r[0]["sym"] == s and r[0]["code"] == c), None) for s, c in want]
sel[3] = (sel[3][0], None, None, None)
def go(i):
    r = sel[i]
    if not r: return
    x, tr, sc, lv = r; t0 = time.time()
    n = f"{i+1}-{x['sym']}-{x['tf']}-{x['code']}"
    open(f"out/{n}.txt", "w").write(B.words(x, tr, lv))
    try:
        open(f"out/{n}.jpg", "wb").write(B.picture(x, tr, sc, lv)); print(n, "ok", round(time.time() - t0, 1), "s")
    except Exception: print(n, "FAILED"); traceback.print_exc()
with ThreadPoolExecutor(2) as ex: list(ex.map(go, range(len(sel))))
