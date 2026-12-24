/* Author: Omid Dabbaghchi Mokri. entekhab.net — the check of files and links that members send in public (window.EKG).
   It adds no second checker: every answer comes from the one behind /safety/ (server/guard on Omid's own server), ClamAV for files, and
   the public scam lists, the age of the domain, its certificate and the page itself for links.

   What this file promises:
     * a file counts as clean only when the antivirus itself answered "nothing found" AND the whole mark is low. No answer, a busy
       server, an odd answer or a doubtful mark is never "clean"
     * programs, scripts, web pages and archives are refused before anything is sent: an archive can hide what no scanner can read
     * a well-known site is recognised by its real host name, never by words inside the address
     * a shortened address is judged by where it ends; when that stays unknown, the reader is told to be careful
     * private messages never come here. No page code and no storage: the page decides what to keep. Tests: tests/test_shield.js */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.EKG = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var G = { API: 'https://guard.77-216-236-152.sslip.io/guard/', MAX: 400 * 1024 };

  /* ---------------------------------------------------------------- well-known sites: they need no mark */
  G.KNOWN = ('entekhab.net tradingview.com binance.com coinbase.com kraken.com bybit.com okx.com kucoin.com bitget.com gate.com gate.io mexc.com htx.com bingx.com coinex.com lbank.com toobit.com bitfinex.com bitstamp.net deribit.com hyperliquid.xyz ' +
    'nobitex.ir wallex.ir ramzinex.com bitpin.ir tabdeal.org abantether.com coingecko.com coinmarketcap.com coinglass.com cryptoquant.com glassnode.com defillama.com dexscreener.com etherscan.io bscscan.com tronscan.org solscan.io mempool.space blockchain.com ' +
    'metamask.io trustwallet.com ledger.com trezor.io uniswap.org tether.to investing.com forexfactory.com fxstreet.com reuters.com bloomberg.com cnbc.com coindesk.com cointelegraph.com theblock.co arzdigital.com tgju.org tsetmc.com federalreserve.gov wikipedia.org youtube.com youtu.be x.com twitter.com').split(' ');
  /* addresses that only point somewhere else, and places where anyone at all can put a page */
  G.SHORT = 'bit.ly tinyurl.com t.co goo.gl is.gd v.gd ow.ly buff.ly rebrand.ly cutt.ly shorturl.at rb.gy t.ly tiny.cc s.id lnkd.in soo.gd yun.ir b2n.ir plink.ir zaya.io linktr.ee'.split(' ');
  G.ANYONE = 't.me telegram.me telegram.dog wa.me whatsapp.com discord.gg discord.com sites.google.com docs.google.com drive.google.com forms.gle github.io gitlab.io pages.dev workers.dev vercel.app netlify.app web.app firebaseapp.com blogspot.com wordpress.com weebly.com wixsite.com glitch.me notion.site medium.com dropbox.com mediafire.com mega.nz'.split(' ');
  function inList(h, L) { return L.some(function (d) { return h === d || h.slice(-d.length - 1) === '.' + d; }); }
  /* → {h host, u address} for an ordinary web address, null for anything else */
  G.parse = function (u) {
    var x; try { x = new URL(String(u)); } catch (e) { return null; } if (!/^https?:$/.test(x.protocol) || x.hostname.indexOf('.') < 0) return null;
    return { h: x.hostname.toLowerCase().replace(/\.$/, ''), u: x.href, odd: !!(x.username || x.password || x.port), p: x.pathname };
  };
  G.known = function (u) { var x = G.parse(u); return !!x && !x.odd && inList(x.h, G.KNOWN) && !(/(^|\.)youtube\.com$/.test(x.h) && /^\/redirect/.test(x.p)); };

  /* ---------------------------------------------------------------- talking to the checker */
  function call(kind, body, head, ms) {
    var c = typeof AbortController === 'function' ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, ms), end = function () { if (t) clearTimeout(t); };
    return fetch(G.API + kind, { method: 'POST', credentials: 'omit', headers: head || { 'content-type': 'application/json' }, body: body, signal: c ? c.signal : undefined }).then(function (r) {
      if (r.status === 429) { end(); throw new Error('slow'); } if (!r.ok) { end(); throw new Error('net'); } return r.json().then(function (j) { end(); return j; }, function () { end(); throw new Error('net'); });
    }, function () { end(); throw new Error('net'); });
  }
  function item(r, k) { return (Array.isArray(r.items) ? r.items : []).filter(function (x) { return x && x.k === k; })[0] || null; }
  function mark(r) { return r && typeof r.score === 'number' && r.score >= 0 && r.score <= 100 && Array.isArray(r.items) ? Math.round(r.score) : null; }
  function level(s) { return s >= 60 ? 'bad' : s >= 30 ? 'warn' : 'ok'; }

  /* a link → {s: 0…100 or null, l: ok | warn | bad, h: host, to: where it ends when that is another site, why: short | any | ''}.
     The mark is the checker's own; where only the kind of address calls for care, the level says so and the number stays as it is */
  G.link = function (u) {
    var x = G.parse(u); if (!x) return Promise.reject(new Error('link')); var ask = function (v) { return call('url', JSON.stringify({ u: v }), null, 30000).then(function (r) { var s = mark(r); if (s == null) throw new Error('net'); return { r: r, s: s }; }); };
    return ask(x.u).then(function (a) {
      var go = item(a.r, 'redir'), to = go && typeof go.v === 'string' && /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/i.test(go.v) ? go.v.toLowerCase() : '', out = { s: a.s, l: level(a.s), h: x.h, to: to, why: '' };
      return (to && !G.known('https://' + to + '/') ? ask('https://' + to + '/').then(function (b) { if (b.s > out.s) { out.s = b.s; out.l = level(b.s); } return 1; }, function () { return 0; }) : Promise.resolve(to ? 1 : 0)).then(function (seen) {
        var end = to || x.h; if (inList(x.h, G.SHORT) && !seen) out.why = 'short'; else if (inList(end, G.ANYONE)) out.why = 'any'; else if (to && !seen) out.why = 'short'; if (out.why && out.l === 'ok') out.l = 'warn'; return out;
      });
    });
  };

  /* ---------------------------------------------------------------- files */
  /* the only kinds that may go out, with how each must begin */
  var KIND = {
    jpg: ['image/jpeg', /^\xff\xd8\xff/], jpeg: ['image/jpeg', /^\xff\xd8\xff/], png: ['image/png', /^\x89PNG\r\n\x1a\n/], webp: ['image/webp', /^RIFF[\s\S]{4}WEBP/], gif: ['image/gif', /^GIF8[79]a/], pdf: ['application/pdf', /^[\s\S]{0,900}%PDF-/],
    docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', /^PK\x03\x04/], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', /^PK\x03\x04/], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', /^PK\x03\x04/],
    txt: ['text/plain', 0], md: ['text/plain', 0], pine: ['text/plain', 0], csv: ['text/csv', 0], json: ['application/json', 0]
  };
  G.TYPES = Object.keys(KIND); G.ACCEPT = G.TYPES.map(function (x) { return '.' + x; }).join(',');
  G.ext = function (n) { var m = /\.([a-z0-9]{1,8})$/i.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; };
  G.isPic = function (n) { return /^(jpe?g|png|webp|gif)$/.test(G.ext(n)); };
  /* a name anyone can read as it is: no path, no hidden or turning marks, one dot before the ending */
  G.name = function (s) {
    s = String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200d-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\\/:*?"<>|]+/g, '_').trim(); var x = G.ext(s), b = x ? s.slice(0, -x.length - 1) : s;
    b = Array.from(b.replace(/\.+/g, '_').replace(/\s+/g, ' ').trim()).slice(0, 50).join('') || 'file'; return x ? b + '.' + x : b;
  };
  function head(b, n) { var s = ''; for (var i = 0; i < Math.min(b.length, n); i++) s += String.fromCharCode(b[i]); return s; }
  /* → the plain type of a file that may go out, or '' */
  G.type = function (name, b) {
    var x = G.ext(name), k = Object.prototype.hasOwnProperty.call(KIND, x) ? KIND[x] : null; if (!k || !b || !b.length) return ''; var h = head(b, 1024);
    if (k[1]) return k[1].test(h) ? k[0] : ''; if (/^(MZ|\x7fELF|PK\x03\x04|Rar!|7z\xbc\xaf|\xca\xfe\xba\xbe|\xcf\xfa\xed\xfe|dex\n|%PDF-|#!)/.test(h) || h.indexOf('\0') >= 0) return ''; return k[0];
  };
  /* bytes → {l: ok | bad | warn, s: mark, v: what was found}; an answer without the antivirus is an error, not an "ok" */
  G.file = function (b, name) {
    return call('file', b, { 'content-type': 'application/octet-stream', 'x-name': encodeURIComponent(String(name || 'file').slice(0, 60)) }, 90000).then(function (r) {
      var s = mark(r), c = item(r, 'clam'), v = item(r, 'vt'); if (s == null || !c) throw new Error('net'); if (c.lv === 'r') return { l: 'bad', s: Math.max(s, 60), v: String(c.v || '').slice(0, 80) }; if (v && v.lv === 'r') return { l: 'bad', s: Math.max(s, 60), v: '' }; if (c.lv !== 'g') throw new Error('scan');
      return { l: level(s), s: s, v: '' };
    });
  };
  /* has our own server looked at this very file? h: SHA-256 → ok | bad | '' (never seen, or the server cannot say) */
  G.seen = function (h) { return call('seen', JSON.stringify({ h: [h] }), null, 12000).then(function (r) { var v = r && r.r && r.r[h]; return v === 'ok' || v === 'bad' ? v : ''; }, function () { return ''; }); };
  return G;
});
