#!/usr/bin/env python3
"""
/market/ in 43 more languages: machine translation of the workspace's English strings, a few at a time, kept for good.

Owner's choice (2026-11-15): the site's free Gemini key does the translating, in CI, after each publish — no cost, and
a string not translated yet simply shows in English (assets/pro/i18n.js: P.tr falls back to English).

What is translated (English is the source; the site's own four languages stay hand-written in i18n.js):
  * every string of the workspace (S.en in assets/pro/i18n.js, read with node exactly as tests/test_pro_i18n.py does);
  * the page text search engines read (title, description, the heading, the line under it, the "what this workspace
    has" section of market/index.html, one block — a heading, a list item, a paragraph — at a time).

The cache, data/pro_l10n/<code>.json (committed by update.yml, one file per language):
  {"lang": "de", "s": {"<key>": ["<hash of the English>", "<translation>"]}}
A translation is kept only when it passes the checks below; when the English of a key changes, its hash no longer
matches and the key is translated again (until then the page shows the new English). Nothing is ever invented: a
batch Gemini answers badly is dropped and asked again next run.

Checks on every translated string (check()):
  * the same {placeholders} as the English, and for page text the same HTML tags (attributes included) in the same order;
  * every protected name in the English (Binance, tgju, Coin_Kurd, TradingView, USDT, RSI, B-ADJ …) still there;
  * written in the language's script (Cyrillic for Russian, Devanagari for Hindi …) wherever the English has words to
    translate, no Arabic letters in a language that does not use them, and not just the English handed back;
  * not empty and not absurdly long.

Budget — the free Gemini quota is shared with the site's own steps (post translations, news, Arabic, reports), and those
come first. The owner keeps several free keys (one per Google account), each with its own daily quota, so the ceiling
is PRO_L10N_DAILY calls (default 80) a key a quota day — Google resets it at midnight Pacific time, and the count is
kept in data/pro_l10n/_quota.json. A run stops at --requests calls (default 10 a key) or --seconds (default 200).
Only the run's own model is used (scripts/ai.py's generate_on_model): a key whose quota runs out hands over to the
next key, and ai.py's fallback models are left to the site's own steps (on 2026-11-15 a run walked those models and
used up two models' day within minutes of the reset).

With more than one key the batches of a run go out several at a time — one worker a key, each worker on its own key,
so the per-minute limits do not collide. Languages are filled in PRIORITY order, so each becomes complete as early as
possible.

CLI:  python3 scripts/pro_l10n.py [--requests N] [--seconds S] [--lang de,tr] [--batch 120] [--jobs N] [--status]
Test: python3 tests/test_pro_l10n.py (a fake Gemini in its real answer format; no network)
"""
import argparse
import hashlib
import html
import json
import os
import queue
import re
import subprocess
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pro_langs  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRO = os.path.join(ROOT, "assets", "pro")
CACHE = os.path.join(ROOT, "data", "pro_l10n")
TEMPLATE = os.path.join(ROOT, "market", "index.html")

# the order languages are filled in: the largest audiences of the channel's region and of crypto first
PRIORITY = ["kmr", "tr", "ru", "es", "br", "de", "fr", "hi", "id", "ur", "vi", "cn", "uk", "it", "pl", "nl", "jp",
            "kr", "tw", "th", "fil", "ms", "bn", "mr", "pa", "sw", "ta", "te", "iw", "gr", "ro", "cz", "hu", "se",
            "no", "da", "fi", "pt", "bg", "hr", "sr", "sk", "sl", "lt", "lv", "et", "cat"]
# a language added later to pro_langs.LANGS (room is kept for 66) joins the end of the queue by itself
PRIORITY = [c for c in PRIORITY if c in pro_langs.NEW] + [c for c in pro_langs.NEW if c not in PRIORITY]
assert len(PRIORITY) == len(set(PRIORITY)) and sorted(PRIORITY) == sorted(pro_langs.NEW), "PRIORITY must list every new language once"

# names and codes that stay exactly as written in every language
KEEP = ["Binance", "OKX", "Bybit", "Deribit", "Gate", "tgju.org", "tgju", "TradingView", "Lightweight Charts", "Coin_Kurd",
        "Coin Kurd", "Entekhab", "entekhab.net", "Kurdistani", "ForexFactory", "Telegram", "Discord", "exchange-api",
        "USDT", "USDC", "BTC", "ETH", "XAUT", "PAXG", "BTC1!", "ETH1!", "B-ADJ", "CSV", "PNG", "JSON", "QR", "UTC", "RSI",
        "MACD", "EMA", "SMA", "WMA", "HMA", "VWAP", "ATR", "ADX", "DMI", "CCI", "OBV", "TSI", "PPO", "TRIX", "ALMA",
        "DEMA", "TEMA", "VWMA", "SMMA", "LSMA", "OHLC", "HLC", "Apache-2.0", "IRT", "ECB"]
