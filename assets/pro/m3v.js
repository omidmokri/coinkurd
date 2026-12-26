/* "Walls that vanish" in the 3D chart of /market/ — loaded by m3d.js when the reader opens it.
   Author: Omid Dabbaghchi Mokri
   The public order book of Binance spot, second by second, in the reader's own browser. A big resting order is a slab at its price, as deep as it
   is large, for as long as it stood. Three ends are told apart:
     standing   it is still in the book
     met        the price reached it (it was the best bid or ask): traded, or taken away at the touch; from outside nobody can tell which
     vanished   it was taken away before the price reached it. Its empty frame stays: a sign, never proof. An order may simply have been moved,
                and when the same size appears at once at another price, that is said.
   What was seen stays on this device for a day (localStorage), so the history grows with every visit. For Bitcoin, Ether and Solana Omid's own
   server watches the same book by the same rules day and night (server/walls); its last day is read once at the start. Nothing is sent anywhere. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3v) return;
  var K = null, B = null, SRV = 'https://walls.77-216-236-152.sslip.io/walls?s=', SRVP = { BTCUSDT: 1, ETHUSDT: 1, SOLUSDT: 1 }, LS = 'ek_m3walls', KEEP = 86400, SHOW = 3600, MINLIFE = 5, GONE = 0.3, REACH = 0.02, onlyGone = false;
  function T(k, a) { return K.T(k, a); }
  function ltr(s) { return K.ltr(K.esc(s)); }
  function now() { return Date.now() / 1000; }

  /* ================================================================ the book and what stands in it (no drawing here; tested on its own) */
  /* min: how many dollars make an order big. The start is the site's own size (Bitcoin $1M, Ether $500K, others $100K); where fewer than 6 stand within 2 % of the price, half of it, down to a tenth. */
  function minOf(c) { return c === 'BTC' ? 1e6 : c === 'ETH' ? 5e5 : 1e5; }
  function Book(coin) { this.coin = coin; this.b = new Map(); this.a = new Map(); this.id = 0; this.ready = false; this.walls = new Map(); this.done = []; this.path = []; this.min = minOf(coin); this.cap = 400; this.t0 = 0; this.bid = 0; this.ask = 0; }
  Book.prototype.snap = function (j, t) {
    var me = this; me.b.clear(); me.a.clear(); (j.bids || []).forEach(function (r) { if (+r[1] > 0) me.b.set(+r[0], +r[1]); }); (j.asks || []).forEach(function (r) { if (+r[1] > 0) me.a.set(+r[0], +r[1]); });
    me.id = +j.lastUpdateId || 0; me.ready = true; me.top();
    if (!me.t0) { me.t0 = t; if (me.fix) me.min = me.fix; var base = me.min, k = base; while (!me.fix && k > base / 10 * 1.01 && me.count(k) < 6) k = Math.max(base / 10, k / 2); me.min = k; }
    me.step(t);
  };
  Book.prototype.count = function (min) { var n = 0, mid = (this.bid + this.ask) / 2; [this.b, this.a].forEach(function (m) { m.forEach(function (q, p) { if (p * q >= min && Math.abs(p / mid - 1) < REACH) n++; }); }); return n; };
  Book.prototype.top = function () { var b = 0, a = Infinity; this.b.forEach(function (q, p) { if (p > b) b = p; }); this.a.forEach(function (q, p) { if (p < a) a = p; }); this.bid = b; this.ask = a; };
  /* one second of changes. false: a piece is missing, the book must be read again */
  Book.prototype.diff = function (j, t) {
    if (!this.ready) return true; if (+j.u <= this.id) return true; if (+j.U > this.id + 1) return false;
    this.id = +j.u; var b = this.b, a = this.a;
    (j.b || []).forEach(function (r) { if (+r[1] > 0) b.set(+r[0], +r[1]); else b.delete(+r[0]); }); (j.a || []).forEach(function (r) { if (+r[1] > 0) a.set(+r[0], +r[1]); else a.delete(+r[0]); });
    this.top(); this.step(t); return true;
  };
  Book.prototype.step = function (t) {
    var me = this, mid = (me.bid + me.ask) / 2; if (!(mid > 0) || !isFinite(mid)) return;
    var last = me.path[me.path.length - 1]; if (!last || t - last[0] >= 0.9) me.path.push([t, me.bid, me.ask]);
    [['b', me.b], ['a', me.a]].forEach(function (s) { s[1].forEach(function (q, p) {
      var u = p * q, k = s[0] + p; if (u < me.min || Math.abs(p / mid - 1) > REACH) return; var w = me.walls.get(k);
      if (!w) me.walls.set(k, w = { s: s[0], p: p, t: t, q: q, max: q, met: false, from: t <= me.t0 + 1 }); w.q = q; if (q > w.max) w.max = q;
    }); });
    me.walls.forEach(function (w, k) {
      var q = (w.s === 'b' ? me.b : me.a).get(w.p) || 0;
      if (w.s === 'b' ? me.bid <= w.p * (1 + 1e-9) : me.ask >= w.p * (1 - 1e-9)) w.met = true;     /* it stood at the very front of the book: the price had come to it */
      w.q = q; if (q > w.max * GONE) return;
      me.walls.delete(k); if (t - w.t < MINLIFE) return;                                           /* seconds-long flicker of machines: not a wall */
      me.done.push({ s: w.s, p: w.p, t: w.t, e: t, u: w.max * w.p, met: w.met, d: Math.abs(w.p / mid - 1) * 100, from: w.from });
    });
    /* the same size at once at another price on the same side: moved, not gone */
    me.done.slice(-60).forEach(function (x) { if (x.met || x.mv != null || t - x.e > 3) return; me.walls.forEach(function (w) { if (w.s === x.s && w.p !== x.p && w.t >= x.e - 1.5 && Math.abs(w.max * w.p / x.u - 1) < 0.02) x.mv = w.p; }); });
    var old = t - KEEP; while (me.done.length && (me.done[0].e < old || me.done.length > me.cap)) me.done.shift(); while (me.path.length && me.path[0][0] < t - SHOW * 1.05) me.path.shift();
  };
  Book.prototype.stand = function () { var t = this.path.length ? this.path[this.path.length - 1][0] : 0, o = []; this.walls.forEach(function (w) { if (t - w.t >= MINLIFE || w.from) o.push({ s: w.s, p: w.p, t: w.t, e: t, u: w.q * w.p, now: true, met: w.met, d: 0, from: w.from }); }); return o; };

  /* ================================================================ reading it */
  function load(pair) { try { var j = JSON.parse(localStorage.getItem(LS) || '{}'), a = Array.isArray(j[pair]) ? j[pair] : [], o = now() - KEEP; return a.filter(function (x) { return x && (x.s === 'b' || x.s === 'a') && x.e > o && x.p > 0 && x.u > 0 && x.t <= x.e; }); } catch (e) { return []; } }
  function save(pair, L) { try { var j = JSON.parse(localStorage.getItem(LS) || '{}'); j[pair] = L.slice(-200); var ks = Object.keys(j); if (ks.length > 8) delete j[ks[0]]; localStorage.setItem(LS, JSON.stringify(j)); } catch (e) { } }
  function open(pair, coin) {
    var S = { pair: pair, coin: coin, book: new Book(coin), old: load(pair), buf: [], ws: null, dead: false, tries: 0, on: false, pre: [], n0: 0 };
    function read() {
      return K.getJSON(K.API + 'depth?symbol=' + pair + '&limit=5000', 20000).then(function (j) {
        if (S.dead) return; if (!j || !Array.isArray(j.bids) || !j.bids.length) throw new Error('book');
        S.book.snap(j, now()); var q = S.buf; S.buf = []; q.forEach(function (x) { S.book.diff(x, now()); }); born(); S.on = true; S.reading = false;
      });
    }
    /* the last day as the server saw it: missing, late or odd, the view simply starts from now */
    function past() {
      if (!SRVP[pair]) return Promise.resolve(); return K.getJSON((P.WALLS_API || SRV) + pair, 4000).then(function (j) {
        if (S.dead || !j || j.v !== 1 || !Array.isArray(j.done) || !(j.min > 0)) return; var o = now() - KEEP, ok = function (x) { return x && (x.s === 'b' || x.s === 'a') && x.p > 0 && x.u > 0 && x.t > o - KEEP; };
        S.book.fix = j.min; j.done = j.done.filter(function (x) { return ok(x) && x.e > o && x.e >= x.t; });
        S.old = j.done.sort(function (a, b) { return a.e - b.e; });
        S.birth = {}; (Array.isArray(j.stand) ? j.stand : []).filter(ok).forEach(function (x) { S.birth[x.s + x.p] = x; }); S.road = (Array.isArray(j.path) ? j.path : []).filter(function (q) { return q && q[0] > 0 && q[1] > 0; }); 
        /* day: the server's own count of the whole day. Without it a full list says only as much as it reaches back to */
        var d = j.day; if (d && d.gone >= 0 && d.met >= 0 && d.since > 0) { S.day = d; S.since = d.since; } else S.since = j.done.length >= 390 ? j.done[0].e : j.since;
      }).catch(function () { });
    }
    function born() { if (S.birth) S.book.walls.forEach(function (w, k) { var x = S.birth[k]; if (x && w.from) { w.t = Math.min(w.t, x.t); w.from = !!x.from; } }); S.birth = null; }
    function sock() {
      var w; try { w = new WebSocket(K.WS + pair.toLowerCase() + '@depth@1000ms'); } catch (e) { S.fail = true; return; } S.ws = w;
      w.onopen = function () { S.tries = 0; S.book.ready = false; S.buf = []; S.reading = true; setTimeout(function () { if (!S.dead && S.ws === w) read().catch(function () { S.reading = false; S.fail = true; try { w.close(); } catch (e) { } }); }, 300); };
      w.onmessage = function (e) { if (S.dead) return; var j; try { j = JSON.parse(e.data); } catch (x) { return; } if (!j || j.e !== 'depthUpdate') return;
        if (!S.book.ready) { S.buf.push(j); return; } if (!S.book.diff(j, now()) && !S.reading) { S.reading = true; S.book.ready = false; S.buf = [j]; read().catch(function () { S.reading = false; S.fail = true; }); } };
      w.onclose = function () { if (S.dead || S.ws !== w) return; S.tries++; setTimeout(function () { if (!S.dead) sock(); }, Math.min(30000, 1500 * S.tries)); };
      w.onerror = function () { };
    }
    past().then(function () { if (!S.dead) sock(); });
    K.klines(pair, '1m', Math.floor(now()) - 1800, Math.floor(now())).then(function (r) { S.pre = r.map(function (b) { return [b.t + 60, b.c]; }); }, function () { });
    S.stop = function () { S.dead = true; clearInterval(S.tm); try { S.ws.close(); } catch (e) { } keep(S); };
    return S;
  }
  function all(S) { return S.old.concat(S.book.done); }
  function keep(S) { save(S.pair, all(S).map(function (x) { return { s: x.s, p: x.p, t: Math.round(x.t), e: Math.round(x.e), u: Math.round(x.u), met: x.met, d: +x.d.toFixed(3), mv: x.mv, from: x.from }; })); }

  /* ================================================================ the scene: time to the right, price up, the size of an order towards the reader */
  function windowOf(S) { var e = now() - S.book.t0, a = S.old.filter(function (x) { return x.e > now() - SHOW; }).reduce(function (m, x) { return Math.max(m, now() - x.t); }, 0); return K.clamp(Math.max(e, Math.min(a, SHOW)) * 1.25 + 40, 120, SHOW); }
  function build() {
    var V = K.V(), S = B, pal = V.pal, THREE = K.THREE(); if (!S || !S.on) return; K.clearRoot();
    var bk = S.book, tn = bk.path.length ? bk.path[bk.path.length - 1][0] : now(), win = S.win = windowOf(S), ta = tn - win, mid = (bk.bid + bk.ask) / 2, root = V.root, WX = K.WX, HY = K.HY;
    var L = all(S).filter(function (x) { return x.e > ta; }), st = bk.stand(), up = pal.up, dn = pal.dn;
    var see = st.slice().sort(function (a, b) { return Math.abs(a.p - mid) - Math.abs(b.p - mid); }).slice(0, 14).concat(L), far = 0; see.forEach(function (x) { far = Math.max(far, Math.abs(x.p / mid - 1)); });
    var path = (S.road && S.road.length > 20 ? S.road : S.pre).filter(function (q) { return q[0] >= ta && q[0] < bk.t0; }).map(function (q) { return [q[0], q[1], q[1]]; }).concat(bk.path.filter(function (q) { return q[0] >= ta; }));
    path.forEach(function (q) { far = Math.max(far, Math.abs(q[1] / mid - 1)); }); far = K.clamp(far * 1.12, 0.0015, 0.05);
    /* the price window only grows, and shrinks slowly: the picture must not jump every second */
    S.far = S.far ? (far > S.far ? far : S.far * 0.98 + far * 0.02) : far; if (!S.c0 || Math.abs(mid / S.c0 - 1) > S.far * 0.35) S.c0 = mid; var lo = S.c0 * (1 - S.far), hi = S.c0 * (1 + S.far);
    var X = function (t) { return K.clamp((t - ta) / win, 0, 1) * WX - WX / 2; }, Y = function (p) { return ((p - lo) / (hi - lo) - 0.5) * HY; }, DZ = 26, zb = -6, fl = -HY / 2 - 1;
    V.X = X; V.Y = Y; V.ext = { x0: -WX / 2, x1: WX / 2 + 10, y0: -HY / 2, y1: HY / 2, z0: zb - 2, z1: DZ, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (p) { pos.push(-WX / 2, Y(p), zb, WX / 2, Y(p), zb, -WX / 2, Y(p), zb, -WX / 2, Y(p), DZ * 0.62); K.label(-WX / 2 - 0.8, Y(p), DZ * 0.62, ltr(K.fp(p)), 'm3d-px', 12); });
    var ds = [60, 120, 300, 600, 900, 1800].filter(function (s) { return win / s <= 7; })[0] || 1800; for (var t = Math.ceil(ta / ds) * ds; t <= tn; t += ds) { pos.push(X(t), fl, DZ * 0.7, X(t), fl, zb, X(t), fl, zb, X(t), HY / 2, zb); K.label(X(t), fl, DZ * 0.7 + 0.8, ltr(clock(t)), 'm3d-day', 3); }
    root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 }));
    var flr = new THREE.Mesh(new THREE.PlaneGeometry(WX + 4, DZ * 0.7 - zb), K.basic({ color: pal.grid, transparent: true, opacity: pal.gridA * 0.35, depthWrite: false, side: THREE.DoubleSide })); flr.rotation.x = -Math.PI / 2; flr.position.set(0, fl - 0.13, (DZ * 0.7 + zb) / 2); root.add(flr);
    var umax = 1; see.forEach(function (x) { umax = Math.max(umax, x.u); }); var hS = Math.max(0.45, HY / 90), depth = function (u) { return Math.max(1.2, Math.sqrt(u / umax) * DZ * 0.62); };
    var inR = function (x) { return x.p > lo && x.p < hi; }, solid = onlyGone ? [] : st.filter(inR), met = onlyGone ? [] : big(L.filter(function (x) { return x.met && inR(x); }), 40), gone0 = L.filter(function (x) { return !x.met && inR(x); }), gone = big(gone0, K.M ? 24 : 40); S.few = gone0.length > gone.length ? gone.length : 0;
    function slabs(A, mat, col, hh) { if (!A.length) return; var m = K.boxes(A.length, mat); A.forEach(function (x) { var a = X(x.t), e = Math.max(X(x.e), a + 0.35), z = depth(x.u); K.put(m, (a + e) / 2, Y(x.p), z / 2, e - a, hh, z, K.col(col(x)), 0, { k: 'x', x: x, html: tip }); }); root.add(K.done(m)); V.pick.push(m); }
    var side = function (x) { return x.s === 'b' ? up : dn; };
    slabs(solid, K.lam({ transparent: true, opacity: 0.8 }), side, hS); slabs(met, K.lam({ transparent: true, opacity: 0.3, depthWrite: false }), side, hS);
    slabs(gone, K.basic({ transparent: true, opacity: 0.09, depthWrite: false }), function () { return pal.acc; }, hS * 1.5);
    /* the empty frame of a vanished order, and the cut where it was taken away */
    var fr = [], cut = K.boxes(Math.max(1, gone.length), K.basic()); gone.forEach(function (x) {
      var a = X(x.t), e = Math.max(X(x.e), a + 0.35), y = Y(x.p), h = hS * 0.75, z = depth(x.u), c = [[a, y - h, 0], [e, y - h, 0], [e, y + h, 0], [a, y + h, 0], [a, y - h, z], [e, y - h, z], [e, y + h, z], [a, y + h, z]];
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(function (q) { fr.push.apply(fr, c[q[0]]); fr.push.apply(fr, c[q[1]]); });
      K.put(cut, e, y, z / 2, 0.22, hS * 1.9, z, K.col(pal.acc), 0, { k: 'x', x: x, html: tip });
    });
    if (fr.length) { root.add(K.lines(fr, null, { color: pal.acc, opacity: 0.85 })); root.add(K.done(cut)); V.pick.push(cut); }
    /* the price itself: the room between best bid and best ask, as a bright road */
    if (path.length > 1) { var pp = []; for (var i = 1; i < path.length; i++) { var y0 = Y(K.clamp((path[i - 1][1] + path[i - 1][2]) / 2, lo, hi)), y1 = Y(K.clamp((path[i][1] + path[i][2]) / 2, lo, hi)); [0, 0.22, -0.22].forEach(function (o) { pp.push(X(path[i - 1][0]), y0 + o, 0.4, X(path[i][0]), y1 + o, 0.4); }); } var road = K.lines(pp, null, { color: pal.light ? '#111827' : '#f0efe8', opacity: 0.95 }); K.onTop([road]); root.add(road); }
    if (bk.t0 > ta + 5 && !S.since) { var xo = X(bk.t0); root.add(K.lines([xo, fl, zb, xo, HY / 2, zb, xo, fl, zb, xo, fl, DZ * 0.7], null, { color: pal.acc, opacity: 0.35 })); K.label(xo, HY / 2, zb, K.esc(T('m3v_since')), 'm3d-flr', 4); }
    K.label(WX / 2 + 0.8, Y(mid), 0.4, '<b>' + K.esc(S.coin) + '</b> ' + ltr(K.fp(mid)), 'm3d-tag', 30); if (path.length > 8) { var pq = path[Math.floor(path.length * 0.3)]; K.label(X(pq[0]), Y(K.clamp((pq[1] + pq[2]) / 2, lo, hi)), 0.4, K.esc(T('m3v_nP')), 'm3d-call m3d-nm', 9, null, { side: 't' }); }
    var said = {}; solid.concat(gone).sort(function (a, b) { return b.u - a.u; }).slice(0, K.M ? 5 : 12).forEach(function (x, k) { if (x.now) { K.label(WX / 2 + 1, Y(x.p), 0, '<b class="' + (x.s === 'b' ? 'up' : 'dn') + '">' + ltr(K.usd(x.u)) + '</b>' + (said[x.s] ? '' : ' <small>' + K.esc(T(x.s === 'b' ? 'm3v_nB' : 'm3v_nS')) + '</small>'), 'm3d-dy', 10 - k * 0.1); said[x.s] = 1; } else K.label(X(x.e) + 0.5, Y(x.p), depth(x.u), '<b>' + ltr(K.usd(x.u)) + '</b> <small>' + K.esc(T('m3v_gone')) + '</small>', 'm3d-lvl', 12 - k * 0.1); });
    S.last = { solid: solid.length, met: met.length, gone: gone.length, path: path.length, win: win, lo: lo, hi: hi }; V.dirty = true; card();
  }
  /* a busy book leaves hundreds of frames in an hour: the biggest are drawn, those that only moved come last, and the card says how many */
  function big(A, n) { return A.length <= n ? A : A.slice().sort(function (a, b) { return (a.mv ? 1 : 0) - (b.mv ? 1 : 0) || b.u - a.u; }).slice(0, n); }
  function clock(t) { var z = P.app && P.app.st().tz; try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: z && z !== 'local' ? z : undefined }).format(new Date(t * 1000)); } catch (e) { return new Date(t * 1000).toISOString().slice(11, 16); } }
  function life(s) { s = Math.round(s); return s < 90 ? s + 's' : s < 5400 ? Math.round(s / 60) + 'm' : (s / 3600).toFixed(1) + 'h'; }
  /* a length of time in words */
  function long(s) { return s < 5400 ? T('m3v_min', { n: Math.max(1, Math.round(s / 60)) }) : T('m3v_hr', { n: Math.round(s / 3600) }); }
  function tip() {
    var x = this.x, s = '<div class="m3d-th">' + K.esc(T(x.s === 'b' ? 'm3v_bid' : 'm3v_ask')) + ' · ' + ltr(K.usd(x.u)) + '</div>' + K.row(T('m3_at'), ltr(K.fp(x.p))) + K.row(T('m3v_life'), ltr((x.from ? '> ' : '') + life(x.e - x.t)));
    if (x.now) return s + '<div class="m3d-tn">' + K.esc(T('m3v_stand')) + '</div>';
    s += K.row(T('m3v_ended'), ltr(clock(x.e))); if (x.met) return s + '<div class="m3d-tn">' + K.esc(T('m3v_metT')) + '</div>';
    return s + K.row(T('m3v_dist'), ltr(x.d.toFixed(2) + '%')) + '<div class="m3d-tn">' + K.esc(x.mv ? T('m3v_moved') : T('m3v_goneT')) + (x.mv ? ' ' + ltr(K.fp(x.mv)) : '') + '</div><div class="m3d-tn">' + K.esc(T('m3v_note')) + '</div>';
  }
  function card() {
    var V = K.V(), q = V && V.ui.vcard; if (!V || V.mode !== 'walls' || !B || !B.on) { if (q) q.hidden = true; return; }
    if (!q) { q = V.ui.vcard = K.h('<div class="m3d-card m3d-mcard"></div>'); V.el.appendChild(q); }
    var L = all(B), D = B.day, g = L.filter(function (x) { return !x.met; }), C = D ? B.book.done : L, cg = C.filter(function (x) { return !x.met; }), mv = cg.filter(function (x) { return x.mv; }).length + (D ? D.mv || 0 : 0), m = C.length - cg.length + (D ? D.met : 0), n = cg.length + (D ? D.gone : 0), st = B.book.stand().length, h0 = B.since || L.reduce(function (a, x) { return Math.min(a, x.t); }, B.book.t0), s = '<div class="m3d-th">' + K.esc(T('m3v_t', { s: B.coin })) + '</div><div class="m3t-sub">' + K.esc(T('m3v_t2', { d: long(now() - h0), v: long(B.win || 0) })) + '</div>' +
      '<div class="m3d-v3"><span><b class="ac">' + n + '</b>' + K.esc(T('m3v_cGone')) + '</span><span><b>' + m + '</b>' + K.esc(T('m3v_cMet')) + '</span><span><b>' + st + '</b>' + K.esc(T('m3v_cNow')) + '</span></div>';
    var last = g.slice().sort(function (a, b) { return b.e - a.e; }).slice(0, K.M ? 1 : 4);
    if (last.length) s += last.map(function (x) { return '<div class="m3d-trw"><span>' + ltr(clock(x.e)) + ' <i class="' + (x.s === 'b' ? 'up' : 'dn') + '">' + K.esc(T(x.s === 'b' ? 'm3v_buy' : 'm3v_sell')) + '</i></span><b>' + ltr(K.usd(x.u) + ' @ ' + K.fp(x.p)) + '</b></div>'; }).join('');
    if (mv) s += '<div class="m3d-tn">' + K.esc(T('m3v_mvN', { n: mv })) + '</div>';
    if (B.few) s += '<div class="m3d-tn">' + K.esc(T('m3v_top', { n: B.few })) + '</div>';
    s += '<div class="m3d-tn">' + K.esc(T('m3v_note')) + '</div>'; if (q._s !== s) { q._s = s; q.innerHTML = s; V.uiAt = (V.uiAt || 0) + 1; } q.hidden = false;
  }

  function enter() {
    var V = K.V(), sym = V.cell.cfg.sym, I = P.inst ? P.inst(sym) : null, pair = V.M && V.M.pair || (I && (I.kind === 'usdt' || I.kind === 'xq') && P.bsym ? P.bsym(sym) : null), coin = I && I.base ? I.base : sym;
    K.clearRoot(); V.ext = null; V.dirty = true; if (V.scene && V.scene.fog) { V.scene.fog.near = 260; V.scene.fog.far = 640; } V.padR = 0; V.cam.clearViewOffset(); V.cam.updateProjectionMatrix();
    if (B && B.pair !== pair) { B.stop(); B = null; } if (!pair) { K.msg(T('m3v_only')); return; }
    K.loading(true, T('m3v_load'), null); var S = B = open(pair, coin), first = true, t1 = Date.now();
    S.tm = setInterval(function () {
      if (S.dead || K.V() !== V || V.mode !== 'walls') return; 
      if (!S.on) { if (Date.now() - t1 > 25000 || S.fail) { K.loading(false); S.stop(); if (B === S) B = null; K.msg(T('m3v_no'), function () { K.msg(''); enter(); }); } return; }
      if (document.hidden) return; if (first) { first = false; K.loading(false); build(); K.goCam(V.cam_ || 'turned'); K.paintUi(); K.legend(); return; }
      if (V.drag || V.tw) return; S.n0++; if (K.M && S.n0 % 2) return; build(); if (S.n0 % 30 === 0) keep(S);
    }, 1000);
  }
  function leave() { if (B) { B.stop(); B = null; } var V = K && K.V(); if (V && V.ui.vcard) V.ui.vcard.hidden = true; }
  function sub() { return '<button type="button" class="m3d-chip' + (onlyGone ? ' on' : '') + '" aria-pressed="' + onlyGone + '" data-k="gone">' + K.esc(T('m3v_only1')) + '</button><span class="m3d-sep"></span><span class="m3d-wt n">' + K.esc(B && B.on ? T('m3v_how', { u: '⁦' + K.usd(B.book.min) + '⁩' }) : T('m3v_load')) + '</span>'; }
  function click(k) { if (k === 'gone') { onlyGone = !onlyGone; build(); K.paintUi(); } }
  function legend(it, sw) { var V = K.V(); it.push(sw(V.pal.up, T('m3v_lBid')), sw(V.pal.dn, T('m3v_lAsk')), sw(V.pal.acc, T('m3v_lGone'))); it.push('<span class="m3d-li m3d-lt">' + K.esc(T('m3v_lDepth')) + '</span><span class="m3d-li m3d-src">' + K.esc(T(B && B.since ? 'm3v_srcS' : 'm3v_src')) + '</span>'); }
  function preset(name) {
    var V = K.V(), E = V.ext, THREE = K.THREE(), v = function (x, y, z) { return new THREE.Vector3(x, y, z); }, cx = (E.x0 + E.x1) / 2, S = E.x1 - E.x0;
    switch (name) {
      case 'front': return [v(cx, 0, S * 1.05), v(cx, 0, 0)];
      case 'tape': return [v(E.x1 + S * 0.16, 10, E.z1 + 14), v(E.x0 + S * 0.4, -2, 0)];
      case 'profile': return [v(E.x1 + S * 1.0, 4, 6), v(cx, 0, 5.9)];
      case 'above': return [v(cx, S * 0.95, 14), v(cx, 0, 8)];
      default: return [v(cx + S * 0.5, S * 0.24, S * 0.86), v(cx, -1, 3)];
    }
  }
  P.m3v = { init: function (k) { K = k; }, enter: enter, leave: leave, sub: sub, click: click, legend: legend, preset: preset,
    rects: function () { var V = K.V(), q = V.ui.vcard; if (!q || q.hidden) return []; var o = V.el.getBoundingClientRect(), b = q.getBoundingClientRect(); return [[b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]]; },
    Book: Book, state: function () { return B ? { on: B.on, min: B.book.min, stand: B.book.stand().length, done: B.book.done, old: B.old.length, last: B.last, size: [B.book.b.size, B.book.a.size] } : null; } };
})();
