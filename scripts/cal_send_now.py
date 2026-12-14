"""Send this week's economic calendar to the channel once, now (run by hand from GitHub Actions).

Only the releases still ahead are listed, so a late post does not show what already came out.
Used on Dec 14 2026, when the Monday post was refused by Telegram (an unescaped "<" in a forecast)."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import refbot as R  # noqa: E402
import bot_digest as DG  # noqa: E402


def main():
    path = os.path.join(os.environ.get("MAIN_WORKTREE") or ".", "data", "ecocal.json")
    with open(path, encoding="utf-8") as f:
        events = json.load(f).get("events") or []
    now = time.time()
    body = DG.week_post([ev for ev in events if ev["t"] > now], now)
    if not body:
        print("nothing left this week")
        return 0
    print(body)
    if os.environ.get("DRY") == "1":
        return 0
    r = R.group_send(R.CHANNEL, body)
    print("sent:", r.get("ok"), r.get("description") or "", (r.get("result") or {}).get("message_id"))
    return 0 if r.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
