#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Day types for /calendar/ and for the trade journal: which days are Fed days, CPI days, jobs days, monthly options expiry,
full and new moon, and what Bitcoin really did on them.

Writes
  data/day_types.json     dates of every type (past and ahead), the measured table, the next halving (estimate)
  calendar/macro*.ics     a calendar to subscribe to: Fed, CPI, jobs, options expiry   (en, -fa, -ckb)
  calendar/moon*.ics      moon phases, equinoxes and solstices                          (en, -fa, -ckb)

Prices: data/ohlc/BTC/1d (Binance BTC/USDT, closed UTC days since 2017-08-17). No price is estimated.
Dates, none of them from memory:
  Fed   the statement addresses on federalreserve.gov (each one holds its date: monetary20261209a.htm), scheduled meetings
        only. The two emergency cuts of March 2020 are left out: nobody could plan for them.
  CPI, jobs   the file names in the Labor Department's news-release archives (cpi_11102026.htm), and its schedule for what
        is ahead. One CPI and one jobs report of autumn 2025 were never published (government shutdown).
  Read from those pages on 2026-12-24 (SRC below). A run asks the pages again once a day; an answer that does not pass
  sane() is thrown away and the last good list stays. A date in the site's own calendar (data/ecocal.json) wins when a
  release was moved.
  Expiry, moon, equinoxes   computed: last Friday 08:00 UTC; Meeus, Astronomical Algorithms, chapters 49 and 27.

Rule of the verdict (one for all types): the day's range is (high - low) / open. The days of a type are compared with all
other days of the same window, and again with the other Mondays to Fridays (weekends are quieter, and Fed, CPI, jobs and
expiry days are never on a weekend), by the two-sided Mann-Whitney test. A difference counts only when p < 0.05 in both.
  busy   both p < 0.01 and the median range is at least 1.15 times that of the other days, in both comparisons
  bit    both p < 0.05, larger range
  calm   both p < 0.05, smaller range
  none   anything else        few   fewer than 20 days: no verdict
For the moon types the second comparison is with all other days too, because moon days fall on weekends as well.

