#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
entekhab.net «نسخهٔ سبک» — a very light copy of the whole site for a weak or metered connection: /lite/…

The owner, 2026-12-22: «یک نسخه خیلی خیلی سبک رو هم برای کل سایت باید بسازی که با حداقل اینترنت کار کنه».

Every built page of the site gets a twin at /lite<its address> (/about/ -> /lite/about/, /krd/heatmap/ ->
/lite/krd/heatmap/, /encyclopedia/t/fa/body-v.html -> /lite/encyclopedia/t/fa/body-v.html), made from the same built
HTML, so the content and every language follow the main site with nothing to keep in step by hand:

  * text first: the page's own content (its <main>, or its body without the site header, menu and footer), with only
    plain reading tags kept (headings, paragraphs, lists, tables, links, quotes, code). Scripts, styles, pictures,
    SVG, canvas, video, frames, forms and every attribute but a link's address and the language/direction are left
    out; empty boxes are dropped. A block written in three languages (only one shown at a time on the full page)
    keeps the page's language only.
  * one inline stylesheet of about 1 KB and the device's own fonts: no web font, no framework, no picture.
  * one small script (/lite/l.js, about 2 KB, cached): live prices from /data/ticker.json (about 250 bytes), the
    service worker that keeps the pages read for reading without internet (/lite/sw.js), and the notes below. Every
    page reads fine with that script blocked as well.
  * links between pages stay inside the lite copy; a live tool that needs the full page (charts, the market, chat,
    games …) says so and links to it.
  * its home (/lite/, /lite/krd/, /lite/en/ …) is a price box and the site's whole menu, in the page's language.
  * not for search engines (noindex, follow): the full page stays the one that is found.

The full site sends a visitor here by itself on a connection that asks to save data or that the browser rates 2G
(navigator.connection), and always once the visitor picks the lite version (localStorage ek_lite = 1, from the
«نسخهٔ سبک» link in the footer); «نسخهٔ کامل» on any lite page takes them back for good (?lite=0), and a live tool's
own link opens just that page (?full=1). The script doing that is written into the <head> of every full page that has
a twin, before anything heavy starts (HEAD_JS below).

