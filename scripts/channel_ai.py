"""The channel's AI posts, made on GitHub Actions while the bot itself runs on the server.
Author: Omid Dabbaghchi Mokri.

Since 2026-12-11 the Telegram bot (@Kurd_kurdistan_bot) runs on the owner's server, which has no Gemini key,
so the dossiers (bot_deep, 7 a day) and the market analysis (bot_onchain, 3 a day) stopped reaching @Coin_Kurd.
The keys stay where they are, in this repository's secrets: this job only sends posts (it never reads updates,
so it does not compete with the server's bot for the token), with the bot's own key first and the site's other
keys behind it. The bot on the server leaves these two kinds of post to this job (refbot.py, AI_CHANNEL_POSTS).

State: channel_ai.json on the refbot-state branch. It holds only slot marks, the headlines already used and
the site feed of the last posts: no user data, so it is kept in plain text.
"""
import json
import logging
import os
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import refbot as R  # noqa: E402  (group_send: the same sending, custom emoji and retries as the bot)

DP, OA, V, CL, DG = R.DP, R.OA, R.V, R.CL, R.DG
log = logging.getLogger("channel_ai")

STATE = os.environ.get("CH_STATE", "state/channel_ai.json")
STATE_GIT = os.path.dirname(STATE) or "."
MAIN_WT = os.environ.get("MAIN_WORKTREE", "mainwt")
RUN_SECONDS = int(os.environ.get("RUN_SECONDS", "3300"))
PUSH_EVERY = 600
LOCK = threading.Lock()


def _site_items(path, key):
    try:
        return (json.load(open(os.path.join(MAIN_WT, path), encoding="utf-8")) or {}).get(key) or []
    except Exception:
        return []


def load():
    try:
        s = json.load(open(STATE, encoding="utf-8"))
    except Exception:
        s = {}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if "deep" not in s:
        # first run: keep the site's dossier list (data/deep.json) and wait for the next slot instead of an
        # extra dossier right away
        s["deep"] = {"slots": {}, "first": today, "posts": _site_items("data/deep.json", "items")[:60]}
    if OA.KEY not in s:
        s[OA.KEY] = {"items": _site_items(OA.SITE_FILE, "items")[:30]}
    return s


def save(s):
    for _ in range(5):                          # the post threads may change the state while it is written
        try:
            text = json.dumps(s, ensure_ascii=False, indent=1)
            break
        except RuntimeError:
            time.sleep(1)
    else:
        return
    with LOCK:
        open(STATE + ".tmp", "w", encoding="utf-8").write(text)
        os.replace(STATE + ".tmp", STATE)
    g = lambda *a: subprocess.run(["git", "-C", STATE_GIT, *a], capture_output=True, text=True, timeout=120)
    g("add", os.path.basename(STATE))
    if g("diff", "--cached", "--quiet").returncode == 0:
        return
    g("commit", "-q", "-m", "channel posts state " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))
    for i in range(5):
        if g("push", "-q", "origin", "HEAD:refbot-state").returncode == 0:
            return
        g("pull", "-q", "--rebase", "-X", "theirs", "origin", "refbot-state")
        time.sleep(10 * (i + 1))
    log.warning("state could not be pushed; the next run starts from the last saved state")


def main():
    if not R.TOKEN:
        log.error("no bot token")
        return 1
    me = R.tg("getMe")
    if not me.get("ok"):
        log.error("the bot token was refused")
        return 1
    R.BOT_USERNAME = me["result"]["username"]
    if not DP.ai.available():
        log.error("no Gemini key works here; nothing to do")
        return 1
    log.info("keys: %d; model %s", len(DP.ai.keys()), DP.ai.model())
    s = load()
    admins = sorted(R.ADMIN_IDS)
    DP.start(s, R.group_send, R.CHANNEL, admins, MAIN_WT)
    OA.start(s, R.group_send, R.CHANNEL, admins, MAIN_WT, DP.push_files, V.SIG)
    CL.start(s, R.group_send, R.CHANNEL)        # @bitcoin video clips (2026-12-20)
    # the morning news list and the economic calendar, each with its picture (2026-12-22); the first start keeps the
    # dry-run mark set, so it never sends a list for review; today's slots have passed, so nothing goes out twice
    s.setdefault(DG.KEY, {}).setdefault("dry", int(time.time()))
    DG.start(s, R.group_send, R.CHANNEL, R.D.load, lambda p: DP.ai.generate(p, temperature=0.2, max_tokens=3500))
    deadline = time.time() + RUN_SECONDS
    last = time.time()
    while time.time() < deadline:
        time.sleep(20)
        if time.time() - last >= PUSH_EVERY or DP.F.DIRTY.is_set():   # a posted clip is saved at once
            DP.F.DIRTY.clear()
            save(s)
            last = time.time()
    # a dossier still being written gets a little longer, so its slot is not marked "busy" for good
    end = time.time() + 240
    while time.time() < end and any(v == "busy" for v in s.get("deep", {}).get("slots", {}).values()):
        time.sleep(10)
    save(s)
    log.info("deep slots today: %s", {k: v for k, v in s["deep"].get("slots", {}).items()})
    return 0


if __name__ == "__main__":
    sys.exit(main())
