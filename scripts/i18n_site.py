#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The whole site in the other 43 languages — the same layer that gives it Arabic, opened to every language of /market/.

entekhab.net is written in Persian, Sorani and English, and Arabic is already a fourth: scripts/i18n_ar.py reads the
English of every built page and of the scripts it runs, translates it once, and assets/ar.js puts the Arabic in
while the page loads. This script does that for the 43 languages in scripts/pro_langs.py, so the site reads in all
47. It reuses i18n_ar's own reader, so a string is found the same way for every language and the two can never drift.

Not translated, by the owner's choice: the encyclopedia (i18n_ar.NO_DICT_TOP), and pages that are already in a
language of their own (/market/<code>/, marked data-noar).

The cache, data/i18n/<code>.json (committed, one file a language):
  {"lang": "de", "s": {"<the English>": "<the translation>"}}
A string is translated once and kept. A translation is only kept when it passes the checks below; what is not
translated yet simply shows in English, so a language is readable from its first run.

Checks on every translated string (check()):
  * the same {1}, {2}… placeholders as the English, in any order (grammar moves them);
  * written in the language's own script (Cyrillic for Russian, Devanagari for Hindi …) wherever the English has
    words to translate, and no Arabic or Persian letters in a language that does not use them;
  * every protected name still there (Binance, Coin_Kurd, TradingView, BTC …), not empty, not absurdly long, and
    not simply the English handed back.

Budget: the free Gemini keys are shared with the rest of the site, so a run makes at most --requests calls and
--seconds of work, and the batches go out on all of the owner's keys at once (scripts/ai.py's pool, one worker a
key). Languages are filled in scripts/pro_l10n.PRIORITY order, so each becomes complete as early as possible.

Output, i18n/<code>/ (built, never committed — the same shape as i18n/ar/):
  common.json            the menus, footer and tab bar: the strings nearly every page has
  page/<path>.json       what one page needs beyond those
  js/<file>.json         what one script in assets/ needs
  status.json            coverage

CLI:  python3 scripts/i18n_site.py [--requests N] [--seconds S] [--lang de,tr] [--jobs N] [--status] [--no-translate]
Test: python3 tests/test_i18n_site.py
"""
import argparse
import glob
import json
import os
import queue
import re
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n_ar  # noqa: E402   (the reader: walk, Page, js_strings, variants, numkey, worth, page_key)
import i18n_glossary  # noqa: E402   (each language's own trading words, data/i18n_glossary.json)
import pro_l10n  # noqa: E402  (PRIORITY, the quota day, the script table)
import pro_langs  # noqa: E402
import owner_name  # noqa: E402

ROOT = i18n_ar.ROOT
CACHE = os.path.join(ROOT, "data", "i18n")
OUT = os.path.join(ROOT, "i18n")
LANGS = pro_l10n.PRIORITY                       # the 43, most-read first
# The site's budget is its share of the pool's quota day (pro_l10n.SHARE["site"]), not a cap of its own; the
# owner chose the site's 50 languages over the market pages on 2026-11-22.
DAILY = int(os.environ.get("I18N_SITE_DAILY", "60"))    # kept for --requests arithmetic and older call sites

PH = re.compile(r"\{\d+\}")
# Trading words that mean something else in everyday English, so a general translator gets them wrong: Google gave
# "Spot of toekomst?" for "Spot or futures?" (Dutch: "the future"), "Krótka konfiguracja" for "Short setup" (Polish:
# "a brief setup"), "Trendbeer" for "Trending bear" (a bear, the animal). In a short label they carry the whole meaning.
TRADE = re.compile(r"\b(long|longs|short|shorts|spot|futures|perpetuals?|bull|bulls|bullish|bear|bears|bearish|support|"
                   r"resistance|gas|staking|restaking|yield|halving|entry|exit|open interest|candles?|candlesticks?|"
                   r"breakouts?|pullbacks?|pump|dump|whales?|margin|swing|scalp(ing)?|funding|liquidations?|exchanges?|"
                   r"wicks?|bridge|mempool|hash ?rate|dominance|drawdown|take profit|stop loss|leverage)\b", re.I)


def trade_word(en):
    """a short string whose meaning hangs on a trading word: Gemini's, never Google's draft"""
    return len(en.split()) <= 8 and bool(TRADE.search(en))
KEEP = ["entekhab.net", "Coin_Kurd", "Coin Kurd", "Entekhab", "Telegram", "TradingView", "Binance", "mempool.space",
        "Bitcoin Core", "OKX", "Bybit", "Deribit", "Kurdistani", "Discord", "GitHub", "BTC", "ETH", "USDT", "USDC",
        "RSI", "MACD", "EMA", "SMA", "VWAP", "ATR", "ADX", "OHLC", "CSV", "PNG", "JSON", "QR", "UTC", "API",
        # product and platform names: a language written in another alphabet keeps them in Latin letters, and
        # without them here the script check turned the answer down and the string was re-sent run after run
        "YouTube", "Instagram", "Facebook", "WhatsApp", "X (Twitter)", "Twitter", "Windows", "macOS", "iOS", "Android",
        "Linux", "Chrome", "Firefox", "Safari", "Microsoft Edge", "Pine Script", "Pine Studio", "Gemini", "Hurst"]
KEEP_RE = [(k, re.compile(r"(?<![A-Za-z0-9_.])" + re.escape(k) + r"(?![A-Za-z0-9_])")) for k in sorted(KEEP, key=len, reverse=True)]
# In the translation a kept name may take the language's own ending: "Entekhabs", "Telegrami", "Entekhab'ın",
# "Coin_Kurdin" (Nordic, Finnish, Estonian and Turkish genitives). Asking for a word boundary after the name turned
# down every such answer, and the market page text of Swedish, Norwegian, Danish and Finnish never got through (2026-12-04).
KEEP_TR = {k: re.compile(r"(?<![A-Za-z0-9_.])" + re.escape(k)) for k in KEEP}
# Room for the answer. 8,192 tokens cut off the longer batches in languages whose script costs more tokens a letter
# (Hindi, Thai, Bengali …): the JSON came back unfinished and the whole batch was thrown away and paid for again.
MAX_TOKENS = int(os.environ.get("I18N_SITE_MAX_TOKENS", "16384"))
SAVE_EVERY = int(os.environ.get("I18N_SITE_SAVE_EVERY", "60"))   # seconds between writes of the caches during a run
FAIL_MAX = 3      # after this many unusable answers a string is left in English rather than re-sent every run
SCRIPT = pro_l10n.SCRIPT                        # the alphabet a language must be written in
ARABIC = re.compile(r"[؀-ۿ]")
PERSIAN = re.compile(r"[پچژگ]")
TAG = re.compile(r"<[^>]+>")


# --------------------------------------------------------------------------------- the strings the site needs
def panel_words():
    """the language panel's own English labels, read from T.en in assets/i18n.js (that script is not in the corpus
    itself: the rest of it is code and language names)"""
    try:
        js = open(os.path.join(ROOT, "assets", "i18n.js"), encoding="utf-8").read()
    except OSError:
        return set()
    m = re.search(r"^\s*en:\s*\{(.*?)\}\s*$", js, re.M)
    return set(re.findall(r"\w:\s*'([^']+)'", m.group(1))) if m else set()


# A script in a folder is named by its path with dots: /assets/obs/i18n.js -> "assets.obs.i18n" (js/assets.obs.i18n.json).
# assets/i18n.js computes the same name. /market/ has its own translations (scripts/pro_l10n.py) and vendor code has
# no text of ours, so neither is read.
MOD_SKIP = ("assets/pro/", "assets/vendor/")
MOD_RE = re.compile(r"^/((?:[A-Za-z0-9_-]+/)+)([A-Za-z0-9_.-]+)\.js$")


def module_name(src):
    """the dictionary name of a page's script in a folder, or None (a top-level /assets/<file>.js keeps its own)"""
    m = MOD_RE.match((src or "").split("?")[0])
    if not m:
        return None
    rel = m.group(1) + m.group(2)
    if m.group(1) == "assets/":                  # /assets/<file>.js: read with the other top-level scripts
        return None
    if rel.startswith(MOD_SKIP) or m.group(2).endswith(".min") or not os.path.isfile(os.path.join(ROOT, rel + ".js")):
        return None
    return rel.replace("/", ".")


