"""
گزارش روزانه‌ی بازار برای اینستاگرام — the one compact market report a day on instagram.com/coin_kurd.
Author: Omid Dabbaghchi Mokri.

Three 1080×1350 pictures and one text: Bitcoin with its 48-hour line, eight coins with their own logos, and the mood of
the market (Fear & Greed, its last 30 days, at most two big events of the next 48 hours). Every number is read a moment
before it is drawn: prices from Binance (the site's own price source), the rest from the site's data files. Anything
missing, old or impossible stops the report; nothing is ever guessed or filled in.

bot_instagram.py calls make(time) once a day. It posts nothing itself.
Look without posting:  python scripts/daily_report.py OUT_DIR
"""
import io
import json
import os
import sys
from datetime import datetime, timedelta, timezone

import requests
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import album as A  # noqa: E402

W, H, L, R = 1080, 1350, 80, 1000                 # the picture, and the left and right edge of what is written on it
BG, INK, SOFT, GOLD = (8, 7, 6), (255, 246, 230), (203, 191, 171), (255, 174, 59)
UP, DOWN, BAR, NUMBER = (67, 217, 154), (255, 124, 110), (109, 90, 61), (255, 141, 107)
COINS = {"BTC": "بیت‌کوین", "ETH": "اتریوم", "BNB": "بی‌ان‌بی", "SOL": "سولانا", "XRP": "ریپل", "DOGE": "دوج‌کوین",
         "ADA": "کاردانو", "TRX": "ترون"}


class ReportError(RuntimeError):
    pass


# --------------------------------------------------------------- numbers
def mood_name(v):
    return "ترس شدید" if v < 25 else "ترس" if v < 45 else "خنثی" if v < 56 else "طمع" if v < 76 else "طمع شدید"


def gather(now):
    """everything the pictures and the text need, checked"""
    tk = A.tickers()
    coins = []
    for s in COINS:
        t = tk.get(s)
        if not t or not t["price"] > 0 or not -90 < t["chg"] < 400:
            raise ReportError(f"no usable price for {s}")
        coins.append({"coin": s, "price": t["price"], "chg": t["chg"]})
    k = A.klines("BTC", "1h", 48)
    btc = coins[0]["price"]
    lo, hi = min(x["l"] for x in k), max(x["h"] for x in k)
    end = datetime.fromtimestamp(k[-1]["t"] / 1000, timezone.utc)
    if len(k) != 48 or not timedelta(0) <= now - end < timedelta(hours=2) or not lo * .99 <= btc <= hi * 1.01:
        raise ReportError("the 48-hour line of Bitcoin does not fit its price")

    mk = A.site("market") or {}
    at = A.parse_dt(mk.get("updated_at"))                # a second look: the site's own number, when it is fresh
    own = next((c["price"] for c in mk.get("coins", []) if c.get("coin") == "BTC"), None)
    if own and at and now - at < timedelta(hours=3) and abs(own / btc - 1) > .08:
        raise ReportError("Binance and the site do not agree on Bitcoin")

    f = A.FR.fear(mk.get("fng"), now)                    # an old file: read live from its publisher
    hist = [(int(t), int(v)) for t, v in f.get("history") or []][-30:]
    if len(hist) < 30 or not all(0 <= v <= 100 for _, v in hist):
        raise ReportError("Fear & Greed is not complete")
    if now - datetime.fromtimestamp(hist[-1][0], timezone.utc) > timedelta(hours=26) or hist[-1][1] != f.get("value"):
        raise ReportError("Fear & Greed is old")

    ec, events = A.site("ecocal") or {}, []
    ok = A.parse_dt(ec.get("updated_at"))
    if ok and now - ok < timedelta(hours=36):            # an old calendar is left out, not shown
        t0 = now.timestamp()
        for e in sorted(ec.get("events") or [], key=lambda e: e["t"]):
            name = ((e.get("tr") or {}).get("fa") or "").strip()
            if name and t0 < e["t"] < t0 + 48 * 3600 and (e.get("i") == "H" or (e.get("i") == "M" and e.get("c") == "USD")):
                events.append({"t": e["t"], "name": name})
    return {"now": now, "coins": coins, "line": [x["c"] for x in k], "lo": lo, "hi": hi, "fng": hist[-1][1],
            "hist": [v for _, v in hist], "events": events[:2]}


