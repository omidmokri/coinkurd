#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri. Run: python3 tests/test_moved_links.py
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import moved_links as M  # noqa: E402
bad = 0


def ok(name, got, want):
    global bad
    bad += got != want
    print(("ok   " if got == want else "FAIL ") + name + ("" if got == want else f"  got {got!r}, wanted {want!r}"))


ok("a dead paper leads to its DOI", M.good("https://homepage.sns.it/marmi/esameIUE/kelly.pdf"), M.KELLY)
ok("a removed script leads to our page", M.good("https://www.tradingview.com/script/e1bzC8B0-Kurdistani-CIYA/"), "/indicators/kurdistani-ciya/")
ok("the same without its slash", M.good("https://www.tradingview.com/script/e1bzC8B0-Kurdistani-CIYA"), "/indicators/kurdistani-ciya/")
ok("a script that is still there is left alone", M.good("https://www.tradingview.com/script/abc-Other/"), "https://www.tradingview.com/script/abc-Other/")
ok("a closed service loses its link", M.good("http://app.step.finance/"), "")
ok("a word Telegram linked by itself", M.good("http://DOGE.GAY/"), "")
ok("our own page in its own form", M.good("http://entekhab.net/market"), "/market/")
ok("our own page with a query", M.good("https://www.entekhab.net/coins/btc?x=1#a"), "/coins/btc/?x=1#a")
ok("our own file keeps its name", M.good("https://entekhab.net/feed.xml"), "/feed.xml")
ok("our home page", M.good("https://entekhab.net"), "/")
ok("http becomes https", M.good("http://defillama.com/unlocks"), "https://defillama.com/unlocks")
ok("https stays", M.good("https://x.com/a?b=c"), "https://x.com/a?b=c")
ok("a telegram address stays", M.good("tg://resolve?domain=x"), "tg://resolve?domain=x")
print("all passed" if not bad else f"{bad} failed"); sys.exit(1 if bad else 0)