# (chart types and indicator names — Renko, Kagi, Ichimoku … — are left to each language: platforms write them in
#  their own script in some languages)
FAIL_MAX = 3      # a string that failed its checks this many times stays in English (no endless retries on the quota)
FLOOR = 0.12                                          # the share of a day's cap the first run may already use
DAILY = int(os.environ.get("PRO_L10N_DAILY", "80"))   # Gemini calls a quota day A KEY at most (the site's own steps come first)
KEEP_RE = [(k, re.compile(r"(?<![A-Za-z0-9_])" + re.escape(k) + r"(?![A-Za-z0-9_])")) for k in sorted(KEEP, key=len, reverse=True)]
# In the translation a kept name may take the language's own ending: "Entekhabs", "Telegrami", "Entekhab'ın",
# "Coin_Kurdin" (Nordic, Finnish, Estonian and Turkish genitives). Asking for a word boundary after the name turned
# down every such answer, and the market page text of Swedish, Norwegian, Danish and Finnish never got through (2026-12-04).
KEEP_TR = {k: re.compile(r"(?<![A-Za-z0-9_])" + re.escape(k)) for k in KEEP}

# the script a language is written in: a translated string must use it wherever the English has words to translate
SCRIPT = {
    "ru": r"[Ѐ-ӿ]", "uk": r"[Ѐ-ӿ]", "bg": r"[Ѐ-ӿ]", "sr": r"[Ѐ-ӿ]",
    "gr": r"[Ͱ-Ͽ]", "iw": r"[֐-׿]", "ur": r"[؀-ۿ]", "hi": r"[ऀ-ॿ]",
    "bn": r"[ঀ-৿]", "ta": r"[஀-௿]", "te": r"[ఀ-౿]", "th": r"[฀-๿]",
    "mr": r"[ऀ-ॿ]", "pa": r"[਀-੿]",
    "jp": r"[぀-ヿ一-鿿]", "kr": r"[가-힯ᄀ-ᇿ]", "cn": r"[一-鿿]",
    "tw": r"[一-鿿]",
}
# the same, by the language part of a BCP-47 code: a language added later gets its script check without a new line here
SCRIPT_BCP = {
    "ru": r"[Ѐ-ӿ]", "uk": r"[Ѐ-ӿ]", "bg": r"[Ѐ-ӿ]", "sr": r"[Ѐ-ӿ]", "mk": r"[Ѐ-ӿ]", "be": r"[Ѐ-ӿ]",
    "kk": r"[Ѐ-ӿ]", "ky": r"[Ѐ-ӿ]", "tg": r"[Ѐ-ӿ]", "mn": r"[Ѐ-ӿ]",
    "el": r"[Ͱ-Ͽ]", "he": r"[֐-׿]", "iw": r"[֐-׿]", "yi": r"[֐-׿]",
    "ur": r"[؀-ۿ]", "ps": r"[؀-ۿ]", "bal": r"[؀-ۿ]", "sd": r"[؀-ۿ]", "ug": r"[؀-ۿ]",
    "hi": r"[ऀ-ॿ]", "mr": r"[ऀ-ॿ]", "ne": r"[ऀ-ॿ]", "bn": r"[ঀ-৿]", "as": r"[ঀ-৿]", "pa": r"[਀-੿]",
    "gu": r"[઀-૿]", "or": r"[଀-୿]", "ta": r"[஀-௿]", "te": r"[ఀ-౿]", "kn": r"[ಀ-೿]", "ml": r"[ഀ-ൿ]",
    "si": r"[඀-෿]", "th": r"[฀-๿]", "lo": r"[຀-໿]", "my": r"[က-႟]", "km": r"[ក-៿]",
    "ka": r"[Ⴀ-ჿ]", "hy": r"[԰-֏]", "am": r"[ሀ-፿]", "ti": r"[ሀ-፿]",
    "ja": r"[぀-ヿ一-鿿]", "ko": r"[가-힯ᄀ-ᇿ]", "zh": r"[一-鿿]",
}
for _r in pro_langs.LANGS:
    _b = _r[3].split("-")[0].lower()
    if _r[0] not in SCRIPT and _b in SCRIPT_BCP and _r[0] in pro_langs.NEW:
        SCRIPT[_r[0]] = SCRIPT_BCP[_b]
