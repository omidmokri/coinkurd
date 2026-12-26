"""
شب خبر برای اینستاگرام — the evening of a big US release on instagram.com/coin_kurd: what came out, what Bitcoin did, what it means.
Author: Omid Dabbaghchi Mokri.

The reel of 1 Jan 2027 promised it: «شب هر کدوم، نتیجه‌ش رو همین‌جا می‌ذارم», for the jobs report (8 Jan), CPI (13 Jan) and the
Fed (27 Jan). Three 1080×1350 pictures and one Persian text, in the look of the daily finding, and in its place that day: one report a day.

  the date and hour   data/day_types.json, which the site reads from BLS and the Fed; a moved release moves the post
  the figures         data/econ_actual.json (BLS, the Fed's statement); when the site is late, straight from the same two
  what was expected   data/ecocal.json; for the Fed the odds of Kalshi just before the decision (data/fed.json)
  Bitcoin             15-minute candles, from the minute of the release

It refuses (Skip) rather than guess: no official figure, no candles, a day that is not on DAYS. It posts nothing itself.
slot(now) → the hour of tonight's post or None.  make(now, seen) → pictures, text, memo.
Look without posting:  python scripts/macro_night.py OUT_DIR [YYYY-MM-DD]
"""
import json
import logging
import os
import re
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import album as A  # noqa: E402
import daily_find as F  # noqa: E402
import econ_src as S  # noqa: E402
import report_deck as K  # noqa: E402

log = logging.getLogger("macro_night")
n, whole, cell, need, Skip, signed = K.n, K.whole, K.cell, F.need, F.Skip, F.signed
INK, GOLD, ICE, GREEN, RED = K.INK, K.GOLD, K.ICE, K.GREEN, K.RED

DAYS = ("2027-01-08", "2027-01-13", "2027-01-27")      # the evenings the reel promised; another day only when it is added here
STEP = 900                                             # seconds of one candle
EVENING = (18, 30)                                     # UTC, 22:00 in Tehran, for the 13:30 releases
AFTER_FED = timedelta(minutes=75)                      # 19:00 → 20:15 UTC, 23:45 in Tehran: still the same evening
KINDS = {
    "nfp": dict(what="آمار اشتغال آمریکا", days="روزهای آمار اشتغال", main="Non-Farm Employment Change", tags="#بیتکوین #اشتغال_آمریکا #اخبار_اقتصادی #کریپتو",
                rows=[("Non-Farm Employment Change", "شغل تازه"), ("Unemployment Rate", "نرخ بیکاری"), ("Average Hourly Earnings m/m", "دستمزد، یک ماهه")]),
    "cpi": dict(what="تورم آمریکا", days="روزهای تورم", main="CPI y/y", tags="#بیتکوین #تورم #اخبار_اقتصادی #کریپتو",
                rows=[("CPI y/y", "تورم، یک ساله"), ("CPI m/m", "تورم، یک ماهه"), ("Core CPI y/y", "بدون غذا و انرژی، یک ساله"), ("Core CPI m/m", "بدون غذا و انرژی، یک ماهه")]),
    "fomc": dict(what="نرخ بهره‌ی آمریکا", days="روزهای نرخ بهره", main="Federal Funds Rate", tags="#بیتکوین #نرخ_بهره #فدرال_رزرو #کریپتو", rows=[]),
}
ASK = {"nfp": "امشب با اهرم بودی یا بیرون؟", "cpi": "حدست قبل از خبر چی بود؟", "fomc": "فکر می‌کردی همین بشه؟"}


# ------------------------------------------------------------------ when
def tonight(now):
    """→ (kind, unix time of the release) of today, or None"""
    day = now.strftime("%Y-%m-%d")
    if day not in DAYS:
        return None
    d = A.site("day_types") or {}
    for kind in KINDS:
        if day in (d.get("days") or {}).get(kind, []):
            t = d["t"][kind][d["days"][kind].index(day)]
            if datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d") == day:
                return kind, t
    return None


def slot(now):
    got = tonight(now)
    if not got:
        return None
    if got[0] == "fomc":
        return datetime.fromtimestamp(got[1], timezone.utc) + AFTER_FED
    return now.replace(hour=EVENING[0], minute=EVENING[1], second=0, microsecond=0)


# ------------------------------------------------------------------ the figures
def _get(url, method="GET", text=False, **kw):
    import requests
    r = requests.request(method, url, headers=S.UA, timeout=25, **kw)
    r.raise_for_status()
    return r.text if text else r.json()


