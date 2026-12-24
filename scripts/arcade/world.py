"""entekhab.net · the Entekhab world (/station/) — the astronaut, the rover and the Moon base, modelled from scratch.
Author: Omid Dabbaghchi Mokri. Run: python3 world.py <out.js>
Everything faces −y here (+z in the game). One unit is one metre. Colours carry baked ambient light."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Matrix, Vector, noise
import pack as K
from parts import box, cyl, orient, tube, clear

TAU = math.pi * 2
R = random.Random(21)
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/m-world.js'
K.reset()
M = {n: K.mat(n) for n in ('suit', 'suit2', 'rubber', 'metal', 'dark', 'gold', 'orange', 'visor', 'lamp', 'glow', 'red', 'foil', 'white', 'panel', 'solar', 'glass', 'win', 'screen', 'soil', 'blue')}
P = []


def loft(name, rings, mat, seg=24, wr=0.0, fold=0.0, folds=0, cap=(True, True), seed=0, freq=9.0, rot=None):
    """rings: (z, x, y, rx, ry, squareness 2…6). wr = cloth wrinkle, fold = bellows"""
    bm = bmesh.new(); L = []; n = len(rings)
    for i, (z, cx, cy, rx, ry, e) in enumerate(rings):
        row = []; k = i / max(1, n - 1)
        for j in range(seg):
            a = j / seg * TAU; c, s = math.cos(a), math.sin(a); q = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
            p = Vector((c * q, s * q, 0)); f = 1.0
            if fold: f += fold * math.sin(k * folds * TAU) * math.sin(math.pi * k) ** .5
            if wr:
                w = noise.noise(Vector((c * 1.6 + seed, s * 1.6, z * freq))) + .5 * noise.noise(Vector((c * 3.1, s * 3.1 + seed, z * freq * 2.1)))
                f += wr * w
            row.append(bm.verts.new((cx + p.x * rx * f, cy + p.y * ry * f, z)))
        L.append(row)
    for i in range(n - 1):
        for j in range(seg):
            f = bm.faces.new((L[i][j], L[i][(j + 1) % seg], L[i + 1][(j + 1) % seg], L[i + 1][j])); f.smooth = True
    if cap[0]: bm.faces.new(L[0][::-1]).smooth = True
    if cap[1]: bm.faces.new(L[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); o = K.link(me, name)
    if rot: o.rotation_euler = rot
    return o


def lerpr(a, b, n):
    return [tuple(a[k] + (b[k] - a[k]) * i / n for k in range(len(a))) for i in range(n + 1)]


def path(*keys, n=5):
    r = []
    for i in range(len(keys) - 1):
        r += lerpr(keys[i], keys[i + 1], n)[(1 if i else 0):]
    return r


def sph(r, loc, mat, scale=(1, 1, 1), seg=24, rings=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings); o = bpy.context.object; o.scale = scale; o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); o.location = loc; o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o


def tor(R1, r, loc, mat, rot=(0, 0, 0), seg=32, sm=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R1, minor_radius=r, major_segments=seg, minor_segments=sm); o = bpy.context.object; o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o


def rb(size, loc, mat, bev=.03, rot=(0, 0, 0), seg=3):
    o = box(size, loc, mat, bev, rot, seg); K.shade_auto(o, 40); return o


def beam(a, b, r, mat, seg=6): return tube('b', [a, b], r, mat, seg=seg)


def ex(name, obs, dist=1.0, ground=None, rays=40, power=1.1, extra=None, uv=False):
    K.export(P, name, obs, uv=uv, ao=dict(dist=dist, rays=rays, ground=ground, power=power), extra=extra); clear()


# ------------------------------------------------------------------ the astronaut: rigid parts that meet in the joints
def suit():
    # torso: origin at the waist
    o = [loft('t', path((-.05, 0, 0, .205, .165, 2.4), (.08, 0, 0, .215, .175, 2.4), (.24, 0, -.005, .245, .19, 2.6), (.42, 0, -.005, .262, .195, 2.8), (.50, 0, 0, .225, .175, 2.5), (.555, 0, 0, .15, .145, 2), n=6), M['suit'], 32, .022, freq=11)]
    o += [tor(.152, .022, (0, 0, .565), M['metal']), tor(.216, .016, (0, 0, .03), M['metal'])]
    for s in (1, -1): o.append(sph(.118, (s * .235, 0, .425), M['suit'], (.95, 1, 1.02), 20, 12))
    # life-support pack
    o += [rb((.47, .215, .60), (0, .285, .29), M['suit2'], .045), rb((.40, .05, .24), (0, .40, .40), M['suit'], .02), rb((.36, .04, .15), (0, .40, .13), M['panel'], .015), rb((.44, .17, .085), (0, .27, .625), M['suit2'], .03)]
    o += [rb((.05, .012, .05), (.12, .423, .13), M['orange'], .004), rb((.10, .012, .018), (-.06, .423, .13), M['lamp'], .003), cyl(.006, .34, (.17, .26, .82), M['dark'], seg=6), sph(.012, (.17, .26, .99), M['red'], seg=8, rings=6)]
    for s in (1, -1):
        o += [cyl(.052, .11, (s * .15, .30, -.045), M['metal'], seg=14, r2=.03), cyl(.040, .10, (s * .15, .30, -.09), M['dark'], seg=14, r2=.056)]      # the jets
        o.append(tube('h', [(s * .10, -.175, .30), (s * .20, -.215, .24), (s * .285, -.14, .20), (s * .30, .05, .22), (s * .24, .20, .26)], .019, M['dark'], seg=8))
        o.append(tube('s', [(s * .135, -.175, .47), (s * .15, -.10, .545), (s * .15, .05, .565), (s * .15, .19, .54)], .021, M['suit2'], seg=6))
    # chest unit
    o += [rb((.25, .09, .165), (0, -.205, .305), M['panel'], .015), rb((.10, .012, .055), (-.055, -.252, .335), M['screen'], .003), cyl(.017, .03, (.055, -.255, .335), M['orange'], (math.pi / 2, 0, 0), 12), cyl(.017, .03, (.095, -.255, .335), M['metal'], (math.pi / 2, 0, 0), 12)]
    for i in range(3): o.append(rb((.04, .016, .016), (-.075 + i * .055, -.252, .265), M['white'], .003))
    o += [rb((.11, .010, .055), (.115, -.196, .455), M['orange'], .004, (.0, 0, 0))]
    ex('torso', o, .5)
    # hips: origin at the waist
    o = [loft('h', path((-.215, 0, 0, .16, .15, 2.3), (-.16, 0, 0, .205, .175, 2.4), (-.05, 0, 0, .212, .172, 2.4), (.03, 0, 0, .205, .165, 2.4), n=5), M['suit'], 30, .03, freq=13), tor(.214, .018, (0, 0, -.01), M['dark'])]
    for s in (1, -1): o += [sph(.125, (s * .108, 0, -.17), M['suit'], (1, 1.04, .95), 18, 12), rb((.06, .10, .13), (s * .225, -.02, -.10), M['suit2'], .018)]
    ex('hips', o, .4)
    # helmet: origin at the neck ring
    o = [sph(.188, (0, .012, .175), M['suit2'], (1, 1.04, 1.06), 36, 24)]
    v = sph(.182, (0, -.022, .180), M['visor'], (.94, 1.0, .92), 40, 26); bm = bmesh.new(); bm.from_mesh(v.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y > -.055 or f.calc_center_median().z > .118], context='FACES'); bm.to_mesh(v.data); bm.free(); o.append(v)
    rim = [(math.cos(a) * .167, -.075 - .010 * math.cos(a * 2), .183 + math.sin(a) * .148) for a in [i / 40 * TAU for i in range(41)]]
    o += [tube('r', rim, .013, M['panel'], seg=8, cap=False), cyl(.150, .05, (0, 0, .015), M['metal'], seg=32), loft('br', [(.235, 0, -.07, .125, .125, 2.4), (.262, 0, -.075, .13, .13, 2.4), (.27, 0, -.06, .115, .11, 2.4)], M['orange'], 24)]
    for s in (1, -1): o += [rb((.045, .11, .075), (s * .195, -.02, .235), M['panel'], .014), cyl(.024, .014, (s * .195, -.080, .235), M['lamp'], (math.pi / 2, 0, 0), 14), cyl(.048, .03, (s * .186, .03, .15), M['metal'], (0, math.pi / 2, 0), 18)]
    ex('head', o, .35)
    # limbs hang down −z from their joint
    for nm, s in (('L', 1), ('R', -1)):
        o = [loft('ua', path((.03, 0, 0, .100, .100, 2), (-.05, 0, 0, .104, .104, 2), (-.16, 0, 0, .094, .096, 2), (-.27, 0, 0, .078, .080, 2), n=6), M['suit'], 20, .035, .045, 4, seed=s * 3, freq=15), tor(.098, .012, (0, 0, -.075), M['orange' if s > 0 else 'panel'], seg=24), sph(.082, (0, 0, -.28), M['suit'], seg=16, rings=10)]
        ex('uarm' + nm, o, .3)
        o = [loft('fa', path((.02, 0, 0, .080, .080, 2), (-.08, 0, 0, .084, .084, 2), (-.20, 0, 0, .070, .072, 2), n=6), M['suit'], 20, .035, .04, 3, seed=s * 5, freq=16), cyl(.068, .045, (0, 0, -.215), M['metal'], seg=20)]
        o += [loft('gl', path((-.232, 0, 0, .058, .050, 2.4), (-.27, 0, -.002, .060, .038, 2.8), (-.33, 0, -.006, .056, .034, 2.8), n=3), M['panel'], 16, .03, seed=2)]
        for i in range(4): o.append(tube('f', [(-.040 + i * .026, -.006, -.325), (-.041 + i * .027, -.018, -.372), (-.038 + i * .025, -.045, -.402)], .0155, M['panel'], seg=7, r2=.012))
        o.append(tube('th', [(s * .05, -.01, -.262), (s * .075, -.03, -.30), (s * .066, -.052, -.335)], .017, M['panel'], seg=7, r2=.013))
        if s > 0: o += [rb((.075, .05, .085), (.0, -.075, -.11), M['panel'], .010), rb((.055, .008, .058), (.0, -.102, -.11), M['screen'], .003)]
        ex('farm' + nm, o, .25)
        o = [loft('th', path((.03, 0, 0, .118, .122, 2.1), (-.08, 0, 0, .124, .130, 2.1), (-.22, 0, -.004, .110, .116, 2.1), (-.37, 0, -.006, .096, .102, 2.1), n=7), M['suit'], 22, .035, .035, 4, seed=s * 7, freq=13), sph(.103, (0, -.004, -.385), M['suit'], seg=18, rings=12), rb((.05, .125, .15), (s * .115, 0, -.15), M['suit2'], .02)]
        ex('thigh' + nm, o, .4)
        o = [loft('sh', path((.02, 0, -.004, .102, .108, 2.1), (-.10, 0, .004, .106, .112, 2.1), (-.24, 0, .006, .094, .100, 2.1), (-.335, 0, .004, .086, .092, 2.1), n=7), M['suit'], 22, .035, .04, 4, seed=s * 11, freq=14), rb((.115, .05, .115), (0, -.105, -.015), M['panel'], .022)]
        o += [loft('bt', path((-.315, 0, .004, .098, .104, 2.2), (-.375, 0, -.008, .096, .118, 2.4), (-.43, 0, -.040, .092, .152, 2.8), n=4), M['suit2'], 22, .02, seed=4), rb((.195, .335, .045), (0, -.045, -.452), M['dark'], .018)]
        for i in range(6): o.append(rb((.20, .022, .018), (0, -.185 + i * .055, -.476), M['dark'], .004, seg=1))
        o.append(rb((.20, .06, .012), (0, -.06, -.372), M['orange'] if s > 0 else M['panel'], .004))
        ex('shin' + nm, o, .4)


# ------------------------------------------------------------------ the rover: an open four-wheeler with wire tyres
def rover():
    o = [rb((1.35, 2.95, .10), (0, 0, .66), M['panel'], .03), rb((1.15, .85, .26), (0, 1.02, .80), M['foil'], .05), rb((1.0, .62, .22), (0, -1.12, .80), M['foil'], .05)]
    for s in (1, -1):
        o += [tube('fr', [(s * .66, -1.42, .62), (s * .70, -.8, .60), (s * .70, .8, .60), (s * .66, 1.42, .62)], .045, M['metal'], seg=8)]
        # seat
        o += [rb((.50, .50, .09), (s * .34, .10, .93), M['dark'], .035), rb((.50, .09, .62), (s * .34, .39, 1.24), M['dark'], .035, (-.16, 0, 0)), rb((.30, .07, .15), (s * .34, .46, 1.60), M['dark'], .03, (-.16, 0, 0)), rb((.42, .02, .06), (s * .34, .335, 1.33), M['orange'], .006, (-.16, 0, 0))]
        o += [tube('rl', [(s * .70, -.30, .70), (s * .72, -.28, 1.12), (s * .72, .44, 1.16), (s * .70, .52, .70)], .020, M['metal'], seg=6)]
        o += [cyl(.085, .05, (s * .42, -1.47, .86), M['dark'], (math.pi / 2, 0, 0), 20), cyl(.070, .056, (s * .42, -1.478, .86), M['lamp'], (math.pi / 2, 0, 0), 20), rb((.16, .03, .05), (s * .46, 1.47, .82), M['red'], .008)]
        for y in (-1.12, 1.12):      # fender and suspension arms
            F = [(s * .98, y + math.cos(a) * .53, .43 + math.sin(a) * .53) for a in [.35 + i / 10 * 2.45 for i in range(11)]]
            bm = bmesh.new(); L = []
            for p in F: L.append([bm.verts.new((p[0] + dx, p[1], p[2] + dz)) for dx, dz in ((-.19, -.012), (-.15, .010), (.15, .010), (.19, -.012))])
            for i in range(10):
                for j in range(3): bm.faces.new((L[i][j], L[i + 1][j], L[i + 1][j + 1], L[i][j + 1])).smooth = True
            me = bpy.data.meshes.new('fd'); bm.to_mesh(me); bm.free(); me.materials.append(M['orange']); f = K.link(me); K.mods(f, ('SOLIDIFY', dict(thickness=.022, offset=1))); orient(f, lambda c: (0, 0, 1)); o.append(f)
            for dz in (0, .13): o.append(beam((s * .62, y - .10, .52 + dz), (s * .84, y, .40 + dz), .020, M['metal'])); o.append(beam((s * .62, y + .10, .52 + dz), (s * .84, y, .40 + dz), .020, M['metal']))
            o.append(beam((s * .60, y, .80), (s * .80, y, .50), .032, M['orange'], 8))
    # console, stick, mast camera, dish
    o += [rb((.34, .16, .30), (0, -.52, 1.02), M['panel'], .03, (.35, 0, 0)), rb((.26, .012, .15), (0, -.435, 1.10), M['screen'], .004, (.35, 0, 0)), cyl(.018, .20, (0, -.12, 1.03), M['dark'], seg=8), sph(.032, (0, -.12, 1.14), M['orange'], seg=12, rings=8)]
    o += [beam((-.50, -1.25, .85), (-.50, -1.25, 1.55), .024, M['metal'], 8), rb((.13, .20, .12), (-.50, -1.27, 1.60), M['suit2'], .02), cyl(.036, .05, (-.50, -1.38, 1.60), M['dark'], (math.pi / 2, 0, 0), 14)]
    o += [beam((.50, -1.22, .85), (.50, -1.22, 1.95), .022, M['metal'], 8)]
    D = [(0, 0), (.16, .015), (.30, .055), (.42, .12), (.46, .15)]; bm = bmesh.new(); L = [[bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for a in [i / 28 * TAU for i in range(28)]] for r, z in D[1:]]; c = bm.verts.new((0, 0, 0))
    for j in range(28):
        bm.faces.new((c, L[0][j], L[0][(j + 1) % 28])).smooth = True
        for i in range(3): bm.faces.new((L[i][j], L[i + 1][j], L[i + 1][(j + 1) % 28], L[i][(j + 1) % 28])).smooth = True
    me = bpy.data.meshes.new('ds'); bm.to_mesh(me); bm.free(); me.materials.append(M['gold']); d = K.link(me); K.mods(d, ('SOLIDIFY', dict(thickness=.012))); d.location = (.50, -1.22, 1.98); d.rotation_euler = (.75, 0, 0); o.append(d); o.append(cyl(.012, .3, (.50, -1.33, 2.10), M['metal'], (.75, 0, 0), 6))
    # cargo rack behind the seats
    o += [rb((.42, .42, .34), (-.30, 1.05, 1.10), M['suit2'], .03), rb((.36, .36, .28), (.32, 1.08, 1.07), M['orange'], .03), cyl(.10, .62, (.32, .78, 1.02), M['white'], (0, math.pi / 2, 0), 16), tube('rk', [(-.6, .72, .95), (-.6, .72, 1.42), (-.6, 1.44, 1.42), (-.6, 1.44, .95)], .018, M['metal'], seg=6), tube('rk', [(.6, .72, .95), (.6, .72, 1.42), (.6, 1.44, 1.42), (.6, 1.44, .95)], .018, M['metal'], seg=6), beam((-.6, 1.44, 1.42), (.6, 1.44, 1.42), .018, M['metal'])]
    for x in (-.35, 0, .35): o.append(rb((.012, .18, .02), (x, -1.43, .72), M['orange'], .003, seg=1))
    ex('rover', o, 1.0, 0, 48)
    # wheel: axis along x, radius .43
    o = [tor(.40, .032, (.095, 0, 0), M['metal'], (0, math.pi / 2, 0), 40, 6), tor(.40, .032, (-.095, 0, 0), M['metal'], (0, math.pi / 2, 0), 40, 6), cyl(.13, .20, (0, 0, 0), M['panel'], (0, math.pi / 2, 0), 20), cyl(.075, .24, (0, 0, 0), M['orange'], (0, math.pi / 2, 0), 16), cyl(.30, .02, (0, 0, 0), M['gold'], (0, math.pi / 2, 0), 32)]
    for i in range(20):      # chevron treads
        a = i / 20 * TAU
        for s in (1, -1):
            t = rb((.125, .055, .016), (s * .056, 0, 0), M['dark'], .004, (0, 0, s * .5), 1); t.matrix_world = Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, .428)) @ t.matrix_basis; o.append(t)
        o.append(tube('w', [(.09, math.cos(a) * .40, math.sin(a) * .40), (0, math.cos(a + .08) * .425, math.sin(a + .08) * .425), (-.09, math.cos(a + .16) * .40, math.sin(a + .16) * .40)], .008, M['metal'], seg=4))
        if i % 2 == 0: o.append(beam((.03, math.cos(a) * .12, math.sin(a) * .12), (.085, math.cos(a) * .39, math.sin(a) * .39), .010, M['metal'], 5))
    ex('wheel', o, .3)


# ------------------------------------------------------------------ the base
def hab():
    L, r = 9.0, 2.05; o = []
    prof = [(-L / 2 - .75, .95), (-L / 2 - .70, 1.15), (-L / 2, r - .06), (-L / 2 + .05, r), (L / 2 - .05, r), (L / 2, r - .06), (L / 2 + .70, 1.15), (L / 2 + .75, .95)]
    b = loft('b', [(z, 0, 0, q, q, 2) for z, q in prof], M['white'], 40); b.rotation_euler = (0, math.pi / 2, 0); b.location = (0, 0, 2.75); o.append(K.shade_auto(b, 32))
    for i in range(6):      # rib rings and shield panels
        x = -L / 2 + .35 + i * (L - .7) / 5; o.append(tor(r + .02, .055, (x, 0, 2.75), M['metal'], (0, math.pi / 2, 0), 40, 8))
        if i < 5:
            for k in range(7):
                a = -.35 + k * .55; xm = x + (L - .7) / 10; p = rb((1.45, 1.02, .05), (0, 0, 0), M['white' if (i + k) % 5 else 'panel'], .02, seg=1); p.matrix_world = Matrix.Translation((xm, 0, 2.75)) @ Matrix.Rotation(a - math.pi / 2 + .02, 4, 'X') @ Matrix.Translation((0, 0, r + .035)); o.append(p)
    for x in (-2.6, 0, 2.6):      # portholes on the long side that faces −y
        o += [cyl(.46, .16, (x, -r + .02, 2.95), M['metal'], (math.pi / 2, 0, 0), 28), cyl(.36, .20, (x, -r + .005, 2.95), M['win'], (math.pi / 2, 0, 0), 28)]
    for s in (1, -1):
        o += [cyl(1.0, .30, (s * (L / 2 + .80), 0, 2.75), M['metal'], (0, math.pi / 2, 0), 32), tor(1.0, .07, (s * (L / 2 + .93), 0, 2.75), M['orange'], (0, math.pi / 2, 0), 32, 8), cyl(.80, .34, (s * (L / 2 + .82), 0, 2.75), M['dark'], (0, math.pi / 2, 0), 32)]
        for x in (-3.2, 3.2):
            o += [beam((x, s * 1.5, 1.35), (x, s * 2.15, .14), .085, M['metal'], 10), beam((x, s * .9, .95), (x, s * 2.15, .14), .055, M['metal'], 8), cyl(.36, .10, (x, s * 2.15, .07), M['panel'], seg=20)]
        o += [tube('rl', [(-L / 2 + .4, s * 1.1, 4.62), (-L / 2 + .4, s * 1.1, 5.05), (L / 2 - .4, s * 1.1, 5.05), (L / 2 - .4, s * 1.1, 4.62)], .022, M['orange'], seg=6), tube('pp', [(-L / 2 + .3, s * 1.75, 1.65), (-1, s * 1.80, 1.62), (1.2, s * 1.80, 1.62), (L / 2 - .3, s * 1.75, 1.65)], .055, M['metal'], seg=8)]
    o += [rb((1.7, 1.1, .5), (-1.9, .1, 5.0), M['panel'], .06), rb((1.2, .9, .35), (1.7, 0, 4.95), M['foil'], .06), cyl(.03, 1.8, (3.1, .2, 5.7), M['metal'], seg=8), sph(.07, (3.1, .2, 6.62), M['red'], seg=10, rings=8), cyl(.34, .4, (.1, -.2, 5.0), M['metal'], seg=20)]
    for i in range(4): o.append(rb((1.5, .035, .3), (-1.9, -.40 + i * .27, 5.35), M['metal'], .01, seg=1))
    ex('hab', o, 2.2, 0, 36)


def lock():
    """the airlock porch: a short cylinder with a lit door that faces −y"""
    b = loft('b', [(z, 0, 0, q, q, 3.2) for z, q in ((-1.6, 1.42), (-1.55, 1.55), (1.0, 1.55), (1.05, 1.42))], M['white'], 36); b.rotation_euler = (math.pi / 2, 0, 0); b.location = (0, 0, 1.75); o = [K.shade_auto(b, 35)]
    o += [rb((1.55, .12, 2.25), (0, -1.07, 1.50), M['metal'], .12), rb((1.25, .14, 1.98), (0, -1.09, 1.48), M['panel'], .10), rb((.62, .16, .42), (0, -1.10, 1.95), M['win'], .06), rb((.9, .17, .05), (0, -1.10, 1.32), M['orange'], .01), rb((2.1, .9, .10), (0, -1.65, .12), M['dark'], .02), rb((1.7, .16, .10), (0, -1.12, 2.86), M['lamp'], .02)]
    for s in (1, -1): o += [tube('r', [(s * .98, -1.15, 1.9), (s * .98, -1.32, 1.8), (s * .98, -1.32, .9), (s * .98, -1.15, .8)], .025, M['orange'], seg=6), rb((.18, .1, .30), (s * 1.12, -1.10, 1.55), M['screen'] if s > 0 else M['panel'], .02)]
    ex('lock', o, 1.4, 0, 36)


def dome():
    """a geodesic greenhouse, radius 8: frame and glass are separate meshes"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=8.0); g = bpy.context.object; bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .35), plane_no=(0, 0, 1), clear_inner=True); E = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in bm.edges]; bm.free()
    fr = [beam(a, b, .052, M['white'], 5) for a, b in E if not (abs(a.x) < 1.35 and abs(b.x) < 1.35 and a.y < -6 and b.y < -6 and min(a.z, b.z) < 2.5)]
    fr += [tor(8.02, .20, (0, 0, .32), M['metal'], seg=64, sm=8)]
    b = loft('w', [(0, 0, 0, 8.35, 8.35, 2), (.62, 0, 0, 8.18, 8.18, 2), (.66, 0, 0, 7.85, 7.85, 2), (.05, 0, 0, 7.80, 7.80, 2)], M['panel'], 64, cap=(False, False)); fr.append(K.shade_auto(b, 30))
    for i in range(16):
        a = i / 16 * TAU
        if abs(math.cos(a)) < .2 and math.sin(a) < 0: continue
        fr.append(rb((.9, .06, .12), (math.cos(a) * 8.33, math.sin(a) * 8.33, .36), M['lamp'], .01, (0, 0, a + math.pi / 2), 1))
    ex('domef', fr, 1.0, 0, 20)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=7.97); g = bpy.context.object; bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .35), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(g.data); bm.free(); g.data.materials.append(M['glass']); K.export(P, 'domeg', g); clear()