# languages written in the Arabic script themselves: Arabic letters in their translations are right, not a slip
ARABIC_OK = {r[0] for r in pro_langs.LANGS if r[3].split("-")[0].lower() in ("ar", "fa", "ckb", "ur", "ps", "bal", "sd", "ug", "ks", "prs")}
ARABIC = re.compile(r"[؀-ۿ]")
PH = re.compile(r"\{(\w+)\}")
TAG = re.compile(r"<[^>]+>")

# --------------------------------------------------------------------------------------------- the English source
# The page text is not in English in the template's <head> (it is Persian there): these are its English versions.
SEO_EN = {
    "seo.title": "Live market: multi-chart, replay and price alerts",
    "seo.desc": ("Live crypto charts in your own currency: every Binance coin, up to 16 charts, 17 chart types, 70 "
                 "indicators, bar replay, backtests, price alerts and the economic calendar."),
    "seo.ogt": "Entekhab live market — the crypto analysis desk",
    "seo.ogd": ("Every Binance coin in your own currency; up to 16 charts, 17 chart types, 70 indicators, replay, "
                "backtests, alerts and the economic calendar — free, in 66 languages."),
    "seo.app": "Entekhab live market",
    "seo.noscript": "This workspace needs JavaScript.",
}


def h(s):
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:10]


def ui_strings():
    """S.en of assets/pro/i18n.js, as the browser sees it"""
    # the community library (ind2s.js, scripts/build_ind2.py) adds its style labels and setting names; its indicator
    # names and descriptions stay in English (author names, licences and method names), so they cost no quota
    code = ("global.window=globalThis;require(process.argv[1]);var o=Object.assign({},PRO.STR.en);"
            "try{require(process.argv[2]);var e=PRO.STR.en;for(var k in e)if(!(k in o)&&/^(ccat_|p_)/.test(k))o[k]=e[k]}catch(x){}"
            # the words of the Tools menu, one file per tool (w_*.js, Omid Dabbaghchi Mokri)
            "process.argv.slice(3).forEach(function(f){var b=PRO.STR.en;PRO.STR.en={};require(f);Object.assign(o,PRO.STR.en);PRO.STR.en=Object.assign(b,PRO.STR.en)});"
            "process.stdout.write(JSON.stringify(o))")
    words = sorted(os.path.join(PRO, f) for f in os.listdir(PRO) if re.match(r"w_[a-z0-9]+\.js$", f))
    p = subprocess.run(["node", "-e", code, os.path.join(PRO, "i18n.js"), os.path.join(PRO, "ind2s.js")] + words,
                       capture_output=True, text=True, check=True)
    return json.loads(p.stdout)


def page_blocks(doc=None):
    """the English page text of market/index.html: heading, the line under it, and each block of the about section"""
    if doc is None:
        doc = open(TEMPLATE, encoding="utf-8").read()
    out = {}
    head = re.search(r'<div class="pm-head">(.*?)</div>', doc, re.S)
    if head:
        m = re.search(r'<h1>.*?<span data-lang="en"[^>]*>(.*?)</span>', head.group(1), re.S)
        if m:
            out["seo.h1"] = m.group(1).strip()
        m = re.search(r'<p>.*?<span data-lang="en"[^>]*>(.*?)</span>', head.group(1), re.S)
        if m:
            out["seo.sub"] = m.group(1).strip()
    sec = re.search(r'<section class="pm-about" data-lang="en"[^>]*>(.*?)</section>', doc, re.S)
    if sec:
        for m in re.finditer(r"<(h2|li|p|dt|dd)>(.*?)</\1>", sec.group(1), re.S):
            t = re.sub(r"\s+", " ", m.group(2)).strip()
            if t:
                out["about." + h(t)] = t
    return out


def about_layout(doc=None):
    """the English about section as a list of (tag, key) and the raw structure, for the page builder"""
    if doc is None:
        doc = open(TEMPLATE, encoding="utf-8").read()
    sec = re.search(r'<section class="pm-about" data-lang="en"[^>]*>(.*?)</section>', doc, re.S)
    return sec.group(1) if sec else ""


def sources(doc=None):
    s = dict(ui_strings())
    s.update(SEO_EN)
    s.update(page_blocks(doc))
    return s


# --------------------------------------------------------------------------------------------- the cache
def cache_path(code):
    return os.path.join(CACHE, code + ".json")


