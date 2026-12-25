# Author: Omid Dabbaghchi Mokri
"""The name of the site is «انتخاب» (Entekhab). It is also the everyday Persian word for "choice" and "election", and the
machine translators took it for one: 100 channel posts said "Weekly Choice Prediction", «ماڵپەڕی هەڵبژاردن» (the election site)
or «موقع الاختيار». A name is not translated: Entekhab in English, «ئینتیخاب» in Sorani as everywhere on the site, «انتخاب» in Arabic.

fix(lang, text) puts the name back where the words around it leave no doubt: the site, the TV, the weekly prediction.
RULE is the sentence every translation prompt carries, so new posts come out right. 2026-12-25"""
import re

RULE = ("«انتخاب» after سایت، تلویزیون، ربات، اپ, or in «پیش‌بینی هفتگی انتخاب», is the NAME of this website, never the word "
        "'choice' or 'election': write Entekhab in English, ئینتیخاب in Sorani, انتخاب in Arabic.")

_CKB = r"(?:هەڵبژاردن|انتخاب|ئەنتەخاب|ئینتێخاب|ئەنتخاب|ئینتخاب)"
_AR = r"(?:ال[اإ]?اختيار|الاختيار|الانتخاب|[إا]نتخاب)"
FIX = {
    "en": [(re.compile(r"\bWeekly (?:Choice|Selection|Election)s? Prediction\b", re.I), "Entekhab Weekly Prediction"),
           (re.compile(r"\bWeekly Prediction (?:Choice|Selection|Election)\b", re.I), "Entekhab Weekly Prediction"),
           (re.compile(r"\b(?:Choice|Selection|Election) (?=(?:web)?site; live|TV \||Television \|)", re.I), "Entekhab ")],
    "ckb": [(re.compile(r"((?:ماڵپەڕی|سایتی|تەلەڤیزیۆنی|تەلەفزیۆنی|بۆتی) )" + _CKB + r"(?=[\s|؛:،.\]]|$)"), r"\1ئینتیخاب"),
            (re.compile(r"((?:پێشبینیی?|پێشبڕکێی) [هح]ەفتانەی )" + _CKB + r"(?=[\s|؛:،.\]]|$)"), r"\1ئینتیخاب")],
    "ar": [(re.compile(r"((?:موقع|تلفزيون|بوت) )" + _AR + r"(?=[\s|؛:،.\]]|$)"), r"\1انتخاب"),
           (re.compile(r"((?:التنبؤ|التنبؤات|التوقع|التوقعات) الأسبوعي[ةه]?) (?:ل|من )(?:لاختيار|الاختيار|لانتخاب|الانتخاب)(?=[\s|؛:،.\]]|$)"), r"\1 لموقع انتخاب")],
}


def fix(lang, text):
    for rx, to in FIX.get(lang, ()):
        text = rx.sub(to, text or "")
    return text


def fix_post(tr):
    """the title and text of every translation of one post, in place -> how many changed"""
    n = 0
    for lang, t in (tr or {}).items():
        if lang in FIX and isinstance(t, dict):
            for k in ("title", "text"):
                if isinstance(t.get(k), str):
                    new = fix(lang, t[k])
                    n += new != t[k]
                    t[k] = new
    return n
