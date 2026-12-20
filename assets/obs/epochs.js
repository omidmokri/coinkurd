/* entekhab.net — the Observatory: /charts/halving-cycles/ — Bitcoin's halving cycles, one row per cycle, three cuts.
   Author: Omid Dabbaghchi Mokri

   The layout follows the idea of "Bitcoin Cycle Pattern" (objk.dev): cycles stacked newest on top, each row filled by
   its phases — bull, bear, recovery — with the days and the change of each phase written on it. Nothing of that page's
   code or pictures is used; this is the site's own drawing, on the site's own data:
     /data/obs/cycles_btc.json   (scripts/obs_cycles.py: Coin Metrics daily price and realized price since 2010,
                                  Binance daily highs and lows since 2017, the chain tip)
     Binance's public daily candles, for the days the file has not reached yet and for today's live price.
   The cuts are in epochmath.js (OB.EP). One canvas holds every row; a picture (4:5 or 16:9) is the same drawing at
   another size. Time runs left to right in every language, like every chart on the site. */
(function () {
  'use strict';
  var OB = window.OB, T = OB.T, esc = OB.esc, $ = OB.$, d = document, w = window, EP = OB.EP;
  var DAY = 864e5;
  var COL = {
    page: '#0b0f17', gut: '#0e131c', head: '#0b0f17', ink: '#e8edf5', mute: '#7f8a9c', halv: '#f7931a', rp: '#ffd27a', ma: '#9ab8ff',
    rpFill: 'rgba(247,147,26,.42)',
    bg: { bull: '#123d33', rec: '#0f342d', run: '#134236', bear: '#3e1626' },
    area: { bull: 'rgba(56,214,155,.30)', rec: 'rgba(56,214,155,.20)', run: 'rgba(56,214,155,.30)', bear: 'rgba(255,92,120,.26)' },
    line: { bull: '#46e3a3', rec: '#46e3a3', run: '#46e3a3', bear: '#ff7189' },
    big: { bull: '#5ff0b4', rec: '#5ff0b4', run: '#5ff0b4', bear: '#ff8296' },
    band: { bull: '#7fdcb5', rec: '#7fdcb5', run: '#7fdcb5', bear: '#ff9fb0' }
  };
  var DEF = { mode: 'halving', log: true, x: 'fit', days: true, big: true, dots: true, halv: true, today: true, next: true, rp: true, ma: false, years: true };
  var S = (function () {
    var s = OB.store.get('ek_obs_ep', null) || {}, o = JSON.parse(JSON.stringify(DEF));
    Object.keys(o).forEach(function (k) { if (typeof s[k] === typeof o[k]) o[k] = s[k]; });
    var q = new URLSearchParams(location.search), by = (q.get('by') || '').toLowerCase();
    if (by === 'nextbull' || by === 'next') o.mode = 'next'; else if (by === 'halving' || by === 'halvings') o.mode = 'halving'; else if (by === 'bear' || by === 'bearbull') o.mode = 'bear';
    if (q.get('log') === '0') o.log = false; else if (q.get('log') === '1') o.log = true;
    if (q.get('x') === 'days') o.x = 'days';
    return o;
  })();
  var save = OB.debounce(function () { OB.store.set('ek_obs_ep', S); }, 300);
  var V = { el: null, raw: null, live: null, D: null, E: null, rows: null, ma: null, seq: 0, geo: null, poll: 0, liveAt: 0 };

  /* ---------------------------------------------------------------- text helpers */
  var RTL = OB.rtl();
  function fam(bold) { return (bold ? (bold === 2 ? '900 ' : '700 ') : '500 ') + (RTL ? 'Vazirmatn, "Space Grotesk", Tahoma, sans-serif' : '"Space Grotesk", Vazirmatn, Arial, sans-serif'); }
  function L(s) { s = OB.loc(s); return OB.lang() === 'en' ? s : s.replace(/%/g, '٪'); }
  function days(n, est) { return (est ? '≈ ' : '') + T('ep_days', { n: OB.loc(Math.round(n).toLocaleString('en-US')) }); }
  function yearOf(day) { return new Date(V.D.d0 + day * DAY).getUTCFullYear(); }
  function dateOf(day) { return OB.fmtDate(V.D.d0 + day * DAY); }

  /* ---------------------------------------------------------------- data */
  function load(force) {
    var seq = ++V.seq;
    status('…');
    var url = (OB.EP_URL || '/data/obs/cycles_btc.json') + (force ? '?t=' + Date.now() : '');   /* OB.EP_URL: a preview elsewhere */
    OB.getJSON(url, 20000).then(function (raw) {
      if (seq !== V.seq) return;
      if (!raw || !raw.c || raw.c.length < 1000) throw new Error('short');
      V.raw = raw; status('');
      compute(); draw();
      live();
    }, function () {
      if (seq !== V.seq) return;
      status('<span class="ob-err">' + esc(T('ep_err')) + '</span> <button type="button" class="ob-btn" id="ep-retry">' + esc(T('ep_retry')) + '</button>');
    });
  }
  /* Binance's daily candles for the days after the file, and today's live price (a light call, once a minute while seen) */
  function live() {
    if (!V.raw) return;
    var seq = V.seq;
    OB.getJSON('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=30', 12000).then(function (k) {
      if (seq !== V.seq || !Array.isArray(k)) return;
      V.live = k.map(function (r) { return { t: +r[0], h: +r[2], l: +r[3], p: +r[4] }; }).filter(function (x) { return x.p > 0; });
      V.liveAt = Date.now();
      compute(); draw();
    }, function () { chip(); });
  }
  function compute() {
    var raw = V.raw, lv = V.live || [];
    var D = EP.prep(raw, null);
    /* every live day from the file's end on (and the file's own last day, which may still have been moving) */
    lv.forEach(function (x) {
      var i = Math.floor((x.t - D.d0) / DAY);
      if (i < D.last) return;
      while (D.C.length < i) { var p = D.C[D.C.length - 1]; D.C.push(p); D.H.push(p); D.L.push(p); }
      if (i === D.C.length) { D.C.push(x.p); D.H.push(x.h); D.L.push(x.l); }
      else { D.C[i] = x.p; D.H[i] = Math.max(D.H[i], x.h); D.L[i] = Math.min(D.L[i], x.l); }
    });
    D.last = D.C.length - 1;
    V.D = D; V.E = EP.cut(D);
    V.ma = S.ma ? EP.sma(D.C, 200) : null;
    V.rows = EP.rows(D, V.E, S.mode);
    chip();
  }

  /* ---------------------------------------------------------------- geometry */
  function layout(W, Hpx, nRows, pic) {
    var phone = W < 620;
    var gut = phone ? 20 : 26, headH = phone ? 17 : 19;
    var rowH = pic ? (Hpx - nRows * headH) / nRows : Math.round(OB.clamp(((w.innerHeight || 800) - (phone ? 250 : 270)) / nRows - headH, phone ? 104 : 112, phone ? 150 : 176));
    return { W: W, gut: gut, headH: headH, rowH: rowH, x0: gut + 1, x1: W - (phone ? 4 : 8), phone: phone, H: nRows * (headH + rowH) };
  }
  function xmap(r, G, span) {
    var a = r.a, len = S.x === 'days' ? span : (r.b - r.a), pw = G.x1 - G.x0;
    return function (day) { return G.x0 + (day - a) / len * pw; };
  }
  function ymap(r, G, top, bot) {
    var D = V.D, hi = -Infinity, lo = Infinity, e = Math.min(r.b, D.last);
    for (var i = Math.max(0, r.a); i <= e; i++) {
      if (D.H[i] > hi) hi = D.H[i]; if (D.L[i] < lo) lo = D.L[i];
      if (S.rp && D.R[i] != null) { if (D.R[i] > hi) hi = D.R[i]; if (D.R[i] < lo) lo = D.R[i]; }
    }
    if (!(hi > 0) || !(lo > 0)) { hi = 1; lo = .5; }
    if (S.log) {
      var a = Math.log(lo), b = Math.log(hi); if (b - a < 1e-6) b = a + 1;
      return function (p) { return bot - (Math.log(Math.max(p, 1e-9)) - a) / (b - a) * (bot - top); };
    }
    var lo2 = Math.min(lo, 0);
    return function (p) { return bot - (p - lo2) / (hi - lo2) * (bot - top); };
  }

  /* ---------------------------------------------------------------- drawing */
  function txt(ctx, s, x, y, align, color, font, rtl) {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align;
    try { ctx.direction = rtl ? 'rtl' : 'ltr'; } catch (e) { }
    ctx.fillText(s, x, y);
  }
  function halo(ctx, s, x, y, align, color, font) {         /* a number over the chart: a dark edge keeps it readable over any line */
    ctx.font = font; ctx.textAlign = align; try { ctx.direction = 'ltr'; } catch (e) { }
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,9,14,.9)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function dot(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#0b0f17'; ctx.stroke();
  }
  function tag(ctx, words, num, x, y, align, size) {          /* "HALVING 2024" in the strip over a row */
    ctx.save();
    var f1 = '800 ' + (size - 1.5) + 'px ' + fam(1).slice(4), f2 = '700 ' + size + 'px ' + fam(1).slice(4);
    ctx.font = f1; var w1 = words ? ctx.measureText(words).width : 0;
    ctx.font = f2; var w2 = num ? ctx.measureText(num).width : 0, gap = words && num ? 5 : 0, tot = w1 + gap + w2;
    var left = align === 'left' ? x : align === 'right' ? x - tot : x - tot / 2;
    /* the halving word sits on the outer side of the year: before it on the left edge, after it on the right edge */
    var wordFirst = align !== 'right';
    var xw = wordFirst ? left : left + w2 + gap, xn = wordFirst ? left + w1 + gap : left;
    if (words) txt(ctx, words, xw, y, 'left', COL.halv, f1, false);
    if (num) txt(ctx, num, xn, y, 'left', COL.ink, f2, false);
    ctx.restore();
  }

  function drawRow(ctx, r, G, y0, span, pic) {
    var D = V.D, last = D.last, X = xmap(r, G, span), hh = G.headH, top = y0 + hh, bot = top + G.rowH, k = G.rowH / 140;
    var band = Math.round(OB.clamp(15 * k + 1, 14, 19));
    var Y = ymap(r, G, top + band + 10 * k + 4, bot - 6);
    var xA = X(r.a), xB = X(r.b), xT = r.today != null ? X(last) : null;
    var fs = Math.round(OB.clamp(10 * k, 9, 12));

    /* the strip over the row: the years, the halvings, today */
    ctx.fillStyle = COL.head; ctx.fillRect(0, y0, G.W, hh);
    var ty = y0 + hh - 5;
    if (S.years) {
      tag(ctx, r.left.halving ? T('ep_halving') : '', L(String(yearOf(r.left.y))), xA + 1, ty, 'left', fs + 1);
      tag(ctx, r.right.halving ? T('ep_halving') : '', L((r.right.est ? '≈' : '') + yearOf(r.right.y)), Math.min(xB, G.x1) - 1, ty, 'right', fs + 1);
    }
    if (S.halv) r.marks.forEach(function (m) { if (S.next || !m.est) tag(ctx, T('ep_halving') + (m.est ? ' ≈' : ''), '', X(m.x), ty, 'center', fs); });
    if (xT != null && S.today) txt(ctx, T('ep_today'), xT, ty, 'center', '#fff', '800 ' + fs + 'px ' + fam(1).slice(4), RTL);

    /* the phases' ground */
    ctx.save(); ctx.beginPath(); ctx.rect(G.x0, top, G.x1 - G.x0, G.rowH); ctx.clip();
    r.segs.forEach(function (s) {
      var xa = X(s.a), xb = X(s.b);
      if (s.future && !S.next) return;
      ctx.fillStyle = COL.bg[s.kind]; ctx.fillRect(xa, top, xb - xa, G.rowH);
      if (s.kind === 'run') {                                  /* after a halving the ground brightens, the run-up to the top */
        var g = ctx.createLinearGradient(xa, 0, xa + Math.min(xb - xa, 80), 0);
        g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(xa, top, xb - xa, G.rowH);
      }
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(xa, top, xb - xa, band);
    });
    /* what has not happened yet: the same ground, dimmed, from today to the row's end */
    if (xT != null) {
      var gF = ctx.createLinearGradient(xT, 0, Math.min(G.x1, xT + 160), 0);
      gF.addColorStop(0, 'rgba(11,15,23,.35)'); gF.addColorStop(1, 'rgba(11,15,23,.5)');
      ctx.fillStyle = gF; ctx.fillRect(xT, top + band, (S.next ? xB : G.x1) - xT, G.rowH - band);
      if (!S.next) { ctx.fillStyle = COL.page; ctx.fillRect(Math.max(xT, X(r.segs[r.segs.length - 1].a)) + 1, top, G.x1, G.rowH); }
    }
    /* phase borders */
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
    r.segs.forEach(function (s, i) { if (i) { var xx = Math.round(X(s.a)) + .5; ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, bot); ctx.stroke(); } });

    /* the price: the area under it and the line, coloured by phase */
    var e = Math.min(r.b, last), a = Math.max(0, r.a);
    r.segs.forEach(function (s) {
      var sa = Math.max(a, s.a), sb = Math.min(e, s.b); if (sb <= sa) return;
      ctx.save(); ctx.beginPath(); ctx.rect(X(s.a), top, X(s.b) - X(s.a) + .5, G.rowH); ctx.clip();
      var lo = Math.max(a, sa - 1), hi2 = Math.min(e, sb + 1);
      ctx.beginPath(); ctx.moveTo(X(lo), bot);
      for (var i = lo; i <= hi2; i++) ctx.lineTo(X(i), Y(D.C[i]));
      ctx.lineTo(X(hi2), bot); ctx.closePath(); ctx.fillStyle = COL.area[s.kind]; ctx.fill();
      ctx.beginPath();
      for (var j = lo; j <= hi2; j++) { if (j === lo) ctx.moveTo(X(j), Y(D.C[j])); else ctx.lineTo(X(j), Y(D.C[j])); }
      ctx.lineWidth = G.phone ? 1.25 : 1.5; ctx.lineJoin = 'round'; ctx.strokeStyle = COL.line[s.kind]; ctx.stroke();
      ctx.restore();
    });

    /* realized price: the gold line, and orange where the price fell under it */
    if (S.rp) {
      var R = D.R, rEnd = Math.min(e, R.length - 1);
      ctx.fillStyle = COL.rpFill;
      var run = null;
      for (var q = a; q <= rEnd + 1; q++) {
        var under = q <= rEnd && R[q] != null && D.C[q] < R[q];
        if (under && run == null) run = q;
        if (!under && run != null) {
          ctx.beginPath(); ctx.moveTo(X(run), Y(R[run]));
          for (var u = run + 1; u < q; u++) ctx.lineTo(X(u), Y(R[u]));
          for (var v = q - 1; v >= run; v--) ctx.lineTo(X(v), Y(D.C[v]));
          ctx.closePath(); ctx.fill(); run = null;
        }
      }
      ctx.beginPath(); var st = false;
      for (var z = a; z <= rEnd; z++) { if (R[z] == null) { st = false; continue; } if (!st) { ctx.moveTo(X(z), Y(R[z])); st = true; } else ctx.lineTo(X(z), Y(R[z])); }
      ctx.lineWidth = G.phone ? 1.2 : 1.4; ctx.strokeStyle = COL.rp; ctx.stroke();
    }
    if (V.ma) {
      ctx.beginPath(); var st2 = false;
      for (var m = a; m <= e; m++) { if (V.ma[m] == null) continue; if (!st2) { ctx.moveTo(X(m), Y(V.ma[m])); st2 = true; } else ctx.lineTo(X(m), Y(V.ma[m])); }
      ctx.setLineDash([4, 3]); ctx.lineWidth = 1.3; ctx.strokeStyle = COL.ma; ctx.stroke(); ctx.setLineDash([]);
    }

    /* the days of each phase, on a ruler along the top */
    if (S.days) r.segs.forEach(function (s) {
      if (s.future && !S.next) return;
      var xa = X(s.a) + 4, xb = X(s.b) - 4, mid = (xa + xb) / 2, yy = top + band / 2 + .5;
      if (xb - xa < 24) return;
      var label = days(s.days, s.est), f = '700 ' + fs + 'px ' + fam(1).slice(4);
      ctx.font = f; var tw = ctx.measureText(label).width + 12;
      ctx.strokeStyle = s.kind === 'bear' ? 'rgba(255,159,176,.45)' : 'rgba(127,220,181,.4)'; ctx.lineWidth = 1;
      if (tw < xb - xa) {
        ctx.beginPath(); ctx.moveTo(xa, yy); ctx.lineTo(mid - tw / 2, yy); ctx.moveTo(mid + tw / 2, yy); ctx.lineTo(xb, yy);
        ctx.moveTo(xa, yy - 3); ctx.lineTo(xa, yy + 3); ctx.moveTo(xb, yy - 3); ctx.lineTo(xb, yy + 3); ctx.stroke();
        txt(ctx, label, mid, yy + fs * .36, 'center', COL.band[s.kind], f, RTL);
      } else if (xb - xa > 40) {
        txt(ctx, L(String(Math.round(s.days))), mid, yy + fs * .36, 'center', COL.band[s.kind], f, false);
      }
    });

    /* the halvings inside the row */
    if (S.halv) r.marks.forEach(function (mk) {
      if (mk.est && !S.next) return;
      var xx = X(mk.x);
      ctx.save(); ctx.strokeStyle = COL.halv; ctx.lineWidth = 2; if (mk.est) ctx.setLineDash([5, 4]);
      ctx.shadowColor = 'rgba(247,147,26,.6)'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, bot); ctx.stroke(); ctx.restore();
    });
    /* a halving at either end of the row: a thin orange edge */
    ctx.fillStyle = COL.halv;
    if (r.left.halving && S.halv) ctx.fillRect(G.x0, top, 2, G.rowH);
    if (r.right.halving && S.halv && (S.next || !r.right.est)) ctx.fillRect(Math.min(xB, G.x1) - 2, top, 2, G.rowH);

    /* the big changes, at the foot of each phase */
    var bigF = Math.round(OB.clamp(G.rowH * .23, 15, pic ? 64 : 42));
    function big(s, val, xa, xb, align) {
      if (val == null || !isFinite(val)) return;
      var t = L(EP.pct(val)), f = '900 ' + bigF + 'px ' + fam(2).slice(4), fz = bigF;
      ctx.font = f; var tw = ctx.measureText(t).width, room = xb - xa - 16;
      if (tw > room) { fz = Math.floor(bigF * room / tw); if (fz < 11) return; f = '900 ' + fz + 'px ' + fam(2).slice(4); }
      var x = align === 'left' ? xa + 9 : xb - 9;
      halo(ctx, t, x, bot - Math.max(6, fz * .2), align, COL.big[s.kind], f);
    }
    if (S.big) {
      if (S.mode === 'bear') {
        var sb0 = r.segs[0]; big(sb0, sb0.pct, X(sb0.a), X(sb0.b), 'left');
        var sR = r.segs[1], sN = r.segs[2];
        if (r.big2 != null) big(sN, r.big2, X(sR.a) + Math.max(0, (X(sR.b) - X(sR.a)) * .25), Math.min(X(sN.b), G.x1), 'right');
      } else r.segs.forEach(function (s) {
        if (s.pct == null) return;
        var xa = X(s.a), xb = Math.min(X(s.b), G.x1);
        if (s.kind === 'bear') big(s, s.pct, xa, xb, 'left');
        else if (s.est && xT != null) big(s, s.pct, xa, xb, 'right');
        else big(s, s.pct, xa, xb, 'right');
      });
    }

    /* the price at the turning points */
    if (S.dots) {
      var pf = '700 ' + Math.round(OB.clamp(11 * k, 10, pic ? 18 : 13)) + 'px ' + fam(1).slice(4);
      r.dots.forEach(function (p) {
        var x = X(p.x), y = Y(p.p), lab = L(EP.px(p.p)), dx, al, dy;
        dot(ctx, x, y, G.phone ? 3 : 3.6);
        ctx.font = pf; var tw = ctx.measureText(lab).width;
        var floor = bot - (S.big ? bigF * 1.05 : 4);              /* a label under the dot must clear the big numbers at the foot */
        if (p.kind === 'low') { al = 'right'; dx = -6; dy = y + 14 > floor ? -7 : 14; }
        else if (p.kind === 'start') { al = 'left'; dx = 4; dy = -8; }
        else if (p.kind === 'end') { al = 'right'; dx = -4; dy = y + 15 > floor ? -8 : 15; }
        else { al = x - tw - 8 < G.x0 ? 'left' : 'right'; dx = al === 'left' ? 6 : -6; dy = x - tw - 8 < G.x0 ? 15 : -6; }
        var tx = x + dx;
        if (al === 'left' && tx + tw > G.x1 - 2) { al = 'right'; tx = x - 6; }
        if (al === 'right' && tx - tw < G.x0 + 2) { al = 'left'; tx = x + 6; }
        var tyy = OB.clamp(y + dy, top + band + 12, S.big ? floor - 3 : bot - 4);   /* never inside the big numbers */
        halo(ctx, lab, tx, tyy, al, '#fff', pf);
      });
    }
    ctx.restore();

    /* today: a dotted line from the strip to the foot, and the price in a bubble */
    if (xT != null && S.today) {
      ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(xT, y0 + hh - 2); ctx.lineTo(xT, bot); ctx.stroke(); ctx.restore();
      var py = Y(D.C[last]); dot(ctx, xT, py, G.phone ? 3.4 : 4.2);
      var bt = '$' + Math.round(D.C[last]).toLocaleString('en-US'), bf = '800 ' + Math.round(OB.clamp(12 * k, 11, pic ? 22 : 14)) + 'px ' + fam(1).slice(4);
      ctx.font = bf; var bw = ctx.measureText(bt).width + 16, bh = Math.round(OB.clamp(22 * k, 20, pic ? 36 : 26));
      var bx = xT + 10 + bw > G.x1 ? xT - 10 - bw : xT + 10, by = OB.clamp(py - bh - 4, top + band + 2, bot - bh - 2);
      ctx.fillStyle = 'rgba(10,14,22,.92)'; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
      rr(ctx, bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();
      txt(ctx, L(bt), bx + bw / 2, by + bh / 2 + bh * .18, 'center', '#fff', bf, false);
    }

    /* the cycle's name, up the left edge */
    ctx.save(); ctx.fillStyle = COL.gut; ctx.fillRect(0, top, G.gut, G.rowH);
    ctx.translate(G.gut / 2 + 4, (top + bot) / 2); ctx.rotate(-Math.PI / 2);
    txt(ctx, T('ep_cycle', { n: OB.loc(r.k) }), 0, 0, 'center', COL.mute, '800 ' + (G.phone ? 10 : 11) + 'px ' + fam(1).slice(4), RTL);
    ctx.restore();
  }
  function rr(ctx, x, y, w2, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w2, y, x + w2, y + h, r); ctx.arcTo(x + w2, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w2, y, r); ctx.closePath();
  }
  function spanOf(rows) { return rows.reduce(function (m, r) { return Math.max(m, r.b - r.a); }, 1); }

  function paint(ctx, G, rows, pic) {
    ctx.fillStyle = COL.page; ctx.fillRect(0, 0, G.W, G.H);
    var span = spanOf(rows);
    rows.forEach(function (r, i) { drawRow(ctx, r, G, i * (G.headH + G.rowH), span, pic); });
  }

  function draw() {
    if (!V.el || !V.rows) return;
    var box = $('#ep-rows', V.el), cv = $('#ep-cv', V.el); if (!box || !cv) return;
    var W = Math.max(300, box.clientWidth), G = layout(W, 0, V.rows.length, false), dpr = Math.min(3, w.devicePixelRatio || 1);
    cv.style.width = W + 'px'; cv.style.height = G.H + 'px';
    cv.width = Math.round(W * dpr); cv.height = Math.round(G.H * dpr);
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(ctx, G, V.rows, false);
    V.geo = G;
    cv.setAttribute('aria-label', aria());
    box.classList.remove('sk');
    var m = $('#ep-modes', V.el); if (m) OB.ui.setSeg(V.el, 'ep-modes', S.mode);
  }
  function aria() {
    var D = V.D;
    return T('ep_aria', { mode: modeName(S.mode) }) + ' ' + V.rows.map(function (r) {
      return T('ep_cycle', { n: OB.loc(r.k) }) + ': ' + r.segs.filter(function (s) { return s.pct != null; }).map(function (s) {
        return phaseName(s.kind) + ' ' + L(EP.pct(s.pct)) + ' (' + days(s.days, s.est) + ')';
      }).join('، ');
    }).join(' · ') + ' · ' + T('ep_t_price') + ' ' + L('$' + Math.round(D.C[D.last]).toLocaleString('en-US'));
  }
  function modeName(m) { return m === 'bear' ? T('ep_m_bear') : m === 'next' ? T('ep_m_next') : T('ep_m_halving'); }
  function phaseName(k) { return k === 'bull' ? T('ep_ph_bull') : k === 'bear' ? T('ep_ph_bear') : k === 'rec' ? T('ep_ph_rec') : T('ep_ph_run'); }

  /* ---------------------------------------------------------------- the price chip */
  function chip() {
    var c = V.el && $('#ep-chip', V.el); if (!c || !V.D) return;
    var D = V.D, p = D.C[D.last], fresh = V.liveAt && Date.now() - V.liveAt < 5 * 6e4;
    $('#ep-cp', c).textContent = L('$' + Math.round(p).toLocaleString('en-US'));
    $('#ep-cd', c).textContent = OB.fmtDate(D.d0 + D.last * DAY);
    c.classList.toggle('live', !!fresh);
    c.title = fresh ? T('ep_live') : T('ep_file');
  }
  function status(h) { var s = V.el && $('#ep-status', V.el); if (s) { s.innerHTML = h; s.hidden = !h; } }

  /* ---------------------------------------------------------------- hover: the day under the pointer */
  function hover(ev) {
    var G = V.geo, tip = $('#ep-tip', V.el), cv = $('#ep-cv', V.el); if (!G || !tip || !V.rows) return;
    var rc = cv.getBoundingClientRect(), x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    var i = Math.floor(y / (G.headH + G.rowH)), r = V.rows[i];
    if (!r || x < G.x0 || x > G.x1 || y - i * (G.headH + G.rowH) < G.headH) { tip.hidden = true; return; }
    var span = spanOf(V.rows), len = S.x === 'days' ? span : r.b - r.a, day = Math.round(r.a + (x - G.x0) / (G.x1 - G.x0) * len), D = V.D;
    if (day < 0 || day > D.last || day > r.b || day < r.a) { tip.hidden = true; return; }
    var s = r.segs.filter(function (q) { return day >= q.a && day <= q.b; })[0];
    var hv = D.hv.concat([D.h5]).filter(function (h) { return h <= day; }).pop(), rows = '<b>' + esc(dateOf(day)) + '</b><span><i>' + esc(T('ep_t_price')) + '</i>' + OB.num(L('$' + OB.fmtP(D.C[day]))) + '</span>';
    if (S.rp && D.R[day] != null) rows += '<span><i>' + esc(T('ep_t_rp')) + '</i>' + OB.num(L('$' + OB.fmtP(D.R[day]))) + '</span>';
    if (V.ma && V.ma[day] != null) rows += '<span><i>' + esc(T('ep_t_ma')) + '</i>' + OB.num(L('$' + OB.fmtP(V.ma[day]))) + '</span>';
    if (s) rows += '<span><i>' + esc(phaseName(s.kind)) + '</i>' + esc(T('ep_t_day', { n: OB.loc(day - s.a + 1), of: OB.loc(s.days) })) + '</span>';
    rows += '<span class="ep-mut">' + esc(day >= hv ? T('ep_t_after', { n: OB.loc(day - hv) }) : '') + '</span>';
    tip.innerHTML = rows; tip.hidden = false;
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = OB.clamp(x + 14 + tw > G.W ? x - tw - 14 : x + 14, 2, G.W - tw - 2) + 'px';
    tip.style.top = OB.clamp(y - th / 2, 2, G.H - th - 2) + 'px';
    var cl = $('#ep-cross', V.el); cl.hidden = false; cl.style.left = Math.round(x) + 'px'; cl.style.top = (i * (G.headH + G.rowH) + G.headH) + 'px'; cl.style.height = G.rowH + 'px';
  }
  function leave() { var t = V.el && $('#ep-tip', V.el), c = V.el && $('#ep-cross', V.el); if (t) t.hidden = true; if (c) c.hidden = true; }

  /* ---------------------------------------------------------------- a picture: the same drawing, 4:5 or 16:9 */
  function picture(ratio) {
    if (!V.rows) return;
    var W = ratio === '45' ? 1080 : 1920, Hh = ratio === '45' ? 1350 : 1080, top = ratio === '45' ? 92 : 84, foot = 44;
    var cv = d.createElement('canvas'); cv.width = W; cv.height = Hh;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = COL.page; ctx.fillRect(0, 0, W, Hh);
    var G = layout(W, Hh - top - foot, V.rows.length, true);
    G.gut = 34; G.x0 = 35; G.x1 = W - 14; G.headH = 26; G.rowH = (Hh - top - foot) / V.rows.length - G.headH; G.phone = false;
    ctx.save(); ctx.translate(0, top); paint(ctx, G, V.rows, true); ctx.restore();
    var t1 = T('ep_png_title'), t2 = modeName(S.mode) + ' · ' + (S.log ? T('ep_log') : T('ep_lin')) + ' · ' + OB.fmtDate(V.D.d0 + V.D.last * DAY);
    var hx = RTL ? W - 34 : 34, al = RTL ? 'right' : 'left';
    txt(ctx, t1, hx, top * .48, al, '#fff', '900 ' + (ratio === '45' ? 40 : 38) + 'px ' + fam(2).slice(4), RTL);
    txt(ctx, t2, hx, top * .82, al, '#aab4c4', '600 ' + (ratio === '45' ? 22 : 21) + 'px ' + fam(1).slice(4), RTL);
    txt(ctx, 'entekhab.net', RTL ? 34 : W - 34, top * .56, RTL ? 'left' : 'right', COL.halv, '800 30px "Space Grotesk", Vazirmatn, sans-serif', false);
    txt(ctx, T('ep_png_src'), W / 2, Hh - 16, 'center', '#7f8a9c', '500 17px ' + fam(0).slice(4), RTL);
    cv.toBlob(function (b) {
      if (!b) return;
      var u = URL.createObjectURL(b), a = d.createElement('a');
      a.href = u; a.download = 'entekhab-halving-cycles-' + S.mode + '-' + (ratio === '45' ? '4x5' : '16x9') + '.png';
      d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }, 'image/png');
  }

  /* ---------------------------------------------------------------- the sheet of settings */
  var SHOW = ['days', 'big', 'dots', 'halv', 'years', 'today', 'next', 'rp', 'ma'];
  function sheetHtml() {
    return '<div class="ep-sheet" id="ep-sheet" role="dialog" aria-modal="false" aria-labelledby="ep-sh-h" hidden>' +
      '<div class="ep-sh-top"><h2 id="ep-sh-h">' + esc(T('ep_display')) + '</h2><button type="button" class="ep-txt" id="ep-reset">' + esc(T('ep_reset')) + '</button>' +
      '<button type="button" class="ob-ib ob-sm" id="ep-shx" aria-label="' + esc(T('close')) + '">' + OB.icon('close') + '</button></div>' +
      '<div class="ep-sh-sec"><span>' + esc(T('ep_x')) + '</span>' + OB.ui.seg('ep-x', [['fit', T('ep_x_fit')], ['days', T('ep_x_days')]], S.x) + '</div>' +
      '<div class="ep-sh-sec"><span>' + esc(T('ep_show')) + '</span><div class="ep-sw">' + SHOW.map(function (k) {
        return '<button type="button" role="switch" data-s="' + k + '" aria-checked="' + (S[k] ? 'true' : 'false') + '">' + esc(T('ep_s_' + k)) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="ep-sh-act"><button type="button" class="ep-pill" id="ep-png45">' + OB.icon('camera') + '<span>' + esc(T('ep_png45')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-png169">' + OB.icon('camera') + '<span>' + esc(T('ep_png169')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-link">' + OB.icon('share') + '<span>' + esc(T('share')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-full">' + OB.icon('full') + '<span>' + esc(T('full')) + '</span></button></div></div>';
  }
  function syncSheet() {
    OB.$$('#ep-sheet [data-s]', V.el).forEach(function (b) { b.setAttribute('aria-checked', S[b.getAttribute('data-s')] ? 'true' : 'false'); });
    OB.ui.setSeg(V.el, 'ep-x', S.x);
    var lg = $('#ep-log', V.el); if (lg) { lg.setAttribute('aria-pressed', S.log ? 'true' : 'false'); }
  }
  function openSheet(on) {
    var sh = $('#ep-sheet', V.el), g = $('#ep-gear', V.el); if (!sh) return;
    sh.hidden = !on; g.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = $('#ep-shx', sh); if (f) try { f.focus(); } catch (e) { } }
  }

  /* ---------------------------------------------------------------- mount */
  function mount(el) {
    V.el = el; RTL = OB.rtl();
    el.innerHTML = '<div class="ep" dir="ltr">' +
      '<div class="ep-rows sk" id="ep-rows"><canvas id="ep-cv" role="img" aria-label=""></canvas><i class="ep-cross" id="ep-cross" hidden></i>' +
      '<div class="ep-tip" id="ep-tip" hidden dir="' + (RTL ? 'rtl' : 'ltr') + '"></div><div class="ep-status" id="ep-status" hidden></div></div>' +
      '<div class="ep-bar" dir="' + (RTL ? 'rtl' : 'ltr') + '">' +
      '<button type="button" class="ep-log" id="ep-log" aria-pressed="' + (S.log ? 'true' : 'false') + '" title="' + esc(T('ep_log_t')) + '">' + esc(T('ep_log')) + '</button>' +
      '<div class="ep-modes-w">' + OB.ui.seg('ep-modes', [['bear', T('ep_m_bear')], ['halving', T('ep_m_halving')], ['next', T('ep_m_next')]], S.mode, 'ep-modes') + '</div>' +
      '<button type="button" class="ep-chip" id="ep-chip" aria-label="' + esc(T('refresh')) + '"><i class="ep-led"></i><b id="ep-cp" class="ob-n">…</b><small id="ep-cd"></small>' + OB.icon('refresh') + '</button>' +
      '<button type="button" class="ob-ib ep-gear" id="ep-gear" aria-expanded="false" aria-controls="ep-sheet" aria-label="' + esc(T('ep_display')) + '" title="' + esc(T('ep_display')) + '">' + OB.icon('gear') + '</button>' +
      '</div>' + sheetHtml() + '</div>' +
      '<p class="ob-note">' + T('ep_note') + '</p><p class="ob-note ob-small">' + T('ep_credit') + '</p>';
    var cv = $('#ep-cv', el);
    cv.addEventListener('mousemove', hover); cv.addEventListener('mouseleave', leave);
    cv.addEventListener('touchstart', function (e) { if (e.touches[0]) hover(e.touches[0]); }, { passive: true });
    cv.addEventListener('touchmove', function (e) { if (e.touches[0]) hover(e.touches[0]); }, { passive: true });
    cv.addEventListener('touchend', function () { setTimeout(leave, 1600); }, { passive: true });
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var seg = b.parentNode && b.parentNode.classList.contains('ob-seg') ? b.parentNode.id : null, v = b.getAttribute('data-v');
      if (seg === 'ep-modes' && v !== S.mode) { S.mode = v; save(); V.rows = EP.rows(V.D, V.E, S.mode); draw(); url(); }
      else if (seg === 'ep-x' && v !== S.x) { S.x = v; save(); syncSheet(); draw(); }
      else if (b.id === 'ep-log') { S.log = !S.log; save(); syncSheet(); draw(); url(); }
      else if (b.getAttribute('data-s')) { var k = b.getAttribute('data-s'); S[k] = !S[k]; save(); syncSheet(); if (k === 'ma') compute(); draw(); }
      else if (b.id === 'ep-gear') openSheet($('#ep-sheet', el).hidden);
      else if (b.id === 'ep-shx') openSheet(false);
      else if (b.id === 'ep-reset') { var m = S.mode; Object.keys(DEF).forEach(function (k2) { S[k2] = DEF[k2]; }); S.mode = m; save(); syncSheet(); compute(); draw(); }
      else if (b.id === 'ep-chip') { live(); b.classList.add('spin'); setTimeout(function () { b.classList.remove('spin'); }, 900); }
      else if (b.id === 'ep-png45') picture('45');
      else if (b.id === 'ep-png169') picture('169');
      else if (b.id === 'ep-link') OB.ui.share({ by: S.mode === 'next' ? 'nextbull' : S.mode, log: S.log ? null : '0', x: S.x === 'days' ? 'days' : null });
      else if (b.id === 'ep-full') { OB.fullscreen(d.getElementById('ob')); setTimeout(draw, 60); }
      else if (b.id === 'ep-retry') load(true);
    };
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#ep-sheet', el).hidden) { openSheet(false); $('#ep-gear', el).focus(); } });
    OB.on('resize', draw);
    OB.on('visible', onVisible);
    V.poll = setInterval(function () { if (!d.hidden && Date.now() - V.liveAt > 6e4) live(); }, 6e4);
    if (d.fonts && d.fonts.load) Promise.all([d.fonts.load('900 20px Vazirmatn'), d.fonts.load('700 12px Vazirmatn'), d.fonts.load('700 12px "Space Grotesk"')]).then(function () { draw(); }, function () { });
    load();
  }
  function onVisible(v) { if (v && Date.now() - V.liveAt > 6e4) live(); }
  /* the address follows the view, so a copied address opens the same cut */
  function url() {
    try {
      var u = new URL(location.href);
      u.searchParams.set('by', S.mode === 'next' ? 'nextbull' : S.mode);
      if (!S.log) u.searchParams.set('log', '0'); else u.searchParams.delete('log');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { }
  }
  function unmount() { V.seq++; clearInterval(V.poll); OB.off('resize', draw); OB.off('visible', onVisible); V.el = null; V.rows = null; V.geo = null; }
  OB.views.epochs = { mount: mount, unmount: unmount };
  OB._ep = { S: S, V: V, picture: picture, paint: paint, layout: layout, compute: compute };   /* tests/test_obs_cycles.js draws on a stand-in canvas */
})();
