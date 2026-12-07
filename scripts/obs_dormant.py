#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dormant-coin watch for the Observatory — old bitcoin waking up.

What it answers: how much bitcoin that had not moved for years is moving now, how that compares with a normal
day, and which vintages it comes from. Coins that sat still for a decade and then move are the clearest signal
of an old holder acting, so a day far above the usual level is worth seeing on its own page.

Source: bitview.space, the free public instance of the Bitcoin Research Kit (open source, MIT, no key, no
account), which reads every block of the chain itself. The same source already behind data/obs/age_btc.json
and the vintage page of data/obs/rare/.

Measures kept, one value per UTC day (the day still running is never kept):
  destroyed      coin-days destroyed: for every coin spent that day, how many days it had sat still, added up.
                 This is the standard measure of old money moving; one coin that sat ten years counts 3,650.
  old_share      the share of those coin-days that came from coins created before a cut-off year — how much of
                 today's movement is genuinely old money rather than yesterday's change.
  by_vintage     the same, split by the year each coin was created, so a page can show which era is moving.

Nothing here is estimated. A day whose inputs cannot be read is not written: the last good file stays and the
reason is printed. The source is asked at most every few hours.

Writes  data/obs/dormant.json      daily columns + the chart's own description
        data/obs/dormant_now.json  the latest closed day and how it compares with the year behind it

CATALOGUE: this module can also print what the source offers (BRK has ~62,000 series and no published index of
the cohort names). Run with --probe, or set OBS_DORMANT_PROBE=1, and it prints the matching series names and
exits without writing. That is how the cohort names below were chosen; it is not run in normal operation.

Self-test: python3 tests/test_obs_dormant.py
"""
import json
import os
import sys
import time
from datetime import date, datetime, timedelta, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OBS = os.path.join(ROOT, "data", "obs")
BRK = "https://bitview.space/api"
BRK_DAY0 = date(2009, 1, 1)
UA = {"User-Agent": "entekhab.net/1.0 (+https://entekhab.net)"}
EVERY = 6 * 3600
TIMEOUT = 40

PROBE_QUERIES = [
    "coindays destroyed",
    "spent output age",
    "utxo age sent",
    "age over 10y",
    "vintage coindays",
    "destroyed sum 24h",
]


def now_utc():
    return datetime.now(timezone.utc)


def get(url, params=None):
    r = requests.get(url, params=params, headers=UA, timeout=TIMEOUT)
    r.raise_for_status()
    return r.json()


def probe():
    """Print what the source actually offers, so the cohort names here are chosen from the catalogue, not guessed."""
    for q in PROBE_QUERIES:
        print(f"\n=== search: {q}")
        try:
            j = get(f"{BRK}/series/search", {"q": q})
        except Exception as exc:
            print("   failed:", exc)
            continue
        items = j if isinstance(j, list) else (j.get("results") or j.get("series") or j.get("data") or [])
        if isinstance(items, dict):
            items = list(items.keys())
        print(f"   {len(items)} hits")
        for it in items[:40]:
            name = it if isinstance(it, str) else (it.get("name") or it.get("id") or it.get("series") or "")
            desc = "" if isinstance(it, str) else (it.get("description") or "")
            print(f"   - {name}  {desc[:70]}")
    print("\n=== one day of a known series (shape check)")
    for name in ("coindays_destroyed_sum_24h", "vintage_2011_coindays_destroyed_sum_24h"):
        try:
            v = get(f"{BRK}/series/{name}/day1", {"start": -3})
            print(f"   {name}: {str(v)[:200]}")
        except Exception as exc:
            print(f"   {name}: failed: {exc}")


def main():
    if "--probe" in sys.argv or os.environ.get("OBS_DORMANT_PROBE"):
        probe()
        return 0
    print("obs_dormant: nothing written yet — the cohort names are still being chosen from the catalogue "
          "(run with --probe to print it). No file is touched until a measure can be read in full.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
