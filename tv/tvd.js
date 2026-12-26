/* entekhab.net/tv — «تلویزیون انتخاب»: a 24-hour channel made of the site itself.
   Author: Omid Dabbaghchi Mokri
   A rule-based director picks what to show next from the site's own data (news, calendar, fear & greed, regime,
   derivatives, ETF flows, the price, the observatory, the Bitcoin network, the whales) and walks through the site:
   Coin_Kurd's own indicators, one at a time on the real flat /market chart, market pages, the academy, films, quotes.
   The chart opens /market/?tv=1, which reads its layout from this page and never saves anything, so nobody's saved
   /market/ workspace is touched. Segments made of the site's data are in seg.js; sound is in sound.js. */
(function () {
  'use strict';
  var d = document, de = d.documentElement, Q = new URLSearchParams(location.search), STREAM = Q.get('stream') === '1';
  var $ = function (id) { return d.getElementById(id); };
  if (STREAM) de.classList.add('tv-stream');
  var SITE = 'entekhab.net', ORIGIN = location.origin;
  var SRV = 'https://77-216-236-152.sslip.io/v1/', API = 'https://sig.entekhab.net/v1/';

  /* ---------- what the channel shows ---------- */
  /* Coin_Kurd's own indicators: ONE at a time, on a flat chart, each on the timeframes it is made for (Omid, Dec 14):
     Eagle v2 on 4h and daily, Roj or Omid D Mokri on 1h and 2h, Mokri on 1m, 5m and 15m */
  /* Kurdistani Mokri Strategy is open on 15m, 1h, 4h and the day as well since Dec 24 (Omid Dabbaghchi Mokri) */
  var TFMAP = { '1d': ['kurdistan-eagle-v2', 'kurdistani-mokri'], '4h': ['kurdistan-eagle-v2', 'kurdistani-mokri'], '2h': ['kurdistan-omid-d-mokri', 'kurdistan-roj'], '1h': ['kurdistan-roj', 'kurdistan-omid-d-mokri', 'kurdistani-mokri'],
    '15m': ['kurdistani-mokri'], '5m': ['kurdistani-mokri'], '1m': ['kurdistani-mokri'] };
  var IDS = ['kurdistan-eagle-v2', 'kurdistan-roj', 'kurdistan-omid-d-mokri', 'kurdistani-mokri'];
  var TFS = ['1m', '5m', '15m', '1h', '2h', '4h', '1d'];
  var TFN = { '1m': '۱ دقیقه', '5m': '۵ دقیقه', '15m': '۱۵ دقیقه', '1h': '۱ ساعته', '2h': '۲ ساعته', '4h': '۴ ساعته', '1d': 'روزانه' };
  /* every chapter shows five charts, from the big picture down and back; the two sets take turns */
  var SLOTS = [['4h', '1h', '1d', '15m', '2h'], ['1d', '2h', '4h', '1h', '15m']];
  /* gold is the real spot ounce, as TradingView's OANDA:XAUUSD (FX_XAUUSD: Dukascopy candles and Swissquote's live bid,
     owner 2026-12-23, Omid Dabbaghchi Mokri); silver and the Nasdaq-100 run on their perpetual futures */
  var SYMS = [
    { s: 'BTC', n: 'بیت‌کوین', c: 'BTC' }, { s: 'FX_XAUUSD', n: 'طلا (انس جهانی)', q: 'GOLD' }, { s: 'ETH', n: 'اتریوم', c: 'ETH' },
    { s: 'XRP', n: 'ریپل', c: 'XRP' }, { s: 'BNB', n: 'بی‌ان‌بی', c: 'BNB' }
  ];
  var INAME = {};                       /* indicator id → its Persian name, from the server's list */
  var PAGES = [
    ['/market/', 'بازار زنده', 'نمودار حرفه‌ای با ده‌ها نوع کندل، ابزار رسم، اندیکاتورهای اختصاصی کانال و چیدمان تا ۱۶ نمودار.', 'mkt'],
    ['/#command', 'اتاق فرمان', 'همهٔ عددهای مهم بازار در یک نگاه: قیمت‌ها، ترس و طمع، دامیننس، جریان پول و هشدارها.', 'mkt'],
    ['/#intel', 'داشبورد هوشمند', 'امتیاز هوشمند هر ارز از ترکیب تکنیکال، احساسات، اخبار و کانال.', 'mkt'],
    ['/calendar/', 'تقویم اقتصادی و فدرال رزرو', 'رویدادهای اقتصادی هفته، اهمیت هرکدام و اینکه بیت‌کوین بعد از مشابه‌شان چه کرده.', 'mkt'],
    ['/heatmap/', 'نقشهٔ حرارتی بازار', 'هر خانه یک ارز؛ اندازه یعنی ارزش بازار و رنگ یعنی تغییر قیمت. قرمز و سبز بازار را در یک نگاه ببین.', 'mkt'],
    ['/bubbles/', 'حباب‌های بازار', 'ارزها مثل حباب: هرچه بزرگ‌تر، حرکت امروزش بیشتر.', 'mkt'],
    ['/money-flow/', 'جریان پول بازار', 'پول از کجا بیرون می‌رود و به کجا می‌رود؛ از ۵ دقیقه تا یک سال.', 'mkt'],
    ['/liquidity/', 'نقدینگی و دفتر سفارش', 'دیوارهای خرید و فروش صرافی‌ها و عمق بازار، زنده.', 'mkt'],
    ['/charts/liquidation-heatmap/', 'نقشهٔ حرارتی لیکوییدیشن', 'جایی که اهرم‌ها جمع شده‌اند؛ قیمت معمولاً سراغ همین نقطه‌ها می‌رود.', 'mkt'],
    ['/charts/', 'رصدخانهٔ بازار', 'ده‌ها نمودار آنچین، مشتقات و کلان در یک‌جا.', 'mkt'],
    ['/etf/', 'ETF و نهادها', 'ورود و خروج روزانهٔ پول صندوق‌های ETF بیت‌کوین و اتریوم؛ نهادها چه می‌کنند؟', 'mkt'],
    ['/dashboard/', 'داشبورد هوشمند', 'وضعیت کل بازار با چند شاخص کلیدی و توضیح ساده.', 'mkt'],
    ['/leaderboard/', 'جدول برترین‌های معاملهٔ آزمایشی', 'معامله‌گرهای آزمایشی سایت و کارنامهٔ واقعی‌شان.', 'mkt'],
    ['/derivatives/', 'داشبورد مشتقات', 'اوپن اینترست، فاندینگ، نسبت لانگ به شورت و لیکوییدیشن‌ها.', 'mkt'],
    ['/terminal/', 'ترمینال', 'ترمینال حرفه‌ای انتخاب برای دیدن همه‌چیز هم‌زمان.', 'mkt'],
    ['/coins/', 'کوین‌ها', 'صفحهٔ اختصاصی هر ارز با قیمت، تاریخچه، اخبار و تحلیل.', 'mkt'],
    ['/fear-greed/', 'شاخص ترس و طمع', 'دماسنج احساسات بازار؛ ترس شدید معمولاً جای فکر کردن است، نه فرار.', 'mkt'],
    ['/sectors/', 'بخش‌های بازار', 'هوش مصنوعی، دیفای، میم‌کوین‌ها و بقیه؛ کدام بخش جلوتر است؟', 'mkt'],
    ['/compare/', 'مقایسهٔ ارزها', 'دو یا چند ارز را کنار هم مقایسه کن.', 'mkt'],
    ['/world/', 'جهان زنده', 'نقشهٔ زندهٔ بازارهای جهان و ساعت کاری بورس‌ها.', 'ana'],
    ['/indicators/', 'اندیکاتورهای اختصاصی', 'اندیکاتورهای خود کانال Coin_Kurd که روی سرور اختصاصی اجرا می‌شوند.', 'ana'],
    ['/lab/', 'آزمایشگاه بازار', 'فرضیه‌هایت را روی داده‌های واقعی آزمایش کن.', 'ana'],
    ['/strategy-lab/', 'آزمایشگاه استراتژی', 'استراتژی بساز و روی گذشته تست کن، با هزینهٔ واقعی معامله.', 'ana'],
    ['/studio/', 'استودیو پاین', 'کد پاین بنویس و روی نمودار سایت اجرا کن.', 'ana'],
    ['/dca/', 'DCA یا خرید یکجا؟', 'خرید پله‌ای بهتر است یا یکجا؟ با عددهای واقعی ببین.', 'ana'],
    ['/dna/', 'DNA بازار', 'شخصیت هر ارز: نوسان، روند و رفتار تکراری‌اش.', 'ana'],
    ['/replay/', 'بازپخش بازار', 'بازار را عقب ببر و کندل به کندل دوباره ترید کن.', 'ana'],
    ['/onchain/', 'تحلیل آنچین', 'داده‌های زنجیره: نهنگ‌ها، صرافی‌ها، ماینرها و دارندگان بلندمدت.', 'ana'],
    ['/charts/mvrv/', 'نمودارهای آنچین بیت‌کوین', 'MVRV و نمودارهای چرخهٔ بیت‌کوین؛ قیمت نسبت به ارزش واقعی شبکه.', 'ana'],
    ['/crypto-news/', 'اخبار کریپتو', 'خبرهای لحظه‌ای کریپتو به فارسی، با اثر هر خبر روی بازار.', 'ana'],
    ['/sentiment/', 'شاخص احساسات اخبار', 'لحن خبرها مثبت است یا منفی؟ احساسات رسانه‌ها را عددی ببین.', 'ana'],
    ['/whales/', 'رادار نهنگ‌ها', 'جابه‌جایی‌های بزرگ کیف‌پول‌ها و صرافی‌ها.', 'ana'],
    ['/predict/', 'بازی پیش‌بینی', 'پیش‌بینی کن، امتیاز بگیر و با بقیه مسابقه بده.', 'ana'],
    ['/dossier/', 'پرونده‌های تحلیلی', 'پرونده‌های عمیق دربارهٔ موضوع‌های مهم بازار.', 'ana'],
    ['/today/', 'امروز در بازار', 'خلاصهٔ امروز: چه شد، چرا شد و چه چیزی را باید زیر نظر داشت.', 'ana'],
    ['/podcast/', 'پادکست روزانه بازار کریپتو', 'خلاصهٔ صوتی بازار، هر روز.', 'ana'],
    ['/class/', 'کلاس شبانه', 'هر شب یک درس کوتاه از بازار همان روز.', 'ana'],
    ['/daily/', 'گزارش روزانه', 'گزارش کامل روز با عدد و نمودار.', 'ana'],
    ['/weekly/', 'مجلهٔ هفتگی', 'مرور هفته در قالب مجله.', 'ana'],
    ['/reality/', 'واقعیت‌سنج انتخاب', 'ادعاهای بازار را با داده می‌سنجیم؛ هیجان یا واقعیت؟', 'fact'],
    ['/track-record/', 'کارنامهٔ واقعی کانال', 'هر سیگنال کانال ثبت شده؛ درست و غلط، بدون حذف.', 'fact'],
    ['/roundtable/', 'میزگرد مشاوره', 'چند نگاه مختلف دربارهٔ یک موقعیت، کنار هم.', 'fact'],
    ['/opportunity/', 'هزینه فرصت تومان', 'پول تومانی‌ات اگر جای دیگری بود الان چقدر بود؟', 'fact'],
    ['/ledger/', 'دفتر عملکرد سیگنال‌ها', 'دفتر شفاف همهٔ سیگنال‌ها و نتیجه‌شان.', 'fact'],
    ['/truth/', 'آزمایشگاه حقیقت سیگنال‌ها', 'کدام الگو بعد از کسر هزینه واقعاً لبه دارد؟', 'fact'],
    ['/regime/', 'رادار رژیم بازار', 'بازار الان صعودی است، نزولی، خنثی یا پرنوسان؟ با مدل آماری.', 'fact'],
    ['/anomalies/', 'شکارچی ناهنجاری', 'حرکت‌های غیرعادی قیمت و حجم که از چشم جا می‌مانند.', 'fact'],
    ['/iran-friction/', 'اصطکاک محلی ایران', 'فاصلهٔ قیمت صرافی‌های ایرانی با بازار جهانی.', 'fact'],
    ['/hype/', 'نیمه‌عمر هیاهو', 'هیجان یک خبر چند روز دوام می‌آورد؟', 'fact'],
    ['/silent-exit/', 'خروج خاموش', 'وقتی پول بی‌صدا از یک ارز بیرون می‌رود.', 'fact'],
    ['/iran-correlation/', 'همبستگی محلی', 'دلار، طلا و بورس ایران کنار کریپتو.', 'fact'],
    ['/trader/', 'مسیر تریدر: چهار سطح', 'از صفر تا معامله‌گر حرفه‌ای در چهار سطح.', 'tool'],
    ['/tools/', 'ابزارهای معامله‌گر', 'ماشین‌حساب حجم، ریسک، سود و ابزارهای روزانه.', 'tool'],
    ['/unlocks/', 'آنلاک توکن‌ها', 'توکن‌هایی که به‌زودی آزاد می‌شوند و فشار فروش می‌آورند.', 'tool'],
    ['/dex/', 'معامله در صرافی غیرمتمرکز', 'معامله با کیف‌پول خودت، بدون سپردن دارایی.', 'tool'],
    ['/time/', 'تبدیل تاریخ و تقویم', 'تبدیل شمسی، میلادی و ساعت بازارها.', 'tool'],
    ['/safety/', 'ضدکلاهبرداری و امنیت', 'لینک، سایت، توکن، کیف‌پول و پیام مشکوک را قبل از هر کاری بسنج؛ با محافظ مرورگر و بررسی فایل.', 'tool'],
    ['/me/', 'فضای من', 'ژورنال معاملات، خوانده‌ها، ذخیره‌ها و جملهٔ روز تو.', 'tool'],
    ['/developers/', 'API توسعه‌دهندگان', 'داده‌های سایت برای برنامه‌نویس‌ها، رایگان.', 'tool'],
    ['/trade-bot/', 'ربات معامله‌گر انتخاب', 'ربات معامله‌گر انتخاب و نتیجه‌های واقعی‌اش.', 'tool'],
    ['/swap/', 'تبدیل رمزارز (سواپ)', 'تبدیل سریع رمزارزها به هم، با کیف‌پول خودت.', 'tool'],
    ['/map/', 'نقشهٔ یادگیری', 'مسیر یادگیری بازار، قدم به قدم و به ترتیب درست.', 'edu'],
    ['/bitcoin/', 'درک بیت‌کوین', 'بیت‌کوین چیست و چرا کمیاب است؛ ساده و دقیق.', 'edu'],
    ['/satoshi/', 'داستان ساتوشی', 'مردی که بیت‌کوین را ساخت و ناپدید شد.', 'edu'],
    ['/kids/', 'بیت‌کوین برای کودکان', 'پول و بیت‌کوین به زبان بچه‌ها.', 'edu'],
    ['/encyclopedia/', 'دانشنامهٔ بازارهای مالی', 'هر مفهوم بازار با توضیح کامل.', 'edu'],
    ['/academy/', 'آکادمی کریپتو', 'دانشکده‌ها و درس‌های کامل، از پایه تا ODM.', 'edu'],
    ['/academy/psychology/', 'روان‌شناسی معامله‌گر', 'ترس، طمع، انتقام و نظم؛ ذهن معامله‌گر.', 'edu'],
    ['/academy/lab/', 'آزمایشگاه آکادمی', 'آنچه یاد گرفتی را همین‌جا تمرین کن.', 'edu'],
    ['/learn/', 'مسیر یادگیری', 'از کجا شروع کنم؟ مسیر پیشنهادی برای هر سطح.', 'edu'],
    ['/glossary/', 'واژه‌نامه', 'معنی هر اصطلاح بازار، کوتاه و روشن.', 'edu'],
    ['/library/', 'کتابخانهٔ بازارهای مالی', 'کتاب‌ها و منابع خواندنی بازار.', 'edu'],
    ['/station/', 'جهان انتخاب: ایستگاه مداری', 'بازار در یک جهان سه‌بعدی؛ سفر به ایستگاه مداری انتخاب.', 'more'],
    ['/app/', 'اپلیکیشن‌ها', 'انتخاب روی اندروید، ویندوز و آیفون.', 'more'],
    ['/methodology/', 'روش کار و منابع داده', 'هر عدد سایت از کجا می‌آید و چطور حساب می‌شود.', 'more'],
    ['/status/', 'شفافیت و وضعیت', 'وضعیت زندهٔ سرویس‌ها و منابع داده.', 'more'],
    ['/charts/open-interest/', 'اوپن اینترست به تفکیک صرافی', 'چقدر پول در قراردادهای آتی باز مانده و سهم هر صرافی از آن؛ بیت‌کوین، اتریوم و صدها ارز.', 'ana'],
    ['/charts/long-short/', 'نسبت لانگ به شورت', 'سهم حساب‌های لانگ در بایننس و بای‌بیت، زنده؛ جمعیت به کدام سمت خم شده است.', 'ana'],
    ['/charts/liquidations/', 'لیکوییدیشن‌های واقعی', 'دلار لانگ‌ها و شورت‌های لیکوییدشده، ساعت به ساعت و روز به روز.', 'ana'],
    ['/charts/liquidation-map/', 'نقشهٔ لیکوییدیشن به تفکیک اهرم', 'در هر محدودهٔ قیمت چند دلار لانگ و شورت با چه اهرمی در خطر است.', 'ana'],
    ['/charts/hyperliquid/', 'لیکوییدیشن واقعی هایپرلیکویید', 'قیمت لیکوییدیشن پوزیشن‌های واقعی هایپرلیکویید برای ارزهای بزرگ.', 'ana'],
    ['/charts/cvd/', 'CVD؛ خرید تهاجمی اسپات و فیوچرز', 'خالص خرید و فروش تهاجمی؛ کدام بازار قیمت را هل می‌دهد، اسپات یا فیوچرز.', 'ana'],
    ['/charts/basis/', 'پریمیوم کوین‌بیس و بیسیس فیوچرز', 'خریدار آمریکایی چقدر گران‌تر می‌خرد و قرارداد آتی چه فاصله‌ای با اسپات دارد.', 'ana'],
    ['/charts/options/', 'آپشن‌ها: مکس پین و نوسان ضمنی', 'آپشن‌های بیت‌کوین و اتریوم در دریبیت: سررسیدها، مکس پین و نوسان مورد انتظار.', 'ana'],
    ['/charts/volume-profile/', 'پروفایل حجم', 'معامله‌ها در کدام قیمت‌ها انجام شده‌اند؛ پرکارترین قیمت‌ها و ناحیهٔ ارزش.', 'ana'],
    ['/charts/scanner/', 'اسکنر ارزها', 'همهٔ ارزهای سایت با شرط دلخواه: RSI، تغییر روزانه، حجم و روند.', 'tool'],
    ['/charts/risk/', 'ریسک و حجم پوزیشن', 'یک پوزیشن چقدر می‌تواند ببازد و چه حجمی درست است؛ VaR و حد ضرر.', 'tool'],
    ['/charts/network/', 'شبکهٔ بیت‌کوین و اتریوم', 'آدرس‌های فعال، تراکنش‌ها، نرخ هش و درآمد ماینرها.', 'fact'],
    ['/charts/network-value/', 'ارزش شبکه و قانون متکالف', 'ارزش بازار در برابر کاربران فعال؛ شبکه گران است یا ارزان.', 'fact'],
    ['/charts/thermocap/', 'ترموکپ بیت‌کوین', 'جمع همهٔ درآمد ماینرها از نخستین بلاک و فاصلهٔ قیمت از آن.', 'fact'],
    ['/charts/capital-flow/', 'جریان سرمایهٔ واقعی', 'چند دلار سرمایهٔ واقعی در ۳۰ و ۹۰ روز گذشته وارد یا خارج شده است.', 'fact'],
    ['/charts/capital-rotation/', 'چرخش سرمایه میان بیت‌کوین و آلت‌کوین‌ها', 'پول از بیت‌کوین به آلت‌ها می‌رود یا برعکس؛ سهم هر زنجیره.', 'fact'],
    ['/charts/block-cycle/', 'موج بلاکی و چرخهٔ هاوینگ', 'جایگاه امروز در چرخهٔ چهارساله، فقط از روی ارتفاع بلاک.', 'fact'],
    ['/charts/decentralization/', 'تمرکز استخراج بیت‌کوین', 'کدام استخرها بلاک‌ها را پیدا کردند و ضریب ناکاموتو.', 'fact'],
    ['/charts/eth-supply/', 'عرضهٔ اتریوم پس از مرج', 'صدور، سوزاندن و تورم خالص اتریوم.', 'fact'],
    ['/charts/defi/', 'دیفای: ارزش قفل‌شده', 'ارزش قفل‌شده در دیفای به تفکیک زنجیره و پروتکل.', 'fact'],
    ['/charts/rare/', 'شاخص‌های کمیاب آنچین', '۲۲ شاخص آنچین و بازار که کمتر جایی پیدا می‌شوند.', 'fact'],
    ['/battle/', 'نبرد من', 'خریدارها و فروشنده‌ها در یک نبرد زنده؛ بازار مثل میدان جنگ.', 'more']
  ];
  var PG = {}; PAGES.forEach(function (p) { PG[p[0]] = p; });
  var PROMO = [
    ['/swap/', 'تبدیل رمزارز در چند ثانیه', 'سواپ انتخاب: ارزت را با کیف‌پول خودت تبدیل کن؛ دارایی‌ات پیش هیچ‌کس نمی‌ماند.'],
    ['/app/', 'انتخاب در جیب تو', 'اپلیکیشن انتخاب برای اندروید، ویندوز و آیفون؛ همهٔ ابزارها همیشه همراهت.'],
    ['/trade-bot/', 'ربات معامله‌گر انتخاب', 'رباتی که بر اساس قانون معامله می‌کند، نه احساس؛ نتیجه‌هایش شفاف روی سایت.'],
    ['/me/', 'فضای من', 'ژورنال معاملاتت را بنویس تا الگوی خودت را ببینی؛ هر روز یک جملهٔ تازه برای ذهن معامله‌گر.'],
    ['/dex/', 'صرافی غیرمتمرکز در سایت', 'مستقیم از کیف‌پول خودت معامله کن.'],
    ['/map/', 'نقشهٔ یادگیری انتخاب', 'نمی‌دانی از کجا شروع کنی؟ نقشه قدم به قدم راه را نشان می‌دهد.'],
    ['/#command', 'اتاق فرمان انتخاب', 'همهٔ بازار در یک صفحه؛ جایی که هر روز باید از آن شروع کنی.'],
    ['/developers/', 'API رایگان انتخاب', 'داده‌های سایت را در برنامهٔ خودت استفاده کن.'],
    ['/station/', 'جهان سه‌بعدی انتخاب', 'بازار را در یک ایستگاه مداری سه‌بعدی تجربه کن.']
  ];
  var QUOTES = ['بازار به تو بدهکار نیست؛ تو فقط به برنامه‌ات بدهکاری.', 'معاملهٔ خوب یعنی اجرای درست، نه لزوماً سود.', 'ضرر کوچک هزینهٔ کار است؛ ضرر بزرگ هزینهٔ لجبازی.', 'وقتی عصبانی هستی، بهترین معامله این است که معامله نکنی.', 'حد ضرر را قبل از ورود بنویس، نه بعد از ترس.', 'لازم نیست همهٔ حرکت‌ها را بگیری؛ فقط آن‌هایی که مال تو هستند.', 'صبر هم یک موقعیت است.', 'بعد از سه ضرر پشت سر هم، اول خودت را مرور کن، بعد چارت را.', 'حجم معامله باید بگذارد شب راحت بخوابی.', 'بازار هر روز فرصت می‌دهد؛ سرمایه را برای فردا نگه دار.', 'یک قانون که همیشه رعایتش کنی، از ده قانون که گاهی رعایت کنی بهتر است.', 'احساس ترس اطلاعات است، دستور نیست.', 'ژورنالت معلم شخصی توست؛ هر شب یک صفحه.', 'برنده‌ها را نگه دار، بازنده‌ها را زود رها کن.', 'امروز یک چیز تازه یاد بگیر، حتی کوچک.', 'تو نتیجهٔ صد معامله‌ای، نه یک معامله.', 'وقتی مطمئن نیستی، حجم را نصف کن.', 'رقیب اصلی‌ات در بازار، خودِ دیروزت است.', 'برنامه بدون اجرا آرزوست؛ اجرا بدون برنامه قمار.', 'استراحت بخشی از استراتژی است.', 'هیجانِ ورود را با آرامشِ خروج عوض نکن.'];
  var TALK = [   /* «درک بازار»: short talks between segments */
    ['چرا بازار در ترس شدید ارزان‌تر به نظر می‌رسد؟', 'وقتی همه می‌ترسند، فروشنده‌ها زودتر از خریدارها تمام می‌شوند. ترس شدید سیگنال خرید نیست، ولی یادآوری است که هیجان جمعی معمولاً اغراق می‌کند.'],
    ['روند دوست توست، تا وقتی که تمام شود', 'معامله در جهت روند ساده‌ترین لبه است؛ هنر در شناختن لحظه‌ای است که روند خسته می‌شود: حجم کم، واگرایی و شکست کف یا سقف.'],
    ['تایم‌فریم‌ها با هم حرف می‌زنند', 'سیگنال یک دقیقه‌ای در خلاف جهت روند روزانه معمولاً عمر کوتاهی دارد. وقتی چند تایم‌فریم هم‌جهت می‌شوند، احتمال ادامهٔ حرکت بیشتر است.'],
    ['لیکوییدیشن؛ سوخت حرکت‌های تند', 'جایی که اهرم‌ها جمع شده‌اند مثل آهنربا عمل می‌کند. وقتی قیمت به آن‌جا می‌رسد، بسته شدن اجباری پوزیشن‌ها حرکت را تندتر می‌کند.'],
    ['خبر را معامله نکن، واکنش را ببین', 'خبر مهم است، ولی واکنش بازار به خبر مهم‌تر. اگر خبر خوب بیاید و قیمت بالا نرود، بازار چیز دیگری می‌گوید.'],
    ['مدیریت سرمایه؛ تنها چیزی که در اختیار توست', 'قیمت را نمی‌توانی کنترل کنی، ولی حجم و حد ضرر را می‌توانی. معامله‌گرهای ماندگار اول به ضرر فکر می‌کنند، بعد به سود.'],
    ['دامیننس بیت‌کوین چه می‌گوید؟', 'وقتی دامیننس بالا می‌رود پول به سمت امن‌ترین ارز بازار می‌رود؛ فصل آلت‌کوین‌ها معمولاً با افت دامیننس شروع می‌شود.'],
    ['فاندینگ؛ نبض اهرم بازار', 'فاندینگ مثبت و بالا یعنی لانگ‌ها شلوغ‌اند و هزینه می‌دهند؛ منفی شدید یعنی شورت‌ها. جمعیت یک‌طرفه معمولاً سوخت حرکت مخالف است.']
  ];

  /* ---------- canvas: a 1280×720 picture scaled to the window ---------- */
  var TV = $('tv');
  /* ?dual=1: the 16:9 picture at the top left, the upright phone panel (450×800, shown 1.5× larger) right beside it */
  var DUAL = Q.get('dual') === '1', PNW = 450, PNH = 800, PNZ = 1.5;
  function fit() {
    if (DUAL) {
      var z = Math.min(innerWidth / (1280 + PNW * PNZ), innerHeight / Math.max(720, PNH * PNZ)), pn = $('tvPn');
      TV.style.transform = 'scale(' + z + ')'; TV.style.left = '0px'; TV.style.top = '0px';
      if (pn) { pn.style.transform = 'scale(' + (z * PNZ) + ')'; pn.style.left = (1280 * z) + 'px'; pn.style.top = '0px'; }
      return;
    }
    var s = Math.min(innerWidth / 1280, innerHeight / 720); TV.style.transform = 'scale(' + s + ')'; TV.style.left = ((innerWidth - 1280 * s) / 2) + 'px'; TV.style.top = ((innerHeight - 720 * s) / 2) + 'px'; }
  addEventListener('resize', fit); fit();

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var FA = new Intl.NumberFormat('fa-IR');
  function fn(x, dg) { if (x == null || !isFinite(x)) return '—'; return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: dg == null ? 2 : dg, minimumFractionDigits: 0 }).format(x); }
  function px(x) { if (x == null || !isFinite(x)) return '—'; var a = Math.abs(x); return fn(x, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 4); }
  function pct(x) { if (x == null || !isFinite(x)) return ''; return (x > 0 ? '\u200e+' : x < 0 ? '\u200e−' : '') + fn(Math.abs(x), 2) + '٪'; }   /* the mark keeps the sign on the left of its number */
  function cls(x) { return x > 0 ? 'up' : x < 0 ? 'dn' : ''; }
  function big(x) { if (x == null || !isFinite(x)) return '—'; var a = Math.abs(x); return a >= 1e12 ? fn(x / 1e12, 2) + ' تریلیون' : a >= 1e9 ? fn(x / 1e9, 1) + ' میلیارد' : a >= 1e6 ? fn(x / 1e6, 1) + ' میلیون' : fn(x, 0); }
  function ago(t) { var s = Math.max(0, Date.now() / 1000 - t); return s < 90 ? 'همین الان' : s < 3600 ? fn(Math.round(s / 60), 0) + ' دقیقه پیش' : s < 86400 ? fn(Math.round(s / 3600), 0) + ' ساعت پیش' : fn(Math.round(s / 86400), 0) + ' روز پیش'; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function J(u, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 15000);
    return fetch(u, { cache: 'no-store', signal: c.signal }).then(function (r) { if (!r.ok) throw r; return r.json(); }).finally(function () { clearTimeout(t); });
  }
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

  /* ---------- the site's data ---------- */
  var D = {}, DAT = { market: 120, news: 120, ecocal: 300, quotes: 300, regime: 900, derivatives: 600, etf: 900, score: 600, mm_flow: 600, onchain: 900 };
  function loadOne(k) { return J('/data/' + k + '.json?t=' + Math.floor(Date.now() / 60000)).then(function (j) { D[k] = j; }, function () { }); }
  function loadAll() { return Promise.all(Object.keys(DAT).map(loadOne)); }
  Object.keys(DAT).forEach(function (k) { setInterval(function () { loadOne(k).then(after); }, DAT[k] * 1000); });
  function coin(c) { return ((D.market && D.market.coins) || []).filter(function (x) { return x.coin === c; })[0]; }
  /* foreign sources only (crypto, forex, stocks, rates, commodities); the Iranian feeds of news.json are left out (Omid, Dec 14) */
  function news() {
    var now = Date.now(), N = D.news || {}, all = (N.items || []).concat((N.world && N.world.items) || []);
    return all.filter(function (x) { var t = Date.parse(x && x.date); return x && (x.tfa || x.title) && t && t <= now + 6e4; })
      .sort(function (a, b) { return Date.parse(b.date) - Date.parse(a.date); });
  }
  var CATN = { etf_institutional: 'نهادها', regulation: 'قانون و دولت', security: 'امنیت و هک', onchain: 'داده‌های زنجیره', technical: 'تکنیکال', news: 'کریپتو', w_macro: 'اقتصاد کلان', w_stocks: 'سهام', w_rates: 'نرخ بهره و تورم', w_commod: 'کالا و طلا', w_trade: 'تجارت جهانی' };
  function events() { return ((D.ecocal && D.ecocal.events) || []).filter(function (e) { return e && e.t && (e.c === 'USD' || e.i === 'H'); }); }
  var EVC = { USD: 'آمریکا', EUR: 'منطقهٔ یورو', GBP: 'بریتانیا', JPY: 'ژاپن', CAD: 'کانادا', AUD: 'استرالیا', NZD: 'نیوزیلند', CHF: 'سوئیس', CNY: 'چین' };
  /* the country goes first, so a release of another country never reads as the US one already out (Omid, Dec 16) */
  function evName(e) { var n = (e.tr && e.tr.fa) || e.n, c = EVC[e.c] || e.c; return c ? n + ' در ' + c : n; }
  function after() { strip(); ticker(); dash(); calChip(); }

  /* ---------- live prices from Binance (every 30 s): the strip, and the big-move rule ---------- */
  var LIVE = {}, HIST = [];
  function binance() {
    var syms = ['BTCUSDT', 'ETHUSDT', 'XRPUSDT', 'BNBUSDT', 'SOLUSDT'];
    var u = 'https://data-api.binance.vision/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(syms));
    J(u, 10000).then(function (a) {
      (a || []).forEach(function (x) { LIVE[x.symbol.replace('USDT', '')] = { p: +x.lastPrice, c: +x.priceChangePercent }; });
      if (LIVE.BTC) { HIST.push([Date.now(), LIVE.BTC.p]); while (HIST.length > 60) HIST.shift(); bigMove(); }
      strip();
    }, function () { });
  }

  /* ---------- top strip: always-on prices (stocks, crypto, forex, metals) ---------- */
  var QN = { GOLD: 'طلا', SILVER: 'نقره', EURUSD: 'یورو/دلار', GBPUSD: 'پوند/دلار', USDJPY: 'دلار/ین', NDX: 'نزدک ۱۰۰', SPX: 'اس‌اندپی ۵۰۰', AAPL: 'اپل', MSFT: 'مایکروسافت', NVDA: 'انویدیا', AMZN: 'آمازون', GOOGL: 'گوگل', META: 'متا', TSLA: 'تسلا' };
  var CN = { BTC: 'بیت‌کوین', ETH: 'اتریوم', XRP: 'ریپل', BNB: 'بی‌ان‌بی', SOL: 'سولانا', DOGE: 'دوج', ADA: 'کاردانو', TRX: 'ترون', LINK: 'چین‌لینک', AVAX: 'اوالانچ' };
  var stripSig = '';
  function strip() {
    var it = [];
    Object.keys(CN).forEach(function (c) { var l = LIVE[c], m = coin(c); var p = l ? l.p : m && m.price, ch = l ? l.c : m && m.chg24; if (p) it.push([CN[c], p, ch]); });
    var q = (D.quotes && D.quotes.q) || {};
    Object.keys(QN).forEach(function (k) { var x = q[k]; if (x && x.p) it.push([QN[k], x.p, x.pc ? (x.p / x.pc - 1) * 100 : null]); });
    if (!it.length) return;
    var h = it.map(function (x) { return '<span><em>' + esc(x[0]) + '</em><b>' + px(x[1]) + '</b><i class="' + cls(x[2]) + '">' + pct(x[2]) + '</i></span>'; }).join('');
    var b = LIVE.BTC ? LIVE.BTC.p : (coin('BTC') || {}).price; $('tv-btc').textContent = b ? Math.round(b) : '';
    if (h === stripSig) return; stripSig = h;
    var el = $('tvPxIn'); el.innerHTML = h + h; el.style.left = '0';
    el.style.animationDuration = Math.max(40, it.length * 4.5) + 's';
  }

  /* ---------- clock: Tehran time and the Persian date ---------- */
  var fT = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hour12: false });
  var fD = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', weekday: 'long', day: 'numeric', month: 'long' });
  function clock() { var n = new Date(); $('tvTime').textContent = fT.format(n); $('tvDate').textContent = fD.format(n); }
  setInterval(clock, 5000); clock();

  /* ---------- bottom crawl: the latest news in Persian ---------- */
  var tickSig = '';
  function ticker() {
    var N = news().slice(0, 24); if (!N.length) return;
    var h = N.map(function (x) { return '<em>' + esc(CATN[x.category] || 'خبر') + '</em><span>' + esc(x.tfa || x.title) + '</span><i>●</i>'; }).join('');
    if (h === tickSig) return; tickSig = h;
    var el = $('tvTick'); el.innerHTML = '<div class="tv-tick-in">' + h + h + '</div>';
    var inn = el.firstChild; inn.style.left = '0';
    requestAnimationFrame(function () { var w = inn.scrollWidth / 2; inn.style.animation = 'roll ' + Math.max(60, w / 70) + 's linear infinite'; });
  }

  /* ---------- the next important release, counted down at the bottom ---------- */
  var calNext = null;
  function calChip() {
    var now = Date.now() / 1000, n = events().filter(function (e) { return e.i === 'H' && e.t > now - 60; }).sort(function (a, b) { return a.t - b.t; })[0];
    calNext = n || null; var el = $('tvCal');
    if (!n || n.t - now > 6 * 3600) { el.textContent = ''; el.dataset.k = ''; return; }
    /* short (Omid, Dec 16): the country's flag, the release's name and a live countdown */
    var key = n.t + '|' + n.c + '|' + n.n;
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      var fl = EVF[n.c] ? '<img class="tv-cal-f" src="/assets/pro/flags/' + EVF[n.c] + '.svg" alt="' + esc(EVC[n.c] || n.c) + '">' : '<em class="tv-cal-c">' + esc(n.c) + '</em>';
      el.innerHTML = fl + '<span class="tv-cal-n">' + esc((n.tr && n.tr.fa) || n.n) + '</span><b class="tv-cal-t" id="tvCalT"></b>';
    }
    calTick();
  }
  var EVF = { USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', CAD: 'ca', AUD: 'au', NZD: 'nz', CHF: 'ch', CNY: 'cn' };
  function calTick() {
    var t = $('tvCalT'); if (!t || !calNext) return;
    var s = Math.round(calNext.t - Date.now() / 1000);
    if (s <= 0) { t.textContent = 'همین الان'; return; }
    var h = Math.floor(s / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
    var v = (h ? h + ':' : '') + (h && mi < 10 ? '0' : '') + mi + ':' + (se < 10 ? '0' : '') + se;
    t.textContent = v.replace(/\d/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'[c]; });
  }
  setInterval(calChip, 30000); setInterval(calTick, 1000);

  /* ---------- small live dashboard tiles ---------- */
  var REG = { bull: 'صعودی', bear: 'نزولی', sideways: 'خنثی', high_vol: 'پرنوسان' };
  var FGN = function (v) { return v <= 20 ? 'ترس شدید' : v <= 40 ? 'ترس' : v < 60 ? 'خنثی' : v < 80 ? 'طمع' : 'طمع شدید'; };
  function dash() {
    var m = D.market || {}, f = m.fng, g = m.global || {}, r = D.regime && D.regime.now, sc = D.score && D.score.coins && D.score.coins.BTC, e = D.etf && D.etf.btc && D.etf.btc.last, dv = D.derivatives || {};
    var T = [];
    if (sc) T.push(['امتیاز هوشمند BTC', fn(sc.score, 0) + '/۱۰۰', sc.score < 40 ? 'ضعیف' : sc.score < 60 ? 'متوسط' : 'قوی', sc.score < 40 ? 'dn' : sc.score >= 60 ? 'up' : '']);
    if (r) T.push(['رژیم بازار', REG[r.top] || r.top, fn(r.days_in, 0) + ' روز', r.top === 'bear' ? 'dn' : r.top === 'bull' ? 'up' : 'ex']);
    if (e) T.push(['جریان ETF بیت‌کوین', (e.t > 0 ? '+' : '') + fn(e.t, 0) + 'M$', 'آخرین روز', cls(e.t)]);
    if (g.btc_d) T.push(['دامیننس بیت‌کوین', fn(g.btc_d, 1) + '٪', 'ارزش کل ' + big(g.mcap) + '$', '']);
    if (dv.avg_funding != null) T.push(['فاندینگ میانگین', fn(dv.avg_funding * 100, 3) + '٪', 'اوپن اینترست ' + big(dv.total_oi_usd) + '$', cls(dv.avg_funding)]);
    $('tvDash').innerHTML = T.slice(0, 6).map(function (t) { return '<div><small>' + esc(t[0]) + '</small><b class="' + t[3] + '">' + esc(t[1]) + '</b><em>' + esc(t[2]) + '</em></div>'; }).join('');
  }

  /* ---------- the one QR on screen: the channel, small, black on white, in the footer's corner (Omid, Dec 15) ---------- */
  (function () { try { var q = window.qrcode(0, 'M'); q.addData('https://t.me/Coin_Kurd'); q.make(); $('tvTgQr').innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (e) { } })();
  function qr(url, label) {
    try { var q = window.qrcode(0, 'L'); q.addData(url); q.make(); $('tvQr').innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); }
    catch (e) { $('tvQr').innerHTML = ''; }
    $('tvQrU').textContent = label || url.replace(/^https?:\/\//, '').replace(/[?#].*$/, '');
  }


  /* ---------- Coin_Kurd's indicators: the list, what they drew, their last signals ---------- */
  function pid(id) { return 'our_' + id.replace(/[^a-z0-9]/g, ''); }
  var OURS = null, OSTY = {};
  function regList(L) {
    L.list.forEach(function (x) { if (x && x.id) { INAME[x.id] = (x.name && (x.name.fa || x.name.en)) || x.id; OSTY[x.id] = (x.style && x.style.lines) || {}; } });
  }
  function oursList() {
    if (OURS) return Promise.resolve(OURS);
    return J(SRV + 'list', 15000).then(null, function () { return J(API + 'list', 15000); }).then(function (L) {
      if (!L || !Array.isArray(L.list)) throw 0;
      OURS = L; ls.set('ek_ours_list', JSON.stringify(L)); regList(L);   /* /market/ needs the list before it opens a chart with them */
      var have = {}; L.list.forEach(function (x) { have[x.id] = 1; });
      var ok = IDS.filter(function (id) { return have[id]; }); if (ok.length) IDS = ok;
      Object.keys(TFMAP).forEach(function (tf) { var a = TFMAP[tf].filter(function (id) { return have[id]; }); if (a.length) TFMAP[tf] = a; });
      mkPool(L); return L;
    }).catch(function () { var c = null; try { c = JSON.parse(ls.get('ek_ours_list')); } catch (e) { } if (c && c.list) { OURS = c; regList(c); mkPool(c); } return c; });
  }
  /* every indicator of the channel that draws on the price chart, in turn (Omid, Dec 15: «115 تا اندیکاتور داری فقط تو چسبیدی به همین یکی؟»);
     Bitcoin-only long-cycle models and screeners stay out of a live chart */
  var POOL = [], SKIP = /screener|spiral|s2f|power-law|rainbow|hodl|btc-log|bitcoin-atl|bitcoin-etf|onchain|on-chain|mvrv|cycle|institutional|performance|sector|movement|backtesting|btc-strategy|btc-quant|jackpot-v6/;
  function mkPool(L) {
    /* Kurdistani RSI Helper goes first and comes back every other turn as soon as Omid's server lists it (Omid, Dec 16 05:40),
       whatever pane it draws in: the chart page draws it exactly as on /market */
    var rh = L.list.filter(function (x) { return x && x.id && /rsi-?helper/.test(x.id); }).map(function (x) { return x.id; });
    var lead = rh.concat(['kurdistan-eagle-v2', 'kurdistan-roj', 'kurdistan-eagle-pro', 'kurdistan-omid-d-mokri', 'kurdistan-scalp-eagle', 'kurdistani-mokri']);
    var rest = L.list.filter(function (x) { return x && x.id && x.style && x.style.pane === 'price' && !SKIP.test(x.id) && lead.indexOf(x.id) < 0 && !/-md3po$/.test(x.id); }).map(function (x) { return x.id; });
    var P = [], j = 0; lead.filter(function (id) { return L.list.some(function (x) { return x.id === id; }); }).forEach(function (id) { P.push(id); for (var k = 0; k < 3 && j < rest.length; k++) P.push(rest[j++]); });
    POOL = P.concat(rest.slice(j));
    if (rh.length) { var Q = []; POOL.forEach(function (id) { if (rh.indexOf(id) < 0) { Q.push(id); Q.push(rh[0]); } }); POOL = Q.length ? Q : rh; }
  }
  function tfsOf(id) { var x = OURS && OURS.list.filter(function (y) { return y.id === id; })[0]; return (x && x.tfs) || TFS; }
  function poolNext(tf) {   /* the next indicator in turn that runs on this timeframe */
    if (!POOL.length) return null;
    var i = +ls.get('tv_ind') || 0;
    for (var k = 0; k < POOL.length; k++) { var id = POOL[(i + k) % POOL.length]; if (!LOUD[id] && tfsOf(id).indexOf(tf) >= 0) { ls.set('tv_ind', String(i + k + 1)); return id; } }
    return null;
  }
  /* an indicator whose drawing floods the chart with colour (a filled background) is not shown again; remembered a day */
  var LOUD = {}; try { var lo = JSON.parse(ls.get('tv_loud') || '{}'); for (var lk in lo) if (Date.now() - lo[lk] < 86400e3) LOUD[lk] = lo[lk]; } catch (e) { }
  function loud(id) { LOUD[id] = Date.now(); ls.set('tv_loud', JSON.stringify(LOUD)); }
  function chartLoud() {   /* the director looks at the picture: a chart mostly covered by one strong colour does not air */
    var d2; try { d2 = frame.contentDocument; } catch (e) { return false; }
    var C = d2 ? d2.querySelectorAll('canvas') : [], worst = 0;
    for (var i = 0; i < C.length; i++) {
      var cv = C[i]; if (cv.width * cv.height < 300000) continue;
      try {
        var x = cv.getContext('2d'); if (!x) continue;
        var img = x.getImageData(0, 0, cv.width, cv.height).data, n = 0, hit = 0;
        for (var gy = 1; gy < 24; gy++) for (var gx = 1; gx < 40; gx++) {
          var px2 = ((Math.floor(cv.height * gy / 24) * cv.width) + Math.floor(cv.width * gx / 40)) * 4, r = img[px2], g = img[px2 + 1], b = img[px2 + 2], a = img[px2 + 3];
          n++; if (a > 60 && Math.max(r, g, b) - Math.min(r, g, b) > 70 && Math.max(r, g, b) > 120) hit++;
        }
        worst = Math.max(worst, hit / n);
      } catch (e) { }
    }
    return worst > 0.3;
  }
  function iname(id) { return INAME[id] || id.replace(/-/g, ' '); }
  var IND = {}, SIG = {};
  function indData(sym, tf, id) {   /* what the indicator's own code produced on Omid's server, nothing of the code itself */
    var k = sym + '|' + tf + '|' + id, c = IND[k]; if (c && Date.now() - c.at < (c.good ? 600e3 : 120e3)) return c.p;
    var q = 'ind/' + id + '?s=' + encodeURIComponent(sym) + '&tf=' + tf;
    function get(n) {   /* the server answers queued/not_ready while it computes a new symbol or timeframe: ask again a few times */
      return J(SRV + q, 25000).then(null, function () { return J(API + q, 25000); }).then(function (j) {
        if (j && j.error && n > 0) return new Promise(function (r) { setTimeout(r, 6000); }).then(function () { return get(n - 1); });
        return j;
      });
    }
    var p = get(6).then(function (j) {
      if (j && j.error) IND[k].at = Date.now() - 100e3;
      var s = (j && Array.isArray(j.signals) ? j.signals : []).filter(function (x) { return x && (x.side === 'buy' || x.side === 'sell') && isFinite(x.t); }), l = s[s.length - 1];
      SIG[k] = { side: l ? l.side : null, t: l ? l.t : null, entry: l ? +l.entry : null, asOf: j && j.asOf, ok: true };
      if (j && !j.error && IND[k]) IND[k].good = 1;
      return { lines: (j && j.lines) || {}, sig: s, segs: (j && j.segs) || [], ok: true };
    }, function () { SIG[k] = { ok: false }; return { lines: {}, sig: [], segs: [], ok: false }; });
    IND[k] = { at: Date.now(), p: p }; return p;
  }
  function lastSig(sym, tf, id) { return indData(sym, tf, id).then(function () { return SIG[sym + '|' + tf + '|' + id]; }); }
  function sideFa(s) { return s === 'buy' ? 'خرید' : s === 'sell' ? 'فروش' : '—'; }

  /* ---------- the stage ---------- */
  var G = window.TV3D || { flow: function () { }, globe: function () { }, warp: function () { }, busy: function () { }, shake: function () { }, tint: function () { }, flash: function () { } };
  var S = window.TVSEG || null, SND = window.TVSND || { cue: function () { }, speak: function () { return Promise.resolve(false); }, setMood: function () { }, on: false, credit: '' };
  /* ---------- the colour theme of the hour (Omid, Dec 20: «رنگ‌بندی رو برای هر چند ساعت متفاوت کن ... تا تنها یک طرح و رنگ
     باقی نمونه»). Six looks, each four hours, and the order moves on by one every day so a given hour never looks the same two
     days running. A theme changes the whole picture: the panels and type (CSS variables), the 3D sky, floor, dust and globe,
     the sting between scenes, how a headline arrives and the music's «room». It takes over under a sting, never mid-scene. */
  var THEMES = [
    { n: 'شب بنفش', h: ['#8b5cf6', '#22d3ee', '#34d399', '#fbbf24', '#f472b6'], h1l: '#a78bfa', lr: '196,181,253', bg: '13,10,42', gr: '24,16,64', sky: 0x0d0a2a, grid: [0x5b3fd6, 0x1e1a4a], core: 0x0f1240, sea: 0x2b2f7a, land: 0x7dd3fc, sg: 'a', mv: 'a' },
    { n: 'شفق قطبی', h: ['#10b981', '#38bdf8', '#a3e635', '#facc15', '#2dd4bf'], h1l: '#6ee7b7', lr: '167,243,208', bg: '4,26,30', gr: '8,40,44', sky: 0x041a1e, grid: [0x0f766e, 0x08302f], core: 0x06262a, sea: 0x0b4a4a, land: 0xa7f3d0, sg: 'b', mv: 'b' },
    { n: 'غروب طلایی', h: ['#f97316', '#fbbf24', '#f43f5e', '#fde68a', '#fb7185'], h1l: '#fdba74', lr: '254,215,170', bg: '33,12,10', gr: '52,20,14', sky: 0x210c0a, grid: [0x9a3412, 0x3a1410], core: 0x2a0f0a, sea: 0x5a1e12, land: 0xfde68a, sg: 'c', mv: 'c' },
    { n: 'اقیانوس آرام', h: ['#3b82f6', '#06b6d4', '#818cf8', '#67e8f9', '#60a5fa'], h1l: '#93c5fd', lr: '191,219,254', bg: '5,14,38', gr: '10,24,58', sky: 0x050e26, grid: [0x1d4ed8, 0x0b1a44], core: 0x071338, sea: 0x0e2a66, land: 0x67e8f9, sg: 'd', mv: 'd' },
    { n: 'نئون شب', h: ['#ec4899', '#a855f7', '#22d3ee', '#f0abfc', '#f472b6'], h1l: '#f9a8d4', lr: '251,207,232', bg: '24,6,34', gr: '40,10,52', sky: 0x180622, grid: [0xbe185d, 0x3b0a3f], core: 0x1f0730, sea: 0x4a1366, land: 0xf0abfc, sg: 'a', mv: 'e' },
    { n: 'زمرد و طلا', h: ['#eab308', '#34d399', '#2dd4bf', '#fde047', '#a3e635'], h1l: '#fde68a', lr: '254,240,138', bg: '6,24,18', gr: '10,38,28', sky: 0x061812, grid: [0xa16207, 0x0b3022], core: 0x08201a, sea: 0x0f3f2e, land: 0xfde68a, sg: 'c', mv: 'b' },
    /* Omid's navy and neon (Dec 20, from his reference picture): only the background and the candles change.
       Background #050D18 / #071522, grid #102638, glow #00C9B7; candles up #00D6A0, down #FF4568, wicks #00A982 / #D93658.
       The glows and light lines move and drift through turquoise, mint and electric blue (.tv-neon in tvd.css) */
    { n: 'سرمه و نئون', h: ['#00C9B7', '#00D6A0', '#3BA8FF', '#7AF5E6', '#FF4568'], h1l: '#7AF5E6', lr: '170,246,236', bg: '5,13,24', gr: '7,21,34', sky: 0x050d18, grid: [0x1a3a52, 0x102638], core: 0x071522, sea: 0x0b2a3a, land: 0x00c9b7, sg: 'e', mv: 'e', fx: 'neon',
      cdl: { up: '#00D6A0', dn: '#FF4568', wu: '#00A982', wd: '#D93658', bg: '#050D18', bg2: '#071522', grid: '#102638' } }
  ];
  var NEON = '<i class="nx tx"></i><i class="nx g1"></i><i class="nx g2"></i><i class="nx g3"></i>' +
    '<svg class="ns" viewBox="0 0 1280 720" preserveAspectRatio="none"><defs>' +
    '<linearGradient id="nzA" x1="0" x2="1"><stop offset="0" stop-color="#00C9B7" stop-opacity="0"/><stop offset=".5" stop-color="#00C9B7"/><stop offset="1" stop-color="#3BA8FF" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="nzB" x1="0" x2="1"><stop offset="0" stop-color="#3BA8FF" stop-opacity="0"/><stop offset=".55" stop-color="#7AF5E6"/><stop offset="1" stop-color="#00D6A0" stop-opacity="0"/></linearGradient></defs>' +
    '<path class="nl a" d="M-40 150C140 120 230 30 330 -20"/><path class="nl b" d="M-40 560C260 420 620 250 1320 40"/>' +
    '<path class="nl c" d="M380 760C700 610 980 600 1320 500"/><path class="nl d" d="M760 760C930 700 1120 690 1320 640"/>' +
    '<path class="np a" d="M-40 150C140 120 230 30 330 -20"/><path class="np b" d="M-40 560C260 420 620 250 1320 40"/>' +
    '<path class="np c" d="M380 760C700 610 980 600 1320 500"/><path class="np d" d="M760 760C930 700 1120 690 1320 640"/></svg>';
  var ROT = 7;   /* themes in the hourly rotation (navy and neon joined it with Omid's yes, Dec 20) */
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); }
  var THI = -1, THF = Q.get('theme') != null ? +Q.get('theme') : null;
  function themeNow() { if (THF != null && isFinite(THF)) return ((THF % THEMES.length) + THEMES.length) % THEMES.length; var t = Date.now() / 36e5; return Math.floor(t / 4) % ROT; }   /* 6 four-hour slots a day and 7 themes: each day starts one theme on, so every theme gets every hour of the day in turn */
  function theme(force) {
    var i = themeNow(); if (i === THI && !force) return; THI = i; var t = THEMES[i], r = de.style;
    r.setProperty('--h1', t.h[0]); r.setProperty('--h2', t.h[1]); r.setProperty('--h3', t.h[2]); r.setProperty('--h4', t.h[3]); r.setProperty('--h5', t.h[4]);
    r.setProperty('--acc', t.h[0]); r.setProperty('--acc2', t.h[1]); r.setProperty('--h1l', t.h1l); r.setProperty('--h1r', hexRgb(t.h[0])); r.setProperty('--h2r', hexRgb(t.h[1]));
    r.setProperty('--lr', t.lr); r.setProperty('--bgr', t.bg); r.setProperty('--gr', t.gr);
    ['tv', 'tvPn'].forEach(function (id) { var e = d.getElementById(id); if (e) e.className = e.className.replace(/\b(sg|mv)-[a-e]\b|\bfx-\w+/g, '').replace(/\s+/g, ' ').trim() + ' sg-' + t.sg + ' mv-' + t.mv + (t.fx ? ' fx-' + t.fx : ''); });   /* the phone panel gets the same look (Omid, Dec 20) */
    try { G.theme && G.theme({ sky: t.sky, grid: t.grid, core: t.core, sea: t.sea, land: t.land, halo: t.h.map(function (c) { return parseInt(c.slice(1), 16); }), cdl: t.cdl || null }); } catch (e) { }
    try { SND.room && SND.room(i); } catch (e) { }
  }
  (function () {   /* the moving neon background of themes with fx (behind the screen, so pages stay as they are) */
    var n = d.createElement('div'); n.className = 'tv-neon'; n.setAttribute('aria-hidden', 'true'); n.innerHTML = NEON;
    var v = d.querySelector('#tv .tv-vig'); if (v) v.parentNode.insertBefore(n, v.nextSibling);
  })();
  theme(true);
  var ENT = ['', 'eb', 'ec', 'ed', 'ee', 'ef'], ENI = Math.floor(Math.random() * 6);   /* each scene's screen comes in from another side */

  var frame = $('tvFrame'), scr = $('tvFrameBox'), card = $('tvCard'), cur = null, l3T = 0, scrollT = 0;
  function sting(text, then) {
    var s = $('tvSting'); $('tvStingT').textContent = text || '';
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
    setTimeout(then, 560); setTimeout(function () { s.classList.remove('go'); }, 1400);
  }
  function lower(k, t, desc) {
    var l = $('tvL3'); clearTimeout(l3T);
    l.classList.remove('on', 'mini');
    setTimeout(function () { $('tvL3K').textContent = k; $('tvL3T').textContent = t; $('tvL3D').textContent = desc || ''; void l.offsetWidth; l.classList.add('on'); }, 350);
    /* over a full screen the lower third leaves after a few seconds, so it never sits on the chart or the page */
    l3T = setTimeout(function () { if (cur && cur.url && cur.mode === 'front') l.classList.remove('on'); else l.classList.add('mini'); }, cur && cur.url && cur.mode === 'front' ? 7500 : 12000);
  }
  function cleanFrame(fr) {
    var w, doc; try { w = (fr || frame).contentWindow; doc = (fr || frame).contentDocument; } catch (e) { return; }
    if (!doc || !doc.head) return;
    var st = doc.createElement('style');
    st.textContent = '#ekh,#ekf,#ekb,#eka,.ek-rd-bub,.ek-upd,.ek-rd-toast,.ek-al{display:none!important}html{scrollbar-width:none}::-webkit-scrollbar{display:none}body{padding-top:0!important}';
    doc.head.appendChild(st);
    setTimeout(function () {              /* small floating buttons and banners: off (never anything that fills the screen) */
      try {
        var L = doc.body ? doc.body.querySelectorAll('body > *, body > * > *') : [];
        for (var i = 0; i < L.length && i < 400; i++) {
          var e = L[i], cs = w.getComputedStyle(e);
          if ((cs.position === 'fixed' || cs.position === 'sticky') && e.offsetWidth * e.offsetHeight < 0.4 * w.innerWidth * w.innerHeight) e.style.setProperty('display', 'none', 'important');
        }
      } catch (e) { }
    }, 2500);
  }
  function autoScroll(dur) {
    clearInterval(scrollT); var n = 0;
    scrollT = setInterval(function () {
      var w; try { w = frame.contentWindow; } catch (e) { return; }
      if (!w || !w.document || !w.document.scrollingElement) return;
      var se = w.document.scrollingElement, max = se.scrollHeight - w.innerHeight;
      if (++n < 2) return;
      if (se.scrollTop >= max - 4) { clearInterval(scrollT); return; }
      w.scrollBy({ top: Math.round(w.innerHeight * 0.5), behavior: 'smooth' });
    }, Math.max(6000, Math.min(9000, dur * 1000 / 8)));
  }
  function toChart(fr) {   /* an observatory page: its own chart fills the screen; the menus, tabs, titles and texts never show (Omid, Dec 15) */
    var w, d; try { w = (fr || frame).contentWindow; d = w.document; } catch (e) { return false; }
    if (!d || !d.head || !/\/charts\/[^/]+\//.test(w.location.pathname)) return false;
    var st = d.createElement('style');
    st.textContent = '.ob-crumb,.ob-head,.ob-door,.ob-about,main>.ob-stage,.ob-top,.ob-acts,#ob-toast,.ob-tools,.ob-more,.ob-tblbox,#ob-tbl,#ob-note{display:none!important}' +
      '#ob.ob-fs .ob-stage{height:calc(100vh - 30px)!important}' +   /* the chart itself, never its control bar (Omid, Dec 15) */
      '#ob.ob-fs{padding:12px 18px!important}html,body{background:#070b1a!important}*{scrollbar-width:none!important}';
    d.head.appendChild(st);
    var n = 0, t = setInterval(function () {
      if (++n > 40) clearInterval(t);
      var ob = d.getElementById('ob'); if (!ob || !w.OB || !w.OB.fullscreen || ob.querySelector('.ob-wait') || !ob.querySelector('canvas,svg')) return;
      clearInterval(t); if (!ob.classList.contains('ob-fs')) w.OB.fullscreen(ob); ob.scrollTop = 0;
    }, 400);
    return true;
  }
  var FL = 0;
  frame.addEventListener('load', function () {
    FL++; cleanFrame();
    if (cur && cur.fcss) try { var fd = frame.contentDocument, fs = fd.createElement('style'); fs.textContent = cur.fcss; fd.head.appendChild(fs); frame.contentWindow.scrollTo(0, 0); } catch (e) { }
    if (cur && cur.fjs) try { cur.fjs(frame.contentWindow, false, cur); } catch (e) { }
    if (!toChart() && cur && cur.scroll) autoScroll(cur.dur);
  });
  /* the next page loads hidden, behind the title card; it goes on air only once it has drawn (Omid, Dec 15: never a blank screen) */
  function preload(url) {
    return new Promise(function (res) {
      var n0 = FL, t0 = Date.now(); clearInterval(scrollT); lastUrl = url; frame.src = url; if (DUAL && !(cur && cur.audit)) pnLoad(cur && cur.chart ? '' : url);
      (function poll() { if (FL > n0) return setTimeout(res, 1500); if (Date.now() - t0 > 15000) return res(); setTimeout(poll, 200); })();
    });
  }
  var lastUrl = '';
  function showFrame(url, mode) {
    clearInterval(scrollT);
    if (url !== lastUrl) { lastUrl = url; frame.src = url; }
    var en = ENT[ENI++ % ENT.length]; scr.className = 'tv-scr ' + en; void scr.offsetWidth;
    setTimeout(function () { scr.className = 'tv-scr ' + en + ' on ' + (mode || 'front'); }, 60);
    G.busy(mode === 'front');                               /* the 3D world behind a full screen needs few frames */
  }
  function hideFrame() {
    if (!scr.classList.contains('on')) return;
    scr.className = 'tv-scr'; G.busy(false);
    if (lastUrl) { var u = lastUrl; lastUrl = ''; setTimeout(function () { if (!lastUrl && frame.src.indexOf(u) >= 0) frame.src = 'about:blank'; }, 1700); }
  }
  /* ---------- ?dual=1: the upright 9:16 panel for phones (Instagram, YouTube's vertical feed), beside the 16:9 picture
     (Omid, Dec 15: «محتوی هم برای اون قالب دقیق باشه و ارزش لایو داشته باشه»). The same browser draws both; the stream
     server cuts each out on its own. The panel shows the same scene laid out for a phone: its name large, the page itself
     at phone width (or the scene's card), three prices and one headline. Nothing here runs without ?dual=1. ---------- */
  var PN = null;
  function pnInit() {
    if (!DUAL || PN) return;
    var el = d.createElement('div'); el.id = 'tvPn'; el.className = 'pn' + (THI >= 0 ? ' sg-' + THEMES[THI].sg + ' mv-' + THEMES[THI].mv + (THEMES[THI].fx ? ' fx-' + THEMES[THI].fx : '') : ''); el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="tv-neon pn-neon">' + NEON + '</div><i class="pn-au a1"></i><i class="pn-au a2"></i><div class="pn-top"><img src="/assets/logo-h.webp" alt=""><div class="pn-brand"><b>تلویزیون انتخاب</b><span class="pn-live"><i></i>زنده</span></div><span class="pn-clk" id="pnClk"></span></div>' +
      '<div class="pn-hd" id="pnHd"><span class="pn-k" id="pnK"></span><h1 class="pn-t" id="pnT"></h1></div>' +
      '<div class="pn-body i" id="pnBody"><iframe id="pnFrame" title="entekhab.net" scrolling="no" tabindex="-1"></iframe><div class="pn-cd tv-type on" id="pnCard"></div>' +
      '<div class="pn-id" id="pnId"><img src="/assets/logo-h.webp" alt=""><small id="pnIdK"></small><b id="pnIdT">بازار، خبر و اندیکاتورهای کانال</b><p id="pnIdD">۲۴ ساعته، از entekhab.net</p></div></div>' +
      '<div class="pn-px" id="pnPx"></div><div class="pn-nw" id="pnNw"><span class="pn-tag" id="pnNwK"></span><p id="pnNwT"></p></div><div class="pn-pg"><i id="pnPg"></i></div><div class="pn-wm"><img src="/assets/logo-h.webp" alt=""><b>تلویزیون انتخاب</b><span>entekhab.net</span></div>';
    if (!/[?&]safe=0/.test(location.search)) el.classList.add('safe');   /* Instagram safe area, on air (Omid approved, Dec 15); ?safe=0 shows the old edges */
    d.body.appendChild(el); de.classList.add('tv-dual'); PN = el;
    $('pnFrame').addEventListener('load', pnLoaded);
    setInterval(pnTick, 5000); setInterval(pnNews, 9000); pnTick(); pnNews();
  }
  function pnTick() {
    if (!PN) return;
    $('pnClk').textContent = ($('tvTime').textContent || '');
    var q = (D.quotes && D.quotes.q) || {}, g = q.GOLD, T = [];
    ['BTC', 'ETH'].forEach(function (c) { var l = LIVE[c], m = coin(c), p = l ? l.p : m && m.price, ch = l ? l.c : m && m.chg24; if (p) T.push([CN[c], p, ch]); });
    if (g && g.p) T.push(['طلا', g.p, g.pc ? (g.p / g.pc - 1) * 100 : null]);
    var S = pnSeen(); T = T.filter(function (x) { return !S.n[pnNum(px(x[1]))] && S.h.indexOf(pnNorm(x[0])) < 0 && S.c.indexOf(pnNorm(x[0])) < 0; });
    $('tvPn').classList.toggle('nopx', !T.length);
    var h = T.map(function (x) { return '<div class="' + cls(x[2]) + '"><small>' + esc(x[0]) + '</small><b>' + px(x[1]) + '</b><em class="' + cls(x[2]) + '">' + pct(x[2]) + '</em></div>'; }).join('');
    if ($('pnPx').innerHTML !== h) $('pnPx').innerHTML = h;
  }
  /* what the panel already shows (header + body), so the strips below never repeat it (Omid: nothing twice on one screen) */
  function pnNorm(t) { return String(t || '').replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/[\s\u200c\u200f\u200e:؛،,.«»"'!؟?•\-–—]+/g, ''); }
  function pnDig(t) { return String(t || '').replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
  function pnNum(t) { var m = pnDig(t).match(/\d[\d,٬]*/); return m ? m[0].replace(/[,٬]/g, '') : '#'; }   /* whole part only */
  function pnSeen() {
    var b = $('pnBody'), t = ($('pnHd').classList.contains('off') ? '' : $('pnHd').textContent) + ' ';
    if (/\bc\b/.test(b.className)) t += $('pnCard').textContent;
    else if (/\bf\b/.test(b.className)) try { t += $('pnFrame').contentDocument.body.innerText.slice(0, 30000); } catch (e) { }
    else t += $('pnId').textContent;
    var n = {}; (pnDig(t).match(/\d[\d,٬]*/g) || []).forEach(function (v) { n[v.replace(/[,٬]/g, '')] = 1; });
    return { t: pnNorm(t), n: n, h: $('pnHd').classList.contains('off') ? '' : pnNorm($('pnHd').textContent), c: /\bc\b/.test(b.className) ? pnNorm($('pnCard').textContent) : '' };
  }
  function pnStrips() { pnTick(); pnNews(); }
  var pnNi = 0;
  function pnNews() {
    if (!PN) return; var S = pnSeen(), N = news().slice(0, 12).filter(function (y) { return S.t.indexOf(pnNorm(y.tfa || y.title).slice(0, 28)) < 0; }), nw = $('pnNw');
    $('tvPn').classList.toggle('nonw', !N.length); if (!N.length) { nw.classList.remove('on'); return; }
    var x = N[pnNi++ % N.length]; nw.classList.remove('on'); void nw.offsetWidth;
    $('pnNwK').textContent = CATN[x.category] || 'خبر'; $('pnNwT').textContent = x.tfa || x.title; nw.classList.add('on');
  }
  /* the scene's page, at phone width: it loads with the big screen's, off air, and shows only when it drew cleanly */
  var pnUrl = '', pnOk = false, pnScr = 0, pnCopy = 0, pnSig = '';
  function pnPage(url) { return !!url && !/^\/battle\//.test(url); }
  function pnLoad(url) {
    if (!PN) return; pnOk = false; clearInterval(pnScr);
    var f = $('pnFrame'); if (!pnPage(url)) { pnUrl = ''; f.src = 'about:blank'; return; }
    if (url !== pnUrl) { pnUrl = url; f.src = url; }
  }
  function pnLoaded() {
    var f = $('pnFrame'); if (!pnUrl) return;
    cleanFrame(f);
    if (cur && cur.fcss) try { var fd = f.contentDocument, fs = fd.createElement('style'); fs.textContent = cur.fcss; fd.head.appendChild(fs); f.contentWindow.scrollTo(0, 0); } catch (e) { }
    toChart(f);
    if (cur && cur.fjs) try { cur.fjs(f.contentWindow, true, cur); } catch (e) { }
  }
  function pnScroll(dur) {
    clearInterval(pnScr); var n = 0, f = $('pnFrame');
    pnScr = setInterval(function () {
      var w; try { w = f.contentWindow; } catch (e) { return; }
      if (!w || !w.document || !w.document.scrollingElement) return;
      var se = w.document.scrollingElement, max = se.scrollHeight - w.innerHeight;
      if (++n < 2) return;
      if (se.scrollTop >= max - 4) { clearInterval(pnScr); return; }
      w.scrollBy({ top: Math.round(w.innerHeight * 0.6), behavior: 'smooth' });
    }, Math.max(5000, Math.min(8000, dur * 1000 / 9)));
  }
  var PNE = ['ia', 'ib', 'ic', 'id'], PNI = 0;   /* the phone's content arrives a different way each scene, like the big screen's */
  function pnShow(m) { var b = $('pnBody'), was = b.className.replace(/\s*\b(sw|i[a-d])\b/g, ''); b.className = 'pn-body ' + m; if (was !== b.className) { void b.offsetWidth; b.classList.add('sw', PNE[PNI++ % PNE.length]); } setTimeout(pnStrips, 400); }
  function pnNoHead(on) { $('pnHd').classList.toggle('off', on); $('tvPn').classList.toggle('nohd', on); pnFit(); }
  /* only the small tag and no title: the header shrinks to the tag and the page takes the room (Omid, Dec 20) */
  function pnFit() { var p = $('tvPn'); if (p) p.classList.toggle('hdk', !p.classList.contains('nohd') && !$('pnT').textContent.trim()); }
  function pnFrameHead(sc) {   /* a page that names itself in its own heading needs no second name above it */
    var f = $('pnFrame'), t = sc.title || ''; if (!t) return;
    try { var H = f.contentDocument.querySelectorAll('h1,h2'), fw = f.contentWindow;
      for (var i = 0; i < H.length && i < 6; i++) if (vis(H[i], fw) && twice(t, H[i].textContent)) { $('pnT').textContent = ''; if (!$('pnK').textContent) pnNoHead(true); pnFit(); return; }
    } catch (e) { }
  }
  function pnHead(sc) {
    var k = sc && sc.kicker && !twice(sc.kicker, sc.title) && pnNorm(sc.kicker) !== pnNorm('تلویزیون انتخاب') ? sc.kicker : '';
    $('pnK').textContent = k; $('pnK').style.display = k ? '' : 'none'; $('pnT').textContent = (sc && (sc.title || sc.sting)) || '';
    var e = $('pnHd'), t = $('pnT').textContent + '|' + k; if (e.dataset.t !== t) { e.dataset.t = t; e.classList.remove('mv'); void e.offsetWidth; e.classList.add('mv'); }
    /* a long title steps down in size instead of being cut with «…» */
    var tt = $('pnT'); tt.style.fontSize = ''; for (var fs = parseFloat(getComputedStyle(tt).fontSize); tt.scrollHeight > tt.clientHeight + 2 && fs > 14; ) { fs -= 1; tt.style.fontSize = fs + 'px'; }
    pnFit();
  }
  function pnIdent(sc) {
    if (!PN) return; clearInterval(pnCopy); clearInterval(pnScr);
    $('pnIdK').textContent = ''; $('pnIdT').textContent = sc ? '' : 'بازار، خبر و اندیکاتورهای کانال';
    $('pnIdD').textContent = sc ? sc.desc || '' : '۲۴ ساعته، از entekhab.net';
    pnNoHead(!sc); if (sc) pnHead(sc);
    pnShow('i');
  }
  /* a card scene: the same card, copied over and laid out for the narrow screen (canvases copied as pictures) */
  function pnCardCopy() {
    var src = card.firstElementChild, box = $('pnCard');
    if (!src) { box.innerHTML = ''; pnSig = ''; pnShape = ''; return false; }
    var h = src.outerHTML;
    if (h !== pnSig) {
      /* live numbers change the words, not the layout: a new layout is drawn, sized and then played in (the big screen's own
         entrance); the same layout only gets its words changed in place, so nothing jumps or plays twice */
      var shape = h.replace(/>[^<]*</g, '><');
      if (shape !== pnShape) {
        box.classList.remove('mv'); pnSig = h; box.innerHTML = h.replace(/\sid="[^"]*"/g, ''); pnShape = shape;
        pnFitCard(); void box.offsetWidth; box.classList.add('mv'); clearTimeout(pnRefit); pnRefit = setTimeout(pnFitCard, 2600);
      } else { pnSig = h; pnText(src, box); }
    }
    var A = src.querySelectorAll('canvas'), B = box.querySelectorAll('canvas');
    for (var i = 0; i < A.length && i < B.length; i++) try { if (B[i].width !== A[i].width) B[i].width = A[i].width; if (B[i].height !== A[i].height) B[i].height = A[i].height; B[i].getContext('2d').drawImage(A[i], 0, 0); } catch (e) { }
    return true;
  }
  var pnShape = '', pnZ = 1, pnRefit = 0;
  function pnText(a, b) {   /* same layout: copy only the words across, node by node */
    var x = d.createTreeWalker(a, 4), y = d.createTreeWalker(b, 4), p, q;
    while ((p = x.nextNode()) && (q = y.nextNode())) if (q.nodeValue !== p.nodeValue) {
      /* a ticking number never shrinks its box: Persian digits are not all one width, so a box that followed its number
         made the row beside it shake on every tick (Omid, Dec 20: «فریم به فریمش لرزش داره») */
      var e = q.parentNode, w0 = e && e.nodeType === 1 ? e.offsetWidth : 0;
      q.nodeValue = p.nodeValue;
      if (w0 && /[0-9۰-۹]/.test(p.nodeValue)) { var w1 = e.offsetWidth; if (w1 < w0) e.style.minWidth = w0 + 'px'; if (getComputedStyle(e).display === 'inline') e.style.display = 'inline-block'; }
    }
  }
  /* a row laid out for the wide screen (blocks, chips) wraps onto more lines here instead of shrinking the whole card */
  function pnWrap(w) {
    if (!w) return;
    Array.prototype.forEach.call(w.querySelectorAll('*'), function (e) {
      if (e.scrollWidth <= e.clientWidth + 2) return;
      var st = getComputedStyle(e);
      if (st.display.indexOf('flex') >= 0 && st.flexWrap === 'nowrap' && st.flexDirection.indexOf('row') === 0 && st.overflowX === 'visible') { e.style.flexWrap = 'wrap'; e.style.rowGap = '10px'; }
    });
  }
  function pnFitCard() {
    var c = $('pnCard').firstElementChild; if (!c) return;
    var w = c.querySelector('.cd-in') || c, z = 1; w.style.zoom = '';
    pnWrap(w);
    var all = Array.prototype.slice.call(w.querySelectorAll(':scope>*,:scope>*>*'));   /* two levels: deeper rows clip their own overflow */
    /* measured on screen, so the card's own zoom and the panel's are both counted */
    /* only flowing content counts: glows and badges placed absolutely sit outside on purpose; too wide rows were wrapped above */
    all = all.filter(function (e) { var p = getComputedStyle(e).position; return p !== 'absolute' && p !== 'fixed'; });
    var why = '';
    function over() {
      var r = c.getBoundingClientRect(), k;
      for (k = 0; k < all.length; k++) { var q = all[k].getBoundingClientRect(); if (!q.width && !q.height) continue; if (q.bottom > r.bottom + 1) { why = all[k].className || all[k].tagName; return true; } }
      return false;
    }
    var SAFE = PN && PN.classList.contains('safe'), zmin = SAFE ? 0.8 : 0.56, zmax = SAFE ? 1.2 : 1.6;
    while (over() && z > zmin) { z -= 0.04; w.style.zoom = z.toFixed(2); }
    /* on the phone frame text never gets smaller than readable: the last rows go instead (as on the big screen) */
    if (SAFE) { var rows = w.querySelectorAll('.lst>div,.an>div,.wl-row:not(.big),.net-tx,.sc2 li:nth-child(n+2)'), rk = rows.length - 1; while (over() && rk > 0) rows[rk--].style.display = 'none'; }
    /* and grows to fill the panel, so no empty band is left under it */
    if (z === 1) { while (!over() && z < zmax) { z += 0.04; w.style.zoom = z.toFixed(2); } if (over()) { z -= 0.04; w.style.zoom = z.toFixed(2); } }
    pnZ = z;
    if (/[?&]dbg=1/.test(location.search)) {   /* test only: the size the card got */
      var d = $('pnDbg') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'pnDbg' }));
      d.style.cssText = 'position:fixed;left:0;bottom:0;z-index:99;font:12px monospace;color:#0f0;background:#000;margin:0;padding:4px';
      d.textContent = 'z=' + z.toFixed(2) + ' n=' + all.length + ' stop=' + why;
    }
  }
  function pnAir(sc) {
    if (!PN) return; pnHead(sc); pnNoHead(false);
    var pg = $('pnPg'); pg.style.transition = 'none'; pg.style.width = '0'; void pg.offsetWidth; pg.style.transition = 'width ' + sc.dur + 's linear'; pg.style.width = '100%';
    clearInterval(pnCopy);
    if (sc.chart) { pnIdent(sc); pnNoHead(false); return; }   /* the indicator's readout comes in once its data is read (pnVerdict) */
    if (sc.url && pnPage(sc.url)) {
      pnIdent(sc); pnNoHead(false);
      var f = $('pnFrame'), t0 = Date.now();
      (function wait() {   /* on air only once it drew, and never with an error or a loading state */
        if (cur !== sc) return;
        if (!frameBad(f) && frameFull(f)) { pnFrameHead(sc); pnShow('f'); if (sc.scroll) pnScroll(sc.dur); every(function () { if (cur === sc && frameBad(f)) pnShow('i'); }, 1500); return; }
        if (Date.now() - t0 < 12000) setTimeout(wait, 500); else pnShow('i');
      })();
      return;
    }
    /* a card names itself (as on the big screen), so the panel's top stays empty and the card gets the room */
    if (pnCardCopy()) { pnNoHead(true); pnShow('c'); pnCopy = setInterval(pnCardCopy, 2000); SCI.push(pnCopy); }
    else { pnIdent(sc); pnNoHead(false); }
  }

  /* words arrive one by one, turning in from the depth */
  function kin(h) { return String(h).split(/(\s+)/).map(function (w, i) { return /^\s+$/.test(w) || !w ? w : '<span class="w" style="animation-delay:' + (0.25 + i * 0.035).toFixed(3) + 's">' + w + '</span>'; }).join(''); }
  function showCard(html) { card.innerHTML = html || ''; card.classList.toggle('on', !!html); fitCard(); setTimeout(fitCard, 700); setTimeout(fitCard, 2200); }
  function fitCard() {
    var c = card.firstElementChild; if (!c) return;
    var w = c.firstElementChild && c.firstElementChild.classList.contains('cd-in') ? c.firstElementChild : null;
    if (!w) { w = d.createElement('div'); w.className = 'cd-in'; while (c.firstChild) w.appendChild(c.firstChild); c.appendChild(w); }
    var z = 1; w.style.zoom = '';
    /* layout boxes only: the words' own entrance animations move them for a moment and must not count as overflow */
    function over() { var a = w.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.height > b.height + 2; }
    while (over() && z > 0.78) { z -= 0.04; w.style.zoom = z.toFixed(2); }
    var rows = w.querySelectorAll('.lst>div,.an>div,.wl-row:not(.big),.net-tx,.sc2 li:nth-child(n+2)'), k = rows.length - 1;   /* text never smaller than readable: the last rows go instead */
    while (over() && k > 0) rows[k--].style.display = 'none';
  }
  function prog(dur) {
    var i = $('tvProg'); i.style.transition = 'none'; i.style.width = '0'; void i.offsetWidth;
    i.style.transition = 'width ' + dur + 's linear'; i.style.width = '100%';
  }
  /* one word once on a screen (Omid, Dec 15: «۱۰ کلمه تکراری ... یه بار گفتی»): a label that the title already says goes */
  function twice(a, b) { a = String(a || ''); b = String(b || ''); return a.split(/[\s•:،]+/).some(function (w) { return w.length >= 4 && b.indexOf(w) >= 0; }); }
  function side(sc) {
    /* each word once on a screen (Omid, Dec 15): a page or chart is named at the top; a card names itself, so the top
       stays empty; the label beside «زنده» and the card's own small label go when they repeat what is already there */
    var c1 = card.firstElementChild, h2 = c1 && c1.querySelector('h2'), ht = h2 ? h2.textContent : '', pill = c1 && c1.querySelector('.cd-k');
    var top = sc.url ? sc.title || '' : '';
    if (top) try {   /* a page that names itself in its own heading needs no second name beside «زنده» */
      var fw = frame.contentWindow, H = frame.contentDocument.querySelectorAll('h1,h2');
      for (var hi = 0; hi < H.length && hi < 6; hi++) if (vis(H[hi], fw) && twice(top, H[hi].textContent)) { top = ''; break; }
    } catch (e) { }
    if (pill && (twice(pill.textContent, ht) || twice(pill.textContent, sc.kicker) || twice(pill.textContent, top))) pill.remove();
    var kk = sc.kicker && sc.kicker !== 'تلویزیون انتخاب' ? sc.kicker : '', pt = c1 && c1.querySelector('.cd-k') ? c1.querySelector('.cd-k').textContent : '';
    if (twice(kk, top) || twice(kk, ht) || twice(kk, pt)) kk = '';
    /* the top centre stays empty (Omid, Dec 15: «وسط کلا خالی»); the one name goes on the line of «زنده» */
    $('tvNowT').textContent = ''; $('tvNowS').textContent = top || kk;
    var c = $('tvCtx'); c.classList.remove('on');
    if (sc.ctx) setTimeout(function () { c.innerHTML = sc.ctx; c.classList.add('on'); }, 500);
    /* nothing may sit on top of anything else: the QR and the corner tiles appear only where the stage leaves room */
    var c0 = card.firstElementChild, wide = c0 && /\b(wide|quote|tall)\b/.test(c0.className), sideOnly = c0 && /\bside-only\b/.test(c0.className);
    $('tvQrBox').classList.add('off');
    $('tvDash').classList.add('off');
  }

  /* ---------- the scene queue ---------- */
  var QUEUE = [], timer = 0, lastChange = Date.now(), SCI = [];
  function every(f, ms) { var t = setInterval(f, ms); SCI.push(t); return t; }      /* a scene's own clocks stop with the scene */
  function later(f, ms) { var sc = cur; var t = setTimeout(function () { if (cur === sc) f(); }, ms); SCI.push(t); return t; }
  /* the control room (Omid, Dec 15: «مثل یک کارگردان حرفه‌ای»): a scene is made ready off air, behind the channel's own
     card; only once its data has arrived and drawn does its title card come, then the cut. A scene that fails the check
     is skipped; an error, an empty chart, a loading or retry state never reaches the air. */
  var BADTX = /نرسید|نرسیده|تلاش دوباره|دوباره امتحان|دوباره تلاش|درون قاب|در حال بارگذاری|در حال دریافت|پاسخ ندادند|خطا در |داده‌ای نیست|موجود نیست|\bLoading\b|\bRetry\b|\bError\b|Failed to/i;
  function vis(e, w) { if (!e) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; var cs = w.getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; }
  function frameBad(fr) {   /* something on the visible screen that must never be broadcast */
    var w, d; try { w = (fr || frame).contentWindow; d = (fr || frame).contentDocument; } catch (e) { return ''; }
    if (!d || !d.body) return '';
    var L = d.querySelectorAll('.ob-status:not([hidden]),.ob-err,.ob-wait,#ob-retry,.sw-note.s-framed');
    for (var i = 0; i < L.length; i++) if (vis(L[i], w) && (L[i].textContent || '').trim()) return 'el:' + (L[i].className || L[i].id);
    var tx = '', vh = w.innerHeight, E = d.body.querySelectorAll('h1,h2,h3,h4,p,b,strong,span,div,button,td,li');
    for (var j = 0; j < E.length && j < 3000; j++) {
      var e = E[j]; if (e.children.length > 2 || (e.children.length && e.querySelector('.pm-msg'))) continue; var r = e.getBoundingClientRect();   /* /market's hidden loading line sits inside a short legend: the line itself is judged on its own */
      if (r.bottom < 0 || r.top > vh || r.width < 2) continue; var t = e.textContent || ''; if (t.length < 200) tx += ' ' + t;
    }
    var m = tx.match(BADTX); return m ? 'tx:' + m[0] : '';
  }
  function frameFull(fr) {   /* something real drew: a picture, a chart, a table or enough words on the screen */
    var w, d; try { w = (fr || frame).contentWindow; d = (fr || frame).contentDocument; } catch (e) { return false; }
    if (!d || !d.body || d.readyState === 'loading') return false;
    var vh = w.innerHeight, C = d.querySelectorAll('canvas,svg,img,video,table');
    for (var i = 0; i < C.length; i++) { var r = C[i].getBoundingClientRect(); if (r.width * r.height > 60000 && r.bottom > 0 && r.top < vh && vis(C[i], w)) return true; }
    return (d.body.innerText || '').replace(/\s+/g, ' ').length > 400;
  }
  function frameOk(sc, ms) {   /* good for two checks in a row (a second apart), within ms; otherwise not this scene */
    return new Promise(function (res) {
      var t0 = Date.now(), good = 0;
      (function poll() {
        if (cur !== sc) return res(false);
        var ok = !frameBad() && frameFull(); good = ok ? good + 1 : 0;
        if (good >= 2) return res(true);
        if (Date.now() - t0 > ms) return res(false); setTimeout(poll, 500);
      })();
    });
  }
  var skips = 0;
  function ident() {   /* the channel's own card, while the next scene gets ready off air */
    var tc = $('tvTC'); $('tvTCK').textContent = 'زنده'; $('tvTCT').textContent = 'تلویزیون انتخاب'; $('tvTCD').textContent = 'بازار، خبر و اندیکاتورهای کانال؛ ۲۴ ساعته';
    tc.classList.add('id'); if (!tc.classList.contains('on')) { void tc.offsetWidth; tc.classList.add('on'); }
  }
  function play(sc) {
    SCI.forEach(function (t) { clearInterval(t); clearTimeout(t); }); SCI = []; clearMark();
    cur = sc; lastChange = Date.now(); theme();
    var tc = $('tvTC');
    hideFrame(); showCard(''); $('tvL3').classList.remove('on', 'mini'); $('tvNowT').textContent = ''; $('tvNowS').textContent = '';
    ident(); pnIdent(null);
    clearTimeout(timer); timer = setTimeout(next, sc.dur * 1000 + TC_MS + 60000);   /* only if the scene never went on air */
    Promise.resolve(sc.prep ? sc.prep(sc) : null).catch(function () { }).then(function () {
      if (cur !== sc) return;
      if (sc.bad) return false;
      if (!sc.url) return true;
      return preload(sc.url).then(function () { return sc.hold ? waitReady(sc, 20000) : 1; }).then(function (r) { return r ? frameOk(sc, sc.hold ? 6000 : 15000) : false; })
        .then(function (ok) { return ok && sc.ready ? Promise.resolve(sc.ready(sc)).catch(function () { return false; }) : ok; })
        .then(function (ok) {
          if (!ok || !sc.hold || !sc.id) return ok;
          return new Promise(function (r) { setTimeout(r, 1200); }).then(function () { if (chartLoud()) { loud(sc.id); return false; } return true; });
        });
    }).then(function (ok) {
      if (cur !== sc || ok === undefined) return;
      if (!ok) { if (++skips < 12) { clearTimeout(timer); next(); } else { skips = 0; clearTimeout(timer); QUEUE = []; next(); } return; }
      skips = 0;
      sting(sc.sting || sc.title, function () {
        if (cur !== sc) return;
        d.getElementById('tv').classList.toggle('red', !!sc.brk);
        /* the scene's own title card, long enough to read what it is about (Omid, Dec 15) */
        tc.classList.remove('id');
        $('tvTCK').textContent = sc.kicker && !twice(sc.kicker, sc.title) ? sc.kicker : 'تلویزیون انتخاب'; $('tvTCT').textContent = sc.title || ''; $('tvTCD').textContent = sc.desc || '';
        tc.classList.remove('on'); void tc.offsetWidth; tc.classList.add('on'); pnIdent(sc);
        setTimeout(function () {
          if (cur !== sc) return;
          if (sc.url && frameBad()) { clearTimeout(timer); next(); return; }   /* broke while its title was up: not on air */
          tc.classList.remove('on');
          clearTimeout(timer); timer = setTimeout(next, sc.dur * 1000);
          try { if (sc.set) sc.set(); else G.warp({}); } catch (e) { }
          if (sc.url) showFrame(sc.url, sc.mode); else hideFrame();
          var html = ''; try { html = sc.card ? sc.card(sc) : ''; } catch (e) { html = ''; }
          showCard(html);
          if (sc.live && card.firstElementChild) try { sc.live(card.firstElementChild); } catch (e) { }
          side(sc); prog(sc.dur); pnAir(sc);
          if (sc.brk) G.shake(1.4);
          if (sc.after) try { sc.after(sc); } catch (e) { }
          /* on air, the page is watched: the moment it shows an error or a retry it is cut away */
          if (sc.url) every(function () { if (cur === sc && frameBad()) { hideFrame(); clearTimeout(timer); next(); } }, 1500);
        }, sc.tcMs || TC_MS);
      });
    });
  }
  var TC_MS = 4600;
  /* the channel's QR: about once an hour, for a short while over the footer's corner, then it fades away (Omid, Dec 15) */
  var qrAt = Q.get('qr') === '1' ? 0 : Date.now() - 3600e3 + 5 * 60e3;
  function qrMoment() {
    if (Date.now() - qrAt < 3600e3) return; qrAt = Date.now();
    var q = $('tvTgq'); q.classList.add('on'); setTimeout(function () { q.classList.remove('on'); }, 40000);
  }
  var AT = Q.get('at'), PAGE = Q.get('page');   /* for checking one scene: ?at=<words of its title> or ?page=/path/ */
  /* ?audit=1: every page the channel can show is loaded off air and checked the same way; a table says which would air */
  function audit() {
    var L = TOURL.filter(function (p) { return !/^\/swap\//.test(p); }), R = [], i = 0;
    if (S && S.OBS) S.OBS.forEach(function (o) { if (L.indexOf(o.p) < 0) L.push(o.p); });
    var sc = { audit: 1 }; cur = sc; clearTimeout(timer);
    function row() { $('tvTCT').textContent = 'بررسی ' + fn(i, 0) + ' از ' + fn(L.length, 0); }
    (function one() {
      if (i >= L.length) {
        $('tvTC').classList.remove('on');
        showCard('<div class="cd wide"><div style="columns:2;font-size:13px;line-height:1.5;direction:ltr;text-align:left">' + R.map(function (r) { return '<div style="color:' + (r[1] ? '#34d399' : '#f87171') + '">' + esc(r[0]) + ' ' + esc(r[2]) + '</div>'; }).join('') + '</div></div>');
        return;
      }
      var p = L[i++]; row(); var ps = pageScene(p);
      preload(ps.url).then(function () { return frameOk(sc, 15000); }).then(function (ok) { R.push([p, ok, ok ? '' : (frameBad() || (frameFull() ? '' : 'empty'))]); one(); });
    })();
  }
  function next() {
    if (NEWV) { location.reload(); return; }
    if (Q.get('audit') === '1') { if (!cur) audit(); return; }
    qrMoment();
    if (PAGE && /^\/[a-z0-9\/-]*$/.test(PAGE)) { var pg = PAGE; PAGE = null; play(pageScene(pg)); return; }
    if (AT) { for (var g = 0; g < 300; g++) { if (!QUEUE.length) chapter(); var t = QUEUE[0]; if (t && ((t.title || '') + (t.sting || '')).indexOf(AT) >= 0) break; QUEUE.shift(); } AT = null; }
    if (!QUEUE.length) chapter();
    var sc = QUEUE.shift(); if (!sc) sc = quoteScene();
    for (var w = 0; w < QUEUE.length && w < 4; w++) if (QUEUE[w] && QUEUE[w].hold && QUEUE[w].sym && QUEUE[w].id) { indData(QUEUE[w].sym.s, QUEUE[w].tf, QUEUE[w].id); break; }
    play(sc);
  }
  function push(a) { Array.prototype.push.apply(QUEUE, a.filter(Boolean)); }
  function interrupt(a) { QUEUE = a.filter(Boolean).concat(QUEUE); clearTimeout(timer); next(); }

  /* ---------- 3D: the money-flow ring (labels drawn readable, flat, never moving through each other) ---------- */
  function setFlow() { G.flow({ coins: S ? S.flowData(D) : [], core: 'جریان پول ۲۴ ساعت' }); }
  function setGlobe() { G.globe({ nodes: S && S.X.chain && S.X.chain.nodes }); }
  function warp(c, sp) { G.warp(c ? { color: c, speed: sp || 14 } : { speed: sp || 14 }); }

  /* ---------- scenes ---------- */
  /* the site's own pages: data pages fill the screen flat (front), the rest float beside a short card */
  var FRONT = /^\/(heatmap|bubbles|money-flow|etf|whales|world|onchain|charts|liquidity|derivatives|calendar|market|battle)\b/;
  /* the swap, told in motion: one coin turns into another across networks, at today's prices. The real /swap page refuses
     to work inside a frame (for its users' safety), so it is never framed on air (Omid, Dec 15) */
  var SWP = [['ETH', 'USDT', 'اتریوم', 'تتر'], ['BNB', 'ETH', 'بی‌ان‌بی', 'اتریوم'], ['BTC', 'USDT', 'بیت‌کوین', 'تتر'], ['SOL', 'USDC', 'سولانا', 'یو‌اس‌دی‌سی'], ['XRP', 'BNB', 'ریپل', 'بی‌ان‌بی']];
  var SWNET = ['BNB Chain', 'Ethereum', 'Arbitrum', 'Polygon', 'Base', 'Optimism', 'Avalanche', 'Solana', 'Linea', 'zkSync'];
  function swPrice(c) { if (c === 'USDT' || c === 'USDC') return 1; var x = coin(c); return LIVE[c] ? LIVE[c].p : x && x.price; }
  function swapScene(k) {
    var P = SWP.filter(function (p) { return swPrice(p[0]) && swPrice(p[1]); });
    return { title: 'تبدیل رمزارز در چند ثانیه', kicker: k || 'در انتخاب', sting: 'سواپ انتخاب', desc: 'با کیف‌پول خودت، روی ۴۶ شبکه', dur: 34, bad: P.length < 2,
      set: function () { warp(0x34d399, 22); },
      card: function () {
        return '<div class="cd wide swp"><h2>' + kin('یک رمزارز، در چند ثانیه رمزارز دیگر') + '</h2>' +
          '<div class="swx"><div class="tok a"><i id="swA"></i><b id="swAn"></b><small id="swAf"></small></div>' +
          '<div class="swpath"><em></em><em></em><em></em><em></em><em></em><span id="swNet"></span></div>' +
          '<div class="tok b"><i id="swB"></i><b id="swBn"></b><small id="swBf"></small></div></div>' +
          '<div class="swf"><div><b>۴۶ شبکه</b><span>از بی‌ان‌بی چین و اتریوم تا آربیتروم</span></div><div><b>کیف‌پول خودت</b><span>دارایی‌ات پیش هیچ‌کس نمی‌ماند</span></div><div><b>کارمزد شفاف</b><span>پیش از امضا، روی همان صفحه</span></div></div>' +
          '<p class="note">قیمت‌ها تقریبی و لحظه‌ای</p></div>';
      },
      live: function (el) {
        var i = 0, n = 0;
        function show() {
          var p = P[i++ % P.length], a = swPrice(p[0]), b = swPrice(p[1]), amt = p[0] === 'BTC' ? 0.1 : p[0] === 'ETH' || p[0] === 'BNB' || p[0] === 'SOL' ? 1 : 1000;
          var box = el.querySelector('.swx'); box.classList.remove('go'); void box.offsetWidth;
          el.querySelector('#swA').textContent = p[0]; el.querySelector('#swAn').textContent = fn(amt, 4); el.querySelector('#swAf').textContent = p[2];
          el.querySelector('#swB').textContent = p[1]; el.querySelector('#swBn').textContent = px(amt * a / b); el.querySelector('#swBf').textContent = p[3];
          el.querySelector('#swNet').textContent = SWNET[n++ % SWNET.length];
          box.classList.add('go');
        }
        show(); every(show, 6500);
      } };
  }
  function pageScene(path, k, extra) {
    if (/^\/swap\//.test(path)) return swapScene(k);
    var p = PG[path] || [path, k || 'گشتی در انتخاب', '', 'more'];
    var u = path + (path.indexOf('#') >= 0 ? '' : (path.indexOf('?') >= 0 ? '&' : '?') + 'lang=fa');
    if (path.indexOf('#') >= 0) u = path.replace('#', '?lang=fa#');
    if (path === '/battle/') u = '/battle/?stream=1&lang=fa';
    var battle = path === '/battle/', front = true, facts = '', swap = /^\/swap\//.test(path);   /* every page full screen, readable; never a small floating page (Omid, Dec 15) */
    return Object.assign({ title: p[1], kicker: k || 'گشتی در انتخاب', desc: p[2], url: u, dur: battle ? 90 : front ? 48 : 52, mode: front ? 'front' : 'holoL',
      scroll: path.indexOf('#') < 0 && !battle && !swap && !/^\/(market|station|world|bubbles|heatmap|charts)\//.test(path), qr: 'https://' + SITE + path,
      fcss: swap ? '#sw-main>section:not(#sw-app),.sw-mob,.sw-mob-b,#sw-hist,#sw-rep,#sw-track{display:none!important}#sw-main{zoom:1.28;max-width:760px!important;margin:0 auto!important;padding-top:8px!important}.sw-hero{margin-bottom:6px!important}' : '',
      set: function () { warp(null, 16); },
      card: front ? null : function () { return '<div class="cd side-only">' + K(k || 'گشتی در انتخاب') + '<h2>' + kin(esc(p[1])) + '</h2><p>' + esc(p[2]) + '</p>' + (facts ? '<div class="gl facts">' + facts + '</div>' : '') + '</div>'; } }, extra || {});
  }
  function pageCtx(path) {
    var m = D.market || {}, g = m.global || {}, out = [];
    function F(t) { out.push('<div class="tv-fact">' + t + '</div>'); }
    if (/sectors|coins|#command/.test(path) && g.mcap) { F('ارزش کل بازار: <b>' + big(g.mcap) + ' دلار</b> <span class="' + cls(g.mcap_chg24) + '">' + pct(g.mcap_chg24) + '</span>'); F('دامیننس بیت‌کوین: <b>' + fn(g.btc_d, 1) + '٪</b>'); }
    if (/regime/.test(path) && D.regime && D.regime.now) { var r = D.regime.now; F('رژیم فعلی بیت‌کوین: <b>' + (REG[r.top] || r.top) + '</b>، ' + fn(r.days_in, 0) + ' روز'); }
    if (/news|today/.test(path)) news().slice(0, 2).forEach(function (n) { F(esc(n.tfa || n.title)); });
    if (/dashboard|#intel/.test(path) && D.score && D.score.coins) ['BTC', 'ETH', 'XRP'].forEach(function (c) { var s2 = D.score.coins[c]; if (s2) F(c + ': امتیاز <b>' + fn(s2.score, 0) + '</b> از ۱۰۰'); });
    return out.join('');
  }

  /* ---------- the chart: the real /market, one chart, one indicator, flat, exactly as its code draws ---------- */
  var VIEW = 0;
  function chartState(sym, tf, id) {
    return { layout: '1', sync: { sym: false, tf: false, cross: true, time: false, ind: false }, active: 0,
      charts: [{ sym: sym.s, tf: tf, type: 'candle', inds: [{ id: pid(id), p: {}, u: 'tv0' }], scale: { mode: 0, auto: 1 } }], look: chartLook() };
  }
  /* a theme with its own candles (cdl) paints the chart's background, grid and candles; the indicator itself is untouched.
     The rest is the chart's TradingView look (/market THEMES.tv), so nothing else on the chart changes */
  function chartLook() {
    var c = THI >= 0 && THEMES[THI].cdl; if (!c) return undefined;
    return { theme: 'tv', text: '#d1d4dc', ccol: '#9598a1', cdash: 3, wmcol: '#d1d4dc', line: '#2962ff', font: 3, fsize: 12, gs: 0, ga: 40,
      bg: c.bg, bg2: c.bg2, grid: c.grid, up: c.up, dn: c.dn, bu: c.up, bd: c.dn, wu: c.wu, wd: c.wd };
  }
  function shareUrl(sym, tf, id) {
    var st = chartState(sym, tf, id), o = { v: 1, l: '1', y: st.sync, c: st.charts, d: {} };
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'https://' + SITE + '/market/#s=j' + b;
  }
  function tvWin() { try { return frame.contentWindow; } catch (e) { return null; } }
  function tvCell() { var w = tvWin(); try { return w && w.__ekTV && w.__ekTV.cells()[0]; } catch (e) { return null; } }
  function waitCell(sc, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        if (cur !== sc) return res(null);
        var c = tvCell(); if (c && c.main && c.bars && c.bars.length > 30) return res(c);
        if (Date.now() - t0 > ms) return res(null); setTimeout(poll, 500);
      })();
    });
  }
  function cellReady(c) {
    if (!c || !c.main || !c.bars || c.bars.length < 60) return false;
    var r = c.series && c.series.tv0; return !!(r && r.pine && !r.pend);
  }
  function waitReady(sc, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        if (cur !== sc) return res(null);
        var c = tvCell(); if (cellReady(c)) return res(c);
        if (Date.now() - t0 > ms) return res(null); setTimeout(poll, 400);
      })();
    });
  }
  var TFSEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400 };
  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }
  function usable(tf, id, dt) {   /* data from the indicator's own run, and (except Mokri's structure lines) a signal that is not ancient */
    if (!dt || !dt.ok) return false;
    if (!(dt.sig.length || dt.segs.length || Object.keys(dt.lines || {}).length)) return false;
    return true;
  }
  function pickCombo(sc) {   /* the planned chart if it is good; otherwise the same timeframe's other indicator, then Bitcoin, then Eagle on 4h/1D */
    var C = [], seen = {};
    function add(sym, tf, id) { var k = sym.s + '|' + tf + '|' + id; if (sym && id && !seen[k]) { seen[k] = 1; C.push([sym, tf, id]); } }
    add(sc.sym, sc.tf, sc.id); for (var q = 0; q < 3; q++) add(sc.sym, sc.tf, poolNext(sc.tf));
    add(SYMS[0], sc.tf, sc.id); add(SYMS[0], sc.tf, poolNext(sc.tf));
    add(sc.sym, '4h', 'kurdistan-eagle-v2'); add(SYMS[0], '4h', 'kurdistan-eagle-v2'); add(SYMS[0], '1d', 'kurdistan-eagle-v2');
    var i = 0;
    return (function nx() {
      if (i >= C.length || cur !== sc) return Promise.resolve(false);
      var c = C[i++];
      return within(indData(c[0].s, c[1], c[2]), 9000).then(function (dt) {
        if (!usable(c[1], c[2], dt)) return nx();
        sc.sym = c[0]; sc.tf = c[1]; sc.id = c[2]; sc.title = c[0].n + '، ' + TFN[c[1]] + '، ' + iname(c[2]); return true;
      });
    })();
  }
  function ease(k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function zoomTo(c, from, to, ms) {
    var ts = c.chart.timeScale(), r0 = ts.getVisibleLogicalRange(); if (!r0) { try { ts.setVisibleLogicalRange({ from: from, to: to }); } catch (e) { } return Promise.resolve(); }
    var t0 = performance.now();
    return new Promise(function (res) {
      (function f(now) {
        var k = Math.min(1, (now - t0) / ms), e = ease(k);
        try { ts.setVisibleLogicalRange({ from: r0.from + (from - r0.from) * e, to: r0.to + (to - r0.to) * e }); } catch (er) { }
        if (k < 1) requestAnimationFrame(f); else res();
      })(t0);
    });
  }
  var MKCSS = '.tvmk-r{position:fixed;width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;border:4px solid #fbbf24;box-shadow:0 0 0 7px rgba(251,191,36,.22),0 0 46px #fbbf24;z-index:99999;pointer-events:none;animation:tvmkp 1.3s ease-in-out infinite}' +
    '@keyframes tvmkp{50%{transform:scale(1.22);box-shadow:0 0 0 14px rgba(251,191,36,.08),0 0 60px #fbbf24}}' +
    '.tvmk-c{position:fixed;z-index:99999;width:400px;direction:rtl;text-align:right;color:#fff;border-radius:18px;padding:16px 20px;font:700 18px/1.75 Vazirmatn,Tahoma,sans-serif;pointer-events:none;' +
    'background:linear-gradient(135deg,rgba(124,58,237,.96),rgba(14,165,233,.94));box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 2px rgba(255,255,255,.25);animation:tvmki .8s cubic-bezier(.2,.9,.2,1) both}' +
    '.tvmk-c.sell{background:linear-gradient(135deg,rgba(219,39,119,.96),rgba(234,88,12,.94))}.tvmk-c.info{background:linear-gradient(135deg,rgba(16,185,129,.95),rgba(14,165,233,.94))}' +
    '.tvmk-c b{display:block;font-size:26px;font-weight:900;line-height:1.35;margin-bottom:4px}.tvmk-c small{display:block;font-size:14px;opacity:.9;margin-top:6px}.tvmk-c i{font-style:normal;direction:ltr;unicode-bidi:isolate}' +
    '@keyframes tvmki{from{opacity:0;transform:translateY(24px) scale(.94)}}.pm-toast,.pm-toasts{display:none!important}';
  function mkcss() { var w = tvWin(), doc; try { doc = w.document; } catch (e) { return; } if (doc && doc.head && !doc.getElementById('tvmk-st')) { var st = doc.createElement('style'); st.id = 'tvmk-st'; st.textContent = MKCSS; doc.head.appendChild(st); } }
  function clearMark() { var w = tvWin(); try { if (w && w.document) w.document.querySelectorAll('.tvmk-r,.tvmk-c').forEach(function (e) { e.remove(); }); } catch (e) { } }
  /* a ring on the signal's candle and a small card beside it, drawn inside the chart's own page */
  function mark(c, i, price, html, kind) {
    var w = tvWin(), doc; try { doc = w.document; } catch (e) { return; } if (!doc || !doc.body) return;
    clearMark(); mkcss();
    var r = c.box.getBoundingClientRect(), x = null, y = null;
    try { x = c.chart.timeScale().logicalToCoordinate(i); y = price != null ? c.main.priceToCoordinate(price) : null; } catch (e) { }
    var cd = doc.createElement('div'); cd.className = 'tvmk-c ' + (kind || ''); cd.innerHTML = html;
    if (x != null && y != null) {
      var rg = doc.createElement('div'); rg.className = 'tvmk-r'; rg.style.left = (r.left + x) + 'px'; rg.style.top = (r.top + y) + 'px'; doc.body.appendChild(rg);
      var left = x > r.width * 0.5 ? r.left + x - 460 : r.left + x + 60;
      cd.style.left = Math.max(r.left + 12, Math.min(r.right - 420, left)) + 'px';
      cd.style.top = Math.max(r.top + 14, Math.min(r.bottom - 230, r.top + y - 90)) + 'px';
    } else { cd.style.left = (r.left + 24) + 'px'; cd.style.top = (r.top + 24) + 'px'; }
    doc.body.appendChild(cd);
  }
  function barAt(B, t) { var lo = 0, hi = B.length - 1, k = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (B[m].t <= t) { k = m; lo = m + 1; } else hi = m - 1; } return k; }
  /* the chart's own story: open on the recent candles, then glide to the indicator's last signal and explain it */
  function chartStory(sc) {
    waitReady(sc, 18000).then(function (c) {
      if (cur !== sc) return;
      if (!c) { clearTimeout(timer); next(); return; }   /* not ready: the next scene, never an empty chart or a loading line */
      mkcss(); try { c.chart.applyOptions({ layout: { fontSize: 15 } }); } catch (e) { }
      var n = c.bars.length; try { c.chart.timeScale().setVisibleLogicalRange({ from: n - 95, to: n + 6 }); } catch (e) { }
      indData(sc.sym.s, sc.tf, sc.id).then(function (dt) {
        later(function () { verdictBoth(sc, c, dt); }, 4000);
        later(function () {
          var B = c.bars, N = B.length, s0 = (dt.sig || [])[dt.sig.length - 1], i = s0 ? barAt(B, s0.t) : -1;
          if (s0 && i >= 0 && N - i <= 400) {
            var b = B[i], entry = okEntry(s0.entry, b), now = B[N - 1].c, ch = (now / entry - 1) * 100, buy = s0.side === 'buy', k = N - 1 - i;
            zoomTo(c, Math.max(0, i - 30), Math.min(N + 4, i + 12), 4500).then(function () {
              if (cur !== sc) return;
              mark(c, i, buy ? b.l : b.h, '<b>سیگنال ' + (buy ? 'خرید' : 'فروش') + ' ' + esc(iname(sc.id)) + '</b>' +
                'روی ' + esc(sc.sym.n) + '، تایم‌فریم ' + esc(TFN[sc.tf]) + (k ? '، ' + fn(k, 0) + ' کندل پیش' : '، همین کندل') + '.<br>' +
                'قیمت ورود: <i>' + px(entry) + '</i><br>از آن لحظه تا الان: <span style="font-weight:900">' + pct(ch) + '</span>' +
                '<small>خروجی کد خود اندیکاتور است؛ توصیهٔ مالی نیست.</small>', buy ? '' : 'sell');
              SND.cue('signal', buy);
              later(function () { clearMark(); zoomTo(c, N - 95, N + 6, 3200).then(function () { later(function () { lineStory(sc, c, true); }, 2500); }); }, 15000);
            });
          } else lineStory(sc, c, false);
        }, STREAM ? 15000 : 12000);
      });
    });
  }
  /* a trend line the indicator drew: where it starts, which way it runs, what it means (Omid, Dec 15:
     «وقتی یه ترند لاین داری نشون میدی نباید بگی از اینجا شروع شده ترند لاینه؟») */
  function lineAt(c) {
    var r = c.series && c.series.tv0, G = r && r.pine && r.pine.sc && r.pine.sc.G, B = c.bars, N = B.length, best = null, lo = Infinity, hi = -Infinity;
    for (var q = Math.max(0, N - 300); q < N; q++) { lo = Math.min(lo, B[q].l); hi = Math.max(hi, B[q].h); }
    var sp = hi - lo;   /* a line drawn in the indicator's own pane (an RSI, an oscillator) is not on the price: skip it */
    (G || []).forEach(function (l) {
      if (!l || !isFinite(l.x1) || !isFinite(l.x2) || !isFinite(l.y1) || !isFinite(l.y2) || l.x2 === l.x1) return;
      var a = l.x1 < l.x2 ? l : { x1: l.x2, y1: l.y2, x2: l.x1, y2: l.y1 }, i1 = barAt(B, a.x1), i2 = barAt(B, a.x2);
      if (i1 < 0 || N - i1 > 260 || i2 - i1 < 6) return;
      if (Math.abs(a.y2 - a.y1) / a.y1 < 0.002) return;   /* a flat level is not a trend line */
      if (a.y1 < lo - sp || a.y1 > hi + sp || a.y2 < lo - sp || a.y2 > hi + sp) return;
      var sc2 = i2 - i1 + (i2 > N - 40 ? 200 : 0);   /* long lines that still reach the recent candles first */
      if (!best || sc2 > best.s) best = { s: sc2, i1: i1, i2: i2, y1: a.y1, y2: a.y2 };
    });
    return best;
  }
  function lineStory(sc, c, after) {
    if (cur !== sc) return;
    var B = c.bars, N = B.length, L = lineAt(c), nm = esc(iname(sc.id));
    if (L) {
      var up = L.y2 > L.y1, slope = (L.y2 - L.y1) / Math.max(1, L.i2 - L.i1), lv = L.y1 + slope * (N - 1 - L.i1), now = B[N - 1].c, above = now >= lv, k = N - 1 - L.i1;
      zoomTo(c, Math.max(0, L.i1 - 12), N + 6, 4500).then(function () {
        if (cur !== sc) return;
        mark(c, L.i1, L.y1, '<b>خط روند از این‌جا شروع شده</b>' + nm + ' این خط ' + (up ? 'صعودی' : 'نزولی') + ' را ' + fn(k, 0) + ' کندل پیش، از ' + (up ? 'کف' : 'سقف') + ' <i>' + px(L.y1) + '</i> کشیده است.<br>' +
          'قیمت الان ' + (above ? 'بالای' : 'زیر') + ' خط است (خط حدود <i>' + px(lv) + '</i>)؛ ' +
          (up ? (above ? 'تا وقتی بالای آن بماند، روند صعودی سر پاست.' : 'شکستن خط صعودی یعنی ضعف خریدارها.') : (above ? 'عبور از خط نزولی یعنی فشار فروش کم شده.' : 'تا وقتی زیر آن بماند، فروشنده‌ها دست بالا را دارند.')) +
          '<small>خروجی کد خود اندیکاتور است؛ توصیهٔ مالی نیست.</small>', 'info');
        later(function () { clearMark(); zoomTo(c, N - 95, N + 6, 3200); }, 15000);
      });
    } else if (!after) {
      zoomTo(c, N - 60, N + 6, 4000).then(function () {
        if (cur !== sc) return;
        mark(c, N - 1, null, '<b>' + nm + '</b>روی ' + esc(sc.sym.n) + '، تایم‌فریم ' + esc(TFN[sc.tf]) + '. خط‌ها، ناحیه‌ها و رنگ کندل‌ها همان چیزی است که کد خود اندیکاتور روی این چارت کشیده است.<small>توصیهٔ مالی نیست.</small>', 'info');
        later(function () { clearMark(); zoomTo(c, N - 95, N + 6, 3200); }, 15000);
      });
    }
  }
  /* the viewer's conclusion (Omid, Dec 20: «باید طوری باشه نتیجه گیری کنه مخاطب»): one box that stays on the chart and
     sums up what this indicator's own output says right now: its last signal and how it has done since, where price
     sits against the trend line it drew, and the recent move. A reading of the code's output, not advice */
  /* the entry an indicator reports is a price only when it sits near its candle; an oscillator's value (an RSI of 33) is not */
  function okEntry(e, b) { return isFinite(e) && e > 0 && e > b.l * 0.8 && e < b.h * 1.25 ? +e : b.c; }
  function verdict(sc, c, dt) {
    var B = c.bars, N = B.length, now = B[N - 1].c, s = 0, why = [];
    var s0 = (dt.sig || [])[dt.sig.length - 1], i = s0 ? barAt(B, s0.t) : -1, SG = null, LN = null;
    if (s0 && i >= 0 && N - i <= 400) {
      var e = okEntry(s0.entry, B[i]), ch = (now / e - 1) * 100, buy = s0.side === 'buy', k = N - 1 - i;
      s += buy ? 1 : -1; if (Math.abs(ch) > 0.5) s += ch > 0 ? 0.5 : -0.5;
      why.push('آخرین سیگنال: <b class="' + (buy ? 'g' : 'r') + '">' + (buy ? 'خرید' : 'فروش') + '</b>، ' + (k ? fn(k, 0) + ' کندل پیش' : 'همین کندل') + '؛ از ورود تا الان <i>' + pct(ch) + '</i>');
      SG = { buy: buy, k: k, e: e, ch: ch, i: i };
    }
    var L = lineAt(c);
    if (L) {
      var up = L.y2 > L.y1, lv = L.y1 + (L.y2 - L.y1) / Math.max(1, L.i2 - L.i1) * (N - 1 - L.i1), above = now >= lv;
      s += above ? 1 : -1;
      why.push('قیمت ' + (above ? 'بالای' : 'زیر') + ' خط روند ' + (up ? 'صعودی' : 'نزولی') + ' اندیکاتور (حدود <i>' + px(lv) + '</i>)');
      LN = { up: up, above: above, lv: lv };
    }
    var m = N > 21 ? (now / B[N - 21].c - 1) * 100 : 0;
    if (N > 21) { if (Math.abs(m) > 1) s += m > 0 ? 0.5 : -0.5; why.push('۲۰ کندل اخیر: <i>' + pct(m) + '</i>'); }
    var v = s >= 1 ? 'up' : s <= -1 ? 'dn' : 'flat';
    return { v: v, w: v === 'up' ? '▲ تصویر صعودی' : v === 'dn' ? '▼ تصویر نزولی' : '◆ بلاتکلیف؛ منتظر تأیید', why: why.slice(0, 3), sg: SG, ln: LN, m: N > 21 ? m : null, now: now };
  }
  var VDCSS = '.tvvd{position:fixed;z-index:99998;direction:rtl;text-align:right;color:#fff;border-radius:16px;padding:12px 16px 10px;pointer-events:none;' +
    'font:700 16px/1.7 Vazirmatn,Tahoma,sans-serif;background:rgba(8,12,22,.9);box-shadow:0 18px 50px rgba(0,0,0,.5),0 0 0 2px var(--vc);animation:tvvdi .8s cubic-bezier(.2,.9,.2,1) both}' +
    '.tvvd.up{--vc:#10b981}.tvvd.dn{--vc:#f43f5e}.tvvd.flat{--vc:#94a3b8}' +
    '.tvvd small{display:block;font-size:13px;opacity:.75}.tvvd strong{display:block;font-size:26px;font-weight:900;line-height:1.3;color:var(--vc);margin:2px 0 4px}' +
    '.tvvd p{margin:0;font-size:15px;line-height:1.65}.tvvd i{font-style:normal;direction:ltr;unicode-bidi:isolate}.tvvd .g{color:#34d399}.tvvd .r{color:#fb7185}' +
    '.tvvd em{display:block;font-style:normal;font-size:12px;opacity:.6;margin-top:4px}@keyframes tvvdi{from{opacity:0;transform:translateY(-16px)}}';
  function showVerdict(w, cell, V, nm, phone) {
    var doc; try { doc = w.document; } catch (e) { return; } if (!doc || !doc.body || !cell || !cell.box) return;
    if (!doc.getElementById('tvvd-st')) { var st = doc.createElement('style'); st.id = 'tvvd-st'; st.textContent = VDCSS; doc.head.appendChild(st); }
    var o = doc.querySelector('.tvvd'); if (o) o.remove();
    var r = cell.box.getBoundingClientRect(), e = doc.createElement('div'); e.className = 'tvvd ' + V.v;
    e.innerHTML = '<small>جمع‌بندی ' + nm + '</small><strong>' + V.w + '</strong>' + V.why.map(function (x) { return '<p>' + x + '</p>'; }).join('') + '<em>برداشت از خروجی خود اندیکاتور؛ توصیهٔ مالی نیست.</em>';
    if (phone) { e.style.left = (r.left + 8) + 'px'; e.style.right = (doc.documentElement.clientWidth - r.right + 8) + 'px'; e.style.bottom = (doc.documentElement.clientHeight - r.bottom + 34) + 'px'; }
    else { e.style.left = (r.left + 16) + 'px'; e.style.top = (r.top + 84) + 'px'; e.style.maxWidth = '400px'; }   /* under the chart's legend rows */
    doc.body.appendChild(e);
  }
  function verdictBoth(sc, c, dt) {
    if (cur !== sc) return; var V = verdict(sc, c, dt), nm = esc(iname(sc.id));
    if (!V.why.length) return;
    showVerdict(tvWin(), c, V, nm, false);
    pnVerdict(sc, c, V);
  }
  /* the phone frame is too narrow for the chart page (its toolbar and the indicator's table cover the candles: Omid, Dec 20
     «این چیزی مفهم نیست»), so there the indicator is told in big words: the verdict, its reasons and a clean price line */
  function pnVerdict(sc, c, V) {
    if (!PN || cur !== sc) return;
    var B = c.bars, N = B.length, n0 = Math.max(0, N - 90), sg = V.sg, ln = V.ln, R = [];
    if (sg) { R.push(['آخرین سیگنال', '<b class="' + (sg.buy ? 'g' : 'r') + '">' + (sg.buy ? 'خرید' : 'فروش') + '</b>، ' + (sg.k ? fn(sg.k, 0) + ' کندل پیش' : 'همین کندل')]); R.push(['از ورود تا الان', '<b class="' + (sg.ch >= 0 ? 'g' : 'r') + '"><i>' + pct(sg.ch) + '</i></b>']); }
    if (ln) R.push(['خط روند ' + (ln.up ? 'صعودی' : 'نزولی'), 'قیمت ' + (ln.above ? '<b class="g">بالای خط</b>' : '<b class="r">زیر خط</b>')]);
    if (V.m != null) R.push(['۲۰ کندل اخیر', '<b class="' + (V.m >= 0 ? 'g' : 'r') + '"><i>' + pct(V.m) + '</i></b>']);
    var h = '<div class="cd pvd ' + V.v + '"><span class="cd-k">اندیکاتور کانال: ' + esc(iname(sc.id)) + '</span><h2>' + esc(sc.sym.n) + '، ' + esc(TFN[sc.tf]) + '</h2>' +
      '<div class="pvd-v">' + V.w + '</div><canvas class="pvd-c" width="720" height="260"></canvas>' +
      '<div class="pvd-r">' + R.map(function (r) { return '<div><small>' + r[0] + '</small><span>' + r[1] + '</span></div>'; }).join('') + '</div>' +
      '<p class="pvd-n">برداشت از خروجی خود اندیکاتور؛ توصیهٔ مالی نیست.</p></div>';
    var box = $('pnCard'); box.classList.remove('mv'); box.innerHTML = h; pnSig = ''; pnShape = '';
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height, lo = Infinity, hi = -Infinity;
    for (var k = n0; k < N; k++) { lo = Math.min(lo, B[k].l); hi = Math.max(hi, B[k].h); }
    if (ln) { lo = Math.min(lo, ln.lv); hi = Math.max(hi, ln.lv); }
    var pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var X = function (k) { return 10 + (k - n0) / Math.max(1, N - 1 - n0) * (W - 130); }, Y = function (p) { return H - 12 - (p - lo) / (hi - lo) * (H - 24); };
    var cu = V.v === 'up' ? '#10b981' : V.v === 'dn' ? '#f43f5e' : '#94a3b8', TC = THI >= 0 && THEMES[THI].cdl;
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (var q = 1; q < 4; q++) { g.beginPath(); g.moveTo(0, H * q / 4); g.lineTo(W, H * q / 4); g.stroke(); }
    var bw = Math.max(2, (W - 130) / Math.max(1, N - n0) * 0.62);
    for (k = n0; k < N; k++) { var b = B[k], up = b.c >= b.o, col = up ? (TC ? TC.up : '#22c55e') : (TC ? TC.dn : '#ef4444');
      g.strokeStyle = up ? (TC ? TC.wu : col) : (TC ? TC.wd : col); g.beginPath(); g.moveTo(X(k), Y(b.h)); g.lineTo(X(k), Y(b.l)); g.stroke();
      g.fillStyle = col; var y0 = Y(Math.max(b.o, b.c)), y1 = Y(Math.min(b.o, b.c)); g.fillRect(X(k) - bw / 2, y0, bw, Math.max(1.5, y1 - y0)); }
    if (ln) { g.setLineDash([10, 8]); g.strokeStyle = '#fbbf24'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, Y(ln.lv)); g.lineTo(W - 120, Y(ln.lv)); g.stroke(); g.setLineDash([]); }
    if (sg && sg.i >= n0) { var sx = X(sg.i), sy = Y(sg.e); g.fillStyle = sg.buy ? '#22c55e' : '#f43f5e'; g.beginPath(); g.arc(sx, sy, 11, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    var ly = Y(V.now); g.fillStyle = cu; g.fillRect(W - 116, ly - 20, 116, 40); g.fillStyle = '#fff'; g.font = '900 24px Vazirmatn,Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(px(V.now), W - 58, ly + 1);
    pnNoHead(true); pnFitCard(); void box.offsetWidth; box.classList.add('mv'); pnShow('c');
  }
  function chartScene(sym, tf, extra) {
    var ids = TFMAP[tf] || [IDS[0]], id = poolNext(tf) || ids[(CH + VIEW) % ids.length]; VIEW++;
    return Object.assign({ chart: 1, sym: sym, tf: tf, id: id, title: sym.n + '، ' + TFN[tf] + '، ' + iname(id), kicker: 'بازار زنده، اندیکاتور کانال', sting: 'بازار زنده', hold: 1,
      desc: 'دقیقاً همان‌طور که کد اندیکاتور رسم می‌کند', dur: 58, mode: 'front', qr: shareUrl(sym, tf, id), qrl: SITE + '/market',
      url: '/market/?mshell=0&lang=fa&tv=1&k=' + (VIEW % 9),
      set: function () { warp(0x8b5cf6, 10); },
      prep: function (sc) { return oursList().then(function () { return pickCombo(sc); }).then(function (ok) { if (!ok) sc.bad = 1; else window.__ekTVState = chartState(sc.sym, sc.tf, sc.id); }); },
      after: function (sc) { chartStory(sc); } }, extra || {});
  }

  /* ---------- cards: kinetic type over the 3D world ---------- */
  function K(t) { return '<span class="cd-k">' + esc(t) + '</span>'; }
  function cardHead() {
    var N = news().slice(0, 3), g = (D.market || {}).global || {}, f = (D.market || {}).fng, b = coin('BTC');
    var tiles = [];
    if (b) tiles.push(['بیت‌کوین', '$' + px(LIVE.BTC ? LIVE.BTC.p : b.price), pct(LIVE.BTC ? LIVE.BTC.c : b.chg24)]);
    if (g.mcap) tiles.push(['ارزش کل بازار', '$' + big(g.mcap), pct(g.mcap_chg24)]);
    if (g.btc_d) tiles.push(['دامیننس بیت‌کوین', fn(g.btc_d, 1) + '٪', '']);
    if (f) tiles.push(['ترس و طمع', fn(f.value, 0), FGN(f.value)]);   /* the only place on the channel that shows it (Omid, Dec 14) */
    var up = Date.parse((D.market || {}).updated_at); /* when the numbers were read, so nobody takes them for old ones (Omid, Dec 16) */
    return '<div class="cd wide">' + K(up ? 'به‌روز ' + fT.format(new Date(Math.min(up, Date.now()))) : 'سرخط بازار') + '<h2>' + kin('بازار در این ساعت') + '</h2><div class="big">' + tiles.map(function (t, i) { return '<div class="gl" style="animation-delay:' + (.4 + i * .15) + 's"><small>' + esc(t[0]) + '</small><b>' + esc(t[1]) + '</b><em class="' + (/^\u200e?\+/.test(t[2]) ? 'up' : /^\u200e?−/.test(t[2]) ? 'dn' : '') + '">' + esc(t[2]) + '</em></div>'; }).join('') + '</div>' +
      '<div class="lst">' + N.map(function (n, i) { return '<div class="gl" style="animation-delay:' + (1 + i * .25) + 's"><span class="tag">' + esc(CATN[n.category] || 'خبر') + '</span><span>' + esc(n.tfa || n.title) + ' <small>· ' + esc(n.source || '') + '، ' + ago(Date.parse(n.date) / 1000) + '</small></span></div>'; }).join('') + '</div></div>';
  }
  /* the last 24 hours of news by subject (Omid, Dec 14): institutions, law & government, on-chain, security, macro, markets */
  var KW = (function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = new RegExp('\\b(?:' + o[k] + ')\\b', 'i'); }); return r; })({
    etf_institutional: 'etfs?|funds?|institution\\w*|blackrock|fidelity|treasur\\w*|strategy|saylor|banks?|inflows?|outflows?|grayscale|msci|asset managers?',
    regulation: 'sec|cftc|laws?|bills?|regulat\\w*|courts?|congress|senate|government|bans?|banned|tax|taxes|taxation|policy|lawmakers?|sanctions?|legal\\w*|licen[cs]\\w*|clarity act|genius act|eu|mica|esma|fca|supervisors?|regulators?',
    onchain: 'on-?chain|whales?|miners?|mining|hash\\w*|wallets?|address\\w*|reserves?|supply|holders?|staking|stakers?|validators?|mempool|fees|dormant',
    security: 'hack\\w*|exploit\\w*|breach\\w*|scam\\w*|phish\\w*|stolen|steal\\w*|attack\\w*|vulnerab\\w*|drain\\w*|ransom\\w*|fraud\\w*|seiz\\w*|malware|leak\\w*',
    w_macro: 'inflation|fed|federal reserve|rates?|gdp|jobs?|employment|unemployment|econom\\w*|tariffs?|central banks?|ecb|yields?|dollar|cpi|pce|recession|treasur\\w*|bonds?',
    w_rates: 'inflation|fed|federal reserve|rates?|yields?|cpi|pce|bonds?|treasur\\w*|central banks?|ecb',
    w_stocks: 'stocks?|shares?|earnings|nasdaq|s&p|dow|index|trading', w_commod: 'gold|silver|oil|crude|commodit\\w*|copper|gas'
  });
  function digest() {
    var since = Date.now() - 864e5, G2 = {};
    /* the feeds' own categories are rough: a headline counts under a subject only when it is about it (same words as the
       YouTube digest on the stream server) */
    news().filter(function (x) { return Date.parse(x.date) >= since && (!KW[x.category] || KW[x.category].test(x.title || '')); }).forEach(function (x) { var c = CATN[x.category] || 'کریپتو'; (G2[c] = G2[c] || []).push(x); });
    return G2;
  }
  function cardDigest(cats) {
    var Gd = digest(), keys = cats.filter(function (c) { return Gd[c] && Gd[c].length; });
    return '<div class="cd wide">' + K('۲۴ ساعت گذشته در یک نگاه') + '<h2>' + kin(keys.join('، ') || 'خبرهای ۲۴ ساعت') + '</h2><div class="lst">' +
      keys.map(function (c, i) { var x = Gd[c][0]; return '<div class="gl" style="animation-delay:' + (.6 + i * .3) + 's"><span class="tag" style="background:var(--acc);color:#111">' + esc(c) + '، ' + fn(Gd[c].length, 0) + '</span><span>' + esc(x.tfa || x.title) + ' <small>· ' + esc(x.source || '') + '</small></span></div>'; }).join('') + '</div></div>';
  }
  function cardQuote(q) {
    q = q || pick(QUOTES);
    return '<div class="cd quote"><div class="qm">«</div><h2>' + kin(esc(q)) + '</h2><small>جملهٔ امروز برای ذهن معامله‌گر</small></div>';
  }
  function cardTalk(t) { return '<div class="cd">' + K('درک بازار') + '<h2>' + kin(esc(t[0])) + '</h2><p class="gl" style="padding:14px 18px;animation:rise .8s 1s both">' + esc(t[1]) + '</p><p class="note">این توضیح آموزشی است، نه توصیهٔ مالی.</p></div>'; }
  function cardScenario(sym) {
    var c = sym.c ? coin(sym.c) : null, q = sym.q && D.quotes && D.quotes.q && D.quotes.q[sym.q], f = (D.market || {}).fng, r = D.regime && D.regime.now, dv = D.derivatives, e = D.etf && D.etf.btc && D.etf.btc.last;
    var price = c ? (LIVE[sym.c] ? LIVE[sym.c].p : c.price) : q ? q.p : null;
    var bull = [], bear = [];
    if (c) {
      bull.push('بازگشت بالای سقف ۴۸ ساعت اخیر (' + px(c.hi48) + ') راه را برای ادامهٔ صعود باز می‌کند.');
      bear.push('از دست رفتن کف ۴۸ ساعت اخیر (' + px(c.lo48) + ') می‌تواند فروش‌ها را تندتر کند.');
      if (c.rsi != null) (c.rsi < 35 ? bull : c.rsi > 65 ? bear : bull).push('RSI روی ' + fn(c.rsi, 0) + (c.rsi < 35 ? '؛ ناحیهٔ اشباع فروش نزدیک است.' : c.rsi > 65 ? '؛ ناحیهٔ اشباع خرید نزدیک است.' : '؛ فضای حرکت در دو طرف هست.'));
      (c.trend === 'down' ? bear : bull).push('روند کوتاه‌مدت ' + (c.trend === 'down' ? 'نزولی' : 'صعودی') + ' است؛ میانگین ۲۰ روی ' + px(c.ema20) + '.');
    } else if (q) {
      var ch = q.pc ? (q.p / q.pc - 1) * 100 : 0;
      (ch >= 0 ? bull : bear).push('نسبت به بستهٔ قبلی ' + pct(ch) + '؛ ' + (ch >= 0 ? 'خریدارها دست بالا را دارند.' : 'فروشنده‌ها دست بالا را دارند.'));
      bull.push('هم‌نظری خرید اندیکاتورهای کانال در تایم‌های بالاتر، سناریوی صعودی را تقویت می‌کند.');
      bear.push('سیگنال‌های فروش هم‌زمان در چند تایم‌فریم، هشدار ادامهٔ افت است.');
    }
    var cn = S && S.X.chain_now && S.X.chain_now.btc;
    if (cn && sym.c === 'BTC' && cn.mvrv) (cn.mvrv < 1.2 ? bull : cn.mvrv > 2.8 ? bear : bull).push('MVRV روی ' + fn(cn.mvrv, 2) + (cn.mvrv < 1.2 ? '؛ دارندهٔ میانگین نزدیک بهای تمام‌شده است.' : cn.mvrv > 2.8 ? '؛ سود کاغذی بازار زیاد است.' : '.'));
    if (r && sym.c) (r.top === 'bear' ? bear : bull).push('مدل رژیم: بازار ' + fn(r.days_in, 0) + ' روز است در رژیم «' + (REG[r.top] || r.top) + '».');
    if (dv && dv.avg_funding != null && sym.c) (dv.avg_funding > 0.02 ? bear : bull).push('فاندینگ میانگین ' + fn(dv.avg_funding * 100, 3) + '٪؛ ' + (dv.avg_funding > 0.02 ? 'لانگ‌ها شلوغ‌اند.' : 'اهرم شلوغ نیست.'));
    if (e && sym.c === 'BTC') (e.t >= 0 ? bull : bear).push('آخرین روز ETFها: ' + (e.t > 0 ? '+' : '') + fn(e.t, 0) + ' میلیون دلار.');
    if (calNext) bear.push('رویداد مهم پیش رو: ' + evName(calNext) + '؛ نوسان اطراف انتشارش بالا می‌رود.');
    return '<div class="cd wide scn"><h2>' + kin(esc(sym.n) + (price ? '، ' + px(price) : '')) + '</h2><div class="sc2"><div class="gl bull" style="animation-delay:.6s"><h4 class="up">▲ سناریوی صعودی</h4><ul>' + bull.slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div class="gl bear" style="animation-delay:.9s"><h4 class="dn">▼ سناریوی نزولی</h4><ul>' + bear.slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div><p class="note">تصویری از شرایط همین لحظه؛ نه پیش‌بینی و نه توصیهٔ مالی.</p></div>';
  }
  function cardConsensus(sym) {
    var cells = [];
    TFS.forEach(function (tf) { (TFMAP[tf] || []).forEach(function (id) { var o = SIG[sym.s + '|' + tf + '|' + id]; if (o && o.side) cells.push({ tf: tf, id: id, o: o }); }); });
    var b = cells.filter(function (x) { return x.o.side === 'buy'; }).length, s2 = cells.length - b;
    var head = cells.length ? (b > s2 ? 'بیشتر سیگنال‌ها خریدند: ' + fn(b, 0) + ' در برابر ' + fn(s2, 0) : s2 > b ? 'بیشتر سیگنال‌ها فروش‌اند: ' + fn(s2, 0) + ' در برابر ' + fn(b, 0) : 'خرید و فروش برابرند؛ بازار هنوز تصمیم نگرفته') : 'جمع‌بندی تایم‌فریم‌ها';
    return '<div class="cd wide">' + K('جمع‌بندی ' + sym.n) + '<h2>' + kin(esc(head)) + '</h2><div class="cons">' +
      cells.slice(0, 8).map(function (x, j) { return '<div class="gl" style="animation-delay:' + (.5 + j * .1) + 's"><small>' + esc(TFN[x.tf]) + '</small><b>' + esc(iname(x.id)) + '</b><em class="' + (x.o.side === 'buy' ? 'up' : 'dn') + '">' + sideFa(x.o.side) + (x.o.t ? '، ' + ago(x.o.t) : '') + '</em></div>'; }).join('') +
      '</div><p class="note">آخرین سیگنال هر اندیکاتور روی تایم‌فریم خودش؛ توصیهٔ مالی نیست.</p></div>';
  }
  function cardPromo(p) { return '<div class="cd">' + K('در انتخاب') + '<h2>' + kin(esc(p[1])) + '</h2><p>' + kin(esc(p[2])) + '</p></div>'; }
  function cardBreaking(n) { return '<div class="cd brk">' + K('خبر فوری، ' + (CATN[n.category] || 'بازار')) + '<h2>' + kin(esc(n.tfa || n.title)) + '</h2><p class="note">' + esc(n.source || '') + '، ' + ago(Date.parse(n.date) / 1000) + '</p></div>'; }
  function cardCal(e) {
    var m = Math.max(0, Math.round((e.t - Date.now() / 1000) / 60));
    return '<div class="cd">' + K('تقویم اقتصادی') + '<h2>' + kin(esc(evName(e))) + '</h2><div class="count">' + (m ? fn(m, 0) + ' دقیقهٔ دیگر' : 'همین الان') + '</div><div class="big"><div class="gl"><small>پیش‌بینی</small><b class="ltr">' + esc(e.f || '—') + '</b></div><div class="gl"><small>قبلی</small><b class="ltr">' + esc(e.p || '—') + '</b></div><div class="gl"><small>اهمیت</small><b>' + (e.i === 'H' ? 'بالا' : 'متوسط') + '</b></div><div class="gl"><small>ارز</small><b>' + esc(e.c) + '</b></div></div><p>در این دقیقه‌ها نوسان بالا می‌رود؛ اهرم را کم کن و منتظر واکنش بازار بمان.</p></div>';
  }
  function cardMove(ch) { return '<div class="cd brk">' + K('حرکت تند بازار') + '<h2>' + kin('بیت‌کوین در ۱۵ دقیقه ' + (ch > 0 ? 'جهش کرد' : 'ریخت') + ': ' + pct(ch)) + '</h2><p>قیمت الان: <b>' + px(LIVE.BTC && LIVE.BTC.p) + '</b> دلار.</p></div>'; }
  function cardData(k, h, p) { return '<div class="cd side-only">' + K(k) + '<h2>' + kin(esc(h)) + '</h2>' + (p ? '<p class="gl" style="padding:12px 16px;animation:rise .8s 1.2s both">' + p + '</p>' : '') + '</div>'; }

  /* ---------- the academy ---------- */
  var ACA = null;
  function academy() { return ACA ? Promise.resolve(ACA) : J('/tv/academy.json?v=1').then(function (j) { ACA = j; return j; }, function () { return null; }); }
  function lessons() { var a = []; ((ACA && ACA.f) || []).forEach(function (f) { (f.L || []).forEach(function (l) { a.push({ f: f, l: l }); }); }); return a; }
  function lessonScenes() {
    var L = lessons(); if (!L.length) return [];
    var i = (+ls.get('tv_lesson') || 0) % L.length; ls.set('tv_lesson', String(i + 1));
    var x = L[i], url = '/academy/' + x.f.id + '/' + x.l.id + '/';
    /* one point at a time, large, long enough to read (Omid, Dec 15): the lesson's key points, then the common mistake */
    var pts = (x.l.k || []).slice(0, 4).map(function (k) { return { t: k }; });
    if ((x.l.mk || []).length) pts.push({ t: x.l.mk[0], mk: 1 });
    var thumb = x.l.v && /^[\w-]{11}$/.test(x.l.v) ? 'https://i.ytimg.com/vi/' + x.l.v + '/hqdefault.jpg' : '';
    var sc = { title: x.l.t, kicker: 'آکادمی، ' + x.f.t, sting: 'آکادمی انتخاب', desc: x.l.g || '', dur: 8 + pts.length * SLIDE / 1000,
      set: function () { G.warp({ color: 0x38bdf8, speed: 10 }); },
      card: function () {
        return '<div class="cd wide sld">' + K('آکادمی، ' + x.f.t) + '<h2>' + kin(esc(x.l.t)) + '</h2>' +
          '<div class="sl' + (thumb ? ' th' : '') + '">' + (thumb ? '<div class="sl-img gl"><img src="' + thumb + '" alt=""></div>' : '') + '<div class="sl-st">' +
          pts.map(function (q, j) { return '<div class="s gl' + (q.mk ? ' mk' : '') + '"><b class="sn">' + (q.mk ? '!' : fn(j + 1, 0)) + '</b><span>' + (q.mk ? '<em>اشتباه رایج</em>' : '') + esc(q.t) + '</span></div>'; }).join('') +
          '</div></div><div class="sl-dots">' + pts.map(function () { return '<i></i>'; }).join('') + '</div></div>';
      },
      live: function (el) { slides(el); } };
    return [sc];
  }
  var SLIDE = 9000;
  function slides(el) {   /* shows the card's points one by one, each for SLIDE ms */
    var S2 = el.querySelectorAll('.sl .s'), D2 = el.querySelectorAll('.sl-dots i'), i = 0; if (!S2.length) return;
    function show() { [].forEach.call(S2, function (e, j) { e.classList.toggle('on', j === i); }); [].forEach.call(D2, function (e, j) { e.classList.toggle('on', j <= i); }); }
    show(); every(function () { if (i < S2.length - 1) { i++; show(); } }, SLIDE);
  }
  function filmScene() {
    var F = lessons().filter(function (x) { return x.l.v && /^[\w-]{11}$/.test(x.l.v); }); if (!F.length) return null;
    var i = (+ls.get('tv_film') || 0) % F.length; ls.set('tv_film', String(i + 1));
    var x = F[i], url = '/academy/' + x.f.id + '/' + x.l.id + '/';
    return { title: 'فیلم: ' + x.l.t, kicker: 'فیلم‌های آموزشی انتخاب', sting: 'فیلم آموزشی', desc: 'فیلم این درس در آکادمی انتخاب است', dur: 30, qr: 'https://' + SITE + url,
      set: function () { G.warp({ color: 0xe11d2e, speed: 22 }); },
      card: function () { return '<div class="cd wide">' + K('فیلم آموزشی، ' + x.f.t) + '<div class="film"><div class="th"><img src="https://i.ytimg.com/vi/' + x.l.v + '/hqdefault.jpg" alt=""></div><div><h2>' + kin(esc(x.l.t)) + '</h2><p>' + esc(x.l.g || '') + '</p></div></div></div>'; } };
  }
  function quoteScene() { var q = pick(QUOTES); return { title: 'جملهٔ امروز', kicker: 'فضای من', desc: SND.credit || '', dur: 18, set: function () { G.warp({ color: 0xffb347, speed: 8 }); }, card: function () { return cardQuote(q); }, qr: 'https://' + SITE + '/me/', qrl: SITE + '/me' }; }
  var TK = Math.floor(Math.random() * TALK.length);
  function talkScene() { var t = TALK[TK++ % TALK.length]; return { title: t[0], kicker: 'درک بازار', desc: '', dur: 32, set: function () { G.warp({ color: 0xa78bfa, speed: 12 }); }, card: function () { return cardTalk(t); } }; }


  /* ---------- what is new on the site, on air (owner 2026-12-25, Omid Dabbaghchi Mokri): «همهٔ آپدیت‌های سایت برای این چند روزه
     در یوتیوب و لایو اینستا نیست». The list lives in /tv/new.json, so a new feature reaches the channel by adding one entry there:
       show  the site's own views that get the most airtime and care: 3D, Warp and Weft, Trend Life, ODM and his indicators
             (two every chapter, in turn)
       iran  short turns for Iranian viewers: gold and silver funds and the dollar in toman (one short scene a chapter)
       more  the rest of what is new, one a chapter
     An entry is either a page (p: '/journal/') or a live view of /market (v: { s, tf, type, ind, d3, cam, style, wdir, ev }).
     Pages and views are the real thing working with live data, in the channel's own frame; nothing of an indicator's code is
     shown, the chart draws it exactly as /market does. ---------- */
  /* the stream server can start with an empty browser profile: then every list starts from a point set by the clock, so a
     restart never replays the same first scenes */
  var SEED = Math.floor(Date.now() / 18e5);
  var NEWJ = null, NEWI = (function () { try { return JSON.parse(ls.get('tv_new') || 'null') || { show: SEED, iran: SEED, more: SEED }; } catch (e) { return { show: SEED, iran: SEED, more: SEED }; } })();
  function newLoad() { return J('/tv/new.json?t=' + Math.floor(Date.now() / 600e3), 12000).then(function (j) { if (j && typeof j === 'object') { NEWJ = j; (j.more || []).forEach(function (x) { if (x.p && !PG[x.p]) PG[x.p] = [x.p, x.t, x.d, 'more']; }); } }, function () { }); }
  newLoad(); setInterval(newLoad, 3600e3);
  function newNext(k) {
    var L = (NEWJ && NEWJ[k] || []).filter(function (x) { return x && (!x.until || Date.parse(x.until) > Date.now()); }); if (!L.length) return null;
    var i = (NEWI[k] | 0) % L.length; NEWI[k] = i + 1; ls.set('tv_new', JSON.stringify(NEWI)); return L[i];
  }
  function viewState(v) {
    var c = { sym: v.s, tf: v.tf, type: v.type || 'candle', inds: v.ind ? [{ id: pid(v.ind), p: {}, u: 'tv0' }] : [], scale: { mode: 0, auto: 1 } };
    var st = { layout: '1', sync: { sym: false, tf: false, cross: true, time: false, ind: false }, active: 0, charts: [c], look: chartLook() };
    if (v.ev) st.ev = { on: 1, imp: ['H', 'M'] };
    return st;
  }
  function viewCell(w) { try { var c = w.__ekTV && w.__ekTV.cells()[0]; return c && c.bars && c.bars.length > 30 ? c : null; } catch (e) { return null; } }
  function d3Open(w, v, sc) {   /* the 3D view of the same chart, opened inside the page as its own button does */
    var n = 0, t = setInterval(function () {
      if (cur !== sc || ++n > 80) { clearInterval(t); return; }
      var P = w.PRO, c = viewCell(w); if (!P || !c || c.bars.length < 60) return;
      clearInterval(t);
      function go() {
        if (!P.m3d || cur !== sc) return; P.m3d.open(c, v.mode || false);
        var doc = w.document, k = 0, CAMS = v.cams || ['turned', 'profile', 'front'];   /* the angles that read well on a TV frame (from above flattens it) */
        function chip(key) { var b = doc.querySelector('.m3d-chip[data-k="' + key + '"]'); if (b && !b.classList.contains('on')) b.click(); return !!b; }
        var sty = v.style || 'candles', k2 = 0, st = setInterval(function () { if (cur !== sc) return clearInterval(st); var s0 = null; try { s0 = P.m3d.state(); } catch (e) { } if ((s0 && s0.style === sty) || ++k2 > 40) { clearInterval(st); return; } chip(sty); }, 900); SCI.push(st);   /* every view names its look, so one scene's look never carries into the next */
        /* a slow tour of the angles: the scene draws only while the camera moves, so the stream server stays light */
        var cm = setInterval(function () { if (cur !== sc) return clearInterval(cm); chip(CAMS[k++ % CAMS.length]); }, v.every || 13000); SCI.push(cm);
      }
      if (P.m3d) go(); else { var s = w.document.createElement('script'); s.src = '/assets/pro/m3d.js?v=' + (P.M3D_V || 21); s.onload = go; w.document.head.appendChild(s); }
    }, 500);
  }
  function d3Ready(sc) {
    return new Promise(function (res) {
      var t0 = Date.now(), okAt = 0;
      (function poll() {
        if (cur !== sc) return res(false);
        var w = tvWin(), st = null; try { st = w && w.PRO && w.PRO.m3d && w.PRO.m3d.state(); } catch (e) { }
        var busy = true; try { var ld = w.document.querySelector('.m3d-load'); busy = !!(ld && ld.classList.contains('on')); } catch (e) { }
        var want = sc.d3mode === true ? 'many' : sc.d3mode || 'one';   /* the view asked for, drawn, and no loading bar or message over it */
        var good = st && !st.err && !busy && st.mode === want && ((st.q && st.q.build > 0) || st.labels > 0);
        if (!good) okAt = 0; else if (!okAt) okAt = Date.now(); else if (Date.now() - okAt > 4000) return setTimeout(function () { res(cur === sc); }, 1200);   /* calm for 4 s: a mode's own reading has started and ended */
        if (Date.now() - t0 > 45000) return res(false); setTimeout(poll, 600);
      })();
    });
  }
  var MONF = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' });
  function lastClose(sc) {   /* Iranian markets: the price and its day, so a closed market is never taken for a live price */
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        if (cur !== sc) return res(false);
        var c = viewCell(tvWin());
        if (c) { var b = c.bars[c.bars.length - 1] || {}, t = b.t || b.time, cl = b.c != null ? b.c : b.close; if (cl > 0 && t && Date.now() - (t > 1e12 ? t : t * 1000) > 12 * 864e5) return res(false);   /* a price older than 12 days is not news: the scene is skipped */
        if (cl > 0 && t) { var dd = MONF.format(new Date((t > 1e12 ? t : t * 1000))); sc.desc = 'آخرین قیمت: ' + px(cl) + ' تومان، ' + dd; sc.kicker = 'به تومان، قیمت ' + dd; return res(true);   /* the day shows on the phone too */ } }
        if (Date.now() - t0 > 20000) return res(false); setTimeout(poll, 600);
      })();
    });
  }
  function newScene(x, k) {
    if (!x) return null;
    if (x.p) return pageScene(x.p, x.k || 'تازه در انتخاب', { title: x.t, desc: x.d, dur: x.dur || 44 });
    var v = x.v || {}, iran = k === 'iran';
    return { title: x.t, kicker: x.k || (iran ? 'بازار ایران، به تومان' : 'بازار زنده'), sting: x.sting || x.t, desc: x.d || '', dur: x.dur || (iran ? 26 : v.d3 ? 64 : 56), mode: 'front',
      url: '/market/?mshell=0&lang=fa&tv=1&k=' + (++VIEW % 9), qr: 'https://' + SITE + '/market/', qrl: SITE + '/market', nopn: !!v.d3 && !v.pn,
      set: function () { warp(x.halo ? parseInt(x.halo, 16) : 0x8b5cf6, 10); },
      prep: function () { if (v.wdir != null) ls.set('ek_wdir', v.wdir ? '1' : '0'); window.__ekTVState = viewState(v); },
      d3mode: v.d3 ? v.mode || '' : null, fjs: v.d3 ? function (w, pn, sc) { if (!pn) d3Open(w, v, sc); } : null,
      ready: v.d3 ? d3Ready : iran ? lastClose : function (sc) { return new Promise(function (r) { setTimeout(function () { r(cur === sc && !!viewCell(tvWin())); }, 2500); }); } };
  }
  function showScenes(n) { var a = []; for (var i = 0; i < n; i++) a.push(newScene(newNext('show'), 'show')); return a; }
  function iranScene() { return newScene(newNext('iran'), 'iran'); }
  function moreScene() { return newScene(newNext('more'), 'more'); }

  /* ---------- Omid Dabbaghchi Mokri's own sayings, now and then over a page that is on air: quietly, never counted, never a
     scene of their own (owner 2026-12-25: «نقل قولها رو عددی نگو بلکه لا به لای لایو بدون اینکه اذیت کنه قرار بده») ---------- */
  var OQ = [], OQI = +ls.get('tv_q') || 0, oqAt = Date.now() - 4 * 60e3, OQGAP = 7 * 60e3, OQON = 14000;
  J('/data/quotes/fa.json', 20000).then(function (j) { OQ = (j && j.quotes || []).map(function (q) { return q && q.t; }).filter(function (t) { return t && t.length <= 170; }); if (!OQI) OQI = Math.floor(Math.random() * 997); }, function () { });
  function oqTick() {
    if (!OQ.length || !cur || !cur.url || cur.brk || Date.now() - oqAt < OQGAP || Date.now() - lastChange < 16000 || cur.dur * 1000 - (Date.now() - lastChange) < OQON + 6000) return;
    if ($('tvTC') && $('tvTC').classList.contains('on')) return;
    oqAt = Date.now(); var t = OQ[(OQI = OQI + 37) % OQ.length]; ls.set('tv_q', String(OQI));
    [$('tvQ'), $('pnQ')].forEach(function (el) { if (!el) return; el.querySelector('p').textContent = t; el.classList.add('on'); });
    var sc = cur; setTimeout(function () { [$('tvQ'), $('pnQ')].forEach(function (el) { if (el) el.classList.remove('on'); }); }, sc ? OQON : 0);
  }
  function oqInit() {
    var Q1 = d.createElement('div'); Q1.id = 'tvQ'; Q1.className = 'tv-q'; Q1.setAttribute('aria-hidden', 'true'); Q1.innerHTML = '<p></p><span>امید دباغچی مکری</span>';
    var tv = $('tv'); if (tv) tv.appendChild(Q1);
    var pb = $('pnBody'); if (pb) { var Q2 = d.createElement('div'); Q2.id = 'pnQ'; Q2.className = 'pn-q'; Q2.innerHTML = '<p></p><span>امید دباغچی مکری</span>'; pb.appendChild(Q2); }
    setInterval(oqTick, 5000);
  }

  /* ---------- the director: one chapter per market; rules choose the story ---------- */
  var CH = ls.get('tv_ch') != null ? +ls.get('tv_ch') || 0 : SEED, TOUR = ls.get('tv_tour') != null ? +ls.get('tv_tour') || 0 : SEED, PROMOI = ls.get('tv_promo') != null ? +ls.get('tv_promo') || 0 : SEED, SEEN = {}, OBSI = ls.get('tv_obs') != null ? +ls.get('tv_obs') || 0 : SEED, OCI = 0, EI = 0, FI = 0, WI = 0;
  var TOURL = PAGES.filter(function (p) { return !/^\/(market|battle|fear-greed)\/$/.test(p[0]); }).map(function (p) { return p[0]; });
  function fresh(path) { var t = SEEN[path]; return !t || Date.now() - t > 40 * 60e3; }
  function seen(path) { SEEN[path] = Date.now(); }
  function btcP() { return LIVE.BTC ? LIVE.BTC.p : (coin('BTC') || {}).price; }
  var HALO = [0x8b5cf6, 0x22d3ee, 0x34d399, 0xfbbf24, 0xf472b6];

  /* the observatory: its views in a fixed, logical order (value → holders → money → miners → cycle → leverage), each
     explained in one card over the turning Earth, then the view itself, live */
  function obsScenes() {
    /* one scene: the observatory's own live chart, full screen (its value tiles sit on top of it); what the measure
       means is said on its title card, held long enough to read. No half-empty card over an empty stage (Omid, Dec 15) */
    if (!S) return [];
    var i = OBSI++ % S.OBS.length, o = S.OBS[i], v = {}; ls.set('tv_obs', String(OBSI));
    try { v = o.f(D.etf, D) || {}; } catch (e) { }
    return [pageScene(o.p, 'رصدخانهٔ انتخاب', { dur: 50, title: o.t, sting: 'رصدخانه', desc: v.say || 'نمودار زندهٔ رصدخانه', tcMs: v.say ? 9000 : TC_MS })];
  }
  function netScene() {
    if (!S) return null;
    return { title: 'نگاهی به شبکهٔ بیت‌کوین', kicker: 'زنجیره، زنده', sting: 'شبکهٔ بیت‌کوین', desc: 'بلاک‌ها و انتقال‌های همین چند دقیقه', dur: 42, set: function () { warp(0x22d3ee, 22); },
      card: function () { return S.netCard(); }, live: function (el) { SCI.push(S.netLive(el, btcP())); }, qr: 'https://' + SITE + '/mempool/' };
  }
  function worldScenes() {
    if (!S || !window.WL) return [];
    var a = [{ title: 'جهان در همین لحظه', kicker: 'جهان زنده', sting: 'جهان زنده', desc: 'جمعیت، تولد، مرگ، بدهی آمریکا و هزینهٔ نظامی؛ ثانیه به ثانیه', dur: 42, set: setGlobe,
      card: function () { return S.world(); }, live: function (el) { SCI.push(S.worldLive(el)); } }];
    WI++;
    return a;
  }
  function onchainScenes() {
    if (!S) return [];
    var L = S.onchainItems(D), k = OCI++;
    var sc = k % 3 === 2 ? (function () { var h = S.analysisCard(); return h ? { title: 'تحلیل آنچین انتخاب', kicker: 'آنچین', sting: 'تحلیل آنچین', desc: 'رژیم بازار از دید داده‌های زنجیره', dur: 8 + 4 * SLIDE / 1000, set: function () { warp(0x34d399, 12); }, card: function () { return h; }, live: function (el) { slides(el); } } : null; })()
      : L.length ? (function () { var it = L[(k - Math.floor(k / 3)) % L.length]; return { title: 'خبر آنچین', kicker: 'آنچین', sting: 'خبر آنچین', desc: S.noEmoji(it.fa).split('\n')[0].slice(0, 120), dur: 8 + 4 * SLIDE / 1000, set: function () { warp(0x34d399, 12); }, card: function () { return S.onchainCard(it); }, live: function (el) { slides(el); } }; })() : null;
    return sc ? [sc].concat(k % 2 ? [pageScene('/onchain/', 'آنچین', { dur: 40, mode: 'front' })] : []) : [];
  }
  function whaleScene(e) {
    if (!S) return null; var h = S.whaleCard(e); if (!h) return null;
    return { title: 'رادار نهنگ‌ها', kicker: 'نهنگ‌ها', sting: 'نهنگ در حرکت', desc: 'از کجا به کجا؛ با برچسب‌های خود سایت', dur: 32, set: function () { warp(0x22d3ee, 20); },
      card: function () { return h; }, after: function () { SND.cue('whale'); }, qr: 'https://' + SITE + '/whales/' };
  }
  function flowScenes() {
    var f = FI++ % 2;
    return [{ title: 'جریان پول ۲۴ ساعت', kicker: 'جریان پول', sting: 'جریان پول', desc: 'ورود و خروج پول به هر ارز در ۲۴ ساعت؛ از داده‌های صفحهٔ جریان پول', dur: 30, set: setFlow },
      pageScene(f ? '/bubbles/' : '/money-flow/', 'جریان پول')];
  }
  function etfScenes() {
    if (!S) return [];
    var k = EI++;
    return [k % 2 ? { title: 'شرکت‌ها، صندوق‌ها و طلا', kicker: 'نهادها', sting: 'نهادها', desc: 'خزانهٔ بیت‌کوین و اتریوم شرکت‌ها، و طلا', dur: 36, set: function () { warp(0xfbbf24, 12); }, card: function () { return S.instCard(D.etf); } }
      : { title: 'ETFهای بیت‌کوین و اتریوم', kicker: 'نهادها', sting: 'ETF', desc: 'ورود و خروج روزانهٔ پول صندوق‌ها', dur: 36, set: function () { warp(0xfbbf24, 12); }, card: function () { return S.etfCard(D.etf); } },
      pageScene(k % 2 ? '/charts/treasuries/' : '/etf/', 'نهادها', { dur: 42 })];
  }
  function countScene() {
    if (!S || !S.nextEvents(D).length) return null;
    return { title: 'شمارش معکوس خبرهای مهم', kicker: 'تقویم اقتصادی', sting: 'شمارش معکوس', desc: 'خبرهای بزرگ اقتصادی پیش رو و واکنش دفعهٔ قبل بازار', dur: 28, set: function () { warp(0xf472b6, 16); },
      card: function () { return S.countCard(D); }, live: function (el) { SCI.push(S.countLive(el)); }, qr: 'https://' + SITE + '/calendar/' };
  }
  function story() {
    var m = D.market || {}, g = m.global || {}, dv = D.derivatives || {}, r = D.regime && D.regime.now, n = news().slice(0, 12), want = [];
    function W(p, why) { if (PG[p] && fresh(p)) want.push([p, why]); }
    if (g.mcap_chg24 <= -3) { W('/charts/liquidation-heatmap/', 'افت تند؛ اهرم‌ها کجا جمع شده‌اند؟'); W('/heatmap/', 'بازار در ۲۴ ساعت ' + pct(g.mcap_chg24) + ' تغییر کرده'); }
    if (g.mcap_chg24 >= 3) { W('/bubbles/', 'بازار ' + pct(g.mcap_chg24) + ' بالا رفته؛ کدام ارزها جلوترند؟'); }
    if (dv.avg_funding != null && Math.abs(dv.avg_funding) > 0.02) W('/derivatives/', 'فاندینگ غیرعادی؛ اهرم یک‌طرفه شده');
    if (r && r.next && r.next[r.top] < 0.85) W('/regime/', 'احتمال تغییر رژیم بازار بالا رفته');
    n.forEach(function (x) {
      if (x.category === 'etf_institutional') W('/etf/', 'خبر نهادها: ' + (x.tfa || x.title));
      else if (x.category === 'regulation') W('/reality/', 'خبر قانون‌گذاری: ' + (x.tfa || x.title));
      else if (x.category === 'onchain') W('/onchain/', 'خبر آنچین: ' + (x.tfa || x.title));
      else if (x.category === 'security') W('/safety/', 'خبر امنیتی: ' + (x.tfa || x.title));
    });
    W('/crypto-news/', 'آخرین خبرها و اثرشان روی بازار'); W('/#command', 'همهٔ عددهای مهم بازار');
    var w = want[0]; if (!w) return null; seen(w[0]);
    return pageScene(w[0], 'تحلیل لحظه‌ای', { desc: w[1] });
  }
  function tour() {   /* the whole site in turn; where it got to survives a reload (Omid, Dec 20: «خیلی چیزها رو از قلم انداخته») */
    for (var k = 0; k < TOURL.length; k++) { var p = TOURL[TOUR++ % TOURL.length]; ls.set('tv_tour', String(TOUR)); if (fresh(p)) { seen(p); return pageScene(p); } }
    return pageScene(TOURL[TOUR++ % TOURL.length]);
  }
  function tours(n) { var a = []; for (var k = 0; k < n; k++) a.push(tour()); return a; }
  function promo() { var p = PROMO[PROMOI++ % PROMO.length]; ls.set('tv_promo', String(PROMOI)); seen(p[0]); return [{ title: p[1], kicker: 'در انتخاب', desc: p[2], dur: 14, set: function () { warp(0x34d399, 30); }, card: function () { return cardPromo(p); }, qr: 'https://' + SITE + p[0].replace(/#.*$/, '/') }, pageScene(p[0], 'در انتخاب')]; }
  var DIG = [['نهادها', 'قانون و دولت', 'داده‌های زنجیره', 'امنیت و هک'], ['اقتصاد کلان', 'نرخ بهره و تورم', 'سهام', 'کالا و طلا', 'تجارت جهانی'], ['کریپتو', 'تکنیکال', 'نهادها', 'قانون و دولت']];
  function chapter() {
    var sym = SYMS[CH % SYMS.length], n = CH++, T = SLOTS[n % 2], A = []; ls.set('tv_ch', String(CH));
    A.push({ title: 'سرخط بازار', kicker: 'تلویزیون انتخاب', sting: 'سرخط بازار', desc: 'مهم‌ترین خبرها و عددهای این ساعت', dur: 34, set: setGlobe, card: cardHead, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' });
    A.push(chartScene(sym, T[0]));
    A = A.concat(obsScenes());
    A.push(netScene());
    A.push(chartScene(sym, T[1]));
    A = A.concat(n % 2 ? onchainScenes() : worldScenes());
    A.push(whaleScene()); if (n % 2 === 0) A.push(pageScene('/whales/', 'نهنگ‌ها', { dur: 40 }));
    A.push(chartScene(sym, T[2]));
    A.push(countScene());
    /* the dollar and the gold/silver funds: a passing mention, about once every three hours (owner 2026-12-25: «نه فقط اشاره کن»);
       otherwise that airtime goes to one more of the site's own scenes (3D, Warp and Weft, Trend Life, ODM) */
    var iranAt = +ls.get('tv_iran_at') || 0;
    /* by the clock too, since the server's browser may forget: only chapters that start in the first 95 minutes of each
       three-hour block, so about one passing mention every three hours */
    if (Date.now() - iranAt > 2 * 36e5 && (Date.now() / 6e4) % 180 < 95) { ls.set('tv_iran_at', String(Date.now())); A = A.concat(showScenes(1)); A.push(iranScene()); }
    else A = A.concat(showScenes(2));
    A = A.concat(n % 2 ? etfScenes() : flowScenes());
    A.push(talkScene());
    A.push(moreScene());
    A = A.concat(n % 2 ? [filmScene()] : lessonScenes());
    A.push(chartScene(sym, T[3]));
    A.push({ title: '۲۴ ساعت گذشته', kicker: 'خبرها به تفکیک موضوع', sting: '۲۴ ساعت در یک نگاه', desc: 'منابع خبری بین‌المللی، دسته‌بندی‌شده', dur: 34, set: function () { warp(0xf472b6, 12); }, card: function () { return cardDigest(DIG[n % DIG.length]); }, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' });
    A = A.concat(n % 3 === 0 ? obsScenes() : tours(2));
    A.push(pageScene(n % 2 ? '/bubbles/' : '/heatmap/', 'نمای کل بازار'));
    A = A.concat(n % 2 ? worldScenes() : onchainScenes());
    A.push(chartScene(sym, T[4]));
    A.push({ title: 'سناریوهای ' + sym.n, kicker: 'اگر این شود، آن می‌شود', sting: 'سناریوها', desc: 'تصویر صعودی و نزولی بر پایهٔ داده‌های همین لحظه', dur: 40, set: function () { warp(0x8b5cf6, 10); }, card: function () { return cardScenario(sym); } });
    A = A.concat(showScenes(1));
    A = A.concat(tours(1));
    A = A.concat(n % 3 === 2 ? [pageScene('/battle/', 'میدان نبرد', { desc: 'خریدارها در برابر فروشنده‌ها، زنده' })] : promo());
    A = A.concat(n % 2 ? flowScenes() : etfScenes());
    A.push({ title: 'جمع‌بندی ' + sym.n, kicker: 'هم‌نظری اندیکاتورها', sting: 'جمع‌بندی', desc: 'سیگنال‌های همهٔ تایم‌فریم‌ها کنار هم', dur: 30, set: function () { warp(0xfbbf24, 22); }, card: function () { return cardConsensus(sym); }, qr: 'https://' + SITE + '/indicators/', qrl: SITE + '/indicators',
      prep: function () { return Promise.all(TFS.map(function (tf) { return Promise.all((TFMAP[tf] || []).map(function (id) { return lastSig(sym.s, tf, id); })); })).catch(function () { }); } });
    A.push(story() || tour());
    A.forEach(function (sc) { if (sc && sc.hold && sc.sym) indData(sc.sym.s, sc.tf, sc.id); });
    push(A);
  }

  /* ---------- interrupts ---------- */
  var newsSeen = null, calDone = {}, moveAt = 0, whAt = 0;
  function checkNews() {
    var N = news(); if (!N.length) return;
    if (newsSeen === null) { newsSeen = {}; N.forEach(function (x) { newsSeen[x.id || x.url] = 1; }); return; }
    var fr = N.filter(function (x) { return !newsSeen[x.id || x.url] && Date.now() - Date.parse(x.date) < 30 * 60e3; });
    N.forEach(function (x) { newsSeen[x.id || x.url] = 1; });
    var top = fr.filter(function (x) { return x.category !== 'news'; })[0] || fr[0];
    if (!top || (cur && cur.brk)) return;
    SND.cue('news');
    interrupt([{ brk: 1, title: top.tfa || top.title, kicker: 'خبر فوری', sting: 'خبر فوری', desc: top.source || '', dur: 24, set: function () { warp(0xf472b6, 34); }, card: function () { return cardBreaking(top); }, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' },
      chartScene(SYMS[0], '15m', { title: 'واکنش بیت‌کوین به خبر', kicker: 'بعد از خبر' })]);
    alertChip('خبر فوری');
  }
  function checkCal() {
    var now = Date.now() / 1000;
    events().filter(function (e) { return e.i === 'H'; }).forEach(function (e) {
      var k = e.t + e.n;
      if (e.t - now < 12 * 60 && e.t - now > 60 && !calDone[k + 'a']) {
        calDone[k + 'a'] = 1;
        interrupt([countScene() || { title: evName(e), kicker: 'تقویم اقتصادی', sting: 'رویداد مهم اقتصادی', desc: 'کمتر از ۱۲ دقیقه تا انتشار', dur: 30, set: function () { warp(0x8b5cf6, 40); }, card: function () { return cardCal(e); } }, pageScene('/calendar/', 'تقویم اقتصادی', { dur: 45 })]);
      }
      if (now - e.t > 60 && now - e.t < 15 * 60 && !calDone[k + 'b']) {
        calDone[k + 'b'] = 1;
        interrupt([chartScene(SYMS[0], '1m', { title: 'واکنش بیت‌کوین به ' + evName(e), kicker: 'بعد از انتشار' })]);
      }
    });
  }
  function bigMove() {
    if (HIST.length < 10 || Date.now() - moveAt < 45 * 60e3 || !cur) return;
    var now = HIST[HIST.length - 1], old = HIST.filter(function (h) { return now[0] - h[0] >= 14 * 60e3; }).pop(); if (!old) return;
    var ch = (now[1] / old[1] - 1) * 100; if (Math.abs(ch) < 1.2) return;
    moveAt = Date.now();
    interrupt([{ brk: 1, title: 'بیت‌کوین ' + pct(ch) + ' در ۱۵ دقیقه', kicker: 'حرکت تند بازار', sting: 'حرکت تند', dur: 20, set: function () { warp(ch > 0 ? 0x34d399 : 0xf472b6, 40); }, card: function () { return cardMove(ch); } },
      chartScene(SYMS[0], '15m', { kicker: 'حرکت تند بازار' }), pageScene('/charts/liquidation-heatmap/', 'حرکت تند بازار', { dur: 45, mode: 'front' })]);
    alertChip('حرکت تند');
  }
  function checkWhale() {   /* a fresh labelled move of $50M or more: the whale cue and its card, at most every half hour */
    if (!S) return; var e = S.newWhale(); if (!e || Date.now() - whAt < 30 * 60e3 || !cur || cur.brk) return;
    whAt = Date.now(); var sc = whaleScene(e); if (!sc) return;
    sc.kicker = 'نهنگ تازه'; interrupt([sc]); alertChip('نهنگ در حرکت');
  }
  /* an alert takes the place of «now» at the top for a few seconds, so the two never overlap */
  function alertChip(t, cl) {
    var a = $('tvAlert'), e = d.createElement('div'); if (cl) e.className = cl; e.textContent = t;
    while (a.firstChild) a.removeChild(a.firstChild); a.appendChild(e); TV.classList.add('al');
    setTimeout(function () { if (e.parentNode) { e.remove(); } if (!a.firstChild) TV.classList.remove('al'); }, 12000);
  }

  /* ---------- sound: the hourly Persian bulletin, read by the site's own voice ---------- */
  var lastHour = -1;
  function bulletin() {
    var h = +new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', hour: 'numeric', hour12: false }).format(new Date()) % 24, mi = new Date().getUTCMinutes();
    if (h === lastHour || mi > 3 || !SND.on) return; lastHour = h;
    var b = LIVE.BTC, e = LIVE.ETH, q = (D.quotes && D.quotes.q) || {}, g = q.GOLD, ev = S && S.nextEvents(D)[0], bl = S && S.net.blocks()[0], T = [];
    T.push('ساعت ' + h + ' به وقت تهران؛ این‌جا تلویزیون انتخاب است.');
    if (b) T.push('بیت‌کوین ' + Math.round(b.p) + ' دلار؛ ' + (b.c >= 0 ? 'افزایش ' : 'کاهش ') + Math.abs(b.c).toFixed(1) + ' درصد در بیست و چهار ساعت.');
    if (e) T.push('اتریوم ' + Math.round(e.p) + ' دلار، ' + (e.c >= 0 ? 'افزایش ' : 'کاهش ') + Math.abs(e.c).toFixed(1) + ' درصد.');
    if (g && g.p) T.push('هر انس طلا ' + Math.round(g.p) + ' دلار.');
    if (bl && bl.t) T.push('آخرین بلاک بیت‌کوین ' + Math.max(1, Math.round((Date.now() / 1000 - bl.t) / 60)) + ' دقیقه پیش ساخته شد، با ' + bl.n + ' تراکنش.');
    if (ev) { var m = Math.round((ev.t - Date.now() / 1000) / 60); if (m > 0 && m < 360) T.push('خبر مهم بعدی: ' + evName(ev) + '؛ ' + (m < 90 ? m + ' دقیقهٔ دیگر.' : Math.round(m / 60) + ' ساعت دیگر.')); }
    T.push('این گزارش آموزشی است و توصیهٔ مالی نیست.');
    alertChip('گزارش ساعت ' + fn(h, 0), 'v');
    SND.speak(T.join(' '));
  }

  pnInit(); fit(); oqInit();

  /* ---------- start ---------- */
  (d.fonts && d.fonts.load ? Promise.all([d.fonts.load('900 40px Vazirmatn'), d.fonts.load('700 40px Vazirmatn')]).catch(function () { }) : Promise.resolve()).then(function () {
    return Promise.all([loadAll(), S ? S.load() : null]);
  }).then(function () {
    after(); return Promise.all([oursList(), academy()]);
  }).then(function () {
    binance(); setInterval(binance, 30000);
    setInterval(function () { checkNews(); checkCal(); }, 60000); checkNews();
    if (S) {
      S.net.on(function (b) { SND.cue('block'); alertChip('بلاک تازهٔ بیت‌کوین، ' + fn(b.n, 0) + ' تراکنش', 'b'); });
      var net = function () { S.net.poll(); setTimeout(S.net.watch, 4000); }; net(); setInterval(net, 20000);
      S.newWhale(); setInterval(checkWhale, 120000);
    }
    setInterval(bulletin, 30000);
    next();
  });
  /* if anything ever sticks, start fresh: a segment longer than ten minutes means the director stopped */
  setInterval(function () { if (Date.now() - lastChange > 10 * 60e3) location.reload(); }, 60000);
  /* the stream runs for days: reload now and then to free memory */
  if (STREAM) setTimeout(function () { location.reload(); }, 20 * 3600e3);
  /* a new version of the channel reaches the stream by itself: checked every 10 minutes, picked up between two scenes */
  var VER = null, NEWV = false;
  function verCheck() {
    fetch(DUAL ? '/tv/dual.html' : '/tv/index.html', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
      if (!t) return; var v = (t.match(/\/tv\/[a-z0-9]+\.(?:js|css)\?v=[0-9]+/g) || []).join('|'); if (!v) return;
      if (VER === null) VER = v; else if (v !== VER) NEWV = true;
    }).catch(function () { });
  }
  verCheck(); setInterval(verCheck, 10 * 60e3);
  window.TVDBG = { newj: function () { return NEWJ; }, newi: function () { return NEWI; }, oq: function () { oqAt = 0; oqTick(); }, next: next, queue: function () { return QUEUE; }, digest: digest, cur: function () { return cur; }, push: function (k) {
    var M = { show: function () { return showScenes(1); }, iran: function () { return [iranScene()]; }, more: function () { return [moreScene()]; }, chart: function () { return [chartScene(SYMS[0], '4h')] }, obs: obsScenes, net: function () { return [netScene()]; }, world: worldScenes, onchain: onchainScenes, whale: function () { return [whaleScene()]; }, flow: flowScenes, etf: etfScenes, count: function () { return [countScene()]; }, head: function () { return [{ title: 'سرخط', dur: 34, set: setGlobe, card: cardHead }]; }, lesson: lessonScenes, talk: function () { return [talkScene()]; }, quote: function () { return [quoteScene()]; } };
    QUEUE = (M[k] ? M[k]() : []).filter(Boolean).concat(QUEUE); next(); }, bulletin: function () { lastHour = -1; bulletin(); } };
})();
