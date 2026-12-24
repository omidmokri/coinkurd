#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The body of a language copy (/<code>/<page>/) in its own language, in the HTML itself.

Until 2026-12-04 a copy had its title and description translated and nothing else: its body was the Persian page,
and assets/i18n.js put the language in after the page loaded. A search engine that reads the HTML saw ~1,800 copies of
Persian pages under 66 language labels. This step writes the text into the copy at build time, from the same
dictionaries the browser uses (i18n/<code>/common.json, page/<page>.json, js/<script>.json, built by
scripts/i18n_site.py and scripts/i18n_ar.py), so the HTML a crawler reads is the page a reader sees:

  * the site's per-language blocks ([data-lang], [data-rl], [data-fl] = fa/ckb/ar/en): the language's own block is the
    visible one (Kurdish: the Sorani block; Arabic: the Arabic block where the page has one, else the English one;
    every other language: the English one), the others get `hidden`. That is what the page's own runtime does a
    moment later, so nothing moves on screen;
  * the menu labels (.ek-i data-fa/data-ckb/data-en) and the button labels (data-afa/data-ackb/data-aen) carry the
    language, and data-en / data-aen hold the translation, so chrome.js keeps it when it relabels;
  * text and title/aria-label/placeholder/alt in English are looked up as assets/i18n.js looks them up (numbers as
    {1}, {2}…, templates, the parts of "a · b" labels);
  * pages that fill their text from an inline fa/ckb/en table ([data-t], [data-i]) get the English entry, translated,
    written into the element, so the heading is no longer empty in the HTML.

What has no translation yet stays in English, as it does in the browser. The page's design, scripts and markup are
otherwise untouched: only text, those attributes and `hidden` change.

body(html, code, dicts) -> (html, stats); stats = {"ok": chars in the language, "miss": chars still Persian or
untranslated English} for the page's own content (<main>, or the body without the site header and footer), which
scripts/build_lang_pages.py uses to decide whether a copy is ready for search engines.
"""
import html as _html
import json
import os
import re

VARIANT_ATTRS = ("data-lang", "data-rl", "data-fl")
LANGS4 = ("fa", "ckb", "ar", "en")
CHROME_IDS = ("ekh", "ekf", "ekb")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SKIP_TAGS = {"script", "style", "code", "pre", "textarea", "noscript", "kbd", "svg", "template", "math"}
OWN_IDS = {"ob-main", "ob", "mm-main", "mm", "wl-main", "wl"}
OWN_CL = {"mm-toast", "mm-tip", "mm-modal", "mm-menu", "wl-mbox"}
ATTR_TR = ("placeholder", "title", "aria-label", "alt")

TOKEN = re.compile(
    r"<!--.*?-->"
    r"|<!\[CDATA\[.*?\]\]>"
    r"|<![^>]*>"
    r"|<\?[^>]*>"
    r"|<(script|style|textarea|title)\b(?:\"[^\"]*\"|'[^']*'|[^'\">])*>.*?</\1\s*>"
    r"|</?[a-zA-Z][\w:-]*(?:\"[^\"]*\"|'[^']*'|[^'\">])*>"
    r"|[^<]+"
    r"|<", re.S | re.I)
TAGNAME = re.compile(r"</?([a-zA-Z][\w:-]*)")
ATTR = re.compile(r"([^\s\"'=<>/`]+)(?:\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s\"'=<>`]+)))?")
ARAB = re.compile(r"[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]")
KURD = re.compile(r"[ێۆڕڵەڤ]")
LATW = re.compile(r"[A-Za-z]{2}")
LETTER = re.compile(r"[^\W\d_]", re.U)
RAW = ("script", "style", "textarea", "title")
RAW_END = re.compile(r"</\s*(?:script|style|textarea|title)\s*>$", re.I)


# ------------------------------------------------------------------ the dictionaries, as the browser loads them
def page_key(path):
    u = path.replace("index.html", "")
    u = u.strip("/") or "home"
    return re.sub(r"[^a-z0-9_-]+", "_", u.lower())[:120]


def load(root, code, path, html_text=""):
    """English → translation for one page in one language: common.json, the page's own file, then the scripts the
       page runs, then every other script's file (first entry wins, as in assets/i18n.js)"""
    base = os.path.join(root, "i18n", code)
    if not os.path.isdir(base):
        return {}
    files = [os.path.join(base, "common.json"), os.path.join(base, "page", page_key(path) + ".json")]
    js_dir = os.path.join(base, "js")
    seen = set()
    for src in re.findall(r'<script\b[^>]*\bsrc="(/[^"?#]+)\.js', html_text):
        m = re.match(r"^/assets/([\w.-]+)$", src)
        name = m.group(1) if m else src.strip("/").replace("/", ".")
        if name in ("i18n", "ar") or name in seen:
            continue
        seen.add(name)
        files.append(os.path.join(js_dir, name + ".json"))
    if os.path.isdir(js_dir):
        files += [os.path.join(js_dir, f) for f in sorted(os.listdir(js_dir)) if f.endswith(".json") and f[:-5] not in seen]
    out = {}
    for f in files:
        try:
            with open(f, encoding="utf-8") as fh:
                d = json.load(fh)
        except (OSError, ValueError):
            continue
        if isinstance(d, dict):
            for k, v in d.items():
                if k not in out and isinstance(v, str) and v:
                    out[k] = v
    return out