Runs on the finished site: after every page builder, the language copies (build_lang_pages.py), the sitemaps and the
Kurdish addresses (krd_paths.py), before the leak guard, in both workflows that deploy. Built, never committed.
Run: python3 scripts/build_lite.py [root]          Test: python3 tests/test_lite.py
"""
import html
import json
import os
import re
import sys
import time
from html.parser import HTMLParser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://entekhab.net"
OUT = "lite"
VER = "1"                       # bump with any change to the lite script or worker below

# folders that are not pages of the site (code, data, apps, vendored games, the lite copy itself)
SKIP_TOP = {".git", ".github", OUT, "assets", "data", "scripts", "tests", "tts", "tts_check", "node_modules", "__pycache__",
            "_episode", "_world_post", "android", "windows", "chrome-extension", "cloudflare", "server", "entekhab-bot",
            "i18n", "api", "content", "offline"}
SKIP_FILES = {"404.html", "offline.html"}
SKIP_RE = re.compile(r"^(?:games/[^/]+/|google[0-9a-f]+\.html$|.*/(?:test|preview)[^/]*\.html$)")

# the tags a reader needs; everything else is left out (its text kept unless it is in DROP)
KEEP = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "td", "th",
        "caption", "strong", "b", "em", "i", "small", "sub", "sup", "code", "pre", "blockquote", "q", "cite", "details",
        "summary", "dl", "dt", "dd", "time", "abbr", "mark", "del", "ins", "kbd", "s", "u", "a", "figcaption"}
BLOCK = {"div", "section", "article", "aside", "main", "figure", "address", "center", "fieldset", "hgroup", "header", "footer"}
VOID_KEEP = {"br", "hr"}
DROP = {"script", "style", "svg", "math", "noscript", "template", "canvas", "iframe", "video", "audio", "object", "embed",
        "select", "textarea", "button", "nav", "dialog", "map", "picture", "head", "title", "datalist",
        "output", "meter", "progress", "slot"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
ATTRS = {"a": ("href",), "td": ("colspan", "rowspan"), "th": ("colspan", "rowspan", "scope"), "ol": ("start", "reversed"),
         "time": ("datetime",), "abbr": ("title",), "details": ("open",)}
EK_BLOCKS = ("header", "bottom", "footer")

# ---------------------------------------------------------------- the few words of the lite frame
W = {
    "lite": {"fa": "نسخهٔ سبک", "ckb": "وەشانی سووک", "kmr": "Guhertoya sivik", "ar": "النسخة الخفيفة", "en": "Lite"},
    "full": {"fa": "نسخهٔ کامل", "ckb": "وەشانی تەواو", "kmr": "Guhertoya tevahî", "ar": "النسخة الكاملة", "en": "Full version"},
    "home": {"fa": "خانه", "ckb": "سەرەکی", "kmr": "Destpêk", "ar": "الرئيسية", "en": "Home"},
    "langs": {"fa": "زبان‌ها", "ckb": "زمانەکان", "kmr": "Ziman", "ar": "اللغات", "en": "Languages"},
    "secs": {"fa": "همهٔ بخش‌ها", "ckb": "هەموو بەشەکان", "kmr": "Hemû beş", "ar": "كل الأقسام", "en": "All sections"},
    "tool": {"fa": "محتوای اصلی این صفحه زنده ساخته می‌شود و فقط در نسخهٔ کامل دیده می‌شود.",
             "ckb": "ناوەڕۆکی سەرەکیی ئەم پەڕەیە بە زیندوویی دروست دەکرێت و تەنها لە وەشانی تەواودا دەبینرێت.",
             "kmr": "Naveroka sereke ya vê rûpelê zindî tê çêkirin û tenê di guhertoya tevahî de tê dîtin.",
             "ar": "يُبنى المحتوى الرئيسي لهذه الصفحة مباشرة ولا يظهر إلا في النسخة الكاملة.",
             "en": "This page's main content is built live and shows only in the full version."},
    "open": {"fa": "باز کردن همین صفحه در نسخهٔ کامل", "ckb": "کردنەوەی ئەم پەڕەیە لە وەشانی تەواو",
             "kmr": "Vê rûpelê di guhertoya tevahî de veke", "ar": "افتح هذه الصفحة في النسخة الكاملة",
             "en": "Open this page in the full version"},
    "auto": {"fa": "اینترنتت کند بود، برای همین نسخهٔ سبک باز شد.", "ckb": "ئینتەرنێتەکەت خاو بوو، بۆیە وەشانی سووک کرایەوە.",
             "kmr": "Înterneta te hêdî bû, loma guhertoya sivik vebû.", "ar": "اتصالك بطيء، لذلك فُتحت النسخة الخفيفة.",
             "en": "Your connection is slow, so the lite version opened."},
    "fng": {"fa": "ترس و طمع", "ckb": "ترس و تەماح", "kmr": "Tirs û çavbirçîtî", "ar": "الخوف والطمع", "en": "Fear & Greed"},
    "dom": {"fa": "دامیننس BTC", "ckb": "باڵادەستیی BTC", "kmr": "Serdestiya BTC", "ar": "هيمنة BTC", "en": "BTC dominance"},
    "mcap": {"fa": "ارزش کل بازار", "ckb": "بەهای گشتیی بازاڕ", "kmr": "Nirxa giştî ya bazarê", "ar": "القيمة السوقية الكلية", "en": "Total market cap"},
    "prices": {"fa": "قیمت‌ها", "ckb": "نرخەکان", "kmr": "Biha", "ar": "الأسعار", "en": "Prices"},
    "nfa": {"fa": "هیچ مطلبی در این سایت توصیهٔ مالی نیست.", "ckb": "هیچ بابەتێکی ئەم ماڵپەڕە ئامۆژگاریی دارایی نییە.",
            "kmr": "Tiştek li vê malperê şîreta darayî nîne.", "ar": "لا شيء في هذا الموقع نصيحة مالية.",
            "en": "Nothing on this site is financial advice."},
    "pick": {"fa": "زبان سایت را انتخاب کنید", "ckb": "زمانی ماڵپەڕ هەڵبژێرە", "kmr": "Zimanê malperê hilbijêre",
             "ar": "اختر لغة الموقع", "en": "Pick the site's language"},
}
DIGITS = {"fa": "۰۱۲۳۴۵۶۷۸۹", "ckb": "٠١٢٣٤٥٦٧٨٩", "ar": "٠١٢٣٤٥٦٧٨٩"}

CSS = ("*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#0f1114;color:#e9e9e4;"
       "font:16px/1.8 system-ui,-apple-system,'Segoe UI',Tahoma,'Noto Sans','Noto Naskh Arabic',Arial,sans-serif;"
       "overflow-wrap:anywhere}a{color:#f7a440}"
       ".h{display:flex;flex-wrap:wrap;gap:.2em .9em;align-items:baseline;padding:.45em .8em;border-bottom:2px solid #f7931a}"
       ".h>a:first-child{color:#fff;font-weight:700;text-decoration:none}.h>a:first-child b{color:#f7931a}"
       ".t{font-size:.86em;color:#c9c9c2}.up{color:#4cc38a}.dn{color:#ff6b6b}"
       "nav,main,footer{max-width:46em;margin:auto;padding:0 .8em}nav{font-size:.9em;padding-top:.3em}"
       "h1{font-size:1.4em;line-height:1.45}h2{font-size:1.2em}h3,h4{font-size:1.05em}"
       "table{display:block;overflow-x:auto;border-collapse:collapse;max-width:100%}td,th{border:1px solid #333;padding:.15em .4em}"
       "pre{overflow-x:auto;white-space:pre-wrap}blockquote{margin:.5em 0;padding-inline-start:.8em;border-inline-start:3px solid #f7931a}"
       ".n{background:#f7931a1f;border:1px solid #f7931a55;padding:.4em .7em;border-radius:.4em}"
       "footer{font-size:.85em;color:#aaa;margin-top:2em;padding-top:.6em;padding-bottom:2em;border-top:1px solid #333}"
       "ul.c{columns:14em;padding-inline-start:1.1em}[hidden]{display:none}")

# the lite pages' own policy: nothing but this site, no inline script
CSP = ("default-src 'self'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; "
       "font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-src 'none'")

# written into the <head> of every full page that has a twin. ?lite=1 / ?lite=0 remember the choice, ?full=1 opens
# this one page in full without changing it; with no choice made, a Save-Data or 2G connection gets the lite copy.
HEAD_JS = ("<script id=\"ek-lite\">(function(){try{var s=location.search,m=/[?&]lite=([01])(?:&|$)/.exec(s),L=null,k=null;"
           "try{L=localStorage;k=L.getItem('ek_lite')}catch(e){}"
           "if(m){k=m[1];try{L.setItem('ek_lite',k)}catch(e){}}"
           "if(m||/[?&]full=1/.test(s))try{var u=new URL(location.href);u.searchParams.delete('lite');u.searchParams.delete('full');"
           "history.replaceState(history.state,'',u.pathname+u.search+u.hash)}catch(e){}"
           "if(/[?&]full=1/.test(s))return;var c=navigator.connection,a=k===null&&c&&(c.saveData||/^(slow-)?2g$/.test(c.effectiveType||''));"
           "if(k==='1'||a)location.replace('/" + OUT + "'+location.pathname+(a?'?auto=1':'')+location.hash)}catch(e){}})()</script>")
HEAD_RE = re.compile(r'<script id="ek-lite">.*?</script>', re.S)
# the apps a visitor opens on purpose keep working as apps on a slow line too (chat sends the visitor's own messages
# first over whatever connection there is): their full pages are never switched; their lite twins link to them
APPS = re.compile(r"^/(?:[a-z]{2,3}/|krd/(?:kmr/)?)?(?:chat|me|market|swap|dex|battle|games|studio|terminal|lab|survey|journal|notes|board|floor|strategy-lab)(?:/|$)")


def w(key, lang):
    d = W[key]
    return d.get(lang) or d["en"]


def ui_lang(lang):
    """the lite frame's language: its own five, every other language reads the English words"""
    return lang if lang in ("fa", "ckb", "kmr", "ar", "en") else "en"


