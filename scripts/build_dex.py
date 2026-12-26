#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
/dex/ — trade on Hyperliquid (perpetuals) and swap on CoW Protocol from the visitor's own wallet, plus a dated
comparison of the other leading decentralised exchanges.

Asked for by the owner on 2026-11-26/28. What the page does and does not do:
  * The site holds no funds and keeps no key. CoW orders and every approval are signed in the visitor's own wallet.
    Hyperliquid orders are signed by an API wallet the visitor approves (it can trade, never withdraw); its key lives
    only in the tab's memory. All of that is assets/dex/dex.js (+ dexcore.js, dexlib.js; tests: node tests/test_dex.js).
  * Each venue's barred countries are closed off (scripts/dex_config.json "blocked"), from dYdX's public geo service;
    if the location cannot be read, trading stays off. The page never offers a way around a venue's rules.
  * The site's fee goes to the Zagros wallet (the same address as /swap/'s; the build refuses any other) through each
    venue's official program: Hyperliquid builder codes, CoW partner fee. It is shown before anything is signed.
Data — scripts/dex_data.json (comparison list, dated, sourced). Build: python3 scripts/build_dex.py
"""

import html
import json
import os
import re
import sys
from datetime import date
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "scripts", "dex_data.json")
OUT = os.path.join(ROOT, "dex", "index.html")
EARLY = "assets/early.js"
CSS = "assets/dex/dex.css"
SITE_SCRIPTS = ("ui2.js", "nx.js", "deep.js", "chrome.js")

CONF = os.path.join(ROOT, "scripts", "dex_config.json")
JS = ("assets/dex/dexlib.js", "assets/dex/dexcore.js", "assets/dex/dex.js")
CSP = ("default-src 'none'; script-src 'self' 'inline-speculation-rules'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "font-src 'self' data:; connect-src 'self' https://api.hyperliquid.xyz https://api.dydx.exchange https://api.cow.fi; frame-src 'none'; manifest-src 'self'; worker-src 'self'; "
       "base-uri 'none'; form-action 'none'; object-src 'none'; upgrade-insecure-requests")

_FA = str.maketrans("0123456789.", "۰۱۲۳۴۵۶۷۸۹٫")
_CKB = str.maketrans("0123456789.", "٠١٢٣٤٥٦٧٨٩٫")
MONTHS = {
    "fa": ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"],
    "ckb": ["کانوونی دووەم", "شوبات", "ئازار", "نیسان", "ئایار", "حوزەیران", "تەممووز", "ئاب", "ئەیلوول", "تشرینی یەکەم", "تشرینی دووەم", "کانوونی یەکەم"],
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
}

# country and region names, in the three languages of the page
PLACES = {
    "ir": ("ایران", "ئێران", "Iran"),
    "us": ("ایالات متحده", "ویلایەتە یەکگرتووەکان", "United States"),
    "ca": ("کانادا", "کەنەدا", "Canada"),
    "ontario": ("انتاریو (کانادا)", "ئۆنتاریۆ (کەنەدا)", "Ontario (Canada)"),
    "gb": ("بریتانیا", "بەریتانیا", "United Kingdom"),
    "cn": ("چین", "چین", "China"),
    "kp": ("کره شمالی", "کۆریای باکوور", "North Korea"),
    "ru": ("روسیه", "ڕووسیا", "Russia"),
    "ua": ("اوکراین", "ئۆکرانیا", "Ukraine"),
    "ua_occ": ("کریمه، دونتسک و لوهانسک", "کریمیا، دۆنێتسک و لۆهانسک", "Crimea, Donetsk and Luhansk"),
    "cu": ("کوبا", "کووبا", "Cuba"),
    "ve": ("ونزوئلا", "ڤەنزوێلا", "Venezuela"),
    "sy": ("سوریه", "سووریا", "Syria"),
    "sd": ("سودان", "سوودان", "Sudan"),
    "by": ("بلاروس", "بیلاڕووسیا", "Belarus"),
    "mm": ("میانمار", "میانمار", "Myanmar"),
    "tw": ("تایوان", "تایوان", "Taiwan"),
    "us_terr": ("سرزمین‌های وابسته به آمریکا", "خاکە پەیوەستەکانی ئەمریکا", "US territories"),
    "sanctioned": ("هر کشور زیر تحریم‌های جامع", "هەر وڵاتێکی ژێر سزای گشتگیر", "any country under comprehensive sanctions"),
}
NETS = {
    "hl": ("شبکهٔ اختصاصی خودش (لایهٔ ۱)", "تۆڕی تایبەتی خۆی (چینی ١)", "Its own chain (layer 1)"),
    "arb": ("روی آربیتروم", "لەسەر ئاربیترۆم", "On Arbitrum"),
    "aster": ("BNB Chain، آربیتروم، اتریوم و سولانا", "BNB Chain، ئاربیترۆم، ئیتریۆم و سۆلانا", "BNB Chain, Arbitrum, Ethereum and Solana"),
    "zk": ("رول‌آپ ZK روی اتریوم", "ڕۆڵئەپی ZK لەسەر ئیتریۆم", "A ZK rollup on Ethereum"),
    "dydx": ("شبکهٔ اختصاصی خودش؛ واریز از شش شبکه", "تۆڕی تایبەتی خۆی؛ دانان لە شەش تۆڕەوە", "Its own chain; deposits from six networks"),
}
REQUIRED = {"key", "name", "rank", "vol7d", "share7d", "oi", "site", "domains", "terms", "net", "barred", "citizens"}
KEY = re.compile(r"^[a-z0-9-]{1,24}$")


class DataError(ValueError):
    pass


def _host_ok(url, domains):
    """https, no credentials, no port, no query or fragment, and a host that is one of the venue's own domains"""
    o = urlparse(url)
    if o.scheme != "https" or o.username or o.password or o.port or o.query or o.fragment or not o.hostname:
        return False
    h = o.hostname.lower()
    return any(h == d or h.endswith("." + d) for d in domains)


