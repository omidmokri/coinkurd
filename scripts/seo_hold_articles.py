#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The articles whose time has not come stay out of what the site publishes.

The owner's queue (data/articles/, one article every four hours) holds the whole text of months of articles. No page of
theirs is built before its time (scripts/article_sched.py), but the deploy uploads the working folder as it is, so
/data/articles/<slug>.json of a June article opened on the site in December, and anyone could publish it first.

  --hold DIR      moves out of data/articles/, into DIR: every article that is not visible yet, and the queue's own
                  folder (its titles); index.json keeps only the visible articles. Run just before the upload.
  --restore DIR   puts everything back exactly as it was. update.yml still reads the queue after the upload (whether
                  today's article exists, how many titles are left), so it restores right after.

Nothing on the site, in the apps or in the bots reads these files from the site: the pages are built from them here,
and article-post.yml (Telegram), owner-l10n.yml and the writers read them from the repository, which this never
touches: it only works on a CI run's own copy (GITHUB_ACTIONS) or on a folder given with --root.

Run: python3 scripts/seo_hold_articles.py --hold DIR | --restore DIR [--root DIR]
Test: python3 tests/test_seo_small.py
"""
import argparse
import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import article_sched as AS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def hold(root, keep, now=None):
    """-> (articles held, articles left on the site)"""
    now = now or AS.now_utc()
    adir = os.path.join(root, "data", "articles")
    if not os.path.isdir(adir):
        return 0, 0
    if os.path.isdir(keep) and os.listdir(keep):
        raise SystemExit(f"{keep} is not empty: something is held there already")
    os.makedirs(keep, exist_ok=True)
    index = os.path.join(adir, "index.json")
    idx = load(index) or {}
    by = {x.get("slug"): x for x in idx.get("items") or [] if isinstance(x, dict)}
    held, left = set(), 0
    for fn in sorted(os.listdir(adir)):
        p = os.path.join(adir, fn)
        if fn == "index.json" or fn.startswith("_") or not fn.endswith(".json"):
            continue
        a = load(p)
        slug = fn[:-5]
        if isinstance(a, dict) and AS.visible(by.get(slug), now, a):
            left += 1
            continue
        shutil.move(p, os.path.join(keep, fn))           # not due yet, or unreadable: never published
        held.add(slug)
    if os.path.isdir(os.path.join(adir, "queue")):
        shutil.move(os.path.join(adir, "queue"), os.path.join(keep, "queue"))
    if os.path.isfile(index):
        shutil.copy2(index, os.path.join(keep, "index.json"))
        idx["items"] = [x for x in idx.get("items") or [] if x.get("slug") not in held and AS.visible(x, now)]
        with open(index, "w", encoding="utf-8") as f:
            json.dump(idx, f, ensure_ascii=False, indent=1)
    return len(held), left


def restore(root, keep):
    """everything held goes back to data/articles/ -> files and folders put back"""
    adir = os.path.join(root, "data", "articles")
    n = 0
    for fn in sorted(os.listdir(keep)) if os.path.isdir(keep) else []:
        to = os.path.join(adir, fn)
        if os.path.isdir(to):
            shutil.rmtree(to)
        elif os.path.exists(to):
            os.remove(to)
        shutil.move(os.path.join(keep, fn), to)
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
        raise SystemExit("this moves the queue's files: outside CI name a copy of the site with --root")
    root = os.path.abspath(o.root or ROOT)
    if o.hold:
        n, left = hold(root, os.path.abspath(o.hold))
        print(f"articles: {n} not due yet kept out of the published site; {left} published ones stay")
    else:
        print(f"articles: {restore(root, os.path.abspath(o.restore))} files and folders put back")


if __name__ == "__main__":
    main()
