# Author: Omid Dabbaghchi Mokri
"""Does the network in front of the site hand its pages on unchanged? Each page of the list is read from the live site; every script that
is written inside a page is hashed, and compared with the hashes the page's own policy allows. Prints what Cloudflare added or changed.
Run: python tests/audit/live_scripts.py [paths…]"""
import base64, hashlib, html, re, sys, urllib.request
SITE = "https://entekhab.net"
PATHS = sys.argv[1:] or ["/", "/en/", "/krd/", "/market/", "/calendar/", "/academy/", "/academy/f1/f1-c1-l1/", "/learn/articles/", "/p/52475/", "/tools/", "/indicators/", "/lab/", "/me/", "/swap/", "/dex/", "/chat/", "/battle/",
                         "/coins/btc/", "/today/", "/about/", "/contact/", "/privacy/", "/bot/", "/world/", "/charts/mvrv/", "/encyclopedia/", "/kids/", "/games/", "/lite/", "/404-test/"]
S = re.compile(r"<script\b([^>]*)>(.*?)</script\s*>", re.S | re.I)
bad = 0
for p in PATHS:
    try:
        r = urllib.request.urlopen(urllib.request.Request(SITE + p, headers={"User-Agent": "entekhab-link-check/1"}), timeout=30)
        raw = r.read()
    except urllib.error.HTTPError as e:
        raw = e.read()
    doc = raw.decode("utf-8", "replace")
    m = re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', doc)
    pol = html.unescape(m.group(1)) if m else ""
    own = set(re.findall(r"'(sha256-[^']+)'", pol))
    n = miss = 0
    names = []
    for a, b in S.findall(doc):
        if re.search(r"\bsrc=", a) or re.search(r'type="?(application/(ld\+)?json|speculationrules|importmap|text/)', a):
            if "/cdn-cgi/" in a or "cloudflare" in a:
                names.append("added: " + re.sub(r"\s+", " ", a)[:120])
            continue
        n += 1
        h = "sha256-" + base64.b64encode(hashlib.sha256(b.encode()).digest()).decode()
        if own and h not in own:
            miss += 1
            names.append("not allowed: " + h[:24] + " " + re.sub(r"\s+", " ", b)[:90])
        elif not own:
            names.append(h[7:19] + ":" + str(len(b)))
    bad += miss
    print(f"{p} bytes {len(raw)} inline {n} closed {'yes' if own else 'no'} missing {miss} | " + " | ".join(names[:9]))
print("scripts a page's own policy would refuse:", bad)
