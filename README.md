# entekhab.net — سایت و میز تحلیل Coin_Kurd

سایت ایستای کانال **[Coin_Kurd](https://t.me/Coin_Kurd)** روی GitHub Pages. هیچ سروری پشت آن نیست: هر صفحه HTML و CSS و JavaScript ساده است و هر عددی که نشان می‌دهد یا پیش‌تر در همین مخزن کامیت شده یا همان لحظه در مرورگر خود کاربر از یک منبع عمومی خوانده می‌شود. کارهای سنگین (واکشی، محاسبه، ترجمه، ساخت صفحه) در GitHub Actions انجام و نتیجه‌اش در `data/` کامیت می‌شود.

**نشانی:** <https://entekhab.net> · **مخزن:** عمومی · **زبان‌ها:** ۶۶ زبان در کل سایت، ۵۱ نشانی جدا برای میز تحلیل

---

## قاعده‌های ثابت پروژه

این پنج قاعده در همهٔ کد و داده رعایت می‌شود و هر تغییری باید با آن‌ها بخواند:

1. **بدون سرور و بدون پایگاه داده.** خروجی هر اسکریپت یک فایل JSON در `data/` است که کامیت می‌شود؛ بنابراین تاریخچهٔ هر عدد در گیت قابل ردیابی و بازتولید است.
2. **هیچ عددی ساخته نمی‌شود.** چیزی که منبع نداشته باشد نمایش داده نمی‌شود و جای خالی با تخمین پر نمی‌شود. وقتی داده‌ای نیست، صفحه همان را می‌گوید.
3. **هر سری فقط یک منبع دارد.** نام منبع کنار نمودار نوشته می‌شود و دو منبع به هم دوخته نمی‌شوند. اگر عددی محاسبه‌شده باشد (مثل «ارزش کل بازار = ارزش بازار بیت‌کوین ÷ دامیننس آن»)، همان فرمول در توضیح منبع می‌آید.
4. **فقط منبع رایگان و بی‌کلید.** هیچ سرویس پولی و هیچ کلید API در مسیر دادهٔ عمومی نیست؛ کلیدهای لازم برای ربات و ترجمه فقط در GitHub Secrets هستند و هرگز در مخزن نمی‌آیند.
5. **دادهٔ کاربر از مرورگرش بیرون نمی‌رود.** ترسیم‌ها، فهرست‌ها، هشدارها و تنظیمات در `localStorage` همان مرورگر می‌مانند. ثبت‌نام لازم نیست و چیزی به جایی ارسال نمی‌شود.

`scripts/leak_guard.py` در هر اجرای ورک‌فلو بررسی می‌کند که سورس اندیکاتورهای خصوصی (نسخه‌های invite-only در TradingView) به این مخزن عمومی یا به سایت نشت نکرده باشد؛ سایت فقط خروجی آن‌ها (سیگنال و مقدار) را نشان می‌دهد.

---

## بخش‌های سایت

| مسیر | چه می‌کند |
| --- | --- |
| `/market/` | میز تحلیل: مولتی‌چارت تا ۱۶ نمودار، بیش از ۹۰۰ اندیکاتور، ۱۷ نوع نمودار، تایم‌فریم ثانیه‌ای و دلخواه، بازپخش با حساب تمرینی، بک‌تست و بهینه‌ساز، هشدار، دیده‌بان، تقویم اقتصادی روی چارت، میز مشتقات، نقشهٔ حرارتی، نمودار نسبت و اسپرد، جدول فصلی |
| `/battle/` | «نبرد من»: دفتر سفارش و معامله‌های زندهٔ ۳۷ بازار به شکل جبههٔ سه‌بعدی |
| `/lab/` | آزمایشگاه بازار: دوئل کوین‌ها، سنجه‌ها و نماهای آزمایشی |
| `/terminal/` | ترمینال هوشمند بازار |
| `/charts/` | رصدخانهٔ مشتقات و داده‌های آنچین |
| `/heatmap/`، `/bubbles/`، `/money-flow/`، `/dna/` | نقشهٔ حرارتی، حباب‌ها، جریان پول و «DNA بازار» |
| `/liquidity/` | نقدینگی و دفتر سفارش زنده |
| `/coins/` | پروفایل هر کوین با قیمت، تحلیل و تاریخچه |
| `/etf/`، `/unlocks/`، `/calendar/` | جریان ETF، تقویم آنلاک توکن‌ها، تقویم اقتصادی و احتمالات فدرال رزرو |
| `/safety/` | بررسی کلاهبرداری و امنیت: لینک، توکن، آدرس کیف پول، پیام یا عکس و فایل |
| `/safety/passwords/` | راهنمای KeePassXC: نصب، رمز اصلی، استفاده در مرورگر و پشتیبان‌گیری |
| `/swap/`، `/dex/` | تبدیل رمزارز بین شبکه‌ها و معامله در صرافی غیرمتمرکز |
| `/academy/`، `/encyclopedia/`، `/bitcoin/` | آموزش، دانشنامهٔ سه‌زبانه و درس‌نامهٔ بیت‌کوین |
| `/indicators/`، `/studio/` | اندیکاتورهای اختصاصی و استودیو پاین (کدنویسی و بک‌تست) |
| `/me/` | فضای شخصی کاربر: دیده‌بان، هشدارها و تنظیمات |
| `/status/` | شفافیت داده: هر منبع، آخرین به‌روزرسانی و کارنامهٔ واقعی ابزارها |
| `/developers/`، `/api/` | مستندات و خروجی JSON برای توسعه‌دهندگان |
| `/p/`، `/world/`، `/station/`، `/time/`، `/tools/` | پست‌های کانال، شمارنده‌های جهان، ایستگاه مداری، ابزار تاریخ و ابزارهای معامله‌گر |
| `/app/`، `/android/`، `/windows/`، `/extension/`، `/chrome-extension/` | اپلیکیشن اندروید، اپ ویندوز و افزونهٔ مرورگر |
| `/bot/`، `/trade-bot/`، `/entekhab-bot/` | ربات تلگرام، ربات معامله‌گر (توزیع فارسی Freqtrade) و ربات دعوت |

---

## داده‌ها

هر پوشه در `data/` یک انبار مستقل است. مهم‌ترین‌ها:

| پوشه/فایل | محتوا | منبع |
| --- | --- | --- |
| `data/ohlc/` | کندل‌های گذشتهٔ کوین‌ها و قراردادهای دائمی، روی ۱h/۴h/۱d/۱w | آرشیو عمومی Binance (`data.binance.vision`) |
| `data.entekhab.net` | هاست دوم سایت (مخزن `omidmokri/coinkurd-data`): کندل‌های قدیمی ۱h/۴h/۱۵m و JPEGهای قدیمی `data/deepimg`؛ `scripts/data_host.py` موقع انتشار کنارشان می‌گذارد و `P.storeFile` از آنجا می‌خواندشان | همین مخزن، روزی دو بار |
| `data/markets/` | بازارهای جهانی (شاخص‌ها، کالاها، سهام) و سری‌های دامیننس و ارزش بازار | Yahoo Finance، bitcoin-data.com، Coin Metrics Community، DefiLlama |
| `data/fx/` | نرخ مرجع روزانهٔ ۱۴۷ ارز | بانک مرکزی اروپا و exchange-api |
| `data/posts.json`، `data/p/` | پست‌های کانال و کارنامهٔ واقعی هر پست (حرکت قیمت ۱، ۴ و ۲۴ ساعت بعد) | `t.me/s/Coin_Kurd` + Binance |
| `data/pro_l10n/`، `data/i18n/` | ترجمهٔ رشته‌های سایت و میز تحلیل | ساخت خودکار، با حافظهٔ ترجمه |
| `data/logos/`، `data/coinlogo/` | نشان کوین‌ها | CoinGecko |
| `data/candles/`، `data/history/`، `data/kronos/` | کندل‌های کمکی، تاریخچه و پیش‌بینی‌های Kronos | Binance و مدل‌های متن‌باز |

قیمت‌های لحظه‌ای هیچ‌وقت از این مخزن نمی‌آیند: مرورگر کاربر مستقیم به Binance (و در صورت نبودن، OKX) وصل می‌شود. نرخ‌های بازار ایران از دادهٔ عمومی `tgju.org` است و قیمت تومانی کوین‌ها برآورد است: قیمت Binance × نرخ تتر به تومان.

---

## ورک‌فلوها

۲۰ ورک‌فلو در `.github/workflows/`. زمان‌بندی‌شده‌ها:

| فایل | کار | زمان‌بندی (UTC) |
| --- | --- | --- |
| `update.yml` | واکشی پست‌های کانال، بازار، جریان‌ها، دامیننس و ساخت صفحه‌ها | دقایق ۷، ۲۲، ۳۷، ۵۲ هر ساعت |
| `live.yml` | سیگنال‌های زنده و داده‌های DeFi | دقایق ۲، ۱۷، ۳۲، ۴۷ |
| `languages.yml` | ترجمهٔ سایت و میز تحلیل به زبان‌های دیگر | دقایق ۱۱ و ۴۱ |
| `ohlc.yml` | انبار کندل‌های گذشته (اسپات و فیوچرز) | دقیقهٔ ۳ هر ساعت |
| `kronos.yml` | پیش‌بینی‌های Kronos | دقیقهٔ ۲۳ هر ساعت |
| `refbot.yml` | ربات دعوت تلگرام | دقیقهٔ ۱۷ هر ساعت |
| `articles.yml` | مقاله‌ها | ۸:۴۰ هر روز |
| `podcast.yml` | پادکست روزانهٔ «نبض کریپتو» | ۱۳:۵۰ هر روز |
| `world-post.yml` | پست روزانهٔ «جهان زنده» در کانال | ۲۰:۰۵ هر روز |

زمان‌بندی GitHub روی مخزن‌های شلوغ قابل اعتماد نیست و بخشی از اجراها را می‌اندازد؛ به همین دلیل این ورک‌فلوها زنجیره‌ای‌اند: هر اجرا خودش اجرای بعدی را dispatch می‌کند و `cron` فقط نگهبانی است که اگر زنجیره پاره شد دوباره راهش بیندازد. پس جدول بالا کمینهٔ تضمین‌شده است، نه تنها زمان اجرا.

`pages.yml` بازسازی سبک و انتشار Pages است و دستی یا با پوش اجرا می‌شود. هر مرحله مستقل است: شکست یکی مانع بقیه نمی‌شود و فایل قبلی دست‌نخورده می‌ماند.

راه‌اندازی یک کپی از صفر: در **Settings → Pages** منبع را روی **GitHub Actions** بگذارید، در **Settings → Actions → General** دسترسی ورک‌فلو را **Read and write** کنید، و در **Settings → Secrets** کلیدهای لازم را بسازید (`TG_BOT_TOKEN` و `TG_ALERT_CHAT` برای هشدار تلگرام). سپس ورک‌فلوی «Sync Telegram → Site» را یک بار دستی اجرا کنید.

---

## اجرای محلی

```bash
pip install -r requirements.txt

python scripts/fetch.py --pages 5            # واکشی پست‌ها از اینترنت
python scripts/fetch.py --html tests/fixture.html   # همان کار، آفلاین
python scripts/market.py                     # داشبورد بازار و اسکنر فرصت‌ها
python scripts/ohlc_store.py                 # انبار کندل‌ها

python3 -m http.server 8000                  # سپس http://localhost:8000
```

هر اسکریپت تنها به کتابخانه‌های `requirements.txt` نیاز دارد و با Python 3.12 اجرا می‌شود. اسکریپت‌ها بدون آرگومان هم کار می‌کنند و خودشان تصمیم می‌گیرند چه چیزی تازه است.

### تست‌ها

۱۰۳ فایل تست در `tests/` (Python و Node). نمونه:

```bash
node tests/test_pro_xtools.js      # ریاضی ابزارهای میز تحلیل
python3 tests/test_pro_i18n.py     # هیچ کلید ترجمه‌ای جا نمانده باشد
python3 tests/test_market_l10n.py  # صفحه‌های زبان‌های میز تحلیل
node tests/test_pro_fut.js         # نمادها و فیدهای فیوچرز
```

تست‌هایی که مرورگر می‌خواهند با Playwright و Chrome اجرا می‌شوند و به اینترنت وصل نمی‌شوند: دادهٔ صرافی در خود تست شبیه‌سازی می‌شود.

---

## سفارشی‌سازی دسته‌بندی پست‌ها

در `scripts/categories.py` هر دسته یک `id`، نام سه‌زبانه، آیکون، رنگ، کلیدواژه‌ها و (اختیاری) `weight` دارد. کلیدواژهٔ یافت‌شده در متن ۱ امتیاز و در هشتگ ۲ امتیاز می‌گیرد؛ دستهٔ با بیشترین امتیاز «دستهٔ اصلی» و دو دستهٔ بعدی با امتیاز ≥۲ «برچسب فرعی» می‌شوند. اگر هیچ کلیدواژه‌ای پیدا نشود، پست به «خبر بازار» می‌رود.

برای بازدسته‌بندی همهٔ پست‌ها پس از تغییر قواعد:

```bash
python - <<'EOF'
import json, sys; sys.path.insert(0, 'scripts'); from fetch import *
posts = json.load(open('data/posts.json', encoding='utf-8')); d = {}
for p in posts:
    c = classify(p['text'], p['hashtags'])
    p['category'] = c['category']; p['tags'] = c['tags']
    p['coins'] = detect_coins(p['text'], p['hashtags']); d[p['id']] = p
save(d, 'Coin_Kurd', {})
EOF
```

---

## محدودیت‌ها

- فقط کانال‌های عمومی تلگرام که پیش‌نمایش وب (`t.me/s/…`) دارند پشتیبانی می‌شوند.
- تصویر و ویدئو مستقیم از CDN تلگرام نمایش داده می‌شود و در مخزن کپی نمی‌شود.
- بک‌فیل خیلی عمیق ممکن است از طرف تلگرام محدود شود؛ `--delay` را بیشتر کنید یا در چند نوبت اجرا کنید.
- جفت‌ارزهای فارکس نرخ مرجع روزانه‌اند، نه دادهٔ لحظه‌ای کارگزار.
- تقویم اقتصادی از فید هفتگی ForexFactory است و حرکت قیمت پس از هر رویداد هم‌زمانی است، نه علیت.
- هیچ‌کدام از ابزارهای سایت توصیهٔ مالی نیست.

نمودارها با [TradingView Lightweight Charts™](https://www.tradingview.com/) (Apache-2.0) کشیده می‌شوند.

---

## English

**entekhab.net** is the static site of the Telegram channel [Coin_Kurd](https://t.me/Coin_Kurd), served from GitHub Pages with no backend. Scheduled GitHub Actions fetch, compute and commit every dataset into `data/`, so each number is traceable in git history; live prices are read in the visitor's own browser straight from the exchange. The main piece is `/market/`, a full charting workspace (multi-chart, 900+ indicators, replay with a practice account, backtesting with an optimizer, alerts, derivatives desk, heatmap, ratio charts, seasonality) that needs no account and keeps every drawing and setting in the browser's own storage. Nothing here is financial advice.

---

## مجوز و ذکر منبع · مۆڵەت و ئاماژە بە سەرچاوە · Licence and credit

**فارسی:** کد و محتوای این مخزن کار مهندس امید دباغچی مکری است. استفاده، انتشار و تغییر آن فقط با ذکر کامل منبع آزاد است و برای کسب درآمد مجاز نیست. هر جا از آن استفاده می‌کنید این سطر را با پیوند به فایل یا صفحهٔ اصلی بیاورید و بگویید چه چیزی را تغییر داده‌اید:
«Omid Dabbaghchi Mokri — Entekhab (entekhab.net), source: https://github.com/omidmokri/coinkurd».
کد زیر مجوز [PolyForm Noncommercial 1.0.0](LICENSE) است و محتوا (متن‌ها، مقاله‌ها، ترجمه‌ها، تصویرها و داده‌های گردآوری‌شده) زیر [CC BY-NC 4.0](LICENSE-CONTENT.txt). استثنا: کد اپ اندروید (`android/`) و اپ ویندوز (`windows/`) زیر مجوز [GPL نسخهٔ ۳ یا بالاتر](android/LICENSE) است و ذکر همین منبع در آن‌ها هم اجباری است. بخش‌هایی که دیگران ساخته‌اند مجوز و نام سازندهٔ خودشان را دارند؛ فهرستشان در [NOTICE](NOTICE) است.

**کوردی:** کۆد و ناوەڕۆکی ئەم کۆگایە کاری ئەندازیار ئومێد دەباغچی مکرییە. بەکارهێنان، بڵاوکردنەوە و گۆڕینی تەنها بە ئاماژەدانی تەواو بە سەرچاوە ئازادە و بۆ داهات پەیداکردن ڕێگەپێدراو نییە. لە هەر شوێنێک بەکاری دەهێنیت ئەم دێڕە لەگەڵ بەستەر بۆ فایل یان پەڕەی ڕەسەن دابنێ و بڵێ چیت گۆڕیوە:
«Omid Dabbaghchi Mokri — Entekhab (entekhab.net), source: https://github.com/omidmokri/coinkurd».
کۆد لەژێر مۆڵەتی [PolyForm Noncommercial 1.0.0](LICENSE)ە و ناوەڕۆک (دەق، وتار، وەرگێڕان، وێنە و داتای کۆکراوە) لەژێر [CC BY-NC 4.0](LICENSE-CONTENT.txt). جیاواز: کۆدی ئەپی ئەندرۆید (`android/`) و ئەپی ویندۆز (`windows/`) لەژێر مۆڵەتی [GPL وەشانی ٣ یان سەرتر](android/LICENSE)ە و ئاماژەدان بە هەمان سەرچاوە لەوانیشدا پێویستە. ئەو بەشانەی کەسانی تر دروستیان کردووە مۆڵەت و ناوی دروستکەری خۆیان هەیە؛ لیستەکەیان لە [NOTICE](NOTICE)دایە.

**English:** The code and content in this repository are the work of Omid Dabbaghchi Mokri. You may use, share and change them only with full credit to the source, and never to earn money. Wherever you use them, show this line with a link to the original file or page, and say what you changed:
"Omid Dabbaghchi Mokri — Entekhab (entekhab.net), source: https://github.com/omidmokri/coinkurd".
Code is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE); content (texts, articles, translations, images and compiled data) under [CC BY-NC 4.0](LICENSE-CONTENT.txt). Exception: the source of the Android app (`android/`) and the Windows app (`windows/`) is under the [GNU GPL v3 or later](android/LICENSE), with the same credit line required. Parts made by others keep their own licences and credit; they are listed in [NOTICE](NOTICE).
