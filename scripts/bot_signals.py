#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Signals of the indicators in the group, with a picture and an explanation (owner's request, 2026-12-24).
Author: Omid Dabbaghchi Mokri.

The signals come from the site's own closed engine on Omid's server (class Scan): his strategies that run on the site's
four timeframes (15m, 1h, 4h, 1d), on the ten coins. A TradingView alert (Cloudflare Worker entekhab-tv, GET /alerts) of
the same trade is the second road for the same signal: both carry one identity, so it is posted once, whichever is first.
Each new signal becomes one post in topic 33983 («تحلیل و ترید») of @Coin_Kurd_Group:

  * the picture is entekhab.net/market itself, opened in a headless browser with the indicator on it: exactly what the
    closed engine drew on Omid's own server, nothing added to the drawing. A strip above says which market and what
    happened, a strip below repeats the levels the indicator wrote on the chart.
  * the text says in plain Persian and Sorani what the short code of the alert means.
  * levels (entry, stop, targets) are read from the engine's drawing, and only when its own trade fits the alert (same
    code, same candle, same price). When it does not fit, the picture is the plain chart and no level is written.
  * parts of one position answer the first post of that position.
  * when the picture is not ready in PIC_WAIT seconds the text goes out alone and the picture is put on it later.

Only what the engine publishes is read (drawings and trades), never any code. Nothing old is sent: the first run writes
down its time and starts from there. Every sent alert is written to the ledger before the next one, so none goes twice.
New trades of the engine are limited (CAP), so the topic is never flooded; the exits of a posted trade always follow it.

Look without posting:  python scripts/bot_signals.py OUT_DIR [how many]
"""
import base64
import hashlib
import html
import io
import json
import logging
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import requests

log = logging.getLogger("signals")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FEED = os.environ.get("SIGNALS_FEED", "https://entekhab-tv.omid-mokri.workers.dev/alerts")
ENGINES = ("https://77-216-236-152.sslip.io/v1/", "https://sig.entekhab.net/v1/")
SITE = "https://entekhab.net"
BINANCE = ("https://data-api.binance.vision", "https://api.binance.com")
TOPIC = int(os.environ.get("SIGNALS_TOPIC", "33983"))
UA = {"User-Agent": "entekhab-bot/1.0 (+https://entekhab.net)"}
EVERY, PIC_WAIT, PIC_GIVEUP, LATEST = 15, 75, 6 * 3600, 6 * 3600
TEHRAN, ERBIL = timezone(timedelta(hours=3, minutes=30)), timezone(timedelta(hours=3))

COINS = {"BTC": ("بیت‌کوین", "بیتکۆین"), "ETH": ("اتریوم", "ئیتێریۆم"), "SOL": ("سولانا", "سۆلانا"), "BNB": ("بی‌ان‌بی", "بی ئێن بی"),
         "XRP": ("ریپل", "ڕیپڵ"), "ADA": ("کاردانو", "کاردانۆ"), "DOGE": ("دوج‌کوین", "دۆجکۆین"), "AVAX": ("آوالانچ", "ئاڤالانچ"),
         "LINK": ("چین‌لینک", "چەینلینک"), "TON": ("تون‌کوین", "تۆنکۆین"), "TRX": ("ترون", "ترۆن"), "HYPE": ("هایپرلیکویید", "هایپەرلیکوید"),
         "ZEC": ("زی‌کش", "زیکاش"), "XLM": ("استلار", "ستێلار"), "BCH": ("بیت‌کوین کش", "بیتکۆین کاش"), "LTC": ("لایت‌کوین", "لایتکۆین"), "NEAR": ("نیر", "نیەر"),
         "UNI": ("یونی‌سواپ", "یونیسواپ"), "HBAR": ("هدرا", "هێدێرا"), "ORDI": ("اوردی", "ئۆردی"), "INJ": ("اینجکتیو", "ئینجێکتیڤ"), "FX_XAUUSD": ("طلا", "زێڕ")}
# owner, 2026-12-26: gold, UNI, HBAR, ZEC, NEAR, HYPE, ORDI and INJ on the same timeframes as the others
GOLD = "FX_XAUUSD"                                          # the ounce in dollars; no exchange here trades it, so its candles come from the engine
MORE = (GOLD, "UNI", "HBAR", "ZEC", "NEAR", "HYPE", "ORDI", "INJ")
FAST = ("15m", "1h")                                        # on these the engine must have them on its own list («more» in deep.json, runner of 2026-12-26)
# the nine coins of the strategies, and the fifteen biggest coins for Eagle (CoinGecko by market value, 2026-12-25, without
# stable coins, tokens of gold or funds, and without LEO, XMR and WBT, which Binance does not trade)
NINE = ("BTC", "ETH", "SOL", "BNB", "XRP", "ADA", "DOGE", "AVAX", "LINK")
FIFTEEN = ("BTC", "ETH", "BNB", "XRP", "SOL", "TRX", "HYPE", "ZEC", "DOGE", "LINK", "ADA", "XLM", "BCH", "LTC", "NEAR")
quote = lambda s: "USD" if s == GOLD else "USDT"
pair = lambda s: "XAU/USD" if s == GOLD else f"{s}/USDT"
TFS = {"60": "1h", "240": "4h", "1D": "1d", "D": "1d", "15": "15m", "1h": "1h", "4h": "4h", "1d": "1d"}
TF_FA = {"15m": "۱۵ دقیقه", "1h": "۱ ساعته", "4h": "۴ ساعته", "1d": "روزانه", "1w": "هفتگی"}
TF_KU = {"15m": "١٥ خولەکی", "1h": "١ کاتژمێری", "4h": "٤ کاتژمێری", "1d": "ڕۆژانە", "1w": "هەفتانە"}
SEC = {"15m": 900, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800}
# the names an alert may carry -> the indicator's id on the engine
NAMES = {"روژ کردستان": "kurdistan-roj", "kurdistan roj": "kurdistan-roj"}
SHOWN = {"kurdistan-roj": ("روژ کردستان", "ڕۆژی کوردستان"), "kurdistan-roj-rsi": ("Kurdistan Roj RSI", "Kurdistan Roj RSI"),
         "kurdistan-omid-d-mokri": ("Kurdistan Omid D Mokri", "Kurdistan Omid D Mokri"),
         "kurdistani-mokri-strategy": ("کردستانی مکری استراتژی", "کوردستانی مکری ستراتیژی"), "kurdistan-eagle-v2": ("Kurdistan Eagle v2", "Kurdistan Eagle v2")}
# what the engine's scan follows: his strategies with a clear way in and out, on the site's own timeframes
RSI, MOKRI, OMID, ROJ = "kurdistan-roj-rsi", "kurdistani-mokri-strategy", "kurdistan-omid-d-mokri", "kurdistan-roj"
# Eagle (owner, 2026-12-25: the day and the week, fifteen coins) writes marks on the chart and gives no exit and no stop
EAGLE, MARKS, EAGLE_AGE = "kurdistan-eagle-v2", ("Buy", "Sell", "BK Buy", "BK Sell"), {"1d": 12 * 3600, "1w": 48 * 3600}
SCAN = {ROJ: ("1d", "4h", "1h", "15m"), MOKRI: ("1d", "4h", "1h", "15m"), RSI: ("1d", "4h", "1h", "15m")}
# Kurdistan Omid D Mokri is left out: the engine runs it on 1000 candles, and each new run gave other trades (19:07 UTC, 2026-12-24),
# so its signal could be one that TradingView, with its 20,000 candles, does not have. Back in when its run is as deep.
CLOSED = {MOKRI}                                            # its run holds closed candles only
AT_OPEN = {OMID}                                            # its orders fill at the open of the candle after the signal, the others' in or at the end of theirs
HEAD = {OMID: 0.33}                                         # the part of the picture's height its table takes at the top
WIDE = {MOKRI: 0.12, OMID: 0.45, ROJ: 0.52, RSI: 0.6, EAGLE: 0.5}                             # room for the indicator's own table, as a share of the candles shown; Mokri Strategy has its panel beside the chart since 2026-12-26
# Not followed on gold, each held against TradingView (OANDA:XAUUSD) on 2026-12-26: Mokri Strategy (282 trades there on 1 hour, none
# here), Roj RSI on 4 hours (our history is 500 candles, other trend lines), and the day and the week (their candles begin at 22:00
# there and at midnight here). Roj on 15m and 4h and Roj RSI on 15m and 1h had the same trades.
OFF = {(i, GOLD, tf) for i, tfs in ((MOKRI, ("15m", "1h", "4h", "1d")), (RSI, ("4h", "1d")), (ROJ, ("1d",)), (EAGLE, ("1d", "1w"))) for tf in tfs}
REST = 610                                                  # the engine runs one market at most once in ten minutes
CAP = {"day": 24, "15m": 9, "hour": 6}                      # new trades from the engine in 24 hours, of them on 15m, in one hour
ECODE = re.compile(r"^(?:MK|R)?[LS](x|X|a|b|c|h|r)?$")
STEP = re.compile(r"^T\d+$")                                # Mokri Strategy's step entries («➕1 4h»): trades of their own, each with its own stop
# exits that happen the moment the price touches a level; every other exit waits for its candle to close
TOUCH = re.compile(r"TP|SL|BE|Stop|stop|trail|Trail|Lock|RF|1\.5R")
CODE = re.compile(r"^(MK)?([LS])(x|a|b|c|h|r)?$")


def esc(x):
    return html.escape(str(x), quote=False)


def fa(x):
    return str(x).translate(str.maketrans("0123456789.%", "۰۱۲۳۴۵۶۷۸۹٫٪"))


def ku(x):
    return str(x).translate(str.maketrans("0123456789.", "٠١٢٣٤٥٦٧٨٩."))


def num(v):
    """a price as the exchange writes it: about five significant digits, no needless zeros"""
    v = float(v)
    d = 2 if v >= 1000 else 3 if v >= 10 else 4 if v >= 0.1 else 6
    s = f"{v:.{d}f}"
    s = s.rstrip("0").rstrip(".") if "." in s and v < 1000 else s
    return f"{v:,.2f}" if v >= 1000 else s


def key_of(a):
    return hashlib.sha1("|".join(str(a.get(k)) for k in ("at", "symbol", "tf", "side", "price", "text")).encode()).hexdigest()[:16]


# --------------------------------------------------------------- the alert
def read(a):
    """one stored alert -> what it says, or None when it is not a signal we can stand behind"""
    m = re.match(r"^([A-Z0-9]{2,12}?)(USDT|USD)(\.P)?$", str(a.get("symbol") or ""))
    tf, side, price = TFS.get(str(a.get("tf"))), str(a.get("side") or "").lower(), a.get("price")
    if not m or m.group(1) not in COINS or tf not in TF_FA or side not in ("buy", "sell"):
        return None
    if not isinstance(price, (int, float)) or not price > 0 or not isinstance(a.get("at"), (int, float)):
        return None
    name, _, code = (str(a.get("text") or "")).partition("|")
    name, code = name.strip(), code.strip()
    ind = NAMES.get(name) or NAMES.get(name.lower())
    c = CODE.match(code)
    x = {"id": key_of(a), "at": a["at"] / 1000, "sym": m.group(1), "quote": m.group(2), "tf": tf, "side": side, "price": float(price),
         "ind": ind, "code": code if c else "", "part": "", "kind": "", "dir": "", "mk": False}
    if c:
        x["mk"], x["dir"], x["part"] = bool(c.group(1)), "long" if c.group(2) == "L" else "short", c.group(3) or ""
        x["kind"] = "exit" if x["part"] else "entry"
        if (x["kind"] == "entry") != ((x["dir"] == "long") == (side == "buy")):
            return None                                   # the code and the side contradict each other
    elif code.startswith("Close "):                        # TradingView's own name for an exit without a code
        x["kind"], x["dir"] = "exit", "long" if side == "sell" else "short"
    return x


def cid(t):
    """the entry's code; the steps are counted from the first candle of the run (T84), so their name is the note on them"""
    return f"T {t.get('ec')}" if STEP.match(str(t["ei"])) else t["ei"]


