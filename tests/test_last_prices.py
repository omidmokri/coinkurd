# Author: Omid Dabbaghchi Mokri
"""scripts/last_prices.py on a small store made here: right numbers, right times, broken files passed over."""
import json, os, shutil, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = tempfile.mkdtemp(); D = os.path.join(R, "data"); bad = 0


def ok(name, cond, extra=""):
    global bad
    print("PASS" if cond else "FAIL", name, extra); bad += not cond


def put(path, v):
    p = os.path.join(D, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f: f.write(v if isinstance(v, str) else json.dumps(v))


def run():
    r = subprocess.run([sys.executable, os.path.join(HERE, "scripts", "last_prices.py")], env=dict(os.environ, EK_ROOT=R), capture_output=True, text=True)
    try: return r.returncode, json.load(open(os.path.join(D, "last.json")))["p"]
    except (OSError, ValueError): return r.returncode, None


code, p = run()
ok("no files at all: an error, and no empty file is written", code == 1 and p is None)
# Thursday Dec 24 2026, 21:45 UTC is 16:45 in New York (the forex day of the 24th); 22:00 belongs to the 25th
t = 1798148700
put("fxo/index.json", {"s": {"XAUUSD": {}, "EURUSD": {}, "GBPUSD": {}}})
put("fxo/XAUUSD/15m/2026-12-21.json", [[t - 900, 10, 12, 9, 11, 1], [t, 11, 13, 10, 12, 1]])
put("fxo/XAUUSD/1d/2026.json", [[1797984000, 1, 9, 1, 8, 1], [1798070400, 8, 13, 7, 12, 1]])
put("fxo/EURUSD/15m/a.json", "[[1798148700, 1.0, 1.1")                                        # half a file
put("fxo/EURUSD/1h/2026-12.json", [[t - 6300, 1.0, 1.2, 0.9, 1.1, 1]])
put("fxo/GBPUSD/15m/a.json", [])                                                              # an empty one
put("fx/latest.json", {"at": "2026-12-25T10:00:00+00:00", "from": "2026-12-22", "r": {"CNY": ["ecb", 7.0, 7.2, 7.2072, 7.1928]}})
put("fx/USDT.json", {"from": "2026-12-21", "v": [1, 1, 1, 1.001, 0.999]})
put("ohlc/index.json", {"s": {"BTC_PERP": {}}})
put("ohlc/BTC_PERP/1h/2026-12.json", [[1798110000, 5, 6, 4, 5, 1], [1798146000, 5, 9, 5, 7, 1]])
put("ohlc/BTC_PERP/1d/2026.json", [[1797984000, 1, 5, 1, 4, 1]])
put("iran_daily.json", {"updated_at": "2026-12-25T09:00:00+00:00", "series": {"USD": {"2026-12-24": 100, "2026-12-25": 110}}})
put("funds/GFX.json", {"bars": [[20710, 1, 1, 1, 50], [20711, 1, 1, 1, 55]]})
put("funds/GFY.json", {"bars": []})
code, p = run()
ok("gold: the last quarter, the forex day before it", p["FX_XAUUSD"] == [t + 900, 12, 8, 13, 9], p.get("FX_XAUUSD"))
ok("half a file is passed over: the hour is used", p["FX_EURUSD"][:2] == [t - 6300 + 3600, 1.1], p.get("FX_EURUSD"))
ok("a market with an empty store has no row", "FX_GBPUSD" not in p)
ok("yuan: the last day the rate really changed, not the holidays after it", p["FX_USDCNY"][0] == 1798070400 and abs(p["FX_USDCNY"][1] - 7.2) < 1e-6 and p["FX_USDCNY"][2] == 7.0, p.get("FX_USDCNY"))
ok("a perpetual: the last hour against the day before", p["BTC_PERP"] == [1798149600, 7, 4, 9, 4] or p["BTC_PERP"][:3] == [1798149600, 7, 4], p.get("BTC_PERP"))
ok("toman: the last close, at the time the file was made", p["IR_USD"] == [1798189200, 110, 100, 110, 100], p.get("IR_USD"))
ok("a fund: day numbers become seconds; an empty fund has no row", p["IR_GFX"][:3] == [20712 * 86400, 55, 50] and "IR_GFY" not in p, p.get("IR_GFX"))
ok("no price from the future", all(v[0] <= time.time() + 3600 for v in p.values()))
shutil.rmtree(R); sys.exit(1 if bad else 0)
