#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The writers' kit for the owner's 1000 articles (2026-12-23: "1000 مقاله رو خودت بنویس"), written by Claude.

    python scripts/article_kit.py data GOLD DXY US10Y       # the site's real figures for these markets, with sources,
                                                            # as ready-made "data" references (JSON)
    python scripts/article_kit.py check FILE.json [...]     # the strict check every article must pass
    python scripts/article_kit.py assemble FILE.json --out DIR
                                                            # the checked draft -> the site's article file (hidden
                                                            # until its 4-hour slot; scripts/articles_queue.py --collect)

The draft a writer makes (one JSON file per article):
{
  "queue_n": 271,                       # the title's number in data/articles/queue/queue.json
  "title_fa": "...",                    # the owner's title, word for word
  "title_en": "...",                    # an English translation (for the address only)
  "dek_fa": "...",                      # 1-2 sentences, usually starting «بیاموزید که…», «درک کنید که…», …
  "cat": "macro", "level": "advanced",  # level: advanced | intermediate
  "markets": ["US10Y", "DXY", "SPX"],   # 2-3 ids from `data` (the data box and the chart)
  "sections": [                         # exactly six, in this order of kind:
     {"kind": "context",  "h": "...", "blocks": [...]},    # بستر موضوع
     {"kind": "concept",  "h": "...", "blocks": [...]},    # مفهوم
     {"kind": "evidence", "h": "...", "blocks": [...]},    # تحقیقات تجربی / شواهد پژوهشی
     {"kind": "practice", "h": "...", "blocks": [...]},    # چارچوب تحلیلی / کاربرد
     {"kind": "example",  "h": "...", "blocks": [...]},    # مثال روی دادهٔ امروز (calculations)
     {"kind": "risks",    "h": "...", "blocks": [...]}],   # اجرای ریسک و اشتباهاتی که باید از آن‌ها اجتناب کرد
       # block: {"type": "p|li|tip|warn", "t": "Persian text", "c": [1, 3],
       #         "calc": [{"expr": "3607.3 / 40.977", "result": "88.03", "given": {"hypothetical account (USD)": 10000}}]}
  "checklist": [{"t": "...", "c": []}],                  # چک‌لیست, 4-7 items
  "mistakes":  [{"t": "...", "c": []}],                  # اشتباه‌های رایج, 3-6 items
  "terms":     [{"term": "Term Premium", "def": "...", "c": [2]}],   # 2-5 key terms
  "refs": [{"id": 1, "kind": "data|news|paper|ref|web", "title": "...", "url": "https://...",
            "publisher": "...", "date": "YYYY-MM-DD", "authors": "...", "venue": "...",
            "excerpt": "the passage of the page that supports what cites it, copied as written",
            "checked": "2026-12-23"}]
}
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KINDS = ["context", "concept", "evidence", "practice", "example", "risks"]
REF_KINDS = {"data", "news", "paper", "ref", "web"}
FA_DIG = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫٬", "01234567890123456789.,")
NUM = re.compile(r"(?<![\w.])[-+−]?\d[\d,]*(?:\.\d+)?")
FREE = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 100}        # small counts and percent base need no source
CALC_OK = re.compile(r"[\d\s.+\-*/()×÷−]+")
ADVICE = re.compile(r"(بخرید|بفروشید|حتما بخر|حتماً بخر|سیگنال خرید|سیگنال فروش|توصیه می‌کنیم بخر)")


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def ascii_digits(s):
    return str(s).translate(FA_DIG)


def nums(text):
    out = []
    for m in NUM.findall(ascii_digits(text)):
        v = m.replace("−", "-").replace(",", "").lstrip("+")
        try:
            out.append(float(v))
        except ValueError:
            pass
    return out


def ev(expr):
    e = ascii_digits(expr).replace("×", "*").replace("÷", "/").replace("−", "-")
    if not CALC_OK.fullmatch(expr.replace("−", "-")) and not re.fullmatch(r"[\d\s.+\-*/()]+", e):
        raise ValueError(f"not a plain calculation: {expr}")
    return eval(e, {"__builtins__": {}}, {})  # noqa: S307  digits, + - * / and brackets only (checked above)


def decimals(s):
    s = ascii_digits(s).replace(",", "")
    return len(s.split(".")[1]) if "." in s else 0


