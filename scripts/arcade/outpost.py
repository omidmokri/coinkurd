"""entekhab.net · Bitcoin Arcade — Node Guardian: the pulse rifle, drones, the 51% machine, node tower, mining container, mast, barrier, lamp.
Author: Omid Dabbaghchi Mokri. Run: python3 outpost.py <out.js>
Everything faces −y here (+z in the game)."""
import math, random, sys
import bpy
from mathutils import Vector
import pack as K
from parts import box, clear, cyl, grid, lerp, orient, tube

R = random.Random(21); PI = math.pi
M = {}


def ring(r, w, h, loc, mat, n=24, rot=(0, 0, 0), bev=.0):
    """a flat hoop: outer radius r, wall w, height h"""
    P = []
    for k in range(n):
        a = k / n * 2 * PI; c, s = math.cos(a), math.sin(a); b = min(w, h) * .25
        P.append([((r + dx) * c, (r + dx) * s, z) for dx, z in ((-b, -h / 2), (0, -h / 2 + b), (0, h / 2 - b), (-b, h / 2), (-w + b, h / 2), (-w, h / 2 - b), (-w, -h / 2 + b), (-w + b, -h / 2))])
    P.append(P[0]); o = grid('ring', P, [[(0, 0)] * 8 for _ in P], [mat], loop=True)
    orient(o, lambda c: Vector((c.x, c.y, 0)).normalized() * (Vector((c.x, c.y, 0)).length - (r - w / 2)) + Vector((0, 0, c.z)))
    K.shade_auto(o, 40); o.location = loc; o.rotation_euler = rot; return o


def lathe(st, mat, loc=(0, 0, 0), n=20, rot=(0, 0, 0), deg=35):
    """st = [(r, z)] turned about z"""
    P = [[(math.cos(a) * r, math.sin(a) * r, z) for a in [k / n * 2 * PI for k in range(n)]] for r, z in st]; o = grid('lathe', P, [[(0, 0)] * n for _ in P], [mat], loop=True); mid = sum(z for _, z in st) / len(st)
    orient(o, lambda c: Vector((c.x, c.y, (c.z - mid) * .6))); K.shade_auto(o, deg); o.location = loc; o.rotation_euler = rot; return o


def rifle():
    """length along −y, sight up; origin at the grip"""
    B = lambda s, l, m, b=.006, r=(0, 0, 0), g=2: box(s, l, M[m], b, r, g); P = []
    P += [B((.052, .34, .078), (0, -.10, .075), 'gun', .014), B((.046, .20, .050), (0, -.30, .082), 'gun', .012), B((.058, .16, .030), (0, -.07, .122), 'plate', .008), B((.050, .10, .10), (0, .115, .062), 'gun', .014), B((.044, .19, .066), (0, .25, .055), 'poly', .014), B((.050, .030, .105), (0, .345, .045), 'poly', .010)]
    P += [B((.036, .052, .13), (0, .035, -.028), 'poly', .012, (-.28, 0, 0)), B((.030, .085, .012), (0, -.035, -.015), 'gun', .004), B((.012, .012, .04), (0, -.075, .005), 'gun', .003), B((.040, .066, .15), (0, -.125, -.025), 'cell', .010, (.12, 0, 0)), B((.0425, .040, .10), (0, -.127, -.030), 'glow', .006, (.12, 0, 0))]
    P += [cyl(.0165, .34, (0, -.50, .086), M['steel'], (PI / 2, 0, 0), 14), cyl(.027, .055, (0, -.675, .086), M['gun'], (PI / 2, 0, 0), 14), cyl(.020, .012, (0, -.705, .086), M['glow'], (PI / 2, 0, 0), 14)] + [ring(.034, .010, .016, (0, -.42 - i * .052, .086), M['glow' if i % 2 else 'plate'], 16, (PI / 2, 0, 0)) for i in range(5)]
    P += [B((.010, .24, .014), (s * .030, -.545, .086), 'gun', .003) for s in (1, -1)] + [B((.014, .24, .010), (0, -.545, .086 + s * .032), 'gun', .003) for s in (1,)] + [B((.004, .20, .012), (s * .0275, -.10, .088), 'glow', 0) for s in (1, -1)] + [B((.055, .010, .070), (0, -.02 - i * .03, .075), 'plate', .003) for i in range(3)]
    P += [B((.022, .30, .012), (0, -.12, .142), 'gun', .002)] + [B((.026, .010, .008), (0, -.25 + i * .022, .150), 'gun', .001) for i in range(13)]
    P += [B((.044, .070, .010), (0, -.05, .160), 'gun', .003), B((.006, .050, .050), (-.021, -.05, .188), 'gun', .002), B((.006, .050, .050), (.021, -.05, .188), 'gun', .002), B((.048, .050, .006), (0, -.05, .214), 'gun', .002), B((.006, .006, .022), (0, -.385, .155), 'gun', .001), B((.004, .004, .004), (0, -.387, .168), 'glow', 0)]
    P += [B((.054, .036, .036), (0, -.21, .040), 'paint', .006), B((.0525, .05, .012), (0, .115, .100), 'paint', .003)]
    return P


