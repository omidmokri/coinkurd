#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
data/home_picks.json: what the homepage shows under its first screen (assets/nx-home.js, "the reading floor").

Owner, 2026-12-24: the two blocks of channel posts leave the homepage; what the site itself is proud of takes their
place, in a proper order. So this file holds one small, ready selection and the browser never loads a big index:

  art    the newest article of each market, one per market, only the ones already published (article_sched)
  learn  four steps, one lesson each: money, keeping it, risk, the Mokri method. Persian opens the academy; Kurdish and
         English open the encyclopedia in their own language (the academy is not in English yet)
  mkt    four questions about today's market, answered with the site's own numbers; a number that is too old is left out
  day    one thing a day: a term, a sentence, a film or book, an indicator
  n      real counts, for the bar

Nothing is written here that the page behind the link does not say. Built with the articles (scripts/build_articles.py
calls it in every workflow), never committed. Test: python3 tests/test_home_picks.py
"""
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import article_sched as AS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LG = ("fa", "ckb", "en")
COL = {"stocks": "#7dd3fc", "forex": "#c4b5fd", "commodities": "#ffd27a", "indices": "#6ee7b7", "crypto": "#f7931a",
       "macro": "#cbd5e1", "risk": "#ff8a80", "psychology": "#f9a8d4", "method": "#5eead4"}
ORDER = ("crypto", "commodities", "stocks", "forex", "macro", "risk", "indices", "psychology", "method")   # the lead first
DIG = {"fa": "۰۱۲۳۴۵۶۷۸۹", "ckb": "٠١٢٣٤٥٦٧٨٩"}
MIXED = re.compile(r"[؀-ۿ][A-Za-z]|[a-z][؀-ۿ]")   # half a word in another script: a slip of the writer


def L(fa, ckb, en):
    return {"fa": fa, "ckb": ckb, "en": en}


def load(*p):
    try:
        with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def num(v, lg, dec=0, sign=False):
    s = f"{abs(v):,.{dec}f}"
    if lg != "en":
        s = "".join(DIG[lg][int(c)] if c.isdigit() else c for c in s).replace(",", "٬").replace(".", "٫")
    neg = round(v, dec) < 0
    return ("−" if neg else "+" if sign and round(v, dec) > 0 else "") + s


def pct(v, lg, dec=0, sign=False):
    s = num(v, lg, dec, sign) + ("%" if lg == "en" else "٪")
    return s if lg == "en" else "\u2066" + s + "\u2069"      # the sign stays on its side inside a right-to-left line


def fresh(day, today, days):
    try:
        return 0 <= (today - date.fromisoformat(str(day)[:10])).days <= days
    except ValueError:
        return False


def cut(t, n=170):
    """the first sentence, or as many whole words as fit"""
    t = re.sub(r"\s+", " ", str(t or "")).strip()
    m = re.match(r".{25,%d}?[.!؟?](?=\s|$)" % n, t)
    if m:
        return m.group(0)
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0] + "…"


# ---------------------------------------------------------------- articles
def articles(now):
    import build_articles as BA
    names, rows = BA.mkt_names(), []
    for x in (load("data", "articles", "index.json") or {}).get("items") or []:
        slug = str(x.get("slug") or "")
        if not re.fullmatch(r"[a-z0-9-]+", slug) or x.get("cat") not in COL:
            continue
        a = load("data", "articles", slug + ".json")
        if a and AS.visible(x, now, a):
            rows.append((AS.sort_key(x, a), x, a))
    rows.sort(key=lambda r: r[0], reverse=True)
    pick = {}
    for _k, x, a in rows:
        t, k = x.get("title") or {}, x.get("dek") or {}
        if x["cat"] in pick or not all(t.get(g) and k.get(g) for g in LG) or MIXED.search(t["fa"] + " " + k["fa"]):
            continue
        ls = BA._series_lines(a)
        ch = None
        if ls:
            ln, pts = ls[0]
            step = max(1, len(pts) // 48)
            keep = pts[::step] + ([pts[-1]] if (len(pts) - 1) % step else [])
            nm = names.get(ln.get("id")) or {}
            ch = {"n": {g: nm.get(g) or ln.get("name") or ln.get("id") or "" for g in LG},
                  "c": round((pts[-1][1] / pts[0][1] - 1) * 100, 1), "p": [float(f"{v:.6g}") for _d, v in keep],
                  "a": pts[0][0].isoformat(), "b": pts[-1][0].isoformat()}
        pick[x["cat"]] = {"u": f"/learn/articles/{slug_of(x)}/", "k": BA.CAT[x["cat"]], "c": COL[x["cat"]],
                          "t": {g: num_t(t[g], g) for g in LG}, "x": {g: num_t(k[g], g) for g in LG},
                          "at": AS.publish_iso(x, a), "m": int(x.get("read_min") or 0), "ch": ch}
    return [pick[c] for c in ORDER if c in pick][:5], len(rows)


def slug_of(x):
    return str(x["slug"])


def num_t(t, lg):
    """plain numbers of a Persian or Kurdish sentence in that language's digits, like the article page prints them"""
    if lg == "en":
        return t
    return re.sub(r"(?<![A-Za-z\d.])\d+(?![A-Za-z\d])", lambda m: "".join(DIG[lg][int(c)] for c in m.group(0)), t)