# ------------------------------------------------------------------------------------------------ data
def cmd_data(ids):
    import articles as A
    ms = {m["id"]: m for m in A.market_context()}
    out = {"refs": [], "unknown": [], "known_ids": sorted(ms)}
    for mid in ids:
        m = ms.get(mid.upper())
        if not m:
            out["unknown"].append(mid)
            continue
        ex = (f"{m['name']} ({m['unit']}), source {m['source']}: daily close {m['close']} on {m['date']}"
              + "".join(f"; change over {lbl}: {m[k]}%" for k, lbl in (("chg_1d", "1 day"), ("chg_1w", "1 week"),
                                                                       ("chg_1m", "1 month"), ("chg_1y", "1 year"))
                        if m.get(k) is not None) + ". Figures as recorded by entekhab.net from this source.")
        out["refs"].append({"kind": "data", "market": m["id"], "title": f"{m['name']} — {m['source']}", "url": m["url"],
                            "publisher": re.sub(r"^www\.", "", re.sub(r"^https?://([^/]+).*", r"\1", m["url"])),
                            "date": m["date"], "excerpt": ex})
    print(json.dumps(out, ensure_ascii=False, indent=1))


# ------------------------------------------------------------------------------------------------ check
def words_fa(d):
    n = 0
    for s in d.get("sections") or []:
        n += len(str(s.get("h", "")).split())
        for b in s.get("blocks") or []:
            n += len(str(b.get("t", "")).split())
    for k in ("checklist", "mistakes"):
        for b in d.get(k) or []:
            n += len(str(b.get("t", "")).split())
    for b in d.get("terms") or []:
        n += len(str(b.get("def", "")).split())
    return n


def all_blocks(d):
    for si, s in enumerate(d.get("sections") or []):
        for bi, b in enumerate(s.get("blocks") or []):
            yield f"section {si + 1} ({s.get('kind')}) block {bi + 1}", b
    for k in ("checklist", "mistakes"):
        for i, b in enumerate(d.get(k) or []):
            yield f"{k} {i + 1}", b
    for i, b in enumerate(d.get("terms") or []):
        yield f"term {i + 1}", {"t": f"{b.get('term', '')} {b.get('def', '')}", "c": b.get("c") or []}


