/* the trade decision journal: cleaning stored entries, the stats by mood, setup and plan, and the move since */
global.window = {}; require('../assets/pro/journal.js'); var P = window.PRO, n = 0, bad = 0;
function near(a, b, tol, what) { n++; if (!(Math.abs(a - b) <= (tol == null ? 1e-9 : tol))) { bad++; console.log('FAIL', what, 'got', a, 'want', b); } }
function is(a, b, what) { n++; if (a !== b) { bad++; console.log('FAIL', what, 'got', a, 'want', b); } }
var raw = [
  { id: 'a', at: 1, sym: 'BTC', act: 'enter', side: 'long', px: 100, mood: 'fomo', setup: 'breakout', plan: 'n', conf: 80, r: -1 },
  { id: 'b', at: 2, sym: 'BTC', act: 'enter', side: 'long', px: 100, mood: 'fomo', setup: 'breakout', plan: 'n', conf: 90, r: -0.5 },
  { id: 'c', at: 3, sym: 'ETH', act: 'enter', side: 'short', px: 50, mood: 'fomo', setup: 'news', plan: 'y', r: 0.3 },
  { id: 'd', at: 4, sym: 'ETH', act: 'enter', side: 'long', px: 50, mood: 'calm', setup: 'pullback', plan: 'y', r: 2 },
  { id: 'e', at: 5, sym: 'SOL', act: 'skip', side: 'long', px: 20, mood: 'calm' },
  { id: 'f', at: 6, sym: 'BTC', act: 'nope' },                                   /* unknown decision: dropped */
  { id: 'g', at: 7, sym: '<x>', act: 'enter' },                                  /* bad symbol: dropped */
  { id: 'h', at: 8, sym: 'BTC', act: 'exit', side: 'long', px: 110, mood: 'zen', conf: 300, plan: 'maybe', why: 'x'.repeat(400), r: '' }];
var L = P.djClean(raw, /^[A-Z0-9]{1,12}$/);
is(L.length, 6, 'kept'); is(L[5].mood, '', 'unknown mood cleared'); is(L[5].conf, null, 'confidence out of range'); is(L[5].plan, '', 'unknown plan'); is(L[5].why.length, 280, 'reason cut'); is('r' in L[5], false, 'empty result is no result');
var s = P.djStats(L);
is(s.n, 4, 'trades with a result'); is(s.all, 6, 'all decisions'); near(s.win, 50, 1e-9, 'win rate'); near(s.r, 0.8, 1e-9, 'sum R'); near(s.avg, 0.2, 1e-9, 'avg R');
var fomo = s.mood.filter(function (g) { return g.k === 'fomo'; })[0];
is(fomo.n, 3, 'fomo trades'); near(fomo.avg, -0.4, 1e-9, 'fomo avg'); near(fomo.win, 100 / 3, 1e-9, 'fomo win');
is(s.worst && s.worst.k, 'fomo', 'fomo is what cost the most'); near(s.planGap, 1.15 - (-0.75), 1e-9, 'plan followed vs not');
is(s.mood[0].k, 'fomo', 'most used mood first');
near(P.djSince({ px: 100, side: 'long' }, 110), 10, 1e-9, 'long since'); near(P.djSince({ px: 100, side: 'short' }, 110), -10, 1e-9, 'short since'); is(P.djSince({ px: null }, 10), null, 'no price');
is(P.djStats([]).win, null, 'empty');
console.log('test_pro_journal.js: ' + n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
