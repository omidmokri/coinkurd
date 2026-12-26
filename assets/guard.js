/* entekhab.net — scam checker on /safety/ (Author: Omid Dabbaghchi Mokri).
   Five checks in tabs: link or site, token (the page's own check), wallet address, message or screenshot, file.
   Links, addresses, messages and files go to Omid's own server (server/guard) and nowhere else from here; nothing is kept.
   Runs after the page's own script, so I, T, lang, esc and $ are already there. */
(() => {
'use strict';
const API = 'https://guard.77-216-236-152.sslip.io/guard/';
Object.assign(I.fa, {
  pwH: '🔑 رمزهایتان را در KeePassXC نگه دارید', pwL: 'اگر یک رمز چند حسابتان را باز می‌کند، لو رفتن یک سایت برای از دست دادن همه کافی است. KeePassXC برنامه‌ای رایگان است که برای هر سایت یک رمز قوی و جدا می‌سازد و همه را در یک فایل رمزنگاری‌شده روی کامپیوتر خودتان نگه می‌دارد. شما فقط یک رمز را به خاطر می‌سپارید.', pwGo: 'راهنمای قدم‌به‌قدم', pwDl: 'صفحهٔ رسمی دانلود',
  phApp: '🛡 <b>محافظ گوشی (آنتی‌ویروس)</b>: برنامه‌ها و فایل‌های گوشی را حتی وقتی اپ بسته است بررسی می‌کند؛ فقط اثر انگشت فایل‌ها فرستاده می‌شود.', phOpen: 'باز کردن محافظ گوشی',
  phWeb: '🛡 <b>آنتی‌ویروس گوشی</b> در اپ اندروید انتخاب: برنامه‌ها و فایل‌های گوشی را حتی وقتی اپ بسته است بررسی می‌کند.', phGet: 'دریافت اپ اندروید',
  fwH: '🧱 فایروال: قطع اینترنت برنامه‌ها و سایت‌ها', fwA: '<b>اندروید</b>: در اپ انتخاب (نسخهٔ ۱.۲.۰ به بعد) اینترنت هر برنامه‌ای را که انتخاب کنید قطع می‌کند، بدون روت، با یک VPN محلی روی خود گوشی.', fwW: '<b>ویندوز</b>: برنامهٔ انتخاب (نسخهٔ ۱.۳.۰ به بعد) یک پنجرهٔ امنیت دارد: آنتی‌ویروس Defender و فایروال خود ویندوز، قطع اینترنت هر برنامه، برنامه‌های آغاز، اتصال‌ها، وای‌فای و بررسی فایل‌ها. هر تغییر با اجازهٔ شماست و برمی‌گردد.', fwE: '<b>مرورگر</b>: افزونهٔ انتخاب (نسخهٔ ۱.۱۲.۰ به بعد) پیش از باز شدن سایت‌های کلاهبرداری و سایت‌های شبیه صرافی‌ها هشدار می‌دهد، عوض شدن نشانی کیف پول را می‌گیرد و سایت‌هایی را که خودتان بخواهید می‌بندد.', fwNote: 'یک سایت نمی‌تواند خودش فایروال گوشی یا رایانهٔ شما باشد؛ این کار فقط از برنامه‌ها برمی‌آید و هر تغییر با اجازهٔ خود شماست.', fwOpenA: 'باز کردن فایروال', fwGetA: 'اپ اندروید', fwOpenW: 'باز کردن امنیت ویندوز', fwGetW: 'برنامهٔ ویندوز', fwGetE: 'افزونهٔ مرورگر',
  gH1: 'بررسی <em>کلاهبرداری و امنیت</em> کریپتو', gLead: 'پیش از کلیک، واریز یا وصل کردن کیف پول، لینک، توکن، آدرس، پیام یا فایل را اینجا بررسی کنید. رایگان و بدون ثبت‌نام.',
  tUrl: 'لینک و سایت', tTok: 'توکن', tAddr: 'آدرس کیف پول', tText: 'پیام یا عکس', tFile: 'فایل', go: 'بررسی کن',
  phUrl: 'لینک یا نام سایت، مثلاً example.com', phAddr: 'آدرس کیف پول (0x… ، T… ، bc1…)', phText: 'متن پیام را اینجا بچسبانید…', pick: 'انتخاب عکس', pickF: 'انتخاب فایل (تا ۲۵ مگابایت)', drop: 'یا فایل را اینجا بکشید',
  keep: 'چیزی که می‌فرستید ذخیره نمی‌شود و به نام شما ثبت نمی‌شود.', keepAi: 'متن و عکس برای خواندن به Gemini گوگل هم فرستاده می‌شود؛ رمز، کد و عبارت بازیابی را حذف کنید.', keepF: 'فایل فقط در حافظهٔ سرور انتخاب اسکن می‌شود و ذخیره نمی‌شود؛ به VirusTotal فقط اثر انگشت فایل فرستاده می‌شود.',
  of: 'از ۱۰۰', bad: 'خطر بالا', warn: 'احتیاط', ok: 'خطر کم', vBadU: 'به این سایت اعتماد نکنید', vWarnU: 'با احتیاط جلو بروید', vOkU: 'نشانهٔ خطر جدی دیده نشد',
  vBadA: 'به این آدرس چیزی نفرستید', vWarnA: 'دربارهٔ این آدرس احتیاط کنید', vOkA: 'گزارشی دربارهٔ این آدرس پیدا نشد', vBadT: 'این پیام شبیه کلاهبرداری است', vWarnT: 'این پیام نشانه‌های مشکوک دارد', vOkT: 'نشانهٔ کلاهبرداری روشنی دیده نشد',
  vBadF: 'این فایل را باز نکنید', vWarnF: 'دربارهٔ این فایل احتیاط کنید', vOkF: 'ویروسی پیدا نشد',
  todo: 'چه کار کنم؟', wait: 'در حال بررسی…', net: 'سرویس بررسی جواب نداد؛ چند دقیقهٔ دیگر دوباره امتحان کنید.', slow: 'بررسی‌های این ساعت شما تمام شد؛ کمی بعد دوباره امتحان کنید.', badIn: 'ورودی درست نیست؛ دوباره نگاه کنید.', big: 'فایل بزرگ‌تر از ۲۵ مگابایت است.',
  dU: { bad: 'روی این لینک کلیک نکنید و کیف پول را وصل نکنید. اگر قبلاً وصل کرده‌اید، دسترسی‌هایی را که داده‌اید در revoke.cash باطل کنید.', warn: 'نشانی را حرف‌به‌حرف با سایت رسمی مقایسه کنید و کیف پول اصلی را وصل نکنید.', ok: 'باز هم عبارت بازیابی و کلید خصوصی را هیچ‌جا وارد نکنید.' },
  dA: { bad: 'به این آدرس پول نفرستید و اگر کسی آن را داده، با او ادامه ندهید.', warn: 'پیش از هر انتقالی، آدرس را از منبع رسمی دوباره بگیرید.', ok: 'نبودن گزارش یعنی امن بودن قطعی نیست؛ اول مبلغ کم بفرستید.' },
  dT: { bad: 'جواب ندهید، روی لینک‌ها کلیک نکنید و چیزی نفرستید. پشتیبانی واقعی هیچ‌وقت عبارت بازیابی یا واریز نمی‌خواهد.', warn: 'پیش از هر کاری، از راه رسمی خود صرافی یا پروژه موضوع را بپرسید.', ok: 'اگر کسی پول یا عبارت بازیابی خواست، دوباره همین‌جا بررسی کنید.' },
  dF: { bad: 'فایل را باز نکنید و پاکش کنید. اگر باز کرده‌اید، کیف پول‌ها را روی دستگاه دیگری جابه‌جا کنید.', warn: 'فقط اگر فرستنده را می‌شناسید و منتظرش بودید باز کنید.', ok: 'ضدویروس چیزی نیافت، ولی فایل‌های اجرایی از ناشناس را باز نکنید.' },
  src: 'منابع: GoPlus، MetaMask، ScamSniffer، Phishing.Database، OpenPhish، ClamAV، VirusTotal، MalwareBazaar',
  lists: ['فهرست‌های کلاهبرداری', 'در هیچ فهرستی نیست', 'گزارش‌شده در '], ip: ['نشانی سایت', 'به‌جای نام، عدد IP است'], puny: ['حروف شبیه‌سازی‌شده', 'نام با حروف غیرلاتین ساخته شده'],
  like: ['شباهت به یک برند', 'شبیه '], official: ['دامنهٔ رسمی', ''], age: ['سن دامنه', ' روز', 'معلوم نیست'], cert: ['گواهی امنیتی (SSL)', 'ندارد', 'نامعتبر', 'صادرشده ', ' روز پیش', 'معتبر، از '],
  redir: ['انتقال', 'می‌رود به '], page: ['محتوای صفحه', 'کد تخلیهٔ کیف پول', 'درخواست عبارت بازیابی یا کلید خصوصی', 'اتصال کیف پول برای جایزه', 'دکمهٔ اتصال کیف پول', 'چیز مشکوکی دیده نشد', 'صفحه باز نشد'],
  goplus: ['گزارش‌های GoPlus', 'گزارشی نیست', 'این شبکه بررسی نمی‌شود'], contract: ['نوع آدرس', 'قرارداد هوشمند'],
  gp: { phishing_activities: 'فیشینگ', stealing_attack: 'سرقت از کیف پول', cybercrime: 'جرم اینترنتی', money_laundering: 'پولشویی', blackmail_activities: 'اخاذی', sanctioned: 'تحریم‌شده', darkweb_transactions: 'تراکنش دارک‌وب', fake_kyc: 'احراز هویت جعلی', honeypot_related_address: 'مرتبط با هانی‌پات', financial_crime: 'جرم مالی', malicious_mining_activities: 'استخراج مخرب', blacklist_doubt: 'مشکوک در فهرست سیاه', fake_token: 'توکن جعلی', mixer: 'میکسر' },
  rule: { seed: 'درخواست عبارت بازیابی یا کلید خصوصی', double: 'وعدهٔ دو برابر کردن پول', profit: 'وعدهٔ سود تضمینی یا روزانه', giveaway: 'جایزه، ایردراپ یا توکن رایگان', urgent: 'عجله و تهدید به بسته شدن حساب', support: 'پشتیبانی یا ادمین که پیام خصوصی می‌خواهد', task: 'کار در خانه با واریز تتر', invest: 'پنل سرمایه‌گذاری یا مدیر حساب', wallet: 'درخواست اتصال کیف پول یا امضا' },
  link: 'لینک ', addr: 'آدرس ', ai: 'خوانش هوش مصنوعی', noai: 'بررسی عکس فعلاً روشن نیست؛ متن پیام را بچسبانید.',
  clam: ['ضدویروس ClamAV', 'ویروس پیدا شد: ', 'چیزی پیدا نشد', 'پاسخ نداد'], vt: ['VirusTotal', ' ضدویروس خطرناک دانسته‌اند', 'پاک', 'این فایل را ندیده'], double: ['پسوند دوگانه', 'فایل اجرایی با ظاهر سند'],
  type: ['نوع فایل', 'اجرایی '], hidden: ['محتوای فایل', 'فایل اجرایی با پسوند دیگر'], macro: ['ماکرو', 'سند دارای ماکرو'],
});
Object.assign(I.ckb, {
  pwH: '🔑 وشە نهێنییەکانت لە KeePassXC بپارێزە', pwL: 'ئەگەر یەک وشەی نهێنی چەند هەژمارت بکاتەوە، دزەکردنی یەک ماڵپەڕ بەسە بۆ ئەوەی هەموویان لەدەست بدەیت. KeePassXC بەرنامەیەکی بێبەرامبەرە کە بۆ هەر ماڵپەڕێک وشەیەکی نهێنیی بەهێز و جیا دروست دەکات و هەموویان لە یەک فایلی نهێنیکراودا لەسەر کۆمپیوتەری خۆت هەڵدەگرێت. تۆ تەنها یەک وشە لەبیر دەکەیت.', pwGo: 'ڕێنمایی هەنگاو بە هەنگاو', pwDl: 'پەڕەی فەرمیی داگرتن',
  phApp: '🛡 <b>پارێزەری مۆبایل (دژەڤایرۆس)</b>: بەرنامە و فایلەکانی مۆبایل دەپشکنێت تەنانەت کاتێک ئەپەکە داخراوە؛ تەنها پەنجەمۆری فایلەکان دەنێردرێت.', phOpen: 'کردنەوەی پارێزەری مۆبایل',
  phWeb: '🛡 <b>دژەڤایرۆسی مۆبایل</b> لە ئەپی ئەندرۆیدی ئینتیخاب: بەرنامە و فایلەکانی مۆبایل دەپشکنێت تەنانەت کاتێک ئەپەکە داخراوە.', phGet: 'وەرگرتنی ئەپی ئەندرۆید',
  fwH: '🧱 فایەروۆڵ: بڕینی ئینتەرنێتی بەرنامە و ماڵپەڕەکان', fwA: '<b>ئەندرۆید</b>: لە ئەپی ئینتیخاب (وەشانی ١.٢.٠ بەولاوە) ئینتەرنێتی هەر بەرنامەیەک کە هەڵیبژێریت دەبڕێت، بێ ڕووت، بە VPNێکی ناوخۆیی لەسەر خودی مۆبایلەکە.', fwW: '<b>ویندۆز</b>: بەرنامەی ئینتیخاب (وەشانی ١.٣.٠ بەولاوە) پەنجەرەیەکی ئاسایشی هەیە: دژەڤایرۆسی Defender و فایەروۆڵی خودی ویندۆز، بڕینی ئینتەرنێتی هەر بەرنامەیەک، بەرنامەکانی دەستپێک، پەیوەندییەکان، وای‌فای و پشکنینی فایل. هەر گۆڕانێک بە ڕێگەپێدانی خۆتە و دەگەڕێتەوە.', fwE: '<b>وێبگەڕ</b>: پێوەکراوی ئینتیخاب (وەشانی ١.١٢.٠ بەولاوە) پێش کردنەوەی ماڵپەڕی فێڵ و ماڵپەڕی لەیەکچووی ئاڵوگۆڕکارەکان ئاگادارت دەکاتەوە، گۆڕینی ناونیشانی جزدان دەگرێت و ئەو ماڵپەڕانەی خۆت دەتەوێت دادەخات.', fwNote: 'ماڵپەڕێک ناتوانێت خۆی فایەروۆڵی مۆبایل یان کۆمپیوتەرەکەت بێت؛ ئەمە تەنها لە بەرنامەکانەوە دەکرێت و هەر گۆڕانکارییەک بە ڕێگەی خۆتە.', fwOpenA: 'کردنەوەی فایەروۆڵ', fwGetA: 'ئەپی ئەندرۆید', fwOpenW: 'کردنەوەی ئاسایشی ویندۆز', fwGetW: 'بەرنامەی ویندۆز', fwGetE: 'پێوەکراوی وێبگەڕ',
  gH1: 'پشکنینی <em>فێڵ و ئاسایش</em>ی کریپتۆ', gLead: 'پێش کلیک، ناردن یان بەستنی جزدان، لینک، تۆکن، ناونیشان، نامە یان فایل لێرە بپشکنە. بێبەرامبەر و بێ تۆمارکردن.',
  tUrl: 'لینک و ماڵپەڕ', tTok: 'تۆکن', tAddr: 'ناونیشانی جزدان', tText: 'نامە یان وێنە', tFile: 'فایل', go: 'بپشکنە',
  phUrl: 'لینک یان ناوی ماڵپەڕ، بۆ نموونە example.com', phAddr: 'ناونیشانی جزدان (0x… ، T… ، bc1…)', phText: 'دەقی نامەکە لێرە دابنێ…', pick: 'هەڵبژاردنی وێنە', pickF: 'هەڵبژاردنی فایل (تا ٢٥ مێگابایت)', drop: 'یان فایلەکە بۆ ئێرە ڕابکێشە',
  keep: 'ئەوەی دەینێریت هەڵناگیرێت و بە ناوی تۆ تۆمار ناکرێت.', keepAi: 'دەق و وێنە بۆ خوێندنەوە بۆ Geminiی گووگڵیش دەنێردرێت؛ وشەی نهێنی، کۆد و ڕستەی گەڕاندنەوە بسڕەوە.', keepF: 'فایل تەنها لە بیرگەی سێرڤەری ئینتیخاب دەپشکنرێت و هەڵناگیرێت؛ بۆ VirusTotal تەنها پەنجەمۆری فایل دەنێردرێت.',
  of: 'لە ١٠٠', bad: 'مەترسیی زۆر', warn: 'ئاگادار بە', ok: 'مەترسیی کەم', vBadU: 'متمانە بەم ماڵپەڕە مەکە', vWarnU: 'بە ئاگاییەوە بەردەوام بە', vOkU: 'نیشانەی مەترسیی جددی نەبینرا',
  vBadA: 'هیچ بۆ ئەم ناونیشانە مەنێرە', vWarnA: 'ئاگاداری ئەم ناونیشانە بە', vOkA: 'هیچ ڕاپۆرتێک لەسەر ئەم ناونیشانە نەدۆزرایەوە', vBadT: 'ئەم نامەیە وەک فێڵ دەچێت', vWarnT: 'ئەم نامەیە نیشانەی گوماناوی هەیە', vOkT: 'نیشانەی ڕوونی فێڵ نەبینرا',
  vBadF: 'ئەم فایلە مەکەرەوە', vWarnF: 'ئاگاداری ئەم فایلە بە', vOkF: 'ڤایرۆس نەدۆزرایەوە',
  todo: 'چی بکەم؟', wait: 'پشکنین…', net: 'خزمەتگوزاریی پشکنین وەڵامی نەدایەوە؛ چەند خولەکی تر دووبارە هەوڵ بدە.', slow: 'پشکنینەکانی ئەم کاتژمێرەت تەواو بوو؛ دواتر هەوڵ بدەرەوە.', badIn: 'نووسراوەکە دروست نییە؛ دووبارە سەیری بکە.', big: 'فایلەکە لە ٢٥ مێگابایت گەورەترە.',
  dU: { bad: 'کلیک لەم لینکە مەکە و جزدان مەبەستە. ئەگەر پێشتر بەستووتە، ڕێگەپێدانەکان لە revoke.cash هەڵبوەشێنەوە.', warn: 'ناونیشانەکە پیت بە پیت لەگەڵ ماڵپەڕی فەرمی بەراورد بکە و جزدانی سەرەکی مەبەستە.', ok: 'هەرگیز ڕستەی گەڕاندنەوە و کلیلی تایبەت لە هیچ شوێنێک مەنووسە.' },
  dA: { bad: 'پارە بۆ ئەم ناونیشانە مەنێرە و لەگەڵ ئەو کەسەی پێی داویت بەردەوام مەبە.', warn: 'پێش هەر گواستنەوەیەک، ناونیشانەکە لە سەرچاوەی فەرمی وەربگرەوە.', ok: 'نەبوونی ڕاپۆرت مانای سەلامەتیی تەواو نییە؛ سەرەتا بڕێکی کەم بنێرە.' },
  dT: { bad: 'وەڵام مەدەرەوە، کلیک لە لینکەکان مەکە و هیچ مەنێرە. پشتگیریی ڕاستەقینە هەرگیز ڕستەی گەڕاندنەوە یان ناردنی پارە داوا ناکات.', warn: 'پێش هەر کارێک، لە ڕێگەی فەرمیی ئاڵوگۆڕگە یان پڕۆژەکەوە پرسیار بکە.', ok: 'ئەگەر کەسێک پارە یان ڕستەی گەڕاندنەوەی داوا کرد، دووبارە لێرە بیپشکنە.' },
  dF: { bad: 'فایلەکە مەکەرەوە و بیسڕەوە. ئەگەر کردتەوە، جزدانەکان لە ئامێرێکی ترەوە بگوازەرەوە.', warn: 'تەنها ئەگەر نێرەر دەناسیت و چاوەڕێی بوویت بیکەرەوە.', ok: 'دژەڤایرۆس هیچی نەدۆزییەوە، بەڵام فایلی جێبەجێکراو لە نەناسراو مەکەرەوە.' },
  src: 'سەرچاوەکان: GoPlus، MetaMask، ScamSniffer، Phishing.Database، OpenPhish، ClamAV، VirusTotal، MalwareBazaar',
  lists: ['لیستەکانی فێڵ', 'لە هیچ لیستێکدا نییە', 'ڕاپۆرتکراوە لە '], ip: ['ناونیشانی ماڵپەڕ', 'لەجیاتی ناو ژمارەی IPیە'], puny: ['پیتی لاسایی‌کراوە', 'ناو بە پیتی نالاتینی دروستکراوە'],
  like: ['لێکچوون لەگەڵ براندێک', 'وەک '], official: ['دۆمەینی فەرمی', ''], age: ['تەمەنی دۆمەین', ' ڕۆژ', 'دیار نییە'], cert: ['بڕوانامەی ئاسایش (SSL)', 'نییە', 'نادروست', 'دەرچووە ', ' ڕۆژ لەمەوبەر', 'دروستە، لە '],
  redir: ['گواستنەوە', 'دەچێت بۆ '], page: ['ناوەڕۆکی پەڕە', 'کۆدی بەتاڵکردنی جزدان', 'داوای ڕستەی گەڕاندنەوە یان کلیلی تایبەت', 'بەستنی جزدان بۆ خەڵات', 'دوگمەی بەستنی جزدان', 'هیچی گوماناوی نەبینرا', 'پەڕەکە نەکرایەوە'],
  goplus: ['ڕاپۆرتەکانی GoPlus', 'ڕاپۆرت نییە', 'ئەم تۆڕە ناپشکنرێت'], contract: ['جۆری ناونیشان', 'گرێبەستی زیرەک'],
  gp: { phishing_activities: 'فیشینگ', stealing_attack: 'دزینی جزدان', cybercrime: 'تاوانی ئینتەرنێتی', money_laundering: 'سپیکردنەوەی پارە', blackmail_activities: 'هەڕەشە و پارەسەندن', sanctioned: 'سزادراو', darkweb_transactions: 'مامەڵەی دارک‌وێب', fake_kyc: 'ناسینەوەی ساختە', honeypot_related_address: 'پەیوەست بە هانی‌پۆت', financial_crime: 'تاوانی دارایی', malicious_mining_activities: 'کانکاریی زیانبەخش', blacklist_doubt: 'گومان لە لیستی ڕەش', fake_token: 'تۆکنی ساختە', mixer: 'میکسەر' },
  rule: { seed: 'داوای ڕستەی گەڕاندنەوە یان کلیلی تایبەت', double: 'بەڵێنی دوو هێندە کردنی پارە', profit: 'بەڵێنی قازانجی مسۆگەر یان ڕۆژانە', giveaway: 'خەڵات، ئێردراپ یان تۆکنی بێبەرامبەر', urgent: 'پەلەکردن و هەڕەشەی داخستنی هەژمار', support: 'پشتگیری یان ئەدمین کە نامەی تایبەت دەوێت', task: 'کاری ماڵەوە بە ناردنی تەتەر', invest: 'پانێڵی وەبەرهێنان یان بەڕێوەبەری هەژمار', wallet: 'داوای بەستنی جزدان یان واژۆ' },
  link: 'لینکی ', addr: 'ناونیشانی ', ai: 'خوێندنەوەی زیرەکی دەستکرد', noai: 'پشکنینی وێنە ئێستا چالاک نییە؛ دەقی نامەکە دابنێ.',
  clam: ['دژەڤایرۆسی ClamAV', 'ڤایرۆس دۆزرایەوە: ', 'هیچ نەدۆزرایەوە', 'وەڵامی نەدایەوە'], vt: ['VirusTotal', ' دژەڤایرۆس بە مەترسیداری دەزانن', 'پاک', 'ئەم فایلەی نەبینیوە'], double: ['پاشگری دووانە', 'فایلی جێبەجێکراو بە ڕووکاری بەڵگەنامە'],
  type: ['جۆری فایل', 'جێبەجێکراو '], hidden: ['ناوەڕۆکی فایل', 'فایلی جێبەجێکراو بە پاشگری تر'], macro: ['ماکرۆ', 'بەڵگەنامەی خاوەن ماکرۆ'],
});
Object.assign(I.en, {
  pwH: '🔑 Keep your passwords in KeePassXC', pwL: 'If one password opens several of your accounts, one leaked site is enough to lose them all. KeePassXC is a free program that makes a different strong password for every site and keeps them in one encrypted file on your own computer. You remember only one.', pwGo: 'Step-by-step guide', pwDl: 'Official download page',
  phApp: '🛡 <b>Phone guard (antivirus)</b>: checks the apps and files on this phone even when the app is closed; only fingerprints are sent.', phOpen: 'Open the phone guard',
  phWeb: '🛡 <b>Phone antivirus</b> in the Entekhab Android app: checks the apps and files on your phone even when the app is closed.', phGet: 'Get the Android app',
  fwH: '🧱 Firewall: cut the internet of apps and sites', fwA: '<b>Android</b>: the Entekhab app (version 1.2.0 and later) cuts the internet of any app you choose, without root, with a local VPN on the phone itself.', fwW: '<b>Windows</b>: the Entekhab program (version 1.3.0 and later) has a security window: Windows\' own Defender antivirus and firewall, cutting any program\'s internet, startup programs, connections, Wi-Fi and file checks. Every change needs your word and can be undone.', fwE: '<b>Browser</b>: the Entekhab extension (version 1.12.0 and later) warns before scam sites and look-alikes of exchanges open, catches a swapped wallet address, and blocks the sites you choose.', fwNote: 'A website cannot be your phone\'s or computer\'s firewall by itself; only the apps can do this, and every change waits for your own consent.', fwOpenA: 'Open the firewall', fwGetA: 'Android app', fwOpenW: 'Open Windows security', fwGetW: 'Windows program', fwGetE: 'Browser extension',
  gH1: 'Crypto <em>scam &amp; safety</em> check', gLead: 'Before you click, send or connect a wallet, check the link, token, address, message or file here. Free, no sign-up.',
  tUrl: 'Link or site', tTok: 'Token', tAddr: 'Wallet address', tText: 'Message or photo', tFile: 'File', go: 'Check',
  phUrl: 'A link or site name, e.g. example.com', phAddr: 'Wallet address (0x… , T… , bc1…)', phText: 'Paste the message here…', pick: 'Choose a photo', pickF: 'Choose a file (up to 25 MB)', drop: 'or drop the file here',
  keep: 'Nothing you send is kept or tied to you.', keepAi: 'Text and photos are also read by Google Gemini; remove passwords, codes and recovery phrases.', keepF: 'The file is scanned in the memory of Entekhab’s server and not kept; VirusTotal only gets its fingerprint.',
  of: 'of 100', bad: 'High risk', warn: 'Caution', ok: 'Low risk', vBadU: 'Do not trust this site', vWarnU: 'Go carefully', vOkU: 'No serious warning sign found',
  vBadA: 'Do not send anything to this address', vWarnA: 'Be careful with this address', vOkA: 'No reports found for this address', vBadT: 'This message looks like a scam', vWarnT: 'This message has warning signs', vOkT: 'No clear scam sign found',
  vBadF: 'Do not open this file', vWarnF: 'Be careful with this file', vOkF: 'No virus found',
  todo: 'What should I do?', wait: 'Checking…', net: 'The checker did not answer; try again in a few minutes.', slow: 'You have used this hour’s checks; try again a little later.', badIn: 'That does not look right; please check it.', big: 'The file is larger than 25 MB.',
  dU: { bad: 'Do not click it or connect a wallet. If you already connected, revoke the permissions you gave at revoke.cash.', warn: 'Compare the address letter by letter with the official site and do not connect your main wallet.', ok: 'Still, never type your recovery phrase or private key anywhere.' },
  dA: { bad: 'Do not send money here, and stop dealing with whoever gave it to you.', warn: 'Get the address again from the official source before sending.', ok: 'No reports does not prove it is safe; send a small amount first.' },
  dT: { bad: 'Do not reply, click its links or send anything. Real support never asks for your recovery phrase or a deposit.', warn: 'Before doing anything, ask through the exchange’s or project’s official channel.', ok: 'If someone asks for money or your recovery phrase, check again here.' },
  dF: { bad: 'Do not open it; delete it. If you opened it, move your wallets from another device.', warn: 'Open it only if you know the sender and expected it.', ok: 'The antivirus found nothing, but do not run programs from strangers.' },
  src: 'Sources: GoPlus, MetaMask, ScamSniffer, Phishing.Database, OpenPhish, ClamAV, VirusTotal, MalwareBazaar',
  lists: ['Scam lists', 'On no list', 'Listed by: '], ip: ['Site address', 'A raw IP instead of a name'], puny: ['Look-alike letters', 'Name built from non-Latin letters'],
  like: ['Looks like a brand', 'Looks like '], official: ['Official domain', ''], age: ['Domain age', ' days', 'Unknown'], cert: ['Security certificate (SSL)', 'None', 'Invalid', 'Issued ', ' days ago', 'Valid, from '],
  redir: ['Redirect', 'Goes to '], page: ['Page content', 'Wallet-draining code', 'Asks for a recovery phrase or private key', 'Connect a wallet for a reward', 'Connect-wallet button', 'Nothing suspicious seen', 'The page did not open'],
  goplus: ['GoPlus reports', 'No reports', 'This network is not checked'], contract: ['Address type', 'Smart contract'],
  gp: { phishing_activities: 'Phishing', stealing_attack: 'Wallet theft', cybercrime: 'Cybercrime', money_laundering: 'Money laundering', blackmail_activities: 'Blackmail', sanctioned: 'Sanctioned', darkweb_transactions: 'Dark-web dealings', fake_kyc: 'Fake KYC', honeypot_related_address: 'Honeypot related', financial_crime: 'Financial crime', malicious_mining_activities: 'Malicious mining', blacklist_doubt: 'Blacklist doubt', fake_token: 'Fake token', mixer: 'Mixer' },
  rule: { seed: 'Asks for a recovery phrase or private key', double: 'Promises to double your money', profit: 'Promises guaranteed or daily profit', giveaway: 'Prize, airdrop or free tokens', urgent: 'Rush and threats to close your account', support: '“Support” or “admin” wanting a private chat', task: 'Work-from-home tasks paid in USDT deposits', invest: 'Investment panel or account manager', wallet: 'Asks to connect a wallet or sign' },
  link: 'Link ', addr: 'Address ', ai: 'AI reading', noai: 'Photo checks are not on yet; paste the message text instead.',
  clam: ['ClamAV antivirus', 'Virus found: ', 'Nothing found', 'Did not answer'], vt: ['VirusTotal', ' engines call it harmful', 'Clean', 'Has not seen this file'], double: ['Double extension', 'A program dressed as a document'],
  type: ['File type', 'Program '], hidden: ['File content', 'A program with another extension'], macro: ['Macros', 'Document with macros'],
});
const css = `.gd-tabs{display:flex;flex-wrap:wrap;gap:6px;padding:4px;background:var(--p);border:1px solid var(--line);border-radius:14px;margin:14px 0 0}
.gd-tabs button{flex:1 1 auto;font:600 .84rem inherit;font-family:inherit;color:var(--mute);background:none;border:0;padding:9px 12px;border-radius:10px;white-space:nowrap;cursor:pointer}
.gd-tabs button.on{background:#f7931a;color:#111}.gd-pane[hidden]{display:none}
.gd-in{display:flex;gap:8px}.gd-in input{flex:1;min-width:0;direction:ltr;font-family:var(--mono)}.gd-in .btn{flex:0 0 auto}
.gd-ta{width:100%;min-height:120px;resize:vertical;box-sizing:border-box;font:inherit;padding:12px;border-radius:12px}
.gd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.gd-thumb{max-height:72px;border-radius:8px;border:1px solid var(--line)}
.gd-drop{display:block;border:1.5px dashed var(--line);border-radius:14px;padding:22px;text-align:center;color:var(--mute);cursor:pointer}.gd-drop.over{border-color:#f7931a;color:#f7931a}
.gd-note{font-size:.75rem;color:var(--mute);margin:8px 2px 0;line-height:1.8}
.gd-res{border:1px solid var(--line);border-radius:18px;padding:16px;margin-top:14px;--c:239,83,80}.gd-res.warn{--c:245,176,65}.gd-res.ok{--c:38,166,154}
.gd-top{display:flex;gap:16px;align-items:center}.gd-g{position:relative;width:88px;height:88px;flex:0 0 auto;text-align:center}.gd-g svg{width:100%;height:100%;transform:rotate(-90deg)}
.gd-g circle{fill:none;stroke-width:10}.gd-g .b{stroke:rgba(127,127,127,.18)}.gd-g .f{stroke:rgb(var(--c));stroke-linecap:round;transition:stroke-dasharray .6s}
.gd-g b{position:absolute;inset:24px 0 auto;font-size:1.45rem;color:rgb(var(--c))}.gd-g small{position:absolute;inset:54px 0 auto;font-size:.64rem;color:var(--mute)}
.gd-tag{display:inline-block;font-size:.72rem;font-weight:700;color:rgb(var(--c));background:rgba(var(--c),.13);padding:3px 10px;border-radius:99px}
.gd-v h3{font-size:1.06rem;margin:6px 0 4px}.gd-sub{margin:0;font-family:var(--mono);font-size:.8rem;color:var(--mute);direction:ltr;unicode-bidi:isolate;text-align:start;word-break:break-all}
.gd-list{list-style:none;margin:14px 0 0;padding:0;border-top:1px solid var(--line)}.gd-list li{display:flex;align-items:center;gap:10px;padding:10px 2px;border-bottom:1px solid var(--line);font-size:.86rem}
.gd-list i{width:9px;height:9px;border-radius:50%;flex:0 0 auto;background:var(--mute)}.gd-list .r i{background:#ef5350;box-shadow:0 0 8px rgba(239,83,80,.6)}.gd-list .a i{background:#f5b041}.gd-list .g i{background:#26a69a}
.gd-list span{flex:1}.gd-list b{font-weight:600;font-size:.82rem;text-align:end;unicode-bidi:plaintext}
.gd-do{margin-top:14px;background:rgba(var(--c),.08);border:1px solid rgba(var(--c),.28);border-radius:12px;padding:12px 14px}.gd-do h4{margin:0 0 4px;font-size:.9rem}.gd-do p{margin:0;font-size:.85rem;line-height:1.9}
.gd-ai{margin-top:12px;border:1px solid var(--line);border-radius:12px;padding:10px 14px;font-size:.84rem;line-height:1.9}.gd-ai ul{margin:4px 0 0;padding-inline-start:18px}
.gd-src{font-size:.72rem;color:var(--mute);margin-top:10px}
.gd-fw ul{list-style:none;margin:10px 0 0;padding:0}.gd-fw li{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--line)}.gd-fw li p{flex:1 1 240px;margin:0;font-size:.86rem;line-height:1.9}.gd-fw h3{margin:0;font-size:1rem}
.gd-phone{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-color:rgba(247,147,26,.45)}.gd-phone p{flex:1 1 240px;margin:0;font-size:.88rem;line-height:1.9}`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

/* the page: tab bar, the page's own token card becomes the Token tab, four new panes */
const tok = document.querySelector('.wrap > section.card'), hero = document.querySelector('.hero');
hero.querySelector('h1').dataset.t = 'gH1'; hero.querySelector('p').dataset.t = 'gLead';
const TABS = [['url', 'tUrl'], ['tok', 'tTok'], ['addr', 'tAddr'], ['text', 'tText'], ['file', 'tFile']];
const bar = document.createElement('nav'); bar.className = 'gd-tabs'; bar.setAttribute('role', 'tablist');
bar.innerHTML = TABS.map(([k, t]) => `<button type="button" role="tab" data-k="${k}" data-t="${t}"></button>`).join('');
hero.after(bar);
/* the phone guard (antivirus) lives in the Android app: open it from here inside the app, or get the app on Android */
const UAg = navigator.userAgent || '', inApp = /EntekhabApp\//.test(UAg), onAndroid = /Android/i.test(UAg);
if (inApp || onAndroid) {
  const ph = document.createElement('section'); ph.className = 'card gd-phone';
  ph.innerHTML = `<p data-t="${inApp ? 'phApp' : 'phWeb'}"></p><a class="btn p" href="${inApp ? '/app/guard/' : '/app/'}" data-t="${inApp ? 'phOpen' : 'phGet'}"></a>`;
  bar.before(ph);
}
/* firewall in every app (owner 2026-12-22, Omid Dabbaghchi Mokri): where each one lives; a site cannot firewall a device */
const appV = (/EntekhabApp\/(\d+)\.(\d+)/.exec(UAg) || []).slice(1).map(Number), fwInApp = inApp && (appV[0] > 1 || (appV[0] === 1 && appV[1] >= 2));
/* inside the Windows app (1.3.0 and later) this address opens its own security window; the app catches it, nothing loads */
const winV = (/EntekhabWin\/(\d+)\.(\d+)/.exec(UAg) || []).slice(1).map(Number), winSec = winV[0] > 1 || (winV[0] === 1 && winV[1] >= 3);
const fw = document.createElement('section'); fw.className = 'card gd-fw'; fw.id = 'fw';
fw.innerHTML = `<h3 data-t="fwH" aria-level="2"></h3><ul><li><p data-t="fwA"></p><a class="btn${onAndroid ? ' p' : ''}" href="${fwInApp ? '/app/firewall/' : '/app/'}" data-t="${fwInApp ? 'fwOpenA' : 'fwGetA'}"></a></li>` +
  `<li><p data-t="fwW"></p><a class="btn${winSec ? ' p' : ''}" href="${winSec ? '/app/security/' : '/app/'}" data-t="${winSec ? 'fwOpenW' : 'fwGetW'}"></a></li><li><p data-t="fwE"></p><a class="btn" href="/extension/" data-t="fwGetE"></a></li></ul><p class="gd-src" data-t="fwNote"></p>`;
/* the password manager the site recommends (Omid Dabbaghchi Mokri, 2026-12-26); the guide itself is /safety/passwords/ */
const pw = document.createElement('section'); pw.className = 'card gd-fw'; pw.id = 'pass';
pw.innerHTML = `<h3 data-t="pwH" aria-level="2"></h3><ul><li><p data-t="pwL"></p><a class="btn p" href="/safety/passwords/" data-t="pwGo"></a><a class="btn" href="https://keepassxc.org/download/" target="_blank" rel="noopener" data-t="pwDl"></a></li></ul>`;
const mk = (k, html) => { const s = document.createElement('section'); s.className = 'card gd-pane'; s.dataset.k = k; s.innerHTML = html; return s; };
const P = {
  url: mk('url', `<form class="gd-in"><input id="gdU" autocomplete="off" spellcheck="false" inputmode="url" dir="ltr"><button class="btn p" data-t="go"></button></form><p class="gd-note" data-t="keep"></p><div class="gd-out"></div>`),
  addr: mk('addr', `<form class="gd-in"><input id="gdA" autocomplete="off" spellcheck="false" dir="ltr"><button class="btn p" data-t="go"></button></form><p class="gd-note" data-t="keep"></p><div class="gd-out"></div>`),
  text: mk('text', `<form><textarea id="gdT" class="gd-ta"></textarea><div class="gd-row"><label class="btn"><span data-t="pick"></span><input id="gdI" type="file" accept="image/*" hidden></label><img id="gdIp" class="gd-thumb" alt="" hidden><span style="flex:1"></span><button class="btn p" data-t="go"></button></div></form><p class="gd-note"><span data-t="keep"></span> <span id="gdAiN" data-t="keepAi" hidden></span></p><div class="gd-out"></div>`),
  file: mk('file', `<label class="gd-drop" id="gdD"><input id="gdF" type="file" hidden><b data-t="pickF"></b><br><small data-t="drop"></small></label><p class="gd-note" data-t="keepF"></p><div class="gd-out"></div>`),
};
tok.classList.add('gd-pane'); tok.dataset.k = 'tok';
const honest = tok.nextElementSibling; if (honest && honest.querySelector('.honest')) { honest.classList.add('gd-pane'); honest.dataset.k = 'tok'; }
tok.before(P.url); (honest && honest.dataset.k === 'tok' ? honest : tok).after(P.addr); P.addr.after(P.text); P.text.after(P.file); P.file.after(fw); fw.after(pw);
const ph = () => { $('#gdU').placeholder = T('phUrl'); $('#gdA').placeholder = T('phAddr'); $('#gdT').placeholder = T('phText'); };
const mine = () => { document.querySelectorAll('.gd-tabs [data-t],.gd-pane [data-t],.hero [data-t],.gd-phone [data-t],.gd-fw [data-t]').forEach(e => { const v = T(e.dataset.t); if (v !== undefined) e.innerHTML = v; }); ph(); for (const k in last) if (last[k]) show(k, last[k]); };
function tab(k) {
  document.querySelectorAll('.gd-tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  document.querySelectorAll('.gd-pane').forEach(p => { p.hidden = p.dataset.k !== k; });
  try { history.replaceState(null, '', location.pathname + (k === 'url' ? '' : '?tab=' + k) + location.hash); } catch (e) { }
}
bar.onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.k); };
/* the browser extension and the apps may bring a link or an address along, after the # so that it reaches no server; it is
   filled in for the reader and sent only when the reader presses the button. The address bar is cleaned at once. */
const came = /^#(u|a)=([^&]{1,6000})$/.exec(location.hash); let bring = null;
if (came) { try { bring = [came[1] === 'u' ? 'url' : 'addr', decodeURIComponent(came[2]).slice(0, 2000)]; } catch (e) { } try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
const q = new URLSearchParams(location.search); tab(q.get('a') ? 'tok' : TABS.some(t => t[0] === q.get('tab')) ? q.get('tab') : 'url');
if (bring) { tab(bring[0]); $(bring[0] === 'url' ? '#gdU' : '#gdA').value = bring[1]; P[bring[0]].scrollIntoView({ block: 'center' }); }

/* talking to the server */
const last = {};
async function call(kind, body, headers) {
  const out = P[kind].querySelector('.gd-out'); out.innerHTML = `<p class="disc">${T('wait')}</p>`; last[kind] = null;
  try {
    const r = await fetch(API + kind, { method: 'POST', headers: headers || { 'content-type': 'application/json' }, body });
    const d = await r.json().catch(() => ({}));
    if (r.status === 429) return out.innerHTML = `<p class="err">${T('slow')}</p>`;
    if (r.status === 400) return out.innerHTML = `<p class="err">${T('badIn')}</p>`;
    if (r.status === 413) return out.innerHTML = `<p class="err">${T('big')}</p>`;
    if (!r.ok) return out.innerHTML = `<p class="err">${T('net')}</p>`;
    last[kind] = d; show(kind, d);
  } catch (e) { out.innerHTML = `<p class="err">${T('net')}</p>`; }
}
const fa = n => lang === 'en' ? String(n) : String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const ar = n => lang === 'ckb' ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : fa(n);
const W = { r: 'r', a: 'a', g: 'g', n: 'n' };
function rowsUrl(d) {
  return d.items.map(it => {
    const L = T(it.k) || [it.k], v = it.v; let lab = L[0], val = '';
    if (it.k === 'lists') val = it.lv === 'r' ? L[2] + v : L[1];
    else if (it.k === 'ip' || it.k === 'puny') val = L[1];
    else if (it.k === 'like') val = L[1] + v;
    else if (it.k === 'official') val = v;
    else if (it.k === 'age') val = v == null ? L[2] : ar(v) + L[1];
    else if (it.k === 'cert') val = v === 'none' ? L[1] : v === 'bad' ? L[2] : it.lv === 'g' ? L[5] + v : L[3] + ar(v) + L[4];
    else if (it.k === 'redir') val = L[1] + v;
    else if (it.k === 'page') val = it.lv === 'n' ? L[6] : v === 'drain' ? L[1] : v === 'seed' ? L[2] : v === 'claim' ? L[3] : v === 'wallet' ? L[4] : L[5];
    return [it.lv, lab, val];
  });
}
function rowsAddr(d) {
  return d.items.map(it => {
    if (it.k.startsWith('gp_')) return [it.lv, T('goplus')[0], T('gp')[it.k.slice(3)] || it.k.slice(3)];
    if (it.k === 'lists') return [it.lv, T('lists')[0], it.lv === 'r' ? T('lists')[2] + it.v : T('lists')[1]];
    if (it.k === 'goplus') return [it.lv, T('goplus')[0], it.lv === 'n' ? T('goplus')[2] : T('goplus')[1]];
    if (it.k === 'contract') return [it.lv, T('contract')[0], T('contract')[1]];
    return [it.lv, it.k, ''];
  });
}
function rowsText(d) {
  const R = d.items.map(it => [it.lv, T('rule')[it.k.slice(5)] || it.k, '']);
  (d.links || []).forEach(l => R.push([l.level === 'bad' ? 'r' : l.level === 'warn' ? 'a' : 'g', T('link') + l.host, T(l.level) + ' · ' + ar(l.score)]));
  (d.addrs || []).forEach(l => R.push([l.level === 'bad' ? 'r' : l.level === 'warn' ? 'a' : 'g', T('addr') + l.a.slice(0, 6) + '…' + l.a.slice(-4), T(l.level) + ' · ' + ar(l.score)]));
  return R;
}
function rowsFile(d) {
  return d.items.map(it => {
    const L = T(it.k) || [it.k];
    if (it.k === 'clam') return [it.lv, L[0], it.lv === 'r' ? L[1] + it.v : it.lv === 'g' ? L[2] : L[3]];
    if (it.k === 'vt') return [it.lv, L[0], it.lv === 'r' || it.lv === 'a' ? ar(it.v) + L[1] : it.lv === 'g' ? L[2] : L[3]];
    if (it.k === 'type') return [it.lv, L[0], L[1] + '.' + it.v];
    return [it.lv, L[0], L[1]];
  });
}
function show(kind, d) {
  const out = P[kind].querySelector('.gd-out'), lv = d.level, K = { url: 'U', addr: 'A', text: 'T', file: 'F' }[kind];
  const head = kind === 'url' ? d.host : kind === 'addr' ? d.a : kind === 'file' ? (P.file.dataset.name || '') : '';
  const rows = { url: rowsUrl, addr: rowsAddr, text: rowsText, file: rowsFile }[kind](d);
  const dash = Math.round(314 * Math.max(.02, d.score / 100));
  let ai = '';
  if (d.ai) ai = `<div class="gd-ai"><b>${T('ai')}${d.ai.kind ? ': ' + esc(d.ai.kind) : ''}</b>${d.ai.why && d.ai.why.length ? '<ul>' + d.ai.why.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>' : ''}${d.ai.do ? `<div>${esc(d.ai.do)}</div>` : ''}</div>`;
  else if (d.noai) ai = `<p class="gd-note">${T('noai')}</p>`;
  out.innerHTML = `<div class="gd-res ${lv}"><div class="gd-top"><div class="gd-g"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" class="b"/><circle cx="60" cy="60" r="50" class="f" stroke-dasharray="${dash} 314"/></svg><b>${ar(d.score)}</b><small>${T('of')}</small></div>
<div class="gd-v"><span class="gd-tag">${T(lv)}</span><h3>${T('v' + (lv === 'bad' ? 'Bad' : lv === 'warn' ? 'Warn' : 'Ok') + K)}</h3>${head ? `<p class="gd-sub">${esc(head)}</p>` : ''}</div></div>
<ul class="gd-list">${rows.map(([l, a, b]) => `<li class="${W[l] || 'n'}"><i></i><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>${ai}
<div class="gd-do"><h4>${T('todo')}</h4><p>${esc(T('d' + K)[lv])}</p></div></div><p class="gd-src">${T('src')}</p>`;
}
P.url.querySelector('form').onsubmit = e => { e.preventDefault(); const u = $('#gdU').value.trim(); if (u) call('url', JSON.stringify({ u })); };
P.addr.querySelector('form').onsubmit = e => { e.preventDefault(); const a = $('#gdA').value.trim(); if (a) call('addr', JSON.stringify({ a })); };
let img = '';
$('#gdI').onchange = async e => {   /* the photo is redrawn smaller in the browser first: no hidden data (place, camera) leaves the phone */
  const f = e.target.files[0]; img = ''; $('#gdIp').hidden = true; if (!f) return;
  const bm = await createImageBitmap(f).catch(() => null); if (!bm) return;
  const s = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); img = c.toDataURL('image/jpeg', .85); $('#gdIp').src = img; $('#gdIp').hidden = false;
};
P.text.querySelector('form').onsubmit = e => { e.preventDefault(); const t = $('#gdT').value.trim(); if (t || img) call('text', JSON.stringify({ t, img, lang })); };
const sendFile = f => { if (!f) return; if (f.size > 25 * 1048576) { P.file.querySelector('.gd-out').innerHTML = `<p class="err">${T('big')}</p>`; return; }
  P.file.dataset.name = f.name; call('file', f, { 'content-type': 'application/octet-stream', 'x-name': encodeURIComponent(f.name.slice(0, 180)) }); };
$('#gdF').onchange = e => sendFile(e.target.files[0]);
const dz = $('#gdD');
['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', e => sendFile(e.dataTransfer.files[0]));
fetch(API + 'health').then(r => r.json()).then(h => { if (h && h.ai) $('#gdAiN').hidden = false; }).catch(() => { });
const L = $('#langs'); if (L) L.addEventListener('click', () => setTimeout(mine, 0));
mine();
})();
