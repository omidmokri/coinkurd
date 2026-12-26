# -*- coding: utf-8 -*-
"""What the site's support assistant knows — every feature, on every platform, in three languages.

The old index only had page titles and a dozen hand-written answers, so "how do I set an alert?" or
"is there a Chrome extension?" found nothing. This module is the knowledge: one entry per feature saying
what it does and where it lives (site page, bot section, extension tab, app), plus the how-to answers
people actually ask. build_assistant.py turns it into data/assistant.json.

The bot's own labels and descriptions (bot_menu.S) are read live, so a feature added to the bot is known
here without a second edit.
"""
BOT = "Kurd_kurdistan_bot"
ADMIN = "Kurdistan_Coin"
DISCORD = "https://discord.gg/TtT2BHmZyJ"


def L(fa, ckb, en):
    return {"fa": fa, "ckb": ckb, "en": en}


def bot_url(key=None):
    return f"https://t.me/{BOT}" + (f"?start=s_{key}" if key else "")


# site page ↔ bot section ↔ extension tab — one feature, every door it can be opened from
FEATURES = [
    ("/market/", ["pro"], None),
    ("/heatmap/", ["mmap"], None),
    ("/bubbles/", ["mmap"], None),
    ("/money-flow/", ["mmap", "flows"], None),
    ("/liquidity/", ["mmap"], None),
    ("/etf/", ["mmap"], None),
    ("/charts/", ["obs"], None),
    ("/world/", ["world"], None),
    ("/charts/liquidation-heatmap/", ["obs", "deriv"], None),
    ("/charts/liquidation-map/", ["obs", "deriv"], None),
    ("/charts/liquidations/", ["obs", "deriv"], None),
    ("/charts/hyperliquid/", ["obs", "deriv"], None),
    ("/charts/open-interest/", ["obs", "deriv"], None),
    ("/charts/funding-rate/", ["obs", "deriv"], None),
    ("/charts/long-short/", ["obs", "deriv"], None),
    ("/charts/cvd/", ["obs", "deriv"], None),
    ("/charts/basis/", ["obs", "deriv"], None),
    ("/charts/options/", ["obs", "opt"], None),
    ("/charts/mvrv/", ["obs", "cycle"], None),
    ("/charts/exchange-flows/", ["obs"], None),
    ("/charts/stablecoins/", ["obs", "mmap"], None),
    ("/charts/network/", ["obs", "chain"], None),
    ("/charts/defi/", ["obs"], None),
    ("/charts/risk/", ["obs"], None),
    ("/charts/scanner/", ["obs"], None),
    ("/charts/volume-profile/", ["obs"], None),
    ("/charts/bitcoin-cycle/", ["obs", "cycle"], None),
    ("/charts/block-cycle/", ["obs", "cycle"], None),
    ("/charts/halving-cycles/", ["obs", "cycle"], None),
    ("/charts/treasuries/", ["obs"], None),
    ("/charts/thermocap/", ["obs", "cycle"], None),
    ("/charts/price-models/", ["obs", "cycle"], None),
    ("/charts/capital-flow/", ["obs", "cycle"], None),
    ("/charts/hashprice/", ["obs", "chain"], None),
    ("/charts/eth-supply/", ["obs"], None),
    ("/charts/network-value/", ["obs", "cycle"], None),
    ("/charts/onchain-score/", ["obs", "cycle"], None),
    ("/charts/cycle-compass/", ["obs", "cycle"], None),
    ("/charts/capital-rotation/", ["obs"], None),
    ("/charts/decentralization/", ["obs", "chain"], None),
    ("/charts/sopr/", ["obs", "cycle"], None),
    ("/charts/hodl-waves/", ["obs", "cycle"], None),
    ("/charts/dormant/", ["obs", "cycle", "chain"], None),
    ("/charts/rare/", ["obs", "chain"], None),
    ("/charts/rare/stablecoin-velocity/", ["obs", "chain"], None),
    ("/charts/rare/usdt-vs-usdc/", ["obs", "chain"], None),
    ("/charts/rare/stablecoin-lead/", ["obs", "chain"], None),
    ("/charts/rare/vintage-spending/", ["obs", "chain"], None),
    ("/charts/rare/vintage-profit/", ["obs", "chain"], None),
    ("/charts/rare/coin-age-entropy/", ["obs", "chain"], None),
    ("/charts/rare/ageing-speed/", ["obs", "chain"], None),
    ("/charts/rare/cointime-corridor/", ["obs", "chain"], None),
    ("/charts/rare/fresh-blood/", ["obs", "chain"], None),
    ("/charts/rare/cohort-cost-basis/", ["obs", "chain"], None),
    ("/charts/rare/whale-gap/", ["obs", "chain"], None),
    ("/charts/rare/wallet-generations/", ["obs", "chain"], None),
    ("/charts/rare/short-term-pain/", ["obs", "chain"], None),
    ("/charts/rare/who-takes-profit/", ["obs", "chain"], None),
    ("/charts/rare/funding-vs-flows/", ["obs", "chain"], None),
    ("/charts/rare/dev-pulse/", ["obs", "chain"], None),
    ("/charts/rare/exchange-drain/", ["obs", "chain"], None),
    ("/charts/rare/chain-breadth/", ["obs", "chain"], None),
    ("/charts/rare/eth-btc-profit-gap/", ["obs", "chain"], None),
    ("/charts/rare/user-elasticity/", ["obs", "chain"], None),
    ("/charts/rare/weekend-rhythm/", ["obs", "chain"], None),
    ("/charts/rare/history-twin/", ["obs", "chain"], None),
    ("/calendar/", ["events"], None),
    ("/dashboard/", ["score", "opps", "movers"], None),
    ("/coins/", ["coin"], "market"),
    ("/compare/", ["cmp"], None),
    ("/fear-greed/", ["mkt"], "market"),
    ("/sectors/", ["flows"], None),
    ("/terminal/", ["deriv"], None),
    ("/onchain/", ["analysis", "chain"], "analysis"),
    ("/indicators/", ["ind"], None),
    ("/lab/", ["lab", "cycle"], None),
    ("/crypto-news/", ["news", "narr"], "report"),
    ("/sentiment/", ["sentim"], "reality"),
    ("/whales/", ["whales", "follow"], "reality"),
    ("/predict/", ["predict"], None),
    ("/today/", ["today", "brain"], None),
    ("/class/", ["class"], None),
    ("/weekly/", ["week"], None),
    ("/roundtable/", ["council", "brain"], None),
    ("/opportunity/", ["oppcost"], "reality"),
    ("/ledger/", ["ledger", "track"], "reality"),
    ("/track-record/", ["trackrec"], "reality"),
    ("/truth/", ["truth"], "reality"),
    ("/strategy-lab/", ["stratlab"], "analysis"),
    ("/regime/", ["regime"], "reality"),
    ("/anomalies/", ["anomaly"], "reality"),
    ("/iran-friction/", ["friction"], "reality"),
    ("/hype/", ["hype2"], "reality"),
    ("/silent-exit/", ["silent"], "reality"),
    ("/iran-correlation/", ["corr"], "reality"),
    ("/trader/", [], None),
    ("/journal/", ["tools"], None),
    ("/notes/", ["tools"], None),
    ("/board/", ["tools"], None),
    ("/floor/", ["tools"], None),
    ("/tools/", ["dca", "tools"], "calc"),
    ("/safety/", ["token"], None),
    ("/me/", ["center", "pf"], "alerts"),
    ("/encyclopedia/", ["enc"], "enc"),
    ("/bitcoin/", ["learn"], None),
    ("/map/", ["learn"], None),
    ("/kids/", ["learn"], None),
    ("/learn/", ["learn"], None),
    ("/#feed", ["posts"], "posts"),
]