class Dict:
    """assets/i18n.js's look(), tr() and pieces(), in Python, over one merged dictionary"""
    NUM = re.compile(r"(^|[^A-Za-z{0-9])(\d[\d,]*(?:\.\d+)?)")
    EDGE = re.compile(r"^[^A-Za-z0-9{$£€]+|[\s:·↗↓→←…~]+$")
    SEPS = re.compile(r"(\s+[·•|—–]\s+|,\s+|:\s+)")
    WORD = re.compile(r"[a-z0-9$#%+.-]+")

    def __init__(self, m):
        self.M = m
        self.TB = {}
        self.memo = {}
        for k, v in m.items():
            if re.search(r"\{\d+\}", k) and LATW.search(re.sub(r"\{\d+\}", "", k)):
                order = []

                def grp(mm):
                    order.append(int(mm.group(1)))
                    return "(.+?)"
                pat = re.sub(r"\\\{(\d+)\\\}", grp, re.escape(k))
                lits = [x for x in re.split(r"\{\d+\}", k) if x.strip()]
                lw = (self.WORD.findall((lits[0] if lits else "").lower()) or [""])[0]
                try:
                    self.TB.setdefault(lw, []).append((re.compile("^" + pat + "$", re.S), v, order, lits))
                except re.error:
                    pass

    @staticmethod
    def fill(a, vals):
        return re.sub(r"\{(\d+)\}", lambda mm: vals[int(mm.group(1)) - 1] if int(mm.group(1)) - 1 < len(vals) and vals[int(mm.group(1)) - 1] is not None else mm.group(0), a)

    def try_t(self, L, t):
        for rx, val, order, lits in L:
            at, ok = 0, True
            for lit in lits:
                f = t.find(lit, at)
                if f < 0:
                    ok = False
                    break
                at = f + len(lit)
            if not ok:
                continue
            m = rx.match(t)
            if m:
                v, bad = [None] * max(order or [0]), False
                for j, n in enumerate(order):
                    cap = m.group(j + 1)
                    if re.search(r"[A-Za-z]{2}|[·•|;—]|: ", cap):
                        bad = True
                    v[n - 1] = cap
                if not bad:
                    return self.fill(val, v)
        return None

    def look(self, t):
        nums = []

        def f(m):
            nums.append(m.group(2))
            return m.group(1) + "{" + str(len(nums)) + "}"
        k = self.NUM.sub(f, t)
        if k in self.M:
            return self.fill(self.M[k], nums)
        if len(t) > 400:
            return None
        ws = set(self.WORD.findall(t.lower())) | {""}
        for w0 in ws:
            L = self.TB.get(w0)
            if L:
                r = self.try_t(L, t)
                if r is not None:
                    return r
        return None

    def part(self, p):
        x = self.look(p)
        if x is not None:
            return x
        c = self.EDGE.sub("", p)
        if not c or c == p:
            return None
        y = self.look(c)
        if y is None:
            return None
        i0 = p.find(c)
        return p[:i0] + y + p[i0 + len(c):]

    def pieces(self, t):
        if len(t) > 300 or not self.SEPS.search(t):
            return None
        ps = self.SEPS.split(t)
        out, anyx = "", False
        for i, p in enumerate(ps):
            if i % 2 or not p or not LATW.search(p):
                out += p
                continue
            x = self.part(p)
            if x is not None:
                out += x
                anyx = True
            elif re.search(r"[a-z]{3}", p) and not re.match(r"^\s*[A-Z0-9][\w.&$%+-]*\s*$|^\s*[\w-]+\.[a-z]{2,}\s*$", p):
                return None
            else:
                out += p
        return out if anyx else None

    def tr(self, raw):
        t = re.sub(r"\s+", " ", raw or "").strip()
        if not t or len(t) > 4000 or not LATW.search(t):
            return None
        if t in self.memo:
            return self.memo[t]
        r = self.look(t)
        if r is None:
            core = self.EDGE.sub("", t)
            if core and core != t:
                c = self.look(core)
                if c is not None:
                    i0 = t.find(core)
                    r = t[:i0] + c + t[i0 + len(core):]
        if r is None:
            r = self.pieces(t)
        self.memo[t] = r
        return r


