#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""The weekly newsletter's issue: data/newsletter.json, read by the account service (cloudflare/account/src/news.js).

Written new with every site build, after its pages, from what the site already published and always the same for the same week: an issue is
named after its Thursday (12:00 UTC) and holds the articles that appeared in the seven days before it. Five of them, each
from another subject where there are enough, the easier ones first; one of the site's tools, taking turns; one of Omid's
sentences, taking turns. A week without a new article gives no issue. No prices.

    python scripts/newsletter.py [--out FILE] [--now 2026-12-31T13:00:00Z]
"""
import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import article_sched as AS          # noqa: E402

# the tools that take turns: addresses of the site's own menu, whose names and descriptions are used as they stand there
TOOLS = ["/market/", "/heatmap/", "/board/", "/academy/", "/calendar/", "/journal/", "/encyclopedia/", "/today/", "/opportunity/",
         "/strategy-lab/", "/games/", "/fear-greed/", "/unlocks/", "/etf/", "/derivatives/", "/money-flow/", "/safety/", "/podcast/", "/glossary/", "/compare/", "/liquidity/", "/studio/", "/dca/"]
LV = {"beginner": 0, "intermediate": 1, "advanced": 2}


def load(p, d=None):
    try:
        with open(os.path.join(ROOT, p), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return d


def cut(s, n=210):
    """a description at most n letters long, ended at a word"""
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0].rstrip("،,؛;:. ") + "…"


def krd(u):
    """the page's own Kurdish address, where the build made one"""
    return {"k": "/krd" + u} if os.path.isfile(os.path.join(ROOT, "krd", u.strip("/"), "index.html")) else {}


def issue(now, index, nav, quotes):
    d = now - timedelta(hours=12)
    end = datetime(d.year, d.month, d.day, 12, tzinfo=timezone.utc) - timedelta(days=(d.weekday() - 3) % 7)
    new = [x for x in index if (t := AS.publish_time(x)) and end - timedelta(days=7) <= t < end and AS.visible(x, now)
           and all((x.get(k) or {}).get(lg) for k in ("title", "dek") for lg in ("fa", "ckb"))]
    new.sort(key=lambda x: (LV.get(x.get("level"), 2), -AS.publish_time(x).timestamp(), x["slug"]))
    pick, seen = [], set()
    for turn in (0, 1):                      # first one of each subject, then whatever is left
        for x in new:
            if len(pick) < 5 and x not in pick and (turn or x.get("cat") not in seen):
                pick.append(x)
                seen.add(x.get("cat"))
    week, out = end.date().toordinal() // 7, {"id": end.date().isoformat(), "items": [
        {"u": f"/learn/articles/{x['slug']}/", "t": {lg: x["title"][lg] for lg in ("fa", "ckb")}, "d": {lg: cut(x["dek"][lg]) for lg in ("fa", "ckb")},
         "m": x.get("read_min") or 0, **krd(f"/learn/articles/{x['slug']}/")} for x in pick]}
    menu = {h: (t, desc) for c in nav for h, _i, t, desc in c["items"]}
    tools = [h for h in TOOLS if h in menu and menu[h][1]]
    if tools:
        t, desc = menu[tools[week % len(tools)]]
        out["tool"] = {"u": tools[week % len(tools)], "t": {lg: t[lg] for lg in ("fa", "ckb")}, "d": {lg: cut(desc[lg]) for lg in ("fa", "ckb")}, **krd(tools[week % len(tools)])}
    out["hub"] = krd("/learn/articles/")
    a, b = ({q["n"]: q["t"] for q in (quotes.get(lg) or {}).get("quotes", [])} for lg in ("fa", "ckb"))
    both = sorted(set(a) & set(b))
    if both:
        n = both[week * 37 % len(both)]
        out["quote"] = {"fa": a[n], "ckb": b[n]}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "newsletter.json"))
    ap.add_argument("--now")
    o = ap.parse_args()
    import chrome                    # the menu, only for its own words
    now = AS.parse(o.now) if o.now else datetime.now(timezone.utc)
    r = issue(now, (load("data/articles/index.json") or {}).get("items", []), chrome.NAV, {lg: load(f"data/quotes/{lg}.json", {}) for lg in ("fa", "ckb")})
    with open(o.out, "w", encoding="utf-8") as f:
        json.dump(r, f, ensure_ascii=False, separators=(",", ":"))
    print("newsletter", r["id"], len(r["items"]), "articles,", (r.get("tool") or {}).get("u"))


if __name__ == "__main__":
    main()
