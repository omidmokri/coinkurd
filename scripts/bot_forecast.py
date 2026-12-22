"""One article a day for the forecasts topic of @Coin_Kurd_Group: an event of the coming year that the prediction
markets already price above 50%, in any field (economy, politics, technology, crypto, science, sport, ...).

Owner, 2026-12-14: «بر اساس احتمالات قبل از وقوع برای سال آتی بدون اینکه پست تکراری بنویس باید بتونه پیش‌بینی‌هایی
که بالای 50% هستند رو در تمامی زمینه‌ها ببینه و براشون مقاله‌ای با 2850 کاراکتر ... بنویسه و پست کنه، در روز یک عدد»,
with a title, emoji, four hashtags and the social links at the end, in topic t.me/Coin_Kurd_Group/108315.

1. candidates: open markets on Polymarket (and Kalshi as a reserve) that close within the next year, with real
   volume and a leading outcome priced between 51% and 96%
2. no repeats: an event, a market or a topic close to an earlier one (word overlap) is never taken twice, and the
   field rotates (the last three posts' fields are avoided while another field has candidates)
3. facts: the market's own rules, odds, weekly change and volume, plus recent headlines from Google News
4. the article (about 2850 characters) is written from those facts only and must pass check() before it is sent
5. the dossier card (infocard) is drawn from it when the Persian text verifies; otherwise text only

State: forecast.json on the refbot-state branch (no user data).
"""
import html
import json
import logging
import os
import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from urllib.parse import quote_plus

import requests

import ai

log = logging.getLogger("forecast")

TOPIC = int(os.environ.get("FORECAST_TOPIC", "108315"))
MIN_P, MAX_P = 0.51, 0.96
MIN_VOLUME = 20000
LEN_MIN, LEN_MAX = 2450, 3300          # the article itself, without the social links (target 2850)
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}
RAW = "https://raw.githubusercontent.com/" + os.environ.get("GITHUB_REPOSITORY", "omidmokri/coinkurd") + "/main/"
# subjects the channel does not write a "will it happen" article about
SKIP = re.compile(r"\b(die|dies|death|dead|assassinat\w*|killed|murder|suicide|pregnan\w*|arrest\w*|sex\w*|"
                  r"porn\w*|rape|shooting|nuclear (?:weapon|strike|detonation)|tweets?|posts? on x)\b", re.I)
# small token launches and the like interest few readers; the article is for a broad audience
NICHE = re.compile(r"\b(fdv|airdrop|token launch|launch a token|pre-?market|tge|points program|mindshare|"
                   r"kaito|pump\.fun|memecoin|holders|followers|subscribers|mentions?|say \"|said)\b", re.I)
SPORT = re.compile(r"\b(vs\.?|beat|win on|match|game \d|fight|ufc|nfl|nba|nhl|mlb|epl|premier league)\b", re.I)
STOP = set("the a an of to in on for and with is are as at by from will be before after than more less by end "
           "2026 2027 2028 does do any who what which or not its it this that his her their".split())
FA_DIG = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


def fa(x):
    return str(x).translate(FA_DIG)


def words(t):
    return {w for w in re.findall(r"[a-z0-9]+", (t or "").lower()) if w not in STOP and len(w) > 2}


def _jl(v):
    if isinstance(v, list):
        return v
    try:
        return json.loads(v or "[]")
    except ValueError:
        return []


def _when(s):
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


