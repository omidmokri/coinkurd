#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Keeps the package for GitHub Pages under GitHub's 1 GB.

The deploy uploads the working folder as it is, build caches included; on 2026-12-24 the package was 1.21 GB and
GitHub warned on every deploy that it might fail. The paths of scripts/pages_exclude.txt are moved aside just before
the upload and put back after it, so the repository, the other workflows and the steps after the upload have
everything as before.

  --hold DIR      moves them out of the site into DIR and prints how much that is
  --restore DIR   puts them back exactly where they were

It only works on a CI run's own copy (GITHUB_ACTIONS) or on a folder given with --root.
Run: python3 scripts/pages_trim.py --hold DIR | --restore DIR [--root DIR]      Test: python3 tests/test_pages_trim.py
"""
import argparse
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pages_exclude.txt")


def paths(listing=LIST):
    out = []
    with open(listing, encoding="utf-8") as f:
        for line in f:
            p = line.split("#", 1)[0].strip().strip("/")
            if not p:
                continue
            if ".." in p.split("/") or p in (".", "data") or not p.startswith("data/"):
                raise SystemExit(f"pages_exclude.txt: {p!r} is not a path inside data/")
            out.append(p)
    return out


def size(p):
    if os.path.isfile(p):
        return os.path.getsize(p)
    return sum(os.path.getsize(os.path.join(dp, fn)) for dp, _d, fns in os.walk(p) for fn in fns)


def hold(root, keep, listing=LIST):
    if os.path.isdir(keep) and os.listdir(keep):
        raise SystemExit(f"{keep} is not empty: something is held there already")
    done = []
    for p in paths(listing):
        src = os.path.join(root, p)
        if not os.path.exists(src):
            continue
        n = size(src)
        to = os.path.join(keep, p)
        os.makedirs(os.path.dirname(to), exist_ok=True)
        shutil.move(src, to)
        done.append((p, n))
    return done


def restore(root, keep, listing=LIST):
    n = 0
    for p in paths(listing):
        src, to = os.path.join(keep, p), os.path.join(root, p)
        if not os.path.exists(src):
            continue
        if os.path.exists(to):
            raise SystemExit(f"{p} exists again; the held copy stays in {keep}")
        os.makedirs(os.path.dirname(to), exist_ok=True)
        shutil.move(src, to)
        n += 1
    return n


def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--hold", metavar="DIR")
    g.add_argument("--restore", metavar="DIR")
    ap.add_argument("--root")
    o = ap.parse_args()
    if not o.root and not os.environ.get("GITHUB_ACTIONS"):
        raise SystemExit("this moves files: outside CI name a copy of the site with --root")
    root = os.path.abspath(o.root or ROOT)
    if o.hold:
        done = hold(root, os.path.abspath(o.hold))
        for p, n in done:
            print(f"  {n / 1e6:7.1f} MB  {p}")
        print(f"package: {sum(n for _p, n in done) / 1e6:.0f} MB of build files left out; {size(root) / 1e6:.0f} MB to publish (before compression)")
    else:
        print(f"package: {restore(root, os.path.abspath(o.restore))} paths put back")


if __name__ == "__main__":
    main()
