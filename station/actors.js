/* entekhab.net · the Entekhab world (/station/) — the astronaut and the rover: how they look, move and feel the ground.
   Author: Omid Dabbaghchi Mokri */
import { T, E, V, col, clamp, lerp, sstep, damp, angd, TAU, S } from '../assets/arcade/core.js';
import { fuse } from '../assets/arcade/kit.js';
import { H, slope, SUN } from './land.js';
import { pal, paint, bump } from './base.js';

export const G0 = 2.7;      /* pull of the ground: a little more than the real 1.62, so jumps stay playable */
const t1 = V(), t2 = V(), t3 = V(), nr = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), UP = V(0, 1, 0);

/* ------------------------------------------------------------------ the astronaut */
export class Astro {
  constructor(scene, M) {
    this.root = new T.Group(); scene.add(this.root); this.g = true; const m = paint({ wear: 1.6, local: 1, glow: 1 }), b = {}, part = (n, par, x, y, z) => { const o = new T.Object3D(), q = new T.Mesh(fuse(M[n], pal()), m); q.castShadow = q.receiveShadow = true; o.add(q); o.position.set(x, y, z); par.add(o); return b[n] = o; };
    this.b = b; const hips = part('hips', this.root, 0, 1.04, 0); part('torso', hips, 0, 0, 0); part('head', b.torso, 0, .565, 0);
    /* the model looks along +z, so its left hand is at +x */
    for (const [s, k] of [['L', 1], ['R', -1]]) { part('uarm' + s, b.torso, k * .272, .435, 0); part('farm' + s, b['uarm' + s], 0, -.285, 0); part('thigh' + s, hips, k * .108, -.17, 0); part('shin' + s, b['thigh' + s], 0, -.385, .004); }
    this.p = V(); this.v = V(); this.yaw = Math.PI; this.ph = 0; this.air = 0; this.land = 0; this.lean = 0; this.pose = {}; this.w = { walk: 0, air: 0, jet: 0, sit: 0, work: 0, wave: 0 }; this.mode = 'foot'; this.step = 0; this.head = [0, 0];
  }
  /* blends five poses; every joint is one swing (x) and sometimes a spread (z) */
  animate(dt, o) {
    const b = this.b, w = this.w, sp = Math.hypot(this.v.x, this.v.z), k = n => 1 - Math.exp(-n * dt), T0 = { walk: o.ground && !o.sit ? clamp(sp / 4.6) : 0, air: !o.ground && !o.sit ? 1 : 0, jet: o.jet ? 1 : 0, sit: o.sit ? 1 : 0, work: o.work ? 1 : 0, wave: o.wave ? 1 : 0 }; for (const n in T0) w[n] += (T0[n] - w[n]) * k(n === 'sit' ? 7 : 9);
    if (o.ground) this.ph += dt * (1.5 + sp * .92) * (sp > .15 ? 1 : 0); const f = this.ph * 1.9, s = Math.sin(f), c = Math.cos(f), W = w.walk, A = w.air * (1 - w.sit), J = w.jet, Z = w.sit, K = w.work, id = Math.sin(E.t * 1.3) * .5 + .5;
    /* on the Moon people lope: long floating strides and a body that leans into them */
    const lift = Math.abs(c) * .085 * W, run = sstep(3.4, 6, sp), sw = lerp(.52, .86, run);
    b.hips.position.y = 1.04 + lift - .02 - this.land * .24 - Z * .40 - K * .10; b.hips.position.z = 0; b.hips.rotation.set(W * lerp(.05, .22, run) + this.land * .18 - J * .06, s * .10 * W, -this.lean * .5);
    b.torso.rotation.set(.03 + id * .012 + W * .05 + this.land * .22 + A * .10 - Z * .06 + K * .32, -s * .17 * W, c * .02 * W); b.head.rotation.set(clamp(this.head[1], -.5, .5) - K * .1, clamp(this.head[0], -1.1, 1.1), 0);
    for (const [n, m] of [['L', 1], ['R', -1]]) {
      const q = m * s, kn = Math.max(0, m * c); let th = -q * sw * W, sh = (.10 + kn * 1.05 * W) + .10; th += A * (m > 0 ? -.75 : .10) * (1 - J * .5) - this.land * .85 - K * .30; sh += A * (m > 0 ? .95 : .55) * (1 - J * .35) + this.land * 1.45 + K * .45; th = lerp(th, -1.42, Z); sh = lerp(sh, 1.30, Z);
      b['thigh' + n].rotation.set(th - .06, 0, m * (.045 + .05 * A + .05 * Z)); b['shin' + n].rotation.x = sh - .04;
      let ax = q * .62 * W + .10, az = m * (.20 + .06 * W + .30 * A + .12 * J), fx = -.42 - .42 * W - .25 * A; ax += -A * .35 * (1 - J * .4); ax = lerp(ax, -.85, Z); az = lerp(az, m * .10, Z); fx = lerp(fx, -.75, Z); ax = lerp(ax, -1.02, K); az = lerp(az, m * .02, K); fx = lerp(fx, -.62 + Math.sin(E.t * 46 + m) * .025, K);
      if (m < 0 && w.wave > .01) { ax = lerp(ax, -.2, w.wave); az = lerp(az, -2.5 + Math.sin(E.t * 7) * .18, w.wave); fx = lerp(fx, -.5 + Math.sin(E.t * 7) * .3, w.wave); }
      b['uarm' + n].rotation.set(ax, 0, az); b['farm' + n].rotation.set(fx, 0, -m * .10);
    }
    this.land = Math.max(0, this.land - dt * 2.6); this.root.position.copy(this.p); this.root.rotation.set(0, this.yaw, 0);
  }
}

