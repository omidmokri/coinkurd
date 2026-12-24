#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Articles for /learn/articles/ — written by the owner's free Gemini keys, every claim tied to a source that was checked.

The owner asked (2026-12-04) for original, up-to-date articles shaped by what the markets need now, with an educational
side and a practical side, for every financial market (stocks, forex, commodities, indices, crypto, macro), at the
highest level, and with every part linked to the reference it comes from.

How one article is made (one run, about ten Gemini calls):

  1. context   what the markets did, from the site's own data files (data/markets, data/ohlc, data/macro.json,
               data/fed.json, data/ecocal.json) and the last two days of headlines (data/news.json). Every figure
               carries the source the site read it from.
  2. plan      Gemini picks one timely subject that the last articles have not covered, with search terms.
  3. research  sources are collected and checked, never invented:
                 paper     peer-reviewed work from OpenAlex (DOI must resolve at doi.org), with its abstract
                 ref       Wikipedia articles for the concepts (the API gives the page and its summary)
                 web       Gemini with Google Search grounding: the pages Google returned, each opened here
                 news      headlines the site already collected from publishers' own feeds
                 data      the site's market figures, linked to where they come from
               Every link is opened; a page that is gone (404, 410, 5xx, no such host) is dropped.
  4. write     Gemini writes the article in English from those sources only; each block names its sources.
  5. verify    a second pass reads each block against the excerpts it cites, rewrites what goes further than the
               sources and drops what has no support; every number left must appear in a cited source.
  6. translate Persian and Sorani Kurdish, same structure; the citations are fields, so they cannot drift.

Nothing here prints a key: scripts/ai.py gives the pool and short fingerprints only.

CLI:
  python3 scripts/articles.py [--count N] [--out DIR]     write N new articles into DIR (default data/articles)
"""
import argparse
import datetime as dt
import glob
import hashlib
import html
import ast
import json
import math
import operator
import os
import re
import sys
import time
import unicodedata
from urllib.parse import quote, urlsplit

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai  # noqa: E402
import ckb_words  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
UA = "entekhab.net-articles/1.0 (+https://entekhab.net/learn/articles/)"
HDR = {"User-Agent": UA, "Accept-Language": "en"}
BROWSER = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
           "Accept-Language": "en"}

MODELS = [m.strip() for m in os.environ.get(
    "ARTICLE_MODELS",
    "gemini-3.6-flash,gemini-3.5-flash,gemini-3.8-flash,gemini-3.7-flash,gemini-flash-latest,gemini-3.5-flash-lite,gemini-3.1-flash-lite"
).split(",") if m.strip()]

CATS = ("stocks", "forex", "commodities", "indices", "crypto", "macro", "risk", "psychology", "method")
LANGS = ("fa", "ckb")
LANG_NAME = {"fa": "Persian (Farsi), natural and fluent as written by a professional Iranian financial journalist",
             "ckb": "Central Kurdish (Sorani), in Arabic script, natural and fluent as written by a professional Kurdish financial writer"}

# --------------------------------------------------------------------------------------------- Gemini
_dead = set()      # (key fingerprint, model) that cannot answer today
_gap = {}
_used = {"calls": 0, "models": {}}
DEADLINE = time.time() + float(os.environ.get("ARTICLE_SECONDS", "2400"))   # the whole run stops asking after this


def shard_keys(ks):
    """parallel writers (ARTICLE_KEY_SHARD="i/K") each take their own slice of the key pool, so they do not wait on
    each other's per-minute limits; with fewer keys than writers every writer uses them all"""
    sh = os.environ.get("ARTICLE_KEY_SHARD", "")
    m = re.fullmatch(r"(\d+)/(\d+)", sh.strip())
    if not m or not ks:
        return ks
    i, k = int(m.group(1)), int(m.group(2))
    if k < 2 or len(ks) < k:
        return ks
    return [x for j, x in enumerate(ks) if j % k == i]


def gem(prompt, as_json=True, tools=None, think="low", max_tokens=16384, temperature=0.4, models=None, timeout=150):
    """one answer from the first model and key that can give it. Returns (parsed or text, raw response).

    A key that is only busy this minute is passed over at once for the next one (the pool is large); a model whose every
    key is busy gets one more round after a short pause, then the next model is tried."""
    ks = shard_keys(ai.keys())
    if not ks:
        raise RuntimeError("no Gemini key in the environment")
    last_err = None
    for m in (models or MODELS):
        if time.time() > DEADLINE:
            raise RuntimeError("the run's time is up")
        fails = 0                                          # 5xx and timeouts in a row: the model itself is overloaded
        shown = False
        for rnd in range(2):
            busy = 0
            if fails >= 4:
                break
            start = _used["calls"] % len(ks)
            for k in ks[start:] + ks[:start]:
                fp = ai._kid(k)
                if (fp, m) in _dead:
                    continue
                body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens}}
                if tools:
                    body["tools"] = tools
                elif as_json:
                    body["generationConfig"]["responseMimeType"] = "application/json"
                if think and re.search(r"gemini-([3-9]|\d\d)|latest", m):
                    body["generationConfig"]["thinkingConfig"] = {"thinkingLevel": think}
                r = None
                for attempt in range(2):
                    wait = 4.5 - (time.time() - _gap.get((fp, m), 0))
                    if wait > 0:
                        time.sleep(wait)
                    _gap[(fp, m)] = time.time()
                    try:
                        r = requests.post(f"{ai.BASE}/models/{m}:generateContent", headers={"x-goog-api-key": k},
                                          json=body, timeout=timeout)
                    except requests.RequestException as ex:
                        last_err = f"{m}/{fp}: {type(ex).__name__}"
                        fails += 2 if isinstance(ex, requests.Timeout) else 1
                        r = None
                        break
                    if r.status_code == 400 and "thinking" in r.text.lower() and "thinkingConfig" in body["generationConfig"]:
                        body["generationConfig"].pop("thinkingConfig")
                        continue
                    break
                else:
                    continue
                if r is None:
                    if fails >= 4:
                        break
                    continue
                if r.status_code == 404:                    # this model is not offered to this key
                    _dead.add((fp, m))
                    last_err = f"{m}: not found"
                    continue
                if r.status_code == 429:
                    if "PerDay" in r.text or "per day" in r.text.lower():
                        _dead.add((fp, m))
                        last_err = f"{m}/{fp}: daily quota"
                    else:
                        busy += 1
                        last_err = f"{m}/{fp}: per-minute limit"
                    if not shown:                           # which quota it was (names only, never the key)
                        shown = True
                        print(f"  {m}: 429 quota {quota_names(r)}")
                    continue
                if r.status_code in (500, 502, 503, 504):
                    last_err = f"{m}/{fp}: {r.status_code}"
                    fails += 1
                    if fails >= 4:
                        break
                    continue
                fails = 0
                if r.status_code in (400, 401, 403):
                    _dead.add((fp, m))
                    last_err = f"{m}/{fp}: {r.status_code} {r.text[:160]}"
                    continue
                if r.status_code >= 400:
                    last_err = f"{m}/{fp}: {r.status_code}"
                    continue
                data = r.json()
                cand = (data.get("candidates") or [{}])[0]
                text = "".join(p.get("text", "") for p in (cand.get("content") or {}).get("parts", []) if not p.get("thought"))
                _used["calls"] += 1
                _used["models"][m] = _used["models"].get(m, 0) + 1
                if not as_json:
                    return text.strip(), data
                t = re.sub(r"^```(?:json)?\s*|\s*```\s*$", "", text.strip())
                if tools:                                   # grounded answers cannot be forced to JSON; take the object
                    mm = re.search(r"[\[{].*[\]}]", t, re.S)
                    t = mm.group(0) if mm else t
                try:
                    return json.loads(t), data
                except json.JSONDecodeError:
                    last_err = f"{m}/{fp}: invalid JSON ({cand.get('finishReason')}, {len(t)} chars)"
                    continue
            if not busy or fails >= 4:
                break
            time.sleep(35)
        print(f"  model {m} gave no answer ({last_err}); trying the next")
    raise RuntimeError(f"no model answered: {last_err}")


