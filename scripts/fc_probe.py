"""Author: Omid Dabbaghchi Mokri. Lists the forecast pool; sends nothing."""
import os, sys, json
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import requests
import bot_forecast as F
now = datetime.now(timezone.utc)
lo, hi = now + timedelta(days=20), now + timedelta(days=400)
rows = []
for off in range(0, 1600, 100):
    r = requests.get("https://gamma-api.polymarket.com/events", headers=F.UA, timeout=40, params={"active": "true", "closed": "false", "archived": "false", "order": "volume", "ascending": "false", "limit": 100, "offset": off, "end_date_min": lo.isoformat(), "end_date_max": hi.isoformat()})
    evs = r.json() if r.ok else []
    if not evs:
        print("stop", off, r.status_code, r.text[:100]); break
    for ev in evs:
        tags = [t.get("label", "") for t in ev.get("tags") or []]
        if {"Sports", "Esports", "Games"} & set(tags): continue
        ms = []
        for m in ev.get("markets") or []:
            o, p = F._jl(m.get("outcomes")), F._jl(m.get("outcomePrices"))
            if m.get("closed") or len(o) != 2 or o[0].lower() != "yes" or len(p) != 2: continue
            v = float(m.get("volumeNum") or 0)
            if v < 20000: continue
            ms.append((v, float(p[0]), m.get("question"), (m.get("endDate") or "")[:10], m.get("bestBid"), m.get("bestAsk")))
        ms.sort(reverse=True)
        y = [m for m in ms if .51 <= m[1] <= .96]
        n = [m for m in ms if .04 <= m[1] <= .49]
        rows.append((ev.get("id"), ev.get("title"), tags, len(ms), y[:2], n[:1]))
print(len(rows), "events; yes>50:", sum(1 for r in rows if r[4]), "only no>50:", sum(1 for r in rows if not r[4] and r[5]))
for r in rows:
    if r[4]: print("Y", r[0], "|", r[1], "|", ",".join(r[2][:7]), "|", [(int(m[0]/1000), m[1], m[2][:90], m[3], m[4], m[5]) for m in r[4]])
for r in [r for r in rows if not r[4] and r[5]][:120]:
    print("N", r[0], "|", ",".join(r[2][:4]), "|", [(int(m[0]/1000), m[1], m[2][:90], m[3]) for m in r[5]])
