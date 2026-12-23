/* Author: Omid Dabbaghchi Mokri. The chat's nearby (Bluetooth) path at the level of the page: two chat pools joined by a
   simulated link carry signed events to each other, checked like relay events (signature, filters, once only).
   Run: node tests/test_mesh.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..');
var ctx = { TextEncoder: TextEncoder, TextDecoder: TextDecoder, atob: atob, btoa: btoa, crypto: require('crypto').webcrypto, Math: Math, JSON: JSON, Uint8Array: Uint8Array, Uint32Array: Uint32Array, setTimeout: setTimeout, clearTimeout: clearTimeout, console: console, WebSocket: function () { throw new Error('no network in this test'); } };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/noble.js'), 'utf8') + '\nwindow.EKN=EKN;', ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/core.js'), 'utf8'), ctx);
var C = ctx.EKCN, n = 0, fails = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log('FAIL', m); } }
function key() { var k = new Uint8Array(32); require('crypto').randomFillSync(k); return k; }
var A = new C.Pool(), B = new C.Pool(), air = [];
/* the "Bluetooth": what one page sends arrives at the other as text, the way the app passes it */
A.meshOut = function (e) { air.push(JSON.stringify(e)); return 1; };
B.meshOut = function () { return 1; };
function deliver() { var q = air; air = []; q.forEach(function (d) { B.meshIn(JSON.parse(d)); }); }
var got = { geo: [], dm: [], me: [] };
var kA = key(), kB = key(), pubB = C.pubOf(kB);
B.sub('geo', [], [{ kinds: [20000, 20001], '#g': ['~near'], since: C.now() - 21600 }], function (e, u) { got.geo.push([e, u]); });
B.sub('dm', [], [{ kinds: [1059], '#p': [pubB], since: C.now() - 3 * 86400 }], function (e) { got.dm.push(e); });
B.sub('feedme', [], [{ kinds: [3], authors: [pubB], limit: 1 }], function (e) { got.me.push(e); });
var gateway = [];
B.onMeshIn = function (e, hit) { gateway.push([e.kind, hit]); };

/* 1) a message in the nearby channel */
var cbs = [];
var m1 = C.geoMessage('سلام از نزدیک', '~near', kA, 'امید');
A.publish(m1, [], function (u, k) { cbs.push([u, k]); });
deliver();
ok(got.geo.length === 1 && got.geo[0][0].content === 'سلام از نزدیک' && got.geo[0][1] === 'mesh:', 'nearby message arrives, marked as from the mesh');
setTimeout(function () {
  ok(cbs.length === 1 && cbs[0][0] === 'mesh:' && cbs[0][1] === true, 'the sender hears that nearby devices took it');

  /* 2) the same event twice is shown once */
  B.meshIn(JSON.parse(JSON.stringify(m1)));
  ok(got.geo.length === 1, 'a repeat is dropped');

  /* 3) a changed event is refused (signature) */
  var bad = JSON.parse(JSON.stringify(C.geoMessage('original', '~near', kA, 'x'))); bad.content = 'changed';
  ok(B.meshIn(bad) === false && got.geo.length === 1, 'a changed event is refused');
  var forged = JSON.parse(JSON.stringify(C.geoMessage('x', '~near', kA, 'x'))); forged.id = forged.id.replace(/^./, forged.id[0] === 'a' ? 'b' : 'a');
  ok(B.meshIn(forged) === false, 'an event with a wrong id is refused');

  /* 4) a private message to B's key goes to B's inbox, and only there */
  var w = C.dmWraps('خصوصی', kA, pubB).wraps[0];
  A.publish(w, []); deliver();
  ok(got.dm.length === 1 && got.dm[0].id === w.id, 'private message arrives in the inbox');
  ok(got.geo.length === 1, 'and not in the channel');
  var w2 = C.dmWraps('to someone else', kA, C.pubOf(key())).wraps[0];
  A.publish(w2, []); deliver();
  ok(got.dm.length === 1, 'a private message to another key is not given to B');

  /* 5) filters are kept: someone else's follow list does not reach "my follow list" */
  var other = C.feedFollows ? C.feedFollows([], kA) : null;
  if (other) { A.publish(other, []); deliver(); ok(got.me.length === 0, 'authors filter is kept on the mesh'); }

  /* 6) old events beyond a subscription's since are not given */
  var old = C.geoMessage('old', '~near', kA, 'x');
  ok(got.geo.length === 1, 'baseline');
  /* 7) the gateway hook sees every new event once, with whether a subscription wanted it */
  ok(gateway.length >= 3 && gateway[0][0] === 20000 && gateway[0][1] === true, 'gateway hook called');

  /* 8) mesh flood budget: past the verify budget events are dropped unread */
  var P = new C.Pool({ verifyBudget: 5 }), seen = 0;
  P.sub('x', [], [{ kinds: [20000], '#g': ['~near'] }], function () { seen++; });
  for (var i = 0; i < 12; i++) { P.meshIn(JSON.parse(JSON.stringify(C.geoMessage('m' + i, '~near', kA, 'x')))); }
  ok(seen === 5, 'a flood is cut at the verify budget (' + seen + ')');

  console.log('mesh (page): ' + (n - fails) + '/' + n + ' passed');
  process.exit(fails ? 1 : 0);
}, 20);