def load(path=DATA):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    for k in ("as_of", "terms_read"):
        date.fromisoformat(d[k])
    src = d["source"]
    if urlparse(src["url"]).scheme != "https":
        raise DataError("source url must be https")
    seen = set()
    for v in d["venues"]:
        miss = REQUIRED - set(v)
        if miss:
            raise DataError(f"{v.get('key')}: missing {sorted(miss)}")
        if not KEY.match(v["key"]) or v["key"] in seen:
            raise DataError(f"bad or repeated key {v['key']!r}")
        seen.add(v["key"])
        for dm in v["domains"]:
            if not re.match(r"^[a-z0-9-]+(\.[a-z0-9-]+)+$", dm):
                raise DataError(f"{v['key']}: bad domain {dm!r}")
        for f in ("site", "terms"):
            if not _host_ok(v[f], v["domains"] + (["docs." + x for x in v["domains"]])):
                raise DataError(f"{v['key']}: {f} {v[f]!r} is not on the venue's own domains")
        if v["net"] not in NETS:
            raise DataError(f"{v['key']}: unknown network {v['net']!r}")
        for b in v["barred"]:
            if b not in PLACES:
                raise DataError(f"{v['key']}: unknown place {b!r}")
        for f in ("vol7d", "oi", "share7d"):
            if not isinstance(v[f], (int, float)) or v[f] < 0:
                raise DataError(f"{v['key']}: {f} must be a number ≥ 0")
        if not isinstance(v["rank"], int) or v["rank"] < 1:
            raise DataError(f"{v['key']}: rank must be a whole number ≥ 1")
    d["venues"].sort(key=lambda v: v["rank"])
    return d


# ------------------------------------------------------------------ text helpers
def e(s):
    return html.escape(str(s), quote=True)


def tri(fa, ckb, en, tag="span", cls=""):
    """one piece of text in the site's three page languages ([data-lang] blocks; Persian shows before any script)"""
    c = f' class="{cls}"' if cls else ""
    return (f'<{tag}{c} data-lang="fa">{fa}</{tag}><{tag}{c} data-lang="ckb" hidden>{ckb}</{tag}>'
            f'<{tag}{c} data-lang="en" lang="en" dir="ltr" hidden>{en}</{tag}>')


def digits(s, lg):
    return s.translate(_FA) if lg == "fa" else s.translate(_CKB) if lg == "ckb" else s


def money(v, lg):
    """$74.08B → «۷۴٫۰۸ میلیارد دلار» / «٧٤٫٠٨ ملیار دۆلار» / «$74.08B»"""
    if v >= 1e9:
        n, u = v / 1e9, ("میلیارد دلار", "ملیار دۆلار", "B")
    elif v >= 1e6:
        n, u = v / 1e6, ("میلیون دلار", "ملیۆن دۆلار", "M")
    else:
        n, u = v / 1e3, ("هزار دلار", "هەزار دۆلار", "K")
    s = f"{n:.2f}".rstrip("0").rstrip(".") if n < 100 else f"{n:.1f}".rstrip("0").rstrip(".")
    if lg == "en":
        return f"${s}{u[2]}"
    return f"{digits(s, lg)} {u[0] if lg == 'fa' else u[1]}"


def pct(v, lg):
    s = f"{v:g}"
    return f"{digits(s, lg)}٪" if lg != "en" else f"{s}%"


def day(iso, lg):
    d = date.fromisoformat(iso)
    if lg == "en":
        return f"{d.day} {MONTHS['en'][d.month - 1]} {d.year}"
    return f"{digits(str(d.day), lg)} {MONTHS[lg][d.month - 1]} {digits(str(d.year), lg)}"


def num_tri(fn, *a, tag="b"):
    """a figure in all three languages, each copy marked translate="no" and isolated in its direction"""
    return tri(*(f'<bdi translate="no">{fn(*a, lg)}</bdi>' for lg in ("fa", "ckb", "en")), tag=tag)


def host(url):
    return urlparse(url).hostname


def ext(url, inner, cls=""):
    c = f' class="{cls}"' if cls else ""
    return f'<a{c} href="{e(url)}" target="_blank" rel="noopener noreferrer external" referrerpolicy="no-referrer">{inner}</a>'


_OUT = '<svg class="dx-out" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
_NO = '<svg class="dx-x" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'


def places(keys):
    out = []
    for lg_i in range(3):
        out.append("، ".join(PLACES[k][lg_i] for k in keys) if lg_i < 2 else ", ".join(PLACES[k][2] for k in keys))
    return out


