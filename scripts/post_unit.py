"""Author: Omid Dabbaghchi Mokri.
One post = one picture with its full text, in the channel (@Coin_Kurd) and the VIP channel.

Owner's rule, 2026-12-22: «هیچ مطلبی نباید اینگونه ارسال شود بدون عکس و یا فقط عکس بدون مطلب». Every post the bots
send there goes out as ONE message that holds both the picture and the whole text:
  * text that fits a caption (Telegram: 1024 characters)  -> the picture with the text as its caption
  * longer text                                           -> the text with the picture shown above it
                                                             (link preview of the picture, put online first)
A post that comes without a picture gets one drawn from its own text (infocard). If no picture can be made
or put online, the post is HELD (ok False, "held: ...") for the caller to try again later; it never goes out
as text alone, and a picture never goes out without its text.
"""
import base64
import html
import logging
import os
import re
import time

import requests

log = logging.getLogger("post_unit")

REPO = os.environ.get("GITHUB_REPOSITORY", "omidmokri/coinkurd")
RAW = f"https://raw.githubusercontent.com/{REPO}/main/"
CAPTION_MAX = 1000                     # Telegram counts 1024 UTF-16 units; a margin for the custom emoji swap
STRICT = {c.strip().lower()
          for v in (os.environ.get("CHANNEL", "@Coin_Kurd"), os.environ.get("DRAFTS_CHAT", "-1001205533685"),
                    os.environ.get("STRICT_CHATS", ""))
          for c in v.split(",") if c.strip()}


def strict(chat_id):
    return str(chat_id).strip().lower() in STRICT


def plain(body):
    return html.unescape(re.sub(r"<[^>]+>", "", body or ""))


def units(s):
    return len(s.encode("utf-16-le")) // 2


def fits_caption(body):
    return units(plain(body)) <= CAPTION_MAX


def tidy(body):
    """no code blocks in channel posts (owner, 2026-12-22): ``` fences and <pre>/<code> become plain text"""
    body = re.sub(r"^[ \t]*```[\w-]*[ \t]*\n?", "", body or "", flags=re.M)
    body = re.sub(r"</?(pre|code)(\s[^>]*)?>", "", body)
    return re.sub(r"\n{3,}", "\n\n", body).strip()


BADGES = [(r"خبرهای مهم اقتصادی|تقویم اقتصادی|ساعت‌ها به وقت تهران", "تقویم اقتصادی"),
          (r"ساعت گذشته در \S+ خبر", "خبرهای ۲۴ ساعت"),
          (r"رژیم بازار|سه سناریو|تحلیل بازار", "تحلیل بازار"),
          (r"پیش‌بینی|احتمال امروز", "پیش‌بینی"),
          (r"در ۳ ثانیه|عددهایی که باید بدانی", "پروندهٔ ویژه")]


def auto_card(body, hist=None):
    """a picture drawn from the post's own text, in the channel's card design; None if it cannot be made"""
    try:
        import infocard as IC
    except Exception as ex:
        log.warning("no card module: %s", ex)
        return None
    txt = plain(body)
    lines = [x.strip() for x in txt.split("\n") if x.strip()]
    keep = [x for x in lines if not re.match(r"^(#|@|🌐|https?://|```)", x) and "🅲" not in x
            and not re.search(r"https?://|t\.me/", x)]
    cl = [IC.clean(x) for x in keep]
    cl = [x for x in cl if len(x) >= 6]
    if not cl:
        return None
    title = cl[0][:150]
    rest = [x[:220] for x in cl[1:]]
    badge = next((b for rx, b in BADGES if re.search(rx, txt)), "کوین کورد")
    content = {"badge": badge, "title": title, "quick": rest[0] if rest else "",
               "hero": IC.hero_stat([(x, x) for x in rest[:8]]) or IC.hero_stat([(title, title)]),
               "card_head": "در یک نگاه", "card": rest[1:4], "term": rest[4:6], "sections": []}
    try:
        return IC.render(content, hist=hist, mk=IC.market())
    except Exception as ex:
        log.warning("auto card not made: %s", ex)
        try:                                     # the plain design, without the live market panel
            return IC.render(content, hist=hist, mk={})
        except Exception as ex2:
            log.warning("auto card not made (plain): %s", ex2)
            return None


def _put_api(path, img):
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_PAT") or ""
    if not tok:
        return False
    url = f"https://api.github.com/repos/{REPO}/contents/{path}"
    hdr = {"Authorization": f"Bearer {tok}", "Accept": "application/vnd.github+json"}
    for i in range(3):
        try:
            r = requests.put(url, headers=hdr, timeout=60, json={
                "message": "chore: post picture", "branch": "main",
                "content": base64.b64encode(img).decode()})
            if r.status_code in (200, 201):
                return True
            log.info("picture upload %s: HTTP %s %s", path, r.status_code, r.text[:160])
            if r.status_code == 422:             # the same path already exists: a new name next time
                return False
        except Exception as ex:
            log.info("picture upload %s: %s", path, ex)
        time.sleep(5 * (i + 1))
    return False


def host(img, path=None, push_files=None, worktree=""):
    """put the picture online -> its public address, checked to answer, or None"""
    path = path or "data/postimg/" + time.strftime("%Y%m%d%H%M%S", time.gmtime()) + f"-{len(img) % 9973}.jpg"
    ok = _put_api(path, img)
    if not ok and push_files and worktree:
        try:
            ok = push_files(worktree, {path: img}, "chore: post picture")
        except Exception as ex:
            log.info("picture push: %s", ex)
    if not ok:
        return None, path
    url = RAW + path
    for _ in range(24):                          # raw.githubusercontent answers within seconds, sometimes a minute
        try:
            g = requests.get(url, timeout=20)
            if g.status_code == 200 and len(g.content) > 2000:
                return url, path
        except Exception:
            pass
        time.sleep(5)
    log.info("picture %s is not online yet", path)
    return None, path
