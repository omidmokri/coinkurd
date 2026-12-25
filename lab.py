# Omid Dabbaghchi Mokri: what the engine gives for Eagle on the day and the week, and the newest trades of Mokri Strategy (nothing is sent)
import sys, time, os, json, requests, collections
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time()
T = lambda t: time.strftime("%y-%m-%d %H:%M", time.gmtime(t))
g = lambda i, s, tf: requests.get(B.ENGINES[0] + "scene/" + i, params={"s": s, "tf": tf}, timeout=25, headers=dict(B.UA, origin=B.SITE))
for s, tf in (("BTC", "1d"), ("BTC", "1w"), ("ETH", "1d"), ("TRX", "1d"), ("TRX", "1w"), ("ETHUSDT", "1w")):
    r = g("kurdistan-eagle-v2", s, tf); d = r.json()
    print("==", s, tf, r.status_code, {k: (len(v) if isinstance(v, (list, dict)) else v) for k, v in d.items()})
    if "x" in d:
        print("  last candles", [T(t) for t in B.times(d["x"])[-3:]])
        for k, v in d.items():
            if isinstance(v, list) and v and k not in ("x",): print("  ", k, json.dumps(v[-1], ensure_ascii=False)[:260])
            if isinstance(v, dict): print("  ", k, json.dumps(v, ensure_ascii=False)[:260])
        if s == "BTC": json.dump(d, open(f"out/eagle-{tf}.json", "w"), ensure_ascii=False)
r = requests.get("https://api.coingecko.com/api/v3/coins/markets", params={"vs_currency": "usd", "order": "market_cap_desc", "per_page": 45}, timeout=20, headers=B.UA)
bi = {q["symbol"] for q in requests.get(B.BINANCE[0] + "/api/v3/exchangeInfo", params={"permissions": "SPOT"}, timeout=40).json()["symbols"] if q["status"] == "TRADING"}
print("CAP", r.status_code, [(q["symbol"].upper(), q["name"], round(q["market_cap"] / 1e9, 1), q["symbol"].upper() + "USDT" in bi) for q in r.json()] if r.ok else r.text[:200])
for i in (B.MOKRI, B.ROJ, B.RSI):
    for s in B.COINS:
        for tf in ("15m", "1h", "4h", "1d"):
            if s == "TON": continue
            try: d = g(i, s, tf).json()
            except Exception as e: print(i, s, tf, str(e)[:60]); continue
            tr = [t for t in d.get("TR") or [] if t["et"] > now - 40 * B.SEC[tf] or (t.get("xt") or 0) > now - 40 * B.SEC[tf]]
            if tr: print("TR", i, s, tf, "run to", T(d["a"]), [(t["ei"], T(t["et"]), t["ep"], t.get("xi"), t.get("xc"), t.get("xt") and T(t["xt"])) for t in tr][-4:])
