/* entekhab.net — the market map: large orders across exchanges (/liquidity/).
   Author: Omid Dabbaghchi Mokri.
   Only what the exchanges publish, read by this page while it is open; nothing is estimated or bought from a data vendor.
   1. Big resting orders: the public order books of Binance (spot, kept live by liq.js), Binance futures, Bybit futures,
      OKX spot and Hyperliquid every 10 seconds, and Coinbase every 60 seconds (its whole book, about 1 MB, so phones start with it off). A price level whose orders are worth at
      least the chosen size is a large order. Each one is shown with its exchange, side, price, size, distance from the
      price and how long this page has seen it.
   2. What became of the ones that went: "price reached it" when the exchange's own best price got to that level,
      "pulled" when it vanished while the price was still away from it. Nothing is claimed about why.
   3. Large trades: Binance spot (from liq.js), Binance futures and Bybit futures trade streams, at or above the chosen size.
   3b. Two markers: "refilled" (more traded at a standing level than it showed) and "brief, near the price" (pulled within a minute, within 0.3 % of the price).
   3c. Order book ladder (Binance spot, live) and time & sales (every trade of $1K or more on the three trade streams).
   4. Spot vs futures CVD: dollars bought minus sold by aggressive trades (Binance spot; Binance and Bybit futures) since the page opened.
   5. Each exchange in one row: what it holds within ±1 % of its price on each side, its large orders, and how fresh it is.
   The big orders are drawn as lines on the live heatmap. History starts when the page opens. Not financial advice. */
