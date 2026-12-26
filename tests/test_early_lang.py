"""A page that speaks three languages itself opens in the reader's own, without turning round under his eyes.
python3 tests/test_early_lang.py            the rule and what the builder writes
BASE=http://127.0.0.1:8080 PW=… CHROME=… node tests/test_early_lang.mjs     the pages of a built copy in a browser
Author: Omid Dabbaghchi Mokri"""
import os
import re
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
import i18n_site as I  # noqa: E402

bad = 0


def ok(c, name, x=""):
    global bad
    print(("  ok  " if c else "FAIL  ") + name + ("" if c else f"  -> {str(x)[:300]}"))
    bad += not c


def put(html, times=1):
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "index.html")
        open(p, "w", encoding="utf-8").write(html)
        for _ in range(times):
            I.inject(p)
        return open(p, encoding="utf-8").read()


def doc(script="", attr='lang="fa" dir="rtl"', body=""):
    return f'<!doctype html><html {attr}><head><meta charset="utf-8"></head><body>{body}{script}</body></html>'


for name, s in (("LANG_JS of build_pages", f"<script>{BP.LANG_JS}</script>"), ("LANG_JS of build_reality", f"<script>{BR.LANG_JS}</script>"),
                ("the tool pages' ui.js", '<script src="/assets/ui.js"></script>'), ("the market map", '<script src="/assets/mm/core.js?v=1" defer></script>'),
                ("the observatory", '<script src="/assets/obs/core.js?v=1" defer></script>'), ("the chat", '<script src="/assets/chat/chat.js?v=1" defer></script>'), ("the home page", "<script>function applyLang(){}applyLang()</script>")):
    h = put(doc(s))
    ok(h.count('id="ek-lg-h"') == 1 and h.index('id="ek-lg-h"') < h.index("</head>"), f"{name}: turned before the first paint")
    ok(put(doc(s), 3).count('id="ek-lg-h"') == 1, "   and written once, however often the builder passes")
ok('id="ek-lg-h"' not in put(doc(body="<p>مقاله</p>")), "a page in Persian only is left alone")
ok('id="ek-lg-h"' not in put(doc(f"<script>{BP.CREDIT_JS}</script>")), "a page whose last line alone has three languages is left alone")
ok('id="ek-lg-h"' not in put(doc(f"<script>{BP.LANG_JS}</script>", 'lang="en" dir="ltr" data-lp="en"')), "a copy at /en/… is left alone")

src = open(os.path.join(ROOT, "assets", "early.js"), encoding="utf-8").read()
ok("Author: Omid Dabbaghchi Mokri" in src and "</" not in I.EARLY.split("</script>")[0], "assets/early.js can stand inside a page")
ok("h.lang !== 'fa'" in I.EARLY and "ek_l" in I.EARLY and "ek_ar" in I.EARLY, "it leaves a Persian reader, a copy and the languages of assets/i18n.js alone")
ok("setTimeout(k, 1500)" in I.EARLY and "DOMContentLoaded" in I.EARLY, "hidden words come back by themselves, whatever happens to the page's script")
import build_lang_pages as LP  # noqa: E402
t = open(os.path.join(ROOT, "scripts", "build_lang_pages.py"), encoding="utf-8").read()
m = re.search(r"h = re\.sub\(r'(<script id=\"ek-lg-h\">.*?)', \"\", h, flags=re\.S\)", t)
ok(bool(m) and not re.search(m.group(1), I.EARLY.replace(I.EARLY, re.sub(m.group(1), "", I.EARLY, flags=re.S)), re.S) and re.sub(m.group(1), "", I.EARLY, flags=re.S) == "", "a language copy is made without it")
for f in ("scripts/build_pages.py", "scripts/build_reality.py", "assets/ui.js", "index.html"):
    s = open(os.path.join(ROOT, f), encoding="utf-8").read()
    ok(not re.search(r"[;{ ](?:de|H|document\.documentElement)\.dir ?= ?(?:l|lang|D|t)\b(?!;?\s*(?:/\*|if))", re.sub(r"if ?\((?:de|H)\.dir ?!== ?[\w.]+\) ?(?:de|H)\.dir ?= ?[\w.]+", "", s)), f"{f}: the direction is not written again when it is right")
print("\n" + (f"{bad} FAILED" if bad else "ALL PASS"))
sys.exit(1 if bad else 0)