# ------------------------------------------------------------------ 1. candidates
def polymarket(now):
    out = []
    lo, hi = now + timedelta(days=45), now + timedelta(days=400)
    for off in (0, 200, 400):
        try:
            r = requests.get("https://gamma-api.polymarket.com/events", headers=UA, timeout=40, params={
                "active": "true", "closed": "false", "archived": "false", "order": "volume", "ascending": "false",
                "limit": 200, "offset": off, "end_date_min": lo.isoformat(), "end_date_max": hi.isoformat()})
            r.raise_for_status()
            evs = r.json()
        except Exception as ex:
            log.warning("polymarket: %s", ex)
            break
        if not evs:
            break
        for ev in evs:
            tags = [t.get("label", "") for t in ev.get("tags") or [] if isinstance(t, dict)]
            for m in ev.get("markets") or []:
                if m.get("closed") or not m.get("active", True):
                    continue
                outs, prices = _jl(m.get("outcomes")), [float(x) for x in _jl(m.get("outcomePrices")) or []]
                if len(outs) != 2 or len(prices) != 2 or outs[0].lower() != "yes":
                    continue
                end = _when(m.get("endDate") or ev.get("endDate"))
                if not end or not (lo <= end <= hi):
                    continue
                p = prices[0]
                vol = float(m.get("volumeNum") or m.get("volume") or 0)
                if not (MIN_P <= p <= MAX_P) or vol < MIN_VOLUME:
                    continue
                if NICHE.search((m.get("question") or "") + " " + (ev.get("title") or "")):
                    continue
                out.append({"evol": float(ev.get("volume") or 0), "comments": int(ev.get("commentCount") or 0),
                    "src": "پالی‌مارکت", "id": "pm:" + str(m.get("id")), "event": "pm:" + str(ev.get("id")),
                    "q": m.get("question") or ev.get("title") or "", "event_title": ev.get("title") or "",
                    "rules": (m.get("description") or ev.get("description") or "")[:1800],
                    "p": p, "week": m.get("oneWeekPriceChange"), "month": m.get("oneMonthPriceChange"),
                    "vol": vol, "end": end.isoformat(), "tags": tags,
                    "field": field(tags, (m.get("question") or "") + " " + (ev.get("title") or "")),
                })
    return out


def kalshi(now):
    out = []
    lo, hi = now + timedelta(days=45), now + timedelta(days=400)
    cursor = ""
    for _ in range(3):
        try:
            r = requests.get("https://api.elections.kalshi.com/trade-api/v2/events", headers=UA, timeout=40, params={
                "status": "open", "with_nested_markets": "true", "limit": 200, **({"cursor": cursor} if cursor else {})})
            r.raise_for_status()
            d = r.json()
        except Exception as ex:
            log.warning("kalshi: %s", ex)
            break
        for ev in d.get("events") or []:
            for m in ev.get("markets") or []:
                end = _when(m.get("close_time") or m.get("expiration_time"))
                if not end or not (lo <= end <= hi):
                    continue
                bid, ask = m.get("yes_bid") or 0, m.get("yes_ask") or 0
                p = ((bid + ask) / 2 if bid and ask else (m.get("last_price") or 0)) / 100
                vol = float(m.get("volume") or 0)          # contracts of $1
                if not (MIN_P <= p <= MAX_P) or vol < MIN_VOLUME:
                    continue
                q = m.get("title") or ev.get("title") or ""
                if m.get("yes_sub_title") and m["yes_sub_title"] not in q:
                    q = f"{ev.get('title') or q}: {m['yes_sub_title']}"
                out.append({
                    "src": "کالشی", "id": "ks:" + str(m.get("ticker")), "event": "ks:" + str(ev.get("event_ticker")),
                    "q": q, "event_title": ev.get("title") or "", "rules": (m.get("rules_primary") or "")[:1800],
                    "p": p, "week": None, "month": None, "vol": vol, "end": end.isoformat(),
                    "tags": [ev.get("category") or ""], "field": field([ev.get("category") or ""], q),
                })
        cursor = d.get("cursor") if isinstance(d, dict) else ""
        if not cursor:
            break
    return out


FIELDS = [  # (field, words in tags or the question)
    ("کریپتو", r"\b(crypto\w*|bitcoin|ethereum|solana|btc|eth|xrp|stablecoins?|etfs?|microstrategy|coinbase)\b"),
    ("اقتصاد", r"\b(econom\w*|fed|rates?|inflation|recession|gdp|tariffs?|stocks?|s&p|nasdaq|oil|gold|business|"
              r"finance|ipo|bubble)\b"),
    ("فناوری", r"\b(tech\w*|ai|openai|apple|google|nvidia|tesla|spacex|chips?|software|gpt\w*)\b"),
    ("علم و فضا", r"science|space|nasa|moon|mars|climate|temperature|weather|hurricane|pandemic|health|vaccine"),
    ("سیاست جهان", r"politic|election|president|prime minister|parliament|congress|senate|trump|war|ceasefire|"
                   r"nato|ukraine|russia|china|israel|iran|geopolit|world|government"),
    ("ورزش", r"sport|football|soccer|world cup|olympic|tennis|formula|f1|champions|league|cup"),
    ("فرهنگ و سرگرمی", r"culture|movie|film|oscar|music|grammy|award|box office|celebrit|netflix|game"),
]


def field(tags, q):
    t = " ".join(tags).lower() + " " + (q or "").lower()
    for name, rx in FIELDS:
        if re.search(rx, t):
            return name
    return "رویدادهای جهان"