def digits(s, lang):
    t = DIGITS.get(lang)
    return s.translate(str.maketrans("0123456789", t)) if t else s


def esc(s):
    return html.escape(s or "", quote=True)


# ---------------------------------------------------------------- pages
def url_of(rel):
    """file path relative to the root -> the address it is served at"""
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[:-len("index.html")]
    return "/" + rel


def is_forward(doc):
    head = doc[:4000].lower()
    return 'http-equiv="refresh"' in head or "http-equiv='refresh'" in head or "<!--ek:krd-fwd-->" in head


def find_pages(root):
    pages = {}
    for d, dirs, files in os.walk(root):
        rel_d = os.path.relpath(d, root)
        top = rel_d.split(os.sep)[0]
        if rel_d != "." and (top in SKIP_TOP or top.startswith(".")):
            dirs[:] = []
            continue
        dirs[:] = [x for x in dirs if not (rel_d == "." and (x in SKIP_TOP or x.startswith(".")))]
        for f in files:
            if not f.endswith(".html"):
                continue
            rel = os.path.normpath(os.path.join(rel_d, f)).replace(os.sep, "/")
            if rel in SKIP_FILES or SKIP_RE.match(rel):
                continue
            pages[url_of(rel)] = rel
    return pages


# language prefixes of the site: /krd/kmr/ (Kurmanji), /krd/ (Sorani), /<code>/ (every other language but Persian)
def lang_prefixes():
    out = {"/krd/kmr/": "kmr", "/krd/": "ckb"}
    try:
        import pro_langs
        for r in pro_langs.LANGS:
            if r[0] not in ("fa", "ckb", "kmr"):
                out[f"/{r[0]}/"] = r[0]
    except Exception:  # noqa: BLE001
        for c in ("ar", "en"):
            out[f"/{c}/"] = c
    return out


PREFIXES = lang_prefixes()


def prefix_of(path):
    best = ""
    for p in PREFIXES:
        if path.startswith(p) and len(p) > len(best):
            best = p
    return best


MARK = '<i id="{}"></i>'         # a place some link jumps to, whose own box is not kept
JUMP_RE = re.compile(r"""\shref=(["'])([^"'#\s]*)#([^"'\s]+)\1""")
IN_RE = re.compile(r'<a href="#([^"]+)">(.*?)</a>', re.S)
OUT_RE = re.compile(r'(<a href="/lite(/[^"#]*))#([^"]+)"')


