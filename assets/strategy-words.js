/* entekhab.net — Author: Omid Dabbaghchi Mokri.
   Strategy lab: a trading rule written in plain words (Persian, Sorani, Kurmanji, English) becomes the lab's own rule.
   No AI and no server: fixed word lists and arithmetic, in the visitor's browser. What was not understood is
   reported, never guessed silently: every assumption comes back in `notes`, every unread part in `miss`.
   SW.parse(text, base) → { st, notes:[[key, n…]], miss:[text…], got:{…} } */
(function (root) {
  'use strict';
  var COIN = [
    ['BTC', 'بیت ?کوین|بیتکوین|بیتکۆین|بیت ?کۆین|bitcoin|btc'], ['ETH', 'اتریوم|اتر(?![a-zء-ی])|ئیتەریۆم|ئیسریۆم|ئیتێریۆم|ethereum|ether|eth'], ['BNB', 'بی ان بی|بایننس کوین|bnb'],
    ['SOL', 'سولانا|سۆلانا|solana|sol'], ['XRP', 'ریپل|ڕیپڵ|ریپڵ|ripple|xrp'], ['ADA', 'کاردانو|کاردانۆ|cardano|ada'], ['DOGE', 'دوج(?: ?کوین)?|دۆج(?: ?کۆین)?|dogecoin|doge'],
    ['TRX', 'ترون|ترۆن|tron|trx'], ['AVAX', 'آوالانچ|ئاڤالانچ|avalanche|avax'], ['LINK', 'چین ?لینک|چەین ?لینک|chainlink|link'], ['DOT', 'پولکادات|پۆلکادۆت|polkadot|dot'],
    ['LTC', 'لایت ?کوین|لایت ?کۆین|litecoin|ltc'], ['BCH', 'بیت ?کوین کش|bitcoin cash|bch'], ['TON', 'تون ?کوین|تۆن ?کۆین|toncoin|ton'], ['SHIB', 'شیبا|shiba|shib'], ['PEPE', 'پپه|پێپێ|pepe'],
    ['NEAR', null], ['ATOM', 'atom'], ['UNI', 'یونی ?سواپ|uniswap|uni'], ['ETC', 'اتریوم کلاسیک|etc(?!\\.)'], ['XLM', 'استلار|stellar|xlm'], ['FIL', 'filecoin|fil'], ['APT', 'aptos|apt'], ['ARB', 'arbitrum|arb'],
    ['SUI', 'سویی|sui'], ['INJ', 'inj'], ['AAVE', 'آوه|aave'], ['FET', 'fet'], ['TIA', 'tia'], ['SEI', 'sei'], ['HBAR', 'hbar'], ['ALGO', 'algo'], ['ICP', 'icp']
  ].filter(function (x) { return x[1]; }).map(function (x) { return [x[0], new RegExp('(^|[^a-z؀-ۿà-ſ])(?:' + x[1] + ')(?![a-z؀-ۿà-ſ])')]; });
  // the longer names first, so "bitcoin cash" is not read as bitcoin
  COIN.sort(function (a, b) { var f = function (c) { return c === 'BCH' || c === 'ETC' ? 0 : 1; }; return f(a[0]) - f(b[0]); });

  function norm(s) {
    return String(s == null ? '' : s).slice(0, 1500).toLowerCase()
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/(\d)[٫](\d)/g, '$1.$2').replace(/(\d)[٬,](\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\/(\d)/g, '$1.$2')
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/أ|إ/g, 'ا').replace(/[\u064B-\u0652\u0640\u200e\u200f]/g, '')
      .replace(/[\u200c\u200d\u00a0]/g, ' ').replace(/٪|درصد|لە سەدا|لەسەدا|percent|pct/g, '%').replace(/[−–—]/g, '-')
      .replace(/(?:منفی|مینوس|سالب|نێگەتیڤ|minus|negative)\s+(?=\d)/g, '-').replace(/%\s*(\d+(?:\.\d+)?)(?!\s*[%\d.])/g, ' $1% ')
      .replace(/[«»"“”'’`]/g, ' ').replace(/[()\[\]{}:=]/g, ' ').replace(/[،,]/g, ' , ').replace(/[؛;!?؟\n\r]+/g, ' . ').replace(/\.(?=\s|$)/g, ' . ').replace(/[ \t]+/g, ' ').trim();
  }
  /* no look-behind: older iPhones do not know it, so the character before a word is read with it */
  var B = '(?:^|[^a-z؀-ۿà-ſ])', E = '(?![a-z؀-ۿà-ſ])', N = '(-?\\d+(?:\\.\\d+)?)';
  var UNIT = '(کندل|شمع|میله|روز|ساعت|هفته|ماه|مۆم|ڕۆژ|رۆژ|کاتژمێر|سەعات|هەفتە|مانگ|مووم|bars?|candles?|days?|hours?|weeks?|months?|periods?|d|h|w|roj|mûm|hefte)';
  var OPT_UNIT = '(?:\\s*-?\\s*(?:کندلی|کندله|کندل|روزه|روز|دوره ای|دوره|ساعته|هفته ای|مۆمی|مۆم|ڕۆژەی|ڕۆژە|ڕۆژی|رۆژە|رۆژەی|days?|bars?|periods?|candles?|d|roj))?';
  function re(s, f) { return new RegExp(s, f || ''); }
  function bars(n, unit, tf) {              // a length in time units → candles of this timeframe
    var h = /^(روز|ڕۆژ|رۆژ|day|d$|roj)/.test(unit) ? 24 : /^(ساعت|کاتژمێر|سەعات|hour|h$)/.test(unit) ? 1 : /^(هفته|هەفتە|week|w$|hefte)/.test(unit) ? 168 : /^(ماه|مانگ|month)/.test(unit) ? 730 : 0;
    if (!h) return Math.max(1, Math.round(n));
    return Math.max(1, Math.round(n * h / { '4h': 4, '1d': 24, '1w': 168 }[tf]));
  }

  /* ---- the token list: each rule reads one kind of phrase; the first rule that matches at the earliest place wins */
  var MAK = '(?:میانگین(?: متحرک)?(?: ساده| نمایی)?|مووینگ(?: اوریج)?(?: ساده| نمایی)?|موینگ(?: اوریج)?|ناوەندی(?: جووڵاو| گەڕۆک)?(?: سادەی?| هێڵکاری)?|ناوەند|تێکڕای(?: جووڵاو)?|(?:simple |exponential )?(?:moving )?average|avg|sma|ema|ma|navînî)';
  var isE = /نمایی|هێڵکاری|exponential|ema/;
  var T = [
    ['fixed', B + '(?:تقاطع طلایی|یەکتربڕینی زێڕین|کراسی زێڕین|golden cross)' + E, function () { return [{ a: { k: 'sma', p: 50 }, op: 'xa', b: { k: 'sma', p: 200 } }]; }],
    ['fixed', B + '(?:تقاطع مرگ|یەکتربڕینی مردن|death cross)' + E, function () { return [{ a: { k: 'sma', p: 50 }, op: 'xb', b: { k: 'sma', p: 200 } }]; }],
    ['fixed', B + '(?:اشباع فروش|زیادە فرۆشتن|زۆر فرۆشراو|oversold)' + E, function (m, C) { C.note('n_os'); return [{ a: { k: 'rsi', p: 14 }, op: '<', b: { k: 'num', v: 30 } }]; }],
    ['fixed', B + '(?:اشباع خرید|زیادە کڕین|زۆر کڕراو|overbought)' + E, function (m, C) { C.note('n_ob'); return [{ a: { k: 'rsi', p: 14 }, op: '>', b: { k: 'num', v: 70 } }]; }],
    ['fixed', B + '(?:ترس شدید|ترسی زۆر|ترسی توند|extreme fear)' + E, function (m, C) { C.note('n_ef'); return [{ a: { k: 'fng' }, op: '<', b: { k: 'num', v: 25 } }]; }],
    ['fixed', B + '(?:طمع شدید|تەماحی زۆر|تەماحی توند|extreme greed)' + E, function (m, C) { C.note('n_eg'); return [{ a: { k: 'fng' }, op: '>', b: { k: 'num', v: 75 } }]; }],
    ['fixed', B + '(?:(?:بازار|رژیم|رژیم بازار)(?: بیت ?کوین)? (?:صعودی|گاوی)|(?:بازاڕی?|دۆخی?)(?: بازاڕ)? (?:بەرزبوونەوە|بەرزبووەوە|گا)|bull(?:ish)? (?:market|regime))' + E, function (m, C) { C.note('n_reg'); return [{ a: { k: 'rule' }, op: 'is', b: { k: 'reg', v: 'bull' } }]; }],
    ['fixed', B + '(?:(?:بازار|رژیم|رژیم بازار)(?: بیت ?کوین)? (?:نزولی|خرسی)|(?:بازاڕی?|دۆخی?)(?: بازاڕ)? (?:دابەزین|دابەزیو|ورچ)|bear(?:ish)? (?:market|regime))' + E, function (m, C) { C.note('n_reg'); return [{ a: { k: 'rule' }, op: 'is', b: { k: 'reg', v: 'bear' } }]; }],
    ['fixed', B + '(?:روند(?: اصلی)? صعودی|صعودی بودن روند|ڕەوتی? (?:بەرز|بەرزبوونەوە|سەرەوە|هەڵکشان)|ڕەوتی بەرزدا|up ?trend)' + E, function (m, C) { C.note('n_up'); return [{ a: { k: 'close' }, op: '>', b: { k: 'sma', p: 200 } }]; }],
    ['fixed', B + '(?:روند(?: اصلی)? نزولی|ڕەوتی? (?:دابەزین|خوارەوە|داکشان|نزم)|down ?trend)' + E, function (m, C) { C.note('n_down'); return [{ a: { k: 'close' }, op: '<', b: { k: 'sma', p: 200 } }]; }],
    ['fixed', B + '(?:کندل سبز|کندل صعودی|مۆمی سەوز|green (?:candle|bar)|bullish (?:candle|bar))' + E, function () { return [{ a: { k: 'close' }, op: '>', b: { k: 'open' } }]; }],
    ['fixed', B + '(?:کندل قرمز|کندل نزولی|مۆمی سوور|red (?:candle|bar)|bearish (?:candle|bar))' + E, function () { return [{ a: { k: 'close' }, op: '<', b: { k: 'open' } }]; }],
    ['fixed', B + '(?:فاندینگ(?: ریت)? منفی|فاندینگی (?:نێگەتیڤ|نەرێنی)|negative funding(?: rate)?|funding(?: rate)? (?:is )?negative)' + E, function () { return [{ a: { k: 'fund' }, op: '<', b: { k: 'num', v: 0 } }]; }],
    ['fixed', B + '(?:فاندینگ(?: ریت)? مثبت|فاندینگی (?:پۆزەتیڤ|ئەرێنی)|positive funding(?: rate)?|funding(?: rate)? (?:is )?positive)' + E, function () { return [{ a: { k: 'fund' }, op: '>', b: { k: 'num', v: 0 } }]; }],
    // a breakout with its volume in the middle: "سقف ۲۰ روزه را با حجم ۱٫۵ برابر میانگین شکست"
    ['fixed', B + '(سقف|بالاترین قیمت|بالاترین|مقاومت|لوتکەی?|بەرزترین|کف|پایین ترین قیمت|پایین ترین|حمایت|بنی|نزمترین)\\s*(\\d+)?' + OPT_UNIT + '(?: گذشته| اخیر| قبل| قبلی| ڕابردوو| پێشوو)?(?: را| رو)?\\s+(?:با|به|همراه با|بە|لەگەڵ)\\s+(?:حجم|قەبارەی?)\\s+(?:(?:بیشتر از|بیش از|بالای|زیاتر لە)\\s+)?(?:(\\d+(?:\\.\\d+)?)\\s*(?:برابر|هێندەی?|جار)|(دو برابر|سه برابر|دوو هێندەی?|سێ هێندەی?)|بالا|زیاد|بەرز|زۆر)(?:\\s*(?:میانگین(?:ش)?|ناوەندی?|معمول|ئاسایی)(?:\\s*(\\d+)' + OPT_UNIT + ')?)?\\s*(?:بشکنه|بشکند|بشکنن|شکست|شکسته شد|شکسته شود|بشکێنێت|بشکێنێ|شکاند|شکا)' + E,
      function (m, C) { var lo = /^(?:کف|پایین|حمایت|بنی|نزم)/.test(m[1]), w = m[4] || ''; return brk(m[2], lo ? 'll' : 'hh', C).concat([{ a: { k: 'vr', p: +m[5] || 20 }, op: '>', b: { k: 'num', v: m[3] ? +m[3] : /سه|سێ/.test(w) ? 3 : w ? 2 : 1.5 } }]); }],
    // breakouts: "سقف ۲۰ روزه را بشکند", "breaks the 20-day high"
    ['fixed', B + '(?:بالاترین قیمت|بالاترین|سقف|مقاومت|لوتکەی?|بەرزترین(?: نرخی?)?|highest high|resistance|high)(?: of| در| لە)?(?: the)?(?: last| prior| اخیر| گذشته)?\\s*(\\d+)?' + OPT_UNIT + '(?: گذشته| اخیر| قبل| قبلی| ڕابردوو| پێشوو)?(?: را| رو)?\\s*(?:بشکنه|بشکند|بشکنن|شکست|شکسته شد|شکسته شود|بشکێنێت|بشکێنێ|شکاند|شکا|is broken|breaks?|broken)' + E, function (m, C) { return brk(m[1], 'hh', C); }],
    ['fixed', B + '(?:شکستن?|شکاندنی|عبور از|new|breaks?(?: out)?(?: above| of| over)?|breakout(?: above| of| over)?|closes? above)(?: the| a)?(?: سقف| بالاترین| مقاومت| لوتکەی?)?\\s*(\\d+)' + OPT_UNIT + '\\s*(?:سقف|لوتکە|highs?|highest high)' + E, function (m, C) { return brk(m[1], 'hh', C); }],
    ['fixed', B + '(?:شکست|شکستن|شکاندنی)\\s*(?:سقف|بالاترین|مقاومت|لوتکەی?)\\s*(\\d+)?' + OPT_UNIT, function (m, C) { return brk(m[1], 'hh', C); }],
    ['fixed', B + '(?:پایین ترین قیمت|پایین ترین|کف|حمایت|بنی|نزمترین(?: نرخی?)?|lowest low|support|low)(?: of| در| لە)?(?: the)?(?: last| prior| اخیر| گذشته)?\\s*(\\d+)?' + OPT_UNIT + '(?: گذشته| اخیر| قبل| قبلی| ڕابردوو| پێشوو)?(?: را| رو)?\\s*(?:بشکنه|بشکند|بشکنن|شکست|شکسته شد|شکسته شود|بشکێنێت|بشکێنێ|شکاند|شکا|is broken|breaks?|broken)' + E, function (m, C) { return brk(m[1], 'll', C); }],
    ['fixed', B + '(?:new|breaks?(?: down)?(?: below| under)?|breakdown(?: below| of)?|closes? below)(?: the| a)?\\s*(\\d+)' + OPT_UNIT + '\\s*(?:lows?|lowest low)' + E, function (m, C) { return brk(m[1], 'll', C); }],
    ['fixed', B + '(?:شکست|شکستن|شکاندنی)\\s*(?:کف|پایین ترین|حمایت|بنی)\\s*(\\d+)?' + OPT_UNIT, function (m, C) { return brk(m[1], 'll', C); }],
    // volume against its own average
    ['fixed', B + '(?:حجم(?: معاملات)?|قەبارەی?(?: مامەڵە)?|volume)(?: is| at least| حداقل| لانیکەم)?\\s*(?:بیشتر از|بیش از|بالای|زیاتر لە|above|over|more than|greater than|>)?\\s*(?:(\\d+(?:\\.\\d+)?)\\s*(?:برابر|هێندەی?|جار|x|times)|(دو برابر|سه برابر|دوو هێندەی?|سێ هێندەی?|twice|double|triple))(?:\\s*(?:the|its|از|ی|لە))?(?:\\s*(\\d+)' + OPT_UNIT + ')?(?:\\s*(?:average|avg|میانگین(?:ش)?|ناوەندی?|normal|معمول|ئاسایی)(?: خودش| حجم| خۆی)?(?: volume)?(?:\\s*(\\d+)' + OPT_UNIT + ')?)?',
      function (m) { var w = m[2] || '', v = m[1] ? +m[1] : /سه|سێ|triple/.test(w) ? 3 : 2; return [{ a: { k: 'vr', p: +(m[3] || m[4]) || 20 }, op: '>', b: { k: 'num', v: v } }]; }],
    ['fixed', B + '(?:حجم(?: معاملات)?|قەبارەی?|volume)(?: is)?\\s*(?:(?:بیشتر|بیش|بالاتر) از|بالای|زیاتر لە|سەرووی|above|over|higher than|more than|greater than|>)\\s*(?:the |its )?(?:(\\d+)' + OPT_UNIT + '\\s*)?(?:میانگین(?:ش)?|ناوەندی?(?: خۆی)?|average|avg)(?: خودش| حجم)?(?:\\s*(\\d+)' + OPT_UNIT + ')?', function (m) { return [{ a: { k: 'vr', p: +(m[1] || m[2]) || 20 }, op: '>', b: { k: 'num', v: 1 } }]; }],
    ['fixed', B + '(?:حجم (?:بالا|زیاد)|قەبارەی (?:بەرز|زۆر)|high volume|strong volume)' + E, function (m, C) { C.note('n_vol'); return [{ a: { k: 'vr', p: 20 }, op: '>', b: { k: 'num', v: 1.5 } }]; }],
    // "10% below the 200 average"
    ['fixed', N + '\\s*%\\s*(?:بیشتر |زیاتر |more than )?(پایین تر از|پایین تر|پایین|زیر|خوار|ژێر|below|under|بالاتر از|بالاتر|بالای|سەرووی|سەروو|above|over)(?: the| از| ی)?\\s*(?:(\\d+)' + OPT_UNIT + '\\s*)?' + MAK + '(?:\\s*(\\d+)' + OPT_UNIT + ')?' + E,
      function (m) { var dn = /پایین|زیر|خوار|ژێر|below|under/.test(m[2]), v = Math.abs(+m[1]); return [{ a: { k: 'dist', p: +(m[3] || m[4]) || 200 }, op: dn ? '<' : '>', b: { k: 'num', v: dn ? -v : v } }]; }],
    // "fell 10% in 3 days", "در ۳ روز ۱۰٪ ریخته باشد"
    ['fixed', '(?:' + B + '(?:در|طی|توی|تو|لە|لەماوەی|in|over|within)(?: the last| last)?\\s*(\\d+)\\s*' + UNIT + '(?:ی|دا|ە)?(?: گذشته| اخیر| ڕابردوو)?\\s*)?(?:بیشتر از |بیش از |زیاتر لە |more than |at least |حداقل )?' + N + '\\s*%\\s*(?:بیشتر |یا بیشتر |زیاتر )?(ریخته|ریخت|بریزه|بریزد|ریزش|افت|افتاده|افتاد|بیفته|بیفتد|پایین اومده|پایین آمده|کاهش|دابەزی|دابەزین|دابەزیبێت|کەوتبێت|داکەوت|drop(?:ped|s)?|down|fall(?:s|en)?|fell|lower|رشد|بالا رفته|بالا رفت|افزایش|صعود|بەرزبووبێتەوە|بەرزبووەوە|بەرزبوونەوە|up|rise[ns]?|rose|gain(?:ed|s)?|higher)(?:\\s*(?:کرده|کرد|بکنه|بکند|داشته|بکات|کردبێت))?(?:\\s*(?:باشه|باشد|بێت|بوو))?(?:\\s*(?:در|طی|توی|تو|لە|in|over|within)(?: the last| last)?\\s*(\\d+)\\s*' + UNIT + '(?:ی|دا)?(?: گذشته| اخیر| ڕابردوو)?)?',
      function (m, C) { return mv(m[4], +m[3], m[1] || m[5], m[1] ? m[2] : m[6], C); }],
    ['fixed', B + '(drop(?:ped|s)?|fall(?:s|en)?|fell|rise[ns]?|rose|gain(?:ed|s)?)(?: by| more than| at least)*\\s*' + N + '\\s*%(?:\\s*(?:in|over|within)(?: the last| last)?\\s*(\\d+)\\s*' + UNIT + ')?', function (m, C) { return mv(m[1], +m[2], m[3], m[4], C); }],
    // operands
    ['op', B + '(?:rsi|آر اس آی|ار اس ای|ئاڕ ئێس ئای|شاخص قدرت نسبی)(?![a-z])\\s*(\\d+)?', function (m) { return { k: 'rsi', p: 14, near: m[1] ? +m[1] : 0 }; }],
    ['op', B + '(?:خط سیگنال(?:ش)?|سیگنال(?:ش)?|هێڵی سیگناڵ|سیگناڵ(?:ی)?|signal(?: line)?)' + E, function () { return { k: 'macds' }; }],
    ['op', B + '(?:macd|مک ?دی|مەک ?دی)' + E, function () { return { k: 'macd' }; }],
    ['op', B + '(?:باند (?:پایین|پایینی)(?: بولینگر)?|کف بولینگر|بۆلینگەری خوارەوە|باندی خوارەوەی? ?(?:بۆلینگەر|بولینگەر)?|lower bollinger(?: band)?|lower band|bollinger lower(?: band)?)' + E, function () { return { k: 'bbl', p: 20 }; }],
    ['op', B + '(?:باند (?:بالا|بالایی)(?: بولینگر)?|سقف بولینگر|بۆلینگەری سەرەوە|باندی سەرەوەی? ?(?:بۆلینگەر|بولینگەر)?|upper bollinger(?: band)?|upper band|bollinger upper(?: band)?)' + E, function () { return { k: 'bbu', p: 20 }; }],
    ['op', B + '(?:ترس و طمع|ترس و تەماح|شاخص ترس|fear (?:and|&) greed(?: index)?|fear greed|fng)' + E, function () { return { k: 'fng' }; }],
    ['op', B + '(?:فاندینگ(?: ریت)?|نرخ تامین مالی|funding(?: rate)?)' + E, function () { return { k: 'fund' }; }],
    ['op', B + '(?:atr|ای تی ار)(?![a-z])\\s*(\\d+)?', function (m) { return { k: 'atr', p: 14, near: m[1] ? +m[1] : 0 }; }],
    ['op', B + '(\\d+)' + OPT_UNIT + '[\\s-]*' + MAK + E, function (m) { return { k: isE.test(m[0]) ? 'ema' : 'sma', p: +m[1] }; }],
    ['op', B + MAK + '\\s*(\\d+)' + OPT_UNIT, function (m) { return { k: isE.test(m[0]) ? 'ema' : 'sma', p: +m[1] }; }],
    ['op', B + MAK + '(?:ش|یەکەی)?' + E, function (m, C) { return { k: isE.test(m[0]) ? 'ema' : 'sma', p: 0 }; }],
    ['op', B + '(?:قیمت باز شدن|باز شدن کندل|نرخی کردنەوە|open(?:ing)? price|open)' + E, function () { return { k: 'open' }; }],
    ['op', B + '(?:قیمت بسته شدن|بسته شدن|کلوز|قیمت|نرخی داخستن|نرخەکە|نرخ|closing price|price|closes|close|biha)' + E, function () { return { k: 'close' }; }],
    ['bad', B + '(?:ایچیموکو|ئیچیمۆکۆ|ichimoku|فیبوناچی|فیبۆناچی|fibonacci|fib|واگرایی|جیاوازیی? ?rsi|divergence|سوپرترند|supertrend|super trend|vwap|obv|adx|cci|استوکاستیک|ستۆکاستیک|stochastic|stoch|order ?block|اردر ?بلاک|fvg|پرایس اکشن|پین ?بار|pin ?bar|engulfing|اینگالف|پوشا|خط روند|هێڵی ڕەوت|trend ?line|کانال|channel|الگوی?|پترن|pattern|حجم خرید|cvd|open interest|لیکوییدیشن|liquidation)' + E, function (m) { return m[0]; }],
    // comparisons
    ['x', B + '(?:crosses|crossing|crossed|cross)\\s*(?:back )?(above|over|up|below|under|down)(?: through)?' + E, function (m) { return /above|over|up/.test(m[1]) ? 'xa' : 'xb'; }],
    ['x', B + '(?:breaks?|moves?|goes|comes|climbs?|back)\\s*(?:back )?(above|over|below|under)' + E, function (m, C, all) { var up = /above|over/.test(m[1]); return /^(break|back|.*back)/.test(m[0]) ? (up ? 'xa' : 'xb') : (up ? '>' : '<'); }],
    ['x', B + '(?:(?:رو )?به (?:سمت )?بالا (?:قطع|رد|کراس|عبور)|از پایین(?: به بالا)?(?: قطع| رد| کراس| عبور)|(?:بۆ|بەرەو) سەرەوە ببڕ[ێی]ت?ێ?ت?|لە خوارەوە(?: بۆ سەرەوە)? ببڕ[ێی]ت?ێ?ت?|از پایین(?=.{0,34}(?:قطع|رد|عبور|کراس))|لە خوارەوە(?=.{0,34}ببڕ)|از (?:بالای|روی) (?=.{0,24}(?:رد|عبور)))(?:\\s*(?:کند|کنه|کرد|شود|بشه|شد|کرده باشد))?', function () { return 'xa'; }],
    ['x', B + '(?:(?:رو )?به (?:سمت )?پایین (?:قطع|رد|کراس|عبور)|از بالا(?: به پایین)?(?: قطع| رد| کراس| عبور)|(?:بۆ|بەرەو) خوارەوە ببڕ[ێی]ت?ێ?ت?|لە سەرەوە(?: بۆ خوارەوە)? ببڕ[ێی]ت?ێ?ت?|از بالا(?=.{0,34}(?:قطع|رد|عبور|کراس))|لە سەرەوە(?=.{0,34}ببڕ)|از زیر (?=.{0,24}(?:رد|عبور)))(?:\\s*(?:کند|کنه|کرد|شود|بشه|شد|کرده باشد))?', function () { return 'xb'; }],
    ['x', B + '(?:برگشت|برگرده|برگردد|گەڕایەوە|بگەڕێتەوە)(?: به)?\\s*(بالای|زیر|سەرووی|خوار)' + E, function (m) { return /بالای|سەرووی/.test(m[1]) ? 'xa' : 'xb'; }],
    ['x', B + '(?:is |goes |are |gets )?(?:greater than|more than|higher than|above|over|larger than|exceeds)' + E + '|>=?|' + B + '(?:بالاتر از|بیشتر از|بزرگتر از|بیش از|بالا(?:ش|یش)|بالای|بالاتر|بیشتر|بزرگتر|زیاتر لە|بەرزتر لە|گەورەتر لە|لە سەرووی|سەرووی|سەروو|لەسەر|زیاتر|بەرزتر|گەورەتر|زێدەتر|li ser|zêdetir|bilindtir)' + E, function () { return '>'; }],
    ['x', B + '(?:is |goes |are |gets )?(?:less than|lower than|smaller than|below|under)' + E + '|<=?|' + B + '(?:پایین تر از|کمتر از|کوچکتر از|زیرش|زیر|پایین تر|کمتر|پایین|کوچکتر|کەمتر لە|نزمتر لە|بچووکتر لە|لە خوار|لە ژێر|خواری|خوار|ژێر|کەمتر|نزمتر|بچووکتر|li jêr|kêmtir|nizmtir)' + E, function () { return '<'; }],
    ['x', B + '(?:برعکس(?:ش)?(?: شد| شود| بشه)?|پێچەوانە(?: بوو| بووەوە| بێت)?|(?:the )?(?:other way|opposite|reverse[sd]?)|berevajî)' + E, function () { return 'rev'; }],
    ['x', B + '(?:di?birre|bibire) (?:jor|jorê)|' + B + '(?:ber bi jor|ji jêr) (?:di?birre|bibire)' + E, function () { return 'xa'; }],
    ['x', B + '(?:ber bi jêr|ji jor) (?:di?birre|bibire)' + E, function () { return 'xb'; }],
    // actions
    ['v', B + '(?:خرید نکن|نخر|don.?t buy)' + E, function () { return 'no'; }],
    ['v', B + '(?:خارج شو(?:یم|م)?|خارج(?: شدن)?|خروج|ببند(?:ش|یم|م)?|بسته بشه|بسته شود|دەرچوون|دەربچۆ|دەربچم|دەرچۆ|دایبخە|دابخە|بیبەستە|exit|close (?:it|the trade|the position|position|trade|out)|get out|cover|derkeve|bigire)' + E, function () { return 'exit'; }],
    ['v', B + '(?:شورت(?: کن| بگیر| شو)?|شۆرت(?: بکە)?|فروش استقراضی|sell short|go short|short|kurt)' + E, function () { return 'short'; }],
    ['v', B + '(?:بخر(?:یم|م)?|بخرید|خرید(?: کن| کنم)?|لانگ(?: بگیر| کن)?|وارد(?: شو| شویم| معامله شو)?|ورود|بکڕە|بکڕم|کڕین|لۆنگ(?: بکە)?|بچۆ ناو|بچۆ ژوورەوە|چوونەژوورەوە|چوونە ژوورەوە|buy|go long|long|enter|entry|bikire|bikirre|têkeve)' + E, function () { return 'buy'; }],
    ['v', B + '(?:بفروش(?:ش|م|یم)?|فروش|بیفرۆشە|بفرۆشە|فرۆشتن|sell|bifiroşe)' + E, function () { return 'sell'; }],
    ['j', B + '(?:یا|یان|or|yan)' + E, function () { return 'or'; }],
    ['j', '\\s\\+\\s|&|,|' + B + '(?:و همزمان|و|and|while|with|هاوکات|با|û|در حالی که)' + E, function (m) { return m[0].trim() === ',' ? ',' : 'and'; }],
    ['.', '(?:^|\\s)\\.(?=\\s|$)', function () { return '.'; }],
    ['n', N + '\\s*(%)?', function (m) { return +m[1]; }]
  ].map(function (r) { return { t: r[0], re: re(r[1]), f: r[2] }; });
  function brk(n, k, C) { var p = n ? +n : 20; if (!n) C.note('n_len', 20); return [{ a: { k: 'close' }, op: k === 'hh' ? '>' : '<', b: { k: k, p: p } }]; }
  function mv(w, v, n, unit, C) {
    var up = /^(رشد|بالا|افزایش|صعود|بەرز|up|rise|rose|gain|higher)/.test(w), p = n ? bars(+n, unit || '', C.tf) : 1; v = Math.abs(v);
    if (!n) C.note('n_one');
    return [{ a: { k: 'ret', p: p }, op: up ? '>' : '<', b: { k: 'num', v: up ? v : -v } }];
  }

  function parse(text, base) {
    var s = ' ' + norm(text) + ' ', notes = [], miss = [], got = {}, m, st = {
      coin: (base && base.coin) || 'BTC', tf: (base && base.tf) || '1d', from: (base && base.from) || '2019-01-01', side: 'long',
      entryMode: 'all', exitMode: 'any', sl: 0, tp: 0, hold: 0, fee: base && base.fee != null ? base.fee : 0.1, slip: base && base.slip != null ? base.slip : 0.05, entry: [], exit: []
    };
    function note() { var a = [].slice.call(arguments), k = a.join('|'); if (!notes.some(function (x) { return x.join('|') === k; })) notes.push(a); }
    function cut(r, f) { var q = s.match(r); if (!q) return null; if (f && f(q) === false) return null; s = s.slice(0, q.index) + ' , ' + s.slice(q.index + q[0].length); return q; }

    /* timeframe, coin, start */
    if (cut(re('(?:' + B + '(?:تایم ?فریم|لەسەر کاتی|on the|روی)\\s*)?' + B + '(?:4 ?ساعته|چهار ?ساعته|4 ?کاتژمێری|چوار ?کاتژمێری|4 ?سەعاتی|4 ?h(?:our)?|h4|four hour)(?: chart| timeframe| تایم)?' + E))) st.tf = '4h', got.tf = 1;
    else if (cut(re('(?:' + B + '(?:تایم ?فریم|on the|روی)\\s*)?' + B + '(?:هفتگی|هەفتانە|weekly|1 ?w)(?: chart| timeframe)?' + E))) st.tf = '1w', got.tf = 1;
    else if (cut(re('(?:' + B + '(?:تایم ?فریم|on the|روی)\\s*)?' + B + '(?:روزانه|ڕۆژانە|رۆژانە|daily|1 ?d|d1)(?: chart| timeframe)?' + E))) st.tf = '1d', got.tf = 1;
    else if (cut(re(B + '(?:(?:1|5|15|30|45) ?(?:دقیقه ای|دقیقه|خولەکی|خولەک|min(?:ute)?s?|m)|(?:1|2|یک|دو) ?(?:ساعته|کاتژمێری|سەعاتی|h(?:our(?:ly)?)?)|hourly|ساعتی)' + E))) note('n_tf');
    for (var i = 0; i < COIN.length; i++) if (COIN[i][1].test(s) && !got.coin) { if (cut(COIN[i][1])) { st.coin = COIN[i][0]; got.coin = 1; } }
    m = cut(re(B + '(?:از(?: ابتدای| اول)?(?: سال)?|لە(?: ساڵی)?|since|from)\\s*((?:19|20)\\d\\d|1[34]\\d\\d)' + '(?!\\d|\\.\\d|\\s*%)'));
    if (m) { var y = +m[1]; st.from = y > 1900 ? y + '-01-01' : (y + 621) + '-03-21'; if (st.from < '2017-08-17') st.from = '2017-08-17'; got.from = 1; }
    /* risk: stop, target, time limit, fee */
    var NB = '(\\d+(?:\\.\\d+)?)', SL = '(?:حد ضرر|حد زیان|استاپ(?: ?لاس)?|ستاپ|ستۆپ(?: ?لۆس)?|سنووری زیان|stop(?:[ -]?loss)?|sl|sînorê zirarê)', TP = '(?:حد سود|تیک ?پرافیت|تی پی|تارگت|هدف|سنووری قازانج|ئامانج|take[ -]?profit|profit target|target|tp|armanc)';
    m = cut(re(B + SL + E + '\\s*(?:of|at|در|روی|لە|را|رو|ی)?\\s*' + NB + '\\s*%?')) || cut(re(NB + '\\s*%\\s*' + SL + E)); if (m) st.sl = +m[1];
    m = cut(re(B + TP + E + '\\s*(?:of|at|در|روی|لە|را|رو|ی)?\\s*' + NB + '\\s*(?:r(?![a-z])|برابر(?: ی)?(?: ریسک| استاپ| حد ضرر| ضرر)|هێندەی? (?:مەترسی|زیان|ستۆپ)|times (?:the )?(?:risk|stop)|x (?:the )?(?:risk|stop))')) ||
      cut(re(NB + '\\s*r' + E + '\\s*(?:target|tp|take[ -]?profit)?')) || cut(re(B + '(?:ریسک به ریوارد|ریوارد به ریسک|ریسک ریوارد|ریوارد|risk[ -]?(?:to[ -]?)?reward|rr)' + E + '\\s*(?:1 ?(?:به|to|بە) ?)?' + NB + '(?:\\s*(?:به|to|بە)\\s*1)?'));
    if (m) { if (st.sl > 0) st.tp = Math.round(+m[1] * st.sl * 1000) / 1000; else note('n_r'); }
    else { m = cut(re(B + TP + E + '\\s*(?:of|at|در|روی|لە|را|رو|ی)?\\s*' + NB + '\\s*%?')) || cut(re(NB + '\\s*%\\s*' + TP + E)) || cut(re(B + '(?:سود|قازانج|profit)' + E + '\\s*(?:of|به|رسید به|گەیشتە)?\\s*' + NB + '\\s*%')) || cut(re(NB + '\\s*%\\s*(?:سود|قازانج|profit)' + E)); if (m) st.tp = +m[1]; }
    m = cut(re(B + '(?:(?:خروج|خارج شو|ببند|exit|close(?: it)?|دەرچوون)\\s*)?(?:بعد از|پس از|حداکثر(?: نگهداری)?|دوای|زۆرترین|after|at most|max(?:imum)?|hold(?: for)?)\\s*' + NB + '\\s*' + UNIT + '(?:ە|دا|ی)?' + E + '(?:\\s*(?:نگه دار|نگهداری|نگه داری|بعد|خارج شو|خروج|ببند|max|دەربچۆ|بهێڵەوە))?'));
    if (m) st.hold = bars(+m[1], m[2], st.tf);
    m = cut(re(B + '(?:کارمزد|کرێی?|fee)' + E + '\\s*(?:of)?\\s*' + NB + '\\s*%?')); if (m && +m[1] < 5) st.fee = +m[1];

    /* tokens */
    var toks = [], C = { note: note, tf: st.tf }, rest = s, off = 0, gap = '';
    while (rest) {
      var best = null, bi = 1e9;
      for (i = 0; i < T.length; i++) { var q = T[i].re.exec(rest); if (q && q[0] && q.index < bi) { bi = q.index; best = [T[i], q]; if (bi === 0) break; } }
      if (!best) { gap += rest; break; }
      gap += rest.slice(0, bi) + ' ';
      toks.push({ t: best[0].t, v: best[0].f(best[1], C), s: best[1][0].trim(), pct: best[0].t === 'n' && !!best[1][2] });
      rest = rest.slice(bi + best[1][0].length);
    }
    /* sentences → verb groups → conditions */
    var group = 'entry', sawEntry = null, sawExit = false, last = null, pair = null, ors = { entry: 0, exit: 0 }, ands = { entry: 0, exit: 0 };
    var sents = [[]]; toks.forEach(function (k) { if (k.t === '.') sents.push([]); else sents[sents.length - 1].push(k); });
    var buyAny = toks.some(function (k) { return k.t === 'v' && k.v === 'buy'; }), shAny = toks.some(function (k) { return k.t === 'v' && k.v === 'short'; });
    function role(v) {
      if (v === 'exit') return 'exit';
      if (v === 'short') { if (sawEntry === 'long') return 'exit'; sawEntry = 'short'; return 'entry'; }
      if (v === 'buy') { if (sawEntry === 'short') return 'exit'; if (sawEntry == null && !buyAny) return 'entry'; sawEntry = 'long'; return 'entry'; }
      if (v === 'sell') { if (sawEntry === 'short') return 'entry'; if (sawEntry === 'long' || buyAny) return 'exit'; sawEntry = 'short'; return 'entry'; }
      return 'entry';
    }
    sents.forEach(function (S) {
      var fv = -1, fc = -1; S.forEach(function (k, j) { if (fv < 0 && k.t === 'v') fv = j; if (fc < 0 && (k.t === 'x' || k.t === 'fixed')) fc = j; });
      var prefix = fv >= 0 && fv < fc, cur = [], chunks = [];
      S.forEach(function (k) {
        if (k.t === 'v') {
          var r = k.v === 'no' ? null : role(k.v);
          if (prefix) { if (cur.length) chunks.push([group, cur]); cur = []; if (r) group = r; }
          else { if (r) group = r; if (cur.length) chunks.push([group, cur]); cur = []; }
          if (r === 'exit') sawExit = true;
        } else cur.push(k);
      });
      if (cur.length) chunks.push([group, cur]);
      chunks.forEach(function (c) { conds(c[0], c[1]); });
    });
    function conds(g, L) {
      // split at and / or / comma; a piece with no comparison is joined to the next one ("۵۰ و ۲۰۰")
      var pieces = [[]], joins = [];
      L.forEach(function (k) { if (k.t === 'j') { if (pieces[pieces.length - 1].length) { pieces.push([]); joins.push(k.v); } else if (k.v === 'or' && joins.length) joins[joins.length - 1] = 'or'; } else pieces[pieces.length - 1].push(k); });
      if (!pieces[pieces.length - 1].length) { pieces.pop(); }
      var made = 0;
      pieces.forEach(function (P, pi) {
        var out = piece(P); if (!out.length) return;
        if (made) { if (joins[pi - 1] === 'or') ors[g]++; else ands[g]++; }
        made++; out.forEach(function (c) { if (st[g].length < 8 && !st[g].some(function (z) { return JSON.stringify(z) === JSON.stringify(c); })) st[g].push(c); });
      });
    }
    function clean(o) { var r = { k: o.k }; if (o.p != null) r.p = Math.max(1, Math.min(500, Math.round(o.p) || 1)); if (o.v != null) r.v = o.v; return r; }
    function piece(P) {
      var out = [], items = [], ops = P.filter(function (k) { return k.t === 'x'; });
      P.forEach(function (k) { if (k.t === 'fixed') { out = out.concat(k.v); last = k.v[0].a; pair = k.v[0].b.k === 'num' || k.v[0].b.k === 'reg' ? pair : k.v[0]; } if (k.t === 'bad') { miss.push(k.s); got.bad = 1; } });
      if (!ops.length) { if (!out.length && P.some(function (k) { return k.t === 'op'; }) && !P.some(function (k) { return k.t === 'bad'; })) miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      if (P.some(function (k) { return k.t === 'bad'; })) return out;
      var xi = P.indexOf(ops[0]), op = ops[0].v, L = [], R = [];
      P.forEach(function (k, j) { if (k.t === 'op' || k.t === 'n') (j < xi ? L : R).push(k); });
      function val(k) { return k.t === 'n' ? { k: 'num', v: k.v } : Object.assign({}, k.v); }
      var A = null, Bb = null, all = L.concat(R).map(val);
      // an RSI / ATR number right after its name is its length only when another value is there to compare with
      all.forEach(function (o, j) { if (o.near) { var other = all.some(function (z, q) { return q !== j; }); if (other) o.p = o.near; else all.push({ k: 'num', v: o.near }); delete o.near; } });
      var lv = all.slice(0, L.length), rv = all.slice(L.length);
      // "50 average crosses above 200": a bare number beside an average is another average of the same kind
      function same(a, b) { if (a && b && /^(sma|ema)$/.test(a.k) && a.p && b.k === 'num' && b.v >= 2 && b.v === Math.round(b.v) && b.v <= 500) return { k: a.k, p: b.v }; return b; }
      if (lv.length && rv.length) { A = lv[lv.length - 1]; Bb = rv[0]; if (A.k === 'num' && lv.length > 1) A = lv[0]; }
      else if (lv.length >= 2) { A = lv[lv.length - 2]; Bb = lv[lv.length - 1]; }
      else if (rv.length >= 2 && rv[0].k !== 'num') { A = rv[0]; Bb = rv[1]; }
      else if (lv.length === 1 || rv.length === 1) {
        var only = lv[0] || rv[0];
        if (only.k === 'num') { A = last ? Object.assign({}, last) : null; if (A && /^(rsi|fng|atr|vr)$/.test(A.k) && only.v > 100) A = { k: 'close' }; Bb = only; } else { A = { k: 'close' }; Bb = only; if (only.k === 'close') A = null; }
      }
      /* "sell when it crosses back": no values of its own, so the last pair is meant */
      if (!L.length && !R.length && pair) { if (op === 'rev') op = { '>': '<', '<': '>', xa: 'xb', xb: 'xa' }[pair.op]; if (op) { var pc = { a: clean(pair.a), op: op, b: clean(pair.b) }; out.push(pc); pair = pc; return out; } }
      if (op === 'rev') { miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      if (!A || !Bb) { miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      if (A.k === 'num' && Bb.k !== 'num') { var z = A; A = Bb; Bb = z; op = { '>': '<', '<': '>', xa: 'xb', xb: 'xa' }[op]; }
      if (A.k === 'num') { miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      if (/^(hh|ll)$/.test(A.k) && Bb.k !== 'num') { var zz = A; A = Bb; Bb = zz; op = { '>': '<', '<': '>', xa: 'xb', xb: 'xa' }[op]; }
      Bb = same(A, Bb);
      [A, Bb].forEach(function (o) { if (/^(sma|ema)$/.test(o.k) && !o.p) { o.p = o.k === 'ema' ? 20 : 50; note('n_len', o.p); } });
      if (JSON.stringify(A) === JSON.stringify(Bb)) { miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      if (A.k === 'close' && Bb.k === 'num' && Bb.v <= 0) { miss.push(P.map(function (k) { return k.s; }).join(' ')); return out; }
      last = clean(A); pair = { a: clean(A), op: op, b: clean(Bb) }; out.push({ a: clean(A), op: op, b: clean(Bb) }); return out;
    }
    st.side = sawEntry === 'short' || (shAny && !buyAny) ? 'short' : 'long';
    // or / and: the lab joins one list with one word
    if (ors.entry && !ands.entry) st.entryMode = 'any'; else if (ors.entry && ands.entry) note('n_mix');
    if (ands.exit && !ors.exit) st.exitMode = 'all'; else if (ors.exit && ands.exit) { st.exitMode = 'any'; note('n_mix'); }
    if (!st.entry.length) note('n_noentry');
    else if (!st.exit.length && !st.tp && !st.hold && !st.sl) note('n_noexit');
    else if (!st.exit.length && !st.tp && !st.hold) note('n_onlysl');
    if (!got.coin) note('n_coin'); if (!got.tf) note('n_tfd');
    return { st: st, notes: notes, miss: miss.slice(0, 6), left: left(gap), got: got, ok: st.entry.length > 0 };
  }

  /* words nobody read: the small joining words are left out, the rest is shown to the writer */
  var STOP = {}; ('قطع عبور رد ببڕێت ببڕێ وقتی وقتیکه که اگه اگر هرگاه هر زمان موقعی و یا در از به با را رو تا بر برای این آن اون همین روی ی ها های است هست بود باشه باشد باشند بشه بشود شود شد شدن رفت برود بره رفته رسید برسد برسه کرد کند کنه کردن بزند زد خورد می نمی من خودم یک یه کن کنم کنی گذشته اخیر قبل قبلی بعد سپس پس آنگاه روزه روز کندل کندلی دوره ساعته ساعت قوانین قانون استراتژی شرط ورود خروج معامله سود ضرر حد خواهد بده بگیر همزمان هم فقط حداقل حداکثر نرخ آخرین ش شو ' +
    'کاتێک کاتێ کە ئەگەر هەرکات لە بە بۆ بوو بووە بێت ببێت بن بێ بکات کرد چووە چوو بچێتە بچێت بڕوات دەبێت دوای پاش ئەوکات ئەمە ئەو ی دا هەیە نییە مۆم ڕۆژ ڕۆژە کاتژمێر یاسا ستراتیژ مامەڵە هەروەها تەنها ئێستا ' +
    'when whenever if then and or the a an is are it its in on at of to for with i want my me we price goes go gets get turns turn comes come falls fall rises rise moves move day days bar bars candle candles period daily chart timeframe rule strategy trade position only same time has have been was be do not after before by from as that this there while entry enter exit using use level levels line ' +
    'dema ku eger li ji bi di de û bû be bibe hat were çû roj mûm heta').split(' ').forEach(function (w) { STOP[w] = 1; });
  function left(g) { var o = []; g.split(/[^a-z\u0600-\u06ff\u00e0-\u017f]+/).forEach(function (w) { if (w.length > 2 && !STOP[w] && o.indexOf(w) < 0) o.push(w); }); return o.slice(0, 8); }

  /* the lab's rule as one line of Entekhab Script, for a market alert; null when a side is not a chart value */
  function script(st, which) {
    var X = {
      close: 'close', open: 'open', sma: 'ta.sma(close, L)', ema: 'ta.ema(close, L)', rsi: 'ta.rsi(close, L)', ret: 'ta.roc(close, L)', dist: '(100 * (close / ta.sma(close, L) - 1))',
      vr: '(volume / ta.sma(volume, L)[1])', atr: '(100 * ta.atr(L) / close)', hh: 'ta.highest(high, L)[1]', ll: 'ta.lowest(low, L)[1]', macd: '(ta.ema(close, 12) - ta.ema(close, 26))',
      macds: 'ta.ema(ta.ema(close, 12) - ta.ema(close, 26), 9)', bbu: '(ta.sma(close, L) + 2 * ta.stdev(close, L))', bbl: '(ta.sma(close, L) - 2 * ta.stdev(close, L))'
    }, need = 1, bad = false;
    function sd(o) {
      if (o.k === 'num') { var v = +o.v; if (!isFinite(v) || Math.abs(v) >= 1e12) { bad = true; return ''; } var q = String(+v.toFixed(8)); if (/e/.test(q)) { bad = true; return ''; } return v < 0 ? '(' + q + ')' : q; }
      if (!X[o.k]) { bad = true; return ''; }
      var p = Math.max(1, Math.min(500, Math.round(+o.p || 1))); need = Math.max(need, /^macd/.test(o.k) ? 26 : o.p ? p + 1 : 1); return X[o.k].split('L').join(String(p));
    }
    var list = st[which || 'entry'] || [], e = list.map(function (c) { var a = sd(c.a), b = sd(c.b); return '(' + (c.op === 'xa' ? 'ta.crossover(' + a + ', ' + b + ')' : c.op === 'xb' ? 'ta.crossunder(' + a + ', ' + b + ')' : a + ' ' + c.op + ' ' + b) + ')'; });
    if (bad || !e.length) return null;
    var out = e.join((st[(which || 'entry') + 'Mode'] === 'any') ? ' or ' : ' and '); if (need > 1) out = '(' + out + ') and bar_index >= ' + need;
    return out.length > 600 ? null : out;
  }
  var SW = { parse: parse, script: script, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = SW; else root.SW = SW;
})(typeof window !== 'undefined' ? window : globalThis);
