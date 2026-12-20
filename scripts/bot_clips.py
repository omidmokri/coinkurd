"""
Author: Omid Dabbaghchi Mokri.
Video clips from a source Telegram channel (default @bitcoin) → @Coin_Kurd, as soon as they are published.

Each new post that carries a video gets a caption written by the house prompt (Persian, ≤1024 chars with the
signature, no source/link/English) and the exact channel signature, and the video itself (owner's decision):
1. copied by the bot straight from the source post (copyMessage): any size, original quality, no download
2. else downloaded from the channel's public web preview and uploaded again (only small videos are there:
   Telegram's preview says «Media is too big» for most videos over about a minute)
3. else fetched from the post's own source link (X) with yt-dlp, at a size the Bot API accepts
Owner, 2026-12-20: every daily video of @bitcoin must reach @Coin_Kurd. Before this, only videos with a preview
file were taken (most were «too big»), and a post whose caption failed once was never tried again.
"""
import html
import logging
import os
import re
import threading
import time
from datetime import datetime, timezone

import requests
from bs4 import BeautifulSoup

import bot_feeds as F
from bot_videos import SIG, SIG_LEN

log = logging.getLogger("clips")
SOURCES = [x.strip().lstrip("@") for x in os.environ.get("CLIP_SOURCES", "bitcoin").split(",") if x.strip()]
CHECK_EVERY = 180
MAX_BYTES = 45_000_000                  # Bot API upload limit is 50 MB; files close to it stall and time out
BACKFILL_HOURS = 24
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}
TOKEN = os.environ.get("REF_BOT_TOKEN") or os.environ.get("TG_BOT_TOKEN") or ""
TRIES = 6                               # a post whose caption or video failed is tried again on later checks
GIVE_UP_HOURS = 12
SRC_LINK = re.compile(r"https?://(?:x|twitter)\.com/\w+/status/\d+", re.I)


def read(channel, before=None):
    """-> [{id, iso, text, video, source}] for video posts, oldest first (before: an older page of the channel)"""
    r = requests.get(f"https://t.me/s/{channel}" + (f"?before={before}" if before else ""), headers=UA, timeout=30)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    out = []
    for m in soup.select(".tgme_widget_message"):
        post = m.get("data-post") or ""
        try:
            pid = int(post.rsplit("/", 1)[1])
        except Exception:
            continue
        v = m.select_one("video[src]")
        player = m.select_one(".tgme_widget_message_video_player, .tgme_widget_message_video_wrap")
        if not (v or player or "Media is too big" in m.get_text(" ")):
            continue
        t = m.select_one(".tgme_widget_message_text")
        links = [a.get("href", "") for a in (t.select("a[href]") if t else [])]
        for br in (t.find_all("br") if t else []):
            br.replace_with("\n")
        tm = m.select_one(".tgme_widget_message_date time[datetime]")
        text = t.get_text().strip() if t else ""
        src = next((u for u in links if SRC_LINK.match(u)), "") or next(iter(SRC_LINK.findall(text)), "")
        out.append({"id": pid, "iso": tm["datetime"] if tm else "", "text": text,
                    "video": v["src"] if v else "", "source": src})
    return sorted(out, key=lambda x: x["id"])


def download(url):
    try:
        with requests.get(url, headers=UA, timeout=120, stream=True) as r:
            r.raise_for_status()
            buf = bytearray()
            for chunk in r.iter_content(1 << 16):
                buf += chunk
                if len(buf) > MAX_BYTES:
                    return None
            return bytes(buf) if len(buf) > 10_000 else None
    except Exception as ex:
        log.info("video download failed: %s", ex)
        return None


def copy(src, pid, channel, caption):
    """the bot copies the source post's video itself, with our caption in place of theirs"""
    if not TOKEN:
        return {"ok": False, "description": "no token"}
    try:
        r = requests.post(f"https://api.telegram.org/bot{TOKEN}/copyMessage", timeout=120, json={
            "chat_id": channel, "from_chat_id": "@" + src, "message_id": pid,
            "caption": caption, "parse_mode": "HTML"})
        return r.json()
    except Exception as ex:
        return {"ok": False, "description": str(ex)}


def _tweet_videos(url):
    """-> [(mp4 url, bitrate)] of the post's video, from free public readers of X (no login, no key)"""
    m = re.search(r"/(\w+)/status/(\d+)", url or "")
    if not m:
        return []
    user, tid = m.groups()
    out = []
    try:                                         # fxtwitter's open API: the video and its quality steps
        d = requests.get(f"https://api.fxtwitter.com/{user}/status/{tid}", headers=UA, timeout=30).json()
        for v in ((d.get("tweet") or {}).get("media") or {}).get("videos") or []:
            for f in v.get("formats") or v.get("variants") or []:
                if "mp4" in (f.get("container") or f.get("content_type") or "") and f.get("url"):
                    out.append((f["url"], int(f.get("bitrate") or 0)))
            if v.get("url") and not out:
                out.append((v["url"], 0))
    except Exception as ex:
        log.info("fxtwitter %s: %s", tid, ex)
    if out:
        return out
    try:                                         # X's own embed reader
        d = requests.get("https://cdn.syndication.twimg.com/tweet-result", headers=UA, timeout=30,
                         params={"id": tid, "token": "x", "lang": "en"}).json()
        for md in d.get("mediaDetails") or []:
            for v in ((md.get("video_info") or {}).get("variants")) or []:
                if v.get("content_type") == "video/mp4" and v.get("url"):
                    out.append((v["url"], int(v.get("bitrate") or 0)))
    except Exception as ex:
        log.info("syndication %s: %s", tid, ex)
    return out