# ---------------------------------------------------------------- the reader's copy of a page
class Lite(HTMLParser):
    def __init__(self, lang, base, link, jumps=frozenset()):
        super().__init__(convert_charrefs=True)
        self.lang, self.base, self.link = lang, base, link
        self.jumps = jumps       # the ids some link jumps to: only these are kept (Omid Dabbaghchi Mokri, 2026-12-25)
        self.out = []            # pieces of the result
        self.stack = []          # (tag, emitted, out index)
        self.drop = 0            # depth inside a left-out element
        self.ek = None           # inside <!--ek:header--> … of the site frame
        self.text = 0            # letters kept
        self.in_a = 0

    # an element that is hidden on the page, or a language block that is not this page's
    def _skip(self, tag, a):
        if tag in DROP:
            return True
        if "hidden" in a or a.get("aria-hidden") == "true" or "inert" in a:
            rl = a.get("data-rl") or a.get("data-l")
            if not (rl and rl == self.lang):
                return True
        st = (a.get("style") or "").replace(" ", "").lower()
        if "display:none" in st or "visibility:hidden" in st:
            return True
        rl = a.get("data-rl")
        if rl and rl != self.lang and rl in ("fa", "ckb", "en", "ar", "kmr"):
            return True
        return False

    def handle_starttag(self, tag, attrs):
        if self.ek:
            return
        if tag in VOID:
            if self.drop:
                return
            a = dict(attrs)
            if tag in VOID_KEEP:
                self.out.append(f"<{tag}>")
            elif tag == "img" and self.in_a and (a.get("alt") or "").strip():
                self.out.append(esc(a["alt"].strip()))
            return
        if self.drop:
            self.drop += 1
            return
        a = {k: (v if v is not None else "") for k, v in attrs}
        if self._skip(tag, a):
            self.drop = 1
            return
        jid = a.get("id") if a.get("id") in self.jumps else ""
        if tag in BLOCK and self._last_open_div():
            self.stack.append((tag, False, len(self.out)))      # a box straight inside a box: one is enough
            if jid:
                self.out.append(MARK.format(esc(jid)))
            return
        if tag in KEEP or tag in BLOCK:
            name = tag if tag in KEEP else "div"
            at = ""
            for k in ATTRS.get(tag, ()):
                if k in a:
                    v = a[k]
                    if k == "href":
                        v = self.link(v, self.base)
                        if v is None:
                            continue
                    at += f' {k}="{esc(v)}"' if v != "" else f" {k}"
            for k in ("lang", "dir"):
                if k in a and a[k] and a[k] != "auto":
                    at += f' {k}="{esc(a[k])}"'
            if tag == "a":
                if "href" not in at:
                    self.stack.append((tag, False, len(self.out)))
                    if jid:
                        self.out.append(MARK.format(esc(jid)))
                    return
                if (a.get("href") or "").startswith(("http://", "https://")) and "entekhab.net" not in a.get("href", "")[:30]:
                    at += ' rel="noopener"'
                self.in_a += 1
            if jid:
                at += f' id="{esc(jid)}"'
            self.stack.append((tag, True, len(self.out)))
            self.out.append(f"<{name}{at}>")
        else:
            self.stack.append((tag, False, len(self.out)))
            if jid:
                self.out.append(MARK.format(esc(jid)))

    def _last_open_div(self):
        for x in reversed(self.out):
            if x.strip():
                return x == "<div>"
        return False

    def handle_endtag(self, tag):
        if self.ek or tag in VOID:
            return
        if self.drop:
            self.drop -= 1
            return
        # find the matching open tag (browsers forgive unclosed tags; so does this)
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                break
        else:
            return
        while len(self.stack) > i:
            t, emitted, at = self.stack.pop()
            if t == "a" and emitted:
                self.in_a = max(0, self.in_a - 1)
            if not emitted:
                if t == "span" or t not in BLOCK:
                    if t in ("span", "label", "font"):
                        self.out.append(" ")
                continue
            # an element with nothing readable in it is left out
            if all(not x.strip() or x in ("<br>",) or x.startswith("<i id=") for x in self.out[at + 1:]):
                del self.out[at:]
                continue
            name = t if t in KEEP else "div"
            self.out.append(f"</{name}>" + (" " if t == "a" else ""))

    def handle_data(self, data):
        if self.ek or self.drop:
            return
        if not self.stack:
            if not data.strip():
                return
        s = re.sub(r"\s+", " ", data)
        self.text += len(s.strip())
        self.out.append(esc(s).replace("&#x27;", "'").replace("&quot;", '"'))

    def handle_comment(self, data):
        d = data.strip()
        if self.ek:
            if d == "/ek:" + self.ek:
                self.ek = None
            return
        if d.startswith("ek:") and d[3:] in EK_BLOCKS:
            self.ek = d[3:]

    def result(self):
        while self.stack:
            self.handle_endtag(self.stack[-1][0])
        s = "".join(self.out)
        s = re.sub(r"(?:<div>\s*</div>)+", "", s)
        s = re.sub(r"\s{2,}", " ", s)
        blk = r"/?(?:div|p|li|ul|ol|h[1-6]|dl|dt|dd|table|thead|tbody|tr|td|th|details|summary|blockquote|pre|hr|br)\b"
        s = re.sub(r"\s+(?=<" + blk + ")", "", s)
        s = re.sub(r"(<" + blk + r"[^>]*>)\s+", r"\1", s)
        return s.strip()


META_RE = {
    "title": re.compile(r"<title[^>]*>(.*?)</title>", re.S | re.I),
    "desc": re.compile(r'<meta\s+name="description"\s+content="([^"]*)"', re.I),
    "html": re.compile(r"<html\b([^>]*)>", re.I),
    "main": re.compile(r"<main\b", re.I),
    "body": re.compile(r"<body\b[^>]*>", re.I),
}


def attr(tag_attrs, name):
    m = re.search(r'\b' + name + r'\s*=\s*["\']([^"\']*)["\']', tag_attrs or "", re.I)
    return m.group(1) if m else ""


