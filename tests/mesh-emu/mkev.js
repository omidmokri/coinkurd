/* Author: Omid Dabbaghchi Mokri. Signs the two test messages (one per emulator) for the Bluetooth test, at test time,
   with the site's own chat code. Run: node tests/mesh-emu/mkev.js <out dir> */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', '..');
var ctx = { TextEncoder: TextEncoder, TextDecoder: TextDecoder, atob: atob, btoa: btoa, crypto: require('crypto').webcrypto, Math: Math, JSON: JSON, Uint8Array: Uint8Array, Uint32Array: Uint32Array, setTimeout: setTimeout, clearTimeout: clearTimeout, console: console };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/noble.js'), 'utf8') + '\nwindow.EKN=EKN;', ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/core.js'), 'utf8'), ctx);
var C = ctx.EKCN, out = process.argv[2];
function key() { var k = new Uint8Array(32); require('crypto').randomFillSync(k); return k; }
var ka = key(), kb = key();
fs.writeFileSync(path.join(out, 'ev-a.json'), JSON.stringify(C.geoMessage('سلام از گوشی A از راه بلوتوث', '~near', ka, 'A')));
fs.writeFileSync(path.join(out, 'ev-b.json'), JSON.stringify(C.geoMessage('جواب گوشی B از راه بلوتوث', '~near', kb, 'B')));
/* it carries text of the shape and the largest size (1,800) of an ecash token the chat's wallet puts in a message */
var token = 'cashuB' + require('crypto').randomBytes(1346).toString('base64url').slice(0, 1794);
/* a private message from A to B too (end-to-end encrypted gift wrap): B must get it, the relay in between cannot read it */
fs.writeFileSync(path.join(out, 'dm-a.json'), JSON.stringify(C.dmWraps('پیام خصوصی A به B ' + token, ka, C.pubOf(kb)).wraps[0]));
console.log('signed test messages written');
