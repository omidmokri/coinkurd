# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
Omid Dabbaghchi Mokri's own work in every language of the site (owner, 2026-12-23: «all my articles and quotes into
all 66 languages + Sorani», by Gemini). Run by .github/workflows/owner-l10n.yml on the site's free Gemini key pool.

Two queues, one run working on both:

  articles  the owner's queue articles (data/articles/a*.json) are written in Persian only. Each gets its English
            and its Sorani (text.en, text.ckb), translated from the Persian with the article's exact shape kept
            (same sections, paragraphs, list items, terms), soonest-to-publish first, so every article has them
            before it goes live. The site's language layer (scripts/i18n_site.py) then carries the English page
            into the other 63 languages, as it does for every page of the site.
  quotes    the 1000 quotes (data/quotes/en.json) into each of the site's other languages, 50 to a request,
            written to data/quotes/<code>.json; /quotes/ and «فضای من» read that file.

Nothing is kept that fails its check:
  articles  the same number of strings back; every number of a Persian string (Persian digits read as Western)
            still in its translation; Omid's quotes inside an article are not retranslated: they are held out of the
            request and put back in his own approved wording of that language (data/quotes/<lg>.json, by number);
            his name as he writes it in that language; English with no Arabic letters, Sorani in its own alphabet.
  quotes    pro_l10n.check(): the language's own alphabet, no stray Arabic/Persian letters, not the English handed
            back; every number of the English still there; the numbering untouched.

His name stays his: «امید دباغچی مکری» / «ئومێد دەباغچی مکری» / "Omid Dabbaghchi Mokri" in every other language.

CLI:  python3 scripts/owner_l10n.py [--seconds 1200] [--articles N] [--quote-batches N] [--status]
      FAKE=1 … translates nothing: each string comes back unchanged (structure test, no Gemini)
"""
import argparse
import glob
import json
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai  # noqa: E402
import pro_l10n  # noqa: E402
import pro_langs  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADIR = os.path.join(ROOT, "data", "articles")
QDIR = os.path.join(ROOT, "data", "quotes")
FAKE = os.environ.get("FAKE", "") == "1"
AUTHOR = {"fa": "امید دباغچی مکری", "ckb": "ئومێد دەباغچی مکری", "en": "Omid Dabbaghchi Mokri"}
ART_LANGS = {"en": "English", "ckb": "Central Kurdish (Sorani), in the Arabic-based Sorani alphabet as written in Iraqi Kurdistan"}
QBATCH = 50
_lock = threading.Lock()

FA_DIG = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫٬", "01234567890123456789.,")
NUM = re.compile(r"\d+(?:[.,]\d+)*")
ARAB = re.compile(r"[\u0600-\u06ff]")


def west(s):
    return (s or "").translate(FA_DIG)


def nums(s):
    """the numbers of a string, as plain digits (1,000 and 1000 count as the same)"""
    return {x.replace(",", "") for x in NUM.findall(west(s))}


def load(p, d=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return d


def dump(p, obj, compact=False):
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if compact:                                       # the quote files, in the shape of data/quotes/en.json
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, p)


def quote_files():
    """{lang: {n: text}} for the quote files there are"""
    out = {}
    for p in glob.glob(os.path.join(QDIR, "*.json")):
        d = load(p, {}) or {}
        out[os.path.basename(p)[:-5]] = {q["n"]: q["t"] for q in d.get("quotes") or [] if q.get("t")}
    return out


# ------------------------------------------------------------------------------------------------------ Gemini
class Pool:
    """one worker per key, each on the models in turn; a key that reaches its day's limit on a model stops using it"""

    def __init__(self):
        self.keys = ai.keys()
        self.models = [m for m in (os.environ.get("OWNER_L10N_MODELS") or
                                   "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest").split(",") if m]
        self.dead = set()
        self.calls = self.fails = 0

    def live(self):
        return any((ai._kid(k), m) not in self.dead for k in self.keys for m in self.models)

    def ask(self, key, prompt, max_tokens):
        for m in self.models:
            if (ai._kid(key), m) in self.dead:
                continue
            try:
                with _lock:
                    self.calls += 1
                return ai.generate_with(key, prompt, as_json=True, temperature=0.2, max_tokens=max_tokens,
                                        tries=2, timeout=180, mname=m)
            except ai.QuotaError:
                with _lock:
                    self.dead.add((ai._kid(key), m))
            except ai.RateLimited:
                time.sleep(20)
                return None
            except Exception as ex:  # noqa: BLE001
                print(f"  gemini {m}: {str(ex)[:120]}")
                return None
        return None


