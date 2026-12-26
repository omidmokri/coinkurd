"""
گزارش صبح و عصر، طرح نو — the eight pages Omid approved on 26 Dec 2026 («بذارشون»).
Author: Omid Dabbaghchi Mokri.

One conclusion and one picture on every page, built from the site's own tools. spec() turns the facts album.gather()
has already checked into the words and figures of each page (nothing is typed in by hand, nothing is estimated: what is
missing or old is left out), check() refuses a page with a wrong number, and render() has headless Chrome draw them
(scripts/report_deck/deck.js). Any failure raises DeckError; bot_album.py then keeps the old pictures for Telegram, so
this file can never delay or stop the report.
"""
import base64
import io
import json
import logging
import math
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone

import album as A

log = logging.getLogger("deck")
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "report_deck")
INK, GOLD, ICE, GREEN, RED, SOFT = "#fff6e2", "#ffb03a", "#9af4f6", "#35d694", "#ff6259", "#a59b8c"
W, H = 1080, 1350
MIN_PAGES = 7
G_MONTHS = ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"]


class DeckError(RuntimeError):
    pass


# ------------------------------------------------------------------ numbers in Persian
_FA = str.maketrans("0123456789,.", "۰۱۲۳۴۵۶۷۸۹٬٫")


def n(x, dec=0):
    s = f"{abs(x):,.{dec}f}"
    return ("−" if x < 0 and float(s.replace(",", "")) else "") + s.translate(_FA)


def price(x):
    return n(x, 0 if x >= 1000 else 2 if x >= 1 else 4)


def pct(x, dec=1, sign=True):
    s = n(x, dec)
    return ("+" if sign and x > 0 and s.strip("۰٫") else "") + s + "٪"


def whole(x):
    """a percentage for a headline: ۳۸٪, and ۴٫۲٪ when it is small"""
    x = abs(x)
    return n(x, 0 if x >= 9.95 else 1).replace("٫۰", "") + "٪"