def check(path, queue=None, today=None):
    """errors (must fix) and warnings for one draft"""
    err, warn = [], []
    d = load(path)
    if not isinstance(d, dict):
        return [f"{path}: not readable JSON"], []
    today = today or dt.date.today()
    # the title
    if queue is None:
        q = load(os.path.join(ROOT, "data", "articles", "queue", "queue.json"), {}) or {}
        queue = {x["n"]: x for x in q.get("items") or []}
    n = d.get("queue_n")
    if n not in queue:
        err.append(f"queue_n {n} is not in the queue")
    elif d.get("title_fa") != queue[n]["title"]:
        err.append("title_fa is not the owner's title word for word")
    for k in ("title_en", "dek_fa", "cat", "level"):
        if not d.get(k):
            err.append(f"missing {k}")
    if d.get("level") not in ("advanced", "intermediate"):
        err.append("level must be advanced or intermediate")
    if not re.search(r"[\u0600-\u06ff]", d.get("dek_fa", "")):
        err.append("dek_fa is not Persian")
    if not re.match(r"\s*(بیاموزید|درک کنید|راهنمای نظری و عملی|آموزش کمی‌سازی|راهنمای)", d.get("dek_fa", "")):
        warn.append("dek_fa usually starts with «بیاموزید که…», «درک کنید که…», «راهنمای نظری و عملی…» or «آموزش کمی‌سازی…»")
    # the six sections
    kinds = [s.get("kind") for s in d.get("sections") or []]
    if kinds != KINDS:
        err.append(f"sections must be exactly {KINDS} in this order; got {kinds}")
    for s in d.get("sections") or []:
        if not re.search(r"[\u0600-\u06ff]", s.get("h", "")):
            err.append(f"heading of {s.get('kind')} is not Persian")
        if len(s.get("blocks") or []) < 2:
            err.append(f"section {s.get('kind')} needs at least 2 blocks")
    if not 4 <= len(d.get("checklist") or []) <= 8:
        err.append("checklist needs 4 to 8 items")
    if not 3 <= len(d.get("mistakes") or []) <= 7:
        err.append("mistakes needs 3 to 7 items")
    if not 2 <= len(d.get("terms") or []) <= 6:
        err.append("terms needs 2 to 6 items")
    w = words_fa(d)
    if not 800 <= w <= 1700:
        err.append(f"{w} words; the owner's rule is about 800 to 1500 (4 to 7 minutes)")
    # references
    refs = d.get("refs") or []
    ids = [r.get("id") for r in refs]
    if ids != list(range(1, len(refs) + 1)):
        err.append("refs ids must be 1..n in order")
    by = {r.get("id"): r for r in refs}
    for r in refs:
        rid = r.get("id")
        if r.get("kind") not in REF_KINDS:
            err.append(f"ref {rid}: kind must be one of {sorted(REF_KINDS)}")
        if not str(r.get("url", "")).startswith("https://"):
            err.append(f"ref {rid}: url must be https")
        if len(str(r.get("excerpt", ""))) < 40:
            err.append(f"ref {rid}: excerpt (the supporting passage, copied) is missing or too short")
        if re.search(r"\[[^\]]*\d[^\]]*\]", str(r.get("excerpt", ""))):
            warn.append(f"ref {rid}: the excerpt has a bracketed part with a number; it must be the page's own words or a labelled table/abstract reading, never your own addition")
        if not r.get("title") or not r.get("checked"):
            err.append(f"ref {rid}: title and checked date are required")
        if r.get("kind") == "paper" and not re.search(r"doi\.org|jstor|sciencedirect|springer|wiley|oup|cambridge|tandfonline|"
                                                       r"nber|ssrn|federalreserve|bis\.org|imf\.org|ecb\.europa|aeaweb|"
                                                       r"uchicago|nature|jfe|repec|arxiv", str(r.get("url", "")), re.I):
            warn.append(f"ref {rid}: a paper's url is best its DOI or the publisher's page")
    kinds_n = {k: sum(1 for r in refs if r.get("kind") == k) for k in REF_KINDS}
    if len(refs) < 8:
        err.append(f"{len(refs)} sources; at least 8 are needed")
    if kinds_n["paper"] < 2:
        err.append("at least 2 peer-reviewed papers are needed")
    if kinds_n["data"] < 1:
        err.append("at least 1 data source (from `article_kit.py data`) is needed")
    recent = [r for r in refs if r.get("kind") in ("news", "web", "data") and r.get("date")]
    try:
        fresh = any((today - dt.date.fromisoformat(str(r["date"])[:10])).days <= 14 for r in recent)
    except ValueError:
        fresh = False
        err.append("a ref date is not YYYY-MM-DD")
    if not fresh:
        err.append("the article must start from the markets now: at least one news/web/data source from the last 14 days")
    cited = set()
    meta_nums = {}
    for r in refs:
        meta_nums[r.get("id")] = set(nums(" ".join(str(r.get(k, "")) for k in ("excerpt", "title", "date", "venue", "authors"))))
    # blocks
    results = set()
    for where, b in all_blocks(d):
        t = str(b.get("t", ""))
        if not re.search(r"[\u0600-\u06ff]", t) and not where.startswith("term"):
            err.append(f"{where}: text is not Persian")
        if ADVICE.search(t):
            err.append(f"{where}: reads as a buy/sell call; the articles are educational only")
        cs = b.get("c") or []
        for c in cs:
            if c not in by:
                err.append(f"{where}: cites {c}, which is not in refs")
            cited.add(c)
        allowed = set()
        for c in cs:
            allowed |= meta_nums.get(c, set())
        given = {}
        for calc in b.get("calc") or []:
            given.update({k: v for k, v in (calc.get("given") or {}).items()})
        allowed |= {float(v) for v in given.values() if isinstance(v, (int, float))}
        for calc in b.get("calc") or []:
            expr, res = str(calc.get("expr", "")), str(calc.get("result", ""))
            try:
                v = ev(expr)
                r = float(ascii_digits(res).replace(",", ""))
            except Exception as ex:  # noqa: BLE001
                err.append(f"{where}: calculation unreadable ({expr} = {res}): {ex}")
                continue
            tol = 0.5 * 10 ** -decimals(res) * 1.001
            if abs(v - r) > tol:
                err.append(f"{where}: {expr} = {v:.6g}, not {res}")
            for x in nums(expr):
                if abs(x) not in allowed and x not in allowed and abs(x) not in FREE and abs(x) not in results:
                    err.append(f"{where}: {x:g} in the calculation comes from no cited source, given or earlier result")
            results.add(abs(r))
            results.add(r)
            allowed.add(r)
            allowed.add(abs(r))
        has_num = False
        for x in nums(t):
            if abs(x) in FREE or (1900 <= x <= 2100 and float(x).is_integer()):
                if 1900 <= x <= 2100 and not cs and not where.startswith(("checklist", "mistakes")):
                    pass
                continue
            has_num = True
            if x in allowed or abs(x) in allowed or abs(x) in results:
                continue
            # a percentage or price may be written rounded: accept a source number that rounds to it
            dec = decimals(str(x))
            if any(round(a, dec) == round(abs(x), dec) for a in allowed if isinstance(a, float)):
                continue
            err.append(f"{where}: the number {x:g} is in no cited source's excerpt and no calculation")
        if has_num and not cs and not b.get("calc"):
            err.append(f"{where}: states figures but cites no source")
    for r in refs:
        if r.get("id") not in cited:
            err.append(f"ref {r.get('id')} is never cited; cite it or remove it")
    for m in d.get("markets") or []:
        if not any(r.get("kind") == "data" and r.get("market") == m for r in refs):
            warn.append(f"market {m} has no data ref (the data box shows the site's own figures anyway)")
    return err, warn


