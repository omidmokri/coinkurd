# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
The reels of entekhab.net in @Coin_Kurd (.github/workflows/reel-post.yml): each reel is ONE message, the video with
its approved text as the caption, at its own time.

The videos, their covers and the list are on the branch «reels-media» (never on main, so the site's package does not
grow): reels.json = [{"k": id, "at": ISO UTC, "video": file, "cover": file, "sha256": of the video,
                      "thumb": 180×320 JPEG, "caption": Telegram HTML, "mark": words of the caption's first line,
                      "duration": seconds (31 when left out)}, …]

State: reel_post.json on the refbot-state branch = {"done": {k: message id}, "tried": {k: iso}}. A reel is sent once:
it is also looked up in the channel's public page first, so an upload whose answer was lost is not sent twice.
A run that starts up to EARLY before the time waits for it; a reel more than MAX_AGE late is left out.

  python scripts/reel_post.py --due      prints 1 when a reel is due (nothing installed), else 0
  DRY=1 python scripts/reel_post.py      checks every reel of the list and sends nothing
"""
import hashlib
import html
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone

MEDIA = os.environ.get("RP_MEDIA", "media")
STATE = os.environ.get("RP_STATE", "state/reel_post.json")
CHANNEL = os.environ.get("CHANNEL", "@Coin_Kurd")
CAPTION_MAX = 1024                                    # Telegram's limit, in UTF-16 units of the text without its tags
DRY = os.environ.get("DRY", "") in ("1", "true", "yes")
EARLY = timedelta(minutes=25)
MAX_AGE = timedelta(hours=26)


def utcnow():
    return datetime.now(timezone.utc)


def when(r):
    return datetime.fromisoformat(r["at"].replace("Z", "+00:00"))


def reels():
    with open(os.path.join(MEDIA, "reels.json"), encoding="utf-8") as fh:
        return sorted(json.load(fh), key=when)


def state():
    """no file yet = nothing sent yet; a file that cannot be read stops the run (else a reel could go out twice)"""
    if not os.path.exists(STATE):
        return {"done": {}, "tried": {}}
    with open(STATE, encoding="utf-8") as fh:
        st = json.load(fh)
    st.setdefault("done", {})
    st.setdefault("tried", {})
    return st


def save(st):
    with open(STATE, "w", encoding="utf-8") as fh:
        json.dump(st, fh, ensure_ascii=False, indent=1)


def due(rs, st, now):
    return [r for r in rs if r["k"] not in st["done"] and when(r) - EARLY <= now <= when(r) + MAX_AGE]


def read(name):
    with open(os.path.join(MEDIA, os.path.basename(name)), "rb") as fh:
        return fh.read()


def plain(body):
    return html.unescape(re.sub(r"<[^>]+>", "", body))


def check(r):
    """→ (video, cover, thumbnail) or an error: the right file, a size Telegram takes, a caption that fits"""
    video, cover, thumb = read(r["video"]), read(r["cover"]), read(r["thumb"])
    if hashlib.sha256(video).hexdigest() != r["sha256"]:
        raise ValueError("the video is not the approved file")
    if len(video) > 49_000_000 or len(cover) > 9_000_000 or len(thumb) > 200_000:
        raise ValueError("a file is too big for Telegram")
    if len(plain(r["caption"]).encode("utf-16-le")) // 2 > CAPTION_MAX:
        raise ValueError("the caption is too long")
    if r["mark"] not in plain(r["caption"]):
        raise ValueError("the mark is not in the caption")
    return video, cover, thumb


def api(method, data=None, files=None, timeout=60):
    """one Bot API call; the token never reaches the log"""
    import requests
    try:
        return requests.post(f"https://api.telegram.org/bot{os.environ.get('REF_BOT_TOKEN', '')}/{method}",
                             data=data, files=files, timeout=timeout).json()
    except Exception as ex:
        return {"ok": False, "description": type(ex).__name__}


def norm(s):
    return re.sub(r"[\s\u200b-\u200f]+", "", s or "")


def in_channel(channel, r):
    """message id of the reel if the channel's public page already shows it, 0 if not, None if it cannot be read"""
    import requests
    from bs4 import BeautifulSoup
    try:
        p = requests.get(f"https://t.me/s/{channel.lstrip('@')}", timeout=30, headers={"User-Agent": "Mozilla/5.0"})
        p.raise_for_status()
    except Exception as ex:
        print("the channel page cannot be read:", ex)
        return None
    msgs = BeautifulSoup(p.text, "html.parser").select("div.tgme_widget_message")
    if not msgs:
        return None
    for m in msgs:
        if norm(r["mark"]) in norm(m.get_text()) and m.select_one("video, .tgme_widget_message_video_player"):
            return int((m.get("data-post") or "/0").rsplit("/", 1)[-1])
    return 0


def main():
    rs, st = reels(), state()
    if "--due" in sys.argv:
        print(1 if due(rs, st, utcnow()) else 0)
        return 0
    if DRY:
        for r in rs:
            v, c, t = check(r)
            print(f"DRY {r['k']}: {r['at']} video {len(v)} cover {len(c)} thumb {len(t)} "
                  f"sent={st['done'].get(r['k'])} in channel={in_channel(CHANNEL, r)}")
        me = api("getMe")
        mem = api("getChatMember", {"chat_id": CHANNEL, "user_id": (me.get("result") or {}).get("id")})
        res = mem.get("result") or {}
        print(f"DRY bot: ok={me.get('ok')} in {CHANNEL}: {res.get('status')} may post={res.get('can_post_messages')}")
        return 0 if res.get("can_post_messages") else 1
    todo = due(rs, st, utcnow())
    if not todo:
        print("no reel due")
        return 0
    r = todo[0]
    video, cover, thumb = check(r)
    wait = (when(r) - utcnow()).total_seconds()
    if wait > 0:
        print(f"{r['k']}: waiting {wait:.0f} s for {r['at']}", flush=True)
        time.sleep(wait)
    seen = in_channel(CHANNEL, r)
    if seen:
        st["done"][r["k"]] = seen
        save(st)
        print(f"{r['k']}: already in the channel as {seen}")
        return 0
    if seen is None and r["k"] in st["tried"]:
        print(f"{r['k']}: sent before without an answer and the channel cannot be checked; next run")
        return 1
    st["tried"][r["k"]] = utcnow().isoformat(timespec="seconds")
    save(st)
    data = {"chat_id": CHANNEL, "caption": r["caption"], "parse_mode": "HTML", "supports_streaming": "true",
            "width": 1080, "height": 1920, "duration": int(r.get("duration", 31)), "cover": "attach://cover"}
    files = {"video": (r["video"], video, "video/mp4"), "cover": ("cover.jpg", cover, "image/jpeg"),
             "thumbnail": ("thumb.jpg", thumb, "image/jpeg")}
    a = api("sendVideo", data, files, timeout=360)
    if not a.get("ok"):
        print(f"{r['k']} not sent: {a.get('description')}")
        return 1
    st["done"][r["k"]] = (a.get("result") or {}).get("message_id")
    save(st)
    print(f"sent: {CHANNEL} message {st['done'][r['k']]} ({r['k']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
