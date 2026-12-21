/* Author: Omid Dabbaghchi Mokri.
   entekhab.net — Entekhab Chat: the optional ecash (Cashu) wallet. Loaded only when someone opens it or a message
   carries a token; the protocol is the cashu-ts library (assets/chat/cashu.js, MIT, global EKCASHU).

   Rules kept everywhere in this file:
   * the wallet lives only in this browser (localStorage "ek_cashu_v1"); entekhab.net never sees, holds or moves
     anyone's money or keys, and suggests no mint: the reader types the mint address themselves;
   * a mint address must be plain https with a real host name (no IP, no localhost, no user:password@);
   * nothing from a mint, a token or a message is put in as HTML: every text goes in through textContent;
   * spent proofs are taken out and new ones saved straight after each answer from the mint, and a token that was
     sent is kept in "sent" until the mint says it was redeemed, so it can be taken back while it is still unspent;
   * the reader is told plainly what ecash is and is not, before the wallet is switched on. */
(function () {
  'use strict';
  var win = window, doc = document, X = win.EKCASHU, H = win.EKCHAT;
  if (!X || !H) { return; }
  var KEY = 'ek_cashu_v1', UNIT = 'sat', MAXTOK = 1800;

  var M = {
    title: ['کیف پول ecash (اختیاری)', 'جزدانی ecash (ئارەزوومەندانە)', 'Ecash wallet (optional)'],
    intro_h: ['پیش از روشن کردن، این‌ها را بدانید', 'پێش هەڵکردن، ئەمانە بزانە', 'Before you switch it on, know this'],
    w1: ['Cashu پول دیجیتال بر پایهٔ بیت‌کوین است که یک «mint» (ضرابخانه) نگهش می‌دارد. ارزش واقعی نزد همان mint است؛ اگر mint بسته شود یا تقلب کند، توکن‌ها بی‌ارزش می‌شوند. فقط مبلغ کم نگه دارید.',
      'Cashu پارەی دیجیتاڵە لەسەر بنەمای بیتکۆین کە «mint»ێک (زەرابخانە) هەڵیدەگرێت. نرخی ڕاستەقینە لای ئەو mintەیە؛ ئەگەر mint دابخرێت یان فێڵ بکات، تۆکنەکان بێنرخ دەبن. تەنها بڕی کەم هەڵبگرە.',
      'Cashu is digital cash backed by bitcoin and held by a “mint”. The real value sits with that mint; if the mint closes or cheats, the tokens are worthless. Keep only small amounts.'],
    w2: ['توکن مثل اسکناس است: هر کس متن توکن را داشته باشد، صاحبش است. توکنی که در کانال عمومی بگذارید، مال اولین کسی است که برش دارد.',
      'تۆکن وەک پارەی کاغەزییە: هەر کەسێک دەقی تۆکنەکەی هەبێت، خاوەنیەتی. تۆکنێک لە کەناڵی گشتیدا دابنێیت، هی یەکەم کەسە کە هەڵیدەگرێت.',
      'A token is like a banknote: whoever has the token text owns it. A token you post in a public channel belongs to whoever takes it first.'],
    w3: ['ecash انتقال بیت‌کوین روی بلاک‌چین نیست. تبدیل به بیت‌کوین از راه لایتنینگ و همان mint انجام می‌شود و اینترنت می‌خواهد.',
      'ecash گواستنەوەی بیتکۆین لەسەر بلاکچەین نییە. گۆڕین بۆ بیتکۆین بە ڕێگەی لایتنینگ و هەمان mint دەکرێت و ئینتەرنێتی دەوێت.',
      'Ecash is not an on-chain bitcoin transfer. Turning it into bitcoin goes through Lightning and the same mint, and needs the internet.'],
    w4: ['کیف پول فقط در همین مرورگر است. با پاک کردن داده‌های مرورگر از بین می‌رود؛ پشتیبان بگیرید. انتخاب هیچ mintی را پیشنهاد نمی‌کند و به پول شما دسترسی ندارد.',
      'جزدانەکە تەنها لەم وێبگەڕەدایە. بە سڕینەوەی داتای وێبگەڕ لەناو دەچێت؛ پاشەکەوتی یەدەگ بکە. ئەنتخاب هیچ mintێک پێشنیار ناکات و دەستی بە پارەکەت ناگات.',
      'The wallet lives only in this browser. Clearing the browser’s data destroys it; make a backup. Entekhab recommends no mint and has no access to your money.'],
    agree: ['فهمیدم، کیف پول را روشن کن', 'تێگەیشتم، جزدانەکە هەڵبکە', 'I understand, switch the wallet on'],
    bal: ['موجودی', 'باڵانس', 'Balance'], sat: ['{1} ساتوشی', '{1} ساتۆشی', '{1} sat'],
    tab_home: ['کیف', 'جزدان', 'Wallet'], tab_recv: ['دریافت', 'وەرگرتن', 'Receive'], tab_send: ['ارسال', 'ناردن', 'Send'], tab_bak: ['پشتیبان', 'یەدەگ', 'Backup'],
    mints: ['mintهای من', 'mintەکانم', 'My mints'], no_mint: ['هنوز mintی اضافه نکرده‌اید. نشانی mint را خودتان بنویسید؛ ما هیچ mintی را پیشنهاد نمی‌کنیم.', 'هێشتا mintێکت زیاد نەکردووە. ناونیشانی mint خۆت بنووسە؛ ئێمە هیچ mintێک پێشنیار ناکەین.', 'No mint yet. Type a mint address yourself; we recommend none.'],
    add_mint: ['افزودن mint', 'زیادکردنی mint', 'Add mint'], mint_ph: ['https://نشانی-mint', 'https://ناونیشانی-mint', 'https://mint-address'],
    bad_mint: ['نشانی mint درست نیست (فقط https با نام دامنه).', 'ناونیشانی mint دروست نییە (تەنها https بە ناوی دۆمەین).', 'That mint address is not valid (https with a domain name only).'],
    mint_fail: ['به این mint وصل نشد.', 'نەتوانرا بە ئەم mintە پەیوەست بیت.', 'Could not reach this mint.'],
    mint_added: ['mint اضافه شد: {1}', 'mint زیاد کرا: {1}', 'Mint added: {1}'],
    rm_mint: ['حذف', 'لابردن', 'Remove'], rm_mint_q: ['این mint موجودی دارد. با حذفش، {1} از این کیف پاک می‌شود. مطمئنید؟', 'ئەم mintە باڵانسی هەیە. بە لابردنی، {1} لەم جزدانە دەسڕێتەوە. دڵنیایت؟', 'This mint still holds {1}. Removing it deletes that from this wallet. Are you sure?'],
    pick_mint: ['mint', 'mint', 'Mint'], amount: ['مبلغ (ساتوشی)', 'بڕ (ساتۆشی)', 'Amount (sat)'],
    recv_tok: ['دریافت توکن', 'وەرگرتنی تۆکن', 'Receive a token'], tok_ph: ['متن توکن cashuA… یا cashuB… را اینجا بگذارید', 'دەقی تۆکنی cashuA… یان cashuB… لێرە دابنێ', 'Paste a cashuA… or cashuB… token here'],
    recv_go: ['دریافت', 'وەرگرتن', 'Receive'], got: ['{1} دریافت شد.', '{1} وەرگیرا.', 'Received {1}.'],
    bad_tok: ['این توکن خوانده نشد.', 'ئەم تۆکنە نەخوێندرایەوە.', 'This token could not be read.'],
    spent_tok: ['این توکن قبلاً خرج شده یا mint آن را نپذیرفت.', 'ئەم تۆکنە پێشتر خەرج کراوە یان mint ڕەتی کردەوە.', 'This token was already spent, or the mint refused it.'],
    unit_no: ['فقط توکن‌های ساتوشی پشتیبانی می‌شوند.', 'تەنها تۆکنی ساتۆشی پشتگیری دەکرێت.', 'Only sat tokens are supported.'],
    unknown_mint: ['این توکن از mintی است که در فهرست شما نیست:\n{1}\nارزش توکن نزد همین mint است. فقط اگر به آن اعتماد دارید دریافت کنید. ادامه؟',
      'ئەم تۆکنە لە mintێکە کە لە لیستەکەتدا نییە:\n{1}\nنرخی تۆکنەکە لای ئەم mintەیە. تەنها ئەگەر متمانەت پێی هەیە وەری بگرە. بەردەوام بیت؟',
      'This token is from a mint that is not in your list:\n{1}\nIts value sits with that mint. Receive it only if you trust it. Continue?'],
    ln_in: ['واریز با لایتنینگ', 'دانان بە لایتنینگ', 'Top up with Lightning'], ln_in_go: ['ساخت صورتحساب', 'دروستکردنی پسوڵە', 'Create invoice'],
    ln_pay: ['این صورتحساب لایتنینگ را با هر کیف پول لایتنینگ بپردازید. پس از پرداخت، توکن‌ها خودکار ساخته می‌شوند.', 'ئەم پسوڵەی لایتنینگە بە هەر جزدانێکی لایتنینگ بدە. دوای دان، تۆکنەکان خۆکار دروست دەکرێن.', 'Pay this Lightning invoice with any Lightning wallet. Once paid, the tokens are made automatically.'],
    waiting: ['در انتظار پرداخت…', 'چاوەڕێی دان…', 'Waiting for payment…'], minted: ['{1} به کیف اضافه شد.', '{1} زیاد کرا بۆ جزدان.', '{1} added to the wallet.'],
    copy: ['کپی', 'کۆپی', 'Copy'], copied: ['کپی شد.', 'کۆپی کرا.', 'Copied.'],
    send_tok: ['ساخت توکن برای ارسال', 'دروستکردنی تۆکن بۆ ناردن', 'Make a token to send'], send_go: ['ساخت توکن', 'دروستکردنی تۆکن', 'Make token'],
    not_enough: ['موجودی این mint کافی نیست.', 'باڵانسی ئەم mintە بەس نییە.', 'Not enough balance at this mint.'],
    tok_ready: ['توکن آماده است. هر کس این متن را داشته باشد صاحب پول است؛ فقط برای گیرندهٔ مطمئن بفرستید (بهتر است در پیام خصوصی).', 'تۆکنەکە ئامادەیە. هەر کەسێک ئەم دەقەی هەبێت خاوەنی پارەکەیە؛ تەنها بۆ وەرگرێکی متمانەپێکراو بینێرە (باشترە لە نامەی تایبەت).', 'The token is ready. Whoever has this text owns the money; send it only to someone you trust (best in a private message).'],
    to_msg: ['گذاشتن در پیام', 'دانان لە نامە', 'Put in message'], to_msg_pub: ['شما در کانال عمومی هستید: هر کسی می‌تواند این توکن را بردارد. باز هم در پیام بگذارم؟', 'تۆ لە کەناڵی گشتیدایت: هەر کەسێک دەتوانێت ئەم تۆکنە هەڵبگرێت. هەر دایبنێم لە نامە؟', 'You are in a public channel: anyone can take this token. Put it in the message anyway?'],
    too_big: ['این توکن برای یک پیام بلند است؛ آن را کپی کنید یا مبلغ را در چند توکن بفرستید.', 'ئەم تۆکنە بۆ نامەیەک درێژە؛ کۆپی بکە یان بڕەکە لە چەند تۆکندا بنێرە.', 'This token is too long for one message; copy it, or send the amount as several tokens.'],
    ln_out: ['پرداخت صورتحساب لایتنینگ', 'دانی پسوڵەی لایتنینگ', 'Pay a Lightning invoice'], inv_ph: ['صورتحساب lnbc… را بگذارید', 'پسوڵەی lnbc… دابنێ', 'Paste an lnbc… invoice'],
    quote_go: ['بررسی هزینه', 'پشکنینی تێچوو', 'Check the cost'], melt_q: ['پرداخت {1} + تا {2} کارمزد از mint:\n{3}\nبپردازم؟', 'دانی {1} + تا {2} کرێ لە mint:\n{3}\nبیدەم؟', 'Pay {1} + up to {2} fee from the mint:\n{3}\nGo ahead?'],
    paid: ['پرداخت شد.', 'درا.', 'Paid.'], pay_fail: ['پرداخت انجام نشد؛ چیزی از موجودی کم نشد یا برگشت داده شد.', 'دان سەرکەوتوو نەبوو؛ هیچ لە باڵانس کەم نەکرا یان گەڕێنرایەوە.', 'The payment did not go through; nothing was taken, or it was returned.'],
    sent_h: ['توکن‌های فرستاده‌شده', 'تۆکنە نێردراوەکان', 'Tokens sent'], none: ['چیزی نیست.', 'هیچ نییە.', 'Nothing yet.'],
    check: ['بررسی وضعیت', 'پشکنینی دۆخ', 'Check status'], reclaim: ['پس گرفتن', 'وەرگرتنەوە', 'Take back'],
    redeemed: ['گیرنده دریافت کرد', 'وەرگر وەریگرت', 'Received by them'], unspent: ['هنوز دریافت نشده', 'هێشتا وەرنەگیراوە', 'Not received yet'],
    reclaimed: ['{1} به کیف برگشت.', '{1} گەڕایەوە بۆ جزدان.', '{1} is back in the wallet.'],
    bak_t: ['پشتیبان گرفتن', 'پاشەکەوتی یەدەگ', 'Back up'], bak_l: ['فایل پشتیبان خودِ پول است: هر کس آن را داشته باشد می‌تواند خرجش کند. جای امن نگهش دارید.', 'فایلی یەدەگ خودی پارەکەیە: هەر کەسێک هەیبێت دەتوانێت خەرجی بکات. لە شوێنی ئارام هەڵیبگرە.', 'The backup file is the money itself: anyone who has it can spend it. Keep it somewhere safe.'],
    bak_go: ['دانلود فایل پشتیبان', 'داگرتنی فایلی یەدەگ', 'Download backup file'], res_go: ['بازگردانی از فایل', 'گەڕاندنەوە لە فایل', 'Restore from file'],
    restored: ['بازگردانی شد: {1}', 'گەڕێنرایەوە: {1}', 'Restored: {1}'], bad_file: ['این فایل پشتیبان کیف پول نیست.', 'ئەمە فایلی یەدەگی جزدان نییە.', 'This is not a wallet backup file.'],
    off: ['خاموش کردن و پاک کردن کیف', 'کوژاندنەوە و سڕینەوەی جزدان', 'Switch off and erase the wallet'],
    off_q: ['همهٔ توکن‌های این کیف ({1}) برای همیشه پاک می‌شوند، مگر فایل پشتیبان داشته باشید. برای ادامه عدد {2} را بنویسید.', 'هەموو تۆکنەکانی ئەم جزدانە ({1}) بۆ هەمیشە دەسڕێنەوە، مەگەر فایلی یەدەگت هەبێت. بۆ بەردەوامبوون ژمارەی {2} بنووسە.', 'All tokens in this wallet ({1}) are erased for good unless you have a backup file. Type {2} to continue.'],
    erased: ['کیف پول پاک شد.', 'جزدانەکە سڕایەوە.', 'The wallet was erased.'],
    card: ['توکن ecash', 'تۆکنی ecash', 'Ecash token'], card_from: ['از mint: {1}', 'لە mint: {1}', 'From mint: {1}'],
    card_get: ['دریافت در کیف', 'وەرگرتن لە جزدان', 'Receive to wallet'], card_on: ['برای دریافت، اول کیف پول را روشن کنید.', 'بۆ وەرگرتن، سەرەتا جزدانەکە هەڵبکە.', 'Switch the wallet on first to receive it.'],
    card_mine: ['توکنی که خودتان فرستادید', 'ئەو تۆکنەی خۆت ناردت', 'A token you sent'], card_done: ['✓ دریافت شد', '✓ وەرگیرا', '✓ Received'],
    swept: ['بخشی از موجودی قبلاً جای دیگری خرج شده بود و از کیف برداشته شد؛ دوباره امتحان کنید.', 'بەشێک لە باڵانس پێشتر لە شوێنێکی تر خەرج کرابوو و لە جزدان لابرا؛ دووبارە هەوڵ بدە.', 'Part of the balance had already been spent elsewhere and was removed; try again.'],
    busy: ['صبر کنید…', 'چاوەڕێ بکە…', 'Please wait…'], net: ['mint پاسخ نداد. اتصال را بررسی کنید و دوباره امتحان کنید.', 'mint وەڵامی نەدایەوە. پەیوەندی بپشکنە و دووبارە هەوڵ بدە.', 'The mint did not answer. Check the connection and try again.'],
    close: ['بستن', 'داخستن', 'Close'], hist: ['تاریخچه', 'مێژوو', 'History'],
    h_in: ['دریافت', 'وەرگرتن', 'Received'], h_out: ['ارسال', 'ناردن', 'Sent'], h_lnin: ['واریز لایتنینگ', 'دانانی لایتنینگ', 'Lightning in'], h_lnout: ['پرداخت لایتنینگ', 'دانی لایتنینگ', 'Lightning out'], h_back: ['پس گرفته شد', 'وەرگیرایەوە', 'Taken back']
  };
  function L() { var l = H.lang(); return l === 'ckb' ? 1 : l === 'en' ? 2 : 0; }
  function T(k, a, b, c) { var m = M[k], s = m ? m[L()] : k; if (a !== undefined) { s = s.replace('{1}', a); } if (b !== undefined) { s = s.replace('{2}', b); } if (c !== undefined) { s = s.replace('{3}', c); } return s; }
  function sats(n) { return T('sat', H.num(n)); }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined && text !== null) { e.textContent = text; } return e; }
  function btn(cls, text, fn) { var b = el('button', 'ch-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (fn) { b.addEventListener('click', fn); } return b; }

  /* ---------------- store ---------------- */
  function blank() { return { on: false, mints: {}, sent: [], hist: [], quotes: [], got: [] }; }
  function load() {
    var s = null; try { s = JSON.parse(win.localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') { return blank(); }
    var o = blank(); o.on = s.on === true;
    if (s.mints && typeof s.mints === 'object') { Object.keys(s.mints).forEach(function (u) { var m = mintUrl(u); if (m && Array.isArray(s.mints[u].proofs)) { o.mints[m] = { proofs: s.mints[u].proofs.filter(okProof), name: typeof s.mints[u].name === 'string' ? s.mints[u].name.slice(0, 60) : '' }; } }); }
    if (Array.isArray(s.sent)) { o.sent = s.sent.filter(function (x) { return x && typeof x.token === 'string' && mintUrl(x.mint); }).slice(-50); }
    if (Array.isArray(s.hist)) { o.hist = s.hist.filter(function (x) { return x && typeof x.k === 'string' && isFinite(x.a); }).slice(-100); }
    if (Array.isArray(s.got)) { o.got = s.got.filter(function (k) { return typeof k === 'string' && k.length < 100; }).slice(-200); }
    if (Array.isArray(s.quotes)) { o.quotes = s.quotes.filter(function (q) { return q && typeof q.quote === 'string' && mintUrl(q.mint) && isFinite(q.amount); }).slice(-10); }
    return o;
  }
  function okProof(p) { return p && typeof p.secret === 'string' && typeof p.C === 'string' && typeof p.id === 'string' && isFinite(+p.amount) && +p.amount > 0; }
  var S = load();
  function save() { try { win.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function plain(p) { var o = { id: p.id, amount: Number(p.amount && p.amount.toString ? p.amount.toString() : p.amount), secret: p.secret, C: p.C }; if (p.dleq) { o.dleq = p.dleq; } if (p.witness) { o.witness = p.witness; } return o; }
  function tkey(tok) { return tok.length + ':' + tok.slice(-48); }
  function sum(ps) { return ps.reduce(function (a, p) { return a + (+p.amount || 0); }, 0); }
  function total() { return Object.keys(S.mints).reduce(function (a, u) { return a + sum(S.mints[u].proofs); }, 0); }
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
  var wallets = {};
  function wal(mint) {
    if (wallets[mint]) { return wallets[mint]; }
    var w = new X.Wallet(mint, { unit: UNIT });
    wallets[mint] = w.loadMint().then(function () { return w; }, function (e) { delete wallets[mint]; throw e; });
    return wallets[mint];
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
  function open(t) { ensure(); tab = t || (S.on ? 'home' : 'intro'); box.hidden = false; doc.body.classList.add('ch-noscroll'); draw(); var x = box.querySelector('.ch-x'); if (x) { x.focus({ preventScroll: true }); } }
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
    body.appendChild(top); body.appendChild(tabs);
    var n = el('p', 'ch-wnote'); n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite');
    ({ home: drawHome, recv: drawRecv, send: drawSend, bak: drawBak })[tab]();
    body.appendChild(n);
  }
  function drawIntro() {
    var s = el('div', 'ch-wintro'); s.appendChild(el('p', 'ch-wh2', T('intro_h')));
    var ul = el('ul', 'ch-wwarn'); ['w1', 'w2', 'w3', 'w4'].forEach(function (k) { ul.appendChild(el('li', '', T(k))); }); s.appendChild(ul);
    var b = btn('ch-pri', T('agree'), function () { S.on = true; save(); tab = 'home'; draw(); H.refresh(); });
    s.appendChild(b); body.appendChild(s);
  }
  function mintSelect() {
    var sel = el('select', 'ch-wsel'); sel.setAttribute('aria-label', T('pick_mint'));
    Object.keys(S.mints).forEach(function (u) { var o = el('option', '', '\u2068' + host(u) + '\u2069 — \u2068' + sats(sum(S.mints[u].proofs)) + '\u2069'); o.value = u; sel.appendChild(o); });
    return sel;
  }
  function amountIn() { var i = el('input', 'ch-win'); i.type = 'number'; i.min = '1'; i.step = '1'; i.inputMode = 'numeric'; i.placeholder = T('amount'); i.setAttribute('aria-label', T('amount')); return i; }
  function sec(title) { var s = el('section', 'ch-wsec'); s.appendChild(el('h3', '', title)); body.appendChild(s); return s; }

  function drawHome() {
    var s = sec(T('mints'));
    var keys = Object.keys(S.mints);
    if (!keys.length) { s.appendChild(el('p', 'ch-note', T('no_mint'))); }
    keys.forEach(function (u) {
      var r = el('div', 'ch-wrow'); var t = el('span', 'ch-wm'); t.appendChild(el('b', '', S.mints[u].name || host(u))); t.appendChild(el('small', '', host(u)));
      r.appendChild(t); r.appendChild(el('em', '', sats(sum(S.mints[u].proofs))));
      r.appendChild(btn('ch-link', T('rm_mint'), function () {
        var b = sum(S.mints[u].proofs); if (b > 0 && !win.confirm(T('rm_mint_q', sats(b)))) { return; }
        delete S.mints[u]; delete wallets[u]; save(); draw();
      }));
      s.appendChild(r);
    });
    var f = el('form', 'ch-row'); f.autocomplete = 'off';
    var i = el('input', 'ch-win'); i.type = 'url'; i.dir = 'ltr'; i.placeholder = T('mint_ph'); i.setAttribute('aria-label', T('add_mint')); i.spellcheck = false;
    f.appendChild(i); f.appendChild(btn('', T('add_mint'))); f.lastChild.type = 'submit';
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var u = mintUrl(i.value); if (!u) { note(T('bad_mint'), true); return; }
      note(T('busy'));
      wal(u).then(function (w) {
        var info = null; try { info = w.getMintInfo(); } catch (x) { }
        var nm = info && (info.name || (info.cache && info.cache.name)); nm = typeof nm === 'string' ? H.clean(nm, 60) : '';
        if (!S.mints[u]) { S.mints[u] = { proofs: [], name: nm }; } else if (nm) { S.mints[u].name = nm; }
        save(); draw(); note(T('mint_added', host(u)));
      }, function () { note(T('mint_fail'), true); });
    });
    s.appendChild(f);
    var hs = sec(T('hist'));
    if (!S.hist.length) { hs.appendChild(el('p', 'ch-note', T('none'))); }
    S.hist.slice(-12).reverse().forEach(function (x) {
      var r = el('div', 'ch-wrow ch-whist'); r.appendChild(el('span', '', T({ in: 'h_in', out: 'h_out', lnin: 'h_lnin', lnout: 'h_lnout', back: 'h_back' }[x.k] || 'h_in')));
      r.appendChild(el('small', '', x.m ? host(x.m) : '')); r.appendChild(el('em', x.k === 'out' || x.k === 'lnout' ? 'neg' : '', sats(x.a))); hs.appendChild(r);
    });
  }

  function drawRecv() {
    var s = sec(T('recv_tok'));
    var ta = el('textarea', 'ch-win ch-wta'); ta.rows = 3; ta.dir = 'ltr'; ta.placeholder = T('tok_ph'); ta.setAttribute('aria-label', T('recv_tok')); ta.spellcheck = false;
    s.appendChild(ta); s.appendChild(btn('ch-pri', T('recv_go'), function () { receive(ta.value.trim(), false).then(function (ok) { if (ok) { ta.value = ''; } }); }));
    var l = sec(T('ln_in'));
    if (!Object.keys(S.mints).length) { l.appendChild(el('p', 'ch-note', T('no_mint'))); return; }
    var sel = mintSelect(), a = amountIn(), row = el('div', 'ch-row'); row.appendChild(sel); row.appendChild(a); l.appendChild(row);
    var out = el('div', 'ch-wout');
    l.appendChild(btn('', T('ln_in_go'), function () {
      var n = Math.floor(+a.value); if (!(n > 0 && n <= 1e7)) { a.focus(); return; }
      var mint = sel.value; note(T('busy'));
      wal(mint).then(function (w) { return w.createMintQuoteBolt11(n); }).then(function (q) {
        S.quotes.push({ mint: mint, quote: q.quote, amount: n, request: q.request, t: Date.now() }); S.quotes = S.quotes.slice(-10); save();
        showInvoice(out, mint, q.quote, n, q.request);
        note('');
      }, function () { note(T('net'), true); });
    }));
    l.appendChild(out);
    var open = S.quotes.filter(function (q) { return Date.now() - q.t < 36e5; });
    if (open.length) { var q = open[open.length - 1]; showInvoice(out, q.mint, q.quote, q.amount, q.request); }
  }
  function copyText(s) {
    function fallback() { var t = el('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; doc.body.appendChild(t); t.select(); try { doc.execCommand('copy'); } catch (e) { } t.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(function () { H.toast(T('copied')); }, function () { fallback(); H.toast(T('copied')); }); } else { fallback(); H.toast(T('copied')); }
  }
  function showInvoice(out, mint, quote, n, req) {
    out.textContent = '';
    if (typeof req !== 'string' || !/^ln[a-z0-9]{10,2000}$/i.test(req)) { return; }
    out.appendChild(el('p', 'ch-note', T('ln_pay')));
    var c = el('code', 'ch-wcode', req); c.dir = 'ltr'; out.appendChild(c);
    var r = el('div', 'ch-row'); r.appendChild(btn('', T('copy'), function () { copyText(req); }));
    var st = el('span', 'ch-note', T('waiting')); r.appendChild(st); out.appendChild(r);
    stopPoll(); var tries = 0, busy = false;
    poll = setInterval(function () {
      if (busy) { return; } if (++tries > 200 || !box || box.hidden) { stopPoll(); return; } busy = true;
      wal(mint).then(function (w) {
        return w.checkMintQuoteBolt11(quote).then(function (s) {
          var state = s && (s.state || (s.paid ? 'PAID' : ''));
          if (state === 'ISSUED') { forget(quote); stopPoll(); return; }
          if (state !== 'PAID') { return; }
          stopPoll();
          return w.mintProofsBolt11(n, quote).then(function (ps) {
            addProofs(mint, ps); forget(quote); hist('lnin', n, mint); save(); H.toast(T('minted', sats(n))); draw();
          });
        });
      }).catch(function () { }).then(function () { busy = false; });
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
    (fromCard ? H.toast : note)(T('busy'));
    return wal(md.mint).then(function (w) { return w.receive(tok); }).then(function (ps) {
      var a = sum(ps.map(plain)); addProofs(md.mint, ps);
      var mineIdx = -1; S.sent.forEach(function (x, i) { if (x.token === tok) { mineIdx = i; } });
      if (mineIdx >= 0) { S.sent.splice(mineIdx, 1); hist('back', a, md.mint); } else { hist('in', a, md.mint); }
      S.got.push(tkey(tok)); S.got = S.got.slice(-200);
      save(); if (box && !box.hidden) { draw(); } H.toast(T(mineIdx >= 0 ? 'reclaimed' : 'got', sats(a))); H.refresh(); return true;
    }, function (e) {
      var msg = String(e && e.message || '');
      var spent = /spent|already|11001|token already/i.test(msg);
      if (spent && fromCard) { S.got.push(tkey(tok)); S.got = S.got.slice(-200); save(); H.refresh(); }
      (fromCard || !box || box.hidden ? H.toast : note)(spent ? T('spent_tok') : T('net'), true); return false;
    });
  }

  function drawSend() {
    if (!Object.keys(S.mints).length) { sec(T('send_tok')).appendChild(el('p', 'ch-note', T('no_mint'))); return; }
    var s = sec(T('send_tok')), sel = mintSelect(), a = amountIn(), row = el('div', 'ch-row'); row.appendChild(sel); row.appendChild(a); s.appendChild(row);
    var out = el('div', 'ch-wout');
    s.appendChild(btn('ch-pri', T('send_go'), function () {
      var n = Math.floor(+a.value), mint = sel.value; if (!(n > 0)) { a.focus(); return; }
      if (sum(S.mints[mint].proofs) < n) { note(T('not_enough'), true); return; }
      note(T('busy'));
      wal(mint).then(function (w) { return w.send(n, S.mints[mint].proofs.slice(), { includeFees: true }); }).then(function (r) {
        var used = S.mints[mint].proofs.slice(); dropProofs(mint, used); addProofs(mint, r.keep || []);
        var tok = X.getEncodedToken({ mint: mint, proofs: (r.send || []).map(plain), unit: UNIT }, { removeDleq: true });
        S.sent.push({ token: tok, mint: mint, a: n, t: Date.now() }); S.sent = S.sent.slice(-50); hist('out', n, mint); save();
        lastTok = tok; draw();
      }, function (e) {
        if (/spent|already/i.test(String(e && e.message || ''))) { sweep(mint).then(function () { draw(); note(T('swept'), true); }, function () { note(T('net'), true); }); return; }
        note(T('net'), true);
      });
    }));
    s.appendChild(out); if (lastTok) { showToken(out, lastTok); }
    var l = sec(T('ln_out')), inv = el('textarea', 'ch-win ch-wta'); inv.rows = 2; inv.dir = 'ltr'; inv.placeholder = T('inv_ph'); inv.setAttribute('aria-label', T('ln_out')); inv.spellcheck = false;
    var sel2 = mintSelect(); l.appendChild(sel2); l.appendChild(inv);
    l.appendChild(btn('', T('quote_go'), function () { meltFlow(sel2.value, inv.value.trim().toLowerCase().replace(/^lightning:/, '')); }));
    var p = sec(T('sent_h'));
    if (!S.sent.length) { p.appendChild(el('p', 'ch-note', T('none'))); return; }
    S.sent.slice().reverse().forEach(function (x) {
      var r = el('div', 'ch-wrow'); r.appendChild(el('span', '', sats(x.a))); r.appendChild(el('small', '', host(x.mint)));
      var st = el('em', '', ''); r.appendChild(st);
      r.appendChild(btn('ch-link', T('copy'), function () { copyText(x.token); }));
      r.appendChild(btn('ch-link', T('reclaim'), function () { receive(x.token, false); }));
      p.appendChild(r); x._st = st;
    });
    p.appendChild(btn('', T('check'), checkSent));
  }
  function showToken(out, tok) {
    out.textContent = ''; out.appendChild(el('p', 'ch-note', T('tok_ready')));
    var c = el('code', 'ch-wcode', tok); c.dir = 'ltr'; out.appendChild(c);
    var r = el('div', 'ch-row'); r.appendChild(btn('', T('copy'), function () { copyText(tok); }));
    r.appendChild(btn('ch-pri', T('to_msg'), function () {
      if (tok.length > MAXTOK) { H.toast(T('too_big')); return; }
      if (!H.inDm() && !win.confirm(T('to_msg_pub'))) { return; }
      H.insert(tok); close();
    }));
    out.appendChild(r);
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
      note('');
    });
  }
  function meltFlow(mint, invoice) {
    if (!/^ln(bc|tb|bcrt|tbs)[a-z0-9]{20,2000}$/.test(invoice)) { note(T('inv_ph'), true); return; }
    note(T('busy'));
    wal(mint).then(function (w) {
      return w.createMeltQuoteBolt11(invoice).then(function (q) {
        var amt = Number(q.amount.toString()), fee = Number(q.fee_reserve.toString());
        if (sum(S.mints[mint].proofs) < amt + fee) { note(T('not_enough'), true); return; }
        if (!win.confirm(T('melt_q', sats(amt), sats(fee), host(mint)))) { note(''); return; }
        return w.send(amt + fee, S.mints[mint].proofs.slice(), { includeFees: true }).then(function (r) {
          var used = S.mints[mint].proofs.slice(); dropProofs(mint, used); addProofs(mint, r.keep || []);
          var sendPs = (r.send || []).map(plain); save();
          return w.meltProofsBolt11(q, sendPs).then(function (res) {
            addProofs(mint, (res && res.change) || []); var st = res && res.quote && res.quote.state;
            if (st && st !== 'PAID') { addProofs(mint, sendPs); save(); note(T('pay_fail'), true); return; }
            hist('lnout', amt, mint); save(); draw(); H.toast(T('paid'));
          }, function () {
            /* not paid: the proofs we offered may still be good; check them and put the unspent back */
            return w.checkProofsStates(sendPs).then(function (st) { var back = sendPs.filter(function (p, i) { return st[i] && st[i].state === 'UNSPENT'; }); addProofs(mint, back); save(); draw(); note(T('pay_fail'), true); }, function () { addProofs(mint, sendPs); save(); note(T('pay_fail'), true); });
          });
        });
      });
    }).catch(function (e) {
      if (/spent|already spent/i.test(String(e && e.message || ''))) { sweep(mint).then(function () { draw(); note(T('swept'), true); }, function () { note(T('net'), true); }); return; }
      note(T('net'), true);
    });
  }

  function drawBak() {
    var s = sec(T('bak_t')); s.appendChild(el('p', 'ch-note', T('bak_l')));
    s.appendChild(btn('ch-pri', T('bak_go'), function () {
      var data = JSON.stringify({ kind: 'entekhab-ecash-backup', v: 1, at: new Date().toISOString(), mints: S.mints, sent: S.sent });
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
        S.on = true; save(); note(T('busy'));
        /* an old backup can hold proofs that were spent since: ask each mint and keep only the unspent */
        var before = total();
        return Promise.all(Object.keys(S.mints).map(function (m) { return sweep(m).catch(function () { return 0; }); })).then(function () {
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
    var t = el('p', 'ch-tok-h'); t.appendChild(el('span', 'ch-tok-i', '₿')); t.appendChild(el('b', '', T('card'))); if (md) { t.appendChild(el('span', 'ch-tok-a', sats(md.amount))); } c.appendChild(t);
    if (md) { var f = el('small', '', T('card_from', '')); f.appendChild(el('bdi', '', host(md.mint))); c.appendChild(f); }
    if (mine) { c.appendChild(el('small', '', T('card_mine'))); }
    else if (S.got.indexOf(tkey(tok)) >= 0) { c.appendChild(el('small', 'ch-tok-ok', T('card_done'))); }
    else { var b = btn('ch-pri', T('card_get'), function () { b.disabled = true; receive(tok, true).then(function (ok) { b.disabled = false; if (ok) { b.disabled = true; } }); }); c.appendChild(b); }
    return c;
  }

  win.EKWALLET = { open: open, card: card, on: function () { return S.on; }, balance: total, receive: receive, mintUrl: mintUrl };
  H.ready();
})();