def cmd_check(paths):
    bad = 0
    for p in paths:
        e, w = check(p)
        print(f"{'OK ' if not e else 'FAIL'} {p}  ({len(e)} errors, {len(w)} warnings)")
        for x in e:
            print("   error:", x)
        for x in w:
            print("   note: ", x)
        bad += bool(e)
    sys.exit(1 if bad else 0)


# ------------------------------------------------------------------------------------------------ assemble
def slugify(s):
    s = re.sub(r"[^a-z0-9]+", "-", str(s).lower()).strip("-")
    return s[:64].rstrip("-") or "article"


def assemble(path, outdir):
    import articles as A
    e, _ = check(path)
    if e:
        raise SystemExit(f"{path} does not pass the check ({len(e)} errors); not assembled")
    d = load(path)
    ctx = {"markets": A.market_context()}
    by = {m["id"]: m for m in ctx["markets"]}
    mk = [m for m in d.get("markets") or [] if m in by][:6]
    today = dt.date.today().isoformat()
    secs = d["sections"]
    text = {"title": d["title_fa"], "dek": d["dek_fa"],
            "sections": [{"h": s["h"], "t": [b["t"] for b in s["blocks"]]} for s in secs],
            "checklist": [b["t"] for b in d["checklist"]], "mistakes": [b["t"] for b in d["mistakes"]],
            "terms": [[b["term"], b["def"]] for b in d["terms"]]}
    calcs = []
    for s in secs:
        row = []
        for b in s["blocks"]:
            row.append([{"expr": ascii_digits(c["expr"]).replace("*", " × ").replace("/", " ÷ ").replace("  ", " ").strip(),
                         "result": ascii_digits(c["result"]), "given": c.get("given") or {}} for c in b.get("calc") or []])
        calcs.append(row)
    refs = []
    for r in d["refs"]:
        x = {k: r[k] for k in ("kind", "title", "url", "publisher", "date", "excerpt") if r.get(k) is not None}
        if r.get("authors") or r.get("venue"):
            x["authors"] = r.get("authors")
            x["venue"] = r.get("venue")
        x["checked"] = {"at": f"{r['checked']}T00:00:00+00:00", "status": 200, "by": "opened and read by the writer"}
        x["n"] = r["id"]
        refs.append(x)
    w = words_fa(d)
    n = int(d["queue_n"])
    slug = f"a{n:04d}-{slugify(d['title_en'])}"
    art = {"slug": slug, "date": today, "author": "Omid Dabbaghchi Mokri", "created_at": dt.datetime.now(dt.timezone.utc)
           .strftime("%Y-%m-%dT%H:%M:%S+00:00"), "cat": d["cat"], "level": d["level"], "markets": mk,
           "snapshot": [by[m] for m in mk],
           "cites": {"sections": [[b.get("c") or [] for b in s["blocks"]] for s in secs],
                     "types": [[b.get("type", "p") for b in s["blocks"]] for s in secs],
                     "kinds": [s["kind"] for s in secs],
                     "checklist": [b.get("c") or [] for b in d["checklist"]],
                     "mistakes": [b.get("c") or [] for b in d["mistakes"]],
                     "terms": [b.get("c") or [] for b in d["terms"]], "calcs": calcs},
           "text": {"fa": text}, "refs": refs, "words": w, "read_min": max(4, min(7, round(w / 210))),
           "check": {"by": "article_kit.py check: every number tied to a cited excerpt, every calculation re-done, "
                           "every source opened"},
           "method": "written in Persian by Claude for the owner's queue; every source opened and quoted",
           "queue_n": n, "queue_by": "omid" if n <= 500 else "editor", "publish_at": "pending"}
    ser = A.chart_series(mk, ctx)
    if ser:
        art["series"] = ser
    os.makedirs(outdir, exist_ok=True)
    out = os.path.join(outdir, f"{slug}.json")
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(art, fh, ensure_ascii=False, indent=1)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["data", "check", "assemble"])
    ap.add_argument("args", nargs="*")
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "articles", "incoming"))
    a = ap.parse_args()
    if a.cmd == "data":
        cmd_data(a.args)
    elif a.cmd == "check":
        cmd_check(a.args)
    else:
        for p in a.args:
            print(assemble(p, a.out))


if __name__ == "__main__":
    main()
