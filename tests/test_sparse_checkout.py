#!/usr/bin/env python3
"""A job that takes only some files of the repository must take every script those files import.

2026-12-26: scripts/market.py began to import scripts/fresh.py; the job of «تار و پود» (weave-dir.yml) takes market.py but not fresh.py,
and the chance of the running four hours stood still from 08:00 UTC on while every run failed. This test reads the sparse-checkout lists of
all jobs, follows the imports of the listed scripts and names what is missing. Author: Omid Dabbaghchi Mokri.
"""
import ast
import glob
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(ROOT, "scripts")
bad = 0


def ok(name, cond, extra=""):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else "  " + extra))


def local_imports(path):
    """the modules of scripts/ that a script imports anywhere in it, functions included (an import guarded by try is optional)"""
    tree = ast.parse(open(path, encoding="utf-8").read())
    soft = {id(n) for t in ast.walk(tree) if isinstance(t, ast.Try) for b in t.body for n in ast.walk(b)}
    out = set()
    for n in ast.walk(tree):
        if id(n) in soft:
            continue
        names = [a.name for a in n.names] if isinstance(n, ast.Import) else [n.module] if isinstance(n, ast.ImportFrom) and n.module and not n.level else []
        out |= {x.split(".")[0] for x in names}
    return {m for m in out if os.path.isfile(os.path.join(S, m + ".py"))}


def closure(names):
    seen, todo = set(), list(names)
    while todo:
        m = todo.pop()
        if m in seen:
            continue
        seen.add(m)
        todo += local_imports(os.path.join(S, m + ".py"))
    return seen


jobs = 0
for f in sorted(glob.glob(os.path.join(ROOT, ".github", "workflows", "*.yml"))):
    text = open(f, encoding="utf-8").read()
    for name, job in (yaml.safe_load(text).get("jobs") or {}).items():
        lists = [str((s.get("with") or {}).get("sparse-checkout") or "") for s in job.get("steps") or [] if "checkout" in str(s.get("uses"))]
        lines = [x.strip().lstrip("/") for L in lists for x in L.split("\n") if x.strip()]
        if not lines or any(x.rstrip("/*") in ("scripts", "") for x in lines):
            continue
        have = {x[len("scripts/"):-3] for x in lines if re.fullmatch(r"scripts/\w+\.py", x)}
        if not have:
            continue
        jobs += 1
        miss = sorted(m for m in closure(have) - have)
        ok(f"{os.path.basename(f)} · {name}: takes every script its scripts import", not miss, "missing scripts/" + ", scripts/".join(m + ".py" for m in miss))
ok("such jobs were found", jobs > 0)
print("\nall passed" if not bad else f"\n{bad} failed")
sys.exit(1 if bad else 0)
