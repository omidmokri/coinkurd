"""entekhab.net · Bitcoin Arcade — Sea of Liquidity: three sailing ships from one recipe, a whale, chest, barrel, lighthouse.
Author: Omid Dabbaghchi Mokri. Run: python3 ship.py <out.js>
Ships face −y here (+z in the game); starboard is −x. Hull and sails carry UVs, fittings carry baked light."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Matrix, Vector
import pack as K

R = random.Random(9)
lerp = lambda a, b, t: a + (b - a) * t
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))


def grid(name, P, UV, mats, mi=lambda i, j: 0, smooth=True, loop=False):
    """P[i][j] points → quads; UV[i][j]; mi(i,j) → material slot"""
    bm = bmesh.new(); ul = bm.loops.layers.uv.new('UVMap'); vs = [[bm.verts.new(p) for p in r] for r in P]; n = len(P[0])
    for i in range(len(P) - 1):
        for j in range(n if loop else n - 1):
            q = [(i, j), (i, (j + 1) % n), (i + 1, (j + 1) % n), (i + 1, j)]; v = [vs[a][b] for a, b in q]
            if len({tuple(round(c, 5) for c in w.co) for w in v}) < 3: continue
            try: f = bm.faces.new(v)
            except ValueError: continue
            f.material_index = mi(i, j); f.smooth = smooth
            for l, (a, b) in zip(f.loops, q): l[ul].uv = UV[a][b if not (loop and b == 0 and j == n - 1) else 0]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = K.link(me, name)
    for m in mats: me.materials.append(m)
    return o


def orient(o, f):
    """flip the mesh if its faces look the wrong way; f(centre) = the way they should look"""
    if sum(Vector(f(q.center)).dot(q.normal) * q.area for q in o.data.polygons) < 0: o.data.flip_normals()
    return o


def tube(name, pts, r, mat, seg=6, r2=None, cap=True):
    """a rope or spar along a polyline"""
    bm = bmesh.new(); L = []; pts = [Vector(p) for p in pts]; up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(up if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); b = d.cross(a); rr = r if r2 is None else lerp(r, r2, i / (len(pts) - 1)); L.append([bm.verts.new(p + (a * math.cos(k / seg * 2 * math.pi) + b * math.sin(k / seg * 2 * math.pi)) * rr) for k in range(seg)])
    for i in range(len(L) - 1):
        for k in range(seg): bm.faces.new((L[i][k], L[i + 1][k], L[i + 1][(k + 1) % seg], L[i][(k + 1) % seg])).smooth = seg > 4
    if cap: bm.faces.new(L[0]); bm.faces.new(L[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); return K.link(me, name)


def box(size, loc, mat, bev=.03, rot=(0, 0, 0), seg=1):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat)
    if bev: K.mods(o, ('BEVEL', dict(width=bev, segments=seg)))
    return o


def cyl(r, d, loc, mat, rot=(0, 0, 0), seg=10, r2=None):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r if r2 is None else r2, depth=d, vertices=seg); o = bpy.context.object; o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat); K.shade_auto(o, 50); return o


class Hull:
    def __init__(s, L, B, D, H, qd, step=.27, fc=.0):
        s.L, s.B, s.D, s.H, s.qd, s.step, s.fc = L, B, D, H, qd, step, fc

    def rail(s, t):
        return s.H + s.H * .30 * (1 - t) ** 2.4 + s.H * .42 * max(0, t - .5) ** 2 * 4 * .5 + (s.qd if t < s.step else 0) + (s.fc if t > .80 else 0)

    def deck(s, t): return s.rail(t) - .95

    def half(s, t, z):
        """half breadth at height z"""
        dk = (.70 + .30 * sst(-.02, .42, t)) if t < .45 else (1 - ((t - .45) / .55) ** 3.0) ** .85 if t < 1 else 0
        wl = (.40 + .58 * sst(0, .40, t)) if t < .42 else .98 * (1 - ((t - .42) / .58) ** 2.1) if t < 1 else 0
        b = s.B / 2; dk *= b; wl *= b; H = s.H * 1.05
        if z <= 0:
            kd = s.keel(t); k = min(1, z / kd) if kd < 0 else 1; return wl * max(0, 1 - k ** 2.6) ** (1 / 2.0)
        k = min(1.6, z / H); mx = max(dk, wl) * (1.035 if t < .9 else 1.0); return lerp(wl, mx, sst(0, .55, k)) if k < .55 else lerp(mx, dk * (.93 if t < s.step else .97), min(1.2, (k - .55) / .55))

    def keel(s, t): return -s.D * (1 - max(0, (t - .72) / .28) ** 2.6) * (1 - .12 * (1 - t)) - .02

    def y(s, t, z): return s.L / 2 - t * s.L - s.L * .075 * sst(.72, 1, t) * max(0, (z + s.D) / (s.H + s.D)) + s.L * .03 * (1 - sst(0, .14, t)) * max(0, z / s.H)

    def p(s, t, z, side, out=0): return (side * (s.half(t, z) + out), s.y(t, z), z)

    def ts(s, n):
        a = [i / n for i in range(n + 1)]; a = [t for t in a if abs(t - s.step) > .012 and abs(t - .80) > .012] + [s.step - .001, s.step + .001] + ([.7995, .8005] if s.fc else []) + [.965, .985]; return sorted(set(a))


def ship(M, name, L, B, D, H, qd, guns, masts, fc=0, gaff=False, sc=1.0):
    h = Hull(L, B, D, H, qd, fc=fc); T = h.ts(26); F = []; S = []
    hull = []
    for side in (1, -1):      # outer skin: rows follow the sheer
        P, UV = [], []
        for t in T:
            r = h.rail(t); base = r - (qd if t < h.step else 0) - (fc if t > .80 and fc else 0); z = [h.keel(t)] + [h.keel(t) * k for k in (.86, .6, .3)] + [.02] + [base * k for k in (.16, .30, .34, .50, .64, .68, .84, 1.0)] + [r]
            P.append([h.p(t, q, side) for q in z]); UV.append([(t * L, i * .5) for i in range(len(z))])
        o = grid('skin', P, UV, [M['hull'], M['paint'], M['bott']], lambda i, j: 2 if j < 4 else 1 if j in (7, 8, 9) else 0)
        hull.append(orient(o, lambda c: (side, 0, 0)))
        # inside of the bulwark, deck half, cap rail and wales
        P = [[(side * max(0, h.half(t, h.rail(t)) - .14), h.y(t, h.rail(t)), h.rail(t)), (side * max(0, h.half(t, h.deck(t)) - .14), h.y(t, h.deck(t)), h.deck(t))] for t in T]
        o = grid('in', P, [[(t * L, 0), (t * L, 1)] for t in T], [M['inner']]); hull.append(orient(o, lambda c: (-side, 0, 0)))
        P = [[(side * max(0, h.half(t, h.deck(t)) - .13), h.y(t, h.deck(t)), h.deck(t)), (0, h.y(t, h.deck(t)), h.deck(t) + .07)] for t in T]
        o = grid('dk', P, [[(p[0][0], p[0][1]), (0, p[1][1])] for p in P], [M['deck']], smooth=False); hull.append(orient(o, lambda c: (0, 0, 1)))
        for zf, w, d, m in ((None, .17, .13, 'trim'), (.32, .10, .15, 'wale'), (.66, .08, .11, 'wale'), (.145, .10, .17, 'wale')):
            P = []
            for t in T:
                r = h.rail(t); base = r - (qd if t < h.step else 0) - (fc if t > .80 and fc else 0); z = r if zf is None else base * zf; hb = h.half(t, z); y = h.y(t, z); a, b = (-w * 1.2, w * .75) if zf is None else (-.05, w); hi = z + (d * .8 if zf is None else d / 2); lo = z - d / 2
                P.append([(side * max(0, hb + a), y, lo), (side * (hb + b), y, lo), (side * (hb + b), y, hi), (side * max(0, hb + a), y, hi)])
            o = grid('w', P, [[(0, 0)] * 4 for _ in T], [M[m]], smooth=False, loop=True); mid = {round(sum(q[1] for q in r) / 4, 3): Vector([sum(q[k] for q in r) / 4 for k in range(3)]) for r in P}
            F.append(orient(o, lambda c: c - min(mid.values(), key=lambda v: abs(v.y - c.y))))
    # transom, stern windows, name board, lantern, rudder
    zt = h.rail(0); Z = [h.keel(0) * k for k in (1, .6, .3)] + [.02] + [zt * k for k in (.2, .4, .6, .8, 1)]; P = [[h.p(0, z, 1) for z in Z], [(0, h.y(0, z), z) for z in Z], [h.p(0, z, -1) for z in Z]]; hull.append(orient(grid('tr', P, [[(p[0], p[2]) for p in r] for r in P], [M['paint']], smooth=False), lambda c: (0, 1, 0)))
    ys = h.y(0, zt * .7) + .04; nw = 5 if B > 5 else 3; ww = B * .60 / nw
    for i in range(nw):
        x = (i - (nw - 1) / 2) * ww * 1.04; F.append(box((ww * .74, .05, zt * .20), (x, ys + .02, zt * .68), M['glass'], 0)); F.append(box((ww * .98, .10, .09), (x, ys + .03, zt * .795), M['trim'], .01)); F.append(box((ww * .98, .10, .09), (x, ys + .03, zt * .565), M['trim'], .01)); F.append(box((.05, .09, zt * .2), (x, ys + .05, zt * .68), M['trim'], 0))
    for i in range(nw + 1): F.append(box((.09, .12, zt * .26), ((i - nw / 2) * ww * 1.04, ys + .04, zt * .68), M['trim'], .01))
    F.append(cyl(B * .115, .10, (0, h.y(0, zt * .95) + .06, zt * .94), M['gold'], (math.pi / 2, 0, 0), 20)); F.append(box((.12, .5, D * 1.0 + .5), (0, h.y(0, -D * .4) + .25, -D * .35), M['wale'], .02))
    ly = h.y(0, zt) + .30; F += [cyl(.035, .7, (0, ly - .1, zt + .3), M['iron'], seg=6), cyl(.15, .34, (0, ly, zt + .78), M['glass'], seg=6, r2=.19), cyl(.21, .16, (0, ly, zt + 1.03), M['gold'], seg=6, r2=.03), cyl(.17, .06, (0, ly, zt + .60), M['gold'], seg=6)]
    # guns with open lids
    gx = []
    for i in range(guns):
        t = lerp(.30 if L < 20 else .20, .80, (i + .5) / guns); r = h.rail(t); base = r - (qd if t < h.step else 0) - (fc if t > .80 and fc else 0); z = base * .50; hb = h.half(t, z); y = h.y(t, z)
        for side in (1, -1):
            F += [box((.10, .62, .52), (side * (hb + .0), y, z), M['char'], 0), cyl(.13, 1.15, (side * (hb + .34), y, z), M['iron'], (0, math.pi / 2 * side, 0), 10, .10), cyl(.155, .10, (side * (hb + .86), y, z), M['iron'], (0, math.pi / 2, 0), 10), box((.05, .62, .5), (side * (hb + .24), y, z + .42), M['port'], .012, (0, side * 1.05, 0))]
        gx.append([round(hb + .95, 2), round(z, 2), round(-y, 2)])
    # deck furniture
    dz = h.deck(.5)
    F += [box((B * .30, L * .10, .22), (0, 0, dz + .14), M['wood'], .03)] + [box((B * .27, .05, .05), (0, -L * .045 + i * L * .018, dz + .27), M['wale'], 0) for i in range(6)]
    if L > 18: F += [box((B * .26, L * .07, .22), (0, -L * .19, h.deck(.69) + .12), M['wood'], .03), cyl(.24, .8, (0, L * .13, h.deck(.37) + .4), M['wood'], seg=10, r2=.17)]
    for x, t in ((B * .30, .42), (-B * .28, .56), (B * .26, .60), (-B * .30, .47)): F.append(cyl(.26, .62, (x, h.y(t, 1), h.deck(t) + .33), M['wood'], seg=9, r2=.23))
    if qd:
        y = h.y(h.step, 1); z0, z1 = h.deck(h.step + .01), h.deck(h.step - .01); F.append(box((B * .80, .10, z1 - z0), (0, y + .06, (z0 + z1) / 2), M['paint'], 0)); F += [box((.62, .05, 1.1), (B * .0, y, z0 + .56), M['wale'], .01)] + [box((.34, .05, .34), (s * B * .24, y, z0 + .75), M['glass'], 0) for s in (1, -1)]
        rz = z1 + .85; F.append(box((B * .82, .10, .09), (0, y + .06, rz), M['trim'], .02)); F += [cyl(.035, .8, ((i - 6) / 6 * B * .39, y + .06, z1 + .42), M['trim'], seg=6) for i in range(13)]; wy = y + 1.5
        F += [cyl(.05, .9, (0, wy, z1 + .45), M['wood'], seg=6)] + [tube('whl', [(math.cos(a) * .42, wy - .12, z1 + 1.0 + math.sin(a) * .42) for a in [k / 12 * 2 * math.pi for k in range(13)]], .035, M['wood'], 5, cap=False)] + [tube('sp', [(math.cos(a) * -.56, wy - .12, z1 + 1.0 - math.sin(a) * .56), (math.cos(a) * .56, wy - .12, z1 + 1.0 + math.sin(a) * .56)], .02, M['wood'], 4) for a in (0, .785, 1.571, 2.356)]
    # bowsprit, figurehead: a golden coin held high
    bz = h.rail(1); by = h.y(1, bz); bs = L * .26; tip = (0, by - bs, bz + bs * .36); F.append(tube('bs', [(0, by + 1.2, bz - .45), tip], .17 * B / 6.4, M['mast'], 8, .07)); F.append(cyl(.46 * B / 6.4, .13, (0, by - .55, bz - .25), M['gold'], (math.pi / 2 - .25, 0, 0), 22)); F.append(cyl(.36 * B / 6.4, .16, (0, by - .56, bz - .25), M['trim'], (math.pi / 2 - .25, 0, 0), 22))
    top = {}
    for n, (t, mh, wd, ns) in enumerate(masts):
        y = h.y(t, 2); z0 = h.deck(t); rk = .02 * (n - .5); F.append(tube('m', [(0, y, z0 - .3), (0, y + mh * rk * .5, z0 + mh * .5), (0, y + mh * rk, z0 + mh)], .19 * B / 6.4, M['mast'], 10, .06)); pz = z0 + mh * .50; F.append(cyl(.62 * B / 6.4, .10, (0, y + mh * rk * .5, pz), M['wood'], seg=12, r2=.7 * B / 6.4)); top[n] = (y, z0, mh, rk)
        # shrouds and ratlines
        for side in (1, -1):
            ft = [h.p(min(.97, t - .052 + .032 * i), 0, side) for i in range(4)]; feet = []
            for i in range(4):
                tt = min(.97, max(.02, t - .075 + .036 * i)); zr = h.rail(tt); feet.append(Vector((side * (h.half(tt, zr) + .10), h.y(tt, zr), zr)))
            hd = Vector((side * .12, y + mh * rk * .5, pz)); F += [tube('sh', [f, hd], .022, M['rope'], 3, cap=False) for f in feet]
            for k in range(1, 10):
                a = feet[0].lerp(hd, k / 10.5); b = feet[-1].lerp(hd, k / 10.5); F.append(tube('rt', [a, b], .012, M['rope'], 3, cap=False))
            hd2 = Vector((side * .06, y + mh * rk, z0 + mh * .97)); F += [tube('s2', [Vector((side * .62 * B / 6.4, y + dy, pz)), hd2], .016, M['rope'], 3, cap=False) for dy in (-.3, .3)]
        if gaff and n == len(masts) - 1: continue
        lv = [(.115, .475, 1.0, .90), (.53, .775, .80, .66), (.80, .965, .58, .46)][:ns]; f = -.24 * B / 6.4
        for q, (a, b, wa, wb) in enumerate(lv):      # yards and square sails; (bottom, top, widths)
            za, zb = z0 + mh * a, z0 + mh * b; yy = y + mh * rk * (a + b) / 2 + f; F.append(tube('yd', [(-wd * wb * .58, yy, zb + .10), (0, yy, zb + .12), (wd * wb * .58, yy, zb + .10)], .085 * B / 6.4, M['mast'], 7)); nx, nz = 10, 8; P, UV = [], []
            for i in range(nz + 1):
                v = i / nz; w = lerp(wa, wb, v) * wd * .53; row = []; ur = []
                for j in range(nx + 1):
                    u = j / nx * 2 - 1; be = (1 - u * u) * math.sin(math.pi * min(1, .06 + v * .94)) ** .75 * wd * .20 + (1 - v) * .05 * wd; foot = (1 - v) ** 3 * (1 - u * u) * .07 * wd; row.append((u * w, yy - be, lerp(za, zb, v) + foot)); ur.append((j / nx, v + q * 2))
                P.append(row); UV.append(ur)
            S.append(grid('sail', P, UV, [M['sail']])); F += [tube('br', [(s * wd * wb * .56, yy, zb + .1), (s * B * .40, y + L * .16, h.rail(max(.05, t - .16)))], .012, M['rope'], 3, cap=False) for s in (1, -1)]
    # fore-and-aft sails: jibs, and the driver on the last mast
    fy, fz, fm, frk = top[0]; hd = Vector((0, fy + fm * frk, fz + fm * .93)); md = Vector((0, fy + fm * frk * .5, fz + fm * .52)); tipv = Vector(tip); root = Vector((0, by - .2, bz + .1))
    F += [tube('st', [tipv, hd], .016, M['rope'], 3, cap=False), tube('st', [root.lerp(tipv, .55), md], .018, M['rope'], 3, cap=False)]
    for a, b, k0, k1, c in ((tipv, hd, .03, .80, Vector((.10 * B, fy - .5, fz + fm * .14))), (root.lerp(tipv, .5), md, .04, .92, Vector((-.08 * B, fy + .1, fz + fm * .10)))):
        nx = 7; P, UV = [], []
        for i in range(nx + 1):
            v = i / nx; e = a.lerp(b, lerp(k0, k1, v)); l = c.lerp(a.lerp(b, k1), v); row, ur = [], []
            for j in range(6):
                u = j / 5; p = e.lerp(l, u); p.x += math.sin(math.pi * u) * (1 - v) * .09 * (l - e).length + .02; row.append(tuple(p)); ur.append((u, v + 6))
            P.append(row); UV.append(ur)
        S.append(grid('jib', P, UV, [M['sail']]))
    my, mz, mm, mrk = top[len(masts) - 1]; g0 = Vector((0, my + .22, mz + mm * (.60 if gaff else .46))); bl = (L * (.52 if gaff else .27)); g1 = g0 + Vector((0, bl * .72, mm * .20)); b0 = Vector((0, my + .22, mz + 2.1 + qd * (0 if gaff else 0))); b1 = b0 + Vector((0, bl, .55)); F += [tube('gf', [g0, g1], .07 * B / 6.4, M['mast'], 6), tube('bm', [b0, b1], .09 * B / 6.4, M['mast'], 6)]; P, UV = [], []
    for i in range(8):
        v = i / 7; e, l = b0.lerp(g0, v), b1.lerp(g1, v); row, ur = [], []
        for j in range(8):
            u = j / 7; p = e.lerp(l, .02 + u * .94); p.x += math.sin(math.pi * u) * (.5 + .5 * math.sin(math.pi * v)) * .075 * (l - e).length; p.z += .08 * (1 - v); row.append(tuple(p)); ur.append((u, v + 8))
        P.append(row); UV.append(ur)
    S.append(grid('drv', P, UV, [M['sail']]))
    # pennant on the main mast
    m = 0 if len(masts) == 1 else 1; ty, tz, tm, trk = top[min(m, len(masts) - 1)]; P = [[(0.02 * i, ty + tm * trk + .05 + i * .34, tz + tm + .05 + s * (.42 - i * .035)) for s in (0, 1)] for i in range(9)]; S.append(grid('flag', P, [[(i / 8, 10 + s) for s in (0, 1)] for i in range(9)], [M['flag']]))
    return hull, F, S, dict(L=L, B=B, H=round(h.rail(.5), 2), guns=gx, bow=[0, round(bz, 2), round(-by, 2)], lamp=[0, round(zt + .78, 2), round(-ly, 2)], mast=round(masts[min(1, len(masts) - 1)][1], 1))


def rings_y(st, mat, n=16):
    """st = [(y, z, rx, rz_up, rz_down)] along the body"""
    P = [[(math.cos(a) * rx, y, z + (math.sin(a) * (ru if math.sin(a) > 0 else rd))) for a in [k / n * 2 * math.pi for k in range(n)]] for y, z, rx, ru, rd in st]; o = orient(grid('body', P, [[(0, 0)] * n for _ in P], [mat], loop=True), lambda c: (c.x, 0, c.z)); K.mods(o, ('SUBSURF', dict(levels=1, render_levels=1))); return o


def fin(pts, mat, th=.12):
    """a flat fin through outline points, thicker in the middle"""
    c = sum((Vector(p) for p in pts), Vector()) / len(pts); n = (Vector(pts[1]) - Vector(pts[0])).cross(Vector(pts[-1]) - Vector(pts[0])).normalized(); bm = bmesh.new(); e = [bm.verts.new(p) for p in pts]; a, b = bm.verts.new(c + n * th), bm.verts.new(c - n * th)
    for i in range(len(e)): bm.faces.new((e[i], e[(i + 1) % len(e)], a)).smooth = True; bm.faces.new((e[(i + 1) % len(e)], e[i], b)).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('fin'); bm.to_mesh(me); bm.free(); me.materials.append(mat); o = K.link(me); K.mods(o, ('SUBSURF', dict(levels=1, render_levels=1))); return o


def build():
    K.reset(); M = {n: K.mat(n) for n in 'hull paint bott inner deck trim wale gold wood iron char port mast rope glass sail flag whale stone white red'.split()}; pk = []
    fleet = dict(sloop=dict(L=15, B=4.7, D=1.5, H=1.9, qd=.55, guns=3, masts=[(.56, 12.5, 6.4, 2)], gaff=True), brig=dict(L=24, B=6.6, D=2.2, H=2.6, qd=1.0, guns=6, masts=[(.70, 16.5, 8.8, 3), (.40, 18.5, 9.6, 3)]), flag=dict(L=36, B=9.6, D=3.1, H=3.7, qd=1.9, fc=1.0, guns=9, masts=[(.76, 21, 12.4, 3), (.50, 25, 14.0, 3), (.24, 19, 10.4, 2)]))
    for n, kw in fleet.items():
        hull, F, S, x = ship(M, n, **kw); K.export(pk, n + '_h', hull, uv=True, extra=x)
        body = [K.evaluate(o) for o in hull]; K.export(pk, n + '_f', F, ao=dict(dist=1.4, rays=20, others=body)); K.export(pk, n + '_s', S, uv=True)
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    # the whale
    b = rings_y([(-7.4, .10, .30, .22, .20), (-7.0, .06, .95, .55, .62), (-6.0, .0, 1.45, .92, 1.10), (-4.4, .0, 1.78, 1.25, 1.52), (-2.4, .02, 1.86, 1.42, 1.62), (0, .10, 1.62, 1.36, 1.36), (2.4, .20, 1.16, 1.06, .96), (4.6, .30, .66, .68, .58), (6.2, .36, .34, .42, .34), (7.2, .38, .20, .22, .18)], M['whale'])
    P = [b, fin([(-.05, 6.7, .38), (-1.2, 6.9, .46), (-2.5, 7.9, .62), (-2.65, 8.5, .66), (-1.6, 8.0, .50), (-.6, 7.75, .42), (0, 7.95, .38), (.6, 7.75, .42), (1.6, 8.0, .50), (2.65, 8.5, .66), (2.5, 7.9, .62), (1.2, 6.9, .46), (.05, 6.7, .38)], M['whale'], .13), fin([(0, 1.6, 1.35), (0, 2.5, 1.95), (0, 2.75, 1.92), (0, 2.9, 1.15)], M['whale'], .10)] + [fin([(s * 1.5, -4.1, -.7), (s * 2.7, -3.9, -1.15), (s * 4.3, -2.6, -1.7), (s * 5.0, -1.5, -1.95), (s * 4.7, -1.35, -1.9), (s * 3.3, -2.3, -1.5), (s * 1.5, -2.9, -.8)], M['whale'], .15) for s in (1, -1)]
    K.export(pk, 'whale', P, ao=dict(dist=1.5, rays=20))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    # chest with its lid open, barrel, lighthouse
    w, d, hh = 1.7, 1.05, .72; P = [box((w, d, hh), (0, 0, hh / 2), M['wood'], .03)] + [box((.12, d + .06, hh + .05), (x, 0, hh / 2), M['gold'], .015) for x in (-.62, .62)] + [box((w + .06, d + .06, .09), (0, 0, hh - .04), M['gold'], .015), box((.26, .08, .3), (0, -d / 2 - .02, hh - .12), M['gold'], .02)]; lid = []
    n = 8; Q = [[(x, d / 2 + .12 + math.sin(a) * .50 * .8 + .02, hh + .52 - math.cos(a) * .52) for a in [k / n * math.pi for k in range(n + 1)]] for x in (-w / 2, w / 2)]; l = grid('lid', Q, [[(0, 0)] * (n + 1)] * 2, [M['wood']]); K.mods(l, ('SOLIDIFY', dict(thickness=.07, offset=0))); P.append(l)
    for x in (-.62, .62):
        Q = [[(x + e, d / 2 + .12 + math.sin(a) * .55 * .8 + .02, hh + .52 - math.cos(a) * .565) for a in [k / n * math.pi for k in range(n + 1)]] for e in (-.06, .06)]; l = grid('lb', Q, [[(0, 0)] * (n + 1)] * 2, [M['gold']]); K.mods(l, ('SOLIDIFY', dict(thickness=.03, offset=0))); P.append(l)
    for i in range(46):
        a = R.random() * 6.28; q = R.random() ** .5; P.append(cyl(.15, .035, (math.cos(a) * q * .74, math.sin(a) * q * .40, hh + .02 + (1 - q) * .22 + R.random() * .03), M['gold'], (R.uniform(-.6, .6), R.uniform(-.6, .6), 0), 12))
    K.export(pk, 'chest', P, ao=dict(dist=.5, rays=20))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    st = [(-.62, .40), (-.55, .43), (-.2, .52), (0, .54), (.2, .52), (.55, .43), (.62, .40)]; P = [grid('br', [[(math.cos(a) * r, math.sin(a) * r, z) for a in [k / 16 * 6.2832 for k in range(16)]] for z, r in st], [[(0, 0)] * 16 for _ in st], [M['wood']], loop=True)] + [cyl(r + .012, .07, (0, 0, z), M['red'], seg=16) for z, r in ((-.45, .465), (.45, .465), (-.18, .53), (.18, .53))] + [cyl(.40, .02, (0, 0, z), M['wood'], seg=16) for z in (.60, -.60)]
    orient(P[0], lambda c: (c.x, c.y, 0)); K.export(pk, 'barrel', P, ao=dict(dist=.4, rays=20))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    P = [cyl(2.6, 2.2, (0, 0, 1.1), M['stone'], seg=20, r2=2.45)] + [cyl(lerp(2.15, 1.45, i / 5), 3.0, (0, 0, 3.7 + i * 3), M['red' if i % 2 else 'white'], seg=20, r2=lerp(2.15, 1.45, (i + 1) / 5)) for i in range(5)] + [cyl(2.1, .3, (0, 0, 17.35), M['iron'], seg=20), cyl(1.05, 1.9, (0, 0, 18.4), M['glass'], seg=10), cyl(1.5, 1.2, (0, 0, 19.9), M['red'], seg=16, r2=.1)] + [cyl(.05, 1.0, (math.cos(a) * 1.95, math.sin(a) * 1.95, 17.9), M['iron'], seg=5) for a in [k / 10 * 6.2832 for k in range(10)]] + [tube('rl', [(math.cos(a) * 1.95, math.sin(a) * 1.95, 18.4) for a in [k / 20 * 6.2832 for k in range(21)]], .05, M['iron'], 5, cap=False)] + [box((3.6, 2.8, 2.6), (3.4, .4, 1.3), M['white'], .05), box((4.0, 2.0, .2), (3.4, -.45, 2.95), M['red'], .02, (.62, 0, 0)), box((4.0, 2.0, .2), (3.4, 1.25, 2.95), M['red'], .02, (-.62, 0, 0)), box((.7, .06, .8), (3.0, -1.02, 1.5), M['glass'], 0), box((.7, .06, .8), (4.3, -1.02, 1.5), M['glass'], 0)]
    K.export(pk, 'light', P, ao=dict(dist=2, rays=20))
    K.write(pk, sys.argv[1], 'Sea of Liquidity: ships, whale, chest, barrel, lighthouse')


build()
