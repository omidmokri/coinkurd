"""
گزارش تصویری روی اینستاگرام — the bot's half of the Instagram copy of the twice-daily picture report.
Author: Omid Dabbaghchi Mokri.

After the report is in the Telegram channel, and only then, bot_album.py hands the same ten pictures and the same text
to this module. It puts them on the branch «instagram-outbox» (one commit, replaced every time: Instagram fetches
pictures from a public address, and these pictures are public in the channel already) and leaves a note beside the bot
for the poster (server/instagram on Omid's server), which holds the Instagram key and does the posting. The bot never
sees that key. Everything here runs in its own thread: nothing in it can delay, stop or repeat the Telegram report.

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
MAX_AGE = timedelta(hours=2)                  # a report older than this is not handed over: its prices are stale
CAP_MAX = 2200                                # Instagram's caption limit
CFG = {"home": None, "tell": None}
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


def save(out, key, slot, pics, caption):
    """the edition as files: 01.jpg … 10.jpg and edition.json with their checksums"""
    tmp = out + ".new"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    files = []
    for i, b in enumerate(pics, 1):
        _write(os.path.join(tmp, f"{i:02d}.jpg"), b)
        files.append({"name": f"{i:02d}.jpg", "sha256": hashlib.sha256(b).hexdigest()})
    ed = {"key": key, "slot": slot, "saved_at": datetime.now(timezone.utc).isoformat(), "caption": caption, "files": files}
    _write(os.path.join(tmp, "edition.json"), json.dumps(ed, ensure_ascii=False, indent=1))
    shutil.rmtree(out, ignore_errors=True)
    os.replace(tmp, out)
    return ed


def push(folder, remote=None):
    """one commit with no history on the outbox branch → its id (the pictures' address is fixed by it)"""
    work = tempfile.mkdtemp(prefix="ig-outbox-")
    try:
        def git(*a):
            r = subprocess.run(["git", "-C", work, *a], capture_output=True, text=True, timeout=180)
            if r.returncode:
                raise RuntimeError(f"git {a[0]}: {(r.stderr or r.stdout).strip()[-200:]}")
            return r.stdout.strip()
        git("init", "-q", "-b", BRANCH)
        for n in sorted(os.listdir(folder)):
            shutil.copy(os.path.join(folder, n), work)
        git("add", "-A")
        git("-c", "user.name=Omid Dabbaghchi Mokri", "-c", "user.email=omidmokri@users.noreply.github.com",
            "commit", "-q", "-m", "picture report for Instagram")
        git("push", "-q", "-f", remote or f"https://github.com/{REPO}.git", f"HEAD:refs/heads/{BRANCH}")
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
        save(os.path.join(h, "bot", "pending"), key, slot, pics, text)
        _WAKE.set()
        return True
    except Exception as ex:
        log.exception("not handed to Instagram")
        _tell(f"گزارش تصویری {key} برای اینستاگرام آماده نشد: {type(ex).__name__}")
        return False


def deliver(h):
    """pending pictures → the outbox branch → the note the poster reads. A round that dies midway is finished by the next"""
    pend = os.path.join(h, "bot", "pending")
    try:
        ed = json.load(open(os.path.join(pend, "edition.json"), encoding="utf-8"))
    except FileNotFoundError:
        return False
    if datetime.now(timezone.utc) - datetime.fromisoformat(ed["saved_at"]) > MAX_AGE:
        shutil.rmtree(pend, ignore_errors=True)
        _tell(f"گزارش تصویری {ed['key']} به اینستاگرام نرسید: عکس‌ها تا دو ساعت روی گیت‌هاب بالا نرفتند. تلگرام سر جایش است.")
        return False
    sha = push(pend)
    ed["base"] = f"https://raw.githubusercontent.com/{REPO}/{sha}/"
    _write(os.path.join(h, "bot", "edition.json"), json.dumps(ed, ensure_ascii=False, indent=1))
    shutil.rmtree(pend, ignore_errors=True)
    log.info("report %s handed to the Instagram poster (%s)", ed["key"], sha[:10])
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

    def loop():
        wait = 30
        while True:
            _WAKE.wait(wait)
            _WAKE.clear()
            wait = 30
            h = home()
            if not h:
                continue
            try:
                deliver(h)
            except Exception as ex:
                log.warning("outbox not pushed, trying again in two minutes: %s", ex)
                wait = 120
            try:
                relay_notice(h)
            except Exception:
                log.exception("notice not read")
    th = threading.Thread(target=loop, name="instagram", daemon=True)
    th.start()
    return th