def load(code, fails=False):
    """{key: [hash, text]} (and, with fails=True, also {key: [hash, times it failed]})"""
    try:
        with open(cache_path(code), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        d = {}
    d = d if isinstance(d, dict) else {}
    s = {k: v for k, v in (d.get("s") or {}).items() if isinstance(v, list) and len(v) == 2 and isinstance(v[1], str)}
    # a text partly in another alphabet (or Urdu/Pashto/Balochi answered in Persian) is dropped and asked again;
    # Greek letters stay, since the English may hold them (σ, Δ) and the cache does not keep the English
    s = {k: v for k, v in s.items() if not (alphabet_slip(code, "", v[1]) or "greek").startswith(("kana", "han", "hangul",
         "cyrillic", "hebrew", "devanagari", "bengali", "gurmukhi", "gujarati", "tamil", "telugu", "kannada", "malayalam",
         "sinhala", "thai", "lao", "myanmar", "khmer", "georgian", "armenian", "ethiopic", "persian"))}
    if not fails:
        return s
    f = {k: v for k, v in (d.get("f") or {}).items() if isinstance(v, list) and len(v) == 2 and isinstance(v[1], int)}
    return s, f


def save(code, s, f=None):
    os.makedirs(CACHE, exist_ok=True)
    out = {"lang": code, "s": dict(sorted(s.items()))}
    if f:
        out["f"] = dict(sorted(f.items()))
    with open(cache_path(code), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=0, sort_keys=False)
        fh.write("\n")


def missing(src, s, f=None):
    f = f or {}
    return [k for k, en in src.items() if not (k in s and s[k][0] == h(en)) and not (k in f and f[k][0] == h(en) and f[k][1] >= FAIL_MAX)]


def current(src, s):
    """the translations whose English has not changed since: what a page may use"""
    return {k: s[k][1] for k, en in src.items() if k in s and s[k][0] == h(en)}


# --------------------------------------------------------------------------------------------- checks
def words_to_translate(en):
    """the English words a translation must change: everything but placeholders, tags and protected names"""
    t = TAG.sub(" ", PH.sub(" ", en))
    for _, rx in KEEP_RE:
        t = rx.sub(" ", t)
    return re.findall(r"[A-Za-z]{2,}", t)


# Letters of another alphabet inside a translation: the model drifts mid-sentence into a language it was not asked for
# ("prof和t" in Norwegian, "የ资本" in Amharic, "DCA یا لンプ سم" in Urdu, "이미" in Telugu), or answers an Arabic-script
# language in Persian (the Urdu subtitle of /tools/ came back Persian, 2026-12-04). Found by a sweep of all 66 languages.
_ALPHABETS = [("kana", r"[\u3040-\u30ff]"), ("han", r"[\u4e00-\u9fff\u3400-\u4dbf]"), ("hangul", r"[\uac00-\ud7af\u1100-\u11ff]"),
              ("cyrillic", r"[\u0400-\u04ff]"), ("greek", r"[\u0370-\u03ff]"), ("hebrew", r"[\u0590-\u05ff]"),
              ("arabic", r"[\u0600-\u06ff\u0750-\u077f]"), ("devanagari", r"[\u0900-\u0963\u0966-\u097f]")   # । and ॥ end sentences in Bengali, Punjabi … too
              , ("bengali", r"[\u0980-\u09ff]"),
              ("gurmukhi", r"[\u0a00-\u0a7f]"), ("gujarati", r"[\u0a80-\u0aff]"), ("tamil", r"[\u0b80-\u0bff]"),
              ("telugu", r"[\u0c00-\u0c7f]"), ("kannada", r"[\u0c80-\u0cff]"), ("malayalam", r"[\u0d00-\u0d7f]"),
              ("sinhala", r"[\u0d80-\u0dff]"), ("thai", r"[\u0e00-\u0e7f]"), ("lao", r"[\u0e80-\u0eff]"),
              ("myanmar", r"[\u1000-\u109f]"), ("khmer", r"[\u1780-\u17ff]"), ("georgian", r"[\u10a0-\u10ff]"),
              ("armenian", r"[\u0530-\u058f]"), ("ethiopic", r"[\u1200-\u139f]")]
_ALPHABETS = [(n, re.compile(r)) for n, r in _ALPHABETS]
_SAMPLE = {"kana": "あ", "han": "一", "hangul": "가", "cyrillic": "а", "greek": "α", "hebrew": "א", "arabic": "ب",
           "devanagari": "क", "bengali": "ক", "gurmukhi": "ਕ", "gujarati": "ક", "tamil": "க", "telugu": "క", "kannada": "ಕ",
           "malayalam": "ക", "sinhala": "ක", "thai": "ก", "lao": "ກ", "myanmar": "က", "khmer": "ក", "georgian": "ა",
           "armenian": "ա", "ethiopic": "ሀ"}
# Urdu, Pashto and Balochi share the Arabic alphabet with Persian; these are the letters only they use, and the
# words that only Persian uses
_OWN_LETTERS = {"ur": re.compile(r"[ٹڈڑںےہھۓ]"), "ps": re.compile(r"[ټډړږښګڼۍېځڅ]"), "bal": re.compile(r"[ٹڈڑںےۓۏءِ]")}
_PERSIAN_WORDS = re.compile(r"(می\u200c|\u200cهای|(?:^|[\s«(])(?:است|را|برای|بدون|این|می‌شود|نمی)(?=[\s.،:)»]|$))")


def alphabet_slip(code, en, tr):
    """why `tr` is not written in `code`'s own alphabet, or None (used by the site's and the market's checks)"""
    if not isinstance(tr, str):
        return None
    sc = SCRIPT.get(code)
    own = {n for n, ch in _SAMPLE.items() if sc and re.search(sc, ch)}
    if code in ARABIC_OK:
        own.add("arabic")
    for n, rx in _ALPHABETS:
        if n in own or n == "arabic":       # Arabic letters in a language not written in them: check() says so already
            continue
        if rx.search(tr) and not rx.search(en):
            return n + " letters"
    if code in _OWN_LETTERS and len(re.findall(r"[\u0600-\u06ff]", tr)) >= 6 \
            and not _OWN_LETTERS[code].search(tr) and _PERSIAN_WORDS.search(tr):
        return "persian, not " + code
    return None


def check(code, en, tr):
    """None when the translation can be used, else why not"""
    if not isinstance(tr, str) or not tr.strip():
        return "empty"
    tr = tr.strip()
    if sorted(PH.findall(en)) != sorted(PH.findall(tr)):
        return "placeholders"
    if TAG.findall(en) != TAG.findall(tr):
        return "tags"
    for k, rx in KEEP_RE:
        if rx.search(en) and not KEEP_TR[k].search(tr):
            return "lost " + k
    if len(tr) > 4 * len(en) + 40:
        return "too long"
    words = words_to_translate(en)
    sc = SCRIPT.get(code)
    if sc and (len(words) >= 2 or any(len(w) >= 5 for w in words)) and not re.search(sc, TAG.sub("", tr)):
        return "wrong script"
    if code not in ARABIC_OK and ARABIC.search(tr) and not ARABIC.search(en):
        return "arabic letters"
    slip = alphabet_slip(code, en, tr)
    if slip:
        return slip
    if not sc and len(words) >= 4 and tr == en.strip():
        return "untranslated"
    return None


# --------------------------------------------------------------------------------------------- Gemini
PROMPT = """You translate the interface of a free crypto trading chart workspace (similar to TradingView) from English into {lang} ({native}){variant}.

Rules:
- Answer with ONE JSON object that has exactly the same keys as the input; each value is the translation of that key's English.
- Keep every placeholder in curly braces exactly as written, e.g. {{n}}, {{s}}, {{c}} — never translate, remove or add one.
- Keep these names and codes exactly as written: {keep}.
- Keep every HTML tag exactly as written, attributes included; translate only the text between tags.
- Use the trading vocabulary that traders and trading platforms use in {lang} (candles, timeframe, indicator, drawing
  tools, stop-loss, take-profit, leverage, backtest, replay, watchlist, order book). Short labels (buttons, menu items)
  stay short. "Toman" is Iran's currency. Write numbers with Western digits (0-9).
- No explanations, no notes, no markdown.

Input:
{payload}"""

VARIANT = {"kmr": " (Kurmanji, Northern Kurdish, in the Latin alphabet — not Sorani)", "br": " as written in Brazil", "pt": " as written in Portugal", "cn": " in Simplified Chinese characters",
           "tw": " in Traditional Chinese characters (Taiwan)", "sr": " in the Cyrillic script", "no": " (Bokmål)",
           "fil": " (Filipino / Tagalog)", "ms": " (Bahasa Melayu, Malaysia)", "cat": " (Catalan)"}


def prompt_for(code, batch):
    r = pro_langs.BY[code]
    out = PROMPT.format(lang=r["english"], native=r["native"], variant=VARIANT.get(code, ""),
                        keep=", ".join(KEEP), payload=json.dumps(batch, ensure_ascii=False, indent=0))
    import i18n_glossary                          # the language's own trading words, only those in this batch
    gl = i18n_glossary.lines(code, list(batch) + [str(v) for v in (batch.values() if isinstance(batch, dict) else [])])
    return out.replace("\nInput:\n", "\n" + gl + "\nInput:\n", 1) if gl else out


def batches(keys, src, size, chars=9000):
    """short UI strings together (up to `size` or `chars` of English), the long page blocks in groups of ~2,500
    characters (a long block in Tamil or Telugu is three times the tokens: one answer must fit in 8,192)"""
    cur, n, lim = [], 0, chars
    for k in keys:
        L, kl = len(src[k]), (2500 if k.startswith("about.") else chars)
        if cur and (len(cur) >= size or n + L > lim or kl != lim):
            yield cur
            cur, n = [], 0
        lim = kl
        cur.append(k)
        n += L
    if cur:
        yield cur


def translate_batch(code, keys, src, gen):
    """one request; returns {key: text} of the strings that passed the checks, and the reasons the others did not"""
    batch = {k: src[k] for k in keys}
    ans = gen(prompt_for(code, batch))
    good, bad = {}, {}
    if not isinstance(ans, dict):
        return good, {"*": "not a JSON object"}
    for k in keys:
        if k not in ans:                  # left out (a long answer cut short): asked again, not held against the string
            continue
        why = check(code, src[k], ans.get(k))
        if why:
            bad[k] = why
        else:
            good[k] = ans[k].strip()
    return good, bad


def gemini():
    import ai  # noqa: E402
    if not ai.available():
        return None

    def gen(p):
        # the run's model only (ai.generate_on_model, not ai.generate): a key whose daily quota runs out hands over to
        # the next key, and ai.py's fallback models are left to the site's own steps
        return ai.generate_on_model(p, True, 0.1, 8192, 3, 120)
    return gen


# --------------------------------------------------------------------------------------------- the day's budget
def quota_day(now=None):
    """the Gemini quota day: Google resets the free tier's daily limits at midnight Pacific time"""
    now = time.time() if now is None else now
    try:
        from zoneinfo import ZoneInfo
        import datetime
        return datetime.datetime.fromtimestamp(now, ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")
    except Exception:  # noqa: BLE001  (no time-zone data: UTC-8 is close enough)
        return time.strftime("%Y-%m-%d", time.gmtime(now - 8 * 3600))


# One pool of keys serves both translating jobs, so a ceiling on the pool and a split between them is the whole
# budget. The site's own languages come first: the market pages are about 98% translated and need only topping up,
# while the site is near 16% and is the side being carried to 66 languages. Before this the two had separate caps
# against one counter -- 1140 for the site, 1600 for the market -- so the site was cut off first and the market
# went on spending, which is backwards.
PER_KEY = int(os.environ.get("L10N_PER_KEY", "80"))   # Gemini calls a quota day a key, for both jobs together
SHARE = {"site": 0.80, "market": 0.20}


def _quota_doc(day):
    try:
        with open(os.path.join(CACHE, "_quota.json"), encoding="utf-8") as f:
            q = json.load(f)
        return q if q.get("day") == day else {}
    except (OSError, ValueError, TypeError, AttributeError):
        return {}


def quota_used(day=None, who=None):
    """calls made in the quota day so far: by one job, or by both when who is None"""
    q = _quota_doc(day or quota_day())
    if who is None:
        return max(0, int(q.get("n", 0) or 0))
    return max(0, int((q.get("by") or {}).get(who, 0) or 0))


def quota_ceiling(pool_n):
    return PER_KEY * max(1, int(pool_n or 1))


def quota_budget(who, pool_n, now=None):
    """calls this job may still make: its share of what the day has released, less what it has already spent

    The day is taken from the same moment as the allowance. Reading one against the other's day would, in the
    minutes around the Pacific midnight the free tier resets on, measure a fresh day's allowance against the
    previous day's spending and hand out nothing.
    """
    allow = quota_allowance(quota_ceiling(pool_n), now)
    return int(allow * SHARE[who]) - quota_used(day=quota_day(now), who=who)


def quota_allowance(cap, now=None):
    """How much of a day's cap may be spent by now.

    The whole cap used to be spendable the moment the quota day opened, so translation ran at full speed until it
    was gone -- in practice a few hours -- and then every translating step did nothing for the rest of the day. A
    string that arrived in the afternoon waited until the next morning, and the keys were already near Google's own
    daily limit when anything else wanted them.

    The cap is released evenly through the quota day instead: by a given moment, only that share of it is
    available. A floor keeps the first run of the day worth making, and the last hours still reach the full cap, so
    nothing is lost -- only spread.
    """
    now = time.time() if now is None else now
    try:
        from zoneinfo import ZoneInfo
        import datetime
        t = datetime.datetime.fromtimestamp(now, ZoneInfo("America/Los_Angeles"))
    except Exception:  # noqa: BLE001
        import datetime
        t = datetime.datetime.utcfromtimestamp(now - 8 * 3600)
    done = (t.hour * 3600 + t.minute * 60 + t.second) / 86400.0
    return int(max(cap * FLOOR, min(cap, cap * done)))


def quota_add(n, day=None, who="market"):
    if n <= 0:
        return
    day = day or quota_day()
    q = _quota_doc(day)
    by = dict(q.get("by") or {})
    by[who] = max(0, int(by.get(who, 0) or 0)) + n
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, "_quota.json"), "w", encoding="utf-8") as f:
        json.dump({"day": day, "n": max(0, int(q.get("n", 0) or 0)) + n, "by": by}, f)
        f.write("\n")