def quota_names(r):
    try:
        out = []
        for d in (r.json().get("error") or {}).get("details") or []:
            for v in d.get("violations") or []:
                out.append(str(v.get("quotaId") or v.get("quotaMetric") or "")[:80])
        return ", ".join(dict.fromkeys(x for x in out if x)) or "?"
    except Exception:  # noqa: BLE001
        return "?"


# --------------------------------------------------------------------------------------------- helpers
def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:  # noqa: BLE001
        return default


def now():
    return dt.datetime.now(dt.timezone.utc)


def iso(t):
    return t.replace(microsecond=0).isoformat()


def parse_iso(s):
    try:
        return dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception:  # noqa: BLE001
        return None


def domain(url):
    h = (urlsplit(url).hostname or "").lower()
    return h[4:] if h.startswith("www.") else h


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s[:64].rstrip("-") or hashlib.sha1(s.encode()).hexdigest()[:8]


def pct(a, b):
    try:
        return (a / b - 1) * 100 if b else None
    except Exception:  # noqa: BLE001
        return None


def clip(s, n):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0] + "…"


class _Resp:
    """the parts of a response this script reads, with the body capped (a page that trickles cannot hold the run)"""
    def __init__(self, r, body):
        self.status_code, self.url, self.headers, self.content = r.status_code, r.url, r.headers, body
        self.text = body.decode(r.encoding or "utf-8", "replace")

    def json(self):
        return json.loads(self.content)


def http(url, head=False, timeout=20, browser=False, redirects=True, cap=600_000):
    h = BROWSER if browser else HDR
    try:
        if head:
            return requests.head(url, headers=h, timeout=timeout, allow_redirects=redirects)
        with requests.get(url, headers=h, timeout=timeout, allow_redirects=redirects, stream=True) as r:
            buf, t0 = b"", time.time()
            for chunk in r.iter_content(65536):
                buf += chunk
                if len(buf) >= cap or time.time() - t0 > timeout:
                    break
            return _Resp(r, buf)
    except requests.RequestException:
        return None


_pages = {}
JUNK = re.compile(r"cookie|subscribe|sign up|newsletter|all rights reserved|©|javascript|advertis|log in|read more", re.I)


def page_text(r, cap=1400):
    """what a news page itself says: its description and its first real paragraphs"""
    if r is None or "html" not in (r.headers.get("content-type") or ""):
        return ""
    h = r.text
    out = []
    m = re.search(r"<meta[^>]+(?:property|name)=[\"'](?:og:description|description)[\"'][^>]+content=[\"']([^\"']{40,600})", h, re.I)
    if m:
        out.append(html.unescape(m.group(1)).strip())
    for pm in re.finditer(r"<p[^>]*>(.*?)</p>", h, re.S | re.I):
        t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", pm.group(1)))).strip()
        if len(t) >= 70 and not JUNK.search(t) and t not in out:
            out.append(t)
        if sum(len(x) for x in out) > cap:
            break
    return clip(" ".join(out), cap)


def check_link(url, kind):
    """(ok, final_url, status). A page that is gone is never kept. A publisher that only turns robots away (401/403/429)
    is kept when the link came from its own feed, from an API or from Google's own search results."""
    if not url or not url.startswith("https://") and not url.startswith("http://"):
        return False, url, 0
    if kind == "paper" and "doi.org/" in url:
        r = http(url, head=True, redirects=False)
        ok = r is not None and r.status_code in (301, 302, 303, 307, 308)
        return ok, url, (r.status_code if r is not None else 0)
    r = http(url, browser=True)
    if r is None:
        return False, url, 0
    final = r.url or url
    if r.status_code < 400:
        _pages[url] = r
        return True, final, r.status_code
    if r.status_code in (401, 403, 429, 451) and kind in ("news", "web", "data"):
        return True, final, r.status_code
    return False, final, r.status_code


# --------------------------------------------------------------------------------------------- 1. context
MKT_URL = {
    "yahoo": lambda s: f"https://finance.yahoo.com/quote/{quote(s, safe='')}/",
    "frankfurter": lambda s: "https://www.frankfurter.app/",
    "stooq": lambda s: f"https://stooq.com/q/?s={quote(s.lower(), safe='')}",
    "fred": lambda s: f"https://fred.stlouisfed.org/series/{s}",
}
CRYPTO = ("BTC", "ETH", "SOL", "BNB", "XRP")


def _chg(bars, days):
    """change in % over the last `days` daily bars (closes)"""
    if not bars or len(bars) <= days:
        return None
    return pct(bars[-1][4], bars[-1 - days][4])


def _fmt(x, d=2):
    return None if x is None else round(x, d)


SERIES = {}          # market id -> [[date, close], ...] (last ~6 months of daily closes) for the article's chart
SERIES_DAYS = 126


def _series(mid, bars):
    pts = []
    for b in bars[-SERIES_DAYS:]:
        try:
            pts.append([dt.datetime.fromtimestamp(b[0], dt.timezone.utc).date().isoformat(), float(b[4])])
        except Exception:  # noqa: BLE001
            continue
    if len(pts) >= 20:
        SERIES[mid] = pts


def market_context():
    """figures the article may use, each with where it came from"""
    out = []
    idx = load(os.path.join(DATA, "markets", "index.json"), {}) or {}
    for it in idx.get("items") or []:
        d = load(os.path.join(DATA, "markets", f"{it['id']}.json"), {}) or {}
        bars = d.get("bars") or []
        src = d.get("src") or {}
        if d.get("status") not in ("ok", "stale") or not bars:
            continue
        mk = MKT_URL.get(src.get("id"))
        url = mk(src.get("sym", "")) if mk else None
        if not url:
            continue
        name = (it.get("name") or {}).get("en") or it["id"]
        _series(it["id"], bars)
        last = bars[-1]
        out.append({"id": it["id"], "name": name, "group": it.get("group"), "unit": it.get("unit"),
                    "date": dt.datetime.fromtimestamp(last[0], dt.timezone.utc).date().isoformat(),
                    "close": last[4], "chg_1d": _fmt(_chg(bars, 1)), "chg_1w": _fmt(_chg(bars, 5)),
                    "chg_1m": _fmt(_chg(bars, 21)), "chg_1y": _fmt(_chg(bars, 252)),
                    "source": src.get("label") or src.get("id"), "url": url})
    for c in CRYPTO:
        bars = []
        for f in sorted(glob.glob(os.path.join(DATA, "ohlc", c, "1d", "*.json")))[-2:]:
            bars += load(f, []) or []
        if not bars:
            continue
        _series(c, bars)
        last = bars[-1]
        out.append({"id": c, "name": {"BTC": "Bitcoin", "ETH": "Ethereum", "SOL": "Solana", "BNB": "BNB", "XRP": "XRP"}[c],
                    "group": "crypto", "unit": "USDT",
                    "date": dt.datetime.fromtimestamp(last[0], dt.timezone.utc).date().isoformat(),
                    "close": last[4], "chg_1d": _fmt(_chg(bars, 1)), "chg_1w": _fmt(_chg(bars, 7)),
                    "chg_1m": _fmt(_chg(bars, 30)), "chg_1y": _fmt(_chg(bars, 365)),
                    "source": f"Binance {c}USDT daily candles", "url": f"https://www.binance.com/en/trade/{c}_USDT"})
    mac = load(os.path.join(DATA, "macro.json"), {}) or {}
    for k in ("US10Y", "OIL"):
        lv, src = (mac.get("last") or {}).get(k), (mac.get("sources") or {}).get(k) or {}
        if lv and str(src.get("source", "")).startswith("FRED "):
            ser = src["source"].split(" ", 1)[1]
            out.append({"id": k, "name": (mac.get("names") or {}).get(k, {}).get("en", k), "group": "rates" if k == "US10Y" else "energy",
                        "unit": "%" if k == "US10Y" else "USD/bbl", "date": lv.get("date"), "close": lv.get("value"),
                        "chg_1m": _fmt((mac.get("chg_1m") or {}).get(k)), "source": f"FRED {ser}",
                        "url": f"https://fred.stlouisfed.org/series/{ser}"})
    return out


