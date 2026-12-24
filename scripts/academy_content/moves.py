# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Where every academy lesson that ever changed faculty lives today: OLD id -> id now.

A lesson id is never used twice, so a learner's saved progress (assets/academy.js, scripts/bot_academy.py) and old addresses
(scripts/build_academy.py leaves a forward at each) can follow the lesson and never land on another one:
  f12-c1, f12-c2   the first faculty 12 (tracks and research project), spread on 2026-12-14 (tracks.py)
  f11-c1 … f11-c5  the first faculty 11 (DeFi, Web3, advanced tech), spread on 2026-12-24 (web3.py)
  f12-c3 … f12-c8  ODM while it was faculty 12 (2026-12-14 to 24); it is faculty 11 now, courses c6 … c11
The same map stands in assets/academy.js (MV); tests/test_academy_moves.py compares the two.
"""
import copy

TRACKS = {  # tracks.py
    "f12-c1-l1": "f6-c5-l1", "f12-c1-l2": "f7-c4-l1", "f12-c1-l3": "f8-c4-l1", "f12-c1-l4": "f9-c4-l1", "f12-c1-l5": "f2-c5-l1",
    "f12-c1-l6": "f7-c6-l1", "f12-c1-l7": "f4-c5-l1", "f12-c1-l8": "f10-c4-l1",
    "f12-c2-l1": "f9-c4-l2", "f12-c2-l2": "f9-c4-l3", "f12-c2-l3": "f9-c4-l4",
}
WEB3 = {  # web3.py
    "f11-c1-l1": "f7-c5-l1", "f11-c1-l2": "f5-c4-l1", "f11-c1-l3": "f7-c5-l2",
    "f11-c2-l1": "f7-c5-l3", "f11-c2-l2": "f3-c5-l1", "f11-c2-l3": "f7-c5-l4",
    "f11-c3-l1": "f2-c6-l1", "f11-c3-l2": "f8-c5-l1", "f11-c3-l3": "f4-c4-l1",
    "f11-c4-l1": "f5-c4-l2", "f11-c4-l2": "f5-c4-l3", "f11-c4-l3": "f9-c5-l1",
}
# the two tracks that stood in faculty 11 between Dec 14 and Dec 24
BETWEEN = {"f11-c5-l1": "f7-c6-l1", "f11-c5-l2": "f4-c5-l1"}
_ODM = {3: 3, 4: 2, 5: 3, 6: 2, 7: 2, 8: 3}
ODM = {f"f12-c{c}-l{i}": f"f11-c{c + 3}-l{i}" for c, n in _ODM.items() for i in range(1, n + 1)}

MOVED = {**TRACKS, **WEB3, **BETWEEN, **ODM}

# prerequisites that stood in a later faculty: with an exam that needs every lesson, they locked the faculty for good
PREREQ = {
    "f7-c5-l1": ["f3-c3-l1", "f7-c2-l1"],      # lending: was the smart-contract risk lesson of faculty 10
    "f6-c5-l1": ["f6-c4-l3"],                  # was the back-test lesson of faculty 9
}

# new courses: id -> (title, English title, optional). An optional course is read and tested like any other, but the
# faculty's exam does not wait for it: advanced lessons in an early faculty must not stop a beginner.
COURSE = {
    "f2-c6": ("اثبات دانش صفر و رول‌آپ (تکمیلی)", "Zero-knowledge proofs and rollups (extra)", True),
    "f3-c5": ("NFT (تکمیلی)", "NFTs (extra)", True),
    "f4-c4": ("امنیت قرارداد هوشمند (تکمیلی)", "Smart-contract security (extra)", True),
    "f5-c4": ("بازارهای پیشرفته (تکمیلی)", "Advanced markets (extra)", True),
    "f7-c5": ("دیفای، حاکمیت و دارایی‌های واقعی", "DeFi, governance and real-world assets", False),
    "f8-c5": ("MEV روی زنجیره (تکمیلی)", "MEV on the chain (extra)", True),
    "f9-c5": ("پایتون برای داده", "Python for data", False),
}
TRACK = ("مسیر تخصصی (تکمیلی)", "Specialization track (extra)", True)
COURSE_F9C4 = ("مسیر تخصصی و پروژهٔ پژوهشی", "Specialization track & research project", False)


def now(lid):
    """the id a lesson has today"""
    return MOVED.get(lid, lid)


def taken(fid):
    """(courses, lessons) that faculty fid takes over from web3.py and tracks.py, in the order they are taught"""
    from . import tracks, web3
    ls = []
    for src, table in ((web3.LESSONS, WEB3), (tracks.LESSONS, TRACKS)):
        for L in src:
            new = table[L["id"]]
            if new.split("-")[0] != fid:
                continue
            x = copy.deepcopy(L)
            x["id"], x["course"] = new, new.split("-")[1]
            x["prereq"] = PREREQ.get(new) or [now(p) for p in L.get("prereq", [])]
            ls.append(x)
    ls.sort(key=lambda x: int(x["id"].rsplit("-l", 1)[1]))
    cs, seen = [], []
    for x in ls:                                     # web3 courses before the tracks
        if x["course"] not in seen:
            seen.append(x["course"])
    for c in sorted(seen, key=lambda c: (f"{fid}-{c}" not in COURSE, int(c[1:]))):
        t, en, opt = COURSE.get(f"{fid}-{c}") or (COURSE_F9C4 if fid == "f9" else TRACK)
        cs.append({"id": c, "title": t, "en": en, **({"opt": True} if opt else {})})
    order = [c["id"] for c in cs]
    ls.sort(key=lambda x: order.index(x["course"]))
    return cs, ls
