/* Author: Omid Dabbaghchi Mokri. entekhab.net /calendar/: the next date of each kind with its countdown, the month grid, the next
   five weeks, the calendars to subscribe to, and what each kind of day really did to Bitcoin.
   Needs /assets/daytypes.js (EKDays: dates, numbers, exchange clocks), /assets/time/tcal.js (EKT: solar calendar) and
   /calendar/cal.js (EKCAL: the page's language, time zone and the site's own list of releases). The visitor's choices stay in
   ek_cal_d {sky: 0|1, k: ['m','x']}. Words are [Persian, Sorani, English]. Test: node tests/test_calendar_page.mjs */
(function () {
  'use strict';
  var d = document, w = window, C = w.EKCAL, D = w.EKDays, H = 36e5, DAY = 864e5, FEED = 'entekhab.net/calendar/';
  if (!C || !D) return;
  var W = {
    fomc: ['تصمیم فدرال رزرو', 'بڕیاری فیدراڵ ڕیزێرڤ', 'Fed decision'], cpi: ['تورم آمریکا (CPI)', 'هەڵاوسانی ئەمریکا (CPI)', 'US inflation (CPI)'], nfp: ['گزارش اشتغال آمریکا', 'ڕاپۆرتی کاری ئەمریکا', 'US jobs report'],
    opex: ['سررسید ماهانهٔ آپشن', 'بەسەرچوونی مانگانەی ئۆپشن', 'Monthly options expiry'], opexq: ['سررسید فصلی آپشن', 'بەسەرچوونی وەرزانەی ئۆپشن', 'Quarterly options expiry'],
    fund: ['فاندینگ پرپچوال', 'فەندینگی پێرپێچواڵ', 'Perpetual funding'], cme: ['پایان هفتهٔ کاری CME', 'کۆتایی هەفتەی کاری CME', 'End of the CME week'], halv: ['هاوینگ بعدی', 'هاڤینگی داهاتوو', 'Next halving'], red: ['خبر قرمز دیگر آمریکا', 'هەواڵێکی تری سووری ئەمریکا', 'Other red US release'],
    'new': ['ماه نو', 'مانگی نوێ', 'New moon'], full: ['ماه کامل', 'مانگی پڕ', 'Full moon'], fq: ['تربیع اول ماه', 'چارەکی یەکەمی مانگ', 'First quarter moon'], lq: ['تربیع آخر ماه', 'چارەکی دواییی مانگ', 'Last quarter moon'],
    s0: ['اعتدال بهاری', 'یەکسانیی بەهار', 'March equinox'], s1: ['انقلاب تابستانی', 'هەڵگەڕانەوەی هاوین', 'June solstice'], s2: ['اعتدال پاییزی', 'یەکسانیی پایز', 'September equinox'], s3: ['انقلاب زمستانی', 'هەڵگەڕانەوەی زستان', 'December solstice'],
    dt_h: ['تاریخ بعدی هرکدام', 'بەرواری داهاتووی هەریەکەیان', 'The next date of each'], dt_p: ['روی هرکدام بزن تا روزش در ماه پایین باز شود.', 'کلیک لە هەریەکەیان بکە تا ڕۆژەکەی لە مانگی خوارەوەدا بکرێتەوە.', 'Press one to open its day in the month below.'],
    est: ['تخمینی', 'خەمڵێنراو', 'estimate'], est_p: ['اگر هر بلوک ۱۰ دقیقه طول بکشد', 'ئەگەر هەر بلۆکێک ١٠ خولەک بخایەنێت', 'if every block takes 10 minutes'], blk: ['بلوک مانده', 'بلۆکی ماوە', 'blocks to go'], nodate: ['تاریخ بعدی هنوز اعلام نشده', 'بەرواری داهاتوو هێشتا ڕانەگەیەنراوە', 'next date not announced yet'],
    sky: ['ماه و آسمان', 'مانگ و ئاسمان', 'Moon and sky'], sky_p: ['ماه نو، ماه کامل، تربیع‌ها، اعتدال و انقلاب. فقط تاریخ‌اند، نه پیش‌بینی بازار.', 'مانگی نوێ، مانگی پڕ، چارەکەکان، یەکسانی و هەڵگەڕانەوە. تەنها بەروارن، نەک پێشبینیی بازاڕ.', 'New and full moon, quarters, equinoxes and solstices. They are dates, not market forecasts.'],
    mo_h: ['ماه در یک نگاه', 'مانگ بە یەک نیگا', 'The month at a glance'], prev: ['ماه قبل', 'مانگی پێشوو', 'Previous month'], next: ['ماه بعد', 'مانگی داهاتوو', 'Next month'], now: ['امروز', 'ئەمڕۆ', 'Today'], nothing: ['در این روز رویداد ثبت‌شده‌ای نیست.', 'لەم ڕۆژەدا هیچ ڕووداوێکی تۆمارکراو نییە.', 'Nothing is listed on this day.'],
    far: ['تاریخ خبرهای آمریکا برای این ماه هنوز اعلام نشده است.', 'بەرواری هەواڵەکانی ئەمریکا بۆ ئەم مانگە هێشتا ڕانەگەیەنراوە.', 'US release dates for this month are not announced yet.'], nokey: ['رویدادها با نقطه نشان داده شده‌اند', 'ڕووداوەکان بە خاڵ نیشان دراون', 'Events are marked with dots'],
    wk_h: ['پنج هفتهٔ پیش رو، روز به روز', 'پێنج هەفتەی داهاتوو، ڕۆژ بە ڕۆژ', 'The next five weeks, day by day'], wk_p: ['ساعت اول به وقت انتخابی توست و ساعت دوم UTC.', 'کاتی یەکەم بە کاتی هەڵبژێردراوی خۆتە و کاتی دووەم UTC.', 'The first time is in your chosen zone, the second is UTC.'],
    g_m: ['کلان', 'ماکرۆ', 'Macro'], g_x: ['ریتم صرافی‌ها', 'ڕیتمی ئاڵوگۆڕگەکان', 'Exchange rhythm'], g_s: ['آسمان', 'ئاسمان', 'Sky'], none: ['رویداد مهمی نیست', 'ڕووداوی گرنگ نییە', 'No major event'], events: ['رویداد', 'ڕووداو', 'events'], every: ['هر روز', 'هەموو ڕۆژێک', 'Every day'],
    fund_p: ['زمان رایج در بیشتر صرافی‌ها؛ بعضی جفت‌ها کوتاه‌ترند.', 'کاتی باو لە زۆربەی ئاڵوگۆڕگەکان؛ هەندێک جووت ماوەیان کورتترە.', 'The usual times on most exchanges; some pairs settle more often.'],
    cme_p: ['جمعه ۱۷:۰۰ نیویورک. از ۲۹ مهٔ ۲۰۲۶ قراردادهای کریپتوی CME شبانه‌روزی‌اند؛ معامله‌های بعد از این ساعت به حساب روز کاری بعد می‌روند. در تعطیلات رسمی آمریکا ممکن است فرق کند.', 'هەینی ١٧:٠٠ی نیویۆرک. لە ٢٩ی ئایاری ٢٠٢٦ەوە گرێبەستەکانی کریپتۆی CME شەو و ڕۆژ کراوەن؛ مامەڵەکانی دوای ئەم کاتە بۆ ڕۆژی کاری داهاتوو دەژمێردرێن. لە پشووە فەرمییەکانی ئەمریکادا لەوانەیە جیاواز بێت.', 'Friday 17:00 in New York. CME crypto contracts have traded around the clock since 29 May 2026; trades after this hour count for the next business day. US holidays can change this.'],
    sub_h: ['این تاریخ‌ها در تقویم خودت', 'ئەم بەروارانە لە ڕۆژژمێری خۆتدا', 'These dates in your own calendar'], sub_p: ['یک بار اضافه کن؛ بعد از آن خودش به‌روز می‌شود.', 'یەک جار زیادی بکە؛ دوای ئەوە خۆی نوێ دەبێتەوە.', 'Add it once; it keeps itself up to date.'],
    f_macro: ['فدرال رزرو، تورم، اشتغال و سررسید آپشن', 'فیدراڵ ڕیزێرڤ، هەڵاوسان، کار و بەسەرچوونی ئۆپشن', 'Fed, inflation, jobs and options expiry'], f_moon: ['ماه و فصل‌ها', 'مانگ و وەرزەکان', 'Moon and seasons'], sub_b: ['اضافه به تقویم آیفون یا کامپیوتر', 'زیادکردن بۆ ڕۆژژمێری ئایفۆن یان کۆمپیوتەر', 'Add to iPhone or computer calendar'], copy: ['کپی لینک', 'کۆپیکردنی بەستەر', 'Copy the link'], copied: ['لینک کپی شد', 'بەستەرەکە کۆپی کرا', 'Link copied'], link: ['لینک تقویم', 'بەستەری ڕۆژژمێر', 'Calendar link'],
    goog: ['گوگل و اندروید: لینک را کپی کن، در کامپیوتر calendar.google.com را باز کن، کنار «تقویم‌های دیگر» + را بزن، «از URL» را انتخاب کن و لینک را بچسبان. روی گوشی هم می‌آید. گوگل ممکن است تغییرها را تا یک روز دیرتر بخواند.', 'گووگڵ و ئەندرۆید: بەستەرەکە کۆپی بکە، لە کۆمپیوتەر calendar.google.com بکەرەوە، لە تەنیشت «ڕۆژژمێرەکانی تر» + دابگرە، «لە URL» هەڵبژێرە و بەستەرەکە دابنێ. لەسەر مۆبایلیش دەردەکەوێت. لەوانەیە گووگڵ گۆڕانکارییەکان تا ڕۆژێک درەنگتر بخوێنێتەوە.', 'Google and Android: copy the link, open calendar.google.com on a computer, press + beside Other calendars, choose From URL and paste it. It then shows on your phone too. Google may take up to a day to pick up changes.'],
    ty_h: ['این روزها معمولاً با بیت‌کوین چه می‌کنند؟', 'ئەم ڕۆژانە زۆرجار چی لە بیتکۆین دەکەن؟', 'What do these days usually do to Bitcoin?'], ty_p: ['روی کندل‌های روزانهٔ واقعی BTC/USDT بایننس اندازه گرفته شده، نه از روی باور عمومی.', 'لەسەر مۆمی ڕۆژانەی ڕاستەقینەی BTC/USDTی بایننس پێوراوە، نەک لەسەر باوەڕی گشتی.', 'Measured on real daily BTC/USDT candles from Binance, not on common belief.'],
    v_busy: ['آشکارا پرنوسان‌تر', 'بە ڕوونی پڕجووڵەتر', 'Clearly livelier'], v_bit: ['کمی پرنوسان‌تر', 'کەمێک پڕجووڵەتر', 'A little livelier'], v_none: ['فرق قابل اندازه‌گیری ندارد', 'جیاوازیی پێوراو نییە', 'No measurable difference'], v_calm: ['آرام‌تر', 'ئارامتر', 'Calmer'], v_few: ['هنوز روز کافی نیست', 'هێشتا ڕۆژی پێویست نییە', 'Not enough days yet'],
    b_this: ['این روزها', 'ئەم ڕۆژانە', 'These days'], b_all: ['همهٔ روزهای دیگر', 'هەموو ڕۆژەکانی تر', 'All other days'], b_wk: ['بقیهٔ دوشنبه تا جمعه‌ها', 'دووشەممە تا هەینییەکانی تر', 'Other Mondays to Fridays'], b_r: ['میانهٔ دامنهٔ روز', 'ناوەڕاستی مەودای ڕۆژ', 'Median daily range'], b_2: ['روزهایی که ۲٪ یا بیشتر از قیمت باز شدن دور بسته شد', 'ئەو ڕۆژانەی ٢٪ یان زیاتر دوور لە نرخی کردنەوە داخران', 'Days that closed 2% or more away from the open'],
    n: ['تعداد روز', 'ژمارەی ڕۆژ', 'Days measured'], from: ['از', 'لە', 'Since'], p_a: ['p در برابر همه', 'p بەرامبەر هەموو', 'p against all'], p_w: ['p در برابر روزهای کاری', 'p بەرامبەر ڕۆژانی کار', 'p against weekdays'],
    how: ['حکم چطور صادر می‌شود؟', 'بڕیار چۆن دەدرێت؟', 'How is the verdict decided?'],
    h1: ['دامنه یعنی (بالاترین منهای پایین‌ترین) تقسیم بر قیمت باز شدن، برای هر روز UTC. میانه یعنی نیمی از روزها کمتر و نیمی بیشتر از آن بوده‌اند.', 'مەودا واتە (بەرزترین کەم نزمترین) دابەش بەسەر نرخی کردنەوە، بۆ هەر ڕۆژێکی UTC. ناوەڕاست واتە نیوەی ڕۆژەکان کەمتر و نیوەی زیاتر بوون.', 'Range is (high minus low) divided by the open, for each UTC day. Median means half of the days were below it and half above.'],
    h2: ['روزهای هر نوع با آزمون Mann-Whitney یک بار با همهٔ روزهای دیگر و یک بار با بقیهٔ روزهای دوشنبه تا جمعه مقایسه می‌شود، چون آخر هفته‌ها آرام‌ترند. ماه با همهٔ روزها مقایسه می‌شود.', 'ڕۆژەکانی هەر جۆرێک بە تاقیکردنەوەی Mann-Whitney جارێک لەگەڵ هەموو ڕۆژەکانی تر و جارێک لەگەڵ دووشەممە تا هەینییەکانی تر بەراورد دەکرێن، چونکە کۆتایی هەفتە ئارامترە. مانگ لەگەڵ هەموو ڕۆژەکان بەراورد دەکرێت.', 'The days of a type are compared by the Mann-Whitney test, once with all other days and once with the other Mondays to Fridays, because weekends are quieter. Moon days are compared with all days.'],
    h3: ['«آشکارا»: هر دو p کمتر از ۰٫۰۱ و میانه دست‌کم ۱۵٪ بزرگ‌تر. «کمی»: هر دو p کمتر از ۰٫۰۵. غیر از این، فرقی اعلام نمی‌شود. زیر ۲۰ روز حکمی داده نمی‌شود.', '«بە ڕوونی»: هەردوو p کەمتر لە ٠٫٠١ و ناوەڕاست لانیکەم ١٥٪ گەورەتر. «کەمێک»: هەردوو p کەمتر لە ٠٫٠٥. جگە لەوە هیچ جیاوازییەک ڕاناگەیەنرێت. لە خوار ٢٠ ڕۆژ بڕیار نادرێت.', 'Clearly: both p below 0.01 and a median at least 15% larger. A little: both p below 0.05. Anything else is no difference. Under 20 days there is no verdict.'],
    h4: ['شش نوع روز با هم سنجیده شده‌اند، پس یک نتیجهٔ مرزی می‌تواند از شانس باشد. این آمار گذشته است و جهت بازار را نمی‌گوید.', 'شەش جۆر ڕۆژ پێکەوە پێوراون، بۆیە ئەنجامێکی سنووری دەتوانێت لە هەڵکەوتەوە بێت. ئەمە ئاماری ڕابردووە و ئاڕاستەی بازاڕ ناڵێت.', 'Six kinds of day are tested together, so a borderline result can be luck. This describes the past and says nothing about direction.'],
    h5: ['روز فدرال رزرو یعنی روز پایان جلسه‌های از پیش اعلام‌شده؛ دو تصمیم اضطراری مارس ۲۰۲۰ در آن نیست. منبع تاریخ‌ها: صفحه‌های رسمی فدرال رزرو و ادارهٔ آمار کار آمریکا.', 'ڕۆژی فیدراڵ ڕیزێرڤ واتە ڕۆژی کۆتایی کۆبوونەوە پێشوەخت ڕاگەیەنراوەکان؛ دوو بڕیاری فریاکەوتنی ئازاری ٢٠٢٠ی تێدا نییە. سەرچاوەی بەروارەکان: پەڕە فەرمییەکانی فیدراڵ ڕیزێرڤ و نووسینگەی ئاماری کاری ئەمریکا.', 'A Fed day is the last day of a meeting announced in advance; the two emergency decisions of March 2020 are not in it. The dates come from the official pages of the Federal Reserve and the US Bureau of Labor Statistics.'],
    wait: ['در حال بارگیری…', 'بارکردن…', 'Loading…'], fail: ['این بخش الان بارگیری نشد. کمی بعد دوباره سر بزن.', 'ئەم بەشە ئێستا بار نەبوو. کەمێکی تر سەر بدەوە.', 'This part could not be loaded now. Please look again a little later.']
  };
  var JM = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var WD = [['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'], ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ه'], ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']];
  var ML = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var EV = null, OK = null, SEL = null, YM = null, OPEN = { 0: 1 }, HOW = 0, LAST = C.LG();
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function li() { var l = C.LG(); return l === 'fa' ? 0 : l === 'ckb' ? 1 : 2; }
  function t(k) { var a = W[k]; return a ? a[li()] : ''; }
  function te(k) { return esc(t(k)); }
  function dg(s) { var i = li(); s = String(s); return i === 2 ? s : s.replace(/\d/g, function (c) { return String.fromCharCode((i ? 1632 : 1776) + +c); }).replace(/\.(?=[۰-۹٠-٩])/g, '٫'); }
  function num(v, k) { return typeof v === 'number' && isFinite(v) ? dg(v.toFixed(k == null ? 0 : k)) : '—'; }
  function pc(v, k) { return typeof v === 'number' && isFinite(v) ? num(v, k) + (li() === 2 ? '%' : '٪') : '—'; }
  function pv(p) { return typeof p !== 'number' || !isFinite(p) ? '—' : p < 0.001 ? '<' + num(0.001, 3) : num(p, 3); }
  function ltr(s) { return '<bdi dir="ltr">' + s + '</bdi>'; }
  function now() { return Date.now(); }
  function hm(ms) { return dg(C.hm(ms / 1000)); }
  function utc(ms) { return dg(new Date(ms).toISOString().slice(11, 16)); }
  function dk(ms) { return C.dayKey(ms / 1000); }                                          /* the day in the visitor's zone, as days since 1970 */
  function jal() { return li() === 0 && w.EKT; }
  function j(k) { return w.EKT.d2j(k + 2440588); }                                        /* 1 January 1970 is Julian day 2440588 */
  function greg(k) { return dg(C.dayName(k)); }
  function dayOnly(k) { var x = new Date(k * DAY); return C.intl(x, { day: 'numeric', month: 'long' }) || dg(x.getUTCDate()) + ' ' + (li() === 2 ? ML[x.getUTCMonth()] : C.MON()[x.getUTCMonth()]); }
  function full(k) { if (!jal()) return greg(k); var a = j(k); return C.dow(k) + ' ' + dg(a.d) + ' ' + JM[a.m - 1]; }
  function year(k) { return dg(jal() ? j(k).y : new Date(k * DAY).getUTCFullYear()); }
  function monthYear(k) { return jal() ? JM[j(k).m - 1] + ' ' + year(k) : gm(k, 1); }
  function long(k) { return jal() ? full(k) + ' · ' + dayOnly(k) : full(k); }
  function dur(ms) { return dg(C.dur(ms / 1000).split(' ').slice(0, ms > 60 * DAY ? 1 : ms > 3 * DAY ? 2 : 3).join(' ')); }

  /* ---- the visitor's choices */
  var S = (function () { var o = null; try { o = JSON.parse(localStorage.getItem('ek_cal_d')); } catch (e) { } o = o && typeof o === 'object' ? o : {}; var k = Array.isArray(o.k) ? ['m', 'x'].filter(function (x) { return o.k.indexOf(x) >= 0; }) : ['m', 'x']; return { sky: o.sky === 1 ? 1 : 0, k: k }; })();
  function save() { try { localStorage.setItem('ek_cal_d', JSON.stringify({ sky: S.sky, k: S.k })); } catch (e) { } }

  /* ---- every event as {t (ms), k, g: 'm'|'x'|'s', n (its own name, for red releases)}, sorted */
  var PART = /CPI|Federal Funds|FOMC|Non-Farm|Unemployment Rate|Average Hourly/;
  function gather() {
    var o = D.data(), a = [], at = {}; if (!o) return null;
    ['fomc', 'cpi', 'nfp'].forEach(function (k) { (o.t[k] || []).forEach(function (x) { if (isFinite(x)) { a.push({ t: x * 1000, k: k, g: 'm' }); at[Math.floor(x / 86400)] = 1; } }); });
    (o.t.opex || []).forEach(function (x) { if (isFinite(x)) a.push({ t: x * 1000, k: D.quarter(x * 1000) ? 'opexq' : 'opex', g: 'x' }); });
    ['new', 'fq', 'full', 'lq'].forEach(function (k) { (o.t[k] || []).forEach(function (x) { if (isFinite(x)) a.push({ t: x * 1000, k: k, g: 's' }); }); });
    (o.t.sea || []).forEach(function (x) { if (x && isFinite(x[0]) && W['s' + x[1]]) a.push({ t: x[0] * 1000, k: 's' + x[1], g: 's' }); });
    C.events().forEach(function (e) { if (e.c === 'USD' && e.i === 'H' && isFinite(e.t) && !(PART.test(e.n) && at[Math.floor(e.t / 86400)])) a.push({ t: e.t * 1000, k: 'red', g: 'm', e: e }); });
    return a.sort(function (x, y) { return x.t - y.t; });
  }
  function name(e) { return e.k === 'red' ? C.title(e.e) : t(e.k); }
  function seen(e) { return e.g !== 's' || S.sky; }
  function nextOf(k) { var n = now(), i; for (i = 0; i < EV.length; i++) if (EV[i].k === k && EV[i].t > n) return EV[i].t; return null; }
  function dot(k) { return '<i class="ed-dot k-' + (k === 'opexq' ? 'opex' : /^s\d$/.test(k) ? 'sea' : k) + '" aria-hidden="true"></i>'; }

  /* ---- putting html in a box without losing the keyboard's place */
  function put(id, h) {
    var b = d.getElementById(id); if (!b) return; if (b._h === h) return;
    var a = d.activeElement, f = a && b.contains(a) ? a.getAttribute('data-f') : null; b.innerHTML = h; b._h = h;
    if (f) { var z = [].filter.call(b.querySelectorAll('[data-f]'), function (x) { return x.getAttribute('data-f') === f; })[0]; if (z) z.focus(); }
  }

  /* ---- the next date of each */
  function nextList() {
    var n = now(), L = ['fomc', 'cpi', 'nfp', 'opexq'].map(function (k) { return { k: k, t: nextOf(k) }; }), h = D.data().halv;
    L.push({ k: 'fund', t: D.fundNext(n) }, { k: 'cme', t: D.cmeNext(n) });
    if (h && isFinite(h.est) && isFinite(h.next) && isFinite(h.h)) L.push({ k: 'halv', t: h.est * 1000, est: h.next - h.h });
    if (S.sky) L.push({ k: 'new', t: nextOf('new') }, { k: 'full', t: nextOf('full') });
    return L;
  }
  /* Persian and Sorani in whole words, the two biggest units, in reading order; other languages in short units */
  function count(x, est) {
    var i = li(), ms = Math.max(0, x - now()), U; if (i === 2) return '<bdi>' + esc((est ? '≈ ' : '') + dur(ms)) + '</bdi>';
    U = [[Math.floor(ms / DAY), i ? 'ڕۆژ' : 'روز'], [Math.floor(ms % DAY / 36e5), i ? 'کاتژمێر' : 'ساعت'], [Math.floor(ms % 36e5 / 6e4), i ? 'خولەک' : 'دقیقه']].filter(function (u) { return u[0]; });
    return '<bdi dir="rtl">' + (est ? '≈ ' : '') + (U.slice(0, ms > 60 * DAY ? 1 : 2).map(function (u) { return dg(u[0]) + ' ' + u[1]; }).join(' و ') || dg(0) + ' ' + (i ? 'خولەک' : 'دقیقه')) + '</bdi>';
  }
  function drawNext() {
    var h = '<h2>' + te('dt_h') + '</h2><p class="ec-note">' + te('dt_p') + '</p><div class="ed-next">' + nextList().map(function (x) {
      var top = '<span class="nm">' + dot(x.k) + '<span>' + te(x.k) + '</span></span>';
      if (!x.t) return '<div class="ed-c">' + top + '<span class="s">' + te('nodate') + '</span></div>';
      var k = dk(x.t), cd = '<b class="cd" data-cd="' + x.t + '"' + (x.est ? ' data-est="1"' : '') + '>' + count(x.t, x.est) + '</b>';
      if (x.est) return '<div class="ed-c">' + top + cd + '<span class="s">' + esc(monthYear(k)) + ' <em>' + te('est') + '</em></span><span class="s">' + ltr(num(x.est)) + ' <span>' + te('blk') + '</span></span><span class="s m">' + te('est_p') + '</span></div>';
      return '<button type="button" class="ed-c" data-a="go" data-f="go' + x.k + '" data-v="' + k + '">' + top + cd + '<span class="s">' + esc(full(k)) + '</span><span class="s">' + ltr(hm(x.t)) + ' · ' + ltr(utc(x.t) + ' UTC') + '</span></button>';
    }).join('') + '</div>' +
      '<label class="ed-sky"><input type="checkbox" data-x="sky" data-f="sky"' + (S.sky ? ' checked' : '') + '><span class="sw" aria-hidden="true"></span><span><b>' + te('sky') + '</b><small>' + te('sky_p') + '</small></span></label>';
    put('edNext', h);
  }
  function tick() {
    if (!OK) return; var n = now(), b = d.getElementById('edNext'), late = false;
    if (b) [].forEach.call(b.querySelectorAll('[data-cd]'), function (x) { var v = +x.getAttribute('data-cd') - n; if (v <= 0) late = true; else x.innerHTML = count(+x.getAttribute('data-cd'), x.getAttribute('data-est')); });
    if (late) { b._h = null; drawNext(); } else if (b) b._h = null;
  }

  /* ---- the month */
  function monthOf(k) { if (jal()) { var a = j(k); return { y: a.y, m: a.m }; } var x = new Date(k * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1 }; }
  function step(o, n) { var i = o.y * 12 + o.m - 1 + n; return { y: Math.floor(i / 12), m: i % 12 + 1 }; }
  function first(o) { return jal() ? w.EKT.j2d(o.y, o.m, 1) - 2440588 : Date.UTC(o.y, o.m - 1, 1) / DAY; }
  function gm(k, y) { var x = new Date(k * DAY), o = { month: 'long' }; if (y) o.year = 'numeric'; return C.intl(x, o) || (li() === 2 ? ML : C.MON())[x.getUTCMonth()] + (y ? ' ' + dg(x.getUTCFullYear()) : ''); }
  function monthName(o) { var a = first(o), b = first(step(o, 1)) - 1; return jal() ? JM[o.m - 1] + ' ' + dg(o.y) + '<small>' + esc(gm(a) + ' / ' + gm(b, 1)) + '</small>' : esc(gm(a, 1)); }
  function byDay(a, b) { var o = {}; EV.forEach(function (e) { if (!seen(e)) return; var k = dk(e.t); if (k >= a && k < b) (o[k] = o[k] || []).push(e); }); return o; }
  function bounds() { return [dk(EV[0].t), dk(EV[EV.length - 1].t)]; }
  function line(e) { return '<li>' + dot(e.k) + '<span class="tm">' + ltr(hm(e.t)) + '</span><span class="ut">' + ltr(utc(e.t) + ' UTC') + '</span><span class="nm">' + esc(name(e)) + '</span></li>'; }
  function cmeOn(k) { var x = D.cmeNext((k - 1) * DAY); while (x && dk(x) < k) x = D.cmeNext(x); return x && dk(x) === k ? { t: x, k: 'cme', g: 'x' } : null; }
  function drawMonth() {
    var td = dk(now()); if (SEL == null) SEL = td; if (!YM) YM = monthOf(SEL);
    var a = first(YM), b = first(step(YM, 1)), M = byDay(a, b), lim = bounds(), dow = new Date(a * DAY).getUTCDay(), pad = li() === 2 ? (dow + 6) % 7 : (dow + 1) % 7, i, h, foc = SEL >= a && SEL < b ? SEL : td >= a && td < b ? td : a;
    h = '<h2>' + te('mo_h') + '</h2><div class="ed-mh"><button type="button" class="ed-ar" data-a="mo" data-v="-1" data-f="mo-" aria-label="' + te('prev') + '"' + (a <= lim[0] ? ' disabled' : '') + '>' + (li() === 2 ? '‹' : '›') + '</button><b aria-live="polite">' + monthName(YM) + '</b><button type="button" class="ed-ar" data-a="mo" data-v="1" data-f="mo+" aria-label="' + te('next') + '"' + (b > lim[1] ? ' disabled' : '') + '>' + (li() === 2 ? '›' : '‹') + '</button><button type="button" class="ed-b" data-a="go" data-v="' + td + '" data-f="today">' + te('now') + '</button></div>';
    h += '<div class="ed-g" role="group" aria-label="' + te('mo_h') + '">' + WD[li()].map(function (x) { return '<span class="wd" aria-hidden="true">' + x + '</span>'; }).join('');
    for (i = 0; i < pad; i++) h += '<span></span>';
    for (i = a; i < b; i++) {
      var ev = M[i] || [], ks = []; ev.forEach(function (e) { if (ks.indexOf(e.k) < 0) ks.push(e.k); });
      h += '<button type="button" class="ed-d' + (i === td ? ' td' : '') + (i === SEL ? ' on' : '') + (ev.length ? ' ev' : '') + (i < td ? ' ps' : '') + '" data-a="day" data-v="' + i + '" data-f="d' + i + '" tabindex="' + (i === foc ? 0 : -1) + '" aria-pressed="' + (i === SEL) + '" aria-label="' + esc(full(i) + (ks.length ? ': ' + ev.map(name).join('، ') : '')).replace(/، /g, li() === 2 ? ', ' : '، ') + '"' + (i === td ? ' aria-current="date"' : '') + '><span>' + dg(jal() ? i - a + 1 : new Date(i * DAY).getUTCDate()) + '</span><span class="ds">' + ks.slice(0, 4).map(dot).join('') + '</span></button>';
    }
    h += '</div><div class="ed-key"><span class="sr">' + te('nokey') + '</span>' + [['fomc'], ['cpi'], ['nfp'], ['opex'], ['red']].concat(S.sky ? [['new'], ['full'], ['fq', 'lq'], ['s0', 's1']] : []).map(function (p) { return '<span>' + dot(p[0]) + p.map(function (k) { return '<span>' + te(k) + '</span>'; }).join(' / ') + '</span>'; }).join('') + '</div>';
    if (a * DAY > lastMacro()) h += '<p class="ec-note">' + te('far') + '</p>';
    var L = (byDay(SEL, SEL + 1)[SEL] || []).slice(), cm = cmeOn(SEL); if (cm) L.push(cm); L.sort(function (x, y) { return x.t - y.t; });
    h += '<div class="ed-day" id="edDay" aria-live="polite"><h3>' + esc(long(SEL)) + '</h3>' + (L.length ? '<ul class="ed-l">' + L.map(line).join('') + '</ul>' : '<p class="ec-note">' + te('nothing') + '</p>') + '</div>';
    put('edMonth', h);
  }
  function lastMacro() { var m = Infinity; ['cpi', 'nfp'].forEach(function (k) { var a = D.data().t[k] || []; m = Math.min(m, (a[a.length - 1] || 0) * 1000); }); return m; }

  /* ---- five weeks, day by day */
  function drawWeeks() {
    var td = dk(now()), M = byDay(td, td + 35), h, q, i, f = new Date(); f.setUTCHours(0, 0, 0, 0);
    var G = S.k.concat(S.sky ? ['s'] : []), on = function (g) { return G.indexOf(g) >= 0; }, fund = [0, 8, 16].map(function (x) { return +f + x * H; }).sort(function (x, y) { return hm(x) < hm(y) ? -1 : 1; });
    h = '<h2>' + te('wk_h') + '</h2><p class="ec-note">' + te('wk_p') + ' <bdi>' + esc(dg(C.tzLabel())) + '</bdi></p><div class="ed-fl">' + ['m', 'x', 's'].map(function (g) { return '<button type="button" class="ed-b g-' + g + (on(g) ? ' on' : '') + '" data-a="grp" data-v="' + g + '" data-f="grp' + g + '" aria-pressed="' + on(g) + '">' + te('g_' + g) + '</button>'; }).join('') + '</div>';
    if (on('x')) h += '<p class="ed-fund">' + dot('fund') + '<b>' + te('fund') + '</b> <span>' + te('every') + '</span> ' + fund.map(function (x) { return ltr(hm(x)); }).join(' · ') + ' <span class="mut">(' + ltr(dg('00:00 · 08:00 · 16:00') + ' UTC') + ')</span><small>' + te('fund_p') + '</small></p>';
    for (q = 0; q < 5; q++) {
      var body = '', cnt = 0;
      for (i = td + q * 7; i < td + q * 7 + 7; i++) {
        var L = (M[i] || []).filter(function (e) { return on(e.g); }), cm = on('x') ? cmeOn(i) : null; if (cm) L.push(cm); L.sort(function (x, y) { return x.t - y.t; }); cnt += L.length;
        body += '<div class="ed-r' + (L.length ? '' : ' no') + '"><h4 aria-level="3">' + esc(full(i)) + (jal() ? '<small>' + esc(dayOnly(i)) + '</small>' : '') + '</h4>' + (L.length ? '<div>' + ['m', 'x', 's'].map(function (g) { var A = L.filter(function (e) { return e.g === g; }); return A.length ? '<div class="gr"><span class="tag g-' + g + '">' + te('g_' + g) + '</span><ul class="ed-l">' + A.map(line).join('') + '</ul></div>' : ''; }).join('') + '</div>' : '<p>' + te('none') + '</p>') + '</div>';
      }
      h += '<details class="ed-w" data-w="' + q + '"' + (OPEN[q] ? ' open' : '') + '><summary data-f="wk' + q + '"><b>' + esc(full(td + q * 7)) + ' … ' + esc(full(td + q * 7 + 6)) + '</b><span>' + dg(cnt) + ' <span>' + te('events') + '</span></span></summary>' + body + '</details>';
    }
    if (on('x')) h += '<p class="ec-note"><b>' + te('cme') + '</b> · <span>' + te('cme_p') + '</span></p>';
    if (S.sky) h += '<p class="ec-note"><b>' + te('sky') + '</b> · <span>' + te('sky_p') + '</span></p>';
    put('edWeeks', h);
    [].forEach.call(d.querySelectorAll('#edWeeks .ed-w'), function (x) { x.addEventListener('toggle', function () { OPEN[+x.getAttribute('data-w')] = x.open ? 1 : 0; }); });
  }

  /* ---- subscribe */
  function feed(k) { return FEED + k + (li() === 0 ? '-fa' : li() === 1 ? '-ckb' : '') + '.ics'; }
  function drawSub() {
    put('edSub', '<h2>' + te('sub_h') + '</h2><p>' + te('sub_p') + '</p><div class="ed-subs">' + ['macro', 'moon'].map(function (k) {
      return '<div class="ed-sb"><b>' + te('f_' + k) + '</b><a class="ec-pill" href="webcal://' + feed(k) + '">' + te('sub_b') + '</a><div class="cp"><input type="text" readonly dir="ltr" id="edU' + k + '" aria-label="' + te('link') + '" value="https://' + feed(k) + '"><button type="button" class="ed-b" data-a="copy" data-v="' + k + '" data-f="cp' + k + '">' + te('copy') + '</button></div></div>';
    }).join('') + '</div><p class="ec-note">' + te('goog') + '</p>');
  }

  /* ---- what each kind of day did */
  function bar(k, v, mx, me) { return '<div class="br' + (me ? ' me' : '') + '"><span class="l">' + te(k) + '</span><span class="tr"><i style="width:' + (v && mx ? Math.max(2, v / mx * 100).toFixed(1) : 0) + '%"></i></span><b>' + ltr(pc(v, 2)) + '</b></div>'; }
  function drawTypes() {
    var h = '<h2>' + te('ty_h') + '</h2><p>' + te('ty_p') + '</p><div class="ed-ty">' + D.TYPES.map(function (k) {
      var s = D.stats(k); if (!s) return ''; var moon = k === 'full' || k === 'new', mx = Math.max(s.rng || 0, s.oth || 0, s.wk || 0), v = W['v_' + s.v] ? s.v : 'none', fr = dk(s.from * 1000 + DAY / 2);
      return '<article class="ed-t v-' + v + '"><header>' + dot(k) + '<h3>' + te(k) + '</h3><span class="vd">' + te('v_' + v) + '</span></header><p class="cap">' + te('b_r') + '</p>' + bar('b_this', s.rng, mx, 1) + bar('b_all', s.oth, mx) + (moon ? '' : bar('b_wk', s.wk, mx)) +
        '<p class="cap">' + te('b_2') + '</p><p class="sh"><span><span>' + te('b_this') + '</span> <b>' + ltr(pc(s.big, 1)) + '</b></span><span><span>' + te('b_all') + '</span> <b>' + ltr(pc(s.bigo, 1)) + '</b></span>' + (moon ? '' : '<span><span>' + te('b_wk') + '</span> <b>' + ltr(pc(s.bigw, 1)) + '</b></span>') + '</p>' +
        '<footer><span><span>' + te('n') + '</span> <b>' + num(s.n) + '</b></span><span><span>' + te('from') + '</span> <b>' + esc((jal() ? dg(j(fr).d) + ' ' + JM[j(fr).m - 1] : dayOnly(fr)) + ' ' + year(fr)) + '</b></span><span><span>' + te('p_a') + '</span> <b>' + ltr(pv(s.p)) + '</b></span>' + (moon ? '' : '<span><span>' + te('p_w') + '</span> <b>' + ltr(pv(s.pw)) + '</b></span>') + '</footer></article>';
    }).join('') + '</div><details class="ed-how" id="edHow"' + (HOW ? ' open' : '') + '><summary data-f="how">' + te('how') + '</summary><ul>' + ['h1', 'h2', 'h3', 'h4', 'h5'].map(function (k) { return '<li>' + te(k) + '</li>'; }).join('') + '</ul></details>';
    put('edTypes', h); var x = d.getElementById('edHow'); if (x) x.addEventListener('toggle', function () { HOW = x.open ? 1 : 0; });
  }

  /* ---- drawing and presses */
  var BOX = ['edNext', 'edMonth', 'edWeeks', 'edTypes'];
  function draw() {
    drawSub();
    BOX.forEach(function (b, i) { var z = d.getElementById(b), s = z && z.closest('section'); if (s) s.hidden = !OK && i > 0; });
    if (!OK) { put('edNext', '<p class="ec-note">' + te(OK === null ? 'wait' : 'fail') + '</p>'); return; }
    EV = gather(); drawNext(); drawMonth(); drawWeeks(); drawTypes();
  }
  function relang() { if (LAST !== C.LG()) { LAST = C.LG(); YM = null; } draw(); }
  function goDay(k, focus) { SEL = k; YM = monthOf(k); drawMonth(); if (focus) { var z = d.querySelector('#edMonth [data-f="d' + k + '"]'); if (z) z.focus(); } }
  var A = {
    go: function (v) { goDay(+v); var m = d.getElementById('edMonth'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'start', behavior: w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
    mo: function (v) { YM = step(YM, +v); drawMonth(); },
    day: function (v) { goDay(+v, 1); },
    grp: function (v) { if (v === 's') { S.sky = S.sky ? 0 : 1; save(); draw(); return; } var i = S.k.indexOf(v); if (i >= 0) S.k.splice(i, 1); else S.k = ['m', 'x'].filter(function (x) { return x === v || S.k.indexOf(x) >= 0; }); save(); drawWeeks(); },
    copy: function (v) {
      var x = d.getElementById('edU' + v), done = function () { C.toast(t('copied')); }, old = function () { x.focus(); x.select(); try { if (d.execCommand('copy')) done(); } catch (e) { } };
      if (w.navigator.clipboard && w.navigator.clipboard.writeText) w.navigator.clipboard.writeText(x.value).then(done, old); else old();
    }
  };
  function click(ev) { var b = ev.target.closest && ev.target.closest('[data-a]'); if (b && !b.disabled && A[b.getAttribute('data-a')]) A[b.getAttribute('data-a')](b.getAttribute('data-v')); }
  function keys(ev) {
    var b = ev.target.closest && ev.target.closest('.ed-d'); if (!b) return;
    var r = li() === 2 ? 1 : -1, n = { ArrowRight: r, ArrowLeft: -r, ArrowUp: -7, ArrowDown: 7 }[ev.key]; if (!n) return;
    ev.preventDefault(); var k = +b.getAttribute('data-v') + n, l = bounds(); if (k >= l[0] && k <= l[1]) goDay(k, 1);
  }
  ['edNext', 'edMonth', 'edWeeks', 'edSub', 'edTypes'].forEach(function (id) {
    var b = d.getElementById(id); if (!b) return; b.addEventListener('click', click); b.addEventListener('keydown', keys);
    b.addEventListener('change', function (ev) { if (ev.target.getAttribute('data-x') === 'sky') { S.sky = ev.target.checked ? 1 : 0; save(); draw(); } });
  });
  C.draw.push(relang); C.tick.push(tick);
  function load() { D.load().then(function (r) { OK = !!(r && r.t && gather() && gather().length); draw(); if (!OK) setTimeout(load, 60000); }); }
  draw(); load();
})();
