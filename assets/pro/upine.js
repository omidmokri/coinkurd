/* entekhab.net/market — the visitor's own Pine scripts: kept, run and handed to the chart.
   Author: Omid Dabbaghchi Mokri
   KEEPING. Each script is one entry of its own (ek_ps_<id>), so two computers never overwrite each other's lists. Without an
   account it stays in this browser; signed in, assets/account/sync.js carries it to that account and to no other place.
   RUNNING. The engine (pvm.js) works in a worker (pinewk.js) that sees neither the page nor the account; one that does not
   come back in time is ended, so a script can never freeze the page. Its picture is drawn by pine.js, exactly as the site
   draws every other script. Omid's own indicators are not here and cannot be opened from here: only what the visitor wrote. */
(function () {
  'use strict';
  var P = window.PRO, I = P && P.ind; if (!I || !P.script || !I.PUB) return;
  var VER = (function () { var s = document.currentScript && document.currentScript.src || '', m = /[?&]v=([\w.]+)/.exec(s); return m ? m[1] : '1'; })();
  var PRE = 'ek_ps_', OLD = 'ek_pro_scripts', MAXN = 100, MAXV = 100 * 1024 - 64, MAXALL = 700000, MAXSRC = 400000, KILL_MS = 24000;
  var ls = null; try { ls = window.localStorage; ls.getItem(PRE); } catch (e) { ls = null; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function T(k, o) { return P.app && P.app.T ? P.app.T(k, o) : P.tr ? P.tr('en', k) : k; }

  /* ================================================================ texts packed for storing: what repeats is written as a mark (U+E000), how far back (two signs) and how long (one sign) */
  var PK = 90, MK = '\ue000';
  function ch(n) { n += 35; return String.fromCharCode(n >= 92 ? n + 1 : n); }
  function un(c) { var k = c ? c.charCodeAt(0) : 0; return k > 92 ? k - 36 : k - 35; }
  function pack(s) {
    if (s.indexOf(MK) >= 0) return null;
    var at = new Map(), n = s.length, o = [], i = 0;
    function put(k) { var h = s.substr(k, 6); if (h.length < 6) return; var a = at.get(h); if (!a) at.set(h, [k]); else { a.push(k); if (a.length > 24) a.splice(0, 12); } }
    while (i < n) {
      var bl = 0, bd = 0, a = at.get(s.substr(i, 6));
      if (a) for (var q = a.length - 1; q >= 0; q--) { var j = a[q], d = i - j; if (d >= PK * PK) break; if (bl && s[j + bl] !== s[i + bl]) continue; var l = 6; while (l < PK + 5 && i + l < n && s[j + l] === s[i + l]) l++; if (l > bl) { bl = l; bd = d; if (l >= PK + 5) break; } }
      if (bl) { o.push(MK + ch(Math.floor(bd / PK)) + ch(bd % PK) + ch(bl - 6)); for (var k = i; k < i + bl; k++) put(k); i += bl; }
      else { o.push(s[i]); put(i); i++; }
    }
    return o.join('');
  }
  function unpack(p) {
    var o = '';
    for (var i = 0; i < p.length; i++) {
      if (p[i] !== MK) { o += p[i]; continue; }
      var d = un(p[i + 1]) * PK + un(p[i + 2]), l = un(p[i + 3]) + 6, st = o.length - d; i += 3; if (!(d > 0) || st < 0 || !(l > 0)) return null;
      for (var k = 0; k < l; k++) o += o[st + k]; if (o.length > MAXSRC) return null;
    }
    return o;
  }

  /* ================================================================ the scripts themselves */
  var LIST = [], AT = {};
  function clean(s) { return String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); }
  function ident(k) { var m = /^ek_ps_([a-z0-9]{4,24})$/.exec(k); return m ? 'us_' + m[1] : null; }
  function keyOf(id) { return PRE + id.slice(3); }
  function read(k) {
    var id = ident(k), raw = null, o; if (!id) return null; try { raw = ls.getItem(k); o = JSON.parse(raw); } catch (e) { return null; }
    if (!o || typeof o !== 'object') return null; var src = typeof o.s === 'string' ? o.s : typeof o.z === 'string' ? unpack(o.z) : null; if (src == null || src.length > MAXSRC) return null;
    return { id: id, name: clean(o.n), src: src, kind: o.k === 'str' ? 'str' : 'ind', ov: o.ov ? 1 : 0, bad: o.e ? 1 : 0, al: Array.isArray(o.al) ? o.al.slice(0, 30).map(clean) : [], c: +o.c || 0, u: +o.u || 0, copy: o.cp ? 1 : 0, raw: raw };
  }
  function text(s) {                                     /* the entry as it is stored; null: too long */
    var o = { v: 1, n: s.name, k: s.kind, ov: s.ov ? 1 : 0, c: s.c, u: s.u }; if (s.bad) o.e = 1; if (s.al && s.al.length) o.al = s.al; if (s.copy) o.cp = 1; o.s = s.src; var t = JSON.stringify(o);
    if (t.length > 60000) { var z = pack(s.src); if (z != null) { delete o.s; o.z = z; var t2 = JSON.stringify(o); if (t2.length < t.length) t = t2; } } return t.length > MAXV ? null : t;
  }
  function register(s) {
    var nm = s.name || 'Script'; I.DEF[s.id] = { pub: 1, upine: 1, user: 1, free: 1, p: {}, plots: [], name: nm, short: nm }; delete I.USER[s.id];
    Object.keys(P.STR || {}).forEach(function (l) { P.STR[l]['in_' + s.id] = nm; P.STR[l]['sg_' + s.id] = nm; P.STR[l]['ind_' + s.id] = s.kind === 'str' ? 'Pine strategy' : 'Pine script'; });
  }
  function forget(id) { delete I.DEF[id]; delete AT[id]; LIST = LIST.filter(function (x) { return x.id !== id; }); }
  function take(s) { var i = LIST.findIndex(function (x) { return x.id === s.id; }); if (i < 0) LIST.push(s); else LIST[i] = s; AT[s.id] = s; register(s); }
  /* a script that belongs to another person's account on this browser is neither shown nor touched while someone else is signed in */
  function alien() { var s = signed(), o = null, M = window.EKMerge; if (!s || !M) return function () { return false; }; try { o = JSON.parse(ls.getItem('ek_ps_own_cache') || 'null'); } catch (e) { } var me = M.fp(String(s.acct)); return function (k) { return !!(o && o[k] != null && o[k] !== me); }; }
  function loadAll() {
    if (!ls) return; var have = {}, i, k, s, no = alien(); for (i = 0; i < ls.length; i++) { k = ls.key(i); if (k && k.indexOf(PRE) === 0 && !no(k) && (s = read(k))) { have[s.id] = 1; if (!AT[s.id] || AT[s.id].raw !== s.raw) take(s); } }
    LIST.slice().forEach(function (x) { if (!have[x.id]) forget(x.id); });
  }
  /* the list older versions of the page kept in one entry: every script gets its own, then the old entry goes */
  function moveOld() {
    var a; try { a = JSON.parse(ls.getItem(OLD) || 'null'); } catch (e) { a = null; } if (!Array.isArray(a)) return; var all = true;
    a.forEach(function (s) {
      if (!s || !/^us_[a-z0-9]{4,16}$/.test(s.id) || typeof s.src !== 'string') return; var k = keyOf(s.id); try { if (ls.getItem(k) != null) return; } catch (e) { return; }
      var src = s.src; if (!/^\s*(?:indicator|study|strategy)\s*\(/m.test(src)) src = 'indicator("' + clean(s.name).replace(/"/g, '') + '")\n' + src; if (!/\/\/\s*@version/.test(src)) src = '//@version=5\n' + src;
      var t = text({ name: clean(s.name) || 'Script', src: src, kind: /^\s*strategy\s*\(/m.test(src) ? 'str' : 'ind', ov: /overlay\s*=\s*true/.test(src) ? 1 : 0, c: Date.now(), u: Date.now() }); try { ls.setItem(k, t); if (ls.getItem(k) !== t) all = false; } catch (e) { all = false; }
    });
    if (all) try { ls.removeItem(OLD); } catch (e) { }
  }
  function total(but) { var n = 0; LIST.forEach(function (x) { if (x.id !== but) n += (x.raw || '').length; }); return n; }
  function freeName(n, but) { n = clean(n) || 'Script'; var b = n, k = 1; while (LIST.some(function (x) { return x.id !== but && x.name.toLowerCase() === n.toLowerCase(); })) n = b.slice(0, 74) + ' ' + (++k); return n; }
  /* put(id or null, {name, src, kind, ov, bad, al}) → {ok, id} or {ok: false, why: 'long' | 'many' | 'full' | 'store'} */
  function put(id, o) {
    var old = id ? AT[id] : null, now = Date.now(), s; if (!ls) return { ok: false, why: 'store' }; if (!old && LIST.length >= MAXN) return { ok: false, why: 'many' };
    s = Object.assign({ name: '', src: '', kind: 'ind', ov: 0, bad: 0, al: [], c: now, copy: 0 }, old || {}, o); s.id = old ? old.id : 'us_' + (now.toString(36) + Math.random().toString(36).slice(2, 8)).slice(-14); s.name = clean(s.name) || 'Script'; s.u = Math.max(now, old ? old.u + 1 : 0); if (o.src != null && old && o.src !== old.src || o.name != null) s.copy = 0;
    if (s.src.length > MAXSRC) return { ok: false, why: 'long' }; var t = text(s); if (t == null) return { ok: false, why: 'long' }; if (total(s.id) + t.length > MAXALL) return { ok: false, why: 'full' };
    try { ls.setItem(keyOf(s.id), t); if (ls.getItem(keyOf(s.id)) !== t) throw 0; } catch (e) { return { ok: false, why: 'store' }; }
    s.raw = t; take(s); syncSoon(); tell(); return { ok: true, id: s.id };
  }
  function drop(id) { if (!AT[id]) return; try { ls.removeItem(keyOf(id)); } catch (e) { return; } forget(id); syncSoon(); tell(); }
  var subs = []; function tell(x) { subs.slice().forEach(function (f) { try { f(x); } catch (e) { } }); }

  /* ================================================================ where a script stands: here only, on its way, in the account */
  function signed() { try { var s = JSON.parse(ls.getItem('ek_sync') || 'null'); return s && s.on ? s : null; } catch (e) { return null; } }
  function syncSoon() { if (signed() && window.EKSync) try { window.EKSync.now().then(function () { tell(); }, function () { }); } catch (e) { } }
  function where(id) {
    var s = signed(), x = AT[id]; if (!s) return 'here'; if (!x) return ''; var M = window.EKMerge, k = keyOf(id);
    if (s.nq && s.nq[k]) return 'quota'; if (M && s.fp && s.fp[k] === M.fp(x.raw)) return 'account'; return navigator.onLine === false || s.err === 'network' ? 'offline' : 'going';
  }

  /* ================================================================ the workers: two, so a slow script does not hold up the others */
  var POOL = [], WAIT = [], seq = 0;
  function worker() {
    var w = { w: null, job: null, tm: 0 }; try { w.w = new Worker('/assets/pro/pinewk.js?v=' + VER); } catch (e) { return null; }
    w.w.onmessage = function (e) { var j = w.job, m = e.data || {}; if (!j || m.n !== j.n) return; clearTimeout(w.tm); w.job = null; w.bad = 0; j.ok(m.r); next(); };
    w.w.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); end(w, { code: 'load', text: 'The Pine engine could not be loaded' }); };
    return w;
  }
  function end(w, why) { var j = w.job; clearTimeout(w.tm); try { w.w.terminate(); } catch (e) { } w.job = null; POOL = POOL.filter(function (x) { return x !== w; }); if (j) j.ok({ ok: false, errors: [Object.assign({ args: [], line: 0, col: 0 }, why)] }); setTimeout(next, why.code === 'load' ? 1500 : 0); }
  function next() {
    while (WAIT.length) {
      var w = POOL.filter(function (x) { return !x.job; })[0]; if (!w) { if (POOL.length >= 2) return; w = worker(); if (!w) { WAIT.splice(0).forEach(function (j) { j.ok({ ok: false, errors: [{ code: 'load', args: [], line: 0, col: 0, text: 'This browser cannot run Pine scripts' }] }); }); return; } POOL.push(w); }
      var j = WAIT.shift(); w.job = j; w.tm = setTimeout(end, KILL_MS, w, { code: 'slow', args: [20], text: 'The script takes too long to run (over 20 seconds)' }); w.w.postMessage({ n: j.n, op: j.op, src: j.src, opt: j.opt });
    }
  }
  function ask(op, src, opt) { return new Promise(function (ok) { WAIT.push({ n: ++seq, op: op, src: src, opt: opt, ok: ok }); next(); }); }

  /* ================================================================ markets and timeframes, in Pine's names and in the site's */
  function pineTf(id) { var t = P.parseTF && P.parseTF(id); if (!t) return '1D'; return t.u === 'm' ? String(t.n) : t.u === 'h' ? String(t.n * 60) : t.n + { s: 'S', d: 'D', w: 'W', M: 'M', T: 'T' }[t.u]; }
  function siteTf(tf) { var m = /^(\d+)([SDWMT]?)$/.exec(tf); if (!m) return null; var n = +m[1], u = m[2]; if (!u) return n % 1440 === 0 ? n / 1440 + 'd' : n % 60 === 0 ? n / 60 + 'h' : n + 'm'; return n + { S: 's', D: 'd', W: 'w', M: 'M', T: 'T' }[u]; }
  var GM = { SPX: 'SP', NDX: 'NASDAQ', DJI: 'DJ', DXY: 'TVC', VIX: 'TVC', IXIC: 'NASDAQ', US10Y: 'TVC', OIL: 'TVC', BRENT: 'TVC', TOTAL: 'CRYPTOCAP', TOTAL2: 'CRYPTOCAP', TOTAL3: 'CRYPTOCAP', TOTAL2ES: 'CRYPTOCAP', TOTAL3ES: 'CRYPTOCAP', OTHERS: 'CRYPTOCAP' };
  var AKA = { USOIL: 'OIL', UKOIL: 'BRENT', WTI: 'OIL', CL1: 'OIL', US500: 'SPX', US100: 'NDX', US30: 'DJI', NAS100: 'NDX', SPY: 'SPX', QQQ: 'NDX', DEU40: 'DAX', DE40: 'DAX', UKX: 'FTSE', UK100: 'FTSE', NI225: 'N225', JP225: 'N225', TNX: 'US10Y', NG1: 'NATGAS', HG1: 'COPPER', PX1: 'CAC', SX5E: 'STOXX', XPTUSD: 'PLAT', PLATINUM: 'PLAT' };
  function dom(k) { return /D$/.test(k) && k.length <= 5 && !/^(?:DXY)$/.test(k) && P.domList && P.domList().indexOf('GM_' + k) >= 0; }
  function info(sym, tick) {
    var q = P.inst ? P.inst(sym) : null, k = q && q.kind, b = q ? q.base : sym, r = { timezone: 'UTC', session: '24x7', mintick: tick || 0.01, pointvalue: 1 };
    if (k === 'usdt') Object.assign(r, { prefix: 'BINANCE', ticker: b + 'USDT', type: 'crypto', basecurrency: b, currency: 'USDT', description: b + ' / TetherUS' });
    else if (/_PERP$/.test(sym)) { b = sym.slice(0, -5); Object.assign(r, { prefix: 'BINANCE', ticker: b + 'USDT.P', type: 'crypto', basecurrency: b, currency: 'USDT', description: b + ' / TetherUS PERPETUAL' }); }
    else if (/_BS$/.test(sym)) { b = sym.slice(0, -3); Object.assign(r, { prefix: 'BITSTAMP', ticker: b + 'USD', type: 'crypto', basecurrency: b, currency: 'USD', description: b + ' / U.S. Dollar' }); }
    else if (k === 'xq') Object.assign(r, { prefix: 'BINANCE', ticker: b + q.quote, type: 'crypto', basecurrency: b, currency: q.quote });
    else if (k === 'fx2') Object.assign(r, { prefix: q.metal ? 'OANDA' : 'FX_IDC', ticker: b + q.quote, type: q.metal ? 'commodity' : 'forex', basecurrency: b, currency: q.quote });
    else if (k === 'gm') Object.assign(r, dom(b) ? { prefix: 'CRYPTOCAP', ticker: b.slice(0, -1) + '.D', type: 'index', currency: 'USD' } : { prefix: GM[b] || 'TVC', ticker: b, type: q.unit ? 'index' : /^(?:AAPL|MSFT|NVDA|AMZN|GOOGL|META|TSLA)$/.test(b) ? 'stock' : 'index', currency: 'USD' });
    else if (k === 'ir') Object.assign(r, { prefix: 'TSETMC', ticker: b, type: 'fund', currency: q.quote, timezone: 'Asia/Tehran' });
    else Object.assign(r, { prefix: 'ENTEKHAB', ticker: sym, type: k === 'fut' ? 'futures' : 'crypto', basecurrency: b, currency: q ? q.quote : '' });
    r.root = b; r.tickerid = r.prefix + ':' + r.ticker; NAME[r.tickerid] = sym; if (q && !r.description) r.description = P.pair ? P.pair(sym) : sym; return r;
  }
  var NAME = {}, CUR = /^(?:USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|CNY|INR|TRY|RUB|KRW|BRL|AED|SEK|NOK|MXN|ZAR|SGD|HKD|PLN)$/;
  /* a market written in the script («BINANCE:ETHUSDT», «TVC:DXY», «BTCUSD») → the site's own name for it, or null */
  function find(s) {
    s = String(s).toUpperCase().trim(); if (NAME[s]) return NAME[s]; var p = s.split(':'), x = p.pop(), pre = p[0] || '', m, g = AKA[x] || x; x = x.replace(/!$/, '');
    if ((m = /^(\w{2,5})\.D$/.exec(x))) return P.inst && P.inst('GM_' + m[1] + 'D') ? 'GM_' + m[1] + 'D' : null;
    if (P.inst && P.inst('GM_' + g)) return 'GM_' + g; if ((m = /^(XAU|XAG)USD$/.exec(x)) || /^(?:GOLD|SILVER)$/.test(x)) return m ? 'FX_' + m[0] : x === 'GOLD' ? 'FX_XAUUSD' : 'FX_XAGUSD';
    if ((m = /^([A-Z]{3})([A-Z]{3})$/.exec(x)) && CUR.test(m[1]) && CUR.test(m[2])) return 'FX_' + x;
    if ((m = /^([A-Z0-9]{1,12}?)(USDT|USDC|USD|BUSD|FDUSD)(\.P|PERP)?$/.exec(x))) return m[3] ? m[1] + '_PERP' : pre === 'BITSTAMP' && m[2] === 'USD' ? m[1] + '_BS' : m[1];
    if ((m = /^([A-Z0-9]{2,12})(BTC|ETH|BNB)$/.exec(x))) return m[1] + '_' + m[2]; return /^[A-Z0-9]{1,12}$/.test(x) && !pre ? x : null;
  }

  /* ================================================================ candles of other markets and timeframes, for request.security() */
  var DATA = {};
  function cols(B) { var n = B.length, o = { t: new Array(n), o: new Array(n), h: new Array(n), l: new Array(n), c: new Array(n), v: new Array(n) }; for (var i = 0; i < n; i++) { var b = B[i]; o.t[i] = b.t; o.o[i] = b.o; o.h[i] = b.h; o.l[i] = b.l; o.c[i] = b.c; o.v[i] = b.v || 0; } return o; }
  function good(B) { return (B || []).filter(function (b) { return b && num(b.t) && num(b.o) && num(b.h) && num(b.l) && num(b.c); }); }
  function fetchTf(q, from) {
    var k = q.sym + '|' + q.tf, d = DATA[k], now = Date.now(), sym = find(q.sym), id = siteTf(q.tf), t = id && P.parseTF(id); if (!sym || !t || !P.history) return Promise.resolve(null);
    var ttl = Math.min(18e5, Math.max(2e4, t.sec * 250)); if (d && d.from <= from && (d.busy || now - d.at < ttl)) return d.busy || Promise.resolve(d.v);
    var base = (P.NATIVE && P.NATIVE[t.base]) || t.sec, st = Math.max(from - 300 * t.sec, now / 1000 - 7900 * base), pr = P.history(sym, id, Math.max(0, st) * 1000, now).then(good, function () { return []; }).then(function (B) {
      if (!B.length) { if (d && d.v) return d.v; DATA[k] = { at: Date.now(), from: from, v: null }; return null; }
      var last = B[B.length - 1], v = { bars: cols(B), sy: info(sym, last.c ? Math.pow(10, -(P.prec ? P.prec(last.c) : 2)) : 0.01), open: last.t + t.sec > Date.now() / 1000, sym: sym, sec: t.sec }; DATA[k] = { at: Date.now(), from: from, v: v }; return v;
    }); DATA[k] = { at: now, from: from, v: d ? d.v : null, busy: pr }; return pr;
  }
  /* the newest price of the chart also counts for its own market's higher timeframes, between two downloads */
  function fresh(v, sym, B) {
    if (!v || v.sym !== sym || !B.length) return v; var b = v.bars, n = b.t.length - 1, L = B[B.length - 1]; if (!(n >= 0) || L.t < b.t[n]) return v; var end = b.t[n] + v.sec; if (L.t >= end) return v;
    var c = { t: b.t, o: b.o, h: b.h.slice(), l: b.l.slice(), c: b.c.slice(), v: b.v }; for (var i = B.length - 1; i >= 0 && B[i].t >= b.t[n]; i--) { if (B[i].h > c.h[n]) c.h[n] = B[i].h; if (B[i].l < c.l[n]) c.l[n] = B[i].l; } c.c[n] = L.c; return { bars: c, sy: v.sy, open: v.open };
  }

  /* one run of a script on one chart: ctx = {sym, tf, bars, type, tick, live, ov, props, from, to, vis, light} → the engine's answer */
  var NEED = {};
  function run(src, ctx) {
    var B = good(ctx.bars), sy = info(ctx.sym, ctx.tick), tf = pineTf(ctx.tf), t = P.parseTF(ctx.tf), last = B[B.length - 1], opt = { bars: cols(B), tf: tf, sy: sy, open: !!ctx.live && !!last && !!t && last.t + t.sec > Date.now() / 1000, inputs: ctx.ov || null, props: ctx.props || null, from: ctx.from, to: ctx.to, now: Date.now(), vis: ctx.vis || null, ctype: { heikin: 'heikin', renko: 'renko', range: 'range', kagi: 'kagi', lbreak: 'linebreak', pnf: 'pnf' }[ctx.type] || 'candles', light: !!ctx.light, data: {} };
    if (!B.length) return Promise.resolve({ ok: false, wait: 1, errors: [] });
    var nk = src.length + '|' + sy.tickerid + '|' + tf + '|' + JSON.stringify(ctx.ov || 0), want = (NEED[nk] || []).slice(), round = 0;
    function get(L) { return Promise.all(L.map(function (q) { return fetchTf({ sym: q.sym.replace(/^HA\|/, ''), tf: q.tf }, B[0].t).then(function (v) { opt.data[q.sym.replace(/^HA\|/, '') + '|' + q.tf] = fresh(v, ctx.sym, B); }); })); }
    function go() { return ask('run', src, opt).then(function (r) { if (r && r.needs && r.needs.length && round++ < 12) { want = want.concat(r.needs); return get(r.needs).then(go); } if (want.length) { NEED[nk] = want; if (Object.keys(NEED).length > 60) NEED = {}; } if (r) r.used = want.length; return r; }); }
    return get(want).then(go);
  }
  function say(e) {                                      /* a mistake in the visitor's language: «Line 5: …» */
    if (!e) return ''; var k = 'px_' + e.code, a = e.args || [], s = T(k); if (!s || s === k) s = e.text || e.code; else s = s.replace(/\{(\d)\}/g, function (m, i) { return a[i] == null ? '' : a[i]; });
    return (e.line ? T('scriptLine', { n: e.line }) + ': ' : '') + s;
  }

  /* ================================================================ on the chart */
  function ctxOf(cell, bars) { var A = P.app, v = null; try { var r = cell.chart.timeScale().getVisibleRange(); if (r) v = [r.from, r.to]; } catch (e) { } return { sym: cell.cfg.sym, tf: cell.cfg.tf, bars: bars, type: cell.cfg.type, tick: Math.pow(10, -(cell.prec ? cell.prec() : 2)), live: !cell.replay, vis: v, light: !!(document.querySelector('#pro.pm-light')) }; }
  /* what the visitor set in the tester's Properties, over the strategy() line of the script (kept as numbers in cfg.strat.pr) */
  var QT = ['fixed', 'cash', 'percent_of_equity'], CT = ['percent', 'cash_per_contract', 'cash_per_order'];
  function propsOf(cell, id) { var s = cell.cfg.strat, q = s && s.id === id && s.pr, o = {}; if (!q) return null; ['cap', 'qv', 'cv', 'slip', 'pyr'].forEach(function (k) { if (num(q[k])) o[k] = q[k]; }); if (QT[q.qt]) o.qt = QT[q.qt]; if (CT[q.ct]) o.ct = CT[q.ct]; if (num(q.poc)) o.poc = !!q.poc; return Object.keys(o).length ? o : null; }
  function blank(sc, s, bars) {                          /* the same outputs with nothing in them, until the first answer comes */
    var B = good(bars), x = [B.length ? B[0].t : 0, 1], o = { x: x, d: { t: s.name, st: s.name, ov: s.ov }, in: [], p: [] }; for (var i = 1; i < B.length; i++) x.push(B[i].t - B[i - 1].t); if (!sc) return o;
    o.d = Object.assign({}, sc.d); delete o.d.er; o.in = sc.in; o.p = sc.p.map(function (p) { var q = Object.assign({}, p); ['v', 'o', 'h', 'l', 'cl', 'tv', 'bv', 'txs'].forEach(function (k) { if (Array.isArray(q[k])) q[k] = []; }); ['cc', 'wcc', 'bcc', 'tcc', 'tc', 'bcl'].forEach(function (k) { if (Array.isArray(q[k])) q[k] = [q[k][0], []]; }); return q; }); return o;
  }
  function state(cell, x) { var m = cell._up || (cell._up = {}), st = m[x.u]; if (!st || st.id !== x.id) { st = m[x.u] = { id: x.id, sc: null, key: '', tick: '', at: 0, ms: 0, busy: 0, tm: 0 }; Object.keys(m).forEach(function (u) { if (!cell.cfg.inds.some(function (z) { return z.u === u; })) { clearTimeout(m[u].tm); delete m[u]; } }); } return st; }
  function place(cell, x) { return cell.cfg.sym + '|' + cell.cfg.tf + '|' + cell.cfg.type + '|' + (cell.replay ? 'r' : '') + '|' + (AT[x.id] ? AT[x.id].u : 0) + '|' + JSON.stringify(x.pn && x.pn.ov || 0) + '|' + JSON.stringify(propsOf(cell, x.id) || 0); }
  function shape(sc) { return sc.d.ov + '|' + sc.p.map(function (p) { return p.k + (p.ov ? 'o' : '') + (p.off || 0) + (p.s || ''); }).join(','); }
  function sceneFor(id, cell, bars, ov) {
    var s = AT[id]; if (!s) return null; var j = JSON.stringify(ov || 0), x = cell && cell.cfg ? cell.cfg.inds.filter(function (z) { return z.id === id && JSON.stringify(z.pn && z.pn.ov || 0) === j; })[0] : null; if (!x) return blank(null, s, bars);
    var st = state(cell, x); return st.sc && st.key === place(cell, x) ? st.sc : blank(st.sc, s, bars);
  }
  function draw(cell, x, st, sc) {
    var rec = cell.series && cell.series[x.u]; st.sc = sc; if (!rec || !rec.pine) return;
    if (rec.pine.sc && shape(rec.pine.sc) === shape(sc) && P.Pine.swap) { P.Pine.swap(rec, sc); rec.pine.sc = sc; } else cell.indSig = '';
    try { cell.renderInds(true); cell.legend(); } catch (e) { if (window.console) console.error(e); }
  }
  function sync(rec, cell, bars) {
    var x = rec.x, s = AT[x.id]; if (!s || !bars.length) return; var st = state(cell, x), key = place(cell, x), n = bars.length, L = bars[n - 1], tick = n + ':' + bars[0].t + ':' + L.t + ':' + L.c + ':' + L.h + ':' + L.l + ':' + L.v, now = Date.now();
    if (st.key === key && st.tick === tick) return; if (st.busy) { st.again = 1; return; }
    var same = st.key === key && st.n === n + ':' + bars[0].t + ':' + L.t, gap = Math.max(1000, st.ms * 4); if (same && now - st.at < gap) { if (!st.tm) st.tm = setTimeout(function () { st.tm = 0; if (cell.series && cell.series[x.u]) cell.renderInds(true); }, gap - (now - st.at) + 20); return; }
    if (st.key !== key && st.sc && rec.pine) { P.Pine.swap(rec, blank(st.sc, s, bars)); }
    st.busy = 1; st.key = key; st.tick = tick; st.n = n + ':' + bars[0].t + ':' + L.t; st.at = now;
    var c = ctxOf(cell, bars); c.ov = x.pn && x.pn.ov; c.props = propsOf(cell, x.id);
    run(s.src, c).then(function (r) {
      st.busy = 0; st.ms = Date.now() - now; st.at = Date.now(); if (!cell.cfg.inds.some(function (z) { return z === x || z.u === x.u && z.id === x.id; })) return;
      if (place(cell, x) !== key) { st.key = ''; if (cell.series && cell.series[x.u]) sync(cell.series[x.u], cell, cell.xform && cell.xform() ? cell.disp : cell.replay ? cell.bars.slice(0, cell.replay.i + 1) : cell.bars); return; }
      var sc, e = r && r.errors && r.errors[0]; if (r && r.ok && r.scene) sc = r.scene; else { if (r && r.wait) return; sc = blank(st.sc, s, bars); if (e) sc.d.er = say(e); }
      st.err = e || null; draw(cell, x, st, sc); tell({ run: 1, id: x.id, cell: cell, r: r });
      if (st.again) { st.again = 0; if (cell.series && cell.series[x.u]) cell.renderInds(true); }
    });
  }
  /* a strategy for the Strategy Tester: its own run over the asked range */
  function report(cell, id, bars, from, to) { var s = AT[id]; if (!s) return Promise.resolve(null); var c = ctxOf(cell, bars), x = cell.cfg.inds.filter(function (z) { return z.id === id; })[0]; c.ov = x && x.pn && x.pn.ov; c.props = propsOf(cell, id); c.from = from; c.to = to; return run(s.src, c); }

  /* pubpine.js asks here for the scripts that are the visitor's own */
  var B0 = { scene: I.PUB.scene, sync: I.PUB.sync, alerts: I.PUB.alerts, alertSeries: I.PUB.alertSeries, has: I.PUB.has }, ALS = {};
  I.PUB.scene = function (id, cell, bars, ov) { return AT[id] ? sceneFor(id, cell, bars, ov) : B0.scene(id, cell, bars, ov); };
  I.PUB.sync = function (rec, cell, bars) { return AT[rec.x.id] ? sync(rec, cell, bars) : B0.sync(rec, cell, bars); };
  I.PUB.has = function (id) { return !!AT[id] || B0.has(id); };
  I.PUB.alerts = function (id) { return AT[id] ? AT[id].al.slice() : B0.alerts(id); };
  /* an alert on the script's own alertcondition(): worked out in the worker; the answer for these candles is ready at the next look */
  I.PUB.alertSeries = function (id, sym, tf, bars, ov) {
    var s = AT[id]; if (!s) return B0.alertSeries(id, sym, tf, bars, ov); if (!bars || !bars.length) return null; var k = id + '|' + sym + '|' + tf + '|' + JSON.stringify(ov || 0), n = bars.length, L = bars[n - 1], sig = s.u + ':' + n + ':' + bars[0].t + ':' + L.t + ':' + L.c, a = ALS[k] || (ALS[k] = { sig: '', v: null });
    if (a.sig !== sig && !a.busy) { a.busy = 1; run(s.src, { sym: sym, tf: tf, bars: bars, tick: Math.pow(10, -(P.prec ? P.prec(L.c) : 2)), live: true, ov: ov }).then(function (r) { a.busy = 0; a.sig = sig; a.len = n; a.t = L.t; a.v = r && r.ok ? r.alerts.map(function (q) { return q.v; }) : null; }); }
    return a.v && a.len === n && a.t === L.t ? a.v : null;
  };

  var OLDS = P.script;
  P.UP = {
    MAXSRC: MAXSRC, MAXN: MAXN, list: function () { return LIST.slice().sort(function (a, b) { return b.u - a.u; }); }, get: function (id) { return AT[id] || null; }, put: put, drop: drop, where: where, signed: function () { return !!signed(); }, freeName: freeName, on: function (f) { subs.push(f); }, say: say, report: report,
    /* read a script for mistakes, then run it once on this chart: → the engine's answer */
    test: function (src, cell) { return ask('check', src).then(function (r) { if (!r.ok || !cell || !cell.bars || !cell.bars.length) return r; var c = ctxOf(cell, cell.xform && cell.xform() ? cell.disp : cell.replay ? cell.bars.slice(0, cell.replay.i + 1) : cell.bars); return run(src, c); }); },
    errorOf: function (cell, id) { var m = cell && cell._up || {}, e = null; Object.keys(m).forEach(function (u) { if (m[u].id === id && m[u].err) e = m[u].err; }); return e; },
    warm: function () { ask('check', '//@version=6\nindicator("x")\nplot(close)'); }, pack: pack, unpack: unpack, find: find, info: info, QT: QT, CT: CT, pineTf: pineTf, siteTf: siteTf
  };
  /* what the rest of the page asked of the old list */
  P.script = Object.assign({}, OLDS, {
    list: function () { return P.UP.list().map(function (s) { return { id: s.id, name: s.name, src: s.src }; }); }, isStrat: function (id) { return !!AT[id] && AT[id].kind === 'str'; }, strats: function () { return LIST.filter(function (x) { return x.kind === 'str'; }).map(function (x) { return x.id; }); },
    strat: function (id) { var s = AT[id]; return s && s.kind === 'str' ? { name: s.name, p: {}, labels: {}, zero: {}, vm: 1, script: 1 } : null; }, remove: drop, save: undefined, check: undefined
  });
  if (ls) { moveOld(); loadAll(); }
  function changed() { var was = LIST.map(function (s) { return s.id + s.u + s.name; }).sort().join(); moveOld(); loadAll(); var is = LIST.map(function (s) { return s.id + s.u + s.name; }).sort().join(); tell({ outside: was !== is }); return was !== is; }
  window.addEventListener('ek:sync', function () { if (changed() && P.app && P.app.scriptsChanged) P.app.scriptsChanged(); });
  window.addEventListener('ek:signedout', function () { tell(); }); window.addEventListener('online', function () { tell(); }); window.addEventListener('offline', function () { tell(); });
  window.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf(PRE) === 0) { if (changed() && P.app && P.app.scriptsChanged) P.app.scriptsChanged(); } else if (e.key === 'ek_sync') tell(); });
})();
