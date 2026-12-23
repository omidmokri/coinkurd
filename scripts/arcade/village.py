"""entekhab.net · Bitcoin Arcade — Newroz Torch: the runner in Kurdish dress (moving parts), windows, doors, braziers, beacon.
Author: Omid Dabbaghchi Mokri. Run: python3 village.py <out.js> [preview.png]"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Matrix, Vector
import pack as K

R = random.Random(4)


def rings(name, st, mat, n=14, sub=1, cap=True, mats=None, wob=0.0):
    """st = [(z, rx, ry, cx, cy)]: ellipses stacked along z"""
    bm = bmesh.new(); L = []
    for i, (z, rx, ry, cx, cy) in enumerate(st):
        L.append([bm.verts.new((cx + rx * math.cos(a) * (1 + wob * math.sin(a * 5 + i * 1.7)), cy + ry * math.sin(a) * (1 + wob * math.cos(a * 4 + i)), z)) for a in [k / n * 2 * math.pi for k in range(n)]])
    for i in range(len(L) - 1):
        for k in range(n):
            f = bm.faces.new((L[i][k], L[i][(k + 1) % n], L[i + 1][(k + 1) % n], L[i + 1][k]))
            if mats: f.material_index = mats(i)
    if cap:
        bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = K.link(me, name)
    for m in (mat if isinstance(mat, list) else [mat]): me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    if sub: K.mods(o, ('SUBSURF', dict(levels=sub, render_levels=sub)))
    return o


def box(name, size, loc, mat, bev=.012, rot=(0, 0, 0), seg=1):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat); K.mods(o, ('BEVEL', dict(width=bev, segments=seg)))
    return o


def cyl(name, r, d, loc, mat, rot=(0, 0, 0), seg=10, r2=None):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r if r2 is None else r2, depth=d, vertices=seg); o = bpy.context.object; o.name = name; o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat); K.shade_auto(o, 50); return o


def person(M):
    """each part has its joint at the origin; facing −y"""
    P = {}
    P['torso'] = [rings('bag', [(-.41, .05, .06, 0, .008), (-.35, .135, .135, 0, .006), (-.25, .200, .172, 0, .004), (-.14, .218, .182, 0, .002), (-.04, .202, .168, 0, 0), (.02, .182, .150, 0, 0)], M['cloth'], n=16, wob=.02), rings('t', [(-.10, .165, .135, 0, 0), (-.02, .180, .146, 0, 0), (.06, .175, .14, 0, 0), (.09, .172, .138, 0, 0), (.20, .178, .138, 0, 0), (.32, .20, .145, 0, .005), (.43, .215, .14, 0, .01), (.49, .19, .12, 0, .012), (.525, .10, .085, 0, .01), (.56, .062, .062, 0, 0)], [M['cloth'], M['sash'], M['vest']], mats=lambda i: 0 if i < 1 else 1 if i < 4 else 2),
                  rings('s1', [(.005, .186, .152, 0, 0), (.02, .194, .160, 0, 0), (.038, .186, .152, 0, 0)], M['sash'], n=16, cap=False), rings('s2', [(.048, .181, .147, 0, 0), (.063, .189, .155, 0, 0), (.080, .180, .146, 0, 0)], M['sash'], n=16, cap=False)]
    P['head'] = [rings('h', [(-.06, .052, .055, 0, .005), (.02, .058, .064, 0, 0), (.06, .070, .085, 0, -.012), (.12, .078, .098, 0, -.008), (.17, .078, .098, 0, 0), (.22, .062, .08, 0, .005)], M['skin']),
                 rings('sc', [(.115, .094, .112, 0, .008), (.135, .112, .128, 0, .008), (.165, .118, .134, 0, .010), (.195, .112, .128, 0, .012), (.225, .098, .115, 0, .012), (.25, .078, .09, 0, .010), (.272, .03, .035, 0, .008)], M['scarf'], n=16, wob=.035),
                 rings('sd', [(.18, .05, .022, .02, .128), (.08, .062, .024, .02, .142), (-.04, .055, .018, .02, .135), (-.12, .035, .010, .02, .125)], M['scarf'], n=8), rings('ns', [(.075, .006, .006, 0, -.098), (.09, .013, .016, 0, -.104), (.125, .007, .008, 0, -.094)], M['skin'], n=8)]
    P['uarm'] = [rings('u', [(.03, .055, .055, 0, 0), (-.02, .070, .070, 0, 0), (-.12, .064, .066, 0, 0), (-.22, .058, .060, 0, 0), (-.29, .048, .050, 0, 0)], M['cloth'])]
    P['farm'] = [rings('f', [(.02, .050, .050, 0, 0), (-.05, .056, .056, 0, 0), (-.15, .054, .054, 0, 0), (-.20, .060, .060, 0, 0), (-.215, .036, .036, 0, 0)], M['cloth']), rings('hd', [(-.20, .026, .024, 0, 0), (-.235, .036, .028, 0, -.004), (-.275, .038, .030, 0, -.008), (-.305, .024, .022, 0, -.012)], M['skin'], n=10)]
    P['thigh'] = [rings('th', [(.10, .09, .11, 0, 0), (.04, .128, .142, 0, 0), (-.10, .142, .150, 0, 0), (-.24, .138, .142, 0, .002), (-.38, .134, .136, 0, .002), (-.46, .124, .126, 0, 0), (-.51, .05, .05, 0, 0)], M['cloth'], wob=.03)]
    P['shin'] = [rings('sh', [(.10, .07, .07, 0, 0), (.06, .124, .126, 0, 0), (-.02, .134, .136, 0, 0), (-.13, .126, .128, 0, 0), (-.23, .104, .108, 0, 0), (-.305, .072, .078, 0, 0), (-.345, .050, .054, 0, 0)], M['cloth'], wob=.03),
                 rings('ft', [(-.345, .036, .040, 0, 0), (-.372, .044, .062, 0, -.018), (-.402, .048, .112, 0, -.048), (-.424, .050, .120, 0, -.052), (-.432, .044, .112, 0, -.052)], M['shoe'], n=12)]
    P['torch'] = [cyl('st', .017, .62, (0, 0, .05), M['wood'], seg=8, r2=.022), rings('wr', [(.29, .024, .024, 0, 0), (.32, .046, .046, 0, 0), (.38, .052, .052, 0, 0), (.44, .046, .046, 0, 0), (.47, .022, .022, 0, 0)], M['char'], n=10, wob=.08)]
    return P


def build():
    K.reset(); M = {n: K.mat(n, c) for n, c in dict(cloth=(.28, .22, .15), vest=(.16, .11, .07), sash=(.45, .06, .05), scarf=(.8, .8, .8), skin=(.55, .34, .22), shoe=(.9, .88, .82), wood=(.25, .14, .07), char=(.05, .04, .035), blue=(.05, .32, .45), glass=(1, .6, .2), iron=(.05, .05, .055), stone=(.4, .37, .33), clay=(.55, .25, .13)).items()}
    P = person(M)
    # window: a wooden frame with six panes and small shutters, 0.95 × 1.25, standing on the wall plane y = 0 and looking to −y
    W = [box('fr', (.10, .09, 1.30), (s * .47, -.03, 0), M['blue'], .012) for s in (1, -1)] + [box('fr', (1.04, .09, .10), (0, -.03, s * .62), M['blue'], .012) for s in (1, -1)] + [box('mb', (.045, .06, 1.2), (0, -.02, 0), M['blue'], .006), box('mb', (.86, .06, .045), (0, -.02, .20), M['blue'], .006), box('mb', (.86, .06, .045), (0, -.02, -.20), M['blue'], .006)]
    W += [box('sill', (1.22, .20, .07), (0, -.07, -.70), M['stone'], .015), box('lin', (1.25, .12, .13), (0, -.03, .74), M['wood'], .015), box('pane', (.88, .02, 1.18), (0, .005, 0), M['glass'], .002)]
    W += [box('shut', (.42, .035, 1.18), (s * .73, -.09, 0), M['blue'], .008, rot=(0, 0, s * .28)) for s in (1, -1)]
    D = [box('df', (.12, .12, 2.12), (s * .56, -.03, 1.05), M['wood'], .012) for s in (1, -1)] + [box('dl', (1.36, .14, .16), (0, -.03, 2.14), M['wood'], .015), box('ds', (1.2, .34, .12), (0, -.12, .04), M['stone'], .02)] + [box('pl', (.24, .05, 2.02), (-.375 + i * .25, 0, 1.05), M['blue'], .01) for i in range(4)] + [box('ba', (.98, .03, .10), (0, -.035, z), M['wood'], .008) for z in (.4, 1.6)] + [cyl('kn', .035, .05, (.30, -.06, 1.0), M['iron'], rot=(math.pi / 2, 0, 0))]
    B = []
    for i in range(11):
        a = i / 11 * 2 * math.pi; B.append(box('bs', (.30, .24, .30 + R.uniform(-.03, .05)), (math.cos(a) * .47, math.sin(a) * .47, .15), M['stone'], .05, rot=(R.uniform(-.1, .1), R.uniform(-.1, .1), a + math.pi / 2), seg=2))
    for i in range(9):
        a = i / 9 * 2 * math.pi; B.append(cyl('lg', .05, .72, (math.cos(a) * .17, math.sin(a) * .17, .42), M['char'] if i % 3 else M['wood'], rot=(.55 * math.sin(a), -.55 * math.cos(a), a), seg=7))
    # the beacon: a man-high pyre of logs on a round stone hearth
    H = []
    for i in range(22):
        a = i / 22 * 2 * math.pi; H.append(box('hs', (.72, .55, .55 + R.uniform(-.08, .1)), (math.cos(a) * 2.35, math.sin(a) * 2.35, .25), M['stone'], .09, rot=(R.uniform(-.08, .08), R.uniform(-.08, .08), a + math.pi / 2), seg=2))
    for r, n, l, z, t in ((1.45, 20, 4.4, 1.9, .36), (.85, 13, 5.2, 2.4, .20)):
        for i in range(n):
            a = i / n * 2 * math.pi + r; H.append(cyl('lg', R.uniform(.085, .13), l * R.uniform(.88, 1.08), (math.cos(a) * r * .62, math.sin(a) * r * .62, z), M['wood'] if i % 4 else M['char'], rot=(-t * math.sin(a), t * math.cos(a), a), seg=8))
    J = [rings('j', [(0, .13, .13, 0, 0), (.06, .19, .19, 0, 0), (.24, .27, .27, 0, 0), (.42, .24, .24, 0, 0), (.54, .13, .13, 0, 0), (.60, .11, .11, 0, 0), (.64, .15, .15, 0, 0)], M['clay'], n=16)]
    C = [box('cr', (.98, .98, .98), (0, 0, .5), M['wood'], .02)] + [box('ce', (1.04, .10, .10), (0, s * .47, z), M['wood'], .012) for s in (1, -1) for z in (.05, .95)] + [box('ce', (.10, 1.04, .10), (s * .47, 0, z), M['wood'], .012) for s in (1, -1) for z in (.05, .95)] + [box('cv', (.10, .10, 1.0), (s * .47, t * .47, .5), M['wood'], .012) for s in (1, -1) for t in (1, -1)]
    return P, dict(window=W, door=D, brazier=B, beacon=H, jar=J, crate=C), M


def preview(path, P, S, M):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 1200, 560; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .65, .75, 1)
    for m in bpy.data.materials:
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        if b: b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Roughness'].default_value = .7
    def place(obs, mx):
        for o in obs: o.matrix_world = mx @ o.matrix_world
    T, Rt = Matrix.Translation, Matrix.Rotation
    place(P['torso'], T((0, 0, .95))); place(P['head'], T((0, 0, 1.50)))
    def dup(k, mx):
        for o in P[k]: c = o.copy(); K.link(c); c.matrix_world = mx @ o.matrix_world
    for s in (1, -1):
        a = .6 * s; h = T((s * .10, 0, .93)) @ Rt(a, 4, 'X'); dup('thigh', h); dup('shin', h @ T((0, 0, -.43)) @ Rt(-.9 if s < 0 else -.2, 4, 'X')); u = T((s * .235, 0, 1.39)) @ Rt(-a, 4, 'X') @ Rt(-s * .12, 4, 'Y'); dup('uarm', u); dup('farm', u @ T((0, 0, -.27)) @ Rt(1.0, 4, 'X'))
    for k in ('thigh', 'shin', 'uarm', 'farm'):
        for o in P[k]: o.hide_render = True
    x = 1.4
    for k in S: place(S[k], T((x + (2 if k == 'beacon' else 0), 0, .95 if k == 'window' else 0))); x += 1.7 if k != 'beacon' else 5.4
    bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(K.mat('g', (.3, .3, .3))); l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; so = K.link(l, 's'); so.rotation_euler = (.8, .2, .5); cam = bpy.data.cameras.new('c'); co = K.link(cam, 'c'); sc.camera = co
    for i, (p, t, f) in enumerate([((1.6, -3.0, 1.5), (0, 0, .95), 50), ((1.3, 3.2, 1.7), (0, 0, .95), 50), ((6, -13, 3.2), (6, 0, 1.3), 40)]):
        cam.lens = f; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = path.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)


def crowd(P):
    '''one light figure standing with a raised torch, for the people on the roofs'''
    T, Rt = Matrix.Translation, Matrix.Rotation; out = []
    def dup(k, mx):
        for o in P[k]:
            c = o.copy(); c.data = o.data.copy(); [c.modifiers.remove(m) for m in list(c.modifiers) if m.type in ('SUBSURF', 'EDGE_SPLIT')]; K.link(c); c.matrix_world = mx @ o.matrix_world; out.append(c)
    dup('torso', T((0, 0, .95))); dup('head', T((0, 0, 1.50)))
    for s in (1, -1):
        h = T((s * .10, 0, .93)) @ Rt(s * .05, 4, 'X'); dup('thigh', h); dup('shin', h @ T((0, 0, -.43)))
        u = T((s * .235, 0, 1.39)) @ Rt(-2.5 if s < 0 else .1, 4, 'X') @ Rt(-s * .12, 4, 'Y'); dup('uarm', u); dup('farm', u @ T((0, 0, -.27)) @ Rt(-.25 if s < 0 else -.3, 4, 'X'))
    dup('torch', T((-.27, -.20, 1.98))); return out


if __name__ == '__main__':
    P, S, M = build(); p = []
    for k, obs in P.items(): K.export(p, k, obs, ao=dict(dist=.25, rays=24))
    for k, obs in S.items(): K.export(p, k, obs, ao=dict(dist=.6 if k != 'beacon' else 1.6, rays=24, ground=0 if k in ('brazier', 'beacon', 'jar', 'crate', 'door') else None))
    K.export(p, 'crowd', crowd(P), ao=dict(dist=.25, rays=12))
    K.write(p, sys.argv[1], 'Newroz Torch: runner, windows, doors, fires')
    if len(sys.argv) > 2: preview(sys.argv[2], P, S, M)
