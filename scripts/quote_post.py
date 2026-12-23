# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
The day's quote in @Coin_Kurd (.github/workflows/quote-post.yml): Omid Dabbaghchi Mokri's 1000 quotes about markets
(data/quotes/fa.json), one a day, in order 1, 2, 3 … (after 1000 it starts again at 1).

One post = the picture AND the whole text in one message (owner's rule, 2026-12-22): the card is drawn in the
channel's «quote» design (cardstyles.quote: one sentence, oversized, over a deep gradient, the logo, the date and the
brand footer), and the caption holds the quote in «», the author line, a short hashtag line and the channel's usual
social links (bot_videos.SIG). If the card cannot be drawn cleanly (Persian shaping broken, the text would be cut),
nothing is sent in that run: never text without its picture, never a picture without its text.

State: quote_post.json on the refbot-state branch = {"last": <number posted>, "day": "YYYY-MM-DD" (UTC), ...}.
A second run on a day that already has its post does nothing.

  DRY=1 python scripts/quote_post.py [--n 17] [--out /tmp/quote_card.jpg]
        builds the card and the caption of the next quote (or of --n), saves the card, prints the caption,
        sends nothing and leaves the state alone.
"""
import argparse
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
log = logging.getLogger("quote_post")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "quotes", "fa.json")
STATE = os.environ.get("QP_STATE", "state/quote_post.json")
DRY = os.environ.get("DRY", "") in ("1", "true", "yes")
N = 1000
TEH = timezone(timedelta(hours=3, minutes=30))          # Iran keeps +03:30 all year
AUTHOR_FA = "امید دباغچی مکری"
TAGS = ["#سخن_روز", "#امید_دباغچی_مکری"]


# ------------------------------------------------------------------------------------------------------------ data
def load():
    """→ (author name in Persian, {n: quote}) from data/quotes/fa.json"""
    d = json.load(open(DATA, encoding="utf-8"))
    by = {q["n"]: q for q in d.get("quotes") or [] if isinstance(q.get("n"), int) and (q.get("t") or "").strip()}
    author = ((d.get("author") or {}).get("fa") or AUTHOR_FA).strip()
    return author, by


def next_number(st):
    last = st.get("last") if isinstance(st.get("last"), int) else 0
    return last % N + 1


def hashtag(cat):
    """'فلسفه‌ی ارزش' → '#فلسفه‌ی_ارزش' (letters, digits, ZWNJ and _ only, as Telegram reads a hashtag)"""
    t = re.sub(r"[^\w\u200c]+", "_", (cat or "").strip()).strip("_")
    t = re.sub(r"_+", "_", t)
    return "#" + t if t else ""


# --------------------------------------------------------------------------------------------------------- caption
def caption(q, author):
    tags = [TAGS[0]]
    ct = hashtag(q.get("c"))
    if ct and ct not in TAGS:
        tags.append(ct)
    tags.append(TAGS[1])
    from bot_videos import SIG                         # the same social links as the channel's other posts
    body = ("💬 <b>سخن روز</b>\n\n"
            f"<b>«{html.escape(q['t'].strip(), quote=False)}»</b>\n\n"
            f"— {html.escape(author, quote=False)}\n\n"
            + " ".join(tags) + "\n\n" + SIG)
    return body


# ------------------------------------------------------------------------------------------------------------ card
def card(q, author, when=None):
    """the quote card in the channel's «quote» design → JPEG bytes. Raises when it cannot be drawn whole and right."""
    import infocard as IC
    import cardstyles as CS
    if IC.mode() is None:
        raise IC.TextError("Persian shaping is not available")
    n = q["n"]
    content = IC._check_content({"badge": "سخن روز", "title": author,
                                 "quick": q["t"].strip(), "card_head": "", "card": [], "term": []})
    # the design fits the sentence in up to six lines and would cut the rest with «…»: a quote is never cut
    W = CS.W - 2 * CS.M - 20
    _, _, lines = IC.fit(content["quick"], (66, 60, 54, 48, 44), W, 6)
    if " ".join(lines).replace(" …", "").split() != content["quick"].split():
        raise IC.TextError(f"quote {n} does not fit the card whole")
    ink = CS.INKS[(n - 1) % len(CS.INKS)]               # the colour turns every day
    rnd = random.Random(n)
    mk = {"at": (when or datetime.now(TEH))}
    im = CS.quote(content, mk, ink, rnd)
    buf = io.BytesIO()
    im.convert("RGB").save(buf, "JPEG", quality=93, optimize=True, subsampling=0)
    data = buf.getvalue()
    if len(data) < 20000:
        raise RuntimeError(f"quote {n}: the card came out empty ({len(data)} bytes)")
    return data


# ------------------------------------------------------------------------------------------------------------ main
def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, help="dry runs only: build this quote instead of the next one")
    ap.add_argument("--out", default=os.environ.get("QP_OUT", "/tmp/quote_card.jpg"))
    a = ap.parse_args(argv)
    if a.n and not DRY:
        raise SystemExit("--n is for dry runs (DRY=1) only")
    try:
        st = json.load(open(STATE, encoding="utf-8"))
    except Exception:
        st = {}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if st.get("day") == today and not DRY:
        print(f"today's quote is already posted: {st.get('last')}")
        return 0
    author, by = load()
    n = a.n or next_number(st)
    q = by.get(n)
    if not q:
        print(f"quote {n} is missing from {DATA}; nothing sent")
        return 1
    try:
        img = card(q, author)
    except Exception as ex:                             # no picture → no post (owner's rule)
        print(f"quote {n}: the card could not be made ({ex}); nothing sent")
        return 1
    cap = caption(q, author)
    import post_unit as PU
    if not PU.fits_caption(cap):
        print(f"quote {n}: the caption is longer than a photo caption allows; nothing sent")
        return 1
    if DRY:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        open(a.out, "wb").write(img)
        print(f"DRY: quote {n} — card {len(img)} bytes → {a.out}; caption {PU.units(PU.plain(cap))} characters")
        print("----- CAPTION -----\n" + cap + "\n----- END -----")
        return 0
    import refbot as R
    r = R.group_send(R.CHANNEL, cap, image=img)          # one message: sendPhoto with the whole text as its caption
    if not (r or {}).get("ok"):
        print(f"quote {n} not sent: {(r or {}).get('description')}")
        return 1
    mid = (r.get("result") or {}).get("message_id")
    st.update({"last": n, "day": today, "msg": mid, "at": datetime.now(timezone.utc).isoformat(timespec="seconds")})
    os.makedirs(os.path.dirname(STATE) or ".", exist_ok=True)
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"sent: {R.CHANNEL} message {mid} — quote {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
