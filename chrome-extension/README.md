# افزونهٔ مرورگر انتخاب (Entekhab browser extension)

> ## ⚠️ قانون لوگو — تأکید مکرر مالک سایت: لوگوی افزونه هرگز نباید پوشانده شود
> هیچ عددی روی آیکون (badge)، هیچ رنگ badge، هیچ آیکون بازنقاشی‌شده و هیچ عنصری روی لوگوی پنجرهٔ افزونه — نه کوتاه‌تر، نه کوچک‌تر، نه به‌صورت گزینه.
> قیمت فقط در راهنمای آیکون (tooltip) و داخل پنجره نمایش داده می‌شود.
> `scripts/build_extension.py` ساختِ نسخه‌ای را که این قانون را بشکند متوقف می‌کند و `tests/test_extension_logo.py` پنجره را در هر پنج زبان بررسی می‌کند.
>
> **THE LOGO RULE (the owner's, repeated): the extension's logo is NEVER covered** — no badge text, no badge colour, no repainted icon,
> nothing over the logo in the popup. Guarded by `logo_guard()` in the build and by `tests/test_extension_logo.py` in CI.

Manifest V3 · نسخهٔ ۱.۱۲.۰ · سازگار با Chrome، Edge، Brave، Opera و Firefox · کوردی · Kurmancî · فارسی · العربية · English

- `src/` — کد افزونه (همان چیزی که در Chrome Web Store آپلود می‌شود)
- `store/` — تصاویر فروشگاه: سه اسکرین‌شات ۱۲۸۰×۸۰۰ و کاشی تبلیغاتی ۴۴۰×۲۸۰
- بستهٔ zip در هر ساخت سایت به‌طور خودکار در `/extension/entekhab-chrome-<version>.zip` ساخته می‌شود (`scripts/build_extension.py`).

## امکانات
قیمت زنده (داده‌های entekhab.net + قیمت لحظه‌ای Binance)، قیمت در راهنمای آیکون (هرگز روی خود لوگو)، ترس و طمع، ارزش کل بازار، دامیننس، گزارش روزانهٔ بازار (fa/ckb/en)،
آخرین پست‌های Coin_Kurd و اعلان پست تازه، هشدار قیمت، جست‌وجو از نوار آدرس با کلیدواژهٔ `ek`،
و دسترسی یک‌کلیکی به دانشنامهٔ سه‌زبانهٔ بازارهای مالی (`ek encyclopedia`) و ربات معامله‌گر انتخاب (`ek bot`).

## امنیت (نسخهٔ ۱.۱۲.۰)
سه کلید در بخش «امنیت» پنجره؛ همه خاموش‌اند تا خواننده روشن کند، و هر کدام اجازهٔ خودش را همان لحظه از مرورگر می‌گیرد و با خاموش شدن پس می‌دهد.

| کلید | کار | اجازه |
|---|---|---|
| هشدار سایت فیشینگ | فهرست‌های عمومی کلاهبرداری + سایت‌هایی که خودشان را جای صرافی و کیف پول جا می‌زنند، پیش از باز شدن و بعد از redirect | `webNavigation` |
| محافظت داخل صفحه | نشانی کیف پولی که با نسخهٔ کپی‌شده فرق دارد، صفحه‌ای که کلیپ‌بورد را عوض می‌کند، درخواست یا چسباندن عبارت بازیابی | `https://*/*`، `http://*/*` |
| بررسی دانلودها | دانلود از سایت کلاهبرداری یا برنامه‌ای با شکل سند نگه داشته می‌شود تا خود خواننده تصمیم بگیرد | `downloads` |

بررسی دستی (لینک، نشانی، پیام، همین صفحه) اجازهٔ تازه‌ای نمی‌خواهد.

**چه چیزی از مرورگر بیرون می‌رود:** فقط ۲ بایت اول SHA-256 نام سایت (که چند سایت فهرست مشترک دارند)، آن هم وقتی در فهرست محلی باشد یا خواننده بررسی بخواهد. هیچ نشانی صفحه، متن، نشانی کیف پول یا نام دانلود فرستاده، ذخیره یا ثبت نمی‌شود؛ از هشدارها فقط تعداد می‌ماند.

| پرونده | کار |
|---|---|
| `sec.js` | تشخیص‌ها (لینک، نام شبیه، نشانی، متن پیام، نام فایل)، بدون شبکه |
| `sec-words.js` | متن‌ها به پنج زبان |
| `secbg.js` | پس‌زمینه: محافظ سایت، دانلودها، کلیک راست، کلیدها |
| `pageguard.js`، `bip39.js` | داخل صفحه‌ها، فقط با کلید روشن |
| `secview.js`، `check.html`، `guard.html` | نتیجه و صفحهٔ هشدار |

آزمون‌ها: `node tests/test_ext_sec.js` و `python tests/ext_browser.py chrome|firefox` (مرورگر واقعی، صفحه‌های بی‌خطر خودمان).

## انتشار نسخهٔ جدید
1. `version` را در `src/manifest.json` بالا ببرید.
2. سایت ساخته می‌شود و zip تازه در `/extension/` قرار می‌گیرد؛ همان zip را در داشبورد توسعه‌دهندهٔ Chrome Web Store آپلود کنید.
3. بعد از تأیید گوگل، نشانی صفحهٔ افزونه را در `STORE_URL` در `scripts/build_extension.py` بگذارید.

---

## متن فهرست فروشگاه (Store listing)

**Name (fa):** انتخاب | Entekhab — قیمت کریپتو، گزارش بازار و دانشنامه
**Name (en):** Entekhab — Crypto prices, market report & encyclopedia
**Category:** Tools (یا News & Weather) · **Language:** Persian (default), English

**Description (fa):**
افزونهٔ رسمی entekhab.net و کانال Coin_Kurd. بازار کریپتو همیشه یک کلیک با شما فاصله دارد:
• قیمت زندهٔ بیش از ۱۰۰ رمزارز با تغییر ۲۴ ساعته و نمودار کوچک
• قیمت بیت‌کوین (یا هر کوین دلخواه) با نگه‌داشتن ماوس روی آیکون — لوگو همیشه کامل
• شاخص ترس و طمع، ارزش کل بازار و دامیننس بیت‌کوین
• گزارش هوشمند روزانهٔ بازار به فارسی، کوردی و انگلیسی
• آخرین پست‌های کانال Coin_Kurd و اعلان پست‌های تازه (اختیاری)
• هشدار قیمت: وقتی کوین به قیمت دلخواه شما برسد، اعلان می‌گیرید
• امنیت: هشدار سایت‌های فیشینگ و سایت‌های شبیه صرافی‌ها، نشانی کیف پول عوض‌شده، درخواست عبارت بازیابی و دانلود مشکوک (هر بخش با روشن کردن خودتان)
• جست‌وجو از نوار آدرس: «ek btc»، «ek encyclopedia» یا «ek academy»
• دسترسی سریع به دانشنامهٔ بازارهای مالی (۵۰۶ مدخل فارسی، کوردی و انگلیسی)، آکادمی کریپتو، شبیه‌ساز معامله و ربات تلگرام
رایگان، بدون تبلیغ و بدون ردیابی. همهٔ تنظیمات فقط روی مرورگر شما ذخیره می‌شود. اطلاعات آموزشی است و توصیهٔ مالی نیست.

**Description (en):**
The official extension of entekhab.net and the Coin_Kurd channel: live prices for 100+ cryptocurrencies with 24h change and sparklines, your chosen coin's price in the toolbar icon's tooltip (the logo is never covered), Fear & Greed, total market cap and BTC dominance, a daily AI market report (Persian, Kurdish, English), the latest Coin_Kurd posts with optional notifications, price alerts, a security tab (phishing and look-alike site warnings, swapped wallet address and recovery-phrase protection, a download check, each off until you turn it on), one-click access to the trilingual encyclopedia of financial markets, and omnibox search ("ek btc", "ek encyclopedia"). Free, no ads, no tracking — settings stay in your browser. Not financial advice.

**Single purpose:** Give crypto readers the market at a glance and keep them safe from crypto scams while they browse.

**Permission justifications**
- `storage`: saves the user's settings (language, tooltip coin, alerts, security switches) and the last market snapshot locally.
- `alarms`: refreshes market data every 5 minutes, and the scam list once a day.
- `notifications`: shows price-alert, held-download and (opt-in) new-post notifications.
- `activeTab` + `scripting`: "Check this page" reads the open page once, only when the user presses the button; `scripting` also registers the in-page protection when the user turns it on.
- `contextMenus`: "Check this link's safety" and "Check the selected text".
- `webNavigation` (optional, asked when the switch is turned on): sees the address of a page about to open, compares it on the device with the scam list and shows a warning first.
- `downloads` (optional): pauses a download from a listed scam site, or a program named like a document, until the user decides. Nothing is deleted.
- `https://*/*`, `http://*/*` (optional): protection inside pages: a pasted wallet address that is not the copied one, and requests for a recovery phrase. No page text leaves the browser.
- Host `https://entekhab.net/*`: reads the site's public market JSON, report and post list.
- Host `https://data-api.binance.vision/*`: reads public live prices for the tooltip coin and alert coins.
- Remote code: none — all JavaScript is packaged in the extension.

**Data usage:** The extension does not collect or transmit personal data. For the scam lists it asks our server for the full hashes behind the first 2 bytes of the SHA-256 of a site's name (a dozen listed names and countless others share them), so the server cannot tell which site was opened. Privacy policy: https://entekhab.net/privacy/
**Homepage / support:** https://entekhab.net/extension/ · https://t.me/Coin_Kurd
