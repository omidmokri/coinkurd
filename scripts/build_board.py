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
VER = "2"          # the same number as BV in assets/pad/board.js
T = {
    "title": L("تختهٔ طراحی آنلاین برای کلاس و تحلیل", "تەختەی وێنەکێشانی ئۆنلاین بۆ وانە و شیکاری", "Online drawing board for classes and charts"),
    "desc": L("تختهٔ بی‌نهایت و رایگان برای تدریس و تحلیل: قلم روان، شکل، متن فارسی و کوردی، صفحه‌بندی و ارائه، چارت واقعی با بازپخش، فیبوناچی، معامله با ریسک و پاداش و کندل دستی. بدون ثبت‌نام و بدون اینترنت هم کار می‌کند.",
              "تەختەیەکی بێسنوور و بێبەرامبەر بۆ وانە و شیکاری: پێنووسی نەرم، شێوە، دەقی کوردی و فارسی، پەڕە و پێشکەشکردن، چارتی ڕاستەقینە لەگەڵ لێدانەوە، فیبۆناچی، مامەڵە بە مەترسی و پاداشت و مۆمی دەستی. بێ خۆتۆمارکردن، بێ ئینتەرنێتیش کار دەکات.",
              "A free, endless board for teaching and chart analysis: smooth pen, shapes, Persian and Kurdish text, pages and presenting, real charts with replay, Fibonacci, trades with risk and reward, candles by hand. No sign-up, and it works offline."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "h_tpl": L("درس‌های آماده", "وانە ئامادەکان", "Ready lessons"),
    "h_can": L("چه کارهایی می‌کند؟", "چی دەکات؟", "What it does"),
    "local": L("تخته‌ها فقط در مرورگر خودت می‌مانند و خودکار ذخیره می‌شوند. برای کامپیوتر دیگر یا نسخهٔ پشتیبان، فایل تخته بگیر و آنجا بازش کن.",
               "تەختەکان تەنها لە وێبگەڕی خۆتدا دەمێننەوە و خۆکار پاشەکەوت دەکرێن. بۆ کۆمپیوتەرێکی تر یان پاڵپشت، فایلی تەختە دابگرە و لەوێ بیکەرەوە.",
               "Boards stay in your own browser and save themselves. For another computer or a backup, download the board file and open it there."),
    "nojs": L("این صفحه به جاوااسکریپت نیاز دارد.", "ئەم پەڕەیە پێویستی بە جاڤاسکریپتە.", "This page needs JavaScript."),
}
CAN = [
    L("قلم با حساسیت فشار، ماژیک، پاک‌کن دقیق، خط و فلش که به شکل‌ها وصل می‌ماند و شکل دستی که خودش مرتب می‌شود", "پێنووس بە هەستیاریی فشار، هایلایتەر، سڕەوەی ورد، هێڵ و تیر کە بە شێوەکانەوە بەستراو دەمێننەوە و شێوەی دەستی کە خۆی ڕێک دەبێت",
      "Pressure-sensitive pen, highlighter, precise eraser, lines and arrows that stay attached to shapes, hand-drawn shapes that tidy themselves"),
    L("چارت واقعی کوین‌ها، طلا، ارزها و سهام بزرگ روی تخته؛ آینده را پنهان کن و کندل به کندل جلو برو", "چارتی ڕاستەقینەی دراوەکان، زێڕ، دراوە بیانییەکان و پشکی گەورە لەسەر تەختە؛ داهاتوو بشارەوە و مۆم بە مۆم بڕۆ پێشەوە",
      "Real charts of coins, gold, currencies and big shares on the board; hide the future and go forward candle by candle"),
    L("سطح، محدوده، کانال، فیبوناچی، چنگال، معامله با R:R، الگوهای HH/HL، سر و شانه و موج‌ها؛ روی چارت واقعی با قیمت واقعی", "ئاست، ناوچە، کەناڵ، فیبۆناچی، چنگاڵ، مامەڵە بە R:R، شێوازەکانی HH/HL، سەر و شان و شەپۆلەکان؛ لەسەر چارتی ڕاستەقینە بە نرخی ڕاستەقینە",
      "Levels, zones, channels, Fibonacci, pitchfork, trades with R:R, HH/HL, head and shoulders and waves; on a real chart they carry real prices"),
    L("صفحه‌بندی، حالت ارائهٔ تمام‌صفحه، لیزر، نورافکن و تایمر برای کلاس آنلاین", "پەڕەبەندی، دۆخی پێشکەشکردنی پڕ بە شاشە، لەیزەر، ڕووناککەرەوە و کاتژمێر بۆ وانەی ئۆنلاین",
      "Pages, full-screen presenting, laser pointer, spotlight and timer for online classes"),
    L("قیمت لحظه‌ای روی چارت تخته، پرده برای پنهان کردن جواب، و ضبط درس با صدا در کامپیوتر خودت", "نرخی ساتەوەختی لەسەر چارتی تەختە، پەردە بۆ شاردنەوەی وەڵام، و تۆمارکردنی وانە بە دەنگەوە لە کۆمپیوتەری خۆت",
      "The running price on the board's chart, a curtain that hides the answer, and recording the lesson with sound on your own computer"),
    L("عکس و PDF را روی تخته بیاور و رویش بنویس؛ خروجی PNG، PDF چندصفحه‌ای یا فایلی که دوباره باز می‌شود", "وێنە و PDF بهێنە سەر تەختە و لەسەری بنووسە؛ هەناردەی PNG، PDFی چەند پەڕەیی یان فایلێک کە دووبارە دەکرێتەوە",
      "Bring pictures and PDF onto the board and write on them; export PNG, a PDF of several pages, or a file that opens again"),
]
LESSONS = [("candle", L("ساختمان کندل", "پێکهاتەی مۆم", "Anatomy of a candle")), ("patterns", L("الگوهای کندلی", "شێوازەکانی مۆم", "Candle patterns")), ("trend", L("روند صعودی، نزولی و رنج", "ڕەوتی سەرکەوتوو، دابەزیو و تەخت", "Uptrend, downtrend and range")),
           ("levels", L("حمایت و مقاومت", "پاڵپشت و بەرگری", "Support and resistance")), ("fibo", L("اصلاح فیبوناچی", "گەڕانەوەی فیبۆناچی", "Fibonacci retracement")), ("risk", L("ریسک و پاداش", "مەترسی و پاداشت", "Risk and reward")),
           ("classic", L("الگوهای کلاسیک", "شێوازە کلاسیکەکان", "Classic patterns")), ("plan", L("پلن معامله", "پلانی مامەڵە", "Trade plan"))]


def page():
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><noscript><p class='note'>{e(T['nojs'][lg])}</p></noscript>")

    def foot(lg):
        les = "".join(f"<a class='bt' href='#t={k}' data-board='{k}'>{e(n[lg])}</a>" for k, n in LESSONS)
        can = "".join(f"<li>{e(x[lg])}</li>" for x in CAN)
        return (f"<p class='note'>🔒 {e(T['local'][lg])}</p><section class='ekwl'><h2>{e(T['h_tpl'][lg])}</h2><div class='ls'>{les}</div>"
                f"<h2>{e(T['h_can'][lg])}</h2><ul>{can}</ul></section>")

    js = "".join(f"<script src='/assets/board/{f}.js?v={VER}' defer></script>" for f in ("core", "store", "page"))
    body = BR.tri(intro) + f"<div id='bd' class='ekwl' data-v='{VER}'></div>" + BR.tri(foot) + f"<script>{BR.LANG_JS}</script>" + js
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": T["title"]["en"], "description": T["desc"]["en"],
          "applicationCategory": "EducationalApplication", "operatingSystem": "Any", "url": "https://entekhab.net/board/",
          "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    extra = f"<style>{BR.RCSS}</style><link rel='stylesheet' href='/assets/board/board.css?v={VER}'><script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("board/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("board:", url)


if __name__ == "__main__":
    main()