# ------------------------------------------------------------------ markup helpers
def attrs(tag):
    """the attributes of a start tag, lower-cased names → unescaped values (a bare attribute → "")"""
    m = TAGNAME.match(tag)
    out = {}
    for a in ATTR.finditer(tag, m.end() if m else 0):
        n = a.group(1).lower()
        if n in (">", "/"):
            continue
        v = a.group(2) if a.group(2) is not None else a.group(3) if a.group(3) is not None else a.group(4)
        if n not in out:
            out[n] = _html.unescape(v) if v is not None else ""
    return out


def edit(tag, sets=None, drop=()):
    """a start tag with attributes set (value str) or added, and removed (names in drop); the rest stays byte for byte"""
    sets = dict(sets or {})
    m = TAGNAME.match(tag)
    head = tag[: m.end()]
    rest = tag[m.end():]
    end = re.search(r"\s*/?>$", rest)
    body, tail = rest[: end.start()], rest[end.start():]
    out, last = [], 0
    for a in ATTR.finditer(body):
        n = a.group(1).lower()
        if n in drop:
            out.append(body[last:a.start()].rstrip(" \t\n"))
            last = a.end()
            continue
        if n in sets:
            v = sets.pop(n)
            out.append(body[last:a.start()])
            out.append(a.group(1) if v is True else a.group(1) + '="' + _html.escape(v, quote=True) + '"')
            last = a.end()
            continue
    out.append(body[last:])
    body = "".join(out)
    for n, v in sets.items():
        body += " " + (n if v is True else n + '="' + _html.escape(v, quote=True) + '"')
    return head + body + tail


def esc_text(s):
    return _html.escape(s, quote=False)


def letters(s):
    """letters that count toward a page's language: a ticker, a number, a domain or a brand alone counts for none"""
    t = (s or "").strip()
    if NEUTRAL.fullmatch(t) or DOMAIN.fullmatch(t):
        return 0
    return len(LETTER.findall(t))


NEUTRAL = re.compile(r"[A-Z0-9/_.\-+:%$€£#@&()\s·•|,×≈~<>=]{0,24}|(?:Binance|Bybit|OKX|TradingView|Telegram|Coin_Kurd|entekhab\.net|Entekhab|YouTube|GitHub|Discord|Instagram|Facebook|X)")
DOMAIN = re.compile(r"(?:https?://)?(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?:/\S*)?")


# ------------------------------------------------------------------ the pages' own fa/ckb/en tables
_TABLES = {}


