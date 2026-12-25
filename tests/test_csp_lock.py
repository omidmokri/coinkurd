#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri. Run: python3 tests/test_csp_lock.py
import base64, hashlib, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import chrome, csp_lock as C  # noqa: E402
bad = 0


def ok(name, cond, extra=""):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  {extra}"))


h = lambda s: "'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'"  # noqa: E731
HEAD = '<!doctype html><html lang="fa"><head><meta charset="utf-8">'
META = f'<meta http-equiv="Content-Security-Policy" content="{chrome.CSP}">'
page = (HEAD + META + "<script>var a=1</script><script type=\"application/ld+json\">{\"x\":1}</script><script src=\"/a.js\"></script></head><body>"
        "<button onclick=\"go('x')\">b</button><p title='onclick=\"no\"'>t</p><script type=\"module\">\nimport '/b.js'\n</script>"
        "<script>el.innerHTML='<img src=\"/x\" onerror=\"this.style.visibility=\\'hidden\\'\">'</script></body></html>")
out = C.lock(page)
rule = re.search(r"script-src([^;]*)", C.META.search(out).group(2)).group(1).split()
ok("each inline script has its hash", h("var a=1") in rule and h("\nimport '/b.js'\n") in rule, rule)
ok("structured data and files do not", h('{"x":1}') not in rule and sum(w.startswith("'sha256-") for w in rule) == 5, rule)
ok("a handler in the page and one our script writes are named", "'unsafe-hashes'" in rule and h("go('x')") in rule and h("this.style.visibility='hidden'") in rule, rule)
ok("the menu may still prefetch the next page", "'inline-speculation-rules'" in rule)
ok("the outside script host is named only where it is used", C.OUTSIDE not in rule
   and C.OUTSIDE in C.lock(page.replace('src="/a.js"', f'src="{C.OUTSIDE}/external-embedding/x.js"')).split("script-src")[1].split(";")[0])
ok("the rest of the policy stays", "'wasm-unsafe-eval'" in rule and "'self'" in rule
   and C.META.search(out).group(2).split("script-src")[0] == chrome.CSP.split("script-src")[0] and out.split(META[-3:], 1)[0][:60] == page[:60])
ok("nothing else in the page changes", C.META.sub("", out) == C.META.sub("", page))
ok("a second run changes nothing", C.lock(out) == out)
two = out.replace("var a=1", "var a=2")
ok("a page whose script changed gets the new hash and loses the old one", h("var a=2") in C.lock(two) and h("var a=1") not in C.lock(two))
own = '<!doctype html><html data-csp="own"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src \'self\'"></head></html>'
ok("a page that allows no inline script is left alone", C.lock(own) == own)
none = HEAD + "<script>location.replace('/x/')</script></head><body></body></html>"
o = C.lock(none)
ok("a page without a policy gets the site's own", chrome.CSP.split(";")[0] in o and h("location.replace('/x/')") in o and o.index("Content-Security") < o.index("location.replace"))
r = C.prefetch_rules(ROOT)
ok("the menu's prefetch rules are read from its script and allowed", r and '"prefetch"' in r and h(r) in C.lock(page, (), r) and __import__("json").loads(r)["prefetch"], r)
shared, odd = C.shared_handlers(ROOT)
ok("every inline handler our scripts write is a constant one", not odd, odd)
ok("few are left", len(shared) <= 8, shared)
print("all passed" if not bad else f"{bad} failed")
sys.exit(1 if bad else 0)