EXT_TAB = {"market": L("بازار", "بازاڕ", "Market"), "report": L("گزارش", "ڕاپۆرت", "Report"),
           "analysis": L("تحلیل", "شیکاری", "Analysis"), "reality": L("واقعیت‌سنج", "ڕاستیپێو", "Reality check"),
           "enc": L("دانشنامه", "زانستنامە", "Encyclopedia"), "calc": L("ماشین‌حساب", "ژمێرەر", "Calculator"),
           "posts": L("کانال", "کەناڵ", "Channel"), "alerts": L("هشدار", "ئاگاداری", "Alerts")}

WHERE = {"site": L("در سایت", "لە ماڵپەڕ", "On the site"),
         "bot": L("در ربات تلگرام", "لە بۆتی تێلێگرام", "In the Telegram bot"),
         "ext": L("در افزونهٔ مرورگر، تب", "لە پێوەکراوی وێبگەڕ، تابی", "In the browser extension, tab"),
         "app": L("اپلیکیشن اندروید همین بخش‌ها را دارد.", "ئەپی ئەندرۆید هەمان بەشەکانی هەیە.",
                  "The Android app has the same sections.")}

# the words people use, mapped onto each other — the widget widens a question with these
SYNONYMS = [
    ["هشدار", "آلارم", "الارم", "اعلان", "نوتیفیکیشن", "alert", "alerts", "alarm", "notify", "ئاگادارکەرەوە", "ئاگاداری"],
    ["اپ", "اپلیکیشن", "اپلیکیشن", "برنامه", "موبایل", "اندروید", "apk", "app", "android", "mobile", "ئەپ", "ئەپڵیکەیشن", "مۆبایل", "ئەندرۆید"],
    ["افزونه", "اکستنشن", "افزونه‌ی", "extension", "addon", "کروم", "فایرفاکس", "chrome", "firefox", "پێوەکراو", "زیادکراو"],
    ["ربات", "بات", "bot", "بۆت", "ڕۆبۆت", "روبات"],
    ["نهنگ", "نهنگها", "whale", "whales", "نەهەنگ", "نەهەنگەکان"],
    ["زبان", "language", "زمان", "کوردی", "فارسی", "انگلیسی", "english", "kurdish"],
    ["رایگان", "مجانی", "free", "بێبەرامبەر", "هزینه", "پولی", "قیمت اشتراک"],
    ["آموزش", "یادگیری", "دوره", "کلاس", "course", "class", "learn", "فێربوون", "وانە", "خول"],
    ["دیسکورد", "discord", "دیسکۆرد"],
    ["پروکسی", "proxy", "فیلترشکن", "vpn", "پرۆکسی"],
    ["دعوت", "رفرال", "referral", "invite", "بانگهێشت", "معرفی دوستان"],
    ["ماشین حساب", "محاسبه", "calculator", "ژمێرەر", "حساب کنم"],
    ["سازنده", "موسس", "مؤسس", "بنیانگذار", "بنیان گذار", "founder", "creator", "دامەزرێنەر", "مدیر"],
    ["کتاب", "book", "کتێب"],
    ["قطعی", "اینترنت", "outage", "blackout", "قطع"],
    ["پورتفولیو", "سبد", "portfolio", "پۆرتفۆلیۆ", "دارایی"],
    ["تریدینگ ویو", "تریدینگویو", "tradingview", "اندیکاتور", "indicator", "ئیندیکاتۆر"],
    ["اسکم", "کلاهبرداری", "scam", "rug", "هانی پات", "honeypot", "فێڵ"],
    ["پرونده", "پرونده ها", "پرونده‌ها", "dossier", "dossiers", "دۆسیە", "دۆسیەی", "دۆسیەکان", "تحلیل عمیق"],
    ["شیکاری", "شیکاریی", "تحلیل", "analysis"],
]