Run: python scripts/build_daytypes.py [--offline]    Test: python3 tests/test_daytypes.py"""
import datetime as dt
import json
import math
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(DATA, "day_types.json")
FEEDS = os.path.join(ROOT, "calendar")
UTC = dt.timezone.utc
DAY = 86400
TYPES = ("fomc", "cpi", "nfp", "opex", "full", "new")
MACRO = ("fomc", "cpi", "nfp")
FED = "https://www.federalreserve.gov/monetarypolicy/"
BLS = "https://www.bls.gov/"
SRC = {
    "fomc": {"past": FED + "fomccalendars.htm", "ahead": FED + "fomccalendars.htm", "old": FED + "fomchistorical2017.htm"},
    "cpi": {"past": BLS + "bls/news-release/cpi.htm", "ahead": BLS + "schedule/news_release/cpi.htm"},
    "nfp": {"past": BLS + "bls/news-release/empsit.htm", "ahead": BLS + "schedule/news_release/empsit.htm"},
}
SEED_READ = "2026-12-24"
# MMDD by year, as the pages above give them (2017: only the days after the first stored candle, 17 August 2017)
SEED = {
    "fomc": {2017: "0920 1101 1213", 2018: "0131 0321 0502 0613 0801 0926 1108 1219", 2019: "0130 0320 0501 0619 0731 0918 1030 1211",
             2020: "0129 0429 0610 0729 0916 1105 1216", 2021: "0127 0317 0428 0616 0728 0922 1103 1215",
             2022: "0126 0316 0504 0615 0727 0921 1102 1214", 2023: "0201 0322 0503 0614 0726 0920 1101 1213",
             2024: "0131 0320 0501 0612 0731 0918 1107 1218", 2025: "0129 0319 0507 0618 0730 0917 1029 1210",
             2026: "0128 0318 0429 0617 0729 0916 1028 1209", 2027: "0127 0317 0428 0609 0728 0915 1027 1117", 2028: "0126"},
    "cpi": {2017: "0914 1013 1115 1213", 2018: "0112 0214 0313 0411 0510 0612 0712 0810 0913 1011 1114 1212",
            2019: "0111 0213 0312 0410 0510 0612 0711 0813 0912 1010 1113 1211", 2020: "0114 0213 0311 0410 0512 0610 0714 0812 0911 1013 1112 1210",
            2021: "0113 0210 0310 0413 0512 0610 0713 0811 0914 1013 1110 1210", 2022: "0112 0210 0310 0412 0511 0610 0713 0810 0913 1013 1110 1213",
            2023: "0112 0214 0314 0412 0510 0613 0712 0810 0913 1012 1114 1212", 2024: "0111 0213 0312 0410 0515 0612 0711 0814 0911 1010 1113 1211",
            2025: "0115 0212 0312 0410 0513 0611 0715 0812 0911 1024 1218", 2026: "0113 0213 0311 0410 0512 0610 0714 0812 0911 1014 1110 1210",
            2027: "0113 0211 0310 0413 0512 0610 0714 0811 0914 1014 1110 1210"},
    "nfp": {2017: "0901 1006 1103 1208", 2018: "0105 0202 0309 0406 0504 0601 0706 0803 0907 1005 1102 1207",
            2019: "0104 0201 0308 0405 0503 0607 0705 0802 0906 1004 1101 1206", 2020: "0110 0207 0306 0403 0508 0605 0702 0807 0904 1002 1106 1204",
            2021: "0108 0205 0305 0402 0507 0604 0702 0806 0903 1008 1105 1203", 2022: "0107 0204 0304 0401 0506 0603 0708 0805 0902 1007 1104 1202",
            2023: "0106 0203 0310 0407 0505 0602 0707 0804 0901 1006 1103 1208", 2024: "0105 0202 0308 0405 0503 0607 0705 0802 0906 1004 1101 1206",
            2025: "0110 0207 0307 0404 0502 0606 0703 0801 0905 1120 1216", 2026: "0109 0211 0306 0403 0508 0605 0702 0807 0904 1002 1106 1204",
            2027: "0108 0205 0305 0402 0507 0604 0702 0806 0903 1008 1105 1203"},
}


# ------------------------------------------------------------------ clock
def ts(y, m, d, h=0, mi=0):
    return int(dt.datetime(y, m, d, h, mi, tzinfo=UTC).timestamp())


def ny_offset(y, m, d):
    """hours New York is behind UTC on this date (afternoon): 4 from the 2nd Sunday of March to the 1st Sunday of November, else 5"""
    a = dt.date(y, 3, 8)
    a += dt.timedelta(days=(6 - a.weekday()) % 7)
    b = dt.date(y, 11, 1)
    b += dt.timedelta(days=(6 - b.weekday()) % 7)
    return 4 if a <= dt.date(y, m, d) < b else 5


def at_ny(day, h, mi):
    return ts(day.year, day.month, day.day, h + ny_offset(day.year, day.month, day.day), mi)


def moment(kind, day):
    """the hour of the release: Fed statement 14:00, CPI and jobs 08:30, New York time"""
    return at_ny(day, 14, 0) if kind == "fomc" else at_ny(day, 8, 30)


def last_friday(y, m):
    n = dt.date(y + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)
    return n - dt.timedelta(days=(n.weekday() - 4) % 7)


# ------------------------------------------------------------------ the sky (Meeus)
def moon_phase(k, ph):
    """unix seconds (UT) of phase ph (0 new, 1 first quarter, 2 full, 3 last quarter) of lunation k (k = 0: 6 January 2000)"""
    k += ph / 4.0
    T = k / 1236.85
    r = math.radians
    jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T ** 2 - 0.000000150 * T ** 3 + 0.00000000073 * T ** 4
    E = 1 - 0.002516 * T - 0.0000074 * T * T
    M = r(2.5534 + 29.10535670 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3)
    P = r(201.5643 + 385.81693528 * k + 0.0107582 * T ** 2 + 0.00001238 * T ** 3 - 0.000000058 * T ** 4)
    F = r(160.7108 + 390.67050284 * k - 0.0016118 * T ** 2 - 0.00000227 * T ** 3 + 0.000000011 * T ** 4)
    Om = r(124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3)
    s, c = math.sin, math.cos
    if ph in (0, 2):
        a = (-0.40720, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514, 0.00208) if ph == 0 else (-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515, 0.00209)
        jde += (a[0] * s(P) + a[1] * E * s(M) + a[2] * s(2 * P) + a[3] * s(2 * F) + a[4] * E * s(P - M) + a[5] * E * s(P + M) + a[6] * E * E * s(2 * M)
                - 0.00111 * s(P - 2 * F) - 0.00057 * s(P + 2 * F) + 0.00056 * E * s(2 * P + M) - 0.00042 * s(3 * P) + 0.00042 * E * s(M + 2 * F)
                + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * P - M) - 0.00017 * s(Om) - 0.00007 * s(P + 2 * M) + 0.00004 * s(2 * P - 2 * F)
                + 0.00004 * s(3 * M) + 0.00003 * s(P + M - 2 * F) + 0.00003 * s(2 * P + 2 * F) - 0.00003 * s(P + M + 2 * F)
                + 0.00003 * s(P - M + 2 * F) - 0.00002 * s(P - M - 2 * F) - 0.00002 * s(3 * P + M) + 0.00002 * s(4 * P))
    else:
        jde += (-0.62801 * s(P) + 0.17172 * E * s(M) - 0.01183 * E * s(P + M) + 0.00862 * s(2 * P) + 0.00804 * s(2 * F) + 0.00454 * E * s(P - M)
                + 0.00204 * E * E * s(2 * M) - 0.00180 * s(P - 2 * F) - 0.00070 * s(P + 2 * F) - 0.00040 * s(3 * P) - 0.00034 * E * s(2 * P - M)
                + 0.00032 * E * s(M + 2 * F) + 0.00032 * E * s(M - 2 * F) - 0.00028 * E * E * s(P + 2 * M) + 0.00027 * E * s(2 * P + M)
                - 0.00017 * s(Om) - 0.00005 * s(P - M - 2 * F) + 0.00004 * s(2 * P + 2 * F) - 0.00004 * s(P + M + 2 * F) + 0.00004 * s(P - 2 * M)
                + 0.00003 * s(P + M - 2 * F) + 0.00003 * s(3 * M) + 0.00002 * s(2 * P - 2 * F) + 0.00002 * s(P - M + 2 * F) - 0.00002 * s(3 * P + M))
        W = (0.00306 - 0.00038 * E * c(M) + 0.00026 * c(P) - 0.00002 * c(P - M) + 0.00002 * c(P + M) + 0.00002 * c(2 * F))
        jde += W if ph == 1 else -W
    A = ((299.77, 0.107408, 325), (251.88, 0.016321, 165), (251.83, 26.651886, 164), (349.42, 36.412478, 126), (84.66, 18.206239, 110),
         (141.74, 53.303771, 62), (207.14, 2.453732, 60), (154.84, 7.306860, 56), (34.52, 27.261239, 47), (207.19, 0.121824, 42),
         (291.34, 1.844379, 40), (161.72, 24.198154, 37), (239.56, 25.513099, 35), (331.55, 3.592518, 23))
    for i, (a0, a1, w) in enumerate(A):
        jde += w * 1e-6 * s(r(a0 + a1 * k - (0.009173 * T * T if i == 0 else 0)))
    return (jde - 2440587.5) * DAY - 69.2                       # dynamical time to clock time: 69 s in these years


def season(y, q):
    """unix seconds (UT) of the March equinox (0), June solstice (1), September equinox (2), December solstice (3)"""
    Y = (y - 2000) / 1000.0
    c = ((2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057), (2451716.56767, 365241.62603, 0.00325, 0.00888, -0.00030),
         (2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078), (2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032))[q]
    j0 = sum(v * Y ** i for i, v in enumerate(c))
    T = (j0 - 2451545.0) / 36525
    W = math.radians(35999.373 * T - 2.47)
    dl = 1 + 0.0334 * math.cos(W) + 0.0007 * math.cos(2 * W)
    P = ((485, 324.96, 1934.136), (203, 337.23, 32964.467), (199, 342.08, 20.186), (182, 27.85, 445267.112), (156, 73.14, 45036.886),
         (136, 171.52, 22518.443), (77, 222.54, 65928.934), (74, 296.72, 3034.906), (70, 243.58, 9037.513), (58, 119.81, 33718.147),
         (52, 297.17, 150.678), (50, 21.02, 2281.226), (45, 247.54, 29929.562), (44, 325.15, 31555.956), (29, 60.93, 4443.417),
         (18, 155.12, 67555.328), (17, 288.79, 4562.452), (16, 198.04, 62894.029), (14, 199.76, 31436.921), (12, 95.39, 14577.848),
         (12, 287.11, 31931.756), (12, 320.81, 34777.259), (9, 227.73, 1222.114), (8, 15.45, 16859.074))
    S = sum(a * math.cos(math.radians(b + d * T)) for a, b, d in P)
    return (j0 + 0.00001 * S / dl - 2440587.5) * DAY - 69.2


def minute(t):
    return int(round(t / 60.0)) * 60


def sky(t0, t1):
    out = {"new": [], "fq": [], "full": [], "lq": [], "sea": []}
    k = int((t0 / DAY - 10962) / 29.530588861) - 2
    while moon_phase(k, 0) < t1 + 40 * DAY:
        for ph, name in enumerate(("new", "fq", "full", "lq")):
            t = minute(moon_phase(k, ph))
            if t0 <= t < t1:
                out[name].append(t)
        k += 1
    for y in range(time.gmtime(t0).tm_year, time.gmtime(t1).tm_year + 1):
        for q in range(4):
            t = minute(season(y, q))
            if t0 <= t < t1:
                out["sea"].append([t, q])
    return out


def expiries(t0, t1):
    out, y = [], time.gmtime(t0).tm_year
    while y <= time.gmtime(t1).tm_year:
        for m in range(1, 13):
            f = last_friday(y, m)
            t = ts(f.year, f.month, f.day, 8)
            if t0 <= t < t1:
                out.append(t)
        y += 1
    return out


# ------------------------------------------------------------------ release dates
def seed_days(kind):
    return [dt.date(y, int(x[:2]), int(x[2:])) for y, s in SEED[kind].items() for x in s.split()]


MON = {m: i + 1 for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}


def strip(html):
    h = re.sub(r"(?is)<(script|style).*?</\1>", " ", html or "")
    h = re.sub(r"<[^>]+>", " ", h)
    return re.sub(r"\s+", " ", h.replace("&nbsp;", " ").replace("\u2013", "-"))


def parse_bls_schedule(html):
    """'December 2026 Jan. 13, 2027 08:30 AM' -> [2027-01-13]"""
    out = []
    for m in re.finditer(r"\b[A-Z][a-z]+ \d{4} ([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4}) 0?8:30 AM", strip(html)):
        if m.group(1).lower() in MON:
            out.append(dt.date(int(m.group(3)), MON[m.group(1).lower()], int(m.group(2))))
    return sorted(set(out))


def parse_bls_archive(html, stem):
    """the dates in the archive's file names: cpi_11102026.htm"""
    return sorted({dt.date(int(y), int(m), int(d)) for m, d, y in re.findall(stem + r"_(\d\d)(\d\d)(20\d\d)\.htm", html or "")})


