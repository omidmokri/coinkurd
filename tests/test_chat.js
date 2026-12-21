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
/* relay urls */
ok(C.relayUrl('nos.lol') === 'wss://nos.lol', 'url1');
ok(C.relayUrl('ws://x.com') === null && C.relayUrl('wss://localhost') === null && C.relayUrl('wss://10.0.0.1') === null, 'url2');
ok(C.relayUrl('wss://relay.example.com/inbox') === 'wss://relay.example.com/inbox', 'url3');
var near = C.nearest([['a.com', 35.5, 45.4], ['b.com', 52.5, 13.4], ['c.com', 40.7, -74]], C.ghEncode(35.56, 45.43, 5), 2);
ok(near[0] === 'wss://a.com' && near[1] === 'wss://b.com', 'nearest');
console.log((n - fails) + '/' + n + ' passed');
process.exit(fails ? 1 : 0);
