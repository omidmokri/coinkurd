/* entekhab.net «فضای من» — the trading desk: one flow a trader can follow from an idea to the journal.
   Idea and plan (entry, target, stop) → taken as a paper or a real position → live progress toward target or stop, with
   the smart roundtable's read of the market → closed into the journal → charts of the journal in 2D and 3D.
   Plus the smart alert center: every alert set anywhere on the site, with the day it was switched on.
   All of it lives in this browser's store (ek_ideas, ek_livepos, ek_journal, ek_paper…), carried by the optional account.
   No library, no tracker; every stored value is checked again before it is drawn. */
(function () {
  'use strict';
  var L3 = function () { return lang === 'ckb' || lang === 'en' ? lang : 'fa'; };
  var D = {
    fa: {
      tabs: { today: 'امروز', trade: 'میز معامله', alerts: 'هشدارها', grow: 'پیشرفت و یادگیری', chat: 'چت انتخاب' },
      flow: [['💡', 'ایده و پلن', 'ورود، هدف، حد ضرر'], ['📈', 'پوزیشن باز', 'پیشرفت تا هدف'], ['📓', 'ژورنال', 'درس هر معامله'], ['💼', 'گزارش پورتفو', 'دارایی و سود']],
      kpi: { pos: 'پوزیشن باز', idea: 'ایدهٔ منتظر', win: 'نرخ برد', al: 'هشدار فعال', st: 'روز پیاپی' },
      iT: 'ایده‌ها و پلن ترید', iL: 'ایده را با قیمت ورود، هدف و حد ضرر بنویس. وقتی واردش شدی، یک دکمه آن را پوزیشن می‌کند و بعد از بستن به ژورنال می‌رود.',
      iF: { c: 'نماد', s: 'جهت', e: 'ورود', tp: 'هدف', sl: 'حد ضرر', why: 'چرا؟ (دلیل و شرط باطل شدن ایده)' }, long: 'لانگ', short: 'شورت',
      iAdd: '+ ایدهٔ تازه', iSave: 'ذخیرهٔ ایده', iCancel: 'انصراف', iBad: 'نماد را بنویس؛ قیمت‌ها اگر هستند باید عدد مثبت باشند و هدف و حد ضرر در دو طرف ورود.', iEmpty: 'هنوز ایده‌ای ننوشته‌ای. اولین ایده‌ات را با سه قیمت بنویس؛ نسبت سود به ریسکش را همین‌جا می‌بینی.',
      iPaper: 'ورود آزمایشی', iLive: 'وارد شدم', iDel: 'حذف', iAmt: 'مبلغ آزمایشی ($)', iQty: 'مقدار واقعی', iGo: 'باز کن', iRR: 'سود به ریسک', iNow: 'الان', iNeed: 'برای ورود، قیمت ورود و حد ضرر لازم است.', iCash: 'موجودی آزمایشی کافی نیست.',
      st: { idea: 'منتظر ورود', paper: 'آزمایشی باز', live: 'واقعی باز', done: 'بسته شد' }, iOld: 'از دفترچهٔ قدیمی',
      pT: 'پوزیشن‌های باز', pL: 'هر پوزیشن: چقدر تا هدف رفته، سود و زیان همین حالا، و نظر میزگرد هوشمند.', pEmpty: 'پوزیشن بازی نداری. از یک ایده «ورود آزمایشی» بزن تا اینجا زنده شود.',
      src: { paper: 'آزمایشی', live: 'واقعی', plan: 'پلن بازار زنده' }, pTo: 'پیشرفت تا هدف', pPnl: 'سود و زیان', pClose: 'بستن', pExit: 'قیمت خروج', pDone: 'ثبت در ژورنال', pOpen: 'باز در بازار زنده',
      cT: 'میزگرد هوشمند', cSt: { bullish: 'خوش‌بین', bearish: 'بدبین', neutral: 'خنثی' }, cNote: 'نظر میزگرد دربارهٔ کل بازار است، نه توصیهٔ مالی.',
      tip: { tp: 'به هدف نزدیکی؛ برای بخشی از سود خروج پله‌ای را در نظر بگیر.', half: 'بیش از نیمهٔ راه تا هدف آمده؛ جابه‌جا کردن حد ضرر به نقطهٔ ورود ریسک را صفر می‌کند.', sl: 'نزدیک حد ضرری؛ حد ضرر را عقب نکش، برنامه همان است که نوشتی.', nosl: 'این پوزیشن حد ضرر ندارد؛ اول همین را بنویس.', against: 'میزگرد این روزها خلاف جهت پوزیشن توست؛ حجم را بزرگ نکن.', with: 'میزگرد با جهت پوزیشن توست؛ باز هم به برنامه پایبند بمان.', wait: 'قیمت هنوز بین ورود و هدف است؛ صبر بخشی از برنامه است.' },
      chT: 'نمودارهای ژورنال', chAll: 'همه', chReal: 'واقعی', chPaper: 'آزمایشی', chEq: 'منحنی سرمایه', chSym: 'سود و زیان هر نماد', ch3: 'نمای سه‌بعدی معامله‌ها', ch3h: 'بکش تا بچرخد · محور: زمان، درصد سود، نماد', chSample: 'نمونه: هنوز معامله‌ای ثبت نشده؛ نمودارهای تو با اولین معامله این شکلی می‌شوند.',
      mk: { add: 'هشدار دستی', title: 'هشدار تازه', editT: 'ویرایش هشدار', edit: 'ویرایش', coin: 'نماد', coinPh: 'مثلاً BTC', now: 'قیمت الان', notFound: 'این نماد در بازار پیدا نشد.', loading: 'در حال گرفتن قیمت…',
        kind: { price: 'قیمت', pct: 'درصد حرکت', ind: 'اندیکاتور' }, cond: 'شرط', value: 'قیمت ($)', pctV: 'درصد (٪)', level: 'سطح', len: 'دوره', len2: 'دورهٔ کند', maT: 'نوع میانگین',
        pc: { up: 'رو به بالا عبور کند از', down: 'رو به پایین عبور کند از', cross: 'از هر طرف عبور کند از', gt: 'بالاتر باشد از', lt: 'پایین‌تر باشد از' },
        pp: { pup: 'بالا برود به اندازهٔ', pdn: 'پایین بیاید به اندازهٔ', pmv: 'به هر سمت حرکت کند به اندازهٔ' },
        ind: { rsi: 'RSI', ma: 'قیمت و میانگین متحرک', xma: 'تقاطع دو EMA' },
        ic: { rsi_up: 'رو به بالا عبور کند از', rsi_down: 'رو به پایین عبور کند از', rsi_gt: 'بالای', rsi_lt: 'زیر', ma_up: 'قیمت به بالای میانگین برود', ma_down: 'قیمت به زیر میانگین برود', xma_up: 'EMA تند به بالای EMA کند برود', xma_down: 'EMA تند به زیر EMA کند برود' },
        tf: 'تایم‌فریم', mode: 'دفعات', once: 'یک بار', every: 'هر بار', exp: 'پایان', expO: ['هیچ‌وقت', '۱ ساعت دیگر', '۱ روز دیگر', '۱ هفته دیگر', '۱ ماه دیگر'],
        snd: 'صدا', nt: 'اعلان مرورگر', tg: 'در ربات تلگرام هم', note: 'یادداشت (اختیاری)', save: 'ساختن هشدار', saveE: 'ذخیرهٔ تغییرها', cancel: 'انصراف', when: 'خبرم کن وقتی', on: 'روشن', off: 'خاموش',
        bad: 'یک عدد درست بنویس.', badPct: 'درصد باید بیشتر از صفر و کمتر از ۱۰۰ باشد.', badLv: 'سطح RSI باید بین ۰ و ۱۰۰ باشد.', badLen: 'دورهٔ کند باید از دورهٔ تند بلندتر باشد.', made: 'هشدار ساخته شد.', saved: 'تغییرها ذخیره شد.',
        where: 'هشدار قیمت در هر صفحهٔ سایت که باز باشد بررسی می‌شود؛ هشدار اندیکاتور با بسته شدن هر کندل.', from: 'از {p}: در {t}' },
      aT: 'مرکز هشدار هوشمند', aL: 'همهٔ هشدارهایی که در هر جای سایت روشن کرده‌ای، با روز و ساعت روشن شدن و آخرین باری که به صدا درآمد.', aSrc: { market: 'بازار زنده', plan: 'پلن ODM و بازار', me: 'هشدار فضای من', cal: 'تقویم اقتصادی' },
      aOn: 'روشن', aOff: 'خاموش', aSince: 'روشن از', aFired: 'آخرین اجرا', aNever: 'هنوز اجرا نشده', aEmpty: 'هنوز هشداری نداری. با «هشدار دستی» همین‌جا یکی بساز، یا در بازار زنده و ODM؛ اینجا با تاریخش می‌آید.', aManage: 'مدیریت در بازار زنده', aLog: 'آخرین هشدارهای اجراشده', aCal: function (n) { return n === 'all' ? 'یادآوری همهٔ خبرهای مهم' : 'یادآوری ' + n + ' خبر'; }, aEvery: 'هر بار', aOnce: 'یک بار', aPlan: function (l, e, s) { return (l ? 'لانگ' : 'شورت') + ' از ' + e + ' · حد ضرر ' + s; }, aSw: 'روشن یا خاموش', aDel: 'حذف این هشدار', aAllOff: 'خاموش کردن همه', aAllOn: 'روشن کردن همه', aReset: 'ریست همه', aRstT: 'همهٔ هشدارها پاک شوند؟', aRstB: 'هشدارهای بازار زنده و ODM، هشدارهای فضای من، یادآورهای تقویم اقتصادی و تاریخچهٔ هشدارها پاک می‌شوند. پلن‌های معامله‌ات سر جایشان می‌مانند و فقط خاموش می‌شوند.', aRstY: 'بله، همه پاک شود', aNo: 'انصراف', aRstDone: 'همهٔ هشدارها پاک شد.', aOffDone: 'همهٔ هشدارها خاموش شد.', aOnDone: 'همهٔ هشدارها روشن شد.', aUndo: 'برگرداندن', aDelDone: 'هشدار حذف شد.', aPlanNote: 'پلن خودش صدا ندارد؛ خاموش کردنش فقط آن را از هشدارهای روشن بیرون می‌برد.'
    },
    ckb: {
      tabs: { today: 'ئەمڕۆ', trade: 'مێزی مامەڵە', alerts: 'ئاگادارکەرەوەکان', grow: 'پێشکەوتن و فێربوون', chat: 'چاتی ئینتیخاب' },
      flow: [['💡', 'بیرۆکە و پلان', 'چوونەژوورەوە، ئامانج، ستۆپ'], ['📈', 'پۆزیشنی کراوە', 'پێشکەوتن بەرەو ئامانج'], ['📓', 'ژورناڵ', 'وانەی هەر مامەڵەیەک'], ['💼', 'ڕاپۆرتی پۆرتفۆلیۆ', 'سامان و قازانج']],
      kpi: { pos: 'پۆزیشنی کراوە', idea: 'بیرۆکەی چاوەڕوان', win: 'ڕێژەی بردنەوە', al: 'ئاگادارکەرەوەی چالاک', st: 'ڕۆژی یەک لە دوای یەک' },
      iT: 'بیرۆکە و پلانی مامەڵە', iL: 'بیرۆکەکە بە نرخی چوونەژوورەوە، ئامانج و ستۆپ بنووسە. کاتێک چوویتە ناوی، یەک دوگمە دەیکاتە پۆزیشن و دوای داخستن دەچێتە ژورناڵ.',
      iF: { c: 'هێما', s: 'ئاراستە', e: 'چوونەژوورەوە', tp: 'ئامانج', sl: 'ستۆپ لۆس', why: 'بۆچی؟ (هۆکار و مەرجی پووچەڵبوونەوە)' }, long: 'لۆنگ', short: 'شۆرت',
      iAdd: '+ بیرۆکەی نوێ', iSave: 'پاشەکەوتی بیرۆکە', iCancel: 'هەڵوەشاندنەوە', iBad: 'هێما بنووسە؛ نرخەکان ئەگەر هەن دەبێت ژمارەی پۆزەتیڤ بن و ئامانج و ستۆپ لە دوو لای چوونەژوورەوە بن.', iEmpty: 'هێشتا هیچ بیرۆکەیەکت نەنووسیوە. یەکەمیان بە سێ نرخ بنووسە؛ ڕێژەی قازانج بۆ مەترسی لێرە دەبینیت.',
      iPaper: 'چوونەژوورەوەی تاقیکاری', iLive: 'چوومە ژوورەوە', iDel: 'سڕینەوە', iAmt: 'بڕی تاقیکاری ($)', iQty: 'بڕی ڕاستەقینە', iGo: 'بیکەرەوە', iRR: 'قازانج بۆ مەترسی', iNow: 'ئێستا', iNeed: 'بۆ چوونەژوورەوە، نرخی چوونەژوورەوە و ستۆپ پێویستە.', iCash: 'باڵانسی تاقیکاری بەس نییە.',
      st: { idea: 'چاوەڕێی چوونەژوورەوە', paper: 'تاقیکاری کراوە', live: 'ڕاستەقینە کراوە', done: 'داخرا' }, iOld: 'لە دەفتەری کۆن',
      pT: 'پۆزیشنە کراوەکان', pL: 'هەر پۆزیشنێک: چەند بەرەو ئامانج چووە، قازانج و زیانی ئێستا، و ڕای مێزگردی زیرەک.', pEmpty: 'هیچ پۆزیشنێکی کراوەت نییە. لە بیرۆکەیەکەوە «چوونەژوورەوەی تاقیکاری» لێبدە تا لێرە زیندوو بێت.',
      src: { paper: 'تاقیکاری', live: 'ڕاستەقینە', plan: 'پلانی بازاڕی زیندوو' }, pTo: 'پێشکەوتن بەرەو ئامانج', pPnl: 'قازانج و زیان', pClose: 'داخستن', pExit: 'نرخی دەرچوون', pDone: 'تۆمار لە ژورناڵ', pOpen: 'بکەرەوە لە بازاڕی زیندوو',
      cT: 'مێزگردی زیرەک', cSt: { bullish: 'گەشبین', bearish: 'ڕەشبین', neutral: 'بێلایەن' }, cNote: 'ڕای مێزگرد دەربارەی هەموو بازاڕە، نەک ئامۆژگاریی دارایی.',
      tip: { tp: 'نزیکی ئامانجیت؛ بیر لە دەرچوونی پلە بە پلە بکەرەوە بۆ بەشێک لە قازانج.', half: 'زیاتر لە نیوەی ڕێگا بەرەو ئامانج هاتووە؛ گواستنەوەی ستۆپ بۆ خاڵی چوونەژوورەوە مەترسی سفر دەکات.', sl: 'نزیکی ستۆپیت؛ ستۆپ دوا مەخە، پلانەکە ئەوەیە کە نووسیت.', nosl: 'ئەم پۆزیشنە ستۆپی نییە؛ یەکەم ئەوە بنووسە.', against: 'مێزگرد ئەم ڕۆژانە پێچەوانەی ئاراستەی پۆزیشنەکەتە؛ قەبارە گەورە مەکە.', with: 'مێزگرد لەگەڵ ئاراستەی پۆزیشنەکەتە؛ هەر پابەندی پلان بە.', wait: 'نرخ هێشتا لە نێوان چوونەژوورەوە و ئامانجدایە؛ ئارامگرتن بەشێکە لە پلان.' },
      chT: 'چارتەکانی ژورناڵ', chAll: 'هەموو', chReal: 'ڕاستەقینە', chPaper: 'تاقیکاری', chEq: 'هێڵی سەرمایە', chSym: 'قازانج و زیانی هەر هێمایەک', ch3: 'دیمەنی سێ ڕەهەندی مامەڵەکان', ch3h: 'ڕایبکێشە تا بسوڕێت · تەوەر: کات، ڕێژەی قازانج، هێما', chSample: 'نموونە: هێشتا مامەڵە تۆمار نەکراوە؛ چارتەکانت بە یەکەم مامەڵە بەم شێوەیە دەبن.',
      mk: { add: 'ئاگادارکەرەوەی دەستی', title: 'ئاگادارکەرەوەی نوێ', editT: 'دەستکاریی ئاگادارکەرەوە', edit: 'دەستکاری', coin: 'هێما', coinPh: 'بۆ نموونە BTC', now: 'نرخی ئێستا', notFound: 'ئەم هێمایە لە بازاڕدا نەدۆزرایەوە.', loading: 'نرخ وەردەگیرێت…',
        kind: { price: 'نرخ', pct: 'ڕێژەی جووڵە', ind: 'ئیندیکەیتەر' }, cond: 'مەرج', value: 'نرخ ($)', pctV: 'ڕێژە (٪)', level: 'ئاست', len: 'ماوە', len2: 'ماوەی خاو', maT: 'جۆری تێکڕا',
        pc: { up: 'بەرەو سەرەوە تێپەڕێت لە', down: 'بەرەو خوارەوە تێپەڕێت لە', cross: 'لە هەر لایەکەوە تێپەڕێت لە', gt: 'بەرزتر بێت لە', lt: 'نزمتر بێت لە' },
        pp: { pup: 'بەرز بێتەوە بە ئەندازەی', pdn: 'دابەزێت بە ئەندازەی', pmv: 'بۆ هەر لایەک بجووڵێت بە ئەندازەی' },
        ind: { rsi: 'RSI', ma: 'نرخ و تێکڕای جووڵاو', xma: 'یەکتربڕینی دوو EMA' },
        ic: { rsi_up: 'بەرەو سەرەوە تێپەڕێت لە', rsi_down: 'بەرەو خوارەوە تێپەڕێت لە', rsi_gt: 'سەرووی', rsi_lt: 'خوارووی', ma_up: 'نرخ بچێتە سەرووی تێکڕا', ma_down: 'نرخ بچێتە خوارووی تێکڕا', xma_up: 'EMAی خێرا بچێتە سەرووی EMAی خاو', xma_down: 'EMAی خێرا بچێتە خوارووی EMAی خاو' },
        tf: 'تایم‌فرەیم', mode: 'چەند جار', once: 'یەک جار', every: 'هەموو جارێک', exp: 'کۆتایی', expO: ['هەرگیز', '١ کاتژمێری تر', '١ ڕۆژی تر', '١ هەفتەی تر', '١ مانگی تر'],
        snd: 'دەنگ', nt: 'ئاگادارکردنەوەی وێبگەڕ', tg: 'لە بۆتی تێلێگرامیش', note: 'تێبینی (ئارەزوومەندانە)', save: 'دروستکردنی ئاگادارکەرەوە', saveE: 'پاشەکەوتی گۆڕانکارییەکان', cancel: 'هەڵوەشاندنەوە', when: 'ئاگادارم بکەرەوە کاتێک', on: 'چالاک', off: 'ناچالاک',
        bad: 'ژمارەیەکی دروست بنووسە.', badPct: 'ڕێژە دەبێت لە سفر زیاتر و لە ١٠٠ کەمتر بێت.', badLv: 'ئاستی RSI دەبێت لە نێوان ٠ و ١٠٠ بێت.', badLen: 'ماوەی خاو دەبێت لە ماوەی خێرا درێژتر بێت.', made: 'ئاگادارکەرەوەکە دروست کرا.', saved: 'گۆڕانکارییەکان پاشەکەوت کران.',
        where: 'ئاگادارکەرەوەی نرخ لە هەر پەڕەیەکی ماڵپەڕ کە کراوە بێت پشکنینی بۆ دەکرێت؛ ئیندیکەیتەر بە داخرانی هەر مۆمێک.', from: 'لە {p}: لە {t}' },
      aT: 'ناوەندی ئاگادارکەرەوەی زیرەک', aL: 'هەموو ئەو ئاگادارکەرەوانەی لە هەر شوێنێکی ماڵپەڕ چالاکت کردوون، بە ڕۆژ و کاتی چالاکبوون و دوایین جار کە لێیدا.', aSrc: { market: 'بازاڕی زیندوو', plan: 'پلانی ODM و بازاڕ', me: 'ئاگادارکەرەوەی شوێنی من', cal: 'ڕۆژژمێری ئابووری' },
      aOn: 'چالاک', aOff: 'ناچالاک', aSince: 'چالاک لە', aFired: 'دوایین جار', aNever: 'هێشتا لێی نەداوە', aEmpty: 'هێشتا هیچ ئاگادارکەرەوەیەکت نییە. بە «ئاگادارکەرەوەی دەستی» لێرە یەکێک دروست بکە، یان لە بازاڕی زیندوو و ODM؛ لێرە بە بەروارەکەیەوە دێت.', aManage: 'بەڕێوەبردن لە بازاڕی زیندوو', aLog: 'دوایین ئاگادارکەرەوە لێدراوەکان', aCal: function (n) { return n === 'all' ? 'بیرخستنەوەی هەموو هەواڵە گرنگەکان' : 'بیرخستنەوەی ' + n + ' هەواڵ'; }, aEvery: 'هەموو جارێک', aOnce: 'یەک جار', aPlan: function (l, e, s) { return (l ? 'لۆنگ' : 'شۆرت') + ' لە ' + e + ' · ستۆپ ' + s; }, aSw: 'چالاک یان ناچالاک', aDel: 'سڕینەوەی ئەم ئاگادارکەرەوەیە', aAllOff: 'ناچالاککردنی هەموو', aAllOn: 'چالاککردنی هەموو', aReset: 'ڕیسێتی هەموو', aRstT: 'هەموو ئاگادارکەرەوەکان بسڕدرێنەوە؟', aRstB: 'ئاگادارکەرەوەکانی بازاڕی زیندوو و ODM، ئاگادارکەرەوەکانی بۆشاییی من، بیرخستنەوەکانی ڕۆژژمێری ئابووری و مێژووی ئاگادارکەرەوەکان دەسڕدرێنەوە. پلانەکانی مامەڵەت لە شوێنی خۆیان دەمێننەوە و تەنها ناچالاک دەکرێن.', aRstY: 'بەڵێ، هەمووی بسڕەوە', aNo: 'پاشگەزبوونەوە', aRstDone: 'هەموو ئاگادارکەرەوەکان سڕدرانەوە.', aOffDone: 'هەموو ئاگادارکەرەوەکان ناچالاک کران.', aOnDone: 'هەموو ئاگادارکەرەوەکان چالاک کران.', aUndo: 'گەڕاندنەوە', aDelDone: 'ئاگادارکەرەوەکە سڕایەوە.', aPlanNote: 'پلان خۆی دەنگی نییە؛ ناچالاککردنی تەنها لە ئاگادارکەرەوە چالاکەکان دەری دەکات.'
    },
    en: {
      tabs: { today: 'Today', trade: 'Trading desk', alerts: 'Alerts', grow: 'Progress & learning', chat: 'Entekhab Chat' },
      flow: [['💡', 'Idea & plan', 'Entry, target, stop'], ['📈', 'Open position', 'Progress to target'], ['📓', 'Journal', 'The lesson of each trade'], ['💼', 'Portfolio report', 'Holdings and P&L']],
      kpi: { pos: 'Open positions', idea: 'Ideas waiting', win: 'Win rate', al: 'Active alerts', st: 'Day streak' },
      iT: 'Trade ideas & plans', iL: 'Write an idea with its entry, target and stop. When you take it, one button opens the position; once closed it goes to your journal.',
      iF: { c: 'Symbol', s: 'Side', e: 'Entry', tp: 'Target', sl: 'Stop', why: 'Why? (reason and what would cancel the idea)' }, long: 'Long', short: 'Short',
      iAdd: '+ New idea', iSave: 'Save idea', iCancel: 'Cancel', iBad: 'Enter a symbol; prices, if given, must be positive, with target and stop on opposite sides of the entry.', iEmpty: "You haven't written an idea yet. Write your first with three prices; its reward-to-risk shows right here.",
      iPaper: 'Paper entry', iLive: 'I took it', iDel: 'Delete', iAmt: 'Paper amount ($)', iQty: 'Real size', iGo: 'Open', iRR: 'Reward/risk', iNow: 'Now', iNeed: 'An entry and a stop are needed to take it.', iCash: 'Not enough paper balance.',
      st: { idea: 'Waiting for entry', paper: 'Paper, open', live: 'Real, open', done: 'Closed' }, iOld: 'From the old notebook',
      pT: 'Open positions', pL: "Each position: how far it has gone toward target, its P&L right now, and the smart roundtable's read.", pEmpty: "You have no open position. Hit 'Paper entry' on an idea and it comes alive here.",
      src: { paper: 'Paper', live: 'Real', plan: 'Live-market plan' }, pTo: 'Progress to target', pPnl: 'P&L', pClose: 'Close', pExit: 'Exit price', pDone: 'Save to journal', pOpen: 'Open in live market',
      cT: 'Smart roundtable', cSt: { bullish: 'Bullish', bearish: 'Bearish', neutral: 'Neutral' }, cNote: "The roundtable's view is about the whole market, not financial advice.",
      tip: { tp: "You're close to target; consider scaling out part of the profit.", half: 'Past halfway to target; moving the stop to entry takes the risk to zero.', sl: "You're close to your stop; don't move it, the plan is the one you wrote.", nosl: 'This position has no stop; write one first.', against: "The roundtable leans against your side these days; don't size up.", with: 'The roundtable agrees with your side; still stick to the plan.', wait: 'Price is between entry and target; waiting is part of the plan.' },
      chT: 'Journal charts', chAll: 'All', chReal: 'Real', chPaper: 'Paper', chEq: 'Equity curve', chSym: 'P&L by symbol', ch3: 'Your trades in 3D', ch3h: 'Drag to rotate · axes: time, % return, symbol', chSample: 'Sample: no trade logged yet; this is how your charts look after your first trade.',
      mk: { add: 'Manual alert', title: 'New alert', editT: 'Edit alert', edit: 'Edit', coin: 'Symbol', coinPh: 'e.g. BTC', now: 'Price now', notFound: 'This symbol was not found on the market.', loading: 'Getting the price…',
        kind: { price: 'Price', pct: '% move', ind: 'Indicator' }, cond: 'Condition', value: 'Price ($)', pctV: 'Percent (%)', level: 'Level', len: 'Length', len2: 'Slow length', maT: 'Average type',
        pc: { up: 'crosses up', down: 'crosses down', cross: 'crosses either way', gt: 'is above', lt: 'is below' },
        pp: { pup: 'rises by', pdn: 'falls by', pmv: 'moves either way by' },
        ind: { rsi: 'RSI', ma: 'Price and moving average', xma: 'EMA cross (fast / slow)' },
        ic: { rsi_up: 'crosses up', rsi_down: 'crosses down', rsi_gt: 'is above', rsi_lt: 'is below', ma_up: 'price crosses above the average', ma_down: 'price crosses below the average', xma_up: 'fast EMA crosses above the slow EMA', xma_down: 'fast EMA crosses below the slow EMA' },
        tf: 'Timeframe', mode: 'Fires', once: 'Once', every: 'Every time', exp: 'Ends', expO: ['Never', 'In 1 hour', 'In 1 day', 'In 1 week', 'In 1 month'],
        snd: 'Sound', nt: 'Browser notification', tg: 'Also in the Telegram bot', note: 'Note (optional)', save: 'Create alert', saveE: 'Save changes', cancel: 'Cancel', when: 'Tell me when', on: 'On', off: 'Off',
        bad: 'Enter a valid number.', badPct: 'The percent must be above 0 and below 100.', badLv: 'The RSI level must be between 0 and 100.', badLen: 'The slow length must be longer than the fast one.', made: 'Alert created.', saved: 'Changes saved.',
        where: 'Price alerts are checked on any page of the site that is open; indicator alerts when each candle closes.', from: 'From {p}: at {t}' },
      aT: 'Smart alert center', aL: 'Every alert you switched on anywhere on the site, with the day and time it went on and the last time it fired.', aSrc: { market: 'Live market', plan: 'ODM & market plan', me: 'My space alert', cal: 'Economic calendar' },
      aOn: 'On', aOff: 'Off', aSince: 'On since', aFired: 'Last fired', aNever: 'Not fired yet', aEmpty: "You have no alerts yet. Make one right here with Manual alert, or in the live market and ODM; it shows here with its date.", aManage: 'Manage in live market', aLog: 'Latest alerts that fired', aCal: function (n) { return n === 'all' ? 'Reminders for every major release' : 'Reminders for ' + n + ' releases'; }, aEvery: 'Every time', aOnce: 'Once', aPlan: function (l, e, s) { return (l ? 'Long' : 'Short') + ' from ' + e + ' · stop ' + s; }, aSw: 'On or off', aDel: 'Delete this alert', aAllOff: 'Turn all off', aAllOn: 'Turn all on', aReset: 'Reset all', aRstT: 'Delete every alert?', aRstB: 'Live market and ODM alerts, My space alerts, economic calendar reminders and the alert history are deleted. Your trade plans stay where they are and are only switched off.', aRstY: 'Yes, delete them all', aNo: 'Cancel', aRstDone: 'Every alert was deleted.', aOffDone: 'Every alert is off.', aOnDone: 'Every alert is on.', aUndo: 'Undo', aDelDone: 'Alert deleted.', aPlanNote: 'A plan makes no sound itself; switching it off only takes it out of the alerts that are on.'
    }
  };
  function t() { return D[L3()]; }
  function cl(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' '); }
  function e(s) { return esc(cl(s)); }
  function num(v) { if (v == null || String(v).trim() === '') return null; var n = parseFloat(String(v).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[٫,]/g, '.')); return isFinite(n) && n > 0 && n < 1e15 ? n : NaN; }
  function sym(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(USDT|USDC|USD|PERP)$/, '').slice(0, 12); }
  function px(v) { if (v == null || !isFinite(v)) return '—'; var d = v >= 1000 ? 0 : v >= 1 ? 2 : v >= .01 ? 4 : 8; return hN((+v).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, L3() === 'en' ? ',' : '٬')); }
  function pct(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + hN(Math.abs(v).toFixed(Math.abs(v) >= 10 ? 1 : 2)) + (L3() === 'en' ? '%' : '٪'); }
  function usd(v) { var a = Math.abs(v); return (v > 0 ? '+' : v < 0 ? '−' : '') + hN((a >= 1000 ? a.toFixed(0) : a.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, L3() === 'en' ? ',' : '٬')) + ' $'; }
  function loc() { return L3() === 'en' ? 'en-GB' : L3() === 'ckb' ? 'ckb-IQ' : 'fa-IR'; }
  /* Sorani has no date names in most browsers' built-in data, so its dates are written here (Gregorian, as in Kurdistan) */
  var KM = ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'],
    KW = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
  function kd(ms, o) { var d = new Date(ms), z = function (n) { return hN((n < 10 ? '0' : '') + n); };
    return (o.weekday ? KW[d.getDay()] + '، ' : '') + hN(d.getDate()) + 'ی ' + KM[d.getMonth()] + (o.year ? ' ' + hN(d.getFullYear()) : '') + (o.hour ? '، ' + z(d.getHours()) + ':' + z(d.getMinutes()) : ''); }
  function when(ms, long) { if (L3() === 'ckb') return kd(ms, { weekday: long, hour: 1 }); try { return new Date(ms).toLocaleString(loc(), long ? { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (x) { return new Date(ms).toISOString().slice(0, 16).replace('T', ' '); } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function arr(k) { var a = ls.get(k, []); return Array.isArray(a) ? a : []; }

  /* ---------------------------------------------------------------- stores, checked */
  function ideaOk(x) { return x && typeof x.id === 'string' && x.id.length < 30 && /^[A-Z0-9]{1,12}$/.test(x.c || '') && (x.s === 'long' || x.s === 'short') && ['e', 'tp', 'sl'].every(function (k) { return x[k] === null || (typeof x[k] === 'number' && x[k] > 0 && x[k] < 1e15); }) && typeof x.why === 'string' && x.why.length <= 400 && ['idea', 'paper', 'live', 'done'].indexOf(x.st) >= 0; }
  function ideas() {
    var a = arr('ek_ideas').filter(ideaOk);
    if (!ls.get('ek_ideas_mig', 0)) {   // the old research notebook's notes become ideas once, so nothing written there is lost
      arr('ek_notes').slice(0, 100).forEach(function (n) { if (!n || typeof n !== 'object') return; var c = sym(n.coin) || 'BTC', w = cl((n.title || '') + (n.body ? ' — ' + n.body : '')).slice(0, 400); if (!w.trim()) return; a.push({ id: uid(), at: +n.t || +n.at || Date.now(), c: c, s: 'long', e: null, tp: null, sl: null, why: w, st: 'idea', old: 1 }); });
      ls.set('ek_ideas', a); ls.set('ek_ideas_mig', 1);
    }
    return a;
  }
  function livePos() { return arr('ek_livepos').filter(function (x) { return x && typeof x.id === 'string' && /^[A-Z0-9]{1,12}$/.test(x.c || '') && (x.s === 'long' || x.s === 'short') && x.q > 0 && x.e > 0 && x.q < 1e15 && x.e < 1e15; }); }
  function paper() { var P = ls.get('ek_paper', null); return P && typeof P === 'object' && Array.isArray(P.pos) ? P : null; }
  function plans() { return arr('ek_pro_plans').filter(function (p) { return p && typeof p.sym === 'string' && isFinite(p.entry) && isFinite(p.stop) && p.entry > 0; }); }

  /* ---------------------------------------------------------------- market prices and the roundtable */
  var PX = {}, CN = null, pxAt = 0;
  function refresh() {
    var now = Date.now(); if (now - pxAt < 6e4) return Promise.resolve(); pxAt = now;
    return Promise.all([j('/data/market.json' + V()), CN ? null : j('/data/council.json' + V())]).then(function (r) {
      if (r[0] && Array.isArray(r[0].coins)) r[0].coins.forEach(function (c) { if (c && typeof c.coin === 'string' && isFinite(c.price) && c.price > 0) PX[c.coin] = +c.price; });
      if (r[1] && r[1].council) CN = r[1];
    });
  }
  function council() {
    if (!CN || !Array.isArray(CN.council.agents)) return null;
    var s = 0; CN.council.agents.forEach(function (a) { var w = Math.min(5, Math.max(0, +a.confidence || 0)); if (a.stance === 'bullish') s += w; else if (a.stance === 'bearish') s -= w; });
    var sum = CN.council[L3()] && typeof CN.council[L3()].summary === 'string' ? cl(CN.council[L3()].summary) : '';
    var first = sum.split(/(?<=[.!؟?])\s/)[0] || sum;
    return { st: s > 3 ? 'bullish' : s < -3 ? 'bearish' : 'neutral', s: s, sum: first.slice(0, 220), at: Date.parse(CN.at) || 0 };
  }

  /* ---------------------------------------------------------------- tabs, flow, figures at the top */
  var TABS = ['today', 'trade', 'alerts', 'grow', 'chat'], tab = null;
  /* Entekhab Chat inside My space: the markup is in the page (scripts/build_chat.py writes it); its scripts and style
     load only the first time the tab opens, each checked against the integrity hash the build wrote next to it */
  var chatLoaded = false;
  function loadChat() {
    if (chatLoaded) return; chatLoaded = true;
    var A = []; try { A = JSON.parse(($('#ch-assets') || {}).textContent || '[]'); } catch (x) { A = []; }
    A.forEach(function (a) {
      if (!a || typeof a.u !== 'string' || a.u.charAt(0) !== '/' || a.u.charAt(1) === '/' || typeof a.i !== 'string') return;
      var n;
      if (a.t === 'css') { n = document.createElement('link'); n.rel = 'stylesheet'; n.href = a.u; }
      else if (a.t === 'js') { n = document.createElement('script'); n.src = a.u; n.async = false; }
      else return;
      n.integrity = a.i; document.head.appendChild(n);
    });
  }
  function panelOf(id) { var n = id && document.getElementById(id); var p = n && n.closest('[data-panel]'); return p ? p.dataset.panel : null; }
  function show(k, scrollTo) {
    if (TABS.indexOf(k) < 0) k = 'today'; tab = k;
    document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== k; });
    document.querySelectorAll('#mxTabs [data-tab]').forEach(function (b) { var on = b.dataset.tab === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    /* on a narrow screen the tab bar scrolls sideways: bring the chosen tab into view without moving the page */
    var ob = document.querySelector('#mxTabs [data-tab="' + k + '"]'), tb0 = $('#mxTabs');
    if (ob && tb0 && tb0.scrollWidth > tb0.clientWidth) { var br = ob.getBoundingClientRect(), tr = tb0.getBoundingClientRect(); if (br.left < tr.left || br.right > tr.right) tb0.scrollLeft += (br.left + br.width / 2) - (tr.left + tr.width / 2); }
    try { sessionStorage.setItem('ek_me_tab', k); } catch (x) { }
    if (scrollTo) { var n = document.getElementById(scrollTo); if (n) setTimeout(function () { n.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); }
    if (k === 'trade') drawCharts();
    if (k === 'chat') loadChat();
  }
  function route() {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (TABS.indexOf(h) >= 0) return show(h);
    var p = panelOf(h); if (p) return show(p, h);
    var s = null; try { s = sessionStorage.getItem('ek_me_tab'); } catch (x) { }
    show(s || 'today');
  }
  /* the trades kept by the full journal (/journal/), in the shape of the quick one; paper and back-test ones are not a record of money */
  function fullJ() {
    var o = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^ek_jx_t_/.test(k)) o = o.concat(arr(k)); } } catch (x) { return []; }
    return o.filter(function (r) { return r && typeof r === 'object' && r.k !== 'p' && r.k !== 'b'; }).map(function (r) { var g = typeof r.rr === 'number' ? r.rr : (typeof r.g === 'number' ? r.g : (r.s === -1 ? -1 : 1) * (r.x - r.e) * r.q) - (r.f || 0) + (r.u || 0); return { s: 'long', e: 0, x: g, q: 1, f: 0 }; }).filter(function (r) { return isFinite(r.x); });
  }
  function renderTop() {
    var T3 = t(), dt = $('#mxDate'); if (dt) { try { dt.textContent = L3() === 'ckb' ? kd(Date.now(), { weekday: 1, year: 1 }) : (function (D) { return L3() === 'fa' ? D({ weekday: 'long' }) + ' ' + D({ day: 'numeric', month: 'long', year: 'numeric' }) : D({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); })(function (o) { return new Date().toLocaleDateString(loc(), o); }); } catch (x) { } }
    $('#mxTabs').innerHTML = TABS.map(function (k) { return '<button type="button" role="tab" data-tab="' + k + '">' + e(T3.tabs[k]) + '</button>'; }).join('');
    $('#mxTabs').querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () {
        show(b.dataset.tab); history.replaceState(null, '', '#' + b.dataset.tab); var tb = $('#mxTabs'), y = tb.getBoundingClientRect().top + scrollY - 70;
        /* the chat fills the screen under the sticky tab bar, so it is brought up to sit just below it */
        if (b.dataset.tab === 'chat') { var pn = document.querySelector('[data-panel="chat"]'); if (pn) { var st = parseFloat(getComputedStyle(tb).top) || 64; scrollTo({ top: pn.getBoundingClientRect().top + scrollY - st - tb.offsetHeight - 8, behavior: 'smooth' }); } return; }
        if (scrollY > y) scrollTo({ top: y, behavior: 'smooth' });
      };
      b.onkeydown = function (ev) { var i = TABS.indexOf(b.dataset.tab), d = ev.key === 'ArrowLeft' ? 1 : ev.key === 'ArrowRight' ? -1 : 0; if (L3() === 'en') d = -d; if (!d) return; ev.preventDefault(); var n = TABS[(i + d + TABS.length) % TABS.length]; show(n); var nb = $('#mxTabs [data-tab="' + n + '"]'); if (nb) nb.focus(); };
    });
    var IDs = ideas(), P = paper(), LP = livePos(), PL = plans().filter(function (p) { return p.status === 'active'; }), J = arr('ek_journal').concat(fullJ());
    var cnt = [IDs.filter(function (x) { return x.st === 'idea'; }).length, (P ? P.pos.length : 0) + LP.length + PL.length, J.length, arr('ek_port').length];
    var go = ['ideasS', 'posS', 'journalS', 'pfS'];
    $('#mxFlow').innerHTML = T3.flow.map(function (f, i) { return '<a class="mx-st" href="#' + go[i] + '"><span class="mx-si" aria-hidden="true">' + f[0] + '</span><span><b>' + e(f[1]) + '</b><small>' + e(f[2]) + '</small></span><em>' + hN(cnt[i]) + '</em></a>' + (i < 3 ? '<i class="mx-ar" aria-hidden="true">' + T('hArr') + '</i>' : ''); }).join('');
    $('#mxFlow').querySelectorAll('a').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); var id = a.getAttribute('href').slice(1); history.replaceState(null, '', '#' + id); show('trade', id); }; });
    var w = 0; J.forEach(function (r) { if (r && isFinite(r.x) && isFinite(r.e)) { if ((r.x - r.e) * (r.s === 'short' ? -1 : 1) * r.q - (r.f || 0) >= 0) w++; } });
    var al = alertsAll().filter(function (a) { return a.on; }).length, stk = typeof streak === 'function' ? streak() : 0;
    var K = T3.kpi;
    $('#mxKpi').innerHTML = [[cnt[1], K.pos, 'trade', 'posS'], [cnt[0], K.idea, 'trade', 'ideasS'], [J.length ? hN(Math.round(w / J.length * 100)) + (L3() === 'en' ? '%' : '٪') : '—', K.win, 'trade', 'journalS'], [al, K.al, 'alerts', 'alertC'], [stk, K.st, 'grow', '']]
      .map(function (k) { return '<a class="mx-k" href="#' + (k[3] || k[2]) + '" data-go="' + k[2] + '" data-to="' + k[3] + '"><b>' + (typeof k[0] === 'number' ? hN(k[0]) : e(k[0])) + '</b><small>' + e(k[1]) + '</small></a>'; }).join('');
    $('#mxKpi').querySelectorAll('[data-go]').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); show(a.dataset.go, a.dataset.to || null); }; });
    if (tab) show(tab);
  }

  /* ---------------------------------------------------------------- ideas and plans */
  var iOpen = false, take = null;
  function rr(x) { if (!x.e || !x.tp || !x.sl) return null; var r = Math.abs(x.e - x.sl); return r > 0 ? Math.abs(x.tp - x.e) / r : null; }
  function sideOk(x) { if (!x.e) return true; var L = x.s === 'long'; if (x.tp && (L ? x.tp <= x.e : x.tp >= x.e)) return false; if (x.sl && (L ? x.sl >= x.e : x.sl <= x.e)) return false; return true; }
  function renderIdeas() {
    var T3 = t(), F = T3.iF, a = ideas().filter(function (x) { return x.st !== 'done'; }).sort(function (p, q) { return (q.at || 0) - (p.at || 0); });
    var h = '<div class="mn-h"><h3>💡 ' + e(T3.iT) + '</h3>' + (iOpen ? '' : '<button class="btn p" type="button" id="mnIa">' + e(T3.iAdd) + '</button>') + '</div><p class="lead mn-sub">' + e(T3.iL) + '</p>';
    if (iOpen) h += '<form class="mn-jf" id="mnIf" novalidate>' +
      '<label>' + e(F.c) + '<input name="c" dir="ltr" maxlength="12" placeholder="BTC" required></label>' +
      '<label>' + e(F.s) + '<select name="s"><option value="long">' + e(T3.long) + '</option><option value="short">' + e(T3.short) + '</option></select></label>' +
      '<label>' + e(F.e) + '<input name="e" inputmode="decimal" dir="ltr"></label><label>' + e(F.tp) + '<input name="tp" inputmode="decimal" dir="ltr"></label><label>' + e(F.sl) + '<input name="sl" inputmode="decimal" dir="ltr"></label>' +
      '<label class="mn-wide">' + e(F.why) + '<textarea name="why" rows="2" maxlength="400"></textarea></label><p class="mn-err" id="mnIe" role="alert" hidden></p>' +
      '<div class="mn-wide mn-row"><button class="btn p" type="submit">' + e(T3.iSave) + '</button><button class="btn" type="button" id="mnIx">' + e(T3.iCancel) + '</button></div></form>';
    if (!a.length && !iOpen) h += '<p class="disc">' + e(T3.iEmpty) + '</p>';
    h += '<div class="mn-ideas">' + a.map(function (x) {
      var r = rr(x), now = PX[x.c], L = x.s === 'long';
      var bar = '';
      if (x.e && x.tp && x.sl && now) { var lo = Math.min(x.sl, x.tp), hi = Math.max(x.sl, x.tp), f = function (v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); }; bar = '<div class="mn-rng" aria-hidden="true"><i class="sl" style="inset-inline-start:' + f(x.sl) + '%"></i><i class="en" style="inset-inline-start:' + f(x.e) + '%"></i><i class="tp" style="inset-inline-start:' + f(x.tp) + '%"></i><i class="nw" style="inset-inline-start:' + f(now) + '%"></i></div>'; }
      var tk = take && take.id === x.id ? '<div class="mn-take"><label>' + e(take.k === 'paper' ? T3.iAmt : T3.iQty) + '<input id="mnTk" inputmode="decimal" dir="ltr" value="' + (take.k === 'paper' ? '1000' : '') + '"></label><button class="btn p" type="button" id="mnTkGo">' + e(T3.iGo) + '</button><button class="btn" type="button" id="mnTkX">' + e(T3.iCancel) + '</button><p class="mn-err" id="mnTkE" role="alert" hidden></p></div>' : '';
      return '<article class="mn-idea ' + x.s + '"><div class="mn-ih"><span class="mn-sd ' + x.s + '">' + e(L ? T3.long : T3.short) + '</span><b dir="ltr">' + e(x.c) + '</b><span class="mn-tag st-' + x.st + '">' + e(T3.st[x.st]) + '</span>' + (r ? '<span class="mn-rr">' + e(T3.iRR) + ' <b>' + hN(r.toFixed(1)) + '</b></span>' : '') + '<small>' + e(when(x.at || Date.now())) + '</small></div>' +
        (x.e || x.tp || x.sl ? '<div class="mn-ip"><span>' + e(F.e) + ' <b dir="ltr">' + px(x.e) + '</b></span><span class="up">' + e(F.tp) + ' <b dir="ltr">' + px(x.tp) + '</b></span><span class="dn">' + e(F.sl) + ' <b dir="ltr">' + px(x.sl) + '</b></span>' + (now ? '<span>' + e(T3.iNow) + ' <b dir="ltr">' + px(now) + '</b></span>' : '') + '</div>' : '') + bar +
        (x.why ? '<p class="mn-why2">' + (x.old ? '<small>' + e(T3.iOld) + '</small> ' : '') + e(x.why) + '</p>' : '') +
        (x.st === 'idea' ? '<div class="mn-row"><button class="btn p" type="button" data-tk="paper" data-id="' + e(x.id) + '">🧪 ' + e(T3.iPaper) + '</button><button class="btn" type="button" data-tk="live" data-id="' + e(x.id) + '">✅ ' + e(T3.iLive) + '</button><button class="mn-ib" type="button" data-idel="' + e(x.id) + '" aria-label="' + e(T3.iDel) + '" title="' + e(T3.iDel) + '">×</button></div>' : '') + tk + '</article>';
    }).join('') + '</div>';
    var box = $('#mnI'); box.innerHTML = h;
    var ia = $('#mnIa'); if (ia) ia.onclick = function () { iOpen = true; renderIdeas(); box.querySelector('[name=c]').focus(); };
    var ix = $('#mnIx'); if (ix) ix.onclick = function () { iOpen = false; renderIdeas(); };
    var f = $('#mnIf'); if (f) f.onsubmit = function (ev) {
      ev.preventDefault(); var g = function (k) { return f.elements[k].value; };
      var x = { id: uid(), at: Date.now(), c: sym(g('c')), s: g('s') === 'short' ? 'short' : 'long', e: num(g('e')), tp: num(g('tp')), sl: num(g('sl')), why: cl(g('why')).slice(0, 400), st: 'idea' };
      if (!x.c || [x.e, x.tp, x.sl].some(function (v) { return v !== null && isNaN(v); }) || !sideOk(x)) { var er = $('#mnIe'); er.textContent = T3.iBad; er.hidden = false; return; }
      var a2 = ideas(); a2.unshift(x); ls.set('ek_ideas', a2.slice(0, 200)); iOpen = false; renderAllTrade();
    };
    box.querySelectorAll('[data-idel]').forEach(function (b) { b.onclick = function () { ls.set('ek_ideas', ideas().filter(function (x) { return x.id !== b.dataset.idel; })); renderAllTrade(); }; });
    box.querySelectorAll('[data-tk]').forEach(function (b) { b.onclick = function () {
      var x = ideas().filter(function (y) { return y.id === b.dataset.id; })[0]; if (!x) return;
      if (!x.e || !x.sl) { take = null; renderIdeas(); var art = box.querySelector('[data-id="' + b.dataset.id + '"]').closest('article'); var p = document.createElement('p'); p.className = 'mn-err'; p.textContent = T3.iNeed; art.appendChild(p); return; }
      take = { id: x.id, k: b.dataset.tk }; renderIdeas(); var i = $('#mnTk'); if (i) i.focus();
    }; });
    var tg = $('#mnTkGo'); if (tg) tg.onclick = function () {
      var a2 = ideas(), x = a2.filter(function (y) { return y.id === take.id; })[0], v = num($('#mnTk').value), er = $('#mnTkE');
      if (!x || !v) { er.textContent = T3.iBad; er.hidden = false; return; }
      if (take.k === 'paper') {
        var P = paper() || { cash: 10000, pos: [], hist: [] }; if (!(P.cash >= v)) { er.textContent = T3.iCash; er.hidden = false; return; }
        var id = Date.now(); P.cash -= v; P.pos.push({ id: id, coin: x.c, side: x.s, amt: v, entry: x.e, sl: x.sl || null, tp: x.tp || null, t: id }); ls.set('ek_paper', P); x.st = 'paper'; x.ref = String(id);
        try { if (typeof renderPaper === 'function') renderPaper(); } catch (z) { }
      } else {
        var LP = livePos(); LP.unshift({ id: uid(), c: x.c, s: x.s, q: v, e: x.e, sl: x.sl || null, tp: x.tp || null, at: Date.now(), why: x.why.slice(0, 120), idea: x.id }); ls.set('ek_livepos', LP.slice(0, 100)); x.st = 'live';
      }
      ls.set('ek_ideas', a2); take = null; renderAllTrade(); show('trade', 'posS');
    };
    var tx = $('#mnTkX'); if (tx) tx.onclick = function () { take = null; renderIdeas(); };
  }

  /* ---------------------------------------------------------------- open positions, live */
  var closing = null;
  function renderPos() {
    var T3 = t(), P = paper(), rows = [];
    if (P) P.pos.forEach(function (x) { if (x && /^[A-Z0-9]{1,12}$/.test(x.coin || '') && x.entry > 0 && x.amt > 0) rows.push({ k: 'paper', id: String(x.id), c: x.coin, s: x.side === 'short' ? 'short' : 'long', e: +x.entry, sl: +x.sl || null, tp: +x.tp || null, amt: +x.amt, at: +x.t || 0 }); });
    livePos().forEach(function (x) { rows.push({ k: 'live', id: x.id, c: x.c, s: x.s, e: x.e, sl: x.sl, tp: x.tp, q: x.q, at: x.at, why: x.why }); });
    plans().filter(function (p) { return p.status === 'active'; }).forEach(function (p) { var tp = Array.isArray(p.targets) && p.targets[0] && +p.targets[0].p; rows.push({ k: 'plan', id: String(p.id), c: sym(p.sym), s: p.long ? 'long' : 'short', e: +p.entry, sl: +p.stop || null, tp: tp || null, q: +p.qty || 0, at: +p.at || 0 }); });
    var cn = council();
    var h = '<div class="mn-h"><h3>📈 ' + e(T3.pT) + '</h3></div><p class="lead mn-sub">' + e(T3.pL) + '</p>';
    if (cn) h += '<div class="mn-cn cn-' + cn.st + '"><span class="mn-cni" aria-hidden="true">🧠</span><div><b>' + e(T3.cT) + ': ' + e(T3.cSt[cn.st]) + '</b><p>' + e(cn.sum) + '</p><small>' + e(when(cn.at)) + ' · ' + e(T3.cNote) + '</small></div></div>';
    if (!rows.length) h += '<p class="disc">' + e(T3.pEmpty) + '</p>';
    h += '<div class="mn-pos">' + rows.map(function (r) {
      var now = PX[r.c], L = r.s === 'long', d = L ? 1 : -1, ch = now ? (now / r.e - 1) * 100 * d : null;
      var pnl = now == null ? null : r.k === 'paper' ? r.amt * (now / r.e - 1) * d : r.q ? (now - r.e) * r.q * d : null;
      var prog = null; if (now && r.tp) prog = (now - r.e) / (r.tp - r.e) * 100;
      var tipK = !r.sl ? 'nosl' : now && r.sl && Math.abs(now - r.sl) / Math.abs(r.e - r.sl) < .3 && (L ? now < r.e : now > r.e) ? 'sl' : prog != null && prog >= 85 ? 'tp' : prog != null && prog >= 50 ? 'half' : cn && cn.st !== 'neutral' ? ((cn.st === 'bullish') === L ? 'with' : 'against') : 'wait';
      var bar = '';
      if (r.sl && r.tp && now) { var lo = Math.min(r.sl, r.tp), hi = Math.max(r.sl, r.tp), f = function (v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); }, a = f(r.e), b = f(now); bar = '<div class="mn-rng big" aria-hidden="true"><b class="fill ' + ((ch || 0) >= 0 ? 'up' : 'dn') + '" style="inset-inline-start:' + Math.min(a, b) + '%;width:' + Math.abs(b - a) + '%"></b><i class="sl" style="inset-inline-start:' + f(r.sl) + '%"></i><i class="en" style="inset-inline-start:' + a + '%"></i><i class="tp" style="inset-inline-start:' + f(r.tp) + '%"></i><i class="nw" style="inset-inline-start:' + b + '%"></i></div>'; }
      var cls = closing === r.id ? '<div class="mn-take"><label>' + e(T3.pExit) + '<input id="mnEx" inputmode="decimal" dir="ltr" value="' + (now ? +now.toPrecision(8) : '') + '"></label><button class="btn p" type="button" id="mnExGo">' + e(T3.pDone) + '</button><button class="btn" type="button" id="mnExX">' + e(T3.iCancel) + '</button></div>' : '';
      return '<article class="mn-p ' + r.s + '"><div class="mn-ih"><span class="mn-sd ' + r.s + '">' + e(L ? T3.long : T3.short) + '</span><b dir="ltr">' + e(r.c) + '</b><span class="mn-tag src-' + r.k + '">' + e(T3.src[r.k]) + '</span><small>' + e(when(r.at || Date.now())) + '</small></div>' +
        '<div class="mn-pf"><div><small>' + e(T3.pPnl) + '</small><b class="' + ((pnl || ch || 0) >= 0 ? 'up' : 'dn') + '">' + (pnl != null ? e(usd(pnl)) : '—') + '</b><em class="' + ((ch || 0) >= 0 ? 'up' : 'dn') + '">' + (ch != null ? e(pct(ch)) : '') + '</em></div><div><small>' + e(T3.pTo) + '</small><b>' + (prog != null ? hN(Math.round(Math.max(-99, Math.min(199, prog)))) + (L3() === 'en' ? '%' : '٪') : '—') + '</b></div><div><small>' + e(T3.iF.e) + ' → ' + e(T3.iNow) + '</small><b dir="ltr">' + px(r.e) + ' → ' + px(now) + '</b></div></div>' + bar +
        '<p class="mn-tip">💬 ' + e(T3.tip[tipK]) + '</p>' +
        (r.k === 'live' ? (closing === r.id ? cls : '<div class="mn-row"><button class="btn" type="button" data-cl="' + e(r.id) + '">' + e(T3.pClose) + '</button></div>') : r.k === 'plan' ? '<a class="mn-lk" href="/market/">' + e(T3.pOpen) + ' ' + T('hArr') + '</a>' : '<a class="mn-lk" href="#paper" data-pp="1">' + e(T3.src.paper) + ' ' + T('hArr') + '</a>') + '</article>';
    }).join('') + '</div>';
    var box = $('#mnP'); box.innerHTML = h;
    box.querySelectorAll('[data-pp]').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); show('trade', 'paper'); }; });
    box.querySelectorAll('[data-cl]').forEach(function (b) { b.onclick = function () { closing = b.dataset.cl; renderPos(); var i = $('#mnEx'); if (i) i.focus(); }; });
    var x = $('#mnExX'); if (x) x.onclick = function () { closing = null; renderPos(); };
    var g = $('#mnExGo'); if (g) g.onclick = function () {
      var ex = num($('#mnEx').value); if (!ex) return;
      var LP = livePos(), p = LP.filter(function (y) { return y.id === closing; })[0]; if (!p) return;
      var J = arr('ek_journal'); J.unshift({ d: new Date().toISOString().slice(0, 10), p: p.c, s: p.s, q: p.q, e: p.e, x: ex, f: 0, sl: p.sl || null, n: cl(p.why || '').slice(0, 120) });
      ls.set('ek_journal', J.slice(0, 400)); ls.set('ek_livepos', LP.filter(function (y) { return y.id !== closing; }));
      if (p.idea) ls.set('ek_ideas', ideas().map(function (y) { if (y.id === p.idea) y.st = 'done'; return y; }));
      closing = null; renderAllTrade(); try { if (window.renderMine) renderMine(); } catch (z) { } show('trade', 'journalS');
    };
  }

  /* ---------------------------------------------------------------- journal charts: 2D and a turning 3D view */
  var chSrc = 'all', spin = null;
  function trades() {
    var out = [];
    if (chSrc !== 'paper') arr('ek_journal').forEach(function (r) { if (!r || !isFinite(r.x) || !isFinite(r.e) || !(r.q > 0) || typeof r.d !== 'string') return; var dd = r.s === 'short' ? -1 : 1, net = (r.x - r.e) * r.q * dd - (+r.f || 0); out.push({ t: Date.parse(r.d) || 0, sym: sym(r.p) || '?', pnl: net, pc: net / (r.e * r.q) * 100 }); });
    var P = paper(); if (chSrc !== 'real' && P && Array.isArray(P.hist)) P.hist.forEach(function (h) { if (!h || !isFinite(h.pnl) || !(h.amt > 0)) return; out.push({ t: +h.t2 || +h.t || 0, sym: sym(h.coin) || '?', pnl: +h.pnl, pc: h.pnl / h.amt * 100 }); });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function sample() { var S = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'], v = [2.1, -1, 3.4, 1.2, -0.8, 4.6, -1.1, 2.8, 0.9, -1.6, 5.2, 1.7, -0.6, 3.1], t0 = Date.now() - 30 * 864e5; return v.map(function (p, i) { return { t: t0 + i * 2 * 864e5, sym: S[(i * 3) % 5], pnl: p * 50, pc: p }; }); }
  function canvas(id, h) { var c = document.getElementById(id); if (!c) return null; var w = c.clientWidth || c.parentNode.clientWidth || 300, r = Math.min(2, window.devicePixelRatio || 1); c.width = w * r; c.height = h * r; c.style.height = h + 'px'; var x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); return { x: x, w: w, h: h }; }
  var css = function (v, d) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || d; };
  function drawEq(T) {
    var c = canvas('mnCe', 190); if (!c) return; var x = c.x, W = c.w, H = c.h, pad = 26, eq = [0]; T.forEach(function (a) { eq.push(eq[eq.length - 1] + a.pnl); });
    var mn = Math.min.apply(null, eq), mx = Math.max.apply(null, eq); if (mx === mn) { mx += 1; mn -= 1; }
    var X = function (i) { return pad + i / (eq.length - 1 || 1) * (W - pad * 2); }, Y = function (v) { return 12 + (1 - (v - mn) / (mx - mn)) * (H - 36); };
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; for (var g = 0; g < 4; g++) { var yy = 12 + g * (H - 36) / 3; x.beginPath(); x.moveTo(pad, yy); x.lineTo(W - pad, yy); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(pad, Y(0)); x.lineTo(W - pad, Y(0)); x.stroke(); x.setLineDash([]);
    var up = eq[eq.length - 1] >= 0, col = up ? '#22c55e' : '#ef4444', gr = x.createLinearGradient(0, 12, 0, H - 24); gr.addColorStop(0, up ? 'rgba(34,197,94,.35)' : 'rgba(239,68,68,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.beginPath(); eq.forEach(function (v, i) { if (i) x.lineTo(X(i), Y(v)); else x.moveTo(X(i), Y(v)); }); x.lineTo(X(eq.length - 1), H - 24); x.lineTo(X(0), H - 24); x.closePath(); x.fillStyle = gr; x.fill();
    x.beginPath(); eq.forEach(function (v, i) { if (i) x.lineTo(X(i), Y(v)); else x.moveTo(X(i), Y(v)); }); x.strokeStyle = col; x.lineWidth = 2.4; x.lineJoin = 'round'; x.stroke();
    eq.forEach(function (v, i) { if (!i) return; x.beginPath(); x.arc(X(i), Y(v), 2.6, 0, 7); x.fillStyle = T[i - 1].pnl >= 0 ? '#22c55e' : '#ef4444'; x.fill(); });
    x.fillStyle = css('--mute', '#9aa'); x.font = '11px Vazirmatn, sans-serif'; x.textAlign = 'start'; x.direction = 'ltr'; x.fillText(usd(mx), 4, 12); x.fillText(usd(mn), 4, H - 26);
    x.textAlign = 'end'; x.fillStyle = col; x.font = '700 13px Vazirmatn, sans-serif'; x.fillText(usd(eq[eq.length - 1]), W - 4, H - 6);
  }
  function drawSym(T) {
    var m = {}; T.forEach(function (a) { m[a.sym] = (m[a.sym] || 0) + a.pnl; }); var k = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 8);
    var c = canvas('mnCs', Math.max(90, k.length * 26 + 10)); if (!c) return; var x = c.x, W = c.w, mx = Math.max.apply(null, k.map(function (s) { return Math.abs(m[s]); }).concat([1])), mid = W / 2;
    var rtl = L3() !== 'en';
    k.forEach(function (s, i) { var y = 6 + i * 26, v = m[s], len = Math.abs(v) / mx * (W / 2 - 60), dir = (v >= 0) !== rtl ? 1 : -1;
      x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(8, y, W - 16, 20);
      var gr = x.createLinearGradient(mid, 0, mid + dir * len, 0); gr.addColorStop(0, v >= 0 ? 'rgba(34,197,94,.35)' : 'rgba(239,68,68,.35)'); gr.addColorStop(1, v >= 0 ? '#22c55e' : '#ef4444'); x.fillStyle = gr;
      x.fillRect(dir > 0 ? mid : mid - len, y + 3, len, 14);
      x.fillStyle = css('--ink', '#e8eef0'); x.font = '700 11px Vazirmatn, sans-serif'; x.direction = 'ltr'; x.textAlign = dir > 0 ? 'end' : 'start'; x.fillText(s, dir > 0 ? mid - 6 : mid + 6, y + 14);
      x.fillStyle = v >= 0 ? '#86efac' : '#fca5a5'; x.font = '11px Vazirmatn, sans-serif'; x.textAlign = dir > 0 ? 'start' : 'end'; x.fillText(usd(v), dir > 0 ? mid + len + 6 : mid - len - 6, y + 14); });
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(mid, 2); x.lineTo(mid, c.h - 2); x.stroke();
  }
  var V3 = { yaw: .7, pit: .42, drag: null, T: [] };
  function draw3() {
    var c = canvas('mnC3', 280); if (!c) return; var x = c.x, W = c.w, H = c.h, T = V3.T; if (!T.length) return;
    var syms = []; T.forEach(function (a) { if (syms.indexOf(a.sym) < 0) syms.push(a.sym); });
    var mp = Math.max.apply(null, T.map(function (a) { return Math.abs(a.pc); }).concat([1]));
    var cy = Math.cos(V3.yaw), sy = Math.sin(V3.yaw), cp = Math.cos(V3.pit), sp = Math.sin(V3.pit), S = Math.min(W, H) * .36;
    function P3(px_, py, pz) { var X = px_ * cy - pz * sy, Z = px_ * sy + pz * cy, Y = py * cp - Z * sp, Z2 = py * sp + Z * cp, k = 4.6 / (4.6 + Z2); return { x: W / 2 + X * S * k, y: H / 2 - Y * S * k + 10, z: Z2, k: k }; }
    x.lineWidth = 1;
    for (var g = -1; g <= 1.001; g += .5) { [[g, -1, -1], [g, -1, 1]].reduce(function (a, b) { var p = P3(a[0], a[1], a[2]), q = P3(b[0], b[1], b[2]); x.strokeStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); return b; });
      [[-1, -1, g], [1, -1, g]].reduce(function (a, b) { var p = P3(a[0], a[1], a[2]), q = P3(b[0], b[1], b[2]); x.strokeStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); return b; }); }
    var o = P3(-1, 0, -1), o2 = P3(1, 0, -1), o3 = P3(-1, 0, 1); x.strokeStyle = 'rgba(247,147,26,.45)'; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(o.x, o.y); x.lineTo(o2.x, o2.y); x.moveTo(o.x, o.y); x.lineTo(o3.x, o3.y); x.stroke(); x.setLineDash([]);
    var pts = T.map(function (a, i) { var px_ = T.length > 1 ? i / (T.length - 1) * 2 - 1 : 0, py = a.pc / mp, pz = syms.length > 1 ? syms.indexOf(a.sym) / (syms.length - 1) * 2 - 1 : 0; return { a: a, p: P3(px_, py * .95, pz), f: P3(px_, -1, pz), b: P3(px_, 0, pz) }; }).sort(function (u, v) { return v.p.z - u.p.z; });
    pts.forEach(function (q) { var up = q.a.pc >= 0; x.strokeStyle = up ? 'rgba(34,197,94,.35)' : 'rgba(239,68,68,.35)'; x.beginPath(); x.moveTo(q.b.x, q.b.y); x.lineTo(q.p.x, q.p.y); x.stroke();
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(q.f.x, q.f.y, 3 * q.f.k, 1.4 * q.f.k, 0, 0, 7); x.fill();
      var r = (3 + Math.min(6, Math.abs(q.a.pc) / mp * 6)) * q.p.k, gr = x.createRadialGradient(q.p.x - r / 3, q.p.y - r / 3, 1, q.p.x, q.p.y, r); gr.addColorStop(0, up ? '#bbf7d0' : '#fecaca'); gr.addColorStop(1, up ? '#16a34a' : '#dc2626'); x.fillStyle = gr; x.beginPath(); x.arc(q.p.x, q.p.y, r, 0, 7); x.fill(); });
    x.fillStyle = css('--mute', '#9aa'); x.font = '10px Vazirmatn, sans-serif'; x.direction = 'ltr'; x.textAlign = 'center';
    syms.forEach(function (s, i) { var q = P3(1.12, -1, syms.length > 1 ? i / (syms.length - 1) * 2 - 1 : 0); x.fillText(s, q.x, q.y); });
  }
  function drawCharts() {
    var box = $('#mnC'); if (!box || box.closest('[hidden]')) return;
    var T3 = t(), T = trades(), smp = !T.length; if (smp) T = sample(); V3.T = T;
    var fresh = !box.querySelector('#mnCe');
    if (fresh) {
      box.innerHTML = '<div class="mn-h"><h3>📊 ' + e(T3.chT) + '</h3><div class="mn-seg" role="group">' + [['all', T3.chAll], ['real', T3.chReal], ['paper', T3.chPaper]].map(function (s) { return '<button type="button" data-cs="' + s[0] + '" aria-pressed="' + (chSrc === s[0]) + '" class="' + (chSrc === s[0] ? 'on' : '') + '">' + e(s[1]) + '</button>'; }).join('') + '</div></div>' +
        '<p class="mn-smp" id="mnCsm" hidden></p><figure class="mn-fig"><figcaption>' + e(T3.chEq) + '</figcaption><canvas id="mnCe" role="img" aria-label="' + e(T3.chEq) + '"></canvas></figure>' +
        '<div class="mn-c2"><figure class="mn-fig"><figcaption>' + e(T3.ch3) + ' <small>' + e(T3.ch3h) + '</small></figcaption><canvas id="mnC3" class="mn-3d" role="img" aria-label="' + e(T3.ch3) + '"></canvas></figure>' +
        '<figure class="mn-fig"><figcaption>' + e(T3.chSym) + '</figcaption><canvas id="mnCs" role="img" aria-label="' + e(T3.chSym) + '"></canvas></figure></div>';
      box.querySelectorAll('[data-cs]').forEach(function (b) { b.onclick = function () { chSrc = b.dataset.cs; box.innerHTML = ''; drawCharts(); }; });
      var cv = $('#mnC3');
      cv.addEventListener('pointerdown', function (ev) { V3.drag = { x: ev.clientX, y: ev.clientY, yaw: V3.yaw, pit: V3.pit }; cv.setPointerCapture(ev.pointerId); });
      cv.addEventListener('pointermove', function (ev) { if (!V3.drag) return; V3.yaw = V3.drag.yaw + (ev.clientX - V3.drag.x) / 120; V3.pit = Math.max(-.2, Math.min(1.2, V3.drag.pit + (ev.clientY - V3.drag.y) / 160)); draw3(); });
      ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { V3.drag = null; }); });
      var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('nx-lite');
      if (!still && 'IntersectionObserver' in window) {
        var vis = false; new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis && !spin) loop(); }).observe(cv);
        var last = 0; function loop() { spin = requestAnimationFrame(function (ts) { spin = null; if (!vis || document.hidden || !cv.isConnected) return; if (!V3.drag && ts - last > 33) { V3.yaw += .006; draw3(); last = ts; } loop(); }); }
      }
    }
    var sm = $('#mnCsm'); sm.hidden = !smp; sm.textContent = smp ? T3.chSample : '';
    drawEq(T); drawSym(T); draw3();
  }

  /* ---------------------------------------------------------------- the smart alert center */
  function alertsAll() {
    var T3 = t(), out = [], LOG = arr('ek_pro_alert_log'), last = {};
    LOG.forEach(function (l) { if (l && l.id && (!last[l.id] || l.t > last[l.id])) last[l.id] = +l.t; });
    arr('ek_pro_alerts').forEach(function (a) { if (!a || typeof a.sym !== 'string') return; var ct = condTxt(a); out.push({ src: 'market', ref: String(a.id), sym: sym(a.sym), ed: mkEditable(a), snd: a.snd !== false, txt: (ct ? ct + (a.msg ? ' · ' + cl(a.msg) : '') : cl(a.msg || a.expr || a.k || '')).slice(0, 120), tf: cl(a.tf).slice(0, 6), mode: a.mode === 'every' ? T3.aEvery : T3.aOnce, on: a.on !== false, at: +a.at || 0, fired: last[a.id] || 0 }); });
    plans().filter(function (p) { return p.status !== 'closed'; }).forEach(function (p) { out.push({ src: 'plan', ref: String(p.id), sym: sym(p.sym), txt: T3.aPlan(!!p.long, px(+p.entry), px(+p.stop)) + (p.kind === 'odm' ? ' · ODM' : ''), tf: cl(p.tf).slice(0, 6), on: p.mute !== true && (p.status === 'active' || p.status === 'planned' || !p.status), at: +p.at || 0, fired: 0 }); });
    var MT = (typeof T === 'function' && T('metrics')) || {};
    arr('ek_alerts').forEach(function (r) { if (!r || typeof r.coin !== 'string') return; var cs = Array.isArray(r.conds) && r.conds.length ? r.conds : [{ m: r.metric, op: r.op, v: r.val }]; out.push({ src: 'me', ref: String(r.id), sym: sym(r.coin), txt: cs.map(function (c) { return (MT[c.m] || cl(c.m)) + ' ' + (c.m === 'signal' ? cl(c.v) : cl(c.op) + ' ' + cl(c.v)); }).join(' + ').slice(0, 90), on: r.off !== true, at: +r.t || +r.at || (+r.id > 1e12 ? +r.id : 0), fired: +r.last || 0 }); });
    var EV = ls.get('ek_pro_evalerts', null); if (EV && typeof EV === 'object') { var n = EV.all ? 'all' : Object.keys(EV.ev || {}).length; if (n) out.push({ src: 'cal', ref: 'cal', sym: '', txt: T3.aCal(n === 'all' ? n : hN(n)), on: EV.off !== true, at: 0, fired: 0 }); }
    return out.sort(function (a, b) { return (b.on - a.on) || (b.at - a.at); });
  }
  /* ---- switching alerts on and off, deleting them, and the reset: each writes the very store its page reads
     (/market reads ek_pro_alerts, ek_pro_plans and ek_pro_evalerts; every page's ui.js reads ek_alerts), so a
     change here stops the alert wherever it runs, in this tab, in another tab and, when signed in, on other devices */
  /* switched on again: it counts from this moment, as on /market, so what it rang for before is over (Omid Dabbaghchi Mokri) */
  function fromNow(a, on) { if (on && !a.on) { a.from = Date.now(); delete a.bar; delete a.ms; } a.on = on; }
  function setOn(src, ref, on) {
    if (src === 'market') { ls.set('ek_pro_alerts', arr('ek_pro_alerts').map(function (a) { if (a && String(a.id) === ref) fromNow(a, !!on); return a; })); }
    else if (src === 'plan') { ls.set('ek_pro_plans', arr('ek_pro_plans').map(function (p) { if (p && String(p.id) === ref) { if (on) delete p.mute; else p.mute = true; } return p; })); }
    else if (src === 'me') { ls.set('ek_alerts', arr('ek_alerts').map(function (r) { if (r && String(r.id) === ref) { if (on) delete r.off; else r.off = true; } return r; })); }
    else if (src === 'cal') { var EV = ls.get('ek_pro_evalerts', null); if (EV && typeof EV === 'object') { if (on) delete EV.off; else EV.off = true; ls.set('ek_pro_evalerts', EV); } }
  }
  function delOne(src, ref) {
    if (src === 'market') ls.set('ek_pro_alerts', arr('ek_pro_alerts').filter(function (a) { return !(a && String(a.id) === ref); }));
    else if (src === 'me') ls.set('ek_alerts', arr('ek_alerts').filter(function (r) { return !(r && String(r.id) === ref); }));
    else if (src === 'cal') { var EV = ls.get('ek_pro_evalerts', null); if (EV && typeof EV === 'object') { EV.all = false; EV.ev = {}; delete EV.off; ls.set('ek_pro_evalerts', EV); } }
  }
  var AK = ['ek_pro_alerts', 'ek_pro_alert_log', 'ek_alerts', 'ek_alert_log', 'ek_pro_evalerts', 'ek_pro_plans'], undoBk = null, undoT = 0, aMsg = '';
  function snap() { var o = {}; AK.forEach(function (k) { o[k] = ls.get(k, null); }); return o; }
  function keepUndo(msg) { undoBk = snap(); aMsg = msg; clearTimeout(undoT); undoT = setTimeout(function () { undoBk = null; aMsg = ''; renderAlertC(); }, 15000); }
  function allOnOff(on) {
    keepUndo(on ? t().aOnDone : t().aOffDone);
    ls.set('ek_pro_alerts', arr('ek_pro_alerts').map(function (a) { if (a) fromNow(a, !!on); return a; }));
    ls.set('ek_alerts', arr('ek_alerts').map(function (r) { if (r) { if (on) delete r.off; else r.off = true; } return r; }));
    ls.set('ek_pro_plans', arr('ek_pro_plans').map(function (p) { if (p && p.status !== 'closed') { if (on) delete p.mute; else p.mute = true; } return p; }));
    var EV = ls.get('ek_pro_evalerts', null); if (EV && typeof EV === 'object') { if (on) delete EV.off; else EV.off = true; ls.set('ek_pro_evalerts', EV); }
  }
  function resetAll() {
    keepUndo(t().aRstDone);
    ls.set('ek_pro_alerts', []); ls.set('ek_pro_alert_log', []); ls.set('ek_alerts', []); ls.set('ek_alert_log', []);
    var EV = ls.get('ek_pro_evalerts', null); if (EV && typeof EV === 'object') { EV.all = false; EV.ev = {}; EV.done = {}; delete EV.off; ls.set('ek_pro_evalerts', EV); }
    ls.set('ek_pro_plans', arr('ek_pro_plans').map(function (p) { if (p && p.status !== 'closed') p.mute = true; return p; }));
  }
  function undo() { var b = undoBk; if (!b) return; AK.forEach(function (k) { if (b[k] == null) { try { localStorage.removeItem(k); } catch (z) { } } else ls.set(k, b[k]); }); undoBk = null; aMsg = ''; clearTimeout(undoT); }
  function confirmReset() {
    var T3 = t(), back = document.activeElement, d = document.createElement('div');
    d.className = 'mn-dlg'; d.innerHTML = '<div class="mn-dbg" data-x></div><div class="mn-dbox" role="alertdialog" aria-modal="true" aria-labelledby="mnDT" aria-describedby="mnDB"><span class="mn-dic" aria-hidden="true">' + RST + '</span><h4 id="mnDT">' + e(T3.aRstT) + '</h4><p id="mnDB">' + e(T3.aRstB) + '</p><div class="mn-dbt"><button type="button" class="mn-bt" data-x>' + e(T3.aNo) + '</button><button type="button" class="mn-bt mn-bdg" data-y>' + e(T3.aRstY) + '</button></div></div>';
    document.body.appendChild(d); requestAnimationFrame(function () { d.classList.add('in'); });
    function close() { document.removeEventListener('keydown', key, true); d.classList.remove('in'); setTimeout(function () { d.remove(); }, 180); try { (document.querySelector('#mnA [data-arst]') || back).focus(); } catch (z) { } }
    function key(ev) { if (ev.key === 'Escape') { ev.preventDefault(); close(); } else if (ev.key === 'Tab') { var b = d.querySelectorAll('button'), f = b[0], l = b[b.length - 1]; if (ev.shiftKey && document.activeElement === f) { ev.preventDefault(); l.focus(); } else if (!ev.shiftKey && document.activeElement === l) { ev.preventDefault(); f.focus(); } } }
    document.addEventListener('keydown', key, true);
    d.querySelectorAll('[data-x]').forEach(function (x) { x.onclick = close; });
    d.querySelector('[data-y]').onclick = function () { resetAll(); close(); aChg(); renderAllTrade(); };
    d.querySelector('[data-x].mn-bt').focus();
  }
  var RST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5V9H8"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/></svg>',
    OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.7 3.6A6 6 0 0 1 18 8.5c0 4.2 1.4 6.4 2.3 7.5H8"/><path d="M6.3 6.6A6 6 0 0 0 6 8.5c0 4.2-1.4 6.4-2.3 7.5H12"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/><path d="M3 3l18 18"/></svg>',
    ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 8.5a6 6 0 0 1 12 0c0 4.2 1.4 6.4 2.3 7.5H3.7C4.6 14.9 6 12.7 6 8.5"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg>',
    TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.9 12.2a1.8 1.8 0 0 0 1.8 1.6h5.6a1.8 1.8 0 0 0 1.8-1.6L17.5 7"/><path d="M10 11v6M14 11v6"/></svg>';
  function aChg() { try { window.dispatchEvent(new Event('ek-alerts')); } catch (x) { } }   /* lets the rule list below redraw */
  /* ---- notifications even when the site is closed (assets/alert-watch.js does the work; this is its switch) ---- */
  var PU = {
    fa: { t: 'اعلان حتی وقتی سایت بسته است', d: 'هشدارهایت روی سرور انتخاب هم بررسی می‌شوند و مثل پیام روی گوشی یا کامپیوترت می‌آیند؛ رایگان و بدون ثبت‌نام.', onS: 'روشن است؛ هشدارها حتی با سایت بسته می‌رسند.', wait: 'روشن است؛ در حال هماهنگ شدن با سرور…', den: 'اجازهٔ اعلان برای این سایت در مرورگر بسته است؛ از تنظیمات سایت در مرورگر اجازه بده و دوباره روشنش کن.', no: 'این مرورگر اعلان پس‌زمینه ندارد. در آیفون، اول سایت را به صفحهٔ اصلی اضافه کن و از همان‌جا باز کن.', okOn: 'روشن شد؛ یک اعلان آزمایشی هم برایت آمد.', okOff: 'خاموش شد؛ هشدارها دوباره فقط با سایت باز بررسی می‌شوند.', err: 'وصل شدن به سرور اعلان نشد؛ کمی بعد دوباره امتحان کن.', busy: 'لحظه‌ای صبر کن… اگر مرورگر اجازهٔ اعلان خواست، «اجازه» را بزن.', ask: 'به پرسش اجازهٔ اعلانِ مرورگر جواب داده نشد؛ دوباره روی کلید بزن و «اجازه» را انتخاب کن.', priv: 'فقط نشانی اعلان مرورگرت و خود هشدارها روی سرور می‌ماند؛ نه نام، نه ایمیل، نه شماره.' },
    ckb: { t: 'ئاگادارکردنەوە تەنانەت کاتێک ماڵپەڕ داخراوە', d: 'ئاگادارکەرەوەکانت لەسەر سێرڤەری ئینتیخابیش پشکنینیان بۆ دەکرێت و وەک پەیام دێنە سەر مۆبایل یان کۆمپیوتەرەکەت؛ بێبەرامبەر و بێ تۆمارکردن.', onS: 'چالاکە؛ ئاگادارکەرەوەکان تەنانەت بە ماڵپەڕی داخراو دەگەن.', wait: 'چالاکە؛ خەریکی هاوکاتکردنە لەگەڵ سێرڤەر…', den: 'ڕێگەی ئاگادارکردنەوە بۆ ئەم ماڵپەڕە لە وێبگەڕدا داخراوە؛ لە ڕێکخستنەکانی ماڵپەڕ لە وێبگەڕدا ڕێگە بدە و دووبارە چالاکی بکە.', no: 'ئەم وێبگەڕە ئاگادارکردنەوەی پاشبنەمای نییە. لە ئایفۆن، سەرەتا ماڵپەڕەکە بخە سەر شاشەی سەرەکی و لەوێوە بیکەرەوە.', okOn: 'چالاک کرا؛ ئاگادارییەکی تاقیکاریش بۆت هات.', okOff: 'کوژایەوە؛ ئاگادارکەرەوەکان دووبارە تەنها بە ماڵپەڕی کراوە پشکنینیان بۆ دەکرێت.', err: 'پەیوەندی بە سێرڤەری ئاگادارکردنەوە نەکرا؛ کەمێکی تر دووبارە هەوڵ بدەوە.', busy: 'تۆزێک چاوەڕێ بکە… ئەگەر وێبگەڕ ڕێگەی ئاگادارکردنەوەی پرسی، «ڕێگەدان» هەڵبژێرە.', ask: 'وەڵامی پرسیاری ڕێگەی ئاگادارکردنەوەی وێبگەڕ نەدرایەوە؛ دووبارە کلیلەکە دابگرە و «ڕێگەدان» هەڵبژێرە.', priv: 'تەنها ناونیشانی ئاگادارکردنەوەی وێبگەڕەکەت و خودی ئاگادارکەرەوەکان لەسەر سێرڤەر دەمێننەوە؛ نە ناو، نە ئیمەیڵ، نە ژمارە.' },
    en: { t: 'Notify me even when the site is closed', d: "Your alerts are also checked on Entekhab's server and arrive like a message on your phone or computer; free, no sign-up.", onS: 'On; alerts arrive even with the site closed.', wait: 'On; getting in step with the server…', den: 'Notifications for this site are blocked in your browser; allow them in the site settings and switch this on again.', no: 'This browser has no background notifications. On iPhone, add the site to your Home Screen first and open it from there.', okOn: 'On; a test notification was sent to you too.', okOff: 'Off; alerts are checked only while the site is open again.', err: 'Could not reach the notification server; try again in a little while.', busy: 'One moment… if your browser asks to allow notifications, choose Allow.', ask: 'The browser’s notification question was not answered; tap the switch again and choose Allow.', priv: 'Only your browser’s notification address and the alerts themselves are kept on the server; no name, email or number.' }
  }, puMsg = '', puBusy = false;
  function pushBox() {
    var P = PU[L3()], W = window.ekPush; if (!W) return '';
    if (!W.ok) return '<div class="mn-push"><div><b>📲 ' + e(P.t) + '</b><small>' + e(P.no) + '</small></div></div>';
    var st = W.state(), sub = puBusy ? P.busy : puMsg || (st.denied ? P.den : st.on ? (st.live ? P.onS : P.wait) : P.d);
    return '<div class="mn-push' + (st.on ? ' on' : '') + '"><div><b>📲 ' + e(P.t) + '</b><small role="status">' + e(sub) + '</small><small class="mn-pp">' + e(P.priv) + '</small></div>' +
      '<button type="button" class="mn-sw" role="switch" aria-checked="' + (st.on ? 'true' : 'false') + '" aria-label="' + e(P.t) + '"' + (puBusy ? ' disabled' : '') + ' data-apush><i></i></button></div>';
  }
  function pushClick() {
    var W = window.ekPush, P = PU[L3()]; if (!W || puBusy) return; var on = !W.state().on;
    puBusy = true; puMsg = ''; renderAlertC();
    (on ? W.on() : W.off()).then(function () { puMsg = on ? P.okOn : P.okOff; }, function (x) { puMsg = x && x.message === 'denied' ? P.den : x && x.message === 'noanswer' ? P.ask : P.err; })
      .then(function () { puBusy = false; renderAlertC(); var b = $('#mnA [data-apush]'); if (b) b.focus(); });
  }
  function renderAlertC() {
    var T3 = t(), A = alertsAll(), anyOn = A.some(function (a) { return a.on; }),
      h = '<div class="mn-h"><h3>🔔 ' + e(T3.aT) + '</h3><a class="mn-lk" href="/market/">' + e(T3.aManage) + ' ' + T('hArr') + '</a></div><p class="lead mn-sub">' + e(T3.aL) + '</p>' + pushBox();
    h += '<div class="mn-atb"><button type="button" class="mn-bt mn-bpr" data-amk aria-expanded="' + (MKF ? 'true' : 'false') + '">' + PLUS + '<span>' + e(T3.mk.add) + '</span></button>' + (A.length ? '<button type="button" class="mn-bt" data-aall="' + (anyOn ? 0 : 1) + '">' + (anyOn ? OFF : ON) + '<span>' + e(anyOn ? T3.aAllOff : T3.aAllOn) + '</span></button><button type="button" class="mn-bt mn-bdg" data-arst>' + RST + '<span>' + e(T3.aReset) + '</span></button>' : '') +
      (undoBk ? '<span class="mn-und" role="status">' + e(aMsg) + ' <button type="button" class="mn-lnk" data-aundo>' + e(T3.aUndo) + '</button></span>' : aMsg ? '<span class="mn-und mn-okm" role="status">✓ ' + e(aMsg) + '</span>' : '') + '</div>';
    if (!A.length) h += '<p class="disc">' + e(T3.aEmpty) + '</p>';
    h += '<ul class="mn-al">' + A.map(function (a) {
      var nm = (T3.aSrc[a.src] || '') + (a.sym ? ' ' + a.sym : '') + ' — ' + a.txt;
      return '<li class="' + (a.on ? 'on' : 'off') + '"><span class="mn-ad" aria-hidden="true"></span><div><div class="mn-ih"><span class="mn-tag src-' + a.src + '">' + e(T3.aSrc[a.src]) + '</span>' + (a.sym ? '<b dir="ltr">' + e(a.sym) + '</b>' : '') + (a.tf ? '<small dir="ltr">' + e(a.tf) + '</small>' : '') + '<span class="mn-onf">' + e(a.on ? T3.aOn : T3.aOff) + (a.mode ? ' · ' + e(a.mode) : '') + (a.snd === false ? ' · 🔇' : '') + '</span></div>' +
        '<p>' + e(a.txt) + '</p><small>' + (a.at ? e(T3.aSince) + ': ' + e(when(a.at, true)) : '') + (a.src === 'market' ? (a.at ? ' · ' : '') + e(T3.aFired) + ': ' + (a.fired ? e(when(a.fired)) : e(T3.aNever)) : '') + '</small>' + (a.src === 'plan' && !a.on ? '<small class="mn-pn">' + e(T3.aPlanNote) + '</small>' : '') + '</div>' +
        '<div class="mn-actl"><button type="button" class="mn-sw" role="switch" aria-checked="' + (a.on ? 'true' : 'false') + '" aria-label="' + e(T3.aSw + ': ' + nm) + '" title="' + e(T3.aSw) + '" data-asw="' + e(a.src) + '" data-aref="' + e(a.ref) + '"><i></i></button>' +
        (a.ed ? '<button type="button" class="mn-del mn-edb" aria-label="' + e(T3.mk.edit + ': ' + nm) + '" title="' + e(T3.mk.edit) + '" data-aed="' + e(a.ref) + '" data-aref="' + e(a.ref) + '">' + PEN + '</button>' : '<span class="mn-del mn-dph" aria-hidden="true"></span>') +
        (a.src !== 'plan' ? '<button type="button" class="mn-del" aria-label="' + e(T3.aDel + ': ' + nm) + '" title="' + e(T3.aDel) + '" data-adl="' + e(a.src) + '" data-aref="' + e(a.ref) + '">' + TRASH + '</button>' : '<span class="mn-del mn-dph" aria-hidden="true"></span>') + '</div></li>';
    }).join('') + '</ul>';
    var LOG = arr('ek_pro_alert_log').filter(function (l) { return l && l.t; }).slice(0, 6);
    if (LOG.length) h += '<h4 class="mn-h4">' + e(T3.aLog) + '</h4><ul class="mn-rl">' + LOG.map(function (l) { return '<li><a href="/market/"><span aria-hidden="true">⚡</span><span><b>' + e(cl(l.msg || l.sym).slice(0, 100)) + '</b><small>' + e(when(+l.t, true)) + '</small></span></a></li>'; }).join('') + '</ul>';
    var box = $('#mnA'), fk = document.activeElement && box.contains(document.activeElement) ? ['data-asw', 'data-adl', 'data-aed', 'data-amk', 'data-aall', 'data-arst', 'data-aundo'].filter(function (k) { return document.activeElement.hasAttribute(k); })[0] : null, fr = fk && document.activeElement.getAttribute('data-aref');
    box.innerHTML = h;
    if (fk) { var nf = box.querySelector('[' + fk + ']' + (fr ? '[data-aref="' + fr.replace(/["\\]/g, '') + '"]' : '')) || box.querySelector('[data-aall]'); if (nf) nf.focus(); }
    box.querySelectorAll('[data-asw]').forEach(function (b) { b.onclick = function () { setOn(b.dataset.asw, b.dataset.aref, b.getAttribute('aria-checked') !== 'true'); aChg(); renderAlertC(); }; });
    box.querySelectorAll('[data-adl]').forEach(function (b) { b.onclick = function () { keepUndo(t().aDelDone); delOne(b.dataset.adl, b.dataset.aref); aChg(); renderAllTrade(); }; });
    var ab = box.querySelector('[data-aall]'); if (ab) ab.onclick = function () { allOnOff(ab.dataset.aall === '1'); aChg(); renderAllTrade(); };
    var pb = box.querySelector('[data-apush]'); if (pb) pb.onclick = pushClick;
    var rb = box.querySelector('[data-arst]'); if (rb) rb.onclick = confirmReset;
    var ub = box.querySelector('[data-aundo]'); if (ub) ub.onclick = function () { undo(); aChg(); renderAllTrade(); };
    var mb = box.querySelector('[data-amk]'); if (mb) mb.onclick = function () { if (MKF && !mkS.id) { mkClose(); renderAlertC(); return; } aMsg = undoBk ? aMsg : ''; mkOpen(null); mb.setAttribute('aria-expanded', 'true'); };
    box.querySelectorAll('[data-aed]').forEach(function (b) { b.onclick = function () { var a = arr('ek_pro_alerts').filter(function (z) { return z && String(z.id) === b.dataset.aed; })[0]; if (a) mkOpen(a); }; });
    if (MKF && MKF.dataset.l !== L3()) { mkRead(); mkDraw(); }   /* language switched while the form is open */
    mkPlace();
  }

  /* ---- a manual alert, made or edited right here: written to ek_pro_alerts in the very shape the live market's alert
     dialog writes, so it shows on the chart there, fires there, and fires on every other page of the site (assets/ui.js) */
  var MKF = null, mkS = null, mkCoins = null, mkPx = {}, mkT = 0, mkSeq = 0;
  var TFS = ['5m', '15m', '1h', '4h', '1d', '1w'], EXPS = [0, 36e5, 864e5, 7 * 864e5, 30 * 864e5];
  var PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>';
  function okSym(s) { return /^[A-Z0-9]{1,12}$/.test(s || ''); }
  function nf(v) { if (!(v > 0)) return ''; var d = v >= 1000 ? 2 : v >= 1 ? 4 : 8; return String(+(+v).toFixed(d)); }
  function mkEditable(a) { return a && (a.k === 'price' || (a.k === 'ind' && a.ind && ['rsi', 'ma', 'xma'].indexOf(a.ind.id) >= 0)); }
  /* the condition of a price or indicator alert, in words */
  function condTxt(a) {
    var M = t().mk; if (!a) return '';
    if (a.k === 'price') { if (M.pp[a.c]) return M.pp[a.c] + ' ' + hN(+a.v) + (L3() === 'en' ? '%' : '٪'); if (M.pc[a.c]) return M.pc[a.c] + ' ' + px(+a.v); return ''; }
    if (a.k === 'ind' && a.ind) {
      var x = a.ind, nm = x.id === 'rsi' ? 'RSI ' + hN(x.len || 14) : x.id === 'ma' ? (x.ma === 'sma' ? 'SMA ' : 'EMA ') + hN(x.len || 50) : x.id === 'xma' ? 'EMA ' + hN(x.len || 9) + '/' + hN(x.len2 || 21) : cl(x.id).toUpperCase();
      var c = M.ic[x.id + '_' + a.c]; return nm + ' · ' + (c ? c + (x.id === 'rsi' ? ' ' + hN(+a.v) : '') : cl(a.c));
    }
    return '';
  }
  self.ekCondText = condTxt;          /* the inbox and the server's copy of an alert say it the same way (inbox.js) */
  function getCoins() {
    if (mkCoins) return Promise.resolve(mkCoins);
    return fetch('/data/market.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      mkCoins = {}; ((m && m.coins) || []).forEach(function (c) { if (c && okSym(c.coin) && c.price > 0) mkCoins[c.coin] = +c.price; }); return mkCoins;
    }).catch(function () { mkCoins = {}; return mkCoins; });
  }
  /* the price right now: Binance's public price, the site's own snapshot when that does not answer */
  function livePx(s) {
    return fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=' + s + 'USDT').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var p = j && +j.price; return p > 0 ? p : null; }).catch(function () { return null; })
      .then(function (p) { return p || getCoins().then(function (c) { return c[s] || null; }); });
  }
  function mkOpen(a) {
    var ed = mkEditable(a) ? a : null;
    mkS = ed ? { id: ed.id, sym: sym(ed.sym), kind: ed.k === 'ind' ? 'ind' : ({ pup: 1, pdn: 1, pmv: 1 }[ed.c] ? 'pct' : 'price'), c: ed.c, v: ed.v, ind: ed.ind ? JSON.parse(JSON.stringify(ed.ind)) : { id: 'rsi', len: 14 }, tf: ed.tf || '1h', mode: ed.mode === 'every' ? 'every' : 'once', exp: 0, snd: ed.snd !== false, msg: cl(ed.msg || '').slice(0, 80) }
      : { id: null, sym: 'BTC', kind: 'price', c: 'up', v: null, ind: { id: 'rsi', len: 14 }, tf: '1h', mode: 'once', exp: 0, snd: true, msg: '' };
    MKF = document.createElement('form'); MKF.className = 'mn-mk'; MKF.noValidate = true; MKF.setAttribute('aria-labelledby', 'mnMkT');
    mkDraw(); mkPlace(); mkPrice(true);
    var f = MKF.querySelector(ed ? '[name=v],[name=lv]' : '[name=sym]'); if (f) try { f.focus(); } catch (x) { }
    try { MKF.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (x) { }
  }
  function mkClose() { if (MKF) MKF.remove(); MKF = null; mkS = null; var b = $('#mnA [data-amk]'); if (b) b.focus(); }
  function mkPlace() { var box = $('#mnA'); if (!MKF || !box) return; var tb = box.querySelector('.mn-atb'); if (tb) tb.after(MKF); else box.querySelector('.mn-h').after(MKF); }
  function opt(v, l, cur) { return '<option value="' + e(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + e(l) + '</option>'; }
  function mkDraw() {
    var M = t().mk, S = mkS, k = S.kind, p = mkPx[S.sym], h = '';
    h += '<div class="mn-mkh"><h4 id="mnMkT">' + (S.id ? PEN : PLUS) + e(S.id ? M.editT : M.title) + '</h4><button type="button" class="mn-del" data-mkx aria-label="' + e(M.cancel) + '" title="' + e(M.cancel) + '">✕</button></div>';
    h += '<div class="mn-mkg"><label class="mn-mkf mn-mkc"><span>' + e(M.coin) + '</span><span class="mn-mksy"><input name="sym" dir="ltr" autocomplete="off" spellcheck="false" maxlength="12" list="mnMkL" placeholder="' + e(M.coinPh) + '" value="' + e(S.sym) + '"><em dir="ltr">/USDT</em></span></label>' +
      '<div class="mn-mkp" aria-live="polite"><span>' + e(M.now) + '</span><b dir="ltr">' + (p === undefined ? '…' : p ? px(p) + ' $' : '—') + '</b>' + (p === null ? '<small class="mn-mke">' + e(M.notFound) + '</small>' : '') + '</div></div>';
    h += '<div class="mn-seg" role="radiogroup" aria-label="' + e(M.cond) + '">' + ['price', 'pct', 'ind'].map(function (x) { return '<button type="button" role="radio" aria-checked="' + (k === x) + '" class="' + (k === x ? 'on' : '') + '" data-mkk="' + x + '">' + e(M.kind[x]) + '</button>'; }).join('') + '</div>';
    if (k === 'price') {
      if (!M.pc[S.c]) S.c = 'up';
      h += '<div class="mn-mkg"><label class="mn-mkf"><span>' + e(M.cond) + '</span><select name="c">' + ['up', 'down', 'cross', 'gt', 'lt'].map(function (x) { return opt(x, M.pc[x], S.c); }).join('') + '</select></label>' +
        '<label class="mn-mkf"><span>' + e(M.value) + '</span><input name="v" dir="ltr" inputmode="decimal" autocomplete="off"' + (S.v > 0 ? '' : ' data-auto="1"') + ' value="' + e(S.v > 0 ? nf(S.v) : p ? nf(p) : '') + '"></label></div>';
      if (p) h += '<div class="mn-chips" dir="ltr">' + [-10, -5, -2, 2, 5, 10].map(function (q) { return '<button type="button" class="chip" data-mkq="' + q + '">' + (q > 0 ? '+' : '−') + Math.abs(q) + '%</button>'; }).join('') + '</div>';
    } else if (k === 'pct') {
      if (!M.pp[S.c]) S.c = 'pup';
      h += '<div class="mn-mkg"><label class="mn-mkf"><span>' + e(M.cond) + '</span><select name="c">' + ['pup', 'pdn', 'pmv'].map(function (x) { return opt(x, M.pp[x], S.c); }).join('') + '</select></label>' +
        '<label class="mn-mkf"><span>' + e(M.pctV) + '</span><input name="v" dir="ltr" inputmode="decimal" autocomplete="off" value="' + e(S.v > 0 && S.v < 100 ? S.v : 5) + '"></label></div>';
    } else {
      var I = S.ind, id = I.id;
      var cs = id === 'rsi' ? ['up', 'down', 'gt', 'lt'] : ['up', 'down']; if (cs.indexOf(S.c) < 0) S.c = cs[0];
      h += '<div class="mn-mkg"><label class="mn-mkf"><span>' + e(M.kind.ind) + '</span><select name="ind">' + ['rsi', 'ma', 'xma'].map(function (x) { return opt(x, M.ind[x], id); }).join('') + '</select></label>' +
        '<label class="mn-mkf"><span>' + e(M.tf) + '</span><select name="tf" dir="ltr">' + TFS.map(function (x) { return opt(x, x, S.tf); }).join('') + '</select></label></div>';
      h += '<div class="mn-mkg mn-mka">' + (id === 'ma' ? '<label class="mn-mkf"><span>' + e(M.maT) + '</span><select name="ma" dir="ltr">' + opt('ema', 'EMA', I.ma || 'ema') + opt('sma', 'SMA', I.ma) + '</select></label>' : '') +
        '<label class="mn-mkf"><span>' + e(M.len) + '</span><input name="len" dir="ltr" inputmode="numeric" value="' + e(I.len || (id === 'rsi' ? 14 : id === 'ma' ? 50 : 9)) + '"></label>' +
        (id === 'xma' ? '<label class="mn-mkf"><span>' + e(M.len2) + '</span><input name="len2" dir="ltr" inputmode="numeric" value="' + e(I.len2 || 21) + '"></label>' : '') +
        '<label class="mn-mkf mn-mkcn"><span>' + e(M.cond) + '</span><select name="c">' + cs.map(function (x) { return opt(x, M.ic[id + '_' + x], S.c); }).join('') + '</select></label>' +
        (id === 'rsi' ? '<label class="mn-mkf"><span>' + e(M.level) + '</span><input name="lv" dir="ltr" inputmode="decimal" value="' + e(S.v >= 0 && S.v <= 100 && S.v != null ? S.v : 30) + '"></label>' : '') + '</div>';
    }
    h += '<div class="mn-mkg mn-mk4"><label class="mn-mkf"><span>' + e(M.mode) + '</span><select name="mode">' + opt('once', M.once, S.mode) + opt('every', M.every, S.mode) + '</select></label>' +
      '<label class="mn-mkf"><span>' + e(M.exp) + '</span><select name="exp">' + EXPS.map(function (x, i) { return opt(x, M.expO[i], S.exp); }).join('') + '</select></label>' +
      '<label class="mn-mkf mn-mkno"><span>' + e(M.note) + '</span><input name="msg" maxlength="80" autocomplete="off" value="' + e(S.msg) + '"></label></div>';
    h += '<div class="mn-mkt"><label class="mn-ck"><input type="checkbox" name="snd"' + (S.snd ? ' checked' : '') + '><span>🔊 ' + e(M.snd) + '</span></label>' +
      (window.Notification && Notification.permission !== 'denied' ? '<label class="mn-ck"><input type="checkbox" name="nt"' + (Notification.permission === 'granted' || !S.id ? ' checked' : '') + '><span>🔔 ' + e(M.nt) + '</span></label>' : '') +
      (k === 'price' ? '<label class="mn-ck"><input type="checkbox" name="tg"><span>✈️ ' + e(M.tg) + '</span></label>' : '') + '</div>';
    h += '<p class="mn-mks" aria-live="polite"></p><p class="mn-mke" role="alert" hidden></p><p class="mn-mkn">' + e(M.where) + '</p>';
    h += '<div class="mn-mkb"><button type="submit" class="mn-bt mn-bpr">' + e(S.id ? M.saveE : M.save) + '</button><button type="button" class="mn-bt" data-mkx>' + e(M.cancel) + '</button></div>';
    h += '<datalist id="mnMkL">' + Object.keys(mkCoins || {}).map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist>';
    MKF.innerHTML = h; MKF.dataset.l = L3(); mkWire(); mkSum();
  }
  /* reads the form into the state, without drawing again */
  function mkRead() {
    var f = MKF, S = mkS, q = function (n) { var x = f.querySelector('[name=' + n + ']'); return x ? x.value : null; };
    S.sym = sym(q('sym')); S.c = q('c') || S.c; S.mode = q('mode') === 'every' ? 'every' : 'once'; S.exp = +q('exp') || 0; S.msg = cl(q('msg') || '').trim().slice(0, 80);
    var sn = f.querySelector('[name=snd]'); S.snd = !sn || sn.checked;
    if (S.kind === 'ind') {
      S.tf = TFS.indexOf(q('tf')) >= 0 ? q('tf') : '1h'; S.ind.id = q('ind') || 'rsi';
      S.ind.len = Math.round(num(q('len')) || 0) || null; if (S.ind.id === 'xma') S.ind.len2 = Math.round(num(q('len2')) || 0) || null; else delete S.ind.len2;
      if (S.ind.id === 'ma') S.ind.ma = q('ma') === 'sma' ? 'sma' : 'ema'; else delete S.ind.ma;
      S.v = S.ind.id === 'rsi' ? num(q('lv')) : null; if (S.ind.id === 'rsi' && String(q('lv')).trim() === '0') S.v = 0;
    } else S.v = num(q('v'));
  }
  function mkSum() {
    if (!MKF) return; var M = t().mk; mkRead(); var S = mkS, a = mkObj(true), p = mkPx[S.sym], el = MKF.querySelector('.mn-mks');
    if (!a || !okSym(S.sym)) { el.textContent = ''; return; }
    var s = M.when + ' ' + S.sym + ' ' + condTxt(a);
    if (S.kind === 'ind') s += ' (' + S.tf + ')';
    if (S.kind === 'pct' && p) { var tg = S.c === 'pup' ? [p * (1 + S.v / 100)] : S.c === 'pdn' ? [p * (1 - S.v / 100)] : [p * (1 + S.v / 100), p * (1 - S.v / 100)]; s += ' — ' + M.from.replace('{p}', px(p)).replace('{t}', tg.map(px).join(' / ')); }
    el.textContent = s + ' · ' + (S.mode === 'every' ? M.every : M.once);
  }
  /* the alert the form describes, in the live market's shape; null when a field is wrong (err shows why) */
  function mkObj(quiet) {
    var M = t().mk, S = mkS, er = function (m) { if (!quiet) { var x = MKF.querySelector('.mn-mke[role=alert]'); x.textContent = m; x.hidden = false; } return null; };
    if (!okSym(S.sym)) return er(M.notFound);
    var a = { sym: S.sym, k: S.kind === 'ind' ? 'ind' : 'price', c: S.c, mode: S.mode };
    if (S.kind === 'price') { if (!(S.v > 0)) return er(M.bad); a.v = S.v; }
    else if (S.kind === 'pct') { if (!(S.v > 0 && S.v < 100)) return er(M.badPct); a.v = S.v; }
    else {
      var I = S.ind, len = I.len; if (!(len >= 2 && len <= 400)) return er(M.bad);
      a.ind = { id: I.id, len: len }; a.tf = S.tf;
      if (I.id === 'ma') a.ind.ma = I.ma === 'sma' ? 'sma' : 'ema';
      if (I.id === 'xma') { if (!(I.len2 >= 3 && I.len2 <= 400)) return er(M.bad); if (I.len2 <= len) return er(M.badLen); a.ind.len2 = I.len2; }
      if (I.id === 'rsi') { if (!(S.v >= 0 && S.v <= 100)) return er(M.badLv); a.v = S.v; }
    }
    return a;
  }
  function mkPrice(redraw) {
    var s = mkS && mkS.sym, my = ++mkSeq; if (!okSym(s)) return;
    if (mkPx[s] !== undefined && !redraw) return;
    getCoins().then(function () { return livePx(s); }).then(function (p) {
      if (!MKF || my !== mkSeq || mkS.sym !== s) return;
      var was = mkPx[s]; mkPx[s] = p;
      var b = MKF.querySelector('.mn-mkp b'); if (b) b.textContent = p ? px(p) + ' $' : '—';
      var nb = MKF.querySelector('.mn-mkp .mn-mke'); if (nb) nb.remove(); if (!p) MKF.querySelector('.mn-mkp').insertAdjacentHTML('beforeend', '<small class="mn-mke">' + e(t().mk.notFound) + '</small>');
      var v = MKF.querySelector('[name=v]');
      if (mkS.kind === 'price' && v && p && (!v.value || v.dataset.auto)) v.value = nf(p);
      if (mkS.kind === 'price' && !!was !== !!p) { mkRead(); mkDraw(); } else mkSum();
      var dl = MKF.querySelector('#mnMkL'); if (dl && !dl.options.length && mkCoins) dl.innerHTML = Object.keys(mkCoins).map(function (c) { return '<option value="' + c + '">'; }).join('');
    });
  }
  function mkWire() {
    var f = MKF;
    f.querySelectorAll('[data-mkx]').forEach(function (b) { b.onclick = mkClose; });
    f.onkeydown = function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); mkClose(); } };
    f.querySelectorAll('[data-mkk]').forEach(function (b) { b.onclick = function () { mkRead(); if (mkS.kind === b.dataset.mkk) return; mkS.kind = b.dataset.mkk; mkS.v = null; mkDraw(); var n = MKF.querySelector('[data-mkk="' + mkS.kind + '"]'); if (n) n.focus(); }; });
    var sy = f.querySelector('[name=sym]');
    var vi = f.querySelector('[name=v]'); if (vi) vi.addEventListener('input', function () { delete vi.dataset.auto; });
    sy.oninput = function () { var c = sy.selectionStart; sy.value = sy.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); try { sy.setSelectionRange(c, c); } catch (x) { } clearTimeout(mkT); mkT = setTimeout(function () { mkRead(); var v = f.querySelector('[name=v]'); if (mkS.kind === 'price' && v) v.value = ''; mkPrice(); mkSum(); }, 450); };
    var ind = f.querySelector('[name=ind]'); if (ind) ind.onchange = function () { mkRead(); var id = ind.value; mkS.ind = { id: id, len: id === 'rsi' ? 14 : id === 'ma' ? 50 : 9 }; if (id === 'xma') mkS.ind.len2 = 21; if (id === 'ma') mkS.ind.ma = 'ema'; mkS.v = id === 'rsi' ? 30 : null; mkDraw(); var n = MKF.querySelector('[name=ind]'); if (n) n.focus(); };
    f.querySelectorAll('[data-mkq]').forEach(function (b) { b.onclick = function () { var p = mkPx[mkS.sym], q = +b.dataset.mkq; if (!p) return; var v = f.querySelector('[name=v]'); v.value = nf(p * (1 + q / 100)); delete v.dataset.auto; var c = f.querySelector('[name=c]'); if (c && (c.value === 'up' || c.value === 'down')) c.value = q > 0 ? 'up' : 'down'; mkSum(); }; });
    f.oninput = function (ev) { if (ev.target !== sy) { var x = f.querySelector('.mn-mke[role=alert]'); if (x) x.hidden = true; mkSum(); } };
    f.onchange = function (ev) { if (ev.target.name !== 'ind') mkSum(); };
    f.onsubmit = function (ev) { ev.preventDefault(); mkSave(); };
  }
  function mkSave() {
    var M = t().mk; mkRead(); var S = mkS, a = mkObj(false); if (!a) return;
    var p = mkPx[S.sym]; if (S.kind === 'pct' && !(p > 0)) { var x = MKF.querySelector('.mn-mke[role=alert]'); x.textContent = M.loading; x.hidden = false; mkPrice(true); return; }
    var L = arr('ek_pro_alerts'), now = Date.now(), old = S.id ? L.filter(function (z) { return z && String(z.id) === String(S.id); })[0] : null;
    var o = old || { id: uid(), at: now };
    ['c', 'v', 'ind', 'tf', 'base', 'px', 'bar', 'exp', 'expd', 'snd', 'msg', 'did', 'dk', 'expr', 'spec', 'from'].forEach(function (k) { delete o[k]; });
    Object.keys(a).forEach(function (k) { o[k] = a[k]; });
    o.on = true; o.from = now; if (S.msg) o.msg = S.msg; if (!S.snd) o.snd = false; if (S.exp > 0) o.exp = now + S.exp;
    if (o.k === 'price') { o.px = p || null; if (S.kind === 'pct') o.base = p; }
    if (!old) L.unshift(o);
    ls.set('ek_pro_alerts', L);
    var nt = MKF.querySelector('[name=nt]'), tg = MKF.querySelector('[name=tg]');
    if (nt && nt.checked && window.Notification && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (z) { } }
    if (tg && tg.checked && o.k === 'price' && o.v > 0) { var v = nf(o.v); if (/^\d{1,12}(\.\d{1,18})?$/.test(v)) window.open('https://t.me/Kurd_kurdistan_bot?start=a_' + o.sym + '_' + v.replace('.', 'd'), '_blank', 'noopener'); }
    aMsg = old ? M.saved : M.made; undoBk = null; clearTimeout(undoT); undoT = setTimeout(function () { aMsg = ''; renderAlertC(); }, 6000);
    if (MKF) MKF.remove(); MKF = null; mkS = null; aChg(); renderAllTrade();
    var row = $('#mnA [data-aref="' + String(o.id).replace(/["\\]/g, '') + '"]'); if (row) { var li = row.closest('li'); if (li) { li.classList.add('mn-new'); try { li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (z) { } } row.focus(); }
  }

  function renderAllTrade() {
    try { renderTop(); } catch (x) { console.error(x); }
    try { if (window.renderDesk) window.renderDesk(); } catch (x) { console.error(x); }
    try { renderIdeas(); } catch (x) { console.error(x); }
    try { renderPos(); } catch (x) { console.error(x); }
    try { renderAlertC(); } catch (x) { console.error(x); }
    try { var b = $('#mnC'); if (b) b.innerHTML = ''; drawCharts(); } catch (x) { console.error(x); }
  }
  function renderTrade() { refresh().then(renderAllTrade, renderAllTrade); renderAllTrade(); }
  window.renderTrade = renderTrade;
  window.addEventListener('hashchange', route);
  window.addEventListener('ek:sync', function () { if (!take && !closing && !iOpen && !MKF) renderAllTrade(); });
  var rz = 0; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(drawCharts, 150); });
  setInterval(function () { if (!document.hidden && !take && !closing) refresh().then(function () { try { renderPos(); renderIdeas(); } catch (x) { } }); }, 61e3);
  renderTop(); route(); renderTrade();
})();