def parse_fed(html):
    """'2027 FOMC Meetings … January 26-27 March 16-17*' -> last day of each scheduled meeting; a line with '(' (notation
    vote, unscheduled, cancelled) is not a scheduled meeting"""
    t, out = strip(html), []
    heads = list(re.finditer(r"(20\d\d) FOMC Meetings", t))
    for i, h in enumerate(heads):
        y, body = int(h.group(1)), t[h.end():heads[i + 1].start() if i + 1 < len(heads) else len(t)]
        body = body.split("Note:")[0]
        for m in re.finditer(r"\b([A-Z][a-z]{2})[a-z]*(?:/([A-Z][a-z]{2})[a-z]*)? (\d{1,2})-(\d{1,2})\*?(?!\d)(?: \((notation vote|unscheduled|cancelled|canceled)\))?", body):
            a, b, d1, d2, odd = m.groups()
            if odd or a.lower() not in MON or (b and b.lower() not in MON):
                continue
            mo = MON[(b or a).lower()]
            try:
                last = dt.date(y, mo, int(d2))
            except ValueError:
                continue
            if b or int(d2) == int(d1) + 1:
                out.append(last)
    return sorted(set(out))


def sane(kind, days, today):
    """a list from a page is taken only when it looks like the real thing"""
    ahead = [d for d in days if d >= today]
    if len(ahead) < 3 or any(d.weekday() > 4 for d in days):
        return False
    gaps = [(b - a).days for a, b in zip(ahead, ahead[1:])]
    lo, hi = (19, 85) if kind == "fomc" else (15, 75)
    return all(lo <= g <= hi for g in gaps)


