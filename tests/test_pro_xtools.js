/* /market/ tools (assets/pro/xtools.js): the pure maths behind the ratio chart, the seasonality table and the heatmap.
   Run: node tests/test_pro_xtools.js */
'use strict';
const path = require('path'), fs = require('fs');
global.window = { PRO: {} }; global.document = {};
['xtools.js', 'ratio.js', 'season.js'].forEach(f => new Function('window', 'document', fs.readFileSync(path.join(__dirname, '..', 'assets', 'pro', f), 'utf8'))(global.window, global.document));
const X = global.window.PRO.xcalc; let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } }, near = (a, b, e) => Math.abs(a - b) < (e || 1e-9);
const D = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;

/* combine: only shared times, field by field, high/low hold open and close */
const A = [{ t: 1, o: 10, h: 12, l: 9, c: 11 }, { t: 2, o: 11, h: 15, l: 10, c: 14 }, { t: 4, o: 14, h: 16, l: 13, c: 15 }];
const B = [{ t: 2, o: 2, h: 5, l: 1, c: 2 }, { t: 3, o: 2, h: 3, l: 2, c: 3 }, { t: 4, o: 0, h: 4, l: 3, c: 5 }];
let r = X.combine(A, B, '/');
ok(r.length === 1 && r[0].t === 2, 'ratio keeps shared times and drops a division by zero: ' + JSON.stringify(r));
ok(near(r[0].o, 5.5) && near(r[0].c, 7) && r[0].h === 10 && r[0].l === 3, 'ratio fields ' + JSON.stringify(r[0]));
ok(r[0].h >= Math.max(r[0].o, r[0].c) && r[0].l <= Math.min(r[0].o, r[0].c), 'ratio high/low hold open and close');
r = X.combine(A, B, '-');
ok(r.length === 2 && r[0].o === 9 && r[0].c === 12 && r[0].h === 12 && r[0].l === 9 && r[1].o === 14 && r[1].c === 10, 'spread ' + JSON.stringify(r));
ok(X.combine([], B, '/').length === 0 && X.combine(A, [], '-').length === 0, 'empty legs');

/* months: Jan 100 -> Feb 110 -> Mar 99; a gap month breaks the chain; the running month is left out */
const bars = [];
const put = (y, m, d, c) => bars.push({ t: D(y, m, d), o: c, h: c, l: c, c });
put(2023, 12, 30, 90); put(2024, 1, 2, 95); put(2024, 1, 31, 100); put(2024, 2, 1, 105); put(2024, 2, 29, 110); put(2024, 3, 28, 99);
put(2024, 5, 31, 120); put(2024, 6, 28, 132); put(2025, 1, 31, 200); put(2025, 2, 27, 190); put(2025, 3, 5, 500);
const M = X.months(bars, D(2025, 3, 10));
ok(near(M.years[2024][0], (100 / 90 - 1) * 100) && near(M.years[2024][1], 10) && near(M.years[2024][2], -10), 'monthly returns 2024 ' + JSON.stringify(M.years[2024].slice(0, 3)));
ok(M.years[2024][3] === null && M.years[2024][4] === null && near(M.years[2024][5], 10), 'a missing month breaks the chain, the next pair counts');
ok(M.years[2025][0] === null && near(M.years[2025][1], -5) && M.years[2025][2] === null, 'no return across a gap, and the running month is left out ' + JSON.stringify(M.years[2025].slice(0, 3)));
ok(M.stats[1].n === 2 && near(M.stats[1].avg, 2.5) && near(M.stats[1].med, 2.5) && near(M.stats[1].win, 50), 'February stats ' + JSON.stringify(M.stats[1]));
ok(M.stats[3].n === 0 && M.stats[3].avg === null, 'a month with no data has no stats');
const S = X.stat([3, -1, 2]); ok(S.n === 3 && near(S.med, 2) && near(S.avg, 4 / 3) && near(S.win, 200 / 3), 'stat');

/* weekdays: 2024-01-01 is a Monday */
const wb = []; let c = 100;
for (let i = 0; i < 28; i++) { const t = D(2024, 1, 1) + i * 86400, wd = new Date(t * 1000).getUTCDay(); c *= wd === 2 ? 1.02 : wd === 5 ? 0.99 : 1; wb.push({ t, c }); }
wb.push({ t: D(2024, 3, 1), c: c * 3 });                                    /* after a gap: not counted */
const W = X.weekdays(wb);
ok(near(W[2].avg, 2, 1e-6) && W[2].win === 100 && W[2].n === 4 && near(W[5].avg, -1, 1e-6) && W[5].win === 0 && near(W[3].avg, 0), 'weekday stats');
ok(W.reduce((s, x) => s + x.n, 0) === 27, 'the jump across the gap is left out');

