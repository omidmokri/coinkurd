#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""What Cloudflare does with the site's pages: kept near the visitor or fetched from GitHub each time, for how long, and how fast
the first byte comes. Reads only our own public addresses, under our own name. python3 tests/audit/edge.py [minutes to wait before a last look]"""
import random
import statistics
import subprocess
import sys
import time

B, UA = "https://entekhab.net", "entekhab-link-check/1 (+https://entekhab.net)"
PAGES = ["/", "/en/", "/krd/", "/ar/", "/me/", "/market/", "/world/", "/encyclopedia/", "/today/", "/charts/mvrv/", "/onchain/", "/coins/btc/", "/calendar/", "/quotes/", "/lab/", "/tools/"]
LOCKED = ["/chat/", "/dex/", "/swap/", "/time/", "/en/chat/", "/en/swap/", "/krd/dex/"]
OTHER = ["/data/market.json", "/data/live.json", "/data/etf.json", "/sw.js", "/assets/ui2.js?v=24", "/sitemap.xml", "/feed.xml", "/market", "/index.html"]


def ask(u):
    r = subprocess.run(["curl", "-sS", "-m", "30", "-o", "/dev/null", "-D", "-", "-A", UA, "-H", "Accept-Encoding: br, gzip", "-w", "\n@@%{http_code} %{time_appconnect} %{time_pretransfer} %{time_starttransfer} %{size_download}", B + u], capture_output=True, text=True)
    head, _, tail = r.stdout.partition("\n@@")
    h = {k.strip().lower(): v.strip() for k, _, v in (x.partition(":") for x in head.replace("\r", "").split("\n")) if v}
    p = (tail or "0 0 0 0 0").split()
    return {"code": p[0], "wait": round((float(p[3]) - float(p[2])) * 1000), "kb": round(int(p[4]) / 1024), "cf": h.get("cf-cache-status", "-"), "age": h.get("age", "-"), "cc": h.get("cache-control", "-"), "ray": h.get("cf-ray", "-")[-3:], "etag": h.get("etag", "-")[:22], "enc": h.get("content-encoding", "-")}


def rounds(name, L, n=4):
    print(f"== {name}")
    first, later = [], []
    got = {u: [] for u in L}
    for i in range(n):                                          # the whole list, then again: about what a second visitor meets
        for u in L:
            got[u].append(ask(u))
    for u in L:
        g = got[u]
        first.append(g[0]["wait"])
        later += [x["wait"] for x in g[1:]]
        print(f"{u:24} {g[0]['code']} {'/'.join(x['cf'] for x in g)}  wait ms {'/'.join(str(x['wait']) for x in g)}  age {'/'.join(x['age'] for x in g)}  cache-control {' ¦ '.join(sorted({x['cc'] for x in g}))}  {g[0]['kb']} KB {g[0]['enc']} {g[0]['ray']}")
    print(f"-- {name}: first round median {round(statistics.median(first))} ms, later rounds median {round(statistics.median(later))} ms, slowest later {max(later)} ms\n")


rounds("pages", PAGES)
rounds("pages that must never be kept", LOCKED, 3)
rounds("prices, files and the rest", OTHER, 3)
x = f"/no-such-page-{random.randrange(10**9)}/"
print("== a page that is not there", [(a["code"], a["cf"], a["cc"], a["age"]) for a in (ask(x), ask(x), ask(x))], "\n")
q = f"/?look={random.randrange(10**9)}"
print("== the same page with another question mark", [(a["code"], a["cf"], a["age"]) for a in (ask(q), ask(q))], "\n")
print("== DNS")
for n, t in [("entekhab.net", "TXT"), ("_dmarc.entekhab.net", "TXT"), ("entekhab.net", "MX"),
                 ("cf2024-1._domainkey.entekhab.net", "TXT"), ("_dnslink.entekhab.net", "TXT"), ("entekhab.net", "A"), ("www.entekhab.net", "A"), ("data.entekhab.net", "A"), ("api.entekhab.net", "AAAA"), ("sig.entekhab.net", "AAAA")]:
    out = [subprocess.run(["dig", "+short", n, t, "@" + s], capture_output=True, text=True).stdout.strip().replace("\n", " ") for s in ("1.1.1.1", "8.8.8.8")]
    print(f"{n} {t}: {out[0] or '(nothing)'}" + ("" if out[0] == out[1] or t in ("A", "AAAA") else f"   but 8.8.8.8 says: {out[1] or '(nothing)'}"))
wait = float(sys.argv[1]) if len(sys.argv) > 1 else 0
if wait:
    a = {u: ask(u) for u in PAGES[:8]}
    print(f"\n== after {wait:g} minutes: is a page asked for again once its ten minutes are over?", flush=True)
    time.sleep(wait * 60)
    for u in a:
        b, c, d = ask(u), (time.sleep(2) or ask(u)), (time.sleep(2) or ask(u))
        print(f"{u:20} before {a[u]['cf']} age {a[u]['age']}  now {b['cf']}/{c['cf']}/{d['cf']} age {b['age']}/{c['age']}/{d['age']}  {b['code']} {'same file' if a[u]['etag'] == d['etag'] else 'newer file'}")