def run(langs, requests_max, seconds, size, gen, src, log=print, counter=None):
    """fill the caches of `langs` in order; returns {code: (done, total)} (and the calls made in counter["used"])"""
    t0, used, quota = time.time(), 0, False
    counter = counter if counter is not None else {}
    counter["used"] = 0
    for code in langs:
        s, f = load(code, fails=True)
        todo = missing(src, s, f)
        if not todo:
            continue
        changed = False
        # page text first: a language's page becomes indexable as soon as its page text is in
        todo.sort(key=lambda k: (not (k.startswith("seo.") or k.startswith("about.")), k))
        for keys in batches(todo, src, size):
            if used >= requests_max or time.time() - t0 > seconds or quota:
                break
            used += 1
            counter["used"] = used
            try:
                good, bad = translate_batch(code, keys, src, gen)
            except Exception as e:  # noqa: BLE001
                name = type(e).__name__
                log(f"{code}: request failed ({name}: {str(e)[:160]})")
                if name == "QuotaError":
                    quota = True
                continue
            for k, v in good.items():
                s[k] = [h(src[k]), v]
                f.pop(k, None)
                changed = True
            for k in bad:
                if k in src:
                    n = f[k][1] + 1 if k in f and f[k][0] == h(src[k]) else 1
                    f[k] = [h(src[k]), n]
                    changed = True
            log(f"{code}: {len(good)}/{len(keys)} kept" + (f"; dropped {dict(list(bad.items())[:6])}" if bad else ""))
        if changed:
            save(code, s, f)
        if used >= requests_max or time.time() - t0 > seconds or quota:
            break
    return status(src)


