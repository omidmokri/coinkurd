"""Author: Omid Dabbaghchi Mokri.

Runs bot_forecast once: the day's forecast article for topic 108315 of @Coin_Kurd_Group (.github/workflows/forecast.yml).

DRY=1 writes and checks an article and prints it; nothing is sent and the state is not changed.
The state (forecast.json on refbot-state) keeps the day of the last post and the day's failed tries, so a run on a day
whose article is out does nothing. A day still without an article at 21:00 UTC is told to the bot's admins, once.
"""
import json
import logging
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

STATE = os.environ.get("FC_STATE", "state/forecast.json")
DRY = os.environ.get("DRY", "") in ("1", "true", "yes")
OPEN, LAST = 9, 21                 # UTC: the first try after Gemini's daily quota is back (08:00), the end of the day
TRIES, GAP = 8, 50 * 60            # tries a day, seconds between two of them


def load(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def due(st, now):
    """"post", "notice" or "" for this moment"""
    today = now.strftime("%Y-%m-%d")
    if st.get("day") == today:
        return ""
    if now.hour >= LAST:
        return "" if st.get("notice") == today else "notice"
    t = st.get("tries") or {}
    if now.hour < OPEN:
        return ""
    if t.get("day") == today and (t.get("n", 0) >= TRIES or now.timestamp() - t.get("at", 0) < GAP):
        return ""
    return "post"


def save(st):
    os.makedirs(os.path.dirname(STATE) or ".", exist_ok=True)
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, indent=1)


def notice(st, today):
    import refbot as R
    t = st.get("tries") or {}
    n = t.get("n", 0) if t.get("day") == today else 0
    text = (f"⚠️ مقالهٔ پیش‌بینی امروز ({today}) در تاپیک پیش‌بینی گروه منتشر نشد\n"
            f"تعداد تلاش: {n}\nعلت آخرین تلاش: {R.D.e(str(t.get('why') or 'هیچ اجرایی شروع نشد'))[:300]}\n"
            "فردا از ساعت ۹ به وقت جهانی دوباره خودش تلاش می‌کند")
    sent = [a for a in R.ADMIN_IDS if (R.send(a, text) or {}).get("ok")]
    print(f"notice of a missed day sent to {len(sent)} of {len(R.ADMIN_IDS)} admins")
    st["notice"] = today
    save(st)
    return 1                       # the failed run is seen on GitHub too


def dry(st, now):
    import bot_forecast as FC
    post, _, c = FC.run(st, None, None, dry=True, now=now)
    if not post:
        print("RESULT: no article passed")
        return 1
    print(f"RESULT: passed — {c['src']} {c['id']} {round(c['p'] * 100)}% [{c['field']}] {c['q']}")
    print(f"length {len(post)}")
    print("----- FACTS -----\n" + c["data"] + "\n----- ARTICLE -----\n" + post + "\n----- END -----")
    img = FC.card(post, round(c["p"] * 100), c["field"])
    print("card:", f"{len(img)} bytes" if img else "not made")
    if img:
        with open("/tmp/forecast_card.jpg", "wb") as f:
            f.write(img)
    return 0


def main():
    st = load(STATE)
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    if DRY:
        return dry(st, now)
    what = due(st, now)
    if not what:
        print("nothing to do:", (st.get("posts") or [{}])[0].get("title", "") if st.get("day") == today else "not now")
        return 0
    if what == "notice":
        return notice(st, today)
    t = st.get("tries") or {}
    n = (t.get("n", 0) if t.get("day") == today else 0) + 1
    r, why = None, ""
    try:
        import bot_forecast as FC
        import refbot as R
        if not FC.ai.available():
            raise RuntimeError("no Gemini key")
        _, r, c = FC.run(st, R.group_send, R.GROUP, now=now)
        if r and r.get("ok"):
            mid = (r.get("result") or {}).get("message_id")
            print(f"sent: {R.GROUP} topic {FC.TOPIC} message {mid} — {c['q']}")
        else:
            why = str((r or {}).get("description") or "no article passed the checks")
    except Exception as ex:                          # noqa: BLE001  the next run of the day tries again
        logging.exception("this try failed")
        why = f"{type(ex).__name__}: {ex}"[:300]
    if r and r.get("ok"):
        st["day"] = today
        st.pop("tries", None)
    else:
        print(f"::warning::try {n} of the day: not sent: {why}")
        st["tries"] = {"day": today, "n": n, "at": int(datetime.now(timezone.utc).timestamp()), "why": why}
    save(st)
    return 0


if __name__ == "__main__":
    sys.exit(main())