FED_LBL = {"C26": "cut more than 25bp", "C25": "cut 25bp", "H0": "hold", "H25": "hike 25bp", "H26": "hike more than 25bp"}


def fed_context():
    f = load(os.path.join(DATA, "fed.json"), {}) or {}
    rate = f.get("rate") or {}
    meets = []
    for m in (f.get("meetings") or [])[:2]:
        p = m.get("p") or {}
        top = sorted(p.items(), key=lambda kv: -kv[1])[:3]
        meets.append({"date": dt.datetime.fromtimestamp(m["date"], dt.timezone.utc).date().isoformat(),
                      "odds": {FED_LBL.get(k, k): v for k, v in top}})
    if not rate:
        return None
    return {"target_lo": rate.get("lo"), "target_hi": rate.get("hi"), "next_meetings": meets,
            "legend": "values are market-implied probabilities in % on Kalshi",
            "source": "Kalshi Fed decision markets", "url": "https://kalshi.com/markets/kxfeddecision"}


def calendar_context(t):
    e = load(os.path.join(DATA, "ecocal.json"), {}) or {}
    lo, hi = t.timestamp() - 3 * 86400, t.timestamp() + 7 * 86400
    ev = [x for x in e.get("events") or [] if lo <= x.get("t", 0) <= hi and x.get("i") in ("H", "M")]
    return [{"when": dt.datetime.fromtimestamp(x["t"], dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "currency": x.get("c"),
             "event": x.get("n"), "forecast": x.get("f"), "previous": x.get("p"), "actual": x.get("a")} for x in ev[:30]]


def headlines(t, hours=60):
    n = load(os.path.join(DATA, "news.json"), {}) or {}
    pool = list((n.get("world") or {}).get("items") or []) + list(n.get("items") or [])
    out, seen = [], set()
    for x in pool:
        d = parse_iso(x.get("date"))
        if not d or (t - d).total_seconds() > hours * 3600 or not x.get("url"):
            continue
        key = re.sub(r"\W+", " ", x.get("title", "").lower())[:70]
        if key in seen or re.search(r"sponsored|press release|giveaway|airdrop", x.get("title", ""), re.I):
            continue
        seen.add(key)
        out.append({"title": x["title"], "publisher": x.get("source"), "date": x["date"][:16], "url": x["url"]})
    return out[:120]


# --------------------------------------------------------------------------------------------- 3. research
WEAK_VENUE = re.compile(r"international journal of (scientific|academic|advanced|innovative|research|multidisciplinary|"
                        r"creative|engineering|modern|recent|emerging|current|novel)|research archive|world journal of|"
                        r"\bijsra\b|\bijraset\b|preprints?\b|ssrn electronic journal|zenodo|figshare|research square", re.I)
STRONG_VENUE = re.compile(r"elsevier|springer|wiley|oxford university press|cambridge university press|taylor ?& ?francis|"
                          r"american economic association|national bureau of economic research|federal reserve|"
                          r"bank for international settlements|international monetary fund|european central bank|informs|"
                          r"now publishers|sage publishing|university of chicago press|mit press|journal of finance|"
                          r"review of financial studies|journal of financial economics|econometrica", re.I)


def openalex(query, n=3, recent=False):
    flt = "has_abstract:true,type:article|review,cited_by_count:>5"
    if recent:
        flt += ",from_publication_date:2016-01-01"
    r = http("https://api.openalex.org/works?" + "&".join([f"search={quote(query)}", f"filter={flt}", "per-page=25"]))
    if r is None or r.status_code != 200:
        return []
    out = []
    ranked = []
    for rank, w in enumerate(r.json().get("results") or []):
        src = (w.get("primary_location") or {}).get("source") or {}
        venue = f"{src.get('display_name') or ''} {src.get('host_organization_name') or ''}"
        cited = w.get("cited_by_count") or 0
        if WEAK_VENUE.search(venue):
            continue
        strong = bool(src.get("is_core")) or bool(STRONG_VENUE.search(venue))
        if not strong and cited < 40:                 # an unknown venue needs a real citation record
            continue
        ranked.append((-(math.log1p(cited) + (2.5 if strong else 0) - rank * 0.25), rank, w))
    ranked.sort(key=lambda x: (x[0], x[1]))
    for _, _, w in ranked:
        doi = w.get("doi")
        inv = w.get("abstract_inverted_index") or {}
        if not doi or not inv:
            continue
        pos = sorted((p, word) for word, ps in inv.items() for p in ps)
        abstract = " ".join(word for _, word in pos)
        if len(abstract) < 300:
            continue
        auth = [a.get("author", {}).get("display_name") for a in (w.get("authorships") or [])][:3]
        venue = ((w.get("primary_location") or {}).get("source") or {}).get("display_name")
        out.append({"kind": "paper", "title": w.get("title") or w.get("display_name"), "url": doi,
                    "publisher": venue or "peer-reviewed journal", "authors": [a for a in auth if a],
                    "date": str(w.get("publication_year") or ""), "cited_by": w.get("cited_by_count"),
                    "excerpt": clip(abstract, 1400)})
        if len(out) >= n:
            break
    return out


def wikipedia(concept):
    r = http("https://en.wikipedia.org/w/api.php?" + "&".join(
        ["action=query", "list=search", f"srsearch={quote(concept)}", "srlimit=1", "format=json"]))
    if r is None or r.status_code != 200:
        return None
    hits = ((r.json().get("query") or {}).get("search") or [])
    if not hits:
        return None
    title = hits[0]["title"]
    s = http("https://en.wikipedia.org/api/rest_v1/page/summary/" + quote(title.replace(" ", "_"), safe=""))
    if s is None or s.status_code != 200:
        return None
    j = s.json()
    if j.get("type") == "disambiguation" or not j.get("extract"):
        return None
    return {"kind": "ref", "title": j.get("title") or title, "publisher": "Wikipedia",
            "url": ((j.get("content_urls") or {}).get("desktop") or {}).get("page") or f"https://en.wikipedia.org/wiki/{quote(title.replace(' ', '_'))}",
            "date": (j.get("timestamp") or "")[:10], "excerpt": clip(j.get("extract"), 1400)}


def grounded(question, today):
    """Gemini with Google Search: a short factual brief and the pages Google returned for it"""
    prompt = (f"Today is {today}. Using Google Search, write a short factual brief (6-10 bullet points, each with dates and "
              f"exact figures where relevant, newest facts first) answering: {question}\n"
              "Only state what the search results say. No forecasts, no advice.")
    if _used.get("no_ground"):
        return []
    try:
        text, raw = gem(prompt, as_json=False, tools=[{"google_search": {}}], think="low", max_tokens=4096,
                        models=MODELS[:1])
    except RuntimeError as ex:
        print("grounding failed:", ex, "- no more searches this run")
        _used["no_ground"] = True
        return []
    meta = ((raw.get("candidates") or [{}])[0]).get("groundingMetadata") or {}
    chunks = meta.get("groundingChunks") or []
    supports = meta.get("groundingSupports") or []
    found = {}
    for sp in supports:
        seg = ((sp.get("segment") or {}).get("text") or "").strip()
        for i in sp.get("groundingChunkIndices") or []:
            if seg:
                found.setdefault(i, []).append(seg)
    out = []
    for i, c in enumerate(chunks):
        web = c.get("web") or {}
        if not web.get("uri") or i not in found:
            continue
        out.append({"kind": "web", "title": web.get("title") or "", "url": web["uri"], "publisher": web.get("title") or "",
                    "date": today, "excerpt": clip(" ".join(dict.fromkeys(found[i])), 1400)})
    return out


def page_title(html_text):
    m = re.search(r"<title[^>]*>(.*?)</title>", html_text or "", re.S | re.I)
    return clip(html.unescape(m.group(1)), 160) if m else ""


def resolve(src):
    """open the link; keep it only if the page exists. Grounding links are Google redirects: keep the real page."""
    ok, final, status = check_link(src["url"], src["kind"])
    if not ok:
        print(f"  dropped ({status}) {src['kind']}: {src['url'][:90]}")
        return None
    if src["kind"] == "web":
        if "vertexaisearch.cloud.google.com" in final or "google.com/url" in final:
            print(f"  dropped (redirect not followed) {src['url'][:80]}")
            return None
        src["url"] = final
        r = http(final, browser=True)
        t = page_title(r.text) if (r is not None and r.status_code < 400 and "html" in r.headers.get("content-type", "")) else ""
        if t:
            src["title"] = t
        src["publisher"] = domain(final)
    if src["kind"] == "news":
        body = page_text(_pages.get(src["url"]))
        if body:
            src["excerpt"] = f"{src['excerpt']}. The article's own text: {body}"
    src["checked"] = {"at": iso(now()), "status": status}
    return src


# --------------------------------------------------------------------------------------------- 2. plan
def recent_articles(outdir, n=40):
    idx = load(os.path.join(outdir, "index.json"), {}) or {}
    return (idx.get("items") or [])[:n]


def plan(ctx, past, today, avoid_cats):
    prompt = f"""You are the editor-in-chief of entekhab.net, a respected financial-education site for Persian- and Kurdish-speaking
traders (beginner to professional). Today is {today}. Choose the subject of today's article.

The article must be:
- ORIGINAL: not a generic explainer that exists everywhere; a fresh angle that ties a solid, evidence-based concept to what
  the markets are doing right now. It must not repeat any past article below.
- TIMELY and NEEDED: driven by what traders need this week, judging from the market figures, the economic calendar, the
  Fed expectations and the headlines below.
- For ALL financial markets, not only crypto: stocks, forex, commodities (gold, silver, oil), indices, rates and macro, crypto,
  plus risk management, trader psychology and method. Prefer a market category other than: {", ".join(avoid_cats) or "none"}.
- Both EDUCATIONAL (a concept explained in depth, with the research behind it) and PRACTICAL (how a trader applies it this week,
  with a worked example on today's figures, a checklist and mistakes to avoid).
- SOLID: the news is the reason, the concept is the lesson. Pick a concept with an established, well-cited research base
  (for example: gold and real yields, safe-haven assets, volatility targeting and position sizing, momentum and trend
  following, carry trades, the yield curve, implied volatility and the VIX, correlation regimes, liquidity and spreads,
  event risk around central-bank meetings, drawdown control, behavioural biases). Never build the lesson on one day's hype.

Market figures (from the site's data; each has its source):
{json.dumps(ctx["markets"], ensure_ascii=False)}

Fed expectations: {json.dumps(ctx["fed"], ensure_ascii=False)}
Economic calendar (last 3 days and next 7): {json.dumps(ctx["calendar"], ensure_ascii=False)}
Headlines (last ~60 hours; index = position): {json.dumps([f"{i}: {h['title']} ({h['publisher']}, {h['date']})" for i, h in enumerate(ctx["news"])], ensure_ascii=False)}

Past articles (do not repeat): {json.dumps([p.get("title", {}).get("en") for p in past], ensure_ascii=False)}

Answer as JSON:
{{"title": "a precise, compelling English title (max 90 chars), no clickbait",
  "dek": "one-sentence summary of what the reader will learn and why now (max 200 chars)",
  "cat": one of {list(CATS)},
  "markets": ["the market ids from the figures that matter, e.g. GOLD, SPX, BTC"],
  "level": "intermediate" or "advanced",
  "why_now": "2-3 sentences: what in the data or news makes this needed this week",
  "outline": ["5 to 7 section headings in order: context now, the concept, what the research says, how to apply it, worked example on today's figures, risks and common mistakes"],
  "concepts": ["3 to 5 encyclopedia concepts to define, as Wikipedia article titles"],
  "classic_papers": ["2 or 3 well-known, highly cited peer-reviewed papers on the concept, as 'Title' only - papers you are sure exist"],
  "paper_queries": ["3 short academic search queries for peer-reviewed evidence on the concept"],
  "web_questions": ["2 or 3 precise questions about the latest facts this article needs (this week's events, official statements, data releases)"],
  "news": [indexes of up to 6 headlines above that the article should draw on]}}"""
    p, _ = gem(prompt, think="medium", temperature=0.7)
    if not isinstance(p, dict) or not p.get("title"):
        raise RuntimeError("plan came back empty")
    if p.get("cat") not in CATS:
        p["cat"] = "macro"
    return p


CAT_MARKETS = {"forex": ["DXY", "EURUSD", "USDJPY"], "stocks": ["SPX", "NDX", "VIX"], "indices": ["SPX", "NDX", "VIX"],
               "commodities": ["GOLD", "OIL", "SILVER"], "macro": ["US10Y", "DXY", "SPX"], "risk": ["SPX", "VIX", "GOLD"],
               "psychology": ["SPX", "VIX", "BTC"], "method": ["SPX", "VIX", "GOLD"], "crypto": ["BTC", "ETH", "SPX"]}


def plan_fixed(q, ctx, past, today):
    """the plan for a subject the site's owner chose (his queue of titles): the subject is his, the angle is tied to now"""
    prompt = f"""You are the editor-in-chief of entekhab.net, a respected financial-education site for Persian- and Kurdish-speaking
traders. Today is {today}. The site's owner, Omid Dabbaghchi Mokri, has fixed the subject of this article. His Persian title:
«{q["title"]}»
Category: {q["cat"]}.

Plan an article on exactly this subject (do not change or widen it). It must be:
- TIMELY: open from what the markets are doing now (the figures, calendar, Fed expectations and headlines below) and tie the
  subject to it, so the reader sees why it matters this week.
- EDUCATIONAL and PRACTICAL at a high level (intermediate to advanced): the concept in depth, the research evidence, an
  analytical framework, a worked example on today's figures, risk execution and mistakes to avoid, a checklist.
- SOLID: built on established, well-cited research and standard methods; never on one day's hype. Original: a fresh angle,
  not repeating the past articles below.

Market figures (from the site's data; each has its source):
{json.dumps(ctx["markets"], ensure_ascii=False)}

Fed expectations: {json.dumps(ctx["fed"], ensure_ascii=False)}
Economic calendar (last 3 days and next 7): {json.dumps(ctx["calendar"], ensure_ascii=False)}
Headlines (last ~60 hours; index = position): {json.dumps([f"{i}: {h['title']} ({h['publisher']}, {h['date']})" for i, h in enumerate(ctx["news"])], ensure_ascii=False)}

Past articles (do not repeat their angle): {json.dumps([p.get("title", {}).get("en") for p in past], ensure_ascii=False)}

Answer as JSON:
{{"title": "a faithful English translation of the owner's title (max 110 chars)",
  "dek": "one sentence (max 200 chars) that starts with 'Learn how', 'Understand how', 'A theoretical and practical guide to' or 'How to quantify', on what the reader will learn",
  "cat": "{q["cat"]}",
  "markets": ["2 or 3 market ids from the figures that fit the subject best, e.g. GOLD, SPX, DXY, EURUSD, BTC"],
  "level": "intermediate" or "advanced",
  "why_now": "2-3 sentences: what in the data or news ties this subject to this week",
  "outline": ["6 section headings in this order: context now, the concept, empirical research, analytical framework / application, worked example on today's figures, risk execution and mistakes to avoid"],
  "concepts": ["3 to 5 encyclopedia concepts to define, as Wikipedia article titles"],
  "classic_papers": ["2 or 3 well-known, highly cited peer-reviewed papers on the concept, as 'Title' only - papers you are sure exist"],
  "paper_queries": ["3 short academic search queries for peer-reviewed evidence on the concept"],
  "web_questions": ["2 or 3 precise questions about the latest facts this article needs (this week's events, official statements, data releases)"],
  "news": [indexes of up to 6 headlines above that the article should draw on]}}"""
    p, _ = gem(prompt, think="medium", temperature=0.5)
    if not isinstance(p, dict) or not p.get("title"):
        raise RuntimeError("plan came back empty")
    p["cat"] = q["cat"] if q["cat"] in CATS else "macro"
    have = {m["id"] for m in ctx["markets"]}
    mk = [str(m).upper() for m in p.get("markets") or [] if str(m).upper() in have]
    for m in CAT_MARKETS.get(p["cat"], []):
        if len(mk) >= 2:
            break
        if m in have and m not in mk:
            mk.append(m)
    p["markets"] = mk[:3]
    if p.get("level") not in ("intermediate", "advanced"):
        p["level"] = "advanced"
    return p


def chart_series(markets, ctx):
    """up to three lines of real daily closes for the article's chart, with their sources"""
    by = {m["id"]: m for m in ctx["markets"]}
    lines = []
    for mid in markets:
        if mid in by and mid in SERIES:
            m = by[mid]
            lines.append({"id": mid, "name": m["name"], "unit": m.get("unit"), "source": m.get("source"), "url": m.get("url"),
                          "pts": SERIES[mid]})
        if len(lines) >= 3:
            break
    return {"days": SERIES_DAYS, "lines": lines} if lines else None


# --------------------------------------------------------------------------------------------- 4. write
def write(p, sources, ctx, today, words="1,400 to 2,000"):
    srcs = [{"id": s["id"], "type": s["kind"], "title": s["title"], "publisher": s.get("publisher"), "date": s.get("date"),
             "excerpt": s["excerpt"]} for s in sources]
    prompt = f"""Write today's article for entekhab.net ({today}). Audience: Persian- and Kurdish-speaking traders, intermediate to
professional; it will be translated, so write clear, precise English without idioms.

Subject: {p["title"]}
Summary: {p["dek"]}
Why now: {p["why_now"]}
Outline: {json.dumps(p["outline"])}

SOURCES (the only facts you may use; cite them by id):
{json.dumps(srcs, ensure_ascii=False)}

Rules, all strict:
1. Every factual statement (a number, a date, an event, a research finding, a definition, a quote) must come from the cited
   sources' excerpts, and the block must list those source ids in "c". Never use facts that are not in the excerpts.
2. Copy every number exactly as it is written in the excerpt it comes from. Do not predict prices, do not invent levels,
   targets or percentages. A new figure is allowed only as the result of a calculation you show in the block's "calc"
   (see below); the site re-does every calculation and deletes the ones whose inputs or result are wrong.
3. Educational and practical: explain the concept in depth with the research evidence, then show how to apply it this week
   with a worked example, a checklist, and common mistakes. The worked example walks through a measurement or a
   risk calculation the reader can repeat on their own chart (a ratio, a percentage distance, a volatility-scaled position
   size, a correlation check, a risk-reward ratio...), with today's figures as inputs and each step's arithmetic in "calc".
   A hypothetical input (account size, risk per trade) must be a round number, listed in "given", and called hypothetical
   in the text.
3b. Interpret, do not list: the page already shows a data box with every figure and its changes. In the text use only the
   one or two figures a paragraph needs and say what they mean. Never run through 1-day/1-week/1-month/1-year changes.
3c. Build the concept and practice sections on established, well-cited research and standard methods. A niche paper
   may be mentioned as one study's proposal, never as standard practice. Use web/news sources for events, papers for
   evidence, reference articles only for definitions.
3d. Never write source ids like [S3] in the text; list them in "c" only.
3e. Teach properly: in the concept and practice sections explain definitions, formulas and step-by-step methods in your own
   words, with the intuition behind them. Such general method states no facts about the world and needs no source (leave
   "c" empty). Events, statistics, research findings and prices always need sources.
3f. In the worked example, each block that states a computed number carries its own "calc". Write a percentage from an
   excerpt divided by 100 inside the expression (e.g. "20000 * 10.32 / 100").
4. No financial advice: never tell the reader to buy or sell anything. Practical steps are methods (how to measure, how to size
   risk, what to watch), not calls.
5. Highest level: rigorous, specific, insightful, original, well structured; no filler, no hype, no clichés.
6. Mention a research result by its authors and year when the source gives them.
7. Use at least 8 different sources if the list allows, including the papers.

Answer as JSON:
{{"title": "final English title (max 90 chars), no numbers",
  "dek": "one sentence on what the reader will learn (max 200 chars), no numbers and no claims of fact",
  "sections": [{{"h": "heading", "kind": "context|concept|evidence|practice|example|risks",
                 "blocks": [{{"t": "paragraph text, 2-5 sentences", "type": "p|li|tip|warn", "c": ["S3", "S7"],
                              "calc": [{{"expr": "3770.9 / 3679.7", "result": "1.0248", "given": {{}}}}]}}]}}],
  "checklist": [{{"t": "one practical step", "c": []}}],
  "mistakes": [{{"t": "a common mistake and why it hurts", "c": []}}],
  "terms": [{{"term": "key term", "def": "one-sentence definition", "c": ["S2"]}}]}}
Use "li" for list items (consecutive li blocks form a list), "tip" for a highlighted practical tip, "warn" for a risk warning.
"calc" is optional: only + - * / and brackets on plain numbers; every number in "expr" comes from the block's cited
excerpts or from "given" (e.g. {{"hypothetical account (USD)": 10000, "risk per trade (%)": 1}}); "result" is written
with the decimals the text uses. Omit "calc" when the block computes nothing.
Aim for {words} words in total."""
    a, _ = gem(prompt, think="high", temperature=0.5, max_tokens=24000)
    if not isinstance(a, dict) or not a.get("sections"):
        raise RuntimeError("article came back empty")
    return a


# --------------------------------------------------------------------------------------------- 5. verify
NUM = re.compile(r"(?<![\w.])[-+−]?\$?\d[\d,]*(?:\.\d+)?")


def _nums(text):
    out = []
    for m in NUM.finditer(text or ""):
        raw = m.group(0).replace("$", "").replace(",", "").replace("−", "-").lstrip("+")
        try:
            out.append((abs(float(raw)), len(raw.split(".")[1]) if "." in raw else 0))
        except ValueError:
            pass
    return out


def numbers_ok(text, excerpts):
    """every number in the text appears in a cited excerpt (same value at the same precision); small counts and years pass"""
    pool = []
    for m in re.finditer(r"\d[\d,]*(?:\.\d+)?", " ".join(excerpts)):
        try:
            pool.append(abs(float(m.group(0).replace(",", ""))))
        except ValueError:
            pass
    for v, d in _nums(text):
        if d == 0 and (v <= 12 or 1800 <= v <= 2100):
            continue
        if not any(round(p, d) == v or abs(p - v) < 1e-9 for p in pool):
            return False, v
    return True, None


MARKS = re.compile(r"\s*[\[(]\s*S\s*[\d۰-۹٠-٩]+(?:\s*[,،;]\s*S?\s*[\d۰-۹٠-٩]+)*\s*[\])]")


def strip_marks(x):
    """the writer's internal source ids ([S7, S8]) never reach the reader; the numbered buttons carry the sources"""
    if isinstance(x, str):
        return re.sub(r"\s+([.,;:!?،؛])", r"\1", MARKS.sub("", x)).strip()
    if isinstance(x, list):
        return [strip_marks(v) for v in x]
    if isinstance(x, dict):
        return {k: strip_marks(v) for k, v in x.items()}
    return x


_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
FREE = {1.0, 2.0, 3.0, 4.0, 5.0, 10.0, 12.0, 52.0, 100.0, 252.0, 365.0, 1000.0}   # units: percent, days, weeks


def safe_eval(expr):
    """+ - * / and brackets on plain numbers, nothing else; returns (value, literals)"""
    e2 = str(expr).replace("×", "*").replace("÷", "/").replace("−", "-").replace(",", "").replace("%", "")
    lits = []

    def ev(n):
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
            lits.append(float(n.value))
            return float(n.value)
        if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.left), ev(n.right))
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, (ast.USub, ast.UAdd)):
            v = ev(n.operand)
            return -v if isinstance(n.op, ast.USub) else v
        raise ValueError("only + - * / on numbers")
    if len(e2) > 200:
        raise ValueError("too long")
    return ev(ast.parse(e2, mode="eval").body), lits