# ---------------------------------------------------------------- learn: four steps
STEPS = (
    (L("شروع از صفر", "دەستپێک لە سفرەوە", "Start from zero"), "f1-c1-l1", "money"),
    (L("نگه‌داری امن", "پاراستنی ئەمین", "Keep it safe"), "f4-c1-l3", "seed-phrase"),
    (L("مدیریت ریسک", "بەڕێوەبردنی مەترسی", "Manage risk"), "f10-c1-l2", "position-sizing"),
    (L("روش امید دباغچی مکری", "ڕێبازی ئومێد دەباغچی مکری", "The Omid Dabbaghchi Mokri method"), "f13-c1-l1", "body-v"),
)


def learn(terms):
    les = {}
    for x in load("academy", "data", "index.json") or []:
        if isinstance(x, dict) and x.get("s") == "beginner" and x.get("l") not in les:
            les[x["l"]] = x
    out = {g: [] for g in LG}
    for k, lid, tid in STEPS:
        t = terms.get(tid)
        for g in LG:
            if g == "fa" and lid in les:
                out[g].append({"u": f"/academy/{lid.split('-')[0]}/{lid}/", "k": k[g], "t": les[lid]["t"], "x": cut(les[lid].get("x"))})
            elif t:
                out[g].append({"u": term_url(tid, g), "k": k[g], "t": t["t"][g], "x": t["d"][g]})
    return out


def term_url(tid, lg):
    return f"/encyclopedia/t/{'krd' if lg == 'ckb' else lg}/{tid}.html"


# ---------------------------------------------------------------- today's market, with numbers
REG = {"bull": L("صعودی", "بەرزبوونەوە", "Bullish"), "bear": L("نزولی", "دابەزین", "Bearish"),
       "sideways": L("بدون روند", "بێ ڕەوت", "Sideways"), "high_vol": L("پرنوسان", "پڕ هەڵبەز و دابەز", "Highly volatile")}