def dish():
    """foot (turns with the yaw) and bowl (tips) of a 7-metre antenna"""
    o = [loft('ft', [(0, 0, 0, 1.75, 1.75, 2), (.30, 0, 0, 1.75, 1.75, 2), (.36, 0, 0, 1.25, 1.25, 2), (3.2, 0, 0, .78, .78, 2), (3.3, 0, 0, .95, .95, 2), (3.6, 0, 0, .95, .95, 2)], M['white'], 32)]; K.shade_auto(o[0], 30)
    o += [rb((.9, .1, 1.7), (0, -1.12, 1.25), M['panel'], .05), rb((.3, .12, .2), (0, -1.14, 1.72), M['screen'], .02), rb((1.6, .8, .16), (0, -1.6, .10), M['dark'], .02), tor(.86, .05, (0, 0, 2.6), M['orange'], seg=32)]
    ex('dishb', o, 1.6, 0, 36)
    o = [rb((2.2, .9, .4), (0, 0, .1), M['white'], .06)]
    for s in (1, -1): o += [rb((.28, .95, 1.75), (s * 1.0, 0, .95), M['white'], .07), cyl(.38, .36, (s * 1.0, 0, 1.55), M['metal'], (0, math.pi / 2, 0), 24)]
    ex('dishy', o, 1.0)
    seg, r = 48, 3.5; Z = lambda q: q * q * .115; bm = bmesh.new(); rr = [.35, .9, 1.5, 2.1, 2.7, 3.2, r]; L = [[bm.verts.new((math.cos(a) * q, -.55 - Z(q), math.sin(a) * q)) for a in [i / seg * TAU for i in range(seg)]] for q in rr]
    for i in range(len(rr) - 1):
        for j in range(seg): bm.faces.new((L[i][j], L[i + 1][j], L[i + 1][(j + 1) % seg], L[i][(j + 1) % seg])).smooth = True
    bm.faces.new(L[0]); me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free(); me.materials.append(M['white']); d = K.link(me); K.mods(d, ('SOLIDIFY', dict(thickness=.06))); o = [d, tor(r, .06, (0, -.55 - Z(r), 0), M['metal'], (math.pi / 2, 0, 0), 48, 6), cyl(.45, .75, (0, -.25, 0), M['metal'], (math.pi / 2, 0, 0), 24), cyl(.26, 2.2, (0, 0, 0), M['metal'], (0, math.pi / 2, 0), 18)]
    for i in range(12): a = i / 12 * TAU; o.append(beam((math.cos(a) * .45, -.35, math.sin(a) * .45), (math.cos(a) * 3.0, -.45 - Z(3.0) + .02, math.sin(a) * 3.0), .035, M['metal'], 5))
    for i in range(3): a = i / 3 * TAU + .5; o.append(beam((math.cos(a) * 3.1, -.55 - Z(3.1), math.sin(a) * 3.1), (math.cos(a) * .18, -3.2, math.sin(a) * .18), .035, M['metal'], 6))
    o += [cyl(.26, .55, (0, -3.25, 0), M['panel'], (math.pi / 2, 0, 0), 20), cyl(.17, .1, (0, -2.95, 0), M['orange'], (math.pi / 2, 0, 0), 16), sph(.08, (0, -3.58, 0), M['red'], seg=10, rings=8)]
    ex('dishd', o, 1.4)


