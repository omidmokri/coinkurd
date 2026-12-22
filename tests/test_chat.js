/* Author: Omid Dabbaghchi Mokri. Tests for assets/chat/core.js: NIP-44 v2 against the published vectors
   (tests/data/nip44.vectors.json), event signing, geohash, private-message round trip, relay URL checks.
   Run: node tests/test_chat.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..');
var ctx = { TextEncoder: TextEncoder, TextDecoder: TextDecoder, atob: atob, btoa: btoa, crypto: require('crypto').webcrypto, Math: Math, JSON: JSON, Uint8Array: Uint8Array, Uint32Array: Uint32Array, setTimeout: setTimeout, clearTimeout: clearTimeout, console: console };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/noble.js'), 'utf8') + '\nwindow.EKN=EKN;', ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/core.js'), 'utf8'), ctx);
var C = ctx.EKCN, N = ctx.EKN, fails = 0, n = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log('FAIL', m); } }
var V = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/nip44.vectors.json'), 'utf8')).v2;
V.valid.get_conversation_key.forEach(function (t) { ok(C.hex(C.convKey(C.unhex(t.sec1), t.pub2)) === t.conversation_key, 'conv ' + t.conversation_key); });
V.valid.calc_padded_len.forEach(function (t) { ok(C.padLen(t[0]) === t[1], 'pad ' + t[0]); });
V.valid.encrypt_decrypt.forEach(function (t) {
  var ck = C.convKey(C.unhex(t.sec1), C.pubOf(C.unhex(t.sec2)));
  ok(C.hex(ck) === t.conversation_key, 'ed conv');
  ok(C.nip44Encrypt(t.plaintext, ck, C.unhex(t.nonce)) === t.payload, 'enc ' + t.plaintext.slice(0, 20));
  ok(C.nip44Decrypt(t.payload, ck) === t.plaintext, 'dec ' + t.plaintext.slice(0, 20));
});
V.invalid.decrypt.forEach(function (t) {
  var threw = false; try { C.nip44Decrypt(t.payload, C.unhex(t.conversation_key)); } catch (e) { threw = true; } ok(threw, 'invalid ' + t.note);
});
V.invalid.get_conversation_key.forEach(function (t) { var threw = false; try { C.convKey(C.unhex(t.sec1), t.pub2); } catch (e) { threw = true; } ok(threw, 'badkey ' + t.note); });
/* geohash */
ok(C.ghEncode(57.64911, 10.40744, 11) === 'u4pruydqqvj', 'geohash');
var d = C.ghDecode('u4pruydqqvj'); ok(Math.abs(d.lat - 57.64911) < 1e-4 && Math.abs(d.lon - 10.40744) < 1e-4, 'decode');
ok(C.ghValid('sv8') && !C.ghValid('sva') && !C.ghValid(''), 'valid');
/* events */
var seed = C.newSecret(), a = C.geoKey(seed, 'sv8x'), b = C.geoKey(seed, 'sv8y');
ok(C.hex(a) !== C.hex(b), 'per-channel keys');
var e = C.geoMessage('سلام <b>x</b>', 'sv8x', a, 'omid', true);
ok(C.verify(e) && e.kind === 20000 && C.tag(e, 'g') === 'sv8x' && C.tag(e, 'n') === 'omid' && C.tag(e, 't') === 'teleport', 'geo message');
var bad = JSON.parse(JSON.stringify(e)); bad.content = 'x'; ok(!C.verify(bad), 'tamper');
var p = C.geoPresence('sv8x', a); ok(C.verify(p) && p.kind === 20001 && p.tags.length === 1 && p.content === '', 'presence');
/* private messages */
var r = C.dmWraps('یک پیام خصوصی', a, C.pubOf(b));
ok(r.wraps.length === 2 && r.wraps.every(function (w) { return C.verify(w) && w.kind === 1059; }), 'wraps');
ok(r.wraps[0].pubkey !== C.pubOf(a), 'wrap key is random');
var got = C.dmOpen(r.wraps[0], b); ok(got && got.text === 'یک پیام خصوصی' && got.from === C.pubOf(a) && got.to === C.pubOf(b), 'open');
var self = C.dmOpen(r.wraps[1], a); ok(self && self.text === 'یک پیام خصوصی' && self.to === C.pubOf(b), 'self copy');
ok(C.dmOpen(r.wraps[0], a) === null, 'wrong reader');
/* private groups */
var gs = C.newSecret(), g = C.groupKeys(gs), g2 = C.groupKeys(C.newSecret());
ok(/^[0-9a-f]{64}$/.test(g.pub) && g.pub !== g2.pub, 'group keys');
var ma = C.memberKey(seed, g.pub), mb = C.memberKey(C.newSecret(), g.pub);
ok(C.hex(ma) !== C.hex(C.memberKey(seed, g2.pub)) && C.hex(ma) !== C.hex(a), 'member key per group');
var gw = C.groupWrap('سلام گروه', g.pub, ma, 'omid');
ok(C.verify(gw.wrap) && gw.wrap.kind === 1059 && C.tag(gw.wrap, 'p') === g.pub && gw.wrap.pubkey !== C.pubOf(ma), 'group wrap');
var gi = C.groupOpen(gw.wrap, g); ok(gi && gi.content === 'سلام گروه' && gi.pubkey === C.pubOf(ma) && C.tag(gi, 'n') === 'omid', 'group open');
ok(C.groupOpen(gw.wrap, g2) === null, 'other group cannot read');
var gbad = JSON.parse(JSON.stringify(gw.wrap)); gbad.tags = [['p', g2.pub]]; ok(C.groupOpen(gbad, g) === null, 'retagged wrap');
var inv = C.groupInvite(gs, 'دوستان سنه'), gp = C.groupParse(inv);
ok(/^ekg1-[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]+$/.test(inv) && gp && C.hex(gp.secret) === C.hex(gs) && gp.name === 'دوستان سنه', 'invite');
ok(C.groupParse('ekg1-abc.def') === null && C.groupParse('x') === null && C.groupParse('ekg1-' + 'A'.repeat(43) + '.') === null, 'bad invite');
ok(C.groupName('  Kurd   Coin ') === 'kurd coin', 'group name');
var pending = C.groupFromPassword('Kurd Coin', 'secret-pass-1').then(function (k1) {
  return C.groupFromPassword(' kurd  coin', 'secret-pass-1').then(function (k2) {
    return C.groupFromPassword('kurd coin', 'secret-pass-2').then(function (k3) {
      ok(k1.length === 32 && C.hex(k1) === C.hex(k2), 'password group: same name and password -> same group');
      ok(C.hex(k1) !== C.hex(k3), 'password group: other password -> other group');
    });
  });
});
/* market rooms: a fixed id per room, NIP-28 message shape, signed by the room key */
(function () {
  ok(C.ROOMS.length === 7 && C.ROOMS.indexOf('btc') === 0, 'rooms: seven rooms');
  var id1 = C.roomId('btc'), id2 = C.roomId('eth');
  ok(/^[0-9a-f]{64}$/.test(id1) && id1 !== id2 && id1 === C.roomId('btc'), 'rooms: stable distinct ids');
  var sk = C.geoKey(C.newSecret(), 'r:btc'), e = C.roomMessage('hello', 'btc', sk, 'omid');
  ok(e.kind === 42 && e.tags[0][0] === 'e' && e.tags[0][1] === id1 && e.tags[0][3] === 'root' && C.tag(e, 'n') === 'omid' && C.verify(e), 'rooms: message shape and signature');
})();
/* the analysis feed: NIP-19 addresses, hashtags, the usual Nostr kinds */
(function () {
  var hx = '3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d', np = 'npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6';
  ok(C.npub(hx) === np && C.npubHex(np) === hx && C.npubHex('npub1xyz') === null, 'feed: npub matches the NIP-19 example');
  ok(JSON.stringify(C.hashtags('a #بیت‌کوین b #BTC #btc')) === '["بیت‌کوین","btc"]', 'feed: hashtags with ZWNJ, case folded');
  var sk = C.geoKey(C.newSecret(), 'f:me'), n = C.feedNote('تحلیل #eth', sk);
  ok(n.kind === 1 && /#entekhab$/.test(n.content) && n.tags.some(function (t) { return t[1] === 'entekhab'; }) && n.tags.some(function (t) { return t[1] === 'eth'; }) && C.verify(n), 'feed: note carries #entekhab and its hashtags');
  var l = C.feedLike(n, sk), r = C.feedRepost(n, sk, 'wss://nos.lol'), f = C.feedFollows([hx], sk), pr = C.feedProfile('omid', sk);
  ok(l.kind === 7 && l.content === '+' && C.tag(l, 'e') === n.id && C.tag(l, 'p') === n.pubkey, 'feed: like (kind 7)');
  ok(r.kind === 6 && JSON.parse(r.content).id === n.id && C.tag(r, 'e') === n.id, 'feed: repost (kind 6)');
  ok(f.kind === 3 && C.tag(f, 'p') === hx && pr.kind === 0 && JSON.parse(pr.content).name === 'omid', 'feed: follow list and profile');
  ok(/^nsec1[02-9ac-hj-np-z]{58}$/.test(C.nsec(sk)), 'feed: nsec export format');
})();
/* relay urls */
ok(C.relayUrl('nos.lol') === 'wss://nos.lol', 'url1');
ok(C.relayUrl('ws://x.com') === null && C.relayUrl('wss://localhost') === null && C.relayUrl('wss://10.0.0.1') === null, 'url2');
ok(C.relayUrl('wss://relay.example.com/inbox') === 'wss://relay.example.com/inbox', 'url3');
var near = C.nearest([['a.com', 35.5, 45.4], ['b.com', 52.5, 13.4], ['c.com', 40.7, -74]], C.ghEncode(35.56, 45.43, 5), 2);
ok(near[0] === 'wss://a.com' && near[1] === 'wss://b.com', 'nearest');
/* a relay that only carries an outgoing message is kept (not closed by clean-up) until the message has had time to go out */
(function () {
  var made = [], G = ctx; var old = G.WebSocket;
  G.WebSocket = function (u) { this.url = u; this.sent = []; made.push(this); };
  G.WebSocket.prototype.send = function (d) { this.sent.push(d); };
  G.WebSocket.prototype.close = function () { this.closed = true; };
  var P = new C.Pool(function () { });
  P.sub('a', ['wss://a.example'], [{ kinds: [1] }], function () { });
  P.publish({ id: 'f'.repeat(64), kind: 20000 }, ['wss://b.example'], function () { });
  P._gc();
  ok(!!P.relays['wss://b.example'] && !made[1].closed, 'outbox: relay with a message waiting survives clean-up');
  P.relays['wss://b.example'].hold = Date.now() - 1; P._gc();
  ok(!P.relays['wss://b.example'] && made[1].closed, 'outbox: relay closed once its wait is over');
  G.WebSocket = old;
})();
pending.then(function () { console.log((n - fails) + '/' + n + ' passed'); process.exit(fails ? 1 : 0); }, function (x) { console.log('FAIL password', x); process.exit(1); });
