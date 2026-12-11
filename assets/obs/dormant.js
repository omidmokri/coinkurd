/* entekhab.net — the Observatory: dormant coins waking up (/charts/dormant/).

   Two charts of the same measure. On the left every day since 2013, so a big day is seen against every other
   day the chain has had; on the right the last few weeks at a readable width. Each bar is one UTC day, cut
   into the four age bands the source itself keeps, oldest on top.

   The unit is a spent output, not a wallet: one person emptying five old outputs counts five. The page says so
   in every language rather than borrowing the friendlier word.

   Data: /data/obs/dormant.json and dormant_now.json, written by scripts/obs_dormant.py from bitview.space
   (Bitcoin Research Kit, open source, reads every block). The day still running is drawn hollow because it is
   not finished; it is never counted in a record or an average. Nothing on this page is estimated, and a figure
   the source did not give is left out rather than filled in. Educational, not financial advice. */
(function () {
  'use strict';
  var OB = window.OB; if (!OB) return;
  var d = document;
  var BANDS = [
    { k: 'b7_10', c: '#8aab93' },
    { k: 'b10_12', c: '#2f4a33' },
    { k: 'b12_15', c: '#e0b23f' },
    { k: 'b15', c: '#d9693f' }
  ];
  var RANGES = ['1y', '4y', 'all'];
  var DAY = 86400000;
  var V = {}, G = {}, S = { range: '4y', zoom: 21 };

  function $(sel, root) { return (root || d).querySelector(sel); }
  function T(k, p) { return OB.tr(OB.lang(), k, p); }
  function esc(s) { return OB.esc ? OB.esc(s) : String(s); }
  function num(v, dp) { return OB.loc(Number(v).toFixed(dp == null ? 0 : dp).replace(/\B(?=(\d{3})+(?!\d))/g, ',')); }

  /* ---------------------------------------------------------------- the data */
  function load() {
    return Promise.all([
      OB.getJSON('/data/obs/dormant.json', 20000),
      OB.getJSON('/data/obs/dormant_now.json', 20000)
    ]).then(function (r) {
      var doc = r[0], now = r[1];
      if (!doc || !doc.cols || !now) throw new Error('no data');
      var t0 = Date.parse(doc.t0 + 'T00:00:00Z');
      var n = 0;
      BANDS.forEach(function (b) { var a = doc.cols[b.k] || []; if (a.length > n) n = a.length; });
      if (!n) throw new Error('empty');
      var rows = [];
      for (var i = 0; i < n; i++) {
        var o = { t: t0 + i * DAY, v: {}, tot: 0 };
        for (var j = 0; j < BANDS.length; j++) {
          var x = (doc.cols[BANDS[j].k] || [])[i];
          x = (typeof x === 'number' && isFinite(x) && x >= 0) ? x : 0;
          o.v[BANDS[j].k] = x; o.tot += x;
        }
        rows.push(o);
      }
      var runT = now.running && now.running.date ? Date.parse(now.running.date + 'T00:00:00Z') : null;
      rows.forEach(function (o) { o.part = runT != null && o.t >= runT; });
      G = { doc: doc, now: now, rows: rows, btc: doc.btc || null };
      return G;
    });
  }

  /* ---------------------------------------------------------------- stacked bars, drawn here */
  function Chart(canvas) { this.cv = canvas; this.ctx = null; this.hit = null; }
  Chart.prototype.size = function () {
    var cv = this.cv, r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(120, Math.round(r.width)); this.H = Math.max(100, Math.round(r.height));
    cv.width = Math.round(this.W * dpr); cv.height = Math.round(this.H * dpr);
    this.ctx = cv.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  Chart.prototype.draw = function (rows, o) {
    o = o || {};
    this.size();
    var ctx = this.ctx, W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);
    if (!rows.length) return;
    var rtl = OB.rtl && OB.rtl();
    var L = rtl ? 14 : 52, R = rtl ? 52 : 14, Tp = o.labels ? 26 : 12, B = 46;
    var pw = Math.max(10, W - L - R), ph = Math.max(10, H - Tp - B);
    var max = 0;
    rows.forEach(function (x) { if (x.tot > max) max = x.tot; });
    if (o.ymax && o.ymax > max) max = o.ymax;
    max = max > 0 ? max * 1.12 : 1;
    var x0 = rtl ? W - L - pw : L;
    var Y = function (v) { return Tp + ph - (v / max) * ph; };
    var bw = pw / rows.length;
    var X = function (i) { return rtl ? x0 + pw - (i + 1) * bw : x0 + i * bw; };

    /* grid and the value axis */
    var step = niceStep(max, 5);
    ctx.font = '10.5px Vazirmatn, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = rtl ? 'left' : 'right';
    for (var g = 0; g <= max; g += step) {
      var gy = Y(g);
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath();
      ctx.moveTo(x0, Math.round(gy) + 0.5); ctx.lineTo(x0 + pw, Math.round(gy) + 0.5); ctx.stroke();
      ctx.fillStyle = '#8f9ac2';
      ctx.fillText(OB.compact ? OB.compact(g) : num(g), rtl ? x0 + pw + 6 : x0 - 6, gy);
    }

    /* the bars: oldest band on top, the unfinished day hollow */
    for (var i = 0; i < rows.length; i++) {
      var rr = rows[i], bx = X(i), bwi = Math.max(1, bw - (bw > 4 ? 1 : 0)), acc = 0;
      for (var j = 0; j < BANDS.length; j++) {
        var v = rr.v[BANDS[j].k]; if (!v) continue;
        var yTop = Y(acc + v), yBot = Y(acc), h = Math.max(0.6, yBot - yTop);
        if (rr.part) { ctx.strokeStyle = BANDS[j].c; ctx.lineWidth = 1; ctx.globalAlpha = 0.9; ctx.strokeRect(bx + 0.5, yTop + 0.5, Math.max(1, bwi - 1), Math.max(1, h - 1)); ctx.globalAlpha = 1; }
        else { ctx.fillStyle = BANDS[j].c; ctx.fillRect(bx, yTop, bwi, h); }
        acc += v;
      }
    }

    /* the mark for the best day before this stretch, so a record is read against something */
    if (o.mark && o.mark > 0 && o.mark < max) {
      var my = Math.round(Y(o.mark)) + 0.5;
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(238,241,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, my); ctx.lineTo(x0 + pw, my); ctx.stroke(); ctx.restore();
      if (o.markLabel) {
        ctx.fillStyle = '#c3ccf2'; ctx.textBaseline = 'bottom';
        ctx.textAlign = rtl ? 'right' : 'left'; ctx.direction = rtl ? 'rtl' : 'ltr';
        ctx.fillText(o.markLabel, rtl ? x0 + pw - 4 : x0 + 4, my - 3);
        ctx.direction = 'ltr';
      }
    }

    /* on the zoomed chart, the biggest days carry their own number */
    if (o.labels) {
      var top = rows.map(function (x, i2) { return { i: i2, v: x.tot }; })
        .sort(function (a, b) { return b.v - a.v; }).slice(0, 4);
      ctx.fillStyle = '#eef1ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      top.forEach(function (p) {
        if (!p.v) return;
        ctx.fillText(num(p.v), X(p.i) + bw / 2, Y(p.v) - 4);
      });
    }

    /* the day axis */
    ctx.fillStyle = '#8f9ac2'; ctx.textBaseline = 'top'; ctx.textAlign = 'center'; ctx.direction = 'ltr';
    var want = Math.max(2, Math.floor(pw / 92)), every = Math.max(1, Math.ceil(rows.length / want));
    for (var k = 0; k < rows.length; k += every) {
      ctx.save(); ctx.translate(X(k) + bw / 2, Tp + ph + 8); ctx.rotate(-Math.PI / 7);
      ctx.textAlign = 'right'; ctx.fillText(OB.fmtDate(rows[k].t), 0, 0); ctx.restore();
    }
    this.hit = { rows: rows, x0: x0, bw: bw, rtl: rtl, pw: pw };
  };
  Chart.prototype.at = function (px) {
    var h = this.hit; if (!h) return null;
    var i = h.rtl ? Math.floor((h.x0 + h.pw - px) / h.bw) : Math.floor((px - h.x0) / h.bw);
    return (i >= 0 && i < h.rows.length) ? h.rows[i] : null;
  };
  function niceStep(span, n) {
    var raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  }

  /* ---------------------------------------------------------------- the page */
  function rangeRows() {
    var rows = G.rows, cut = { '1y': 365, '4y': 1461 }[S.range];
    return cut ? rows.slice(Math.max(0, rows.length - cut)) : rows;
  }
  function zoomRows() { return G.rows.slice(Math.max(0, G.rows.length - S.zoom)); }

  function priorBest(rows) {
    /* the best finished day before the zoomed stretch, which is what a record is being compared with */
    var upto = G.rows.length - rows.length, best = 0;
    for (var i = 0; i < upto; i++) if (!G.rows[i].part && G.rows[i].tot > best) best = G.rows[i].tot;
    return best;
  }

  function legend() {
    return '<div class="dm-leg">' + BANDS.map(function (b) {
      return '<span class="dm-li"><i style="background:' + b.c + '"></i>' + esc(T('dm_' + b.k)) + '</span>';
    }).join('') + '<span class="dm-li dm-part"><i></i>' + esc(T('dm_partial')) + '</span></div>';
  }

  function dstr(iso) {
    var t = Date.parse(iso + 'T00:00:00Z');
    return isFinite(t) ? OB.fmtDate(t) : (iso || '');
  }
  function stats() {
    var now = G.now, c = now.closed || {}, r = now.running || {};
    var mean = now.mean_year, x = (mean && c.total) ? (c.total / mean) : null;
    var cells = [
      [T('dm_s_closed'), num(c.total || 0), dstr(c.date)],
      [T('dm_s_running'), num(r.total || 0), T('dm_s_sofar')],
      [T('dm_s_mean'), mean ? num(mean) : '—', T('dm_s_meanw')],
      [T('dm_s_peak'), num((now.peak || {}).total || 0), dstr((now.peak || {}).date)]
    ];
    if (x) cells.splice(2, 0, [T('dm_s_vs'), OB.loc('×' + x.toFixed(1)), T('dm_s_vsw')]);
    return '<div class="dm-stats">' + cells.map(function (c2) {
      return '<div class="dm-st"><span class="dm-sk">' + esc(c2[0]) + '</span><b>' + esc(c2[1]) +
        '</b><small>' + esc(c2[2]) + '</small></div>';
    }).join('') + '</div>';
  }

  function draw(keep) {
    if (!V.el || !G.rows) return;
    var zr = zoomRows();
    V.full.draw(rangeRows(), { mark: priorBest(zr), markLabel: null });
    V.zoom.draw(zr, { labels: true, mark: priorBest(zr), markLabel: T('dm_prev', { n: num(priorBest(zr)) }) });
    if (!keep) { var st = $('#dm-stats', V.el); if (st) st.innerHTML = stats(); }
  }

  function tip(ev, chart, box) {
    var r = chart.cv.getBoundingClientRect(), row = chart.at(ev.clientX - r.left);
    if (!row) { box.hidden = true; return; }
    var lines = BANDS.filter(function (b) { return row.v[b.k]; }).map(function (b) {
      return '<span><i style="background:' + b.c + '"></i>' + esc(T('dm_' + b.k)) + '</span><b>' + esc(num(row.v[b.k])) + '</b>';
    });
    box.innerHTML = '<div class="dm-tt"><strong>' + esc(OB.fmtDate(row.t)) + (row.part ? ' · ' + esc(T('dm_partial')) : '') +
      '</strong>' + lines.join('') + '<span class="dm-tot">' + esc(T('dm_total')) + '</span><b>' + esc(num(row.tot)) + '</b></div>';
    box.hidden = false;
    var left = ev.clientX - r.left + 14;
    if (left + 190 > r.width) left = ev.clientX - r.left - 200;
    box.style.left = Math.max(2, left) + 'px'; box.style.top = Math.max(2, ev.clientY - r.top - 10) + 'px';
  }

  function csv() {
    var rows = [['date', 'total'].concat(BANDS.map(function (b) { return b.k; })).concat(['partial'])];
    G.rows.forEach(function (o) {
      rows.push([new Date(o.t).toISOString().slice(0, 10), o.tot].concat(BANDS.map(function (b) { return o.v[b.k]; })).concat([o.part ? 1 : 0]));
    });
    OB.ui.csvDownload ? OB.ui.csvDownload(rows, 'entekhab-dormant.csv') : fallbackCsv(rows);
  }
  function fallbackCsv(rows) {
    var blob = new Blob([rows.map(function (r) { return r.join(','); }).join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = d.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'entekhab-dormant.csv';
    d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function mount(el) {
    V.el = el;
    el.innerHTML = '<div class="ob-tools">' +
      '<label class="ob-lbl"><span>' + esc(T('range')) + '</span>' +
      OB.ui.seg('dm-r', RANGES.map(function (r) { return [r, T('cr_' + r)]; }), S.range) + '</label>' +
      OB.ui.acts(true) + '</div>' +
      '<div id="dm-stats"></div>' + legend() +
      '<div class="dm-wrap">' +
      '<div class="dm-pane"><h3>' + esc(T('dm_all')) + '</h3><canvas id="dm-cv1" role="img" aria-label="' + esc(T('dm_aria_all')) + '"></canvas><div class="dm-hud" id="dm-h1" hidden></div></div>' +
      '<div class="dm-pane"><h3>' + esc(T('dm_zoom', { n: OB.loc(S.zoom) })) + '</h3><canvas id="dm-cv2" role="img" aria-label="' + esc(T('dm_aria_zoom')) + '"></canvas><div class="dm-hud" id="dm-h2" hidden></div></div>' +
      '</div><p class="ob-note" id="ob-note"></p>';

    V.full = new Chart($('#dm-cv1', el));
    V.zoom = new Chart($('#dm-cv2', el));
    var h1 = $('#dm-h1', el), h2 = $('#dm-h2', el);
    V.full.cv.addEventListener('mousemove', function (e) { tip(e, V.full, h1); });
    V.full.cv.addEventListener('mouseleave', function () { h1.hidden = true; });
    V.zoom.cv.addEventListener('mousemove', function (e) { tip(e, V.zoom, h2); });
    V.zoom.cv.addEventListener('mouseleave', function () { h2.hidden = true; });

    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.dataset && b.dataset.seg === 'dm-r') { S.range = b.dataset.v; OB.ui.setSeg(el, 'dm-r', S.range); draw(true); }
      else if (b.id === 'ob-csv') csv();
      else if (b.id === 'ob-share') OB.ui.share({ r: S.range });
    });
    V.onResize = function () { draw(true); };
    OB.on('resize', V.onResize);

    var note = $('#ob-note', el);
    if (note) note.textContent = T('dm_note');
    load().then(function () {
      var txt = (G.doc.text || {})[OB.lang()] || (G.doc.text || {}).en;
      if (note && txt && txt.note) note.textContent = txt.note + ' ' + txt.edu;
      draw();
    }, function () {
      el.innerHTML = '<p class="ob-err">' + esc(T('err_file')) + '</p>';
    });
  }

  function unmount() {
    if (V.onResize) OB.off('resize', V.onResize);
    V = {}; G = {};
  }

  OB.views.dormant = { mount: mount, unmount: unmount };
})();
