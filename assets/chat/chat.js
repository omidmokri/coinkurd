/* Author: Omid Dabbaghchi Mokri.
   entekhab.net /chat/ — Entekhab Chat, the page. The protocol is assets/chat/core.js (window.EKCN); this file is the
   screen: channels by place, the message list, private conversations, the nickname, mute and wipe.

   Safety rules kept everywhere in this file:
   * nothing anyone writes is ever put in as HTML: every text goes in through textContent;
   * direction-override and invisible characters are taken out of names and messages, so a name cannot pretend to
     be someone else's and a message cannot reverse the text around it;
   * the precise position never leaves the device: the browser's location is read only when the reader presses the
     button, turned at once into a coarse area code (geohash), and the coordinates are dropped;
   * sending is rate-limited here, and each writer's messages coming in are rate-limited too;
   * no analytics, no cookies; what is kept is in this browser's localStorage, and one button erases all of it. */
(function () {
  'use strict';
  var win = window, doc = document, de = doc.documentElement, C = win.EKCN;
  var $ = function (id) { return doc.getElementById(id); };
  var app = $('ch-app');
  if (!app) { return; }
  /* inside another page («فضای من»): that page owns the language switch, the address and the title, so the chat
     follows <html lang>, touches only its own text and leaves the address (#…) alone */
  var root = $('ch-main') || app, EMBED = root.getAttribute('data-embed') === '1', scopes = [root];
  /* the host page's panels can make position:fixed relative to themselves, so the guide, the name menu and the
     toast move to <body> there */
  if (EMBED) { ['ch-help', 'ch-menu', 'ch-toast'].forEach(function (id) { var n = $(id); if (n) { doc.body.appendChild(n); scopes.push(n); } }); }
  if (!C || !win.WebSocket || !win.crypto || !win.crypto.getRandomValues) { $('ch-nojs').hidden = false; $('ch-nojs-t').hidden = true; return; }
  var ls = {
    get: function (k) { try { return win.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { win.localStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { win.localStorage.removeItem(k); } catch (e) { } }
  };
  /* the relay list, found next to this script (../../data/chat/relays.json from assets/chat/), so a copy of the page works anywhere */
  var RELAYS_URL = '/data/chat/relays.json';
  try { if (doc.currentScript && doc.currentScript.src) { RELAYS_URL = new URL('../../data/chat/relays.json', doc.currentScript.src).href; } } catch (e) { }
  var CFG = { loc: {}, cities: [] };
  try { CFG = JSON.parse($('ch-cfg').textContent) || CFG; } catch (e) { }

  /* ---------------- language (the same contract as the other tool pages) ---------------- */
  var lang = 'fa';
  var l0 = EMBED ? de.getAttribute('lang') : ls.get('ck_lang'); if (l0 === 'ckb' || l0 === 'en') { lang = l0; }
  function ap(l) {
    if (l !== 'fa' && l !== 'ckb' && l !== 'en') { return; }
    lang = l;
    if (!EMBED) { ls.set('ck_lang', l); de.setAttribute('lang', l); de.setAttribute('dir', l === 'en' ? 'ltr' : 'rtl'); }
    (EMBED ? scopes : [doc]).forEach(function (sc) {
      var all = sc.querySelectorAll('[data-lang]');
      for (var i = 0; i < all.length; i++) { var id = all[i].id; if (id === 'ekh' || id === 'ekf' || id === 'ekb') { continue; } all[i].hidden = all[i].getAttribute('data-lang') !== l; }
    });
    if (!EMBED) { try { win.dispatchEvent(new win.CustomEvent('ek-lang', { detail: l })); } catch (e) { } }
    relabel();
  }
  if (EMBED) {
    try { new win.MutationObserver(function () { var l = de.getAttribute('lang'); ap(l === 'ckb' || l === 'en' ? l : 'fa'); }).observe(de, { attributes: true, attributeFilter: ['lang'] }); } catch (e) { }
  } else {
    win.I18N = 1; win.EKSET = ap; win.EKL = function () { return lang; };
    doc.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#langs button[data-l],.ek-lang button[data-l]'); if (b) { ev.preventDefault(); ev.stopPropagation(); ap(b.getAttribute('data-l')); } }, true);
  }
  function loc() {
    if (lang !== 'en') { return lang; }
    if (ls.get('ek_ar') === '1') { return 'ar'; }
    var l = ls.get('ek_l') || (win.EKLP && win.EKLP.c) || '';
    return l && l !== 'fa' && l !== 'ckb' && CFG.loc[l] ? l : 'en';
  }
  /* Sorani: browsers without ckb data fall back to Iraqi Arabic, which writes the same digits */
  function locale() { var L = loc(); return L === 'fa' ? 'fa-IR' : L === 'ckb' ? ['ckb-IQ', 'ar-IQ'] : L === 'en' ? 'en-GB' : CFG.loc[L] || 'en-GB'; }

  var M = {
    region: ['منطقه', 'هەرێم', 'Region'], province: ['استان', 'پارێزگا', 'Province'], city: ['شهر', 'شار', 'City'],
    neighborhood: ['محله', 'گەڕەک', 'Neighbourhood'], block: ['چند خیابان', 'چەند شەقام', 'A few streets'],
    people: ['{1} نفر', '{1} کەس', '{1} people'], people1: ['۱ نفر', '١ کەس', '1 person'],
    relays: ['{1} از {2} رله وصل', '{1} لە {2} ڕیلەی پەیوەست', '{1} of {2} relays connected'],
    connecting: ['در حال وصل شدن…', 'پەیوەست دەبێت…', 'Connecting…'],
    pick: ['یک کانال انتخاب کنید', 'کەناڵێک هەڵبژێرە', 'Pick a channel'],
    empty: ['هنوز پیامی نیامده. پیام‌ها ذخیره نمی‌شوند: فقط چیزی را می‌بینید که از حالا نوشته شود.', 'هێشتا هیچ نامەیەک نەهاتووە. نامەکان پاشەکەوت ناکرێن: تەنها ئەوە دەبینیت کە لە ئێستاوە دەنووسرێت.', 'No messages yet. Nothing is stored: you see what is written from now on.'],
    dm_empty: ['شروع گفت‌وگوی خصوصی. فقط شما دو نفر این پیام‌ها را می‌توانید بخوانید.', 'دەستپێکی گفتوگۆی تایبەت. تەنها ئێوە دووان دەتوانن ئەم نامانە بخوێننەوە.', 'Start of a private conversation. Only the two of you can read these messages.'],
    dm_with: ['گفت‌وگوی خصوصی با', 'گفتوگۆی تایبەت لەگەڵ', 'Private conversation with'],
    from_far: ['از دور', 'لە دوورەوە', 'from afar'],
    w_tok: ['توکن ecash', 'تۆکنی ecash', 'Ecash token'], w_fail: ['کیف پول بار نشد؛ دوباره امتحان کنید.', 'جزدانەکە بار نەبوو؛ دووبارە هەوڵ بدە.', 'The wallet did not load; try again.'],
    you: ['شما', 'تۆ', 'you'],
    sent: ['رسید', 'گەیشت', 'delivered'], failed: ['نرسید؛ دوباره بفرستید', 'نەگەیشت؛ دووبارە بینێرە', 'not delivered; send again'],
    slow: ['کمی آهسته‌تر؛ چند ثانیه صبر کنید.', 'کەمێک هێواشتر؛ چەند چرکەیەک چاوەڕێ بکە.', 'A little slower; wait a few seconds.'],
    toolong: ['پیام بیش از {1} نویسه است.', 'نامەکە لە {1} پیت زیاترە.', 'The message is longer than {1} characters.'],
    locating: ['در حال پیدا کردن ناحیه…', 'ناوچەکە دەدۆزرێتەوە…', 'Finding your area…'],
    loc_denied: ['اجازهٔ مکان داده نشد. می‌توانید یکی از شهرها را انتخاب کنید.', 'ڕێگەی شوێن نەدرا. دەتوانیت یەکێک لە شارەکان هەڵبژێریت.', 'Location was not allowed. You can pick one of the cities.'],
    loc_fail: ['مکان پیدا نشد. دوباره امتحان کنید یا یک شهر انتخاب کنید.', 'شوێن نەدۆزرایەوە. دووبارە هەوڵ بدە یان شارێک هەڵبژێرە.', 'Could not find your location. Try again or pick a city.'],
    here: ['ناحیهٔ شما', 'ناوچەی تۆ', 'Your area'],
    dm: ['پیام خصوصی', 'نامەی تایبەت', 'Private message'], mute: ['بی‌صدا کردن', 'بێدەنگکردن', 'Mute'], unmute: ['برداشتن بی‌صدا', 'لابردنی بێدەنگ', 'Unmute'],
    mention: ['نام بردن در پیام', 'ناوهێنان لە نامە', 'Mention'],
    muted_n: ['{1} نفر بی‌صدا شده', '{1} کەس بێدەنگ کراون', '{1} muted'],
    nick_set: ['نام شما: {1}', 'ناوت: {1}', 'Your name: {1}'],
    wiped: ['همه‌چیز پاک شد.', 'هەموو شتێک سڕایەوە.', 'Everything was erased.'],
    wipe_q: ['همهٔ کلیدها، نام، فهرست بی‌صداها و گفت‌وگوهای این مرورگر پاک شود؟', 'هەموو کلیل، ناو، لیستی بێدەنگەکان و گفتوگۆکانی ئەم وێبگەڕە بسڕدرێنەوە؟', 'Erase every key, your name, the mute list and the conversations in this browser?'],
    bad_code: ['این کد ناحیه درست نیست.', 'ئەم کۆدی ناوچەیە دروست نییە.', 'This area code is not valid.'],
    flood: ['پیام‌های زیادی از {1} نیامد (بیش از حد سریع).', 'نامە زۆرەکانی {1} پیشان نەدران (زۆر خێرا).', 'Too many messages from {1} were held back (too fast).'],
    placeholder: ['پیام…', 'نامە…', 'Message…'], placeholder_dm: ['پیام خصوصی…', 'نامەی تایبەت…', 'Private message…'],
    unread: ['{1} پیام تازه', '{1} نامەی نوێ', '{1} new'],
    no_dm: ['هنوز گفت‌وگوی خصوصی ندارید. روی نام کسی بزنید تا به او پیام خصوصی بدهید.', 'هێشتا گفتوگۆی تایبەتت نییە. لەسەر ناوی کەسێک دابگرە بۆ ناردنی نامەی تایبەت.', 'No private conversations yet. Tap someone\'s name to message them privately.']
  };
  function T(k, a, b) {
    var m = M[k], s = m ? m[lang === 'ckb' ? 1 : lang === 'en' ? 2 : 0] : k;
    if (a !== undefined) { s = s.replace('{1}', a); } if (b !== undefined) { s = s.replace('{2}', b); }
    return s;
  }
  function num(n) { try { return new Intl.NumberFormat(locale()).format(n); } catch (e) { return String(n); } }
  var tf = null, tfL = '';
  function hhmm(t) {
    var L = String(locale());
    if (tfL !== L) { tfL = L; try { tf = new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) { tf = null; } }
    var d = new Date(t * 1000);
    return tf ? tf.format(d) : (('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
  }

  /* ---------------- text hygiene ---------------- */
  /* bidi overrides and isolates, zero-width marks other than ZWNJ (Persian needs it), BOM, C0/C1 controls except \n and \t */
  var BAD = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061C\u200B\u200D-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFFF9-\uFFFB]/g;
  function cleanText(s, max) {
    s = String(s).replace(BAD, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n');
    if (s.length > max) { s = s.slice(0, max) + '…'; }
    return s;
  }
  function cleanNick(s) {
    s = String(s || '').replace(BAD, '').replace(/[\n\t]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[@#]+/, '');
    return Array.from(s).slice(0, 24).join('');
  }
  function short(pub) { return '#' + pub.slice(-4); }

  /* ---------------- state ---------------- */
  var MAXLEN = 1000, KEEP = 300;
  /* an ecash (Cashu) token inside a message: shown as a card the reader can take into the optional wallet */
  var TOKEN_RE = /cashu[AB][A-Za-z0-9_\-+\/=]{20,1900}/g;
  var seedHex = ls.get('ek_chat_seed');
  if (!seedHex || !/^[0-9a-f]{64}$/.test(seedHex)) { seedHex = C.hex(C.newSecret()); ls.set('ek_chat_seed', seedHex); }
  var seed = C.unhex(seedHex);
  var nick = cleanNick(ls.get('ek_chat_nick'));
  if (!nick) { nick = 'anon' + (1000 + Math.floor(Math.random() * 9000)); ls.set('ek_chat_nick', nick); }
  var muted = {};
  try { (JSON.parse(ls.get('ek_chat_muted') || '[]') || []).forEach(function (p) { if (/^[0-9a-f]{64}$/.test(p)) { muted[p] = 1; } }); } catch (e) { }
  var known = [];          // geohashes whose identity may receive private messages (newest first, at most 12)
  try { (JSON.parse(ls.get('ek_chat_ids') || '[]') || []).forEach(function (g) { if (C.ghValid(g) && known.indexOf(g) < 0) { known.push(g); } }); } catch (e) { }
  var RELAYS = { geo: [], dm: ['relay.damus.io', 'nos.lol', 'relay.primal.net', 'offchain.pub'] };
  var keys = {};            // geohash -> {sk, pub}
  function idFor(gh) {
    if (!keys[gh]) { var sk = C.geoKey(seed, gh); keys[gh] = { sk: sk, pub: C.pubOf(sk) }; }
    return keys[gh];
  }
  var mine = {};            // my pubkeys this session -> geohash
  var cur = null;           // {gh, tp (teleported), base (longest code known), name}
  var view = 'chan';        // 'chan' | 'dm'
  var dmPeer = null;        // pubkey of the open private conversation
  var chan = { msgs: [], seen: {}, people: {} };
  var dms = {};             // peer pubkey -> {nick, mine (my geohash identity), msgs:[], unread, seen:{}}
  var nicks = {};           // pubkey -> last nickname seen
  var rate = {};            // pubkey -> [times]
  var floodNote = {};
  var hiddenNew = 0;
  var pool = new C.Pool({ onState: function () { schedule(statusLine); } });

  /* ---------------- small DOM helpers ---------------- */
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined && text !== null) { e.textContent = text; } return e; }
  var pending = {};
  function schedule(fn) { if (pending[fn.name]) { return; } pending[fn.name] = 1; win.requestAnimationFrame(function () { pending[fn.name] = 0; fn(); }); }
  function toast(s) {
    var t = $('ch-toast'); t.textContent = s; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3800);
  }

  /* ---------------- relays list (data/chat/relays.json, updated on the site by a scheduled job) ---------------- */
  function loadRelays() {
    return fetch(RELAYS_URL, { credentials: 'omit', cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && Array.isArray(j.geo)) {
        RELAYS.geo = j.geo.filter(function (a) { return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && isFinite(a[1]) && isFinite(a[2]); }).slice(0, 3000);
      }
      if (j && Array.isArray(j.dm)) { var d = j.dm.filter(function (u) { return C.relayUrl(u); }); if (d.length) { RELAYS.dm = d.slice(0, 8); } }
    }).catch(function () { });
  }
  function dmUrls() { return RELAYS.dm.map(C.relayUrl).filter(Boolean); }
  function geoUrls(gh) {
    var u = RELAYS.geo.length ? C.nearest(RELAYS.geo, gh, 5) : [];
    return u.length ? u : dmUrls();
  }

  /* ---------------- incoming rate limit (per writer) ---------------- */
  function allow(pub) {
    var t = Date.now(), a = rate[pub] || (rate[pub] = []);
    while (a.length && t - a[0] > 10000) { a.shift(); }
    if (a.length >= 8) {
      if (!floodNote[pub] || t - floodNote[pub] > 30000) { floodNote[pub] = t; toast(T('flood', (nicks[pub] || 'anon') + short(pub))); }
      return false;
    }
    a.push(t); return true;
  }
  /* outgoing: a bucket of 5 that refills one every 1.5 s */
  var bucket = { n: 5, t: Date.now() };
  function canSend() {
    var t = Date.now(); bucket.n = Math.min(5, bucket.n + (t - bucket.t) / 1500); bucket.t = t;
    if (bucket.n < 1) { return false; }
    bucket.n -= 1; return true;
  }

  /* ---------------- channels ---------------- */
  function rememberId(gh) {
    var i = known.indexOf(gh); if (i >= 0) { known.splice(i, 1); }
    known.unshift(gh); known = known.slice(0, 12);
    ls.set('ek_chat_ids', JSON.stringify(known));
    subInbox();
  }
  function join(gh, tp, base, name) {
    if (!C.ghValid(gh)) { toast(T('bad_code')); return; }
    cur = { gh: gh, tp: !!tp, base: base && base.indexOf(gh) === 0 ? base : gh, name: name || '' };
    ls.set('ek_chat_last', JSON.stringify(cur));
    chan = { msgs: [], seen: {}, people: {} };
    mine[idFor(gh).pub] = gh;
    rememberId(gh);
    var since = C.now() - 900;
    pool.sub('geo', geoUrls(gh), [{ kinds: [20000, 20001], '#g': [gh], since: since, limit: 200 }], onGeo);
    presence();
    showChan();
    closeSide();
  }
  function onGeo(e) {
    if (!cur || C.tag(e, 'g') !== cur.gh) { return; }
    var t = C.now();
    if (e.created_at > t + 300 || e.created_at < t - 3600) { return; }
    if (muted[e.pubkey]) { return; }
    chan.people[e.pubkey] = Math.max(chan.people[e.pubkey] || 0, e.created_at);
    if (e.kind === 20001) { schedule(statusLine); return; }
    if (!allow(e.pubkey)) { return; }
    var n = cleanNick(C.tag(e, 'n')) || 'anon';
    nicks[e.pubkey] = n;
    var text = cleanText(e.content, 2000);
    if (!text.trim()) { return; }
    addChan({ id: e.id, pub: e.pubkey, nick: n, text: text, at: e.created_at, tp: C.tag(e, 't') === 'teleport', me: !!mine[e.pubkey] });
  }
  function addChan(m) {
    if (chan.seen[m.id]) { return; }
    chan.seen[m.id] = 1;
    var a = chan.msgs, i = a.length;
    while (i > 0 && a[i - 1].at > m.at) { i--; }
    a.splice(i, 0, m);
    if (a.length > KEEP) { a.splice(0, a.length - KEEP); }
    if (view === 'chan') { schedule(renderList); }
    if (!m.me) { bump(); }
  }
  var presT = 0;
  function presence() {
    clearTimeout(presT);
    if (!cur) { return; }
    if (!doc.hidden) { var id = idFor(cur.gh); pool.publish(C.geoPresence(cur.gh, id.sk), geoUrls(cur.gh)); chan.people[id.pub] = C.now(); }
    presT = setTimeout(presence, 150000);
  }

  /* ---------------- private messages ---------------- */
  function subInbox() {
    var pubs = known.map(function (g) { var id = idFor(g); mine[id.pub] = g; return id.pub; });
    if (!pubs.length) { return; }
    pool.sub('dm', dmUrls(), [{ kinds: [1059], '#p': pubs, since: C.now() - 3 * 24 * 3600, limit: 300 }], onWrap);
  }
  function onWrap(w) {
    var to = C.tag(w, 'p'), gh = mine[to];
    if (!gh) { return; }
    var m = C.dmOpen(w, idFor(gh).sk);
    if (!m) { return; }
    var meFrom = !!mine[m.from], peer = meFrom ? m.to : m.from;
    if (!peer || peer === m.from && meFrom && !m.to) { return; }
    if (muted[peer]) { return; }
    if (!meFrom && !allow(peer)) { return; }
    var c = dms[peer] || (dms[peer] = { nick: nicks[peer] || 'anon', mine: meFrom ? mine[m.from] : gh, msgs: [], unread: 0, seen: {} });
    if (c.seen[m.id]) { return; }
    c.seen[m.id] = 1;
    var text = cleanText(m.text, 4000);
    if (!text.trim()) { return; }
    var a = c.msgs, i = a.length, item = { id: m.id, pub: m.from, nick: meFrom ? nick : (nicks[peer] || c.nick), text: text, at: m.at, me: meFrom };
    while (i > 0 && a[i - 1].at > m.at) { i--; }
    a.splice(i, 0, item);
    if (a.length > KEEP) { a.splice(0, a.length - KEEP); }
    if (!meFrom && !(view === 'dm' && dmPeer === peer && !doc.hidden)) { c.unread++; bump(); }
    if (view === 'dm' && dmPeer === peer) { schedule(renderList); }
    schedule(renderDms);
  }
  function openDm(peer, viaGh) {
    if (!/^[0-9a-f]{64}$/.test(peer) || mine[peer]) { return; }
    var c = dms[peer] || (dms[peer] = { nick: nicks[peer] || 'anon', mine: viaGh || (cur && cur.gh) || known[0], msgs: [], unread: 0, seen: {} });
    if (!c.mine) { return; }
    rememberId(c.mine);
    c.unread = 0;
    view = 'dm'; dmPeer = peer;
    head(); schedule(renderList); schedule(renderDms); closeSide();
    $('ch-in').focus({ preventScroll: true });
  }
  function showChan() { view = 'chan'; dmPeer = null; head(); schedule(renderList); schedule(renderDms); }

  /* ---------------- sending ---------------- */
  function send() {
    var box = $('ch-in'), raw = box.value, text = cleanText(raw, 100000).trim();
    if (!text) { return; }
    var lim = TOKEN_RE.test(text) ? 1900 : MAXLEN; TOKEN_RE.lastIndex = 0;
    if (Array.from(text).length > lim) { toast(T('toolong', num(lim))); return; }
    if (view === 'chan' && !cur) { toast(T('pick')); return; }
    if (!canSend()) { toast(T('slow')); return; }
    box.value = ''; grow(); counter();
    var item;
    if (view === 'dm') {
      var c = dms[dmPeer], id = idFor(c.mine), r = C.dmWraps(text, id.sk, dmPeer);
      item = { id: r.rumor.id, pub: id.pub, nick: nick, text: text, at: r.rumor.created_at, me: true, st: 0 };
      c.seen[item.id] = 1; c.msgs.push(item);
      track(item, r.wraps[0], dmUrls());
      pool.publish(r.wraps[1], dmUrls());
    } else {
      var me = idFor(cur.gh), e = C.geoMessage(text, cur.gh, me.sk, nick, cur.tp);
      item = { id: e.id, pub: me.pub, nick: nick, text: text, at: e.created_at, tp: cur.tp, me: true, st: 0 };
      chan.seen[e.id] = 1; chan.msgs.push(item); chan.people[me.pub] = e.created_at;
      track(item, e, geoUrls(cur.gh));
    }
    schedule(renderList);
  }
  function track(item, e, urls) {
    pool.publish(e, urls, function (u, ok) { if (ok && item.st !== 1) { item.st = 1; schedule(renderList); } });
    setTimeout(function () { if (item.st !== 1) { item.st = 2; schedule(renderList); } }, 12000);
  }

  /* ---------------- rendering ---------------- */
  function head() {
    var title = $('ch-title'), sub = $('ch-sub');
    title.textContent = ''; sub.textContent = '';
    $('ch-back').hidden = view !== 'dm';
    $('ch-levels').hidden = view !== 'chan' || !cur;
    if (view === 'dm') {
      var c = dms[dmPeer];
      title.appendChild(el('span', 'ch-tlab', T('dm_with')));
      var nm = el('bdi', 'ch-tnick', (nicks[dmPeer] || c.nick) + short(dmPeer)); nm.setAttribute('translate', 'no');
      title.appendChild(nm);
      $('ch-in').placeholder = T('placeholder_dm');
    } else if (cur) {
      var lev = levelOf(cur.gh.length);
      title.appendChild(el('span', 'ch-tlab', cur.name || T(lev)));
      var code = el('bdi', 'ch-tcode', '#' + cur.gh); code.setAttribute('translate', 'no'); code.dir = 'ltr';
      title.appendChild(code);
      if (cur.tp) { sub.appendChild(el('span', 'ch-far', T('from_far'))); }
      $('ch-in').placeholder = T('placeholder');
      levels();
    } else {
      title.appendChild(el('span', 'ch-tlab', T('pick')));
      $('ch-in').placeholder = T('placeholder');
    }
    $('ch-in').disabled = view === 'chan' && !cur;
    $('ch-send').disabled = view === 'chan' && !cur;
    statusLine();
  }
  function levelOf(n) { for (var k in C.LEVELS) { if (C.LEVELS[k] === n) { return k; } } return 'block'; }
  function levels() {
    var box = $('ch-levels'); box.textContent = '';
    if (!cur) { return; }
    Object.keys(C.LEVELS).forEach(function (k) {
      var n = C.LEVELS[k];
      if (n > cur.base.length) { return; }
      var b = el('button', 'ch-lev' + (n === cur.gh.length ? ' on' : ''), T(k));
      b.type = 'button';
      b.setAttribute('aria-pressed', n === cur.gh.length ? 'true' : 'false');
      b.addEventListener('click', function () { if (n !== cur.gh.length) { join(cur.base.slice(0, n), cur.tp, cur.base, n === cur.base.length ? cur.name : ''); } });
      box.appendChild(b);
    });
  }
  function statusLine() {
    var s = pool.status(), st = $('ch-status');
    st.textContent = '';
    var dot = el('span', 'ch-dot' + (s.open ? ' on' : ''));
    st.appendChild(dot);
    st.appendChild(el('span', '', s.relays ? (s.open ? T('relays', num(s.open), num(s.relays)) : T('connecting')) : ''));
    if (view === 'chan' && cur) {
      var t = C.now(), n = 0;
      for (var p in chan.people) { if (t - chan.people[p] < 600) { n++; } }
      st.appendChild(el('span', 'ch-ppl', n === 1 ? T('people1') : T('people', num(n))));
    }
    var mc = Object.keys(muted).length;
    $('ch-mutes').textContent = mc ? T('muted_n', num(mc)) : '';
  }
  var stick = true;
  function renderList() {
    var list = $('ch-list'), msgs = view === 'dm' ? (dms[dmPeer] ? dms[dmPeer].msgs : []) : chan.msgs;
    stick = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    list.textContent = '';
    if (!msgs.length) {
      list.appendChild(el('p', 'ch-empty', view === 'dm' ? T('dm_empty') : cur ? T('empty') : ''));
      if (view === 'chan' && !cur) {
        var w = $('ch-welcome-t').content.cloneNode(true), ws = w.querySelectorAll('[data-lang]');
        for (var i = 0; i < ws.length; i++) { ws[i].hidden = ws[i].getAttribute('data-lang') !== lang; }
        list.appendChild(w); wireWelcome(list);
      }
    }
    var frag = doc.createDocumentFragment();
    msgs.forEach(function (m) {
      var row = el('div', 'ch-msg' + (m.me ? ' me' : ''));
      var top = el('div', 'ch-meta');
      var who = el('button', 'ch-who', m.me ? nick : m.nick);
      who.type = 'button'; who.setAttribute('translate', 'no'); who.dataset.pub = m.pub;
      who.appendChild(el('span', 'ch-tag', short(m.pub)));
      if (m.me) { who.disabled = true; }
      top.appendChild(who);
      if (m.tp) { top.appendChild(el('span', 'ch-far', T('from_far'))); }
      top.appendChild(el('time', 'ch-time', hhmm(m.at)));
      if (m.me && m.st === 1) { top.appendChild(el('span', 'ch-ok', '✓')).title = T('sent'); }
      if (m.me && m.st === 2) { top.appendChild(el('span', 'ch-bad', T('failed'))); }
      row.appendChild(top);
      var toks = m.text.match(TOKEN_RE), rest = toks ? m.text.replace(TOKEN_RE, '').trim() : m.text;
      if (rest) { var body = el('p', 'ch-text', rest); body.dir = 'auto'; row.appendChild(body); }
      if (toks) { toks.slice(0, 3).forEach(function (tk) { row.appendChild(tokenCard(tk, m.me)); }); }
      frag.appendChild(row);
    });
    list.appendChild(frag);
    if (stick) { list.scrollTop = list.scrollHeight; }
  }
  function renderDms() {
    var box = $('ch-dms'); box.textContent = '';
    var peers = Object.keys(dms).filter(function (p) { return !muted[p]; }).sort(function (a, b) { return last(dms[b]) - last(dms[a]); });
    if (!peers.length) { box.appendChild(el('p', 'ch-note', T('no_dm'))); return; }
    peers.forEach(function (p) {
      var c = dms[p], b = el('button', 'ch-dmrow' + (view === 'dm' && dmPeer === p ? ' on' : ''));
      b.type = 'button';
      var nm = el('bdi', 'ch-dmnick', (nicks[p] || c.nick) + short(p)); nm.setAttribute('translate', 'no');
      b.appendChild(nm);
      if (c.unread) { b.appendChild(el('span', 'ch-badge', num(c.unread))).setAttribute('aria-label', T('unread', num(c.unread))); }
      var lm = c.msgs[c.msgs.length - 1];
      if (lm) { var pv = el('span', 'ch-dmpv', lm.text.replace(TOKEN_RE, '₿ ' + T('w_tok')).slice(0, 60)); pv.dir = 'auto'; b.appendChild(pv); }
      b.addEventListener('click', function () { openDm(p); });
      box.appendChild(b);
    });
  }
  function last(c) { return c.msgs.length ? c.msgs[c.msgs.length - 1].at : 0; }
  function bump() {
    if (!doc.hidden) { return; }
    hiddenNew++;
    doc.title = '(' + num(hiddenNew) + ') ' + baseTitle;
  }
  var baseTitle = doc.title;
  doc.addEventListener('visibilitychange', function () {
    if (!doc.hidden) { hiddenNew = 0; doc.title = baseTitle; if (view === 'dm' && dms[dmPeer]) { dms[dmPeer].unread = 0; schedule(renderDms); } presence(); }
  });

  /* ---------------- the name menu ---------------- */
  var menuFor = null;
  function openMenu(btn) {
    var pub = btn.dataset.pub, menu = $('ch-menu');
    if (!/^[0-9a-f]{64}$/.test(pub) || mine[pub]) { return; }
    menuFor = pub;
    $('ch-m-name').textContent = (nicks[pub] || btn.firstChild.textContent) + short(pub);
    $('ch-m-mute').textContent = muted[pub] ? T('unmute') : T('mute');
    $('ch-m-dm').textContent = T('dm');
    $('ch-m-at').textContent = T('mention');
    $('ch-m-at').hidden = view !== 'chan';
    menu.hidden = false;
    var r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    var x = Math.max(8, Math.min(win.innerWidth - w - 8, (de.dir === 'rtl' ? r.right - w : r.left)));
    var y = r.bottom + 6 + h > win.innerHeight ? r.top - h - 6 : r.bottom + 6;
    menu.style.left = x + 'px'; menu.style.top = Math.max(8, y) + 'px';
    $('ch-m-dm').focus({ preventScroll: true });
  }
  function closeMenu() { $('ch-menu').hidden = true; menuFor = null; }

  /* ---------------- side panel (channels and conversations) ---------------- */
  function openSide() { app.classList.add('side-open'); $('ch-side-btn').setAttribute('aria-expanded', 'true'); }
  function closeSide() { app.classList.remove('side-open'); $('ch-side-btn').setAttribute('aria-expanded', 'false'); }
  function cityName(c) { return lang === 'fa' ? c.fa : lang === 'ckb' ? c.ckb : c.en; }
  function renderCities() {
    var box = $('ch-cities'); box.textContent = '';
    (CFG.cities || []).forEach(function (c) {
      var b = el('button', 'ch-city', cityName(c)); b.type = 'button';
      b.addEventListener('click', function () { var base = C.ghEncode(c.lat, c.lon, 5); join(base, true, base, cityName(c)); });
      box.appendChild(b);
    });
  }
  function locate() {
    var st = $('ch-locst');
    if (!navigator.geolocation) { st.textContent = T('loc_fail'); return; }
    st.textContent = T('locating');
    navigator.geolocation.getCurrentPosition(function (p) {
      var base = C.ghEncode(p.coords.latitude, p.coords.longitude, 7);   // about 150 m; the coordinates go no further
      st.textContent = '';
      join(base.slice(0, 5), false, base, T('here'));
    }, function (err) { st.textContent = err && err.code === 1 ? T('loc_denied') : T('loc_fail'); }, { enableHighAccuracy: false, maximumAge: 600000, timeout: 20000 });
  }
  function wireWelcome(root) {
    var a = root.querySelector('[data-act="locate"]'); if (a) { a.addEventListener('click', locate); }
    var b = root.querySelector('[data-act="cities"]'); if (b) { b.addEventListener('click', function () { openSide(); $('ch-cities').scrollIntoView({ block: 'nearest' }); }); }
    var g = root.querySelector('[data-act="help"]'); if (g) { g.addEventListener('click', openHelp); }
  }

  /* ---------------- the guide (Help button, welcome screen, first-visit tip) ---------------- */
  var helpFrom = null;
  function openHelp() {
    var h = $('ch-help'); if (!h.hidden) { return; }
    helpFrom = doc.activeElement; closeMenu(); closeSide();
    h.hidden = false; doc.body.classList.add('ch-noscroll');
    ls.set('ek_chat_help', '1'); $('ch-tip').hidden = true;
    $('ch-help-x').focus({ preventScroll: true });
  }
  function closeHelp() {
    var h = $('ch-help'); if (h.hidden) { return; }
    h.hidden = true; doc.body.classList.remove('ch-noscroll');
    if (helpFrom && helpFrom.focus && doc.contains(helpFrom)) { helpFrom.focus({ preventScroll: true }); }
  }

  /* ---------------- composer ---------------- */
  function grow() { var b = $('ch-in'); b.style.height = 'auto'; b.style.height = Math.min(160, b.scrollHeight) + 'px'; }
  function counter() {
    var n = Array.from($('ch-in').value).length, c = $('ch-count');
    c.textContent = n > MAXLEN - 200 ? num(MAXLEN - n) : '';
    c.classList.toggle('over', n > MAXLEN);
  }

  /* ---------------- the optional ecash wallet (assets/chat/wallet.js + cashu.js, loaded on first use) ---------------- */
  var wState = 0, wWait = [];
  function loadWallet(cb) {
    if (win.EKWALLET) { if (cb) { cb(); } return; }
    if (cb) { wWait.push(cb); }
    if (wState) { return; } wState = 1;
    var A = []; try { A = JSON.parse(($('ch-wassets') || {}).textContent || '[]'); } catch (e) { A = []; }
    A.forEach(function (a) {
      if (!a || a.t !== 'js' || typeof a.u !== 'string' || a.u.charAt(0) !== '/' || a.u.charAt(1) === '/' || typeof a.i !== 'string') { return; }
      var n = doc.createElement('script'); n.src = a.u; n.async = false; n.integrity = a.i;
      n.onerror = function () { wState = 0; toast(T('w_fail')); }; doc.head.appendChild(n);
    });
  }
  function tokenCard(tk, me) {
    if (win.EKWALLET) { return win.EKWALLET.card(tk, me); }
    loadWallet();
    var c = el('div', 'ch-tok'), h = el('p', 'ch-tok-h'); h.appendChild(el('span', 'ch-tok-i', '₿')); h.appendChild(el('b', '', T('w_tok'))); c.appendChild(h);
    return c;
  }
  win.EKCHAT = {
    lang: function () { return lang; }, num: num, toast: toast, clean: function (s, n) { return cleanNick(String(s || '')).slice(0, n || 60); },
    inDm: function () { return view === 'dm'; },
    insert: function (t) { var b = $('ch-in'); b.value = (b.value ? b.value.replace(/\s+$/, '') + ' ' : '') + t; grow(); counter(); b.focus({ preventScroll: true }); },
    refresh: function () { schedule(renderList); },
    ready: function () { var w = wWait; wWait = []; w.forEach(function (f) { try { f(); } catch (e) { } }); schedule(renderList); }
  };
  $('ch-wallet-btn').addEventListener('click', function () { closeSide(); loadWallet(function () { win.EKWALLET.open(); }); });

  function relabel() {
    head(); renderList(); renderDms(); renderCities();
    $('ch-nick').value = nick;
  }

  /* ---------------- wiring ---------------- */
  $('ch-form').addEventListener('submit', function (e) { e.preventDefault(); send(); });
  $('ch-in').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  $('ch-in').addEventListener('input', function () { grow(); counter(); });
  $('ch-list').addEventListener('click', function (e) { var b = e.target.closest('.ch-who'); if (b && !b.disabled) { e.stopPropagation(); openMenu(b); } });
  doc.addEventListener('click', function (e) { if (!$('ch-menu').hidden && !e.target.closest('#ch-menu')) { closeMenu(); } });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('ch-help').hidden) { closeHelp(); return; } closeMenu(); closeSide(); } });
  $('ch-help-btn').addEventListener('click', openHelp);
  $('ch-help-x').addEventListener('click', closeHelp);
  $('ch-help-ok').addEventListener('click', closeHelp);
  $('ch-help').addEventListener('click', function (e) { if (e.target === this) { closeHelp(); } });
  wireWelcome($('ch-tip'));
  $('ch-tip-x').addEventListener('click', function () { $('ch-tip').hidden = true; ls.set('ek_chat_help', '1'); });
  $('ch-m-dm').addEventListener('click', function () { var p = menuFor; closeMenu(); openDm(p); });
  $('ch-m-at').addEventListener('click', function () {
    var p = menuFor; closeMenu();
    var b = $('ch-in'); b.value = (b.value ? b.value + ' ' : '') + '@' + (nicks[p] || 'anon') + short(p) + ' '; b.focus({ preventScroll: true }); grow(); counter();
  });
  $('ch-m-mute').addEventListener('click', function () {
    var p = menuFor; closeMenu();
    if (muted[p]) { delete muted[p]; } else { muted[p] = 1; chan.msgs = chan.msgs.filter(function (m) { return m.pub !== p; }); if (dmPeer === p) { showChan(); } }
    ls.set('ek_chat_muted', JSON.stringify(Object.keys(muted).slice(0, 500)));
    schedule(renderList); schedule(renderDms); statusLine();
  });
  $('ch-unmute').addEventListener('click', function () { muted = {}; ls.del('ek_chat_muted'); statusLine(); });
  $('ch-back').addEventListener('click', showChan);
  $('ch-side-btn').addEventListener('click', function () { if (app.classList.contains('side-open')) { closeSide(); } else { openSide(); } });
  $('ch-side-close').addEventListener('click', closeSide);
  $('ch-scrim').addEventListener('click', closeSide);
  $('ch-locate').addEventListener('click', locate);
  $('ch-code-f').addEventListener('submit', function (e) {
    e.preventDefault();
    var g = $('ch-code').value.trim().toLowerCase().replace(/^#/, '');
    if (!C.ghValid(g) || g.length > 8) { toast(T('bad_code')); return; }
    $('ch-code').value = '';
    join(g, true, g, '');
  });
  $('ch-nick-f').addEventListener('submit', function (e) {
    e.preventDefault();
    var n = cleanNick($('ch-nick').value);
    if (!n) { $('ch-nick').value = nick; return; }
    nick = n; ls.set('ek_chat_nick', n); $('ch-nick').value = n;
    toast(T('nick_set', n)); schedule(renderList);
  });
  $('ch-wipe').addEventListener('click', function () {
    if (!win.confirm(T('wipe_q'))) { return; }
    ['ek_chat_seed', 'ek_chat_nick', 'ek_chat_muted', 'ek_chat_ids', 'ek_chat_last', 'ek_chat_help'].forEach(ls.del);
    pool.close();
    toast(T('wiped'));
    setTimeout(function () { win.location.reload(); }, 600);
  });
  setInterval(function () { if (!doc.hidden) { statusLine(); } }, 30000);

  /* ---------------- start ---------------- */
  $('ch-nojs-t').hidden = true;
  app.hidden = false;
  if (!ls.get('ek_chat_help')) { $('ch-tip').hidden = false; }
  if (lang !== 'fa') { ap(lang); } else { relabel(); }
  loadRelays().then(function () {
    subInbox();
    var lastC = null;
    try { lastC = JSON.parse(ls.get('ek_chat_last') || 'null'); } catch (e) { }
    var q = EMBED ? '' : (win.location.hash || '').replace(/^#/, '').toLowerCase();
    if (C.ghValid(q) && q.length <= 8) { join(q, true, q, ''); }
    else if (lastC && C.ghValid(lastC.gh) && lastC.gh.length <= 8) {
      join(lastC.gh, lastC.tp, C.ghValid(lastC.base) ? lastC.base : lastC.gh, typeof lastC.name === 'string' ? cleanNick(lastC.name) : '');
    }
  });
})();