def big(x):
    """51.2 B"""
    for lim, u in ((1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")):
        if x >= lim:
            v = x / lim
            return n(v, 2 if v < 10 else 1 if v < 100 else 0) + " " + u
    return n(x)


def mil(m):
    """millions of dollars in words: ۲۸۲ میلیون دلار / ۱٫۲ میلیارد دلار"""
    m = abs(m)
    return (n(m / 1000, 2 if m < 10000 else 1) + " میلیارد دلار") if m >= 1000 else n(m, 0 if m >= 10 else 1) + " میلیون دلار"


def gday(s):
    y, m, d = s[:10].split("-")
    return n(int(d)) + " " + G_MONTHS[int(m) - 1]


def tone(v):
    return GREEN if v > 0 else RED if v < 0 else INK


def cell(lab, val, col=INK, sub="", sc=SOFT):
    return {"lab": lab, "val": val, "col": col, "sub": sub, "sc": sc}


def fa(s):
    """informal, Persian digits, no emoji"""
    return A.IC.clean(A.strip_emoji(str(s or ""))).translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")).strip()


def page(kind, a, b, cb, tool, url, sa=84, sb=84, **kw):
    return dict(kind=kind, a=a, b=b, cb=cb, tool=tool, url="entekhab.net" + url, sa=sa, sb=sb, **kw)


# ------------------------------------------------------------------ the eight pages
def p_water(f):
    """the price against the average price everybody paid (Coin Metrics, daily; the last point is live)"""
    cy = f.get("cycle")
    x = (A.site("obs/chain_btc") or {}).get("cols") or {}
    pv, mv = (x.get("price") or {}).get("v"), (x.get("mvrv") or {}).get("v")
    btc, g, fg = f["btc"], f["global"], f["fng"]
    if not cy or not cy.get("rprice") or not mv or len(mv) < 60 or abs(mv[-1] - cy["mvrv"]) > 0.02:
        raise DeckError("داده‌ی میانگین خرید بیت‌کوین تازه نیست")
    rp, now = cy["rprice"], btc["price"] / cy["rprice"]
    under = 0                                             # full days in a row on the same side, up to yesterday
    side = mv[-1] < 1
    for v in reversed(mv):
        if (v < 1) != side:
            break
        under += 1
    before = 0                                            # and the streak before that one
    for v in reversed(mv[:-under]):
        if (v < 1) == side:
            break
        before += 1
    c, off = btc["chg"], (now - 1) * 100
    near = abs(off) < 0.75
    if abs(c) >= 3:
        a, b, cb = "بیت‌کوین توی ۲۴ ساعت", whole(c) + (" رفت بالا." if c > 0 else " ریخت."), tone(c)
    elif not side and under <= 3 and before >= 5 and near:
        a, b, cb = f"بعد از {n(before)} روز زیر آب،", "رسید لبِ آب.", ICE
    elif not side and under <= 3 and before >= 5 and now > 1:
        a, b, cb = f"بعد از {n(before)} روز زیر آب،", "اومد روی آب.", GOLD
    elif near:
        a, b, cb = "بیت‌کوین الان", "درست لبِ آبه.", ICE
    elif now < 1 and side:
        a, b, cb = "بیت‌کوین", f"{n(under)} روزه زیر آبه." if under > 1 else "رفت زیر آب.", ICE
    elif now < 1:
        a, b, cb = "بیت‌کوین", "رفت زیر آب.", ICE
    else:
        a, b, cb = "بیت‌کوین", f"{whole(off)} بالای آبه.", GOLD
    cells = [cell("بیت‌کوین", price(btc["price"]), INK, pct(c), tone(c))]
    if f.get("eth"):
        cells.append(cell("اتریوم", price(f["eth"]["price"]), INK, pct(f["eth"]["chg"]), tone(f["eth"]["chg"])))
    mc = g.get("mcap_chg24")
    cells.append(cell("کل بازار", big(g["mcap"]), INK, pct(mc) if mc is not None else "", tone(mc or 0)))
    if fg.get("v") is not None:
        col = RED if fg["v"] <= 44 else GREEN if fg["v"] >= 56 else INK
        cells.append(cell("ترس و طمع", n(fg["v"]), col, A.fng_fa(f), col))
    return page("water", a, b, cb, "نمودار MVRV بیت‌کوین", "/charts/mvrv", 78, 122, line=[math.log2(v) for v in mv[-24:]] + [math.log2(now)], high=now > 1.012,
                note=f"آب، میانگین قیمتیه که همه‌ی بیت‌کوینی‌ها خریدن: {n(rp)} دلار.", cells=cells)


def p_bubbles(f):
    uni = [{"s": "BTC", "chg": f["btc"]["chg"], "qv": f["btc"]["qv"]}] + [{"s": u["sym"], "chg": u["chg"], "qv": u["qv"]} for u in f["universe"]]
    up, dn = sum(1 for u in uni if u["chg"] > 0), sum(1 for u in uni if u["chg"] < 0)
    r = dn / len(uni)
    k = round(max(r, 1 - r) * 10)
    if k >= 10:
        a, b, cb = "تقریباً همه‌ی بازار", "قرمزه." if r > .5 else "سبزه.", RED if r > .5 else GREEN
    elif k >= 6:
        a, b, cb = "از هر ۱۰ ارز،", f"تقریباً {n(k)} تا " + ("قرمزه." if r > .5 else "سبزه."), RED if r > .5 else GREEN
    else:
        a, b, cb = "بازار دو دسته شده:", "نصف سبز، نصف قرمز.", GOLD
    g = f["global"]
    cells = [cell("ارزش کل", big(g["mcap"]), INK, pct(g["mcap_chg24"]) if g.get("mcap_chg24") is not None else "", tone(g.get("mcap_chg24") or 0))]
    if g.get("vol"):
        cells.append(cell("حجم ۲۴ ساعت", big(g["vol"])))
    for lab, key in (("سهم بیت‌کوین", "btc_d"), ("سهم اتریوم", "eth_d")):
        if g.get(key):
            cells.append(cell(lab, n(g[key], 1) + "٪"))
    cells.append(cell("سبز / قرمز", f"{n(up)}/{n(dn)}"))
    cand = sorted((u for u in uni if u["qv"] >= 1.9e6), key=lambda u: -u["qv"])[:70]
    A.prefetch_logos([u["s"] for u in cand])
    out, t0 = [], time.time()
    for u in cand:
        im = logo(u["s"], 200 if len(out) < 10 else 120) if time.time() - t0 < 75 or os.path.exists(os.path.join(A.ROOT, "assets", "coin3d", u["s"] + ".png")) else None
        if im:
            out.append([u["s"], round(u["chg"], 2), u["qv"], im])
        if len(out) == 58:
            break
    if len(out) < 25:
        raise DeckError(f"فقط {len(out)} نشان معتبر برای حباب‌ها پیدا شد")
    return page("bubbles", a, b, cb, "حباب‌های بازار، زنده", "/bubbles", coins=out, cells=cells)


def p_btc(f):
    b = f["btc"]
    L, p = b["lv"], b["price"]
    if not L["s2"] < L["s1"] < p < L["r1"] < L["r2"]:
        raise DeckError("سطح‌های حمایت و مقاومت با قیمت هم‌ترتیب نیستن")
    r1, s1 = round(L["r1"]), round(L["s1"])
    if (r1 - s1) / p < 0.025:
        a, h, cb = "بیت‌کوین بین", "دو دیوار گیر کرده.", GOLD
    elif L["r1"] - p < p - L["s1"]:
        a, h, cb = "سقفِ نزدیکِ بیت‌کوین", f"{n(r1)} دلاره.", RED
    else:
        a, h, cb = "زیر پای بیت‌کوین،", f"کفِ {n(s1)} دلاریه.", GREEN
    k4 = [[r["o"], r["h"], r["l"], r["c"]] for r in A.klines("BTC", "4h", 84)]
    if len(k4) < 60 or abs(k4[-1][3] / p - 1) > 0.02:
        raise DeckError("کندل‌های چهارساعته تازه نیستن")
    cells = [cell("قیمت", n(p), INK, pct(b["chg"]), tone(b["chg"])), cell("کفِ ۲۴ ساعت", n(b["lo"])), cell("سقفِ ۲۴ ساعت", n(b["hi"]))]
    if b.get("rsi1") is not None:
        cells.append(cell("RSI ساعتی", n(b["rsi1"])))
    if b.get("chg30") is not None:
        cells.append(cell("۳۰ روز", pct(b["chg30"]), tone(b["chg30"])))
    lv = [[L["r2"], n(L["r2"]), "مقاومت دوم", 0], [L["r1"], n(r1), "مقاومت اول", 0], [L["s1"], n(s1), "حمایت اول", 1], [L["s2"], n(L["s2"]), "حمایت دوم", 1]]
    return page("btc", a, h, cb, "بازار زنده و سه‌بعدی", "/market", 84, 92, k=k4, lv=lv, cells=cells,
                note=f"فاصله‌ی دو دیوارِ نزدیک، {n(r1 - s1)} دلاره.")


def p_movers(f):
    up, dn = f["movers"]["up"][:4], f["movers"]["down"][:4]
    rows = [r for r in up + dn if abs(r["chg"]) >= 0.05]
    if len(rows) < 3:
        raise DeckError("ارزهای پرحرکت پیدا نشدن")
    top = max(rows, key=lambda r: abs(r["chg"]))
    s, c = top["sym"], top["chg"]
    alone = abs(c) >= 8 and all(abs(r["chg"]) * 2 <= abs(c) for r in rows if r is not top)
    a = f"{s} تنهایی" if alone else f"تندترین ارز، {s}:"
    b = whole(c) + (" رفت بالا." if c > 0 else " ریخت.")
    vx, cn = top.get("vx"), A.coin_news(f, s)
    l1 = (f"حجم {s} حدود {n(vx, 0 if vx >= 9.5 else 1)} برابرِ شبانه‌روز قبلشه" if vx and vx >= 1.5 else f"حجم {s} از شبانه‌روز قبل کمتره" if vx and vx <= 0.7
          else f"حجم {s} فرق زیادی با شبانه‌روز قبل نداره")
    if cn:
        l1, l2 = l1 + ".", "خبرش: " + fa(cn[0])
    else:
        l1, l2 = l1 + "، ولی خبر مشخصی پیدا نکردیم.", "پرشِ بی‌خبر، ریسکش بیشتره." if c > 0 else "ریزشِ بی‌خبر یعنی دلیلش هنوز روشن نیست."
    return page("movers", a, b, tone(c), "نقشه‌ی بازار ارزها", "/heatmap", 84, 104, l1=l1, l2=l2,
                rows=[[r["sym"], round(r["chg"], 2), pct(r["chg"]), logo(r["sym"], 200)] for r in rows])


def p_money(f, last=None):
    e = ((A.site("etf") or {}).get("btc") or {}).get("days") or []
    days = [[d[0], d[1]] for d in e if isinstance(d[1], (int, float))][-30:]
    if len(days) < 20 or f["now"].date() - datetime.strptime(days[-1][0], "%Y-%m-%d").date() > timedelta(days=6):
        raise DeckError("داده‌ی صندوق‌ها تازه نیست")
    d, v = days[-1]
    dv, wh = f["deriv"], f["whales"]
    share = A.long_share(dv.get("ls"))
    if (last or {}).get("etf_day") == d and share and abs(share - 50) >= 5:      # the same day's flow is not a headline twice
        k = round(max(share, 100 - share) / 10)
        a, b, cb = "از هر ۱۰ حسابِ اهرمی،", f"{n(k)} تا روی " + ("خریدن." if share > 50 else "فروشن."), GREEN if share > 50 else RED
        sub = f"صندوق‌های بیت‌کوین آمریکا، {gday(d)}: {mil(v)} " + ("ورود." if v > 0 else "خروج.")
    else:
        full = [x for x in e if isinstance(x[1], (int, float))]
        a = mil(v)
        b, cb = ("برگشت توی صندوق‌ها." if full[-2][1] < 0 else "اومد توی صندوق‌ها.", GOLD) if v > 0 else ("از صندوق‌ها رفت بیرون.", RED)
        since = next((i for i in range(len(full) - 2, -1, -1) if (full[i][1] >= v if v > 0 else full[i][1] <= v)), None)
        word = "ورودِ" if v > 0 else "خروجِ"
        sub = (f"بزرگ‌ترین {word} یک‌روزه از صندوق‌های بیت‌کوین آمریکا از {gday(full[since][0])}." if v < 0 else
               f"بزرگ‌ترین {word} یک‌روزه به صندوق‌های بیت‌کوین آمریکا از {gday(full[since][0])}.") if since is not None and len(full) - 1 - since >= 5 else \
            f"صندوق‌های بیت‌کوین آمریکا، {gday(d)}."
    cells = []
    if dv.get("oi"):
        cells.append(cell("قراردادهای باز", big(dv["oi"]), INK, pct(dv["oi24"]) if dv.get("oi24") is not None else "", tone(dv.get("oi24") or 0)))
    fu = dv.get("btc_funding")
    if fu is not None:
        cells.append(cell("نرخ تأمین مالی", n(fu, 3) + "٪", RED if fu <= -0.0005 else INK, "فروشنده‌ها غالب" if fu <= -0.0005 else "اهرمِ خرید سنگین" if fu >= 0.03 else "عادی"))
    if share:
        cells.append(cell("حساب‌های خرید", n(share) + "٪", INK, "از حساب‌ها"))
    wb = wh["tot"].get("BTC") or {}
    cnt = wb.get("n") or wb.get("count")
    if wb.get("usd") and wh.get("at") and f["now"] - wh["at"] < timedelta(hours=3):
        cells.append(cell("تراکنش بزرگ BTC", big(wb["usd"]), INK, f"{n(cnt)} تراکنش" if cnt else ""))
    liq, lj = None, A.site("liq_store") or {}
    lr, at = (lj.get("rows") or {}).get("BTC") or [], A.parse_dt(lj.get("updated_at"))
    if lr and at and f["now"] - at < timedelta(hours=3):
        t1 = at.timestamp() * 1000
        lr = [r for r in lr if r[0] >= t1 - 864e5]
        hrs = round((t1 - min(r[0] for r in lr)) / 36e5) if lr else 0
        if hrs >= 6:
            liq = [n(min(hrs, 24)), big(sum(r[2] for r in lr if r[1] == 0)), big(sum(r[2] for r in lr if r[1] == 1))]
    return page("money", a, b, cb, "صندوق‌ها و جریان پول", "/etf", 92, 84, sub=sub, bars=days, last=[("+" if v > 0 else "−") + big(abs(v) * 1e6), gday(d)], first=gday(days[0][0]),
                low=min(range(len(days)), key=lambda i: days[i][1]), cells=cells, liq=liq, etf_day=d)


FIG = re.compile(r"([۰-۹][۰-۹٬,٫.]*)\s*(?:(درصد|٪)|(میلیون|میلیارد|هزار|تریلیون)\s+(?!(?:از|در|به|و|را|که|با|تا|برای|تومان)\b)([آ-ی‌]{3,12}))")


def p_news(f, tx):
    rows = []
    for x, col in zip(f["news"][:3], (GOLD, RED, ICE)):
        t = fa((tx["news"].get(x["id"]) or {}).get("what") if any(k.startswith("news") for k in tx["ai"]) else "") or fa(x["fa_t"])
        m = FIG.search(t)
        num = m.group(1).rstrip("٬,٫.") if m else ""
        rows.append({"num": (num + "٪" if m.group(2) else num) if m and len(num) <= 6 else "",
                     "unit": m.group(3) + " " + m.group(4) if m and m.group(3) else "",
                     "col": col, "t": t if t.endswith((".", "؟", "!")) else t + ".", "src": x["src"]})
    if len(rows) < 2:
        raise DeckError("خبر کافی نبود")
    sec = f["security"][0] if f["security"] else None
    return page("news", {2: "دو خبر", 3: "سه خبر"}[len(rows)], "که باید بدونی.", GOLD, "خبرها و اسکم‌یاب", "/crypto-news", rows=rows,
                sec=(fa(sec["fa_t"]) + ".") if sec else "")


WORLD = [("NDX", "نزدک", 0, ""), ("SPX", "اس‌اندپی ۵۰۰", 0, ""), ("DXY", "شاخص دلار", 1, ""), ("GOLD", "طلا", 0, " دلار"), ("OIL", "نفت", 1, " دلار")]


def p_world(f):
    m, rows = f["macro"], []
    for k, name, dec, unit in WORLD:
        v, c = m["last"].get(k) or {}, m["chg"].get(k)
        if c is None or not v.get("value") or not v.get("date") or f["now"].date() - datetime.strptime(v["date"][:10], "%Y-%m-%d").date() > timedelta(days=10):
            continue
        rows.append([name, c, pct(c), n(v["value"], dec) + unit, 0])
    b30 = f["btc"].get("chg30")
    if len(rows) < 3 or b30 is None:
        raise DeckError("داده‌ی بازار جهانی تازه نیست")
    top = max(rows, key=lambda r: abs(r[1]))
    word = lambda v: "بالا" if v > 0 else "پایین"
    a = f"{top[0]} {whole(top[1])} {word(top[1])}،"
    b = f"بیت‌کوین " + ("هم " if (b30 > 0) == (top[1] > 0) else "") + f"{whole(b30)} {word(b30)}."
    rows.append(["بیت‌کوین", b30, pct(b30), n(f["btc"]["price"]) + " دلار", 1])
    rows.sort(key=lambda r: -r[1])
    y, corr = (m["last"].get("US10Y") or {}).get("value"), (m["corr"] or [None, None])[1]
    l1 = (f"سود اوراق ۱۰ ساله‌ی آمریکا {n(y, 2)}٪ مونده" + ("؛ پولِ بی‌ریسک هنوز گرونه." if y >= 4.5 else ".")) if y else ""
    l2 = f"همراهیِ بیت‌کوین با بورس آمریکا: {n(corr, 2)} از ۱" if corr is not None and corr >= 0 else ""
    return page("world", a, b, tone(b30), "بازار جهانی، زنده", "/world", 92, 84, sub="یک ماهِ گذشته", rows=rows, l1=l1, l2=l2)


def lesson(now, edition):
    """one lesson of the site's own academy for every edition, in turn"""
    try:
        d = json.load(open(os.path.join(A.ROOT, "tv", "academy.json"), encoding="utf-8"))
    except Exception:
        return None
    L = []
    for fc in d.get("f") or []:
        for x in fc.get("L") or []:
            t, k = fa(x.get("t")), next((fa(k) for k in x.get("k") or [] if 30 <= len(k) <= 105 and not A.LATIN.search(k) and not A.BANNED.search(k) and not re.search("[۰-۹0-9]", k)), None)
            if k and 8 <= len(t) <= 52 and not A.LATIN.search(t):
                L.append((t, k))
    i = now.date().toordinal() * 2 + (edition != "m")
    return L[i * 37 % len(L)] if L else None


def p_road(f):
    L = f["btc"]["lv"]
    ls = lesson(f["now"], f["edition"])
    return page("road", "از اینجا به بعد،", "دو تا در هست.", GOLD, "دانشگاه انتخاب، رایگان", "/academy", 84, 96,
                up=[n(L["r1"]), n(L["r2"])], dn=[n(L["s1"]), n(L["s2"])], lesson=list(ls) if ls else None)


# ------------------------------------------------------------------ pictures
def logo(sym, size):
    """the coin's verified picture as a data address, or None (album.py's own rule: no picture, no coin)"""
    im = A.coin_logo(sym, size)
    if im is None:
        return None
    b = io.BytesIO()
    im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def data(path, mime):
    return f"data:{mime};base64," + base64.b64encode(open(path, "rb").read()).decode()


def spec(f, tx, last=None):
    """→ {"when", "name", "pages"}: every word on the pages. A page whose data is missing is left out; fewer than seven is no report"""
    pages, notes = [], []
    for fn, args in ((p_water, (f,)), (p_bubbles, (f,)), (p_btc, (f,)), (p_movers, (f,)), (p_money, (f, last)), (p_news, (f, tx)), (p_world, (f,)), (p_road, (f,))):
        try:
            pages.append(fn(*args))
        except DeckError as ex:
            notes.append(str(ex))
        except Exception as ex:
            log.exception("page %s", fn.__name__)
            notes.append(f"{fn.__name__}: {type(ex).__name__}")
    if len(pages) < MIN_PAGES or pages[-1]["kind"] != "road" or not any(p["kind"] == "btc" for p in pages):
        raise DeckError("؛ ".join(notes) or "صفحه‌ها کامل نیست")
    t = f["pub"]
    return {"name": "گزارش صبح" if f["edition"] == "m" else "گزارش عصر", "when": f"{A.jdate(t)}، ساعت {A.hm(t)} تهران", "pages": pages, "notes": notes}


def words(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from words(v)
    elif isinstance(o, (list, tuple)):
        for v in o:
            yield from words(v)


def check(sp, f):
    """[] when every page says what the live facts say"""
    bad = []
    for i, p in enumerate(sp["pages"], 1):
        for w in words(p):
            if w.startswith(("data:", "entekhab.net", "#")):
                continue
            if re.search(r"nan|None|undefined|inf\b", w):
                bad.append(f"صفحه‌ی {i}: مقدار خالی «{w[:40]}»")
            if re.search(r"[0-9]", w) and p["kind"] not in ("news",) and not re.fullmatch(r"[A-Z0-9]{1,12}|\d{4}-\d\d-\d\d", w) and not re.search(r"[A-Z0-9]{2,}", w):
                bad.append(f"صفحه‌ی {i}: رقم لاتین «{w[:40]}»")
            if A.BANNED.search(w) and p["kind"] != "news":
                bad.append(f"صفحه‌ی {i}: واژه‌ی ممنوع «{w[:40]}»")
        if not p["a"] or not p["b"] or len(p["a"]) > 40 or len(p["b"]) > 34:
            bad.append(f"صفحه‌ی {i}: تیتر")
    if f.get("market_old"):
        bad.append("داده‌ی بازار سایت کهنه است")
    return bad


def render(sp, chrome=None, more=""):
    """→ one JPEG for every page, drawn by headless Chrome from a page that holds everything it needs (no network)"""
    from playwright.sync_api import sync_playwright
    font = lambda w, k: f"@font-face{{font-family:V;src:url({data(os.path.join(A.ROOT, 'assets', 'fonts', w), 'font/ttf')});font-weight:{k}}}"
    doc = dict(sp, sea=data(os.path.join(HERE, "sea.jpg"), "image/jpeg"), logo=data(os.path.join(A.ROOT, "assets", "brand", "coinkurd-logo.png"), "image/png"))
    page_ = ("<!doctype html><meta charset=utf-8><style>" + font("Vazirmatn-Black.ttf", 900) + font("Vazirmatn-Bold.ttf", 700) + font("Vazirmatn-Medium.ttf", 500)
             + "body{margin:0;background:#000}</style><canvas id=c width=1080 height=1350></canvas><script>window.SPEC="
             + json.dumps(doc, ensure_ascii=False).replace("</", "<\\/") + "</script><script>" + open(os.path.join(HERE, "deck.js"), encoding="utf-8").read()
             + "".join(open(os.path.join(HERE, m), encoding="utf-8").read() for m in ([more] if isinstance(more, str) else more) if m) + "</script>")
    out = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=chrome or os.environ.get("CHROME") or "/usr/bin/google-chrome", timeout=40000,
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--font-render-hinting=none"])
        try:
            pg = br.new_page(viewport={"width": W, "height": H})
            pg.set_default_timeout(60000)
            err = []
            pg.on("pageerror", lambda e: err.append(str(e)))
            pg.set_content(page_, wait_until="load")
            if pg.evaluate("init()") != len(sp["pages"]) or err:
                raise DeckError("طرح نو باز نشد: " + "; ".join(err)[:200])
            for i in range(len(sp["pages"])):
                over = pg.evaluate("i=>draw(i)", i)
                if over or err:
                    raise DeckError(f"صفحه‌ی {i + 1}: " + str(over or err)[:200])
                out.append(base64.b64decode(pg.evaluate("document.getElementById('c').toDataURL('image/jpeg',.92).split(',')[1]")))
        finally:
            br.close()
    return out


def sound(pics, want):
    from PIL import Image
    if len(pics) != want or len(set(pics)) != want:
        return ["تعداد یا یکتایی عکس‌ها درست نیست"]
    bad = []
    for i, b in enumerate(pics, 1):
        im = Image.open(io.BytesIO(b)).convert("L")
        h = im.resize((108, 135)).histogram()
        if im.size != (W, H) or not 60_000 < len(b) < 9_000_000 or sum(h[120:]) / sum(h) < 0.01:
            bad.append(f"عکس {i} درست ساخته نشد")
    return bad


def make(alb, last=None):
    """the new pictures for an edition album.build() has gathered and checked → {"pics", "caption", "notes", "memo"}; raises DeckError"""
    f, tx = alb["f"], alb["tx"]
    sp = spec(f, tx, last)
    bad = check(sp, f)
    if bad:
        raise DeckError("؛ ".join(bad[:4]))
    pics = render(sp)
    bad = sound(pics, len(sp["pages"]))
    if bad:
        raise DeckError("؛ ".join(bad))
    cap = alb["caption"].replace("هر ۱۰ تصویر را ورق بزنید؛ از وضعیت کلی بازار تا نقشهٔ راه.", f"هر {n(len(pics))} تصویر را ورق بزنید؛ هر صفحه یک نکته و ابزار خودش در سایت.")
    if f"هر {n(len(pics))} تصویر" not in cap:
        raise DeckError("متن همراه با تعداد عکس‌ها نخواند")
    return {"pics": pics, "caption": cap, "notes": sp["notes"], "memo": {"etf_day": next((p["etf_day"] for p in sp["pages"] if p["kind"] == "money"), None)}, "spec": sp}


if __name__ == "__main__":                                       # python scripts/report_deck.py OUT [m|e] [--ai]: a preview, posts nothing
    logging.basicConfig(level=logging.INFO)
    o, ed = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "e"
    os.makedirs(o, exist_ok=True)
    try:
        from bot_videos import SIG
    except Exception:
        SIG = ""
    al = A.build(None, ed, use_ai="--ai" in sys.argv, sig=SIG)
    dk = make(al)
    for i, b in enumerate(dk["pics"], 1):
        open(os.path.join(o, f"{i}.jpg"), "wb").write(b)
    open(os.path.join(o, "caption.html"), "w").write(dk["caption"])
    slim = json.loads(json.dumps(dk["spec"], ensure_ascii=False), object_hook=lambda d: {k: ("…" if isinstance(v, str) and v.startswith("data:") else v) for k, v in d.items()})
    for p in slim["pages"]:
        for k in ("coins", "rows"):
            if k in p and p["kind"] in ("bubbles", "movers"):
                p[k] = [r[:-1] for r in p[k]]
    json.dump({"problems": al["problems"], "album_notes": al["notes"], "spec": slim}, open(os.path.join(o, "spec.json"), "w"), ensure_ascii=False, indent=1)
    print("ok", len(dk["pics"]), dk["notes"], al["problems"])
