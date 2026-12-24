# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: the published trades of the four strategies, as the engine gives them (outputs only)
import sys, time, json, collections, requests
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts")
import bot_signals as B
IND = ["kurdistan-omid-d-mokri", "kurdistan-roj-rsi", "kurdistani-mokri-strategy", "kurdistan-roj"]
def one(k):
    i, s, tf = k
    for n in range(2):
        try:
            r = requests.get(B.ENGINES[0] + "scene/" + i, params={"s": s, "tf": tf}, headers=dict(B.UA, origin=B.SITE), timeout=25)
            if r.status_code == 404: return k, 404
            if r.ok: return k, r.json()
        except Exception as e: pass
        time.sleep(2)
    return k, None
K = [(i, s, tf) for i in IND for s in ("BTC", "SOL", "ADA", "TON", "BNB") for tf in ("1h", "4h", "1d", "15m")]
with ThreadPoolExecutor(4) as ex: R = dict(ex.map(one, K))
now = time.time()
for i in IND:
    c = collections.Counter(); st = collections.Counter()
    for k, j in R.items():
        if k[0] != i: continue
        st[f"{k[1]} {k[2]} {'ok' if isinstance(j, dict) else j}"] += 1
        if not isinstance(j, dict): continue
        for t in j.get("TR") or []:
            c["IN  %s | %s" % (t["ei"][:3] if t["ei"].startswith("T") else t["ei"], t.get("ec"))] += 1
            if t.get("xt"): c["OUT %s | %s" % (t.get("xi")[:3], t.get("xc"))] += 1
    print("=====", i, [q for q in st if not q.endswith("ok")])
    for q, n in c.most_common(45): print("  ", n, q)
    j = next((j for k, j in R.items() if k[0] == i and isinstance(j, dict) and any(not t.get("xt") for t in j.get("TR") or [])), None)
    k = next((k for k, q in R.items() if q is j and j), None)
    if j:
        op = [t for t in j["TR"] if not t.get("xt")]; e = op[-1]["et"]
        print("OPEN", k, json.dumps(op[-3:], ensure_ascii=False))
        print("  lines from entry on", [(g["x1"] - e, g["y1"], g["y2"], g.get("w"), g.get("c")) for g in j["G"] if g["x1"] >= e - 5 * B.SEC[k[2]]][-14:])
        print("  labels from entry on", [(l.get("x", 0) - e, l.get("y"), str(l.get("tx"))[:60]) for l in j["L"] if l.get("x", 0) >= e - 5 * B.SEC[k[2]]][-16:])
        for t in j.get("T") or []: print("  table", str([c.get("tx") for c in t.get("cells", [])])[:900])
