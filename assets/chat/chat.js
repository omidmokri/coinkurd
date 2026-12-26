/* Author: Omid Dabbaghchi Mokri.
   entekhab.net /chat/ — Entekhab Chat, the page. The protocol is assets/chat/core.js (window.EKCN); this file is the
   screen: channels by place, the message list, private conversations, private groups, the nickname, mute and wipe.

   Safety rules kept everywhere in this file:
   * nothing anyone writes is ever put in as HTML: every text goes in through textContent;
   * direction-override and invisible characters are taken out of names and messages, so a name cannot pretend to
     be someone else's and a message cannot reverse the text around it;
   * the precise position never leaves the device: the browser's location is read only when the reader presses the
     button, turned at once into a coarse area code (geohash), and the coordinates are dropped;
   * sending is rate-limited here, and each writer's messages coming in are rate-limited too;
   * no analytics, no cookies; what is kept is in this browser's localStorage, and one button erases all of it. */
(function () {
  'use strict';
  var win = window, doc = document, de = doc.documentElement, C = win.EKCN;
  var $ = function (id) { return doc.getElementById(id); };
  var app = $('ch-app');
  if (!app) { return; }
  /* inside another page («فضای من»): that page owns the language switch, the address and the title, so the chat
     follows <html lang>, touches only its own text and leaves the address (#…) alone */
  var root = $('ch-main') || app, EMBED = root.getAttribute('data-embed') === '1', scopes = [root];
  /* the host page's panels can make position:fixed relative to themselves, so the guide, the name menu and the
     toast move to <body> there */
  if (EMBED) { ['ch-help', 'ch-menu', 'ch-toast'].forEach(function (id) { var n = $(id); if (n) { doc.body.appendChild(n); scopes.push(n); } }); }
  /* the site's floating help button sits on the chat's send button, so it steps aside while the chat window is on
     screen (on /me/ only while the chat tab is open) and comes back when the page is scrolled past it - Omid Dabbaghchi Mokri */
  if (win.IntersectionObserver) {
    new IntersectionObserver(function (es) { var e = es[es.length - 1]; de.classList.toggle('ch-live', e.isIntersecting && e.intersectionRatio > 0.15); }, { threshold: [0, 0.15, 0.5] }).observe(app);
  }
  if (!C || !win.WebSocket || !win.crypto || !win.crypto.getRandomValues) { $('ch-nojs').hidden = false; $('ch-nojs-t').hidden = true; return; }
  var ls = {
    get: function (k) { try { return win.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { win.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: function (k) { try { win.localStorage.removeItem(k); } catch (e) { } }
  };
  /* the relay list, found next to this script (../../data/chat/relays.json from assets/chat/), so a copy of the page works anywhere */
  var RELAYS_URL = '/data/chat/relays.json';
  try { if (doc.currentScript && doc.currentScript.src) { RELAYS_URL = new URL('../../data/chat/relays.json', doc.currentScript.src).href; } } catch (e) { }
  var CFG = { loc: {}, cities: [] };
  try { CFG = JSON.parse($('ch-cfg').textContent) || CFG; } catch (e) { }

  /* ---------------- language (the same contract as the other tool pages) ---------------- */
  var lang = 'fa';
  var l0 = EMBED ? de.getAttribute('lang') : ls.get('ck_lang'); if (l0 === 'ckb' || l0 === 'en') { lang = l0; } else if (EMBED) { lang = base(l0); }
  /* inside «فضای من» the page may be in any of the site's languages: those are translated from the English, never from the Persian */
  function base(l) { return !l || l === 'fa' || l === 'ckb' ? l || 'fa' : 'en'; }
  function ap(l) {
    if (l !== 'fa' && l !== 'ckb' && l !== 'en') { return; }
    lang = l;
    if (!EMBED) { ls.set('ck_lang', l); var D = l === 'en' ? 'ltr' : 'rtl'; if (de.getAttribute('lang') !== l) { de.setAttribute('lang', l); } if (de.getAttribute('dir') !== D) { de.setAttribute('dir', D); } }   // the same value again restyles the whole page
    (EMBED ? scopes : [doc]).forEach(function (sc) {
      var all = sc.querySelectorAll('[data-lang]');
      for (var i = 0; i < all.length; i++) { var id = all[i].id; if (id === 'ekh' || id === 'ekf' || id === 'ekb') { continue; } all[i].hidden = all[i].getAttribute('data-lang') !== l; }
    });
    if (!EMBED) { try { win.dispatchEvent(new win.CustomEvent('ek-lang', { detail: l })); } catch (e) { } }
    relabel();
  }
  if (EMBED) {
    try { new win.MutationObserver(function () { var l = de.getAttribute('lang'); ap(base(l)); }).observe(de, { attributes: true, attributeFilter: ['lang'] }); } catch (e) { }
  } else {
    win.I18N = 1; win.EKSET = ap; win.EKL = function () { return lang; };
    doc.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#langs button[data-l],.ek-lang button[data-l]'); if (b) { ev.preventDefault(); ev.stopPropagation(); ap(b.getAttribute('data-l')); } }, true);
  }
  function loc() {
    if (lang !== 'en') { return lang; }
    if (ls.get('ek_ar') === '1') { return 'ar'; }
    var l = ls.get('ek_l') || (win.EKLP && win.EKLP.c) || '';
    return l && l !== 'fa' && l !== 'ckb' && CFG.loc[l] ? l : 'en';
  }
  /* Sorani: browsers without ckb data fall back to Iraqi Arabic, which writes the same digits */
  function locale() { var L = loc(); return L === 'fa' ? 'fa-IR' : L === 'ckb' ? ['ckb-IQ', 'ar-IQ'] : L === 'en' ? 'en-GB' : CFG.loc[L] || 'en-GB'; }

  var M = {
    region: ['منطقه', 'هەرێم', 'Region'], province: ['استان', 'پارێزگا', 'Province'], city: ['شهر', 'شار', 'City'],
    neighborhood: ['محله', 'گەڕەک', 'Neighbourhood'], block: ['چند خیابان', 'چەند شەقام', 'A few streets'],
    today: ['امروز', 'ئەمڕۆ', 'Today'], yday: ['دیروز', 'دوێنێ', 'Yesterday'],
    people: ['{1} نفر', '{1} کەس', '{1} people'], people1: ['۱ نفر', '١ کەس', '1 person'],
    relays: ['{1} از {2} رله وصل', '{1} لە {2} ڕیلەی پەیوەست', '{1} of {2} relays connected'],
    connecting: ['در حال وصل شدن…', 'پەیوەست دەبێت…', 'Connecting…'],
    pick: ['یک کانال انتخاب کنید', 'کەناڵێک هەڵبژێرە', 'Pick a channel'],
    empty: ['هنوز پیامی نیامده. پیام‌ها ذخیره نمی‌شوند: فقط چیزی را می‌بینید که از حالا نوشته شود.', 'هێشتا هیچ نامەیەک نەهاتووە. نامەکان پاشەکەوت ناکرێن: تەنها ئەوە دەبینیت کە لە ئێستاوە دەنووسرێت.', 'No messages yet. Nothing is stored: you see what is written from now on.'],
    rooms: ['اتاق‌های بازار', 'ژوورەکانی بازاڕ', 'Market rooms'], room: ['اتاق', 'ژوور', 'Room'],
    r_btc: ['بیت‌کوین', 'بیتکۆین', 'Bitcoin'], r_eth: ['اتریوم', 'ئیتریۆم', 'Ethereum'], r_alt: ['آلت‌کوین‌ها', 'ئاڵتکۆینەکان', 'Altcoins'],
    r_fut: ['فیوچرز و مشتقات', 'فیوچەرز و دارێژراوەکان', 'Futures & derivatives'], r_ta: ['تحلیل تکنیکال', 'شیکاریی تەکنیکی', 'Technical analysis'],
    r_defi: ['دیفای', 'دیفای', 'DeFi'], r_qa: ['پرسش و پاسخ', 'پرسیار و وەڵام', 'Questions & answers'],
    r_empty: ['هنوز پیامی در این اتاق نیست. پیام‌های اتاق تا یک روز دیده می‌شوند؛ اولین نفر باش.', 'هێشتا هیچ نامەیەک لەم ژوورەدا نییە. نامەکانی ژوور تا ڕۆژێک دەبینرێن؛ یەکەم کەس بە.', 'No messages in this room yet. Room messages stay visible for a day; be the first.'],
    r_ph: ['پیام در اتاق…', 'نامە لە ژوورەکەدا…', 'Message the room…'], r_note: ['عمومی؛ پیام‌ها تا یک روز می‌مانند', 'گشتی؛ نامەکان تا ڕۆژێک دەمێننەوە', 'Public; messages stay a day'],
    feed: ['فید تحلیل', 'فیدی شیکاری', 'Analysis feed'], feed_open: ['باز کردن فید تحلیل', 'کردنەوەی فیدی شیکاری', 'Open the analysis feed'],
    feed_note: ['عمومی؛ در همهٔ اپ‌های Nostr دیده می‌شود', 'گشتی؛ لە هەموو ئەپەکانی Nostr دەبینرێت', 'Public; seen in every Nostr app'],
    feed_ph: ['تحلیلت را بنویس… #btc', 'شیکارییەکەت بنووسە… #btc', 'Write your analysis… #btc'],
    f_all: ['همه', 'هەموو', 'All'], f_fol: ['دنبال‌شده‌ها', 'بەدواداچووەکان', 'Following'],
    f_empty: ['هنوز تحلیلی در هفتهٔ اخیر نیست؛ اولین تحلیل را بنویس.', 'لە هەفتەی ڕابردوودا هێشتا هیچ شیکارییەک نییە؛ یەکەم شیکاری بنووسە.', 'No analyses this week yet; write the first one.'],
    f_empty_fol: ['هنوز کسی را دنبال نمی‌کنی یا آن‌ها در هفتهٔ اخیر چیزی ننوشته‌اند. زیر هر تحلیل «دنبال کن» هست.', 'هێشتا بەدوای کەسدا ناچیت یان لە هەفتەی ڕابردوودا هیچیان نەنووسیوە. لە ژێر هەر شیکارییەک «بەدوادا چوون» هەیە.', 'You follow nobody yet, or they wrote nothing this week. Every analysis has a Follow button.'],
    f_like: ['پسندیدن', 'پەسەندکردن', 'Like'], f_rep: ['بازنشر', 'دووبارە بڵاوکردنەوە', 'Repost'], f_fol_b: ['دنبال کن', 'بەدوادا چوون', 'Follow'], f_unfol: ['دنبال می‌کنی', 'بەدوادا دەچیت', 'Following'],
    f_rep_ok: ['بازنشر شد', 'دووبارە بڵاو کرایەوە', 'Reposted'], f_rep_q: ['برای بازنشر دوباره بزن', 'بۆ دووبارە بڵاوکردنەوە جارێکی تر دابگرە', 'Tap again to repost'],
    f_wait: ['فهرست دنبال‌شده‌هایت هنوز از رله‌ها نرسیده؛ چند ثانیهٔ دیگر.', 'لیستی بەدواداچووەکانت هێشتا لە ڕیلەکانەوە نەگەیشتووە؛ چەند چرکەیەکی تر.', 'Your follow list has not arrived from the relays yet; a few seconds more.'],
    f_me: ['نشانی من در Nostr (کپی)', 'ناونیشانم لە Nostr (کۆپی)', 'My Nostr address (copy)'], f_copied: ['کپی شد', 'کۆپی کرا', 'Copied'],
    f_key: ['کلید خصوصی برای اپ‌های دیگر', 'کلیلی تایبەت بۆ ئەپەکانی تر', 'Private key for other apps'],
    f_key_q: ['این کلید مثل رمز است: هر کس داشته باشد به نام تو می‌نویسد. فقط در اپ Nostr خودت واردش کن. برای کپی دوباره بزن.', 'ئەم کلیلە وەک وشەی نهێنییە: هەر کەسێک هەیبێت بە ناوی تۆوە دەنووسێت. تەنها لە ئەپی Nostrی خۆتدا بینووسە. بۆ کۆپی جارێکی تر دابگرە.', 'This key is like a password: whoever has it writes in your name. Only put it into your own Nostr app. Tap again to copy.'],
    dm_empty: ['شروع گفت‌وگوی خصوصی. فقط شما دو نفر این پیام‌ها را می‌توانید بخوانید.', 'دەستپێکی گفتوگۆی تایبەت. تەنها ئێوە دووان دەتوانن ئەم نامانە بخوێننەوە.', 'Start of a private conversation. Only the two of you can read these messages.'],
    dm_with: ['گفت‌وگوی خصوصی با', 'گفتوگۆی تایبەت لەگەڵ', 'Private conversation with'],
    from_far: ['از دور', 'لە دوورەوە', 'from afar'],
    w_tok: ['پول (توکن Cashu)', 'پارە (تۆکنی Cashu)', 'Money (Cashu token)'], w_pay: ['فرستادن پول در پیام', 'ناردنی پارە لە نامەدا', 'Send money in the message'], w_fail: ['کیف پول بار نشد؛ دوباره امتحان کنید.', 'جزدانەکە بار نەبوو؛ دووبارە هەوڵ بدە.', 'The wallet did not load; try again.'],
    you: ['شما', 'تۆ', 'you'],
    near: ['نزدیک من · بلوتوث', 'نزیکی من · بلوتوس', 'Nearby · Bluetooth'],
    near_note: ['بدون اینترنت؛ فقط گوشی‌ها و لپ‌تاپ‌های نزدیک (و هر کدام به نزدیکان خودش) می‌بینند', 'بێ ئینتەرنێت؛ تەنها مۆبایل و لاپتۆپەکانی نزیک (و هەریەکە بۆ نزیکەکانی خۆی) دەیبینن', 'No internet; only phones and laptops nearby (each passing it to its own neighbours) see it'],
    near_ok: ['به گوشی‌های نزدیک رسید', 'گەیشتە مۆبایلەکانی نزیک', 'reached nearby phones'],
    near_n: ['📶 بلوتوث: {1} دستگاه', '📶 بلوتوس: {1} ئامێر', '📶 Bluetooth: {1} devices'],
    near_off: ['📶 بلوتوث خاموش', '📶 بلوتوس کوژاوە', '📶 Bluetooth off'],
    near_app: ['چت بلوتوثی (بدون اینترنت) در اپ انتخاب کار می‌کند: اندروید و ویندوز.', 'چاتی بلوتوسی (بێ ئینتەرنێت) لە ئەپی ئینتیخاب کار دەکات: ئەندرۆید و ویندۆز.', 'Bluetooth chat (no internet) works in the Entekhab app: Android and Windows.'],
    near_get: ['دریافت اپ', 'وەرگرتنی ئەپ', 'Get the app'],
    near_on: ['روشن کردن چت بلوتوثی', 'هەڵکردنی چاتی بلوتوسی', 'Turn on Bluetooth chat'],
    near_stop: ['خاموش کردن چت بلوتوثی', 'کوژاندنەوەی چاتی بلوتوسی', 'Turn off Bluetooth chat'],
    near_why: ['گوشی‌ها و لپ‌تاپ‌هایی که اپ انتخاب دارند، پیام‌ها را بدون اینترنت به هم می‌رسانند؛ هر دستگاه پیام را به نزدیکان خودش هم می‌دهد، پس پیام تا چند دستگاه آن‌طرف‌تر هم می‌رود. پیام خصوصی و گروه همان رمزنگاری سرتاسری را دارند.', 'مۆبایل و لاپتۆپەکانی خاوەن ئەپی ئینتیخاب نامەکان بێ ئینتەرنێت بە یەک دەگەیەنن؛ هەر ئامێرێک نامەکە دەداتە نزیکەکانی خۆیشی، کەواتە نامەکە بۆ چەند ئامێر ئەولاتریش دەچێت. نامەی تایبەت و گرووپ هەمان نهێنیکاریی سەرتاسەرییان هەیە.', 'Phones and laptops with the Entekhab app pass messages to each other with no internet; each one hands them to its own neighbours, so a message travels several devices further. Private messages and groups keep the same end-to-end encryption.'],
    near_nohw: ['این دستگاه بلوتوث کم‌مصرف (BLE) ندارد.', 'ئەم ئامێرە بلوتوسی کەمخەرج (BLE)ی نییە.', 'This device has no Bluetooth Low Energy.'],
    near_denied: ['اجازهٔ دستگاه‌های نزدیک داده نشد. از تنظیمات اپ اجازه بدهید.', 'ڕێگەی ئامێرە نزیکەکان نەدرا. لە ڕێکخستنەکانی ئەپەوە ڕێگە بدە.', 'Nearby-devices permission was not given. Allow it in the app settings.'],
    near_set: ['تنظیمات اپ', 'ڕێکخستنەکانی ئەپ', 'App settings'],
    near_btoff: ['بلوتوث خاموش است.', 'بلوتوس کوژاوەتەوە.', 'Bluetooth is off.'],
    near_loc: ['اندروید ۶ تا ۱۱ فقط وقتی «مکان» گوشی روشن است دستگاه‌های بلوتوثی نزدیک را نشان می‌دهد؛ آن را روشن کنید. موقعیت شما هیچ‌جا فرستاده نمی‌شود.', 'ئەندرۆیدی ٦ تا ١١ تەنها کاتێک «شوێن»ی مۆبایل هەڵکراوە ئامێرە بلوتوسییە نزیکەکان پیشان دەدات؛ هەڵیبکە. شوێنت هیچ کوێیەک نانێردرێت.', 'Android 6 to 11 only show nearby Bluetooth devices while the phone\'s Location is on; turn it on. Your position is never sent anywhere.'],
    near_wait: ['در حال روشن شدن…', 'هەڵدەکرێت…', 'Turning on…'],
    near_none: ['چت بلوتوثی روشن است؛ هنوز دستگاه دیگری در دسترس نیست. پیام‌هایتان نگه داشته می‌شود و به اولین دستگاهی که نزدیک شود می‌رسد.', 'چاتی بلوتوسی هەڵکراوە؛ هێشتا ئامێرێکی تر لە نزیک نییە. نامەکانت هەڵدەگیرێن و دەگەنە یەکەم ئامێر کە نزیک بێتەوە.', 'Bluetooth chat is on; no other device in range yet. Your messages are kept and reach the first device that comes near.'],
    near_some: ['{1} دستگاه در دسترس', '{1} ئامێر لە نزیکە', '{1} devices in range'],
    near_fail: ['بلوتوث این دستگاه آماده نیست؛ یک بار خاموش و روشنش کنید.', 'بلوتوسی ئەم ئامێرە ئامادە نییە؛ جارێک بیکوژێنەوە و هەڵیبکەرەوە.', 'This device\'s Bluetooth is not ready; turn it off and on once.'],
    sent: ['رسید', 'گەیشت', 'delivered'], queued: ['در صف؛ با برگشتن اینترنت فرستاده می‌شود', 'لە ڕیزدایە؛ کە ئینتەرنێت گەڕایەوە دەنێردرێت', 'waiting; it goes out when you are back online'], failed: ['نرسید؛ دوباره بفرستید', 'نەگەیشت؛ دووبارە بینێرە', 'not delivered; send again'],
    slow: ['کمی آهسته‌تر؛ چند ثانیه صبر کنید.', 'کەمێک هێواشتر؛ چەند چرکەیەک چاوەڕێ بکە.', 'A little slower; wait a few seconds.'],
    toolong: ['پیام بیش از {1} نویسه است.', 'نامەکە لە {1} پیت زیاترە.', 'The message is longer than {1} characters.'],
    locating: ['در حال پیدا کردن ناحیه…', 'ناوچەکە دەدۆزرێتەوە…', 'Finding your area…'],
    loc_denied: ['اجازهٔ مکان داده نشد. می‌توانید یکی از شهرها را انتخاب کنید.', 'ڕێگەی شوێن نەدرا. دەتوانیت یەکێک لە شارەکان هەڵبژێریت.', 'Location was not allowed. You can pick one of the cities.'],
    loc_fail: ['مکان پیدا نشد. دوباره امتحان کنید یا یک شهر انتخاب کنید.', 'شوێن نەدۆزرایەوە. دووبارە هەوڵ بدە یان شارێک هەڵبژێرە.', 'Could not find your location. Try again or pick a city.'],
    here: ['ناحیهٔ شما', 'ناوچەی تۆ', 'Your area'],
    dm: ['پیام خصوصی', 'نامەی تایبەت', 'Private message'], mute: ['بی‌صدا کردن', 'بێدەنگکردن', 'Mute'], unmute: ['برداشتن بی‌صدا', 'لابردنی بێدەنگ', 'Unmute'],
    mention: ['نام بردن در پیام', 'ناوهێنان لە نامە', 'Mention'],
    muted_n: ['{1} نفر بی‌صدا شده', '{1} کەس بێدەنگ کراون', '{1} muted'],
    nick_set: ['نام شما: {1}', 'ناوت: {1}', 'Your name: {1}'],
    wiped: ['همه‌چیز پاک شد.', 'هەموو شتێک سڕایەوە.', 'Everything was erased.'],
    wipe_q: ['همهٔ کلیدها، نام، فهرست بی‌صداها و گفت‌وگوهای این مرورگر پاک شود؟', 'هەموو کلیل، ناو، لیستی بێدەنگەکان و گفتوگۆکانی ئەم وێبگەڕە بسڕدرێنەوە؟', 'Erase every key, your name, the mute list and the conversations in this browser?'],
    bad_code: ['این کد ناحیه درست نیست.', 'ئەم کۆدی ناوچەیە دروست نییە.', 'This area code is not valid.'],
    flood: ['پیام‌های زیادی از {1} نیامد (بیش از حد سریع).', 'نامە زۆرەکانی {1} پیشان نەدران (زۆر خێرا).', 'Too many messages from {1} were held back (too fast).'],
    placeholder: ['پیام…', 'نامە…', 'Message…'], placeholder_dm: ['پیام خصوصی…', 'نامەی تایبەت…', 'Private message…'],
    unread: ['{1} پیام تازه', '{1} نامەی نوێ', '{1} new'],
    g_label: ['گروه', 'گرووپ', 'Group'], g_pw: ['رمزدار', 'وشەی نهێنیدار', 'password'],
    g_empty: ['گروه رمزنگاری‌شده. فقط کسانی که کد دعوت یا رمز گروه را دارند این پیام‌ها را می‌خوانند. پیام‌های ۷ روز اخیر نشان داده می‌شوند.', 'گرووپی نهێنیکراو. تەنها ئەوانەی کۆدی بانگهێشت یان وشەی نهێنیی گرووپیان هەیە ئەم نامانە دەخوێننەوە. نامەکانی ٧ ڕۆژی ڕابردوو پیشان دەدرێن.', 'Encrypted group. Only people with the invitation code or the group password can read these messages. The last 7 days are shown.'],
    g_none: ['هنوز عضو گروهی نیستید. یک گروه بسازید یا با کد دعوت وارد شوید.', 'هێشتا ئەندامی هیچ گرووپێک نیت. گرووپێک دروست بکە یان بە کۆدی بانگهێشت بچۆ ژوورەوە.', 'You are not in any group yet. Make one or join with an invitation code.'],
    g_ph: ['پیام به گروه…', 'نامە بۆ گرووپ…', 'Message the group…'],
    g_name_need: ['یک نام برای گروه بنویسید.', 'ناوێک بۆ گرووپەکە بنووسە.', 'Write a name for the group.'],
    g_pw_short: ['رمز باید دست‌کم ۸ نویسه باشد.', 'وشەی نهێنی دەبێت لانیکەم ٨ پیت بێت.', 'The password must be at least 8 characters.'],
    g_join_need: ['کد دعوت را بگذارید، یا نام گروه و رمزش را بنویسید.', 'کۆدی بانگهێشت دابنێ، یان ناوی گرووپ و وشەی نهێنییەکەی بنووسە.', 'Paste the invitation code, or write the group name and its password.'],
    g_made: ['گروه «{1}» ساخته شد. کد دعوت را فقط به آدم‌های مطمئن بدهید.', 'گرووپی «{1}» دروست کرا. کۆدی بانگهێشت تەنها بدە بە کەسانی متمانەپێکراو.', 'Group “{1}” is ready. Give the invitation code only to people you trust.'],
    g_joined: ['به گروه «{1}» پیوستید.', 'چوویتە ناو گرووپی «{1}».', 'You joined “{1}”.'],
    g_already: ['شما عضو این گروه هستید.', 'تۆ ئەندامی ئەم گرووپەیت.', 'You are already in this group.'],
    g_max: ['حداکثر ۲۰ گروه؛ اول از یکی خارج شوید.', 'زۆرترین ٢٠ گرووپ؛ سەرەتا لە یەکێکیان بچۆ دەرەوە.', 'At most 20 groups; leave one first.'],
    g_wait: ['کمی صبر کنید…', 'کەمێک چاوەڕێ بکە…', 'One moment…'],
    g_left: ['از گروه «{1}» خارج شدید.', 'لە گرووپی «{1}» هاتیتە دەرەوە.', 'You left “{1}”.'],
    g_leave_q: ['برای خروج دوباره بزنید', 'بۆ دەرچوون دووبارە دابگرە', 'Press again to leave'],
    g_copied: ['کد دعوت کپی شد.', 'کۆدی بانگهێشت کۆپی کرا.', 'Invitation code copied.'],
    g_copy_fail: ['کپی نشد؛ کد را خودتان انتخاب و کپی کنید.', 'کۆپی نەکرا؛ کۆدەکە خۆت هەڵبژێرە و کۆپی بکە.', 'Could not copy; select the code and copy it yourself.'],
    g_inv: ['دعوت به گروه', 'بانگهێشت بۆ گرووپ', 'Group invitation'], g_inv_join: ['پیوستن به گروه', 'چوونە ناو گرووپ', 'Join the group'], g_inv_in: ['✓ عضو هستید', '✓ ئەندامیت', '✓ You are in it'],
    g_name_ph: ['نام گروه', 'ناوی گرووپ', 'Group name'], g_pw_ph: ['رمز (اختیاری)', 'وشەی نهێنی (ئارەزوومەندانە)', 'Password (optional)'],
    g_code_ph: ['کد دعوت یا نام گروه', 'کۆدی بانگهێشت یان ناوی گرووپ', 'Invitation code or group name'], g_pw2_ph: ['رمز گروه رمزدار', 'وشەی نهێنیی گرووپ', 'Group password'],
    g_inv_pub: ['کد دعوت گروه را در کانال عمومی نفرستید؛ هر کس آن را ببیند وارد گروه می‌شود. در پیام خصوصی بفرستید.', 'کۆدی بانگهێشتی گرووپ لە کەناڵی گشتیدا مەنێرە؛ هەر کەسێک بیبینێت دەچێتە ناو گرووپەکە. لە نامەی تایبەتدا بینێرە.', 'Do not post a group invitation in a public channel: anyone who sees it gets in. Send it in a private message.'],
    m_photo: ['عکس', 'وێنە', 'Photo'], m_voice: ['پیام صوتی', 'نامەی دەنگی', 'Voice message'], m_file: ['فایل', 'فایل', 'File'],
    m_wait: ['در حال دریافت…', 'وەردەگیرێت…', 'Receiving…'], m_getting: ['در حال دریافت {1} از {2}', 'وەرگرتنی {1} لە {2}', 'Receiving {1} of {2}'],
    m_sent: ['فرستاده شد', 'نێردرا', 'sent'], m_bad: ['این فایل ناقص یا دست‌کاری‌شده رسید و نشان داده نمی‌شود.', 'ئەم فایلە ناتەواو یان دەستکاریکراو گەیشت و پیشان نادرێت.', 'This file arrived broken or altered and is not shown.'],
    m_sec: ['ثانیه', 'چرکە', 's'], m_big: ['حداکثر اندازه {1} است.', 'زۆرترین قەبارە {1}ـە.', 'The limit is {1}.'],
    m_warn: ['فایل را فقط اگر فرستنده را می‌شناسید باز کنید.', 'فایلەکە تەنها ئەگەر نێرەرەکە دەناسیت بیکەرەوە.', 'Open the file only if you know the sender.'],
    m_prep: ['آماده کردن عکس…', 'ئامادەکردنی وێنە…', 'Preparing the photo…'], m_imgfail: ['این عکس باز نشد.', 'ئەم وێنەیە نەکرایەوە.', 'This picture could not be opened.'],
    m_nomic: ['میکروفون در دسترس نیست یا اجازه داده نشد.', 'مایکرۆفۆن بەردەست نییە یان ڕێگەی پێ نەدرا.', 'The microphone is not available or was not allowed.'],
    m_cancel: ['ضبط لغو شد.', 'تۆمارکردن هەڵوەشێنرایەوە.', 'Recording cancelled.'],
    m_att: ['فرستادن عکس یا فایل', 'ناردنی وێنە یان فایل', 'Send a photo or file'], m_mic: ['برای ضبط صدا نگه دارید', 'بۆ تۆمارکردنی دەنگ دایگرە', 'Hold to record a voice message'],
    no_dm: ['هنوز گفت‌وگوی خصوصی ندارید. روی نام کسی بزنید تا به او پیام خصوصی بدهید.', 'هێشتا گفتوگۆی تایبەتت نییە. لەسەر ناوی کەسێک دابگرە بۆ ناردنی نامەی تایبەت.', 'No private conversations yet. Tap someone\'s name to message them privately.']
  };
  function T(k, a, b) {
    var m = M[k], s = m ? m[lang === 'ckb' ? 1 : lang === 'en' ? 2 : 0] : k;
    if (a !== undefined) { s = s.replace('{1}', a); } if (b !== undefined) { s = s.replace('{2}', b); }
    return s;
  }
  function num(n) { try { return new Intl.NumberFormat(locale()).format(n); } catch (e) { return String(n); } }
  var tf = null, tfL = '';
  function hhmm(t) {
    var L = String(locale());
    if (tfL !== L) { tfL = L; try { tf = new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) { tf = null; } }
    var d = new Date(t * 1000);
    return tf ? tf.format(d) : (('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
  }

  /* ---------------- text hygiene ---------------- */
  /* bidi overrides and isolates, zero-width marks other than ZWNJ (Persian needs it), BOM, C0/C1 controls except \n and \t */
  var BAD = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061C\u200B\u200D-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFFF9-\uFFFB]/g;
  function cleanText(s, max) {
    s = String(s).replace(BAD, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n');
    if (s.length > max) { s = s.slice(0, max) + '…'; }
    return s;
  }
  function cleanNick(s) {
    s = String(s || '').replace(BAD, '').replace(/[\n\t]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[@#]+/, '');
    return Array.from(s).slice(0, 24).join('');
  }
  function short(pub) { return '#' + pub.slice(-4); }

  /* ---------------- state ---------------- */
  var MAXLEN = 1000, KEEP = 300;
  /* an ecash (Cashu) token inside a message: shown as a card the reader can take into the optional wallet */
  var TOKEN_RE = /cashu[AB][A-Za-z0-9_\-+\/=]{20,1900}/g;
  var seedHex = ls.get('ek_chat_seed');
  if (!seedHex || !/^[0-9a-f]{64}$/.test(seedHex)) { seedHex = C.hex(C.newSecret()); ls.set('ek_chat_seed', seedHex); }
  var seed = C.unhex(seedHex);
  var nick = cleanNick(ls.get('ek_chat_nick'));
  if (!nick) { nick = 'anon' + (1000 + Math.floor(Math.random() * 9000)); ls.set('ek_chat_nick', nick); }
  var muted = {};
  try { (JSON.parse(ls.get('ek_chat_muted') || '[]') || []).forEach(function (p) { if (/^[0-9a-f]{64}$/.test(p)) { muted[p] = 1; } }); } catch (e) { }
  var known = [];          // geohashes whose identity may receive private messages (newest first, at most 12)
  try { (JSON.parse(ls.get('ek_chat_ids') || '[]') || []).forEach(function (g) { if (C.ghValid(g) && known.indexOf(g) < 0) { known.push(g); } }); } catch (e) { }
  var RELAYS = { geo: [], dm: ['relay.damus.io', 'nos.lol', 'relay.primal.net', 'offchain.pub'] };
  var keys = {};            // geohash, or 'g:' + a group's address -> {sk, pub}
  function idFor(gh) {
    if (!keys[gh]) { var sk = gh.slice(0, 2) === 'g:' ? C.memberKey(seed, gh.slice(2)) : C.geoKey(seed, gh); keys[gh] = { sk: sk, pub: C.pubOf(sk) }; }
    return keys[gh];
  }
  var mine = {};            // my pubkeys this session -> geohash
  var cur = null;           // {gh, tp (teleported), base (longest code known), name}
  var view = 'chan';        // 'chan' | 'dm' | 'grp'
  var dmPeer = null;        // pubkey of the open private conversation
  var grpId = null;         // address of the open group
  /* private groups: address -> {secret, sk, pub (the group's key pair), name, pw, msgs, seen, unread} */
  var groups = {}, GMAX = 20;
  var GINV_RE = /ekg1-[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{1,160}/g;
  function saveGroups() { ls.set('ek_chat_groups', JSON.stringify(Object.keys(groups).map(function (k) { var g = groups[k]; return { k: C.hex(g.secret), n: g.name, p: g.pw ? 1 : 0 }; }))); }
  function addGroup(secret, name, pw) {
    var gk = C.groupKeys(secret);
    if (groups[gk.pub]) { return groups[gk.pub]; }
    var g = { secret: secret, sk: gk.sk, pub: gk.pub, name: cleanNick(name).slice(0, 40) || 'group', pw: !!pw, msgs: [], seen: {}, unread: 0 };
    groups[gk.pub] = g; mine[idFor('g:' + gk.pub).pub] = 'g:' + gk.pub;
    return g;
  }
  try { (JSON.parse(ls.get('ek_chat_groups') || '[]') || []).slice(0, GMAX).forEach(function (r) { if (r && /^[0-9a-f]{64}$/.test(r.k) && typeof r.n === 'string') { addGroup(C.unhex(r.k), r.n, r.p); } }); } catch (e) { }
  var chan = { msgs: [], seen: {}, people: {} };
  var dms = {};             // peer pubkey -> {nick, mine (my geohash identity), msgs:[], unread, seen:{}}
  var nicks = {};           // pubkey -> last nickname seen
  var rate = {};            // pubkey -> [times]
  var floodNote = {};
  var hiddenNew = 0;
  var pool = new C.Pool({ onState: function () { schedule(statusLine); } });
  /* ---------------- the nearby network (Bluetooth), in the Entekhab app (Android, Windows) - Omid Dabbaghchi Mokri ----------------
     The app passes the chat's own signed events between phones and laptops with no internet. Every event the page
     publishes also goes to them, and every event from them is checked like one from a relay (Pool.meshIn). A device
     that is online carries what it hears nearby to the relays and live relay messages to the devices around, so one
     phone with internet connects a whole room. The nearby channel (~near) never leaves the room. */
  (function (w) {
    if (w.ekMesh) { return; }
    var M = w.ekMesh = {
      port: null, st: null, fns: [], ok: false,
      on: function (fn) { M.fns.push(fn); if (M.ok) { fn({ t: 'port' }); if (M.st) { fn(M.st); } } },
      send: function (o) {
        try {
          if (M.port) { M.port.postMessage(JSON.stringify(o)); return true; }
          if (M.ok && w.chrome && w.chrome.webview) { w.chrome.webview.postMessage(JSON.stringify(o)); return true; }
        } catch (e) { }
        return false;
      }
    };
    function got(data) {
      var o = null; try { o = typeof data === 'string' && data.length < 400000 ? JSON.parse(data) : null; } catch (e) { }
      if (!o || typeof o.t !== 'string') { return; }
      if (o.t === 'st') { M.st = o; }
      for (var i = 0; i < M.fns.length; i++) { try { M.fns[i](o); } catch (e) { } }
    }
    function ready() { M.ok = true; for (var i = 0; i < M.fns.length; i++) { try { M.fns[i]({ t: 'port' }); } catch (e) { } } M.send({ t: 'st' }); }
    if (!/Entekhab(App|Win)\//.test(navigator.userAgent)) { return; }
    /* Android: the app gives this page (only https://entekhab.net) one message port; a frame inside the page cannot */
    w.addEventListener('message', function (ev) {
      if (ev.source !== null || ev.data !== 'ekmesh1' || !ev.ports || ev.ports.length !== 1) { return; }
      if (M.port) { try { M.port.close(); } catch (e) { } }
      M.port = ev.ports[0]; M.port.onmessage = function (m) { got(m.data); }; ready();
    });
    /* Windows (WebView2): the app answers only https://entekhab.net through chrome.webview */
    if (w.chrome && w.chrome.webview && w.chrome.webview.addEventListener) {
      w.chrome.webview.addEventListener('message', function (ev) { if (ev.data === 'ekmesh1') { if (!M.ok) { ready(); } return; } if (M.ok) { got(ev.data); } });
      try { w.chrome.webview.postMessage('{"t":"hello"}'); } catch (e) { }
    }
  })(win);
  var NEAR = '~near', MS = { run: false, want: false, n: 0, st: null }, limF = { t: 0, n: 0 }, limG = { t: 0, n: 0 };
  function meshOk() { return !!(win.ekMesh && win.ekMesh.ok); }
  function meshRun() { return meshOk() && MS.run; }
  function lim(b, max) { var t = Date.now(); if (t - b.t > 60000) { b.t = t; b.n = 0; } return ++b.n <= max; }
  var MESH_KINDS = [0, 1, 3, 6, 7, 42, 1059, 20000, 20001];
  pool.meshOut = function (e) {
    if (!meshRun() || MESH_KINDS.indexOf(e.kind) < 0) { return 0; }
    var d = JSON.stringify(e); if (d.length > 96000) { return 0; }
    win.ekMesh.send({ t: 'pub', d: d });
    return MS.n;
  };
  /* live relay messages (public channel, rooms, private and group) go on to the devices around */
  pool.meshFwd = function (e) {
    if (!meshRun() || !MS.n || [20000, 42, 1059].indexOf(e.kind) < 0 || !lim(limF, 30)) { return; }
    var d = JSON.stringify(e); if (d.length <= 96000) { win.ekMesh.send({ t: 'pub', d: d }); }
  };
  /* what is heard nearby goes on to the relays when this device is online; the nearby channel stays nearby */
  pool.onMeshIn = function (e) {
    if (navigator.onLine === false || !pool.status().open || e.kind === 20001) { return; }
    var g = C.tag(e, 'g');
    if (e.kind === 20000 && (!g || !C.ghValid(g))) { return; }
    if (!lim(limG, 60)) { return; }
    pool.publish(e, e.kind === 20000 ? geoUrls(g) : dmUrls(), null, true);
  };
  function meshMsg(o) {
    if (o.t === 'port') { subInbox(); if (cur && cur.near) { win.ekMesh.send({ t: 'kept' }); } return; }
    if (o.t === 'st') {
      var was = MS.run;
      MS.st = o; MS.run = !!o.run; MS.want = !!o.want; MS.n = +o.n || 0;
      if (MS.run && !was) { win.ekMesh.send({ t: 'kept' }); obxFlush(); }
      schedule(statusLine); if (cur && cur.near && view === 'chan') { schedule(renderList); }
      return;
    }
    if (o.t === 'ev' && typeof o.d === 'string' && o.d.length < 100000) {
      var e = null; try { e = JSON.parse(o.d); } catch (x) { }
      if (e) { pool.meshIn(e); }
    }
  }

  /* ---------------- small DOM helpers ---------------- */
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined && text !== null) { e.textContent = text; } return e; }
  var pending = {};
  function schedule(fn) { if (pending[fn.name]) { return; } pending[fn.name] = 1; win.requestAnimationFrame(function () { pending[fn.name] = 0; fn(); }); }
  function toast(s) {
    var t = $('ch-toast'); t.textContent = s; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3800);
  }

  /* ---------------- relays list (data/chat/relays.json, updated on the site by a scheduled job) ---------------- */
  function loadRelays() {
    return fetch(RELAYS_URL, { credentials: 'omit', cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && Array.isArray(j.geo)) {
        RELAYS.geo = j.geo.filter(function (a) { return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && isFinite(a[1]) && isFinite(a[2]); }).slice(0, 3000);
      }
      if (j && Array.isArray(j.dm)) { var d = j.dm.filter(function (u) { return C.relayUrl(u); }); if (d.length) { RELAYS.dm = d.slice(0, 8); } }
    }).catch(function () { });
  }
  function dmUrls() { return RELAYS.dm.map(C.relayUrl).filter(Boolean); }
  function geoUrls(gh) {
    if (gh === NEAR) { return []; }
    var u = RELAYS.geo.length ? C.nearest(RELAYS.geo, gh, 5) : [];
    return u.length ? u : dmUrls();
  }

  /* ---------------- incoming rate limit (per writer) ---------------- */
  function allow(pub) {
    var t = Date.now(), a = rate[pub] || (rate[pub] = []);
    while (a.length && t - a[0] > 10000) { a.shift(); }
    if (a.length >= 8) {
      if (!floodNote[pub] || t - floodNote[pub] > 30000) { floodNote[pub] = t; toast(T('flood', (nicks[pub] || 'anon') + short(pub))); }
      return false;
    }
    a.push(t); return true;
  }
  /* outgoing: a bucket of 5 that refills one every 1.5 s */
  var bucket = { n: 5, t: Date.now() };
  function canSend() {
    var t = Date.now(); bucket.n = Math.min(5, bucket.n + (t - bucket.t) / 1500); bucket.t = t;
    if (bucket.n < 1) { return false; }
    bucket.n -= 1; return true;
  }

  /* ---------------- channels ---------------- */
  function rememberId(gh) {
    if (gh.slice(0, 2) === 'g:' || gh.slice(0, 2) === 'r:' || gh === 'f:me') { subInbox(); return; }
    var i = known.indexOf(gh); if (i >= 0) { known.splice(i, 1); }
    known.unshift(gh); known = known.slice(0, 12);
    ls.set('ek_chat_ids', JSON.stringify(known));
    subInbox();
  }
  function join(gh, tp, base, name) {
    if (!C.ghValid(gh)) { toast(T('bad_code')); return; }
    cur = { gh: gh, tp: !!tp, base: base && base.indexOf(gh) === 0 ? base : gh, name: name || '' };
    ls.set('ek_chat_last', JSON.stringify(cur));
    chan = { msgs: [], seen: {}, people: {} };
    mine[idFor(gh).pub] = gh;
    rememberId(gh);
    var since = C.now() - 900;
    pool.sub('geo', geoUrls(gh), [{ kinds: [20000, 20001], '#g': [gh], since: since, limit: 200 }], onGeo);
    presence();
    showChan(); renderRooms();
    closeSide();
  }
  function onGeo(e) {
    if (!cur || C.tag(e, 'g') !== cur.gh) { return; }
    var t = C.now();
    if (e.created_at > t + 300 || e.created_at < t - (cur.near ? 21600 : 3600)) { return; }
    if (muted[e.pubkey]) { return; }
    chan.people[e.pubkey] = Math.max(chan.people[e.pubkey] || 0, e.created_at);
    if (e.kind === 20001) { schedule(statusLine); return; }
    if (!allow(e.pubkey)) { return; }
    var n = cleanNick(C.tag(e, 'n')) || 'anon';
    nicks[e.pubkey] = n;
    var text = cleanText(e.content, 2000);
    if (!text.trim()) { return; }
    addChan({ id: e.id, pub: e.pubkey, nick: n, text: text, at: e.created_at, tp: C.tag(e, 't') === 'teleport', me: !!mine[e.pubkey] });
  }
  /* ---------------- market rooms ---------------- */
  function roomsUsed() { var u = []; try { u = JSON.parse(ls.get('ek_chat_rooms') || '[]') || []; } catch (e) { } return C.ROOMS.filter(function (r) { return u.indexOf(r) >= 0; }); }
  function joinRoom(r) {
    if (C.ROOMS.indexOf(r) < 0) { return; }
    cur = { gh: 'r:' + r, room: r, tp: false, base: 'r:' + r, name: '' };
    ls.set('ek_chat_last', JSON.stringify(cur));
    chan = { msgs: [], seen: {}, people: {} };
    var u = roomsUsed(); if (u.indexOf(r) < 0) { u.push(r); ls.set('ek_chat_rooms', JSON.stringify(u)); subInbox(); }
    mine[idFor(cur.gh).pub] = cur.gh;
    pool.sub('geo', dmUrls(), [{ kinds: [42], '#e': [C.roomId(r)], since: C.now() - 86400, limit: 200 }], onRoom);
    clearTimeout(presT);
    showChan(); renderRooms(); closeSide();
  }
  /* ---------------- the nearby channel (Bluetooth, no internet; Entekhab app) - Omid Dabbaghchi Mokri ----------------
     Everyone with the app within reach (and their neighbours, and theirs) talks here; nothing of it goes to a relay. */
  function joinNear(quiet) {
    cur = { gh: NEAR, near: true, tp: false, base: NEAR, name: '' };
    ls.set('ek_chat_last', JSON.stringify(cur));
    chan = { msgs: [], seen: {}, people: {} };
    if (!ls.get('ek_chat_near')) { ls.set('ek_chat_near', '1'); }
    mine[idFor(NEAR).pub] = NEAR;
    subInbox();
    pool.sub('geo', [], [{ kinds: [20000, 20001], '#g': [NEAR], since: C.now() - 21600 }], onGeo);
    if (meshOk()) { win.ekMesh.send({ t: 'kept' }); if (!quiet && !MS.want) { win.ekMesh.send({ t: 'on' }); } }
    presence();
    showChan(); renderRooms(); closeSide();
  }
  function onRoom(e) {
    if (!cur || !cur.room || e.kind !== 42) { return; }
    var rid = C.roomId(cur.room), hit = false;
    for (var i = 0; i < e.tags.length; i++) { if (e.tags[i][0] === 'e' && e.tags[i][1] === rid) { hit = true; } }
    if (!hit) { return; }
    var t = C.now();
    if (e.created_at > t + 300 || e.created_at < t - 86400) { return; }
    if (muted[e.pubkey]) { return; }
    chan.people[e.pubkey] = Math.max(chan.people[e.pubkey] || 0, e.created_at);
    if (e.created_at > t - 120 && !allow(e.pubkey)) { return; }   /* the day's history arrives at once; only live messages are rate-limited */
    var n = cleanNick(C.tag(e, 'n')) || 'anon';
    nicks[e.pubkey] = n;
    var text = cleanText(e.content, 2000);
    if (!text.trim()) { return; }
    addChan({ id: e.id, pub: e.pubkey, nick: n, text: text, at: e.created_at, tp: false, me: !!mine[e.pubkey] });
  }
  function renderRooms() {
    var box = $('ch-rooms'); if (!box) { return; } box.textContent = '';
    C.ROOMS.forEach(function (r) {
      var on = !!(view === 'chan' && cur && cur.room === r), b = el('button', 'ch-city ch-room' + (on ? ' on' : ''), T('r_' + r)); b.type = 'button';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', function () { joinRoom(r); });
      box.appendChild(b);
    });
  }
  /* ---------------- the analysis feed (public Nostr notes marked #entekhab) ---------------- */
  var F = { mode: 'all', notes: [], seen: {}, likes: {}, reps: {}, names: {}, follows: [], folOk: false, prof: false, repArm: '', keyArm: 0, xT: 0 };
  function openFeed() {
    if (!ls.get('ek_chat_feed')) { ls.set('ek_chat_feed', '1'); subInbox(); }
    var me = idFor('f:me'); mine[me.pub] = 'f:me';
    view = 'feed'; dmPeer = null; grpId = null; clearTimeout(presT);
    if (!F.folOk) {
      try { F.follows = (JSON.parse(ls.get('ek_chat_follows') || '[]') || []).filter(function (p) { return /^[0-9a-f]{64}$/.test(p); }); } catch (e) { }
      pool.sub('feedme', dmUrls(), [{ kinds: [3], authors: [me.pub], limit: 1 }], function (e) {
        if (e.kind !== 3 || e.pubkey !== me.pub || (F.folAt && F.folAt >= e.created_at)) { return; }
        F.folAt = e.created_at; F.follows = e.tags.filter(function (t) { return t[0] === 'p' && /^[0-9a-f]{64}$/.test(t[1]); }).map(function (t) { return t[1]; });
        ls.set('ek_chat_follows', JSON.stringify(F.follows)); schedule(renderList);
      }, function () { setTimeout(function () { F.folOk = true; }, 2500); });   /* a moment for the slower relays' newer list */
      setTimeout(function () { F.folOk = true; }, 8000);
    }
    feedSub(); head(); schedule(renderList); renderDms(); renderGroups(); renderRooms(); closeSide();
  }
  function feedSub() {
    F.notes = []; F.seen = {};
    var since = C.now() - 7 * 86400, f = F.mode === 'fol' ? (F.follows.length ? [{ kinds: [1], authors: F.follows.slice(0, 300), since: since, limit: 150 }] : null) : [{ kinds: [1], '#t': ['entekhab'], since: since, limit: 150 }];
    if (f) { pool.sub('feed', dmUrls(), f, onNote); } else { pool.unsub('feed'); }
  }
  function onNote(e) {
    if (view !== 'feed' || e.kind !== 1 || F.seen[e.id] || muted[e.pubkey]) { return; }
    var t = C.now(); if (e.created_at > t + 300 || e.created_at < t - 7 * 86400) { return; }
    var text = cleanText(e.content, 3000); if (!text.trim()) { return; }
    F.seen[e.id] = 1;
    F.notes.push({ id: e.id, pub: e.pubkey, text: text, at: e.created_at, e: e, me: !!mine[e.pubkey] });
    F.notes.sort(function (a, b) { return b.at - a.at; }); if (F.notes.length > 200) { F.notes.length = 200; }
    schedule(renderList); feedExtra();
  }
  /* likes, reposts and names for the notes on screen, asked again a moment after new notes arrive */
  function feedExtra() {
    clearTimeout(F.xT);
    F.xT = setTimeout(function () {
      var ids = F.notes.slice(0, 150).map(function (n) { return n.id; }), au = {}; F.notes.slice(0, 150).forEach(function (n) { au[n.pub] = 1; });
      if (!ids.length) { return; }
      pool.sub('feedx', dmUrls(), [{ kinds: [7, 6], '#e': ids, since: C.now() - 8 * 86400, limit: 1500 }], onReact);
      pool.sub('feedp', dmUrls(), [{ kinds: [0], authors: Object.keys(au).slice(0, 150), limit: 150 }], onProf);
    }, 700);
  }
  function onReact(e) {
    var id = null; for (var i = 0; i < e.tags.length; i++) { if (e.tags[i][0] === 'e' && /^[0-9a-f]{64}$/.test(e.tags[i][1])) { id = e.tags[i][1]; } }
    if (!id || !F.seen[id]) { return; }
    if (e.kind === 7 && e.content === '-') { return; }
    var box = e.kind === 7 ? F.likes : F.reps; (box[id] = box[id] || {})[e.pubkey] = 1;
    schedule(renderList);
  }
  function onProf(e) {
    if (e.kind !== 0) { return; } var j = null; try { j = JSON.parse(e.content); } catch (x) { return; }
    var n = j && cleanNick(String(j.display_name || j.name || '')); if (n) { F.names[e.pubkey] = n; nicks[e.pubkey] = nicks[e.pubkey] || n; schedule(renderList); }
  }
  function feedPost(text) {
    var me = idFor('f:me'), e = C.feedNote(text, me.sk), item = { id: e.id, pub: me.pub, text: cleanText(e.content, 3000), at: e.created_at, e: e, me: true, st: 0 };
    F.seen[e.id] = 1; F.notes.unshift(item); track(item, e, dmUrls());
    if (!F.prof && nick) { F.prof = true; pool.publish(C.feedProfile(nick, me.sk), dmUrls()); }   /* the name other Nostr apps show */
  }
  function feedLike(n) {
    var me = idFor('f:me'), b = F.likes[n.id] = F.likes[n.id] || {}; if (b[me.pub]) { return; }
    b[me.pub] = 1; sendQ(C.feedLike(n.e, me.sk), dmUrls()); schedule(renderList);
  }
  function feedRepost(n) {
    var me = idFor('f:me'), b = F.reps[n.id] = F.reps[n.id] || {}; if (b[me.pub]) { return; }
    if (F.repArm !== n.id) { F.repArm = n.id; toast(T('f_rep_q')); setTimeout(function () { if (F.repArm === n.id) { F.repArm = ''; } }, 10000); return; }
    F.repArm = ''; b[me.pub] = 1; sendQ(C.feedRepost(n.e, me.sk, dmUrls()[0]), dmUrls()); toast(T('f_rep_ok')); schedule(renderList);
  }
  function feedFollow(pub) {
    if (!F.folOk) { toast(T('f_wait')); return; }
    var i = F.follows.indexOf(pub); if (i >= 0) { F.follows.splice(i, 1); } else { F.follows.push(pub); }
    ls.set('ek_chat_follows', JSON.stringify(F.follows));
    var me = idFor('f:me'), e = C.feedFollows(F.follows, me.sk); F.folAt = e.created_at; sendQ(e, dmUrls());
    schedule(renderList);
  }
  function copyText(t, ok) { try { navigator.clipboard.writeText(t).then(function () { toast(ok); }, function () { toast(t); }); } catch (x) { toast(t); } }
  function renderFeed(list) {
    var me = idFor('f:me'), bar = el('div', 'ch-fbar');
    [['all', 'f_all'], ['fol', 'f_fol']].forEach(function (m) {
      var b = el('button', 'ch-city ch-room' + (F.mode === m[0] ? ' on' : ''), T(m[1])); b.type = 'button'; b.setAttribute('aria-pressed', F.mode === m[0] ? 'true' : 'false');
      b.addEventListener('click', function () { if (F.mode !== m[0]) { F.mode = m[0]; feedSub(); schedule(renderList); } }); bar.appendChild(b);
    });
    var np = el('button', 'ch-city ch-fme', T('f_me')); np.type = 'button'; np.title = C.npub(me.pub);
    np.addEventListener('click', function () { copyText(C.npub(me.pub), T('f_copied')); }); bar.appendChild(np);
    var ks = el('button', 'ch-city ch-fme', '🔑 ' + T('f_key')); ks.type = 'button';
    ks.addEventListener('click', function () { if (Date.now() - F.keyArm > 8000) { F.keyArm = Date.now(); toast(T('f_key_q')); return; } F.keyArm = 0; copyText(C.nsec(me.sk), T('f_copied')); });
    bar.appendChild(ks); list.appendChild(bar);
    var notes = F.notes.filter(function (n) { return !muted[n.pub]; });
    if (!notes.length) { list.appendChild(el('p', 'ch-empty', T(F.mode === 'fol' ? 'f_empty_fol' : 'f_empty'))); return; }
    var frag = doc.createDocumentFragment();
    notes.forEach(function (n) {
      var row = el('article', 'ch-msg ch-note1' + (n.me ? ' me' : '')), top = el('div', 'ch-meta');
      var who = el('button', 'ch-who', n.me ? nick : (F.names[n.pub] || nicks[n.pub] || 'anon')); who.type = 'button'; who.setAttribute('translate', 'no'); who.dataset.pub = n.pub;
      who.appendChild(el('span', 'ch-tag', short(n.pub))); if (n.me) { who.disabled = true; } top.appendChild(who);
      top.appendChild(el('time', 'ch-time', (C.now() - n.at > 72000 ? dday(n.at) + ' ' : '') + hhmm(n.at)));
      if (n.me && n.st === 1) { top.appendChild(el('span', 'ch-ok', '✓')).title = T('sent'); }
      if (n.me && n.st === 3) { top.appendChild(el('span', 'ch-note', '⏳ ' + T('queued'))); }
      if (n.me && n.st === 4) { top.appendChild(el('span', 'ch-ok ch-okn', '📶')).title = T('near_ok'); }
      row.appendChild(top);
      var body = el('p', 'ch-text'); body.dir = 'auto';
      n.text.split(/((?:^|\s)#[\p{L}\p{M}\p{N}_\u200c]{2,30})/u).forEach(function (part, k) {   /* hashtags keep their # on the right side in right-to-left text */
        if (k % 2) { var sp = part.match(/^\s*/)[0]; if (sp) { body.appendChild(doc.createTextNode(sp)); } var h = el('bdi', 'ch-ht', part.slice(sp.length)); h.dir = 'ltr'; body.appendChild(h); }
        else if (part) { body.appendChild(doc.createTextNode(part)); }
      });
      row.appendChild(body);
      var acts = el('div', 'ch-facts'), lk = F.likes[n.id] || {}, rp = F.reps[n.id] || {}, nl = Object.keys(lk).length, nr = Object.keys(rp).length;
      var bl = el('button', 'ch-fa' + (lk[me.pub] ? ' on' : ''), '❤ ' + (nl ? num(nl) : '')); bl.type = 'button'; bl.setAttribute('aria-label', T('f_like')); bl.setAttribute('aria-pressed', lk[me.pub] ? 'true' : 'false');
      bl.addEventListener('click', function () { feedLike(n); }); acts.appendChild(bl);
      var br = el('button', 'ch-fa' + (rp[me.pub] ? ' on' : ''), '🔁 ' + (nr ? num(nr) : '')); br.type = 'button'; br.setAttribute('aria-label', T('f_rep')); br.setAttribute('aria-pressed', rp[me.pub] ? 'true' : 'false');
      br.addEventListener('click', function () { feedRepost(n); }); acts.appendChild(br);
      if (!n.me) {
        var fo = F.follows.indexOf(n.pub) >= 0, bf = el('button', 'ch-fa ch-ff' + (fo ? ' on' : ''), fo ? '✓ ' + T('f_unfol') : '+ ' + T('f_fol_b')); bf.type = 'button'; bf.setAttribute('aria-pressed', fo ? 'true' : 'false');
        bf.addEventListener('click', function () { feedFollow(n.pub); }); acts.appendChild(bf);
      }
      row.appendChild(acts); frag.appendChild(row);
    });
    list.appendChild(frag);
  }
  function dayKey(t) { var d = new Date(t * 1000); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); }
  function dayName(t) { var k = dayKey(t), n = C.now(); if (k === dayKey(n)) { return T('today'); } if (k === dayKey(n - 86400)) { return T('yday'); } return dday(t); }
  /* the avatar letters: a chosen name gives its first letter; an automatic anonNNNN name gives the two letters of its #tag */
  function initial(nk, pub) { var c = String(nk || '').trim(); if (!c || /^anon\d*$/i.test(c)) { return String(pub || '??').slice(-2).toUpperCase(); } return (Array.from(c)[0] || '?').toUpperCase(); }
  function dday(t) { try { return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(t * 1000)); } catch (e) { return ''; } }
  function addChan(m) {
    if (chan.seen[m.id]) { return; }
    chan.seen[m.id] = 1;
    var a = chan.msgs, i = a.length;
    while (i > 0 && a[i - 1].at > m.at) { i--; }
    a.splice(i, 0, m);
    if (a.length > KEEP) { a.splice(0, a.length - KEEP); }
    if (view === 'chan') { schedule(renderList); }
    if (!m.me) { bump(); }
  }
  var presT = 0;
  function presence() {
    clearTimeout(presT);
    if (!cur || cur.room) { return; }
    if (!doc.hidden) { var id = idFor(cur.gh); pool.publish(C.geoPresence(cur.gh, id.sk), geoUrls(cur.gh)); chan.people[id.pub] = C.now(); }
    presT = setTimeout(presence, 150000);
  }

  /* ---------------- private messages ---------------- */
  function subInbox() {
    var pubs = known.map(function (g) { var id = idFor(g); mine[id.pub] = g; return id.pub; });
    Object.keys(groups).forEach(function (a) { var id = idFor('g:' + a); mine[id.pub] = 'g:' + a; pubs.push(id.pub); });
    roomsUsed().forEach(function (r) { var id = idFor('r:' + r); mine[id.pub] = 'r:' + r; pubs.push(id.pub); });   /* private messages started from a room */
    if (ls.get('ek_chat_feed')) { var fid = idFor('f:me'); mine[fid.pub] = 'f:me'; pubs.push(fid.pub); }   /* and from the feed */
    if (ls.get('ek_chat_near')) { var nid = idFor(NEAR); mine[nid.pub] = NEAR; pubs.push(nid.pub); }   /* and from the nearby channel */
    if (meshOk()) { win.ekMesh.send({ t: 'me', p: pubs.slice(0, 64) }); }   /* public keys only: a private message to them while the app is closed shows a notice */
    if (!pubs.length) { return; }
    pool.sub('dm', dmUrls(), [{ kinds: [1059], '#p': pubs, since: C.now() - 3 * 24 * 3600, limit: 300 }], onWrap);
  }
  function onWrap(w) {
    var to = C.tag(w, 'p'), gh = mine[to];
    if (!gh) { return; }
    var m = C.dmOpen(w, idFor(gh).sk);
    if (!m) { return; }
    var meFrom = !!mine[m.from], peer = meFrom ? m.to : m.from;
    if (!peer || peer === m.from && meFrom && !m.to) { return; }
    if (muted[peer]) { return; }
    if (!meFrom && !isPart(m.text) && !allow(peer)) { return; }
    var mi = isMedia(m.text) ? mediaIn(m.text, m.from) : null;
    if (mi === 'part') { return; }
    if (isMedia(m.text) && !mi) { return; }
    var c = dms[peer] || (dms[peer] = { nick: nicks[peer] || 'anon', mine: meFrom ? mine[m.from] : gh, msgs: [], unread: 0, seen: {} });
    if (c.seen[m.id]) { return; }
    c.seen[m.id] = 1;
    var text = mi ? '' : cleanText(m.text, 4000);
    if (!mi && !text.trim()) { return; }
    var a = c.msgs, i = a.length, item = { id: m.id, pub: m.from, nick: meFrom ? nick : (nicks[peer] || c.nick), text: text, media: mi ? mi.media : null, at: m.at, me: meFrom };
    while (i > 0 && a[i - 1].at > m.at) { i--; }
    a.splice(i, 0, item);
    if (a.length > KEEP) { a.splice(0, a.length - KEEP); }
    if (!meFrom && !(view === 'dm' && dmPeer === peer && !doc.hidden)) { c.unread++; bump(); }
    if (view === 'dm' && dmPeer === peer) { schedule(renderList); }
    schedule(renderDms);
  }
  function openDm(peer, viaGh) {
    if (!/^[0-9a-f]{64}$/.test(peer) || mine[peer]) { return; }
    var c = dms[peer] || (dms[peer] = { nick: nicks[peer] || 'anon', mine: viaGh || (cur && cur.gh) || known[0], msgs: [], unread: 0, seen: {} });
    if (!c.mine) { return; }
    rememberId(c.mine);
    c.unread = 0;
    view = 'dm'; dmPeer = peer; grpId = null;
    head(); schedule(renderList); schedule(renderDms); schedule(renderGroups); closeSide();
    $('ch-in').focus({ preventScroll: true });
  }
  function showChan() { if (view === 'feed') { pool.unsub('feed'); pool.unsub('feedx'); pool.unsub('feedp'); } view = 'chan'; dmPeer = null; grpId = null; head(); schedule(renderList); schedule(renderDms); schedule(renderGroups); }

  /* ---------------- private groups ---------------- */
  var HIST = 7 * 24 * 3600;
  function subGroups() {
    var a = Object.keys(groups);
    if (!a.length) { pool.unsub('grp'); return; }
    /* the outer wrap's time is moved up to two days into the past, so look two days further back */
    pool.sub('grp', dmUrls(), [{ kinds: [1059], '#p': a, since: C.now() - HIST - 2 * 24 * 3600, limit: 500 }], onGrp);
  }
  function onGrp(w) {
    var g = groups[C.tag(w, 'p')];
    if (!g) { return; }
    var e = C.groupOpen(w, g);
    if (!e) { return; }
    var t = C.now();
    if (e.created_at > t + 300 || e.created_at < t - HIST) { return; }
    if (g.seen[e.id]) { return; }
    var me = e.pubkey === idFor('g:' + g.pub).pub;
    if (!me && muted[e.pubkey]) { return; }
    /* history arrives in a burst, so only fresh messages count against the writer's rate */
    if (!isPart(e.content) && !me && e.created_at > t - 60 && !allow(e.pubkey)) { return; }
    var mi = isMedia(e.content) ? mediaIn(e.content, e.pubkey) : null;
    if (mi === 'part') { g.seen[e.id] = 1; return; }
    if (isMedia(e.content) && !mi) { return; }
    var text = mi ? '' : cleanText(e.content, 4000);
    if (!mi && !text.trim()) { return; }
    g.seen[e.id] = 1;
    var n = cleanNick(C.tag(e, 'n')) || 'anon';
    if (!me) { nicks[e.pubkey] = n; }
    var a = g.msgs, i = a.length, item = { id: e.id, pub: e.pubkey, nick: me ? nick : n, text: text, media: mi ? mi.media : null, at: e.created_at, me: me };
    while (i > 0 && a[i - 1].at > e.created_at) { i--; }
    a.splice(i, 0, item);
    if (a.length > KEEP) { a.splice(0, a.length - KEEP); }
    if (!me && !(view === 'grp' && grpId === g.pub && !doc.hidden) && e.created_at > t - 120) { g.unread++; bump(); }
    if (view === 'grp' && grpId === g.pub) { schedule(renderList); }
    schedule(renderGroups);
  }
  function openGroup(a) {
    var g = groups[a]; if (!g) { return; }
    g.unread = 0; view = 'grp'; grpId = a; dmPeer = null;
    $('ch-ginv').hidden = true; leaveArm = 0;
    head(); schedule(renderList); schedule(renderGroups); schedule(renderDms); closeSide();
    $('ch-in').focus({ preventScroll: true });
  }
  function joinGroup(secret, name, pw, made) {
    var gk = C.groupKeys(secret);
    if (groups[gk.pub]) { toast(T('g_already')); openGroup(gk.pub); return; }
    if (Object.keys(groups).length >= GMAX) { toast(T('g_max')); return; }
    var g = addGroup(secret, name, pw);
    saveGroups(); subGroups(); subInbox();
    toast(T(made ? 'g_made' : 'g_joined', g.name));
    openGroup(g.pub);
    if (made) { showInvite(); }
  }
  function leaveGroup() {
    var g = groups[grpId]; if (!g) { return; }
    delete groups[grpId]; delete mine[idFor('g:' + g.pub).pub];
    saveGroups(); subGroups(); subInbox();
    toast(T('g_left', g.name)); showChan();
  }
  var leaveArm = 0;
  function showInvite() {
    var g = groups[grpId]; if (!g) { return; }
    $('ch-ginv-code').value = C.groupInvite(g.secret, g.name);
    $('ch-ginv').hidden = false;
  }
  function renderGroups() {
    var box = $('ch-grps'); box.textContent = '';
    var a = Object.keys(groups).sort(function (x, y) { return last(groups[y]) - last(groups[x]); });
    if (!a.length) { box.appendChild(el('p', 'ch-note', T('g_none'))); return; }
    a.forEach(function (k) {
      var g = groups[k], b = el('button', 'ch-dmrow' + (view === 'grp' && grpId === k ? ' on' : ''));
      b.type = 'button';
      var nm = el('bdi', 'ch-dmnick', '👥 ' + g.name); nm.setAttribute('translate', 'no'); b.appendChild(nm);
      if (g.unread) { b.appendChild(el('span', 'ch-badge', num(g.unread))).setAttribute('aria-label', T('unread', num(g.unread))); }
      var lm = g.msgs[g.msgs.length - 1];
      if (lm) { var pv = el('span', 'ch-dmpv', itemPreview(lm)); pv.dir = 'auto'; b.appendChild(pv); }
      b.addEventListener('click', function () { openGroup(k); });
      box.appendChild(b);
    });
  }
  function preview(t) { return t.replace(TOKEN_RE, '₿ ' + T('w_tok')).replace(GINV_RE, '👥 ' + T('g_inv')).slice(0, 60); }
  function inviteCard(code) {
    var p = C.groupParse(code), c = el('div', 'ch-tok ch-ginvc');
    if (!p) { return c; }
    var h = el('p', 'ch-tok-h'); h.appendChild(el('span', 'ch-tok-i', '👥')); h.appendChild(el('b', '', T('g_inv')));
    var nm = el('bdi', 'ch-tok-a', cleanNick(p.name).slice(0, 40)); nm.setAttribute('translate', 'no'); h.appendChild(nm);
    c.appendChild(h);
    if (groups[C.groupKeys(p.secret).pub]) { c.appendChild(el('small', 'ch-tok-ok', T('g_inv_in'))); }
    else {
      var b = el('button', 'ch-btn ch-pri', T('g_inv_join')); b.type = 'button';
      b.addEventListener('click', function () { joinGroup(p.secret, p.name, false, false); });
      c.appendChild(b);
    }
    return c;
  }

  /* ---------------- photos, files and voice clips (private conversations and groups only) ----------------
     A file travels inside the same end-to-end encrypted messages as text: one small "manifest" message
     ({k:'m', id, f: i|a|f, t: type, nm: name, sz: bytes, n: parts, h: sha256}) and then the bytes in parts of
     16 000 bytes ({k:'c', id, i, d: base64}). The reader puts the parts back together, checks the size and the
     SHA-256 against the manifest, and only then shows it. Nothing is uploaded anywhere else.
     Safety: a part is taken only from the writer who sent its manifest; pictures are redrawn in this browser
     (so their hidden location data is dropped) before sending; only ordinary picture and sound types are
     shown inside the page, every other file is a download with a plain type and a cleaned name. */
  var MPFX = 'ekm1:', CHUNK = 16000, MMAX = 200 * 1024, MPARTS = 16;
  var IMG_T = { 'image/webp': 1, 'image/jpeg': 1, 'image/png': 1, 'image/gif': 1 };
  var AUD_T = { 'audio/webm': 1, 'audio/ogg': 1, 'audio/mp4': 1, 'audio/mpeg': 1 };
  var media = {}, mediaOrder = [];
  function isMedia(t) { return typeof t === 'string' && t.slice(0, 5) === MPFX; }
  function isPart(t) { return isMedia(t) && t.slice(5, 14) === '{"k":"c",'; }
  function looseCount() { var n = 0; for (var k in media) { if (!media[k].meta) { n++; } } return n; }
  function mEntry(id, from) {
    var e = media[id];
    if (!e) {
      if (looseCount() > 24) { return null; }
      e = media[id] = { from: from, meta: null, parts: {}, got: 0, url: '', bad: false };
      mediaOrder.push(id);
      while (mediaOrder.length > 80) { var o = media[mediaOrder.shift()]; if (o && o.url) { try { URL.revokeObjectURL(o.url); } catch (x) { } } }
    }
    return e.from === from ? e : null;
  }
  function cleanName(s) { return Array.from(String(s || '').replace(BAD, '').replace(/[\\/:*?"<>|\n\t]/g, '_').trim()).slice(0, 80).join('') || 'file'; }
  /* -> {media: id} for a manifest, 'part' for a part, null for anything broken */
  function mediaIn(text, from) {
    var o; try { o = JSON.parse(text.slice(5)); } catch (x) { return null; }
    if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !/^[0-9a-f]{16}$/.test(o.id)) { return null; }
    var e = mEntry(o.id, from); if (!e) { return null; }
    if (o.k === 'm') {
      var n = o.n, sz = o.sz;
      if (e.meta || (o.f !== 'i' && o.f !== 'a' && o.f !== 'f') || typeof o.t !== 'string' || o.t.length > 80 || !/^[0-9a-f]{64}$/.test(o.h)) { return e.meta ? { media: o.id } : null; }
      if ((n | 0) !== n || n < 1 || n > MPARTS || (sz | 0) !== sz || sz < 1 || sz > MMAX || Math.ceil(sz / CHUNK) !== n) { return null; }
      var t = o.t.toLowerCase().split(';')[0].trim();
      e.meta = { f: o.f === 'i' && !IMG_T[t] ? 'f' : o.f === 'a' && !AUD_T[t] ? 'f' : o.f, t: t, nm: cleanName(o.nm), sz: sz, n: n, h: o.h, dur: typeof o.dur === 'number' && o.dur > 0 && o.dur < 600 ? Math.round(o.dur) : 0 };
      assemble(o.id);
      return { media: o.id };
    }
    if (o.k === 'c') {
      if (e.url || e.bad) { return 'part'; }
      if ((o.i | 0) !== o.i || o.i < 0 || o.i >= MPARTS || typeof o.d !== 'string' || o.d.length > 22000 || e.parts[o.i] !== undefined) { return 'part'; }
      e.parts[o.i] = o.d; e.got++;
      assemble(o.id);
      return 'part';
    }
    return null;
  }
  function assemble(id) {
    var e = media[id];
    if (!e || !e.meta || e.url || e.bad || e.got < e.meta.n) { return; }
    try {
      var bufs = [], len = 0;
      for (var i = 0; i < e.meta.n; i++) { var b = b64dec(e.parts[i]); bufs.push(b); len += b.length; }
      var all = new Uint8Array(len), p = 0; bufs.forEach(function (b) { all.set(b, p); p += b.length; });
      if (len !== e.meta.sz || C.hex(win.EKN.sha256(all)) !== e.meta.h) { e.bad = true; schedule(renderList); return; }
      var type = e.meta.f === 'i' || e.meta.f === 'a' ? e.meta.t : 'application/octet-stream';
      e.url = URL.createObjectURL(new Blob([all], { type: type }));
      e.parts = {};
    } catch (x) { e.bad = true; }
    schedule(renderList);
  }
  function b64enc(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) { s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); } return btoa(s); }
  function b64dec(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) { u[i] = b.charCodeAt(i); } return u; }
  function fmtSize(n) { return n < 1024 ? num(n) + ' B' : num(Math.round(n / 102.4) / 10) + ' KB'; }
  function mediaLabel(f) { return f === 'i' ? '📷 ' + T('m_photo') : f === 'a' ? '🎤 ' + T('m_voice') : '📎 ' + T('m_file'); }
  function mediaCard(id, me) {
    var e = media[id], c = el('div', 'ch-media');
    if (!e || !e.meta) { c.appendChild(el('span', 'ch-note', T('m_wait'))); return c; }
    var m = e.meta;
    if (e.bad) { c.appendChild(el('span', 'ch-bad', T('m_bad'))); return c; }
    if (!e.url) { c.appendChild(el('span', 'ch-note', me && !e.got ? mediaLabel(m.f) + ' · ' + T('m_sent') : mediaLabel(m.f) + ' · ' + T('m_getting', num(e.got), num(m.n)))); return c; }
    if (m.f === 'i') {
      var a = el('a', 'ch-mimg'); a.href = e.url; a.target = '_blank'; a.rel = 'noopener';
      var im = el('img'); im.src = e.url; im.alt = T('m_photo'); im.loading = 'lazy'; a.appendChild(im); c.appendChild(a);
    } else if (m.f === 'a') {
      var au = el('audio'); au.controls = true; au.preload = 'metadata'; au.src = e.url; c.appendChild(au);
      if (m.dur) { c.appendChild(el('small', 'ch-note', '🎤 ' + num(m.dur) + ' ' + T('m_sec'))); }
    } else {
      var d = el('a', 'ch-mfile'); d.href = e.url; d.download = m.nm;
      d.appendChild(el('span', 'ch-tok-i', '📎')); var nm = el('bdi', '', m.nm); nm.dir = 'auto'; d.appendChild(nm); d.appendChild(el('small', '', fmtSize(m.sz)));
      c.appendChild(d);
      if (!me) { c.appendChild(el('small', 'ch-note', T('m_warn'))); }
    }
    return c;
  }
  function itemPreview(m) { return m.media && media[m.media] && media[m.media].meta ? mediaLabel(media[m.media].meta.f) : preview(m.text); }
  /* sending: the manifest goes like any message (with a copy for my other sessions); the parts go to the reader only */
  function newMid() { return C.hex(win.EKN.randomBytes(8)); }
  function sendMedia(bytes, f, type, name, dur) {
    if (view !== 'dm' && view !== 'grp') { return; }
    if (bytes.length > MMAX) { toast(T('m_big', fmtSize(MMAX))); return; }
    if (!canSend()) { toast(T('slow')); return; }
    var id = newMid(), n = Math.ceil(bytes.length / CHUNK), from;
    var man = MPFX + JSON.stringify({ k: 'm', id: id, f: f, t: type, nm: name, sz: bytes.length, n: n, h: C.hex(win.EKN.sha256(bytes)), dur: dur || 0 });
    var dest = view === 'dm' ? { dm: dmPeer } : { grp: grpId }, item;
    if (dest.dm) {
      var c = dms[dest.dm], id1 = idFor(c.mine), r = C.dmWraps(man, id1.sk, dest.dm); from = id1.pub;
      item = { id: r.rumor.id, pub: id1.pub, nick: nick, text: '', media: id, at: r.rumor.created_at, me: true, st: 0 };
      c.seen[item.id] = 1; c.msgs.push(item); track(item, r.wraps[0], dmUrls()); pool.publish(r.wraps[1], dmUrls());
    } else {
      var g = groups[dest.grp], gm = idFor('g:' + g.pub), gw = C.groupWrap(man, g.pub, gm.sk, nick); from = gm.pub;
      item = { id: gw.inner.id, pub: gm.pub, nick: nick, text: '', media: id, at: gw.inner.created_at, me: true, st: 0 };
      g.seen[item.id] = 1; g.msgs.push(item); track(item, gw.wrap, dmUrls());
    }
    var e = mEntry(id, from);
    e.meta = { f: f, t: type, nm: name, sz: bytes.length, n: n, h: '', dur: dur || 0 };
    e.url = URL.createObjectURL(new Blob([bytes], { type: f === 'f' ? 'application/octet-stream' : type }));
    schedule(renderList); schedule(renderDms); schedule(renderGroups);
    /* every part is sealed and put in the waiting list at once, so what was sent survives a closed page or a lost
       connection and goes out later (the user's own sends come first); then the parts leave a little apart */
    var urls = dmUrls(), parts = [];
    for (var i = 0; i < n; i++) {
      var part = MPFX + JSON.stringify({ k: 'c', id: id, i: i, d: b64enc(bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) });
      parts.push(dest.dm ? C.dmWraps(part, idFor(dms[dest.dm].mine).sk, dest.dm).wraps[0] : C.groupWrap(part, groups[dest.grp].pub, idFor('g:' + groups[dest.grp].pub).sk, nick).wrap);
    }
    parts.forEach(function (w) { if (!obxQueued(w.id)) { outbox.push({ e: w, u: urls.slice(0, 12), t: Date.now() }); } });
    if (outbox.length > 100) { outbox.splice(0, outbox.length - 100); }
    obxSave();
    parts.forEach(function (w, i) {
      setTimeout(function () { pool.publish(w, urls, function (u, ok) { if (ok) { obxDone(w.id, u); } }); }, 300 + i * 250);
    });
  }
  /* pictures: redrawn and shrunk here (which also drops their hidden location data) */
  function shrinkImage(file) {
    return win.createImageBitmap(file).then(function (bm) {
      var side = 1280, q = 0.82;
      function round() {
        var s = Math.min(1, side / Math.max(bm.width, bm.height)), w = Math.max(1, Math.round(bm.width * s)), h = Math.max(1, Math.round(bm.height * s));
        var cv = doc.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(bm, 0, 0, w, h);
        return new Promise(function (res) { cv.toBlob(res, 'image/webp', q); }).then(function (b) {
          if (!b) { throw new Error('img'); }
          if (b.size <= MMAX - 4096 || side < 360) { return b; }
          if (q > 0.5) { q -= 0.12; } else { side = Math.round(side * 0.8); }
          return round();
        });
      }
      return round();
    });
  }
  function pickFile(file) {
    if (!file) { return; }
    var isImg = /^image\/(png|jpe?g|webp|gif|heic|heif|bmp|avif)$/i.test(file.type) && file.type !== 'image/gif';
    if (isImg) {
      toast(T('m_prep'));
      shrinkImage(file).then(function (b) { return b.arrayBuffer().then(function (ab) { sendMedia(new Uint8Array(ab), 'i', b.type || 'image/webp', 'photo', 0); }); }, function () { toast(T('m_imgfail')); });
      return;
    }
    if (file.size > MMAX) { toast(T('m_big', fmtSize(MMAX))); return; }
    var ft = (file.type || '').toLowerCase();
    file.arrayBuffer().then(function (ab) { sendMedia(new Uint8Array(ab), ft === 'image/gif' ? 'i' : AUD_T[ft] ? 'a' : 'f', file.type === 'image/gif' ? 'image/gif' : (file.type || 'application/octet-stream').slice(0, 80), cleanName(file.name), 0); });
  }
  /* voice: hold the microphone button to record (60 s at most), let go to send, slide off to cancel */
  var rec = null;
  function recType() {
    var a = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    for (var i = 0; i < a.length; i++) { try { if (win.MediaRecorder && MediaRecorder.isTypeSupported(a[i])) { return a[i]; } } catch (x) { } }
    return '';
  }
  function recStart() {
    if (rec || (view !== 'dm' && view !== 'grp')) { return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !win.MediaRecorder) { toast(T('m_nomic')); return; }
    rec = { chunks: [], t0: 0, cancel: false, mr: null, stream: null, timer: 0 };
    var r = rec;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (st) {
      r.stream = st;
      if (rec !== r) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      var type = recType(), opt = { audioBitsPerSecond: 16000 }; if (type) { opt.mimeType = type; }
      var mr = r.mr = new MediaRecorder(st, opt);
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) { r.chunks.push(ev.data); } };
      mr.onstop = function () {
        st.getTracks().forEach(function (t) { t.stop(); });
        var dur = (Date.now() - r.t0) / 1000;
        if (r.cancel || dur < 0.7) { return; }
        var b = new Blob(r.chunks, { type: (mr.mimeType || type || 'audio/webm').split(';')[0] });
        b.arrayBuffer().then(function (ab) { sendMedia(new Uint8Array(ab), 'a', b.type, 'voice', dur); });
      };
      r.t0 = Date.now(); mr.start(500);
      $('ch-mic').classList.add('rec'); $('ch-rec').hidden = false;
      var tick = function () { if (rec !== r) { return; } var s = Math.floor((Date.now() - r.t0) / 1000); $('ch-rec').textContent = '● ' + num(s) + ' / ' + num(60) + ' ' + T('m_sec'); if (s >= 60) { recStop(false); return; } r.timer = setTimeout(tick, 250); };
      tick();
    }, function () { rec = null; toast(T('m_nomic')); });
  }
  function recStop(cancel) {
    var r = rec; if (!r) { return; }
    rec = null; r.cancel = cancel; clearTimeout(r.timer);
    $('ch-mic').classList.remove('rec'); $('ch-rec').hidden = true;
    if (r.mr && r.mr.state !== 'inactive') { r.mr.stop(); } else { r.cancel = true; if (r.stream) { r.stream.getTracks().forEach(function (t) { t.stop(); }); } }
    if (cancel) { toast(T('m_cancel')); }
  }

  /* ---------------- sending ---------------- */
  function send() {
    var box = $('ch-in'), raw = box.value, text = cleanText(raw, 100000).trim();
    if (!text) { return; }
    var lim = TOKEN_RE.test(text) ? 1900 : MAXLEN; TOKEN_RE.lastIndex = 0;
    if (Array.from(text).length > lim) { toast(T('toolong', num(lim))); return; }
    if (view === 'chan' && !cur) { toast(T('pick')); return; }
    if (view === 'chan' && GINV_RE.test(text)) { GINV_RE.lastIndex = 0; toast(T('g_inv_pub')); return; }
    GINV_RE.lastIndex = 0;
    if (!canSend()) { toast(T('slow')); return; }
    box.value = ''; grow(); counter();
    var item;
    if (view === 'feed') { feedPost(text); schedule(renderList); return; }
    if (view === 'dm') {
      var c = dms[dmPeer], id = idFor(c.mine), r = C.dmWraps(text, id.sk, dmPeer);
      item = { id: r.rumor.id, pub: id.pub, nick: nick, text: text, at: r.rumor.created_at, me: true, st: 0 };
      c.seen[item.id] = 1; c.msgs.push(item);
      track(item, r.wraps[0], dmUrls());
      sendQ(r.wraps[1], dmUrls());
    } else if (view === 'grp') {
      var g = groups[grpId], gm = idFor('g:' + g.pub), gw = C.groupWrap(text, g.pub, gm.sk, nick);
      item = { id: gw.inner.id, pub: gm.pub, nick: nick, text: text, at: gw.inner.created_at, me: true, st: 0 };
      g.seen[item.id] = 1; g.msgs.push(item);
      track(item, gw.wrap, dmUrls());
      schedule(renderGroups);
    } else {
      var me = idFor(cur.gh), e = cur.room ? C.roomMessage(text, cur.room, me.sk, nick) : C.geoMessage(text, cur.gh, me.sk, nick, cur.tp);
      item = { id: e.id, pub: me.pub, nick: nick, text: text, at: e.created_at, tp: cur.tp, me: true, st: 0 };
      chan.seen[e.id] = 1; chan.msgs.push(item); chan.people[me.pub] = e.created_at;
      track(item, e, cur.room ? dmUrls() : geoUrls(cur.gh));
    }
    schedule(renderList);
  }
  /* what you send is kept in this browser until a relay accepts it (the outbox), so a message written without internet,
     or a page closed before it went out, is sent as soon as the connection is back. It comes before anything else:
     the site's own saved pages may be cleared to make room, the outbox never is. Private and group messages wait up
     to a day (after that the reader's inbox window no longer covers them), public channel messages 15 minutes. */
  var OBX = 'ek_chat_outbox', outbox = [], pend = {};
  function obxKeep(o) { return o && o.e && typeof o.e.id === 'string' && /^[0-9a-f]{64}$/.test(o.e.id) && Array.isArray(o.u) && Date.now() - o.t < (o.e.kind === 20000 ? 9e5 : 864e5); }
  try { outbox = (JSON.parse(ls.get(OBX) || '[]') || []).filter(obxKeep).slice(-100); } catch (e) { outbox = []; }
  /* if this browser's storage is full (many photos waiting), the typed messages are still kept: big parts are left out of
     the saved copy and stay in memory until they go */
  function obxSave() {
    if (!outbox.length) { ls.del(OBX); return; }
    if (ls.set(OBX, JSON.stringify(outbox))) { return; }
    ls.set(OBX, JSON.stringify(outbox.filter(function (o) { return o.e.content.length < 8000; })));
  }
  function obxDone(id, u) {
    /* the phones around took it: shown as "reached nearby", but it stays in the outbox until a relay has it too
       (a message only for the nearby channel has no relay, so the phones around are where it is going) */
    if (u === 'mesh:') {
      for (var i = 0; i < outbox.length; i++) {
        if (outbox[i].e.id === id && outbox[i].u.length) { var pi = pend[id]; if (pi && pi.st !== 1 && pi.st !== 4) { pi.st = 4; schedule(renderList); } return; }
      }
    }
    var n = outbox.length; outbox = outbox.filter(function (o) { return o.e.id !== id; }); if (outbox.length !== n) { obxSave(); }
    var it = pend[id]; if (it) { delete pend[id]; if (it.st !== 1) { it.st = 1; schedule(renderList); } }
  }
  function obxQueued(id) { for (var i = 0; i < outbox.length; i++) { if (outbox[i].e.id === id) { return true; } } return false; }
  function sendQ(e, urls) {
    if (!obxQueued(e.id)) { outbox.push({ e: e, u: urls.slice(0, 12), t: Date.now() }); if (outbox.length > 100) { outbox.shift(); } obxSave(); }
    pool.publish(e, urls, function (u, ok) { if (ok) { obxDone(e.id, u); } });
  }
  /* relays drop a public channel message (a short-lived kind) that is more than a minute old, so one that waited is
     signed again with the time it really goes out; private and group messages are kept by relays and go as they are */
  function tagOf(e, k) { for (var i = 0; i < e.tags.length; i++) { if (e.tags[i][0] === k) { return e.tags[i][1]; } } return null; }
  function obxFresh(o) {
    var e = o.e; if (e.kind !== 20000 || Date.now() / 1000 - e.created_at < 20) { return; }
    var gh = tagOf(e, 'g'); if (!gh || !/^[0-9a-z]{1,12}$/.test(gh)) { return; }
    var me = idFor(gh); if (me.pub !== e.pubkey) { return; }
    var n = C.geoMessage(e.content, gh, me.sk, tagOf(e, 'n'), tagOf(e, 't') === 'teleport');
    var it = pend[e.id]; if (it) { delete pend[e.id]; pend[n.id] = it; it.id = n.id; it.at = n.created_at; }
    if (chan && chan.seen) { chan.seen[n.id] = 1; }
    o.e = n;
  }
  function obxFlush() {
    outbox = outbox.filter(obxKeep); outbox.forEach(obxFresh); obxSave();
    outbox.slice().forEach(function (o) { var id = o.e.id; pool.publish(o.e, o.u, function (u, ok) { if (ok) { obxDone(id, u); } }); });
  }
  function track(item, e, urls) {
    pend[e.id] = item;
    sendQ(e, urls);
    if (navigator.onLine === false) { item.st = 3; }
    setTimeout(function () { if (item.st !== 1 && item.st !== 4) { item.st = obxQueued(e.id) ? 3 : 2; schedule(renderList); } }, 12000);
  }
  win.addEventListener('online', function () { pool.kick(); obxFlush(); schedule(statusLine); });
  /* anything still waiting is offered again every 45 seconds while online (a relay that answered late, a slow start) */
  setInterval(function () { if (outbox.length && navigator.onLine !== false) { obxFlush(); } }, 45000);
  win.addEventListener('offline', function () { schedule(statusLine); });

  /* ---------------- rendering ---------------- */
  function head() {
    var title = $('ch-title'), sub = $('ch-sub');
    title.textContent = ''; sub.textContent = '';
    /* what is open, for the round icon beside the title on wide screens */
    $('ch-app').setAttribute('data-v', view === 'chan' ? (cur ? (cur.room ? 'room' : cur.near ? 'near' : 'chan') : 'none') : view);
    $('ch-back').hidden = view === 'chan';
    $('ch-gbar').hidden = view !== 'grp';
    $('ch-att').hidden = $('ch-mic').hidden = view === 'chan';
    $('ch-pay').hidden = view !== 'dm' && view !== 'grp';
    if (view === 'chan') { recStop(true); }
    if (view !== 'grp') { $('ch-ginv').hidden = true; }
    $('ch-levels').hidden = view !== 'chan' || !cur;
    if (view === 'feed') {
      title.appendChild(el('span', 'ch-tlab', '📰'));
      title.appendChild(el('bdi', 'ch-tnick', T('feed')));
      sub.appendChild(el('span', 'ch-far', T('feed_note')));
      $('ch-in').placeholder = T('feed_ph');
    } else if (view === 'dm') {
      var c = dms[dmPeer];
      title.appendChild(el('span', 'ch-tlab', T('dm_with')));
      var nm = el('bdi', 'ch-tnick', (nicks[dmPeer] || c.nick) + short(dmPeer)); nm.setAttribute('translate', 'no');
      title.appendChild(nm);
      $('ch-in').placeholder = T('placeholder_dm');
    } else if (view === 'grp') {
      var g = groups[grpId];
      title.appendChild(el('span', 'ch-tlab', T('g_label')));
      var gn = el('bdi', 'ch-tnick', g.name); gn.setAttribute('translate', 'no'); title.appendChild(gn);
      sub.appendChild(el('span', 'ch-far', '🔒' + (g.pw ? ' ' + T('g_pw') : '')));
      $('ch-in').placeholder = T('g_ph');
    } else if (cur && cur.room) {
      title.appendChild(el('span', 'ch-tlab', T('room')));
      var rn = el('bdi', 'ch-tnick', T('r_' + cur.room)); title.appendChild(rn);
      sub.appendChild(el('span', 'ch-far', T('r_note')));
      $('ch-in').placeholder = T('r_ph');
      $('ch-levels').textContent = '';
    } else if (cur && cur.near) {
      title.appendChild(el('span', 'ch-tlab', T('near')));
      sub.appendChild(el('span', 'ch-far', T('near_note')));
      $('ch-in').placeholder = T('placeholder');
      $('ch-levels').textContent = '';
    } else if (cur) {
      var lev = levelOf(cur.gh.length);
      title.appendChild(el('span', 'ch-tlab', cur.name || T(lev)));
      var code = el('bdi', 'ch-tcode', '#' + cur.gh); code.setAttribute('translate', 'no'); code.dir = 'ltr';
      title.appendChild(code);
      if (cur.tp) { sub.appendChild(el('span', 'ch-far', T('from_far'))); }
      $('ch-in').placeholder = T('placeholder');
      levels();
    } else {
      title.appendChild(el('span', 'ch-tlab', T('pick')));
      $('ch-in').placeholder = T('placeholder');
    }
    $('ch-in').disabled = view === 'chan' && !cur;
    $('ch-send').disabled = view === 'chan' && !cur;
    statusLine();
  }
  /* what the nearby channel needs before it can work, in plain words, with the one button that fixes it */
  function nearCard() {
    var box = el('div', 'ch-near'), st = MS.st || {};
    box.appendChild(el('p', 'ch-near-why', T('near_why')));
    function btn(label, fn, pri) { var b = el('button', 'ch-btn' + (pri ? ' ch-pri' : ''), label); b.type = 'button'; b.addEventListener('click', fn); box.appendChild(b); return b; }
    if (!meshOk()) {
      box.appendChild(el('p', 'ch-near-st', T('near_app')));
      var a = el('a', 'ch-btn ch-pri', T('near_get')); a.href = '/app/'; box.appendChild(a);
      return box;
    }
    var line = '';
    if (st.hw === false) { line = T('near_nohw'); }
    else if (st.denied) { line = T('near_denied'); }
    else if (st.bt === false && st.perm) { line = T('near_btoff'); }
    else if (MS.run && st.loc === false) { line = T('near_loc'); }
    else if (MS.run && st.p) { line = T('near_fail'); }
    else if (MS.run) { line = MS.n ? T('near_some', num(MS.n)) : T('near_none'); }
    else if (MS.want) { line = T('near_wait'); }
    if (line) { box.appendChild(el('p', 'ch-near-st' + (MS.run && MS.n ? ' on' : ''), line)); }
    if (st.hw === false) { return box; }
    if (st.denied) { btn(T('near_set'), function () { win.ekMesh.send({ t: 'settings' }); }, true); }
    if (!MS.run) { btn(T('near_on'), function () { win.ekMesh.send({ t: 'on' }); }, !st.denied); }
    else { btn(T('near_stop'), function () { win.ekMesh.send({ t: 'off' }); }, false); }
    return box;
  }
  function levelOf(n) { for (var k in C.LEVELS) { if (C.LEVELS[k] === n) { return k; } } return 'block'; }
  function levels() {
    var box = $('ch-levels'); box.textContent = '';
    if (!cur || cur.near || cur.room) { return; }
    Object.keys(C.LEVELS).forEach(function (k) {
      var n = C.LEVELS[k];
      if (n > cur.base.length) { return; }
      var b = el('button', 'ch-lev' + (n === cur.gh.length ? ' on' : ''), T(k));
      b.type = 'button';
      b.setAttribute('aria-pressed', n === cur.gh.length ? 'true' : 'false');
      b.addEventListener('click', function () { if (n !== cur.gh.length) { join(cur.base.slice(0, n), cur.tp, cur.base, n === cur.base.length ? cur.name : ''); } });
      box.appendChild(b);
    });
  }
  function statusLine() {
    var s = pool.status(), st = $('ch-status');
    st.textContent = '';
    var dot = el('span', 'ch-dot' + (s.open ? ' on' : ''));
    st.appendChild(dot);
    st.appendChild(el('span', '', s.relays ? (s.open ? T('relays', num(s.open), num(s.relays)) : T('connecting')) : ''));
    if (view === 'chan' && cur) {
      var t = C.now(), n = 0;
      for (var p in chan.people) { if (t - chan.people[p] < 600) { n++; } }
      st.appendChild(el('span', 'ch-ppl', n === 1 ? T('people1') : T('people', num(n))));
    }
    if (meshOk()) { st.appendChild(el('span', 'ch-bt' + (MS.run ? ' on' : ''), MS.run ? T('near_n', num(MS.n)) : T('near_off'))); }
    var mc = Object.keys(muted).length;
    $('ch-mutes').textContent = mc ? T('muted_n', num(mc)) : '';
  }
  var stick = true;
  function renderList() {
    if (view === 'feed') { var fl = $('ch-list'), fy = fl.scrollTop; fl.textContent = ''; fl.classList.remove('ch-avs'); renderFeed(fl); fl.scrollTop = fy; return; }
    var list = $('ch-list'), msgs = view === 'dm' ? (dms[dmPeer] ? dms[dmPeer].msgs : []) : view === 'grp' ? (groups[grpId] ? groups[grpId].msgs : []) : chan.msgs;
    stick = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    var wasW = !!list.querySelector('.ch-welcome'), wy = list.scrollTop;
    list.textContent = '';
    if (!msgs.length) {
      if (!(view === 'chan' && cur && cur.near)) { list.appendChild(el('p', 'ch-empty', view === 'dm' ? T('dm_empty') : view === 'grp' ? T('g_empty') : cur ? T(cur.room ? 'r_empty' : 'empty') : '')); }
      if (view === 'chan' && !cur) {
        var w = $('ch-welcome-t').content.cloneNode(true), ws = w.querySelectorAll('[data-lang]');
        for (var i = 0; i < ws.length; i++) { ws[i].hidden = ws[i].getAttribute('data-lang') !== lang; }
        list.appendChild(w); wireWelcome(list); list.scrollTop = wasW ? wy : 0; return;   /* the welcome reads from its top */
      }
    }
    if (view === 'chan' && cur && cur.near && (!meshRun() || !msgs.length)) { list.insertBefore(nearCard(), list.firstChild); }
    var frag = doc.createDocumentFragment(), prev = null, avs = view !== 'dm';
    list.classList.toggle('ch-avs', avs);
    msgs.forEach(function (m) {
      /* a day line where the day changes; a run of messages from one person within five minutes reads as one block */
      var dk = dayKey(m.at);
      if (!prev || dayKey(prev.at) !== dk) { frag.appendChild(el('div', 'ch-day', dayName(m.at))).setAttribute('role', 'separator'); prev = null; }
      var cont = !!(prev && prev.pub === m.pub && !!prev.me === !!m.me && m.at - prev.at < 300);
      prev = m;
      var row = el('div', 'ch-msg' + (m.me ? ' me' : '') + (cont ? ' cont' : ''));
      if (avs && !m.me) { var hu = parseInt(String(m.pub || '0').slice(0, 6), 16) % 360 || 0; row.style.setProperty('--hu', hu); if (!cont) { var av = el('span', 'ch-av', initial(m.nick, m.pub)); av.setAttribute('aria-hidden', 'true'); row.appendChild(av); } }
      var top = el('div', 'ch-meta');
      var who = el('button', 'ch-who', m.me ? nick : m.nick);
      who.type = 'button'; who.setAttribute('translate', 'no'); who.dataset.pub = m.pub;
      who.appendChild(el('span', 'ch-tag', short(m.pub)));
      if (m.me) { who.disabled = true; }
      top.appendChild(who);
      if (m.tp) { top.appendChild(el('span', 'ch-far', T('from_far'))); }
      top.appendChild(el('time', 'ch-time', hhmm(m.at)));
      if (m.me && m.st === 1) { top.appendChild(el('span', 'ch-ok', '✓')).title = T('sent'); }
      if (m.me && m.st === 2) { top.appendChild(el('span', 'ch-bad', T('failed'))); }
      if (m.me && m.st === 3) { top.appendChild(el('span', 'ch-note', '⏳ ' + T('queued'))); }
      if (m.me && m.st === 4) { top.appendChild(el('span', 'ch-ok ch-okn', '📶')).title = T('near_ok'); }
      row.appendChild(top);
      var toks = m.text.match(TOKEN_RE), invs = m.text.match(GINV_RE), rest = m.text;
      if (toks) { rest = rest.replace(TOKEN_RE, ''); } if (invs) { rest = rest.replace(GINV_RE, ''); } rest = rest.trim();
      if (rest) { var body = el('p', 'ch-text', rest); body.dir = 'auto'; row.appendChild(body); }
      if (toks) { toks.slice(0, 3).forEach(function (tk) { row.appendChild(tokenCard(tk, m.me)); }); }
      if (invs && view !== 'chan') { invs.slice(0, 2).forEach(function (iv) { row.appendChild(inviteCard(iv)); }); }
      if (m.media) { row.appendChild(mediaCard(m.media, m.me)); }
      frag.appendChild(row);
    });
    list.appendChild(frag);
    if (stick) { list.scrollTop = list.scrollHeight; }
  }
  function renderDms() {
    var box = $('ch-dms'); box.textContent = '';
    var peers = Object.keys(dms).filter(function (p) { return !muted[p]; }).sort(function (a, b) { return last(dms[b]) - last(dms[a]); });
    if (!peers.length) { box.appendChild(el('p', 'ch-note', T('no_dm'))); return; }
    peers.forEach(function (p) {
      var c = dms[p], b = el('button', 'ch-dmrow' + (view === 'dm' && dmPeer === p ? ' on' : ''));
      b.type = 'button';
      var nm = el('bdi', 'ch-dmnick', (nicks[p] || c.nick) + short(p)); nm.setAttribute('translate', 'no');
      b.appendChild(nm);
      if (c.unread) { b.appendChild(el('span', 'ch-badge', num(c.unread))).setAttribute('aria-label', T('unread', num(c.unread))); }
      var lm = c.msgs[c.msgs.length - 1];
      if (lm) { var pv = el('span', 'ch-dmpv', itemPreview(lm)); pv.dir = 'auto'; b.appendChild(pv); }
      b.addEventListener('click', function () { openDm(p); });
      box.appendChild(b);
    });
  }
  function last(c) { return c.msgs.length ? c.msgs[c.msgs.length - 1].at : 0; }
  function bump() {
    if (!doc.hidden) { return; }
    hiddenNew++;
    doc.title = '(' + num(hiddenNew) + ') ' + baseTitle;
  }
  var baseTitle = doc.title;
  doc.addEventListener('visibilitychange', function () {
    if (!doc.hidden) { hiddenNew = 0; doc.title = baseTitle; if (view === 'dm' && dms[dmPeer]) { dms[dmPeer].unread = 0; schedule(renderDms); } if (view === 'grp' && groups[grpId]) { groups[grpId].unread = 0; schedule(renderGroups); } presence(); }
  });

  /* ---------------- the name menu ---------------- */
  var menuFor = null;
  function openMenu(btn) {
    var pub = btn.dataset.pub, menu = $('ch-menu');
    if (!/^[0-9a-f]{64}$/.test(pub) || mine[pub]) { return; }
    menuFor = pub;
    $('ch-m-name').textContent = (nicks[pub] || btn.firstChild.textContent) + short(pub);
    $('ch-m-mute').textContent = muted[pub] ? T('unmute') : T('mute');
    $('ch-m-dm').textContent = T('dm');
    $('ch-m-at').textContent = T('mention');
    $('ch-m-at').hidden = view === 'dm';
    menu.hidden = false;
    var r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    var x = Math.max(8, Math.min(win.innerWidth - w - 8, (de.dir === 'rtl' ? r.right - w : r.left)));
    var y = r.bottom + 6 + h > win.innerHeight ? r.top - h - 6 : r.bottom + 6;
    menu.style.left = x + 'px'; menu.style.top = Math.max(8, y) + 'px';
    $('ch-m-dm').focus({ preventScroll: true });
  }
  function closeMenu() { $('ch-menu').hidden = true; menuFor = null; }

  /* ---------------- side panel (channels and conversations) ---------------- */
  function openSide() { app.classList.add('side-open'); $('ch-side-btn').setAttribute('aria-expanded', 'true'); }
  function closeSide() { app.classList.remove('side-open'); $('ch-side-btn').setAttribute('aria-expanded', 'false'); }
  function cityName(c) { return lang === 'fa' ? c.fa : lang === 'ckb' ? c.ckb : c.en; }
  function renderCities() {
    var box = $('ch-cities'); box.textContent = '';
    (CFG.cities || []).forEach(function (c) {
      var b = el('button', 'ch-city', cityName(c)); b.type = 'button';
      b.addEventListener('click', function () { var base = C.ghEncode(c.lat, c.lon, 5); join(base, true, base, cityName(c)); });
      box.appendChild(b);
    });
  }
  function locate() {
    var st = $('ch-locst');
    if (!navigator.geolocation) { st.textContent = T('loc_fail'); return; }
    st.textContent = T('locating');
    navigator.geolocation.getCurrentPosition(function (p) {
      var base = C.ghEncode(p.coords.latitude, p.coords.longitude, 7);   // about 150 m; the coordinates go no further
      st.textContent = '';
      join(base.slice(0, 5), false, base, T('here'));
    }, function (err) { st.textContent = err && err.code === 1 ? T('loc_denied') : T('loc_fail'); }, { enableHighAccuracy: false, maximumAge: 600000, timeout: 20000 });
  }
  function wireWelcome(root) {
    var a = root.querySelector('[data-act="locate"]'); if (a) { a.addEventListener('click', locate); }
    var b = root.querySelector('[data-act="cities"]'); if (b) { b.addEventListener('click', function () { openSide(); $('ch-cities').scrollIntoView({ block: 'nearest' }); }); }
    var r = root.querySelector('[data-act="rooms"]'); if (r) { r.addEventListener('click', function () { openSide(); $('ch-rooms').scrollIntoView({ block: 'nearest' }); }); }
    var fb = root.querySelector('[data-act="feed"]'); if (fb) { fb.addEventListener('click', openFeed); }
    var g = root.querySelector('[data-act="help"]'); if (g) { g.addEventListener('click', openHelp); }
    var nb = root.querySelector('[data-act="near"]'); if (nb) { nb.addEventListener('click', function () { joinNear(false); }); }
  }

  /* ---------------- the guide (Help button, welcome screen, first-visit tip) ---------------- */
  var helpFrom = null;
  /* the guide opened at one of its topics (the wallet's "what does this mean?", the address /chat/#wallet) */
  function guideAt(id) {
    openHelp(); var g = $('ch-g-' + id); if (!g) { return; }
    Array.prototype.forEach.call($('ch-help').querySelectorAll('details.ch-g'), function (d) { d.open = d === g; });
    g.scrollIntoView({ block: 'start' }); var s = g.querySelector('summary'); if (s) { s.focus({ preventScroll: true }); }
  }
  function openHelp() {
    var h = $('ch-help'); if (!h.hidden) { return; }
    helpFrom = doc.activeElement; closeMenu(); closeSide();
    h.hidden = false; doc.body.classList.add('ch-noscroll');
    ls.set('ek_chat_help', '1'); $('ch-tip').hidden = true;
    $('ch-help-x').focus({ preventScroll: true });
  }
  function closeHelp() {
    var h = $('ch-help'); if (h.hidden) { return; }
    h.hidden = true; doc.body.classList.remove('ch-noscroll');
    if (helpFrom && helpFrom.focus && doc.contains(helpFrom)) { helpFrom.focus({ preventScroll: true }); }
  }

  /* ---------------- composer ---------------- */
  function grow() { var b = $('ch-in'); b.style.height = 'auto'; b.style.height = Math.min(160, b.scrollHeight) + 'px'; }
  function counter() {
    var n = Array.from($('ch-in').value).length, c = $('ch-count');
    c.textContent = n > MAXLEN - 200 ? num(MAXLEN - n) : '';
    c.classList.toggle('over', n > MAXLEN);
  }

  /* ---------------- the optional ecash wallet (assets/chat/wallet.js + cashu.js, loaded on first use) ---------------- */
  var wState = 0, wWait = [];
  function loadWallet(cb) {
    if (win.EKWALLET) { if (cb) { cb(); } return; }
    if (cb) { wWait.push(cb); }
    if (wState) { return; } wState = 1;
    var A = []; try { A = JSON.parse(($('ch-wassets') || {}).textContent || '[]'); } catch (e) { A = []; }
    A.forEach(function (a) {
      if (!a || a.t !== 'js' || typeof a.u !== 'string' || a.u.charAt(0) !== '/' || a.u.charAt(1) === '/' || typeof a.i !== 'string') { return; }
      var n = doc.createElement('script'); n.src = a.u; n.async = false; n.integrity = a.i;
      n.onerror = function () { wState = 0; toast(T('w_fail')); }; doc.head.appendChild(n);
    });
  }
  function tokenCard(tk, me) {
    if (win.EKWALLET) { return win.EKWALLET.card(tk, me); }
    loadWallet();
    var c = el('div', 'ch-tok'), h = el('p', 'ch-tok-h'); h.appendChild(el('span', 'ch-tok-i', '₿')); h.appendChild(el('b', '', T('w_tok'))); c.appendChild(h);
    return c;
  }
  win.EKCHAT = {
    lang: function () { return lang; }, num: num, toast: toast, clean: function (s, n) { return cleanNick(String(s || '')).slice(0, n || 60); },
    inDm: function () { return view === 'dm' || view === 'grp'; },
    insert: function (t) { var b = $('ch-in'); b.value = (b.value ? b.value.replace(/\s+$/, '') + ' ' : '') + t; grow(); counter(); b.focus({ preventScroll: true }); },
    refresh: function () { schedule(renderList); }, guide: guideAt,
    ready: function () { var w = wWait; wWait = []; w.forEach(function (f) { try { f(); } catch (e) { } }); schedule(renderList); }
  };
  $('ch-wguide-btn').addEventListener('click', function () { guideAt('wallet'); });
  $('ch-wallet-btn').addEventListener('click', function () { closeSide(); loadWallet(function () { win.EKWALLET.open(); }); });

  function relabel() {
    head(); renderList(); renderDms(); renderGroups(); renderCities(); renderRooms();
    $('ch-nick').value = nick;
    $('ch-gnew-n').placeholder = T('g_name_ph'); $('ch-gnew-p').placeholder = T('g_pw_ph');
    $('ch-gjoin-n').placeholder = T('g_code_ph'); $('ch-gjoin-p').placeholder = T('g_pw2_ph');
    $('ch-att').setAttribute('aria-label', T('m_att')); $('ch-att').title = T('m_att'); $('ch-mic').setAttribute('aria-label', T('m_mic')); $('ch-mic').title = T('m_mic'); $('ch-pay').setAttribute('aria-label', T('w_pay')); $('ch-pay').title = T('w_pay');
  }

  /* ---------------- wiring ---------------- */
  $('ch-form').addEventListener('submit', function (e) { e.preventDefault(); send(); });
  $('ch-in').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  $('ch-in').addEventListener('input', function () { grow(); counter(); });
  $('ch-feed-btn').addEventListener('click', openFeed);
  $('ch-list').addEventListener('click', function (e) { var b = e.target.closest('.ch-who'); if (b && !b.disabled) { e.stopPropagation(); openMenu(b); } });
  doc.addEventListener('click', function (e) { if (!$('ch-menu').hidden && !e.target.closest('#ch-menu')) { closeMenu(); } });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('ch-help').hidden) { closeHelp(); return; } closeMenu(); closeSide(); } });
  $('ch-help-btn').addEventListener('click', openHelp);
  $('ch-help-x').addEventListener('click', closeHelp);
  $('ch-help-ok').addEventListener('click', closeHelp);
  $('ch-help').addEventListener('click', function (e) {
    if (e.target === this) { closeHelp(); return; }
    var b = e.target.closest && e.target.closest('[data-gact]'); if (!b) { return; }
    var a = b.getAttribute('data-gact'); closeHelp();
    if (a === 'wallet') { loadWallet(function () { win.EKWALLET.open(); }); } else if (a === 'near') { joinNear(false); }
  });
  wireWelcome($('ch-tip'));
  $('ch-tip-x').addEventListener('click', function () { $('ch-tip').hidden = true; ls.set('ek_chat_help', '1'); });
  $('ch-m-dm').addEventListener('click', function () { var p = menuFor; closeMenu(); openDm(p, view === 'grp' && grpId ? 'g:' + grpId : view === 'feed' ? 'f:me' : undefined); });
  $('ch-m-at').addEventListener('click', function () {
    var p = menuFor; closeMenu();
    var b = $('ch-in'); b.value = (b.value ? b.value + ' ' : '') + '@' + (nicks[p] || 'anon') + short(p) + ' '; b.focus({ preventScroll: true }); grow(); counter();
  });
  $('ch-m-mute').addEventListener('click', function () {
    var p = menuFor; closeMenu();
    if (muted[p]) { delete muted[p]; } else { muted[p] = 1; chan.msgs = chan.msgs.filter(function (m) { return m.pub !== p; }); Object.keys(groups).forEach(function (k) { groups[k].msgs = groups[k].msgs.filter(function (m) { return m.pub !== p; }); }); if (dmPeer === p) { showChan(); } }
    ls.set('ek_chat_muted', JSON.stringify(Object.keys(muted).slice(0, 500)));
    schedule(renderList); schedule(renderDms); statusLine();
  });
  $('ch-unmute').addEventListener('click', function () { muted = {}; ls.del('ek_chat_muted'); statusLine(); });
  $('ch-back').addEventListener('click', showChan);
  $('ch-side-btn').addEventListener('click', function () { if (app.classList.contains('side-open')) { closeSide(); } else { openSide(); } });
  $('ch-side-close').addEventListener('click', closeSide);
  $('ch-scrim').addEventListener('click', closeSide);
  $('ch-locate').addEventListener('click', locate);
  $('ch-code-f').addEventListener('submit', function (e) {
    e.preventDefault();
    var g = $('ch-code').value.trim().toLowerCase().replace(/^#/, '');
    if (!C.ghValid(g) || g.length > 8) { toast(T('bad_code')); return; }
    $('ch-code').value = '';
    join(g, true, g, '');
  });
  $('ch-nick-f').addEventListener('submit', function (e) {
    e.preventDefault();
    var n = cleanNick($('ch-nick').value);
    if (!n) { $('ch-nick').value = nick; return; }
    nick = n; ls.set('ek_chat_nick', n); $('ch-nick').value = n;
    toast(T('nick_set', n)); schedule(renderList);
  });
  $('ch-wipe').addEventListener('click', function () {
    if (!win.confirm(T('wipe_q'))) { return; }
    ['ek_chat_seed', 'ek_chat_nick', 'ek_chat_muted', 'ek_chat_ids', 'ek_chat_last', 'ek_chat_help', 'ek_chat_groups', 'ek_chat_outbox'].forEach(ls.del); outbox = [];
    pool.close();
    toast(T('wiped'));
    setTimeout(function () { win.location.reload(); }, 600);
  });
  /* photos, files, voice */
  /* money in a private message: the wallet opens on its sending page, and puts the token in this message */
  $('ch-pay').addEventListener('click', function () { loadWallet(function () { win.EKWALLET.open(win.EKWALLET.on() ? 'send' : ''); }); });
  $('ch-att').addEventListener('click', function () { $('ch-file').value = ''; $('ch-file').click(); });
  $('ch-file').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; pickFile(f); });
  var mic = $('ch-mic'), micDown = false;
  mic.addEventListener('pointerdown', function (e) { e.preventDefault(); micDown = true; try { mic.setPointerCapture(e.pointerId); } catch (x) { } recStart(); });
  mic.addEventListener('pointerup', function (e) {
    if (!micDown) { return; } micDown = false;
    var r = mic.getBoundingClientRect(), off = e.clientX < r.left - 30 || e.clientX > r.right + 30 || e.clientY < r.top - 60 || e.clientY > r.bottom + 30;
    recStop(off);
  });
  mic.addEventListener('pointercancel', function () { if (micDown) { micDown = false; recStop(true); } });
  mic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  mic.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (rec) { recStop(false); } else { recStart(); } } });

  /* groups: make, join, invite, leave */
  var gBusy = false;
  $('ch-gnew-f').addEventListener('submit', function (e) {
    e.preventDefault();
    if (gBusy) { return; }
    var name = cleanNick($('ch-gnew-n').value).slice(0, 40), pass = $('ch-gnew-p').value;
    if (!name) { toast(T('g_name_need')); return; }
    if (pass && pass.length < 8) { toast(T('g_pw_short')); return; }
    if (!pass) { $('ch-gnew-n').value = ''; joinGroup(C.newSecret(), name, false, true); return; }
    gBusy = true; toast(T('g_wait'));
    C.groupFromPassword(name, pass).then(function (k) { gBusy = false; $('ch-gnew-n').value = ''; $('ch-gnew-p').value = ''; joinGroup(k, name, true, true); }, function () { gBusy = false; toast(T('loc_fail')); });
  });
  $('ch-gjoin-f').addEventListener('submit', function (e) {
    e.preventDefault();
    if (gBusy) { return; }
    var v = $('ch-gjoin-n').value.trim(), pass = $('ch-gjoin-p').value, inv = C.groupParse(v.replace(/\s+/g, ''));
    if (inv) { $('ch-gjoin-n').value = ''; joinGroup(inv.secret, inv.name, false, false); return; }
    var name = cleanNick(v).slice(0, 40);
    if (!name || !pass) { toast(T('g_join_need')); return; }
    if (pass.length < 8) { toast(T('g_pw_short')); return; }
    gBusy = true; toast(T('g_wait'));
    C.groupFromPassword(name, pass).then(function (k) { gBusy = false; $('ch-gjoin-n').value = ''; $('ch-gjoin-p').value = ''; joinGroup(k, name, true, false); }, function () { gBusy = false; toast(T('loc_fail')); });
  });
  $('ch-g-inv').addEventListener('click', function () { if ($('ch-ginv').hidden) { showInvite(); } else { $('ch-ginv').hidden = true; } });
  $('ch-ginv-copy').addEventListener('click', function () {
    var box = $('ch-ginv-code'), v = box.value;
    function fallback() { box.focus(); box.select(); try { if (doc.execCommand('copy')) { toast(T('g_copied')); return; } } catch (x) { } toast(T('g_copy_fail')); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(v).then(function () { toast(T('g_copied')); }, fallback); } else { fallback(); }
  });
  $('ch-g-leave').addEventListener('click', function () {
    var b = this;
    if (leaveArm && Date.now() - leaveArm < 8000) { leaveArm = 0; b.classList.remove('arm'); leaveGroup(); return; }
    leaveArm = Date.now(); b.classList.add('arm'); toast(T('g_leave_q'));
    setTimeout(function () { b.classList.remove('arm'); }, 8000);
  });
  setInterval(function () { if (!doc.hidden) { statusLine(); } }, 30000);

  /* ---------------- start ---------------- */
  win.ekMesh.on(meshMsg);
  var nbtn = $('ch-near-btn'); if (nbtn) { nbtn.addEventListener('click', function () { joinNear(false); }); }
  $('ch-nojs-t').hidden = true;
  app.hidden = false;
  if (!ls.get('ek_chat_help')) { $('ch-tip').hidden = false; }
  if (lang !== 'fa') { ap(lang); } else { relabel(); }
  /* something of the wallet still waits for the internet (a paid invoice, a kept token): let it finish by itself */
  try { var ws = JSON.parse(ls.get('ek_cashu_v1') || 'null'); if (ws && ws.on && ['pend', 'hold', 'work', 'quotes'].some(function (k) { return ws[k] && ws[k].length; })) { setTimeout(function () { loadWallet(); }, 4000); } } catch (e) { }
  if (!EMBED && /^#wallet$/i.test(win.location.hash || '')) { guideAt('wallet'); }
  loadRelays().then(function () {
    subInbox(); subGroups(); obxFlush();
    var lastC = null;
    try { lastC = JSON.parse(ls.get('ek_chat_last') || 'null'); } catch (e) { }
    var q = EMBED ? '' : (win.location.hash || '').replace(/^#/, '').toLowerCase();
    var qr = /^room-([a-z]{2,4})$/.exec(q);
    if (qr && C.ROOMS.indexOf(qr[1]) >= 0) { joinRoom(qr[1]); }
    else if (C.ghValid(q) && q.length <= 8) { join(q, true, q, ''); }
    else if (q === 'near') { joinNear(false); }
    else if (lastC && typeof lastC.room === 'string' && C.ROOMS.indexOf(lastC.room) >= 0) { joinRoom(lastC.room); }
    else if (lastC && lastC.near) { joinNear(true); }
    else if (lastC && C.ghValid(lastC.gh) && lastC.gh.length <= 8) {
      join(lastC.gh, lastC.tp, C.ghValid(lastC.base) ? lastC.base : lastC.gh, typeof lastC.name === 'string' ? cleanNick(lastC.name) : '');
    }
  });
})();