def tower():
    """the 46-metre mast in the middle of the base"""
    o = [loft('ft', [(0, 0, 0, 3.4, 3.4, 8), (.5, 0, 0, 3.2, 3.2, 8), (.6, 0, 0, 2.6, 2.6, 8), (1.0, 0, 0, 2.5, 2.5, 8)], M['panel'], 40)]; K.shade_auto(o[0], 30)
    H = [1 + i * 3.3 for i in range(13)]; w = lambda z: 1.75 - 1.25 * (z / 42) ** .8; C = lambda z: [(s * w(z), t * w(z), z) for s, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    for i in range(12):
        a, b = C(H[i]), C(H[i + 1])
        for k in range(4): n = (k + 1) % 4; o += [beam(a[k], b[k], .085 - i * .004, M['white'], 6), beam(b[k], b[n], .04, M['metal'], 5), beam(a[k] if i % 2 else a[n], b[n] if i % 2 else b[k], .036, M['metal'], 5)]
        if i in (3, 7): o += [rb((w(H[i]) * 2 + .9, w(H[i]) * 2 + .9, .12), (0, 0, H[i]), M['orange'], .02)]
    o += [cyl(.95, .9, (0, 0, 41.0), M['white'], seg=24), cyl(.12, 5.0, (0, 0, 43.6), M['metal'], seg=10, r2=.04), tor(.98, .07, (0, 0, 41.3), M['glow'], seg=32), tor(.98, .07, (0, 0, 40.7), M['glow'], seg=32)]
    for i in range(3):
        a = i / 3 * TAU + .3; o += [rb((.16, .7, 2.0), (math.cos(a) * 1.25, math.sin(a) * 1.25, 38.6), M['white'], .05, (0, 0, a)), rb((.14, .6, 1.6), (math.cos(a + 1) * 1.45, math.sin(a + 1) * 1.45, 28.0), M['white'], .05, (0, 0, a + 1))]
    for a, z, q in ((.8, 22, .9), (2.7, 25, .7), (4.6, 17, 1.1)): o += [cyl(q, .32, (math.cos(a) * 1.9, math.sin(a) * 1.9, z), M['white'], (0, math.pi / 2, a), 24, r2=q * .55), beam((0, 0, z), (math.cos(a) * 1.7, math.sin(a) * 1.7, z), .07, M['metal'])]
    o += [sph(.20, (0, 0, 46.2), M['red'], seg=12, rings=8)]
    for i in range(20): o.append(rb((.7, .03, .03), (0, -w(2 + i) - .10, 2 + i), M['orange'], .005, seg=1))
    ex('tower', o, 1.6, 0, 20)


def solar():
    o = [cyl(.09, 3.1, (0, 0, 1.55), M['metal'], seg=12), cyl(.42, .10, (0, 0, .05), M['panel'], seg=20), rb((.36, .30, .5), (0, 0, .9), M['foil'], .04)]
    ex('solarb', o, 1.0, 0)
    o = [rb((7.2, .06, 2.7), (0, 0, 0), M['solar'], .01, seg=1), beam((-3.6, .10, 0), (3.6, .10, 0), .07, M['metal'], 8)]
    for z in (-1.37, 1.37): o.append(rb((7.3, .09, .07), (0, 0, z), M['metal'], .01, seg=1))
    for x in (-3.63, 3.63): o.append(rb((.07, .09, 2.8), (x, 0, 0), M['metal'], .01, seg=1))
    for x in (-1.8, 1.8): o.append(beam((x, .09, -1.3), (x, .09, 1.3), .04, M['metal'], 6))
    ex('solarp', o, .5, uv=True)


def lander():
    o = [loft('b', [(1.45, 0, 0, 1.75, 1.75, 2), (1.5, 0, 0, 2.05, 2.05, 2), (2.7, 0, 0, 2.05, 2.05, 2), (2.8, 0, 0, 1.8, 1.8, 2)], M['foil'], 8)]
    o += [loft('c', path((2.8, 0, 0, 1.62, 1.62, 2.3), (4.4, 0, 0, 1.50, 1.50, 2.3), (5.1, 0, 0, 1.02, 1.02, 2.2), n=4), M['white'], 32), cyl(.62, .35, (0, 0, 5.25), M['metal'], seg=24), cyl(.95, .9, (0, 0, 1.0), M['dark'], seg=28, r2=.42)]
    for i in range(4):
        a = i / 4 * TAU + TAU / 8; c, s = math.cos(a), math.sin(a); f = (c * 3.6, s * 3.6, .12)
        o += [beam((c * 1.9, s * 1.9, 2.6), f, .11, M['foil'], 10), beam((c * 1.7 - s * .8, s * 1.7 + c * .8, 1.55), (c * 3.2, s * 3.2, .55), .055, M['metal'], 8), beam((c * 1.7 + s * .8, s * 1.7 - c * .8, 1.55), (c * 3.2, s * 3.2, .55), .055, M['metal'], 8), cyl(.52, .12, (f[0], f[1], .07), M['metal'], seg=24, r2=.40)]
        b = i / 4 * TAU; o += [sph(.62, (math.cos(b) * 1.75, math.sin(b) * 1.75, 2.1), M['gold' if i % 2 else 'white'], seg=20, rings=14), rb((.26, .26, .26), (math.cos(b) * 1.62, math.sin(b) * 1.62, 4.2), M['panel'], .03, (0, 0, b))]
        for k in (-1, 1): o.append(cyl(.09, .20, (math.cos(b) * 1.80 - math.sin(b) * k * .2, math.sin(b) * 1.80 + math.cos(b) * k * .2, 4.2), M['metal'], (0, math.pi / 2, b), 10, r2=.04))
    o += [rb((.95, .10, 1.45), (0, -1.60, 3.6), M['panel'], .08), rb((.55, .13, .4), (0, -1.60, 3.95), M['win'], .05), rb((1.3, .8, .08), (0, -2.0, 2.75), M['metal'], .02), rb((.34, .10, .24), (.95, -1.38, 4.0), M['orange'], .02, (0, 0, .6))]
    for s in (1, -1): o.append(beam((s * .32, -2.35, 2.75), (s * .32, -3.1, .12), .03, M['metal']))
    for i in range(8): k = i / 8; o.append(beam((-.32, -2.35 - .75 * k, 2.75 - 2.63 * k), (.32, -2.35 - .75 * k, 2.75 - 2.63 * k), .022, M['orange'], 5))
    ex('lander', o, 1.6, 0, 40)


def small():
    # a Bitcoin block: a cube in a frame with four retro jets
    o = [rb((1.24, 1.24, 1.24), (0, 0, 1.0), M['foil'], .05)]
    for x in (-1, 1):
        for y in (-1, 1): o.append(rb((.12, .12, 1.44), (x * .66, y * .66, 1.0), M['orange'], .02, seg=1)); o += [cyl(.10, .20, (x * .48, y * .48, .25), M['dark'], seg=12, r2=.05)]
        for z in (-1, 1): o.append(rb((1.44, .12, .12), (0, x * .66, 1.0 + z * .66), M['orange'], .02, seg=1)); o.append(rb((.12, 1.44, .12), (x * .66, 0, 1.0 + z * .66), M['orange'], .02, seg=1))
    for a in range(4): t = rb((.62, .02, .62), (0, 0, 0), M['glow'], .02, seg=1); t.matrix_world = Matrix.Rotation(a * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -.625, 1.0)); o.append(t)
    ex('block', o, .8, 0)
    # drilling rig
    o = [cyl(.07, 2.6, (0, 0, 1.55), M['metal'], seg=12), rb((.42, .36, .55), (0, 0, 2.35), M['orange'], .05), cyl(.16, .30, (0, 0, 1.95), M['dark'], seg=16), rb((.22, .05, .16), (0, -.20, 2.42), M['screen'], .01), cyl(.13, .5, (0, 0, .25), M['metal'], seg=14, r2=.02)]
    for i in range(3): a = i / 3 * TAU + math.pi / 2; o += [beam((math.cos(a) * .16, math.sin(a) * .16, 1.75), (math.cos(a) * 1.0, math.sin(a) * 1.0, .05), .04, M['white'], 8), cyl(.14, .06, (math.cos(a), math.sin(a), .04), M['dark'], seg=14)]
    ex('rig', o, .8, 0)
    # terminal
    o = [loft('p', [(0, 0, 0, .55, .42, 4), (.08, 0, 0, .55, .42, 4), (.12, 0, .04, .20, .14, 3), (1.05, 0, .04, .16, .12, 3)], M['panel'], 24), rb((1.05, .10, .68), (0, -.02, 1.38), M['white'], .05, (-.32, 0, 0)), rb((.92, .02, .55), (0, -.075, 1.365), M['screen'], .01, (-.32, 0, 0)), rb((1.05, .02, .03), (0, -.20, 1.05), M['orange'], .005, (-.32, 0, 0))]
    ex('kiosk', o, .7, 0)
    # lamp post
    o = [cyl(.06, 4.4, (0, 0, 2.2), M['metal'], seg=10), cyl(.26, .12, (0, 0, .06), M['panel'], seg=16), beam((0, 0, 4.35), (0, -.85, 4.55), .045, M['metal'], 8), rb((.36, .62, .10), (0, -.95, 4.55), M['white'], .03), rb((.28, .52, .03), (0, -.95, 4.49), M['lamp'], .01, seg=1)]
    ex('post', o, .5, 0)
    # freight
    o = [rb((2.2, 1.5, 1.4), (0, 0, .75), M['white'], .06)]
    for x in (-.75, 0, .75): o.append(rb((.10, 1.56, 1.46), (x, 0, .75), M['panel'], .02, seg=1))
    o += [rb((.5, .03, .3), (-.38, -.77, .85), M['orange'], .01), rb((.3, .03, .1), (.36, -.77, 1.0), M['dark'], .01)]
    ex('crate', o, .9, 0)
    o = [cyl(.42, 1.35, (x, y, .72), M['white' if (x + y) > 0 else 'orange'], seg=20) for x in (-.46, .46) for y in (-.46, .46)] + [rb((2.0, 2.0, .10), (0, 0, .05), M['dark'], .02)] + [cyl(.15, .16, (x, y, 1.46), M['metal'], seg=12) for x in (-.46, .46) for y in (-.46, .46)]
    ex('tanks', o, .8, 0)
    # defence gun: foot and head
    o = [loft('f', [(0, 0, 0, 1.6, 1.6, 6), (.35, 0, 0, 1.5, 1.5, 6), (.45, 0, 0, .95, .95, 3), (1.5, 0, 0, .75, .75, 2), (1.6, 0, 0, .9, .9, 2), (1.75, 0, 0, .9, .9, 2)], M['panel'], 36)]; K.shade_auto(o[0], 30); o += [tor(.92, .05, (0, 0, 1.68), M['orange'], seg=32)]
    ex('gunb', o, 1.0, 0)
    o = [rb((1.1, 1.3, .8), (0, .15, .45), M['white'], .12), rb((.7, .5, .34), (0, .2, .98), M['panel'], .06), cyl(.10, .1, (0, -.07, 1.0), M['lamp'], (math.pi / 2, 0, 0), 14)]
    for s in (1, -1): o += [rb((.32, 1.2, .46), (s * .68, 0, .45), M['panel'], .06), cyl(.095, 2.3, (s * .68, -1.3, .45), M['metal'], (math.pi / 2, 0, 0), 16), cyl(.13, .34, (s * .68, -2.35, .45), M['dark'], (math.pi / 2, 0, 0), 16), tor(.125, .025, (s * .68, -1.6, .45), M['glow'], (math.pi / 2, 0, 0), 20, 6), tor(.125, .025, (s * .68, -1.2, .45), M['glow'], (math.pi / 2, 0, 0), 20, 6)]
    ex('gunh', o, .8)
    # helpers: a six-wheeled robot and its wheel
    o = [rb((.62, 1.0, .30), (0, 0, .48), M['white'], .06), rb((.52, .7, .05), (0, .08, .655), M['solar'], .01, seg=1), beam((0, -.36, .6), (0, -.36, 1.05), .03, M['metal'], 8), rb((.30, .16, .15), (0, -.38, 1.10), M['white'], .04)]
    for s in (1, -1): o += [cyl(.045, .03, (s * .075, -.465, 1.10), M['screen'], (math.pi / 2, 0, 0), 14), tube('l', [(s * .34, -.42, .20), (s * .37, -.2, .46), (s * .37, .1, .36), (s * .34, .42, .20)], .025, M['metal'], seg=6), rb((.03, .5, .05), (s * .325, 0, .50), M['orange'], .005)]
    for s in (1, -1):
        for y in (-.42, 0, .42): o += [cyl(.17, .12, (s * .42, y, .17), M['dark'], (0, math.pi / 2, 0), 18), cyl(.08, .13, (s * .42, y, .17), M['metal'], (0, math.pi / 2, 0), 12)]
    ex('bot', o, .5, 0)
    # helium-3 crystal cluster
    bm = bmesh.new()
    for a, t, h, w in ((0, 0, 1.0, .19), (.6, .42, .72, .13), (2.4, .5, .62, .12), (4.1, .46, .8, .14), (5.3, .62, .45, .10)):
        ax = Vector((math.cos(a) * math.sin(t), math.sin(a) * math.sin(t), math.cos(t))); u = ax.orthogonal().normalized(); v = ax.cross(u); lo = [bm.verts.new(u * math.cos(k * TAU / 6) * w * .8 + v * math.sin(k * TAU / 6) * w * .8 - ax * .1) for k in range(6)]; hi = [bm.verts.new(ax * h * .74 + u * math.cos(k * TAU / 6) * w + v * math.sin(k * TAU / 6) * w) for k in range(6)]; tp = bm.verts.new(ax * h + u * w * .2)
        for k in range(6): bm.faces.new((lo[k], lo[(k + 1) % 6], hi[(k + 1) % 6], hi[k])); bm.faces.new((hi[k], hi[(k + 1) % 6], tp))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('x'); bm.to_mesh(me); bm.free(); me.materials.append(M['blue']); K.export(P, 'he3', K.link(me)); clear()
    # rocks, three kinds
    for i in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); q = bpy.context.object
        for v in q.data.vertices:
            p = v.co.copy(); d = .30 * noise.noise(p * 1.1 + Vector((i * 9, 0, 0))) + .16 * noise.noise(p * 2.6 + Vector((0, i * 5, 0))); c = noise.cell(p * 1.3 + Vector((i, i, 0))) * .10; v.co = p * (1 + d + c); v.co.z *= .74
        for f in q.data.polygons: f.use_smooth = True
        q.data.materials.append(M['soil']); ex('rock%d' % i, [K.shade_auto(q, 38)], 1.0, -.45, 30)
    for i in range(3):      # and their light twins for pebbles
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); q = bpy.context.object
        for v in q.data.vertices: p = v.co.copy(); v.co = p * (1 + .30 * noise.noise(p * 1.1 + Vector((i * 9, 0, 0))) + .14 * noise.noise(p * 2.6 + Vector((0, i * 5, 0)))); v.co.z *= .74
        for f in q.data.polygons: f.use_smooth = True
        q.data.materials.append(M['soil']); ex('rock%ds' % i, [q], 1.0, -.45, 24)
    # a game screen: frame and picture (the picture has UVs)
    o = [rb((5.3, .35, .25), (0, 0, .55), M['panel'], .05), rb((.25, .35, 3.9), (-2.62, 0, 2.4), M['white'], .05), rb((.25, .35, 3.9), (2.62, 0, 2.4), M['white'], .05), rb((5.5, .35, .30), (0, 0, 4.40), M['white'], .05), rb((5.0, .12, 3.6), (0, .10, 2.45), M['dark'], .02)]
    for s in (1, -1): o += [beam((s * 2.3, .1, 1.6), (s * 2.3, 1.9, .1), .08, M['metal'], 8), cyl(.35, .1, (s * 2.3, 1.9, .06), M['panel'], seg=18), rb((.5, 1.2, .18), (s * 2.62, 0, .09), M['panel'], .04)]
    o.append(rb((5.0, .03, .06), (0, -.18, .70), M['glow'], .01, seg=1))
    ex('frame', o, 1.0, 0)


for f in (suit, rover, hab, lock, dome, dish, tower, solar, lander, small): f()
K.write(P, OUT, 'the Entekhab world: astronaut, rover, Moon base')
