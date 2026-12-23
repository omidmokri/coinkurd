#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""When an article of /learn/articles/ may be seen: one rule for every reader of data/articles.

The writer (scripts/articles.py) may write articles ahead of time and give each a "publish_at" (ISO-8601 UTC, e.g.
"2026-12-23T12:00:00Z") on the article JSON and on its data/articles/index.json item. Until that moment the article
does not exist for the site: no page, no hub card, no count, no feed, sitemap, search entry, related link or bot post.
Articles without publish_at (all the older ones) are public; their publish time is created_at, else their date.

    import article_sched as AS
    now = AS.now_utc()
    if AS.visible(item, now): ...            # item: an index.json item or a whole article (or both: visible(item, now, art))
    AS.publish_time(item)                    # aware UTC datetime (None if the item has no usable time at all)
    AS.publish_iso(item)                     # the same as "2026-12-23T12:00:00Z"

Tests (and only tests) may fix "now" with the environment variable ARTICLES_NOW (ISO-8601).
"""
import os
from datetime import datetime, timezone

__all__ = ["parse", "publish_time", "publish_iso", "visible", "now_utc", "sort_key"]

_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)


def parse(t):
    """ISO-8601 (with Z, an offset, or a bare YYYY-MM-DD) -> aware UTC datetime; None when unreadable"""
    if not t:
        return None
    s = str(t).strip()
    if s.endswith(("Z", "z")):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s if "T" in s or " " in s else s[:10] + "T00:00:00+00:00")
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def publish_time(*items):
    """the moment the article is (or was) published: publish_at, else created_at, else date — first item that has one"""
    for key in ("publish_at", "created_at", "date"):
        for it in items:
            if isinstance(it, dict):
                dt = parse(it.get(key))
                if dt:
                    return dt
    return None


def publish_iso(*items):
    dt = publish_time(*items)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ") if dt else ""


def now_utc():
    return parse(os.environ.get("ARTICLES_NOW")) or datetime.now(timezone.utc)


def visible(item, now=None, *more):
    """False while any of the given records (index item, article) carries a publish_at later than now"""
    now = now or now_utc()
    for it in (item, *more):
        if isinstance(it, dict) and it.get("publish_at"):
            dt = parse(it["publish_at"])
            if dt is None or dt > now:      # an unreadable time keeps the article hidden rather than leaking it early
                return False
    return True


def sort_key(*items):
    """newest first with sorted(..., key=sort_key, reverse=True)"""
    return publish_time(*items) or _EPOCH
