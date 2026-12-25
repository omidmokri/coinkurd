#!/usr/bin/env python3
"""Every address of the live site and every link on it, asked for once. Author: Omid Dabbaghchi Mokri
Reads the sitemaps, opens every page, collects every link, picture, script and style, asks for each of them, and prints
only what is wrong. Outside links are asked for last, a few per host at a time, with a second try for the doubtful ones.
Usage: python tests/audit/live_crawl.py [site|out|all]"""
import asyncio, collections, gzip, html, json, re, sys, time, urllib.parse as U
import aiohttp

BASE, HOST = "https://entekhab.net", "entekhab.net"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
A = re.compile(r'<(a|link|script|img|source|iframe|video|audio|form|use|image|track|meta)\b([^>]*)>', re.I)
AT = re.compile(r'\b(href|src|srcset|poster|action|data-src|data-href|content)\s*=\s*("([^"]*)"|\'([^\']*)\')', re.I)
IDS = re.compile(r'\b(?:id|name)\s*=\s*["\']([^"\']+)["\']')
R, SRC, EXT, FRAG, IDMAP = {}, collections.defaultdict(set), collections.defaultdict(set), collections.defaultdict(set), {}


def norm(u, page):
    u = html.unescape(u.strip())
    if not u or u.startswith(("#", "data:", "javascript:", "mailto:", "tel:", "blob:", "about:", "tg:", "intent:")): return None, (u[1:] if u.startswith("#") else "")
    try: a = U.urljoin(page, u); p = U.urlsplit(a)
    except ValueError: return "BAD " + u, ""
    if p.scheme not in ("http", "https"): return None, ""
    return U.urlunsplit((p.scheme, p.netloc, U.quote(U.unquote(p.path), safe="/%:@!$&'()*+,;=~-._"), p.query, "")), U.unquote(p.fragment)


async def ask(s, u, how="GET", body=False, t=40):
    t0 = time.time()
    try:
        async with s.request(how, u, allow_redirects=False, timeout=aiohttp.ClientTimeout(total=t)) as r:
            ttfb = time.time() - t0; b = await r.read() if body or how == "GET" else b""
            return {"s": r.status, "loc": r.headers.get("location", ""), "ct": r.headers.get("content-type", ""), "len": int(r.headers.get("content-length") or len(b)), "enc": r.headers.get("content-encoding", ""), "cc": r.headers.get("cache-control", ""), "ttfb": ttfb, "b": b}
    except Exception as e: return {"s": 0, "loc": "", "ct": "", "len": 0, "enc": "", "cc": "", "ttfb": time.time() - t0, "b": b"", "e": type(e).__name__ + " " + str(e)[:90]}


async def pool(items, n, fn):
    q = asyncio.Queue(); [q.put_nowait(i) for i in items]
    async def w():
        while not q.empty(): await fn(q.get_nowait())
    await asyncio.gather(*[w() for _ in range(n)])