def as_list(r, n):
    """the model's answer → a list of n strings, or None"""
    if isinstance(r, str):
        try:
            r = json.loads(re.sub(r"^```(?:json)?|```$", "", r.strip()).strip())
        except Exception:
            return None
    if isinstance(r, dict):
        for k in ("items", "strings", "translations", "t"):
            if isinstance(r.get(k), list):
                r = r[k]
                break
    if not isinstance(r, list) or len(r) != n:
        return None
    out = []
    for x in r:
        if isinstance(x, dict):
            x = x.get("t") or x.get("text") or ""
        if not isinstance(x, str):
            return None
        out.append(x.strip())
    return out


# ---------------------------------------------------------------------------------------------------- articles
QUOTE_IN = re.compile(r"«([^»]{20,})»")


def strings_of(t):
    """the Persian text of an article → (list of strings, a function that rebuilds the text from translations)"""
    paths = [("title",), ("dek",)]
    for i, s in enumerate(t.get("sections") or []):
        paths.append(("sections", i, "h"))
        paths += [("sections", i, "t", j) for j in range(len(s.get("t") or []))]
    paths += [("checklist", k) for k in range(len(t.get("checklist") or []))]
    paths += [("mistakes", k) for k in range(len(t.get("mistakes") or []))]
    paths += [("terms", k, 1) for k in range(len(t.get("terms") or []))]

    def get(p):
        x = t
        for k in p:
            x = x[k]
        return x

    src = [get(p) for p in paths]

    def rebuild(tr):
        out = json.loads(json.dumps(t, ensure_ascii=False))
        for p, v in zip(paths, tr):
            x = out
            for k in p[:-1]:
                x = x[k]
            x[p[-1]] = v
        return out
    return src, rebuild


def hold_quotes(src, fa_quotes):
    """Omid's quotes in the Persian → {Qn} markers, so they come back in his own wording"""
    by_text = {v.strip(): n for n, v in fa_quotes.items()}
    held = []
    out = []
    for s in src:
        def sub(m):
            n = by_text.get(m.group(1).strip())
            if n is None:
                return m.group(0)
            held.append(n)
            return "{Q%d}" % n
        out.append(QUOTE_IN.sub(sub, s))
    return out, held


def put_quotes(tr, lg, qtext):
    def sub(m):
        n = int(m.group(1))
        t = qtext.get(n)
        if not t:
            return m.group(0)
        return ("“" + t + "”") if lg == "en" else ("«" + t + "»")
    return [re.sub(r"\{Q(\d+)\}", sub, s) for s in tr]


ART_PROMPT = """Translate this JSON array of Persian strings from an educational article on financial markets into {lang}.
Return ONLY a JSON array with exactly {n} strings, one translation for each input string, in the same order.

Rules:
- Formal, precise, technical financial writing, educational and neutral, the way a professional market-research
  publication in {lang} writes. Translate fully and faithfully: add nothing, drop nothing, keep every sentence.
- Keep every number exactly as written, with its sign, decimals and unit (%, $, bp, USD). Keep tickers, index
  names, company names, paper authors and English technical terms in brackets as they are.
- Keep markers like {{Q12}} exactly as they are: they stand for quotations inserted later.
- The author's name is "{author}" in {lang}; write it exactly so wherever the Persian has «امید دباغچی مکری».
- Keep numbered steps like "1)" and the sentence "this is educational, not financial advice" (translate it).
- Do not use Persian or Arabic words in {lang_short} unless {lang_short} itself is written in that alphabet.

Strings:
{data}"""