/* years, their lines on one axis, their average (Omid Dabbaghchi Mokri) */
const yb = []; for (let t = D(2022, 6, 1), p = 100; t <= D(2025, 3, 10); t += 86400) { const y = new Date(t * 1000).getUTCFullYear(); p *= y === 2023 ? 1.001 : y === 2024 ? 0.999 : 1; yb.push({ t, o: p, c: p }); }
const YR = X.years(yb, D(2025, 3, 10));
ok(YR.map(q => q.y + ':' + q.part).join() === '2022:first,2023:null,2024:null,2025:run', 'first and running years are marked ' + YR.map(q => q.part));
ok(near(YR[1].r, (Math.pow(1.001, 365) - 1) * 100, 1e-6) && near(YR[2].r, (Math.pow(0.999, 366) - 1) * 100, 1e-6), 'a year from the last close before it, a leap year with its 366 days');
const YL = X.yearLines(yb, YR); ok(YL[2023][0][0] === 0 && YL[2023][0][1] === 0 && near(YL[2023][YL[2023].length - 1][0], 12) && near(YL[2023][YL[2023].length - 1][1], YR[1].r, 1e-9) && YL[2022][0][0] > 5, 'lines start at zero, the first year where its candles start');
const AV = X.avgLine([YL[2023], YL[2024]]); ok(near(AV[AV.length - 1][1], (YR[1].r + YR[2].r) / 2, 1e-9) && AV[0][1] === 0 && X.avgLine([YL[2023]]).length === 0, 'the average line');
ok(near(X.yx(D(2024, 2, 29)), 2) && near(X.yx(D(2023, 2, 28)), 2) && near(X.yx(D(2023, 7, 31)), 7), 'every month ends at the same place in every year');
const RU = X.months(yb, D(2025, 3, 10)); ok(RU.run && RU.run.y === 2025 && RU.run.m === 2 && X.months(yb, D(2025, 3, 10), 2024, 2024).stats[0].n === 1, 'the running month stands apart; chosen years only');
const hb = []; for (let i = 0; i < 24 * 30; i++) hb.push({ t: D(2024, 1, 1) + i * 3600, o: 100, c: i % 24 === 7 ? 101 : 100 }); const HH = X.hours(hb, () => 3600 * 3.5); ok(near(HH[10].avg, 1) && HH[7].avg === 0, 'hours in a zone half an hour off'); ok(X.clear({ n: 100, avg: 1, sd: 0 }) === false && X.clear({ n: 5, avg: 9, sd: 1 }) === false && X.clear({ n: 100, avg: 1, sd: 4 }) && !X.clear({ n: 100, avg: 0.5, sd: 4 }), 'what stands out from chance');

/* formulas */
const F = s => /^[A-Z]+$/i.test(s) && s.toUpperCase() !== 'NOPE' ? s.toUpperCase() : null, val = (s, V) => X.val(X.parse(s, F).ast, V), V = { A: 6, B: 3, C: 2 }, bad = s => { try { X.parse(s, F); return 'ok'; } catch (e) { return e.k; } };
ok(val('A/B/C', V) === 1 && val('A/(B/C)', V) === 4 && val('A-B-C', V) === 1 && val('A-(B-C)', V) === 5 && val('-A+B*C', V) === 0 && val('2*(A+B)−1', V) === 17 && val('a×۲÷٣', V) === 4 && val('1/A', V) === 1 / 6, 'order of the signs, brackets, Persian digits');
ok(['', 'A/', '(A', 'A)', 'A B/', 'NOPE/A', '3', 'A//B', 'A+B+C+D+E+F+G', '1.2.3*A'].map(bad).join() === 'empty,end,end,syn,sym,sym,one,syn,many,num', 'what is wrong is told apart: ' + ['', 'A/', '(A', 'A)', 'A B/', 'NOPE/A', '3', 'A//B', 'A+B+C+D+E+F+G', '1.2.3*A'].map(bad));
ok(['A/(B/C)', '(A+B)/2', 'A-(B-C)', '-A*B', 'A*(B+C)-1'].every(s => { const a = X.parse(s, F).ast, t = X.flat(a).map(q => q.s || (q.n != null ? q.n : q.o === 'neg' ? '-' : q.o)).join(''); return t === s; }), 'written back with no bracket too many or too few');
const m3 = X.mix(X.parse('A-2*B+C', F).ast, { A: [{ t: 1, o: 9, h: 10, l: 8, c: 9 }, { t: 3, o: 9, h: 12, l: 8, c: 10 }], B: [{ t: 2, o: 1, h: 1, l: 1, c: 1 }, { t: 3, o: 1, h: 2, l: 1, c: 2 }], C: [{ t: 3, o: 1, h: 1, l: 1, c: 1 }] }); ok(m3.length === 1 && m3[0].o === 8 && m3[0].c === 7 && m3[0].h === 9 && m3[0].l === 7, 'three markets, on the one time they share');
const pb = Array.from({ length: 40 }, (_, i) => ({ t: i, c: i < 39 ? 10 + i % 2 : 13 })), pl = X.place(pb, 40); ok(pl.pc === 100 && pl.z > 3 && pl.n === 40 && X.place(pb.slice(0, 5), 40) === null && X.place(pb.map(b => ({ c: 5 })), 20).z === null, 'place among the last closes');
ok(near(X.corr(pb.map((b, i) => ({ t: i, c: 10 + Math.sin(i) })), pb.map((b, i) => ({ t: i, c: 1 / (10 + Math.sin(i)) })), 30).r, -1, 1e-9), 'correlation');

/* treemap: fills the box, areas in proportion, nothing outside or overlapping */
const items = [50, 20, 10, 8, 6, 3, 2, 1].map(v => ({ v })), T = X.treemap(items, 400, 300);
ok(T.length === items.length, 'every item placed');
ok(near(T.reduce((s, q) => s + q.w * q.h, 0), 400 * 300, 1e-6), 'the tiles cover the box');
ok(T.every(q => near(q.w * q.h, items[q.i].v / 100 * 120000, 1e-6)), 'area in proportion to value');
ok(T.every(q => q.x >= -1e-9 && q.y >= -1e-9 && q.x + q.w <= 400 + 1e-6 && q.y + q.h <= 300 + 1e-6), 'inside the box');
let over = 0; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6) over++; }
ok(over === 0, 'no overlap');
ok(Math.max(...T.map(q => Math.max(q.w / q.h, q.h / q.w))) < 6, 'tiles stay near square');
ok(X.treemap([], 10, 10).length === 0 && X.treemap([{ v: 1 }], 0, 10).length === 0, 'nothing to draw');
console.log('test_pro_xtools.js: ' + n + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