def js_table(htm, key):
    """the fa, ckb and en entries of one key in a page's inline table (key:'…' three times, in that order);
       read once per page and key, whatever the number of languages"""
    ck = (hash(htm), key)
    if ck not in _TABLES:
        if len(_TABLES) > 20000:
            _TABLES.clear()
        _TABLES[ck] = _js_table(htm, key)
    return _TABLES[ck]


def _js_table(htm, key):
    k = re.escape(key)
    vals = re.findall(r"(?:(?<![\w$.\"'])" + k + r"|\"" + k + r"\"|'" + k + r"')\s*:\s*(?:'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\")", htm)
    vals = [a if a else b for a, b in vals]
    # the home page keeps some keys twice in each language's table (fa fa ckb ckb en en): one of each is enough
    if len(vals) >= 6 and vals[0] == vals[1] and vals[2] == vals[3] and vals[4] == vals[5]:
        vals = [vals[0], vals[2], vals[4]]
    if len(vals) < 3:
        return None
    fa, ckb, en = vals[0], vals[1], vals[2]
    if not LATW.search(en) or ARAB.search(en) or not ARAB.search(fa):
        return None

    def un(s):
        s = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), s)
        return re.sub(r"\\(.)", r"\1", s)
    return {"fa": un(fa), "ckb": un(ckb), "en": un(en)}


def tr_markup(s, D):
    """an HTML fragment with each of its text parts translated (a whole sentence first, as the browser meets it)"""
    if D is None:
        return s, letters(re.sub(r"<[^>]+>", "", s)), 0
    plain = _html.unescape(re.sub(r"<[^>]+>", "", s))
    if "<" not in s:
        r = D.tr(plain)
        return (esc_text(r), letters(r), 0) if r is not None else (s, 0, letters(plain))
    ok = miss = 0
    out = []
    for tok in re.split(r"(<[^>]+>)", s):
        if not tok or tok.startswith("<"):
            out.append(tok)
            continue
        t = _html.unescape(tok)
        r = D.tr(t) if LATW.search(t) else None
        if r is not None:
            out.append(tok[: len(tok) - len(tok.lstrip())] + esc_text(r) + tok[len(tok.rstrip()):])
            ok += letters(r)
        else:
            out.append(tok)
            miss += letters(t) if LATW.search(t) else 0
    return "".join(out), ok, miss


# ------------------------------------------------------------------ the copy
def variant_for(code, group):
    if code in ("fa", "ckb", "en"):
        return code
    if code == "ar" and "ar" in group:
        return "ar"
    return "en"


