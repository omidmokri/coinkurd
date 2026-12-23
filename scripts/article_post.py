# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
Each new article in @Coin_Kurd (.github/workflows/article-post.yml): when one of Omid Dabbaghchi Mokri's scheduled
articles (data/articles/a*.json, one every 4 hours, field publish_at) has come out on entekhab.net, it goes to the
channel as ONE message: a card in the channel's «paper» design (badge, the article's title, its lead line, the date,
the logo and the brand footer) with the whole text as its caption: the title, the lead, author · reading time ·
sources, the article's entekhab.net link, «educational, not financial advice», four hashtags from the article and the
channel's usual social links (bot_videos.SIG).

Owner's rules kept: never text without its picture, never a picture without its text (no card → no post that run);
the link goes out only once the article's page is live on the site (else the next run tries again).

State: article_post.json on the refbot-state branch = {"done": [slug, …], "last": slug, "msg": id, "at": iso}.
An article is sent once; articles that came out before START are never sent; one older than MAX_AGE is skipped
(so a long outage does not flood the channel). One article a run.

  DRY=1 python scripts/article_post.py [--slug a0205-…] [--out /tmp/article_card.jpg]
        builds the card and the caption of the next article due (or of --slug), saves the card, prints the
        caption, sends nothing and leaves the state alone.
"""
import argparse
import glob
import html
import io
import json
import logging
import os
import random
import re
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger("article_post")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADIR = os.path.join(ROOT, "data", "articles")
STATE = os.environ.get("AP_STATE", "state/article_post.json")
DRY = os.environ.get("DRY", "") in ("1", "true", "yes")
SITE = "https://entekhab.net"
START = datetime(2026, 12, 23, 20, 0, tzinfo=timezone.utc)   # the first slot after the owner asked (Dec 23 18:51 UTC)
MAX_AGE = timedelta(hours=26)
TEH = timezone(timedelta(hours=3, minutes=30))
AUTHOR_FA = "امید دباغچی مکری"

CAT_FA = {"stocks": "سهام", "forex": "فارکس", "commodities": "کالاها", "indices": "شاخص‌ها", "crypto": "کریپتو",
          "macro": "اقتصاد کلان", "risk": "مدیریت ریسک", "psychology": "روان‌شناسی ترید", "method": "روش و ابزار"}
MARKET_FA = {"SPX": "اس اند پی ۵۰۰", "US10Y": "اوراق خزانه آمریکا", "DXY": "شاخص دلار", "BTC": "بیت کوین",
             "VIX": "شاخص ترس", "NDX": "نزدک", "IXIC": "نزدک", "EURUSD": "یورو دلار", "USDJPY": "دلار ین",
             "GOLD": "طلا", "ETH": "اتریوم", "OIL": "نفت", "BRENT": "نفت برنت", "RUT": "راسل ۲۰۰۰",
             "GBPUSD": "پوند دلار", "COPPER": "مس", "NATGAS": "گاز طبیعی", "NVDA": "انویدیا", "SILVER": "نقره",
             "SOL": "سولانا", "SSEC": "بورس شانگهای", "AAPL": "اپل", "NIFTY": "نیفتی ۵۰", "DJI": "داوجونز",
             "PLAT": "پلاتین", "MSFT": "مایکروسافت", "ASX": "بورس استرالیا", "HSI": "هانگ سنگ", "TSLA": "تسلا",
             "KOSPI": "کوسپی", "STOXX": "استاکس اروپا", "N225": "نیکی ۲۲۵", "TSX": "بورس تورنتو", "DAX": "داکس",
             "AMZN": "آمازون", "META": "متا", "FTSE": "فوتسی", "GOOGL": "گوگل", "BNB": "بی ان بی"}
FA_DIG = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


# ------------------------------------------------------------------------------------------------------------ data
def when(a):
    try:
        return datetime.fromisoformat(str(a.get("publish_at") or "").replace("Z", "+00:00"))
    except ValueError:
        return None


def articles():
    """→ the owner's queue articles that have a publish time, oldest first"""
    out = []
    for f in glob.glob(os.path.join(ADIR, "a[0-9][0-9][0-9][0-9]-*.json")):
        try:
            a = json.load(open(f, encoding="utf-8"))
        except Exception:
            continue
        t = when(a)
        if t and a.get("queue_n") and (a.get("text") or {}).get("fa", {}).get("title"):
            out.append((t, a))
    return [a for _, a in sorted(out, key=lambda x: x[0])]


def fa(s):
    """Persian digits, as the site shows them"""
    return (s or "").translate(FA_DIG)


def url(a):
    return f"{SITE}/learn/articles/{a['slug']}/"


def hashtag(s):
    """'اس اند پی ۵۰۰' → '#اس_اند_پی_۵۰۰' (letters, digits, ZWNJ and _ only, as Telegram reads a hashtag)"""
    t = re.sub(r"[^\w\u200c]+", "_", (s or "").strip()).strip("_")
    return "#" + re.sub(r"_+", "_", t) if t else ""


def tags(a):
    """four hashtags from the article: its subject, its markets, then the series"""
    out = [hashtag(CAT_FA.get(a.get("cat"), ""))]
    out += [hashtag(MARKET_FA[m]) for m in a.get("markets") or [] if m in MARKET_FA]
    out += ["#آموزش_بازارهای_مالی", "#مقاله_آموزشی", "#امید_دباغچی_مکری"]
    seen = []
    for t in out:
        if t and t not in seen:
            seen.append(t)
    return seen[:4]


