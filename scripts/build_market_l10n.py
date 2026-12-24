#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""
/market/ in 43 more languages: one page per language at /market/<code>/, and the string pack each one loads.

Run after the other page builders and the Arabic step (scripts/i18n_ar.py), before the search/SEO steps, in both
workflows (update.yml, pages.yml). It writes, from market/index.html as built and the translation cache
data/pro_l10n/<code>.json (scripts/pro_l10n.py):

  assets/pro/l10n/<code>.js   the workspace's strings in that language, only the ones whose English has not changed
                              since they were translated (P.tr shows English for the rest);
  market/<code>/index.html    the same workspace, opened in that language: <html lang/dir data-pro-lang>, its own
                              title, description, heading and "what this workspace has" text, canonical address and
                              hreflang links to every language that is ready; the shared header and footer in the
                              language too (own_chrome), in English where a label has no translation; no Arabic layer (ar.js) on these pages;
  market/ckb|ar|en/index.html the same workspace in the site's own languages, each at an address of its own with its own
                              title and description (2026-12-24; until then they only sent to /market/, whose title is
                              Persian, so nobody searching in English, Arabic or Kurdish could find it). The hand-written
                              text of /market/ is used as it is; scripts/krd_paths.py moves ckb to /market/krd/;
  market/fa/                  a small page that sends to /market/, the Persian original;
  the hreflang links of /market/ and the sitemap entries of the ready languages.

A language is "ready" for search engines when its page text is translated; until then its page works, in English
where needed, but says noindex and stays out of the sitemap and the hreflang links.

Both outputs are built, never committed (.gitignore). Run: python3 scripts/build_market_l10n.py [root]
Test: python3 tests/test_market_l10n.py
"""
import hashlib
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pro_l10n  # noqa: E402
import pro_langs  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://entekhab.net"
ALT_RE = re.compile(r"<!--pm:alt-->.*?<!--/pm:alt-->|<!--pm:alt-->", re.S)


def esc(s):
    return html.escape(s or "", quote=True)


def sj(o):
    return json.dumps(o, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def pack_js(code, strings, total):
    r = pro_langs.BY[code]
    body = json.dumps(strings, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    return ("/* entekhab.net — /market/ strings in " + r["english"] + " (" + code + "), machine-translated from English by "
            "scripts/pro_l10n.py and checked (placeholders, names, script): " + str(len(strings)) + " of " + str(total) +
            "; the rest show in English. Built by scripts/build_market_l10n.py — never edit by hand. */\n"
            "(function(){var P=window.PRO=window.PRO||{};(P.STR=P.STR||{})[" + json.dumps(code) + "]=" + body + ";})();\n")


def alternates(ready, own=()):
    """hreflang links: /market/ (Persian), the site's own other languages, and every language whose page text is in"""
    out = ['<link rel="alternate" hreflang="x-default" href="' + SITE + '/market/">',
           '<link rel="alternate" hreflang="fa" href="' + SITE + '/market/">']
    for code in own:
        out.append('<link rel="alternate" hreflang="' + pro_langs.BY[code]["hreflang"] + '" href="' + SITE + '/market/' + code + '/">')
    for code in pro_langs.NEW:
        if code in ready:
            out.append('<link rel="alternate" hreflang="' + pro_langs.BY[code]["hreflang"] + '" href="' + SITE + '/market/' + code + '/">')
    return "<!--pm:alt-->" + "".join(out) + "<!--/pm:alt-->"


def english_chrome(doc):
    """the shared header and footer as the English site shows them (chrome.js relabels them the same way at load)"""
    doc = re.sub(r'(<(\w+) class="ek-i[^"]*" data-fa="[^"]*" data-ckb="[^"]*" data-en="([^"]*)"[^>]*>)[^<]*(</\2>)',
                 lambda m: m.group(1) + m.group(3) + m.group(4), doc)
    doc = re.sub(r'aria-label="[^"]*" title="[^"]*"( data-afa="[^"]*" data-ackb="[^"]*" data-aen="([^"]*)")', r'aria-label="\2" title="\2"\1', doc)
    for i in ("ekh", "ekf", "ekb"):
        doc = doc.replace('id="' + i + '" role="banner" data-lang="fa"', 'id="' + i + '" role="banner" data-lang="en"')
        doc = re.sub(r'(id="' + i + r'"[^>]*?)data-lang="fa"', r'\1data-lang="en"', doc)
    doc = doc.replace('class="ek-skip" href="#ek-main">پرش به محتوا<', 'class="ek-skip" href="#ek-main">Skip to content<')
    return doc


CHROME_RE = re.compile(r"(<!--ek:(header|footer|bottom)-->)(.*?)(<!--/ek:\2-->)", re.S)


