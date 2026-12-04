/* node tests/test_time.js — checks assets/time/tcal.js (the calendar engine of /time/) */
'use strict';
global.window = global;
require('../assets/time/hijri-ir.js');
require('../assets/time/tcal.js');
var E = global.EKT, fails = 0, checks = 0;
function eq(a, b, what) { checks += 1; if (JSON.stringify(a) !== JSON.stringify(b)) { fails += 1; if (fails < 30) { console.log('FAIL', what, JSON.stringify(a), '!=', JSON.stringify(b)); } } }
function parts(fmt, jdn) { var o = {}; fmt.formatToParts(E.jdnDate(jdn)).forEach(function (p) { o[p.type] = p.value; }); return { y: +(o.year || o.relatedYear), m: +o.month, d: +o.day }; }
var PF = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
var CF = new Intl.DateTimeFormat('en-u-ca-islamic-civil-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });

// Gregorian round trip and Date agreement, 1800..2200
var a = E.g2d(1800, 1, 1), b = E.g2d(2200, 12, 31), jdn;
for (jdn = a; jdn <= b; jdn += 1) {
  var g = E.d2g(jdn); eq(E.g2d(g.y, g.m, g.d), jdn, 'g round ' + jdn);
  var t = E.jdnDate(jdn); eq([t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCDay()], [g.y, g.m, g.d, E.dow(jdn)], 'date ' + jdn);
}
// Jalali vs Intl persian 1300..1500 (ICU uses the 33-year arithmetic rule; it agrees with the astronomical one in this span)
a = E.j2d(1300, 1, 1); b = E.j2d(1499, 12, E.jMonthLen(1499, 12));
for (jdn = a; jdn <= b; jdn += 1) {
  var j = E.d2j(jdn); eq(E.j2d(j.y, j.m, j.d), jdn, 'j round ' + jdn);
  if (jdn % 7 === 0) { eq(j, parts(PF, jdn), 'persian ' + jdn); }
}
// known Jalali facts
eq(E.d2j(E.g2d(2026, 3, 21)), { y: 1405, m: 1, d: 1 }, 'nowruz 1405');
eq(E.d2j(E.g2d(2025, 3, 21)), { y: 1404, m: 1, d: 1 }, 'nowruz 1404');
eq(E.d2j(E.g2d(2024, 3, 20)), { y: 1403, m: 1, d: 1 }, 'nowruz 1403');
eq([E.jLeap(1399), E.jLeap(1403), E.jLeap(1404), E.jLeap(1408)], [true, true, false, true], 'jalali leap');
eq(E.d2j(E.g2d(2025, 3, 20)), { y: 1403, m: 12, d: 30 }, 'esfand 30 1403');
eq(E.d2j(E.g2d(1979, 2, 11)), { y: 1357, m: 11, d: 22 }, '22 bahman 1357');
eq(E.valid('j', 1404, 12, 30), null, 'no esfand 30 in 1404');
eq(E.valid('g', 2025, 2, 29), null, 'no feb 29 2025');
eq(E.valid('g', 2024, 2, 29), E.g2d(2024, 2, 29), 'feb 29 2024');
// civil Hijri vs Intl islamic-civil 1950..2100
a = E.g2d(1950, 1, 1); b = E.g2d(2100, 1, 1);
for (jdn = a; jdn <= b; jdn += 3) { var c = E.civil.fromD(jdn); eq([c.y, c.m, c.d], [parts(CF, jdn).y, parts(CF, jdn).m, parts(CF, jdn).d], 'civil ' + jdn); eq(E.civil.toD(c.y, c.m, c.d), jdn, 'civil round ' + jdn); }
// Umm al-Qura round trip 1990..2070
a = E.g2d(1990, 1, 1); b = E.g2d(2070, 1, 1);
for (jdn = a; jdn <= b; jdn += 5) { var u = E.uq.fromD(jdn); eq(E.uq.toD(u.y, u.m, u.d), jdn, 'uq round ' + jdn); }
// Iran table round trip over the whole table
a = E.iran.start(1265, 1); b = E.iran.start(1550, 12) + E.iran.monthLen(1550, 12) - 1;
for (jdn = a; jdn <= b; jdn += 1) { var h = E.iran.fromD(jdn); eq(E.iran.toD(h.y, h.m, h.d), jdn, 'iran round ' + jdn); if (h.d > E.iran.monthLen(h.y, h.m)) { eq(0, 1, 'len ' + jdn); } }
// Iran table vs the public-domain qamari record, when the clone is here
try {
  var lines = require('fs').readFileSync('/home/claude/roozbehp/qamari/consolidated.txt', 'utf8').split('\n'), n = 0;
  lines.forEach(function (l) {
    var m = l.match(/^\*?(\d+)\/(\d+)\s+(\d+)-(\d+)-(\d+)/); if (!m) { return; }
    n += 1; eq(E.iran.start(+m[1], +m[2]), E.g2d(+m[3], +m[4], +m[5]), 'qamari ' + m[1] + '/' + m[2]);
  });
  console.log('qamari months compared:', n);
} catch (e) { console.log('qamari record not here, skipped'); }
// today's reference (Dec 4, 2026)
var d0 = E.g2d(2026, 12, 4);
eq(E.d2j(d0), { y: 1405, m: 9, d: 13 }, 'today jalali');
eq([E.iran.fromD(d0).y, E.iran.fromD(d0).m, E.iran.fromD(d0).d], [1448, 6, 24], 'today iran hijri');
eq(E.dow(d0), 5, 'today is friday');
// 2026 holidays (Iran official Hijri dates, checked against published 1405 calendars)
function holOn(y, m, d) { return E.holidaysOn(E.g2d(y, m, d)).map(function (x) { return x.k; }); }
eq(holOn(2026, 6, 24), ['tasua'], 'tasua 2026'); eq(holOn(2026, 6, 25), ['ashura'], 'ashura 2026');
eq(holOn(2026, 8, 4), ['arbaeen'], 'arbaeen'); eq(holOn(2026, 8, 12), ['prophet'], '28 safar');
eq(holOn(2026, 8, 21), ['askari'], '8 rabi1'); eq(holOn(2026, 8, 30), ['mawlid'], '17 rabi1');
eq(holOn(2026, 11, 13), ['fatima'], 'fatima'); eq(holOn(2026, 12, 23), ['ali_b'], '13 rajab 1448');
eq(holOn(2026, 5, 27), ['adha'], 'adha'); eq(holOn(2026, 6, 4), ['kh14', 'ghadir'], 'ghadir on 14 khordad');
eq(holOn(2026, 3, 11), ['ali_m'], '21 ramadan'); eq(holOn(2026, 1, 17), ['mabath'], 'mabath');
eq(holOn(2026, 3, 21), ['nowruz', 'fitr'], 'nowruz and eid al-fitr 1405'); eq(holOn(2026, 4, 1), ['rep'], '12 farvardin');
eq(E.holidaysOn(E.g2d(2019, 3, 21)).length, 0, 'no holidays before 1400');
// age / distances
eq(E.ymd('g', E.g2d(2000, 1, 31), E.g2d(2000, 2, 29)), { y: 0, m: 1, d: 0, neg: false }, 'jan31->feb29 (month end counts)');
eq(E.ymd('g', E.g2d(2000, 1, 31), E.g2d(2000, 3, 1)), { y: 0, m: 1, d: 1, neg: false }, 'jan31->mar1');
eq(E.ymd('g', E.g2d(1990, 5, 10), E.g2d(2026, 12, 4)), { y: 36, m: 6, d: 24, neg: false }, 'age g');
eq(E.ymd('j', E.j2d(1370, 2, 20), E.j2d(1405, 9, 13)), { y: 35, m: 6, d: 23, neg: false }, 'age j');
eq(E.ymd('g', E.g2d(2026, 12, 4), E.g2d(2025, 12, 4)), { y: 1, m: 0, d: 0, neg: true }, 'neg');
// working days: Sat 1405/9/7 .. Fri 1405/9/13 (no holidays): 6 days; with Thursday off: 5
var s1 = E.j2d(1405, 9, 7); eq(E.dow(s1), 6, '7 azar 1405 is saturday');
eq(E.workingDays(s1 - 1, s1 + 6), 6, 'working week'); eq(E.workingDays(s1 - 1, s1 + 6, { 4: true }), 5, 'thu off');
eq(E.jWeek(E.j2d(1405, 1, 1)), 1, 'week 1');
console.log(checks + ' checks, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