def rotor(x, y, z, r, tilt=0):
    return [ring(r, r * .14, r * .34, (x, y, z), M['shell'], 20), cyl(r * .16, r * .34, (x, y, z), M['dark'], seg=10)] + [box((r * 1.9, r * .10, r * .06), (x, y, z - r * .10), M['dark'], 0, (0, 0, a)) for a in (.4, 1.97)] + [ring(r * 1.005, r * .05, r * .05, (x, y, z + r * .10), M['lamp'], 20)]


def scout():
    P = [lathe([(.0, -.30), (.16, -.27), (.27, -.16), (.31, .0), (.27, .13), (.14, .22), (0, .24)], M['shell'], n=18, deg=60), lathe([(.02, -.06), (.17, -.05), (.20, .0), (.17, .05), (.02, .06)], M['dark'], (0, -.23, -.02), 16, (PI / 2, 0, 0)), cyl(.115, .05, (0, -.29, -.02), M['eye'], (PI / 2, 0, 0), 16, .10), box((.07, .40, .09), (0, .05, .24), M['paint'], .02)]
    for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        P.append(tube('arm', [(sx * .20, sy * .14, .04), (sx * .40, sy * .30, .09), (sx * .56, sy * .44, .08)], .035, M['dark'], 7)); P += rotor(sx * .72, sy * .56, .08, .27)
    P += [cyl(.022, .30, (s * .13, -.30, -.22), M['steel'], (PI / 2, 0, 0), 8) for s in (1, -1)] + [cyl(.008, .28, (.05, .18, .36), M['dark'], (.2, 0, 0), 5), box((.03, .03, .03), (.05, .15, .50), M['eye'], 0)]
    return P


def dart():
    P = [lathe([(0, -.85), (.05, -.74), (.13, -.45), (.165, -.05), (.15, .30), (.10, .46), (.085, .47)], M['shell'], n=16, rot=(-PI / 2, 0, 0), deg=60), cyl(.075, .05, (0, .48, 0), M['eye'], (PI / 2, 0, 0), 14), ring(.172, .03, .05, (0, -.10, 0), M['paint'], 18, (PI / 2, 0, 0)), ring(.150, .03, .04, (0, -.40, 0), M['eye'], 18, (PI / 2, 0, 0))]
    for i in range(4):
        a = i * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a); v = [(c * .13, -.05, s * .13), (c * .50, .34, s * .50), (c * .50, .50, s * .50), (c * .11, .42, s * .11)]; o = grid('fin', [[v[0], v[1]], [v[3], v[2]]], [[(0, 0)] * 2] * 2, [M['dark']], smooth=False); K.mods(o, ('SOLIDIFY', dict(thickness=.022, offset=0))); P.append(o)
    return P