def own_chrome(doc, code, root):
    """the shared menu and footer in the page's language, with its links to the pages of that language: the site's own
    dictionary (built by scripts/i18n_site.py), as on the other pages (scripts/lang_body.py). What has no translation
    stays English"""
    import build_lang_pages as LP
    m = LP.lang_body.load(root, code, LP.MARKET)
    if not m:
        return doc
    D = LP.lang_body.Dict(m)
    core = {p for p in LP.CORE if os.path.isfile(LP.src_file(root, p))}
    rtl = pro_langs.BY[code]["dir"] == "rtl"
    return CHROME_RE.sub(lambda x: x.group(1) + LP.relink(LP.lang_body.body(x.group(3), code, D, rtl=rtl)[0], code, core) + x.group(4), doc)


def about_html(code, tr, en_section):
    """the English "what this workspace has" section with each block in the language (English where not translated)"""
    def rep(m):
        t = re.sub(r"\s+", " ", m.group(2)).strip()
        return "<" + m.group(1) + ">" + tr.get("about." + pro_l10n.h(t), t) + "</" + m.group(1) + ">"
    return re.sub(r"<(h2|li|p|dt|dd)>(.*?)</\1>", rep, en_section, flags=re.S)


# what a search result shows for the workspace in the site's own languages (/market/ itself has the Persian)
OWN_SEO = {
    "en": {"title": "Live crypto charts, multi-chart and alerts",
           "desc": "Live crypto charts, free and without an account: every Binance coin, up to 16 charts, 17 chart types, "
                   "900+ indicators, replay, price alerts.",
           "ogt": "Entekhab live market — the crypto analysis desk",
           "ogd": "Every Binance coin and Iran's market in toman: up to 16 charts, 17 chart types, 900+ indicators, replay, "
                  "alerts and the economic calendar — in 66 languages and your own currency.",
           "app": "Entekhab live market", "noscript": "This workspace needs JavaScript."},
    "ckb": {"title": "بازاڕی زیندوو: چەند چارت و ئاگاداریی نرخ",
            "desc": "چارتی زیندووی کریپتۆ، بێ بەرامبەر و بێ تۆمارکردن: هەموو کۆینەکانی بایننس، تا ١٦ چارت پێکەوە، ١٧ جۆری چارت، "
                    "زیاتر لە ٩٠٠ ئیندیکاتۆر و ئاگاداریی نرخ.",
            "ogt": "بازاڕی زیندووی ئینتیخاب — مێزی شیکاریی کریپتۆ",
            "ogd": "هەموو کۆینەکانی بایننس و بازاڕی ئێران بە تمەن: تا ١٦ چارت پێکەوە، ١٧ جۆری چارت، زیاتر لە ٩٠٠ ئیندیکاتۆر، "
                   "دووبارە پەخش، ئاگادارکەرەوە و ڕۆژژمێری ئابووری.",
            "app": "بازاڕی زیندووی ئینتیخاب", "noscript": "ئەم مێزە بە جاڤاسکریپت کار دەکات."},
    "ar": {"title": "السوق المباشر: رسوم متعددة وتنبيهات الأسعار",
           "desc": "رسوم بيانية مباشرة للعملات الرقمية، مجانًا وبلا تسجيل: كل عملات Binance، حتى 16 رسمًا معًا، 17 نوعًا من الرسوم، "
                   "أكثر من 900 مؤشر وتنبيهات الأسعار.",
           "ogt": "السوق المباشر من انتخاب — منصة تحليل العملات الرقمية",
           "ogd": "كل عملات Binance وسوق إيران بالتومان: حتى 16 رسمًا معًا، 17 نوعًا من الرسوم، أكثر من 900 مؤشر، إعادة التشغيل، "
                  "التنبيهات والتقويم الاقتصادي.",
           "app": "السوق المباشر من انتخاب", "noscript": "تحتاج هذه المنصة إلى JavaScript."},
}
# a world language remembered by the workspace would send the reader's next visit to /market/ away from the one just opened
OWN_HEAD = '<script id="pm-own">try{localStorage.removeItem("ek_pro_lang")}catch(e){}</script>'


