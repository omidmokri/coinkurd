# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: what the engine publishes about open and closed trades (outputs only)
import json, requests, collections, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
S = "https://77-216-236-152.sslip.io/v1/"
O = {"origin": "https://entekhab.net", "User-Agent": "entekhab-signals-preview"}
f = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%m-%d %H:%M") if t else "-"
def times(x):
    t = [x[0]]
    for d in x[2:]: t.append(t[-1] + d * x[1])
    return t
SY = "BTC ETH SOL BNB XRP ADA DOGE AVAX LINK TON DOT TRX LTC BCH NEAR UNI ATOM APT SUI ARB".split()
def one(a):
    s, tf = a
    for i in range(2):
        try:
            r = requests.get(S + "scene/kurdistan-roj", params={"s": s, "tf": tf}, headers=O, timeout=40)
            if r.ok: return a, r.json()
            time.sleep(20)
        except Exception as e: err = e
    return a, None
with ThreadPoolExecutor(6) as ex: R = list(ex.map(one, [(s, t) for t in ("1h", "4h", "1d") for s in SY]))
ec, xc, ids = collections.Counter(), collections.Counter(), collections.Counter()
for a, j in R:
    if not j: print("no scene", a); continue
    T = times(j["x"])
    for t in j.get("TR", []):
        ids[(t["ei"], t.get("xi"))] += 1; ec[(t["ei"], t.get("ec"))] += 1; xc[(t.get("xi"), t.get("xc"))] += 1
    op = [t for t in j.get("TR", []) if not t.get("xt")]
    print(a, f(T[-1]), "trades", len(j.get("TR", [])), "open", len(op))
    for t in op:
        print("  OPEN", json.dumps(t, ensure_ascii=False), f(t["et"]))
    if op:
        e = op[0]["et"]
        for l in j.get("L", []):
            if l["x"] >= e - 86400 * 2: print("   label", f(l["x"]), l["y"], repr(l["tx"]), "|", l.get("tt"))
        for l in j.get("G", []):
            if l["x2"] >= e: print("   line", f(l["x1"]), l["y1"], f(l["x2"]), l["y2"], l["c"], l["st"], l["w"])
        for b in j.get("B", []): print("   box", json.dumps(b, ensure_ascii=False)[:260])
        for t in j.get("T", []): print("   table", [c.get("tx") for c in t.get("cells", [])], [c.get("tt") for c in t.get("cells", []) if c.get("tt")][:12])
print("IDS"); [print("  ", k, v) for k, v in ids.most_common()]
print("EC"); [print("  ", k, v) for k, v in ec.most_common(60)]
print("XC"); [print("  ", k, v) for k, v in xc.most_common(60)]
j = next(j for a, j in R if j)
for x in j["in"]: print("IN", x["id"], x.get("g"), "|", x.get("t"), "=", x.get("v"), "|", (x.get("tt") or "").replace("\n", " ")[:260])