def bomber():
    P = [box((1.5, 1.9, .42), (0, 0, 0), M['shell'], .14, seg=2), box((1.1, 1.2, .26), (0, .1, .28), M['dark'], .08, seg=2), box((.9, .5, .30), (0, -.88, -.05), M['dark'], .08, seg=2), box((.62, .06, .10), (0, -1.14, -.03), M['eye'], .015)]
    for s in (1, -1): P += [box((.10, 1.5, .30), (s * .78, 0, .02), M['paint'], .03), box((.06, .5, .06), (s * .60, .62, .44), M['steel'], .01), box((.20, .8, .10), (s * .42, .1, .43), M['plate'], .03)]
    for i in range(6):
        a = PI / 6 + i * PI / 3; x, y = math.cos(a) * 1.62, math.sin(a) * 1.62; P.append(tube('arm', [(math.cos(a) * .7, math.sin(a) * .8, .02), (math.cos(a) * 1.2, math.sin(a) * 1.2, .14), (x, y, .12)], .075, M['dark'], 8)); P += rotor(x, y, .12, .52)
    P += [box((.9, 1.1, .10), (0, .05, -.26), M['dark'], .02)] + [cyl(.11, .62, (x, .05, -.38), M['steel'], (PI / 2, 0, 0), 12, .10) for x in (-.27, 0, .27)] + [cyl(.112, .06, (x, .05, -.38), M['eye'], (PI / 2, 0, 0), 12) for x in (-.27, 0, .27)] + [box((.05, .05, .05), (s * .74, .96, .1), M['eye'], 0) for s in (1, -1)]
    return P


def boss():
    """the 51% machine: core, great hoop; pods are a separate mesh"""
    C = [lathe([(0, -1.9), (.7, -1.72), (1.35, -1.1), (1.65, 0), (1.35, 1.1), (.7, 1.72), (0, 1.9)], M['shell'], n=28, deg=60), ring(1.74, .22, .5, (0, 0, 0), M['dark'], 32), ring(1.80, .10, .10, (0, 0, 0), M['eye'], 32), lathe([(.2, -.10), (.80, -.08), (.95, 0), (.80, .08), (.2, .10)], M['dark'], (0, -1.45, 0), 24, (PI / 2, 0, 0)), cyl(.60, .16, (0, -1.56, 0), M['eye'], (PI / 2, 0, 0), 24, .52), ring(.78, .10, .20, (0, -1.60, 0), M['steel'], 24, (PI / 2, 0, 0))]
    C += [cyl(.36, .7, (0, 0, s * 1.95), M['dark'], seg=14, r2=.22) for s in (1, -1)] + [ring(5.0, .42, .62, (0, 0, 0), M['shell'], 56), ring(5.06, .12, .16, (0, 0, .12), M['eye'], 56), ring(4.62, .10, .30, (0, 0, 0), M['dark'], 56)]
    for i in range(6):
        a = i * PI / 3 + PI / 6; c, s = math.cos(a), math.sin(a); C.append(tube('sp', [(c * 1.6, s * 1.6, 0), (c * 4.7, s * 4.7, 0)], .17, M['dark'], 8)); C.append(box((1.5, .30, .22), (c * 3.0, s * 3.0, .22), M['paint'], .04, (0, 0, a)))
    for i in range(24):
        a = i * PI / 12 + .06; C.append(box((.10, .36, .68), (math.cos(a) * 4.98, math.sin(a) * 4.98, 0), M['plate'], .02, (0, 0, a)))
    D = [box((1.5, 1.7, 1.2), (0, 0, 0), M['shell'], .22, seg=2), box((1.0, .3, .7), (0, -.9, 0), M['dark'], .06), cyl(.26, .3, (0, -1.0, 0), M['eye'], (PI / 2, 0, 0), 16), box((1.62, .9, .22), (0, .1, .45), M['paint'], .05)] + [cyl(.09, 1.5, (s * .55, -1.0, -.42), M['steel'], (PI / 2, 0, 0), 10) for s in (1, -1)] + [ring(.12, .04, .1, (s * .55, -1.72, -.42), M['dark'], 12, (PI / 2, 0, 0)) for s in (1, -1)] + rotor(0, .15, .86, .72)
    return C, D


