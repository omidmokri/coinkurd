/* entekhab.net — /market/: markets beyond Binance's USDT pairs.
     IR_<KEY>    Iran's free market in toman: currencies, gold, coins, silver and tether. From tgju.org: the history
                 through its public TradingView datafeed, the latest price from its public tables. tgju sends rial;
                 everything is shown in toman (÷ 10). The world ounce of gold and of silver stay in dollars.
     <COIN>_IRT  any Binance coin in toman, computed: the Binance candle × tether's toman rate. The rate is tgju's
                 daily close for tether, drawn as a straight line between closes, and its live price today. Labelled
                 "computed" wherever it is shown; nothing is invented when a source fails.
     <COIN>_<CUR> any Binance coin in any other currency (BTC_EUR, ETH_JPY …), computed the same way with that
                 currency's rate for one tether (fx.js: the site's daily reference rate, or the visitor's own rate).
     USDT_<CUR>  the reference rate itself, one value a day: what one tether is worth in that currency.
   Symbols without the suffix or prefix (BTC, ETH …) are Binance USDT pairs, as before. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.feed) return;
  var TGH = 'https://dashboard-api.tgju.org/v1/tv2/history?symbol=', TGT = 'https://api.tgju.org/v1/market/indicator/today-table-data/',
    TGA = ['https://call4.tgju.org/ajax.json', 'https://call3.tgju.org/ajax.json', 'https://call2.tgju.org/ajax.json'];
  var TEH = 12600;                                                     /* Tehran = UTC+3:30 (no daylight saving since 2022) */

  /* ---------------------------------------------------------------- the Iranian market: key, tgju grade, group, icon, ÷, daily only, names */
  function N(fa, ckb, ar, en) { return { fa: fa, ckb: ckb, ar: ar, en: en }; }
  var CAT = [
    ['USD', 'price_dollar_rl', 'fx', 'f:us', 10, 0, N('دلار آمریکا', 'دۆلاری ئەمریکا', 'الدولار الأمريكي', 'US dollar')],
    ['EUR', 'price_eur', 'fx', 'f:eu', 10, 0, N('یورو', 'یۆرۆ', 'اليورو', 'Euro')],
    ['GBP', 'price_gbp', 'fx', 'f:gb', 10, 0, N('پوند انگلیس', 'پاوەندی بەریتانی', 'الجنيه الإسترليني', 'British pound')],
    ['AED', 'price_aed', 'fx', 'f:ae', 10, 0, N('درهم امارات', 'دیرهەمی ئیمارات', 'الدرهم الإماراتي', 'UAE dirham')],
    ['TRY', 'price_try', 'fx', 'f:tr', 10, 0, N('لیر ترکیه', 'لیرەی تورکیا', 'الليرة التركية', 'Turkish lira')],
    ['IQD', 'price_iqd', 'fx', 'f:iq', 10, 0, N('دینار عراق', 'دیناری عێراق', 'الدينار العراقي', 'Iraqi dinar')],
    ['CHF', 'price_chf', 'fx', 'f:ch', 10, 0, N('فرانک سوئیس', 'فرانکی سویسرا', 'الفرنك السويسري', 'Swiss franc')],
    ['CNY', 'price_cny', 'fx', 'f:cn', 10, 0, N('یوان چین', 'یوانی چین', 'اليوان الصيني', 'Chinese yuan')],
    ['JPY', 'price_jpy', 'fx', 'f:jp', 10, 0, N('ین ژاپن (۱۰۰ ین)', 'یەنی ژاپۆن (١٠٠ یەن)', 'الين الياباني (100 ين)', 'Japanese yen (100)')],
    ['CAD', 'price_cad', 'fx', 'f:ca', 10, 0, N('دلار کانادا', 'دۆلاری کەنەدا', 'الدولار الكندي', 'Canadian dollar')],
    ['AUD', 'price_aud', 'fx', 'f:au', 10, 0, N('دلار استرالیا', 'دۆلاری ئوسترالیا', 'الدولار الأسترالي', 'Australian dollar')],
    ['RUB', 'price_rub', 'fx', 'f:ru', 10, 0, N('روبل روسیه', 'ڕۆبڵی ڕووسیا', 'الروبل الروسي', 'Russian rouble')],
    ['OMR', 'price_omr', 'fx', 'f:om', 10, 0, N('ریال عمان', 'ڕیاڵی عومان', 'الريال العماني', 'Omani rial')],
    ['KWD', 'price_kwd', 'fx', 'f:kw', 10, 0, N('دینار کویت', 'دیناری کوەیت', 'الدينار الكويتي', 'Kuwaiti dinar')],
    ['SAR', 'price_sar', 'fx', 'f:sa', 10, 0, N('ریال عربستان', 'ڕیاڵی سعودی', 'الريال السعودي', 'Saudi riyal')],
    ['QAR', 'price_qar', 'fx', 'f:qa', 10, 0, N('ریال قطر', 'ڕیاڵی قەتەر', 'الريال القطري', 'Qatari riyal')],
    ['AFN', 'price_afn', 'fx', 'f:af', 10, 0, N('افغانی', 'ئەفغانی', 'الأفغاني', 'Afghan afghani')],
    ['AZN', 'price_azn', 'fx', 'f:az', 10, 0, N('منات آذربایجان', 'ماناتی ئازەربایجان', 'المانات الأذربيجاني', 'Azerbaijani manat')],
    ['AMD', 'price_amd', 'fx', 'f:am', 10, 0, N('درام ارمنستان', 'درامی ئەرمەنستان', 'الدرام الأرميني', 'Armenian dram')],
    ['INR', 'price_inr', 'fx', 'f:in', 10, 0, N('روپیه هند', 'ڕووپیەی هیند', 'الروبية الهندية', 'Indian rupee')],
    ['PKR', 'price_pkr', 'fx', 'f:pk', 10, 0, N('روپیه پاکستان', 'ڕووپیەی پاکستان', 'الروبية الباكستانية', 'Pakistani rupee')],
    ['GERAM18', 'geram18', 'gold', 'i:gold18', 10, 0, N('طلای ۱۸ عیار (گرم)', 'زێڕی ١٨ (گرام)', 'ذهب عيار 18 (غرام)', '18k gold (gram)')],
    ['GERAM24', 'geram24', 'gold', 'i:gold24', 10, 0, N('طلای ۲۴ عیار (گرم)', 'زێڕی ٢٤ (گرام)', 'ذهب عيار 24 (غرام)', '24k gold (gram)')],
    ['MESGHAL', 'mesghal', 'gold', 'i:mesghal', 10, 0, N('مثقال طلا', 'مسقاڵی زێڕ', 'مثقال الذهب', 'Gold mesghal')],
    ['ABSHODE', 'gold_futures', 'gold', 'i:abshode', 10, 0, N('آبشده نقدی', 'زێڕی تواوە (نەختینە)', 'الذهب المصهور (نقدي)', 'Melted gold (cash)')],
    ['ABSHODE2', 'gold_melted_transfer', 'gold', 'i:abshode', 10, 0, N('آبشده نقدی ۲ (شنبه‌ای)', 'زێڕی تواوە ٢ (شەممە)', 'الذهب المصهور 2 (السبت)', 'Melted gold 2 (Saturday)')],
    ['GOLD17', 'gold_17', 'gold', 'i:mesghal', 10, 0, N('آبشده جهانی (مثقال به عیار جهانی)', 'زێڕی تواوەی جیهانی (مسقاڵ)', 'الذهب المصهور العالمي (مثقال)', 'World-price melted gold (mesghal)')],
    ['ONS', 'ons', 'gold', 'i:ons', 1, 0, N('انس طلا (دلار)', 'ئۆنسی زێڕ (دۆلار)', 'أونصة الذهب (دولار)', 'Gold ounce (USD)')],
    ['SEKEE', 'sekee', 'coin', 'i:sekee', 10, 0, N('سکه امامی', 'سکەی ئیمامی', 'الجنيه الذهبي الإمامي', 'Emami gold coin')],
    ['SEKEB', 'sekeb', 'coin', 'i:sekeb', 10, 0, N('سکه بهار آزادی', 'سکەی بەهاری ئازادی', 'جنيه بهار آزادي', 'Bahar Azadi coin')],
    ['NIM', 'nim', 'coin', 'i:nim', 10, 0, N('نیم سکه', 'نیو سکە', 'نصف جنيه', 'Half coin')],
    ['ROB', 'rob', 'coin', 'i:rob', 10, 0, N('ربع سکه', 'چارەکە سکە', 'ربع جنيه', 'Quarter coin')],
    ['GERAMI', 'gerami', 'coin', 'i:gerami', 10, 0, N('سکه گرمی', 'سکەی گرامی', 'جنيه غرامي', 'Gram coin')],
    ['BUBBLE', 'coin_blubber', 'coin', 'i:bubble', 10, 0, N('حباب سکه امامی', 'حەبابی سکەی ئیمامی', 'فقاعة الجنيه الإمامي', 'Emami coin bubble')],
    ['SILVER', 'silver', 'silver', 'i:silver', 1, 0, N('انس نقره (دلار)', 'ئۆنسی زیو (دۆلار)', 'أونصة الفضة (دولار)', 'Silver ounce (USD)')],
    ['SILVER999', 'silver_999', 'silver', 'i:silver999', 10, 0, N('نقره ۹۹۹ (گرم)', 'زیوی ٩٩٩ (گرام)', 'فضة 999 (غرام)', 'Silver 999 (gram)')],
    ['SILVER925', 'silver_925', 'silver', 'i:silver999', 10, 0, N('نقره ۹۲۵ (گرم)', 'زیوی ٩٢٥ (گرام)', 'فضة 925 (غرام)', 'Silver 925 (gram)')],
    ['SILVERG', 'silver', 'silver', 'i:silver', 31.1035, 0, N('گرم نقره جهانی (دلار)', 'گرامی زیوی جیهانی (دۆلار)', 'غرام الفضة العالمي (دولار)', 'Silver per gram, world (USD)'), 'USD'],
    /* the gold and silver funds traded on Iran's commodity exchange (IME), as tgju lists them: daily, in toman */
    ['GFATASH', 'ime_fund_atash', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای آتش', 'سندووقی زێڕی ئاتەش', 'صندوق الذهب آتش', 'Atash gold fund')],
    ['GFALTON', 'ime_fund_alton', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای آلتون', 'سندووقی زێڕی ئاڵتون', 'صندوق الذهب آلتون', 'Alton gold fund')],
    ['GFEMERALD', 'ime_fund_emerald', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای امرالد', 'سندووقی زێڕی ئیمرالد', 'صندوق الذهب امرالد', 'Emerald gold fund')],
    ['GFTABESH', 'ime_fund_tabesh', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای تابش', 'سندووقی زێڕی تابش', 'صندوق الذهب تابش', 'Tabesh gold fund')],
    ['GFJAAMTALA', 'ime_fund_jaam_tala', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای جام طلا', 'سندووقی زێڕی جام تەلا', 'صندوق الذهب جام طلا', 'Jam-e Tala gold fund')],
    ['GFJAVAHER', 'ime_fund_javaher', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای جواهر', 'سندووقی زێڕی جەواهێر', 'صندوق الذهب جواهر', 'Javaher gold fund')],
    ['GFDERAKHSHAN', 'ime_fund_derakhshan', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای درخشان', 'سندووقی زێڕی دەرەخشان', 'صندوق الذهب درخشان', 'Derakhshan gold fund')],
    ['GFDORNA', 'ime_fund_dorna', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای درنا', 'سندووقی زێڕی دورنا', 'صندوق الذهب درنا', 'Dorna gold fund')],
    ['GFROZTORANJ', 'ime_fund_roz_toranj', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای رز ترنج', 'سندووقی زێڕی ڕۆز تورەنج', 'صندوق الذهب رز ترنج', 'Roz Toranj gold fund')],
    ['GFROSGOLD', 'ime_fund_rosgold', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای رزگلد', 'سندووقی زێڕی ڕۆزگۆڵد', 'صندوق الذهب رزگلد', 'Rose Gold gold fund')],
    ['GFRITON', 'ime_fund_riton', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای ریتون', 'سندووقی زێڕی ڕیتۆن', 'صندوق الذهب ریتون', 'Riton gold fund')],
    ['GFZAR', 'ime_fund_zar', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای زر', 'سندووقی زێڕی زەڕ', 'صندوق الذهب زر', 'Zar gold fund')],
    ['GFZARFAM', 'ime_fund_zarfam', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای زرفام', 'سندووقی زێڕی زەرفام', 'صندوق الذهب زرفام', 'Zarfam gold fund')],
    ['GFZARGAR', 'ime_fund_zargar', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای زرگر', 'سندووقی زێڕی زەرگەر', 'صندوق الذهب زرگر', 'Zargar gold fund')],
    ['GFZARVAN', 'ime_fund_zarvan', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای زروان', 'سندووقی زێڕی زەروان', 'صندوق الذهب زروان', 'Zarvan gold fund')],
    ['GFZOMOROD', 'ime_fund_zomorod', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای زمرد', 'سندووقی زێڕی زومرود', 'صندوق الذهب زمرد', 'Zomorod gold fund')],
    ['GFAYAR', 'ime_fund_ayar', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای عیار', 'سندووقی زێڕی عەیار', 'صندوق الذهب عیار', 'Ayar gold fund')],
    ['GFGHYRAT', 'ime_fund_ghyrat', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای قیراط', 'سندووقی زێڕی قیرات', 'صندوق الذهب قیراط', 'Qirat gold fund')],
    ['GFKAHROBA', 'ime_fund_kahroba', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای کهربا', 'سندووقی زێڕی کەهرەبا', 'صندوق الذهب کهربا', 'Kahroba gold fund')],
    ['GFGOLDA', 'ime_fund_golda', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای گلدا', 'سندووقی زێڕی گۆڵدا', 'صندوق الذهب گلدا', 'Golda gold fund')],
    ['GFGOLDIS', 'ime_fund_goldis', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای گلدیس', 'سندووقی زێڕی گۆڵدیس', 'صندوق الذهب گلدیس', 'Goldis gold fund')],
    ['GFGANJ', 'ime_fund_ganj', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای گنج', 'سندووقی زێڕی گەنج', 'صندوق الذهب گنج', 'Ganj gold fund')],
    ['GFGOHAR', 'ime_fund_gohar', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای گوهر', 'سندووقی زێڕی گەوهەر', 'صندوق الذهب گوهر', 'Gohar gold fund')],
    ['GFLOTUSS', 'ime_fund_lotuss', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای لوتوس پارسیان', 'سندووقی زێڕی لۆتۆس پارسیان', 'صندوق الذهب لوتوس بارسیان', 'Lotus Parsian gold fund')],
    ['GFLIYAN', 'ime_fund_liyan', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای لیان', 'سندووقی زێڕی لیان', 'صندوق الذهب لیان', 'Liyan gold fund')],
    ['GFMESGHAL', 'ime_fund_mesghal', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای مثقال', 'سندووقی زێڕی مسقاڵ', 'صندوق الذهب مثقال', 'Mesghal gold fund')],
    ['GFNAAB', 'ime_fund_naab', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای ناب', 'سندووقی زێڕی ناب', 'صندوق الذهب ناب', 'Naab gold fund')],
    ['GFNAFIS', 'ime_fund_nafis', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای نفیس', 'سندووقی زێڕی نەفیس', 'صندوق الذهب نفیس', 'Nafis gold fund')],
    ['GFNEGINFARS', 'ime_fund_negin_fars', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای نگین فارس', 'سندووقی زێڕی نگینی فارس', 'صندوق الذهب نگین فارس', 'Negin Fars gold fund')],
    ['GFHAMIYAN', 'ime_fund_hamiyan', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای همیان', 'سندووقی زێڕی هەمیان', 'صندوق الذهب همیان', 'Hamiyan gold fund')],
    ['GFMIRAS', 'ime_fund_miras', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای میراث', 'سندووقی زێڕی میرات', 'صندوق الذهب میراث', 'Miras gold fund')],
    ['GFNAHAL', 'ime_fund_nahal', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای نهال', 'سندووقی زێڕی نەهاڵ', 'صندوق الذهب نهال', 'Nahal gold fund')],
    ['GFSAFRON', 'ime_fund_safron', 'goldfund', 'i:gold24', 10, 1, N('صندوق طلای سافرون', 'سندووقی زێڕی سافرۆن', 'صندوق الذهب سافرون', 'Saffron gold fund')],
    ['SFSILVER', 'ime_fund_silver', 'silverfund', 'i:silver999', 10, 1, N('صندوق نقره سیلور', 'سندووقی زیوی سیلڤەر', 'صندوق الفضة سیلور', 'Silver silver fund')],
    ['SFSIMIN', 'ime_fund_simin', 'silverfund', 'i:silver999', 10, 1, N('صندوق نقره سیمین', 'سندووقی زیوی سیمین', 'صندوق الفضة سیمین', 'Simin silver fund')],
    ['SFNOGHRABI', 'ime_fund_noghrabi', 'silverfund', 'i:silver999', 10, 1, N('صندوق نقره نقرابی', 'سندووقی زیوی نوقرابی', 'صندوق الفضة نقرابی', 'Noghrabi silver fund')],
    ['SFNOGHRAN', 'ime_fund_noghran', 'silverfund', 'i:silver999', 10, 1, N('صندوق نقره نقران', 'سندووقی زیوی نوقران', 'صندوق الفضة نقران', 'Noghran silver fund')],
    ['SFNOGHRIN', 'ime_fund_noghrin', 'silverfund', 'i:silver999', 10, 1, N('صندوق نقره نقرین', 'سندووقی زیوی نوقرین', 'صندوق الفضة نقرین', 'Noghrin silver fund')],
    ['USDT', 'crypto-tether-irr', 'crypto', 'c:USDT', 10, 1, N('تتر (تومان)', 'تەتەر (تمەن)', 'تيثر (تومان)', 'Tether (toman)')]
  ];
  var IR = {}; CAT.forEach(function (r) { IR[r[0]] = { key: r[0], g: r[1], grp: r[2], icon: r[3], div: r[4], daily: !!r[5], n: r[6], q: r[7] }; });
  var TMN = N('تومان', 'تمەن', 'تومان', 'IRT');

  P.SYM_RE = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_BS|_PERP)?|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|GM_[A-Z][A-Z0-9]{1,5}|(?:RT|SP)_[A-Z0-9]{1,12}(?:_[A-Z0-9]{1,12})?__[A-Z0-9]{1,12}(?:_[A-Z0-9]{1,12})?)$/;
  /* world indices and US stocks: daily bars the site keeps itself (data/markets, scripts/markets.py: free sources, one source per
     file, never stitched, and marked stale or unavailable honestly). Closed days only, no live price */
  var GM = {
    SPX: [N('اس‌اند‌پی ۵۰۰', 'ئێس ئەند پی ٥٠٠', 'إس آند بي 500', 'S&P 500'), 'index'], NDX: [N('نزدک ۱۰۰', 'نازداک ١٠٠', 'ناسداك 100', 'Nasdaq 100'), 'index'],
    DJI: [N('داوجونز', 'داو جۆنز', 'داو جونز', 'Dow Jones'), 'index'], DXY: [N('شاخص دلار', 'پێوەری دۆلار', 'مؤشر الدولار', 'US dollar index'), 'index'],
    AAPL: [N('اپل', 'ئەپڵ', 'آبل', 'Apple'), 'stock'], MSFT: [N('مایکروسافت', 'مایکرۆسۆفت', 'مايكروسوفت', 'Microsoft'), 'stock'],
    NVDA: [N('انویدیا', 'ئێنڤیدیا', 'إنفيديا', 'Nvidia'), 'stock'], AMZN: [N('آمازون', 'ئەمازۆن', 'أمازون', 'Amazon'), 'stock'],
    GOOGL: [N('آلفابت (گوگل)', 'ئەلفابێت (گووگڵ)', 'ألفابت (غوغل)', 'Alphabet (Google)'), 'stock'], META: [N('متا', 'مێتا', 'ميتا', 'Meta'), 'stock'],
    TSLA: [N('تسلا', 'تێسلا', 'تسلا', 'Tesla'), 'stock'],
    /* more of the world (scripts/markets.py): name, group, flag */
    VIX: [N('شاخص ترس وال‌استریت (VIX)', 'پێوەری ترسی واڵ ستریت (VIX)', 'مؤشر الخوف (VIX)', 'Volatility index (VIX)'), 'index'],
    RUT: [N('راسل ۲۰۰۰', 'ڕاسڵ ٢٠٠٠', 'راسل 2000', 'Russell 2000'), 'index'], IXIC: [N('نزدک کامپوزیت', 'نازداک کۆمپۆزیت', 'ناسداك المركب', 'Nasdaq Composite'), 'index'],
    DAX: [N('داکس آلمان', 'داکسی ئەڵمانیا', 'داكس الألماني', 'DAX (Germany)'), 'index', 'de'], FTSE: [N('فوتسی ۱۰۰ انگلیس', 'فوتسی ١٠٠ی بەریتانیا', 'فوتسي 100', 'FTSE 100 (UK)'), 'index', 'gb'],
    CAC: [N('کک ۴۰ فرانسه', 'کاک ٤٠ی فەرەنسا', 'كاك 40', 'CAC 40 (France)'), 'index', 'fr'], STOXX: [N('یورو استاکس ۵۰', 'یۆرۆ ستۆکس ٥٠', 'يورو ستوكس 50', 'Euro Stoxx 50'), 'index', 'eu'],
    N225: [N('نیکی ۲۲۵ ژاپن', 'نیکەی ٢٢٥ی ژاپۆن', 'نيكاي 225', 'Nikkei 225 (Japan)'), 'index', 'jp'], HSI: [N('هنگ‌سنگ', 'هانگ سێنگ', 'هانغ سنغ', 'Hang Seng (Hong Kong)'), 'index', 'hk'],
    SSEC: [N('شاخص شانگهای', 'پێوەری شانگهای', 'مؤشر شنغهاي', 'Shanghai Composite'), 'index', 'cn'], KOSPI: [N('کاسپی کره', 'کۆسپی کۆریا', 'كوسبي', 'KOSPI (Korea)'), 'index', 'kr'],
    NIFTY: [N('نیفتی ۵۰ هند', 'نیفتی ٥٠ی هیند', 'نيفتي 50', 'Nifty 50 (India)'), 'index', 'in'], TSX: [N('شاخص تورنتو', 'پێوەری تۆرۆنتۆ', 'مؤشر تورنتو', 'S&P/TSX (Canada)'), 'index', 'ca'],
    ASX: [N('شاخص استرالیا (ASX 200)', 'پێوەری ئوسترالیا (ASX 200)', 'مؤشر أستراليا (ASX 200)', 'S&P/ASX 200 (Australia)'), 'index', 'au'],
    US10Y: [N('بازده اوراق ۱۰ ساله آمریکا', 'قازانجی بۆندی ١٠ ساڵەی ئەمریکا', 'عائد السندات الأمريكية 10 سنوات', 'US 10-year yield'), 'rate'],
    OIL: [N('نفت وست تگزاس (WTI)', 'نەوتی وێست تێکساس (WTI)', 'نفط غرب تكساس (WTI)', 'WTI crude oil'), 'commodity'], BRENT: [N('نفت برنت', 'نەوتی برێنت', 'نفط برنت', 'Brent crude oil'), 'commodity', 'gb'],
    NATGAS: [N('گاز طبیعی', 'گازی سروشتی', 'الغاز الطبيعي', 'Natural gas'), 'commodity'], COPPER: [N('مس', 'مس', 'النحاس', 'Copper'), 'commodity'],
    PLAT: [N('پلاتین', 'پلاتین', 'البلاتين', 'Platinum'), 'commodity'],
    /* crypto dominance and total market value: the site's own record (scripts/domstore.py), hourly and daily */
    BTCD: [N('دامیننس بیت‌کوین', 'دۆمینانسی بیتکۆین', 'هيمنة بيتكوين', 'Bitcoin dominance'), 'crypto', 'c:BTC'], ETHD: [N('دامیننس اتریوم', 'دۆمینانسی ئیسیریۆم', 'هيمنة إيثريوم', 'Ether dominance'), 'crypto', 'c:ETH'],
    STBD: [N('دامیننس استیبل‌کوین‌ها', 'دۆمینانسی ستەیبڵکۆینەکان', 'هيمنة العملات المستقرة', 'Stablecoin dominance'), 'crypto', 'c:USDT'],
    OTHD: [N('دامیننس آلت‌کوین‌ها', 'دۆمینانسی ئاڵتکۆینەکان', 'هيمنة العملات البديلة', 'Altcoin dominance'), 'crypto', 'c:SOL'],
    TOTAL: [N('ارزش کل بازار کریپتو', 'کۆی بەهای بازاڕی کریپتۆ', 'القيمة السوقية الكلية للكريبتو', 'Total crypto market cap'), 'crypto', 'c:BTC'],
    TOTAL2: [N('ارزش بازار بدون بیت‌کوین', 'بەهای بازاڕ بێ بیتکۆین', 'القيمة السوقية دون بيتكوين', 'Market cap without Bitcoin'), 'crypto', 'c:ETH'],
    TOTAL3: [N('ارزش بازار بدون بیت‌کوین و اتریوم', 'بەهای بازاڕ بێ بیتکۆین و ئیسیریۆم', 'القيمة السوقية دون بيتكوين وإيثريوم', 'Market cap without Bitcoin and Ether'), 'crypto', 'c:SOL'],
    TOTAL2ES: [N('ارزش بازار بدون بیت‌کوین و استیبل‌کوین‌ها', 'بەهای بازاڕ بێ بیتکۆین و ستەیبڵکۆینەکان', 'القيمة السوقية دون بيتكوين والعملات المستقرة', 'Market cap without Bitcoin and stablecoins'), 'crypto', 'c:ETH'],
    TOTAL3ES: [N('ارزش بازار بدون بیت‌کوین، اتریوم و استیبل‌کوین‌ها', 'بەهای بازاڕ بێ بیتکۆین، ئیسیریۆم و ستەیبڵکۆینەکان', 'القيمة السوقية دون بيتكوين وإيثريوم والعملات المستقرة', 'Market cap without Bitcoin, Ether and stablecoins'), 'crypto', 'c:SOL'],
    OTHERS: [N('ارزش بازار بدون ده کوین بزرگ', 'بەهای بازاڕ بێ دە کۆینی گەورە', 'القيمة السوقية دون العملات العشر الكبرى', 'Market cap without the ten largest coins'), 'crypto', 'c:SOL'],
    USDTD: [N('دامیننس تتر (USDT)', 'دۆمینانسی تەتەر (USDT)', 'هيمنة تيثر (USDT)', 'Tether dominance (USDT)'), 'crypto', 'c:USDT'], USDCD: [N('دامیننس یو‌اس‌دی‌سی (USDC)', 'دۆمینانسی USDC', 'هيمنة USDC', 'USDC dominance'), 'crypto', 'c:USDC'],
    BNBD: [N('دامیننس بی‌ان‌بی', 'دۆمینانسی BNB', 'هيمنة BNB', 'BNB dominance'), 'crypto', 'c:BNB'], SOLD: [N('دامیننس سولانا', 'دۆمینانسی سۆلانا', 'هيمنة سولانا', 'Solana dominance'), 'crypto', 'c:SOL'],
    XRPD: [N('دامیننس ریپل (XRP)', 'دۆمینانسی XRP', 'هيمنة XRP', 'XRP dominance'), 'crypto', 'c:XRP'], DOGED: [N('دامیننس دوج‌کوین', 'دۆمینانسی دۆجکۆین', 'هيمنة دوجكوين', 'Dogecoin dominance'), 'crypto', 'c:DOGE'],
    TRXD: [N('دامیننس ترون', 'دۆمینانسی ترۆن', 'هيمنة ترون', 'TRON dominance'), 'crypto', 'c:TRX'],
    /* crypto indices with one value a day (scripts/domstore.py) */
    FNG: [N('شاخص ترس و طمع', 'پێوەری ترس و چاوچنۆکی', 'مؤشر الخوف والطمع', 'Fear & Greed index'), 'cidx', 'c:BTC'], ALTS: [N('شاخص فصل آلت‌کوین', 'پێوەری وەرزی ئاڵتکۆین', 'مؤشر موسم العملات البديلة', 'Altcoin season index'), 'cidx', 'c:ETH'],
    CMC100: [N('شاخص CMC 100', 'پێوەری CMC 100', 'مؤشر CMC 100', 'CoinMarketCap 100 index'), 'cidx', 'c:BTC'], CMC20: [N('شاخص CMC 20', 'پێوەری CMC 20', 'مؤشر CMC 20', 'CoinMarketCap 20 index'), 'cidx', 'c:BTC'],
    /* Bitcoin's own daily series and the two Bitfinex position sizes (scripts/domstore.py, free keyless sources) */
    DIFF: [N('سختی شبکه بیت‌کوین', 'قورسی تۆڕی بیتکۆین', 'صعوبة شبكة بيتكوين', 'Bitcoin mining difficulty'), 'cidx', 'c:BTC'],
    HRATE: [N('هش‌ریت بیت‌کوین', 'هاشڕەیتی بیتکۆین', 'معدل تجزئة بيتكوين', 'Bitcoin hash rate'), 'cidx', 'c:BTC'],
    MIREV: [N('درآمد ماینرهای بیت‌کوین', 'داهاتی ماینەرەکانی بیتکۆین', 'إيرادات معدّني بيتكوين', 'Bitcoin miners revenue'), 'cidx', 'c:BTC'],
    RCAP: [N('ارزش تحقق‌یافته بیت‌کوین', 'بەهای پێکهاتووی بیتکۆین', 'القيمة المحققة لبيتكوين', 'Bitcoin realised market value'), 'cidx', 'c:BTC'],
    DVOL: [N('نوسان ضمنی بیت‌کوین (دریبیت)', 'ناڕەوانی بیتکۆین (دێریبیت)', 'التقلب الضمني لبيتكوين (ديريبت)', 'Bitcoin implied volatility (Deribit)'), 'cidx', 'c:BTC'],
    LONGS: [N('لانگ‌های بیت‌کوین (بیتفینکس)', 'لۆنگەکانی بیتکۆین (بیتفینێکس)', 'مراكز شراء بيتكوين (بيتفينكس)', 'Bitcoin longs (Bitfinex)'), 'cidx', 'c:BTC'],
    SHORTS: [N('شورت‌های بیت‌کوین (بیتفینکس)', 'شۆرتەکانی بیتکۆین (بیتفینێکس)', 'مراكز بيع بيتكوين (بيتفينكس)', 'Bitcoin shorts (Bitfinex)'), 'cidx', 'c:BTC'],
  };
  function gmLogo(g) { var f = g[2] || 'us'; return f.indexOf('c:') === 0 ? '/data/logos/' + f.slice(2) + '.png' : '/assets/pro/flags/' + f + '.svg'; }
  P.domList = function () { return Object.keys(GM).filter(function (k) { return GM[k][1] === 'crypto' || GM[k][1] === 'cidx'; }).map(function (k) { return 'GM_' + k; }); };
  P.gmList = function () { return Object.keys(GM).filter(function (k) { return GM[k][1] !== 'crypto' && GM[k][1] !== 'cidx'; }).map(function (k) { return 'GM_' + k; }); };      /* Binance has one-letter coins too: S, W, T, A… */
  function lang() { var A = P.app; return A && A.LANG ? A.LANG() : 'fa'; }
  function iconUrl(ic) { var k = ic.slice(2); return ic[0] === 'f' ? '/assets/pro/flags/' + k + '.svg' : ic[0] === 'i' ? '/assets/pro/ic/' + k + '.svg' : '/data/logos/' + k + '.png'; }

  /* everything the screen needs to know about a symbol */
  P.inst = function (sym) {
    sym = String(sym || '');
    if (sym.indexOf('IR_') === 0) {
      var c = IR[sym.slice(3)]; if (!c) return null;
      return { sym: sym, kind: 'ir', base: c.key, quote: c.q || (c.div === 1 ? 'USD' : 'IRT'), name: c.n, logo: iconUrl(c.icon), coin: c.icon[0] === 'c' ? c.icon.slice(2) : null,
        src: 'tgju', minSec: c.daily ? 86400 : 300, daily: !!c.daily, grade: c.g, div: c.div, grp: c.grp };
    }
    if (sym.indexOf('GM_') === 0) { var gk = sym.slice(3), gm = GM[gk]; if (!gm) return null; return { sym: sym, kind: 'gm', base: gk, quote: 'USD', unit: gm[1] === 'crypto' ? (/D$/.test(gk) ? '%' : 'B$') : gm[1] === 'cidx' ? 'pts' : '', name: gm[0], logo: gmLogo(gm), coin: null, src: 'site', minSec: gm[1] === 'crypto' ? 3600 : 86400, grp: gm[1], dom: gm[1] === 'crypto' }; }
    if (/_F1$/.test(sym)) { var fb = sym.slice(0, -3); if (!FUTC[fb]) return null; return { sym: sym, kind: 'fut', base: fb, quote: 'USD', name: FUTC[fb], logo: '/data/logos/' + fb + '.png', coin: fb, src: 'Bybit', minSec: 60 }; }
    if (/_IRT$/.test(sym)) { var b = sym.slice(0, -4); return { sym: sym, kind: 'irt', base: b, quote: 'IRT', logo: '/data/logos/' + b + '.png', coin: b, src: 'Binance × tgju', minSec: 1 }; }
    var xq = /^([A-Z0-9]{1,12})_(BTC|ETH|BNB)$/.exec(sym);       /* a coin against bitcoin, ether or BNB, straight from Binance */
    if (xq && xq[1] !== xq[2]) return { sym: sym, kind: 'xq', base: xq[1], quote: xq[2], logo: '/data/logos/' + xq[1] + '.png', coin: xq[1], src: 'Binance', minSec: 1 };
    var xm = /^FX_([A-Z]{3})([A-Z]{3})$/.exec(sym);   /* a world pair: USD here is the real dollar, so the US flag (Omid Dabbaghchi Mokri) */
    if (xm && METAL[xm[1]] && xm[2] === 'USD') return { sym: sym, kind: 'fx2', base: xm[1], quote: 'USD', name: METAL[xm[1]][0], logo: METAL[xm[1]][1], coin: null, src: 'Dukascopy', minSec: 900, metal: true };
    if (xm && xm[1] !== xm[2]) return { sym: sym, kind: 'fx2', base: xm[1], quote: xm[2], logo: P.fx ? P.fx.flag(xm[1] === 'USD' ? 'USN' : xm[1]) : '', coin: null, src: 'fx', minSec: FXR && FXR.indexOf(xm[1] + xm[2]) >= 0 ? 900 : 86400 };
    var fm = /^([A-Z0-9]{1,12})_([A-Z]{3})$/.exec(sym);
    if (fm) {
      /* BTC_USD: the real dollar (USDT × the dollar value of one tether); plain USDT pairs are BTC, ETH … */
      if (fm[1] === 'USDT') return { sym: sym, kind: 'fxr', base: 'USDT', quote: fm[2], logo: P.fx ? P.fx.flag(fm[2]) : '', coin: null, src: 'fx', minSec: 86400 };
      return { sym: sym, kind: 'fiat', base: fm[1], quote: fm[2], logo: '/data/logos/' + fm[1] + '.png', coin: fm[1], src: 'fx', minSec: 1 };
    }
    return { sym: sym, kind: 'usdt', base: sym, quote: 'USDT', logo: '/data/logos/' + sym + '.png', coin: sym, src: 'Binance', minSec: 1 };
  };
  /* FX_XAUUSD, FX_XAGUSD: the world ounce of gold and silver in dollars, real spot (see M15 below) */
  var METAL = { XAU: [N('طلا (انس جهانی)', 'زێڕ (ئۆنسی جیهانی)', 'الذهب (أونصة)', 'Gold spot (ounce)'), '/assets/pro/ic/ons.svg'],
    XAG: [N('نقره (انس جهانی)', 'زیو (ئۆنسی جیهانی)', 'الفضة (أونصة)', 'Silver spot (ounce)'), '/assets/pro/ic/silver.svg'] };
  P.metals = function () { return ['FX_XAUUSD', 'FX_XAGUSD']; };
  P.logo = function (sym) { var i = P.inst(sym); return i ? i.logo : ''; };
  /* the pair as people say it: BTC/USDT · BTC/تومان · دلار آمریکا */
  P.pair = function (sym, short) {
    var i = P.inst(sym), l = lang(); if (!i) return sym;
    if (i.kind === 'ir') return short ? i.base : i.name[l] || i.name.en;
    if (i.kind === 'gm') return short ? i.base : (i.name[l] || i.name.en) + ' (' + i.base + ')';
    if (i.kind === 'fut') return i.base + '1!';
    if (i.kind === 'fx2' && i.metal) return short || !i.name ? i.base + i.quote : (i.name[l] || i.name.en) + ' (' + i.base + i.quote + ')';
    if (i.kind === 'fiat' || i.kind === 'fxr' || i.kind === 'fx2' || i.kind === 'xq') return i.base + '/' + i.quote;
    return i.base + '/' + (i.quote === 'IRT' ? (TMN[l] || TMN.en) : 'USDT');
  };
  P.isToman = function (sym) { var i = P.inst(sym); return !!i && i.quote === 'IRT'; };
  /* a price in a local currency (toman or any other): worked out here, so it stays on this page */
  P.isLocal = function (sym) { var i = P.inst(sym); return !!i && (i.kind === 'irt' || i.kind === 'fiat' || i.kind === 'fxr'); };
  P.quoteOf = function (sym) { var i = P.inst(sym); return i ? i.quote : 'USDT'; };
  P.precFor = function (sym, p) {
    var i = P.inst(sym);
    if (i && i.kind === 'gm' && (i.grp === 'crypto' || i.grp === 'cidx')) return 2;
    if (i && i.kind === 'fx2' && i.metal) return i.base === 'XAU' ? 2 : 3;                 /* as TradingView's OANDA:XAUUSD and XAGUSD */
    /* a currency pair keeps its pips, as on TradingView: 161.745 yen (it read 162), 1.06999 dollars (Omid Dabbaghchi Mokri) */
    if (i && i.kind === 'fx2') { p = Math.abs(p); return p >= 1000 ? 2 : p >= 20 ? 3 : 5; }
    if (i && (i.kind === 'fiat' || i.kind === 'fxr') && P.fx) return P.fx.prec(i.quote, p);
    return P.isToman(sym) && Math.abs(p) >= 1000 ? 0 : P.prec(p);
  };
  /* the site's rule: no coin is ever shown without its own logo (icons of currencies and gold ship with the page) */
  P.hasLogo = function (sym) {
    var i = P.inst(sym); if (!i) return false;
    if (!i.coin) return true;
    return !P._logoSet || P._logoSet.has(i.coin);
  };
  /* funds whose tgju numbers can't be trusted (history stops weeks ago, the price stands still or moves against the metal
     the fund holds): left out of every list; a chart already saved on one still opens */
  var IRHIDE = { GFNAHAL: 1, SFSILVER: 1, SFSIMIN: 1, SFNOGHRABI: 1, SFNOGHRAN: 1, SFNOGHRIN: 1 };
  /* tgju's ounce of gold and silver in dollars: its hours stop in July 2026 and its days are flat (owner 2026-12-23), so a
     chart on them opens the real spot ounce instead (FX_XAUUSD, FX_XAGUSD); their price still feeds the toman tables */
  var REDIR = { IR_ONS: 'FX_XAUUSD', IR_SILVER: 'FX_XAGUSD' };
  P.redir = function (sym) { return REDIR[sym] || sym; };
  P.irList = function () { return CAT.filter(function (r) { return !IRHIDE[r[0]] && !REDIR['IR_' + r[0]]; }).map(function (r) { return 'IR_' + r[0]; }).filter(P.hasLogo); };
  P.irGroup = function (sym) { var i = P.inst(sym); return i && i.grp; };

  /* ---------------------------------------------------------------- tgju */
  function num(s) { return +String(s == null ? '' : s).replace(/[^\d.\-]/g, ''); }
  /* the whole history at one resolution (tgju sends all of it). It is kept for a few minutes only: a page left open for
     a day used to replay the history it fetched on load for ever, so its daily chart stopped on the day it was opened
     while the price line went on moving (owner, 2026-11-22). */
  var HIST = {}, HIST_TTL = 300000;
  function tgHist(grade, res) {
    var k = grade + '|' + res, e = HIST[k];
    if (e && Date.now() - e.at < HIST_TTL) return e.p;
    var p = P.getJSON(TGH + encodeURIComponent(grade) + '&resolution=' + res + '&from=0&to=' + Math.floor(Date.now() / 1000), 30000).then(function (j) {
      if (!j || j.s !== 'ok' || !j.t || !j.t.length) throw new Error('empty');
      return fundJoin(saneWicks(fixOpens(j, grade), grade), grade);
    }, function (err) { if (HIST[k] && HIST[k].p === p) delete HIST[k]; throw err; });
    HIST[k] = { at: Date.now(), p: p };
    return p;
  }
  /* The gold funds' pages at tgju begin on 2026-02-22: about 180 days, too few for the indicators. The days since each fund
     was listed are in the site's own files (data/funds/<KEY>.json, made by scripts/fund_hist.py from the same source: real
     open, high, low and close of each day). Those days stand as they are; tgju's page goes on after them. Lotus Parsian's
     page shows another number since November 2026, so its candles end where the real ones do. Omid Dabbaghchi Mokri */
  var FUNDF = { ime_fund_ayar: 'GFAYAR', ime_fund_mesghal: 'GFMESGHAL', ime_fund_lotuss: 'GFLOTUSS', ime_fund_alton: 'GFALTON', ime_fund_zar: 'GFZAR',
    ime_fund_zarfam: 'GFZARFAM', ime_fund_ganj: 'GFGANJ', ime_fund_gohar: 'GFGOHAR', ime_fund_naab: 'GFNAAB', ime_fund_nafis: 'GFNAFIS', ime_fund_nahal: 'GFNAHAL',
    ime_fund_rosgold: 'GFROSGOLD', ime_fund_kahroba: 'GFKAHROBA' }, FUNDEND = { ime_fund_lotuss: 1 };
  function fundJoin(j, grade) {
    var k = FUNDF[grade]; if (!k) return j;
    return P.getJSON('/data/funds/' + k + '.json?v=2', 20000).then(function (f) {
      var b = f && f.bars; if (!b || !b.length) return j;
      var o = { s: 'ok', t: [], o: [], h: [], l: [], c: [], v: [], fixedOpens: j.fixedOpens, fund: 1 }, end = b[b.length - 1][0] * 86400;
      b.forEach(function (r) { o.t.push(r[0] * 86400); o.o.push(r[1] * 10); o.h.push(r[2] * 10); o.l.push(r[3] * 10); o.c.push(r[4] * 10); o.v.push(0); });
      if (!FUNDEND[grade]) j.t.forEach(function (t, i) { if (t > end) ['t', 'o', 'h', 'l', 'c'].forEach(function (q) { o[q].push(j[q][i]); }); });
      while (o.v.length < o.t.length) o.v.push(0);
      return o;
    }, function () { if (FUNDEND[grade]) throw new Error('nodata'); return j; });
  }
  /* Some tgju series (the IME gold and silver funds) carry one fixed number as every day's open, so each candle was drawn
     from that one level instead of from the day before. When most opens are the same number, each day opens at the
     close before it, and the high and low are kept only where they hold that open and close. */
  var BOGUS = {};                                                      /* grade → the fixed number tgju fills in for a fund's missing days */
  function fixOpens(j, grade) {
    var n = j.t.length; if (n < 20 || !j.o || !j.c) return j;
    var cnt = {}, best = 0, K = null;
    for (var i = 0; i < n; i++) { var k = j.o[i]; cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] > best) { best = cnt[k]; K = k; } }
    if (best < n * 0.5) return j;
    /* that same number also stands as the close of days with no real price (and as today's price until the fund
       trades): those days are left out, so a candle never drops to it and back */
    var keep = []; for (i = 0; i < n; i++) if (+j.c[i] !== +K) keep.push(i);
    if (keep.length >= 20 && keep.length < n) { ['t', 'o', 'h', 'l', 'c', 'v'].forEach(function (f) { if (j[f]) j[f] = keep.map(function (i) { return j[f][i]; }); }); n = j.t.length; }
    if (grade) BOGUS[grade] = +K;
    var ix = []; for (i = 0; i < n; i++) ix.push(i);
    ix.sort(function (a, b) { return j.t[a] - j.t[b]; });
    var o = j.o.slice(), h = j.h.slice(), l = j.l.slice(), prev = 0;
    ix.forEach(function (i) {
      var c = +j.c[i]; if (!(c > 0)) return;
      var op = prev > 0 ? prev : c, hi = Math.max(op, c), lo = Math.min(op, c);
      o[i] = op; h[i] = +j.h[i] !== +K && +j.h[i] >= hi && +j.h[i] <= hi * 1.15 ? +j.h[i] : hi; l[i] = +j.l[i] !== +K && +j.l[i] > 0 && +j.l[i] <= lo && +j.l[i] >= lo * 0.85 ? +j.l[i] : lo;
      prev = c;
    });
    j.o = o; j.h = h; j.l = l; j.fixedOpens = true;
    return j;
  }
  /* A candle's high and low always hold its open and close. tgju's bubble series (coin price minus the gold in it) carries
     wicks that have nothing to do with its own open and close (a low of 10,000 on a day that went from 2.2M to 573k),
     so its candles are drawn from open and close alone. */
  var BODY_ONLY = { coin_blubber: 1 };
  function saneWicks(j, grade) {
    if (!j || !j.c || !j.o) return j;
    var only = BODY_ONLY[grade], h = (j.h || j.c).slice(), l = (j.l || j.c).slice();
    for (var i = 0; i < j.c.length; i++) {
      var op = +j.o[i], c = +j.c[i]; if (!(c > 0)) continue; if (!(op > 0)) op = c;
      var hi = Math.max(op, c), lo = Math.min(op, c);
      h[i] = only || !(+h[i] >= hi) ? hi : +h[i]; l[i] = only || !(+l[i] > 0 && +l[i] <= lo) ? lo : +l[i];
    }
    j.h = h; j.l = l; return j;
  }
  P._saneWicks = saneWicks;
  /* the latest price in tgju's table of the day: [price, "HH:MM:SS", …] (Tehran time) */
  function tgLast(grade) {
    return P.getJSON(TGT + encodeURIComponent(grade) + '?start=0&length=1', 9000).then(function (j) {
      var r = j && j.data && j.data[0]; if (!r) throw new Error('none');
      var p = num(r[0]), m = /(\d\d):(\d\d):(\d\d)/.exec(String(r[1] || '')); if (!(p > 0)) throw new Error('bad');
      var now = Date.now() / 1000, th = new Date((now + TEH) * 1000), t = now;
      if (m) { t = Date.UTC(th.getUTCFullYear(), th.getUTCMonth(), th.getUTCDate(), +m[1], +m[2], +m[3]) / 1000 - TEH; if (t > now + 120) t -= 86400; }
      return { p: p, t: Math.floor(t) };
    });
  }
  var NAT = [[2592000, 'M'], [604800, 'W'], [86400, '1D'], [14400, '240'], [10800, '180'], [7200, '120'], [3600, '60'], [1800, '30'], [900, '15'], [600, '10'], [300, '5']];
  function tgRes(tf) {
    if (tf.u === 'M') return tf.n === 1 ? [2592000, 'M'] : null;
    if (tf.u === 'w') return [604800, 'W'];
    for (var i = 2; i < NAT.length; i++) if (NAT[i][0] <= tf.sec && tf.sec % NAT[i][0] === 0) return NAT[i];
    return null;
  }

  /* Weeks and months are calendar ones here: the shared aggregate() leaves them alone (Binance sends its own weekly and
     monthly bars), but tgju answers those resolutions with daily bars, so they are rolled up here. The week starts on
     Saturday, as the Iranian market's does. */
  function calBucket(t, tf) {
    var d = new Date(t * 1000);
    if (tf.u === 'M') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000;
    if (tf.u === 'w') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 1) % 7)) / 1000;
    return P.bucket(t, tf);
  }
  function roll(base, tf) {
    var out = [], cur = null;
    for (var i = 0; i < base.length; i++) {
      var b = base[i], k = calBucket(b.t, tf);
      if (!cur || cur.t !== k) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0 }; out.push(cur); }
      else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; cur.v += (b.v || 0); }
    }
    return out;
  }
  P._roll = roll;

  function dedup(a) {                                                  /* sorted bars → one per time (the same time merged) */
    var out = [];
    for (var i = 0; i < a.length; i++) {
      var b = a[i], p = out[out.length - 1];
      if (p && p.t === b.t) { if (b.h > p.h) p.h = b.h; if (b.l < p.l) p.l = b.l; p.c = b.c; } else out.push(b);
    }
    return out;
  }
  P._dedup = dedup;
  /* ---------------------------------------------------------------- a small feed base shared by both kinds */
  function Base(sym, tf) { this.sym = sym; this.tf = tf; this.key = sym + '|' + tf.id; this.bars = []; this.subs = []; this.refs = 0; this.state = 'load'; this.src = null; this.at = null; this.full = true; this.busy = false; this.dead = false; }
  Base.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  Base.prototype.more = function () { return Promise.resolve(false); };
  /* back from a hidden tab or a sleeping machine: the poller was stopped all that while, so the history is read again */
  Base.prototype.catchup = function () {
    if (this.dead || typeof this.start !== 'function') return;
    if (Date.now() - (this.at || 0) < 60000) return;
    this.start();
  };
  Base.prototype.setBars = function (bars) { this.bars = bars; this.at = Date.now(); this.tell('reset'); };
  /* a live price into the current bar. tgju's own bars set the grid (hours on Tehran's :30, days at 00:00 UTC), so a
     tick goes into the bar it falls in, counted from the last bar, never into a bar of its own at the tick's second */
  Base.prototype.put = function (b, closed) {
    if (this.dead || !(b.c > 0)) return;
    var bars = this.bars, lb = bars[bars.length - 1], sec = this.tf.sec, nb, isNew = false, k;
    var cal = this.tf.u === 'M' || this.tf.u === 'w';
    if (!lb) k = cal ? calBucket(b.t, this.tf) : P.bucket(b.t, { sec: sec, ratio: 2 });
    else if (b.t < lb.t) return;
    else if (cal) { k = calBucket(b.t, this.tf); if (k < lb.t) k = lb.t; }
    else if (sec >= 28 * 86400) k = b.t - lb.t < 28 * 86400 ? lb.t : P.bucket(b.t, { sec: sec, ratio: 2 }) > lb.t ? P.bucket(b.t, { sec: sec, ratio: 2 }) : lb.t;
    else k = lb.t + Math.floor((b.t - lb.t) / sec) * sec;
    if (lb && lb.t === k) { nb = { t: k, o: lb.o, h: Math.max(lb.h, b.h), l: Math.min(lb.l, b.l), c: b.c, v: lb.v + (b.dv || 0) }; bars[bars.length - 1] = nb; }
    else { nb = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.dv || 0 }; bars.push(nb); isNew = true; }
    this.at = Date.now(); this.tell('tick', { bar: nb, isNew: isNew, closed: !!closed });
  };

  /* ---------------------------------------------------------------- IR_<KEY>: tgju */
  function IrFeed(sym, tf) { Base.call(this, sym, tf); this.inst = P.inst(sym); this.src = 'tgju'; }
  IrFeed.prototype = Object.create(Base.prototype);
  IrFeed.prototype.start = function () {
    var self = this, I = this.inst, nr = tgRes(this.tf);
    this.state = 'load'; this.tell('state');
    if (!I || !nr || this.tf.sec < I.minSec) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    this.nat = nr[0];
    tgHist(I.grade, nr[1]).then(function (j) {
      if (self.dead) return;
      var d = I.div, base = [];
      for (var i = 0; i < j.t.length; i++) if (j.c[i] > 0) base.push({ t: j.t[i], o: j.o[i] / d, h: j.h[i] / d, l: j.l[i] / d, c: j.c[i] / d, v: 0 });
      base.sort(function (a, b) { return a.t - b.t; });
      base = dedup(base);                                              /* tgju's history repeats a few timestamps: one bar each */
      /* tgju answers the weekly and monthly resolutions with daily bars all the same, so the step the series actually
         has decides whether it still needs aggregating; otherwise a monthly chart quietly showed daily candles. */
      var tf = self.tf, nat = nr[0];
      if (base.length > 8) {
        var gaps = [], i0 = Math.max(1, base.length - 60);
        for (var g = i0; g < base.length; g++) gaps.push(base[g].t - base[g - 1].t);
        gaps.sort(function (a, b) { return a - b; });
        var med = gaps[gaps.length >> 1];
        if (med > 0 && med < nat) nat = med;
      }
      self.nat = nat;
      var bars = nat === tf.sec ? base : (tf.u === 'M' || tf.u === 'w') ? roll(base, tf) : P.aggregate(base, tf);
      self.state = 'poll'; self.setBars(bars); self.tell('state'); self.poll();
    }).catch(function () { return self.fromSite(); }).catch(function () {
      if (self.dead) return; self.state = 'error'; self.err = 'nodata'; self.tell('state');
      clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) self.start(); }, 30000);
    });
  };
  /* last resort for the dollar, tether, 18k gold and the Emami coin: the site's own daily series (data/iran_daily.json) */
  var SITE_KEY = { USD: 'USD', USDT: 'USDT', GERAM18: 'GOLD18', SEKEE: 'COIN' };
  IrFeed.prototype.fromSite = function () {
    var self = this, k = SITE_KEY[this.inst.base];
    if (!k || this.tf.sec < 86400) return Promise.reject(new Error('no site series'));
    return P.getJSON('/data/iran_daily.json?v=' + Math.floor(Date.now() / 6e5)).then(function (j) {
      var s = j && j.series && j.series[k]; if (!s) throw new Error('none');
      var base = Object.keys(s).sort().map(function (d) { var v = s[d]; return { t: Date.parse(d + 'T00:00:00Z') / 1000, o: v, h: v, l: v, c: v, v: 0 }; });   /* already toman */
      if (!base.length) throw new Error('empty');
      self.src = 'site'; self.state = 'snap'; self.setBars(self.tf.sec === 86400 ? base : P.aggregate(base, self.tf)); self.tell('state');
    });
  };
  IrFeed.prototype.poll = function () {
    var self = this; clearInterval(this.poller);
    function once() {
      if (self.dead || document.hidden) return;
      tgLast(self.inst.grade).then(function (x) { if (BOGUS[self.inst.grade] === x.p) return; var c = x.p / self.inst.div; self.put({ t: x.t, o: c, h: c, l: c, c: c }); }, function () { });
    }
    if (FUNDEND[this.inst.grade]) return;                             /* no real price after the last candle */
    once(); this.poller = setInterval(once, P.saver ? 120000 : 20000);
  };
  IrFeed.prototype.stop = function () { this.dead = true; clearInterval(this.poller); clearTimeout(this.retryT); delete FEEDS[this.key]; };

  /* ---------------------------------------------------------------- GM_<ID>: the site's own daily file */
  function gmFile(id) { return P.getJSON('/data/markets/' + id + '.json?v=' + Math.floor(Date.now() / 6e5), 20000).then(function (j) {
    var mp = function (r) { return { t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] || 0 }; }, b = (j && j.bars || []).map(mp); if (!b.length) throw new Error('nodata'); return { j: j, b: b, hb: (j.hbars || []).map(mp) }; }); }
  /* candles of a GM file for a timeframe: days (and weeks, months) from the daily candles; hours from the hourly ones a file may carry */
  function gmBars(r, tf) {
    if (tf.sec < 86400) return tf.sec === 3600 ? r.hb : P.aggregate(r.hb, { sec: tf.sec, ratio: tf.sec / 3600 });
    return tf.u === 'M' || tf.u === 'w' ? roll(r.b, tf) : tf.sec === 86400 ? r.b : P.aggregate(r.b, tf);
  }
  function GmFeed(sym, tf) { Base.call(this, sym, tf); this.inst = P.inst(sym); this.src = 'site'; }
  GmFeed.prototype = Object.create(Base.prototype);
  GmFeed.prototype.start = function () {
    var self = this, tf = this.tf; this.state = 'load'; this.tell('state');
    var hourly = this.inst.grp === 'crypto';
    if (tf.sec < (hourly ? 3600 : 86400) || (tf.sec < 86400 && tf.sec % 3600)) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    gmFile(this.inst.base).then(function (r) {
      if (self.dead) return; self.meta = { status: r.j.status, src: tf.sec < 86400 && r.j.hsrc ? r.j.hsrc : r.j.src, last_ok: r.j.last_ok };
      self.state = 'snap'; self.setBars(gmBars(r, tf)); self.tell('state');
      if (hourly && !self.poller) self.poller = setInterval(function () { if (!document.hidden && !self.dead) self.start(); }, 600000);
    }).catch(function () { if (self.dead || self.bars.length) return; self.state = 'error'; self.err = 'nodata'; self.tell('state'); });
  };
  GmFeed.prototype.stop = function () { this.dead = true; clearInterval(this.poller); delete FEEDS[this.key]; };

  /* ---------------------------------------------------------------- tether's toman rate: daily closes + today's live price */
  var RATE = { pts: null, live: null, ready: null, users: 0, poller: null, subs: [] };
  function rateLoad() {
    if (!RATE.ready) RATE.ready = tgHist('crypto-tether-irr', '1D').then(function (j) {
      var pts = []; for (var i = 0; i < j.t.length; i++) if (j.c[i] > 0) pts.push([j.t[i] + 86400, j.c[i] / 10]);
      pts.sort(function (a, b) { return a[0] - b[0] }); RATE.pts = pts; return pts;
    }).catch(function () {                                              /* tgju out of reach: the site's daily tether series */
      return P.getJSON('/data/iran_daily.json?v=' + Math.floor(Date.now() / 6e5)).then(function (j) {
        var s = j && j.series && j.series.USDT; if (!s) throw new Error('no rate');
        RATE.pts = Object.keys(s).sort().map(function (d) { return [Date.parse(d + 'T00:00:00Z') / 1000 + 86400, s[d]]; }); RATE.site = true; return RATE.pts;
      });
    }).catch(function (e) { RATE.ready = null; throw e; });
    return RATE.ready;
  }
  function rateLive() {
    return tgLast('crypto-tether-irr').then(function (x) {
      var v = x.p / 10; RATE.live = [x.t, v]; RATE.subs.slice().forEach(function (f) { try { f(); } catch (e) { } }); return v;
    }, function () { return null; });
  }
  function rateUse(on) {
    RATE.users += on ? 1 : -1;
    if (RATE.users > 0 && !RATE.poller) { rateLive(); RATE.poller = setInterval(function () { if (!document.hidden) rateLive(); }, P.saver ? 120000 : 20000); }
    if (RATE.users <= 0 && RATE.poller) { clearInterval(RATE.poller); RATE.poller = null; RATE.users = 0; }
  }
  /* tether in toman at time t (seconds): straight line between daily closes, then to today's live price */
  function rateAt(t) {
    var a = RATE.pts; if (!a || !a.length) return RATE.live ? RATE.live[1] : null;
    var pts = a, n = pts.length;
    if (RATE.live && RATE.live[0] > pts[n - 1][0]) { pts = pts.concat([RATE.live]); n++; }
    if (t <= pts[0][0]) return pts[0][1];
    if (t >= pts[n - 1][0]) return pts[n - 1][1];
    var lo = 0, hi = n - 1; while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (pts[mid][0] <= t) lo = mid; else hi = mid; }
    var p0 = pts[lo], p1 = pts[hi]; return p0[1] + (p1[1] - p0[1]) * (t - p0[0]) / (p1[0] - p0[0]);
  }
  P.rateAt = rateAt; P._rate = RATE;
  /* the rate a quote currency is worked out with: tether's toman rate above, any other currency from fx.js; the
     visitor's own rate, when they typed one, wins for either */
  var QR = {};
  function quoteRate(code) {
    if (QR[code]) return QR[code];
    if (code !== 'IRT') return (QR[code] = P.fx.rate(code));
    return (QR[code] = {
      code: 'IRT', subs: RATE.subs,
      load: function () { return P.fx && P.fx.ownVal('IRT') != null ? Promise.resolve(true) : rateLoad(); },
      at: function (t) { var o = P.fx ? P.fx.ownVal('IRT') : null; return o != null ? o : rateAt(t); },
      use: function (on) { rateUse(on); },
      notify: function () { RATE.subs.slice().forEach(function (f) { try { f(); } catch (e) { } }); },
      source: function () { return P.fx && P.fx.ownVal('IRT') != null ? 'own' : 'tgju'; }
    });
  }
  P.quoteRate = quoteRate;
  function conv(b, sec, R) { var r = R.at(b.t + sec / 2); return r ? { t: b.t, o: b.o * r, h: b.h * r, l: b.l * r, c: b.c * r, v: b.v } : null; }
  function toToman(b, sec) { return conv(b, sec, quoteRate('IRT')); }

  /* ---------------------------------------------------------------- <COIN>_IRT and <COIN>_<CUR>: a Binance feed × the rate */
  function IrtFeed(sym, tf) { Base.call(this, sym, tf); this.inst = P.inst(sym); this.R = quoteRate(this.inst.quote); this.src = this.inst.kind === 'irt' ? 'irt' : 'fiat'; this.full = false; }
  IrtFeed.prototype = Object.create(Base.prototype);
  IrtFeed.prototype.start = function () {
    var self = this, R = this.R; this.state = 'load'; this.tell('state'); R.use(true); this.rated = true;
    /* a new rate (today's live toman, a new day's reference rate, the visitor's own): the latest bar follows it; a
       rate the visitor typed or removed changes the whole history, so every bar is worked out again */
    this.onRate = function () {
      var B = self.bf && self.bf.bars; if (!B || !B.length) return;
      var own = P.fx ? P.fx.ownVal(self.inst.quote) : null;
      if (own !== self.lastOwn) { self.lastOwn = own; self.convAll(); self.tell('reset'); return; }
      self.convOne(B[B.length - 1], false);
    };
    R.subs.push(this.onRate);
    R.load().then(function () {
      if (self.dead) return;
      self.lastOwn = P.fx ? P.fx.ownVal(self.inst.quote) : null;
      self.sub = P.feedUsdt(self.inst.base, self.tf.id, function (what, F, x) {
        self.bf = F; self.full = F.full; self.busy = F.busy;
        if (what === 'reset' || what === 'more') { self.convAll(); self.tell(what === 'more' ? 'more' : 'reset', x); }
        else if (what === 'tick') self.convOne(x.bar, x.closed, x.isNew);
        else if (what === 'state') { self.state = F.state; self.tell('state'); }
      });
      if (!self.sub) throw new Error('tf');
    }).catch(function () {
      if (self.dead) return; self.state = 'error'; self.err = 'rate'; self.tell('state');
      clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs && !self.sub) { var i = R.subs.indexOf(self.onRate); if (i >= 0) R.subs.splice(i, 1); R.use(false); self.start(); } }, 60000);
    });
  };
  IrtFeed.prototype.convAll = function () {
    var B = this.bf.bars, sec = this.tf.sec, out = [];
    for (var i = 0; i < B.length; i++) { var b = conv(B[i], sec, this.R); if (b) out.push(b); }
    this.bars = out; this.state = this.bf.state; this.at = Date.now();
  };
  IrtFeed.prototype.convOne = function (bar, closed, isNew) {
    var b = conv(bar, this.tf.sec, this.R); if (!b) return;
    var bars = this.bars, lb = bars[bars.length - 1];
    if (lb && lb.t === b.t) bars[bars.length - 1] = b; else if (!lb || b.t > lb.t) { bars.push(b); isNew = true; } else return;
    this.at = Date.now(); this.tell('tick', { bar: b, isNew: !!isNew, closed: !!closed });
  };
  IrtFeed.prototype.more = function () { return this.bf ? this.bf.more() : Promise.resolve(false); };
  IrtFeed.prototype.catchup = function () { if (this.bf) this.bf.catchup(); };
  IrtFeed.prototype.stop = function () {
    this.dead = true; if (this.sub) this.sub.off(); var i = this.R.subs.indexOf(this.onRate); if (i >= 0) this.R.subs.splice(i, 1);
    if (this.rated) this.R.use(false); clearTimeout(this.retryT); delete FEEDS[this.key];
  };

  /* ---------------------------------------------------------------- USDT_<CUR>: the reference rate as a chart (one value a day).
     Always the reference series, never the visitor's own rate (a typed rate has no history to draw) */
  function rateBars(R, tf) {
    var a = R.pts || [], base = [];
    for (var i = 0; i < a.length; i++) { var t = a[i][0] - 86400, v = a[i][1]; base.push({ t: t, o: v, h: v, l: v, c: v, v: 0 }); }
    return tf.sec === 86400 ? base : P.aggregate(base, tf);
  }
  function FxrFeed(sym, tf) { Base.call(this, sym, tf); this.inst = P.inst(sym); this.R = P.fx.rate(this.inst.quote); this.src = 'fxr'; }
  FxrFeed.prototype = Object.create(Base.prototype);
  FxrFeed.prototype.start = function () {
    var self = this, R = this.R; this.state = 'load'; this.tell('state');
    if (this.tf.sec < 86400) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    R.use(true); this.rated = true;
    this.onRate = function () { if (R.pts && R.pts.length) self.setBars(rateBars(R, self.tf)); };
    R.subs.push(this.onRate);
    R.load().then(function () {
      if (self.dead) return;
      if (!R.pts || !R.pts.length) throw new Error('no reference rate');
      self.state = 'snap'; self.setBars(rateBars(R, self.tf)); self.tell('state');
    }).catch(function () { if (self.dead) return; self.state = 'error'; self.err = 'rate'; self.tell('state'); });
  };
  FxrFeed.prototype.stop = function () {
    this.dead = true; if (this.onRate) { var i = this.R.subs.indexOf(this.onRate); if (i >= 0) this.R.subs.splice(i, 1); }
    if (this.rated) this.R.use(false); delete FEEDS[this.key];
  };

  /* ---------------------------------------------------------------- FX_<BASE><QUOTE>: one world currency against another.
     Both sides come from the site's own daily reference rates (data/fx/<CUR>.json, scripts/fx_rates.py: the European
     Central Bank's reference rates, the exchange-api dataset for currencies the ECB does not quote). Each file says how
     many units of that currency one tether bought that day, so a cross is one divided by the other and the tether
     cancels out exactly. The dollar's own file is data/fx/USDT.json — "USD per 1 USDT" — which is that same quantity
     for the dollar, so it is the dollar's series here.
     What this is, and is not: one value a day, so a daily candle is a single point (the chart draws these as a line by
     default) while a weekly or monthly candle is a real open/high/low/close of the days inside it. These are reference
     rates published once a day, not a broker's tick data: there is no intraday forex here and none is invented. A pair
     only goes back as far as the later of its two files — against the dollar that is 2 March 2024, between two ECB
     currencies it is 2017. Before that there is no rate, so there is no candle. */
  function xrate(code) { return P.fx.rate(code === 'USD' ? 'USDT' : code); }
  function crossBars(RB, RQ, tf) {
    var a = RB.pts || [], b = RQ.pts || [], out = [], Q = {}, i;
    /* only the days both sides really published: both files are daily values on the same UTC midnight grid, so the two
       are matched day by day and nothing is interpolated or held forward across the pair. Where the ECB publishes and
       the other dataset does not (or the reverse) that day simply has no bar — weekends and holidays included, which is
       when the currency market is shut anyway. */
    var has = Object.prototype.hasOwnProperty;
    for (i = 0; i < b.length; i++) Q[b[i][0]] = b[i][1];
    for (i = 0; i < a.length; i++) {
      var t = a[i][0], vb = a[i][1], vq = has.call(Q, t) ? +Q[t] : 0;
      if (!(vb > 0) || !(vq > 0)) continue;
      var v = vq / vb;                                                 /* units of the quote currency for one of the base */
      out.push({ t: t - 86400, o: v, h: v, l: v, c: v, v: 0 });
    }
    /* a day is one value, so only a longer bar has a real open/high/low/close: the days inside it, by the calendar
       (roll) for weeks and months, by the plain grid for 2d, 3d and the like */
    if (tf.sec === 86400) return out;
    if (tf.u === 'w' || tf.u === 'M') return roll(out, tf);
    return P.aggregate(out, { id: tf.id, u: tf.u, sec: tf.sec, ratio: 2 });   /* ratio 2: aggregate by the plain grid, not "already native" */
  }
  /* ---------------------------------------------------------------- real forex candles (owner 2026-12-20: «کندل ها رو درست
     کن در کل بازار فارکس»). The pairs in FXR have their own open, high, low and close in the site's store, data/fxo
     (scripts/fx_ohlc.py, Dukascopy Bank's free bid-price feed, read every hour, with Dukascopy's own traded volume):
     15-minute candles (gold and silver since 2025, the currencies since September 2026), 1-hour candles since 2019 and daily
     candles built from them with the forex day (17:00 to 17:00 New York). Every timeframe from 15 minutes up is built from
     them (weeks start on Monday, as on TradingView). The yuan, rupee, real, won and rouble have no free candles, so those
     pairs keep the daily reference rates below, as does any pair the store has not got yet. */
  var FXR = ['EURUSD', 'USDJPY', 'GBPUSD', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'EURGBP', 'GBPJPY', 'EURCHF', 'AUDJPY',
    'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD', 'AUDNZD', 'GBPAUD', 'GBPCAD', 'USDTRY', 'USDMXN', 'USDZAR', 'USDSEK', 'USDNOK', 'USDPLN',
    'XAUUSD', 'XAGUSD'];
  var FXO = null, FXO_AT = 0, FXW0 = 345600;                           /* 1970-01-05, a Monday */
  /* owner 2026-12-23 (Omid Dabbaghchi Mokri): «دادهای طلا روتایم فریم های اصلی دقیق نیست و آپدیت نیست». The world ounce of
     gold and silver in dollars is real spot now, as on TradingView's OANDA:XAUUSD: Dukascopy's bid candles from the store
     (15 minutes since 2025, hours since 2019, the forex day), and the bar still open from the site's own server, which
     reads Swissquote's public bid every few seconds (no free live gold price answers a browser directly). */
  /* owner 2026-12-24 (Omid Dabbaghchi Mokri): his main indicators on 15 minutes, 1 hour, 4 hours and the day on every market.
     The currency pairs of the store keep quarters too, since September 2026, and get their open bar from the same server. */
  var M15 = {}, SPOT = 'https://77-216-236-152.sslip.io/v1/candles?s=FX_';
  FXR.forEach(function (p) { M15[p] = 1; });
  /* intraday bars from 2 hours to 12 start with the forex day at 17:00 New York, as on TradingView and the brokers
     (a 4-hour chart: 17:00, 21:00, 01:00 … New York); New York's offset is read once per day, daylight saving included */
  var NYO = {}, NYF = null;
  function nyOff(t) {
    var k = Math.floor(t / 86400); if (NYO[k] != null) return NYO[k];
    var o = 18000;
    try {
      NYF = NYF || new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      var u = (k * 86400 + 43200) * 1000, q = {}; NYF.formatToParts(new Date(u)).forEach(function (p) { q[p.type] = +p.value; });
      var loc = Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute); o = Math.round((u - loc) / 1000);
    } catch (e) { }
    return (NYO[k] = o);
  }
  function fxDay0(t) { var o = nyOff(t), s = t - o + 25200; return s - ((s % 86400) + 86400) % 86400 - 25200 + o; }
  P.fxDay0 = fxDay0;
  function fxoIndex() {
    if (FXO && Date.now() - FXO_AT > 6e5) FXO = null;
    if (!FXO) { FXO_AT = Date.now(); FXO = P.getJSON('/data/fxo/index.json?v=' + Math.floor(Date.now() / 6e5), 8000).then(function (j) { return j && j.s ? j : null; }, function () { FXO = null; return null; }); }
    return FXO;
  }
  function fxoChunks(base, a, b) {
    var d = new Date(a * 1000), e = new Date(b * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth(), ey = e.getUTCFullYear(), em = e.getUTCMonth(), out = [];
    if (base === '15m') { for (var w = a - (((a - FXW0) % 604800) + 604800) % 604800; w <= b; w += 604800) out.push(new Date(w * 1000).toISOString().slice(0, 10)); }
    else if (base === '1h') { while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + (m < 9 ? '0' : '') + (m + 1)); if (++m > 11) { m = 0; y++; } } }
    else for (; y <= ey; y++) out.push(String(y));
    return out;
  }
  /* at least `need` stored candles before `before` (null: the newest), whole chunks, newest first */
  function fxoRows(pair, base, need, before) {
    return fxoIndex().then(function (ix) {
      var e = ix && ix.s[pair] && ix.s[pair][base]; if (!e) throw new Error('not stored');
      if (!before && e[1] < Date.now() / 1000 - 5 * 86400) throw new Error('not filled yet');   /* its history is still being read in */
      var hi = before ? Math.min(e[1], before - 1) : e[1]; if (hi < e[0]) return { rows: [], done: true };
      var keys = fxoChunks(base, e[0], hi), i = keys.length, got = [], newest = fxoChunks(base, e[1], e[1])[0];
      function next() {
        if (i <= 0 || got.length >= need) return { rows: got, done: i <= 0 };
        var k = keys[--i];
        return P.storeFile('/data/fxo/' + pair + '/' + base + '/' + k + '.json', k === newest ? '?v=' + encodeURIComponent(ix.t || e[1]) : '', 15000).then(function (a) {
          var r = (Array.isArray(a) ? a : []).filter(function (x) { return x && x[0] <= hi && x[4] > 0; }).map(function (x) { return { t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: +x[5] || 0 }; });
          got = r.concat(got); return next();
        }, function () {
          /* a week the store has not read in yet (spot silver's quarters fill in over a few runs): older history stops
             there once newer candles came, rather than the whole chart failing (Omid Dabbaghchi Mokri, 2026-12-23) */
          if (got.length) { i = 0; return { rows: got, done: true }; }
          return next();
        });
      }
      return next();
    });
  }
  function fxoBars(rows, tf, bsec) {
    if (tf.sec === bsec && !tf.mon) return rows.slice();
    if (tf.sec < 86400 && !tf.mon && tf.u !== 'w' && tf.u !== 'd') {
      var o2 = [], c2 = null, d0 = null, dEnd = -1;
      for (var j = 0; j < rows.length; j++) {
        var r = rows[j];
        if (r.t >= dEnd || r.t < d0) { d0 = fxDay0(r.t); dEnd = d0 + 86400; }
        var kk = d0 + Math.floor((r.t - d0) / tf.sec) * tf.sec;
        if (!c2 || c2.t !== kk) { c2 = { t: kk, o: r.o, h: r.h, l: r.l, c: r.c, v: r.v }; o2.push(c2); }
        else { if (r.h > c2.h) c2.h = r.h; if (r.l < c2.l) c2.l = r.l; c2.c = r.c; c2.v += r.v; }
      }
      return o2;
    }
    if (tf.u === 'w') {
      var out = [], cur = null;
      for (var i = 0; i < rows.length; i++) {
        var b = rows[i], k = b.t - (((b.t - FXW0) % tf.sec) + tf.sec) % tf.sec;
        if (!cur || cur.t !== k) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; out.push(cur); }
        else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; cur.v += b.v; }
      }
      return out;
    }
    return P.aggregate(rows, { id: tf.id, u: tf.u, sec: tf.sec, ratio: 2, mon: tf.u === 'M' ? (tf.mon || tf.n) : 0 });
  }
  P.fxoIndex = fxoIndex;
  P._fxDay = function (t) { return Math.floor((t - nyOff(t) + 25200) / 86400); };      /* the forex day a moment (seconds) belongs to, for keep.js */

  function Fx2Feed(sym, tf) {
    Base.call(this, sym, tf); this.inst = P.inst(sym);
    this.RB = xrate(this.inst.base); this.RQ = xrate(this.inst.quote); this.src = 'fx2';
    this.pair = this.inst.base + this.inst.quote; this.real = FXR.indexOf(this.pair) >= 0;
  }
  Fx2Feed.prototype = Object.create(Base.prototype);
  Fx2Feed.prototype.start = function () {
    var self = this, tf = this.tf;
    if (!this.real) return this.startRef();
    var q15 = !!M15[this.pair] && tf.sec < 3600 && tf.sec % 900 === 0 && !tf.dec;
    if (!q15 && (tf.sec < 3600 || (tf.sec < 86400 && tf.sec % 3600 && !tf.dec))) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    this.state = 'load'; this.tell('state');
    var base = q15 ? '15m' : tf.sec >= 86400 ? '1d' : '1h', bsec = q15 ? 900 : base === '1d' ? 86400 : 3600, need = Math.min(60000, 1500 * Math.ceil(tf.sec / bsec));
    this.fbase = base; this.fbsec = bsec; this.fneed = need;
    fxoRows(this.pair, base, need, null).then(function (S) {
      if (self.dead) return;
      if (!S.rows.length) throw new Error('empty');
      self.rows = S.rows; self.full = S.done; self.fxo = true;
      self.state = 'snap'; self.setBars(fxoBars(S.rows, tf, bsec)); self.tell('state'); self.poll(); if (M15[self.pair]) self.spot();
    }).catch(function () { if (self.dead) return; if (self.inst.metal || tf.sec < 86400) { self.state = 'error'; self.err = 'nodata'; self.tell('state'); return; } self.real = false; self.startRef(); });
  };
  /* gold and silver: the bars the store has not got yet (the last hour or two, and the bar still open) from the site's
     server every 5 seconds, built there from the same store and Swissquote's live bid; the server's answer for a bar
     replaces the store's, newer bars are added. A server that does not answer leaves the store's bars as they are. */
  Fx2Feed.prototype.spot = function () {
    var self = this; clearTimeout(this.st);
    if (this.dead) return;
    if (document.hidden) { this.st = setTimeout(function () { self.spot(); }, 5000); return; }
    P.getJSON(SPOT + this.pair + '&tf=' + encodeURIComponent(this.tf.id), 9000).then(function (j) {
      if (self.dead || !j || !Array.isArray(j.k) || !self.bars.length) return;
      var bars = self.bars, last = bars[bars.length - 1].t, from = last - 3 * self.tf.sec, add = [], ch = false, i, k;
      for (i = 0; i < j.k.length; i++) {
        k = j.k[i]; var t = Math.floor(+k[0] / 1000), b = { t: t, o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] || 0 };
        if (!(t >= from) || !(b.o > 0 && b.h > 0 && b.l > 0 && b.c > 0)) continue;
        add.push(b);
      }
      if (!add.length) return;
      var m = {}; for (i = Math.max(0, bars.length - 10); i < bars.length; i++) m[bars[i].t] = i;
      add.forEach(function (b) {
        var ix = m[b.t];
        if (ix != null) { var a = bars[ix]; if (a.o !== b.o || a.h !== b.h || a.l !== b.l || a.c !== b.c) { bars[ix] = b; ch = true; } }
        else if (b.t > bars[bars.length - 1].t) { bars.push(b); ch = true; }
      });
      self.live = true; if (self.state !== 'poll') { self.state = 'poll'; self.tell('state'); }   /* read every few seconds */
      if (ch) { self.at = Date.now(); self.tell('tick', { bar: bars[bars.length - 1], isNew: false, closed: false }); self.tell('reset'); }
    }).catch(function () { if (!self.dead && self.state === 'poll') { self.state = 'snap'; self.tell('state'); } }).then(function () { if (!self.dead) self.st = setTimeout(function () { self.spot(); }, 5000); });
  };
  /* the store is read again every 10 minutes (it changes once an hour): the newest candles replace the ones shown */
  Fx2Feed.prototype.poll = function () {
    var self = this; clearTimeout(this.pt);
    this.pt = setTimeout(function () {
      if (self.dead) return; FXO = null;
      fxoRows(self.pair, self.fbase, 1, null).then(function (S) {
        if (self.dead || !S.rows.length || !self.rows) return;
        var cut = S.rows[0].t, keep = self.rows.filter(function (b) { return b.t < cut; }), all = keep.concat(S.rows);
        var a = self.rows[self.rows.length - 1], z = all[all.length - 1];
        if (all.length !== self.rows.length || a.t !== z.t || a.c !== z.c || a.h !== z.h || a.l !== z.l) {
          self.rows = all; var nb = fxoBars(all, self.tf, self.fbsec);
          /* the live bars the server gave after the store's last one stay until the store has them */
          if (self.live && nb.length) { var zt = nb[nb.length - 1].t; nb = nb.concat(self.bars.filter(function (b) { return b.t > zt; })); }
          self.setBars(nb);
        }
      }).catch(function () { }).then(function () { self.poll(); });
    }, 6e5);
  };
  Fx2Feed.prototype.more = function () {
    var self = this;
    if (!this.fxo || this.busy || this.full || !this.rows || !this.rows.length) return Promise.resolve(false);
    this.busy = true;
    return fxoRows(this.pair, this.fbase, this.fneed, this.rows[0].t).then(function (S) {
      self.busy = false;
      if (!S.rows.length) { self.full = true; return false; }
      var before = self.bars.length;
      self.rows = S.rows.concat(self.rows); if (S.done) self.full = true;
      self.bars = fxoBars(self.rows, self.tf, self.fbsec); self.tell('more', self.bars.length - before); return true;
    }, function () { self.busy = false; return false; });
  };
  Fx2Feed.prototype.startRef = function () {
    var self = this, RB = this.RB, RQ = this.RQ; this.state = 'load'; this.tell('state'); this.src = 'fx2';
    if (this.tf.sec < 86400) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    RB.use(true); RQ.use(true); this.rated = true;
    this.onRate = function () { if (RB.pts && RB.pts.length && RQ.pts && RQ.pts.length) self.setBars(crossBars(RB, RQ, self.tf)); };
    RB.subs.push(this.onRate); RQ.subs.push(this.onRate);
    Promise.all([RB.load(), RQ.load()]).then(function () {
      if (self.dead) return;
      if (!RB.pts || !RB.pts.length || !RQ.pts || !RQ.pts.length) throw new Error('no reference rate');
      var bars = crossBars(RB, RQ, self.tf);
      if (!bars.length) throw new Error('no overlapping day');
      self.state = 'snap'; self.setBars(bars); self.tell('state');
    }).catch(function () { if (self.dead) return; self.state = 'error'; self.err = 'rate'; self.tell('state'); });
  };
  Fx2Feed.prototype.stop = function () {
    this.dead = true; clearTimeout(this.pt); clearTimeout(this.st);
    if (this.onRate) [this.RB, this.RQ].forEach(function (R) { var i = R.subs.indexOf(this.onRate); if (i >= 0) R.subs.splice(i, 1); }, this);
    if (this.rated) { this.RB.use(false); this.RQ.use(false); }
    delete FEEDS[this.key];
  };
  /* where a cross rate's two sides come from, in the words the page shows */
  P.fx2Source = function (sym) {
    var I = P.inst(sym); if (!I || I.kind !== 'fx2') return '';
    if (FXR.indexOf(I.base + I.quote) >= 0 && !Object.keys(FEEDS).some(function (k) { return k.indexOf(sym + '|') === 0 && FEEDS[k].real === false; })) return 'Dukascopy';
    var a = xrate(I.base).source(), b = xrate(I.quote).source();
    return a && b ? (a === b ? a : a + ' × ' + b) : (a || b || '');
  };
  /* the ten pairs the world trades most, then the crosses that follow them (BIS triennial survey order) */
  var FXP = ['EURUSD', 'USDJPY', 'GBPUSD', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'EURGBP', 'GBPJPY',
    'EURCHF', 'AUDJPY', 'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD', 'AUDNZD', 'GBPAUD', 'GBPCAD', 'USDCNY',
    'USDTRY', 'USDINR', 'USDBRL', 'USDMXN', 'USDZAR', 'USDSEK', 'USDNOK', 'USDPLN', 'USDKRW', 'USDRUB'];
  P.fxPairs = function () { return FXP.map(function (p) { return 'FX_' + p; }); };

  /* ---------------------------------------------------------------- P.feed for every kind of symbol */
  /* ---------------------------------------------------------------- <COIN>_F1: the front quarterly future as one continuous chart.
     Source: Bybit's coin-margined quarterlies (BTCUSD + H/M/U/Z + year), reachable where Binance futures is not. A bar
     belongs to the contract that is still trading when the bar closes; the roll is at expiry (the last Friday of March,
     June, September and December, 08:00 UTC). B-ADJ (back-adjustment, as TradingView): at each roll the gap between the
     next contract and the expiring one, at the expiring one's last bar, is added to every bar before the roll, so the
     history has no roll jumps and the latest prices are the real ones. */
  var BYB = 'https://api.bybit.com/v5/market/', FUTC = { BTC: N('بیت‌کوین', 'بیتکۆین', 'بيتكوين', 'Bitcoin'), ETH: N('اتریوم', 'ئیسیریۆم', 'إيثريوم', 'Ethereum') };
  var MCODE = { 3: 'H', 6: 'M', 9: 'U', 12: 'Z' };
  var BNAT = [86400, 43200, 21600, 14400, 7200, 3600, 1800, 900, 300, 180, 60], BIV = { 86400: 'D', 43200: '720', 21600: '360', 14400: '240', 7200: '120', 3600: '60', 1800: '30', 900: '15', 300: '5', 180: '3', 60: '1' };
  function lastFri(y, m) { var d = new Date(Date.UTC(y, m, 0, 8)); while (d.getUTCDay() !== 5) d.setUTCDate(d.getUTCDate() - 1); return d.getTime() / 1000; }
  function expiries(fromSec, toSec) {                                  /* the quarterly expiries after fromSec, through the first one after toSec */
    var out = [], y = new Date(fromSec * 1000).getUTCFullYear() - 1;
    for (; y < 2100; y++) for (var q = 3; q <= 12; q += 3) { var e = lastFri(y, q); if (e > fromSec) { out.push({ e: e, code: MCODE[q] + String(y % 100).padStart(2, '0') }); if (e > toSec) return out; } }
    return out;
  }
  P._futExp = expiries;
  function futRes(tf) {                                                 /* Bybit's interval for a timeframe, and how many of them make one bar */
    if (tf.id === '1w') return { iv: 'W', sec: 604800, n: 1 };
    if (tf.id === '1M') return { iv: 'M', sec: 2592000, n: 1 };
    if (tf.sec < 60 || tf.u === 'w' || tf.u === 'M') return null;
    for (var i = 0; i < BNAT.length; i++) if (tf.sec % BNAT[i] === 0) return { iv: BIV[BNAT[i]], sec: BNAT[i], n: tf.sec / BNAT[i] };
    return null;
  }
  function aggTo(bars, tf, r) {
    if (r.n === 1) return bars;
    var out = [], cur = null, g = { sec: tf.sec, ratio: 2 };
    bars.forEach(function (b) { var k = P.bucket(b.t, g); if (!cur || cur.t !== k) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; out.push(cur); } else { cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; cur.v += b.v; } });
    return out;
  }
  /* one contract's bars in [s, e] (seconds, bar open times), oldest first */
  function byKl(contract, iv, s, e) {
    var out = [], end = e * 1000 + 999, pages = 0;
    function page() {
      return P.getJSON(BYB + 'kline?category=inverse&symbol=' + contract + '&interval=' + iv + '&start=' + s * 1000 + '&end=' + end + '&limit=1000', 15000).then(function (j) {
        if (!j || j.retCode !== 0 || !j.result) throw new Error('bybit');
        var L = j.result.list || [];
        L.forEach(function (x) { var t = Math.floor(+x[0] / 1000); if (t >= s && t <= e) out.push({ t: t, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }); });
        if (L.length < 1000 || ++pages >= 10) return;
        end = +L[L.length - 1][0] - 1; return page();
      });
    }
    return page().then(function () { out.sort(function (a, b) { return a.t - b.t; }); return dedup(out); });
  }
  /* the continuous series from fromSec to toSec at Bybit interval r; adj: back-adjusted */
  function futChain(base, r, fromSec, toSec, adj) {
    var bs = r.sec, ex = expiries(fromSec, toSec + bs);                 /* through the contract of the bar that is open at toSec */
    var segs = ex.map(function (x, k) {
      return { c: base + 'USD' + x.code, e: x.e, s: Math.max(fromSec, k ? ex[k - 1].e - bs + 1 : fromSec), z: Math.min(toSec, x.e - bs) };
    }).filter(function (g) { return g.z >= g.s - bs; });
    return Promise.all(segs.map(function (g) {
      return byKl(g.c, r.iv, g.s - bs, Math.max(g.s, g.z)).then(function (b) { return b; }, function () { return []; });
    })).then(function (L) {
      var out = [], gaps = [], cum = 0;
      for (var k = segs.length - 1; k >= 0; k--) {
        var g = segs[k], b = L[k].filter(function (x) { return x.t >= g.s && x.t <= g.z; });
        if (!b.length) { if (k < segs.length - 1 && out.length) break; else continue; }   /* an older contract with no data: the series starts here */
        if (k < segs.length - 1 && adj) {
          var lastK = b[b.length - 1], nx = L[k + 1].filter(function (x) { return x.t <= lastK.t; }), nb = nx[nx.length - 1];
          var gap = nb && Math.abs(nb.t - lastK.t) <= bs ? nb.c - lastK.c : 0; cum += gap; gaps.push({ t: lastK.t, gap: gap, from: g.c, to: segs[k + 1].c });
        }
        out = (cum ? b.map(function (x) { return { t: x.t, o: x.o + cum, h: x.h + cum, l: x.l + cum, c: x.c + cum, v: x.v }; }) : b).concat(out);
      }
      out.sort(function (a, b) { return a.t - b.t; });
      out.gaps = gaps; out.front = segs.length ? segs[segs.length - 1] : null;
      return out;
    });
  }
  P._futChain = futChain;
  var BADJ = (function () { try { var o = JSON.parse(localStorage.getItem('ek_pro_badj') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  P.futAdj = function (sym, on) {
    if (on == null) return !!BADJ[sym];
    BADJ[sym] = !!on; try { localStorage.setItem('ek_pro_badj', JSON.stringify(BADJ)); } catch (e) { }
    return BADJ[sym];
  };
  function FutFeed(sym, tf, adj) { Base.call(this, sym, tf); this.inst = P.inst(sym); this.src = 'bybit'; this.adj = adj; this.key = sym + '|' + tf.id + (adj ? '|a' : ''); }
  FutFeed.prototype = Object.create(Base.prototype);
  /* the same contracts read by the site's own server (server/indicators), for a network Bybit does not answer (Omid Dabbaghchi Mokri) */
  function futSrv(sym, tf) {
    return P.getJSON('https://77-216-236-152.sslip.io/v1/candles?s=' + sym + '&tf=' + encodeURIComponent(tf), 15000).then(function (j) {
      return (j && Array.isArray(j.k) ? j.k : []).map(function (k) { return { t: Math.floor(+k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] || 0 }; }).filter(function (b) { return b.t > 0 && b.o > 0 && b.h > 0 && b.l > 0 && b.c > 0; });
    });
  }
  var FSRV = {};
  function futLast(s) {
    if (FSRV[s] > Date.now() - 300e3) return; FSRV[s] = Date.now();
    futSrv(s, '1d').then(function (b) { var x = b[b.length - 1]; if (x) P._tkPut(s, { c: x.c, o: x.o, h: x.h, l: x.l, q: 0, src: 'bybit', day: 1, t: (x.t + 86400) * 1000 }); }).catch(function () { FSRV[s] = Date.now() - 240e3; });
  }
  FutFeed.prototype.start = function () {
    var self = this, r = futRes(this.tf), now = Math.floor(Date.now() / 1000);
    this.state = 'load'; this.tell('state');
    if (!r) { this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    this.r = r;
    var want = Math.min(1500 * r.n, r.sec >= 86400 ? 1500 : 6000), from = now - want * r.sec;
    futChain(this.inst.base, r, from, now, this.adj).then(function (nat) {
      if (self.dead) return;
      if (!nat.length) throw new Error('empty');
      self.front = nat.front; self.gaps = nat.gaps;
      self.state = 'poll'; self.setBars(aggTo(nat, self.tf, r)); self.tell('state'); self.poll();
    }).catch(function (e) {
      if (self.dead || self.adj || self.bars.length) throw e;
      return futSrv(self.sym, self.tf.id).then(function (b) {             /* Bybit does not answer here: its candles from the site's server */
        if (self.dead) return; if (b.length < 2) throw e;
        self.state = 'snap'; self.setBars(b); self.tell('state');
        clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) self.start(); }, 300000);
      });
    }).catch(function () {
      if (self.dead) return; self.state = 'error'; self.err = 'nodata'; self.tell('state');
      clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) self.start(); }, 30000);
    });
  };
  FutFeed.prototype.poll = function () {
    var self = this; clearInterval(this.poller);
    this.poller = setInterval(function () { self.tick(); }, P.saver ? 30000 : 5000);
  };
  function curBar(now, r, lt) {                                         /* the open time of the bar now trading, and when it closes */
    if (r.iv === 'M') { var d = new Date(now * 1000), a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; return { t: a, end: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000 }; }
    var t = lt != null && now >= lt ? lt + Math.floor((now - lt) / r.sec) * r.sec : Math.floor(now / r.sec) * r.sec; return { t: t, end: t + r.sec };
  }
  FutFeed.prototype.tick = function () {
    var self = this, r = this.r, f = this.front, now = Math.floor(Date.now() / 1000);
    if (this.dead || document.hidden || !r || !f || this.busy) return;
    var lb = this.bars[this.bars.length - 1], cb = curBar(now, r, lb ? lb.t : null), cx = expiries(cb.end - 1, cb.end)[0];
    if (cx && this.inst.base + 'USD' + cx.code !== f.c) { this.start(); return; }   /* the bar now trading belongs to the next contract: roll */
    var s = lb ? lb.t : now - r.sec * r.n;
    this.busy = true;
    byKl(f.c, r.iv, s, now).then(function (nat) {
      self.busy = false; if (self.dead || !nat.length) return;
      var agg = aggTo(nat, self.tf, r);
      agg.forEach(function (b) {
        var bars = self.bars, L = bars[bars.length - 1];
        if (L && b.t < L.t) return;
        var isNew = !L || b.t > L.t; if (isNew) bars.push(b); else bars[bars.length - 1] = b;
        self.at = Date.now(); self.tell('tick', { bar: b, isNew: isNew, closed: false });
      });
    }, function () { self.busy = false; });
  };
  FutFeed.prototype.stop = function () { this.dead = true; clearInterval(this.poller); clearTimeout(this.retryT); delete FEEDS[this.key]; };
  function futHist(I, tfId, startMs, endMs) {
    var tf = P.parseTF(tfId), r = tf && futRes(tf); if (!r) return Promise.reject(new Error('tf'));
    return futChain(I.base, r, Math.floor(startMs / 1000), Math.floor(endMs / 1000), !!BADJ[I.sym]).then(function (nat) { return aggTo(nat, tf, r); });
  }
  /* list prices for futures in watchlists and market watch: Bybit's ticker of the front contract */
  var FUTW = [], FUTP = null, FUTD = {};
  function futPrices() {
    if (!FUTW.length || document.hidden) return;
    var now = Math.floor(Date.now() / 1000);
    FUTW.forEach(function (s) {
      var I = P.inst(s), f = expiries(now, now)[0]; if (!I || !f) return;
      var sym = I.base + 'USD' + f.code, d0 = Math.floor(now / 86400) * 86400, D = FUTD[sym];
      /* the change counts from the start of the UTC day, as TradingView's list does: the open of today's daily bar
         (it was the 24-hour change; Omid Dabbaghchi Mokri) */
      if (!D || D.t !== d0) { FUTD[sym] = D = { t: d0 };
        P.getJSON(BYB + 'kline?category=inverse&symbol=' + sym + '&interval=D&start=' + d0 * 1000 + '&limit=1', 10000).then(function (j) {
          var k = j && j.result && j.result.list && j.result.list[0]; if (k && +k[0] === d0 * 1000 && +k[1] > 0) D.o = +k[1]; else delete FUTD[sym];
        }, function () { delete FUTD[sym]; }); }
      P.getJSON(BYB + 'tickers?category=inverse&symbol=' + sym, 10000).then(function (j) {
        var x = j && j.result && j.result.list && j.result.list[0]; if (!x || !(+x.lastPrice > 0)) throw new Error('empty');
        var c = +x.lastPrice, o = D.o > 0 ? D.o : +x.prevPrice24h || c;
        P._tkPut(s, { c: c, o: o, h: +x.highPrice24h || c, l: +x.lowPrice24h || c, q: +x.volume24h || 0, src: 'bybit', day: D.o > 0 });
      }).catch(function () { futLast(s); });
    });
  }
  var FEEDS = {}, usdtFeed = P.feed;
  P.feedUsdt = usdtFeed;
  P.feed = function (sym, tfId, fn, ex) {
    var I = P.inst(sym); if (!I) return null;
    if (I.kind === 'usdt' || I.kind === 'xq') return usdtFeed(sym, tfId, fn, I.kind === 'usdt' ? ex : null);
    var tf = P.parseTF(tfId); if (!tf) return null;
    var adj = I.kind === 'fut' && !!BADJ[sym], key = sym + '|' + tf.id + (adj ? '|a' : ''), F = FEEDS[key];
    if (!F) { F = FEEDS[key] = I.kind === 'ir' ? new IrFeed(sym, tf) : I.kind === 'fut' ? new FutFeed(sym, tf, adj) : I.kind === 'fxr' ? new FxrFeed(sym, tf) : I.kind === 'fx2' ? new Fx2Feed(sym, tf) : I.kind === 'gm' ? new GmFeed(sym, tf) : new IrtFeed(sym, tf); F.start(); }
    clearTimeout(F.killT); F.subs.push(fn); F.refs++;
    if (F.bars.length) setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('reset', F); }, 0);
    return { feed: F, off: function () {
      var i = F.subs.indexOf(fn); if (i < 0) return; F.subs.splice(i, 1);
      if (--F.refs <= 0) F.killT = setTimeout(function () { if (F.refs <= 0) F.stop(); }, 20000);
    } };
  };
  P.feedsIr = FEEDS;
  /* the Iranian feeds poll only while the tab is on screen; coming back to a tab left in the background, they read
     their history again instead of carrying on from where the page was opened */
  var irHidAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { irHidAt = Date.now(); return; }
    if (irHidAt && Date.now() - irHidAt > 60000) Object.keys(FEEDS).forEach(function (k) { try { FEEDS[k].catchup(); } catch (e) { } });
    irHidAt = 0;
  });

  /* a currency pair's or the ounce's past: the site's own candles (fxoRows), the daily reference rates for a pair without
     them. It was asked of tgju under no name, so a replay, a ratio or the seasonality of a pair never got its history
     (Omid Dabbaghchi Mokri) */
  function fx2Hist(I, tf, startMs, endMs) {
    var pair = I.base + I.quote, inside = function (b) { return b.t * 1000 >= startMs && b.t * 1000 <= endMs; };
    function ref(e) { if (I.metal || tf.sec < 86400) throw e || new Error('tf'); var RB = xrate(I.base), RQ = xrate(I.quote); return Promise.all([RB.load(), RQ.load()]).then(function () { return crossBars(RB, RQ, tf).filter(inside); }); }
    if (FXR.indexOf(pair) < 0) return Promise.resolve().then(ref);
    var q15 = tf.sec < 3600 && tf.sec % 900 === 0 && !tf.dec, base = q15 ? '15m' : tf.sec >= 86400 ? '1d' : '1h', sec = q15 ? 900 : base === '1d' ? 86400 : 3600;
    if (!q15 && (tf.sec < 3600 || (tf.sec < 86400 && tf.sec % 3600))) return Promise.reject(new Error('tf'));
    /* counted back from the end asked for; one week more, for the days a market is closed */
    var end = Math.floor(endMs / 1000) + 1, need = Math.max(1, Math.ceil((end - Math.max(startMs / 1000, 0) + 604800) / sec));
    return fxoRows(pair, base, need, end).then(function (S) { if (!S.rows.length) throw new Error('empty'); return fxoBars(S.rows, tf, sec).filter(inside); }).catch(ref);
  }

  /* history for a replay that starts before what is loaded */
  var histUsdt = P.history;
  P.history = function (sym, tfId, startMs, endMs) {
    var I = P.inst(sym), tf = P.parseTF(tfId); if (!I || !tf) return Promise.reject(new Error('sym'));
    if (I.kind === 'usdt' || I.kind === 'xq') return histUsdt(sym, tfId, startMs, endMs);
    if (I.kind === 'irt' || I.kind === 'fiat') { var R = quoteRate(I.quote); return Promise.all([R.load(), histUsdt(I.base, tfId, startMs, endMs)]).then(function (r) { return r[1].map(function (b) { return conv(b, tf.sec, R); }).filter(Boolean); }); }
    if (I.kind === 'fxr') { var X = P.fx.rate(I.quote); return X.load().then(function () { return rateBars(X, tf).filter(function (b) { return b.t * 1000 >= startMs && b.t * 1000 <= endMs; }); }); }
    if (I.kind === 'fut') return futHist(I, tfId, startMs, endMs);
    if (I.kind === 'gm') { if (tf.sec < (I.grp === 'crypto' ? 3600 : 86400) || (tf.sec < 86400 && tf.sec % 3600)) return Promise.reject(new Error('tf')); return gmFile(I.base).then(function (r) { var f = function (x) { return x.t * 1000 >= startMs && x.t * 1000 <= endMs; }; return gmBars({ b: r.b.filter(f), hb: r.hb.filter(f) }, tf); }); }
    if (I.kind === 'fx2') return fx2Hist(I, tf, startMs, endMs);
    var nr = tgRes(tf); if (!nr) return Promise.reject(new Error('tf'));
    return tgHist(I.grade, nr[1]).then(function (j) {
      var base = []; for (var i = 0; i < j.t.length; i++) if (j.c[i] > 0 && j.t[i] * 1000 >= startMs && j.t[i] * 1000 <= endMs) base.push({ t: j.t[i], o: j.o[i] / I.div, h: j.h[i] / I.div, l: j.l[i] / I.div, c: j.c[i] / I.div, v: 0 });
      base.sort(function (a, b) { return a.t - b.t; }); base = dedup(base); return nr[0] === tf.sec ? base : P.aggregate(base, tf);
    });
  };

  var firstUsdt = P.firstBars;
  P.firstBars = function (sym, tfId) {
    var I = P.inst(sym), tf = P.parseTF(tfId); if (!I || !tf) return Promise.reject(new Error('sym'));
    if (I.kind === 'usdt' || I.kind === 'xq') return firstUsdt(sym, tfId);
    if (I.kind === 'fut') return futHist(I, tfId, Date.now() - 5 * 365 * 86400e3, Date.now()).then(function (b) { return b.slice(0, 1000); });
    if (I.kind === 'irt' || I.kind === 'fiat') { var R = quoteRate(I.quote); return Promise.all([R.load(), firstUsdt(I.base, tfId)]).then(function (r) { return r[1].map(function (b) { return conv(b, tf.sec, R); }).filter(Boolean); }); }
    return P.history(sym, tfId, 0, Date.now()).then(function (b) { return b.slice(0, 1000); });
  };

  /* ---------------------------------------------------------------- prices for lists: tgju's table of every price, and coins × rate */
  var IRW = [], IRTW = [], IRP = null, ALL = null;
  function allTable() {
    var i = 0;
    function next() { if (i >= TGA.length) return Promise.reject(new Error('tgju')); return P.getJSON(TGA[i++] + '?v=' + Math.floor(Date.now() / 30000), 15000).catch(next); }
    return next().then(function (j) { if (!j || !j.current) throw new Error('bad'); ALL = j.current; return ALL; });
  }
  /* when tgju last changed a price (its table says it in Tehran's time), so a closed market shows the age of its price */
  function tehMs(ts) { var m = /^(20\d\d-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)$/.exec(String(ts || '')), t = m ? Date.parse(m[1] + 'T' + m[2] + 'Z') - TEH * 1000 : 0; return t > 0 ? t : 0; }
  /* price and change from the last two real daily closes (tgju's fill-in number left out) */
  var HPX = {}, HQ = [], HN = 0;                            /* three at a time, a fund at most every 5 minutes */
  function histPx(s, I) { if (HPX[s] > Date.now() - 300e3) return; HPX[s] = Date.now(); HQ.push([s, I]); histNext(); }
  function histNext() { while (HN < 3 && HQ.length) { var q = HQ.shift(); HN++; histOne(q[0], q[1]).then(function () { HN--; histNext(); }); } }
  function histOne(s, I) {
    return tgHist(I.grade, '1D').then(function (j) {
      var K = BOGUS[I.grade], by = {};                     /* one close per day, tgju's fill-in number left out */
      j.t.forEach(function (t, i) { if (j.c[i] > 0 && +j.c[i] !== +K) by[Math.floor(t / 86400)] = j.c[i]; });
      var ds = Object.keys(by).map(Number).sort(function (a, b) { return a - b; }), m = ds.length; if (m < 2) return;
      var c1 = by[ds[m - 1]] / I.div, c0 = by[ds[m - 2]] / I.div;
      P._tkPut(s, { c: c1, o: c0, h: Math.max(c0, c1), l: Math.min(c0, c1), q: 0, src: 'tgju', t: (ds[m - 1] + 1) * 864e5 });
    }, function () { HPX[s] = Date.now() - 280e3; });              /* no answer: asked again in 20 seconds, not in 5 minutes */
  }
  /* rows of a list that are not on screen, one price each from the same table (keep.js) */
  var IRMORE = {};
  P._irAsk = function (l) { l.forEach(function (s) { IRMORE[s] = 1; }); if (l.length) irPrices(); };
  function irPrices() {
    var more = Object.keys(IRMORE); if ((!IRW.length && !more.length) || document.hidden) return;
    allTable().then(function (cur) {
      IRMORE = {}; IRW.concat(more.filter(function (s) { return IRW.indexOf(s) < 0; })).forEach(function (s) {
        var I = P.inst(s), x = I && cur[I.grade]; if (!x) { if (I) histPx(s, I); return; }   /* a market (a fund, a silver price) tgju's table leaves out: its last two daily closes (Omid Dabbaghchi Mokri) */
        var c = num(x.p) / I.div, ch = (+x.dp || 0) * (x.dt === 'low' ? -1 : 1);
        /* an IME fund whose table shows tgju's fill-in number (or a jump no fund makes in a day): its price and change
           come from the last two real daily closes instead */
        if (I.daily && (I.grp === 'goldfund' || I.grp === 'silverfund') && (FUNDEND[I.grade] || Math.abs(ch) > 15 || !ch || BOGUS[I.grade] === num(x.p))) {
          histPx(s, I);
          return;
        }
        /* the day's high and low from the table only where they hold the open and the price (the bubble's never do) */
        var o = c / (1 + ch / 100), hi = Math.max(o, c), lo = Math.min(o, c), th = num(x.h) / I.div, tl = num(x.l) / I.div;
        P._tkPut(s, { c: c, o: o, h: !BODY_ONLY[I.grade] && th >= hi ? th : hi, l: !BODY_ONLY[I.grade] && tl > 0 && tl <= lo ? tl : lo, q: 0, src: 'tgju', t: tehMs(x.ts) });
      });
    }, function () { });
  }
  /* a coin in toman or another currency: the coin's Binance ticker × the rate now (and × the rate a day ago for the
     24-hour open, so the change includes the currency's own move, as it does for anyone holding that currency) */
  function irtPrice(s) {
    var I = P.inst(s); if (!I) return;
    var R = quoteRate(I.quote), now = Date.now() / 1000, r = R.at(now), r0 = R.at(now - 86400);
    if (I.kind === 'fxr') { var f = R.ref(now), f0 = R.ref(now - 86400); if (f && f0) P._tkPut(s, { c: f, o: f0, h: Math.max(f, f0), l: Math.min(f, f0), q: 0, src: 'fxr' }); return; }
    var b = P.tickers.d[I.base];
    if (!b || !r || !r0) return;
    P._tkPut(s, { c: b.c * r, o: b.o * r0, h: b.h * r, l: b.l * r, q: b.q * r, src: I.kind === 'irt' ? 'irt' : 'fiat', t: b.t, kept: b.kept });
  }
  P.tickers.on(function (sym) { if (!IRTW.length || P.inst(sym) && P.inst(sym).kind !== 'usdt') return; IRTW.forEach(function (s) { if (P.inst(s).base === sym) irtPrice(s); }); });
  /* the same, worked out on demand and not kept (the market-watch table shows 600 coins: only the ones on screen stream) */
  P.locTicker = function (s) {
    var I = P.inst(s); if (!I || (I.kind !== 'irt' && I.kind !== 'fiat')) return null;
    var b = P.tickers.d[I.base], R = quoteRate(I.quote), now = Date.now() / 1000, r = R.at(now), r0 = R.at(now - 86400);
    if (!b || !r || !r0 || !(b.o > 0)) return null;
    var c = b.c * r, o = b.o * r0;
    return { c: c, o: o, h: b.h * r, l: b.l * r, q: b.q * r, chg: (c / o - 1) * 100, src: I.kind === 'irt' ? 'irt' : 'fiat', t: b.t, kept: b.kept };
  };
  var LOCQ = {};                                                       /* quote currencies in use by the lists, and their rate listeners */
  function locQuotes(list) {
    var want = {}; list.forEach(function (s) { want[P.inst(s).quote] = 1; });
    Object.keys(LOCQ).forEach(function (q) { if (!want[q]) { var R = quoteRate(q), i = R.subs.indexOf(LOCQ[q]); if (i >= 0) R.subs.splice(i, 1); R.use(false); delete LOCQ[q]; } });
    Object.keys(want).forEach(function (q) {
      if (LOCQ[q]) return;
      var R = quoteRate(q); LOCQ[q] = function () { IRTW.forEach(function (s) { if (P.inst(s).quote === q) irtPrice(s); }); };
      R.subs.push(LOCQ[q]); R.use(true);
      R.load().then(LOCQ[q], function () { });
      if (q !== 'IRT') P.fx.latest().then(function () { var f = LOCQ[q]; if (f) f(); }, function () { });
    });
  }
  /* list prices of GM_ symbols: the last two closes in the site's index (a closed day, never a live price) */
  var GMW = [], GMP = null;
  function gmPrices() {
    if (!GMW.length) return;
    P.getJSON('/data/markets/index.json?v=' + Math.floor(Date.now() / 6e5), 15000).then(function (j) {
      var it = {}, L = j && j.items || []; (Array.isArray(L) ? L : Object.keys(L).map(function (k) { var v = L[k]; v.id = v.id || k; return v; })).forEach(function (x) { if (x && x.id) it[x.id] = x; }); GMW.forEach(function (s) { var x = it[P.inst(s).base]; if (!x || !x.last || !(x.last[1] > 0)) return; var c = x.last[1], o = x.prev > 0 ? x.prev : c; P._tkPut(s, { c: c, o: o, h: Math.max(c, o), l: Math.min(c, o), q: 0, src: 'site', t: (x.last[0] + (x.last[0] % 86400 ? 3600 : 86400)) * 1000 }); });
    }, function () { });
  }
  var watchUsdt = P.tickers.watch;
  P.tickers.watch = function (syms) {
    var c = {}, ir = [], irt = [], fut = [], gm = [];
    syms.forEach(function (s) { var I = P.inst(s); if (!I) return; if (I.kind === 'gm') gm.push(s); else if (I.kind === 'ir') ir.push(s); else if (I.kind === 'fut') fut.push(s); else if (I.kind === 'fxr') irt.push(s); else if (I.kind === 'xq') c[s] = 1; else if (I.kind === 'fx2') return; /* keep.js */ else { c[I.base] = 1; if (I.kind === 'irt' || I.kind === 'fiat') irt.push(s); } });
    GMW = gm; clearInterval(GMP); GMP = null; if (gm.length) { gmPrices(); GMP = setInterval(function () { if (!document.hidden) gmPrices(); }, 600000); }
    FUTW = fut; clearInterval(FUTP); FUTP = null; if (fut.length) { futPrices(); FUTP = setInterval(futPrices, P.saver ? 120000 : 15000); }
    watchUsdt(Object.keys(c));
    IRW = ir; IRTW = irt; locQuotes(irt);
    clearInterval(IRP); IRP = null;
    if (ir.length) { irPrices(); IRP = setInterval(irPrices, P.saver ? 300000 : 60000); }
  };

  /* ---------------------------------------------------------------- the lists people pick from */
  /* loc: every coin in the visitor's currency (none for toman, which has its own lists, or for USD), tether first */
  P.markets = function () {
    return Promise.all([P.universe(), P.logos()]).then(function (r) {
      var u = r[0] || [], q = P.fx ? P.fx.cur() : 'IRT', loc = q === 'IRT' || q === 'USD' ? [] : (q = P.fx.sq(q), ['USDT_' + q].concat(u.map(function (s) { return s + '_' + q; })));
      return { usdt: u, xq: P.xqList || [], irt: u.map(function (s) { return s + '_IRT'; }), ir: P.irList(), fut: Object.keys(FUTC).map(function (b) { return b + '_F1'; }), loc: loc, cur: q, fx2: P.fxPairs(), gm: P.gmList(), dom: P.domList() };
    });
  };
})();