CORE = None        # set by corpus(): the strings the 70% gate is measured on
MODS = set()       # set by corpus(): the folder scripts that have a dictionary (langs.json "js", read by assets/i18n.js)


def scanner_tips():
    """the parts of the 💡 "why this coin?" line (scripts/scanwhy.py): the page joins a pattern's sentence, the 4h / daily
    trend note and the Truth Lab verdict with ': ' and '; ' at run time, so no page holds them and a world language read
    them in English; the browser looks each part up alone (assets/i18n.js pieces), so each part goes in on its own"""
    try:
        import scanwhy
    except Exception:  # noqa: BLE001
        return set()
    # the verdict the opportunity table joins after a coin's findings (build_pages.py "agree" / "mixed"): the page reader
    # only meets it glued to the findings ("EMA20/50 death cross + … — ⚠️ conflicting findings; take care")
    out = {"conflicting findings; take care", "all point the same way"}
    sample = {"rsi": "71.3", "x": "3.2", "level": "1,234.5"}
    texts = [t[2] for t in scanwhy.PAT.values()] + [t[2] for t in scanwhy.MTF.values()] + [t[2] for t in scanwhy.VERD.values()]
    for t in texts:
        try:
            t = t.format(**sample)
        except (KeyError, IndexError, ValueError):
            continue
        for part in [t] + re.split(r":\s+|;\s+", t):
            part = i18n_ar.EDGE.sub("", part.strip())
            if part and re.search(r"[A-Za-z]{2,}", part):
                out.add(i18n_ar.numkey(part))
    return out


HUBS = {"indicators": "data/indicators.json"}