FAQ = [
    (["افزونه", "اکستنشن", "افزونه کروم", "افزونه فایرفاکس", "extension", "chrome extension", "firefox", "پێوەکراو"],
     L("افزونهٔ مرورگر دارید؟", "پێوەکراوی وێبگەڕتان هەیە؟", "Is there a browser extension?"),
     L("بله، برای کروم و فایرفاکس. با یک کلیک قیمت زنده، گزارش روز، تحلیل آنچین، واقعیت‌سنج، دانشنامه، ماشین‌حساب، پست‌های کانال و هشدار قیمت را می‌بینید. قیمت کوین دلخواه با نگه‌داشتن ماوس روی آیکون دیده می‌شود و هیچ عددی روی لوگو نمی‌نشیند. به کوردی، فارسی، عربی و انگلیسی است. فایل نصب و راهنمای قدم‌به‌قدم در صفحهٔ افزونه است.",
       "بەڵێ، بۆ کرۆم و فایەرفۆکس. بە یەک کلیک نرخی زیندوو، ڕاپۆرتی ڕۆژ، شیکاریی ئانچین، ڕاستیپێو، زانستنامە، ژمێرەر، پۆستەکانی کەناڵ و ئاگاداریی نرخ دەبینیت. نرخ بە ڕاگرتنی ماوس لەسەر ئایکۆن دەردەکەوێت و هیچ شتێک لەسەر لۆگۆ نانیشێت. فایلی دامەزراندن و ڕێنمایی لە پەڕەی پێوەکراوەکەدایە.",
       "Yes, for Chrome and Firefox. One click shows live prices, the daily report, the on-chain analysis, the reality check, the encyclopedia, a calculator, channel posts and price alerts. Hover over the icon to see your coin's price — nothing is ever drawn over the logo. It speaks Kurdish, Persian, Arabic and English. The install file and step-by-step guide are on the extension page."),
     "/extension/"),
    (["اپلیکیشن", "اپ اندروید", "برنامه موبایل", "دانلود اپ", "apk", "android app", "ئەپی ئەندرۆید", "نصب روی گوشی",
      "آیفون", "ایفون", "iphone", "ios", "آیپد", "ویندوز", "windows", "دسکتاپ", "کامپیوتر", "ئایفۆن", "ویندۆز"],
     L("اپلیکیشن دارید؟ (اندروید، آیفون، ویندوز)", "ئەپتان هەیە؟ (ئەندرۆید، ئایفۆن، ویندۆز)", "Is there an app? (Android, iPhone, Windows)"),
     L("بله، برای همه: اندروید (فایل APK مستقیم، بدون گوگل‌پلی)، آیفون و آیپد (از سافاری با «Add to Home Screen» نصب می‌شود؛ تمام‌صفحه و همیشه به‌روز)، ویندوز ۱۰ و ۱۱ ۶۴ بیتی (برنامهٔ دسکتاپ با قیمت زندهٔ بیت‌کوین روی آیکون سینی)، و افزونهٔ کروم و فایرفاکس. همه رایگان و بدون تبلیغ‌اند و راهنمای قدم‌به‌قدم هر کدام در صفحهٔ اپلیکیشن‌ها است.",
       "بەڵێ، بۆ هەموو: ئەندرۆید (فایلی APK ڕاستەوخۆ، بێ گووگڵ پلەی)، ئایفۆن و ئایپاد (لە سافارییەوە بە «Add to Home Screen» دادەمەزرێت؛ پڕشاشە و هەمیشە نوێ)، ویندۆزی ١٠ و ١١ی ٦٤ بیت (بەرنامەی دێسکتۆپ بە نرخی زیندووی بیتکۆین لەسەر ئایکۆنی سینی)، و پێوەکراوی کرۆم و فایەرفۆکس. هەمووی بێبەرامبەر و بێ ڕیکلامە و ڕێنمایی هەر یەکێک لە پەڕەی ئەپەکاندایە.",
       "Yes, for all of them: Android (a direct APK, no Google Play), iPhone and iPad (installed from Safari with “Add to Home Screen”; full screen and always up to date), Windows 10 and 11 64-bit (a desktop app with the live bitcoin price on its tray icon), and the Chrome and Firefox extension. All free and ad-free; each has a step-by-step guide on the apps page."),
     "/app/"),
    (["امنیت", "آنتی ویروس", "آنتی‌ویروس", "انتی ویروس", "فایروال", "ویروس", "بدافزار", "فیشینگ", "antivirus", "firewall", "phishing", "virus",
      "security", "دژەڤایرۆس", "فایەروۆڵ", "ئاسایش", "ڤایرۆس"],
     L("برنامه‌ها برای امنیت چه می‌کنند؟ (آنتی‌ویروس، فایروال، سایت کلاهبرداری)", "بەرنامەکان بۆ ئاسایش چی دەکەن؟ (دژەڤایرۆس، فایەروۆڵ، ماڵپەڕی فێڵ)", "What do the programs do for security? (antivirus, firewall, scam sites)"),
     L("برنامهٔ ویندوز از نسخهٔ ۱٫۳ پنجرهٔ «امنیت رایانه» دارد: وضع آنتی‌ویروس و فایروال خود ویندوز، اسکن با Microsoft Defender، قطع اینترنت هر برنامه، برنامه‌های شروع، اتصال‌ها و وای‌فای، بررسی فایل و لینک، و فهرست تغییرها با برگرداندن. هیچ تغییری بدون پرسیدن از شما داده نمی‌شود و خودش آنتی‌ویروس نیست. افزونهٔ مرورگر از نسخهٔ ۱٫۱۲ جلوی سایت‌های فیشینگ و کلاهبرداری را می‌گیرد، اگر نشانی کیف پولی که کپی کرده‌اید عوض شده باشد یا صفحه‌ای عبارت بازیابی بخواهد هشدار می‌دهد و دانلود مشکوک را نگه می‌دارد. این‌ها را خودتان در تب «امنیت» روشن می‌کنید. هیچ برنامه‌ای همهٔ خطرها را نمی‌گیرد.",
       "بەرنامەی ویندۆز لە وەشانی ١٫٣ەوە پەنجەرەی «ئاسایشی کۆمپیوتەر»ی هەیە: دۆخی دژەڤایرۆس و فایەروۆڵی خودی ویندۆز، پشکنین بە Microsoft Defender، بڕینی ئینتەرنێتی هەر بەرنامەیەک، بەرنامەکانی دەستپێک، پەیوەندی و وایفای، پشکنینی فایل و لینک، و لیستی گۆڕانکارییەکان لەگەڵ گەڕاندنەوە. هیچ شتێک بێ پرسین لە تۆ ناگۆڕدرێت و خۆی دژەڤایرۆس نییە. پێوەکراوی وێبگەڕ لە وەشانی ١٫١٢ەوە ڕێگە لە ماڵپەڕی فیشینگ و فێڵ دەگرێت، ئەگەر ناونیشانی ئەو جزدانەی کۆپیت کردووە گۆڕدرابێت یان پەڕەیەک ڕستەی گەڕاندنەوە داوا بکات ئاگادارت دەکاتەوە، و داگرتنی گوماناوی ڕادەگرێت. ئەمانە خۆت لە تابی «ئاسایش» چالاکیان دەکەیت. هیچ بەرنامەیەک هەموو مەترسییەک ناگرێت.",
       "From version 1.3 the Windows app has a computer security window: how Windows' own antivirus and firewall stand, scans by Microsoft Defender, cutting any program's internet, startup programs, connections and Wi-Fi, checks of files and links, and a list of changes that can be taken back. Nothing changes without asking you, and it is not an antivirus itself. From version 1.12 the browser extension stops phishing and scam sites, warns when a wallet address you copied has been swapped or a page asks for a recovery phrase, and holds suspicious downloads. You turn these on in its Security tab. No program catches every danger."),
     "/app/"),
    (["ربات تلگرام", "ربات شما", "بات تلگرام", "telegram bot", "بۆتی تێلێگرام", "Kurd_kurdistan_bot"],
     L("ربات تلگرام شما چه کار می‌کند؟", "بۆتی تێلێگرامەکەتان چی دەکات؟", "What does your Telegram bot do?"),
     L("ربات @Kurd_kurdistan_bot همهٔ امکانات سایت را داخل تلگرام می‌آورد: بررسی توکن با آدرس قرارداد، پورتفولیو و کیف‌پول‌های فقط‌خواندنی، مرکز هشدارها (قیمت، لانچ جدید، نهنگ‌ها، حجم غیرعادی)، تحلیل بازار و آنچین، مقایسهٔ دو ارز، واقعیت‌سنج، رادار نهنگ‌ها، دانشنامه، پروکسی اضطراری، راهنمای قطعی اینترنت، بازی پیش‌بینی و دعوت دوستان. به پنج زبان: فارسی، کوردی سورانی، کرمانجی، عربی و انگلیسی. برای استفاده عضو کانال Coin_Kurd باشید.",
       "بۆتی @Kurd_kurdistan_bot هەموو تایبەتمەندییەکانی ماڵپەڕ دەهێنێتە ناو تێلێگرام: پشکنینی تۆکن، پۆرتفۆلیۆ، ناوەندی ئاگاداری، شیکاریی بازاڕ و ئانچین، بەراوردی دوو دراو، ڕاستیپێو، ڕاداری نەهەنگ، زانستنامە، پرۆکسی فریاکەوتن، یاریی پێشبینی و بانگهێشتی هاوڕێ. بە پێنج زمان.",
       "@Kurd_kurdistan_bot brings the whole site into Telegram: token checks by contract address, a portfolio with read-only wallets, an alert centre (price, new launches, whales, unusual volume), market and on-chain analysis, two-coin comparison, the reality check, the whale radar, the encyclopedia, emergency proxies, an internet-outage guide, the prediction game and referrals — in five languages. You need to be a member of the Coin_Kurd channel."),
     bot_url()),
    (["هشدار قیمت", "هشدار بگذارم", "آلارم قیمت", "alert", "price alert", "set alert", "ئاگاداریی نرخ", "ئاگادارکەرەوە"],
     L("چطور هشدار قیمت بگذارم؟", "چۆن ئاگاداریی نرخ دابنێم؟", "How do I set a price alert?"),
     L("سه راه دارید: ۱) در سایت، «فضای من» ← هشدارها؛ شرط‌ها را ترکیب کنید (قیمت، تغییر ۲۴ ساعته، RSI) و تا وقتی صفحه باز است اعلان می‌گیرید. ۲) در ربات تلگرام، «مرکز هشدارها»؛ حتی وقتی آفلاین هستید پیام می‌گیرید و تعداد هشدارها نامحدود است. ۳) در افزونهٔ مرورگر، تب «هشدار»؛ اعلان روی دسکتاپ می‌آید.",
       "سێ ڕێگا: ١) ماڵپەڕ ← «بۆشاییی من» ← ئاگادارییەکان. ٢) بۆتی تێلێگرام ← «ناوەندی ئاگاداری»؛ تەنانەت کاتێک ئۆفلاینیت پەیام وەردەگریت و ژمارەیان بێسنوورە. ٣) پێوەکراوی وێبگەڕ ← تابی «ئاگاداری».",
       "Three ways: 1) on the site, My space → Alerts — combine conditions (price, 24h change, RSI); you are notified while the page is open. 2) In the Telegram bot, the Alert centre — messages arrive even when you are offline, and alerts are unlimited. 3) In the browser extension, the Alerts tab — desktop notifications."),
     "/me/"),
    (["زبان", "تغییر زبان", "کوردی", "انگلیسی", "language", "change language", "kurdish", "زمان", "گۆڕینی زمان"],
     L("زبان سایت را چطور عوض کنم؟", "چۆن زمانی ماڵپەڕ بگۆڕم؟", "How do I change the language?"),
     L("دکمه‌های «فا / کو / EN» بالای هر صفحه زبان را بین فارسی، کوردی سورانی و انگلیسی عوض می‌کنند و انتخاب‌تان ذخیره می‌شود. در ربات تلگرام از منوی «بیشتر ← تغییر زبان» پنج زبان دارید.",
       "دوگمەکانی «فا / کو / EN» لە سەرەوەی هەر پەڕەیەک زمان دەگۆڕن و هەڵبژاردنەکەت هەڵدەگیرێت. لە بۆتدا لە «زیاتر ← گۆڕینی زمان» پێنج زمان هەیە.",
       "The “فا / کو / EN” buttons at the top of every page switch between Persian, Sorani Kurdish and English, and your choice is remembered. In the Telegram bot, More → Language offers five languages."),
     "/"),
    (["دیسکورد", "کلاس شبانه", "کلاس زنده", "آموزش زنده", "discord", "live class", "دیسکۆرد", "پۆلی شەوانە"],
     L("کلاس زنده دارید؟", "پۆلی زیندووتان هەیە؟", "Do you hold live classes?"),
     L("بله، هر شب از ساعت ۸ به وقت تهران در دیسکورد کوین کورد: آموزش بازار، تحلیل زنده و پاسخ به موضوع‌هایی که خودتان درخواست می‌کنید. رایگان است.",
       "بەڵێ، هەموو شەوێک لە کاتژمێر ٨ی شەو بە کاتی تاران لە دیسکۆردی کۆین کورد: فێرکردنی بازاڕ، شیکاریی زیندوو و وەڵامی داواکارییەکانتان. بێبەرامبەرە.",
       "Yes — every night from 8 pm Tehran time on the Coin Kurd Discord: market lessons, live analysis and answers to the topics you request. It is free."),
     DISCORD),
    (["سازنده", "موسس", "بنیانگذار", "چه کسی", "کی ساخته", "founder", "who made", "who is behind", "دامەزرێنەر", "امید مکری", "کتاب"],
     L("چه کسی پشت انتخاب است؟", "کێ لە پشت ئینتیخابەوەیە؟", "Who is behind Entekhab?"),
     L("امید دباغچی مکری، کارشناس ارشد مهندسی کامپیوتر (هوش مصنوعی و رباتیک) از دانشگاه کردستان و نویسندهٔ کتاب «راهنمای تحلیل تکنیکال برای درک بازار رمزارزها» با همکاری دکتر فردین اخلاقیان طاب. نشانی entekhab.net از دی ۱۳۸۲ ثبت شده و کانال Coin_Kurd از بهمن ۱۳۹۸ فعال است؛ داستان کامل در صفحهٔ «درباره انتخاب» است.",
       "ئومێد دەباغچی مکری، ماستەر لە ئەندازیاریی کۆمپیوتەر لە زانکۆی کوردستان و نووسەری کتێبی «ڕێنمایی شیکاریی تەکنیکی بۆ تێگەیشتن لە بازاڕی دراوە دیجیتاڵییەکان». چیرۆکی تەواو لە پەڕەی «دەربارە»دایە.",
       "Omid Dabbaghchi Mokri — MSc in Computer Engineering (AI and Robotics) from the University of Kurdistan and author of “A Guide to Technical Analysis for Understanding Cryptocurrency Markets”, co-written with Dr Fardin Akhlaghian Tab. entekhab.net was registered in December 2003 and the Coin_Kurd channel has run since January 2020; the full story is on the About page."),
     "/about/"),
    (["آیدی تریدینگ ویو", "اندیکاتور خصوصی", "دسترسی اندیکاتور", "invite only", "tradingview access", "ابزار تیم", "روژ کردستان"],
     L("دسترسی اندیکاتورهای TradingView را چطور بگیرم؟", "چۆن دەستگەیشتن بە ئیندیکاتۆرەکانی TradingView وەربگرم؟", "How do I get access to your TradingView indicators?"),
     L(f"رایگان است و همراه آموزش فعال می‌شود: آیدی TradingView خود را در تلگرام برای @{ADMIN} بفرستید. دو ابزار از مجموعه سال‌هاست برای کسی فعال نمی‌شود تا سرمایهٔ کاربران ایرانی به تیم‌های خارجی منتقل نشود. سیگنال‌های اندیکاتورها در صفحهٔ «اندیکاتورهای اختصاصی» هم هست.",
       f"بێبەرامبەرە و لەگەڵ فێرکردن چالاک دەکرێت: ئایدیی TradingViewەکەت لە تێلێگرام بۆ @{ADMIN} بنێرە.",
       f"It is free and comes with the lessons: send your TradingView username to @{ADMIN} on Telegram. Two tools in the set are not enabled for anyone, so that Iranian users' capital is not sent to foreign teams. The indicators' signals are also on the Signature indicators page."),
     f"https://t.me/{ADMIN}"),
    (["پروکسی", "فیلتر", "اینترنت قطع", "قطعی اینترنت", "proxy", "internet outage", "پرۆکسی", "vpn"],
     L("اینترنت قطع یا فیلتر است؛ چه کنم؟", "ئینتەرنێت پچڕاوە؛ چی بکەم؟", "The internet is down or filtered — what can I do?"),
     L("در ربات تلگرام، «پروکسی اضطراری» پروکسی‌های تلگرام را به ترتیب گزارش کاربران داخل ایران می‌دهد و «راهنمای قطعی اینترنت» وضعیت اینترنت، کیت آمادگی و قیمت‌های سبک را نشان می‌دهد. افزونهٔ مرورگر آخرین دادهٔ دریافتی را هم نگه می‌دارد.",
       "لە بۆتدا «پرۆکسی فریاکەوتن» و «ڕێنمایی پچڕانی ئینتەرنێت» هەن.",
       "In the Telegram bot, Emergency proxy lists Telegram proxies ranked by reports from users inside Iran, and the Internet-outage guide shows connectivity, a preparedness kit and lightweight prices. The browser extension also keeps the last data it received."),
     bot_url("proxy")),
    (["دعوت دوستان", "رفرال", "لینک دعوت", "جایزه", "referral", "invite friends", "بانگهێشت"],
     L("دعوت از دوستان چه جایزه‌ای دارد؟", "بانگهێشتی هاوڕێ چ خەڵاتێکی هەیە؟", "Do I get anything for inviting friends?"),
     L("در ربات تلگرام، بخش «دعوت دوستان و پاداش» لینک اختصاصی شما را می‌دهد؛ هر عضو تازه‌ای که با آن بیاید برایتان امتیاز ثبت می‌شود.",
       "لە بۆتدا بەشی «بانگهێشتی هاوڕێ» بەستەری تایبەتی خۆت دەدات و هەر ئەندامێکی نوێ خاڵت بۆ تۆمار دەکات.",
       "In the Telegram bot, Invite friends & rewards gives you a personal link; every new member who joins through it earns you points."),
     bot_url("ref")),
    (["نبرد من", "نبرد کن", "میدان نبرد", "نبرد", "battle", "battlefield", "my battle", "fight", "شەڕی من", "شەڕ بکە", "مەیدانی شەڕ"],
     L("«نبرد من» چیست؟", "«شەڕی من» چییە؟", "What is My Battle?"),
     L("بازار زندهٔ بیت‌کوین به شکل یک جبههٔ کامل سه‌بعدی در خشکی، دریا، هوا و فضا: سفارش‌های خرید ارتش گاوها و سفارش‌های فروش ارتش خرس‌ها هستند، هر معامله یک شلیک واقعی است، سفارشی که چند سطح اوردربوک را یکجا جارو کند ربات‌ها و سگ‌های رباتیک را به میدان می‌فرستد، لیکوئید شدن‌ها حملهٔ پهپاد، جنگنده‌های ناو هواپیمابر، موشک و زیردریایی می‌شوند و ماهواره از هر دو ارتش گزارش اطلاعاتی می‌دهد؛ با دادهٔ زندهٔ Binance، OKX و Bybit و بدون ثبت‌نام.",
       "بازاڕی زیندووی بیتکۆین وەک بەرەیەکی تەواوی سێ‌ڕەهەندی لە وشکانی، دەریا، ئاسمان و بۆشایی: داواکارییەکانی کڕین سوپای گاکانن و داواکارییەکانی فرۆشتن سوپای ورچەکان، هەر مامەڵەیەک تەقەیەکی ڕاستەقینەیە، داواکارییەک کە چەند ئاستی ئۆردەربووک بە یەکجار بماڵێت ڕۆبۆت و سەگە ڕۆبۆتییەکان دەنێرێتە مەیدان، فڕۆکە جەنگییەکان لە کەشتیی فڕۆکەهەڵگرەوە هەڵدەستن و مانگی دەستکرد ڕاپۆرتی هەواڵگری لە هەردوو سوپا دەدات؛ بە داتای زیندووی Binance، OKX و Bybit.",
       "The live bitcoin market as a complete 3D front on land, at sea, in the air and from orbit: buy orders are the bulls' army and sell orders the bears', every trade is a real shot, an order that sweeps several levels of the book at once sends the robots and robot dogs out, liquidations become drone, carrier-jet, missile and submarine strikes, and a satellite reports on both armies — live data from Binance, OKX and Bybit, no sign-up."),
     "/battle/"),
    (["بازی", "بازی‌ها", "بازی بیت‌کوین", "بازی های بیت کوین", "گیم", "گاوصندوق", "game", "games", "bitcoin game", "arcade", "یاری", "یارییەکان", "یاریی بیتکۆین"],
     L("بازی هم دارید؟", "یاریشتان هەیە؟", "Do you have games?"),
     L("بله، هفت بازی سه‌بعدی بیت‌کوین در صفحهٔ «بازی‌ها»: گردنهٔ هاوینگ (رانندگی)، سکهٔ غلتان، زنجیره (پارکور)، مشعل نوروز، دریای نقدینگی (نبرد دریایی)، نگهبان نود و فروریزش (معمای فیزیک). هر بازی سه هدف دارد و هر هدف یک بیت‌کوین به گاوصندوقت اضافه می‌کند، جمعاً ۲۱. این‌ها امتیاز بازی‌اند، نه پول واقعی. رایگان، بدون ثبت‌نام و بدون دوربین؛ روی گوشی و کامپیوتر، به پنج زبان. پایین همان صفحه یک بازی آموزشی ترید هم هست.",
       "بەڵێ، حەوت یاریی سێ‌ڕەهەندیی بیتکۆین لە پەڕەی «یارییەکان»: گەدووکی هاڤینگ (لێخوڕین)، سکەی غلۆر، زنجیرە (پارکۆر)، مەشخەڵی نەورۆز، دەریای نەختینەیی (جەنگی دەریایی)، پاسەوانی نۆد و داڕمان (مەتەڵی فیزیا). هەر یارییەک سێ ئامانجی هەیە و هەر ئامانجێک بیتکۆینێک دەخاتە گەنجینەکەتەوە، کۆی گشتی ٢١. ئەمانە خاڵی یارین، نەک پارەی ڕاستەقینە. بێبەرامبەر، بێ تۆمارکردن و بێ کامێرا؛ لەسەر مۆبایل و کۆمپیوتەر، بە پێنج زمان.",
       "Yes, seven 3D bitcoin games on the Games page: Halving Pass (driving), Rolling Coin, The Chain (parkour), Newroz Torch, Sea of Liquidity (a naval battle), Node Guardian and Controlled Collapse (a physics puzzle). Each has three goals, and every goal adds one bitcoin to your vault, 21 in all. They are game points, not real money. Free, no sign-up and no camera; on phone and computer, in five languages. A trading learning game sits at the bottom of the same page."),
     "/games/"),
    (["رایگان", "هزینه", "اشتراک", "پولی", "subscription", "free", "cost", "pricing", "بێبەرامبەر"],
     L("استفاده رایگان است؟", "بەکارهێنان بێبەرامبەرە؟", "Is it free?"),
     L("بله، همه‌چیز رایگان و بدون ثبت‌نام است: سایت، ربات، اپلیکیشن، افزونه، کلاس شبانهٔ دیسکورد و دسترسی اندیکاتورها. هیچ دوره و هیچ سیگنال پولی‌ای نمی‌فروشیم.",
       "بەڵێ، هەموو شتێک بێبەرامبەر و بێ تۆمارکردنە: ماڵپەڕ، بۆت، ئەپ، پێوەکراو و پۆلی شەوانە.",
       "Yes — everything is free and needs no sign-up: the site, the bot, the app, the extension, the nightly Discord class and indicator access. We sell no courses and no paid signals."),
     "/about/"),
    (["تماس", "پشتیبانی", "ادمین", "ارتباط", "contact", "support", "admin", "help", "human", "پەیوەندی"],
     L("چطور با شما تماس بگیرم؟", "چۆن پەیوەندیت پێوە بکەم؟", "How do I contact you?"),
     L(f"دکمهٔ «گفتگو با پشتیبان» در همین پنجره گفتگوی تلگرام با @{ADMIN} را باز می‌کند و پرسش‌تان را هم کپی می‌کند. گروه گفت‌وگو t.me/Coin_Kurd_Group و کلاس شبانهٔ دیسکورد هم هست.",
       f"دوگمەی «گفتوگۆ لەگەڵ پشتگیری» تێلێگرام لەگەڵ @{ADMIN} دەکاتەوە.",
       f"The “talk to a human” button in this window opens a Telegram chat with @{ADMIN} and copies your question. There is also the discussion group t.me/Coin_Kurd_Group and the nightly Discord class."),
     f"https://t.me/{ADMIN}"),
    (["کانال تلگرام", "گروه", "اینستاگرام", "فیسبوک", "یوتیوب", "شبکه اجتماعی", "telegram channel", "instagram", "facebook", "youtube", "کەناڵ"],
     L("کانال‌ها و شبکه‌های اجتماعی شما کجاست؟", "کەناڵ و تۆڕە کۆمەڵایەتییەکانتان؟", "Where are your channels and social accounts?"),
     L("کانال t.me/Coin_Kurd، گروه t.me/Coin_Kurd_Group، ربات @Kurd_kurdistan_bot، اینستاگرام instagram.com/coin_kurd، ایکس x.com/omid_mokri، صفحهٔ فیسبوک Entekhab.net، یوتیوب و دیسکورد کوین کورد. آرشیو کامل پست‌های کانال با دسته‌بندی در خود سایت هم هست.",
       "کەناڵ t.me/Coin_Kurd، گرووپ t.me/Coin_Kurd_Group، بۆت @Kurd_kurdistan_bot، ئینستاگرام، X، فەیسبووک (Entekhab.net)، یوتیوب و دیسکۆرد.",
       "Channel t.me/Coin_Kurd, group t.me/Coin_Kurd_Group, bot @Kurd_kurdistan_bot, instagram.com/coin_kurd, x.com/omid_mokri, the Facebook Page Entekhab.net, YouTube and the Coin Kurd Discord. The full categorised archive of the channel is on the site too."),
     "/#feed"),
    (["به روز", "هر چند وقت", "آپدیت", "update", "how often", "fresh", "نوێ", "سلامت", "سلامت داده", "وضعیت سایت",
      "خرابی", "کار نمی کند", "status", "health", "is the site down", "ساغی", "دۆخی ماڵپەڕ"],
     L("داده‌ها هر چند وقت به‌روز می‌شوند؟", "داتا هەر چەند جار نوێ دەبێتەوە؟", "How often is the data updated?"),
     L("قیمت‌ها در صفحه‌ها زنده‌اند؛ آرشیو کانال و بیشتر داده‌ها هر ۱۵ دقیقه به‌روز می‌شوند و تازگی هر منبع در صفحهٔ «شفافیت و وضعیت» نشان داده می‌شود.",
       "نرخەکان زیندوون؛ ئەرشیڤ و زۆربەی داتا هەر ١٥ خولەک نوێ دەبنەوە.",
       "Prices on the pages are live; the channel archive and most data refresh every 15 minutes, and each source's freshness is shown on the Status page."),
     "/status/"),
    (["مولتی چارت", "مولتی‌چارت", "چند چارت", "چند نمودار", "بازپخش نمودار", "بازپخش کندل", "بار ریپلی", "تایم فریم ثانیه",
      "تایم‌فریم ثانیه‌ای", "تقویم اقتصادی", "بازار زنده", "multi chart", "multichart", "bar replay", "chart replay",
      "seconds timeframe", "economic calendar", "live market", "چەند چارت", "دووبارە پەخشی چارت", "دووبارە پەخشی مۆم",
      "تایمفرەیمی چرکەیی", "ڕۆژژمێری ئابووری", "بازاڕی زیندوو", "رنکو", "renko", "کاگی", "kagi", "فراز", "faraz"],
     L("مولتی‌چارت، بازپخش نمودار و تقویم اقتصادی دارید؟", "چەند چارت، دووبارە پەخشی چارت و ڕۆژژمێری ئابووریتان هەیە؟",
       "Do you have multi-chart, bar replay and an economic calendar?"),
     L("بله، در صفحهٔ «بازار زنده»: تا ۱۶ نمودار هم‌زمان با همگام‌سازی نماد، تایم‌فریم، خط‌نشانگر و اندیکاتورها؛ تایم‌فریم ثانیه‌ای "
       "و هر تایم‌فریم دلخواه؛ ۱۷ نوع نمودار از جمله رنکو، کاگی، نقطه و رقم و شکست خط؛ بازپخش کندل‌ها و معاملهٔ تمرینی؛ ۷۰ اندیکاتور و "
       "ابزارهای فیبوناچی، گن و چنگال اندروز؛ دیده‌بان با بخش‌بندی و پرچم رنگی؛ هشدار قیمت و اندیکاتور؛ و تقویم اقتصادی با هشدار پیش "
       "از انتشار خبر. همهٔ کوین‌های بایننس و بازار ایران به تومان (دلار، یورو، طلا، سکه، تتر و بیت‌کوین تومانی) هم آنجاست. همه‌چیز "
       "خودکار در مرورگر شما ذخیره می‌شود. در ربات هم بخش «بازار زنده» آن را داخل تلگرام باز می‌کند.",
       "بەڵێ، لە پەڕەی «بازاڕی زیندوو»: تا ١٦ چارت پێکەوە بە هاوکاتکردنی دراو، تایمفرەیم، هێڵی نیشاندەر و ئیندیکاتۆرەکان؛ تایمفرەیمی "
       "چرکەیی و هەر تایمفرەیمێکی دڵخواز؛ ١٧ جۆری چارت لەوانە ڕێنکۆ، کاگی، خاڵ و ژمارە و شکانی هێڵ؛ دووبارە پەخشی مۆمەکان و مامەڵەی "
       "ڕاهێنان؛ ٧٠ ئیندیکاتۆر و ئامرازەکانی فیبۆناچی، گان و چنگاڵی ئەندرووز؛ لیستی چاودێری بە بەش و ئاڵای ڕەنگی؛ ئاگادارکەرەوەی نرخ و "
       "ئیندیکاتۆر؛ و ڕۆژژمێری ئابووری بە ئاگادارکردنەوە پێش بڵاوبوونەوەی هەواڵ. هەموو کۆینەکانی بایننس و بازاڕی ئێران بە تمەنیش "
       "(دۆلار، یۆرۆ، زێڕ، سکە، تەتەر و بیتکۆین بە تمەن) لەوێیە. لە بۆتیشدا بەشی «بازاڕی زیندوو» لە ناو تێلێگرام دەیکاتەوە.",
       "Yes — on the Live market page: up to 16 charts at once with synced symbol, timeframe, crosshair and indicators; seconds "
       "timeframes and any custom timeframe; 17 chart types including Renko, Kagi, Point & Figure and Line Break; bar replay with practice "
       "trades; 70 indicators plus Fibonacci, Gann and Andrews' pitchfork tools; watchlists with sections and colour flags; price and "
       "indicator alerts; and the economic calendar with an alert before each release. Every Binance coin and Iran's market in toman "
       "(dollar, euro, gold, coins, tether and bitcoin in toman) are there too. Everything is saved in your browser. In the Telegram bot, "
       "“Live market” opens it inside Telegram."),
     "/market/"),
    (["سه‌بعدی", "سه بعدی", "نمودار سه‌بعدی", "چارت سه‌بعدی", "دیوار قلابی", "روزهای شبیه", "طبقه تایم‌فریم", "3d", "3d chart", "fake walls", "spoofing", "similar days", "سێ‌ڕەهەندی",
      "چارتی سێ‌ڕەهەندی", "دیوارە ساختەکان", "ڕۆژە هاوشێوەکان"],
     L("نمودار سه‌بعدی بازار چه دارد؟", "چارتی سێ‌ڕەهەندیی بازاڕ چی تێدایە؟", "What is in the 3D chart?"),
     L("در صفحهٔ «بازار زنده» دکمهٔ 3D را بزنید. کندل‌ها، «جان روند» یا «تار و پود»، خرید و فروش در هر قیمت، و «کردستانی مکری استراتژی» با راهروی هر معامله از ورود تا خروج را می‌بینید؛ برش و خط‌کش عدد دقیق هر نقطه را می‌دهند. بازپخش کندل‌به‌کندل هم داخل 3D کار می‌کند. زوم با چرخ ماوس به طرف نشانگر می‌رود و قیمت‌ها و تاریخ‌ها را می‌شود کشید؛ در منوی «لایه‌ها» هر لایه (لیکوییدیشن، پروفایل، برجستگی، عدد خالص، نکته‌ها، ترسیم‌ها، روزهای پیش رو) کلید و تنظیم خودش را دارد: اندازه، پررنگی، کمترین مقدار، جا و رنگ. "
       "لایه‌ی «پول واردشده و خارج‌شده» خرید منهای فروش را بالای کندل‌ها جمع می‌زند. هفت نمای دیگر هم هست: پرونده‌ی یک قیمت (هر بار که بازار به قیمتی که رویش می‌زنید رسیده، برگشته یا رد شده)، ساعت‌های روز (کدام ساعت‌ها بیشتر تکان می‌خورند)، طبقه‌های تایم‌فریم (۱۵ دقیقه تا روزانه روی یک محور قیمت با سطح‌های مشترک)، دیوارهای قلابی (سفارش‌های بزرگی که قبل از رسیدن قیمت جمع می‌شوند؛ نشانه است، نه مدرک)، روزهای شبیه گذشته با شمارش "
       "اتفاق بعدشان، همه‌ی معامله‌های گذشته‌ی «کردستانی مکری استراتژی» از یک نقطه‌ی ورود، و نقشه‌ی معامله‌ای که خودتان در ODM ساخته‌اید با سفارش‌های بزرگ سر راهش. هیچ‌کدام پیش‌بینی یا سیگنال نیست.",
       "لە پەڕەی «بازاڕی زیندوو» دوگمەی 3D دابگرە. مۆمەکان، «گیانی ڕەوت» یان «تان و پۆ»، کڕین و فرۆشتن لە هەر نرخێک، و Kurdistani Mokri Strategy لەگەڵ ڕاڕەوی هەر مامەڵەیەک لە چوونەژوورەوە تا دەرچوون دەبینیت؛ بڕین و ڕاستە ژمارەی وردی هەر "
       "خاڵێک دەدەن. دووبارە پەخشی مۆم بە مۆم لەناو 3Dیش کار دەکات. زووم بە ویلی ماوس بەرەو نیشاندەر دەچێت، و لە مێنیوی «چینەکان» هەر چینێک کلیل و ڕێکخستنی خۆی هەیە: قەبارە، تۆخی، کەمترین بڕ، شوێن و ڕەنگ. چینی «پارەی هاتوو و چوو» کڕین کەم فرۆشتن لە سەرووی مۆمەکان کۆ دەکاتەوە. حەوت دیمەنی تریش هەیە: دۆسیەی یەک نرخ (هەر جارێک بازاڕ گەیشتووەتە ئەو نرخەی لێی دەدەیت، گەڕاوەتەوە یان تێپەڕیوە)، کاتژمێرەکانی ڕۆژ (کام کاتژمێر زیاتر دەجوڵێت)، نهۆمەکانی تایمفرەیم (١٥ خولەک تا ڕۆژانە لەسەر یەک تەوەری نرخ لەگەڵ ئاستە هاوبەشەکان)، دیوارە ساختەکان (داواکاریی گەورە کە پێش گەیشتنی نرخ لادەبرێن؛ نیشانەیە، نەک بەڵگە)، ڕۆژە "
       "هاوشێوەکانی ڕابردوو لەگەڵ ژماردنی ئەوەی دواتر ڕوویدا، هەموو مامەڵەکانی ڕابردووی Kurdistani Mokri Strategy لە یەک خاڵی چوونەژوورەوە، و ئەو نەخشەی مامەڵەیەی خۆت لە ODM دروستت کردووە لەگەڵ داواکارییە گەورەکانی سەر ڕێگای. هیچیان پێشبینی یان سیگناڵ نییە.",
       "On the Live market page, press the 3D button. You see candles, Trend Life or Warp and Weft, bought and sold volume at every price, and Kurdistani Mokri Strategy with a corridor for each trade from entry to exit; a cut and a ruler give the "
       "exact number at any point. Bar replay works inside 3D too. The mouse wheel zooms to the pointer, and the prices and dates can be pulled to stretch them; in the Layers menu every layer (liquidations, profiles, relief, net figures, callouts, drawings, days ahead) has its own switch and settings: size, opacity, least amount, place and colours. The layer Money in and out adds up bought minus sold over the candles. Seven more views: one price (every time the market came to the price you click, and whether it turned back or went through), hours of the day (which hours move most), timeframe floors (15 minutes to daily on one price axis with the levels they share), vanishing walls (big orders taken away before the price reaches them; a sign, not proof), "
       "similar past days with a count of what came next, all past trades of Kurdistani Mokri Strategy from one entry point, and the trade plan you built in ODM with the big orders on its way. None of it is a forecast or a signal."),
     "/market/"),
    (["زبان", "زبان‌ها", "ارز کشور", "ارز من", "قیمت به یورو", "قیمت به لیر", "نرخ دلخواه", "نرخ خودم", "language", "languages",
      "my currency", "local currency", "euro", "lira", "rupee", "own rate", "زمان", "زمانەکان", "دراوی خۆم", "نرخی خۆم", "یۆرۆ",
      "deutsch", "türkçe", "русский", "español"],
     L("بازار زنده به زبان‌ها و ارزهای دیگر هم هست؟", "بازاڕی زیندوو بە زمان و دراوەکانی تریش هەیە؟",
       "Is the live market in other languages and currencies too?"),
     L("بله: میز «بازار زنده» به ۶۶ زبان است و هر زبان نشانی خودش را دارد (مثلاً entekhab.net/market/de/ یا /market/tr/)؛ "
       "دکمهٔ کرهٔ زمین در نوار بالا فهرست زبان‌ها را باز می‌کند. دکمهٔ ارز کنار آن، قیمت همهٔ کوین‌های بایننس را به ارز کشور شما نشان "
       "می‌دهد (یورو، لیر، روپیه، ین و حدود ۱۵۰ ارز دیگر)، به همان روش تومان: قیمت بایننس × ارزش یک تتر به آن ارز در همان روز (نرخ "
       "مرجع روزانه). می‌توانید نرخ خودتان را هم برای یک تتر یا یک دلار وارد کنید تا همهٔ کندل‌ها و قیمت‌ها با آن حساب شوند. زبان کردی زبانی کهن و غنی با گویش‌های گوناگون است. دو گویش اصلی آن، سورانی و کرمانجی، در این سایت در دسترس‌اند.",
       "بەڵێ: مێزی «بازاڕی زیندوو» بە ٦٦ زمانە و هەر زمانێک ناونیشانی خۆی هەیە (بۆ نموونە entekhab.net/market/de/ یان /market/tr/)؛ "
       "دوگمەی گۆی زەوی لە شریتی سەرەوە لیستی زمانەکان دەکاتەوە. دوگمەی دراو لە تەنیشتیەوە نرخی هەموو کۆینەکانی بایننس بە دراوی "
       "وڵاتەکەت پیشان دەدات (یۆرۆ، لیرە، ڕووپیە، یەن و نزیکەی ١٥٠ دراوی تر)، بە هەمان ڕێگای تمەن: نرخی بایننس × بەهای یەک تەتەر "
       "بەو دراوە لەو ڕۆژەدا (نرخی سەرچاوەی ڕۆژانە). دەتوانیت نرخی خۆتیش بۆ یەک تەتەر یان یەک دۆلار بنووسیت تا هەموو مۆم و نرخەکان "
       "بەوە هەژمار بکرێن. کوردی زمانێکی کۆن و دەوڵەمەندە و چەندین شێوەزاری جۆراوجۆری هەیە. دوو شێوەزاری سەرەکیی، سۆرانی و کورمانجی، لەم ماڵپەڕەدا بەردەستن.",
       "Yes: the Live market workspace is in 66 languages, each at its own address (e.g. entekhab.net/market/de/ or /market/tr/); the "
       "globe button in the top bar opens the list. The currency button next to it shows every Binance coin in your country's currency "
       "(euro, lira, rupee, yen and about 150 more), worked out like the toman: the Binance price × what one tether is worth in that "
       "currency that day (a daily reference rate). You can also type your own rate for one tether or one dollar, and every candle and "
       "price then uses it. Kurdish is an ancient and rich language with many dialects. Its two main dialects, Sorani and Kurmanji, are available on this site."),
     "/market/"),
    (["بک تست", "بک‌تست", "بکتست", "backtest", "back test", "تستر استراتژی", "strategy tester", "بهینه سازی", "بهینه‌سازی", "optimizer",
      "حساب تمرینی", "practice account", "دیده بان بازار", "دیده‌بان بازار", "market watch", "screener", "اسکرینر", "هشدار خبر",
      "هشدار اخبار", "news alert", "اخبار روی چارت", "news on chart", "هشدار خط روند", "trendline alert", "کد qr", "qr code",
      "انتقال به گوشی", "باکتێست", "باشترکردن", "چاودێری بازاڕ", "ئاگادارکەرەوەی هەواڵ", "هەواڵ لەسەر چارت",
      "فیوچرز", "فیوچرز فصلی", "b-adj", "badj", "futures", "quarterly futures", "فیوچەرز"],
     L("بک‌تست، بهینه‌سازی استراتژی و دیده‌بان بازار دارید؟", "باکتێست، باشترکردنی ستراتیژ و چاودێری بازاڕتان هەیە؟",
       "Do you have backtesting, strategy optimization and a market watch?"),
     L("بله، در «بازار زنده»: دکمهٔ «بک‌تست» ۸ استراتژی (و روی BTC سیگنال‌های کردستانی) را روی تاریخچهٔ چارت تا ۲۰٬۰۰۰ کندل می‌آزماید؛ "
       "بهینه‌ساز همهٔ تنظیمات یک بازه را امتحان و رتبه‌بندی می‌کند و هر گزارش سود خالص، درصد برد، فاکتور سود، بیشترین افت، شارپ، "
       "منحنی سرمایه و فایل CSV معامله‌ها را دارد. در بازپخش، حساب تمرینی با سفارش لیمیت و استاپ، حد ضرر و سود، حد ضرر متحرک، اهرم و "
       "کارمزد کار می‌کند. «دیده‌بان بازار» همهٔ کوین‌های بایننس یا بازار ایران را با حجم، تغییر، دامنهٔ ۲۴ساعته و RSI مرتب و فیلتر "
       "می‌کند. هشدار هم برای حرکت درصدی، خط روند و کانال، اندیکاتور و اخبار هست؛ اخبار هر ارز روی چارت دیده می‌شود و با لینک یا کد QR "
       "همان فضای کار در گوشی باز می‌شود. فیوچرز فصلی بیت‌کوین و اتریوم (بای‌بیت) هم به‌صورت یک چارت پیوسته با دکمهٔ B-ADJ "
       "(تعدیل تاریخچه در هر جابه‌جایی قرارداد) هست. همه شبیه‌سازی است و به هیچ صرافی وصل نمی‌شود.",
       "بەڵێ، لە «بازاڕی زیندوو»: دوگمەی «باکتێست» ٨ ستراتیژ (و لەسەر BTC سیگناڵەکانی کوردستانی) لەسەر مێژووی چارت تا ٢٠٬٠٠٠ مۆم "
       "تاقی دەکاتەوە؛ باشترکەر هەموو ڕێکخستنەکانی مەودایەک دەپشکنێت و ڕیزیان دەکات و هەر ڕاپۆرتێک قازانجی پوخت، ڕێژەی بردنەوە، "
       "فاکتەری قازانج، گەورەترین دابەزین، شارپ، هێڵی سەرمایە و فایلی CSVی مامەڵەکانی تێدایە. لە دووبارە پەخشدا هەژماری ڕاهێنان بە "
       "ئۆردەری لیمیت و ستۆپ، سنووری زیان و قازانج، لیڤەرێج و کرێ کار دەکات. «چاودێری بازاڕ» هەموو کۆینەکانی بایننس یان بازاڕی ئێران "
       "بەپێی قەبارە، گۆڕان و RSI ڕیز و پاڵاوتن دەکات. ئاگادارکەرەوە بۆ جووڵەی ڕێژەیی، هێڵی ڕەوت و کەناڵ، ئیندیکاتۆر و هەواڵیش هەیە. "
       "فیوچەرزی وەرزیی بیتکۆین و ئیسیریۆم (بایبیت) وەک یەک چارتی بەردەوام لەگەڵ دوگمەی B-ADJ هەیە. "
       "هەموو شتێک هاوشێوەکردنە و بە هیچ ئاڵوگۆڕخانەیەک پەیوەندی ناکات.",
       "Yes — on the Live market page: the Backtest button tests 8 strategies (plus the Kurdistani signals on BTC) on up to 20,000 bars of "
       "the chart's history; the optimizer tries every setting in a range and ranks them, and each report has the net result, win rate, "
       "profit factor, max drawdown, Sharpe, the equity curve and a CSV of the trades. In bar replay, a practice account works with limit "
       "and stop orders, stop-loss and take-profit, a trailing stop, leverage and fees. Market watch sorts and filters every Binance coin or "
       "Iran's market by volume, change, 24h range and RSI. Alerts also cover % moves, trend lines and channels, indicators and news; a "
       "coin's news shows on the chart, and a link or QR code opens the same workspace on your phone. Bitcoin and Ethereum quarterly "
       "futures (Bybit) run as one continuous chart with a B-ADJ button that back-adjusts each roll. It is all simulation — no exchange "
       "is contacted."),
     "/market/"),
]
