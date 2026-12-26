/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/: automatic support and resistance levels that carry their own
   record (touched, held, broken), the same record for a horizontal line the visitor drew, the way from a position or from
   the levels to the trade plan of /journal/, the entry, stop and target lines of a tested setup when its alert fires (kept
   until its market is opened), and a plan that comes in the address: /market/?s=BTCUSDT&tf=4h&plan=entry,stop,target,target
   The rules and all arithmetic are in levels-core.js (LVC). Off until switched on in Tools; drawn through P.ovHooks, under
   the alert lines. Worked out once per closed candle (and once when older candles load), never on a price tick.
   Kept in this browser: ek_pro_lv (switch and settings), ek_pro_lvt (when each horizontal line was drawn or last moved),
   ek_pro_setups (the lines of fired setups and of plans). In replay only the candles already shown are read. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, K = window.LVC;
  /* every text by hand: [Persian, Sorani Kurdish, English] */
  var W = {
    lr_t: ['سطح‌ها و کارنامه‌شان', 'ئاستەکان و کارنامەکەیان', 'Levels and their record'],
    lr_sw: ['سطح‌های خودکار روی چارت', 'ئاستە خۆکارەکان لەسەر چارت', 'Automatic levels on the chart'],
    lr_rec: ['کارنامه و تنظیم سطح‌ها', 'کارنامە و ڕێکخستنی ئاستەکان', 'Record and settings of the levels'],
    lr_sens: ['حساسیت', 'هەستیاری', 'Sensitivity'], lr_many: ['چند سطح', 'چەند ئاست', 'How many'],
    lr_s_low: ['کم: چرخش‌های بزرگ', 'کەم: وەرچەرخانە گەورەکان', 'Low: big turns only'], lr_s_mid: ['متوسط', 'مامناوەند', 'Medium'], lr_s_high: ['زیاد: چرخش‌های کوچک هم', 'زۆر: وەرچەرخانە بچووکەکانیش', 'High: small turns too'],
    lr_tag: ['{h} از {n} نگه داشت', '{h} لە {n} ڕایگرت', 'held {h} of {n}'], lr_tag0: ['هنوز بی‌برخورد', 'هێشتا بەرکەوتن نییە', 'no touch yet'],
    lr_over: ['این سطح‌ها در این بازار چقدر نگه می‌دارند؟', 'ئەم ئاستانە لەم بازاڕەدا چەند ڕادەگرن؟', 'How often do such levels hold here?'],
    lr_base: ['{m}، {tf}: {n} کندل بسته، از {a} تا {b}. {k} سطح پیدا شد.', '{m}، {tf}: {n} مۆمی داخراو، لە {a} تا {b}. {k} ئاست دۆزرایەوە.', '{m}, {tf}: {n} closed candles, from {a} to {b}. {k} levels found.'],
    lr_real: ['سطح‌های چارت', 'ئاستەکانی چارت', 'The chart’s levels'], lr_rand: ['قیمت‌های تصادفی', 'نرخە هەڕەمەکییەکان', 'Random prices'],
    lr_rr: ['{h} از {n} برخورد · بازهٔ ۹۵٪: {lo} تا {hi}', '{h} لە {n} بەرکەوتن · مەودای ٩٥٪: {lo} تا {hi}', '{h} of {n} touches · 95% range: {lo} to {hi}'],
    lr_rq: ['همان تعداد، {s} بار قرعه · بازهٔ ۹۵٪: {lo} تا {hi}', 'هەمان ژمارە، {s} جار هەڵبژاردن · مەودای ٩٥٪: {lo} تا {hi}', 'the same number, drawn {s} times · 95% range: {lo} to {hi}'],
    lr_v_more: ['در این داده، سطح‌ها بیشتر از قیمت‌های تصادفی نگه داشته‌اند و این فاصله از حد شانس بیرون است.', 'لەم داتایەدا ئاستەکان زیاتر لە نرخە هەڕەمەکییەکان ڕایانگرتووە و ئەم جیاوازییە لە سنووری ڕێکەوت دەرچووە.', 'In this data the levels held more often than random prices, by more than chance explains.'],
    lr_v_same: ['در این داده، سطح‌ها با قیمت‌های تصادفی فرق روشنی ندارند. خودِ سطح اینجا دلیل کافی برای معامله نیست.', 'لەم داتایەدا ئاستەکان جیاوازییەکی ڕوونیان لەگەڵ نرخە هەڕەمەکییەکان نییە. ئاستەکە بە تەنیا لێرە هۆکارێکی بەس نییە بۆ مامەڵە.', 'In this data the levels are not clearly different from random prices. A level alone is not reason enough for a trade here.'],
    lr_v_less: ['در این داده، سطح‌ها کمتر از قیمت‌های تصادفی نگه داشته‌اند: بیشتر شکسته‌اند تا نگه دارند.', 'لەم داتایەدا ئاستەکان کەمتر لە نرخە هەڕەمەکییەکان ڕایانگرتووە و زیاتر شکاون.', 'In this data the levels held less often than random prices: they gave way more easily.'],
    lr_v_few: ['برخوردها هنوز کم‌اند و نمی‌شود نتیجه گرفت. چارت را به عقب بکش تا کندل بیشتری بار شود.', 'بەرکەوتنەکان هێشتا کەمن و ناکرێت ئەنجام وەربگیرێت. چارتەکە بۆ دواوە ڕابکێشە تا مۆمی زیاتر باربکرێت.', 'There are still too few touches to conclude anything. Drag the chart back to load more candles.'],
    lr_v_note: ['سطح‌های نزدیک هم گاهی با یک کندل با هم برخورد می‌کنند، پس بازهٔ واقعی کمی پهن‌تر از این است.', 'ئاستە نزیکەکان هەندێک جار بە یەک مۆم پێکەوە بەر دەکەون، بۆیە مەودای ڕاستەقینە کەمێک فراوانترە.', 'Levels close together are sometimes touched by the same candle, so the true range is a little wider than shown.'],
    lr_list: ['سطح‌های نزدیک قیمت', 'ئاستەکانی نزیک نرخ', 'Levels near the price'], lr_mine: ['خط‌های افقی خودت', 'هێڵە ئاسۆییەکانی خۆت', 'Your own horizontal lines'],
    lr_none: ['در این کندل‌ها سطحی پیدا نشد.', 'لەم مۆمانەدا ئاستێک نەدۆزرایەوە.', 'No level was found in these candles.'], lr_wait: ['کندل کافی نیست یا هنوز بار نشده.', 'مۆمی پێویست نییە یان هێشتا بار نەبووە.', 'Not enough candles, or they are still loading.'],
    lr_res: ['بالای قیمت', 'سەرووی نرخ', 'above the price'], lr_sup: ['زیر قیمت', 'ژێر نرخ', 'below the price'],
    lr_one: ['سطح', 'ئاست', 'Level'], lr_own: ['خط تو', 'هێڵی تۆ', 'Your line'],
    lr_born: ['قیمت دو بار نزدیک همین‌جا برگشت و سطح در {d} قطعی شد. کارنامه فقط کندل‌های بعد از آن را می‌شمارد.', 'نرخ دوو جار نزیک ئێرە گەڕایەوە و ئاستەکە لە {d} یەکلا بووەوە. کارنامەکە تەنیا مۆمەکانی دوای ئەوە دەژمێرێت.', 'Price turned twice near here and the level was confirmed on {d}. The record counts only the candles after that.'],
    lr_touch: ['برخورد', 'بەرکەوتن', 'Touches'], lr_held: ['نگه داشت', 'ڕایگرت', 'Held'], lr_brk: ['شکست', 'شکا', 'Broken'], lr_open: ['هنوز معلوم نیست', 'هێشتا ڕوون نییە', 'Not decided yet'],
    lr_avg: ['واکنش میانگین', 'کاردانەوەی مامناوەند', 'Average reaction'], lr_last: ['آخرین برخورد', 'دوایین بەرکەوتن', 'Last touch'],
    lr_rng: ['سهم نگه‌داشتن {p} است و با این تعداد برخورد، مقدار واقعی می‌تواند از {lo} تا {hi} باشد.', 'بەشی ڕاگرتن {p}ە و بەم ژمارە بەرکەوتنە، بڕی ڕاستەقینە دەکرێت لە {lo} تا {hi} بێت.', 'It held {p} of the time. With this many touches the true share can be anywhere from {lo} to {hi}.'],
    lr_since: ['از وقتی کشیدی ({d})', 'لەوەتەی کێشاوتە ({d})', 'Since you drew it ({d})'], lr_seen: ['از {d}، اولین باری که این خط اینجا شمرده شد', 'لە {d}ەوە، یەکەم جار کە ئەم هێڵە لێرە ژمێردرا', 'Since {d}, the first time this line was counted here'],
    lr_back: ['نگاه به گذشته: پیش از کشیدن خط', 'سەیرکردنی ڕابردوو: پێش کێشانی هێڵەکە', 'Looking back: before the line was drawn'],
    lr_backn: ['این بخش آزمون خط نیست. خط را با دیدن همین کندل‌ها کشیده‌ای، پس طبیعی است که با آن‌ها جور باشد.', 'ئەم بەشە تاقیکردنەوەی هێڵەکە نییە. هێڵەکەت بە بینینی هەر ئەم مۆمانە کێشاوە، بۆیە ئاساییە لەگەڵیان بگونجێت.', 'This part does not test the line. You drew it while looking at these candles, so it is natural that it fits them.'],
    lr_mv: ['اگر خط را جابه‌جا کنی، شمارش از نو شروع می‌شود.', 'ئەگەر هێڵەکە بجووڵێنیت، ژماردن لە نوێوە دەست پێ دەکات.', 'Moving the line starts the count again.'],
    lr_ev: ['برخوردهای آخر', 'دوایین بەرکەوتنەکان', 'Latest touches'], lr_fa: ['از بالا', 'لە سەرەوە', 'from above'], lr_fb: ['از پایین', 'لە خوارەوە', 'from below'],
    lr_how: ['چطور شمرده می‌شود؟', 'چۆن دەژمێردرێت؟', 'How is it counted?'],
    lr_h1: ['سطح جایی است که دو چرخش قیمت (سقف یا کف کوتاه) نزدیک هم افتاده باشند: فاصله حداکثر {b} برابر ATR(14). چرخش وقتی قطعی است که {k} کندل بعد از آن بسته شده باشد. قیمت سطح دیگر عوض نمی‌شود.', 'ئاست ئەو شوێنەیە کە دوو وەرچەرخانی نرخ (لوتکە یان بنی کورت) نزیک یەک کەوتبن: دووری زۆرینە {b} هێندەی ATR(14). وەرچەرخان کاتێک یەکلا دەبێتەوە کە {k} مۆم دوای ئەو داخرابن. نرخی ئاستەکە ئیتر ناگۆڕێت.', 'A level is where two turns of the price (a short-term top or bottom) fell close together: at most {b} × ATR(14) apart. A turn is certain only after {k} more candles have closed. The level’s price never changes after that.'],
    lr_h2: ['برخورد: قیمت دور از سطح بسته شده و به فاصلهٔ {z} برابر ATR برمی‌گردد. نگه داشت: {x} برابر ATR از سطح دور شد، پیش از آنکه کندلی {y} برابر ATR آن‌طرف‌تر بسته شود. شکست: برعکس همین.', 'بەرکەوتن: نرخ دوور لە ئاستەکە داخراوە و دەگەڕێتەوە بۆ دووریی {z} هێندەی ATR. ڕایگرت: {x} هێندەی ATR لە ئاستەکە دوور کەوتەوە پێش ئەوەی مۆمێک {y} هێندەی ATR لەو بەرەوە دابخرێت. شکا: پێچەوانەی ئەمە.', 'Touch: price has closed away from the level and comes back within {z} × ATR of it. Held: it moved {x} × ATR away again before a candle closed {y} × ATR beyond. Broken: the other way round.'],
    lr_h3: ['واکنش: دورترین فاصله از سطح در {l} کندل بعد از برخورد. قیمت تصادفی: برای هر سطح، قیمتی از بین کف و سقف {w} کندل پیش از آن، با همان شمارش.', 'کاردانەوە: دوورترین مەودا لە ئاستەکە لە {l} مۆمی دوای بەرکەوتن. نرخی هەڕەمەکی: بۆ هەر ئاستێک، نرخێک لە نێوان نزمترین و بەرزترینی {w} مۆمی پێشوو، بە هەمان ژماردن.', 'Reaction: the furthest price got from the level in the {l} candles after the touch. Random price: for each level, one drawn between the low and the high of the {w} candles before it, counted the same way.'],
    lr_h4: ['سطح‌های روی چارت فقط بر اساس نزدیکی به قیمت انتخاب می‌شوند، نه کارنامهٔ بهتر. گذشته قول آینده نیست.', 'ئاستەکانی سەر چارت تەنیا بەپێی نزیکی لە نرخ هەڵدەبژێردرێن، نەک کارنامەی باشتر. ڕابردوو بەڵێنی داهاتوو نییە.', 'The levels on the chart are chosen only by how near they are to the price, not by a better record. The past is no promise.'],
    lr_all: ['همهٔ سطح‌ها', 'هەموو ئاستەکان', 'All levels'], lr_alert: ['هشدار روی این قیمت', 'ئاگادارکەرەوە لەسەر ئەم نرخە', 'Alert at this price'],
    lr_use: ['برای پلن استفاده کن:', 'بۆ پلان بەکاری بهێنە:', 'Use it in a plan as:'], lr_e: ['ورود', 'چوونەژوورەوە', 'Entry'], lr_sl: ['حد ضرر', 'سنووری زیان', 'Stop'], lr_tp: ['هدف', 'ئامانج', 'Target'],
    lr_pick: ['پلن از روی سطح‌ها', 'پلان لە ئاستەکانەوە', 'Plan from the levels'], lr_pickn: ['ورود و حد ضرر را از بین سطح‌ها انتخاب کن.', 'چوونەژوورەوە و سنووری زیان لە ئاستەکان هەڵبژێرە.', 'Choose an entry and a stop from the levels.'],
    lr_pickb: ['هدف باید آن‌طرفِ ورود نسبت به حد ضرر باشد.', 'ئامانج دەبێت لە لای بەرامبەری سنووری زیان بێت.', 'The target has to be on the other side of the entry from the stop.'],
    lr_send: ['ببر به پلن معامله', 'بیبە بۆ پلانی مامەڵە', 'Send to the trade plan'], lr_clear: ['پاک کن', 'پاکی بکەوە', 'Clear'], lr_bad: ['این پلن کامل نیست: ورود، حد ضرر و جهتشان را ببین.', 'ئەم پلانە تەواو نییە: چوونەژوورەوە و سنووری زیان و ئاراستەیان ببینە.', 'This plan is not complete: check the entry, the stop and their direction.'],
    lr_setup: ['ستاپ آزموده‌شده: هشدارش فعال شد', 'سێتەپی تاقیکراوە: ئاگادارکەرەوەکەی کار کرد', 'Tested setup: its alert fired'], lr_fired: ['قیمت لحظهٔ هشدار، {d}', 'نرخی کاتی ئاگادارکەرەوە، {d}', 'price when it fired, {d}'],
    lr_test: ['کارنامهٔ آزمون', 'کارنامەی تاقیکردنەوە', 'Record of the test'], lr_testn: ['این نتیجهٔ آزمون روی گذشته است، نه پیش‌بینی این معامله.', 'ئەمە ئەنجامی تاقیکردنەوەیە لەسەر ڕابردوو، نەک پێشبینیی ئەم مامەڵەیە.', 'This is the result of a test on the past, not a forecast of this trade.'],
    lr_rm: ['این خط‌ها را از چارت بردار', 'ئەم هێڵانە لە چارت لاببە', 'Take these lines off the chart'], lr_rmd: ['خط‌ها برداشته شد', 'هێڵەکان لابران', 'The lines were taken off'],
    lr_plan: ['پلن معامله روی چارت', 'پلانی مامەڵە لەسەر چارت', 'Trade plan on the chart'],
    lr_pon: ['خط‌های پلن روی چارت است. برای دیدن یا برداشتنش روی برچسبش بزن.', 'هێڵەکانی پلانەکە لەسەر چارتن. بۆ بینین یان لابردنیان پەنجە بە نیشانەکەیاندا بنێ.', 'The plan’s lines are on the chart. Press a label to see them or take them off.'],
    lr_pbad: ['عددهای این پلن درست نیست و چیزی کشیده نشد.', 'ژمارەکانی ئەم پلانە دروست نین و هیچ نەکێشرا.', 'The numbers of this plan are not right, so nothing was drawn.'],
    lr_nosym: ['این بازار در فهرست این صفحه نیست.', 'ئەم بازاڕە لە لیستی ئەم پەڕەیەدا نییە.', 'This market is not in this page’s list.'],
    lr_cov: ['این صفحه الان {n} بازار دارد. سطح‌ها روی هر کدام که کندل کافی داشته باشد کار می‌کند.', 'ئەم پەڕەیە ئێستا {n} بازاڕی هەیە. ئاستەکان لەسەر هەر کامیان کە مۆمی پێویستی هەبێت کار دەکەن.', 'This page has {n} markets right now. The levels work on every one that has enough candles.'],
    lr_atr: ['{v} برابر ATR', '{v} هێندەی ATR', '{v} × ATR']
  };
  /* the workspace speaks a fourth language by hand, Arabic; the others fall back to English until the pipeline translates them */
  var AR = {
    lr_t: 'المستويات وسجلها', lr_sw: 'مستويات تلقائية على الرسم', lr_rec: 'سجل المستويات وإعداداتها', lr_sens: 'الحساسية', lr_many: 'كم مستوى',
    lr_s_low: 'منخفضة: المنعطفات الكبيرة فقط', lr_s_mid: 'متوسطة', lr_s_high: 'عالية: المنعطفات الصغيرة أيضًا', lr_tag: 'صمد {h} من {n}', lr_tag0: 'لا ملامسة بعد',
    lr_over: 'كم مرة تصمد هذه المستويات هنا؟', lr_base: '{m}، {tf}: {n} شمعة مغلقة، من {a} إلى {b}. عدد المستويات: {k}.', lr_real: 'مستويات الرسم', lr_rand: 'أسعار عشوائية',
    lr_rr: '{h} من {n} ملامسة · نطاق 95٪: {lo} إلى {hi}', lr_rq: 'العدد نفسه، سُحب {s} مرات · نطاق 95٪: {lo} إلى {hi}',
    lr_v_more: 'في هذه البيانات صمدت المستويات أكثر من الأسعار العشوائية، بفارق لا تفسره الصدفة.', lr_v_same: 'في هذه البيانات لا فرق واضحًا بين المستويات والأسعار العشوائية. المستوى وحده ليس سببًا كافيًا لصفقة هنا.',
    lr_v_less: 'في هذه البيانات صمدت المستويات أقل من الأسعار العشوائية: كُسرت بسهولة أكبر.', lr_v_few: 'الملامسات ما زالت قليلة ولا تكفي للاستنتاج. اسحب الرسم إلى الخلف لتحميل شموع أكثر.',
    lr_v_note: 'المستويات المتقاربة تلامسها أحيانًا الشمعة نفسها، لذلك النطاق الحقيقي أوسع قليلًا مما يظهر.', lr_list: 'المستويات القريبة من السعر', lr_mine: 'خطوطك الأفقية', lr_none: 'لم يُعثر على مستوى في هذه الشموع.', lr_wait: 'الشموع غير كافية أو ما زالت تُحمّل.',
    lr_res: 'فوق السعر', lr_sup: 'تحت السعر', lr_one: 'مستوى', lr_own: 'خطك', lr_born: 'انعطف السعر مرتين قرب هذا المكان وتأكد المستوى في {d}. السجل يعد الشموع التي بعده فقط.',
    lr_touch: 'ملامسات', lr_held: 'صمد', lr_brk: 'كُسر', lr_open: 'لم يُحسم بعد', lr_avg: 'متوسط رد الفعل', lr_last: 'آخر ملامسة', lr_rng: 'صمد {p} من المرات. مع هذا العدد من الملامسات قد تكون النسبة الحقيقية بين {lo} و{hi}.',
    lr_since: 'منذ أن رسمته ({d})', lr_seen: 'منذ {d}، أول مرة عُدّ فيها هذا الخط هنا', lr_back: 'نظرة إلى الماضي: قبل رسم الخط', lr_backn: 'هذا الجزء لا يختبر الخط. رسمته وأنت ترى هذه الشموع، فمن الطبيعي أن يناسبها.', lr_mv: 'تحريك الخط يبدأ العد من جديد.',
    lr_ev: 'آخر الملامسات', lr_fa: 'من فوق', lr_fb: 'من تحت', lr_how: 'كيف يُحسب ذلك؟',
    lr_h1: 'المستوى مكان تقارب فيه منعطفان للسعر (قمة أو قاع قصير): المسافة {b} × ATR(14) على الأكثر. لا يتأكد المنعطف إلا بعد إغلاق {k} شموع أخرى. سعر المستوى لا يتغير بعد ذلك.',
    lr_h2: 'الملامسة: أغلق السعر بعيدًا عن المستوى ثم عاد إلى مسافة {z} × ATR منه. صمد: ابتعد {x} × ATR قبل أن تغلق شمعة {y} × ATR خلفه. كُسر: العكس.',
    lr_h3: 'رد الفعل: أبعد مسافة عن المستوى في {l} شموع بعد الملامسة. السعر العشوائي: لكل مستوى سعر يُسحب بين أدنى وأعلى {w} شمعة قبله، ويُعد بالطريقة نفسها.',
    lr_h4: 'تُختار مستويات الرسم بحسب قربها من السعر فقط، لا بحسب سجل أفضل. الماضي ليس وعدًا.', lr_all: 'كل المستويات', lr_alert: 'تنبيه عند هذا السعر', lr_use: 'استخدمه في الخطة:', lr_e: 'الدخول', lr_sl: 'وقف الخسارة', lr_tp: 'الهدف',
    lr_pick: 'خطة من المستويات', lr_pickn: 'اختر الدخول ووقف الخسارة من المستويات.', lr_pickb: 'يجب أن يكون الهدف في الجهة الأخرى من الدخول مقابل الوقف.', lr_send: 'أرسل إلى خطة الصفقة', lr_clear: 'مسح', lr_bad: 'الخطة غير مكتملة: راجع الدخول والوقف واتجاههما.',
    lr_setup: 'إعداد مختبَر: انطلق تنبيهه', lr_fired: 'السعر عند التنبيه، {d}', lr_test: 'سجل الاختبار', lr_testn: 'هذه نتيجة اختبار على الماضي، وليست توقعًا لهذه الصفقة.', lr_rm: 'أزل هذه الخطوط من الرسم', lr_rmd: 'أُزيلت الخطوط',
    lr_plan: 'خطة الصفقة على الرسم', lr_pon: 'خطوط الخطة على الرسم. اضغط على علامتها لرؤيتها أو إزالتها.', lr_pbad: 'أرقام هذه الخطة غير صحيحة فلم يُرسم شيء.', lr_nosym: 'هذا السوق ليس في قائمة هذه الصفحة.', lr_cov: 'في هذه الصفحة الآن {n} سوقًا. تعمل المستويات على كل سوق له شموع كافية.', lr_atr: '{v} × ATR'
  };
  /* texts join the workspace's own dictionary, so its language switch applies */
  var STR = P.STR = P.STR || {};
  ['fa', 'ckb', 'en', 'ar'].forEach(function (l, i) { STR[l] = STR[l] || {}; Object.keys(W).forEach(function (k) { STR[l][k] = i < 3 ? W[k][i] : AR[k]; }); });

  if (typeof document === 'undefined' || !K || !P.app) return;
  var A = P.app, T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store;

  /* ---------------------------------------------------------------- what is kept, read back field by field */
  var MANY = [4, 6, 8, 12], KEY = 'ek_pro_lv', KT = 'ek_pro_lvt', KS = 'ek_pro_setups', SMAX = 24, SONE = 3;
  function num(v) { v = v == null || v === '' ? NaN : +v; return isFinite(v) ? v : null; }
  var SRC = ['chart', '15m', '1h', '4h', '1d', '1w'], LAB = ['rec', 'price', 'off'], LEN = ['born', 'full', 'short'], COL = { up: '#ef4444', dn: '#22c55e' };
  function readCfg() {
    var o = S.get(KEY, null); o = o && typeof o === 'object' ? o : {}; function one(L, v) { return L.indexOf(v) >= 0 ? v : L[0]; } function hex(v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; }
    return { on: o.on === true, s: Object.prototype.hasOwnProperty.call(K.SENS, o.s) ? o.s : 'mid', n: MANY.indexOf(o.n) >= 0 ? o.n : 6, src: one(SRC, o.src), lab: one(LAB, o.lab), len: one(LEN, o.len), w: one([1, 2, 3], o.w), up: hex(o.up, COL.up), dn: hex(o.dn, COL.dn) };
  }
  function readT() {
    var o = S.get(KT, null), r = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return r;
    Object.keys(o).slice(0, 300).forEach(function (k) { var x = o[k]; if (k.length < 80 && Array.isArray(x) && x[0] > 0 && x[1] > 0 && isFinite(x[0]) && isFinite(x[1])) r[k] = [+x[0], +x[1], x[2] ? 1 : 0]; }); return r;
  }
  function readS() {
    var a = S.get(KS, []); return (Array.isArray(a) ? a : []).filter(function (x) { return x && typeof x === 'object' && typeof x.id === 'string' && x.id.length <= 40 && A.SYM_RE.test(x.sym || '') && (x.side === 'long' || x.side === 'short' || (x.k === 'plan' && x.side === '')) && num(x.e) > 0 && (x.sl == null || num(x.sl) > 0) && num(x.t) > 0; }).slice(0, SMAX)
      .map(function (x) { var o = { id: x.id, aid: String(x.aid || '').slice(0, 40), sym: x.sym, tf: tfOf(x.tf), side: x.side, e: +x.e, sl: x.sl == null ? null : +x.sl, tp: num(x.tp) > 0 ? +x.tp : null, t: +x.t, m: typeof x.m === 'string' ? x.m.slice(0, 600) : '' }; if (x.k === 'plan') { o.k = 'plan'; o.tps = (Array.isArray(x.tps) ? x.tps : []).filter(function (v) { return num(v) > 0; }).slice(0, K.PLAN_TP).map(Number); } return o; });
  }
  function tfOf(v) { return typeof v === 'string' && /^\d{1,3}[a-zA-Z]$/.test(v) ? v : ''; }
  /* newest first; at most SMAX in all and SONE for one market and timeframe, the oldest go */
  function addS(s) { var n = 0; SU = [s].concat(SU).filter(function (x) { return x.sym !== s.sym || x.tf !== s.tf || x.k !== s.k || ++n <= SONE; }).slice(0, SMAX); saveS(); redraw(); return s; }
  var CF = readCfg(), LT = readT(), SU = readS(), PK = null;          /* PK: the plan being put together from levels {sym, e, sl, tp} */
  function saveCfg() { S.set(KEY, CF); }
  function saveT() { var k = Object.keys(LT); if (k.length > 200) k.sort(function (a, b) { return LT[a][0] - LT[b][0]; }).slice(0, k.length - 200).forEach(function (x) { delete LT[x]; }); S.set(KT, LT); }
  function saveS() { S.set(KS, SU.length ? SU : null); }
  function redraw() { A.cells().forEach(function (c) { if (c.ovl) c.ovl.update(); }); }

  /* ---------------------------------------------------------------- figures and sentences */
  function D(x) { return A.loc(String(x)); }
  function TF(x) { return A.tfLabel ? A.tfLabel(x) : x; }
  function pct(p, d) { return D((p * 100).toFixed(d == null ? 1 : d)) + (/^(fa|ckb|ar)$/.test(A.LANG()) ? '٪' : '%'); }
  function px(cell, p) { return D(cell.fmt(p)); }
  function when(cell, t) { return D(A.fmtD(t, 'date') + (cell.tfSec() < 86400 ? ' ' + A.fmtT(t, 'hm') : '')); }
  function bdi(x) { return '<bdi dir="ltr">' + esc(x) + '</bdi>'; }
  /* a sentence with its figures: the text is escaped, then each {name} takes its (escaped) value in its own direction */
  function say(k, a) { return esc(T(k)).replace(/\{(\w+)\}/g, function (m, n) { return a && a[n] != null ? '<bdi>' + esc(a[n]) + '</bdi>' : ''; }); }

  /* ---------------------------------------------------------------- the levels of one chart, once per closed candle */
  function endOf(t, sec, tf) { var M = P.mtfCalc, m = /^(\d+)M$/.exec(tf || ''); return m && M && M.closeOf ? M.closeOf(t, sec, +m[1]) : t + sec; }      /* a month ends on the first of the next one, not after 30 days */
  function closedN(cell) {
    var B = cell.bars, n = B ? B.length : 0, R = cell.replay; if (!n) return 0;
    if (R) return Math.min(n, R.i + (R.sub && R.k >= 0 ? 0 : 1));
    return endOf(B[n - 1].t, cell.tfSec(), cell.cfg.tf) <= Date.now() / 1000 ? n : n - 1;
  }
  /* the candles the levels are read from: the chart's own, or those of the timeframe chosen in the settings. Another
     timeframe's candles are asked for once and again when its next candle has closed. st: ok | load | few | fail | tf */
  var EXT = {}, MIN = 60;
  function srcTf(cell) { return CF.src === 'chart' ? cell.cfg.tf : CF.src; }
  function source(cell) {
    var tf = srcTf(cell), n = closedN(cell);
    if (tf === cell.cfg.tf) return { tf: tf, B: cell.bars, n: n, st: n >= MIN ? 'ok' : cell.bars && cell.bars.length ? 'few' : 'load' };
    if (!P._mtf || !P._mtf.read) return { tf: tf, B: [], n: 0, st: 'load' };
    var k = cell.cfg.sym + '|' + tf, e = EXT[k], sec = P.parseTF(tf).sec, now = Date.now();
    if (!e || (!e.p && now > e.until)) {
      e = EXT[k] = { B: e ? e.B : null, st: e && e.B ? 'ok' : 'load', until: 0, p: 1 };
      P._mtf.read(cell.cfg.sym, tf).then(function (B) { e.B = B; e.st = 'ok'; e.until = Math.min(now + 36e5, (Math.floor(now / 1000 / sec) + 1) * sec * 1000 + 4000); }, function (x) { if (!e.B) e.st = x && x.message === 'tf' ? 'tf' : 'fail'; e.until = now + 60000; }).then(function () { e.p = 0; redraw(); if (e.on) { var f = e.on; e.on = null; f(); } });
    }
    var B = e.B || [], m = B.length; if (cell.replay && n) { var end = endOf(cell.bars[n - 1].t, cell.tfSec(), cell.cfg.tf); while (m && endOf(B[m - 1].t, sec, tf) > end) m--; }
    return { tf: tf, B: B, n: m, e: e, st: !e.B ? e.st : m >= MIN ? 'ok' : 'few' };
  }
  function keyOf(cell, q) { return cell.cfg.sym + '|' + q.tf + '|' + CF.s + '|' + q.n + '|' + q.B[0].t + '|' + q.B[q.n - 1].t; }
  function same(a, b) { return a.split('|').slice(0, 3).join('|') === b.split('|').slice(0, 3).join('|'); }
  function pick(cell, r) { var n = closedN(cell), pr = n ? cell.bars[n - 1].c : r.C.c[r.n - 1]; if (r.many !== CF.n || r.price !== pr) { r.price = pr; r.many = CF.n; r.show = K.near(r.levels, pr, CF.n); } return r; }
  function calc(cell) {
    var q = source(cell); if (q.st !== 'ok') { if (!q.B.length || q.st === 'few') cell._lr = null; return null; }
    var k = keyOf(cell, q); if (cell._lr && cell._lr.k === k) return pick(cell, cell._lr);
    var r = K.run(q.B.slice(Math.max(0, q.n - K.MAX), q.n), { n: K.SENS[CF.s] }); r.k = k; r.tf = q.tf; r.lines = {}; r.slot = {}; return (cell._lr = pick(cell, r));
  }
  /* what the chart shows now; asks for the sum outside the drawing frame when a candle has closed */
  function ready(cell) {
    var q = source(cell); if (q.st !== 'ok') return null; var k = keyOf(cell, q);
    if (cell._lr && cell._lr.k === k) return pick(cell, cell._lr);
    if (!cell._lrT) cell._lrT = setTimeout(function () { cell._lrT = 0; if (cell.bars && cell.bars.length) { calc(cell); if (cell.ovl) cell.ovl.update(); } }, 0);
    return cell._lr && same(cell._lr.k, k) ? cell._lr : null;      /* the last picture stays until the new one is ready */
  }
  /* one sentence on what the switch has done here, or on why there is nothing to see */
  function status(cell, r) {
    var q = source(cell), tf = '\u2066' + TF(q.tf) + '\u2069';
    if (q.st === 'load') return T('lvx_load', { tf: tf }); if (q.st === 'tf') return T('lvx_tf', { tf: tf }); if (q.st === 'fail') return T('lvx_fail', { tf: tf });
    if (q.st === 'few') return T('lvx_few', { tf: tf, n: D(q.n), m: D(MIN) }); r = r || calc(cell); return r && r.levels.length ? T('lvx_on', { n: D(r.show.length), tf: tf }) : T('lvx_none', { tf: tf });
  }

  /* ---- the visitor's own horizontal lines: when each was drawn. A line first met here (drawn before this existed, or on
     another device) is counted from now, and says so; a moved line starts again */
  function stamp(sym, d, drawn) {
    var p = K.flat(d); if (p == null || !d.id) return null; var k = sym + '|' + d.id, x = LT[k];
    if (!x || Math.abs(x[1] - p) > 1e-9 * p) { x = LT[k] = [Date.now(), p, !x && !drawn ? 1 : 0]; saveT(); } return x;
  }
  function mine(cell) {
    if (cell.replay) return []; var sym = cell.cfg.sym;
    return (A.DRAW()[sym] || []).filter(function (d) { return d && !d.hd && K.flat(d) != null; }).slice(0, 40).map(function (d) { return { d: d, p: K.flat(d), at: stamp(sym, d) }; });
  }
  function lineRec(r, m) { var k = m.d.id + '|' + m.p + '|' + m.at[0]; return r.lines[k] || (r.lines[k] = K.line(r.C, m.p, m.at[0] / 1000)); }
  A.on('drawadd', function (sym, d) { stamp(sym, d, 1); }); A.on('drawmove', function (sym, d) { stamp(sym, d, 1); });

  /* ---------------------------------------------------------------- on the chart */
  function tag(r) { return r.done ? T('lr_tag', { h: D(r.held), n: D(r.done) }) : T(r.touches ? 'lr_open' : 'lr_tag0'); }
  function xOf(cell, t) { var Q = cell.disp, ts = cell.chart.timeScale(), lg = Q && Q.length && P.t2l ? P.t2l(Q, t, cell.tfSec()) : null; if (lg == null || !isFinite(lg)) return null; return ts.logicalToCoordinate(Math.round(lg)); }
  function aims(s) { var L = s.k === 'plan' ? s.tps : s.tp ? [s.tp] : []; return L.map(function (p, i) { return [p, T('lr_tp') + (L.length > 1 ? ' ' + D(i + 1) : '')]; }); }      /* its targets: [price, name] */
  /* what a label may not cover, in the pane's own pixels: the legend, the indicators' tables, the panels on the chart */
  function blocks(cell) {
    var c = cell._lrR, now = Date.now(); if (c && now - c.t < 500) return c.a; var ch = $('.pm-chart', cell.el), a = [], lw = 0; try { lw = cell.chart.priceScale('left').width() || 0; } catch (e) { }
    if (ch) { var o = ch.getBoundingClientRect(); $$('.pm-ptb,.pm-macro,.pm-odhud,.pm-plan,.pm-leg>*', cell.el).forEach(function (x) { var b = x.getBoundingClientRect(); if (b.width && b.height) a.push([b.left - o.left - lw - 4, b.top - o.top - 2, b.right - o.left - lw + 4, b.bottom - o.top + 2]); }); }
    cell._lrR = { t: now, a: a }; return a;
  }
  /* is this place free of candles? The candles under it are found by their number, so only those few are looked at */
  function clear(cell, x, y, w, hh) {
    var ts = cell.chart.timeScale(), Q = cell.disp || [], i, u, v, a, b; if (!ts.coordinateToLogical) return true; a = ts.coordinateToLogical(x - 3); b = ts.coordinateToLogical(x + w + 3); if (a == null || b == null) return true;
    for (i = Math.max(0, Math.floor(a)); i <= Math.min(Q.length - 1, Math.ceil(b)); i++) { if (!(Q[i].h > 0)) continue; u = cell.main.priceToCoordinate(Q[i].h); v = cell.main.priceToCoordinate(Q[i].l); if (u != null && v != null && Math.min(u, v) < y + hh + 2 && Math.max(u, v) > y - 2) return false; } return true;
  }
  function rgba(c, a) { return 'rgba(' + parseInt(c.slice(1, 3), 16) + ',' + parseInt(c.slice(3, 5), 16) + ',' + parseInt(c.slice(5, 7), 16) + ',' + a + ')'; }
  function paint(ctx, W0, H, cell) {
    cell._lrH = []; if (cell.blind || !cell.main) return; if (!cell.bars || !cell.bars.length) return;
    var used = [], rtl = A.RTL(), hits = cell._lrH, bad = CF.on ? blocks(cell) : [];
    function box0(txt, x, yy, w, col) { ctx.setLineDash([]); ctx.fillStyle = 'rgba(16,17,20,.92)'; ctx.fillRect(x, yy - 9, w, 18); ctx.fillStyle = col; ctx.fillRect(x, yy - 9, 2, 18); ctx.fillStyle = '#f1f1ea'; ctx.fillText(txt, x + 7, yy + 0.5); used.push([yy, x, x + w]); return { x: x, y: yy, w: w }; }
    function font(txt) { ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; return ctx.measureText(txt).width + 12; }
    /* a plan's or a setup's label: at the left, above its line, never dropped */
    function pill(txt, y, col) { var w = font(txt), yy = y - 10; if (yy < 9) yy = y + 11; return box0(txt, 8, yy, w, col); }
    /* a level's label sits on its own line, as far right as there is room for it beside the candles, the tables and the
       other labels; when the line has no free place it goes without one (the line itself still opens the record) */
    function label(txt, y, x0, col, id, r) {
      var w = font(txt), yy = Math.max(10, Math.min(H - 10, y)), n = Math.max(1, Math.floor((W0 - 8 - Math.max(0, x0)) / (w + 8))), was = r.slot[id], i, L = []; if (was != null && was < n) L.push(was); for (i = 0; i < n; i++) if (i !== was) L.push(i);
      for (i = 0; i < L.length; i++) {
        var x = W0 - 8 - w - L[i] * (w + 8); if (used.some(function (u) { return Math.abs(u[0] - yy) < 19 && x < u[2] + 4 && x + w > u[1] - 4; }) || bad.some(function (b) { return x < b[2] && x + w > b[0] && yy - 9 < b[3] && yy + 9 > b[1]; }) || !clear(cell, x, yy - 9, w, 18)) continue;
        r.slot[id] = L[i]; return box0(txt, x, yy, w, col);
      } return null;
    }
    function line(y, x, col, w, dash) { ctx.setLineDash(dash || []); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); var q = Math.round(y) + (w % 2 ? 0.5 : 0); ctx.moveTo(x, q); ctx.lineTo(W0, q); ctx.stroke(); }
    ctx.save();
    /* fired setups first: they matter most, so their labels are never dropped */
    if (!cell.replay) SU.forEach(function (s) {
      if (s.sym !== cell.cfg.sym) return; var x0 = s.k === 'plan' ? 0 : xOf(cell, s.t / 1000); x0 = x0 == null || x0 < 0 ? 0 : x0; if (x0 > W0) return;
      [['e', s.e, '#e5e7eb', T('lr_e')], ['sl', s.sl, '#ef4444', T('lr_sl')]].concat(aims(s).map(function (q) { return ['tp', q[0], '#22c55e', q[1]]; })).forEach(function (q) {
        if (!(q[1] > 0)) return; var y = cell.main.priceToCoordinate(q[1]); if (y == null || y < 0 || y > H) return;
        line(y, x0, q[2], 1.5, q[0] === 'e' ? [] : [6, 4]); var b = pill(q[3] + ' ' + px(cell, q[1]), y, q[2]); hits.push({ y: y, x: x0, b: b, open: function () { setupBox(cell, s.id); } });
      });
    });
    var r = CF.on ? ready(cell) : null, seen = 0;
    if (r) {
      function text(p, q) { return (CF.lab === 'price' ? '\u2066' + px(cell, p) + '\u2069 · ' : '') + tag(q); }
      if (CF.lab !== 'off') mine(cell).forEach(function (m) { var y = cell.main.priceToCoordinate(m.p); if (y == null || y < 0 || y > H) return; var b = label(T('lr_own') + ' · ' + tag(lineRec(r, m).now), y, 0, '#38bdf8', m.d.id, r); if (b) hits.push({ y: y, x: null, b: b, open: function () { lineBox(cell, m.d.id); } }); });
      var L = r.show.slice().sort(function (a, b) { return Math.abs(a.p - r.price) - Math.abs(b.p - r.price); }).map(function (v) {
        var y = cell.main.priceToCoordinate(v.p); if (y == null || y < 0 || y > H) return null; seen++; var col = v.p >= r.price ? CF.up : CF.dn, x = CF.len === 'full' ? 0 : CF.len === 'short' ? W0 * 0.75 : xOf(cell, v.t); x = x == null || x < 0 ? 0 : Math.min(x, W0 - 4);
        line(y, x, rgba(col, 0.8), CF.w); return { v: v, y: y, x: x, col: col };
      });
      L.forEach(function (q) { if (!q) return; var b = CF.lab === 'off' ? null : label(text(q.v.p, q.v.r), q.y, CF.len === 'short' ? 0 : q.x, q.col, q.v.t + '|' + q.v.p, r); hits.push({ y: q.y, x: q.x, b: b, open: function () { levelBox(cell, q.v); } }); });
    }
    /* switched on and nothing to see: the chart itself says why */
    if (CF.on && !seen && (!r || !r.show.length || CF.lab !== 'off')) { var why = r && r.show.length ? T('lvx_out', { n: D(r.show.length) }) : !r && source(cell).st === 'ok' ? '' : status(cell, r); if (why) { var bw = font(why), b0 = box0(why, 8, H - 40, bw, '#f7931a'); hits.push({ y: -99, x: null, b: b0, open: function () { P.levels(cell); } }); } }
    ctx.restore();
  }
  (P.ovHooks = P.ovHooks || []).push(paint);
  /* a press on a label (a finger's 40 px around it) or on a level's line; a drawing under the pointer keeps its own click */
  function hitAt(cell, x, y) {
    var best = null, bd = 1e9; (cell._lrH || []).forEach(function (q) {
      var b = q.b, d = b && x >= b.x - 6 && x <= b.x + b.w + 6 && Math.abs(y - b.y) <= 20 ? Math.abs(y - b.y) : q.x != null && x >= q.x && Math.abs(y - q.y) <= 4 ? 21 + Math.abs(y - q.y) : null; if (d != null && d < bd) { bd = d; best = q; }
    }); return best;
  }
  A.on('click', function (cell, p) {
    if (!p || !p.point || p.paneIndex > 0 || !cell || cell.picking) return; var dr = cell.drawer, q = hitAt(cell, p.point.x, p.point.y); if (!q) return;
    try { if (dr && (dr.tool || (dr.hit && dr.hit(p.point.x, p.point.y, 1)))) return; } catch (e) { }
    q.open();
  });

  /* ---------------------------------------------------------------- the windows */
  var CSS = '.pm-lr{display:flex;flex-direction:column;gap:12px;font-size:13px;line-height:1.7}.pm-lr p{margin:0}.pm-lr h4{margin:0 0 6px;font-size:13.5px}.pm-lr .pm-btn{min-height:40px}' +
    '.pm-lrs{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;font-weight:600}.pm-lrs input{width:20px;height:20px;accent-color:var(--acc);flex:none}.pm-lrf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:start}.pm-lrf label{min-width:0}.pm-lrf select.pm-in{font-size:13px;min-height:36px;width:100%;padding-block:6px}.pm-lrf span{font-size:12px;color:var(--mute)}.pm-lrf small{display:block;line-height:1.5;margin-top:3px;font-size:11px!important}.pm-lrp .c{display:inline-flex;align-items:center;gap:7px;margin-inline-end:10px;font-size:12.5px}.pm-lrp .c input{width:34px;height:26px;padding:2px;border:1px solid var(--line);border-radius:7px;background:none;cursor:pointer}@media (max-width:600px){.pm-lrf{grid-template-columns:1fr}.pm-lrf select.pm-in{font-size:16px;min-height:42px}}' +
    '.pm-lrc{border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:9px;min-width:0}.pm-lrc .m,.pm-lr small{color:var(--mute);font-size:12px}' +
    '.pm-lrb{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:baseline}.pm-lrb b{font:700 20px "Space Grotesk",Vazirmatn,sans-serif}.pm-lrb small{grid-column:1/-1}.pm-lrb i{grid-column:1/-1;position:relative;display:block;height:8px;border-radius:8px;background:rgba(140,140,150,.2);overflow:hidden;direction:ltr}.pm-lrb i u{position:absolute;inset-block:0;left:0;border-radius:8px;background:var(--c)}.pm-lrb i s{position:absolute;inset-block:0;background:rgba(255,255,255,.38);border-inline:1px solid rgba(255,255,255,.75)}' +
    '.pm-lrv{padding:9px 11px;border-radius:10px;background:rgba(140,140,150,.12);border-inline-start:3px solid var(--c)}.pm-lrl{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}.pm-lrl button{width:100%;display:flex;align-items:center;gap:10px;min-height:46px;padding:7px 11px;border:1px solid var(--line);border-radius:11px;background:none;cursor:pointer;text-align:start}.pm-lrl button:hover,.pm-lrl button:focus-visible{border-color:var(--acc)}.pm-lrl b{font:600 14.5px "Space Grotesk",Vazirmatn,sans-serif}.pm-lrl .g{flex:1;min-width:0;display:flex;flex-direction:column}.pm-lrl em{font-style:normal;white-space:nowrap}.pm-lrl button::before{content:"";width:4px;align-self:stretch;border-radius:4px;background:var(--c)}' +
    '.pm-lrk{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:7px}.pm-lrk div{border:1px solid var(--line);border-radius:11px;padding:8px 10px;min-width:0}.pm-lrk small{display:block}.pm-lrk b{font:600 16px "Space Grotesk",Vazirmatn,sans-serif;overflow-wrap:anywhere}.pm-lr .up{color:#22c55e}.pm-lr .dn{color:#ef4444}' +
    '.pm-lre{margin:0;padding:0;list-style:none}.pm-lre li{display:flex;flex-wrap:wrap;gap:2px 10px;padding:6px 0;border-bottom:1px solid var(--line)}.pm-lre li span:first-child{flex:1}.pm-lr details summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:600}.pm-lr details summary::before{content:"";width:7px;height:7px;margin-inline-end:9px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translate(-2px,-2px)}.pm-lr details:not([open]) summary::before{transform:rotate(-45deg)}[dir=rtl] .pm-lr details:not([open]) summary::before{transform:rotate(135deg)}.pm-lr details p{margin:0 0 8px;color:var(--mute)}.pm-lrp{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.pm-lrm{white-space:pre-line;overflow-wrap:anywhere}#pro.pm-light .pm-lrb i s{background:rgba(0,0,0,.2);border-color:rgba(0,0,0,.45)}';
  function style() { if (document.getElementById('pm-lr-css')) return; var s = document.createElement('style'); s.id = 'pm-lr-css'; s.textContent = CSS; document.head.appendChild(s); }
  function box(title, html, cell) { style(); var b = h('<div class="pm-lr">' + html + '</div>'); A.modal(title + ' · \u2066' + (P.pair ? P.pair(cell.cfg.sym) : cell.cfg.sym) + '\u2069 · \u2066' + TF(srcTf(cell)) + '\u2069', b); $$('[data-lr]', b).forEach(function (x) { x.onclick = function () { ACT[x.getAttribute('data-lr')](cell, x.getAttribute('data-v'), x); }; }); return b; }
  function btn(act, label, v, cls) { return '<button type="button" class="pm-btn' + (cls ? ' ' + cls : '') + '" data-lr="' + act + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + esc(label) + '</button>'; }
  function kpi(label, val, cls) { return '<div><small>' + esc(label) + '</small><b' + (cls ? ' class="' + cls + '"' : '') + '><bdi>' + esc(val) + '</bdi></b></div>'; }
  function rate(label, w, col, sub) { var q = function (v) { return (v * 100).toFixed(1); }; return '<div class="pm-lrb" style="--c:' + col + '"><span>' + esc(label) + '</span><b>' + bdi(pct(w.p)) + '</b><i aria-hidden="true"><u style="width:' + q(w.p) + '%"></u><s style="left:' + q(w.lo) + '%;width:' + q(w.hi - w.lo) + '%"></s></i><small>' + sub + '</small></div>'; }
  function react(r) { return r.rn ? T('lr_atr', { v: D(r.ratr.toFixed(2)) }) + ' · ' + pct(r.rpct / 100, r.rpct < 1 ? 2 : 1) : '—'; }
  function facts(cell, r) {
    var w = K.wilson(r.held, r.done), t = '<div class="pm-lrk">' + kpi(T('lr_touch'), D(r.touches)) + kpi(T('lr_held'), D(r.held), 'up') + kpi(T('lr_brk'), D(r.broken), 'dn') + (r.open ? kpi(T('lr_open'), D(1)) : '') + kpi(T('lr_avg'), react(r)) + kpi(T('lr_last'), r.last != null ? when(cell, r.last) : '—') + '</div>';
    return t + (w ? '<p class="m">' + say('lr_rng', { p: pct(w.p, 0), lo: pct(w.lo, 0), hi: pct(w.hi, 0) }) + '</p>' : '');
  }
  function events(cell, E) {
    if (!E.length) return ''; return '<section><h4>' + esc(T('lr_ev')) + '</h4><ul class="pm-lre">' + E.slice(-8).reverse().map(function (e) {
      return '<li><span>' + bdi(when(cell, e.t)) + '</span><span>' + esc(T(e.s > 0 ? 'lr_fa' : 'lr_fb')) + '</span><b class="' + (e.out > 0 ? 'up' : e.out < 0 ? 'dn' : '') + '">' + esc(T(e.out > 0 ? 'lr_held' : e.out < 0 ? 'lr_brk' : 'lr_open')) + '</b>' + (e.r != null ? '<span>' + bdi(T('lr_atr', { v: D(e.r.toFixed(1)) })) + '</span>' : '') + '</li>';
    }).join('') + '</ul></section>';
  }
  function row(cell, act, v, p, r, price, own) {
    var up = p >= price, d = (p / price - 1); return '<li><button type="button" data-lr="' + act + '" data-v="' + esc(v) + '" style="--c:' + (own ? '#38bdf8' : up ? '#ef4444' : '#22c55e') + '"><span class="g"><b>' + bdi(px(cell, p)) + '</b><small>' + esc(T(up ? 'lr_res' : 'lr_sup')) + ' · ' + bdi((d >= 0 ? '+' : '−') + pct(Math.abs(d), 2)) + '</small></span><em>' + esc(tag(r)) + '</em></button></li>';
  }
  function picks(cell) {
    var sym = cell.cfg.sym, c = K.coin(P.inst ? P.inst(sym) : null); if (!c) return ''; if (!PK || PK.sym !== sym) return '';
    var o = pickObj(cell), ok = o && K.planHash(o), wrong = o && PK.tp && ok && !(o.tp && (o.tp - o.e) * (o.s === 'long' ? 1 : -1) > 0);
    return '<section class="pm-lrc"><h4>' + esc(T('lr_pick')) + '</h4><div class="pm-lrk">' + [['e', 'lr_e', ''], ['sl', 'lr_sl', 'dn'], ['tp', 'lr_tp', 'up']].map(function (q) { return kpi(T(q[1]), PK[q[0]] ? px(cell, PK[q[0]]) : '—', q[2]); }).join('') + '</div>' + (ok && !wrong ? '' : '<p class="m">' + esc(T(wrong ? 'lr_pickb' : 'lr_pickn')) + '</p>') + '<div class="pm-lrp">' + (ok && !wrong ? btn('send', T('lr_send'), null, 'pri') : '') + btn('pclear', T('lr_clear')) + '</div></section>';
  }
  function pickObj(cell) { var c = K.coin(P.inst ? P.inst(cell.cfg.sym) : null); return c && PK && PK.sym === cell.cfg.sym && PK.e && PK.sl && PK.e !== PK.sl ? { c: c, s: PK.e > PK.sl ? 'long' : 'short', e: PK.e, sl: PK.sl, tp: PK.tp } : null; }
  function useBtns(cell, p) { return K.coin(P.inst ? P.inst(cell.cfg.sym) : null) ? '<div class="pm-lrp"><span>' + esc(T('lr_use')) + '</span>' + btn('use', T('lr_e'), 'e|' + p) + btn('use', T('lr_sl'), 'sl|' + p) + btn('use', T('lr_tp'), 'tp|' + p) + '</div>' : ''; }

  /* ---- the settings, each with one line of what it does. Whatever changes is on the chart at once and is kept */
  var OPENED = {};
  function sel(name, label, L, cur, note) { return '<label><span>' + esc(T(label)) + '</span><select class="pm-in" data-n="' + name + '">' + L.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>' + (note ? '<small>' + esc(T(note)) + '</small>' : '') + '</label>'; }
  function clr(name, label) { return '<label class="c"><input type="color" data-n="' + name + '" value="' + CF[name] + '"><span>' + esc(T(label)) + '</span></label>'; }
  P.levels = function (cell0) {
    var cell = cell0 && cell0.cfg ? cell0 : A.active(); if (!cell) return; var q = source(cell), r = calc(cell), s = r && r.sum, V = { more: '#22c55e', same: '#f7931a', less: '#ef4444', few: '#8b8b85' }, live = $('.pm-lr[data-main]'), top = live && live.closest('.pm-mbody') ? live.closest('.pm-mbody').scrollTop : 0;
    var t = '<p class="m">' + esc(T('lvx_what')) + '</p><label class="pm-lrs"><input type="checkbox" data-n="on"' + (CF.on ? ' checked' : '') + '><span>' + esc(T('lr_sw')) + '</span></label><div class="pm-lrf">' +
      sel('src', 'lvx_src', SRC.map(function (x) { return [x, x === 'chart' ? T('lvx_srcC', { tf: '\u2066' + TF(cell.cfg.tf) + '\u2069' }) : TF(x)]; }), CF.src, 'lvx_srcN') + sel('s', 'lr_sens', ['low', 'mid', 'high'].map(function (x) { return [x, T('lr_s_' + x)]; }), CF.s, 'lvx_sensN') + sel('n', 'lr_many', MANY.map(function (x) { return [x, D(x)]; }), CF.n, 'lvx_manyN') + '</div>' +
      '<details data-o="look"' + (OPENED.look ? ' open' : '') + '><summary>' + esc(T('lvx_look')) + '</summary><div class="pm-lrf">' + sel('lab', 'lvx_lab', LAB.map(function (x) { return [x, T('lvx_l_' + x)]; }), CF.lab) + sel('len', 'lvx_len', LEN.map(function (x) { return [x, T('lvx_e_' + x)]; }), CF.len) + sel('w', 'lvx_w', [1, 2, 3].map(function (x) { return [x, D(x) + ' px']; }), CF.w) + '</div><div class="pm-lrp">' + clr('up', 'lvx_cUp') + clr('dn', 'lvx_cDn') + btn('dflt', T('lvx_dflt'), null, 'sm') + '</div></details>';
    if (!r) t += '<div class="pm-lrc"><p role="status">' + esc(status(cell)) + '</p>' + (q.st === 'fail' ? '<div class="pm-lrp">' + btn('again', T('lvx_again')) + '</div>' : q.st === 'few' || q.st === 'tf' ? '<small>' + esc(T('lvx_fewN')) + '</small>' : '') + '</div>';
    else {
      t += '<section class="pm-lrc"><h4>' + esc(T('lr_over')) + '</h4><p class="m">' + say('lr_base', { m: P.pair ? P.pair(cell.cfg.sym) : cell.cfg.sym, tf: TF(r.tf), n: D(r.n), a: when(cell, r.from), b: when(cell, r.to), k: D(s.n) }) + '</p>' +
        (s.w ? rate(T('lr_real'), s.w, '#f7931a', say('lr_rr', { h: D(s.held), n: D(s.done), lo: pct(s.w.lo), hi: pct(s.w.hi) })) : '') + (s.rnd.w ? rate(T('lr_rand'), s.rnd.w, '#7c8594', say('lr_rq', { s: D(s.rnd.sets), lo: pct(s.rnd.w.lo), hi: pct(s.rnd.w.hi) })) : '') +
        '<p class="pm-lrv" style="--c:' + V[s.say] + '">' + esc(T('lr_v_' + s.say)) + '</p>' + (s.say !== 'few' ? '<small>' + esc(T('lr_v_note')) + '</small>' : '') + '</section>' + picks(cell);
      var M = mine(cell); t += '<section><h4>' + esc(T('lr_list')) + '</h4>' + (r.show.length ? '<ul class="pm-lrl">' + r.show.map(function (v) { return row(cell, 'lv', r.levels.indexOf(v), v.p, v.r, r.price); }).join('') + '</ul>' : '<p class="m">' + esc(T('lr_none')) + '</p>') + '</section>';
      if (M.length) t += '<section><h4>' + esc(T('lr_mine')) + '</h4><ul class="pm-lrl">' + M.map(function (m) { return row(cell, 'ln', m.d.id, m.p, lineRec(r, m).now, r.price, 1); }).join('') + '</ul></section>';
      t += '<details data-o="how"' + (OPENED.how ? ' open' : '') + '><summary>' + esc(T('lr_how')) + '</summary><p>' + say('lr_h1', { b: D(r.opt.band), k: D(r.side) }) + '</p><p>' + say('lr_h2', { z: D(r.opt.zone), x: D(r.opt.away), y: D(r.opt.beyond) }) + '</p><p>' + say('lr_h3', { l: D(r.opt.look), w: D(K.WIN) }) + '</p><p>' + esc(T('lr_h4')) + '</p><p>' + esc(T('lvx_h5', { m: D(K.MAX.toLocaleString('en-US')) })) + '</p></details>';
    }
    t += '<small class="pm-lrn" hidden></small>';
    var b = box(T('lr_t'), t, cell), body; b.setAttribute('data-main', ''); body = b.closest('.pm-mbody'); if (body && top) body.scrollTop = top; cover(b);
    $$('details[data-o]', b).forEach(function (x) { x.ontoggle = function () { OPENED[x.getAttribute('data-o')] = x.open; }; });
    if (q.st === 'load' && q.e) q.e.on = function () { if (b.isConnected) P.levels(cell); };
    $$('[data-n]', b).forEach(function (x) { var k = x.getAttribute('data-n'); x[x.type === 'color' ? 'oninput' : 'onchange'] = function () {
      if (k === 'on') CF.on = x.checked; else CF[k] = k === 'n' || k === 'w' ? +x.value : x.value; saveCfg(); CF = readCfg(); redraw();
      if (k === 's' || k === 'n' || k === 'src') { P.levels(cell); setTimeout(function () { var f = $('.pm-lr [data-n=' + k + ']'); if (f) f.focus(); }, 40); }      /* the window is drawn again: the reader stays on the same control */
    }; });
  };
  function levelBox(cell, v) {
    var r = calc(cell); if (!r || !v) return; var full = K.record(r.C, v.p, v.i + 1, r.C.n, r.opt, 1);
    box(T('lr_one') + ' ' + px(cell, v.p), '<p>' + say('lr_born', { d: when(cell, v.t) }) + '</p>' + facts(cell, full) + events(cell, full.ev) + useBtns(cell, v.p) + '<div class="pm-lrp">' + btn('all', T('lr_all')) + (P.alertDialog ? btn('al', T('lr_alert'), v.p) : '') + '</div>', cell);
  }
  function lineBox(cell, id) {
    var r = calc(cell), m = mine(cell).filter(function (x) { return x.d.id === id; })[0]; if (!r || !m) return; var q = lineRec(r, m), d = when(cell, m.at[0] / 1000), ev = K.record(r.C, m.p, q.i, r.C.n, r.opt, 1).ev;
    box(T('lr_own') + ' ' + px(cell, m.p), '<section class="pm-lrc"><h4>' + say(m.at[2] ? 'lr_seen' : 'lr_since', { d: d }) + '</h4>' + facts(cell, q.now) + '<small>' + esc(T('lr_mv')) + '</small></section>' + events(cell, ev) +
      '<section class="pm-lrc"><h4>' + esc(T('lr_back')) + '</h4><p class="m">' + esc(T('lr_backn')) + '</p>' + facts(cell, q.back) + '</section>' + useBtns(cell, m.p) + '<div class="pm-lrp">' + btn('all', T('lr_all')) + (P.alertDialog ? btn('al', T('lr_alert'), m.p) : '') + '</div>', cell);
  }
  function setupBox(cell, id) {
    var s = SU.filter(function (x) { return x.id === id; })[0]; if (!s) return; var c = K.coin(P.inst ? P.inst(s.sym) : null), f = function (p) { return pct(Math.abs(p / s.e - 1), 2); };
    box(T(s.k === 'plan' ? 'lr_plan' : 'lr_setup'), '<p>' + [s.side ? esc(T(s.side === 'long' ? 'rcLong' : 'rcShort2')) : '', s.tf ? bdi(TF(s.tf)) : '', s.k === 'plan' ? '' : say('lr_fired', { d: when(cell, s.t / 1000) })].filter(Boolean).join(' · ') + '</p><div class="pm-lrk">' + kpi(T('lr_e'), px(cell, s.e)) + (s.sl ? kpi(T('lr_sl') + ' ' + f(s.sl), px(cell, s.sl), 'dn') : '') + aims(s).map(function (q) { return kpi(q[1] + ' ' + f(q[0]), px(cell, q[0]), 'up'); }).join('') + '</div>' +
      (s.m ? '<section class="pm-lrc"><h4>' + esc(T('lr_test')) + '</h4><p class="pm-lrm" dir="auto">' + esc(s.m) + '</p><small>' + esc(T('lr_testn')) + '</small></section>' : '') + '<div class="pm-lrp">' + (c && s.sl && s.k !== 'plan' ? btn('ssend', T('lr_send'), s.id, 'pri') : '') + btn('srm', T('lr_rm'), s.id) + '</div>', cell);
  }
  function go(o) { var u = K.planHash(o); if (!u) { A.toast(T('lr_bad')); return; } window.open('/journal/' + u, '_blank', 'noopener'); }
  var ACT = {
    again: function (cell) { delete EXT[cell.cfg.sym + '|' + srcTf(cell)]; P.levels(cell); },
    dflt: function (cell) { CF.lab = CF.len = ''; CF.w = 1; CF.up = CF.dn = ''; saveCfg(); CF = readCfg(); saveCfg(); redraw(); P.levels(cell); },
    all: function (cell) { P.levels(cell); },
    lv: function (cell, v) { var r = calc(cell); if (r) levelBox(cell, r.levels[+v]); },
    ln: function (cell, v) { lineBox(cell, v); },
    al: function (cell, v) { A.closeModal(); P.alertDialog(cell, { price: +v }); },
    use: function (cell, v) { var q = v.split('|'), p = +q[1]; if (!(p > 0)) return; if (!PK || PK.sym !== cell.cfg.sym) PK = { sym: cell.cfg.sym, e: null, sl: null, tp: null }; PK[q[0]] = p; P.levels(cell); },
    send: function (cell) { go(pickObj(cell)); }, pclear: function (cell) { PK = null; P.levels(cell); },
    ssend: function (cell, v) { var s = SU.filter(function (x) { return x.id === v; })[0]; if (s) go({ c: K.coin(P.inst(s.sym)), s: s.side, e: s.e, sl: s.sl, tp: s.tp }); },
    srm: function (cell, v) { SU = SU.filter(function (x) { return x.id !== v; }); saveS(); A.closeModal(); redraw(); A.toast(T('lr_rmd')); }
  };
  /* two rows for the Tools menu: the switch, and the window with the record and the settings */
  P.lvMenu = function () {
    return [{ sep: 1 }, { label: T('lr_sw'), icon: 'hline', on: CF.on, act: function () { CF.on = !CF.on; saveCfg(); redraw(); var c = A.active(); if (!c) return; if (!CF.on) { A.toast(T('lvx_off')); return; } var q = source(c); if (q.st === 'load' && q.e) q.e.on = function () { A.toast(status(c)); }; else A.toast(status(c)); } }, { label: T('lr_rec'), icon: 'record', act: function () { P.levels(); } }];
  };

  /* ---------------------------------------------------------------- the position tool → the trade plan. plan.js opens its card on the
     same event just before this runs; the card gets one more button, and the drawing is read when it is pressed */
  A.on('drawsel', function (cell, d) {
    if (!d || (d.k !== 'long' && d.k !== 'short') || !cell) return; var c = K.coin(P.inst ? P.inst(cell.cfg.sym) : null), bar = $('.pm-plan .pm-row'); if (!c || !bar || $('[data-lrjp]', bar)) return;
    var b = h('<button type="button" class="pm-btn" data-lrjp></button>'); b.textContent = T('lr_send');
    b.onclick = function () { var n = cell.drawer.find(d.id) || d; go(P.lvPlanOf(cell.cfg.sym, n)); }; bar.appendChild(b);
  });
  P.lvPlanOf = function (sym, d) {
    var c = K.coin(P.inst ? P.inst(sym) : null); if (!c || !d || !d.pts || !d.pts[2]) return null; var q = P.planInputs ? P.planInputs(d) : null;
    return { c: c, s: d.k, e: d.pts[0].p, sl: d.pts[2].p, tp: d.pts[1].p, lad: q && q.targets ? q.targets.map(function (t) { return [t.p, t.q]; }) : [[d.pts[1].p, 100]] };
  };

  /* ---------------------------------------------------------------- a tested setup's alert fired: a.st = {side, sl %, tp %}, price = the close
     that fired it, a.msg = the test's record. Its lines are kept for its market and timeframe, whether a chart shows it now or
     not, and drawn as soon as that market is on a chart. The same alert again replaces its own lines */
  P.lvFire = function (a, price) {
    if (!a || !a.st || !A.SYM_RE.test(a.sym || '')) return null; var o = K.setup(a.st, +price); if (!o) return null; var aid = String(a.id || '').slice(0, 40);
    if (aid) SU = SU.filter(function (x) { return x.aid !== aid; });
    return addS({ id: P.uid(), aid: aid, sym: a.sym, tf: tfOf(a.tf), side: o.side, e: o.e, sl: o.sl, tp: o.tp, t: Date.now(), m: typeof a.msg === 'string' ? a.msg.slice(0, 600) : '' });
  };
  A.on('setupfire', P.lvFire);

  /* ---------------------------------------------------------------- every market this page offers the visitor, as the symbol search
     has it: Iran's own markets only where the toman is the currency or the reader is Persian or Kurdish */
  function offered() {
    return P.markets ? P.markets().then(function (M) {
      var irc = !P.fx || !P.fx.cur || P.fx.cur() === 'IRT' || /^(fa|ckb)$/.test(A.LANG()), have = {}, out = [];
      [P.metals ? P.metals() : [], M.usdt, M.xq, M.bs, M.fut, M.fx2, M.gm, M.dom, M.loc, irc ? M.ir : [], irc ? M.irt : []].forEach(function (L) { (L || []).forEach(function (x) { if (!Object.prototype.hasOwnProperty.call(have, x)) { have[x] = 1; out.push(x); } }); }); return out;
    }) : Promise.reject();
  }
  function cover(b) { offered().then(function (L) { var x = $('.pm-lrn', b); if (x && L.length) { x.innerHTML = say('lr_cov', { n: D(L.length.toLocaleString('en-US')) }); x.hidden = false; } }).catch(function () { }); }

  /* ---------------------------------------------------------------- the address: /market/?s=BTCUSDT opens a market, &tf=4h its timeframe,
     &plan=entry,stop,target 1,target 2… draws a plan there (the stop may be empty; &side=long|short then says the direction).
     The names s and tf are those of the page's other addresses. One plan a market is kept: a new one takes the place of the old */
  P.lvArrive = function () {
    var Q; try { Q = new URLSearchParams(location.search); } catch (e) { return null; } if (!Q.has('s') || Q.get('tv') === '1') return null; var s = Q.get('s'), tf = Q.get('tf'), pl = Q.get('plan'), sd = Q.get('side');
    ['s', 'tf', 'plan', 'side'].forEach(function (k) { Q.delete(k); }); var rest = Q.toString(); try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) { }
    return (P.markets ? P.markets() : Promise.reject()).then(function go(M) {
      var all = P.metals ? P.metals() : []; ['usdt', 'fx2', 'irt', 'ir', 'xq', 'fut', 'bs', 'gm', 'dom', 'loc'].forEach(function (k) { all = all.concat(M[k] || []); });
      var sym = K.symOf(s, all), c = A.active(), o = pl == null ? null : K.planLine(pl, sd); 
      /* not in the list yet while a list still waits for its source: look once more when it is in, for 25 seconds */
      if (!sym && P.listsLate && P.listsLate()) return new Promise(function (ok) { var off, t = setTimeout(function () { off(); ok(null); }, 25000); off = P.onLists(function () { clearTimeout(t); off(); ok(P.markets()); }); }).then(function (m) { if (m) return go(m); A.toast(T('lr_nosym')); return null; });
      if (!sym || !c || c.blind) { A.toast(T('lr_nosym')); return null; }
      if (c.cfg.sym !== sym) A.applySym(sym); if (tfOf(tf) && P.parseTF && P.parseTF(tf) && c.cfg.tf !== tf) { (A.st().sync.tf ? A.cells() : [c]).forEach(function (x) { if (!x.blind) x.setTF(tf); }); A.paintTop(); }
      if (pl == null) return sym; if (!o) { A.toast(T('lr_pbad')); return sym; }
      SU = SU.filter(function (x) { return x.k !== 'plan' || x.sym !== sym; }); addS({ id: P.uid(), aid: '', k: 'plan', sym: sym, tf: tfOf(tf), side: o.side, e: o.e, sl: o.sl, tp: o.tps[0] || null, tps: o.tps, t: Date.now(), m: '' }); A.toast(T('lr_pon')); return sym;
    }).catch(function () { return null; });
  };
  A.on('ready', P.lvArrive);
  A.on('storage', function (k) { if (k === KEY) CF = readCfg(); else if (k === KT) LT = readT(); else if (k === KS) SU = readS(); else return; redraw(); });
  P.lvState = function (cell) { return { cfg: CF, setups: SU, stamps: LT, run: cell ? calc(cell) : null, st: cell ? source(cell).st : null, hits: cell ? cell._lrH : null, hitAt: hitAt, clear: clear }; };      /* for the tests */
})();