def card(v):
    k = v["key"]
    iran = "ir" in v["barred"] or "sanctioned" in v["barred"]
    us = "us" in v["barred"]
    full = places(v["barred"])
    badges = []
    if iran:
        badges.append(f'<span class="dx-ban">{_NO}{tri("ایران", "ئێران", "Iran")}</span>')
    if us:
        badges.append(f'<span class="dx-ban">{_NO}{tri("آمریکا", "ئەمریکا", "USA")}</span>')
    cit = ""
    if v["citizens"]:
        cit = tri("شهروندان این کشورها هم، هر جا که زندگی کنند، ممنوع‌اند.",
                  "هاووڵاتیانی ئەم وڵاتانەش، لە هەر شوێنێک بژین، قەدەغەن.",
                  "Citizens of these countries are barred too, wherever they live.", tag="p", cls="dx-cit")
    iran_line = ""
    if "ir" not in v["barred"] and "sanctioned" in v["barred"]:
        iran_line = tri("ایران زیر تحریم‌های جامع است و از همین بند ممنوع می‌شود.",
                        "ئێران لە ژێر سزای گشتگیردایە و بەم بڕگەیە قەدەغە دەکرێت.",
                        "Iran is under comprehensive sanctions, so this clause bars it.", tag="p", cls="dx-cit")
    bar = max(0.6, min(100.0, float(v["share7d"])))
    return f"""<article class="dx-card" id="{k}">
<div class="dx-top">
<span class="dx-rank" translate="no" aria-label="rank">{tri(digits(str(v['rank']), 'fa'), digits(str(v['rank']), 'ckb'), str(v['rank']))}</span>
<span class="dx-mono" aria-hidden="true" translate="no">{e(v['name'][:1].upper())}</span>
<div class="dx-id"><h3 translate="no">{e(v['name'])}</h3>
<p class="dx-net">{tri(*NETS[v['net']])}</p></div>
<div class="dx-bans">{''.join(badges)}</div>
</div>
<div class="dx-share" role="img" aria-label="{e(f"{v['share7d']:g}% of 7-day DEX volume")}"><i style="width:{bar:.1f}%"></i></div>
<dl class="dx-fig">
<div><dt>{tri("حجم ۷ روز", "قەبارەی ٧ ڕۆژ", "7-day volume")}</dt><dd>{num_tri(money, v['vol7d'])}</dd></div>
<div><dt>{tri("سهم از حجم", "بەش لە قەبارە", "Share of volume")}</dt><dd>{num_tri(pct, v['share7d'])}</dd></div>
<div><dt>{tri("موقعیت‌های باز", "پۆزیشنە کراوەکان", "Open interest")}</dt><dd>{num_tri(money, v['oi'])}</dd></div>
</dl>
<details class="dx-who"><summary>{tri("چه کسانی نمی‌توانند استفاده کنند", "کێ ناتوانێت بەکاری بهێنێت", "Who may not use it")}</summary>
{tri(*full, tag="p")}{cit}{iran_line}
<p class="dx-src">{ext(v['terms'], tri("متن قوانین خود صرافی", "دەقی یاساکانی ئاڵوگۆڕگەکە خۆی", "The venue's own terms") + _OUT)}</p>
</details>
<div class="dx-go">{ext(v['site'], f'<span>{tri("سایت رسمی", "ماڵپەڕی فەرمی", "Official site")}</span> <bdi translate="no" dir="ltr">{e(host(v["site"]))}</bdi>{_OUT}', "dx-btn")}</div>
</article>"""


ADDR = re.compile(r"^0x[0-9a-fA-F]{40}$")
CODE = re.compile(r"^[A-Z]{2}(-[A-Z0-9]{1,4})?$")
COW_CHAINS = {1, 100, 42161, 8453, 137, 43114, 56, 59144}      # the networks CoW's own API serves (dexcore.js COW_API)
SKIP_TOKENS = {"stETH", "AMPL"}                                 # rebasing: a signed amount would not match on settlement
CODE_PLACE = {"US": "us", "CA-ON": "ontario", "IR": "ir", "CU": "cu", "KP": "kp", "SY": "sy", "RU": "ru", "BY": "by",
              "MM": "mm", "UA-43": "ua_occ", "UA-40": "ua_occ", "UA-14": "ua_occ", "UA-09": "ua_occ"}


def load_conf(path=CONF):
    with open(path, encoding="utf-8") as f:
        c = json.load(f)
    with open(os.path.join(ROOT, "scripts", "swap_config.json"), encoding="utf-8") as f:
        donate = json.load(f)["donate"]
    if not ADDR.match(c["receiver"]) or c["receiver"] != donate:
        raise DataError("receiver must be exactly swap_config.json's donate address (the Zagros wallet)")
    if not (isinstance(c["hl_fee_tenth_bps"], int) and 0 <= c["hl_fee_tenth_bps"] <= 100):
        raise DataError("hl_fee_tenth_bps must be a whole number from 0 to 100")
    if not (isinstance(c["cow_fee_bps"], int) and 0 <= c["cow_fee_bps"] <= 100):
        raise DataError("cow_fee_bps must be a whole number from 0 to 100")
    for v in ("hl", "cow"):
        lst = c["blocked"][v]
        if "IR" not in lst or any(not CODE.match(x) or x not in CODE_PLACE for x in lst):
            raise DataError(f"blocked.{v}: codes must be known, and Iran must be on every list")
    if not set(c["cow_chains"]) <= COW_CHAINS:
        raise DataError("cow_chains: CoW does not serve one of these networks")
    return c


def tokens(conf):
    with open(os.path.join(ROOT, "scripts", "swap_chains.json"), encoding="utf-8") as f:
        sc = json.load(f)
    names = {c["id"]: c["name"] for c in sc["chains"]}
    out, nets = {}, []
    for cid in conf["cow_chains"]:
        lst = []
        for t in sc["tokens"].get(str(cid), []):
            a, s, d = t["address"], t["symbol"], t["decimals"]
            if int(a, 16) == 0 or s in SKIP_TOKENS or not ADDR.match(a) or not re.match(r"^[A-Za-z0-9.]{1,12}$", s) or not (0 <= d <= 36):
                continue
            lst.append({"s": s, "a": a, "d": d})
        if len(lst) >= 2:
            out[str(cid)] = lst
            nets.append((cid, names.get(cid, str(cid))))
    return out, nets


def place_names(codes):
    keys = []
    for x in codes:
        k = CODE_PLACE[x]
        if k not in keys:
            keys.append(k)
    return places(keys)


def jsonblock(i, obj):
    s = json.dumps(obj, separators=(",", ":"), ensure_ascii=True).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    return f'<script type="application/json" id="{i}">{s}</script>'


def field(label, inner, cls="dx-f"):
    return f'<label class="{cls}"><span class="dx-l">{label}</span>{inner}</label>'