def price(p):
    return "$" + A.fnum(p, 4 if p < 1 else 2 if p < 100 else 0)


# --------------------------------------------------------------- drawing
def words(im, x, base, s, size, w="m", fill=SOFT, side="r"):
    """Persian text on a baseline, from its right edge (or its left one); returns its width"""
    f, s = A.F(size, w), A.T(s)
    width = A.IC.textw(f, s)
    ImageDraw.Draw(im).text((x - width if side == "r" else x, base), A.IC.shape(s), font=f, fill=fill, anchor="ls", **A.IC._kw(s))
    return width


def digits(im, x, base, s, size, w="b", fill=INK, side="l"):
    """a number, always from left to right"""
    f = A.F(size, w)
    kw = {"direction": "ltr"} if A.IC.mode() == "raqm" else {}
    width = f.getlength(s, **kw)
    ImageDraw.Draw(im).text((x - width if side == "r" else x, base), s, font=f, fill=fill, anchor="ls", **kw)
    return width


def change(im, x, base, v, size):
    """▲ ۳٫۷٪ from its left edge; a change that rounds to zero has no arrow and no colour"""
    v = round(v, 1)
    col = UP if v > 0 else DOWN if v < 0 else SOFT
    if v:
        k, a = 8, size * .575                            # the arrow is drawn larger and made smaller, so its edges are smooth
        t = Image.new("L", (round(a * k), round(a * k * .93)), 0)
        w, h = t.size
        ImageDraw.Draw(t).polygon([(0, h), (w, h), (w / 2, 0)] if v > 0 else [(0, 0), (w, 0), (w / 2, h)], fill=255)
        t = t.resize((round(a), round(a * .93)), Image.LANCZOS)
        im.paste(col, (round(x + size * .2), round(base - size * .02 - t.height)), t)
    digits(im, x + size * 1.24, base, A.fpct(v), size, "k", col)


def logo(sym, size):
    """the coin's own logo in a circle: from the site's folder, or the same file from the site's repository"""
    p = os.path.join(A.ROOT, "data", "logos", sym + ".png")
    if os.path.exists(p):
        im = Image.open(p)
    else:
        r = requests.get(A.RAW + f"logos/{sym}.png", headers=A.UA, timeout=30)
        r.raise_for_status()
        im = Image.open(io.BytesIO(r.content))
    im = im.convert("RGBA").resize((size, size), Image.LANCZOS)
    m = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(m).ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", (size, size), 0), m))
    return im


def page(title, i, now):
    """the dark page with its warm light at the top, the line above, the page number and Entekhab's logo below"""
    im = Image.new("RGB", (W, H), BG)
    glow = Image.radial_gradient("L").resize((1800, 1280), Image.BICUBIC).point(lambda v: round(max(0, 1 - v * 1.4142 / 255 / .7) * .26 * 255))
    im.paste((249, 150, 30), (972 - 900, -640), glow)
    words(im, R, 133, title, 36, "b")
    words(im, L, 133, f"{A.WEEKDAYS[A.teh(now).weekday()]} {A.jday(now)}، ساعت {A.hm(now)} تهران", 36, "b", side="l")
    digits(im, L, 1258, f"{i} / 3".translate(A.FA), 34, "b", SOFT)
    lg = Image.open(os.path.join(A.ROOT, "assets", "logo-hero.webp")).convert("RGBA")
    lg = lg.resize((round(lg.width * 84 / lg.height), 84), Image.LANCZOS)
    im.paste(lg, (R - lg.width, 1206), lg)
    return im


