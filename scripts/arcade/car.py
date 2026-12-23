"""entekhab.net · Bitcoin Arcade — «ROJ», the racing coupe of Halving Pass (an original design). Author: Omid Dabbaghchi Mokri
Run: python3 car.py <out.js> [preview.png]"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Matrix, Vector
import pack as K

FA, RA, WR, HW = -1.32, 1.34, .345, .80      # front axle, rear axle, wheel radius, half track (y runs nose → tail)


def outward(bm, ref):
    '''every face looks out: one winding for the whole shell, then flipped if it points in'''
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(f.normal.dot(ref(f.calc_center_median())) * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)


def loft(name, st, mats, crease=(), sub=2, cap=True):
    """st = [(y, [(x, z)…])]; the half section goes from the floor up and over to the centre line; mirrored in x"""
    bm = bmesh.new(); cr = bm.edges.layers.float.new('crease_edge'); rows = []
    for y, sec in st:
        rows.append([bm.verts.new((x, y, z)) for x, z in sec])
    n = len(st[0][1])
    for i in range(len(rows) - 1):
        for j in range(n - 1):
            f = bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j])); f.material_index = mats(i, j) if callable(mats) else 0
    if cap:
        for r, fl in ((rows[0], False), (rows[-1], True)):
            base = [bm.verts.new((0, v.co.y, v.co.z)) if v.co.x > 1e-6 else v for v in r]
            for j in range(n - 1):
                q = [r[j], base[j], base[j + 1], r[j + 1]]; q = [v for k, v in enumerate(q) if v not in q[:k]]
                if len(q) > 2:
                    bm.faces.new(q if not fl else q[::-1])
    bm.edges.ensure_lookup_table()
    for kind, i, w in crease:
        for e in bm.edges:
            a, b = e.verts
            for r_i, r in enumerate(rows):
                for j, v in enumerate(r):
                    if v is a or v is b:
                        o = b if v is a else a
                        if kind == 'row' and j == i and any(o is rr[j] for rr in rows): e[cr] = w
                        if kind == 'st' and r_i == i and o in r: e[cr] = w
    outward(bm, lambda c: Vector((c.x, 0, c.z - .5)))
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = K.link(me, name)
    K.mods(o, ('MIRROR', dict(use_axis=(True, False, False), use_clip=True, merge_threshold=.0005)), ('SUBSURF', dict(levels=sub, render_levels=sub)))
    return o


def box(name, size, loc, mat, bev=.012, rot=(0, 0, 0), seg=2, mirror=False):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat); K.mods(o, ('BEVEL', dict(width=bev, segments=seg)))
    if mirror:
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); K.mods(o, ('MIRROR', dict(use_axis=(True, False, False))))
    return o


def cyl(name, r, d, loc, mat, rot=(0, math.pi / 2, 0), seg=40, bev=0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=seg); o = bpy.context.object; o.name = name; o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat)
    if bev: K.mods(o, ('BEVEL', dict(width=bev, segments=2, limit_method='ANGLE')))
    return o


def cut(o, c):
    m = o.modifiers.new('cut', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; c.hide_render = True; c.hide_viewport = True


def build():
    K.reset(); M = {n: K.mat(n, c) for n, c in dict(paint=(.9, .35, .05), black=(.02, .02, .022), glass=(.01, .012, .016), rim=(.55, .55, .58), tire=(.015, .015, .016), head=(1, 1, 1), tail=(1, .05, .02), glow=(1, .55, .1)).items()}
    # half sections: 0 floor edge, 1 rocker, 2 lower side, 3 waist crease, 4 shoulder, 5 deck edge, 6 deck mid, 7 centre
    S = [
        (-2.24, [(.50, .17), (.60, .20), (.64, .27), (.64, .36), (.60, .43), (.46, .47), (.24, .485), (0, .49)]),
        (-2.12, [(.70, .13), (.80, .16), (.85, .27), (.86, .39), (.80, .49), (.60, .535), (.30, .545), (0, .55)]),
        (-1.86, [(.80, .12), (.88, .16), (.93, .29), (.955, .48), (.89, .66), (.64, .635), (.32, .625), (0, .625)]),
        (-1.56, [(.82, .12), (.90, .16), (.95, .32), (.985, .58), (.91, .80), (.65, .715), (.33, .69), (0, .69)]),
        (-1.18, [(.82, .12), (.90, .16), (.95, .33), (.985, .60), (.915, .845), (.65, .765), (.33, .745), (0, .745)]),
        (-.80, [(.82, .12), (.89, .16), (.925, .32), (.945, .56), (.90, .79), (.68, .785), (.35, .79), (0, .795)]),
        (-.35, [(.82, .12), (.88, .16), (.885, .31), (.90, .53), (.885, .74), (.70, .80), (.36, .82), (0, .825)]),
        (.25, [(.82, .12), (.88, .16), (.885, .32), (.905, .55), (.895, .765), (.70, .82), (.36, .84), (0, .845)]),
        (.75, [(.82, .12), (.89, .16), (.91, .33), (.94, .58), (.935, .80), (.72, .845), (.36, .86), (0, .865)]),
        (1.10, [(.82, .13), (.90, .17), (.955, .35), (.99, .62), (.96, .835), (.73, .865), (.37, .875), (0, .88)]),
        (1.50, [(.82, .15), (.90, .19), (.96, .37), (.995, .64), (.95, .845), (.73, .875), (.37, .885), (0, .888)]),
        (1.86, [(.80, .19), (.88, .24), (.93, .40), (.965, .63), (.93, .835), (.73, .885), (.37, .90), (0, .905)]),
        (2.12, [(.76, .27), (.84, .32), (.88, .45), (.91, .63), (.89, .82), (.72, .905), (.37, .925), (0, .93)]),
        (2.20, [(.74, .30), (.81, .35), (.85, .47), (.87, .63), (.86, .80), (.70, .87), (.36, .89), (0, .895)]),
    ]
    body = loft('body', S, 0, crease=[('row', 3, .62), ('row', 4, .35), ('row', 0, .9), ('st', 12, .85), ('st', 13, .9), ('st', 0, .4)], sub=2); body.data.materials.append(M['paint'])
    for y in (FA, RA):
        for s in (1, -1):
            c = cyl('arch', .392, .50, (s * .88, y, WR + .008), M['black'], seg=48); cut(body, c)
    # intakes in the nose and behind the door, and the rear mesh panel
    for x, y, z, sz, r in ((.56, -2.16, .27, (.40, .34, .13), .25), (0, -2.24, .24, (.50, .22, .10), 0), (.95, .78, .55, (.26, .46, .15), 0), (0, 2.22, .50, (1.28, .16, .17), 0)):
        for s in ((1, -1) if x else (1,)):
            bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.object; c.scale = sz; c.location = (x * s, y, z); c.rotation_euler = (0, 0, -r * s + (.18 * s if y > .5 and x else 0)); c.data.materials.append(M['black']); cut(body, c)
    K.shade_auto(body, 32)
    # cabin: one dark canopy with a painted roof blade
    G = [
        (-.78, [(.60, .74), (.56, .77), (.48, .79), (.26, .80), (0, .802)]),
        (-.52, [(.72, .74), (.70, .82), (.60, .88), (.32, .915), (0, .925)]),
        (-.10, [(.77, .75), (.735, .90), (.62, 1.035), (.33, 1.085), (0, 1.095)]),
        (.36, [(.78, .76), (.735, .93), (.62, 1.10), (.33, 1.155), (0, 1.165)]),
        (.80, [(.77, .78), (.71, .93), (.59, 1.09), (.32, 1.15), (0, 1.16)]),
        (1.24, [(.70, .80), (.63, .91), (.51, 1.02), (.28, 1.075), (0, 1.085)]),
        (1.66, [(.56, .83), (.50, .89), (.40, .945), (.22, .975), (0, .98)]),
        (1.95, [(.40, .86), (.36, .885), (.28, .905), (.15, .915), (0, .918)]),
    ]
    cab = loft('cab', G, lambda i, j: 1 if 2 <= i <= 4 and j == 3 else 0, crease=[('row', 2, .35)], sub=2, cap=False); cab.data.materials.append(M['glass']); cab.data.materials.append(M['paint']); K.shade_auto(cab, 50)
    ob = [body, cab]
    # inner arches, floor
    for y in (FA, RA):
        ob.append(box('well', (1.74, .80, .36 if y < 0 else .50), (0, y, .37 if y < 0 else .43), M['black'], .02))
    ob.append(box('floor', (1.60, 4.0, .10), (0, 0, .17), M['black'], .02)); ob.append(box('core', (1.30, 3.9, .34), (0, .05, .42), M['black'], .02))
    # splitter, skirts, diffuser, wing
    ob.append(box('split', (1.62, .34, .022), (0, -2.12, .105), M['black'], .008)); ob.append(box('skirt', (.09, 1.76, .06), (.885, .02, .125), M['black'], .02, mirror=True))
    ob.append(box('diff', (1.34, .42, .05), (0, 2.06, .235), M['black'], .01, rot=(.32, 0, 0)))
    for x in (.16, .46): ob.append(box('fin', (.016, .40, .13), (x, 2.08, .215), M['black'], .004, rot=(.1, 0, 0), mirror=True))
    ob.append(box('wing', (1.66, .27, .026), (0, 2.12, 1.10), M['black'], .012, rot=(-.10, 0, 0))); ob.append(box('wl', (.022, .20, .20), (.52, 2.06, 1.0), M['black'], .006, rot=(-.2, 0, 0), mirror=True)); ob.append(box('wp', (.016, .30, .13), (.835, 2.12, 1.08), M['paint'], .006, mirror=True))
    # mirrors
    ob.append(box('mir', (.17, .10, .085), (1.0, -.36, .875), M['paint'], .03, rot=(0, .06, .14), seg=3, mirror=True)); ob.append(box('mirs', (.15, .03, .022), (.90, -.35, .835), M['black'], .006, mirror=True))
    # everything that lies on the skin is laid there by ray casting: light strips, panel gaps, emblem
    from mathutils.bvhtree import BVHTree
    skin = K.evaluate(body); tree = BVHTree.FromPolygons([v.co for v in skin.vertices], [tuple(p.vertices) for p in skin.polygons])

    def lay(name, pts, w, mat, view, lift=.004, mirror=True, sub=10, taper=False):
        '''pts in the plane seen from view: 'f' (x,z) from the front, 'r' (x,z) from behind, 's' (y,z) from the side, 't' (x,y) from above'''
        P = []
        for i in range(len(pts) - 1):
            for k in range(sub + (i == len(pts) - 2)): P.append(Vector(pts[i]).lerp(Vector(pts[i + 1]), k / sub))
        L = []; n = len(P); vs = []; fs = []
        for i, p in enumerate(P):
            t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); q = Vector((-t.y, t.x)) * w * .5 * (1 if not taper else (.25 + .75 * math.sin(math.pi * min(1, (i + .5) / n * 1.0))))
            row = []
            for e in (p - q, p + q):
                o, d = {'f': (Vector((e.x, -4, e.y)), Vector((0, 1, 0))), 'r': (Vector((e.x, 4, e.y)), Vector((0, -1, 0))), 's': (Vector((3, e.x, e.y)), Vector((-1, 0, 0))), 't': (Vector((e.x, e.y, 3)), Vector((0, 0, -1)))}[view]
                h, nn, _, _ = tree.ray_cast(o, d)
                if h is None: row = None; break
                if nn.dot(d) > 0: nn = -nn
                row.append(h + nn * lift)
            if row is None: L.append(None); continue
            L.append(len(vs)); vs.extend(row)
        for i in range(n - 1):
            if L[i] is not None and L[i + 1] is not None: fs.append((L[i], L[i + 1], L[i + 1] + 1, L[i] + 1))
        me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update(); o = K.link(me, name); me.materials.append(mat); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        ref = {'f': Vector((0, -1, 0)), 'r': Vector((0, 1, 0)), 's': Vector((1, 0, 0)), 't': Vector((0, 0, 1))}[view]
        if bm.faces and sum(f.normal.dot(ref) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        if mirror: K.mods(o, ('MIRROR', dict(use_axis=(True, False, False))))
        ob.append(o); return o
    lay('hl', [(.44, .425), (.66, .455), (.80, .52)], .030, M['head'], 'f', .006); lay('hl2', [(.80, .52), (.865, .47), (.875, .38)], .016, M['head'], 'f', .006); lay('hlb', [(.43, .425), (.66, .455), (.82, .525)], .085, M['black'], 'f', .003)
    lay('tl', [(0, .765), (.45, .770), (.80, .755)], .030, M['tail'], 'r', .007); lay('tl2', [(.80, .762), (.845, .70), (.845, .60)], .024, M['tail'], 'r', .007); lay('tlb', [(0, .74), (.45, .745), (.83, .72)], .13, M['black'], 'r', .003)
    lay('emb', [(-.05, .845), (.05, .845)], .10, M['glow'], 'r', .008, mirror=False, sub=3)
    gap = .008
    for q in ([(-.74, .30), (-.70, .60), (-.62, .765)], [(-.74, .30), (-.60, .205), (.36, .205)], [(.36, .205), (.60, .40), (.66, .62), (.56, .80)]): lay('door', q, gap, M['black'], 's', .0025)
    lay('hood', [(.60, -1.78), (.62, -1.2), (.585, -.74)], gap, M['black'], 't', .0025); lay('hood2', [(0, -1.90), (.40, -1.88), (.60, -1.78)], gap, M['black'], 't', .0025); lay('trunk', [(.66, 1.52), (.64, 1.98), (0, 2.03)], gap, M['black'], 't', .0025)
    for i in range(3): lay('vent', [(.24, -1.16 + i * .085), (.42, -1.19 + i * .085)], .034, M['black'], 't', .003)
    lay('stripe', [(.10, -2.1), (.10, -.80)], .055, M['black'], 't', .002)
    ob.append(box('mesh', (1.22, .03, .15), (0, 2.13, .50), M['black'], .004)); ob.append(box('fog', (.20, .03, .02), (0, 2.13, .325), M['tail'], .006))
    for s in (1, -1): ob.append(cyl('exh', .048, .12, (s * .40, 2.16, .40), M['rim'], rot=(math.pi / 2, 0, 0), seg=20, bev=.008))
    return ob, M


def wheel(M):
    ob = []; bm = bmesh.new(); prof = [(.235, -.125), (.300, -.135), (.335, -.118), (.345, -.085), (.345, .085), (.335, .118), (.300, .135), (.235, .125)]; n = 44; rg = []
    for i in range(n):
        a = i / n * 2 * math.pi; rg.append([bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for r, x in prof])
    for i in range(n):
        for j in range(len(prof) - 1): bm.faces.new((rg[i][j], rg[i][j + 1], rg[(i + 1) % n][j + 1], rg[(i + 1) % n][j]))
    outward(bm, lambda c: Vector((0, c.y, c.z))); me = bpy.data.meshes.new('tire'); bm.normal_update(); bm.to_mesh(me); bm.free(); t = K.link(me, 'tire'); me.materials.append(M['tire']); K.shade_auto(t, 40); ob.append(t)
    bpy.ops.mesh.primitive_torus_add(major_radius=.236, minor_radius=.014, major_segments=44, minor_segments=8, rotation=(0, math.pi / 2, 0), location=(.118, 0, 0)); o = bpy.context.object; o.data.materials.append(M['rim']); K.shade_auto(o, 60); ob.append(o)
    ob.append(cyl('barrel', .232, .2, (0, 0, 0), M['black'], seg=32)); ob.append(cyl('disc', .165, .03, (.075, 0, 0), M['rim'], seg=30)); ob.append(cyl('hub', .045, .06, (.125, 0, 0), M['rim'], seg=20, bev=.01))
    for i in range(10):
        a = i / 10 * 2 * math.pi + (.13 if i % 2 else -.13); bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (.022, .026, .2); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(M['rim']); K.mods(o, ('BEVEL', dict(width=.006, segments=1))); o.matrix_world = Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((.122, 0, .132)) @ Matrix.Rotation(-.10, 4, 'Y'); ob.append(o)
    return ob


def preview(path, obs, wh):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 28; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 1100, 520
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    for m in bpy.data.materials:
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        if b: b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Roughness'].default_value = .22 if m.name in ('paint', 'glass') else .5; b.inputs['Metallic'].default_value = 1 if m.name == 'rim' else .3 if m.name == 'paint' else 0
        if m.name in ('head', 'tail', 'glow'): b.inputs['Emission Color'].default_value = m.diffuse_color; b.inputs['Emission Strength'].default_value = 4
    for y in (FA, RA):
        for s in (1, -1):
            for o in wh:
                c = o.copy(); K.link(c); c.matrix_world = Matrix.Translation((s * HW, y, WR)) @ (Matrix.Rotation(math.pi, 4, 'Z') if s < 0 else Matrix.Identity(4)) @ o.matrix_world
    for o in wh: o.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=40); g = bpy.context.object; g.data.materials.append(K.mat('gnd', (.18, .18, .19)))
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; l.angle = .05; so = K.link(l, 's'); so.rotation_euler = (.8, .3, .6); cam = bpy.data.cameras.new('c'); cam.lens = 52; co = K.link(cam, 'c'); sc.camera = co
    for i, (p, t) in enumerate([((5.2, -5.6, 1.7), (0, -.1, .55)), ((4.4, 6.2, 2.0), (0, .3, .55)), ((7.6, .1, 1.0), (0, .05, .6))]):
        co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = path.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    p = []; ob, M = build(); K.export(p, 'body', ob, ao=dict(dist=1.1, rays=40, ground=0, power=.9), extra={'fa': FA, 'ra': RA, 'wr': WR, 'hw': HW}); wh = wheel(M); K.export(p, 'wheel', wh, ao=dict(dist=.3, rays=24)); K.write(p, sys.argv[1], 'the ROJ coupe')
    if len(sys.argv) > 2: preview(sys.argv[2], ob, wh)
