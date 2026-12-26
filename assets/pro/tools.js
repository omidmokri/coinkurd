/* Author: Omid Dabbaghchi Mokri. entekhab.net/market — the tools that open from a button of their own (portfolio, screener, risk
   centre, derivatives desk, seasonality) come with the first press, not with the page: a visitor who only looks at the chart does
   not wait for 140 KB he does not use. Each file puts its real door in the place of the one below. Raise V with any change to one
   of these files. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, V = 5, d = document, st = {};
  var L = { portfolio: ['w_portfolio', 'portfolio'], screener: ['w_screener', 'screener'], riskCentre: ['w_portfolio', 'portfolio', 'w_risk', 'risk'], deriv: ['w_deriv', 'deriv'], season: ['w_season', 'season'] };
  P.xtools = P.xtools || {};
  function home(k) { return k === 'deriv' || k === 'season' ? P.xtools : P; }
  /* → a promise; the files run in the order they are named, each once (the risk centre counts with the portfolio's currencies, P.money);
     a failure is forgotten so the next press asks again */
  function load(k) {
    return Promise.all(L[k].map(function (f) {
      return st[f] = st[f] || new Promise(function (ok, no) { var s = d.createElement('script'); s.src = '/assets/pro/' + f + '.js?v=' + V; s.async = false; s.onload = ok; s.onerror = function () { s.remove(); delete st[f]; no(new Error(f)); }; d.head.appendChild(s); });
    }));
  }
  Object.keys(L).forEach(function (k) {
    var o = home(k), door = o[k] = function () {
      var a = arguments, me = this, A = P.app, slow = setTimeout(function () { if (A) A.toast(P.tr(A.LANG(), 'loading')); }, 900);
      load(k).then(function () { clearTimeout(slow); if (o[k] !== door) o[k].apply(me, a); }, function () { clearTimeout(slow); if (A) A.toast(P.tr(A.LANG(), 'al_eLoad')); });
    };
  });
  P.toolsAll = function () { return Promise.all(Object.keys(L).map(load)); };          /* for the tests */
})();