def bitcoin(f):
    im, b, S = page("بازار امروز", 1, f["now"]), f["coins"][0], 3
    lg = logo("BTC", 104)
    im.paste(lg, (R - 104, 227), lg)
    words(im, R - 130, 297, COINS["BTC"], 84, "k", INK)
    change(im, L, 296, b["chg"], 64)
    digits(im, R, 508, price(round(b["price"])), 206, "k", INK, "r")
    words(im, R, 621, f"توی ۴۸ ساعت: کف {A.fnum(f['lo'])} و سقف {A.fnum(f['hi'])} دلار", 44)
    v = f["line"]
    lo, hi = min(v), max(v)
    pts = [(i / (len(v) - 1) * W, 690 + 430 - (p - lo) / ((hi - lo) or 1) * 360) for i, p in enumerate(v)]
    area = Image.new("L", (W, H), 0)
    ImageDraw.Draw(area).polygon([(0, 1160), *pts, (W, 1160)], fill=255)
    top = min(y for _, y in pts)
    fade = Image.linear_gradient("L").resize((W, round(1160 - top))).point(lambda x: round((255 - x) * .42))
    shade = Image.new("L", (W, H), 0)
    shade.paste(fade, (0, round(top)))
    im.paste(GOLD, (0, 0), Image.composite(shade, Image.new("L", (W, H), 0), area))
    line = Image.new("L", (W * S, 480 * S), 0)
    d = ImageDraw.Draw(line)
    q = [(x * S, (y - 680) * S) for x, y in pts]
    d.line(q, fill=255, width=8 * S)
    for x, y in q:
        d.ellipse([x - 4 * S, y - 4 * S, x + 4 * S, y + 4 * S], fill=255)
    im.paste(GOLD, (0, 680), line.resize((W, 480), Image.LANCZOS))
    return im


def coins(f):
    im = page("۲۴ ساعت گذشته", 2, f["now"])
    for i, c in enumerate(f["coins"]):
        y = 196 + i * 123.75
        rule = Image.new("L", (R - L, 2), 36)
        im.paste((255, 255, 255), (L, round(y)), rule)
        lg = logo(c["coin"], 76)
        im.paste(lg, (R - 76, round(y + 20)), lg)
        words(im, R - 102, round(y + 71), COINS[c["coin"]], 50, "b", INK)
        digits(im, 356, round(y + 71), price(c["price"]), 50, "m", SOFT)
        change(im, L, round(y + 71), c["chg"], 50)
    return im


