#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""The homepage's selection (scripts/home_picks.py): only what is published, in three languages, with real addresses."""
import json
import os
import re
import sys
from datetime import date, datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import article_sched as AS  # noqa: E402
import home_picks as H  # noqa: E402

now = datetime.now(timezone.utc)
j = H.make(now)
idx = {x["slug"]: x for x in H.load("data", "articles", "index.json")["items"]}
assert len(j["art"]) >= 3 and len({a["k"]["en"] for a in j["art"]}) == len(j["art"]), "one article per market"
for a in j["art"]:
    slug = a["u"].split("/")[3]
    assert AS.visible(idx[slug], now, H.load("data", "articles", slug + ".json")), "not published yet: " + slug
    assert all(a["t"][g] and a["x"][g] for g in H.LG), slug
    assert not H.MIXED.search(a["t"]["fa"])
for g in H.LG:
    assert len(j["learn"][g]) == 4
    for x in j["learn"][g]:
        assert x["u"].startswith("/academy/") or os.path.exists(ROOT + x["u"]), x["u"]
for x in j["mkt"] + j["day"]:
    for g in H.LG:
        assert x["k"][g] and x["t"][g], x
        u = x["u"][g] if isinstance(x["u"], dict) else x["u"]
        assert re.fullmatch(r"/[a-z0-9/._#-]+", u), u
        if u.startswith(("/encyclopedia/t/", "/indicators/", "/charts/", "/etf/", "/lab/", "/quotes/")):
            assert os.path.exists(os.path.join(ROOT, u.strip("/"), "" if u.endswith(".html") else "index.html").rstrip("/")), u
assert not H.market(date(2030, 1, 1)), "an old number is never shown"
assert "t.me" not in json.dumps(j), "no channel posts"
assert H.cut("a" * 400).endswith("…")
print("home picks: ok ·", len(j["art"]), "articles,", len(j["mkt"]), "market,", len(j["day"]), "daily")