def market(today):
    out = []
    r = (load("data", "regime.json") or {}).get("now") or {}
    if r.get("top") in REG and fresh(r.get("date"), today, 3) and isinstance(r.get("confidence"), (int, float)):
        c, d = r["confidence"] * 100, int(r.get("days_in") or 0)
        out.append({"u": "/regime/", "k": L("بیت‌کوین الان در چه حالتی است؟", "بیتکۆین ئێستا لە چ دۆخێکدایە؟", "What state is Bitcoin in now?"),
                    "t": {g: REG[r["top"]][g] + {"fa": f"، با احتمال {pct(c, g)}", "ckb": f"، بە ئەگەری {pct(c, g)}", "en": f", {pct(c, g)} likely"}[g] for g in LG},
                    "x": {"fa": f"مدل ما {num(d, 'fa')} روز است همین را می‌گوید؛ بعد از هر حالت چه شده، آن‌جاست.",
                          "ckb": f"مۆدێلەکەمان {num(d, 'ckb')} ڕۆژە هەمان شت دەڵێت؛ دوای هەر دۆخێک چی ڕوویداوە، لەوێیە.",
                          "en": f"Our model has said so for {d} days; what followed each state is on the page."}})
    m = (load("data", "lab.json") or {}).get("memory") or {}
    s = m.get("stats") or {}
    if fresh((m.get("today") or {}).get("date"), today, 3) and s.get("n") and s.get("up30") is not None and s.get("med30") is not None:
        out.append({"u": "/lab/", "k": L("بعد از روزهای شبیه امروز چه شد؟", "دوای ڕۆژە هاوشێوەکانی ئەمڕۆ چی ڕوویدا؟", "What followed days like today?"),
                    "t": {"fa": f"از {num(s['n'], 'fa')} روز مشابه، {num(s['up30'], 'fa')} تا یک ماه بعد بالاتر بودند",
                          "ckb": f"لە {num(s['n'], 'ckb')} ڕۆژی هاوشێوە، {num(s['up30'], 'ckb')} دانەیان مانگێک دواتر بەرزتر بوون",
                          "en": f"Of {s['n']} similar days, {s['up30']} were higher a month later"},
                    "x": {"fa": f"میانهٔ تغییر بیت‌کوین در آن ۳۰ روز: {pct(s['med30'], 'fa', 1, True)}",
                          "ckb": f"ناوەندی گۆڕانی بیتکۆین لەو ٣٠ ڕۆژەدا: {pct(s['med30'], 'ckb', 1, True)}",
                          "en": f"Bitcoin's median change over those 30 days: {pct(s['med30'], 'en', 1, True)}"}})
    ds = [x for x in ((load("data", "etf.json") or {}).get("btc") or {}).get("days") or [] if isinstance(x[1], (int, float))]
    if len(ds) >= 5 and fresh(ds[-1][0], today, 6):
        v, w = ds[-1][1], sum(x[1] for x in ds[-5:])

        def flow(z, g):
            return {"fa": f"{num(abs(z), g, 1)} میلیون دلار {'ورود' if z >= 0 else 'خروج'}",
                    "ckb": f"{num(abs(z), g, 1)} ملیۆن دۆلار {'هاتنەژوورەوە' if z >= 0 else 'چوونەدەرەوە'}",
                    "en": f"${num(abs(z), g, 1)}M {'in' if z >= 0 else 'out'}"}[g]
        out.append({"u": "/etf/", "k": L("پول نهادها (ETF) می‌آید یا می‌رود؟", "پارەی دامەزراوەکان (ETF) دێت یان دەڕوات؟", "Is institutional money (ETFs) coming or going?"),
                    "t": {g: flow(v, g) for g in LG}, "d": ds[-1][0],
                    "x": {"fa": f"صندوق‌های بیت‌کوین آمریکا؛ جمع ۵ روز معاملاتی آخر: {flow(w, 'fa')}",
                          "ckb": f"سندوقەکانی بیتکۆینی ئەمریکا؛ کۆی ٥ ڕۆژی مامەڵەی دوایی: {flow(w, 'ckb')}",
                          "en": f"US Bitcoin ETFs; last 5 trading days together: {flow(w, 'en')}"}})
    a = (load("data", "obs", "age_now.json") or {}).get("summary") or {}
    if fresh(a.get("date"), today, 4) and a.get("side") in ("loss", "profit") and a.get("side_days") and a.get("sopr7"):
        n, ls = int(a["side_days"]), a["side"] == "loss"
        out.append({"u": "/charts/sopr/", "k": L("فروشنده‌ها سود می‌کنند یا ضرر؟", "فرۆشیارەکان قازانج دەکەن یان زیان؟", "Are sellers in profit or loss?"),
                    "t": {"fa": f"{'ضرر' if ls else 'سود'}، {num(n, 'fa')} روز پشت سر هم", "ckb": f"{'زیان' if ls else 'قازانج'}، {num(n, 'ckb')} ڕۆژ لەسەر یەک",
                          "en": f"{'Loss' if ls else 'Profit'}, {n} days in a row"},
                    "x": {g: {"fa": "میانگین ۷روزهٔ SOPR: ", "ckb": "تێکڕای ٧ ڕۆژەی SOPR: ", "en": "7-day average SOPR: "}[g] + num(a["sopr7"], g, 3) for g in LG}})
    return out


