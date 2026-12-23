"""entekhab.net · Bitcoin Arcade — trees (cards from the foliage atlas on real branches) and rocks. Author: Omid Dabbaghchi Mokri
Run: python3 nature.py <out.js>"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pack as K

FIR, OAK = (.068, .43, .512, .994), (.51, .995, .515, .985)      # u0,u1,v0,v1 in the atlas


class Geo:
    def __init__(s): s.p, s.n, s.u, s.c, s.t, s.g = [], [], [], [], [], []
    def grid(s, P, N, U, C):      # rows × cols × 3
        r, c = P.shape[:2]; b = len(s.p); s.p += list(P.reshape(-1, 3)); s.n += list(N.reshape(-1, 3)); s.u += list(U.reshape(-1, 2)); s.c += list(C.reshape(-1))
        for i in range(r - 1):
            for j in range(c - 1):
                a = b + i * c + j; s.t += [a, a + 1, a + c + 1, a, a + c + 1, a + c]
    def mark(s): s.g.append(len(s.t))
    def add(s, pack, name, mats):
        t = np.array(s.t); cut = [0] + s.g + [len(t)]; gr = [[cut[i], cut[i + 1] - cut[i], i] for i in range(len(cut) - 1) if cut[i + 1] > cut[i]]
        r = K.add_mesh(pack, name, np.array(s.p, np.float32), np.array(s.n, np.float32), np.array(s.u, np.float32), np.array(s.c, np.float32)[:, None], t, gr, mats, 13, yup=False)
        print('  tree', name, r)


def nrm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def tube(g, pts, rad, sides, col, vs=3.0):
    pts = np.asarray(pts, float); n = len(pts); P = np.zeros((n, sides + 1, 3)); N = P.copy(); U = np.zeros((n, sides + 1, 2)); C = np.zeros((n, sides + 1)); L = 0
    for i in range(n):
        d = nrm(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); a = nrm(np.cross(d, [0.31, 0.2, 1.0])); b = np.cross(d, a)
        if i: L += np.linalg.norm(pts[i] - pts[i - 1])
        for j in range(sides + 1):
            t = j / sides * 2 * math.pi; q = a * math.cos(t) + b * math.sin(t); P[i, j] = pts[i] + q * rad[i]; N[i, j] = q; U[i, j] = (j / sides * 1.0, L * vs); C[i, j] = col
    g.grid(P, N, U, C)


def card(g, o, d, up, ln, w, tile, rows, cols, droop, vee, light, puff, R, centre):
    if cols == 2: vee = 0
    d = nrm(np.asarray(d, float)); s = nrm(np.cross(d, up)); up = np.cross(s, d); P = np.zeros((rows, cols, 3)); N = P.copy(); U = np.zeros((rows, cols, 2)); C = np.zeros((rows, cols)); fl = R.random() < .5
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols):
            x = j / (cols - 1) * 2 - 1; p = o + d * ln * t + s * w * x * .5 - np.array([0, 1, 0]) * droop * ln * t * t - up * vee * w * abs(x) * .5
            P[i, j] = p; q = nrm(p - centre); N[i, j] = nrm(q * puff + up * (1 - puff) + np.array([0, .25, 0])); xx = -x if fl else x
            U[i, j] = (tile[0] + (tile[1] - tile[0]) * (xx * .5 + .5), tile[2] + (tile[3] - tile[2]) * t); C[i, j] = light(t, x)
    g.grid(P, N, U, C)


def fir(pack, name, whorls, per, rows, cols, seed, sides):
    R = random.Random(seed); g = Geo(); rt = .235
    tube(g, [(0, -.03, 0), (0, .12, 0), (.004, .5, .003), (0, .97, 0)], [.021, .016, .009, .0015], sides, .55, 4); g.mark()
    for i in range(whorls):
        t = i / (whorls - 1); h = .085 + .86 * t ** .93; r = rt * (1 - t) ** .82 + .022; k = max(3, per - int(t * 2.2)); a0 = R.random() * 6.283
        for j in range(k):
            a = a0 + j / k * 6.283 + R.uniform(-.16, .16); el = .12 + .62 * t + R.uniform(-.07, .07); d = np.array([math.cos(a) * math.cos(el), math.sin(el) - .3 * (1 - t), math.sin(a) * math.cos(el)]); ln = r * R.uniform(.88, 1.16); o = np.array([math.cos(a) * .006, h + R.uniform(-.012, .012), math.sin(a) * .006])
            low = .5 + .5 * min(1, t * 2.4)
            card(g, o, d, np.array([0., 1., 0.]), ln, ln * .92, FIR, rows, cols, .28 * (1 - t * .7), .22, lambda q, x, low=low: (.26 + .74 * q ** .8) * low, .45, R, np.array([0, h - .06, 0]))
    for j in range(3):
        a = j / 3 * 3.1416; card(g, np.array([0, .885, 0.]), np.array([0, 1., 0.02]), np.array([math.cos(a), 0, math.sin(a)]), .125, .07, FIR, 2, 2, 0, 0, lambda q, x: .9, .7, R, np.array([0, .8, 0]))
    g.add(pack, name, ['bark', 'leaf'])


def oak(pack, name, seed, depth, cards, sides):
    R = random.Random(seed); g = Geo(); tips = []

    def grow(p, d, ln, r, lev):
        n = 4 if lev < 2 else 3; pts = [p]; rr = [r]; q = p.copy(); dd = d.copy()
        for i in range(n):
            dd = nrm(dd + np.array([R.uniform(-.28, .28), R.uniform(-.06, .2), R.uniform(-.28, .28)]) * (.6 + lev * .25)); q = q + dd * ln / n; pts.append(q.copy()); rr.append(r * (1 - (i + 1) / n * .45))
        tube(g, pts, rr, max(3, sides - lev), .62 - lev * .04, 5)
        if lev >= depth:
            tips.append((q, dd)); return
        k = 3 if lev else 4
        for j in range(k):
            a = j / k * 6.283 + R.uniform(-.5, .5); sp = .72 + .25 * lev * .5; nd = nrm(dd * .75 + np.array([math.cos(a) * sp, R.uniform(.05, .35), math.sin(a) * sp])); grow(q, nd, ln * R.uniform(.62, .8), rr[-1] * .74, lev + 1)
        if lev: tips.append((pts[2], nrm(dd + np.array([R.uniform(-1, 1), .3, R.uniform(-1, 1)]))))
    grow(np.array([0, -.03, 0.]), np.array([.05, 1, .03]), .27, .034, 0); g.mark()
    C = np.mean([t[0] for t in tips], 0); ctr = np.array([C[0], C[1] - .06, C[2]]); rad = max(np.linalg.norm(t[0] - ctr) for t in tips) + .06
    for i in range(cards):
        p, d = tips[i % len(tips)]; p = p + np.array([R.uniform(-1, 1), R.uniform(-.6, .8), R.uniform(-1, 1)]) * (.05 if i < len(tips) else .085); out = nrm(p - ctr); up = nrm(out + np.array([R.uniform(-.7, .7), R.uniform(-.2, .7), R.uniform(-.7, .7)])); s = R.uniform(.2, .3); dd = nrm(np.cross(up, [R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)])); dep = np.linalg.norm(p - ctr) / rad
        card(g, p - dd * s * .5, dd, up, s, s, OAK, 3, 3, .1, .22, lambda q, x, dep=dep, p=p: min(1, .22 + .75 * dep ** 1.4 + .18 * (p[1] - ctr[1]) / rad), .85, R, ctr)
    g.add(pack, name, ['bark', 'leaf'])


def rocks(pack):
    import bpy
    from mathutils import noise, Vector
    for k, (seed, sq, tris) in enumerate([(3, (1.0, .72, .95), 420), (8, (.8, 1.05, .85), 380), (15, (1.25, .5, .9), 340)]):
        K.reset(); R = random.Random(seed); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1); o = bpy.context.object; pl = [(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(), R.uniform(.62, .9)) for _ in range(17)]
        for v in o.data.vertices:
            p = v.co.copy(); p *= 1 + .22 * noise.noise(p * 1.1 + Vector((seed, 0, 0)))
            for n, d in pl:
                x = p.dot(n) - d
                if x > 0: p -= n * x * .93
            p *= 1 + .045 * noise.fractal(p * 3.1 + Vector((0, seed, 0)), 1, 2, 4) - .03 * abs(noise.noise(p * 6.0)); v.co = Vector((p.x * sq[0], p.y * sq[2], p.z * sq[1]))
        K.mods(o, ('DECIMATE', dict(ratio=tris / len(o.data.polygons)))); K.shade_auto(o, 42)
        K.export(pack, 'rock%d' % (k + 1), o, ao=dict(dist=.9, rays=40, ground=-.38 * sq[1]))


if __name__ == '__main__':
    p = []
    fir(p, 'fir', 21, 7, 3, 2, 5, 6); fir(p, 'firb', 18, 7, 3, 2, 21, 6); fir(p, 'fir_lo', 10, 5, 2, 2, 9, 3)
    oak(p, 'oak', 4, 2, 92, 7); oak(p, 'oakb', 19, 2, 80, 7); oak(p, 'oak_lo', 6, 1, 26, 4)
    rocks(p); K.write(p, sys.argv[1], 'trees and rocks')
