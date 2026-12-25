#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri. Run: python3 tests/test_seo_tidy.py
import os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import seo_tidy as S  # noqa: E402
bad = 0


def ok(name, cond, extra=""):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  {extra}"))


with tempfile.TemporaryDirectory() as d:
    S.ROOT = d
    a = '<html lang="fa"><head></head><body><a href="/coins/kava/">KAVA</a></body></html>'
    ok("without the coin pages nothing is judged missing", S.lost_coins(a) == a)
    S.built.cache_clear(); S.has_page.cache_clear()
    for i in range(20):
        for k in ("coins", "dna"):
            os.makedirs(os.path.join(d, k, f"c{i}")); open(os.path.join(d, k, f"c{i}", "index.html"), "w").close()
    r = S.lost_coins('<a class="pill" href="/coins/kava/">KAVA</a><a href=\'/coins/c3/\'>C3</a><a href="/dna/qnt/">QNT</a><a href="/coins/">all</a><a href="https://x.y/coins/kava/">out</a>')
    ok("a coin that left opens its live chart", '<a class="pill" href="/market/?s=KAVAUSDT">KAVA</a>' in r and '<a href="/market/?s=QNTUSDT">QNT</a>' in r, r)
    ok("a coin that is here keeps its page; other links are left alone", "href='/coins/c3/'" in r and 'href="/coins/"' in r and 'href="https://x.y/coins/kava/"' in r, r)
    r = S.lost_coins('{"about": [{"@type": "Thing", "name": "KAVA", "url": "https://entekhab.net/coins/kava/"}, {"@type": "Thing", "name": "C3", "url": "https://entekhab.net/coins/c3/"}]}')
    ok("the structured data names the coin without a dead address", r == '{"about": [{"@type": "Thing", "name": "KAVA"}, {"@type": "Thing", "name": "C3", "url": "https://entekhab.net/coins/c3/"}]}', r)
r = S.plain_mail('<html><body class="x"><p>K. Rogoff, KRogoff@imf.org</p></body></html>')
ok("a printed address is kept from Cloudflare's script", r == '<html><body class="x"><!--email_off--><p>K. Rogoff, KRogoff@imf.org</p><!--/email_off--></body></html>', r)
ok("done once", S.plain_mail(r) == r)
q = '<html><body><script>a="x@y.zz"</script><p>@Coin_Kurd</p></body></html>'
ok("a channel name or a script is no reason", S.plain_mail(q) == q)
print("all passed" if not bad else f"{bad} failed")
sys.exit(1 if bad else 0)
