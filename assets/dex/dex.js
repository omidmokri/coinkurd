/* entekhab.net /dex/ — trade on Hyperliquid (perpetuals) and swap on CoW Protocol from the person's own wallet.
   The site holds no funds and keeps no key: every approval and every CoW order is signed in the person's wallet;
   Hyperliquid orders are signed by an API wallet that the person approves, which can trade but never withdraw, and
   whose key lives only in this tab's memory (gone when the tab closes). Each venue's barred countries are closed
   off: the location comes from dYdX's public /v4/geo service, and if it cannot be read, trading stays off.
   The site's fee (to the Zagros wallet) is shown before anything is signed. */
(function () {
  'use strict';
  var win = window, doc = document, de = doc.documentElement, K = win.EKDXCORE, LB = win.EKDXLIB;
  if (!win.liveRefresh) { win.liveRefresh = function () { }; }   // no outside price socket on this page
  var CFG = {};
  try { CFG = JSON.parse(doc.getElementById('dx-cfg').textContent) || {}; } catch (e) { CFG = {}; }
  var HL_API = 'https://api.hyperliquid.xyz', GEO = 'https://api.dydx.exchange/v4/geo', COW = 'https://api.cow.fi/';
  var $ = function (id) { return doc.getElementById(id); };

  /* ---------------- language (same contract as the other tool pages) ---------------- */
  var lang = 'fa';
  try { var l0 = win.localStorage.getItem('ck_lang'); if (l0 === 'ckb' || l0 === 'en') { lang = l0; } } catch (e) { }
  function ap(l) {
    if (l !== 'fa' && l !== 'ckb' && l !== 'en') { return; }
    lang = l; try { win.localStorage.setItem('ck_lang', l); } catch (e) { }
    var D = l === 'en' ? 'ltr' : 'rtl'; if (de.getAttribute('lang') !== l) { de.setAttribute('lang', l); } if (de.getAttribute('dir') !== D) { de.setAttribute('dir', D); }   // the same value again restyles the whole page
    var all = doc.querySelectorAll('[data-lang]');
    for (var i = 0; i < all.length; i++) { var id = all[i].id; if (id === 'ekh' || id === 'ekf' || id === 'ekb') { continue; } all[i].hidden = all[i].getAttribute('data-lang') !== l; }
    try { win.dispatchEvent(new win.CustomEvent('ek-lang', { detail: l })); } catch (e) { }
    redraw();
  }
  win.I18N = 1; win.EKSET = ap; win.EKL = function () { return lang; };
  doc.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#langs button[data-l],.ek-lang button[data-l]'); if (b) { ev.preventDefault(); ev.stopPropagation(); ap(b.getAttribute('data-l')); } }, true);

  var M = {
    geo_wait: ['در حال بررسی کشور شما…', 'وڵاتەکەت دەپشکنرێت…', 'Checking your country…'],
    geo_fail: ['کشور شما مشخص نشد، پس معامله خاموش می‌ماند. دوباره امتحان کنید.', 'وڵاتەکەت دیاری نەکرا، بۆیە مامەڵە کوژاوە دەمێنێت. دووبارە هەوڵ بدەرەوە.', "Your country could not be confirmed, so trading stays off. Try again."],
    geo_ok: ['کشور شما: ', 'وڵاتەکەت: ', 'Your country: '],
    blocked: ['این صرافی کاربران کشور شما را نمی‌پذیرد. معامله از اینجا بسته است.', 'ئەم ئاڵوگۆڕگەیە بەکارهێنەرانی وڵاتەکەت وەرناگرێت. مامەڵە لێرەوە داخراوە.', 'This exchange does not accept users from your country. Trading is closed here.'],
    attest: ['اول تأیید کنید که ساکن یا شهروند هیچ‌کدام از این کشورها نیستید.', 'سەرەتا پشتڕاستی بکەرەوە کە دانیشتوو یان هاووڵاتیی هیچ کام لەم وڵاتانە نیت.', 'First confirm you neither live in nor are a citizen of any of these countries.'],
    nowallet: ['کیف پولی در این مرورگر پیدا نشد. صفحه را در مرورگر داخل کیف پول خود (مثل MetaMask یا Rabby) باز کنید.', 'هیچ جزدانێک لەم وێبگەڕەدا نەدۆزرایەوە. پەڕەکە لە وێبگەڕی ناو جزدانەکەت بکەرەوە (وەک MetaMask یان Rabby).', 'No wallet found in this browser. Open the page in your wallet\'s own browser (such as MetaMask or Rabby).'],
    connect: ['اتصال کیف پول', 'بەستنەوەی جزدان', 'Connect wallet'],
    rejected: ['در کیف پول رد شد.', 'لە جزدانەکەدا ڕەتکرایەوە.', 'Rejected in the wallet.'],
    sign_builder: ['۱ از ۲: در کیف پول، اجازه‌ی کارمزد سایت (حداکثر ', '١ لە ٢: لە جزدانەکەدا، ڕێگە بە کرێی ماڵپەڕ بدە (زۆرترین ', '1 of 2: in your wallet, allow the site fee (at most '],
    sign_builder2: [') را امضا کنید.', ') واژووی بکە.', ').'],
    sign_agent: ['در کیف پول، کلید معامله‌ی این صفحه را تأیید کنید. این کلید فقط می‌تواند معامله کند، نه برداشت، و با بستن صفحه پاک می‌شود.', 'لە جزدانەکەدا، کلیلی مامەڵەی ئەم پەڕەیە پشتڕاست بکەرەوە. تەنها دەتوانێت مامەڵە بکات، نەک دەرهێنان، و بە داخستنی پەڕەکە دەسڕدرێتەوە.', 'In your wallet, approve this page\'s trading key. It can trade but never withdraw, and it is erased when you close the page.'],
    enabled: ['معامله فعال شد.', 'مامەڵە چالاک بوو.', 'Trading is on.'],
    sending: ['در حال ارسال…', 'دەنێردرێت…', 'Sending…'],
    filled: ['پر شد: ', 'پڕ بوو: ', 'Filled: '],
    resting: ['سفارش ثبت شد و در دفتر سفارش است.', 'داواکاری تۆمارکرا و لە دەفتەری داواکارییەکاندایە.', 'Order placed and resting on the book.'],
    err: ['خطا: ', 'هەڵە: ', 'Error: '],
    min10: ['حداقل ارزش سفارش ۱۰ دلار است.', 'کەمترین بەهای داواکاری ١٠ دۆلارە.', 'The minimum order value is $10.'],
    nofund: ['حساب Hyperliquid شما موجودی ندارد. اول از سایت رسمی Hyperliquid واریز کنید.', 'هەژماری Hyperliquid ـەکەت باڵانسی نییە. سەرەتا لە ماڵپەڕی فەرمیی Hyperliquid پارە دابنێ.', 'Your Hyperliquid account has no balance. Deposit first on Hyperliquid\'s official site.'],
    sitefee: ['کارمزد سایت (برای کاشت نهال در زاگرس): ', 'کرێی ماڵپەڕ (بۆ چاندنی نەمام لە زاگرۆس): ', 'Site fee (for planting saplings in the Zagros): '],
    exfee: ['کارمزد خود صرافی: ', 'کرێی خودی ئاڵوگۆڕگەکە: ', "The exchange's own fee: "],
    nosite: ['کارمزد سایت فعلاً صفر است.', 'کرێی ماڵپەڕ ئێستا سفرە.', 'The site fee is zero for now.'],
    q_wait: ['در حال گرفتن قیمت…', 'نرخ وەردەگیرێت…', 'Getting a quote…'],
    q_recv: ['دریافت تقریبی: ', 'وەرگرتنی نزیکەیی: ', 'You receive about: '],
    q_min: ['حداقل دریافت: ', 'کەمترین وەرگرتن: ', 'At least: '],
    q_net: ['هزینه‌ی شبکه: ', 'تێچووی تۆڕ: ', 'Network cost: '],
    q_prot: ['کارمزد پروتکل CoW: ', 'کرێی پرۆتۆکۆلی CoW: ', 'CoW protocol fee: '],
    approve: ['در کیف پول، اجازه‌ی خرج همین مقدار را بدهید (یک تراکنش).', 'لە جزدانەکەدا، ڕێگەی خەرجکردنی ئەم بڕە بدە (یەک مامەڵە).', 'In your wallet, allow spending exactly this amount (one transaction).'],
    approving: ['منتظر تأیید تراکنش اجازه روی شبکه…', 'چاوەڕێی پشتڕاستبوونەوەی مامەڵەی ڕێگەپێدان لە تۆڕ…', 'Waiting for the approval to confirm on-chain…'],
    sign_order: ['در کیف پول، سفارش را امضا کنید. امضا هزینه‌ی گس ندارد.', 'لە جزدانەکەدا، داواکارییەکە واژوو بکە. واژوو تێچووی گازی نییە.', 'Sign the order in your wallet. Signing costs no gas.'],
    placed: ['سفارش ثبت شد. وضعیت: ', 'داواکاری تۆمارکرا. دۆخ: ', 'Order placed. Status: '],
    lowbal: ['موجودی کافی نیست.', 'باڵانس بەس نییە.', 'Not enough balance.'],
    badchain: ['این شبکه پشتیبانی نمی‌شود؛ یکی از فهرست را انتخاب کنید.', 'ئەم تۆڕە پشتگیری ناکرێت؛ یەکێک لە لیستەکە هەڵبژێرە.', 'This network is not supported; pick one from the list.'],
    bal: ['موجودی: ', 'باڵانس: ', 'Balance: '],
    acct: ['ارزش حساب: ', 'بەهای هەژمار: ', 'Account value: '],
    close: ['بستن', 'داخستن', 'Close'], cancel: ['لغو', 'هەڵوەشاندنەوە', 'Cancel'],
    none: ['—', '—', '—']
  };
  function T(k) { var m = M[k]; return m ? m[lang === 'ckb' ? 1 : lang === 'en' ? 2 : 0] : k; }
  function say(el, key, extra, bad) { if (!el) { return; } el.textContent = (key ? T(key) : '') + (extra || ''); el.classList.toggle('bad', !!bad); }
  function errText(e) { var m = (e && (e.message || e.reason)) || String(e); if (e && e.code === 4001) { return T('rejected'); } return T('err') + String(m).slice(0, 180); }

  /* ---------------- network ---------------- */
  function req(url, body, ms) {
    var c = win.AbortController ? new win.AbortController() : null, t = setTimeout(function () { if (c) { c.abort(); } }, ms || 15000);
    var o = { method: body === undefined ? 'GET' : 'POST', headers: {}, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: c ? c.signal : undefined };
    if (body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return win.fetch(url, o).then(function (r) {
      clearTimeout(t);
      return r.text().then(function (s) { var j = null; try { j = JSON.parse(s); } catch (e) { } if (!r.ok) { var m = j && (j.description || j.errorType || j.error || j.response) || ('HTTP ' + r.status); throw new Error(typeof m === 'string' ? m : JSON.stringify(m)); } return j; });
    }, function (e) { clearTimeout(t); throw e; });
  }
  var info = function (b) { return req(HL_API + '/info', b); };

  /* ---------------- where the person is ---------------- */
  var geo = { state: 'wait', cc: '', rc: '' };
  function blockedFor(v) {
    if (geo.state !== 'ok') { return true; }                       // unknown means closed
    var list = (CFG.blocked && CFG.blocked[v]) || [];
    if (geo.dydxBlocked && v === 'hl') { return true; }
    return list.indexOf(geo.cc) >= 0 || list.indexOf(geo.cc + '-' + geo.rc) >= 0;
  }
  function loadGeo() {
    geo.state = 'wait'; redraw();
    req(GEO, undefined, 10000).then(function (j) {
      var g = j && j.geo; if (!g || typeof g.country !== 'string' || !/^[A-Z]{2}$/.test(g.country)) { throw new Error('geo'); }
      geo = { state: 'ok', cc: g.country, rc: typeof g.regionCode === 'string' ? g.regionCode.toUpperCase().slice(0, 4) : '', dydxBlocked: g.blocked === true };
      redraw();
    }).catch(function () { geo.state = 'fail'; redraw(); });
  }

  /* ---------------- the person's wallet ---------------- */
  var W = { p: null, acct: '', chain: 0, list: [] };
  win.addEventListener('eip6963:announceProvider', function (e) { var d = e.detail; if (d && d.provider && d.info && W.list.every(function (x) { return x.info.uuid !== d.info.uuid; })) { W.list.push(d); } });
  try { win.dispatchEvent(new win.Event('eip6963:requestProvider')); } catch (e) { }
  function provider() { if (W.list.length) { return W.list[0].provider; } return win.ethereum || null; }
  function connect() {
    var p = provider(); if (!p) { say($('dx-wmsg'), 'nowallet', '', true); return Promise.reject(new Error('no wallet')); }
    return p.request({ method: 'eth_requestAccounts' }).then(function (a) {
      if (!a || !K.ADDR.test(a[0])) { throw new Error('no account'); }
      W.p = p; W.acct = a[0];
      if (p.on && !W.hooked) { W.hooked = 1; p.on('accountsChanged', function () { win.location.reload(); }); p.on('chainChanged', function (c) { W.chain = parseInt(c, 16); onChain(); }); }
      return p.request({ method: 'eth_chainId' });
    }).then(function (c) { W.chain = parseInt(c, 16); say($('dx-wmsg'), '', ''); redraw(); onWallet(); })
      .catch(function (e) { say($('dx-wmsg'), '', errText(e), true); throw e; });
  }
  function signTyped(td) { return W.p.request({ method: 'eth_signTypedData_v4', params: [W.acct, JSON.stringify(td)] }); }
  function iso(x) { return '\u2066' + x + '\u2069'; }   // keep a figure left-to-right inside Persian/Kurdish text
  function short(a) { return a.slice(0, 6) + '…' + a.slice(-4); }

  /* ================= Hyperliquid ================= */
  var H = { mk: [], ctx: [], agent: null, agentAddr: '', builderOk: false, approved: 0, lastNonce: 0, fee: null };
  var BUILDER = CFG.receiver, BF = CFG.hl_fee_tenth_bps | 0;
  function nonce() { var n = Date.now(); if (n <= H.lastNonce) { n = H.lastNonce + 1; } H.lastNonce = n; return n; }
  function hlLoad() {
    info({ type: 'metaAndAssetCtxs' }).then(function (j) {
      if (!Array.isArray(j) || !j[0] || !Array.isArray(j[0].universe)) { throw new Error('meta'); }
      H.mk = j[0].universe; H.ctx = j[1] || [];
      var sel = $('hl-mkt'), keep = sel.value, rows = [];
      H.mk.forEach(function (m, i) { if (m && !m.isDelisted && typeof m.name === 'string') { rows.push({ i: i, n: m.name, v: Number((H.ctx[i] || {}).dayNtlVlm) || 0 }); } });
      rows.sort(function (a, b) { return b.v - a.v; });
      if (!sel.options.length) { rows.forEach(function (r) { var o = doc.createElement('option'); o.value = String(r.i); o.textContent = r.n; sel.appendChild(o); }); sel.value = keep || String(rows[0] ? rows[0].i : 0); }
      hlMarket();
    }).catch(function (e) { say($('hl-msg'), '', errText(e), true); });
    if (BUILDER && BF > 0) {
      info({ type: 'clearinghouseState', user: BUILDER }).then(function (j) { H.builderOk = Number(j && j.marginSummary && j.marginSummary.accountValue) >= 100; hlFees(); }).catch(function () { H.builderOk = false; hlFees(); });
    }
  }
  function cur() { var i = parseInt($('hl-mkt').value, 10); return { i: i, m: H.mk[i], c: H.ctx[i] || {} }; }
  function hlMarket() {
    var x = cur(); if (!x.m) { return; }
    var px = Number(x.c.markPx), prev = Number(x.c.prevDayPx), ch = prev ? (px / prev - 1) * 100 : 0;
    $('hl-px').textContent = isFinite(px) ? '$' + px.toLocaleString('en-US', { maximumFractionDigits: 6 }) : '—';
    $('hl-chg').textContent = (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%'; $('hl-chg').className = ch >= 0 ? 'up' : 'dn';
    $('hl-fund').textContent = isFinite(Number(x.c.funding)) ? (Number(x.c.funding) * 100).toFixed(4) + '%' : '—';
    $('hl-vol').textContent = '$' + Math.round(Number(x.c.dayNtlVlm) || 0).toLocaleString('en-US');
    var lev = $('hl-lev'), max = Math.max(1, Math.min(50, x.m.maxLeverage | 0)), want = Math.min(Number(lev.value) || 5, max);
    lev.textContent = ''; [1, 2, 3, 5, 10, 20, 25, 40, 50].filter(function (v) { return v <= max; }).forEach(function (v) { var o = doc.createElement('option'); o.value = String(v); o.textContent = v + 'x'; lev.appendChild(o); });
    lev.value = String([1, 2, 3, 5, 10, 20, 25, 40, 50].filter(function (v) { return v <= want; }).pop() || 1);
    hlCalc();
  }
  function hlSide() { var b = doc.querySelector('#hl .dx-side button.on'); return b ? b.getAttribute('data-side') : 'buy'; }
  function hlPlan() {
    var x = cur(); if (!x.m) { throw new Error('market'); }
    var usd = Number(($('hl-usd').value || '').trim()), isBuy = hlSide() === 'buy', mark = Number(x.c.midPx || x.c.markPx);
    if (!(usd > 0)) { return null; }
    var limit = $('hl-type').value === 'limit', px;
    if (limit) { var lp = Number(($('hl-lpx').value || '').trim()); if (!(lp > 0)) { return null; } px = K.hlPx(lp, x.m.szDecimals); }
    else { var sl = Number($('hl-slip').value) / 100; px = K.hlPx(mark * (isBuy ? 1 + sl : 1 - sl), x.m.szDecimals); }
    var sz = K.hlSz(usd / (limit ? Number(px) : mark), x.m.szDecimals);
    return { asset: x.i, isBuy: isBuy, px: px, sz: sz, tif: limit ? 'Gtc' : 'Ioc', usd: Number(sz) * (limit ? Number(px) : mark), name: x.m.name };
  }
  function hlCalc() {
    var p = null; try { p = hlPlan(); } catch (e) { p = null; }
    $('hl-szv').textContent = p ? p.sz + ' ' + p.name + (p.tif === 'Ioc' ? '' : ' @ ' + p.px) : '—';
    hlFees();
  }
  function hlFees() {
    var site = (H.builderOk && BF > 0) ? (BF / 1000) : 0, ex = H.fee != null ? H.fee : 0.045;
    var p = null; try { p = hlPlan(); } catch (e) { }
    var t = T('exfee') + iso(ex.toFixed(4).replace(/0+$/, '') + '%' + (p ? ' ($' + (p.usd * ex / 100).toFixed(2) + ')' : '')) + ' · ';
    t += site ? T('sitefee') + iso(site + '%' + (p ? ' ($' + (p.usd * site / 100).toFixed(2) + ')' : '')) : T('nosite');
    $('hl-fees').textContent = t;
  }
  function hlAccount() {
    if (!W.acct) { return; }
    Promise.all([info({ type: 'clearinghouseState', user: W.acct }), info({ type: 'openOrders', user: W.acct }), info({ type: 'userFees', user: W.acct }).catch(function () { return null; }),
      BUILDER && BF ? info({ type: 'maxBuilderFee', user: W.acct, builder: BUILDER.toLowerCase() }).catch(function () { return 0; }) : 0])
      .then(function (r) {
        var cs = r[0] || {}, oo = Array.isArray(r[1]) ? r[1] : [], uf = r[2];
        if (uf && isFinite(Number(uf.userCrossRate))) { H.fee = Number(uf.userCrossRate) * 100; }
        H.approved = Number(r[3]) || 0;
        var av = Number(cs.marginSummary && cs.marginSummary.accountValue) || 0;
        $('hl-acct').textContent = T('acct') + iso('$' + av.toFixed(2));
        if (av < 1) { say($('hl-msg'), 'nofund'); }
        var pb = $('hl-pos'); pb.textContent = '';
        (cs.assetPositions || []).forEach(function (ap0) {
          var p = ap0 && ap0.position; if (!p || !Number(p.szi)) { return; }
          var tr = doc.createElement('tr');
          [p.coin, p.szi, p.entryPx, (Number(p.unrealizedPnl) || 0).toFixed(2), p.liquidationPx || '—'].forEach(function (v) { var td = doc.createElement('td'); td.textContent = String(v == null ? '—' : v); tr.appendChild(td); });
          var td = doc.createElement('td'), b = doc.createElement('button'); b.type = 'button'; b.className = 'dx-mini'; b.textContent = T('close');
          b.addEventListener('click', function () { hlClose(p); }); td.appendChild(b); tr.appendChild(td); pb.appendChild(tr);
        });
        var ob = $('hl-ord'); ob.textContent = '';
        oo.forEach(function (o) {
          var tr = doc.createElement('tr');
          [o.coin, o.side === 'B' ? '▲' : '▼', o.sz, o.limitPx].forEach(function (v) { var td = doc.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
          var td = doc.createElement('td'), b = doc.createElement('button'); b.type = 'button'; b.className = 'dx-mini'; b.textContent = T('cancel');
          b.addEventListener('click', function () { hlCancel(o); }); td.appendChild(b); tr.appendChild(td); ob.appendChild(tr);
        });
        hlFees(); redraw();
      }).catch(function (e) { say($('hl-msg'), '', errText(e), true); });
  }
  function userSigned(primary, action) {
    return signTyped(K.hlUserTyped(primary, action)).then(function (sig) {
      var body = { action: action, nonce: action.nonce, signature: K.splitSig(sig), vaultAddress: null, expiresAfter: null };
      return req(HL_API + '/exchange', body);
    }).then(hlOk);
  }
  function hlOk(j) { if (!j || j.status !== 'ok') { throw new Error(j && typeof j.response === 'string' ? j.response : 'rejected'); } return j; }
  function hlEnable() {
    if (blockedFor('hl') || !$('hl-ok').checked) { return; }
    var msg = $('hl-msg'), btn = $('hl-enable'); btn.disabled = true;
    var chainHex = '0x' + (W.chain || 1).toString(16), step = Promise.resolve();
    if (H.builderOk && BF > 0 && H.approved < BF) {
      step = step.then(function () { say(msg, 'sign_builder', BF / 1000 + '%' + T('sign_builder2')); return userSigned('HyperliquidTransaction:ApproveBuilderFee', K.hlApproveBuilder(BUILDER, K.hlRate(BF), nonce(), chainHex)); })
        .then(function () { H.approved = BF; });
    }
    step.then(function () {
      say(msg, 'sign_agent');
      var key = LB.newKey(), addr = LB.addrOf(key);
      return userSigned('HyperliquidTransaction:ApproveAgent', K.hlApproveAgent(addr, 'entekhab', nonce(), chainHex)).then(function () { H.agent = key; H.agentAddr = addr; });
    }).then(function () { say(msg, 'enabled'); redraw(); hlAccount(); })
      .catch(function (e) { say(msg, '', errText(e), true); }).then(function () { btn.disabled = false; });
  }
  function l1(action) {
    if (!H.agent) { return Promise.reject(new Error('not enabled')); }
    var n = nonce(), s = K.rsv(LB.sign(K.typedDigest(K.hlL1Typed(action, n)), H.agent));
    return req(HL_API + '/exchange', { action: action, nonce: n, signature: s, vaultAddress: null, expiresAfter: null }).then(hlOk);
  }
  function builder() { return (H.builderOk && BF > 0 && H.approved >= BF) ? { b: BUILDER, f: BF } : null; }
  function statusOf(j) {
    var st = j.response && j.response.data && j.response.data.statuses && j.response.data.statuses[0];
    if (!st) { return T('enabled'); }
    if (st.error) { throw new Error(st.error); }
    if (st.filled) { return T('filled') + st.filled.totalSz + ' @ ' + st.filled.avgPx; }
    return T('resting');
  }
  var levSet = {};
  function hlGo() {
    if (blockedFor('hl') || !H.agent) { return; }
    var msg = $('hl-msg'), p;
    try { p = hlPlan(); } catch (e) { say(msg, '', errText(e), true); return; }
    if (!p || !(Number(p.sz) > 0)) { return; }
    if (p.usd < 10) { say(msg, 'min10', '', true); return; }
    var lev = parseInt($('hl-lev').value, 10), go = $('hl-go'); go.disabled = true; say(msg, 'sending');
    var pre = levSet[p.asset] === lev ? Promise.resolve() : l1({ type: 'updateLeverage', asset: p.asset, isCross: true, leverage: lev }).then(function () { levSet[p.asset] = lev; });
    pre.then(function () { return l1(K.hlOrderAction([K.hlOrderWire({ asset: p.asset, isBuy: p.isBuy, px: p.px, sz: p.sz, reduceOnly: false, tif: p.tif })], builder())); })
      .then(function (j) { say(msg, '', statusOf(j)); hlAccount(); })
      .catch(function (e) { say(msg, '', errText(e), true); }).then(function () { go.disabled = false; });
  }
  function hlClose(pos) {
    var i = -1; H.mk.forEach(function (m, k) { if (m && m.name === pos.coin) { i = k; } }); if (i < 0) { return; }
    var m = H.mk[i], c = H.ctx[i] || {}, long = Number(pos.szi) > 0, mark = Number(c.midPx || c.markPx), sl = Number($('hl-slip').value) / 100;
    var w = K.hlOrderWire({ asset: i, isBuy: !long, px: K.hlPx(mark * (long ? 1 - sl : 1 + sl), m.szDecimals), sz: K.normDec(String(pos.szi).replace('-', '')), reduceOnly: true, tif: 'Ioc' });
    say($('hl-msg'), 'sending');
    l1(K.hlOrderAction([w], builder())).then(function (j) { say($('hl-msg'), '', statusOf(j)); hlAccount(); }).catch(function (e) { say($('hl-msg'), '', errText(e), true); });
  }
  function hlCancel(o) {
    var i = -1; H.mk.forEach(function (m, k) { if (m && m.name === o.coin) { i = k; } }); if (i < 0) { return; }
    l1({ type: 'cancel', cancels: [{ a: i, o: Number(o.oid) }] }).then(function () { hlAccount(); }).catch(function (e) { say($('hl-msg'), '', errText(e), true); });
  }

  /* ================= CoW Protocol ================= */
  var C = { toks: {}, q: null, busy: false, t: 0 }, PF = CFG.cow_fee_bps | 0;
  function cowNet() { return K.COW_API[W.chain] ? W.chain : 0; }
  function tok(addr) { return (C.toks[W.chain] || []).filter(function (t) { return t.a === addr; })[0]; }
  function cowFill() {
    var chain = cowNet(), s = $('cow-sell'), b = $('cow-buy'); if (!chain) { return; }
    if (s.getAttribute('data-c') === String(chain)) { return; }
    s.textContent = ''; b.textContent = '';
    (C.toks[chain] || []).forEach(function (t) { [s, b].forEach(function (el) { var o = doc.createElement('option'); o.value = t.a; o.textContent = t.s; el.appendChild(o); }); });
    s.setAttribute('data-c', String(chain));
    var list = C.toks[chain] || []; var usdc = list.filter(function (t) { return /^USDC$/.test(t.s); })[0], weth = list.filter(function (t) { return /^W(ETH|BNB|AVAX|POL)$|^WETH\.e$/.test(t.s); })[0];
    if (usdc) { s.value = usdc.a; } if (weth) { b.value = weth.a; } else if (list[1]) { b.value = list[1].a; }
  }
  function call(to, data) { return W.p.request({ method: 'eth_call', params: [{ to: to, data: data }, 'latest'] }).then(function (h) { return BigInt(h && h !== '0x' ? h : 0); }); }
  function cowBal() {
    var t = tok($('cow-sell').value); if (!t || !W.acct) { $('cow-bal').textContent = ''; return Promise.resolve(0n); }
    return call(t.a, K.erc20Balance(W.acct)).then(function (v) { $('cow-bal').textContent = T('bal') + iso(K.fromUnits(v, t.d, 6) + ' ' + t.s); return v; }).catch(function () { return 0n; });
  }
  function onChain() {
    var ok = !!cowNet(); say($('cow-msg'), ok ? '' : 'badchain', '', !ok);
    $('cow-chain').value = ok ? String(W.chain) : ''; cowFill(); cowBal(); C.q = null; cowShow(); redraw();
  }
  function cowQuote() {
    C.q = null; cowShow();
    var chain = cowNet(), st = tok($('cow-sell').value), bt = tok($('cow-buy').value), amt = ($('cow-amt').value || '').trim();
    if (!chain || !st || !bt || !amt || !W.acct || blockedFor('cow') || st.a === bt.a) { return Promise.resolve(null); }
    var units; try { units = K.toUnits(amt, st.d); } catch (e) { say($('cow-msg'), '', errText(e), true); return Promise.resolve(null); }
    if (units <= 0n) { return Promise.resolve(null); }
    var slip = Number($('cow-slip').value) | 0, ad = K.cowAppData('entekhab', slip, PF, CFG.receiver || '');
    var my = ++C.t; say($('cow-msg'), 'q_wait');
    return req(COW + K.COW_API[chain] + '/api/v1/quote', {
      sellToken: st.a, buyToken: bt.a, from: W.acct, receiver: W.acct, appData: ad.full, appDataHash: ad.hash,
      sellTokenBalance: 'erc20', buyTokenBalance: 'erc20', kind: 'sell', sellAmountBeforeFee: units.toString(),
      priceQuality: 'verified', signingScheme: 'eip712', validFor: 1800
    }).then(function (j) {
      if (my !== C.t) { return null; }
      var q = j && j.quote; if (!q || q.sellToken.toLowerCase() !== st.a.toLowerCase() || q.buyToken.toLowerCase() !== bt.a.toLowerCase() || q.kind !== 'sell') { throw new Error('quote does not match the request'); }
      var prot = j.protocolFeeBps != null ? Number(j.protocolFeeBps) : 0; if (!(prot >= 0 && prot < 100)) { prot = 0; }
      var a = K.cowSellAmounts(q, slip, PF, prot);
      if (a.sellAmount !== units) { throw new Error('quote amount changed'); }
      C.q = { chain: chain, st: st, bt: bt, a: a, ad: ad, id: j.id, validTo: Number(q.validTo), at: Date.now(), slip: slip };
      say($('cow-msg'), ''); cowShow(); return C.q;
    }).catch(function (e) { if (my === C.t) { say($('cow-msg'), '', errText(e), true); } return null; });
  }
  function cowShow() {
    var q = C.q, el = $('cow-q');
    if (!q) { el.hidden = true; redraw(); return; }
    el.hidden = false;
    $('cow-out').textContent = T('q_recv') + iso(K.fromUnits(q.a.expected, q.bt.d, 6) + ' ' + q.bt.s);
    $('cow-min').textContent = T('q_min') + iso(K.fromUnits(q.a.buyAmount, q.bt.d, 6) + ' ' + q.bt.s + ' (' + (q.slip / 100) + '%)');
    $('cow-net').textContent = T('q_net') + iso(K.fromUnits(q.a.networkInSell, q.st.d, 6) + ' ' + q.st.s);
    $('cow-fee').textContent = PF > 0 ? T('sitefee') + iso((PF / 100) + '% = ' + K.fromUnits(q.a.partnerFee, q.bt.d, 6) + ' ' + q.bt.s) : T('nosite');
    $('cow-prot').textContent = q.a.protocolFee > 0n ? T('q_prot') + iso(K.fromUnits(q.a.protocolFee, q.bt.d, 6) + ' ' + q.bt.s) : '';
    redraw();
  }
  function waitTx(h) {
    var n = 0;
    return new Promise(function (res, rej) {
      (function poll() {
        W.p.request({ method: 'eth_getTransactionReceipt', params: [h] }).then(function (r) {
          if (r && r.status) { return r.status === '0x1' ? res() : rej(new Error('approval failed')); }
          if (++n > 100) { return rej(new Error('approval not confirmed')); } setTimeout(poll, 3000);
        }, function (e) { if (++n > 100) { rej(e); } else { setTimeout(poll, 3000); } });
      })();
    });
  }
  function cowGo() {
    if (blockedFor('cow') || !$('cow-ok').checked || C.busy) { return; }
    var msg = $('cow-msg'), go = $('cow-go'); C.busy = true; go.disabled = true;
    cowQuote().then(function (q) {
      if (!q) { throw new Error('no quote'); }
      return cowBal().then(function (bal) {
        if (bal < q.a.sellAmount) { throw new Error(T('lowbal')); }
        return call(q.st.a, K.erc20Allowance(W.acct, K.COW_RELAYER));
      }).then(function (al) {
        if (al >= q.a.sellAmount) { return; }
        say(msg, 'approve');
        var zeroFirst = q.chain === 1 && /^0xdac17f958d2ee523a2206206994597c13d831ec7$/i.test(q.st.a) && al > 0n;
        var send = function (amt) { return W.p.request({ method: 'eth_sendTransaction', params: [{ from: W.acct, to: q.st.a, data: K.erc20Approve(K.COW_RELAYER, amt) }] }).then(function (h) { say(msg, 'approving'); return waitTx(h); }); };
        return (zeroFirst ? send(0n) : Promise.resolve()).then(function () { return send(q.a.sellAmount); });
      }).then(function () {
        if (W.chain !== q.chain) { throw new Error(T('badchain')); }
        var order = K.cowOrder({ sellToken: q.st.a, buyToken: q.bt.a, receiver: W.acct, sellAmount: q.a.sellAmount, buyAmount: q.a.buyAmount, validTo: q.validTo, appDataHash: q.ad.hash });
        say(msg, 'sign_order');
        return signTyped(K.cowTyped(order, q.chain)).then(function (sig) {
          if (!/^0x[0-9a-fA-F]{130}$/.test(sig)) { throw new Error('bad signature'); }
          var body = {}; Object.keys(order).forEach(function (k) { body[k] = order[k]; });
          body.from = W.acct; body.signature = sig; body.signingScheme = 'eip712'; body.quoteId = q.id; body.appData = q.ad.full; body.appDataHash = q.ad.hash;
          return req(COW + K.COW_API[q.chain] + '/api/v1/orders', body);
        });
      }).then(function (uid) {
        if (typeof uid !== 'string' || !/^0x[0-9a-fA-F]{112}$/.test(uid)) { throw new Error('unexpected answer'); }
        say(msg, 'placed', 'open'); cowTrack(q.chain, uid, q.validTo);
      });
    }).catch(function (e) { say(msg, '', errText(e), true); }).then(function () { C.busy = false; go.disabled = false; });
  }
  function cowTrack(chain, uid, until) {
    $('cow-uid').textContent = uid.slice(0, 10) + '…' + uid.slice(-6);
    (function poll() {
      req(COW + K.COW_API[chain] + '/api/v1/orders/' + uid).then(function (o) {
        var s = o && typeof o.status === 'string' ? o.status : 'open';
        say($('cow-msg'), 'placed', s);
        if (s === 'fulfilled') { cowBal(); return; }
        if (s === 'open' || s === 'presignaturePending') { if (Date.now() / 1000 < until + 60) { setTimeout(poll, 5000); } }
      }).catch(function () { if (Date.now() / 1000 < until + 60) { setTimeout(poll, 8000); } });
    })();
  }

  /* ---------------- what is open, shown and enabled ---------------- */
  function redraw() {
    var g = $('dx-geo'); if (!g) { return; }
    say(g, geo.state === 'ok' ? 'geo_ok' : geo.state === 'fail' ? 'geo_fail' : 'geo_wait', geo.state === 'ok' ? geo.cc : '', geo.state === 'fail');
    $('dx-geo-retry').hidden = geo.state !== 'fail';
    /* while the answer is on its way everything is off, as before, but the panels keep their places: the page used to close up and open
       again a moment later (Omid Dabbaghchi Mokri, 2026-12-26) */
    var wt = geo.state === 'wait';
    ['hl', 'cow'].forEach(function (v) {
      var bl = blockedFor(v), shut = bl && !wt, ok = $(v + '-ok').checked, box = $(v);
      box.classList.toggle('dx-closed', bl); box.classList.toggle('dx-wait', wt); $(v + '-body').inert = wt;
      $(v + '-lock').hidden = !(geo.state === 'ok' && bl);
      $(v + '-ok').disabled = bl;
      $(v + '-conn').hidden = bl || !ok || !!W.acct;
      $(v + '-need').hidden = shut || ok;
      $(v + '-body').hidden = shut;
    });
    var hlReady = !blockedFor('hl') && $('hl-ok').checked && !!W.acct;
    $('hl-enable').hidden = !hlReady || !!H.agent; $('hl-go').hidden = !hlReady || !H.agent;
    $('hl-acct').hidden = !W.acct;
    var cowReady = !blockedFor('cow') && $('cow-ok').checked && !!W.acct && !!cowNet();
    $('cow-go').hidden = !cowReady; $('cow-go').disabled = C.busy || !C.q;
    var w = $('dx-who'); if (w) { w.textContent = W.acct ? short(W.acct) : ''; }
  }
  function onWallet() { hlAccount(); onChain(); }

  function boot() {
    try { C.toks = JSON.parse($('dx-toks').textContent) || {}; } catch (e) { C.toks = {}; }
    ap(lang); loadGeo(); hlLoad(); setInterval(function () { if (!doc.hidden) { hlLoad(); if (W.acct && H.agent) { hlAccount(); } } }, 20000);
    $('dx-geo-retry').addEventListener('click', loadGeo);
    ['hl', 'cow'].forEach(function (v) { $(v + '-ok').addEventListener('change', redraw); $(v + '-conn').addEventListener('click', function () { connect().catch(function () { }); }); });
    $('hl-mkt').addEventListener('change', hlMarket);
    ['hl-usd', 'hl-lpx'].forEach(function (id) { $(id).addEventListener('input', hlCalc); });
    ['hl-type', 'hl-slip', 'hl-lev'].forEach(function (id) { $(id).addEventListener('change', function () { $('hl-lpxw').hidden = $('hl-type').value !== 'limit'; hlCalc(); }); });
    [].forEach.call(doc.querySelectorAll('#hl .dx-side button'), function (b) { b.addEventListener('click', function () { [].forEach.call(doc.querySelectorAll('#hl .dx-side button'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); hlCalc(); }); });
    $('hl-enable').addEventListener('click', hlEnable); $('hl-go').addEventListener('click', hlGo);
    $('cow-chain').addEventListener('change', function () {
      var c = parseInt($('cow-chain').value, 10); if (!W.p || !c || c === W.chain) { return; }
      W.p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x' + c.toString(16) }] }).catch(function (e) { say($('cow-msg'), '', errText(e), true); $('cow-chain').value = String(W.chain); });
    });
    var deb = 0, rq = function () { clearTimeout(deb); C.q = null; cowShow(); deb = setTimeout(cowQuote, 700); };
    ['cow-sell', 'cow-buy', 'cow-slip'].forEach(function (id) { $(id).addEventListener('change', function () { cowBal(); rq(); }); });
    $('cow-amt').addEventListener('input', rq);
    $('cow-go').addEventListener('click', cowGo);
    redraw();
  }
  if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