def own_page(tpl, code, root=ROOT):
    """/market/<ckb|ar|en>/: /market/ as built, opened in that language. The page copy step of the other main pages
    (scripts/build_lang_pages.py) does the work: language keys, language switch, head, menu, the visible text blocks"""
    import build_lang_pages as LP
    x = OWN_SEO[code]
    r = pro_langs.BY[code]
    url = SITE + "/market/" + code + "/"
    doc = re.sub(r'<script id="pm-lang-go">.*?</script>', "", tpl, count=1, flags=re.S)
    core = {p for p in LP.CORE if os.path.isfile(LP.src_file(root, p))}
    D = LP.body_dicts(root, code, {LP.MARKET: doc})
    doc, _st = LP.copy_page(doc, code, LP.MARKET, x["title"] + " | entekhab.net", x["desc"], {code}, (), core, D=D)
    doc = LP.MARK_RE.sub("", doc)
    doc = re.sub(r'<meta property="og:title" content="[^"]*">', lambda m: '<meta property="og:title" content="' + esc(x["ogt"]) + '">', doc, count=1)
    doc = re.sub(r'<meta property="og:description" content="[^"]*">', lambda m: '<meta property="og:description" content="' + esc(x["ogd"]) + '">', doc, count=1)
    ld, crumbs = structured(x["app"], x["desc"], re.sub("<[^>]+>", "", own_h1(tpl, code)), url, r["hreflang"])
    doc = LD_RE.sub(lambda m: ld + crumbs, doc, count=1)
    doc = re.sub(r"<noscript><p class=\"pm-about\">.*?</p></noscript>", '<noscript><p class="pm-about">' + esc(x["noscript"]) + "</p></noscript>", doc, count=1, flags=re.S)
    return doc.replace("</title>", "</title>" + OWN_HEAD, 1)


def own_h1(tpl, code):
    m = re.search(r'<h1>.*?<span data-lang="' + code + r'"[^>]*>(.*?)</span>', tpl, re.S)
    return m.group(1) if m else OWN_SEO[code]["app"]


LD_RE = re.compile(r'<script type="application/ld\+json">\{"@context":"https://schema.org","@type":"WebApplication".*?</script>', re.S)


def structured(app, desc, h1, url, hl):
    """the WebApplication and the breadcrumb trail of one language's page"""
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": app, "url": url,
          "applicationCategory": "FinanceApplication", "operatingSystem": "Any (web browser)", "inLanguage": hl,
          "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
          "publisher": {"@type": "Organization", "name": "Entekhab (entekhab.net)", "url": SITE}, "description": desc}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "entekhab.net", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": h1, "item": url}]}
    return tuple('<script type="application/ld+json">' + sj(o) + "</script>" for o in (ld, crumbs))


