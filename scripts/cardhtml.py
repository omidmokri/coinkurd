"""Professional channel cards drawn with HTML/CSS and photographed by headless Chrome (1080×1350).

The owner asked on 2026-12-04 for captivating, UI/UX-grade designs in place of the plain Pillow cards. Each design
is a real layout (glass tiles, gradient type, a live price chart, 3D icons and coins from the site), filled with the
dossier's own proof-read text. Nothing is posted until the owner approves the preview: infocard.py only calls this
module when CARD_STYLES is on. Any failure (no Chrome, text that will not fit) returns None and the old card is used.
"""
import base64
import html
import json
import logging
import os
import random
import re
from datetime import datetime, timezone

import infocard as IC
import cardstyles as CS

log = logging.getLogger("cardhtml")
ROOT = IC.ROOT
W, H = 1080, 1350
FAMILIES = ["bento", "cover", "alert", "story", "sides", "insight"]

# ── small helpers ──────────────────────────────────────────────────────────────────────────────────────────────────

_CACHE = {}


def _data(path):
    """a local asset as a data: URI (Chrome then needs no file access and no network)"""
    if path in _CACHE:
        return _CACHE[path]
    full = os.path.join(ROOT, path)
    if not os.path.exists(full):
        _CACHE[path] = ""
        return ""
    ext = path.rsplit(".", 1)[-1].lower()
    mime = {"png": "image/png", "webp": "image/webp", "woff2": "font/woff2", "ttf": "font/ttf"}.get(ext, "application/octet-stream")
    _CACHE[path] = f"data:{mime};base64," + base64.b64encode(open(full, "rb").read()).decode()
    return _CACHE[path]


def e(s):
    return html.escape(s or "", quote=True)


def _fonts():
    faces = [("V", "Vazirmatn-Regular.woff2", 400), ("V", "Vazirmatn-Medium.ttf", 500), ("V", "Vazirmatn-Bold.woff2", 700),
             ("V", "Vazirmatn-Black.woff2", 900), ("G", "SpaceGrotesk-500.woff2", 500), ("G", "SpaceGrotesk-700.woff2", 700),
             ("A", "ArchivoBlack.woff2", 400)]
    out = []
    for fam, f, w in faces:
        src = _data("assets/fonts/" + f)
        if src:
            fmt = "woff2" if f.endswith("woff2") else "truetype"
            out.append(f"@font-face{{font-family:{fam};src:url({src}) format('{fmt}');font-weight:{w};font-display:block}}")
    return "\n".join(out)


TOPICS = [  # first match wins: words in the headline → the site's 3D icon
    (("ETF", "صندوق", "بلک‌راک", "بلک راک", "نهاد", "بانک", "وال‌استریت", "خزانه"), "etf_institutional"),
    (("قانون", "مقررات", "SEC", "دادگاه", "رگولاتور", "کنگره", "مالیات", "ممنوع", "شکایت"), "regulation"),
    (("هک", "سرقت", "امنیت", "کلاهبرداری", "حمله", "نفوذ", "اسکم"), "security"),
    (("نهنگ", "آنچین", "کیف‌پول", "کیف پول", "آدرس", "استخراج", "ماینر", "هش‌ریت", "شبکه"), "onchain"),
    (("تحلیل", "نمودار", "مقاومت", "حمایت", "روند", "الگو", "تکنیکال"), "technical"),
    (("سیگنال", "هدف قیمتی", "ورود", "اهرم", "لیکوئید"), "signal"),
    (("آموزش", "چیست", "راهنما", "چطور"), "education"),
    (("جامعه", "کاربران", "میم", "توییت", "ایلان"), "community"),
]
COINWORDS = [("بیت‌کوین", "BTC"), ("بیت کوین", "BTC"), ("BTC", "BTC"), ("اتریوم", "ETH"), ("ETH", "ETH"),
             ("سولانا", "SOL"), ("ریپل", "XRP"), ("XRP", "XRP"), ("بایننس", "BNB"), ("BNB", "BNB"), ("دوج", "DOGE"),
             ("کاردانو", "ADA"), ("تتر", "USDT"), ("استیبل", "USDT"), ("ترون", "TRX"), ("لایت‌کوین", "LTC"),
             ("چین‌لینک", "LINK"), ("آوالانچ", "AVAX"), ("پولکادات", "DOT"), ("طلا", "GOLD"), ("سویی", "SUI")]
COINFA = {"BTC": "بیت‌کوین", "ETH": "اتریوم", "SOL": "سولانا", "XRP": "ریپل", "BNB": "بی‌ان‌بی"}


def topic_icon(c):
    text = " ".join([c.get("title") or "", c.get("quick") or ""])
    for words, name in TOPICS:
        if any(w in text for w in words):
            return "assets/ic3d/" + name + ".png"
    return "assets/ic3d/news.png"


def topic_coin(c):
    text = " ".join([c.get("title") or "", c.get("quick") or ""] + list(c.get("card") or []))
    for w, sym in COINWORDS:
        if w in text:
            return sym
    return "BTC"


def _price(p):
    if p >= 1000:
        return f"{p:,.0f}"
    if p >= 1:
        return f"{p:,.2f}"
    return f"{p:.4f}"


def _row(mk, sym):
    rows = mk.get("rows") or []
    return next((r for r in rows if (r.get("sym") or r.get("coin")) == sym), rows[0] if rows else None)


