#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""A sign stays on the left of its number, and a date in its own order, in a right-to-left line: the build step (scripts/signs.py) and the
browser's copy of the rule (assets/chrome.js) agree, and labels, addresses and ranges are left alone. Run: python3 tests/test_signs.py"""
import json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import signs as S  # noqa: E402
M = "\u200e"
bad = 0


def ok(name, cond, note=""):
    global bad
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  -> {note!r}"))
    bad += not cond


CASES = {"-0.938": M + "-0.938", "تغییر +1.58٪ در روز": f"تغییر {M}+1.58٪ در روز", "−۰٫۲۱٪": M + "−۰٫۲۱٪", "(+$۴۷٫۹M)": f"({M}+$۴۷٫۹M)", "ریسک، باخت = −۱ برابر": f"ریسک، باخت = {M}−۱ برابر", "تا +۳٬۰۰۰ نفر": f"تا {M}+۳٬۰۰۰ نفر",
         "2026-12-25": M + "2026-12-25", "۱۴۰۵-۱۰-۰۴": M + "۱۴۰۵-۱۰-۰۴", "به‌روزرسانی 2026-12-25 20:38 UTC": f"به‌روزرسانی {M}2026-12-25 20:38 UTC", "مجله — 2026-W52": f"مجله — {M}2026-W52",
         "از 2026-12-18 تا 2026-12-25": f"از {M}2026-12-18 تا {M}2026-12-25", "v2026-12-25": None, "/daily/2026-12-25/": None, "12026-12-251": None, "ج-۵ و ج-۱۰": None, "GPT-5 و UTC+3": None, "5-10 درصد": None, "https://x.com/a-1": None, "کووید-۱۹": None, "الف - ۵ خبر": None, "۲۰۱۴–−۵": None, M + "-0.938": None, "بدون عدد - همین": None}
for a, b in CASES.items():
    ok(f"rule: {a}", S.fix_text(a) == (b or a), S.fix_text(a))
page = ('<!doctype html><html lang="fa" dir="rtl"><head><title>-5</title><script>var a = -5;</script></head><body><p title="-3">سود -۵٪</p><script>x(-7)</script><style>.a{margin:-4px}</style>'
        '<pre>-9</pre><textarea>-8</textarea><!-- -6 --><b class="a-1">+2.5%</b></body></html>')
new = S.fix(page)
ok("page: only the visible words change", new == page.replace("سود -۵٪", f"سود {M}-۵٪").replace(">+2.5%", f">{M}+2.5%"), new)
ok("page: a second run changes nothing", S.fix(new) == new)
ok("a page read from the left is not touched", not S.RTL.search(b'<!doctype html><html lang="en" dir="ltr">') and S.RTL.search(b'<html lang="ckb" dir="rtl">'))

js = open(os.path.join(ROOT, "assets", "chrome.js"), encoding="utf-8").read()
js = js[js.index("/* signs: a sign stays"):]
rx = re.search(r"SIGN = (new RegExp\(.*?'gu'\));", js).group(1)
dx = re.search(r"DATE = (new RegExp\(.*?'gu'\));", js).group(1)
r = subprocess.run(["node", "-e", f"const R={rx},D={dx};process.stdout.write(JSON.stringify(JSON.parse(process.argv[1]).map(t=>t.replace(R,'$1\\u200e$2').replace(D,'$1\\u200e'))))", json.dumps(list(CASES))], capture_output=True, text=True)
got = json.loads(r.stdout or "[]")
ok("the browser's rule gives the same", got == [b or a for a, b in CASES.items()], [(a, g) for (a, b), g in zip(CASES.items(), got) if g != (b or a)] or r.stderr[-300:])
print("all passed" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