def gate(v, conf, name):
    """the closed-country notice, the attestation box and the wallet button, the same for both venues"""
    fa, ckb, en = place_names(conf["blocked"][v])
    return f"""<div class="dx-gate">
<p class="dx-bar">{tri(f"{name} این کشورها و مناطق را نمی‌پذیرد: {fa}.", f"{name} ئەم وڵات و ناوچانە وەرناگرێت: {ckb}.", f"{name} does not accept: {en}.")}</p>
<p class="dx-lock" id="{v}-lock" hidden>{tri("این صرافی کاربران کشور شما را نمی‌پذیرد. معامله از اینجا بسته است.", "ئەم ئاڵوگۆڕگەیە بەکارهێنەرانی وڵاتەکەت وەرناگرێت. مامەڵە لێرەوە داخراوە.", "This exchange does not accept users from your country. Trading is closed here.")}</p>
<label class="dx-att"><input type="checkbox" id="{v}-ok"> {tri("تأیید می‌کنم که در هیچ‌کدام از این مکان‌ها نیستم، ساکن یا شهروند آن‌ها نیستم و از VPN برای پنهان کردن موقعیتم استفاده نمی‌کنم. قوانین صرافی را خوانده‌ام.",
    "پشتڕاستی دەکەمەوە کە لە هیچ کام لەم شوێنانە نیم، دانیشتوو یان هاووڵاتیی ئەوان نیم و VPN بۆ شاردنەوەی شوێنم بەکارناهێنم. یاساکانی ئاڵوگۆڕگەکەم خوێندووەتەوە.",
    "I confirm I am not in, and am not a resident or citizen of, any of these places, and I am not using a VPN to hide where I am. I have read the exchange's terms.")}</label>
<p class="dx-need" id="{v}-need">{tri("برای ادامه، اول کادر بالا را تأیید کنید.", "بۆ بەردەوامبوون، سەرەتا خانەکەی سەرەوە پشتڕاست بکەرەوە.", "Tick the box above to go on.")}</p>
<button type="button" class="dx-btn dx-conn" id="{v}-conn" hidden>{tri("اتصال کیف پول", "بەستنەوەی جزدان", "Connect wallet")}</button>
</div>"""


def hl_panel(conf):
    side = (f'<div class="dx-side" role="group"><button type="button" data-side="buy" class="on" aria-pressed="true">{tri("خرید / لانگ", "کڕین / لۆنگ", "Buy / Long")}</button>'
            f'<button type="button" data-side="sell" aria-pressed="false">{tri("فروش / شورت", "فرۆشتن / شۆرت", "Sell / Short")}</button></div>')
    stats = "".join(f'<div><dt>{lab}</dt><dd id="{i}" translate="no" dir="ltr">—</dd></div>' for i, lab in (
        ("hl-px", tri("قیمت", "نرخ", "Price")), ("hl-chg", tri("۲۴ ساعت", "٢٤ کاتژمێر", "24h")),
        ("hl-fund", tri("فاندینگ ساعتی", "فاندینگی کاتژمێری", "Hourly funding")), ("hl-vol", tri("حجم ۲۴ ساعت", "قەبارەی ٢٤ کاتژمێر", "24h volume"))))
    return f"""<section class="dx-panel" id="hl" aria-labelledby="hl-h">
<div class="dx-ph"><span class="dx-mono" aria-hidden="true">H</span><div><h2 id="hl-h" translate="no">Hyperliquid</h2>
<p class="dx-net">{tri("معاملات آتی (پرپچوال) با اهرم — بزرگ‌ترین صرافی غیرمتمرکز آتی", "مامەڵەی داهاتوو (پێرپچواڵ) بە لیڤەرێج — گەورەترین ئاڵوگۆڕگەی نامەرکەزیی داهاتوو", "Leveraged perpetuals — the largest decentralised perps exchange")}</p></div>
{ext("https://app.hyperliquid.xyz/terms", tri("قوانین", "یاساکان", "Terms") + _OUT, "dx-terms")}</div>
{gate("hl", conf, "Hyperliquid")}
<div id="hl-body">
{field(tri("بازار", "بازاڕ", "Market"), '<select id="hl-mkt" translate="no" dir="ltr"></select>')}
<dl class="dx-fig dx-fig4">{stats}</dl>
{side}
<div class="dx-row">
{field(tri("نوع سفارش", "جۆری داواکاری", "Order type"), f'<select id="hl-type"><option value="market">{"Market"}</option><option value="limit">{"Limit"}</option></select>')}
{field(tri("اهرم", "لیڤەرێج", "Leverage"), '<select id="hl-lev" dir="ltr" translate="no"><option value="5">5x</option></select>')}
{field(tri("لغزش مجاز", "خلیسکانی ڕێگەپێدراو", "Max slippage"), '<select id="hl-slip" dir="ltr" translate="no"><option value="0.5">0.5%</option><option value="1" selected>1%</option><option value="2">2%</option><option value="3">3%</option></select>')}
</div>
<div class="dx-row">
{field(tri("ارزش سفارش (دلار، حداقل ۱۰)", "بەهای داواکاری (دۆلار، لانیکەم ١٠)", "Order value (USD, at least 10)"), '<input id="hl-usd" type="text" inputmode="decimal" autocomplete="off" dir="ltr" placeholder="50" maxlength="14">')}
<span id="hl-lpxw" hidden>{field(tri("قیمت لیمیت", "نرخی لیمیت", "Limit price"), '<input id="hl-lpx" type="text" inputmode="decimal" autocomplete="off" dir="ltr" maxlength="20">')}</span>
</div>
<p class="dx-sz">{tri("اندازه:", "قەبارە:", "Size:")} <b id="hl-szv" translate="no" dir="ltr">—</b></p>
<p class="dx-fees" id="hl-fees" translate="no"></p>
<p class="dx-hint">{tri("پول باید از قبل در حساب Hyperliquid شما باشد (واریز USDC از سایت رسمی Hyperliquid). این صفحه واریز و برداشت انجام نمی‌دهد.",
    "پارە دەبێت پێشتر لە هەژماری Hyperliquid ـەکەت بێت (دانانی USDC لە ماڵپەڕی فەرمیی Hyperliquid). ئەم پەڕەیە دانان و دەرهێنان ناکات.",
    "Funds must already be in your Hyperliquid account (deposit USDC on Hyperliquid's own site). This page does not deposit or withdraw.")}</p>
<button type="button" class="dx-btn" id="hl-enable" hidden>{tri("فعال کردن معامله (امضا در کیف پول)", "چالاککردنی مامەڵە (واژوو لە جزدان)", "Enable trading (sign in your wallet)")}</button>
<button type="button" class="dx-btn" id="hl-go" hidden>{tri("ارسال سفارش", "ناردنی داواکاری", "Place order")}</button>
<p class="dx-msg" id="hl-msg" role="status" aria-live="polite"></p>
<div id="hl-acct-w"><p class="dx-acct" id="hl-acct" translate="no" hidden></p>
<div class="dx-tbl"><table><caption>{tri("پوزیشن‌ها", "پۆزیشنەکان", "Positions")}</caption><thead><tr><th>{tri("بازار", "بازاڕ", "Market")}</th><th>{tri("اندازه", "قەبارە", "Size")}</th><th>{tri("ورود", "چوونەژوور", "Entry")}</th><th>PnL</th><th>{tri("لیکویید", "لیکویید", "Liq.")}</th><th></th></tr></thead><tbody id="hl-pos" translate="no" dir="ltr"></tbody></table></div>
<div class="dx-tbl"><table><caption>{tri("سفارش‌های باز", "داواکارییە کراوەکان", "Open orders")}</caption><thead><tr><th>{tri("بازار", "بازاڕ", "Market")}</th><th>{tri("سمت", "لا", "Side")}</th><th>{tri("اندازه", "قەبارە", "Size")}</th><th>{tri("قیمت", "نرخ", "Price")}</th><th></th></tr></thead><tbody id="hl-ord" translate="no" dir="ltr"></tbody></table></div>
</div>
</div>
</section>"""


