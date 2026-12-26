"""
گزارش بازار روی اینستاگرام و فیسبوک — the bot's half of the market report on Instagram and Facebook.
Author: Omid Dabbaghchi Mokri.

Two feeds, because Omid wants one compact report a day on Instagram (24 Dec 2026) and not the ten pictures twice:
  report  after a morning/evening report is in the Telegram channel, and only then, bot_album.py hands the same
          pictures and the same text to this module. For the Facebook Page.
  daily   once a day at DAILY_AT, the three pictures and the text of daily_find.py: one finding
          from the site's own tools, and nothing on a day without one. On the evening of a big US release that a reel
          promised (macro_night.py, NIGHT_APPROVED) the result takes its place. For Instagram. DAILY_APPROVED
          (and PAGE_APPROVED for the Page) switches it off again: False, and nothing more goes there.
Each feed has a branch of its own (one commit, replaced every time) and a note beside the bot for the poster
(server/instagram on Omid's server), which holds the key and does the posting. The bot never sees that key. Everything
here runs in its own thread: nothing in it can delay, stop or repeat the Telegram report.

It does nothing at all unless the folder «instagram» exists beside the bot's state (the server installer makes it).
"""
import hashlib
import html
import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
from datetime import datetime, timedelta, timezone

log = logging.getLogger("instagram")

REPO = os.environ.get("GITHUB_REPOSITORY", "omidmokri/coinkurd")
BRANCH = "instagram-outbox"
FEEDS = {"report": ("pending", "edition.json", BRANCH), "daily": ("pending-daily", "daily.json", "instagram-daily")}
DAILY_AT = (5, 30)                            # UTC: nine in the morning in Tehran; the evening (17:30) is for the reels
PAGE_APPROVED = True                          # held 26 Dec 2026 for the new design; on again the same day after his typed yes («بذارشون», 12:15 UTC)
DAILY_APPROVED = True                         # the finding of the day: on since his typed yes of 26 Dec 2026, 19:51 UTC (first one 27 Dec). False switches it off
NIGHT_APPROVED = True                         # the results of 8, 13 and 27 Jan 2027 (macro_night.py): on since the same typed yes. False switches it off
MAX_AGE = timedelta(hours=2)                  # a report older than this is not handed over: its prices are stale
CAP_MAX = 2200                                # Instagram's caption limit
CFG = {"home": None, "tell": None, "daily": None}   # daily: a function of the time → (one to ten JPEGs, plain text)
_WAKE = threading.Event()


def home():
    """the folder shared with the poster, or None when Instagram is not set up here"""
    if CFG["home"]:
        return CFG["home"]
    st = os.environ.get("STATE_GIT") or ""
    d = os.path.join(os.path.dirname(os.path.abspath(st)), "instagram") if st else ""
    return d if d and os.path.isdir(os.path.join(d, "bot")) else None


def caption_for(cap, sig=""):
    """Telegram's caption as plain text for Instagram: the same words. Two things change, because Instagram has no
    links inside a text: the site's line shows its address, and the channel signature (names that only work as links)
    is left out."""
    body = cap[: -len(sig)].rstrip() if sig and cap.endswith(sig) else cap
    body = re.sub(r'<a href="https://entekhab\.net/?">(.*?)</a>', r"\1: entekhab.net", body, flags=re.S)
    body = html.unescape(re.sub(r"<[^>]+>", "", body))
    body = re.sub(r"\n{3,}", "\n\n", body).strip()
    if "http" in body or "<" in body:
        raise ValueError("a link or a tag was left in the Instagram text")
    if len(body.encode("utf-16-le")) // 2 > CAP_MAX:
        raise ValueError("the Instagram text is over 2200 characters")
    return body


def _write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data if isinstance(data, bytes) else data.encode())
    os.replace(tmp, path)


def save(out, key, slot, pics, caption, approved):
    """the edition as files: 01.jpg … and edition.json with their checksums. The poster leaves one alone that is not approved"""
    tmp = out + ".new"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    files = []
    for i, b in enumerate(pics, 1):
        _write(os.path.join(tmp, f"{i:02d}.jpg"), b)
        files.append({"name": f"{i:02d}.jpg", "sha256": hashlib.sha256(b).hexdigest()})
    ed = {"key": key, "slot": slot, "saved_at": datetime.now(timezone.utc).isoformat(), "caption": caption,
          "approved": approved is True, "files": files}
    _write(os.path.join(tmp, "edition.json"), json.dumps(ed, ensure_ascii=False, indent=1))
    shutil.rmtree(out, ignore_errors=True)
    os.replace(tmp, out)
    return ed


def push(folder, branch=BRANCH, remote=None):
    """one commit with no history on the outbox branch → its id (the pictures' address is fixed by it)"""
    work = tempfile.mkdtemp(prefix="ig-outbox-")
    try:
        def git(*a):
            r = subprocess.run(["git", "-C", work, *a], capture_output=True, text=True, timeout=180)
            if r.returncode:
                raise RuntimeError(f"git {a[0]}: {(r.stderr or r.stdout).strip()[-200:]}")
            return r.stdout.strip()
        git("init", "-q", "-b", branch)
        for n in sorted(os.listdir(folder)):
            shutil.copy(os.path.join(folder, n), work)
        git("add", "-A")
        git("-c", "user.name=Omid Dabbaghchi Mokri", "-c", "user.email=omidmokri@users.noreply.github.com",
            "commit", "-q", "-m", "market report for the social pages")
        git("push", "-q", "-f", remote or f"https://github.com/{REPO}.git", f"HEAD:refs/heads/{branch}")
        return git("rev-parse", "HEAD")
    finally:
        shutil.rmtree(work, ignore_errors=True)


