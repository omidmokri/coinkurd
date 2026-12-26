#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Site chrome for entekhab.net — ONE header, ONE footer and ONE mobile tab bar for every page.

  * Desktop (>= 1180px): mega-menu header with categories (no hamburger).
  * Mobile/tablet: compact top bar + bottom tab bar; the "All" tab opens a categorised sheet (built by assets/chrome.js).
  * Binance-style footer: brand + apps + community (social networks) + six link columns + legal row.

Labels carry all three languages in data attributes (data-fa / data-ckb / data-en); assets/chrome.js switches them when
the page language changes, so this file is the single source of truth for navigation.

CLI:  python3 scripts/chrome.py            -> inject/refresh the chrome in every static page of the repo
      (build_pages.py imports header()/footer()/bottom() for generated pages)
"""
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VER = "73"  # bump to bust caches of chrome.css / chrome.js
LANGS = ("fa", "ckb", "en")
# Arabic is a layer over the English page (assets/ar.js, scripts/i18n_ar.py). Its «ع» switch shows once the owner
# turns it on (the file data/ar_on), after the dictionaries are filled and checked.
AR_ON = os.path.exists(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "ar_on"))

# ---------------------------------------------------------------- icons (generic line glyphs, 24x24)
_P = {
    "home": '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    "gauge": '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4.5-6.5"/><circle cx="12" cy="18" r="1.3"/>',
    "terminal": '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9 3 3-3 3"/><path d="M13 15h4"/>',
    "coins": '<ellipse cx="9" cy="6.5" rx="6" ry="3"/><path d="M3 6.5v4.5c0 1.7 2.7 3 6 3"/><ellipse cx="15" cy="13.5" rx="6" ry="3"/><path d="M9 13.5V18c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/>',
    "thermo": '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0Z"/><path d="M12 9v7.5"/>',
    "pie": '<path d="M12 3v9h9"/><path d="M20.4 15.5A9 9 0 1 1 8.6 3.6"/>',
    "scale": '<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7 2.5 13a2.6 2.6 0 0 0 5 0Z"/><path d="m19 7-2.5 6a2.6 2.6 0 0 0 5 0Z"/><path d="M8 21h8"/>',
    "swords": '<path d="M3 3h4l10 10"/><path d="m14.5 15.5 2.5 2.5"/><path d="M21 3h-4L7 13"/><path d="m9.5 15.5-2.5 2.5"/><path d="m5 15 4 4"/><path d="m19 15-4 4"/><path d="m3.5 20.5 2-2"/><path d="m20.5 20.5-2-2"/>',
    "signal": '<path d="M5 19a10 10 0 0 1 0-14"/><path d="M19 5a10 10 0 0 1 0 14"/><path d="M8.5 15.5a5 5 0 0 1 0-7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><circle cx="12" cy="12" r="1.4"/>',
    "flask": '<path d="M9 3h6"/><path d="M10 3v6l-5.4 9.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9V3"/><path d="M7.4 15h9.2"/>',
    "dna": '<path d="M7 3c0 5 10 5 10 9s-10 4-10 9"/><path d="M17 3c0 5-10 5-10 9s10 4 10 9"/><path d="M8.6 6.5h6.8"/><path d="M8.6 17.5h6.8"/>',
    "rewind": '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5V9H8"/><path d="M12 8v4.2l3 1.8"/>',
    "calendar": '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h3v3H8z"/>',
    "news": '<rect x="3" y="4" width="15" height="16" rx="2"/><path d="M18 8h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2"/><path d="M7 8h7M7 12h7M7 16h4"/>',
    "archive": '<rect x="3" y="4" width="18" height="5" rx="1.2"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    "tag": '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
    "rss": '<circle cx="5.5" cy="18.5" r="1.4"/><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/>',
    "board": '<path d="M3 4.500h18v12H3z"/><path d="M12 16.500V21M8.500 21h7"/><path d="M7 12.500c2-5 4 1 5.500-2S16 8 17 9.500"/>',
    "calc": '<rect x="5" y="3" width="14" height="18" rx="2.2"/><path d="M8 7h8"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    "shield": '<path d="M12 3 4.5 6v6c0 4.9 3.2 8.2 7.5 9 4.3-.8 7.5-4.1 7.5-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    "code": '<path d="m8 8-5 4 5 4"/><path d="m16 8 5 4-5 4"/><path d="m14 4-4 16"/>',
    "cap": '<path d="m2 9 10-5 10 5-10 5Z"/><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 9v6"/>',
    "users": '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.4a3.2 3.2 0 0 1 0 5.2"/><path d="M18 14.3a6.5 6.5 0 0 1 3.5 5.7"/>',
    "calc": '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M8 6.5h8"/><path d="M8.5 11h0M12 11h0M15.5 11h0M8.5 14.5h0M12 14.5h0M15.5 14.5h0M8.5 18h0M12 18h0M15.5 18h0"/>',
    "brain": '<path d="M9.5 3A2.5 2.5 0 0 0 7 5.5 2.5 2.5 0 0 0 4.5 8c0 .9.5 1.7 1.2 2.1A2.5 2.5 0 0 0 4 12.5c0 1 .6 1.9 1.5 2.3A2.5 2.5 0 0 0 8 19c.7 0 1.4-.3 1.8-.8V3.4A2.5 2.5 0 0 0 9.5 3Z"/><path d="M14.5 3A2.5 2.5 0 0 1 17 5.5 2.5 2.5 0 0 1 19.5 8c0 .9-.5 1.7-1.2 2.1A2.5 2.5 0 0 1 20 12.5c0 1-.6 1.9-1.5 2.3A2.5 2.5 0 0 1 16 19c-.7 0-1.4-.3-1.8-.8V3.4A2.5 2.5 0 0 1 14.5 3Z"/><path d="M12 3v18"/>',
    "book": '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5Z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/><path d="M8 7h8"/>',
    "info": '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/>',
    "activity": '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
    "phone": '<rect x="6" y="2" width="12" height="20" rx="2.6"/><path d="M12 6.5v7"/><path d="m9 10.5 3 3 3-3"/><path d="M10.5 18h3"/>',
    "key": '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3"/><path d="m15.5 7.5 3 3"/>',
    "lock": '<rect x="4" y="10" width="16" height="11" rx="2.2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
    "file": '<path d="M14 3H6.2A1.2 1.2 0 0 0 5 4.2v15.6A1.2 1.2 0 0 0 6.2 21h11.6a1.2 1.2 0 0 0 1.2-1.2V8Z"/><path d="M14 3v5h5"/><path d="M8 13h8M8 17h5"/>',
    "grid": '<rect x="3" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2"/>',
    "speaker": '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    "chev": '<path d="m6 9 6 6 6-6"/>',
    "close": '<path d="M6 6l12 12M18 6 6 18"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>',
    "map": '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/>',
    "group": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 5.5 5"/>',
    "download": '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    "game": '<path d="M7 7h10a5 5 0 0 1 4.9 4.1l.9 4.7a2.6 2.6 0 0 1-4.5 2.2L16 15.500H8L5.700 18a2.6 2.6 0 0 1-4.5-2.200l.9-4.700A5 5 0 0 1 7 7Z"/><path d="M7.500 9.700v3.600M5.700 11.500h3.600M15.500 10.200h.01M18 12.700h.01"/>',
    "chat": '<path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    "library": '<path d="M3 20V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M13 20V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M3 20h18"/><path d="M6 8h2"/><path d="M16 8h2"/>',
    "eye": '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    "hourglass": '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 5 10 5 10 9s-10 4-10 9"/><path d="M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    "exit": '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
    "matrix": '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    "candles": '<path d="M7 3v18M17 3v18"/><rect x="4.5" y="7" width="5" height="9" rx="1"/><rect x="14.5" y="6" width="5" height="7" rx="1"/>',
    "robot": '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4"/><circle cx="12" cy="3" r="1.3"/><path d="M9 13h.01"/><path d="M15 13h.01"/><path d="M9.5 16.2h5"/>',
}


def icon(name, cls="ek-svg"):
    return (f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{_P[name]}</svg>')


def e(s):
    return html.escape(str(s), quote=True)


def tri(d, lang, cls="ek-i", tag="span", extra=""):
    """A label that carries all three languages; rendered in `lang`."""
    attrs = "".join(f' data-{k}="{e(d[k])}"' for k in LANGS)
    return f'<{tag} class="{cls}"{attrs}{extra}>{e(d[lang])}</{tag}>'


def aria(d, lang):
    """aria-label/title in `lang` + data-a* for the other languages."""
    return (f' aria-label="{e(d[lang])}" title="{e(d[lang])}"' + "".join(f' data-a{k}="{e(d[k])}"' for k in LANGS))


# ---------------------------------------------------------------- live counts (never hard-code them in a label)
_FA_D = "۰۱۲۳۴۵۶۷۸۹"
_AR_D = "٠١٢٣٤٥٦٧٨٩"


def num(n, lang="fa"):
    """عدد با رقم‌های همان زبان: فارسی ۱۳، سۆرانی ١٣، انگلیسی 13."""
    d = {"fa": _FA_D, "ckb": _AR_D}.get(lang)
    return "".join(d[int(c)] for c in str(n)) if d else str(n)


def n_fac():
    """شمار دانشکده‌های آکادمی — از academy_data خوانده می‌شود تا برچسب‌ها هرگز کهنه نشوند."""
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import academy_data as AD
        return len(AD.FACULTIES)
    except Exception:
        return 0


NFAC = n_fac()

def L(fa, ckb, en):
    return {"fa": fa, "ckb": ckb, "en": en}


# ---------------------------------------------------------------- navigation (single source of truth)
# Every page has one group, by what the visitor comes for, and no group holds more than twelve (owner, 2026-12-24: the
# groups kept growing, «یه کتگوری منطقی برای همه»). A new page goes where its question is asked:
#   mkt: what is the market doing now · data: order books, derivatives, on-chain and institutions behind the price ·
#   ana: indicators, back-tests and scanners · reality: what is true of what is said · news: everything to read or hear ·
#   tools: what the visitor does with their own money and time · learn: courses, books, reference · games: play and compete ·
#   sec: safety · more: the site itself. /station/ came back on 2026-12-24, rebuilt from scratch: in Games and on the homepage rail.
# Omid Dabbaghchi Mokri.
NAV = [
    {"k": "mkt", "t": L("بازار", "بازاڕ", "Markets"), "items": [
        ("/market/", "candles", L("بازار زنده", "بازاڕی زیندوو", "Live market"),
         L("مولتی‌چارت، بازپخش و بک‌تست، هشدار، دیده‌بان بازار و تقویم اقتصادی روی چارت", "چەند چارت پێکەوە، دووبارە پەخش و باکتێست، ئاگادارکەرەوە، چاودێری بازاڕ و ڕۆژژمێری ئابووری",
           "Multi-chart, replay and backtests, alerts, market watch and the economic calendar on the chart")),
        ("/coins/", "coins", L("کوین‌ها", "دراوەکان", "Coins"),
         L("پروفایل، قیمت زنده و تحلیل هر ارز", "پرۆفایل، نرخی زیندوو و شیکاریی هەر دراوێک", "Profile, live price and analysis for every coin")),
        ("/heatmap/", "grid", L("نقشهٔ حرارتی بازار", "نەخشەی گەرمیی بازاڕ", "Market heatmap"),
         L("۲۵۰ ارز به اندازهٔ ارزش بازار و رنگ حرکتشان، ۵ دقیقه تا ۱ سال، دوبعدی و سه‌بعدی", "٢٥٠ دراو بە قەبارەی بەهای بازاڕ و ڕەنگی جووڵەیان، ٥ خولەک تا ١ ساڵ، دوو و سێ ڕەهەندی",
           "250 coins sized by market cap and coloured by their move, 5 minutes to a year, in 2D and 3D")),
        ("/bubbles/", "coins", L("حباب‌های بازار", "بڵقەکانی بازاڕ", "Crypto bubbles"),
         L("بازار به شکل حباب‌های زنده: اندازه = شدت حرکت، رنگ = جهت آن", "بازاڕ وەک بڵقی زیندوو: قەبارە = هێزی جووڵە، ڕەنگ = ئاراستە", "The market as living bubbles: size = the move, colour = its direction")),
        ("/sectors/", "pie", L("بخش‌های بازار", "بەشەکانی بازاڕ", "Market sectors"),
         L("DeFi، هوش مصنوعی، RWA، میم و …", "DeFi، AI، RWA، میم و …", "DeFi, AI, RWA, memes and more")),
        ("/compare/", "scale", L("مقایسهٔ ارزها", "بەراوردی دراوەکان", "Compare coins"),
         L("مقایسهٔ داده‌محور دو ارز", "بەراوردی داتایی دوو دراو", "Data-driven head-to-head")),
        ("/fear-greed/", "thermo", L("شاخص ترس و طمع", "پێوەری ترس و تەماح", "Fear & Greed index"),
         L("احساسات امروز بازار و تاریخچهٔ آن", "هەستی ئەمڕۆی بازاڕ و مێژووەکەی", "Today's market mood and its history")),
        ("/sentiment/", "activity", L("شاخص احساسات اخبار", "پێوەری هەستی هەواڵ", "News sentiment index"),
         L("حس و حال اخبار امروز بازار", "هەستی هەواڵەکانی ئەمڕۆ", "Today's news mood")),
        ("/calendar/", "calendar", L("تقویم اقتصادی و فدرال رزرو", "ڕۆژژمێری ئابووری و فیدراڵ ڕیزێرڤ", "Economic calendar & Fed odds"),
         L("همهٔ خبرها به وقت تهران، عدد واقعی، واکنش بیت‌کوین، احتمالات FOMC و یادآوری", "هەموو هەواڵەکان بە کاتی خۆت، ژمارەی ڕاستەقینە، کاردانەوەی بیتکۆین، ئەگەرەکانی FOMC و ئاگادارکەرەوە",
           "Every release in your time zone, actuals, bitcoin's reaction, FOMC odds and reminders")),
        ("/unlocks/", "calendar", L("آنلاک توکن‌ها", "کردنەوەی تۆکنەکان", "Token unlocks"),
         L("چه توکنی کِی از قفل درمی‌آید و چقدر", "چ تۆکنێک کەی لە قوفڵ دەردەچێت و چەند", "Which tokens unlock, when and how many")),
        ("/dashboard/", "gauge", L("داشبورد هوشمند", "داشبۆردی زیرەک", "Smart dashboard"),
         L("رژیم بازار، اسکنر فرصت‌ها و امتیاز انتخاب", "ڕژێمی بازاڕ، سکانەری دەرفەت و خاڵی Entekhab", "Market regime, opportunity scanner, Entekhab score")),
    ]},
    {"k": "data", "t": L("داده‌ها", "داتا", "Data"), "items": [
        ("/charts/", "grid", L("رصدخانهٔ بازار", "ڕوانگەی بازاڕ", "Market Observatory"),
         L("نمودارهای مشتقات و آنچین: لیکوییدیشن، فاندینگ، آپشن‌ها، MVRV و چرخهٔ بیت‌کوین", "چارتەکانی دەرهاتەکان و ئانچین: لیکویدکردن، فەندینگ، ئۆپشنەکان، MVRV و خولی بیتکۆین",
           "Derivatives and on-chain charts: liquidations, funding, options, MVRV and the Bitcoin cycle")),
        ("/charts/liquidation-heatmap/", "thermo", L("نقشهٔ حرارتی لیکوییدیشن", "نەخشەی گەرمیی لیکویدکردن", "Liquidation heatmap"),
         L("برآورد سطوح لیکوییدیشن هر ارز، ۱۲ ساعت تا ۱ سال، زنده از Binance و Bybit", "خەمڵاندنی ئاستەکانی لیکویدکردنی هەر دراوێک، ١٢ کاتژمێر تا ١ ساڵ، زیندوو لە Binance و Bybitـەوە",
           "Estimated liquidation levels of any coin, 12 hours to a year, live from Binance and Bybit")),
        ("/liquidity/", "candles", L("نقدینگی و دفتر سفارش", "نەختینەیی و دەفتەری داواکاری", "Liquidity & order books"),
         L("نقشهٔ حرارتی زندهٔ دفتر سفارش، عمق بازار و لیکوییدیشن‌های همان لحظه", "نەخشەی گەرمیی زیندووی دەفتەری داواکاری، قووڵایی و لیکویدەکان", "Live order-book heatmap, market depth and liquidations as they happen")),
        ("/money-flow/", "activity", L("جریان پول بازار", "ڕەوتی پارەی بازاڕ", "Money flow"),
         L("ورود و خروج پول هر ارز و بخش، استیبل‌کوین، دامیننس و اهرم", "هاتن و ڕۆیشتنی پارەی هەر دراو و بەشێک، ستەیبڵکۆین، باڵادەستی و لێڤەرێج", "Money in and out of every coin and sector, stablecoins, dominance, leverage")),
        ("/derivatives/", "terminal", L("داشبورد مشتقات", "داشبۆردی دەرهاتەکان", "Derivatives"),
         L("فاندینگ، اوپن اینترست، لیکوییدیشن و لانگ/شورت", "فەندینگ، ئۆپن ئینتەرێست، لیکوید و لۆنگ/شۆرت", "Funding, open interest, liquidations, long/short")),
        ("/etf/", "pie", L("ETF و نهادها", "ETF و دامەزراوەکان", "ETFs & institutions"),
         L("جریان روزانهٔ ETFهای بیت‌کوین و اتریوم و خزانهٔ شرکت‌ها", "ڕەوتی ڕۆژانەی ETFی بیتکۆین و ئیسیریۆم و گەنجینەی کۆمپانیاکان", "Daily Bitcoin and Ether ETF flows and company treasuries")),
        ("/onchain/", "activity", L("تحلیل آنچین", "ئاناڵیزی ئانچین", "On-chain analysis"),
         L("خلاصهٔ تحلیل‌های آنچین به فارسی و کوردی", "پوختەی شیکارییە ئانچینەکان بە کوردی و فارسی", "On-chain analysis digests in Persian and Kurdish")),
        ("/charts/mvrv/", "activity", L("نمودارهای آنچین بیت‌کوین", "چارتەکانی ئانچینی بیتکۆین", "Bitcoin on-chain charts"),
         L("MVRV، NUPL، ذخایر صرافی‌ها، ماینرها و شاخص‌های چرخه، هر روز از ۲۰۱۰", "MVRV، NUPL، یەدەگی ئاڵوگۆڕگەکان، ماینەرەکان و پێوەرەکانی خول، هەموو ڕۆژێک لە ٢٠١٠ـەوە",
           "MVRV, NUPL, exchange reserves, miners and cycle measures, every day since 2010")),
        ("/whales/", "activity", L("رادار نهنگ‌ها", "ڕاداری نەهەنگەکان", "Whale radar"),
         L("انتقال‌های بزرگ روی زنجیره", "گواستنەوە گەورەکان", "Large on-chain transfers")),
        ("/terminal/", "terminal", L("ترمینال", "تێرمیناڵ", "Terminal"),
         L("مشتقات، لیکوئیدها، جریان سرمایه و کره‌زمین", "مەشتەقە، لیکوێد، ڕەوتی سەرمایە و گۆی زەوی", "Derivatives, liquidations, capital flow, globe")),
        ("/world/", "globe", L("جهان زنده", "جیهانی زیندوو", "The world, live"),
         L("جمعیت، بیت‌کوین، نفت، CO₂ و سلامت ثانیه به ثانیه، با منبع؛ و ساخت پست برای شبکه‌های اجتماعی",
           "دانیشتووان، بیتکۆین، نەوت، CO₂ و تەندروستی چرکە بە چرکە، بە سەرچاوە؛ و دروستکردنی پۆست بۆ تۆڕە کۆمەڵایەتییەکان",
           "Population, Bitcoin, oil, CO₂ and health second by second, with sources — and posts for social media")),
    ]},
    {"k": "ana", "t": L("تحلیل", "شیکاری", "Analysis"), "items": [
        ("/indicators/", "signal", L("اندیکاتورهای اختصاصی", "ئیندیکاتۆرە تایبەتەکان", "Signature indicators"),
         L("سیگنال‌های اندیکاتورهای Coin_Kurd در TradingView", "سیگناڵی ئیندیکاتۆرەکانی Coin_Kurd لە TradingView", "Signals from Coin_Kurd's TradingView indicators")),
        ("/lab/", "flask", L("آزمایشگاه بازار", "تاقیگەی بازاڕ", "Market lab"),
         L("حافظهٔ بازار، مونت‌کارلو و بک‌تست", "بیرەوەریی بازاڕ، مۆنتی‌کارلۆ و باک‌تێست", "Market memory, Monte Carlo, backtests")),
        ("/strategy-lab/", "flask", L("آزمایشگاه استراتژی", "تاقیگەی ستراتیژ", "Strategy lab"),
         L("قانون خودت را بک‌تست کن: آزمون جایگشت و واک-فوروارد", "یاسای خۆت باکتێست بکە: جێگۆڕکێ و واک-فۆروارد", "Back-test your own rule: permutation test and walk-forward")),
        ("/studio/", "code", L("استودیو پاین", "ستۆدیۆی پاین", "Pine Studio"),
         L("کد Pine را زنده روی نمودار ببین، بک‌تست کن، اسکرینر، اسمارت مانی و پیش‌بینی Kronos", "کۆدی Pine زیندوو ببینە، باکتێست، سکانەر، سمارت مەنی و پێشبینیی Kronos", "Run Pine live on the chart, back-test, screen, Smart Money and Kronos forecasts")),
        ("/replay/", "rewind", L("بازپخش بازار", "دووبارە پەخشی بازاڕ", "Market replay"),
         L("بازار در هر لحظه از گذشته", "بازاڕ لە هەر ساتێکی ڕابردوو", "The market at any past moment")),
        ("/dna/", "dna", L("DNA بازار", "DNAی بازاڕ", "Market DNA"),
         L("ژن‌های هر ارز و ارزهای مشابه", "جینەکانی هەر دراو و دراوە هاوشێوەکان", "Each coin's genes and look-alikes")),
        ("/regime/", "activity", L("رادار رژیم بازار", "ڕاداری دۆخی بازاڕ", "Market-regime radar"),
         L("احتمال صعودی، نزولی، خنثی یا پرنوسان بودن بازار", "ئەگەری بەرزبوونەوە، دابەزین، مامناوەند یان هەڵاوسان", "How likely bull, bear, sideways or high volatility is")),
        ("/anomalies/", "signal", L("شکارچی ناهنجاری", "ڕاوکەری نائاسایی", "Anomaly hunter"),
         L("حجم، قیمت، OI و فاندینگ غیرعادی امروز", "قەبارە، نرخ، OI و فاندینگی نائاسایی ئەمڕۆ", "Today's unusual volume, price, OI and funding")),
        ("/roundtable/", "users", L("میزگرد مشاوره", "میزگردی ئامۆژگاری", "The Roundtable"),
         L("پنج تحلیل‌گر هوش مصنوعی، شواهدشان و راهنمای پرسیدن", "پێنج شیکارکەری AI و ڕێنمایی پرسیار", "Five AI analysts, their evidence and how to ask")),
    ]},
    {"k": "reality", "t": L("واقعیت‌سنج", "ڕاستی‌پێو", "Reality check"), "items": [
        ("/reality/", "eye", L("واقعیت‌سنج انتخاب", "ڕاستی‌پێوی Entekhab", "Entekhab reality check"),
         L("فاصلهٔ حرف و واقعیت بازار، با دادهٔ قابل‌بازبینی", "مەودای قسە و ڕاستیی بازاڕ", "The gap between what the market says and does")),
        ("/track-record/", "lock", L("کارنامهٔ واقعی کانال", "کارنامەی ڕاستەقینەی کەناڵ", "The channel's real record"),
         L("بعد از پست‌ها چه شد، در برابر ساعت‌های تصادفی", "دوای پۆستەکان چی ڕوویدا، بەرامبەر کاتژمێرە هەڕەمەکییەکان", "After the posts, against random hours")),
        ("/ledger/", "lock", L("دفتر عملکرد سیگنال‌ها", "تۆماری ئەنجامی سیگناڵەکان", "Signal ledger"),
         L("هر پیش‌بینی با قفل زمانی؛ دقت واقعی هر منبع", "هەر پێشبینییەک بە قوفڵی کات؛ وردیی ڕاستەقینە", "Time-locked calls and each source's real accuracy")),
        ("/truth/", "scale", L("آزمایشگاه حقیقت سیگنال‌ها", "تاقیگەی ڕاستیی سیگناڵەکان", "Signal Truth Lab"),
         L("پس از کارمزد، برون‌نمونه، با اصلاح آزمون چندگانه", "دوای کرێ، دەرەوەی نموونە، بە ڕاستکردنەوەی تاقیکردنەوە زۆرەکان", "Net of costs, out-of-sample, corrected for multiple tests")),
        ("/silent-exit/", "exit", L("خروج خاموش", "چوونەدەرەوەی بێدەنگ", "Silent exit"),
         L("تناقض حرف و عمل نهنگ‌ها", "ناکۆکیی قسە و کرداری نەهەنگەکان", "When whales' actions contradict the talk")),
        ("/hype/", "hourglass", L("نیمه‌عمر هیاهو", "نیوەتەمەنی هایپ", "Hype half-life"),
         L("عمر و اثر واقعی روایت‌های بازار", "تەمەن و کاریگەریی چیرۆکەکانی بازاڕ", "How long narratives live and what they move")),
        ("/opportunity/", "calc", L("هزینه فرصت تومان", "تێچووی دەرفەتی تمەن", "Toman opportunity cost"),
         L("اگر دلار یا طلا می‌خریدید امروز چقدر داشتید؟", "ئەگەر دۆلار یان زێڕت بکڕیایە چەندت دەبوو؟", "What if you had bought dollars or gold instead?")),
        ("/iran-friction/", "gauge", L("اصطکاک محلی ایران", "لێکخشانی ناوخۆیی ئێران", "Iran friction score"),
         L("تتر، اسپرد صرافی‌ها، اینترنت و اخبار محلی", "تەتەر، سپرێدی ئاڵوگۆڕ، ئینتەرنێت و هەواڵ", "Tether gap, exchange spread, internet, local news")),
        ("/iran-correlation/", "matrix", L("همبستگی محلی", "پەیوەندیی ناوخۆیی", "Local correlation"),
         L("کریپتو در برابر دلار، تتر، طلا و سکه", "کریپتۆ بەرامبەر دۆلار، تەتەر، زێڕ و سکە", "Crypto vs dollar, tether, gold, coins")),
    ]},
    {"k": "news", "t": L("خبر و مقاله", "هەواڵ و وتار", "News"), "items": [
        ("/today/", "calendar", L("امروز در بازار", "ئەمڕۆ لە بازاڕ", "Today in the market"),
         L("۲۴ ساعت گذشته در یک صفحه", "٢٤ کاتژمێری ڕابردوو لە یەک پەڕەدا", "The last 24 hours on one page")),
        ("/crypto-news/", "news", L("اخبار کریپتو", "هەواڵی کریپتۆ", "Crypto news"),
         L("خلاصهٔ اخبار روز بازار", "پوختەی هەواڵەکانی ڕۆژ", "Today's crypto news, summarised")),
        ("/daily/", "calendar", L("گزارش روزانه", "ڕاپۆرتی ڕۆژانە", "Daily report"),
         L("خلاصهٔ هوشمند هر روز بازار", "پوختەی زیرەکی هەر ڕۆژێکی بازاڕ", "A smart summary of every market day")),
        ("/weekly/", "news", L("مجلهٔ هفتگی", "گۆڤاری هەفتانە", "Weekly magazine"),
         L("مرور هفته و مهم‌ترین رویدادها", "پێداچوونەوەی هەفتە و گرنگترین ڕووداوەکان", "The week in review")),
        ("/dossier/", "news", L("پرونده‌های تحلیلی", "دۆسیە شیکارییەکان", "Analysis dossiers"),
         L("تحلیل عمیق رویدادهای مهم روز", "شیکاری قووڵی ڕووداوە گرنگەکان", "Deep dives on the day's key stories")),
        ("/learn/articles/", "news", L("مقاله‌های بازار", "وتارەکانی بازاڕ", "Market articles"),
         L("هر روز یک مقالهٔ تازه دربارهٔ همهٔ بازارها، علمی و کاربردی، هر بند با منبعش", "هەموو ڕۆژێک وتارێکی نوێ دەربارەی هەموو بازاڕەکان، زانستی و کرداری، هەر بڕگەیەک بە سەرچاوەکەیەوە",
           "A new article every day on every market, rigorous and practical, every paragraph linked to its source")),
        ("/podcast/", "news", L("پادکست روزانه بازار کریپتو", "پۆدکاستی ڕۆژانەی بازاڕی کریپتۆ", "Daily crypto podcast"),
         L("هر روز ۱۹:۰۰ تهران، به چهار زبان", "هەموو ڕۆژێک ١٩:٠٠ تاران، بە چوار زمان", "Every day 19:00 Tehran, in four languages")),
        # Omid Dabbaghchi Mokri's own quotes on markets (data/quotes/<fa|ckb|en>.json), also the line of the day on /me/
        ("/quotes/", "chat", L("جمله‌های بازار", "ڕستەکانی بازاڕ", "Market quotes"),
         L("جمله‌های امید دباغچی مکری دربارهٔ ریسک، چرخه‌ها، ذهن معامله‌گر و آیندهٔ پول",
           "ڕستەکانی ئومێد دەباغچی مکری دەربارەی مەترسی، خولەکان، مێشکی مامەڵەکار و داهاتووی پارە",
           "Omid Dabbaghchi Mokri's lines on risk, cycles, the trader's mind and the future of money")),
        ("/#feed", "archive", L("آرشیو مطالب", "ئەرشیڤی بابەتەکان", "Post archive"),
         L("همهٔ تحلیل‌های کانال Coin_Kurd", "هەموو شیکارییەکانی کەناڵی Coin_Kurd", "Every analysis from the Coin_Kurd channel")),
        ("/#hall", "tag", L("دسته‌بندی‌ها", "پۆلەکان", "Categories"),
         L("مطالب بر اساس موضوع", "بابەتەکان بەپێی بابەت", "Posts by topic")),
        ("/feed.xml", "rss", L("خوراک RSS", "فیدی RSS", "RSS feed"),
         L("دریافت خودکار مطالب تازه", "وەرگرتنی ئۆتۆماتیکی بابەتی نوێ", "New posts, automatically")),
    ]},
    {"k": "tools", "t": L("ابزارها", "ئامرازەکان", "Tools"), "items": [
        ("/trader/", "gauge", L("مسیر تریدر: چهار سطح", "ڕێڕەوی بازرگان: چوار ئاست", "The trader's path: four levels"),
         L("مبتدی تا فوق‌حرفه‌ای، هر کدام با زبان خودش: ورود، ریسک و تارگت", "سەرەتایی تا زۆر پرۆفیشناڵ، هەریەکە بە زمانی خۆی: چوونەژوورەوە، مەترسی و ئامانج",
           "Beginner to super-pro, each in its own words: entry, risk and target")),
        ("/journal/", "archive", L("ژورنال معامله‌گر", "ژۆرناڵی مامەڵەکار", "Trade journal"),
         L("فایل صرافی را بیاور؛ کارنامه، پلی‌بوک، پلن، بینش‌ها و آزمایش قانون خروج", "فایلی ئاڵوگۆڕگەکەت بهێنە؛ کارنامە، پلەیبووک، پلان، تێڕوانین و تاقیکردنەوەی یاسای دەرچوون",
           "Bring your exchange's file: record, playbooks, plans, insights and exit-rule tests")),
        ("/tools/", "calc", L("ابزارهای معامله‌گر", "ئامرازەکانی بازرگان", "Trader tools"),
         L("حجم پوزیشن، ریسک، تبدیل و مقایسه", "قەبارەی پۆزیشن، ڕیسک، گۆڕین و بەراورد", "Position size, risk, converter, compare")),
        ("/dca/", "calc", L("DCA یا خرید یکجا؟", "DCA یان کڕینی یەکجار؟", "DCA or lump sum?"),
         L("شبیه‌ساز با قیمت واقعی و همهٔ تاریخ‌های شروع", "هاوشێوەکەر بە نرخی ڕاستەقینە و هەموو بەروارەکانی دەستپێک", "Simulator on real prices, every start date")),
        ("/dex/", "globe", L("معامله در صرافی غیرمتمرکز", "مامەڵە لە ئاڵوگۆڕگەی نامەرکەزی", "Trade on a DEX"),
         L("Hyperliquid و CoW Swap با کیف پول خودتان", "Hyperliquid و CoW Swap بە جزدانی خۆت", "Hyperliquid and CoW Swap from your own wallet")),
        ("/trade-bot/", "robot", L("ربات معامله‌گر انتخاب", "بۆتی بازرگانیی ئینتیخاب", "Entekhab trading bot"),
         L("توزیع متن‌باز Freqtrade، خودمیزبان — توصیهٔ مالی نیست", "دابەشکردنی سەرچاوەکراوەی Freqtrade، خۆمیوانداری — ئامۆژگاریی دارایی نییە", "A self-hosted, open-source Freqtrade distribution — not financial advice")),
        ("/time/", "calendar", L("تبدیل تاریخ و تقویم", "گۆڕینی ڕێکەوت و ڕۆژژمێر", "Date converter & calendar"),
         L("شمسی، میلادی و قمری، تعطیلات، سن و ساعت جهانی", "هەتاوی، زایینی و کۆچی، پشووەکان، تەمەن و کاتژمێری جیهانی", "Solar, Gregorian and lunar dates, holidays, age, world clock")),
        ("/chat/", "chat", L("چت انتخاب", "چاتی ئینتیخاب", "Entekhab Chat"),
         L("گفت‌وگوی ناشناس بر اساس مکان؛ بدون حساب، شماره و سرور", "گفتوگۆی بێناو بەپێی شوێن؛ بێ هەژمار، ژمارە و سێرڤەر", "Anonymous chat by place; no account, no phone number, no server")),
        ("/floor/", "chat", L("فضای مشترک تریدرها", "فەزای هاوبەشی بازرگانان", "Traders' shared space"),
         L("پلی‌بوک، پلن و اتاق زنده با همان نام «فضای من»؛ همه چیز به R و بدون مبلغ", "پلەیبووک، پلان و ژووری زیندوو بە هەمان ناوی «بۆشاییی من»؛ هەموو شتێک بە R و بێ بڕی پارە", "Playbooks, plans and live rooms under your My space name; all in R, no amounts")),
        ("/notes/", "file", L("یادداشت‌های من", "تێبینییەکانم", "My notes"),
         L("دفترچه‌ای که در همهٔ صفحه‌ها همراهت است", "دەفتەرێک کە لە هەموو پەڕەکان لەگەڵتە", "The note pad that follows you on every page")),
        ("/board/", "board", L("تختهٔ طراحی کلاس", "تەختەی وێنەکێشانی وانە", "Class drawing board"),
         L("تختهٔ بی‌نهایت برای هر درس و هر کاری: ده جور قلم، شکل، صفحهٔ آماده و چارت واقعی", "تەختەی بێسنوور بۆ هەموو وانە و کارێک: دە جۆر پێنووس، شێوە، پەڕەی ئامادە و چارتی ڕاستەقینە", "An endless board for any subject: ten pens, shapes, ready pages and real charts")),
        ("/me/", "user", L("فضای من", "بۆشاییی من", "My space"),
         L("واچ‌لیست، هشدارها و معاملهٔ آزمایشی", "لیستی چاودێری، ئاگادارکەرەوە و مامەڵەی تاقیکاری", "Watchlist, alerts and paper trading")),
    ]},
    {"k": "learn", "t": L("آموزش", "فێربوون", "Learn"), "items": [
        ("/map/", "map", L("نقشهٔ یادگیری", "نەخشەی فێربوون", "Learning map"),
         L("هر چیزی که باید بلد باشید، روی یک نقشه — با تیک زدن پیشرفت", "هەر شتێک کە دەبێت بیزانیت، لەسەر یەک نەخشە — بە نیشانەکردنی پێشکەوتن", "Everything there is to learn on one map — tick your way through it")),
        ("/learn/", "cap", L("مسیر یادگیری", "ڕێڕەوی فێربوون", "Learning path"),
         L("از مبتدی تا پیشرفته، همراه آزمون", "لە سەرەتاییەوە تا پێشکەوتوو، لەگەڵ تاقیکردنەوە", "Beginner to advanced, with quizzes")),
        ("/academy/", "cap", L("آکادمی کریپتو", "ئەکادیمیای کریپتۆ", "Crypto Academy"),
         L(f"{num(NFAC)} دانشکده از صفر تا حرفه‌ای، با آزمون و شبیه‌ساز", f"{num(NFAC, 'ckb')} کۆلێژ لە سفرەوە تا پرۆفیشناڵ، بە تاقیکردنەوە و سیمولەیتەر", f"{NFAC} faculties, zero to pro, with quizzes and a simulator")),
        ("/academy/psychology/", "brain", L("روان‌شناسی معامله‌گر", "دەروونناسیی بازرگان", "Trader psychology"),
         L("سنجش، تحلیل رفتار، ژورنال و مغز سه‌بعدی", "پێوان، شیکاری ڕەفتار، ژۆرناڵ و مێشکی سێ‌ڕەهەندی", "Assessment, behaviour analysis, journal and a 3D brain")),
        ("/academy/lab/", "flask", L("آزمایشگاه آکادمی", "تاقیگەی ئەکادیمیا", "Academy lab"),
         L("شبیه‌ساز معامله، بک‌تست و ماشین‌حساب‌ها", "سیمولەیتەری مامەڵە، باکتێست و ژمێرەرەکان", "Paper trading, backtests and calculators")),
        ("/class/", "calendar", L("کلاس شبانه", "وانەی شەوانە", "Nightly class"),
         L("هر شب ۲۰:۰۰ تهران در دیسکورد", "هەموو شەوێک ٢٠:٠٠ تاران لە دیسکۆرد", "Every night 20:00 Tehran on Discord")),
        ("/bitcoin/", "hourglass", L("درک بیت‌کوین", "تێگەیشتن لە بیتکۆین", "Understanding Bitcoin"),
         L("۲۱ میلیون، ۳۳ هاوینگ، قیف بازنشستگی و فیلم آموزشی به فارسی و کوردی", "٢١ ملیۆن، ٣٣ هاڵڤینگ، قیفی خانەنشینی و فیلمی فێرکاری بە کوردی و فارسی",
           "21 million, 33 halvings, the retirement funnel and a short film in Persian and Kurdish")),
        ("/satoshi/", "eye", L("داستان ساتوشی", "چیرۆکی ساتۆشی", "Satoshi's story"),
         L("از مقالهٔ ۹ صفحه‌ای تا سکوت، در ۱۲ بلاک؛ و شبکهٔ زندهٔ امروز: نقشهٔ تک‌تک تراکنش‌ها و جست‌وجوی هر تراکنش یا آدرس", "لە توێژینەوەی ٩ لاپەڕەییەوە تا بێدەنگی، لە ١٢ بلۆکدا؛ و تۆڕی زیندووی ئەمڕۆ: نەخشەی هەموو مامەڵەکان و گەڕان بەدوای هەر مامەڵە یان ناونیشانێکدا",
           "From a nine-page paper to silence, in twelve blocks; and today's live network: every transaction on a map, any transaction or address looked up")),
        ("/kids/", "cap", L("بیت‌کوین برای کودکان", "بیتکۆین بۆ منداڵان", "Bitcoin for Juniors"),
         L("برنامهٔ درسی آزاد و رایگان برای ۸ تا ۱۲ سال: ۶ فصل و ۲۱ فعالیت با بازی، قصه و کاردستی — به فارسی، کوردی و انگلیسی",
           "بەرنامەی وانەیی کراوە و بێبەرامبەر بۆ ٨ تا ١٢ ساڵ: ٦ بەش و ٢١ چالاکی بە یاری، چیرۆک و دەستکاری — بە فارسی، کوردی و ئینگلیزی",
           "A free, open curriculum for ages 8–12: 6 modules and 21 activities of games, stories and crafts — in Persian, Kurdish and English")),
        ("/encyclopedia/", "library", L("دانشنامهٔ بازارهای مالی", "زانستنامەی بازاڕە داراییەکان", "Encyclopedia of financial markets"),
         L("۵۰۶ مدخل به فارسی، کوردی و انگلیسی، با فرمول و منبع", "٥٠٦ خاڵ بە فارسی، کوردی و ئینگلیزی، بە فۆرموڵ و سەرچاوە", "506 entries in Persian, Kurdish and English, with formulas and sources")),
        ("/glossary/", "book", L("واژه‌نامه", "فەرهەنگ", "Glossary"),
         L("اصطلاحات کریپتو به زبان ساده", "زاراوەکانی کریپتۆ بە زمانی سادە", "Crypto terms in plain words")),
        ("/library/", "library", L("کتابخانهٔ بازارهای مالی", "کتێبخانەی بازاڕە داراییەکان", "Financial markets library"),
         L("فیلم، مستند، کتاب، ابزار و منبع آموزشی رایگان — با معرفی فارسی، کوردی و انگلیسی",
           "فیلم، دۆکیۆمێنتاری، کتێب، ئامراز و سەرچاوەی فێرکاریی بێبەرامبەر — بە فارسی، کوردی و ئینگلیزی",
           "Films, documentaries, books, tools and free courses — described in Persian, Kurdish and English")),
    ]},
    {"k": "games", "t": L("بازی‌ها", "یارییەکان", "Games"), "items": [
        # the Bitcoin Arcade (games/<id>/, scripts/build_arcade.py) and The Trading Game, on one page: scripts/build_games.py
        ("/games/", "game", L("بازی‌های بیت‌کوین", "یارییەکانی بیتکۆین", "Bitcoin games"),
         L("هفت بازی سه‌بعدی با گاوصندوق ۲۱ بیت‌کوین، و یک بازی آموزشی ترید؛ رایگان و بدون پول واقعی",
           "حەوت یاریی سێ‌ڕەهەندی بە گەنجینەی ٢١ بیتکۆین، و یارییەکی فێرکاریی ترەید؛ بێبەرامبەر و بەبێ پارەی ڕاستەقینە",
           "Seven 3D games with a 21-bitcoin vault, and a trading learning game; free, with no real money")),
        ("/station/", "globe", L("جهان انتخاب", "جیهانی ئینتیخاب", "Entekhab world"),
         L("پایگاهی روی ماه که خودت روشنش می‌کنی: شش مأموریت، ماه‌نورد و بلوک‌های واقعی بیت‌کوین", "بنکەیەک لەسەر مانگ کە خۆت دایدەگیرسێنیت: شەش ئەرک، مانگڕەو و بلۆکی ڕاستەقینەی بیتکۆین",
           "A base on the Moon that you light up: six missions, a rover and real Bitcoin blocks")),
        ("/predict/", "rewind", L("بازی پیش‌بینی", "یاری پێشبینی", "Prediction game"),
         L("پیش‌بینی کن، امتیاز بگیر", "پێشبینی بکە، خاڵ وەربگرە", "Predict and earn points")),
        ("/leaderboard/", "users", L("جدول برترین‌های معاملهٔ آزمایشی", "خشتەی باشترینەکانی مامەڵەی تاقیکاری", "Paper-trading leaderboard"),
         L("معامله با پول مجازی در ربات، با قیمت ثبت‌شدهٔ بایننس", "مامەڵە بە پارەی مەجازی لە بۆت، بە نرخی تۆمارکراوی بایننس", "Virtual-money trades in the bot, Binance-priced")),
    ]},
    # owner 2026-12-22 («روی منو سایت هم امنیت رو اضافه کن»): security has its own group; the scam check left Tools for it.
    # Inside the Android app, assets/chrome.js turns this group into the app's own screens (phone guard, app firewall).
    # Omid Dabbaghchi Mokri.
    {"k": "sec", "t": L("امنیت", "ئاسایش", "Security"), "items": [
        ("/safety/", "shield", L("بررسی کلاهبرداری", "پشکنینی فێڵبازی", "Scam check"),
         L("لینک، توکن، آدرس کیف پول، پیام و فایل", "بەستەر، تۆکن، ناونیشانی جزدان، نامە و فایل", "Link, token, wallet address, message and file")),
        ("/app/", "phone", L("آنتی‌ویروس گوشی و ویندوز", "دژەڤایرۆسی مۆبایل و ویندۆز", "Antivirus for phone and Windows"),
         L("اپ اندروید و ویندوز با محافظ و فایروال", "ئەپی ئەندرۆید و ویندۆز بە پارێزەر و فایەروۆڵ", "Android and Windows apps with guard and firewall")),
        ("/extension/", "globe", L("افزونهٔ محافظ مرورگر", "پێوەکراوی پارێزەری وێبگەڕ", "Browser guard extension"),
         L("هشدار سایت‌های فیشینگ و فهرست مسدود خودتان", "ئاگادارکردنەوە لە ماڵپەڕی فیشینگ و لیستی بلۆکی خۆت", "Phishing site warnings and your own block list")),
        ("/safety/#fw", "lock", L("فایروال", "فایەروۆڵ", "Firewall"),
         L("قطع اینترنت برنامه‌ها و سایت‌هایی که می‌خواهید", "بڕینی ئینتەرنێتی ئەو بەرنامە و ماڵپەڕانەی دەتەوێت", "Cut the internet of the apps and sites you choose")),
        ("/safety/passwords/", "key", L("نگهداری رمزها", "پاراستنی وشە نهێنییەکان", "Password manager"),
         L("راهنمای KeePassXC: نصب، استفاده و پشتیبان‌گیری", "ڕێنمایی KeePassXC: دامەزراندن، بەکارهێنان و پاشەکەوت", "KeePassXC guide: install, use and back up")),
    ]},
    {"k": "more", "t": L("بیشتر", "زیاتر", "More"), "items": [
        ("/about/", "info", L("درباره انتخاب", "دەربارەی Entekhab", "About Entekhab"),
         L("چطور کار می‌کند و نقشهٔ راه", "چۆن کار دەکات و نەخشەی ڕێگا", "How it works and the roadmap")),
        ("/app/", "phone", L("اپلیکیشن‌ها", "ئەپەکان", "Apps"),
         L("اندروید، آیفون، ویندوز، افزونهٔ مرورگر و ربات", "ئەندرۆید، ئایفۆن، ویندۆز، پێوەکراو و بۆت", "Android, iPhone, Windows, browser extension and bot")),
        ("/methodology/", "file", L("روش کار و منابع داده", "ڕێگای کار و سەرچاوەی داتا", "Methodology & data sources"),
         L("فرمول امتیاز، اسکنر و محدودیت‌ها", "فۆرموولی خاڵ، سکانەر و سنوورەکان", "Score formula, scanner, limits")),
        ("/status/", "activity", L("شفافیت و وضعیت", "ڕوونی و دۆخ", "Transparency & status"),
         L("سلامت منابع داده و کارنامهٔ سیگنال‌ها", "تەندروستیی سەرچاوەکانی داتا و تۆماری سیگناڵەکان", "Data health and signal track record")),
        ("/developers/", "code", L("API توسعه‌دهندگان", "API بۆ گەشەپێدەران", "Developer API"),
         L("داده‌های باز JSON برای ساخت ابزار", "داتای کراوەی JSON بۆ دروستکردنی ئامراز", "Open JSON data to build on")),
        ("/privacy/", "lock", L("حریم خصوصی", "پاراستنی تایبەتمەندی", "Privacy"),
         L("چه داده‌ای نگه می‌داریم (تقریباً هیچ)", "چ داتایەک هەڵدەگرین (نزیکەی هیچ)", "What we keep (almost nothing)")),
        ("/terms/", "file", L("شرایط استفاده", "مەرجەکانی بەکارهێنان", "Terms of use"),
         L("سلب مسئولیت و قوانین استفاده", "ڕاگەیاندنی بەرپرسیارێتی و یاساکان", "Disclaimer and rules of use")),
    ]},
]
# /swap/ joins the Tools menu only once swaps are switched on in scripts/swap_config.json (the owner's own keys are in
# place); until then the page exists but nothing points at it. Being in NAV also puts it in the bot and the extension.
SWAP = ("/swap/", "coins", L("تبدیل رمزارز (سواپ)", "گۆڕینەوەی دراو (سواپ)", "Swap"),
        L("تبدیل بین شبکه‌ها، از کیف پول خودتان", "گۆڕینەوە لە نێوان تۆڕەکان، لە جزدانی خۆتەوە",
          "Cross-chain swaps from your own wallet"))
try:
    import build_swap as _SW
    if _SW.nav_on():
        _t = next(c for c in NAV if c["k"] == "tools")["items"]
        _t.insert([x[0] for x in _t].index("/dex/") + 1, SWAP)      # the two ways to trade from one's own wallet stand together
except Exception:  # noqa: BLE001
    pass
BATTLE = ("/battle/", "swords", L("نبرد من", "شەڕی من", "My Battle"))
# the order of the top bar: the market first, then what is read and used, then play, safety and the site itself
TOP_ORDER = ["mkt", "data", "ana", "reality", "news", "tools", "learn", "games", "BATTLE", "sec", "more"]

SOCIAL = [  # (key, url, icon file, label)  — links taken from the footer of every Coin_Kurd channel post
    ("tg", "https://t.me/Coin_Kurd", "telegram", L("کانال تلگرام", "کەناڵی تێلێگرام", "Telegram channel")),
    ("tgg", "https://t.me/Coin_Kurd_Group", "telegram", L("سوپرگروه تلگرام", "سوپەرگرووپی تێلێگرام", "Telegram supergroup")),
    ("yt", "https://www.youtube.com/channel/UCUzxNwejhNtSGaOZaI2ku5w", "youtube", L("یوتیوب", "یوتیوب", "YouTube")),
    ("x", "https://x.com/omid_mokri", "x", L("ایکس (توییتر)", "ئێکس (تویتەر)", "X (Twitter)")),
    ("ig", "https://www.instagram.com/coin_kurd", "instagram", L("اینستاگرام", "ئینستاگرام", "Instagram")),
    # the Page of the site (made 2026-12-24), never the owner's personal profile — Omid Dabbaghchi Mokri
    ("fb", "https://www.facebook.com/entekhabnet", "facebook", L("فیسبوک", "فەیسبووک", "Facebook")),
    ("dc", "https://discord.gg/TtT2BHmZyJ", "discord", L("دیسکورد", "دیسکۆرد", "Discord")),
    ("tv", "https://www.tradingview.com/u/Coin_Kurd/", "tradingview", L("تریدینگ‌ویو", "تریدینگ ڤیو", "TradingView")),
]

T = {
    "search": L("جستجو", "گەڕان", "Search"),
    "read": L("خواندن با صدا", "خوێندنەوە بە دەنگ", "Read aloud"),
    "app": L("دانلود اپ", "داگرتنی ئەپ", "Get the apps"),
    "me": L("فضای من", "بۆشاییی من", "My space"),
    "tg": L("تلگرام", "تێلێگرام", "Telegram"),
    "home": L("خانه", "ماڵەوە", "Home"),
    "mkt": L("بازار", "بازاڕ", "Markets"),
    "battle": L("نبرد", "شەڕ", "Battle"),
    "learn": L("آموزش", "فێربوون", "Learn"),
    "all": L("همه", "هەموو", "All"),
    "allsec": L("همهٔ بخش‌ها", "هەموو بەشەکان", "All sections"),
    "lang": L("زبان", "زمان", "Language"),
    "menu": L("منو", "مێنیو", "Menu"),
    "tick": L("قیمت‌های زنده، باز کردن بازار:", "نرخە زیندووەکان، کردنەوەی بازاڕ:", "Live prices, open the market:"),
    "tagline": L("بازار را بفهم، نه فقط دنبال کن.", "لە بازاڕ تێبگە، تەنها دوای مەکەوە.", "Understand the market, don't just follow it."),
    "about": L("تحلیل، داده و آموزش بازار کریپتو به فارسی، کوردی و انگلیسی؛ به‌روزرسانی خودکار از کانال Coin_Kurd و منابع باز داده.",
               "شیکاری، داتا و فێرکاریی بازاڕی کریپتۆ بە فارسی، کوردی و ئینگلیزی؛ نوێکردنەوەی ئۆتۆماتیکی لە کەناڵی Coin_Kurd و سەرچاوە کراوەکانی داتا.",
               "Crypto market analysis, data and education in Persian, Kurdish and English — updated automatically from the Coin_Kurd channel and open data sources."),
    "dl": L("دانلود مستقیم", "داگرتنی ڕاستەوخۆ", "Direct download"),
    "andr": L("اپ اندروید", "ئەپی ئەندرۆید", "Android app"),
    "anyd": L("روی هر دستگاه", "لەسەر هەر ئامێرێک", "On any device"),
    "pwa": L("نسخهٔ وب (PWA)", "وەشانی وێب (PWA)", "Web app (PWA)"),
    "join": L("به جامعهٔ ما بپیوندید", "پەیوەندی بکە بە کۆمەڵگاکەمانەوە", "Join our community"),
    "contact": L("تماس با ما", "پەیوەندیمان پێوە بکە", "Contact us"),
    "rights": L("همهٔ حقوق محفوظ است", "هەموو مافەکان پارێزراون", "All rights reserved"),
    "nfa": L("هیچ‌یک از مطالب این سایت توصیهٔ مالی نیست؛ معامله در بازار کریپتو ریسک بالایی دارد.",
             "هیچ بابەتێکی ئەم ماڵپەڕە ئامۆژگاریی دارایی نییە؛ مامەڵە لە بازاڕی کریپتۆدا ڕیسکی زۆرە.",
             "Nothing on this site is financial advice; crypto trading carries high risk."),
    "sitemap": L("نقشهٔ سایت", "نەخشەی ماڵپەڕ", "Sitemap"),
    # the very light copy of the site for a weak connection (scripts/build_lite.py, Omid Dabbaghchi Mokri, 2026-12-22)
    "lite": L("نسخهٔ سبک (اینترنت ضعیف)", "وەشانی سووک (ئینتەرنێتی لاواز)", "Lite version (weak internet)"),
    "autopilot": L("گزارش کار خودکار", "ڕاپۆرتی کاری خۆکار", "Autopilot log"),
    "skip": L("پرش به محتوا", "بازدان بۆ ناوەڕۆک", "Skip to content"),
}
# The compact footer: seven quick links, then four short columns (no address twice). The full map is the header menu.
FOOT_QUICK = ["/market/", "/battle/", "/dashboard/", "/whales/", "/onchain/", "/class/", "/tools/"]
FOOT_COLS = [("mkt", ["/calendar/", "/heatmap/", "/money-flow/", "/coins/", "/fear-greed/"]),
             ("ana", ["/indicators/", "/dna/", "/reality/", "/track-record/", "/today/"]),
             ("learn", ["/map/", "/academy/", "/encyclopedia/", "/learn/articles/", "/learn/", "/glossary/"]),
             ("more", ["/about/", "/methodology/", "/status/", "/app/"])]


# مسیرهایی که حاشیهٔ نور چرخان می‌گیرند (کلاس ekg در assets/chrome.css)
GLOW = set()   # owner 2026-11-13: no glowing items; the glow follows the active top menu (assets/chrome.js)


def _item(href, ic, title, desc, lang):
    ext = href.startswith("http")
    tgt = ' target="_blank" rel="noopener noreferrer"' if ext else ""
    cls = "ek-it ekg" if href in GLOW else "ek-it"
    return (f'<a class="{cls}" href="{href}"{tgt}><span class="ek-ic">{icon(ic)}</span>'
            f'<span class="ek-tx">{tri(title, lang, "ek-i ek-tt", "b")}{tri(desc, lang, "ek-i ek-ds", "small")}</span></a>')


def _social(key, url, ico, label, lang, cls="ek-soc"):
    return (f'<a class="{cls} s-{key}" href="{url}" target="_blank" rel="noopener noreferrer me"{aria(label, lang)}>'
            f'<i class="ek-si b-{ico}" aria-hidden="true"></i>{"<i class=ek-gb aria-hidden=true>" + icon("group") + "</i>" if key == "tgg" else ""}'
            f'{tri(label, lang, "ek-i ek-sl")}</a>')


# The app download button's mark: a solid phone with the arrow cut out, picked by the owner from two previews (2026-12-24,
# «گوشی پررنگ»). The full-screen menu's Android badge copies it from the header (stillApps in assets/ui2.js).
APP_MARK = ('<svg class="ek-amk" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" '
            'd="M7.6 1h8.8A2.6 2.6 0 0 1 19 3.6v16.8a2.6 2.6 0 0 1-2.6 2.6H7.6A2.6 2.6 0 0 1 5 20.4V3.6A2.6 2.6 0 0 1 7.6 1Zm3.1 4.6v5.7H7.4L12 16.4l4.6-5.1h-3.3V5.6h-2.6ZM9.4 18.6v1.7h5.2v-1.7H9.4Z"/></svg>')


def header(lang="fa"):
    cats = {c["k"]: c for c in NAV}
    parts = []
    for i, k in enumerate(TOP_ORDER):
        if k == "BATTLE":
            href, ic, t = BATTLE
            parts.append(f'<a class="ek-ml ek-hot" href="{href}">{icon(ic)}{tri(t, lang)}</a>')
            continue
        c = cats[k]
        end = " ek-end" if i >= len(TOP_ORDER) - 2 else ""
        items = "".join(_item(h, ic, t, d, lang) for h, ic, t, d in c["items"])
        mt = "ek-mt"
        parts.append(f'<div class="ek-mi{end}" data-k="{k}"><button class="{mt}" type="button" aria-expanded="false" aria-haspopup="true">'
                     f'{tri(c["t"], lang)}{icon("chev", "ek-svg ek-chev")}</button><div class="ek-mp"><div class="ek-mg">{items}</div></div></div>')
    # The price chip, the one-button language switch and the menu button used to be added by the scripts after the page was
    # drawn, so on every page the header rearranged itself in front of the reader (a third of the layout jump measured on
    # laptops, 2026-12-25). They are in the markup now; assets/nx.js and assets/ui2.js bring them to life where they are.
    # In the older designs (?ui=1, ?ui=2) and without scripts assets/chrome.css keeps them out. Omid Dabbaghchi Mokri
    own = {"fa": "فارسی", "ckb": "کوردی", "en": "English"}[lang]
    tools = (f'<a class="nx-tick" href="/#market">{tri(T["tick"], lang, "ek-i nx-vh")}<i aria-hidden="true"></i><span class="nx-tv" aria-hidden="true">'
             f'<span class="nx-sym" translate="no">BTC</span><b>—</b><span class="nx-chg"></span></span></a>'
             f'<button class="ek-ib ek-lg1" type="button"{aria(T["lang"], lang)}><span translate="no">{own}</span></button>'
             f'<button class="ek-ib ek-sb" type="button"{aria(T["search"], lang)}>{icon("search")}</button>'
             f'<button class="ek-ib ek-rdb" type="button" aria-haspopup="menu"{aria(T["read"], lang)}>{icon("speaker")}</button>'
             f'<a class="ek-ib ek-tgb" href="https://t.me/Coin_Kurd" target="_blank" rel="noopener noreferrer"{aria(T["tg"], lang)}><i class="ek-si b-telegram"></i></a>'
             f'<div class="ek-lang" id="langs" role="group" aria-label="language"><button type="button" data-l="ckb" lang="ckb">کوردی</button>'
             f'<button type="button" data-l="fa" lang="fa">فارسی</button>'
             f'<button type="button" data-l="ar" lang="ar"{"" if AR_ON else " hidden"}>العربية</button>'
             f'<button type="button" data-l="en" lang="en">English</button></div>'
             f'<a class="ek-appb" href="/app/"{aria(T["app"], lang)}>{APP_MARK}{tri(T["app"], lang)}</a>'
             f'<a class="ek-ib ek-meb" href="/me/"{aria(T["me"], lang)}>{icon("user")}</a>'
             f'<button class="ek-menu" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="ekm"{aria(T["menu"], lang)}>'
             f'{tri(T["menu"], lang)}<i class="ek-bars" aria-hidden="true"><b></b><b></b></i></button>')
    return (f'<!--ek:header--><a class="ek-skip" href="#ek-main"' + "".join(f' data-{k}="{e(T["skip"][k])}"' for k in LANGS) + f'>{e(T["skip"][lang])}</a>'
            f'<div class="ekh" id="ekh" role="banner" data-lang="{lang}"><div class="ek-w">'
            f'<a class="ek-brand" href="/" aria-label="entekhab.net"><img src="/assets/logo-h.webp" alt="" width="64" height="40"><span>entekhab<b>.net</b></span></a>'
            f'<div class="ek-nav ek-lens" role="navigation" aria-label="main">{"".join(parts)}</div>'
            f'<div class="ek-tools">{tools}</div></div></div><span id="ek-main"></span><!--/ek:header-->')


def bottom(lang="fa"):
    tabs = [("/", "home", T["home"], ""), ("/dashboard/", "gauge", T["mkt"], ""), ("/battle/", "swords", T["battle"], " ek-hot"),
            ("/map/", "map", T["learn"], ""), ("#ekf", "grid", T["all"], " ek-all")]
    a = "".join(f'<a class="ek-tab{c}" href="{h}">{icon(ic)}{tri(t, lang)}</a>' for h, ic, t, c in tabs)
    return f'<!--ek:bottom--><div class="ekb" id="ekb" role="navigation" aria-label="tabs">{a}</div><!--/ek:bottom-->'


def footer(lang="fa"):
    """The compact footer (owner's brief, 2026-11-13): four layers — quick links, four short columns, brand + community,
    the legal line. It is no longer the full map of the site: the header menu is, and «همهٔ بخش‌ها» in the legal line opens it.
    Every link is looked up in NAV by its address, so a label changed in the menu changes here too and a removed page
    stops the build instead of leaving a dead link."""
    cats = {c["k"]: c for c in NAV}
    by = {h: (ic, t) for c in NAV for h, ic, t, d in c["items"]}
    by[BATTLE[0]] = (BATTLE[1], BATTLE[2])
    # owner 2026-11-24: the footer's last column carries the swap page where «شفافیت و وضعیت» used to be (that page stays
    # in the header menu). Until swaps are switched on the old link stays, so the footer never points at a dark page.
    swap_on = SWAP[0] in by
    by[SWAP[0]] = (SWAP[1], L("تبدیل رمزارز", "گۆڕینەوەی دراو", "Swap"))
    quick = "".join(f'<a class="ekf-q" href="{h}">{icon(by[h][0])}{tri(by[h][1], lang)}</a>' for h in FOOT_QUICK)
    cols = []
    for k, hrefs in FOOT_COLS:
        hrefs = [SWAP[0] if (h == "/status/" and swap_on) else h for h in hrefs]
        lis = "".join(f'<li><a href="{h}">{tri(by[h][1], lang)}</a></li>' for h in hrefs)
        if k == "more":
            lis += f'<li><a href="https://t.me/Coin_Kurd_Group" target="_blank" rel="noopener noreferrer">{tri(T["contact"], lang)}</a></li>'
        cols.append(f'<details class="ekf-col" open><summary>{tri(cats[k]["t"], lang)}{icon("chev", "ek-svg ek-chev")}</summary><ul>{lis}</ul></details>')
    soc = "".join(_social(k, u, i, lab, lang) for k, u, i, lab in SOCIAL)
    apps = (f'<a class="ek-badge" href="/app/"><i class="ek-si b-android"></i><span>{tri(T["dl"], lang, "ek-i", "small")}{tri(T["andr"], lang, "ek-i", "b")}</span></a>'
            f'<a class="ek-badge" href="/app/#desktop">{icon("globe")}<span>{tri(T["anyd"], lang, "ek-i", "small")}{tri(T["pwa"], lang, "ek-i", "b")}</span></a>')
    legal = (f'<a class="ekf-all" href="#ekh">{icon("grid")}{tri(T["allsec"], lang)}</a><a href="/privacy/">{tri(by["/privacy/"][1], lang)}</a><a href="/terms/">{tri(by["/terms/"][1], lang)}</a>'
             f'<a href="/autopilot/">{tri(T["autopilot"], lang)}</a><a href="/sitemap.xml">{tri(T["sitemap"], lang)}</a><a href="/feed.xml">RSS</a>'
             f'<a class="ekf-lite" href="/lite/?lite=1">{tri(T["lite"], lang)}</a>')
    return (f'<!--ek:footer--><div class="ekf" id="ekf" role="contentinfo" data-lang="{lang}"><div class="ek-w">'
            f'<div class="ekf-quick">{quick}</div>'
            f'<div class="ekf-cols">{"".join(cols)}</div>'
            f'<div class="ekf-top"><div class="ekf-brand"><a class="ek-brand" href="/" aria-label="entekhab.net"><img src="/assets/logo-h.webp" alt="" width="64" height="40" loading="lazy"><span>entekhab<b>.net</b></span></a>'
            f'{tri(T["tagline"], lang, "ek-i ekf-tag", "p")}</div>'
            f'<div class="ekf-com">{tri(T["join"], lang, "ek-i ekf-h", "p")}<div class="ekf-soc">{soc}</div></div>'
            f'<div class="ekf-apps">{apps}</div></div>'
            f'<div class="ekf-bot"><span class="ekf-cr">© <span class="ek-yr">2026</span> entekhab.net — {tri(T["rights"], lang)}</span>'
            f'<span class="ekf-lg">{legal}</span>{tri(T["nfa"], lang, "ek-i ekf-nfa")}</div>'
            f'</div></div><!--/ek:footer-->')


# Interface v3 "Nexus" is the site's interface (approved 2026-11-12). It is the v2 engine (assets/ui2.{css,js}: floating
# header, full-screen menu, homepage sections as rooms) plus assets/nx*.{css,js}. The switch below runs in <head> before
# first paint and writes the stylesheets and scripts into the document, so nothing of the older design flashes.
# The older designs stay reachable for comparison and as a way out: ?ui=1 (classic) or ?ui=2 on any address is remembered
# in localStorage (ek_uic), ?ui=3 forgets it. The key used while v3 was a preview (ek_ui) is ignored and cleaned up, so
# nobody is left on an old design by a choice made back then. A browser that refuses storage simply gets v3.
# On the homepage the stage is in the page's own markup (see scripts/nx_prerender.py), so it is on screen as soon as the
# stylesheet arrives. If the scripts cannot be loaded at all, the check at DOMContentLoaded (deferred scripts have run
# or failed by then) takes the classes off again and the page falls back to its plain sections; a slow connection no
# longer triggers that fallback, which the earlier fixed 7-second timer did.
# The tag rides with the CSP meta at the very top of <head> (CSP_META below): an inline script waits for every stylesheet
# before it, so placed lower the interface's own stylesheet would start a second later.
# The page-transition opt-in (@view-transition) is written inline too: Chrome reads it reliably only when it is
# already known while <head> is parsed, not when it arrives with the stylesheet.
UI2_VER = "24"
NX_VER = "46"
EARTH_VER = "1"   # assets/space/nx-earth.{js,css}: the homepage's real Earth in the place of the coin. Off since 2026-11-27 11:30: the owner asked for the old home back while he picks a new home concept; the files stay, unused
# "Deep" — the depth layer of every page except the homepage (owner's request, 2026-11-13): a sky behind the page, surfaces
# that catch the light, a reading-progress line, a rail of sections and search-as-you-type (assets/deep.{css,js}). It rides
# with interface v3 only. DEEP_OFF lists the first path segment of the full-screen apps that keep their own stage; the
# homepage never gets it. To switch the whole layer off, empty the two lines that mention `dp` in UI2_TAG.
DEEP_VER = "5"
DEEP_OFF = "battle|market|kids"
UI2_TAG = ('<script id="ek-ui">(function(){var v=\'3\',g=\'\',m=/[?&]ui=([123])(?:&|$)/.exec(location.search);'
           "try{var L=localStorage;if(m){if(m[1]==='3')L.removeItem('ek_uic');else L.setItem('ek_uic',m[1])}"
           "v=L.getItem('ek_uic')||'3';g=L.getItem('ek_gpu')||'';L.removeItem('ek_ui')}catch(e){if(m)v=m[1]}"
           "if(m)try{var u=new URL(location.href);u.searchParams.delete('ui');"
           "history.replaceState(history.state,'',u.pathname+u.search+u.hash)}catch(e){}"
           "if(v!=='2'&&v!=='3')return;try{var c=document.documentElement.classList,n=v==='3',"
           "h=/^\\/(index\\.html)?$/.test((window.EKLP&&EKLP.src)||location.pathname);"   # /krd/, /de/ … are copies of the homepage and
           # say so (build_lang_pages.py, EKLP.src): they get the same first screen (Omid Dabbaghchi Mokri, 2026-12-24)
           "addEventListener('pagereveal',function(e){var t=e.viewTransition;if(t)['ready','finished'].forEach(function(k){if(t[k]&&t[k].catch)t[k].catch(function(){})})});"
           # phones get the light frame (chrome.css html.ek-lite) from the first paint (Omid Dabbaghchi Mokri, 2026-12-22:
           # «نوار رنگی روی گوشی میپره ... منو همچنان سنگینه»)
           "if(/EntekhabApp\\//.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4)c.add('ek-lite');"
           "c.add('ek-v2');if(n){c.add('ek-v3');if(/^sw:/.test(g))c.add('nx-lite')}"
           # the steps the header's menu took on the last page at this width and in this language (assets/ui2.js, fit()) stand from the first
           # paint: the letters of English and most world languages are the system's own, so no style sheet can know their width
           # (Omid Dabbaghchi Mokri, 2026-12-26)
           f"try{{var q=(localStorage.getItem('ek_fit'+(/^\\/market(\\/|$)/.test(location.pathname)?'m':''))||'').split('|');if(innerWidth>1180&&q[0]===document.documentElement.lang+innerWidth+'v{UI2_VER}'){{c.add('ekh-f','ekh-s');for(var i=1;i<=+q[1];i++)c.add('ekh-c'+i)}}}}catch(e){{}}"
           # a tap on «همه» before assets/ui2.js has started is kept (no jump to the footer) and opens the menu as soon
           # as it is ready (Omid Dabbaghchi Mokri, 2026-12-22: «منو هم خیلی بد لود میشه»)
           "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#ekb .ek-all');"
           "if(a&&!window.ekUI2){e.preventDefault();window.__ekMW=1;a.classList.add('ek-wait')}});"
           f"var dp=n&&!h&&!/^\\/(?:{DEEP_OFF})(?:\\/|$)/.test(location.pathname);if(dp)c.add('ek-deep');"
           "if(h){c.add('ek-deck');addEventListener('DOMContentLoaded',function(){setTimeout(function(){"
           "if(!window.ekUI2)c.remove('ek-deck');if(n&&!window.ekNX)c.remove('ek-v3')},80)})}"
           f"var s='<style>@view-transition{{navigation:auto}}</style><link rel=\"stylesheet\" href=\"/assets/ui2.css?v={UI2_VER}\">';"
           f"if(n)s+='<link rel=\"stylesheet\" href=\"/assets/nx.css?v={NX_VER}\">';"
           f"if(dp)s+='<link rel=\"stylesheet\" href=\"/assets/deep.css?v={DEEP_VER}\">';"
           f"s+='<script src=\"/assets/ui2.js?v={UI2_VER}\" defer><\\/script>';"
           f"if(n){{if(h)s+='<link rel=\"preload\" as=\"image\" href=\"/assets/coin-front.webp\" fetchpriority=\"high\">';s+='<script src=\"/assets/nx.js?v={NX_VER}\" defer><\\/script>';"
           f"if(h)s+='<script src=\"/assets/nx-coin.js?v={NX_VER}\" defer><\\/script><script src=\"/assets/nx-chart.js?v={NX_VER}\" defer><\\/script>"
           f"<script src=\"/assets/nx-cosmos.js?v={NX_VER}\" defer><\\/script>"
           f"<script src=\"/assets/nx-home.js?v={NX_VER}\" defer><\\/script>'}}"
           f"if(dp)s+='<script src=\"/assets/deep.js?v={DEEP_VER}\" defer><\\/script>';"
           "document.write(s)}catch(e){}})()</script>")
HEAD_TAGS = (f'<link rel="stylesheet" href="/assets/chrome.css?v={VER}">'
             f'<meta name="referrer" content="strict-origin-when-cross-origin">')
BODY_TAGS = f'<script src="/assets/chrome.js?v={VER}" defer></script>'

# Content-Security-Policy as a <meta> (GitHub Pages cannot send response headers).
# Inline scripts stay allowed because every page ships its app code inline; everything else is pinned
# to the hosts the site really talks to. three.js is self-hosted (assets/vendor), so the only
# third-party script host is TradingView's widget loader.
# 'wasm-unsafe-eval' lets the read-aloud engine compile its self-hosted WebAssembly (tts/); it
# allows WebAssembly compilation only, not JavaScript eval.
# The fonts are served from this domain. Until 2026-11-20 every page fetched them from fonts.googleapis.com,
# which is slow or unreachable for a reader inside Iran — the main audience — and left the first paint waiting on
# a host the site does not control (SEO brief, action 7). Vazirmatn carries Persian, Kurdish, Arabic and Latin;
# Space Grotesk is subset to Latin, because it is used only for figures and their labels. Both are SIL OFL
# (assets/fonts/OFL.txt, OFL-SpaceGrotesk.txt). font-display:swap so the text is readable before they arrive.
def _ff(fam, w, f):
    return (f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:swap;"
            f"src:url('/assets/fonts/{f}.woff2?v=1') format('woff2')}}")


FONTS = "<style>" + "".join([
    _ff("Vazirmatn", 400, "Vazirmatn-Regular"), _ff("Vazirmatn", 700, "Vazirmatn-Bold"), _ff("Vazirmatn", 900, "Vazirmatn-Black"),
    _ff("Space Grotesk", 500, "SpaceGrotesk-500"), _ff("Space Grotesk", 700, "SpaceGrotesk-700"),
    _ff("Archivo Black", 400, "ArchivoBlack"),   # --fontD, the display headings
]) + "</style>" + "".join(
    f'<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/{f}.woff2?v=1" crossorigin>'
    for f in ("Vazirmatn-Regular", "Vazirmatn-Bold"))


CSP = ("default-src 'self'; "
       "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://s3.tradingview.com; "
       "style-src 'self' 'unsafe-inline'; "
       "font-src 'self' data:; "                               # the fonts are served from this domain now (assets/fonts/)
       "img-src 'self' data: blob: https:; "
       "media-src 'self' data: blob: https://github.com https://objects.githubusercontent.com https://release-assets.githubusercontent.com; "
       "connect-src 'self' https://data-api.binance.vision wss://data-stream.binance.vision wss://fstream.binance.com "
       "https://fapi.binance.com https://api.bybit.com "      # the Observatory (/charts/): futures candles and open interest
       "https://api.bitget.com https://api.hyperliquid.xyz https://api.gateio.ws https://www.deribit.com "      # …and funding, open interest and options of the other venues
       "https://www.okx.com wss://ws.okx.com wss://stream.bybit.com https://mempool.space wss://mempool.space "
       # /market/: the candles and the history of the other spot exchanges, read in the visitor's own browser.
       # Read-only public endpoints, no key and no cookie; Binance, Bybit and OKX are already above.
       "https://api.exchange.coinbase.com https://api.kraken.com https://www.bitstamp.net "
       "https://api.gopluslabs.io https://api.dexscreener.com https://open.er-api.com https://entekhab-tv.omid-mokri.workers.dev "   # Pine Studio: the TradingView alert feed
       "https://api.dydx.exchange https://api.cow.fi "     # /dex/: dYdX's public geo check and CoW Protocol's order book (Hyperliquid is above)
       "https://entekhab-odm.omid-mokri.workers.dev https://api.alternative.me https://api.coingecko.com https://api.github.com "   # ODM: the pick for this plan (Workers AI) and the book ideas' free public sources
       "https://entekhab-ask.omid-mokri.workers.dev "   # the site assistant's AI answer (cloudflare/ask-ai, Workers AI, free daily cap)
       "https://api.entekhab.net "     # the optional account (sign-in + sync): cloudflare/account, switched on in assets/account/config.js
       "https://data.entekhab.net "     # the site's second host: old price files and pictures (scripts/data_host.py)
       "https://sig.entekhab.net "     # /market/ «Our indicators»: the published outputs of Coin_Kurd's private indicators (assets/pro/ours.js)
       "https://77-216-236-152.sslip.io "     # …and the same outputs from Omid's own server, every market and timeframe (server/indicators, read-only)
       "https://board.77-216-236-152.sslip.io wss://board.77-216-236-152.sslip.io "     # /board/: a class drawing together and boards on other computers, encrypted in the browser (server/board)
       "https://guard.77-216-236-152.sslip.io "     # /safety/: the scam checker on Omid's own server (server/guard): links, addresses, messages, files
       "https://walls.77-216-236-152.sslip.io "     # /market/ 3D: the last day of big orders in Binance's public book, from Omid's own server (server/walls, read-only)
       "https://dashboard-api.tgju.org https://api.tgju.org https://call2.tgju.org https://call3.tgju.org https://call4.tgju.org; "
       "frame-src 'self' https://*.tradingview.com https://*.tradingview-widget.com https://www.youtube-nocookie.com https://www.youtube.com; "   # 'self': the games on /games/ (games/<name>/)
       "worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; "
       "upgrade-insecure-requests")
CSP_META = f'<meta http-equiv="Content-Security-Policy" content="{CSP}">' + UI2_TAG
# /chat/ talks to public chat relays that the reader's area picks (any wss:// host), so a page whose <html> carries
# data-csp="relays" gets the same policy with secure WebSockets open; plain ws:// and every other page stay as above.
CSP_RELAYS = CSP.replace("connect-src 'self'", "connect-src 'self' wss: https:", 1)   # https: the ecash mint the reader picks
CSP_META_RELAYS = f'<meta http-equiv="Content-Security-Policy" content="{CSP_RELAYS}">' + UI2_TAG


# Pages that deal with a wallet or need nothing from outside bring a stricter policy of their own (no inline script, only
# the hosts they need) and link the shared files themselves: scripts/build_swap.py, build_dex.py, build_time.py, marked with
# data-csp="own" on <html>. Until 2026-12-25 /dex/ and /time/ were given the general policy on every build, and with it a second,
# older copy of the menu and its scripts: two menu buttons, and a page wider than a phone (Omid Dabbaghchi Mokri).
_OWN = re.compile(r'<html[^>]*\sdata-csp="own"')
_SHARED = re.compile(r"/assets/(chrome|ui2|nx|deep)\.(css|js)\?v=[\w-]+")


def own_csp(doc):
    return bool(_OWN.search(doc[:600]))


def shared_versions(doc):
    """today's version on every shared file a page links by hand; an old number would keep a returning visitor's old copy alive"""
    v = {"chrome": VER, "ui2": UI2_VER, "nx": NX_VER, "deep": DEEP_VER}
    return _SHARED.sub(lambda m: f"/assets/{m.group(1)}.{m.group(2)}?v={v[m.group(1)]}", doc)


def with_csp(doc):
    """Put (or refresh) the CSP meta right after <meta charset>, before any script or stylesheet."""
    if own_csp(doc):
        return shared_versions(re.sub(r'<script id="ek-ui">.*?</script>', "", doc, flags=re.S))
    doc = re.sub(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">', "", doc)
    doc = re.sub(r'<script id="ek-ui">.*?</script>', "", doc, flags=re.S)       # the preview switch travels with it
    meta = CSP_META_RELAYS if re.search(r'<html[^>]*\sdata-csp="relays"', doc[:600]) else CSP_META
    m = re.search(r'<meta charset="?utf-8"?\s*/?>', doc, re.I)
    if not m:
        return doc.replace("<head>", "<head>" + meta, 1)
    return doc[:m.end()] + meta + doc[m.end():]


def chrome_all(lang="fa"):
    return header(lang), bottom(lang), footer(lang)


# ---------------------------------------------------------------- injection into static pages
def _replace_block(doc, name, new):
    a, b = f"<!--ek:{name}-->", f"<!--/ek:{name}-->"
    i, j = doc.find(a), doc.find(b)
    if i >= 0 and j > i:
        return doc[:i] + new + doc[j + len(b):], True
    return doc, False


# The fonts are served from this site, but two things still come from other hosts: a stylesheet blocks the first
# paint until it answers, and a host that is filtered does not answer at all — it just hangs. So any stylesheet from
# another host is asked for with media="print": the browser fetches it without waiting and applies it when it arrives.
_FCSS = re.compile(r'<link\b(?=[^>]*\brel="stylesheet")(?=[^>]*href="https?://)[^>]*>', re.I)


def async_css(doc):
    """Make stylesheets served by another host non-blocking (idempotent). Our own are untouched."""
    def sub(m):
        tag = m.group(0)
        if "media=" in tag.lower():
            return tag
        return tag[:-1].rstrip() + ' media="print" onload="this.media=\'all\'">'
    return _FCSS.sub(sub, doc)


# KaTeX (the formula renderer on the encyclopedia pages) comes from cdnjs.cloudflare.com. Without defer the browser
# stops at that tag, so a host that hangs holds up everything after it — on /encyclopedia/ that is app.js, the whole
# page. With defer the page is built at once and the formulas are drawn whenever (or if) KaTeX arrives; until then
# the reader sees the formula as plain TeX, which app.js and the per-term pages already fall back to.
_KJS = re.compile(r'<script\b(?=[^>]*katex[^>]*\.js)(?![^>]*\b(?:defer|async)\b)[^>]*>', re.I)
_REDRAW = ("document.querySelectorAll('[data-tex]').forEach(function(e){try{window.katex.render("
           "e.getAttribute('data-tex'),e,{displayMode:e.hasAttribute('data-display'),throwOnError:false,strict:false})}catch(x){}})")


def async_katex(doc):
    """Load KaTeX without blocking the page, and draw the formulas once it is there (idempotent)."""
    return _KJS.sub(lambda m: m.group(0)[:-1].rstrip() + ' defer onload="' + _REDRAW + '">', doc)


def inject_doc(doc, lang="fa", credits_from_footer=True):
    """Insert or refresh header/bottom/footer + css/js tags in one HTML document (idempotent)."""
    hd, bt, ft = chrome_all(lang)
    doc, ok_h = _replace_block(doc, "header", hd)
    doc, ok_b = _replace_block(doc, "bottom", bt)
    doc, ok_f = _replace_block(doc, "footer", ft)
    if not ok_h:
        # tool pages: <header><div class="wrap"> brand / #tabs / #langs </div></header>
        m = re.search(r'<header><div class="wrap">.*?</div></header>', doc, re.S)
        if not m:
            raise ValueError("no header found")
        old = m.group(0)
        keep_tabs = 'id="tabs"' in old and "$('#tabs').innerHTML=[[" in doc  # lab keeps its own section tabs under the header
        sub = '<div class="ek-sub"><div class="wrap"><nav class="tabs" id="tabs"></nav></div></div>' if keep_tabs else ""
        doc = doc.replace(old, hd + sub, 1)
    if not ok_f:
        ms = list(re.finditer(r"<footer>(.*?)</footer>", doc, re.S))
        if ms:
            m = ms[-1]
            inner = m.group(1).strip()
            # keep page-specific data credits as a line above the shared footer; drop the duplicated disclaimer
            inner = re.sub(r'\s*—?\s*<span data-t="nfa"></span>\s*', " ", inner)
            inner = re.sub(r"^entekhab\.net\s*[·—-]?\s*", "", inner).strip(" ·—-")
            credit = f'<p class="ek-credit">{inner}</p>' if inner and credits_from_footer else ""
            doc = doc[:m.start()] + credit + bt + ft + doc[m.end():]
        else:
            doc = doc.replace("</body>", bt + ft + "</body>", 1)
    elif not ok_b:
        doc = doc.replace("<!--ek:footer-->", bt + "<!--ek:footer-->", 1)
    if "/assets/chrome.css" not in doc:
        doc = doc.replace("</head>", HEAD_TAGS + "</head>", 1)
    else:
        doc = re.sub(r"/assets/chrome\.css\?v=\w+", f"/assets/chrome.css?v={VER}", doc)
    if "/assets/chrome.js" not in doc:
        doc = doc.replace("</body>", BODY_TAGS + "</body>", 1)
    else:
        doc = re.sub(r"/assets/chrome\.js\?v=\w+", f"/assets/chrome.js?v={VER}", doc)
    return with_csp(async_katex(async_css(doc)))


STATIC = ["about", "battle", "chat", "developers", "dna", "indicators", "lab", "me", "safety", "safety/passwords", "status", "terminal", "tools", "unlocks",
          "privacy", "terms", "trade-bot", "market", "heatmap", "bubbles", "money-flow", "liquidity", "etf", "bitcoin", "calendar",
          "world", "dex", "time", "swap", "quotes"]   # /time/: scripts/build_time.py   # /dex/: scripts/build_dex.py   # /swap/: scripts/build_swap.py   # /world/: scripts/build_world.py   # the market map: scripts/build_mm.py          # /app/ is built by scripts/build_apps.py


# the Observatory (/charts/ and one folder per chart): scripts/build_obs.py names its own folders
try:
    import build_obs as _OBS
    STATIC += [f for f in _OBS.folders() if f not in STATIC]
except Exception:  # noqa: BLE001
    pass


def inject_static():
    done = []
    for d in STATIC:
        p = os.path.join(ROOT, d, "index.html")
        if not os.path.exists(p):
            continue
        doc = open(p, encoding="utf-8").read()
        new = inject_doc(doc)
        if new != doc:
            open(p, "w", encoding="utf-8").write(new)
            done.append(d)
    for p in ("index.html", "404.html"):
        fp = os.path.join(ROOT, p)
        if os.path.exists(fp):
            doc = open(fp, encoding="utf-8").read()
            if "<!--ek:header-->" in doc:          # the homepage is converted by hand once; afterwards it is refreshed here
                new = inject_doc(doc)
                if new != doc:
                    open(fp, "w", encoding="utf-8").write(new)
                    done.append(p)
    return done


if __name__ == "__main__":
    print("chrome: refreshed", inject_static())