def check_calcs(b, excerpts, prior=None):
    """keep the calculations whose inputs come from the cited excerpts (or are stated hypothetical round numbers) and whose
    result is right; return the figures they add (results and hypotheticals) as extra text for the number check"""
    pool = []
    for m in re.finditer(r"\d[\d,]*(?:\.\d+)?", " ".join(excerpts)):
        try:
            pool.append(abs(float(m.group(0).replace(",", ""))))
        except ValueError:
            pass
    ok, extra = [], []
    for c in (b.get("calc") or [])[:4]:
        if not isinstance(c, dict):
            continue
        given = {}
        for k, v in (c.get("given") or {}).items():
            try:
                fv = float(str(v).replace(",", ""))
            except ValueError:
                continue
            if len(f"{abs(fv):.10g}".replace(".", "").replace("-", "").strip("0")) <= 2:   # hypotheticals are round numbers
                given[str(k)[:60]] = fv
        try:
            val, lits = safe_eval(c.get("expr", ""))
            res_s = str(c.get("result", "")).replace(",", "").replace("%", "").strip()
            res = float(res_s)
        except (ValueError, SyntaxError, ZeroDivisionError, TypeError):
            continue
        d = len(res_s.split(".")[1]) if "." in res_s else 0
        if abs(val - res) > 0.5 * 10 ** -d + 1e-9:
            print(f"  calculation dropped (wrong result): {c.get('expr')} = {c.get('result')} (is {val:.6g})")
            continue
        def known(x):
            ax = abs(x)
            return (ax in FREE or ax in {abs(g) for g in given.values()} or any(abs(p - ax) < 1e-9 for p in prior or [])
                    or any(abs(p - ax) < 1e-9 or abs(p - ax * 100) < 1e-7 for p in pool))
        if not all(known(x) for x in lits):
            print(f"  calculation dropped (an input no source gives): {c.get('expr')}")
            continue
        shown = re.sub(r"\s+", " ", str(c["expr"]).replace("*", "×").replace("/", "÷")).strip()
        ok.append({"expr": shown, "result": str(c.get("result")).strip(), "given": given})
        if prior is not None:                       # a later step of the worked example may use this result
            prior.extend([abs(res)] + [abs(g) for g in given.values()])
        extra.append(f"{res_s} " + " ".join(str(g) for g in given.values()))
    b["calc"] = ok
    return extra


