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
got = {os.path.relpath(p, P.ROOT): P.fill(open(p, encoding="utf-8").read(), os.path.dirname(p)) for p in P.pages(P.ROOT)}
need = sum(n + len(m) for _, n, m in got.values()); left = sum(len(m) for _, n, m in got.values())
ok("the site's own pages: nearly every label finds its text", need == 0 or left <= need * .03, (need, left, {k: v[2] for k, v in got.items() if v[2]}))
print(f"labels {need}, without a text {left}")
print("all passed" if not bad else f"{bad} failed")
sys.exit(1 if bad else 0)