def pick(st, cands):
    """the best fresh candidate: unused event and market, no topic close to an earlier post, a new field first"""
    used_ev, used_m = set(st.get("events", [])), set(st.get("markets", []))
    old = [set(w) for w in st.get("words", [])]
    recent_fields = [p.get("field") for p in st.get("posts", [])[:3]]
    fresh = []
    for c in cands:
        if c["event"] in used_ev or c["id"] in used_m or SKIP.search(c["q"]) or len(c["q"]) < 15:
            continue
        if c["field"] == "ورزش" and SPORT.search(c["q"]) and "cup" not in c["q"].lower():
            continue                                   # a single match is not a year-ahead forecast
        w = words(c["q"] + " " + c["event_title"])
        if any(len(w & o) / max(1, min(len(w), len(o))) >= 0.6 for o in old if o):
            continue
        fresh.append(c)
    if not fresh:
        return []
    # one market per event among the candidates: the one priced most decisively
    best = {}
    for c in fresh:
        b = best.get(c["event"])
        if not b or c["vol"] > b["vol"]:
            best[c["event"]] = c
    fresh = list(best.values())
    newf = [c for c in fresh if c["field"] not in recent_fields]
    pool = newf or fresh
    # big markets first; a probability far from a coin toss is a clearer forecast
    pool.sort(key=lambda c: (c.get("evol") or c["vol"]) * (0.6 + abs(c["p"] - 0.5)), reverse=True)
    return pool[:8]


# ------------------------------------------------------------------ 3. facts
def news(q, n=6):
    try:
        r = requests.get("https://news.google.com/rss/search?q=" + quote_plus(q[:120]) + "&hl=en-US&gl=US&ceid=US:en",
                         headers=UA, timeout=30)
        root = ET.fromstring(r.content)
    except Exception as ex:
        log.info("news for %r: %s", q[:60], ex)
        return []
    out = []
    for it in root.iter("item"):
        t = (it.findtext("title") or "").strip()
        d = re.sub(r"<[^>]+>", " ", it.findtext("description") or "")
        when = (it.findtext("pubDate") or "").strip()
        if t:
            out.append(f"- {t} ({when}) {html.unescape(d).strip()[:220]}")
        if len(out) >= n:
            break
    return out


def money(v):
    if v >= 1e9:
        return fa(f"{v / 1e9:.1f}".replace(".", "٫")) + " میلیارد دلار"
    if v >= 1e6:
        return fa(f"{v / 1e6:.1f}".replace(".", "٫")) + " میلیون دلار"
    return fa(f"{v / 1e3:.0f}") + " هزار دلار"


def pts(x):
    v = float(x) * 100
    return ("افزایش " if v >= 0 else "کاهش ") + fa(f"{abs(v):.1f}".replace(".", "٫"))


def facts(c, now):
    end = _when(c["end"])
    pct = round(c["p"] * 100)
    lines = [
        f"پرسش بازار (انگلیسی): {c['q']}",
        f"عنوان رویداد: {c['event_title']}",
        f"منبع احتمال: بازار پیش‌بینی {c['src']}",
        f"احتمال «بله» امروز ({now:%Y-%m-%d}): {pct} درصد",
        f"تاریخ داوری و بسته شدن بازار: {end:%Y-%m-%d} (میلادی)" if end else "",
        f"حجم معاملات این بازار: {money(c['vol'])}",
    ]
    if c.get("week") not in (None, ""):
        lines.append(f"تغییر احتمال در هفتهٔ گذشته: {pts(c['week'])} واحد درصد")
    if c.get("month") not in (None, ""):
        lines.append(f"تغییر احتمال در ماه گذشته: {pts(c['month'])} واحد درصد")
    lines.append("قانون داوری بازار (انگلیسی): " + re.sub(r"\s+", " ", c["rules"]).strip())
    hl = news(c["event_title"] or c["q"], 8)
    if hl:
        lines.append("تیترهای خبری اخیر (انگلیسی):\n" + "\n".join(hl))
    return "\n".join(x for x in lines if x), pct, len(hl)