def content_of(doc):
    """the part of the page a reader reads: its <main>, else its <body>"""
    m = META_RE["main"].search(doc)
    if m:
        i = m.start()
        j = doc.rfind("</main>")
        return doc[i:j + 7] if j > i else doc[i:]
    b = META_RE["body"].search(doc)
    return doc[b.end():] if b else doc


class Site:
    def __init__(self, root):
        self.root = root
        self.pages = find_pages(root)
        self.ticker = self._json("data/ticker.json")
        self.made = 0
        self.bytes = 0
        self.jumps = {}          # path -> the ids other pages jump to there
        self.crossing = []       # the lite pages that carry such a jump

    def find_jumps(self):
        """which ids are jumped to on each page: read once from every page before the copies are made"""
        from urllib.parse import urljoin
        for path, rel in self.pages.items():
            try:
                with open(os.path.join(self.root, rel), encoding="utf-8", errors="replace") as f:
                    doc = f.read()
            except OSError:
                continue
            for _q, u, h in JUMP_RE.findall(doc):
                if u.startswith(SITE):
                    u = u[len(SITE):]
                if not u or u.startswith(("http:", "https:", "//")):
                    continue
                p = urljoin(path, u).partition("?")[0]
                self.jumps.setdefault(p if p.endswith(("/", ".html")) else p + "/", set()).add(html.unescape(h))

    def land(self):
        """a jump whose place did not make it into the light copy (a live tool, say) opens the page itself"""
        ids = {}
        for path in self.crossing:
            fp = os.path.join(self.root, OUT, path.lstrip("/"), "index.html")
            if not os.path.isfile(fp):
                continue
            with open(fp, encoding="utf-8") as f:
                doc = f.read()

            def sub(m):
                t = m.group(2)
                if t not in ids:
                    tp = os.path.join(self.root, OUT, t.lstrip("/"), "index.html" if t.endswith("/") else "")
                    try:
                        with open(tp.rstrip("/"), encoding="utf-8") as g:
                            ids[t] = set(re.findall(r'\bid="([^"]+)"', g.read()))
                    except OSError:
                        ids[t] = set()
                return m.group(0) if m.group(3) in ids[t] else m.group(1) + '"'

            new = OUT_RE.sub(sub, doc)
            if new != doc:
                with open(fp, "w", encoding="utf-8") as f:
                    f.write(new)

    def _json(self, rel):
        try:
            with open(os.path.join(self.root, rel), encoding="utf-8") as f:
                return json.load(f)
        except Exception:  # noqa: BLE001
            return {}

    # a link on a lite page: to the lite twin when there is one, else to the full address
    def link(self, href, base):
        href = (href or "").strip()
        if not href or href.lower().startswith(("javascript:", "data:", "vbscript:")):
            return None
        if href.startswith("#") or href.startswith(("mailto:", "tel:", "tg:")):
            return href
        if href.startswith(SITE):
            href = href[len(SITE):] or "/"
        elif href.startswith("http://entekhab.net"):
            href = href[len("http://entekhab.net"):] or "/"
        if href.startswith(("http://", "https://", "//")):
            return href
        if not href.startswith("/"):
            from urllib.parse import urljoin
            href = urljoin(base, href)
        path, _, frag = href.partition("#")
        path, _, _q = path.partition("?")
        p = path if path.endswith("/") or path.endswith(".html") else path + "/"
        if frag and (p == "/" or p in PREFIXES):
            return href                       # a section of a full home page: the lite home has its own list instead
        if p in self.pages:
            return f"/{OUT}{p}" + ("#" + frag if frag else "")
        return href

    def home_of(self, prefix):
        return f"/{OUT}{prefix or '/'}"

    def ticker_html(self, lang):
        t = self.ticker or {}
        c, g, f = t.get("c") or {}, t.get("g") or {}, t.get("fng") or {}
        parts = []
        for sym in ("BTC", "ETH"):
            x = c.get(sym) or {}
            if not x.get("p"):
                continue
            ch = float(x.get("ch") or 0)
            cls = "up" if ch >= 0 else "dn"
            parts.append(f'{sym} <span data-k="{sym}">{digits(f"${x["p"]:,.0f}", lang)}</span> '
                         f'<span class="{cls}" data-c="{sym}" dir="ltr">{digits(f"{ch:+.1f}%", lang)}</span>')
        if f.get("v") is not None:
            parts.append(f'{w("fng", ui_lang(lang))} <span data-k="fng">{digits(str(f["v"]), lang)}</span>')
        return '<span class="t" id="tk" dir="ltr">' + " · ".join(parts) + "</span>" if parts else '<span class="t" id="tk"></span>'

    def frame(self, path, lang, dirn, title, desc, body, prefix, full_href, extra_head=""):
        ul = ui_lang(lang)
        home = self.home_of(prefix)
        langs = f"/{OUT}/langs/"
        return (f'<!DOCTYPE html><html lang="{esc(lang)}" dir="{esc(dirn)}"><head><meta charset="utf-8">'
                f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
                f'<meta name="viewport" content="width=device-width,initial-scale=1">'
                f'<title>{esc(title)}</title>'
                + (f'<meta name="description" content="{esc(desc)}">' if desc else "")
                + f'<meta name="robots" content="noindex,follow"><meta name="theme-color" content="#0f1114">'
                f'<link rel="icon" href="/favicon.ico">{extra_head}<style>{CSS}</style></head><body>'
                f'<div class="h"><a href="{home}">entekhab<b>.net</b> <small>{w("lite", ul)}</small></a>'
                f'{self.ticker_html(lang)}<a href="{esc(full_href)}?lite=0">{w("full", ul)}</a></div>'
                f'<nav><a href="{home}">{w("home", ul)}</a> · <a href="{home}#s">{w("secs", ul)}</a> · <a href="{langs}">{w("langs", ul)}</a></nav>'
                f'<main><p class="n" id="au" hidden>{w("auto", ul)} <a href="{esc(full_href)}?lite=0">{w("full", ul)}</a></p>'
                f'{body}</main>'
                f'<footer><p>{w("nfa", ul)}</p><p><a href="{esc(full_href)}?lite=0">{w("full", ul)}</a> · '
                f'<a href="{langs}">{w("langs", ul)}</a> · <a href="https://t.me/Coin_Kurd" rel="noopener">Telegram</a> · © entekhab.net</p></footer>'
                f'<script src="/{OUT}/l.js?v={VER}" defer></script></body></html>')

    def make(self, path, rel):
        fp = os.path.join(self.root, rel)
        try:
            with open(fp, encoding="utf-8", errors="replace") as f:
                doc = f.read()
        except OSError:
            return None
        if is_forward(doc):
            return None
        hm = META_RE["html"].search(doc[:3000])
        ha = hm.group(1) if hm else ""
        prefix = prefix_of(path)
        lang = (attr(ha, "lang") or PREFIXES.get(prefix) or "fa").split("-")[0].lower()
        if lang == "ku":
            lang = "kmr" if prefix == "/krd/kmr/" else "ckb"
        dirn = attr(ha, "dir") or ("ltr" if lang in ("en", "kmr") else "rtl")
        tm = META_RE["title"].search(doc[:20000])
        title = html.unescape(re.sub(r"\s+", " ", tm.group(1))).strip() if tm else "entekhab.net"
        dm = META_RE["desc"].search(doc[:20000])
        desc = html.unescape(dm.group(1)).strip() if dm else ""
        part = content_of(doc)
        p = Lite(lang, path, self.link, {html.unescape(h) for _q, u, h in JUMP_RE.findall(part) if not u} | self.jumps.get(path, set()))
        try:
            p.feed(part)
            p.close()
            body = p.result()
        except Exception:  # noqa: BLE001
            body = ""
        if 'href="#' in body:
            here = set(re.findall(r'\bid="([^"]+)"', body))
            body = IN_RE.sub(lambda m: m.group(0) if m.group(1) in here else m.group(2), body)
        if OUT_RE.search(body):
            self.crossing.append(path)
        if not re.search(r"<h1\b", body):
            body = f"<h1>{esc(re.sub(r'\s*[|—]\s*entekhab\.net\s*$', '', title))}</h1>" + body
        if p.text < 300 and desc and esc(desc) not in body:
            body = body.replace("</h1>", f"</h1><p>{esc(desc)}</p>", 1)
        if p.text < 300 or APPS.match(path):
            body += (f'<p class="n">{w("tool", ui_lang(lang))} <a href="{esc(path)}?full=1">{w("open", ui_lang(lang))}</a></p>')
        return self.frame(path, lang, dirn, title, desc, body, prefix, path)

    # ------------------------------------------------------------ the lite homes and the language list
    def nav_list(self, lang, prefix):
        """the site's whole menu (scripts/chrome.py NAV) in this language, every entry to its lite twin"""
        try:
            import chrome
            nav = chrome.NAV
        except Exception:  # noqa: BLE001
            return ""
        key = lang if lang in ("fa", "ckb", "en") else "en"
        tr = {} if key == lang else self.words_of(prefix)

        def say(d):
            return tr.get(d["fa"]) or d.get(key) or d["en"]
        out = []
        for grp in nav:
            items = []
            for it in grp.get("items", []):
                href, label = it[0], say(it[2])
                target = href
                if prefix and (prefix + href.lstrip("/")) in self.pages:
                    target = prefix + href.lstrip("/")
                items.append(f'<li><a href="{esc(self.link(target, "/") or target)}">{esc(label)}</a></li>')
            if items:
                out.append(f'<h3>{esc(say(grp["t"]))}</h3><ul class="c">{"".join(items)}</ul>')
        return "".join(out)

    def words_of(self, prefix):
        """the menu's words in a language, as the full page of that language writes them: a label carries its Persian
        original in data-fa and shows the translation (scripts/lang_body.py)"""
        rel = self.pages.get(prefix or "/")
        out = {}
        if not rel:
            return out
        try:
            with open(os.path.join(self.root, rel), encoding="utf-8") as f:
                doc = f.read()
        except OSError:
            return out
        for fa, txt in re.findall(r'data-fa="([^"]*)"[^>]*>([^<]+)<', doc):
            fa, txt = html.unescape(fa).strip(), html.unescape(txt).strip()
            if fa and txt and fa not in out:
                out[fa] = txt
        return out

    def prices_block(self, lang):
        t = self.ticker or {}
        g = t.get("g") or {}
        ul = ui_lang(lang)
        rows = []
        if g.get("mcap"):
            rows.append(f'<li>{w("mcap", ul)}: <span dir="ltr">{digits(f"${g["mcap"] / 1e12:,.2f}T", lang)}</span></li>')
        if g.get("btc_d"):
            rows.append(f'<li>{w("dom", ul)}: <span dir="ltr">{digits(f"{g["btc_d"]:.1f}%", lang)}</span></li>')
        q = self._json("data/quotes.json").get("q") or {}
        for k, lab in (("GOLD", "XAU"), ("EURUSD", "EUR/USD")):
            x = q.get(k) or {}
            if x.get("p"):
                rows.append(f'<li>{lab}: <span dir="ltr">{digits(f"{x["p"]:,.{int(x.get("d", 2))}f}", lang)}</span></li>')
        return f'<h2>{w("prices", ul)}</h2><ul>{"".join(rows)}</ul>' if rows else ""

    def make_home(self, path, rel):
        """a lite home: the price box, the full home's own text, and the whole menu"""
        doc = self.make(path, rel) or ""
        if not doc:
            return None
        prefix = prefix_of(path)
        m = re.search(r'<html lang="([^"]+)"', doc)
        lang = m.group(1) if m else "fa"
        # the full home is mostly live sections; keep its headline and first paragraphs, then the menu
        i = doc.find('<main>')
        j = doc.find('</main>')
        inner = doc[i + 6:j]
        au = re.match(r'<p class="n" id="au" hidden>.*?</p>', inner, re.S)
        au = au.group(0) if au else ""
        rest = inner[len(au):]
        h1 = re.search(r"<h1\b[^>]*>.*?</h1>", rest, re.S)
        paras = [x for x in re.findall(r"<p>(?:(?!</p>).){40,600}</p>", rest, re.S) if 'href="#' not in x][:3]
        body = (au + (h1.group(0) if h1 else "") + "".join(paras) + self.prices_block(lang)
                + f'<h2 id="s">{w("secs", ui_lang(lang))}</h2>' + self.nav_list(lang, prefix))
        return doc[:i + 6] + body + doc[j:]

    def make_langs(self):
        try:
            import pro_langs
            rows = pro_langs.LANGS
        except Exception:  # noqa: BLE001
            rows = [("fa", "فارسی", "Persian"), ("ckb", "کوردی", "Kurdish (Sorani)"), ("ar", "العربية", "Arabic"), ("en", "English", "English")]
        items = []
        rows = sorted(rows, key=lambda r: r[0] != "fa")     # Persian, the site's own, first
        for r in rows:
            code, native, eng = r[0], r[1], r[2]
            pre = {"fa": "/", "ckb": "/krd/", "kmr": "/krd/kmr/"}.get(code, f"/{code}/")
            if pre not in self.pages:
                continue
            items.append(f'<li><a href="/{OUT}{pre}" lang="{esc(code)}">{esc(native)}</a> <small>{esc(eng)}</small></li>')
        body = f'<h1>{w("pick", "fa")}</h1><p dir="ltr" lang="en">{w("pick", "en")}</p><ul class="c">{"".join(items)}</ul>'
        return self.frame("/", "fa", "rtl", "زبان‌ها · Languages — entekhab.net", "", body, "", "/")

    # ------------------------------------------------------------ the full pages learn their twin
    def mark_full(self, rel):
        fp = os.path.join(self.root, rel)
        try:
            with open(fp, encoding="utf-8", errors="strict") as f:
                doc = f.read()
        except (OSError, UnicodeDecodeError):
            return
        if is_forward(doc):
            return
        new = HEAD_RE.sub("", doc)
        m = re.search(r'<meta charset="?utf-8"?\s*/?>', new[:5000], re.I)
        if m:
            new = new[:m.end()] + HEAD_JS + new[m.end():]
        else:
            h = re.search(r"<head\b[^>]*>", new[:5000], re.I)
            if not h:
                return
            new = new[:h.end()] + HEAD_JS + new[h.end():]
        if new != doc:
            with open(fp, "w", encoding="utf-8") as f:
                f.write(new)

    def write(self, path, text):
        rel = path.lstrip("/")
        if rel == "" or rel.endswith("/"):
            rel += "index.html"
        fp = os.path.join(self.root, OUT, rel)
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        with open(fp, "w", encoding="utf-8") as f:
            f.write(text)
        self.made += 1
        self.bytes += len(text.encode("utf-8"))

    def build(self):
        self.static_files()
        self.find_jumps()
        homes = {"/"} | {p for p in PREFIXES if p in self.pages}
        for path, rel in sorted(self.pages.items()):
            doc = self.make_home(path, rel) if path in homes else self.make(path, rel)
            if doc:
                self.write(path, doc)
                if not APPS.match(path):
                    self.mark_full(rel)
        self.write("/langs/", self.make_langs())
        self.land()

    # ------------------------------------------------------------ the script, the worker, the offline page
    def static_files(self):
        d = os.path.join(self.root, OUT)
        os.makedirs(d, exist_ok=True)
        for name, text in (("l.js", LITE_JS), ("sw.js", LITE_SW), ("offline.html", self.offline())):
            with open(os.path.join(d, name), "w", encoding="utf-8") as f:
                f.write(text)

    def offline(self):
        body = ("<h1>بدون اینترنت · No connection</h1><p>این صفحه هنوز روی دستگاهت ذخیره نشده؛ صفحه‌هایی که قبلاً باز کرده‌ای بدون اینترنت هم باز می‌شوند.</p>"
                "<p lang=\"ckb\">ئەم پەڕەیە هێشتا لەسەر ئامێرەکەت پاشەکەوت نەکراوە؛ ئەو پەڕانەی پێشتر کردووتەتەوە بەبێ ئینتەرنێتیش دەکرێنەوە.</p>"
                "<p lang=\"en\" dir=\"ltr\">This page is not saved on your device yet; the pages you opened before open without internet too.</p>"
                f'<p><a href="/{OUT}/">entekhab.net — {w("lite", "fa")}</a></p>')
        return self.frame("/offline/", "fa", "rtl", "بدون اینترنت — entekhab.net", "", body, "", "/")


