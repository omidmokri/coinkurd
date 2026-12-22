# -*- coding: utf-8 -*-
"""
Two text posts for @Coin_Kurd built from the site's own data (owner, Dec 4):

  * the day's news list: every morning at 07:00 Tehran, the last 24 hours of data/news.json as one Telegram message,
    one short line per story (50 to 100 lines when the news allows, as many as fit in one message), grouped by
    subject, the stories reported by more sources first. Gemini only shortens the site's own Persian headlines; a
    line whose figures are not in the headline it came from is dropped, and without Gemini the headlines are
    trimmed by rule instead, so the post never waits on a model.
  * the economic calendar: on Monday at 08:00 Tehran the week's important releases from data/ecocal.json (the Fed,
    inflation, jobs and the like), by day, in Tehran time; Tuesday to Friday a short «today» post when the day has
    an important release.

Owner's rules kept: no separator lines in the text (a blank line separates), a post is sent once and never deleted.
tick() is idempotent: what was sent is kept in s["digest"], which lives in the bot's state branch.
Self-test: python3 scripts/bot_digest.py
"""
import html
import json
import logging
import re
import threading
import time
from datetime import datetime, timedelta, timezone

log = logging.getLogger("digest")

KEY = "digest"
TEHRAN = timezone(timedelta(hours=3, minutes=30))
NEWS_AT = (3, 30)            # UTC: 07:00 Tehran
CAL_AT = (4, 30)             # UTC: 08:00 Tehran
WINDOW = 3 * 3600            # a late bot still posts within three hours of the slot
LIMIT = 4096
SITE = "https://entekhab.net"
FA = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
EN = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")

GROUPS = [   # (category, heading) in the order they are shown; news without a better home is last
    ("etf_institutional", "🏦 <b>نهادها و صندوق‌ها</b>"),
    ("regulation", "⚖️ <b>قانون و دولت‌ها</b>"),
    ("onchain", "🔗 <b>داده‌های زنجیره</b>"),
    ("technical", "📈 <b>بازار و قیمت</b>"),
    ("security", "🛡 <b>امنیت و هک</b>"),
    ("news", "🪙 <b>خبرهای دیگر</b>"),
]
WEIGHT = {"etf_institutional": 3, "regulation": 2, "security": 2, "onchain": 1.5, "technical": 1, "news": 0}
FLAG = {"USD": "🇺🇸", "EUR": "🇪🇺", "GBP": "🇬🇧", "JPY": "🇯🇵", "CNY": "🇨🇳", "CAD": "🇨🇦", "AUD": "🇦🇺",
        "NZD": "🇳🇿", "CHF": "🇨🇭"}
DAYS = ["دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه", "یکشنبه"]
JMONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"]


def e(x):
    return html.escape(str(x or ""), quote=False)


def fa(x):
    return str(x).translate(FA)


