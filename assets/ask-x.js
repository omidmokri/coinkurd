/* entekhab.net — the brain of the site assistant (Satoshi Nakamoto, the guide character).
   Loaded by assets/ask.js the first time the chat is opened. Everything runs in the visitor's browser:
   no API key, no account, nothing about the visitor is sent anywhere.

   What it answers before the site search does:
     • a calculator: 250*12/3, (5+3)^2, √144, 100 + 10%, «۲۰ درصد ۵۰۰», «از ۸۰ به ۱۰۰ چند درصد», «۵۰ چند درصد ۲۰۰ است»
     • trade maths: position size from capital, risk %, entry and stop; risk:reward and the win rate needed to break
       even; profit or loss of a trade with leverage; the isolated-margin liquidation price
     • a sensible stop loss for a coin: ATR(14) and the last swing low/high of 1h/4h/1d/1w candles, read from
       Binance's public candles in the visitor's browser and, if Binance is out of reach, from the site's own price
       store (data/ohlc); the working is shown and it says it is not financial advice
     • live prices of any Binance coin (24h change, high, low), in tether, the real US dollar (data/fx/USDT.json),
       toman (tether's toman rate from tgju, else data/iran_daily.json) or any currency in data/fx/latest.json;
       conversions («۲ بیت‌کوین چند تومان», «100 دلار چند اتریوم»); the day's biggest movers; a market summary;
       the free-market dollar, gold and coin in toman (data/iran_daily.json, a daily figure)
   It remembers the last coin, side and timeframe, so «حد ضرر منطقیش؟» after «قیمت اتریوم» works.
   It never reads the owner's private formulas: only public prices and the visitor's own numbers. */