def _spark(series, w, h, pad=8):
    """SVG path data for a close-price series: (line, area, last_x, last_y)"""
    closes = [float(s[3]) for s in series or [] if s and s[3]]
    if len(closes) < 3:
        return None
    lo, hi = min(closes), max(closes)
    span = (hi - lo) or 1
    pts = [(pad + i * (w - 2 * pad) / (len(closes) - 1), pad + (1 - (v - lo) / span) * (h - 2 * pad)) for i, v in enumerate(closes)]
    # a soft curve: Catmull-Rom turned into cubic Béziers
    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(len(pts) - 1):
        p0, p1, p2 = pts[i - 1] if i else pts[i], pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    area = d + f" L{pts[-1][0]:.1f},{h} L{pts[0][0]:.1f},{h} Z"
    return d, area, pts[-1][0], pts[-1][1], lo, hi


def _chg(ch):
    up = ch >= 0
    return ("up" if up else "down"), ("▲" if up else "▼") + f" {abs(ch):.2f}%"


def _figs(c, n=3):
    return [(num, cap) for num, cap in CS._figures(c, n)]


def _num_split(num):
    """'۲٫۴ میلیارد دلار' → ('۲٫۴', 'میلیارد دلار') so the digits can be drawn big and the unit small"""
    m = re.match(r"^\s*([0-9۰-۹٬,٫.+\-%٪]+)\s*(.*)$", num or "")
    return (m.group(1), m.group(2)) if m else (num, "")


def _date(mk):
    return IC.jalali(mk.get("at") or datetime.now(timezone.utc))


def _sides(c):
    t = c.get("term") or []
    return (t[0], t[1]) if len(t) >= 2 else None


# ── shared CSS ─────────────────────────────────────────────────────────────────────────────────────────────────────

