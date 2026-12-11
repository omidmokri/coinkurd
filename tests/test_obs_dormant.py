#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Self-test for scripts/obs_dormant.py — the dormant-coin page's data.

No network: the source is replaced by a fake that answers the cohort names the real one answers, so the test
checks the arithmetic, the band wiring, the "day still running is kept apart" rule, and the refusal to write
anything when a cohort is missing.
"""
import json
import os
import sys
import tempfile
from datetime import date, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import obs_dormant as M  # noqa: E402

FAILED = []


def check(name, cond):
    print(("  ✓ " if cond else "  ✗ ") + name)
    if not cond:
        FAILED.append(name)


TODAY = date(2026, 12, 7)
N = (TODAY - M.DAY0).days + 1
I0 = (M.START - M.DAY0).days


class Fake:
    """Answers only the names BRK really has, so a typo in the script fails the test."""

    def __init__(self, drop=(), with_btc=True):
        self.drop = set(drop)
        self.with_btc = with_btc
        self.asked = []

    def __call__(self, name):
        self.asked.append(name)
        if name in self.drop:
            return None
        for c, _ in [(c, 0) for _, cs in M.BANDS for c in cs]:
            pass
        cohorts = [c for _, cs in M.BANDS for c in cs]
        for c in cohorts:
            if name == c + "_spent_utxo_count_sum_24h":
                vals = [float(cohorts.index(c) + 1)] * (N - I0)
                return I0, vals
            if self.with_btc and name == c + "_transfer_volume_sum_24h":
                return I0, [10.0] * (N - I0)
        return None


def run():
    print("obs_dormant")
    M.now_utc = lambda: __import__("datetime").datetime(2026, 12, 7, 12, 0, tzinfo=__import__("datetime").timezone.utc)

    # 1. a normal build
    f = Fake()
    M.series = f
    doc, now = M.build()
    check("every band is present", sorted(doc["cols"]) == sorted(k for k, _ in M.BANDS))
    check("history starts at 2013-01-01", doc["t0"] == "2013-01-01")
    check("one value per day since then", all(len(v) == N - I0 for v in doc["cols"].values()))
    # 7–10y is two cohorts (1 + 2), the rest one each (3, 4, 5)
    check("bands add their own cohorts only", doc["cols"]["b7_10"][0] == 3.0 and doc["cols"]["b10_12"][0] == 3.0)
    check("the running day is kept apart", now["running"]["date"] == "2026-12-07")
    check("the closed day is yesterday", now["closed"]["date"] == "2026-12-06")
    check("the peak is never the closed day", now["peak"]["date"] < now["closed"]["date"])
    check("a year's mean is reported", isinstance(now["mean_year"], float))
    check("the series actually used are recorded", "count" in doc["series_used"]
          and all(v.endswith("_spent_utxo_count_sum_24h") for v in doc["series_used"]["count"].values()))
    check("bitcoin amounts come through when offered", doc["btc"] and "b15" in doc["btc"])
    check("every language has the page's words", all(lg in doc["text"] for lg in ("fa", "ckb", "ar", "en")))
    check("each language names all four bands",
          all(all(k in doc["text"][lg] for k, _ in M.BANDS) for lg in doc["text"]))
    check("nothing is advice", all("advice" in doc["text"]["en"]["edu"] for _ in [0]))

    # 2. amounts missing: the page still builds, without them
    f2 = Fake(with_btc=False)
    M.series = f2
    doc2, _ = M.build()
    check("a missing amount series does not stop the page", doc2["btc"] is None and doc2["cols"])

    # 3. a missing cohort must stop everything rather than publish a short band
    f3 = Fake(drop={"age_8y_to_10y_spent_utxo_count_sum_24h", "age_8y_to_10y_spent_utxo_count"})
    M.series = f3
    try:
        M.build()
        check("a missing cohort stops the build", False)
    except RuntimeError as e:
        check("a missing cohort stops the build", "b7_10" in str(e))

    # 4. main() writes nothing when the source fails
    with tempfile.TemporaryDirectory() as d:
        M.OBS, M.OUT, M.OUT_NOW = d, os.path.join(d, "a.json"), os.path.join(d, "b.json")
        M.series = lambda name: None
        os.environ["OBS_DORMANT_FORCE"] = "1"
        M.main()
        check("a dead source writes no file", not os.path.exists(M.OUT))

        # 5. a good run writes both files and they parse
        M.series = Fake()
        M.main()
        ok = os.path.exists(M.OUT) and os.path.exists(M.OUT_NOW)
        if ok:
            json.load(open(M.OUT, encoding="utf-8"))
            j = json.load(open(M.OUT_NOW, encoding="utf-8"))
            ok = j["closed"]["total"] == 15.0          # 1+2+3+4+5 across the four bands
        check("a good run writes both files with the right totals", ok)
        del os.environ["OBS_DORMANT_FORCE"]

    print(f"\nobs_dormant: {len(FAILED)} failures")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(run())
