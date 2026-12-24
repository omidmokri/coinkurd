#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Persian and Arabic words in the Sorani: what is put right, what is reported, what is left alone, and the round
with the translator (a stand-in for Gemini, no network). Run: python3 tests/test_ckb_words.py"""
import datetime
import glob
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import ckb_words as K  # noqa: E402
import owner_l10n as O  # noqa: E402

bad = 0


def ok(name, cond, info=""):
    global bad
    bad += not cond
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  {info}"))


for a, b in [("دابەزینی 2.59 درصد لە", "دابەزینی 2.59% لە"), ("31 درصدی", "31%ی"), ("٤.٠٥ درصد.", "٤.٠٥%."),
             ("شاخصەکانی پشک", "پێوەرەکانی پشک"), ("بۆ هر مامەڵەیەک", "بۆ هەر مامەڵەیەک"), ("ڕێژەی سودی", "ڕێژەی سوودی"),
             ("بازاردا", "بازاڕدا"), ("سیاستەی نەقدی", "سیاسەتی نەقدی"), ("بەرزوبوونه\u200cوه\u200cی", "بەرزوبوونەوەی"),
             ("بكرێت", "بکرێت"), ("ئیثێریۆم", "ئیتریۆم"), ("کڕین و فروش", "کڕین و فرۆشتن"), ("تەنک\u200cتر", "تەنکتر")]:
    ok("fix " + a, K.fix(a) == b, K.fix(a))
    ok("clean " + b, K.fix(b) == b and not K.foreign(b), (K.fix(b), K.foreign(b)))
for w in ["نرخی دارایی", "زیانی بازرگانی", "شکستی بانکی", "کۆپی\u200cترەیدینگ", "بەبێ کە لە بە", "پیشە", "کردە ئامانج", "سوودانی",
          "ئومێد دەباغچی مکری", "کانوونی دووەم", "باقی ساڵ", "هەژماری جاری"]:
    ok("Sorani stays " + w, K.fix(w) == w and not K.foreign(w), (K.fix(w), K.foreign(w)))
for w in ["نوسانی", "ضریبی", "چنین", "ناگهانیی", "هزینە", "می\u200cکند", "هفتهٔ", "فلزاتە", "صرافییەکان", "ژانویە"]:
    ok("reported " + w, K.foreign(K.fix("ئەمە " + w + " دەکات")) == [w], K.foreign(K.fix("ئەمە " + w + " دەکات")))

old = "بەشی نوسانی نرخ 12.5% بۆ BTC {Q7}"
ok("a clean rewrite is taken", O.mend_ok(old, "بەشی هەڵبەزودابەزی نرخ 12.5% بۆ BTC {Q7}"))
for name, new in [("a changed number", "بەشی هەڵبەزودابەزی نرخ 12% بۆ BTC {Q7}"), ("a lost quote", "بەشی هەڵبەزودابەزی نرخ 12.5% بۆ BTC"),
                  ("a changed ticker", "بەشی هەڵبەزودابەزی نرخ 12.5% بۆ ETH {Q7}"), ("a word still foreign", old),
                  ("a sentence cut short", "12.5% BTC {Q7}"), ("nothing", None)]:
    ok("refused: " + name, not O.mend_ok(old, new))


class Pool:                                               # answers like Gemini would; the second article's word it never gets
    calls = 0

    def ask(self, key, prompt, n):
        Pool.calls += 1
        items = json.loads(prompt.split("Items:\n", 1)[1])
        return {k: v["ckb"].replace("نوسانی", "هەڵبەزودابەزی") for k, v in items.items()}


quote = "بازاڕ لە بێدەنگیدا فێرت دەکات و لە هەراوهۆریادا تاقیت دەکاتەوە"
with tempfile.TemporaryDirectory() as d:
    def art(word):
        t = lambda x: {"title": x, "dek": "b", "sections": [{"h": "h", "t": [x + " 5%"]}], "checklist": [], "mistakes": [], "terms": []}
        p = os.path.join(d, "x.json")
        json.dump({"text": {"fa": t("نوسان"), "ckb": t(f"{word} «{quote}» هر")}}, open(p, "w"), ensure_ascii=False)
        return p
    q = {"ckb": {7: quote}, "fa": {}}
    p = art("نوسانی")
    ok("the article needs it", O.needs_mend(json.load(open(p)), q))
    ok("mended", O.mend_article(Pool(), "", p, q) is None)
    a = json.load(open(p))
    ok("the text is clean and the quote is his own", a["text"]["ckb"]["title"] == f"هەڵبەزودابەزی «{quote}» هەر", a["text"]["ckb"])
    ok("nothing left to do", not O.needs_mend(a, q))
    p = art("ضریبی")
    for i in range(O.MEND_ROUNDS):
        O.mend_article(Pool(), "", p, q)
    ok("a word that never comes right stops after its rounds", not O.needs_mend(json.load(open(p)), q))

now = datetime.datetime.now(datetime.timezone.utc).isoformat()
quotes = O.quote_files().get("ckb") or {}
left = {}
for p in glob.glob(os.path.join(ROOT, "data", "articles", "2*.json")) + glob.glob(os.path.join(ROOT, "data", "articles", "a0*.json")):
    a = json.load(open(p, encoding="utf-8"))
    t = (a.get("text") or {}).get("ckb")
    if t and str(a.get("publish_at") or "0") < "2026-12-24T13:00":
        f = [w for x in O.held_strings(t, quotes)[0] for w in K.foreign(x)]
        if f:
            left[os.path.basename(p)[:20]] = f
ok("the articles published by Dec 24 are clean", not left, left)
print("ALL PASSED" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
