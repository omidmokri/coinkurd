# Omid Dabbaghchi Mokri: is the engine giving fresh results, and did an open posted trade pass its stop (nothing is sent)
import sys, time, os, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
for i in (B.RSI, B.MOKRI, B.ROJ):
    for s, tf in (("ETH","4h"),("BTC","1h"),("BTC","15m"),("DOGE","1h"),("LINK","4h")):
        for base in ("https://77-216-236-152.sslip.io", "https://sig.entekhab.net"):
            try:
                r = requests.get(f"{base}/v1/scene/{i}", params={"s": s, "tf": tf}, timeout=40, headers=B.UA); d = r.json()
                sc = d.get("sc") or d
                op = [(t.get("ei"), t.get("ep"), time.strftime("%d %H:%M", time.gmtime(t["et"]))) for t in sc.get("TR") or [] if not t.get("xt")]
                print(i, s, tf, base[8:20], r.status_code, {k: v for k, v in d.items() if not isinstance(v, (list, dict))} , "open", op)
            except Exception as ex: print(i, s, tf, base[8:20], "ERR", str(ex)[:150])
for tf in ("4h", "1h"):
    k = requests.get("https://data-api.binance.vision/api/v3/klines", params={"symbol": "ETHUSDT", "interval": tf, "limit": 14}, timeout=20).json()
    for q in k: print("ETH", tf, time.strftime("%d %H:%M", time.gmtime(q[0]/1000)), *q[1:5])
al = requests.get(B.FEED, params={"limit": 200}, headers=B.UA, timeout=20).json()["alerts"]
print("alerts", len(al), "newest", time.strftime("%d %H:%M", time.gmtime(max(a["at"] for a in al)/1000)))
