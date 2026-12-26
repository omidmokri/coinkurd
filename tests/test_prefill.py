#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri. Run: python3 tests/test_prefill.py
import os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import prefill as P  # noqa: E402

T = "I={fa:{h1:'ابزارهای <b>بازار</b>',go:'محاسبه'},ckb:{h1:'ئامرازەکانی <b>بازاڕ</b>',go:'ژماردن'},en:{h1:'Market <b>tools</b>',go:'Compute'}};"
DOC = ('<html><body><h1 data-t="h1"></h1><button type="button" id="go" data-t="go"></button><p data-t="nokey"></p><i data-t="go">متن خودش</i>'
       "<script>" + T + "x.innerHTML='<b data-t=\"go\"></b>'</script></body></html>")
bad = 0


def ok(name, cond, extra=""):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  {extra}"))


with tempfile.TemporaryDirectory() as d:
    new, n, miss = P.fill(DOC, d, d)
    ok("the heading and the button have their words", '<h1 data-t="h1">ابزارهای <b>بازار</b></h1>' in new and 'data-t="go">محاسبه</button>' in new, new)
    ok("two were written, one key was not found", n == 2 and miss == ["nokey"], (n, miss))
    ok("a label that has words keeps them", ">متن خودش</i>" in new)
    ok("nothing inside a script is touched", "x.innerHTML='<b data-t=\"go\"></b>'" in new)
    ok("a second run changes nothing", P.fill(new, d, d)[0] == new)
    os.makedirs(os.path.join(d, "a"))
    open(os.path.join(d, "a", "a.js"), "w", encoding="utf-8").write(T)
    new, n, miss = P.fill('<p data-t="go"></p><script src="a.js?v=2"></script>', os.path.join(d, "a"), d)
    ok("a table in the page's own script file is read too", n == 1 and "محاسبه" in new, new)
    new, n, _ = P.fill('<p data-t="go"></p><script src="../../etc/x.js"></script>', os.path.join(d, "a"), d)
    ok("a script outside the site is never opened", n == 0)
me = open(os.path.join(P.ROOT, "me", "index.html"), encoding="utf-8").read()
import bot_quotes as Q  # noqa: E402
for now in (0, 86400 * 813 + 5, 86400 * 20813 + 86399, 86400 * 999):
    new, k = P.quote(me, os.path.join(P.ROOT, "me"), now=now)
    i = int(now // 86400) % 1000
    ok(f"day {now // 86400}: the line of the day stands in /me/ in three languages, the bot's own number",
       k == 1 and f'id="mnQ" data-qn="{i + 1}"' in new and all(f'<div data-rl="{lg}"' in new and Q.e(" ".join(Q.get(lg, i)[0]["t"].split())) in new for lg in ("fa", "ckb", "en")))
ok("only the Persian one is open, assets/early.js opens the reader's own", '<div data-rl="fa"><small>' in new and '<div data-rl="ckb" hidden>' in new and '<div data-rl="en" hidden>' in new)
ok("a second run changes nothing", P.quote(new, os.path.join(P.ROOT, "me")) == (new, 0))
ok("a page without the place stays as it is", P.quote(DOC, P.ROOT) == (DOC, 0))
js = open(os.path.join(P.ROOT, "me", "mine.js"), encoding="utf-8").read()
ok("me/mine.js keeps the line while it is today's", "getAttribute('data-qn') === day() % 1000 + 1" in js and "864e5" in js)
got = {os.path.relpath(p, P.ROOT): P.fill(open(p, encoding="utf-8").read(), os.path.dirname(p)) for p in P.pages(P.ROOT)}
need = sum(n + len(m) for _, n, m in got.values()); left = sum(len(m) for _, n, m in got.values())
ok("the site's own pages: nearly every label finds its text", need == 0 or left <= need * .03, (need, left, {k: v[2] for k, v in got.items() if v[2]}))
print(f"labels {need}, without a text {left}")
print("all passed" if not bad else f"{bad} failed")
sys.exit(1 if bad else 0)
