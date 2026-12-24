#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
# Looks over the backtest's runs: how many ran, how many gave marks, and whether the newest run of each indicator marks
# the same candles as the live indicators do. Names and counts only; no indicator code is read or shown.
import collections, json, os, sys, time, urllib.parse
O = os.environ.get("OUT_DIR", "/opt/entekhab/backtest/out")
L = os.environ.get("LIVE_DIR", "/opt/entekhab/indicators/data/res")
SEC = {"1h": 3600, "4h": 14400, "1d": 86400}

def load():
    plan = json.load(open(O + "/plan.json")); runs = []
    for l in open(O + "/runs.jsonl"):
        try: runs.append(json.loads(l))
        except ValueError: pass
    return plan, runs

def main():
    wait = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    t0 = time.time()
    while True:
        plan, runs = load()
        tf0 = next(iter(plan["span"]))
        have = {(r["id"], r["k"]) for r in runs if r["tf"] == tf0 and r["cut"] == plan["end"][tf0]}
        need = {(i, s) for i in plan["main"] if i not in (plan.get("twins") or {}) for s in plan["syms"]}
        if need <= have or time.time() - t0 > wait * 60: break
        print("waiting for the first stage: %d runs so far" % len(runs), flush=True); time.sleep(60)
    try: p = json.load(open(O + "/progress.json")); print("progress: %s %s of %s, %s a minute, about %s minutes left in this part" % (p.get("stage"), p.get("done"), p.get("total"), p.get("perMin"), p.get("minutesLeft")))
    except (OSError, ValueError): pass
    print("copies, tested once: " + (", ".join("%s = %s" % x for x in (plan.get("twins") or {}).items()) or "none"))
    print("others waiting: %d" % len(plan.get("others") or []))
    G = collections.defaultdict(list)
    for r in runs: G[(r["id"], r["tf"])].append(r)
    print("%-34s %-3s %5s %5s %5s %6s %6s  %s" % ("indicator", "tf", "runs", "error", "empty", "marked", "marks", "first marked moment · newest run against live: same/only here/only live, per coin"))
    for (i, tf), R in sorted(G.items()):
        if i not in plan["main"] and len(sys.argv) < 3: continue
        M = [r for r in R if r["s"]]; cuts = sorted(r["cut"] for r in M); out = []
        for s in plan["syms"]:
            n = next((r for r in R if r["k"] == s and r["cut"] == plan["end"][tf] and not r["e"]), None)
            if not n: out.append("-"); continue
            try: v = json.loads(json.load(open(os.path.join(L, urllib.parse.quote(s, safe="") + "~" + tf + ".json")))[i])
            except (OSError, ValueError, KeyError): out.append("?"); continue
            lo, hi = plan["end"][tf] - 900 * SEC[tf], plan["end"][tf]
            f = lambda q: {(x[0], x[1]) for x in q if lo <= x[0] < hi}
            a, b = f(n["s"]), f(v.get("s") or []); out.append("%d/%d/%d" % (len(a & b), len(a - b), len(b - a)))
        e = collections.Counter(r["e"] for r in R if r["e"])
        print("%-34s %-3s %5d %5d %5d %6d %6d  %s · %s%s" % (i[:34], tf, len(R), sum(e.values()), sum(1 for r in R if not r["e"] and not r["n"]), len(M), sum(len(r["s"]) for r in M), time.strftime("%Y-%m-%d", time.gmtime(cuts[0])) if cuts else "-", " ".join(out), " " + str(dict(e)) if e else ""))
    print("=== CHECK END ===")
main()
