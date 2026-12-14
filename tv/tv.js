/* entekhab.net/tv — «تلویزیون انتخاب»: a 24-hour channel made of the site itself.
   A rule-based director picks what to show next from the site's own data (news, calendar, fear & greed, regime,
   derivatives, ETF flows, the price) and walks through every section of the site: Coin_Kurd's own indicators on four
   charts, market pages, the academy, its films, quotes, scenarios and the site's tools.
   With ?stream=1 (the YouTube stream's own browser) the chart segments drive /market/ with its four-chart layout; for
   any other visitor they become cards, so nobody's saved /market/ workspace is ever touched. */
(function () {
  'use strict';
  var d = document, de = d.documentElement, Q = new URLSearchParams(location.search), STREAM = Q.get('stream') === '1';
  var $ = function (id) { return d.getElementById(id); };
  if (STREAM) de.classList.add('tv-stream');
  var SITE = 'entekhab.net', ORIGIN = location.origin;
  var SRV = 'https://77-216-236-152.sslip.io/v1/', API = 'https://sig.entekhab.net/v1/';

  /* ---------- what the channel shows ---------- */
  /* Coin_Kurd's own indicators, four on screen at a time (Omid, Dec 14) */
  var IDS = ['kurdistan-eagle-v2', 'kurdistani-mokri', 'kurdistan-omid-d-mokri', 'kurdistan-roj', 'kurdistan-eagle-pro', 'kurdistan-eagle-pro-md3po'];
  var TFS = ['1m', '5m', '1h', '4h', '1d'];
  var TFN = { '1m': '۱ دقیقه', '5m': '۵ دقیقه', '1h': '۱ ساعت', '4h': '۴ ساعت', '1d': 'روزانه' };
  /* forex on the site has daily reference rates only, too few candles for the indicators: gold, silver and the Nasdaq-100
     run on their perpetual futures, which trade around the clock */
  var SYMS = [
    { s: 'BTC', n: 'بیت‌کوین', c: 'BTC' }, { s: 'XAU_PERP', n: 'طلا (انس جهانی)', q: 'GOLD' }, { s: 'ETH', n: 'اتریوم', c: 'ETH' },
    { s: 'XRP', n: 'ریپل', c: 'XRP' }, { s: 'XAG_PERP', n: 'نقره (انس)', q: 'SILVER' }, { s: 'BNB', n: 'بی‌ان‌بی', c: 'BNB' },
    { s: 'QQQ_PERP', n: 'نزدک ۱۰۰', q: 'NDX' }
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
    ['/safety/', 'بررسی امنیت توکن', 'قبل از خرید یک توکن، امنیت قراردادش را بسنج.', 'tool'],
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
  function fit() { var s = Math.min(innerWidth / 1280, innerHeight / 720); TV.style.transform = 'scale(' + s + ')'; TV.style.left = ((innerWidth - 1280 * s) / 2) + 'px'; TV.style.top = ((innerHeight - 720 * s) / 2) + 'px'; }
  addEventListener('resize', fit); fit();

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var FA = new Intl.NumberFormat('fa-IR');
  function fn(x, dg) { if (x == null || !isFinite(x)) return '—'; return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: dg == null ? 2 : dg, minimumFractionDigits: 0 }).format(x); }
  function px(x) { if (x == null || !isFinite(x)) return '—'; var a = Math.abs(x); return fn(x, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 4); }
  function pct(x) { if (x == null || !isFinite(x)) return ''; return (x > 0 ? '+' : x < 0 ? '−' : '') + fn(Math.abs(x), 2) + '٪'; }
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
  function evName(e) { return (e.tr && e.tr.fa) || e.n; }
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
  function clock() { var n = new Date(); $('tvTime').textContent = fT.format(n); $('tvDate').textContent = fD.format(n) + ' • تهران'; }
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
    if (!n || n.t - now > 6 * 3600) { el.textContent = ''; return; }
    var m = Math.round((n.t - now) / 60);
    el.textContent = '⏱ ' + evName(n) + ' • ' + (m <= 0 ? 'همین الان' : m < 90 ? fn(m, 0) + ' دقیقهٔ دیگر' : fn(Math.round(m / 60), 0) + ' ساعت دیگر');
  }
  setInterval(calChip, 30000);

  /* ---------- small live dashboard tiles ---------- */
  var REG = { bull: 'صعودی', bear: 'نزولی', sideways: 'خنثی', high_vol: 'پرنوسان' };
  var FGN = function (v) { return v <= 20 ? 'ترس شدید' : v <= 40 ? 'ترس' : v < 60 ? 'خنثی' : v < 80 ? 'طمع' : 'طمع شدید'; };
  function dash() {
    var m = D.market || {}, f = m.fng, g = m.global || {}, r = D.regime && D.regime.now, sc = D.score && D.score.coins && D.score.coins.BTC, e = D.etf && D.etf.btc && D.etf.btc.last, dv = D.derivatives || {};
    var T = [];
    if (f) T.push(['ترس و طمع', fn(f.value, 0), FGN(f.value), f.value <= 40 ? 'dn' : f.value >= 60 ? 'up' : '']);
    if (sc) T.push(['امتیاز هوشمند BTC', fn(sc.score, 0) + '/۱۰۰', sc.score < 40 ? 'ضعیف' : sc.score < 60 ? 'متوسط' : 'قوی', sc.score < 40 ? 'dn' : sc.score >= 60 ? 'up' : '']);
    if (r) T.push(['رژیم بازار', REG[r.top] || r.top, fn(r.days_in, 0) + ' روز', r.top === 'bear' ? 'dn' : r.top === 'bull' ? 'up' : 'ex']);
    if (e) T.push(['جریان ETF بیت‌کوین', (e.t > 0 ? '+' : '') + fn(e.t, 0) + 'M$', 'آخرین روز', cls(e.t)]);
    if (g.btc_d) T.push(['دامیننس بیت‌کوین', fn(g.btc_d, 1) + '٪', 'ارزش کل ' + big(g.mcap) + '$', '']);
    if (dv.avg_funding != null) T.push(['فاندینگ میانگین', fn(dv.avg_funding * 100, 3) + '٪', 'اوپن اینترست ' + big(dv.total_oi_usd) + '$', cls(dv.avg_funding)]);
    $('tvDash').innerHTML = T.slice(0, 6).map(function (t) { return '<div><small>' + esc(t[0]) + '</small><b class="' + t[3] + '">' + esc(t[1]) + '</b><em>' + esc(t[2]) + '</em></div>'; }).join('');
  }

  /* ---------- QR to the same thing on the site ---------- */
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
      var ok = IDS.filter(function (id) { return have[id]; }); if (ok.length >= 4) IDS = ok;
      return L;
    }).catch(function () { var c = null; try { c = JSON.parse(ls.get('ek_ours_list')); } catch (e) { } if (c && c.list) { OURS = c; regList(c); } return c; });
  }
  function iname(id) { return INAME[id] || id.replace(/-/g, ' '); }
  var IND = {}, SIG = {};
  function indData(sym, tf, id) {   /* what the indicator's own code produced on Omid's server, nothing of the code itself */
    var k = sym + '|' + tf + '|' + id, c = IND[k]; if (c && Date.now() - c.at < 120e3) return c.p;
    var q = 'ind/' + id + '?s=' + encodeURIComponent(sym) + '&tf=' + tf;
    var p = J(SRV + q, 25000).then(null, function () { return J(API + q, 25000); }).then(function (j) {
      var s = (j && Array.isArray(j.signals) ? j.signals : []).filter(function (x) { return x && (x.side === 'buy' || x.side === 'sell'); }), l = s[s.length - 1];
      SIG[k] = { side: l ? l.side : null, t: l ? l.t : null, asOf: j && j.asOf, ok: true };
      return { lines: (j && j.lines) || {}, sig: s, ok: true };
    }, function () { SIG[k] = { ok: false }; return { lines: {}, sig: [], ok: false }; });
    IND[k] = { at: Date.now(), p: p }; return p;
  }
  function lastSig(sym, tf, id) { return indData(sym, tf, id).then(function () { return SIG[sym + '|' + tf + '|' + id]; }); }
  function sideFa(s) { return s === 'buy' ? 'خرید' : s === 'sell' ? 'فروش' : '—'; }

  /* candles for the 3D canyon: Binance spot or futures, the site's own store when those are away */
  var BARS = {};
  function bars(sym, tf) {
    var k = sym.s + '|' + tf, c = BARS[k]; if (c && Date.now() - c.at < 60e3) return c.p;
    var map = function (a) { return (a || []).map(function (r) { return { t: Math.round(r[0] / (r[0] > 1e11 ? 1000 : 1)), o: +r[1], h: +r[2], l: +r[3], c: +r[4] }; }).filter(function (b) { return isFinite(b.c); }); };
    var perp = /_PERP$/.test(sym.s), base = sym.s.replace(/_PERP$/, '');
    var u = perp ? 'https://fapi.binance.com/fapi/v1/klines?symbol=' + base + 'USDT&interval=' + tf + '&limit=90' : 'https://data-api.binance.vision/api/v3/klines?symbol=' + base + 'USDT&interval=' + tf + '&limit=90';
    var p = J(u, 12000).then(map).then(function (b) { if (b.length < 10) throw 0; return b; }).catch(function () {
      var tf2 = tf === '1d' ? '1d' : tf === '4h' ? '4h' : '1h', n = new Date(), m = function (dt) { return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0'); };
      var prev = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - 1, 1)), prev2 = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - 4, 1));
      var files = tf2 === '1d' ? [m(prev2), m(prev), m(n)] : [m(prev), m(n)];
      return Promise.all(files.map(function (f) { return J('/data/ohlc/' + sym.s + '/' + tf2 + '/' + f + '.json').catch(function () { return []; }); })).then(function (a) { return map([].concat.apply([], a)).slice(-90); });
    });
    BARS[k] = { at: Date.now(), p: p }; return p;
  }

  /* ---------- the stage ---------- */
  var G = window.TV3D || { candles: function () { }, city: function () { }, gauge: function () { }, flow: function () { }, orbit: function () { }, warp: function () { }, busy: function () { }, shake: function () { }, tint: function () { }, flash: function () { } };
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
    l3T = setTimeout(function () { l.classList.add('mini'); }, 12000);
  }
  function cleanFrame() {
    var w, doc; try { w = frame.contentWindow; doc = frame.contentDocument; } catch (e) { return; }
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
  frame.addEventListener('load', function () { cleanFrame(); if (cur && cur.scroll) autoScroll(cur.dur); });
  var lastUrl = '';
  function showFrame(url, mode) {
    clearInterval(scrollT);
    if (url !== lastUrl || url.indexOf('/market/') >= 0) { lastUrl = url; frame.src = url; }
    scr.className = 'tv-scr'; void scr.offsetWidth;
    setTimeout(function () { scr.className = 'tv-scr on ' + (mode || 'front'); }, 60);
    G.busy(mode === 'front');                               /* the 3D world behind a full screen needs few frames */
  }
  function hideFrame() {
    if (!scr.classList.contains('on')) return;
    scr.className = 'tv-scr'; G.busy(false);
    if (lastUrl) { var u = lastUrl; lastUrl = ''; setTimeout(function () { if (!lastUrl && frame.src.indexOf(u) >= 0) frame.src = 'about:blank'; }, 1700); }
  }
  /* words arrive one by one, turning in from the depth */
  function kin(h) { return String(h).split(/(\s+)/).map(function (w, i) { return /^\s+$/.test(w) || !w ? w : '<span class="w" style="animation-delay:' + (0.25 + i * 0.035).toFixed(3) + 's">' + w + '</span>'; }).join(''); }
  function showCard(html) { card.innerHTML = html || ''; card.classList.toggle('on', !!html); }
  function prog(dur) {
    var i = $('tvProg'); i.style.transition = 'none'; i.style.width = '0'; void i.offsetWidth;
    i.style.transition = 'width ' + dur + 's linear'; i.style.width = '100%';
  }
  function side(sc) {
    $('tvNowT').textContent = sc.title; $('tvNowS').textContent = sc.kicker && sc.kicker !== 'تلویزیون انتخاب' ? sc.kicker : '';
    var c = $('tvCtx'); c.classList.remove('on');
    if (sc.ctx) setTimeout(function () { c.innerHTML = sc.ctx; c.classList.add('on'); }, 500);
    var qb = $('tvQrBox'); if (sc.qr) { qr(sc.qr, sc.qrl); qb.classList.remove('off'); } else qb.classList.add('off');
    $('tvNext').textContent = (QUEUE[0] && QUEUE[0].title) || 'سرخط بازار';
    $('tvDash').classList.toggle('off', !!(sc.ctx || sc.card || sc.url));   /* the corner dashboard only over a clear stage */
  }

  /* ---------- the scene queue ---------- */
  var QUEUE = [], timer = 0, lastChange = Date.now();
  function play(sc) {
    cur = sc; lastChange = Date.now();
    sting(sc.sting || sc.title, function () {
      d.getElementById('tv').classList.toggle('red', !!sc.brk);
      Promise.resolve(sc.prep ? sc.prep(sc) : null).catch(function () { }).then(function () {
        try { if (sc.set) sc.set(); else G.warp({}); } catch (e) { }
        if (sc.url) showFrame(sc.url, sc.mode); else hideFrame();
        showCard(sc.card ? sc.card(sc) : '');
        lower(sc.kicker || 'تلویزیون انتخاب', sc.title, sc.desc);
        side(sc); prog(sc.dur);
        if (sc.brk) G.shake(1.4);
        if (sc.after) try { sc.after(sc); } catch (e) { }
      });
    });
    clearTimeout(timer); timer = setTimeout(next, sc.dur * 1000);
  }
  function next() {
    if (!QUEUE.length) chapter();
    var sc = QUEUE.shift(); if (!sc) sc = quoteScene();
    play(sc);
  }
  function push(a) { Array.prototype.push.apply(QUEUE, a.filter(Boolean)); }
  function interrupt(a) { QUEUE = a.filter(Boolean).concat(QUEUE); clearTimeout(timer); next(); }

  /* ---------- 3D acts built from the site's data ---------- */
  function setCity() {
    var L = ((D.market && D.market.coins) || []).filter(function (c) { return !/B$/.test(c.coin) || c.coin === 'BNB'; }).slice(0, 40).map(function (c) { return { s: c.coin, chg: c.chg24 }; });
    G.city({ coins: L });
  }
  function setGauge() { var f = (D.market || {}).fng; G.gauge({ value: f ? f.value : 50, name: f ? FGN(f.value) : '', hist: f && f.history ? f.history.map(function (h) { return h[1]; }) : [] }); }
  function setFlow() {
    var F = (D.mm_flow && D.mm_flow.f) || {}, L = Object.keys(F).map(function (c) { var x = F[c]['1d']; return x ? { s: c, v: x[0], t: (x[0] >= 0 ? '+' : '−') + (Math.abs(x[0]) / 1e6).toFixed(0) + 'M$' } : null; }).filter(Boolean)
      .sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }).slice(0, 10);
    G.flow({ coins: L, core: 'جریان پول ۲۴ ساعت' });
  }
  function setOrbit() {
    var g = (D.market || {}).global || {}, p = g.pct || {}, other = 100 - (g.btc_d || 0) - (g.eth_d || 0) - (g.stable_d || 0);
    G.orbit({ parts: [{ n: 'بیت‌کوین', v: g.btc_d || 54, c: 0xf7931a }, { n: 'اتریوم', v: g.eth_d || 10, c: 0x8b9cff }, { n: 'استیبل‌کوین‌ها', v: g.stable_d || 12, c: 0x26a17b }, { n: 'XRP', v: p.xrp || 2.5, c: 0x9ca3af }, { n: 'BNB', v: p.bnb || 3, c: 0xf3ba2f }, { n: 'سولانا', v: p.sol || 2, c: 0x14f195 }, { n: 'بقیه', v: Math.max(1, other - (p.xrp || 0) - (p.bnb || 0) - (p.sol || 0)), c: 0xa78bfa }] });
  }
  function setCandles(sym, tf, ids, title) {
    return Promise.all([bars(sym, tf)].concat(ids.map(function (id) { return indData(sym.s, tf, id); }))).then(function (r) {
      var B = r[0];
      var lanes = ids.map(function (id, j) {
        var dta = r[j + 1], sty = OSTY[id] || {};
        var lines = Object.keys(dta.lines || {}).slice(0, 6).map(function (k) { return { c: (sty[k] && /^#[0-9a-f]{6}$/i.test(sty[k].color)) ? sty[k].color : '#f7931a', v: dta.lines[k] }; });
        return { name: iname(id), lines: lines, sig: dta.sig };
      });
      G.candles({ bars: B, lanes: lanes, title: title });
    });
  }
  function act(kind, title, kicker, desc, dur, extra) {
    var f = { city: setCity, gauge: setGauge, flow: setFlow, orbit: setOrbit }[kind];
    return Object.assign({ title: title, kicker: kicker, desc: desc, dur: dur || 30, set: f }, extra || {});
  }

  /* ---------- scenes ---------- */
  function pageScene(path, k, extra) {
    var p = PG[path] || [path, path, '', 'more'];
    var u = path + (path.indexOf('#') >= 0 ? '' : (path.indexOf('?') >= 0 ? '&' : '?') + 'lang=fa');
    if (path.indexOf('#') >= 0) u = path.replace('#', '?lang=fa#');
    if (path === '/battle/') u = '/battle/?stream=1&lang=fa';
    var battle = path === '/battle/', facts = pageCtx(path);
    return Object.assign({ title: p[1], kicker: k || 'گشتی در انتخاب', desc: p[2], url: u, dur: battle ? 90 : 55, mode: battle ? 'front' : 'holoL',
      scroll: path.indexOf('#') < 0 && !battle && path !== '/market/' && path !== '/station/', qr: 'https://' + SITE + path,
      set: function () { G.warp({ color: 0x7c3aed, speed: 18 }); },
      card: battle ? null : function () { return '<div class="cd side-only">' + K(k || 'گشتی در انتخاب') + '<h2>' + kin(esc(p[1])) + '</h2><p>' + kin(esc(p[2])) + '</p><div class="gl" style="padding:10px 14px;animation:rise .8s 1.2s both">' + facts + '</div></div>'; } }, extra || {});
  }
  function pageCtx(path) {
    var m = D.market || {}, f = m.fng, g = m.global || {}, out = [];
    function F(t) { out.push('<div class="tv-fact">' + t + '</div>'); }
    if (/fear-greed|sentiment/.test(path) && f) F('شاخص ترس و طمع امروز: <b>' + fn(f.value, 0) + '</b> (' + FGN(f.value) + ')');
    if (/heatmap|bubbles|sectors|coins|#command/.test(path) && g.mcap) { F('ارزش کل بازار: <b>' + big(g.mcap) + ' دلار</b> <span class="' + cls(g.mcap_chg24) + '">' + pct(g.mcap_chg24) + '</span>'); F('دامیننس بیت‌کوین: <b>' + fn(g.btc_d, 1) + '٪</b>'); }
    if (/etf/.test(path) && D.etf && D.etf.btc && D.etf.btc.last) { var e = D.etf.btc.last; F('آخرین روز: <b class="' + cls(e.t) + '">' + (e.t > 0 ? '+' : '') + fn(e.t, 1) + ' میلیون دلار</b>'); if (D.etf.btc.w5) F('پنج روز اخیر: <b class="' + cls(D.etf.btc.w5.t) + '">' + fn(D.etf.btc.w5.t, 0) + ' میلیون دلار</b>'); }
    if (/derivatives|liquidation/.test(path) && D.derivatives) { var dv = D.derivatives; F('اوپن اینترست کل: <b>' + big(dv.total_oi_usd) + ' دلار</b>'); if (dv.regime_read && dv.regime_read.BTC && dv.regime_read.BTC.fa) F(esc(dv.regime_read.BTC.fa.split('.')[0]) + '.'); }
    if (/regime/.test(path) && D.regime && D.regime.now) { var r = D.regime.now; F('رژیم فعلی بیت‌کوین: <b>' + (REG[r.top] || r.top) + '</b>، ' + fn(r.days_in, 0) + ' روز'); }
    if (/calendar/.test(path) && calNext) F('رویداد مهم بعدی: <b>' + esc(evName(calNext)) + '</b>');
    if (/news|today/.test(path)) news().slice(0, 3).forEach(function (n) { F('• ' + esc(n.tfa || n.title)); });
    if (/dashboard|#intel/.test(path) && D.score && D.score.coins) ['BTC', 'ETH', 'XRP', 'BNB'].forEach(function (c) { var s = D.score.coins[c]; if (s) F(c + ': امتیاز <b>' + fn(s.score, 0) + '</b> از ۱۰۰'); });
    if (/money-flow/.test(path) && D.mm_flow && D.mm_flow.f) ['BTC', 'ETH', 'SOL'].forEach(function (c) { var x = D.mm_flow.f[c] && D.mm_flow.f[c]['1d']; if (x) F(c + ' در ۲۴ ساعت: <b class="' + cls(x[0]) + '">' + big(x[0]) + ' دلار</b>'); });
    F('روی سایت: <b class="ltr">' + SITE + esc(path.replace(/#.*$/, '')) + '</b>');
    return out.join('');
  }

  /* chart: first the 3D canyon (four lanes, four indicators, their lines and signals), then the real four charts of /market/ */
  var VIEW = 0;
  function chartIds() { var a = []; for (var j = 0; j < 4; j++) a.push(IDS[(VIEW * 4 + j) % IDS.length]); VIEW++; return a; }
  function chartState(sym, tf, ids) {
    return { layout: '4', sync: { sym: false, tf: false, cross: true, time: false, ind: false }, active: 0,
      charts: ids.map(function (id, j) { return { sym: sym.s, tf: tf, type: 'candle', inds: [{ id: pid(id), p: {}, u: 'tv' + j }], scale: { mode: 0, auto: 1 } }; }) };
  }
  function shareUrl(sym, tf, ids) {
    var st = chartState(sym, tf, ids), o = { v: 1, l: '4', y: st.sync, c: st.charts, d: {} };
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'https://' + SITE + '/market/#s=j' + b;
  }
  function chartScenes(sym, tf, extra) {
    var ids = chartIds(), qrU = shareUrl(sym, tf, ids);
    var ctx = '<h4>' + esc(sym.n) + ' • ' + esc(TFN[tf] || tf) + '</h4><div class="tvSigs">' + ids.map(function (id) { return '<div class="tv-row"><i class="dot" style="background:#555;color:#555"></i><span class="nm">' + esc(iname(id)) + '</span><span class="ag">…</span></div>'; }).join('') + '</div>' +
      '<div class="tv-tfs">' + TFS.map(function (t) { return '<span class="' + (t === tf ? 'cur' : '') + '">' + esc(TFN[t]) + '</span>'; }).join('') + '</div>';
    var base = { sym: sym, tf: tf, ids: ids, qr: qrU, qrl: SITE + '/market', ctx: ctx, after: function (sc) { setTimeout(function () { fillSigs(sc); }, 900); setTimeout(function () { fillSigs(sc); }, 20000); } };
    var a = Object.assign({}, base, { title: sym.n + ' • ' + TFN[tf], kicker: 'سینمای بازار • چهار اندیکاتور کانال', sting: sym.n + ' • ' + TFN[tf],
      desc: ids.map(iname).join(' • '), dur: STREAM ? 34 : 60, set: function () { setCandles(sym, tf, ids, sym.n + ' • ' + TFN[tf]); } }, extra || {});
    if (!STREAM) return [a];
    var b = Object.assign({}, base, { title: sym.n + ' • ' + TFN[tf] + ' • نمودار زنده', kicker: 'بازار زنده انتخاب', sting: 'نمودار زنده', desc: 'همان چهار اندیکاتور، دقیقاً همان‌طور که کدشان رسم می‌کند',
      dur: (extra && extra.dur2) || 116, mode: 'front', url: '/market/?mshell=0&lang=fa&tv=' + (VIEW % 9),
      set: function () { G.warp({ color: 0xf7931a, speed: 10 }); },
      prep: function () {
        return oursList().then(function () {
          var st = null; try { st = JSON.parse(ls.get('ek_pro')); } catch (e) { }
          st = Object.assign(st && typeof st === 'object' ? st : {}, chartState(sym, tf, ids));
          ls.set('ek_pro', JSON.stringify(st)); ls.set('ek_pro_at_cache', String(Date.now() + 864e5));
        });
      } });
    return [a, b];
  }
  function fillSigs(sc) {
    sc.ids.forEach(function (id, j) {
      lastSig(sc.sym.s, sc.tf, id).then(function (o) {
        if (cur !== sc || !o) return; var box = d.querySelector('#tvCtx .tvSigs'); if (!box) return; var row = box.children[j]; if (!row) return;
        var c = o.side === 'buy' ? '#22c55e' : o.side === 'sell' ? '#ef4444' : '#555';
        row.innerHTML = '<i class="dot" style="background:' + c + ';color:' + c + '"></i><span class="nm">' + esc(iname(id)) + '</span><span class="sg ' + (o.side === 'buy' ? 'up' : o.side === 'sell' ? 'dn' : '') + '">' + (o.ok ? sideFa(o.side) : 'در حال محاسبه') + '</span><span class="ag">' + (o.t ? ago(o.t) : '') + '</span>';
        var all = sc.ids.map(function (x) { return SIG[sc.sym.s + '|' + sc.tf + '|' + x]; }).filter(function (x) { return x && x.side; });
        if (all.length >= 2) {
          var b = all.filter(function (x) { return x.side === 'buy'; }).length, s = all.length - b, cons = box.parentNode.querySelector('.tv-cons');
          var txt = b > s ? 'هم‌نظری: <b class="up">' + fn(b, 0) + ' از ' + fn(all.length, 0) + ' خرید</b>' : s > b ? 'هم‌نظری: <b class="dn">' + fn(s, 0) + ' از ' + fn(all.length, 0) + ' فروش</b>' : 'اندیکاتورها <b class="ex">هم‌نظر نیستند</b>';
          if (!cons) { cons = d.createElement('div'); cons.className = 'tv-cons'; box.after(cons); }
          cons.innerHTML = txt;
        }
      });
    });
  }

  /* ---------- cards: kinetic type over the 3D world ---------- */
  function K(t) { return '<span class="cd-k">' + esc(t) + '</span>'; }
  function cardHead() {
    var N = news().slice(0, 3), g = (D.market || {}).global || {}, f = (D.market || {}).fng, b = coin('BTC');
    var tiles = [];
    if (b) tiles.push(['بیت‌کوین', '$' + px(LIVE.BTC ? LIVE.BTC.p : b.price), pct(LIVE.BTC ? LIVE.BTC.c : b.chg24)]);
    if (g.mcap) tiles.push(['ارزش کل بازار', '$' + big(g.mcap), pct(g.mcap_chg24)]);
    if (f) tiles.push(['ترس و طمع', fn(f.value, 0), FGN(f.value)]);
    if (g.btc_d) tiles.push(['دامیننس', fn(g.btc_d, 1) + '٪', '']);
    return '<div class="cd wide">' + K('سرخط بازار') + '<h2>' + kin('بازار در این ساعت') + '</h2><div class="big">' + tiles.map(function (t, i) { return '<div class="gl" style="animation-delay:' + (.4 + i * .15) + 's"><small>' + esc(t[0]) + '</small><b>' + esc(t[1]) + '</b><em class="' + (/^\+/.test(t[2]) ? 'up' : /^−/.test(t[2]) ? 'dn' : '') + '">' + esc(t[2]) + '</em></div>'; }).join('') + '</div>' +
      '<div class="lst">' + N.map(function (n, i) { return '<div class="gl" style="animation-delay:' + (1 + i * .25) + 's"><span class="tag">' + esc(CATN[n.category] || 'خبر') + '</span><span>' + esc(n.tfa || n.title) + ' <small>· ' + esc(n.source || '') + ' • ' + ago(Date.parse(n.date) / 1000) + '</small></span></div>'; }).join('') + '</div></div>';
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
    return '<div class="cd wide">' + K('۲۴ ساعت گذشته در یک نگاه') + '<h2>' + kin(keys.join(' • ') || 'خبرهای ۲۴ ساعت') + '</h2><div class="lst">' +
      keys.map(function (c, i) { var x = Gd[c][0]; return '<div class="gl" style="animation-delay:' + (.6 + i * .3) + 's"><span class="tag" style="background:var(--acc);color:#111">' + esc(c) + ' • ' + fn(Gd[c].length, 0) + '</span><span>' + esc(x.tfa || x.title) + ' <small>· ' + esc(x.source || '') + '</small></span></div>'; }).join('') + '</div></div>';
  }
  function cardQuote(q) {
    q = q || pick(QUOTES);
    return '<div class="cd quote"><div class="qm">«</div><h2>' + kin(esc(q)) + '</h2><small>جملهٔ امروز برای ذهن معامله‌گر • فضای من در ' + SITE + '/me</small></div>';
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
    if (f) (f.value <= 25 ? bull : f.value >= 75 ? bear : bull).push('ترس و طمع ' + fn(f.value, 0) + ' (' + FGN(f.value) + ')' + (f.value <= 25 ? '؛ ترس شدید در گذشته بارها نزدیک کف‌ها بوده.' : f.value >= 75 ? '؛ طمع شدید معمولاً نزدیک سقف‌هاست.' : '.'));
    if (r && sym.c) (r.top === 'bear' ? bear : bull).push('مدل رژیم: بازار ' + fn(r.days_in, 0) + ' روز است در رژیم «' + (REG[r.top] || r.top) + '».');
    if (dv && dv.avg_funding != null && sym.c) (dv.avg_funding > 0.02 ? bear : bull).push('فاندینگ میانگین ' + fn(dv.avg_funding * 100, 3) + '٪؛ ' + (dv.avg_funding > 0.02 ? 'لانگ‌ها شلوغ‌اند.' : 'اهرم شلوغ نیست.'));
    if (e && sym.c === 'BTC') (e.t >= 0 ? bull : bear).push('آخرین روز ETFها: ' + (e.t > 0 ? '+' : '') + fn(e.t, 0) + ' میلیون دلار.');
    if (calNext) bear.push('رویداد مهم پیش رو: ' + evName(calNext) + '؛ نوسان اطراف انتشارش بالا می‌رود.');
    return '<div class="cd wide">' + K('اگر این شود، آن می‌شود') + '<h2>' + kin(esc(sym.n) + (price ? ' • ' + px(price) : '')) + '</h2><div class="two"><div class="gl bull" style="animation-delay:.6s"><h4 class="up">▲ سناریوی صعودی</h4><ul>' + bull.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div class="gl bear" style="animation-delay:.9s"><h4 class="dn">▼ سناریوی نزولی</h4><ul>' + bear.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div><p class="note">تصویری از شرایط همین لحظه؛ نه پیش‌بینی و نه توصیهٔ مالی.</p></div>';
  }
  function cardConsensus(sym) {
    var rows = IDS.map(function (id, i) {
      return '<div class="l" style="animation-delay:' + (.4 + i * .1) + 's">' + esc(iname(id)) + '</div>' + TFS.map(function (tf, j) {
        var o = SIG[sym.s + '|' + tf + '|' + id]; return '<div style="animation-delay:' + (.4 + i * .1 + j * .05) + 's">' + (o && o.side ? '<b class="' + (o.side === 'buy' ? 'up' : 'dn') + '">' + sideFa(o.side) + '</b>' : '<span class="note">—</span>') + '</div>';
      }).join('');
    }).join('');
    var all = Object.keys(SIG).filter(function (k) { return k.indexOf(sym.s + '|') === 0 && SIG[k].side; }).map(function (k) { return SIG[k].side; });
    var b = all.filter(function (x) { return x === 'buy'; }).length, s = all.length - b;
    var head = all.length ? (b > s ? 'بیشتر اندیکاتورها در حالت خریدند: ' + fn(b, 0) + ' در برابر ' + fn(s, 0) : s > b ? 'بیشتر اندیکاتورها در حالت فروش‌اند: ' + fn(s, 0) + ' در برابر ' + fn(b, 0) : 'خرید و فروش برابرند؛ بازار هنوز تصمیم نگرفته') : 'جمع‌بندی تایم‌فریم‌ها';
    return '<div class="cd wide">' + K('جمع‌بندی ' + sym.n) + '<h2>' + kin(esc(head)) + '</h2><div class="tfgrid"><div class="h"></div>' + TFS.map(function (t) { return '<div class="h">' + esc(TFN[t]) + '</div>'; }).join('') + rows + '</div><p class="note">آخرین سیگنال هر اندیکاتور روی هر تایم‌فریم؛ هرچه هم‌نظری بیشتر، تصویر روشن‌تر. توصیهٔ مالی نیست.</p></div>';
  }
  function cardPromo(p) { return '<div class="cd">' + K('در انتخاب') + '<h2>' + kin(esc(p[1])) + '</h2><p>' + kin(esc(p[2])) + '</p><h3 class="ltr" style="animation:rise .8s 1.5s both">' + SITE + esc(p[0].replace(/#.*$/, '')) + '</h3></div>'; }
  function cardBreaking(n) { return '<div class="cd brk">' + K('خبر فوری • ' + (CATN[n.category] || 'بازار')) + '<h2>' + kin(esc(n.tfa || n.title)) + '</h2><p class="note">' + esc(n.source || '') + ' • ' + ago(Date.parse(n.date) / 1000) + '</p></div>'; }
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
    var sc = { title: x.l.t, kicker: 'آکادمی • ' + x.f.t, sting: 'آکادمی انتخاب', desc: x.l.g || '', dur: 42, qr: 'https://' + SITE + url,
      set: function () { G.warp({ color: 0x38bdf8, speed: 14 }); },
      card: function () {
        return '<div class="cd wide">' + K('آکادمی • ' + x.f.t + ' • درس ' + fn(i + 1, 0) + ' از ' + fn(L.length, 0)) + '<h2>' + kin(esc(x.l.t)) + '</h2>' + (x.l.g ? '<h3>' + esc(x.l.g) + '</h3>' : '') +
          '<div class="lst">' + (x.l.k || []).slice(0, 4).map(function (k, j) { return '<div class="gl" style="animation-delay:' + (1 + j * .5) + 's"><b class="n">' + fn(j + 1, 0) + '</b><span>' + esc(k) + '</span></div>'; }).join('') + '</div>' +
          ((x.l.mk || []).length ? '<p class="note">اشتباه رایج: ' + esc(x.l.mk[0]) + '</p>' : '') + '</div>';
      } };
    var pg = { title: x.l.t, kicker: 'آکادمی • متن کامل درس', desc: 'درس کامل روی سایت؛ کد QR را اسکن کن', url: url + '?lang=fa', mode: 'holoL', dur: 45, scroll: true, qr: sc.qr,
      set: function () { G.warp({ color: 0x38bdf8, speed: 10 }); },
      card: function () { return '<div class="cd side-only">' + K('آکادمی انتخاب') + '<h2>' + kin(esc(x.f.t)) + '</h2><p>' + esc(x.f.s || '') + '</p></div>'; } };
    return [sc, pg];
  }
  function filmScene() {
    var F = lessons().filter(function (x) { return x.l.v && /^[\w-]{11}$/.test(x.l.v); }); if (!F.length) return null;
    var i = (+ls.get('tv_film') || 0) % F.length; ls.set('tv_film', String(i + 1));
    var x = F[i], url = '/academy/' + x.f.id + '/' + x.l.id + '/';
    return { title: 'فیلم: ' + x.l.t, kicker: 'فیلم‌های آموزشی انتخاب', sting: 'فیلم آموزشی', desc: 'فیلم این درس روی سایت است؛ کد QR را اسکن کن.', dur: 30, qr: 'https://' + SITE + url,
      set: function () { G.warp({ color: 0xe11d2e, speed: 22 }); },
      card: function () { return '<div class="cd wide">' + K('فیلم آموزشی • ' + x.f.t) + '<div class="film"><div class="th"><img src="https://i.ytimg.com/vi/' + x.l.v + '/hqdefault.jpg" alt=""></div><div><h2>' + kin(esc(x.l.t)) + '</h2><p>' + esc(x.l.g || '') + '</p><h3>فیلمش اینجاست: <span class="ltr">' + SITE + esc(url) + '</span></h3></div></div></div>'; } };
  }
  function quoteScene() { var q = pick(QUOTES); return { title: 'جملهٔ امروز', kicker: 'فضای من', desc: '', dur: 18, set: function () { G.warp({ color: 0xffb347, speed: 8 }); }, card: function () { return cardQuote(q); }, qr: 'https://' + SITE + '/me/', qrl: SITE + '/me' }; }
  var TK = Math.floor(Math.random() * TALK.length);
  function talkScene() { var t = TALK[TK++ % TALK.length]; return { title: t[0], kicker: 'درک بازار', desc: '', dur: 32, set: function () { G.warp({ color: 0xa78bfa, speed: 12 }); }, card: function () { return cardTalk(t); } }; }

  /* ---------- the director: one chapter per market; rules choose the story ---------- */
  var CH = 0, TOUR = 0, PROMOI = 0, SEEN = {}, DATA_I = 0;
  var TOURL = PAGES.filter(function (p) { return p[0] !== '/market/' && p[0] !== '/battle/'; }).map(function (p) { return p[0]; });
  function fresh(path) { var t = SEEN[path]; return !t || Date.now() - t > 40 * 60e3; }
  function seen(path) { SEEN[path] = Date.now(); }
  /* the data acts: the site's numbers as 3D sets, each followed by its page on a floating screen */
  function dataAct() {
    var m = D.market || {}, f = m.fng, g = m.global || {};
    var L = [
      function () { return [act('city', 'نقشهٔ حرارتی بازار', 'شهر بازار', 'هر برج یک ارز؛ ارتفاع یعنی اندازهٔ حرکت، رنگ یعنی جهت', 30, { card: function () { return cardData('نقشهٔ حرارتی', 'ارزش کل بازار ' + big(g.mcap) + ' دلار', 'تغییر ۲۴ ساعت: <b class="' + cls(g.mcap_chg24) + '">' + pct(g.mcap_chg24) + '</b>'); }, qr: 'https://' + SITE + '/heatmap/' }), pageScene('/heatmap/')]; },
      function () { return [act('gauge', 'شاخص ترس و طمع: ' + (f ? fn(f.value, 0) : '—'), 'دماسنج احساسات', f ? FGN(f.value) : '', 26, { qr: 'https://' + SITE + '/fear-greed/' }), pageScene('/fear-greed/')]; },
      function () { return [act('flow', 'جریان پول بازار', 'رودخانهٔ پول', 'سبز یعنی ورود پول، قرمز یعنی خروج؛ سرعت ذره‌ها یعنی حجم', 28, { qr: 'https://' + SITE + '/money-flow/' }), pageScene('/money-flow/')]; },
      function () { return [act('orbit', 'دامیننس: بیت‌کوین ' + fn(g.btc_d, 1) + '٪', 'منظومهٔ بازار', 'سهم هر ارز از کل بازار، به اندازهٔ هر سیاره', 26, { qr: 'https://' + SITE + '/dashboard/' }), pageScene('/dashboard/')]; }
    ];
    return L[DATA_I++ % L.length]();
  }
  function story() {
    var m = D.market || {}, f = m.fng, g = m.global || {}, dv = D.derivatives || {}, r = D.regime && D.regime.now, n = news().slice(0, 12), want = [];
    function W(p, why) { if (PG[p] && fresh(p)) want.push([p, why]); }
    if (g.mcap_chg24 <= -3) { W('/charts/liquidation-heatmap/', 'افت تند؛ اهرم‌ها کجا جمع شده‌اند؟'); W('/heatmap/', 'بازار در ۲۴ ساعت ' + pct(g.mcap_chg24) + ' تغییر کرده'); }
    if (g.mcap_chg24 >= 3) { W('/bubbles/', 'بازار ' + pct(g.mcap_chg24) + ' بالا رفته؛ کدام ارزها جلوترند؟'); }
    if (f && f.value <= 20) W('/whales/', 'در ترس شدید نهنگ‌ها چه می‌کنند؟');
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
  function tour() {
    for (var k = 0; k < TOURL.length; k++) { var p = TOURL[TOUR++ % TOURL.length]; if (fresh(p)) { seen(p); return pageScene(p); } }
    return pageScene(TOURL[TOUR++ % TOURL.length]);
  }
  function promo() { var p = PROMO[PROMOI++ % PROMO.length]; seen(p[0]); return [{ title: p[1], kicker: 'در انتخاب', desc: p[2], dur: 14, set: function () { G.warp({ color: 0x22c55e, speed: 30 }); }, card: function () { return cardPromo(p); }, qr: 'https://' + SITE + p[0].replace(/#.*$/, '/') }, pageScene(p[0], 'در انتخاب')]; }
  var DIG = [['نهادها', 'قانون و دولت', 'داده‌های زنجیره', 'امنیت و هک'], ['اقتصاد کلان', 'نرخ بهره و تورم', 'سهام', 'کالا و طلا', 'تجارت جهانی'], ['کریپتو', 'تکنیکال', 'نهادها', 'قانون و دولت']];
  function chapter() {
    var sym = SYMS[CH % SYMS.length], n = CH++;
    var tfs = TFS.slice(); if (n % 2) tfs.reverse();               /* every other chapter goes from the day down to the minute */
    var A = [];
    A.push({ title: 'سرخط بازار', kicker: 'تلویزیون انتخاب', sting: 'سرخط بازار', desc: 'مهم‌ترین خبرها و عددهای این ساعت', dur: 34, set: setCity, card: cardHead, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' });
    A = A.concat(chartScenes(sym, tfs[0]));
    A = A.concat(dataAct());
    A = A.concat(chartScenes(sym, tfs[1]));
    A.push(talkScene());
    A = A.concat(n % 2 ? [filmScene()] : lessonScenes());
    A.push({ title: '۲۴ ساعت گذشته', kicker: 'خبرها به تفکیک موضوع', sting: '۲۴ ساعت در یک نگاه', desc: 'منابع خبری بین‌المللی، دسته‌بندی‌شده', dur: 34, set: setOrbit, card: function () { return cardDigest(DIG[n % DIG.length]); }, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' });
    A = A.concat(chartScenes(sym, tfs[2]));
    A.push({ title: 'سناریوهای ' + sym.n, kicker: 'اگر این شود، آن می‌شود', sting: 'سناریوها', desc: 'تصویر صعودی و نزولی بر پایهٔ داده‌های همین لحظه', dur: 40, set: function () { setCandles(sym, tfs[2], [], ''); }, card: function () { return cardScenario(sym); } });
    A.push(story() || tour());
    A = A.concat(chartScenes(sym, tfs[3]));
    A.push(quoteScene());
    A = A.concat(n % 3 === 2 ? [pageScene('/battle/', 'میدان نبرد', { desc: 'خریدارها در برابر فروشنده‌ها، زنده' })] : promo());
    A = A.concat(chartScenes(sym, tfs[4]));
    A.push({ title: 'جمع‌بندی ' + sym.n, kicker: 'هم‌نظری اندیکاتورها', sting: 'جمع‌بندی', desc: 'سیگنال‌های همهٔ تایم‌فریم‌ها کنار هم', dur: 30, set: function () { G.warp({ color: 0xf7931a, speed: 26 }); }, card: function () { return cardConsensus(sym); }, qr: 'https://' + SITE + '/indicators/', qrl: SITE + '/indicators' });
    A.push(tour());
    push(A);
  }

  /* ---------- interrupts ---------- */
  var newsSeen = null, calDone = {}, moveAt = 0;
  function checkNews() {
    var N = news(); if (!N.length) return;
    if (newsSeen === null) { newsSeen = {}; N.forEach(function (x) { newsSeen[x.id || x.url] = 1; }); return; }
    var fr = N.filter(function (x) { return !newsSeen[x.id || x.url] && Date.now() - Date.parse(x.date) < 30 * 60e3; });
    N.forEach(function (x) { newsSeen[x.id || x.url] = 1; });
    var top = fr.filter(function (x) { return x.category !== 'news'; })[0] || fr[0];
    if (!top || (cur && cur.brk)) return;
    interrupt([{ brk: 1, title: top.tfa || top.title, kicker: 'خبر فوری', sting: 'خبر فوری', desc: top.source || '', dur: 24, set: setCity, card: function () { return cardBreaking(top); }, qr: 'https://' + SITE + '/crypto-news/', qrl: SITE + '/crypto-news' },
      act('city', 'واکنش بازار', 'بعد از خبر', 'بازار به این خبر چطور واکنش نشان می‌دهد؟', 26)]);
    alertChip('خبر فوری');
  }
  function checkCal() {
    var now = Date.now() / 1000;
    events().filter(function (e) { return e.i === 'H'; }).forEach(function (e) {
      var k = e.t + e.n;
      if (e.t - now < 12 * 60 && e.t - now > 60 && !calDone[k + 'a']) {
        calDone[k + 'a'] = 1;
        interrupt([{ title: evName(e), kicker: 'تقویم اقتصادی', sting: 'رویداد مهم اقتصادی', desc: 'کمتر از ۱۲ دقیقه تا انتشار', dur: 30, set: function () { G.warp({ color: 0x7c3aed, speed: 40 }); }, card: function () { return cardCal(e); }, qr: 'https://' + SITE + '/calendar/', qrl: SITE + '/calendar' }, pageScene('/calendar/', 'تقویم اقتصادی', { dur: 45 })]);
      }
      if (now - e.t > 60 && now - e.t < 15 * 60 && !calDone[k + 'b']) {
        calDone[k + 'b'] = 1;
        interrupt(chartScenes(SYMS[0], '1m', { title: 'واکنش بازار به ' + evName(e), kicker: 'بعد از انتشار' }));
      }
    });
  }
  function bigMove() {
    if (HIST.length < 10 || Date.now() - moveAt < 45 * 60e3 || !cur) return;
    var now = HIST[HIST.length - 1], old = HIST.filter(function (h) { return now[0] - h[0] >= 14 * 60e3; }).pop(); if (!old) return;
    var ch = (now[1] / old[1] - 1) * 100; if (Math.abs(ch) < 1.2) return;
    moveAt = Date.now();
    interrupt([{ brk: 1, title: 'بیت‌کوین ' + pct(ch) + ' در ۱۵ دقیقه', kicker: 'حرکت تند بازار', sting: 'حرکت تند', dur: 20, set: function () { setCandles(SYMS[0], '1m', [], ''); }, card: function () { return cardMove(ch); } },
      pageScene('/charts/liquidation-heatmap/', 'حرکت تند بازار', { dur: 45 }), pageScene('/battle/', 'میدان نبرد', { dur: 60 })]);
    alertChip('حرکت تند');
  }
  function alertChip(t) { var a = $('tvAlert'), e = d.createElement('div'); e.textContent = t; a.appendChild(e); setTimeout(function () { e.remove(); }, 60000); }

  /* ---------- start ---------- */
  (d.fonts && d.fonts.load ? Promise.all([d.fonts.load('900 40px Vazirmatn'), d.fonts.load('700 40px Vazirmatn')]).catch(function () { }) : Promise.resolve()).then(loadAll).then(function () {
    after(); return Promise.all([oursList(), academy()]);
  }).then(function () {
    binance(); setInterval(binance, 30000);
    setInterval(function () { checkNews(); checkCal(); }, 60000); checkNews();
    next();
  });
  /* if anything ever sticks, start fresh: a segment longer than ten minutes means the director stopped */
  setInterval(function () { if (Date.now() - lastChange > 10 * 60e3) location.reload(); }, 60000);
  /* the stream runs for days: reload now and then to free memory */
  if (STREAM) setTimeout(function () { location.reload(); }, 20 * 3600e3);
  window.TVDBG = { next: next, queue: function () { return QUEUE; }, digest: digest };
})();
