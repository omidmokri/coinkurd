#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Lessons that changed faculty (scripts/academy_content/moves.py): nothing lost, no id used twice, every old address and every
saved progress goes to the lesson's new place. Run: python3 tests/test_academy_moves.py   (the browser's part: test_academy_progress.mjs)"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import academy_check as AC  # noqa: E402
import academy_data as AD  # noqa: E402
from academy_content import moves as MV, tracks, web3  # noqa: E402

bad = []


def ok(c, m):
    if not c:
        bad.append(m)
        print("✗", m)


content = AD.load_content()
L = {x["id"]: (fid, x) for fid, m in content.items() for x in m.LESSONS}

# 1. the same table in the browser's script
js = open(os.path.join(ROOT, "assets", "academy.js"), encoding="utf-8").read()
m = re.search(r"var MOVED = \{(.*?)\};", js, re.S)
ok(m and dict(re.findall(r"'(f[\w-]+)': '(f[\w-]+)'", m.group(1))) == MV.MOVED, "MOVED in assets/academy.js differs from moves.py")
ok(re.search(r"FKEY = \{ f11: 'odm', f12: 'atlas' \}", js), "the faculties 11 and 12 must keep their progress under names of their own")

# 2. an old id is never a lesson of today, and every old id leads to one
for old, new in MV.MOVED.items():
    ok(old not in L, f"{old} is used again")
    ok(new in L, f"{old} -> {new}: no such lesson")
    ok(new not in MV.MOVED, f"{old} -> {new} moved on")
ok(all(re.match(r"f12-c(1[1-9]|2\d)-", i) for i in L if i.startswith("f12-")), "faculty 12 may only use courses c11 and up")
ok(all(int(re.match(r"f11-c(\d+)", i).group(1)) >= 6 for i in L if i.startswith("f11-")), "faculty 11 may only use courses c6 and up")

# 3. every lesson of the old faculties stands in exactly one place, whole
for src, table in ((web3.LESSONS, MV.WEB3), (tracks.LESSONS, MV.TRACKS)):
    ok({x["id"] for x in src} == set(table), "a lesson has no new place")
    ok(len(set(table.values())) == len(table), "two lessons share one place")
    for x in src:
        fid, y = L[table[x["id"]]]
        for k in x:
            if k not in ("id", "course", "prereq"):
                ok(x[k] == y[k], f"{x['id']} -> {y['id']}: {k} changed")
        ok(any(c["id"] == y["course"] for c in content[fid].COURSES), f"{y['id']}: its course is not listed")
ok(content["f7"].PROJECT2 == web3.PROJECT, "the old faculty's project is gone")

# 4. ODM: the same 15 lessons in both languages, still free, with its films
odm = content["f11"]
ok(len(odm.LESSONS) == 15 and len(odm.CKB) == 15 and AD.FAC["f11"].get("free"), "ODM is not whole")
vids = json.load(open(os.path.join(ROOT, "scripts/academy_content/odm/videos.json"), encoding="utf-8"))
ok(all((L_.get("video") or "") == vids.get(f"{L_['ch']:02d}", {}).get("fa", "") for L_ in odm.LESSONS), "an ODM film is missing")

# 5. rules of the lessons (sources, questions, prerequisites only from the same or an earlier faculty)
errs, n_l, n_q = AC.check()
ok(not errs, "academy_check: " + "; ".join(errs[:5]))

# 6. the bot moves a learner's progress the same way
import bot_academy as BA  # noqa: E402
p = {"read": ["f11-c1-l1", "f12-c3-l1", "f1-c1-l1"], "pass": ["f11-c4-l3", "f9-c5-l1"], "last": "f12-c8-l3", "qi": {"f11-c2-l2": 3}}
q = BA.prog({"ac": p})
ok(q["read"] == ["f7-c5-l1", "f11-c6-l1", "f1-c1-l1"], f"bot read: {q['read']}")
ok(q["pass"] == ["f9-c5-l1"], f"bot pass: {q['pass']}")
ok(q["last"] == "f11-c11-l3" and q["qi"] == {"f3-c5-l1": 3}, "bot last or qi")

# 7. built pages, when they are there: a forward at every old address
if os.path.isdir(os.path.join(ROOT, "academy", "f7")):
    for old, new in MV.MOVED.items():
        of, nf = old.split("-")[0], new.split("-")[0]
        want = [(f"academy/{of}/{old}", f"/academy/{nf}/{new}/")]
        if old in MV.ODM:
            want += [(f"{b}/academy/{of}/{old}", f"/krd/academy/{nf}/{new}/") for b in ("krd", "ckb")]
        for path, url in want:
            f = os.path.join(ROOT, *path.split("/"), "index.html")
            ok(os.path.exists(f) and f"location.replace('{url}'" in open(f, encoding="utf-8").read(), f"no forward at /{path}/")
    ok(os.path.exists(os.path.join(ROOT, "academy", "data", "map.js")), "no academy map")

print(f"{len(L)} lessons, {len(MV.MOVED)} moved, {len(bad)} problems")
sys.exit(1 if bad else 0)
