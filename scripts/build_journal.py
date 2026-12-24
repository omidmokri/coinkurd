#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Builds /journal/ — the trade journal: the one place on the site where a trader's own trades are measured.

Owner's request (2026-12-24): every feature of a paid trade-journal service, free, on his own site. The page is a shell; the
tool is assets/journal/ (core.js = the arithmetic, candles.js = the candles of a trade, words.js = every word, app.js = the page).
Everything runs in the visitor's browser: no trade, file or address reaches the site. The quick journal of /me/ and /tools/
(ek_journal) is read live, so the site has one journal, not several. Run after build_pages.py.
Tests: node tests/test_journal.js, node tests/test_journal_candles.js, node tests/test_journal_page.mjs"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "13"
T = {
    "title": L("ژورنال معامله‌گر: معامله‌هایت را اندازه بگیر", "ژۆرناڵی بازرگان: مامەڵەکانت بپێوە", "Trade journal: measure your own trades"),
    "desc": L("ژورنال معاملهٔ رایگان: فایل صرافی یا بروکر را بیاور و ببین هر معامله نسبت به ریسکش چه کرد، کجا سود را پس دادی، کدام روش واقعاً لبه دارد و با قانون خروج دیگری چه می‌شد.",
              "ژۆرناڵی مامەڵەی بێبەرامبەر: فایلی ئاڵوگۆڕگە یان بڕۆکەر بهێنە و ببینە هەر مامەڵەیەک بەرامبەر مەترسییەکەی چی کرد، لە کوێ قازانجت گەڕاندەوە، کام ڕێباز بەڕاستی لێواری هەیە و بە یاسایەکی تری دەرچوون چی دەبوو.",
              "A free trade journal: bring your exchange or broker file and see what each trade did against its risk, where you gave profit back, which way of trading really has an edge, and what another exit rule would have done."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "local": L("معامله‌هایت فقط در مرورگر خودت می‌ماند. فایل، مبلغ و آدرس تو به سایت فرستاده نمی‌شود و هیچ کلید صرافی لازم نیست.",
               "مامەڵەکانت تەنها لە وێبگەڕی خۆتدا دەمێننەوە. فایل، بڕی پارە و ناونیشانت بۆ ماڵپەڕ نانێردرێن و هیچ کلیلێکی ئاڵوگۆڕگە پێویست نییە.",
               "Your trades stay in your own browser. No file, amount or address is sent to the site, and no exchange key is needed."),
    "method": L("روش حساب، بی‌پرده", "ڕێبازی حیساب، بێ پەردە", "How it is worked out, openly"),
}
METH = L([
    "R یعنی نتیجهٔ معامله تقسیم بر پولی که با حد ضرر اولیه به خطر انداخته بودی. معاملهٔ بدون حد ضرر R ندارد، مگر خودت در تنظیمات مبلغ ریسک هر معامله را بنویسی.",
    "بدترین و بهترین لحظه از کندل‌های یک‌دقیقه‌ای نزدیک ورود و خروج و یک‌ساعتهٔ میان آن‌ها می‌آید: اسپات بایننس، بعد فیوچرز بای‌بیت؛ فارکس، طلا و نقره از کندل‌های ۱۵ دقیقه‌ای و یک‌ساعتهٔ خود سایت؛ سهام بزرگ آمریکا، نفت و گاز از کندل‌های یک‌ساعتهٔ قرارداد دائمی‌شان در انبار سایت؛ شاخص US100 و US500 از هایپرلیکوئید، هر جا کندل داشته باشد. بعد از خروج، شش ساعت اول یک‌دقیقه‌ای، تا سه روز ۱۵ دقیقه‌ای و تا سی روز یک‌ساعته دنبال می‌شود. دقیقهٔ ورود و خروج کامل حساب می‌شود، پس این دو عدد می‌توانند کمی بزرگ‌تر از واقعیت باشند.",
    "اگر قیمت ورود روی کندل‌های آن لحظه نباشد (نماد یا ساعت فایل فرق داشته باشد)، آن معامله کنار گذاشته می‌شود و عددی برایش ساخته نمی‌شود.",
    "«احتمال واقعی بودن لبه» از آزمون t روی R معامله‌های خودت می‌آید. برای کمتر از ۵ معامله نشان داده نمی‌شود و زیر ۲۰ معامله موقت است. معامله‌ها مستقل فرض می‌شوند، که همیشه درست نیست.",
    "نمرهٔ کارنامه چهار بخش ۲۵ امتیازی دارد: لبهٔ ثابت‌شده، یکنواختی نتیجه‌ها، سود در برابر بیشترین افت، و تعداد معامله. فرمول ساختهٔ ماست و استاندارد جهانی نیست.",
    "در آزمایش قانون خروج، ورودت همان می‌ماند و فقط خروج عوض می‌شود. اگر حد ضرر و هدف در یک کندل باشند، حد ضرر حساب می‌شود. بهترین قانون روی نیمهٔ اول معامله‌ها انتخاب و روی نیمهٔ دوم سنجیده می‌شود.",
    "بینش‌ها فرق دو گروه از معامله‌های خودت را می‌سنجند. وقتی چند ده مقایسه انجام شود، چندتایی فقط از شانس چشمگیر می‌شوند؛ پس آن را سرنخ بدان، نه حکم.",
    "معاملهٔ یکسان از آدرس و از فایل یک بار شمرده می‌شود: همان نماد و جهت، زمان تا دو دقیقه، مقدار تا یک درصد و قیمت تا یک‌دهم درصد فرق. دو معاملهٔ شبیه در یک فایل، دو معامله می‌ماند.",
    "«خروج‌های خودت در برابر پلن» همان معامله را با حد ضرر و هدف‌های پلن روی همان کندل‌ها اجرا می‌کند و فرق را با بازهٔ ۹۰ درصد نشان می‌دهد. پلنی که بعداً بازسازی کرده‌ای جدا شمرده می‌شود، چون نتیجه را می‌دانستی.",
    "سه خطای خروج: به 1R رسید و بی‌سود بسته شد؛ حد ضرر خورد و بعد 1R یا بیشتر به سمتت رفت؛ با سود بسته شد و 2R یا بیشتر بعد از خروج ادامه داشت. فاصله تا بهترین قیمت است که کسی همه‌اش را نمی‌گیرد.",
    "مرتب‌کردن سبک: معاملهٔ سودده با زمان (زیر ۱ ساعت، زیر ۲۴ ساعت، بیشتر) و معاملهٔ زیان‌ده با فاصلهٔ حد ضرر (تا ۰٫۵ درصد، ۰٫۷۵ تا ۲ درصد، از ۳ درصد). میان این مرزها دست نمی‌خورد.",
    "احتمال ماه و فصل زیان‌ده از همان نتیجه‌های خودت و تعداد معامله در هفته می‌آید: هزاران ماه ساختگی، و سهم آن‌هایی که زیر شروع تمام شدند."],
    [
    "R واتە ئەنجامی مامەڵە دابەش بەسەر ئەو پارەیەی بە سنووری زیانی سەرەتا خستبووتە مەترسی. مامەڵەی بێ سنووری زیان R ی نییە، مەگەر خۆت لە ڕێکخستنەکاندا بڕی مەترسیی هەر مامەڵەیەک بنووسیت.",
    "خراپترین و باشترین سات لە مۆمی یەک خولەکیی نزیک چوونەژوورەوە و دەرچوون و مۆمی یەک کاتژمێریی نێوانیان دێت: سپۆتی بایننس، پاشان فیوچەرزی بایبیت؛ فۆرێکس، زێڕ و زیو لە مۆمی ١٥ خولەکی و یەک کاتژمێریی خودی ماڵپەڕ؛ پشکە گەورەکانی ئەمریکا، نەوت و گاز لە مۆمی یەک کاتژمێریی گرێبەستی هەمیشەییان لە کۆگای ماڵپەڕ؛ نیشاندەری US100 و US500 لە هایپەرلیکوید، هەر کوێ مۆمی هەبێت. دوای دەرچوون، شەش کاتژمێری یەکەم یەک خولەکی، تا سێ ڕۆژ ١٥ خولەکی و تا سی ڕۆژ یەک کاتژمێری بەدوادا دەچێت. خولەکی چوونەژوورەوە و دەرچوون بە تەواوی دەژمێردرێت، بۆیە ئەم دوو ژمارەیە دەتوانن کەمێک لە ڕاستی گەورەتر بن.",
    "ئەگەر نرخی چوونەژوورەوە لەسەر مۆمەکانی ئەو ساتە نەبێت (هێما یان کاتی فایل جیاواز بێت)، ئەو مامەڵەیە لادەبرێت و هیچ ژمارەیەکی بۆ دروست ناکرێت.",
    "«ئەگەری ڕاستەقینەبوونی لێوار» لە تاقیکردنەوەی t لەسەر R ی مامەڵەکانی خۆتەوە دێت. بۆ کەمتر لە ٥ مامەڵە پیشان نادرێت و لە خوار ٢٠ مامەڵە کاتییە. مامەڵەکان بە سەربەخۆ دادەنرێن، کە هەمیشە ڕاست نییە.",
    "نمرەی کارنامە چوار بەشی ٢٥ خاڵیی هەیە: لێواری سەلمێنراو، یەکسانیی ئەنجامەکان، قازانج بەرامبەر زۆرترین دابەزین، و ژمارەی مامەڵە. فۆرموولەکە دروستکراوی خۆمانە و ستانداردی جیهانی نییە.",
    "لە تاقیکردنەوەی یاسای دەرچووندا، چوونەژوورەوەت هەمان دەمێنێتەوە و تەنها دەرچوون دەگۆڕدرێت. ئەگەر سنووری زیان و ئامانج لە یەک مۆمدا بن، سنووری زیان دەژمێردرێت. باشترین یاسا لەسەر نیوەی یەکەم هەڵدەبژێردرێت و لەسەر نیوەی دووەم دەپێورێت.",
    "تێڕوانینەکان جیاوازیی دوو گرووپ لە مامەڵەکانی خۆت دەپێون. کاتێک چەند دەیەک بەراورد بکرێت، هەندێکیان تەنها بە هەڵکەوت سەرنجڕاکێش دەبن؛ بۆیە بە سەرەداو دایبنێ، نەک بڕیار.",
    "هەمان مامەڵە لە ناونیشان و لە فایل یەک جار دەژمێردرێت: هەمان هێما و ئاراستە، کات تا دوو خولەک، بڕ تا یەک لە سەد و نرخ تا یەک لە هەزار جیاوازی. دوو مامەڵەی لەیەکچوو لە یەک فایلدا، دوو مامەڵە دەمێننەوە.",
    "«دەرچوونەکانی خۆت بەرامبەر پلان» هەمان مامەڵە بە سنووری زیان و ئامانجەکانی پلان لەسەر هەمان مۆمەکان جێبەجێ دەکات و جیاوازییەکە بە مەودای ٩٠ لە سەد پیشان دەدات. ئەو پلانەی دواتر دروستت کردووەتەوە بە جیا دەژمێردرێت، چونکە ئەنجامت دەزانی.",
    "سێ هەڵەی دەرچوون: گەیشتە 1R و بێ قازانج داخرا؛ سنووری زیان لێدرا و پاشان 1R یان زیاتر بەرەو لات ڕۆیشت؛ بە قازانج داخرا و 2R یان زیاتر دوای دەرچوون درێژەی کێشا. مەوداکە تا باشترین نرخە کە کەس هەمووی ناگرێت.",
    "ڕێکخستنی شێواز: مامەڵەی قازانجدەر بە کات (کەمتر لە ١ کاتژمێر، کەمتر لە ٢٤ کاتژمێر، زیاتر) و مامەڵەی زیاندەر بە مەودای سنووری زیان (تا ٠٫٥ لە سەد، ٠٫٧٥ تا ٢ لە سەد، لە ٣ لە سەدەوە). نێوان ئەم سنوورانە دەستی لێ نادرێت.",
    "ئەگەری مانگ و وەرزی زیاندەر لە هەمان ئەنجامەکانی خۆت و ژمارەی مامەڵەی هەفتە دێت: هەزاران مانگی دروستکراو، و بەشی ئەوانەی لە خوار دەستپێک کۆتاییان هات."],
    [
    "R is a trade's result divided by the money its first stop put at risk. A trade without a stop has no R, unless you write in the settings how much you risk on a trade.",
    "The worst and best moments come from one-minute candles near the entry and the exit and hourly candles between them: Binance spot, then Bybit perpetuals; currency pairs, gold and silver from the site's own 15-minute and hourly candles; big US shares, oil and gas from the hourly candles of their perpetual contracts in the site's store; the US100 and US500 indices from Hyperliquid, where it has candles. After the exit the first six hours are followed by the minute, up to three days by 15 minutes and up to thirty days by the hour. The minutes of the entry and the exit count in full, so both figures can be a little larger than what happened.",
    "If the entry price is not on the candles of that moment (another symbol, or another clock in the file), the trade is left out and no figure is made up for it.",
    "The chance that the edge is real comes from a t-test on the R of your own trades. It is not shown under 5 trades and is early under 20. Trades are taken as independent, which is not always so.",
    "The record score has four parts of 25: a proven edge, steadiness, result against the deepest fall, and the number of trades. The formula is our own, not a world standard.",
    "In the exit rule test your entries stay as they were and only the exits change. If one candle holds both the stop and the target, the stop counts. The best rule is chosen on the first half of the trades and judged on the second.",
    "Insights compare two groups of your own trades. When dozens of comparisons are made, a few look striking by luck alone, so take them as leads, not verdicts.",
    "The same trade from an address and from a file is counted once: same symbol and side, times within two minutes, size within one percent and prices within a tenth of a percent. Two alike trades inside one file stay two trades.",
    "Your own exits against the plan: the same trade is run with the plan's stop and targets on the same candles, and the difference is shown with its 90% range. Plans you rebuilt later are counted apart, because you knew the result.",
    "Three exit habits: was at 1R and closed with nothing; the stop was hit and the price then went 1R or more your way; closed in profit and 2R or more came after. The distance is to the best price, which nobody takes in full.",
    "Sorting styles: winners by time held (under 1 hour, under 24, longer), losers by the distance of the stop (up to 0.5%, 0.75 to 2%, from 3%). What lies between is left alone.",
    "The chance of a losing month and quarter comes from your own results and your trades a week: thousands of made-up months, and the share of them that ended below the start."])


def page():
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><p class='note'>🔒 {e(T['local'][lg])}</p>")

    def meth(lg):
        return f"<details class='rc-meth'><summary>{T['method'][lg]}</summary><ul>{''.join(f'<li>{e(x)}</li>' for x in METH[lg])}</ul></details>"

    js = "".join(f"<script src='/assets/journal/{f}.js?v={VER}' defer></script>" for f in ("words", "core", "candles", "view", "model-core", "arc-core", "arc", "look", "model", "app"))
    body = BR.tri(intro) + "<div id='jx'><p class='mut'>…</p></div>" + BR.tri(meth) + f"<script>{BR.LANG_JS}</script>" + js
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": T["title"]["en"], "description": T["desc"]["en"],
          "applicationCategory": "FinanceApplication", "operatingSystem": "Any", "url": "https://entekhab.net/journal/",
          "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    css = "".join(f"<link rel='stylesheet' href='/assets/journal/{f}.css?v={VER}'>" for f in ("journal", "arc", "look", "view"))
    extra = f"<style>{BR.RCSS}</style>{css}<script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("journal/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("journal:", url)


if __name__ == "__main__":
    main()
