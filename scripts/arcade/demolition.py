"""entekhab.net · Bitcoin Arcade — Controlled Collapse: concrete, façades, water tower, the vault, charges, the yard.
Author: Omid Dabbaghchi Mokri. Run: python3 demolition.py <out.js>
Every breakable part is centred on its body's origin; sizes match games/tower/phys.js."""
import math, random, sys
import bpy
import bmesh
from mathutils import Vector, noise
import pack as K
from parts import box, clear, cyl, grid, lerp, orient, tube

R = random.Random(5); PI = math.pi; M = {}
COL, FH, TILE, PITCH = .56, 3.0, .30, 3.3


def ring(r, w, h, loc, mat, n=24, rot=(0, 0, 0)):
    P = [[((r + dx) * math.cos(a), (r + dx) * math.sin(a), z) for dx, z in ((0, -h / 2), (0, h / 2), (-w, h / 2), (-w, -h / 2))] for a in [k / n * 2 * PI for k in range(n)]]; P.append(P[0]); o = grid('ring', P, [[(0, 0)] * 4 for _ in P], [mat], loop=True, smooth=False)
    orient(o, lambda c: Vector((c.x, c.y, 0)).normalized() * (Vector((c.x, c.y, 0)).length - (r - w / 2)) * 3 + Vector((0, 0, c.z))); o.location = loc; o.rotation_euler = rot; return o


def lathe(st, mat, loc=(0, 0, 0), n=24, rot=(0, 0, 0), deg=35):
    P = [[(math.cos(a) * r, math.sin(a) * r, z) for a in [k / n * 2 * PI for k in range(n)]] for r, z in st]; o = grid('lathe', P, [[(0, 0)] * n for _ in P], [mat], loop=True); mid = sum(z for _, z in st) / len(st); orient(o, lambda c: Vector((c.x, c.y, (c.z - mid) * .6))); K.shade_auto(o, deg); o.location = loc; o.rotation_euler = rot; return o


