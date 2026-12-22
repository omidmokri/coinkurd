"""Author: Omid Dabbaghchi Mokri. Check of scripts/post_unit.py on GitHub Actions (post-check.yml), sending nothing:
draws the automatic card for a calendar post, a news list and a market analysis, saves them as artifacts, decides
caption-or-preview for each, and puts one picture online the way a long post does, checking its address answers."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
import post_unit as PU  # noqa: E402

CAL = ("📅 امروز سه‌شنبه ۱ دی: خبرهای مهم اقتصادی\nساعت‌ها به وقت تهران\n\n🇺🇸 ۱۸:۳۰  اعتماد مصرف‌کننده (CB)، "
       "پیش‌بینی ۱۰۱٫۶، قبلی ۱۰۳٫۳\n\n⚠️ حوالی خبرهای آمریکا بازار معمولاً پرنوسان می‌شود؛ مدیریت ریسک یادت نرود.\n\n"
       "🌐 https://entekhab.net/calendar/\n\n@Coin_Kurd")
NEWS = "📰 ۲۴ ساعت گذشته در ۳۵ خبر\nیکشنبه ۲۹ آذر، صبح بخیر\n\n🏦 نهادها و صندوق‌ها\n" + "\n".join(
    f"▫️ خبر شمارهٔ {i} دربارهٔ بازار رمزارز و تصمیم‌های تازهٔ نهادهای مالی بزرگ" for i in range(1, 36))
ANA = ("```\n₿ بیت‌کوین: ۴۵٬۵۸۴ دلار؛ تغییر ۲۴ ساعته: −۰٫۴۱ درصد؛ نوسان ۲۴ ساعته: ۲٫۷۷ درصد\n"
       "زمان تحلیل: ۲۰۲۶-۱۲-۲۲ ساعت ۰۶:۱۵ به وقت جهانی\n\n۱. رژیم بازار\nوضعیت: فشردگی. روند کوتاه‌مدت خنثی است.\n"
       + "\n".join("داده: سطر نمونهٔ تحلیل برای سنجش طول متن و رفتار پست بلند در کانال" for _ in range(30)) + "\n```")
ok = True
for name, txt in (("calendar", CAL), ("news", NEWS), ("analysis", ANA)):
    t = PU.tidy(txt)
    assert "```" not in t
    img = PU.auto_card(t)
    print(f"{name}: {len(PU.plain(t))} chars, caption={PU.fits_caption(t)}, card={len(img) if img else None}")
    if img:
        open(f"/tmp/card_{name}.jpg", "wb").write(img)
    ok &= bool(img)
url, path = PU.host(open("/tmp/card_news.jpg", "rb").read())
print("online:", url)
ok &= bool(url)
print("RESULT:", "ok" if ok else "FAILED")
sys.exit(0 if ok else 1)