def check_article(src, tr, lg):
    if tr is None or len(tr) != len(src):
        return "count"
    for i, (a, b) in enumerate(zip(src, tr)):
        if not b:
            return f"empty #{i}"
        miss = {x for x in nums(a) if len(x) > 1} - nums(b)      # single digits: step numbers, often reworded
        if miss:
            return f"numbers #{i}: {sorted(miss)[:4]}"
        if sorted(re.findall(r"\{Q\d+\}", a)) != sorted(re.findall(r"\{Q\d+\}", b)):
            return f"quote marker #{i}"
        if lg == "en" and ARAB.search(b):
            return f"arabic letters #{i}"
        if lg == "ckb" and len(b) > 40 and not ARAB.search(b):
            return f"not Sorani #{i}"
        if len(b) > 4 * len(a) + 80:
            return f"too long #{i}"
        if "امید دباغچی مکری" in a and lg in AUTHOR and AUTHOR[lg] not in b:
            return f"author name #{i}"
    return None


def owner_articles():
    """(publish time, path, article) of the owner's queue articles, soonest first"""
    out = []
    for p in glob.glob(os.path.join(ADIR, "a[0-9][0-9][0-9][0-9]-*.json")):
        a = load(p, {}) or {}
        if a.get("queue_n") and (a.get("text") or {}).get("fa"):
            out.append((str(a.get("publish_at") or "9999"), p, a))
    out.sort(key=lambda x: x[0])
    return out


