#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""scripts/build_daytypes.py without a network: the clock of New York, last Fridays, moon and seasons against published
tables, the readers of the official pages, the measuring against cases worked out by hand, and the calendar files.
Run: python3 tests/test_daytypes.py"""
import datetime as dt
import itertools
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_daytypes as D  # noqa: E402

n = bad = 0


def ok(c, m):
    global n, bad
    n += 1
    if not c:
        bad += 1
        print("FAIL", m)


day = dt.date
T = D.ts
# ---- New York summer time: 2026 runs 8 March to 1 November
ok([D.ny_offset(2026, *x) for x in ((3, 7), (3, 8), (10, 31), (11, 1))] == [5, 4, 4, 5], "summer time")
ok(D.moment("cpi", day(2026, 12, 10)) == 1796909400, "CPI 10 Dec 2026 is 13:30 UTC, as data/ecocal.json has it")
ok(D.moment("fomc", day(2026, 12, 9)) == 1796842800, "Fed 9 Dec 2026 is 19:00 UTC, as data/ecocal.json has it")
ok(D.moment("nfp", day(2027, 7, 2)) == T(2027, 7, 2, 12, 30), "July jobs report is 12:30 UTC")
# ---- last Friday of the month
ok([D.last_friday(*x) for x in ((2026, 12), (2027, 1), (2027, 2), (2027, 4))] == [day(2026, 12, 25), day(2027, 1, 29), day(2027, 2, 26), day(2027, 4, 30)], "last Fridays")
ok(D.expiries(T(2026, 12, 1), T(2027, 2, 1)) == [T(2026, 12, 25, 8), T(2027, 1, 29, 8)], "expiry at 08:00 UTC")

# ---- the moon: every phase of 2026 and 2027 as the US Naval Observatory prints them (aa.usno.navy.mil, UT)
USNO = {2026: "F0103 1003 L0110 1548 N0118 1952 Q0126 0447 F0201 2209 L0209 1243 N0217 1201 Q0224 1227 F0303 1138 L0311 0938 N0319 0123 Q0325 1918 "
              "F0402 0212 L0410 0451 N0417 1152 Q0424 0232 F0501 1723 L0509 2110 N0516 2001 Q0523 1111 F0531 0845 L0608 1000 N0615 0254 Q0621 2155 "
              "F0629 2356 L0707 1929 N0714 0943 Q0721 1105 F0729 1436 L0806 0221 N0812 1737 Q0820 0246 F0828 0418 L0904 0751 N0911 0327 Q0918 2044 "
              "F0926 1649 L1003 1325 N1010 1550 Q1018 1612 F1026 0412 L1101 2028 N1109 0702 Q1117 1148 F1124 1453 L1201 0608 N1209 0052 Q1217 0542 F1224 0128 L1230 1859",
        2027: "N0107 2024 Q0115 2034 F0122 1217 L0129 1055 N0206 1556 Q0214 0758 F0220 2323 L0228 0516 N0308 0929 Q0315 1625 F0322 1044 L0330 0054 "
              "N0406 2351 Q0413 2256 F0420 2227 L0428 2018 N0506 1058 Q0513 0444 F0520 1059 L0528 1358 N0604 1940 Q0611 1056 F0619 0044 L0627 0454 "
              "N0704 0302 Q0710 1839 F0718 1545 L0726 1655 N0802 1005 Q0809 0454 F0817 0729 L0825 0227 N0831 1741 Q0907 1831 F0915 2303 L0923 1020 "
              "N0930 0236 Q1007 1147 F1015 1347 L1022 1729 N1029 1336 Q1106 0800 F1114 0326 L1121 0048 N1128 0324 Q1206 0522 F1213 1609 L1220 0911 N1227 2012",
        # NASA (eclipse.gsfc.nasa.gov, Fred Espenak), the first year of the measured window
        2017: "N0821 1830 F0906 0703 N0920 0530 F1005 1840 N1019 1912 F1104 0523 N1118 1142 F1203 1547 N1218 0631"}
KEY = {"N": "new", "Q": "fq", "F": "full", "L": "lq"}
off, cnt = [], 0
for y, s in USNO.items():
    S = D.sky(T(y, 1, 1), T(y + 1, 1, 1))
    p = s.split()
    for a, b in zip(p[::2], p[1::2]):
        t = T(y, int(a[1:3]), int(a[3:]), int(b[:2]), int(b[2:]))
        off.append(min(abs(x - t) for x in S[KEY[a[0]]]))
    if y != 2017:
        ok(sum(len(S[k]) for k in KEY.values()) == len(p) // 2, f"{y}: as many phases as the table")
ok(len(off) == 108 and max(off) <= 60, f"moon phases within a minute of the tables: worst {max(off)} s of {len(off)}")
ok(sum(1 for x in off if x == 0) >= 0.7 * len(off), f"most to the same minute (the formula itself is good to about 17 seconds): {sum(1 for x in off if x == 0)} of {len(off)}")
S = D.sky(T(2026, 12, 24), T(2027, 1, 8))
ok(S["full"] == [T(2026, 12, 24, 1, 28)] and S["new"] == [T(2027, 1, 7, 20, 24)], "full moon 24 Dec 2026 01:28, new moon 7 Jan 2027 20:24")
# ---- seasons (US National Weather Service table, UT)
SEA = {2025: "0320 0901 0621 0242 0922 1819 1221 1503", 2026: "0320 1446 0621 0824 0923 0005 1221 2050", 2027: "0320 2025 0621 1411 0923 0602 1222 0242", 2028: "0320 0217 0620 2002 0922 1145 1221 0819"}
w = [abs(D.season(y, q) - T(y, int(p[2 * q][:2]), int(p[2 * q][2:]), int(p[2 * q + 1][:2]), int(p[2 * q + 1][2:]))) for y, s in SEA.items() for p in [s.split()] for q in range(4)]
ok(max(w) <= 120, f"equinoxes and solstices within two minutes: worst {max(w):.0f} s")

# ---- the stored lists: right number a year, weekdays, the hole of autumn 2025, and the site's own calendar agrees
for k in D.MACRO:
    d = D.seed_days(k)
    ok(d == sorted(set(d)) and all(x.weekday() < 5 for x in d), f"{k}: sorted, no weekend")
    per = {y: sum(1 for x in d if x.year == y) for y in range(2018, 2028)}
    ok(all(c == (8 if k == "fomc" else 12) or (k == "fomc" and y == 2020 and c == 7) or (k != "fomc" and y == 2025 and c == 11) for y, c in per.items()), f"{k}: releases a year {per}")
    if k != "fomc":
        ok(all(1 <= x.day <= (12 if k == "nfp" else 18) or x in (day(2025, 10, 24), day(2025, 11, 20), day(2025, 12, 16)) for x in d), f"{k}: day of the month")
ev = json.load(open(os.path.join(ROOT, "data", "ecocal.json"), encoding="utf-8"))["events"]
ev = [e for e in ev if e["t"] < T(2026, 12, 24)]
for k in D.MACRO:
    own = D.own_calendar(ev, k)
    ok(own and set(own) <= set(D.seed_days(k)), f"{k}: the site's calendar has the same days {own}")

# ---- the official pages' readers (made-up markup, the pages' own wording)
fed = """<h4>2027 FOMC Meetings</h4><div><strong>January</strong></div><div>26-27</div><div><strong>March</strong></div><div>16-17*</div><div>Apr/May</div><div>30-1</div>
<div>August</div><div>22 (notation vote)</div><div>September</div><div>14-15 (unscheduled)</div><div>(Released February 17, 2027)</div><p>Note: A two-day meeting is scheduled for January 25-26, 2028.</p>
<h4>2026 FOMC Meetings</h4><div>December</div><div>8-9*</div>"""
ok(D.parse_fed(fed) == [day(2026, 12, 9), day(2027, 1, 27), day(2027, 3, 17), day(2027, 5, 1)], f"Fed page: {D.parse_fed(fed)}")
bls = "<tr><td>December 2026</td><td>Jan. 13, 2027</td><td>08:30 AM</td></tr><tr><td>April 2027</td><td>May 12, 2027</td><td>08:30 AM</td></tr><tr><td>x 2027</td><td>Feb. 30, 2027</td></tr>"
ok(D.parse_bls_schedule(bls) == [day(2027, 1, 13), day(2027, 5, 12)], "BLS schedule")
ok(D.parse_bls_archive('<a href="/news.release/archives/cpi_11102026.htm">', "cpi") == [day(2026, 11, 10)], "BLS archive names")
tod = day(2026, 12, 24)
for k in D.MACRO:
    ok(D.sane(k, D.seed_days(k), tod), f"{k}: the real list is usable")
ok(not D.sane("cpi", [day(2027, 1, 13), day(2027, 1, 14), day(2027, 2, 11), day(2027, 3, 10)], tod) and not D.sane("cpi", [], tod), "a strange list is refused")


def get(u):                                                     # the CPI page moves February's release; the jobs page is down; the Fed's is empty
    if "empsit" in u:
        raise OSError("403")
    if "cpi" in u:
        return "".join(f"<td>x</td><td>January 2027</td><td>{d}</td><td>08:30 AM</td>" for d in ("Jan. 13, 2027", "Feb. 12, 2027", "Mar. 10, 2027", "Apr. 13, 2027"))
    return "<html></html>"


R = D.refresh(get, tod, {})
ok(list(R) == ["cpi"], f"only the usable page counts: {list(R)}")
m = D.merge("cpi", D.seed_days("cpi"), R["cpi"], [])
ok(day(2027, 2, 12) in m and day(2027, 2, 11) not in m and len(m) == len(D.seed_days("cpi")), "a moved release replaces the old day")
m = D.merge("cpi", D.seed_days("cpi"), None, [day(2027, 1, 14)])
ok(day(2027, 1, 14) in m and day(2027, 1, 13) not in m, "the site's own calendar wins")

# ---- statistics by hand
ok(D.median([3, 1, 2]) == 2 and D.median([4, 1, 2, 3]) == 2.5 and D.median([]) is None, "median")
# a = 1..5, b = 6..10: U = 0, mean 12.5, sd = sqrt(25*11/12) = 4.7871, z = 12.0/4.7871 = 2.5067, p = 0.01219
ok(abs(D.mann_whitney([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]) - 0.01219) < 5e-5, "Mann-Whitney by hand")
ok(D.mann_whitney([1, 1], [1, 1, 1]) == 1.0 and D.mann_whitney([1, 2, 3], [1, 2, 3]) == 1.0 and D.mann_whitney([], [1]) is None, "ties and empties")
# ties: a = 1,2,2 b = 2,3,3: ranks 1; 3,3,3; 5.5,5.5 -> R1 = 7, U = 1; ties 24+6 = 30; sd = sqrt(9/12*(7-30/30)) = 2.1213; z = 3/2.1213; p = 0.1573
ok(abs(D.mann_whitney([1, 2, 2], [2, 3, 3]) - 0.1573) < 5e-4, "Mann-Whitney with ties")
xs, ys = [2.1, 9.7, 8.8, 7.9, 6.5, 9.1], [1.1, 2.4, 3.3, 5.2, 4.1, 6.9, 0.7]
al = xs + ys
rk = {v: i + 1 for i, v in enumerate(sorted(al))}
obs = abs(sum(rk[v] for v in xs) - 6 * 14 / 2)
ex = [abs(sum(c) - 42) >= obs for c in itertools.combinations(range(1, 14), 6)]
ok(abs(D.mann_whitney(xs, ys) - sum(ex) / len(ex)) < 0.01, "close to the exact test over all 1,716 splits")
ok([D.verdict(*a) for a in ((50, 1.3, .001, 1.2, .004), (50, 1.3, .001, 1.05, .004), (50, 1.3, .001, 1.2, .2), (50, .8, .01, .9, .04), (19, 2, .001, 2, .001), (50, 1.1, .03, .99, .9), (50, None, None, 1, 1))]
   == ["busy", "bit", "none", "calm", "few", "none", "none"], "verdicts")
# five days from Thursday 1 January 1970: ranges 10, 2, 4, 6, 8 %; the type is on Thursday and Friday
rows = [[i * 86400, 100, 100 + a, 100 - b, c] for i, (a, b, c) in enumerate(((6, 4, 102), (1, 1, 101), (3, 1, 100), (2, 4, 97), (4, 4, 98.1)))]
s = D.measure("cpi", [100, 86400 + 5], rows)
ok((s["n"], s["m"], s["rng"], s["oth"], s["wn"], s["wk"]) == (2, 3, 6.0, 6.0, 1, 8.0), f"measured by hand: {s}")
ok((s["big"], s["bigo"], s["v"]) == (50.0, 33.3, "few"), f"a close exactly 2% away counts: {s}")
ok(D.measure("full", [100], rows)["wn"] == 4 and D.measure("cpi", [1], []) is None and D.measure("cpi", [1], [[0, 0, 1, 1, 1]]) is None, "moon days against all days; no candles, no table")
h = D.halving(981416, 1798103050)
ok(h["next"] == 1050000 and h["est"] == 1798103050 + 68584 * 600 and D.halving(None, 1) is None, "halving estimate")

# ---- the real files of the site
import time as _t  # noqa: E402
now = T(2026, 12, 24, 9, 0)
C = D.candles(now)
ok(len(C) > 3400 and C[0][0] == T(2017, 8, 17) and all(b[0] - a[0] == 86400 for a, b in zip(C, C[1:])), "daily candles without a hole")
ok(all(r[0] + 86400 <= now for r in C), "closed days only")
B = D.build(now, None, {}, ev, C, (981416, 1798103050))
txt = json.dumps(B)
ok(not re.search(r"NaN|Infinity", txt) and len(txt) < 40000, f"clean and light: {len(txt)}")
for k in D.TYPES:
    s = B["stats"][k]
    on = {t // 86400 for t in B["t"][k]}
    ok(s["n"] == sum(1 for r in C if r[0] // 86400 in on) and s["n"] + s["m"] == len(C) and s["n"] > 70 and 0 <= s["p"] <= 1, f"{k}: every day is counted once {s}")
again = D.build(now + 900, None, json.loads(txt), ev, C, (981418, 1798103950))
ok(again == json.loads(txt), "a second run the same day changes nothing")
B2 = D.build(now + 90000, get, json.loads(txt), ev, C, None)
ok("2027-02-12" in B2["days"]["cpi"] and B2["read"]["cpi"] == "2026-12-25" and B2["read"]["nfp"] == "2026-12-24" and B2["asked"] == now + 90000, "the daily question to the pages")

# ---- the calendars: RFC 5545
F = D.feeds(B["t"], now)
ok(sorted(F) == ["macro-ckb.ics", "macro-fa.ics", "macro.ics", "moon-ckb.ics", "moon-fa.ics", "moon.ics"], "six files")
for f, x in F.items():
    raw = x.encode("utf-8")
    ok(raw.endswith(b"END:VCALENDAR\r\n") and b"\n" not in raw.replace(b"\r\n", b"") and b"\r" not in raw.replace(b"\r\n", b""), f + ": CRLF only")
    ok(max(len(l) for l in raw.split(b"\r\n")) <= 75, f + ": lines of 75 octets at most")
    un = x.replace("\r\n ", "")
    uid = re.findall(r"^UID:(.+)\r$", un, re.M)
    ok(len(uid) == un.count("BEGIN:VEVENT") == un.count("END:VEVENT") == len(set(uid)) > 25, f + ": one UID an event")
    ok("REFRESH-INTERVAL;VALUE=DURATION:PT12H\r\n" in un and all(re.fullmatch(r"[A-Z-]+(;[A-Z]+=[A-Z-]+)?:.+", l) for l in un.strip().split("\r\n")), f + ": lines")
    ok(all(re.fullmatch(r"\d{8}T\d{6}Z", v) for v in re.findall(r"^DT(?:START|END|STAMP):(.+)\r$", un, re.M)), f + ": times in UTC")
ok("UID:cpi-2027-01@entekhab.net\r\nDTSTAMP:20261224T000000Z\r\nDTSTART:20270113T133000Z" in F["macro.ics"], "CPI of January 2027")
ok("DTSTART:20261225T080000Z" in F["macro.ics"] and "SUMMARY:Quarterly bitcoin options expiry" in F["macro.ics"], "December expiry is quarterly")
ok(D.feeds(B["t"], now + 3600) == F, "the same day gives the same files")
late = json.loads(json.dumps(B["t"]))
late["cpi"] = [t + 86400 if t == T(2027, 1, 13, 13, 30) else t for t in late["cpi"]]
G = D.feeds(late, now)["macro.ics"]
ok("UID:cpi-2027-01@entekhab.net\r\nDTSTAMP:20261224T000000Z\r\nDTSTART:20270114T133000Z" in G, "a moved release keeps its UID")
ok(D.esc("a,b;c\\d\ne") == "a\\,b\\;c\\\\d\\ne" and D.fold("x" * 80) == "x" * 75 + "\r\n " + "x" * 5, "escaping and folding")
print(f"{bad} of {n} failed" if bad else f"ok: {n} checks")
sys.exit(1 if bad else 0)