def refresh(get, today, had):
    """ask the official pages; {kind: [date]} of what is ahead (and new in the archives), only when sane"""
    out = {}
    for kind, fn in (("fomc", lambda: parse_fed(get(SRC["fomc"]["ahead"]))),
                     ("cpi", lambda: parse_bls_schedule(get(SRC["cpi"]["ahead"]))),
                     ("nfp", lambda: parse_bls_schedule(get(SRC["nfp"]["ahead"])))):
        try:
            d = fn()
            if sane(kind, d, today):
                out[kind] = [x for x in d if x >= today - dt.timedelta(days=60)]
            else:
                print(f"daytypes: {kind}: the page's answer was not usable ({len(d)} dates), the last good list stays")
        except Exception as x:  # noqa: BLE001
            print(f"daytypes: {kind}: page not read ({str(x)[:90]}), the last good list stays")
    return out


NAMES = {"fomc": ("Federal Funds Rate",), "cpi": ("CPI m/m", "CPI y/y"), "nfp": ("Non-Farm Employment Change",)}


def own_calendar(events, kind):
    return sorted({dt.datetime.fromtimestamp(e["t"], UTC).date() for e in events or [] if e.get("c") == "USD" and e.get("n") in NAMES[kind]})


def merge(kind, base, page, own):
    """page = what the official page says now for its span: it replaces the list there. own = the site's calendar: a release
    seen there within 12 days of a listed date is that release, moved"""
    days = set(base)
    if page:
        days = {d for d in days if not min(page) <= d <= max(page)} | set(page)
    for o in own:
        if o not in days:
            days = {d for d in days if abs((d - o).days) > 12} | {o}
    return sorted(days)