def jdate(d, year=False):
    """Gregorian date -> «۱۷ آذر» (the same arithmetic as infocard.jalali)"""
    gy, gm, gd = d.year, d.month, d.day
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if gm > 2 else gy
    days = 355666 + 365 * gy + (gy2 + 3) // 4 - (gy2 + 99) // 100 + (gy2 + 399) // 400 + gd + g_d_m[gm - 1]
    jy = -1595 + 33 * (days // 12053)
    days %= 12053
    jy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        jy += (days - 1) // 365
        days = (days - 1) % 365
    jm = 1 + days // 31 if days < 186 else 7 + (days - 186) // 30
    jd = 1 + (days % 31 if days < 186 else (days - 186) % 30)
    return fa(jd) + " " + JMONTHS[jm - 1] + (" " + fa(jy) if year else "")


# ------------------------------------------------------------------ 1. the day's news list
def _ts(x):
    try:
        return datetime.fromisoformat(str(x).replace("Z", "+00:00")).timestamp()
    except Exception:
        return 0


def _words(t):
    return {w for w in re.findall(r"[\w‌]{3,}", t or "")}


def pick_news(data, now, n=110):
    """the last 24 hours, one entry per story, most-reported first: [(category, headline)]"""
    items = (data or {}).get("items") or []
    fresh = []
    for it in items:
        t = _ts(it.get("date"))
        title = (it.get("tfa") or "").strip()
        if not title or not (now - 86400 <= t <= now + 600):
            continue
        if not re.search(r"[؀-ۿ]", title):
            continue
        src = len(it.get("sources") or []) or 1
        score = src * 3 + WEIGHT.get(it.get("category"), 0) + (t - (now - 86400)) / 86400
        fresh.append((score, t, it.get("category") or "news", title))
    fresh.sort(reverse=True)
    out, seen = [], []
    for score, t, cat, title in fresh:
        w = _words(title)
        if any(len(w & s) / max(1, min(len(w), len(s))) > 0.6 for s in seen):
            continue                                   # the same story from another outlet
        seen.append(w)
        out.append((cat if cat in WEIGHT else "news", title))
        if len(out) >= n:
            break
    return out


SHORTEN = """تو ویراستار خبر کانال تلگرامی کوین کورد هستی. فهرست زیر تیترهای فارسی خبرهای ۲۴ ساعت گذشته است.
هر تیتر را جداگانه کوتاه کن تا در یک خط کوتاه جا شود.

قانون‌ها:
- برای هر شماره دقیقاً یک خط بنویس، با همان شماره و یک نقطه، مثل «۱۲. متن» یا «12. متن»
- هر خط حداکثر ۵۵ حرف باشد
- فقط از خود همان تیتر استفاده کن؛ هیچ عدد، نام یا ادعای تازه‌ای اضافه نکن و عددی را تغییر نده
- نام شرکت‌ها و آدم‌ها را نگه دار، فارسی روان و خبری بنویس، بدون ایموجی و بدون نقطه در پایان
- اگر تیتری کوتاه‌تر نمی‌شود همان را بنویس
- هیچ توضیح دیگری ننویس

تیترها:
"""


def _digits(t):
    return set(re.findall(r"\d+(?:[.,٫٬]\d+)?", (t or "").translate(EN)))


def _clean(line):
    line = re.sub(r"^\s*[\d۰-۹]+\s*[.)\-:،]\s*", "", line).strip(" -•*‏‎")
    return line.rstrip(".").strip()


_LAST = {"model": 0}


def shorten(news, generate=None):
    """news [(cat, title)] -> [(cat, short line)]; Gemini when it can, otherwise trimmed by rule"""
    short = {}
    if generate and news:
        try:
            raw = generate(SHORTEN + "\n".join(f"{i}. {t}" for i, (_, t) in enumerate(news, 1)))
            for ln in (raw or "").splitlines():
                m = re.match(r"^\s*([\d۰-۹]+)\s*[.)\-:،]\s*(.+)$", ln.strip())
                if not m:
                    continue
                i = int(m.group(1).translate(EN))
                txt = _clean(m.group(2))
                if not (1 <= i <= len(news)) or not (8 <= len(txt) <= 70):
                    continue
                if not re.search(r"[؀-ۿ]", txt):
                    continue
                if not _digits(txt) <= _digits(news[i - 1][1]):   # a figure the headline does not have
                    continue
                short[i] = txt
        except Exception as ex:
            log.info("news list: no shortening (%s)", ex)
    _LAST["model"] = len(short)
    out = []
    for i, (cat, t) in enumerate(news, 1):
        ln = short.get(i) or _trim(t)
        if ln:                                         # a headline too long to show whole is left out, never cut
            out.append((cat, ln))
    return out


def _trim(t, n=78):
    """without Gemini: the headline whole when it is short enough, else nothing (a cut headline reads broken)"""
    t = t.strip().rstrip(".")
    return t if len(t) <= n else ""


def news_post(lines, now, total=None):
    """[(cat, line)] -> one HTML message under Telegram's 4096 limit, as many lines as fit"""
    d = datetime.fromtimestamp(now, TEHRAN)
    def build(keep):
        by = {}
        for cat, ln in keep:
            by.setdefault(cat, []).append(ln)
        parts = [f"📰 <b>۲۴ ساعت گذشته در {fa(len(keep))} خبر</b>",
                 f"{DAYS[d.weekday()]} {jdate(d)}، صبح بخیر"]
        for cat, head in GROUPS:
            if by.get(cat):
                parts.append("")
                parts.append(head)
                parts.extend("▫️ " + e(x) for x in by[cat])
        parts += ["", "خبرهای کامل با منبع، روی سایت", f"🌐 {SITE}", "", "@Coin_Kurd"]
        return "\n".join(parts)
    keep = list(lines)
    body = build(keep)
    while len(body) > LIMIT - 64 and keep:              # 64 chars spare for custom emoji markup
        keep.pop()
        body = build(keep)
    return body, len(keep)


# ------------------------------------------------------------------ 2. the economic calendar
def important(ev):
    n = ev.get("n") or ""
    if re.search(r"Holiday|Election|Tentative", n):
        return False
    # every red release of the big economies, and the orange ones of the US, which move bitcoin the most
    return ev.get("c") in FLAG and (ev.get("i") == "H" or (ev.get("i") == "M" and ev.get("c") == "USD"))


def _num(x):
    if x in (None, ""):
        return ""
    x = re.sub(r"(?<=\d)([KMBT])$", lambda m: {"K": " هزار", "M": " میلیون", "B": " میلیارد", "T": " تریلیون"}[m.group(1)], str(x))
    # escaped: ForexFactory writes some values as "<1.50%", and a bare "<" makes Telegram refuse the whole
    # HTML post (that is how the week calendar of Dec 14 was lost)
    return e(fa(x.replace(".", "٫").replace("%", "٪")))


def cal_line(ev):
    t = datetime.fromtimestamp(ev["t"], TEHRAN)
    name = ((ev.get("tr") or {}).get("fa") or ev.get("n") or "").strip()
    bits = [f"{FLAG.get(ev.get('c'), '🌐')} <b>{fa(t.strftime('%H:%M'))}</b>  {e(name)}"]
    if ev.get("f"):
        bits.append("پیش‌بینی " + _num(ev["f"]))
    if ev.get("p"):
        bits.append("قبلی " + _num(ev["p"]))
    return "، ".join(bits)


def week_events(events, now):
    """Monday 00:00 to Sunday 24:00 of this week, Tehran time"""
    d = datetime.fromtimestamp(now, TEHRAN)
    start = (d - timedelta(days=d.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    end = start + timedelta(days=7)
    return [ev for ev in events if important(ev) and start.timestamp() <= ev["t"] < end.timestamp()], start


def week_post(events, now):
    evs, start = week_events(events, now)
    if not evs:
        return None
    evs.sort(key=lambda x: (x["t"], x.get("c") != "USD"))
    end = start + timedelta(days=6)
    parts = ["🗓 <b>این هفته در اقتصاد جهان چه خبر است</b>",
             f"{jdate(start)} تا {jdate(end)}، ساعت‌ها به وقت تهران"]
    day = None
    for ev in evs:
        t = datetime.fromtimestamp(ev["t"], TEHRAN)
        if t.date() != day:
            day = t.date()
            parts += ["", f"📅 <b>{DAYS[t.weekday()]} {jdate(t)}</b>"]
        parts.append(cal_line(ev))
    usd = sum(1 for ev in evs if ev.get("c") == "USD")
    fed = any(re.search(r"FOMC|Federal Funds|Fed Chair", ev.get("n") or "") for ev in evs)
    parts.append("")
    if fed:
        parts.append("🎯 تصمیم‌ها و سخنرانی‌های فدرال رزرو این هفته بیشترین اثر را روی بیت‌کوین دارند.")
    elif usd:
        parts.append(f"🎯 {fa(usd)} خبر مهم آمریکا این هفته منتشر می‌شود؛ این‌ها معمولاً بیشترین نوسان را به بیت‌کوین می‌دهند.")
    parts += ["پیش از هر خبر مهم آمریکا در گروه هم خبر می‌دهیم.", f"🌐 {SITE}/calendar/", "", "@Coin_Kurd"]
    body = "\n".join(parts)
    return body if len(body) <= LIMIT - 64 else body[:LIMIT - 64].rsplit("\n", 1)[0]


def today_post(events, now):
    d = datetime.fromtimestamp(now, TEHRAN)
    start = d.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    evs = sorted((ev for ev in events if important(ev) and start <= ev["t"] < start + 86400 and ev["t"] > now),
                 key=lambda x: (x["t"], x.get("c") != "USD"))
    if not evs:
        return None
    parts = [f"📅 <b>امروز {DAYS[d.weekday()]} {jdate(d)}: خبرهای مهم اقتصادی</b>",
             "ساعت‌ها به وقت تهران", ""]
    parts += [cal_line(ev) for ev in evs]
    if any(ev.get("c") == "USD" for ev in evs):
        parts += ["", "⚠️ حوالی خبرهای آمریکا بازار معمولاً پرنوسان می‌شود؛ مدیریت ریسک یادت نرود."]
    parts += ["", f"🌐 {SITE}/calendar/", "", "@Coin_Kurd"]
    return "\n".join(parts)


# ------------------------------------------------------------------ the loop
def _due(now, hm):
    d = datetime.fromtimestamp(now, timezone.utc)
    slot = d.replace(hour=hm[0], minute=hm[1], second=0, microsecond=0).timestamp()
    return 0 <= now - slot <= WINDOW, d.strftime("%Y-%m-%d")


def _held(st, kind, day, now, r):
    """a post held for its picture (post_unit) is tried again 10 minutes later, at most 5 times a day"""
    if (r or {}).get("ok") or not str((r or {}).get("description") or "").startswith("held"):
        return False
    tries = st.setdefault("tries", {})
    key = f"{kind}:{day}"
    tries[key] = tries.get(key, 0) + 1
    for k in list(tries):
        if not k.endswith(day):
            del tries[k]
    if tries[key] >= 5:
        log.warning("%s post for %s given up after %d held tries", kind, day, tries[key])
        return False
    st[kind] = None
    st["next_" + kind] = now + 600
    return True


def tick(s, now, load, send_fn, channel, generate=None):
    st = s.setdefault(KEY, {})
    sent = []
    due, day = _due(now, NEWS_AT)
    if due and st.get("news") != day and now >= st.get("next_news", 0):
        st["news"] = day                               # claimed first: a failure is not retried in a loop
        lines = shorten(pick_news(load("news"), now), generate)
        if len(lines) >= 20:
            body, n = news_post(lines, now)
            r = send_fn(channel, body)
            log.info("news list: %d lines, %d chars -> %s %s", n, len(body), (r or {}).get("ok"),
                     (r or {}).get("description") or "")
            if not _held(st, "news", day, now, r):
                sent.append("news")
        else:
            log.info("news list skipped: only %d stories in 24 h", len(lines))
    due, day = _due(now, CAL_AT)
    wd = datetime.fromtimestamp(now, TEHRAN).weekday()
    if due and st.get("cal") != day and wd <= 4 and now >= st.get("next_cal", 0):
        cal = load("ecocal") or {}
        events = cal.get("events") or []
        body = week_post(events, now) if wd == 0 else today_post(events, now)
        if body is None and wd == 0 and not any(ev["t"] > now for ev in events):
            log.info("calendar: this week's data is not in yet; trying again")   # ForexFactory's new week is late
            return sent
        st["cal"] = day
        if body:
            r = send_fn(channel, body)
            log.info("calendar post (%s), %d chars -> %s %s", "week" if wd == 0 else "today", len(body),
                     (r or {}).get("ok"), (r or {}).get("description") or "")
            if not _held(st, "cal", day, now, r):
                sent.append("cal")
    return sent


def dry_run(s, load, generate=None):
    """once, on the first start after this module shipped: build the news list with the model and log it, unsent"""
    st = s.setdefault(KEY, {})
    if st.get("dry"):
        return
    st["dry"] = int(time.time())
    now = time.time()
    picked = pick_news(load("news"), now)
    lines = shorten(picked, generate)
    body, n = news_post(lines, now)
    log.info("news list dry run: %d stories, %d lines, %d chars, %d shortened by the model; first lines: %s",
             len(picked), n, len(body), _LAST["model"],
             " | ".join(ln for _, ln in lines[:4]))
    wk = week_post((load("ecocal") or {}).get("events") or [], now)
    log.info("calendar dry run: %s chars this week", len(wk or ""))


def start(s, send_fn, channel, load, generate=None):
    def loop():
        time.sleep(90)
        try:
            dry_run(s, load, generate)
        except Exception:
            log.exception("digest dry run failed")
        while True:
            try:
                tick(s, time.time(), load, send_fn, channel, generate)
            except Exception:
                log.exception("digest loop error")
            time.sleep(120)

    th = threading.Thread(target=loop, name="digest", daemon=True)
    th.start()
    return th


# ------------------------------------------------------------------ self-test
def _selftest():
    import urllib.request
    raw = "https://raw.githubusercontent.com/omidmokri/coinkurd/main/data/"
    news = json.load(urllib.request.urlopen(raw + "news.json", timeout=30))
    cal = json.load(urllib.request.urlopen(raw + "ecocal.json", timeout=30))
    now = time.time()
    picked = pick_news(news, now)
    lines = shorten(picked, None)
    body, n = news_post(lines, now)
    assert len(body) <= LIMIT and n >= 20, (len(body), n)
    assert not re.search(r"(?m)^[━─—➖_=~\-]{3,}$", body)
    print(f"news list: {len(picked)} stories, {n} lines in {len(body)} chars")
    last = max(ev["t"] for ev in cal["events"])
    wk = week_post(cal["events"], last - 3600)
    assert wk and len(wk) <= LIMIT
    print("week post:", len(wk), "chars")
    print(wk[:600])
    print("ok")


if __name__ == "__main__":
    _selftest()
