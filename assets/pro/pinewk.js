/* entekhab.net/market — the room a visitor's Pine script runs in: a worker of its own, apart from the page.
   Author: Omid Dabbaghchi Mokri
   It can see no page, no account, no saved data. The engine (pvm.js) is the only thing loaded, and before the first script
   runs every way out (network, storage, other workers) is taken away as a second lock behind the engine's own.
   The page (upine.js) ends this worker when a script does not come back in time. */
'use strict';
importScripts('pvm.js' + self.location.search);
(function () {
  ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker', 'Notification', 'FileReader', 'FileReaderSync', 'Request', 'cookieStore', 'RTCPeerConnection'].forEach(function (k) {
    for (var o = self; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) if (Object.prototype.hasOwnProperty.call(o, k)) { try { delete o[k]; } catch (e) { } }
    try { Object.defineProperty(self, k, { value: undefined, writable: false, configurable: false }); } catch (e) { }
  });
  try { ['storage', 'serviceWorker', 'sendBeacon', 'locks'].forEach(function (k) { Object.defineProperty(self.navigator, k, { value: undefined }); }); } catch (e) { }
  var V = self.PineVM, TREES = new Map(), post = self.postMessage.bind(self);
  function tree(src) { var t = TREES.get(src); if (!t) { t = V.parse(src); if (TREES.size > 11) TREES.delete(TREES.keys().next().value); TREES.set(src, t); } return t; }
  self.onmessage = function (e) {
    var m = e.data || {}, r;
    try {
      if (m.op === 'check') r = V.check(m.src);
      else { var t; try { t = tree(m.src); } catch (x) { t = m.src; } r = V.run(t, m.opt); }
    } catch (x) { r = { ok: false, errors: [{ code: 'intern', args: [String(x && x.message || x)], line: 0, col: 0, text: String(x && x.message || x) }] }; }
    try { post({ n: m.n, r: r }); } catch (x) { post({ n: m.n, r: { ok: false, errors: [{ code: 'mem', args: [], line: 0, col: 0, text: 'The script needs too much memory' }] } }); }
  };
})();
