# Omid Dabbaghchi Mokri: what the live site serves, and the trade behind message 288703
import sys, time, requests
sys.path.insert(0, "scripts"); import bot_signals as B
h = requests.get(B.SITE + "/market/").text; print("live", h.count("ours.js?v=23"), h.count("pine.js?v=18"))
sc = B.scene(B.RSI, "DOGE", "1h"); print([t for t in sc["TR"] if t["et"] > time.time() - 86400])
for t in sc["T"]: print([c.get("tx") for c in t["cells"]])
k = requests.get(B.BINANCE[0] + "/api/v3/klines", params={"symbol": "DOGEUSDT", "interval": "1h", "limit": 4}).json(); print([(time.strftime("%H:%M", time.gmtime(q[0] / 1000)), q[1:5]) for q in k])