BASE = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:V,sans-serif;direction:rtl;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;position:relative}
.lat{font-family:G,sans-serif;direction:ltr;unicode-bidi:isolate;letter-spacing:-.01em}
.abs{position:absolute}
.row{display:flex;align-items:center}
.grain{position:absolute;inset:0;pointer-events:none;opacity:.08;mix-blend-mode:overlay;
 background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
.brand{gap:18px}
.brand img{width:62px;height:62px;object-fit:contain;filter:drop-shadow(0 6px 14px rgba(0,0,0,.35))}
.brand b{display:block;font-weight:900;font-size:29px;line-height:1.1}
.brand i{display:block;font-style:normal;font-weight:500;font-size:21px;opacity:.62;margin-top:3px}
.pill{display:inline-flex;align-items:center;gap:12px;height:52px;padding:0 24px;border-radius:999px;font-weight:700;font-size:23px;white-space:nowrap}
.dot{width:12px;height:12px;border-radius:50%}
.up{color:#22e08f}.down{color:#ff5470}
.ic3{-webkit-mask-image:radial-gradient(circle at 50% 46%,#000 52%,transparent 71%)}
"""

FIT_JS = """
() => {
  const bad = [];
  document.querySelectorAll('[data-fit]').forEach(el => {
    const max = +el.dataset.fit, min = +(el.dataset.min || 22);
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollHeight > max + 1 && fs > min) { fs -= 1; el.style.fontSize = fs + 'px'; }
    if (el.scrollHeight > max + 1) bad.push((el.className || el.tagName) + ':' + el.scrollHeight + '>' + max);
  });
  document.querySelectorAll('[data-one]').forEach(el => {       // a single line that must not wrap or spill
    const min = +(el.dataset.min || 20);
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && fs > min) { fs -= 1; el.style.fontSize = fs + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) bad.push('one:' + el.className);
  });
  document.querySelectorAll('.t,.n,.chip,.panel>div,.s,.glass,.hero').forEach(el => {   // no box may hide its own text
    if (el.scrollHeight > el.clientHeight + 2) bad.push('box:' + el.className + ':' + el.scrollHeight + '>' + el.clientHeight);
  });
  const out = [];                                               // anything drawn outside the card is a fault
  document.querySelectorAll('.card *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width && (r.right > 1081 || r.left < -1 || r.bottom > 1351) && !el.classList.contains('bleed') && !el.closest('.ghost')) out.push(el.className || el.tagName);
  });
  return {bad, out: out.slice(0, 5)};
}
"""


def _brand(light=False, sub=None):
    logo = _data("assets/brand/coinkurd-logo.png")
    return (f'<div class="brand row"><img src="{logo}"><div><b>Coin_Kurd</b><i>{e(sub or IC.SLOGAN)}</i></div></div>')


def _page(css, body):
    return (f"<!doctype html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><style>{_fonts()}{BASE}{css}</style>"
            f"</head><body><div class='card'>{body}</div></body></html>")


# ── 1. bento: a dark dashboard of glass tiles ──────────────────────────────────────────────────────────────────────

BENTO_PAL = [("#7c5cff", "#22d3ee", "#b8a8ff"), ("#ff7a45", "#ffcc33", "#ffc29e"), ("#10d9a0", "#3b82f6", "#9ff5dc")]


def t_bento(c, mk, rnd):
    a1, a2, soft = rnd.choice(BENTO_PAL)
    coin = topic_coin(c)
    row = _row(mk, coin) or _row(mk, "BTC")
    figs = _figs(c, 3)
    hero = figs[0] if figs else None
    rest = figs[1:3]
    sp = _spark(mk.get("series"), 470, 130, pad=12) if row and (row.get("sym") or row.get("coin")) == "BTC" else None
    if row and not sp:
        row = _row(mk, "BTC")
        sp = _spark(mk.get("series"), 470, 130, pad=12)
    sides = _sides(c)
    css = f"""
body{{background:#06070b;color:#fff}}
.bg{{position:absolute;inset:0;background:
 radial-gradient(700px 520px at 92% 2%,{a1}55,transparent 70%),
 radial-gradient(640px 560px at 0% 88%,{a2}40,transparent 70%),
 radial-gradient(900px 700px at 50% 50%,#11131c,#06070b)}}
.mesh{{position:absolute;inset:0;opacity:.35;background-image:radial-gradient(rgba(255,255,255,.16) 1.2px,transparent 1.4px);background-size:36px 36px;
 -webkit-mask-image:radial-gradient(800px 600px at 80% 10%,#000,transparent 75%)}}
.wrap{{position:absolute;inset:56px 56px 48px;display:flex;flex-direction:column}}
.top{{justify-content:space-between}}
.badge{{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:#fff}}
.badge .dot{{background:{a2};box-shadow:0 0 0 6px {a2}33,0 0 18px {a2}}}
h1{{margin-top:46px;font-weight:900;font-size:66px;line-height:1.28;letter-spacing:-.3px;max-height:255px}}
.q{{margin-top:20px;font-weight:500;font-size:30px;line-height:1.6;color:rgba(255,255,255,.7);max-height:100px}}
.grid{{flex:1;margin:48px 0 34px;min-height:560px;display:grid;grid-template-columns:1.08fr 1fr;grid-template-rows:1fr 1fr;gap:22px}}
.t{{position:relative;border-radius:34px;padding:30px 32px;overflow:hidden;
 background:linear-gradient(160deg,rgba(255,255,255,.085),rgba(255,255,255,.02));
 box-shadow:inset 0 0 0 1px rgba(255,255,255,.09),inset 0 1px 0 rgba(255,255,255,.14),0 40px 80px -30px rgba(0,0,0,.8)}}
.hero{{grid-row:1/3;display:flex;flex-direction:column;justify-content:space-between;
 background:linear-gradient(165deg,{a1}38,rgba(255,255,255,.03) 60%)}}
.lab{{font-weight:700;font-size:22px;color:{soft};letter-spacing:.2px}}
.big{{font-weight:900;font-size:150px;line-height:1;background:linear-gradient(120deg,#fff 10%,{soft} 55%,{a2});-webkit-background-clip:text;color:transparent;
 filter:drop-shadow(0 10px 30px {a1}66);white-space:nowrap}}
.unit{{font-weight:800;font-size:40px;margin-top:8px;color:#fff}}
.cap{{font-weight:500;font-size:27px;line-height:1.55;color:rgba(255,255,255,.72);margin-top:16px;max-height:130px}}
.ic{{position:absolute;left:26px;top:26px;width:200px;height:200px;filter:drop-shadow(0 24px 34px rgba(0,0,0,.55))}}
.glow{{position:absolute;left:-60px;top:-60px;width:380px;height:380px;border-radius:50%;background:radial-gradient({a2}55,transparent 65%)}}
.mkt .hd{{justify-content:space-between}}
.mkt img{{width:58px;height:58px}}
.mkt .nm{{font-weight:800;font-size:26px}}
.mkt .px{{font-size:44px;font-weight:700;margin-top:10px;text-align:left}}
.mkt .ch{{font-size:22px;font-weight:700;padding:6px 14px;border-radius:12px;background:rgba(255,255,255,.06)}}
.stats{{display:flex;flex-direction:column;justify-content:center;gap:16px}}
.st b{{display:block;font-weight:900;font-size:42px;line-height:1.15;color:#fff}}
.st b small{{font-size:24px;font-weight:700;color:{soft};margin-right:8px}}
.st span{{display:block;font-weight:500;font-size:23px;color:rgba(255,255,255,.62);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.foot{{justify-content:space-between;font-size:22px;color:rgba(255,255,255,.55);font-weight:500}}
.mkt{{display:flex;flex-direction:column}}
.mkt svg{{position:static;margin:auto -32px -30px;width:calc(100% + 64px)}}
"""
    hero_html = ""
    if hero:
        n, u = _num_split(hero[0])
        hero_html = (f'<div class="t hero"><div class="glow"></div><img class="ic ic3" src="{_data(topic_icon(c))}"><div class="lab">عدد کلیدی</div>'
                     f'<div><div class="big" data-one="1" data-min="80">{e(n)}</div><div class="unit">{e(u)}</div>'
                     f'<div class="cap" data-fit="130" data-min="20">{e(hero[1])}</div></div></div>')
    else:
        hero_html = (f'<div class="t hero"><div class="glow"></div><img class="ic ic3" src="{_data(topic_icon(c))}"><div class="lab">در یک نگاه</div>'
                     f'<div class="cap" style="font-size:34px;max-height:none;color:#fff" data-fit="420">{e(c.get("quick"))}</div></div>')
    mkt = ""
    if row and sp:
        d, area, lx, ly, lo, hi = sp
        cls, txt = _chg(row.get("chg") or 0)
        sym = row.get("sym") or row.get("coin")
        lc = "#22e08f" if cls == "up" else "#ff5470"
        mkt = (f'<div class="t mkt"><div class="hd row"><div class="row" style="gap:14px"><img src="{_data("assets/coin3d/" + sym + ".png")}">'
               f'<div><div class="nm">{e(row.get("fa") or COINFA.get(sym, sym))}</div><div class="lat" style="font-size:19px;opacity:.55">{sym}/USDT · 48h</div></div></div>'
               f'<span class="ch lat {cls}">{txt}</span></div><div class="px lat">${_price(row["price"])}</div>'
               f'<svg height="130" viewBox="0 0 470 130" preserveAspectRatio="none"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">'
               f'<stop offset="0" stop-color="{lc}" stop-opacity=".45"/><stop offset="1" stop-color="{lc}" stop-opacity="0"/></linearGradient>'
               f'<filter id="gl"><feGaussianBlur stdDeviation="4"/></filter></defs>'
               f'<path d="{area}" fill="url(#ga)"/><path d="{d}" fill="none" stroke="{lc}" stroke-width="7" opacity=".35" filter="url(#gl)"/>'
               f'<path d="{d}" fill="none" stroke="{lc}" stroke-width="3.5" stroke-linecap="round"/>'
               f'<circle cx="{lx}" cy="{ly}" r="14" fill="{lc}" opacity=".25"/><circle cx="{lx}" cy="{ly}" r="7" fill="#fff"/></svg></div>')
    sts = ""
    for n, cap in (rest or []):
        a, u = _num_split(n)
        sts += f'<div class="st"><b>{e(a)}<small>{e(u)}</small></b><span>{e(cap)}</span></div>'
    if len(rest) < 2 and sides:
        sts += (f'<div class="st"><b class="up" style="font-size:26px">▲ روی روشن</b><span style="white-space:normal;max-height:70px">{e(sides[0])}</span></div>'
                f'<div class="st"><b class="down" style="font-size:26px">▼ روی تاریک</b><span style="white-space:normal;max-height:70px">{e(sides[1])}</span></div>')
    stats = f'<div class="t stats">{sts}</div>' if sts else ""
    if not mkt:
        mkt = stats
        stats = ""
    body = f"""<div class="bg"></div><div class="mesh"></div><div class="grain"></div>
<div class="wrap">
 <div class="top row">{_brand()}<span class="pill badge"><span class="dot"></span>{e(c.get('badge'))}</span></div>
 <h1 data-fit="255" data-min="44">{e(c.get('title'))}</h1>
 <div class="q" data-fit="100" data-min="22">{e(c.get('quick'))}</div>
 <div class="grid">{hero_html}{mkt}{stats}</div>
 <div class="foot row"><span>{e(_date(mk))}</span><span class="lat">@Coin_Kurd</span></div>
</div>"""
    return _page(css, body)


# ── 2. cover: an editorial magazine cover on warm paper ────────────────────────────────────────────────────────────

COVER_PAL = [("#f2ede3", "#111014", "#ff4d2e"), ("#eef1f6", "#0d1220", "#2b59ff"), ("#f4efe2", "#14110c", "#0f9d74")]


def t_cover(c, mk, rnd):
    paper, ink, acc = rnd.choice(COVER_PAL)
    figs = _figs(c, 3)
    css = f"""
body{{background:{paper};color:{ink}}}
.wrap{{position:absolute;inset:54px 60px 50px}}
.mast{{direction:ltr;justify-content:space-between;align-items:flex-end}}
.mast .mt{{font-family:A;font-size:128px;line-height:.82;letter-spacing:-4px;color:{ink}}}
.mast .mt em{{font-style:normal;color:{acc}}}
.mast .m{{direction:rtl;text-align:left;font-weight:700;font-size:22px;line-height:1.5;color:{ink}b3}}
.blob{{position:absolute;left:-190px;top:260px;width:600px;height:600px;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,{acc}ee,{acc} 55%,{acc}cc);box-shadow:0 60px 120px -40px {acc}aa}}
.ring{{position:absolute;left:-100px;top:350px;width:420px;height:420px;border-radius:50%;border:2px solid {paper}66}}
.icon{{position:absolute;left:0;top:430px;width:240px;height:240px;filter:drop-shadow(0 40px 50px rgba(0,0,0,.35))}}
.kick{{position:absolute;right:0;top:250px;width:530px}}
.kick .k{{display:inline-flex;align-items:center;gap:10px;font-weight:900;font-size:24px;color:{acc};letter-spacing:.3px}}
.kick .k:before{{content:'';width:14px;height:14px;border-radius:4px;background:{acc};display:inline-block}}
h1{{margin-top:18px;font-weight:900;font-size:76px;line-height:1.22;letter-spacing:-.6px;max-height:470px}}
.q{{margin-top:24px;font-weight:500;font-size:31px;line-height:1.65;color:{ink}cc;max-height:160px}}
.nums{{position:absolute;left:0;right:0;bottom:120px;display:grid;grid-template-columns:repeat({max(1, len(figs))},1fr);gap:20px}}
.n{{background:#fff;border-radius:28px;padding:26px 28px 24px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 24px 50px -28px rgba(0,0,0,.35)}}
.n b{{display:block;font-weight:900;font-size:58px;line-height:1.05;color:{ink};white-space:nowrap}}
.n b small{{font-size:24px;color:{acc};font-weight:800;margin-right:8px}}
.n span{{display:block;margin-top:10px;font-weight:500;font-size:22px;line-height:1.5;color:{ink}99;max-height:66px;overflow:hidden}}
.foot{{position:absolute;left:0;right:0;bottom:0;justify-content:space-between}}
.foot .brand b{{color:{ink}}}
.foot .h{{font-family:G;font-weight:700;font-size:24px;direction:ltr;color:{ink}}}
"""
    nums = ""
    for n, cap in figs:
        a, u = _num_split(n)
        nums += f'<div class="n"><b data-one="1" data-min="34">{e(a)}<small>{e(u)}</small></b><span>{e(cap)}</span></div>'
    body = f"""<div class="grain" style="opacity:.18;mix-blend-mode:multiply"></div>
<div class="blob bleed"></div><div class="ring bleed"></div><img class="icon ic3" src="{_data(topic_icon(c))}">
<div class="wrap">
 <div class="mast row"><div class="mt">COIN<em>_</em>KURD</div><div class="m">{e(c.get('badge'))}<br>{e(_date(mk))}</div></div>
 <div class="kick"><span class="k">{e(c.get('card_head') if not figs else 'گزارش ویژه')}</span>
  <h1 data-fit="470" data-min="46">{e(c.get('title'))}</h1>
  <div class="q" data-fit="160" data-min="22">{e(c.get('quick'))}</div></div>
 <div class="nums">{nums}</div>
 <div class="foot row">{_brand()}<span class="h">t.me/Coin_Kurd</span></div>
</div>"""
    return _page(css, body)


# ── 3. alert: breaking news with a live price tape ─────────────────────────────────────────────────────────────────

def t_alert(c, mk, rnd):
    figs = _figs(c, 3)
    hero = figs[0] if figs else None
    rows = (mk.get("rows") or [])[:4]
    tape = ""
    for r in rows:
        sym = r.get("sym") or r.get("coin")
        cls, txt = _chg(r.get("chg") or 0)
        tape += (f'<div class="tk row"><img src="{_data("assets/coin3d/" + sym + ".png")}"><span class="lat s">{sym}</span>'
                 f'<span class="lat p">${_price(r["price"])}</span><span class="lat {cls} c">{txt}</span></div>')
    css = """
body{background:#0a0507;color:#fff}
.bg{position:absolute;inset:0;background:
 radial-gradient(900px 620px at 85% -5%,#ff2d4bcc,transparent 65%),
 radial-gradient(700px 600px at -10% 105%,#ff6a2a66,transparent 70%),
 linear-gradient(180deg,#1a070b,#0a0507 60%)}
.stripes{position:absolute;inset:0;opacity:.06;background:repeating-linear-gradient(-45deg,#fff 0 2px,transparent 2px 22px)}
.wrap{position:absolute;inset:56px 56px 48px}
.top{justify-content:space-between}
.live{background:#ff2d4b;color:#fff;box-shadow:0 14px 40px -8px #ff2d4b}
.live .dot{background:#fff;box-shadow:0 0 0 6px rgba(255,255,255,.28)}
.hbox{position:absolute;left:0;right:0;top:150px;height:520px;display:flex;align-items:center;justify-content:center}
.ghost{position:absolute;left:-30px;right:-30px;top:50%;transform:translateY(-50%);text-align:center;font-weight:900;font-size:300px;line-height:1;white-space:nowrap;
 color:transparent;-webkit-text-stroke:2px rgba(255,255,255,.09);direction:rtl}
h1{position:relative;width:100%;font-weight:900;font-size:84px;line-height:1.2;letter-spacing:-.6px;max-height:420px;
 text-shadow:0 20px 60px rgba(0,0,0,.5)}
.panel{position:absolute;left:0;right:0;top:700px;height:330px;display:flex;gap:22px}
.hero{flex:0 0 400px;border-radius:32px;padding:30px;background:linear-gradient(160deg,#ff2d4b,#c2122f);box-shadow:0 40px 80px -30px #ff2d4b}
.hero b{display:block;font-weight:900;font-size:96px;line-height:1;white-space:nowrap}
.hero small{display:block;font-weight:800;font-size:30px;margin-top:10px}
.hero span{display:block;font-weight:500;font-size:23px;line-height:1.5;margin-top:14px;color:rgba(255,255,255,.85);max-height:70px;overflow:hidden}
.q{flex:1;border-radius:32px;padding:32px 34px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);
 font-weight:500;font-size:31px;line-height:1.6;color:rgba(255,255,255,.88)}
.q .k{display:block;font-weight:900;font-size:22px;color:#ff8a9b;margin-bottom:10px}
.tape{position:absolute;left:-56px;right:-56px;bottom:84px;height:96px;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:space-evenly;
 direction:ltr;padding:0 16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.tk{gap:8px;white-space:nowrap}.tk img{width:36px;height:36px}.tk .s{font-weight:700;font-size:19px;opacity:.65}.tk .p{font-weight:700;font-size:23px}.tk .c{font-weight:700;font-size:18px}
.foot{position:absolute;left:0;right:0;bottom:0;justify-content:space-between;font-size:22px;color:rgba(255,255,255,.55);font-weight:500}
"""
    hero_html = ""
    if hero:
        n, u = _num_split(hero[0])
        hero_html = f'<div class="hero"><b data-one="1" data-min="54">{e(n)}</b><small>{e(u)}</small><span>{e(hero[1])}</span></div>'
    body = f"""<div class="bg"></div><div class="stripes"></div><div class="grain"></div>
<div class="wrap">
 <div class="top row">{_brand()}<span class="pill live"><span class="dot"></span>{e(c.get('badge'))}</span></div>
 <div class="hbox"><div class="ghost bleed">{e(_num_split(hero[0])[0] if hero else '!')}</div>
 <h1 data-fit="440" data-min="50">{e(c.get('title'))}</h1></div>
 <div class="panel">{hero_html}<div class="q" data-fit="330" data-min="22"><span class="k">در ۳ ثانیه</span>{e(c.get('quick'))}</div></div>
 <div class="tape bleed">{tape}</div>
 <div class="foot row"><span>{e(_date(mk))}</span><span class="lat">@Coin_Kurd</span></div>
</div>"""
    return _page(css, body)


# ── 4. story: the market chart is the picture ──────────────────────────────────────────────────────────────────────

def t_story(c, mk, rnd):
    if topic_coin(c) != "BTC":                 # the only 48h series we hold is Bitcoin's: no wrong chart under another coin
        return None
    row = _row(mk, "BTC")
    sp = _spark(mk.get("series"), 1080, 470, pad=70)
    if not (row and sp):
        return None
    d, area, lx, ly, lo, hi = sp
    cls, txt = _chg(row.get("chg") or 0)
    lc, lc2 = ("#2ef2a6", "#13b5ff") if cls == "up" else ("#ff5470", "#ff9a3d")
    figs = _figs(c, 3)
    css = f"""
body{{background:#040814;color:#fff}}
.bg{{position:absolute;inset:0;background:radial-gradient(1000px 700px at 50% 60%,#0d1b3d,#040814 70%)}}
.wrap{{position:absolute;inset:56px 56px 48px}}
.top{{justify-content:space-between}}
.badge{{background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}}
.badge .dot{{background:{lc}}}
h1{{margin-top:44px;font-weight:900;font-size:64px;line-height:1.28;max-height:250px}}
.q{{margin-top:16px;font-weight:500;font-size:29px;line-height:1.6;color:rgba(255,255,255,.68);max-height:96px}}
.chart{{position:absolute;left:0;top:540px;width:1080px;height:470px}}
.gridl{{position:absolute;left:0;top:520px;width:1080px;height:470px;background-image:radial-gradient(rgba(255,255,255,.12) 1.3px,transparent 1.5px);background-size:40px 40px;
 -webkit-mask-image:linear-gradient(180deg,transparent,#000 30%,#000 70%,transparent)}}
.call{{position:absolute;direction:ltr;width:300px;text-align:right;padding:16px 24px;border-radius:22px;background:rgba(8,14,30,.85);box-shadow:inset 0 0 0 1px {lc}66,0 20px 50px -10px {lc}55;
 backdrop-filter:blur(8px)}}
.call .p{{font-weight:700;font-size:40px}}
.call .s{{font-weight:700;font-size:20px;opacity:.6}}
.coin{{position:absolute;left:56px;top:452px;gap:14px;direction:ltr}}
.coin img{{width:60px;height:60px}}
.coin b{{font-family:G;font-size:26px}}
.nums{{position:absolute;left:0;right:0;bottom:84px;display:grid;grid-template-columns:repeat({max(1, len(figs))},1fr);gap:18px}}
.n{{border-radius:26px;padding:22px 24px;background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.02));box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}}
.n b{{display:block;font-weight:900;font-size:46px;line-height:1.1;white-space:nowrap;background:linear-gradient(90deg,{lc},{lc2});-webkit-background-clip:text;color:transparent}}
.n small{{font-weight:800;font-size:22px;color:#fff;margin-right:6px}}
.n span{{display:block;font-weight:500;font-size:21px;line-height:1.45;color:rgba(255,255,255,.65);margin-top:8px;max-height:62px;overflow:hidden}}
.foot{{position:absolute;left:0;right:0;bottom:0;justify-content:space-between;font-size:22px;color:rgba(255,255,255,.55);font-weight:500}}
"""
    cx = 1080 - 56 - 300                        # the callout sits in the empty corner, a dashed leader goes to the dot
    low = ly > 235
    cy = 540 + 20 if low else 540 + 470 - 140
    lead_y1, lead_y2 = (cy + 118 - 540, ly - 30) if low else (ly + 30, cy - 540)
    nums = ""
    for n, cap in figs:
        a, u = _num_split(n)
        nums += f'<div class="n"><b data-one="1" data-min="30">{e(a)}<small>{e(u)}</small></b><span>{e(cap)}</span></div>'
    sym = row.get("sym") or row.get("coin")
    body = f"""<div class="bg"></div><div class="gridl bleed"></div>
<svg class="chart bleed" viewBox="0 0 1080 470"><defs>
 <linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{lc}" stop-opacity=".42"/><stop offset=".7" stop-color="{lc2}" stop-opacity=".06"/><stop offset="1" stop-color="{lc2}" stop-opacity="0"/></linearGradient>
 <linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="{lc2}"/><stop offset="1" stop-color="{lc}"/></linearGradient>
 <filter id="g"><feGaussianBlur stdDeviation="8"/></filter></defs>
 <path d="{area}" fill="url(#a)"/><path d="{d}" fill="none" stroke="url(#l)" stroke-width="12" opacity=".45" filter="url(#g)"/>
 <path d="{d}" fill="none" stroke="url(#l)" stroke-width="5" stroke-linecap="round"/>
 <line x1="{lx}" x2="{lx}" y1="{lead_y1}" y2="{lead_y2}" stroke="{lc}" stroke-width="2" stroke-dasharray="4 7" opacity=".8"/>
 <circle cx="{lx}" cy="{ly}" r="26" fill="{lc}" opacity=".18"/><circle cx="{lx}" cy="{ly}" r="12" fill="#fff"/></svg>
<div class="grain"></div>
<div class="wrap">
 <div class="top row">{_brand()}<span class="pill badge"><span class="dot"></span>{e(c.get('badge'))}</span></div>
 <h1 data-fit="250" data-min="42">{e(c.get('title'))}</h1>
 <div class="q" data-fit="96" data-min="22">{e(c.get('quick'))}</div>
 <div class="nums">{nums}</div>
 <div class="foot row"><span>{e(_date(mk))} · قیمت ۴۸ ساعت گذشته</span><span class="lat">@Coin_Kurd</span></div>
</div>
<div class="coin row"><img src="{_data('assets/coin3d/' + sym + '.png')}"><b>{sym}/USDT</b></div>
<div class="call" style="left:{cx}px;top:{cy}px"><div class="p lat">${_price(row['price'])}</div><div class="s lat {cls}">{txt} · 24h</div></div>"""
    return _page(css, body)


# ── 5. sides: the two sides of the coin, face to face ──────────────────────────────────────────────────────────────

def t_sides(c, mk, rnd):
    sides = _sides(c)
    if not sides:
        return None
    coin = topic_coin(c)
    figs = _figs(c, 1)
    css = """
body{background:#07080d;color:#fff}
.wrap{position:absolute;inset:56px 56px 48px}
.top{justify-content:space-between}
.badge{background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
h1{margin-top:44px;font-weight:900;font-size:66px;line-height:1.26;text-align:center;max-height:250px}
.k{margin-top:18px;text-align:center;font-weight:700;font-size:24px;color:rgba(255,255,255,.55)}
.duel{position:absolute;left:0;right:0;top:500px;height:500px;display:grid;grid-template-columns:1fr 1fr;gap:26px}
.s{position:relative;border-radius:40px;padding:70px 40px 44px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center}
.bull{background:linear-gradient(165deg,#0f5c43,#062a21 70%);box-shadow:inset 0 0 0 1px #2ef2a655,0 40px 90px -40px #2ef2a6}
.bear{background:linear-gradient(195deg,#6b1426,#2a0710 70%);box-shadow:inset 0 0 0 1px #ff547055,0 40px 90px -40px #ff5470}
.s:after{content:'';position:absolute;width:420px;height:420px;border-radius:50%;top:-200px;filter:blur(20px);opacity:.5}
.bull:after{right:-160px;background:radial-gradient(#2ef2a6,transparent 65%)}
.bear:after{left:-160px;background:radial-gradient(#ff5470,transparent 65%)}
.ico{width:92px;height:92px;border-radius:28px;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:900;position:relative;z-index:1}
.bull .ico{background:#2ef2a6;color:#043322;box-shadow:0 18px 40px -10px #2ef2a6}
.bear .ico{background:#ff5470;color:#3a0611;box-shadow:0 18px 40px -10px #ff5470}
.s h3{margin-top:28px;font-weight:900;font-size:40px;position:relative;z-index:1}
.bull h3{color:#7dffcb}.bear h3{color:#ff9fb0}
.s p{margin-top:18px;font-weight:600;font-size:36px;line-height:1.55;position:relative;z-index:1}
.vs{position:absolute;left:50%;top:556px;transform:translate(-50%,-50%);width:170px;height:170px;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,#2a2d3a,#0b0c12);box-shadow:0 0 0 12px #07080d,0 30px 70px rgba(0,0,0,.8),inset 0 0 0 1px rgba(255,255,255,.12);
 display:flex;align-items:center;justify-content:center}
.vs img{width:104px;height:104px;filter:drop-shadow(0 10px 20px rgba(0,0,0,.6))}
.hero{position:absolute;left:0;right:0;bottom:84px;height:132px;border-radius:30px;padding:0 36px;justify-content:space-between;
 background:linear-gradient(90deg,rgba(255,255,255,.08),rgba(255,255,255,.03));box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.hero b{font-weight:900;font-size:62px;white-space:nowrap;background:linear-gradient(90deg,#7dffcb,#fff,#ff9fb0);-webkit-background-clip:text;color:transparent}
.hero span{font-weight:500;font-size:26px;color:rgba(255,255,255,.72);max-width:560px;line-height:1.5}
.foot{position:absolute;left:0;right:0;bottom:0;justify-content:space-between;font-size:22px;color:rgba(255,255,255,.55);font-weight:500}
"""
    hero = ""
    if figs:
        hero = f'<div class="hero row"><span data-fit="80" data-min="18">{e(figs[0][1])}</span><b data-one="1" data-min="34">{e(figs[0][0])}</b></div>'
    body = f"""<div class="grain"></div>
<div class="wrap">
 <div class="top row">{_brand()}<span class="pill badge">دو روی سکه</span></div>
 <h1 data-fit="250" data-min="42">{e(c.get('title'))}</h1>
 <div class="k">کدام روی سکه برنده می‌شود؟</div>
 <div class="duel"><div class="s bull"><div class="ico">▲</div><h3>روی روشن</h3><p data-fit="300" data-min="24">{e(sides[0])}</p></div>
  <div class="s bear"><div class="ico">▼</div><h3>روی تاریک</h3><p data-fit="300" data-min="24">{e(sides[1])}</p></div></div>
 {hero}
 <div class="foot row"><span>{e(_date(mk))}</span><span class="lat">@Coin_Kurd</span></div>
</div>
<div class="vs"><img src="{_data('assets/coin3d/' + coin + '.png')}"></div>"""
    return _page(css, body)


# ── 6. insight: one sentence, set like a poster on an aurora ──────────────────────────────────────────────────────

INS_PAL = [("#ff5fa2", "#7c5cff", "#ffb347"), ("#22d3ee", "#6366f1", "#a3e635"), ("#f97316", "#ec4899", "#facc15")]


def t_insight(c, mk, rnd):
    p1, p2, p3 = rnd.choice(INS_PAL)
    figs = _figs(c, 2)
    css = f"""
body{{background:#120a22;color:#fff}}
.au{{position:absolute;inset:-160px;filter:blur(70px);background:
 radial-gradient(620px 520px at 22% 28%,{p1},transparent 68%),
 radial-gradient(640px 560px at 84% 42%,{p2},transparent 68%),
 radial-gradient(620px 500px at 46% 88%,{p3},transparent 70%),
 radial-gradient(500px 400px at 70% 8%,{p2}aa,transparent 70%)}}
.wrap{{position:absolute;inset:56px 56px 48px}}
.top{{justify-content:space-between}}
.badge{{background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);backdrop-filter:blur(10px)}}
.glass{{position:absolute;left:0;right:0;top:170px;bottom:96px;border-radius:48px;padding:64px 60px 52px;
 background:linear-gradient(160deg,rgba(255,255,255,.26),rgba(255,255,255,.08));backdrop-filter:blur(40px) saturate(160%);
 box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28),inset 0 2px 0 rgba(255,255,255,.4),0 50px 100px -40px rgba(0,0,0,.6);display:flex;flex-direction:column}}
.mark{{width:110px;height:84px}}
.lab{{font-weight:800;font-size:25px;color:rgba(255,255,255,.8);margin-top:10px}}
blockquote{{flex:1;display:flex;align-items:center;margin-top:10px;font-weight:900;font-size:70px;line-height:1.42;letter-spacing:-.3px;max-height:470px;text-shadow:0 10px 40px rgba(0,0,0,.25)}}
.title{{margin-top:10px;font-weight:600;font-size:28px;line-height:1.55;color:rgba(255,255,255,.85);max-height:90px}}
.chips{{margin-top:28px;display:flex;gap:16px}}
.chip{{flex:1;border-radius:24px;padding:18px 22px;background:rgba(10,6,20,.35);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}}
.chip b{{display:block;font-weight:900;font-size:40px;white-space:nowrap}}
.chip span{{display:block;font-weight:500;font-size:20px;color:rgba(255,255,255,.75);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}}
.foot{{position:absolute;left:0;right:0;bottom:0;justify-content:space-between;font-size:22px;color:rgba(255,255,255,.8);font-weight:500}}
"""
    chips = "".join(f'<div class="chip"><b data-one="1" data-min="26">{e(n)}</b><span>{e(cap)}</span></div>' for n, cap in figs)
    quote = c.get("quick") or (c.get("term") or [""])[0]
    body = f"""<div class="au bleed"></div><div class="grain"></div>
<div class="wrap">
 <div class="top row">{_brand()}<span class="pill badge">{e(c.get('badge'))}</span></div>
 <div class="glass"><svg class="mark" viewBox="0 0 110 84"><defs><linearGradient id="q" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient></defs><path fill="url(#q)" d="M0 84V50C0 22 14 6 42 0l6 12C33 17 26 27 25 40h22v44zm62 0V50c0-28 14-44 42-50l6 12c-15 5-22 15-23 28h22v44z"/></svg><div class="lab">چیزی که باید بدانی</div>
  <blockquote data-fit="470" data-min="36">{e(quote)}</blockquote>
  <div class="title" data-fit="90" data-min="20">{e(c.get('title'))}</div>
  <div class="chips">{chips}</div></div>
 <div class="foot row"><span>{e(_date(mk))}</span><span class="lat">@Coin_Kurd</span></div>
</div>"""
    return _page(css, body)


TEMPLATES = {"bento": t_bento, "cover": t_cover, "alert": t_alert, "story": t_story, "sides": t_sides, "insight": t_insight}


# ── the camera ─────────────────────────────────────────────────────────────────────────────────────────────────────

def available():
    chrome = os.environ.get("CHROME", "/usr/bin/google-chrome")
    if not os.path.exists(chrome):
        return False
    try:
        import playwright.sync_api  # noqa: F401
        return True
    except Exception:
        return False


def shoot(pages):
    """[(name, html)] → {name: (png bytes, report)} in one Chrome session"""
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                args=["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"])
        try:
            pg = br.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
            for name, doc in pages:
                pg.set_content(doc, wait_until="load")
                pg.evaluate("document.fonts.ready.then(() => true)")
                rep = pg.evaluate(FIT_JS)
                out[name] = (pg.screenshot(type="png", clip={"x": 0, "y": 0, "width": W, "height": H}), rep)
        finally:
            br.close()
    return out


def pick(hist, c, mk, seed=None):
    rnd = random.Random(seed)
    recent = (hist or {}).get("fams", [])[-3:]
    order = [f for f in FAMILIES if f not in recent] + [f for f in FAMILIES if f in recent]
    head = order[:max(1, len(order) - len(recent))]
    rnd.shuffle(head)
    return head + [f for f in order if f not in head]


def draw(c, mk, hist=None, family=None, seed=None):
    """content + market → (PIL image, family) or (None, None). Tries families in turn until one fits cleanly."""
    from PIL import Image
    import io
    rnd = random.Random(seed)
    for fam in ([family] if family else pick(hist, c, mk, seed)):
        try:
            doc = TEMPLATES[fam](c, mk, rnd)
        except Exception as ex:
            log.warning("card %s could not be laid out (%s)", fam, ex)
            continue
        if not doc:
            continue
        png = rep = None
        for attempt in range(2):                     # Chrome now and then fails one screenshot: once more, then move on
            try:
                png, rep = shoot([(fam, doc)])[fam]
                break
            except Exception as ex:
                log.warning("card %s: Chrome could not photograph it (try %d: %s)", fam, attempt + 1, str(ex)[:160])
        if png is None:
            continue
        if rep.get("bad") or rep.get("out"):
            log.warning("card %s rejected: %s", fam, json.dumps(rep, ensure_ascii=False))
            continue
        if hist is not None:
            hist.setdefault("fams", []).append(fam)
            del hist["fams"][:-12]
        return Image.open(io.BytesIO(png)).convert("RGB"), fam
    return None, None