# ------------------------------------------------------------------ 4. the article
WRITE = """نقش تو سردبیر ارشد و تحلیلگر آینده‌پژوهی کانال تلگرامی «کوین کورد» است.
از داده‌های زیر یک مقالهٔ تلگرامی فوق‌حرفه‌ای به پارسی روان بنویس دربارهٔ رویدادی از سال آینده که بازار پیش‌بینی، پیش از وقوع، احتمالش را بالای ۵۰ درصد می‌داند.

قالب ثابت (دقیقاً همین ترتیب و همین سرتیترها):
خط ۱: یک ایموجی مناسب موضوع و بعد تیتر جذاب و دقیق خودِ پیش‌بینی، همه داخل <b></b>

🎲 <b>احتمال امروز</b>
یک خط: عدد احتمال دقیقاً همان‌طور که در داده آمده با علامت ٪، نام بازار پیش‌بینی و تاریخ بسته شدن بازار

⚡️ <b>در ۳ ثانیه</b>
یک جملهٔ کوبنده که کل پیش‌بینی را می‌گوید

📊 <b>عددهایی که باید بدانی</b>
۳ تا ۴ خط کوتاه با بولت •، هر کدام یک عدد واقعی از داده و معنی آن، کلمهٔ کلیدی هر خط داخل <b></b>

🧭 <b>چرا بازار به آن باور دارد</b>
۳ تا ۴ خط: دلیل‌هایی که از قانون بازار و تیترهای خبری درمی‌آید

⚖️ <b>دو روی سکه</b>
🟢 یک تا دو خط: چه چیزی وقوعش را قطعی‌تر می‌کند
🔴 یک تا دو خط: چه چیزی می‌تواند پیش‌بینی را بشکند

🌍 <b>اگر رخ بدهد، چه چیزی عوض می‌شود</b>
۲ تا ۳ خط دربارهٔ پیامد برای اقتصاد جهان و زندگی مردم

🎯 <b>برای کیف پول تو یعنی چه؟</b>
۱ تا ۲ خط دربارهٔ اثر احتمالی بر بیت‌کوین، طلا، دلار یا بازارها، بدون توصیهٔ مستقیم خرید یا فروش

💬 یک سؤال برای کامنت که بحث راه بیندازد
خط آخر: دقیقاً چهار هشتگ پارسی (کلمه‌ها با _ به هم وصل شوند)

قانون‌های قطعی:
- کل متن بین ۲۷۰۰ و ۳۰۰۰ کاراکتر باشد (حدود ۲۸۵۰)؛ متن کوتاه‌تر پذیرفته نمی‌شود، پس هر بخش را کامل بنویس
- هر دلیل و ادعا باید از قانون بازار یا یکی از تیترهای خبری بیاید؛ جمله‌های کلی و پرکننده و ادعای بی‌پشتوانه ننویس
- عدد احتمال را دقیقاً همان عدد داده بنویس؛ هیچ عدد، تاریخ، نام یا رویدادی از خودت نساز؛ فقط از داده‌ها
- زمان رویداد را با همان تاریخ داوری بازار بگو (ماه و سال میلادی)، نه با عبارت مبهم «سال آینده»
- نام هیچ رسانه یا خبرگزاری را ننویس؛ فقط نام بازار پیش‌بینی در بخش «احتمال امروز» می‌آید
- عددها را با رقم فارسی و جداکنندهٔ فارسی بنویس (۱۲٬۵۰۰ و ۲٫۵)
- احتمال بازار را پیش‌بینی بازار بنام، نه قطعیت؛ از اغراق دروغ پرهیز کن
- هیچ حرف لاتین ننویس (نام‌ها و اصطلاح‌ها را به پارسی بنویس)؛ عددها با رقم فارسی
- هیچ لینک ننویس و نام کانال، سایت یا ربات را ننویس؛ امضا را خود ربات اضافه می‌کند
- بین بخش‌ها فقط یک خط خالی؛ هیچ خط جداکننده (━ یا ─ یا — یا ➖) ننویس
- فقط از تگ <b> برای برجسته کردن استفاده کن؛ هیچ تگ دیگری و هیچ علامت < یا > تنها
- آخر خط‌ها نقطه نگذار
- فقط خود مقاله را بنویس"""

HEADS = ["احتمال امروز", "در ۳ ثانیه", "عددهایی که باید بدانی", "چرا بازار به آن باور دارد", "دو روی سکه",
         "اگر رخ بدهد، چه چیزی عوض می‌شود", "برای کیف پول تو یعنی چه؟"]
EMOJI_START = re.compile(r"^[\U0001F000-\U0001FAFF☀-➿⬀-⯿←-⇿㊗㊙©®]")


