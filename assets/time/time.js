/* entekhab.net /time/ — today in three calendars with live clocks, a date converter, a month calendar with Iran's
   official holidays, age and age difference, the time between two dates (with working days), adding to a date, and
   a world clock with a time-zone converter. All the arithmetic is assets/time/tcal.js (window.EKT); this file is the
   page. Nothing the visitor types is written as HTML: every text goes in through textContent. The only request is a
   HEAD to this page's own address, to read the server's clock. */
(function () {
  'use strict';
  var win = window, doc = document, de = doc.documentElement, E = win.EKT;
  if (!E) { return; }
  var $ = function (id) { return doc.getElementById(id); };
  var ls = {
    get: function (k) { try { return win.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { win.localStorage.setItem(k, v); } catch (e) { } }
  };
  var CFG = { loc: {}, digits: {} };
  try { CFG = JSON.parse($('tm-cfg').textContent) || CFG; } catch (e) { }
  function mod(a, b) { return ((a % b) + b) % b; }

  /* ---------------- language (the same contract as the other tool pages) ---------------- */
  var lang = 'fa';
  var l0 = ls.get('ck_lang'); if (l0 === 'ckb' || l0 === 'en') { lang = l0; }
  function ap(l) {
    if (l !== 'fa' && l !== 'ckb' && l !== 'en') { return; }
    lang = l; ls.set('ck_lang', l);
    var D = l === 'en' ? 'ltr' : 'rtl'; if (de.getAttribute('lang') !== l) { de.setAttribute('lang', l); } if (de.getAttribute('dir') !== D) { de.setAttribute('dir', D); }   // the same value again restyles the whole page
    var all = doc.querySelectorAll('[data-lang]');
    for (var i = 0; i < all.length; i++) { var id = all[i].id; if (id === 'ekh' || id === 'ekf' || id === 'ekb') { continue; } all[i].hidden = all[i].getAttribute('data-lang') !== l; }
    try { win.dispatchEvent(new win.CustomEvent('ek-lang', { detail: l })); } catch (e) { }
    relabel();
  }
  win.I18N = 1; win.EKSET = ap; win.EKL = function () { return lang; };
  doc.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#langs button[data-l],.ek-lang button[data-l]'); if (b) { ev.preventDefault(); ev.stopPropagation(); ap(b.getAttribute('data-l')); } }, true);
  /* the reading language: fa, ckb, en, or one of the site's other languages (shown through the English page) */
  function loc() {
    if (lang !== 'en') { return lang; }
    if (ls.get('ek_ar') === '1') { return 'ar'; }
    var l = ls.get('ek_l') || (win.EKLP && win.EKLP.c) || '';
    return l && l !== 'fa' && l !== 'ckb' && CFG.loc[l] ? l : 'en';
  }
  function locale() { var L = loc(); return L === 'fa' ? 'fa-IR' : L === 'ckb' ? 'ckb-IQ' : L === 'en' ? 'en-GB' : CFG.loc[L] || 'en-GB'; }

  var M = {
    cal_j: ['شمسی', 'هەتاوی', 'Solar Hijri'], cal_g: ['میلادی', 'زایینی', 'Gregorian'], cal_h: ['قمری', 'کۆچیی مانگی', 'Lunar Hijri'],
    hs_iran: ['تقویم رسمی ایران', 'ڕۆژژمێری فەرمیی ئێران', "Iran's official"], hs_uq: ['ام‌القری (عربستان)', 'ئوممولقورا (سعوودیە)', 'Umm al-Qura (Saudi)'],
    hs_civil: ['جدولی (حسابی)', 'خشتەیی (ژمارەیی)', 'Tabular (arithmetic)'],
    pred: ['پیش‌بینی', 'پێشبینی', 'predicted'], approx: ['تقریبی', 'نزیکەیی', 'approximate'],
    today: ['امروز', 'ئەمڕۆ', 'Today'], tomorrow: ['فردا', 'سبەی', 'Tomorrow'], yesterday: ['دیروز', 'دوێنێ', 'Yesterday'],
    ago: ['{1} روز پیش', '{1} ڕۆژ لەمەوپێش', '{1} days ago'], later: ['{1} روز بعد', '{1} ڕۆژی تر', 'in {1} days'],
    weekday: ['روز هفته', 'ڕۆژی هەفتە', 'Day of the week'], rel: ['نسبت به امروز', 'بەراورد بە ئەمڕۆ', 'From today'],
    kurd: ['سال کردی', 'ساڵی کوردی', 'Kurdish year'], doy: ['روز چندم سال', 'چەندەمین ڕۆژی ساڵ', 'Day of the year'],
    of: ['{1} از {2}', '{1} لە {2}', '{1} of {2}'], left: ['روزهای مانده تا پایان سال', 'ڕۆژە ماوەکان تا کۆتایی ساڵ', 'Days left in the year'],
    week: ['هفته چندم سال', 'چەندەمین هەفتەی ساڵ', 'Week of the year'], season: ['فصل', 'وەرز', 'Season'],
    s1: ['بهار', 'بەهار', 'Spring'], s2: ['تابستان', 'هاوین', 'Summer'], s3: ['پاییز', 'پاییز', 'Autumn'], s4: ['زمستان', 'زستان', 'Winter'],
    leap: ['سال کبیسه', 'ساڵی کەبیسە', 'Leap year'], yes: ['بله', 'بەڵێ', 'Yes'], no: ['خیر', 'نەخێر', 'No'],
    nowruz: ['تا نوروز', 'تا نەورۆز', 'Until Nowruz'], ndays: ['{1} روز', '{1} ڕۆژ', '{1} days'], nday1: ['۱ روز', '١ ڕۆژ', '1 day'],
    nexthol: ['تعطیل رسمی بعدی', 'پشووی فەرمیی داهاتوو', 'Next official holiday'], hol: ['تعطیل رسمی', 'پشووی فەرمی', 'Official holiday'],
    friday: ['جمعه (تعطیل هفتگی)', 'هەینی (پشووی هەفتانە)', 'Friday (weekly day off)'], none: ['ندارد', 'نییە', 'None'],
    gdoy: ['روز چندم سال میلادی', 'چەندەمین ڕۆژی ساڵی زایینی', 'Day of the Gregorian year'],
    skew_f: ['ساعت دستگاه شما حدود {1} ثانیه جلو است؛ ساعت‌های این صفحه درست شده‌اند.', 'کاتژمێری ئامێرەکەت نزیکەی {1} چرکە لە پێشە؛ کاتژمێرەکانی ئەم پەڕەیە ڕاست کراونەتەوە.', "Your device's clock is about {1} seconds fast; the clocks on this page are corrected."],
    skew_s: ['ساعت دستگاه شما حدود {1} ثانیه عقب است؛ ساعت‌های این صفحه درست شده‌اند.', 'کاتژمێری ئامێرەکەت نزیکەی {1} چرکە لە دواوەیە؛ کاتژمێرەکانی ئەم پەڕەیە ڕاست کراونەتەوە.', "Your device's clock is about {1} seconds slow; the clocks on this page are corrected."],
    skew_ok: ['ساعت دستگاه شما دقیق است.', 'کاتژمێری ئامێرەکەت وردە.', "Your device's clock is accurate."],
    years: ['سال', 'ساڵ', 'years'], year1: ['سال', 'ساڵ', 'year'], months: ['ماه', 'مانگ', 'months'], month1: ['ماه', 'مانگ', 'month'],
    days: ['روز', 'ڕۆژ', 'days'], day1: ['روز', 'ڕۆژ', 'day'], weeks: ['هفته', 'هەفتە', 'weeks'], week1: ['هفته', 'هەفتە', 'week'],
    and: ['و', 'و', 'and'], sep: ['، ', '، ', ', '],
    solar_age: ['سن شمسی', 'تەمەنی هەتاوی', 'Age (solar)'], greg_age: ['سن میلادی', 'تەمەنی زایینی', 'Age (Gregorian)'], lunar_age: ['سن قمری', 'تەمەنی مانگی', 'Age (lunar)'],
    lived: ['روزهای عمر', 'ڕۆژەکانی تەمەن', 'Days lived'], wlived: ['هفته‌های عمر', 'هەفتەکانی تەمەن', 'Weeks lived'],
    mlived: ['ماه‌های عمر', 'مانگەکانی تەمەن', 'Months lived'], hlived: ['ساعت‌های عمر (تقریبی)', 'کاتژمێرەکانی تەمەن (نزیکەیی)', 'Hours lived (about)'],
    born_wd: ['روز تولد', 'ڕۆژی لەدایکبوون', 'Weekday of birth'], born_in: ['تولد در سه تقویم', 'لەدایکبوون لە سێ ڕۆژژمێردا', 'Birth in three calendars'],
    next_bd: ['تولد بعدی', 'ڕۆژی لەدایکبوونی داهاتوو', 'Next birthday'], bd_today: ['امروز تولد شماست!', 'ئەمڕۆ ڕۆژی لەدایکبوونتە!', 'Today is your birthday!'],
    turns: ['{1} ساله می‌شوید', 'دەبیتە {1} ساڵ', 'you turn {1}'], future: ['تاریخ تولد بعد از این تاریخ است.', 'ڕێکەوتی لەدایکبوون دوای ئەم ڕێکەوتەیە.', 'The birth date is after this date.'],
    older1: ['نفر اول بزرگ‌تر است', 'یەکەم کەس گەورەترە', 'The first person is older'], older2: ['نفر دوم بزرگ‌تر است', 'دووەم کەس گەورەترە', 'The second person is older'],
    same: ['هم‌سن هستند (یک روز به دنیا آمده‌اند)', 'هاوتەمەنن (لە یەک ڕۆژدا لەدایکبوون)', 'They were born on the same day'],
    tdays: ['کل روزها', 'کۆی ڕۆژەکان', 'Total days'], twd: ['روزهای کاری', 'ڕۆژانی کار', 'Working days'],
    toff: ['روزهای تعطیل (جمعه و رسمی)', 'ڕۆژانی پشوو (هەینی و فەرمی)', 'Days off (Fridays and holidays)'], twk: ['هفته‌ها', 'هەفتەکان', 'In weeks'],
    thours: ['ساعت‌ها', 'کاتژمێرەکان', 'Hours'], wd_note: ['روزهای کاری با تعطیلات رسمی ایران حساب شده‌اند؛ قبل از ۱۴۰۰ فقط جمعه‌ها.', 'ڕۆژانی کار بە پشووە فەرمییەکانی ئێران ژمێردراون؛ پێش ١٤٠٠ تەنها هەینییەکان.', "Working days use Iran's official holidays; before 1400 (2021) only Fridays."],
    back: ['تاریخ دوم قبل از تاریخ اول است.', 'ڕێکەوتی دووەم پێش ڕێکەوتی یەکەمە.', 'The second date is before the first.'],
    plus: ['اضافه کن', 'زیاد بکە', 'Add'], minus: ['کم کن', 'کەم بکە', 'Subtract'],
    u_d: ['روز', 'ڕۆژ', 'days'], u_w: ['هفته', 'هەفتە', 'weeks'], u_m: ['ماه', 'مانگ', 'months'], u_y: ['سال', 'ساڵ', 'years'], u_wd: ['روز کاری', 'ڕۆژی کار', 'working days'],
    out_range: ['این تاریخ خارج از محدوده است.', 'ئەم ڕێکەوتە لە دەرەوەی سنوورە.', 'This date is out of range.'],
    result: ['نتیجه', 'ئەنجام', 'Result'], start: ['شروع سال', 'سەرەتای ساڵ', 'The year begins'], end: ['پایان سال', 'کۆتایی ساڵ', 'The year ends'],
    ylen: ['طول سال', 'درێژیی ساڵ', 'Length of the year'],
    none_month: ['این ماه تعطیل رسمی ندارد.', 'ئەم مانگە پشووی فەرمیی نییە.', 'No official holidays this month.'],
    before1400: ['تعطیلات رسمی فقط از ۱۴۰۰ به بعد نشان داده می‌شوند.', 'پشووە فەرمییەکان تەنها لە ١٤٠٠ەوە نیشان دەدرێن.', 'Official holidays are shown from 1400 (2021) on only.'],
    search: ['جستجوی شهر یا کشور', 'گەڕان بۆ شار یان وڵات', 'Search a city or country'], your_zone: ['منطقه زمانی شما', 'ناوچەی کاتیی تۆ', 'Your time zone'],
    vs_teh: ['نسبت به تهران', 'بەراورد بە تاران', 'vs Tehran'], same_day: ['همان روز', 'هەمان ڕۆژ', 'same day'], next_day: ['روز بعد', 'ڕۆژی دواتر', 'next day'], prev_day: ['روز قبل', 'ڕۆژی پێشتر', 'previous day'],
    nofound: ['شهری پیدا نشد.', 'هیچ شارێک نەدۆزرایەوە.', 'No city found.'],
    h_nowruz: ['عید نوروز', 'نەورۆز', 'Nowruz'], h_nowruz_h: ['تعطیلات نوروز', 'پشووی نەورۆز', 'Nowruz holiday'],
    h_rep: ['روز جمهوری اسلامی', 'ڕۆژی کۆماری ئیسلامی', 'Islamic Republic Day'], h_nature: ['روز طبیعت (سیزده‌بدر)', 'ڕۆژی سروشت (سیزدەبەدەر)', 'Nature Day (Sizdah Bedar)'],
    h_kh14: ['سالگرد درگذشت آیت‌الله خمینی', 'ساڵیادی کۆچی دوایی ئایەتوڵڵا خومەینی', "Anniversary of Ayatollah Khomeini's death"],
    h_kh15: ['سالگرد قیام ۱۵ خرداد', 'ساڵیادی ڕاپەڕینی ١٥ی خەرداد', 'Anniversary of the 15 Khordad uprising'],
    h_rev: ['سالگرد پیروزی انقلاب ۱۳۵۷', 'ساڵیادی سەرکەوتنی شۆڕشی ١٩٧٩', 'Anniversary of the 1979 Revolution'],
    h_oil: ['روز ملی شدن صنعت نفت', 'ڕۆژی بەنیشتمانیکردنی پیشەسازیی نەوت', 'Oil Nationalization Day'],
    h_tasua: ['تاسوعا', 'تاسووعا', 'Tasua'], h_ashura: ['عاشورا', 'عاشوورا', 'Ashura'], h_arbaeen: ['اربعین', 'ئەربەعین', 'Arbaeen'],
    h_prophet: ['رحلت پیامبر اسلام و شهادت امام حسن', 'کۆچی دوایی پێغەمبەری ئیسلام و شەهیدبوونی ئیمام حەسەن', 'Death of the Prophet Muhammad and martyrdom of Imam Hasan'],
    h_reza: ['شهادت امام رضا', 'شەهیدبوونی ئیمام ڕەزا', 'Martyrdom of Imam Reza'], h_askari: ['شهادت امام حسن عسکری', 'شەهیدبوونی ئیمام حەسەنی عەسکەری', 'Martyrdom of Imam Hasan al-Askari'],
    h_mawlid: ['میلاد پیامبر اسلام و امام جعفر صادق', 'لەدایکبوونی پێغەمبەری ئیسلام و ئیمام جەعفەری سادق', 'Birth of the Prophet Muhammad and Imam Jafar al-Sadiq'],
    h_fatima: ['شهادت حضرت فاطمه', 'شەهیدبوونی فاتیمەی زەهرا', 'Martyrdom of Fatimah'], h_ali_b: ['ولادت امام علی', 'لەدایکبوونی ئیمام عەلی', 'Birth of Imam Ali'],
    h_mabath: ['مبعث پیامبر', 'مەبعەسی پێغەمبەر', "Mab'ath (the Prophet's first revelation)"], h_shaban: ['ولادت امام مهدی (نیمه شعبان)', 'لەدایکبوونی ئیمام مەهدی (نیوەی شەعبان)', "Birth of Imam Mahdi (15 Sha'ban)"],
    h_ali_m: ['شهادت امام علی', 'شەهیدبوونی ئیمام عەلی', 'Martyrdom of Imam Ali'], h_fitr: ['عید فطر', 'جەژنی ڕەمەزان', 'Eid al-Fitr'], h_fitr_h: ['تعطیل عید فطر', 'پشووی جەژنی ڕەمەزان', 'Eid al-Fitr holiday'],
    h_sadeq: ['شهادت امام جعفر صادق', 'شەهیدبوونی ئیمام جەعفەری سادق', 'Martyrdom of Imam Jafar al-Sadiq'], h_adha: ['عید قربان', 'جەژنی قوربان', 'Eid al-Adha'],
    h_ghadir: ['عید غدیر', 'جەژنی غەدیر', 'Eid al-Ghadir']
  };
  function T(k) { var m = M[k]; return m ? m[lang === 'ckb' ? 1 : lang === 'en' ? 2 : 0] : k; }
  function F(k) { var s = T(k); for (var i = 1; i < arguments.length; i++) { s = s.split('{' + i + '}').join(arguments[i]); } return s; }

  /* ---------------- names ---------------- */
  var N = {
    j: {
      fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
      ckb: ['خاکەلێوە', 'گوڵان', 'جۆزەردان', 'پووشپەڕ', 'گەلاوێژ', 'خەرمانان', 'ڕەزبەر', 'گەڵاڕێزان', 'سەرماوەز', 'بەفرانبار', 'ڕێبەندان', 'ڕەشەمە'],
      en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand']
    },
    g: {
      fa: ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'],
      ckb: ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'],
      en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    },
    h: {
      fa: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'],
      ckb: ['موحەڕەم', 'سەفەر', 'ڕەبیعولئەووەل', 'ڕەبیعولئاخیر', 'جەمادیولئەووەل', 'جەمادیولئاخیر', 'ڕەجەب', 'شەعبان', 'ڕەمەزان', 'شەووال', 'زولقەعدە', 'زولحیججە'],
      en: ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah']
    },
    w: {            /* Sunday first, as Date.getDay */
      fa: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'],
      ckb: ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'],
      en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    ws: {
      fa: ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'], ckb: ['ی', 'د', 'س', 'چ', 'پ', 'ھ', 'ش'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    }
  };
  var INTL_CAL = { j: 'persian', g: 'gregory', h: 'islamic-civil' }, NC = {};
  function intlNames(k, L) {
    try {
      var o = { timeZone: 'UTC' }, cal = k === 'w' || k === 'ws' ? 'gregory' : INTL_CAL[k], out = [], i;
      if (k === 'w') { o.weekday = 'long'; } else if (k === 'ws') { o.weekday = 'short'; } else { o.month = 'long'; }
      var f = new Intl.DateTimeFormat(CFG.loc[L] + '-u-ca-' + cal, o);
      if (f.resolvedOptions().calendar !== cal) { return null; }
      for (i = 0; i < (k === 'w' || k === 'ws' ? 7 : 12); i++) {
        var jdn = k === 'w' || k === 'ws' ? E.g2d(2026, 11, 29) + i : k === 'j' ? E.j2d(1404, i + 1, 15) : k === 'g' ? E.g2d(2025, i + 1, 15) : E.civil.toD(1447, i + 1, 15);
        var s = f.format(E.jdnDate(jdn));
        if (/[0-9]/.test(s) || !s) { return null; }
        out.push(s);
      }
      return out;
    } catch (e) { return null; }
  }
  function names(k) {
    var L = loc();
    if (N[k][L]) { return N[k][L]; }
    var key = L + ':' + k;
    if (!NC[key]) { NC[key] = intlNames(k, L) || N[k].en; }
    return NC[key];
  }
  function monthName(c, m) { return names(c)[m - 1]; }
  function wday(jdn) { return names('w')[E.dow(jdn)]; }

  /* ---------------- numbers ---------------- */
  function dg(s) {
    s = String(s);
    var D = CFG.digits[loc()];
    if (!D) { return s; }
    return s.replace(/[0-9]/g, function (c) { return D.charAt(+c); }).replace(/,/g, '٬');
  }
  function nf(n) { return dg(String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')).replace(/^/, n < 0 ? '-' : ''); }
  function num(s) {
    s = String(s || '').replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 0x06F0; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x0660; }).trim();
    return /^-?\d{1,6}$/.test(s) ? parseInt(s, 10) : NaN;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------------- calendars ---------------- */
  var hs = ls.get('ek_hs'); if (!E.hijri[hs]) { hs = 'iran'; }
  function HS() { return E.hijri[hs]; }
  function from(c, jdn) { return c === 'j' ? E.d2j(jdn) : c === 'g' ? E.d2g(jdn) : HS().fromD(jdn); }
  function toD(c, y, m, d) { return c === 'j' ? E.j2d(y, m, d) : c === 'g' ? E.g2d(y, m, d) : HS().toD(y, m, d); }
  function mlen(c, y, m) { return c === 'j' ? E.jMonthLen(y, m) : c === 'g' ? E.gMonthLen(y, m) : HS().monthLen(y, m); }
  function inRange(jdn) { return jdn !== null && jdn >= E.J_FIRST && jdn <= E.J_LAST; }
  function fmt(c, jdn) { var r = from(c, jdn); return r ? dg(r.d) + ' ' + monthName(c, r.m) + ' ' + dg(r.y) : '—'; }
  function calName(c) { return T('cal_' + c); }
  function defCal() { return lang === 'en' ? 'g' : 'j'; }
  var offset = 0;                                   // server clock minus device clock, in ms
  function now() { return new Date(Date.now() + offset); }
  function todayJ() { return E.today(now()); }
  function rel(jdn) {
    var n = jdn - todayJ();
    if (n === 0) { return T('today'); }
    if (n === 1) { return T('tomorrow'); }
    if (n === -1) { return T('yesterday'); }
    return n > 0 ? F('later', nf(n)) : F('ago', nf(-n));
  }
  function plural(n, one, many) { return (loc() === 'en' && n === 1) ? T(one) : T(many); }
  function dayCount(n) { return n === 1 ? T('nday1') : F('ndays', nf(n)); }

  /* ---------------- DOM helpers ---------------- */
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined && text !== null) { e.textContent = text; } return e; }
  function clear(e) { while (e.firstChild) { e.removeChild(e.firstChild); } return e; }
  function opt(sel, v, text) { var o = el('option', '', text); o.value = String(v); sel.appendChild(o); return o; }
  function badge(key) { return el('span', 'tm-badge' + (key === 'pred' ? ' tm-pred' : ''), T(key)); }
  function fact(dl, k, value, cls) {
    var row = el('div', 'tm-fact' + (cls ? ' ' + cls : '')), dd = el('dd');
    row.appendChild(el('dt', '', k));
    if (value && value.nodeType) { dd.appendChild(value); } else { dd.textContent = value; }
    row.appendChild(dd); dl.appendChild(row); return dd;
  }
  /* a card for one calendar: name, the date, and the other Hijri systems under the lunar one */
  function card(c, jdn, main) {
    var k = el('div', 'tm-card tm-card-' + c + (main ? ' tm-main' : '')), r = from(c, jdn), h = el('div', 'tm-ch');
    h.appendChild(el('span', 'tm-cn', calName(c)));
    if (c === 'h') { h.appendChild(el('span', 'tm-sys', T('hs_' + hs))); if (r && r.approx) { h.appendChild(badge('approx')); } else if (r && r.predicted) { h.appendChild(badge('pred')); } }
    k.appendChild(h);
    if (!r) { k.appendChild(el('p', 'tm-cd', '—')); return k; }
    var d = el('p', 'tm-cd');
    d.appendChild(el('b', 'tm-dn', dg(r.d))); d.appendChild(el('span', 'tm-mn', monthName(c, r.m))); d.appendChild(el('span', 'tm-yn', dg(r.y)));
    k.appendChild(d);
    var nums = el('p', 'tm-num'); nums.setAttribute('dir', 'ltr'); nums.textContent = dg(r.y + '/' + pad(r.m) + '/' + pad(r.d)); k.appendChild(nums);
    if (c === 'h') {
      ['iran', 'uq', 'civil'].forEach(function (s) {
        if (s === hs) { return; }
        var x = E.hijri[s].fromD(jdn);
        k.appendChild(el('p', 'tm-alt', T('hs_' + s) + ': ' + dg(x.d) + ' ' + monthName('h', x.m) + ' ' + dg(x.y)));
      });
    }
    return k;
  }
  function threeCards(box, jdn, mainCal) {
    clear(box);
    ['j', 'g', 'h'].forEach(function (c) { box.appendChild(card(c, jdn, c === mainCal)); });
  }
  function holText(h) { return T('h_' + h.k); }
  function holNode(list) {
    var s = el('span', 'tm-hn');
    list.forEach(function (h, i) { if (i) { s.appendChild(doc.createTextNode(T('sep'))); } s.appendChild(el('span', '', holText(h))); if (h.predicted) { s.appendChild(badge('pred')); } });
    return s;
  }
  function nextHoliday(jdn) {
    for (var k = 0; k < 400; k++) { var l = E.holidaysOn(jdn + k); if (l.length) { return { jdn: jdn + k, list: l }; } }
    return null;
  }

  /* ---------------- the date field ---------------- */
  var BOXES = [];
  function DateBox(id, init, cb) {
    var root = $(id), cs = root.querySelector('.tm-cal'), di = root.querySelector('.tm-d'), ms = root.querySelector('.tm-m'),
      yi = root.querySelector('.tm-y'), nb = root.querySelector('.tm-now'), bad = root.querySelector('.tm-bad');
    var st = { c: defCal(), jdn: init(), ok: true };
    function fill() {
      clear(cs); ['j', 'g', 'h'].forEach(function (c) { opt(cs, c, calName(c)); }); cs.value = st.c;
      clear(ms); for (var m = 1; m <= 12; m++) { opt(ms, m, monthName(st.c, m)); }
    }
    function show() {
      var r = from(st.c, st.jdn);
      if (!r) { st.c = 'g'; fill(); r = from('g', st.jdn); }
      di.value = dg(r.d); ms.value = String(r.m); yi.value = dg(r.y); bad.hidden = true; st.ok = true;
    }
    function read() {
      var j = E.valid(st.c, num(yi.value), +ms.value, num(di.value), hs);
      st.ok = j !== null; bad.hidden = st.ok;
      if (st.ok) { st.jdn = j; }
      cb();
    }
    cs.addEventListener('change', function () { if (st.ok) { st.c = cs.value; fill(); show(); } else { st.c = cs.value; fill(); read(); } cb(); });
    di.addEventListener('input', read); yi.addEventListener('input', read); ms.addEventListener('change', read);
    nb.addEventListener('click', function () { st.jdn = todayJ(); show(); cb(); });
    var api = {
      get: function () { return st.ok ? st.jdn : null; }, cal: function () { return st.c; },
      set: function (jdn) { st.jdn = jdn; show(); },
      relabel: function () { var ok = st.ok; fill(); if (ok) { show(); } else { cs.value = st.c; } }
    };
    fill(); show(); BOXES.push(api);
    return api;
  }

  /* ---------------- tabs ---------------- */
  var TABS = ['today', 'convert', 'calendar', 'age', 'diff', 'world'], SUB = { 'age-diff': 'age', add: 'diff' }, cur = 'today';
  function openTab(t, scrollTo) {
    if (TABS.indexOf(t) < 0) { t = 'today'; }
    cur = t;
    var ps = doc.querySelectorAll('.tm-panel'), i;
    for (i = 0; i < ps.length; i++) { ps[i].hidden = ps[i].getAttribute('data-panel') !== t; }
    var ts = doc.querySelectorAll('.tm-tab');
    for (i = 0; i < ts.length; i++) { var on = ts[i].getAttribute('data-tab') === t; ts[i].classList.toggle('on', on); ts[i].setAttribute('aria-selected', on ? 'true' : 'false'); }
    draw(t);
    if (scrollTo) { var x = $(scrollTo); if (x) { setTimeout(function () { x.scrollIntoView({ block: 'start' }); }, 30); } }
  }
  function fromHash(scroll) {
    var h = (location.hash || '').slice(1);
    if (SUB[h]) { openTab(SUB[h], h); } else { openTab(h, null); }
  }
  doc.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('.tm-tab');
    if (!a) { return; }
    ev.preventDefault();
    var t = a.getAttribute('data-tab');
    try { history.replaceState(null, '', '#' + t); } catch (e) { }
    openTab(t, null);
  });
  win.addEventListener('hashchange', function () { fromHash(true); });

  /* ---------------- today ---------------- */
  var TF = {};
  function zoneParts(tz, t) {
    var f = TF[tz];
    if (!f) {
      try { f = TF[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch (e) { return null; }
    }
    var o = {}, p = f.formatToParts(t);
    for (var i = 0; i < p.length; i++) { o[p[i].type] = p[i].value; }
    var h = +o.hour; if (h === 24) { h = 0; }
    return { y: +o.year, m: +o.month, d: +o.day, h: h, mi: +o.minute, s: +o.second };
  }
  function zoneOffset(tz, t) {          // minutes ahead of UTC
    var p = zoneParts(tz, t); if (!p) { return 0; }
    return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(t.getTime() / 1000) * 1000) / 60000);
  }
  function offText(min) { var s = min < 0 ? '-' : '+', a = Math.abs(min); return s + Math.floor(a / 60) + (a % 60 ? ':' + pad(a % 60) : ''); }
  function hms(p) { return dg(pad(p.h) + ':' + pad(p.mi) + ':' + pad(p.s)); }
  var DEVTZ = 'UTC'; try { DEVTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { }
  function tickClocks() {
    var t = now();
    [['teh', 'Asia/Tehran'], ['dev', DEVTZ], ['utc', 'UTC']].forEach(function (z) {
      var box = $('tm-c-' + z[0]); if (!box) { return; }
      var p = zoneParts(z[1], t); if (!p) { return; }
      box.querySelector('.tm-ctime').textContent = hms(p);
      var jdn = E.g2d(p.y, p.m, p.d), c = defCal(), line = wday(jdn) + ' ' + fmt(c, jdn);
      if (z[0] === 'dev') { line += '  (UTC' + dg(offText(zoneOffset(DEVTZ, t))) + ')'; }
      var cd = box.querySelector('.tm-cdate'); if (cd.textContent !== line) { cd.textContent = line; }
    });
  }
  var lastToday = 0;
  function drawToday() {
    var t = todayJ(); lastToday = t;
    threeCards($('tm-today'), t, defCal());
    var dl = clear($('tm-facts')), j = E.d2j(t), g = E.d2g(t);
    fact(dl, T('weekday'), wday(t));
    fact(dl, T('kurd'), dg(j.y + 1321));
    var ylen = E.jLeap(j.y) ? 366 : 365, doy = t - E.j2d(j.y, 1, 1) + 1;
    fact(dl, T('doy'), F('of', dg(doy), dg(ylen)));
    fact(dl, T('left'), nf(ylen - doy));
    fact(dl, T('week'), dg(E.jWeek(t)));
    fact(dl, T('season'), T('s' + Math.ceil(j.m / 3)));
    fact(dl, T('leap'), calName('j') + ' ' + dg(j.y) + ': ' + T(E.jLeap(j.y) ? 'yes' : 'no') + ' · ' + calName('g') + ' ' + dg(g.y) + ': ' + T(E.gLeap(g.y) ? 'yes' : 'no'));
    fact(dl, T('gdoy'), F('of', dg(t - E.g2d(g.y, 1, 1) + 1), dg(E.gLeap(g.y) ? 366 : 365)));
    var nw = E.j2d(j.y + 1, 1, 1);
    fact(dl, T('nowruz'), dayCount(nw - t));
    var nh = nextHoliday(t), dd;
    if (nh) {
      dd = fact(dl, T('nexthol'), '', 'tm-wide');
      dd.appendChild(holNode(nh.list));
      dd.appendChild(el('span', 'tm-when', ' · ' + wday(nh.jdn) + ' ' + fmt('j', nh.jdn) + ' · ' + rel(nh.jdn)));
    }
  }
  function checkClock() {
    var t0 = Date.now();
    if (!win.fetch) { return; }
    win.fetch(location.pathname + '?t=' + t0, { method: 'HEAD', cache: 'no-store', credentials: 'omit' }).then(function (r) {
      var t1 = Date.now(), h = r.headers.get('date'), s = h ? Date.parse(h) : NaN;
      if (!isFinite(s) || t1 - t0 > 3000) { return; }
      var off = s + 500 - (t0 + t1) / 2;           // the header is cut to the second: its middle is half a second later
      var box = $('tm-skew'); box.hidden = false;
      if (Math.abs(off) >= 3000) { offset = off; box.className = 'tm-skew bad'; box.setAttribute('data-k', off > 0 ? 'skew_s' : 'skew_f'); box.setAttribute('data-n', String(Math.round(Math.abs(off) / 1000))); }
      else { offset = 0; box.className = 'tm-skew'; box.setAttribute('data-k', 'skew_ok'); }
      skewText(); tickClocks();
    }).catch(function () { });
  }
  function skewText() { var b = $('tm-skew'), k = b.getAttribute('data-k'); if (k) { b.textContent = F(k, nf(+(b.getAttribute('data-n') || 0))); } }

  /* ---------------- convert ---------------- */
  var cvIn, cyCal = defCal();
  function drawConvert() {
    var jdn = cvIn.get(), out = $('cv-out'), dl = clear($('cv-facts'));
    if (jdn === null) { clear(out); return; }
    threeCards(out, jdn, cvIn.cal());
    fact(dl, T('weekday'), wday(jdn));
    fact(dl, T('rel'), rel(jdn));
    var hl = E.holidaysOn(jdn), j = E.d2j(jdn);
    if (hl.length) { fact(dl, T('hol'), holNode(hl), 'tm-off tm-wide'); }
    else if (E.dow(jdn) === 5) { fact(dl, T('hol'), T('friday'), 'tm-off'); }
    if (j) { fact(dl, T('kurd'), dg(j.y + 1321)); fact(dl, T('season'), T('s' + Math.ceil(j.m / 3))); }
    drawYear();
  }
  function drawYear() {
    var cs = $('cy-cal'), yi = $('cy-y'), out = clear($('cy-out'));
    var y = num(yi.value), c = cs.value || cyCal;
    if (!isFinite(y)) { return; }
    var a = E.valid(c, y, 1, 1, hs), last = isFinite(y) ? mlen(c, y, 12) : 0, b = E.valid(c, y, 12, last, hs);
    if (a === null || b === null) { out.appendChild(el('li', 'tm-bad', T('out_range'))); return; }
    [['start', a], ['end', b]].forEach(function (x) {
      var li = el('li'); li.appendChild(el('b', '', T(x[0]) + ': '));
      li.appendChild(el('span', '', wday(x[1]) + ' · ' + ['j', 'g', 'h'].map(function (k) { return fmt(k, x[1]); }).join(' = ')));
      out.appendChild(li);
    });
    var li = el('li'); li.appendChild(el('b', '', T('ylen') + ': '));
    li.appendChild(el('span', '', dayCount(b - a + 1) + (c !== 'h' ? ' · ' + T('leap') + ': ' + T((c === 'j' ? E.jLeap(y) : E.gLeap(y)) ? 'yes' : 'no') : '')));
    out.appendChild(li);
  }

  /* ---------------- calendar ---------------- */
  var CAL = { c: defCal(), y: 0, m: 0, sel: 0 };
  function calInit() { var r = from(CAL.c, todayJ()); CAL.y = r.y; CAL.m = r.m; CAL.sel = todayJ(); }
  function calMove(n) {
    var t = CAL.y * 12 + CAL.m - 1 + n, y = Math.floor(t / 12), m = t - y * 12 + 1;
    if (E.valid(CAL.c, y, m, 1, hs) === null || E.valid(CAL.c, y, m, mlen(CAL.c, y, m), hs) === null) { return; }
    CAL.y = y; CAL.m = m; drawCal();
  }
  function monthSpan(c, a, b) {
    var x = from(c, a), z = from(c, b);
    if (!x || !z) { return ''; }
    if (x.y === z.y && x.m === z.m) { return monthName(c, x.m) + ' ' + dg(x.y); }
    return monthName(c, x.m) + (x.y !== z.y ? ' ' + dg(x.y) : '') + ' – ' + monthName(c, z.m) + ' ' + dg(z.y);
  }
  function drawCal() {
    var c = CAL.c, y = CAL.y, m = CAL.m, cs = $('cal-c'), msel = $('cal-m');
    clear(cs); ['j', 'g', 'h'].forEach(function (k) { opt(cs, k, calName(k)); }); cs.value = c;
    clear(msel); for (var i = 1; i <= 12; i++) { opt(msel, i, monthName(c, i)); } msel.value = String(m);
    if (doc.activeElement !== $('cal-y')) { $('cal-y').value = dg(y); }
    var first = toD(c, y, m, 1), len = mlen(c, y, m), lastD = first + len - 1, ws = c === 'g' ? 1 : 6, td = todayJ();
    var others = ['j', 'g', 'h'].filter(function (k) { return k !== c; });
    $('cal-title').textContent = monthName(c, m) + ' ' + dg(y) + '  ·  ' + others.map(function (k) { return monthSpan(k, first, lastD); }).join('  ·  ');
    var grid = clear($('cal-grid')), short = names('ws');
    for (i = 0; i < 7; i++) { var wd = (ws + i) % 7; grid.appendChild(el('div', 'tm-wh' + (wd === 5 ? ' tm-offc' : ''), short[wd])); }
    var lead = mod(E.dow(first) - ws, 7);
    for (i = 0; i < lead; i++) { grid.appendChild(el('div', 'tm-blank')); }
    var hol = [];
    for (var d = 1; d <= len; d++) {
      var jdn = first + d - 1, hl = E.holidaysOn(jdn), off = E.dow(jdn) === 5 || hl.length > 0;
      var b = el('button', 'tm-day' + (off ? ' off' : '') + (jdn === td ? ' now' : '') + (jdn === CAL.sel ? ' sel' : '') + (hl.length ? ' hl' : ''));
      b.type = 'button'; b.setAttribute('data-j', String(jdn));
      b.appendChild(el('b', '', dg(d)));
      var sub = el('span', 'tm-sub');
      others.forEach(function (k) { var r = from(k, jdn); sub.appendChild(el('i', 'tm-s' + k, r ? dg(r.d) : '')); });
      b.appendChild(sub);
      b.setAttribute('aria-label', wday(jdn) + ' ' + fmt(c, jdn) + (hl.length ? ' — ' + hl.map(holText).join(T('sep')) : ''));
      grid.appendChild(b);
      if (hl.length) { hol.push([jdn, hl]); }
    }
    var ul = clear($('cal-hol'));
    if (!hol.length) { ul.appendChild(el('li', 'tm-muted', E.d2j(first).y < E.HOL_FROM && E.d2j(lastD).y < E.HOL_FROM ? T('before1400') : T('none_month'))); }
    hol.forEach(function (x) { ul.appendChild(holRow(x[0], x[1], c)); });
    drawCalDay();
    drawYearHol();
  }
  function holRow(jdn, list, c) {
    var li = el('li'), d = el('span', 'tm-hd');
    d.appendChild(el('b', '', fmt(c, jdn))); d.appendChild(el('span', 'tm-hw', wday(jdn) + ' · ' + fmt(c === 'g' ? 'j' : 'g', jdn)));
    li.appendChild(d); li.appendChild(holNode(list)); return li;
  }
  function drawYearHol() {
    var mid = toD(CAL.c, CAL.y, CAL.m, 1) + 14, j = E.d2j(mid), ul = clear($('cal-yhol'));
    if (!j) { return; }
    $('cal-yname').textContent = calName('j') + ' ' + dg(j.y);
    if (j.y < E.HOL_FROM) { ul.appendChild(el('li', 'tm-muted', T('before1400'))); return; }
    var all = E.holidaysOfYear(j.y), keys = Object.keys(all).map(Number).sort(function (a, b) { return a - b; });
    keys.forEach(function (k) { ul.appendChild(holRow(k, all[k], 'j')); });
  }
  function drawCalDay() {
    var box = clear($('cal-day')), jdn = CAL.sel;
    if (!jdn) { box.hidden = true; return; }
    box.hidden = false;
    var h = el('h3', '', wday(jdn) + ' · ' + rel(jdn)); box.appendChild(h);
    var cards = el('div', 'tm-cards tm-sm'); threeCards(cards, jdn, CAL.c); box.appendChild(cards);
    var hl = E.holidaysOn(jdn);
    if (hl.length) { var p = el('p', 'tm-offline'); p.appendChild(holNode(hl)); box.appendChild(p); }
  }

  /* ---------------- age ---------------- */
  var agB, agT, adA, adB;
  function tiles(box, r) {
    clear(box);
    [['y', 'years', 'year1'], ['m', 'months', 'month1'], ['d', 'days', 'day1']].forEach(function (k) {
      var t = el('div', 'tm-tile'); t.appendChild(el('b', '', nf(r[k[0]]))); t.appendChild(el('span', '', plural(r[k[0]], k[2], k[1]))); box.appendChild(t);
    });
  }
  function ymdText(r) {
    return nf(r.y) + ' ' + plural(r.y, 'year1', 'years') + T('sep') + nf(r.m) + ' ' + plural(r.m, 'month1', 'months') + ' ' + T('and') + ' ' + nf(r.d) + ' ' + plural(r.d, 'day1', 'days');
  }
  function solarOf(box) { return box.cal() === 'g' ? 'g' : 'j'; }
  function drawAge() {
    var b = agB.get(), t = agT.get(), out = $('ag-out'), dl = clear($('ag-facts'));
    clear(out);
    if (b === null || t === null) { return; }
    if (b > t) { out.appendChild(el('p', 'tm-bad', T('future'))); return; }
    var sc = solarOf(agB), r = E.ymd(sc, b, t, hs);
    tiles(out, r);
    var other = sc === 'j' ? 'g' : 'j';
    fact(dl, T(other === 'g' ? 'greg_age' : 'solar_age'), ymdText(E.ymd(other, b, t, hs)));
    fact(dl, T('lunar_age'), ymdText(E.ymd('h', b, t, hs)));
    var n = t - b;
    fact(dl, T('lived'), nf(n) + ' ' + plural(n, 'day1', 'days'));
    fact(dl, T('wlived'), nf(Math.floor(n / 7)) + ' ' + plural(Math.floor(n / 7), 'week1', 'weeks') + (n % 7 ? ' ' + T('and') + ' ' + nf(n % 7) + ' ' + plural(n % 7, 'day1', 'days') : ''));
    fact(dl, T('mlived'), nf(r.y * 12 + r.m));
    fact(dl, T('hlived'), nf(n * 24));
    fact(dl, T('born_wd'), wday(b));
    fact(dl, T('born_in'), ['j', 'g', 'h'].map(function (k) { return fmt(k, b); }).join(' = '), 'tm-wide');
    var br = from(sc, b), tr = from(sc, t), ny = tr.y, nb = toD(sc, ny, br.m, Math.min(br.d, mlen(sc, ny, br.m)));
    if (nb < t) { ny += 1; nb = toD(sc, ny, br.m, Math.min(br.d, mlen(sc, ny, br.m))); }
    if (nb === t) { fact(dl, T('next_bd'), T('bd_today') + ' ' + F('turns', nf(ny - br.y)), 'tm-wide tm-good'); }
    else { fact(dl, T('next_bd'), wday(nb) + ' ' + fmt(sc, nb) + ' · ' + rel(nb) + ' · ' + F('turns', nf(ny - br.y)), 'tm-wide'); }
  }
  function drawAgeDiff() {
    var a = adA.get(), b = adB.get(), out = clear($('ad-out'));
    if (a === null || b === null) { return; }
    var r = E.ymd(solarOf(adA), Math.min(a, b), Math.max(a, b), hs), t = el('div', 'tm-tiles');
    tiles(t, r); out.appendChild(t);
    out.appendChild(el('p', 'tm-who', (a === b ? T('same') : a < b ? T('older1') : T('older2')) + (a !== b ? ' · ' + nf(Math.abs(b - a)) + ' ' + plural(Math.abs(b - a), 'day1', 'days') : '')));
  }

  /* ---------------- between and add ---------------- */
  var dfA, dfB, adS;
  function drawDiff() {
    var a = dfA.get(), b = dfB.get(), out = clear($('df-out')), dl = clear($('df-facts'));
    if (a === null || b === null) { return; }
    var lo = Math.min(a, b), hi = Math.max(a, b), inc = $('df-end').checked, n = hi - lo + (inc ? 1 : 0);
    var t = el('div', 'tm-tiles'); tiles(t, E.ymd(dfA.cal(), lo, hi + (inc ? 1 : 0), hs)); out.appendChild(t);
    if (b < a) { out.appendChild(el('p', 'tm-who', T('back'))); }
    fact(dl, T('tdays'), nf(n) + ' ' + plural(n, 'day1', 'days'));
    fact(dl, T('twk'), nf(Math.floor(n / 7)) + ' ' + plural(Math.floor(n / 7), 'week1', 'weeks') + (n % 7 ? ' ' + T('and') + ' ' + nf(n % 7) + ' ' + plural(n % 7, 'day1', 'days') : ''));
    var extra = $('df-thu').checked ? { 4: true } : null, w = n > 0 ? E.workingDays(lo - 1, lo - 1 + n, extra) : 0;
    fact(dl, T('twd'), nf(w));
    fact(dl, T('toff'), nf(n - w));
    fact(dl, T('thours'), nf(n * 24));
    dl.appendChild(el('p', 'tm-note', T('wd_note')));
  }
  function drawAdd() {
    var s = adS.get(), out = clear($('ad-res')), n = num($('ad-n').value), sg = $('ad-op').value === '-' ? -1 : 1, u = $('ad-u').value;
    if (s === null || !isFinite(n) || n < 0) { return; }
    var r = null, c = adS.cal(), k, x;
    if (u === 'd') { r = s + sg * n; } else if (u === 'w') { r = s + sg * n * 7; }
    else if (u === 'm' || u === 'y') { x = from(c, s); r = E.addMonths(c, x.y, x.m, x.d, sg * n * (u === 'y' ? 12 : 1), hs); }
    else if (u === 'wd') {
      if (n > 20000) { r = null; } else {
        r = s; k = 0;
        while (k < n) { r += sg; if (E.dow(r) !== 5 && !E.holidaysOn(r).length) { k += 1; } }
      }
    }
    if (!inRange(r)) { out.appendChild(el('p', 'tm-bad', T('out_range'))); return; }
    var head = el('p', 'tm-res'); head.appendChild(el('b', '', T('result') + ': ')); head.appendChild(el('span', '', wday(r) + ' · ' + rel(r)));
    out.appendChild(head);
    var cards = el('div', 'tm-cards'); threeCards(cards, r, c); out.appendChild(cards);
  }

  /* ---------------- world clock ---------------- */
  var CITIES = [
    ['Asia/Tehran', 'IR', 'تهران', 'تاران', 'Tehran'], ['Asia/Baghdad', 'IQ', 'هولیر (اربیل)', 'هەولێر', 'Erbil'], ['Asia/Baghdad', 'IQ', 'بغداد', 'بەغدا', 'Baghdad'],
    ['Europe/Istanbul', 'TR', 'استانبول', 'ئەستەنبوڵ', 'Istanbul'], ['Asia/Damascus', 'SY', 'دمشق', 'دیمەشق', 'Damascus'], ['Asia/Kabul', 'AF', 'کابل', 'کابوڵ', 'Kabul'],
    ['Asia/Dubai', 'AE', 'دبی', 'دوبەی', 'Dubai'], ['Asia/Riyadh', 'SA', 'ریاض', 'ڕیاز', 'Riyadh'], ['Asia/Qatar', 'QA', 'دوحه', 'دۆحە', 'Doha'],
    ['Asia/Baku', 'AZ', 'باکو', 'باکۆ', 'Baku'], ['Asia/Yerevan', 'AM', 'ایروان', 'یەریڤان', 'Yerevan'], ['Asia/Tbilisi', 'GE', 'تفلیس', 'تبلیسی', 'Tbilisi'],
    ['Europe/Moscow', 'RU', 'مسکو', 'مۆسکۆ', 'Moscow'], ['Europe/London', 'GB', 'لندن', 'لەندەن', 'London'], ['Europe/Berlin', 'DE', 'برلین', 'بەرلین', 'Berlin'],
    ['Europe/Paris', 'FR', 'پاریس', 'پاریس', 'Paris'], ['Europe/Stockholm', 'SE', 'استکهلم', 'ستۆکهۆڵم', 'Stockholm'], ['Europe/Vienna', 'AT', 'وین', 'ڤیەننا', 'Vienna'],
    ['Europe/Rome', 'IT', 'رم', 'ڕۆما', 'Rome'], ['Europe/Madrid', 'ES', 'مادرید', 'مەدرید', 'Madrid'], ['Europe/Athens', 'GR', 'آتن', 'ئەسینا', 'Athens'],
    ['Africa/Cairo', 'EG', 'قاهره', 'قاهیرە', 'Cairo'], ['America/New_York', 'US', 'نیویورک', 'نیویۆرک', 'New York'], ['America/Toronto', 'CA', 'تورنتو', 'تۆرۆنتۆ', 'Toronto'],
    ['America/Chicago', 'US', 'شیکاگو', 'شیکاگۆ', 'Chicago'], ['America/Los_Angeles', 'US', 'لس‌آنجلس', 'لۆس ئەنجلس', 'Los Angeles'], ['America/Vancouver', 'CA', 'ونکوور', 'ڤانکۆڤەر', 'Vancouver'],
    ['America/Sao_Paulo', 'BR', 'سائوپائولو', 'ساو پاولۆ', 'São Paulo'], ['America/Mexico_City', 'MX', 'مکزیکوسیتی', 'مەکسیکۆ سیتی', 'Mexico City'], ['Asia/Karachi', 'PK', 'کراچی', 'کەراچی', 'Karachi'],
    ['Asia/Kolkata', 'IN', 'دهلی', 'دەلهی', 'Delhi'], ['Asia/Dhaka', 'BD', 'داکا', 'داکا', 'Dhaka'], ['Asia/Bangkok', 'TH', 'بانکوک', 'بانکۆک', 'Bangkok'],
    ['Asia/Singapore', 'SG', 'سنگاپور', 'سەنگاپوور', 'Singapore'], ['Asia/Hong_Kong', 'HK', 'هنگ‌کنگ', 'هۆنگ کۆنگ', 'Hong Kong'], ['Asia/Shanghai', 'CN', 'پکن', 'پەکین', 'Beijing'],
    ['Asia/Tokyo', 'JP', 'توکیو', 'تۆکیۆ', 'Tokyo'], ['Asia/Seoul', 'KR', 'سئول', 'سیئۆل', 'Seoul'], ['Australia/Sydney', 'AU', 'سیدنی', 'سیدنی', 'Sydney'],
    ['Pacific/Auckland', 'NZ', 'اوکلند', 'ئۆکلاند', 'Auckland'], ['Asia/Tashkent', 'UZ', 'تاشکند', 'تاشکەند', 'Tashkent'], ['Asia/Almaty', 'KZ', 'آلماتی', 'ئەلماتی', 'Almaty']
  ];
  function cityName(c) { return lang === 'fa' ? c[2] : lang === 'ckb' ? c[3] : c[4]; }
  var DN = {};
  function country(cc) {
    var L = locale();
    try { if (!DN[L]) { DN[L] = new Intl.DisplayNames([L, 'en'], { type: 'region' }); } return DN[L].of(cc) || cc; } catch (e) { return cc; }
  }
  function countryEn(cc) { try { if (!DN.en) { DN.en = new Intl.DisplayNames(['en'], { type: 'region' }); } return DN.en.of(cc) || ''; } catch (e) { return ''; } }
  function fold(s) { return String(s || '').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[‌\s]+/g, ' ').trim(); }
  var WROWS = [];
  function drawWorld() {
    var list = clear($('wc-list')), q = $('wc-q');
    q.setAttribute('placeholder', T('search'));
    WROWS = [];
    var rows = [[DEVTZ, '', T('your_zone'), T('your_zone'), T('your_zone'), true]].concat(CITIES);
    rows.forEach(function (c) {
      var r = el('div', 'tm-city' + (c[5] ? ' tm-me' : '')), nm = el('div', 'tm-cnm');
      nm.appendChild(el('b', '', c[5] ? T('your_zone') : cityName(c)));
      nm.appendChild(el('span', '', c[5] ? c[0].replace(/_/g, ' ') : country(c[1])));
      var tm = el('div', 'tm-ctm'), tt = el('b', 'tm-ct'); tt.setAttribute('dir', 'ltr'); tm.appendChild(tt); tm.appendChild(el('span', 'tm-cdy'));
      r.appendChild(nm); r.appendChild(tm);
      r.setAttribute('data-q', fold([c[2], c[3], c[4], c[1], c[1] ? country(c[1]) + ' ' + countryEn(c[1]) : '', c[0]].join(' ')));
      list.appendChild(r); WROWS.push([r, c[0], tt, tm.lastChild]);
    });
    list.appendChild(el('p', 'tm-muted tm-nf', T('nofound'))).hidden = true;
    filterWorld(); tickWorld(); fillTz();
  }
  function filterWorld() {
    var q = fold($('wc-q').value), n = 0;
    WROWS.forEach(function (w) { var on = !q || w[0].getAttribute('data-q').indexOf(q) >= 0; w[0].hidden = !on; if (on) { n++; } });
    var nf0 = $('wc-list').querySelector('.tm-nf'); if (nf0) { nf0.hidden = n > 0; }
  }
  function tickWorld() {
    var t = now(), me = zoneParts(DEVTZ, t), meJ = me ? E.g2d(me.y, me.m, me.d) : todayJ(), teh = zoneOffset('Asia/Tehran', t);
    WROWS.forEach(function (w) {
      var p = zoneParts(w[1], t); if (!p) { return; }
      var txt = dg(pad(p.h) + ':' + pad(p.mi)); if (w[2].textContent !== txt) { w[2].textContent = txt; }
      var dj = E.g2d(p.y, p.m, p.d) - meJ, o = zoneOffset(w[1], t) - teh;
      var line = (dj === 0 ? T('today') : dj > 0 ? T('tomorrow') : T('yesterday')) + ' · ' + (o === 0 ? dg('±0') : dg(offText(o))) + ' ' + T('vs_teh');
      if (w[3].textContent !== line) { w[3].textContent = line; }
    });
  }
  function fillTz() {
    var a = $('tz-a'), b = $('tz-b'), va = a.value || 'Asia/Tehran', vb = b.value || (DEVTZ !== 'Asia/Tehran' ? DEVTZ : 'Europe/London');
    [a, b].forEach(function (s) {
      clear(s); opt(s, DEVTZ, T('your_zone') + ' (' + DEVTZ.replace(/_/g, ' ') + ')'); opt(s, 'UTC', 'UTC');
      CITIES.forEach(function (c, i) { if (i === 2) { return; } opt(s, c[0] + '|' + i, cityName(c) + ' · ' + country(c[1])); });
    });
    function pick(s, v) { for (var i = 0; i < s.options.length; i++) { if (s.options[i].value === v || s.options[i].value.split('|')[0] === v) { s.selectedIndex = i; return; } } }
    pick(a, va); pick(b, vb); drawTz();
  }
  function drawTz() {
    var out = $('tz-out'), tv = String($('tz-t').value || ''), m = /^(\d{1,2}):(\d{2})/.exec(tv);
    var za = $('tz-a').value.split('|')[0], zb = $('tz-b').value.split('|')[0];
    if (!m) { out.textContent = ''; return; }
    var p = zoneParts(za, now()); if (!p) { return; }
    var guess = Date.UTC(p.y, p.m - 1, p.d, +m[1], +m[2]), t = guess;
    for (var i = 0; i < 3; i++) { t = guess - zoneOffset(za, new Date(t)) * 60000; }
    var q = zoneParts(zb, new Date(t)), dj = E.g2d(q.y, q.m, q.d) - E.g2d(p.y, p.m, p.d);
    var la = $('tz-a').options[$('tz-a').selectedIndex].textContent.split(' · ')[0], lb = $('tz-b').options[$('tz-b').selectedIndex].textContent.split(' · ')[0];
    out.textContent = dg(pad(+m[1]) + ':' + m[2]) + ' ' + la + '  =  ' + dg(pad(q.h) + ':' + pad(q.mi)) + ' ' + lb + ' (' + T(dj === 0 ? 'same_day' : dj > 0 ? 'next_day' : 'prev_day') + ')';
  }

  /* ---------------- drawing ---------------- */
  var DRAW = {
    today: function () { drawToday(); tickClocks(); skewText(); },
    convert: drawConvert,
    calendar: drawCal,
    age: function () { drawAge(); drawAgeDiff(); },
    diff: function () { drawDiff(); drawAdd(); },
    world: drawWorld
  };
  function draw(t) { try { DRAW[t](); } catch (e) { if (win.console) { console.error(e); } } }
  function relabel() {
    var h = $('tm-hs'); clear(h); ['iran', 'uq', 'civil'].forEach(function (k) { opt(h, k, T('hs_' + k)); }); h.value = hs;
    BOXES.forEach(function (b) { b.relabel(); });
    var cy = $('cy-cal'), v = cy.value || cyCal; clear(cy); ['j', 'g', 'h'].forEach(function (k) { opt(cy, k, calName(k)); }); cy.value = v;
    var op = $('ad-op'), ov = op.value || '+'; clear(op); opt(op, '+', T('plus')); opt(op, '-', T('minus')); op.value = ov;
    var u = $('ad-u'), uv = u.value || 'd'; clear(u); ['d', 'w', 'm', 'y', 'wd'].forEach(function (k) { opt(u, k, T('u_' + k)); }); u.value = uv;
    draw(cur);
  }

  /* ---------------- start ---------------- */
  function boot() {
    var t = todayJ();
    cvIn = DateBox('cv-in', function () { return t; }, function () { drawConvert(); });
    agB = DateBox('ag-b', function () { return E.j2d(E.d2j(t).y - 30, 1, 1); }, drawAge);
    agT = DateBox('ag-t', function () { return t; }, drawAge);
    adA = DateBox('ad-a', function () { return t - 365 * 30; }, drawAgeDiff);
    adB = DateBox('ad-b', function () { return t - 365 * 27; }, drawAgeDiff);
    dfA = DateBox('df-a', function () { return t; }, drawDiff);
    dfB = DateBox('df-b', function () { var j = E.d2j(t); return E.j2d(j.y + 1, 1, 1); }, drawDiff);
    adS = DateBox('ad-s', function () { return t; }, drawAdd);
    $('cy-y').value = dg(from(defCal(), t).y);
    $('cy-cal').addEventListener('change', drawYear); $('cy-y').addEventListener('input', drawYear);
    $('df-end').addEventListener('change', drawDiff); $('df-thu').addEventListener('change', drawDiff);
    $('ad-op').addEventListener('change', drawAdd); $('ad-u').addEventListener('change', drawAdd); $('ad-n').addEventListener('input', drawAdd);
    $('tm-hs').addEventListener('change', function () { hs = this.value; ls.set('ek_hs', hs); BOXES.forEach(function (b) { b.relabel(); }); draw(cur); });
    $('cal-prev').addEventListener('click', function () { calMove(-1); });
    $('cal-next').addEventListener('click', function () { calMove(1); });
    $('cal-m').addEventListener('change', function () { CAL.m = +this.value; drawCal(); });
    $('cal-y').addEventListener('input', function () { var y = num(this.value); if (isFinite(y) && E.valid(CAL.c, y, CAL.m, 1, hs) !== null && E.valid(CAL.c, y, CAL.m, mlen(CAL.c, y, CAL.m), hs) !== null) { CAL.y = y; drawCal(); } });
    $('cal-c').addEventListener('change', function () { var mid = toD(CAL.c, CAL.y, CAL.m, 15); CAL.c = this.value; var r = from(CAL.c, mid); CAL.y = r.y; CAL.m = r.m; drawCal(); });
    $('cal-today').addEventListener('click', function () { calInit(); drawCal(); });
    $('cal-grid').addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('.tm-day'); if (!b) { return; } CAL.sel = +b.getAttribute('data-j'); drawCal(); var d = $('cal-day'); if (d.getBoundingClientRect().top > win.innerHeight) { d.scrollIntoView({ block: 'nearest' }); } });
    $('wc-q').addEventListener('input', filterWorld);
    $('tz-t').addEventListener('input', drawTz); $('tz-a').addEventListener('change', drawTz); $('tz-b').addEventListener('change', drawTz);
    CAL.c = defCal(); calInit();
    if (lang !== 'fa') { ap(lang); } else { relabel(); }
    fromHash(true);
    checkClock();
    setInterval(function () {
      if (cur === 'today') { tickClocks(); if (todayJ() !== lastToday) { drawToday(); } }
      else if (cur === 'world') { tickWorld(); }
    }, 1000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { checkClock(); } });
  }
  if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', boot); } else { boot(); }
}());