def translate_article(pool, key, path, lg, qfiles):
    a = load(path, {})
    if not a or (a.get("text") or {}).get(lg):
        return "done"
    src, rebuild = strings_of(a["text"]["fa"])
    src = [west(s) for s in src]
    held_src, held = hold_quotes(src, qfiles.get("fa") or {})
    if held and not all(n in (qfiles.get(lg) or {}) for n in held):
        return "a quote has no approved wording in this language yet"
    if FAKE:
        tr = list(held_src)
    else:
        prompt = ART_PROMPT.format(lang=ART_LANGS[lg], lang_short=lg, n=len(held_src), author=AUTHOR[lg],
                                   data=json.dumps(held_src, ensure_ascii=False))
        tr = as_list(pool.ask(key, prompt, 32768), len(held_src))
    why = check_article(held_src, tr, lg) if not FAKE else None
    if why:
        return why
    tr = put_quotes(tr, lg, qfiles.get(lg) or {})
    with _lock:
        a = load(path, {})                                    # re-read: another worker may have added the other language
        a.setdefault("text", {})[lg] = rebuild(tr)
        a.setdefault("l10n", {})[lg] = {"by": "gemini", "from": "fa", "at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        dump(path, a)
    return None


# ------------------------------------------------------------------------------------------------------ quotes
def quote_langs():
    """every language of the site that has no full quote file yet (the 63 of pro_langs.NEW and Arabic)"""
    return [c for c in ["ar"] + list(pro_langs.NEW) if c not in ("fa", "ckb", "en")]


Q_PROMPT = """Translate these quotations about financial markets by the author Omid Dabbaghchi Mokri from English into {lang} ({native}).
Each item has "n" (keep it), "t" (the quotation) and "c" (its category). Return ONLY a JSON array of {n} objects
{{"n": …, "t": …, "c": …}} in the same order.

Rules: translate the meaning and the style: short, sharp, aphoristic, as a well-known writer of {lang} would put it;
keep any number, ticker or name exactly; write in {lang}'s own alphabet; no Persian, no English left untranslated
except names and tickers. Translate the category as a short label.

Items:
{data}"""


def quote_todo():
    en = load(os.path.join(QDIR, "en.json"), {}) or {}
    enq = {q["n"]: q for q in en.get("quotes") or []}
    todo = []
    for c in quote_langs():
        have = {q["n"] for q in (load(os.path.join(QDIR, c + ".json"), {}) or {}).get("quotes") or [] if q.get("t")}
        left = [n for n in sorted(enq) if n not in have]
        for i in range(0, len(left), QBATCH):
            todo.append((c, left[i:i + QBATCH]))
    return enq, todo


def translate_quotes(pool, key, code, ns, enq):
    native = next((x[1] for x in pro_langs.LANGS if x[0] == code), code)
    name = next((x[2] for x in pro_langs.LANGS if x[0] == code), code)
    items = [{"n": n, "t": enq[n]["t"], "c": enq[n].get("c") or ""} for n in ns]
    if FAKE:
        r = items
    else:
        r = pool.ask(key, Q_PROMPT.format(lang=name, native=native, n=len(items),
                                          data=json.dumps(items, ensure_ascii=False)), 16384)
        if isinstance(r, dict):
            r = r.get("items") or r.get("quotes")
    if not isinstance(r, list):
        return "no answer"
    got = {}
    for x in r:
        if not isinstance(x, dict) or x.get("n") not in ns:
            continue
        en = enq[x["n"]]
        t, c = str(x.get("t") or "").strip().strip("«»“”\""), str(x.get("c") or "").strip()
        if not FAKE and (pro_l10n.check(code, en["t"], t) or nums(en["t"]) - nums(t)):
            continue
        if not FAKE and en.get("c") and pro_l10n.check(code, en["c"], c):
            c = ""                                         # a label that fails is left out; the quote stays
        got[x["n"]] = {"n": x["n"], "t": t, "c": c}
    if not got:
        return "every item failed its check"
    with _lock:
        p = os.path.join(QDIR, code + ".json")
        d = load(p, {}) or {}
        cur = {q["n"]: q for q in d.get("quotes") or []}
        cur.update(got)
        d.update({"author": {code: AUTHOR["en"], "en": AUTHOR["en"], "fa": AUTHOR["fa"]}, "lang": code,
                  "quotes": [cur[n] for n in sorted(cur)], "by": "gemini, from the English"})
        dump(p, d, compact=True)
    return None if len(got) == len(ns) else f"{len(ns) - len(got)} of {len(ns)} failed their check"


# -------------------------------------------------------------------------------------------------------- main
def status():
    arts = owner_articles()
    for lg in ART_LANGS:
        n = sum(1 for _, _, a in arts if (a.get("text") or {}).get(lg))
        print(f"articles {lg}: {n} of {len(arts)}")
    en = len((load(os.path.join(QDIR, "en.json"), {}) or {}).get("quotes") or [])
    full = part = 0
    for c in quote_langs():
        k = len((load(os.path.join(QDIR, c + ".json"), {}) or {}).get("quotes") or [])
        full += k >= en
        part += 0 < k < en
    print(f"quotes: {full} of {len(quote_langs())} languages complete, {part} partly done")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--seconds", type=int, default=int(os.environ.get("OWNER_L10N_SECONDS", "1200")))
    ap.add_argument("--articles", type=int, default=100000)
    ap.add_argument("--quote-batches", type=int, default=100000)
    ap.add_argument("--status", action="store_true")
    o = ap.parse_args(argv)
    if o.status:
        status()
        return 0
    pool = Pool()
    if not FAKE and not pool.keys:
        print("no Gemini keys; nothing to do")
        return 0
    qfiles = quote_files()
    jobs = []
    for _, p, a in owner_articles():                       # soonest to publish first
        for lg in ART_LANGS:
            if not (a.get("text") or {}).get(lg):
                jobs.append(("a", p, lg))
    jobs = jobs[:o.articles]
    enq, qtodo = quote_todo()
    qtodo = qtodo[:o.quote_batches]
    mixed, ai_, qi = [], 0, 0                               # two article jobs, then one quote batch, and so on
    while ai_ < len(jobs) or qi < len(qtodo):
        for _ in range(2):
            if ai_ < len(jobs):
                mixed.append(jobs[ai_]); ai_ += 1
        if qi < len(qtodo):
            mixed.append(("q",) + qtodo[qi]); qi += 1
    print(f"{len(jobs)} article translations and {len(qtodo)} quote batches waiting; {len(pool.keys) or 1} workers")
    stop = time.time() + o.seconds
    it = iter(mixed)
    stats = {"ok": 0, "fail": 0}

    def worker(key):
        while time.time() < stop and (FAKE or pool.live()):
            with _lock:
                job = next(it, None)
            if job is None:
                return
            if job[0] == "a":
                why = translate_article(pool, key, job[1], job[2], qfiles)
                label = f"{os.path.basename(job[1])[:5]} {job[2]}"
            else:
                why = translate_quotes(pool, key, job[1], job[2], enq)
                label = f"quotes {job[1]} {job[2][0]}-{job[2][-1]}"
            with _lock:
                stats["fail" if why and why != "done" else "ok"] += 1
            print(f"  {label}: {why or 'ok'}")

    with ThreadPoolExecutor(max_workers=max(1, len(pool.keys))) as ex:
        list(ex.map(worker, pool.keys or [""]))
    print(f"done: {stats['ok']} ok, {stats['fail']} not kept, {pool.calls} Gemini calls")
    status()
    return 0


if __name__ == "__main__":
    sys.exit(main())
