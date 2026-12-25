#!/usr/bin/env python3
"""The outside links that refuse a plain robot, asked in the way each source allows. Author: Omid Dabbaghchi Mokri
DOIs at doi.org's own register, Wikipedia through its API, http:// links on https, and the rest with one plain request under our own name.
A site that does not want robots is left alone and only counted."""
import asyncio, collections, json, re, sys, urllib.parse as U
import aiohttp
sys.argv.append("out"); UA = "entekhab-link-check/1 (https://entekhab.net/; contact via t.me/Coin_Kurd) aiohttp"
links = json.load(open("tests/audit/links_ext.json"))
async def main():
    async with aiohttp.ClientSession(headers={"User-Agent": UA}, max_line_size=65536, max_field_size=65536) as s:
        async def js(u, n=3):
            for k in range(n):
                try:
                    async with s.get(u, timeout=aiohttp.ClientTimeout(total=40)) as r:
                        if r.status in (429, 503): await asyncio.sleep(6 + 6 * k); continue
                        return r.status, (await r.json(content_type=None)) if r.status < 500 else None
                except Exception as e: err = type(e).__name__; await asyncio.sleep(2)
            return 0, None
        doi = sorted({U.unquote(re.sub(r"^https?://(dx\.)?doi\.org/", "", a)).split("?")[0] for a in links if re.match(r"https?://(dx\.)?doi\.org/10", a)}); bad = []
        sem = asyncio.Semaphore(6)
        async def d1(d):
            async with sem:
                st, j = await js("https://doi.org/api/handles/" + U.quote(d, safe="/().;:_-<>"))
                if not (j and j.get("responseCode") == 1): bad.append((d, st, (j or {}).get("responseCode")))
        await asyncio.gather(*[d1(d) for d in doi]); print("DOIs", len(doi), "not registered or unanswered", len(bad)); [print("  DOI", *b) for b in bad]
        wiki = collections.defaultdict(list)
        for a in links:
            m = re.match(r"https?://([a-z-]+)(?:\.m)?\.wikipedia\.org/wiki/([^#?]+)", a)
            if m: wiki[m.group(1)].append(U.unquote(m.group(2)).replace("_", " "))
        for lg, ts in wiki.items():
            ts = sorted(set(ts)); gone = []
            for i in range(0, len(ts), 40):
                st, j = await js(f"https://{lg}.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&ppprop=disambiguation&titles=" + U.quote("|".join(ts[i:i + 40])))
                for p in ((j or {}).get("query") or {}).get("pages", {}).values():
                    if "missing" in p or "invalid" in p: gone.append(p.get("title"))
                    elif "pageprops" in p: print("  WIKI disambiguation page", lg, p.get("title"))
                if not j: print("  WIKI no answer", lg, st)
            print("Wikipedia", lg, len(ts), "missing", len(gone), gone)
        http = sorted({a for a in links if a.startswith("http://")}); 
        async def h1(a):
            async with sem:
                try:
                    async with s.get("https" + a[4:], timeout=aiohttp.ClientTimeout(total=25)) as r: return a, r.status, str(r.url)[:90]
                except Exception as e: return a, 0, type(e).__name__
        print("http links on https:"); [print("  HTTPS", *x) for x in await asyncio.gather(*[h1(a) for a in http])]

def front(a, b):
    """a deep link that now lands on a site's front page is a dead link too"""
    p, q = U.urlsplit(a), U.urlsplit(b)
    return len(p.path) > 2 and not p.query and re.sub(r"/(en|en-us|us)?/?$", "", q.path) == ""


async def rest():
    hosts = collections.defaultdict(list)
    for a in links:
        if re.match(r"https?://((dx\.)?doi\.org|[a-z-]+(\.m)?\.wikipedia\.org|(www\.)?t\.me|x\.com|twitter\.com)/", a): continue
        hosts[U.urlsplit(a).netloc.lower()].append(a)
    refuse, dead, ok, sem = collections.Counter(), [], 0, asyncio.Semaphore(30)
    async with aiohttp.ClientSession(headers={"User-Agent": UA, "Accept": "text/html,*/*;q=0.8"}, max_line_size=65536, max_field_size=65536) as s:
        async def host(h):
            nonlocal ok
            async with sem:
                for a in hosts[h]:
                    st, url, title = 0, a, ""
                    for k in range(2):
                        try:
                            async with s.get(a, timeout=aiohttp.ClientTimeout(total=30)) as r:
                                st, url = r.status, str(r.url)
                                if st == 200 and "html" in r.headers.get("content-type", ""):
                                    m = re.search(r"<title[^>]*>([^<]*)", (await r.content.read(200000)).decode("utf-8", "replace"), re.I); title = (m.group(1).strip() if m else "")[:80]
                            if st < 500: break
                        except Exception as e: title = type(e).__name__
                        await asyncio.sleep(4)
                    if st in (401, 403, 405, 406, 429, 451, 503, 999): refuse[h] += 1; 
                    elif st == 200 and not front(a, url) and not re.search(r"\b(404|not found|page (doesn.t|does not) exist)\b", title, re.I): ok += 1
                    else: dead.append((st, a, url if url != a else "", title))
                    if refuse[h] >= 3 and refuse[h] == len(hosts[h][:hosts[h].index(a) + 1]): refuse[h] = len(hosts[h]); break      # it said no three times: enough
                    await asyncio.sleep(.4)
        await asyncio.gather(*[host(h) for h in hosts])
    print("other links ok", ok, "| to look at", len(dead), "| at sites that refuse robots", sum(refuse.values()))
    for x in sorted(dead): print("  LINK", *x, "| on /" + links[x[1]])
    print("refuse robots:", dict(refuse.most_common(80)))


asyncio.run(main()); asyncio.run(rest())