def official(kind, t):
    """{title: {"a": "3.7%", …}} from the site's file, and what is missing from BLS or the Fed themselves"""
    want = [k for k, _ in KINDS[kind]["rows"]] or [KINDS[kind]["main"]]
    v = (A.site("econ_actual") or {}).get("v") or {}
    out = {k: v[f"{t}|USD|{k}"] for k in want if v.get(f"{t}|USD|{k}")}
    miss = [k for k in want if k not in out]
    try:
        if miss and kind == "fomc":
            url = next((u for ts, u in S.fed_rss(_get(S.FED_RSS, text=True)) if abs(ts - t) < 3 * 3600), None)
            r = S.fed_statement(S.html_text(_get(url, text=True))) if url else None
            if r:
                out[KINDS[kind]["main"]] = {"a": f'{r["hi"]:.2f}%', "move": r["move"], "lo": r["lo"], "hi": r["hi"]}
        elif miss:
            s = S.bls_fetch(_get, [S.SPECS[k][0] for k in miss])
            out.update({k: {"a": S.actual_from(k, t, s)} for k in miss if S.actual_from(k, t, s)})
    except Exception as ex:
        log.warning("the agency's own page did not answer: %s", type(ex).__name__)
    return out


def expected(t):
    """{title: (forecast, previous)} of the calendar"""
    ev = (A.site("ecocal") or {}).get("events") or []
    return {e["n"]: (e.get("f"), e.get("p")) for e in ev if e.get("t") == t and e.get("c") == "USD"}


