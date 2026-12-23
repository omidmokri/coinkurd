/* Author: Omid Dabbaghchi Mokri.
   entekhab.net — Entekhab Chat, the protocol layer (no page code here, so the same file can run in the apps later).

   * Nostr events (NIP-01): build, hash, sign and verify (BIP-340 Schnorr over secp256k1).
   * Location channels: public messages of kind 20000 tagged ["g", geohash], an optional ["n", nickname] and
     ["t", "teleport"] when the writer is not in that place; presence beats of kind 20001 (empty, no nickname).
   * Private messages (NIP-17): a kind-14 message sealed (kind 13, NIP-59) and gift-wrapped (kind 1059) for the
     reader, encrypted with NIP-44 v2 (ECDH + HKDF + ChaCha20 + HMAC-SHA256, padded lengths).
   * Identities: one random device secret kept in this browser; each channel gets its own key, HMAC-SHA256(secret,
     channel), so what someone writes in one place cannot be linked to another.
   * A small relay pool: WebSockets to public free relays, subscriptions, de-duplication, back-off on errors,
     size limits on everything that comes in, and every event checked (id and signature) before it is handed on.

   Nothing here touches the page: no DOM, no HTML. Global: window.EKCN. Needs window.EKN (noble.js). */
(function (root) {
  'use strict';
  var N = root.EKN;
  if (!N) { return; }
  var enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
  var hex = N.bytesToHex, unhex = N.hexToBytes;
  var HEX64 = /^[0-9a-f]{64}$/, HEX128 = /^[0-9a-f]{128}$/;

  /* ---------------- small helpers ---------------- */
  function now() { return Math.floor(Date.now() / 1000); }
  function utf8(s) { return enc.encode(s); }
  function b64e(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) { s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); } return btoa(s); }
  function b64d(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) { u[i] = b.charCodeAt(i); } return u; }

  /* ---------------- geohash ---------------- */
  var GH = '0123456789bcdefghjkmnpqrstuvwxyz';
  var GH_RE = /^[0-9bcdefghjkmnpqrstuvwxyz]{1,12}$/;
  function ghEncode(lat, lon, p) {
    var la = [-90, 90], lo = [-180, 180], out = '', bit = 0, ch = 0, even = true;
    while (out.length < p) {
      var r = even ? lo : la, v = even ? lon : lat, mid = (r[0] + r[1]) / 2;
      if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch = ch << 1; r[1] = mid; }
      even = !even;
      if (++bit === 5) { out += GH[ch]; bit = 0; ch = 0; }
    }
    return out;
  }
  function ghDecode(g) {
    var la = [-90, 90], lo = [-180, 180], even = true;
    for (var i = 0; i < g.length; i++) {
      var c = GH.indexOf(g[i]);
      for (var b = 4; b >= 0; b--) {
        var r = even ? lo : la, mid = (r[0] + r[1]) / 2;
        if ((c >> b) & 1) { r[0] = mid; } else { r[1] = mid; }
        even = !even;
      }
    }
    return { lat: (la[0] + la[1]) / 2, lon: (lo[0] + lo[1]) / 2 };
  }
  function ghValid(g) { return typeof g === 'string' && GH_RE.test(g); }
  /* the channel sizes, as geohash lengths */
  var LEVELS = { region: 2, province: 4, city: 5, neighborhood: 6, block: 7 };

  /* ---------------- events ---------------- */
  function serial(e) { return JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]); }
  function eventId(e) { return hex(N.sha256(utf8(serial(e)))); }
  function pubOf(sk) { return hex(N.schnorr.getPublicKey(sk)); }
  function sign(e, sk) {
    var ev = { pubkey: pubOf(sk), created_at: e.created_at || now(), kind: e.kind, tags: e.tags || [], content: e.content || '' };
    ev.id = eventId(ev);
    ev.sig = hex(N.schnorr.sign(unhex(ev.id), sk, N.randomBytes(32)));
    return ev;
  }
  /* shape check first (cheap), then the id, then the signature */
  function shapeOk(e) {
    if (!e || typeof e !== 'object') { return false; }
    if (typeof e.id !== 'string' || !HEX64.test(e.id) || typeof e.pubkey !== 'string' || !HEX64.test(e.pubkey)) { return false; }
    if (typeof e.sig !== 'string' || !HEX128.test(e.sig)) { return false; }
    if (typeof e.kind !== 'number' || e.kind < 0 || e.kind > 65535 || (e.kind | 0) !== e.kind) { return false; }
    if (typeof e.created_at !== 'number' || !isFinite(e.created_at)) { return false; }
    if (typeof e.content !== 'string' || !Array.isArray(e.tags) || e.tags.length > 64) { return false; }
    for (var i = 0; i < e.tags.length; i++) {
      var t = e.tags[i];
      if (!Array.isArray(t) || t.length > 8) { return false; }
      for (var j = 0; j < t.length; j++) { if (typeof t[j] !== 'string' || t[j].length > 1024) { return false; } }
    }
    return true;
  }
  function verify(e) {
    if (!shapeOk(e)) { return false; }
    try {
      if (eventId(e) !== e.id) { return false; }
      return N.schnorr.verify(unhex(e.sig), unhex(e.id), unhex(e.pubkey));
    } catch (x) { return false; }
  }
  function tag(e, name) { for (var i = 0; i < e.tags.length; i++) { if (e.tags[i][0] === name) { return e.tags[i][1]; } } return null; }

  /* ---------------- identities ---------------- */
  var LABEL_GEO = utf8('entekhab-chat-geo:');
  function geoKey(seed, gh) {
    /* HMAC-SHA256(seed, label || geohash); if the result is not a valid key (astronomically rare) hash again */
    var k = N.hmac(N.sha256, seed, N.concatBytes(LABEL_GEO, utf8(gh)));
    for (var i = 0; i < 8; i++) { if (N.secp256k1.utils.isValidPrivateKey(k)) { return k; } k = N.sha256(k); }
    throw new Error('key');
  }
  function newSecret() { return N.randomBytes(32); }

  /* ---------------- NIP-44 v2 ---------------- */
  var SALT = utf8('nip44-v2');
  function convKey(sk, pubHex) {
    var shared = N.secp256k1.getSharedSecret(sk, '02' + pubHex);
    return N.extract(N.sha256, shared.subarray(1, 33), SALT);
  }
  function padLen(n) {
    if (n <= 32) { return 32; }
    var next = 1 << (Math.floor(Math.log2(n - 1)) + 1), chunk = next <= 256 ? 32 : next / 8;
    return chunk * (Math.floor((n - 1) / chunk) + 1);
  }
  function msgKeys(ck, nonce) {
    var k = N.expand(N.sha256, ck, nonce, 76);
    return { key: k.subarray(0, 32), nonce: k.subarray(32, 44), mac: k.subarray(44, 76) };
  }
  function nip44Encrypt(text, ck, nonce) {
    var pt = utf8(text);
    if (pt.length < 1 || pt.length > 65535) { throw new Error('length'); }
    nonce = nonce || N.randomBytes(32);
    var padded = new Uint8Array(2 + padLen(pt.length));
    padded[0] = pt.length >> 8; padded[1] = pt.length & 255; padded.set(pt, 2);
    var k = msgKeys(ck, nonce), ct = N.chacha20(k.key, k.nonce, padded);
    var mac = N.hmac(N.sha256, k.mac, N.concatBytes(nonce, ct));
    return b64e(N.concatBytes(new Uint8Array([2]), nonce, ct, mac));
  }
  function nip44Decrypt(payload, ck) {
    if (typeof payload !== 'string' || payload.length < 132 || payload.length > 87472 || payload[0] === '#') { throw new Error('payload'); }
    var d = b64d(payload);
    if (d.length < 99 || d.length > 65603 || d[0] !== 2) { throw new Error('version'); }
    var nonce = d.subarray(1, 33), ct = d.subarray(33, d.length - 32), mac = d.subarray(d.length - 32);
    var k = msgKeys(ck, nonce);
    if (!N.equalBytes(N.hmac(N.sha256, k.mac, N.concatBytes(nonce, ct)), mac)) { throw new Error('mac'); }
    var pad = N.chacha20(k.key, k.nonce, ct), n = (pad[0] << 8) | pad[1];
    if (n < 1 || n > 65535 || pad.length !== 2 + padLen(n)) { throw new Error('padding'); }
    return dec.decode(pad.subarray(2, 2 + n));
  }

  /* ---------------- NIP-17 / NIP-59 private messages ---------------- */
  var TWO_DAYS = 2 * 24 * 3600;
  function randPast() { var r = new Uint32Array(1); root.crypto.getRandomValues(r); return now() - (r[0] % TWO_DAYS); }
  function wrapFor(rumor, senderSk, recipient) {
    var seal = sign({ kind: 13, tags: [], created_at: randPast(), content: nip44Encrypt(JSON.stringify(rumor), convKey(senderSk, recipient)) }, senderSk);
    var eph = N.secp256k1.utils.randomPrivateKey();
    return sign({ kind: 1059, tags: [['p', recipient]], created_at: randPast(), content: nip44Encrypt(JSON.stringify(seal), convKey(eph, recipient)) }, eph);
  }
  /* -> [wrap for the reader, wrap for the writer's own other sessions] */
  function dmWraps(text, senderSk, recipient) {
    var me = pubOf(senderSk);
    var rumor = { pubkey: me, created_at: now(), kind: 14, tags: [['p', recipient]], content: text };
    rumor.id = eventId(rumor);
    var out = [wrapFor(rumor, senderSk, recipient)];
    if (recipient !== me) { out.push(wrapFor(rumor, senderSk, me)); }
    return { rumor: rumor, wraps: out };
  }
  /* a verified gift wrap -> {from, to, text, at, id} or null */
  function dmOpen(wrap, mySk) {
    try {
      if (wrap.kind !== 1059) { return null; }
      var seal = JSON.parse(nip44Decrypt(wrap.content, convKey(mySk, wrap.pubkey)));
      if (!verify(seal) || seal.kind !== 13) { return null; }
      var rumor = JSON.parse(nip44Decrypt(seal.content, convKey(mySk, seal.pubkey)));
      if (!rumor || rumor.kind !== 14 || rumor.pubkey !== seal.pubkey || typeof rumor.content !== 'string') { return null; }
      if (typeof rumor.created_at !== 'number' || !Array.isArray(rumor.tags)) { return null; }
      var to = null;
      for (var i = 0; i < rumor.tags.length; i++) { var t = rumor.tags[i]; if (Array.isArray(t) && t[0] === 'p' && typeof t[1] === 'string' && HEX64.test(t[1])) { to = t[1]; break; } }
      var id = typeof rumor.id === 'string' && HEX64.test(rumor.id) ? rumor.id : wrap.id;
      return { from: seal.pubkey, to: to, text: rumor.content, at: rumor.created_at, id: id };
    } catch (x) { return null; }
  }

  /* ---------------- channel messages ---------------- */
  function geoMessage(text, gh, sk, nick, teleported) {
    var tags = [['g', gh]];
    if (nick) { tags.push(['n', nick]); }
    if (teleported) { tags.push(['t', 'teleport']); }
    return sign({ kind: 20000, tags: tags, content: text }, sk);
  }
  function geoPresence(gh, sk) { return sign({ kind: 20001, tags: [['g', gh]], content: '' }, sk); }

  /* ---------------- the analysis feed ----------------
     Ordinary public Nostr notes (kind 1) marked #entekhab, so any Nostr app can read, follow, like and repost them,
     and likes (kind 7), reposts (kind 6), the follow list (kind 3) and the profile name (kind 0) are the usual kinds.
     The feed has one key per browser, kept apart from the chat keys; its public address (npub) can be shared. */
  var B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  function b32poly(v) { var G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3], c = 1; for (var i = 0; i < v.length; i++) { var t = c >> 25; c = ((c & 0x1ffffff) << 5) ^ v[i]; for (var j = 0; j < 5; j++) { if ((t >> j) & 1) { c ^= G[j]; } } } return c; }
  function b32hrp(h) { var r = []; for (var i = 0; i < h.length; i++) { r.push(h.charCodeAt(i) >> 5); } r.push(0); for (i = 0; i < h.length; i++) { r.push(h.charCodeAt(i) & 31); } return r; }
  function conv(data, from, to, pad) { var acc = 0, bits = 0, out = [], max = (1 << to) - 1; for (var i = 0; i < data.length; i++) { acc = (acc << from) | data[i]; bits += from; while (bits >= to) { bits -= to; out.push((acc >> bits) & max); } } if (pad && bits) { out.push((acc << (to - bits)) & max); } else if (!pad && (bits >= from || ((acc << (to - bits)) & max))) { return null; } return out; }
  function bech32(hrp, bytes) {
    var d = conv(bytes, 8, 5, true), v = b32hrp(hrp).concat(d, [0, 0, 0, 0, 0, 0]), m = b32poly(v) ^ 1, s = hrp + '1';
    for (var i = 0; i < d.length; i++) { s += B32[d[i]]; } for (i = 0; i < 6; i++) { s += B32[(m >> (5 * (5 - i))) & 31]; } return s;
  }
  function unbech32(str) {
    str = String(str || '').toLowerCase().trim(); var p = str.lastIndexOf('1'); if (p < 1 || str.length > 200) { return null; }
    var hrp = str.slice(0, p), d = []; for (var i = p + 1; i < str.length; i++) { var c = B32.indexOf(str[i]); if (c < 0) { return null; } d.push(c); }
    if (d.length < 7 || b32poly(b32hrp(hrp).concat(d)) !== 1) { return null; }
    var by = conv(d.slice(0, -6), 5, 8, false); return by ? { hrp: hrp, bytes: new Uint8Array(by) } : null;
  }
  function npub(pubHex) { return bech32('npub', unhex(pubHex)); }
  function npubHex(s) { var r = unbech32(s); return r && r.hrp === 'npub' && r.bytes.length === 32 ? hex(r.bytes) : (/^[0-9a-f]{64}$/.test(s) ? s : null); }
  function nsec(sk) { return bech32('nsec', sk); }
  function hashtags(text) { var t = {}, m, re = /(^|\s)#([\p{L}\p{M}\p{N}_\u200c]{2,30})/gu; while ((m = re.exec(text))) { t[m[2].toLowerCase()] = 1; } return Object.keys(t).slice(0, 8); }
  function feedNote(text, sk) {
    if (!/(^|\s)#entekhab(\s|$)/i.test(text)) { text = text.replace(/\s+$/, '') + '\n\n#entekhab'; }
    var tags = hashtags(text).map(function (h) { return ['t', h]; }); if (!tags.some(function (x) { return x[1] === 'entekhab'; })) { tags.push(['t', 'entekhab']); }
    return sign({ kind: 1, tags: tags, content: text }, sk);
  }
  function feedLike(e, sk) { return sign({ kind: 7, tags: [['e', e.id], ['p', e.pubkey], ['k', '1']], content: '+' }, sk); }
  function feedRepost(e, sk, relay) { return sign({ kind: 6, tags: [['e', e.id, relay || ''], ['p', e.pubkey]], content: JSON.stringify(e) }, sk); }
  function feedFollows(list, sk) { return sign({ kind: 3, tags: list.slice(0, 2000).map(function (p) { return ['p', p]; }), content: '' }, sk); }
  function feedProfile(name, sk) { return sign({ kind: 0, tags: [], content: JSON.stringify({ name: name, about: 'entekhab.net' }) }, sk); }

  /* ---------------- market rooms ----------------
     Seven fixed public rooms about the market. A room message is a NIP-28 public-chat message (kind 42) whose root
     is the room's id: SHA-256 of "entekhab-market-room:" and the room's short name, the same everywhere. Relays keep
     these, so a room shows the last day. Each room has its own key for the writer, made from the browser's seed, so
     a name in a room cannot be linked to the writer's area channels, groups or other rooms. */
  var ROOMS = ['btc', 'eth', 'alt', 'fut', 'ta', 'defi', 'qa'];
  function roomId(r) { return hex(N.sha256(utf8('entekhab-market-room:' + r))); }
  function roomMessage(text, r, sk, nick) {
    var tags = [['e', roomId(r), '', 'root']];
    if (nick) { tags.push(['n', nick]); }
    return sign({ kind: 42, tags: tags, content: text }, sk);
  }

  /* ---------------- private groups ----------------
     A group is one 32-byte secret. Whoever holds it can read and write; nobody else, relays included, can.
     * the group's address on the relays is a key pair made from the secret (HMAC "entekhab-chat-group-key");
     * a message is a Nostr event (kind 9, tag h = the group's address) signed by the writer's own key for this group,
       sealed with NIP-44 to the group's address under a throw-away key, and posted as a gift wrap (kind 1059);
     * a writer's key for a group comes from the browser's seed and the group's address, so the same person is
       one name inside the group but cannot be linked to their channel keys or to their other groups;
     * a group with a password: the secret is PBKDF2-SHA-256 (310 000 rounds) of the password, salted with the
       group's name, so anyone who knows both names the same group, and a weak password can be guessed;
     * an invitation code carries the secret and the name: "ekg1-" + base64url(secret) + "." + base64url(name). */
  var LABEL_GRP = utf8('entekhab-chat-group-key'), LABEL_MEM = utf8('entekhab-chat-grp:');
  function okKey(k) { for (var i = 0; i < 8; i++) { if (N.secp256k1.utils.isValidPrivateKey(k)) { return k; } k = N.sha256(k); } throw new Error('key'); }
  function groupName(s) { return String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function groupKeys(secret) { var sk = okKey(N.hmac(N.sha256, secret, LABEL_GRP)); return { sk: sk, pub: pubOf(sk) }; }
  function memberKey(seed, gpub) { return okKey(N.hmac(N.sha256, seed, N.concatBytes(LABEL_MEM, utf8(gpub)))); }
  function groupFromPassword(name, pass) {
    var S = root.crypto && root.crypto.subtle;
    if (!S) { return Promise.reject(new Error('subtle')); }
    return S.importKey('raw', utf8(String(pass).normalize('NFC')), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return S.deriveBits({ name: 'PBKDF2', salt: utf8('entekhab-chat-group-v1:' + groupName(name)), iterations: 310000, hash: 'SHA-256' }, k, 256);
    }).then(function (b) { return new Uint8Array(b); });
  }
  function b64u(u8) { return b64e(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64ud(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) { s += '='; } return b64d(s); }
  var INVITE_RE = /^ekg1-([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{1,160})$/;
  function groupInvite(secret, name) { return 'ekg1-' + b64u(secret) + '.' + b64u(utf8(String(name).slice(0, 60))); }
  function groupParse(code) {
    var m = INVITE_RE.exec(String(code || '').trim());
    if (!m) { return null; }
    try { var k = b64ud(m[1]), n = dec.decode(b64ud(m[2])); return k.length === 32 && n ? { secret: k, name: n } : null; } catch (x) { return null; }
  }
  function groupWrap(text, gpub, memberSk, nick) {
    var tags = [['h', gpub]];
    if (nick) { tags.push(['n', nick]); }
    var inner = sign({ kind: 9, tags: tags, content: text }, memberSk);
    var eph = N.secp256k1.utils.randomPrivateKey();
    return { inner: inner, wrap: sign({ kind: 1059, tags: [['p', gpub]], created_at: randPast(), content: nip44Encrypt(JSON.stringify(inner), convKey(eph, gpub)) }, eph) };
  }
  function groupOpen(wrap, g) {
    try {
      if (wrap.kind !== 1059 || tag(wrap, 'p') !== g.pub) { return null; }
      var inner = JSON.parse(nip44Decrypt(wrap.content, convKey(g.sk, wrap.pubkey)));
      if (!inner || inner.kind !== 9 || !verify(inner) || tag(inner, 'h') !== g.pub || typeof inner.content !== 'string') { return null; }
      return inner;
    } catch (x) { return null; }
  }

  /* ---------------- relays ---------------- */
  var MAX_FRAME = 256 * 1024;         // a relay frame larger than this is dropped unread
  function relayUrl(u) {
    if (typeof u !== 'string') { return null; }
    u = u.trim().toLowerCase();
    if (u.indexOf('://') < 0) { u = 'wss://' + u; }
    var m = /^wss:\/\/([a-z0-9.-]{1,253})(:\d{1,5})?(\/[a-z0-9._~\/-]{0,64})?$/.exec(u);
    if (!m || m[1].indexOf('.') < 0 || /(^|\.)(localhost|local|internal|lan)$/.test(m[1]) || /^\d+\.\d+\.\d+\.\d+$/.test(m[1])) { return null; }
    return 'wss://' + m[1] + (m[2] || '') + (m[3] && m[3] !== '/' ? m[3] : '');
  }
  /* the n relays nearest a geohash's centre, from [[host, lat, lon], …] */
  function nearest(list, gh, n) {
    var c = ghDecode(gh), r = Math.PI / 180;
    function dist(a) { var dLa = (a[1] - c.lat) * r, dLo = (a[2] - c.lon) * r, h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(c.lat * r) * Math.cos(a[1] * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2); return h; }
    return list.slice().sort(function (a, b) { return dist(a) - dist(b); }).slice(0, n).map(function (a) { return relayUrl(a[0]); }).filter(Boolean);
  }

  function Pool(opts) {
    opts = opts || {};
    this.relays = {};          // url -> {ws, url, tries, open, timer, want}
    this.subs = {};            // id -> {filters, urls:{url:1}, onEvent, onEose}
    this.seen = {};            // event id -> time
    this.seenN = 0;
    this.onState = opts.onState || function () { };
    this.verifyBudget = opts.verifyBudget || 400;   // events checked per second at most
    this._vb = { t: 0, n: 0 };
  }
  Pool.prototype._ensure = function (url) {
    var self = this, R = self.relays[url];
    if (R && R.ws) { return R; }
    if (!R) { R = self.relays[url] = { url: url, tries: 0, open: false, timer: 0, queue: [] }; }
    if (R.timer) { return R; }
    var ws;
    try { ws = new WebSocket(url); } catch (x) { self._retry(R); return R; }
    R.ws = ws;
    ws.onopen = function () {
      R.open = true; R.tries = 0; self.onState();
      for (var id in self.subs) { if (self.subs[id].urls[url]) { self._send(R, ['REQ', id].concat(self.subs[id].filters)); } }
      var q = R.queue; R.queue = [];
      for (var i = 0; i < q.length; i++) { self._send(R, q[i]); }
    };
    ws.onmessage = function (m) { self._in(R, m.data); };
    ws.onclose = function () { R.ws = null; R.open = false; self.onState(); if (self._wanted(url)) { self._retry(R); } };
    ws.onerror = function () { };
    return R;
  };
  Pool.prototype._wanted = function (url) { for (var id in this.subs) { if (this.subs[id].urls[url]) { return true; } } var R = this.relays[url]; return !!(R && (R.keep || R.hold > Date.now())); };
  Pool.prototype._retry = function (R) {
    var self = this, wait = Math.min(60000, 1500 * Math.pow(2, Math.min(R.tries++, 6))) * (0.75 + Math.random() * 0.5);
    R.timer = setTimeout(function () { R.timer = 0; if (self._wanted(R.url)) { self._ensure(R.url); } }, wait);
  };
  Pool.prototype._send = function (R, msg) {
    if (R.ws && R.open) { try { R.ws.send(JSON.stringify(msg)); return true; } catch (x) { } }
    else if (R.queue.length < 50) { R.queue.push(msg); }
    return false;
  };
  Pool.prototype._in = function (R, data) {
    if (typeof data !== 'string' || data.length > MAX_FRAME) { return; }
    var m; try { m = JSON.parse(data); } catch (x) { return; }
    if (!Array.isArray(m)) { return; }
    var S;
    if (m[0] === 'EVENT' && typeof m[1] === 'string' && (S = this.subs[m[1]])) {
      var e = m[2];
      if (!e || typeof e.id !== 'string' || this.seen[e.id]) { return; }
      var t = Date.now(), vb = this._vb;
      if (t - vb.t > 1000) { vb.t = t; vb.n = 0; }
      if (++vb.n > this.verifyBudget) { return; }         // a relay flooding us: drop the excess unread
      if (!verify(e)) { return; }
      if (!this._match(S.filters, e)) { return; }         // a relay sending what we did not ask for
      this._mark(e.id);
      S.onEvent(e, R.url);
      /* a live event (after the relay's stored ones) can be handed on to the phones around */
      if (this.meshFwd && S.live && S.live[R.url]) { this.meshFwd(e); }
    } else if (m[0] === 'EOSE' && (S = this.subs[m[1]])) {
      (S.live || (S.live = {}))[R.url] = 1;
      if (S.onEose) { S.onEose(R.url); }
    } else if (m[0] === 'OK' && typeof m[1] === 'string') {
      var cb = this._ok && this._ok[m[1]];
      if (cb) { cb(R.url, m[2] === true, typeof m[3] === 'string' ? m[3].slice(0, 200) : ''); }
    }
  };
  Pool.prototype._match = function (filters, e) {
    for (var i = 0; i < filters.length; i++) {
      var f = filters[i], ok = true;
      if (f.kinds && f.kinds.indexOf(e.kind) < 0) { ok = false; }
      if (f.authors && f.authors.indexOf(e.pubkey) < 0) { ok = false; }
      if (f.ids && f.ids.indexOf(e.id) < 0) { ok = false; }
      if (f.since && e.created_at < f.since) { ok = false; }
      if (f.until && e.created_at > f.until) { ok = false; }
      for (var k in f) {
        if (ok && k[0] === '#') {
          var want = f[k], name = k.slice(1), hit = false;
          for (var j = 0; j < e.tags.length; j++) { if (e.tags[j][0] === name && want.indexOf(e.tags[j][1]) >= 0) { hit = true; break; } }
          if (!hit) { ok = false; }
        }
      }
      if (ok) { return true; }
    }
    return false;
  };
  Pool.prototype._mark = function (id) {
    this.seen[id] = 1;
    if (++this.seenN > 20000) { this.seen = {}; this.seenN = 0; this.seen[id] = 1; }
  };
  Pool.prototype.sub = function (id, urls, filters, onEvent, onEose) {
    this.unsub(id);
    var S = this.subs[id] = { filters: filters, urls: {}, onEvent: onEvent, onEose: onEose };
    for (var i = 0; i < urls.length; i++) {
      S.urls[urls[i]] = 1;
      var R = this._ensure(urls[i]);
      if (R.open) { this._send(R, ['REQ', id].concat(filters)); }
    }
    this._gc();
  };
  Pool.prototype.unsub = function (id) {
    var S = this.subs[id];
    if (!S) { return; }
    delete this.subs[id];
    for (var u in S.urls) { var R = this.relays[u]; if (R && R.open) { this._send(R, ['CLOSE', id]); } }
    this._gc();
  };
  Pool.prototype._gc = function () {
    for (var u in this.relays) {
      if (!this._wanted(u)) {
        var R = this.relays[u];
        if (R.timer) { clearTimeout(R.timer); }
        if (R.ws) { try { R.ws.onclose = null; R.ws.close(); } catch (x) { } }
        delete this.relays[u];
      }
    }
    this.onState();
  };
  /* publish to urls; cb(url, ok, reason) once per relay that answers */
  Pool.prototype.publish = function (e, urls, cb, noMesh) {
    this._mark(e.id);
    if (cb) { this._ok = this._ok || {}; this._ok[e.id] = cb; var o = this._ok; setTimeout(function () { delete o[e.id]; }, 15000); }
    /* the same event also goes to the phones around (the nearby network); "mesh:" counts as a relay that took it */
    if (!noMesh && this.meshOut && this.meshOut(e) && cb) { setTimeout(function () { cb('mesh:', true, ''); }, 0); }
    for (var i = 0; i < urls.length; i++) {
      var R = this.relays[urls[i]] || this._ensure(urls[i]);
      R.hold = Date.now() + 30000;   /* keep this relay (and retry it) until the message has had time to go out */
      this._send(R, ['EVENT', e]);
    }
  };
  /* an event from the nearby network (Bluetooth, through the Entekhab app): checked exactly like one from a relay
     (signature, then the filters it must match) and given to every subscription that asked for it */
  Pool.prototype.meshIn = function (e) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || this.seen[e.id] || !Array.isArray(e.tags)) { return false; }
    var t = Date.now(), vb = this._vb;
    if (t - vb.t > 1000) { vb.t = t; vb.n = 0; }
    if (++vb.n > this.verifyBudget) { return false; }
    if (!verify(e)) { return false; }
    this._mark(e.id);
    var hit = false;
    for (var id in this.subs) { var S = this.subs[id]; if (this._match(S.filters, e)) { hit = true; S.onEvent(e, 'mesh:'); } }
    if (this.onMeshIn) { this.onMeshIn(e, hit); }
    return true;
  };
  /* the connection came back: reconnect every wanted relay now instead of waiting out its back-off */
  Pool.prototype.kick = function () {
    for (var u in this.relays) {
      var R = this.relays[u];
      if (!R.ws && this._wanted(u)) { clearTimeout(R.timer); R.timer = 0; R.tries = 0; this._ensure(u); }
    }
  };
  Pool.prototype.status = function () {
    var n = 0, up = 0;
    for (var u in this.relays) { n++; if (this.relays[u].open) { up++; } }
    return { relays: n, open: up };
  };
  Pool.prototype.close = function () { this.subs = {}; this._gc(); };

  root.EKCN = {
    now: now, ghEncode: ghEncode, ghDecode: ghDecode, ghValid: ghValid, LEVELS: LEVELS,
    sign: sign, verify: verify, eventId: eventId, pubOf: pubOf, tag: tag,
    geoKey: geoKey, newSecret: newSecret, hex: hex, unhex: unhex,
    convKey: convKey, nip44Encrypt: nip44Encrypt, nip44Decrypt: nip44Decrypt, padLen: padLen,
    dmWraps: dmWraps, dmOpen: dmOpen, geoMessage: geoMessage, geoPresence: geoPresence, ROOMS: ROOMS, roomId: roomId, roomMessage: roomMessage, npub: npub, npubHex: npubHex, nsec: nsec, hashtags: hashtags, feedNote: feedNote, feedLike: feedLike, feedRepost: feedRepost, feedFollows: feedFollows, feedProfile: feedProfile,
    groupName: groupName, groupKeys: groupKeys, memberKey: memberKey, groupFromPassword: groupFromPassword,
    groupInvite: groupInvite, groupParse: groupParse, groupWrap: groupWrap, groupOpen: groupOpen,
    relayUrl: relayUrl, nearest: nearest, Pool: Pool
  };
})(typeof window !== 'undefined' ? window : globalThis);
