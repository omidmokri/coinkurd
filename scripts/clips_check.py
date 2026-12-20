"""Author: Omid Dabbaghchi Mokri. Read-only check of the video relay @bitcoin -> @Coin_Kurd (clips-check.yml): lists the
videos of both channels for the last days, from their public web previews. Sends nothing."""
import re
import sys
import requests
from bs4 import BeautifulSoup

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}


def page(ch, before=None):
    r = requests.get(f"https://t.me/s/{ch}" + (f"?before={before}" if before else ""), headers=UA, timeout=30)
    return BeautifulSoup(r.text, "html.parser")


def videos(ch, pages):
    out, before = [], None
    for _ in range(pages):
        soup = page(ch, before)
        ms = soup.select(".tgme_widget_message")
        if not ms:
            break
        for m in ms:
            pid = int((m.get("data-post") or "x/0").rsplit("/", 1)[1])
            wrap = m.select_one(".tgme_widget_message_video_player, .tgme_widget_message_video_wrap")
            v = m.select_one("video[src]")
            big = "Media is too big" in m.get_text(" ")
            if not (wrap or v or big):
                continue
            tm = m.select_one(".tgme_widget_message_date time[datetime]")
            dur = m.select_one(".message_video_duration")
            t = m.select_one(".tgme_widget_message_text")
            out.append((pid, tm["datetime"][:16] if tm else "", dur.get_text() if dur else "",
                        "SRC" if v else ("TOO_BIG" if big else "NO_SRC"),
                        re.sub(r"\s+", " ", t.get_text(" ") if t else "")[:70]))
        before = min(int((m.get("data-post") or "x/0").rsplit("/", 1)[1]) for m in ms)
    return sorted(set(out))


for ch, n in (("bitcoin", int(sys.argv[1]) if len(sys.argv) > 1 else 4), ("Coin_Kurd", 12)):
    vs = videos(ch, n)
    print(f"===== {ch}: {len(vs)} video posts")
    for x in vs:
        print(*x, sep=" | ")
