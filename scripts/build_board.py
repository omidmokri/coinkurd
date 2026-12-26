#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Builds /board/: the drawing board for classes: the visitor's boards and the door to the full-screen board.

The board is assets/board/: core.js (arithmetic, every element checked field by field), draw.js (its look), app.js (tools, pages, presenting), store.js
(IndexedDB «ek_board» in the visitor's own browser), words.js (fa, ckb, en), market.js (real candles: the site's store first), templates.js (lesson
pages), pdf.js (writes PDF; reads it with Mozilla's pdf.js in assets/vendor/pdfjs/, fetched only then), page.js (this page's list). The note pad opens the
same board through assets/pad/board.js. The page itself loads only core, store and page (small); the rest comes when a board opens.
Run after build_pages.py. Tests: node tests/test_board.mjs, PW=<folder with playwright-core and @sparticuz/chromium> node tests/board_e2e.mjs"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "8"          # the same number as BV in assets/pad/board.js
T = {
    "title": L("تختهٔ طراحی آنلاین برای کلاس، ایده و تحلیل", "تەختەی وێنەکێشانی ئۆنلاین بۆ وانە، بیرۆکە و شیکاری", "Online whiteboard for classes, ideas and charts"),
    "desc": L("وایت‌برد بی‌نهایت و رایگان برای هر کاری: ریاضی، زبان، علوم، برنامه‌ریزی، جلسه، نقشهٔ ذهنی و تحلیل بازار. ده جور قلم از روان‌نویس تا قلمو، شکل و فلش، متن فارسی و کوردی، هر رنگ زمینه، صفحه‌بندی و ارائه. بدون ثبت‌نام و بدون اینترنت هم کار می‌کند.",
              "تەختەیەکی سپی بێسنوور و بێبەرامبەر بۆ هەموو کارێک: بیرکاری، زمان، زانست، پلاندانان، کۆبوونەوە، نەخشەی مێشک و شیکاریی بازاڕ. دە جۆر پێنووس لە نەرمنووسەوە تا فڵچە، شێوە و تیر، دەقی کوردی و فارسی، هەر ڕەنگێکی پاشبنەما، پەڕە و پێشکەشکردن. بێ خۆتۆمارکردن، بێ ئینتەرنێتیش کار دەکات.",
              "A free, endless whiteboard for anything: maths, languages, science, planning, meetings, mind maps and market analysis. Ten kinds of pen from rollerball to brush, shapes and arrows, Persian and Kurdish text, any background colour, pages and presenting. No sign-up, and it works offline."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "h_tpl": L("تخته‌های آماده", "تەختە ئامادەکان", "Ready boards"),
    "h_can": L("چه کارهایی می‌کند؟", "چی دەکات؟", "What it does"),
    "local": L("تخته‌ها خودکار در مرورگر خودت ذخیره می‌شوند و بدون خواست خودت جایی نمی‌روند. برای نسخهٔ پشتیبان، فایل تخته بگیر.",
               "تەختەکان خۆکار لە وێبگەڕی خۆتدا پاشەکەوت دەکرێن و بەبێ خواستی خۆت ناچنە هیچ شوێنێک. بۆ پاڵپشت، فایلی تەختە دابگرە.",
               "Boards save themselves in your own browser and go nowhere unless you ask for it. For a backup, take the board as a file."),
    "nojs": L("این صفحه به جاوااسکریپت نیاز دارد.", "ئەم پەڕەیە پێویستی بە جاڤاسکریپتە.", "This page needs JavaScript."),
}
CAN = [
    L("ده جور قلم با هر اندازه‌ای: روان‌نویس، قلمو، خودکار، ماژیک، خودنویس، قلم خوشنویسی، مداد، گچ، آبرنگ و هایلایتر؛ با قلم نوری حساس به فشار است", "دە جۆر پێنووس بە هەر قەبارەیەک: نەرمنووس، فڵچە، جاف، ماجیک، مەرەکەب، خۆشنووسی، ڕەساس، تەباشیر، ئاوڕەنگ و هایلایتەر؛ بە پێنووسی دیجیتاڵی هەستیارە بە فشار",
      "Ten kinds of pen in any size: rollerball, brush, ballpoint, felt marker, fountain pen, calligraphy pen, pencil, chalk, watercolour and highlighter; pressure-sensitive with a stylus"),
    L("خط، فلش و شکل با دو کلیک یا یک کشیدن؛ نوار کوچک کنار هر شکل برای رنگ، پر کردن، ضخامت، نوع خط و قفل؛ با دو بار زدن، همهٔ تنظیمات", "هێڵ، تیر و شێوە بە دوو کلیک یان ڕاکێشانێک؛ شریتێکی بچووک لای هەر شێوەیەک بۆ ڕەنگ، پڕکردنەوە، ئەستووری، جۆری هێڵ و قفڵ؛ بە دوو جار لێدان، هەموو ڕێکخستنەکان",
      "Lines, arrows and shapes by two clicks or one drag; a small bar beside each for colour, fill, thickness, line style and lock; double press for every setting"),
    L("صفحه‌های آماده برای ریاضی، زبان، علوم، برنامه‌ریزی، بارش فکری و جلسه؛ کاغذ خط‌دار، شطرنجی و نت؛ نمودار هر تابعی که بنویسی", "پەڕەی ئامادە بۆ بیرکاری، زمان، زانست، پلاندانان، بارانی بیر و کۆبوونەوە؛ کاغەزی هێڵدار، چوارخانە و نۆتە؛ هێڵکاریی هەر نەخشەیەک کە بینووسیت",
      "Ready pages for maths, languages, science, planning, brainstorming and meetings; lined, squared and music paper; the graph of any function you type"),
    L("زمینهٔ تخته هر رنگی که دوست داری؛ نوشته‌ها و خط‌ها روی زمینهٔ روشن و تیره خوانا می‌مانند", "پاشبنەمای تەختە بە هەر ڕەنگێک حەزت لێیە؛ نووسین و هێڵەکان لەسەر پاشبنەمای ڕوون و تۆخ خوێندراو دەمێننەوە",
      "Any background colour you like; words and lines stay readable on light and dark"),
    L("چارت واقعی کوین‌ها، طلا، ارزها و سهام بزرگ روی تخته؛ آینده را پنهان کن و کندل به کندل جلو برو", "چارتی ڕاستەقینەی دراوەکان، زێڕ، دراوە بیانییەکان و پشکی گەورە لەسەر تەختە؛ داهاتوو بشارەوە و مۆم بە مۆم بڕۆ پێشەوە",
      "Real charts of coins, gold, currencies and big shares on the board; hide the future and go forward candle by candle"),
    L("سطح، محدوده، کانال، فیبوناچی، چنگال، معامله با R:R، الگوهای HH/HL، سر و شانه و موج‌ها؛ روی چارت واقعی با قیمت واقعی", "ئاست، ناوچە، کەناڵ، فیبۆناچی، چنگاڵ، مامەڵە بە R:R، شێوازەکانی HH/HL، سەر و شان و شەپۆلەکان؛ لەسەر چارتی ڕاستەقینە بە نرخی ڕاستەقینە",
      "Levels, zones, channels, Fibonacci, pitchfork, trades with R:R, HH/HL, head and shoulders and waves; on a real chart they carry real prices"),
    L("صفحه‌بندی، حالت ارائهٔ تمام‌صفحه، لیزر، نورافکن و تایمر برای کلاس آنلاین", "پەڕەبەندی، دۆخی پێشکەشکردنی پڕ بە شاشە، لەیزەر، ڕووناککەرەوە و کاتژمێر بۆ وانەی ئۆنلاین",
      "Pages, full-screen presenting, laser pointer, spotlight and timer for online classes"),
    L("اگر اهل بازار نیستی، ابزارهای ترید با یک کلیک کنار می‌روند", "ئەگەر کارت بە بازاڕ نییە، ئامرازەکانی ترەید بە یەک کلیک لادەچن", "Not into markets? The trading tools step aside with one click"),
    L("قیمت لحظه‌ای روی چارت تخته، پرده برای پنهان کردن جواب، و ضبط درس با صدا در کامپیوتر خودت", "نرخی ساتەوەختی لەسەر چارتی تەختە، پەردە بۆ شاردنەوەی وەڵام، و تۆمارکردنی وانە بە دەنگەوە لە کۆمپیوتەری خۆت",
      "The running price on the board's chart, a curtain that hides the answer, and recording the lesson with sound on your own computer"),
    L("عکس و PDF را روی تخته بیاور و رویش بنویس؛ خروجی PNG، PDF چندصفحه‌ای یا فایلی که دوباره باز می‌شود", "وێنە و PDF بهێنە سەر تەختە و لەسەری بنووسە؛ هەناردەی PNG، PDFی چەند پەڕەیی یان فایلێک کە دووبارە دەکرێتەوە",
      "Bring pictures and PDF onto the board and write on them; export PNG, a PDF of several pages, or a file that opens again"),
    L("رأی دادن با شکلک و شمردنش، نظر روی هر چیز تخته، ویدیوی یوتیوب داخل تخته، خط‌کش و دستهٔ برگه‌های یادداشت", "دەنگدان بە ئیمۆجی و ژماردنی، سەرنج لەسەر هەر شتێکی تەختە، ڤیدیۆی یوتیوب لەناو تەختە، ڕاستە و کۆمەڵێک پەڕەی تێبینی",
      "Votes with emoji and their count, comments on anything on the board, YouTube videos inside the board, a ruler and sets of sticky notes"),
    L("کلاس زنده: لینک یا کد را به شاگردها بده تا همان لحظه تخته را ببینند؛ خودت می‌گویی چه کسی بکشد، قفل می‌کنی و هر که را خواستی بیرون می‌کنی", "وانەی زیندوو: لینک یان کۆدەکە بدە بە قوتابییەکان تا هەمان ساتدا تەختەکە ببینن؛ خۆت دەڵێیت کێ بکێشێت، قفڵی دەکەیت و هەر کەسێکت ویست دەریدەکەیت",
      "Live class: give students a link or a code and they see the board as you draw; you choose who may draw, lock it, and remove anyone"),
    L("با ورود به «فضای من»، تخته‌ها روی کامپیوترهای دیگرت هم باز می‌شوند؛ رمزشده ذخیره می‌شوند و کسی جز خودت آنها را نمی‌خواند", "بە چوونەژوورەوەی «بۆشاییی من»، تەختەکان لە کۆمپیوتەرەکانی تریشتدا دەکرێنەوە؛ بە کۆدکراوی هەڵدەگیرێن و جگە لە خۆت کەس ناتوانێت بیانخوێنێتەوە",
      "Signed in to My space, your boards open on your other computers too; they are stored encrypted and nobody but you can read them"),
]
# the ready boards by subject: (words, [(key in assets/board/templates.js, name)])
BOARDS = [
    (L("ریاضی", "بیرکاری", "Maths"), [("axes", L("دستگاه مختصات", "سیستەمی پۆتانەکان", "Coordinate plane")), ("numline", L("محور اعداد", "هێڵی ژمارەکان", "Number line")), ("fracwall", L("دیوار کسرها", "دیواری کەرتەکان", "Fraction wall")), ("times", L("جدول ضرب", "خشتەی لێکدان", "Times table")), ("solids", L("حجم‌ها", "تەنەکان", "Solids"))]),
    (L("زبان و علوم", "زمان و زانست", "Languages and science"), [("vocab", L("واژه‌های تازه", "وشە نوێیەکان", "New words")), ("tense", L("زمان فعل‌ها", "کاتی کردارەکان", "Verb tenses")), ("elements", L("جدول تناوبی", "خشتەی خولی", "Periodic table")), ("watercycle", L("چرخهٔ آب", "سووڕی ئاو", "Water cycle")), ("solar", L("منظومهٔ شمسی", "کۆمەڵەی خۆر", "Solar system"))]),
    (L("برنامه، ایده و جلسه", "پلان، بیرۆکە و کۆبوونەوە", "Plans, ideas and meetings"), [("week", L("برنامهٔ هفته", "پلانی هەفتە", "Weekly plan")), ("timeline", L("خط زمان", "هێڵی کات", "Timeline")), ("matrix", L("فوری و مهم", "بەپەلە و گرنگ", "Urgent and important")), ("mind", L("نقشهٔ ذهنی", "نەخشەی مێشک", "Mind map")), ("brain", L("بارش فکری", "بارانی بیر", "Brainstorm")), ("meet", L("صورت‌جلسه", "کۆنووسی کۆبوونەوە", "Meeting notes"))]),
    (L("کاغذ", "کاغەز", "Papers"), [("blank", L("سفید", "سادە", "Blank")), ("plines", L("خط‌دار", "هێڵدار", "Lined")), ("pgrid", L("شطرنجی", "چوارخانە", "Squared")), ("pmusic", L("نت موسیقی", "نۆتەی مۆسیقا", "Music"))]),
    (L("تحلیل بازار", "شیکاریی بازاڕ", "Market analysis"), [("candle", L("ساختمان کندل", "پێکهاتەی مۆم", "Anatomy of a candle")), ("patterns", L("الگوهای کندلی", "شێوازەکانی مۆم", "Candle patterns")), ("trend", L("روند صعودی، نزولی و رنج", "ڕەوتی سەرکەوتوو، دابەزیو و تەخت", "Uptrend, downtrend and range")),
     ("levels", L("حمایت و مقاومت", "پاڵپشت و بەرگری", "Support and resistance")), ("fibo", L("اصلاح فیبوناچی", "گەڕانەوەی فیبۆناچی", "Fibonacci retracement")), ("risk", L("ریسک و پاداش", "مەترسی و پاداشت", "Risk and reward")), ("classic", L("الگوهای کلاسیک", "شێوازە کلاسیکەکان", "Classic patterns")), ("plan", L("پلن معامله", "پلانی مامەڵە", "Trade plan"))]),
]


def page():
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><noscript><p class='note'>{e(T['nojs'][lg])}</p></noscript>")

    def foot(lg):
        les = "".join(f"<h3>{e(g[lg])}</h3><div class='ls'>" + "".join(f"<a class='bt' href='#t={k}' data-board='{k}'>{e(n[lg])}</a>" for k, n in q) + "</div>" for g, q in BOARDS)
        can = "".join(f"<li>{e(x[lg])}</li>" for x in CAN)
        return (f"<p class='note'>🔒 {e(T['local'][lg])}</p><section class='ekwl'><h2>{e(T['h_tpl'][lg])}</h2>{les}"
                f"<h2>{e(T['h_can'][lg])}</h2><ul>{can}</ul></section>")

    js = "".join(f"<script src='/assets/board/{f}.js?v={VER}' defer></script>" for f in ("core", "store", "page"))
    body = BR.tri(intro) + f"<div id='bd' class='ekwl' data-v='{VER}'></div>" + BR.tri(foot) + f"<script>{BR.LANG_JS}</script>" + js
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": T["title"]["en"], "description": T["desc"]["en"],
          "applicationCategory": "EducationalApplication", "operatingSystem": "Any", "url": "https://entekhab.net/board/",
          "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    # the list's place with the cloud line and the class button, which come once our server has answered
    extra = f"<style>{BR.RCSS}#bd{{min-height:182px}}@media(max-width:700px){{#bd{{min-height:344px}}}}</style><link rel='stylesheet' href='/assets/board/board.css?v={VER}'><script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("board/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("board:", url)


if __name__ == "__main__":
    main()