def mood(f):
    im, d4 = page("حال بازار", 3, f["now"]), 4
    n = digits(im, R, 393, str(f["fng"]).translate(A.FA), 250, "k", NUMBER, "r")
    x = R - n - 34
    words(im, x, 393, mood_name(f["fng"]), 80, "k", INK)
    words(im, x, 476, "شاخص ترس و طمع، از ۱۰۰", 42)
    # the scale
    w, h = (R - L) * d4, 26 * d4
    strip = Image.new("RGB", (R - L, 1))
    stops = [(0, (255, 111, 97)), (.5, GOLD), (1, UP)]
    for i in range(R - L):
        t = i / (R - L - 1)
        (a, ca), (b, cb) = (stops[0], stops[1]) if t < .5 else (stops[1], stops[2])
        strip.putpixel((i, 0), tuple(round(p + (q - p) * (t - a) / (b - a)) for p, q in zip(ca, cb)))
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], 13 * d4, fill=255)
    im.paste(strip.resize((R - L, 26)), (L, 543), m.resize((R - L, 26), Image.LANCZOS))
    knob = Image.new("RGBA", (44 * d4, 44 * d4), BG + (0,))
    k = ImageDraw.Draw(knob)
    k.ellipse([0, 0, 44 * d4 - 1, 44 * d4 - 1], fill=BG + (255,))
    k.ellipse([8 * d4, 8 * d4, 36 * d4 - 1, 36 * d4 - 1], fill=INK + (255,))
    knob = knob.resize((44, 44), Image.LANCZOS)
    im.paste(knob, (round(L + f["fng"] / 100 * (R - L)) - 22, 534), knob)
    # thirty days
    words(im, R, 674, "۳۰ روز گذشته", 44)
    ev = f["events"]
    top, bottom = 722, 1093 - (92 * len(ev) + 14 if ev else 0)
    gap, n = 9, len(f["hist"])
    bw = (R - L - gap * (n - 1)) / n
    sheet = Image.new("RGB", ((R - L) * d4, (bottom - top) * d4), BG)
    s = ImageDraw.Draw(sheet)
    for i, v in enumerate(f["hist"]):
        x0, hh = i * (bw + gap), max(4, v) / max(4, *f["hist"]) * (bottom - top)
        s.rounded_rectangle([x0 * d4, (bottom - top - hh) * d4, (x0 + bw) * d4 - 1, (bottom - top) * d4], min(7, hh / 2) * d4,
                            fill=GOLD if i == n - 1 else BAR, corners=(True, True, False, False))
    im.paste(sheet.resize((R - L, bottom - top), Image.LANCZOS), (L, top))
    for i, e in enumerate(ev):
        t, base = datetime.fromtimestamp(e["t"], timezone.utc), bottom + 66 + i * 92
        room = R - L - 30 - words(im, L, base, f"{A.WEEKDAYS[A.teh(t).weekday()]} {A.hm(t)}", 44, "b", INK, "l")
        size = next((z for z in (44, 40, 36, 32) if A.IC.textw(A.F(z, "r"), e["name"]) <= room), None)
        if size:
            words(im, R, base, e["name"], size, "r", INK)
        else:                                            # a long name takes two smaller lines
            rows = A.IC.wrap(A.T(e["name"]), A.F(30, "r"), room)
            for j, row in enumerate(rows[:2]):
                words(im, R, base - 20 + j * 42, row, 30, "r", INK)
    words(im, R, 1137, "آموزشیه، پیشنهاد خرید یا فروش نیست.", 38)
    return im


# --------------------------------------------------------------- the text and the whole thing
def text(f):
    b, now = f["coins"][0], f["now"]
    c = round(b["chg"], 1)
    move = f"{A.fpct(c)} {'بالاتر' if c > 0 else 'پایین‌تر'} از دیروز" if c else "تقریباً مثل دیروز"
    return f"""بازار امروز، {A.WEEKDAYS[A.teh(now).weekday()]} {A.jday(now)}: بیت‌کوین {A.fnum(b['price'])} دلار، {move}. شاخص ترس و طمع {str(f['fng']).translate(A.FA)}، یعنی {mood_name(f['fng'])}.

امروز کدوم ارز رو زیر نظر داری؟

گزارش کامل ۱۰ صفحه‌ای، هر صبح و عصر توی تلگرام Coin_Kurd.

آموزشیه، پیشنهاد خرید یا فروش نیست.

#بیت_کوین #بازار_کریپتو #ترس_و_طمع"""


def draw(f):
    out = []
    for im in (bitcoin(f), coins(f), mood(f)):
        b = io.BytesIO()
        im.save(b, "JPEG", quality=93, subsampling=0, optimize=True)
        out.append(b.getvalue())
    return out


def make(now=None):
    """→ (three JPEGs, the text)"""
    f = gather(now or datetime.now(timezone.utc))
    return draw(f), text(f)


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    pics, cap = make()
    for i, b in enumerate(pics, 1):
        with open(os.path.join(out, f"{i}.jpg"), "wb") as fh:
            fh.write(b)
    with open(os.path.join(out, "caption.txt"), "w", encoding="utf-8") as fh:
        fh.write(cap)
    print(json.dumps({"pictures": len(pics), "caption": cap}, ensure_ascii=False, indent=1))
