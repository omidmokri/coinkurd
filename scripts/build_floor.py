#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Builds /floor/ — the shared space: playbooks, plans and live rooms under the visitor's one name on the site, in R only, over the chat's own network
(assets/floor/: floor-core.js = the protocol, floor.js = the page, floor.css). Open to everyone since 24 Dec 2026, on the owner's own word.

THE SWITCH is data/floor/site.json: "on": 0 closes the whole part for everyone (nothing is connected any more), "p"/"h"/"w" hide keys, posts and
words on the site, "mods" names the public keys that may hide things for everyone from the page itself.
  python3 scripts/build_floor.py             writes /floor/ into the site, connected to the chat's relays (run by CI)
  python3 scripts/build_floor.py --out DIR   writes DIR/floor/index.html to look at, without any network
Tests: node tests/test_floor.js, node tests/test_floor_page.mjs"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
import chrome  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "4"
T = {
    "title": L("فضای مشترک: پلی‌بوک، پلن و اجرای زنده", "فەزای هاوبەش: پلەیبووک، پلان و جێبەجێکردنی زیندوو", "The shared space: playbooks, plans and live execution"),
    "desc": L("پلی‌بوک، پلن و معاملهٔ زنده‌ات را با نامی که در سایت داری ثبت کن و ثبت‌های دیگران را ببین. همه چیز به R است؛ مبلغ، موجودی و حجم هیچ‌وقت منتشر نمی‌شود.",
              "پلەیبووک، پلان و مامەڵەی زیندووت بەو ناوەی لە ماڵپەڕەکەدا هەتە تۆمار بکە و تۆماری کەسانی تر ببینە. هەموو شتێک بە R ـە؛ بڕی پارە، باڵانس و قەبارە هەرگیز بڵاو ناکرێتەوە.",
              "Put your playbook, plans and live trades on the record under your name on this site, and read those of others. Everything is in R; amounts, balance and size are never published."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "note": L("هر نوشته ثبت یک عضو دربارهٔ خودش است. کسی آن را تأیید نکرده و سیگنال نیست.", "هەر نووسینێک تۆماری ئەندامێکە لەسەر خۆی. کەس پشتڕاستی نەکردووەتەوە و سیگناڵ نییە.",
              "Each post is one member's record, self-reported. Nobody has verified it and it is not a signal."),
    "pub": L("هر چه اینجا منتشر کنی عمومی است و روی کامپیوترهای عمومی کپی می‌شود؛ نمی‌شود آن را کامل پس گرفت.",
             "هەرچی لێرە بڵاوی بکەیتەوە گشتییە و لەسەر کۆمپیوتەری گشتی کۆپی دەکرێت؛ ناتوانرێت بە تەواوی وەربگیرێتەوە.",
             "Whatever you publish here is public and is copied to public computers; it cannot be fully taken back."),
    "rule": L("تبلیغ، لینک دعوت به کانال و گروه، قول سود و فروش سیگنال اینجا جا ندارد و پنهان می‌شود.",
              "ڕیکلام، لینکی بانگهێشت بۆ کەناڵ و گرووپ، بەڵێنی قازانج و فرۆشتنی سیگناڵ لێرە جێی نابێتەوە و دەشاردرێتەوە.",
              "Advertising, invitations to channels and groups, promised profit and the sale of signals have no place here and are hidden."),
    "nojs": L("این صفحه به جاوااسکریپت نیاز دارد.", "ئەم پەڕەیە پێویستی بە جاڤاسکریپتە.", "This page needs JavaScript."),
}


def page(root, relays=""):
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><p class='note fl-pub'><b>{e(T['pub'][lg])}</b></p><p class='note'>{e(T['note'][lg])} {e(T['rule'][lg])}</p>"
                f"<noscript><p class='note'>{e(T['nojs'][lg])}</p></noscript>")

    files = ("chat/noble", "chat/core", "journal/core", "journal/candles", "journal/arc-core", "floor/floor-core", "floor/shield", "floor/floor")
    js = "".join(f"<script src='/assets/{f}.js?v={VER}' defer></script>" for f in files)
    body = BR.tri(intro) + f"<div id='fl' class='fl' data-relays='{e(relays)}'><p class='mut'>…</p></div><script>{BR.LANG_JS}</script>" + js
    css = "".join(f"<link rel='stylesheet' href='/assets/{f}.css?v={VER}'>" for f in ("journal/journal", "floor/floor"))
    keep, BP.ROOT = BP.ROOT, root                      # BP.page writes under BP.ROOT
    try:
        BP.page("floor/", T["title"]["fa"], T["desc"]["fa"], body, f"<style>{BR.RCSS}</style>{css}<meta name='referrer' content='no-referrer'>")
    finally:
        BP.ROOT = keep
    path = os.path.join(root, "floor", "index.html")
    if relays:                                        # only a connected page may open WebSockets
        doc = open(path, encoding="utf-8").read()
        doc = re.sub(r"<html ", '<html data-csp="relays" ', doc, count=1)
        open(path, "w", encoding="utf-8").write(chrome.with_csp(doc))
    return path


def main(argv):
    if "--out" in argv and argv.index("--out") + 1 < len(argv):
        return print("floor:", page(os.path.abspath(argv[argv.index("--out") + 1])))
    print("floor:", page(BP.ROOT, "site"))
    BR.add_to_sitemap(["https://entekhab.net/floor/"])


if __name__ == "__main__":
    main(sys.argv[1:])
