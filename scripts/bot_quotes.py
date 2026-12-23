# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
Quote of the day in the bot: Omid Dabbaghchi Mokri's 1000 quotes about markets (data/quotes/<lang>.json).

  * the day's quote is the same one the site shows: index = days since 1970-01-01 (UTC) mod 1000 → quote n = index + 1
  * «یکی دیگر» steps to the next quote (callback qt:<index>), the page of all quotes is entekhab.net/quotes/
  * languages: fa, ckb and en come from their own data files; Kurmanji and Arabic follow the bot's own rule in
    bot_i18n.pick (kmr → English, ar → English). A missing file, or a quote missing from a translation, falls back to
    the Persian original, so a translation that is added later is picked up without a code change.

Callback namespace: qt:<index 0-999>.   Command: /quote.
"""
import html
import json
import os
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, "data", "quotes")
SITE = "https://entekhab.net"
PAGE = SITE + "/quotes/"
N = 1000
SRC = {"fa": "fa", "ckb": "ckb", "en": "en", "kmr": "en", "ar": "en"}   # which data file a bot language reads first
_FA = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
_AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
_CACHE = {}

T = {
    "title": {"fa": "سخن روز", "ckb": "وتەی ڕۆژ", "kmr": "Gotina rojê", "ar": "مقولة اليوم", "en": "Quote of the day"},
    "num": {"fa": "سخن {n} از {t}", "ckb": "وتەی {n} لە {t}", "kmr": "Gotina {n} ji {t}", "ar": "المقولة {n} من {t}",
            "en": "Quote {n} of {t}"},
    "b_next": {"fa": "🔄 یکی دیگر", "ckb": "🔄 یەکێکی تر", "kmr": "🔄 Yeke din", "ar": "🔄 واحدة أخرى", "en": "🔄 Another one"},
    "b_today": {"fa": "☀️ سخن امروز", "ckb": "☀️ وتەی ئەمڕۆ", "kmr": "☀️ Gotina îro", "ar": "☀️ مقولة اليوم", "en": "☀️ Today's quote"},
    "b_site": {"fa": "🌐 همهٔ سخن‌ها در سایت", "ckb": "🌐 هەموو وتەکان لە ماڵپەڕ", "kmr": "🌐 Hemû gotin li malperê",
               "ar": "🌐 كل المقولات في الموقع", "en": "🌐 All quotes on the site"},
    "b_home": {"fa": "🏠 خانه", "ckb": "🏠 سەرەکی", "kmr": "🏠 Mal", "ar": "🏠 الرئيسية", "en": "🏠 Home"},
    "none": {"fa": "سخن‌ها الان در دسترس نیستند؛ کمی بعد دوباره امتحان کنید.",
             "ckb": "وتەکان ئێستا بەردەست نین؛ کەمێکی تر دووبارە هەوڵ بدەرەوە.",
             "kmr": "Gotin niha ne berdest in; paşê dîsa biceribîne.", "ar": "المقولات غير متاحة الآن؛ حاول بعد قليل.",
             "en": "The quotes are not available right now; please try again a little later."},
}
AUTHOR = {"fa": "امید دباغچی مکری", "ckb": "ئومێد دەباغچی مکری", "en": "Omid Dabbaghchi Mokri"}


def L(key, lang, **kw):
    d = T[key]
    s = d.get(lang) or d["en"]
    return s.format(**kw) if kw else s


def num(n, lang):
    s = str(n)
    return s.translate(_FA) if lang == "fa" else s.translate(_AR) if lang in ("ckb", "ar") else s


def e(s):
    return html.escape(str(s or ""), quote=False)


def load(code):
    """data/quotes/<code>.json → {"author": {...}, "by": {n: quote}} or None; re-read when the file changes
    (the bot pulls main every hour, so a translation that lands is used without a restart)"""
    path = os.path.join(DIR, code + ".json")
    try:
        mt = os.path.getmtime(path)
    except OSError:
        return None
    hit = _CACHE.get(code)
    if hit and hit[0] == mt:
        return hit[1]
    try:
        d = json.load(open(path, encoding="utf-8"))
        by = {}
        for q in d.get("quotes") or []:
            n, t = q.get("n"), q.get("t")
            if isinstance(n, int) and 1 <= n <= N and isinstance(t, str) and t.strip():
                by[n] = q
        val = {"author": d.get("author") if isinstance(d.get("author"), dict) else {}, "by": by}
    except Exception:
        val = None
    _CACHE[code] = (mt, val)
    return val


def day_index(now=None):
    """the same day index as the site: whole UTC days since the epoch, mod 1000"""
    return int((time.time() if now is None else now) // 86400) % N


def get(lang, index):
    """→ (quote dict, language of its text, author name) for 0-based index, or None when no data file is readable"""
    n = index % N + 1
    for code in dict.fromkeys((SRC.get(lang, "fa"), "fa")):
        d = load(code)
        if d and n in d["by"]:
            return d["by"][n], code, (d["author"].get(code) or AUTHOR.get(code) or AUTHOR["fa"])
    return None


def btn(text, data):
    return {"text": text[:60], "callback_data": data}


def screen(lang, index=None, home=True):
    """→ (text, rows): the quote with its author line, «another one», the site page and (optionally) home"""
    today = day_index()
    index = today if index is None else int(index) % N
    got = get(lang, index)
    if not got:
        return "💬 <b>" + L("title", lang) + "</b>\n\n" + L("none", lang), [[btn(L("b_home", lang), "m:main")]] if home else []
    q, code, author = got
    n = index + 1
    open_q, close_q = ("“", "”") if code == "en" else ("«", "»")
    head = "💬 <b>" + e(L("title", lang)) + "</b>"
    out = [head, "<i>" + e(L("num", lang, n=num(n, lang), t=num(N, lang))) + "</i>", "",
           "<b>" + open_q + e(q["t"].strip()) + close_q + "</b>", "", "— " + e(author)]
    if (q.get("c") or "").strip():
        out += ["", "🏷 <i>" + e(q["c"].strip()) + "</i>"]
    rows = [[btn(L("b_next", lang), f"qt:{(index + 1) % N}")]]
    if index != today:
        rows[0].append(btn(L("b_today", lang), "qt:"))
    rows.append([{"text": L("b_site", lang), "url": f"{PAGE}#q-{n}"}])
    if home:
        rows.append([btn(L("b_home", lang), "m:main")])
    return "\n".join(out), rows


def route(val, lang):
    """callback qt:<index> → (text, rows); qt: alone (or anything unreadable) is today's quote"""
    v = (val or "").strip()
    return screen(lang, int(v) if v.isdigit() else None)
