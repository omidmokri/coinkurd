#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""/learn/articles/ — the site's articles (written by scripts/articles.py), in Persian, Sorani and English.

Each article page: the subject, the figures it stands on, the sections, a practical box (checklist and common mistakes),
key terms, and the numbered list of every source. Each paragraph names its sources; a tap on the paragraph or on its
number opens the source cards under it (title, publisher, kind, date, and the link to the page itself).

Reads data/articles/index.json and data/articles/<slug>.json; writes learn/articles/ and learn/articles/<slug>/.
An article whose "publish_at" (UTC) is still ahead is left out everywhere and any old folder of it is removed
(scripts/article_sched.py). An article with "series" gets an inline chart of its markets after the data box.

Run: python scripts/build_articles.py [--data DIR] [--out DIR] [--now ISO]   (defaults: data/articles, the repo, now)
"""
import argparse
import glob
import json
import math
import os
import shutil
import sys
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
import article_sched as AS  # noqa: E402
import moved_links  # noqa: E402  addresses that moved or died, and what stands in for them

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADIR = os.path.join(ROOT, "data", "articles")
e = BP.e


def L(fa, ckb, en):
    return {"fa": fa, "ckb": ckb, "en": en}


S = {
    "hub": L("مقاله‌های بازار", "وتارەکانی بازاڕ", "Market articles"),
    "learn": L("آموزش", "فێربوون", "Learn"),
    "home": L("خانه", "ماڵەوە", "Home"),
    "lead": L("مقاله‌های تازه دربارهٔ همهٔ بازارهای مالی، از سهام و فارکس تا طلا، نفت، شاخص‌ها و کریپتو. هر مقاله از آنچه همین حالا در بازار می‌گذرد شروع می‌شود، مفهومش را با پژوهش‌های معتبر توضیح می‌دهد و نشان می‌دهد چطور به کارش ببرید. هر بند به منبعش وصل است.",
              "وتاری نوێ دەربارەی هەموو بازاڕە داراییەکان، لە پشک و فۆرێکسەوە تا زێڕ، نەوت، پێوەرەکان و کریپتۆ. هەر وتارێک لەوەوە دەست پێدەکات کە ئێستا لە بازاڕدا ڕوودەدات، چەمکەکەی بە توێژینەوەی باوەڕپێکراو ڕوون دەکاتەوە و پیشان دەدات چۆن بەکاری بهێنیت. هەر بڕگەیەک بە سەرچاوەکەیەوە بەستراوە.",
              "New articles on every financial market, from stocks and forex to gold, oil, indices and crypto. Each starts from what is happening in the market now, explains the concept with reliable research and shows how to apply it. Every paragraph is linked to its source."),
    "mail": L("هفته‌ای یک بار با ایمیل بگیر", "هەفتەی جارێک بە ئیمەیڵ وەریبگرە", "Get them by e-mail once a week"),
    "all": L("همه", "هەموو", "All"),
    "none": L("هنوز مقاله‌ای منتشر نشده.", "هێشتا هیچ وتارێک بڵاو نەکراوەتەوە.", "No articles yet."),
    "min": L("{n} دقیقه مطالعه", "{n} خولەک خوێندنەوە", "{n} min read"),
    "nref": L("{n} منبع", "{n} سەرچاوە", "{n} sources"),
    "toc": L("در این مقاله", "لەم وتارەدا", "In this article"),
    "data": L("داده‌هایی که مقاله بر آن‌ها استوار است", "ئەو داتایانەی وتارەکە لەسەریان وەستاوە", "The figures this article stands on"),
    "data_l": L("آخرین قیمت روزانه و تغییر یک‌ماهه، همان‌طور که سایت در روز نوشتن مقاله ({d}) از منبع ثبت کرد.",
                "دوایین نرخی ڕۆژانە و گۆڕانی مانگێک، وەک ماڵپەڕەکە لە ڕۆژی نووسینی وتارەکەدا ({d}) لە سەرچاوەکە تۆماری کرد.",
                "Last daily close and one-month change, as the site recorded them from the source on the day the article was written ({d})."),
    "ch_h": L("نمودار: تغییر قیمت در {n} ماه گذشته", "هێڵکاری: گۆڕانی نرخ لە {n} مانگی ڕابردوودا", "Chart: price change over the past {n} months"),
    "ch_l": L("هر خط درصد تغییر قیمت پایانی روزانه از {a} تا {b} است؛ خط ۰٪ یعنی قیمت روز اول.",
              "هەر هێڵێک ڕێژەی گۆڕانی نرخی کۆتایی ڕۆژانەیە لە {a} تا {b}؛ هێڵی ٠٪ واتە نرخی ڕۆژی یەکەم.",
              "Each line is the percent change of the daily close from {a} to {b}; the 0% line is the first day's price."),
    "ch_src": L("منبع داده‌ها:", "سەرچاوەی داتاکان:", "Data sources:"),
    "pub": L("منتشرشده", "بڵاوکراوە", "Published"),
    "m1": L("۱ ماه", "١ مانگ", "1 month"),
    "practice": L("جعبهٔ کاربردی", "سندوقی کرداری", "Practical box"),
    "check": L("چک‌لیست", "لیستی پشکنین", "Checklist"),
    "mist": L("اشتباه‌های رایج", "هەڵە باوەکان", "Common mistakes"),
    "terms": L("واژه‌های کلیدی", "زاراوە سەرەکییەکان", "Key terms"),
    "refs": L("منابع", "سەرچاوەکان", "References"),
    "refs_l": L("همهٔ پیوندها هنگام نوشتن مقاله باز و بررسی شدند. روی هر بند بزنید تا منبعش را ببینید.",
                "هەموو بەستەرەکان لە کاتی نووسینی وتارەکەدا کرانەوە و پشکنران. لەسەر هەر بڕگەیەک بدە بۆ بینینی سەرچاوەکەی.",
                "Every link was opened and checked when the article was written. Tap any paragraph to see its source."),
    "open": L("باز کردن منبع", "کردنەوەی سەرچاوە", "Open source"),
    "inlist": L("در فهرست منابع", "لە لیستی سەرچاوەکان", "In the reference list"),
    "checked": L("بررسی‌شده", "پشکنراوە", "checked"),
    "calc": L("محاسبه (دوباره حساب‌شده)", "ژمێریاری (دووبارە ژمێردراو)", "Calculation (re-checked)"),
    "src": L("منبع", "سەرچاوە", "Source"),
    "nosrc": L("این بند روش یا استدلال است و ادعای واقعیتی ندارد که منبع بخواهد.",
               "ئەم بڕگەیە ڕێباز یان بیرکردنەوەیە و ئیدیعای ڕاستییەکی تێدا نییە کە سەرچاوەی بوێت.",
               "This paragraph is method or reasoning; it makes no factual claim that needs a source."),
    "about": L("دربارهٔ این مقاله", "دەربارەی ئەم وتارە", "About this article"),
    "about_t": L("این مقاله را هوش مصنوعی (Gemini) فقط از منابع فهرست‌شده نوشته است. سپس هر بند جداگانه با متن منبع‌هایش تطبیق داده شد؛ آنچه پشتوانه نداشت حذف شد و هر عددی که مانده، در منبعش آمده است. آموزشی است، توصیهٔ مالی نیست.",
                 "ئەم وتارەیە زیرەکی دەستکرد (Gemini) تەنها لە سەرچاوە لیستکراوەکان نووسیویەتی. پاشان هەر بڕگەیەک بە جیا لەگەڵ دەقی سەرچاوەکانی بەراورد کرا؛ ئەوەی پشتگیری نەبوو لابرا و هەر ژمارەیەک ماوەتەوە لە سەرچاوەکەیدا هاتووە. فێرکارییە، ئامۆژگاریی دارایی نییە.",
                 "Written by AI (Gemini) from the listed sources only. Each paragraph was then checked on its own against the text of its sources; what they did not support was removed, and every number left appears in its source. Educational, not financial advice."),
    "written": L("نوشته‌شده", "نووسراوە", "Written"),
    "by": L("نویسنده:", "نووسەر:", "By"),
    "author": L("امید دباغچی مکری", "ئومێد دەباغچی مکری", "Omid Dabbaghchi Mokri"),
    "ai": L("با کمک هوش مصنوعی، با منابع بررسی‌شده", "بە یارمەتیی زیرەکی دەستکرد، بە سەرچاوەی پشکنراو", "AI-assisted, sources checked"),
    "nfa": L("آموزشی است، توصیهٔ مالی نیست.", "فێرکارییە، ئامۆژگاریی دارایی نییە.", "Educational, not financial advice."),
    "more": L("مقاله‌های دیگر", "وتارەکانی تر", "More articles"),
    "back": L("همهٔ مقاله‌ها", "هەموو وتارەکان", "All articles"),
}
CAT = {
    "stocks": L("سهام", "پشک", "Stocks"),
    "forex": L("فارکس", "فۆرێکس", "Forex"),
    "commodities": L("کالاها", "کاڵاکان", "Commodities"),
    "indices": L("شاخص‌ها", "پێوەرەکان", "Indices"),
    "crypto": L("کریپتو", "کریپتۆ", "Crypto"),
    "macro": L("اقتصاد کلان", "ئابووریی گشتی", "Macro"),
    "risk": L("مدیریت ریسک", "بەڕێوەبردنی مەترسی", "Risk"),
    "psychology": L("روان‌شناسی ترید", "دەروونناسیی ترەید", "Psychology"),
    "method": L("روش و ابزار", "ڕێباز و ئامراز", "Methods"),
}
LEVEL = {"intermediate": L("سطح متوسط", "ئاستی ناوەند", "Intermediate"), "advanced": L("سطح پیشرفته", "ئاستی پێشکەوتوو", "Advanced")}
KIND = {
    "context": L("بستر موضوع", "پاشخانی بابەتەکە", "Background"),
    "concept": L("مفهوم", "چەمک", "Concept"),
    "evidence": L("تحقیقات تجربی / شواهد پژوهشی", "توێژینەوەی ئەزموونی / بەڵگەی توێژینەوە", "Empirical research / evidence"),
    "practice": L("چارچوب تحلیلی / کاربرد", "چوارچێوەی شیکاری / بەکارهێنان", "Analytical framework / application"),
    "example": L("مثال روی دادهٔ امروز", "نموونە لەسەر داتای ئەمڕۆ", "Worked example on today's data"),
    "risks": L("اجرای ریسک و اشتباهاتی که باید از آن‌ها اجتناب کرد", "بەڕێوەبردنی مەترسی و ئەو هەڵانەی دەبێت خۆتیان لێ بپارێزیت",
               "Managing risk and the mistakes to avoid"),
}
RTYPE = {
    "paper": L("مقالهٔ علمی داوری‌شده", "توێژینەوەی زانستیی هەڵسەنگێنراو", "Peer-reviewed paper"),
    "ref": L("دانشنامه", "ئینسایکلۆپیدیا", "Encyclopedia"),
    "web": L("صفحهٔ وب", "پەڕەی وێب", "Web page"),
    "news": L("خبر", "هەواڵ", "News"),
    "data": L("دادهٔ بازار", "داتای بازاڕ", "Market data"),
}
MNAME = {"BTC": L("بیت‌کوین", "بیتکۆین", "Bitcoin"), "ETH": L("اتریوم", "ئیسریۆم", "Ethereum"), "SOL": L("سولانا", "سۆلانا", "Solana"),
         "BNB": L("بی‌ان‌بی", "BNB", "BNB"), "XRP": L("ریپل", "XRP", "XRP"),
         "US10Y": L("بازده اوراق ۱۰ سالهٔ آمریکا", "قازانجی بەڵگەنامەی ١٠ ساڵەی ئەمریکا", "US 10-year yield"),
         "OIL": L("نفت WTI", "نەوتی WTI", "WTI oil")}
DIG = {"fa": str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"), "ckb": str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"), "en": None}
CSEP = {"fa": "، ", "ckb": "، ", "en": ", "}


def s(k, lg, **kw):
    t = S[k].get(lg) or S[k]["en"]
    return t.format(**kw) if kw else t


def dg(x, lg):
    """digits in the reader's script (article text only; never URLs)"""
    t = DIG.get(lg)
    return str(x).translate(t) if t else str(x)


