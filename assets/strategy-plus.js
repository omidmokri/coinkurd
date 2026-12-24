/* entekhab.net — Author: Omid Dabbaghchi Mokri.
   Strategy lab, second half: a rule in plain words (assets/strategy-words.js reads it), the result in R with a check on unseen data,
   a forward test on paper that is worked out again from closed candles on every visit, and a tested setup handed to the live market's
   alerts. Loaded before assets/strategy-lab.js, which calls SLP.join(api) with its engine. Nothing leaves the browser. */
(function (root) {
  'use strict';
  var KEY = 'ek_fwd', MAXF = 20, DAY = 864e5, MS = { '1d': DAY, '4h': 144e5, '1w': 6048e5 }, L = null, EX = null, READ = null, TXT = '', OPEN = {}, GONE = null, NOTE = '';
  var KIND = { num: 0, close: 0, open: 0, macd: 0, macds: 0, sma: 50, ema: 20, rsi: 14, ret: 10, dist: 200, vr: 20, atr: 14, hh: 20, ll: 20, bbu: 20, bbl: 20, fng: 0, fund: 0, hmm: 0, rule: 0 }, CAT = { hmm: 1, rule: 1 }, REG = ['bull', 'bear', 'sideways', 'high_vol'], OPS = ['<', '>', 'xa', 'xb'];
  var W = {
    w_h: ['قانونت را ساده بنویس', 'یاساکەت بە سادەیی بنووسە', 'Write your rule in plain words'],
    w_p: ['بنویس کی بخرد یا بفروشد، کی خارج شود و حد ضررت چند درصد باشد. فرم پایین خودش پر می‌شود و می‌بینی چه فهمیده.', 'بنووسە کەی بکڕێت یان بفرۆشێت، کەی دەربچێت و سنووری زیانت چەند لە سەدا بێت. فۆڕمی خوارەوە خۆی پڕ دەبێتەوە و دەبینیت چی تێگەیشتووە.', 'Say when to buy or sell, when to get out and your stop in percent. The form below fills itself in, and you see what was understood.'],
    w_go: ['بخوان و فرم را پر کن', 'بیخوێنەوە و فۆڕمەکە پڕ بکەوە', 'Read it and fill the form'], w_ex: ['نمونه جمله‌ها', 'نموونەی ڕستە', 'Example sentences'],
    w_got: ['این را فهمیدم', 'ئەمەم تێگەیشت', 'This is what was understood'], w_in: ['ورود', 'چوونەژوورەوە', 'Entry'], w_out: ['خروج', 'دەرچوون', 'Exit'], w_miss: ['این بخش را نفهمیدم، پس حسابش نکردم', 'ئەم بەشەم تێنەگەیشت، بۆیە حیسابم نەکرد', 'This part was not understood, so it was left out'],
    w_left: ['این کلمه‌ها را نادیده گرفتم', 'ئەم وشانەم پشتگوێ خست', 'These words were ignored'], w_none: ['از این جمله قانون ورود درنیامد. یکی از نمونه‌ها را ببین.', 'لەم ڕستەیە یاسای چوونەژوورەوە دەرنەکەوت. سەیری یەکێک لە نموونەکان بکە.', 'No entry rule came out of this sentence. Have a look at one of the examples.'],
    w_can: ['چیزهایی که می‌شناسد: RSI، میانگین ساده و نمایی، MACD، بولینگر، ATR، حجم، سقف و کف چندروزه، درصد ریزش و رشد، ترس و طمع، رژیم بازار و فاندینگ.', 'ئەوانەی دەیانناسێت: RSI، ناوەندی سادە و هێڵکاری، MACD، بۆلینگەر، ATR، قەبارە، لوتکە و بنی چەند ڕۆژە، ڕێژەی دابەزین و بەرزبوونەوە، ترس و تەماح، دۆخی بازاڕ و فاندینگ.', 'It knows RSI, simple and exponential averages, MACD, Bollinger bands, ATR, volume, highs and lows of the last days, percent falls and rises, Fear & Greed, the market regime and funding.'],
    n_os: ['اشباع فروش را RSI زیر ۳۰ گرفتم.', 'زیادە فرۆشتنم بە RSI خوار ٣٠ دانا.', 'Oversold was taken as RSI below 30.'], n_ob: ['اشباع خرید را RSI بالای ۷۰ گرفتم.', 'زیادە کڕینم بە RSI سەرووی ٧٠ دانا.', 'Overbought was taken as RSI above 70.'],
    n_ef: ['ترس شدید را شاخص زیر ۲۵ گرفتم.', 'ترسی زۆرم بە پێوەری خوار ٢٥ دانا.', 'Extreme fear was taken as an index below 25.'], n_eg: ['طمع شدید را شاخص بالای ۷۵ گرفتم.', 'تەماحی زۆرم بە پێوەری سەرووی ٧٥ دانا.', 'Extreme greed was taken as an index above 75.'],
    n_reg: ['حال بازار از رژیم قاعده‌محور بیت‌کوین می‌آید.', 'دۆخی بازاڕ لە دۆخی یاساییی بیتکۆینەوە دێت.', 'The market state comes from the rule-based Bitcoin regime.'], n_up: ['روند صعودی را قیمت بالای میانگین ۲۰۰ گرفتم.', 'ڕەوتی بەرزم بە نرخی سەرووی ناوەندی ٢٠٠ دانا.', 'An uptrend was taken as a price above the 200 average.'],
    n_down: ['روند نزولی را قیمت زیر میانگین ۲۰۰ گرفتم.', 'ڕەوتی دابەزینم بە نرخی خوار ناوەندی ٢٠٠ دانا.', 'A downtrend was taken as a price below the 200 average.'], n_vol: ['حجم بالا را ۱٫۵ برابر میانگین ۲۰ کندل گرفتم.', 'قەبارەی بەرزم بە ١٫٥ هێندەی ناوەندی ٢٠ مۆم دانا.', 'High volume was taken as 1.5 times the average of 20 candles.'],
    n_len: ['طول دوره را نگفتی؛ مقدار رایج را گذاشتم. در فرم عوضش کن.', 'درێژیی ماوەکەت نەوت؛ بەهای باوم دانا. لە فۆڕمەکەدا بیگۆڕە.', 'No length was given, so the usual one was used. Change it in the form.'], n_one: ['مدت را نگفتی؛ تغییر یک کندل را گرفتم.', 'ماوەکەت نەوت؛ گۆڕانی یەک مۆمم وەرگرت.', 'No time span was given, so the change of one candle was used.'],
    n_tf: ['این آزمایشگاه روی ۴ ساعته، روزانه و هفتگی کار می‌کند؛ تایم‌فریم فرم را نگه داشتم.', 'ئەم تاقیگەیە لەسەر ٤ کاتژمێری، ڕۆژانە و هەفتانە کار دەکات؛ کاتی فۆڕمەکەم هێشتەوە.', 'This lab works on 4-hour, daily and weekly candles; the form\'s timeframe was kept.'], n_r: ['هدف را بر حسب ریسک گفتی ولی حد ضرر ندادی؛ بدون حد ضرر حساب نمی‌شود.', 'ئامانجت بە مەترسی وت بەڵام سنووری زیانت نەدا؛ بەبێ سنووری زیان حیساب ناکرێت.', 'The target was given in units of risk but there is no stop, so it cannot be worked out.'],
    n_mix: ['«و» و «یا» را با هم نوشتی؛ این فرم در هر بخش یکی را می‌گیرد. پایین نگاهش کن.', '«و» و «یان»ت پێکەوە نووسی؛ ئەم فۆڕمە لە هەر بەشێکدا یەکێکیان وەردەگرێت. لە خوارەوە سەیری بکە.', 'You mixed "and" with "or"; the form takes one of them per part. Check it below.'], n_noentry: ['شرط ورود پیدا نشد.', 'مەرجی چوونەژوورەوە نەدۆزرایەوە.', 'No entry rule was found.'],
    n_noexit: ['راه خروج ننوشتی. تا شرط خروج، حد سود یا مدت نگذاری، معامله باز می‌ماند.', 'ڕێگەی دەرچوونت نەنووسیوە. تا مەرجی دەرچوون، سنووری قازانج یان ماوە دانەنێیت، مامەڵەکە کراوە دەمێنێتەوە.', 'There is no way out. Until you add an exit rule, a target or a time limit, the trade stays open.'], n_onlysl: ['فقط با حد ضرر خارج می‌شود. شاید حد سود یا شرط خروج هم بخواهی.', 'تەنها بە سنووری زیان دەردەچێت. لەوانەیە سنووری قازانج یان مەرجی دەرچوونیشت بوێت.', 'It only gets out at the stop. You may want a target or an exit rule too.'],
    n_coin: ['ارز را نگفتی؛ ارز فرم ماند.', 'دراوەکەت نەوت؛ دراوی فۆڕمەکە مایەوە.', 'No coin was named; the form\'s coin was kept.'], n_tfd: ['تایم‌فریم را نگفتی؛ تایم‌فریم فرم ماند.', 'کاتەکەت نەوت؛ کاتی فۆڕمەکە مایەوە.', 'No timeframe was named; the form\'s timeframe was kept.'],
    r_h: ['نتیجه بر حسب ریسک، و آزمون روی دادهٔ دیده‌نشده', 'ئەنجام بەپێی مەترسی، و تاقیکردنەوە لەسەر داتای نەبینراو', 'Result per unit of risk, and a check on unseen data'], r_avg: ['میانگین هر معامله (R)', 'ناوەندی هەر مامەڵە (R)', 'Average per trade (R)'], r_sum: ['جمع R', 'کۆی R', 'Total R'],
    r_sl: ['۱R یعنی فاصلهٔ حد ضررت. کارمزد و لغزش هم کم شده، پس باخت کامل کمی بیشتر از ۱R است.', '١R واتە دووریی سنووری زیانت. کرێ و خلیسکانیش کەمکراوەتەوە، بۆیە دۆڕانی تەواو کەمێک لە ١R زیاترە.', '1R is the distance to your stop. Fees and slippage are taken off too, so a full loss is a little more than 1R.'],
    r_no: ['حد ضرر نداری؛ پس ۱R را میانگین باخت همین آزمون گرفتم.', 'سنووری زیانت نییە؛ بۆیە ١R بە ناوەندی دۆڕانی هەمان تاقیکردنەوە دانرا.', 'There is no stop, so 1R is the average loss of this same test.'], r_nu: ['بدون حد ضرر و بدون حتی یک باخت، R معنا ندارد.', 'بەبێ سنووری زیان و بەبێ هیچ دۆڕانێک، R واتای نییە.', 'With no stop and not one loss, R has no meaning.'],
    u_1: ['۷۰٪ اول', '٧٠٪ی یەکەم', 'First 70%'], u_2: ['۳۰٪ آخر', '٣٠٪ی کۆتایی', 'Last 30%'],
    u_few: ['در یکی از دو بخش کمتر از ۱۰ معامله هست؛ از این مقایسه نتیجه نگیر.', 'لە یەکێک لە دوو بەشەکەدا کەمتر لە ١٠ مامەڵە هەیە؛ ئەنجام لەم بەراوردە وەرمەگرە.', 'One of the two parts has fewer than 10 trades; draw no conclusion from this comparison.'], u_bad0: ['قانون حتی در بخش اول هم سود متوسط نداشت.', 'یاساکە تەنانەت لە بەشی یەکەمیشدا قازانجی ناوەندی نەبوو.', 'The rule had no average profit even in the first part.'],
    u_ok: ['در بخش آخر هم بیشتر سود متوسطش ماند. نشانهٔ خوبی است، نه تضمین.', 'لە بەشی کۆتاییشدا زۆربەی قازانجی ناوەندی مایەوە. نیشانەیەکی باشە، نەک گەرەنتی.', 'Most of its average profit held in the last part too. A good sign, not a guarantee.'], u_weak: ['در بخش آخر هنوز مثبت است ولی خیلی ضعیف‌تر شده.', 'لە بەشی کۆتاییدا هێشتا ئەرێنییە بەڵام زۆر لاوازتر بووە.', 'It is still positive in the last part, but much weaker.'], u_bad: ['در بخش آخر سودش از بین رفت. احتمال دارد فقط با گذشته جور شده باشد.', 'لە بەشی کۆتاییدا قازانجەکەی نەما. لەوانەیە تەنها لەگەڵ ڕابردوو گونجابێت.', 'Its profit was gone in the last part. It may only have fitted the past.'],
    u_note: ['اگر بعد از دیدن این جدول قانون را عوض کنی، بخش آخر دیگر دیده‌نشده نیست. تست رو به جلو تنها آزمونی است که دست‌کاری نمی‌شود.', 'ئەگەر دوای بینینی ئەم خشتەیە یاساکە بگۆڕیت، بەشی کۆتایی چیتر نەبینراو نییە. تاقیکردنەوەی بەرەوپێش تەنها تاقیکردنەوەیەکە کە دەستکاری ناکرێت.', 'Once you change the rule after seeing this table, the last part is no longer unseen. The forward test is the only one that cannot be bent.'],
    f_h: ['تست رو به جلو روی کاغذ', 'تاقیکردنەوەی بەرەوپێش لەسەر کاغەز', 'Forward test on paper'], f_p: ['از امروز قانون قفل می‌شود و هر بار که بیایی، معامله‌هایش از کندل‌های بسته‌شده حساب می‌شوند. سفارشی فرستاده نمی‌شود و پولی در کار نیست.', 'لە ئەمڕۆوە یاساکە قوفڵ دەبێت و هەر جارێک بێیتەوە، مامەڵەکانی لە مۆمە داخراوەکانەوە حیساب دەکرێن. هیچ داواکارییەک نانێردرێت و پارە لە ئارادا نییە.', 'From today the rule is locked, and on every visit its trades are worked out from closed candles. No order is sent and no money is involved.'],
    f_go: ['شروع تست رو به جلو', 'دەستپێکردنی تاقیکردنەوەی بەرەوپێش', 'Start a forward test'], f_on: ['شروع شد. هر وقت برگشتی نتیجه‌اش بالای همین صفحه است.', 'دەستی پێکرد. هەر کات گەڕایتەوە ئەنجامەکەی لە سەرووی هەمان پەڕەیە.', 'Started. Its result is at the top of this page whenever you come back.'], f_dup: ['همین قانون همین حالا در حال تست است.', 'هەمان یاسا هەر ئێستا لە تاقیکردنەوەدایە.', 'This very rule is already being tested.'], f_max: ['جا برای ۲۰ تست هست. اول یکی را حذف کن.', 'جێگە بۆ ٢٠ تاقیکردنەوە هەیە. سەرەتا یەکێک بسڕەوە.', 'There is room for 20 tests. Delete one first.'], f_full: ['حافظهٔ مرورگر پر است و ذخیره نشد.', 'بیرگەی وێبگەڕەکە پڕە و پاشەکەوت نەکرا.', 'The browser\'s storage is full, so it was not saved.'],
    f_l: ['تست‌های رو به جلوی تو', 'تاقیکردنەوە بەرەوپێشەکانت', 'Your forward tests'], f_since: ['شروع', 'دەستپێک', 'Started'], f_n: ['معاملهٔ بسته', 'مامەڵەی داخراو', 'Closed trades'], f_net: ['بازده خالص', 'قازانجی پاک', 'Net return'], f_avg: ['میانگین تا حالا', 'ناوەند تا ئێستا', 'Average so far'], f_bt: ['میانگین بک‌تست', 'ناوەندی باکتێست', 'Back-test average'], f_rng: ['بازهٔ عادی برای همین تعداد', 'مەودای ئاسایی بۆ هەمان ژمارە', 'Usual range for this many'], f_open: ['معاملهٔ باز', 'مامەڵەی کراوە', 'Open trade'], f_noopen: ['معاملهٔ بازی ندارد.', 'مامەڵەی کراوەی نییە.', 'No open trade.'], f_wait: ['هنوز هیچ معامله‌ای نشده. قانون منتظر شرط ورود است.', 'هێشتا هیچ مامەڵەیەک نەکراوە. یاساکە چاوەڕێی مەرجی چوونەژوورەوەیە.', 'No trade yet. The rule is waiting for its entry.'],
    f_few: ['زیر ۱۰ معامله هنوز برای قضاوت کم است.', 'لە خوار ١٠ مامەڵە هێشتا بۆ بڕیاردان کەمە.', 'Under 10 trades it is too few to judge yet.'], f_in: ['با بک‌تست می‌خواند.', 'لەگەڵ باکتێستەکە دەگونجێت.', 'In line with the back-test.'], f_lo: ['از آنچه بک‌تست می‌گفت بدتر است.', 'لەوەی باکتێستەکە دەیوت خراپترە.', 'Worse than the back-test said.'], f_hi: ['از آنچه بک‌تست می‌گفت بهتر است.', 'لەوەی باکتێستەکە دەیوت باشترە.', 'Better than the back-test said.'], f_x: ['حذف', 'سڕینەوە', 'Delete'], f_stop: ['توقف', 'ڕاگرتن', 'Stop'], f_stopd: ['متوقف شد', 'ڕاگیرا', 'Stopped'], f_undo: ['برگردان', 'بیگەڕێنەوە', 'Undo'], f_gone: ['تست حذف شد.', 'تاقیکردنەوەکە سڕایەوە.', 'The test was deleted.'], f_load: ['باز کردن در فرم', 'کردنەوە لە فۆڕمەکەدا', 'Open in the form'], f_net_e: ['کندل‌ها نرسید؛ بعداً دوباره حساب می‌شود.', 'مۆمەکان نەگەیشتن؛ دواتر دووبارە حیساب دەکرێتەوە.', 'The candles did not arrive; it is worked out again later.'], f_more: ['معامله‌ها', 'مامەڵەکان', 'Trades'],
    a_h: ['خبرم کن وقتی این شرایط پیش آمد', 'ئاگادارم بکەوە کاتێک ئەم بارە هاتە پێش', 'Tell me when this setup appears'], a_p: ['شرط ورود به هشدارهای بازار زنده می‌رود و نتیجهٔ همین آزمون هم کنارش نوشته می‌شود. این هشدار فقط وقتی بررسی می‌شود که صفحهٔ بازار زنده در همین مرورگر باز باشد؛ هر بار که کندل بسته می‌شود.', 'مەرجی چوونەژوورەوە دەچێتە ئاگادارییەکانی بازاڕی زیندوو و ئەنجامی هەمان تاقیکردنەوەش لەتەنیشتی دەنووسرێت. ئەم ئاگادارییە تەنها کاتێک دەپشکنرێت کە پەڕەی بازاڕی زیندوو لە هەمان وێبگەڕدا کراوە بێت؛ هەر جارێک مۆمێک دادەخرێت.', 'The entry rule goes to the live market\'s alerts with the record of this test beside it. This alert is checked only while the live market page is open in this same browser, each time a candle closes.'],
    a_go: ['ساختن هشدار', 'دروستکردنی ئاگاداری', 'Make the alert'], a_on: ['هشدار ساخته شد. در بازار زنده، بخش هشدارها می‌بینی‌اش.', 'ئاگادارییەکە دروستکرا. لە بازاڕی زیندوو، بەشی ئاگادارییەکان دەیبینیت.', 'The alert was made. You will find it in the live market, under alerts.'], a_no: ['این قانون از ترس و طمع، رژیم بازار یا فاندینگ استفاده می‌کند و هشدار چارت این‌ها را نمی‌بیند. تست رو به جلو برایش کار می‌کند.', 'ئەم یاسایە ترس و تەماح، دۆخی بازاڕ یان فاندینگ بەکاردێنێت و ئاگاداریی چارت ئەمانە نابینێت. تاقیکردنەوەی بەرەوپێش بۆی کار دەکات.', 'This rule uses Fear & Greed, the market regime or funding, which a chart alert cannot see. The forward test does work for it.'], a_long: ['این قانون برای یک هشدار بلند است؛ شرط‌ها را کمتر کن.', 'ئەم یاسایە بۆ یەک ئاگاداری درێژە؛ مەرجەکان کەم بکەوە.', 'This rule is too long for one alert; use fewer conditions.'], a_dup: ['همین هشدار از قبل هست.', 'هەمان ئاگاداری پێشتر هەیە.', 'This alert already exists.'], a_mk: ['رفتن به بازار زنده', 'چوون بۆ بازاڕی زیندوو', 'Go to the live market'],
    a_m1: ['تست', 'تاقیکردنەوە', 'Test'], a_m2: ['معامله', 'مامەڵە', 'trades'], a_m3: ['برد', 'بردنەوە', 'wins'], a_m4: ['دیده‌نشده', 'نەبینراو', 'unseen']
  };
  var EXA = [
    ['وقتی RSI زیر ۳۰ رفت و قیمت بالای میانگین ۲۰۰ بود بخر، وقتی RSI بالای ۶۰ رفت بفروش، حد ضرر ۸٪', 'سقف ۲۰ روزه را با حجم ۱٫۵ برابر میانگین شکست، اتریوم بخر. زیر میانگین ۲۰ بفروش. حد ضرر ۸٪', 'بیت‌کوین در ۳ روز ۱۰٪ ریخت بخر و بعد از ۵ روز ببند'],
    ['کاتێک RSI لە ٣٠ کەمتر بوو و نرخ لە سەرووی ناوەندی ٢٠٠ بوو بکڕە، کاتێک RSI لە ٦٠ زیاتر بوو بیفرۆشە، سنووری زیان ٨٪', 'کاتێک لوتکەی ٢٠ ڕۆژە بشکێنێت ئیتەریۆم بکڕە، دەرچوون کاتێک نرخ لە خوار ناوەندی ٢٠ بێت، سنووری زیان ٨٪', 'کاتێک ناوەندی ٥٠ لە خوارەوە ناوەندی ٢٠٠ ببڕێت بکڕە، پێچەوانە بوو بفرۆشە'],
    ['Buy when RSI is below 30 and price is above the 200-day average, sell when RSI is above 60, stop 8%', 'Buy ETH when price breaks the 20-day high with volume 1.5x average, exit below the 20 sma, stop 8%', 'Short on 4h when RSI > 78, cover when RSI < 50, stop 4%, target 2R']
  ];
  function lg() { return { fa: 0, ckb: 1, en: 2 }[L ? L.lang() : 'en']; }
  function t(k) { return W[k] ? W[k][lg()] : L.t(k); }
  function e(s) { return L.esc(s); }
  function mean(a) { return a.length ? a.reduce(function (p, x) { return p + x; }, 0) / a.length : null; }
  function sd(a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(a.reduce(function (p, x) { return p + (x - m) * (x - m); }, 0) / (a.length - 1)); }
  function n0(v, lo, hi, d) { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }

  /* a rule that comes from a link or from storage: only known names, only sane numbers; null when nothing usable is left */
  function clean(s) {
    if (!s || typeof s !== 'object') return null;
    function side(o) { if (!o || !Object.prototype.hasOwnProperty.call(KIND, o.k)) return null; var r = { k: o.k }; if (KIND[o.k]) r.p = Math.round(n0(o.p, 1, 500, KIND[o.k])); if (o.k === 'num') { if (!isFinite(+o.v)) return null; r.v = +o.v; } return r; }
    function list(a) {
      return (Array.isArray(a) ? a : []).slice(0, 12).map(function (c) {
        var A = c && side(c.a); if (!A || A.k === 'num') return null; if (CAT[A.k]) return { a: A, op: c.op === 'isnt' ? 'isnt' : 'is', b: { k: 'reg', v: c.b && REG.indexOf(c.b.v) >= 0 ? c.b.v : 'bull' } };
        var B = side(c.b); return B && !CAT[B.k] && OPS.indexOf(c.op) >= 0 ? { a: A, op: c.op, b: B } : null;
      }).filter(Boolean);
    }
    var coin = String(s.coin || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), o = { coin: coin || 'BTC', tf: MS[s.tf] ? s.tf : '1d', from: /^20\d\d-[01]\d-[0-3]\d$/.test(s.from || '') ? s.from : '2018-01-01', side: s.side === 'short' ? 'short' : 'long', entryMode: s.entryMode === 'any' ? 'any' : 'all', exitMode: s.exitMode === 'all' ? 'all' : 'any',
      sl: n0(s.sl, 0, 99, 0), tp: n0(s.tp, 0, 1e4, 0), hold: Math.round(n0(s.hold, 0, 1e4, 0)), fee: n0(s.fee, 0, 5, 0.1), slip: n0(s.slip, 0, 5, 0.05), entry: list(s.entry), exit: list(s.exit) };
    return o.entry.length ? o : null;
  }
  /* what one R is worth as a share of the position: the stop, or without one the average loss */
  function unit(tr, st) { if (+st.sl > 0) return +st.sl / 100; var l = tr.filter(function (x) { return x.r < 0; }).map(function (x) { return -x.r; }); return l.length ? mean(l) : null; }
  function sum1(tr, u) { var r = tr.map(function (x) { return x.r; }), R = u ? r.map(function (x) { return x / u; }) : [], g = 0, l = 0; r.forEach(function (x) { if (x > 0) g += x; else l -= x; }); return { n: r.length, win: r.length ? r.filter(function (x) { return x > 0; }).length / r.length : null, avg: mean(R), sum: R.length ? R.reduce(function (a, b) { return a + b; }, 0) : null, sd: sd(R), net: r.reduce(function (a, b) { return a * (1 + b); }, 1) - 1, pf: l > 0 ? g / l : g > 0 ? Infinity : null }; }
  /* the first 70 % beside the last 30 %, each worked alone with the same rule and the same R */
  function unseen(X) { var n = X.D.c.length, cut = X.a + Math.floor((n - X.a) * 0.7), u = unit(X.R.trades, X.st), A = L.backtest(X.D, X.st, X.a, cut, false), B = L.backtest(X.D, X.st, cut, n, false), a = sum1(A.trades, u), b = sum1(B.trades, u), k = u == null || a.n < 10 || b.n < 10 ? 'u_few' : a.avg <= 0 ? 'u_bad0' : b.avg <= 0 ? 'u_bad' : b.avg >= a.avg / 2 ? 'u_ok' : 'u_weak'; return { a: a, b: b, u: u, cut: cut, v: k }; }
  function warm(st) { var p = 60; ['entry', 'exit'].forEach(function (g) { st[g].forEach(function (c) { [c.a, c.b].forEach(function (o) { if (o.p) p = Math.max(p, o.p * (/^(ema|rsi|atr)$/.test(o.k) ? 4 : 1) + 5); if (/^macd/.test(o.k)) p = Math.max(p, 140); }); }); }); return Math.max(250, p); }

  /* -------------------------------------------------------------- the words of one rule */
  function side1(o) { return o.k === 'num' ? L.nf(o.v, o.v % 1 ? 2 : 0) : L.t(o.k) + (o.p ? ' ' + L.loc(o.p) : ''); }
  function line(l, m) { return l.map(function (c) { return CAT[c.a.k] ? L.t(c.a.k) + ' ' + L.t(c.op) + ' ' + L.t(c.b.v) : side1(c.a) + ' ' + (c.op === 'xa' || c.op === 'xb' ? L.t(c.op) : c.op) + ' ' + side1(c.b); }).join(m === 'any' ? ' | ' : ' + '); }
  function risk(s) { return [[s.sl, 'sl'], [s.tp, 'tp']].filter(function (x) { return x[0] > 0; }).map(function (x) { return L.t(x[1]).replace(/\s*[(（].*$/, '').replace(/\s*[%٪]\s*$/, '') + ' ' + L.nf(x[0], x[0] % 1 ? 1 : 0) + (lg() === 2 ? '%' : '٪'); }).concat(s.hold > 0 ? [L.t('hold').replace(/\s*\(.*$/, '') + ' ' + L.loc(s.hold)] : []).join(' · '); }
  function RR(v, d) { return v == null || !isFinite(v) ? '—' : '<bdi dir="ltr" class="' + (v > 0 ? 'up' : v < 0 ? 'down' : '') + '">' + L.nf(v, d == null ? 2 : d, true) + 'R</bdi>'; }
  function kp(l, v) { return '<div class="rc-kpi"><small>' + e(l) + '</small><b>' + v + '</b></div>'; }

  /* -------------------------------------------------------------- above the form: running tests and the text box */
  function top() {
    var h = fwd() + '<div class="rc-card slp-w"><h2>' + e(t('w_h')) + '</h2><p class="mut">' + e(t('w_p')) + '</p><textarea class="slp-t" rows="3" maxlength="1200" dir="auto" aria-label="' + e(t('w_h')) + '" placeholder="' + e(EXA[lg()][0]) + '">' + e(TXT) + '</textarea><div class="sl-row"><button type="button" class="sl-run" data-slp="read">' + e(t('w_go')) + '</button></div><div class="slp-ex" role="group" aria-label="' + e(t('w_ex')) + '">' + EXA[lg()].map(function (x, i) { return '<button type="button" data-slp="ex" data-v="' + i + '">' + e(x) + '</button>'; }).join('') + '</div>';
    if (READ) {
      var s = READ.st; h += '<div class="slp-g" role="status">';
      if (!READ.ok) h += '<p class="slp-warn">' + e(t('w_none')) + '</p>'; else h += '<h3>' + e(t('w_got')) + '</h3><ul><li><b>' + e(L.t(s.side)) + '</b> · <bdi dir="ltr">' + e(s.coin) + ' ' + e(s.tf.toUpperCase()) + '</bdi></li><li><b>' + e(t('w_in')) + ':</b> ' + e(line(s.entry, s.entryMode)) + '</li>' + (s.exit.length ? '<li><b>' + e(t('w_out')) + ':</b> ' + e(line(s.exit, s.exitMode)) + '</li>' : '') + (risk(s) ? '<li>' + e(risk(s)) + '</li>' : '') + '</ul>';
      if (READ.miss.length) h += '<p class="slp-warn">' + e(t('w_miss')) + ': <bdi>' + READ.miss.map(e).join('</bdi>، <bdi>') + '</bdi></p>';
      if (READ.left.length) h += '<p class="mut">' + e(t('w_left')) + ': <bdi>' + READ.left.map(e).join('</bdi>، <bdi>') + '</bdi></p>';
      var no = READ.notes.map(function (x) { return x[0]; }).filter(function (k, i, a) { return W[k] && a.indexOf(k) === i && !(k === 'n_noentry'); }); if (no.length) h += '<ul class="mut slp-n">' + no.map(function (k) { return '<li>' + e(t(k)) + '</li>'; }).join('') + '</ul>';
      if (!READ.ok) h += '<p class="mut">' + e(t('w_can')) + '</p>'; h += '</div>';
    }
    return h + '</div>';
  }
  function read(txt) { TXT = String(txt || '').slice(0, 1200); READ = root.SW.parse(TXT, L.st()); if (READ.ok) { READ.st = clean(READ.st); L.set(READ.st); } else L.redraw(); }

  /* -------------------------------------------------------------- under the result */
  function result(X) {
    var U = X.un || (X.un = unseen(X)), a = sum1(X.R.trades, U.u), h = '<section class="rc-sec"><h2>' + e(t('r_h')) + '</h2>', pf = function (v) { return v === Infinity ? '∞' : L.nf(v, 2); };
    if (!X.R.trades.length) return '';
    h += '<div class="rc-kpis">' + kp(t('r_avg'), RR(a.avg)) + kp(t('r_sum'), RR(a.sum, 1)) + '</div><p class="mut">' + e(t(+X.st.sl > 0 ? 'r_sl' : U.u ? 'r_no' : 'r_nu')) + '</p>';
    h += '<div class="rc-tbl"><table><thead><tr><th></th><th>' + e(t('u_1')) + '</th><th>' + e(t('u_2')) + '</th></tr></thead><tbody>' + [['', function (s, i) { return L.fdate(X.D.t[i ? U.cut : X.a]) + ' – ' + L.fdate(X.D.t[i ? X.D.t.length - 1 : U.cut - 1]); }], [L.t('k_n'), function (s) { return L.nf(s.n); }], [L.t('k_win'), function (s) { return L.pc(s.win, 0); }], [t('r_avg'), function (s) { return RR(s.avg); }], [L.t('k_ret'), function (s) { return '<span class="' + (s.net > 0 ? 'up' : s.net < 0 ? 'down' : '') + '">' + L.pc(s.net, 1, true) + '</span>'; }], [L.t('k_pf'), function (s) { return pf(s.pf); }]].map(function (r) { return '<tr><td>' + e(r[0]) + '</td><td>' + r[1](U.a, 0) + '</td><td>' + r[1](U.b, 1) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<p><b class="' + ({ u_ok: 'up', u_bad: 'down', u_bad0: 'down' }[U.v] || '') + '">' + e(t(U.v)) + '</b></p><p class="mut">' + e(t('u_note')) + '</p></section>';
    h += '<section class="rc-sec slp-two"><div><h2>' + e(t('f_h')) + '</h2><p class="mut">' + e(t('f_p')) + '</p><button type="button" class="sl-run" data-slp="fgo">' + e(t('f_go')) + '</button><p class="slp-m" data-m="f" role="status"></p></div><div><h2>' + e(t('a_h')) + '</h2><p class="mut">' + e(t('a_p')) + '</p><button type="button" class="rc-btn2" data-slp="ago">' + e(t('a_go')) + '</button><p class="slp-m" data-m="a" role="status"></p></div></section>';
    return h;
  }
  function say(w, k, x) { var el = L.root.querySelector('.slp-m[data-m=' + w + ']'); if (el) el.innerHTML = e(t(k)) + (x || ''); }

  /* -------------------------------------------------------------- forward tests */
  function rd(k) { try { var v = JSON.parse(root.localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (x) { return []; } }
  function wr(k, v) { try { root.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (x) { return false; } }
  function tests() { return rd(KEY).map(function (f) { var st = f && clean(f.st), b = (f && f.bt) || {}; if (!st || typeof f.id !== 'string' || !/^[\w-]{1,30}$/.test(f.id) || !(f.t0 > 1.4e12 && f.t0 < 4e12)) return null; return { id: f.id, st: st, t0: +f.t0, t1: f.t1 > f.t0 ? +f.t1 : 0, bt: { n: Math.round(n0(b.n, 0, 1e6, 0)), win: n0(b.win, 0, 1, 0), avg: b.avg == null ? null : n0(b.avg, -1e4, 1e4, null), sd: n0(b.sd, 0, 1e4, 0), u: n0(b.u, 0, 10, 0) || null } }; }).filter(Boolean).slice(0, MAXF); }
  function same(a, b) { function k(s) { s = clean(s); delete s.from; return JSON.stringify(s); } return k(a) === k(b); }
  /* the rule on the closed candles since its start: only trades opened after the start count, and the last one may still be open */
  function forward(f, D) {
    var a = 0; while (a < D.t.length && D.t[a] < f.t0) a++; var b = D.t.length; if (f.t1) while (b > a && D.t[b - 1] >= f.t1) b--; if (b - a < 1) return { tr: [], open: null, s: sum1([], f.bt.u), bars: 0 };
    var R = L.backtest(D, f.st, a, b, false), tr = R.trades.slice(), op = null; if (!f.t1 && tr.length && tr[tr.length - 1].why === 'end') op = tr.pop();
    var s = sum1(tr, f.bt.u), se = f.bt.sd && s.n ? 1.96 * f.bt.sd / Math.sqrt(s.n) : null, o = { tr: tr, open: op, s: s, bars: b - a, lo: se == null || f.bt.avg == null ? null : f.bt.avg - se, hi: se == null || f.bt.avg == null ? null : f.bt.avg + se };
    o.v = s.n < 10 ? 'f_few' : o.lo == null || s.avg == null ? '' : s.avg < o.lo ? 'f_lo' : s.avg > o.hi ? 'f_hi' : 'f_in'; o.D = D; return o;
  }
  var DONE = {}, ERR = {};
  function work() {
    tests().reduce(function (p, f) { return p.then(function () { if (DONE[f.id]) return; return L.data(f.st, f.t0 - warm(f.st) * MS[f.st.tf]).then(function (D) { DONE[f.id] = forward(f, D); delete ERR[f.id]; }, function () { ERR[f.id] = 1; }).then(paint); }); }, Promise.resolve());
  }
  function fwd() {
    var F = tests(); return '<div class="slp-f">' + (GONE ? '<p class="slp-note" role="status">' + e(t('f_gone')) + ' <button type="button" class="rc-btn2" data-slp="fundo">' + e(t('f_undo')) + '</button></p>' : '') + (F.length ? '<section class="rc-card"><h2>' + e(t('f_l')) + '</h2>' + F.map(card).join('') + '</section>' : '') + '</div>';
  }
  function card(f) {
    var o = DONE[f.id], h = '<article class="slp-c"><header><b><bdi dir="ltr">' + e(f.st.coin) + ' ' + e(f.st.tf.toUpperCase()) + '</bdi> · ' + e(L.t(f.st.side)) + '</b><span class="mut">' + e(t('f_since')) + ' ' + L.fdate(f.t0) + (f.t1 ? ' · ' + e(t('f_stopd')) + ' ' + L.fdate(f.t1) : '') + '</span></header><p class="mut slp-r">' + e(line(f.st.entry, f.st.entryMode)) + (f.st.exit.length ? ' ⇢ ' + e(line(f.st.exit, f.st.exitMode)) : '') + (risk(f.st) ? ' · ' + e(risk(f.st)) : '') + '</p>';
    if (!o) h += '<p class="mut">' + e(ERR[f.id] ? t('f_net_e') : '…') + '</p>'; else {
      h += '<div class="rc-kpis">' + kp(t('f_n'), L.nf(o.s.n)) + kp(t('f_avg'), RR(o.s.avg)) + kp(t('f_bt'), RR(f.bt.avg)) + (o.lo != null ? kp(t('f_rng'), RR(o.lo) + ' … ' + RR(o.hi)) : '') + kp(t('f_net'), L.pc(o.s.n ? o.s.net : null, 1, true)) + '</div>';
      h += '<p><b class="' + ({ f_lo: 'down', f_hi: 'up' }[o.v] || '') + '">' + e(!o.s.n && !o.open ? t('f_wait') : o.v ? t(o.v) : '') + '</b> ' + (o.open ? e(t('f_open')) + ': ' + L.fdate(o.D.t[o.open.ei], f.st.tf === '4h') + ' · <bdi dir="ltr">' + L.nf(o.open.ep, o.open.ep < 1 ? 5 : 2) + '</bdi> · ' + RR(f.bt.u ? o.open.r / f.bt.u : null) : o.s.n ? e(t('f_noopen')) : '') + '</p>';
      if (o.tr.length) h += '<details' + (OPEN[f.id] ? ' open' : '') + '><summary data-slp-open="' + e(f.id) + '">' + e(t('f_more')) + ' (' + L.nf(o.tr.length) + ')</summary><div class="rc-tbl"><table><tbody>' + o.tr.slice(-30).reverse().map(function (x) { return '<tr><td>' + L.fdate(o.D.t[x.ei], f.st.tf === '4h') + '</td><td>' + L.fdate(o.D.t[x.xi], f.st.tf === '4h') + '</td><td>' + RR(f.bt.u ? x.r / f.bt.u : null) + '</td><td>' + L.pc(x.r, 2, true) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    }
    return h + '<div class="sl-row"><button type="button" class="rc-btn2" data-slp="fload" data-v="' + e(f.id) + '">' + e(t('f_load')) + '</button>' + (f.t1 ? '' : '<button type="button" class="rc-btn2" data-slp="fstop" data-v="' + e(f.id) + '">' + e(t('f_stop')) + '</button>') + '<button type="button" class="rc-btn2" data-slp="fdel" data-v="' + e(f.id) + '">' + e(t('f_x')) + '</button></div></article>';
  }
  function paint() { var el = L.root.querySelector('.slp-f'); if (el) el.outerHTML = fwd(); }
  function start(X, now) {
    var F = tests(), st = clean(X.st), U = X.un || (X.un = unseen(X)), a = sum1(X.R.trades, U.u); if (!st) return 'w_none'; if (F.some(function (f) { return !f.t1 && same(f.st, st); })) return 'f_dup'; if (F.length >= MAXF) return 'f_max'; now = now || Date.now();
    F.unshift({ id: 'f' + now.toString(36) + Math.random().toString(36).slice(2, 5), st: st, t0: now, t1: 0, bt: { n: a.n, win: a.win == null ? 0 : +a.win.toFixed(4), avg: a.avg == null ? null : +a.avg.toFixed(4), sd: +a.sd.toFixed(4), u: U.u ? +U.u.toFixed(6) : null } }); return wr(KEY, F) ? 'f_on' : 'f_full';
  }

  /* -------------------------------------------------------------- a tested setup becomes an alert of the live market (assets/pro/panels.js, kind 'multi') */
  var SRC = { close: 'close', open: 'open', sma: 'sma', ema: 'ema', rsi: 'rsi', ret: 'roc', atr: 'atrp', hh: 'hh', ll: 'll', macd: 'macd', macds: 'macds', bbu: 'bbu', bbl: 'bbl' };
  function spec(st) {                  /* the same rule for the market's own rule builder, when it has a name for every value */
    if (st.entry.length > 6) return null; var ok = true, sd2 = function (o) { if (!SRC[o.k]) { ok = false; return { s: 'close' }; } var r = { s: SRC[o.k] }; if (o.p) r.l = o.p; return r; };
    var c = st.entry.map(function (x) { return { not: false, a: sd2(x.a), op: { '<': 'lt', '>': 'gt', xa: 'xup', xb: 'xdn' }[x.op], b: x.b.k === 'num' ? { t: 'n', v: x.b.v } : Object.assign({ t: 's' }, sd2(x.b)) }; }); return ok ? { j: 'and', g: [{ j: st.entryMode === 'any' ? 'or' : 'and', not: false, c: c }] } : null;
  }
  function record(X) { var U = X.un || (X.un = unseen(X)), a = sum1(X.R.trades, U.u), sg = function (v) { return (v > 0 ? '+' : '') + v.toFixed(2) + 'R'; }; return (t('a_m1') + ': ' + a.n + ' ' + t('a_m2') + (a.n ? ', ' + t('a_m3') + ' ' + Math.round(a.win * 100) + '%' : '') + (a.avg != null ? ', ' + sg(a.avg) : '') + (U.b.avg != null ? ', ' + t('a_m4') + ' ' + sg(U.b.avg) : '')).slice(0, 80); }
  function alertOf(X, now) {
    var st = clean(X.st); if (!st) return { err: 'w_none' }; if (st.entry.some(function (c) { return /^(fng|fund|hmm|rule)$/.test(c.a.k) || /^(fng|fund)$/.test(c.b.k); })) return { err: 'a_no' };
    var ex = root.SW.script(st, 'entry'); if (!ex) return { err: 'a_long' }; now = now || Date.now();
    var o = { id: now.toString(36) + Math.random().toString(36).slice(2, 7), sym: st.coin, k: 'multi', expr: ex, tf: st.tf, mode: 'bar', on: true, at: now, msg: record(X), st: { side: st.side, sl: st.sl, tp: st.tp } }, sp = spec(st); if (sp) o.spec = sp; return { a: o };
  }
  function arm(X) {
    var r = alertOf(X); if (r.err) return r.err; var A = rd('ek_pro_alerts'); if (A.some(function (a) { return a && a.k === 'multi' && a.on && a.sym === r.a.sym && a.tf === r.a.tf && a.expr === r.a.expr; })) return 'a_dup';
    A.unshift(r.a); if (!wr('ek_pro_alerts', A)) return 'f_full'; try { root.dispatchEvent(new root.Event('ek-alerts')); } catch (x) { } return 'a_on';
  }

  function press(b) {
    var a = b.getAttribute('data-slp'), v = b.getAttribute('data-v'), F, X = L.last();
    if (a === 'read') read(L.root.querySelector('.slp-t').value); else if (a === 'ex') read(EXA[lg()][+v]);
    else if (a === 'fgo' && X) { var k = start(X); if (k === 'f_on') { GONE = null; paint(); work(); } say('f', k); }
    else if (a === 'ago' && X) { var q = arm(X); say('a', q, q === 'a_on' || q === 'a_dup' ? ' <a href="/market/?s=' + e(clean(X.st).coin) + '">' + e(t('a_mk')) + '</a>' : ''); }
    else if (a === 'fdel') { F = tests(); GONE = { at: F.map(function (f) { return f.id; }).indexOf(v), f: F.filter(function (f) { return f.id === v; })[0] }; if (!GONE.f) { GONE = null; return; } wr(KEY, F.filter(function (f) { return f.id !== v; })); paint(); }
    else if (a === 'fundo' && GONE) { F = tests(); F.splice(GONE.at, 0, GONE.f); wr(KEY, F); GONE = null; paint(); work(); }
    else if (a === 'fstop') { F = tests(); F.forEach(function (f) { if (f.id === v) { f.t1 = Math.max(Date.now(), f.t0 + 1); } }); wr(KEY, F); delete DONE[v]; paint(); work(); }
    else if (a === 'fload') { F = tests().filter(function (f) { return f.id === v; })[0]; if (F) { READ = null; L.set(F.st); } }
  }
  root.SLP = { W: W, clean: clean, unit: unit, sum1: sum1, warm: warm, spec: spec, EXA: EXA,
    join: function (api) { L = api; L.root.addEventListener('click', function (ev) { var b = ev.target.closest('[data-slp]'); if (b) { press(b); return; } var s = ev.target.closest('[data-slp-open]'); if (s) { var id = s.getAttribute('data-slp-open'); OPEN[id] = !OPEN[id]; } }); L.root.addEventListener('input', function (ev) { if (ev.target.classList.contains('slp-t')) TXT = ev.target.value; }); root.addEventListener('storage', function (ev) { if (ev.key === KEY) { paint(); work(); } }); },
    top: top, result: result, work: work, tests: tests, forward: forward, start: start, alertOf: alertOf, unseen: unseen, forget: function () { READ = null; } };
})(window);
