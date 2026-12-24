# -*- coding: utf-8 -*-
# Omid Dabbaghchi Mokri: reads what the engine publishes for the markets of the stored alerts (outputs only)
import json, requests, collections
S = "https://77-216-236-152.sslip.io/v1/"
O = {"origin": "https://entekhab.net", "User-Agent": "entekhab-signals-preview"}
al = requests.get("https://entekhab-tv.omid-mokri.workers.dev/alerts?limit=200", timeout=20).json()
json.dump(al, open("out/alerts.json", "w"), ensure_ascii=False)
def times(x):
    t = [x[0]]
    for d in x[2:]: t.append(t[-1] + d * x[1])
    return t
from datetime import datetime, timezone
f = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%m-%d %H:%M") if t else "-"
for sym, tf in [("LINK", "4h"), ("ADA", "1h"), ("ADA", "4h"), ("ETH", "4h"), ("SOL", "1h"), ("AVAX", "1h")]:
    r = requests.get(S + "scene/kurdistan-roj", params={"s": sym, "tf": tf}, headers=O, timeout=40)
    print("=====", sym, tf, r.status_code, len(r.content))
    if not r.ok: print(r.text[:200]); continue
    j = r.json(); T = times(j["x"])
    print("keys", {k: (len(v) if hasattr(v, "__len__") else v) for k, v in j.items()}, "bars", len(T), f(T[0]), f(T[-1]))
    print("d", json.dumps(j["d"], ensure_ascii=False)[:600])
    if sym in ("LINK",): print("TR sample", json.dumps(j.get("TR", [])[-2:], ensure_ascii=False))
    for t in j.get("TR", [])[-16:]:
        print("  tr", t.get("ei"), t.get("q"), f(t.get("et")), t.get("ep"), "->", t.get("xi"), f(t.get("xt")), t.get("xp"))
    if (sym, tf) in (("LINK", "4h"), ("ADA", "1h")):
        print("inputs", json.dumps(j.get("in") or j["d"].get("in"), ensure_ascii=False)[:300])
        for p in j["p"]:
            q = {k: v for k, v in p.items() if not isinstance(v, (list, dict))}
            vals = p.get("v") or p.get("y") or []
            print("  plot", json.dumps(q, ensure_ascii=False)[:200], [k for k in p if isinstance(p[k], (list, dict))], str(vals[-4:])[:120])
        for l in j.get("L", [])[-40:]:
            print("  label", json.dumps(l, ensure_ascii=False)[:420])
        for l in j.get("G", [])[-30:]:
            print("  line", json.dumps(l, ensure_ascii=False)[:200])
        for t in j.get("T", []):
            print("  table", [c.get("tx") for c in t.get("cells", [])])