def blocks_of(a):
    """every citable piece of the article, with a setter so the verified text can be put back"""
    out = []
    for si, s in enumerate(a.get("sections") or []):
        for bi, b in enumerate(s.get("blocks") or []):
            out.append((("sections", si, "blocks", bi), b))
    for k in ("checklist", "mistakes"):
        for i, b in enumerate(a.get(k) or []):
            out.append(((k, i), b))
    for i, b in enumerate(a.get("terms") or []):
        out.append((("terms", i), b))
    return out


def text_of(b):
    return b.get("t") if "t" in b else f"{b.get('term')}: {b.get('def')}"


def verify(a, by_id):
    items = blocks_of(a)
    # unknown ids out
    extras, prior = {}, []
    for j, (_, b) in enumerate(items):
        b["c"] = [c for c in dict.fromkeys(b.get("c") or []) if c in by_id]
        for k in ("t", "term", "def"):
            if k in b:
                b[k] = strip_marks(b[k])
        extras[j] = check_calcs(b, [by_id[c]["excerpt"] for c in b["c"]], prior)
        if b.get("calc"):
            extras[j] = extras[j] + [" ".join(str(x) for x in prior)]
    verdicts = {}
    for start in range(0, len(items), 25):
        batch = items[start:start + 25]
        payload = []
        for j, (_, b) in enumerate(batch, start):
            item = {"i": j, "text": text_of(b), "sources": [{"id": c, "excerpt": by_id[c]["excerpt"]} for c in b["c"]]}
            if b.get("calc"):
                item["calculations"] = b["calc"]
            payload.append(item)
        prompt = f"""You are a strict fact-checker for a financial-education site. For each item, compare its text with the excerpts of
the sources it cites (and only those).

- "supported": every factual statement is backed by the excerpts, and every number appears in them exactly.
- "partial": some of it is backed; return "text" rewritten to keep ONLY what the excerpts back (same style, same length or
  shorter, numbers copied exactly from the excerpts).
- "unsupported": nothing factual in it is backed.
Items with no sources may only contain general method or reasoning (how to measure, how to manage risk, a definition of a
calculation, a caution). If such an item states facts about the world (events, statistics, research findings, prices), mark
it "partial" and remove those facts, or "unsupported" if nothing is left.
Some items carry "calculations": the site has already re-done the arithmetic and checked that each input comes from the
excerpts or is a hypothetical round number listed under "given". A result of such a calculation counts as backed. A
hypothetical number is acceptable only if the text clearly says it is hypothetical or an example.
Also flag as "partial" (and fix) any sentence that tells the reader to buy or sell something, and any method the excerpts
present as one study's proposal but the text presents as standard practice.

Items: {json.dumps(payload, ensure_ascii=False)}

Answer as JSON: [{{"i": 0, "verdict": "supported|partial|unsupported", "text": "only for partial", "why": "short reason"}}]"""
        try:
            res, _ = gem(prompt, think="medium", temperature=0.1)
        except RuntimeError as ex:
            print("verify batch failed:", ex)
            res = []
        for r in res if isinstance(res, list) else []:
            if isinstance(r, dict) and isinstance(r.get("i"), int):
                verdicts[r["i"]] = r
    drop, report = set(), {"supported": 0, "partial": 0, "unsupported": 0, "unchecked": 0, "numbers": 0}
    for j, (path, b) in enumerate(items):
        v = verdicts.get(j)
        if not v:
            report["unchecked"] += 1
            drop.add(j)                       # what the checker never saw does not go out
            continue
        vd = v.get("verdict")
        if vd == "unsupported":
            report["unsupported"] += 1
            drop.add(j)
            continue
        if vd == "partial":
            report["partial"] += 1
            new = (v.get("text") or "").strip()
            if not new:
                drop.add(j)
                continue
            if "t" in b:
                b["t"] = new
            else:
                b["def"] = new.split(":", 1)[1].strip() if ":" in new else new
        else:
            report["supported"] += 1
        exs = [by_id[c]["excerpt"] for c in b["c"]] + extras.get(j, [])
        ok, bad = numbers_ok(text_of(b), exs)
        if not ok:
            # take out the sentences that carry the number nobody cited
            if "t" in b:
                sents = re.split(r"(?<=[.!?])\s+", b["t"])
                keep = [s for s in sents if numbers_ok(s, exs)[0]]
                if keep and len(" ".join(keep)) > 40:
                    b["t"] = " ".join(keep)
                    report["numbers"] += 1
                    continue
            report["numbers"] += 1
            drop.add(j)
    # remove dropped pieces (from the end, so indexes hold)
    for j in sorted(drop, reverse=True):
        path, _ = items[j]
        if path[0] == "sections":
            del a["sections"][path[1]]["blocks"][path[3]]
        else:
            del a[path[0]][path[1]]
    a["sections"] = [s for s in a["sections"] if s.get("blocks")]
    return report


