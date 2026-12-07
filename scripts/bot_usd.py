"""
Real-dollar prices for the Coin_Kurd bot, from Bitstamp.

Why this is separate from the bot's other prices: everywhere else the bot quotes Binance's USDT pairs, where
the "dollar" is tether. Bitstamp settles in bank dollars, so the two are not the same number and must never be
mixed in one list. This module answers /usd only, and every line it prints names Bitstamp as its source.

It is also the exchange behind TradingView's BITSTAMP:BTCUSD and behind the <BASE>_BS markets on
entekhab.net/market/, so a figure here matches what a chart there shows.

Source: Bitstamp's public OHLC endpoint — no key, no account, no order ever placed. One request per coin,
the day's candle, which carries the open, high, low, last and volume this needs. Nothing is estimated: a coin
Bitstamp does not quote in dollars is reported as not quoted, never filled in from somewhere else.
"""
import logging
import re
import time

import requests

from bot_i18n import pick

log = logging.getLogger("refbot.usd")

API = "https://www.bitstamp.net/api/v2/ohlc/"
DEFAULT = ["BTC", "ETH", "XRP", "SOL", "LTC"]
MAX = 8
TTL = 60
_cache = {}


def _fetch(base):
    """The day's candle for BASE/USD on Bitstamp, or None when Bitstamp does not quote it."""
    if not re.fullmatch(r"[A-Z0-9]{1,12}", base):
        return None
    hit = _cache.get(base)
    if hit and time.time() - hit[0] < TTL:
        return hit[1]
    row = None
    try:
        r = requests.get(API + base.lower() + "usd/", params={"step": 86400, "limit": 1},
                         timeout=15, headers={"User-Agent": "entekhab-bot"})
        if r.ok:
            a = ((r.json() or {}).get("data") or {}).get("ohlc") or []
            if a:
                k = a[-1]
                o, c = float(k["open"]), float(k["close"])
                h, lo, v = float(k["high"]), float(k["low"]), float(k["volume"])
                if c > 0 and o > 0 and h >= max(o, c) and 0 < lo <= min(o, c):
                    row = {"c": c, "o": o, "h": h, "l": lo, "v": v,
                           "chg": (c / o - 1) * 100 if o else 0.0}
    except Exception as exc:                                  # network trouble is not a price of zero
        log.info("bitstamp %s: %s", base, exc)
        row = hit[1] if hit else None
    if row is not None or not hit:
        _cache[base] = (time.time(), row)
    return row


def _fmt(x):
    x = float(x)
    if x >= 1000:
        return f"${x:,.0f}"
    if x >= 1:
        return f"${x:,.2f}"
    if x >= 0.01:
        return f"${x:.4f}"
    return f"${x:.8f}".rstrip("0")


