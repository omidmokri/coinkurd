#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
/tv/academy.json: what Entekhab TV shows of the academy (title, goal, four key points, two common mistakes, the film) for every
lesson, from the lessons themselves. Run it after lessons change:  python3 scripts/tv_academy.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import academy_data as AD  # noqa: E402

OUT = os.path.join(os.path.dirname(HERE), "tv", "academy.json")


def build():
    content, out = AD.load_content(), []
    for f in AD.FACULTIES:
        ls = [{"id": L["id"], "t": L["title"], "g": L["goal"], "k": L["key"][:4], "m": L["minutes"], "v": L.get("video") or None, "mk": L["mistakes"][:2]}
              for L in getattr(content.get(f["id"]), "LESSONS", [])]
        out.append({"id": f["id"], "n": f["n"], "i": f["icon"], "t": f["title"], "s": f["summary"], "L": ls})
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"v": 1, "f": out}, fh, ensure_ascii=False, separators=(",", ":"))
    return out


if __name__ == "__main__":
    print("tv academy:", sum(len(f["L"]) for f in build()), "lessons")