def renumber(a, by_id):
    """sources in order of first citation -> 1..n; uncited sources leave"""
    order = []
    for _, b in blocks_of(a):
        for c in b.get("c") or []:
            if c not in order:
                order.append(c)
    num = {c: i + 1 for i, c in enumerate(order)}
    for _, b in blocks_of(a):
        b["c"] = [num[c] for c in b.get("c") or []]
    refs = []
    for c in order:
        s = dict(by_id[c])
        s["n"] = num[c]
        s.pop("id", None)
        refs.append(s)
    return refs


# --------------------------------------------------------------------------------------------- 6. translate
def strings_of(a):
    out = {"title": a["title"], "dek": a["dek"], "sections": [], "checklist": [], "mistakes": [],
           "terms": []}
    for s in a["sections"]:
        out["sections"].append({"h": s["h"], "t": [b["t"] for b in s["blocks"]]})
    out["checklist"] = [b["t"] for b in a.get("checklist") or []]
    out["mistakes"] = [b["t"] for b in a.get("mistakes") or []]
    out["terms"] = [[b["term"], b["def"]] for b in a.get("terms") or []]
    return out


def same_shape(x, y):
    if isinstance(x, dict):
        return isinstance(y, dict) and set(x) == set(y) and all(same_shape(x[k], y[k]) for k in x)
    if isinstance(x, list):
        return isinstance(y, list) and len(x) == len(y) and all(same_shape(i, j) for i, j in zip(x, y))
    return isinstance(y, str) and bool(y.strip())