async def main():
    async with aiohttp.ClientSession(headers={"User-Agent": UA, "Accept-Encoding": "identity", "Accept": "*/*"}, connector=aiohttp.TCPConnector(limit=90, ttl_dns_cache=600)) as s:
        maps, pages, seen = [BASE + "/sitemap.xml"], [], set()
        while maps:
            m = maps.pop()
            if m in seen: continue
            seen.add(m); r = await ask(s, m, body=True); x = r["b"].decode("utf-8", "replace")
            if r["s"] != 200: print("SITEMAP", r["s"], m); continue
            loc = [html.unescape(i) for i in re.findall(r"<loc>\s*([^<]+?)\s*</loc>", x)]
            if "<sitemapindex" in x: maps += loc
            else: pages += loc
        dup = [u for u, n in collections.Counter(pages).items() if n > 1]; pages = list(dict.fromkeys(pages)); print(f"sitemaps {len(seen)}, addresses {len(pages)}, listed twice {len(dup)}", dup[:5])
        todo = collections.deque(pages); done = set(pages); inmap = set(pages); big, slow = [], []
        async def page(u):
            for k in range(3):
                r = await ask(s, u, body=True)
                if r["s"] not in (0, 429, 500, 502, 503): break
                await asyncio.sleep(2 + 3 * k)
            R[u] = r
            if r["s"] != 200 or "html" not in r["ct"]: r["b"] = b""; return
            t = r["b"].decode("utf-8", "replace"); r["b"] = b""; big.append((len(t), u)); slow.append((r["ttfb"], u)); IDMAP[u] = set(IDS.findall(t)); n = re.sub(r"<!--.*?-->", "", t, flags=re.S); n = re.sub(r"<script\b(?![^>]*\bsrc=)[^>]*>.*?</script>", "", n, flags=re.S | re.I)
            for tag, at in A.findall(n):
                tag = tag.lower(); d = {k.lower(): (a or b) for k, _, a, b in AT.findall(at)}
                if tag == "meta":
                    if not re.search(r'(og:image|og:url|twitter:image|og:video|og:audio)["\']', at): continue
                    vals = [d.get("content", "")]
                elif tag == "link" and re.search(r'rel=["\']?(preconnect|dns-prefetch)', at, re.I): continue
                else: vals = [v for k, v in d.items() if k in ("href", "src", "poster", "action", "data-src", "data-href")] + [x.strip().split(" ")[0] for x in d.get("srcset", "").split(",") if x.strip()]
                for v in vals:
                    a, f = norm(v, u)
                    if a is None:
                        if f: FRAG[(u, f)].add(u)
                        continue
                    if a.startswith("BAD "): print("NOT AN ADDRESS", v[:90], "on", u); continue
                    h = U.urlsplit(a).netloc.lower()
                    if h == HOST or h == "www." + HOST:
                        SRC[a].add(u)
                        if f: FRAG[(a, f)].add(u)
                    else: EXT[a].add(u)
        await pool(list(todo), 60, page)
        print("pages opened", len(R), "statuses", dict(collections.Counter(r["s"] for r in R.values())))
        rest = [a for a in SRC if a not in R]; html_like = [a for a in rest if re.search(r"(/|\.html)$", U.urlsplit(a).path) and not U.urlsplit(a).query]; other = [a for a in rest if a not in set(html_like)]
        print("linked but not in a sitemap:", len(html_like), "pages,", len(other), "files"); before = set(SRC)
        await pool(html_like, 60, page)
        async def head(a):
            for k in range(3):
                r = await ask(s, a, "HEAD", t=30)
                if r["s"] not in (0, 429, 500, 502, 503): break
                await asyncio.sleep(2 + 3 * k)
            R[a] = r
        await pool([a for a in other if a not in R] + [a for a in SRC if a not in before and a not in R], 60, head)
        bad = [(r["s"], u) for u, r in R.items() if r["s"] not in (200, 206)]
        print("\n## inside: asked", len(R), "| not 200:", len(bad)); g = collections.defaultdict(list)
        for st, u in bad: g[(st, re.sub(r"/(?:[a-z]{2,4})(?=/)", "/*", U.urlsplit(u).path, count=1).rsplit("/", 2)[0])].append(u)
        for (st, k), us in sorted(g.items(), key=lambda x: -len(x[1]))[:120]:
            u = us[0]; print(f"  {st} x{len(us)} {u} -> {R[u]['loc'][:90]} {R[u].get('e','')} | from {sorted(SRC.get(u, ['sitemap']))[0]} (+{max(0,len(SRC.get(u,[]))-1)})")
        miss = collections.defaultdict(list)
        for (u, f), fr in FRAG.items():
            if u in IDMAP and f not in IDMAP[u] and not re.match(r"^(!|/|:~:)|[=&?]", f): miss[(U.urlsplit(u).path, f)] += list(fr)
        print("\n## anchors that point at nothing:", len(miss)); [print(f"  {p}#{f} from {sorted(set(v))[0]} (+{len(set(v))-1})") for (p, f), v in sorted(miss.items(), key=lambda x: -len(x[1]))[:80]]
        print("\n## heaviest pages (uncompressed HTML)"); [print(f"  {n//1024} KB {u}") for n, u in sorted(big, reverse=True)[:25]]
        tt = sorted(t for t, _ in slow); print("ttfb median %.0f ms, 95%% %.0f ms" % (tt[len(tt)//2]*1000, tt[int(len(tt)*.95)]*1000))
        fl = sorted(((r["len"], u) for u, r in R.items() if "html" not in r["ct"]), reverse=True)[:40]; print("\n## heaviest files linked from pages"); [print(f"  {n//1024} KB {u}") for n, u in fl]
        print("\n## outside links:", len(EXT), "on", len({U.urlsplit(a).netloc for a in EXT}), "hosts")
        if MODE == "site": return
        by = collections.defaultdict(list); [by[U.urlsplit(a).netloc].append(a) for a in EXT]; O = {}
        async def host(h):
            for a in by[h]:
                r = await ask(s, a, "GET", t=25)
                if r["s"] in (0, 429, 500, 502, 503, 520, 522, 524): await asyncio.sleep(4); r = await ask(s, a, "GET", t=35)
                n = 0; cur = a; r["b"] = b""; first = r["s"]
                while r["s"] in (301, 302, 303, 307, 308) and r["loc"] and n < 6: cur = U.urljoin(cur, r["loc"]); r = await ask(s, cur, "GET", t=25); r["b"] = b""; n += 1
                r["first"] = first; r["end"] = cur; O[a] = r
                await asyncio.sleep(.15)
        await pool(sorted(by, key=lambda h: -len(by[h])), 60, host)
        print("statuses", dict(collections.Counter(r["s"] for r in O.values()).most_common()))
        for a, r in sorted(O.items(), key=lambda x: (x[1]["s"], x[0])):
            if r["s"] in (404, 410, 0, 400, 451) or 500 <= r["s"] < 600 or a.startswith("http://") and r["s"] == 200: print(f"  {r['s']} {a[:170]} {r.get('e','')} | {len(EXT[a])} pages, e.g. {sorted(EXT[a])[0]}")
        hs = collections.Counter(U.urlsplit(a).netloc for a, r in O.items() if r["s"] in (401, 403, 405, 406, 429, 999)); print("hosts that refuse robots:", dict(hs.most_common(60)))

asyncio.run(main())
