# Omid Dabbaghchi Mokri: the missed 4-hour signals played again, the bot before the correction and after it (nothing is sent)
import sys, os, time, requests, types, importlib, calendar
sys.path.insert(0, "scripts"); import bot_signals as NEW, bot_before as OLD
os.makedirs("out", exist_ok=True); f = lambda t: time.strftime("%m-%d %H:%M", time.gmtime(t)); at = lambda s: calendar.timegm(time.strptime("2026-" + s, "%Y-%m-%d %H:%M"))
def cut(sc, last, run, tf):                 # the picture as a long run on closed candles left it: nothing after its last candle
    t = NEW.times(sc["x"]); n = t.index(last); end = last + NEW.SEC[tf]
    TR = [dict(q, **({} if q.get("xt") and q["xt"] < end else {"xt": None, "xp": None})) for q in sc["TR"] if q["et"] < end]
    return dict(sc, x=sc["x"][:n + 2], TR=TR, etag=f'"s{run}-1"')
for ind, s, tf, close, looks in ((NEW.RSI, "DOGE", "4h", "12-25 20:00", 26), (NEW.RSI, "LINK", "4h", "12-25 20:00", 26), (NEW.RSI, "XRP", "4h", "12-26 16:00", 7), (NEW.RSI, "BTC", "15m", "12-25 13:15", 2)):
    c, sec = at(close), NEW.SEC[tf]; r = requests.get(NEW.ENGINES[0] + "scene/" + ind, params={"s": s, "tf": tf}, headers=NEW.UA, timeout=40); sc = r.json()
    for name, B in (("before", OLD), ("after", NEW)):
        got = []; d = types.SimpleNamespace(d={"new": [], "sent": {}, "on": {}}, jobs={}, offer=lambda xs, now: got.extend((f(now), x["id"]) for x in xs if x["kind"] == "entry" and x["at"] == c and now - x["at"] <= min(6 * 3600, 2 * sec)))
        S = B.Scan(d); S.keys = [(ind, s, tf)]; pic = cut(sc, c - sec, c + 600, tf)
        now = c + 660
        while now < c + looks * 3600 / (1 if tf != "15m" else 4): S.round(now, get=lambda *k: pic); now += 60    # quiet looks keep the same picture
        print(s, tf, "closed", close, name + ":", "offered first at " + got[0][0] if got else "never offered")
d = requests.get(NEW.ENGINES[0] + "state", headers=NEW.UA, timeout=20).json()["deep"]; print(d["checked"], d["look"])