/* ------------------------------------------------------------------ the rover: a stiff body on four sprung wheels, six degrees of freedom */
const WH = [[-.98, -1.12], [.98, -1.12], [-.98, 1.12], [.98, 1.12]], WR = .43, REST = .62;
export class Rover {
  constructor(scene, M) {
    this.g = new T.Group(); scene.add(this.g); this.gl = { value: 1 }; const m = paint({ wear: .9, local: 1 }), body = new T.Mesh(fuse(M.rover, pal()), m); body.castShadow = body.receiveShadow = true; body.position.y = -.90; this.g.add(body); const wg = fuse(M.wheel, pal());
    this.wh = WH.map(([x, z]) => { const h = new T.Object3D(), r = new T.Mesh(wg, m); r.castShadow = true; h.add(r); h.position.set(x, 0, z); this.g.add(h); return { h, r, x, z, c: REST, spin: 0, on: false, load: 0, slip: 0 }; });
    this.p = V(); this.v = V(); this.q = this.g.quaternion; this.w = V(); this.st = 0; this.on = false; this.boost = 0; this.air = 0;
    const lt = this.lt = new T.SpotLight('#fff0d8', 0, 60, .55, .6, 1.4); lt.position.set(0, .1, 1.6); lt.target.position.set(0, -.9, 9); this.g.add(lt, lt.target);
  }
  place(x, z, yaw) { this.p.set(x, H(x, z) + 1.0, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.q.setFromAxisAngle(UP, yaw); this.st = 0; this.flip = 0; }
  get yaw() { t1.set(0, 0, 1).applyQuaternion(this.q); return Math.atan2(t1.x, t1.z); }
  /* c = {gas −1…1, turn −1…1, brake, power}; +z is forward */
  step(h, c) {
    const M = 420, F = t1.set(0, -M * G0 * 1.25, 0).clone(), Tq = V(), up = V(0, 1, 0).applyQuaternion(this.q), fw = V(0, 0, 1).applyQuaternion(this.q), rt = V(1, 0, 0).applyQuaternion(this.q), sp = this.v.dot(fw), top = 17 * (c.power || 1) * (c.boost ? 1.45 : 1); let n = 0;
    this.st = damp(this.st, clamp(c.turn, -1, 1) * lerp(.58, .17, clamp(Math.abs(sp) / 19)), 7, h);
    for (const w of this.wh) {
      const at = t2.set(w.x, .05, w.z).applyQuaternion(this.q), px = this.p.x + at.x, py = this.p.y + at.y, pz = this.p.z + at.z, g = H(px, pz); slope(px, pz, nr, .6); const d = (py - g) * Math.max(.2, up.y) - WR, x = REST - d; w.on = x > 0; if (!w.on) { w.c = damp(w.c, REST, 10, h); w.load = 0; w.slip = 0; w.spin += c.gas * 18 * h; continue; }
      n++; const vp = V().crossVectors(this.w, at).add(this.v), vu = vp.dot(up), k = 3600, x2 = Math.min(x, .75), fz = Math.max(0, k * x2 + (x > .5 ? 16000 * (x - .5) : 0) - 520 * vu); w.c = Math.min(d, REST); w.load = fz; F.addScaledVector(up, fz); const fr = w.z > 0, a = fr ? this.st : -this.st * .35, ca = Math.cos(a), sa = Math.sin(a), dx = V().addScaledVector(fw, ca).addScaledVector(rt, sa), sx = V().addScaledVector(rt, ca).addScaledVector(fw, -sa); dx.addScaledVector(nr, -dx.dot(nr)).normalize(); sx.addScaledVector(nr, -sx.dot(nr)).normalize();
      const vl = vp.dot(dx), vs = vp.dot(sx), mx = fz * 1.05 + 160; let fl = c.gas * (c.gas * sp >= 0 ? clamp(1.25 - Math.abs(sp) / top, 0, 1) : 1.3) * 820 * (c.power || 1) * (c.boost ? 1.5 : 1) - vl * 9; if (c.brake) fl = -clamp(vl * 420, -900, 900); if (!c.gas && !c.brake) fl -= clamp(vl * 60, -120, 120); let fs = -vs * 330; const q = Math.hypot(fl, fs * .8); if (q > mx) { fl *= mx / q; fs *= mx / q; } w.slip = Math.abs(vs) + (q > mx ? 2 : 0); const f = V().addScaledVector(dx, fl).addScaledVector(sx, fs); F.add(f); const lever = V(at.x, at.y - .34, at.z); Tq.add(lever.clone().cross(f)).add(at.clone().cross(V().copy(up).multiplyScalar(fz))); w.spin += vl / WR * h;
    }
    this.on4 = n; this.air = n ? 0 : this.air + h; if (!n) { Tq.addScaledVector(rt, -c.pitch * 260 || 0); Tq.addScaledVector(up, c.turn * 200); const lv = V().crossVectors(up, UP); Tq.addScaledVector(lv, 420); }
    /* the belly may touch, too */
    for (const [x, y, z] of [[.7, -.3, 1.4], [-.7, -.3, 1.4], [.7, -.3, -1.4], [-.7, -.3, -1.4], [.7, .7, -.4], [-.7, .7, -.4], [0, .6, -1.4]]) { const at = t2.set(x, y, z).applyQuaternion(this.q), d = H(this.p.x + at.x, this.p.z + at.z) + .02 - (this.p.y + at.y); if (d > 0) { const vp = V().crossVectors(this.w, at).add(this.v), f = V(-vp.x * 160, Math.min(d, .6) * 13000 - vp.y * 420, -vp.z * 160); F.add(f); Tq.add(at.clone().cross(f)); } }
    this.v.addScaledVector(F, h / M); this.v.multiplyScalar(1 - .015 * h); const I = [430, 520, 210]; q2.copy(this.q).invert(); Tq.applyQuaternion(q2); const wl = this.w.clone().applyQuaternion(q2); wl.x += Tq.x / I[0] * h; wl.y += Tq.y / I[1] * h; wl.z += Tq.z / I[2] * h; wl.multiplyScalar(1 - 1.1 * h); this.w.copy(wl.applyQuaternion(this.q)); const wn = this.w.length(); if (wn > 7) this.w.multiplyScalar(7 / wn); this.p.addScaledVector(this.v, h); if (wn > 1e-5) { q1.setFromAxisAngle(t3.copy(this.w).normalize(), Math.min(wn, 7) * h); this.q.premultiply(q1).normalize(); }
    const y0 = this.p.y - .85, u = bump(t3.set(this.p.x, y0, this.p.z), 1.25, 1.6, .3); if (u.hit) { const m = u.hit, vn = this.v.x * m.x + this.v.z * m.z; this.p.x = t3.x; this.p.z = t3.z; if (vn < 0) { this.v.x -= m.x * vn * 1.35; this.v.z -= m.z * vn * 1.35; if (vn < -2.5) this.hit = -vn; } }
    /* turned over: it rights itself */
    if (up.y < .25 && this.v.lengthSq() < 9) { this.flip = (this.flip || 0) + h; if (this.flip > 1.1) { const y = this.yaw; this.place(this.p.x, this.p.z, y); this.p.y += .8; } } else this.flip = 0;
  }
  show() { this.g.position.copy(this.p); for (const w of this.wh) { w.h.position.y = .05 - w.c; w.h.rotation.y = w.z > 0 ? this.st : -this.st * .35; w.r.rotation.x = w.spin; } }
  seat(out) { return out.set(.34, -.36, -.10).applyQuaternion(this.q).add(this.p); }
}
