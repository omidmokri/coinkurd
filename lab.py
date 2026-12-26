# Omid Dabbaghchi Mokri: gold on the engine: candles, tables, codes; the reader's etag (nothing is sent)
import sys, os, json, time, requests, collections
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); U = B.ENGINES[0]; T = lambda t: time.strftime("%a %m-%d %H:%M", time.gmtime(t))
for tf in ("15m", "1h", "4h", "1d", "1w"):
    r = requests.get(U + "candles", params={"s": "FX_XAUUSD", "tf": tf}, headers=dict(B.UA, origin=B.SITE), timeout=30); d = r.json(); k = d.get("k") or d.get("r") or []
    print("candles", tf, r.status_code, list(d)[:6], len(k), [(T(q[0]), q[1:7]) for q in k[-3:]])
def tab(sc): return [str(c.get("t") if isinstance(c, dict) else c)[:40] for t in (sc.get("T") or [])[:2] for c in (t.get("c") or [])][:70]
for s, tf in (("FX_XAUUSD", "1h"), ("FX_XAUUSD", "4h"), ("FX_XAUUSD", "1d"), ("BTC", "1h"), ("UNI", "4h"), ("INJ", "4h"), ("PAXG", "4h")):
    r = requests.get(U + "scene/" + B.MOKRI, params={"s": s, "tf": tf}, headers=B.UA, timeout=30); d = r.json(); tr = d.get("TR") or []
    print("\nMOKRI", s, tf, r.status_code, r.headers.get("etag"), d.get("a") and T(d["a"]), len(tr), collections.Counter(str(t["ei"]).rstrip("0123456789") + "/" + str(t.get("ec")) for t in tr).most_common(8), "keys", list(d), json.dumps(d.get("T"), ensure_ascii=False)[:1500])
    e = r.headers.get("etag")
    if e: q = requests.get(U + "scene/" + B.MOKRI, params={"s": s, "tf": tf}, headers=dict(B.UA, **{"if-none-match": e}), timeout=30); print("again", q.status_code, len(q.content))
for i in (B.RSI, B.ROJ): 
    d = requests.get(U + "scene/" + i, params={"s": "FX_XAUUSD", "tf": "4h"}, headers=B.UA, timeout=30).json(); print(i, json.dumps(d.get("T"), ensure_ascii=False)[:900])