def hand_over(key, slot, pics, cap, sig=""):
    """called by bot_album.py after Telegram has accepted the report; returns at once and never raises"""
    try:
        h = home()
        if not h:
            return False
        pics = list(pics)
        text = caption_for(cap, sig)
        save(os.path.join(h, "bot", "pending"), key, slot, pics, text, PAGE_APPROVED)
        _WAKE.set()
        return True
    except Exception as ex:
        log.exception("not handed to the poster")
        _tell(f"گزارش تصویری {key} برای فیسبوک آماده نشد: {type(ex).__name__}")
        return False


def tonight(t):
    """the hour of the result a reel promised for today and what makes it, or None on every other day"""
    if not NIGHT_APPROVED:
        return None
    import macro_night
    due = macro_night.slot(t)
    return due and (due, macro_night.make)


def daily(h, t):
    """the one post of the day for Instagram, made from ten minutes before its hour to an hour after it, once"""
    due, maker = tonight(t) or (t.replace(hour=DAILY_AT[0], minute=DAILY_AT[1], second=0, microsecond=0), CFG["daily"])
    if not maker or not due - timedelta(minutes=10) <= t <= due + timedelta(hours=1):
        return False
    key, p = f"{t:%Y-%m-%d}:d", os.path.join(h, "bot", "daily_last.json")
    try:
        last = json.load(open(p, encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        last = {}
    if last.get("key") == key and (last.get("made") or time.time() < last.get("next", 0)):
        return False
    finds = [m for m in last.get("finds") or [] if isinstance(m, dict)]      # the findings of the days before
    tries = last.get("tries", 0) + 1 if last.get("key") == key else 1
    try:
        got = maker(t, finds)
        if got is None:                                    # no tool has anything worth telling today: no post, no fuss
            _write(p, json.dumps({"key": key, "made": True, "finds": finds}))
            log.info("no finding for Instagram today")
            return False
        pics, text, memo = got
        pics = list(pics)
        if not 1 <= len(pics) <= 10:
            raise ValueError(f"{len(pics)} pictures")
        save(os.path.join(h, "bot", "pending-daily"), key, due.isoformat(), pics, caption_for(text), True)
        _write(p, json.dumps({"key": key, "made": True, "finds": (finds + [memo])[-60:]}))
        return True
    except Exception as ex:
        log.exception("the daily report for Instagram was not made (try %d)", tries)
        _write(p, json.dumps({"key": key, "tries": tries, "next": time.time() + 600, "finds": finds}))
        if tries == 5:
            _tell(f"گزارش روزانه‌ی اینستاگرام {t:%Y-%m-%d} ساخته نشد: {type(ex).__name__}")
        return False


def deliver(h, feed="report"):
    """pending pictures → the feed's branch → the note the poster reads. A round that dies midway is finished by the next"""
    folder, note, branch = FEEDS[feed]
    pend = os.path.join(h, "bot", folder)
    try:
        ed = json.load(open(os.path.join(pend, "edition.json"), encoding="utf-8"))
    except FileNotFoundError:
        return False
    if datetime.now(timezone.utc) - datetime.fromisoformat(ed["saved_at"]) > MAX_AGE:
        shutil.rmtree(pend, ignore_errors=True)
        _tell(f"گزارش {ed['key']} به {'اینستاگرام' if feed == 'daily' else 'فیسبوک'} نرسید: عکس‌ها تا دو ساعت روی گیت‌هاب بالا نرفتند. تلگرام سر جایش است.")
        return False
    sha = push(pend, branch)
    ed["base"] = f"https://raw.githubusercontent.com/{REPO}/{sha}/"
    _write(os.path.join(h, "bot", note), json.dumps(ed, ensure_ascii=False, indent=1))
    shutil.rmtree(pend, ignore_errors=True)
    log.info("report %s handed to the poster (%s)", ed["key"], sha[:10])
    return True


def _tell(text):
    if CFG["tell"]:
        try:
            CFG["tell"]("📸 " + html.escape(text))
        except Exception:
            log.exception("admins not told")


def relay_notice(h):
    """the poster leaves a line only when a person has to know (a post that failed, a key that is about to end);
    each is passed on once"""
    try:
        items = json.load(open(os.path.join(h, "poster", "notice.json"), encoding="utf-8")).get("items") or []
    except (FileNotFoundError, ValueError):
        return 0
    p = os.path.join(h, "bot", "notices_seen.json")
    try:
        seen = json.load(open(p, encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        seen = []
    new = [n for n in items if n.get("id") and n["id"] not in seen]
    if new:
        _write(p, json.dumps((seen + [n["id"] for n in new])[-40:]))
        for n in new:
            _tell(str(n.get("text") or "")[:600])
    return len(new)


def start(tell):
    CFG["tell"] = tell
    if DAILY_APPROVED:
        import daily_find
        CFG["daily"] = daily_find.make

    def loop():
        wait = 30
        while True:
            _WAKE.wait(wait)
            _WAKE.clear()
            wait = 30
            h = home()
            if not h:
                continue
            for feed in FEEDS:
                try:
                    if feed == "daily":
                        daily(h, datetime.now(timezone.utc))
                    deliver(h, feed)
                except Exception as ex:
                    log.warning("%s not pushed, trying again in two minutes: %s", feed, ex)
                    wait = 120
            try:
                relay_notice(h)
            except Exception:
                log.exception("notice not read")
    th = threading.Thread(target=loop, name="instagram", daemon=True)
    th.start()
    return th
