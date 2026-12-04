#!/usr/bin/env python3
"""/market/ community library: builds assets/pro/ind2.js (the maths) and assets/pro/ind2s.js (the strings) from
scripts/ind2/ — list.txt (id|name|author|licence|style, in order of popularity), partNN.js (the indicators) and
strNN.json (their descriptions in ckb, fa, ar, en, and the labels of new settings).

Each indicator is written here from its author's published method (credited in the picker with the licence); no
TradingView code is copied. The other languages of the workspace get these strings from scripts/pro_l10n.py like
the rest (English is the source). Run: python3 scripts/build_ind2.py   Test: node tests/test_ind2.js
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "scripts", "ind2")
OUT = os.environ.get("IND2_OUT") or os.path.join(ROOT, "assets", "pro")   # IND2_OUT/IND2_PARTS: build a few parts elsewhere (tests)
LANGS = ("en", "fa", "ckb", "ar")
LIC = {"M": "MPL-2.0", "C": "CC BY-NC-SA 4.0"}
OPEN = {"en": "open source", "fa": "متن‌باز", "ckb": "سەرچاوە کراوە", "ar": "مفتوح المصدر"}
CATS = ["trend", "ma", "mom", "vol", "vola", "sr", "cycle", "sig", "pat", "stat", "btc"]
# the 22 community scripts that were already on the page, with their style, merged into the order by popularity
OLD = [("sqz", "mom"), ("wt", "mom"), ("ut", "sig"), ("halft", "trend"), ("ce", "trend"), ("ssl", "trend"), ("alpha", "trend"),
       ("qqe", "mom"), ("nwe", "vola"), ("vixfix", "vola"), ("rf", "trend"), ("hull", "ma"), ("zlsma", "ma"), ("tdi", "mom"),
       ("stc", "mom"), ("kdj", "mom"), ("smi", "mom"), ("vwapb", "vola"), ("emacloud", "ma"), ("gmma", "ma"), ("srlux", "sr"), ("atrts", "trend")]


def rows():
    """list.txt (the first 300, in order), then the later batches' listNN.txt (id|name|author|licence|style|score),
    merged and ordered by their estimated popularity score (higher first; ties keep the batch order)"""
    def read(f, scored):
        out = []
        for ln in open(f, encoding="utf-8"):
            ln = ln.strip()
            if not ln or ln.startswith("#"):
                continue
            c = ln.split("|")
            i, name, author, lic, cat = c[:5]
            assert cat in CATS, (i, cat)
            assert lic in ("M", "C", "O", "B", "P"), (i, lic)
            out.append({"id": i, "name": name, "author": author, "lic": lic, "cat": cat, "score": float(c[5]) if scored else 0})
        return out
    out = read(os.path.join(SRC, "list.txt"), False)
    later = []
    for f in sorted(glob.glob(os.path.join(SRC, "list[0-9][0-9].txt"))):
        later += read(f, True)
    later = [r for _, r in sorted(enumerate(later), key=lambda t: (-t[1]["score"], t[0]))]
    return out + later


def who(r):
    """the account or person shown before the description ('' for a classic or community method)"""
    a = r["author"]
    if r["lic"] == "B":
        return "TradingView"
    if r["lic"] == "P":
        if a.startswith(("classic", "community")):
            return ""
        return re.sub(r"(?:'s?|’s?)? (?:method|rules|filter)$", "", a).strip()
    return a.split(" (")[0]


def display(r):
    if r["lic"] in ("M", "C", "O"):
        return r["name"] + " [" + who(r) + "]"
    return r["name"]


def prefix(r, lg):
    w = who(r)
    if r["lic"] in LIC:
        return w + " (" + LIC[r["lic"]] + ") · "
    if r["lic"] == "O":
        return w + " (" + OPEN[lg] + ") · "
    return (w + " · ") if w else ""


def main():
    R = rows()
    ids = [r["id"] for r in R]
    assert len(ids) == len(set(ids)), "duplicate id"
    only = [x for x in os.environ.get("IND2_PARTS", "").split(",") if x]
    pick = lambda f: not only or any(os.path.basename(f)[4:6] == o for o in only)  # noqa: E731
    parts = [f for f in sorted(glob.glob(os.path.join(SRC, "part*.js"))) if pick(f)]
    strs = {}
    for f in [f for f in sorted(glob.glob(os.path.join(SRC, "str*.json"))) if not only or os.path.basename(f)[3:5] in only]:
        for k, v in json.load(open(f, encoding="utf-8")).items():
            if k == "_p":
                strs.setdefault("_p", {}).update(v)
            else:
                strs[k] = v
    code = "".join(open(f, encoding="utf-8").read() + "\n" for f in parts)
    have = set(re.findall(r"^X2\('([a-z0-9]+)'", code, re.M))
    live = [r for r in R if r["id"] in have and r["id"] in strs]
    missing = [r["id"] for r in R if r["id"] not in have or r["id"] not in strs]
    # order: the old favourites interleaved with the new ones at the top, by popularity
    order, old = [], [o[0] for o in OLD]
    new = [r["id"] for r in live]
    for k in range(max(len(old), len(new))):
        if k < len(new):
            order.append(new[k])
        if k < len(old):
            order.append(old[k])
    cat = {r["id"]: r["cat"] for r in live}
    cat.update(dict(OLD))
    js = ("/* entekhab.net — /market/ community library: " + str(len(live)) + " of TradingView's most-used open-source indicators,\n"
          "   each written here from its author's published method (the picker credits the author and the licence; no code is copied).\n"
          "   BUILT by scripts/build_ind2.py from scripts/ind2/ — never edit by hand. Checked by tests/test_ind2.js. */\n"
          "(function (root) {\n  'use strict';\n  var P = root.PRO = root.PRO || {}, I = P.ind; if (!I || !I.X) return;\n"
          "  var L = I.lib, N = NaN, ok = L.ok, arr = L.arr;\n"
          "  function X2(id, def, f) { I.DEF[id] = def; I.X[id] = f; }\n" + code +
          "  var CAT = " + json.dumps(cat, separators=(",", ":")) + ";\n"
          "  for (var k in CAT) if (I.DEF[k]) I.COMCAT[k] = CAT[k];\n"
          "  I.COMCATS = " + json.dumps(CATS) + ";\n"
          "  var O = " + json.dumps([i for i in order], separators=(",", ":")) + ".filter(function (k) { return I.DEF[k]; });\n"
          "  I.ORDER_COM.length = 0; O.forEach(function (k) { I.ORDER_COM.push(k); });\n"
          "})(typeof window !== 'undefined' ? window : globalThis);\n")
    S = {lg: {} for lg in LANGS}
    for r in live:
        d = strs[r["id"]]
        for lg in LANGS:
            assert d.get(lg, "").strip(), (r["id"], lg)
            S[lg]["in_" + r["id"]] = display(r)
            S[lg]["ind_" + r["id"]] = prefix(r, lg) + d[lg].strip()
    for k, d in strs.get("_p", {}).items():
        for lg in LANGS:
            S[lg]["p_" + k] = d[lg]
    for lg in LANGS:
        S[lg]["ccat_all"] = {"en": "All", "fa": "همه", "ckb": "هەموو", "ar": "الكل"}[lg]
    CN = {"trend": ("Trend", "روند", "ترێند", "الاتجاه"), "ma": ("Moving averages", "میانگین‌های متحرک", "تێکڕای جووڵاو", "المتوسطات المتحركة"),
          "mom": ("Momentum", "مومنتوم", "مۆمێنتەم", "الزخم"), "vol": ("Volume", "حجم", "قەبارە", "الحجم"),
          "vola": ("Volatility & bands", "نوسان و باندها", "هەڵبەزودابەز و باندەکان", "التقلب والنطاقات"),
          "sr": ("Levels & structure", "سطوح و ساختار", "ئاستەکان و پێکهاتە", "المستويات والبنية"),
          "cycle": ("Cycles (Ehlers)", "سیکل‌ها (اهلرز)", "سووڕەکان (ئێلەرز)", "الدورات (إيلرز)"),
          "sig": ("Buy/sell signals", "سیگنال خرید و فروش", "ئاماژەی کڕین و فرۆشتن", "إشارات الشراء والبيع"),
          "pat": ("Candle patterns", "الگوهای کندلی", "شێوازی مۆمەکان", "أنماط الشموع"),
          "stat": ("Statistics", "آماری", "ئاماری", "إحصائية"), "btc": ("Bitcoin cycle", "چرخهٔ بیت‌کوین", "سووڕی بیتکۆین", "دورة البيتكوين")}
    for c, t in CN.items():
        for lg, v in zip(LANGS, t):
            S[lg]["ccat_" + c] = v
    sj = json.dumps(S, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    strings = ("/* entekhab.net — /market/ community library strings (ckb, fa, ar, en). BUILT by scripts/build_ind2.py — never edit by hand. */\n"
               "(function () { var P = window.PRO = window.PRO || {}, S = P.STR = P.STR || {}, A = " + sj + ";\n"
               "  for (var lg in A) { var d = S[lg] = S[lg] || {}; for (var k in A[lg]) d[k] = A[lg][k]; } })();\n")
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, "ind2.js"), "w", encoding="utf-8").write(js)
    open(os.path.join(OUT, "ind2s.js"), "w", encoding="utf-8").write(strings)
    print(f"ind2: {len(live)} indicators built" + (f"; not built yet: {len(missing)} ({' '.join(missing[:20])}…)" if missing else ""))


if __name__ == "__main__":
    main()