def te(x, lg):
    return dg(e(x), lg)


def load(p, d=None):
    try:
        with open(p, encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:  # noqa: BLE001
        return d


def mkt_names():
    out = dict(MNAME)
    for it in (load(os.path.join(ROOT, "data", "markets", "index.json"), {}) or {}).get("items") or []:
        n = it.get("name") or {}
        if n.get("en"):
            out[it["id"]] = L(n.get("fa") or n["en"], n.get("ckb") or n.get("fa") or n["en"], n["en"])
    return out


EN_M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
JMON = {"fa": ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"],
        "ckb": ["خاکەلێوە", "گوڵان", "جۆزەردان", "پووشپەڕ", "گەلاوێژ", "خەرمانان", "ڕەزبەر", "گەڵاڕێزان", "سەرماوەز", "بەفرانبار", "ڕێبەندان", "ڕەشەمە"]}
TEHRAN = timedelta(hours=3, minutes=30)


def fdate(d, lg):
    """a calendar day: Jalali for fa (Persian month names) and ckb (Kurdish solar month names), Gregorian for en"""
    try:
        y, m, dd = (int(x) for x in str(d)[:10].split("-"))
        date(y, m, dd)
    except (ValueError, TypeError):
        return dg(e(str(d or "")), lg)
    if lg == "en":
        return f"{EN_M[m - 1]} {dd}, {y}"
    jy, jm, jd = BR.g2j(y, m, dd)
    return dg(f"{jd} {JMON.get(lg, JMON['fa'])[jm - 1]} {jy}", lg)


def pdate(dt, lg):
    """the day of a moment (aware UTC datetime) where the reader is: Tehran time for fa/ckb, UTC for en"""
    if dt is None:
        return ""
    return fdate((dt if lg == "en" else dt + TEHRAN).date().isoformat(), lg)


def chips(a, lg, names):
    c = [f"<span class='ar-chip ar-c-{e(a.get('cat', ''))}'>{e(CAT.get(a.get('cat'), CAT['macro'])[lg])}</span>"]
    if a.get("level") in LEVEL:
        c.append(f"<span class='ar-chip'>{e(LEVEL[a['level']][lg])}</span>")
    for m in (a.get("markets") or [])[:4]:
        c.append(f"<span class='ar-chip ar-mk'>{e((names.get(m) or {}).get(lg) or m)}</span>")
    return "<div class='ar-chips'>" + "".join(c) + "</div>"


def cite_marks(nums, lg):
    if not nums:
        return ""
    inner = CSEP[lg].join(dg(n, lg) for n in nums)
    return f"<button type='button' class='ar-ref' aria-label='{e(s('src', lg))} {dg(inner, lg)}'>{inner}</button>"


def calc_lines(calcs, lg):
    """the arithmetic behind a block, re-done by the site when the article was written"""
    if not calcs:
        return ""
    rows = "".join(f"<span class='ar-cx' dir='ltr'>{e(dg(c['expr'], lg))} = <b>{e(dg(c['result'], lg))}</b></span>" for c in calcs)
    return f"<span class='ar-calc'><i>{e(s('calc', lg))}</i>{rows}</span>"


def block(text, nums, lg, tag="p", cls="", calcs=None):
    r = ",".join(str(n) for n in nums)
    return (f"<{tag} class='ar-b{(' ' + cls) if cls else ''}' data-r='{r}' tabindex='0'>"
            f"{te(text, lg)}{cite_marks(nums, lg)}{calc_lines(calcs, lg)}</{tag}>")


def ref_card(r, lg, art_date):
    kind = r.get("kind", "web")
    who = r.get("authors") or []
    who = who if isinstance(who, str) else ", ".join(who)
    bits = [x for x in (who, r.get("publisher"), str(r.get("date") or "")[:10]) if x]
    meta = " · ".join(e(x) for x in bits)
    chk = (r.get("checked") or {}).get("at", "")[:10] or art_date
    u = moved_links.good(r["url"])   # a source whose address died leads to the same paper at its publisher; without one the reference stays, unlinked
    ti = e(r.get("title") or r["url"])
    return (f"<span class='ar-rk ar-k-{e(kind)}'>{e(RTYPE.get(kind, RTYPE['web'])[lg])}</span>"
            + (f"<a class='ar-rt' href='{e(u)}' target='_blank' rel='noopener nofollow' dir='auto'>{ti}</a>" if u else f"<span class='ar-rt' dir='auto'>{ti}</span>")
            + f"<span class='ar-rm' dir='auto'>{meta}</span>"
            + (f"<span class='ar-rd' dir='ltr'>{e(BP_dom(u))}</span>" if u else "")
            + f"<span class='ar-ck'>✓ {e(s('checked', lg))} {fdate(chk, lg)}</span>")


def BP_dom(u):
    from urllib.parse import urlsplit
    h = (urlsplit(u).hostname or "")
    return h[4:] if h.startswith("www.") else h


# ------------------------------------------------------------------ the chart of an article's markets ("series")
CH_W, CH_H, CH_MAXPTS = 1000, 400, 130
CH_COL = ("var(--acc,#f7931a)", "#38bdf8", "#c084fc")


def _day(x):
    try:
        y, m, d = (int(v) for v in str(x)[:10].split("-"))
        return date(y, m, d)
    except (ValueError, TypeError):
        return None


def _num(v):
    s_ = f"{v:.1f}"
    return s_[:-2] if s_.endswith(".0") else s_


def _nice(span):
    raw = span / 4 if span > 0 else 1
    p = 10 ** math.floor(math.log10(raw))
    for m in (1, 2, 2.5, 5, 10):
        if m * p >= raw - 1e-12:
            return m * p
    return 10 * p


def pct(v, lg, dec=1):
    """a percent in the reader's digits: +12.3% · −4٫5٪"""
    t = f"{abs(v):.{dec}f}"
    if lg != "en":
        t = t.replace(".", "٫")
    sign = "+" if v > 0 and abs(v) >= 0.5 * 10 ** -dec else "−" if v < 0 and abs(v) >= 0.5 * 10 ** -dec else ""
    return sign + dg(t, lg) + ("%" if lg == "en" else "٪")


def _series_lines(a):
    """the article's chart lines, cleaned: [(line, [(date, value), ...])], at most 3, each with 2+ points"""
    out = []
    for ln in ((a.get("series") or {}).get("lines") or [])[:3]:
        if not isinstance(ln, dict):
            continue
        pts = []
        for p in ln.get("pts") or []:
            try:
                d, v = _day(p[0]), float(p[1])
            except (TypeError, ValueError, IndexError):
                continue
            if d and math.isfinite(v):
                pts.append((d, v))
        pts.sort(key=lambda q: q[0])
        if len(pts) >= 2 and pts[0][1] != 0:
            out.append((ln, pts))
    return out


def _thin(pts, n=CH_MAXPTS):
    if len(pts) <= n:
        return pts
    keep = sorted({round(i * (len(pts) - 1) / (n - 1)) for i in range(n)})
    return [pts[i] for i in keep]


def _month_ticks(d0, d1, lg):
    """month starts between d0 and d1 (Jalali for fa/ckb, Gregorian for en), about five of them"""
    t, d = [], d0
    while d <= d1:
        if lg == "en":
            if d.day == 1:
                t.append((d, EN_M[d.month - 1] + (f" {d.year}" if d.month == 1 else "")))
        else:
            jy, jm, jd = BR.g2j(d.year, d.month, d.day)
            if jd == 1:
                t.append((d, JMON.get(lg, JMON["fa"])[jm - 1] + (f" {dg(jy, lg)}" if jm == 1 else "")))
        d += timedelta(days=1)
    if len(t) > 6:
        k = math.ceil(len(t) / 5)
        t = t[::k]
    if len(t) < 2:                      # a short span: its first, middle and last day
        mid = d0 + (d1 - d0) / 2
        t = [(x, fdate(x.isoformat(), lg)) for x in (d0, mid, d1)]
    return t


def chart_html(a, lg, names):
    lines = _series_lines(a)
    if not lines:
        return ""
    d0 = min(p[0][0] for _l, p in lines)
    d1 = max(p[-1][0] for _l, p in lines)
    span = max((d1 - d0).days, 1)
    months = max(1, round(span / 30.44))
    pcts = [[(d, (v / pts[0][1] - 1) * 100) for d, v in pts] for _l, pts in lines]
    vals = [v for ps in pcts for _d, v in ps] + [0.0]
    lo, hi = min(vals), max(vals)
    if hi - lo < 1e-9:
        lo, hi = lo - 1, hi + 1
    step = _nice(hi - lo)
    lo, hi = math.floor(lo / step - 1e-9) * step, math.ceil(hi / step + 1e-9) * step
    dec = 0 if float(step).is_integer() else 1

    def X(d):
        return (d - d0).days / span * CH_W

    def Y(v):
        return (hi - v) / (hi - lo) * CH_H

    yt = []
    v = lo
    while v <= hi + step / 2:
        yt.append(round(v, 6))
        v += step
    xt = _month_ticks(d0, d1, lg)
    grid = "".join(f"<line x1='0' x2='{CH_W}' y1='{_num(Y(t))}' y2='{_num(Y(t))}'/>" for t in yt if abs(t) > 1e-9)
    grid += "".join(f"<line y1='0' y2='{CH_H}' x1='{_num(X(d))}' x2='{_num(X(d))}'/>" for d, _t in xt)
    zero = f"<line class='ar-c0' x1='0' x2='{CH_W}' y1='{_num(Y(0))}' y2='{_num(Y(0))}'/>"
    polys, legend, summary, srcs = [], [], [], []
    for i, ((ln, _pts), ps) in enumerate(zip(lines, pcts)):
        col = CH_COL[i]
        nm = (names.get(ln.get("id")) or {}).get(lg) or ln.get("name") or ln.get("id") or ""
        pts = " ".join(f"{_num(X(d))},{_num(Y(v))}" for d, v in _thin(ps))
        polys.append(f"<polyline class='ar-ln{i + 1}' points='{pts}' style='stroke:{col}'/>")
        last = pct(ps[-1][1], lg)
        legend.append(f"<li><i style='background:{col}'></i><span>{e(nm)}</span> <b dir='ltr'>{last}</b></li>")
        summary.append(f"{nm} {last}")
        src = str(ln.get("source") or "")
        pub = src.rsplit(" · ", 1)[-1].strip() if src else ""
        if pub and ln.get("url"):
            srcs.append(f"<span>{e(nm)}: <a href='{e(ln['url'])}' target='_blank' rel='noopener nofollow' dir='auto'>{e(pub)}</a></span>")
        elif pub:
            srcs.append(f"<span>{e(nm)}: {e(pub)}</span>")
    head = s("ch_h", lg, n=dg(months, lg))
    aria = head + " — " + CSEP[lg].join(summary)
    ylab = "".join(f"<span style='top:{_num(Y(t) / CH_H * 100)}%'>{pct(t, lg, dec) if abs(t) > 1e-9 else dg(0, lg) + ('%' if lg == 'en' else '٪')}</span>"
                   for t in yt)
    xlab = ""
    for d, t in xt:
        x = X(d) / CH_W * 100
        cls = " class='s'" if x < 7 else " class='e'" if x > 93 else ""
        xlab += f"<span{cls} style='left:{_num(x)}%'>{e(t)}</span>"
    note = s("ch_l", lg, a=fdate(d0.isoformat(), lg), b=fdate(d1.isoformat(), lg))
    return (f"<figure class='ar-chart' aria-labelledby='ch-{lg}'><h2 id='ch-{lg}'>{e(head)}</h2><p class='ar-l'>{e(note)}</p>"
            f"<ul class='ar-lg'>{''.join(legend)}</ul>"
            f"<div class='ar-cv' dir='ltr'><div class='ar-cy' aria-hidden='true'>{ylab}</div><div class='ar-cp'>"
            f"<svg viewBox='0 0 {CH_W} {CH_H}' preserveAspectRatio='none' role='img' aria-label='{e(aria)}'><title>{e(aria)}</title>"
            f"<g class='ar-cg'>{grid}</g>{zero}{''.join(polys)}</svg>"
            f"<div class='ar-cxt' aria-hidden='true'>{xlab}</div></div></div>"
            + (f"<figcaption>{e(s('ch_src', lg))} {CSEP[lg].join(srcs)}</figcaption>" if srcs else "") + "</figure>")


def article_body(a, lg, names):
    t = a["text"].get(lg) or a["text"].get("en") or a["text"]["fa"]   # the owner's Persian-only articles (2026-12-23)
    ci = a["cites"]
    pub = a.get("_pub") or AS.publish_time(a)
    when = f"<span>{e(s('pub', lg))} <time datetime='{e(AS.publish_iso(a))}'>{pdate(pub, lg)}</time></span>" if pub else ""
    if not pub or pdate(pub, lg) != fdate(a["date"], lg):      # written earlier: the day its figures were recorded stays in view
        when += f"<span>{e(s('written', lg))} {fdate(a['date'], lg)}</span>"
    h = [f"<div class='meta'><a href='/'>{e(s('home', lg))}</a> / <a href='/learn/'>{e(s('learn', lg))}</a> / "
         f"<a href='/learn/articles/'>{e(s('hub', lg))}</a></div>"]
    h.append("<div class='ar-hd'>" + chips(a, lg, names) + f"<h1>{te(t['title'], lg)}</h1><p class='ar-dek'>{te(t['dek'], lg)}</p>"
             f"<p class='ar-meta'><span class='ar-by'>{e(s('by', lg))} <a href='/about/' rel='author' class='notranslate' translate='no'>{e(s('author', lg))}</a></span>{when}<span>{e(s('min', lg, n=dg(a['read_min'], lg)))}</span>"
             f"<span>{e(s('nref', lg, n=dg(len(a['refs']), lg)))}</span></p></div>")
    # figures
    snap = a.get("snapshot") or []
    if snap:
        k = []
        for m in snap:
            ch = m.get("chg_1m")
            cls = "up" if (ch or 0) > 0 else "dn" if (ch or 0) < 0 else ""
            chs = "—" if ch is None else (("+" if ch > 0 else "") + f"{ch:.2f}%")
            k.append(f"<a class='ar-k' href='{e(m['url'])}' target='_blank' rel='noopener nofollow'>"
                     f"<small>{e((names.get(m['id']) or {}).get(lg) or m['name'])}</small>"
                     f"<b dir='ltr'>{dg(f'{m['close']:,}', lg)}</b>"
                     f"<span class='ar-ch {cls}' dir='ltr'>{dg(chs, lg)} <i>{e(s('m1', lg))}</i></span>"
                     f"<em>{e(m.get('source', ''))} · {fdate(m.get('date'), lg)}</em></a>")
        h.append(f"<section class='ar-data'><h2>{e(s('data', lg))}</h2><p class='ar-l'>{e(s('data_l', lg, d=fdate(a['date'], lg)))}</p>"
                 f"<div class='ar-ks'>{''.join(k)}</div></section>")
    h.append(chart_html(a, lg, names))
    # contents
    toc = "".join(f"<li><a href='#s-{lg}-{i}'>{te(sec['h'], lg)}</a></li>" for i, sec in enumerate(t["sections"]))
    toc += f"<li><a href='#p-{lg}'>{e(s('practice', lg))}</a></li><li><a href='#r-{lg}'>{e(s('refs', lg))}</a></li>"
    h.append(f"<nav class='ar-toc' aria-label='{e(s('toc', lg))}'><b>{e(s('toc', lg))}</b><ol>{toc}</ol></nav>")
    # sections
    for i, sec in enumerate(t["sections"]):
        kind = (ci.get("kinds") or [None] * 99)[i]
        tag = f"<span class='ar-kind'>{e(KIND[kind][lg])}</span>" if kind in KIND else ""
        out, ul = [], []
        types = ci["types"][i]
        for j, txt in enumerate(sec["t"]):
            nums, ty = ci["sections"][i][j], types[j]
            cc = ((ci.get("calcs") or [[]] * 99)[i] or [[]] * 99)[j] if ci.get("calcs") else []
            if ty == "li":
                ul.append(block(txt, nums, lg, "li", calcs=cc))
                continue
            if ul:
                out.append("<ul class='ar-ul'>" + "".join(ul) + "</ul>")
                ul = []
            out.append(block(txt, nums, lg, "p", {"tip": "ar-tip", "warn": "ar-warn"}.get(ty, ""), calcs=cc))
        if ul:
            out.append("<ul class='ar-ul'>" + "".join(ul) + "</ul>")
        h.append(f"<section class='ar-sec' id='s-{lg}-{i}'>{tag}<h2>{te(sec['h'], lg)}</h2>{''.join(out)}</section>")
    # practical box
    pr = ""
    if t.get("checklist"):
        pr += f"<h3>{e(s('check', lg))}</h3><ul class='ar-cl'>" + "".join(
            block(x, ci["checklist"][j], lg, "li") for j, x in enumerate(t["checklist"])) + "</ul>"
    if t.get("mistakes"):
        pr += f"<h3>{e(s('mist', lg))}</h3><ul class='ar-mi'>" + "".join(
            block(x, ci["mistakes"][j], lg, "li") for j, x in enumerate(t["mistakes"])) + "</ul>"
    if pr:
        h.append(f"<section class='ar-box' id='p-{lg}'><h2>{e(s('practice', lg))}</h2>{pr}</section>")
    if t.get("terms"):
        dl = "".join(f"<div class='ar-b ar-term' data-r='{','.join(str(n) for n in ci['terms'][j])}' tabindex='0'><dt>{te(x[0], lg)}</dt>"
                     f"<dd>{te(x[1], lg)}{cite_marks(ci['terms'][j], lg)}</dd></div>" for j, x in enumerate(t["terms"]))
        h.append(f"<section class='ar-sec'><h2>{e(s('terms', lg))}</h2><dl class='ar-dl'>{dl}</dl></section>")
    # references
    li = "".join(f"<li id='rf-{lg}-{r['n']}' data-n='{r['n']}'><span class='ar-rn'>{dg(r['n'], lg)}</span>"
                 f"<div class='ar-rc'>{ref_card(r, lg, a['date'])}</div></li>" for r in a["refs"])
    h.append(f"<section class='ar-sec ar-refs' id='r-{lg}'><h2>{e(s('refs', lg))}</h2><p class='ar-l'>{e(s('refs_l', lg))}</p><ol>{li}</ol></section>")
    h.append(f"<p class='note'><a href='/learn/articles/'>← {e(s('back', lg))}</a></p>")
    h.append(f"<template class='ar-i18n' data-open='{e(s('open', lg))}' data-list='{e(s('inlist', lg))}' data-none='{e(s('nosrc', lg))}'></template>")
    return "".join(h)


def card(x, lg, names):
    t = (x.get("title") or {}).get(lg) or (x.get("title") or {}).get("en") or (x.get("title") or {}).get("fa", "")
    d = (x.get("dek") or {}).get(lg) or (x.get("dek") or {}).get("en") or (x.get("dek") or {}).get("fa", "")
    return (f"<a class='ar-card' href='/learn/articles/{e(x['slug'])}/' data-cat='{e(x.get('cat', ''))}'>"
            + chips(x, lg, names) + f"<h2>{te(t, lg)}</h2><p>{te(d, lg)}</p>"
            f"<span class='ar-cm'><span class='ar-by notranslate' translate='no'>{e(s('author', lg))}</span><span>{pdate(x['_pub'], lg) if x.get('_pub') else fdate(x.get('date'), lg)}</span><span>{e(s('min', lg, n=dg(x.get('read_min', 5), lg)))}</span>"
            f"<span>{e(s('nref', lg, n=dg(x.get('n_refs', 0), lg)))}</span></span></a>")


def hub_body(items, lg, names):
    cats = [c for c in CAT if any(x.get("cat") == c for x in items)]
    flt = (f"<div class='ar-flt' role='group'><button type='button' class='on' data-f=''>{e(s('all', lg))}</button>"
           + "".join(f"<button type='button' data-f='{c}'>{e(CAT[c][lg])}</button>" for c in cats) + "</div>") if len(cats) > 1 else ""
    grid = "".join(card(x, lg, names) for x in items) if items else f"<p class='note'>{e(s('none', lg))}</p>"
    return (f"<div class='meta'><a href='/'>{e(s('home', lg))}</a> / <a href='/learn/'>{e(s('learn', lg))}</a> / {e(s('hub', lg))}</div>"
            f"<div class='ar-hero'><h1>{e(s('hub', lg))}</h1><p>{e(s('lead', lg))}</p><p class='ar-meta'>"
            f"<span>{e(s('nfa', lg))}</span></p><p><a href='/me/#news'>✉️ {e(s('mail', lg))}</a></p></div>{flt}<div class='ar-grid'>{grid}</div>")


CSS = """
.w:has(.ar-hd),.w:has(.ar-hero){max-width:980px}
.ar-hero{padding:18px 0 10px}.ar-hero h1{font-size:clamp(1.7rem,4.4vw,2.6rem);margin:.2em 0 .3em}
.ar-hero p{color:var(--mute);max-width:760px;line-height:2}
.ar-by{font-weight:600;color:var(--ink,inherit)}.ar-by a{color:inherit;text-decoration:none;border-bottom:1px dotted currentColor}.ar-meta{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--mute);font-size:.86rem;margin:.6em 0}
.ar-ai{color:var(--acc)}
.ar-chips{display:flex;flex-wrap:wrap;gap:6px}.ar-chip{font-size:.76rem;padding:3px 10px;border-radius:999px;border:1px solid var(--line);
background:rgba(255,255,255,.03);color:var(--ink);white-space:nowrap}
.ar-chip.ar-mk{color:var(--mute)}
.ar-c-stocks{border-color:#38bdf8;color:#7dd3fc}.ar-c-forex{border-color:#a78bfa;color:#c4b5fd}.ar-c-commodities{border-color:#ffd27a;color:#ffd27a}
.ar-c-indices{border-color:#34d399;color:#6ee7b7}.ar-c-crypto{border-color:#f7931a;color:#f7931a}.ar-c-macro{border-color:#94a3b8;color:#cbd5e1}
.ar-c-risk{border-color:#ff5a4d;color:#ff8a80}.ar-c-psychology{border-color:#f472b6;color:#f9a8d4}.ar-c-method{border-color:#2dd4bf;color:#5eead4}
.ar-flt{display:flex;gap:8px;overflow-x:auto;padding:8px 0 14px;scrollbar-width:none}.ar-flt::-webkit-scrollbar{display:none}
.ar-flt button{font:inherit;font-size:.86rem;padding:7px 16px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;white-space:nowrap}
.ar-flt button.on{background:var(--acc);border-color:var(--acc);color:#111;font-weight:700}
.ar-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px}
.ar-card{display:flex;flex-direction:column;gap:8px;padding:18px;border:1px solid var(--line);border-radius:18px;background:var(--card);
color:var(--ink);text-decoration:none;transition:border-color .2s,transform .2s}
.ar-card:hover{border-color:rgba(247,147,26,.55);transform:translateY(-2px)}
.ar-card h2{font-size:1.12rem;line-height:1.7;margin:2px 0}.ar-card p{color:var(--mute);font-size:.92rem;line-height:1.9;margin:0;flex:1}
.ar-cm{display:flex;flex-wrap:wrap;gap:4px 12px;color:var(--mute);font-size:.78rem}
.ar-hd{padding:10px 0 4px;max-width:780px}.ar-hd h1{font-size:clamp(1.6rem,4.2vw,2.45rem);line-height:1.55;margin:.45em 0 .3em}
.ar-dek{font-size:1.1rem;color:#d9d7d0;line-height:2;margin:0}
.ar-data,.ar-toc,.ar-box,.ar-about{border:1px solid var(--line);border-radius:18px;background:var(--card);padding:16px 18px;margin:18px 0}
.ar-data h2,.ar-box h2,.ar-about h2{font-size:1.02rem;margin:0 0 6px}.ar-l{color:var(--mute);font-size:.84rem;margin:0 0 10px;line-height:1.9}
.ar-ks{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.ar-k{display:flex;flex-direction:column;gap:3px;padding:11px 13px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.02);color:var(--ink);text-decoration:none}
.ar-k:hover{border-color:rgba(247,147,26,.5)}.ar-k small{color:var(--mute)}.ar-k b{font-size:1.2rem;text-align:start}
.ar-k em{font-style:normal;color:var(--mute);font-size:.72rem}.ar-ch{font-size:.84rem;text-align:start}.ar-ch i{font-style:normal;color:var(--mute);font-size:.75rem}
.ar-ch.up{color:#34d399}.ar-ch.dn{color:#ff5a4d}
.ar-toc b{display:block;margin-bottom:6px}.ar-toc ol{margin:0;padding-inline-start:1.3em;columns:2 260px;column-gap:28px}
.ar-toc li{margin:4px 0;break-inside:avoid}.ar-toc a{color:var(--ink)}.ar-toc a:hover{color:var(--acc)}
.ar-sec,.ar-box,.ar-about,.ar-data,.ar-toc{max-width:780px}
.ar-sec{margin:30px 0}.ar-sec h2{font-size:1.32rem;line-height:1.7;margin:.15em 0 .5em}
.ar-kind{display:inline-block;font-size:.74rem;color:var(--acc);letter-spacing:.02em;border-bottom:1px solid rgba(247,147,26,.4);padding-bottom:1px}
.ar-b{font-size:1.03rem;line-height:2.15;margin:0 0 14px;border-radius:12px;padding:2px 6px;margin-inline:-6px;cursor:pointer;
transition:background .15s;outline:none}
.ar-b:hover,.ar-b:focus-visible{background:rgba(247,147,26,.06)}.ar-b.on{background:rgba(247,147,26,.1)}
[lang=en] .ar-b{line-height:1.85}
.ar-calc{display:block;margin:6px 0 2px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.035);border:1px dashed var(--line);font-size:.86rem;line-height:1.7}
.ar-calc i{display:block;font-style:normal;color:var(--mute);font-size:.78rem}
.ar-cx{display:block;font-family:'Space Grotesk',Vazirmatn,ui-monospace,monospace;font-variant-numeric:tabular-nums;color:var(--ink);text-align:left;overflow-wrap:anywhere}
.ar-cx b{color:var(--acc)}
[id^=rf-],[id^=s-],[id^=p-],[id^=r-]{scroll-margin-top:110px}
.ar-pop{scroll-margin:110px 0 96px}
.ar-pop .ar-rt{font-size:.95rem;line-height:1.6}.ar-pop .ar-rm,.ar-pop .ar-rd,.ar-pop .ar-ck{font-size:.8rem}.ar-pop{gap:8px}
.ar-ul,.ar-cl,.ar-mi{padding-inline-start:1.2em;margin:0 0 14px}.ar-ul li,.ar-cl li,.ar-mi li{margin:0 0 8px}
.ar-cl{list-style:none;padding:0}.ar-cl li{padding-inline-start:30px;position:relative}
.ar-cl li::before{content:"";position:absolute;inset-inline-start:6px;top:.72em;width:14px;height:14px;border-radius:5px;border:1.5px solid #34d399}
.ar-mi{list-style:none;padding:0}.ar-mi li{padding-inline-start:30px;position:relative}
.ar-mi li::before{content:"×";position:absolute;inset-inline-start:7px;top:.05em;color:#ff5a4d;font-weight:700;font-size:1.15em}
.ar-box h3{font-size:.96rem;margin:14px 0 6px;color:var(--acc)}
.ar-tip{border-inline-start:3px solid #34d399;background:rgba(52,211,153,.06);padding:8px 14px;margin-inline:0}
.ar-warn{border-inline-start:3px solid #ff5a4d;background:rgba(255,90,77,.06);padding:8px 14px;margin-inline:0}
.ar-ref{font:inherit;font-size:.72rem;line-height:1;vertical-align:super;margin-inline-start:3px;padding:3px 6px;border-radius:7px;
border:1px solid rgba(247,147,26,.5);background:rgba(247,147,26,.1);color:var(--acc);cursor:pointer}
.ar-ref:hover{background:var(--acc);color:#111}
.ar-pop{margin:-6px 0 16px;padding:12px;border:1px solid rgba(247,147,26,.4);border-radius:14px;background:#15130f;display:grid;gap:10px;
animation:arIn .18s ease-out}
@keyframes arIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.ar-pi{display:grid;gap:3px;padding-bottom:10px;border-bottom:1px solid var(--line)}.ar-pi:last-child{border:0;padding:0}
.ar-pi .ar-go{display:flex;gap:14px;font-size:.82rem;margin-top:3px}.ar-pi .ar-go a{color:var(--acc)}
.ar-pn{color:var(--mute);font-size:.86rem}
.ar-rc{display:grid;gap:3px;min-width:0}
.ar-rk{font-size:.7rem;width:max-content;padding:1px 8px;border-radius:999px;border:1px solid var(--line);color:var(--mute)}
.ar-k-paper{border-color:#a78bfa;color:#c4b5fd}.ar-k-ref{border-color:#94a3b8;color:#cbd5e1}.ar-k-news{border-color:#38bdf8;color:#7dd3fc}
.ar-k-data{border-color:#34d399;color:#6ee7b7}.ar-k-web{border-color:#ffd27a;color:#ffd27a}
.ar-rt{color:var(--ink);font-weight:700;line-height:1.7;overflow-wrap:anywhere}.ar-rt:hover{color:var(--acc)}
.ar-rm{color:var(--mute);font-size:.82rem;overflow-wrap:anywhere}.ar-rd{color:var(--acc);font-size:.78rem;text-align:start;font-family:'Space Grotesk',Vazirmatn,monospace}
.ar-ck{color:#34d399;font-size:.74rem}
.ar-refs ol{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.ar-refs li{display:flex;gap:12px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--card);scroll-margin-top:90px}
.ar-refs li:target,.ar-refs li.hit{border-color:var(--acc);box-shadow:0 0 0 3px rgba(247,147,26,.18)}
.ar-rn{flex:0 0 28px;height:28px;border-radius:9px;display:grid;place-items:center;background:rgba(247,147,26,.12);color:var(--acc);font-weight:700}
.ar-dl{margin:0;display:grid;gap:10px}.ar-term{border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:0}
.ar-term dt{font-weight:700;color:var(--acc)}.ar-term dd{margin:0;line-height:2}
.ar-about p{color:var(--mute);line-height:2;margin:0;font-size:.9rem}
.ar-chart{max-width:780px;border:1px solid var(--line);border-radius:18px;background:var(--card);padding:16px 18px;margin:18px 0}
.ar-chart h2{font-size:1.02rem;margin:0 0 6px}
.ar-lg{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;padding:0;margin:0 0 6px;font-size:.86rem}
.ar-lg li{display:flex;align-items:center;gap:7px}.ar-lg i{flex:none;width:16px;height:4px;border-radius:2px}
.ar-lg b{font-weight:700;unicode-bidi:isolate}
.ar-cv{display:flex;align-items:stretch;direction:ltr}
.ar-cy,.ar-cp{margin:10px 0 28px}
.ar-cy{position:relative;flex:0 0 3.6em}
.ar-cy span{position:absolute;right:7px;transform:translateY(-50%);font-size:.72rem;line-height:1;color:var(--mute);white-space:nowrap;unicode-bidi:isolate}
.ar-cp{position:relative;flex:1;min-width:0;height:clamp(170px,44vw,250px)}
.ar-cp svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.ar-cp polyline{fill:none;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.ar-cg line{stroke:rgba(255,255,255,.08);stroke-width:1;vector-effect:non-scaling-stroke}
.ar-c0{stroke:rgba(255,255,255,.38);stroke-width:1;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}
.ar-cxt span{position:absolute;top:calc(100% + 7px);transform:translateX(-50%);font-size:.72rem;line-height:1.3;color:var(--mute);white-space:nowrap}
.ar-cxt span.s{transform:none}.ar-cxt span.e{transform:translateX(-100%)}
.ar-chart figcaption{color:var(--mute);font-size:.78rem;line-height:1.9}
.ar-chart figcaption a{color:var(--acc)}
@media (max-width:600px){.ar-b{font-size:1rem}.ar-toc ol{columns:1}.ar-data,.ar-toc,.ar-box,.ar-about,.ar-chart{padding:14px}.ar-hd h1{font-size:1.55rem}
.ar-cy{flex-basis:3.2em}.ar-cy span,.ar-cxt span{font-size:.68rem}}
"""

JS = r"""(function(){
function close(){document.querySelectorAll('.ar-pop').forEach(function(p){p.remove()});document.querySelectorAll('.ar-b.on').forEach(function(b){b.classList.remove('on')})}
function open(b){var was=b.classList.contains('on');close();if(was)return;
 var root=b.closest('[data-rl]')||document,lg=root.getAttribute('data-rl')||'fa',tp=root.querySelector('.ar-i18n');
 var ids=(b.getAttribute('data-r')||'').split(',').filter(Boolean),pop=document.createElement('div');pop.className='ar-pop';
 if(!ids.length){pop.innerHTML='<p class="ar-pn"></p>';pop.firstChild.textContent=tp?tp.getAttribute('data-none'):'';}
 ids.forEach(function(n){var li=root.querySelector('#rf-'+lg+'-'+n);if(!li)return;var d=document.createElement('div');d.className='ar-pi';
  d.innerHTML=li.querySelector('.ar-rc').innerHTML;var a=d.querySelector('.ar-rt'),g=document.createElement('div');g.className='ar-go';
  var o=document.createElement('a');o.href=(a&&a.href)||'#';o.target='_blank';o.rel='noopener nofollow';o.textContent=(tp?tp.getAttribute('data-open'):'')+' ↗';
  var l=document.createElement('a');l.href='#rf-'+lg+'-'+n;l.textContent=(tp?tp.getAttribute('data-list'):'')+' ('+li.querySelector('.ar-rn').textContent+')';
  l.addEventListener('click',function(){root.querySelectorAll('.ar-refs li.hit').forEach(function(x){x.classList.remove('hit')});li.classList.add('hit')});
  if(a&&a.href)g.appendChild(o);g.appendChild(l);d.appendChild(g);pop.appendChild(d)});
 b.classList.add('on');var host=b.closest('ul,ol,dl');(host&&b.tagName!=='P'?host:b).insertAdjacentElement('afterend',pop);
 var pr=pop.getBoundingClientRect();if(pr.bottom>innerHeight-80)pop.scrollIntoView({block:pr.height>innerHeight-220?'start':'nearest',behavior:'smooth'});}
document.addEventListener('click',function(ev){if(ev.target.closest('.ar-pop'))return;var b=ev.target.closest('.ar-b');
 if(b&&!ev.target.closest('a')){open(b);return}if(!ev.target.closest('.ar-b'))close()});
document.addEventListener('keydown',function(ev){var b=ev.target.closest&&ev.target.closest('.ar-b');if(b&&(ev.key==='Enter'||ev.key===' ')&&ev.target===b){ev.preventDefault();open(b)}
 if(ev.key==='Escape')close()});
document.addEventListener('click',function(ev){var f=ev.target.closest('.ar-flt button');if(!f)return;var root=f.closest('[data-rl]')||document;
 root.querySelectorAll('.ar-flt button').forEach(function(x){x.classList.toggle('on',x===f)});var c=f.getAttribute('data-f');
 root.querySelectorAll('.ar-card').forEach(function(k){k.hidden=!!c&&k.getAttribute('data-cat')!==c})});
})();"""


def _write(out, path, *args):
    """BP.page into another output folder when one is given (tests); the repo itself by default"""
    if os.path.abspath(out) == os.path.abspath(ROOT):
        return BP.page(path, *args)
    keep = BP.ROOT
    BP.ROOT = out
    try:
        return BP.page(path, *args)
    finally:
        BP.ROOT = keep


def build(adir=ADIR, out=ROOT, now=None):
    now = now or AS.now_utc()
    idx = load(os.path.join(adir, "index.json"), {}) or {}
    items, hidden = [], set()
    for x in idx.get("items") or []:
        slug = str(x.get("slug") or "")
        if not slug or not os.path.exists(os.path.join(adir, f"{slug}.json")):
            continue
        a = load(os.path.join(adir, f"{slug}.json"))
        if not a:
            continue
        if not AS.visible(x, now, a):              # scheduled for later: nowhere on the site yet
            hidden.add(slug)
            continue
        x = dict(x)
        x["_pub"] = AS.publish_time(x, a)
        items.append((x, a))
    seen = {str(x.get("slug") or "") for x in idx.get("items") or []}
    for fn in glob.glob(os.path.join(adir, "*.json")):     # written ahead but not in the index yet
        if os.path.basename(fn) != "index.json" and os.path.basename(fn)[:-5] not in seen:
            a = load(fn) or {}
            if isinstance(a, dict) and not AS.visible(a, now):
                hidden.add(str(a.get("slug") or os.path.basename(fn)[:-5]))
    shown = {x["slug"] for x, _a in items}
    for slug in hidden - shown:                    # an old build of it must not stay readable
        if "/" in slug or "\\" in slug or slug in ("", ".", ".."):
            continue
        d = os.path.join(out, "learn", "articles", slug)
        if os.path.isdir(d):
            shutil.rmtree(d)
    items.sort(key=lambda p: AS.sort_key(p[0], p[1]), reverse=True)   # newest first by publish time
    names = mkt_names()
    urls = []
    extra = f"<style>{BR.RCSS}{CSS}</style>"
    for x, a in items:
        a = dict(a, _pub=x["_pub"])
        ld = {"@context": "https://schema.org", "@type": "Article", "headline": a["text"]["fa"]["title"],
              "description": a["text"]["fa"]["dek"], "datePublished": AS.publish_iso(x, a),
              "dateCreated": a.get("created_at") or a["date"], "inLanguage": "fa",      # the other languages have their own page (build_lang_pages.py)
              "author": BP.FOUNDER,
              "publisher": {"@type": "Organization", "name": "entekhab.net"},
              "citation": [moved_links.good(r["url"]) or r["title"] for r in a["refs"]]}
        body = BR.finish("", BR.tri(lambda lg, a=a: article_body(a, lg, names))) + f"<script>{JS}</script>"
        urls.append(_write(out, f"learn/articles/{a['slug']}/", a["text"]["fa"]["title"], a["text"]["fa"]["dek"], body,
                           extra + f"<script type='application/ld+json'>{BP.sj(ld)}</script>"))
    hub = [x for x, _a in items]
    body = BR.finish("", BR.tri(lambda lg: hub_body(hub, lg, names))) + f"<script>{JS}</script>"
    urls.insert(0, _write(out, "learn/articles/", s("hub", "fa"), s("lead", "fa"), body, extra))
    return urls, len(hidden - shown)


def main():
    ap = argparse.ArgumentParser(description="build /learn/articles/")
    ap.add_argument("--data", default=os.environ.get("ARTICLES_DATA_DIR") or ADIR, help="articles folder (default data/articles)")
    ap.add_argument("--out", default=os.environ.get("ARTICLES_OUT_DIR") or ROOT, help="site root to write into (default the repo)")
    ap.add_argument("--now", default="", help="build as if it were this UTC time (tests)")
    args = ap.parse_args()
    now = AS.parse(args.now) if args.now else None
    urls, waiting = build(args.data, args.out, now)
    if os.path.abspath(args.out) == os.path.abspath(ROOT):
        BR.add_to_sitemap(urls)
        try:                                       # the homepage's own selection, made from what was just published
            import home_picks
            home_picks.build(now)
        except Exception as x:                     # the articles must not wait for it: without the file the homepage hides that part
            print("::warning::home picks:", x)
    print("article pages:", len(urls), "· scheduled for later:", waiting)


if __name__ == "__main__":
    main()
