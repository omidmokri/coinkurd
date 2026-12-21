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
  var DEF = { mode: 'halving', log: true, x: 'fit', days: true, big: true, dots: true, halv: true, today: true, next: true, rp: true, ma: false, years: true,
    ma128: false, ma365: false, mw200: false,                                 /* the trend ladder (after Tailwind Macro's) */
    al: 'top', ox: 'near', win: true, lvl: true, evd: true, off: '' };       /* the overlay: pivot, days shown, layers, hidden cycles */
  /* the overlay's colours, one a cycle; the current cycle is the thick orange line */
  var CYC = { 1: '#8e9ab3', 2: '#c79bff', 3: '#46e3a3', 4: '#5fb4ff', 5: '#f7931a' };
  var MAS = [['ma128', 128, '#7fd1ff', []], ['ma', 200, '#9ab8ff', [4, 3]], ['ma365', 365, '#c79bff', []], ['mw200', 1400, 'rgba(255,255,255,.75)', [6, 4]]];
  var S = (function () {
    var s = OB.store.get('ek_obs_ep', null) || {}, o = JSON.parse(JSON.stringify(DEF));
    Object.keys(o).forEach(function (k) { if (typeof s[k] === typeof o[k]) o[k] = s[k]; });
    var q = new URLSearchParams(location.search), by = (q.get('by') || '').toLowerCase();
    if (by === 'nextbull' || by === 'next') o.mode = 'next'; else if (by === 'halving' || by === 'halvings') o.mode = 'halving'; else if (by === 'bear' || by === 'bearbull') o.mode = 'bear';
    else if (by === 'overlay') o.mode = 'ov';
    var al = (q.get('al') || '').toLowerCase(); if (al === 'top' || al === 'bottom' || al === 'halving') o.al = al;
    if (q.get('ox') === 'all') o.ox = 'all';
    if (q.get('log') === '0') o.log = false; else if (q.get('log') === '1') o.log = true;
    if (q.get('x') === 'days') o.x = 'days';
    return o;
  })();
  var save = OB.debounce(function () { OB.store.set('ek_obs_ep', S); }, 300);
  var V = { el: null, raw: null, live: null, D: null, E: null, rows: null, ma: null, mas: [], ov: null, ovg: null, seq: 0, geo: null, poll: 0, liveAt: 0 };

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
    V.mas = MAS.filter(function (m) { return S[m[0]]; }).map(function (m) { return { k: m[0], w: m[1], c: m[2], dash: m[3], v: EP.sma(D.C, m[1]) }; });
    V.ma = null;
    V.rows = EP.rows(D, V.E, S.mode === 'ov' ? 'halving' : S.mode);
    V.ov = EP.overlay(D, V.E, S.al);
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
    V.mas.forEach(function (M) {                                 /* the trend ladder: 128, 200 and 365 days, 200 weeks */
      ctx.beginPath(); var st2 = false;
      for (var m = a; m <= e; m++) { var mv = M.v[m]; if (mv == null) continue; if (!st2) { ctx.moveTo(X(m), Y(mv)); st2 = true; } else ctx.lineTo(X(m), Y(mv)); }
      ctx.setLineDash(M.dash); ctx.lineWidth = M.k === 'mw200' ? 1.6 : 1.3; ctx.strokeStyle = M.c; ctx.stroke(); ctx.setLineDash([]);
    });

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
    var ovOn = S.mode === 'ov', op = $('#ep-ov', V.el);
    V.el.querySelector('.ep').classList.toggle('ov', ovOn);
    if (op) op.hidden = !ovOn;
    if (ovOn) {
      var W2 = Math.max(300, box.clientWidth), H2 = ovHeight(W2), dpr2 = Math.min(3, w.devicePixelRatio || 1);
      cv.style.width = W2 + 'px'; cv.style.height = H2 + 'px'; cv.width = Math.round(W2 * dpr2); cv.height = Math.round(H2 * dpr2);
      var c2 = cv.getContext('2d'); c2.setTransform(dpr2, 0, 0, dpr2, 0, 0);
      V.ovg = paintOv(c2, W2, H2, false); V.geo = null;
      ovHead();
      cv.setAttribute('aria-label', T('ep_ov_aria', { al: T('ep_al_' + S.al) }) + ' ' + $('#ep-ovh', V.el).textContent);
      box.classList.remove('sk');
      OB.ui.setSeg(V.el, 'ep-modes', S.mode); OB.ui.setSeg(V.el, 'ep-al', S.al);
      return;
    }
    V.ovg = null;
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
  function modeName(m) { return m === 'bear' ? T('ep_m_bear') : m === 'next' ? T('ep_m_next') : m === 'ov' ? T('ep_m_ov') + ' · ' + T('ep_al_' + S.al) : T('ep_m_halving'); }
  function phaseName(k) { return k === 'bull' ? T('ep_ph_bull') : k === 'bear' ? T('ep_ph_bear') : k === 'rec' ? T('ep_ph_rec') : T('ep_ph_run'); }

  /* ---------------------------------------------------------------- the overlay: every cycle on one chart */
  function ovVisible() {
    var O = V.ov; if (!O) return [];
    return O.series.filter(function (s) { return s.cur || S.off.indexOf(String(s.k)) < 0; });
  }
  function ovRange() {                                          /* the days shown: around today, or the whole longest path */
    var O = V.ov, vis = ovVisible(), all = vis.reduce(function (m, s) { return Math.max(m, s.n); }, 30);
    if (S.ox === 'all' || !O.cur) return all;
    var near = Math.max(O.cur.n + Math.max(90, O.cur.n * .25), O.win ? O.win.b * 1.18 : 0, 240);
    return Math.min(all, Math.round(near));
  }
  function ovLabel(r) {                                         /* a value on the chart: −68% from a top, ×8.2 from a bottom or a halving */
    if (S.al === 'top') return Math.abs(r - 1) < 1e-9 ? L('0%') : L(EP.pct(r - 1));
    return L('×' + (r >= 100 ? Math.round(r).toLocaleString('en-US') : r >= 10 ? r.toFixed(1).replace(/\.0$/, '') : r.toFixed(2).replace(/0$/, '')));
  }
  function niceTicks(lo, hi, log, al) {
    var out = [];
    if (log) {
      var C1 = al === 'top' ? [.02, .05, .1, .15, .2, .3, .4, .5, .6, .75, 1, 1.25, 1.5, 2, 3, 4]
        : [.5, .75, 1, 1.5, 2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 5000];
      C1.forEach(function (v) { if (v >= lo && v <= hi) out.push(v); });
      while (out.length > 7) out = out.filter(function (v, i) { return i % 2 === 0 || v === 1; });
      return out;
    }
    var span = hi - lo, st = Math.pow(10, Math.floor(Math.log(span / 5) / Math.LN10)), f = span / 5 / st;
    st *= f > 5 ? 10 : f > 2 ? 5 : f > 1 ? 2 : 1;
    for (var v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(6));
    return out;
  }
  function paintOv(ctx, W, Hh, pic) {
    var O = V.ov, D = V.D, phone = W < 620, sc = pic ? 1.7 : 1;
    ctx.fillStyle = COL.page; ctx.fillRect(0, 0, W, Hh);
    if (!O || !O.series.length) return null;
    var vis = ovVisible(), span = ovRange();
    var padL = (phone ? 44 : 54) * sc, padR = (phone ? 8 : 14) * sc, padT = (phone ? 14 : 18) * sc, padB = (phone ? 30 : 34) * sc;
    var x0 = padL, x1 = W - padR, y0 = padT, y1 = Hh - padB;
    /* the vertical range: every visible path within the days shown, and the levels and the window's marks */
    var lo = Infinity, hi = -Infinity;
    /* from a bottom or a halving the first cycle rose hundreds of times over and would flatten the rest: it runs off the top */
    var rng = vis.filter(function (s) { return S.al === 'top' || s.k > 1; }); if (!rng.length) rng = vis;
    rng.forEach(function (s) { for (var i = 0; i <= Math.min(s.n, span); i++) { var v = s.v[i]; if (v > 0) { if (v < lo) lo = v; if (v > hi) hi = v; } } });
    if (S.lvl && S.al === 'top') O.levels.forEach(function (l) { if (l.r < lo) lo = l.r; });
    if (!(lo > 0)) { lo = .5; hi = 2; }
    var log = S.log;
    var a = log ? Math.log(lo / 1.12) : 0, b = log ? Math.log(hi * 1.1) : hi * 1.06;
    if (!log && S.al !== 'top') a = 0;
    function X(day) { return x0 + day / span * (x1 - x0); }
    function Y(v) { var t = log ? (Math.log(Math.max(v, 1e-9)) - a) / (b - a) : (v - a) / (b - a); return y1 - t * (y1 - y0); }
    var fs = Math.round((phone ? 10 : 11) * sc), f = '600 ' + fs + 'px ' + fam(0).slice(4), fb = '800 ' + fs + 'px ' + fam(1).slice(4);

    /* the window where the past bottoms (or tops) fell */
    if (S.win && O.win && O.win.a <= span) {
      var wa = X(O.win.a), wb = X(Math.min(O.win.b, span)), lab = S.al === 'top' ? T('ep_win_low') : T('ep_win_high');
      ctx.fillStyle = S.al === 'top' ? 'rgba(95,240,180,.10)' : 'rgba(247,147,26,.10)'; ctx.fillRect(wa, y0, Math.max(2, wb - wa), y1 - y0);
      ctx.strokeStyle = S.al === 'top' ? 'rgba(95,240,180,.35)' : 'rgba(247,147,26,.35)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.round(wa) + .5, y0); ctx.lineTo(Math.round(wa) + .5, y1); ctx.moveTo(Math.round(wb) + .5, y0); ctx.lineTo(Math.round(wb) + .5, y1); ctx.stroke(); ctx.setLineDash([]);
      var wl = lab + ' · ' + L(O.win.a + '–' + O.win.b);
      ctx.font = fb; var ww = ctx.measureText(wl).width, wx = (wa + wb) / 2;
      wx = OB.clamp(wx, x0 + ww / 2 + 4, x1 - ww / 2 - 4);
      txt(ctx, wl, wx, y0 + fs + 2, 'center', S.al === 'top' ? '#7fdcb5' : '#ffbf73', fb, RTL);
    }
    /* the grid: multiples (or the change from the top) up the left, days along the foot */
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    niceTicks(log ? Math.exp(a) : a, log ? Math.exp(b) : b, log, S.al).forEach(function (v) {
      var y = Math.round(Y(v)) + .5; if (y < y0 - 1 || y > y1 + 1) return;
      ctx.strokeStyle = v === 1 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.06)';
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      txt(ctx, ovLabel(v), x0 - 6, y + fs * .35, 'right', COL.mute, f, false);
    });
    var stp = [30, 60, 90, 100, 180, 200, 250, 365, 500].filter(function (q) { return span / q <= (phone ? 5 : 9); })[0] || 730;
    for (var dd = 0; dd <= span; dd += stp) {
      var xx = Math.round(X(dd)) + .5;
      ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx, y1); ctx.stroke();
      txt(ctx, L(String(dd)), xx, y1 + fs + 5, 'center', COL.mute, f, false);
    }
    txt(ctx, T('ep_ov_x_' + S.al), RTL ? x0 : x1, y1 + fs * 2 + 8 * sc, RTL ? 'left' : 'right', '#5d6779', f, RTL);
    /* the pivot: day 0 */
    ctx.strokeStyle = S.al === 'halving' ? COL.halv : 'rgba(255,255,255,.3)'; ctx.lineWidth = S.al === 'halving' ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(Math.round(x0) + .5, y0); ctx.lineTo(Math.round(x0) + .5, y1); ctx.stroke();

    /* the levels: where this bear would end if it went as deep as each past one */
    if (S.lvl && S.al === 'top' && O.cur) {
      var ly0 = -Infinity, gap = fs + 4;
      O.levels.slice().sort(function (p, q) { return q.r - p.r; }).forEach(function (l) {   /* top to bottom, each label clear of the one above */
        var y = Y(l.r), xs = X(Math.min(O.cur.n, span));
        ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = CYC[l.k]; ctx.globalAlpha = .75; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(xs, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.restore();
        var yl = Math.max(y - 4, ly0 + gap); ly0 = yl;
        halo(ctx, L(EP.px(l.price)) + '  ' + L(EP.pct(l.r - 1)), x1 - 4, yl, 'right', CYC[l.k], fb);
      });
    }
    /* the paths: the past ones thin, this one thick */
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0 - 2, x1 - x0 + 2, y1 - y0 + 4); ctx.clip();
    vis.slice().sort(function (p, q) { return (p.cur ? 1 : 0) - (q.cur ? 1 : 0); }).forEach(function (s) {
      ctx.beginPath();
      for (var i = 0, m = Math.min(s.n, span); i <= m; i++) { var x = X(i), y = Y(s.v[i]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.lineJoin = 'round';
      if (s.cur) { ctx.save(); ctx.shadowColor = 'rgba(247,147,26,.55)'; ctx.shadowBlur = 8 * sc; ctx.lineWidth = 2.6 * sc; ctx.strokeStyle = CYC[5]; ctx.stroke(); ctx.restore(); }
      else { ctx.globalAlpha = .9; ctx.lineWidth = 1.4 * sc; ctx.strokeStyle = CYC[s.k]; ctx.stroke(); ctx.globalAlpha = 1; }
      if (S.evd && s.ev && s.ev.done && !s.cur && s.ev.day <= span) {
        var ex = X(s.ev.day), ey = Y(s.ev.r);
        ctx.beginPath(); ctx.arc(ex, ey, 3.4 * sc, 0, Math.PI * 2); ctx.fillStyle = CYC[s.k]; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#0b0f17'; ctx.stroke();
      }
    });
    ctx.restore();
    /* today, at the end of this cycle's path */
    var cur = O.cur;
    if (cur && cur.n <= span) {
      var tx = X(cur.n), ty = Y(cur.v[cur.n]);
      ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tx, y0); ctx.lineTo(tx, y1); ctx.stroke(); ctx.restore();
      dot(ctx, tx, ty, 4.2 * sc);
      var bt = L('$' + Math.round(D.C[D.last]).toLocaleString('en-US')) + '  ' + ovLabel(cur.v[cur.n]);
      var bf = '800 ' + Math.round((phone ? 11 : 12) * sc) + 'px ' + fam(1).slice(4);
      ctx.font = bf; var bw = ctx.measureText(bt).width + 16 * sc, bh = 24 * sc;
      var bx = tx + 10 + bw > x1 ? tx - 10 - bw : tx + 10, by = OB.clamp(ty - bh - 6, y0 + 2, y1 - bh - 2);
      ctx.fillStyle = 'rgba(10,14,22,.92)'; ctx.strokeStyle = 'rgba(247,147,26,.55)'; ctx.lineWidth = 1;
      rr(ctx, bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();
      txt(ctx, bt, bx + bw / 2, by + bh / 2 + bh * .18, 'center', '#fff', bf, false);
    }
    /* a picture carries its own legend (the page has the buttons under the chart) */
    if (pic) {
      var lx = x0 + 16, ly = y0 + 30 * sc;
      vis.slice().reverse().forEach(function (s) {
        ctx.fillStyle = CYC[s.cur ? 5 : s.k]; ctx.fillRect(lx, ly - 6 * sc, 22 * sc, (s.cur ? 4 : 3) * sc);
        txt(ctx, cycName(s), lx + 30 * sc, ly, 'left', '#e8edf5', '700 ' + Math.round(15 * sc / 1.4) + 'px ' + fam(1).slice(4), RTL);
        ly += 22 * sc;
      });
    }
    return { x0: x0, x1: x1, y0: y0, y1: y1, span: span, W: W, H: Hh };
  }
  function cycName(s) { return (s.cur ? T('ep_now') + ' · ' : '') + T('ep_cycle', { n: OB.loc(s.k) }) + ' · ' + L(String(yearOf(s.p))); }
  function evText(s) {                                          /* a cycle's own numbers under its name */
    var ev = s.ev;
    if (S.al === 'top') {
      if (!ev) return '';
      return ovLabel(ev.r) + ' · ' + T('ep_dayn', { n: OB.loc(ev.day) }) + (ev.done ? '' : ' · ' + T('ep_sofar'));
    }
    if (s.cur && !ev) return L(EP.px(s.base)) + ' · ' + T('ep_dayn', { n: OB.loc(s.n) }) + ' · ' + T('ep_sofar');
    return ev ? ovLabel(ev.r) + ' · ' + T('ep_dayn', { n: OB.loc(ev.day) }) : '';
  }
  function ovHead() {                                           /* the sentence over the chart and the cycles under it */
    var O = V.ov, hd = $('#ep-ovh', V.el), lg = $('#ep-ovl', V.el); if (!O || !hd || !lg) return;
    var cur = O.cur, out = [];
    if (S.al !== 'halving' && O.best) out.push(T(S.al === 'top' ? 'ep_pat_top' : 'ep_pat_bottom', { k: OB.loc(O.best.k), y: L(String(yearOf(O.series.filter(function (s) { return s.k === O.best.k; })[0].p))), pct: L(O.best.pct + '%'), n: OB.loc(O.best.days) }));
    else if (S.al === 'bottom' && cur) out.push(T('ep_pat_early', { n: OB.loc(cur.n) }));
    if (O.win && cur) {
      if (S.al === 'top') out.push(T('ep_pat_win_top', { a: OB.loc(O.win.a), b: OB.loc(O.win.b), d: OB.loc(cur.n), m: OB.loc(O.longer), t: OB.loc(O.nPast) }));
      else if (S.al === 'bottom') out.push(T('ep_pat_win_bottom', { a: OB.loc(O.win.a), b: OB.loc(O.win.b) }));
      else out.push(T('ep_pat_win_halving', { a: OB.loc(O.win.a), b: OB.loc(O.win.b), t: OB.loc(cur.ev ? cur.ev.day : 0), d: OB.loc(cur.n) }));
    }
    hd.innerHTML = out.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
    var mt = {}; O.match.forEach(function (m) { mt[m.k] = m.pct; });
    lg.innerHTML = O.series.slice().reverse().map(function (s) {
      var on = s.cur || S.off.indexOf(String(s.k)) < 0, m = mt[s.k] != null && S.al !== 'halving' ? '<em>' + esc(T('ep_alike', { pct: L(mt[s.k] + '%') })) + '</em>' : '';
      return '<button type="button" class="ep-cy' + (s.cur ? ' cur' : '') + '" data-cy="' + s.k + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + (s.cur ? ' disabled' : '') + ' style="--c:' + CYC[s.cur ? 5 : s.k] + '">' +
        '<b><i></i>' + esc(cycName(s)) + '</b><small>' + esc(evText(s)) + '</small>' + m + '</button>';
    }).join('');
  }
  function hoverOv(ev) {
    var g = V.ovg, tip = $('#ep-tip', V.el), cv = $('#ep-cv', V.el), O = V.ov; if (!g || !tip || !O) return;
    var rc = cv.getBoundingClientRect(), x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    if (x < g.x0 || x > g.x1 || y < g.y0 || y > g.y1) { leave(); return; }
    var day = Math.round((x - g.x0) / (g.x1 - g.x0) * g.span), D = V.D, h = '<b>' + esc(T('ep_dayn', { n: OB.loc(day) })) + ' · ' + esc(T('ep_ov_x_' + S.al)) + '</b>';
    ovVisible().slice().reverse().forEach(function (s) {
      if (day > s.n) return;
      var di = s.p + day;
      h += '<span style="color:' + CYC[s.cur ? 5 : s.k] + '"><i>' + esc(T('ep_cycle', { n: OB.loc(s.k) })) + ' · ' + esc(dateOf(di)) + '</i>' + OB.num(L('$' + OB.fmtP(D.C[di]))) + ' ' + OB.num(ovLabel(s.v[day])) + '</span>';
    });
    tip.innerHTML = h; tip.hidden = false;
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = OB.clamp(x + 14 + tw > g.W ? x - tw - 14 : x + 14, 2, g.W - tw - 2) + 'px';
    tip.style.top = OB.clamp(y - th / 2, 2, g.H - th - 2) + 'px';
    var cl = $('#ep-cross', V.el); cl.hidden = false; cl.style.left = Math.round(x) + 'px'; cl.style.top = g.y0 + 'px'; cl.style.height = (g.y1 - g.y0) + 'px';
  }
  function ovHeight(W) { return Math.round(OB.clamp((w.innerHeight || 800) - (W < 620 ? 330 : 300), W < 620 ? 340 : 400, W < 620 ? 470 : 620)); }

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
    if (S.mode === 'ov') { hoverOv(ev); return; }
    var G = V.geo, tip = $('#ep-tip', V.el), cv = $('#ep-cv', V.el); if (!G || !tip || !V.rows) return;
    var rc = cv.getBoundingClientRect(), x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    var i = Math.floor(y / (G.headH + G.rowH)), r = V.rows[i];
    if (!r || x < G.x0 || x > G.x1 || y - i * (G.headH + G.rowH) < G.headH) { tip.hidden = true; return; }
    var span = spanOf(V.rows), len = S.x === 'days' ? span : r.b - r.a, day = Math.round(r.a + (x - G.x0) / (G.x1 - G.x0) * len), D = V.D;
    if (day < 0 || day > D.last || day > r.b || day < r.a) { tip.hidden = true; return; }
    var s = r.segs.filter(function (q) { return day >= q.a && day <= q.b; })[0];
    var hv = D.hv.concat([D.h5]).filter(function (h) { return h <= day; }).pop(), rows = '<b>' + esc(dateOf(day)) + '</b><span><i>' + esc(T('ep_t_price')) + '</i>' + OB.num(L('$' + OB.fmtP(D.C[day]))) + '</span>';
    if (S.rp && D.R[day] != null) rows += '<span><i>' + esc(T('ep_t_rp')) + '</i>' + OB.num(L('$' + OB.fmtP(D.R[day]))) + '</span>';
    V.mas.forEach(function (M) { if (M.v[day] != null) rows += '<span><i>' + esc(M.k === 'ma' ? T('ep_t_ma') : T('ep_s_' + M.k)) + '</i>' + OB.num(L('$' + OB.fmtP(M.v[day]))) + '</span>'; });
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
    if (S.mode === 'ov') { ctx.save(); ctx.translate(0, top); paintOv(ctx, W, Hh - top - foot, true); ctx.restore(); }
    else {
      var G = layout(W, Hh - top - foot, V.rows.length, true);
      G.gut = 34; G.x0 = 35; G.x1 = W - 14; G.headH = 26; G.rowH = (Hh - top - foot) / V.rows.length - G.headH; G.phone = false;
      ctx.save(); ctx.translate(0, top); paint(ctx, G, V.rows, true); ctx.restore();
    }
    var t1 = T('ep_png_title'), t2 = modeName(S.mode) + ' · ' + (S.log ? T('ep_log') : T('ep_lin')) + ' · ' + OB.fmtDate(V.D.d0 + V.D.last * DAY);
    var hx = RTL ? W - 34 : 34, al = RTL ? 'right' : 'left';
    txt(ctx, t1, hx, top * .48, al, '#fff', '900 ' + (ratio === '45' ? 40 : 38) + 'px ' + fam(2).slice(4), RTL);
    txt(ctx, t2, hx, top * .82, al, '#aab4c4', '600 ' + (ratio === '45' ? 22 : 21) + 'px ' + fam(1).slice(4), RTL);
    txt(ctx, 'entekhab.net', RTL ? 34 : W - 34, top * .56, RTL ? 'left' : 'right', COL.halv, '800 30px "Space Grotesk", Vazirmatn, sans-serif', false);
    txt(ctx, T('ep_png_src'), W / 2, Hh - 16, 'center', '#7f8a9c', '500 17px ' + fam(0).slice(4), RTL);
    cv.toBlob(function (b) {
      if (!b) return;
      var u = URL.createObjectURL(b), a = d.createElement('a');
      a.href = u; a.download = 'entekhab-halving-cycles-' + (S.mode === 'ov' ? 'overlay-' + S.al : S.mode) + '-' + (ratio === '45' ? '4x5' : '16x9') + '.png';
      d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }, 'image/png');
  }

  /* ---------------------------------------------------------------- the sheet of settings */
  var SHOW = ['days', 'big', 'dots', 'halv', 'years', 'today', 'next', 'rp', 'ma128', 'ma', 'ma365', 'mw200'], SHOW_OV = ['win', 'lvl', 'evd'];
  function sheetHtml() {
    return '<div class="ep-sheet" id="ep-sheet" role="dialog" aria-modal="false" aria-labelledby="ep-sh-h" hidden>' +
      '<div class="ep-sh-top"><h2 id="ep-sh-h">' + esc(T('ep_display')) + '</h2><button type="button" class="ep-txt" id="ep-reset">' + esc(T('ep_reset')) + '</button>' +
      '<button type="button" class="ob-ib ob-sm" id="ep-shx" aria-label="' + esc(T('close')) + '">' + OB.icon('close') + '</button></div>' +
      '<div class="ep-sh-sec ep-rw"><span>' + esc(T('ep_x')) + '</span>' + OB.ui.seg('ep-x', [['fit', T('ep_x_fit')], ['days', T('ep_x_days')]], S.x) + '</div>' +
      '<div class="ep-sh-sec ep-ow"><span>' + esc(T('ep_ox')) + '</span>' + OB.ui.seg('ep-ox', [['near', T('ep_ox_near')], ['all', T('ep_ox_all')]], S.ox) + '</div>' +
      '<div class="ep-sh-sec"><span>' + esc(T('ep_show')) + '</span><div class="ep-sw">' + SHOW.concat(SHOW_OV).map(function (k) {
        return '<button type="button" role="switch" class="' + (SHOW_OV.indexOf(k) >= 0 ? 'ep-ow' : 'ep-rw') + '" data-s="' + k + '" aria-checked="' + (S[k] ? 'true' : 'false') + '">' + esc(T('ep_s_' + k)) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="ep-sh-act"><button type="button" class="ep-pill" id="ep-png45">' + OB.icon('camera') + '<span>' + esc(T('ep_png45')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-png169">' + OB.icon('camera') + '<span>' + esc(T('ep_png169')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-link">' + OB.icon('share') + '<span>' + esc(T('share')) + '</span></button>' +
      '<button type="button" class="ep-pill" id="ep-full">' + OB.icon('full') + '<span>' + esc(T('full')) + '</span></button></div></div>';
  }
  function syncSheet() {
    OB.$$('#ep-sheet [data-s]', V.el).forEach(function (b) { b.setAttribute('aria-checked', S[b.getAttribute('data-s')] ? 'true' : 'false'); });
    OB.ui.setSeg(V.el, 'ep-x', S.x); OB.ui.setSeg(V.el, 'ep-ox', S.ox);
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
      '<div class="ep-ov" id="ep-ov" hidden><div class="ep-ov-top">' + OB.ui.seg('ep-al', [['top', T('ep_al_top')], ['bottom', T('ep_al_bottom')], ['halving', T('ep_al_halving')]], S.al, 'ep-al') +
      '</div><p class="ep-ovh" id="ep-ovh" dir="' + (RTL ? 'rtl' : 'ltr') + '"></p></div>' +
      '<div class="ep-rows sk" id="ep-rows"><canvas id="ep-cv" role="img" aria-label=""></canvas><i class="ep-cross" id="ep-cross" hidden></i>' +
      '<div class="ep-tip" id="ep-tip" hidden dir="' + (RTL ? 'rtl' : 'ltr') + '"></div><div class="ep-status" id="ep-status" hidden></div></div>' +
      '<div class="ep-bar" dir="' + (RTL ? 'rtl' : 'ltr') + '">' +
      '<button type="button" class="ep-log" id="ep-log" aria-pressed="' + (S.log ? 'true' : 'false') + '" title="' + esc(T('ep_log_t')) + '">' + esc(T('ep_log')) + '</button>' +
      '<div class="ep-modes-w">' + OB.ui.seg('ep-modes', [['bear', T('ep_m_bear')], ['halving', T('ep_m_halving')], ['next', T('ep_m_next')], ['ov', T('ep_m_ov')]], S.mode, 'ep-modes') + '</div>' +
      '<button type="button" class="ep-chip" id="ep-chip" aria-label="' + esc(T('refresh')) + '"><i class="ep-led"></i><b id="ep-cp" class="ob-n">…</b><small id="ep-cd"></small>' + OB.icon('refresh') + '</button>' +
      '<button type="button" class="ob-ib ep-gear" id="ep-gear" aria-expanded="false" aria-controls="ep-sheet" aria-label="' + esc(T('ep_display')) + '" title="' + esc(T('ep_display')) + '">' + OB.icon('gear') + '</button>' +
      '</div>' + sheetHtml() + '<div class="ep-ovl" id="ep-ovl" dir="' + (RTL ? 'rtl' : 'ltr') + '"></div></div>' +
      '<p class="ob-note">' + T('ep_note') + '</p><p class="ob-note">' + T('ep_ov_note') + '</p><p class="ob-note ob-small">' + T('ep_credit') + '</p>';
    var cv = $('#ep-cv', el);
    cv.addEventListener('mousemove', hover); cv.addEventListener('mouseleave', leave);
    cv.addEventListener('touchstart', function (e) { if (e.touches[0]) hover(e.touches[0]); }, { passive: true });
    cv.addEventListener('touchmove', function (e) { if (e.touches[0]) hover(e.touches[0]); }, { passive: true });
    cv.addEventListener('touchend', function () { setTimeout(leave, 1600); }, { passive: true });
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var seg = b.parentNode && b.parentNode.classList.contains('ob-seg') ? b.parentNode.id : null, v = b.getAttribute('data-v');
      if (seg === 'ep-modes' && v !== S.mode) { S.mode = v; save(); leave(); if (V.D) V.rows = EP.rows(V.D, V.E, S.mode === 'ov' ? 'halving' : S.mode); draw(); url(); }
      else if (seg === 'ep-al' && v !== S.al) { S.al = v; save(); leave(); if (V.D) V.ov = EP.overlay(V.D, V.E, S.al); draw(); url(); }
      else if (seg === 'ep-ox' && v !== S.ox) { S.ox = v; save(); syncSheet(); draw(); }
      else if (b.getAttribute('data-cy')) {
        var cy = b.getAttribute('data-cy');
        S.off = S.off.indexOf(cy) >= 0 ? S.off.split(cy).join('') : S.off + cy; save(); draw();
      }
      else if (seg === 'ep-x' && v !== S.x) { S.x = v; save(); syncSheet(); draw(); }
      else if (b.id === 'ep-log') { S.log = !S.log; save(); syncSheet(); draw(); url(); }
      else if (b.getAttribute('data-s')) { var k = b.getAttribute('data-s'); S[k] = !S[k]; save(); syncSheet(); if (/^m/.test(k)) compute(); draw(); }
      else if (b.id === 'ep-gear') openSheet($('#ep-sheet', el).hidden);
      else if (b.id === 'ep-shx') openSheet(false);
      else if (b.id === 'ep-reset') { var m = S.mode, al2 = S.al; Object.keys(DEF).forEach(function (k2) { S[k2] = DEF[k2]; }); S.mode = m; S.al = al2; save(); syncSheet(); compute(); draw(); }
      else if (b.id === 'ep-chip') { live(); b.classList.add('spin'); setTimeout(function () { b.classList.remove('spin'); }, 900); }
      else if (b.id === 'ep-png45') picture('45');
      else if (b.id === 'ep-png169') picture('169');
      else if (b.id === 'ep-link') OB.ui.share({ by: S.mode === 'next' ? 'nextbull' : S.mode === 'ov' ? 'overlay' : S.mode, al: S.mode === 'ov' ? S.al : null, ox: S.mode === 'ov' && S.ox === 'all' ? 'all' : null, log: S.log ? null : '0', x: S.x === 'days' && S.mode !== 'ov' ? 'days' : null });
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
      u.searchParams.set('by', S.mode === 'next' ? 'nextbull' : S.mode === 'ov' ? 'overlay' : S.mode);
      if (S.mode === 'ov') u.searchParams.set('al', S.al); else u.searchParams.delete('al');
      if (!S.log) u.searchParams.set('log', '0'); else u.searchParams.delete('log');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { }
  }
  function unmount() { V.seq++; clearInterval(V.poll); OB.off('resize', draw); OB.off('visible', onVisible); V.el = null; V.rows = null; V.geo = null; }
  OB.views.epochs = { mount: mount, unmount: unmount };
  OB._ep = { S: S, V: V, picture: picture, paint: paint, paintOv: paintOv, layout: layout, compute: compute };   /* tests/test_obs_cycles.js draws on a stand-in canvas */
})();