def from_source(url):
    """the video from the post's own source link (X): the best quality that fits the Bot API, or None"""
    for vurl, _ in sorted(_tweet_videos(url), key=lambda x: -x[1]):
        vid = download(vurl)
        if vid:
            return vid
    if url:
        log.info("source video %s: none that fits", url)
    return None


def prepare(vid):
    """-> (video bytes, {duration, width, height}). X serves fragmented mp4, whose length Telegram cannot read
    (the post then shows 0:00 and no picture); a lossless remux with the index up front fixes that."""
    import shutil
    import subprocess
    import tempfile
    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        log.warning("ffmpeg missing: the video goes up as it came (Telegram may show it as 0:00)")
        return vid, {}
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, "in.mp4"), os.path.join(d, "out.mp4")
        open(a, "wb").write(vid)
        try:
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-c", "copy", "-movflags", "+faststart", b],
                           check=True, timeout=180)
            out = open(b, "rb").read()
            pr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                 "stream=width,height:format=duration", "-of", "json", b],
                                capture_output=True, text=True, timeout=60)
            import json
            j = json.loads(pr.stdout or "{}")
            st = (j.get("streams") or [{}])[0]
            meta = {"duration": int(float((j.get("format") or {}).get("duration") or 0)) or None,
                    "width": st.get("width"), "height": st.get("height")}
            if len(out) > 10_000 and len(out) <= MAX_BYTES:
                return out, {k: v for k, v in meta.items() if v}
        except Exception as ex:
            log.info("video remux failed: %s", ex)
    return vid, {}


def post_one(p, src, send_fn, channel):
    """-> "posted", "retry" (try again later) or "skip" (never)"""
    if len(p["text"]) < 25:
        log.info("clip %s/%s skipped: no text to summarise", src, p["id"])
        return "skip"
    cap = F.summarize(p["text"], "fa", limit=1024 - SIG_LEN - 2)
    if not cap:
        log.info("clip %s/%s: no valid summary yet", src, p["id"])
        return "retry"
    body = html.escape(cap, quote=False) + "\n\n" + SIG
    r = copy(src, p["id"], channel, body)
    how = "copied"
    if not r.get("ok"):
        log.info("clip %s/%s: copy refused (%s); downloading", src, p["id"], r.get("description"))
        vid = (download(p["video"]) if p.get("video") else None) or from_source(p.get("source"))
        if not vid:
            log.info("clip %s/%s: video not downloadable", src, p["id"])
            return "retry"
        vid, meta = prepare(vid)
        r = send_fn(channel, body, video=vid, **meta)
        how = "uploaded"
    log.info("clip %s/%s -> %s", src, p["id"], how if r.get("ok") else r.get("description"))
    return "posted" if r.get("ok") else "retry"


def tick(s, send_fn, channel):
    st = s.setdefault("clips", {})
    if time.time() - st.get("checked", 0) < CHECK_EVERY:
        return False
    st["checked"] = time.time()
    last = st.setdefault("last", {})
    pending = st.setdefault("pending", {})      # "src/id" -> tries so far
    done = st.setdefault("done", [])            # "src/id" posted, so a retry never posts twice
    changed = False
    for src in SOURCES:
        try:
            posts = read(src)
        except Exception as ex:
            log.info("clips %s: %s", src, ex)
            continue
        if src not in last:                       # first run: only the last BACKFILL_HOURS
            cut = time.time() - BACKFILL_HOURS * 3600
            older = [p["id"] for p in posts if p["iso"] and datetime.fromisoformat(p["iso"]).timestamp() < cut]
            last[src] = max(older) if older else (posts[0]["id"] - 1 if posts else 0)
            changed = True
        for p in posts:
            key = f"{src}/{p['id']}"
            fresh = p["id"] > last[src]
            if not fresh and key not in pending:
                continue
            if key in done:
                pending.pop(key, None)
                continue
            if fresh:
                last[src] = p["id"]
            changed = True
            age = time.time() - datetime.fromisoformat(p["iso"]).timestamp() if p["iso"] else 0
            out = post_one(p, src, send_fn, channel)
            if out == "posted":
                done.append(key)
                del done[:-300]
                pending.pop(key, None)
                time.sleep(20)
            elif out == "retry" and pending.get(key, 0) + 1 < TRIES and age < GIVE_UP_HOURS * 3600:
                pending[key] = pending.get(key, 0) + 1
            else:
                if out == "retry":
                    log.warning("clip %s given up after %d tries", key, pending.get(key, 0) + 1)
                pending.pop(key, None)
    return changed


def start(s, send_fn, channel):
    def loop():
        time.sleep(40)
        while True:
            try:
                if tick(s, send_fn, channel):
                    F.DIRTY.set()
            except Exception:
                log.exception("clips error")
            time.sleep(30)

    th = threading.Thread(target=loop, name="clips", daemon=True)
    th.start()
    return th
