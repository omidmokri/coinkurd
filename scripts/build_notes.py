#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Builds /notes/: every note the visitor wrote with the site's note pad, in one place.

The page is a shell. The pad itself is assets/pad/: pad.js (the handle and the key N on every page), pad-app.js (the panel, the
store and this page), board.js (the whiteboard), pad.css. Notes stay in the visitor's own browser (keys ek_pad_0 … ek_pad_15, small chart pictures ek_padp_0 … ek_padp_5);
the notes of the old notebook of /me/ (ek_notes) are brought in once, so the site has one place for notes, not two.
Run after build_pages.py. Test: node tests/test_pad.mjs <folder with node_modules/jsdom>"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "12"         # the same number as V in assets/pad/pad.js
T = {
    "title": L("یادداشت‌های من: دفترچه و تختهٔ طراحی", "تێبینییەکانم: دەفتەر و تەختەی وێنەکێشان", "My notes: note pad and whiteboard"),
    "desc": L("دفترچه‌ای که در همهٔ صفحه‌های سایت همراهت است: بنویس، برچسب بزن، روی تخته بکش و بعد همه را اینجا پیدا کن. هر یادداشت می‌داند در کدام صفحه و دربارهٔ کدام ارز یا معامله نوشته شده است.",
              "دەفتەرێک کە لە هەموو پەڕەکانی ماڵپەڕ لەگەڵتە: بنووسە، تاگی لێ بدە، لەسەر تەختە بکێشە و دواتر هەموویان لێرە بدۆزەرەوە. هەر تێبینییەک دەزانێت لە کام پەڕە و دەربارەی کام دراو یان مامەڵە نووسراوە.",
              "A note pad that stays with you on every page of the site: write, tag, draw on the whiteboard, then find it all here. Each note remembers the page, coin or trade it was written about."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "local": L("یادداشت‌ها در مرورگر خودت می‌مانند. اگر با حساب سایت وارد شده باشی، با حسابت هم همگام می‌شوند. برای نسخهٔ پشتیبان، خروجی JSON بگیر.",
               "تێبینییەکان لە وێبگەڕی خۆتدا دەمێننەوە. ئەگەر بە هەژماری ماڵپەڕ چوویتە ژوورەوە، لەگەڵ هەژمارەکەشت هاوکات دەبن. بۆ وەشانی پاڵپشت، هەناردەی JSON وەربگرە.",
               "Notes stay in your own browser. If you are signed in to the site, they also sync with your account. For a backup, export JSON."),
    "keys": L("کلید N در هر صفحه دفترچه را باز می‌کند؛ در بازار زنده Alt+N.", "کلیلی N لە هەر پەڕەیەک دەفتەرەکە دەکاتەوە؛ لە بازاڕی زیندوو Alt+N.", "The key N opens the pad on any page; on the live market it is Alt+N."),
    "nojs": L("این صفحه به جاوااسکریپت نیاز دارد.", "ئەم پەڕەیە پێویستی بە جاڤاسکریپتە.", "This page needs JavaScript."),
}


def page():
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><noscript><p class='note'>{e(T['nojs'][lg])}</p></noscript>")

    def foot(lg):
        return f"<p class='note'>{e(T['keys'][lg])}</p><p class='note'>🔒 {e(T['local'][lg])}</p>"

    js = "".join(f"<script src='/assets/pad/{f}.js?v={VER}' defer></script>" for f in ("pad", "pad-app"))
    body = BR.tri(intro) + "<div id='pn' class='ekpn pg'></div>" + BR.tri(foot) + f"<script>{BR.LANG_JS}</script>" + js
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": T["title"]["en"], "description": T["desc"]["en"],
          "applicationCategory": "UtilitiesApplication", "operatingSystem": "Any", "url": "https://entekhab.net/notes/",
          "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    extra = f"<style>{BR.RCSS}</style><link rel='stylesheet' href='/assets/pad/pad.css?v={VER}'><script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("notes/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("notes:", url)


if __name__ == "__main__":
    main()
