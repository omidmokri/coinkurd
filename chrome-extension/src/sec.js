/* Entekhab browser extension: the security checks that need no internet. Author: Omid Dabbaghchi Mokri.
   A link, an address or a message goes in, reasons come out. Nothing here sends, stores or logs anything, and it touches no page:
   the background, the popup, the warning page and the result page all use the same answers. Tests: tests/test_ext_sec.js */
'use strict';
(function (root, make) { const x = make(); if (typeof module === 'object' && module.exports) module.exports = x; else root.EKS = x; })(typeof self !== 'undefined' ? self : this, function () {
  const X = {};

  /* ---------- brands people are tricked with, and their real addresses (the same list as the site's checker, server/guard) */
  X.BRANDS = {
    binance: ['binance.com', 'binance.us', 'binance.info', 'binance.org', 'binance.vision', 'binance.charity', 'trbinance.com', 'binance.th', 'binance.com.tr'], coinbase: ['coinbase.com', 'coinbase.cloud'], metamask: ['metamask.io', 'metamask.com'], trustwallet: ['trustwallet.com'],
    kraken: ['kraken.com'], bybit: ['bybit.com', 'bybit.eu', 'bybitglobal.com'], okx: ['okx.com'], kucoin: ['kucoin.com'], bitget: ['bitget.com'], gate: ['gate.io', 'gate.com'],
    mexc: ['mexc.com'], htx: ['htx.com'], huobi: ['huobi.com'], bingx: ['bingx.com'], lbank: ['lbank.com'], toobit: ['toobit.com'], coinex: ['coinex.com'],
    uniswap: ['uniswap.org'], pancakeswap: ['pancakeswap.finance'], opensea: ['opensea.io'], ledger: ['ledger.com'], trezor: ['trezor.io'],
    phantom: ['phantom.app', 'phantom.com'], tonkeeper: ['tonkeeper.com'], telegram: ['telegram.org', 't.me', 'telegram.me', 'telegram.dog'], hyperliquid: ['hyperliquid.xyz'],
    nobitex: ['nobitex.ir'], wallex: ['wallex.ir'], ramzinex: ['ramzinex.com'], bitpin: ['bitpin.ir', 'bitpin.org'], tabdeal: ['tabdeal.org'], abantether: ['abantether.com'],
    excoino: ['excoino.com'], arzdigital: ['arzdigital.com'], tether: ['tether.to'], tronlink: ['tronlink.org'], entekhab: ['entekhab.net'],
    coingecko: ['coingecko.com'], coinmarketcap: ['coinmarketcap.com'], tradingview: ['tradingview.com'], etherscan: ['etherscan.io'], bscscan: ['bscscan.com'], tronscan: ['tronscan.org'], walletconnect: ['walletconnect.com', 'walletconnect.network', 'walletconnect.org']
  };
  X.OFFICIAL = new Set(Object.values(X.BRANDS).flat());
  /* plain words too: a site may carry them honestly, so they count only beside a bait word, and some never */
  const PLAIN = new Set(['ledger', 'phantom', 'tether', 'telegram', 'okx', 'htx', 'mexc', 'lbank', 'coinex', 'kraken']), NEVER = new Set(['gate', 'entekhab']);
  /* names that are nothing but the brand: one wrong letter in them is no accident, whatever the ending */
  const BIG = new Set(['binance', 'coinbase', 'metamask', 'trustwallet', 'tonkeeper', 'hyperliquid', 'coingecko', 'coinmarketcap', 'tradingview', 'pancakeswap', 'uniswap', 'etherscan']);
  /* real words and real sites that happen to look like a brand */
  const FINE = new Set(['finance', 'finances', 'refinance', 'balance', 'kracken', 'openseas', 'tresor', 'uniswab', 'bilance', 'metamark', 'openseason', 'ibank', 'wallexperts']);
  const BAIT = /wallet|login|signin|sign-in|secure|support|claim|airdrop|verify|verif|validat|connect|bonus|gift|reward|recover|restore|sync|unlock|giveaway|promo|kyc|auth|account|help|update|dapp|refund|withdraw/;
  const MULTI = new Set(['co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'co.jp', 'com.br', 'com.tr', 'co.ir', 'ac.ir', 'org.ir', 'gov.ir', 'com.cn', 'co.in', 'co.kr', 'com.ru', 'co.za', 'com.mx', 'com.ar', 'com.sa', 'com.eg', 'com.iq', 'gov.iq', 'edu.iq', 'com.hk', 'com.sg', 'co.id', 'com.ua']);
  /* addresses that only point somewhere else, and places where anyone at all can put a page */
  const SHORT = new Set('bit.ly tinyurl.com t.co goo.gl is.gd v.gd ow.ly buff.ly rebrand.ly cutt.ly shorturl.at rb.gy t.ly tiny.cc s.id lnkd.in soo.gd yun.ir b2n.ir plink.ir zaya.io linktr.ee'.split(' '));
  const ANYONE = 'sites.google.com docs.google.com drive.google.com forms.gle github.io gitlab.io pages.dev workers.dev vercel.app netlify.app web.app firebaseapp.com blogspot.com wordpress.com weebly.com wixsite.com glitch.me notion.site r2.dev onrender.com ngrok-free.app ngrok.io trycloudflare.com godaddysites.com webflow.io framer.app square.site ipfs.io dweb.link mediafire.com mega.nz telegra.ph'.split(' ');
  /* whole services that carry millions of pages: a bad page on one never means the service itself is bad */
  X.SHARED = new Set([...SHORT, ...ANYONE, ...'google.com github.com dropbox.com onedrive.live.com live.com sharepoint.com microsoft.com amazonaws.com s3.amazonaws.com cloudfront.net azurewebsites.net herokuapp.com t.me x.com twitter.com facebook.com instagram.com youtube.com linkedin.com discord.com discord.gg medium.com reddit.com apple.com icloud.com yahoo.com'.split(' ')]);
  X.RISKY = 'exe msi msix appx scr com bat cmd ps1 vbs vbe js jse wsf hta lnk url dll jar iso img vhd xll chm reg apk dmg pkg docm xlsm pptm'.split(' ');

  X.regDomain = h => { const p = h.split('.'); if (p.length <= 2) return h; const t = p.slice(-2).join('.'); return MULTI.has(t) ? p.slice(-3).join('.') : t; };
  const under = (h, d) => h === d || h.endsWith('.' + d);

  /* ---------- names written with letters that only look right: xn--… back to letters, then every look-alike to its Latin twin */
  X.puny = function (label) {
    if (!/^xn--/.test(label)) return label; const s = label.slice(4), out = []; let n = 128, i = 0, bias = 72, b = s.lastIndexOf('-');
    for (let j = 0; j < Math.max(b, 0); j++) out.push(s.charCodeAt(j));
    for (let p = b > 0 ? b + 1 : 0; p < s.length;) {
      const o = i; for (let w = 1, k = 36; ; k += 36) { if (p >= s.length) return label; const c = s.charCodeAt(p++), d = c >= 48 && c < 58 ? c - 22 : c >= 97 && c < 123 ? c - 97 : -1; if (d < 0) return label; i += d * w; if (i > 1e9) return label; const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias; if (d < t) break; w *= 36 - t; }
      const len = out.length + 1; let d = o === 0 ? Math.floor((i - o) / 700) : (i - o) >> 1; d += Math.floor(d / len); let k = 0; for (; d > 455; k += 36) d = Math.floor(d / 35); bias = k + Math.floor(36 * d / (d + 38)); n += Math.floor(i / len); i %= len; if (n > 0x10ffff) return label; out.splice(i++, 0, n);
    }
    try { return String.fromCodePoint(...out); } catch (e) { return label; }
  };
  const TWIN = { а: 'a', ɑ: 'a', α: 'a', в: 'b', с: 'c', ϲ: 'c', ԁ: 'd', е: 'e', ҽ: 'e', є: 'e', ғ: 'f', ɡ: 'g', һ: 'h', і: 'i', ı: 'i', ɩ: 'i', ι: 'i', ӏ: 'l', ј: 'j', к: 'k', κ: 'k', ⅼ: 'l', м: 'm', п: 'n', ո: 'n', η: 'n', о: 'o', ο: 'o', օ: 'o', σ: 'o', р: 'p', ρ: 'p', ԛ: 'q', г: 'r', ѕ: 's', т: 't', τ: 't', υ: 'u', ս: 'u', ν: 'v', ѵ: 'v', ԝ: 'w', ω: 'w', х: 'x', χ: 'x', у: 'y', γ: 'y', ʏ: 'y', ᴢ: 'z', ø: 'o', ł: 'l', đ: 'd', ħ: 'h', ŧ: 't', æ: 'ae', œ: 'oe', ß: 'ss' };
  X.twin = s => [...s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')].map(c => TWIN[c] || c).join('');
  const digits = s => s.replace(/0/g, 'o').replace(/[1|]/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b');
  /* one slip of the finger: a letter more, less, other, or two changed places */
  X.near = function (a, b) {
    if (a === b) return 0; if (Math.abs(a.length - b.length) > 1) return 9; let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
    const p = a.slice(i, x + 1), q = b.slice(i, y + 1); return p.length <= 1 && q.length <= 1 ? 1 : p.length === 2 && q.length === 2 && p[0] === q[1] && p[1] === q[0] ? 1 : 9;
  };

  /* host → null, or {b brand, to its real address, how: twin | typo | front | bait | name}. The first four are made to be mistaken
     for the brand; "name" (binance.something) may be honest and is only a reason to look */
  X.like = function (host) {
    const dom = X.regDomain(host); if (X.OFFICIAL.has(dom) || /^[\d.]+$|:/.test(host)) return null;
    const raw = host.split('.'), show = raw.map(X.puny), odd = show.some((l, i) => l !== raw[i]), suf = dom.split('.').length - 1, main = show[show.length - suf - 1], subs = show.slice(0, show.length - suf - 1);
    const flat = show.slice(0, show.length - suf).join('.'), words = flat.split(/[.-]/).filter(Boolean); let soft = null;
    for (const b in X.BRANDS) {
      if (NEVER.has(b)) continue; const to = X.BRANDS[b][0], tld = to.split('.').slice(1), hit = (how, hard) => ({ b, to, how, hard: !!hard });
      /* the brand is taken out first: "trustwallet" itself holds the word wallet */
      const bait = BAIT.test(flat.split(b).join(' ')), mainBait = main.split('-').some(x => x !== b && BAIT.test(x) && x.replace(BAIT, '').length < 3);
      /* letters of another script, or digits for letters: only a trick writes a brand so */
      for (const w of [main, main.replace(/-/g, ''), ...words]) { const t = X.twin(w); if (t !== w && t === b) return hit('twin', 1); if (b.length >= 5 && w !== b && !FINE.has(w) && (digits(w) === b || (b.length > 5 && w === main && digits(w).replace(/l/g, 'i') === b.replace(/l/g, 'i')) || w.replace(/rn/g, 'm').replace(/vv/g, 'w') === b)) return hit('twin', 1); }
      const here = words.includes(b) || (b.length >= 6 && !PLAIN.has(b) && main.replace(/-/g, '').includes(b) && !FINE.has(main));
      /* the real address worn as a front: binance.com.something.io */
      for (let i = 0; i + tld.length < show.length - suf; i++) if (show[i] === b && tld.every((x, j) => show[i + 1 + j] === x)) return hit('front', 1);
      /* a plain word needs its bait right there in the registered name; a short name inside a longer word needs it as well */
      const loose = !words.includes(b) && b.length < 7; if (here && b !== main && (PLAIN.has(b) || loose ? mainBait || (loose && BAIT.test(main.split(b).join(' '))) : bait)) return hit('bait', 1); if (PLAIN.has(b)) continue;
      if (b.length >= 7 && main !== b && !FINE.has(main) && [main, main.replace(/-/g, ''), ...main.split('-')].some(w => !FINE.has(w) && X.near(w, b) === 1)) { const h = hit('typo', BIG.has(b) || bait || X.BRANDS[b].some(d => d.split('.').slice(1).join('.') === dom.split('.').slice(1).join('.'))); if (h.hard) return h; soft = soft || h; continue; }
      if (here && !loose && !soft) soft = hit('name');
    }
    if (!soft && odd) return { b: '', to: '', how: 'letters', hard: false };
    return soft;
  };
  /* an ending a person's typing or a sentence leaves on a link; a loop from the ends, so a long tail costs nothing */
  X.trim = s => { s = String(s || '').trim(); let a = 0, b = s.length; while (a < b && '<("\'«['.includes(s[a])) a++; while (b > a && '>)"\'»،؛.,!؟]'.includes(s[b - 1])) b--; return s.slice(a, b); };

  X.parse = function (raw) {
    let s = String(raw || ''); if (!s) return null; if (!/^https?:\/\//i.test(s)) { if (s.length > 4000) return null; s = X.trim(s); if (!s || /\s/.test(s)) return null; } if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[^/]*\.[^/]*:\d/.test(s)) s = 'https://' + s;
    let x; try { x = new URL(s); } catch (e) { return null; } if (!/^https?:$/.test(x.protocol)) return null; const h = x.hostname.toLowerCase().replace(/\.$/, ''); if ((!h.includes('.') && !h.includes(':')) || h.length > 253) return null; return { x, host: h.replace(/^www\./, ''), full: h };
  };
  X.isIP = h => /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.startsWith('[');
  X.homeNet = h => h === 'localhost' || (X.isIP(h) && (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || /^\[(::1|f[cd]|fe80)/.test(h))) || /\.(local|lan|internal|home\.arpa)$/.test(h);

  /* a link → {host, dom, ok official, why [{k, lv r|a|g, v}], lv bad|warn|ok, like} */
  X.link = function (raw) {
    const p = X.parse(raw); if (!p) return null; const { x, host } = p, dom = X.regDomain(host), R = { url: x.href, host, dom, official: X.OFFICIAL.has(dom), why: [], like: null }, add = (k, lv, v) => R.why.push({ k, lv, v: v || '' });
    /* binance.com@evil.io opens evil.io; a plain user name before the @ is only unusual */
    if (x.username || x.password) { let u = x.username + ':' + x.password; try { u = decodeURIComponent(u); } catch (e) { } if (/[^.]\.[a-z]{2}/i.test(u) || Object.keys(X.BRANDS).some(b => !NEVER.has(b) && u.toLowerCase().includes(b))) add('user', 'r', host); else if (!X.homeNet(host)) add('user', 'a', host); }
    if (X.isIP(host)) { if (!X.homeNet(host)) add('ip', 'a', host); } else { const l = X.like(host); R.like = l; if (l) add(l.how, l.hard ? 'r' : 'a', l.to || host.split('.').map(X.puny).join('.')); }
    if (x.protocol === 'http:' && !X.homeNet(host)) add('http', 'a'); if (x.port && !X.homeNet(host)) add('port', 'a', x.port);
    if (SHORT.has(host)) add('short', 'a'); else if (ANYONE.some(d => under(host, d))) add('anyone', 'a', dom);
    const f = X.file(x.pathname.slice(-400).split('/').pop()); if (f.two) add('two', 'r', f.name); else if (f.risky) add('file', 'a', f.name);
    if (R.official && !R.why.some(w => w.lv === 'r')) add('official', 'g', dom);
    R.lv = R.why.some(w => w.lv === 'r') ? 'bad' : R.why.some(w => w.lv === 'a') ? 'warn' : 'ok'; return R;
  };

  /* a file name → is it a kind that runs, and is it a program dressed as a document */
  X.file = function (name) {
    let n = String(name || ''); try { n = decodeURIComponent(n); } catch (e) { } n = n.split(/[\\/]/).pop(); const m = /\.([a-z0-9]{1,5})\s*$/i.exec(n), e = m ? m[1].toLowerCase() : '';
    return { name: n.replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 120), ext: e, risky: X.RISKY.includes(e), two: /[\u202a-\u202e\u2066-\u2069]/.test(n) || (X.RISKY.includes(e) && /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|webp|mp4|mp3|txt|csv|zip)[\s_]*\.[a-z0-9]{1,5}\s*$/i.test(n)) };
  };

  /* ---------- wallet addresses */
  X.kind = function (s) {
    s = String(s || '').trim(); if (/^0x[0-9a-fA-F]{40}$/.test(s)) return 'evm'; if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s)) return 'tron'; if (/^(bc1[ac-hj-np-z02-9]{25,62}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(s)) return 'btc';
    if (/^(EQ|UQ)[A-Za-z0-9_-]{46}$/.test(s)) return 'ton'; if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) && /\d/.test(s) && /[A-Z]/.test(s) && /[a-z]/.test(s)) return 'sol'; return '';
  };
  const flat = s => X.kind(s) === 'evm' || /^bc1/i.test(s) ? s.trim().toLowerCase() : s.trim();
  X.same = (a, b) => flat(a) === flat(b);
  /* same start and same end, other middle: how a poisoned address is made to pass a quick look */
  X.twins = (a, b) => { a = flat(a); b = flat(b); const k = /^(0x|bc1)/.test(a) ? a.match(/^(0x|bc1)/)[0].length : 1; return a !== b && a.slice(k, k + 3) === b.slice(k, k + 3) && a.slice(-3) === b.slice(-3); };
  X.HEAD = { evm: 'Ethereum · BNB Chain · …', tron: 'TRON', btc: 'Bitcoin', ton: 'TON', sol: 'Solana' };

  /* ---------- the words of a message */
  X.RULES = [
    ['seed', 'r', /(seed|recovery|secret)[\s-]*(phrase|words)|mnemonic|private[\s-]*key|(۱۲|12|۲۴|24)\s*کلمه|عبارت\s*(بازیابی|پشتیبان)|کلمات\s*بازیابی|کلید\s*خصوصی|ڕستەی\s*(گەڕاندنەوە|نهێنی)|کلیلی\s*تایبەت|عبارة\s*الاسترداد|المفتاح\s*الخاص|hevoka\s*vegerandin/i],
    ['double', 'r', /(double|2x|triple)\s*(your|the)?\s*(crypto|btc|usdt|eth|money)|send\s*\d+.{0,30}(receive|get\s*back)|دو\s*برابر|سه\s*برابر|دوو\s*هێندە|ضعف\s*(أموالك|المبلغ)/i],
    ['profit', 'r', /guaranteed\s*(profit|return)|risk[\s-]*free\s*(profit|return)|\d{1,3}\s*%\s*(daily|per\s*day|weekly|a\s*day)|سود\s*(تضمینی|قطعی|روزانه\s*[\d۰-۹])|درآمد\s*تضمینی|قازانجی\s*(گەرەنتی|مسۆگەر)|ربح\s*(مضمون|يومي)/i],
    ['giveaway', 'a', /airdrop|giveaway|claim\s*(your|now|free)|free\s*(btc|usdt|eth|crypto|tokens?)|ایر\s*دراپ|توکن\s*رایگان|جایزه\s*(ارز|تتر|بیت)|دیاری\s*بێبەرامبەر|خەڵات|جائزة/i],
    ['urgent', 'a', /urgent|within\s*\d+\s*(hours?|minutes?)|last\s*chance|act\s*now|account\s*(will\s*be\s*)?(suspended|locked|closed)|فوری|همین\s*الان|حساب.{0,15}(مسدود|بسته|قفل)|بەپەلە|حسابەکەت.{0,15}(دادەخرێت|دەبەسترێت)|عاجل/i],
    ['support', 'a', /(support|admin|helpdesk).{0,40}(dm|message\s*me|whatsapp|telegram|contact)|verify\s*your\s*wallet|sync\s*(your\s*)?wallet|پشتیبانی.{0,40}(پیام\s*بده|پی\s*وی|واتساپ|تلگرام)|تأیید\s*کیف\s*پول|سەپۆرت.{0,30}(نامە|تێلێگرام)/i],
    ['wallet', 'a', /connect\s*(your\s*)?wallet|approve\s*(the\s*)?(transaction|contract)|کیف\s*پول.{0,20}(وصل|متصل)|اتصال\s*کیف\s*پول|جزدان.{0,20}(ببەستە|پەیوەست)/i]
  ];
  /* a message → its links, its addresses and what it asks for */
  X.text = function (raw) {
    const t = String(raw || '').slice(0, 8000), found = t.match(/\bhttps?:\/\/[^\s<>"'،]+|(?<![\w@.])(?:[\p{L}\d-]{1,63}\.){1,8}(?:com|net|org|io|xyz|app|info|top|site|online|live|pro|vip|cc|me|finance|exchange|ir|co|club|link|shop|store|biz|us|ru|cn|in|asia|life|world|fun|bond|sbs|cfd|lat|icu|dev|page|network|cloud|tech)(?![\p{L}\d])(?:\/[^\s<>"'،]*)?/giu) || [];
    const links = [...new Set(found)].slice(0, 6).map(l => X.link(X.trim(l))).filter(Boolean), addrs = [...new Set(t.split(/[\s,;،؛()"'<>]+/).filter(w => X.kind(w)))].slice(0, 6);
    const rules = X.RULES.filter(r => r[2].test(t)).map(r => ({ k: r[0], lv: r[1] })), red = rules.some(r => r.lv === 'r') || links.some(l => l.lv === 'bad'), am = rules.length + links.filter(l => l.lv === 'warn').length;
    return { links, addrs, rules, lv: red ? 'bad' : am ? 'warn' : 'ok', empty: !links.length && !addrs.length && !rules.length };
  };
  /* whatever was pasted: one link, one address, or a message */
  X.what = function (raw) { const s = String(raw || '').trim(); if (!s) return null; const k = X.kind(s); if (k) return { t: 'addr', a: s, k }; if (!/\s/.test(s) && /\./.test(s)) { const l = X.link(X.trim(s)); if (l) return { t: 'link', l }; } return { t: 'text', m: X.text(s) }; };
  return X;
});
