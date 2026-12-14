"""Runs bot_forecast once: the day's forecast article for topic 108315 of @Coin_Kurd_Group (.github/workflows/forecast.yml).

DRY=1 writes and checks an article and prints it; nothing is sent and the state is not changed.
The state (forecast.json on refbot-state) keeps the day of the last post, so a second run on the same day does nothing.
"""
import json
import logging
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
import bot_forecast as FC  # noqa: E402

STATE = os.environ.get("FC_STATE", "state/forecast.json")
DRY = os.environ.get("DRY", "") in ("1", "true", "yes")


def main():
    try:
        st = json.load(open(STATE, encoding="utf-8"))
    except Exception:
        st = {}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if st.get("day") == today and not DRY:
        print("today's forecast is already posted:", st.get("posts", [{}])[0].get("title", ""))
        return 0
    if not FC.ai.available():
        print("no Gemini key")
        return 1
    if DRY:
        post, _, c = FC.run(st, None, None, dry=True)
        if not post:
            print("RESULT: no article passed")
            return 1
        print(f"RESULT: passed — {c['src']} {c['id']} {round(c['p'] * 100)}% [{c['field']}] {c['q']}")
        print(f"length {len(post)}")
        print("----- ARTICLE -----\n" + post + "\n----- END -----")
        img = FC.card(post, round(c["p"] * 100))
        print("card:", f"{len(img)} bytes" if img else "not made (text only)")
        if img:
            open("/tmp/forecast_card.jpg", "wb").write(img)
        return 0
    import refbot as R
    import bot_deep as DP
    wt = os.environ.get("MAIN_WORKTREE", "mainwt")
    post, r, c = FC.run(st, R.group_send, R.GROUP, push_files=DP.push_files, worktree=wt)
    if r and r.get("ok"):
        st["day"] = today
        mid = (r.get("result") or {}).get("message_id")
        print(f"sent: {R.GROUP} topic {FC.TOPIC} message {mid} — {c['q']}")
    else:
        print("not sent:", (r or {}).get("description") or "no article passed")
    os.makedirs(os.path.dirname(STATE) or ".", exist_ok=True)
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0 if r and r.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