def node():
    """the tower that holds a node: racks of blinking servers under a caged coin"""
    P = [cyl(2.5, .30, (0, 0, .15), M['conc'], seg=6, r2=2.4), cyl(1.95, .22, (0, 0, .40), M['steel'], seg=6, r2=1.85), lathe([(1.30, .5), (1.36, .62), (1.18, .80), (1.12, 3.2), (1.24, 3.4), (1.30, 3.62), (.9, 3.72)], M['dark'], n=6, deg=20)]
    for i in range(6):
        a = i * PI / 3 + PI / 6; c, s = math.cos(a), math.sin(a); f = lambda r, t, z: (c * r - s * t, s * r + c * t, z)
        P.append(box((.10, .92, 2.3), f(1.03, 0, 2.0), M['gun'], .02, (0, 0, a)))
        for k in range(9): P += [box((.05, .80, .185), f(1.10, 0, 1.03 + k * .243), M['rack'], .010, (0, 0, a)), box((.02, .50, .022), f(1.128, -.10, 1.055 + k * .243), M['led'], 0, (0, 0, a)), box((.02, .035, .035), f(1.128, .27, 1.03 + k * .243), M['led2'], 0, (0, 0, a))]
        b = i * PI / 3; P += [box((.16, .16, 3.1), (math.cos(b) * 1.27, math.sin(b) * 1.27, 2.05), M['plate'], .03, (0, 0, b)), tube('cage', [(math.cos(b) * 1.1, math.sin(b) * 1.1, 3.6), (math.cos(b) * 1.32, math.sin(b) * 1.32, 4.4), (math.cos(b) * 1.18, math.sin(b) * 1.18, 5.5), (math.cos(b) * .55, math.sin(b) * .55, 6.2)], .055, M['paint'], 7), tube('cb', [(math.cos(b) * 1.6, math.sin(b) * 1.6, .52), (math.cos(b) * 2.1, math.sin(b) * 2.1, .40), (math.cos(b) * 2.6, math.sin(b) * 2.6, .06)], .06, M['poly'], 6)]
    P += [ring(1.34, .09, .10, (0, 0, 4.45), M['paint'], 30), ring(1.25, .06, .05, (0, 0, 3.66), M['core'], 30), ring(.60, .12, .14, (0, 0, 6.2), M['steel'], 20), cyl(.03, 1.6, (0, 0, 7.0), M['steel'], seg=6), box((.09, .09, .09), (0, 0, 7.85), M['core'], .02), cyl(.52, .10, (0, 0, 3.78), M['core'], seg=20, r2=.42)]
    return P


def container():
    """a mining container: 6.1 × 2.44 × 2.6, fans on the long side facing −y"""
    P = [box((6.1, 2.44, .16), (0, 0, .16), M['steel'], .02), box((6.1, 2.44, .14), (0, 0, 2.60), M['steel'], .02), box((5.96, 2.30, 2.4), (0, 0, 1.38), M['hull'], .01)]
    for sx in (1, -1):
        for sy in (1, -1): P.append(box((.16, .16, 2.5), (sx * 2.98, sy * 1.15, 1.38), M['steel'], .015))
        P += [box((.05, .09, 2.2), (sx * 3.0, -.95 + i * .19, 1.38), M['hull'], .012) for i in range(11)]
    P += [box((.09, .06, 2.2), (-2.75 + i * .22, 1.17, 1.38), M['hull'], .012) for i in range(26)]
    for i in range(6):
        for k in range(2):
            x, z = -2.35 + i * .94, .92 + k * .98; P += [ring(.42, .05, .16, (x, -1.17, z), M['dark'], 20, (PI / 2, 0, 0)), cyl(.40, .02, (x, -1.14, z), M['black'], (PI / 2, 0, 0), 20), cyl(.09, .10, (x, -1.20, z), M['steel'], (PI / 2, 0, 0), 10)] + [box((.33, .02, .11), (x + math.cos(a) * .22, -1.17, z + math.sin(a) * .22), M['steel'], 0, (.35, -a, 0)) for a in [j * PI * 2 / 5 + i for j in range(5)]]
    P += [box((5.6, .03, .035), (0, -1.165, 1.41), M['led'], 0), box((5.6, .03, .035), (0, -1.165, 2.36), M['led2'], 0)]
    return P


