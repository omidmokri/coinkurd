/* Author: Omid Dabbaghchi Mokri. entekhab.net: what kind of day a date was (Fed decision, CPI, jobs report, monthly options
   expiry, full moon, new moon), for any page. The dates come from /data/day_types.json (scripts/build_daytypes.py); a day is a
   UTC day, like the daily candles they were measured on. No names here: each page has its own words.
     EKDays.load().then(…)      reads the file once; gives the data, or null when it cannot be read
     EKDays.typesOf(ms)         ['fomc','cpi','nfp','opex','full','new'], only those that fit; [] when none fits or nothing is read
     EKDays.covers(ms)          true when the file knows this date (before that, [] would only mean "not known")
     EKDays.stats(type)         the measured line of a type, or null
     EKDays.nyOff(ms) · cmeNext(ms) · fundNext(ms) · quarter(ms)      the clocks of the exchanges
   In node: require() it, then EKDays.use(object). Test: node tests/test_calendar_page.mjs */
(function (g) {
  'use strict';
  var TYPES = ['fomc', 'cpi', 'nfp', 'opex', 'full', 'new'], DAY = 864e5, D = null, SET = {}, LO = 0, HI = {}, going = null;
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  function use(o) {
    D = null; SET = {}; HI = {}; LO = 0;
    if (!o || typeof o !== 'object' || !o.t || typeof o.t !== 'object') return null;
    TYPES.forEach(function (k) {
      SET[k] = {}; HI[k] = 0;
      (Array.isArray(o.t[k]) ? o.t[k] : []).forEach(function (t) {
        if (!fin(t)) return; var d = Math.floor(t * 1000 / DAY);
        SET[k][d] = 1; if (d > HI[k]) HI[k] = d;
      });
    });
    var f = TYPES.map(function (k) { var s = o.stats && o.stats[k]; return s && fin(s.from) ? s.from * 1000 : 0; }).filter(Boolean);
    LO = f.length ? Math.floor(Math.max.apply(null, f) / DAY) : 0;
    D = o; return o;
  }
  function load() {
    if (D) return Promise.resolve(D);
    if (going) return going;
    going = fetch('/data/day_types.json?v=' + Math.floor(Date.now() / 36e5)).then(function (r) { return r.ok ? r.json() : null; }).then(use).catch(function () { return null; }).then(function (r) { if (!r) going = null; return r; });
    return going;
  }
  function typesOf(ms) {
    if (!D || !fin(ms)) return [];
    var d = Math.floor(ms / DAY); return TYPES.filter(function (k) { return SET[k][d] === 1; });
  }
  function covers(ms) {
    if (!D || !fin(ms)) return false; var d = Math.floor(ms / DAY);
    return d >= LO && d <= Math.min(HI.fomc, HI.cpi, HI.nfp);
  }
  function stats(k) { return (D && D.stats && D.stats[k]) || null; }

  /* New York is 4 hours behind UTC from the second Sunday of March, 07:00 UTC, to the first Sunday of November, 06:00 UTC; else 5 */
  function nyOff(ms) {
    var y = new Date(ms).getUTCFullYear(), a = new Date(Date.UTC(y, 2, 8, 7)), b = new Date(Date.UTC(y, 10, 1, 6));
    a = +a + (7 - a.getUTCDay()) % 7 * DAY; b = +b + (7 - b.getUTCDay()) % 7 * DAY;
    return ms >= a && ms < b ? 4 : 5;
  }
  /* Friday 17:00 New York (16:00 Chicago): the end of the exchange's trading week, first one after ms */
  function cmeNext(ms) {
    var d = Math.floor(ms / DAY) * DAY, i, t;
    for (i = 0; i < 9; i++) {
      t = d + i * DAY; if (new Date(t).getUTCDay() !== 5) continue;
      t += (17 + nyOff(t + 20 * 36e5)) * 36e5; if (t > ms) return t;
    }
    return null;
  }
  function fundNext(ms) { return (Math.floor(ms / 288e5) + 1) * 288e5; }                    /* 00:00, 08:00, 16:00 UTC */
  function quarter(ms) { return (new Date(ms).getUTCMonth() + 1) % 3 === 0; }

  g.EKDays = { TYPES: TYPES, load: load, use: use, typesOf: typesOf, covers: covers, stats: stats, data: function () { return D; }, nyOff: nyOff, cmeNext: cmeNext, fundNext: fundNext, quarter: quarter };
})(typeof window !== 'undefined' ? window : globalThis);