# the one script of the lite pages: remembers the choice, explains an automatic switch, keeps the prices fresh with
# the smallest file the site has (/data/ticker.json, ~250 bytes) and starts the worker that keeps pages for reading
# without internet. Author: Omid Dabbaghchi Mokri.
LITE_JS = r"""/* entekhab.net lite — Author: Omid Dabbaghchi Mokri */
(function(){var d=document,s=location.search,h=d.documentElement,lg=h.lang||'fa',L=null;try{L=localStorage}catch(e){}
function clean(){try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}
if(/[?&]lite=1/.test(s)){try{L.setItem('ek_lite','1')}catch(e){}clean()}
if(/[?&]auto=1/.test(s)){var a=d.getElementById('au');if(a)a.hidden=false;clean()}
if('serviceWorker'in navigator)try{navigator.serviceWorker.register('/lite/sw.js',{scope:'/lite/'}).catch(function(){})}catch(e){}
var loc={fa:'fa-IR',ckb:'ar-IQ',ar:'ar-IQ'}[lg]||'en-US';
function n(v,o){try{return new Intl.NumberFormat(loc,o).format(v)}catch(e){return String(v)}}
function put(k,t){var e=d.querySelector('[data-'+k+']');if(e)e.textContent=t;return e}
function tick(j){var c=j&&j.c||{};['BTC','ETH'].forEach(function(y){var x=c[y];if(!x||!x.p)return;
put('k="'+y+'"','$'+n(x.p,{maximumFractionDigits:0}));var e=put('c="'+y+'"',(x.ch>=0?'+':'')+n(x.ch,{minimumFractionDigits:1,maximumFractionDigits:1})+'%');
if(e)e.className=x.ch>=0?'up':'dn'});if(j&&j.fng&&j.fng.v!=null)put('k="fng"',n(j.fng.v))}
function get(){if(d.hidden||!d.getElementById('tk'))return;var x=new XMLHttpRequest();x.open('GET','/data/ticker.json');x.timeout=15000;
x.onload=function(){if(x.status==200)try{tick(JSON.parse(x.responseText))}catch(e){}};x.send()}
var sd=navigator.connection&&navigator.connection.saveData;get();setInterval(get,sd?600000:120000);
addEventListener('online',get);d.addEventListener('visibilitychange',get)})();
"""