def check(text, pct):
    p = []
    if not (LEN_MIN <= len(text) <= LEN_MAX):
        p.append(f"طول متن {fa(len(text))} کاراکتر است؛ باید بین ۲۷۰۰ و ۳۰۰۰ باشد")
    plain = re.sub(r"</?b>", "", text)
    if re.search(r"[A-Za-z]", plain):
        p.append("این کلمه‌های لاتین را به پارسی بنویس: " + "، ".join(sorted(set(re.findall(r"[A-Za-z]+", plain)))[:8]))
    bare = text.replace("<b>", "").replace("</b>", "")
    if "<" in bare or ">" in bare:
        p.append("هیچ تگ یا علامت < و > جز <b> مجاز نیست")
    if text.count("<b>") != text.count("</b>"):
        p.append("تگ‌های <b> باید بسته شوند")
    lines = [x for x in text.split("\n") if x.strip()]
    first = lines[0].strip() if lines else ""
    inner = re.sub(r"</?b>", "", first).strip()
    if not (first.startswith("<b>") and first.endswith("</b>")) or len(inner) < 14:
        p.append("خط اول باید تیتر داخل <b></b> باشد")
    elif not EMOJI_START.match(inner):
        p.append("تیتر باید با یک ایموجی شروع شود")
    last = lines[-1] if lines else ""
    if len(re.findall(r"#\S+", text)) != 4 or len(re.findall(r"#\S+", last)) != 4:
        p.append("دقیقاً چهار هشتگ، همه در خط آخر")
    miss = [h for h in HEADS if h not in plain]
    if miss:
        p.append("این سرتیترها نیامده: " + "، ".join(miss))
    if fa(pct) not in plain and str(pct) not in plain:
        p.append(f"عدد احتمال باید دقیقاً {fa(pct)}٪ باشد")
    if re.search(r"^\s*[━─—➖_=]{3,}\s*$", text, re.M):
        p.append("خط جداکننده ننویس")
    if re.search(r"کوین\s*کورد|https?://|t\.me", plain):
        p.append("نام کانال یا لینک نباید در متن بیاید")
    return p


def _gen(prompt):
    """a full flash model first (the light ones break long forms), on any key with quota; then the run's model"""
    names = [m for m in ai.fallbacks() + [ai.model()] if re.fullmatch(r"gemini-\d+(?:\.\d+)?-flash", m)]
    for m in dict.fromkeys(names):
        for k in ai.live_keys(m)[:4]:
            try:
                out = ai.generate_with(k, prompt, temperature=0.45, max_tokens=6000, mname=m)
                if out:
                    log.info("forecast written by %s", m)
                    return out
            except Exception as ex:                  # noqa: BLE001
                if re.search(r"404|not found|unsupported", str(ex), re.I):
                    break
    return ai.generate(prompt, temperature=0.45, max_tokens=6000)


def tidy(t):
    """form only, never content: the headline line, unbalanced bold, the four hashtags on the last line"""
    t = re.sub(r"^```\w*|```$", "", (t or "").strip()).strip()
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)            # markdown bold the model sometimes uses
    lines = [ln.rstrip().rstrip(".") for ln in t.split("\n")]
    lines = [ln if ln.count("<b>") == ln.count("</b>") else re.sub(r"</?b>", "", ln) for ln in lines]
    while lines and not lines[0].strip():
        lines.pop(0)
    if lines:
        head = re.sub(r"</?b>|^#+\s*|^\W*تیتر\s*[:：]\s*", "", lines[0]).strip()
        if head and not EMOJI_START.match(head):
            head = "🔮 " + head
        lines[0] = "<b>" + head + "</b>"
    body = "\n".join(lines[1:])
    tags = list(dict.fromkeys(re.findall(r"#[^\s#]+", body)))
    if len(tags) >= 4:
        body = re.sub(r"[ \t]*#[^\s#]+", "", body)
        body = "\n".join(ln for ln in body.split("\n") if ln.strip() or True).rstrip()
        body = re.sub(r"\n[ \t]+\n", "\n\n", body).rstrip() + "\n\n" + " ".join(tags[:4])
    t = "\n".join([lines[0], body]) if lines else ""
    t = re.sub(r"\n{3,}", "\n\n", t).strip().translate(FA_DIG)
    t = re.sub(r"(?<=[۰-۹]),(?=[۰-۹]{3})", "٬", t)          # thousands mark
    return re.sub(r"(?<=[۰-۹])\.(?=[۰-۹])", "٫", t)          # decimal mark


