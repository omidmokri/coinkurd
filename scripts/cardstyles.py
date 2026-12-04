# -*- coding: utf-8 -*-
"""
cardstyles.py — new design families for the channel's pictures (owner, Dec 4: "the pictures are all the same: one
colour page, one chart and a few plain lines; vary them, change the frames, put real ideas in them").

infocard.py draws every card as the same dark neon dashboard. This module adds six different design families
that take the SAME checked content (infocard._check_content: title, quick line, hero number, key figures, pros and
cons) and the same market data, so nothing on a card is ever invented:

  paper     editorial magazine page: warm paper, black ink headline, giant number in one strong colour,
            numbered key points
  poster    bold colour poster: two-tone diagonal field, the hero number as the picture itself
  split     duotone split: a colour column of big figures beside a dark text column, pros and cons at the foot
  chart     data story: the last 48 hours of Bitcoin as one large, clean chart with the price and change
  quote     the story in one sentence: an oversized quote over a deep gradient
  figures   three numbers: each key figure as a big number with its meaning beside it

Rules kept from infocard: Persian text is shaped and verified before drawing (TextError otherwise), the official
logo is pasted unchanged (proportional downscale only), the channel name appears only in the footer, and no drawn
separator lines are used anywhere (owner's rule, Dec 4).
"""
import hashlib
import math
import random
import re
import time
from datetime import datetime, timezone

from PIL import Image, ImageDraw, ImageFilter

import infocard as IC

W, H = IC.W, IC.H
M = 64
FAMILIES = ["paper", "poster", "split", "chart", "quote", "figures"]

# one strong colour per card, chosen without repeating; (main, deep, soft)
INKS = [
    ((214, 40, 57), (120, 14, 30), (255, 225, 228)),     # signal red
    ((0, 122, 255), (0, 50, 130), (220, 236, 255)),      # cobalt
    ((247, 147, 26), (150, 70, 0), (255, 238, 214)),     # bitcoin orange
    ((0, 168, 120), (0, 80, 60), (214, 246, 234)),       # emerald
    ((124, 58, 237), (60, 20, 130), (236, 226, 255)),    # violet
    ((236, 72, 153), (130, 20, 80), (253, 226, 240)),    # magenta
    ((14, 165, 233), (8, 80, 120), (220, 242, 252)),     # sky
    ((202, 138, 4), (110, 70, 0), (252, 243, 214)),      # mustard gold
]
INK = (17, 17, 20)
PAPER = (246, 241, 232)


def pick(hist=None, seed=None):
    """-> (family, ink) without repeating the last families/colours; hist is the bot's visual state"""
    hist = hist if hist is not None else {}
    rnd = random.Random(hashlib.sha256(str(seed if seed is not None else time.time_ns()).encode()).digest())
    used = hist.setdefault("fams", [])[-3:]
    fam = rnd.choice([f for f in FAMILIES if f not in used] or FAMILIES)
    usedi = hist.setdefault("inks", [])[-3:]
    ink = rnd.choice([i for i in range(len(INKS)) if i not in usedi])
    hist["fams"].append(fam)
    hist["inks"].append(ink)
    del hist["fams"][:-40]
    del hist["inks"][:-40]
    return fam, INKS[ink], rnd