def eid(ind, sym, tf, t, out=False):
    """one name for one event of the engine, the same whoever saw it first"""
    return f"{ind}|{sym}|{tf}|{cid(t)}|{t['et']}" + (f"|{re.sub('T[0-9]+$', 'T', str(t.get('xi')))}|{t['xt']}" if out else "")


def start_of(now, tf):
    """the open of the candle that runs now; weeks begin on Monday"""
    sec, off = SEC[tf], 345600 if tf == "1w" else 0
    return int((now - off) // sec * sec + off)


def bar_of(now, tf, sc):
    """the same for a market whose 4-hour candles do not begin at midnight (gold: 22:00 UTC, 21:00 in summer) and that has pauses:
    the newest candle there is, counted on from it"""
    sec, t = SEC[tf], times(sc["x"])
    past = [q for q in t if q <= now]
    return past[-1] if past and now < past[-1] + sec else int(t[-1] + (now - t[-1]) // sec * sec) if now >= t[-1] else start_of(now, tf)


def marks(sym, tf, sc, now):
    """Eagle's «Buy» and «Sell» marks on closed candles, one event for a candle and a side; only from a run that began after that candle had closed"""
    t, sec, o = times(sc["x"]), SEC[tf], {}
    for p in sc.get("p") or []:
        n = next((q for q in (p.get("tx"), p.get("t")) if q in MARKS), None)
        v = p.get("v") or []
        if p.get("k") != "s" or not n:
            continue
        for i in range(max(0, len(t) - 6), min(len(t), len(v))):
            if v[i] in (None, False, 0) or t[i] + sec > min(now, t[-1]):
                continue
            up = n.endswith("Buy")
            i_ = f"{EAGLE}|{sym}|{tf}|{'B' if up else 'S'}|{t[i]}"
            x = o.setdefault(i_, {"id": i_, "ent": i_, "sym": sym, "quote": quote(sym), "tf": tf, "ind": EAGLE, "dir": "long" if up else "short", "mk": False, "at": t[i] + sec, "bar": t[i],
                                  "side": "buy" if up else "sell", "price": None, "code": "", "part": "", "kind": "entry", "marks": []})
            x["marks"].append(n)
    return sorted(o.values(), key=lambda x: (x["at"], x["id"]))


def events(ind, sym, tf, sc, now):
    """the engine's trades -> entries of closed candles and exits, in the shape of read()"""
    if ind == EAGLE:
        return marks(sym, tf, sc, now)
    sec, o, gone = SEC[tf], {}, set()
    for t in sc.get("TR") or []:
        up, ei = t.get("q", 0) > 0, str(t.get("ei") or "")
        step = ind == MOKRI and bool(STEP.match(ei))
        if not t.get("q") or not (step or ECODE.match(ei) and (ei[-1] == "L") == up) or not t.get("ep"):
            continue
        x = {"sym": sym, "quote": quote(sym), "tf": tf, "ind": ind, "dir": "long" if up else "short", "mk": ei.startswith("MK"), "ent": eid(ind, sym, tf, t)}
        late = 0 if ind in AT_OPEN else sec                 # an order that fills at the open of a candle was settled by the close before it
        if t["et"] + late <= now:
            o.setdefault(x["ent"], dict(x, id=x["ent"], at=t["et"] + late, bar=t["et"], side="buy" if up else "sell", price=float(t["ep"]), code="" if step else ei, part="", kind="entry"))
        if t.get("xt") and t.get("xp"):
            same = (cid(t), t["et"], t["xt"], t["xp"], t.get("xc"))
            if same in gone:
                continue                                    # two parts that left together at one price are one exit
            gone.add(same)
            xi, hit = str(t.get("xi") or ""), bool(TOUCH.search(str(t.get("xc") or "")))
            at = min(now, t["xt"] + sec) if hit else t["xt"] + late
            if at <= now:
                m, i = ECODE.match(xi), eid(ind, sym, tf, t, True)
                o.setdefault(i, dict(x, id=i, at=at, side="sell" if up else "buy", price=float(t["xp"]), code=xi if m else "",
                                     part=(m.group(1) or "x").lower() if m else "", kind="exit", bar=t["xt"]))
    return sorted(o.values(), key=lambda x: (x["at"], x["kind"] == "exit", x["id"]))


def fits_candle(x):
    """a trade of the engine against Binance's own candle: the price was really there; None when Binance does not answer"""
    t = x["bar"]
    if x["sym"] == GOLD:
        return fits_gold(x)
    for b in BINANCE:
        try:
            r = requests.get(b + "/api/v3/klines", params={"symbol": x["sym"] + "USDT", "interval": x["tf"], "startTime": int(t) * 1000, "limit": 1}, headers=UA, timeout=15)
            if r.ok and r.json():
                k = r.json()[0]
                if x["ind"] == EAGLE:                       # a mark has no price of its own: the close of its candle
                    x["price"] = float(k[4])
                    return int(k[0]) == int(t) * 1000 and int(k[6]) < time.time() * 1000
                if x["kind"] == "entry" and x["ind"] in (ROJ, OMID):
                    return int(k[0]) == int(t) * 1000 and near(float(k[1 if x["ind"] in AT_OPEN else 4]), x["price"], 0.002)
                return int(k[0]) == int(t) * 1000 and float(k[3]) * 0.998 <= x["price"] <= float(k[2]) * 1.002
        except Exception as ex:
            log.info("binance: %s", ex)
    return None


def fits_gold(x):
    """the same for gold, on the candles the engine itself reads; a candle that never moved (a lone quote while the market is shut) carries no signal"""
    try:
        r = requests.get(ENGINES[0] + "candles", params={"s": GOLD, "tf": x["tf"]}, headers=dict(UA, origin=SITE), timeout=20)
        k = next((k for k in r.json().get("k") or [] if int(k[0]) == int(x["bar"]) * 1000), None) if r.ok else None
        if not k:
            return None
        if not float(k[2]) > float(k[3]):
            return False
        if x["ind"] == EAGLE:
            x["price"] = float(k[4])
            return int(k[6]) < time.time() * 1000
        if x["kind"] == "entry" and x["ind"] in (ROJ, OMID):
            return near(float(k[1 if x["ind"] in AT_OPEN else 4]), x["price"], 0.0005)
        return float(k[3]) * 0.9995 <= x["price"] <= float(k[2]) * 1.0005
    except Exception as ex:
        log.info("gold's candles: %s", str(ex)[:120])
    return None


def family(x):
    return ("MK" if x["mk"] else "") + ("L" if x["dir"] == "long" else "S")


def fits_market(x):
    """the alert's price against Binance's own candles of that minute; None when Binance does not answer"""
    if x["quote"] != "USDT":
        return True
    t = int(x["at"] // 60 * 60)
    for b in BINANCE:
        try:
            r = requests.get(b + "/api/v3/klines", params={"symbol": x["sym"] + "USDT", "interval": "5m", "startTime": (t - 900) * 1000,
                                                            "limit": 5}, headers=UA, timeout=15)
            if r.ok and r.json():
                k = r.json()
                lo, hi = min(float(q[3]) for q in k), max(float(q[2]) for q in k)
                return lo * 0.985 <= x["price"] <= hi * 1.015
        except Exception as ex:
            log.info("binance: %s", ex)
    return None


# --------------------------------------------------------------- the engine's drawing
def times(x):
    t = [x[0]]
    for d in x[2:]:
        t.append(t[-1] + d * x[1])
    return t


def scene(ind, sym, tf, tag=None):
    """what the engine drew last. The reader does not call itself the site: the site's reading of a chart asks for a new long run,
    and that kept the server busy with runs nobody needed. tag: of the picture held already; the same one again is just True"""
    for base in ENGINES:
        try:
            r = requests.get(base + "scene/" + ind, params={"s": sym, "tf": tf}, headers=dict(UA, **({"if-none-match": tag} if tag else {})), timeout=40)
            if tag and r.status_code == 304:
                return True
            j = r.json() if r.ok else {}
            if j.get("v") == 3 and isinstance(j.get("x"), list) and len(j["x"]) > 50:
                j["etag"] = r.headers.get("etag")
                return j
        except Exception as ex:
            log.info("engine %s: %s", base[8:30], str(ex)[:120])
    return None


def shut_run(sc, tf):
    """was this picture worked out on closed candles only? Its tag begins with the second it was made («s1798318925-49244»): the
    last candle had closed by then. Since 2026-12-25 Roj and Roj RSI are too, from 1 hour up, so a trade on its last candle is settled"""
    m = re.match(r'(?:W/)?"?s(\d{9,11})-', str(sc.get("etag") or ""))
    return bool(m) and int(m.group(1)) >= times(sc["x"])[-1] + SEC[tf]


def near(a, b, tol=0.004):
    return bool(a) and bool(b) and abs(a / b - 1) <= tol


def match(x, sc):
    """the engine's own trade behind this alert: same code, same candle, same price"""
    sec, best = SEC[x["tf"]], None
    if x["ind"] == EAGLE:                                   # the mark must still stand on that candle
        q = next((q for q in marks(x["sym"], x["tf"], sc, time.time()) if q["id"] == x["id"]), None)
        return {"et": x["bar"], "ei": q["marks"], "ep": x["price"], "q": 1 if x["dir"] == "long" else -1} if q else None
    if x.get("ent"):                                        # it came from the engine: the very same trade, or none
        out = x["kind"] == "exit"
        return next((t for t in sc.get("TR") or [] if t.get("q") and (t.get("xt") or not out) and eid(x["ind"], x["sym"], x["tf"], t, out) == x["id"]), None)
    for t in sc.get("TR") or []:
        if t.get("q", 0) > 0 and x["dir"] == "short" or t.get("q", 0) < 0 and x["dir"] == "long":
            continue
        if x["kind"] == "entry":                           # filled at the close of its candle, so one candle later
            if t.get("ei") == x["code"] and -sec <= x["at"] - (t["et"] + sec) <= 1.5 * sec and near(t.get("ep"), x["price"]):
                best = t
        elif t.get("xt"):
            same = t.get("xi") == x["code"] if x["code"] else str(t.get("xi") or "").startswith("Close ")
            if same and -60 <= x["at"] - t["xt"] <= 2.2 * sec and near(t.get("xp"), x["price"]):
                best = t
    return best


def moved_target(tr, sc):
    """Roj's pattern engine measures its targets anew after a pullback and says so on the chart («↺ PB» after this very break). Gives the
    target that was reached, as the chart writes it («✓ TP2 …»), only when nothing newer broke since and the exit price really is past it"""
    m = re.search(r"TP(\d)", str((tr or {}).get("xc") or ""))
    if not m or not tr.get("xt"):
        return None
    L = [(q.get("x") or 0, re.sub("[\u200e\u200f\u2066-\u2069]", "", str(q.get("tx") or "")).strip()) for q in (sc or {}).get("L") or []]
    if not any(x == tr["et"] and "شکست" in tx for x, tx in L) or any(tr["et"] < x <= tr["xt"] and re.match(r"^[▲▼] \S", tx) and "شکست" in tx for x, tx in L):
        return None
    if not any(tr["et"] <= x <= tr["xt"] and tx.startswith("↺ PB") for x, tx in L):
        return None
    v = [float(g.group(1)) for _, tx in L for g in [re.match(rf"^✓ TP{m.group(1)}\s+([\d.]*\d)", tx)] if g]
    up = tr["q"] > 0
    return v[0] if len(v) == 1 and near(v[0], tr["xp"], 0.02) and (tr["xp"] >= v[0] * (1 - 5e-4) if up else tr["xp"] <= v[0] * (1 + 5e-4)) else None


def written(e, sc, et=0, sec=0):
    """the names an indicator writes at the right of its levels, only when its entry line is this very trade's:
    «📍 / 🚦 / ▲» at the entry, then «💰 TP3 …», «💯2», «🛑 …» on the same candle; the place of the name is the level. A pattern's «📍» is the edge that broke,
    a little beside the fill: it counts when its flat line begins with this very trade"""
    L = [(q.get("x"), q.get("y"), re.sub("[\u200e\u200f\u2066-\u2069]", "", str(q.get("tx") or "")).strip()) for q in sc.get("L") or []]
    o = {"tps": [], "stop": None, "now": None}
    own = lambda y: near(y, e, 0.012) and any(g["y1"] == g.get("y2") and near(g["y1"], y, 1e-5) and -2 * sec <= g["x1"] - et <= 2 * sec for g in sc.get("G") or [])
    at = next((x for x, y, tx in reversed(L) if y and (near(y, e, 4e-4) or sec and tx == "📍" and own(y)) and re.match(r"^(📍$|🚦 [+−-]|[▲▼] [\d,.]+)", tx)), None)
    if at is None:
        return o
    up = None
    tps = {}
    for x, y, tx in L:
        m = re.match(r"^(?:💰|💯|🎯|✓) ?(?:TP)?(\d)?(?: |$)", tx)
        if x == at and y and m:
            tps[int(m.group(1) or 1)] = float(y)
        if x == at and y and re.match(r"^(🛑|⛔)", tx):
            o["stop"] = o["now"] = float(y)
        if x == at and y and tx.startswith("💵 "):
            o["now"] = float(y)
    v = [tps[i] for i in sorted(tps)]
    up = v[0] > e if v else None
    if v and (sorted(tps) != list(range(1, len(v) + 1)) or any((q > e) != up for q in v) or v != sorted(v, reverse=not up)):
        return {"tps": [], "stop": None, "now": None}
    o["tps"] = v[:4]
    return o


def from_table(e, up, sc):
    """stop and way out of the open position from the strategy's own table, only when the table speaks of this very trade:
    «▼ @ 0.04930» with «RSI ↩ 45 · 0.05037» (Roj RSI), or «▼ فروش باز …» with «🛑 1.23 · 💰 TP1 …» (Mokri Strategy)"""
    o = {"stop": None, "now": None, "rsi": None}
    num_ = lambda q: float(q.replace(",", ""))
    for t in sc.get("T") or []:
        c = [re.sub("[\u200e\u200f\u2066-\u2069]", "", str(q.get("tx") or "")).strip() for q in t.get("cells") or []]
        en = next((m for m in (re.match(r"^([▲▼]) @ ([\d.,]+)$", q) for q in c) if m), None)
        if en and (en.group(1) == "▲") == up and near(num_(en.group(2)), e, 0.001) and "TP · SL" in c:
            cell = c[c.index("TP · SL") - 1]
            m = re.search(r"· ([\d.,]*\d)$", cell)
            v = num_(m.group(1)) if m else None
            if v and abs(v / e - 1) < 0.5:
                o["now"] = v
                o["stop"] = v if (v < e) == up else None
            m = re.match(r"^RSI ↩ (\d+)", cell)
            o["rsi"] = int(m.group(1)) if m else None
        i = next((i for i, q in enumerate(c) if re.match(r"^%s (خرید|فروش) باز" % ("▲" if up else "▼"), q)), None)
        if i is not None and i + 1 < len(c):
            m = re.match(r"^(🛑|⛔|💵|🔒) ?([\d.,]*\d)", c[i + 1])
            v = num_(m.group(2)) if m else None
            if v and abs(v / e - 1) < 0.5:
                o["now"] = v
                o["stop"] = v if m.group(1) in "🛑⛔" and (v < e) == up else None
    return o


def levels(x, tr, sc):
    """entry, stop and targets of that trade as the indicator drew and wrote them; what it did not write stays out"""
    up, e = x["dir"] == "long", tr["ep"]
    o = {"entry": e, "stop": None, "tps": [], "now": None}
    if x["ind"] == EAGLE:
        return dict(o, rr=None)
    if x["ind"] != ROJ:                                    # the others write the levels of the last trade beside the chart
        o.update(written(e, sc, tr["et"], SEC[x["tf"]]))
        # its table speaks of the main position, never of a step
        tab = {} if STEP.match(str(tr["ei"])) else from_table(e, up, sc)                         # its own table says the stop in words, also where a label is missing
        o.update({k: v for k, v in tab.items() if v})
    elif not x["mk"]:                                        # flat lines that start at the entry candle: stop and targets
        ys = [g["y1"] for g in sc.get("G") or [] if g.get("x1") == tr["et"] and g.get("y1") == g.get("y2") and g.get("x2", 0) > tr["et"]]
        win = sorted({y for y in ys if (y > e) == up and not near(y, e, 1e-5)}, reverse=not up)
        lose = [y for y in ys if (y < e) == up and not near(y, e, 1e-5)]
        o["tps"], o["stop"] = win[:2], lose[0] if len(set(lose)) == 1 else None
    else:                                                  # the pattern engine writes its ladder: «پایه», TP1, TP2 …
        base, tps, top = None, {}, 9
        for t in sc.get("T") or []:
            c = [str(q.get("tx") or "") for q in t.get("cells") or []]
            if "حداکثر هدف" in c:
                m = re.search(r"TP(\d)", c[c.index("حداکثر هدف") + 1] if c.index("حداکثر هدف") + 1 < len(c) else "")
                top = int(m.group(1)) if m else 9
        for q in sc.get("L") or []:
            tx = str(q.get("tx") or "")
            m = re.match(r"^پایه\s+([\d.]+)$", tx)
            base = float(m.group(1)) if m else base
            m = re.match(r"^(?:✓ )?TP(\d)\s+([\d.]+)", tx)
            if m and "مشروط" not in tx:
                tps[int(m.group(1))] = float(m.group(2))
        # the ladder on the chart belongs to the newest pattern: it is this trade's only when its base line starts with it
        own = base and any(near(g["y1"], base, 1e-3) and g["y1"] == g.get("y2") and 0 <= g["x1"] - tr["et"] <= 20 * SEC[x["tf"]]
                           for g in sc.get("G") or [])
        if own and near(base, e, 0.012):
            o["tps"] = [tps[i] for i in sorted(tps) if i <= top and (tps[i] > e) == up][:4]
    # the stop as it stands now, from the strip under the chart, only while this same position is open
    op = [t for t in sc.get("TR") or [] if not t.get("xt") and t["et"] == tr["et"] and t["ei"] == tr["ei"]]
    if op and x["ind"] == ROJ and not x["mk"]:
        for t in sc.get("T") or []:
            c = [str(q.get("tx") or "") for q in t.get("cells") or []]
            en = next((re.search(r"@ ([\d.]+)", q) for q in c if re.search(r"(خرید|فروش) @ ", q)), None)
            st = next((re.match(r"^⛔ ([\d.]+)$", q) for q in c if q.startswith("⛔")), None)
            if en and st and near(float(en.group(1)), e, 0.001):
                o["now"] = float(st.group(1))
    legs = [t for t in sc.get("TR") or [] if t["et"] == tr["et"] and t["ei"] == tr["ei"]]
    total = sum(abs(t["q"]) for t in legs)
    if x["kind"] == "exit" and total:
        with_it = [t for t in legs if t.get("xt") == tr["xt"] and t.get("xp") == tr.get("xp") and t.get("xc") == tr.get("xc")]
        o["share"] = round(100 * sum(abs(t["q"]) for t in with_it) / total)
        o["left"] = round(100 * sum(abs(t["q"]) for t in legs if t not in with_it and (not t.get("xt") or t["xt"] > tr["xt"] or
                                    (t["xt"] == tr["xt"] and str(t.get("xi")) > str(tr.get("xi"))))) / total)
    if x["kind"] == "exit" and not o.get("left") or not op:
        o["now"] = None
    if x["kind"] == "exit" and x["ind"] == ROJ:
        o["anew"] = moved_target(tr, sc)
    o["rr"] = abs(o["tps"][-1] - e) / abs(e - o["stop"]) if o["tps"] and o["stop"] else None
    return o


# --------------------------------------------------------------- the words
def why_in(x, tr):
    """why the indicator went in, from the short note on its own trade («▲ style 13T», «▼ △ Z4», «▲ ▱ tunnel»)"""
    up, ec = x["dir"] == "long", str((tr or {}).get("ec") or "")
    m = re.search(r"RSI (\d+)", ec)
    if m:
        return (f"RSI از سطح {fa(m.group(1))} به {'بالا' if up else 'پایین'} رد شد.", f"RSI لە ئاستی {ku(m.group(1))} بەرەو {'سەرەوە' if up else 'خوارەوە'} تێپەڕی.")
    m = re.match(r"^➕ ?(\d+) (4h|1D)$", ec)
    if x["ind"] == MOKRI and m:
        n, t = m.group(1), {"4h": "4h", "1D": "1d"}[m.group(2)]
        return (f"مکری استراتژی پله‌ی {fa(n)} {'خرید' if up else 'فروش'} رو روی سطح {TF_FA[t]} برداشت؛ یعنی ورود مرحله‌ای.", f"ستراتیژییەکە پلەی {ku(n)}ی {'کڕین' if up else 'فرۆشتن'}ی لەسەر ئاستی {TF_KU[t]} کردەوە.")
    if x["ind"] == MOKRI:
        m = re.search(r"(\d+)([mhDW])\b", ec)
        t = {"15m": "15m", "1h": "1h", "4h": "4h", "1D": "1d"}.get(m.group(0)) if m else None
        of, ok = (f" تایم‌فریم {TF_FA[t]}", f"ی تایمفرەیمی {TF_KU[t]}") if t else ("", "")
        return (f"کندل {'بالای' if up else 'زیر'} سطح{of} بسته شد؛ یعنی {'سقف' if up else 'کف'} شکست.", f"مۆمەکە لە {'سەرووی' if up else 'خوارووی'} ئاست{ok} داخرا.")
    if not x["mk"]:
        m = re.search(r"(\d+)T\b", ec)
        n = int(m.group(1)) if m else 0
        f = (f"قیمت {fa(n)} بار به یه خط روند خورده بود و این بار کندل " if n else "کندل ") + \
            ("بالای خط بسته شد؛ یعنی سقف شکست." if up else "زیر خط بسته شد؛ یعنی کف شکست.")
        k = (f"نرخ {ku(n)} جار بەر هێڵی ڕەوت کەوتبوو و ئەم جارە مۆمەکە " if n else "مۆمەکە ") + \
            ("لە سەرووی هێڵەکە داخرا." if up else "لە خوارووی هێڵەکە داخرا.")
        return f, k
    shape = ("تونل", "تونێل") if "▱" in ec or "tunnel" in ec else ("مثلث", "سێگۆشە") if "△" in ec else ("کنج", "گوێزە") if "◭" in ec else ("الگو", "نەخشە")
    z = re.search(r"Z(\d)", ec)
    f = f"قیمت از {'بالای' if up else 'پایین'} {shape[0]} بیرون زد" + (f"، توی ناحیه‌ی {fa(z.group(1))} الگو." if z else ".")
    k = f"نرخ لە {'سەرەوەی' if up else 'خوارەوەی'} {shape[1]} هاتە دەرەوە" + (f"، لە ناوچەی {ku(z.group(1))}." if z else ".")
    return f, k


WHY_OUT = [  # the note on the engine's exit -> plain words (order matters)
    (r"^(?:💵 )?TP2 · RF$", "قیمت به هدف دوم رسید؛ نصف معامله بسته شد و بقیه‌ش بی‌ریسک ادامه داره.", "نرخ گەیشتە ئامانجی دووەم؛ نیوەی مامەڵەکە داخرا."),
    (r"^(?:(?:💯|💰|🎯) ?)?TP(\d)?(?: ?🎯)?$", "قیمت به هدف {n} رسید.", "نرخ گەیشتە ئامانجی {n}."),
    (r"^(?:🛑 )?(?:hard SL|SL|Stop)$", "قیمت به حد ضرر رسید.", "نرخ گەیشتە وەستاندنی زیان."),
    (r"^BE$", "قیمت به نقطه‌ی ورود برگشت و معامله سر‌به‌سر بسته شد.", "نرخ گەڕایەوە بۆ خاڵی چوونەژوورەوە."),
    (r"BE/trail$", "قیمت برگشت و به حد ضررِ جابه‌جاشده خورد.", "نرخ گەڕایەوە و بەر وەستاندنی زیانی گوێزراوە کەوت."),
    (r"RSI ↩ (\d+)", "RSI به سطح {v} برگشت.", "RSI گەڕایەوە بۆ ئاستی {w}."),
    (r"trend line ✕", "خط روند شکست.", "هێڵی ڕەوت شکا."),
    (r"پایان عمر معامله", "زمان معامله تموم شد.", "کاتی مامەڵەکە تەواو بوو."),
    (r"🔒 Lock", "قیمت برگشت و به حد ضررِ قفل‌شده روی سود خورد.", "نرخ گەڕایەوە و بەر وەستاندنی زیانی قوفڵکراو لەسەر قازانج کەوت."),
    (r"^💵 RF$", "قیمت برگشت و به حد ضررِ بی‌ریسک خورد.", "نرخ گەڕایەوە و بەر وەستاندنی زیانی بێ مەترسی کەوت."),
    (r"runner trail$|💰 Trail$", "قیمت به حد ضرر متحرک خورد.", "نرخ بەر وەستاندنی زیانی جووڵاو کەوت."),
    (r"edge stop$", "قیمت از لبه‌ی روبه‌روی الگو رد شد و حد ضرر خورد.", "نرخ لە لێواری بەرامبەری نەخشەکە تێپەڕی و مامەڵەکە داخرا."),
    (r"خروج زیر TP1", "قیمت بعد از هدف‌ها دوباره به پشت هدف اول برگشت.", "نرخ دوای ئامانجەکان گەڕایەوە پشت ئامانجی یەکەم."),
    (r"شکست ناموفق", "شکست ناموفق بود و قیمت برگشت.", "شکانەکە سەرکەوتوو نەبوو و نرخ گەڕایەوە."),
]
ORD_FA, ORD_KU = {"1": "اول", "2": "دوم", "3": "سوم", "4": "چهارم"}, {"1": "یەکەم", "2": "دووەم", "3": "سێیەم", "4": "چوارەم"}


def why_out(tr):
    xc = str((tr or {}).get("xc") or "")
    for rx, f, k in WHY_OUT:
        m = re.search(rx, xc)
        if m:
            n = m.group(1) if m.groups() and m.group(1) else ""
            return re.sub(" +", " ", f.format(n=ORD_FA.get(n, ""), v=fa(n))).replace(" .", "."), re.sub(" +", " ", k.format(n=ORD_KU.get(n, ""), w=ku(n))).replace(" .", ".")
    return "", ""


def code_means(x):
    if not x["code"]:
        return ""
    d, how = ("خرید" if x["dir"] == "long" else "فروش"), ("شکست الگو" if x["mk"] else "RSI" if x["code"][0] == "R" else "شکست سطح" if x["ind"] == MOKRI else "شکست خط روند")
    if x["kind"] == "entry":
        return f"{x['code']} یعنی ورود به {d} با {how}."
    p = {"x": "خروج از", "a": "خروج بخش اول", "b": "خروج بخش دوم", "c": "خروج بخش آخر", "h": "خروج نصف اول", "r": "خروج نصف باقی‌مونده‌ی"}[x["part"]]
    return f"{x['code']} یعنی {p} {d}ی که با {how} باز شده بود." if x["part"] in "xr" else f"{x['code']} یعنی {p} از {d}ی که با {how} باز شده بود."


def head(x):
    d = "خرید" if x["dir"] == "long" else "فروش" if x["dir"] else ("خرید" if x["side"] == "buy" else "فروش")
    k = "کڕین" if d == "خرید" else "فرۆشتن"
    return (f"خروج از {d}", f"دەرچوون لە {k}") if x["kind"] == "exit" else (d, k)


def live(x):
    return f"#ours={x['ind']}&amp;s={x['sym']}&amp;tf={x['tf']}" if x["ind"] else ""


def pct(x, entry):
    v = (x["price"] / entry - 1) * 100 * (1 if x["dir"] == "long" else -1)
    return v


def price_now(sym):
    if sym == GOLD:
        return None                                         # no exchange here trades the ounce
    for b in BINANCE:
        try:
            r = requests.get(b + "/api/v3/ticker/price", params={"symbol": sym + "USDT"}, headers=UA, timeout=10)
            if r.ok:
                return float(r.json()["price"])
        except Exception as ex:
            log.info("binance: %s", ex)
    return None


RLM, LATIN = "\u200f", re.compile(r"(<[^>]*>|&#?\w+;)|([A-Za-z][A-Za-z0-9./%_+-]*(?: +[A-Za-z][A-Za-z0-9./%_+-]*)*)")


def rtl(text):
    """every line reads from the right, whatever it begins with: Telegram gives each line the direction of its first letter, so a
    line that begins with «RSI» turned round, and a number after a Latin word went to its other side. A right-to-left mark opens each
    line and stands on both sides of every Latin word; it has no width"""
    fix = lambda m: m.group(0) if m.group(1) else RLM + m.group(0) + RLM
    return "\n".join(RLM + LATIN.sub(fix, q) if q.strip() else q for q in text.split("\n"))


def words(x, tr=None, lv=None, entry=None, cur=None):
    """the caption (Persian, then a short Sorani part); every line rests on the alert or on the engine's own trade"""
    P = pair(x["sym"]) if x["sym"] == GOLD else f"{x['sym']}/{x['quote']}"
    h, hk = head(x)
    t = datetime.fromtimestamp(x["at"], timezone.utc)
    ico = ("🎯" if tr and re.search("🎯|💯|💰", str(tr.get("xc"))) else "🏁") if x["kind"] == "exit" else "🟢" if x["dir"] == "long" or x["side"] == "buy" else "🔴"
    n_fa, n_ku = SHOWN.get(x["ind"], ("اندیکاتور کوین کورد", "ئیندیکاتۆری Coin_Kurd"))
    L = [f"{ico} <b>{h} {COINS[x['sym']][0]}</b> · <code>{P}</code> · {TF_FA[x['tf']]}",
         f"💵 قیمت: <b>{num(x['price'])}</b>  🕐 {fa(t.astimezone(TEHRAN).strftime('%H:%M'))} تهران · {fa(t.astimezone(ERBIL).strftime('%H:%M'))} هولیر", *([f"⏱ قیمت همین الان: <b>{num(cur)}</b>"] if cur and not near(cur, x["price"]) else []), ""]
    K = [f"☀️ <b>{hk}ی {COINS[x['sym']][1]}</b> · {TF_KU[x['tf']]} · نرخ {num(x['price'])}"]
    if x["ind"] == EAGLE:
        up, m = x["dir"] == "long", " و ".join(f"«{q}»" for q in x["marks"])
        L.append(f"{'📈' if up else '📉'} <b>چرا؟</b> ایگل {'زیر' if up else 'بالای'} کندل {TF_FA[x['tf']]} که تازه بسته شد علامت {m} گذاشت.")
        L.append("🛑 حد ضرر و خروج: ایگل فقط جهت رو علامت می‌زنه و برای حد ضرر و خروج عددی نمیده.")
        K.append(f"ئیگڵ {'لە ژێر' if up else 'لە سەرووی'} مۆمی {TF_KU[x['tf']]}ی داخراو نیشانەی {' و '.join(f'«{q}»' for q in x['marks'])}ی دانا.")
        K.append("ئیگڵ تەنها ئاراستەکە نیشان دەدات؛ ژمارە بۆ وەستاندنی زیان و دەرچوون نادات.")
    elif x["kind"] == "entry":
        f, k = why_in(x, tr)
        L.append(f"📈 <b>چرا؟</b> {f}" if x["dir"] == "long" else f"📉 <b>چرا؟</b> {f}")
        K.append(k)
        if lv and lv["tps"]:
            L.append("🎯 هدف‌ها: " + " · ".join(f"<b>{num(v)}</b>" for v in lv["tps"]))
        if lv and lv.get("rsi"):
            L.append(f"🎯 خروج: وقتی RSI به {fa(lv['rsi'])} برگرده." if not lv["tps"] else f"🎯 یا وقتی RSI به {fa(lv['rsi'])} برگرده.")
            K.append(f"دەرچوون: کاتێک RSI دەگەڕێتەوە بۆ {ku(lv['rsi'])}.")
        if lv and lv["stop"]:
            L.append(f"🛑 حد ضرر: <b>{num(lv['stop'])}</b>")
            if lv["rr"]:
                L.append(f"⚖️ سود تا هدف آخر {fa(f'{lv['rr']:.1f}')} برابر ضرر احتمالیه.")
            L.append(f"❌ اگه قیمت به {num(lv['stop'])} برسه، سیگنال باطله.")
        elif x["mk"]:
            L.append("🛑 حد ضرر: اندیکاتور براش عدد ننوشته؛ اگه قیمت از لبه‌ی روبه‌روی الگو رد بشه، سیگنال باطله.")
            K.append("وەستاندنی زیان: ئیندیکاتۆرەکە ژمارەی بۆ نەنووسیوە؛ لێواری بەرامبەری نەخشەکە سنوورەکەیە.")
        elif lv:
            L.append("🛑 حد ضرر: عددی نبود که با اطمینان بنویسم؛ روی خود چارت نگاه کن.")
            K.append("وەستاندنی زیان: ژمارەیەکی دڵنیا نەبوو؛ لەسەر چارتەکە سەیری بکە.")
        if lv and (lv["tps"] or lv["stop"]):
            K.append(" · ".join(([f"ئامانج: {' · '.join(num(v) for v in lv['tps'])}"] if lv["tps"] else []) +
                                ([f"وەستاندنی زیان: {num(lv['stop'])}"] if lv["stop"] else [])))
    elif x["kind"] == "exit":
        L.append(f"ℹ️ این «{'فروش' if x['side'] == 'sell' else 'خرید'}» بستن همون {'خرید' if x['dir'] == 'long' else 'فروش'} قبلیه، نه معامله‌ی تازه.")
        f, k = why_out(tr)
        if f:
            L.append(f"📍 <b>چرا؟</b> {f}")
            K.append(k)
            if lv and lv.get("anew"):
                L.append(f"↺ هدف: <b>{num(lv['anew'])}</b>؛ اندیکاتور بعد از پول‌بک هدف‌ها رو از نو اندازه گرفته.")
                K.append(f"ئامانج: {num(lv['anew'])}؛ ئیندیکاتۆرەکە دوای گەڕانەوەی نرخ ئامانجەکانی لە نوێ پێواوە.")
        e = (lv or {}).get("entry") or entry
        if e:
            v = pct(x, e)
            L.append(f"{'✅' if v >= 0 else '🩸'} ورود {num(e)}، خروج {num(x['price'])}: {fa(f'{abs(v):.1f}%')} {'سود' if v >= 0 else 'ضرر'}، بدون کارمزد.")
            K.append(f"چوونەژوورەوە {num(e)}، دەرچوون {num(x['price'])}: {ku(f'{abs(v):.1f}')}٪ {'قازانج' if v >= 0 else 'زیان'}.")
        if lv and lv.get("share") and lv["share"] < 99:
            s = f"📦 {fa(lv['share'])}٪ معامله بسته شد"
            if lv.get("left"):
                s += f" و {fa(lv['left'])}٪ مونده"
                if lv.get("now"):
                    s += f"؛ حد ضررش الان <b>{num(lv['now'])}</b>"
            L.append(s + ".")
    else:
        L.append("📍 این هشدار رو خود اندیکاتور روی تریدینگ‌ویو فرستاده.")
    m = code_means(x)
    if m:
        L.append("🔤 " + m)
    if x["sym"] == GOLD:
        L.append("🏅 قیمت انس جهانی به دلار؛ منبع: Dukascopy و Swissquote.")
    L += ["", *[q for q in K if q], "", f"📊 {esc(n_fa)} · <a href=\"{SITE}/market/{live(x)}\">چارت زنده روی سایت</a>",
          "🎓 آموزشیه، توصیه‌ی مالی نیست. · بۆ فێربوونە، ئامۆژگاری دارایی نییە."]
    return rtl("\n".join(L))


# --------------------------------------------------------------- the picture
CSS_PAGE = """.pm-top,.pm-rtb,.pm-tools,.pm-bot,.pm-side,.pm-rail,.pm-tip,.pm-msg,.pm-toast,#toast,.pm-selbar,.pm-odhud,.pm-macro,header,footer,.ek-fab,#ek-ask,[class*=support],[class*=toast]{display:none!important}
#pro{position:fixed!important;inset:0!important;height:auto!important;border:0!important;border-radius:0!important;z-index:2147483000!important}
.pm-leg{display:none!important}"""
JS_READY = """([id, sym, tf, et, ei, xt]) => { const P = window.PRO, a = P && P.app && P.app.active(); if (!a || !a.bars || !a.bars.length || a.cfg.sym !== sym || a.cfg.tf !== tf) return false;
  if (!id) return true; const s = P.ind.OURS && P.ind.OURS.sceneOf('our_' + id.replace(/[^a-z0-9]/g, ''), sym, tf, null); return !!(s && s.st === 'ok' && (s.sc.TR || []).some(t => t.et === et && t.ei === ei && (!xt || t.xt === xt)) && a.cfg.inds.some(x => x.id === 'our_' + id.replace(/[^a-z0-9]/g, ''))); }"""
JS_MARKED = """([id, sym, tf, bar, names]) => { const P = window.PRO, a = P && P.app && P.app.active(), o = 'our_' + id.replace(/[^a-z0-9]/g, ''); if (!a || !a.bars || !a.bars.length || a.cfg.sym !== sym || a.cfg.tf !== tf || !P.ind.OURS) return false;
  const s = P.ind.OURS.sceneOf(o, sym, tf, null); if (!s || s.st !== 'ok' || !a.cfg.inds.some(x => x.id === o)) return false;
  let t = s.sc.x[0], i = 0; for (let k = 2; k < s.sc.x.length && t < bar; k++) { t += s.sc.x[k] * s.sc.x[1]; i++; }
  return t === bar && names.every(n => (s.sc.p || []).some(p => p.k === 's' && (p.tx === n || p.t === n) && p.v && p.v[i])); }"""
JS_VIEW = """([from, to, pad, lv, top]) => { const app = window.PRO.app.active(), b = app.bars, n = b.length - 1; const at = t => { let j = 0; for (let i = 0; i < b.length; i++) if (b[i].t <= t) j = i; return j; };
  const r = at(to), end = n - r <= 12 ? n : r, l = Math.max(0, at(from) + (end - r)); app.chart.timeScale().setVisibleLogicalRange({ from: l - 1, to: end + pad });
  if (lv) { let lo = Infinity, hi = -Infinity; for (let i = l; i <= Math.min(n, end + Math.floor(pad)); i++) { lo = Math.min(lo, b[i].l); hi = Math.max(hi, b[i].h); }
    const R = hi - lo; lv.forEach(p => { if (p > lo - R * 0.8 && p < hi + R * 0.8) { lo = Math.min(lo, p); hi = Math.max(hi, p); } });
    const H = (hi - lo) / (1 - top - 0.05); app.main.priceScale().setVisibleRange({ from: lo - 0.05 * H, to: hi + top * H }); }
  return [l, end, b.length, b[r].t, b[r].c]; }"""
JS_MARK = """([t, price, up, text]) => { const a = window.PRO.app.active(), b = a.bars; let j = 0; for (let i = 0; i < b.length; i++) if (b[i].t <= t) j = i;
  const x = a.chart.timeScale().logicalToCoordinate(j), y = a.main.priceToCoordinate(price); if (x == null || y == null) return false;
  const e = document.createElement('div'); e.textContent = (up ? '▲ ' : '▼ ') + text; e.dir = 'ltr';
  e.style.cssText = 'position:absolute;z-index:50;transform:translate(-50%,' + (up ? '14px' : '-140%') + ');left:' + x + 'px;top:' + y + 'px;background:' + (up ? '#00e5a8' : '#ff4d9a') + ';color:#0b0f17;font:700 14px Vazirmatn;padding:4px 9px;border-radius:7px'; a.box.appendChild(e); return true; }"""


def b64(path):
    with open(os.path.join(ROOT, path), "rb") as f:
        return base64.b64encode(f.read()).decode()


def view(x, tr, sc):
    """from which candle to which: the whole story of the trade (its line or pattern, the entry, now)"""
    sec = SEC[x["tf"]]
    end = bar_of(x["at"], x["tf"], sc) if x["sym"] == GOLD else start_of(x["at"], x["tf"])
    a = end - 95 * sec
    if tr:
        a = min(a, tr["et"] - 30 * sec)
        for g in sc.get("G") or []:
            if g.get("x2") == tr["et"] and g.get("y1") != g.get("y2"):       # the trend line this trade broke
                a = min(a, g["x1"] - 8 * sec)
        if x["mk"]:
            for g in sc.get("G") or []:
                if g.get("w") == 2 and g.get("y1") != g.get("y2") and g["x1"] < tr["et"] <= g["x2"] + 60 * sec:
                    a = min(a, g["x1"] - 8 * sec)
    return max(a, end - 150 * sec), end


def frame(x, lv, chart_png, tr):
    """the chart between a strip with the market and what happened and a strip with the levels"""
    h, _ = head(x)
    up = x["dir"] == "long" if x["kind"] != "exit" else None
    col = "#ffd54f" if x["kind"] == "exit" else "#00e5a8" if (up or (not x["dir"] and x["side"] == "buy")) else "#ff4d9a"
    t = datetime.fromtimestamp(x["at"], timezone.utc)
    cells = [("قیمت سیگنال", num(x["price"]), col)]
    if x["kind"] == "exit" and lv:
        cells.insert(0, ("ورود", num(lv["entry"]), "#e6edf7"))
        v = pct(x, lv["entry"])
        cells.append(("نتیجه", f"{'+' if v >= 0 else '−'}{abs(v):.1f}%", "#00e5a8" if v >= 0 else "#ff4d9a"))
        if lv.get("now") and lv.get("left"):
            cells.append(("حد ضرر الان", num(lv["now"]), "#ff8a80"))
    elif lv:
        cells += [(f"هدف {fa(i + 1)}", num(v), "#ffd54f") for i, v in enumerate(lv["tps"])]
        if lv["stop"]:
            cells.append(("حد ضرر", num(lv["stop"]), "#ff8a80"))
        if lv["rr"]:
            cells.append(("سود به ضرر", f"{lv['rr']:.1f}", "#e6edf7"))
    logo = b64("assets/brand/coinkurd-logo.png")
    coin = ""
    try:
        r = requests.get(SITE + ("/assets/pro/ic/ons.svg" if x["sym"] == GOLD else f"/data/logos/{x['sym']}.png"), headers=UA, timeout=10)
        kind = r.headers.get("content-type", "").split(";")[0]
        if r.ok and kind.startswith("image/"):
            coin = f'<img class=c src="data:{kind};base64,{base64.b64encode(r.content).decode()}">'
    except Exception:
        pass
    n_fa = SHOWN.get(x["ind"], ("", ""))[0]
    return f"""<!doctype html><html lang=fa dir=rtl><meta charset=utf-8><style>
@font-face{{font-family:V;font-weight:400;src:url(data:font/ttf;base64,{b64('assets/fonts/Vazirmatn-Regular.ttf')})}}
@font-face{{font-family:V;font-weight:700;src:url(data:font/ttf;base64,{b64('assets/fonts/Vazirmatn-Bold.ttf')})}}
*{{box-sizing:border-box;margin:0}}body{{width:1000px;background:#07080c;color:#e6edf7;font-family:V}}
.top{{height:104px;display:flex;align-items:center;gap:16px;padding:0 24px;border-bottom:1px solid #1c2230}}
.c{{width:52px;height:52px;border-radius:50%}}.m b{{font-size:32px;line-height:1.1;display:block}}.m span{{font-size:18px;color:#9aa6bb}}
.tag{{margin-inline-start:auto;text-align:left}}.tag b{{display:inline-block;background:{col};color:#0b0f17;font-size:27px;padding:5px 20px 7px;border-radius:12px}}
.tag span{{display:block;font-size:16px;color:#9aa6bb;margin-top:5px}}
.ch{{display:block;width:1000px}}
.lv{{display:flex;border-top:1px solid #1c2230;height:92px}}.lv div{{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-inline-start:1px solid #1c2230}}
.lv div:first-child{{border:0}}.lv span{{font-size:16px;color:#9aa6bb}}.lv b{{font-size:27px;direction:ltr}}
.ft{{display:flex;align-items:center;justify-content:space-between;height:58px;padding:0 24px;border-top:1px solid #1c2230;font-size:18px;color:#c9b27a}}.ft img{{height:46px}}
</style><body><div class=top>{coin}<div class=m><b><bdi dir=ltr>{pair(x['sym']) if x['sym'] == GOLD else x['sym'] + '/' + x['quote']}</bdi></b><span>{TF_FA[x['tf']]} · {n_fa}</span></div>
<div class=tag><b>{h}</b><span>{fa(t.astimezone(TEHRAN).strftime('%H:%M'))} تهران · {fa(t.astimezone(ERBIL).strftime('%H:%M'))} هولیر</span></div></div>
<img class=ch src="data:image/png;base64,{base64.b64encode(chart_png).decode()}">
<div class=lv>{''.join(f'<div><span>{a}</span><b style="color:{c}">{b}</b></div>' for a, b, c in cells)}</div>
<div class=ft><bdi dir=ltr>entekhab.net/market</bdi><img src="data:image/png;base64,{logo}"><bdi dir=ltr>@Coin_Kurd</bdi></div></body></html>"""


def picture(x, tr=None, sc=None, lv=None):
    """JPEG bytes of the finished card; raises when anything on it would not be right"""
    from PIL import Image
    from playwright.sync_api import sync_playwright
    engine = bool(tr and sc)
    st = {"v": 1, "layout": "1", "active": 0, "charts": [{"sym": x["sym"], "tf": x["tf"], "type": "candle", "inds": [], "scale": {"mode": 0, "auto": 1}}],
          "tz": "Asia/Tehran", "side": None, "ev": {"on": 0, "imp": [], "cur": []}}
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=os.environ.get("CHROME") or "/usr/bin/google-chrome",
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--font-render-hinting=none"])
        try:
            cx = br.new_context(viewport={"width": 1000, "height": 760}, device_scale_factor=2, locale="fa-IR", timezone_id="Asia/Tehran",
                                service_workers="block")
            cx.add_init_script("if(!localStorage.getItem('ek_pro')){localStorage.setItem('ck_lang','fa');localStorage.setItem('ek_pro'," + json.dumps(json.dumps(st)) + ")}")
            pg = cx.new_page()
            pg.goto(f"{SITE}/market/" + (f"#ours={x['ind']}&s={x['sym']}&tf={x['tf']}" if engine else ""), wait_until="domcontentloaded", timeout=45000)
            pg.add_style_tag(content=CSS_PAGE)
            # the drawing on the page must hold this very trade, not an older run of the engine
            if x["ind"] == EAGLE:
                pg.wait_for_function(JS_MARKED, arg=[x["ind"], x["sym"], x["tf"], x["bar"], tr["ei"]], timeout=60000, polling=400)
            else:
                pg.wait_for_function(JS_READY, arg=[x["ind"] if engine else "", x["sym"], x["tf"], *([tr["et"], tr["ei"], tr["xt"] if x["kind"] == "exit" else 0] if engine else [0, "", 0])], timeout=60000, polling=400)
            pg.evaluate("document.fonts.ready.then(() => true)")
            pg.wait_for_timeout(1500)
            a, b = view(x, tr, sc)
            # room on the right for the indicator's own table and for the names of its targets
            pad = round((WIDE.get(x["ind"], 0.42) if engine else 0.08) * (b - a) / SEC[x["tf"]])
            # the script's table lies at the top right: the candles and this trade's levels are shown below it, not under it
            show = [v for v in [lv["entry"], lv["stop"], lv["now"], *lv["tps"]] if v] if engine and lv else None
            args = [a, b, pad, show, HEAD.get(x["ind"], 0.06)]
            got = pg.evaluate(JS_VIEW, args)
            if got[1] - got[0] < min(40, got[2] - 5) or got[3] != b:
                raise RuntimeError(f"the chart does not hold the candle of the signal ({got}, {b})")
            pg.wait_for_timeout(1500)
            pg.evaluate(JS_VIEW, args)
            pg.wait_for_timeout(700)
            if not engine:
                pg.evaluate(JS_MARK, [b, x["price"], x["side"] == "buy", num(x["price"])])
            shot = pg.screenshot(type="png")
            if len(Image.open(io.BytesIO(shot)).convert("RGB").resize((200, 150)).getcolors(40000) or []) < 60:
                raise RuntimeError("the chart came out empty")
            q = br.new_page(viewport={"width": 1000, "height": 1014}, device_scale_factor=2)
            q.set_content(frame(x, lv, shot, tr), wait_until="load")
            q.evaluate("document.fonts.ready.then(() => true)")
            png = q.screenshot(type="png", full_page=True)
        finally:
            br.close()
    out = io.BytesIO()
    Image.open(io.BytesIO(png)).convert("RGB").save(out, "JPEG", quality=92)
    return out.getvalue()


def understand(x):
    """(trade, scene, levels) from the engine, each None when it has nothing that fits this alert (yet)"""
    if not x["ind"]:
        return None, None, None
    sc = scene(x["ind"], x["sym"], x["tf"])
    tr = match(x, sc) if sc else None
    return (tr, sc, levels(x, tr, sc)) if tr else (None, sc, None)


# --------------------------------------------------------------- the job
class Desk:
    """the alerts that wait, what was sent, and the first post of every open position; kept in one small file"""

    def __init__(self, home, post, edit, tell=lambda text: None):
        self.path, self.post, self.edit, self.tell = os.path.join(home, "ledger.json"), post, edit, tell
        os.makedirs(home, exist_ok=True)
        try:
            with open(self.path, encoding="utf-8") as f:
                self.d = json.load(f)
        except FileNotFoundError:
            self.d = {"since": time.time(), "sent": {}, "pos": {}, "later": {}}
        self.d.setdefault("esince", time.time())            # the engine's trades from here on
        self.d.setdefault("eagle", time.time())             # Eagle's marks from here on
        self.d.setdefault("on", {})
        for m in MORE:                                      # each new market from the moment it was switched on
            self.d["on"].setdefault(m, time.time())
        self.d.setdefault("loose", [])                      # alerts posted before the engine showed their trade
        self.d.setdefault("new", [])                        # new trades posted: [time, coin, timeframe, side, indicator, from the engine]
        self.save()
        self.jobs, self.told = {}, 0

    def save(self):
        with open(self.path + ".new", "w", encoding="utf-8") as f:
            json.dump(self.d, f, ensure_ascii=False)
        os.replace(self.path + ".new", self.path)

    def done(self, i, mid=0):
        self.d["sent"][i] = [int(time.time()), mid]
        for k in sorted(self.d["sent"], key=lambda k: self.d["sent"][k][0])[:-4000]:
            del self.d["sent"][k]
        self.save()

    def look(self, alerts, now=None):
        """new alerts -> jobs, oldest first"""
        now = now or time.time()
        for a in sorted(alerts, key=lambda a: a.get("at") or 0):
            i = key_of(a)
            if i in self.d["sent"] or i in self.jobs or not isinstance(a.get("at"), (int, float)) or a["at"] / 1000 < self.d["since"]:
                continue
            x = read(a)
            ok = fits_market(x) if x and now - x["at"] < LATEST else False
            if ok is None and now - x["at"] < 600:
                continue                                    # Binance did not answer: asked again on the next round
            if not x or ok is False:
                log.warning("alert not posted: %s", json.dumps(a, ensure_ascii=False)[:300])
                self.done(i)
                if str(a.get("symbol")) != "TEST" and now - self.told > 1800:    # at most one note in half an hour
                    self.told = now
                    self.tell("⚠️ یه هشدار تریدینگ‌ویو توی گروه گذاشته نشد، چون با بازار یا کدهای اندیکاتور جور نبود:\n" + esc(json.dumps(a, ensure_ascii=False)[:300]))
                continue
            self.jobs[i] = {"x": x, "seen": now, "entry": self.entry_of(x, alerts)}

    @staticmethod
    def entry_of(x, alerts):
        """the entry this exit belongs to, from the alerts alone: the last one of the same kind with no same exit after it"""
        if x["kind"] != "exit" or not x["code"]:
            return None
        e = None
        for q in filter(None, (read(a) for a in sorted(alerts, key=lambda a: a.get("at") or 0) if (a.get("at") or 0) / 1000 < x["at"])):
            if (q["sym"], q["tf"], q["ind"]) != (x["sym"], x["tf"], x["ind"]) or not q["code"]:
                continue
            if q["kind"] == "entry":
                e = q["price"] if family(q) == family(x) else None
            elif q["code"] == x["code"]:
                e = None
        return e

    def offer(self, xs, now=None):
        """events of the engine -> jobs: once each, only new ones, within the limit; the exits of a posted trade always"""
        now = now or time.time()
        for x in xs:
            i, sent = x["id"], self.d["sent"]
            if i in sent or i in self.jobs or x["at"] < self.since(x):
                continue
            q = self.said(x)
            if q:                                           # the TradingView alert of this same event was posted already
                self.done(i, q["mid"])
                continue
            if x["kind"] == "exit":
                e = sent.get(x["ent"])
                if x["ent"] in self.jobs:
                    continue                                # after its entry, on the next round
                if not (e and e[1]):
                    continue                                # its entry is not in the group, so its exit says nothing there
            elif x["ind"] not in (*SCAN, EAGLE):
                continue
            elif now - x["at"] > (EAGLE_AGE[x["tf"]] if x["ind"] == EAGLE else min(LATEST, 2 * SEC[x["tf"]])):
                self.done(i)
                continue
            elif self.full(x, now):
                self.done(i)
                log.info("signal left out, limit or already said: %s", i)
                continue
            ok = fits_candle(x)
            if ok:
                self.jobs[i] = {"x": x, "seen": now, "entry": None}
            elif ok is False:
                log.info("not on Binance's candle, asked again later: %s %s", i, x["price"])

    def since(self, x):
        """nothing older than the day its indicator and its market were switched on"""
        a = self.d["eagle" if x["ind"] == EAGLE else "esince"]
        return a if x["ind"] == EAGLE and x["sym"] in FIFTEEN else max(a, self.d["on"].get(x["sym"], 0), self.d["on"].get(f"{x['ind']}|{x['sym']}|{x.get('tf')}", 0))

    def said(self, x):
        """the alert of this same event, posted before the engine had shown its trade"""
        return next((q for q in self.d["loose"] if (q["ind"], q["sym"], q["tf"], q["kind"], q["dir"]) == (x["ind"], x["sym"], x["tf"], x["kind"], x["dir"])
                     and (not q["code"] or q["code"] == x["code"]) and near(q["price"], x["price"]) and -60 <= q["at"] - x["bar"] <= 2.2 * SEC[x["tf"]]), None)

    def full(self, x, now):
        if x["ind"] == EAGLE:
            return False                                    # its day and week are rare: always
        step = lambda y: int(y["ind"] == MOKRI and y["kind"] == "entry" and not y["code"])
        w = [[now, y["sym"], y["tf"], y["dir"], y["ind"], int(bool(y.get("ent"))), y["at"], step(y)] for y in (j["x"] for j in self.jobs.values()) if y["kind"] == "entry"]
        w += [q for q in self.d["new"] if now - q[0] < 86400]
        if x["ind"] in (ROJ, MOKRI):                        # always; one step on a level of the day or of 4 hours shows on every timeframe: once
            return step(x) == 1 and any(len(q) > 7 and q[7] and q[1] == x["sym"] and q[3:5] == [x["dir"], x["ind"]] and abs(q[6] - x["at"]) <= 86400 for q in w)
        if any(q[1:4] == [x["sym"], x["tf"], x["dir"]] and q[4] not in (x["ind"], EAGLE) and abs(q[6] - x["at"]) <= SEC[x["tf"]] for q in w):
            return True                                     # another of his indicators said the same thing on the same candle
        e = [q for q in w if q[5] and q[4] not in (ROJ, MOKRI, EAGLE)]
        return len(e) >= CAP["day"] or sum(now - q[0] < 3600 for q in e) >= CAP["hour"] or x["tf"] == "15m" and sum(q[2] == "15m" for q in e) >= CAP["15m"]

    def place(self, x, tr):
        fam = family(x)
        if tr and tr.get("ei") and x["ind"] != EAGLE:
            fam = cid(tr)
        return f"{x['ind']}|{x['sym']}|{x['tf']}|{fam}"

    def send(self, i, j, tr, sc, lv):
        x, img = j["x"], None
        # one signal, two roads: when the other one has posted it already, this one is only ticked off
        ours = None if not tr else x["id"] if x.get("ent") else eid(x["ind"], x["sym"], x["tf"], tr, x["kind"] == "exit")
        twin = self.said(x) if ours == i else None
        if twin:
            self.done(i, twin["mid"])
            del self.jobs[i]
            return
        if ours and ours != i:
            if ours in self.d["sent"] and self.d["sent"][ours][1]:
                self.done(i, self.d["sent"][ours][1])
                del self.jobs[i]
                return
            self.jobs.pop(ours, None)
        # an order can fill inside its candle: when the price has moved on since, the post says where it is now
        text = words(x, tr, lv, j["entry"], price_now(x["sym"]) if x.get("ent") and x["kind"] == "entry" else None)
        try:
            img = picture(x, tr, sc if tr else None, lv)
        except Exception as ex:
            log.warning("no picture for %s %s %s: %s", x["sym"], x["tf"], x["code"], str(ex)[:200])
            if tr and time.time() - j["seen"] < PIC_WAIT:
                return                                      # once more on the next round
        k = self.place(x, tr)
        p = self.d["pos"].get(k)
        root = p["mid"] if p and x["kind"] == "exit" and time.time() - p["at"] < 90 * 86400 else None
        if tr and x["kind"] == "exit":
            root = (self.d["sent"].get(eid(x["ind"], x["sym"], x["tf"], tr)) or [0, 0])[1] or root
        self.done(i)                                        # written before the call: a restart in between never sends it twice
        state, mid = self.post(text, img, root)
        if state == "no":                                   # surely not sent: it stays in the line
            del self.d["sent"][i]
            self.save()
            return
        self.done(i, mid)
        if ours and ours != i:
            self.done(ours, mid)
        if x["kind"] == "entry":
            self.d["new"] = [q for q in self.d["new"] if time.time() - q[0] < 2 * 86400] + [[time.time(), x["sym"], x["tf"], x["dir"], x["ind"], int(bool(x.get("ent"))), x["at"], int(x["ind"] == MOKRI and not x["code"])]]
        if not tr and x["ind"]:
            self.d["loose"] = self.d["loose"][-60:] + [dict({k: x[k] for k in ("id", "ind", "sym", "tf", "kind", "dir", "code", "price", "at")}, mid=mid)]
        if mid and (x["kind"] == "entry" or not root):
            self.d["pos"][k] = {"mid": mid, "at": int(time.time())}
        if mid and x["ind"] and not (tr and img):           # the indicator's own picture replaces this one when it is ready
            self.d["later"][i] = {"x": x, "mid": mid, "entry": j["entry"], "until": time.time() + PIC_GIVEUP}
        self.save()
        del self.jobs[i]
        log.info("signal posted: %s %s %s message %s, %s", x["sym"], x["tf"], x["code"], mid, "with the indicator" if tr else "plain chart" if img else "text")

    def step(self, now=None):
        now = now or time.time()
        for i, j in list(self.jobs.items()):
            if i not in self.jobs:
                continue                                    # ticked off meanwhile: the other road posted it
            x = j["x"]
            try:
                tr, sc, lv = understand(x)
            except Exception as ex:
                log.info("engine: %s", str(ex)[:160])
                tr = sc = lv = None
            if x.get("ent") and not tr:                    # the engine's own trade must still stand there
                if now - j["seen"] >= 4 * PIC_WAIT:
                    log.info("the engine took it back or is silent: %s", i)
                    del self.jobs[i]
                continue
            if tr or not x["ind"] or now - j["seen"] >= PIC_WAIT:
                self.send(i, j, tr, sc, lv)
            if now - (j["seen"] if x.get("ent") else x["at"]) > LATEST and i in self.jobs:
                self.done(i)
                del self.jobs[i]
        for i, q in list(self.d["later"].items()):
            x, out = q["x"], now > q["until"]
            if not out and now < q.get("next", 0):
                continue
            if not out:
                q["next"] = now + (0 if q["until"] - now > PIC_GIVEUP - 960 else 120)    # after a quarter of an hour, every two minutes
                try:
                    tr, sc, lv = understand(x)
                    if tr and self.edit(q["mid"], words(x, tr, lv, q["entry"]), picture(x, tr, sc, lv)):
                        log.info("picture of the indicator put on message %s", q["mid"])
                        self.done(eid(x["ind"], x["sym"], x["tf"], tr, x["kind"] == "exit"), q["mid"])
                        out = True
                except Exception as ex:
                    log.info("later picture: %s", str(ex)[:160])
            if out:
                del self.d["later"][i]
                self.save()


class Scan:
    """asks the engine for a market soon after its candle closes, and in between only where a posted trade is open"""

    def __init__(self, desk):
        self.desk, self.due, self.live, self.n = desk, {}, {}, {"ok": 0, "old": 0, "none": 0}
        # trades posted before their indicator left the list are followed to their end
        old = {(q[4], q[1], q[2]) for q in desk.d["new"] if q[4] and q[4] not in (*SCAN, EAGLE)}
        self.keys = list(dict.fromkeys(sorted(old) + [(EAGLE, s, tf) for tf in ("1w", "1d") for s in (*FIFTEEN, *(m for m in MORE if m not in FIFTEEN)) if (EAGLE, s, tf) not in OFF] +
                                       [(i, s, tf) for tf in ("1d", "4h", "1h", "15m") for i, tfs in SCAN.items() if tf in tfs for s in (*NINE, *MORE) if (i, s, tf) not in OFF]))
        self.more, self.asked = {}, 0                       # what the engine says of the added markets, and when it was asked
        self.held = {}                                      # key -> (tag of its picture, its events, its last candle, on closed candles only)

    def open(self, k):
        """an added market on 15 minutes and 1 hour only while the engine keeps it ready there, and from that moment on"""
        if k[1] not in MORE or k[2] not in FAST:
            return True
        return k[1] in (self.more.get("syms") or []) and (k[0] != MOKRI or k[2] != "15m" or self.more.get("m15") is True)

    def ask(self, now):
        """the engine's own list of the added markets, every ten minutes"""
        if now - self.asked < 600:
            return
        self.asked = now
        try:
            self.more = requests.get(ENGINES[0] + "state", headers=UA, timeout=20).json()["deep"].get("more") or {}
        except Exception as ex:
            log.info("engine's state: %s", str(ex)[:120])   # the last answer stays
        new = [f"{i}|{s}|{tf}" for i, s, tf in self.keys if s in MORE and tf in FAST and self.open((i, s, tf)) and f"{i}|{s}|{tf}" not in self.desk.d["on"]]
        if new:
            self.desk.d["on"].update({k: now for k in new})
            self.desk.save()

    def round(self, now=None, many=24, get=None):
        now = now or time.time()
        if not get:
            self.ask(now)
        get = get or scene
        ks = sorted((k for k in self.keys if self.due.get(k, (0, 0))[0] <= now and self.open(k)), key=lambda k: self.due.get(k, (0, 0))[0])[:many]
        if not ks:
            return
        with ThreadPoolExecutor(6) as ex:
            got = list(ex.map(lambda k: get(*k, (self.held.get(k) or [None])[0]), ks))
        out = []
        for k, sc in zip(ks, got):
            sec, was = SEC[k[2]], self.held.get(k)
            same = sc is True and bool(was)                 # the engine's picture is the one read before: its events are known
            if sc is True:
                sc = None
            last = was[2] if same else times(sc["x"])[-1] if sc else None
            bar = start_of(now, k[2]) if k[1] != GOLD or last is None else int(last + max(0, now - last) // sec * sec)
            shut = k[0] in CLOSED or (was[3] if same else bool(sc) and shut_run(sc, k[2]))
            fresh = last is not None and last >= bar - (sec if shut else 0)
            self.n["ok" if fresh else "old" if last is not None else "none"] += 1
            if sc:
                ev = events(*k, sc, now)
                ev = [x for x in ev if fresh or shut or x["at"] <= last]
                sent = {x["ent"]: x for x in ev if x["kind"] == "entry" and (self.desk.d["sent"].get(x["ent"]) or [0, 0])[1]}
                self.live[k] = any(eid(*k, t) in sent and not t.get("xt") for t in sc.get("TR") or [])
                self.held[k] = (sc.get("etag"), [x for x in ev if now - x["at"] < 3 * 86400], last, shut)
                out += ev
            elif same:
                out += was[1]
            if fresh:                                       # next: just after the next close, or sooner to see an exit in time
                nxt = bar + sec + 4
                if self.live.get(k) and not shut and now + 2 * REST < nxt:
                    nxt = now + REST                        # never so late that the run after the close would have to wait
                self.due[k] = (nxt, 0)
            elif last is not None:
                # After a candle with nothing new the engine keeps its picture, so an old one is no fault. A new trade shows within
                # minutes of the close: looked for often then, seldom later (an unchanged picture is not sent again)
                old = now - bar
                self.due[k] = (min(now + (30 if old < 900 else 90 if old < 2700 else 600), bar + sec + 4), 1)
            else:
                tries = self.due.get(k, (0, 0))[1] + 1
                self.due[k] = (now + (60 if tries < 4 else 900), tries)
        self.desk.offer(sorted(out, key=lambda x: (-SEC[x["tf"]], x["at"], x["kind"] == "exit", x["ind"] != ROJ)), now)
        for x in (j["x"] for j in self.desk.jobs.values()):
            k = (x["ind"], x["sym"], x["tf"])
            if x.get("ent") and x["kind"] == "entry" and k[0] not in CLOSED and k in self.due:
                self.live[k], self.due[k] = True, (min(self.due[k][0], now + REST if now + 2 * REST < self.due[k][0] else self.due[k][0]), 0)


_STOP, _IDLE = threading.Event(), threading.Event()
_IDLE.set()


def home():
    g = os.environ.get("STATE_GIT") or ""
    return os.path.join(os.path.dirname(g.rstrip("/")), "signals") if g.startswith("/data/") else None


def probe(folder):
    """once a round, posting nothing: can this machine read the feed and the engine and make a picture? The answer (times
    and yes or no, nothing private) goes into the bot's state branch as signals.json"""
    o = {"at": int(time.time())}
    try:
        al = requests.get(FEED, params={"limit": 200, "by": "bot"}, headers=UA, timeout=20).json().get("alerts") or []
        o["alerts"] = len(al)
        x = next(filter(None, map(read, al)))
        o["market"] = fits_market(x)
        tr, sc, lv = understand(x)
        o.update(signal=f"{x['sym']} {x['tf']} {x['code']}", engine=bool(sc), trade=bool(tr))
        t = time.time()
        o["picture_kb"] = len(picture(x, tr, sc if tr else None, lv)) // 1024
        o["seconds"] = round(time.time() - t, 1)
    except Exception as ex:
        o["error"] = f"{type(ex).__name__}: {str(ex)[:160]}"
    log.info("signals check: %s", o)
    with open(os.path.join(folder, "signals.json"), "w", encoding="utf-8") as f:
        json.dump(o, f)
    return o


def note(folder, desk, scan):
    """how the scan is doing, into the same signals.json: counts only"""
    p = os.path.join(folder, "signals.json")
    try:
        with open(p, encoding="utf-8") as f:
            o = json.load(f)
    except Exception:
        o = {}
    o["scan"] = dict(scan.n, at=int(time.time()), markets=sum(1 for q in scan.due.values() if not q[1]), waiting=len(desk.jobs),
                     posted=[f"{time.strftime('%d %H:%M', time.gmtime(q[0]))} {q[1]} {q[2]} {q[3]} {q[4]}" for q in desk.d["new"][-12:]],
                     messages=[[time.strftime("%d %H:%M", time.gmtime(v[0])), v[1]] for v in sorted(desk.d["sent"].values()) if v[1]][-12:])
    with open(p, "w", encoding="utf-8") as f:
        json.dump(o, f)


# a posted caption with a wrong line, put right once in place on the owner's word: message -> the whole caption, picture kept
FIXES = {288703: """🔴 <b>فروش دوج‌کوین</b> · <code>DOGE/USDT</code> · ۱ ساعته
💵 قیمت: <b>0.0493</b>  🕐 ۲۳:۳۰ تهران · ۲۳:۰۰ هولیر

📉 <b>چرا؟</b> RSI از سطح ۴۵ به پایین رد شد.
🛑 حد ضرر: <b>0.05037</b>
🔤 RS یعنی ورود به فروش با RSI.

☀️ <b>فرۆشتنی دۆجکۆین</b> · ١ کاتژمێری · نرخ 0.0493
RSI لە ئاستی ٤٥ بەرەو خوارەوە تێپەڕی.
وەستاندنی زیان: 0.05037

📊 Kurdistan Roj RSI · <a href="https://entekhab.net/market/#ours=kurdistan-roj-rsi&amp;s=DOGE&amp;tf=1h">چارت زنده روی سایت</a>
🎓 آموزشیه، توصیه‌ی مالی نیست. · بۆ فێربوونە، ئامۆژگاری دارایی نییە."""}      # Dec 24, 2026


def put_right(desk, caption):
    """caption(message id, text) -> bool; every correction once, a refused one is tried again only in the bot's next round"""
    for mid, text in FIXES.items():
        if mid not in desk.d.setdefault("fixed", []) and caption(mid, text):
            desk.d["fixed"].append(mid)
            desk.save()
            log.info("caption of message %s put right", mid)


def start(post, edit, tell, caption=None):
    """post(text, jpeg or None, message to answer) -> ("ok" | "no" | "unknown", message id); edit(message id, text, jpeg) -> bool"""
    h = home()
    if not h:
        log.info("signals: not on the server, nothing to do here")
        return

    def loop():
        desk = Desk(h, post, edit, tell)
        scan, said = Scan(desk), 0
        try:
            probe(os.environ["STATE_GIT"])
        except Exception:
            log.exception("signals check failed")
        try:
            if caption:
                put_right(desk, caption)
        except Exception:
            log.exception("signals correction failed")
        while not _STOP.is_set():
            _IDLE.clear()
            try:
                r = requests.get(FEED, params={"limit": 200, "by": "bot"}, headers=UA, timeout=20)
                if r.ok:
                    desk.look(r.json().get("alerts") or [])
                desk.step()
                scan.round()
                desk.step()
                if time.time() - said > 600:
                    said = time.time()
                    note(os.environ["STATE_GIT"], desk, scan)
            except Exception:
                log.exception("signals round failed")
            finally:
                _IDLE.set()
            _STOP.wait(EVERY)
    threading.Thread(target=loop, name="signals", daemon=True).start()


def wait_idle(seconds):
    """the end of the bot's round: no new work, and a post on its way is allowed to finish"""
    _STOP.set()
    _IDLE.wait(seconds)


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    out, n = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2
    os.makedirs(out, exist_ok=True)
    al = requests.get(FEED, params={"limit": 200}, headers=UA, timeout=20).json()["alerts"]
    for a in al[:n]:
        x = read(a)
        if not x:
            continue
        tr, sc, lv = understand(x)
        name = os.path.join(out, f"{x['sym']}-{x['tf']}-{x['code'] or 'x'}-{int(x['at'])}")
        with open(name + ".txt", "w", encoding="utf-8") as f:
            f.write(words(x, tr, lv, Desk.entry_of(x, al)))
        with open(name + ".jpg", "wb") as f:
            f.write(picture(x, tr, sc if tr else None, lv))


if __name__ == "__main__":
    main()
