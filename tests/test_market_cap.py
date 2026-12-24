"""The whole market's 24-hour change (scripts/market.py).  Author: Omid Dabbaghchi Mokri.  Run: python tests/test_market_cap.py"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from market import cap_change_24h as f  # noqa: E402

D = 86400
assert f(110, D, [{"t": 0, "mcap": 100}], -3) == 10.0                                   # a planted +10%
assert f(100, D, [{"t": 0, "mcap": 100}], -3) == 0.0                                    # nothing moved, whatever is reported
assert f(110, D, [{"t": -5000, "mcap": 50}, {"t": 600, "mcap": 100}], -3) == 10.0       # the nearest record counts
assert f(110, D, [{"t": 7201, "mcap": 100}], -3) == -3                                  # nothing near a day ago: as reported
assert f(110, D, None, None) == 0 and f(110, D, [{"t": 0}], 1.234) == 1.23
h = json.load(open(os.path.join(ROOT, "data", "flows.json"), encoding="utf-8"))["dominance"]
print("last record, real data:", f(h[-1]["mcap"], h[-1]["t"], h, None), "%")
print("ok")