def candles(now, t):
    """15-minute candles from four hours before the release to now"""
    want = int((now.timestamp() - t) // STEP) + 1 + 16
    k = A.klines("BTC", "15m", min(want, 200))
    at = next((i for i, c in enumerate(k) if c["t"] // 1000 <= t < c["t"] // 1000 + STEP), None)
    need(at is not None and at >= 4 and len(k) - at >= 4, "no candles around the release")
    need(now.timestamp() - k[-1]["t"] / 1000 < 2 * STEP, "the candles are old")
    return k, at


# ------------------------------------------------------------------ in words
def val(title, s):
    """'3.7%' → ۳٫۷٪, '-6K' → منفی ۶ هزار"""
    v = S.num(s)
    if v is None:
        return "—"
    lead, v = ("منفی " if v < 0 else ""), abs(v)           # a word, not a sign: a minus changes sides inside a Persian line
    if str(s).strip().endswith("K"):
        return lead + n(v) + " هزار"
    dec = 2 if round(v * 10) != round(v * 10, 6) else 1
    return lead + n(v, dec) + "٪"


def against(a, f):
    """1 above, −1 below, 0 as expected, None: nothing was expected"""
    a, f = S.num(a), S.num(f)
    return None if a is None or f is None else (a > f) - (a < f)


SIDE = {1: "بالاتر از انتظار", -1: "پایین‌تر از انتظار", 0: "طبق انتظار", None: ""}


def jobs(v):
    return f"{n(abs(v))} هزار شغل {'اضافه' if v > 0 else 'کم'} شد" if v else "هیچ شغلی اضافه نشد"


def part(v):
    return signed(v) if abs(v) >= .05 else "صفر"


def moved(v):
    return "تقریباً تکون نخورد" if abs(v) < .2 else F.went(v)


def odds(t):
    """Kalshi's last odds before the decision: [cut, hold, hike] in percent, or None"""
    H = (A.site("fed") or {}).get("hist") or {}
    m = next((x for k, x in H.items() if k.endswith(datetime.fromtimestamp(t, timezone.utc).strftime("%y%b").upper())), None)
    r = [x for x in m or [] if t - 26 * 3600 < x[0] < t]
    if not r:
        return None
    _, c26, c25, h0, h25, h26 = r[-1]
    return [c26 + c25, h0, h25 + h26]


def upcoming(t):
    """the next release of the three kinds, with its day and hour in Tehran"""
    d = A.site("day_types") or {}
    q = sorted((x, k) for k in KINDS for x in (d.get("t") or {}).get(k, []) if x > t + 3600)
    if not q:
        return ""
    at = datetime.fromtimestamp(q[0][0], timezone.utc)
    return f"خبر بعدی: {KINDS[q[0][1]]['what']}، {A.WEEKDAYS[A.teh(at).weekday()]} {A.jday(at)}، ساعت {A.hm(at)} به وقت تهران."


# ------------------------------------------------------------------ the post
def build(now, kind, t):
    q, act, exp = KINDS[kind], official(kind, t), expected(t)
    need(q["main"] in act, f"{kind}: the official figure is not out")
    k, at = candles(now, t)
    p0, now_p = k[at]["o"], k[-1]["c"]
    chg = (now_p / p0 - 1) * 100
    hi, lo = max(c["h"] for c in k[at:]), min(c["l"] for c in k[at:])
    need(.5 < now_p / p0 < 2, "an impossible move")
    today = [c for c in A.klines("BTC", "1d", 2) if c["t"] // 1000 == t // 86400 * 86400]
    need(today, "no candle of today")
    rng = (today[0]["h"] - today[0]["l"]) / today[0]["o"] * 100
    usual = ((A.site("day_types") or {}).get("stats") or {}).get(kind) or {}
    main, (mf, mp) = act[q["main"]]["a"], exp.get(q["main"], (None, None))
    side = against(main, mf)
    clock = lambda s: A.hm(datetime.fromtimestamp(s, timezone.utc))
    say, table = [], None
    if kind == "fomc":
        hi_r, lo_r = act[q["main"]]["hi"], act[q["main"]]["lo"]
        old = S.num(mp)
        step = {"raise": 1, "lower": -1}.get(act[q["main"]]["move"], 0)
        need(old is None or (hi_r > old) - (hi_r < old) == step, "the statement and the calendar disagree")
        rate = n(hi_r, 2).rstrip("۰").rstrip("٫") + "٪"
        b = {1: f"رفت روی {rate}.", 0: f"همون {rate} موند.", -1: f"اومد روی {rate}."}[step]
        o = odds(t)
        if o:
            name = ["پایین بیاد", "ثابت بمونه", "بالا بره"]
            hit = step + 1
            table = dict(kind="odds", a="شرط بازار قبل از خبر:", b=f"{whole(o[hit])} روی همین.", cb=GREEN if o[hit] >= 50 else RED,
                         rows=[[name[i], round(o[i], 1), whole(o[i]) if o[i] >= 1 else "زیر ۱٪", i == hit] for i in (2, 1, 0)],
                         note="اون که روشنه اتفاق افتاد." , note2="احتمال‌ها از بازار پیش‌بینی Kalshi، آخرین عدد قبل از خبر.")
            say.append(f"بازار {whole(o[hit])} روی همین نتیجه شرط بسته بود؛ {'غافلگیری نداشت' if o[hit] >= 80 else 'کامل مطمئن نبود' if o[hit] >= 50 else 'غافلگیر شد'}.")
        first = f"فدرال رزرو نرخ بهره رو {'برد بالا، روی' if step > 0 else 'آورد پایین، روی' if step < 0 else 'ثابت نگه داشت، روی'} {n(lo_r, 2)} تا {n(hi_r, 2)} درصد."
    elif kind == "nfp":
        b = jobs(S.num(main)) + "."
        first = f"توی یک ماه، {jobs(S.num(main))}" + (f"؛ انتظار {val(q['main'], mf)} بود." if mf else ".")
    else:
        b = val(q["main"], main) + (f"، {SIDE[side]}." if side is not None else ".")
        first = f"قیمت‌ها توی آمریکا نسبت به یک سال پیش {whole(S.num(main))} {'بالاتره' if S.num(main) > 0 else 'پایین‌تره'}" + (f"؛ انتظار {val(q['main'], mf)} بود." if mf else ".")
    if kind != "fomc":
        rows = [[lab, val(k_, exp.get(k_, (None, None))[0]), val(k_, act[k_]["a"]), against(act[k_]["a"], exp.get(k_, (None, None))[0])] for k_, lab in q["rows"] if k_ in act]
        off = [r for r in rows if r[3]]
        table = dict(kind="versus", a="انتظار چی بود،", b="چی اومد؟", cb=GOLD, rows=rows,
                     note="هیچ‌کدوم با انتظار فرق نداشت." if not off and all(r[3] == 0 for r in rows) else f"هر {n(len(rows))} عدد با انتظار فرق داشت." if len(off) == len(rows) else f"{n(len(off))} تا از {n(len(rows))} عدد با انتظار فرق داشت." if off else "",
                     note2="عددها از اداره‌ی آمار کار آمریکا، انتظارها از تقویم اقتصادی سایت.")
        if side == 0:
            say.append("عدد اصلی همونی بود که انتظار می‌رفت؛ خبرِ بدون غافلگیری معمولاً از قبل توی قیمته.")
        elif side:
            say.append(f"غافلگیری همین‌جا بود: انتظار {val(q['main'], mf)}، اعلام {val(q['main'], main)}.")
    say.append(f"بیت‌کوین از لحظه‌ی خبر تا {clock(now.timestamp())} تهران {moved(chg)}.")
    if usual.get("rng") and usual.get("n", 0) >= 50:
        say.append(f"از کف تا سقف امروز، تا این ساعت، {whole(rng)} بود. میانگین {q['days']} از ۲۰۱۷: {whole(usual['rng'])}.")
    nxt = upcoming(t)
    if nxt:
        say.append(nxt)
    pages = [dict(kind="night", a=q["what"] + ":", b=b, cb=GOLD, sb=80, k=[[c["o"], c["h"], c["l"], c["c"]] for c in k], at=at, lab=f"خبر، {clock(t)}",
                  up=chg >= 0, note=f"بیت‌کوین از لحظه‌ی خبر تا {clock(now.timestamp())} تهران.",
                  cells=[cell("تغییر", part(chg), K.tone(chg)), cell("بالاترین", part((hi / p0 - 1) * 100), INK), cell("پایین‌ترین", part((lo / p0 - 1) * 100), INK)])]
    if table:
        pages.append(table)
    pages.append(dict(kind="end", a="یعنی چی؟", b="هم‌زمان بود، نه لزوماً علتش.", cb=GOLD, sb=64, rows=say[:4], ask=[ASK[kind], "خبرهای بعدی و نتیجه‌شون توی تقویم سایته."]))
    lines = [] if kind == "fomc" else ["\n".join(f"{r[0]}: {r[2]}" + (f" (انتظار {r[1]})" if r[1] != "—" else "") for r in table["rows"])]
    text = "\n\n".join([f"نتیجه‌ی امشب، همون‌طور که قول داده بودم: {q['what']}.", first, *lines,
                        f"بیت‌کوین از لحظه‌ی خبر تا {clock(now.timestamp())} تهران {moved(chg)}. هم‌زمان بودن یعنی «دلیلش همین بود»؟ نه لزوماً.",
                        ASK[kind], "نتیجه‌ی همه‌ی خبرهای مهم: entekhab.net/calendar"] + ([nxt] if nxt else [])) + "\n"
    return dict(id=f"night-{kind}", tool="تقویم اقتصادی", url="/calendar/", pages=pages, text=text, tags=q["tags"])


def spec(f, now):
    pages = []
    for p in f["pages"]:
        p = dict(p)
        pages.append(K.page(p.pop("kind"), p.pop("a"), p.pop("b"), p.pop("cb"), f["tool"], f["url"].rstrip("/"), sa=p.pop("sa", 80), sb=p.pop("sb", 80), **p))
    return {"when": f"{A.WEEKDAYS[A.teh(now).weekday()]} {A.jday(now)}", "name": "شب خبر", "pages": pages, "notes": []}


def make(now=None, seen=None):
    now = now or datetime.now(timezone.utc)
    got = tonight(now)
    need(got, "no promised release today")
    kind, t = got
    need(now.timestamp() > t + 3600, "the release is not out, or too fresh")
    f = build(now, kind, t)
    sp, cap = spec(f, now), F.caption(f)
    bad = K.check(sp, {})
    if bad:
        raise K.DeckError("; ".join(bad[:4]))
    pics = K.render(sp, more=("find.js", "night.js"))
    bad = K.sound(pics, len(sp["pages"]))
    if bad:
        raise K.DeckError("; ".join(bad))
    return pics, cap, {"id": f["id"], "day": now.date().isoformat()}


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    when = datetime.now(timezone.utc)
    if len(sys.argv) > 2:
        DAYS = (sys.argv[2],)
        when = slot(datetime.fromisoformat(sys.argv[2]).replace(tzinfo=timezone.utc, hour=12))
    got = make(when)
    for i, b in enumerate(got[0], 1):
        with open(os.path.join(out, f"{i}.jpg"), "wb") as fh:
            fh.write(b)
    with open(os.path.join(out, "caption.txt"), "w", encoding="utf-8") as fh:
        fh.write(got[1])
    print(got[1])