def write(c, now, tries=3):
    data, pct, nh = facts(c, now)
    if nh < 3:                                      # too little reported about it to write facts, not filler
        return None, [f"only {nh} news items"]
    base = WRITE + f"\n\nامروز {now:%Y-%m-%d} است و «سال آینده» یعنی ۱۲ ماه پیش رو.\n\nداده‌ها:\n" + data
    prompt, post, pr = base, "", []
    for _ in range(tries):
        try:
            post = tidy(_gen(prompt))
        except Exception as ex:
            log.warning("forecast generation failed: %s", ex)
            return None, pr
        pr = check(post, pct)
        if not pr:
            return post, []
        log.info("forecast draft rejected: %s", pr[:3])
        prompt = base + "\n\nمقالهٔ قبلی این مشکل‌ها را داشت؛ کل مقاله را دوباره و درست بنویس:\n- " + "\n- ".join(pr) \
            + "\n\nمقالهٔ قبلی:\n" + post
    return None, pr


# ------------------------------------------------------------------ 5. card and sending
def card(post, pct=None):
    try:
        import infocard as IC
        content = IC.parse_dossier(post)
        content["badge"] = "پیش‌بینی سال آینده"
        if pct:                                      # the card's big number is the forecast's probability
            content["hero"] = (fa(pct) + "٪", "احتمال وقوع در بازار پیش‌بینی")
        return IC.render(content, mk=IC.market())
    except Exception as ex:                          # a broken picture is never published
        log.info("forecast card not made: %s", ex)
        return None


def publish(post, send_fn, chat, push_files=None, worktree="", pct=None):
    from bot_videos import SIG
    body = post + "\n\n" + SIG
    th = {"message_thread_id": TOPIC} if TOPIC else {}
    img = card(post, pct)
    if not img:
        import post_unit as PU
        img = PU.auto_card(body)
    if not img:
        log.warning("forecast held: no picture could be drawn")
        return {"ok": False, "description": "held: no picture could be drawn"}
    path = "data/forecastimg/" + datetime.now(timezone.utc).strftime("%Y%m%d%H%M") + ".jpg"
    # one message with the card and the whole text (owner's rule, 2026-12-22); held -> a few more tries
    r = {"ok": False}
    for attempt in range(4):
        r = send_fn(chat, body, image=img, image_path=path if attempt == 0 else None, **th)
        if r.get("ok") or not str(r.get("description") or "").startswith("held"):
            break
        time.sleep(60)
    return r


def run(st, send_fn, chat, dry=False, push_files=None, worktree="", now=None):
    """one article -> (post, sent result or None, candidate); st is changed only when a post was sent"""
    now = now or datetime.now(timezone.utc)
    cands = polymarket(now)
    if len(cands) < 20:
        cands += kalshi(now)
    log.info("candidates above 50%%: %d", len(cands))
    chosen = pick(st, cands)
    if dry:
        for c in chosen:
            log.info("pool: %.0f%% ev$%.0fk [%s] %s", c["p"] * 100, (c.get("evol") or c["vol"]) / 1e3, c["field"], c["q"][:90])
    for c in chosen:
        log.info("trying %s %.0f%% [%s] %s", c["id"], c["p"] * 100, c["field"], c["q"][:90])
        post, pr = write(c, now)
        if not post:
            log.info("dropped: %s", pr[:3])
            if not dry:
                st.setdefault("markets", []).append(c["id"])   # not tried again tomorrow
            continue
        if dry:
            return post, None, c
        r = publish(post, send_fn, chat, push_files, worktree, round(c["p"] * 100))
        if r.get("ok"):
            st.setdefault("events", []).append(c["event"])
            st.setdefault("markets", []).append(c["id"])
            st.setdefault("words", []).append(sorted(words(c["q"] + " " + c["event_title"])))
            st.setdefault("posts", []).insert(0, {
                "at": now.isoformat(), "id": c["id"], "q": c["q"], "p": round(c["p"] * 100), "field": c["field"],
                "msg_id": (r.get("result") or {}).get("message_id"), "title": post.split("\n", 1)[0]})
            for k, keep in (("events", 400), ("markets", 600), ("words", 365)):
                del st[k][:-keep]
            del st["posts"][120:]
        else:
            log.warning("forecast not sent: %s", r.get("description"))
        return post, r, c
    return None, None, None
