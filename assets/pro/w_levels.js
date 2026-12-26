/* Author: Omid Dabbaghchi Mokri. entekhab.net/market — the words of the automatic levels (levels.js) that came on Dec 26, 2026. */
(function () {
  var S = (window.PRO = window.PRO || {}).STR; if (!S) return;
  Object.assign(S.en, {
    lvx_what: 'Finds the prices where this market has turned at least twice, and counts what price did there afterwards. Closed candles only.',
    lvx_on: '{n} levels are on the chart, from {tf} candles.', lvx_off: 'The levels were taken off the chart.', lvx_none: 'No level was found in the {tf} candles. Try a higher sensitivity.', lvx_few: 'Levels need at least {m} closed {tf} candles; here there are {n}.', lvx_load: 'Reading {tf} candles…', lvx_fail: 'The {tf} candles did not arrive.', lvx_tf: 'This market’s source has no {tf} candles.', lvx_out: '{n} levels, all outside the part of the price you see now.',
    lvx_fewN: 'Under “Levels from” you can choose a timeframe with more candles.', lvx_again: 'Try again',
    lvx_src: 'Levels from', lvx_srcC: 'The chart ({tf})', lvx_srcN: 'Levels of a longer timeframe can be shown on a shorter chart.', lvx_sensN: 'How large a turn has to be before it counts.', lvx_manyN: 'The nearest ones above and below the price.',
    lvx_look: 'How they look on the chart', lvx_lab: 'Label', lvx_l_rec: 'Record', lvx_l_price: 'Price and record', lvx_l_off: 'No label', lvx_len: 'Line', lvx_e_born: 'From where the level was confirmed', lvx_e_full: 'Across the whole chart', lvx_e_short: 'Only at the right side', lvx_w: 'Thickness', lvx_cUp: 'Above the price', lvx_cDn: 'Below the price', lvx_dflt: 'Standard look',
    lvx_h5: 'A level that is on the chart does not move. The list itself can change: when price moves other levels become the nearest, and when you load older candles they are read too (at most the newest {m}).'
  });
  Object.assign(S.fa, {
    lvx_what: 'قیمت‌هایی را پیدا می‌کند که این بازار دست‌کم دو بار همان‌جا برگشته، و می‌شمارد قیمت بعدش آنجا چه کرده است. فقط از کندل‌های بسته‌شده.',
    lvx_on: '{n} سطح از کندل‌های {tf} روی چارت است.', lvx_off: 'سطح‌ها از روی چارت برداشته شدند.', lvx_none: 'در کندل‌های {tf} سطحی پیدا نشد. حساسیت بیشتر را امتحان کنید.', lvx_few: 'برای سطح دست‌کم {m} کندل بسته‌شدهٔ {tf} لازم است؛ اینجا {n} تا هست.', lvx_load: 'در حال خواندن کندل‌های {tf}…', lvx_fail: 'کندل‌های {tf} نرسیدند.', lvx_tf: 'منبع این بازار کندل {tf} ندارد.', lvx_out: '{n} سطح هست، همه بیرون از بخشی از قیمت که الان می‌بینید.',
    lvx_fewN: 'از «سطح‌ها از کجا» می‌شود تایم‌فریمی با کندل بیشتر انتخاب کرد.', lvx_again: 'دوباره امتحان کن',
    lvx_src: 'سطح‌ها از کجا', lvx_srcC: 'همین چارت ({tf})', lvx_srcN: 'سطح‌های تایم‌فریم بزرگ‌تر را می‌شود روی چارت کوچک‌تر دید.', lvx_sensN: 'یک چرخش چقدر بزرگ باشد تا حساب شود.', lvx_manyN: 'نزدیک‌ترین‌ها، بالا و پایین قیمت.',
    lvx_look: 'شکلشان روی چارت', lvx_lab: 'برچسب', lvx_l_rec: 'کارنامه', lvx_l_price: 'قیمت و کارنامه', lvx_l_off: 'بدون برچسب', lvx_len: 'خط', lvx_e_born: 'از جایی که سطح قطعی شد', lvx_e_full: 'سراسر چارت', lvx_e_short: 'فقط سمت راست', lvx_w: 'ضخامت', lvx_cUp: 'بالای قیمت', lvx_cDn: 'زیر قیمت', lvx_dflt: 'شکل پیش‌فرض',
    lvx_h5: 'سطحی که روی چارت است جابه‌جا نمی‌شود. خود فهرست می‌تواند عوض شود: با حرکت قیمت سطح‌های دیگری نزدیک‌تر می‌شوند، و وقتی کندل‌های قدیمی‌تر بار شوند آن‌ها هم خوانده می‌شوند (حداکثر {m} کندل آخر).'
  });
  Object.assign(S.ckb, {
    lvx_what: 'ئەو نرخانە دەدۆزێتەوە کە ئەم بازاڕە لانیکەم دوو جار لێیانەوە گەڕاوەتەوە، و دەژمێرێت نرخ دوای ئەوە لەوێ چی کردووە. تەنها لە مۆمە داخراوەکانەوە.',
    lvx_on: '{n} ئاست لە مۆمەکانی {tf}ەوە لەسەر چارتن.', lvx_off: 'ئاستەکان لەسەر چارت لابران.', lvx_none: 'لە مۆمەکانی {tf}دا ئاستێک نەدۆزرایەوە. هەستیاریی زیاتر تاقی بکەرەوە.', lvx_few: 'بۆ ئاست لانیکەم {m} مۆمی داخراوی {tf} پێویستە؛ لێرە {n} دانە هەیە.', lvx_load: 'مۆمەکانی {tf} دەخوێندرێنەوە…', lvx_fail: 'مۆمەکانی {tf} نەگەیشتن.', lvx_tf: 'سەرچاوەی ئەم بازاڕە مۆمی {tf}ی نییە.', lvx_out: '{n} ئاست هەیە، هەموویان لە دەرەوەی ئەو بەشەی نرخن کە ئێستا دەیبینیت.',
    lvx_fewN: 'لە «ئاستەکان لە کوێوە» دەتوانرێت تایم‌فرەیمێک هەڵبژێردرێت کە مۆمی زیاتری هەبێت.', lvx_again: 'دووبارە هەوڵ بدەوە',
    lvx_src: 'ئاستەکان لە کوێوە', lvx_srcC: 'هەمان چارت ({tf})', lvx_srcN: 'ئاستەکانی تایم‌فرەیمێکی گەورەتر دەکرێت لەسەر چارتێکی بچووکتر ببینرێن.', lvx_sensN: 'وەرچەرخانێک دەبێت چەند گەورە بێت تا بژمێردرێت.', lvx_manyN: 'نزیکترینەکان، لە سەرەوە و خوارەوەی نرخ.',
    lvx_look: 'شێوەیان لەسەر چارت', lvx_lab: 'نیشانە', lvx_l_rec: 'کارنامە', lvx_l_price: 'نرخ و کارنامە', lvx_l_off: 'بێ نیشانە', lvx_len: 'هێڵ', lvx_e_born: 'لەو شوێنەوە کە ئاستەکە یەکلا بووەوە', lvx_e_full: 'بە درێژایی چارت', lvx_e_short: 'تەنها لای ڕاست', lvx_w: 'ئەستووری', lvx_cUp: 'سەرووی نرخ', lvx_cDn: 'ژێر نرخ', lvx_dflt: 'شێوەی بنەڕەتی',
    lvx_h5: 'ئاستێک کە لەسەر چارتە ناجووڵێت. لیستەکە خۆی دەکرێت بگۆڕێت: کاتێک نرخ دەجووڵێت ئاستی تر نزیکتر دەبن، و کاتێک مۆمی کۆنتر باردەکرێن ئەوانیش دەخوێندرێنەوە (زۆرترین {m} مۆمی دوایی).'
  });
  Object.assign(S.ar, {
    lvx_what: 'يجد الأسعار التي انعطف عندها هذا السوق مرتين على الأقل، ويعد ما فعله السعر هناك بعد ذلك. من الشموع المغلقة فقط.',
    lvx_on: 'على الرسم {n} مستويات من شموع {tf}.', lvx_off: 'أُزيلت المستويات من الرسم.', lvx_none: 'لم يُعثر على مستوى في شموع {tf}. جرّب حساسية أعلى.', lvx_few: 'تحتاج المستويات إلى {m} شمعة مغلقة على الأقل من {tf}؛ يوجد هنا {n}.', lvx_load: 'جارٍ قراءة شموع {tf}…', lvx_fail: 'لم تصل شموع {tf}.', lvx_tf: 'مصدر هذا السوق لا يوفر شموع {tf}.', lvx_out: 'يوجد {n} مستويات، كلها خارج الجزء الذي تراه الآن من السعر.',
    lvx_fewN: 'من «مصدر المستويات» يمكن اختيار إطار زمني فيه شموع أكثر.', lvx_again: 'أعد المحاولة',
    lvx_src: 'مصدر المستويات', lvx_srcC: 'هذا الرسم ({tf})', lvx_srcN: 'يمكن عرض مستويات إطار أكبر على رسم أصغر.', lvx_sensN: 'كم يجب أن يكون المنعطف كبيرًا حتى يُحسب.', lvx_manyN: 'الأقرب إلى السعر من فوق ومن تحت.',
    lvx_look: 'شكلها على الرسم', lvx_lab: 'العلامة', lvx_l_rec: 'السجل', lvx_l_price: 'السعر والسجل', lvx_l_off: 'بلا علامة', lvx_len: 'الخط', lvx_e_born: 'من حيث تأكد المستوى', lvx_e_full: 'على عرض الرسم كله', lvx_e_short: 'في الجهة اليمنى فقط', lvx_w: 'السُمك', lvx_cUp: 'فوق السعر', lvx_cDn: 'تحت السعر', lvx_dflt: 'الشكل الافتراضي',
    lvx_h5: 'المستوى الموجود على الرسم لا يتحرك. القائمة نفسها قد تتغير: مع حركة السعر تصبح مستويات أخرى هي الأقرب، وعند تحميل شموع أقدم تُقرأ هي أيضًا (آخر {m} شمعة كحد أقصى).'
  });
})();