def translate(a, lang):
    src = strings_of(a)
    prompt = f"""Translate this financial-education article from English into {LANG_NAME[lang]}.
- Keep the JSON structure exactly: same keys, same number of items in every list, strings only.
- Accurate and natural; standard financial terms as professionals in that language use them (for example long/short, stop-loss,
  take-profit, yield, inflation, central bank, volatility). Keep tickers (BTC, SPX, EUR/USD), source names, author names and
  journal names in Latin letters.
- Keep every number exactly as written (Western digits, same decimals); do not convert units or currencies.
- Do not add or remove anything.

{json.dumps(src, ensure_ascii=False)}"""
    if lang == "ckb":
        prompt = prompt.replace("- Do not add or remove anything.", "- Do not add or remove anything." + ckb_words.GUIDE)
    for last in (False, True):
        t, _ = gem(prompt, think="low", temperature=0.2, max_tokens=32000)
        if same_shape(src, t):
            if lang == "ckb":                    # Persian and Arabic words the model copied over
                t = ckb_words.walk(t, ckb_words.fix)
                bad = ckb_words.foreign(json.dumps(t, ensure_ascii=False))
                if bad and not last:
                    prompt += "\n\nYour last answer used these words, which are not Sorani; use the Sorani word for each: " + "، ".join(bad[:60])
                    continue
            for k in ("title", "dek"):
                if not re.search(r"[؀-ۿ]", t[k]):
                    break
            else:
                return t
    raise RuntimeError(f"translation to {lang} came back in another shape")


# --------------------------------------------------------------------------------------------- the run
def collect(p, ctx, today):
    found = []
    # data: the figures for the markets the plan names, plus the Fed odds when the subject touches rates
    want = {str(m).upper() for m in p.get("markets") or []}
    for m in ctx["markets"]:
        if m["id"] in want:
            ex = (f"{m['name']} ({m['unit']}), source {m['source']}: daily close {m['close']} on {m['date']}"
                  + "".join(f"; change over {lbl}: {m[k]}%" for k, lbl in (("chg_1d", "1 day"), ("chg_1w", "1 week"),
                                                                           ("chg_1m", "1 month"), ("chg_1y", "1 year"))
                            if m.get(k) is not None) + ". Figures as recorded by entekhab.net from this source.")
            found.append({"kind": "data", "title": f"{m['name']} — {m['source']}", "url": m["url"],
                          "publisher": domain(m["url"]), "date": m["date"], "excerpt": ex})
    if ctx.get("fed") and (p.get("cat") in ("macro", "forex", "indices", "stocks", "commodities")
                           or re.search(r"fed|rate|yield|dollar|inflation", p["title"], re.I)):
        f = ctx["fed"]
        found.append({"kind": "data", "title": "Fed decision markets — Kalshi", "url": f["url"], "publisher": "kalshi.com",
                      "date": today, "excerpt": f"Fed funds target range {f['target_lo']}–{f['target_hi']}%. Market-implied odds "
                      f"for the next meetings: {json.dumps(f['next_meetings'])} ({f['legend']})."})
    for i in p.get("news") or []:
        if isinstance(i, int) and 0 <= i < len(ctx["news"]):
            h = ctx["news"][i]
            found.append({"kind": "news", "title": h["title"], "url": h["url"], "publisher": h["publisher"],
                          "date": h["date"][:10], "excerpt": f"Headline published by {h['publisher']} on {h['date']}: {h['title']}"})
    for c in (p.get("concepts") or [])[:5]:
        w = wikipedia(c)
        if w:
            found.append(w)
    for t in (p.get("classic_papers") or [])[:3]:       # looked up, so a title that does not exist simply finds nothing
        found += openalex(str(t)[:200], n=1)
    for i, q in enumerate((p.get("paper_queries") or [])[:3]):
        found += openalex(q, n=2, recent=(i == 0))
    for q in (p.get("web_questions") or [])[:3]:
        found += grounded(q, today)
    # one copy of each page
    uniq, seen = [], set()
    for s in found:
        k = s["url"].split("#")[0].rstrip("/")
        if k not in seen:
            seen.add(k)
            uniq.append(s)
    print(f"  {len(uniq)} candidate sources; opening every link")
    kept = [x for x in (resolve(s) for s in uniq) if x]
    # grounding redirects can lead two candidates to one page
    out, seen = [], set()
    for s in kept:
        k = s["url"].split("#")[0].rstrip("/")
        if k not in seen:
            seen.add(k)
            out.append(s)
    for i, s in enumerate(out, 1):
        s["id"] = f"S{i}"
    return out