def page(tpl, code, tr, src, ready, pack_src, own=()):
    r = pro_langs.BY[code]
    hl, dirn, url = r["hreflang"], r["dir"], SITE + "/market/" + code + "/"
    T = lambda k: tr.get(k, src[k])  # noqa: E731
    doc = tpl
    doc = re.sub(r"<html[^>]*>", '<html lang="' + hl + '" dir="' + dirn + '" data-pro-lang="' + code + '" data-noar="1">', doc, count=1)
    doc = re.sub(r'<script id="pm-lang-go">.*?</script>', "", doc, count=1, flags=re.S)
    doc = re.sub(r'<script id="ek-ar-h">.*?</script><style id="ek-ar-s">.*?</style>', "", doc, flags=re.S)
    doc = re.sub(r'<script src="/assets/ar\.js\?v=\w+" defer></script>', "", doc)
    title = T("seo.title") + " | entekhab.net"
    doc = re.sub(r"<title>.*?</title>", "<title>" + esc(title) + "</title>", doc, count=1, flags=re.S)
    doc = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + esc(T("seo.desc")) + '">', doc, count=1)
    doc = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="' + url + '">', doc, count=1)
    doc = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="' + esc(T("seo.ogt")) + '">', doc, count=1)
    doc = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="' + esc(T("seo.ogd")) + '">', doc, count=1)
    doc = re.sub(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="' + url + '">', doc, count=1)
    ld, crumbs = structured(T("seo.app"), T("seo.desc"), T("seo.h1"), url, hl)
    doc = LD_RE.sub(lambda m: ld + crumbs, doc, count=1)
    extra = "" if code in ready else '<meta name="robots" content="noindex,follow">'
    doc = ALT_RE.sub(lambda m: alternates(ready, own) + extra, doc, count=1)
    doc = doc.replace("<!--pm:pack-->", '<script src="' + pack_src + '" defer></script>', 1)
    # the heading and the line under it: this language visible, the others hidden
    head = re.search(r'<div class="pm-head">.*?</div>', doc, re.S)
    if head:
        blk = head.group(0).replace('<span data-lang="fa">', '<span data-lang="fa" hidden>')
        blk = re.sub(r"(<h1>.*?)(</h1>)", lambda m: m.group(1) + '<span data-lang="' + code + '">' + T("seo.h1") + "</span>" + m.group(2), blk, count=1, flags=re.S)
        blk = re.sub(r"(<p>.*?)(</p>)", lambda m: m.group(1) + '<span data-lang="' + code + '">' + T("seo.sub") + "</span>" + m.group(2), blk, count=1, flags=re.S)
        doc = doc[:head.start()] + blk + doc[head.end():]
    doc = re.sub(r"<noscript><p class=\"pm-about\">.*?</p></noscript>", '<noscript><p class="pm-about">' + esc(T("seo.noscript")) + "</p></noscript>", doc, count=1, flags=re.S)
    doc = doc.replace('<section class="pm-about" data-lang="fa">', '<section class="pm-about" data-lang="fa" hidden>', 1)
    en = re.search(r'<section class="pm-about" data-lang="en"[^>]*>(.*?)</section>', doc, re.S)
    if en:
        mine = '\n  <section class="pm-about" data-lang="' + code + '" lang="' + hl + '" dir="' + dirn + '">' + about_html(code, tr, en.group(1)) + "</section>"
        doc = doc[:en.end()] + mine + doc[en.end():]
    return english_chrome(doc)


STUB = ('<!DOCTYPE html><html lang="{hl}"><head><meta charset="UTF-8"><title>entekhab.net</title>'
        '<meta name="robots" content="noindex"><link rel="canonical" href="' + SITE + '/market/">'
        '<meta http-equiv="refresh" content="0;url=/market/?lang={code}">'
        '<script>location.replace("/market/?lang={code}"+location.hash)</script></head>'
        '<body><a href="/market/?lang={code}">entekhab.net/market/</a></body></html>\n')


def add_to_sitemap(root, urls):
    sm = os.path.join(root, "sitemap.xml")
    if not os.path.exists(sm) or not urls:
        return 0
    txt = open(sm, encoding="utf-8").read()
    add = "".join("<url><loc>" + esc(u) + "</loc></url>" for u in urls if "<loc>" + esc(u) + "</loc>" not in txt)
    if add:
        open(sm, "w", encoding="utf-8").write(txt.replace("</urlset>", add + "</urlset>"))
    return add.count("<url>")


def build(root=ROOT, cache_dir=None):
    tpl_path = os.path.join(root, "market", "index.html")
    tpl = open(tpl_path, encoding="utf-8").read()
    if cache_dir:
        pro_l10n.CACHE = cache_dir
    src = pro_l10n.sources(tpl)
    ui = pro_l10n.ui_strings()
    seo_keys = [k for k in src if k.startswith("seo.") or k.startswith("about.")]
    ready, made = [], []
    trs = {}
    for code in pro_langs.NEW:
        tr = pro_l10n.current(src, pro_l10n.load(code))
        trs[code] = tr
        if all(k in tr for k in seo_keys):
            ready.append(code)
    own = {}                                    # the site's own languages: a page that fails leaves the forward it had
    for code in OWN_SEO:
        try:
            own[code] = own_page(tpl, code, root)
        except Exception as x:  # noqa: BLE001
            print(f"::warning::/market/{code}/ was not built, it forwards to /market/ instead: {x!r}")
    os.makedirs(os.path.join(root, "assets", "pro", "l10n"), exist_ok=True)
    for code in pro_langs.NEW:
        tr = trs[code]
        strings = {k: v for k, v in tr.items() if k in ui}
        js = pack_js(code, strings, len(ui))
        with open(os.path.join(root, "assets", "pro", "l10n", code + ".js"), "w", encoding="utf-8") as f:
            f.write(js)
        ver = hashlib.sha1(js.encode("utf-8")).hexdigest()[:8]
        doc = page(tpl, code, tr, src, ready, "/assets/pro/l10n/" + code + ".js?v=" + ver, own)
        try:
            doc = own_chrome(doc, code, root)
        except Exception as x:  # noqa: BLE001
            print(f"::warning::/market/{code}/ keeps the English menu: {x!r}")
        d = os.path.join(root, "market", code)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(doc)
        made.append(code)
    for code in pro_langs.SITE:
        d = os.path.join(root, "market", code)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(ALT_RE.sub(lambda m: alternates(ready, own), own[code], count=1) if code in own
                    else STUB.format(code=code, hl=pro_langs.BY[code]["hreflang"]))
    # /market/ itself: hreflang links to every ready language
    new_tpl = ALT_RE.sub(lambda m: alternates(ready, own), tpl, count=1)
    if new_tpl != tpl:
        with open(tpl_path, "w", encoding="utf-8") as f:
            f.write(new_tpl)
    n = add_to_sitemap(root, [SITE + "/market/" + c + "/" for c in [*own, *ready]])
    return {"pages": len(made), "ready": ready, "own": sorted(own), "sitemap_added": n,
            "strings": {c: len([k for k in trs[c] if k in ui]) for c in pro_langs.NEW}, "total": len(ui)}


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else ROOT
    r = build(root, cache_dir=os.environ.get("PRO_L10N_CACHE") or None)      # (tests point PRO_L10N_CACHE at a fake cache)
    full = sum(1 for c, n in r["strings"].items() if n == r["total"])
    print(f"market languages: {r['pages']} pages, {len(r['ready'])} ready for search engines, {len(r['own'])} of the site's own, {full} fully translated, "
          f"{r['sitemap_added']} added to the sitemap")


if __name__ == "__main__":
    main()