def body(htm, code, D=None, rtl=False, log=None):
    """(new html, {"ok", "miss"}) — D is a Dict for a translated language, None for fa/ckb/en/own-language text"""
    toks = [m.group(0) for m in TOKEN.finditer(htm)]
    if "".join(toks) != htm:            # never rewrite a page the tokenizer did not read whole
        return htm, {"ok": 0, "miss": 1, "error": 1}
    # pass 1: which languages each parent's language blocks offer
    stack, groups, vparent = [], {}, {}
    eid = 0
    for i, t in enumerate(toks):
        if t.startswith("</"):
            n = TAGNAME.match(t).group(1).lower()
            for j in range(len(stack) - 1, -1, -1):
                if stack[j][0] == n:
                    del stack[j:]
                    break
            continue
        if not t.startswith("<") or t.startswith("<!") or t.startswith("<?") or not TAGNAME.match(t):
            continue
        n = TAGNAME.match(t).group(1).lower()
        if n in RAW and RAW_END.search(t):
            continue
        a = attrs(t)
        par = stack[-1][1] if stack else -1
        for va in VARIANT_ATTRS:
            v = a.get(va)
            if v in LANGS4 and a.get("id") not in CHROME_IDS:
                groups.setdefault((par, va), set()).add(v)
                vparent[i] = (par, va, v)
                break
        if n not in VOID and not t.endswith("/>"):
            stack.append((n, eid))
        eid += 1

    # pass 2: rewrite
    tables = {}
    stats = {"ok": 0, "miss": 0}
    out = []
    stack = []                     # (name, ctx_en, skip, hidden, main, chrome)
    eid = 0
    i = 0
    N = len(toks)

    has_main = re.search(r"<main\b", htm, re.I) is not None

    def top():
        return stack[-1] if stack else ("", True, False, False, not has_main, False)

    while i < N:
        t = toks[i]
        if t.startswith("</"):
            n = TAGNAME.match(t).group(1).lower()
            for j in range(len(stack) - 1, -1, -1):
                if stack[j][0] == n:
                    del stack[j:]
                    break
            out.append(t)
            i += 1
            continue
        if not t.startswith("<") or t == "<":
            _, ctx0, skip, hid, main, chrome = top()
            en_ctx = ctx0 is True or ctx0 == "en"
            raw = t
            text = _html.unescape(raw)
            visible = not hid and not skip and main and not chrome
            if skip or hid or not text.strip():
                out.append(raw)
            elif en_ctx and D is not None and LATW.search(text):
                r = D.tr(text)
                if r is not None:
                    out.append(raw[: len(raw) - len(raw.lstrip())] + esc_text(r) + raw[len(raw.rstrip()):])
                    if visible:
                        stats["ok"] += letters(r)
                else:
                    out.append(raw)
                    if visible:
                        stats["miss"] += letters(text)
                        if log is not None:
                            log.append(text.strip())
            else:
                out.append(raw)
                if visible:
                    if ARAB.search(text):
                        own = (code == "ckb" and (ctx0 == "ckb" or KURD.search(text))) or code == "fa" or ctx0 == code
                        stats["ok" if own else "miss"] += letters(text)
                        if log is not None and not own:
                            log.append(text.strip())
                    elif LATW.search(text):
                        # English left as it is: right for an English copy, a gap for any other
                        good = code == "en" or D is None and code not in ("ckb", "ar")
                        stats["ok" if good else "miss"] += letters(text)
                        if log is not None and not good and letters(text):
                            log.append(text.strip())
            i += 1
            continue
        if t.startswith("<!") or t.startswith("<?") or not TAGNAME.match(t):
            out.append(t)
            i += 1
            continue
        n = TAGNAME.match(t).group(1).lower()
        if n in RAW and RAW_END.search(t):
            out.append(t)
            i += 1
            eid += 1
            continue
        a = attrs(t)
        p_name, p_en, p_skip, p_hid, p_main, p_chrome = top()
        sets, drop = {}, []
        # the language blocks
        hid = p_hid
        ctx = p_en
        if i in vparent:
            par, va, v = vparent[i]
            want = variant_for(code, groups.get((par, va), set()))
            if v == want:
                if "hidden" in a:
                    drop.append("hidden")
                hid = p_hid
                if rtl and v == "en" and a.get("dir") == "ltr":
                    sets["dir"] = "rtl"
            else:
                if "hidden" not in a:
                    sets["hidden"] = True
                hid = True
        elif "hidden" in a:
            hid = True
        lg = a.get("lang")
        if lg:
            ctx = "en" if lg == "en" else ("ckb" if lg == "ckb" else lg)
        elif a.get("data-lang") in LANGS4 or a.get("data-rl") in LANGS4:
            ctx = a.get("data-lang") or a.get("data-rl")
        en_ctx = ctx is True or ctx == "en"
        skip = p_skip or n in SKIP_TAGS or "data-l" in a or "notranslate" in (a.get("class") or "").split() \
            or (a.get("translate") == "no" and not (a.get("id") in OWN_IDS or OWN_CL & set((a.get("class") or "").split())))
        chrome = p_chrome or a.get("id") in CHROME_IDS
        main = p_main or n == "main"
        # the menu labels and button labels
        lab_text = None
        lab_miss = None
        if "data-en" in a and "data-fa" in a and not skip:
            want = "ckb" if code == "ckb" else "fa" if code == "fa" else "en"
            val = a.get("data-" + want) or a.get("data-en")
            if want == "en" and D is not None:
                r = D.tr(val)
                if r is not None:
                    val = r
                    sets["data-en"] = r
            lab_text = val
        tl = {k[8:]: v for k, v in a.items() if k.startswith("data-tl-") and v}
        if tl and lab_text is None and not skip and code != "fa":
            want = "ckb" if code == "ckb" else "ar" if code == "ar" and "ar" in tl else "en"
            val = tl.get(want) or tl.get("en")
            if val:
                if want == "en" and D is not None:
                    r = D.tr(val)
                    val = r if r is not None else val
                else:
                    r = val
                # the channel's own posts (titles, dates): they exist in Persian, Sorani, Arabic and English only, so
                # in another language an English title is the content itself, not a gap in the page's translation
                lab_text = val
                lab_miss = False if r is not None else "neutral"
        if "data-aen" in a and not skip:
            want = "ckb" if code == "ckb" else "fa" if code == "fa" else "en"
            val = a.get("data-a" + want) or a.get("data-aen")
            if want == "en" and D is not None:
                r = D.tr(val)
                if r is not None:
                    val = r
                    sets["data-aen"] = r
            for k in ("aria-label", "title"):
                if k in a:
                    sets[k] = val
        elif en_ctx and D is not None and not skip:
            for k in ATTR_TR:
                v = a.get(k)
                if v and LATW.search(v) and not ARAB.search(v):
                    r = D.tr(v)
                    if r is not None and r != v:
                        sets[k] = r
        tag = edit(t, sets, drop) if (sets or drop) else t
        out.append(tag)
        selfclose = n in VOID or t.endswith("/>")
        if not selfclose:
            stack.append((n, ctx if ctx is not True else True, skip, hid, main, chrome))
        eid += 1
        i += 1
        # a label's own text: replace the plain text up to its end tag
        if lab_text is not None and not selfclose and i + 1 < N and not toks[i].startswith("<") \
                and toks[i + 1].lower().startswith("</" + n):
            out.append(esc_text(lab_text))
            vis = not hid and main and not chrome
            if vis:
                if lab_miss is None:
                    lab_miss = not (code in ("fa", "ckb", "en") or lab_text != a.get("data-en") or not LATW.search(lab_text))
                if lab_miss != "neutral":
                    stats["miss" if lab_miss else "ok"] += letters(lab_text)
            i += 1
        # a page that fills this element from its own fa/ckb/en table
        key = a.get("data-t") or a.get("data-i")
        if key and not selfclose and not skip and code != "fa":
            if key not in tables:
                tables[key] = js_table(htm, key)
            tb = tables[key]
            if tb:
                src = tb["ckb"] if code == "ckb" else tb["en"]
                dd = None if code in ("ckb", "en") else D
                new, ok, miss = tr_markup(src, dd)
                # the element's whole content, up to its own end tag, is refilled (the page's script sets innerHTML)
                j, depth = i, 0
                while j < N:
                    tj = toks[j]
                    mj = TAGNAME.match(tj) if tj.startswith("<") else None
                    if mj and tj.startswith("</"):
                        if depth == 0:
                            break
                        depth -= 1
                    elif mj and not tj.startswith("<!") and mj.group(1).lower() not in VOID \
                            and not tj.endswith("/>") and not (mj.group(1).lower() in RAW and RAW_END.search(tj)):
                        depth += 1
                    j += 1
                if j < N and toks[j].lower().startswith("</" + n) and "<script" not in "".join(toks[i:j]).lower():
                    out.append(new)
                    vis = not hid and main and not chrome
                    if vis:
                        stats["ok"] += ok if code != "en" else letters(re.sub(r"<[^>]+>", "", new))
                        stats["miss"] += miss if code != "en" else 0
                    # the old content (if any) is replaced
                    i = j
    return "".join(out), stats


def coverage(stats):
    tot = stats.get("ok", 0) + stats.get("miss", 0)
    return stats.get("ok", 0) / tot if tot else 0.0
