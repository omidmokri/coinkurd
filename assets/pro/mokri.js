/* entekhab.net/market — the language of «Kurdistani Mokri Strategy» (Omid, 2026-12-26: its choices must have Kurdish too).
   The server's picture is written in Persian. This file reads only that finished picture and says the same words in
   Kurdish (Sorani, Kurmanji) or in the strategy's own English: tables, labels, their explanations and the settings
   window. No number, line, box or trade is touched, nothing is asked from the server again, and nothing here is code of
   the strategy: only the words it shows.
   Author: Omid Dabbaghchi Mokri */
(function () {
  'use strict';
  var P = window.PRO; if (!P) return;
  var SID = 'kurdistani-mokri-strategy', PID = 'our_kurdistanimokristrategy';
  /* the choices of the strategy's own «Language» input: its two and the two Kurdish dialects */
  var OPT = { fa: 'فارسی', ckb: 'کوردی (سۆرانی)', kmr: 'Kurdî (Kurmancî)', en: 'English' }, COL = { ckb: 0, kmr: 1, en: 2 };
  function page() { try { return P.app && P.app.LANG ? P.app.LANG() : ''; } catch (e) { return ''; } }
  /* the visitor's choice; without one, Kurdish on the Kurdish pages and the strategy's own Persian on the others */
  function def() { var l = page(); return l === 'ckb' || l === 'kmr' ? l : 'fa'; }
  function lang(ov) { var v = ov && ov.in_0, k; if (v) for (k in OPT) if (OPT[k] === v) return k; return def(); }

  /* the sentences, numbers taken out (#): Sorani, Kurmanji, the strategy's own English */
  var W = {
    'فعلاً وارد نشو': ['جارێ مەچۆ ناوەوە', 'Niha nekeve bazarê', 'No entry for now'],
    'منتظر پله‌ی خرید': ['چاوەڕێی پلەی کڕین', 'Li benda gava kirînê', 'Waiting for the buy step'],
    'منتظر خط Mokri': ['چاوەڕێی هێڵی Mokri', 'Li benda xeta Mokri', 'Waiting for a line'],
    'هنوز خطی نزدیک قیمت نیست': ['هێشتا هیچ هێڵێک لە نرخ نزیک نییە', 'Hîn xetek nêzîkî bihayê tune ye', 'No line near price yet'],
    'ربات خاموش است': ['ڕۆبۆت کوژاوەیە', 'Bot girtî ye', 'The bot is off'],
    'از تنظیمات روشنش کن': ['لە ڕێکخستنەکان هەڵیبکە', 'Wî ji mîhengan veke', 'Turn it on in the settings'],
    'فروش فقط از سطح ۴ساعته و روزانه': ['فرۆشتن تەنها لە ئاستی ٤ کاتژمێری و ڕۆژانە', 'Firotin tenê ji asta 4 demjimêr û rojane', 'Shorts only from the 4h and daily levels'],
    'خلاف روند تایم بالاتر': ['پێچەوانەی ڕەوتی تایمفرەیمی سەرووترە', 'Li dijî trenda timeframe ya bilindtir', 'Against the higher timeframe'],
    'RSI # این سطح موافق نیست': ['ئەم ئاستە لەگەڵ RSI # هاوڕا نییە', 'RSI # ya vê astê ne li gel e', 'RSI # of this level does not agree'],
    'قیمت در انتهای روند نیست': ['نرخ لە کۆتایی ڕەوتەکەدا نییە', 'Biha ne li dawiya trendê ye', 'Price is not at the end of the trend'],
    'روند در فارکس خاموش است': ['ڕەوت لە فۆرێکسدا کوژاوەیە', 'Trend di forexê de girtî ye', 'Trend engines are off in forex'],
    'موتور شکست مکری خاموش است': ['بزوێنەری شکانی مکری کوژاوەیە', 'Motora şikestina Mokri girtî ye', 'The Mokri engine is off'],
    'قدرت سیگنال': ['هێزی سیگناڵ', 'Hêza sînyalê', 'Signal power'], 'عادی': ['ئاسایی', 'asayî', 'normal'], 'قوی': ['بەهێز', 'xurt', 'strong'], 'ضعیف': ['لاواز', 'lawaz', 'weak'],
    'قدرت سیگنال: عادی': ['هێزی سیگناڵ: ئاسایی', 'Hêza sînyalê: asayî', 'Signal power: normal'], 'قدرت سیگنال: قوی': ['هێزی سیگناڵ: بەهێز', 'Hêza sînyalê: xurt', 'Signal power: strong'], 'قدرت سیگنال: ضعیف': ['هێزی سیگناڵ: لاواز', 'Hêza sînyalê: lawaz', 'Signal power: weak'],
    'قدرت: عادی': ['هێز: ئاسایی', 'Hêz: asayî', 'Power: normal'], 'قدرت: قوی': ['هێز: بەهێز', 'Hêz: xurt', 'Power: strong'], 'قدرت: ضعیف': ['هێز: لاواز', 'Hêz: lawaz', 'Power: weak'],
    'رژیم بیت‌کوین': ['دۆخی بیتکۆین', 'Rewşa Bitcoinê', 'Bitcoin regime'], 'رژیم روزانه': ['دۆخی ڕۆژانە', 'Rewşa rojane', 'Daily regime'],
    'پله‌ی خرید بسته است': ['پلەی کڕین داخراوە', 'gava kirînê girtî ye', 'no new steps'], 'پله‌ی خرید باز است': ['پلەی کڕین کراوەیە', 'gava kirînê vekirî ye', 'steps allowed'],
    'اصلاح روزانه': ['ڕاستکردنەوەی ڕۆژانە', 'Vekişîna rojane', 'Daily dip'], 'خرید زیر ۵': ['کڕین لە خوار ٥', 'kirîn li jêr 5', 'long under 5'], 'خرید زیر ۱۰': ['کڕین لە خوار ١٠', 'kirîn li jêr 10', 'long under 10'], 'فروش بالای ۹۵': ['فرۆشتن لە سەرووی ٩٥', 'firotin li jor 95', 'short above 95'], 'فروش بالای ۹۰': ['فرۆشتن لە سەرووی ٩٠', 'firotin li jor 90', 'short above 90'],
    'فارکس: فقط اصلاح روزانه': ['فۆرێکس: تەنها ڕاستکردنەوەی ڕۆژانە', 'Forex: tenê vekişîna rojane', 'Forex: daily dips only'],
    'خرید': ['کڕین', 'Kirîn', 'Long'], 'فروش': ['فرۆشتن', 'Firotin', 'Short'], 'خرید ⚡': ['کڕین ⚡', 'Kirîn ⚡', 'Long ⚡'], 'فروش ⚡': ['فرۆشتن ⚡', 'Firotin ⚡', 'Short ⚡'],
    'خرید باز': ['کڕین کراوەیە', 'Kirîn vekirî ye', 'Long open'], 'فروش باز': ['فرۆشتن کراوەیە', 'Firotin vekirî ye', 'Short open'], 'خرید باز ×#': ['کڕین کراوەیە ×#', 'Kirîn vekirî ye ×#', 'Long open ×#'], 'فروش باز ×#': ['فرۆشتن کراوەیە ×#', 'Firotin vekirî ye ×#', 'Short open ×#'],
    'خرید بالای #': ['کڕین لە سەرووی #', 'Kirîn li jor #', 'Long above #'], 'فروش زیر #': ['فرۆشتن لە خوار #', 'Firotin li jêr #', 'Short below #'],
    'پله‌ی بعد بالای #': ['پلەی داهاتوو لە سەرووی #', 'Gava din li jor #', 'Next step above #'], 'پله‌ی بعد زیر #': ['پلەی داهاتوو لە خوار #', 'Gava din li jêr #', 'Next step below #'],
    'بیشترین ضرر از اینجا #': ['زۆرترین زیان لێرەوە #', 'Zerara herî zêde ji vir #', 'Worst case from here #'], 'کمترین سود از اینجا #': ['کەمترین قازانج لێرەوە #', 'Qezenca herî kêm ji vir #', 'Locked from here #'],
    'سطح # ×#': ['ئاستی # ×#', 'asta # ×#', '# ×#'],
    'روند': ['ڕەوت', 'Trend', 'Trend'], 'جا': ['شوێن', 'Cih', 'Place'], 'هزینه': ['تێچوو', 'Mesref', 'Cost'], 'کارنامه': ['تۆمار', 'Qeyd', 'Record'],
    'سطح': ['ئاست', 'Ast', 'Level'], 'مسیر': ['ئاراستە', 'Alî', 'Path'], 'برخورد': ['بەرکەوتن', 'Lêketin', 'Touch'], 'فاصله': ['دووری', 'Dûrî', 'Away'],
    'موتور': ['بزوێنەر', 'Motor', 'Engine'], 'باز': ['کراوە', 'Vekirî', 'Open'], 'معامله': ['مامەڵە', 'Bazirganî', 'Trades'], 'برد': ['بردنەوە', 'Serketin', 'Win'], 'جمع': ['کۆ', 'Giştî', 'Total'],
    'شکست مکری': ['شکانی مکری', 'Şikestina Mokri', 'Mokri'], 'شکست مکری #': ['شکانی مکری #', 'Şikestina Mokri #', 'Mokri #'], 'پله #': ['پلەی #', 'Gava #', 'Steps #'], 'پله‌ی #': ['پلەی #', 'Gava #', 'Step #'], 'اصلاح': ['ڕاستکردنەوە', 'Vekişîn', 'Dips'], 'اصلاح #': ['ڕاستکردنەوەی #', 'Vekişîna #', 'Dip #'],
    'فاکتور': ['فاکتەر', 'Faktor', 'PF'], 'میانگین': ['تێکڕا', 'Navînî', 'Avg'], 'افت': ['دابەزین', 'Daketin', 'DD'],
    'سود #': ['قازانج #', 'Qezenc #', 'Net #'], 'ریسک بعدی #': ['مەترسیی داهاتوو #', 'Rîska din #', 'Next risk #'], 'آخرین‌ها': ['دوایینەکان', 'Yên dawî', 'Latest'],
    'کارمزد تست را # بگذار': ['کرێی تاقیکردنەوە لەسەر # دابنێ', 'Komîsyona testê bike #', 'Set the test commission to #'],
    'هشدارها': ['ئاگادارییەکان', 'Hişyarî', 'Alerts'], 'ورود خرید': ['چوونە ناو کڕین', 'Ketina kirînê', 'Open Long'], 'ورود فروش': ['چوونە ناو فرۆشتن', 'Ketina firotinê', 'Open Short'],
    'خروج #': ['دەرچوون #', 'Derketin #', 'Closed #'], 'خروج خرید': ['دەرچوون لە کڕین', 'Derketina ji kirînê', 'Closed Long'], 'خروج فروش': ['دەرچوون لە فرۆشتن', 'Derketina ji firotinê', 'Closed Short'], 'خروج # معامله': ['دەرچوون لە # مامەڵە', 'Derketina ji # bazirganiyan', 'Closed # trades'],
    'ریسک‌فری': ['بێ مەترسی', 'Bê rîsk', 'Risk-free'], 'ریسک‌فری: #': ['بێ مەترسی: #', 'Bê rîsk: #', 'Risk-free: #'],
    /* explanations of the panel */
    'طراحی: مهندس امید دباغچی مکری': ['دیزاین: ئەندازیار ئومێد دەباغچی مکری', 'Sêwiran: Endezyar Omid Dabbaghchi Mokri', 'By Omid Dabbaghchi Mokri'],
    'تایم‌فریم چارت و سطح‌های بالاتری که خط‌هایشان بررسی می‌شود': ['تایمفرەیمی چارت و ئەو ئاستە سەرووترانەی هێڵەکانیان دەپشکنرێن', 'Timeframe ya chartê û astên bilindtir ku xetên wan tên nihêrîn', 'Chart timeframe and the higher levels whose lines are used'],
    'نزدیک‌ترین خط: حمایت سطح #': ['نزیکترین هێڵ: پاڵپشتیی ئاستی #', 'Xeta herî nêzîk: piştgiriya asta #', 'Nearest line: support of #'], 'نزدیک‌ترین خط: مقاومت سطح #': ['نزیکترین هێڵ: بەرگریی ئاستی #', 'Xeta herî nêzîk: berxwedana asta #', 'Nearest line: resistance of #'],
    'سه امتیاز: ۳ برخورد یا بیشتر': ['سێ خاڵ: ٣ بەرکەوتن یان زیاتر', 'Sê xal: 3 lêketin an zêdetir', 'Three points: 3 or more touches'], 'کمتر از ۲ ATR تا انتهای روند': ['کەمتر لە ٢ ATR تا کۆتایی ڕەوت', 'kêmtir ji 2 ATR heta dawiya trendê', 'under 2 ATR from the end of the trend'], 'RSI روزانه‌ای که کش نیامده.': ['RSI ی ڕۆژانە کە زۆر نەکشاوە.', 'RSI ya rojane ku zêde nehatiye kişandin.', 'a daily RSI that is not stretched.'],
    'در تست ۳۰ نماد میانگین سیگنال قوی حدود # بود، سیگنال عادی حدود #. سیگنال ضعیف معامله نمی‌شود.': ['لە تاقیکردنەوەی ٣٠ هێمادا تێکڕای سیگناڵی بەهێز نزیکەی # بوو، سیگناڵی ئاسایی نزیکەی #. سیگناڵی لاواز مامەڵەی پێ ناکرێت.', 'Di testa 30 sembolan de navîniya sînyala xurt nêzîkî # bû, ya asayî nêzîkî #. Bi sînyala lawaz bazirganî nayê kirin.', 'Over 30 symbols a strong signal averaged about #, a normal one about #. Weak ones are not traded.'],
    'آخرین کندل بسته‌ی روزانه‌ی بیت‌کوین نسبت به میانگین ۵۰ روزه‌اش. بالای آن فقط خرید و پله، زیر آن فقط فروش.': ['دوایین کەندڵی داخراوی ڕۆژانەی بیتکۆین بەراورد بە تێکڕای ٥٠ ڕۆژەی. لە سەرووی تەنها کڕین و پلە، لە خواری تەنها فرۆشتن.', 'Mûma rojane ya dawî ya girtî ya Bitcoinê li hember navîniya wê ya 50 rojan. Li jor wê tenê kirîn û gav, li jêr wê tenê firotin.', 'The last closed daily Bitcoin candle against its 50-day average. Above it only longs and steps, below it only shorts.'],
    'آخرین کندل بسته‌ی روزانه نسبت به میانگین ۵۰ روزه. پله‌های خرید فقط بالای آن باز می‌شوند. شکست‌های مکری به این فیلتر وابسته نیستند.': ['دوایین کەندڵی داخراوی ڕۆژانە بەراورد بە تێکڕای ٥٠ ڕۆژە. پلەکانی کڕین تەنها لە سەرووی ئەوە دەکرێنەوە. شکانەکانی مکری بەم فلتەرەوە بەند نین.', 'Mûma rojane ya dawî ya girtî li hember navîniya 50 rojan. Gavên kirînê tenê li jor wê vedibin. Şikestinên Mokri ne girêdayî vê fîlterê ne.', 'The last closed daily candle against its 50-day average. New steps open only above it. Mokri breaks do not depend on it.'],
    'RSI # آخرین کندل بسته‌ی روزانه (برای سطح روزانه: هفتگی). برای خرید باید ۵۰ یا بیشتر باشد، برای فروش ۵۰ یا کمتر.': ['ژمارەی RSI # ی دوایین کەندڵی داخراوی ڕۆژانە (بۆ ئاستی ڕۆژانە: هەفتانە). بۆ کڕین دەبێت ٥٠ یان زیاتر بێت، بۆ فرۆشتن ٥٠ یان کەمتر.', 'RSI # ya mûma rojane ya dawî ya girtî (ji bo asta rojane: heftane). Ji bo kirînê divê 50 an zêdetir be, ji bo firotinê 50 an kêmtir.', 'RSI # of the last closed daily candle (weekly for the daily level). 50 or more for a long, 50 or less for a short.'],
    'قیمت چقدر به انتهای روند ۲۰۰ کندل آخر نزدیک است. حداقل: #': ['نرخ چەند لە کۆتایی ڕەوتی ٢٠٠ کەندڵی دوایی نزیکە. لانیکەم: #', 'Biha çiqas nêzîkî dawiya trenda 200 mûmên dawî ye. Herî kêm: #', 'How close price is to the end of the trend of 200 candles. At least: #'],
    'RSI # همین سطح': ['هی هەر ئەم ئاستە: RSI #', 'RSI # ya vê astê bi xwe', 'RSI # of the level itself'],
    'سهم کارمزد رفت‌وبرگشت از ریسک معامله. حداکثر: #': ['پشکی کرێی چوون و هاتنەوە لە مەترسیی مامەڵە. لانیزۆر: #', 'Para komîsyona çûn û hatinê ji rîska bazirganiyê. Herî zêde: #', 'Share of the round-trip cost in the risk. At most: #'],
    'میانگین هر معامله‌ی کاغذی همین سطح روی کل تاریخچه‌اش': ['تێکڕای هەر مامەڵەیەکی کاغەزیی ئەم ئاستە لەسەر هەموو مێژووەکەی', 'Navîniya her bazirganiya li ser kaxezê ya vê astê li ser hemû dîroka wê', 'Average paper trade of this level over its whole history'],
    'میانگین هر معامله‌ی کاغذی این سطح': ['تێکڕای هەر مامەڵەیەکی کاغەزیی ئەم ئاستە', 'Navîniya her bazirganiya li ser kaxezê ya vê astê', 'Average paper trade of this level'],
    'فاصله‌ی قیمت تا نزدیک‌ترین خط': ['دووریی نرخ تا نزیکترین هێڵ', 'Dûriya bihayê heta xeta herî nêzîk', 'Distance from price to the nearest line'], 'تعداد برخورد نزدیک‌ترین خط': ['ژمارەی بەرکەوتنەکانی نزیکترین هێڵ', 'Hejmara lêketinên xeta herî nêzîk', 'Touches of the nearest line'], 'جهت آخرین شکست خط Mokri در این سطح': ['ئاراستەی دوایین شکانی هێڵی Mokri لەم ئاستەدا', 'Aliyê şikestina dawî ya xeta Mokri di vê astê de', 'Direction of the last Mokri break on this level'],
    'کارنامه‌ی مثبت، مجاز': ['تۆماری ئەرێنی، ڕێپێدراوە', 'qeyda erênî, destûr heye', 'positive record, may trade'], 'کارنامه‌ی کوتاه، فعلاً مجاز': ['تۆماری کورت، جارێ ڕێپێدراوە', 'qeyda kurt, niha destûr heye', 'short record, may trade for now'], 'هنوز خودش را ثابت نکرده': ['هێشتا خۆی نەسەلماندووە', 'hîn xwe îspat nekiriye', 'has not proven itself yet'], 'اینجا ضرر داده، معامله نمی‌کند': ['لێرە زیانی کردووە، مامەڵە ناکات', 'li vir zerar kiriye, bazirganî nake', 'has lost here, does not trade'],
    '# معامله‌ی کاغذی': ['# مامەڵەی کاغەزی', '# bazirganiyên li ser kaxezê', '# paper trades'], 'برد #': ['بردنەوە #', 'serketin #', 'won #'], 'جمع #': ['کۆ #', 'Giştî #', 'Total #'], '۳۰ معامله‌ی آخر #': ['٣٠ مامەڵەی دوایی #', '30 bazirganiyên dawî #', 'last 30 #'], '# کندل از آخرین شکست گذشته': ['# کەندڵ لە دوایین شکانەوە تێپەڕیوە', '# mûm ji şikestina dawî derbas bûne', '# candles since the last break'], 'هنوز معامله‌ی کاغذی ندارد': ['هێشتا مامەڵەی کاغەزیی نییە', 'Hîn bazirganiya li ser kaxezê tune ye', 'No paper trade yet'],
    'حمایت #': ['پاڵپشتی #', 'Piştgirî #', 'Support #'], 'مقاومت #': ['بەرگری #', 'Berxwedan #', 'Resistance #'],
    'نتیجه‌ی هر موتور روی همین چارت. R یعنی ریسک همان معامله.': ['ئەنجامی هەر بزوێنەرێک لەسەر هەر ئەم چارتە. R واتە مەترسیی ئەو مامەڵەیە.', 'Encama her motorê li ser vê chartê. R rîska wê bazirganiyê ye.', 'Result of each engine on this chart. R is the risk of that trade.'], 'شکست خط‌های Mokri، خرید و فروش': ['شکانی هێڵەکانی Mokri، کڕین و فرۆشتن', 'Şikestina xetên Mokri, kirîn û firotin', 'Breaks of the Mokri lines, both ways'], 'ساختن پله‌ای پوزیشن در روند، روش ODM': ['دروستکردنی پۆزیشن بە پلە لەگەڵ ڕەوت، شێوازی ODM', 'Avakirina pozîsyonê bi gavan li gel trendê, rêbaza ODM', 'The position is built in steps along the trend (ODM)'], 'خرید دو روز ضعف داخل روند بلندمدت': ['کڕینی دوو ڕۆژی لاوازی لە ناو ڕەوتی درێژخایەندا', 'Kirîna du rojên lawaz di nav trenda dirêj de', 'Buys two weak days inside the long trend'],
    'درصد معامله‌هایی که با سود بسته شدند.': ['ڕێژەی ئەو مامەڵانەی بە قازانج داخران.', 'Rêjeya bazirganiyên ku bi qezencê hatin girtin.', 'Trades closed in profit.'], 'خروج ریسک‌فری نزدیک صفر: #': ['دەرچوونی بێ مەترسیی نزیک سفر: #', 'Derketinên bê rîsk ên nêzîkî sifirê: #', 'Risk-free exits near zero: #'], 'جمع سودها تقسیم بر جمع ضررها، بعد از کارمزد': ['کۆی قازانجەکان دابەش بەسەر کۆی زیانەکان، دوای کرێ', 'Giştiya qezencan parvekirî li giştiya zeraran, piştî komîsyonê', 'Gross profit ÷ gross loss, after commission'], 'میانگین هر معامله. R یعنی پولی که در هر معامله ریسک می‌شود.': ['تێکڕای هەر مامەڵەیەک. R واتە ئەو پارەیەی لە هەر مامەڵەیەکدا دەخرێتە مەترسییەوە.', 'Navîniya her bazirganiyê. R ew pere ye ku di her bazirganiyê de dikeve rîskê.', 'Average trade. R is the money risked in one trade.'], 'بیشترین افت سرمایه': ['زۆرترین دابەزینی سەرمایە', 'Daketina herî zêde ya sermayeyê', 'Maximum drawdown'], 'تعداد معامله‌ها در تاریخچه‌ی این چارت': ['ژمارەی مامەڵەکان لە مێژووی ئەم چارتەدا', 'Hejmara bazirganiyan di dîroka vê chartê de', 'Trades in the history of this chart'],
    'سود خالص بک‌تست روی همین چارت': ['قازانجی پوختی باکتێست لەسەر هەر ئەم چارتە', 'Qezenca safî ya backtestê li ser vê chartê', 'Net profit of the test on this chart'], 'سرمایه زیر قله‌ی خودش است، برای همین معامله‌ی بعد کوچک‌تر شده.': ['سەرمایە لە خوار لووتکەی خۆیەتی، بۆیە مامەڵەی داهاتوو بچووکتر بووە.', 'Sermaye li jêr lûtkeya xwe ye, ji ber vê bazirganiya din biçûktir bû.', 'The equity is below its peak, so the next trade is smaller.'], 'ریسک معامله‌ی بعد از کل سرمایه. سیگنال قوی: #': ['مەترسیی مامەڵەی داهاتوو لە هەموو سەرمایە. سیگناڵی بەهێز: #', 'Rîska bazirganiya din ji hemû sermayeyê. Sînyala xurt: #', 'Risk of the next trade out of the whole equity. Strong signal: #'],
    'نتیجه‌ی ده معامله‌ی آخر، تازه‌ترین اول.': ['ئەنجامی دە مامەڵەی دوایی، نوێترین لە پێشدا.', 'Encama deh bazirganiyên dawî, ya herî nû li pêş.', 'The last ten trades, newest first.'], 'سود': ['قازانج', 'qezenc', 'profit'], 'ضرر': ['زیان', 'zerar', 'loss'], 'نزدیک صفر (ریسک‌فری)': ['نزیک سفر (بێ مەترسی)', 'nêzîkî sifirê (bê rîsk)', 'near zero (risk-free)'],
    'کارمزد فعلی برای این بازار زیاد است: #': ['کرێی ئێستا بۆ ئەم بازاڕە زۆرە: #', 'Komîsyona niha ji bo vê bazarê zêde ye: #', 'The current commission is too high for this market: #'], 'تنظیمات ← Properties ← Commission': ['ڕێکخستنەکان ← Properties ← Commission', 'Mîheng → Properties → Commission', 'Settings → Properties → Commission'],
    'آخرین رویدادهای استراتژی. همین‌ها با هشدار TradingView هم فرستاده می‌شوند.': ['دوایین ڕووداوەکانی ستراتیژییەکە. هەر ئەمانە بە ئاگاداریی TradingView یش دەنێردرێن.', 'Bûyerên dawî yên stratejiyê. Heman tişt bi hişyariya TradingView jî tên şandin.', 'Latest events of the strategy. The TradingView alert sends the same.'],
    'موتور اصلاح: RSI # آخرین کندل بسته‌ی روزانه زیر ۵ و قیمت بالای میانگین ۲۰۰ روزه = خرید. برعکسش بالای ۹۵ و زیر میانگین = فروش. خروج با برگشتن از میانگین ۵ روزه.': ['بزوێنەری ڕاستکردنەوە: RSI # ی دوایین کەندڵی داخراوی ڕۆژانە لە خوار ٥ و نرخ لە سەرووی تێکڕای ٢٠٠ ڕۆژە = کڕین. پێچەوانەکەی لە سەرووی ٩٥ و لە خوار تێکڕا = فرۆشتن. دەرچوون بە گەڕانەوە لە تێکڕای ٥ ڕۆژە.', 'Motora vekişînê: RSI # ya mûma rojane ya dawî ya girtî li jêr 5 û biha li jor navîniya 200 rojan = kirîn. Berevajî wê li jor 95 û li jêr navîniyê = firotin. Derketin bi vegera ji navîniya 5 rojan.', 'The dip engine: RSI # of the last closed daily candle under 5 while price is above the 200-day average = long. Above 95 under the average = short. Out at the 5-day average.'],
    'روند در فارکس سودی بعد از هزینه نداشت، برای همین شکست مکری و پله‌ها اینجا خاموش‌اند. قوی‌ترین نتیجه‌ها در کریپتو، سهام، فلزات و نفت بود.': ['ڕەوت لە فۆرێکسدا دوای تێچوو قازانجی نەبوو، بۆیە شکانی مکری و پلەکان لێرە کوژاونەتەوە. بەهێزترین ئەنجامەکان لە کریپتۆ، پشک، کانزاکان و نەوتدا بوون.', 'Trend di forexê de piştî mesrefê qezenc neda, ji ber vê şikestina Mokri û gav li vir girtî ne. Encamên herî xurt di krîpto, hîse, metal û petrolê de bûn.', 'Trends in forex made no profit after costs, so the Mokri breaks and the steps are off here. The strongest results were in crypto, stocks, metals and oil.'],
    'پیامی که اگر قیمت به استاپ برسد فرستاده می‌شود:': ['ئەو نامەیەی ئەگەر نرخ بگاتە ستۆپ دەنێردرێت:', 'Peyama ku heke biha bigihîje stopê tê şandin:', 'The alert sent if the stop is reached:'], 'پیامی که موقع ورود فرستاده می‌شود:': ['ئەو نامەیەی لە کاتی چوونە ناوەوەدا دەنێردرێت:', 'Peyama ku di dema ketinê de tê şandin:', 'The alert sent at the entry:'],
    'پله‌ی بعد روند با بسته شدن این کندل باز می‌شود، نه با رسیدن قیمت.': ['پلەی داهاتووی ڕەوت بە داخرانی ئەم کەندڵە دەکرێتەوە، نەک بە گەیشتنی نرخ.', 'Gava din a trendê bi girtina vê mûmê vedibe, ne bi gihîştina bihayê.', 'The next trend step opens when this candle closes above, not when price touches it.'], 'ترمز فعال است یا سرمایه کم است، معامله باز نمی‌شود.': ['ڕاگرتن چالاکە یان سەرمایە کەمە، مامەڵە ناکرێتەوە.', 'Fren çalak e an sermaye kêm e, bazirganî venabe.', 'A brake is on or the capital is too small, no trade.'],
    /* explanations of the marks on the chart */
    'خط Mokri سطح #': ['هێڵی Mokri ی ئاستی #', 'Xeta Mokri ya asta #', 'Mokri line of #'], 'شکست خط Mokri سطح #': ['شکانی هێڵی Mokri ی ئاستی #', 'Şikestina xeta Mokri ya asta #', 'Break of the Mokri line of #'], 'حمایت Mokri سطح #': ['پاڵپشتیی Mokri ی ئاستی #', 'Piştgiriya Mokri ya asta #', 'Mokri support of #'], 'مقاومت Mokri سطح #': ['بەرگریی Mokri ی ئاستی #', 'Berxwedana Mokri ya asta #', 'Mokri resistance of #'], '# برخورد': ['# بەرکەوتن', '# lêketin', '# touches'],
    'ورود: #': ['چوونە ناوەوە: #', 'Ketin: #', 'Entry: #'], 'ورود #': ['چوونە ناوەوە #', 'Ketin #', 'Entry #'], 'خروج: #': ['دەرچوون: #', 'Derketin: #', 'Exit: #'], 'استاپ: #': ['ستۆپ: #', 'Stop: #', 'Stop: #'], 'استاپ: # (#)': ['ستۆپ: # (#)', 'Stop: # (#)', 'Stop: # (#)'], 'نتیجه: #': ['ئەنجام: #', 'Encam: #', 'Result: #'], 'قیمت: #': ['نرخ: #', 'Biha: #', 'Price: #'], 'ریسک: #': ['مەترسی: #', 'Rîsk: #', 'Risk: #'], 'حجم: #': ['بڕ: #', 'Qebare: #', 'Size: #'],
    'ریسک‌فری: استاپ پشت قیمت ورود است.': ['بێ مەترسی: ستۆپ لە پشت نرخی چوونە ناوەوەیە.', 'Bê rîsk: stop li pişt bihayê ketinê ye.', 'Risk-free: the stop is beyond the entry.'], 'نتیجه‌ی این پله اگر استاپ بخورد: #': ['ئەنجامی ئەم پلەیە ئەگەر ستۆپ بخوات: #', 'Encama vê gavê heke stop lê bikeve: #', 'Result of this step at its stop: #'], '#٪ این پله اینجا بسته می‌شود': ['#٪ ی ئەم پلەیە لێرە دادەخرێت', '#% ya vê gavê li vir tê girtin', '#% of this step closes here'],
    'اگر قیمت به اینجا برسد معامله باز می‌شود.': ['ئەگەر نرخ بگاتە ئێرە مامەڵە دەکرێتەوە.', 'Heke biha bigihîje vir bazirganî vedibe.', 'The trade opens if price gets here.'], 'اگر کندل این سطح بالای این قیمت بسته شود، پله‌ی بعد با قیمت بازار باز می‌شود.': ['ئەگەر کەندڵی ئەم ئاستە لە سەرووی ئەم نرخە دابخرێت، پلەی داهاتوو بە نرخی بازاڕ دەکرێتەوە.', 'Heke mûma vê astê li jor vî bihayî were girtin, gava din bi bihayê bazarê vedibe.', 'If a candle of this level closes above this price, the next step opens at the market.'],
    'استاپ این معامله': ['ستۆپی ئەم مامەڵەیە', 'Stopa vê bazirganiyê', 'Stop of this trade'], 'سود دو برابر ریسک': ['قازانجی دوو هێندەی مەترسی', 'Qezenca du qat rîskê', 'Profit twice the risk'], 'میانگین ورود همه‌ی پله‌ها و سود باز نسبت به سرمایه': ['تێکڕای چوونە ناوەوەی هەموو پلەکان و قازانجی کراوە بەراورد بە سەرمایە', 'Navîniya ketina hemû gavan û qezenca vekirî li gorî sermayeyê', 'Average entry of all steps and the open profit against the capital']
  };
  var REASON = ['هۆکار: ', 'Sedem: ', 'Reason: '];

  var TOK = /(?:\uD83D[\uDFE1\uDFE2]|\uD83D\uDD34){2,}|[\u25B0\u25B1]+|\u200e?[+\-\u2212]?\d[\d,]*(?:\.\d+)?(?:[%R](?![A-Za-z])|[mhDWM](?![A-Za-z]))?/g;
  var SEP = /(\s{2,}|\n| \u00b7 | \u2192 )/, FA = /[\u0600-\u06FF]/, MISS = {};
  /* one piece of a sentence: what stands before its first letter (an emoji, a mark) stays, the rest is looked up */
  function piece(q, c) {
    var m = /^([^\u0600-\u06FFA-Za-z#]*)([\s\S]*?)(\s*)$/.exec(q), k = m[2], w = Object.prototype.hasOwnProperty.call(W, k) ? W[k][c] : null;
    if (w == null && k.indexOf('دلیل: ') === 0 && !FA.test(k.slice(6))) w = REASON[c] + k.slice(6);
    if (w == null) { MISS[k] = 1; return null; }
    return m[1] + w + m[3];
  }
  function say(s, l) {
    if (typeof s !== 'string' || l === 'fa' || !FA.test(s)) return s;
    var c = COL[l], t = [], bare = s.replace(TOK, function (x) { t.push(x); return '#'; }).replace(/\u200e/g, ''), out = '', n = 0;
    bare.split(SEP).forEach(function (q) {
      var w = FA.test(q) ? piece(q, c) : q; if (w == null) w = q;
      var i = 0, had = (q.match(/#/g) || []).length; w = w.replace(/#/g, function () { return i < had ? t[n + i++] : '#'; });
      n += had; out += w;
    });
    return out;
  }

  /* in the languages written from the left the strategy turns its panel round, as its own English does: the first column
     on the left, not on the right */
  function mirror(t) {
    var n = t.nc === 6 ? 5 : 0; if (!n) return t.cells;
    return t.cells.map(function (c) { if (c.c >= n) return c; var e = c.mc != null ? c.mc : c.c, o = {}, k; for (k in c) o[k] = c[k]; o.c = n - 1 - e; if (c.mc != null) o.mc = n - 1 - c.c; return o; });
  }
  var VIEW = typeof WeakMap === 'function' ? new WeakMap() : null;
  function view(sc, ov) {
    var l = lang(ov); if (!sc || l === 'fa') return sc;
    var c = VIEW && VIEW.get(sc); if (c && c[l]) return c[l];
    function lab(q) { if (!q || !FA.test((q.tx || '') + (q.tt || ''))) return q; var o = {}, k; for (k in q) o[k] = q[k]; if (q.tx) o.tx = say(q.tx, l); if (q.tt) o.tt = say(q.tt, l); return o; }
    var o = {}, k; for (k in sc) o[k] = sc[k];
    if (sc.L) o.L = sc.L.map(lab); if (sc.B) o.B = sc.B.map(lab);
    if (sc.T) o.T = sc.T.map(function (t) { var u = {}, q; for (q in t) u[q] = t[q]; u.cells = (l === 'ckb' ? t.cells : mirror(t)).map(lab); return u; });
    o.lang = l; if (VIEW) { c = c || {}; c[l] = o; VIEW.set(sc, c); }
    return o;
  }
  /* what is left of a visitor's own settings for the server: the language is this file's work */
  function rest(ov) { if (!ov || ov.in_0 == null) return ov; var o = {}, n = 0, k; for (k in ov) if (k !== 'in_0') { o[k] = ov[k]; n++; } return n ? o : null; }

  /* the settings window: the name of each input, its group, its choices and its explanation, in Sorani and Kurmanji. The
     value that is kept and compared stays the script's own (Auto, Full, …): only what is read changes */
  var GR = { '①': ['ڕواڵەت', 'Xuyang'], '②': ['شکانەکانی مکری', 'Şikestinên Mokri'], '③': ['پلەکانی ڕەوت (ODM)', 'Gavên trendê (ODM)'], '④': ['دەرچوون', 'Derketin'], '⑤': ['مەترسی', 'Rîsk'], '⑥': ['پاراستن', 'Ewlehî'], '⑦': ['ئاگاداری', 'Hişyarî'] };
  var IN = {
    0: ['زمان', 'Ziman'],
    1: ['ڕووکار', 'Rûkar', 'خۆکار: لە ڕەنگی پاشبنەمای چارتەوە.', 'Xweber: li gorî rengê paşxana chartê.'],
    2: ['پانێڵی بڕیار', 'Panela biryarê'],
    3: ['شوێن و قەبارە', 'Cih û mezinahî', 'خۆکار: پانێڵەکە لە لای ڕاست دەمێنێتەوە و دەچێتە سەرەوە یان خوارەوە، لەو شوێنەی نرخ و ئامانجەکان بۆشایی زیاتریان هێشتووەتەوە.', 'Xweber: panel li rastê dimîne û diçe jor an jêr, li wir ku biha û armancan zêdetir cih hiştine.'],
    4: ['', ''], 5: ['دەفتەری ئاگادارییەکان', 'Deftera hişyariyan'], 6: ['', ''],
    7: ['هێڵەکانی Mokri و سندووقەکانی Body V', 'Xetên Mokri û qutiyên Body V', 'هەمان هێڵ و سندووقەکانی ئیندیکاتۆری Kurdistani Mokri بۆ تایمفرەیمی چارت.', 'Heman xet û qutiyên indîkatora Kurdistani Mokri ji bo timeframe ya chartê.'],
    8: ['هێڵەکانی ئاستی سەرووتر', 'Xetên astên bilindtir', 'نزیکترین پاڵپشتی و بەرگریی هەر ئاستێکی سەرووتر، بە هێڵێکی پانتر و ناوی تایمفرەیمەکەی.', 'Piştgirî û berxwedana herî nêzîk a her asta bilindtir, bi xeteke firehtir û navê timeframe ya wê.'],
    9: ['نەخشەی چوونە ناوەوەی کەندڵی داهاتوو', 'Nexşeya ketina mûma din'], 10: ['پلیکانەی قازانجی مامەڵەی کراوە', 'Pêpelûka qezenca bazirganiya vekirî'], 11: ['چەند مامەڵەی دوایی بکێشرێت', 'Çend bazirganiyên dawî bên xêzkirin'],
    12: ['ڕەنگی پاڵپشتی · بەرگری', 'Rengê piştgirî · berxwedan'], 13: ['', ''], 14: ['ڕەنگی Body V · ئامانجەکەی', 'Rengê Body V · armanca wê'], 15: ['', ''], 16: ['ڕەنگی کڕین · فرۆشتن', 'Rengê kirîn · firotin'], 17: ['', ''],
    18: ['بزوێنەری شکانی مکری', 'Motora şikestina Mokri'],
    19: ['بێ شکانی سەرەتای هەفتە', 'Bê şikestinên destpêka hefteyê', 'شکانەکانی سەرەتای هەفتە لە تاقیکردنەوەدا زۆر لاوازتر بوون: کریپتۆ یەکشەممە و دووشەممە، پشک و پێوەر دووشەممە (بە کاتی UTC). تەنها بۆ چارتەکانی خوار ڕۆژانە.', 'Şikestinên destpêka hefteyê di testê de gelek lawaztir bûn: krîpto yekşem û duşem, hîse û endeks duşem (bi dema UTC). Tenê ji bo chartên li jêr rojane.'],
    20: ['ئاستەکان', 'Ast', 'خۆکار: تایمفرەیمی چارت لەگەڵ تایمفرەیمەکانی سەرووتر. لە خوار ١٠ خولەک: هێڵی چارتەکە تەنها دەکێشرێت (قازانجەکەی ناگاتە کرێ) و هێڵەکانی ٣٠ خولەک، ٢ و ٤ کاتژمێر مامەڵەیان پێ دەکرێت. ١٠ تا ٥٩ خولەک: ١، ٢ و ٤ کاتژمێر. ١ کاتژمێر: ٢ و ٤ کاتژمێر. لە ٢ کاتژمێرەوە بەرەو سەرەوە: ڕۆژانە. ڕۆژانە: هەفتانە.', 'Xweber: timeframe ya chartê li gel yên bilindtir. Li jêr 10 deqîqeyan: xeta chartê tenê tê xêzkirin (qezenca wê nagihîje komîsyonê) û bi xetên 30 deqîqe, 2 û 4 demjimêr bazirganî tê kirin. 10 heta 59 deqîqe: 1, 2 û 4 demjimêr. 1 demjimêr: 2 û 4 demjimêr. Ji 2 demjimêran ber bi jor: rojane. Rojane: heftane.'],
    21: ['تەنها ئاستی خاوەن تۆماری ئەرێنی', 'Tenê asta bi qeyda erênî', 'هەر ئاستێک لەسەر هەموو مێژووەکەی بێ پارە مامەڵە دەکات. تەنها ئەو ئاستەی کۆی تۆمارەکەی و ٣٠ مامەڵەی دوایی ئەرێنین ڕێگەی مامەڵەی هەیە. هێڵی چارتەکە لە خوار ٣٠ خولەک سەرەتا دەبێت خۆی بسەلمێنێت: ١٠ مامەڵەی کاغەزیی ئەرێنی، و لە خوار ١٠ خولەک ٢٠ مامەڵە بە تێکڕای سەرووی 0.1R.', 'Her ast li ser hemû dîroka xwe bê pere bazirganiyê dike. Tenê asta ku giştiya qeyda wê û 30 bazirganiyên wê yên dawî erênî bin destûra bazirganiyê heye. Xeta chartê li jêr 30 deqîqeyan divê pêşî xwe îspat bike: 10 bazirganiyên erênî yên li ser kaxezê, û li jêr 10 deqîqeyan 20 bazirganî bi navîniya li jor 0.1R.'],
    22: ['کەمترین بەرکەوتنی هێڵ', 'Kêmtirîn lêketina xetê'],
    23: ['دووریی چوونە ناوەوە لە هێڵ (× ATR)', 'Dûriya ketinê ji xetê (× ATR)', 'هەمان پەراوێزی شکان لە Kurdistani Mokri.', 'Heman marja şikestinê ya di Kurdistani Mokri de.'],
    24: ['ئاراستە', 'Alî', 'خۆکار: پشک و پێوەر تەنها کڕین، ئەوانی تر دوولایەنە. فرۆشتنی شکانەکان تەنها لە ئاستی ٤ کاتژمێری و ڕۆژانە، چونکە لە تاقیکردنەوەی ٣٢ هێمای کریپتۆ، کانزا و کاڵادا فرۆشتن لە ئاستە خوارترەکان قازانجی بەردەوامی نەبوو.\nBoth: دوولایەنە لە هەموو بازاڕەکان و لە هەموو ئاستەکان.', 'Xweber: hîse û endeks tenê kirîn, yên din her du alî. Firotina şikestinan tenê ji asta 4 demjimêr û rojane, ji ber ku di testa 32 sembolên krîpto, metal û kelûpelan de firotina ji astên jêrtir qezenca domdar neda.\nBoth: her du alî li hemû bazaran û ji hemû astan.'],
    25: ['پشتڕاستکردنەوەی RSI 17 ی ڕۆژانە یان هەفتانە', 'Piştrastkirina RSI 17 ya rojane an heftane', 'کڕین تەنها کاتێک RSI 17 ی دوایین کەندڵی داخراوی ڕۆژانە ٥٠ یان زیاترە، فرۆشتن بە پێچەوانەوە. بۆ ئاستی ڕۆژانە هەفتانە بەکاردێت.', 'Kirîn tenê dema RSI 17 ya mûma rojane ya dawî ya girtî 50 an zêdetir be, firotin berevajî. Ji bo asta rojane ya heftane tê bikaranîn.'],
    26: ['پشتڕاستکردنەوەی RSI 17 ی خودی ئاستەکە', 'Piştrastkirina RSI 17 ya astê bi xwe'],
    27: ['شوێنی نرخ لە ڕەوتدا ٪', 'Cihê bihayê di trendê de %', 'شوێنی نرخ لە نێوان نزمترین و بەرزترینی ٢٠٠ کەندڵی دوایی ئاستەکە. ٧٥ واتە کڕین تەنها لە چارەکی سەرەوە و فرۆشتن تەنها لە چارەکی خوارەوە. گرنگترین فلتەری ئەم شێوازە.', 'Cihê bihayê di navbera nizmtirîn û bilindtirîna 200 mûmên dawî yên astê de. 75 tê wateya kirîn tenê di çaryeka jorîn de û firotin tenê di çaryeka jêrîn de. Fîltera herî girîng a vê rêbazê.'],
    28: ['کەمترین هێزی سیگناڵ', 'Kêmtirîn hêza sînyalê', 'سێ خاڵ: ٣ بەرکەوتن یان زیاتر، کەمتر لە ٢ ATR تا کۆتایی ڕەوت، RSI ی ڕۆژانە کە هێشتا نەکشاوە. بێ خاڵ = لاواز، یەک یان دوو = ئاسایی، هەر سێ = بەهێز.', 'Sê xal: 3 lêketin an zêdetir, kêmtir ji 2 ATR heta dawiya trendê, RSI ya rojane ku hîn nehatiye kişandin. Bê xal = lawaz, yek an du = asayî, her sê = xurt.'],
    29: ['پلەکانی ڕەوت', 'Gavên trendê', 'هەر جارێک کەندڵی ٤ کاتژمێری یان ڕۆژانە لە سەرووی بەرزترینی ٢٠ کەندڵی پێشوو و سەرووی تێکڕای ٢٠٠ دابخرێت، پلەیەکی کڕین دەکرێتەوە. هەر پلەیەک ستۆپ، قفڵی قازانج و دەرچوونی خۆی هەیە. لە خوار ٤ کاتژمێر: ئاستی ٤ کاتژمێری و ڕۆژانە. لە ٤ کاتژمێرەوە بەرەو سەرەوە: خودی چارت و ڕۆژانە. پێوەرەکان: تەنها ڕۆژانە. لە فۆرێکسدا کوژاوەیە.', 'Her cara ku mûma 4 demjimêr an rojane li jor bilindtirîna 20 mûmên berê û li jor navîniya 200 were girtin, gaveke kirînê vedibe. Her gav stop, kilîta qezencê û derketina xwe heye. Li jêr 4 demjimêran: asta 4 demjimêr û rojane. Ji 4 demjimêran ber bi jor: chart bi xwe û rojane. Endeks: tenê rojane. Di forexê de girtî ye.'],
    30: ['زۆرترین پلە لە هەر ئاستێکدا', 'Herî zêde gav di her astê de'],
    31: ['مەترسیی هەر پلەیەک (× مەترسی)', 'Rîska her gavê (× rîsk)', '٠٫٥ واتە هەر پلەیەک نیوەی مەترسیی مامەڵە. لە ڕۆژانەوە بەرەو سەرەوە تەنها یەک ئاست هەیە، بۆیە دوو هێندە دەبێت.', '0,5 tê wateya her gav nîvê rîska bazirganiyê. Ji rojane ber bi jor tenê yek ast heye, ji ber vê du qat dibe.'],
    32: ['دووریی پلەکان (R)', 'Dûriya gavan (R)'], 33: ['ستۆپی پلە (× ATR)', 'Stopa gavê (× ATR)'], 34: ['قفڵی قازانج: لە (R)، بڕ (R)', 'Kilîta qezencê: ji (R), qas (R)'], 35: ['', ''], 36: ['داخستنی ٪ی پلە لە (R)', 'Girtina % ya gavê li (R)'], 37: ['', ''], 38: ['ستۆپی جووڵاوی پلە (× ATR)', 'Stopa şopîner a gavê (× ATR)'],
    39: ['دۆخی بازاڕ', 'Rewşa bazarê', 'کریپتۆ: کڕین تەنها کاتێک کەندڵی ڕۆژانەی بیتکۆین لە سەرووی تێکڕای ٥٠ ڕۆژەی داخراوە، فرۆشتن تەنها لە خواری. کانزا و وزە: پلەکان تەنها لە سەرووی تێکڕای ٥٠ ڕۆژەی خۆیان. پشک، پێوەر و فۆرێکس پێویستیان بەم فلتەرە نییە.', 'Krîpto: kirîn tenê dema mûma rojane ya Bitcoinê li jor navîniya wê ya 50 rojan hatibe girtin, firotin tenê li jêr wê. Metal û enerjî: gav tenê li jor navîniya xwe ya 50 rojan. Hîse, endeks û forex hewcedarî vê fîlterê nînin.'],
    40: ['کڕین لە ڕاستکردنەوەی ڕۆژانەدا', 'Kirîn di vekişîna rojane de', 'پشک و پێوەر: RSI 2 ی ڕۆژانە لە خوار ١٠ و نرخ لە سەرووی تێکڕای ٢٠٠ ڕۆژە = کڕین. دەرچوون کاتێک ڕۆژێک لە سەرووی بەرزترینی ڕۆژی پێشووی دابخرێت. فۆرێکس توندترە: لە خوار ٥ کڕین، پێچەوانەکەی لە سەرووی ٩٥ فرۆشتن، دەرچوون لە تێکڕای ٥ ڕۆژە. ژمارەی تەنیشت: مەترسی بەراورد بە مەترسیی مامەڵە.', 'Hîse û endeks: RSI 2 ya rojane li jêr 10 û biha li jor navîniya 200 rojan = kirîn. Derketin dema rojek li jor bilindtirîna roja berî xwe were girtin. Forex hişktir e: li jêr 5 kirîn, berevajî wê li jor 95 firotin, derketin ji navîniya 5 rojan. Hejmara kêlekê: rîsk li gorî rîska bazirganiyê.'],
    41: ['', ''], 42: ['ڕەوت لە فۆرێکسدا', 'Trend di forexê de', 'شکانی مکری و پلەکان لە فۆرێکسدا کوژاونەتەوە، چونکە لە تاقیکردنەوەی ١٢ جووتە دراودا لە ٢٠١٠ەوە قازانجیان نەگەیشتە تێچوو. لە فۆرێکسدا تەنها کڕین و فرۆشتنی ڕاستکردنەوەی ڕۆژانە دەکرێت.', 'Şikestina Mokri û gav di forexê de girtî ne, ji ber ku di testa 12 cotên diravan de ji 2010an vir ve qezenca wan negihîşte mesrefê. Di forexê de tenê kirîn û firotina vekişîna rojane tê kirin.'],
    43: ['قفڵی لووتکەی قازانج', 'Kilîta lûtkeya qezencê', 'کە قازانجی کراوە گەورە بوو، ستۆپ وەها بەرز دەبێتەوە کە تەنها بەشێکی کەمی لووتکەی قازانج بگەڕێتەوە. پلە: لە 3R لانیزۆر ٢٥٪، لە 6R لانیزۆر ٢٠٪. شکانی مکری: لە 12R لانیزۆر ٣٠٪، تەنها لە خوار ڕۆژانە.', 'Dema qezenca vekirî mezin bû, stop wisa bilind dibe ku tenê beşeke biçûk a lûtkeya qezencê vegere. Gav: ji 3R herî zêde 25%, ji 6R herî zêde 20%. Şikestina Mokri: ji 12R herî zêde 30%, tenê li jêr rojane.'],
    44: ['بێ مەترسی لە', 'Bê rîsk li', 'کاتێک کەندڵێک بەم بڕە قازانجە (بەراورد بە مەترسی) دابخرێت، ستۆپ دەچێتە پشت نرخی چوونە ناوەوە.', 'Dema mûmek bi vê qezencê (li gorî rîskê) were girtin, stop diçe pişt bihayê ketinê.'],
    45: ['ستۆپی جووڵاو (× ATR ی ئاست)', 'Stopa şopîner (× ATR ya astê)'],
    46: ['دەرچوون بە شکانی هێڵی پێچەوانە', 'Derketin bi şikestina xeta berevajî', 'کاتێک مامەڵە لە قازانجدایە و هێڵی پێچەوانەی هەمان ئاست دەشکێت، دێتە دەرەوە.', 'Dema bazirganî di qezencê de be û xeta berevajî ya heman astê bişkê, derdikeve.'],
    47: ['داخستنی چەند لەسەد لە ئامانجدا', 'Girtina çend ji sedî li armancê', '٠ = هەموو قەبارەکە لەگەڵ ڕەوت دەمێنێتەوە (زۆرترین قازانج لە تاقیکردنەوەدا).', '0 = hemû qebare li gel trendê dimîne (di testê de qezenca herî zêde).'], 48: ['', ''],
    49: ['مەترسیی هەر مامەڵەیەک ٪', 'Rîska her bazirganiyê %'], 50: ['مەترسیی سیگناڵی بەهێز (هێندە)', 'Rîska sînyala xurt (qat)'],
    51: ['مەترسیی ڕەوت لە پێوەر و فۆرێکسدا (×)', 'Rîska trendê di endeks û forexê de (×)', 'ڕەوت لە پێوەر و فۆرێکسدا لاوازترە لە کریپتۆ، پشک و کانزاکان، بۆیە شکان و پلەکان لەواندا بە نیوەی مەترسی دەکرێنەوە. کڕین لە ڕاستکردنەوەدا مەترسیی خۆی هەیە.', 'Trend di endeks û forexê de ji krîpto, hîse û metalan lawaztir e, ji ber vê şikestin û gav di wan de bi nîvê rîskê vedibin. Kirîna di vekişînê de rîska xwe heye.'],
    52: ['سنووری قەبارە (× سەرمایە)', 'Sînorê qebareyê (× sermaye)'],
    53: ['تێچووی هەر لایەک ٪ (٠ = خۆکار)', 'Mesrefa her alî % (0 = xweber)', 'بۆ تۆمار، فلتەری تێچوو و بێ مەترسی. خۆکار: کریپتۆ ٠٫٠٥، فۆرێکس ٠٫٠٠٥، پشک ٠٫٠٢، ئەوانی تر ٠٫٠١. کرێی خودی باکتێست لە تابی Properties دایە.', 'Ji bo qeyd, fîltera mesrefê û bê rîskê. Xweber: krîpto 0,05, forex 0,005, hîse 0,02, yên din 0,01. Komîsyona backtestê bi xwe di tabê Properties de ye.'],
    54: ['زۆرترین پشکی تێچوو لە مەترسی ٪', 'Para herî zêde ya mesrefê ji rîskê %'],
    55: ['ڕۆبۆت هەڵکراوە', 'Bot vekirî ye'], 56: ['وەستانی ڕۆژانە دوای زیان ٪ (٠ = کوژاوە)', 'Rawestana rojane piştî zerarê % (0 = girtî)'],
    57: ['کەمکردنەوەی مەترسی لە دابەزیندا ٪ (٠ = کوژاوە)', 'Kêmkirina rîskê di daketinê de % (0 = girtî)', 'هەرچەند سەرمایە لە لووتکەکەی دابەزێت، مەترسیی مامەڵەی داهاتووش کەمتر دەبێت: لە نیوەی ئەم ژمارەیەدا مەترسی نیوەیە و هەرگیز لە چارەکێک کەمتر نابێت.', 'Her ku sermaye ji lûtkeya xwe dakeve, rîska bazirganiya din jî kêmtir dibe: li nîvê vê hejmarê rîsk nîv e û qet ji çaryekekê kêmtir nabe.'],
    58: ['مامەڵە لە بەرواری', 'Bazirganî ji dîroka'],
    59: ['زمانی نامە', 'Zimanê peyamê', 'فارسی و English بۆ خۆت (مۆبایل، ئیمەیڵ، تێلێگرام). JSON بۆ ڕۆبۆت.\n\nلەسەر چارت ئاگادارییەک دروست بکە، مەرجەکە هەر ئەم ستراتیژییە و «Order fills and alert() function calls» دابنێ. دەقی نامەکە خۆی پڕ دەبێتەوە، مەیگۆڕە: {{strategy.order.alert_message}}', 'فارسی û English ji bo te (mobîl, e-name, Telegram). JSON ji bo botê.\n\nLi ser chartê hişyariyekê çêke, şertê wê vê stratejiyê û «Order fills and alert() function calls» hilbijêre. Nivîsa peyamê bi xwe tê dagirtin, wê neguherîne: {{strategy.order.alert_message}}'],
    60: ['هەواڵی ئامادەبوونی سیگناڵ', 'Hişyariya amadebûna sînyalê', 'کاتێک نرخ لە خاڵی چوونە ناوەوەی هێڵێکی ڕێپێدراو نزیک دەبێتەوە، پێش چوونە ناوەوە هەواڵ دەدات.', 'Dema biha nêzîkî xala ketina xeteke destûrdar bibe, berî ketinê hişyar dike.'],
    61: ['هەواڵی شکانی هێڵی Mokri', 'Hişyariya şikestina xeta Mokri', 'خۆکار: لە خوار ٣٠ خولەک تەنها شکانی ئاستە سەرووترەکان، لە سەرووی ئەوە هەموو ئاستەکان.', 'Xweber: li jêr 30 deqîqeyan tenê şikestina astên bilindtir, li jor wê hemû ast.'],
    62: ['هەواڵی قازانج، بێ مەترسی و ستۆپ', 'Hişyariya qezenc, bê rîsk û stopê'], 63: ['نهێنیی ناو نامەی JSON (ئارەزوومەندانە)', 'Şîfreya di peyama JSON de (bijarte)']
  };
  var CH = { Auto: ['خۆکار', 'Xweber'], Dark: ['تاریک', 'Tarî'], Light: ['ڕووناک', 'Ronî'], Full: ['تەواو', 'Tevahî'], Compact: ['کورت', 'Kurt'], Off: ['کوژاوە', 'Girtî'], 'Top right': ['سەرەوە لای ڕاست', 'Jor rast'], 'Bottom right': ['خوارەوە لای ڕاست', 'Jêr rast'], 'Top left': ['سەرەوە لای چەپ', 'Jor çep'], 'Bottom left': ['خوارەوە لای چەپ', 'Jêr çep'], 'Bottom center': ['خوارەوە ناوەڕاست', 'Jêr navend'],
    Tiny: ['زۆر بچووک', 'Pir biçûk'], Small: ['بچووک', 'Biçûk'], Normal: ['ئاسایی', 'Asayî'], Large: ['گەورە', 'Mezin'], 'Chart only': ['تەنها چارت', 'Tenê chart'], 'Higher only': ['تەنها سەرووتر', 'Tenê yên bilindtir'], Both: ['دوولایەنە', 'Her du alî'], 'Long only': ['تەنها کڕین', 'Tenê kirîn'], 'Short only': ['تەنها فرۆشتن', 'Tenê firotin'], Any: ['هەموو', 'Hemû'], Strong: ['بەهێز', 'Xurt'], 'All levels': ['هەموو ئاستەکان', 'Hemû ast'] };
  /* an input as the settings window shows it: the strategy's own when Persian or English is chosen */
  function input(q, l) {
    var o = {}, k; for (k in q) o[k] = q[k];
    if (q.id === 'in_0' && Array.isArray(q.o)) { o.o = [OPT.fa, OPT.ckb, OPT.kmr, OPT.en]; o.v = OPT[def()]; o.df = OPT[def()]; }
    var c = COL[l]; if (c !== 0 && c !== 1) return o;
    var r = IN[+String(q.id).slice(3)], g = q.g && GR[q.g.charAt(0)];
    if (r) { if (q.t && r[c]) o.t = r[c]; if (q.tt && r[2 + c]) o.tt = r[2 + c]; }
    if (g) o.g = q.g.charAt(0) + ' ' + g[c];
    if (q.id !== 'in_0' && Array.isArray(q.o)) o.on = q.o.map(function (v) { return CH[v] ? CH[v][c] : null; });
    return o;
  }

  P.Mokri = { id: SID, pid: PID, OPT: OPT, lang: lang, def: def, say: say, view: view, rest: rest, input: input, missed: function () { return Object.keys(MISS); }, W: W };
})();