def one(outdir, ctx, today, past, q=None):
    """one article; q = an item of the owner's queue of titles (scripts/articles_queue.py), or None for the site's own pick"""
    cats = [x.get("cat") for x in past[:2] if x.get("cat")]
    print("planning…" + (f" queue #{q['n']}: {q['title']}" if q else ""))
    p = plan_fixed(q, ctx, past, today) if q else plan(ctx, past, today, cats)
    print(f"  subject: {p['title']} [{p['cat']}]")
    sources = collect(p, ctx, today)
    kinds = {k: sum(1 for s in sources if s["kind"] == k) for k in ("paper", "ref", "web", "news", "data")}
    print("  sources kept:", kinds)
    if len(sources) < 6 or kinds["paper"] + kinds["ref"] < 2:
        raise RuntimeError(f"too few checked sources ({kinds}); no article today rather than a weak one")
    by_id = {s["id"]: s for s in sources}
    print("writing…")
    a = write(p, sources, ctx, today, words="1,300 to 1,700" if q else "1,400 to 2,000")
    print("verifying…")
    report = verify(a, by_id)
    print("  verification:", report)
    for k in ("title", "dek"):
        ok, bad = numbers_ok(a.get(k) or "", [s["excerpt"] for s in sources])
        if not ok or not (a.get(k) or "").strip():
            raise RuntimeError(f"the {k} carries a figure no source gives ({bad}); not published")
    words = sum(len(text_of(b).split()) for _, b in blocks_of(a))
    if words < 700 or len(a["sections"]) < 3:
        raise RuntimeError(f"too little survived verification ({words} words); not published")
    if q:
        # the owner's rules (2026-12-23): 4 to 7 minutes of reading, and his six sections in his order
        kinds = [x.get("kind") for x in a["sections"]]
        need = ["context", "concept", "evidence", "practice", "example", "risks"]
        if [k for k in kinds if k in need] != need or words < 760:
            raise RuntimeError(f"not the owner's shape after verification ({words} words, sections {kinds}); not published")
    refs = renumber(a, by_id)
    if len(refs) < 5:
        raise RuntimeError("fewer than five sources are cited after verification; not published")
    tr = {"en": strip_marks(strings_of(a))}
    for lg in LANGS:
        print(f"translating to {lg}…")
        tr[lg] = strip_marks(translate(a, lg))
    if q:
        tr["fa"]["title"] = q["title"]          # the owner's own words, exactly
        slug = f"a{int(q['n']):04d}-{slugify(a['title'])}"
    else:
        slug = f"{today}-{slugify(a['title'])}"
    art = {
        "slug": slug, "date": today, "author": "Omid Dabbaghchi Mokri", "created_at": iso(now()), "cat": p["cat"], "level": p.get("level"),
        "markets": [m for m in p.get("markets") or [] if isinstance(m, str)][:6],
        "snapshot": [m for m in ctx["markets"] if m["id"] in {str(x).upper() for x in p.get("markets") or []}][:6],
        "cites": {"sections": [[b["c"] for b in s["blocks"]] for s in a["sections"]],
                  "types": [[b.get("type", "p") for b in s["blocks"]] for s in a["sections"]],
                  "kinds": [s.get("kind") for s in a["sections"]],
                  "checklist": [b["c"] for b in a.get("checklist") or []],
                  "mistakes": [b["c"] for b in a.get("mistakes") or []],
                  "terms": [b["c"] for b in a.get("terms") or []],
                  "calcs": [[b.get("calc") or [] for b in s["blocks"]] for s in a["sections"]]},
        "text": tr, "refs": refs, "words": words, "read_min": max(3, round(words / 210)),
        "check": report, "models": dict(_used["models"]),
        "method": "machine-written from checked sources; every block verified against the sources it cites",
    }
    ser = chart_series(art["markets"], ctx)
    if ser:
        art["series"] = ser
    if q:
        # hidden until scripts/articles_queue.py --collect gives it its slot (one every 4 hours)
        art.update({"queue_n": int(q["n"]), "queue_by": q.get("by"), "publish_at": "pending"})
        os.makedirs(outdir, exist_ok=True)
        with open(os.path.join(outdir, f"{slug}.json"), "w", encoding="utf-8") as fh:
            json.dump(art, fh, ensure_ascii=False, indent=1)
        print(f"written: {slug} ({words} words, {len(refs)} sources), waiting for its slot")
        return slug
    os.makedirs(outdir, exist_ok=True)
    with open(os.path.join(outdir, f"{slug}.json"), "w", encoding="utf-8") as fh:
        json.dump(art, fh, ensure_ascii=False, indent=1)
    idx = load(os.path.join(outdir, "index.json"), {}) or {}
    items = [x for x in idx.get("items") or [] if x.get("slug") != slug]
    items.insert(0, {"slug": slug, "date": today, "author": "Omid Dabbaghchi Mokri", "cat": p["cat"], "level": p.get("level"), "markets": art["markets"],
                     "title": {lg: tr[lg]["title"] for lg in tr}, "dek": {lg: tr[lg]["dek"] for lg in tr},
                     "read_min": art["read_min"], "n_refs": len(refs)})
    with open(os.path.join(outdir, "index.json"), "w", encoding="utf-8") as fh:
        json.dump({"updated_at": iso(now()), "items": items}, fh, ensure_ascii=False, indent=1)
    print(f"written: {slug} ({words} words, {len(refs)} sources)")
    return slug


# --------------------------------------------------------------------------------------------- extra articles
EXTRA_MAX = int(os.environ.get("ARTICLE_EXTRA_MAX", "10"))          # extra articles a quota day, at most
EXTRA_BACKLOG = int(os.environ.get("ARTICLE_EXTRA_BACKLOG", "3000"))  # site strings waiting to translate before they pause


def quota_day():
    """Google resets the free tier's daily limits at midnight Pacific time"""
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo("America/Los_Angeles")).date().isoformat()
    except Exception:  # noqa: BLE001
        return (dt.datetime.utcnow() - dt.timedelta(hours=8)).date().isoformat()


def extra_gate(outdir):
    """may an extra article be written now? Prints why not."""
    global MODELS
    qd = quota_day()
    st = load(os.path.join(outdir, "_extra.json"), {}) or {}
    if st.get("quota_day") == qd and st.get("spent"):
        print(f"extra article: the keys were already spent this quota day ({qd}); nothing to do")
        return False
    idx = load(os.path.join(outdir, "index.json"), {}) or {}
    made = sum(1 for x in idx.get("items") or [] if x.get("extra") == qd)
    if made >= EXTRA_MAX:
        print(f"extra article: {made} extra articles already this quota day (the most is {EXTRA_MAX})")
        return False
    bl = load(os.path.join(DATA, "i18n", "_backlog.json"), {}) or {}
    if int(bl.get("waiting", 0) or 0) > EXTRA_BACKLOG:
        print(f"extra article: the site's languages have {bl['waiting']:,} strings waiting; they go first")
        return False
    # never the flash-lite models: those are the languages' own (each model has its own daily quota)
    MODELS = [m for m in MODELS if "lite" not in m]
    if not MODELS:
        print("extra article: no model left that the languages do not use")
        return False
    print(f"extra article {made + 1} of at most {EXTRA_MAX} this quota day ({qd}), on {', '.join(MODELS)}")
    return True


def mark_extra(outdir, slug):
    path = os.path.join(outdir, "index.json")
    idx = load(path, {}) or {}
    for x in idx.get("items") or []:
        if x.get("slug") == slug:
            x["extra"] = quota_day()
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(idx, fh, ensure_ascii=False, indent=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=1)
    ap.add_argument("--out", default=os.path.join(DATA, "articles"))
    ap.add_argument("--daily", action="store_true", help="do nothing if today's article is already published")
    ap.add_argument("--extra", action="store_true",
                    help="an extra article from the day's leftover quota (the owner, 2026-12-13): only on the flash "
                         "models the languages do not use, only while the languages are caught up, and it stops for "
                         "the quota day once Google says the keys are spent")
    args = ap.parse_args()
    t = now()
    today = t.date().isoformat()
    if args.extra and not extra_gate(args.out):
        return
    if args.daily:
        idx = load(os.path.join(args.out, "index.json"), {}) or {}
        if any(x.get("date") == today and not x.get("queue_n") for x in idx.get("items") or []):
            print(f"today's article ({today}) is already published; nothing to do")
            return
    print(ai.pool_note())
    ctx = {"markets": market_context(), "fed": fed_context(), "calendar": calendar_context(t), "news": headlines(t)}
    print(f"context: {len(ctx['markets'])} markets, {len(ctx['calendar'])} calendar events, {len(ctx['news'])} headlines")
    done, fails = [], 0
    while len(done) < args.count and fails < args.count + 1:
        try:
            done.append(one(args.out, ctx, today, recent_articles(args.out)))
        except Exception as ex:  # noqa: BLE001
            fails += 1
            print("::warning::article not made:", ex)
    print(f"articles written: {len(done)}; Gemini calls: {_used['calls']} {_used['models']}")
    if args.extra:
        for slug in done:
            mark_extra(args.out, slug)
        ks = ai.keys()
        spent = bool(ks) and all((ai._kid(k), m) in _dead for k in ks for m in MODELS)
        if not done and spent:
            # Google turned every key away on every model these articles use: nothing more this quota day
            with open(os.path.join(args.out, "_extra.json"), "w", encoding="utf-8") as fh:
                json.dump({"quota_day": quota_day(), "spent": True, "at": iso(now())}, fh)
            print("extra article: the keys are spent on these models; the next starts at midnight Pacific")
        elif not done:
            # Google was busy (503s, timeouts) rather than out of quota: the next start tries again in 80 minutes
            print("extra article: none made this run, but the keys still have quota; the next start tries again")
        return
    if not done:
        sys.exit(1)


if __name__ == "__main__":
    main()