def cow_panel(conf, nets):
    opts = '<option value="">—</option>' + "".join(f'<option value="{cid}">{e(n)}</option>' for cid, n in nets)
    return f"""<section class="dx-panel" id="cow" aria-labelledby="cow-h">
<div class="dx-ph"><span class="dx-mono" aria-hidden="true">C</span><div><h2 id="cow-h" translate="no">CoW Swap</h2>
<p class="dx-net">{tri("تبدیل توکن (اسپات) با حراج بین حل‌کننده‌ها و محافظت در برابر MEV", "گۆڕینی تۆکن (سپۆت) بە مزایەدە لە نێوان چارەسەرکەرەکان و پاراستن لە MEV", "Token swaps (spot) settled by competing solvers, with MEV protection")}</p></div>
{ext("https://cow.fi/legal/cowswap-terms", tri("قوانین", "یاساکان", "Terms") + _OUT, "dx-terms")}</div>
{gate("cow", conf, "CoW Swap")}
<div id="cow-body">
{field(tri("شبکه", "تۆڕ", "Network"), f'<select id="cow-chain" translate="no" dir="ltr">{opts}</select>')}
<div class="dx-row">
{field(tri("می‌فروشم", "دەفرۆشم", "You sell"), '<select id="cow-sell" translate="no" dir="ltr"></select>')}
{field(tri("می‌خرم", "دەکڕم", "You buy"), '<select id="cow-buy" translate="no" dir="ltr"></select>')}
</div>
<div class="dx-row">
{field(tri("مقدار", "بڕ", "Amount"), '<input id="cow-amt" type="text" inputmode="decimal" autocomplete="off" dir="ltr" maxlength="30">')}
{field(tri("لغزش مجاز", "خلیسکانی ڕێگەپێدراو", "Max slippage"), '<select id="cow-slip" dir="ltr" translate="no"><option value="30">0.3%</option><option value="50" selected>0.5%</option><option value="100">1%</option><option value="200">2%</option></select>')}
</div>
<p class="dx-bal" id="cow-bal" translate="no"></p>
<div class="dx-quote" id="cow-q" hidden translate="no"><p id="cow-out" class="dx-big"></p><p id="cow-min"></p><p id="cow-net"></p><p id="cow-fee"></p><p id="cow-prot"></p></div>
<p class="dx-hint">{tri("فقط توکن‌های ERC-20 (برای کوین اصلی شبکه، نسخهٔ Wrapped مثل WETH را انتخاب کنید). اجازهٔ خرج فقط به اندازهٔ همین معامله داده می‌شود، نه نامحدود. اگر قیمت به حداقل نرسد، سفارش اجرا نمی‌شود و پولی کم نمی‌شود.",
    "تەنها تۆکنی ERC-20 (بۆ کۆینی سەرەکیی تۆڕ، وەشانی Wrapped وەک WETH هەڵبژێرە). ڕێگەپێدانی خەرج تەنها بە ئەندازەی ئەم مامەڵەیە دەدرێت، نەک بێسنوور. ئەگەر نرخ نەگاتە کەمترین، داواکاری جێبەجێ نابێت و هیچ پارەیەک کەم نابێتەوە.",
    "ERC-20 tokens only (for a network's own coin, pick the wrapped one such as WETH). The spending approval covers this trade's amount only, never unlimited. If the price cannot reach the minimum, the order does not fill and nothing is taken.")}</p>
<button type="button" class="dx-btn" id="cow-go" hidden disabled>{tri("تبدیل (امضا در کیف پول)", "گۆڕین (واژوو لە جزدان)", "Swap (sign in your wallet)")}</button>
<p class="dx-msg" id="cow-msg" role="status" aria-live="polite"></p>
<p class="dx-uid" id="cow-uid" translate="no" dir="ltr"></p>
</div>
</section>"""