(function () {
  'use strict';
  var MM = window.MM; if (!MM) return;
  var d = document, T = MM.T, esc = MM.esc, h = MM.h;
  var W = MM.walls = {};

  /* ---------------------------------------------------------------- strings, in the market map's four languages */
  var STR = {
    en: {
      lwT: 'Large orders on the exchanges', lwSub: 'Price levels within 10 % of the price holding at least the chosen size in the public order books of six exchanges, read while this page is open. They are drawn as lines on the heatmap above.',
      lwMin: 'Order size', lwTr: 'Trade size', lwVen: 'Exchanges',
      lwV_bns: 'Binance spot', lwV_bnf: 'Binance futures', lwV_byf: 'Bybit futures', lwV_okx: 'OKX spot', lwV_hl: 'Hyperliquid', lwV_cb: 'Coinbase',
      lwS_bnf: 'Binance F', lwS_bns: 'Binance S', lwS_byf: 'Bybit F', lwS_okx: 'OKX S', lwS_hl: 'Hyperliquid', lwS_cb: 'Coinbase',
      lwEx: 'Exchange', lwSide: 'Side', lwPrice: 'Price', lwSize: 'Size', lwDist: 'From price', lwAge: 'Seen for', lwState: 'State',
      lwBid: 'Buy', lwAsk: 'Sell', lwNew: 'new', lwHeld: 'standing', lwPre: 'at least {t}', lwMid: 'Price now {p}',
      lwNone: 'No order of this size right now. A smaller size shows more.', lwWait: 'Reading the order books…',
      lwGoneT: 'Large orders that went', lwGoneSub: '"Price reached it" means the exchange\'s best price got to that level; "pulled" means it vanished while the price was still away.',
      lwHit: 'price reached it', lwPull: 'pulled', lwStood: 'stood {t}', lwGoneNone: 'None yet.',
      lwTrT: 'Large trades', lwTrSub: 'Single trades at or above the trade size, from the Binance spot, Binance futures and Bybit futures trade streams.', lwTrNone: 'No trade of this size since the page opened.',
      lwBuy: 'Buy', lwSell: 'Sell',
      lwSumT: 'Each exchange', lwSumSub: 'Dollars resting within ±1 % of each exchange\'s own price. A "+" means its book does not reach that far, so the true figure is larger.',
      lwBids: 'Bids ±1 %', lwAsks: 'Asks ±1 %', lwImb: 'Balance', lwBig: 'Large orders', lwRead: 'Read', lwNo: 'not listed / not reachable',
      lwNote: 'An order can be pulled at any moment: a large order is what was there, not a promise. Ages start when this page opened. Hyperliquid publishes only the 20 nearest levels on each side, and Coinbase prices are in US dollars, not USDT.',
      lwSaver: 'Data Saver is on: the books are read every 30 seconds and the trade streams are off.', lwStoodPre: 'stood at least {t}', lwDomT: 'Order book ladder and time & sales', lwDomSub: 'Binance spot book in steps of {s} around the price, refreshed every second; beside it every trade of $1K or more from Binance spot, Binance futures and Bybit futures, newest first (bold: at or above the trade size).', lwTsTime: 'Time', lwIce: 'refilled', lwFlash: 'brief, near the price', lwFlagSub: '"Refilled": more was traded at that level than it showed, and it is still there (Binance spot, Binance futures and Bybit, where trades are published); hidden size refilling it is one possible cause. "Brief, near the price": it stood under a minute and was pulled within 0.3 % of the price. Neither says who placed it or why.', lwCvdT: 'Spot vs futures CVD', lwCvdSub: 'Dollars bought minus dollars sold by aggressive trades since this page opened: Binance spot, and Binance and Bybit futures together. A gap between the two lines shows in which market the buying or selling is happening.', lwCvdS: 'Spot', lwCvdP: 'Futures', lwCvdWait: 'Waiting for the first trades…', lwCvdSpan: 'last {t}', lwDs: '{n}s', lwDm: '{n} min', lwDh: '{n} h'
    },
    fa: {
      lwT: 'سفارش‌های بزرگ در صرافی‌ها', lwSub: 'سطح‌های قیمتی تا ۱۰٪ دورتر از قیمت که در دفتر سفارش عمومی شش صرافی دست‌کم به اندازه‌ی انتخاب‌شده سفارش دارند؛ تا وقتی این صفحه باز است خوانده می‌شوند و روی نقشه‌ی حرارتی بالا به‌صورت خط کشیده می‌شوند.',
      lwMin: 'اندازه‌ی سفارش', lwTr: 'اندازه‌ی معامله', lwVen: 'صرافی‌ها',
      lwV_bns: 'اسپات بایننس', lwV_bnf: 'فیوچرز بایننس', lwV_byf: 'فیوچرز بای‌بیت', lwV_okx: 'اسپات اوکی‌اکس', lwV_hl: 'هایپرلیکوئید', lwV_cb: 'کوین‌بیس',
      lwS_bnf: 'Binance F', lwS_bns: 'Binance S', lwS_byf: 'Bybit F', lwS_okx: 'OKX S', lwS_hl: 'Hyperliquid', lwS_cb: 'Coinbase',
      lwEx: 'صرافی', lwSide: 'سمت', lwPrice: 'قیمت', lwSize: 'حجم', lwDist: 'فاصله تا قیمت', lwAge: 'مدت دیده‌شدن', lwState: 'وضعیت',
      lwBid: 'خرید', lwAsk: 'فروش', lwNew: 'تازه', lwHeld: 'پابرجا', lwPre: 'دست‌کم {t}', lwMid: 'قیمت الان {p}',
      lwNone: 'الان سفارشی به این اندازه نیست. اندازه‌ی کوچک‌تر، سفارش‌های بیشتری نشان می‌دهد.', lwWait: 'در حال خواندن دفترهای سفارش…',
      lwGoneT: 'سفارش‌های بزرگی که رفتند', lwGoneSub: '«قیمت به آن رسید» یعنی بهترین قیمت همان صرافی به آن سطح رسید؛ «برداشته شد» یعنی وقتی قیمت هنوز از آن دور بود ناپدید شد.',
      lwHit: 'قیمت به آن رسید', lwPull: 'برداشته شد', lwStood: '{t} ماند', lwGoneNone: 'هنوز هیچ.',
      lwTrT: 'معامله‌های بزرگ', lwTrSub: 'تک‌معامله‌هایی به اندازه‌ی انتخاب‌شده یا بیشتر، از جریان معامله‌های اسپات بایننس، فیوچرز بایننس و فیوچرز بای‌بیت.', lwTrNone: 'از وقتی صفحه باز شده، معامله‌ای به این اندازه نبوده.',
      lwBuy: 'خرید', lwSell: 'فروش',
      lwSumT: 'هر صرافی', lwSumSub: 'دلارهای منتظر در ±۱٪ قیمت خود هر صرافی. «+» یعنی دفترش تا آنجا نمی‌رسد و رقم واقعی بیشتر است.',
      lwBids: 'خرید ±۱٪', lwAsks: 'فروش ±۱٪', lwImb: 'توازن', lwBig: 'سفارش بزرگ', lwRead: 'خوانده‌شده', lwNo: 'فهرست نشده / در دسترس نیست',
      lwNote: 'هر سفارش هر لحظه می‌تواند برداشته شود؛ سفارش بزرگ یعنی چیزی که آنجا بود، نه قول. مدت‌ها از باز شدن این صفحه شمرده می‌شوند. هایپرلیکوئید فقط ۲۰ سطح نزدیک هر سمت را منتشر می‌کند و قیمت کوین‌بیس به دلار آمریکاست، نه تتر.',
      lwSaver: 'صرفه‌جویی داده روشن است: دفترها هر ۳۰ ثانیه خوانده می‌شوند و جریان معامله‌ها خاموش است.', lwStoodPre: 'دست‌کم {t} ماند', lwDomT: 'دفتر سفارش پله‌ای و نوار معاملات', lwDomSub: 'دفتر اسپات بایننس در پله‌های {s} دور قیمت، هر ثانیه تازه می‌شود؛ کنارش هر معاملهٔ ۱ هزار دلار به بالا از اسپات بایننس، فیوچرز بایننس و فیوچرز بای‌بیت، تازه‌ترین بالا (پررنگ: به اندازهٔ معاملهٔ انتخاب‌شده یا بیشتر).', lwTsTime: 'زمان', lwIce: 'دوباره پر شد', lwFlash: 'کوتاه، نزدیک قیمت', lwFlagSub: '«دوباره پر شد»: در همان سطح بیشتر از اندازهٔ نمایش‌داده‌شده معامله شد و سفارش هنوز سر جایش است (اسپات بایننس، فیوچرز بایننس و بای‌بیت، که معامله‌هایشان منتشر می‌شود)؛ یکی از دلیل‌های ممکن، حجم پنهانی است که آن را پر می‌کند. «کوتاه، نزدیک قیمت»: کمتر از یک دقیقه ماند و در فاصلهٔ ۰٫۳٪ از قیمت برداشته شد. هیچ‌کدام نمی‌گوید چه کسی و چرا آن را گذاشت.', lwCvdT: 'CVD اسپات در برابر فیوچرز', lwCvdSub: 'دلارهای خرید منهای فروشِ معامله‌های تهاجمی از وقتی این صفحه باز شده: اسپات بایننس، و فیوچرز بایننس و بای‌بیت با هم. فاصله‌ی دو خط نشان می‌دهد خرید یا فروش در کدام بازار دارد اتفاق می‌افتد.', lwCvdS: 'اسپات', lwCvdP: 'فیوچرز', lwCvdWait: 'منتظر اولین معامله‌ها…', lwCvdSpan: '{t} اخیر', lwDs: '{n} ثانیه', lwDm: '{n} دقیقه', lwDh: '{n} ساعت'
    },
    ckb: {
      lwT: 'داواکارییە گەورەکان لە ئاڵوگۆڕخانەکان', lwSub: 'ئەو ئاستانەی نرخ تا ١٠٪ دوور لە نرخ کە لە دەفتەری داواکاریی گشتیی شەش ئاڵوگۆڕخانەدا لانیکەم بە قەبارەی هەڵبژێردراو داواکارییان هەیە؛ تا ئەم پەڕەیە کراوە بێت دەخوێندرێنەوە و وەک هێڵ لەسەر نەخشەی گەرمیی سەرەوە دەکێشرێن.',
      lwMin: 'قەبارەی داواکاری', lwTr: 'قەبارەی مامەڵە', lwVen: 'ئاڵوگۆڕخانەکان',
      lwV_bns: 'سپۆتی بایننس', lwV_bnf: 'فیوچەرزی بایننس', lwV_byf: 'فیوچەرزی بایبیت', lwV_okx: 'سپۆتی ئۆکەیئێکس', lwV_hl: 'هایپەرلیکوید', lwV_cb: 'کۆینبەیس',
      lwS_bnf: 'Binance F', lwS_bns: 'Binance S', lwS_byf: 'Bybit F', lwS_okx: 'OKX S', lwS_hl: 'Hyperliquid', lwS_cb: 'Coinbase',
      lwEx: 'ئاڵوگۆڕخانە', lwSide: 'لا', lwPrice: 'نرخ', lwSize: 'قەبارە', lwDist: 'دووری لە نرخ', lwAge: 'ماوەی بینین', lwState: 'دۆخ',
      lwBid: 'کڕین', lwAsk: 'فرۆشتن', lwNew: 'نوێ', lwHeld: 'ماوە', lwPre: 'لانیکەم {t}', lwMid: 'نرخی ئێستا {p}',
      lwNone: 'ئێستا داواکارییەک بەم قەبارەیە نییە. قەبارەیەکی بچووکتر زیاتر پیشان دەدات.', lwWait: 'خەریکی خوێندنەوەی دەفتەرەکانی داواکارییە…',
      lwGoneT: 'داواکارییە گەورەکانی ڕۆیشتن', lwGoneSub: '«نرخ گەیشتە سەری» واتە باشترین نرخی هەمان ئاڵوگۆڕخانە گەیشتە ئەو ئاستە؛ «هەڵگیرا» واتە کاتێک نرخ هێشتا لێی دوور بوو ون بوو.',
      lwHit: 'نرخ گەیشتە سەری', lwPull: 'هەڵگیرا', lwStood: '{t} مایەوە', lwGoneNone: 'هێشتا هیچ.',
      lwTrT: 'مامەڵە گەورەکان', lwTrSub: 'تاکە مامەڵەکان بە قەبارەی هەڵبژێردراو یان زیاتر، لە ڕەوتی مامەڵەکانی سپۆتی بایننس، فیوچەرزی بایننس و فیوچەرزی بایبیت.', lwTrNone: 'لەو کاتەوەی پەڕەکە کراوەتەوە، مامەڵەیەک بەم قەبارەیە نەبووە.',
      lwBuy: 'کڕین', lwSell: 'فرۆشتن',
      lwSumT: 'هەر ئاڵوگۆڕخانەیەک', lwSumSub: 'ئەو دۆلارانەی لە ±١٪ی نرخی خودی هەر ئاڵوگۆڕخانەیەک چاوەڕێن. «+» واتە دەفتەرەکەی ناگاتە ئەوێ و ژمارەی ڕاستی زیاترە.',
      lwBids: 'کڕین ±١٪', lwAsks: 'فرۆشتن ±١٪', lwImb: 'هاوسەنگی', lwBig: 'داواکاریی گەورە', lwRead: 'خوێندراوە', lwNo: 'لیست نەکراوە / بەردەست نییە',
      lwNote: 'هەر داواکارییەک هەر کاتێک دەتوانرێت هەڵبگیرێت؛ داواکاریی گەورە واتە ئەوەی لەوێ بوو، نەک بەڵێن. ماوەکان لە کرانەوەی ئەم پەڕەیەوە دەژمێردرێن. هایپەرلیکوید تەنها ٢٠ ئاستی نزیکی هەر لایەک بڵاو دەکاتەوە و نرخی کۆینبەیس بە دۆلاری ئەمریکییە، نەک تێتەر.',
      lwSaver: 'پاشەکەوتی داتا هەڵکراوە: دەفتەرەکان هەر ٣٠ چرکە جارێک دەخوێندرێنەوە و ڕەوتی مامەڵەکان کوژاوەیە.', lwStoodPre: 'لانیکەم {t} مایەوە', lwDomT: 'دەفتەری داواکاریی پلەیی و نەواری مامەڵەکان', lwDomSub: 'دەفتەری سپۆتی بایننس بە پلەی {s} لە دەوری نرخ، هەموو چرکەیەک نوێ دەبێتەوە؛ لە تەنیشتی هەموو مامەڵەیەکی ١ هەزار دۆلار بەرەوسەر لە سپۆتی بایننس، فیوچەرزی بایننس و فیوچەرزی بایبیت، نوێترین لە سەرەوە (ئەستوور: بە قەبارەی مامەڵەی هەڵبژێردراو یان زیاتر).', lwTsTime: 'کات', lwIce: 'دووبارە پڕ بووەوە', lwFlash: 'کورت، نزیک نرخ', lwFlagSub: '«دووبارە پڕ بووەوە»: لە هەمان ئاستدا زیاتر لە قەبارەی پیشاندراو مامەڵە کرا و داواکارییەکە هێشتا لە شوێنی خۆیەتی (سپۆتی بایننس، فیوچەرزی بایننس و بایبیت، کە مامەڵەکانیان بڵاو دەکرێنەوە)؛ یەکێک لە هۆکارە ئەگەرییەکان قەبارەیەکی شاراوەیە کە پڕی دەکاتەوە. «کورت، نزیک نرخ»: کەمتر لە خولەکێک مایەوە و لە دووریی ٠٫٣٪ی نرخدا هەڵگیرا. هیچیان ناڵێت کێ و بۆچی دایناوە.', lwCvdT: 'CVDی سپۆت بەرامبەر فیوچەرز', lwCvdSub: 'دۆلاری کڕین کەمکراو لە فرۆشتنی مامەڵە هێرشبەرەکان لەو کاتەوەی ئەم پەڕەیە کراوەتەوە: سپۆتی بایننس، و فیوچەرزی بایننس و بایبیت پێکەوە. دووریی نێوان دوو هێڵەکە پیشان دەدات کڕین یان فرۆشتن لە کام بازاڕدا ڕوودەدات.', lwCvdS: 'سپۆت', lwCvdP: 'فیوچەرز', lwCvdWait: 'چاوەڕێی یەکەم مامەڵەکانە…', lwCvdSpan: '{t}ی دوایی', lwDs: '{n} چرکە', lwDm: '{n} خولەک', lwDh: '{n} کاتژمێر'
    },
    ar: {
      lwT: 'الأوامر الكبيرة في المنصات', lwSub: 'مستويات سعرية ضمن 10٪ من السعر تحمل أوامر بالحجم المختار على الأقل في دفاتر الأوامر العامة لست منصات، تُقرأ ما دامت هذه الصفحة مفتوحة، وتُرسم خطوطًا على الخريطة الحرارية أعلاه.',
      lwMin: 'حجم الأمر', lwTr: 'حجم الصفقة', lwVen: 'المنصات',
      lwV_bns: 'بينانس الفوري', lwV_bnf: 'بينانس للعقود', lwV_byf: 'بايبت للعقود', lwV_okx: 'OKX الفوري', lwV_hl: 'هايبرليكويد', lwV_cb: 'كوينبيس',
      lwS_bnf: 'Binance F', lwS_bns: 'Binance S', lwS_byf: 'Bybit F', lwS_okx: 'OKX S', lwS_hl: 'Hyperliquid', lwS_cb: 'Coinbase',
      lwEx: 'المنصة', lwSide: 'الجانب', lwPrice: 'السعر', lwSize: 'الحجم', lwDist: 'البعد عن السعر', lwAge: 'مدة الظهور', lwState: 'الحالة',
      lwBid: 'شراء', lwAsk: 'بيع', lwNew: 'جديد', lwHeld: 'قائم', lwPre: '{t} على الأقل', lwMid: 'السعر الآن {p}',
      lwNone: 'لا يوجد أمر بهذا الحجم الآن. حجم أصغر يُظهر المزيد.', lwWait: 'جارٍ قراءة دفاتر الأوامر…',
      lwGoneT: 'أوامر كبيرة اختفت', lwGoneSub: '«وصل إليه السعر» يعني أن أفضل سعر في المنصة نفسها بلغ ذلك المستوى؛ «سُحب» يعني أنه اختفى والسعر ما زال بعيدًا عنه.',
      lwHit: 'وصل إليه السعر', lwPull: 'سُحب', lwStood: 'بقي {t}', lwGoneNone: 'لا شيء بعد.',
      lwTrT: 'صفقات كبيرة', lwTrSub: 'صفقات منفردة بالحجم المختار أو أكبر، من تدفقات صفقات بينانس الفوري وبينانس للعقود وبايبت للعقود.', lwTrNone: 'لا صفقة بهذا الحجم منذ فتح الصفحة.',
      lwBuy: 'شراء', lwSell: 'بيع',
      lwSumT: 'كل منصة', lwSumSub: 'الدولارات المعلّقة ضمن ±1٪ من سعر كل منصة. «+» تعني أن دفترها لا يصل إلى هناك، فالرقم الحقيقي أكبر.',
      lwBids: 'شراء ±1٪', lwAsks: 'بيع ±1٪', lwImb: 'التوازن', lwBig: 'أوامر كبيرة', lwRead: 'قُرئ', lwNo: 'غير مدرج / غير متاح',
      lwNote: 'يمكن سحب أي أمر في أي لحظة: الأمر الكبير هو ما كان هناك، لا وعدًا. تبدأ المدد من فتح هذه الصفحة. هايبرليكويد ينشر أقرب 20 مستوى فقط في كل جانب، وأسعار كوينبيس بالدولار الأمريكي لا بـ USDT.',
      lwSaver: 'توفير البيانات مفعّل: تُقرأ الدفاتر كل 30 ثانية وتدفقات الصفقات متوقفة.', lwStoodPre: 'بقي {t} على الأقل', lwDomT: 'سلّم دفتر الأوامر وشريط الصفقات', lwDomSub: 'دفتر بينانس الفوري بدرجات {s} حول السعر، يُحدَّث كل ثانية؛ وبجانبه كل صفقة بألف دولار فأكثر من بينانس الفوري وعقود بينانس وبايبت، الأحدث أولًا (عريض: بالحجم المختار أو أكبر).', lwTsTime: 'الوقت', lwIce: 'أُعيد ملؤه', lwFlash: 'قصير، قرب السعر', lwFlagSub: '«أُعيد ملؤه»: جرى تداول أكثر من الحجم المعروض عند ذلك المستوى وما زال الأمر قائمًا (بينانس الفوري وعقود بينانس وبايبت، حيث تُنشر الصفقات)؛ من الأسباب المحتملة حجم مخفي يعيد ملأه. «قصير، قرب السعر»: بقي أقل من دقيقة وسُحب على بعد ٠٫٣٪ من السعر. لا تقول أيٌّ منهما من وضعه أو لماذا.', lwCvdT: 'CVD الفوري مقابل العقود', lwCvdSub: 'دولارات الشراء ناقص البيع للصفقات الهجومية منذ فتح هذه الصفحة: بينانس الفوري، وعقود بينانس وبايبت معًا. الفجوة بين الخطين تُظهر في أي سوق يجري الشراء أو البيع.', lwCvdS: 'الفوري', lwCvdP: 'العقود', lwCvdWait: 'بانتظار أولى الصفقات…', lwCvdSpan: 'آخر {t}', lwDs: '{n} ث', lwDm: '{n} د', lwDh: '{n} س'
    }
  };
  if (MM.STRINGS) Object.keys(STR).forEach(function (l) { var o = MM.STRINGS[l] = MM.STRINGS[l] || {}; Object.keys(STR[l]).forEach(function (k) { if (o[k] == null) o[k] = STR[l][k]; }); });

  /* ---------------------------------------------------------------- the books, and turning each answer into [[price, qty]] */
  function f(v) { v = +v; return isFinite(v) ? v : NaN; }
  function rows(a, pk, qk) {
    var o = []; if (!Array.isArray(a)) return o;
    for (var i = 0; i < a.length && o.length < 6000; i++) {
      var r = a[i]; if (!r) continue;
      var p = f(pk != null ? r[pk] : r[0]), q = f(qk != null ? r[qk] : r[1]);
      if (p > 0 && q > 0) o.push([p, q]);
    }
    return o;
  }
  function post(url, body, ms) {
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, ms || 12000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c ? c.signal : undefined })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  var VEN = {
    bns: { every: 10 },                                                  /* read from liq.js's live Binance spot book */
    bnf: { every: 10, read: function (c) { return MM.getJSON('https://fapi.binance.com/fapi/v1/depth?symbol=' + c.bn + '&limit=1000', 12000).then(function (j) { return j && Array.isArray(j.bids) ? { b: rows(j.bids), a: rows(j.asks) } : null; }); } },
    byf: { every: 10, read: function (c) { return MM.getJSON('https://api.bybit.com/v5/market/orderbook?category=linear&symbol=' + c.bn + '&limit=500', 12000).then(function (j) { var r = j && j.retCode === 0 && j.result; return r && Array.isArray(r.b) ? { b: rows(r.b), a: rows(r.a) } : null; }); } },
    okx: { every: 10, read: function (c) { return MM.getJSON('https://www.okx.com/api/v5/market/books?instId=' + c.s + '-USDT&sz=400', 12000).then(function (j) { var r = j && j.code === '0' && Array.isArray(j.data) && j.data[0]; return r && Array.isArray(r.bids) ? { b: rows(r.bids), a: rows(r.asks) } : null; }); } },
    hl: { every: 10, read: function (c) { return post('https://api.hyperliquid.xyz/info', { type: 'l2Book', coin: c.s }, 12000).then(function (j) { var L = j && j.levels; return Array.isArray(L) && L.length === 2 ? { b: rows(L[0], 'px', 'sz'), a: rows(L[1], 'px', 'sz') } : null; }); } },
    cb: { every: 60, read: function (c) { return MM.getJSON('https://api.exchange.coinbase.com/products/' + c.s + '-USD/book?level=2', 20000).then(function (j) { return j && Array.isArray(j.bids) ? { b: rows(j.bids), a: rows(j.asks) } : null; }); } }
  };
  var VK = ['bns', 'bnf', 'byf', 'okx', 'hl', 'cb'];
  var OSZ = [5e4, 1e5, 2.5e5, 5e5, 1e6, 2e6, 5e6, 1e7], TSZ = [1e4, 2.5e4, 5e4, 1e5, 2.5e5, 5e5, 1e6];
  function defO(s) { return s === 'BTC' ? 1e6 : s === 'ETH' ? 5e5 : 1e5; }
  function defT(s) { return s === 'BTC' ? 2.5e5 : s === 'ETH' ? 1e5 : 2.5e4; }

  /* ---------------------------------------------------------------- the pure part (also run by the tests) */
  /* one book → its best prices, the levels at or above min dollars, and dollars within ±1 % of its own mid */
  function scan(B, min) {
    if (!B || !B.b.length || !B.a.length) return null;
    var bb = -Infinity, ba = Infinity, i;
    for (i = 0; i < B.b.length; i++) if (B.b[i][0] > bb) bb = B.b[i][0];
    for (i = 0; i < B.a.length; i++) if (B.a[i][0] < ba) ba = B.a[i][0];
    if (!(bb > 0 && ba > 0)) return null;
    var mid = (bb + ba) / 2, lo = mid * 0.99, hi = mid * 1.01, far = 0.1 * mid, b1 = 0, a1 = 0, minB = Infinity, maxA = -Infinity, big = [];   /* large orders: within 10 % of the price */
    B.b.forEach(function (r) { var u = r[0] * r[1]; if (r[0] >= lo) b1 += u; if (r[0] < minB) minB = r[0]; if (u >= min && mid - r[0] <= far) big.push({ s: 'b', p: r[0], u: u }); });
    B.a.forEach(function (r) { var u = r[0] * r[1]; if (r[0] <= hi) a1 += u; if (r[0] > maxA) maxA = r[0]; if (u >= min && r[0] - mid <= far) big.push({ s: 'a', p: r[0], u: u }); });
    return { bb: bb, ba: ba, mid: mid, b1: b1, a1: a1, fullB: minB <= lo, fullA: maxA >= hi, big: big };
  }
  /* a new reading of venue v against what was seen before. A level that is gone was "reached" when this venue's best
     price has got to it (a bid at or above the best bid, an ask at or below the best ask), otherwise it was "pulled". */
  function track(M, v, sc, now, first) {
    var seen = {}, gone = [];
    sc.big.forEach(function (x) {
      var k = v + '|' + x.s + '|' + x.p, o = M[k];
      if (o) { o.u = x.u; o.last = now; if (x.u > o.peak) o.peak = x.u; if (!o.ice && o.tq >= o.peak && o.u >= o.peak * .7) o.ice = true; }
      else M[k] = { k: k, v: v, s: x.s, p: x.p, u: x.u, peak: x.u, first: now, last: now, pre: !!first };
      seen[k] = 1;
    });
    Object.keys(M).forEach(function (k) {
      var o = M[k]; if (o.v !== v || seen[k]) return;
      var hit = o.s === 'b' ? sc.bb <= o.p : sc.ba >= o.p;
      var mp = (sc.bb + sc.ba) / 2, near = isFinite(mp) && mp > 0 && Math.abs(o.p / mp - 1) <= .003;
      gone.push({ v: v, s: o.s, p: o.p, u: o.peak, first: o.first, t: now, pre: o.pre, why: hit ? 'hit' : 'pull', ice: !!o.ice, flash: !hit && !o.pre && now - o.first < 60000 && near });
      delete M[k];
    });
    return gone;
  }
  function tradeRow(v, p, q, buy, t) { p = f(p); q = f(q); return p > 0 && q > 0 ? { v: v, p: p, u: p * q, b: !!buy, t: f(t) || Date.now() } : null; }
  W.scan = scan; W.track = track; W.tradeRow = tradeRow; W.VK = VK;

  /* ---------------------------------------------------------------- in the page */
  var st = null;
  function cfgOf(s) {
    var all = MM.store.get('ek_mm_lw', {}) || {}, c = all[s] || {}, ven = all.ven || {};
    var o = { min: OSZ.indexOf(+c.min) >= 0 ? +c.min : defO(s), tr: TSZ.indexOf(+c.tr) >= 0 ? +c.tr : defT(s), ven: {} };
    /* Coinbase only publishes its whole book (about 1 MB a reading), so phones start with it off; a tap turns it on */
    VK.forEach(function (v) { o.ven[v] = typeof ven[v] === 'boolean' ? ven[v] : v === 'cb' ? !(window.innerWidth < 700) : true; });
    return o;
  }
  function saveCfg() {
    if (!st) return; var all = MM.store.get('ek_mm_lw', {}) || {};
    all[st.c.s] = { min: st.cfg.min, tr: st.cfg.tr }; all.ven = st.cfg.ven; MM.store.set('ek_mm_lw', all);
  }
  function live() { return !MM.saver() && 'WebSocket' in window; }
  function readVen(v) {
    if (!st || !st.cfg.ven[v] || d.hidden) return;
    var c = st.c, me = st.gen, S = st.stat[v] = st.stat[v] || {};
    var got = v === 'bns'
      ? Promise.resolve(st.getBook && st.getBook()).then(function (B) { if (!B || !B.ready) return null; var s = B.snap(); return { b: s.bids, a: s.asks }; })
      : VEN[v].read(c);
    got.then(function (B) {
      if (!st || st.gen !== me) return;
      var sc = scan(B, st.cfg.min);
      if (!sc) {
        if (v !== 'bns') { S.ok = false; S.t = Date.now(); }
        else if (!S.had && (S.tries = (S.tries || 0) + 1) < 25) setTimeout(function () { if (st && st.gen === me) readVen('bns'); }, 1500);   /* the live book is still loading */
        paintSoon(); return;
      }
      var first = !S.ok && !S.had;
      S.ok = true; S.had = true; S.t = Date.now(); S.sc = sc;
      var g = track(st.M, v, sc, S.t, first);
      if (g.length) { st.gone = g.concat(st.gone).slice(0, 40); }
      paintSoon(); kickHeat();
    }, function () { if (!st || st.gen !== me) return; S.ok = false; S.t = Date.now(); paintSoon(); });
  }
  function startPolls() {
    stopPolls(); if (!st) return;
    VK.forEach(function (v) {
      var ms = (live() ? VEN[v].every : Math.max(30, VEN[v].every)) * 1000;
      readVen(v); st.timers.push(setInterval(function () { readVen(v); }, ms));
    });
  }
  function stopPolls() { if (st) { st.timers.forEach(clearInterval); st.timers = []; } }

  /* large trades: Binance futures and Bybit futures streams here; Binance spot comes from liq.js through W.trade */
  function addTrade(x) {
    if (!st || !x) return;
    if (x.u >= 1000) { st.ts.unshift(x); if (st.ts.length > 40) st.ts.length = 40; }
    for (var key in st.M) { var o = st.M[key]; if (o.v === x.v && o.p === x.p && (o.s === 'b') === !x.b) o.tq = (o.tq || 0) + x.u; }   /* traded at a standing level: a sell hits bids, a buy lifts asks */
    if (st.cv) { var k = x.v === 'bns' ? 's' : 'p'; st.cv[k] += x.b ? x.u : -x.u; st.cv.n[k] = 1; }   /* every trade counts toward the CVD */
    if (x.u < st.cfg.tr) return;
    st.trades.unshift(x); if (st.trades.length > 60) st.trades.length = 60; paintSoon();
  }
  W.trade = function (v, t) { if (st && t) addTrade({ v: v, p: t.p, u: t.u, b: t.b, t: t.T || Date.now() }); };
  function openWS() {
    closeWS(); if (!st || !live() || d.hidden) return;
    var sym = st.c.bn, me = st.gen;
    if (st.cfg.ven.bnf) {
      try {
        var b = new WebSocket('wss://fstream.binance.com/ws/' + sym.toLowerCase() + '@aggTrade');
        b.onmessage = function (e) { if (!st || st.gen !== me) return; try { var x = JSON.parse(e.data); addTrade(tradeRow('bnf', x.p, x.q, !x.m, x.T)); } catch (er) { } };
        st.ws.push(b);
      } catch (e) { }
    }
    if (st.cfg.ven.byf) {
      try {
        var y = new WebSocket('wss://stream.bybit.com/v5/public/linear'), ping = 0;
        y.onopen = function () { try { y.send(JSON.stringify({ op: 'subscribe', args: ['publicTrade.' + sym] })); } catch (e) { } ping = setInterval(function () { try { y.send('{"op":"ping"}'); } catch (e) { } }, 20000); };
        y.onmessage = function (e) {
          if (!st || st.gen !== me) return;
          try { var j = JSON.parse(e.data); if (Array.isArray(j.data) && /^publicTrade\./.test(j.topic || '')) j.data.forEach(function (x) { addTrade(tradeRow('byf', x.p, x.v, x.S === 'Buy', x.T)); }); } catch (er) { }
        };
        y.onclose = function () { clearInterval(ping); };
        st.ws.push(y);
      } catch (e) { }
    }
  }
  function closeWS() { if (st) { st.ws.forEach(function (w) { try { w.close(); } catch (e) { } }); st.ws = []; } }

  /* ---------------------------------------------------------------- lines on the heatmap (called by liq.js while it draws) */
  W.paint = function (x, Y, plotW, H) {
    if (!st) return;
    var act = Object.keys(st.M).map(function (k) { return st.M[k]; }).filter(function (o) { return st.cfg.ven[o.v]; })
      .sort(function (a, b) { return b.u - a.u; }).slice(0, 12), used = [];
    if (!act.length) return;
    x.save(); x.font = '600 10.5px "Space Grotesk",Vazirmatn,sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.direction = 'ltr';
    act.forEach(function (o) {
      var y = Y(o.p); if (!(y > 2 && y < H - 2)) return;
      var col = o.s === 'b' ? '52,211,153' : '255,90,77';
      x.strokeStyle = 'rgba(' + col + ',.85)'; x.lineWidth = 1; x.setLineDash([5, 4]);
      x.beginPath(); x.moveTo(0, Math.round(y) + 0.5); x.lineTo(plotW, Math.round(y) + 0.5); x.stroke(); x.setLineDash([]);
      if (used.some(function (u) { return Math.abs(u - y) < 14; })) return; used.push(y);
      var t = MM.fmtUsd(o.u) + ' · ' + T('lwS_' + o.v), tw = x.measureText(t).width + 10;
      x.fillStyle = 'rgba(11,11,12,.86)'; x.fillRect(6, y - 8, tw, 16);
      x.fillStyle = 'rgb(' + col + ')'; x.fillText(t, 11, y + 0.5);
    });
    x.restore();
  };
  function kickHeat() { if (st && st.kick) st.kick(); }

  /* ---------------------------------------------------------------- the card */
  var pT = 0;
  function paintSoon() { if (!st || pT) return; pT = setTimeout(function () { pT = 0; paint(); }, 300); }
  function age(t) { return MM.ago(t); }
  function dur(ms) { var s = Math.max(1, Math.round(ms / 1000)); return s < 60 ? T('lwDs', { n: MM.loc(s) }) : s < 3600 ? T('lwDm', { n: MM.loc(Math.round(s / 60)) }) : T('lwDh', { n: MM.loc((s / 3600).toFixed(1)) }); }
  function since(t0) { return dur(Date.now() - t0); }
  function mid() {
    var b = st.stat.bns && st.stat.bns.sc; if (b) return b.mid;
    for (var i = 0; i < VK.length; i++) { var s = st.stat[VK[i]]; if (s && s.ok && s.sc) return s.sc.mid; }
    return NaN;
  }
  function paint() {
    if (!st || !st.box || !d.body.contains(st.box)) return;
    var m = mid(), any = VK.some(function (v) { return st.stat[v] && st.stat[v].ok; });
    /* large orders now */
    var act = Object.keys(st.M).map(function (k) { return st.M[k]; }).filter(function (o) { return st.cfg.ven[o.v]; });
    var asks = act.filter(function (o) { return o.s === 'a'; }).sort(function (a, b) { return b.u - a.u; }).slice(0, 12).sort(function (a, b) { return b.p - a.p; });
    var bids = act.filter(function (o) { return o.s === 'b'; }).sort(function (a, b) { return b.u - a.u; }).slice(0, 12).sort(function (a, b) { return b.p - a.p; });
    var row = function (o) {
      var dist = isFinite(m) ? (o.p / m - 1) * 100 : NaN, isNew = Date.now() - o.first < 60000 && !o.pre;
      return '<tr class="' + (o.s === 'b' ? 'up' : 'dn') + '"><td>' + esc(T('lwV_' + o.v)) + '</td><td class="' + (o.s === 'b' ? 'up' : 'dn') + '">' + esc(T(o.s === 'b' ? 'lwBid' : 'lwAsk')) + '</td>' +
        '<td class="mm-n" dir="ltr">' + esc(MM.fmtP(o.p)) + '</td><td class="mm-n" dir="ltr"><b>' + esc(MM.fmtUsd(o.u)) + '</b></td><td class="mm-n" dir="ltr">' + esc(MM.fmtPct(dist)) + '</td>' +
        '<td>' + esc(o.pre ? T('lwPre', { t: since(o.first) }) : since(o.first)) + '</td><td>' + (isNew ? '<span class="mm-chip mm-n up lw-new">' + esc(T('lwNew')) + '</span>' : esc(T('lwHeld'))) + (o.ice ? '<span class="mm-chip lw-ice">' + esc(T('lwIce')) + '</span>' : '') + '</td></tr>';
    };
    var ob = st.box.querySelector('.lw-orders');
    if (!any) ob.innerHTML = '<div class="mm-wait">' + esc(T('lwWait')) + '</div>';
    else if (!asks.length && !bids.length) ob.innerHTML = '<p class="mm-p-note">' + esc(T('lwNone')) + '</p>';
    else ob.innerHTML = '<div class="mm-tw"><table class="mm-ft lw-t"><thead><tr><th>' + [T('lwEx'), T('lwSide'), T('lwPrice'), T('lwSize'), T('lwDist'), T('lwAge'), T('lwState')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>' +
      asks.map(row).join('') + '<tr class="lw-mid"><td colspan="7">' + esc(T('lwMid', { p: MM.fmtP(m) })) + '</td></tr>' + bids.map(row).join('') + '</tbody></table></div>';
    /* each exchange */
    var sb = st.box.querySelector('.lw-sum');
    sb.innerHTML = '<div class="mm-tw"><table class="mm-ft"><thead><tr><th>' + [T('lwEx'), T('lwBids'), T('lwAsks'), T('lwImb'), T('lwBig'), T('lwRead')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>' +
      VK.filter(function (v) { return st.cfg.ven[v]; }).map(function (v) {
        var S = st.stat[v], sc = S && S.ok && S.sc;
        if (!S || (!sc && S.ok !== false)) return '<tr><td>' + esc(T('lwV_' + v)) + '</td><td colspan="5" class="mm-p-note">' + esc(T('lwWait')) + '</td></tr>';
        if (!sc) return '<tr><td>' + esc(T('lwV_' + v)) + '</td><td colspan="5" class="mm-p-note">' + esc(T('lwNo')) + '</td></tr>';
        var im = sc.fullB && sc.fullA && sc.b1 + sc.a1 ? (sc.b1 - sc.a1) / (sc.b1 + sc.a1) * 100 : NaN, nb = 0, na = 0;
        act.forEach(function (o) { if (o.v === v) { if (o.s === 'b') nb++; else na++; } });
        return '<tr><td>' + esc(T('lwV_' + v)) + '</td><td class="mm-n up" dir="ltr">' + esc(MM.fmtUsd(sc.b1)) + (sc.fullB ? '' : '+') + '</td><td class="mm-n dn" dir="ltr">' + esc(MM.fmtUsd(sc.a1)) + (sc.fullA ? '' : '+') + '</td>' +
          '<td class="mm-n ' + MM.cls(im) + '" dir="ltr">' + esc(MM.fmtPct(im, 0)) + '</td><td class="mm-n" dir="ltr"><span class="up">' + MM.loc(nb) + '</span> / <span class="dn">' + MM.loc(na) + '</span></td><td>' + esc(age(S.t)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    /* what went */
    var gb = st.box.querySelector('.lw-gone');
    gb.innerHTML = st.gone.length ? '<ol class="mm-trl">' + st.gone.slice(0, 14).map(function (g) {
      return '<li class="' + (g.s === 'b' ? 'up' : 'dn') + '"><span>' + esc(T(g.why === 'hit' ? 'lwHit' : 'lwPull')) + '</span><b>' + esc(T('lwS_' + g.v)) + '</b><b class="mm-n" dir="ltr">' + esc(MM.fmtUsd(g.u)) + ' @ ' + esc(MM.fmtP(g.p)) + '</b>' +
        (g.ice ? '<span class="mm-chip lw-ice">' + esc(T('lwIce')) + '</span>' : '') + (g.flash ? '<span class="mm-chip lw-flash">' + esc(T('lwFlash')) + '</span>' : '') +
        '<small>' + esc(T(g.pre ? 'lwStoodPre' : 'lwStood', { t: dur(g.t - g.first) })) + '</small><small>' + esc(age(g.t)) + '</small></li>';
    }).join('') + '</ol>' : '<p class="mm-p-note">' + esc(T('lwGoneNone')) + '</p>';
    /* large trades */
    var tb = st.box.querySelector('.lw-trades');
    tb.innerHTML = st.trades.length ? '<ol class="mm-trl">' + st.trades.slice(0, 16).map(function (x) {
      return '<li class="' + (x.b ? 'up' : 'dn') + '"><span>' + esc(T(x.b ? 'lwBuy' : 'lwSell')) + '</span><b>' + esc(T('lwS_' + x.v)) + '</b><b class="mm-n" dir="ltr">' + esc(MM.fmtUsd(x.u)) + ' @ ' + esc(MM.fmtP(x.p)) + '</b><small></small><small>' + esc(age(x.t)) + '</small></li>';
    }).join('') + '</ol>' : '<p class="mm-p-note">' + esc(T(live() ? 'lwTrNone' : 'lwSaver')) + '</p>';
  }
  function controls() {
    var c = st.box.querySelector('.lw-ctl'), cfg = st.cfg;
    var sel = function (cls, label, list, cur) {
      return '<label class="mm-sel">' + esc(label) + '<select class="' + cls + '">' + list.map(function (v) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>\u200e≥\u200e ' + esc(MM.fmtUsd(v)) + '</option>'; }).join('') + '</select></label>';
    };
    c.innerHTML = sel('lw-min', T('lwMin'), OSZ, cfg.min) + sel('lw-tr', T('lwTr'), TSZ, cfg.tr) +
      '<span class="lw-ven">' + VK.map(function (v) { return '<button type="button" class="mm-chip' + (cfg.ven[v] ? ' on' : '') + '" data-lwv="' + v + '" aria-pressed="' + !!cfg.ven[v] + '">' + esc(T('lwV_' + v)) + '</button>'; }).join('') + '</span>';
  }
  function reset() {
    if (!st) return;
    st.gen++; st.M = {}; st.gone = []; st.trades = []; st.stat = {}; st.cv = { s: 0, p: 0, n: {}, pts: [], t0: Date.now() }; st.ts = [];
    controls(); paint(); kickHeat(); drawCvd();
    if (!d.hidden) { startPolls(); openWS(); }
  }
  W.mount = function (host, opts) {
    W.unmount();
    st = { gen: 0, M: {}, gone: [], trades: [], ts: [], stat: {}, timers: [], ws: [], getBook: opts && opts.book, kick: opts && opts.kick, c: null, cfg: null };
    if (!d.getElementById('lw-css')) d.head.appendChild(h('<style id="lw-css">.lw-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.lw-ven{display:flex;flex-wrap:wrap;gap:6px}.lw-t tr.lw-mid td{text-align:center;color:#f7931a;font-weight:700;font-size:.74rem;background:rgba(247,147,26,.07)}.lw-t td.up{color:#34d399}.lw-t td.dn{color:#ff5a4d}.lw-new{padding:2px 8px;font-size:.7rem}.mm-liq .lw-card .mm-two{margin-top:12px}.lw-sum .up{color:#34d399}.lw-sum .dn{color:#ff5a4d}.lw-ladder td,.lw-tape td{padding:3px 8px}.lw-ladder td:nth-child(2){text-align:center;color:#ecebe6}.lw-dq{position:relative;min-width:90px}.lw-dq i{position:absolute;inset-block:2px;inset-inline-end:0;opacity:.22;border-radius:3px}.lw-dq.up i{background:#26a69a}.lw-dq.dn i{background:#ef5350;inset-inline-end:auto;inset-inline-start:0}.lw-dq span{position:relative}.lw-tape .lw-big td{font-weight:700}.lw-ice{background:rgba(56,189,248,.16);color:#7dd3fc;margin-inline-start:4px}.lw-flash{background:rgba(250,204,21,.14);color:#fde047;margin-inline-start:4px}.lw-cvd{background:#0e0e10;border-radius:12px;padding:6px 4px;min-height:170px}.lw-cvd canvas{display:block}</style>'));
    st.box = h('<section class="mm-card lw-card"><div class="mm-ch"><h3>' + esc(T('lwT')) + '</h3></div><p class="mm-sub">' + esc(T('lwSub')) + '</p>' +
      '<div class="lw-ctl"></div><div class="lw-orders"></div>' +
      '<h4>' + esc(T('lwSumT')) + '</h4><p class="mm-sub">' + esc(T('lwSumSub')) + '</p><div class="lw-sum"></div>' +
      '<div class="mm-two"><div><h4>' + esc(T('lwGoneT')) + '</h4><p class="mm-sub">' + esc(T('lwGoneSub')) + ' ' + esc(T('lwFlagSub')) + '</p><div class="lw-gone"></div></div>' +
      '<div><h4>' + esc(T('lwTrT')) + '</h4><p class="mm-sub">' + esc(T('lwTrSub')) + '</p><div class="lw-trades"></div></div></div>' +
      '<h4>' + esc(T('lwCvdT')) + '</h4><p class="mm-sub">' + esc(T('lwCvdSub')) + '</p><div class="lw-cvd"><canvas role="img" aria-label="' + esc(T('lwCvdT')) + '"></canvas></div>' +
      '<h4>' + esc(T('lwDomT')) + '</h4><p class="mm-sub lw-domsub"></p><div class="mm-two lw-domw"><div class="lw-dom"></div><div class="lw-ts"></div></div>' +
      '<p class="mm-p-note">' + esc(T('lwNote')) + '</p></section>');
    host.parentNode.insertBefore(st.box, host.nextSibling);
    st.box.addEventListener('change', function (e) {
      if (!st) return; var t = e.target;
      if (t.classList.contains('lw-min')) { st.cfg.min = +t.value; saveCfg(); reset(); }
      else if (t.classList.contains('lw-tr')) { st.cfg.tr = +t.value; saveCfg(); st.trades = st.trades.filter(function (x) { return x.u >= st.cfg.tr; }); paint(); }
    });
    st.box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lwv]'); if (!b || !st) return;
      var v = b.getAttribute('data-lwv'); st.cfg.ven[v] = !st.cfg.ven[v];
      if (!VK.some(function (k) { return st.cfg.ven[k]; })) st.cfg.ven[v] = true;
      saveCfg(); reset();
    });
    st.onVis = function () { if (!st) return; if (d.hidden) { stopPolls(); closeWS(); } else { startPolls(); openWS(); } };
    d.addEventListener('visibilitychange', st.onVis);
    st.ago = setInterval(paintSoon, 5000);
    /* one CVD point a second while a trade stream has spoken; half an hour kept */
    st.domT = setInterval(paintDom, 1000);
    st.cvT = setInterval(function () {
      if (!st || !st.cv || d.hidden || (!st.cv.n.s && !st.cv.n.p)) return;
      st.cv.pts.push({ t: Date.now(), s: st.cv.n.s ? st.cv.s : null, p: st.cv.n.p ? st.cv.p : null }); if (st.cv.pts.length > 1800) st.cv.pts.shift();
      if (st.cv.pts.length % 2 === 0) drawCvd();
    }, 1000);
  };
  /* the order book as a price ladder (Binance spot, live from liq.js) and the tape of every trade of $1K or more */
  function nice(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }
  function paintDom() {
    if (!st || !st.box || d.hidden) return; var box = st.box.querySelector('.lw-dom'), tb = st.box.querySelector('.lw-ts'); if (!box || !tb) return;
    Promise.resolve(st.getBook && st.getBook()).then(function (B) {
      if (!st || !B || !B.ready) { box.innerHTML = '<div class="mm-wait">' + esc(T('lwWait')) + '</div>'; return; }
      var sn = B.snap(), bids = sn.bids || [], asks = sn.asks || [], bb = -Infinity, ba = Infinity, i;
      for (i = 0; i < bids.length; i++) if (bids[i][0] > bb) bb = bids[i][0];
      for (i = 0; i < asks.length; i++) if (asks[i][0] < ba) ba = asks[i][0];
      if (!(bb > 0 && ba > 0)) return;
      var mid = (bb + ba) / 2, step = nice(mid * 1e-4), N = 12, bk = {}, ak = {};
      bids.forEach(function (r) { var k = Math.floor(r[0] / step); if (k > Math.floor(bb / step) - N) bk[k] = (bk[k] || 0) + r[0] * r[1]; });
      asks.forEach(function (r) { var k = Math.ceil(r[0] / step); if (k < Math.ceil(ba / step) + N) ak[k] = (ak[k] || 0) + r[0] * r[1]; });
      var rows = [], top = 1, k0 = Math.ceil(ba / step), k1 = Math.floor(bb / step);
      for (i = N - 1; i >= 0; i--) rows.push({ s: 'a', p: (k0 + i) * step, u: ak[k0 + i] || 0 });
      for (i = 0; i < N; i++) rows.push({ s: 'b', p: (k1 - i) * step, u: bk[k1 - i] || 0 });
      rows.forEach(function (r) { if (r.u > top) top = r.u; });
      var cell = function (r, side) { if (r.s !== side) return '<td></td>'; var w = Math.max(1, Math.round(r.u / top * 100)); return '<td class="lw-dq ' + (side === 'b' ? 'up' : 'dn') + '"><i style="width:' + w + '%"></i><span class="mm-n" dir="ltr">' + (r.u ? esc(MM.fmtUsd(r.u)) : '') + '</span></td>'; };
      st.box.querySelector('.lw-domsub').textContent = T('lwDomSub', { s: MM.fmtP(step) });
      box.innerHTML = '<div class="mm-tw"><table class="mm-ft lw-ladder"><thead><tr><th>' + [T('lwBid'), T('lwPrice'), T('lwAsk')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>' +
        rows.map(function (r, j) { return (j === N ? '<tr class="lw-mid"><td colspan="3">' + esc(T('lwMid', { p: MM.fmtP(mid) })) + '</td></tr>' : '') + '<tr>' + cell(r, 'b') + '<td class="mm-n" dir="ltr">' + esc(MM.fmtP(r.p)) + '</td>' + cell(r, 'a') + '</tr>'; }).join('') + '</tbody></table></div>';
      var big = st.cfg.tr, sh = { bns: 'Binance S', bnf: 'Binance F', byf: 'Bybit F' };
      tb.innerHTML = st.ts.length ? '<div class="mm-tw"><table class="mm-ft lw-tape"><thead><tr><th>' + [T('lwTsTime'), T('lwEx'), T('lwPrice'), T('lwSize')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>' +
        st.ts.slice(0, 24).map(function (x) { var t = new Date(x.t); return '<tr class="' + (x.b ? 'up' : 'dn') + (x.u >= big ? ' lw-big' : '') + '"><td class="mm-n" dir="ltr">' + t.toLocaleTimeString('en-GB') + '</td><td>' + esc(sh[x.v] || x.v) + '</td><td class="mm-n ' + (x.b ? 'up' : 'dn') + '" dir="ltr">' + esc(MM.fmtP(x.p)) + '</td><td class="mm-n" dir="ltr">' + esc(MM.fmtUsd(x.u)) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="mm-wait">' + esc(T('lwCvdWait')) + '</div>';
    });
  }
  /* spot vs futures CVD: dollars bought minus sold by aggressive trades since the page opened */
  function drawCvd() {
    if (!st || !st.box) return;
    var box = st.box.querySelector('.lw-cvd'), cv = box && box.querySelector('canvas'); if (!cv) return;
    var W0 = Math.max(240, box.clientWidth || 600), H0 = 170, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W0 * dpr)) { cv.width = Math.round(W0 * dpr); cv.height = Math.round(H0 * dpr); cv.style.width = W0 + 'px'; cv.style.height = H0 + 'px'; }
    var x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W0, H0);
    var P = st.cv ? st.cv.pts : [], rtl = MM.rtl();
    x.font = '600 11px Vazirmatn,"Space Grotesk",sans-serif'; x.textBaseline = 'middle';
    if (P.length < 2) { x.fillStyle = '#85857f'; x.textAlign = 'center'; x.direction = rtl ? 'rtl' : 'ltr'; x.fillText(T(live() ? 'lwCvdWait' : 'lwSaver'), W0 / 2, H0 / 2); x.direction = 'ltr'; return; }
    var lo = 0, hi = 0; P.forEach(function (q) { ['s', 'p'].forEach(function (k) { if (q[k] != null) { if (q[k] < lo) lo = q[k]; if (q[k] > hi) hi = q[k]; } }); });
    var pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var L = 8, R = W0 - 96, Y = function (v) { return 24 + (hi - v) / (hi - lo) * (H0 - 46); }, X = function (i) { return L + i / (P.length - 1) * (R - L); };
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(L, Math.round(Y(0)) + 0.5); x.lineTo(R, Math.round(Y(0)) + 0.5); x.stroke(); x.setLineDash([]);
    var used = [];
    [['s', '#f7931a', 'lwCvdS'], ['p', '#38bdf8', 'lwCvdP']].forEach(function (z) {
      var k = z[0], last = null; x.strokeStyle = z[1]; x.lineWidth = 1.8; x.beginPath(); var on = false;
      P.forEach(function (q, i) { if (q[k] == null) { on = false; return; } var X1 = X(i), Y1 = Y(q[k]); if (on) x.lineTo(X1, Y1); else { x.moveTo(X1, Y1); on = true; } last = q[k]; });
      x.stroke();
      if (last == null) return;
      var y = Y(last); while (used.some(function (u) { return Math.abs(u - y) < 15; })) y += 15; used.push(y);
      x.fillStyle = z[1]; x.textAlign = 'left'; x.direction = 'ltr'; x.fillText(MM.fmtSigned(last), R + 6, y);
      x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = 'left'; x.fillStyle = 'rgba(236,235,230,.6)';
    });
    /* legend and the time span */
    x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left';
    var lx = rtl ? R : L + 2; x.fillStyle = '#f7931a'; x.fillText('● ' + T('lwCvdS'), lx, 10);
    x.fillStyle = '#38bdf8'; x.fillText('● ' + T('lwCvdP'), rtl ? lx - x.measureText('● ' + T('lwCvdS')).width - 18 : lx + x.measureText('● ' + T('lwCvdS')).width + 18, 10);
    x.fillStyle = 'rgba(236,235,230,.5)'; x.fillText(T('lwCvdSpan', { t: dur(P[P.length - 1].t - P[0].t) }), rtl ? R : L + 2, H0 - 8);
    x.direction = 'ltr';
  }
  W.pick = function (c) {
    if (!st || !c || !c.bn) return;
    st.c = c; st.cfg = cfgOf(c.s); reset();
  };
  W.unmount = function () {
    if (!st) return;
    st.gen++; stopPolls(); closeWS(); clearInterval(st.ago); clearInterval(st.cvT); clearInterval(st.domT); clearTimeout(pT); pT = 0;
    d.removeEventListener('visibilitychange', st.onVis);
    if (st.box && st.box.parentNode) st.box.parentNode.removeChild(st.box);
    st = null;
  };
  W.state = function () { return st ? { sym: st.c && st.c.s, cfg: st.cfg, M: st.M, gone: st.gone, trades: st.trades, stat: st.stat, cv: st.cv } : null; };   /* for the tests */
})();