def plan(langs, src, size, limit):
    """the requests a run would make, in order: (language, the keys of one batch), page text of a language first"""
    items, state = [], {}
    for code in langs:
        s, f = load(code, fails=True)
        state[code] = (s, f)
        todo = missing(src, s, f)
        if not todo:
            continue
        # page text first: a language's page becomes indexable as soon as its page text is in
        todo.sort(key=lambda k: (not (k.startswith("seo.") or k.startswith("about.")), k))
        for keys in batches(todo, src, size):
            items.append((code, keys))
            if len(items) >= limit:
                return items, state
    return items, state


def run_parallel(langs, requests_max, seconds, size, src, pool, log=print, counter=None):
    """run(), but with the owner's keys working at once — one worker a key, each on its own key.

    Each key has its own per-minute and per-day quota, so the workers never queue behind one another. A worker whose
    key runs out of quota puts its batch back for another key and stops. Returns the same status() map as run().
    """
    import ai  # noqa: E402
    t0 = time.time()
    counter = counter if counter is not None else {}
    counter["used"] = 0
    ai.model()                      # resolve the model once, before the workers start (it is looked up over the network)
    items, state = plan(langs, src, size, requests_max)
    if not items:
        return status(src)
    q = queue.Queue()
    for it in items:
        q.put(it)
    lock = threading.Lock()
    changed = set()

    def worker(api_key):
        while time.time() - t0 <= seconds:
            try:
                code, keys = q.get_nowait()
            except queue.Empty:
                return
            with lock:
                counter["used"] += 1
            try:
                good, bad = translate_batch(code, keys, src, lambda p: ai.generate_with(api_key, p, True, 0.1, 8192, 3, 120))
            except ai.QuotaError as e:
                # this key is done for the run (its day is spent, or its project has no free tier): stop this worker
                # and let another key take the batch
                with lock:
                    log(f"{code}: key {ai._kid(api_key)} is out for this run ({str(e)[:120]})")
                q.put((code, keys))
                return
            except ai.RateLimited as e:
                # the key is fine, it was just asked too fast: wait a little and take the batch again
                with lock:
                    log(f"{code}: key {ai._kid(api_key)} rate limited ({str(e)[:120]}); waiting")
                q.put((code, keys))
                time.sleep(20)
                continue
            except Exception as e:  # noqa: BLE001
                with lock:
                    log(f"{code}: request failed on key {ai._kid(api_key)} ({type(e).__name__}: {str(e)[:160]})")
                continue
            with lock:
                s, f = state[code]
                for k, v in good.items():
                    s[k] = [h(src[k]), v]
                    f.pop(k, None)
                    changed.add(code)
                for k in bad:
                    if k in src:
                        n = f[k][1] + 1 if k in f and f[k][0] == h(src[k]) else 1
                        f[k] = [h(src[k]), n]
                        changed.add(code)
                log(f"{code}: {len(good)}/{len(keys)} kept" + (f"; dropped {dict(list(bad.items())[:6])}" if bad else ""))

    threads = [threading.Thread(target=worker, args=(k,), daemon=True) for k in pool]
    for th in threads:
        th.start()
    for th in threads:
        th.join(timeout=max(30.0, seconds - (time.time() - t0) + 120))
    for code in sorted(changed):
        s, f = state[code]
        save(code, s, f)
    return status(src)


