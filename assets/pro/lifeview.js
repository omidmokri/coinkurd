/* entekhab.net — /market/: «جان روند» (Trend Life) as a chart type. Author: Omid Dabbaghchi Mokri
   The numbers and the picture are life.js; this file feeds it: the chart's own candles, the same market's bigger timeframes
   (one, two or three of them, read through the page's own feeds and only while this type is on the chart), and, zoomed far in,
   the finer candles, borrowed from «تار و پود» (weave.js). Nothing is asked of a server that the page does not already use. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, TL = window.TrendLife; if (!TL) return;
  var LAD = [['1m', 60], ['5m', 300], ['15m', 900], ['1h', 3600], ['4h', 14400], ['1d', 86400], ['1w', 604800]];                 /* a month has too few candles to be measured, so it is not shown */
  var DEF = { size: 4, river: 1, strip: 1, ruler: 1, sparks: 1, big: 1, inside: 1, waves: 0 }, SIZES = [2.5, 4, 7];
  /* what the reader chose; anything unknown falls back to the default */
  function sane(o) { var q = {}; o = o && typeof o === 'object' ? o : {}; Object.keys(DEF).forEach(function (k) { q[k] = k === 'size' ? (SIZES.indexOf(+o.size) >= 0 ? +o.size : 4) : k in o ? (o[k] ? 1 : 0) : DEF[k]; }); return q; }
  var ref = null, kept = null;
  function opts() { var s = P.app && P.app.st ? P.app.st().life : null; if (!kept || s !== ref) { ref = s; kept = sane(s); } return kept; }
  function ladder(sec) { return LAD.filter(function (x) { return x[1] >= sec * 2.9; }).slice(0, P.saver ? 1 : 3); }

  function View(cell) {
    var self = this; this.cell = cell; this._d = null; this.key = ''; this.fkey = ''; this.sig = ''; this.len = {}; this.turn = 0; this.subs = []; this.model = null; this.hover = null;
    this._r = { draw: function (tg, pc) { self.draw(tg, pc); } };
    this.weave = P.WeaveView ? new P.WeaveView(cell) : null;                       /* only its reading of the finer candles is used */
    this._x = function (e) { var i = e && e.point && e.logical != null ? Math.round(e.logical) : null, n = self.model ? self.model.length : 0; if (i != null && (i < 0 || i >= n)) i = null; if (i !== self.hover) { self.hover = i; self.paint(); } };
    try { cell.chart.subscribeCrosshairMove(this._x); } catch (e) { }
  }
  View.prototype.renderer = function () { return this._r; };
  View.prototype.update = function (d) { this._d = d; };
  View.prototype.priceValueBuilder = function (r) { return [r.low, r.high, r.close]; };
  View.prototype.isWhitespace = function (r) { return r.close == null; };
  View.prototype.defaultOptions = function () {
    var self = this;
    return Object.assign({}, (window.LightweightCharts || {}).customSeriesDefaultOptions || {}, { color: '#f7931a', autoscaleInfoProvider: function (base) { var a = base(), o = opts(), n = self.model ? self.model.rows.length + 1 : 1; if (a && o.strip) a.margins = { above: 8, below: 14 + n * 9 }; return a; } });
  };
  View.prototype.off = function () { this.dead = true; this.drop(); if (this.weave) this.weave.off(); try { this.cell.chart.unsubscribeCrosshairMove(this._x); } catch (e) { } };
  View.prototype.drop = function () { this.subs.forEach(function (s) { clearTimeout(s.wait); if (s.sub) s.sub.off(); }); this.subs = []; this.sig = ''; this.len = {}; this.turn = 0; };
  View.prototype.paint = function () { var self = this; if (this.dead || this.raf) return; this.raf = requestAnimationFrame(function () { self.raf = 0; var c = self.cell; if (!self.dead && c._cd && c._cd.req) c._cd.req(); }); };
  /* the model of what the chart shows now, and the feeds of the bigger timeframes. The bigger candles are only read; the running one is always
     put together from the chart's own candles, so a replay never knows more than the candle it stands on */
  View.prototype.sync = function (bars) {
    var c = this.cell, f = c.cfg, o = opts(), sec = c.tfSec(), self = this, more = o.strip || o.big ? 1 : 0, whole = c.feed && c.feed.full ? 1 : 0, key = [f.sym, f.tf, f.ex || '', c.blind ? 1 : 0, o.size, more, whole].join('|');
    if (key !== this.key || !this.model) {
      var feeds = [f.sym, f.tf, f.ex || '', c.blind ? 1 : 0, more].join('|'); this.key = key; this.model = new TL.Model({ size: o.size, warm: whole ? 40 : TL.WARM });   /* a history read from its first day needs no settling: measured from candle 40 on, it is as right as later */
      if (feeds !== this.fkey) {
        this.fkey = feeds; this.drop();
        if (more && !c.blind && P.feed) ladder(sec).forEach(function (x) {
          var s = { id: x[0], sec: x[1], sub: null, wait: 0, no: 0 }; self.subs.push(s);
          try { var I = P.inst ? P.inst(f.sym) : null; s.sub = P.feed(f.sym, x[0], function (what) { if (what === 'reset' || what === 'more') { self.paint(); if (c.legendLast && !self.dead) c.legendLast(); } }, I && I.kind === 'usdt' ? f.ex : null); } catch (e) { s.sub = null; }
        });
      } else this.sig = '';
    }
    var M = this.model, big = this.subs.filter(function (s) { return s.sub && s.sub.feed && s.sub.feed.bars.length > 21; }).map(function (s) { return { id: s.id, sec: s.sec, bars: s.sub.feed.bars }; });
    var sig = big.map(function (g) { var n = g.bars.length, was = self.len[g.id]; if (was == null || n < was || n > was + 1) self.turn++; self.len[g.id] = n; return g.id + g.bars[0].t; }).join('|') + '|' + this.turn;
    if (sig !== this.sig) { this.sig = sig; M.bars = bars; M.setBig(big); M.rows = M.rows.filter(function (R) { return R.rule.m >= 60; }); M.big = M.rows.map(function (R) { return R.g; }); }
    else { M.rows.forEach(function (R) { big.forEach(function (g) { if (g.id === R.id) R.g.bars = g.bars; }); }); M.set(bars); }
    return M;
  };
  /* scrolled back past what a bigger timeframe has: its older candles too, once the scrolling rests */
  View.prototype.older = function (t0) {
    var self = this; if (P.saver || this.cell.replay) return;
    this.subs.forEach(function (s) {
      var F = s.sub && s.sub.feed; if (!F || !F.more || !F.bars.length || F.full || F.busy || s.wait || Date.now() < s.no || F.bars[0].t + 62 * s.sec <= t0) return;
      s.wait = setTimeout(function () { s.wait = 0; if (self.dead) return; var p = F.more(); if (p && p.then) p.then(function (ok) { if (!ok) s.no = Date.now() + 20000; }, function () { s.no = Date.now() + 20000; }); }, 400);
    });
  };
  /* the opened candle shows two things only, the road of the price and the volume at each price; the other marks of «تار و پود» stay with it */
  function bare(L) { if (!L || L.bare) return L; var f = L.period; L.bare = 1; L.period = function (i) { var p = f.call(this, i); if (p) { p.knot = false; p.against = false; p.tear = null; } return p; }; return L; }
  View.prototype.draw = function (target, pc) {
    var d = this._d, self = this, c = this.cell; if (this.dead || !d || !d.bars || !d.bars.length || !d.visibleRange) return;
    var bars = c.disp, B = d.bars, s = d.barSpacing; if (!bars || bars.length !== B.length) return;
    var a = Math.max(0, Math.floor(d.visibleRange.from) - 1), z = Math.min(B.length - 1, Math.ceil(d.visibleRange.to) + 1), M = this.sync(bars), L = P.app ? P.app.look() : {}, o = opts(), v0 = Math.max(0, d.visibleRange.from), x0 = B[v0].x, W = o.inside && s >= 34 ? this.weave : null;
    if (W) { W.sync(bars, true); W.older(bars[a].t, bars[z].t + W.loom.sec); }
    this.older(bars[a].t);
    target.useBitmapCoordinateSpace(function (sc) {
      var r = sc.horizontalPixelRatio, q = sc.verticalPixelRatio;
      TL.draw(sc.context, M, { x: function (i) { return (x0 + (i - v0) * s) * r; }, y: function (p) { return (pc(p) || 0) * q; }, s: s * r, r: r, from: a, to: z, W: sc.bitmapSize.width, H: sc.bitmapSize.height,
        up: L.up, dn: L.dn, ink: L.text, bg: L.bg, font: (c.chart.options().layout || {}).fontFamily || 'system-ui,sans-serif', hover: self.hover, on: o, loom: W ? bare(W.loom) : null, name: function (R, k) { return k ? R.id : c.cfg.tf; } });
    });
  };
  /* how high the timeframe rows stand at the foot of the pane: the event flags are drawn above them */
  View.prototype.foot = function () { return opts().strip && this.model ? (this.model.rows.length + 1) * 9 + 6 : 0; };
  function find(D, t) { var lo = 0, hi = D.length - 1; while (lo <= hi) { var m = (lo + hi) >> 1; if (D[m].t === t) return m; if (D[m].t < t) lo = m + 1; else hi = m - 1; } return -1; }
  View.prototype.find = find;
  /* one candle in numbers and words, as a line of its own under the open, high, low and close */
  View.prototype.line = function (bar) {
    var c = this.cell, D = c.disp, A = P.app; if (c.blind || !bar || !D.length || !A) return ''; var M = this.sync(D), T = A.T, i = find(D, bar.t), q = i < 0 ? null : M.at(i), L = A.look(), e = A.esc, o; if (!q) return '';
    var pal = TL.palette(L.up, L.dn, L.text, L.bg), dot = function (p) { return pal.full[Math.round(p * 100)]; }, dir = '<div class="pm-lf"><div dir="' + (A.RTL() ? 'rtl' : 'ltr') + '">'; if (!q.ok) return dir + '<em>' + e(T('lf_wait')) + '</em></div></div>';
    var k = pal.c[Math.round(q.p * 100)], ink = (k[0] * 299 + k[1] * 587 + k[2] * 114) / 1000 > 143 ? '#0b0d12' : '#fff', pr = function (x) { return '<bdi>' + e(c.fmt(x)) + '</bdi>'; };
    o = dir + '<b style="background:' + dot(q.p) + ';color:' + ink + '">' + Math.round(q.p * 100) + '%</b><em class="t">' + e(T(q.d > 0 ? (q.p >= .5 ? 'lf_up' : 'lf_upw') : q.p >= .5 ? 'lf_dnw' : 'lf_dn')) + '</em><em class="w">' + e(T('lf_odds')).replace('{a}', pr(q.top)).replace('{b}', pr(q.low)) + '</em><em class="s">\u2191' + pr(q.top) + ' \u2193' + pr(q.low) + '</em>';
    q.big.forEach(function (g) { if (g.ok) o += '<em class="g"><i style="background:' + dot(g.p) + '"></i><bdi>' + e(g.id) + ' ' + Math.round(g.p * 100) + '</bdi></em>'; });
    if (i < D.length - 1) { var f = M.after(i); if (f && f.y != null) o += '<em class="n">' + e(T((q.d > 0) === (f.y === 1) ? 'lf_aup' : 'lf_adn', { n: f.k })) + '</em>'; }
    return o + '</div></div>';
  };
  View.prototype.again = function () { this.paint(); var c = this.cell; if (c.legendLast) c.legendLast(); };

  /* ---- «how to read it»: six marks on a small fixed example, then the form's own record on the chart in front of the reader */
  var KEYS = ['body', 'river', 'wick', 'spark', 'strip', 'ruler'];
  function demo(k) {
    var path = [100, 101, 100.4, 101.6, 101, 102.4, 101.8, 103.4, 103, 104.8, 106.4, 105.4, 107.6, 109.2, 108.2, 106.4, 104.6, 105.6, 103.8, 102.2, 100.6, 98.8, 99.8, 98.2], B = [], i, wob = [.5, .9, .35, .7, .45, 1];
    for (i = 0; i < 40; i++) { var q = 98 + (i % 3) * .8; B.push({ t: i, o: q, h: q + 1.6, l: q - 1.2, c: q + (i % 2 ? .6 : -.5), v: 1 }); }
    for (i = 1; i < path.length; i++) { var o = path[i - 1], c = path[i]; B.push({ t: 40 + i, o: o, h: Math.max(o, c) + wob[i % 6] * .9, l: Math.min(o, c) - wob[(i + 2) % 6] * .9, c: c, v: 1 }); }
    var M = new TL.Model({ warm: 0, size: 4 }).set(B), n = M.length, w = { id: '1d', p: [], ok: [], d: [], n: [], ex: [], T: [] }, x = { id: '1w', p: [], ok: [], d: [], n: [], ex: [], T: [] };
    for (i = 0; i < n; i++) { var u = (i - 40) / 23; w.p[i] = k === 'wick' ? .06 : TL.clamp(1.02 - u * 1.05, .04, .96); x.p[i] = TL.clamp(.12 + u * .3, .04, .96); w.ok[i] = x.ok[i] = 1; w.d[i] = x.d[i] = 1; w.n[i] = i === 53 ? 1 : 0; x.n[i] = 0; }
    M.rows = [w, x]; return M;
  }
  P.lifeGuide = function (cell) {
    var A = P.app, T = A.T, look = A.look(), v = cell && cell._wv, M = v && v.model, box = A.h('<div class="pm-wvg"><p class="pm-p"></p><div class="pm-wvk"></div><div class="pm-lfr"></div><p class="pm-enote"></p></div>');
    box.querySelector('.pm-p').textContent = T('lfg_top'); box.querySelector('.pm-enote').textContent = T('lfg_end');
    KEYS.forEach(function (k) { var r = A.h('<div class="pm-wvr"><canvas width="240" height="184" aria-hidden="true"></canvas><div><b></b><span></span></div></div>'); r.querySelector('b').textContent = T('lfg_' + k); r.querySelector('span').textContent = T('lfg_' + k + '_t'); box.querySelector('.pm-wvk').appendChild(r); });
    var s = M && M.length && !cell.blind ? M.audit() : null, R = box.querySelector('.pm-lfr');
    if (s && s.n >= 60) {
      var P0 = TL.palette(look.up, look.dn, look.text, look.bg), pc = function (x) { return (x * 100).toFixed(0) + '%'; };
      R.appendChild(A.h('<b></b>')).textContent = T('lfg_rec') + ' (' + P.pair(cell.cfg.sym) + ' \u00b7 ' + cell.cfg.tf + ')'; var tb = A.h('<table><thead><tr><th></th><th></th><th></th><th></th></tr></thead><tbody></tbody></table>');
      ['lfg_rc', 'lfg_rs', 'lfg_rw', 'lfg_rn'].forEach(function (k, i) { tb.querySelectorAll('th')[i].textContent = T(k); });
      [['lfg_r1', s.strong, 92], ['lfg_r2', s.middle, 72], ['lfg_r3', s.pale, 57]].forEach(function (g) { if (!g[1].n) return; var r = document.createElement('tr'); r.innerHTML = '<td><i></i><i></i><span></span></td><td></td><td></td><td></td>'; r.querySelectorAll('i')[0].style.background = P0.full[g[2]]; r.querySelectorAll('i')[1].style.background = P0.full[100 - g[2]]; r.querySelector('span').textContent = T(g[0]); var d = r.querySelectorAll('td'); d[1].textContent = pc(g[1].said); d[2].textContent = pc(g[1].was); d[3].textContent = g[1].n.toLocaleString('en-US'); tb.querySelector('tbody').appendChild(r); });
      R.appendChild(tb);
    } else R.remove();
    A.modal(T('lf_guide').replace(/…$/, ''), box, { wide: true, nofocus: true });
    Array.prototype.forEach.call(box.querySelectorAll('canvas'), function (cv, n) {
      var k = KEYS[n], D = demo(k), c = cv.getContext('2d'), z = D.length - 1, a, i, hi = -1e9, lo = 1e9, on = { river: k === 'river' || k === 'ruler' ? 1 : 0, strip: k === 'strip' ? 1 : 0, ruler: k === 'ruler' ? 1 : 0, sparks: k === 'spark' ? 1 : 0, big: k === 'wick' || k === 'spark' ? 1 : 0, inside: 0, waves: 0 };
      a = { body: 49, river: 46, wick: 50, spark: 46, strip: 44, ruler: 53 }[k]; z = { body: 61, river: 62, wick: 57, spark: 54, strip: 62, ruler: 57 }[k];
      for (i = a; i <= z; i++) { hi = Math.max(hi, D.bars[i].h); lo = Math.min(lo, D.bars[i].l); } if (k === 'ruler') { var q = D.at(z); hi = Math.max(hi, q.top); lo = Math.min(lo, q.low); }
      var W = 240, H = 184, right = k === 'ruler' ? 112 : k === 'strip' ? 34 : 8, left = k === 'strip' ? 30 : 8, bot = k === 'strip' ? 66 : 18, w = (W - right - left) / (z - a + 1);
      D.length = z + 1; TL.draw(c, D, { x: function (i) { return left + (i - a + .5) * w; }, y: function (p) { return 16 + (hi - p) / (hi - lo) * (H - 16 - bot); }, s: w, r: 2, from: a, to: z, W: W, H: H, up: look.up, dn: look.dn, ink: look.text, bg: look.bg, font: look.fontFamily || 'system-ui,sans-serif', hover: null, on: on, name: function (R, k) { return k ? R.id : '4h'; } });
    });
  };

  /* ---- what it shows and how far it looks: one choice for every chart, kept with the workspace */
  P.lifeSettings = function (cell) {
    var A = P.app, T = A.T, o = Object.assign({}, opts()), f = A.h('<div class="pm-lfs"><div class="pm-lfz"><span></span><div class="pm-seg" role="radiogroup"></div><small></small></div><div class="pm-checks"></div></div>'), seg = f.querySelector('.pm-seg');
    function put() { A.st().life = Object.assign({}, o); A.save(); A.cells().forEach(function (c) { if (c._wv && c._wv.again) c._wv.again(); }); }
    f.querySelector('.pm-lfz span').textContent = T('lfs_size'); f.querySelector('small').textContent = T('lfs_sizeH'); seg.setAttribute('aria-label', T('lfs_size'));
    SIZES.forEach(function (z, i) { var b = A.h('<button type="button" role="radio"></button>'); b.textContent = T(['lfs_s', 'lfs_m', 'lfs_l'][i]); b.onclick = function () { o.size = z; Array.prototype.forEach.call(seg.children, function (e, j) { e.classList.toggle('on', SIZES[j] === o.size); e.setAttribute('aria-checked', String(SIZES[j] === o.size)); }); put(); }; b.classList.toggle('on', o.size === z); b.setAttribute('aria-checked', String(o.size === z)); seg.appendChild(b); });
    ['river', 'strip', 'ruler', 'big', 'sparks', 'inside', 'waves'].forEach(function (k) { var l = A.h('<label><input type="checkbox"><span></span></label>'), i = l.querySelector('input'); l.querySelector('span').textContent = T('lfs_' + k); i.checked = !!o[k]; i.onchange = function () { o[k] = i.checked ? 1 : 0; put(); }; f.querySelector('.pm-checks').appendChild(l); });
    A.modal(T('lf_set').replace(/…$/, ''), f, { nofocus: true });
  };
  P.lifeSane = sane; P.LIFE_SIZES = SIZES; P.LifeView = View;
})();