def rough(o, amt, scale, axis=None, lo=None):
    """broken concrete: push vertices about; axis/lo limits it to one end"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=3, use_grid_fill=True)
    for v in bm.verts:
        k = 1 if axis is None else max(0, min(1, (v.co[axis] * (1 if lo > 0 else -1) - abs(lo) + .22) / .22))
        n = noise.noise_vector(v.co * scale + Vector((o.location.x, 3, 7))); v.co += n * amt * k
    bm.to_mesh(me); bm.free(); K.shade_auto(o, 28); return o


def sub(o, n=4):
    """more vertices, so the baked light has somewhere to sit (a plain box only has corners)"""
    for m in list(o.modifiers): o.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n, use_grid_fill=True); bm.to_mesh(o.data); bm.free(); return o


def rebar(x, y, z, l, up=1, bend=.10):
    return tube('rb', [(x, y, z), (x + R.uniform(-.3, .3) * bend, y + R.uniform(-.3, .3) * bend, z + up * l * .5), (x + R.uniform(-1, 1) * bend, y + R.uniform(-1, 1) * bend, z + up * l)], .016, M['rust'], 5)


def concrete():
    h = FH - TILE; C = [sub(box((COL, COL, h), (0, 0, 0), M['conc'], 0), 5), box((COL + .10, COL + .10, .16), (0, 0, h / 2 - .10), M['conc'], .02), box((COL + .05, COL + .05, .20), (0, 0, -h / 2 + .10), M['conc2'], .02)] + [box((COL + .006, COL + .006, .012), (0, 0, z), M['dark'], 0) for z in (-.45, .35)]
    k = h / 2; Hf = [rough(box((COL, COL, k), (0, 0, 0), M['conc'], 0), .09, 4.2, 2, k / 2)] + [rebar(x, y, k / 2 - .08, .42) for x in (-.17, .17) for y in (-.17, .17)]
    T = [sub(box((PITCH - .02, PITCH - .02, TILE * .62), (0, 0, TILE * .19), M['conc'], 0), 5), box((PITCH - .10, PITCH - .10, .012), (0, 0, TILE / 2 + .003), M['floor'], 0)] + [box((PITCH - .03, .30, .20), (0, s * (PITCH / 2 - .17), -.05), M['conc2'], .02) for s in (1, -1)] + [box((.30, PITCH - .62, .20), (s * (PITCH / 2 - .17), 0, -.05), M['conc2'], .02) for s in (1, -1)] + [box((.12, PITCH - .62, .15), (x, 0, -.06), M['conc2'], .015) for x in (-.62, 0, .62)]
    q = PITCH / 2; Q = [rough(box((q - .03, q - .03, TILE * .9), (0, 0, 0), M['conc'], 0), .10, 2.6), box((q * .7, q * .7, .014), (0, 0, TILE * .45 + .03), M['floor'], 0, (R.uniform(-.02, .02), 0, 0))] + [tube('rb', [(s * q * .46, y, R.uniform(-.05, .05)), (s * (q * .46 + .30), y + R.uniform(-.08, .08), R.uniform(-.10, .10))], .015, M['rust'], 5) for s in (1, -1) for y in (-.5, -.1, .34)]
    H = [rough(box((.42, .38, .34), (0, 0, 0), M['conc'], 0), .10, 5)] + [tube('rb', [(.05, .1, 0), (.18, .28, .16)], .012, M['rust'], 4)]
    return C, Hf, T, Q, H


def facade():
    w, h = 2.70, 2.5; fr = lambda x, z, sx, sz, d=.12, m='frame': box((sx, d, sz), (x, 0, z), M[m], .012)
    G = [fr(0, -h / 2 + .05, w, .10), fr(0, h / 2 - .05, w, .10), fr(-w / 2 + .05, 0, .10, h), fr(w / 2 - .05, 0, .10, h), fr(0, 0, .07, h), fr(0, -.42, w, .07)] + [fr(x, -.42 - .39, w / 2 - .14, .66, .05, 'panel') for x in (-w / 4, w / 4)]
    for i, x in enumerate((-w / 4, w / 4)): G.append(box((w / 2 - .14, .02, 1.50), (x, 0, .40), M['pane'], 0))
    G += [box((.03, .05, .16), (-.10, -.08, .3), M['steel'], .005), fr(0, -h / 2 + .13, w - .1, .04, .22, 'steel')]
    B = [box((w, .22, .86), (0, 0, -h / 2 + .43), M['brick'], .012), box((w, .22, .36), (0, 0, h / 2 - .18), M['brick'], .012), box((.66, .22, 1.28), (-w / 2 + .33, 0, .25), M['brick'], .012), box((.66, .22, 1.28), (w / 2 - .33, 0, .25), M['brick'], .012), box((1.56, .30, .09), (0, -.03, -h / 2 + .90), M['conc2'], .012), box((1.70, .25, .15), (0, -.005, h / 2 - .43), M['conc2'], .012)]
    B += [box((.06, .08, 1.26), (x, .02, .25), M['frame2'], .008) for x in (-.66, 0, .66)] + [box((1.36, .08, .06), (0, .02, z), M['frame2'], .008) for z in (-.33, .52, .84)] + [box((.60, .015, 1.14), (x, .03, .25), M['pane'], 0) for x in (-.33, .33)]
    return G, B


def bridge():
    P = [sub(box((1.1, 1.5, 5.4), (0, 0, 0), M['conc'], 0), 6), box((1.35, 2.5, .55), (0, 0, 2.7 - .28), M['conc2'], .05), box((1.5, 1.9, .5), (0, 0, -2.7 + .25), M['conc2'], .05)] + [box((1.11, 1.51, .02), (0, 0, z), M['dark'], 0) for z in (-1.2, .1, 1.4)]
    D = [sub(box((3.28, 4.98, .30), (0, 0, .125), M['conc'], 0), 5), box((3.28, 4.2, .012), (0, 0, .281), M['asph'], 0), box((1.5, .12, .006), (0, 0, .291), M['white'], 0)] + [box((3.28, .34, .42), (0, y, -.10), M['steel2'], .02) for y in (-1.6, 0, 1.6)] + [box((3.28, .36, .16), (0, s * 2.28, .34), M['conc2'], .02) for s in (1, -1)]
    Rl = [box((3.2, .10, .12), (0, 0, .39), M['yellow'], .02), box((3.2, .07, .09), (0, 0, .02), M['yellow'], .015)] + [box((.10, .12, .9), (x, 0, 0), M['steel2'], .015) for x in (-1.5, -.5, .5, 1.5)]
    return P, D, Rl


def tower():
    h = 4.1; q = .19; L = [box((.09, .09, h), (x * q, y * q, 0), M['steel2'], .01) for x in (1, -1) for y in (1, -1)] + [box((.46, .46, .06), (0, 0, s * (h / 2 - .03)), M['steel2'], .008) for s in (1, -1)]; n = 7
    for i in range(n):
        a, b = -h / 2 + h * i / n, -h / 2 + h * (i + 1) / n
        for s in (1, -1): L += [tube('d', [(-q, s * q, a if i % 2 else b), (q, s * q, b if i % 2 else a)], .022, M['steel2'], 4), tube('d', [(s * q, -q, a if i % 2 else b), (s * q, q, b if i % 2 else a)], .022, M['steel2'], 4)]
    G = [box((4.5, 4.5, .06), (0, 0, .13), M['grate'], .01)] + [box((4.5, .22, .30), (0, s * 2.14, 0), M['steel2'], .015) for s in (1, -1)] + [box((.22, 4.1, .30), (s * 2.14, 0, 0), M['steel2'], .015) for s in (1, -1)] + [box((.14, 4.1, .22), (x, 0, 0), M['steel2'], .01) for x in (-.8, .8)]
    H = 3.0; r = 2.28; Tk = [lathe([(r - .10, -H / 2), (r, -H / 2 + .10), (r, -H / 2 + .5), (r, -.5), (r, .1), (r, .6), (r, H / 2 - .5), (r, H / 2 - .10), (r - .10, H / 2), (.0, H / 2 + .02)], M['tank'], n=32), lathe([(0, -H / 2), (r - .1, -H / 2)], M['steel2'], n=32)] + [ring(r + .035, .05, .10, (0, 0, z), M['steel2'], 32) for z in (-1.1, -.35, .4, 1.15)] + [box((.05, .05, H), (math.cos(a) * (r + .10), math.sin(a) * (r + .10), 0), M['steel2'], 0) for a in (.95, 1.13)] + [box((.05, .42, .03), (math.cos(1.04) * (r + .10), math.sin(1.04) * (r + .10), z), M['steel2'], 0, (0, 0, 1.04)) for z in [-1.4 + i * .3 for i in range(10)]] + [box((.03, 1.9, .9), (0, -r - .03, .02), M['white'], 0, (0, 0, PI / 2))]
    return L, G, Tk


def vault():
    s = 1.7; P = [box((s, s, s), (0, 0, 0), M['safe'], .09, seg=3)] + [box((.15, s + .05, s + .05), (x, 0, 0), M['gold'], .03) for x in (-.62, .62)] + [box((s + .05, s + .05, .13), (0, 0, z), M['gold'], .03) for z in (-.70, .70)]
    y = -s / 2; P += [cyl(.56, .12, (0, y - .04, 0), M['steel'], (PI / 2, 0, 0), 36), ring(.60, .09, .16, (0, y - .04, 0), M['gold'], 36, (PI / 2, 0, 0)), cyl(.44, .05, (0, y - .11, 0), M['safe'], (PI / 2, 0, 0), 32)] + [cyl(.045, .05, (math.cos(a) * .50, y - .11, math.sin(a) * .50), M['steel'], (PI / 2, 0, 0), 10) for a in [k * PI / 4 for k in range(8)]]
    P += [ring(.30, .045, .05, (0, y - .24, 0), M['steel'], 24, (PI / 2, 0, 0)), cyl(.07, .22, (0, y - .16, 0), M['steel'], (PI / 2, 0, 0), 12)] + [tube('sp', [(0, y - .24, 0), (math.cos(a) * .29, y - .24, math.sin(a) * .29)], .022, M['steel'], 6) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)]
    for f in (1, 2, 3):      # the coin on the other three sides
        a = f * PI / 2; c, q = math.cos(a), math.sin(a); P += [cyl(.42, .05, (q * (s / 2 + .02), -c * (s / 2 + .02), 0), M['gold'], (PI / 2, 0, a), 32), ring(.46, .05, .09, (q * (s / 2 + .02), -c * (s / 2 + .02), 0), M['gold'], 32, (PI / 2, 0, a))]
        g = lambda x, z, w, hh: box((w, .03, hh), (c * x + q * (s / 2 + .055), q * x - c * (s / 2 + .055), z), M['safe'], .006, (0, 0, a)); P += [g(-.09, 0, .07, .40), g(.02, .17, .22, .065), g(.03, 0, .24, .065), g(.02, -.17, .22, .065), g(.14, .09, .065, .15), g(.155, -.085, .065, .16), g(-.03, .24, .045, .09), g(.07, .24, .045, .09), g(-.03, -.24, .045, .09), g(.07, -.24, .045, .09)]
    P += [tube('eye', [(x, 0, s / 2), (x, 0, s / 2 + .20), (x + .16, 0, s / 2 + .28), (x + .32, 0, s / 2 + .20), (x + .32, 0, s / 2)], .035, M['steel'], 7) for x in (-.55, .23)]
    return P


def charge():
    """a belt of charges, to be strapped round a column (.62 across)"""
    P = []; b = .33
    for i in range(4):
        a = i * PI / 2; c, s = math.cos(a), math.sin(a); f = lambda x, y, z: (c * x - s * y, s * x + c * y, z)
        for x in (-.17, 0, .17): P.append(cyl(.062, .42, f(x, -b - .05, 0), M['tnt'], seg=10))
        P += [box((.56, .025, .05), f(0, -b - .115, z), M['black'], .004, (0, 0, a)) for z in (-.11, .11)] + [box((.16, .05, .13), f(0, -b - .13, 0), M['black'], .012, (0, 0, a)), box((.05, .02, .05), f(.03, -b - .16, .02), M['led'], .004, (0, 0, a)), tube('wr', [f(-.05, -b - .15, .05), f(-.12, -b - .18, .16), f(-.17, -b - .05, .22)], .010, M['yellow'], 5)]
    return P


def yard():
    """a house worth keeping, an excavator, a barrier, a cone, a floodlight mast"""
    H = [sub(box((6, 7, 3.0), (0, 0, 1.5), M['plaster'], 0), 7), box((6.12, 7.12, .30), (0, 0, .15), M['conc2'], .02)]; e = .55; P = [[(x, -3.5 - e, 2.86), (x, 0, 4.75), (x, 3.5 + e, 2.86)] for x in (-3 - e, 3 + e)]; r = grid('rf', P, [[(0, 0)] * 3] * 2, [M['roof']], smooth=False); orient(r, lambda c: (0, 0, 1)); K.mods(r, ('SOLIDIFY', dict(thickness=.16, offset=-1))); H.append(r); tri = grid('gb', [[(x, -3.5, 3.0), (x, 0, 4.72)] for x in (-2.98, 2.98)], [[(0, 0)] * 2] * 2, [M['plaster']]); bpy.data.objects.remove(tri)
    for x in (-3.0, 3.0):
        me = bpy.data.meshes.new('gable'); me.from_pydata([(x, -3.5, 3.0), (x, 3.5, 3.0), (x, 0, 4.70)], [], [(0, 1, 2)] if x > 0 else [(0, 2, 1)]); me.materials.append(M['plaster']); H.append(K.link(me))
    H += [box((6.2 + 2 * e, .07, .10), (0, -3.5 - e + .35 * i, 2.98 + .19 * i), M['roof2'], .01, (.50, 0, 0)) for i in range(11)] + [box((6.2 + 2 * e, .07, .10), (0, 3.5 + e - .35 * i, 2.98 + .19 * i), M['roof2'], .01, (-.50, 0, 0)) for i in range(11)] + [box((.7, .7, 1.5), (1.6, 1.3, 4.5), M['brick'], .02), box((.85, .85, .12), (1.6, 1.3, 5.25), M['conc2'], .02)]
    for sx in (1, -1):
        for y in (-2.1, 0, 2.1): H += [box((.10, 1.1, 1.3), (sx * 3.02, y, 1.75), M['frame2'], .01), box((.04, .92, 1.12), (sx * 3.07, y, 1.75), M['lit'], 0), box((.07, .05, 1.12), (sx * 3.09, y, 1.75), M['frame2'], 0), box((.07, .92, .05), (sx * 3.09, y, 1.75), M['frame2'], 0), box((.24, 1.3, .08), (sx * 3.10, y, 1.06), M['conc2'], .01)]
    for sy in (1, -1): H += [box((1.05, .10, 2.1), (-1.2, sy * 3.52, 1.2), M['door'], .02)] + [q for x in (.6, 2.1) for q in (box((1.0, .10, 1.2), (x, sy * 3.52, 1.8), M['frame2'], .01), box((.84, .04, 1.04), (x, sy * 3.57, 1.8), M['lit'], 0), box((.05, .07, 1.04), (x, sy * 3.59, 1.8), M['frame2'], 0))]
    E = []
    for s in (1, -1):
        pr = [(-1.7, .45), (-1.45, .10), (1.45, .10), (1.75, .45), (1.45, .85), (-1.45, .85)]; me = bpy.data.meshes.new('tr'); n = len(pr); V = [(s * 1.25 + dx, y, z) for dx in (-.28, .28) for y, z in pr]; F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(M['black']); o = K.link(me); K.mods(o, ('BEVEL', dict(width=.06, segments=2))); E.append(o); E += [cyl(.27, .60, (s * 1.25, y, .47), M['steel2'], (0, PI / 2, 0), 14) for y in (-1.25, -.42, .42, 1.25)] + [box((.60, .10, .05), (s * 1.25, -1.35 + i * .245, .87), M['steel2'], .01) for i in range(12)]
    E += [cyl(.75, .25, (0, 0, .98), M['steel2'], seg=20), box((2.3, 3.0, .95), (0, .45, 1.58), M['yellow'], .10, seg=2), box((2.1, .9, .7), (0, 1.75, 1.75), M['black'], .10, seg=2), box((.95, 1.35, 1.25), (-.62, -.52, 2.55), M['yellow'], .06, seg=2), box((.80, .03, .95), (-.62, -1.20, 2.62), M['pane2'], 0), box((.03, 1.0, .85), (-1.10, -.52, 2.66), M['pane2'], 0), box((.03, 1.0, .85), (-.14, -.52, 2.66), M['pane2'], 0), cyl(.06, .7, (.7, 1.2, 2.35), M['black'], seg=8)]
    B0, B1, B2, B3 = Vector((.35, -.9, 1.7)), Vector((.35, -3.0, 4.6)), Vector((.35, -5.6, 4.0)), Vector((.35, -6.3, 1.5))
    def arm(a, b, w, t0, t1, m):
        d = (b - a); l = d.length; o = box((w, l, (t0 + t1) / 2), (a + b) / 2, M[m], .05, (math.atan2(d.z, abs(d.y)) * -1 if d.y < 0 else math.atan2(d.z, d.y), 0, 0), seg=1); return o
    E += [arm(B0, B1, .42, .5, .5, 'yellow'), arm(B1, B2, .36, .42, .3, 'yellow'), arm(B2, B3, .28, .3, .26, 'yellow')] + [cyl(.17, .56, tuple(p), M['steel2'], (0, PI / 2, 0), 14) for p in (B1, B2, B3)] + [tube('hy', [(.35, -1.3, 1.5), (.35, -2.6, 3.4)], .08, M['steel'], 8), tube('hy', [(.35, -2.9, 5.0), (.35, -4.9, 4.75)], .07, M['steel'], 8), tube('hy', [(.35, -5.3, 3.8), (.35, -6.4, 2.2)], .06, M['steel'], 8)]
    n = 7; Q = [[(x, -6.3 + math.cos(a) * .62 - .1, 1.0 + math.sin(a) * .62) for a in [-.2 - k / n * 3.0 for k in range(n + 1)]] for x in (-.35, 1.05)]; bk = grid('bk', Q, [[(0, 0)] * (n + 1)] * 2, [M['steel2']]); K.mods(bk, ('SOLIDIFY', dict(thickness=.07, offset=0))); E.append(bk); E += [box((.06, 1.1, .9), (x, -6.4, .85), M['steel2'], .1) for x in (-.35, 1.05)] + [box((.09, .28, .07), (-.25 + i * .30, -7.02, .92), M['steel'], .01, (.3, 0, 0)) for i in range(5)]
    st = [(-.34, 0), (-.34, .16), (-.16, .32), (-.10, .92), (.10, .92), (.16, .32), (.34, .16), (.34, 0)]; o = grid('bar', [[(x, y, z) for y, z in st] for x in (-1.45, 1.45)], [[(0, 0)] * 8] * 2, [M['conc']], smooth=False); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=bm.edges); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); K.mods(o, ('BEVEL', dict(width=.03, segments=1)))
    J = [o] + [box((.42, .03, .17), (x, s * -.12, .74), M['redw' if i % 2 else 'white'], 0, (s * .10, 0, 0)) for s in (1, -1) for i, x in enumerate((-1.05, -.63, -.21, .21, .63, 1.05))]
    C = [box((.46, .46, .05), (0, 0, .025), M['black'], .01), lathe([(.17, .05), (.035, .72)], M['orange'], n=14), lathe([(.128, .27), (.094, .43)], M['white'], n=14), lathe([(.075, .52), (.056, .61)], M['white'], n=14)]
    L = [cyl(.09, 7.5, (0, 0, 3.75), M['steel2'], seg=8, r2=.06), box((1.7, .12, .12), (0, 0, 7.4), M['steel2'], .02), box((.8, .8, .4), (0, 0, .2), M['conc'], .04)] + [box((.5, .24, .38), (x, -.14, 7.4), M['black'], .03, (.5, 0, 0)) for x in (-.55, .55)] + [box((.42, .02, .30), (x, -.26, 7.33), M['lit'], 0, (.5, 0, 0)) for x in (-.55, .55)]
    return H, E, J, C, L


def build():
    K.reset()
    for n in 'conc conc2 floor rust dark frame frame2 panel pane pane2 brick steel steel2 white yellow asph grate tank safe gold tnt black led plaster roof roof2 lit door redw orange'.split(): M[n] = K.mat(n)
    pk = []; ex = lambda n, o, d=.5, r=18, **k: K.export(pk, n, o, ao=dict(dist=d, rays=r, **k))
    for n, o in zip(('col', 'half', 'tile', 'quart', 'chunk'), concrete()): ex(n, o, .5)
    clear()
    for n, o in zip(('glass', 'brick'), facade()): ex(n, o, .4)
    clear()
    for n, o in zip(('pier', 'deck', 'rail'), bridge()): ex(n, o, .8)
    clear()
    for n, o in zip(('leg', 'ring', 'tank'), tower()): ex(n, o, .4, 12)
    clear(); ex('vault', vault(), .3, 24); clear(); ex('charge', charge(), .15); clear()
    for n, o in zip(('house', 'digger', 'barrier', 'cone', 'mast'), yard()): ex(n, o, .8, ground=0)
    clear(); K.write(pk, sys.argv[1], 'Controlled Collapse: concrete, façades, bridge, water tower, vault, charge, yard')


build()
