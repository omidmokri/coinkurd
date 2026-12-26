/* Author: Omid Dabbaghchi Mokri */
/* entekhab.net — /market/ side panels: watchlist · news alerts · economic calendar (+ its flags on the chart) · objects.
   All personal data (lists, flags) lives only in this browser. Price and indicator alerts: alert.js. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, ic = A.ic, S = P.store, d = document;
  var BOT = 'Kurd_kurdistan_bot';

  /* ---------------------------------------------------------------- live ticker demand from several places */
  var demand = {};
  function want(src, syms) { demand[src] = syms || []; var all = {}; Object.keys(demand).forEach(function (k) { demand[k].forEach(function (s) { all[s] = 1; }); }); P.tickers.watch(Object.keys(all).slice(0, 150)); }

  /* a time span in words: «19 ساعت و 22 دقیقه», «2 days 5 h» … (two units at most) */
  function durText(sec) {
    sec = Math.max(0, sec); var dd = Math.floor(sec / 86400), hh = Math.floor(sec % 86400 / 3600), mm = Math.floor(sec % 3600 / 60), parts = [];
    if (dd) { parts.push(T('dur_d', { n: dd })); if (hh) parts.push(T('dur_h', { n: hh })); }
    else if (hh) { parts.push(T('dur_h', { n: hh })); if (mm) parts.push(T('dur_m', { n: mm })); }
    else parts.push(T('dur_m', { n: Math.max(1, mm) }));
    return parts.join(T('dur_sep'));
  }
  P.durText = durText;

  /* ================================================================ WATCHLIST */
  var W = S.get('ek_pro_watch', null);
  /* «My watchlist» is the site-wide star list (ek_watch). Until the visitor stars or edits anything it shows these
     coins, without writing them: opening this page must not star coins across the site */
  var SITE_DEF = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'XAUT'];
  function siteList() { var a = S.get('ek_watch', []); a = Array.isArray(a) ? a.filter(function (x) { return A.SYM_RE.test(x); }) : []; return a.length || W.siteEdited ? a : SITE_DEF.slice(); }
  function setSiteList(a) { S.set('ek_watch', a); W.siteEdited = 1; saveW(); }
  if (!W || typeof W !== 'object' || !Array.isArray(W.lists)) W = { lists: [], cur: 'site', flags: {}, sort: null, ff: null, fresh: 1 };
  W.flags = W.flags && typeof W.flags === 'object' ? W.flags : {};
  if (W.ord && typeof W.ord !== 'object') delete W.ord;
  function saveW() { S.set('ek_pro_watch', W); }
  var FLAGS = { r: '#ff5a4d', o: '#f7931a', y: '#facc15', g: '#34d399', b: '#38bdf8', p: '#a78bfa' };
  var TOP = [];
  /* built-in lists: every Binance coin, and Iran's market in toman (currencies, gold, coins, silver, tether) */
  var ALLB = [];   /* the universe is already in the order of the site's market file: its first 30 are «top» (Omid Dabbaghchi Mokri) */
  function loadU() { return P.universe().then(function (u) { ALLB = u || []; TOP = ALLB.slice(0, 30); if ((W.cur === 'all' || W.cur === 'top') && curBox) drawWatch(curBox); }); }
  loadU();
  /* owner 2026-12-13: every market of the site can be a list here, futures too (the same lists as the symbol search) */
  var MK = null, MKL = ['xq', 'fut', 'irt', 'forex', 'gm', 'dom', 'bs'], MKE = { xq: '🔗 ', fut: '⚡ ', irt: '🪙 ', forex: '🌍 ', gm: '🏛️ ', dom: '📊 ', bs: '🏦 ' };
  function loadM() { if (P.markets) P.markets().then(function (m) { MK = m || {}; if (MKL.indexOf(W.cur) >= 0 && curBox) drawWatch(curBox); }, function () { MK = MK || {}; }); }
  loadM(); if (P.onLists) P.onLists(function () { loadU(); loadM(); });
  function mkList(k) { if (!MK) return []; var a = MK[k === 'forex' ? 'fx2' : k] || []; return Array.isArray(a) ? a : []; }
  function isMk(k) { return MKL.indexOf(k) >= 0; }
  /* a built-in list keeps the order the trader dragged it into; what is new comes after */
  function ordered(k, a) {
    var o = W.ord && Array.isArray(W.ord[k]) ? W.ord[k] : null; if (!o) return a;
    var has = {}, seen = {}, out = []; a.forEach(function (x) { has[x] = 1; });
    o.forEach(function (x) { if (has[x] && !seen[x]) { seen[x] = 1; out.push(x); } });
    a.forEach(function (x) { if (!seen[x]) out.push(x); });
    return out;
  }
  /* the visitor's currency (fx.js): «💱 coins in EUR» = tether's rate and the top coins in that currency */
  function curQ() { return P.fx ? P.fx.cur() : 'IRT'; }
  function isLocalQ(q) { return q !== 'IRT' && q !== 'USD'; }
  function irCtx() { var l = A.LANG(); return curQ() === 'IRT' || l === 'fa' || l === 'ckb'; }
  function locList() { var q = curQ(); if (P.fx) q = P.fx.sq(q); return isLocalQ(q) ? ['USDT_' + q].concat((TOP.length ? TOP : SITE_DEF).map(function (s) { return s + '_' + q; })) : []; }
  if (W.fresh) { delete W.fresh; if (isLocalQ(curQ())) W.cur = 'loc'; }     /* a first visit in another currency opens its own list */
  /* a list that no longer exists for this currency or language (the dollar has no «coins in …», the toman list is for
     the toman, Persian and Kurdish) falls back to the nearest one; checked on every draw, since the currency can change */
  function normCur() {
    if (W.cur === 'loc' && !isLocalQ(curQ())) W.cur = curQ() === 'IRT' ? 'iran' : 'site';
    if (W.cur === 'iran' && !irCtx()) W.cur = isLocalQ(curQ()) ? 'loc' : 'site';
    if (W.cur === 'irt' && !irCtx()) W.cur = 'site';
  }
  normCur();
  function listSyms() {
    normCur();
    var a = W.cur === 'site' ? siteList() : W.cur === 'top' ? TOP : W.cur === 'all' ? ALLB : W.cur === 'iran' ? (P.irList ? P.irList() : []) : W.cur === 'loc' ? locList() : isMk(W.cur) ? mkList(W.cur) : ((W.lists[W.cur | 0] || {}).s || []);
    if (!editable()) a = ordered(String(W.cur), a);
    return a.filter(function (s) { return !isSec(s) && (P.hasLogo ? P.hasLogo(s) : !P._logoSet || P._logoSet.has(s)); });      /* never a coin without its logo */
  }
  function editable() { return W.cur !== 'top' && W.cur !== 'all' && W.cur !== 'iran' && W.cur !== 'loc' && !isMk(W.cur); }
  /* ---- sections (as on TradingView/Faraz): a list's layout is its symbols with '§name' headers between them.
     Custom lists keep the headers in their own array; the site-wide star list (ek_watch, read by other pages) stays
     symbols only, and its headers live in W.lay.site, matched against it every time it is drawn. */
  function isSec(x) { return typeof x === 'string' && x.charAt(0) === '§'; }
  function layout() {
    if (W.cur === 'site') return siteLayout();
    if (editable()) return ((W.lists[W.cur | 0] || {}).s || []).slice();
    return listSyms();
  }
  function siteLayout() {
    var syms = siteList(), lay = (W.lay && Array.isArray(W.lay.site)) ? W.lay.site : [], seen = {}, out = [];
    lay.forEach(function (x) { if (isSec(x)) out.push(x); else if (syms.indexOf(x) >= 0 && !seen[x]) { seen[x] = 1; out.push(x); } });
    syms.forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } });
    return out;
  }
  function setSiteLayout(a) { W.lay = W.lay || {}; W.lay.site = a; var syms = a.filter(function (x) { return !isSec(x); }); if (syms.join() !== siteList().join()) setSiteList(syms); else saveW(); }
  function setLayout(a) {
    if (W.cur === 'site') setSiteLayout(a);
    else if (editable()) { var L = W.lists[W.cur | 0]; if (L) { L.s = a; saveW(); } }
  }
  function sections() { return layout().filter(isSec); }
  function colKey(sec) { return String(W.cur) + sec; }
  function label(s) {                                   /* BTC · BTC تومان · BTC EUR · دلار آمریکا */
    var I = P.inst ? P.inst(s) : null; if (!I || I.kind === 'usdt') return esc(s);
    if (I.kind === 'fiat' || I.kind === 'fxr') return esc(I.base) + ' <small class="pm-tmn">' + esc(I.quote) + '</small>';
    /* only a coin priced in toman is called so: forex, futures, perpetuals, indices and Bitstamp read «toman» too (Omid Dabbaghchi Mokri) */
    if (I.kind === 'xq' || (I.kind === 'fx2' && !I.metal)) return esc(I.base) + ' <small class="pm-tmn">/' + esc(I.quote) + '</small>';
    return I.kind !== 'irt' ? esc(P.pair(s)) : esc(I.base) + ' <small class="pm-tmn">' + esc(T('toman')) + '</small>';
  }
  function fmtP(s, v) { return P.fmt(v, P.precFor ? P.precFor(s, v) : null); }
  function addTo(sym) {
    if (!A.SYM_RE.test(sym)) return;
    if (W.cur === 'site') { var a = siteList(); if (a.indexOf(sym) < 0) { a.push(sym); setSiteList(a); } }
    else if (editable()) { var L = W.lists[W.cur | 0]; if (L && L.s.indexOf(sym) < 0) L.s.push(sym); saveW(); }
  }
  function removeFrom(sym) {
    if (W.cur === 'site') setSiteList(siteList().filter(function (x) { return x !== sym; }));
    else if (editable()) { var L = W.lists[W.cur | 0]; if (L) L.s = L.s.filter(function (x) { return x !== sym; }); saveW(); }
  }
  P.watchSyms = function () { return siteLayout().filter(function (x) { return !isSec(x) && (!P.hasLogo || P.hasLogo(x)); }); };
  /* «My watchlist» changed from the symbol search (Omid Dabbaghchi Mokri): one press adds or removes a market, and the rows
     can be put in another order; the panel beside the chart shows the same list at once */
  P.watchHas = function (s) { return siteList().indexOf(s) >= 0; };
  P.watchToggle = function (s) {
    if (!A.SYM_RE.test(s)) return false;
    var a = siteList(), i = a.indexOf(s); if (i >= 0) a.splice(i, 1); else a.push(s);
    setSiteList(a); if (curBox && curBox.isConnected) drawWatch(curBox); return i < 0;
  };
  P.watchOrder = function (dom) { setSiteLayout(mergeOrder(siteLayout(), dom)); if (W.cur === 'site' && W.sort) { W.sort = null; saveW(); } if (curBox && curBox.isConnected) drawWatch(curBox); };
  /* Alt+W, as on TradingView (Omid Dabbaghchi Mokri): the chart's symbol goes into the watchlist that is open */
  P.watchAddCur = function (s) { if (!A.SYM_RE.test(s)) return; if (!editable()) { var mine = siteList(); if (mine.indexOf(s) < 0) { mine.push(s); setSiteList(mine); } A.toast(T('added', { n: P.pair(s) }) + ' · ' + T('myList')); return; }   /* an automatic list takes no coin: it goes into My watchlist */ if (layout().indexOf(s) < 0) { addTo(s); W.ff = null; saveW(); if (curBox) drawWatch(curBox); } A.toast(T('added', { n: P.pair(s) })); };
  var curBox = null;
  function drawWatch(box) {
    curBox = box; normCur();
    var lists = [{ k: 'site', n: '⭐ ' + T('myList') }].concat(isLocalQ(curQ()) ? [{ k: 'loc', n: '💱 ' + T('locList', { c: P.fx ? P.fx.sq(curQ()) : curQ() }) }] : [], [{ k: 'top', n: '🔥 ' + T('topVol') }, { k: 'all', n: '🌐 ' + T('allBinance') }],
      irCtx() ? [{ k: 'iran', n: '💵 ' + T('iranMarket') }] : [], MKL.filter(function (k) { return k !== 'irt' || irCtx(); }).map(function (k) { return { k: k, n: MKE[k] + T('cat_' + k) }; })).concat(W.lists.map(function (l, i) { return { k: String(i), n: l.n }; }));
    box.innerHTML = '<div class="pm-ph"><select class="pm-sel" aria-label="' + esc(T('lists')) + '">' + lists.map(function (l) { return '<option value="' + l.k + '"' + (String(W.cur) === l.k ? ' selected' : '') + '>' + esc(l.n) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="pm-ib" data-a="scr" title="' + esc(T('screener')) + '">' + ic('tpl') + '</button><button type="button" class="pm-ib" data-a="add" title="' + esc(T('addSym')) + '">' + ic('plus') + '</button><button type="button" class="pm-ib" data-a="more" title="' + esc(T('more')) + '">' + ic('menu') + '</button></div>' +
      '<div class="pm-flags"><button type="button" class="pm-fl' + (!W.ff && !W.fs ? ' on' : '') + '" data-f="">' + esc(T('all')) + '</button>' + Object.keys(FLAGS).map(function (f) { return '<button type="button" class="pm-fl' + (W.ff === f ? ' on' : '') + '" data-f="' + f + '" style="--c:' + FLAGS[f] + '" aria-label="' + f + '"><i></i></button>'; }).join('') +
      (editable() ? sections().map(function (x) { return '<button type="button" class="pm-fl pm-fc' + (W.fs === x ? ' on' : '') + '" data-fs="' + esc(x) + '">' + esc(x.slice(1)) + '</button>'; }).join('') + '<button type="button" class="pm-fl pm-fc" data-a="cat" title="' + esc(T('addSection')) + '" aria-label="' + esc(T('addSection')) + '">＋</button>' : '') + '</div>' +
      (listSyms().length > 25 ? '<input class="pm-in pm-wq" type="search" autocomplete="off" placeholder="' + esc(T('filterList')) + '" aria-label="' + esc(T('filterList')) + '">' : '') +
      '<div class="pm-wh"><span data-k="s">' + esc(T('symbolCol')) + '</span><span data-k="c">' + esc(T('last')) + '</span><span data-k="p">' + esc(T('chg')) + '</span></div><div class="pm-wl" role="list"></div><div class="pm-wsum"></div>';
    if (W.fs && (!editable() || sections().indexOf(W.fs) < 0)) W.fs = null;
    $('select', box).onchange = function () { W.cur = this.value; W.fs = null; saveW(); drawWatch(box); };
    $('[data-a="add"]', box).onclick = function () { if (!editable()) { toastTop(); return; } pickSym(function (s) { var had = layout().indexOf(s) >= 0; addTo(s); if (W.fs && !had) moveTo(s, W.fs, box); W.ff = null; saveW(); drawWatch(box); A.toast(T('added', { n: P.pair(s) })); }); };
    $('[data-a="more"]', box).onclick = function (e) { listMenu(e.currentTarget, box); };
    $('[data-a="scr"]', box).onclick = function () { P.screener(); };
    $$('[data-f]', box).forEach(function (b) { b.onclick = function () { W.ff = b.getAttribute('data-f') || null; if (!W.ff) W.fs = null; saveW(); drawWatch(box); }; });
    $$('[data-fs]', box).forEach(function (b) { b.onclick = function () { var x = b.getAttribute('data-fs'); W.fs = W.fs === x ? null : x; W.ff = null; saveW(); drawWatch(box); }; });
    var cat = $('[data-a="cat"]', box); if (cat) cat.onclick = function () { secName(function (n) { var L = layout(); L.push(n); setLayout(L); W.sort = null; W.ff = null; W.fs = null; saveW(); drawWatch(box); A.toast(T('sectionAdded')); }); };
    $$('.pm-wh [data-k]', box).forEach(function (s) { s.onclick = function () { var k = s.getAttribute('data-k'); W.sort = W.sort && W.sort.k === k ? (W.sort.d > 0 ? { k: k, d: -1 } : null) : { k: k, d: 1 }; saveW(); rows(box); }; });
    var wq = $('.pm-wq', box); if (wq) wq.oninput = A.debounce ? A.debounce(function () { rows(box); }, 150) : function () { rows(box); };
    /* a long list keeps live only the rows on screen; the rest got one REST snapshot */
    var wl = $('.pm-wl', box); if (wl) wl.addEventListener('scroll', visDebounced(box), { passive: true });
    if (W.cur === 'all' && ALLB.length && !box._bulk) { box._bulk = 1; for (var i = 0; i < ALLB.length && i < 600; i += 100) P._tkRest(ALLB.slice(i, i + 100)); }
    rows(box);
  }
  /* ---- market watch: every Binance coin (or Iran's market in toman) with 24h change, volume, where the price sits in
     its 24h range, and the site's 1-hour RSI and trend; sorted and filtered here, a click opens the chart */
  var MKT = null;
  function siteMarket() {
    if (!MKT || MKT.t < Date.now() - 3e5) MKT = { t: Date.now(), p: P.getJSON('/data/market.json?v=' + Math.floor(Date.now() / 3e5)).then(function (m) { var o = {}; ((m && m.coins) || []).forEach(function (c) { o[c.coin] = c; }); return o; }, function () { MKT = null; return {}; }) };
    return MKT.p;
  }
  var SCR = S.get('ek_pro_scr', null); if (!SCR || typeof SCR !== 'object') SCR = {};
  SCR = { m: SCR.m === 'iran' || SCR.m === 'loc' ? SCR.m : 'crypto', f: ['all', 'up', 'down', 'vol', 'os', 'ob', 'hi', 'lo'].indexOf(SCR.f) >= 0 ? SCR.f : 'all', k: ['s', 'c', 'p', 'q', 'r', 'rsi', 'tr'].indexOf(SCR.k) >= 0 ? SCR.k : 'q', d: SCR.d === 1 ? 1 : -1 };
  var SCOLS = ['s', 'c', 'p', 'q', 'r', 'rsi', 'tr'];
  function scrRow(s, site) {
    var I = P.inst ? P.inst(s) : null, t = P.tickers.d[s] || (P.locTicker && P.locTicker(s)) || {}, m = site[s] || (I && site[I.base]) || {}, r = t.h > t.l ? (t.c - t.l) / (t.h - t.l) : null;
    return { s: s, c: t.c, tk: t, p: t.chg, q: t.q > 0 ? t.q : null, r: r, rsi: m.rsi != null ? m.rsi : null, tr: m.trend || null };
  }
  function scrFilter(rows, f) {
    var ok2 = function (v) { return v != null && isFinite(v); };
    if (f === 'up') return rows.filter(function (x) { return x.p > 0; });
    if (f === 'down') return rows.filter(function (x) { return x.p < 0; });
    if (f === 'vol') return rows.filter(function (x) { return ok2(x.q); }).sort(function (a, b) { return b.q - a.q; }).slice(0, 50);
    if (f === 'os') return rows.filter(function (x) { return ok2(x.rsi) && x.rsi < 30; });
    if (f === 'ob') return rows.filter(function (x) { return ok2(x.rsi) && x.rsi > 70; });
    if (f === 'hi') return rows.filter(function (x) { return ok2(x.r) && x.r >= 0.95; });
    if (f === 'lo') return rows.filter(function (x) { return ok2(x.r) && x.r <= 0.05; });
    return rows;
  }
  function scrSort(rows, k, d) {
    var TR = { up: 2, range: 1, down: 0 };
    return rows.slice().sort(function (a, b) {
      if (k === 's') return d * (a.s < b.s ? -1 : a.s > b.s ? 1 : 0);
      var va = k === 'tr' ? TR[a.tr] : a[k], vb = k === 'tr' ? TR[b.tr] : b[k], na = va == null || !isFinite(va), nb = vb == null || !isFinite(vb);
      if (na || nb) return na === nb ? 0 : na ? 1 : -1;                     /* empty cells go last either way */
      return d * (va - vb);
    });
  }
  P._scr = { row: scrRow, filter: scrFilter, sort: scrSort };          /* for the tests */
  /* the screener (screener.js) works from these */
  P._wlh = { press: function (e, row, wl, o) { rowPress(e, row, wl, null, o); }, grip: function () { return GRIP; }, dragging: function () { return dragOn; }, want: want, label: label, fmtP: fmtP, siteList: siteList, setSiteList: setSiteList, curQ: curQ, isLocalQ: isLocalQ, irCtx: irCtx, isSec: isSec, siteMarket: siteMarket,
    allb: function () { return ALLB; }, setAllb: function (u) { ALLB = u || []; }, redraw: function () { if (curBox && curBox.isConnected) drawWatch(curBox); } };
  P.screener = function () {
    var Q = curQ(), LOC = isLocalQ(Q), IRC = irCtx();
    if (SCR.m === 'loc' && !LOC) SCR.m = 'crypto'; if (SCR.m === 'iran' && !IRC) SCR.m = 'crypto';
    var f = h('<div class="pm-scr"><div class="pm-scrtop"><div class="pm-seg"><button type="button" data-m="crypto"></button>' + (LOC ? '<button type="button" data-m="loc"></button>' : '') + (IRC ? '<button type="button" data-m="iran"></button>' : '') + '</div><input class="pm-in" type="search" autocomplete="off"></div>' +
      '<div class="pm-chips pm-scrf"></div><div class="pm-scrsum"></div><div class="pm-tw pm-scrw"><table class="pm-tbl pm-scrt" dir="ltr"><thead></thead><tbody></tbody></table></div><p class="pm-note"></p></div>');
    $('[data-m="crypto"]', f).textContent = T('scr_crypto'); if (IRC) $('[data-m="iran"]', f).textContent = T('scr_iran'); if (LOC) $('[data-m="loc"]', f).textContent = T('scr_loc', { c: Q });
    var q = $('input', f); q.placeholder = T('scrSearch'); q.setAttribute('aria-label', T('scrSearch'));
    $('.pm-note', f).textContent = T('scrNote');
    var chips = $('.pm-scrf', f);
    ['all', 'up', 'down', 'vol', 'os', 'ob', 'hi', 'lo'].forEach(function (k) { var b = h('<button type="button" class="pm-chip" data-f="' + k + '"></button>'); b.textContent = T('sf_' + k); chips.appendChild(b); });
    var site = {}, timer = null, busy = false;
    function syms() { return SCR.m === 'iran' ? (P.irList ? P.irList() : []).filter(function (s) { return !isSec(s); }) : SCR.m === 'loc' ? ALLB.slice(0, 600).map(function (s) { return s + '_' + Q; }) : ALLB.slice(0, 600); }
    function load() {
      if (busy || (!f.isConnected && timer)) return; busy = true;
      var go = function () {
        var L = syms(), jobs = [siteMarket().then(function (o) { site = o; })];
        if (SCR.m === 'crypto' || SCR.m === 'loc') {                /* coins in a currency: their USDT tickers (bulk REST) × the rate, worked out on paint */
          var B = SCR.m === 'loc' ? ALLB.slice(0, 600) : L;
          for (var i = 0; i < B.length; i += 100) jobs.push(P._tkRest(B.slice(i, i + 100)).catch(function () { }));
          if (SCR.m === 'loc' && P.quoteRate) jobs.push(P.quoteRate(Q).load().catch(function () { }));
        }
        else want('screener', L);
        return Promise.all(jobs);
      };
      var done = function () { busy = false; paint(); };
      (SCR.m !== 'iran' && !ALLB.length ? P.universe().then(function (u) { ALLB = u || []; }, function () { }) : Promise.resolve()).then(go).then(done, done);
    }
    function paint() {
      if (timer && !f.isConnected) { clearInterval(timer); want('screener', []); return; }
      $$('[data-m]', f).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === SCR.m); });
      $$('[data-f]', f).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-f') === SCR.f); });
      var all = syms().map(function (s) { return scrRow(s, site); }).filter(function (x) { return x.c > 0; });
      var up = all.filter(function (x) { return x.p > 0; }).length, dn = all.filter(function (x) { return x.p < 0; }).length;
      var ch = all.map(function (x) { return x.p; }).filter(function (v) { return v != null && isFinite(v); }).sort(function (a, b) { return a - b; });
      var med = ch.length ? (ch.length % 2 ? ch[(ch.length - 1) / 2] : (ch[ch.length / 2 - 1] + ch[ch.length / 2]) / 2) : null;
      var byP = all.filter(function (x) { return x.p != null && isFinite(x.p); }).sort(function (a, b) { return b.p - a.p; });
      var mv = function (x) { return '<button type="button" class="pm-mv" data-s="' + esc(x.s) + '"><img src="' + esc(P.logo(x.s)) + '" alt="" width="14" height="14">' + label(x.s) + ' <b class="' + (x.p >= 0 ? 'up' : 'dn') + '">' + (x.p >= 0 ? '+' : '') + x.p.toFixed(2) + '%</b></button>'; };
      $('.pm-scrsum', f).innerHTML = all.length ? '<span>' + esc(T('scrSum', { u: A.loc(up), d: A.loc(dn), m: med == null ? '—' : (med >= 0 ? '+' : '') + med.toFixed(2) + '%' })) + '</span><i class="pm-brd"><b style="width:' + (up + dn ? up / (up + dn) * 100 : 50).toFixed(1) + '%"></b></i>' +
        (byP.length > 6 ? '<div class="pm-mvs">🚀 ' + byP.slice(0, 4).map(mv).join('') + '</div><div class="pm-mvs">📉 ' + byP.slice(-4).reverse().map(mv).join('') + '</div>' : '') : esc(T('loading'));
      var qq = q.value.trim().toUpperCase(), rows = scrFilter(all, SCR.f);
      if (qq) rows = rows.filter(function (x) { return x.s.indexOf(qq) >= 0 || P.pair(x.s).toUpperCase().indexOf(qq) >= 0; });
      rows = scrSort(rows, SCR.k, SCR.d);
      var star = siteList();
      $('thead', f).innerHTML = '<tr><th>#</th>' + SCOLS.map(function (k) { return '<th data-k="' + k + '" class="' + (SCR.k === k ? 'on' : '') + '">' + esc(T('sc_' + k)) + (SCR.k === k ? (SCR.d > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '<th></th></tr>';
      $('tbody', f).innerHTML = rows.slice(0, 600).map(function (x, i) {
        var rg = x.r == null ? '—' : '<i class="pm-rg"><b style="left:' + (x.r * 100).toFixed(1) + '%"></b></i>';
        return '<tr data-s="' + esc(x.s) + '"><td>' + (i + 1) + '</td><td><span class="pm-scs"><img src="' + esc(P.logo(x.s)) + '" alt="" width="16" height="16" loading="lazy">' + label(x.s) + '</span></td><td class="pm-num">' + fmtP(x.s, x.c) + ageOf(x.tk) +
          '</td><td class="pm-num ' + (x.p >= 0 ? 'up' : 'dn') + '">' + (x.p == null ? '—' : (x.p >= 0 ? '+' : '') + x.p.toFixed(2) + '%') + '</td><td class="pm-num">' + (x.q == null ? '—' : P.fmtV(x.q)) + '</td><td>' + rg +
          '</td><td class="pm-num' + (x.rsi == null ? '' : x.rsi < 30 ? ' up' : x.rsi > 70 ? ' dn' : '') + '">' + (x.rsi == null ? '—' : x.rsi.toFixed(1)) + '</td><td>' + (x.tr ? esc(T('tr_' + x.tr)) : '—') +
          '</td><td><button type="button" class="pm-ib pm-star' + (star.indexOf(x.s) >= 0 ? ' on' : '') + '" data-star="' + esc(x.s) + '" aria-label="' + esc(T('addSym')) + '">' + (star.indexOf(x.s) >= 0 ? '★' : '☆') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="9">' + esc(T('noMatch')) + '</td></tr>';
      $$('thead [data-k]', f).forEach(function (th) { th.onclick = function () { var k = th.getAttribute('data-k'); SCR.d = SCR.k === k ? -SCR.d : k === 's' ? 1 : -1; SCR.k = k; S.set('ek_pro_scr', SCR); paint(); }; });
    }
    f.addEventListener('click', function (e) {
      var st = e.target.closest('[data-star]'); if (st) { var s = st.getAttribute('data-star'), a = siteList(), i = a.indexOf(s); if (i >= 0) a.splice(i, 1); else a.push(s); setSiteList(a); if (curBox && curBox.isConnected) drawWatch(curBox); paint(); return; }
      var r = e.target.closest('tr[data-s], .pm-mv'); if (r) { A.closeModal(); A.applySym(r.getAttribute('data-s')); return; }
      var m = e.target.closest('[data-m]'); if (m) { SCR.m = m.getAttribute('data-m'); S.set('ek_pro_scr', SCR); paint(); load(); return; }
      var c = e.target.closest('[data-f]'); if (c) { SCR.f = c.getAttribute('data-f'); S.set('ek_pro_scr', SCR); paint(); }
    });
    q.oninput = A.debounce ? A.debounce(paint, 150) : paint;
    var pend = null, live = function () { if (pend) return; pend = setTimeout(function () { pend = null; if (f.isConnected && !busy) paint(); }, 900); };   /* a throttle: a stream of ticks still repaints */
    var off = P.tickers.on(live);                                     /* live prices repaint the table (at most about once a second) */
    A.modal(T('screener'), f, { wide: true, nofocus: true, onclose: function () { clearInterval(timer); off(); want('screener', []); } });
    paint(); load();
    timer = setInterval(function () { if (!f.isConnected) { clearInterval(timer); off(); return; } if (!document.hidden && SCR.m !== 'iran') load(); }, 60000);
  };
  function visible(box) {
    var wl = $('.pm-wl', box); if (!wl) return [];
    var r0 = wl.getBoundingClientRect(), out = [];
    $$('.pm-wr', wl).forEach(function (r) { var q = r.getBoundingClientRect(); if (q.bottom >= r0.top - 40 && q.top <= r0.bottom + 40) out.push(r.getAttribute('data-s')); });
    return out;
  }
  function visDebounced(box) { var t; return function () { clearTimeout(t); t = setTimeout(function () { if (listSyms().length > 40) want('watch', visible(box).slice(0, 60)); }, 250); }; }
  function toastTop() { A.toast(T('topFixed')); }
  function rows(box) {
    var syms = listSyms(), wl = $('.pm-wl', box); if (!wl) return;
    if (W.ff) syms = syms.filter(function (s) { return W.flags[s] === W.ff; });
    if (W.fs && editable()) { var inSec = {}, curS = null; layout().forEach(function (x) { if (isSec(x)) curS = x; else if (curS === W.fs) inSec[x] = 1; }); syms = syms.filter(function (s) { return inSec[s]; }); }
    var q = ($('.pm-wq', box) || {}).value; q = q && q.trim().toLowerCase();
    if (q) syms = syms.filter(function (s) { var I = P.inst ? P.inst(s) : null; return s.toLowerCase().indexOf(q) >= 0 || (I && I.name && (I.name.fa + I.name.ckb + I.name.ar + I.name.en).toLowerCase().indexOf(q) >= 0); });
    if (W.sort) { var k = W.sort.k, dd = W.sort.d; syms = syms.slice().sort(function (a, b) { var x = P.tickers.d[a], y = P.tickers.d[b]; var va = k === 's' ? a : x ? (k === 'c' ? x.c : x.chg) : null, vb = k === 's' ? b : y ? (k === 'c' ? y.c : y.chg) : null; if (va == null) return 1; if (vb == null) return -1; return (va > vb ? 1 : va < vb ? -1 : 0) * dd; }); }
    want('watch', syms.length > 40 ? syms.slice(0, 30) : syms);
    var act = A.active() && A.active().cfg.sym, plain = W.sort || W.ff || W.fs || q || !editable(), seq = syms, hid = {}, canDrag = !(W.ff || W.fs || q || (W.sort && editable() && sections().length));
    if (!plain && sections().length) {                    /* in its own order: headers between the rows; a collapsed header hides its rows */
      var okSet = {}; syms.forEach(function (x) { okSet[x] = 1; }); seq = []; var cur = null;
      W.col = W.col || {};
      layout().forEach(function (x) { if (isSec(x)) { cur = x; seq.push(x); } else if (okSet[x]) { if (cur && W.col[colKey(cur)]) hid[x] = 1; else seq.push(x); } });
    }
    function head(x) {
      var n = 0, open = !(W.col && W.col[colKey(x)]), L = layout(), i = L.indexOf(x);
      for (var j = i + 1; j < L.length && !isSec(L[j]); j++) n++;
      return '<div class="pm-wsec' + (open ? '' : ' shut') + '" data-sec="' + esc(x) + '"><button type="button" class="pm-wst"><i>' + (open ? '▾' : (typeof A.RTL === 'function' ? A.RTL() : A.RTL) ? '◂' : '▸') + '</i><b>' + esc(x.slice(1)) + '</b><small>' + A.loc(n) + '</small></button>' +
        '<button type="button" class="pm-ib pm-wsm" aria-label="' + esc(T('more')) + '">' + ic('menu') + '</button></div>';
    }
    wl.innerHTML = seq.length ? seq.map(function (s) {
      if (isSec(s)) return head(s);
      var f = W.flags[s];
      return '<div class="pm-wr' + (s === act ? ' on' : '') + '" role="listitem" data-s="' + s + '"><span class="pm-wg" title="' + esc(T('dragRow')) + '" aria-hidden="true">' + GRIP + '</span><button type="button" class="pm-wf" style="--c:' + (f ? FLAGS[f] : 'transparent') + '" aria-label="' + esc(T('flag')) + '"></button>' +
        '<button type="button" class="pm-wn"><img src="' + esc(P.logo(s)) + '" alt="" width="20" height="20" loading="lazy"><b>' + label(s) + '</b></button><span class="pm-num pm-wc">—</span><span class="pm-num pm-wp">—</span>' +
        (editable() ? '<button type="button" class="pm-ib pm-wx" aria-label="' + esc(T('remove')) + '">' + ic('x') + '</button>' : '') + '</div>';
    }).join('') : '<p class="pm-empty">' + esc(W.ff || W.fs ? T('noFlagged') : T('emptyList')) + '</p>';
    wl.classList.toggle('pm-nodrag', !canDrag);
    /* owner 2026-12-15, as on TradingView: a row is dragged from anywhere on it (with the mouse once it moves a few pixels,
       on a phone after a short press so a swipe still scrolls the list); a sorted list keeps the order it shows and drops the sort */
    if (canDrag) $$('.pm-wr', wl).forEach(function (r) { r.onpointerdown = function (e) { rowPress(e, r, wl, box); }; });
    $$('.pm-wr', wl).forEach(function (r) {
      var s = r.getAttribute('data-s');
      $('.pm-wn', r).onclick = function () { A.applySym(s); };
      $('.pm-wf', r).onclick = function (e) { flagMenu(e.currentTarget, s, box); };
      var x = $('.pm-wx', r); if (x) x.onclick = function () { removeFrom(s); rows(box); };
      r.oncontextmenu = function (e) { e.preventDefault(); if (dragOn || Date.now() - dragEnd < 400) return; rowMenu(r, s, box); };
      paintRow(r, s);
    });
    $$('.pm-wsec', wl).forEach(function (r) {
      var x = r.getAttribute('data-sec');
      $('.pm-wst', r).onclick = function () { W.col = W.col || {}; if (W.col[colKey(x)]) delete W.col[colKey(x)]; else W.col[colKey(x)] = 1; saveW(); rows(box); };
      $('.pm-wsm', r).onclick = function (e) { secMenu(e.currentTarget, x, box); };
      r.oncontextmenu = function (e) { e.preventDefault(); secMenu(r, x, box); };
    });
    summary(box);
  }
  /* ---- reorder by hand (owner 2026-12-13): drag a row by its grip, on a phone too; «move up / down» in its menu.
     A user list keeps the new order in its layout (headers included); a built-in list keeps it in W.ord. */
  var GRIP = '<svg viewBox="0 0 10 16" width="8" height="14" fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>';
  /* rows not on screen (a folded section, a coin without its logo) stay right after what came before them */
  function mergeOrder(old, dom) {
    var out = dom.slice(), inOut = {}; out.forEach(function (x) { inOut[x] = 1; });
    old.forEach(function (x, i) {
      if (inOut[x]) return;
      var j = i - 1; while (j >= 0 && !inOut[old[j]]) j--;
      var at = j < 0 ? 0 : out.indexOf(old[j]) + 1; out.splice(at, 0, x); inOut[x] = 1;
    });
    return out;
  }
  function commitOrder(wl, box) {
    var dom = $$('.pm-wr, .pm-wsec', wl).map(function (e) { return e.getAttribute('data-s') || e.getAttribute('data-sec'); });
    if (editable()) {
      setLayout(mergeOrder(layout(), dom));
    } else {
      W.ord = W.ord || {}; var k = String(W.cur), base = listSyms(), on = {};
      dom.forEach(function (x) { on[x] = 1; });
      W.ord[k] = dom.concat(base.filter(function (x) { return !on[x]; })).slice(0, 3000); saveW();
    }
    rows(box);
  }
  var dragOn = false, dragEnd = 0;
  /* o: the same drag for another list of rows ({ items: their selector, sc: what scrolls, done: called with the new order }) */
  function rowPress(e, row, wl, box, o) {
    if (e.button > 0 || dragOn) return;
    var t = e.target; if (t.closest && t.closest('.pm-wf, .pm-wx, .pm-star')) return;
    var grip = t.closest && t.closest('.pm-wg'), touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (grip) { dragRow(e, row, wl, box, o); return; }
    var pid = e.pointerId, x0 = e.clientX, y0 = e.clientY, D = document, tm = null;
    function off() { clearTimeout(tm); D.removeEventListener('pointermove', mv); D.removeEventListener('pointerup', off); D.removeEventListener('pointercancel', off); }
    function mv(ev) {
      if (ev.pointerId !== pid) return;
      var d = Math.max(Math.abs(ev.clientX - x0), Math.abs(ev.clientY - y0));
      if (touch) { if (d > 8) off(); return; }                 /* a swipe on a phone scrolls the list */
      if (d > 5) { off(); dragRow(ev, row, wl, box, o); }
    }
    if (touch) tm = setTimeout(function () { off(); try { navigator.vibrate && navigator.vibrate(12); } catch (er) { } dragRow({ clientY: y0, pointerId: pid, button: 0, preventDefault: function () { } }, row, wl, box, o); }, 320);
    D.addEventListener('pointermove', mv); D.addEventListener('pointerup', off); D.addEventListener('pointercancel', off);
  }
  function dragRow(e, row, wl, box, o) {
    if (e.button > 0 || !row) return;
    e.preventDefault();
    var moved = false, y0 = e.clientY, timer = null, lastY = e.clientY;
    /* the row moves in the page while it is dragged, which drops a pointer capture: follow the pointer on the document */
    var pid = e.pointerId, D = document;
    dragOn = true; row.classList.add('pm-drag'); wl.classList.add('pm-dragging');
    function place(y) {
      var items = $$(o ? o.items : '.pm-wr, .pm-wsec', wl).filter(function (x) { return x !== row; }), before = null;
      for (var i = 0; i < items.length; i++) { var r = items[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { before = items[i]; break; } }
      if (before) { if (row.nextElementSibling !== before) { wl.insertBefore(row, before); moved = true; } }
      else if (items.length && items[items.length - 1].nextElementSibling !== row) { wl.insertBefore(row, items[items.length - 1].nextElementSibling); moved = true; }
    }
    function edge() {                                   /* near the top or bottom edge the list scrolls by itself */
      var sc = o ? o.sc : wl, r = sc.getBoundingClientRect(), d = lastY < r.top + 28 ? -8 : lastY > r.bottom - 28 ? 8 : 0;
      if (d) { sc.scrollTop += d; place(lastY); }
    }
    function mv(ev) { if (ev.pointerId !== pid) return; ev.preventDefault(); lastY = ev.clientY; if (Math.abs(ev.clientY - y0) > 3) place(ev.clientY); }
    function tmv(ev) { if (ev.cancelable) ev.preventDefault(); }   /* a finger that drags a row does not scroll the page */
    function clk(ev) { ev.stopPropagation(); ev.preventDefault(); }  /* the click that ends a drag does not open the symbol */
    timer = setInterval(edge, 30);
    function end(ev) {
      if (ev && ev.pointerId !== pid) return;
      clearInterval(timer); D.removeEventListener('pointermove', mv); D.removeEventListener('pointerup', end); D.removeEventListener('pointercancel', end); D.removeEventListener('touchmove', tmv, { passive: false });
      row.classList.remove('pm-drag'); wl.classList.remove('pm-dragging'); dragOn = false; dragEnd = Date.now();
      D.addEventListener('click', clk, true); setTimeout(function () { D.removeEventListener('click', clk, true); }, 60);
      if (moved && o) return void o.done();
      if (moved) { if (W.sort) { W.sort = null; saveW(); } commitOrder(wl, box); }
    }
    D.addEventListener('pointermove', mv, { passive: false }); D.addEventListener('pointerup', end); D.addEventListener('pointercancel', end); D.addEventListener('touchmove', tmv, { passive: false });
  }
  function moveBy(s, d, box) {
    var wl = $('.pm-wl', box), row = wl && wl.querySelector('.pm-wr[data-s="' + s + '"]'); if (!row) return;
    var sib = d < 0 ? row.previousElementSibling : row.nextElementSibling; if (!sib) return;
    if (d < 0) wl.insertBefore(row, sib); else wl.insertBefore(sib, row);
    commitOrder(wl, box);
  }
  /* owner 2026-12-14: the price column is as wide as its longest price (toman prices are long), and the name takes the rest on one line */
  var fitT = 0, fitRg = null;
  function fitW(r) {
    if (fitT) return;
    fitT = requestAnimationFrame(function () {
      fitT = 0; var wl = r.parentNode, box = wl && wl.parentNode; if (!box || !box.querySelectorAll) return;
      var m = 0; fitRg = fitRg || document.createRange();
      Array.prototype.forEach.call(box.querySelectorAll('.pm-wl .pm-wc'), function (c) { fitRg.selectNodeContents(c); var w = fitRg.getBoundingClientRect().width; if (w > m) m = w; });
      var want = Math.max(56, Math.min(150, Math.ceil(m) + 4)), cur = parseFloat(box.style.getPropertyValue('--pm-wcw')) || 0;
      if (Math.abs(want - cur) > 1) box.style.setProperty('--pm-wcw', want + 'px');
    });
  }
  function paintRow(r, s, flash) {
    var t = P.tickers.d[s]; if (!t) return;
    var c = $('.pm-wc', r), p = $('.pm-wp', r);
    c.textContent = fmtP(s, t.c); p.textContent = (t.chg >= 0 ? '+' : '') + (t.chg == null ? '—' : t.chg.toFixed(2) + '%'); p.className = 'pm-num pm-wp ' + (t.chg >= 0 ? 'up' : 'dn');
    var age = P.pxAge ? P.pxAge(t) : ''; if (age) { var o = d.createElement('small'); o.className = 'pm-old'; o.dir = 'auto'; o.textContent = age; p.appendChild(o); }      /* keep.js: how old a price that is not live is */
    if (flash && t.prev != null && t.prev !== t.c) { c.classList.remove('fu', 'fd'); void c.offsetWidth; c.classList.add(t.c > t.prev ? 'fu' : 'fd'); }
    fitW(r);
    r.title = t.src === 'site' ? T('fromSnapshot') : t.src === 'irt' || t.src === 'fiat' ? T('computed') : t.src === 'fxr' ? T('refRate') : t.src === 'tgju' ? 'tgju.org' : t.src === 'okx' ? 'OKX' : t.src === 'bybit' ? 'Bybit' : t.src === 'gate' ? 'Gate' : '';
    if (age) r.title = (r.title ? r.title + ' · ' : '') + P.pxWhen(t);
  }
  function ageOf(t) { var a = P.pxAge ? P.pxAge(t) : ''; return a ? '<small class="pm-old" dir="auto" title="' + esc(P.pxWhen(t)) + '">' + esc(a) + '</small>' : ''; }
  function summary(box) {
    var e = $('.pm-wsum', box), a = A.active(); if (!e || !a) return;
    var s = a.cfg.sym, t = P.tickers.d[s];
    if (!t) { e.innerHTML = ''; want('sum', [s]); return; }
    var pos = t.h > t.l ? (t.c - t.l) / (t.h - t.l) * 100 : 50;
    var In = P.inst ? P.inst(s) : {}, qv = In && In.kind === 'usdt' ? '$' + P.fmtV(t.q) : In && In.kind === 'irt' ? P.fmtV(t.q) + ' ' + T('toman') : In && (In.kind === 'fiat' || In.kind === 'xq') ? P.fmtV(t.q) + ' ' + In.quote : '';
    e.innerHTML = '<div class="pm-sumh"><img src="' + esc(P.logo(s)) + '" alt="" width="22" height="22"><b>' + esc(P.pair(s)) + '</b><span class="pm-num ' + (t.chg >= 0 ? 'up' : 'dn') + '">' + fmtP(s, t.c) + ageOf(t) + '</span></div>' + det(s) +
      '<div class="pm-range"><span class="pm-num">' + fmtP(s, t.l) + '</span><i><b style="inset-inline-start:' + pos.toFixed(1) + '%"></b></i><span class="pm-num">' + fmtP(s, t.h) + '</span></div>' +
      '<div class="pm-sumf">' + (qv ? '<span>' + esc(T('vol24')) + ' <b class="pm-num">' + qv + '</b></span>' : '<span></span>') + '<span>' + esc(T('chg24')) + ' <b class="pm-num ' + (t.chg >= 0 ? 'up' : 'dn') + '">' + (t.chg >= 0 ? '+' : '') + (t.chg || 0).toFixed(2) + '%</b></span></div>' + perf(s, t.c);
  }
  /* as in TradingView's symbol details: the market's full name, its kind and where its price comes from */
  function det(s) {
    var f = A.symInfo ? A.symInfo(s) : null; if (!f) return '';
    return '<div class="pm-sumd"><span>' + esc(f.d || '') + '</span><small>' + esc([f.ty, f.ex].filter(Boolean).join(' · ')) + '</small></div>';
  }
  /* and its performance: 1W, 1M, 3M, 6M, YTD and 1Y from the daily closes (markets with daily history only) */
  var PERF = {};
  function perf(s, last) {
    var p = PERF[s];
    if (!p) {
      p = PERF[s] = { c: null };
      var now = Date.now();
      var K = (P.inst && P.inst(s) || {}).kind;
      if (P.history && (K === 'usdt' || K === 'xq')) P.history(s, '1d', now - 380 * 864e5, now).then(function (bars) {
        p.c = (bars || []).filter(function (b) { return b && isFinite(b.c) && b.c > 0; }).map(function (b) { return [b.t > 1e11 ? b.t : b.t * 1000, b.c]; });
        if (curBox && curBox.isConnected) summary(curBox);
      }, function () { p.c = []; });
    }
    if (!p.c || p.c.length < 8 || !(last > 0)) return '';
    var y0 = Date.UTC(new Date().getUTCFullYear(), 0, 1), now = Date.now();
    function at(ms) { var r = null; for (var i = 0; i < p.c.length; i++) { if (p.c[i][0] <= ms) r = p.c[i][1]; else break; } return r; }
    var L = [['1W', now - 7 * 864e5], ['1M', now - 30 * 864e5], ['3M', now - 91 * 864e5], ['6M', now - 182 * 864e5], ['YTD', y0 - 1], ['1Y', now - 365 * 864e5]];
    return '<div class="pm-perfh">' + esc(T('st_perf')) + '</div><div class="pm-perf">' + L.map(function (x) {
      var b = x[1] >= p.c[0][0] ? at(x[1]) : null, v = b ? (last / b - 1) * 100 : null;
      return '<span class="' + (v == null ? '' : v >= 0 ? 'up' : 'dn') + '"><b class="pm-num">' + (v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%') + '</b><small dir="ltr">' + x[0] + '</small></span>';
    }).join('') + '</div>';
  }
  P.tickers.on(function (s) {
    if (curBox && curBox.isConnected) { var r = curBox.querySelector('.pm-wr[data-s="' + s + '"]'); if (r) paintRow(r, s, true); var a = A.active(); if (a && a.cfg.sym === s) summary(curBox); }
    checkPrice(s);
  });
  function flagMenu(anchor, s, box) {
    var items = Object.keys(FLAGS).map(function (f) { return { label: T('flag_' + f), on: W.flags[s] === f, act: function () { W.flags[s] = f; saveW(); rows(box); } }; });
    items.push({ label: T('noFlag'), act: function () { delete W.flags[s]; saveW(); rows(box); } });
    var nf = items.length;
    if (editable()) {
      items.push({ head: T('moveToSection') });
      sections().forEach(function (x) { items.push({ label: x.slice(1), act: function () { moveTo(s, x, box); } }); });
      items.push({ label: T('addSection'), icon: 'plus', act: function () { secName(function (n) { var L = layout(); L.push(n); setLayout(L); moveTo(s, n, box); A.toast(T('sectionAdded')); }); } });
    }
    var m = A.menu(anchor, items); $$('.pm-mi', m).forEach(function (b, i) { if (i >= nf) return; var f = Object.keys(FLAGS)[i]; if (f) b.style.setProperty('--c', FLAGS[f]); b.classList.add('pm-flagi'); });
  }
  function secName(cb, cur) {
    A.ask(cur ? T('renameSection') : T('addSection'), cur || '', function (n) {
      n = Array.from((n || '').replace(/[§<>]/g, '').trim()).slice(0, 40).join(''); if (!n) return;
      if (sections().indexOf('§' + n) >= 0 && '§' + n !== '§' + cur) { A.toast(T('sectionExists')); return; }
      cb('§' + n);
    }, T('sectionName'), true);
  }
  function secMenu(anchor, x, box) {
    A.menu(anchor, [
      { label: T('renameSection'), act: function () { secName(function (n) { setLayout(layout().map(function (y) { return y === x ? n : y; })); if (W.col && W.col[colKey(x)]) { delete W.col[colKey(x)]; W.col[colKey(n)] = 1; saveW(); } rows(box); }, x.slice(1)); } },
      { label: T('addSymHere'), icon: 'plus', act: function () { pickSym(function (s2) { var L = layout().filter(function (y) { return y !== s2; }), i = L.indexOf(x) + 1; while (i < L.length && !isSec(L[i])) i++; L.splice(i, 0, s2); setLayout(L); rows(box); }); } },
      { label: T('removeSection'), icon: 'trash', act: function () { setLayout(layout().filter(function (y) { return y !== x; })); rows(box); A.toast(T('sectionRemoved')); } }
    ]);
  }
  function moveTo(s, sec, box) {                          /* to the end of a section, or to the top (no section) */
    var L = layout().filter(function (y) { return y !== s; }), i;
    if (!sec) { i = 0; while (i < L.length && !isSec(L[i])) i++; }
    else { i = L.indexOf(sec) + 1; while (i < L.length && !isSec(L[i])) i++; }
    L.splice(i, 0, s); setLayout(L); rows(box);
  }
  function rowMenu(anchor, s, box) {
    var items = [{ label: T('openChart'), act: function () { A.applySym(s); } }, { label: T('newAlert'), icon: 'bell', act: function () { A.applySym(s); P.alertDialog(A.active()); } }];
    if (!(W.sort || W.ff || W.fs || (($('.pm-wq', box) || {}).value || '').trim())) items.push({ label: '↑ ' + T('moveUp'), act: function () { moveBy(s, -1, box); } }, { label: '↓ ' + T('moveDown'), act: function () { moveBy(s, 1, box); } });
    if (editable()) items.push({ label: T('remove'), icon: 'trash', act: function () { removeFrom(s); rows(box); } });
    if (editable() && sections().length) {
      items.push({ head: T('moveToSection') }, { label: T('noSection'), act: function () { moveTo(s, null, box); } });
      sections().forEach(function (x) { items.push({ label: x.slice(1), act: function () { moveTo(s, x, box); } }); });
    }
    var others = [{ k: 'site', n: T('myList') }].concat(W.lists.map(function (l, i) { return { k: String(i), n: l.n }; })).filter(function (l) { return l.k !== String(W.cur); });
    if (others.length) { items.push({ head: T('copyTo') }); others.forEach(function (l) { items.push({ label: l.n, act: function () { var cur = W.cur; W.cur = l.k; addTo(s); W.cur = cur; saveW(); A.toast(T('added', { n: s })); } }); }); }
    A.menu(anchor, items);
  }
  function listMenu(anchor, box) {
    var items = [{ label: T('newList'), icon: 'plus', act: function () { A.ask(T('newList'), '', function (n) { if (!n) return; W.lists.push({ n: Array.from(n).slice(0, 40).join(''), s: [] }); W.cur = String(W.lists.length - 1); W.fs = null; saveW(); drawWatch(box); }, T('listName'), true); } }];
    if (editable()) items.push({ label: T('addSection'), icon: 'plus', act: function () { secName(function (n) { var L = layout(); L.push(n); setLayout(L); W.sort = null; W.ff = null; saveW(); drawWatch(box); A.toast(T('sectionAdded')); }); } });
    if (W.cur !== 'site' && W.cur !== 'top') {
      var L = W.lists[W.cur | 0];
      items.push({ label: T('renameList'), act: function () { A.ask(T('renameList'), L.n, function (n) { if (n) { L.n = Array.from(n).slice(0, 40).join(''); saveW(); drawWatch(box); } }, T('listName'), true); } },
        { label: T('deleteList'), icon: 'trash', act: function () { A.confirm(T('deleteList'), T('deleteListQ', { n: L.n }), function () { W.lists.splice(W.cur | 0, 1); W.cur = 'site'; saveW(); drawWatch(box); }); } });
    }
    items.push({ sep: true }, { label: T('sendBot'), icon: 'share', act: function () {
      var s = listSyms().filter(function (x) { return /^[A-Z0-9]{1,10}$/.test(x); }), arg = 'w_', n = 0;
      for (var i = 0; i < s.length; i++) { if ((arg + s[i]).length + (n ? 1 : 0) > 64) break; arg += (n ? '-' : '') + s[i]; n++; }
      window.open('https://t.me/' + BOT + '?start=' + arg, '_blank', 'noopener');
    } });
    A.menu(anchor, items);
  }
  function pickSym(cb) {                               /* add any symbol of any market to a list */
    if (A.symbolSearch) { A.symbolSearch('', function (s) { if (A.SYM_RE.test(s)) cb(s); }); return; }
    var box = h('<div class="pm-ss"><input class="pm-in" type="search" autocomplete="off"><div class="pm-ssl"></div></div>'), inp = $('input', box), list = $('.pm-ssl', box), U = null;
    inp.placeholder = T('searchSym');
    function draw() {
      var raw = inp.value.trim(), q = raw.toUpperCase(), low = raw.toLowerCase();
      var r = (U || []).filter(function (x) { var I = P.inst(x); return !raw || x.indexOf(q) >= 0 || (I && I.name && (I.name.fa + ' ' + I.name.ckb + ' ' + I.name.ar + ' ' + I.name.en).toLowerCase().indexOf(low) >= 0); });
      if (raw) { var rank = function (x) { return x === q ? 0 : x.indexOf(q) === 0 ? 1 : x.indexOf(q) >= 0 ? 2 : 3; }; r = r.map(function (x, i) { return [rank(x), i, x]; }).sort(function (m, n) { return m[0] - n[0] || m[1] - n[1]; }).map(function (m) { return m[2]; }); }
      r = r.slice(0, 80);
      list.innerHTML = r.map(function (x) { return '<button type="button" class="pm-ssi" data-s="' + x + '"><img src="' + esc(P.logo(x)) + '" alt="" width="22" height="22" loading="lazy"><b>' + esc(P.pair(x)) + '</b></button>'; }).join('') || '<p class="pm-empty">' + esc(U ? T('noMatch') : T('loading')) + '</p>';
      $$('[data-s]', list).forEach(function (b) { b.onclick = function () { A.closeModal(); cb(b.getAttribute('data-s')); }; });
    }
    inp.oninput = draw; A.modal(T('addSym'), box);
    (P.markets ? P.markets().then(function (m) { return m.ir.concat(m.usdt, m.irt); }) : P.universe()).then(function (u) { U = (u || []).filter(function (x) { return A.SYM_RE.test(x) && (!P.hasLogo || P.hasLogo(x)); }); draw(); }); draw();
  }
  A.panels.watch = drawWatch;
  A.on('active', function () { if (curBox && curBox.isConnected) rows(curBox); });
  A.on('sym', function () { if (curBox && curBox.isConnected) rows(curBox); });

  /* the alerts themselves live in alert.js (the engine) and alertui.js (its window and panel); a coin without its logo leaves the lists here */
  P.logos(); P.logosFresh.then(function () { if (curBox && curBox.isConnected) drawWatch(curBox); });
  P.want = want;

  /* news alerts: the site's four-language headline reel (data/newsreel.json, ~13 KB), read every 5 minutes while the page is open */
  var NA = S.get('ek_pro_newsal', null); if (!NA || typeof NA !== 'object' || ['off', 'watch', 'imp', 'all'].indexOf(NA.m) < 0) NA = { m: 'off' };
  var NSEEN = (function () { var a = S.get('ek_pro_newsseen', null); if (!Array.isArray(a)) return null; var o = {}; a.forEach(function (x) { o[x] = 1; }); return o; })();
  var NIMP = { regulation: 1, security: 1, etf_institutional: 1 };
  function newsMatch(it) {
    if (NA.m === 'all') return true;
    if (NA.m === 'imp') return !!NIMP[it.cat];
    if (NA.m !== 'watch') return false;
    var w = siteList().map(function (x) { var b = x.replace(/_[A-Z]{3}$/, ''); return b === 'XAUT' || b === 'PAXG' ? 'GOLD' : b; });
    return (it.coins || []).some(function (c) { return w.indexOf(c) >= 0; });
  }
  function newsText(it) { var t = it.t || {}; return t[A.LANG()] || t.en || ''; }
  function newsFire(it) {
    var msg = '📰 ' + newsText(it) + (it.source ? ' — ' + it.source : '');
    P.alertLogAdd({ t: Date.now(), id: 'news:' + it.id, sym: 'BTC', msg: msg });
    A.toast(msg, 'long'); if (A.st().sound) P.alertBeep();
    if (window.Notification && Notification.permission === 'granted') {
      try { var n = new Notification('entekhab.net · ' + T('newsTitle'), { body: newsText(it), tag: 'eknews-' + it.id, icon: '/assets/icon-192.png' }); if (/^https?:\/\//.test(it.url || '')) n.onclick = function () { window.open(it.url, '_blank', 'noopener'); }; } catch (e) { }
    }
  }
  function newsPoll() {
    if (NA.m === 'off' || document.hidden) return Promise.resolve(0);
    return P.getJSON('/data/newsreel.json?v=' + Math.floor(Date.now() / 3e5)).then(function (j) {
      var items = j && Array.isArray(j.items) ? j.items : []; if (!items.length) return 0;
      var first = !NSEEN; if (first) NSEEN = {};
      var fresh = items.filter(function (it) { var nw = it && it.id && !NSEEN[it.id]; if (it && it.id) NSEEN[it.id] = 1; return nw && !first && Date.parse(it.at) > (NA.since || 0) - 3600e3 && newsMatch(it); });
      S.set('ek_pro_newsseen', Object.keys(NSEEN).slice(-300));
      fresh.slice(0, 3).forEach(newsFire);
      if (fresh.length > 3) A.toast(T('newsMany', { n: A.loc(fresh.length) }));
      return fresh.length;
    }, function () { return 0; });
  }
  P._newsPoll = newsPoll;              /* for the tests */
  P.newsAlert = { get: function () { return NA.m; }, set: function (m) {
    NA = { m: m, since: Date.now() }; S.set('ek_pro_newsal', NA);
    if (NA.m !== 'off') { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); newsPoll(); }
  } };
  setInterval(newsPoll, 300000); setTimeout(newsPoll, 5000);
  /* another tab of this browser changed the lists: take its copy, so neither tab overwrites the other */
  A.on('storage', function (key) {
    if (key === 'ek_pro_watch' || key === 'ek_watch') {
      var nw = S.get('ek_pro_watch', null); if (nw && typeof nw === 'object' && Array.isArray(nw.lists)) { var cur = W.cur; W = nw; W.cur = cur; W.flags = W.flags && typeof W.flags === 'object' ? W.flags : {}; }
      if (curBox && curBox.isConnected) drawWatch(curBox);
    }
    if (key === 'ek_pro_evalerts') { var ne = S.get('ek_pro_evalerts', null); if (ne && typeof ne === 'object') { ne.ev = ne.ev || {}; ne.done = ne.done || {}; ne.min = [0, 5, 15, 30, 60].indexOf(ne.min) >= 0 ? ne.min : 15; EVA = ne; } }
    if (key === 'ek_pro_newsal') { var nn = S.get('ek_pro_newsal', null); if (nn && typeof nn === 'object') NA = nn; }
  });
  /* ---- help and support: what each tool does, the keyboard, and where to ask */
  var HELP = ['chart', 'draw', 'ind', 'ours', 'wl', 'alert', 'news', 'rep', 'bt', 'scr', 'lay', 'theme', 'data', 'toman', 'cur', 'lang'];
  var KEYS = [['A–Z', 'shSearch'], ['Alt + T · H · V · F · R', 'shDraw'], ['Esc', 'shEsc'], ['Delete', 'shDel'], ['Ctrl + Z · Ctrl + Y', 'shUndo'], ['Space', 'shPlay'], ['← · →', 'shStep'], ['Shift + B · Shift + S', 'shBuy']];
  function drawHelp(box) {
    box.innerHTML = '<div class="pm-ph"><b>' + esc(T('helpTab')) + '</b></div><div class="pm-help">' +
      '<h4 class="pm-h4">' + esc(T('hgTitle')) + '</h4>' + HELP.map(function (k) { return '<details class="pm-hi"><summary>' + esc(T('ht_' + k)) + '</summary><p>' + esc(T('h_' + k)) + '</p></details>'; }).join('') +
      '<h4 class="pm-h4">' + esc(T('shTitle')) + '</h4><table class="pm-tbl pm-keys">' + (P.keys ? P.keys.help().concat(KEYS.slice(5)) : KEYS).map(function (k) { return '<tr><td><kbd dir="ltr">' + esc(k[0]) + '</kbd></td><td>' + esc(T(k[1])) + '</td></tr>'; }).join('') + '</table>' +
      '<h4 class="pm-h4">' + esc(T('supTitle')) + '</h4><div class="pm-sup">' +
      '<button type="button" class="pm-btn wide" data-a="ai">💬 ' + esc(T('supAi')) + '</button>' +
      '<a class="pm-btn wide" href="https://t.me/Coin_Kurd_Group" target="_blank" rel="noopener">👥 ' + esc(T('supGroup')) + '</a>' +
      '<a class="pm-btn wide" href="https://t.me/Kurdistan_Coin" target="_blank" rel="noopener">✉ ' + esc(T('supAdmin')) + '</a>' +
      '<a class="pm-btn wide" href="/class/">🎓 ' + esc(T('supClass')) + '</a></div><p class="pm-note">' + esc(T('supNote')) + '</p></div>';
    $('[data-a="ai"]', box).onclick = function () { var b = d.getElementById('ask-fab'); if (b) b.click(); else window.open('https://t.me/Coin_Kurd_Group', '_blank', 'noopener'); };
  }
  A.panels.help = drawHelp;


  /* ================================================================ ECONOMIC CALENDAR */
  var CAL = null, calLoading = null, calTry = 0, CALMETA = {};
  function loadCal() {
    if (CAL || calLoading) return calLoading;
    var v = '?v=' + Math.floor(Date.now() / 6e5);
    calLoading = P.getJSON('/data/ecocal.json' + v).then(function (j) { CALMETA = { at: j.updated_at, src: j.source, since: j.since }; return j.events || []; }, function () {
      /* before the first calendar run: the site's existing USD calendar */
      return P.getJSON('/data/events.json' + v).then(function (j) {
        CALMETA = { at: j.updated_at, src: j.source, partial: true };
        return (j.events || []).map(function (e) { return { t: Math.floor(Date.parse(e.date) / 1000), c: 'USD', i: e.impact === 'High' ? 'H' : e.impact === 'Medium' ? 'M' : 'L', n: e.title, tr: { fa: e.title_fa || '' }, f: e.forecast, p: e.previous, b1: e.btc_1h, b4: e.btc_4h }; });
      });
    }).then(function (ev) {
      CAL = ev.filter(function (e) { return e && isFinite(e.t) && /^[A-Z]{3}$/.test(e.c || '') && /^[HMLX]$/.test(e.i || ''); }).sort(function (a, b) { return a.t - b.t; });
      A.cells().forEach(function (c) { c.ovl.update(); }); if (calBox && calBox.isConnected) drawCal(calBox);
      return CAL;
    }).catch(function () { CAL = []; setTimeout(function () { CAL = calLoading = null; loadCal(); }, Math.min(calTry++ * 60000 + 20000, 600000)); return CAL; });      /* empty for now, asked again */
    return calLoading;
  }
  P.calEvents = function () { if (!CAL) { if (A.st().ev.on) loadCal(); return null; } return CAL; };
  function evTitle(e) { var L = A.LANG(), tr = e.tr || {}; return (L !== 'en' && tr[L]) || e.n; }
  var CURS = ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'CAD', 'AUD', 'NZD', 'CHF'];
  var IMPC = { H: '#ff5a4d', M: '#f7931a', L: '#facc15', X: '#9ca3af' };
  /* a small round flag per currency, drawn (no images, no emoji fonts needed), with no ring around it: the impact of an event
     is told by its tip and in the calendar (owner's request, 2026-12-25; Omid Dabbaghchi Mokri) */
  P.flag = function (ctx, x, y, r, c, light) {
    var WH = light ? '#dfe3e9' : '#ffffff';                              /* on a white chart the white of a flag is a soft grey, or Japan's would be a dot */
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    var R = function (col, x0, y0, w, h0) { ctx.fillStyle = col; ctx.fillRect(x0, y0, w, h0); };
    var L = x - r, Tp = y - r, D = r * 2;
    if (c === 'USD') { for (var k = 0; k < 7; k++) R(k % 2 ? WH : '#b22234', L, Tp + k * D / 7, D, D / 7 + 0.5); R('#3c3b6e', L, Tp, D * 0.5, D * 0.54); }
    else if (c === 'EUR') { R('#003399', L, Tp, D, D); ctx.fillStyle = '#ffcc00'; for (var s = 0; s < 12; s++) { var a = s / 12 * Math.PI * 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.1, 0, 7); ctx.fill(); } }
    else if (c === 'GBP') { R('#012169', L, Tp, D, D); ctx.strokeStyle = WH; ctx.lineWidth = r * 0.5; ctx.beginPath(); ctx.moveTo(L, Tp); ctx.lineTo(L + D, Tp + D); ctx.moveTo(L + D, Tp); ctx.lineTo(L, Tp + D); ctx.stroke(); R(WH, x - r * 0.3, Tp, r * 0.6, D); R(WH, L, y - r * 0.3, D, r * 0.6); R('#c8102e', x - r * 0.17, Tp, r * 0.34, D); R('#c8102e', L, y - r * 0.17, D, r * 0.34); }
    else if (c === 'JPY') { R(WH, L, Tp, D, D); ctx.fillStyle = '#bc002d'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 7); ctx.fill(); }
    else if (c === 'CNY') { R('#de2910', L, Tp, D, D); ctx.fillStyle = '#ffde00'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.3, r * 0.28, 0, 7); ctx.fill(); }
    else if (c === 'CAD') { R(WH, L, Tp, D, D); R('#d52b1e', L, Tp, D * 0.28, D); R('#d52b1e', L + D * 0.72, Tp, D * 0.28, D); ctx.fillStyle = '#d52b1e'; ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, 7); ctx.fill(); }
    else if (c === 'AUD' || c === 'NZD') { R('#012169', L, Tp, D, D); R(WH, L, Tp, D * 0.5, D * 0.5); R('#c8102e', L + D * 0.2, Tp, D * 0.1, D * 0.5); R('#c8102e', L, Tp + D * 0.2, D * 0.5, D * 0.1); var N = c === 'NZD', dot = function (dx, dy, q, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + r * dx, y + r * dy, r * q, 0, 7); ctx.fill(); };
      /* told apart at a glance: Australia's large white star under its corner, New Zealand's four red ones */
      if (!N) dot(-0.32, 0.45, 0.24, WH); (N ? [[0.42, -0.5], [0.16, 0.02], [0.68, -0.08], [0.42, 0.55]] : [[0.45, -0.5], [0.7, 0], [0.45, 0.5]]).forEach(function (q) { dot(q[0], q[1], N ? 0.22 : 0.12, WH); if (N) dot(q[0], q[1], 0.15, '#e0203a'); }); }
    else if (c === 'CHF') { R('#d52b1e', L, Tp, D, D); R(WH, x - r * 0.14, y - r * 0.5, r * 0.28, r); R(WH, x - r * 0.5, y - r * 0.14, r, r * 0.28); }
    else { R('#374151', L, Tp, D, D); ctx.fillStyle = '#e5e7eb'; ctx.font = '700 ' + Math.round(r * 0.75) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((c || '?').slice(0, 2), x, y + 0.5); }
    ctx.restore();
  };
  function moveTxt(v) { return v == null ? '—' : '<b class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '') + (+v).toFixed(2) + '%</b>'; }
  P.evTipHtml = function (e) {
    var past = e.t * 1000 < Date.now();
    return '<b>' + esc(e.c) + ' · ' + esc(evTitle(e)) + '</b><br><span class="pm-imp i' + e.i + '">' + esc(T('imp_' + e.i)) + '</span> · ' + esc(A.fmtD(e.t)) +
      (e.f || e.p ? '<br>' + esc(T('forecast')) + ': <b>' + esc(e.f || '—') + '</b> · ' + esc(T('previous')) + ': <b>' + esc(e.p || '—') + '</b>' : '') +
      (past && (e.b1 != null || e.b4 != null) ? '<br>' + esc(T('btcAfter')) + ' 1h ' + moveTxt(e.b1) + ' · 4h ' + moveTxt(e.b4) : '') +
      (A.LANG() !== 'en' && evTitle(e) !== e.n ? '<br><small dir="ltr">' + esc(e.n) + '</small>' : '');
  };
  /* the tip of a flag that stands for several events: every one of them with its impact, under the moment it comes at */
  P.evTipList = function (L) {
    if (L.length === 1) return P.evTipHtml(L[0]);
    var one = L.every(function (e) { return e.c === L[0].c; }), last = null, now = Date.now(), o = one ? '<b>' + esc(L[0].c) + '</b>' : '';
    L.forEach(function (e) {
      if (e.t !== last) {
        var past = e.t * 1000 < now; o += '<div class="pm-evh">' + esc(A.fmtD(e.t)) + (past && (e.b1 != null || e.b4 != null) ? ' · ' + esc(T('btcAfter')) + ' 1h ' + moveTxt(e.b1) + ' · 4h ' + moveTxt(e.b4) : '') + '</div>'; last = e.t;
      }
      o += '<div class="pm-evl" data-i="' + e.i + '"><span class="pm-imp i' + e.i + '">' + esc(T('imp_' + e.i)) + '</span> ' + (one ? '' : '<b>' + esc(e.c) + '</b> · ') + esc(evTitle(e)) +
        (e.f || e.p ? ' <small>' + esc(T('forecast')) + ': <b>' + esc(e.f || '—') + '</b> · ' + esc(T('previous')) + ': <b>' + esc(e.p || '—') + '</b></small>' : '') + '</div>';
    });
    return o;
  };
  var calBox = null, calQ = '', calHL = null;                       /* calHL: the events of the flag that was pressed on the chart */
  /* ---- alerts before economic events (Faraz: «an alarm before the news, on the chart») */
  var calR = 'all', EVA = S.get('ek_pro_evalerts', null);
  if (!EVA || typeof EVA !== 'object') EVA = { all: false, min: 15, ev: {}, done: {} };
  EVA.ev = EVA.ev || {}; EVA.done = EVA.done || {}; EVA.min = [0, 5, 15, 30, 60].indexOf(EVA.min) >= 0 ? EVA.min : 15;
  function saveEVA() { var cut = Date.now() / 1000 - 7 * 86400; Object.keys(EVA.done).forEach(function (k) { if (EVA.done[k] < cut) delete EVA.done[k]; }); S.set('ek_pro_evalerts', EVA); }
  function evId(e) { return String(e.t) + e.c + String(e.n || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24); }
  function rangeOf(k) {                                             /* in the page's time zone */
    var now = Date.now() / 1000, off = A.tzOffset ? A.tzOffset(now) : -new Date().getTimezoneOffset() * 60;
    var d0 = Math.floor((now + off) / 86400) * 86400 - off, dow = new Date((d0 + off) * 1000).getUTCDay(), w0 = d0 - ((dow + 1) % 7) * 86400;   /* Saturday → Friday: one whole trading week */
    return k === 'today' ? [d0, d0 + 86400] : k === 'tomorrow' ? [d0 + 86400, d0 + 172800] : k === 'week' ? [w0, w0 + 7 * 86400] : [w0 + 7 * 86400, w0 + 14 * 86400];
  }
  function evMenu(anchor, id, box) {
    var items = [{ head: T('evAlert') }].concat([0, 5, 15, 30, 60].map(function (m) { return { label: minText(m), on: EVA.ev[id] === m, act: function () { EVA.ev[id] = m; delete EVA.off; delete EVA.done[id + ':' + m]; saveEVA(); calList(box); askNotify(); A.toast(T('evSet')); } }; }));
    if (EVA.ev[id] != null) items.push({ label: T('remove'), icon: 'trash', act: function () { delete EVA.ev[id]; saveEVA(); calList(box); } });
    A.menu(anchor, items);
  }
  function evMinMenu(anchor, box) {
    A.menu(anchor, [0, 5, 15, 30, 60].map(function (m) { return { label: minText(m), on: EVA.min === m, act: function () { EVA.min = m; saveEVA(); var b = $('.pm-evmin', box); if (b) b.textContent = minText(m) + ' ▾'; } }; }));
  }
  function evPrime() { if (!CAL) loadCal(); }
  function minText(m) { return m ? T('evBefore', { m: A.loc(m) }) : T('evAtTime'); }
  function askNotify() { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { } }
  function evCheck() {
    if (!CAL || EVA.off || (!EVA.all && !Object.keys(EVA.ev).length)) return;      /* off: paused in «فضای من» */
    var now = Date.now() / 1000, st = A.st();
    CAL.forEach(function (e) {
      if (e.t < now - 120 || e.t > now + 3700) return;
      var id = evId(e), m = EVA.ev[id] != null ? EVA.ev[id] : EVA.all && e.i === 'H' && (!st.ev.cur.length || st.ev.cur.indexOf(e.c) >= 0) ? EVA.min : null;
      if (m == null) return;
      var key = id + ':' + m; if (EVA.done[key]) return;
      if (now >= e.t - m * 60) {
        EVA.done[key] = Math.floor(now); saveEVA();
        var msg = '⏳ ' + e.c + ' · ' + evTitle(e) + ' — ' + (e.t > now + 30 ? T('evIn', { d: durText(e.t - now) }) : T('evNow'));
        P.alertLogAdd({ t: Date.now(), id: 'ev-' + id, sym: e.c, msg: msg });
        A.toast(msg, 'long'); if (st.sound) P.alertBeep();
        if (window.Notification && Notification.permission === 'granted') { try { new Notification('entekhab.net · ' + e.c, { body: msg, tag: 'ekev-' + id, icon: '/assets/icon-192.png' }); } catch (x) { } }
      }
    });
  }
  setInterval(function () { if (EVA.all || Object.keys(EVA.ev).length) { if (!CAL) loadCal(); else evCheck(); } }, 20000);
  setTimeout(function () { if (EVA.all || Object.keys(EVA.ev).length) loadCal(); }, 3000);
  P._evCheck = evCheck; P._eva = EVA;
  function drawCal(box) {
    calBox = box; var st = A.st(); if (calHL && !calHL.now) calHL = null; else if (calHL) calHL.now = 0;
    box.innerHTML = '<div class="pm-ph"><b>' + esc(T('ecoCal')) + '</b><span class="pm-grow"></span><label class="pm-swt"><input type="checkbox"' + (st.ev.on ? ' checked' : '') + '> <span>' + esc(T('onChart')) + '</span></label></div>' +
      '<div class="pm-next"></div><div class="pm-flags pm-imps">' + ['H', 'M', 'L', 'X'].map(function (k) { return '<button type="button" class="pm-chip' + (st.ev.imp.indexOf(k) >= 0 ? ' on' : '') + '" data-i="' + k + '"><i class="pm-dotc" style="background:' + IMPC[k] + '"></i>' + esc(T('imp_' + k)) + '</button>'; }).join('') + '</div>' +
      '<div class="pm-flags pm-curs">' + CURS.map(function (c) { return '<button type="button" class="pm-chip sm' + (st.ev.cur.indexOf(c) >= 0 ? ' on' : '') + '" data-c="' + c + '">' + c + '</button>'; }).join('') + '</div>' +
      '<div class="pm-flags pm-rng">' + ['all', 'today', 'tomorrow', 'week', 'next'].map(function (k) { return '<button type="button" class="pm-chip sm' + (calR === k ? ' on' : '') + '" data-r="' + k + '">' + esc(T('rng_' + k)) + '</button>'; }).join('') + '</div>' +
      '<div class="pm-evrow"><label class="pm-swt pm-evall"><input type="checkbox"' + (EVA.all ? ' checked' : '') + '> <span>' + esc(T('evAlertAll')) + '</span></label>' +
      '<button type="button" class="pm-chip sm pm-evmin">' + esc(minText(EVA.min)) + ' ▾</button></div>' +
      '<input class="pm-in pm-calq" type="search" placeholder="' + esc(T('searchEv')) + '"><div class="pm-cl"></div><p class="pm-note pm-calsrc"></p>';
    $('.pm-swt input', box).onchange = function () { st.ev.on = this.checked ? 1 : 0; A.save(); if (st.ev.on) loadCal(); A.cells().forEach(function (c) { c.ovl.update(); }); };
    $$('[data-i]', box).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-i'), i = st.ev.imp.indexOf(k); if (i >= 0) st.ev.imp.splice(i, 1); else st.ev.imp.push(k); b.classList.toggle('on'); A.save(); calList(box); A.cells().forEach(function (c) { c.ovl.update(); }); }; });
    $$('[data-c]', box).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-c'), i = st.ev.cur.indexOf(k); if (i >= 0) st.ev.cur.splice(i, 1); else st.ev.cur.push(k); b.classList.toggle('on'); A.save(); calList(box); A.cells().forEach(function (c) { c.ovl.update(); }); }; });
    var q = $('.pm-calq', box); q.value = calQ; q.oninput = function () { calQ = q.value; calList(box); };
    $$('[data-r]', box).forEach(function (b) { b.onclick = function () { calR = b.getAttribute('data-r'); $$('[data-r]', box).forEach(function (x) { x.classList.toggle('on', x === b); }); box._scrolled = false; calList(box); }; });
    $('.pm-evall input', box).onchange = function () { EVA.all = this.checked; if (EVA.all) delete EVA.off; saveEVA(); if (EVA.all) { evPrime(); askNotify(); } calList(box); A.toast(T(EVA.all ? 'evAlertOn' : 'evAlertOff')); };
    $('.pm-evmin', box).onclick = function () { evMinMenu(this, box); };
    if (!CAL) { $('.pm-cl', box).innerHTML = '<p class="pm-empty">' + esc(T('loading')) + '</p>'; loadCal(); return; }
    calList(box);
  }
  function calList(box) {
    var st = A.st(), list = $('.pm-cl', box); if (!list || !CAL) return;
    var q = calQ.trim().toLowerCase(), now = Date.now() / 1000;
    var ev = CAL.filter(function (e) { return st.ev.imp.indexOf(e.i) >= 0 && (!st.ev.cur.length || st.ev.cur.indexOf(e.c) >= 0) && (!q || (evTitle(e) + ' ' + e.n + ' ' + e.c).toLowerCase().indexOf(q) >= 0); });
    var from = now - 14 * 86400; if (calHL) from = Math.min(from, calHL.from); ev = ev.filter(function (e) { return e.t >= from; });
    if (calR !== 'all') { var R = rangeOf(calR); ev = ev.filter(function (e) { return e.t >= R[0] && e.t < R[1]; }); }
    var html = '', day = null, nowDone = false;
    ev.forEach(function (e) {
      var dk = A.fmtD(e.t, 'day');
      if (dk !== day) { day = dk; html += '<div class="pm-cday">' + esc(dk) + '</div>'; }
      if (!nowDone && e.t > now) { nowDone = true; html += '<div class="pm-cnow" id="pm-cnow">' + esc(T('now')) + ' · ' + esc(A.fmtT(Math.floor(now), 'hm')) + '</div>'; }
      var past = e.t <= now;
      var eid = evId(e), auto = EVA.all && e.i === 'H' && (!st.ev.cur.length || st.ev.cur.indexOf(e.c) >= 0);
      var bell = !past ? '<i class="pm-cb' + (EVA.ev[eid] != null ? ' on' : auto ? ' auto' : '') + '" data-ev="' + eid + '" title="' + esc(T('evAlert')) + '">🔔</i>' : '';
      html += '<button type="button" class="pm-cr' + (past ? ' past' : '') + (calHL && calHL.ids[eid] ? ' hl' : '') + '" data-t="' + e.t + '"><span class="pm-ct">' + esc(A.fmtT(e.t, 'hm')) + '</span><span class="pm-cc"><i class="pm-imp i' + e.i + '"></i>' + esc(e.c) + '</span>' +
        '<span class="pm-cn">' + esc(evTitle(e)) + '<small>' + (e.f ? esc(T('forecast')) + ' ' + esc(e.f) + ' · ' : '') + (e.p ? esc(T('previous')) + ' ' + esc(e.p) : '') + (past && e.b1 != null ? ' · BTC 1h ' + ((e.b1 >= 0 ? '+' : '') + (+e.b1).toFixed(2)) + '%' : '') + '</small></span>' + bell + '</button>';
    });
    list.innerHTML = html || '<p class="pm-empty">' + esc(T('noEvents')) + '</p>';
    $$('.pm-cr', list).forEach(function (b) { b.onclick = function (ev2) {
      var bl = ev2.target.closest && ev2.target.closest('.pm-cb');
      if (bl) { ev2.stopPropagation(); evMenu(bl, bl.getAttribute('data-ev'), box); return; }
      var t = +b.getAttribute('data-t'); A.goDate(A.active(), t); }; });
    var nx = CAL.filter(function (e) { return e.t > now && e.i === 'H' && (!st.ev.cur.length || st.ev.cur.indexOf(e.c) >= 0); })[0], ne = $('.pm-next', box);
    if (ne) ne.innerHTML = nx ? '⏳ ' + esc(T('nextHigh')) + ': <b>' + esc(nx.c + ' · ' + evTitle(nx)) + '</b> — ' + esc(durText(nx.t - now)) : '';
    var sc = $('.pm-calsrc', box); if (sc) sc.textContent = T('calSource', { s: CALMETA.src || 'ForexFactory', t: CALMETA.at ? A.fmtD(Math.floor(Date.parse(CALMETA.at) / 1000)) : '—' }) + (CALMETA.partial ? ' ' + T('calPartial') : '');
    var cn = $('#pm-cnow', list); if (cn && !box._scrolled) { box._scrolled = true; setTimeout(function () { list.scrollTop = Math.max(0, cn.offsetTop - list.offsetTop - 60); }, 0); }
  }
  A.panels.cal = drawCal;
  /* a flag pressed on the chart: the calendar opens with every event behind that flag marked, also one older than the two weeks it lists */
  A.on('openEvent', function (L) {
    calHL = { ids: {}, from: L[0].t, now: 1 }; L.forEach(function (e) { calHL.ids[evId(e)] = 1; }); calR = 'all'; calQ = ''; A.setSide('cal');
    setTimeout(function () { var b = calBox && calBox.querySelector('.pm-cr.hl'); if (!b) return; var l = calBox.closest('.pm-spanel'); calBox._scrolled = true; if (l) l.scrollTop += b.getBoundingClientRect().top - l.getBoundingClientRect().top - 34;   /* only the panel moves, not the page */ }, 60);
  });
  A.on('tz', function () { if (calBox && calBox.isConnected) calList(calBox); });
  A.on('ready', function () { if (A.st().ev.on) loadCal(); });
  setInterval(function () { if (calBox && calBox.isConnected) { var ne = $('.pm-next', calBox); if (ne && CAL) calList(calBox); } }, 30000);

  /* ================================================================ OBJECT TREE and DATA WINDOW (one panel, two tabs, as TradingView)
     Object tree: every pane of the active chart with what sits on it (the symbol, indicators, drawings), each with eye,
     lock and delete. Data window: the bar under the crosshair (or the last bar) and every indicator's values on it.
     Drawings on other coins stay listed under the tree (Entekhab keeps drawings per coin) */
  var objBox = null, OTAB = S.get('ek_objtab', 'tree') === 'data' ? 'data' : 'tree', XB = null;
  function drawObj(box) {
    objBox = box;
    box.innerHTML = '<div class="pm-seg pm-otab"><button type="button" data-t="tree"' + (OTAB === 'tree' ? ' class="on"' : '') + '>' + esc(T('objTree')) + '</button><button type="button" data-t="data"' + (OTAB === 'data' ? ' class="on"' : '') + '>' + esc(T('dataWin')) + '</button></div><div class="pm-obody"></div>';
    $$('.pm-otab button', box).forEach(function (b) { b.onclick = function () { OTAB = b.getAttribute('data-t'); S.set('ek_objtab', OTAB); drawObj(box); }; });
    var body = $('.pm-obody', box);
    if (OTAB === 'data') dataWin(body); else objTree(body);
  }
  function objTree(box) {
    var a = A.active(), sym = a.cfg.sym, D = A.DRAW(), L = D[sym] || [], panes = {}, order = [0];
    panes[0] = [];
    (a.cfg.inds || []).forEach(function (x) { var rec = a.series && a.series[x.u], pk = rec && !x.off && rec.pane > 0 ? rec.pane : 0; if (!panes[pk]) { panes[pk] = []; order.push(pk); } panes[pk].push(x); });
    order.sort(function (p, q) { return p - q; });
    var btn = function (k, icn, tt) { return '<button type="button" class="pm-ib" data-a="' + k + '" title="' + esc(tt) + '" aria-label="' + esc(tt) + '">' + ic(icn) + '</button>'; };
    var indRow = function (x) { return '<div class="pm-or pm-oi' + (x.off ? ' off' : '') + '" data-u="' + esc(x.u) + '">' + ic('fx') + '<button type="button" class="pm-on" data-a="set">' + esc(A.indName(x)) + '</button>' + btn('eye', x.off ? 'eyeoff' : 'eye', T(x.off ? 'show' : 'hide')) + btn('del', 'trash', T('remove')) + '</div>'; };
    var html = '';
    order.forEach(function (pk, n) {
      html += '<h4 class="pm-h4">' + esc(pk ? T('paneN', { n: A.loc(n + 1) }) : T('mainPane')) + '</h4><div class="pm-ol">';
      if (!pk) html += '<div class="pm-or pm-osym"><img src="' + esc(P.logo(sym)) + '" alt="" width="16" height="16"><button type="button" class="pm-on" data-a="sym">' + esc(P.pair(sym)) + '<small>' + esc(A.tfLabel(a.cfg.tf)) + '</small></button>' + btn('cset', 'gear', T('settings')) + '</div>';
      panes[pk].forEach(function (x) { html += indRow(x); });
      if (!pk) L.forEach(function (x) {
        var p0 = x.pts[0];
        html += '<div class="pm-or' + (a.drawer.sel === x.id ? ' on' : '') + (x.hd ? ' off' : '') + '" data-id="' + esc(x.id) + '">' + ic(x.k) + '<button type="button" class="pm-on" data-a="go">' + esc(T('t_' + x.k)) + '<small>' + esc(p0 && p0.p != null ? a.fmt(p0.p) : '') + ' · ' + esc(p0 ? A.fmtD(p0.t, 'date') : '') + '</small></button>' +
          btn('hd', x.hd ? 'eyeoff' : 'eye', T(x.hd ? 'show' : 'hide')) + btn('lk', x.lk ? 'lock' : 'unlock', T(x.lk ? 'unlock' : 'lock')) + btn('rm', 'trash', T('remove')) + '</div>';
      });
      html += '</div>';
    });
    box.innerHTML = '<div class="pm-ph"><b>' + esc(T('drawingsOf', { s: sym })) + '</b><span class="pm-grow"></span>' + (L.length ? '<button type="button" class="pm-ib" data-a="clr" title="' + esc(T('clearAll')) + '">' + ic('trash') + '</button>' : '') + '</div>' + html +
      (L.length ? '' : '<p class="pm-empty">' + esc(T('noDrawings')) + '</p>') + '<h4 class="pm-h4">' + esc(T('otherSyms')) + '</h4><div class="pm-oo"></div><p class="pm-note">' + esc(T('autosaveNote')) + '</p>';
    var ss = $('.pm-osym', box);
    if (ss) { $('[data-a="sym"]', ss).onclick = function () { A.symbolSearch(''); }; $('[data-a="cset"]', ss).onclick = function () { A.chartSettings(); }; }
    $$('.pm-oi', box).forEach(function (r) {
      var u = r.getAttribute('data-u'), x = a.cfg.inds.filter(function (z) { return z.u === u; })[0]; if (!x) return;
      $$('[data-a]', r).forEach(function (b) { b.onclick = function () {
        var k = b.getAttribute('data-a');
        if (k === 'eye') { x.off = !x.off; a.indsChanged(); drawObj(objBox); }
        else if (k === 'del') { a.cfg.inds = a.cfg.inds.filter(function (z) { return z.u !== u; }); a.indsChanged(); drawObj(objBox); }
        else A.indSettings(a, x);
      }; });
    });
    $$('.pm-or[data-id]', box).forEach(function (r) {
      var id = r.getAttribute('data-id');
      $$('[data-a]', r).forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-a');
          if (k === 'go') { var x = L.filter(function (z) { return z.id === id; })[0]; if (!x) return; a.drawer.select(id); A.goDate(a, x.pts[0].t); return; }
          if (k === 'rm') { A.removeDrawing(a, id); return; }
          A.mutate(sym, function (LL) { LL.forEach(function (z) { if (z.id === id) { if (k === 'hd') z.hd = !z.hd; if (k === 'lk') z.lk = !z.lk; } }); });
        };
      });
    });
    var cl = $('[data-a="clr"]', box); if (cl) cl.onclick = function () { A.confirm(T('clearAll'), T('clearQ', { s: sym }), function () { A.mutate(sym, function (LL) { LL.length = 0; }); }); };
    var others = Object.keys(D).filter(function (s) { return s !== sym && D[s] && D[s].length; });
    $('.pm-oo', box).innerHTML = others.length ? others.map(function (s) { return '<button type="button" class="pm-chip" data-s="' + s + '"><img src="' + esc(P.logo(s)) + '" alt="" width="16" height="16">' + esc(P.pair(s)) + ' · ' + A.loc(D[s].length) + '</button>'; }).join('') : '<p class="pm-empty">—</p>';
    $$('[data-s]', $('.pm-oo', box)).forEach(function (b) { b.onclick = function () { A.applySym(b.getAttribute('data-s')); }; });
  }
  /* the Data window reads the same numbers the status line shows for that bar, so the two never disagree */
  function dataWin(box) {
    var a = A.active(), B = a.disp || [], i = XB && XB.cell === a && XB.i >= 0 && XB.i < B.length ? XB.i : B.length - 1, b = B[i], pv = B[i - 1];
    if (!b) { box.innerHTML = '<p class="pm-empty">—</p>'; return; }
    var row = function (k, v, col) { return '<div class="pm-dwr"><span>' + esc(k) + '</span><b' + (col ? ' style="color:' + col + '"' : '') + '>' + v + '</b></div>'; };
    var cc = b.c >= b.o ? A.look().up : A.look().dn, ch = pv ? b.c - pv.c : 0, cp = pv ? (b.c / pv.c - 1) * 100 : 0, daily = a.tfSec && a.tfSec() >= 86400;
    var html = '<div class="pm-dwh">' + esc(P.pair(a.cfg.sym)) + ' · ' + esc(A.tfLabel(a.cfg.tf)) + '</div>' +
      row(T('date'), esc(A.fmtT(b.t, 'date'))) + (daily ? '' : row(T('time'), esc(A.fmtT(b.t, 'hm')))) +
      row(T('dwO'), esc(a.fmt(b.o)), cc) + row(T('dwH'), esc(a.fmt(b.h)), cc) + row(T('dwL'), esc(a.fmt(b.l)), cc) + row(T('dwC'), esc(a.fmt(b.c)), cc) +
      row(T('dwChg'), esc((ch >= 0 ? '+' : '') + a.fmt(ch) + ' (' + (cp >= 0 ? '+' : '') + cp.toFixed(2) + '%)'), cc) + (b.v != null && isFinite(b.v) ? row(T('dwV'), esc(P.fmtV ? P.fmtV(b.v) : String(b.v))) : '');
    (a.cfg.inds || []).forEach(function (x) {
      if (x.off) return;
      var v = a.dwVals && a.dwVals[x.u];
      html += '<div class="pm-dwh">' + esc(A.indName(x)) + '</div><div class="pm-dwv">' + (v || '<span class="pm-mute">—</span>') + '</div>';
    });
    box.innerHTML = html;
  }
  A.on('xbar', function (e) { XB = e; if (objBox && objBox.isConnected && OTAB === 'data') dataWin($('.pm-obody', objBox)); });
  A.panels.obj = drawObj;
  ['draws', 'active', 'sym', 'drawsel', 'inds'].forEach(function (n) { A.on(n, function () { if (objBox && objBox.isConnected) drawObj(objBox); }); });
  /* if the workspace somehow started before this file ran, catch up: open the side panel and start what 'ready' starts */
  if (A.cells().length) { if (A.st().ev.on) loadCal(); if (A.st().side) A.setSide(A.st().side, true); }
})();
