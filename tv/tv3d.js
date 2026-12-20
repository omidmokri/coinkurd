/* entekhab.net/tv — the 3D stage of «تلویزیون انتخاب».
   Author: Omid Dabbaghchi Mokri
   One WebGL world with several sets built from live data, and a camera that moves and cuts between shots on its own:
   candle canyons (one lane per indicator, with its lines and buy/sell beams), the market city, the fear & greed reactor,
   the money river, the dominance orbit and a warp tunnel behind floating screens.
   The stream's server renders without a GPU (llvmpipe), so everything is cheap: instanced meshes, no shadows, no
   post-processing, a low internal resolution scaled up, and a frame rate that adapts itself. */
(function () {
  'use strict';
  var T = window.THREE; if (!T) return;
  var d = document, STREAM = /[?&]stream=1\b/.test(location.search);
  var cv = d.getElementById('tvGL');
  var R = new T.WebGLRenderer({ canvas: cv, antialias: !STREAM, alpha: false, powerPreference: 'high-performance' });
  var Q = STREAM ? 0.52 : Math.min(1.25, devicePixelRatio || 1);           /* internal resolution: 1280×720 × Q */
  function size() { R.setPixelRatio(1); R.setSize(Math.round(1280 * Q), Math.round(720 * Q), false); cv.style.width = '1280px'; cv.style.height = '720px'; }
  size();
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var SKY = 0x0d0a2a;                                                     /* deep indigo, never black (Omid, Dec 14: cheerful, lively) */
  var S = new T.Scene(); S.background = new T.Color(SKY); S.fog = new T.FogExp2(SKY, 0.014);
  var C = new T.PerspectiveCamera(48, 16 / 9, 0.1, 600);
  S.add(new T.AmbientLight(0xffffff, 0.55));
  var sun = new T.DirectionalLight(0xffe2b8, 0.9); sun.position.set(30, 60, 40); S.add(sun);
  var rim = new T.DirectionalLight(0x6d7cff, 0.45); rim.position.set(-40, 20, -50); S.add(rim);

  /* ---------- the world that is always there: floor grid, dust, horizon glow ---------- */
  var TH = { core: 0x0f1240, sea: 0x2b2f7a, land: 0x7dd3fc };            /* the colour theme of the hour (set by theme()) */
  var grid = new T.GridHelper(600, 120, 0x5b3fd6, 0x1e1a4a); grid.position.y = -0.01; S.add(grid);
  var DN = 700, dg = new T.BufferGeometry(), dp = new Float32Array(DN * 3);
  for (var i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - .5) * 260; dp[i * 3 + 1] = Math.random() * 80; dp[i * 3 + 2] = (Math.random() - .5) * 260; }
  dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  /* the colours of the halo round the «انتخاب» logo */
  var HALO = [0x8b5cf6, 0x22d3ee, 0x34d399, 0xfbbf24, 0xf472b6], dc = new Float32Array(DN * 3), hc = new T.Color();
  for (i = 0; i < DN; i++) { hc.set(HALO[i % 5]); dc[i * 3] = hc.r; dc[i * 3 + 1] = hc.g; dc[i * 3 + 2] = hc.b; }
  dg.setAttribute('color', new T.BufferAttribute(dc, 3));
  var dust = new T.Points(dg, new T.PointsMaterial({ size: 0.4, vertexColors: true, transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending }));
  S.add(dust);
  var glowTex = (function () {
    var c = d.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();
  function glow(color, s) { var m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.scale.set(s, s, 1); return m; }

  /* text on a sprite, drawn with the site's Persian font */
  function label(txt, o) {
    o = o || {}; var fs = o.fs || 56, pad = 18, c = d.createElement('canvas'), x = c.getContext('2d');
    var font = (o.w || 900) + ' ' + fs + 'px Vazirmatn, sans-serif'; x.font = font;
    var lines = String(txt).split('\n'), w = 0; lines.forEach(function (l) { w = Math.max(w, x.measureText(l).width); });
    c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(lines.length * fs * 1.35 + pad * 2);
    x = c.getContext('2d'); x.font = font; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (o.bg) { x.fillStyle = o.bg; var r = 16; x.beginPath(); x.moveTo(r, 0); x.arcTo(c.width, 0, c.width, c.height, r); x.arcTo(c.width, c.height, 0, c.height, r); x.arcTo(0, c.height, 0, 0, r); x.arcTo(0, 0, c.width, 0, r); x.fill(); }
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 10; x.fillStyle = o.color || '#fff';
    lines.forEach(function (l, k) { x.fillText(l, c.width / 2, pad + fs * 1.35 * (k + .5)); });
    var t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: o.fog !== false }));
    var h = o.h || 2; sp.scale.set(h * c.width / c.height, h, 1); return sp;
  }
  function dispose(g) {
    g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map && m.map !== glowTex) m.map.dispose(); m.dispose(); }); } });
  }

  /* ---------- sets ---------- */
  var SET = null, SETNAME = '', ANIM = [];   /* per-frame updates of the current set */
  /* words in the 3D world are real page text laid over the canvas at the projected point, so they stay sharp even
     when the GPU-less stream draws the 3D at a lower resolution (Omid, Dec 15: the money-flow labels were blurry) */
  var LBOX = d.createElement('div'); LBOX.className = 't3l-box'; cv.parentNode.insertBefore(LBOX, cv.nextSibling);
  var HL = [], PV = new T.Vector3();
  function hl(html, cls, p) { var e = d.createElement('div'); e.className = 't3l ' + (cls || ''); e.innerHTML = html; LBOX.appendChild(e); var o = { e: e, p: p }; HL.push(o); return o; }
  function placeHL() {
    for (var i = 0; i < HL.length; i++) {
      var h = HL[i]; PV.copy(h.p).project(C);
      if (PV.z > 1 || Math.abs(PV.x) > 1.1 || Math.abs(PV.y) > 1.1) { h.e.style.opacity = 0; continue; }
      h.e.style.opacity = 1; h.e.style.transform = 'translate(' + ((PV.x + 1) * 640).toFixed(1) + 'px,' + ((1 - PV.y) * 360).toFixed(1) + 'px) translate(-50%,-100%)';
    }
  }
  function clear() { if (SET) { S.remove(SET); dispose(SET); } SET = new T.Group(); S.add(SET); ANIM = []; HL.forEach(function (h) { h.e.remove(); }); HL = []; }
  var BOX = new T.BoxGeometry(1, 1, 1);
  var UP = new T.Color(0x22c55e), DN_ = new T.Color(0xef4444), WU = UP, WD = DN_, CW = 0.9;   /* a theme may bring its own candles (TV3D.theme) */

  /* candle canyons: same market in up to four lanes, one per indicator, its lines as glowing tubes, signals as beams */
  function candles(o) {
    clear(); SETNAME = 'candles';
    var B = o.bars || [], n = B.length; if (!n) return shots('void');
    var lo = Infinity, hi = -Infinity; B.forEach(function (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
    var span = (hi - lo) || 1, H = 26, W = CW, X = function (k) { return (k - n / 2) * 1.15; }, Y = function (p) { return 1 + (p - lo) / span * H; };
    var lanes = (o.lanes && o.lanes.length ? o.lanes : [{ name: o.name || '', lines: [], sig: [] }]).slice(0, 4);
    var idx = {}; B.forEach(function (b, k) { idx[b.t] = k; });
    function at(t) { if (idx[t] != null) return idx[t]; if (t < B[0].t || t > B[n - 1].t) return -1; var a = 0, z = n - 1; while (a < z) { var m = (a + z + 1) >> 1; if (B[m].t <= t) a = m; else z = m - 1; } return a; }
    var mBody = CW < .8 ? new T.MeshBasicMaterial({ color: 0xffffff }) : new T.MeshLambertMaterial({ color: 0xffffff }), mWick = new T.MeshBasicMaterial({ color: 0xffffff });
    lanes.forEach(function (L, li) {
      var z = -li * 9, body = new T.InstancedMesh(BOX, mBody, n), wick = new T.InstancedMesh(BOX, mWick, n), M = new T.Matrix4();
      B.forEach(function (b, k) {
        var y0 = Y(Math.min(b.o, b.c)), y1 = Y(Math.max(b.o, b.c)), up = b.c >= b.o;
        M.makeScale(W, Math.max(.08, y1 - y0), W); M.setPosition(X(k), (y0 + y1) / 2, z); body.setMatrixAt(k, M); body.setColorAt(k, up ? UP : DN_);
        M.makeScale(CW < .8 ? .08 : .12, Math.max(.05, Y(b.h) - Y(b.l)), CW < .8 ? .08 : .12); M.setPosition(X(k), (Y(b.h) + Y(b.l)) / 2, z); wick.setMatrixAt(k, M); wick.setColorAt(k, up ? WU : WD);
      });
      body.instanceMatrix.needsUpdate = wick.instanceMatrix.needsUpdate = true; SET.add(body, wick);
      /* the indicator's own lines, exactly as its code produced them on Omid's server */
      (L.lines || []).forEach(function (ln) {
        var run = [];
        function flush() {
          if (run.length > 1) {
            var curve = new T.CatmullRomCurve3(run), tube = new T.Mesh(new T.TubeGeometry(curve, Math.min(240, run.length * 2), .13, 4, false), new T.MeshBasicMaterial({ color: ln.c || '#f7931a' }));
            SET.add(tube);
          }
          run = [];
        }
        (ln.v || []).forEach(function (q) { var k = idx[q[0]]; if (k == null || !isFinite(q[1]) || q[1] < lo - span || q[1] > hi + span) { flush(); return; } run.push(new T.Vector3(X(k), Y(q[1]), z + .7)); });
        flush();
      });
      /* buy and sell: a beam of light from the floor, a halo and a word */
      (L.sig || []).slice(-8).forEach(function (s) {
        var k = at(s.t); if (k < 0) return; var buy = s.side === 'buy', col = buy ? 0x22c55e : 0xef4444, b = B[k];
        var beam = new T.Mesh(new T.CylinderGeometry(.09, .09, 60, 6, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false }));
        beam.position.set(X(k), 30, z); SET.add(beam);
        var h = glow(col, 4.5); h.position.set(X(k), buy ? Y(b.l) - 1.4 : Y(b.h) + 1.4, z + .8); SET.add(h);
        var w = label(buy ? '▲ خرید' : '▼ فروش', { color: buy ? '#4ade80' : '#f87171', h: 1.5, bg: 'rgba(8,10,14,.72)', fs: 44 });
        w.position.set(X(k), buy ? Y(b.l) - 3.2 : Y(b.h) + 3.2, z + 1); SET.add(w);
        ANIM.push(function (t) { h.material.opacity = .6 + .4 * Math.sin(t * 3 + k); beam.material.opacity = .22 + .15 * Math.sin(t * 2 + k); });
      });
      var nm = label(L.name || '', { color: '#ffd29a', h: 2.2, bg: 'rgba(8,10,14,.75)', fs: 48 });
      nm.position.set(X(n - 1) + 6, Y(B[n - 1].c) + 4, z); SET.add(nm);
    });
    /* the last price: a pulsing marker and a big figure */
    var last = B[n - 1], lp = glow(0xf7931a, 6); lp.position.set(X(n - 1), Y(last.c), 1); SET.add(lp);
    ANIM.push(function (t) { var s = 5 + Math.sin(t * 4) * 1.2; lp.scale.set(s, s, 1); });
    if (o.title) { var tt = label(o.title, { color: '#fff', h: 3.4, fs: 64 }); tt.position.set(X(0) - 4, H + 6, -4); SET.add(tt); }
    var ex = { n: n, X: X, Y: Y, H: H, lanes: lanes.length, last: last };
    shots('candles', ex);
  }

  /* the market city: every coin a tower, height = how far it moved, colour = which way */
  function city(o) {
    clear(); SETNAME = 'city';
    var L = (o.coins || []).slice(0, 48), cols = 8, M = new T.Matrix4(), mesh = new T.InstancedMesh(BOX, new T.MeshLambertMaterial({ color: 0xffffff }), L.length || 1), c = new T.Color();
    L.forEach(function (x, k) {
      var gx = (k % cols - cols / 2 + .5) * 5, gz = (Math.floor(k / cols)) * -5, ch = x.chg || 0, h = 1.2 + Math.min(14, Math.abs(ch) * 1.7), w = k < 2 ? 3.6 : k < 10 ? 3 : 2.4;
      M.makeScale(w, h, w); M.setPosition(gx, h / 2, gz); mesh.setMatrixAt(k, M);
      var a = Math.min(1, Math.abs(ch) / 8); c.setRGB(ch >= 0 ? .08 : .35 + .6 * a, ch >= 0 ? .35 + .55 * a : .08, ch >= 0 ? .2 : .1); mesh.setColorAt(k, c);
      var lb = label(x.s + '\n' + (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(1) + '%', { color: '#fff', h: k < 10 ? 2.2 : 1.6, fs: 44, fog: true }); lb.position.set(gx, h + 1.8, gz); SET.add(lb);
    });
    mesh.instanceMatrix.needsUpdate = true; SET.add(mesh);
    shots('city', { rows: Math.ceil(L.length / cols) });
  }

  /* the fear & greed reactor: a ring of 50 cells that light up to today's value, a needle and the figure */
  function gauge(o) {
    clear(); SETNAME = 'gauge';
    var v = Math.max(0, Math.min(100, o.value || 0)), N = 50, M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
    var ring = new T.InstancedMesh(BOX, new T.MeshBasicMaterial({ color: 0xffffff }), N);
    for (var k = 0; k < N; k++) {
      var a = Math.PI - (k + .5) / N * Math.PI, r = 14; e.set(0, 0, a - Math.PI / 2); q.setFromEuler(e);
      M.compose(new T.Vector3(Math.cos(a) * r, 10 + Math.sin(a) * r, 0), q, new T.Vector3(.9, 3, .9)); ring.setMatrixAt(k, M);
      var f = k / (N - 1), lit = f * 100 <= v; c.setHSL(f * .33, .9, lit ? .55 : .12); ring.setColorAt(k, c);
    }
    ring.instanceMatrix.needsUpdate = true; SET.add(ring);
    var needle = new T.Mesh(new T.BoxGeometry(.35, 11, .35), new T.MeshBasicMaterial({ color: 0xffffff })); needle.geometry.translate(0, 5.5, 0); needle.position.set(0, 10, .5); SET.add(needle);
    var tgt = Math.PI / 2 - v / 100 * Math.PI; needle.rotation.z = Math.PI / 2;
    var hub = glow(new T.Color().setHSL(v / 100 * .33, .9, .55), 8); hub.position.set(0, 10, 1); SET.add(hub);
    var big = label(String(Math.round(v)), { color: '#fff', h: 7, fs: 120 }); big.position.set(0, 4, 2); SET.add(big);
    var sub = label(o.name || '', { color: '#ffd29a', h: 2.4, fs: 56 }); sub.position.set(0, -0.6, 2); SET.add(sub);
    (o.hist || []).slice(-30).forEach(function (h, j) { var s = glow(new T.Color().setHSL(h / 100 * .33, .9, .55), 1.6); var a = Math.PI * 2 * j / 30; s.position.set(Math.cos(a) * 22, 10 + Math.sin(a) * 22 * .35, Math.sin(a) * 10 - 6); SET.add(s); });
    ANIM.push(function (t, dt) { needle.rotation.z += (tgt - needle.rotation.z) * Math.min(1, dt * 1.2); });
    shots('gauge');
  }

  /* the money river: coins round a core, particles flowing in (green) or out (red) at a speed that follows the flow */
  function flow(o) {
    clear(); SETNAME = 'flow';
    var L = (o.coins || []).slice(0, 8), core = glow(0x8b5cf6, 16); core.position.set(0, 8, 0); SET.add(core);
    var core2 = glow(0x22d3ee, 9); core2.position.set(0, 8, .5); SET.add(core2);
    hl('<b>' + esc(o.core || 'بازار') + '</b>', 'core', new T.Vector3(0, 11.5, 0));
    var P = 60 * Math.max(1, L.length), g = new T.BufferGeometry(), pos = new Float32Array(P * 3), col = new Float32Array(P * 3), st = [];
    /* the coins stand on a flat ring, all at one height and far apart, so no label ever sits on another */
    var nodes = L.map(function (x, k) { var a = k / L.length * Math.PI * 2 + Math.PI / 2; var p = new T.Vector3(Math.cos(a) * 30, 6, Math.sin(a) * 30); var s = glow(x.v >= 0 ? 0x34d399 : 0xf472b6, 6); s.position.copy(p); SET.add(s); hl('<b>' + esc(x.s) + '</b><i>' + esc(x.t) + '</i>', x.v >= 0 ? 'up' : 'dn', new T.Vector3(p.x, p.y + 3.4, p.z)); return { p: p, v: x.v, sp: Math.min(1.2, .15 + Math.log10(1 + Math.abs(x.v) / 1e6) * .25) }; });
    for (var i = 0; i < P; i++) { var nd = nodes[i % nodes.length]; st.push({ n: nd, u: Math.random() }); var c2 = nd.v >= 0 ? [.2, .83, .6] : [.96, .45, .71]; col.set(c2, i * 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var pts = new T.Points(g, new T.PointsMaterial({ size: .8, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); SET.add(pts);
    var C0 = new T.Vector3(0, 8, 0), tmp = new T.Vector3();
    ANIM.push(function (t, dt) {
      for (var i = 0; i < P; i++) {
        var s = st[i]; s.u += dt * s.n.sp * .5; if (s.u > 1) s.u -= 1;
        var u = s.n.v >= 0 ? s.u : 1 - s.u; tmp.copy(s.n.p).lerp(C0, u); tmp.y += Math.sin(u * Math.PI) * 4;
        pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
      }
      g.attributes.position.needsUpdate = true; core.material.rotation = t * .2; var cs = 9 + Math.sin(t * 2) * 1.5; core2.scale.set(cs, cs, 1);
    });
    shots('flow');
  }

  /* the dominance orbit: bitcoin at the centre, the rest round it, sizes by share of the market */
  function orbit(o) {
    clear(); SETNAME = 'orbit';
    var L = o.parts || [], M = [];
    L.forEach(function (p, k) {
      var r = 1.2 + Math.sqrt(p.v) * 1.1, m = new T.Mesh(new T.SphereGeometry(r, 20, 14), new T.MeshLambertMaterial({ color: p.c, emissive: new T.Color(p.c).multiplyScalar(.25) }));
      var dist = k ? 12 + k * 6 : 0, sp = k ? .25 / Math.sqrt(k) : 0, a0 = Math.random() * 6.28; m.position.set(0, 9, 0); SET.add(m);
      var lb = label(p.n + '  ' + p.v.toFixed(1) + '%', { h: 2, fs: 44, bg: 'rgba(8,10,14,.6)' }); SET.add(lb);
      if (k) { var ringM = new T.Mesh(new T.RingGeometry(dist - .05, dist + .05, 96), new T.MeshBasicMaterial({ color: 0x3a3f4d, side: T.DoubleSide })); ringM.rotation.x = Math.PI / 2; ringM.position.y = 9; SET.add(ringM); }
      M.push({ m: m, lb: lb, dist: dist, sp: sp, a: a0, r: r });
    });
    ANIM.push(function (t, dt) { M.forEach(function (x) { x.a += x.sp * dt; x.m.position.set(Math.cos(x.a) * x.dist, 9, Math.sin(x.a) * x.dist); x.m.rotation.y += dt * .3; x.lb.position.set(x.m.position.x, 9 + x.r + 1.6, x.m.position.z); }); });
    shots('orbit');
  }

  /* the Earth: the site's own globe (the home page's mempool hero) — continents from the land mask, Bitcoin's real
     nodes as lights, arcs between the busiest places and colourful rings of moving money round it */
  function ll(la, lo, r) { var ph = (90 - la) * Math.PI / 180, th = (lo + 180) * Math.PI / 180; return new T.Vector3(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)); }
  function globe(o) {
    clear(); SETNAME = 'globe'; o = o || {};
    var GR = 10, G = new T.Group(); G.position.set(0, 12, 0); G.rotation.x = .32; SET.add(G);
    var spin = new T.Group(); G.add(spin);
    spin.add(new T.Mesh(new T.SphereGeometry(GR * .99, 48, 32), new T.MeshBasicMaterial({ color: TH.core })));
    var atmU = { uT: { value: 0 }, uA: { value: new T.Color(HALO[0]) }, uB: { value: new T.Color(HALO[1]) }, uC: { value: new T.Color(HALO[4]) } };
    G.add(new T.Mesh(new T.SphereGeometry(GR * 1.16, 48, 32), new T.ShaderMaterial({
      uniforms: atmU, side: T.BackSide, blending: T.AdditiveBlending, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uT;uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(vN,vV)),3.);vec3 a=uA,b=uB,c=uC;float k=.5+.5*sin(uT*.7+vN.y*2.5);vec3 col=mix(mix(a,b,k),c,.5+.5*sin(uT*.4+vN.x*3.));gl_FragColor=vec4(col*f*1.1,1.);}'
    })));
    var dots = window.EK_LAND ? EK_LAND.dots(1.5, GR * 1.003, ll) : null;
    function pts(arr, col, sz, op) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); var p = new T.Points(g, new T.PointsMaterial({ color: col, size: sz, transparent: true, opacity: op, depthWrite: false })); spin.add(p); return p; }
    if (dots) { pts(dots.sea, TH.sea, .1, .55); pts(dots.land, TH.land, .2, .95); }
    /* Bitcoin's nodes: the site's own map of reachable nodes (chain.json) */
    var cells = (o.nodes && o.nodes.cells) || [], hubs = [];
    if (cells.length) {
      var P = [], Cc = [], c = new T.Color();
      cells.forEach(function (x, k) { var v = ll(x[0], x[1], GR * 1.012); P.push(v.x, v.y, v.z); c.set(HALO[[3, 4, 3, 1][k % 4]]); Cc.push(c.r, c.g, c.b); });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3));
      var np = new T.Points(g, new T.PointsMaterial({ size: .42, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); spin.add(np);
      ANIM.push(function (t) { np.material.opacity = .75 + .25 * Math.sin(t * 2.4); });
      cells.forEach(function (x) { if (hubs.length < 12 && hubs.every(function (h) { return Math.hypot(h[0] - x[0], ((h[1] - x[1] + 540) % 360) - 180) > 16; })) hubs.push(x); });
    }
    /* arcs between the busiest places, a bright pulse running along each */
    var pul = [];
    hubs.forEach(function (h, i) {
      [1, 4].forEach(function (j) {
        var q = hubs[(i + j) % hubs.length]; if (!q || q === h) return;
        var a = ll(h[0], h[1], GR * 1.01), b = ll(q[0], q[1], GR * 1.01), mid = a.clone().add(b).normalize().multiplyScalar(GR * (1.08 + a.distanceTo(b) * .045));
        var cv = new T.QuadraticBezierCurve3(a, mid, b), col = HALO[(i + j) % 5];
        spin.add(new T.Line(new T.BufferGeometry().setFromPoints(cv.getPoints(40)), new T.LineBasicMaterial({ color: col, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })));
        var s = glow(col, 1.3); spin.add(s); pul.push({ c: cv, s: s, u: Math.random(), v: .18 + Math.random() * .25 });
      });
    });
    /* rings of moving money round the Earth, in the halo's colours */
    var rings = [];
    [[14, .35, .2, 0], [16.5, -.5, -.14, 1], [19, 1.05, .1, 4]].forEach(function (r) {
      var n = STREAM ? 380 : 900, p = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, rr = r[0] + (Math.random() - .5) * .8; p[i * 3] = Math.cos(a) * rr; p[i * 3 + 1] = (Math.random() - .5) * .3; p[i * 3 + 2] = Math.sin(a) * rr; }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
      var hold = new T.Group(); hold.rotation.x = r[1]; var pp = new T.Points(g, new T.PointsMaterial({ color: HALO[r[3]], size: .22, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false }));
      hold.add(pp); G.add(hold); rings.push({ p: pp, sp: r[2] });
    });
    ANIM.push(function (t, dt) {
      spin.rotation.y += dt * .11; atmU.uT.value = t;
      rings.forEach(function (r) { r.p.rotation.y += dt * r.sp; });
      pul.forEach(function (x) { x.u = (x.u + dt * x.v) % 1; x.s.position.copy(x.c.getPoint(x.u)); });
    });
    shots('globe');
  }

  /* the warp: streaks rushing at the camera, behind floating screens, cards and quotes */
  function warp(o) {
    clear(); SETNAME = 'warp';
    var N = 420, g = new T.BufferGeometry(), p = new Float32Array(N * 6), v = [];
    for (var i = 0; i < N; i++) { var a = Math.random() * 6.28, r = 6 + Math.random() * 40, z = -Math.random() * 300; v.push({ x: Math.cos(a) * r, y: 12 + Math.sin(a) * r * .6, z: z }); }
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    var col = new T.Color(o && o.color === 0xe11d2e ? o.color : HALO[Math.floor(Math.random() * 5)]);   /* the theme's own colours; red stays for breaking news */
    var lines = new T.LineSegments(g, new T.LineBasicMaterial({ color: col, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); SET.add(lines);
    var sp = o && o.speed || 40;
    ANIM.push(function (t, dt) {
      for (var i = 0; i < N; i++) { var s = v[i]; s.z += dt * sp; if (s.z > 20) s.z -= 320; p[i * 6] = p[i * 6 + 3] = s.x; p[i * 6 + 1] = p[i * 6 + 4] = s.y; p[i * 6 + 2] = s.z; p[i * 6 + 5] = s.z - 3 - sp * .08; }
      g.attributes.position.needsUpdate = true;
    });
    shots('warp');
  }

  /* ---------- the camera: shots with moves, and cuts between them ---------- */
  var SH = [], shI = 0, shT = 0, shD = 8, A = new T.Vector3(), B_ = new T.Vector3(), LA = new T.Vector3(), LB = new T.Vector3(), tmpL = new T.Vector3(), shake = 0, fovA = 48, fovB = 48;
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function shots(kind, e) {
    var L = [];
    if (kind === 'candles') {
      var n = e.n, X = e.X, Y = e.Y, ly = Y(e.last.c), z0 = -(e.lanes - 1) * 4.5;
      L = [
        { a: V(X(0) - 6, 3, 10), b: V(X(n * .45), 6, 7), la: V(X(n * .2), 10, 0), lb: V(X(n * .7), 12, -2), d: 9, f: [55, 48] },                    /* low dolly along the candles */
        { a: V(X(n - 1) + 24, ly + 8, 16), b: V(X(n - 1) + 10, ly + 3, 8), la: V(X(n - 1), ly, 0), lb: V(X(n - 1), ly, 0), d: 7, f: [40, 32] },         /* push in on the last candle */
        { a: V(0, 60, 40 + z0), b: V(18, 44, 30 + z0), la: V(0, 10, z0), lb: V(0, 12, z0), d: 8, f: [50, 46] },                                       /* crane: all lanes from above */
        { a: V(X(n) + 14, 8, z0 * 2 - 18), b: V(X(n * .5), 14, z0 * 2 - 26), la: V(X(n * .6), 12, z0), lb: V(X(0), 12, z0), d: 9, f: [46, 46] },       /* behind the lanes, sweeping back */
        { a: V(X(n * .3), 22, 26), b: V(X(n * .8), 18, 22), la: V(X(n * .3), 12, -6), lb: V(X(n * .8), 12, -6), d: 9, f: [44, 44] }                    /* side track */
      ];
    } else if (kind === 'city') {
      var rz = -(e.rows - 1) * 5;
      L = [{ a: V(-44, 12, 30), b: V(40, 14, 26), la: V(-8, 4, rz / 2), lb: V(8, 4, rz / 2), d: 10, f: [50, 50] },
        { a: V(0, 46, 30), b: V(10, 36, 14), la: V(0, 0, rz / 2), lb: V(0, 2, rz / 2), d: 9, f: [48, 44] },
        { a: V(0, 24, 24), b: V(0, 22, rz - 4), la: V(0, 4, rz - 10), lb: V(0, 2, rz - 30), d: 10, f: [58, 58] },
        { a: V(34, 18, rz), b: V(-34, 18, rz), la: V(0, 6, rz / 2), lb: V(0, 6, rz / 2), d: 10, f: [44, 44] }];
    } else if (kind === 'gauge') {
      L = [{ a: V(0, 10, 60), b: V(0, 10, 36), la: V(0, 9, 0), lb: V(0, 9, 0), d: 10, f: [44, 44] },
        { a: V(-30, 22, 28), b: V(30, 18, 28), la: V(0, 9, 0), lb: V(0, 9, 0), d: 10, f: [46, 46] },
        { a: V(8, 3, 16), b: V(-8, 5, 14), la: V(0, 10, 0), lb: V(0, 12, 0), d: 8, f: [60, 60] }];
    } else if (kind === 'flow') {   /* always from outside the ring and above it: every label in view, none hidden behind another */
      L = [{ a: V(0, 70, 80), b: V(0, 56, 66), la: V(0, 4, 0), lb: V(0, 6, 0), d: 11, f: [48, 46] },
        { a: V(-50, 46, 60), b: V(50, 46, 60), la: V(0, 4, 0), lb: V(0, 4, 0), d: 13, f: [48, 48] },
        { a: V(0, 92, 30), b: V(0, 80, 36), la: V(0, 4, 0), lb: V(0, 4, 0), d: 10, f: [50, 50] }];
    } else if (kind === 'globe') {  /* the globe sits left of centre, the counters panel takes the right */
      L = [{ a: V(-30, 70, 190), b: V(-6, 14, 52), la: V(16, 12, 0), lb: V(12, 12, 0), d: 8, f: [36, 46] },          /* comes in from deep space */
        { a: V(-6, 14, 52), b: V(-40, 22, 30), la: V(12, 12, 0), lb: V(4, 12, 6), d: 13, f: [46, 46] },               /* swings round it */
        { a: V(-40, 22, 30), b: V(-8, 48, 34), la: V(4, 12, 6), lb: V(12, 10, 0), d: 12, f: [46, 46] },               /* rises over the pole */
        { a: V(-8, 48, 34), b: V(-6, 14, 52), la: V(12, 10, 0), lb: V(12, 12, 0), d: 12, f: [46, 46] }];
    } else if (kind === 'orbit') {
      L = [{ a: V(0, 30, 70), b: V(0, 18, 50), la: V(0, 9, 0), lb: V(0, 9, 0), d: 11, f: [46, 46] },
        { a: V(50, 6, 10), b: V(30, 12, -40), la: V(0, 9, 0), lb: V(0, 9, 0), d: 11, f: [44, 44] },
        { a: V(0, 80, 1), b: V(0, 60, 1), la: V(0, 9, 0), lb: V(0, 9, 0), d: 10, f: [50, 50] }];
    } else {
      L = [{ a: V(0, 12, 20), b: V(0, 12, 10), la: V(0, 12, -100), lb: V(0, 12, -100), d: 14, f: [60, 56] }];
    }
    SH = L; SH.smooth = kind === 'globe'; shI = -1; cut();
  }
  function cut() {
    if (!SH.length) return; shI = (shI + 1) % SH.length; var s = SH[shI];
    A.copy(s.a); B_.copy(s.b); LA.copy(s.la); LB.copy(s.lb); shD = s.d; shT = 0; fovA = s.f[0]; fovB = s.f[1];
    C.position.copy(A); C.lookAt(LA); if (!SH.smooth) flash(.25);
  }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  var fl = d.getElementById('tvFlash');
  function flash(a) { if (!fl) return; fl.style.transition = 'none'; fl.style.opacity = a; void fl.offsetWidth; fl.style.transition = 'opacity .5s'; fl.style.opacity = 0; }

  /* ---------- the loop: a target frame rate, lower when a screen covers the stage, and an internal size that adapts ---------- */
  var last = performance.now(), acc = 0, t0 = last, frames = 0, fpsAt = last, FPS = STREAM ? 24 : 40, busy = false;
  function loop(now) {
    requestAnimationFrame(loop);
    var target = busy ? 8 : FPS, dtR = now - last; if (dtR < 1000 / target - 2) return;
    var dt = Math.min(.1, dtR / 1000); last = now; var t = (now - t0) / 1000;
    shT += dt; if (shT >= shD) cut();
    var u = ease(Math.min(1, shT / shD));
    C.position.lerpVectors(A, B_, u); tmpL.lerpVectors(LA, LB, u);
    if (shake > 0) { C.position.x += (Math.random() - .5) * shake; C.position.y += (Math.random() - .5) * shake; shake *= .92; if (shake < .02) shake = 0; }
    C.lookAt(tmpL); var fv = fovA + (fovB - fovA) * u; if (Math.abs(C.fov - fv) > .01) { C.fov = fv; C.updateProjectionMatrix(); }
    dust.rotation.y = t * .01;
    for (var i = 0; i < ANIM.length; i++) ANIM[i](t, dt);
    R.render(S, C); if (HL.length) placeHL();
    frames++;
    if (now - fpsAt > 6000) {                                      /* too slow: draw fewer pixels; plenty of room: a few more */
      var f = frames * 1000 / (now - fpsAt); frames = 0; fpsAt = now;
      if (!busy && f < target * .7 && Q > .42) { Q = Math.max(.42, Q - .08); size(); }
      else if (!busy && f > target * .97 && Q < (STREAM ? .6 : 1)) { Q = Math.min(STREAM ? .6 : 1, Q + .04); size(); }
      window.TV3D.fps = Math.round(f);
    }
  }
  requestAnimationFrame(loop);

  window.TV3D = {
    candles: candles, city: city, gauge: gauge, flow: flow, orbit: orbit, warp: warp, globe: globe, HALO: HALO,
    busy: function (b) { busy = !!b; }, cut: cut, shake: function (a) { shake = a || 1.2; }, flash: flash,
    tint: function (hex) { S.fog.color.set(hex || SKY); S.background.set(hex || SKY); },
    /* the colour theme of the hour (Omid, Dec 20: a different look every few hours): sky, floor, dust and globe */
    theme: function (t) {
      if (!t) return; SKY = t.sky; S.background.set(SKY); S.fog.color.set(SKY);
      if (t.halo) for (var k = 0; k < 5; k++) HALO[k] = t.halo[k];
      for (var i = 0; i < DN; i++) { hc.set(HALO[i % 5]); dc[i * 3] = hc.r; dc[i * 3 + 1] = hc.g; dc[i * 3 + 2] = hc.b; } dg.attributes.color.needsUpdate = true;
      S.remove(grid); grid.geometry.dispose(); grid.material.dispose(); grid = new T.GridHelper(600, 120, t.grid[0], t.grid[1]); grid.position.y = -0.01; S.add(grid);
      TH.core = t.core; TH.sea = t.sea; TH.land = t.land;
      var c = t.cdl; UP = new T.Color(c ? c.up : 0x22c55e); DN_ = new T.Color(c ? c.dn : 0xef4444); WU = c ? new T.Color(c.wu) : UP; WD = c ? new T.Color(c.wd) : DN_; CW = c ? 0.62 : 0.9;   /* slim modern candles in their own colours */
    },
    set: function () { return SETNAME; }, fps: 0
  };
  warp({});
})();