# ---------------------------------------------------------------- one thing a day
def daily(today, terms):
    n, out = today.toordinal(), []
    tl = sorted((t for t in terms.values() if all((t.get("t") or {}).get(g) and (t.get("d") or {}).get(g) for g in LG)), key=lambda t: t["i"])
    if tl:
        t = tl[n * 137 % len(tl)]                    # 137 shares no factor with the list's usual sizes: neighbours are not alphabetical
        out.append({"u": {g: term_url(t["i"], g) for g in LG}, "k": L("واژهٔ روز", "وشەی ڕۆژ", "Term of the day"), "t": t["t"], "x": t["d"]})
    q = {g: (load("data", "quotes", g + ".json") or {}).get("quotes") or [] for g in LG}
    if q["fa"] and len({len(v) for v in q.values()}) == 1:
        i = n * 7 % len(q["fa"])
        if len({q[g][i].get("n") for g in LG}) == 1:
            out.append({"u": "/quotes/", "k": L("جملهٔ روز، از امید دباغچی مکری", "ڕستەی ڕۆژ، لە ئومێد دەباغچی مکری", "Line of the day, by Omid Dabbaghchi Mokri"),
                        "t": {g: q[g][i]["t"] for g in LG}, "x": {g: "" for g in LG}})
    lb = [x for x in (load("data", "library.json") or {}).get("items") or [] if x.get("cat") in ("film", "doc", "book") and all((x.get("t") or {}).get(g) and (x.get("l") or {}).get(g) for g in LG)]
    if lb:
        x = lb[n * 11 % len(lb)]
        k = {"film": L("فیلم روز", "فیلمی ڕۆژ", "Film of the day"), "doc": L("مستند روز", "دۆکیۆمێنتاریی ڕۆژ", "Documentary of the day"), "book": L("کتاب روز", "کتێبی ڕۆژ", "Book of the day")}
        out.append({"u": "/library/#lb-" + x["id"], "k": k[x["cat"]], "t": x["t"], "x": x["l"]})
    il = [x for x in (load("data", "indicators.json") or {}).get("items") or [] if all(((x.get("t") or {}).get(g) or {}).get("sum") for g in LG)
          and os.path.exists(os.path.join(ROOT, "indicators", x["id"], "index.html"))]
    if il:
        x = il[n * 5 % len(il)]
        out.append({"u": f"/indicators/{x['id']}/", "k": L("اندیکاتور روز", "ئیندیکەیتەری ڕۆژ", "Indicator of the day"),
                    "t": {g: x["name"] for g in LG}, "x": {g: x["t"][g]["sum"] for g in LG}})
    return out, {"terms": len(tl), "quotes": len(q["fa"]), "inds": len(il)}


def make(now=None):
    now = now or datetime.now(timezone.utc)
    today = now.date()
    terms = {t["i"]: t for t in load("encyclopedia", "index.json") or [] if t.get("i")}
    art, n_art = articles(now)
    day, n = daily((now + timedelta(hours=3, minutes=30)).date(), terms)      # the day turns at midnight in Tehran
    return {"at": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "n": {"art": n_art, **n}, "art": art, "learn": learn(terms),
            "mkt": market(today), "day": day}


def build(now=None, out=None):
    j = make(now)
    with open(out or os.path.join(ROOT, "data", "home_picks.json"), "w", encoding="utf-8") as f:
        json.dump(j, f, ensure_ascii=False, separators=(",", ":"))
    return j


if __name__ == "__main__":
    J = build()
    print("home picks:", len(J["art"]), "articles ·", {g: len(v) for g, v in J["learn"].items()}, "lessons ·", len(J["mkt"]), "market ·", len(J["day"]), "of the day", J["n"])