# keeps every lite page that was read, and the price file, for reading without internet; a page is taken from the
# network first, and the saved copy is shown at once if the network has not answered in 6 seconds (then refreshed).
LITE_SW = r"""/* entekhab.net lite worker — Author: Omid Dabbaghchi Mokri */
const C='ek-lite-v__V__',OFF='/lite/offline.html',MAX=300;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['/lite/',OFF,'/lite/l.js?v=__V__'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ek-lite-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function trim(){const c=await caches.open(C),k=await c.keys();for(let i=0;i<k.length-MAX;i++)await c.delete(k[i])}
function run(e,req,key,wait,fallback){
  const net=fetch(req).then(r=>{if(r.ok&&r.type==='basic'){const cp=r.clone();caches.open(C).then(c=>c.put(key,cp)).then(trim)}return r});
  e.waitUntil(net.catch(()=>{}));
  return new Promise(res=>{let done=false;const give=r=>{if(!done&&r){done=true;res(r)}};
    const t=setTimeout(()=>caches.match(key).then(give),wait);
    net.then(r=>{clearTimeout(t);give(r)}).catch(()=>caches.match(key).then(h=>h||(fallback?caches.match(fallback):null)).then(h=>{clearTimeout(t);give(h||Response.error())}))})}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
  const key=u.origin+u.pathname;
  if(r.mode==='navigate'){e.respondWith(run(e,r,key,6000,OFF));return}
  if(u.pathname==='/data/ticker.json'||u.pathname.startsWith('/lite/')){e.respondWith(run(e,r,u.pathname.startsWith('/lite/')?u.href:key,4000,null))}});
""".replace("__V__", VER)


def main(root=ROOT):
    t0 = time.time()
    s = Site(root)
    s.build()
    print(f"lite: {s.made} pages, {s.bytes / 1e6:.1f} MB, {time.time() - t0:.0f} s")
    return s


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT)
