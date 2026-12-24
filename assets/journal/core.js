/* Author: Omid Dabbaghchi Mokri. entekhab.net — /journal/: the arithmetic of the trade journal. Pure functions, no page and no network,
   so every figure can be checked by hand (node tests/test_journal.js).

   A trade: {id, t0, t1 (ms, UTC; t0 null when only a day is known), y (coin or instrument), yr (as written in the file),
     s (1 long, −1 short), q, e, x (average entry and exit), sl (the FIRST stop), tp, f (fees paid), u (funding, + received),
     g (gross result in money when the file gives it), rr (a result given only in R), k ('l' real, 'p' paper, 'b' back-test),
     src, pb (playbook), tg [tags], st (style), md (mood), cv (sureness 1–5), nt, pl (plan), rk (risk % when taken),
     lo, hi (lowest and highest price while open), hs (state of lo/hi), af {b, h, x} (after the exit), rv (reviewed)}
   Definitions:
     gross  = the file's own figure, or s·(x − e)·q
     net    = gross − fees + funding
     1R     = |e − sl| · q · m, where m = gross ÷ (s·(x − e)·q) is the instrument's contract size when the file shows it (1 otherwise)
              with no stop: the journal's own "money I risk on a trade", if the visitor set one; otherwise R stays empty
     R      = net ÷ 1R
     heat   = the worst price while open, in R (≤ 0)        run = the best price while open, in R (≥ 0)
     expectancy = mean R      profit factor = sum of wins ÷ sum of losses (in R)      SQN = √min(n,100) · mean ÷ sd
     P(edge) = the chance that the true mean of R is above zero: Student t with n − 1 degrees of freedom at mean ÷ (sd ÷ √n)
     Kelly  = the share f of capital that maximises the mean of ln(1 + f·R) over the visitor's own results; the page suggests a quarter
     maximum drawdown = the deepest fall of the running sum of R from its last high
   Money and R are never estimated: what cannot be worked out stays empty and is counted as such. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JX = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var J = {}, MIN = 6e4, HR = 36e5, DAY = 864e5;

  /* ---------------------------------------------------------------- numbers and dates as people and exchanges write them */
  function latin(s) {
    return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; })
      .replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u2212\u2013]/g, '-').replace(/[\u200c-\u200f\u202a-\u202e\ufeff\u00a0]/g, ' ').trim();
  }
  J.latin = latin;
  /* 1,234.56 · 1.234,56 · 0,25 · (12.3) · -0.5 USDT · $1 200 → a number, or NaN. dec: ',' when the file's decimals are commas */
  J.num = function (v, dec) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = latin(v).replace(/^([$€£])\s*\((.*)\)$/, '($1$2)'), neg = /^\(.*\)$/.test(s); if (neg) s = s.slice(1, -1);
    s = s.replace(/^([-+]?)\s*[$€£]\s*/, '$1'); if (!/^[-+]?[\d.,]+e[-+]?\d+$/i.test(s)) s = s.replace(/(\d)(\s*(%|[A-Za-z$€£][\w$€£./-]*|تومان|ریال|تتر)|\s+\d+[A-Z][A-Z0-9]*)$/, '$1');
    s = s.replace(/(\d)\s+(?=\d{3}(\D|$))/g, '$1');
    if (!/^[-+]?[\d.,]*\d[\d.,]*(e[-+]?\d+)?$/i.test(s)) return NaN;
    if (/e/i.test(s)) { var x = parseFloat(s); return neg ? -x : x; }
    var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
    if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c >= 0) s = dec === ',' ? s.replace(',', '.') : (/^[-+]?[1-9]\d{0,2}(,\d{3})+$/.test(s) || s.split(',').length > 2) ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (d >= 0 && s.split('.').length > 2) s = s.replace(/\./g, '');
    var n = parseFloat(s); return isFinite(n) ? (neg ? -n : n) : NaN;
  };
  /* solar hijri → gregorian (the 33-year arithmetic, exact for 1206–1498) */
  J.j2g = function (jy, jm, jd) {
    jy += 1595; var days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor((jy % 33 + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    var gy = 400 * Math.floor(days / 146097); days %= 146097;
    if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
    gy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    var gd = days + 1, ml = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], gm = 1;
    for (; gm < 13 && gd > ml[gm]; gm++) gd -= ml[gm];
    return [gy, gm, gd];
  };
  J.g2j = function (gy, gm, gd) {
    var a = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], g2 = gm > 2 ? gy + 1 : gy;
    var days = 355666 + 365 * gy + Math.floor((g2 + 3) / 4) - Math.floor((g2 + 99) / 100) + Math.floor((g2 + 399) / 400) + gd + a[gm - 1];
    var jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053; jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    return days < 186 ? [jy, 1 + Math.floor(days / 31), 1 + days % 31] : [jy, 7 + Math.floor((days - 186) / 30), 1 + (days - 186) % 30];
  };
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  /* o.dmy: 03/04/2026 is 3 April · o.off: minutes east of UTC of the file's clock (ignored when the text carries its own zone) */
  J.time = function (v, o) {
    o = o || {};
    if (v == null || v === '') return NaN;
    if (typeof v === 'number' || /^\d{10}(\.\d+)?$|^\d{13}$|^\d{16}$/.test(latin(v))) {
      var n = +latin(v); if (n > 1e15) n /= 1e3; else if (n < 1e11 && n > 1e8) n *= 1e3;
      if (n > 2e4 && n < 8e4) return Math.round((n - 25569) * DAY) - (o.off || 0) * MIN;             /* a spreadsheet's day number */
      return n > 9e11 && n < 4.2e12 ? n : NaN;
    }
    var s = latin(v).replace(/\s+/g, ' '), m, y, mo, d, h = 0, mi = 0, se = 0, ms = 0, rest = '', off = null;
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(.*)$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4]; }
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(.*)$/.exec(s))) {
      y = +m[3]; if (m[3].length === 2) { if (+m[1] > 23 && +m[1] < 40 && +m[3] <= 31) { y = 2000 + +m[1]; mo = +m[2]; d = +m[3]; } else y += 2000; }
      if (mo == null) { if (o.dmy) { d = +m[1]; mo = +m[2]; } else { mo = +m[1]; d = +m[2]; } if (mo > 12 && d <= 12) { var w = mo; mo = d; d = w; } }
      rest = m[4];
    } else if ((m = /^(?:[a-z]{3,9},? )?([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})(.*)$/i.exec(s))) { mo = MON[m[1].toLowerCase()]; d = +m[2]; y = +m[3]; rest = m[4]; }
    else if ((m = /^(?:[a-z]{3,9},? )?(\d{1,2})[ -]([a-z]{3})[a-z]*[ -,]+(\d{4}|\d{2})(.*)$/i.exec(s))) { mo = MON[m[2].toLowerCase()]; d = +m[1]; y = +m[3]; if (y < 100) y += 2000; rest = m[4]; }
    else return NaN;
    if (!mo || mo > 12 || d < 1 || d > 31) return NaN;
    if (y >= 1300 && y < 1500) { var g = J.j2g(y, mo, d); y = g[0]; mo = g[1]; d = g[2]; }
    if (y < 2000 || y > 2100) return NaN;
    if ((m = /(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,6}))?)?\s*([ap]\.?m\.?)?/i.exec(rest))) {
      h = +m[1]; mi = +m[2]; se = +(m[3] || 0); ms = m[4] ? Math.round(+('0.' + m[4]) * 1e3) : 0;
      if (m[5]) { if (/^p/i.test(m[5]) && h < 12) h += 12; if (/^a/i.test(m[5]) && h === 12) h = 0; }
      var z = rest.slice(m.index + m[0].length); m = /^\s*(?:\(?(?:utc|gmt)\)?)?\s*([-+])(\d{1,2}):?(\d{2})?/i.exec(z);
      if (m) off = (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)); else if (/^\s*(z|\(?utc\)?|\(?gmt\)?)\b/i.test(z)) off = 0;
    }
    if (h > 23 || mi > 59) return NaN;
    return Date.UTC(y, mo - 1, d, h, mi, se, ms) - (off == null ? (o.off || 0) : off) * MIN;
  };
  /* does a column of dates written a/b/yyyy put the day first? null: nothing in it decides */
  J.dayFirst = function (list) {
    var a = 0, b = 0; list.forEach(function (v) { var m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(latin(v)); if (!m) return; if (+m[1] > 12) a++; if (+m[2] > 12) b++; });
    return a && !b ? true : b && !a ? false : null;
  };

  /* ---------------------------------------------------------------- files → a table of cells */
  J.csv = function (txt) {
    txt = String(txt).replace(/^\ufeff/, ''); var sep = null, m = /^sep=(.)\r?\n/i.exec(txt); if (m) { sep = m[1]; txt = txt.slice(m[0].length); }
    if (!sep) {                                                             /* the separator that splits the first lines most evenly */
      var L = txt.split(/\r?\n/).filter(Boolean).slice(0, 30), best = 0;
      [',', ';', '\t', '|'].forEach(function (c) { var k = {}, top = 0; L.forEach(function (l) { var n = l.replace(/"[^"]*"/g, '').split(c).length; if (n > 1) { k[n] = (k[n] || 0) + 1; top = Math.max(top, k[n] * Math.min(n, 12)); } }); if (top > best) { best = top; sep = c; } });
      sep = sep || ',';
    }
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < txt.length; i++) {
      var c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(function (x) { return x.trim(); })) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some(function (x) { return x.trim(); })) rows.push(row);
    return rows.map(function (r) { return r.map(function (x) { return x.trim(); }); });
  };
  /* a zip archive (also what .xlsx is): [{name, data: Uint8Array}] of the entries the filter wants. Sizes are capped, so a crafted
     archive cannot fill the memory. */
  J.unzip = function (buf, want, cap) {
    var u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), end = -1; cap = cap || 6e7;
    for (var i = u.length - 22; i >= 0 && i > u.length - 66000; i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) return Promise.reject(new Error('zip'));
    var n = v.getUint16(end + 10, true), p = v.getUint32(end + 16, true), jobs = [], td = new TextDecoder(), left = cap;
    for (var k = 0; k < n && p + 46 <= u.length && v.getUint32(p, true) === 0x02014b50; k++) {
      var how = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true), name = td.decode(u.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!want(name) || (how !== 0 && how !== 8) || at + 30 > u.length) continue;
      var st = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); jobs.push({ name: name, how: how, raw: u.subarray(st, st + cs) });
    }
    function inflate(j) {
      if (j.how === 0) { left -= j.raw.length; if (left < 0) throw new Error('big'); return { name: j.name, data: j.raw }; }
      var rd = new Blob([j.raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [], size = 0;
      return (function next() { return rd.read().then(function (r) { if (r.done) { var o = new Uint8Array(size), a = 0; parts.forEach(function (x) { o.set(x, a); a += x.length; }); return { name: j.name, data: o }; } size += r.value.length; left -= r.value.length; if (left < 0) { rd.cancel(); throw new Error('big'); } parts.push(r.value); return next(); }); })();
    }
    return jobs.reduce(function (c, j) { return c.then(function (out) { return Promise.resolve(inflate(j)).then(function (r) { out.push(r); return out; }); }); }, Promise.resolve([]));
  };
  function unx(s) { return s.replace(/<[^>]*>/g, '').replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(+d); }).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'); }
  /* the sheets of an .xlsx as tables. Read as text with fixed patterns: nothing in the file is ever run. */
  J.xlsx = function (buf) {
    return J.unzip(buf, function (n) { return /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(n); }).then(function (F) {
      var td = new TextDecoder(), ss = [], sheets = [];
      F.forEach(function (f) { if (/shared/.test(f.name)) (td.decode(f.data).match(/<si\b[^>]*?(?:\/>|>[\s\S]*?<\/si>)/g) || []).forEach(function (x) { ss.push(unx((x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || []).join(''))); }); });
      F.filter(function (f) { return /sheet\d+/.test(f.name); }).sort(function (a, b) { return a.name.length - b.name.length || (a.name < b.name ? -1 : 1); }).forEach(function (f) {
        var rows = [], re = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, m, x = td.decode(f.data);
        while ((m = re.exec(x))) {
          var r = [], cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c, at = 0;
          while ((c = cre.exec(m[1] || ''))) {
            var ref = /\br="([A-Z]+)\d+"/.exec(c[1]), ty = (/\bt="(\w+)"/.exec(c[1]) || [])[1], body = c[2] || '', val = (/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body) || [])[1];
            if (ref) { at = 0; for (var i = 0; i < ref[1].length; i++) at = at * 26 + ref[1].charCodeAt(i) - 64; at--; }
            if (at > 200) break; while (r.length < at) r.push('');
            r[at] = ty === 's' ? (ss[+val] || '').trim() : ty === 'inlineStr' ? unx(body).trim() : val == null ? '' : unx(val).trim(); at++;
          }
          if (r.some(function (z) { return z; })) rows.push(r);
        }
        if (rows.length) sheets.push(rows);
      });
      return sheets;
    });
  };
  /* the tables of an .html report (MetaTrader); cells are read as text, colspan is kept so columns stay in line */
  J.html = function (txt) {
    var out = []; (String(txt).match(/<table\b[\s\S]*?<\/table>/gi) || [String(txt)]).forEach(function (t) {
      var rows = (t.match(/<tr\b[\s\S]*?(?=<\/tr>|<tr\b|$)/gi) || []).map(function (r) {
        var o = []; (r.match(/<t[dh]\b[\s\S]*?(?=<\/t[dh]>|<t[dh]\b|$)/gi) || []).forEach(function (c) { if (/^[^>]*class="?hidden/i.test(c)) return; var n = Math.min(20, +(/^[^>]*colspan="?(\d+)/i.exec(c) || [])[1] || 1); o.push(unx(c).replace(/\s+/g, ' ').trim()); while (--n > 0) o.push(''); }); return o;
      }).filter(function (r) { return r.some(function (z) { return z; }); });
      if (rows.length) out.push(rows);
    });
    return out;
  };

  /* ---------------------------------------------------------------- which column is what. The words exchanges, brokers and people use */
  var W = {
    sym: /^(symbol|contracts?|futures|market|pair|trading ?pair|instrument|ticker|coin|asset|item|product|underlying asset|currency ?pair|نماد|جفت ?ارز|بازار|ارز|رمزارز|دراو|هێما)( name)?$/,
    side: /^(side|direction|dir|position ?side|pos\.? ?side|market ?pos\.?|closing ?direction|trade ?side|transaction ?type|order ?side|type|b\/s|buy\/sell|long\/short|جهت|سمت|نوع|نوع معامله|خرید\/فروش|ئاراستە|جۆر)$/,
    qty: /^(qty|quantity|size|volume|lots?|amount|contracts ?qty|clos(ed|ing) ?(vol(ume)?|size|qty|quantity|amount|position)|(trans)?action ?amount|filled(?: ?(qty|quantity|size|amount|vol(ume)?))?|exec(uted)? ?(qty|quantity|amount)|sz|position ?size|units|size \(qty\)|quantity \(contracts\)|max(imum)? open interest|مقدار|حجم|تعداد|بڕ|قەبارە)$/,
    e: /^((avg\.?|average|mean)? ?(entry|open|opening) ?(price|px|rate)( ?\(?avg\.?\)?)?|entry|entry ?avg\.? ?price|open avg\.? ?price|قیمت ?ورود|میانگین ?ورود|نرخی ?چوونەژوورەوە)$/,
    x: /^((avg\.?|average|mean)? ?(exit|close|closing|closed) ?(price|px|rate)( ?\(?avg\.?\)?)?|exit|close avg\.? ?price|قیمت ?خروج|میانگین ?خروج|نرخی ?دەرچوون)$/,
    p: /^(price|avg\.? ?fill|avg\.? ?(filled? ?)?price|average ?price|(filled?|exec(uted)?|execution|trade|deal|order) ?price|px|avgfillprice|قیمت|نرخ|نرخی)$/,
    t0: /^((open(ed|ing)?|entry|create[d]?|start|bought) ?(time|date|at|on|timestamp|date ?\/ ?time|date\/time)?|time ?opened|date ?opened|زمان ?(ورود|باز ?شدن)|تاریخ ?(ورود|باز ?شدن))$/,
    t1: /^((clos(ed|e|ing)|exit|settlement|filled?\/settlement|end|sold) ?(time|date|at|on|timestamp|date ?\/ ?time|date\/time)|closed|time ?closed|date ?closed|زمان ?(خروج|بسته ?شدن)|تاریخ ?(خروج|بسته ?شدن))$/,
    t: /^(trade ?created ?at|time|date|date ?\/? ?time|date and time|datetime|timestamp|(filled?|exec(uted)?|execution|trade|transaction|deal|order|update[d]?|placing) ?(time|date)|تاریخ|زمان|ساعت|تاریخ و زمان|تاریخ و ساعت|ڕێکەوت|بەروار|کات)$/,
    g: /^((closed|closing|realized|realised|net|gross|total|position)? ?(p ?& ?l|pnl|p\/l|profit( ?(and|\/) ?loss)?|profit|realized ?profit|gain|return)( ?\(?(usd|usdt|usdc|usd₮)\)?)?|closedpnl|سود|سود ?و ?زیان|سود\/زیان|قازانج)$/,
    f: /^((trading|total|transaction|taker|maker|exec(ution)?|open|opening|closing|close)? ?(fees?|commissions?)( ?paid)?( ?\(?(usd|usdt|usdc)\)?)?|comm\.?|کارمزد|کرێ)$/,
    fc: /^(fee ?(coin|currency|token|asset|ccy)|commission ?(asset|currency)|ارز ?کارمزد)$/,
    u: /^((total|accumulated)? ?(funding|swap)( ?(fees?|costs?|rate fee))?|فاندینگ)$/,
    sl: /^(s ?\/ ?l|stop ?-?loss|stop|initial ?stop|sl( ?price)?|stop ?loss ?price|حد ?ضرر|استاپ|سنووری ?زیان)$/,
    tp: /^(t ?\/ ?p|take ?-?profit|target|tp( ?price)?|take ?profit ?price|حد ?سود|تارگت|هدف|ئامانج)$/,
    lo: /^(mae|heat)$/, hi: /^(mfe|run)$/,
    id: /^(trade ?(id|#|no\.?|number)|ticket|deal|order ?(id|no\.?|number)|position ?(id)?|tid|#|شناسه)$/,
    st: /^(status|state|وضعیت)$/,
    nt: /^(notes?|comments?|remarks?|description|signal|entry ?name|یادداشت|توضیح(ات)?|تێبینی)$/,
    tg: /^(tags?|setups?|strategy|playbook|برچسب|ستاپ|استراتژی)$/,
    rr: /^(r|r ?multiple|result ?\(?r\)?|net ?r|r-multiple)$/
  };
  J.FIELDS = Object.keys(W);
  function head(h) { return latin(h).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/_/g, ' ').replace(/\s*\(cont\.?\)/g, '').replace(/\s*\((utc|gmt)[^)]*\)|\((?:local|server)[^)]*\)/g, '').replace(/\s*\b(usdt|usdc|usd)$/, '').replace(/([a-z])\.(?=\s|$)/g, '$1.').replace(/\s+/g, ' ').trim(); }
  function camel(h) { return String(h).replace(/([a-z])([A-Z])/g, '$1 $2'); }
  /* {field: column}. A word met twice is the MetaTrader way: the first time and price are the entry's, the second the exit's */
  J.columns = function (H) {
    var M = {}, dup = {}, tv = H.some(function (h) { return /^trade ?(#|number)$/i.test(latin(h)); });
    H.forEach(function (h, i) {
      var a = head(h), b = head(camel(h)); if (!a) return;
      if (tv && /^(contracts|position size \(qty\)|size \(qty\)|quantity)$/.test(a)) { if (M.qty == null) M.qty = i; return; }
      for (var k in W) if (W[k].test(a) || W[k].test(b)) {
        if (k === 'g' && M.g != null) { if (/net|closed|closing|reali/.test(a) && !/net|closed|closing|reali/.test(head(H[M.g]))) M.g = i; return; }
        /* both an order side and a position side: the first says what was done, the second on which side of the book */
        if (k === 'side' && M.side != null && M.ps == null) { var o1 = head(camel(H[M.side])), pz = /^(position|pos\.?) ?side$/; if (pz.test(b) && /^(order )?side$/.test(o1)) { M.ps = i; return; } if (pz.test(o1) && /^(order )?side$/.test(b)) { M.ps = M.side; M.side = i; return; } }
        if (k === 'side' && M.side != null) { if (/^type$|نوع/.test(head(H[M.side])) || /pos|dir|closing/.test(a)) M.side = i; return; }
        if (k === 'qty' && M.qty != null) { if (/closed|filled|exec/.test(a) && !/closed|filled|exec/.test(head(H[M.qty]))) M.qty = i; return; }
        if (k === 'f' && M.f != null) { M.f2 = i; return; }
        if (M[k] != null) { (dup[k] = dup[k] || []).push(i); return; }
        M[k] = i; return;
      }
    });
    if (M.t != null && dup.t && M.t0 == null) { M.t0 = M.t; M.t1 = dup.t[0]; delete M.t; }
    if (M.p != null && dup.p && M.e == null) { M.e = M.p; M.x = dup.p[0]; delete M.p; }
    if (M.p != null && M.x != null && M.e == null) { M.e = M.p; delete M.p; }
    if (M.t != null && M.t0 != null && M.t1 == null) { M.t1 = M.t; delete M.t; }
    if (M.t != null && M.t1 != null && M.t0 == null && M.e != null) { M.t0 = M.t; delete M.t; }
    if (M.p != null && M.e != null && M.x == null) { M.x = M.p; delete M.p; }
    if (M.e != null && M.x != null) delete M.p;
    return M;
  };
  /* the table's header line: the one of its first 60 lines with the most known words */
  J.findHeader = function (rows) {
    var best = -1, n = 2; rows.slice(0, 60).forEach(function (r, i) { var k = Object.keys(J.columns(r)).length; if (k > n) { n = k; best = i; } }); return { at: best, n: best < 0 ? 0 : n };
  };
  /* names we can tell from a file's own columns; only shown as "looks like", the mapping decides */
  var SIGN = [
    ['Entekhab', ['entekhab_id']], ['Hyperliquid', ['coin', 'dir', 'px', 'sz', 'ntl']], ['Bybit', ['closing direction', 'closed p&l']], ['Bybit', ['contracts', 'closing direction']],
    ['Binance', ['realized profit', 'quote asset']], ['Binance', ['date(utc)', 'pair', 'executed']], ['Binance', ['closing pnl', 'avg. close price']], ['Binance', ['closing pnl', 'max open interest']],
    ['TradingView', ['trade #', 'signal']], ['TradingView', ['fill price', 'placing time', 'order id']], ['MetaTrader', ['volume', 's / l', 't / p', 'swap']], ['MetaTrader', ['ticket', 'item', 's / l']],
    ['NinjaTrader', ['market pos.', 'entry name', 'exit name']], ['Tradovate', ['buyfillid', 'sellfillid']], ['OKX', ['instrument', 'trade type', 'filled price']], ['cTrader', ['opening direction', 'net $']],
    ['Kraken', ['txid', 'ordertxid', 'pair', 'vol']], ['KuCoin', ['tradecreatedat', 'symbol']], ['MEXC', ['futures', 'closing pnl', 'avg entry price']], ['Bitget', ['futures', 'transaction amount', 'realized p/l']]
  ];
  J.looksLike = function (H) {
    var h = H.map(function (x) { return latin(x).toLowerCase(); }); for (var i = 0; i < SIGN.length; i++) if (SIGN[i][1].every(function (w) { return h.some(function (x) { return x === w || x.indexOf(w) === 0; }); })) return SIGN[i][0]; return '';
  };

  /* files of platforms whose columns are plain words carry the platform only in their own name: that name is believed, nothing else */
  var NAMED = [['GMX', /(^|[^a-z])gmx([^a-z]|$)/], ['Variational', /variational/], ['Breakout', /breakout[ _-]?prop|(^|[^a-z])breakout([^a-z]|$)/], ['KCEX', /kcex/], ['Blofin', /blofin/], ['Bitunix', /bitunix/], ['Lighter', /(^|[^a-z])lighter([^a-z]|$)/], ['Crypto Fund Trader', /crypto[ _-]?fund[ _-]?trader|(^|[^a-z])cft([^a-z]|$)/], ['NinjaTrader', /ninja[ _-]?trader/]];
  J.named = function (f) { f = latin(f).toLowerCase(); for (var i = 0; i < NAMED.length; i++) if (NAMED[i][1].test(f)) return NAMED[i][0]; return ''; };

  /* BTCUSDT, BTC-USDT-SWAP, BINANCE:BTCUSDT.P, BTC/USDT:USDT, tBTCUSD, XAUUSD.m → {c: coin, m: instrument, k} */
  var FX = 'EUR|USD|GBP|JPY|AUD|NZD|CAD|CHF|SEK|NOK|PLN|TRY|ZAR|MXN';
  /* indices, oil and silver go by many names; one name each here. "SPX" alone is also a coin, so only the clear forms count */
  var ALIAS = [['US100', /^(US|NAS|NDX|NQ|USTECH|USTEC|NASDAQ)100$|^(NDX|USTEC|USTECH)$/], ['US500', /^(US|SP|SPX)500$/], ['US30', /^(US|DJ|DJI)30$|^DJIA?$/], ['GER40', /^(GER|DE|DAX)(30|40)$|^DAX$/], ['USOIL', /^(US|WTI)OIL$|^X?WTI$|^XTI$|^WTICO$|^SPOTCRUDE$/], ['UKOIL', /^UKOIL$|^BRENT$|^XBR$|^BCO$|^SPOTBRENT$/]];
  function alias(z) { z = z.replace(/(USDT|USDC|USD|CASH|SPOT)$/, ''); for (var i = 0; i < ALIAS.length; i++) if (ALIAS[i][1].test(z)) return ALIAS[i][0]; return ''; }
  J.sym = function (raw) {
    var s = latin(raw).toUpperCase().replace(/:(USDT|USDC|USD)$/, '').replace(/^.*:(?=[A-Z0-9]{3})/, '');
    var t = s.replace(/\s+/g, '').replace(/(\.P|[-_ ]?(PERP(ETUAL)?|SWAP|UMCBL|DMCBL|SPBL|SUSDT))$/, '').replace(/[-_]?\d{6}$/, '');
    var z = t.replace(/[^A-Z0-9]/g, ''), m;
    if ((m = new RegExp('^(XAU|XAG)USD').exec(z))) return { c: m[1] + 'USD', k: 'fx' }; if (z === 'GOLD') return { c: 'XAUUSD', k: 'fx' }; if (z === 'SILVER') return { c: 'XAGUSD', k: 'fx' }; if ((m = alias(z))) return { c: m, k: 'c' };
    if ((m = new RegExp('^((' + FX + ')(' + FX + '))[A-Z]{0,3}$').exec(z)) && m[2] !== m[3]) return { c: m[1], k: 'fx' };
    if ((m = /^([A-Z0-9]{2,20}?)[-_/]?(IRT|TMN|IRR)$/.exec(t))) return { c: m[1], k: 'irt' };
    z = z.replace(/M$/, function (x) { return /USDTM$|USDCM$|USDM$/.test(z) ? '' : x; }); if (z === 'XBT') z = 'BTC'; z = z.replace(/^XBT(?=USD)/, 'BTC');
    m = /^([A-Z0-9]{1,20}?)(USDT|USDC|FDUSD|BUSD|TUSD|USDE|USD1|USD)$/.exec(z);
    var c = m ? m[1] : z; if (!c || c.length > 20) return { c: z.slice(0, 20) || '?', k: 'x' };
    return { c: c, k: m || /^[A-Z0-9]{1,12}$/.test(c) ? 'c' : 'x' };
  };
  function side(v, closing) {
    var s = latin(v).toLowerCase(); if (!s) return 0;
    if (/long|لانگ|لۆنگ/.test(s) && !/short|شورت/.test(s)) return 1; if (/short|شورت|شۆرت/.test(s)) return -1;
    var b = /^b$|buy|bid|خرید|کڕین/.test(s) ? 1 : /^[sa]$|sell|ask|فروش|فرۆشتن/.test(s) ? -1 : 0; return closing ? -b : b;
  }
  function hash(s) { var h = 0x811c9dc5, g = 5381; for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); g = Math.imul(g, 33) ^ s.charCodeAt(i); } return (h >>> 0).toString(36) + (g >>> 0).toString(36); }
  J.hash = hash;
  function sig(v) { return v == null || !isFinite(v) ? '' : String(+(+v).toPrecision(8)); }
  J.key = function (t) { return [t.y, t.s, Math.round((t.t0 || t.t1 || 0) / 1000), sig(t.q), sig(t.e)].join('|'); };

  /* what an import does, step by step: cells → trades, with every row it could not use and why.
     o: {map, kind 'trades'|'fills', off, dmy, spot, sym (when the file has none), src, k} */
  J.read = function (rows, o) {
    var M = o.map, bad = [], out = [], H = o.head || [], closing = M.side != null && /closing/.test(head(H[M.side] || '')), C = function (r, k) { return M[k] == null ? '' : r[M[k]]; };
    var dec = null; if (M.p != null || M.e != null) { var col = rows.slice(0, 200).map(function (r) { return latin(C(r, M.p != null ? 'p' : 'e')); }); if (col.some(function (x) { return /^\d+,\d+$/.test(x) && !/^[1-9]\d{0,2},\d{3}$/.test(x); }) && !col.some(function (x) { return /\./.test(x); })) dec = ','; }
    var N = function (r, k) { var v = C(r, k); return v === '' || v == null ? NaN : J.num(v, dec); }, TM = function (r, k) { return J.time(C(r, k), { off: o.off, dmy: o.dmy }); };
    /* a cell that holds something, but not a number: the row is not guessed at */
    var odd = function (v) { v = latin(v).trim(); return v !== '' && !/^([-–—]+|n\/?a|null|none|nan|open|market|ندارد)$/i.test(v) && !isFinite(J.num(v, dec)); }, broke = function (r, K) { return K.some(function (k) { return M[k] != null && odd(r[M[k]] == null ? '' : r[M[k]]); }); };
    var fee = function (r) { var a = N(r, 'f'), b = M.f2 != null ? J.num(r[M.f2], dec) : 0; return (isFinite(a) ? a : 0) + (isFinite(b) ? b : 0); };
    if (o.tv) return tvList(rows, o, M, N, TM, C, bad);
    if (o.kind === 'fills') {
      var F = [];
      rows.forEach(function (r, i) {
        var st = latin(C(r, 'st')).toLowerCase(); if (st && /cancel|reject|expire|new|open|working|لغو/.test(st) && !/filled|partial/.test(st)) return;
        var sy = C(r, 'sym') || o.sym || '', d = C(r, 'side'), b = side(d), p = N(r, 'p'), q = Math.abs(N(r, 'qty')), t = TM(r, M.t != null ? 't' : M.t1 != null ? 't1' : 't0');
        var ds = latin(d).toLowerCase(), op = /open/.test(ds) ? 1 : /close/.test(ds) ? -1 : 0, ls = /long/.test(ds) ? 1 : /short/.test(ds) ? -1 : 0;
        if (op) b = ls * op;                                                   /* "Close Short" buys back */
        else if (M.ps != null && b) { ls = side(C(r, 'ps')); if (/^(long|short)$/i.test(latin(C(r, 'ps')).trim()) && ls) op = b === ls ? 1 : -1; else ls = 0; }
        if (!sy) return bad.push([i, 'sym']); if (!b) return bad.push([i, 'side']); if (!(p > 0)) return bad.push([i, 'price']); if (!(q > 0)) return bad.push([i, 'qty']); if (!isFinite(t)) return bad.push([i, 'time']); if (broke(r, ['f', 'f2', 'g'])) return bad.push([i, 'cell']);
        F.push({ i: i, y: sy, b: b, p: p, q: q, t: t, f: fee(r), fc: latin(C(r, 'fc')).toUpperCase(), g: N(r, 'g'), book: op ? ls : 0, op: op });
      });
      return J.fills(F, { spot: o.spot, src: o.src, k: o.k, bad: bad });
    }
    var agree = 0, seen = 0;
    rows.forEach(function (r, i) {
      var sy = C(r, 'sym') || o.sym || '', sd = M.ps != null && side(C(r, 'ps')) || side(C(r, 'side'), closing), e = N(r, 'e'), x = N(r, 'x'), q = Math.abs(N(r, 'qty')), g = N(r, 'g'), t0 = TM(r, 't0'), t1 = TM(r, M.t1 != null ? 't1' : 't');
      if (!sy && r.filter(Boolean).length < 4) return;                          /* totals and empty lines under a table */
      if (!sy) return bad.push([i, 'sym']);
      if (!(e > 0) || !(x > 0)) return bad.push([i, 'price']);
      if (!sd && isFinite(g) && g !== 0 && x !== e) sd = (x - e) * g > 0 ? 1 : -1;
      if (!sd) return bad.push([i, 'side']);
      if (!(q > 0)) return bad.push([i, 'qty']);
      if (!isFinite(t1) && !isFinite(t0)) return bad.push([i, 'time']);
      if (!isFinite(t0) && M.t0 != null && /\d/.test(latin(C(r, 't0'))) || !isFinite(t0) && M.t0 != null && /[a-z#?]{2}/i.test(latin(C(r, 't0'))) && !/^(n\/?a|null|none|nan)$/i.test(latin(C(r, 't0')).trim())) return bad.push([i, 'time']);
      if (broke(r, ['g', 'f', 'f2', 'u', 'sl', 'tp'])) return bad.push([i, 'cell']);
      if (isFinite(g) && g !== 0 && x !== e) { seen++; if ((x - e) * sd * g > 0) agree++; }
      var f = fee(r), u = N(r, 'u'), t = mk(sy, sd, q, e, x, isFinite(t0) ? t0 : null, isFinite(t1) ? t1 : t0, o);
      if (isFinite(g)) t.g = g; t.f = Math.abs(f) || 0; if (isFinite(u) && u) t.u = u;
      var sl = N(r, 'sl'), tp = N(r, 'tp'); if (sl > 0 && (e - sl) * sd > 0) t.sl = sl; if (tp > 0 && (tp - e) * sd > 0) t.tp = tp;
      var nt = String(C(r, 'nt') || '').slice(0, 300); if (nt) t.nt = nt; var tg = String(C(r, 'tg') || '').slice(0, 60); if (tg) t.tg = [tg];
      out.push(t);
    });
    /* the file's own results say which way "Buy" is meant: many exports name the side that CLOSED the position */
    var flip = !closing && seen >= 3 && agree / seen < 0.2;
    if (flip) { out.forEach(function (t) { t.s = -t.s; if (t.sl && (t.e - t.sl) * t.s <= 0) delete t.sl; if (t.tp && (t.tp - t.e) * t.s <= 0) delete t.tp; t.id = 'i' + hash(J.key(t)); }); agree = seen - agree; }
    if (o.netPnl) out.forEach(function (t) { if (t.g != null) t.g += t.f - (t.u || 0); });      /* the file's figure is already after costs */
    return { trades: out, bad: bad, flip: flip, agree: seen ? agree / seen : null };
  };
  function mk(sy, sd, q, e, x, t0, t1, o) { var z = J.sym(sy), t = { y: z.c, yr: latin(sy).slice(0, 40), mk: z.k, s: sd, q: q, e: e, x: x, t0: t0, t1: t1, f: 0, k: o.k || 'l' }; if (o.src) t.src = o.src; t.id = 'i' + hash(J.key(t)); return t; }
  /* TradingView's list of trades: one line for the entry and one for the exit of each trade number */
  function tvList(rows, o, M, N, TM, C, bad) {
    var by = {}, out = [];
    rows.forEach(function (r, i) {
      var id = latin(C(r, 'id')), ty = latin(C(r, 'side')).toLowerCase(), p = N(r, M.p != null ? 'p' : 'e'), t = TM(r, M.t != null ? 't' : 't0'); if (!id || !/entry|exit|ورود|خروج/.test(ty)) return;
      var z = by[id] = by[id] || { i: i }; if (/entry|ورود/.test(ty)) { z.e = p; z.t0 = t; z.q = Math.abs(N(r, 'qty')); z.s = side(ty); z.nt = C(r, 'nt'); } else { z.x = p; z.t1 = t; z.g = N(r, 'g'); z.st = C(r, 'nt'); if (!z.s) z.s = side(ty); if (!(z.q > 0)) z.q = Math.abs(N(r, 'qty')); }
    });
    Object.keys(by).forEach(function (k) { var z = by[k]; if (/^open$/i.test(z.st || '')) return; if (!(z.e > 0 && z.x > 0)) return bad.push([z.i, 'price']); if (!(z.q > 0)) return bad.push([z.i, 'qty']); if (!isFinite(z.t0) || !isFinite(z.t1)) return bad.push([z.i, 'time']); var t = mk(o.sym || 'BTC', z.s, z.q, z.e, z.x, z.t0, z.t1, o); if (isFinite(z.g)) t.g = z.g; if (z.nt) t.nt = String(z.nt).slice(0, 80); out.push(t); });
    return { trades: out, bad: bad, flip: false, agree: null };
  }
  /* single fills → whole positions, per market (and per side in hedge mode): additions move the average entry, partial closes the
     average exit, a fill that crosses zero closes one position and opens the next. A close whose opening is not in the file is
     rebuilt from its own result when the file gives one, and refused otherwise. Fees in a third coin are counted, not converted. */
  J.fills = function (F, o) {
    var bad = o.bad || [], P = {}, out = [], other = 0, open = 0;
    F.map(function (f, n) { f.n = n; return f; }).sort(function (a, b) { return a.t - b.t || (a.op && b.op ? a.op - b.op : 0) || a.n - b.n; }).forEach(function (f) {
      var K = f.y + '|' + f.book, p = P[K], z = J.sym(f.y), fee = f.f;
      if (f.fc && fee) { if (f.fc === z.c) fee = fee * f.p; else if (!/USD|^IRT$|^TMN$/.test(f.fc)) { other++; fee = 0; } }
      var left = f.q, tiny = f.q * 1e-9;
      if (p && p.s !== f.b) {
        var c = Math.min(left, p.o), sh = c / f.q; p.xv += c * f.p; p.xq += c; p.xs.push([f.p, c]); p.o -= c; p.f += fee * sh; if (isFinite(f.g)) { p.g += f.g * sh; p.gs++; } p.t1 = f.t; p.n++; left -= c; fee *= 1 - sh;
        if (p.o <= p.q * 1e-7) { done(p, f.y); delete P[K]; p = null; }
      } else if (!p && (f.op < 0 || (isFinite(f.g) && f.g !== 0) || (o.spot && f.b < 0))) {
        if (isFinite(f.g) && f.g !== 0) {                                       /* opened before the file starts */
          var s = -f.b, e = f.p - s * f.g / f.q; if (e > 0) { var t = mk(f.y, s, f.q, e, f.p, null, f.t, o); t.g = f.g; t.f = Math.abs(fee) || 0; t.pt = 1; out.push(t); } else bad.push([f.i, 'open']);
        } else bad.push([f.i, 'open']);
        left = 0;
      }
      if (left > tiny) {
        if (!p) p = P[K] = { s: f.b, q: 0, o: 0, ev: 0, xv: 0, xq: 0, f: 0, g: 0, gs: 0, t0: f.t, n: 0, xs: [] };
        p.ev += left * f.p; p.q += left; p.o += left; p.f += fee; p.n++;
      }
    });
    function done(p, y) { var t = mk(y, p.s, p.q, p.ev / p.q, p.xv / p.xq, p.t0, p.t1, o); t.f = p.f; if (p.gs) t.g = p.g; if (p.n > 2) t.n = p.n; var z = parts(p.xs); if (z.length > 1) t.xs = z; out.push(t); }
    Object.keys(P).forEach(function () { open++; });
    return { trades: out.sort(function (a, b) { return a.t1 - b.t1; }), bad: bad, flip: false, agree: null, open: open, other: other };
  };
  /* the closes of one position: same prices together, [[price, share of the position in %]…], the first dozen */
  function parts(L) { var o = [], q = sum(L.map(function (x) { return x[1]; })); L.forEach(function (x) { var l = o[o.length - 1]; if (l && Math.abs(l[0] / x[0] - 1) < 2e-4) { l[0] = (l[0] * l[1] + x[0] * x[1]) / (l[1] + x[1]); l[1] += x[1]; } else o.push([x[0], x[1]]); }); return o.slice(0, 12).map(function (x) { return [+x[0].toPrecision(10), +(100 * x[1] / q).toFixed(2)]; }); }
  /* one call for a table: header, mapping and kind, ready for the preview */
  J.sniff = function (rows, name, loose) {
    var h = J.findHeader(rows);
    /* no known words: the first line with three and more filled cells and no plain numbers is taken for the header, and the visitor says what is what */
    if (h.at < 0 && loose) h.at = rows.slice(0, 60).findIndex(function (r, i) { var z = r.filter(Boolean); return z.length >= 3 && i < rows.length - 1 && !z.some(function (c) { return isFinite(J.num(c)); }); });
    if (h.at < 0) return null;
    var H = rows[h.at], map = J.columns(H), body = rows.slice(h.at + 1), src = J.looksLike(H), nm = src ? '' : J.named(name), tv = map.id != null && /trade ?#|trade number/i.test(H[map.id] || '') && body.slice(0, 6).some(function (r) { return /entry|exit/i.test(r[map.side] || ''); });
    var kind = tv || (map.e != null && map.x != null) || (loose && map.p == null) ? 'trades' : 'fills', tcol = map.t != null ? map.t : map.t1 != null ? map.t1 : map.t0, dmy = tcol == null ? null : J.dayFirst(body.slice(0, 400).map(function (r) { return r[tcol]; }));
    if (src === 'Hyperliquid') dmy = true;
    var sy = ''; if (map.sym == null) { var m = /(?:^|[_ -])([A-Z0-9]{2,12}(?:USDT|USDC|USD|EUR)(?:\.P)?)(?=[_ .-]|$)/.exec(String(name || '').toUpperCase()); if (m) sy = m[1]; }
    /* two-times tables of a buyer and a seller (Tradovate): the earlier side opened the trade */
    var hh = H.map(function (x) { return latin(x).toLowerCase(); }), bp = hh.indexOf('buyprice'), sp = hh.indexOf('sellprice'), bt = hh.indexOf('boughttimestamp'), stt = hh.indexOf('soldtimestamp');
    if (bp >= 0 && sp >= 0 && bt >= 0 && stt >= 0) { body = body.map(function (r) { var long = J.time(r[bt]) <= J.time(r[stt]); return [r[map.sym], long ? 'long' : 'short', r[hh.indexOf('qty')], long ? r[bp] : r[sp], long ? r[sp] : r[bp], long ? r[bt] : r[stt], long ? r[stt] : r[bt], r[hh.indexOf('pnl')]]; }); H = ['Symbol', 'Side', 'Qty', 'Entry price', 'Exit price', 'Open time', 'Close time', 'PnL']; map = J.columns(H); kind = 'trades'; }
    return { head: H, body: body, map: map, kind: kind, src: src || nm, nm: nm, tv: tv, dmy: dmy, sym: sy, utc: H.some(function (x) { return /utc/i.test(x); }), spot: kind === 'fills' && map.g == null && !body.slice(0, 50).some(function (r) { return /open|close|long|short/i.test(map.side == null ? '' : r[map.side]); }) };
  };
  /* Hyperliquid's own list of an address's fills (public, read-only) */
  J.hyper = function (A) {
    return J.fills(A.filter(function (f) { return f && +f.px > 0 && +f.sz > 0 && isFinite(f.time); }).map(function (f, i) {
      var d = String(f.dir || ''), op = /^Open/.test(d) ? 1 : /^Close/.test(d) ? -1 : 0, spot = /^@|\//.test(f.coin) || /^(Buy|Sell)$/.test(d);
      return { i: i, y: String(f.coin).replace(/^k(?=[A-Z])/, '1000'), b: f.side === 'B' ? 1 : -1, p: +f.px, q: +f.sz, t: +f.time, f: +f.fee || 0, fc: String(f.feeToken || 'USDC').toUpperCase(), g: spot || !+f.closedPnl ? NaN : +f.closedPnl, book: 0, op: op };
    }).filter(function (f) { return !/^@/.test(f.y); }), { src: 'Hyperliquid', k: 'l' });
  };

  /* ---------------------------------------------------------------- one trade */
  J.calc = function (t, ru) {
    var mv = t.s * (t.x - t.e) * t.q, gross = t.g != null ? t.g : mv, net = gross - (t.f || 0) + (t.u || 0), m = 1;
    if (t.g != null && Math.abs(mv) > 1e-12 && t.g / mv > 0) { m = t.g / mv; if (Math.abs(m - 1) < 0.02) m = 1; }
    var risk = t.sl > 0 && (t.e - t.sl) * t.s > 0 ? Math.abs(t.e - t.sl) * t.q * m : null, est = false;
    if (t.rr != null) return { net: null, gross: null, risk: null, R: t.rr, m: 1, est: false };
    if (risk == null && ru > 0) { risk = ru; est = true; }
    return { net: net, gross: gross, risk: risk, R: risk > 0 ? net / risk : null, m: m, est: est };
  };
  function inR(t, c, px) { return c.risk > 0 ? t.s * (px - t.e) * t.q * c.m / c.risk : null; }
  J.inR = inR;
  /* heat and run of a trade in R; null when its candles were not read */
  J.hr = function (t, c) {
    if (!(t.lo > 0) || !(t.hi > 0)) return null; var a = inR(t, c, t.s > 0 ? t.lo : t.hi), b = inR(t, c, t.s > 0 ? t.hi : t.lo);
    return a == null ? null : { heat: Math.min(0, a), run: Math.max(0, b) };
  };
  /* prepare a list once: every view reads the same figures */
  J.rows = function (L, jr) {
    return L.map(function (t) { var ru = jr && jr[t.j] ? jr[t.j].ru : 0, c = J.calc(t, ru), h = J.hr(t, c); var af = h && t.af ? inR(t, c, t.af.b) : null; return { t: t, net: c.net, gross: c.gross, risk: c.risk, R: c.R, est: c.est, m: c.m, heat: h ? h.heat : null, run: h ? h.run : null, full: h ? Math.max(h.run, af == null ? 0 : af) : null, at: t.t1 || t.t0 || 0 }; }).sort(function (a, b) { return a.at - b.at || (a.t.id < b.t.id ? -1 : 1); });
  };

  /* ---------------------------------------------------------------- statistics */
  function sum(a) { return a.reduce(function (p, x) { return p + x; }, 0); }
  function mean(a) { return a.length ? sum(a) / a.length : null; }
  function sd(a) { if (a.length < 2) return null; var m = mean(a); return Math.sqrt(sum(a.map(function (x) { return (x - m) * (x - m); })) / (a.length - 1)); }
  function quant(a, p) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), i = (s.length - 1) * p, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); }
  J.sum = sum; J.mean = mean; J.sd = sd; J.q = quant;
  function lgam(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
  function betacf(a, b, x) { var q = a + b, c = 1, d = 1 - q * x / (a + 1); if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; var h = d; for (var m = 1; m <= 300; m++) { var n = 2 * m, k = m * (b - m) * x / ((a - 1 + n) * (a + n)); d = 1 + k * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + k / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c; k = -(a + m) * (q + m) * x / ((a + n) * (a + 1 + n)); d = 1 + k * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + k / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; var e = d * c; h *= e; if (Math.abs(e - 1) < 1e-12) break; } return h; }
  function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; var t = Math.exp(lgam(a + b) - lgam(a) - lgam(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? t * betacf(a, b, x) / a : 1 - t * betacf(b, a, 1 - x) / b; }
  J.tcdf = function (t, v) { var p = 0.5 * ibeta(v / 2, 0.5, v / (v + t * t)); return t > 0 ? 1 - p : p; };
  J.tinv = function (p, v) { var a = -200, b = 200; for (var i = 0; i < 80; i++) { var m = (a + b) / 2; if (J.tcdf(m, v) < p) a = m; else b = m; } return (a + b) / 2; };
  /* are two groups of R really different? Welch's t, two-sided p */
  J.welch = function (a, b) {
    if (a.length < 3 || b.length < 3) return null; var va = Math.pow(sd(a), 2) / a.length, vb = Math.pow(sd(b), 2) / b.length, s = va + vb; if (!(s > 0)) return null;
    var t = (mean(a) - mean(b)) / Math.sqrt(s), v = s * s / (va * va / (a.length - 1) + vb * vb / (b.length - 1)); return { d: mean(a) - mean(b), p: 2 * (1 - J.tcdf(Math.abs(t), v)) };
  };
  J.edge = function (R) {
    var n = R.length, m = mean(R), s = sd(R); if (n < 5 || !(s > 0)) return null; var se = s / Math.sqrt(n), k = J.tinv(0.95, n - 1);
    return { p: J.tcdf(m / se, n - 1), lo: m - k * se, hi: m + k * se, need: m > 0 ? Math.ceil(Math.pow(1.645 * s / m, 2)) : null };
  };
  J.kelly = function (R) {
    var m = mean(R), lo = Math.min.apply(null, R); if (R.length < 10 || !(m > 0)) return R.length < 10 ? null : 0; if (lo >= 0) return null;
    var a = 0, b = Math.min(1, 0.999 / -lo), g = function (f) { return sum(R.map(function (r) { return Math.log(1 + f * r); })); };
    for (var i = 0; i < 60; i++) { var x = a + (b - a) / 3, y = b - (b - a) / 3; if (g(x) < g(y)) a = x; else b = y; } return (a + b) / 2;
  };
  J.stats = function (A) {
    var X = A.filter(function (r) { return r.R != null; }), R = X.map(function (r) { return r.R; }), M = A.filter(function (r) { return r.net != null; }), w = R.filter(function (x) { return x > 0; }), l = R.filter(function (x) { return x <= 0; });
    var o = { n: A.length, nR: R.length, est: X.filter(function (r) { return r.est; }).length, net: M.length ? sum(M.map(function (r) { return r.net; })) : null, gross: M.length ? sum(M.map(function (r) { return r.gross; })) : null,
      fee: sum(M.map(function (r) { return r.t.f || 0; })), fund: sum(M.map(function (r) { return r.t.u || 0; })) };
    var win = A.filter(function (r) { return (r.R != null ? r.R : r.net) > 0; }).length; o.win = A.length ? win / A.length : null;
    if (M.length) { var mw = sum(M.map(function (r) { return Math.max(0, r.net); })), ml = -sum(M.map(function (r) { return Math.min(0, r.net); })); o.pfm = ml > 0 ? mw / ml : mw > 0 ? Infinity : null; }
    o.sum = R.length ? sum(R) : null; o.exp = mean(R); o.sd = sd(R); o.aw = mean(w); o.al = mean(l);
    var gl = -sum(l); o.pf = R.length ? (gl > 0 ? sum(w) / gl : w.length ? Infinity : null) : null;
    var c = 0, top = 0, dd = 0, from = null, at = null, tf = null; X.forEach(function (r, i) { c += r.R; if (c > top) { top = c; tf = i; } if (top - c > dd) { dd = top - c; from = tf; at = i; } }); o.dd = R.length ? dd : null; o.ddi = [from, at];
    var run = 0, sg = 0, bw = 0, bl = 0; A.forEach(function (r) { var v = r.R != null ? r.R : r.net, s = v > 0 ? 1 : -1; run = s === sg ? run + 1 : 1; sg = s; if (s > 0) bw = Math.max(bw, run); else bl = Math.max(bl, run); }); o.sw = bw; o.sl = bl; o.now = run * sg;
    o.edge = J.edge(R); o.kelly = J.kelly(R); o.sqn = o.sd > 0 ? Math.sqrt(Math.min(R.length, 100)) * o.exp / o.sd : null;
    /* the score: four parts of 25 — a proven edge, steadiness, result against the deepest fall, and enough trades */
    if (R.length >= 5 && o.sd > 0) { var cl = function (v) { return Math.max(0, Math.min(1, v)); }; o.sc = [o.edge ? Math.max(0, 2 * o.edge.p - 1) : 0, cl(o.exp / o.sd / 0.4), dd > 0 ? cl(o.sum / dd / 5) : o.sum > 0 ? 1 : 0, cl(Math.sqrt(R.length / 100))].map(function (v) { return 25 * v; }); o.score = sum(o.sc); }
    return o;
  };
  /* the x-ray curve: the running sum of R, with each trade's heat and run as a wick, and what the best runs would have added up to */
  J.xray = function (A) {
    var c = 0, p = 0, out = []; A.forEach(function (r) { if (r.R == null) return; var a = c; c += r.R; p += r.run != null ? Math.max(r.run, r.R) : r.R; out.push({ r: r, a: a, b: c, lo: r.heat != null ? a + Math.min(r.heat, r.R) : null, hi: r.run != null ? a + Math.max(r.run, r.R) : null, pot: p }); });
    var H = A.filter(function (r) { return r.R != null && r.run != null; }), W = H.filter(function (r) { return r.R > 0; }), Lz = H.filter(function (r) { return r.R <= 0; });
    return { pts: out, n: H.length, left: H.length ? sum(H.map(function (r) { return Math.max(0, r.run - r.R); })) : null,
      give: W.length ? sum(W.map(function (r) { return Math.max(0, r.run - r.R); })) / sum(W.map(function (r) { return Math.max(r.run, r.R); })) : null,
      trips: H.filter(function (r) { return r.run >= 1 && r.R <= 0; }).length, hw: mean(W.map(function (r) { return r.heat; })), hl: mean(Lz.map(function (r) { return r.heat; })) };
  };
  J.group = function (A, fn) {
    var G = {}; A.forEach(function (r) { var k = fn(r); (Array.isArray(k) ? k : [k]).forEach(function (z) { if (z == null || z === '') return; (G[z] = G[z] || []).push(r); }); });
    return Object.keys(G).map(function (k) { return { k: k, a: G[k], s: J.stats(G[k]) }; }).sort(function (a, b) { return b.a.length - a.a.length; });
  };
  J.style = function (r) { var t = r.t; if (t.st) return t.st; if (!t.t0 || !t.t1) return null; var h = (t.t1 - t.t0) / HR; return h < 1 ? 'scalp' : h < 24 ? 'day' : 'swing'; };

  /* ---------------------------------------------------------------- the opening hours of the three big sessions, summer time included */
  var OPEN = [['tokyo', 'Asia/Tokyo', 9, 0], ['london', 'Europe/London', 8, 0], ['ny', 'America/New_York', 9, 30]], ZF = {};
  J.zone = function (ms, z) { var f = ZF[z] = ZF[z] || new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' }), o = {}; f.formatToParts(ms).forEach(function (p) { o[p.type] = p.value; }); return { h: +o.hour, m: +o.minute, wd: o.weekday, day: o.year + '-' + o.month + '-' + o.day }; };
  J.session = function (ms, win) { for (var i = 0; i < 3; i++) { var z = J.zone(ms, OPEN[i][1]), d = Math.abs(z.h * 60 + z.m - OPEN[i][2] * 60 - OPEN[i][3]); if (d > 720) d = 1440 - d; if (d <= win && (i === 0 || (z.wd !== 'Sat' && z.wd !== 'Sun'))) return OPEN[i][0]; } return 'off'; };

  /* ---------------------------------------------------------------- candles: heat, run, after the exit, and rules replayed on them
     P: [[t, o, h, l, c, len]…] from the entry on, len = the candle's length in ms */
  J.heat = function (t, P) {
    var lo = Math.min(t.e, t.x), hi = Math.max(t.e, t.x), n = 0, first = P[0];
    if (!first) return null;
    var pad = 0.004; if (t.e > first[2] * (1 + pad) || t.e < first[3] * (1 - pad)) return { hs: 'm' };         /* the entry price is not on these candles */
    P.forEach(function (b) { if (b[0] >= t.t1) return; n++; if (b[3] < lo) lo = b[3]; if (b[2] > hi) hi = b[2]; });
    var af = null, sl = t.sl > 0 ? t.sl : null, best = t.x, worst = t.x, end = t.t1, st = 0;
    for (var i = 0; i < P.length; i++) { var b = P[i]; if (b[0] < t.t1) continue; if (b[0] > t.t1 + 30 * DAY) break; if (sl && (t.s > 0 ? b[3] <= sl : b[2] >= sl)) { st = 1; end = b[0]; break; } if (t.s > 0) { best = Math.max(best, b[2]); worst = Math.min(worst, b[3]); } else { best = Math.min(best, b[3]); worst = Math.max(worst, b[2]); } end = b[0] + b[5]; }
    if (end > t.t1) af = { b: best, w: worst, h: Math.round((end - t.t1) / HR), x: st };
    var o = { lo: lo, hi: hi, hs: 1 }; if (af) o.af = af;
    /* a trade closed at its stop: the best price in the time that followed, twice as long as the trade itself (4 hours to 7 days) */
    if (sl && (t.x - t.e) * t.s < 0 && Math.abs(t.x - t.e) >= Math.abs(t.e - sl) * 0.8) { var w8 = t.t1 + Math.max(4 * HR, Math.min(7 * DAY, 2 * (t.t1 - t.t0))), bs = null; P.forEach(function (b) { if (b[0] < t.t1 || b[0] >= w8) return; var v = t.s > 0 ? b[2] : b[3]; if (bs == null || (v - bs) * t.s > 0) bs = v; }); if (bs) o.afs = bs; }
    return o;
  };
  /* is there more to read by now? A trade read before the candles after its exit existed; one whose 30-day watch moved on; a stop-out whose own
     watch (afs) was not over when it was read. rd = when it was read; without it, a stop-out is read once more */
  J.stale = function (t, now) {
    if (t.hs !== 1 || !t.t0 || t.t1 > now - 2 * HR) return false; var rd = t.rd || 0; if (rd > now - 3 * HR) return false;
    if (!t.af) return !rd || rd < t.t1 + 2 * HR;
    if (t.sl > 0 && (t.x - t.e) * t.s < 0 && Math.abs(t.x - t.e) >= Math.abs(t.e - t.sl) * 0.8 && rd < t.t1 + Math.max(4 * HR, Math.min(7 * DAY, 2 * (t.t1 - t.t0)))) return !rd || now - rd > DAY || now > t.t1 + Math.max(4 * HR, Math.min(7 * DAY, 2 * (t.t1 - t.t0)));
    return !t.af.x && t.af.h < 24 * 30 - 1 && now - t.t1 > (t.af.h + 24) * HR;
  };
  /* one rule on one trade. rule: {sl: 'orig' (k: how many times your own distance, 1 if not said) or a % of price, ts: [[R, share %]…] targets, be: move the stop to the entry after this R, h: longest hold in hours}.
     The stop comes first when a candle holds both; a gap through a level fills at the candle's open; costs are the trade's own, in R. */
  J.replay = function (t, P, rule) {
    var d = rule.sl === 'orig' ? (t.sl > 0 ? Math.abs(t.e - t.sl) * (rule.k > 0 ? rule.k : 1) : 0) : t.e * rule.sl / 100; if (!(d > 0) || !P.length) return null;
    var stop = t.e - t.s * d, left = 1, R = 0, be = false, ts = (rule.ts || []).filter(function (x) { return x[0] > 0 && x[1] > 0; }).map(function (x) { return [x[0], x[1] / 100]; }).sort(function (a, b) { return a[0] - b[0]; }), k = 0, last = t.e, why = 'open', start = P[0][0], end = null;
    var cost = t.q > 0 ? ((t.f || 0) - (t.u || 0)) / (t.q * (t.cm || 1) * d) : 0;
    for (var i = 0; i < P.length && left > 1e-9; i++) {
      var b = P[i], o = b[1], hi = b[2], lo = b[3]; if (rule.h && b[0] - start >= rule.h * HR) { R += left * t.s * (o - t.e) / d; left = 0; why = 'time'; end = b[0]; break; }
      var hit = t.s > 0 ? lo <= stop : hi >= stop;
      if (hit) { var px = i && (t.s > 0 ? o < stop : o > stop) ? o : stop; R += left * t.s * (px - t.e) / d; left = 0; why = be ? 'be' : 'stop'; end = b[0]; break; }
      while (k < ts.length && left > 1e-9) { var tp = t.e + t.s * d * ts[k][0]; if (t.s > 0 ? hi >= tp : lo <= tp) { var sh = Math.min(left, k === ts.length - 1 && sum(ts.map(function (x) { return x[1]; })) >= 0.999 ? left : ts[k][1]), fp = i && (t.s > 0 ? o > tp : o < tp) ? o : tp; R += sh * t.s * (fp - t.e) / d; left -= sh; k++; why = 'target'; end = b[0]; } else break; }
      if (rule.be > 0 && !be && left > 1e-9 && (t.s > 0 ? hi >= t.e + d * rule.be : lo <= t.e - d * rule.be)) { stop = t.e; be = true; }
      last = b[4];
    }
    if (left > 1e-9) { R += left * t.s * (last - t.e) / d; why = 'open'; }
    return { R: R - cost, why: why, end: end };
  };

  /* ---------------------------------------------------------------- a thousand futures drawn from the visitor's own results */
  J.rng = function (seed) { var s = seed >>> 0; return function () { s += 0x6D2B79F5; var x = s; x = Math.imul(x ^ x >>> 15, x | 1); x ^= x + Math.imul(x ^ x >>> 7, x | 61); return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
  /* o: {R: [..] (f: [..] the risk % of each of them, when they differ) or win (0–1), aw, al (average win and loss in R); n trades, risk % per trade, paths, seed, ruin: the fall in % that counts as ruin} */
  J.monte = function (o) {
    var r = J.rng(o.seed || 7), N = o.paths || 1000, n = o.n, f = o.risk / 100, fin = [], dds = [], ruin = 0, neg = 0, S = [], step = Math.max(1, Math.floor(n / 60));
    for (var p = 0; p < N; p++) {
      var c = 1, top = 1, dd = 0, line = [1], hit = false;
      for (var i = 0; i < n; i++) { var k = o.R && o.R.length ? Math.floor(r() * o.R.length) : -1, x = k >= 0 ? o.R[k] : r() < o.win ? o.aw : -o.al; c = Math.max(0, c * (1 + (k >= 0 && o.f ? o.f[k] / 100 : f) * x)); if (c > top) top = c; var q = 1 - c / top; if (q > dd) dd = q; if (o.ruin && c <= 1 - o.ruin / 100) hit = true; if (!o.lite && ((i + 1) % step === 0 || i === n - 1)) line.push(c); }
      fin.push(c); dds.push(dd); S.push(line); if (hit) ruin++; if (c < 1) neg++;
    }
    if (o.lite) return { neg: neg / N };                                       /* only the chance of ending below the start */
    var cols = S[0].map(function (_, i) { return Float64Array.from(S, function (l) { return l[i]; }).sort(); }), bands = [0.05, 0.25, 0.5, 0.75, 0.95].map(function (z) { return cols.map(function (c) { var i = (N - 1) * z, l = Math.floor(i); return c[l] + (c[Math.min(l + 1, N - 1)] - c[l]) * (i - l); }); });
    return { bands: bands, step: step, med: quant(fin, 0.5), lo: quant(fin, 0.05), hi: quant(fin, 0.95), dd50: quant(dds, 0.5), dd95: quant(dds, 0.95), ruin: ruin / N, neg: neg / N, some: S.slice(0, 24) };
  };

  /* trades a week in the visitor's own record; null under 5 trades or a week */
  J.perWeek = function (A) { if (A.length < 5) return null; var w = (A[A.length - 1].at - A[0].at) / (7 * DAY); return w >= 1 ? A.length / w : null; };
  /* the chance that a month and a quarter end below their start, at so many trades a week */
  J.odds = function (o, pw) { if (!(pw > 0)) return null; var n = Math.max(1, Math.round(pw * 52 / 12)), g = function (k) { return J.monte(Object.assign({}, o, { n: Math.min(3000, k), paths: k > 400 ? 600 : 2000, ruin: 0, lite: 1 })).neg; }; return { n: n, m: g(n), q: g(3 * n) }; };

  /* ---------------------------------------------------------------- what the journal says about its owner. Each finding: {id, n, d (R), p, lv}.
     lv 3: at least 20 trades and a difference chance alone makes in fewer than 5 of 100 tries · 2: at least 10 trades · 1: fewer, only a hint */
  /* findings that are counts, not two groups: 3 from 20 trades looked at with at least 5 of the kind, 2 from 10, else a hint */
  function weight(m, k) { return m >= 20 && k >= 5 ? 3 : m >= 10 ? 2 : 1; }
  function grade(n, p) { return n >= 20 && p != null && p < 0.05 ? 3 : n >= 10 ? 2 : 1; }
  J.insights = function (A, o) {
    o = o || {}; var F = [], X = A.filter(function (r) { return r.R != null; }), Rs = function (a) { return a.map(function (r) { return r.R; }); };
    function cmp(id, a, b, x) { if (a.length < 4 || b.length < 4) return; var w = J.welch(Rs(a), Rs(b)), d = mean(Rs(a)) - mean(Rs(b)); if (Math.abs(d) < 0.1) return; F.push(Object.assign({ id: id, n: a.length, a: mean(Rs(a)), b: mean(Rs(b)), d: d, p: w ? w.p : null, lv: grade(Math.min(a.length, b.length), w && w.p), rows: a }, x || {})); }
    if (X.length < 5) return F;
    var rk = X.filter(function (r) { return r.risk > 0 && !r.est; }), md = quant(rk.map(function (r) { return r.risk; }), 0.5);
    if (md) cmp('size', rk.filter(function (r) { return r.risk > md * 1.5; }), rk.filter(function (r) { return r.risk <= md * 1.5; }));
    var T = X.filter(function (r) { return r.t.t0 && r.t.t1; }), rev = [], nor = [];
    T.slice().sort(function (a, b) { return a.t.t0 - b.t.t0; }).forEach(function (r, i, S) { var pr = null; for (var k = i - 1; k >= 0 && k > i - 12; k--) if (S[k].t.t1 <= r.t.t0 && (!pr || S[k].t.t1 > pr.t.t1)) pr = S[k]; if (pr && pr.R < 0 && r.t.t0 - pr.t.t1 <= 30 * MIN) rev.push(r); else nor.push(r); });
    cmp('revenge', rev, nor);
    var wd = J.group(T, function (r) { return new Date(r.t.t0 - (o.off || 0) * MIN).getUTCDay(); }).filter(function (g) { return g.a.length >= 4; }).sort(function (a, b) { return a.s.exp - b.s.exp; });
    if (wd.length > 2) cmp('weekday', wd[0].a, T.filter(function (r) { return wd[0].a.indexOf(r) < 0; }), { k: +wd[0].k });
    var ss = J.group(T, function (r) { return J.session(r.t.t0, 60); }).filter(function (g) { return g.k !== 'off' && g.a.length >= 4; }).sort(function (a, b) { return Math.abs(b.s.exp) - Math.abs(a.s.exp); });
    if (ss[0]) cmp('session', ss[0].a, T.filter(function (r) { return ss[0].a.indexOf(r) < 0; }), { k: ss[0].k });
    var lg = X.filter(function (r) { return r.t.s > 0; }), sh = X.filter(function (r) { return r.t.s < 0; }), nF = F.length; cmp('side', lg, sh);
    if (F.length > nF && F[nF].d < 0) Object.assign(F[nF], { rows: sh, n: sh.length, a: F[nF].b, b: F[nF].a });      /* the side the sentence is about comes first */
    cmp('plan', X.filter(function (r) { return r.t.pl; }), X.filter(function (r) { return !r.t.pl; }));
    J.group(X, function (r) { return r.t.md; }).forEach(function (g, _, S) { if (S.length === 2 && g.s.exp > Math.min(S[0].s.exp, S[1].s.exp)) return; cmp('mood', g.a, X.filter(function (r) { return r.t.md && r.t.md !== g.k; }), { k: g.k }); });
    cmp('sure', X.filter(function (r) { return r.t.cv >= 4; }), X.filter(function (r) { return r.t.cv && r.t.cv <= 3; }));
    var H = X.filter(function (r) { return r.run != null; }), W = H.filter(function (r) { return r.R > 0; });
    if (W.length >= 5) { var give = mean(W.map(function (r) { return Math.max(0, r.run - r.R); })); if (give > 0.3) F.push({ id: 'give', rows: W, n: W.length, d: -give, v: sum(W.map(function (r) { return r.R; })) / sum(W.map(function (r) { return Math.max(r.run, r.R); })), p: null, lv: weight(W.length, W.length) }); }
    var tr = H.filter(function (r) { return r.run >= 1 && r.R <= 0; }); if (H.length >= 8 && tr.length / H.length >= 0.1) F.push({ id: 'trips', rows: tr, n: tr.length, m: H.length, d: sum(tr.map(function (r) { return r.R; })), p: null, lv: weight(H.length, tr.length) });
    var sto = X.filter(function (r) { return r.t.af && r.R <= -0.8 && r.t.sl > 0; }), tight = sto.filter(function (r) { return inR(r.t, r, r.t.af.b) >= 1; });
    /* after a stop-out, how often the price went on to at least +1R (the price has already crossed the stop, so the watch runs without it: afs) */
    var so2 = X.filter(function (r) { return r.t.afs > 0 && r.R <= -0.8 && r.risk > 0; }), ti2 = so2.filter(function (r) { return inR(r.t, r, r.t.afs) >= 1; }); if (so2.length >= 5) { sto = so2; tight = ti2; }
    if (sto.length >= 5 && tight.length / sto.length >= 0.4) F.push({ id: 'tight', rows: tight, n: tight.length, m: sto.length, d: -tight.length, p: null, lv: weight(sto.length, tight.length) });
    var early = X.filter(function (r) { return r.R > 0 && r.t.af; }), more = early.filter(function (r) { return inR(r.t, r, r.t.af.b) - r.R >= 2; });
    if (early.length >= 5 && more.length / early.length >= 0.3) F.push({ id: 'early', rows: more, n: more.length, m: early.length, d: -mean(more.map(function (r) { return inR(r.t, r, r.t.af.b) - r.R; })), p: null, lv: weight(early.length, more.length) });
    var dy = J.group(T, function (r) { return Math.floor((r.t.t0 - (o.off || 0) * MIN) / DAY); }); if (dy.length >= 8) { var mdn = quant(dy.map(function (g) { return g.a.length; }), 0.5), big = []; dy.forEach(function (g) { if (g.a.length > Math.max(2, mdn * 2)) big = big.concat(g.a); }); cmp('many', big, T.filter(function (r) { return big.indexOf(r) < 0; }), { k: mdn }); }
    var hw = quant(T.filter(function (r) { return r.R > 0; }).map(function (r) { return r.t.t1 - r.t.t0; }), 0.5), hl = quant(T.filter(function (r) { return r.R <= 0; }).map(function (r) { return r.t.t1 - r.t.t0; }), 0.5);
    if (hw && hl > hw * 1.5 && T.length >= 10) F.push({ id: 'hold', rows: T.filter(function (r) { return r.R <= 0 && r.t.t1 - r.t.t0 > hw; }), n: T.length, a: hw, b: hl, d: -1, p: null, lv: weight(T.length, T.length) });
    var st = J.stats(A); if (st.gross > 0 && st.fee > st.gross * 0.2) F.push({ id: 'fees', rows: A.filter(function (r) { return r.t.f > 0; }), n: st.n, v: st.fee / st.gross, d: -1, p: null, lv: weight(st.n, st.n) });
    var ns = A.filter(function (r) { return r.t.rr == null && !(r.t.sl > 0); }); if (ns.length >= 3) F.push({ id: 'nosl', rows: ns, n: ns.length, m: A.length, d: -1, p: null, lv: weight(A.length, ns.length) });
    var ut = X.filter(function (r) { return r.R >= 2 && !r.t.pb && !(r.t.tg || []).length; }); if (ut.length >= 3) F.push({ id: 'untag', rows: ut, n: ut.length, d: 0, p: null, lv: 1 });
    var rn = J.runners(X); if (rn.length >= 3) F.push({ id: 'runner', rows: rn, n: rn.length, d: 0, v: quant(rn.map(function (r) { return r.full; }), 0.5), p: null, lv: rn.length >= 10 ? 2 : 1 });
    var pw = (o.pairs || []).filter(function (z) { return !z.rb; }), dc = J.disc(pw);      /* a plan written down after the trade proves nothing here */
    if (dc && dc.n >= 5 && Math.abs(dc.d) >= 0.1) F.push({ id: 'disc', rows: pw.map(function (z) { return z.r; }), n: dc.n, a: dc.me, b: dc.pl, d: dc.d, p: dc.p, lv: grade(dc.n, dc.p) });
    return F.sort(function (a, b) { return b.lv - a.lv || Math.abs(b.d) * b.n - Math.abs(a.d) * a.n; });
  };

  /* ---------------------------------------------------------------- plans: size, blended reward, and finding the trade a plan became */
  J.plan = function (p, cap) {
    var s = p.s === 'short' || p.s === -1 ? -1 : 1, d = p.e > 0 && p.sl > 0 ? (p.e - p.sl) * s : 0; if (!(d > 0)) return null;
    var lad = (p.lad && p.lad.length ? p.lad : p.tp > 0 ? [[p.tp, 100]] : []).filter(function (x) { return x[0] > 0 && x[1] > 0 && (x[0] - p.e) * s > 0; }), w = sum(lad.map(function (x) { return x[1]; }));
    var o = { d: d / p.e, w: w, rr: w > 0 ? sum(lad.map(function (x) { return (x[0] - p.e) * s / d * x[1]; })) / Math.max(100, w) : null }; if (cap > 0 && p.rk > 0) { o.risk = cap * p.rk / 100; o.q = o.risk / d; o.size = o.q * p.e; } return o;
  };
  J.link = function (plans, trades) {
    var used = {}, out = {}; trades.forEach(function (t) { if (t.pl) used[t.pl] = 1; });
    plans.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (p) {
      if (used[p.id] || !(p.e > 0)) return; var s = p.s === 'short' ? -1 : 1, near = Math.max(p.e * 0.005, p.sl > 0 ? Math.abs(p.e - p.sl) * 0.35 : 0), end = p.xp ? p.at + p.xp * HR : p.at + 60 * DAY, best = null;
      trades.forEach(function (t) { if (t.pl || out[t.id] || t.y !== p.c || t.s !== s || !t.t0 || t.t0 < p.at - 5 * MIN || t.t0 > end || Math.abs(t.e - p.e) > near) return; if (!best || t.t0 < best.t0) best = t; });
      if (best) out[best.id] = p.id;
    });
    return out;
  };

  /* ---------------------------------------------------------------- out and back in, without loss */
  var COLS = ['entekhab_id', 'journal', 'symbol', 'raw_symbol', 'market', 'side', 'qty', 'entry', 'exit', 'open_time_utc', 'close_time_utc', 'stop', 'target', 'fees', 'funding', 'gross', 'net', 'result_R', 'heat_R', 'run_R', 'kind', 'source', 'playbook', 'tags', 'style', 'mood', 'sureness', 'plan', 'reviewed', 'note', 'extra', 'journal_info'];
  function cell(c) { c = c == null ? '' : String(c); if (/^[=+@\t\r]|^-(?![\d.])/.test(c)) c = "'" + c; return /[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }
  J.toCsv = function (A, names, jr) {
    var iso = function (ms) { return ms ? new Date(ms).toISOString() : ''; };
    return [COLS.join(',')].concat(A.map(function (r) {
      var t = r.t, ex = {}; ['lo', 'hi', 'hs', 'af', 'afs', 'rd', 'rk', 'n', 'pt', 'd0', 'rr', 'im', 'xs'].forEach(function (k) { if (t[k] != null) ex[k] = t[k]; });
      var z = jr && jr[t.j], kd = t.k === 'l' && z && z.pa ? 'p' : t.k;       /* a trade of a paper journal says paper in the file too */
      return [t.id, t.j, t.y, t.yr, t.mk, t.s > 0 ? 'long' : 'short', t.q, t.e, t.x, iso(t.t0), iso(t.t1), t.sl, t.tp, t.f, t.u, t.g, r.net, r.R, r.heat, r.run, { l: 'live', p: 'paper', b: 'backtest' }[kd] || 'live', t.src, t.pb ? (names[t.pb] || t.pb) : '', (t.tg || []).join('|'), t.st, t.md, t.cv, t.pl, t.rv ? 1 : '', t.nt, Object.keys(ex).length ? JSON.stringify(ex) : '', z && (z.n || z.pa || z.cu === 'T' || z.ru) ? JSON.stringify({ n: z.n || '', cu: z.cu, ru: z.ru, pa: z.pa }) : ''].map(cell).join(',');
    })).join('\n') + '\n';
  };
  J.fromCsv = function (rows) {
    var H = rows[0].map(function (x) { return x.toLowerCase(); }); if (H[0] !== 'entekhab_id') return null; var out = [];
    rows.slice(1).forEach(function (r) {
      var o = {}; H.forEach(function (k, i) { var v = r[i]; o[k] = v && v[0] === "'" && /^'[=+@\t\r-]/.test(v) ? v.slice(1) : v || ''; }); var n = function (k) { var v = parseFloat(o[k]); return isFinite(v) ? v : null; }, ex = {}, ji = null; try { ex = JSON.parse(o.extra || '{}') || {}; } catch (e) { ex = {}; } try { ji = o.journal_info ? JSON.parse(o.journal_info) : null; } catch (e) { ji = null; }
      var T1 = J.clean(Object.assign({}, ex, { id: o.entekhab_id, j: o.journal, y: o.symbol, yr: o.raw_symbol, mk: o.market, s: o.side === 'short' ? -1 : 1, q: n('qty'), e: n('entry'), x: n('exit'), t0: o.open_time_utc ? Date.parse(o.open_time_utc) : null, t1: Date.parse(o.close_time_utc) || null,
        sl: n('stop'), tp: n('target'), f: n('fees') || 0, u: n('funding'), g: n('gross'), k: { paper: 'p', backtest: 'b' }[o.kind] || 'l', src: o.source, pbn: o.playbook, tg: o.tags ? o.tags.split('|') : [], st: o.style, md: o.mood, cv: n('sureness'), pl: o.plan, rv: o.reviewed ? 1 : 0, nt: o.note })); if (T1 && ji && typeof ji === 'object') T1.ji = { n: String(ji.n || '').slice(0, 40), cu: ji.cu === 'T' ? 'T' : '$', ru: ji.ru > 0 ? +ji.ru : null, pa: ji.pa ? 1 : 0 }; out.push(T1);
    });
    return out.filter(Boolean);
  };
  /* anything that comes back from storage, a file or a link goes through here: only known fields, only sane values */
  J.clean = function (t) {
    if (!t || typeof t !== 'object') return null;
    var o = {}, N = function (k, lo, hi) { var v = t[k]; if (typeof v === 'number' && isFinite(v) && v >= lo && v <= hi) o[k] = v; }, S = function (k, n) { if (typeof t[k] === 'string' && t[k]) o[k] = t[k].replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, n); };
    if (typeof t.id !== 'string' || !/^[\w-]{1,40}$/.test(t.id)) return null; o.id = t.id;
    o.s = t.s === -1 ? -1 : 1; o.k = t.k === 'p' || t.k === 'b' ? t.k : 'l'; o.y = String(t.y || '?').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20) || '?';
    ['q', 'e', 'x'].forEach(function (k) { N(k, 1e-15, 1e15); }); N('rr', -1e4, 1e4); if (o.rr == null && !(o.q && o.e && o.x)) return null; o.q = o.q || 0; o.e = o.e || 0; o.x = o.x || 0;
    N('rd', 9e11, 4.2e12); N('t0', 9e11, 4.2e12); N('t1', 9e11, 4.2e12); if (!o.t0) o.t0 = null; if (!o.t1) o.t1 = o.t0; if (!o.t1) return null;
    ['sl', 'tp', 'lo', 'hi', 'afs'].forEach(function (k) { N(k, 1e-15, 1e15); }); N('f', -1e12, 1e12); N('u', -1e12, 1e12); N('g', -1e15, 1e15); N('cv', 1, 5); N('rk', 0, 100); N('n', 1, 1e6); if (!o.f) o.f = 0;
    if (t.hs === 1 || t.hs === 'm' || t.hs === 'n') o.hs = t.hs; if (t.af && typeof t.af === 'object' && t.af.b > 0) o.af = { b: +t.af.b, w: +t.af.w || 0, h: +t.af.h || 0, x: t.af.x ? 1 : 0 };
    if (Array.isArray(t.xs)) { var xs = t.xs.filter(function (x) { return Array.isArray(x) && x[0] > 0 && x[0] < 1e15 && x[1] > 0 && x[1] <= 100; }).slice(0, 12).map(function (x) { return [+x[0], +x[1]]; }); if (xs.length > 1) o.xs = xs; }
    S('yr', 40); S('mk', 4); S('src', 24); S('nt', 1200); S('md', 16); S('st', 8); S('pb', 24); S('pbn', 60); S('pl', 40); S('j', 8); S('im', 24); if (t.rv) o.rv = 1; if (t.pt) o.pt = 1; if (t.d0) o.d0 = 1;
    if (Array.isArray(t.tg)) { var g = t.tg.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return x.trim().slice(0, 40); }).slice(0, 8); if (g.length) o.tg = g; }
    return o;
  };
  /* a playbook as a code others can paste: its name, rules and record in R. No money, no name, no trades. */
  J.share = function (p, st) { var o = { v: 1, n: p.n, d: p.d || '', c: p.c || [], r: p.r || null }; if (st && st.nR) o.s = [st.nR, +(st.win * 100).toFixed(1), +st.exp.toFixed(3), st.pf == null || !isFinite(st.pf) ? null : +st.pf.toFixed(2)]; return 'EPB1.' + b64(JSON.stringify(o)); };
  J.unshare = function (s) {
    var m = /EPB1\.([\w-]{8,6000})/.exec(String(s)); if (!m) return null; try { var o = JSON.parse(unb64(m[1])); if (o.v !== 1 || typeof o.n !== 'string') return null; var P = J.book({ id: 'x', n: o.n, d: o.d, c: o.c, r: o.r }); if (Array.isArray(o.s) && o.s.slice(0, 3).every(function (x) { return typeof x === 'number' && isFinite(x); })) P.o = o.s.slice(0, 4).map(function (x) { return typeof x === 'number' ? x : null; }); return P; } catch (e) { return null; }
  };
  J.book = function (p) {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !/^[\w-]{1,24}$/.test(p.id)) return null; var T = function (s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n); };
    var o = { id: p.id, n: T(p.n, 60) || '—', d: T(p.d, 1500), c: (Array.isArray(p.c) ? p.c : []).map(function (x) { return T(x, 120); }).filter(Boolean).slice(0, 12), r: p.r > 0 && p.r <= 100 ? +p.r : null, er: (Array.isArray(p.er) ? p.er : []).filter(function (x) { return Array.isArray(x) && x[0] > 9e11 && x[1] > 0; }).slice(-20) }; if (Array.isArray(p.o)) o.o = p.o.slice(0, 4); return o;
  };
  function b64(s) { var u = new TextEncoder().encode(s), b = ''; u.forEach(function (c) { b += String.fromCharCode(c); }); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { var b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }

  /* ---------------------------------------------------------------- the store: this browser, one entry per journal and month (each small
     enough for the visitor's optional account to carry). The quick journal of /me/ and /tools/ (ek_journal) is read live, never copied. */
  J.Store = function (ls) {
    var HEAD = 'ek_jx', T = 'ek_jx_t_', OV = 'ek_jx_o', LIM = 90000, me = {};
    function get(k, d) { try { var v = JSON.parse(ls.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
    function put(k, v) { ls.setItem(k, JSON.stringify(v)); }
    me.head = function () {
      var h = get(HEAD, null); if (!h || typeof h !== 'object') h = {}; var js = (Array.isArray(h.js) ? h.js : []).filter(function (x) { return x && /^[a-z0-9]{1,6}$/.test(x.id); }).slice(0, 5).map(function (x) { return { id: x.id, n: String(x.n || '').slice(0, 40), cu: x.cu === 'T' ? 'T' : '$', bal: x.bal > 0 ? +x.bal : null, ru: x.ru > 0 ? +x.ru : null, pa: x.pa ? 1 : 0 }; });
      if (!js.some(function (x) { return x.id === '1'; })) js.unshift({ id: '1', n: '', cu: '$', bal: null, ru: null, pa: 0 });
      return { js: js, act: h.act === '*' || js.some(function (x) { return x.id === h.act; }) ? h.act : '1', pb: (Array.isArray(h.pb) ? h.pb : []).map(J.book).filter(Boolean).slice(0, 40), wk: h.wk && typeof h.wk === 'object' ? h.wk : {}, hl: Array.isArray(h.hl) ? h.hl.filter(function (x) { return x && /^0x[0-9a-fA-F]{40}$/.test(x.a); }).slice(0, 5) : [], rl: (Array.isArray(h.rl) ? h.rl : []).map(J.rule).filter(Boolean).slice(0, 12) };
    };
    me.saveHead = function (h) { put(HEAD, h); };
    function keys() { var o = []; for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k.indexOf(T) === 0) o.push(k); } return o; }
    function mon(t) { return new Date(t.t1).toISOString().slice(0, 7).replace('-', ''); }
    me.quick = function () {
      var a = get('ek_journal', []), ov = get(OV, {}), seen = {}, out = []; (Array.isArray(a) ? a : []).forEach(function (r, i) {
        if (!r || typeof r.d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(r.d) || !(r.e > 0 && r.x > 0 && r.q > 0)) return; var z = J.sym(r.p), b = hash([r.d, r.p, r.s, r.q, r.e, r.x].join('|')); seen[b] = (seen[b] || 0) + 1; var id = 'q' + b + (seen[b] > 1 ? '-' + seen[b] : ''), d = Date.parse(r.d + 'T12:00:00Z');
        var t = J.clean(Object.assign({ y: z.c, yr: r.p, mk: z.k, k: 'l', nt: r.n || '' }, ov[id] || {}, { id: id, j: '1', s: r.s === 'short' ? -1 : 1, q: r.q, e: r.e, x: r.x, f: r.f || 0, sl: r.sl || undefined, t1: (ov[id] || {}).t1 || d, d0: (ov[id] || {}).t0 ? 0 : 1 })); if (t) { t.qi = i; out.push(t); }
      }); return out;
    };
    me.load = function () {
      var out = [], ids = {}; keys().forEach(function (k) { var m = /^ek_jx_t_([a-z0-9]{1,6})_/.exec(k); if (!m) return; var a = get(k, []); (Array.isArray(a) ? a : []).forEach(function (t) { t = J.clean(t); if (!t || ids[m[1] + t.id]) return; ids[m[1] + t.id] = 1; t.j = m[1]; out.push(t); }); });
      return out.concat(me.quick());
    };
    /* write the months that changed; a trade carries its journal in t.j, which the key already says */
    me.save = function (L, only) {
      var B = {}; L.forEach(function (t) { if (t.qi != null) return; var k = t.j + '_' + mon(t); if (only && !only[k]) return; (B[k] = B[k] || []).push(t); });
      var old = keys().filter(function (k) { return !only || only[k.slice(T.length).replace(/_\d+$/, function (x) { return x.length > 5 ? x : ''; })]; }), now = {};
      Object.keys(B).forEach(function (k) { var part = [], size = 2, n = 0; B[k].forEach(function (t) { var c = {}; for (var f in t) if (f !== 'j' && f !== 'qi' && t[f] != null && t[f] !== '') c[f] = t[f]; var s = JSON.stringify(c); if (size + s.length > LIM) { w(); } part.push(s); size += s.length + 1; }); w(); function w() { if (!part.length) return; var kk = T + k + (n ? '_' + n : ''); now[kk] = 1; var v = '[' + part.join(',') + ']'; if (ls.getItem(kk) !== v) ls.setItem(kk, v); n++; part = []; size = 2; } });
      old.forEach(function (k) { if (!now[k]) ls.removeItem(k); });
    };
    me.month = function (t) { return t.j + '_' + mon(t); };
    /* a change to a quick trade: its prices go back where they came from, the rest is kept beside it under the row's new name */
    me.saveQuick = function (t, del) {
      var a = get('ek_journal', []), ov = get(OV, {}); if (!a[t.qi]) return; delete ov[t.id]; if (del) a.splice(t.qi, 1);
      else {
        var r = a[t.qi]; r.d = new Date(t.t1).toISOString().slice(0, 10); r.s = t.s > 0 ? 'long' : 'short'; r.q = t.q; r.e = t.e; r.x = t.x; r.f = Math.max(0, t.f || 0); r.sl = t.sl || null; r.n = String(t.nt || '').slice(0, 120); if (t.yr) r.p = t.yr.toUpperCase().replace(/[^A-Z0-9/.-]/g, '').slice(0, 16) || r.p;
        var b = hash([r.d, r.p, r.s, r.q, r.e, r.x].join('|')), n = 1; a.forEach(function (z, i) { if (i < t.qi && z && hash([z.d, z.p, z.s, z.q, z.e, z.x].join('|')) === b) n++; }); var id = 'q' + b + (n > 1 ? '-' + n : ''), c = {}; ['t0', 'tp', 'u', 'k', 'pb', 'tg', 'st', 'md', 'cv', 'nt', 'pl', 'rk', 'lo', 'hi', 'hs', 'af', 'afs', 'rd', 'rv', 'src'].forEach(function (k) { if (t[k] != null && t[k] !== '' && !(k === 'k' && t.k === 'l')) c[k] = t[k]; }); if (t.t0) c.t1 = t.t1; if (Object.keys(c).length) ov[id] = c; t.id = id;
      }
      put('ek_journal', a); put(OV, ov);
    };
    me.size = function () { var n = 0; keys().forEach(function (k) { n += ls.getItem(k).length; }); return n; };
    return me;
  };
  /* the same trade from two places (an address and a file, two exports): same coin and side, closed (and opened, when both say) within two
     minutes, size within 1%, prices within 0.1%. Never within one source: there two such trades are two trades. */
  function origin(t) { return (t.im || '') + '|' + (t.src || ''); }
  J.twin = function (a, b) {
    var n = function (x, y, d) { return Math.abs(x - y) <= d * Math.max(Math.abs(x), Math.abs(y)); }; if (a.y !== b.y || a.s !== b.s || a.rr != null || b.rr != null || a.d0 || b.d0 || origin(a) === origin(b)) return false;
    return Math.abs(a.t1 - b.t1) <= 2 * MIN && (!a.t0 || !b.t0 || Math.abs(a.t0 - b.t0) <= 2 * MIN) && n(a.q, b.q, 0.01) && n(a.e, b.e, 0.001) && n(a.x, b.x, 0.001);
  };
  /* new trades into a list: what is already there is skipped, or refreshed (prices, times and results) keeping everything the visitor wrote */
  J.merge = function (L, N, jid, refresh) {
    var by = {}, add = 0, upd = 0, dup = 0, near = 0, B = {}, hit = {}, left = []; L.forEach(function (t) { if (t.j === jid) { by[t.id] = t; by[J.key(t)] = t; (B[t.y + t.s] = B[t.y + t.s] || []).push(t); } });
    function fresh(o, t) { ['q', 'e', 'x', 't0', 't1', 'f', 'u', 'g', 'n', 'xs'].forEach(function (k) { if (t[k] != null) o[k] = t[k]; }); ['lo', 'hi', 'hs', 'af', 'afs', 'rd'].forEach(function (k) { delete o[k]; }); ['sl', 'tp'].forEach(function (k) { if (o[k] == null && t[k] != null) o[k] = t[k]; }); by[J.key(o)] = o; upd++; }
    N = N.map(function (t) { t = J.clean(t); if (t) t.j = jid; return t; }).filter(Boolean);
    N.forEach(function (t) {
      var o = by[t.id] || by[J.key(t)]; if (o) { hit[o.id] = 1; dup++; if (refresh && o.qi == null) fresh(o, t); return; }
      var w = (B[t.y + t.s] || []).filter(function (z) { return !hit[z.id] && J.twin(z, t); })[0]; if (w) { hit[w.id] = 1; dup++; near++; return; }
      if (refresh && t.rr == null) left.push(t); else plus(t);
    });
    /* the same file with its clock, a price or a size put right: of size, entry, exit, opening and closing time all but one still agree, or
       only the clock moved, by the same step for both times. What the visitor wrote on the old trade stays */
    left.forEach(function (t) {
      var best = null, bd = Infinity; (B[t.y + t.s] || []).forEach(function (z) {
        if (hit[z.id] || z.qi != null || z.rr != null || (z.src || '') !== (t.src || '')) return; var sm = function (a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)); }, P = [sm(z.q, t.q), sm(z.e, t.e), sm(z.x, t.x)], k = P.filter(Boolean).length, d1 = t.t1 - z.t1, d0 = t.t0 && z.t0 ? t.t0 - z.t0 : d1, tm = Math.abs(d1) < 1000 && Math.abs(d0) < 1000;
        if (!(tm ? k >= 2 : k === 3 && Math.abs(d1 - d0) < 1000 && Math.abs(d1) <= 26 * HR && Math.abs(d1) % (15 * MIN) === 0)) return; if (Math.abs(d1) < bd) { bd = Math.abs(d1); best = z; }
      });
      if (best) { hit[best.id] = 1; dup++; fresh(best, t); } else plus(t);
    });
    function plus(t) { by[t.id] = by[J.key(t)] = t; L.push(t); add++; }
    return { add: add, dup: dup, upd: upd, near: near };
  };
  /* the whole file in one line: the net of all its trades and how many of them had no result of their own, so prices gave it */
  J.total = function (L) { var n = 0, d = 0; L.forEach(function (t) { var c = J.calc(t, 0); if (c.net != null) n += c.net; if (t.g == null && t.rr == null) d++; }); return { n: L.length, net: n, der: d }; };

  /* ---------------------------------------------------------------- more questions to one's own record */
  /* wins and losses in a row, in order: [[1 or −1, how many]…] */
  J.streaks = function (A) { var o = []; A.forEach(function (r) { var v = r.R != null ? r.R : r.net; if (v == null) return; var s = v > 0 ? 1 : -1, l = o[o.length - 1]; if (l && l[0] === s) l[1]++; else o.push([s, 1]); }); return o; };
  /* the style of trades nobody has named yet. Winners by how long they were held: under 1 hour, under 24, longer. Losers were cut short, so the
     distance of the stop says it: up to 0.5% of the price, 0.75 to 2%, from 3%; what lies between, or has no stop or time, stays open */
  J.sorter = function (A) {
    var o = { list: [], un: 0, scalp: 0, day: 0, swing: 0 }; A.forEach(function (r) {
      var t = r.t, v = r.R != null ? r.R : r.net, st = null; if (t.st) return;
      if (v > 0) { if (t.t0 && !t.d0) { var h = (t.t1 - t.t0) / HR; st = h < 1 ? 'scalp' : h < 24 ? 'day' : 'swing'; } }
      else if (t.sl > 0 && t.e > 0) { var d = 100 * Math.abs(t.e - t.sl) / t.e; st = d <= 0.5 ? 'scalp' : d >= 0.75 && d <= 2 ? 'day' : d >= 3 ? 'swing' : null; }
      if (st) { o[st]++; o.list.push({ t: t, st: st }); } else o.un++;
    }); return o;
  };
  /* own exits beside the plan left alone. Z: [{r, me, pl}] in R. d = the mean difference; lo … hi hold it with 90% confidence; p two-sided */
  J.disc = function (Z) { if (!Z.length) return null; var D = Z.map(function (z) { return z.me - z.pl; }), g = J.edge(D); return { n: Z.length, me: mean(Z.map(function (z) { return z.me; })), pl: mean(Z.map(function (z) { return z.pl; })), d: mean(D), up: D.filter(function (x) { return x > 0; }).length / D.length, lo: g ? g.lo : null, hi: g ? g.hi : null, p: g ? 2 * Math.min(g.p, 1 - g.p) : null }; };
  /* does sureness mean anything? The slope of R over sureness 1–5: a step of 0.1R and more either way is a verdict, less is flat */
  J.calib = function (A) {
    var X = A.filter(function (r) { return r.R != null && r.t.cv; }), by = J.group(X, function (r) { return r.t.cv; }).map(function (g) { return { k: +g.k, n: g.a.length, win: g.s.win, exp: g.s.exp }; }).sort(function (a, b) { return a.k - b.k; }), n = X.length; if (n < 10 || by.length < 2) return { n: n, by: by, v: null };
    var mx = mean(X.map(function (r) { return r.t.cv; })), my = mean(X.map(function (r) { return r.R; })), xy = 0, xx = 0, yy = 0; X.forEach(function (r) { var a = r.t.cv - mx, b = r.R - my; xy += a * b; xx += a * a; yy += b * b; });
    var b = xy / xx, c = yy > 0 ? xy / Math.sqrt(xx * yy) : 0, p = n > 2 && Math.abs(c) < 1 ? 2 * (1 - J.tcdf(Math.abs(c) * Math.sqrt((n - 2) / (1 - c * c)), n - 2)) : yy > 0 ? 0 : 1; return { n: n, by: by, b: b, p: p, v: b >= 0.1 ? 'up' : b <= -0.1 ? 'down' : 'flat' };
  };
  /* three habits at the exit, each with its trades and what the market offered beyond the result, in R:
     trips: was at +1R or more and closed at nothing or less · tight: stopped out, then the price went to +1R or more · early: closed in profit, and 2R or more came after */
  J.BIAS = ['trips', 'tight', 'early'];
  J.bias = function (A) {
    var o = { trips: { of: 0, L: [] }, tight: { of: 0, L: [] }, early: { of: 0, L: [] } }; A.forEach(function (r) {
      if (r.R == null || !(r.risk > 0)) return; var v;
      if (r.run != null) { o.trips.of++; if (r.run >= 1 && r.R <= 0) o.trips.L.push({ r: r, v: r.run - r.R }); }
      if (r.t.afs > 0 && r.R <= -0.8) { o.tight.of++; v = inR(r.t, r, r.t.afs); if (v >= 1) o.tight.L.push({ r: r, v: v - r.R }); }
      if (r.R > 0 && r.t.af) { o.early.of++; v = inR(r.t, r, r.t.af.b) - r.R; if (v >= 2) o.early.L.push({ r: r, v: v }); }
    }); J.BIAS.forEach(function (k) { var b = o[k]; b.sum = sum(b.L.map(function (x) { return x.v; })); b.L.sort(function (a, c) { return c.v - a.v; }); b.share = b.of ? b.L.length / b.of : null; }); return o;
  };
  /* each mood's usual exit habit: the most frequent of the three, when it had at least 5 chances and came in 3 of 10 */
  J.moodBias = function (A) { return J.group(A, function (r) { return r.t.md; }).map(function (g) { var b = J.bias(g.a), k = J.BIAS.filter(function (x) { return b[x].of >= 5 && b[x].share >= 0.3; }).sort(function (x, y) { return b[y].share - b[x].share; })[0]; return { k: g.k, n: g.a.length, exp: g.s.exp, b: k || null, share: k ? b[k].share : null, of: k ? b[k].of : null }; }); };
  /* winning scalps whose move went on to 3R and more, counting what came after the exit */
  J.runners = function (A) { return A.filter(function (r) { return r.R > 0 && r.t.t0 && !r.t.d0 && r.t.t1 - r.t.t0 < HR && r.t.af && r.full >= 3; }); };
  /* what winners kept of their best moment, per playbook */
  J.eff = function (A) { return J.group(A.filter(function (r) { return r.R > 0 && r.run != null; }), function (r) { return r.t.pb || '-'; }).filter(function (g) { return g.a.length >= 3; }).map(function (g) { return { k: g.k, n: g.a.length, v: sum(g.a.map(function (r) { return r.R; })) / sum(g.a.map(function (r) { return Math.max(r.run, r.R); })) }; }).sort(function (a, b) { return a.v - b.v; }); };
  /* several filters at once. F {name: row → value or values}, sel {name: {value: 1}}: any of a filter's values, all of the filters.
     The count on a value is what the other filters leave of it */
  J.cohort = function (A, F, sel) {
    var K = Object.keys(F), vals = A.map(function (r) { var o = {}; K.forEach(function (k) { var v = F[k](r); o[k] = (Array.isArray(v) ? v : [v]).filter(function (x) { return x != null && x !== ''; }).map(String); }); return o; }), on = K.filter(function (k) { return sel[k] && Object.keys(sel[k]).length; }), n = {}, rows = []; K.forEach(function (k) { n[k] = {}; });
    A.forEach(function (r, i) { var out = on.filter(function (k) { return !vals[i][k].some(function (v) { return sel[k][v]; }); }); if (!out.length) rows.push(r); K.forEach(function (k) { var ok = !out.length || (out.length === 1 && out[0] === k); vals[i][k].forEach(function (v) { n[k][v] = (n[k][v] || 0) + (ok ? 1 : 0); }); }); }); return { rows: rows, n: n };
  };
  /* an account after these results, in this order, at one risk % a trade */
  J.grow = function (R, risk) { return R.reduce(function (c, x) { return Math.max(0, c * (1 + risk / 100 * x)); }, 1); };
  /* the same trade twice: sold in parts at each target, and held whole for the last one; null without a stop or a second target */
  J.ladder = function (t, P, ts) { ts = ts.filter(function (x) { return x[0] > 0 && x[1] > 0; }); if (ts.length < 2) return null; var far = Math.max.apply(null, ts.map(function (x) { return x[0]; })), a = J.replay(t, P, { sl: 'orig', ts: ts }), b = J.replay(t, P, { sl: 'orig', ts: [[far, 100]] }); return a && b ? { a: a.R, b: b.R } : null; };
  J.partials = function (L) { if (!L.length) return null; var D = L.map(function (x) { return x.a - x.b; }); return { n: L.length, a: mean(L.map(function (x) { return x.a; })), b: mean(L.map(function (x) { return x.b; })), up: D.filter(function (d) { return d > 1e-9; }).length / L.length, eq: D.filter(function (d) { return Math.abs(d) <= 1e-9; }).length }; };
  /* a rule from storage: known fields, sane values, or null */
  J.rule = function (o) {
    if (!o || typeof o !== 'object') return null; var g = function (v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : 0; }, r = { sl: o.sl === 'orig' ? 'orig' : g(o.sl, 0.01, 90), ts: (Array.isArray(o.ts) ? o.ts : []).filter(function (x) { return Array.isArray(x) && g(x[0], 0.01, 1000) && g(x[1], 0.01, 100); }).map(function (x) { return [x[0], x[1]]; }).slice(0, 5), be: g(o.be, 0.01, 1000), h: g(o.h, 0.01, 9000) }; if (!r.sl) return null;
    if (r.sl === 'orig' && g(o.k, 0.05, 20) && o.k !== 1) r.k = o.k; if (typeof o.n === 'string' && o.n.trim()) r.n = o.n.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40); return r;
  };

  /* ---------------------------------------------------------------- more on plans */
  /* a level as people type it: 61200, or 2R = twice the stop's distance beyond the entry */
  J.level = function (v, e, sl, s) { var m = /^\s*([\d.,٫٬۰-۹٠-٩]+)\s*[rR]\s*$/.exec(String(v == null ? '' : v)), n; if (m) { n = J.num(m[1]); return n > 0 && e > 0 && sl > 0 && (e - sl) * s > 0 ? +(e + n * (e - sl)).toPrecision(10) : null; } n = J.num(v); return isFinite(n) ? n : null; };
  /* several entries: [[price, share]…] → the average price */
  J.mid = function (L) { L = L.filter(function (l) { return l[0] > 0 && l[1] > 0; }); var w = sum(L.map(function (l) { return l[1]; })); return w > 0 ? +(sum(L.map(function (l) { return l[0] * l[1]; })) / w).toPrecision(12) : null; };
  J.wasLate = function (p, t) { return !!(p && p.xp > 0 && t.t0 && !t.d0 && t.t0 > p.at + p.xp * HR); };
  /* trades that took a plan's entry in the week after the plan had run out, for plans nobody joined: {trade: plan} */
  J.late = function (P, L) {
    var used = {}, out = {}; L.forEach(function (t) { if (t.pl) used[t.pl] = 1; }); P.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (p) {
      if (used[p.id] || p.cx || !(p.xp > 0) || !(p.e > 0)) return; var s = p.s === 'short' ? -1 : 1, near = Math.max(p.e * 0.005, p.sl > 0 ? Math.abs(p.e - p.sl) * 0.35 : 0), end = p.at + p.xp * HR;
      L.forEach(function (t) { if (!t.pl && !out[t.id] && t.y === p.c && t.s === s && J.wasLate(p, t) && t.t0 <= end + 7 * DAY && Math.abs(t.e - p.e) <= near) out[t.id] = p.id; });
    }); return out;
  };
  /* every close beside the plan's levels: a level is met within a tenth of the stop's distance (or 0.1% of the price) */
  J.hits = function (p, t) {
    var T = p.lad && p.lad.length ? p.lad : p.tp > 0 ? [[p.tp, 100]] : [], tol = Math.max(t.e * 0.001, Math.abs(p.e - p.sl) * 0.1); return (t.xs && t.xs.length ? t.xs : [[t.x, 100]]).map(function (x) {
      var o = { p: x[0], w: x[1], k: 'own', n: 0 }, best = tol; T.forEach(function (l, i) { var d = Math.abs(l[0] - x[0]); if (d <= best) { best = d; o.k = 'tp'; o.n = i + 1; o.pw = l[1]; } }); if (Math.abs(p.sl - x[0]) <= Math.min(best, tol)) { o.k = 'sl'; o.n = 0; delete o.pw; } if (o.k === 'own' && Math.abs(t.e - x[0]) <= tol) o.k = 'be'; return o;
    });
  };
  /* plans whose every rule was ticked against plans with a rule skipped, by what their trades brought; by: {plan id: row} */
  J.kept = function (P, by) {
    var a = [], b = [], per = {}; P.forEach(function (p) { var r = by[p.id]; if (!r || r.R == null || !Array.isArray(p.ck) || !p.ck.length) return; (p.ck.every(function (x) { return x; }) ? a : b).push(r); p.ck.forEach(function (x, i) { if (!x) { var k = (p.pb || '') + '|' + i; (per[k] = per[k] || []).push(r); } }); });
    return { a: a, b: b, ea: mean(a.map(function (r) { return r.R; })), eb: mean(b.map(function (r) { return r.R; })), per: Object.keys(per).map(function (k) { return { pb: k.split('|')[0], i: +k.split('|')[1], n: per[k].length, e: mean(per[k].map(function (r) { return r.R; })) }; }).sort(function (x, y) { return y.n - x.n; }) };
  };
  return J;
});
