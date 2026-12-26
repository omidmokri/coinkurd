/* Author: Omid Dabbaghchi Mokri.
   entekhab.net — Entekhab Chat: the optional ecash (Cashu) wallet. Loaded only when someone opens it or a message
   carries a token; the protocol is the cashu-ts library (assets/chat/cashu.js, MIT, global EKCASHU).

   Rules kept everywhere in this file:
   * the wallet lives only in this browser (localStorage "ek_cashu_v1"); entekhab.net never sees, holds or moves
     anyone's money or keys, and suggests no mint for real money: the reader types the mint address themselves. The one
     mint it offers is the Cashu project's public practice mint, whose tokens are worth nothing; they are marked as
     practice everywhere and never counted in the balance, so nobody can pass them off as money;
   * a mint address must be plain https with a real host name (no IP, no localhost, no user:password@);
   * nothing from a mint, a token or a message is put in as HTML: every text goes in through textContent;
   * spent proofs are taken out and new ones saved straight after each answer from the mint, and a token that was
     sent is kept in "sent" until the mint says it was redeemed, so it can be taken back while it is still unspent;
   * money does not get lost when the line drops halfway: every secret sent to a mint comes from this wallet's own
     seed and is written down (S.work) before the request leaves, so an answer that never arrived is asked for again
     (NUT-09 restore); a paid invoice, a payment still on its way and a token taken without internet each wait in their
     own list (quotes, hold, pend) and are settled when the internet is back;
   * a token taken without internet is shown as "kept, not confirmed" and is never counted as money until the mint
     has accepted it, because nobody can know offline whether it was already spent;
   * the reader is told plainly what ecash is and is not, before the wallet is switched on. */
