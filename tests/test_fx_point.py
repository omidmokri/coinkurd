# Author: Omid Dabbaghchi Mokri
"""scripts/fx_ohlc.py: the decimal point of a pair is read against the reference rate of the same day, and a store that
has it wrong is put right; scripts/last_prices.py never lists a price far from the reference; scripts/domstore.py fills
the days a frozen source lacks only from one that agrees with it."""
import json, os, sys, tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, "scripts"))
import domstore, fx_ohlc as fx, last_prices as lp  # noqa: E402

bad = 0


def ok(name, cond, extra=""):
    global bad
    print("PASS" if cond else "FAIL", name, extra); bad += not cond


R = tempfile.mkdtemp(); fx.OUT, fx.REF = os.path.join(R, "fxo"), os.path.join(R, "fx")


def put(p, v):
    p = os.path.join(R, p); os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(v, open(p, "w"))


D, T0 = 86400, 1546300800                                                     # Jan 1 2019
put("fx/TRY.json", {"from": "2019-01-01", "v": [5.3 * (50 / 5.3) ** (i / 2900) for i in range(2901)]})
put("fx/EUR.json", {"from": "2019-01-01", "v": [0.9] * 2901})
ok("a price of 2019 is read against the rate of 2019", fx.scale("USDTRY", 528000, T0 + D) == 1e5)
ok("a price of today against the rate of today", fx.scale("USDTRY", 5160000, T0 + 2900 * D) == 1e5)
ok("a pair quoted with other decimals is still found", fx.scale("USDTRY", 51600, T0 + 2900 * D) == 1e3)
ok("yen and metals as before", fx.scale("USDJPY", 161745, T0) == 1e3 and fx.scale("XAUUSD", 3636080, T0) == 1e3)
for tf, a in (("1h", 1), ("1d", 1), ("15m", 1)):
    put(f"fxo/USDTRY/{tf}/a.json", [[T0 + D, 52.8, 53, 52.7, 52.9, 9]])
    put(f"fxo/USDTRY/{tf}/b.json", [[T0 + 2900 * D, 50.1, 50.4, 50, 50.2, 9], [T0 + 2901 * D, 501, 504, 500, 502, 9]])
    put(f"fxo/EURUSD/{tf}/a.json", [[T0 + D, 1.1, 1.2, 1.0, 1.11, 9]])
f = {"pt": 1e4}
ok("a store ten times too high is put right, row by row", fx.repair("USDTRY", f) and "pt" not in f and
   [r[4] for r in fx.rows_all("USDTRY", "1h")] == [5.29, 50.2, 50.2], fx.rows_all("USDTRY", "1h"))
ok("a second look changes nothing, and a right pair is left alone", not fx.repair("USDTRY", f) and not fx.repair("EURUSD", {}))
real = json.load(open(os.path.join(HERE, "data", "fxo", "index.json")))["s"]
fx.OUT, fx.REF = os.path.join(HERE, "data", "fxo"), os.path.join(HERE, "data", "fx")
fx.REFS.clear()
wrong = [p for p in real for tf in ("1d", "15m") for r in fx.rows_all(p, tf) if fx.off(p, r[4], r[0])]
ok("the site's own store: every stored day and quarter has its point in the right place", not wrong, sorted(set(wrong)))


def refused(pair, c):
    try: lp.sane(pair, [1, c, c, c, c]); return False
    except ValueError: return True


ok("the price list refuses a price ten times off and keeps a right one", refused("USDTRY", 516.1) and not refused("USDTRY", 51.6) and not refused("XAUUSD", 3636))
days = [(T0 + i * D, 100.0 + i) for i in range(20)]
domstore.second = lambda k: {T0 + i * D: 100.2 + i for i in range(10, 25)}
g = domstore.fill_gap("HRATE", days)
ok("the days a frozen source lacks come from a second one that agrees", len(g) == 25 and g[19] == days[19] and g[-1] == (T0 + 24 * D, 124.2))
domstore.second = lambda k: {T0 + i * D: (100 + i) * 1.08 for i in range(10, 25)}
ok("one that counts otherwise is not mixed in", domstore.fill_gap("HRATE", days) == days and domstore.fill_gap("MIREV", days) == days)
sys.exit(1 if bad else 0)
