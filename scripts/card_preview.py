"""Preview sheet for the HTML card designs (cardhtml.py): two real dossiers × every family → out/*.png.
Run by .github/workflows/card-preview.yml on the card-preview branch; posts nothing."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import infocard as IC
import cardhtml as CH

POSTS = [
"""<b>تغییر استراتژی بزرگترین هولدر ژاپن: پایان اصل انباشت</b>

⚡️ <b>در ۳ ثانیه</b>
بزرگترین دارندهٔ بیت‌کوین ژاپن برای اولین بار بخشی از ذخیره‌اش را فروخت

📊 <b>عددهایی که باید بدانی</b>
• <b>۳۵ هزار</b> بیت‌کوین در ترازنامه
• <b>۱۲ درصد</b> افت سهم در یک هفته
• <b>۲.۴ میلیارد دلار</b> بدهی سررسید ۲۰۲۷

⚖️ <b>دو روی سکه</b>
🟢 ترازنامه سالم‌تر می‌شود
🔴 اعتماد به مدل انباشت ضربه می‌خورد

#بیت‌کوین #ژاپن""",
"""<b>ورود دوباره نهنگ‌ها به اتریوم بعد از سه ماه</b>

⚡️ <b>در ۳ ثانیه</b>
کیف‌پول‌های بزرگ در هفتهٔ گذشته بیش از هر زمان دیگری از تابستان اتریوم خریدند

📊 <b>عددهایی که باید بدانی</b>
• <b>۴۲۰ هزار</b> اتریوم خرید در هفت روز
• <b>۸ درصد</b> رشد آدرس‌های بالای ۱۰ هزار واحد

⚖️ <b>دو روی سکه</b>
🟢 فشار خرید در کف قیمت بیشتر شده
🔴 بخشی از این خرید برای پوشش ریسک صندوق‌هاست

#اتریوم #نهنگ""",
]

def main(out="out", only_html=False):
    os.makedirs(out, exist_ok=True)
    try:
        mk = IC.market()
    except Exception as ex:
        print("market", ex); mk = {}
    if not mk.get("rows"):
        import random
        r = random.Random(3); v = 93500; ser = []
        for i in range(48):
            v *= 1 + r.gauss(-0.0004, 0.004); ser.append((v, v, v, v))
        mk = {"rows": [{"sym": "BTC", "fa": "بیت‌کوین", "price": v, "chg": -1.8}, {"sym": "ETH", "fa": "اتریوم", "price": 3021.2, "chg": 0.9},
                       {"sym": "SOL", "fa": "سولانا", "price": 141.3, "chg": 2.4}, {"sym": "XRP", "fa": "ریپل", "price": 2.08, "chg": -0.6},
                       {"sym": "BNB", "fa": "بی‌ان‌بی", "price": 884.5, "chg": 0.3}], "series": ser}
    print("market src:", mk.get("src"), len(mk.get("series") or []))
    pages = []
    for i, post in enumerate(POSTS):
        c = IC._check_content(IC.parse_dossier(post))
        for fam, fn in CH.TEMPLATES.items():
            import random
            doc = fn(c, mk, random.Random(fam + str(i)))
            if doc:
                pages.append((f"{i+1}_{fam}", doc))
                open(os.path.join(out, f"{i+1}_{fam}.html"), "w").write(doc)
    if only_html:
        print(len(pages), "pages"); return
    shots = CH.shoot(pages)
    rep = {}
    for name, (png, r) in shots.items():
        open(os.path.join(out, name + ".png"), "wb").write(png)
        rep[name] = r
    json.dump(rep, open(os.path.join(out, "report.json"), "w"), ensure_ascii=False, indent=1)
    print(json.dumps(rep, ensure_ascii=False))

if __name__ == "__main__" and "--render" not in sys.argv:
    main(sys.argv[1] if len(sys.argv) > 1 else "out", "--html" in sys.argv)


def through_render(out="out"):
    """the bot's own path: infocard.render with CARD_STYLES on, six posts in a row with one history"""
    import logging
    logging.basicConfig(level=logging.INFO)
    os.environ["CARD_STYLES"] = "on"
    hist = {}
    for k in range(12):
        jpg = IC.render(IC.parse_dossier(POSTS[k % 2]), hist=hist)
        open(os.path.join(out, f"render_{k}.png"), "wb").write(jpg)
    print("families in order:", hist.get("fams"))


if __name__ == "__main__" and "--render" in sys.argv:
    through_render(sys.argv[1])