(function () {
  'use strict';
  var win = window, doc = document, X = win.EKCASHU, H = win.EKCHAT;
  if (!X || !H) { return; }
  var KEY = 'ek_cashu_v1', UNIT = 'sat', MAXTOK = 1800;
  var PRACTICE = 'https://testnut.cashu.space', MINTLIST = 'https://cashumints.space';
  /* inside the Android and Windows apps a lightning: address is not handed to other apps, so that button stays hidden there */
  var INAPP = !!(win.chrome && win.chrome.webview) || /Entekhab(App|Win)\//.test(navigator.userAgent);

  var M = {
    title: ['کیف پول چت (Cashu)', 'جزدانی چات (Cashu)', 'Chat wallet (Cashu)'],
    intro_h: ['پیش از روشن کردن، این چهار نکته را بدانید', 'پێش هەڵکردن، ئەم چوار خاڵە بزانە', 'Four things to know before you switch it on'],
    w1: ['پول شما نزد «مینت» است. مینت یک شرکت یا شخص است که بیت‌کوین را نگه می‌دارد و به جایش توکن می‌دهد. اگر مینت بسته شود یا تقلب کند، توکن‌ها بی‌ارزش می‌شوند؛ پس فقط مبلغ کم نگه دارید.',
      'پارەکەت لای «مینت»ە. مینت کۆمپانیایەک یان کەسێکە کە بیتکۆینەکە هەڵدەگرێت و لە جیاتی تۆکن دەدات. ئەگەر مینت دابخرێت یان فێڵ بکات، تۆکنەکان بێنرخ دەبن؛ کەواتە تەنها بڕی کەم هەڵبگرە.',
      'Your money sits with a “mint”: a company or person that holds the bitcoin and gives you tokens for it. If the mint closes or cheats, the tokens are worthless, so keep only small amounts.'],
    w2: ['توکن مثل اسکناس است: هر کس متن آن را داشته باشد، می‌تواند خرجش کند. آن را در کانال عمومی نگذارید.',
      'تۆکن وەک پارەی کاغەزییە: هەر کەسێک دەقەکەی هەبێت دەتوانێت خەرجی بکات. لە کەناڵی گشتیدا دایمەنێ.',
      'A token is like a banknote: whoever has its text can spend it. Do not post it in a public channel.'],
    w3: ['کیف پول فقط در همین مرورگر است. اگر داده‌های مرورگر را پاک کنید، پول هم می‌رود؛ اول از بخش «پشتیبان» فایل پشتیبان بگیرید.',
      'جزدانەکە تەنها لەم وێبگەڕەدایە. ئەگەر داتای وێبگەڕەکە بسڕیتەوە، پارەکەش دەڕوات؛ سەرەتا لە بەشی «یەدەگ» فایلی یەدەگ وەربگرە.',
      'The wallet lives only in this browser. If you clear the browser’s data, the money goes too; first download a backup file under “Backup”.'],
    w4: ['سایت انتخاب پول شما را نگه نمی‌دارد، به آن دسترسی ندارد و نمی‌تواند برش گرداند. مینت را هم خودتان انتخاب می‌کنید.',
      'ماڵپەڕی ئینتیخاب پارەکەت هەڵناگرێت، دەستی پێی ناگات و ناتوانێت بیگەڕێنێتەوە. مینتیش خۆت هەڵیدەبژێریت.',
      'Entekhab does not hold your money, cannot reach it and cannot get it back for you. You also choose the mint yourself.'],
    guide: ['اینها یعنی چه؟ راهنمای ساده', 'ئەمانە واتای چین؟ ڕێنمایی سادە', 'What does this mean? Simple guide'],
    agree: ['فهمیدم، کیف پول را روشن کن', 'تێگەیشتم، جزدانەکە هەڵبکە', 'I understand, switch the wallet on'],
    bal: ['موجودی', 'باڵانس', 'Balance'], sat: ['{1} ساتوشی', '{1} ساتۆشی', '{1} sat'],
    tab_home: ['کیف', 'جزدان', 'Wallet'], tab_recv: ['دریافت', 'وەرگرتن', 'Receive'], tab_send: ['ارسال', 'ناردن', 'Send'], tab_bak: ['پشتیبان', 'یەدەگ', 'Backup'],
    mints: ['مینت‌های من (جایی که پول نگه داشته می‌شود)', 'مینتەکانم (ئەو شوێنەی پارەکە هەڵدەگیرێت)', 'My mints (where the money is held)'],
    no_mint: ['هنوز مینتی اضافه نکرده‌اید. تا مینت نداشته باشید نمی‌شود پول گرفت یا فرستاد.', 'هێشتا مینتێکت زیاد نەکردووە. تا مینتت نەبێت ناکرێت پارە وەربگریت یان بنێریت.', 'No mint yet. Without one you cannot receive or send money.'],
    no_real: ['برای این کار یک مینت با پول واقعی لازم است؛ در بخش «کیف» اضافه کنید. پول آزمایشی به لایتنینگ راه ندارد.', 'بۆ ئەمە مینتێک بە پارەی ڕاستەقینە پێویستە؛ لە بەشی «جزدان» زیادی بکە. پارەی تاقیکاری ناچێتە لایتنینگ.', 'This needs a mint with real money; add one under “Wallet”. Test money cannot go to Lightning.'],
    try_h: ['اول با پول آزمایشی تمرین کنید', 'سەرەتا بە پارەی تاقیکاری ڕابێ', 'Practise with test money first'],
    try_l: ['۱۰۰ ساتوشی آزمایشی می‌گیرید که هیچ ارزشی ندارد. با آن می‌توانید توکن بسازید، بفرستید و پس بگیرید. این مینت تمرینی را خود پروژهٔ Cashu گذاشته است.', '١٠٠ ساتۆشیی تاقیکاری وەردەگریت کە هیچ نرخێکی نییە. پێی دەتوانیت تۆکن دروست بکەیت، بینێریت و وەری بگریتەوە. ئەم مینتەی ڕاهێنان خودی پڕۆژەی Cashu دایناوە.', 'You get 100 test sat that are worth nothing. With them you can make a token, send it and take it back. This practice mint is run by the Cashu project itself.'],
    try_go: ['گرفتن ۱۰۰ ساتوشی آزمایشی', 'وەرگرتنی ١٠٠ ساتۆشیی تاقیکاری', 'Get 100 test sat'],
    try_ok: ['{1} آزمایشی رسید. حالا در بخش «ارسال» یک توکن بسازید.', '{1} تاقیکاری گەیشت. ئێستا لە بەشی «ناردن» تۆکنێک دروست بکە.', '{1} of test money arrived. Now make a token under “Send”.'],
    test: ['آزمایشی، بی‌ارزش', 'تاقیکاری، بێنرخ', 'test money, worth nothing'], bal_t: ['پول آزمایشی: {1}', 'پارەی تاقیکاری: {1}', 'Test money: {1}'],
    real_h: ['برای پول واقعی: افزودن مینت', 'بۆ پارەی ڕاستەقینە: زیادکردنی مینت', 'For real money: add a mint'],
    real_l: ['نشانی مینتی را بنویسید که گرداننده‌اش را می‌شناسید و به او اعتماد دارید. فهرست مینت‌ها با نظر کاربران:', 'ناونیشانی مینتێک بنووسە کە بەڕێوەبەرەکەی دەناسیت و متمانەت پێی هەیە. لیستی مینتەکان لەگەڵ ڕای بەکارهێنەران:', 'Type the address of a mint whose operator you know and trust. A list of mints with user reviews:'],
    real_w: ['این فهرست مال دیگران است. «آنلاین» بودن یک مینت یعنی روشن است، نه اینکه امن است؛ ما هیچ مینتی را پیشنهاد نمی‌کنیم.', 'ئەم لیستە هی کەسانی ترە. «ئۆنلاین»بوونی مینتێک واتە کار دەکات، نەک پارێزراوە؛ ئێمە هیچ مینتێک پێشنیار ناکەین.', 'That list is run by others. “Online” means a mint is running, not that it is safe; we recommend no mint.'],
    add_mint: ['افزودن مینت', 'زیادکردنی مینت', 'Add mint'], mint_ph: ['https://…', 'https://…', 'https://…'],
    bad_mint: ['نشانی مینت درست نیست (فقط https با نام دامنه).', 'ناونیشانی مینت دروست نییە (تەنها https بە ناوی دۆمەین).', 'That mint address is not valid (https with a domain name only).'],
    mint_fail: ['به این مینت وصل نشد.', 'نەتوانرا بە ئەم مینتە پەیوەست بیت.', 'Could not reach this mint.'],
    mint_added: ['مینت اضافه شد: {1}', 'مینت زیاد کرا: {1}', 'Mint added: {1}'],
    rm_mint: ['حذف', 'لابردن', 'Remove'], rm_mint_q: ['این مینت موجودی دارد. با حذفش، {1} از این کیف پاک می‌شود. مطمئنید؟', 'ئەم مینتە باڵانسی هەیە. بە لابردنی، {1} لەم جزدانە دەسڕێتەوە. دڵنیایت؟', 'This mint still holds {1}. Removing it deletes that from this wallet. Are you sure?'],
    pick_mint: ['مینت', 'مینت', 'Mint'], amount: ['مبلغ (ساتوشی)', 'بڕ (ساتۆشی)', 'Amount (sat)'],
    recv_tok: ['دریافت توکن', 'وەرگرتنی تۆکن', 'Receive a token'], tok_ph: ['متن توکن cashuA… یا cashuB… را اینجا بگذارید', 'دەقی تۆکنی cashuA… یان cashuB… لێرە دابنێ', 'Paste a cashuA… or cashuB… token here'],
    recv_go: ['دریافت', 'وەرگرتن', 'Receive'], got: ['{1} دریافت شد.', '{1} وەرگیرا.', 'Received {1}.'],
    bad_tok: ['این توکن خوانده نشد.', 'ئەم تۆکنە نەخوێندرایەوە.', 'This token could not be read.'],
    spent_tok: ['این توکن قبلاً خرج شده یا مینت آن را نپذیرفت.', 'ئەم تۆکنە پێشتر خەرج کراوە یان مینت ڕەتی کردەوە.', 'This token was already spent, or the mint refused it.'],
    unit_no: ['فقط توکن‌های ساتوشی پشتیبانی می‌شوند.', 'تەنها تۆکنی ساتۆشی پشتگیری دەکرێت.', 'Only sat tokens are supported.'],
    unknown_mint: ['این توکن از مینتی است که در فهرست شما نیست:\n{1}\nارزش توکن نزد همین مینت است. فقط اگر به آن اعتماد دارید دریافت کنید. ادامه؟',
      'ئەم تۆکنە لە مینتێکە کە لە لیستەکەتدا نییە:\n{1}\nنرخی تۆکنەکە لای ئەم مینتەیە. تەنها ئەگەر متمانەت پێی هەیە وەری بگرە. بەردەوام بیت؟',
      'This token is from a mint that is not in your list:\n{1}\nIts value sits with that mint. Receive it only if you trust it. Continue?'],
    ln_in: ['پول آوردن از کیف پول لایتنینگ', 'هێنانی پارە لە جزدانی لایتنینگ', 'Bring money in from a Lightning wallet'], ln_in_go: ['ساخت صورتحساب', 'دروستکردنی پسوڵە', 'Create invoice'],
    ln_in_l: ['مبلغ را بنویسید و صورتحساب بسازید، بعد آن را با کیف پول لایتنینگ خودتان (مثل Wallet of Satoshi) بپردازید.', 'بڕەکە بنووسە و پسوڵە دروست بکە، پاشان بە جزدانی لایتنینگی خۆت (وەک Wallet of Satoshi) بیدە.', 'Write the amount and create an invoice, then pay it from your own Lightning wallet (such as Wallet of Satoshi).'],
    ln_open: ['باز کردن در کیف پول لایتنینگ', 'کردنەوە لە جزدانی لایتنینگ', 'Open in a Lightning wallet'], qr_inv: ['کد QR صورتحساب', 'کۆدی QRی پسوڵە', 'Invoice QR code'], qr_tok: ['کد QR توکن', 'کۆدی QRی تۆکن', 'Token QR code'],
    kept: ['بدون اینترنت نگه داشته شد؛ هنوز تأیید نشده. وقتی اینترنت بیاید خودش از مینت گرفته می‌شود.', 'بێ ئینتەرنێت هەڵگیرا؛ هێشتا پشتڕاست نەکراوەتەوە. کە ئینتەرنێت هات خۆی لە مینت وەردەگیرێت.', 'Kept without internet; not confirmed yet. It is collected from the mint by itself when you are back online.'],
    kept_h: ['منتظر تأیید مینت', 'چاوەڕێی پشتڕاستکردنەوەی مینت', 'Waiting for the mint to confirm'],
    kept_l: ['این‌ها هنوز پول شما نیستند: ممکن است فرستنده همان توکن را قبلاً خرج کرده باشد. تا تأیید نشده، چیزی در برابرش ندهید مگر به فرستنده اعتماد داشته باشید.', 'ئەمانە هێشتا پارەی تۆ نین: لەوانەیە نێرەر هەمان تۆکنی پێشتر خەرج کردبێت. تا پشتڕاست نەکراوەتەوە، هیچ لە بەرامبەریدا مەدە مەگەر متمانەت بە نێرەر هەبێت.', 'These are not your money yet: the sender may already have spent the same token. Until it is confirmed, give nothing for it unless you trust the sender.'],
    kept_go: ['الان امتحان کن', 'ئێستا هەوڵ بدە', 'Try now'], kept_c: ['⏳ نگه داشته شد؛ هنوز تأیید نشده', '⏳ هەڵگیرا؛ هێشتا پشتڕاست نەکراوە', '⏳ Kept; not confirmed yet'],
    card_bad: ['✗ قبلاً خرج شده؛ ارزشی ندارد', '✗ پێشتر خەرج کراوە؛ هیچ نرخێکی نییە', '✗ Already spent; worth nothing'],
    refused: ['مینت این کار را نپذیرفت.', 'مینت ئەم کارەی قبووڵ نەکرد.', 'The mint did not accept this.'],
    off_send: ['مینت در دسترس نیست. بدون اینترنت می‌شود توکن {1} را از پول خُرد همین کیف ساخت. بسازم؟', 'مینت بەردەست نییە. بێ ئینتەرنێت دەکرێت تۆکنی {1} لە وردەپارەی هەر ئەم جزدانە دروست بکرێت. دروستی بکەم؟', 'The mint cannot be reached. Without internet a token of {1} can be made from this wallet’s small change. Make it?'],
    off_near: ['بدون اینترنت این مبلغ دقیق ساخته نمی‌شود، چون پول خُرد لازم در کیف نیست. نزدیک‌ترین مبلغ {1} است. همان را بسازم؟', 'بێ ئینتەرنێت ئەم بڕە بە تەواوی دروست ناکرێت، چونکە وردەپارەی پێویست لە جزداندا نییە. نزیکترین بڕ {1}ە. هەر ئەوە دروست بکەم؟', 'Without internet this exact amount cannot be made, because the wallet lacks the right small change. The nearest amount is {1}. Make that instead?'],
    off_none: ['بدون اینترنت از پول خُرد این کیف توکنی با این مبلغ یا کمتر ساخته نمی‌شود.', 'بێ ئینتەرنێت لە وردەپارەی ئەم جزدانە تۆکنێک بەم بڕە یان کەمتر دروست ناکرێت.', 'Without internet no token of this amount or less can be made from this wallet’s small change.'],
    fee_l: ['هر مینت می‌تواند برای جابه‌جایی کارمزد کوچکی بردارد؛ برای همین موجودی شما ممکن است یکی دو ساتوشی بیشتر از مبلغ توکن کم شود.', 'هەر مینتێک دەتوانێت بۆ گواستنەوە کرێیەکی بچووک وەربگرێت؛ بۆیە لەوانەیە باڵانسەکەت یەک دوو ساتۆشی زیاتر لە بڕی تۆکنەکە کەم بێتەوە.', 'A mint may take a small fee for moving money, so your balance can drop by a satoshi or two more than the amount of the token.'],
    send_l: ['قرار است جایی بدون اینترنت پول بدهید؟ توکن را از قبل، وقتی اینترنت دارید، همین‌جا بسازید. در فهرست پایین می‌ماند و با بلوتوث هم فرستاده می‌شود.', 'دەتەوێت لە شوێنێکی بێ ئینتەرنێت پارە بدەیت؟ تۆکنەکە پێشتر، کاتێک ئینتەرنێتت هەیە، هەر لێرە دروست بکە. لە لیستی خوارەوە دەمێنێتەوە و بە بلوتوسیش دەنێردرێت.', 'Paying somewhere without internet? Make the token here beforehand, while you are online. It stays in the list below and can be sent over Bluetooth too.'],
    ln_out_l: ['در کیف پول لایتنینگ خودتان «دریافت» را بزنید، مبلغ را بنویسید و صورتحساب lnbc… را اینجا بگذارید. نشانی لایتنینگ (مثل ایمیل) اینجا کار نمی‌کند.', 'لە جزدانی لایتنینگی خۆتدا «وەرگرتن» دابگرە، بڕەکە بنووسە و پسوڵەی lnbc… لێرە دابنێ. ناونیشانی لایتنینگ (وەک ئیمەیڵ) لێرە کار ناکات.', 'In your own Lightning wallet press “Receive”, write the amount and paste its lnbc… invoice here. A Lightning address (like an email) does not work here.'],
    pend_pay: ['پرداخت در راه است و هنوز نتیجه‌اش معلوم نیست. {1} کنار گذاشته شد؛ اگر پرداخت نشود خودش برمی‌گردد.', 'دانەکە لە ڕێگایە و هێشتا ئەنجامی دیار نییە. {1} خرایە لاوە؛ ئەگەر نەدرا خۆی دەگەڕێتەوە.', 'The payment is on its way and its result is not known yet. {1} is set aside; if it is not paid, it comes back by itself.'],
    hold_h: ['پرداخت‌های در راه', 'دانەکانی لە ڕێگادان', 'Payments on their way'], qr: ['کد QR', 'کۆدی QR', 'QR code'],
    ln_pay: ['این صورتحساب لایتنینگ را با هر کیف پول لایتنینگ بپردازید. پس از پرداخت، توکن‌ها خودکار ساخته می‌شوند.', 'ئەم پسوڵەی لایتنینگە بە هەر جزدانێکی لایتنینگ بدە. دوای دان، تۆکنەکان خۆکار دروست دەکرێن.', 'Pay this Lightning invoice with any Lightning wallet. Once paid, the tokens are made automatically.'],
    waiting: ['در انتظار پرداخت…', 'چاوەڕێی دان…', 'Waiting for payment…'], minted: ['{1} به کیف اضافه شد.', '{1} زیاد کرا بۆ جزدان.', '{1} added to the wallet.'],
    copy: ['کپی', 'کۆپی', 'Copy'], copied: ['کپی شد.', 'کۆپی کرا.', 'Copied.'],
    send_tok: ['ساخت توکن برای ارسال', 'دروستکردنی تۆکن بۆ ناردن', 'Make a token to send'], send_go: ['ساخت توکن', 'دروستکردنی تۆکن', 'Make token'],
    not_enough: ['موجودی این مینت کافی نیست.', 'باڵانسی ئەم مینتە بەس نییە.', 'Not enough balance at this mint.'],
    tok_ready: ['توکن آماده است. هر کس این متن را داشته باشد صاحب پول است؛ فقط برای گیرندهٔ مطمئن بفرستید (بهتر است در پیام خصوصی).', 'تۆکنەکە ئامادەیە. هەر کەسێک ئەم دەقەی هەبێت خاوەنی پارەکەیە؛ تەنها بۆ وەرگرێکی متمانەپێکراو بینێرە (باشترە لە نامەی تایبەت).', 'The token is ready. Whoever has this text owns the money; send it only to someone you trust (best in a private message).'],
    to_msg: ['گذاشتن در پیام', 'دانان لە نامە', 'Put in message'], to_msg_pub: ['شما در کانال عمومی هستید: هر کسی می‌تواند این توکن را بردارد. باز هم در پیام بگذارم؟', 'تۆ لە کەناڵی گشتیدایت: هەر کەسێک دەتوانێت ئەم تۆکنە هەڵبگرێت. هەر دایبنێم لە نامە؟', 'You are in a public channel: anyone can take this token. Put it in the message anyway?'],
    too_big: ['این توکن برای یک پیام بلند است؛ آن را کپی کنید یا مبلغ را در چند توکن بفرستید.', 'ئەم تۆکنە بۆ نامەیەک درێژە؛ کۆپی بکە یان بڕەکە لە چەند تۆکندا بنێرە.', 'This token is too long for one message; copy it, or send the amount as several tokens.'],
    ln_out: ['بیرون بردن پول به کیف پول لایتنینگ', 'دەرکردنی پارە بۆ جزدانی لایتنینگ', 'Take money out to a Lightning wallet'], inv_ph: ['صورتحساب lnbc… را بگذارید', 'پسوڵەی lnbc… دابنێ', 'Paste an lnbc… invoice'],
    quote_go: ['بررسی هزینه', 'پشکنینی تێچوو', 'Check the cost'], melt_q: ['پرداخت {1} + تا {2} کارمزد از مینت:\n{3}\nبپردازم؟', 'دانی {1} + تا {2} کرێ لە مینت:\n{3}\nبیدەم؟', 'Pay {1} + up to {2} fee from the mint:\n{3}\nGo ahead?'],
    paid: ['پرداخت شد.', 'درا.', 'Paid.'], pay_fail: ['پرداخت انجام نشد؛ چیزی از موجودی کم نشد یا برگشت داده شد.', 'دان سەرکەوتوو نەبوو؛ هیچ لە باڵانس کەم نەکرا یان گەڕێنرایەوە.', 'The payment did not go through; nothing was taken, or it was returned.'],
    sent_h: ['توکن‌های فرستاده‌شده', 'تۆکنە نێردراوەکان', 'Tokens sent'], none: ['چیزی نیست.', 'هیچ نییە.', 'Nothing yet.'],
    check: ['بررسی وضعیت', 'پشکنینی دۆخ', 'Check status'], reclaim: ['پس گرفتن', 'وەرگرتنەوە', 'Take back'],
    redeemed: ['گیرنده دریافت کرد', 'وەرگر وەریگرت', 'Received by them'], unspent: ['هنوز دریافت نشده', 'هێشتا وەرنەگیراوە', 'Not received yet'],
    reclaimed: ['{1} به کیف برگشت.', '{1} گەڕایەوە بۆ جزدان.', '{1} is back in the wallet.'],
    bak_t: ['پشتیبان گرفتن', 'پاشەکەوتی یەدەگ', 'Back up'], bak_l: ['فایل پشتیبان خودِ پول است: هر کس آن را داشته باشد می‌تواند خرجش کند. جای امن نگهش دارید.', 'فایلی یەدەگ خودی پارەکەیە: هەر کەسێک هەیبێت دەتوانێت خەرجی بکات. لە شوێنی ئارام هەڵیبگرە.', 'The backup file is the money itself: anyone who has it can spend it. Keep it somewhere safe.'],
    bak_go: ['دانلود فایل پشتیبان', 'داگرتنی فایلی یەدەگ', 'Download backup file'], res_go: ['بازگردانی از فایل', 'گەڕاندنەوە لە فایل', 'Restore from file'],
    restored: ['بازگردانی شد: {1}', 'گەڕێنرایەوە: {1}', 'Restored: {1}'], bad_file: ['این فایل پشتیبان کیف پول نیست.', 'ئەمە فایلی یەدەگی جزدان نییە.', 'This is not a wallet backup file.'],
    off: ['خاموش کردن و پاک کردن کیف پول', 'کوژاندنەوە و سڕینەوەی جزدان', 'Switch off and erase the wallet'],
    off_q: ['همهٔ توکن‌های این کیف ({1}) برای همیشه پاک می‌شوند، مگر فایل پشتیبان داشته باشید. برای ادامه عدد {2} را بنویسید.', 'هەموو تۆکنەکانی ئەم جزدانە ({1}) بۆ هەمیشە دەسڕێنەوە، مەگەر فایلی یەدەگت هەبێت. بۆ بەردەوامبوون ژمارەی {2} بنووسە.', 'All tokens in this wallet ({1}) are erased for good unless you have a backup file. Type {2} to continue.'],
    erased: ['کیف پول پاک شد.', 'جزدانەکە سڕایەوە.', 'The wallet was erased.'],
    card: ['پول (توکن Cashu)', 'پارە (تۆکنی Cashu)', 'Money (Cashu token)'], card_t: ['پول آزمایشی', 'پارەی تاقیکاری', 'Test money'], card_from: ['از مینت: {1}', 'لە مینت: {1}', 'From mint: {1}'],
    card_get: ['دریافت در کیف', 'وەرگرتن لە جزدان', 'Receive to wallet'], card_on: ['برای دریافت، اول کیف پول را روشن کنید.', 'بۆ وەرگرتن، سەرەتا جزدانەکە هەڵبکە.', 'Switch the wallet on first to receive it.'],
    card_mine: ['توکنی که خودتان فرستادید', 'ئەو تۆکنەی خۆت ناردت', 'A token you sent'], card_done: ['✓ دریافت شد', '✓ وەرگیرا', '✓ Received'],
    swept: ['بخشی از موجودی قبلاً جای دیگری خرج شده بود و از کیف برداشته شد؛ دوباره امتحان کنید.', 'بەشێک لە باڵانس پێشتر لە شوێنێکی تر خەرج کرابوو و لە جزدان لابرا؛ دووبارە هەوڵ بدە.', 'Part of the balance had already been spent elsewhere and was removed; try again.'],
    busy: ['صبر کنید…', 'چاوەڕێ بکە…', 'Please wait…'], net: ['مینت پاسخ نداد. اتصال را بررسی کنید و دوباره امتحان کنید.', 'مینت وەڵامی نەدایەوە. پەیوەندی بپشکنە و دووبارە هەوڵ بدە.', 'The mint did not answer. Check the connection and try again.'],
    close: ['بستن', 'داخستن', 'Close'], hist: ['تاریخچه', 'مێژوو', 'History'],
    h_in: ['دریافت', 'وەرگرتن', 'Received'], h_out: ['ارسال', 'ناردن', 'Sent'], h_lnin: ['واریز لایتنینگ', 'دانانی لایتنینگ', 'Lightning in'], h_lnout: ['پرداخت لایتنینگ', 'دانی لایتنینگ', 'Lightning out'], h_back: ['پس گرفته شد', 'وەرگیرایەوە', 'Taken back']
  };
  function L() { var l = H.lang(); return l === 'ckb' ? 1 : l === 'en' ? 2 : 0; }
  function T(k, a, b, c) { var m = M[k], s = m ? m[L()] : k; if (a !== undefined) { s = s.replace('{1}', a); } if (b !== undefined) { s = s.replace('{2}', b); } if (c !== undefined) { s = s.replace('{3}', c); } return s; }
  function sats(n) { return T('sat', H.num(n)); }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined && text !== null) { e.textContent = text; } return e; }
  function btn(cls, text, fn) { var b = el('button', 'ch-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (fn) { b.addEventListener('click', fn); } return b; }

  /* ---------------- store ---------------- */
  /* seed: this browser's own secret for the wallet (never leaves it, not even in a backup); ctr: how far it is used at
     each keyset; work: requests sent to a mint whose answer has not been saved yet; hold: money inside a Lightning
     payment whose result is not known; pend: tokens taken without internet; bad: tokens the mint said were spent */
  function blank() { return { on: false, mints: {}, sent: [], hist: [], quotes: [], got: [], bad: [], pend: [], hold: [], work: [], ctr: {}, seed: '' }; }
  function load() {
    var s = null; try { s = JSON.parse(win.localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') { return blank(); }
    var o = blank(); o.on = s.on === true;
    if (s.mints && typeof s.mints === 'object') { Object.keys(s.mints).forEach(function (u) { var m = mintUrl(u); if (m && Array.isArray(s.mints[u].proofs)) { o.mints[m] = { proofs: s.mints[u].proofs.filter(okProof), name: typeof s.mints[u].name === 'string' ? s.mints[u].name.slice(0, 60) : '' }; } }); }
    if (Array.isArray(s.sent)) { o.sent = s.sent.filter(function (x) { return x && typeof x.token === 'string' && mintUrl(x.mint); }).slice(-50); }
    if (Array.isArray(s.hist)) { o.hist = s.hist.filter(function (x) { return x && typeof x.k === 'string' && isFinite(x.a); }).slice(-100); }
    if (Array.isArray(s.got)) { o.got = s.got.filter(function (k) { return typeof k === 'string' && k.length < 100; }).slice(-200); }
    if (Array.isArray(s.bad)) { o.bad = s.bad.filter(function (k) { return typeof k === 'string' && k.length < 100; }).slice(-200); }
    if (Array.isArray(s.pend)) { o.pend = s.pend.filter(function (x) { return x && typeof x.token === 'string' && mintUrl(x.mint); }).slice(-50); }
    if (Array.isArray(s.hold)) { o.hold = s.hold.filter(function (x) { return x && mintUrl(x.mint) && Array.isArray(x.proofs); }).map(function (x) { x.proofs = x.proofs.filter(okProof); return x; }); }
    if (Array.isArray(s.work)) { o.work = s.work.filter(function (x) { return x && mintUrl(x.m) && typeof x.k === 'string' && x.c >= 0 && x.n > 0 && x.n < 1000; }); }
    if (s.ctr && typeof s.ctr === 'object') { Object.keys(s.ctr).forEach(function (k) { if (/^[0-9a-f]{8,80}$/i.test(k) && s.ctr[k] >= 0 && isFinite(s.ctr[k])) { o.ctr[k] = Math.floor(s.ctr[k]); } }); }
    if (typeof s.seed === 'string' && /^[0-9a-f]{64}$/.test(s.seed)) { o.seed = s.seed; }
    if (Array.isArray(s.quotes)) { o.quotes = s.quotes.filter(function (q) { return q && typeof q.quote === 'string' && mintUrl(q.mint) && isFinite(q.amount); }).slice(-10); }
    return o;
  }
  function okProof(p) { return p && typeof p.secret === 'string' && typeof p.C === 'string' && typeof p.id === 'string' && isFinite(+p.amount) && +p.amount > 0; }
  var S = load(), raw = null;
  function save() { try { raw = JSON.stringify(S); win.localStorage.setItem(KEY, raw); } catch (e) { } }
  /* the same wallet can be open in two tabs (/chat/ and «My space»): take what the other tab wrote before working on it */
  function sync() { var r = null; try { r = win.localStorage.getItem(KEY); } catch (e) { return; } if (r !== raw) { raw = r; S = load(); } }
  win.addEventListener('storage', function (e) { if (e.key === KEY) { sync(); if (box && !box.hidden && tab !== 'recv' && tab !== 'send') { draw(); } H.refresh(); } });
  function plain(p) { var o = { id: p.id, amount: Number(p.amount && p.amount.toString ? p.amount.toString() : p.amount), secret: p.secret, C: p.C }; if (p.dleq) { o.dleq = p.dleq; } if (p.witness) { o.witness = p.witness; } return o; }
  function tkey(tok) { return tok.length + ':' + tok.slice(-48); }
  function sum(ps) { return ps.reduce(function (a, p) { return a + (+p.amount || 0); }, 0); }
  /* practice money: any mint of the "testnut" kind; shown apart, never in the balance */
  function isTest(u) { return /^testnut\./.test(host(u)); }
  function total(test) { return Object.keys(S.mints).reduce(function (a, u) { return isTest(u) === !!test ? a + sum(S.mints[u].proofs) : a; }, 0); }
  function money(n, u) { return sats(n) + (isTest(u) ? ' (' + T('test') + ')' : ''); }
  function hist(k, a, mint) { S.hist.push({ k: k, a: a, m: mint, t: Date.now() }); S.hist = S.hist.slice(-100); }
  function addProofs(mint, ps) {
    if (!S.mints[mint]) { S.mints[mint] = { proofs: [], name: '' }; }
    var have = {}; S.mints[mint].proofs.forEach(function (p) { have[p.secret] = 1; });
    ps.map(plain).forEach(function (p) { if (okProof(p) && !have[p.secret]) { S.mints[mint].proofs.push(p); have[p.secret] = 1; } });
  }
  /* proofs this wallet still holds but the mint says were spent (another copy of a backup, an interrupted step) */
  function sweep(mint) {
    var ps = (S.mints[mint] || { proofs: [] }).proofs.slice(); if (!ps.length) { return Promise.resolve(0); }
    return wal(mint).then(function (w) { return w.checkProofsStates(ps); }).then(function (st) {
      var bad = ps.filter(function (p, i) { return st[i] && st[i].state === 'SPENT'; });
      if (bad.length) { dropProofs(mint, bad); save(); } return sum(bad);
    });
  }
  function dropProofs(mint, ps) { var gone = {}; ps.forEach(function (p) { gone[p.secret] = 1; }); S.mints[mint].proofs = S.mints[mint].proofs.filter(function (p) { return !gone[p.secret]; }); }

  /* ---------------- mints ---------------- */
  function mintUrl(u) {
    if (typeof u !== 'string') { return null; }
    u = u.trim(); if (!/^https?:\/\//i.test(u)) { u = 'https://' + u; }
    var x; try { x = new URL(u); } catch (e) { return null; }
    var h = x.hostname.toLowerCase();
    if (x.protocol !== 'https:' || x.username || x.password || x.search || x.hash || h.indexOf('.') < 0 || /^[\d.]+$/.test(h) || h.indexOf(':') >= 0 ||
        /(^|\.)(localhost|local|internal|lan|onion)$/.test(h) || !/^[a-z0-9.-]{1,253}$/.test(h)) { return null; }
    var path = x.pathname.replace(/\/+$/, '');
    if (!/^[A-Za-z0-9._~\/-]{0,80}$/.test(path)) { return null; }
    return 'https://' + h + (x.port ? ':' + x.port : '') + path;
  }
  function host(u) { try { return new URL(u).host; } catch (e) { return u; } }
  /* ---------------- working with a mint, one step at a time ----------------
     lock(): one operation at a time over all tabs, so two of them never spend the same proofs or use the same secret.
     run(): every secret sent out is written down first (S.work); when the answer is saved, or the mint clearly refused,
     it is crossed off. What stays in the list was sent without an answer: recover() asks the mint for it again. */
  var wallets = {}, op = null, chain = Promise.resolve();
  function lock(fn) {
    function go() { sync(); return fn(); }
    if (navigator.locks && navigator.locks.request) { return navigator.locks.request('ek_cashu', go); }
    var p = chain.then(go, go); chain = p.catch(function () { }); return p;
  }
  function seed() {
    if (!S.seed) { var b = new Uint8Array(32); win.crypto.getRandomValues(b); S.seed = Array.from(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); save(); }
    return new Uint8Array(S.seed.match(/../g).map(function (h) { return parseInt(h, 16); }));
  }
  function source(mint) {
    return {
      reserve: function (k, n) {
        var c = S.ctr[k] || 0; if (!(n > 0)) { return Promise.resolve({ start: c, count: 0 }); }
        S.ctr[k] = c + n; S.work.push({ m: mint, k: k, c: c, n: n, t: Date.now(), o: op ? op.id : '', g: op ? op.tag : '' }); save();
        return Promise.resolve({ start: c, count: n });
      },
      advanceToAtLeast: function (k, n) { if (n > (S.ctr[k] || 0)) { S.ctr[k] = n; save(); } return Promise.resolve(); },
      setNext: function (k, n) { S.ctr[k] = n; save(); return Promise.resolve(); },
      snapshot: function () { return Promise.resolve(Object.assign({}, S.ctr)); }
    };
  }
  function timed(p, ms) { return new Promise(function (ok, no) { var t = setTimeout(function () { var e = new Error('timeout'); e.name = 'NetworkError'; no(e); }, ms); p.then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); no(e); }); }); }
  function wal(mint) {
    if (wallets[mint]) { return wallets[mint]; }
    var w = new X.Wallet(mint, { unit: UNIT, bip39seed: seed(), counterSource: source(mint) });
    wallets[mint] = timed(w.loadMint(), 20000).then(function () { return w; }, function (e) { delete wallets[mint]; throw e; });
    return wallets[mint];
  }
  /* true: the mint answered no (or the request never left), so nothing changed there; false: no answer, nobody knows */
  function refused(e) {
    var n = e && e.name; if (n === 'NetworkError' || n === 'MeltChangeError' || n === 'RateLimitError') { return n === 'RateLimitError'; }
    if (typeof (e && e.status) === 'number') { return e.status >= 400 && e.status < 500 && e.status !== 408; }
    return n === 'CTSError' || n === 'AmountError' || n === 'AmountWithUnitError' || n === 'UnknownKeysetError' || n === 'StaleKeysetError';
  }
  function away(e) { return !refused(e) || (e && e.name === 'RateLimitError'); }
  function isSpent(e) { return /spent|11001/i.test(String(e && e.message || '')) || (e && e.code === 11001); }
  function run(mint, tag, fn) {
    return lock(function () {
      var me = op = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), tag: tag || '' };
      function done() { S.work = S.work.filter(function (x) { return x.o !== me.id; }); save(); if (op === me) { op = null; } }
      return timed(wal(mint).then(fn), 60000).then(function (r) { if (r && r.keep) { if (op === me) { op = null; } } else { done(); } return r; }, function (e) { if (refused(e)) { done(); } else if (op === me) { op = null; } throw e; });
    });
  }
  /* inside lock(): ask the mint again for answers that never arrived. Gives back what came in, by the tag of the step */
  function recover(mint) {
    var got = {}, list = S.work.filter(function (x) { return x.m === mint; }); if (!list.length) { return Promise.resolve(got); }
    function drop(x) { S.work = S.work.filter(function (y) { return y !== x; }); save(); }
    return wal(mint).then(function (w) {
      return list.reduce(function (p, x) {
        return p.then(function () { return timed(w.restore(x.c, x.n, { keysetId: x.k }), 30000); }).then(function (r) {
          var ps = ((r && r.proofs) || []).map(plain).filter(okProof);
          if (!ps.length) { if (Date.now() - x.t > 6e5 && !S.hold.some(function (h) { return 'm:' + h.q === x.g; })) { drop(x); } return; }   /* the request never reached the mint */
          return w.checkProofsStates(ps).then(function (st) {
            var held = {}; S.hold.forEach(function (h) { h.proofs.forEach(function (q) { held[q.secret] = 1; }); });
            var live = ps.filter(function (q, i) { return st[i] && st[i].state !== 'SPENT' && !held[q.secret]; });
            addProofs(mint, live); if (live.length) { got[x.g] = (got[x.g] || 0) + sum(live); } drop(x);
          });
        }, function (e) { if (refused(e)) { x.e = (x.e || 0) + 1; if (x.e > 5) { drop(x); } return; } throw e; });
      }, Promise.resolve());
    }).then(function () { return sweep(mint); }).then(function () { return got; });
  }
  /* settle everything that waited for the internet; quiet, and safe to call at any time */
  var settling = false;
  function settle() {
    if (!S.on || settling || navigator.onLine === false) { return Promise.resolve(); }
    sync(); var ms = {};
    S.work.forEach(function (x) { ms[x.m] = 1; }); S.hold.forEach(function (x) { ms[x.mint] = 1; }); S.quotes.forEach(function (x) { ms[x.mint] = 1; });
    if (!Object.keys(ms).length && !S.pend.length) { return Promise.resolve(); }
    settling = true; var before = JSON.stringify([S.mints, S.pend, S.hold]);
    return Object.keys(ms).reduce(function (p, m) {
      return p.then(function () { return lock(function () { return recover(m).then(function (got) { named(m, got); return settleHold(m); }); }); })
        .then(function () { return S.quotes.filter(function (q) { return q.mint === m; }).reduce(function (a, q) { return a.then(function () { return claim(q); }); }, Promise.resolve()); })
        .catch(function () { });
    }, Promise.resolve()).then(function () {
      return S.pend.slice().reduce(function (p, x) { return p.then(function () { return redeem(x.token, x.mint).catch(function () { }); }); }, Promise.resolve());
    }).catch(function () { }).then(function () {
      settling = false;
      if (JSON.stringify([S.mints, S.pend, S.hold]) !== before) { if (box && !box.hidden && tab === 'home') { draw(); } H.refresh(); }
    });
  }
  /* money that came in through recover(): cross off the token or invoice it belonged to */
  function named(mint, got) {
    Object.keys(got).forEach(function (g) {
      if (g.indexOf('q:') === 0) { forget(g.slice(2)); hist('lnin', got[g], mint); }
      else if (g.indexOf('t:') === 0) { settled(g.slice(2), 'got'); hist('in', got[g], mint); }
    }); save();
  }
  function settled(key, as) {
    S.pend = S.pend.filter(function (x) { return tkey(x.token) !== key; });
    if (S[as].indexOf(key) < 0) { S[as].push(key); S[as] = S[as].slice(-200); }
  }
  /* a Lightning payment whose result was not known: paid, or the money comes back */
  function settleHold(mint) {
    var out = {}, list = S.hold.filter(function (x) { return x.mint === mint; }); if (!list.length) { return Promise.resolve(out); }
    return wal(mint).then(function (w) {
      return list.reduce(function (p, x) {
        return p.then(function () { return x.q ? w.checkMeltQuoteBolt11(x.q).then(function (q) { return q && q.state; }, function (e) { if (refused(e)) { return ''; } throw e; }) : ''; }).then(function (qs) {
          if (qs === 'PENDING') { return; }
          return w.checkProofsStates(x.proofs).then(function (st) {
            if (st.some(function (s) { return s.state === 'PENDING'; })) { return; }
            var back = x.proofs.filter(function (q, i) { return st[i] && st[i].state === 'UNSPENT'; });
            addProofs(mint, back); out[x.q] = back.length < x.proofs.length ? 'paid' : 'no'; if (out[x.q] === 'paid') { hist('lnout', x.a, mint); }
            S.hold = S.hold.filter(function (y) { return y !== x; }); save();
          });
        });
      }, Promise.resolve());
    }).then(function () { return out; });
  }
  /* an invoice of ours: true once it was paid and its money is in the wallet */
  function claim(q) {
    return timed(wal(q.mint).then(function (w) { return w.checkMintQuoteBolt11(q.quote); }), 20000).then(function (s) {
      var state = s && (s.state || (s.paid ? 'PAID' : ''));
      if (state === 'ISSUED') {   /* the mint gave the money but its answer never came: ask for it again */
        if (!S.work.some(function (x) { return x.g === 'q:' + q.quote; })) { forget(q.quote); return false; }
        return lock(function () { return recover(q.mint).then(function (got) { named(q.mint, got); return !!got['q:' + q.quote]; }); });
      }
      if (state !== 'PAID') { if (Date.now() - q.t > 1728e5) { forget(q.quote); } return false; }
      return run(q.mint, 'q:' + q.quote, function (w) {
        if (!S.quotes.some(function (y) { return y.quote === q.quote; })) { return false; }   /* the other tab was faster */
        return w.mintProofsBolt11(q.amount, q.quote).then(function (ps) { addProofs(q.mint, ps); forget(q.quote); hist('lnin', q.amount, q.mint); save(); return true; });
      });
    });
  }

  /* ---------------- dialog ---------------- */
  var box = null, body = null, tab = 'home', poll = null, lastTok = '';
  function ensure() {
    if (box) { return; }
    box = el('div', 'ch-help ch-wal'); box.id = 'ch-wallet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.hidden = true;
    var inner = el('div', 'ch-hbox'), head = el('div', 'ch-hhead'), h = el('p', 'ch-hh'); h.id = 'ch-wal-h'; box.setAttribute('aria-labelledby', 'ch-wal-h');
    var x = el('button', 'ch-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'close'); x.addEventListener('click', close);
    head.appendChild(h); head.appendChild(x); body = el('div', 'ch-hbody ch-wbody');
    inner.appendChild(head); inner.appendChild(body); box.appendChild(inner); doc.body.appendChild(box);
    box.addEventListener('click', function (e) { if (e.target === box) { close(); } });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { close(); } });
  }
  function open(t) { ensure(); tab = t || (S.on ? 'home' : 'intro'); box.hidden = false; doc.body.classList.add('ch-noscroll'); sync(); draw(); settle(); var x = box.querySelector('.ch-x'); if (x) { x.focus({ preventScroll: true }); } }
  function close() { if (!box || box.hidden) { return; } box.hidden = true; lastTok = ''; doc.body.classList.remove('ch-noscroll'); stopPoll(); }
  function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }
  function note(s, bad) { var n = body.querySelector('.ch-wnote'); if (n) { n.textContent = s; n.classList.toggle('bad', !!bad); } else { H.toast(s); } }

  function draw() {
    box.querySelector('.ch-hh').textContent = T('title');
    body.textContent = '';
    if (!S.on || tab === 'intro') { return drawIntro(); }
    var tabs = el('div', 'ch-wtabs'); tabs.setAttribute('role', 'tablist');
    [['home', 'tab_home'], ['recv', 'tab_recv'], ['send', 'tab_send'], ['bak', 'tab_bak']].forEach(function (t) {
      var b = el('button', 'ch-lev' + (tab === t[0] ? ' on' : ''), T(t[1])); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', tab === t[0]);
      b.addEventListener('click', function () { tab = t[0]; lastTok = ''; stopPoll(); draw(); }); tabs.appendChild(b);
    });
    var top = el('div', 'ch-wbal'); top.appendChild(el('small', '', T('bal'))); top.appendChild(el('b', '', sats(total())));
    if (total(true) > 0) { top.appendChild(el('small', 'ch-wtest', T('bal_t', sats(total(true))))); }
    body.appendChild(top); body.appendChild(guideLink()); body.appendChild(tabs);
    var n = el('p', 'ch-wnote'); n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite');
    ({ home: drawHome, recv: drawRecv, send: drawSend, bak: drawBak })[tab]();
    body.appendChild(n);
  }
  function guideLink() { return btn('ch-link ch-wguide', T('guide'), function () { close(); H.guide('wallet'); }); }
  function drawIntro() {
    var s = el('div', 'ch-wintro'); s.appendChild(el('p', 'ch-wh2', T('intro_h')));
    var ul = el('ul', 'ch-wwarn'); ['w1', 'w2', 'w3', 'w4'].forEach(function (k) { ul.appendChild(el('li', '', T(k))); }); s.appendChild(ul);
    var b = btn('ch-pri', T('agree'), function () { S.on = true; save(); tab = 'home'; draw(); H.refresh(); });
    s.appendChild(b); s.appendChild(guideLink()); body.appendChild(s);
  }
  /* the mint with the most money first and practice mints last; real: no practice mints (they cannot pay or take a real invoice) */
  function mintList(real) { return Object.keys(S.mints).filter(function (u) { return !real || !isTest(u); }).sort(function (a, b) { return (isTest(a) - isTest(b)) || sum(S.mints[b].proofs) - sum(S.mints[a].proofs); }); }
  function mintSelect(real) {
    var sel = el('select', 'ch-wsel'); sel.setAttribute('aria-label', T('pick_mint'));
    mintList(real).forEach(function (u) { var o = el('option', '', '\u2068' + host(u) + '\u2069 — \u2068' + money(sum(S.mints[u].proofs), u) + '\u2069'); o.value = u; sel.appendChild(o); });
    return sel;
  }
  function amountIn() { var i = el('input', 'ch-win'); i.type = 'number'; i.min = '1'; i.step = '1'; i.inputMode = 'numeric'; i.placeholder = T('amount'); i.setAttribute('aria-label', T('amount')); return i; }
  function sec(title) { var s = el('section', 'ch-wsec'); s.appendChild(el('h3', '', title)); body.appendChild(s); return s; }

  function drawHome() {
    var keys = Object.keys(S.mints);
    drawWaiting();
    if (!keys.length) { drawTry(); }
    var s = sec(T(keys.length ? 'mints' : 'real_h'));
    keys.forEach(function (u) {
      var r = el('div', 'ch-wrow'); var t = el('span', 'ch-wm'); t.appendChild(el('b', '', S.mints[u].name || host(u))); t.appendChild(el('small', '', host(u)));
      r.appendChild(t); if (isTest(u)) { t.appendChild(el('i', 'ch-wtest', T('test'))); } r.appendChild(el('em', '', sats(sum(S.mints[u].proofs))));
      r.appendChild(btn('ch-link', T('rm_mint'), function () {
        var b = sum(S.mints[u].proofs); if (b > 0 && !win.confirm(T('rm_mint_q', sats(b)))) { return; }
        delete S.mints[u]; delete wallets[u]; save(); draw();
      }));
      s.appendChild(r);
    });
    if (keys.length) { s.appendChild(el('p', 'ch-wsub', T('real_h'))); }
    var rl = el('p', 'ch-note', T('real_l') + ' '), la = el('a', '', host(MINTLIST)); la.href = MINTLIST; la.target = '_blank'; la.rel = 'noopener noreferrer'; la.dir = 'ltr'; rl.appendChild(la); s.appendChild(rl);
    s.appendChild(el('p', 'ch-note', T('real_w')));
    var f = el('form', 'ch-row'); f.autocomplete = 'off';
    var i = el('input', 'ch-win'); i.type = 'url'; i.dir = 'ltr'; i.placeholder = T('mint_ph'); i.setAttribute('aria-label', T('add_mint')); i.spellcheck = false;
    f.appendChild(i); f.appendChild(btn('', T('add_mint'))); f.lastChild.type = 'submit';
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var u = mintUrl(i.value); if (!u) { note(T('bad_mint'), true); return; }
      note(T('busy'));
      timed(wal(u), 20000).then(function (w) {
        var info = null; try { info = w.getMintInfo(); } catch (x) { }
        var nm = info && (info.name || (info.cache && info.cache.name)); nm = typeof nm === 'string' ? H.clean(nm, 60) : '';
        if (!S.mints[u]) { S.mints[u] = { proofs: [], name: nm }; } else if (nm) { S.mints[u].name = nm; }
        save(); draw(); note(T('mint_added', host(u)));
      }, function () { note(T('mint_fail'), true); });
    });
    s.appendChild(f);
    if (keys.length && !keys.some(isTest)) { drawTry(); }
    var hs = sec(T('hist'));
    if (!S.hist.length) { hs.appendChild(el('p', 'ch-note', T('none'))); }
    S.hist.slice(-12).reverse().forEach(function (x) {
      var r = el('div', 'ch-wrow ch-whist'); r.appendChild(el('span', '', T({ in: 'h_in', out: 'h_out', lnin: 'h_lnin', lnout: 'h_lnout', back: 'h_back' }[x.k] || 'h_in')));
      r.appendChild(el('small', '', x.m ? host(x.m) : '')); r.appendChild(el('em', x.k === 'out' || x.k === 'lnout' ? 'neg' : '', sats(x.a))); hs.appendChild(r);
    });
  }
  function drawTry() {
    var s = sec(T('try_h')); s.appendChild(el('p', 'ch-note', T('try_l')));
    var b = btn('ch-pri', T('try_go'), function () { b.disabled = true; practice().then(function () { b.disabled = false; }); }); s.appendChild(b);
  }
  /* the Cashu project's practice mint marks every invoice as paid by itself, so this takes a few seconds and no money */
  function practice() {
    note(T('busy'));
    return lock(function () { return wal(PRACTICE).then(function (w) { return w.createMintQuoteBolt11(100); }); }).then(function (q) {
      if (!S.mints[PRACTICE]) { S.mints[PRACTICE] = { proofs: [], name: 'Cashu testnut' }; }
      var x = { mint: PRACTICE, quote: q.quote, amount: 100, request: q.request, t: Date.now() }; S.quotes.push(x); save();
      var n = 0;
      function again() { return claim(x).then(function (ok) { if (ok || !S.quotes.some(function (y) { return y.quote === x.quote; })) { return true; } if (++n > 15) { return false; } return new Promise(function (r) { setTimeout(r, 2000); }).then(again); }); }
      return again();
    }).then(function (ok) { draw(); if (ok) { note(T('try_ok', sats(100))); } else { note(T('net'), true); } H.refresh(); }, function () { note(T('net'), true); });
  }
  function drawWaiting() {
    if (S.pend.length) {
      var s = sec(T('kept_h')); s.appendChild(el('p', 'ch-note', T('kept_l')));
      S.pend.slice().reverse().forEach(function (x) {
        var r = el('div', 'ch-wrow'); r.appendChild(el('span', '', money(x.a, x.mint))); r.appendChild(el('small', '', host(x.mint)));
        var b = btn('ch-link', T('kept_go'), function () { b.disabled = true; note(T('busy')); redeem(x.token, x.mint).then(function (k) { draw(); note(T(k === 'got' ? 'got' : k === 'bad' ? 'spent_tok' : k === 'no' ? 'refused' : 'net', sats(x.a)), k !== 'got'); }); });
        r.appendChild(b); s.appendChild(r);
      });
    }
    if (S.hold.length) {
      var h = sec(T('hold_h'));
      S.hold.forEach(function (x) { var r = el('div', 'ch-wrow'); r.appendChild(el('span', '', sats(sum(x.proofs)))); r.appendChild(el('small', '', host(x.mint))); h.appendChild(r); });
    }
  }

  function drawRecv() {
    var s = sec(T('recv_tok'));
    var ta = el('textarea', 'ch-win ch-wta'); ta.rows = 3; ta.dir = 'ltr'; ta.placeholder = T('tok_ph'); ta.setAttribute('aria-label', T('recv_tok')); ta.spellcheck = false;
    s.appendChild(ta); s.appendChild(btn('ch-pri', T('recv_go'), function () { receive(ta.value.trim(), false).then(function (ok) { if (ok) { ta.value = ''; } }); }));
    var l = sec(T('ln_in')); l.appendChild(el('p', 'ch-note', T('ln_in_l')));
    if (!mintList(true).length) { l.appendChild(el('p', 'ch-note', T('no_real'))); return; }
    var sel = mintSelect(true), a = amountIn(), row = el('div', 'ch-row'); row.appendChild(sel); row.appendChild(a); l.appendChild(row);
    var out = el('div', 'ch-wout');
    l.appendChild(btn('', T('ln_in_go'), function () {
      var n = Math.floor(+a.value); if (!(n > 0 && n <= 1e7)) { a.focus(); return; }
      var mint = sel.value; note(T('busy'));
      timed(wal(mint).then(function (w) { return w.createMintQuoteBolt11(n); }), 30000).then(function (q) {
        sync(); S.quotes.push({ mint: mint, quote: q.quote, amount: n, request: q.request, t: Date.now() }); S.quotes = S.quotes.slice(-20); save();
        showInvoice(out, mint, q.quote, n, q.request);
        note('');
      }, function (e) { note(T(away(e) ? 'net' : 'refused'), true); });
    }));
    l.appendChild(out);
    var open = S.quotes.filter(function (q) { return Date.now() - q.t < 36e5 && S.mints[q.mint]; });
    if (open.length) { var q = open[open.length - 1]; showInvoice(out, q.mint, q.quote, q.amount, q.request); }
  }
  function copyText(s) {
    function fallback() { var t = el('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; doc.body.appendChild(t); t.select(); try { doc.execCommand('copy'); } catch (e) { } t.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(function () { H.toast(T('copied')); }, function () { fallback(); H.toast(T('copied')); }); } else { fallback(); H.toast(T('copied')); }
  }
  /* a QR code drawn as one SVG path (assets/vendor/qrcode.js, MIT); long texts get none, a phone cannot read them */
  function qr(text, label) {
    if (!win.qrcode || text.length > 1100) { return null; }
    var q; try { q = win.qrcode(0, 'L'); q.addData(text, /^[0-9A-Z $%*+\-.\/:]+$/.test(text) ? 'Alphanumeric' : 'Byte'); q.make(); } catch (e) { return null; }
    var n = q.getModuleCount(), d = '', x, y, NS = 'http://www.w3.org/2000/svg';
    for (y = 0; y < n; y++) { for (x = 0; x < n; x++) { if (q.isDark(y, x)) { d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; } } }
    var g = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path'); g.setAttribute('viewBox', '0 0 ' + (n + 8) + ' ' + (n + 8)); g.setAttribute('class', 'ch-wqr');
    g.setAttribute('role', 'img'); g.setAttribute('aria-label', label); g.setAttribute('shape-rendering', 'crispEdges'); p.setAttribute('d', d); p.setAttribute('fill', '#000'); g.appendChild(p); return g;
  }
  function showInvoice(out, mint, quote, n, req) {
    out.textContent = '';
    if (typeof req !== 'string' || !/^ln[a-z0-9]{10,2000}$/i.test(req)) { return; }
    out.appendChild(el('p', 'ch-note', T('ln_pay')));
    var g = qr(req.toUpperCase(), T('qr_inv')); if (g) { out.appendChild(g); }
    var c = el('code', 'ch-wcode', req); c.dir = 'ltr'; out.appendChild(c);
    var r = el('div', 'ch-row'); r.appendChild(btn('', T('copy'), function () { copyText(req); }));
    if (!INAPP) { var a = el('a', 'ch-btn', T('ln_open')); a.href = 'lightning:' + req; r.appendChild(a); }
    var st = el('span', 'ch-note', T('waiting')); r.appendChild(st); out.appendChild(r);
    stopPoll(); var tries = 0, busy = false;
    poll = setInterval(function () {
      if (busy) { return; } if (++tries > 200 || !box || box.hidden) { stopPoll(); return; }
      var q = S.quotes.filter(function (y) { return y.quote === quote; })[0]; if (!q) { stopPoll(); draw(); return; }
      busy = true;
      claim(q).then(function (ok) { if (ok) { stopPoll(); H.toast(T('minted', sats(n))); tab = 'home'; draw(); } }).catch(function () { }).then(function () { busy = false; });
    }, 3000);
  }
  function forget(quote) { S.quotes = S.quotes.filter(function (q) { return q.quote !== quote; }); save(); }

  function meta(tok) { try { var m = X.getTokenMetadata(tok); var u = mintUrl(m.mint); if (!u) { return null; } return { mint: u, amount: Number(m.amount && m.amount.toString ? m.amount.toString() : m.amount), unit: m.unit || UNIT }; } catch (e) { return null; } }
  function receive(tok, fromCard) {
    tok = String(tok || '').replace(/\s+/g, '');
    if (!/^cashu[AB][A-Za-z0-9_\-+\/=]{20,}$/.test(tok) || tok.length > 20000) { note(T('bad_tok'), true); return Promise.resolve(false); }
    if (!S.on) { H.toast(T('card_on')); open('intro'); return Promise.resolve(false); }
    var md = meta(tok); if (!md) { (fromCard ? H.toast : note)(T('bad_tok'), true); return Promise.resolve(false); }
    if (md.unit !== UNIT) { (fromCard ? H.toast : note)(T('unit_no'), true); return Promise.resolve(false); }
    if (!S.mints[md.mint] && !win.confirm(T('unknown_mint', md.mint))) { return Promise.resolve(false); }
    var mine = S.sent.some(function (x) { return x.token === tok; });
    function say(k, bad) { (fromCard || !box || box.hidden ? H.toast : note)(k, bad); }
    say(T('busy'));
    return redeem(tok, md.mint, md.amount, mine).then(function (k) {
      if (box && !box.hidden && (k === 'got' || k === 'back' || k === 'kept')) { draw(); }
      if (k === 'got' || k === 'back') { H.toast(T(k === 'back' ? 'reclaimed' : 'got', sats(redeem.last))); }
      else { say(T(k === 'kept' ? 'kept' : k === 'bad' ? 'spent_tok' : k === 'no' ? 'refused' : 'net'), k !== 'kept'); }
      H.refresh(); return k === 'got' || k === 'back' || k === 'kept';
    });
  }
  /* hand a token to its mint for new secrets of our own. 'got' | 'back' (our own, taken back) | 'bad' (spent before) |
     'no' (the mint refused) | 'kept' (no answer: it waits in S.pend) | 'net' (no answer, and it is our own token) */
  function redeem(tok, mint, amount, mine) {
    var key = tkey(tok), tag = 't:' + key;
    function first() { return S.work.some(function (x) { return x.g === tag; }) ? lock(function () { return recover(mint).then(function (got) { named(mint, got); return got[tag] || 0; }); }) : Promise.resolve(0); }
    return first().then(function (a) {
      if (a) { redeem.last = a; return 'got'; }
      if (S.got.indexOf(key) >= 0 && !mine) { return 'got'; }
      return run(mint, tag, function (w) {
        return w.receive(tok).then(function (ps) {
          var n = sum(ps.map(plain)), was = S.sent.some(function (x) { return x.token === tok; });
          addProofs(mint, ps); S.sent = S.sent.filter(function (x) { return x.token !== tok; });
          hist(was ? 'back' : 'in', n, mint); settled(key, 'got'); save(); redeem.last = n; return was ? 'back' : 'got';
        });
      });
    }).catch(function (e) {
      if (!away(e)) {
        if (isSpent(e)) { settled(key, 'bad'); S.sent = S.sent.filter(function (x) { return x.token !== tok; }); save(); return 'bad'; }
        return 'no';
      }
      if (mine) { return 'net'; }
      if (!S.pend.some(function (x) { return x.token === tok; })) { S.pend.push({ token: tok, mint: mint, a: +amount || 0, t: Date.now() }); S.pend = S.pend.slice(-50); save(); }
      return 'kept';
    });
  }

  /* amounts are powers of two, so taking the largest that fits, again and again, finds the exact sum if there is one */
  function coins(mint, n) {
    var left = n, ps = S.mints[mint].proofs.slice().sort(function (a, b) { return b.amount - a.amount; }).filter(function (p) { if (+p.amount <= left) { left -= +p.amount; return true; } return false; });
    return { ps: ps, sum: n - left };
  }
  function made(mint, ps, n) {
    var tok = X.getEncodedToken({ mint: mint, proofs: ps.map(plain), unit: UNIT }, { removeDleq: true });
    S.sent.push({ token: tok, mint: mint, a: n, t: Date.now() }); S.sent = S.sent.slice(-50); hist('out', n, mint); save(); lastTok = tok;
  }
  function drawSend() {
    if (!Object.keys(S.mints).length) { sec(T('send_tok')).appendChild(el('p', 'ch-note', T('no_mint'))); return; }
    var s = sec(T('send_tok')), sel = mintSelect(), a = amountIn(), row = el('div', 'ch-row'); row.appendChild(sel); row.appendChild(a); s.appendChild(row);
    var out = el('div', 'ch-wout');
    s.appendChild(el('p', 'ch-note', T('send_l')));
    s.appendChild(el('p', 'ch-note', T('fee_l')));
    s.appendChild(btn('ch-pri', T('send_go'), function () {
      var n = Math.floor(+a.value), mint = sel.value; if (!(n > 0)) { a.focus(); return; }
      if (sum(S.mints[mint].proofs) < n) { note(T('not_enough'), true); return; }
      note(T('busy'));
      function offline() {
        /* no internet: the exact amount out of coins this wallet already holds, with nothing to ask the mint */
        return lock(function () {
          if (S.work.some(function (x) { return x.m === mint; })) { note(T('net'), true); return; }   /* an earlier request may have used these coins */
          var c = coins(mint, n); if (!c.sum) { note(T('off_none'), true); return; }
          if (!win.confirm(T(c.sum === n ? 'off_send' : 'off_near', money(c.sum, mint)))) { note(''); return; }
          dropProofs(mint, c.ps); made(mint, c.ps, c.sum); draw();
        });
      }
      if (navigator.onLine === false) { offline(); return; }
      run(mint, '', function (w) {
        return w.send(n, S.mints[mint].proofs.slice(), { includeFees: true }).then(function (r) {
          var used = S.mints[mint].proofs.slice(); dropProofs(mint, used); addProofs(mint, r.keep || []); made(mint, r.send || [], n);
        });
      }).then(draw, function (e) {
        if (isSpent(e)) { lock(function () { return sweep(mint); }).then(function () { draw(); note(T('swept'), true); }, function () { note(T('net'), true); }); return; }
        if (!away(e)) { note(T('refused'), true); return; }
        offline();
      });
    }));
    /* a token taken back or already used must not stay on show: someone would send a dead text */
    s.appendChild(out); if (lastTok && S.sent.some(function (x) { return x.token === lastTok; })) { showToken(out, lastTok); } else { lastTok = ''; }
    var l = sec(T('ln_out')); l.appendChild(el('p', 'ch-note', T('ln_out_l')));
    var inv = el('textarea', 'ch-win ch-wta'); inv.rows = 2; inv.dir = 'ltr'; inv.placeholder = T('inv_ph'); inv.setAttribute('aria-label', T('ln_out')); inv.spellcheck = false;
    var sel2 = mintSelect(true); if (mintList(true).length) { l.appendChild(sel2); l.appendChild(inv);
    l.appendChild(btn('', T('quote_go'), function () { meltFlow(sel2.value, inv.value.trim().toLowerCase().replace(/^lightning:/, '')); })); } else { l.appendChild(el('p', 'ch-note', T('no_real'))); }
    var p = sec(T('sent_h'));
    if (!S.sent.length) { p.appendChild(el('p', 'ch-note', T('none'))); return; }
    S.sent.slice().reverse().forEach(function (x) {
      var r = el('div', 'ch-wrow'); r.appendChild(el('span', '', money(x.a, x.mint))); r.appendChild(el('small', '', host(x.mint)));
      var st = el('em', '', ''); r.appendChild(st);
      r.appendChild(btn('ch-link', T('copy'), function () { copyText(x.token); }));
      r.appendChild(btn('ch-link', T('to_msg'), function () { toMsg(x.token); }));
      r.appendChild(btn('ch-link', T('reclaim'), function () { receive(x.token, false); }));
      p.appendChild(r); x._st = st;
    });
    p.appendChild(btn('', T('check'), checkSent));
  }
  function showToken(out, tok) {
    out.textContent = ''; out.appendChild(el('p', 'ch-note', T('tok_ready')));
    var c = el('code', 'ch-wcode', tok); c.dir = 'ltr'; out.appendChild(c);
    var r = el('div', 'ch-row'); r.appendChild(btn('ch-pri', T('to_msg'), function () { toMsg(tok); })); r.appendChild(btn('', T('copy'), function () { copyText(tok); }));
    var g = qr(tok, T('qr_tok'));
    if (g) { var d = el('details', 'ch-wqrd'); d.appendChild(el('summary', '', T('qr'))); d.appendChild(g); out.appendChild(r); out.appendChild(d); return; }
    out.appendChild(r);
  }
  function toMsg(tok) {
    if (tok.length > MAXTOK) { H.toast(T('too_big')); return; }
    if (!H.inDm() && !win.confirm(T('to_msg_pub'))) { return; }
    H.insert(tok); close();
  }
  function checkSent() {
    var by = {}; S.sent.forEach(function (x) { (by[x.mint] = by[x.mint] || []).push(x); });
    note(T('busy'));
    Promise.all(Object.keys(by).map(function (mint) {
      return wal(mint).then(function (w) {
        return Promise.all(by[mint].map(function (x) {
          var ps; try { ps = X.getDecodedToken(x.token, w.keyChain ? w.keyChain.getKeysets().map(function (k) { return k.id; }) : []).proofs; } catch (e) { ps = null; }
          if (!ps) { return null; }
          return w.checkProofsStates(ps).then(function (st) { var spent = st.every(function (s) { return s.state === 'SPENT'; }); x._spent = spent; });
        }));
      }).catch(function () { });
    })).then(function () {
      var gone = S.sent.filter(function (x) { return x._spent; });
      S.sent.forEach(function (x) { if (x._st) { x._st.textContent = x._spent ? T('redeemed') : x._spent === false ? T('unspent') : ''; } });
      if (gone.length) { S.sent = S.sent.filter(function (x) { return !x._spent; }); save(); }
      if (gone.some(function (x) { return x.token === lastTok; })) { lastTok = ''; var o = body.querySelector('.ch-wout'); if (o) { o.textContent = ''; } }
      note('');
    });
  }
  function meltFlow(mint, invoice) {
    if (!/^ln(bc|tb|bcrt|tbs)[a-z0-9]{20,2000}$/.test(invoice)) { note(T('inv_ph'), true); return; }
    note(T('busy'));
    timed(wal(mint), 20000).then(function (w) {
      return w.createMeltQuoteBolt11(invoice).then(function (q) {
        var amt = Number(q.amount.toString()), fee = Number(q.fee_reserve.toString());
        if (sum(S.mints[mint].proofs) < amt + fee) { note(T('not_enough'), true); return; }
        if (!win.confirm(T('melt_q', sats(amt), sats(fee), host(mint)))) { note(''); return; }
        return run(mint, 'm:' + q.quote, function (w) {
          return w.send(amt + fee, S.mints[mint].proofs.slice(), { includeFees: true }).then(function (r) {
            var used = S.mints[mint].proofs.slice(), sendPs = (r.send || []).map(plain), h = { mint: mint, proofs: sendPs, a: amt, q: q.quote, t: Date.now() };
            dropProofs(mint, used); addProofs(mint, r.keep || []); S.hold.push(h); save();
            function free() { S.hold = S.hold.filter(function (x) { return x !== h && x.q !== q.quote; }); }
            return w.meltProofsBolt11(q, sendPs).then(function (res) {
              var st = res && res.quote && res.quote.state;
              if (st === 'PENDING') { return { keep: true, st: 'wait' }; }
              addProofs(mint, (res && res.change) || []); free();
              if (st && st !== 'PAID') { addProofs(mint, sendPs); save(); return { st: 'no' }; }
              hist('lnout', amt, mint); save(); return { st: 'paid' };
            }, function (e) {
              if (e && e.name === 'MeltChangeError') { free(); hist('lnout', amt, mint); save(); return { keep: true, st: 'paid' }; }
              return { keep: true, st: 'ask' };   /* refused or no answer: only the state of the money itself tells */
            });
          });
        }).catch(function (e) { sync(); if (S.hold.some(function (x) { return x.q === q.quote; })) { return { st: 'wait' }; } throw e; }).then(function (r) {
          if (r.st !== 'ask') { return r.st; }
          return lock(function () { return recover(mint).then(function (got) { named(mint, got); return settleHold(mint); }); }).then(function (o) { return o[q.quote] || 'wait'; }, function () { return 'wait'; });
        }).then(function (st) {
          draw(); if (st === 'paid') { H.toast(T('paid')); } else if (st === 'wait') { note(T('pend_pay', sats(amt + fee)), true); } else { note(T('pay_fail'), true); }
        });
      });
    }).catch(function (e) {
      if (isSpent(e)) { lock(function () { return sweep(mint); }).then(function () { draw(); note(T('swept'), true); }, function () { note(T('net'), true); }); return; }
      note(T(away(e) ? 'net' : 'refused'), true);
    });
  }

  function drawBak() {
    var s = sec(T('bak_t')); s.appendChild(el('p', 'ch-note', T('bak_l')));
    s.appendChild(btn('ch-pri', T('bak_go'), function () {
      var data = JSON.stringify({ kind: 'entekhab-ecash-backup', v: 1, at: new Date().toISOString(), mints: S.mints, sent: S.sent, pend: S.pend, hold: S.hold });
      var a = el('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'entekhab-wallet-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }));
    var lab = el('label', 'ch-btn', T('res_go')), f = el('input'); f.type = 'file'; f.accept = 'application/json,.json'; f.hidden = true; lab.appendChild(f); s.appendChild(lab);
    f.addEventListener('change', function () {
      var file = f.files && f.files[0]; if (!file || file.size > 2e6) { note(T('bad_file'), true); return; }
      file.text().then(function (t) {
        var d = JSON.parse(t); if (!d || d.kind !== 'entekhab-ecash-backup' || typeof d.mints !== 'object') { throw new Error('x'); }
        var n = 0; Object.keys(d.mints).forEach(function (u) { var m = mintUrl(u); if (m && d.mints[u] && Array.isArray(d.mints[u].proofs)) { var ps = d.mints[u].proofs.filter(okProof); n += sum(ps); addProofs(m, ps); if (!S.mints[m].name && typeof d.mints[u].name === 'string') { S.mints[m].name = H.clean(d.mints[u].name, 60); } } });
        if (Array.isArray(d.sent)) { d.sent.forEach(function (x) { if (x && typeof x.token === 'string' && mintUrl(x.mint) && !S.sent.some(function (y) { return y.token === x.token; })) { S.sent.push({ token: x.token, mint: mintUrl(x.mint), a: +x.a || 0, t: +x.t || Date.now() }); } }); }
        if (Array.isArray(d.pend)) { d.pend.forEach(function (x) { if (x && typeof x.token === 'string' && mintUrl(x.mint) && S.got.indexOf(tkey(x.token)) < 0 && !S.pend.some(function (y) { return y.token === x.token; })) { S.pend.push({ token: x.token, mint: mintUrl(x.mint), a: +x.a || 0, t: +x.t || Date.now() }); } }); }
        if (Array.isArray(d.hold)) { d.hold.forEach(function (x) { if (x && mintUrl(x.mint) && Array.isArray(x.proofs) && !S.hold.some(function (y) { return y.q === x.q; })) { S.hold.push({ mint: mintUrl(x.mint), proofs: x.proofs.filter(okProof), a: +x.a || 0, q: typeof x.q === 'string' ? x.q : '', t: +x.t || 0 }); } }); }
        S.on = true; save(); note(T('busy'));
        /* an old backup can hold proofs that were spent since: ask each mint and keep only the unspent */
        var before = total();
        return lock(function () { return Promise.all(Object.keys(S.mints).map(function (m) { return sweep(m).catch(function () { return 0; }); })); }).then(function () {
          draw(); note(T('restored', sats(Math.max(0, n - (before - total())))));
        });
      }).catch(function () { note(T('bad_file'), true); });
    });
    var o = sec(T('off'));
    o.appendChild(btn('ch-warn', T('off'), function () {
      var code = String(1000 + Math.floor(Math.random() * 9000));
      var a = win.prompt(T('off_q', sats(total()), code)); if (a === null || a.trim() !== code) { return; }
      S = blank(); wallets = {}; save(); try { win.localStorage.removeItem(KEY); } catch (e) { } close(); H.toast(T('erased')); H.refresh();
    }));
  }

  /* ---------------- token cards inside messages ---------------- */
  function card(tok, mine) {
    var c = el('div', 'ch-tok'), md = meta(tok);
    var t = el('p', 'ch-tok-h'); t.appendChild(el('span', 'ch-tok-i', '₿')); t.appendChild(el('b', '', T(md && isTest(md.mint) ? 'card_t' : 'card'))); if (md) { t.appendChild(el('span', 'ch-tok-a', sats(md.amount))); } c.appendChild(t);
    if (md) { var f = el('small', '', T('card_from', '')); f.appendChild(el('bdi', '', host(md.mint))); c.appendChild(f); if (isTest(md.mint)) { c.appendChild(el('small', 'ch-wtest', T('test'))); } }
    if (mine) { c.appendChild(el('small', '', T('card_mine'))); }
    else if (S.got.indexOf(tkey(tok)) >= 0) { c.appendChild(el('small', 'ch-tok-ok', T('card_done'))); }
    else if (S.bad.indexOf(tkey(tok)) >= 0) { c.appendChild(el('small', 'ch-tok-bad', T('card_bad'))); }
    else if (S.pend.some(function (x) { return x.token === tok; })) { c.appendChild(el('small', 'ch-tok-wait', T('kept_c'))); c.appendChild(btn('', T('kept_go'), function () { receive(tok, true); })); }
    else { var b = btn('ch-pri', T('card_get'), function () { b.disabled = true; receive(tok, true).then(function (ok) { b.disabled = false; if (ok) { b.disabled = true; } }); }); c.appendChild(b); }
    return c;
  }

  win.addEventListener('online', function () { setTimeout(settle, 1500); });
  /* the Android app is never told that the internet came back, so what still waits is offered again while the page is in view */
  setInterval(function () { if (S.on && !doc.hidden && (S.pend.length || S.work.length || S.hold.length)) { settle(); } }, 30000);
  win.EKWALLET = { settle: settle, open: open, card: card, on: function () { return S.on; }, balance: total, receive: receive, mintUrl: mintUrl };
  H.ready(); settle();
})();
