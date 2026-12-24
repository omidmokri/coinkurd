#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Persian and Arabic words left inside a Sorani text (a machine translator now and then copies one over).

  fix(text)      the words with one right Sorani form in every sentence are put right: «شاخصی» → «پێوەری»,
                 «2.5 درصد» → «2.5%», «هر» → «هەر», «سود» → «سوود», «بازار» → «بازاڕ», old letters → today's.
  foreign(text)  the words still not Sorani, as a list: written with letters Sorani does not have (ص ض ط ظ ذ ث آ …),
                 or one of the common Persian words below. Their right word depends on the sentence, so they are
                 never swapped blindly: the translation is asked for again (scripts/owner_l10n.py).

Words that Sorani shares with Persian (نرخ، دارایی، زیان، بانکی، شکست، جاری، درک …) and people's names pass.
"""
import re

# a word: Arabic-script letters, marks and the zero-width joiners, without the punctuation ، ؛ ؟ and the digits
WORD = re.compile("[\u0620-\u065f\u066e-\u06d3\u06d5-\u06ef\u06fa-\u06ff\u200c\u200d]+")
L = "\u0620-\u065f\u066e-\u06d3\u06d5-\u06ef\u06fa-\u06ff"
B, E = f"(?<![{L}\u200c])", f"(?![{L}\u200c])"
NOT_SORANI = re.compile("[ذصضطظثآأإؤةٱىًٌٍَُِّْٔ]")          # letters and marks Sorani is not written with

_RULES = [(re.compile(a), b) for a, b in [
    # the older way of typing ە, and the Arabic ي ك ى
    ("\u0647\u200c", "ە"), ("ك", "ک"), ("[يى]", "ی"),
    (f"(?<=[{L}])(?<![اویۆێەهە])ه{E}", "ە"),
    ("ڕؤ", "ڕۆ"), ("ضەر", "زەر"),
    (f"{B}درەد(?=ەکان|دا|ییە|یی|ی|ە|ێک|{E})", "درصد"),            # the Persian word with the ص lost on the way
    # numbers
    (r"(?<=[0-9۰-۹٠-٩]) ?درصدیی(?!ە)", "%ی"), (r"(?<=[0-9۰-۹٠-٩]) ?درصدییە", "%ە"),
    (r"(?<=[0-9۰-۹٠-٩]) ?درصد(?!ێک)", "%"),
    (f"(خاڵی|خاڵ|ڕێژەی|ڕێژەیی) درصدی?{E}", r"\1 سەدی"),
    # one Sorani word whatever the sentence says; a suffix after a consonant stays as it is
    (f"{B}شاخص", "پێوەر"), (f"{B}صندوق", "سندوق"), (f"{B}بورصە", "بۆرسە"), (f"{B}بۆرصە", "بۆرسە"),
    (f"{B}صفر", "سفر"), (f"{B}صافی", "سافی"), (f"{B}شباط", "شوبات"), (f"{B}لەحظەی+(?=ە)", "ساتەوەختیی"), (f"{B}لەحظەی+", "ساتەوەختی"),
    (f"{B}طلا{E}", "زێڕ"), (f"{B}طلا\u200c?(ی|دا){E}", r"زێڕ\1"),
    (f"{B}ئ[یێ]ث[یێ]?ە?ر[یێ][ۆە]?م", "ئیتریۆم"), (f"{B}ئ[یێ]ثەر", "ئیتەر"),
    (f"{B}سوآپ", "سواپ"), (f"{B}نرخگذاری", "نرخدانانی"), (f"{B}گیگاواط", "گیگاوات"),
    (f"{B}هر{E}", "هەر"), (f"{B}سود(?!ا)", "سوود"), (f"{B}بازار", "بازاڕ"), (f"{B}چرا{E}", "بۆچی"),
    (f"(?<!ئەم )(?<!ئەو ){B}سیاستە(?=ی{E}|یان|دا|{E})", "سیاسەت"), (f"{B}سیاستەیەی{E}", "سیاسەتەی"), (f"{B}سیاست", "سیاسەت"), (f"{B}این{E}", "ئەم"), (f"{B}برای{E}", "بۆ"), (f"{B}بدون{E}", "بەبێ"),
    (f"{B}منفی{E}", "نەرێنی"), (f"{B}کالا(ی?){E}", r"کاڵا\1"), (f"{B}فلزات{E}", "کانزاکان"),
    (f"کڕین(ی?)( ?و |-)فروش{E}", r"کڕین\1\2فرۆشتن"),
    (f"{B}ایالات متحد[هە]{E}", "ویلایەتە یەکگرتووەکان"),
    ("ث", "س"),                                       # what is left with ث is a name: «ڤیسواناث» → «ڤیسواناس»
]]

_COMPARE = re.compile(f"[{L}]*[ەێۆڵڕڤ][{L}]*\u200cتر(?=ین|[یەن]?{E})")       # «تەنک‌تر» → «تەنکتر»

# Persian words that are not Sorani. Only words no Sorani sentence or name uses belong here.
PERSIAN = set("""
این آن است چنین همین همان همچنین هم برای بدون چرا چون نیز نیست نیستند بود بودند بوده شد شده شدن شدند شود باید باشد یعنی
کنید کنند کند کنم کرده کردند دارد دارند دارای ندارد اگر زیرا هنوز پس پیش به که از هر کم نه له
سود سودی قیمت قیمتی نقره ارز ارزی ارزش معامله معاملات معاملاتی فروش خرید هزینه نوسان نوسانی پرنوسان نقدینگی نقدشوندگی
بازده منفی منهای منها متقابل مفهوم مفاهیم حساب حسابی حسابداری کلان خرد ایالات متحده فلزات فلزی واقعی ناگهانی اخیر دقیق
متغیر حرکت پوشش پول پولی تورم تورمی بازار بازاری نقد نقدی مدت حدود شواهد روزانه روز روزها سال سالانه ماهانه هفته هفتگی
دوباره قابل نسبت ورود خروج بهای پشیمانی معمول معمولاً ناپایدار تحدب ترتیب کالا کالای مالی سیاستی سرمایه اعتباری
میانگین میانگینی انرژی ژانویه سهام سهامی کاهش رشد احتمال رفتار تغییر بررسی حساسیت منحنی نهایی عدد سررسید اهرم فردی مشترک
شناور شناوری جریان جریانی پاداش توالی دیرش دیرشی پرهیز سازوکار سازوکاری پویای بنیادی تسویه
مقایسه برابر بالاتر کمتر بیشتر استفاده پایان نتیجه محاسبه تفاوت اختلاف بازگشت بازگشتی عاملی تمرکز تولید مشتقات
بستن سفارشی بازتوازن دیگر دیگری امروز دیروز اکنون حتی مانند بسیار یکی چند سه پنج شش هفت هشت توان توانی کلیدی
""".split()) - {"توانی", "توان", "برابر", "بنیادی", "چند", "پنج"}
_SUFFIX = re.compile("(یی|ی|ە|ێک|دا|ن|ەکە|ەکان|ییەکان|یەکان)?(ی|دا|یان|ە|ەوە)?$")       # «ناگهانیی», «هزینەکان»
_HALF = re.compile("^ن?می\u200c|\u200c(ها|های|هایی|ای|تر|ترین|اند|شده|گذاری)$")


# Finance terms the translator left in Persian. In these articles each has one meaning, so one Sorani term; the suffix
# after it is kept, and adjusted when the Sorani term ends in a vowel (ضریبەکانی → هاوکۆلکەکانی, ضریبێک → هاوکۆلکەیەک).
_PHRASES = [(re.compile(a), b) for a, b in [
    (f"{B}(یەکەی|یەکەدی|یەکە|واحد|خاڵی|خاڵ) درصد(ی|یی)?{E}", "خاڵی سەدی"), (f"{B}(یەکەی|یەکەدی|یەکە|واحد|خاڵی|خاڵ) درصدی*ە{E}", "خاڵی سەدییە"),
    (f"{B}(یەکەی|یەکەدی|یەکە|واحد|خاڵی|خاڵ) درصددا", "خاڵی سەدیدا"),
    (f"{B}یەکەیەکی درصدی{E}", "خاڵێکی سەدیی"), (f"{B}مەودای درصدییە{E}", "مەودایە بە لەسەد"),
    (f"{B}درصدەکانی{E}", "ڕێژە سەدییەکانی"), (f"{B}درصدێکی{E}", "ڕێژەیەکی سەدیی"), (f"{B}درصدی(?= [{L}])", "ڕێژەی سەدیی"),
    (f"{B}حد ?ضرر", "سنووری زیان"), (f"{B}حد سوود", "ئامانجی سوود"), (f"{B}صرف (مدت|مدی){E}", "پریمیۆمی ماوە"), (f"{B}صرف مدتە?(وە|دا){E}", r"پریمیۆمی ماوە\1"),
    (f"{B}صرف ریسکی?{E}", "پریمیۆمی مەترسی"), (f"{B}تسهیلی? کمّی{E}", "نەرمکاریی چەندایەتی"), ("شیر و خط", "شێر و خەت"),
    (f"{B}آسنی ئاسن", "بەردی ئاسن"), (f"{B}بە ترتیب{E}", "بە ڕیزبەندی"), (f"{B}بە معمول{E}", "بەزۆری"),
    (f"{B}ضربدر{E}|{B}ضرب لە{E}", "×"), (r"(?<=[0-9%]) منهای (?=[0-9])", " − "), (f"{B}منهای?{E}", "پاش لێدەرکردنی"),
    (r"لێڤەرێج \(اهرم\)", "لێڤەرێج"), (f"{B}معاملاتیی?{E}", "مامەڵەکاری"), (f"{B}بهای{E}", "بەهای"), (f"{B}برآورد کرا", "خەمڵێنرا"), (f"{B}برآورد بکەن{E}", "بخەمڵێنن"),
    (f"{B}صرافی(?= [A-Za-z])", "ئاڵوگۆڕگەی"), (f"{B}هەمان درصد{E}", "هەمان ڕێژە"), (f"{B}چەند درصدێکە", "چەند لەسەدێکە"), (f"{B}تەقاطعی?{E}", "یەکتربڕینی"), (f"{B}سیاسەتی پولیی?{E}", "سیاسەتی دراوی"),
    (f"{B}ژانوی[ەه]ی?(?= 20)", "کانوونی دووەمی"), (f"{B}ژانوی[ەه]", "کانوونی دووەم"), (f"{B}(پڕ|پر)-?\u200c?(نوسان|تەلاطم)", "پڕهەڵبەزودابەز"),
]]
_TERMS = {
    "نوسان": "هەڵبەزودابەز", "تەلاطم": "هەڵبەزودابەز", "تلاطم": "هەڵبەزودابەز", "ضریب": "هاوکۆلکە", "تورم": "هەڵاوسان",
    "ناخالص": "ناپوخت", "خالص": "پوخت", "متقابل": "دوولایەنە", "ضمنی": "شاراوە", "انرژی": "وزە", "نقدینگی": "نەقدینە",
    "نقدشوندگی": "نەقدینە", "دیرش": "دیوراسیۆن", "تحدب": "قۆقزی", "بازگشت": "گەڕانەوە", "جریان": "ڕەوت", "سفارش": "فەرمان",
    "خرد": "وردە", "سازوکار": "میکانیزم", "پاداش": "پاداشت", "پویا": "داینامیک", "عامل": "فاکتەر", "بازتوازن": "هاوسەنگکردنەوە",
    "صرافی": "ئاڵوگۆڕگە", "صۆرافی": "ئاڵوگۆڕگە", "صرافە": "ئاڵوگۆڕگە", "تسویە": "یەکلاکردنەوە", "تسویه": "یەکلاکردنەوە", "معاملە": "مامەڵە", "ضرر": "زیان",
    "مصرف": "بەکاربردن", "برآوردگەر": "خەمڵێنەر", "برآورد": "خەمڵاندن", "توالی": "زنجیرە", "کلان": "ماکرۆ", "شرط": "مەرج",
    "سطح": "ئاست", "رشد": "گەشە", "فرض": "گریمانە", "یوآن": "یوان", "کاغذ": "کاغەز", "مالی": "دارایی", "پولی": "دراوی",
    "ارز": "دراو", "جووتارز": "جووتدراو", "فلزات": "کانزاکان", "حساب": "هەژمار", "میانگین": "تێکڕا", "اهرم": "لێڤەرێج",
    "معاملات": "مامەڵەکان", "قیمت": "نرخ", "هزینە": "تێچوو", "آزمون": "تاقیکردنەوە", "مفهوم": "چەمک", "دوبارە": "دووبارە",
    "فروش": "فرۆشتن", "خرید": "کڕین", "سەرمایەگذار": "وەبەرهێنەر", "تصمیم": "بڕیار", "پشیمانی": "پەشیمانی", "فقط": "تەنها",
    "روزانە": "ڕۆژانە", "مقایسە": "بەراورد", "آفتاب": "خۆر", "نقدی": "نەقدی", "پول": "پارە",
}
_TAIL = "(?:ی?ی|ە|ن|م|یان|دا|یدا|ییە|یە|ەوە|یەوە|ەکە\\w*|ەکان\\w*|یەکان\\w*|ییەکان\\w*|یەکە\\w*|ێک\\w*|یەک\\w*|انە\\w*|یانە\\w*|ترین|تر)?"
_TERM = re.compile(f"{B}({'|'.join(sorted(_TERMS, key=len, reverse=True))})({_TAIL}){E}")


def _term(m):
    old, tail = m.group(1), m.group(2)
    new = _TERMS[old]
    if old == "کلان" and tail == "ی":
        tail = ""
    after = m.string[m.end():m.end() + 1]
    if new.endswith("ە"):                                  # after a vowel: ە falls, ێک is یەک
        if old.endswith("ی") and re.match("ی(ەکان|ەکە|ە$|ەوە|دا$|یە$)", tail):
            tail = tail[1:]                                # صرافییەکان: its own ی
        elif old.endswith("ی") and tail == "" and old in ("توالی",):
            tail = "ی"
        if tail.startswith("ێک"):
            tail = "یەک" + tail[2:]
        elif tail in ("ە", "یە", "ییە"):
            tail = "یە" if after in ("", ".", "،", "؛", ":", "؟", ";", ",") else ""    # "is", or the ە of «ضریبە گرنگەکان»
        elif tail.startswith("ە"):
            tail = tail[1:]
    elif new[-1] in "یۆ" and tail.startswith("ە"):
        tail = "ی" + tail
    elif new == "دارایی" and tail.startswith("ی") or new.endswith("ی") and tail.startswith("یی"):
        tail = tail[1:]
    elif new.endswith("ی") and tail == "ی":
        tail = ""
    return new + tail


# "Floating", which a translator takes for a swimmer: a floating rate, currency or debt is «گۆڕاو» (Omid, 2026-12-24:
# «مەلەوان» is wrong), a floating profit or loss is one not realised yet, «بەدینەهاتوو». Only after a word that says
# which of the two it is, so a real swimmer stays one.
_SWIM = f"(?:مەلەوان|مەلەوکەر|مەلەکەر|مەلەکردن|مەلەون(?=یش)|مەلەو|مەلەن|مەلە(?=دا{E}))"
_SWIM_TAIL = f"(ی?یان|یشیان|یشەوە|یش|ی|دا|بوونی?)?{E}"
_REGIME = re.compile(f"{B}(ڕژێم|سیستەم|سیستم)(ی|ەکانی) {_SWIM}{_SWIM_TAIL}")
_UNREAL = re.compile(f"{B}(قازانج|زیان)ی {_SWIM}(ی)?{E}")
_FLOAT = re.compile(f"{B}((?:نرخ|ڕێژە|سوود|دراو|قەرز|ئاڵوگۆڕ)[{L}]*(?: (?!وەک{E}|لە{E}|و{E})[{L}]+){{0,3}}) {_SWIM}{_SWIM_TAIL}")
_FLOAT_WAY = re.compile(f"{B}((?:نرخ|ڕێژە|سوود)[{L}]*) بە شێوەیەکی {_SWIM}ی?{E}")
_FLOAT_BE = re.compile(f"{B}{_SWIM}(بوونی) (?=نرخ|ڕێژە)")


def floating(text):
    if "مەلە" not in (text or ""):
        return text
    tail = lambda t: (t or "").replace("ییان", "یان")
    text = _REGIME.sub(lambda m: f"{m[1]}{m[2]} نرخی گۆڕاو{tail(m[3])}", text)
    text = _UNREAL.sub(lambda m: f"{m[1]}ی بەدینەهاتوو{m[2] or ''}", text)
    text = _FLOAT_WAY.sub(r"\1 بە شێوەیەکی گۆڕاو", text)
    text = _FLOAT.sub(lambda m: f"{m[1]} گۆڕاو{tail(m[2])}", text)
    return _FLOAT_BE.sub(r"گۆڕاو\1 ", text)


# the same rules in words, for a translator's prompt
GUIDE = """
- Sorani has its own words: never copy a Persian or Arabic word over, and never use the letters ص ض ط ظ ذ ث آ أ ؤ.
  Percent is always % right after the number. The Sorani for the usual terms: index = پێوەر, percentage point = خاڵی سەدی,
  basis point = خاڵی بنەڕەتی (never mix the two), coefficient = هاوکۆلکە, factor = فاکتەر, multiple = چەندجارە, times (×) = ×,
  minus = پاش لێدەرکردنی, exchange (a venue) = ئاڵوگۆڕگە, volatility = هەڵبەزودابەز, implied = شاراوە, loss = زیان,
  profit = قازانج, interest = سوود, return = گەڕانەوە, bond yield = قازانج, gold = زێڕ, silver = زیو, iron ore = بەردی ئاسن,
  price = نرخ, trade = مامەڵە, order = فەرمان, buy and sell = کڕین و فرۆشتن, inflation = هەڵاوسان, liquidity = نەقدینە,
  average = تێکڕا, estimate = خەمڵاندن, settlement = یەکلاکردنەوە, rebalancing = هاوسەنگکردنەوە, term premium = پریمیۆمی ماوە,
  reward = پاداشت, line = هێڵ, flow = ڕەوت, retail trader = مامەڵەکاری وردە, energy = وزە, net = پوخت, gross = ناپوخت,
  investor = وەبەرهێنەر, metals = کانزاکان, unstable = ناجێگیر, temporary = کاتی, usually = بەزۆری, such a = لەم جۆرە,
  floating or variable rate = نرخی گۆڕاو / ڕێژەی گۆڕاو (never مەلەوان, which is a swimmer), floating profit or loss =
  قازانجی / زیانی بەدینەهاتوو.
  Months: January = کانوونی دووەم, December = کانوونی یەکەم."""


def fix(text):
    """the same text with the words that have one right Sorani form put right"""
    if not isinstance(text, str) or not text:
        return text
    for rx, to in _RULES:
        text = rx.sub(to, text)
    for rx, to in _PHRASES:
        text = rx.sub(to, text)
    text = floating(_TERM.sub(_term, text))
    text = _COMPARE.sub(lambda m: m.group().replace("\u200c", ""), text)
    return text


def _persian(w):
    if w in PERSIAN:
        return True
    if len(w) > 4 and not w.startswith(("دارایی", "کردە")):
        for n in range(1, min(8, len(w) - 3)):
            if _SUFFIX.fullmatch(w[-n:]) and (w[:-n] in PERSIAN and len(w) - n > 3 or w[:-n] + "ه" in PERSIAN and w[-n] == "ە"):
                return True
    return False


def foreign(text):
    """the words of a Sorani text that are Persian or Arabic, in order, each once"""
    out = []
    for m in WORD.finditer(text or ""):
        w = m.group().strip("\u200c\u200d")
        if w and w not in out and (NOT_SORANI.search(w) or _persian(w) or _HALF.search(w)):
            out.append(w)
    return out


def walk(x, f):
    """the same structure with f applied to every string in it"""
    if isinstance(x, str):
        return f(x)
    if isinstance(x, list):
        return [walk(y, f) for y in x]
    if isinstance(x, dict):
        return {k: walk(v, f) for k, v in x.items()}
    return x