def corpus():
    """(pages, scripts, common, need) — read with i18n_ar's own reader, so both layers see the same strings"""
    pages, scripts, mods = {}, {}, {}
    app_page, plain_page = set(), set()
    for path in i18n_ar.walk():
        if os.path.relpath(path, ROOT).split(os.sep)[0] in i18n_ar.NO_DICT_TOP:
            continue
        try:
            with open(path, encoding="utf-8") as fh:
                _h = fh.read(800)
                if i18n_ar.NOAR.search(_h) or i18n_ar.LPCOPY.search(_h):      # already in a language of its own
                    continue
            doc = open(path, encoding="utf-8").read()
        except OSError:
            continue
        p = i18n_ar.Page(world=True)
        try:
            p.feed(doc)
        except Exception as e:  # noqa: BLE001
            print("skip", path, e, file=sys.stderr)
            continue
        keys = set(p.out) | i18n_ar.late_strings(doc)
        for code in p.inline:
            keys |= i18n_ar.js_strings(code)
        if p.title and p.base and i18n_ar.worth(p.title):
            keys.add(i18n_ar.numkey(p.title))
        pages[path] = set().union(*(i18n_ar.variants(k) for k in keys)) if keys else keys
        if p.own_out:
            app_page |= set().union(*(i18n_ar.variants(k) for k in p.own_out))
            plain_page |= set().union(*(i18n_ar.variants(k) for k in keys - p.own_out)) if keys - p.own_out else set()
        else:
            plain_page |= pages[path]
        for src in p.scripts:
            m = module_name(src)
            if m:
                mods[m] = os.path.join(ROOT, src.split("?")[0].lstrip("/"))
    adir = os.path.join(ROOT, "assets")
    for f in sorted(os.listdir(adir)) if os.path.isdir(adir) else []:
        if f.endswith(".js") and f not in ("ar.js", "i18n.js") and not f.endswith(".min.js"):
            try:
                ks = i18n_ar.js_strings(open(os.path.join(adir, f), encoding="utf-8").read())
                scripts[f] = set().union(*(i18n_ar.variants(k) for k in ks)) if ks else ks
            except Exception as e:  # noqa: BLE001
                print("skip js", f, e, file=sys.stderr)
    mods_js = set()
    # the apps' own scripts in folders (/assets/obs/i18n.js, /assets/mm/i18n.js, /battle/i18n.js, /me/trade.js …): the
    # text they write into the page. Until 2026-12-04 only /assets/<file>.js was read, so the Observatory, the
    # money-flow pages, the world, the account page and the rest stayed in English in every one of these languages.
    for m in sorted(mods):
        try:
            ks = i18n_ar.js_strings(open(mods[m], encoding="utf-8").read())
        except Exception as e:  # noqa: BLE001
            print("skip js", m, e, file=sys.stderr)
            continue
        if ks:
            scripts[m + ".js"] = set().union(*(i18n_ar.variants(k) for k in ks))
            mods_js.add(m + ".js")
    # a hub that draws its children's cards at run time (/indicators/: every indicator's own description, from
    # data/indicators.json) needs their strings in its own dictionary, or a world language reads the cards in English
    for hub, src in HUBS.items():
        hp = os.path.join(ROOT, hub, "index.html")
        try:
            raw = json.dumps(json.load(open(os.path.join(ROOT, src), encoding="utf-8")), ensure_ascii=False)
        except (OSError, ValueError):
            continue
        if hp in pages:
            pre = os.path.join(ROOT, hub) + os.sep
            for path, ks in list(pages.items()):
                if path != hp and path.startswith(pre):
                    # only what the hub's data holds (the cards), not each child page's whole article
                    pages[hp] = pages[hp] | {k for k in ks if len(k) > 20 and all(x in raw for x in PH.split(k) if x.strip())}
            # the data's own labels with an English text beside the Persian one (the filter buttons' group names)
            def labels(o):
                if isinstance(o, dict):
                    if isinstance(o.get("en"), str) and isinstance(o.get("fa"), str) and 1 < len(o["en"]) <= 120:
                        yield o["en"].strip()
                    for v in o.values():
                        yield from labels(v)
                elif isinstance(o, list):
                    for v in o:
                        yield from labels(v)
            pages[hp] = pages[hp] | set(labels(json.loads(raw)))
    # the homepage reads its picks at run time (data/home_picks.json, scripts/home_picks.py): their English goes into its
    # dictionary too, so the names of the steps and the questions are read in the visitor's own language (owner 2026-12-24)
    home = os.path.join(ROOT, "index.html")
    try:
        picks = json.load(open(os.path.join(ROOT, "data", "home_picks.json"), encoding="utf-8"))
    except (OSError, ValueError):
        picks = None
    if home in pages and isinstance(picks, dict):
        def english(o):
            if isinstance(o, dict):
                if isinstance(o.get("en"), str):
                    yield o["en"]
                elif isinstance(o.get("en"), list):
                    for x in o["en"]:
                        yield from (x.get("k"), x.get("t"), x.get("x"))
                else:
                    for v in o.values():
                        yield from english(v)
            elif isinstance(o, list):
                for v in o:
                    yield from english(v)
        for t in english(picks):
            if t and i18n_ar.worth(t) and not t.startswith("/"):
                pages[home] = pages[home] | set(i18n_ar.variants(i18n_ar.numkey(t)))
    from collections import Counter
    cnt = Counter(k for ks in pages.values() for k in ks)
    common = {k for k, c in cnt.items() if c >= max(3, len(pages) * 0.6)}
    common |= panel_words()          # the language panel opens on every page, so its labels go with the menus
    common |= scanner_tips()         # the 💡 line under each scanner finding is joined at run time (scanwhy.py)
    need = set().union(*pages.values()) if pages else set()
    for v in scripts.values():
        need |= v
    need |= scanner_tips()
    # what the globe's gate is measured on (write_langs): the site as it was read before its apps joined, so a language
    # already offered is never taken off the globe while the apps' new strings are still being translated
    global CORE, MODS
    MODS = {f[:-3] for f in mods_js}
    CORE = set(plain_page)
    for f, v in scripts.items():
        if f not in mods_js:
            CORE |= v
    CORE &= need
    return pages, scripts, common, need


# --------------------------------------------------------------------------------- the cache
def cache_path(code):
    return os.path.join(CACHE, code + ".json")


