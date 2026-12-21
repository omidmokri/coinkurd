# Author: Omid Dabbaghchi Mokri
"""
Sent ledger: a last line of defence so one post can never go to the same chat/topic twice.

The bot's own state (posted flags, the VIP draft list) lives on the refbot-state branch and is replaced by the
last saved copy at the start of every round. If a save is ever lost, that state forgets what it already posted.
This ledger is a small file next to the state checkout, on the server's own disk, that is never reset: before a
group-topic post or a VIP draft goes out, the text's fingerprint is looked up here, and after it goes out it is
written here. Only fingerprints are kept (no text), for 7 days.
"""
import hashlib
import json
import logging
import os
import re
import threading
import time

log = logging.getLogger("ledger")

KEEP_SECONDS = 7 * 86400
MAX_ENTRIES = 5000
_lock = threading.Lock()
_cache = {"path": None, "data": None}


def path():
    p = os.environ.get("SENT_LEDGER", "")
    if p:
        return p
    g = os.environ.get("STATE_GIT", "")
    if not g:
        return ""
    return os.path.join(os.path.dirname(os.path.abspath(g)), "sent-ledger.json")


def _norm(text):
    t = re.sub(r"<[^>]+>", "", text or "")             # HTML tags and links in the signature do not matter
    return re.sub(r"\s+", " ", t).strip()


def key(chat, thread, text):
    raw = f"{chat}|{thread or ''}|{_norm(text)}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]


def _load(p):
    if _cache["path"] == p and _cache["data"] is not None:
        return _cache["data"]
    try:
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
        if not isinstance(d, dict):
            d = {}
    except (FileNotFoundError, ValueError):
        d = {}
    _cache.update(path=p, data=d)
    return d


def seen(chat, thread, text):
    """True if this exact text already went to this chat/topic in the last 7 days"""
    p = path()
    if not p or not _norm(text):
        return False
    with _lock:
        d = _load(p)
        t = d.get(key(chat, thread, text))
        return bool(t) and time.time() - t < KEEP_SECONDS


def mark(chat, thread, text):
    p = path()
    if not p or not _norm(text):
        return
    with _lock:
        d = _load(p)
        now = time.time()
        d[key(chat, thread, text)] = now
        for k in [k for k, t in d.items() if now - t > KEEP_SECONDS]:
            del d[k]
        if len(d) > MAX_ENTRIES:
            for k, _ in sorted(d.items(), key=lambda kv: kv[1])[:len(d) - MAX_ENTRIES]:
                del d[k]
        try:
            tmp = p + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(d, f)
            os.replace(tmp, p)
        except OSError as ex:
            log.warning("sent ledger not saved: %s", ex)
