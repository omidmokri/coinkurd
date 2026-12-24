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
    # numbers
    (r"(?<=[0-9۰-۹٠-٩]) ?درصد", "%"),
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

_COMPARE = re.compile(f"[{L}]*[ەێۆڵڕڤ][{L}]*\u200cتر(?=ین|ی?{E})")       # «تەنک‌تر» → «تەنکتر»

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


# the same rules in words, for a translator's prompt
GUIDE = """
- Sorani has its own words: never copy a Persian or Arabic word over, and never use the letters ص ض ط ظ ذ ث آ أ ؤ.
  Percent is always % right after the number. Use: index = پێوەر, percentage point = خاڵی سەدی, coefficient = هاوکۆلکە,
  multiple = چەندجارە, exchange (a venue) = ئاڵوگۆڕگە or بۆرسە, volatility = هەڵبەزودابەز, implied = شاراوە, loss = زیان,
  profit or interest = سوود or قازانج, gold = زێڕ, silver = زیو, price = نرخ, trade = مامەڵە, buy and sell = کڕین و فرۆشتن,
  inflation = هەڵاوسان, liquidity = نەقدینە, return = گەڕانەوە, average = تێکڕا, settlement = یەکلاکردنەوە, energy = وزە,
  net = پوخت, gross = ناپوخت, investor = وەبەرهێنەر, test = تاقیکردنەوە, macro = ماکرۆ, metals = کانزاکان,
  "A minus B" in words = A پاش لێدەرکردنی B, January = کانوونی دووەم, December = کانوونی یەکەم."""


def fix(text):
    """the same text with the words that have one right Sorani form put right"""
    if not isinstance(text, str) or not text:
        return text
    for rx, to in _RULES:
        text = rx.sub(to, text)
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