(function () {
  'use strict';
  if (window.EKX) return;
  var X = window.EKX = {}, CTX = X.ctx = { coin: null, side: null, tf: null, entry: null, cap: null, risk: null };
  var LG = 'fa';
  function W(fa, ckb, en) { return LG === 'en' ? en : LG === 'ckb' ? (ckb || fa) : fa; }
  /* a phrase with a name in it is kept whole as "… {1}", so every language can put the name where its grammar wants it
     (Urdu "BTC کی لائیو قیمت", not "کی لائیو قیمت BTC"); ask.js reads the same "{1}" key back */
  function F(t, v) { return t.replace('{1}', v); }

  /* ---------------------------------------------------------------- numbers in and out */
  var FAD = '۰۱۲۳۴۵۶۷۸۹', ARD = '٠١٢٣٤٥٦٧٨٩';
  function pre(s) {
    s = String(s || '');
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i], k = FAD.indexOf(c); if (k < 0) k = ARD.indexOf(c);
      if (k >= 0) { o += k; continue; }
      if (c === 'ي' || c === 'ى') c = 'ی'; else if (c === 'ك') c = 'ک'; else if (c === 'ة') c = 'ه';
      else if (c === '٫') c = '.'; else if (c === '٪') c = '%'; else if (c === '×' || c === '✕' || c === '⨯') c = '*';
      else if (c === '÷') c = '/'; else if (c === '−' || c === '–' || c === '—') c = '-';
      else if (c === '‌' || c === '‏' || c === '‎') c = ' ';
      else if ('ًٌٍَُِّْـ'.indexOf(c) >= 0) continue;
      o += c;
    }
    o = o.replace(/(\d)[,٬،'](?=\d{3}(?!\d))/g, '$1').replace(/(\d)[,٬،'](?=\d{3}(?!\d))/g, '$1');
    return o.replace(/\s+/g, ' ').trim();
  }
  var MUL = { k: 1e3, 'هزار': 1e3, 'هەزار': 1e3, thousand: 1e3, m: 1e6, 'میلیون': 1e6, 'ملیون': 1e6, 'ملیۆن': 1e6, million: 1e6, b: 1e9, 'میلیارد': 1e9, 'ملیارد': 1e9, billion: 1e9 };
  var NUM = '(-?\\d+(?:\\.\\d+)?)\\s*(k|m|b|هزار|هەزار|thousand|میلیون|ملیون|ملیۆن|million|میلیارد|ملیارد|billion)?(?![a-z])';
  function val(m, i) { var v = +m[i]; var u = m[i + 1]; if (u) v *= MUL[u.toLowerCase()] || 1; return v; }
  function loc() { return LG === 'en' ? 'en-US' : LG === 'ckb' ? 'ar-IQ' : 'fa-IR'; }
  function dp(v) { var a = Math.abs(v); return a >= 1000 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 5 : a >= 0.0001 ? 7 : 10; }
  function N(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var x = Number(v), dd = d === undefined ? dp(x) : d;
    var s = x.toLocaleString(loc(), { maximumFractionDigits: dd, minimumFractionDigits: 0 });
    return "<span dir='ltr' class='ax-n'>" + s + '</span>';
  }
  function MD(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var b = Math.abs(v) >= 1e9, x = b ? v / 1e9 : v / 1e6;
    if (LG === 'en') return N(x, 1).replace('</span>', (b ? 'B' : 'M') + ' $</span>');
    return N(x, 1) + (b ? W(' میلیارد دلار', ' ملیار دۆلار') : W(' میلیون دلار', ' ملیۆن دۆلار'));
  }
  function P(v, d) { return N(v, d === undefined ? 2 : d).replace('</span>', '%</span>'); }
  function SP(v, d) { var s = N(v, d === undefined ? 2 : d); return v > 0 ? s.replace("'ax-n'>", "'ax-n'>+") : s; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------------------------------------------------------- answer blocks */
  function box(title, rows, how, extra) {
    var h = "<div class='ax'><b class='ax-h'>" + title + '</b>';
    if (rows && rows.length) h += "<div class='ax-g'>" + rows.map(function (r) {
      return "<div class='ax-r" + (r[2] ? ' ax-' + r[2] : '') + "'><span>" + r[0] + '</span><b>' + r[1] + '</b></div>';
    }).join('') + '</div>';
    if (extra) h += "<div class='ax-x'>" + extra + '</div>';
    if (how && how.length) h += "<details class='ax-how'><summary>" + W('روش محاسبه', 'ڕێگای ژماردن', 'How it was calculated') + '</summary><ol>' +
      how.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol></details>';
    return h + '</div>';
  }
  function out(html, u, label, tag) { return { html: html, u: u || '', label: label || '', tag: tag || '' }; }
  var NFA = function () { return "<div class='ax-nfa'>" + W('توصیهٔ مالی نیست؛ تصمیم و مسئولیت با خودتان است.', 'ئامۆژگاریی دارایی نییە؛ بڕیار و بەرپرسیارێتی هی خۆتە.', 'Not financial advice; the decision and the responsibility are yours.') + '</div>'; };

  /* ---------------------------------------------------------------- fetch with a time limit and a short cache */
  var CACHE = {};
  function getJSON(url, ms, keep) {
    var c = CACHE[url];
    if (c && Date.now() - c.at < (keep || 20000)) return c.p;
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 6000);
    var p = fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      clearTimeout(tm); if (!r.ok) throw new Error('http ' + r.status); return r.json();
    }, function (e) { clearTimeout(tm); throw e; });
    CACHE[url] = { at: Date.now(), p: p };
    p.catch(function () { if (CACHE[url] && CACHE[url].p === p) delete CACHE[url]; });
    return p;
  }
  var BN = 'https://data-api.binance.vision/api/v3/';

  /* ---------------------------------------------------------------- coins and currencies people name */
  var NAMES = {
    BTC: 'بیت کوین|بیتکوین|بیت‌کوین|بیتکۆین|بیت کۆین|bitcoin|btc|بی تی سی',
    ETH: 'اتریوم|اتریم|ایتریوم|ئیتریۆم|ئێتریۆم|ethereum|eth|اتر',
    SOL: 'سولانا|سۆلانا|solana|sol', BNB: 'بی ان بی|بایننس کوین|bnb|binance coin', XRP: 'ریپل|ڕیپڵ|ریپڵ|xrp|ripple',
    DOGE: 'دوج کوین|دوجکوین|دوج|دۆج|dogecoin|doge', ADA: 'کاردانو|کاردانۆ|cardano|ada', AVAX: 'آوالانچ|اوالانچ|avalanche|avax',
    LINK: 'چین لینک|چینلینک|چەینلینک|chainlink', DOT: 'پولکادات|پولکادوت|polkadot', TRX: 'ترون|ترۆن|tron|trx',
    LTC: 'لایت کوین|لایتکوین|litecoin|ltc', TON: 'تون کوین|تونکوین|تون|تۆن|toncoin|ton', SHIB: 'شیبا|شیبا اینو|shiba|shib',
    PEPE: 'پپه|پیپی|pepe', SUI: 'سویی|سوئی|sui', NEAR: 'نیر پروتکل|near protocol', APT: 'اپتوس|aptos|apt',
    ARB: 'آربیتروم|اربیتروم|arbitrum|arb', OP: 'آپتیمیزم|اپتیمیزم|optimism', UNI: 'یونی سواپ|یونیسواپ|uniswap',
    ATOM: 'کازماس|کاسموس|cosmos|atom', HYPE: 'هایپرلیکوئید|هایپر لیکوئید|hyperliquid|hype', ZEC: 'زی کش|زیکش|zcash|zec',
    BCH: 'بیت کوین کش|بیتکوین کش|bitcoin cash|bch', ETC: 'اتریوم کلاسیک|ethereum classic|etc', XLM: 'استلار|stellar|xlm',
    FIL: 'فایل کوین|فایلکوین|filecoin|fil', AAVE: 'آوه|aave', INJ: 'اینجکتیو|injective|inj', TAO: 'بیتنسور|bittensor|tao',
    RENDER: 'رندر|render', FET: 'فچ|fetch ai|fet', WLD: 'ورلد کوین|ورلدکوین|worldcoin|wld', HBAR: 'هدرا|hedera|hbar',
    ALGO: 'الگورند|algorand|algo', ICP: 'اینترنت کامپیوتر|internet computer|icp', TRUMP: 'ترامپ|trump', WIF: 'داگ ویف هت|dogwifhat|wif',
    BONK: 'بونک|bonk', ENA: 'اتنا|ethena|ena', ONDO: 'اوندو|ondo', PENGU: 'پنگو|pudgy penguins|pengu', XAUT: 'تتر گلد|tether gold|xaut',
    POL: 'پالیگان|پولیگان|polygon|matic|pol', DASH: 'دش|dash', LDO: 'لیدو|lido|ldo', CRV: 'کرو|curve|crv', SEI: 'سی ای|sei',
    TIA: 'سلستیا|celestia', STX: 'استکس|stacks|stx', JTO: 'جیتو|jito|jto', PYTH: 'پایت|pyth', CAKE: 'پنکیک سواپ|pancakeswap',
    FLOKI: 'فلوکی|floki', NOT: 'نات کوین|notcoin', GALA: 'گالا|gala', SAND: 'سندباکس|sandbox', MANA: 'دسنترالند|decentraland',
    AXS: 'اکسی|axie|axs', APE: 'ایپ کوین|apecoin', QNT: 'کوانت|quant|qnt', XMR: 'مونرو|monero|xmr', EOS: 'ایاس|eos',
    VET: 'وی چین|vechain|vet', THETA: 'تتا|theta', GRT: 'گراف|the graph|grt', FTM: 'فانتوم|fantom|ftm', S: 'سونیک|sonic'
  };
  /* symbols that are also everyday words: they count only when typed in capitals or with a $ */
  var AMBIG = { OP: 1, ONE: 1, RE: 1, GAS: 1, ACT: 1, CHIP: 1, FF: 1, SENT: 1, MEGA: 1, NIGHT: 1, PUMP: 1, MEME: 1, NEAR: 1, DOT: 1, LINK: 1, UNI: 1, APE: 1, CAKE: 1, RARE: 1, MOVE: 1, SKY: 1, AR: 1, ZK: 1, MON: 1, PORTAL: 1, KITE: 1, HUMA: 1, NOT: 1, S: 1, ETC: 1, EOS: 1, SAND: 1, ALLO: 1, ZEN: 1, PLUME: 1, INIT: 1, SPK: 1, BREV: 1, TRB: 1, VANA: 1, EUL: 1, AERO: 1, RAY: 1, MMT: 1, PARTI: 1, OPG: 1, FIL: 1, TAO: 1, SEI: 1, SUI: 1, TON: 1, POL: 1, TIA: 1 };
  var STOCK = /^(SOXL|NVDA|KORU|MSTR|ANT|MU|SNDK|SPCX|SOXS|GOOGL|CRCL|SKHY|QQQ|SNXX|NBIS|INTC|TQQQ|BMNR|EWY|COIN|TSLA|BNC|CYPH|MUU|DRAM|LITE|AMD|CBRS|INTW|FRHC|MINIMAX|SQQQ|TSM|IREN|QNT)B$/;
  var NOTCOIN = { RWUSD: 1, MARSCOIN: 1 };
  var NAME_RE = null, SYMS = null;
  function nameRe() {
    if (NAME_RE) return NAME_RE;
    var list = [];
    Object.keys(NAMES).forEach(function (s) { NAMES[s].split('|').forEach(function (n) { list.push([n, s]); }); });
    list.sort(function (a, b) { return b[0].length - a[0].length; });
    NAME_RE = list;
    return list;
  }
  function wordAt(t, w) {
    var i = -1, from = 0;
    while ((i = t.indexOf(w, from)) >= 0) {
      var a = i === 0 || /[\s\d$،,.?؟!:()]/.test(t[i - 1]), b = i + w.length >= t.length || /[\s\d،,.?؟!:()یشهـی]/.test(t[i + w.length]);
      if (a && b) return i; from = i + 1;
    }
    return -1;
  }
  /* every coin named in the text, in the order they appear: [{s:'BTC', at: 12}] */
  function coinsIn(raw) {
    var t = pre(raw).toLowerCase(), found = [], used = [];
    nameRe().forEach(function (p) {
      var n = p[0]; if (n.length < 3 && !/^[a-z]+$/.test(n)) return;
      if (/^[a-z]+$/.test(n) && AMBIG[p[1]] && n === p[1].toLowerCase()) return;   /* checked against capitals below */
      var i = wordAt(t, n);
      if (i >= 0 && !used.some(function (u) { return i < u[1] && i + n.length > u[0]; })) { used.push([i, i + n.length]); found.push({ s: p[1], at: i }); }
    });
    /* symbols in capitals (or $sol): any of the site's coins, or any other ticker-shaped word */
    var orig = pre(raw), re = /\$?\b([A-Za-z][A-Za-z0-9]{1,9})\b/g, m;
    while ((m = re.exec(orig))) {
      var w = m[1], up = w.toUpperCase(), dollar = m[0][0] === '$';
      if (found.some(function (f) { return f.s === up; })) continue;
      var caps = w === up && /[A-Z]/.test(w), known = SYMS && SYMS[up];
      if (/^(USD|USDT|USDC|IRT|IRR|TOMAN|RSI|ATR|EMA|SMA|MA|TP|SL|PNL|ROE|RR|DCA|ETF|API|APP|FAQ|BOT|UTC|OCO|ODM|FOMC|CPI|AI|VPN|NFT|DEX|CEX|KYC|ID|OK|X|PDF|TV|IR|EUR|GBP|TRY|IQD|AED|AFN|RUB|LONG|SHORT|BUY|SELL|BTCUSDT|H|D|W|M|K|B)$/.test(up)) continue;
      if (/^(1H|4H|1D|1W|15M|30M|\d+X)$/.test(up)) continue;
      if (known && (!AMBIG[up] || caps || dollar)) found.push({ s: up, at: m.index });
      else if (!known && (caps || dollar) && up.length >= 2) found.push({ s: up, at: m.index, guess: 1 });
      else if (!known && NAMES[up] && !AMBIG[up]) found.push({ s: up, at: m.index });
    }
    found.sort(function (a, b) { return a.at - b.at; });
    return found;
  }
  var FIAT = [
    ['IRT', 'تومان|تومن|toman|تمەن|تمن|تومانی'], ['IRR', 'ریال|rial|ڕیاڵ'], ['USD', 'دلار|دلاری|dollar|dollars|usd|دۆلار|\\$'],
    ['USDT', 'تتر|usdt|tether|تەتەر'], ['IQD', 'دینار|dinar|iqd|دینارى'], ['TRY', 'لیر|لیره|lira|try'], ['EUR', 'یورو|euro|eur|€|یۆرۆ'],
    ['AED', 'درهم|dirham|aed'], ['GBP', 'پوند|pound|gbp|£'], ['RUB', 'روبل|ruble|rub'], ['AFN', 'افغانی|afghani|afn'], ['CNY', 'یوان|yuan|cny'],
    ['JPY', 'ین|yen|jpy'], ['INR', 'روپیه|rupee|inr'], ['CAD', 'دلار کانادا|canadian dollar|cad'], ['SAR', 'ریال سعودی|riyal|sar'], ['KWD', 'دینار کویت|kwd'], ['CHF', 'فرانک|franc|chf']
  ];
  /* the currencies named in the text, in order */
  function fiatsIn(raw) {
    var t = pre(raw).toLowerCase(), f = [];
    FIAT.forEach(function (c) {
      c[1].split('|').forEach(function (w) {
        var i = w === '\\$' ? t.indexOf('$') : wordAt(t, w);
        if (i >= 0 && !f.some(function (x) { return x.c === c[0]; })) f.push({ c: c[0], at: i, w: w });
      });
    });
    /* «دلار کانادا» is CAD, not USD */
    if (f.some(function (x) { return x.c === 'CAD'; })) f = f.filter(function (x) { return x.c !== 'USD'; });
    if (f.some(function (x) { return x.c === 'SAR' || x.c === 'KWD'; })) f = f.filter(function (x) { return x.c !== 'IRR' && x.c !== 'IQD'; });
    var up = pre(raw), re = /\b([A-Z]{3})\b/g, m;
    while ((m = re.exec(up))) if (FXC.indexOf(m[1]) >= 0 && !f.some(function (x) { return x.c === m[1]; })) f.push({ c: m[1], at: m.index });
    f.sort(function (a, b) { return a.at - b.at; });
    return f;
  }
  var FXC = 'AED AFN ALL AMD ARS AUD AZN BAM BDT BHD BRL BYN CAD CHF CLP CNY COP CZK DKK DZD EGP EUR GBP GEL HKD HUF IDR ILS INR IQD ISK JOD JPY KES KGS KRW KWD KZT LBP LKR MAD MXN MYR NGN NOK NPR NZD OMR PHP PKR PLN QAR RON RSD RUB SAR SEK SGD SYP THB TJS TMT TND TRY TWD UAH UZS VND YER ZAR'.split(' ');
  var FNAME = {
    USD: ['دلار آمریکا', 'دۆلاری ئەمریکا', 'US dollar'], USDT: ['تتر', 'تەتەر', 'tether (USDT)'], IRT: ['تومان', 'تمەن', 'toman'], IRR: ['ریال', 'ڕیاڵ', 'rial'],
    IQD: ['دینار عراق', 'دیناری عێراق', 'Iraqi dinar'], TRY: ['لیر ترکیه', 'لیرەی تورکیا', 'Turkish lira'], EUR: ['یورو', 'یۆرۆ', 'euro'], AED: ['درهم امارات', 'دیرهەمی ئیمارات', 'UAE dirham'],
    GBP: ['پوند', 'پاوەند', 'pound'], RUB: ['روبل', 'ڕۆبڵ', 'ruble'], AFN: ['افغانی', 'ئەفغانی', 'afghani'], CNY: ['یوان', 'یوان', 'yuan'], JPY: ['ین', 'ین', 'yen'], INR: ['روپیه', 'ڕوپیە', 'rupee'], CAD: ['دلار کانادا', 'دۆلاری کەنەدا', 'Canadian dollar']
  };
  function fname(c) { var n = FNAME[c]; return n ? W(n[0], n[1], n[2]) : c; }

  /* ---------------------------------------------------------------- prices */
  function marketJSON() { return getJSON('/data/market.json', 8000, 60000); }
  function siteCoins() {
    return marketJSON().then(function (m) {
      SYMS = SYMS || {}; (m && m.coins || []).forEach(function (c) { SYMS[c.coin] = 1; }); return m;
    }, function () { return null; });
  }
  /* the price of one coin in tether: Binance's live 24h ticker first, the site's own market file if Binance is out of reach */
  function price(sym) {
    return getJSON(BN + 'ticker/24hr?symbol=' + encodeURIComponent(sym) + 'USDT', 5000).then(function (t) {
      if (!t || !(+t.lastPrice > 0)) throw new Error('none');
      return { s: sym, p: +t.lastPrice, ch: +t.priceChangePercent, hi: +t.highPrice, lo: +t.lowPrice, qv: +t.quoteVolume, src: 'binance', at: Date.now() };
    }).catch(function () {
      return marketJSON().then(function (m) {
        var c = (m && m.coins || []).filter(function (x) { return x.coin === sym; })[0];
        if (!c) throw new Error('unknown');
        return { s: sym, p: +c.price, ch: +c.chg24, hi: null, lo: null, qv: +c.qvol || null, src: 'site', at: Date.parse(m.updated_at) || null };
      });
    });
  }
  /* how many USDT one unit of a currency is worth */
  var RATES = {};
  function usdPerUsdt() {
    return getJSON('/data/fx/USDT.json', 8000, 600000).then(function (j) { var v = j && j.v && j.v[j.v.length - 1]; return v > 0.5 && v < 1.5 ? v : 1; }, function () { return 1; });
  }
  function tomanPerUsdt() {
    if (RATES.irt && Date.now() - RATES.irt.at < 120000) return Promise.resolve(RATES.irt);
    return getJSON('https://api.tgju.org/v1/market/indicator/today-table-data/crypto-tether-irr?start=0&length=1', 6000).then(function (j) {
      var r = j && j.data && j.data[0], p = r && +String(r[0]).replace(/[^\d.]/g, '');
      if (!(p > 0)) throw new Error('bad');
      return (RATES.irt = { v: p / 10, src: 'tgju', at: Date.now() });
    }).catch(function () {
      return getJSON('/data/iran_daily.json', 8000, 600000).then(function (j) {
        var s = j && j.series && j.series.USDT, k = s && Object.keys(s).sort().pop();
        if (!k) throw new Error('none');
        return (RATES.irt = { v: +s[k], src: 'site', day: k, at: Date.now() });
      });
    });
  }
  function fxPerUsd(c) {
    return getJSON('/data/fx/latest.json', 8000, 600000).then(function (j) {
      var r = j && j.r && j.r[c]; var v = r && +r[r.length - 1]; if (!(v > 0)) throw new Error('no rate'); return { v: v, at: j.at };
    });
  }
  /* USDT per one unit of a currency */
  function usdtPer(c) {
    if (c === 'USDT') return Promise.resolve({ v: 1 });
    if (c === 'USD') return usdPerUsdt().then(function (u) { return { v: 1 / u, note: 'usd' }; });
    if (c === 'IRT') return tomanPerUsdt().then(function (r) { return { v: 1 / r.v, src: r.src, day: r.day }; });
    if (c === 'IRR') return tomanPerUsdt().then(function (r) { return { v: 1 / (r.v * 10), src: r.src, day: r.day }; });
    return Promise.all([fxPerUsd(c), usdPerUsdt()]).then(function (r) { return { v: 1 / (r[0].v * r[1]), src: 'fx', at: r[0].at }; });
  }

  /* ---------------------------------------------------------------- candles, ATR, swings */
  var TFS = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
  function tfIn(t) {
    if (/(15 ?(m|دقیقه|min|خولەک))/.test(t)) return '15m';
    if (/(4 ?(h|ساعت|ساعته|کاتژمێر|hour)|چهار ساعت|چار کاتژمێر)/.test(t)) return '4h';
    if (/(1 ?(h|ساعته|کاتژمێر)|یک ساعت|ساعتی|hourly|کاتژمێری)/.test(t)) return '1h';
    if (/(روزانه|daily|1 ?d\b|یک روزه|ڕۆژانە|میان ?مدت)/.test(t)) return '1d';
    if (/(هفتگی|weekly|1 ?w\b|هەفتانە|بلند ?مدت)/.test(t)) return '1w';
    if (/(کوتاه ?مدت|اسکالپ|scalp|کورت ?ماوە)/.test(t)) return '1h';
    return null;
  }
  function tfName(tf) { return { '15m': W('۱۵ دقیقه', '١٥ خولەک', '15-minute'), '1h': W('۱ ساعته', '١ کاتژمێری', '1-hour'), '4h': W('۴ ساعته', '٤ کاتژمێری', '4-hour'), '1d': W('روزانه', 'ڕۆژانە', 'daily'), '1w': W('هفتگی', 'هەفتانە', 'weekly') }[tf]; }
  function bnKlines(sym, tf) {
    return getJSON(BN + 'klines?symbol=' + encodeURIComponent(sym) + 'USDT&interval=' + tf + '&limit=200', 6000, 60000).then(function (a) {
      if (!Array.isArray(a) || a.length < 30) throw new Error('few');
      return { src: 'binance', b: a.map(function (k) { return [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]; }) };
    });
  }
  function storeKlines(sym, tf) {
    return getJSON('/data/ohlc/index.json', 8000, 600000).then(function (ix) {
      var e = ix && ix.s && ix.s[sym] && ix.s[sym][tf]; if (!e) throw new Error('not stored');
      var y = new Date(e[1] * 1000).getUTCFullYear();
      var get = function (yy) { return getJSON('/data/ohlc/' + sym + '/' + tf + '/' + yy + '.json', 8000, 600000).catch(function () { return []; }); };
      return Promise.all([get(y - 1), get(y)]).then(function (r) {
        var b = r[0].concat(r[1]).map(function (k) { return [k[0], +k[1], +k[2], +k[3], +k[4]]; });
        if (b.length < 30) throw new Error('few');
        return { src: 'store', b: b.slice(-200) };
      });
    });
  }
  function klines(sym, tf) { return bnKlines(sym, tf).catch(function () { return storeKlines(sym, tf); }); }
  function atr(b, n) {
    n = n || 14; if (b.length < n + 2) return null;
    var tr = [], a = 0;
    for (var i = 1; i < b.length; i++) tr.push(Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - b[i - 1][4]), Math.abs(b[i][3] - b[i - 1][4])));
    for (i = 0; i < n; i++) a += tr[i]; a /= n;
    for (i = n; i < tr.length; i++) a = (a * (n - 1) + tr[i]) / n;
    return a;
  }
  /* the nearest swing low below (long) or swing high above (short) the entry: a bar whose low is the lowest of the
     3 bars on each side, looking back up to 80 bars */
  function swing(b, side, entry) {
    var k = 3;
    for (var i = b.length - 1 - k; i >= Math.max(k, b.length - 80); i--) {
      var ok = true, v = side === 'short' ? b[i][2] : b[i][3];
      for (var j = i - k; j <= i + k && ok; j++) if (j !== i) ok = side === 'short' ? b[j][2] <= v : b[j][3] >= v;
      if (ok && (side === 'short' ? v > entry : v < entry)) return { v: v, t: b[i][0], ago: b.length - 1 - i };
    }
    return null;
  }

  /* ---------------------------------------------------------------- calculator */
  function mathText(t) {
    var s = ' ' + t.toLowerCase() + ' ';
    s = s.replace(/(ضرب ?در|ضربدر|ضرب|times|multiplied by|لێکدان|جارانی)/g, '*').replace(/(تقسیم ?بر|تقسیم|divided by|over|دابەش ?بە|بەش ?بە)/g, '/')
      .replace(/(به ?علاوه|بعلاوه|plus|بە ?اضافە|زائد|و ?اضافه)/g, '+').replace(/(منهای|منها|minus|کەم ?کراو|لێدەرکردن)/g, '-')
      .replace(/(به ?توان|توان|to the power of|power|squared)/g, function (m) { return m === 'squared' ? '^2' : '^'; })
      .replace(/(جذر|رادیکال|ریشه ?دوم|ریشه|sqrt|square root of|√|ڕەگی ?دووجا|ڕەگ)/g, ' sqrt ')
      .replace(/(\d)\s*x\s*(\d)/g, '$1*$2');
    s = s.replace(/(حساب ?کن|حسابش ?کن|محاسبه ?کن|بکن|چند ?می ?شود|چند ?میشه|چند ?میشود|چنده|چقدر ?میشه|چقدره|چقدر|میشه|می ?شود|است|هست|حاصل|جواب|calculate|compute|what ?is|whats|what's|equals|=|\?|؟|چەند ?دەکات|دەکاتە|چەندە|بژمێرە|ژمێرە)/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }
  function evalMath(s) {
    var i = 0, src = s.replace(/\s+/g, '');
    function peek() { return src[i]; }
    function num() {
      var m = /^\d+(?:\.\d+)?/.exec(src.slice(i)); if (!m) throw new Error('num'); i += m[0].length;
      var v = +m[0]; if (src[i] === '%') { i++; return { v: v / 100, pct: v }; } return { v: v };
    }
    function prim() {
      var c = peek();
      if (c === '(') { i++; var v = add(); if (src[i] !== ')') throw new Error(')'); i++; return { v: v.v }; }
      if (c === '-') { i++; var u = pow(); return { v: -u.v }; }
      if (c === '+') { i++; return pow(); }
      if (src.slice(i, i + 4) === 'sqrt') { i += 4; var r = pow(); if (r.v < 0) throw new Error('neg'); return { v: Math.sqrt(r.v), sq: 1 }; }
      return num();
    }
    function pow() { var b = prim(); if (peek() === '^') { i++; var e = pow(); return { v: Math.pow(b.v, e.v) }; } return b; }
    function mul() {
      var a = pow();
      while (peek() === '*' || peek() === '/') { var o = src[i++], b = pow(); if (o === '/' && b.v === 0) throw new Error('div0'); a = { v: o === '*' ? a.v * b.v : a.v / b.v }; }
      return a;
    }
    function add() {
      var a = mul();
      while (peek() === '+' || peek() === '-') {
        var o = src[i++], b = mul();
        a = b.pct !== undefined ? { v: a.v * (1 + (o === '+' ? 1 : -1) * b.v) } : { v: o === '+' ? a.v + b.v : a.v - b.v };
      }
      return a;
    }
    var r = add(); if (i !== src.length) throw new Error('rest'); return r.v;
  }
  function calc(t) {
    var s = mathText(t);
    if (!/\d/.test(s) || !/^[\d\s.+\-*/^()%sqrt]+$/.test(s) || !/[+\-*/^]|sqrt|\d\s*%\s*$/.test(s.replace(/^-/, ''))) return null;
    if (/^\d+(\.\d+)?$/.test(s)) return null;
    try { var v = evalMath(s); } catch (e) { return null; }
    if (!isFinite(v)) return null;
    var shown = s.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/sqrt\s*/g, '√').replace(/\^/g, ' ^ ').replace(/\s+/g, ' ');
    return out(box(W('ماشین‌حساب', 'ژمێرەر', 'Calculator'), [[ "<span dir='ltr'>" + esc(shown) + ' =</span>', N(v, Math.abs(v) < 1 ? 10 : 6), 'big']]), '', '', 'calc');
  }
  function percent(t) {
    var R = NUM, m, ft = t.toLowerCase();
    /* «از ۸۰ به ۱۰۰ چند درصد» / from 80 to 100 */
    m = new RegExp('(?:از|from|لە)\\s*' + R + '\\s*(?:به|تا|to|بۆ|بە)\\s*' + R).exec(ft);
    if (m && /(درصد|%|percent|تغییر|change|رشد|افت|سود|ضرر|ریزش|لەسەدا|سەدی)/.test(ft)) {
      var a = val(m, 1), b = val(m, 3); if (!a) return null;
      var ch = (b / a - 1) * 100;
      return out(box(W('درصد تغییر', 'ڕێژەی گۆڕان', 'Percentage change'), [[N(a) + ' → ' + N(b), SP(ch, 2).replace('</span>', '%</span>'), ch >= 0 ? 'up' : 'dn']],
        [W('تغییر = (عدد دوم ÷ عدد اول − ۱) × ۱۰۰', 'گۆڕان = (ژمارەی دووەم ÷ یەکەم − ١) × ١٠٠', 'change = (second ÷ first − 1) × 100'),
         W('برای برگشت از ' + N(b) + ' به ' + N(a) + ' لازم است: ', 'بۆ گەڕانەوە لە ' + N(b) + ' بۆ ' + N(a) + ': ', 'To go back from ' + N(b) + ' to ' + N(a) + ': ') + SP((a / b - 1) * 100, 2).replace('</span>', '%</span>')]), '/tools/#recovery', W('جبران ضرر: چقدر سود لازم است؟', 'قەرەبووی زیان', 'Loss recovery calculator'), 'calc');
    }
    /* «۵۰ چند درصد ۲۰۰» / 50 is what percent of 200 */
    m = new RegExp(R + '\\s*(?:از|of)?\\s*' + R + '\\s*(?:چند ?درصد|چه ?درصد|چند ?٪)').exec(ft) || new RegExp(R + '\\s*(?:چند ?درصد|چه ?درصدی|چند ?٪|is what percent(?:age)? of|what percent of|چەند لەسەدی)\\s*(?:از)?\\s*' + R).exec(ft);
    if (m) {
      var x1 = val(m, 1), x2 = val(m, 3);
      if (/^\s*\S+\s*(?:از|of)\s/.test(m[0]) && /(?:از|of)/.test(m[0]) && /چند ?درصد|چه ?درصد/.test(m[0]) && m.index === new RegExp(R + '\\s*(?:از|of)?\\s*' + R).exec(ft).index) { /* «۵۰ از ۲۰۰ چند درصد» */ }
      if (!x2) return null;
      return out(box(W('چند درصد؟', 'چەند لەسەد؟', 'What percent?'), [[N(x1) + ' ÷ ' + N(x2), P(x1 / x2 * 100, 4), 'big']], [W('درصد = بخش ÷ کل × ۱۰۰', 'لەسەد = بەش ÷ هەموو × ١٠٠', 'percent = part ÷ whole × 100')]), '', '', 'calc');
    }
    /* «۱۰۰ با ۲۰ درصد تخفیف/سود» */
    m = new RegExp(R + '\\s*(?:با|\\+|with|بە)\\s*' + R + '\\s*(?:%|درصد|percent|لەسەد)\\s*(\\S+)?').exec(ft);
    if (m && m[5]) {
      var base = val(m, 1), p = val(m, 3), down = /(تخفیف|کاهش|ضرر|افت|ریزش|کم|discount|off|loss|down|decrease|داشکان|زیان|دابەزین)/.test(m[5]), upw = /(سود|افزایش|رشد|اضافه|بیشتر|gain|profit|up|increase|more|markup|قازانج|زیادبوون)/.test(m[5]);
      if (down || upw) {
        var r = base * (1 + (down ? -1 : 1) * p / 100);
        return out(box(W('حساب درصد', 'ژماردنی لەسەد', 'Percentage'), [[N(base) + (down ? ' − ' : ' + ') + P(p, 4), N(r), 'big'], [W('مقدار تغییر', 'بڕی گۆڕان', 'Amount'), N(base * p / 100)]]), '', '', 'calc');
      }
    }
    /* «۲۰ درصد ۵۰۰» / 20% of 500 */
    m = new RegExp(R + '\\s*(?:%|درصد|percent|لەسەد|لەسەدی)\\s*(?:از|of|ی|ِ|کل)?\\s*' + R).exec(ft) || new RegExp('(?:لەسەدا|سەدا)\\s*' + R + '\\s*(?:ی)?\\s*' + R).exec(ft);
    if (m) {
      var pp = val(m, 1), bb = val(m, 3);
      return out(box(W('حساب درصد', 'ژماردنی لەسەد', 'Percentage'), [[P(pp, 4) + ' × ' + N(bb), N(pp * bb / 100), 'big']], [W('حاصل = درصد × عدد ÷ ۱۰۰', 'ئەنجام = لەسەد × ژمارە ÷ ١٠٠', 'result = percent × number ÷ 100')]), '', '', 'calc');
    }
    return null;
  }

  /* ---------------------------------------------------------------- trade maths */
  function lab(t, re, opt) {
    var m = new RegExp('(?:' + re + ')\\s*(?:قیمت|price|=|:|در|at|of|ی|برابر|روی|on|بە|لە)?\\s*(?:=|:)?\\s*\\$?\\s*' + NUM + '\\s*(%|درصد|percent|لەسەد)?').exec(t);
    if (!m) return null;
    var v = val(m, 1); return opt && opt.pct ? { v: v, pct: !!m[3] } : v;
  }
  var L_CAP = 'سرمایه|سرمایه ام|سرمایم|موجودی|بالانس|کل حساب|حسابم|balance|capital|account|equity|سەرمایە|باڵانس';
  var L_RISK = 'ریسک|risk|مەترسی|ڕیسک';
  var L_ENTRY = 'قیمت ورود|نقطه ورود|ورود|انتری|خرید در|خرید|entry|enter|buy at|bought at|open at|چوونە ?ژوورەوە|چوونە|کڕین';
  var L_STOP = 'حد ضرر|حدضرر|حد زیان|استاپ ?لاس|استاپ|stop ?loss|stop|sl|حدی زیان|ستۆپ';
  var L_TP = 'حد سود|تارگت|هدف|تی ?پی|take ?profit|target|tp|ئامانج|تارگێت';
  var L_EXIT = 'قیمت خروج|خروج|فروش در|بستن در|exit|close at|sold at|sell at|دەرچوون';
  var L_LEV = 'اهرم|لوریج|لورج|leverage|lev|لێڤەرێج|لیڤەرج';
  var L_MARGIN = 'مارجین|margin|مارژین';
  function sideIn(t) {
    if (/(شورت|فروش|short|sell|کورت|شۆرت)/.test(t)) return 'short';
    if (/(لانگ|خرید|long|buy|لۆنگ|کڕین)/.test(t)) return 'long';
    return null;
  }
  function levIn(t) {
    var v = lab(t, L_LEV); if (v) return v;
    var m = /(\d+(?:\.\d+)?)\s*x(?![a-z])/.exec(t) || /\bx\s*(\d+(?:\.\d+)?)/.exec(t) || /(\d+(?:\.\d+)?)\s*(?:برابر|ضرب)/.exec(t);
    return m ? +m[1] : null;
  }
  function trade(t) {
    var entry = lab(t, L_ENTRY), stop = lab(t, L_STOP), tp = lab(t, L_TP), exit = lab(t, L_EXIT), lev = levIn(t), cap = lab(t, L_CAP), rk = lab(t, L_RISK, { pct: 1 }), mg = lab(t, L_MARGIN);
    var liqAsk = /(لیکویید|لیکوئید|لیکوید|liquidat|liq\b|لیکویید|لیکوید|تصفیه|لیکویدەیشن)/.test(t);
    if (!entry && !stop && !exit && !(lev && liqAsk)) return null;
    var side = sideIn(t);
    if (!side && entry && stop) side = stop < entry ? 'long' : 'short';
    if (!side && entry && tp) side = tp > entry ? 'long' : 'short';
    side = side || 'long';
    var sg = side === 'short' ? -1 : 1, SN = side === 'short' ? W('شورت (فروش)', 'شۆرت (فرۆشتن)', 'short') : W('لانگ (خرید)', 'لۆنگ (کڕین)', 'long');
    lev = lev && lev >= 1 && lev <= 200 ? lev : 1;
    CTX.side = side;
    if (entry) CTX.entry = entry;
    if (cap) CTX.cap = cap;

    /* liquidation price only */
    if (entry && lev > 1 && !stop && (liqAsk || !exit)) {
      var mmr = 0.005, liq = side === 'short' ? entry * (1 + 1 / lev) / (1 + mmr) : entry * (1 - 1 / lev) / (1 - mmr);
      return out(box(W('قیمت تقریبی لیکویید شدن', 'نرخی نزیکەیی لیکویدەیشن', 'Approximate liquidation price'),
        [[W('جهت', 'ئاراستە', 'Side'), SN], [W('ورود', 'چوونە', 'Entry'), N(entry)], [W('اهرم', 'لێڤەرێج', 'Leverage'), N(lev, 2) + '×'],
         [W('قیمت لیکویید', 'نرخی لیکویدەیشن', 'Liquidation'), N(liq), 'big'], [W('فاصله تا لیکویید', 'دووری', 'Distance'), P(Math.abs(liq / entry - 1) * 100)]],
        [W('مدل USDT-M ایزوله، نرخ نگهداری ۰٫۵٪: لانگ = ورود × (۱ − ۱/اهرم) ÷ (۱ − ۰٫۰۰۵)، شورت = ورود × (۱ + ۱/اهرم) ÷ (۱ + ۰٫۰۰۵)', 'مۆدێلی ئیزۆلەی USDT-M، ڕێژەی پاراستن ٠٫٥٪', 'Isolated USDT-M, maintenance rate 0.5%: long = entry × (1 − 1/lev) ÷ (1 − 0.005), short = entry × (1 + 1/lev) ÷ (1 + 0.005)'),
         W('صرافی‌ها پله‌ای حساب می‌کنند؛ عدد واقعی کمی فرق دارد.', 'ئاڵوگۆڕەکان پلەیی دەژمێرن.', 'Exchanges use tiers; the real figure differs a little.')]) + NFA(), '/tools/#liq', W('ماشین‌حساب قیمت لیکویید', 'ژمێرەری لیکویدەیشن', 'Liquidation calculator'), 'calc');
    }

    /* profit or loss of a trade */
    if (entry && exit && !stop) {
      var mv = (exit / entry - 1) * 100 * sg, size = mg ? mg * lev : (cap ? cap * lev : null);
      var rows = [[W('جهت', 'ئاراستە', 'Side'), SN], [W('حرکت قیمت به نفع شما', 'جووڵە بە قازانجی تۆ', 'Move in your favour'), SP(mv), mv >= 0 ? 'up' : 'dn'],
        [W('سود/ضرر روی مارجین', 'قازانج/زیان لەسەر مارجین', 'Return on margin'), SP(mv * lev), mv >= 0 ? 'up' : 'dn']];
      if (size) rows.push([W('سود/ضرر به دلار', 'قازانج/زیان بە دۆلار', 'Profit/loss in $'), SP(size * mv / 100), mv >= 0 ? 'up' : 'dn']);
      if (lev > 1) rows.splice(1, 0, [W('اهرم', 'لێڤەرێج', 'Leverage'), N(lev, 2) + '×']);
      if (lev > 1 && mv * lev <= -90) rows.push([W('هشدار', 'ئاگاداری', 'Warning'), W('با این اهرم، پوزیشن پیش از رسیدن به این قیمت لیکویید می‌شود و کل مارجین از دست می‌رود.', 'بەم لێڤەرێجە پێش گەیشتن بەم نرخە لیکوید دەبێت.', 'At this leverage the position is liquidated before that price, and the whole margin is lost.'), 'dn']);
      return out(box(W('سود و ضرر معامله', 'قازانج و زیانی مامەڵە', 'Trade profit and loss'), rows,
        [W('حرکت = (خروج ÷ ورود − ۱) × ۱۰۰' + (side === 'short' ? '، برای شورت برعکس' : ''), 'جووڵە = (دەرچوون ÷ چوونە − ١) × ١٠٠', 'move = (exit ÷ entry − 1) × 100' + (side === 'short' ? ', reversed for a short' : '')),
         W('بازده روی مارجین = حرکت × اهرم؛ کارمزد و فاندینگ حساب نشده.', 'گەڕانەوە = جووڵە × لێڤەرێج؛ کرێ حساب نەکراوە.', 'return on margin = move × leverage; fees and funding not included.')]) + NFA(), '/tools/#pnl', W('ماشین‌حساب سود و ضرر فیوچرز', 'ژمێرەری قازانج و زیان', 'Futures PnL calculator'), 'calc');
    }

    if (!(entry && stop)) return null;
    if ((side === 'long' && stop >= entry) || (side === 'short' && stop <= entry)) {
      return out(box(W('حد ضرر در جهت اشتباه است', 'حەدی زیان لە ئاراستەی هەڵەدایە', 'The stop is on the wrong side'), [],
        null, W('برای ' + SN + ' حد ضرر باید ' + (side === 'long' ? 'زیر' : 'بالای') + ' قیمت ورود باشد. ورود ' + N(entry) + ' و حد ضرر ' + N(stop) + ' نوشته‌اید.',
          'بۆ ' + SN + ' حەدی زیان دەبێت ' + (side === 'long' ? 'خوار' : 'سەرو') + 'ی نرخی چوونە بێت.', 'For a ' + side + ' the stop must be ' + (side === 'long' ? 'below' : 'above') + ' the entry. You wrote entry ' + N(entry) + ' and stop ' + N(stop) + '.')), '', '', 'calc');
    }
    var dist = Math.abs(entry - stop), dpct = dist / entry * 100, rows2 = [[W('جهت', 'ئاراستە', 'Side'), SN], [W('فاصلهٔ حد ضرر', 'دووریی حەدی زیان', 'Stop distance'), P(dpct)]], how = [];
    how.push(W('فاصلهٔ حد ضرر = |ورود − حد ضرر| ÷ ورود × ۱۰۰ = ', 'دووری = |چوونە − حەد| ÷ چوونە × ١٠٠ = ', 'stop distance = |entry − stop| ÷ entry × 100 = ') + P(dpct));
    var riskUsd = null, riskPct = null;
    if (rk && rk.pct) riskPct = rk.v; else if (rk && !rk.pct) { if (rk.v <= 10 && cap) riskPct = rk.v; else riskUsd = rk.v; }
    if (cap && riskPct === null && riskUsd === null) { riskPct = 1; how.push(W('ریسک ننوشته بودید؛ ۱٪ سرمایه در نظر گرفتم (عدد رایج و محتاطانه).', 'ڕیسکت نەنووسی؛ ١٪ دانرا.', 'You gave no risk, so 1% of capital is used (a common, careful figure).')); }
    if (cap && riskPct !== null) riskUsd = cap * riskPct / 100;
    if (riskUsd) {
      var units = riskUsd / dist, notional = units * entry, margin = notional / lev;
      rows2.push([W('مبلغ در معرض ریسک', 'بڕی مەترسی', 'Amount at risk'), N(riskUsd, 2) + ' $']);
      rows2.push([W('حجم پوزیشن', 'قەبارەی پۆزیشن', 'Position size'), N(notional, 2) + ' $', 'big']);
      rows2.push([W('مقدار کوین', 'بڕی کۆین', 'Units'), N(units, units >= 100 ? 2 : 6)]);
      if (lev > 1) rows2.push([W('مارجین لازم با اهرم ', 'مارجینی پێویست بە لێڤەرێجی ', 'Margin at ') + N(lev, 2) + '×', N(margin, 2) + ' $']);
      if (cap && notional > cap * lev) rows2.push([W('هشدار', 'ئاگاداری', 'Warning'), W('حجم لازم از سرمایه × اهرم بیشتر است؛ حد ضرر را نزدیک‌تر یا ریسک را کمتر کنید.', 'قەبارە لە سەرمایە زیاترە.', 'Size is larger than capital × leverage; move the stop closer or lower the risk.'), 'dn']);
      how.push(W('حجم = مبلغ ریسک ÷ فاصلهٔ حد ضرر = ', 'قەبارە = بڕی ڕیسک ÷ دووری = ', 'size = risk amount ÷ stop distance = ') + N(riskUsd, 2) + ' ÷ ' + P(dpct) + ' = ' + N(notional, 2) + ' $');
      if (lev > 1) how.push(W('مارجین = حجم ÷ اهرم', 'مارجین = قەبارە ÷ لێڤەرێج', 'margin = size ÷ leverage'));
    }
    if (lev > 1) {
      var lq = side === 'short' ? entry * (1 + 1 / lev) / 1.005 : entry * (1 - 1 / lev) / 0.995;
      var before = side === 'short' ? lq <= stop : lq >= stop;
      rows2.push([W('لیکویید تقریبی', 'لیکویدەیشنی نزیکەیی', 'Approx. liquidation'), N(lq), before ? 'dn' : '']);
      if (before) rows2.push([W('خطر', 'مەترسی', 'Danger'), W('با این اهرم پیش از رسیدن به حد ضرر لیکویید می‌شوید؛ اهرم را کم کنید.', 'پێش حەدی زیان لیکویید دەبیت؛ لێڤەرێج کەم بکەرەوە.', 'You would be liquidated before the stop is hit; lower the leverage.'), 'dn']);
    }
    if (tp) {
      var rew = Math.abs(tp - entry), rr = rew / dist, be = 100 / (1 + rr);
      var wrongTp = side === 'long' ? tp <= entry : tp >= entry;
      if (!wrongTp) {
        rows2.push([W('ریسک به ریوارد', 'ڕیسک بۆ پاداشت', 'Risk : reward'), "<span dir='ltr' class='ax-n'>1 : " + rr.toLocaleString(loc(), { maximumFractionDigits: 2 }) + '</span>', rr >= 2 ? 'up' : rr < 1 ? 'dn' : '']);
        rows2.push([W('حداقل درصد برد برای سربه‌سر', 'کەمترین ڕێژەی بردنەوە', 'Win rate to break even'), P(be, 1)]);
        if (riskUsd) rows2.push([W('سود اگر هدف بخورد', 'قازانج ئەگەر ئامانج بگات', 'Profit at target'), SP(riskUsd * rr, 2).replace('</span>', ' $</span>'), 'up']);
        how.push(W('ریسک به ریوارد = |هدف − ورود| ÷ |ورود − حد ضرر|؛ درصد برد سربه‌سر = ۱ ÷ (۱ + R:R)', 'R:R = |ئامانج − چوونە| ÷ |چوونە − حەد|', 'R:R = |target − entry| ÷ |entry − stop|; break-even win rate = 1 ÷ (1 + R:R)'));
      } else rows2.push([W('هدف', 'ئامانج', 'Target'), W('هدف در جهت اشتباه است', 'ئامانج لە ئاراستەی هەڵەدایە', 'the target is on the wrong side'), 'dn']);
    } else {
      rows2.push([W('هدف ۲R پیشنهادی', 'ئامانجی ٢R', '2R target'), N(entry + sg * 2 * dist)]);
      how.push(W('هدف ۲R یعنی دو برابر فاصلهٔ حد ضرر در جهت سود.', 'ئامانجی ٢R واتە دوو هێندەی دووریی حەد.', 'A 2R target is twice the stop distance in your favour.'));
    }
    if (!riskUsd) how.push(W('برای حجم پوزیشن، سرمایه و درصد ریسک را هم بنویسید؛ مثلاً «سرمایه ۱۰۰۰ ریسک ۱٪ ورود ۱۰۰ حد ضرر ۹۵».', 'بۆ قەبارە، سەرمایە و ڕیسکیش بنووسە.', 'For a position size, add capital and risk, e.g. "capital 1000 risk 1% entry 100 stop 95".'));
    return out(box(W('حساب معامله', 'ژماردنی مامەڵە', 'Trade maths') + ' · ' + SN, rows2, how) + NFA(), '/tools/#risk', W('ماشین‌حساب اندازهٔ پوزیشن و R:R', 'ژمێرەری قەبارەی پۆزیشن', 'Position size & R:R calculator'), 'calc');
  }

  /* ---------------------------------------------------------------- a sensible stop loss for a coin */
  function stopFor(t, sym) {
    var same = CTX.coin === sym, side = sideIn(t) || (same && CTX.side) || 'long', tf = tfIn(t) || (same && CTX.tf) || '4h', ent = lab(t, L_ENTRY), cap = lab(t, L_CAP) || null, rk = lab(t, L_RISK, { pct: 1 });
    CTX.coin = sym; CTX.side = side; CTX.tf = tf;
    return Promise.all([klines(sym, tf), price(sym).catch(function () { return null; })]).then(function (r) {
      var k = r[0], b = k.b, now = r[1] && r[1].p || b[b.length - 1][4], entry = ent || now;
      var a = atr(b, 14); if (!a) throw new Error('few');
      var sg = side === 'short' ? -1 : 1, atrStop = entry - sg * 1.5 * a, sw = swing(b, side, entry), structStop = sw ? sw.v - sg * 0.25 * a : null;
      var dStruct = structStop ? Math.abs(entry - structStop) / a : null, useStruct = dStruct !== null && dStruct >= 0.8 && dStruct <= 3.5;
      var best = useStruct ? structStop : atrStop, dist = Math.abs(entry - best), dpct = dist / entry * 100;
      var SN = side === 'short' ? W('شورت', 'شۆرت', 'short') : W('لانگ', 'لۆنگ', 'long');
      var rows = [[W('ارز و تایم‌فریم', 'دراو و تایمفرەیم', 'Coin & timeframe'), sym + ' · ' + tfName(tf)], [W('جهت', 'ئاراستە', 'Side'), SN],
        [ent ? W('قیمت ورود شما', 'نرخی چوونەی تۆ', 'Your entry') : W('قیمت الان (ورود)', 'نرخی ئێستا', 'Price now (entry)'), N(entry)],
        [W('حد ضرر پیشنهادی', 'حەدی زیانی پێشنیارکراو', 'Suggested stop'), N(best), 'big'],
        [W('فاصله', 'دووری', 'Distance'), P(dpct) + ' · ' + N(dist / a, 2) + ' ATR'],
        [W('هدف ۱R / ۲R / ۳R', 'ئامانجی ١R / ٢R / ٣R', 'Targets 1R / 2R / 3R'), N(entry + sg * dist) + ' / ' + N(entry + sg * 2 * dist) + ' / ' + N(entry + sg * 3 * dist)]];
      var riskPct = rk ? rk.v : (cap ? 1 : null);
      if (cap && riskPct) { var ru = cap * riskPct / 100; rows.push([W('حجم پوزیشن با ریسک ', 'قەبارە بە ڕیسکی ', 'Size at risk ') + P(riskPct, 2), N(ru / dist * entry, 2) + ' $']); }
      var how = [
        W('ATR(۱۴) روی کندل‌های ', 'ATR(١٤) لەسەر مۆمەکانی ', 'ATR(14) on ') + tfName(tf) + ' = ' + N(a) + ' (' + P(a / entry * 100) + W(' از قیمت؛ دامنهٔ نوسان معمول یک کندل)', ' ی نرخ)', ' of price: a candle\'s usual range)'),
        W('روش ATR: ورود ', 'ڕێگای ATR: چوونە ', 'Volatility stop: entry ') + (sg > 0 ? '−' : '+') + ' ' + N(1.5) + ' × ATR = ' + N(atrStop)
      ];
      if (sw) how.push(W((side === 'short' ? 'آخرین سقف' : 'آخرین کف') + ' معتبر ' + N(sw.ago, 0) + ' کندل پیش در ' + N(sw.v) + '؛ کمی ' + (side === 'short' ? 'بالاتر' : 'پایین‌تر') + ' از آن (۰٫۲۵ ATR) = ' + N(structStop),
        (side === 'short' ? 'دوایین لووتکە' : 'دوایین نزمترین خاڵ') + ' ' + sw.ago + ' مۆم پێش لە ' + N(sw.v) + '؛ کەمێک ' + (side === 'short' ? 'سەرووتر' : 'خوارتر') + ' = ' + N(structStop),
        'Last swing ' + (side === 'short' ? 'high' : 'low') + ' ' + sw.ago + ' candles ago at ' + N(sw.v) + '; a little ' + (side === 'short' ? 'above' : 'below') + ' it (0.25 ATR) = ' + N(structStop)));
      how.push(useStruct ? W('پیشنهاد: حد ضرر ساختاری (پشت آخرین ' + (side === 'short' ? 'سقف' : 'کف') + ')، چون فاصله‌اش ' + N(dStruct, 2) + ' ATR و در محدودهٔ معقول ۰٫۸ تا ۳٫۵ ATR است.', 'پێشنیار: حەدی پێکهاتەیی، چونکە دوورییەکەی ' + N(dStruct, 2) + ' ATRە.', 'Chosen: the structure stop (beyond the last swing), as it is ' + N(dStruct, 2) + ' ATR away, inside the sensible 0.8–3.5 ATR band.')
        : W('پیشنهاد: حد ضرر نوسانی ۱٫۵ ATR' + (sw ? '، چون ' + (side === 'short' ? 'سقف' : 'کف') + ' قبلی ' + (dStruct < 0.8 ? 'خیلی نزدیک' : 'خیلی دور') + ' است.' : '، چون ' + (side === 'short' ? 'سقف' : 'کف') + ' معتبری در ۸۰ کندل اخیر پیدا نشد.'), 'پێشنیار: حەدی نۆسانی ١٫٥ ATR.', 'Chosen: the 1.5 ATR volatility stop' + (sw ? ', as the swing is ' + (dStruct < 0.8 ? 'too close' : 'too far') + '.' : ', as no clear swing was found in the last 80 candles.')));
      how.push(W('هدف‌ها مضرب فاصلهٔ حد ضرر هستند (R). حد ضرر خیلی نزدیک‌تر از ۱ ATR معمولاً با نویز بازار می‌خورد.', 'ئامانجەکان چەند هێندەی دووریی حەدن (R).', 'Targets are multiples of the stop distance (R). A stop closer than 1 ATR is usually hit by noise.'));
      how.push((k.src === 'binance' ? W('کندل‌ها: بایننس، همین الان', 'مۆمەکان: بایننس، ئێستا', 'Candles: Binance, just now') : W('کندل‌ها: انبار قیمت خود سایت', 'مۆمەکان: کۆگای نرخی ماڵپەڕ', "Candles: the site's own price store")) + ' (' + N(b.length, 0) + ')');
      CTX.entry = entry;
      return out(box(W('حد ضرر منطقی', 'حەدی زیانی ژیرانە', 'A sensible stop loss') + ' · ' + sym, rows, how) + NFA(), '/tools/#noise', W('آیا حد ضرر من داخل نوسان عادی است؟', 'ئایا حەدی زیانم لە ناو نۆسانی ئاساییدایە؟', 'Is my stop inside normal noise?'), 'calc');
    }).catch(function () {
      return out(box(W('حد ضرر منطقی', 'حەدی زیانی ژیرانە', 'A sensible stop loss') + ' · ' + sym, [], null,
        W('کندل‌های ' + sym + ' را نتوانستم بخوانم (نه از Binance، نه از انبار سایت). اگر نماد درست است کمی بعد دوباره بپرسید، یا ورود و حد ضرر خودتان را بنویسید تا حساب کنم.', 'نەمتوانی مۆمەکانی ' + sym + ' بخوێنمەوە.', 'I could not read ' + sym + "'s candles (neither Binance nor the site's store). Try again shortly, or give me your entry and stop to work out.")), '/tools/#noise', W('ابزار حد ضرر و نوسان', 'ئامرازی حەد و نۆسان', 'Stop vs noise tool'), 'calc');
    });
  }

  /* ---------------------------------------------------------------- prices, conversions, movers */
  function ago(ms) {
    if (!ms) return '';
    var m = Math.round((Date.now() - ms) / 60000);
    var mm = Number(m).toLocaleString(loc()), hh = Math.round(m / 60).toLocaleString(loc());
    return m < 2 ? W('همین الان', 'ئێستا', 'just now') : m < 120 ? W(mm + ' دقیقه پیش', mm + ' خولەک پێش', m + ' min ago') : W(hh + ' ساعت پیش', hh + ' کاتژمێر پێش', Math.round(m / 60) + ' h ago');
  }
  function srcLine(p) { return "<div class='ax-src'>" + (p.src === 'binance' ? 'Binance · ' + ago(p.at) : W('دادهٔ سایت · ', 'داتای ماڵپەڕ · ', 'site data · ') + ago(p.at)) + '</div>'; }
  function priceAns(sym, cur) {
    CTX.coin = sym;
    return price(sym).then(function (p) {
      var rows = [[sym + ' / USDT', N(p.p), 'big'], [W('تغییر ۲۴ ساعته', 'گۆڕانی ٢٤ کاتژمێر', '24h change'), SP(p.ch).replace('</span>', '%</span>'), p.ch >= 0 ? 'up' : 'dn']];
      if (p.hi && p.lo) rows.push([W('بیشترین / کمترین ۲۴ ساعت', 'بەرزترین / نزمترین', '24h high / low'), N(p.hi) + ' / ' + N(p.lo)]);
      if (p.qv) rows.push([W('حجم ۲۴ ساعته', 'قەبارەی ٢٤ کاتژمێر', '24h volume'), MD(p.qv)]);
      var curs = cur && cur !== 'USDT' ? [cur] : (LG === 'en' ? ['USD'] : ['USD', 'IRT']);
      return Promise.all(curs.map(function (c) { return usdtPer(c).then(function (r) { return [c, r]; }, function () { return null; }); })).then(function (rs) {
        var how = [];
        rs.forEach(function (x) {
          if (!x) return; var c = x[0], r = x[1];
          rows.splice(1, 0, [F(W('به {1}', 'بە {1}', '{1}'), fname(c)), N(p.p / r.v, c === 'IRT' || c === 'IRR' ? 0 : undefined), c === cur ? 'big' : '']);
          if (c === 'IRT' || c === 'IRR') how.push(W('تومان = قیمت تتری × نرخ تتر در بازار آزاد ایران (' + (r.src === 'tgju' ? 'tgju، لحظه‌ای' : 'آخرین نرخ روزانهٔ سایت ' + (r.day || '')) + '): ', 'تمەن = نرخی تەتەر × نرخی تەتەر لە بازاڕی ئێران: ', 'toman = tether price × tether\'s toman rate on Iran\'s free market: ') + N(1 / r.v / (c === 'IRR' ? 10 : 1), 0));
          else if (c === 'USD') how.push(W('دلار واقعی = قیمت تتری × ارزش دلاری یک تتر امروز (', 'دۆلاری ڕاستەقینە = نرخی تەتەر × بەهای تەتەر (', 'real dollar = tether price × today\'s dollar value of one tether (') + N(1 / r.v, 5) + ')');
          else how.push(W('نرخ ارز: نرخ مرجع روزانهٔ سایت', 'نرخی دراو: نرخی ڕۆژانەی ماڵپەڕ', "rate: the site's daily reference rate"));
        });
        return out(box(F(W('قیمت لحظه‌ای {1}', 'نرخی ئێستای {1}', 'Live price of {1}'), sym), rows, how) + srcLine(p), '/market/?s=' + sym + 'USDT', F(W('نمودار زندهٔ {1}', 'چارتی زیندووی {1}', 'Live chart of {1}'), sym), 'live');
      });
    }).catch(function () {
      return out(box(F(W('قیمت {1}', 'نرخی {1}', 'Price of {1}'), esc(sym)), [], null, W('برای «' + esc(sym) + '» قیمتی پیدا نکردم؛ نماد را درست بنویسید (مثلاً BTC یا «بیت‌کوین»).', 'نرخێک بۆ «' + esc(sym) + '» نەدۆزرایەوە.', 'I found no price for "' + esc(sym) + '". Check the symbol (e.g. BTC).')), '/coins/', W('فهرست کوین‌ها', 'لیستی کۆینەکان', 'All coins'), 'live');
    });
  }
  /* «۲ بیت‌کوین چند تومان», «100 دلار چند اتریوم», «0.5 eth to btc» */
  function convert(t, raw) {
    var m = new RegExp(NUM).exec(t); if (!m) return null;
    var amt = val(m, 1), rest = raw, coins = coinsIn(rest), fx = fiatsIn(rest), assets = [];
    coins.forEach(function (c) { assets.push({ k: 'c', s: c.s, at: c.at }); });
    fx.forEach(function (f) { if (!(f.c === 'USD' && f.w === '\\$' && coins.length >= 2)) assets.push({ k: 'f', s: f.c, at: f.at }); });
    assets.sort(function (a, b) { return a.at - b.at; });
    if (assets.length < 2 || !(amt > 0)) return null;
    var A = assets[0], B = assets[1];
    if (A.s === B.s) return null;
    function per(x) { return x.k === 'c' ? price(x.s).then(function (p) { return { v: p.p, p: p }; }) : usdtPer(x.s).then(function (r) { return { v: r.v, r: r }; }); }
    /* dollar and toman: Iran's free-market dollar, not tether */
    var pair = [A.s, B.s].sort().join();
    if (pair === 'IRT,USD' || pair === 'IRR,USD') {
      return getJSON('/data/iran_daily.json', 8000, 600000).then(function (j) {
        var s = j && j.series && j.series.USD, k = s && Object.keys(s).sort().pop(); if (!k) throw new Error('none');
        var tpu = +s[k], rial = pair === 'IRR,USD' ? 10 : 1, rate = A.s === 'USD' ? tpu * rial : 1 / (tpu * rial), v = amt * rate;
        return out(box(W('تبدیل', 'گۆڕین', 'Conversion'), [[N(amt) + ' ' + esc(fname(A.s)), N(v, B.s === 'USD' ? 2 : 0) + ' ' + esc(fname(B.s)), 'big'],
          [W('دلار آزاد', 'دۆلاری ئازاد', 'Free-market dollar'), N(tpu, 0) + W(' تومان', ' تمەن', ' toman')]],
          [W('نرخ دلار بازار آزاد ایران، آخرین قیمت روزانهٔ ثبت‌شده در سایت: ', 'نرخی دۆلاری بازاڕی ئازادی ئێران، دوایین نرخی ڕۆژانە: ', "Iran's free-market dollar, the site's last daily price: ") + esc(k),
           W('دلار آزاد با تتر فرق دارد؛ برای نرخ تتر بپرسید «تتر چند».', 'دۆلاری ئازاد جیاوازە لە تەتەر.', 'The free-market dollar differs from tether; ask "tether price" for that.')]), '/iran-correlation/', W('دلار، طلا و سکه در سایت', 'دۆلار و زێڕ لە ماڵپەڕ', 'Dollar, gold and coin'), 'calc');
      }).catch(function () { return null; });
    }
    return Promise.all([per(A), per(B)]).then(function (r) {
      var v = amt * r[0].v / r[1].v, nm = function (x) { return x.k === 'c' ? x.s : fname(x.s); };
      if (A.k === 'c') CTX.coin = A.s; else if (B.k === 'c') CTX.coin = B.s;
      var dd = (B.s === 'IRT' || B.s === 'IRR') ? 0 : undefined;
      return out(box(W('تبدیل', 'گۆڕین', 'Conversion'), [[N(amt) + ' ' + esc(nm(A)), N(v, dd) + ' ' + esc(nm(B)), 'big'],
        [W('هر ۱ ', 'هەر ١ ', '1 ') + esc(nm(A)), N(r[0].v / r[1].v, dd) + ' ' + esc(nm(B))]],
        [W('هر دو طرف به تتر (USDT) برده شد: ', 'هەردووک بۆ تەتەر گۆڕدران: ', 'Both sides taken to tether (USDT): ') + esc(nm(A)) + ' = ' + N(r[0].v) + ' USDT' + W('، ', '، ', ', ') + esc(nm(B)) + ' = ' + N(r[1].v) + ' USDT',
         W('قیمت کوین‌ها از Binance، تومان از نرخ تتر بازار آزاد، بقیهٔ ارزها از نرخ مرجع روزانهٔ سایت.', 'نرخی کۆین لە Binance، تمەن لە نرخی تەتەر.', 'Coins from Binance, toman from tether\'s free-market rate, other currencies from the site\'s daily reference rate.')]), '/tools/#fx', W('تبدیل قیمت به ارزهای منطقه', 'گۆڕینی نرخ بۆ دراوەکانی ناوچە', 'Crypto in regional currencies'), 'calc');
    }).catch(function () { return null; });
  }
  function movers(t) {
    var down = /(افت|ضرر|ریزش|بازنده|loser|losers|down|worst|dump|کمترین|دابەزین|زیان)/.test(t);
    return marketJSON().then(function (m) {
      var cs = (m && m.coins || []).filter(function (c) { return !STOCK.test(c.coin) && !NOTCOIN[c.coin] && (c.qvol || 0) > 3e6 && isFinite(c.chg24); });
      cs.sort(function (a, b) { return down ? a.chg24 - b.chg24 : b.chg24 - a.chg24; });
      var top = cs.filter(function (c) { return down ? c.chg24 < 0 : c.chg24 > 0; }).slice(0, 6);
      if (!top.length) return null;
      return out(box(down ? W('بیشترین افت ۲۴ ساعت', 'زۆرترین دابەزین', 'Biggest 24h fallers') : W('بیشترین رشد ۲۴ ساعت', 'زۆرترین بەرزبوونەوە', 'Biggest 24h gainers'),
        top.map(function (c) { return [c.coin + ' · ' + N(c.price), SP(c.chg24).replace('</span>', '%</span>'), c.chg24 >= 0 ? 'up' : 'dn']; }),
        [W('از میان ', 'لە ناو ', 'Among ') + cs.length + W(' ارز پرحجم سایت (حجم روزانه بیش از ۳ میلیون دلار)', ' دراوی ماڵپەڕ', " of the site's liquid coins (over $3M daily volume)")]) + srcLine({ src: 'site', at: Date.parse(m.updated_at) }), '/heatmap/', W('نقشهٔ حرارتی بازار', 'نەخشەی گەرمیی بازاڕ', 'Market heatmap'), 'live');
    }, function () { return null; });
  }
  function summary() {
    return Promise.all([getJSON('/data/ticker.json', 8000, 60000).catch(function () { return null; }), marketJSON().catch(function () { return null; })]).then(function (r) {
      var tk = r[0], m = r[1]; if (!tk && !m) return null;
      var rows = [];
      if (tk && tk.c) Object.keys(tk.c).forEach(function (s) { rows.push([s, N(tk.c[s].p) + ' · ' + SP(tk.c[s].ch).replace('</span>', '%</span>'), tk.c[s].ch >= 0 ? 'up' : 'dn']); });
      if (tk && tk.g) { rows.push([W('ارزش کل بازار', 'بەهای گشتیی بازاڕ', 'Total market cap'), MD(tk.g.mcap) + ' · ' + SP(tk.g.mcap_chg24).replace('</span>', '%</span>')]); rows.push([W('دامیننس بیت‌کوین', 'دۆمینانسی بیتکۆین', 'BTC dominance'), P(tk.g.btc_d)]); }
      var f = tk && tk.fng || m && m.fng && { v: m.fng.value, k: m.fng.class };
      if (f) rows.push([W('ترس و طمع', 'ترس و تەماح', 'Fear & Greed'), N(f.v, 0) + ' / 100 · ' + esc(f.k || '')]);
      var cs = (m && m.coins || []).filter(function (c) { return !STOCK.test(c.coin) && !NOTCOIN[c.coin] && (c.qvol || 0) > 3e6; });
      if (cs.length) {
        var up = cs.filter(function (c) { return c.chg24 > 0; }).length;
        rows.push([W('ارزهای مثبت / منفی', 'دراوی سەوز / سوور', 'Coins up / down'), N(up, 0) + ' / ' + N(cs.length - up, 0)]);
      }
      return out(box(W('بازار الان در یک نگاه', 'بازاڕ بە یەک سەیرکردن', 'The market at a glance'), rows) + srcLine({ src: 'site', at: tk ? Date.parse(tk.t) : Date.parse(m.updated_at) }), '/today/', W('امروز در بازار', 'ئەمڕۆ لە بازاڕ', 'Today in the market'), 'live');
    });
  }
  function iranMarket(t) {
    var want = /(طلا|gold|زێڕ|گرم)/.test(t) ? 'GOLD18' : /(سکه|coin of|سکە)/.test(t) ? 'COIN' : /(تتر|usdt|tether|تەتەر)/.test(t) ? 'USDT' : 'USD';
    var p = want === 'USDT' ? tomanPerUsdt().then(function (r) { return { v: r.v, src: r.src, day: r.day }; }) : Promise.reject(0);
    return p.catch(function () {
      return getJSON('/data/iran_daily.json', 8000, 600000).then(function (j) {
        var s = j && j.series && j.series[want], k = s && Object.keys(s).sort().pop(); if (!k) throw new Error('none');
        var ks = Object.keys(s).sort(), prev = ks.length > 1 ? s[ks[ks.length - 2]] : null;
        return { v: +s[k], day: k, prev: prev, src: 'site' };
      });
    }).then(function (x) {
      var nm = { USD: W('دلار آزاد', 'دۆلاری ئازاد', 'Free-market dollar'), USDT: W('تتر', 'تەتەر', 'Tether'), GOLD18: W('طلای ۱۸ عیار (هر گرم)', 'زێڕی ١٨ (هەر گرام)', '18k gold (per gram)'), COIN: W('سکهٔ امامی', 'سکەی ئیمامی', 'Emami gold coin') }[want];
      var rows = [[nm, N(x.v, 0) + W(' تومان', ' تمەن', ' toman'), 'big']];
      if (x.prev) rows.push([W('نسبت به روز قبل', 'بە بەراورد بە دوێنێ', 'vs previous day'), SP((x.v / x.prev - 1) * 100).replace('</span>', '%</span>'), x.v >= x.prev ? 'up' : 'dn']);
      return out(box(W('بازار آزاد ایران', 'بازاڕی ئازادی ئێران', "Iran's free market"), rows) + "<div class='ax-src'>" + (x.src === 'tgju' ? 'tgju · ' + W('لحظه‌ای', 'ئێستا', 'live') : W('آخرین قیمت روزانهٔ ثبت‌شده در سایت · ', 'دوایین نرخی ڕۆژانە · ', 'last daily price on the site · ') + esc(x.day || '')) + '</div>', '/iran-correlation/', W('همبستگی کریپتو با دلار، طلا و سکه', 'پەیوەندی کریپتۆ بە دۆلار و زێڕ', 'Crypto vs dollar, gold and coin'), 'live');
    }).catch(function () { return null; });
  }

  /* ---------------------------------------------------------------- the router */
  var PRICE_W = /(قیمت|نرخ|چنده|چند ?است|چند ?هست|چقدره|price|how much|worth|بها|نرخی|چەندە|بە چەندە|الان|now|ئێستا|live|زنده)/;
  var STOP_W = /(حد ?ضرر|حدضرر|استاپ|stop ?loss|\bsl\b|حد ?زیان|حەدی ?زیان|ستۆپ)/;
  var STOP_ASK = /(منطقی|مناسب|کجا|بزار|بذار|بگذار|بزارم|بذارم|بگذارم|پیشنهاد|بنویس|حساب|چند|چنده|چقدر|برای|بده|بگو|logical|sensible|where|suggest|recommend|good|best|proper|right|should|for|گونجاو|لە کوێ|پێشنیار|باش|چەند|ژیرانە|بۆ)/;
  X.answer = function (raw, lang) {
    LG = lang || 'fa';
    var t = pre(raw).toLowerCase();
    if (!t) return Promise.resolve(null);
    return siteCoins().then(function () {
      /* 1. numbers to work out */
      var tr = trade(t); if (tr) return tr;
      var pc = percent(t); if (pc) return pc;
      var cc = calc(t); if (cc) return cc;
      var coins = coinsIn(raw).filter(function (c) { return !c.guess || PRICE_W.test(t) || STOP_W.test(t); });
      var sym = coins.length ? coins[0].s : null;
      /* 2. a stop loss for a coin */
      if (STOP_W.test(t) && (STOP_ASK.test(t) || sym)) {
        var s2 = sym || CTX.coin;
        if (s2) return stopFor(t, s2);
        return out(box(W('حد ضرر منطقی', 'حەدی زیانی ژیرانە', 'A sensible stop loss'), [], null,
          W('برای کدام ارز؟ مثلاً بنویسید «حد ضرر منطقی بیت‌کوین لانگ ۴ ساعته». از ATR و آخرین کف/سقف همان نمودار حساب می‌کنم. اگر ورود و حد ضرر خودتان را دارید، بنویسید «ورود ۱۰۰ حد ضرر ۹۵ سرمایه ۱۰۰۰» تا حجم و ریسک به ریوارد را بدهم.',
            'بۆ کام دراو؟ بۆ نموونە «حەدی زیانی بیتکۆین لۆنگ ٤ کاتژمێری».', 'For which coin? E.g. "sensible stop loss BTC long 4h". I work it out from the ATR and the last swing of that chart. If you have your own entry and stop, write "entry 100 stop 95 capital 1000" for size and R:R.')), '/tools/#noise', W('ابزار حد ضرر و نوسان', 'ئامرازی حەد و نۆسان', 'Stop vs noise tool'), 'calc');
      }
      /* 3. conversions */
      if (/\d/.test(t) && (coins.length || fiatsIn(raw).length)) { var cv = convert(t, raw); if (cv) return cv; }
      /* «۲ تا اتریوم دارم چقدر میشه»: one coin, an amount and no currency → its value (toman in Persian, dollars otherwise) */
      if (coins.length === 1 && !fiatsIn(raw).length && new RegExp(NUM).test(t) && /(چقدر|چقد|چند|ارزش|میشه|می‌شود|میارزه|worth|how much|value|چەند|بەهای)/.test(t)) {
        var cv2 = convert(t, raw + (LG === 'fa' ? ' به تومان' : ' USD')); if (cv2) return cv2;
      }
      /* 4. movers and the market */
      if (/(بیشترین|برترین|بهترین|بدترین|کدام ارز|چه ارزی|کدوم ارز|top|best|worst|biggest|زۆرترین|باشترین)/.test(t) && /(رشد|سود|افت|ضرر|ریزش|بالا|پایین|gainer|loser|mover|up|down|pump|dump|بەرزبوونەوە|دابەزین|قازانج)/.test(t)) return movers(t);
      if (/(بازار ?(امروز|الان|چطوره|چطور ?است|چه ?خبر)|وضع ?بازار|وضعیت ?بازار|market ?(today|now|overview|summary)|how ?is ?the ?market|بازاڕ ?(ئەمڕۆ|چۆنە))/.test(t)) return summary();
      /* 5. Iran's free market */
      if (!sym && /(دلار ?آزاد|قیمت ?دلار|نرخ ?دلار|دلار ?چند|قیمت ?طلا|طلا ?چند|نرخ ?طلا|قیمت ?سکه|سکه ?چند|قیمت ?تتر|تتر ?چند|نرخ ?تتر|نرخی ?دۆلار|نرخی ?زێڕ|نرخی ?تەتەر)/.test(t)) return iranMarket(t);
      /* 6. a price */
      if (sym && (PRICE_W.test(t) || coins.length === 1 && t.split(' ').length <= 3)) {
        var fx = fiatsIn(raw).filter(function (f) { return f.c !== 'USDT'; });
        return priceAns(sym, fx.length ? fx[0].c : null);
      }
      return null;
    });
  };
  X._t = { pre: pre, evalMath: evalMath, mathText: mathText, coinsIn: coinsIn, fiatsIn: fiatsIn, atr: atr, swing: swing, trade: trade, percent: percent, calc: calc };
})();