def page(d, conf=None):
    import chrome                       # here, not at the top: chrome.py imports this module for its menu
    import build_swap as SW
    conf = conf or load_conf()
    toks, nets = tokens(conf)
    vs = d["venues"]
    title = "معامله در صرافی غیرمتمرکز: Hyperliquid و CoW Swap | entekhab.net"
    desc = ("معامله‌ی آتی در Hyperliquid و تبدیل توکن در CoW Swap مستقیم با کیف پول خودتان. سایت هیچ پول یا کلیدی نگه نمی‌دارد. "
            "به‌همراه مقایسه‌ی صرافی‌های غیرمتمرکز برتر.")
    styles = "".join(f'<link rel="stylesheet" href="/assets/{f}?v={v}">' for f, v in (
        ("chrome.css", chrome.VER), ("ui2.css", chrome.UI2_VER), ("nx.css", chrome.NX_VER), ("deep.css", chrome.DEEP_VER)))
    vers = {"ui2.js": chrome.UI2_VER, "nx.js": chrome.NX_VER, "deep.js": chrome.DEEP_VER, "chrome.js": chrome.VER}
    own = "".join(f'<script src="/{j}{SW.ver(j)}" integrity="{SW.sri(j)}" defer></script>' for j in JS)
    scripts = own + "".join(f'<script src="/assets/{f}?v={vers[f]}" defer></script>' for f in SITE_SCRIPTS)
    css = f'<link rel="stylesheet" href="/{CSS}{SW.ver(CSS)}" integrity="{SW.sri(CSS)}">'
    # turned to a Kurdish or English reader's language before the first paint. No script may stand inside this page, so it is a
    # file, sealed like the others, ahead of the style sheets it would otherwise wait for
    early = f'<script src="/{EARLY}{SW.ver(EARLY)}" integrity="{SW.sri(EARLY)}"></script>'
    asof = {lg: day(d["as_of"], lg) for lg in ("fa", "ckb", "en")}
    read = {lg: day(d["terms_read"], lg) for lg in ("fa", "ckb", "en")}
    src = d["source"]
    hlp = f'{conf["hl_fee_tenth_bps"] / 1000:g}'
    cwp = f'{conf["cow_fee_bps"] / 100:g}'
    cfg = {"receiver": conf["receiver"], "hl_fee_tenth_bps": conf["hl_fee_tenth_bps"], "cow_fee_bps": conf["cow_fee_bps"], "blocked": conf["blocked"]}
    chips = "".join(f'<span class="dx-chip">{x}</span>' for x in (
        tri("کیف پول خودتان، کلید خودتان", "جزدانی خۆت، کلیلی خۆت", "Your wallet, your keys"),
        tri("سایت پولی نگه نمی‌دارد", "ماڵپەڕ هیچ پارەیەک ڕاناگرێت", "The site holds no funds"),
        tri("کارمزد پیش از امضا نشان داده می‌شود", "کرێ پێش واژوو نیشان دەدرێت", "Fees shown before you sign")))
    cards = "\n".join(card(v) for v in vs)
    doc = f"""<!doctype html><html lang="fa" dir="rtl" class="ek-v2 ek-v3 ek-deep" data-csp="own"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="https://entekhab.net/dex/">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="https://entekhab.net/dex/"><meta property="og:site_name" content="entekhab.net">
<meta property="og:image" content="https://entekhab.net/assets/og.jpg"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f7931a">{chrome.FONTS}
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
{early}{styles}{css}
{jsonblock("dx-cfg", cfg)}
{jsonblock("dx-toks", toks)}
</head><body class="dx-body">
{chrome.header("fa")}
<main class="dx-wrap" id="dx-main">
<div class="dx-hero">
<h1>{tri("معامله در صرافی غیرمتمرکز", "مامەڵە لە ئاڵوگۆڕگەی نامەرکەزی", "Trade on a decentralised exchange")}</h1>
<p class="dx-sub">{tri("معاملات آتی در Hyperliquid و تبدیل توکن در CoW Swap، مستقیم با کیف پول خودتان و از همین صفحه",
                         "مامەڵەی داهاتوو لە Hyperliquid و گۆڕینی تۆکن لە CoW Swap، ڕاستەوخۆ بە جزدانی خۆت و لەم پەڕەیەوە",
                         "Perpetuals on Hyperliquid and token swaps on CoW Swap, straight from your own wallet, on this page")}</p>
<div class="dx-chips">{chips}</div>
</div>

<section class="dx-alert dx-geo-box" role="note">
<p class="dx-geo"><span id="dx-geo" role="status" aria-live="polite"></span> <button type="button" class="dx-mini" id="dx-geo-retry" hidden>{tri("دوباره", "دووبارە", "Retry")}</button> <bdi id="dx-who" translate="no" dir="ltr"></bdi></p>
{tri("<p>هر صرافی خودش تعیین می‌کند چه کسانی را بپذیرد، و هر دو صرافی این صفحه کسانی را که در ایران هستند نمی‌پذیرند. این صفحه کشور شما را بررسی می‌کند و اگر صرافی آن را نپذیرد، یا کشور مشخص نشود، معامله بسته می‌ماند.</p>"
     "<p>پنهان کردن موقعیت با VPN یا پراکسی نقض صریح قوانین صرافی است و می‌تواند به بسته شدن حساب و از دست رفتن دسترسی به پول منجر شود. این صفحه هیچ راهی برای دور زدن این محدودیت‌ها ندارد.</p>",
     "<p>هەر ئاڵوگۆڕگەیەک خۆی دیاری دەکات کێ وەربگرێت، و هەردوو ئاڵوگۆڕگەی ئەم پەڕەیە ئەو کەسانە وەرناگرن کە لە ئێرانن. ئەم پەڕەیە وڵاتەکەت دەپشکنێت و ئەگەر ئاڵوگۆڕگەکە وەری نەگرێت، یان وڵات دیاری نەکرێت، مامەڵە داخراو دەمێنێت.</p>"
     "<p>شاردنەوەی شوێن بە VPN یان پرۆکسی پێشێلکردنی ڕاشکاوی یاساکانی ئاڵوگۆڕگەیە و دەتوانێت ببێتە هۆی داخستنی هەژمار و لەدەستدانی دەستگەیشتن بە پارە. ئەم پەڕەیە هیچ ڕێگایەکی بۆ تێپەڕاندنی ئەم سنووردارکردنانە نییە.</p>",
     "<p>Each exchange decides whom it accepts, and both exchanges on this page refuse people who are in Iran. This page checks your country, and if the exchange does not accept it, or the country cannot be confirmed, trading stays closed.</p>"
     "<p>Hiding your location with a VPN or proxy plainly breaks the exchange's terms and can get the account closed and your funds locked. This page offers no way around these restrictions.</p>", "div")}
<p class="dx-wmsg" id="dx-wmsg" role="alert"></p>
</section>

<div class="dx-trade">
{hl_panel(conf)}
{cow_panel(conf, nets)}
</div>

<div class="dx-cols">
<section class="dx-box"><h2>{tri("کارمزد سایت کجا می‌رود", "کرێی ماڵپەڕ بۆ کوێ دەچێت", "Where the site fee goes")}</h2>
{tri(f'<p>کارمزد سایت از راه برنامه‌های رسمی خود صرافی‌ها گرفته می‌شود و مستقیم به کیف پول کاشت نهال در زاگرس می‌رود، همان کیف پولی که صفحهٔ <a href="/swap/">تبدیل</a> استفاده می‌کند: <bdi translate="no" dir="ltr">{conf["receiver"]}</bdi></p>'
     f'<ul><li>Hyperliquid: <b translate="no">{hlp}٪</b> از ارزش هر سفارش (کد سازنده). قبل از اولین سفارش، سقف آن را خودتان در کیف پول امضا می‌کنید و هر وقت بخواهید می‌توانید لغوش کنید.</li>'
     f'<li>CoW Swap: <b translate="no">{cwp}٪</b> از مقدار دریافتی (کارمزد شریک). CoW یک چهارم آن را برمی‌دارد. مقدار دقیقش پیش از امضا نشان داده می‌شود.</li></ul>'
     '<p>کارمزد خود صرافی و هزینهٔ شبکه جدا هستند و آن‌ها هم پیش از امضا نشان داده می‌شوند.</p>',
     f'<p>کرێی ماڵپەڕ لە ڕێگەی بەرنامە فەرمییەکانی خودی ئاڵوگۆڕگەکانەوە وەردەگیرێت و ڕاستەوخۆ دەچێتە جزدانی چاندنی نەمام لە زاگرۆس، هەمان جزدانێک کە پەڕەی <a href="/swap/">گۆڕین</a> بەکاری دەهێنێت: <bdi translate="no" dir="ltr">{conf["receiver"]}</bdi></p>'
     f'<ul><li>Hyperliquid: <b translate="no">{hlp}٪</b> لە بەهای هەر داواکارییەک (کۆدی دروستکەر). پێش یەکەم داواکاری، سەقفەکەی خۆت لە جزدان واژوو دەکەیت و هەر کاتێک بتەوێت دەتوانیت هەڵیبوەشێنیتەوە.</li>'
     f'<li>CoW Swap: <b translate="no">{cwp}٪</b> لە بڕی وەرگیراو (کرێی هاوبەش). CoW چارەکێکی دەبات. بڕی ورد پێش واژوو نیشان دەدرێت.</li></ul>'
     '<p>کرێی خودی ئاڵوگۆڕگە و تێچووی تۆڕ جیان و ئەوانیش پێش واژوو نیشان دەدرێن.</p>',
     f'<p>The site fee is taken through each exchange\'s own official program and goes straight to the Zagros sapling-planting wallet, the same one the <a href="/swap/">swap</a> page uses: <bdi translate="no" dir="ltr">{conf["receiver"]}</bdi></p>'
     f'<ul><li>Hyperliquid: <b translate="no">{hlp}%</b> of each order\'s value (builder code). Before your first order you sign its cap in your wallet yourself, and you can revoke it at any time.</li>'
     f'<li>CoW Swap: <b translate="no">{cwp}%</b> of what you receive (partner fee). CoW keeps a quarter of it. The exact amount is shown before you sign.</li></ul>'
     '<p>The exchange\'s own fee and the network cost are separate, and are also shown before you sign.</p>', "div")}
</section>
<section class="dx-box"><h2>{tri("امنیت", "ئاسایش", "Safety")}</h2>
{tri("<ul><li>سایت هیچ پول، کلید خصوصی یا عبارت بازیابی‌ای از شما نمی‌گیرد و نگه نمی‌دارد. هیچ‌وقت عبارت بازیابی را در هیچ سایتی وارد نکنید.</li>"
     "<li>برای Hyperliquid یک «کلید معامله» موقت ساخته می‌شود که فقط در حافظهٔ همین برگه است. می‌تواند معامله کند، ولی برداشت یا انتقال پول برایش ممکن نیست، و با بستن برگه پاک می‌شود.</li>"
     "<li>هر امضا را در خود کیف پول بخوانید. اجازهٔ خرج در CoW فقط به اندازهٔ همین معامله است.</li>"
     "<li>معاملات آتی با اهرم می‌تواند در چند دقیقه کل سرمایه را از بین ببرد. بار اول با مبلغ کم امتحان کنید.</li></ul>",
     "<ul><li>ماڵپەڕ هیچ پارە، کلیلی تایبەت یان دەستەواژەی گەڕاندنەوەیەک لێت وەرناگرێت و ڕایناگرێت. هەرگیز دەستەواژەی گەڕاندنەوە لە هیچ ماڵپەڕێکدا مەنووسە.</li>"
     "<li>بۆ Hyperliquid «کلیلی مامەڵە»ی کاتی دروست دەکرێت کە تەنها لە بیرگەی ئەم بەرگەیەدایە. دەتوانێت مامەڵە بکات، بەڵام ناتوانێت پارە دەربهێنێت یان بگوازێتەوە، و بە داخستنی بەرگەکە دەسڕدرێتەوە.</li>"
     "<li>هەر واژۆیەک لەناو جزدانەکەتدا بخوێنەرەوە. ڕێگەپێدانی خەرج لە CoW تەنها بە ئەندازەی ئەم مامەڵەیەیە.</li>"
     "<li>مامەڵەی داهاتوو بە لیڤەرێج دەتوانێت لە چەند خولەکێکدا هەموو سەرمایە لەناو ببات. یەکەم جار بە بڕێکی کەم تاقی بکەرەوە.</li></ul>",
     "<ul><li>The site never takes or keeps your funds, private key or recovery phrase. Never type a recovery phrase into any site.</li>"
     "<li>For Hyperliquid a temporary \"trading key\" is made that lives only in this tab's memory. It can trade but cannot withdraw or move funds, and it is erased when you close the tab.</li>"
     "<li>Read every signature in your wallet itself. CoW's spending approval covers this trade's amount only.</li>"
     "<li>Leveraged perpetuals can wipe out your whole stake in minutes. Try a small amount first.</li></ul>", "div")}
</section>
</div>

<section class="dx-list" aria-labelledby="dx-rank-h">
<div class="dx-list-h"><h2 id="dx-rank-h">{tri("مقایسه: صرافی‌های آتی غیرمتمرکز برتر", "بەراورد: باشترین ئاڵوگۆڕگە نامەرکەزییەکانی داهاتوو", "Compare: the leading decentralised perps exchanges")}</h2>
<p>{tri("برای مقایسه و آشنایی؛ از این صفحه فقط با Hyperliquid و CoW Swap می‌شود معامله کرد. بقیه لینک سایت رسمی خودشان را دارند.",
        "بۆ بەراورد و ناساندن؛ لەم پەڕەیەوە تەنها لەگەڵ Hyperliquid و CoW Swap دەتوانرێت مامەڵە بکرێت. ئەوانی تر بەستەری ماڵپەڕی فەرمیی خۆیان هەیە.",
        "For comparison; only Hyperliquid and CoW Swap can be traded from this page. The others link to their own official sites.")}</p></div>
{cards}
</section>

<section class="dx-box dx-method"><h2>{tri("داده‌ها از کجا آمده‌اند", "داتاکان لە کوێوە هاتوون", "Where the figures come from")}</h2>
{tri(f'<p>قیمت‌ها، حساب شما و نرخ‌ها هنگام استفاده مستقیم از سرویس‌های خود Hyperliquid و CoW خوانده می‌شوند. رتبه و حجم جدول مقایسه از {ext(src["url"], "Castle Labs")} برای <b translate="no">{asof["fa"]}</b> است. فهرست کشورهای ممنوع را از قوانین خود هر صرافی در <b translate="no">{read["fa"]}</b> خوانده‌ایم. کشور شما از سرویس عمومی dYdX تشخیص داده می‌شود.</p>',
     f'<p>نرخەکان، هەژمارەکەت و قیمەتەکان لە کاتی بەکارهێناندا ڕاستەوخۆ لە خزمەتگوزارییەکانی خودی Hyperliquid و CoW دەخوێندرێنەوە. ڕیز و قەبارەی خشتەی بەراورد لە {ext(src["url"], "Castle Labs")} بۆ <b translate="no">{asof["ckb"]}</b> وەرگیراون. لیستی وڵاتە قەدەغەکراوەکان لە یاساکانی هەر ئاڵوگۆڕگەیەک خۆی لە <b translate="no">{read["ckb"]}</b> خوێندراوەتەوە. وڵاتەکەت لە خزمەتگوزاریی گشتیی dYdX دەناسرێتەوە.</p>',
     f'<p>Prices, your account and quotes are read live from Hyperliquid\'s and CoW\'s own services. The comparison table\'s rank and volume come from {ext(src["url"], "Castle Labs")} for <b translate="no">{asof["en"]}</b>. The barred-country lists were read from each exchange\'s own terms on <b translate="no">{read["en"]}</b>. Your country is detected by dYdX\'s public service.</p>', "div")}
{tri("این صفحه توصیهٔ سرمایه‌گذاری نیست.", "ئەم پەڕەیە ئامۆژگاریی وەبەرهێنان نییە.", "Nothing here is investment advice.", "p", "dx-nfa")}
</section>
</main>
{chrome.bottom("fa")}{chrome.footer("fa")}
{scripts}
</body></html>
"""
    return doc


def main():
    try:
        d = load()
        conf = load_conf()
    except (DataError, KeyError, ValueError) as ex:
        print("build_dex:", ex, file=sys.stderr)
        return 1
    import chrome
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(chrome.inject_doc(page(d, conf)))     # the same pass CI runs on this folder (chrome.STATIC), so the file is stable
    print(f"build_dex: /dex/ written — trading on Hyperliquid and CoW, {len(d['venues'])} venues compared, data of {d['as_of']}")
    return 0


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    sys.exit(main())
