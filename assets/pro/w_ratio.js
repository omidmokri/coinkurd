/* Author: Omid Dabbaghchi Mokri. entekhab.net/market — the words of the ratio, spread and formula chart. */
(function () { var S = (window.PRO = window.PRO || {}).STR; if (!S) return;
  Object.assign(S.en, {
    rx_kind: 'Computed from other markets', rx_lead: 'One chart made of several markets, live: how much one is worth in the other (ratio), how far apart they are (spread), or any formula of them.',
    rx_a: 'First market', rx_b: 'Second market', rx_op: 'Operation', rx_swap: 'Swap the two markets', rx_form: 'Or write a formula', rx_inv: 'Turn it upside down (1 divided by it)',
    rx_is: 'The chart will be: {s}', rx_eEmpty: 'Write a formula, for example BTCUSDT/ETHUSDT.', rx_eEnd: 'The formula is not finished: a market, a number or a closing bracket is still missing.', rx_eSyn: 'Two parts of the formula have no sign between them. Put + − × or ÷ there.',
    rx_eSym: 'No market of this page is called {w}. Pick one from the list that opens while you type.', rx_eNum: '{w} is not a number this formula can use.', rx_eMany: 'A formula can hold up to {n} markets.', rx_eOne: 'Add a sign and a second market or a number, for example 1/BTCUSDT.', rx_eSame: 'Both sides are the same market. Pick two different ones.',
    rx_last: 'Last used', rx_ready: 'Ready pairs', rx_win: 'Compare with the last … days', rx_day: 'since the day before',
    rx_none: 'These markets have no daily candle in common, so there is nothing to draw.', rx_down: 'One of the markets of this formula could not be read right now.',
    rx_avg: 'Average', rx_range: 'lowest {a}, highest {b}', rx_z: 'Distance from the average (z)', rx_zs: 'in standard deviations; beyond 2 is rare', rx_pc: 'Place among past days', rx_pcs: 'at or above {p} of the last {n} daily closes',
    rx_cor: 'Correlation of the two', rx_corHi: 'mostly move together ({n} days)', rx_corMid: 'partly move together ({n} days)', rx_corLo: 'hardly any link ({n} days)', rx_corNeg: 'mostly move opposite ways ({n} days)',
    rx_fresh: 'Daily closes from {d} to {t}, computed in your browser from the live candles of each market.', rx_mixed: 'These markets are not open at the same hours. Only days that all of them have are counted, from {d} to {t}, so a weekend may be missing.',
    rx_how: 'How is a candle computed?', rx_h1: 'Open is worked out from the opens, close from the closes, high from the highs and low from the lows, as TradingView does. The markets did not necessarily reach their highs at the same moment, so the high and the low of such a candle are computed values, not traded prices. Open and close are exact.',
    rx_h2: 'Only candles that all the markets have are drawn. Nothing is filled in while one of them is closed.', rx_h3: 'Forex, gold and Iranian markets open their candles at other hours than coins. There, longer candles are built from the hourly, half-hourly or daily candles they share.',
    rx_h4: 'A place far from the average has often come back and often has not. This is a description of the past, not a signal.', rx_go: 'Open the chart' });
  Object.assign(S.fa, {
    rx_kind: 'محاسبه‌شده از بازارهای دیگر', rx_lead: 'یک نمودار زنده از چند بازار: ارزش یکی بر حسب دیگری (نسبت)، فاصلهٔ آن‌ها از هم (اسپرد) یا هر فرمولی از آن‌ها.',
    rx_a: 'بازار اول', rx_b: 'بازار دوم', rx_op: 'عمل', rx_swap: 'جابه‌جا کردن دو بازار', rx_form: 'یا فرمول را بنویس', rx_inv: 'وارونه کردن (یک تقسیم بر آن)',
    rx_is: 'نمودار این می‌شود: {s}', rx_eEmpty: 'یک فرمول بنویس، مثلاً BTCUSDT/ETHUSDT.', rx_eEnd: 'فرمول هنوز کامل نیست: یک بازار، یک عدد یا یک پرانتزِ بسته کم دارد.', rx_eSyn: 'بین دو بخش فرمول علامتی نیست. آنجا + − × یا ÷ بگذار.',
    rx_eSym: 'بازاری به نام {w} در این صفحه نیست. از فهرستی که هنگام نوشتن باز می‌شود انتخاب کن.', rx_eNum: '{w} عددی نیست که در این فرمول به کار بیاید.', rx_eMany: 'هر فرمول حداکثر {n} بازار می‌گیرد.', rx_eOne: 'یک علامت و بازار دوم یا یک عدد اضافه کن، مثلاً 1/BTCUSDT.', rx_eSame: 'دو طرف یک بازارند. دو بازار متفاوت انتخاب کن.',
    rx_last: 'آخرین‌ها', rx_ready: 'جفت‌های آماده', rx_win: 'مقایسه با چند روز گذشته', rx_day: 'نسبت به روز قبل',
    rx_none: 'این بازارها هیچ کندل روزانهٔ مشترکی ندارند، پس چیزی برای رسم نیست.', rx_down: 'یکی از بازارهای این فرمول الان خوانده نشد.',
    rx_avg: 'میانگین', rx_range: 'کمترین {a}، بیشترین {b}', rx_z: 'فاصله از میانگین (z)', rx_zs: 'بر حسب انحراف معیار؛ بیشتر از ۲ کم پیش می‌آید', rx_pc: 'جایگاه بین روزهای گذشته', rx_pcs: 'برابر یا بالاتر از {p} از {n} بسته‌شدن روزانهٔ اخیر',
    rx_cor: 'همبستگی دو بازار', rx_corHi: 'بیشتر با هم حرکت می‌کنند ({n} روز)', rx_corMid: 'تا حدی با هم حرکت می‌کنند ({n} روز)', rx_corLo: 'ارتباط چندانی ندارند ({n} روز)', rx_corNeg: 'بیشتر خلاف هم حرکت می‌کنند ({n} روز)',
    rx_fresh: 'بسته‌شدن‌های روزانه از {d} تا {t}، که در مرورگر خودت از کندل‌های زندهٔ هر بازار حساب می‌شود.', rx_mixed: 'ساعت کار این بازارها یکی نیست. فقط روزهایی حساب شده که همه‌شان کندل دارند، از {d} تا {t}؛ پس ممکن است آخر هفته‌ها نباشد.',
    rx_how: 'هر کندل چطور حساب می‌شود؟', rx_h1: 'باز از بازها، بسته از بسته‌ها، سقف از سقف‌ها و کف از کف‌ها حساب می‌شود، مثل تریدینگ‌ویو. بازارها لزوماً در یک لحظه به سقفشان نرسیده‌اند؛ پس سقف و کفِ این کندل‌ها عددی محاسبه‌شده است، نه قیمتی که معامله شده باشد. باز و بسته دقیق‌اند.',
    rx_h2: 'فقط کندل‌هایی رسم می‌شود که همهٔ بازارها دارند. وقتی یکی بسته است، چیزی به‌جایش پر نمی‌شود.', rx_h3: 'کندل‌های فارکس، طلا و بازار ایران در ساعت‌هایی غیر از کندل کوین‌ها باز می‌شوند. آنجا کندل‌های بلندتر از کندل‌های یک‌ساعته، نیم‌ساعته یا روزانهٔ مشترکشان ساخته می‌شود.',
    rx_h4: 'فاصلهٔ زیاد از میانگین بارها برگشته و بارها هم برنگشته است. این توصیف گذشته است، نه سیگنال.', rx_go: 'بازکردن نمودار' });
  Object.assign(S.ckb, {
    rx_kind: 'لە بازاڕەکانی ترەوە هەژمار کراوە', rx_lead: 'یەک چارتی زیندوو لە چەند بازاڕێک: یەکێکیان بە پێوەری ئەوی تر چەند دەهێنێت (ڕێژە)، چەند لە یەکتر دوورن (سپرێد)، یان هەر فۆرمولایەک لێیان.',
    rx_a: 'بازاڕی یەکەم', rx_b: 'بازاڕی دووەم', rx_op: 'کردار', rx_swap: 'جێگۆڕکێی دوو بازاڕەکە', rx_form: 'یان فۆرمولاکە بنووسە', rx_inv: 'هەڵگەڕاندنەوە (یەک دابەش بەسەریدا)',
    rx_is: 'چارتەکە ئەمە دەبێت: {s}', rx_eEmpty: 'فۆرمولایەک بنووسە، بۆ نموونە BTCUSDT/ETHUSDT.', rx_eEnd: 'فۆرمولاکە هێشتا تەواو نییە: بازاڕێک، ژمارەیەک یان کەوانەیەکی داخستنی کەمە.', rx_eSyn: 'لە نێوان دوو بەشی فۆرمولاکەدا نیشانە نییە. لەوێ + − × یان ÷ دابنێ.',
    rx_eSym: 'لەم پەڕەیەدا بازاڕێک بە ناوی {w} نییە. لەو لیستەوە هەڵیبژێرە کە لە کاتی نووسیندا دەکرێتەوە.', rx_eNum: '{w} ژمارەیەک نییە کە لەم فۆرمولایەدا بەکار بێت.', rx_eMany: 'هەر فۆرمولایەک زۆرترین {n} بازاڕ دەگرێت.', rx_eOne: 'نیشانەیەک و بازاڕێکی دووەم یان ژمارەیەک زیاد بکە، بۆ نموونە 1/BTCUSDT.', rx_eSame: 'هەردوو لا یەک بازاڕن. دوو بازاڕی جیاواز هەڵبژێرە.',
    rx_last: 'دوایین بەکارهاتووەکان', rx_ready: 'جووتە ئامادەکان', rx_win: 'بەراورد لەگەڵ چەند ڕۆژی ڕابردوو', rx_day: 'بەراورد بە ڕۆژی پێشوو',
    rx_none: 'ئەم بازاڕانە هیچ کەندڵێکی ڕۆژانەی هاوبەشیان نییە، بۆیە شتێک نییە بکێشرێت.', rx_down: 'یەکێک لە بازاڕەکانی ئەم فۆرمولایە ئێستا نەخوێنرایەوە.',
    rx_avg: 'تێکڕا', rx_range: 'نزمترین {a}، بەرزترین {b}', rx_z: 'دووری لە تێکڕا (z)', rx_zs: 'بە پێوەری لادانی ستاندارد؛ لە ٢ زیاتر کەم ڕوو دەدات', rx_pc: 'شوێنی لە نێو ڕۆژانی ڕابردوودا', rx_pcs: 'یەکسان یان بەرزترە لە {p}ی دوایین {n} داخستنی ڕۆژانە',
    rx_cor: 'پەیوەستیی دوو بازاڕەکە', rx_corHi: 'زۆرتر پێکەوە دەجووڵێن ({n} ڕۆژ)', rx_corMid: 'تا ڕادەیەک پێکەوە دەجووڵێن ({n} ڕۆژ)', rx_corLo: 'پەیوەندییەکی ئەوتۆیان نییە ({n} ڕۆژ)', rx_corNeg: 'زۆرتر بە پێچەوانەی یەکتر دەجووڵێن ({n} ڕۆژ)',
    rx_fresh: 'داخستنە ڕۆژانەکان لە {d} تا {t}، کە لە وێبگەڕەکەی خۆتدا لە کەندڵە زیندووەکانی هەر بازاڕێک هەژمار دەکرێن.', rx_mixed: 'ئەم بازاڕانە لە هەمان کاتژمێردا کراوە نین. تەنها ئەو ڕۆژانە ژمێردراون کە هەموویان کەندڵیان هەیە، لە {d} تا {t}؛ بۆیە لەوانەیە کۆتایی هەفتەکانی تێدا نەبێت.',
    rx_how: 'کەندڵێک چۆن هەژمار دەکرێت؟', rx_h1: 'کردنەوە لە کردنەوەکان، داخستن لە داخستنەکان، بەرزترین لە بەرزترینەکان و نزمترین لە نزمترینەکان هەژمار دەکرێت، وەک تریدینگڤیو. مەرج نییە بازاڕەکان لە یەک ساتدا گەیشتبنە بەرزترین نرخیان؛ بۆیە بەرزترین و نزمترینی ئەم کەندڵانە ژمارەی هەژمارکراون، نەک نرخێک کە مامەڵەی پێ کرابێت. کردنەوە و داخستن وردن.',
    rx_h2: 'تەنها ئەو کەندڵانە دەکێشرێن کە هەموو بازاڕەکان هەیانە. کاتێک یەکێکیان داخراوە، هیچ شتێک لە جێی پڕ ناکرێتەوە.', rx_h3: 'کەندڵەکانی فۆرێکس، زێڕ و بازاڕی ئێران لە کاتژمێری جیاواز لە کۆینەکان دەکرێنەوە. لەوێ کەندڵە درێژەکان لەو کەندڵە یەک کاتژمێری، نیو کاتژمێری یان ڕۆژانانە دروست دەکرێن کە هاوبەشن.',
    rx_h4: 'دووریی زۆر لە تێکڕا زۆر جار گەڕاوەتەوە و زۆر جاریش نەگەڕاوەتەوە. ئەمە وەسفی ڕابردووە، نەک سیگناڵ.', rx_go: 'کردنەوەی چارت' });
  Object.assign(S.ar, {
    rx_kind: 'محسوب من أسواق أخرى', rx_lead: 'مخطط واحد حيّ من عدة أسواق: كم يساوي أحدها بالآخر (نسبة)، وكم يبتعد أحدها عن الآخر (فارق)، أو أي صيغة منها.',
    rx_a: 'السوق الأول', rx_b: 'السوق الثاني', rx_op: 'العملية', rx_swap: 'تبديل السوقين', rx_form: 'أو اكتب صيغة', rx_inv: 'اقلبها (واحد مقسوم عليها)',
    rx_is: 'سيكون المخطط: {s}', rx_eEmpty: 'اكتب صيغة، مثلاً BTCUSDT/ETHUSDT.', rx_eEnd: 'الصيغة لم تكتمل: ينقصها سوق أو رقم أو قوس إغلاق.', rx_eSyn: 'لا توجد إشارة بين جزأين من الصيغة. ضع هناك + − × أو ÷.',
    rx_eSym: 'لا يوجد في هذه الصفحة سوق باسم {w}. اختر من القائمة التي تفتح أثناء الكتابة.', rx_eNum: '{w} ليس رقماً يصلح لهذه الصيغة.', rx_eMany: 'تتسع الصيغة لـ {n} أسواق كحد أقصى.', rx_eOne: 'أضف إشارة وسوقاً ثانياً أو رقماً، مثلاً 1/BTCUSDT.', rx_eSame: 'الطرفان سوق واحد. اختر سوقين مختلفين.',
    rx_last: 'آخر ما استُخدم', rx_ready: 'أزواج جاهزة', rx_win: 'قارن بالأيام الأخيرة', rx_day: 'مقارنة باليوم السابق',
    rx_none: 'لا توجد شمعة يومية مشتركة بين هذه الأسواق، فلا شيء يُرسم.', rx_down: 'تعذّرت الآن قراءة أحد أسواق هذه الصيغة.',
    rx_avg: 'المتوسط', rx_range: 'الأدنى {a}، الأعلى {b}', rx_z: 'البعد عن المتوسط (z)', rx_zs: 'بالانحراف المعياري؛ ما فوق 2 نادر', rx_pc: 'الموقع بين الأيام الماضية', rx_pcs: 'عند أو فوق {p} من آخر {n} إغلاقاً يومياً',
    rx_cor: 'ارتباط السوقين', rx_corHi: 'يتحركان معاً في الغالب ({n} يوماً)', rx_corMid: 'يتحركان معاً جزئياً ({n} يوماً)', rx_corLo: 'لا صلة تُذكر ({n} يوماً)', rx_corNeg: 'يتحركان عكس بعضهما في الغالب ({n} يوماً)',
    rx_fresh: 'إغلاقات يومية من {d} إلى {t}، تُحسب في متصفحك من الشموع الحية لكل سوق.', rx_mixed: 'لا تعمل هذه الأسواق في الساعات نفسها. تُحسب فقط الأيام الموجودة فيها كلها، من {d} إلى {t}، لذلك قد تغيب عطلة نهاية الأسبوع.',
    rx_how: 'كيف تُحسب الشمعة؟', rx_h1: 'يُحسب الافتتاح من الافتتاحات والإغلاق من الإغلاقات والأعلى من القمم والأدنى من القيعان، كما في TradingView. لم تبلغ الأسواق قممها بالضرورة في اللحظة نفسها، لذلك أعلى هذه الشمعة وأدناها قيمتان محسوبتان لا سعران جرى التداول بهما. أما الافتتاح والإغلاق فدقيقان.',
    rx_h2: 'تُرسم فقط الشموع الموجودة في كل الأسواق. لا يُملأ شيء حين يكون أحدها مغلقاً.', rx_h3: 'تفتح شموع الفوركس والذهب والسوق الإيراني في ساعات غير ساعات العملات الرقمية. هناك تُبنى الشموع الأطول من الشموع المشتركة: ساعة أو نصف ساعة أو يوم.',
    rx_h4: 'البعد الكبير عن المتوسط عاد كثيراً ولم يعد كثيراً أيضاً. هذا وصف للماضي وليس إشارة.', rx_go: 'افتح المخطط' });
})();