# ------------------------------------------------------------------ helpers
def _grain(im, rnd, amount=10):
    """fine paper grain so a flat colour does not look like a default fill"""
    n = Image.effect_noise((W // 2, H // 2), 40).resize((W, H)).convert("L")
    n = n.point(lambda v: 128 + (v - 128) * amount // 40)
    g = Image.merge("RGBA", (n, n, n, Image.new("L", (W, H), 18)))
    im.alpha_composite(g)


def _diag(c1, c2, angle=0.35):
    """two-colour diagonal gradient"""
    base = Image.new("RGB", (W, H))
    px = base.load()
    ca, sa = math.cos(angle), math.sin(angle)
    span = W * abs(ca) + H * abs(sa)
    for y in range(0, H, 2):
        for x in range(0, W, 2):
            t = min(1, max(0, (x * ca + y * sa) / span))
            col = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
            px[x, y] = col
            if x + 1 < W:
                px[x + 1, y] = col
            if y + 1 < H:
                px[x, y + 1] = col
                if x + 1 < W:
                    px[x + 1, y + 1] = col
    return base.convert("RGBA")


def _shadowed(im, draw_fn, blur=14, alpha=110):
    """draw something twice: a soft dark shadow, then the thing itself"""
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(sh), (0, 0, 0, alpha), 0, 6)
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    draw_fn(ImageDraw.Draw(im), None, 0, 0)


def _lines(d, xr, y, lines, f, fill, lead=1.32, center=False):
    lh = int(f.size * lead)
    for ln in lines:
        if center:
            IC.ctext(d, W / 2, y, ln, f, fill)
        else:
            IC.rtext(d, xr, y, ln, f, fill)
        y += lh
    return y


_WORD = re.compile(r"[\w\u200c]")


def _num_parts(line):
    """'۳۵ هزار بیت‌کوین در ترازنامه' -> ('۳۵ هزار بیت‌کوین', 'در ترازنامه'); None when the line has no number"""
    m = IC.NUM.search(line or "")
    if not m or not m.group(1).strip("٬,٫."):
        return None
    end = m.end()
    groups = [m.group(1), m.group(2), m.group(3)]
    # a unit only counts when it is a whole word: 'اتریوم' must not become the number '۴۲۰ هزار اتر'
    for gi in (3, 2):
        if groups[gi - 1] and m.end(gi) == end and end < len(line) and _WORD.match(line[end]):
            groups[gi - 1] = None
            end = m.end(gi - 1) if gi == 3 and m.group(2) else m.end(1)
    num = " ".join(x for x in groups if x).replace(",", "٬").translate(IC.FA_DIGITS)
    rest = (line[:m.start()] + " " + line[end:]).strip(" :،-•")
    return num.strip(), re.sub(r"\s{2,}", " ", rest)


def _digits(num):
    return re.sub(r"[^0-9۰-۹]", "", (num or "").translate(IC.FA_DIGITS))


def _hero(c):
    """the hero figure with its caption cleaned: a caption that repeats the number keeps only its words"""
    h = c.get("hero")
    if not h:
        return None
    num, cap = h[0], h[1] or ""
    p = _num_parts(cap)
    if p and _digits(p[0]) == _digits(num):
        num, cap = (p[0] if len(p[0]) > len(num) else num), p[1]
    return num, cap


def _figures(c, n=3):
    out = []
    if _hero(c):
        out.append(_hero(c))
    for ln in c.get("card") or []:
        p = _num_parts(ln)
        if p and all(_digits(p[0]) != _digits(o[0]) for o in out):
            out.append(p)
    return out[:n]


def _date(mk):
    return IC.jalali(mk.get("at") or datetime.now(timezone.utc))


def _footer(im, dark=True, ink=None):
    """brand footer without any rule line: a solid band, channel name and slogan"""
    d = ImageDraw.Draw(im)
    y = H - 104
    d.rectangle([0, y, W, H], fill=(12, 12, 16, 255) if dark else PAPER + (255,))
    name_col = (255, 255, 255, 255) if dark else INK + (255,)
    IC.rtext(d, W - M, y + 30, IC.CHANNEL, IC.font(38), name_col)
    IC.ltext(d, M, y + 36, IC.SLOGAN, IC.font(30), (ink or (200, 200, 200)) + (255,))


def _rr(im, box, r, fill):
    """rounded box that really blends (ImageDraw on an RGBA image overwrites alpha instead of mixing)"""
    if len(fill) == 3 or fill[3] == 255:
        ImageDraw.Draw(im).rounded_rectangle(box, r, fill=fill)
        return
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(lay).rounded_rectangle(box, r, fill=fill)
    im.alpha_composite(lay)


def _vcenter(y, block_h, floor):
    """start of a block pushed down to sit in the middle of the space left, so no card ends in a blank half"""
    free = floor - y - block_h
    return y + max(0, free // 2)


def _badge(d, xr, y, text, bg, fg, size=28):
    f = IC.font(size)
    w = IC.textw(f, text) + 44
    d.rounded_rectangle([xr - w, y, xr, y + size + 26], (size + 26) // 2, fill=bg)
    IC.rtext(d, xr - 22, y + 9, text, f, fg)
    return w


# ------------------------------------------------------------------ 1. paper (editorial page)
def paper(c, mk, ink, rnd):
    main, deep, soft = ink
    im = Image.new("RGBA", (W, H), PAPER + (255,))
    _grain(im, rnd, 8)
    d = ImageDraw.Draw(im)
    IC._logo(im, M - 4, 44, 112)
    _badge(d, W - M, 52, c["badge"], main + (255,), (255, 255, 255, 255))
    IC.rtext(d, W - M, 118, _date(mk), IC.font(26), (90, 86, 80, 255))
    f, sz, ls = IC.fit(c["title"], (84, 76, 68, 60, 54), W - 2 * M, 4)
    y = _lines(d, W - M, 190, ls, f, INK + (255,), 1.28)
    y += 26
    hero = _hero(c)
    if hero:
        fh, _, hl = IC.fit(hero[0], (150, 130, 112, 96, 84), W - 2 * M, 1)
        IC.rtext(d, W - M, y, hl[0], fh, main + (255,))
        y += int(fh.size * 1.4)
        fc, _, cl = IC.fit(hero[1], (32, 30, 28), W - 2 * M, 2)
        y = _lines(d, W - M, y, cl, fc, (70, 66, 60, 255)) + 30
    floor = H - 104 - 40
    hero_num = _digits((hero or ("",))[0])
    pts = [p for p in (c.get("card") or []) if not (hero_num and _digits((_num_parts(p) or ("",))[0]) == hero_num)][:3]
    blocks = []                                       # (height, painter) so the body can sit centred
    if c.get("quick") and len(pts) < 3:
        fq, _, ql = IC.fit(c["quick"], (34, 31, 28), W - 2 * M - 56, 3)
        bh = len(ql) * int(fq.size * 1.4) + 44
        blocks.append((bh + 30, lambda yy, fq=fq, ql=ql, bh=bh: (
            _rr(im, [M, yy, W - M, yy + bh], 22, soft + (255,)),
            _lines(ImageDraw.Draw(im), W - M - 28, yy + 22, ql, fq, deep + (255,), 1.4))))
    for i, p in enumerate(pts):
        fp, _, pl = IC.fit(p, (36, 33, 30, 28), W - 2 * M - 100, 2)
        need = max(len(pl) * int(fp.size * 1.34), 66)
        blocks.append((need + 22, lambda yy, i=i, fp=fp, pl=pl: (
            IC.ctext(ImageDraw.Draw(im), W - M - 30, yy - 16, IC.fa_num(i + 1), IC.font(64), main + (255,)),
            _lines(ImageDraw.Draw(im), W - M - 100, yy + 4, pl, fp, INK + (255,)))))
    for j, tx in enumerate((c.get("term") or [])[:2]):
        clr = (22, 150, 80) if j == 0 else (200, 40, 50)
        fx, _, xl = IC.fit(tx, (30, 28, 26), W - 2 * M - 70, 2)
        need = len(xl) * int(fx.size * 1.34)
        blocks.append((need + 18, lambda yy, clr=clr, fx=fx, xl=xl: (
            ImageDraw.Draw(im).ellipse([W - M - 26, yy + 12, W - M - 6, yy + 32], fill=clr + (255,)),
            _lines(ImageDraw.Draw(im), W - M - 46, yy, xl, fx, (60, 58, 54, 255)))))
    keep, tot = [], 0
    for h, fn in blocks:
        if y + tot + h > floor:
            break
        keep.append((h, fn))
        tot += h
    yy = _vcenter(y, tot, floor)
    for h, fn in keep:
        fn(yy)
        yy += h
    _footer(im, dark=True, ink=main)
    return im


# ------------------------------------------------------------------ 2. poster (colour field)
def poster(c, mk, ink, rnd):
    main, deep, soft = ink
    im = _diag(deep, main, rnd.uniform(0.2, 1.1))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dl = ImageDraw.Draw(lay)
    cx, cy, r = rnd.randint(620, 980), rnd.randint(160, 420), rnd.randint(260, 420)
    dl.ellipse([cx - r, cy - r, cx + r, cy + r], fill=soft + (34,))
    r2 = int(r * 0.62)
    dl.ellipse([cx - r2 - 120, cy + r - r2, cx + r2 - 120, cy + r + r2], fill=(255, 255, 255, 22))
    im.alpha_composite(lay.filter(ImageFilter.GaussianBlur(2)))
    d = ImageDraw.Draw(im)
    IC._logo(im, (W - 120) / 2, 46, 120)
    IC.ctext(d, W / 2, 182, c["badge"] + "  •  " + _date(mk), IC.font(28), (255, 255, 255, 220))
    hero = (_figures(c, 1) or [None])[0]
    y = 330
    if hero:
        fh, _, hl = IC.fit(hero[0], (190, 160, 136, 116, 100), W - 2 * M, 2)

        def draw(dd, col, dx, dy):
            yy = y
            for ln in hl:
                IC.ctext(dd, W / 2 + dx, yy + dy, ln, fh, col or (255, 255, 255, 255))
                yy += int(fh.size * 1.12)
        _shadowed(im, draw, 18, 120)
        y += len(hl) * int(fh.size * 1.12) + int(fh.size * 0.3)
        fc, _, cl = IC.fit(hero[1], (34, 31, 28), W - 2 * M - 80, 2)
        y = _lines(d, 0, y, cl, fc, soft + (255,), center=True) + 50
    ft, _, tl = IC.fit(c["title"], (62, 56, 50, 46), W - 2 * M - 40, 4)
    box_h = len(tl) * int(ft.size * 1.3) + 60
    top = max(y, H - 104 - 60 - box_h - 120)
    _rr(im, [M, top, W - M, top + box_h], 34, (0, 0, 0, 90))
    d = ImageDraw.Draw(im)
    _lines(d, 0, top + 30, tl, ft, (255, 255, 255, 255), 1.3, center=True)
    if c.get("quick") and top + box_h + 110 < H - 104:
        fq, _, ql = IC.fit(c["quick"], (30, 28), W - 2 * M - 40, 2)
        _lines(d, 0, top + box_h + 26, ql, fq, (255, 255, 255, 225), center=True)
    _footer(im, dark=True, ink=soft)
    return im


# ------------------------------------------------------------------ 3. split (duotone)
def split(c, mk, ink, rnd):
    main, deep, soft = ink
    im = Image.new("RGBA", (W, H), (16, 18, 24, 255))
    cw = 400                                         # colour column on the left (the text reads from the right)
    col = _diag(main, deep, 1.3).crop((0, 0, cw, H))
    im.alpha_composite(col, (0, 0))
    d = ImageDraw.Draw(im)
    IC._logo(im, 40, 44, 110)
    figs = _figures(c, 3)
    y = 210
    for num, label in figs:
        fn, _, nl = IC.fit(num, (78, 66, 56, 48, 42), cw - 70, 2)
        y = _lines(d, cw - 36, y, nl, fn, (255, 255, 255, 255), 1.12)
        fl, _, ll = IC.fit(label or "", (27, 25, 23), cw - 70, 3)
        if label:
            y = _lines(d, cw - 36, y + 10, ll, fl, soft + (240,), 1.32)
        y += 56
        if y > H - 300:
            break
    xr, tw = W - M + 10, W - cw - 2 * M + 10
    _badge(d, xr, 52, c["badge"], main + (255,), (255, 255, 255, 255), 26)
    IC.rtext(d, xr, 116, _date(mk), IC.font(25), (170, 176, 190, 255))
    def column(im, y0):
        """the right-hand text column; run once on a scratch image to measure it, then centred for real"""
        d = ImageDraw.Draw(im)
        ft, _, tl = IC.fit(c["title"], (64, 58, 52, 46, 42), tw, 5)
        y = _lines(d, xr, y0, tl, ft, (255, 255, 255, 255), 1.3) + 30
        if c.get("quick"):
            fq, _, ql = IC.fit(c["quick"], (31, 29, 27), tw, 5)
            y = _lines(d, xr, y, ql, fq, (196, 202, 214, 255), 1.45) + 36
        term = (c.get("term") or [])[:2]
        marks = [((34, 197, 94), "▲"), ((239, 68, 68), "▼")]
        for i, tx in enumerate(term):
            fx, _, xl = IC.fit(tx, (27, 25, 23), tw - 60, 3)
            h = len(xl) * int(fx.size * 1.36) + 36
            if y + h > H - 104 - 30:
                break
            clr = marks[i % 2][0]
            _rr(im, [cw + M - 10, y, xr, y + h], 20, clr + (46,))
            d = ImageDraw.Draw(im)
            d.ellipse([xr - 40, y + 22, xr - 22, y + 40], fill=clr + (255,))
            _lines(d, xr - 56, y + 16, xl, fx, (236, 240, 246, 255), 1.36)
            y += h + 18
        figs_txt = {f[0] for f in figs}
        figs_txt = {_digits(f[0]) for f in figs}
        rest = [p for p in (c.get("card") or []) if _digits((_num_parts(p) or ("",))[0]) not in figs_txt]
        y += 20
        for p in rest[:3]:
            fp, _, pl = IC.fit(p, (29, 27, 25), tw - 40, 2)
            h = len(pl) * int(fp.size * 1.36)
            if y + h > H - 104 - 30:
                break
            d.ellipse([xr - 14, y + 14, xr, y + 28], fill=main + (255,))
            _lines(d, xr - 30, y, pl, fp, (220, 224, 232, 255), 1.36)
            y += h + 18
        return y

    end = column(Image.new("RGBA", (W, H)), 186)
    column(im, _vcenter(186, end - 186, H - 104 - 40))
    _footer(im, dark=True, ink=soft)
    return im


# ------------------------------------------------------------------ 4. chart (data story)
def chart(c, mk, ink, rnd):
    series = [p[3] if isinstance(p, (list, tuple)) else p for p in (mk.get("series") or [])]
    series = [float(x) for x in series if x]
    if len(series) < 12:
        raise ValueError("no chart data")
    main, deep, soft = ink
    im = Image.new("RGBA", (W, H), (250, 250, 248, 255))
    d = ImageDraw.Draw(im)
    IC._logo(im, M - 4, 44, 104)
    _badge(d, W - M, 50, c["badge"], INK + (255,), (255, 255, 255, 255), 26)
    IC.rtext(d, W - M, 112, _date(mk), IC.font(25), (110, 110, 116, 255))
    ft, _, tl = IC.fit(c["title"], (60, 54, 48, 44), W - 2 * M, 3)
    y = _lines(d, W - M, 176, tl, ft, INK + (255,), 1.28) + 24
    row = next((r for r in mk.get("rows") or [] if r.get("coin") == "BTC"), None)
    last, first = series[-1], series[0]
    chg = (last / first - 1) * 100 if first else 0
    up = chg >= 0
    clr = (16, 163, 74) if up else (220, 38, 38)
    price = IC._price(row["price"]) if row else IC.fa_num(last)
    IC.rtext(d, W - M, y, price + " دلار", IC.font(74), INK + (255,))
    chip = IC.fa_num(abs(chg), 2) + "٪ " + ("رشد" if up else "افت") + " در ۴۸ ساعت"
    fcp = IC.font(28)
    cw = IC.textw(fcp, chip) + 40
    _rr(im, [M, y + 18, M + cw, y + 72], 27, clr + (36,))
    d = ImageDraw.Draw(im)
    IC.ltext(d, M + 20, y + 27, chip, fcp, clr + (255,))
    IC.rtext(d, W - M, y + 92, "بیت‌کوین", IC.font(28), (110, 110, 116, 255))
    top, bot = y + 150, H - 104 - (300 if c.get("quick") else 120)
    lo, hi = min(series), max(series)
    pad = (hi - lo) * 0.12 or 1
    lo, hi = lo - pad, hi + pad
    pts = [(M + i * (W - 2 * M) / (len(series) - 1), bot - (v - lo) / (hi - lo) * (bot - top)) for i, v in enumerate(series)]
    fill = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(pts + [(W - M, bot), (M, bot)], fill=255)
    grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for yy in range(int(top), int(bot) + 1):
        a = int(110 * (1 - (yy - top) / max(1, bot - top)))
        gd.line([(0, yy), (W, yy)], fill=main + (a,))
    fill.paste(grad, (0, 0), mask)
    im.alpha_composite(fill)
    d = ImageDraw.Draw(im)
    d.line(pts, fill=main + (255,), width=6, joint="curve")
    hx, hy = max(pts, key=lambda p: -p[1])
    lx, ly = min(pts, key=lambda p: -p[1])
    for (px, py), v, above in (((hx, hy), hi - pad, True), ((lx, ly), lo + pad, False)):
        d.ellipse([px - 9, py - 9, px + 9, py + 9], fill=(255, 255, 255, 255), outline=main + (255,), width=4)
        lab = IC.fa_num(v)
        fl = IC.font(24)
        lw = IC.textw(fl, lab)
        tx = min(max(px - lw / 2, M), W - M - lw)
        IC.ltext(d, tx, py - 46 if above else py + 16, lab, fl, (60, 60, 66, 255))
    dot = pts[-1]
    d.ellipse([dot[0] - 12, dot[1] - 12, dot[0] + 12, dot[1] + 12], fill=main + (255,))
    if c.get("quick"):
        fq, _, ql = IC.fit(c["quick"], (32, 30, 28), W - 2 * M - 40, 4)
        bh = len(ql) * int(fq.size * 1.42) + 44
        by = H - 104 - 40 - bh
        d.rounded_rectangle([M, by, W - M, by + bh], 24, fill=soft + (255,))
        _lines(d, W - M - 24, by + 22, ql, fq, deep + (255,), 1.42)
    _footer(im, dark=True, ink=main)
    return im


# ------------------------------------------------------------------ 5. quote (one sentence)
def quote(c, mk, ink, rnd):
    if not c.get("quick"):
        raise ValueError("no sentence for a quote")
    main, deep, soft = ink
    im = _diag((14, 12, 22), tuple(int(x * 0.55) for x in deep), rnd.uniform(0.9, 1.5))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([W - 640, -260, W + 220, 560], fill=main + (90,))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    d = ImageDraw.Draw(im)
    IC._logo(im, M - 4, 44, 108)
    IC.rtext(d, W - M, 60, c["badge"] + "  •  " + _date(mk), IC.font(27), soft + (230,))
    fq, _, ql = IC.fit(c["quick"], (66, 60, 54, 48, 44), W - 2 * M - 20, 6)
    ft0, _, tl0 = IC.fit(c["title"], (34, 31, 28), W - 2 * M - 60, 3)
    body = len(ql) * int(fq.size * 1.36) + 40 + len(tl0) * int(ft0.size * 1.32) + 40 + (114 if c.get("hero") else 0)
    y0 = _vcenter(400, body, H - 104 - 60)
    IC.rtext(d, W - M + 8, max(96, y0 - 310), "«", IC.font(260), main + (255,))
    y = _lines(d, W - M, y0, ql, fq, (255, 255, 255, 255), 1.36) + 40
    ft, _, tl = IC.fit(c["title"], (34, 31, 28), W - 2 * M - 60, 3)
    d.rounded_rectangle([W - M - 12, y + 6, W - M, y + 6 + len(tl) * int(ft.size * 1.32)], 6, fill=main + (255,))
    y = _lines(d, W - M - 34, y, tl, ft, soft + (255,), 1.32) + 40
    if _hero(c) and y + 150 < H - 104 - 40:
        fh, _, hl = IC.fit(_hero(c)[0], (64, 56, 48), W - 2 * M, 1)
        hw = IC.textw(fh, hl[0]) + 70
        d.rounded_rectangle([W - M - hw, y, W - M, y + fh.size + 50], 28, fill=main + (255,))
        IC.rtext(d, W - M - 35, y + 18, hl[0], fh, (255, 255, 255, 255))
    _footer(im, dark=True, ink=soft)
    return im


# ------------------------------------------------------------------ 6. figures (three numbers)
def figures(c, mk, ink, rnd):
    figs = _figures(c, 3)
    if len(figs) < 2:
        raise ValueError("fewer than two figures")
    main, deep, soft = ink
    im = Image.new("RGBA", (W, H), (10, 10, 12, 255))
    d = ImageDraw.Draw(im)
    IC._logo(im, M - 4, 44, 108)
    _badge(d, W - M, 52, c["badge"], main + (255,), (255, 255, 255, 255), 26)
    IC.rtext(d, W - M, 116, _date(mk), IC.font(25), (150, 150, 160, 255))
    ft, _, tl = IC.fit(c["title"], (58, 52, 46, 42), W - 2 * M, 3)
    y = _lines(d, W - M, 186, tl, ft, (255, 255, 255, 255), 1.3) + 40
    avail = H - 104 - 40 - y
    each = min(avail // len(figs), 290)
    y = _vcenter(y, each * len(figs), H - 104 - 40)
    tints = [main, soft, tuple(min(255, int(v * 0.8 + 50)) for v in main)]
    for i, (num, label) in enumerate(figs):
        top = y + i * each
        _rr(im, [M, top, W - M, top + each - 22], 30, (255, 255, 255, 16) if i % 2 else main + (44,))
        d = ImageDraw.Draw(im)
        fn, _, nl = IC.fit(num, (104, 92, 80, 68, 58), W - 2 * M - 60, 1)
        IC.rtext(d, W - M - 30, top + 22, nl[0], fn, tints[i % 3] + (255,))
        if label:
            fl, _, ll = IC.fit(label, (30, 28, 26), W - 2 * M - 60, 2)
            _lines(d, W - M - 30, top + 34 + int(fn.size * 1.15), ll, fl, (214, 214, 222, 255), 1.3)
    _footer(im, dark=True, ink=main)
    return im


FN = {"paper": paper, "poster": poster, "split": split, "chart": chart, "quote": quote, "figures": figures}


def draw(c, mk, hist=None, family=None, seed=None):
    """checked content dict + market -> RGBA image, or None when no family could draw it (caller falls back)"""
    fam, ink, rnd = pick(hist, seed)
    order = [family or fam] + [f for f in FAMILIES if f != (family or fam)]
    for f in order:
        try:
            return FN[f](c, mk, ink, rnd), f
        except IC.TextError:
            raise
        except Exception as ex:                       # a family that cannot draw this story hands it on
            IC.log.info("card family %s skipped: %s", f, ex)
    return None, None
