/* entekhab.net — /market/: four more tools (the "Tools" button of the top bar). Author: Omid Dabbaghchi Mokri
     1. Derivatives desk   funding, open interest and long/short ratios of a perpetual contract, from Binance Futures'
                           public market data, read in the visitor's own browser. Read-only: no account, no order.
     2. Market cap         every coin of the site's market map (data/mm.json) as a tile: size by market value or
                           volume, colour by the change over the chosen period. The coin under the pointer is framed and
                           named in a box beside it. A tile opens that coin's chart (on a touch screen the second tap).
     3. Ratio and spread   one chart made of two symbols: RT_<A>__<B> is A ÷ B, SP_<A>__<B> is A − B, candle by
                           candle on the candles both have (open with open, high with high, low with low, close with
                           close, as TradingView does; the high and low are widened to hold the open and the close).
     4. Seasonality        what each month and each weekday did in the past, from the symbol's own daily candles.
   Nothing is predicted and nothing is filled in: a figure that cannot be read says so. The maths of 3 and 4 is in
   P.xcalc (pure; tests/test_pro_xtools.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document;
  var X = P.xcalc = {};

  /* ================================================================ maths (pure) */
  /* two candle lists -> one, on the times both have. op '/' or '-' */
  X.combine = function (A, B, op) {
    var out = [], i = 0, j = 0;
    function f(a, b) { return op === '-' ? a - b : b ? a / b : NaN; }
    while (i < A.length && j < B.length) {
      var a = A[i], b = B[j];
      if (a.t < b.t) { i++; continue; } if (b.t < a.t) { j++; continue; }
      var o = f(a.o, b.o), c = f(a.c, b.c), h = f(a.h, b.h), l = f(a.l, b.l);
      if (isFinite(o) && isFinite(c) && isFinite(h) && isFinite(l)) out.push({ t: a.t, o: o, h: Math.max(o, c, h, l), l: Math.min(o, c, h, l), c: c, v: 0 });
      i++; j++;
    }
    return out;
  };
  /* daily candles -> month table. years: {y: [12 returns in % or null]}, and for each month the average, the median,
     how often it rose and how many years it has. A month counts only when its first and last trading days are both in
     the data (the first month of a listing and the month still running are left out). */
  X.months = function (bars, nowSec) {
    var by = {}, keys = [], i;
    for (i = 0; i < bars.length; i++) {
      var b = bars[i], dt = new Date(b.t * 1000), k = dt.getUTCFullYear() * 12 + dt.getUTCMonth();
      if (!by[k]) { by[k] = { k: k, last: b.c, n: 1 }; keys.push(k); } else { by[k].last = b.c; by[k].n++; }
    }
    keys.sort(function (a, b) { return a - b; });
    var cur = nowSec != null ? (function (x) { return x.getUTCFullYear() * 12 + x.getUTCMonth(); })(new Date(nowSec * 1000)) : null;
    var years = {}, col = [];
    for (i = 0; i < 12; i++) col.push([]);
    for (i = 1; i < keys.length; i++) {
      var p = by[keys[i - 1]], m = by[keys[i]];
      if (keys[i] !== keys[i - 1] + 1 || keys[i] === cur || !(p.last > 0)) continue;       /* a gap, or the month still open */
      var r = (m.last / p.last - 1) * 100, y = Math.floor(keys[i] / 12), mo = keys[i] % 12;
      (years[y] = years[y] || [null, null, null, null, null, null, null, null, null, null, null, null])[mo] = r;
      col[mo].push(r);
    }
    return { years: years, stats: col.map(X.stat) };
  };
  X.stat = function (a) {
    if (!a.length) return { n: 0, avg: null, med: null, win: null };
    var s = a.slice().sort(function (x, y) { return x - y; }), sum = 0, w = 0;
    a.forEach(function (v) { sum += v; if (v > 0) w++; });
    return { n: a.length, avg: sum / a.length, med: s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, win: w / a.length * 100 };
  };
  /* close-to-close change of each day, grouped by weekday (0 = Sunday, UTC) */
  X.weekdays = function (bars) {
    var g = [[], [], [], [], [], [], []];
    for (var i = 1; i < bars.length; i++) {
      if (bars[i].t - bars[i - 1].t > 4 * 86400 || !(bars[i - 1].c > 0)) continue;           /* after a long gap the change is not one day's */
      g[new Date(bars[i].t * 1000).getUTCDay()].push((bars[i].c / bars[i - 1].c - 1) * 100);
    }
    return g.map(X.stat);
  };
  /* squarified treemap: items [{v}] (v > 0, largest first) into the rectangle; returns [{x, y, w, h, i}] */
  X.treemap = function (items, W, H) {
    var out = [], total = 0, i;
    for (i = 0; i < items.length; i++) total += items[i].v;
    if (!(total > 0) || !(W > 0) || !(H > 0)) return out;
    var k = W * H / total, x = 0, y = 0, w = W, h = H, row = [], rs = 0;
    function worst(r, s, side) { var mx = 0, mn = Infinity; r.forEach(function (a) { if (a > mx) mx = a; if (a < mn) mn = a; }); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); }
    function flush() {
      var side = Math.min(w, h), th = rs / side, off = 0;
      row.forEach(function (q) {
        var len = q.a / th;
        if (w >= h) out.push({ x: x, y: y + off, w: th, h: len, i: q.i }); else out.push({ x: x + off, y: y, w: len, h: th, i: q.i });
        off += len;
      });
      if (w >= h) { x += th; w -= th; } else { y += th; h -= th; }
      row = []; rs = 0;
    }
    for (i = 0; i < items.length; i++) {
      var a = items[i].v * k, side = Math.min(w, h), areas = row.map(function (q) { return q.a; });
      if (row.length && worst(areas.concat(a), rs + a, side) > worst(areas, rs, side)) flush();
      row.push({ a: a, i: i }); rs += a;
    }
    if (row.length) flush();
    return out;
  };

  if (!P.inst || !P.feed) return;                                        /* the tests load the maths alone */
  /* this file loads before app.js, so that a saved ratio chart is a known symbol when the workspace starts; the
     dialogs take the app's helpers the first time one of them opens */
  var A, T, h, $, $$;
  function boot() { if (A) return true; A = P.app; if (!A) return false; T = A.T; h = A.h; $ = A.$; $$ = A.$$; return true; }
  function lang() { return A.LANG ? A.LANG() : 'fa'; }
  function sgn(v, dp) { return (v >= 0 ? '+' : '') + v.toFixed(dp == null ? 2 : dp) + '%'; }
  function iso(t, time) { try { var x = new Date(t * 1000).toISOString(); return time ? x.slice(5, 16).replace('T', ' ') : x.slice(0, 10); } catch (e) { return ''; } }
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  /* ================================================================ 3. ratio and spread symbols */
  var RRE = /^(RT|SP)_([A-Z0-9]{1,12}(?:_[A-Z0-9]{1,12})?)__([A-Z0-9]{1,12}(?:_[A-Z0-9]{1,12})?)$/;
  function legs(sym) {
    var m = RRE.exec(String(sym || '')); if (!m || m[2] === m[3]) return null;
    var a = inst0(m[2]), b = inst0(m[3]); if (!a || !b || RRE.test(m[2]) || RRE.test(m[3])) return null;
    return { op: m[1] === 'RT' ? '/' : '-', a: m[2], b: m[3], A: a, B: b };
  }
  function sh(x) { var I = inst0(x); return I && I.kind === 'usdt' ? I.base : pair0(x, true); }
  var inst0 = P.inst, pair0 = P.pair, prec0 = P.precFor, feed0 = P.feed, hist0 = P.history, first0 = P.firstBars, watch0 = P.tickers.watch;
  P.inst = function (sym) {
    if (!RRE.test(String(sym || ''))) return inst0(sym);
    var L = legs(sym); if (!L) return null;
    return { sym: sym, kind: 'ratio', base: L.a, quote: L.b, op: L.op, unit: (L.op === '/' ? '÷ ' : '− ') + sh(L.b), logo: L.A.logo, coin: null, src: 'entekhab', minSec: Math.max(L.A.minSec || 1, L.B.minSec || 1) };
  };
  P.pair = function (sym, short) { var L = RRE.test(String(sym || '')) ? legs(sym) : null; return L ? sh(L.a) + (L.op === '/' ? ' ÷ ' : ' − ') + sh(L.b) : pair0(sym, short); };
  P.precFor = function (sym, p) { if (!RRE.test(String(sym || ''))) return prec0(sym, p); p = Math.abs(p); return p >= 1000 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 6 : 8; };
  P.isRatio = function (sym) { return RRE.test(String(sym || '')); };
  P.ratioSym = function (a, b, op) { var s = (op === '-' ? 'SP_' : 'RT_') + a + '__' + b; return P.inst(s) ? s : null; };

  var RF = {};
  function RFeed(sym, tf) {
    this.sym = sym; this.tf = tf; this.key = sym + '|' + tf.id; this.L = legs(sym); this.bars = []; this.subs = []; this.refs = 0;
    this.state = 'load'; this.src = 'ratio'; this.at = null; this.err = null; this.full = false; this.busy = false; this.dead = false;
  }
  RFeed.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  RFeed.prototype.start = function () {
    var self = this, L = this.L;
    function on(what, F, x) {
      if (self.dead) return;
      var a = self.sa && self.sa.feed, b = self.sb && self.sb.feed; if (!a || !b) return;
      if (what === 'state') {
        if (a.state === 'error' || b.state === 'error') { self.state = 'error'; self.err = (a.state === 'error' ? a : b).err || 'nodata'; }
        else self.state = a.state === 'live' && b.state === 'live' ? 'live' : a.state === 'snap' || b.state === 'snap' ? 'snap' : a.state === 'load' || b.state === 'load' ? (self.bars.length ? self.state : 'load') : 'poll';
        self.tell('state'); return;
      }
      if (!a.bars.length || !b.bars.length) return;
      if (what === 'tick' && self.bars.length) {
        var la = a.bars[a.bars.length - 1], lb = b.bars[b.bars.length - 1], last = self.bars[self.bars.length - 1];
        if (la.t === lb.t && la.t >= last.t) {
          var nb = X.combine([la], [lb], L.op)[0]; if (!nb) return;
          var isNew = nb.t > last.t; if (isNew) self.bars.push(nb); else self.bars[self.bars.length - 1] = nb;
          self.at = Date.now(); self.tell('tick', { bar: nb, isNew: isNew, closed: false }); return;
        }
        if (la.t !== lb.t) return;                                      /* one leg has opened a candle the other has not yet */
      }
      var before = self.bars.length;
      self.bars = X.combine(a.bars, b.bars, L.op); self.at = Date.now(); self.full = !!(a.full && b.full);
      if (self.bars.length && self.state === 'load') on('state');
      self.tell(what === 'more' ? 'more' : 'reset', self.bars.length - before);
    }
    this.sa = P.feed(L.a, this.tf.id, on); this.sb = P.feed(L.b, this.tf.id, on);
    if (!this.sa || !this.sb) { this.state = 'error'; this.err = 'tf'; this.tell('state'); }
  };
  RFeed.prototype.more = function () {
    var a = this.sa && this.sa.feed, b = this.sb && this.sb.feed, self = this;
    if (this.busy || !a || !b || !a.bars.length || !b.bars.length) return Promise.resolve(false);
    this.busy = true;
    /* the leg whose history starts later is the one that limits the chart: ask it (or both when they start together) */
    var ta = a.bars[0].t, tb = b.bars[0].t, ask = ta > tb ? [a] : tb > ta ? [b] : [a, b];
    return Promise.all(ask.map(function (F) { return F.more ? F.more() : false; })).then(function (r) { self.busy = false; return r.some(Boolean); }, function () { self.busy = false; return false; });
  };
  RFeed.prototype.catchup = function () { };
  RFeed.prototype.stop = function () { this.dead = true; if (this.sa) this.sa.off(); if (this.sb) this.sb.off(); delete RF[this.key]; };
  P.feed = function (sym, tfId, fn, ex) {
    if (!RRE.test(String(sym || ''))) return feed0(sym, tfId, fn, ex);
    var tf = P.parseTF(tfId); if (!tf || !legs(sym)) return null;
    var key = sym + '|' + tf.id, F = RF[key];
    if (!F) { F = RF[key] = new RFeed(sym, tf); F.start(); }
    clearTimeout(F.killT); F.subs.push(fn); F.refs++;
    if (F.bars.length) setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('reset', F); }, 0);
    return { feed: F, off: function () { var i = F.subs.indexOf(fn); if (i < 0) return; F.subs.splice(i, 1); if (--F.refs <= 0) F.killT = setTimeout(function () { if (F.refs <= 0) F.stop(); }, 20000); } };
  };
  function both(fn, sym, args) { var L = legs(sym); if (!L) return Promise.reject(new Error('sym')); return Promise.all([fn.apply(P, [L.a].concat(args)), fn.apply(P, [L.b].concat(args))]).then(function (r) { return X.combine(r[0], r[1], L.op); }); }
  P.history = function (sym, tfId, s, e) { return RRE.test(String(sym || '')) ? both(P.history, sym, [tfId, s, e]) : hist0(sym, tfId, s, e); };
  P.firstBars = function (sym, tfId) { return RRE.test(String(sym || '')) ? both(P.history, sym, [tfId, 0, Date.now()]).then(function (b) { return b.slice(0, 1000); }) : first0(sym, tfId); };
  P.tickers.watch = function (syms) { watch0((syms || []).filter(function (s) { return !RRE.test(s); })); };

  /* the dialog: two symbols and the operation */
  function ratioDialog() {
    var a0 = A.active().cfg.sym, L0 = legs(a0), M = null, pick = { a: L0 ? L0.a : a0, b: L0 ? L0.b : (a0 === 'ETH' ? 'BTC' : 'ETH') }, op = L0 ? L0.op : '/';
    var box = h('<div class="pm-xr"><p class="pm-note"></p><div class="pm-xrg"><div class="pm-xrf" data-k="a"><label></label><input class="pm-in" type="search" autocomplete="off" spellcheck="false" dir="ltr"><div class="pm-xrl" role="listbox"></div></div>' +
      '<div class="pm-xrop" role="group"><button type="button" class="pm-chip" data-op="/">÷</button><button type="button" class="pm-chip" data-op="-">−</button></div>' +
      '<div class="pm-xrf" data-k="b"><label></label><input class="pm-in" type="search" autocomplete="off" spellcheck="false" dir="ltr"><div class="pm-xrl" role="listbox"></div></div></div>' +
      '<div class="pm-xrp"></div><div class="pm-row"><button type="button" class="pm-btn pri" data-go></button></div></div>');
    $('.pm-note', box).textContent = T('xt_rNote'); $('[data-go]', box).textContent = T('xt_rGo');
    $('[data-k=a] label', box).textContent = T('xt_rA'); $('[data-k=b] label', box).textContent = T('xt_rB');
    function names(x) { var I = inst0(x); return I && I.name ? [I.name.fa, I.name.ckb, I.name.ar, I.name.en].join(' ').toLowerCase() : ''; }
    function all() { return !M ? [] : [].concat(M.usdt || [], M.perp || [], M.dom || [], M.gm || [], M.fx2 || [], M.ir || []); }
    function paint() {
      $$('[data-op]', box).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-op') === op); });
      var s = P.ratioSym(pick.a, pick.b, op), pv = $('.pm-xrp', box);
      pv.textContent = s ? P.pair(s) : T('xt_rBad'); pv.classList.toggle('bad', !s); $('[data-go]', box).disabled = !s;
    }
    $$('.pm-xrf', box).forEach(function (f) {
      var k = f.getAttribute('data-k'), inp = $('input', f), list = $('.pm-xrl', f);
      inp.value = sh(pick[k]);
      function draw() {
        var raw = inp.value.trim(), s = raw.toUpperCase().replace(/[^A-Z0-9]/g, ''), low = raw.toLowerCase();
        var r = all().filter(function (x) { return (s && x.indexOf(s) >= 0) || (low && names(x).indexOf(low) >= 0) || (low && pair0(x).toLowerCase().indexOf(low) >= 0); });
        r.sort(function (p, q) { return (p === s ? 0 : p.indexOf(s) === 0 ? 1 : 2) - (q === s ? 0 : q.indexOf(s) === 0 ? 1 : 2); });
        list.textContent = '';
        r.slice(0, 8).forEach(function (x) {
          var b = el('button', 'pm-ssi'); b.type = 'button'; b.setAttribute('role', 'option');
          var im = el('img'); im.src = P.logo(x); im.alt = ''; im.width = 20; im.height = 20; im.loading = 'lazy'; b.appendChild(im); b.appendChild(el('b', null, pair0(x)));
          b.onclick = function () { pick[k] = x; inp.value = sh(x); list.textContent = ''; paint(); };
          list.appendChild(b);
        });
      }
      inp.oninput = draw; inp.onfocus = function () { inp.select(); };
    });
    $$('[data-op]', box).forEach(function (b) { b.onclick = function () { op = b.getAttribute('data-op'); paint(); }; });
    $('[data-go]', box).onclick = function () { var s = P.ratioSym(pick.a, pick.b, op); if (!s) return; A.closeModal(); A.applySym(s); };
    A.modal(T('xt_ratio'), box, { nofocus: true });
    (P.markets ? P.markets() : Promise.resolve({})).then(function (m) { M = m; }, function () { M = {}; });
    paint();
  }

  /* ================================================================ small canvas charts */
  function css(n, dflt) { try { return getComputedStyle($('#pro') || d.body).getPropertyValue(n).trim() || dflt; } catch (e) { return dflt; } }
  /* pts [{t, v}], kind 'line' | 'bars'; base: the value bars grow from and the line is compared with (0 or 1) */
  function plot(cv, pts, kind, base, fmt) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 110;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var mute = css('--mute', '#8b8b85'), up = '#22c55e', dn = '#ef4444';
    g.font = '10.5px "Space Grotesk",sans-serif'; g.textBaseline = 'middle';
    if (!pts.length) { g.fillStyle = mute; g.textAlign = 'center'; g.fillText('—', W / 2, H / 2); return; }
    var mn = Infinity, mx = -Infinity; pts.forEach(function (p) { if (p.v < mn) mn = p.v; if (p.v > mx) mx = p.v; });
    if (base != null) { mn = Math.min(mn, base); mx = Math.max(mx, base); }
    if (mx === mn) { mx += Math.abs(mx) * 0.01 || 1; mn -= Math.abs(mn) * 0.01 || 1; }
    var padR = 58, top = 8, bot = 16, w = W - padR - 4, hh = H - top - bot;
    function X0(i) { return 2 + (pts.length === 1 ? w / 2 : i / (pts.length - 1) * w); }
    function Y(v) { return top + (mx - v) / (mx - mn) * hh; }
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    [mx, (mx + mn) / 2, mn].forEach(function (v) { g.beginPath(); g.moveTo(2, Math.round(Y(v)) + 0.5); g.lineTo(2 + w, Math.round(Y(v)) + 0.5); g.stroke(); g.fillStyle = mute; g.textAlign = 'left'; g.fillText(fmt(v), 8 + w, Y(v)); });
    if (base != null) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(2, Math.round(Y(base)) + 0.5); g.lineTo(2 + w, Math.round(Y(base)) + 0.5); g.stroke(); g.setLineDash([]); }
    if (kind === 'bars') {
      var bw = Math.max(1, w / pts.length - 1);
      pts.forEach(function (p, i) { var y0 = Y(base == null ? mn : base), y1 = Y(p.v); g.fillStyle = p.v >= (base == null ? mn : base) ? up : dn; g.fillRect(X0(i) - bw / 2, Math.min(y0, y1), bw, Math.max(1, Math.abs(y1 - y0))); });
    } else {
      g.strokeStyle = css('--acc', '#f0b90b'); g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(X0(i), Y(p.v)); else g.moveTo(X0(i), Y(p.v)); }); g.stroke();
    }
    g.fillStyle = mute; g.textAlign = 'left'; g.fillText(iso(pts[0].t, 1), 2, H - 7);
    g.textAlign = 'right'; g.fillText(iso(pts[pts.length - 1].t, 1), 2 + w, H - 7);
  }

  /* ================================================================ 1. derivatives desk */
  var FAPI = 'https://fapi.binance.com/fapi/v1/', FDAT = 'https://fapi.binance.com/futures/data/', PERIODS = ['5m', '15m', '1h', '4h', '1d'], DPER = '1h';
  function futBase(sym) {
    var I = P.inst(sym); if (!I) return null;
    if (I.kind === 'ratio') I = P.inst(I.base) || {};
    var b = I.kind === 'perp' || I.kind === 'usdt' || I.kind === 'irt' || I.kind === 'fiat' || I.kind === 'fut' ? I.base : null;
    return b && /^[A-Z0-9]{1,12}$/.test(b) && b !== 'USDT' ? b : null;
  }
  function fj(url) { return P.ifUp('binancef', function () { return P.getJSON(url, 12000); }); }
  function num(v) { v = +v; return isFinite(v) ? v : null; }
  function deriv() {
    var base = futBase(A.active().cfg.sym), timer = null, dead = false;
    var box = h('<div class="pm-xd"><div class="pm-xdh"><b class="pm-xds"></b><div class="pm-idt pm-xdp"></div></div><div class="pm-xdc"></div><div class="pm-xdg"></div><p class="pm-note"></p></div>');
    $('.pm-note', box).textContent = T('xt_dNote');
    var m = A.modal(T('xt_deriv'), box, { wide: 1, nofocus: true, onclose: function () { dead = true; clearInterval(timer); } });
    if (m) $('.pm-mbox', m).classList.add('pm-xwide');
    var cards = $('.pm-xdc', box), grid = $('.pm-xdg', box);
    if (!base) { cards.appendChild(el('div', 'pm-enote', T('xt_dNoSym'))); return; }
    var sym = base + 'USDT'; $('.pm-xds', box).textContent = sym + '.P';
    PERIODS.forEach(function (p) { var b = el('button', 'pm-chip' + (p === DPER ? ' on' : ''), A.tfLabel ? A.tfLabel(p) : p); b.type = 'button'; b.onclick = function () { DPER = p; $$('.pm-chip', $('.pm-xdp', box)).forEach(function (x) { x.classList.toggle('on', x === b); }); hist(); }; $('.pm-xdp', box).appendChild(b); });
    var CH = [['fund', 'xt_dFund', 'bars', 0, function (v) { return v.toFixed(4) + '%'; }], ['oi', 'xt_dOi', 'line', null, function (v) { return '$' + P.fmtV(v); }],
      ['ls', 'xt_dLs', 'line', 1, function (v) { return v.toFixed(2); }], ['top', 'xt_dTop', 'line', 1, function (v) { return v.toFixed(2); }], ['tk', 'xt_dTaker', 'bars', 1, function (v) { return v.toFixed(2); }]], cvs = {};
    CH.forEach(function (c) { var f = el('figure', 'pm-xdf'); f.appendChild(el('figcaption', null, T(c[1]))); var cv = el('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', T(c[1])); f.appendChild(cv); grid.appendChild(f); cvs[c[0]] = cv; });
    function draw(k, pts) { var c = CH.filter(function (x) { return x[0] === k; })[0]; plot(cvs[k], pts, c[2], c[3], c[4]); }
    var S = {};
    function card(label, val, sub, cls) { var c = el('div', 'pm-xc'); c.appendChild(el('small', null, label)); c.appendChild(el('b', cls || null, val)); if (sub) c.appendChild(el('i', null, sub)); return c; }
    function paintCards() {
      cards.textContent = '';
      if (S.err && !S.p) { cards.appendChild(el('div', 'pm-enote', T('xt_dDown'))); return; }
      var p = S.p || {}, fr = num(p.lastFundingRate), mk = num(p.markPrice), ix = num(p.indexPrice), per = S.fint || 8, nx = +p.nextFundingTime || 0;
      var left = nx ? Math.max(0, Math.floor((nx - Date.now()) / 1000)) : null;
      cards.appendChild(card(T('xt_dMark'), mk != null ? P.fmt(mk, P.prec(mk)) : '—', ix != null ? T('xt_dIndex') + ' ' + P.fmt(ix, P.prec(ix)) : ''));
      cards.appendChild(card(T('xt_dBasis'), mk != null && ix ? sgn((mk / ix - 1) * 100, 3) : '—', '', mk != null && ix ? (mk >= ix ? 'up' : 'dn') : ''));
      cards.appendChild(card(T('xt_dFundNow'), fr != null ? sgn(fr * 100, 4) : '—', fr != null ? T('xt_dYear') + ' ' + sgn(fr * 100 * (24 / per) * 365, 1) + ' · ' + T('xt_dEvery', { h: per }) : '', fr != null ? (fr >= 0 ? 'up' : 'dn') : ''));
      cards.appendChild(card(T('xt_dNext'), left != null ? Math.floor(left / 3600) + ':' + ('0' + Math.floor(left % 3600 / 60)).slice(-2) + ':' + ('0' + left % 60).slice(-2) : '—', ''));
      var oi = num((S.oi || {}).openInterest), oh = S.oih || [], d24 = null;
      if (oh.length > 1) { var t0 = oh[oh.length - 1].t - 86400, ref = null; oh.forEach(function (x) { if (x.t <= t0) ref = x; }); if (ref && ref.v > 0) d24 = (oh[oh.length - 1].v / ref.v - 1) * 100; }
      cards.appendChild(card(T('xt_dOiNow'), oi != null && mk != null ? '$' + P.fmtV(oi * mk) : '—', (oi != null ? P.fmtV(oi) + ' ' + base : '') + (d24 != null ? ' · 24h ' + sgn(d24) : ''), d24 != null ? (d24 >= 0 ? 'up' : 'dn') : ''));
      [['ls', 'xt_dLsNow'], ['top', 'xt_dTopNow'], ['tk', 'xt_dTkNow']].forEach(function (q) {
        var a = S[q[0]] || [], L = a[a.length - 1];
        cards.appendChild(card(T(q[1]), L ? L.v.toFixed(2) : '—', L && L.l != null ? T('xt_dLong') + ' ' + (L.l * 100).toFixed(1) + '% · ' + T('xt_dShort') + ' ' + (L.s * 100).toFixed(1) + '%' : '', L ? (L.v >= 1 ? 'up' : 'dn') : ''));
      });
    }
    function live() {
      if (dead || d.hidden) return;
      Promise.all([fj(FAPI + 'premiumIndex?symbol=' + sym), fj(FAPI + 'openInterest?symbol=' + sym).catch(function () { return null; })]).then(function (r) {
        if (dead) return; S.p = r[0] && r[0].symbol === sym ? r[0] : null; S.oi = r[1]; S.err = !S.p; paintCards();
      }, function () { if (dead) return; S.err = true; paintCards(); });
    }
    function rows(a, f) { return (Array.isArray(a) ? a : []).map(f).filter(function (x) { return x && x.t > 0 && x.v != null && isFinite(x.v); }).sort(function (x, y) { return x.t - y.t; }); }
    function hist() {
      var q = '?symbol=' + sym + '&period=' + DPER + '&limit=200', run = (hist.run = (hist.run || 0) + 1);
      function ok() { return !dead && run === hist.run; }
      fj(FAPI + 'fundingRate?symbol=' + sym + '&limit=200').then(function (a) {
        if (!ok()) return; var r = rows(a, function (x) { return { t: Math.floor(+x.fundingTime / 1000), v: num(x.fundingRate) * 100 }; });
        if (r.length > 2) { var g = (r[r.length - 1].t - r[r.length - 2].t) / 3600; S.fint = g > 0.9 && g <= 24 ? Math.round(g) : 8; }
        draw('fund', r); paintCards();
      }, function () { if (ok()) draw('fund', []); });
      fj(FDAT + 'openInterestHist' + q).then(function (a) { if (!ok()) return; S.oih = rows(a, function (x) { return { t: Math.floor(+x.timestamp / 1000), v: num(x.sumOpenInterestValue) }; }); draw('oi', S.oih); paintCards(); }, function () { if (ok()) draw('oi', []); });
      [['ls', 'globalLongShortAccountRatio', 'longShortRatio', 'longAccount', 'shortAccount'], ['top', 'topLongShortPositionRatio', 'longShortRatio', 'longAccount', 'shortAccount'], ['tk', 'takerlongshortRatio', 'buySellRatio', null, null]].forEach(function (c) {
        fj(FDAT + c[1] + q).then(function (a) {
          if (!ok()) return; S[c[0]] = rows(a, function (x) { return { t: Math.floor(+x.timestamp / 1000), v: num(x[c[2]]), l: c[3] ? num(x[c[3]]) : null, s: c[4] ? num(x[c[4]]) : null }; });
          draw(c[0], S[c[0]]); paintCards();
        }, function () { if (ok()) draw(c[0], []); });
      });
    }
    paintCards(); live(); hist(); timer = setInterval(live, P.saver ? 60000 : 15000);
  }

  /* ================================================================ 2. market cap (the coins as tiles) */
  var SEC = ['btc', 'l1', 'l2', 'defi', 'ai', 'meme', 'rwa', 'exch', 'infra', 'game', 'privacy', 'stable', 'other'], HS = { tf: 5, size: 'mc', sec: 'all', stable: 0 };
  function heatColor(v, span) {
    var a = Math.max(-1, Math.min(1, v / span)), k = Math.abs(a);
    var c = a >= 0 ? [22, 163, 74] : [220, 38, 38], b = [38, 38, 42];
    return 'rgb(' + c.map(function (x, i) { return Math.round(b[i] + (x - b[i]) * (0.25 + 0.75 * k)); }).join(',') + ')';
  }
  function heat() {
    var box = h('<div class="pm-xh"><div class="pm-xhb"><div class="pm-idt" data-g="tf"></div><div class="pm-idt" data-g="size"></div><select class="pm-in" data-g="sec"></select><label class="pm-sc"><input type="checkbox" data-g="st"> <span></span></label></div><div class="pm-xhm" role="list"></div><div class="pm-xht" hidden></div><p class="pm-note"></p></div>');
    var map = $('.pm-xhm', box), tip = $('.pm-xht', box), note = $('.pm-note', box), J = null, ro = null, R = [], cur = -1, ptr = '', mx = 0, my = 0, raf = 0;
    var frame = el('i', 'pm-xhf'), pop = el('div', 'pm-xhp'); pop.style.visibility = 'hidden'; pop.setAttribute('aria-hidden', 'true'); pop.dir = A.RTL() ? 'rtl' : 'ltr';
    $('label span', box).textContent = T('xt_hStable'); $('[data-g=st]', box).checked = !!HS.stable;
    var m = A.modal(T('xt_heat'), box, { wide: 1, nofocus: true, onclose: function () { if (ro) ro.disconnect(); if (raf) cancelAnimationFrame(raf); } });
    $('.pm-mbox', m).classList.add('pm-xwide'); m.classList.add('pm-xhw'); m.appendChild(pop);
    var sel = $('[data-g=sec]', box); [['all', T('cat_all')]].concat(SEC.map(function (s) { return [s, T('xt_sec_' + s)]; })).forEach(function (o) { var op = new Option(o[1], o[0]); if (o[0] === HS.sec) op.selected = true; sel.appendChild(op); });
    sel.onchange = function () { HS.sec = sel.value; draw(); };
    $('[data-g=st]', box).onchange = function () { HS.stable = this.checked ? 1 : 0; draw(); };
    [['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { var b = el('button', 'pm-chip' + (HS.size === o[0] ? ' on' : ''), T(o[1])); b.type = 'button'; b.onclick = function () { HS.size = o[0]; $$('.pm-chip', $('[data-g=size]', box)).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; $('[data-g=size]', box).appendChild(b); });
    function chips() {
      var g = $('[data-g=tf]', box); g.textContent = '';
      (J.tf || []).forEach(function (tf, i) { var b = el('button', 'pm-chip' + (HS.tf === i ? ' on' : ''), String(tf)); b.type = 'button'; b.dir = 'ltr'; b.onclick = function () { HS.tf = i; chips(); draw(); }; g.appendChild(b); });
    }
    function draw() {
      if (!J) return;
      var W = map.clientWidth, H = map.clientHeight; map.textContent = ''; tip.hidden = true; R = []; off();
      var rows = (J.c || []).filter(function (c) { return c && typeof c.s === 'string' && /^[A-Za-z0-9.$_-]{1,14}$/.test(c.s) && typeof c[HS.size] === 'number' && c[HS.size] > 0 && Array.isArray(c.ch) && typeof c.ch[HS.tf] === 'number' && isFinite(c.ch[HS.tf]) && (HS.sec === 'all' ? (HS.stable || c.sec !== 'stable') : c.sec === HS.sec); });
      rows.sort(function (a, b) { return b[HS.size] - a[HS.size]; });
      if (!rows.length) { map.appendChild(el('div', 'pm-enote', T('noMatch'))); return; }
      var abs = rows.map(function (c) { return Math.abs(c.ch[HS.tf]); }).sort(function (a, b) { return a - b; }), span = Math.max(1, abs[Math.floor(abs.length * 0.9)] || 1);
      X.treemap(rows.map(function (c) { return { v: c[HS.size] }; }), W, H).forEach(function (r, k) {
        var c = rows[r.i], v = c.ch[HS.tf], t = el('button', 'pm-xt'); t.type = 'button'; t.setAttribute('role', 'listitem');
        t.style.cssText = 'left:' + r.x.toFixed(1) + 'px;top:' + r.y.toFixed(1) + 'px;width:' + Math.max(0, r.w - 1).toFixed(1) + 'px;height:' + Math.max(0, r.h - 1).toFixed(1) + 'px;background:' + heatColor(v, span);
        var big = Math.min(r.w, r.h * 1.6);
        if (r.w > 34 && r.h > 18) { var s = el('b', null, c.s.toUpperCase()); s.style.fontSize = Math.max(9, Math.min(26, big / 4.2)).toFixed(1) + 'px'; t.appendChild(s); }
        if (r.w > 44 && r.h > 34) { var p = el('span', null, sgn(v)); p.style.fontSize = Math.max(9, Math.min(15, big / 7)).toFixed(1) + 'px'; t.appendChild(p); }
        t.setAttribute('aria-label', c.s.toUpperCase() + ' ' + sgn(v));
        var S = c.s.toUpperCase();
        t._k = k; R.push({ c: c, v: v, r: r, t: t, W: W, H: H, open: !!(c.bn && /^[A-Z0-9]{1,12}$/.test(S) && (!P.hasLogo || P.hasLogo(S))) });
        map.appendChild(t);
      });
      map.appendChild(frame);
      note.textContent = T('xt_hNote', { n: rows.length, t: J.t && isFinite(Date.parse(J.t)) ? '\u2066' + iso(Date.parse(J.t) / 1000, 1) + ' UTC\u2069' : '—' });
    }
    /* the coin under the pointer: a frame on its tile, a box beside the pointer, and the line under the map. A number and
       its unit are one left-to-right piece (bdi), so they stay whole inside a right-to-left sentence */
    function num(txt, cls) { var b = el('bdi', cls, txt); b.dir = 'ltr'; return b; }
    function money(v) { return v > 0 ? '$' + P.fmtV(+v) : '—'; }
    function price(c) { return c.p > 0 ? '$' + P.fmt(+c.p, P.prec(+c.p)) : '—'; }
    /* the line and the box are made once and only their words change afterwards: a slow laptop has little to do at each move */
    function say(n, txt) { if (n.textContent !== txt) { if (n.firstChild) n.firstChild.data = txt; else n.textContent = txt; } }
    function tone(n, v) { var k = v >= 0 ? 'up' : 'dn'; if (n.className !== k) n.className = k; }
    var LN = {}, BX = {};
    (function () {
      var q, hd = el('div', 'pm-xhp1'), ch = el('div', 'pm-xhp2'), dl = el('dl');
      tip.appendChild(el('b')).appendChild(LN.n = num('')); tip.appendChild(LN.ch = num('')); tip.appendChild(LN.p = num(''));
      [['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { q = el('span', null, T(o[1]) + ' '); q.appendChild(LN[o[0]] = num('')); tip.appendChild(q); });
      tip.appendChild(LN.sec = el('span'));
      hd.appendChild(BX.s = num('', 'pm-xhps')); hd.appendChild(BX.n = num('', 'pm-xhpn')); ch.appendChild(BX.ch = num('')); ch.appendChild(BX.tf = num('', 'pm-xhpt'));
      [['p', 'value'], ['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { dl.appendChild(el('dt', null, T(o[1]))); dl.appendChild(el('dd')).appendChild(BX[o[0]] = num('')); });
      BX.go = el('small', null, T('xt_rGo') + ' ›'); [hd, ch, dl, BX.go].forEach(function (n) { pop.appendChild(n); });
    })();
    function off() { cur = -1; pop.style.visibility = 'hidden'; frame.style.visibility = 'hidden'; }
    function pick(k) {
      if (k === cur) return; var q = R[k]; if (!q) { off(); return; } cur = k;
      var c = q.c, S = c.s.toUpperCase(), name = c.n ? String(c.n).slice(0, 60) : '', p = price(c), mc = money(c.mc), vol = money(c.v), ch = sgn(q.v);
      if (tip.hidden) tip.hidden = false;
      say(LN.n, (name ? name + ' · ' : '') + S); say(LN.ch, ch); tone(LN.ch, q.v); say(LN.p, p); say(LN.mc, mc); say(LN.v, vol); say(LN.sec, SEC.indexOf(c.sec) >= 0 ? T('xt_sec_' + c.sec) : '');
      say(BX.s, S); say(BX.n, name.toUpperCase() !== S ? name : ''); say(BX.ch, ch); tone(BX.ch, q.v); say(BX.tf, String((J.tf || [])[HS.tf] || '')); say(BX.p, p); say(BX.mc, mc); say(BX.v, vol);
      var g = ptr === 'touch' && q.open ? '' : 'none'; if (BX.go.style.display !== g) BX.go.style.display = g;
      /* the frame stays whole on the smallest tile and at the edge of the map */
      var x = Math.max(0, q.r.x - 3), y = Math.max(0, q.r.y - 3), z = frame.style;
      z.visibility = 'visible'; z.left = x + 'px'; z.top = y + 'px'; z.width = Math.min(q.W, q.r.x + q.r.w + 2) - x + 'px'; z.height = Math.min(q.H, q.r.y + q.r.h + 2) - y + 'px';
      pop.style.visibility = 'visible'; pop._w = pop.offsetWidth; pop._h = pop.offsetHeight;
    }
    function place() {                                                   /* beside the pointer, always inside the window */
      raf = 0; if (cur < 0) return;
      var o = m.getBoundingClientRect(), w = $('.pm-mbox', m).getBoundingClientRect(), g = ptr === 'touch' ? 22 : 16, x = mx + g, y = my + g;
      if (x + pop._w > w.right - 8) x = mx - g - pop._w;
      if (ptr === 'touch') { x = mx - pop._w / 2; y = my - g - pop._h; if (y < w.top + 8) y = my + g; } else if (y + pop._h > w.bottom - 8) y = my - g - pop._h;
      x = Math.max(w.left + 8, Math.min(w.right - 8 - pop._w, x)); y = Math.max(w.top + 8, Math.min(w.bottom - 8 - pop._h, y));
      pop.style.transform = 'translate3d(' + Math.round(x - o.left) + 'px,' + Math.round(y - o.top) + 'px,0)';
    }
    function tile(e) { var t = e.target.closest ? e.target.closest('.pm-xt') : null; return t && map.contains(t) ? t : null; }
    function bare(e) { return e.target === map || e.target === box || e.target === box.parentNode; }
    function nearest(e) {                                                 /* a finger between two tiles, or just beside the map */
      var o = map.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top, best = null, far = 12;
      R.forEach(function (q) { var a = Math.hypot(Math.max(q.r.x - x, 0, x - q.r.x - q.r.w), Math.max(q.r.y - y, 0, y - q.r.y - q.r.h)); if (a < far) { far = a; best = q.t; } });
      return best;
    }
    function go(k) { var q = R[k]; if (q && q.open) { A.closeModal(); A.applySym(q.c.s.toUpperCase()); } }
    function over(e) { if (e.pointerType === 'touch') return; ptr = 'mouse'; mx = e.clientX; my = e.clientY; var t = tile(e); if (t) pick(t._k); if (!raf) raf = requestAnimationFrame(place); }
    map.addEventListener('pointermove', over); map.addEventListener('pointerover', over);
    map.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') off(); });
    m.addEventListener('pointerdown', function (e) { ptr = e.pointerType === 'touch' ? 'touch' : 'mouse'; if (ptr === 'touch' && !bare(e) && !map.contains(e.target)) off(); }, true);
    m.addEventListener('keydown', function () { ptr = 'key'; }, true);
    m.addEventListener('scroll', function () { if (ptr === 'touch') off(); }, true);
    map.addEventListener('focusin', function (e) {
      var t = tile(e); if (!t || ptr === 'mouse' || ptr === 'touch') return;
      var b = t.getBoundingClientRect(); mx = b.left + b.width / 2; my = b.top + b.height / 2; pick(t._k); place();
    });
    map.addEventListener('focusout', function () { if (ptr === 'key') off(); });
    m.addEventListener('click', function (e) {
      var t = tile(e) || (ptr === 'touch' && bare(e) ? nearest(e) : null); if (!t) { if (ptr === 'touch') off(); return; }
      if (ptr === 'touch' && cur !== t._k) { mx = e.clientX; my = e.clientY; pick(t._k); place(); return; }      /* the first tap names the coin, the second opens its chart */
      go(t._k);
    });
    map.appendChild(el('div', 'pm-enote', T('loading')));
    P.getJSON('/data/mm.json?v=' + Math.floor(Date.now() / 3e5), 20000).then(function (j) {
      if (!j || !Array.isArray(j.c)) throw new Error('bad'); J = j; if (!(HS.tf < (j.tf || []).length)) HS.tf = Math.max(0, (j.tf || []).indexOf('1d'));
      chips(); draw();
      if (window.ResizeObserver) { ro = new ResizeObserver(function () { clearTimeout(ro.t); ro.t = setTimeout(draw, 120); }); ro.observe(map); }
    }, function () { map.textContent = ''; map.appendChild(el('div', 'pm-enote', T('xt_hDown'))); });
  }

  /* ================================================================ 4. seasonality */
  function dailyBars(sym) {
    var I = P.inst(sym) || {}, now = Date.now();
    var st = (I.kind === 'usdt' || I.kind === 'perp') && P.storeRows ? P.storeRows(sym, '1d', 100000, null).then(function (S) { if (!S.rows.length) throw new Error('empty'); return S.rows; }) : Promise.reject(new Error('no store'));
    return st.catch(function () { return P.history(sym, '1d', I.kind === 'usdt' || I.kind === 'perp' ? now - 7900 * 86400e3 : 0, now); });
  }
  function season() {
    var sym = A.active().cfg.sym, box = h('<div class="pm-xs"><div class="pm-xsh"><b></b><span></span></div><div class="pm-tw"><table class="pm-tbl pm-xst"></table></div><h4 class="pm-h4"></h4><div class="pm-xsw"></div><p class="pm-note"></p></div>');
    $('.pm-xsh b', box).textContent = P.pair(sym); $('.pm-h4', box).textContent = T('xt_sWeek'); $('.pm-note', box).textContent = T('xt_sNote');
    var m = A.modal(T('xt_season'), box, { wide: 1, nofocus: true }); if (m) $('.pm-mbox', m).classList.add('pm-xwide');
    var tb = $('.pm-xst', box), wk = $('.pm-xsw', box), info = $('.pm-xsh span', box);
    info.textContent = T('loading');
    var MON = [], DAY = [], loc = lang() === 'ckb' ? 'ckb' : lang();
    for (var i = 0; i < 12; i++) { try { MON.push(new Date(Date.UTC(2024, i, 15)).toLocaleDateString(loc === 'fa' ? 'en' : loc, { month: 'short', timeZone: 'UTC' })); } catch (e) { MON.push(String(i + 1)); } }
    for (i = 0; i < 7; i++) { try { DAY.push(new Date(Date.UTC(2024, 0, 7 + i)).toLocaleDateString(loc, { weekday: 'long', timeZone: 'UTC' })); } catch (e) { DAY.push(String(i)); } }
    function cell(v, span, tag) { var c = el(tag || 'td', 'pm-num', v == null ? '' : sgn(v, 1)); c.dir = 'ltr'; if (v != null) c.style.background = heatColor(v, span); return c; }
    dailyBars(sym).then(function (bars) {
      bars = (bars || []).filter(function (b) { return b && b.t > 0 && b.c > 0; });
      if (bars.length < 60) { info.textContent = T('xt_sShort'); return; }
      var R = X.months(bars, Date.now() / 1000), ys = Object.keys(R.years).map(Number).sort(function (a, b) { return b - a; });
      info.textContent = T('xt_sFrom', { d: iso(bars[0].t), n: bars.length });
      var hd = el('tr'); hd.appendChild(el('th', null, T('xt_sYear'))); MON.forEach(function (mn) { hd.appendChild(el('th', null, mn)); }); var th = el('thead'); th.appendChild(hd); tb.appendChild(th);
      var body = el('tbody');
      [['xt_sAvg', 'avg'], ['xt_sMed', 'med'], ['xt_sWin', 'win']].forEach(function (q) {
        var tr = el('tr', 'pm-xsa'); tr.appendChild(el('th', null, T(q[0])));
        R.stats.forEach(function (s) { var c; if (q[1] === 'win') { c = el('td', 'pm-num', s.n ? s.win.toFixed(0) + '%' : ''); c.dir = 'ltr'; if (s.n) c.style.background = heatColor(s.win - 50, 50); c.title = T('xt_sYears', { n: s.n }); } else c = cell(s.n ? s[q[1]] : null, 20); tr.appendChild(c); });
        body.appendChild(tr);
      });
      ys.forEach(function (y) { var tr = el('tr'); tr.appendChild(el('th', null, String(y))); R.years[y].forEach(function (v) { tr.appendChild(cell(v, 30)); }); body.appendChild(tr); });
      tb.appendChild(body);
      var W = X.weekdays(bars), order = [1, 2, 3, 4, 5, 6, 0];
      order.forEach(function (k) {
        var s = W[k]; if (!s.n) return;
        var c = el('div', 'pm-xc'); c.appendChild(el('small', null, DAY[k])); var b = el('b', s.avg >= 0 ? 'up' : 'dn', sgn(s.avg, 2)); b.dir = 'ltr'; c.appendChild(b);
        c.appendChild(el('i', null, T('xt_sWin') + ' ' + s.win.toFixed(0) + '% · ' + T('xt_sDays', { n: s.n }))); wk.appendChild(c);
      });
    }, function () { info.textContent = T('xt_sDown'); });
  }

  /* ================================================================ the door */
  function door(f) { return function () { if (boot()) f(); }; }
  P.xtools = { deriv: door(deriv), heat: door(heat), ratio: door(ratioDialog), season: door(season) };
  P.xtMenu = function (anchor) {
    if (!boot()) return;
    /* owner 2026-12-14: backtest, portfolio and screener moved here from the top bar; the script editor and alerts too */
    var press = function (id) { return function () { var b = d.getElementById(id); if (b) setTimeout(function () { b.click(); }, 0); }; };
    A.menu(anchor, [{ label: T('testerShort'), icon: 'bt', act: press('pm-bt') }, { label: T('pfShort'), icon: 'wallet', act: press('pm-pf') }, { label: T('screenerBtn'), icon: 'scan', act: press('pm-scr') },
      { label: T('scriptShort'), icon: 'code', act: press('pm-code') }, { label: T('alert'), icon: 'bell', act: press('pm-alert') }, { sep: 1 },
      { label: T('xt_deriv'), icon: 'deriv', act: deriv }, { label: T('xt_heat'), icon: 'grid', act: heat }, { label: T('xt_ratio'), icon: 'ratio', act: ratioDialog }, { label: T('xt_season'), icon: 'cal', act: season },
      /* owner 2026-12-13: the timeframe matrix and the risk centre live in Tools */
      { sep: 1 }, { label: T('mtfTitle'), icon: 'matrix', act: function () { if (P.mtf) P.mtf(); } }, { label: T('rcTitle'), icon: 'shield', act: function () { if (P.riskCentre) P.riskCentre(); } },
      /* owner 2026-12-14: the keyboard shortcuts, each one changeable (keys.js) */
      { sep: 1 }, { label: T('kbMenu'), icon: 'keyb', act: function () { if (P.keysDialog) P.keysDialog(); } }].concat(
        [{ label: ({ fa: 'دفترچه و تخته', ckb: 'دەفتەر و تەختە', ar: 'المفكرة واللوح' })[A.LANG()] || 'Notes and whiteboard', icon: 'pen', act: function () { if (window.ekPad) window.ekPad.open({ key: 1 }); } }], P.lvMenu ? P.lvMenu() : []));
  };
})();
