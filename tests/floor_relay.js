/* Author: Omid Dabbaghchi Mokri. A pretend relay for tests/test_floor.js and tests/test_floor_page.mjs. It lives in memory: nothing here
   ever opens a connection. Relay(store) gives a WebSocket class; whatever address it is opened with, it talks to the store. */
'use strict';
module.exports = function Relay() {
  var S = { ev: [], all: [], open: [], asked: [], refuse: 0 };
  function hit(f, e) {
    if (f.kinds && f.kinds.indexOf(e.kind) < 0) return false; if (f.authors && f.authors.indexOf(e.pubkey) < 0) return false; if (f.ids && f.ids.indexOf(e.id) < 0) return false; if (f.since && e.created_at < f.since) return false;
    return Object.keys(f).every(function (k) { return k[0] !== '#' || e.tags.some(function (t) { return t[0] === k.slice(1) && f[k].indexOf(t[1]) >= 0; }); });
  }
  function addr(e) { var d = e.tags.filter(function (t) { return t[0] === 'd'; })[0]; return e.kind >= 30000 && e.kind < 40000 ? e.kind + ':' + e.pubkey + ':' + (d ? d[1] : '') : null; }
  S.put = function (e) {
    var a = addr(e); S.all.push(e); if (S.ev.some(function (x) { return x.id === e.id; })) return; if (a) { if (S.ev.some(function (x) { return addr(x) === a && x.created_at > e.created_at; })) return; S.ev = S.ev.filter(function (x) { return addr(x) !== a; }); }
    S.ev.push(e); S.open.forEach(function (w) { Object.keys(w.subs).forEach(function (id) { if (w.subs[id].some(function (f) { return hit(f, e); })) w.say(['EVENT', id, e]); }); });
  };
  /* a relay that lies: sends an event to every subscription without looking at it */
  S.push = function (e) { S.open.forEach(function (w) { Object.keys(w.subs).forEach(function (id) { w.say(['EVENT', id, e]); }); }); };
  S.WS = function (url) {
    var w = this; w.url = url; w.subs = {}; S.asked.push(url); S.open.push(w); setTimeout(function () { if (w.onopen) w.onopen(); }, 0);
    w.say = function (m) { setTimeout(function () { if (w.onmessage && !w.dead) w.onmessage({ data: JSON.stringify(m) }); }, 0); };
    w.send = function (s) {
      var m = JSON.parse(s); if (m[0] === 'REQ') { w.subs[m[1]] = m.slice(2); S.ev.forEach(function (e) { if (m.slice(2).some(function (f) { return hit(f, e); })) w.say(['EVENT', m[1], e]); }); w.say(['EOSE', m[1]]); }
      else if (m[0] === 'CLOSE') delete w.subs[m[1]]; else if (m[0] === 'EVENT') { if (S.refuse) w.say(['OK', m[1].id, false, 'blocked']); else { S.put(m[1]); w.say(['OK', m[1].id, true, '']); } }
    };
    w.close = function () { w.dead = 1; S.open = S.open.filter(function (x) { return x !== w; }); if (w.onclose) w.onclose(); };
  };
  return S;
};