# --------------------------------------------------------------------------------------------------------- caption
def caption(a):
    t = a["text"]["fa"]
    e = lambda s: html.escape((s or "").strip(), quote=False)
    meta = f"✍️ {AUTHOR_FA} · ⏱ {str(a.get('read_min') or 5).translate(FA_DIG)} دقیقه مطالعه · " \
           f"📚 {str(len(a.get('refs') or [])).translate(FA_DIG)} منبع"
    from bot_videos import SIG                         # the same social links as the channel's other posts
    return ("📖 <b>مقالهٔ تازه در سایت انتخاب</b>\n\n"
            f"<b>{e(fa(t['title']))}</b>\n\n"
            f"{e(fa(t.get('dek')))}\n\n"
            f"{meta}\n\n"
            f"🔗 متن کامل مقاله: <a href=\"{html.escape(url(a))}\">entekhab.net</a>\n"
            "آموزشی است، توصیهٔ مالی نیست.\n\n"
            + " ".join(tags(a)) + "\n\n" + SIG)


# ------------------------------------------------------------------------------------------------------------ card
def card(a):
    """the article card in the channel's «paper» design → JPEG bytes. Raises when it cannot be drawn whole and right."""
    import infocard as IC
    import cardstyles as CS
    if IC.mode() is None:
        raise IC.TextError("Persian shaping is not available")
    t = a["text"]["fa"]
    W = CS.W - 2 * CS.M
    pts = []                                                                # up to three checklist steps that fit whole
    for x in t.get("checklist") or []:
        x = fa(x).strip()
        _, _, pl = IC.fit(x, (36, 33, 30, 28), W - 100, 2)
        if " ".join(pl).replace(" …", "").split() == x.split():
            pts.append(x)
        if len(pts) == 3:
            break
    content = IC._check_content({"badge": "مقالهٔ آموزشی", "title": fa(t["title"]).strip(),
                                 "quick": fa(t.get("dek") or "").strip(), "card_head": "", "card": pts, "term": []})
    _, _, ls = IC.fit(content["title"], (84, 76, 68, 60, 54), W, 4)       # the sizes paper() tries for the title
    if " ".join(ls).replace(" …", "").split() != content["title"].split():
        raise IC.TextError("the title does not fit the card whole")
    _, _, ql = IC.fit(content["quick"], (34, 31, 28), W - 56, 3)           # and for the lead line
    if content["quick"] and " ".join(ql).replace(" …", "").split() != content["quick"].split():
        content["quick"] = ""                                               # a lead that would be cut stays off the card
    n = int(a.get("queue_n") or 1)
    ink = CS.INKS[(n - 1) % len(CS.INKS)]
    im = CS.paper(content, {"at": when(a).astimezone(TEH)}, ink, random.Random(n))
    buf = io.BytesIO()
    im.convert("RGB").save(buf, "JPEG", quality=93, optimize=True, subsampling=0)
    data = buf.getvalue()
    if len(data) < 20000:
        raise RuntimeError(f"{a['slug']}: the card came out empty ({len(data)} bytes)")
    return data


def live(a):
    """the article's page is on the site (so the link in the post works)"""
    import requests
    try:
        r = requests.get(url(a), timeout=30, headers={"User-Agent": "entekhab-article-post"})
        return r.status_code == 200 and a["slug"] in r.url and "<h1" in r.text
    except Exception as ex:
        log.warning("live check %s: %s", a["slug"], ex)
        return False


# ------------------------------------------------------------------------------------------------------------ main
def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--slug", help="dry runs only: build this article instead of the next one due")
    ap.add_argument("--out", default=os.environ.get("AP_OUT", "/tmp/article_card.jpg"))
    o = ap.parse_args(argv)
    if o.slug and not DRY:
        raise SystemExit("--slug is for dry runs (DRY=1) only")
    try:
        st = json.load(open(STATE, encoding="utf-8"))
    except Exception:
        st = {}
    done = set(st.get("done") or [])
    now = datetime.now(timezone.utc)
    al = articles()
    if o.slug:
        due = [a for a in al if a["slug"] == o.slug]
    else:
        due = [a for a in al if START <= when(a) <= now and a["slug"] not in done]
    if not due:
        print("no article due")
        return 0
    a = due[0]
    if not o.slug and now - when(a) > MAX_AGE:            # too old to announce as new: skip it, go on next run
        done.add(a["slug"])
        st["done"] = sorted(done)
        if not DRY:
            json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"{a['slug']}: came out {when(a):%Y-%m-%d %H:%M} UTC, too long ago; skipped")
        return 0
    try:
        img = card(a)
    except Exception as ex:                               # no picture → no post (owner's rule)
        print(f"{a['slug']}: the card could not be made ({ex}); nothing sent")
        return 1
    cap = caption(a)
    import post_unit as PU
    if not PU.fits_caption(cap):
        print(f"{a['slug']}: the caption is longer than a photo caption allows; nothing sent")
        return 1
    if DRY:
        os.makedirs(os.path.dirname(os.path.abspath(o.out)), exist_ok=True)
        open(o.out, "wb").write(img)
        print(f"DRY: {a['slug']} — card {len(img)} bytes → {o.out}; caption {PU.units(PU.plain(cap))} characters")
        print("----- CAPTION -----\n" + cap + "\n----- END -----")
        return 0
    if not live(a):
        print(f"{a['slug']}: the page is not on the site yet; next run")
        return 0
    import refbot as R
    r = R.group_send(R.CHANNEL, cap, image=img)          # one message: sendPhoto with the whole text as its caption
    if not (r or {}).get("ok"):
        print(f"{a['slug']} not sent: {(r or {}).get('description')}")
        return 1
    mid = (r.get("result") or {}).get("message_id")
    done.add(a["slug"])
    st.update({"done": sorted(done), "last": a["slug"], "msg": mid, "at": now.isoformat(timespec="seconds")})
    os.makedirs(os.path.dirname(STATE) or ".", exist_ok=True)
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"sent: {R.CHANNEL} message {mid} — {a['slug']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
