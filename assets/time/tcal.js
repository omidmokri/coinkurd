/* entekhab.net /time/ — calendar arithmetic: Jalali (Solar Hijri), Gregorian, lunar Hijri (Iran's official calendar,
   Umm al-Qura and the tabular civil calendar), weekdays and Iran's official holidays. No network, no dependencies.

   Days are counted as Julian Day Numbers (JDN, an integer per civil day), so every conversion goes calendar -> JDN ->
   calendar. Tests: node tests/test_time.js

   Jalali: the algorithm of jalaali-js (https://github.com/jalaali/jalaali-js, MIT License, Copyright (c) 2020 Behrang
   Norouzinia), which follows the astronomical calendar for the years -61 to 3177; ported here.
   Iran's official lunar calendar: month starts from assets/time/hijri-ir.js (scripts/time_hijri_iran.txt says where
   each month comes from: the public-domain qamari record, the Calendar Center's 1405 calendar, then a crescent
   prediction). Outside that table the tabular civil calendar is used and the result is marked as approximate.
   Umm al-Qura: the browser's own Intl calendar 'islamic-umalqura' (falls back to the civil calendar if missing). */
(function (root) {
  'use strict';
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  /* ---------------------------------------------------------------- Gregorian <-> JDN (jalaali-js) */
  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308;
    var gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1, gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { y: gy, m: gm, d: gd };
  }
  function gLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function gMonthLen(y, m) { return m === 2 ? (gLeap(y) ? 29 : 28) : [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }

  /* ---------------------------------------------------------------- Jalali <-> JDN (jalaali-js) */
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  var J_MIN = BREAKS[0], J_MAX = BREAKS[BREAKS.length - 1] - 1;
  function jalCal(jy) {
    var gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm = 0, jump = 0, i;
    for (i = 1; i < BREAKS.length; i += 1) {
      jm = BREAKS[i]; jump = jm - jp;
      if (jy < jm) { break; }
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    var n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) { leapJ += 1; }
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    var march = 20 + leapJ - leapG;
    if (jump - n < 6) { n = n - jump + div(jump + 4, 33) * 33; }
    var leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) { leap = 4; }
    return { leap: leap, gy: gy, march: march };
  }
  function jOk(jy) { return typeof jy === 'number' && isFinite(jy) && jy >= J_MIN && jy <= J_MAX; }
  function jLeap(jy) { return jalCal(jy).leap === 0; }
  function jMonthLen(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : (jLeap(jy) ? 30 : 29); }
  function j2d(jy, jm, jd) { var r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  var J_FIRST = j2d(J_MIN, 1, 1), J_LAST = j2d(J_MAX, 12, jMonthLen(J_MAX, 12));
  function d2j(jdn) {
    if (jdn < J_FIRST || jdn > J_LAST) { return null; }
    var jy = Math.min(d2g(jdn).y - 621, J_MAX), r = jalCal(jy), k = jdn - g2d(r.gy, 3, r.march);
    if (k >= 0) {
      if (k <= 185) { return { y: jy, m: 1 + div(k, 31), d: mod(k, 31) + 1 }; }
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if (r.leap === 1) { k += 1; }
    }
    return { y: jy, m: 7 + div(k, 30), d: mod(k, 30) + 1 };
  }

  /* ---------------------------------------------------------------- tabular (civil) Hijri */
  var CIVIL_EPOCH = 1948439;
  function c2d(y, m, d) { return d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + CIVIL_EPOCH; }
  function d2c(jdn) {
    var y = Math.floor((30 * (jdn - CIVIL_EPOCH - 1) + 10646) / 10631);
    var m = Math.min(12, Math.ceil((jdn - 29 - c2d(y, 1, 1)) / 29.5) + 1);
    if (m < 1) { m = 1; }
    return { y: y, m: m, d: jdn - c2d(y, m, 1) + 1 };
  }
  var civil = {
    id: 'civil',
    toD: function (y, m, d) { return c2d(y, m, d); },
    fromD: function (jdn) { var r = d2c(jdn); r.approx = false; return r; },
    monthLen: function (y, m) { return (m === 12 ? c2d(y + 1, 1, 1) : c2d(y, m + 1, 1)) - c2d(y, m, 1); }
  };

  /* ---------------------------------------------------------------- Iran's official lunar calendar (table) */
  var T = root.EKT_HIJRI_IR, STARTS = null, IDX0 = 0, PRED = 0;
  if (T) {
    STARTS = [T.jdn0]; IDX0 = T.y0 * 12; PRED = T.pred;
    var bits = T.bits, k;
    for (k = 0; k < T.n; k += 1) {
      var nib = parseInt(bits.charAt(k >> 2), 16), len = ((nib >> (k & 3)) & 1) ? 30 : 29;
      STARTS.push(STARTS[k] + len);
    }
  }
  function irIndex(y, m) { return y * 12 + (m - 1) - IDX0; }
  var iran = {
    id: 'iran',
    /* the first day (JDN) of month m of year y, or null outside the table */
    start: function (y, m) { if (!STARTS) { return null; } var i = irIndex(y, m); return i >= 0 && i < STARTS.length - 1 ? STARTS[i] : null; },
    monthLen: function (y, m) { var i = irIndex(y, m); return STARTS && i >= 0 && i < STARTS.length - 1 ? STARTS[i + 1] - STARTS[i] : civil.monthLen(y, m); },
    toD: function (y, m, d) { var s = iran.start(y, m); return s === null ? c2d(y, m, d) : s + d - 1; },
    /* {y, m, d, approx, predicted}: approx = outside the table (tabular civil), predicted = after the official record */
    fromD: function (jdn) {
      if (!STARTS || jdn < STARTS[0] || jdn >= STARTS[STARTS.length - 1]) { var c = d2c(jdn); c.approx = true; c.predicted = false; return c; }
      var lo = 0, hi = STARTS.length - 2;
      while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (STARTS[mid] <= jdn) { lo = mid; } else { hi = mid - 1; } }
      var idx = lo + IDX0;
      return { y: Math.floor(idx / 12), m: idx % 12 + 1, d: jdn - STARTS[lo] + 1, approx: false, predicted: lo >= PRED };
    },
    inTable: function (jdn) { return !!STARTS && jdn >= STARTS[0] && jdn < STARTS[STARTS.length - 1]; },
    officialUntil: function () { return STARTS ? STARTS[PRED] - 1 : null; }
  };

  /* ---------------------------------------------------------------- Umm al-Qura through Intl */
  var UQF = null;
  try {
    UQF = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    if (UQF.resolvedOptions().calendar !== 'islamic-umalqura') { UQF = null; }
  } catch (e) { UQF = null; }
  function jdnDate(jdn) { var g = d2g(jdn), t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(g.y, g.m - 1, g.d); return t; }
  function uqFrom(jdn) {
    if (!UQF) { return null; }
    try {
      var p = UQF.formatToParts(jdnDate(jdn)), o = {}, i;
      for (i = 0; i < p.length; i += 1) { o[p[i].type] = p[i].value; }
      var y = parseInt(o.year || o.relatedYear, 10), m = parseInt(o.month, 10), d = parseInt(o.day, 10);
      return isFinite(y) && isFinite(m) && isFinite(d) ? { y: y, m: m, d: d } : null;
    } catch (e) { return null; }
  }
  var uq = {
    id: 'uq', available: !!UQF,
    fromD: function (jdn) { var r = uqFrom(jdn); if (!r) { r = d2c(jdn); r.approx = true; } else { r.approx = false; } return r; },
    toD: function (y, m, d) {
      var est = c2d(y, m, d), k;
      if (!UQF) { return est; }
      for (k = 0; k <= 4; k += 1) {
        var a = uqFrom(est + k), b = uqFrom(est - k);
        if (a && a.y === y && a.m === m && a.d === d) { return est + k; }
        if (b && b.y === y && b.m === m && b.d === d) { return est - k; }
      }
      return null;
    },
    monthLen: function (y, m) {
      var a = uq.toD(y, m, 1), b = m === 12 ? uq.toD(y + 1, 1, 1) : uq.toD(y, m + 1, 1);
      return a !== null && b !== null ? b - a : civil.monthLen(y, m);
    }
  };
  var HIJRI = { iran: iran, uq: uq, civil: civil };

  /* ---------------------------------------------------------------- weekdays */
  function dow(jdn) { return mod(jdn + 1, 7); }               // 0 = Sunday … 6 = Saturday (as Date.getDay)

  /* ---------------------------------------------------------------- one interface for the three calendars */
  function cal(c, hs) {
    if (c === 'j') { return { toD: j2d, fromD: d2j, monthLen: jMonthLen, ok: jOk }; }
    if (c === 'g') { return { toD: g2d, fromD: d2g, monthLen: gMonthLen, ok: function (y) { return y >= -4000 && y <= 9999; } }; }
    var h = HIJRI[hs] || iran;
    return { toD: h.toD, fromD: h.fromD, monthLen: h.monthLen, ok: function (y) { return y >= 1 && y <= 3000; } };
  }
  /* a day that exists in calendar c (j / g / h), or null */
  function valid(c, y, m, d, hs) {
    if (!isFinite(y) || !isFinite(m) || !isFinite(d) || y !== Math.floor(y) || m !== Math.floor(m) || d !== Math.floor(d)) { return null; }
    var C = cal(c, hs);
    if (!C.ok(y) || m < 1 || m > 12 || d < 1 || d > C.monthLen(y, m)) { return null; }
    var jdn = C.toD(y, m, d);
    if (jdn === null || jdn < J_FIRST || jdn > J_LAST) { return null; }
    var back = C.fromD(jdn);
    return back && back.y === y && back.m === m && back.d === d ? jdn : null;
  }

  /* add n months to y/m/d in calendar c (the day is kept, or the month's last day if it is shorter) */
  function addMonths(c, y, m, d, n, hs) {
    var C = cal(c, hs), t = y * 12 + (m - 1) + n, ny = Math.floor(t / 12), nm = t - ny * 12 + 1;
    return C.toD(ny, nm, Math.min(d, C.monthLen(ny, nm)));
  }
  /* years, months, days from JDN a to JDN b (a <= b), counted in calendar c: the most whole months that fit, then days */
  function ymd(c, a, b, hs) {
    if (b < a) { var r = ymd(c, b, a, hs); r.neg = true; return r; }
    var C = cal(c, hs), f = C.fromD(a), t = C.fromD(b);
    var n = (t.y - f.y) * 12 + (t.m - f.m);
    while (n > 0 && addMonths(c, f.y, f.m, f.d, n, hs) > b) { n -= 1; }
    while (addMonths(c, f.y, f.m, f.d, n + 1, hs) <= b) { n += 1; }
    return { y: Math.floor(n / 12), m: n % 12, d: b - addMonths(c, f.y, f.m, f.d, n, hs), neg: false };
  }

  /* ---------------------------------------------------------------- Iran's official holidays (the law as it stands
     since Jalali 1400; earlier years had a different list, so none are shown for them). Fridays are not in the list. */
  var HOL_FROM = 1400;
  var HOL_J = [[1, 1, 'nowruz'], [1, 2, 'nowruz_h'], [1, 3, 'nowruz_h'], [1, 4, 'nowruz_h'], [1, 12, 'rep'], [1, 13, 'nature'],
    [3, 14, 'kh14'], [3, 15, 'kh15'], [11, 22, 'rev'], [12, 29, 'oil']];
  var HOL_H = [[1, 9, 'tasua'], [1, 10, 'ashura'], [2, 20, 'arbaeen'], [2, 28, 'prophet'], [2, 0, 'reza'], [3, 8, 'askari'],
    [3, 17, 'mawlid'], [6, 3, 'fatima'], [7, 13, 'ali_b'], [7, 27, 'mabath'], [8, 15, 'shaban'], [9, 21, 'ali_m'],
    [10, 1, 'fitr'], [10, 2, 'fitr_h'], [10, 25, 'sadeq'], [12, 10, 'adha'], [12, 18, 'ghadir']];   // day 0 = the month's last day
  var HCACHE = {};
  /* {jdn: [{k, cal, predicted}]} for one Jalali year */
  function holidaysOfYear(jy) {
    if (HCACHE[jy]) { return HCACHE[jy]; }
    var out = {}, a, b, i, hy;
    if (!jOk(jy) || jy < HOL_FROM) { HCACHE[jy] = out; return out; }
    a = j2d(jy, 1, 1); b = j2d(jy, 12, jMonthLen(jy, 12));
    function put(jdn, k, c, pred) { if (jdn < a || jdn > b) { return; } (out[jdn] = out[jdn] || []).push({ k: k, cal: c, predicted: !!pred }); }
    for (i = 0; i < HOL_J.length; i += 1) { put(j2d(jy, HOL_J[i][0], HOL_J[i][1]), HOL_J[i][2], 'j', false); }
    var h1 = iran.fromD(a).y, h2 = iran.fromD(b).y;
    for (hy = h1; hy <= h2; hy += 1) {
      for (i = 0; i < HOL_H.length; i += 1) {
        var hm = HOL_H[i][0], hd = HOL_H[i][1] || iran.monthLen(hy, hm), jdn = iran.toD(hy, hm, hd), r = iran.fromD(jdn);
        if (r.approx) { continue; }
        put(jdn, HOL_H[i][2], 'h', r.predicted);
      }
    }
    HCACHE[jy] = out;
    return out;
  }
  function holidaysOn(jdn) { var j = d2j(jdn); return j ? (holidaysOfYear(j.y)[jdn] || []) : []; }
  /* working days after a up to and including b (Fridays, the chosen extra weekdays and official holidays are off) */
  function workingDays(a, b, extraOff) {
    var s = a < b ? 1 : -1, n = 0, jdn;
    if (a === b) { return 0; }
    for (jdn = a + s; s > 0 ? jdn <= b : jdn >= b; jdn += s) {
      var w = dow(jdn);
      if (w === 5 || (extraOff && extraOff[w]) || holidaysOn(jdn).length) { continue; }
      n += 1;
    }
    return n * s;
  }

  /* week of the Jalali year (weeks start on Saturday; the week holding 1 Farvardin is week 1) */
  function jWeek(jdn) {
    var j = d2j(jdn), first = j2d(j.y, 1, 1), sat = first - mod(dow(first) + 1, 7);
    return Math.floor((jdn - sat) / 7) + 1;
  }
  /* today on the device, as a JDN */
  function today(now) { var t = now || new Date(); return g2d(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
  /* today in a time zone (IANA name), as a JDN */
  function todayIn(tz, now) {
    try {
      var p = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now || new Date()), o = {}, i;
      for (i = 0; i < p.length; i += 1) { o[p[i].type] = p[i].value; }
      return g2d(+o.year, +o.month, +o.day);
    } catch (e) { return today(now); }
  }

  root.EKT = {
    g2d: g2d, d2g: d2g, gLeap: gLeap, gMonthLen: gMonthLen,
    j2d: j2d, d2j: d2j, jLeap: jLeap, jMonthLen: jMonthLen, jOk: jOk, J_MIN: J_MIN, J_MAX: J_MAX, J_FIRST: J_FIRST, J_LAST: J_LAST,
    hijri: HIJRI, civil: civil, iran: iran, uq: uq, dow: dow, cal: cal, valid: valid, addMonths: addMonths, ymd: ymd,
    holidaysOfYear: holidaysOfYear, holidaysOn: holidaysOn, HOL_FROM: HOL_FROM, workingDays: workingDays,
    jWeek: jWeek, today: today, todayIn: todayIn, jdnDate: jdnDate
  };
}(typeof window !== 'undefined' ? window : globalThis));