def load(code):
    try:
        with open(cache_path(code), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    s = (d.get("s") if isinstance(d, dict) else None) or {}
    s = {k: tidy(k, v) for k, v in s.items() if isinstance(v, str) and v}
    # a translation written partly in another alphabet, or an Urdu/Pashto/Balochi one that came back in Persian, is
    # not shown: the reader gets the English until the next run translates it again (2026-12-04 sweep, 178 strings)
    s = {k: v for k, v in s.items() if not pro_l10n.alphabet_slip(code, k, v)}
    s.update(fixes().get(code) or {})
    return s


_DOLLAR = re.compile(r"\$\{(\d+)\}")


def tidy(en, tr):
    """two slips machine translation makes and no reader wants (audit, 2026-11-27)

    Google Translate leaves zero-width spaces after a placeholder or before a word ("{1} \u200b\u200bkB"), and a year
    or count written {3} in the English sometimes comes back as ${3}, so the page showed "$2025"."""
    tr = tr.replace("\u200b", "").replace("\ufeff", "")
    if "$" in tr:
        tr = _DOLLAR.sub(lambda m: m.group(0) if ("${" + m.group(1) + "}") in en else "{" + m.group(1) + "}", tr)
    return tr


_fixes = None


def fixes():
    """data/i18n_fixes.json -- translations corrected by hand, {code: {english: translation}}

    The caches are rewritten by every translating run and merged with -X theirs, so a correction made in a cache
    by hand lasts only until the next run; one kept here is laid over the cache each time it is read.
    """
    global _fixes
    path = os.path.join(os.path.dirname(CACHE), "i18n_fixes.json")      # beside data/i18n/, wherever a test puts it
    if _fixes is None or _fixes[0] != path:
        try:
            with open(path, encoding="utf-8") as f:
                raw = json.load(f)
        except (OSError, ValueError):
            raw = {}
        _fixes = (path, {c: {k: v for k, v in (m or {}).items() if isinstance(v, str) and v}
                         for c, m in raw.items() if isinstance(m, dict) and not c.startswith("_")})
    return _fixes[1]


def load_fails(code):
    """how often each string has come back unusable in this language

    Without this the run re-sent the same strings every time. The queue puts the shortest first, and the shortest
    are names — YouTube, Instagram, macOS, en-US — which a language written in another alphabet must keep in Latin
    letters, so the script check turned them down, they stayed outstanding, and they were at the head of the next
    run's batch again. Half of Hindi's batch went on them every run, and the language crawled.
    """
    try:
        with open(cache_path(code), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    v = (d.get("f") if isinstance(d, dict) else None) or {}
    return {k: n for k, n in v.items() if isinstance(n, int) and n > 0}


def load_g(code):
    """the strings of `code` that only Google Translate has done (scripts/i18n_gt.py): shown to readers, and
    re-done by Gemini once nothing untranslated is left ahead of them"""
    try:
        with open(cache_path(code), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return set()
    v = (d.get("g") if isinstance(d, dict) else None) or []
    out = {k for k in v if isinstance(k, str)}
    # A cache written before this glossary: every string that carries one of its trading terms is re-done once by
    # Gemini with the glossary in the prompt (the old text stays on the page until then). save() stamps the cache,
    # so the strings already re-done are not asked again; the ones still waiting stay in "g".
    ver = i18n_glossary.version()
    if ver and isinstance(d, dict) and d.get("gv") != ver and isinstance(i18n_glossary.data().get(code), dict):
        out |= {k for k in ((d.get("s") or {}) if isinstance(d.get("s"), dict) else {}) if i18n_glossary.found(k)}
    return out


def save(code, s, fails=None, g=None):
    os.makedirs(CACHE, exist_ok=True)
    owner_name.fix_all(s, code)                                  # Omid's name as he spells it, never «موکری» (owner, 2026-12-23)
    f_ = dict(sorted((fails if fails is not None else load_fails(code)).items()))
    f_ = {k: n for k, n in f_.items() if k not in s}      # one that came good later starts clean again
    g_ = sorted(k for k in (g if g is not None else load_g(code)) if k in s)
    with open(cache_path(code), "w", encoding="utf-8") as f:
        d = {"lang": code, "s": dict(sorted(s.items()))}
        if f_:
            d["f"] = f_
        if g_:
            d["g"] = g_
        if i18n_glossary.version():
            d["gv"] = i18n_glossary.version()      # this cache's glossary strings are queued (or done) for this glossary
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


# --------------------------------------------------------------------------------- checks
def words_to_translate(en):
    t = TAG.sub(" ", PH.sub(" ", en))
    for _, rx in KEEP_RE:
        t = rx.sub(" ", t)
    return re.findall(r"[A-Za-z]{2,}", t)


def check(code, en, tr):
    """None when the translation can be used, else why not"""
    if not isinstance(tr, str) or not tr.strip():
        return "empty"
    tr = tr.strip()
    if sorted(PH.findall(en)) != sorted(PH.findall(tr)):
        return "placeholders"
    for k, rx in KEEP_RE:
        if rx.search(en) and not KEEP_TR[k].search(tr):
            return "lost " + k
    if len(tr) > 4 * len(en) + 60:
        return "too long"
    words = words_to_translate(en)
    sc = SCRIPT.get(code)
    if sc and (len(words) >= 2 or any(len(w) >= 5 for w in words)) and not re.search(sc, tr):
        return "wrong script"
    if code not in pro_l10n.ARABIC_OK and ARABIC.search(tr) and not ARABIC.search(en):
        return "arabic letters"
    if code not in pro_l10n.ARABIC_OK and PERSIAN.search(tr) and not PERSIAN.search(en):   # پ چ ژ گ are Urdu's own letters too
        return "persian letters"
    slip = pro_l10n.alphabet_slip(code, en, tr)
    if slip:
        return slip
    if not sc and len(words) >= 4 and tr.lower() == en.strip().lower():
        return "untranslated"
    return None


# --------------------------------------------------------------------------------- Gemini
PROMPT = """You translate the interface and articles of entekhab.net, a crypto-market education site (live prices, charts,
Bitcoin history, trading lessons, on-chain data), from English into {lang} ({native}){variant}.

Rules:
- Return ONLY a JSON array of strings, the same length and order as the input array.
- Keep every placeholder like {{1}}, {{2}} exactly as written (you may move it to where the grammar needs it).
- Keep untranslated: tickers and symbols (BTC, ETH, USDT, sat/vB, vB, kB, MB, %, $), numbers, URLs, code, and these
  names: {keep}.
- Use the words traders and trading platforms use in {lang} (candles, timeframe, indicator, support, resistance,
  leverage, wallet, mining, block, transaction, fee, order book).
- These are trading terms, never their everyday meaning: long/short = a buy/sell position (not "long"/"brief"); spot
  = spot market and futures = futures contracts (not "the future"); bull/bear = rising/falling market (not animals);
  support/resistance = price levels (not help); candle = price candle; gas = network fee; halving = Bitcoin's block
  reward halving; entry/exit = opening/closing a trade; open interest = open futures positions (not interest rates);
  funding = futures funding rate; exchange = crypto exchange (not currency exchange); staking, yield, liquidation,
  breakout, pullback, whale, wick, dominance, mempool, hashrate as traders say them in {lang}. If {lang} traders
  normally keep an English term (e.g. "long", "short", "spot"), keep it.
- A string that starts with "English:" shows a term's English name: translate only the word "English" and keep the
  English term after the colon exactly as written.
- Short interface labels stay short: a button stays one or two words. Keep the tone neutral and clear.
- Write numbers with Western digits (0-9). No explanations, no quotes around the whole answer, no notes.

Input:
"""


def prompt_for(code, batch):
    r = pro_langs.BY[code]
    head = PROMPT.format(lang=r["english"], native=r["native"], variant=pro_l10n.VARIANT.get(code, ""),
                         keep=", ".join(KEEP))
    gl = i18n_glossary.lines(code, batch)          # the language's own trading words, only those in this batch
    if gl:
        head = head.replace("\nInput:\n", "\n" + gl + "\nInput:\n", 1)
    return head + json.dumps(batch, ensure_ascii=False)


def translate_batch(code, batch, gen):
    """one request; returns {english: translation} of what passed the checks, and the reasons the rest did not"""
    out = gen(prompt_for(code, batch))
    if isinstance(out, str):
        m = re.search(r"\[.*\]", out, re.S)
        out = json.loads(m.group(0)) if m else None
    if not isinstance(out, list) or len(out) != len(batch):
        return {}, {"*": "answer was not a list of the right length"}
    good, bad = {}, {}
    for en, tr in zip(batch, out):
        tr = i18n_ar.norm(str(tr)) if tr is not None else ""
        why = check(code, en, tr)
        if why:
            bad[en] = why
        else:
            good[en] = tr
    return good, bad


def batches(keys, size=None, chars=None):
    """the strings of one request. The pool is held back by how many requests Google takes a minute, not by their
    size, so a bigger batch is more of the site translated a minute; 16k answer tokens leave room for it."""
    size = size or int(os.environ.get("I18N_SITE_BATCH", "60"))
    chars = chars or int(os.environ.get("I18N_SITE_BATCH_CHARS", "6000"))
    cur, n = [], 0
    for k in keys:
        if cur and (len(cur) >= size or n + len(k) > chars):
            yield cur
            cur, n = [], 0
        cur.append(k)
        n += len(k)
    if cur:
        yield cur


# --------------------------------------------------------------------------------- filling the caches
def plan(langs, need, common, limit):
    """the requests a run would make: (language, one batch), the strings nearly every page has first

    The run is shared out a batch at a time, in turn, rather than filling the cap from the top of the list. Taking
    the languages in order starved every language past the first few: the ones at the top always have some strings
    outstanding, so the cap ran out before the planner ever reached the next language to be brought up.
    """
    queues, state, pct = [], {}, {}
    for code in langs:
        s = load(code)
        state[code] = s
        bad = {k for k, n in load_fails(code).items() if n >= FAIL_MAX}
        gt = load_g(code)
        todo = [k for k in need if (k not in s or k in gt) and k not in bad]
        pct[code] = sum(1 for k in need if k in s) / len(need) * 100 if need else 0
        if not todo:
            continue
        # Google's drafts are re-done last -- except, in a language the globe already offers, the drafts of the
        # homepage and of the strings nearly every page has: those are what its readers see first, so they go with
        # the untranslated strings of the same kind
        shown = pct[code] >= READY
        todo.sort(key=lambda k: (k in gt and not (shown and (k in common or trade_word(k))), k not in common, len(k), k))
        queues.append((code, list(batches(todo))))
    # A language already offered in the globe comes first and takes one batch a round: a language a reader can pick
    # today must not fall behind the pages written today. After them the whole of what is left goes to the one
    # language closest to the gate, until it passes it — shared evenly, no language ever arrived. The rest keep the
    # round-robin they had, on whatever is left over.
    live = [q for q in queues if pct.get(q[0], 0) >= READY]
    rest = sorted((q for q in queues if pct.get(q[0], 0) < READY), key=lambda q: -pct.get(q[0], 0))
    soonest, others = rest[:1], rest[1:]
    items, used = [], {}

    def take(group, cap):
        """one batch a language a round, until the group is spent or the cap is reached"""
        for i in range(max((len(b) for _, b in group), default=0)):
            for code, bs in group:
                if i < len(bs) and i >= used.get(code, 0):
                    items.append((code, bs[i]))
                    used[code] = i + 1
                    if len(items) >= min(cap, limit):
                        return len(items) >= limit
        return len(items) >= limit

    if take(live, limit):                       # a language readers can pick today never falls behind
        return items, state
    if take(soonest, max(1, int(limit * SOONEST))):   # then the one nearest the gate, to bring it over
        return items, state
    if take(others, limit):                     # and the rest share what is left, as they always did
        return items, state
    take(soonest, limit)                        # nothing left to share: the nearest one may use the remainder
    return items, state


def models():
    """the models the site's translation spreads over: I18N_SITE_MODELS when it is set (the first is the one held to
    the site's share of the day), otherwise this run's own model

    The run's own model is whatever data/ai_model.json picked last; at 09:00 on 2026-11-26 that was a flash model
    whose free day ended after one call a key, which left the chain with no key and stopped it. The site names the
    flash-lite models, whose free day is long enough for a batch of 120 strings at a time.
    """
    import ai  # noqa: E402
    out = []
    for m in (os.environ.get("I18N_SITE_MODELS") or "").split(","):
        m = m.strip()
        if m and m not in out:
            out.append(m)
    return out or [ai.model()]


def fill(langs, need, common, requests_max, seconds, pool, log=print, counter=None):
    """fill the caches of `langs`, the owner's keys working at once — one worker a key"""
    import ai  # noqa: E402
    t0 = time.time()
    counter = counter if counter is not None else {}
    counter["used"] = 0
    ai.model()                       # settle the model before the workers start
    ms = models()
    # requests_max is the day's share on this run's own model; the other models have days of their own, so the
    # queue holds work for each of them and only the first one's calls are held to the share
    items, state = plan(langs, need, common, requests_max * len(ms))
    if not items:
        return state
    q = queue.Queue()
    for it in items:
        q.put(it)
    lock = threading.Lock()
    changed = set()
    fails = {code: load_fails(code) for code in {c for c, _ in items}}
    gts = {code: load_g(code) for code in {c for c, _ in items}}

    def worker(api_key, mname):
        while time.time() - t0 <= seconds:
            with lock:
                if mname == ms[0] and counter["used"] >= requests_max:
                    return                       # this model's share for the run is spent; the others go on
            try:
                code, batch = q.get_nowait()
            except queue.Empty:
                return
            mine = "used" if mname == ms[0] else "other"
            with lock:
                counter[mine] = counter.get(mine, 0) + 1
            try:
                good, bad = translate_batch(code, batch, lambda p: ai.generate_with(api_key, p, True, 0.1, MAX_TOKENS, 2, 150, mname))
            except ai.QuotaError as e:
                with lock:
                    log(f"{code}: key {ai._kid(api_key)} is out on {mname} for this run ({str(e)[:110]})")
                q.put((code, batch))
                return
            except ai.RateLimited:
                # a 429 is turned away before any work is done; counting it spent the day's share on refusals --
                # 1,167 of them against 134 answers in one run on 2026-11-26 -- and ended the chain early
                with lock:
                    counter[mine] -= 1
                    counter["limited"] = counter.get("limited", 0) + 1
                q.put((code, batch))
                time.sleep(20)
                continue
            except Exception as e:  # noqa: BLE001
                with lock:
                    log(f"{code}: request failed on key {ai._kid(api_key)} ({type(e).__name__}: {str(e)[:140]})")
                continue
            with lock:
                state[code].update(good)
                gts[code] -= set(good)            # Gemini's answer replaces Google's draft
                for k in bad:
                    fails[code][k] = fails[code].get(k, 0) + 1
                if good or bad:
                    changed.add(code)
                log(f"{code}: {len(good)}/{len(batch)} kept" + (f"; dropped {dict(list(bad.items())[:4])}" if bad else ""))

    def flush():
        """write what has been translated so far: a run cut off by its step's timeout keeps everything it paid for"""
        with lock:
            todo = sorted(changed)
            snap = {c: (dict(state[c]), dict(fails.get(c) or {}), set(gts.get(c) or ())) for c in todo}
            changed.clear()
        for c in todo:
            save(c, *snap[c])

    per = max(1, int(os.environ.get("I18N_SITE_WORKERS_PER_KEY", "1") or 1))
    # one worker for each key on each model: Google counts the per-minute limit for every model apart, so a second
    # model doubles what the same keys can answer in a minute (on 2026-11-26 four of every five requests on one
    # model were turned away with a 429)
    threads = [threading.Thread(target=worker, args=(k, m), daemon=True)
               for m in ms for k in list(pool) * per]
    for th in threads:
        th.start()
    deadline = t0 + max(30.0, seconds + 120)
    last = time.time()
    while any(th.is_alive() for th in threads) and time.time() < deadline:
        time.sleep(1.0)
        if time.time() - last >= SAVE_EVERY:
            flush()
            last = time.time()
    flush()
    return state


# --------------------------------------------------------------------------------- the dictionaries
def write_dicts(code, pages, scripts, common, need):
    """i18n/<code>/ — the same shape as i18n/ar/, holding only what is translated"""
    s = load(code)
    out = os.path.join(OUT, code)
    import shutil
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "page"), exist_ok=True)
    os.makedirs(os.path.join(out, "js"), exist_ok=True)

    def dump(rel, keys):
        d = {k: s[k] for k in sorted(keys) if k in s}
        with open(os.path.join(out, rel), "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        return len(d)

    # a hand fix may name a string the corpus cannot see (a word a script joins at run time: "DELAYED", "{1} h ago")
    dump("common.json", set(common) | set(fixes().get(code, {})))
    have = tot = 0
    for path, keys in pages.items():
        own = keys - common
        if own:
            dump(os.path.join("page", i18n_ar.page_key(path) + ".json"), own)
        tot += len(keys)
        have += sum(1 for k in keys if k in s)
    for f, keys in scripts.items():
        if keys:
            dump(os.path.join("js", f[:-3] + ".json"), keys)
            tot += len(keys)
            have += sum(1 for k in keys if k in s)
    cov = round(have / tot * 100, 1) if tot else 0
    r = pro_langs.BY[code]
    with open(os.path.join(out, "status.json"), "w", encoding="utf-8") as f:
        json.dump({"lang": code, "dir": r["dir"], "coverage": cov, "strings": len(need),
                   "translated": sum(1 for k in need if k in s),
                   "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}, f)
    return cov


# BUILD_JOBS (update.yml sets it): that many languages at once. Each language writes only its own folder, so the files
# are the same as one after the other, sooner. Without it everything runs in one process, as before.
JOBS = int(os.environ.get("BUILD_JOBS") or 1)
_SHARED = None


def _one(code):
    """one language, in a process of its own: (code, coverage or None, strings done, strings of the gate done)"""
    pages, scripts, common, need, gate = _SHARED
    cov = write_dicts(code, pages, scripts, common, need) if os.path.exists(cache_path(code)) else None
    s = load(code)
    return code, cov, sum(1 for k in need if k in s), sum(1 for k in gate if k in s)


def write_all(pages, scripts, common, need):
    """write_dicts for every language, JOBS at a time; also what write_langs and status would count afterwards"""
    global _SHARED
    import multiprocessing
    _SHARED = (pages, scripts, common, need, CORE if CORE else need)
    with multiprocessing.get_context("fork").Pool(JOBS) as pool:
        return pool.map(_one, LANGS, chunksize=1)


READY = int(os.environ.get("I18N_SITE_READY", "70"))   # a language is offered once this much of it is translated
# How much of one run may go to the language nearest that gate. Shared evenly between the thirty-odd unfinished
# languages, none of them ever arrived: each gained a few strings a day while the site itself grew. The eighth
# language reaches readers only if one of them is carried over the line at a time.
SOONEST = float(os.environ.get("I18N_SITE_SOONEST", "0.7"))
VER = "30"      # bump when assets/i18n.js changes, so readers get the new one

# the globe and the chosen language live in assets/i18n.js; this snippet only keeps a reader who has chosen a
# language from seeing the English for a moment while it loads (the same trick the Arabic layer uses)
HEAD = ('<script id="ek-tr-h">try{' + i18n_ar.LANG_FIX + 'if(localStorage.getItem("ek_l")&&localStorage.getItem("ek_ar")!=="1"'
        '&&!/^\\/encyclopedia\\//.test(location.pathname)){var h=document.documentElement;h.classList.add("ek-tr-wait");'
        'setTimeout(function(){h.classList.remove("ek-tr-wait")},2600)}}catch(e){}</script>'
        '<style id="ek-tr-s">html.ek-tr-wait body{opacity:0!important}</style>')
# A page that carries the reader's language in itself is turned to it before its first line is painted: assets/early.js, written into
# the page (it has to run before the first paint). The pages in question are known by the scripts that turn them.
# (Omid Dabbaghchi Mokri, 2026-12-26)
SPEAKS = re.compile(r"window\.EKSET=ap;|/assets/ui\.js\"|/assets/(?:mm|obs)/core\.js|/assets/chat/chat\.js|\bfunction applyLang\(|\bapplyLang\(\)")
with open(os.path.join(ROOT, "assets", "early.js"), encoding="utf-8") as _f:
    _EARLY = " ".join(x.strip() for x in re.sub(r"/\*.*?\*/", "", _f.read(), flags=re.S).splitlines() if x.strip())
EARLY = (f'<script id="ek-lg-h">{_EARLY}</script>'
         '<style id="ek-lg-s">html.ek-lg [data-t],html.ek-lg [data-i]{visibility:hidden}</style>')
EARLY_RE = re.compile(r'<script id="ek-lg-h">.*?</script><style id="ek-lg-s">.*?</style>', re.S)
SCRIPT_TAG = f'<script src="/assets/i18n.js?v={VER}" defer></script>'
HEAD_RE = re.compile(r'<script id="ek-tr-h">.*?</script><style id="ek-tr-s">.*?</style>', re.S)
SCRIPT_TAG_RE = re.compile(r'<script src="/assets/i18n\.js\?v=\w+" defer></script>')


def inject(path):
    """put assets/i18n.js (and its no-flash snippet) on a page; take it off one already in a language of its own"""
    s = open(path, encoding="utf-8").read()
    own = i18n_ar.NOAR.search(s[:800]) or os.path.relpath(path, ROOT).split(os.sep)[0] in i18n_ar.NO_DICT_TOP
    if own:
        s2 = SCRIPT_TAG_RE.sub("", HEAD_RE.sub("", s))
        if s2 != s:
            open(path, "w", encoding="utf-8").write(s2)
        return False
    s = HEAD_RE.sub(lambda m: HEAD, s, count=1) if 'id="ek-tr-h"' in s else re.sub(r"(<head[^>]*>)", lambda m: m.group(1) + HEAD, s, count=1)
    s = EARLY_RE.sub("", s)
    if re.search(r'<html[^>]*\slang="fa"', s[:800]) and not i18n_ar.LPCOPY.search(s[:800]) and SPEAKS.search(s):
        s = s.replace('<style id="ek-tr-s">html.ek-tr-wait body{opacity:0!important}</style>',
                      '<style id="ek-tr-s">html.ek-tr-wait body{opacity:0!important}</style>' + EARLY, 1)
    s = SCRIPT_TAG_RE.sub("", s)
    s = s.replace("</body>", SCRIPT_TAG + "</body>", 1) if "</body>" in s else s + SCRIPT_TAG
    open(path, "w", encoding="utf-8").write(s)
    return True


def write_langs(need, counted=None):
    """i18n/langs.json — what the globe in the site menu offers: the languages that read well enough to pick.

    The site's own four (Kurdish, Persian, Arabic, English) stay in the menu itself and are not listed here. A
    language appears once READY% of the site's strings are translated, so a reader never picks one that is mostly
    English; the order is the owner's: by English name, as /market/ lists them.
    """
    out = []
    gate = CORE if CORE else need
    for code in [r[0] for r in pro_langs.LANGS if r[0] in set(LANGS)]:
        if counted is not None:
            done = counted[code]
        else:
            s = load(code)
            done = sum(1 for k in gate if k in s)
        pct = round(done / len(gate) * 100) if gate else 0
        if pct >= READY:
            r = pro_langs.BY[code]
            out.append({"code": code, "native": r["native"], "english": r["english"], "dir": r["dir"],
                        "pct": pct, "flag": pro_langs.flag(code)})
    os.makedirs(OUT, exist_ok=True)
    # every language's flag, the site's own four included, so the panel can show one beside each of them too
    flags = {r[0]: pro_langs.flag(r[0]) for r in pro_langs.LANGS if pro_langs.flag(r[0])}
    with open(os.path.join(OUT, "langs.json"), "w", encoding="utf-8") as f:
        # total: every language the site is being carried to, Kurdish counted once (50); kurd: the line, in each
        # language, that says why (Sorani and Kurmanji are two dialects of one language)
        json.dump({"ready": out, "flags": flags, "total": pro_langs.LANG_COUNT,
                   "kurd": {r[0]: pro_langs.kurd_note(r[0]) for r in pro_langs.LANGS},
                   # each language's own typeface (pro_langs.FONT): [CSS font-family, its self-hosted @font-face file
                   # or "" for a system face, the face the panel sets its name in]
                   "fonts": {r[0]: [pro_langs.font_stack(r[0]),
                                    pro_langs.font_css(r[0]),
                                    pro_langs.FONT[r[0]]["family"] or pro_langs.LABEL_FACE[r[0]]] for r in pro_langs.LANGS},
                   "labels": pro_langs.FONT_DIR + "labels.css",
                   # the apps' scripts in folders that have a dictionary of their own: js/<name>.json
                   "js": sorted(MODS),
                   # the scripts of /assets/ itself that have a dictionary: assets/i18n.js asks for these only. Before
                   # 2026-12-25 it asked for every script of the page, and each one without words (live.js, ui.js, the coin
                   # of the home page) was answered with the whole «not found» page, up to four times on every visit
                   "top": sorted({os.path.basename(f)[:-5] for c in LANGS for f in glob.glob(os.path.join(OUT, c, "js", "*.json"))} - set(MODS)),
                   "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())},
                  f, ensure_ascii=False, separators=(",", ":"))
    return out


def status(need):
    """each language's cache read once -- the old form re-read it for every string (4,000+ reads of a 1.3 MB file a
    language), which alone took six minutes and made the light rebuild's step time out every run"""
    out = {}
    for c in LANGS:
        s = load(c)
        out[c] = {"done": sum(1 for k in need if k in s), "total": len(need)}
    return out


def more_after(langs, need, used, pool_n, ai):
    """tell the workflow whether to start another run straight away (GITHUB_OUTPUT more=1)

    GitHub runs this workflow's schedule three or four times a day, not the 48 its cron asks for, so a run that
    stops with work queued and calls to spare used to leave both waiting six hours. Another run starts only when
    this one did make calls, the day still has calls released for the site, some key is still live and some
    string is still waiting -- so the chain ends by itself when the work or the day's share is used up.
    """
    left = pro_l10n.quota_budget("site", pool_n)
    waiting = 0
    for code in langs:
        s = load(code)
        bad = {k for k, n in load_fails(code).items() if n >= FAIL_MAX}
        waiting += sum(1 for k in need if k not in s and k not in bad)
    live = (len({k for m in models() for k in ai.live_keys(m)}) if hasattr(ai, "live_keys") else 1)
    more = used > 0 and left > 0 and live > 0 and waiting > 0
    print(f"i18n_site: {waiting:,} strings still waiting, {max(0, left)} calls left for the site now, "
          f"{live} key(s) live -> {'another run next' if more else 'no chained run'}")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"more={1 if more else 0}\n")
    # the extra articles (scripts/articles.py --extra) read this and wait while the languages are behind, so the
    # site's translation always comes first and the articles only take what is left over
    try:
        with open(os.path.join(ROOT, "data", "i18n", "_backlog.json"), "w", encoding="utf-8") as f:
            json.dump({"waiting": waiting, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}, f)
    except OSError:
        pass
    return more


def main():
    import ai  # noqa: E402
    ap = argparse.ArgumentParser()
    ap.add_argument("--requests", type=int, default=0, help="requests this run (default: 8 a key)")
    ap.add_argument("--seconds", type=int,
                    default=int(os.environ.get("I18N_SITE_SECONDS", "180")),
                    help="translating stops after this long; reading the site and writing the dictionaries\n                          takes about 160s more, and the step is given 8 minutes in all")
    ap.add_argument("--jobs", type=int, default=0, help="requests at once (default: one a key)")
    ap.add_argument("--lang", default="")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--no-translate", action="store_true")
    ap.add_argument("--no-inject", action="store_true", help="dictionaries only (local checks)")
    a = ap.parse_args()

    pages, scripts, common, need = corpus()
    print(f"i18n_site: {len(pages)} pages · {sum(1 for v in scripts.values() if v)} scripts · {len(need)} strings "
          f"· {len(common)} on nearly every page")
    # The script goes on the pages before anything slow happens. It needs no translation to be correct, and a run
    # that is cut short by its timeout used to leave the pages without it — the dictionaries were written, the
    # languages were ready, and the globe still never appeared.
    if not a.status and not a.no_inject:
        n = sum(1 for path in i18n_ar.walk_all() if inject(path))
        print(f"i18n_site: the globe is on {n} pages")
    if a.status:
        st = status(need)
        for c in LANGS:
            d = st[c]
            print(f"  {c:4} {d['done']:5}/{d['total']}")
        print(f"\n{sum(v['done'] for v in st.values()):,} of {len(need) * len(st):,} strings in {len(st)} languages; "
              f"complete: {sum(1 for v in st.values() if v['done'] == len(need))}")
        return

    langs = [x for x in a.lang.split(",") if x] or LANGS
    if not a.no_translate and ai.available():
        pool = ai.keys()
        print(f"i18n_site: {ai.pool_note()}")
        # the site's share of the pool's day, released evenly through it so an afternoon run still has calls
        cap = int(pro_l10n.quota_ceiling(len(pool)) * pro_l10n.SHARE["site"])
        left = pro_l10n.quota_budget("site", len(pool))
        if left <= 0:
            print(f"i18n_site: {pro_l10n.quota_used(who='site')} of the site's {cap} Gemini calls today are used "
                  f"(the pool's day is {pro_l10n.quota_ceiling(len(pool))}, the site takes "
                  f"{int(pro_l10n.SHARE['site'] * 100)}%); the next run has more")
        else:
            requests_max = min(a.requests or int(os.environ.get("I18N_SITE_REQUESTS", "0") or 0) or 8 * len(pool), left)
            jobs = max(1, min(a.jobs or len(pool), len(pool), requests_max))
            c = {}
            try:
                # the homepage goes first in every language (the owner, 2026-11-26): its strings join the ones
                # nearly every page has at the head of each language's queue
                home = next((v for p, v in pages.items() if os.path.relpath(p, ROOT) == "index.html"), set())
                fill(langs, need, common | home, requests_max, a.seconds, pool[:jobs], counter=c)
            finally:
                pro_l10n.quota_add(c.get("used", 0), who="site")
            print(f"i18n_site: {c.get('used', 0)} Gemini calls this run on {jobs} key(s) on {models()[0]}, "
                  f"{c.get('other', 0)} more on {', '.join(models()[1:]) or 'no other model'}"
                  f" ({c.get('limited', 0)} turned away as too many a minute, not counted)")
            more_after(langs, need, c.get("used", 0) + c.get("other", 0), len(pool), ai)
            print("i18n_site: the keys this run used —\n" + ai.pool_report())
    elif not a.no_translate:
        print("i18n_site: no Gemini key — nothing translated this run (the pages use what the cache has)")

    ready, rows = [], write_all(pages, scripts, common, need) if JOBS > 1 else None
    if rows is None:
        for code in LANGS:
            if not os.path.exists(cache_path(code)):
                continue                      # nothing translated into it yet: no folder to write, and much less work
            cov = write_dicts(code, pages, scripts, common, need)
            if cov:
                ready.append(f"{code} {cov:.0f}%")
    else:
        ready = [f"{code} {cov:.0f}%" for code, cov, _d, _g in rows if cov]
    offered = write_langs(need, {c: g for c, _v, _d, g in rows} if rows else None)
    print(f"i18n_site: the globe offers {len(offered)} language(s) "
          f"({', '.join(x['code'] for x in offered) if offered else 'none yet'}; a language appears at {READY}%)")
    st = {c: {"done": d, "total": len(need)} for c, _v, d, _g in rows} if rows else status(need)
    print(f"i18n_site: {sum(v['done'] for v in st.values()):,} of {len(need) * len(st):,} strings in {len(st)} languages")
    print("i18n_site: " + (", ".join(ready) if ready else "no language has any strings yet"))



if __name__ == "__main__":
    main()
