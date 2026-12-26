#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""A post is titled with its subject, never with a greeting, a language mark or "a new article on the site"
(scripts/fetch.py post_title, scripts/enrich.py newest_titles). Run: python3 tests/test_post_title.py"""
import importlib.util, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from fetch import is_opening, post_title  # noqa: E402
bad = 0


def ok(name, cond, note=""):
    global bad
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  -> {note}"))
    bad += not cond


for s in ("🥸 سلام دوستان عزیز و همراهان گرامی 🫰", "🥸با سلام به شما دوستان عزیز🫰", "🥸 سڵاو هاوڕێیانی ئازیز و بەڕێز 🫰", "سڵاو لە ئێوە هاوڕێیانی خۆشەویست",
          "Greetings to you, dear friends", "🥸 Hello, Dear Friends and Valued Followers 🫰", "🥸 أهلاً بكم أيها الأصدقاء الأعزاء والمتابعون الأكارم 🫰",
          "\u200f🟢 فارسی", "\u200f☀️ کوردی (سۆرانی)", "🔵 English", "🟢 Persian", "📖 مقالهٔ تازه در سایت انتخاب", "📖 مقاله‌ی تازه در سایت انتخاب", "📖 New Article on Entekhab Website",
          "📖 مقال جديد على موقع إنتخاب", "📖 وتارێکی نوێ لە ماڵپەڕی Entekhab"):
    ok("says nothing: " + s, is_opening(s))
for s in ("سلام به بیت‌کوین ۵۰ هزار دلاری؛ خریداران برگشتند", "دوستان بیت‌کوین چه کسانی هستند؟", "Hello Bitcoin: ETF inflows return", "کوردی ئاگرەکە بگەیەنە لووتکە",
          "New article on Bitcoin's halving", "امید جان سلام 🌸", "", "English regulators approve a stablecoin", "فارسی‌سازی واژه‌های بازار"):
    ok("is a title: " + (s or "(empty)"), not is_opening(s))
ok("the article's own title", post_title("📖 مقالهٔ تازه در سایت انتخاب\n\nمعیار کلی: اندازهٔ پوزیشن\n\nمتن") == "معیار کلی: اندازهٔ پوزیشن")
ok("the podcast's headline", post_title("\u200f🟢 فارسی\n\u200f🎙 نبض کریپتو · قسمت ۲۹\n\u200f📅 جمعه ۴ دی ۱۴۰۵\n\n\u200fنبض کریپتو: جهش بیت‌کوین به ۴۹ هزار دلار\n\n📌 در این قسمت") == "نبض کریپتو: جهش بیت‌کوین به ۴۹ هزار دلار")
ok("a podcast without a headline keeps its number", post_title("🔵 English\n🎙 Crypto Intelligence Daily · Episode 25\n📅 Monday") == "🎙 Crypto Intelligence Daily · Episode 25")
ok("a post that is only a greeting keeps it", post_title("سلام دوستان عزیز\n🌸") == "سلام دوستان عزیز")
ok("an ordinary post is as before", post_title("**بیت‌کوین ۴۹ هزار دلار شد**\nمتن") == "بیت‌کوین ۴۹ هزار دلار شد")
ok("nothing to read: the given title stays", post_title("🧠", "news") == "news")
ok("a long title is cut at 120", len(post_title("الف " * 60)) <= 120)

import json, subprocess, tempfile, datetime as dt  # noqa: E401,E402
m = importlib.util.module_from_spec(importlib.util.spec_from_file_location("enrich", os.path.join(ROOT, "scripts", "enrich.py")))
m.__spec__.loader.exec_module(m)
week = [{"id": 9, "date": "d9", "title": "الف", "q": "low"}, {"id": 8, "date": "d8", "title": "ب"}, {"id": 7, "date": "d7", "title": "ج", "tr": {"en": {"title": "C", "text": "x"}}},
        {"id": 6, "date": "d6", "title": "د", "tr": {"en": {"title": "D"}}}, {"id": 5, "date": "d5", "title": "ه", "tr": {"en": {"title": "E"}, "ckb": {"title": "ئێ"}}}, {"id": 4, "date": "d4", "title": "و"}]
n = m.newest_titles(week)
ok("the door's file: newest first, a low post left out", [x["id"] for x in n][:3] == [8, 7, 6], n)
ok("the door's file: every language finds one", any("ckb" in x.get("tr", {}) for x in n) and n[-1]["id"] == 5, n)
ok("the door's file: titles only", "text" not in str(n), n)
me, words = m.me_lists([{"id": 1, "date": "2020-01-01T10:20:30+00:00", "title": "کهنه\u200c تر", "views": "9", "photos": ["/data/postimg/1.webp"], "text": "متن", "category": "news"},
                         {"id": 2, "date": dt.datetime.now(dt.timezone.utc).isoformat(), "title": "تازه", "views": "9", "photos": ["https://x.y/z.jpg", "/data/deepimg/2.webp"], "coins": ["BTC"], "text": "متن", "url": "u", "tr": {"en": {"title": "New", "text": "x"}}}])
ok("«My space»: newest first, no text or address", [x["id"] for x in me] == [2, 1] and not any(k in x for x in me for k in ("text", "url", "tr")), me)
ok("«My space»: coins always a list", all(isinstance(x["coins"], list) for x in me), me)
ok("«My space»: pictures and views of the ranked days only", me[0].get("photos") == ["/data/deepimg/2.webp"] and "photos" not in me[1] and "views" not in me[1], me)
ok("«My space»: a date the browser reads, to the minute", me[1]["date"] == "2020-01-01T10:20Z", me)
ok("«My space»: the other languages' titles by number", words == {"en": {"2": "New"}}, words)
# the script itself, on a small store: a local name once hid the function, which only a real run shows
with tempfile.TemporaryDirectory() as tmp:
    os.makedirs(os.path.join(tmp, "scripts")); os.makedirs(os.path.join(tmp, "data"))
    for f in os.listdir(os.path.join(ROOT, "scripts")):
        if f.endswith(".py"):
            os.symlink(os.path.join(ROOT, "scripts", f), os.path.join(tmp, "scripts", f))
    os.remove(os.path.join(tmp, "scripts", "enrich.py")); open(os.path.join(tmp, "scripts", "enrich.py"), "w", encoding="utf-8").write(open(os.path.join(ROOT, "scripts", "enrich.py"), encoding="utf-8").read())
    now = dt.datetime.now(dt.timezone.utc)
    ps = [{"id": 100 - i, "date": (now - dt.timedelta(hours=i)).isoformat(), "title": f"خبر شمارهٔ {i}", "text": f"خبر شمارهٔ {i}\nبیت‌کوین بالا رفت و بازار آرام ماند", "category": "news", "coins": ["BTC"],
           "hashtags": [], "photos": [], "url": "https://t.me/x/1", "tr": {"en": {"title": f"News {i}", "text": "t"}}} for i in range(40)]
    json.dump(ps, open(os.path.join(tmp, "data", "posts.json"), "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, os.path.join(tmp, "scripts", "enrich.py")], capture_output=True, text=True, cwd=tmp)
    f = os.path.join(tmp, "data", "post_new.json")
    ok("enrich.py runs and writes the door's file", r.returncode == 0 and os.path.exists(f) and json.load(open(f, encoding="utf-8"))[0]["id"] == 100, r.stderr[-400:] or r.stdout[-200:])
    f = os.path.join(tmp, "data", "posts_me.json"); g = os.path.join(tmp, "data", "posts_me_en.json")
    ok("enrich.py writes the lists of «My space»", os.path.exists(f) and len(json.load(open(f, encoding="utf-8"))) == 40 and json.load(open(g, encoding="utf-8")).get("100") == "News 0")
print("all passed" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