def mast():
    P = []; h = 15; q = lambda k, z: (math.cos(k * 2 * PI / 3) * lerp(1.0, .28, z / h), math.sin(k * 2 * PI / 3) * lerp(1.0, .28, z / h), z)
    for k in range(3): P.append(tube('leg', [q(k, 0), q(k, h)], .06, M['steel'], 6))
    n = 12
    for i in range(n):
        a, b = h * i / n, h * (i + 1) / n
        for k in range(3): P += [tube('d', [q(k, a), q(k + 1, b)], .028, M['steel'], 4), tube('e', [q(k, b), q(k + 1, b)], .025, M['steel'], 4)]
    dish = lathe([(.05, 0), (.45, .06), (.85, .22), (1.15, .46), (1.17, .44), (.86, .18), (.45, .02), (.05, -.04)], M['white'], (0, -.75, 9.4), 24, (PI / 2 + .1, 0, 0)); P += [dish, tube('hn', [(0, -.7, 9.4), (0, -1.55, 9.5)], .03, M['steel'], 5), box((.14, .14, .14), (0, -1.55, 9.5), M['dark'], .02), cyl(.03, 3, (0, 0, h + 1.4), M['steel'], seg=6), box((.16, .16, .16), (0, 0, h + 2.9), M['eye'], .03), box((.14, .14, .14), (.36, 0, h * .55), M['eye'], .02)] + [box((.18, .10, 1.4), (math.cos(a) * .55, math.sin(a) * .55, 12.6), M['white'], .03, (0, 0, a)) for a in (.5, 2.6, 4.7)]
    return P


def small():
    st = [(-.36, 0), (-.36, .16), (-.17, .34), (-.10, .95), (.10, .95), (.17, .34), (.36, .16), (.36, 0)]; P = [[(x, y, z) for y, z in st] for x in (-1.45, 1.45)]; o = grid('bar', P, [[(0, 0)] * 8] * 2, [M['conc']], smooth=False)
    me = o.data; import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.holes_fill(bm, edges=bm.edges); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); K.mods(o, ('BEVEL', dict(width=.03, segments=1)))
    B = [o] + [box((.5, .03, .16), (x, -.115, .78), M['paint'], 0, (.12, 0, 0)) for x in (-.9, 0, .9)]
    L = [cyl(.09, 6.4, (0, 0, 3.2), M['steel'], seg=8, r2=.06), box((1.5, .12, .12), (0, 0, 6.35), M['steel'], .02)] + [box((.46, .22, .34), (x, -.14, 6.35), M['dark'], .03, (.5, 0, 0)) for x in (-.5, .5)] + [box((.38, .02, .26), (x, -.25, 6.29), M['flood'], 0, (.5, 0, 0)) for x in (-.5, .5)] + [box((.5, .5, .3), (0, 0, .15), M['conc'], .03)]
    C = [box((1.2, 1.2, 1.1), (0, 0, .55), M['crate'], .04, seg=2)] + [box((1.26, .12, .12), (0, s * .55, z), M['steel'], .015) for s in (1, -1) for z in (.10, 1.02)] + [box((.12, 1.26, .12), (s * .55, 0, z), M['steel'], .015) for s in (1, -1) for z in (.10, 1.02)] + [box((.55, .02, .30), (0, -.61, .56), M['paint'], .004), box((.10, .03, .05), (.40, -.615, .82), M['led'], 0)]
    return B, L, C


def build():
    K.reset()
    for n in 'gun poly plate steel cell glow paint shell dark eye lamp conc rack led led2 core hull black white flood crate'.split(): M[n] = K.mat(n)
    pk = []; ex = lambda n, o, d=.5, r=20, **k: (K.export(pk, n, o, ao=dict(dist=d, rays=r, **k)), clear())
    ex('rifle', rifle(), .12, 28); ex('scout', scout(), .5); ex('dart', dart(), .4); ex('bomber', bomber(), 1.0); c, d = boss(); K.export(pk, 'boss', c, ao=dict(dist=2, rays=20)); ex('pod', d, .8); ex('node', node(), 1.0, ground=0); ex('container', container(), 1.0, ground=0); ex('mast', mast(), .6, 12); b, l, c = small(); K.export(pk, 'barrier', b, ao=dict(dist=.6, rays=16, ground=0)); K.export(pk, 'lamp', l, ao=dict(dist=.4, rays=12)); ex('crate', c, .6, 16, ground=0)
    K.write(pk, sys.argv[1], 'Node Guardian: rifle, drones, node, container, mast')


build()
