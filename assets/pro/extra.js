/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ extras: the options chain (the portfolio is in portfolio.js).
   The options chain reads Deribit's public market data in the visitor's browser (BTC and ETH). */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$;
  function f2(v, dg) { return isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: dg == null ? 2 : dg, minimumFractionDigits: 0 }) : '—'; }

  /* ================================================================ options chain (Deribit, public data) */
  var MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  function expT(s) { var m = /^(\d{1,2})([A-Z]{3})(\d{2})$/.exec(s); return m && MON[m[2]] != null ? Date.UTC(2000 + +m[3], MON[m[2]], +m[1], 8) : NaN; }
  P.options = function (cur) {
    cur = cur === 'ETH' ? 'ETH' : 'BTC';
    var box = h('<div class="pm-opt"><p class="pm-note"></p></div>'); $('p', box).textContent = T('loading');
    A.modal(T('optChain', { c: cur }), box, { wide: true, nofocus: true });
    P.getJSON('https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=' + cur + '&kind=option').then(function (j) {
      var R = j && Array.isArray(j.result) ? j.result : null; if (!R || !R.length) throw 0;
      var by = {}, spot = NaN;
      R.forEach(function (o) {
        var m = /^([A-Z]+)-(\d{1,2}[A-Z]{3}\d{2})-(\d+(?:d\d+)?)-([CP])$/.exec(String(o.instrument_name || '')); if (!m) return;
        var k = parseFloat(m[3].replace('d', '.')), e = by[m[2]] || (by[m[2]] = { t: expT(m[2]), K: {} }), row = e.K[k] || (e.K[k] = { k: k });
        row[m[4]] = { iv: +o.mark_iv, oi: +o.open_interest || 0, vol: +o.volume || 0, px: +o.mark_price };
        if (isFinite(+o.underlying_price) && !isFinite(spot)) spot = +o.underlying_price;
      });
      var exps = Object.keys(by).filter(function (e) { return isFinite(by[e].t); }).sort(function (a, b) { return by[a].t - by[b].t; }), sel = exps[0];
      function draw() {
        var E = by[sel], ks = Object.keys(E.K).map(Number).sort(function (a, b) { return a - b; }), coi = 0, poi = 0, cv = 0, pv = 0;
        ks.forEach(function (k) { var r = E.K[k]; if (r.C) { coi += r.C.oi; cv += r.C.vol; } if (r.P) { poi += r.P.oi; pv += r.P.vol; } });
        /* max pain: the settlement price at which the holders of all open options are paid the least */
        var best = NaN, bestV = Infinity; ks.forEach(function (s0) { var pay = 0; ks.forEach(function (k) { var r = E.K[k]; if (r.C && s0 > k) pay += (s0 - k) * r.C.oi; if (r.P && s0 < k) pay += (k - s0) * r.P.oi; }); if (pay < bestV) { bestV = pay; best = s0; } });
        var atm = ks.reduce(function (a, k) { return Math.abs(k - spot) < Math.abs(a - spot) ? k : a; }, ks[0]), ar = E.K[atm], aiv = ar ? ((ar.C ? ar.C.iv : 0) + (ar.P ? ar.P.iv : 0)) / ((ar.C ? 1 : 0) + (ar.P ? 1 : 0) || 1) : NaN;
        var days = Math.max(0.02, (E.t - Date.now()) / 864e5), em = isFinite(aiv) ? spot * aiv / 100 * Math.sqrt(days / 365) : NaN, mxo = Math.max.apply(null, ks.map(function (k) { var r = E.K[k]; return Math.max(r.C ? r.C.oi : 0, r.P ? r.P.oi : 0); })) || 1;
        var cell = function (o) { return o ? '<td class="pm-num">' + f2(o.oi, 1) + '</td><td class="pm-num">' + f2(o.vol, 1) + '</td><td class="pm-num">' + (isFinite(o.iv) ? o.iv.toFixed(1) : '—') + '</td><td class="pm-num">' + (isFinite(o.px) ? f2(o.px * spot, 0) : '—') + '</td>' : '<td></td><td></td><td></td><td></td>'; };
        box.innerHTML = '<div class="pm-idt">' + exps.map(function (e) { return '<button type="button" class="pm-chip' + (e === sel ? ' on' : '') + '" data-e="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div>' +
          '<div class="pm-btg"><div class="pm-btc"><small>' + esc(T('optSpot')) + '</small><b class="pm-num">' + f2(spot, 0) + '</b></div><div class="pm-btc"><small>' + esc(T('optPC')) + '</small><b class="pm-num">' + (coi ? (poi / coi).toFixed(2) : '—') + '</b></div>' +
          '<div class="pm-btc"><small>' + esc(T('optPain')) + '</small><b class="pm-num">' + f2(best, 0) + '</b></div><div class="pm-btc"><small>' + esc(T('optIV')) + '</small><b class="pm-num">' + (isFinite(aiv) ? aiv.toFixed(1) + '%' : '—') + '</b></div>' +
          '<div class="pm-btc"><small>' + esc(T('optMove')) + '</small><b class="pm-num">' + (isFinite(em) ? '±' + f2(em, 0) + ' <small>(' + (em / spot * 100).toFixed(1) + '%)</small>' : '—') + '</b></div><div class="pm-btc"><small>' + esc(T('optDays')) + '</small><b class="pm-num">' + days.toFixed(1) + '</b></div></div>' +
          '<div class="pm-tw pm-optw"><table class="pm-tbl pm-optt" dir="ltr"><tr><th colspan="4" class="up">CALL</th><th></th><th colspan="4" class="dn">PUT</th></tr><tr><th>OI</th><th>Vol</th><th>IV%</th><th>$</th><th>Strike</th><th>OI</th><th>Vol</th><th>IV%</th><th>$</th></tr>' +
          ks.map(function (k) { var r = E.K[k], co = r.C ? r.C.oi / mxo * 100 : 0, po = r.P ? r.P.oi / mxo * 100 : 0; return '<tr class="' + (k === atm ? 'pm-atm' : '') + (k === best ? ' pm-pain' : '') + '" style="background:linear-gradient(90deg,rgba(52,211,153,.14) ' + co.toFixed(0) + '%,transparent ' + co.toFixed(0) + '%)">' + cell(r.C) + '<td class="pm-num pm-optk"><b>' + f2(k, 2) + '</b></td>' + cell(r.P) + '</tr>'; }).join('') + '</table></div>' +
          '<p class="pm-note">' + esc(T('optNote2')) + '</p>';
        $$('[data-e]', box).forEach(function (b) { b.onclick = function () { sel = b.getAttribute('data-e'); draw(); }; });
        var a = $('.pm-atm', box); if (a && a.scrollIntoView) try { a.scrollIntoView({ block: 'center' }); } catch (e) { }
      }
      draw();
    }).catch(function () { box.innerHTML = ''; var p = h('<p class="pm-note"></p>'); p.textContent = T('optFail'); box.appendChild(p); });
  };
})();