# ------------------------------------------------------------------ statistics
def median(a):
    a = sorted(a)
    n = len(a)
    return None if not n else a[n // 2] if n % 2 else (a[n // 2 - 1] + a[n // 2]) / 2.0


def mann_whitney(a, b):
    """two-sided p (normal approximation, corrected for ties and continuity) that a and b come from one distribution"""
    n1, n2 = len(a), len(b)
    if not n1 or not n2:
        return None
    z = sorted([(v, 0) for v in a] + [(v, 1) for v in b])
    n, i, r1, tie = n1 + n2, 0, 0.0, 0.0
    while i < n:
        j = i
        while j < n and z[j][0] == z[i][0]:
            j += 1
        rank, t = (i + j + 1) / 2.0, j - i
        r1 += rank * sum(1 for q in range(i, j) if z[q][1] == 0)
        tie += t ** 3 - t
        i = j
    u = r1 - n1 * (n1 + 1) / 2.0
    sd = math.sqrt(n1 * n2 / 12.0 * ((n + 1) - tie / (n * (n - 1.0))))
    if not sd:
        return 1.0
    return min(1.0, math.erfc(max(0.0, abs(u - n1 * n2 / 2.0) - 0.5) / sd / math.sqrt(2)))


def verdict(n, r1, p1, r2, p2):
    """r = median range of the type's days / that of the others; 1: against all other days, 2: against the fairer set"""
    if n < 20:
        return "few"
    if None in (r1, p1, r2, p2):
        return "none"
    if r1 > 1 and r2 > 1:
        if p1 < 0.01 and p2 < 0.01 and r1 >= 1.15 and r2 >= 1.15:
            return "busy"
        if p1 < 0.05 and p2 < 0.05:
            return "bit"
    if r1 < 1 and r2 < 1 and p1 < 0.05 and p2 < 0.05:
        return "calm"
    return "none"


def measure(kind, times, rows):
    """rows: closed daily candles [t, open, high, low, close]; times: the moments of this type"""
    rows = [r for r in rows if len(r) >= 5 and r[1] > 0 and r[2] >= r[3] > 0]
    if not rows:
        return None
    on = {t // DAY for t in times}
    rng = lambda r: (r[2] - r[3]) / r[1] * 100.0  # noqa: E731
    big = lambda a: round(100.0 * sum(1 for r in a if abs(r[4] / r[1] - 1) >= 0.02 - 1e-12) / len(a), 1) if a else None  # noqa: E731
    A = [r for r in rows if r[0] // DAY in on]
    B = [r for r in rows if r[0] // DAY not in on]
    W = B if kind in ("full", "new") else [r for r in B if (r[0] // DAY + 3) % 7 < 5]      # 1970-01-01 was a Thursday
    a, b, w = [rng(r) for r in A], [rng(r) for r in B], [rng(r) for r in W]
    ma, mb, mw = median(a), median(b), median(w)
    p1, p2 = mann_whitney(a, b), mann_whitney(a, w)
    q = lambda x, y: x / y if x is not None and y else None  # noqa: E731
    rd = lambda x, k=2: None if x is None else round(x, k)  # noqa: E731
    return {"n": len(A), "m": len(B), "from": rows[0][0], "to": rows[-1][0], "rng": rd(ma), "oth": rd(mb), "wk": rd(mw), "wn": len(W),
            "big": big(A), "bigo": big(B), "bigw": big(W), "p": rd(p1, 4), "pw": rd(p2, 4), "v": verdict(len(A), q(ma, mb), p1, q(ma, mw), p2)}


def halving(h, t):
    """the next halving block and when it comes if blocks keep taking ten minutes; always an estimate"""
    if not isinstance(h, int) or h < 840000:
        return None
    nx = (h // 210000 + 1) * 210000
    return {"h": h, "at": int(t), "next": nx, "est": int(t + (nx - h) * 600)}


# ------------------------------------------------------------------ the calendars to subscribe to (RFC 5545)
FL = ("en", "fa", "ckb")
WORDS = {
    "macro": ("Bitcoin macro days", "روزهای مهم بیت‌کوین", "ڕۆژە گرنگەکانی بیتکۆین"),
    "moon": ("Moon phases and seasons", "ماه و فصل‌ها", "مانگ و وەرزەکان"),
    "fomc": ("Fed interest rate decision", "تصمیم نرخ بهرهٔ فدرال رزرو", "بڕیاری سوودی فیدراڵ ڕیزێرڤ"),
    "cpi": ("US inflation (CPI)", "تورم آمریکا (CPI)", "هەڵاوسانی ئەمریکا (CPI)"),
    "nfp": ("US jobs report", "گزارش اشتغال آمریکا", "ڕاپۆرتی کاری ئەمریکا"),
    "opex": ("Monthly bitcoin options expiry", "سررسید ماهانهٔ آپشن بیت‌کوین", "بەسەرچوونی مانگانەی ئۆپشنی بیتکۆین"),
    "opexq": ("Quarterly bitcoin options expiry", "سررسید فصلی آپشن بیت‌کوین", "بەسەرچوونی وەرزانەی ئۆپشنی بیتکۆین"),
    "new": ("New moon", "ماه نو", "مانگی نوێ"), "fq": ("First quarter moon", "تربیع اول ماه", "چارەکی یەکەمی مانگ"),
    "full": ("Full moon", "ماه کامل", "مانگی پڕ"), "lq": ("Last quarter moon", "تربیع آخر ماه", "چارەکی دواییی مانگ"),
    "s0": ("March equinox", "اعتدال بهاری", "یەکسانیی بەهار"), "s1": ("June solstice", "انقلاب تابستانی", "هەڵگەڕانەوەی هاوین"),
    "s2": ("September equinox", "اعتدال پاییزی", "یەکسانیی پایز"), "s3": ("December solstice", "انقلاب زمستانی", "هەڵگەڕانەوەی زستان"),
    "d_macro": ("A date, not a forecast. Times can change; the feed updates itself.", "تاریخ است، نه پیش‌بینی. ساعت‌ها ممکن است عوض شوند؛ این تقویم خودش به‌روز می‌شود.",
                "بەروارە، نەک پێشبینی. لەوانەیە کاتەکان بگۆڕێن؛ ئەم ڕۆژژمێرە خۆی نوێ دەبێتەوە."),
    "d_moon": ("A date in the sky, not a market forecast.", "یک تاریخ نجومی است، نه پیش‌بینی بازار.", "بەروارێکی ئاسمانە، نەک پێشبینیی بازاڕ."),
}


def esc(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def fold(line):
    """RFC 5545 3.1: no line longer than 75 octets, never cut inside a letter; a following line starts with a space"""
    out, cur, n = [], "", 0
    for ch in line:
        w = len(ch.encode("utf-8"))
        if n + w > 75:
            out.append(cur)
            cur, n = " ", 1
        cur += ch
        n += w
    return "\r\n".join(out + [cur])


def stamp(t):
    return time.strftime("%Y%m%dT%H%M%SZ", time.gmtime(t))


def ics(which, li, items, built):
    """items: [(unix, key, minutes long)] -> the text of one calendar"""
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//entekhab.net//calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
         "NAME:entekhab.net · " + esc(WORDS[which][li]), "X-WR-CALNAME:entekhab.net · " + esc(WORDS[which][li]),
         "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H", "URL:https://entekhab.net/calendar/"]
    seen = {}
    for t, k, mins in sorted(items):
        uid = f"{'opex' if k == 'opexq' else k}-{time.strftime('%Y-%m', time.gmtime(t))}"      # a release moved inside its month keeps its UID
        seen[uid] = seen.get(uid, 0) + 1
        if seen[uid] > 1:
            uid += f"-{seen[uid]}"
        L += ["BEGIN:VEVENT", f"UID:{uid}@entekhab.net", "DTSTAMP:" + stamp(built), "DTSTART:" + stamp(t), "DTEND:" + stamp(t + mins * 60),
              "SUMMARY:" + esc(WORDS[k][li]), "DESCRIPTION:" + esc(WORDS["d_" + which][li]) + "\\nhttps://entekhab.net/calendar/",
              "URL:https://entekhab.net/calendar/", "TRANSP:TRANSPARENT", "END:VEVENT"]
    L.append("END:VCALENDAR")
    return "\r\n".join(fold(x) for x in L) + "\r\n"


def feeds(T, now):
    """{file name: text}: from three months back to the end of what is known"""
    lo, built = now - 92 * DAY, now // DAY * DAY
    hi = now + 400 * DAY
    q = lambda t: "opexq" if time.gmtime(t).tm_mon % 3 == 0 else "opex"  # noqa: E731
    macro = [(t, k, 30) for k in MACRO for t in T[k] if lo <= t < hi] + [(t, q(t), 30) for t in T["opex"] if lo <= t < hi]
    moon = [(t, k, 1) for k in ("new", "fq", "full", "lq") for t in T[k] if lo <= t < hi] + [(t, f"s{s}", 1) for t, s in T["sea"] if lo <= t < hi]
    out = {}
    for which, items in (("macro", macro), ("moon", moon)):
        for li, lg in enumerate(FL):
            out[which + ("" if lg == "en" else "-" + lg) + ".ics"] = ics(which, li, items, built)
    return out


# ------------------------------------------------------------------ run
def load(p, d=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return d


def candles(now):
    base, rows = os.path.join(DATA, "ohlc", "BTC", "1d"), {}
    for f in sorted(os.listdir(base)) if os.path.isdir(base) else []:
        for r in load(os.path.join(base, f), []) or []:
            if r[0] + DAY <= now:
                rows[r[0]] = r[:5]
    return [rows[t] for t in sorted(rows)]


def http(url):
    import requests
    r = requests.get(url, headers={"User-Agent": "entekhab.net economic calendar (+https://entekhab.net/calendar/)"}, timeout=25)
    r.raise_for_status()
    return r.text


def put(path, text):
    old = None
    try:
        with open(path, encoding="utf-8", newline="") as f:
            old = f.read()
    except OSError:
        pass
    if old == text:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".tmp", "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.replace(path + ".tmp", path)
    return True


def build(now, get=None, old=None, events=None, rows=None, tip=None):
    today, old = dt.datetime.fromtimestamp(now, UTC).date(), old or {}
    known = {}
    for k in MACRO:                                             # the last list, plus whatever this file knows beyond its end
        was = [dt.date.fromisoformat(x) for x in ((old.get("days") or {}).get(k) or [])]
        known[k] = was + [d for d in seed_days(k) if not was or d > max(was)]
    page, asked = {}, old.get("asked") or 0
    if get and now - asked >= 20 * 3600:
        page, asked = refresh(get, today, known), now
    days = {k: merge(k, known[k], page.get(k), own_calendar(events, k)) for k in MACRO}
    t0, t1 = (rows[0][0] if rows else now - 400 * DAY), ts(today.year + 2, 1, 1)
    T = {k: [moment(k, d) for d in days[k] if ts(d.year, d.month, d.day) >= t0] for k in MACRO}
    T["opex"] = expiries(t0, t1)
    T.update(sky(t0, t1))
    read = {k: (today.isoformat() if k in page else (old.get("read") or {}).get(k) or SEED_READ) for k in MACRO}
    hv = old.get("halv")
    if tip and (not hv or old.get("at") != now // DAY * DAY):   # once a day is enough for an estimate, and the file stays still
        hv = halving(*tip) or hv
    return {"at": now // DAY * DAY, "asked": asked, "read": read, "src": SRC, "days": {k: [d.isoformat() for d in days[k]] for k in MACRO},
            "t": T, "stats": {k: measure(k, T[k], rows or []) for k in TYPES}, "halv": hv}


def tip():
    b = (load(os.path.join(DATA, "world.json"), {}) or {}).get("btc") or {}
    if isinstance(b.get("tip"), int) and b.get("tip_t"):
        return b["tip"], b["tip_t"]
    b = ((load(os.path.join(DATA, "btcinfo.json"), {}) or {}).get("blocks") or [{}])[0]
    return (b["height"], b["timestamp"]) if isinstance(b.get("height"), int) else None


def main(now=None, get=http):
    now = int(now or time.time())
    out = build(now, None if "--offline" in sys.argv else get, load(OUT, {}), (load(os.path.join(DATA, "ecocal.json"), {}) or {}).get("events"), candles(now), tip())
    ch = put(OUT, json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    n = sum(put(os.path.join(FEEDS, f), s) for f, s in feeds(out["t"], now).items())
    print("day types:", "written" if ch else "no change", f"· {n} calendar files written ·",
          " ".join(f"{k} {(out['stats'][k] or {}).get('n')} {(out['stats'][k] or {}).get('v')}" for k in TYPES))


if __name__ == "__main__":
    main()
