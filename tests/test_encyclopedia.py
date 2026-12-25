#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""The encyclopedia's term pages stand on their own: the formula is drawn into the page (scripts/encyclopedia_math.mjs), nothing
is fetched from another host, every page names itself and its two translations, and every link to another term leads somewhere.
Run: python3 tests/test_encyclopedia.py"""
import glob, hashlib, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.join(ROOT, "encyclopedia", "t")
KX = os.path.join(ROOT, "assets", "vendor", "katex")
SITE = "https://entekhab.net"
bad = 0


def ok(name, cond, note=""):
    global bad
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  -> {str(note)[:300]}"))
    bad += not cond


r = subprocess.run(["node", os.path.join(ROOT, "scripts", "encyclopedia_math.mjs"), "--check"], capture_output=True, text=True)
ok("every formula is drawn into its page and up to date", r.returncode == 0, r.stdout + r.stderr)

names = {lg: {os.path.basename(p) for p in glob.glob(os.path.join(T, lg, "*.html"))} for lg in ("fa", "en", "krd")}
ok("the three languages have the same terms", names["fa"] == names["en"] == names["krd"] and len(names["fa"]) > 400, {k: len(v) for k, v in names.items()})
outside, lost, h1, canon, alts, raw, syms = [], [], [], [], [], [], []
for lg, ps in names.items():
    for p in ps:
        doc = open(os.path.join(T, lg, p), encoding="utf-8").read()
        me = f"{lg}/{p}"
        head = doc[:doc.find("</head>")]
        outside += [(me, u) for u in re.findall(r'<(?:script|link rel="stylesheet"|link rel="preload"|img|iframe)[^>]*?(?:src|href)="(https?://[^"]+)"', doc) if not u.startswith(SITE)]
        if len(re.findall(r"<h1[ >]", doc)) != 1:
            h1.append(me)
        if f'<link rel="canonical" href="{SITE}/encyclopedia/t/{me}">' not in head:
            canon.append(me)
        if len(re.findall(r'<link rel="alternate" hreflang="', head)) < 3:
            alts.append(me)
        for u in re.findall(r'href="((?:/encyclopedia/t/|\.\./|\./)?[\w./-]*\.html)(?:#[^"]*)?"', doc):
            f = os.path.normpath(os.path.join(ROOT, u.lstrip("/")) if u.startswith("/") else os.path.join(T, lg, u))
            if not os.path.exists(f):
                lost.append((me, u))
        for m in re.finditer(r'<(\w+)\b[^>]*\sdata-tex="[^"]*"[^>]*>(.{0,40})', doc):
            if "katex" not in m.group(2):
                raw.append(me)
        syms += [(me, x) for x in re.findall(r'<td class="mono">([^<]*)</td>', doc) if re.search(r"[\\_^{}]", x)]
ok("nothing on a term page comes from another host", not outside, outside[:3])
ok("one heading per page", not h1, h1[:5])
ok("every page names its own address", not canon, canon[:5])
ok("every page names its translations", not alts, alts[:5])
ok("every link to a term leads to a page", not lost, (len(lost), lost[:5]))
ok("no formula is left as raw TeX", not raw, raw[:5])
ok("no symbol of a table is left as raw TeX", not syms, syms[:5])

css = open(os.path.join(KX, "katex.min.css"), encoding="utf-8").read()
fonts = set(re.findall(r"url\(([^)]+)\)", css))
ok("KaTeX's fonts are all here and are this site's own", fonts and all(not f.startswith("http") and os.path.exists(os.path.join(KX, f)) for f in fonts), sorted(fonts)[:4])
ok("KaTeX's licence travels with it", os.path.exists(os.path.join(KX, "LICENSE")))
# the file as npm publishes it (katex 0.19.2): a changed byte here would run on every page with a formula
want = "62d7d9928cba5980233b031e2c540b44ee31d2dc98bd85541773ea9bf7c55554"
got = hashlib.sha256(open(os.path.join(KX, "katex.min.js"), "rb").read()).hexdigest()
ok("KaTeX's script is the published one, untouched", got == want, got)
print("all passed" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