def status(src):
    out = {}
    for code in pro_langs.NEW:
        s = load(code)
        cur = current(src, s)
        seo = [k for k in src if k.startswith("seo.") or k.startswith("about.")]
        out[code] = {"done": len(cur), "total": len(src), "seo": all(k in cur for k in seo)}
    return out


def main():
    import ai  # noqa: E402
    ap = argparse.ArgumentParser()
    ap.add_argument("--requests", type=int, default=0, help="requests this run (default: 10 a key)")
    ap.add_argument("--seconds", type=int, default=int(os.environ.get("PRO_L10N_SECONDS", "200")))
    ap.add_argument("--batch", type=int, default=120)
    ap.add_argument("--jobs", type=int, default=0, help="requests at once (default: one a key)")
    ap.add_argument("--lang", default="")
    ap.add_argument("--status", action="store_true")
    a = ap.parse_args()
    src = sources()
    if a.status:
        st = status(src)
        for k in PRIORITY:
            print(f"{k:4} {st[k]['done']:4}/{st[k]['total']}  page text {'yes' if st[k]['seo'] else 'no'}")
        done = sum(v["done"] for v in st.values())
        print(f"\n{done} of {len(src) * len(st)} strings in {len(st)} languages; "
              f"complete: {sum(1 for v in st.values() if v['done'] == len(src))}; "
              f"page text ready: {sum(1 for v in st.values() if v['seo'])}")
        return
    gen = gemini()
    if not gen:
        print("pro_l10n: no Gemini key — nothing translated this run (the pages use what the cache has)")
        return
    pool = ai.keys()
    print(f"pro_l10n: {ai.pool_note()}")
    # every key has its own daily quota, so the day's ceiling grows with the pool
    cap = quota_ceiling(len(pool))
    left = quota_budget("market", len(pool))
    if left <= 0:
        print(f"pro_l10n: today's {cap} Gemini calls ({DAILY} a key) are used; more tomorrow "
              f"(the pages use what the cache has)")
        return
    langs = [x for x in a.lang.split(",") if x] or PRIORITY
    requests_max = min(a.requests or int(os.environ.get("PRO_L10N_REQUESTS", "0")) or 10 * len(pool), left)
    jobs = max(1, min(a.jobs or len(pool), len(pool), requests_max))
    c = {}
    try:
        if jobs > 1:
            st = run_parallel(langs, requests_max, a.seconds, a.batch, src, pool[:jobs], counter=c)
        else:
            st = run(langs, requests_max, a.seconds, a.batch, gen, src, counter=c)
    finally:
        quota_add(c.get("used", 0))
    print(f"pro_l10n: {c.get('used', 0)} Gemini calls this run on {jobs} key(s), {quota_used()} of {cap} today")
    # which of the owner's keys actually worked this run, by the name of the secret each one came from
    print("pro_l10n: the keys this run used —\n" + ai.pool_report())
    done = sum(v["done"] for v in st.values())
    print(f"pro_l10n: {done} of {len(src) * len(st)} strings translated in {len(st)} languages; "
          f"page text ready in {sum(1 for v in st.values() if v['seo'])}")


if __name__ == "__main__":
    main()