HEAD = {
    "fa": "💵 <b>قیمت دلاری — بیت‌استمپ</b>",
    "ckb": "💵 <b>نرخی دۆلاری — بیتستامپ</b>",
    "en": "💵 <b>Dollar prices — Bitstamp</b>",
    "kmr": "💵 <b>Bihayên dolarî — Bitstamp</b>",
    "ar": "💵 <b>الأسعار بالدولار — بيتستامب</b>",
}
NOTE = {
    "fa": "دلار بانکی، نه تتر — برای همین با قیمت‌های تتری ربات مو‌به‌مو یکی نیست. همین صرافی پشت BITSTAMP:BTCUSD تریدینگ‌ویو است و در بازار زندهٔ سایت هم با نماد BTC_BS هست.",
    "ckb": "دۆلاری بانکی، نەک تەتەر — بۆیە تەواو وەک نرخە تەتەرییەکانی بۆت نییە. هەمان ئەو بازاڕەیە کە BITSTAMP:BTCUSD ی تڕەیدینگڤیوی لێیەتی و لە بازاڕی زیندووی ماڵپەڕیشدا بە BTC_BS هەیە.",
    "en": "Bank dollars, not tether — so these do not match the bot's tether prices to the cent. It is the exchange behind TradingView's BITSTAMP:BTCUSD, and it is on the site's live market as BTC_BS.",
    "kmr": "Dolarên bankê, ne tether — loma bi bihayên tetherê yên botê re tam ne yek in. Ev heman borsa ye ku BITSTAMP:BTCUSD ya TradingView jê tê, û di bazara zindî ya malperê de wekî BTC_BS heye.",
    "ar": "دولار مصرفي لا تيذر — لذلك لا تطابق أسعار التيذر في البوت تماماً. وهي المنصة نفسها خلف BITSTAMP:BTCUSD في ترايدنغ فيو، وموجودة في السوق الحي للموقع باسم BTC_BS.",
}
NONE = {
    "fa": "بیت‌استمپ این‌ها را به دلار معامله نمی‌کند: {x}",
    "ckb": "بیتستامپ ئەمانە بە دۆلار مامەڵەیان پێناکات: {x}",
    "en": "Bitstamp does not quote these in dollars: {x}",
    "kmr": "Bitstamp van bi dolaran nade: {x}",
    "ar": "بيتستامب لا تسعّر هذه بالدولار: {x}",
}
DOWN = {
    "fa": "بیت‌استمپ الان جواب نمی‌دهد. قیمتی از جای دیگر نمی‌گذارم تا با منبع دیگری قاطی نشود — چند دقیقهٔ دیگر دوباره بزنید.",
    "ckb": "بیتستامپ ئێستا وەڵام نادات. نرخ لە شوێنێکی تر دانانێم تا تێکەڵ نەبێت — دوای چەند خولەک دووبارە تاقی بکەرەوە.",
    "en": "Bitstamp is not answering right now. I will not put a price from anywhere else in its place — try again in a few minutes.",
    "kmr": "Bitstamp niha bersiv nade. Ez ê bihayekî ji cihekî din neynim — piştî çend deqîqeyan dîsa biceribîne.",
    "ar": "بيتستامب لا تستجيب الآن. لن أضع سعراً من مصدر آخر مكانه — أعد المحاولة بعد دقائق.",
}
USAGE = {
    "fa": "مثال: <code>/usd BTC ETH</code> — تا ۸ ارز. بدون ورودی، پنج‌تای اصلی.",
    "ckb": "نموونە: <code>/usd BTC ETH</code> — تا ٨ دراو. بەبێ هیچ، پێنج سەرەکییەکە.",
    "en": "Example: <code>/usd BTC ETH</code> — up to 8 coins. With no input, the main five.",
    "kmr": "Mînak: <code>/usd BTC ETH</code> — heta 8 dirav. Bêyî tiştek, pêncên sereke.",
    "ar": "مثال: <code>/usd BTC ETH</code> — حتى 8 عملات. بدون إدخال، الخمس الرئيسية.",
}


def parse(arg):
    """The coins asked for, cleaned up; the main five when nothing was typed."""
    out, seen = [], set()
    for w in re.split(r"[\s,،]+", (arg or "").upper()):
        w = re.sub(r"^\$|/?USDT?$", "", w.strip())
        if re.fullmatch(r"[A-Z0-9]{1,12}", w) and w not in seen:
            seen.add(w)
            out.append(w)
        if len(out) >= MAX:
            break
    return out or list(DEFAULT)


def card(lang, arg=""):
    """The /usd answer: one line per coin, each from Bitstamp alone."""
    bases = parse(arg)
    lines, missing, reached = [], [], False
    for b in bases:
        row = _fetch(b)
        if row is None:
            missing.append(b)
            continue
        reached = True
        sign = "▲" if row["chg"] >= 0 else "▼"
        lines.append(f"<b>{b}</b>  {_fmt(row['c'])}  {sign} {abs(row['chg']):.2f}%"
                     f"\n<i>{_fmt(row['l'])} – {_fmt(row['h'])}</i>")
    if not lines and not reached:
        return pick(DOWN, lang)
    body = [pick(HEAD, lang), ""] + lines
    if missing:
        body += ["", pick(NONE, lang).format(x=", ".join(missing))]
    body += ["", pick(NOTE, lang), pick(USAGE, lang)]
    return "\n".join(body)
