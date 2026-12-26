# Author: Omid Dabbaghchi Mokri. A dry run of the two Instagram posts through the bot's own path; pushes and posts nothing
import sys, os, json, shutil, traceback
sys.path.insert(0, "scripts")
from datetime import datetime, timedelta, timezone
import bot_instagram as B, album as A, daily_find as F, macro_night as N
B.push = lambda *a, **k: (_ for _ in ()).throw(SystemExit("a push in a dry run"))
O = "/tmp/o"; U = timezone.utc; now = datetime.now(U)
print("switches", B.DAILY_APPROVED, B.NIGHT_APPROVED, "slot", B.DAILY_AT)
def day(name, t, due=None):
    h = f"{O}/{name}-home"; os.makedirs(h + "/bot", exist_ok=True)
    if due: B.DAILY_AT = due
    r = B.daily(h, t); print(name, t.isoformat(), "→", r)
    p = h + "/bot/pending-daily"
    if os.path.exists(p):
        e = json.load(open(p + "/edition.json")); print(json.dumps({k: e[k] for k in ("key", "slot", "approved")}), len(e["files"])); print(e["caption"], "\n----")
        shutil.move(p, f"{O}/{name}")
    print(open(h + "/bot/daily_last.json").read() if os.path.exists(h + "/bot/daily_last.json") else "no memory file"); shutil.rmtree(h)
B.CFG["daily"] = F.make
print("rested, in order:", F.queue(now, []))
day("tip", now, (now.hour, now.minute))
B.DAILY_AT = (5, 30)
print("=== nights: the hours of the three evenings, and an ordinary day")
for d in ("2027-01-08", "2027-01-13", "2027-01-27", "2027-01-09"):
    t = datetime.fromisoformat(d + "T05:30:00+00:00"); print(d, B.tonight(t) and B.tonight(t)[0].isoformat())
try: N.make(datetime(2027, 1, 8, 18, 20, tzinfo=U))
except Exception as ex: print("8 Jan without figures:", type(ex).__name__, ex)
# the last real releases, with Binance's own candles of those evenings
D = A.site("day_types")
def past(t):
    def k(sym, tf, n):
        rows = A.binance("/api/v3/klines", {"symbol": sym + "USDT", "interval": tf, "limit": n, "endTime": int(t.timestamp() * 1000)})
        return [{"t": int(r[0]), "o": float(r[1]), "h": float(r[2]), "l": float(r[3]), "c": float(r[4]), "v": float(r[7])} for r in rows]
    return k
real = A.klines
for kind in ("nfp", "cpi", "fomc"):
    d = [x for x in D["days"][kind] if x < "2026-12-26"][-1]; N.DAYS = (d,)
    t = N.slot(datetime.fromisoformat(d + "T12:00:00+00:00")) - timedelta(minutes=9); A.klines = past(t)
    try: day(kind, t)
    except Exception: traceback.print_exc()
A.klines = real
