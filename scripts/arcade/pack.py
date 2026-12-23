"""entekhab.net · Bitcoin Arcade — writes Blender meshes as small, offline-friendly .js packs for assets/arcade/core.js unpack().
Author: Omid Dabbaghchi Mokri
Positions are quantised to 14 bits, normals to octahedral bytes, colours (baked light) to bytes, then delta + gzip + base64."""
import base64, gzip, json, math, random, struct
import numpy as np

try:
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
except ImportError:      # the pure-numpy part also works outside Blender
    bpy = None

AUTHOR = "Omid Dabbaghchi Mokri"


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb=(.8, .8, .8)):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    return m


def link(me_or_ob, name=None):
    ob = me_or_ob if isinstance(me_or_ob, bpy.types.Object) else bpy.data.objects.new(name or me_or_ob.name, me_or_ob)
    if ob.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(ob)
    return ob


def mods(ob, *specs):
    """mods(ob, ('BEVEL', dict(width=.02, segments=2)), …)"""
    for kind, kw in specs:
        m = ob.modifiers.new(kind.title(), kind)
        for k, v in kw.items():
            setattr(m, k, v)
    return ob


def evaluate(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    me.transform(ob.matrix_world)
    if ob.matrix_world.determinant() < 0:
        me.flip_normals()
    return me


def arrays(me, uv=False, color=None):
    """triangles split into unique (position, normal, uv, colour) corners, one index range per material slot"""
    me.calc_loop_triangles()
    nl = len(me.loops)
    lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
    tl = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tl)
    tm = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', tm)
    P, N = co[lv], no
    U = None
    if uv and me.uv_layers.active:
        U = np.empty(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', U); U = U.reshape(-1, 2)
    Cl = None
    if color is not None:
        Cl = np.asarray(color, np.float32)
        Cl = Cl[lv] if len(Cl) == len(me.vertices) else Cl
        if Cl.ndim == 1:
            Cl = Cl[:, None]
    order = np.argsort(tm, kind='stable'); tl = tl.reshape(-1, 3)[order].ravel(); tm = tm[order]
    groups = []
    for m in np.unique(tm):
        i = np.nonzero(tm == m)[0]
        groups.append([int(i[0]) * 3, len(i) * 3, int(m)])
    return P, N, U, Cl, tl, groups


def oct_enc(n):
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    s = np.abs(n).sum(1, keepdims=True); p = n[:, :2] / s
    neg = n[:, 2] < 0
    sg = np.where(p >= 0, 1, -1)
    p[neg] = ((1 - np.abs(p[:, ::-1])) * sg)[neg]
    return np.clip(np.round((p + 1) * 127.5), 0, 255).astype(np.uint8)


def add_mesh(pack, name, P, N, U, Cl, tri, groups, mats=None, bits=14, extra=None, yup=True):
    if yup:      # Blender z-up → three.js y-up
        P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    lo = P.min(0); ext = np.maximum(P.max(0) - lo, 1e-6); m = (1 << bits) - 1
    q = np.round((P - lo) / ext * m).astype(np.int64)
    oc = oct_enc(N)
    key = [q, oc.astype(np.int64)]
    uq = None
    if U is not None:
        ulo = U.min(0); uext = np.maximum(U.max(0) - ulo, 1e-6); uq = np.round((U - ulo) / uext * 4095).astype(np.int64); key.append(uq)
    cq = None
    if Cl is not None:
        cq = np.clip(np.round(np.sqrt(np.clip(Cl, 0, 1)) * 255), 0, 255).astype(np.int64)
        cq = (cq // 3) * 3; key.append(cq)
    K = np.concatenate(key, 1)
    used = np.unique(tri); remap = np.full(len(P), -1, np.int64)
    _, first, inv = np.unique(K[used], axis=0, return_index=True, return_inverse=True)
    remap[used] = inv.ravel(); idx = remap[tri]; src = used[first]
    # order vertices by first use: deltas stay small and the index stream becomes "highest so far minus index"
    seen = np.full(len(src), -1, np.int64); order = []
    for i in idx:
        if seen[i] < 0:
            seen[i] = len(order); order.append(i)
    idx = seen[idx]; src = src[np.array(order)]
    q, oc = q[src], oc[src]
    n = len(src)
    out = bytearray()

    def planes16(a):
        for j in range(a.shape[1]):
            d = np.diff(a[:, j], prepend=0) & 65535
            out.extend((d & 255).astype(np.uint8).tobytes()); out.extend((d >> 8).astype(np.uint8).tobytes())

    def planes8(a):
        for j in range(a.shape[1]):
            d = np.diff(a[:, j].astype(np.int64), prepend=0) & 255
            out.extend(d.astype(np.uint8).tobytes())
    planes16(q); planes8(oc)
    h = {'n': name, 'v': n, 'i': len(idx), 'q': [round(float(x), 5) for x in lo] + [float('%.8g' % (e / m)) for e in ext]}
    if cq is not None:
        planes8(cq[src]); h['c'] = cq.shape[1]
    if uq is not None:
        planes16(uq[src]); h['u'] = [round(float(ulo[0]), 5), round(float(ulo[1]), 5), float('%.8g' % (uext[0] / 4095)), float('%.8g' % (uext[1] / 4095))]
    hi = 0; dl = np.empty(len(idx), np.int64)
    for k, i in enumerate(idx):
        dl[k] = hi - i
        if i == hi:
            hi += 1
    for s in (0, 8, 16):
        out.extend(((dl >> s) & 255).astype(np.uint8).tobytes())
    if groups and len(groups) > 1 or mats:
        h['g'] = groups; h['mats'] = mats or []
    if extra:
        h['x'] = extra
    pack.append((h, bytes(out)))
    return n, len(idx) // 3


def write(pack, path, note):
    head = json.dumps({'m': [h for h, _ in pack]}, separators=(',', ':')).encode()
    raw = struct.pack('<I', len(head)) + head + b''.join(b for _, b in pack)
    gz = gzip.compress(raw, 9, mtime=0)
    with open(path, 'w') as f:
        f.write(f"/* entekhab.net · Bitcoin Arcade — {note}. Author: {AUTHOR}. Made by scripts/arcade/ (Blender), read by core.js unpack(). */\nexport default '{base64.b64encode(gz).decode()}';\n")
    print('PACK', path.split('/')[-1], 'gz', len(gz), 'raw', len(raw), [(h['n'], h['v'], h['i'] // 3) for h, _ in pack])


def bake_ao(me, dist=2.0, rays=48, ground=None, power=1.0, others=(), seed=3):
    """ambient occlusion per vertex by ray casting; ground = z of a floor that also blocks light"""
    V = [v.co.copy() for v in me.vertices]; polys = [tuple(p.vertices) for p in me.polygons]
    off = 0
    for o in others:
        off = len(V); V += [v.co.copy() for v in o.vertices]; polys += [tuple(i + off for i in p.vertices) for p in o.polygons]
    tree = BVHTree.FromPolygons(V, polys)
    rnd = random.Random(seed); dirs = []
    for i in range(rays):      # cosine-ish hemisphere, fixed for all vertices
        a = i * 2.399963; r = math.sqrt((i + .5) / rays); dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    out = np.ones(len(me.vertices), np.float32)
    for i, v in enumerate(me.vertices):
        n = v.normal
        if n.length < .5:
            continue
        t = n.orthogonal().normalized(); b = n.cross(t); o = v.co + n * .004 * max(dist, .3); hit = 0.0
        for x, y, z in dirs:
            d = t * x + b * y + n * z
            loc, _, _, ds = tree.ray_cast(o, d, dist)
            if loc is not None:
                hit += 1 - (ds / dist) * .6
            elif ground is not None and d.z < -1e-3:
                k = (ground - o.z) / d.z
                if 0 < k < dist:
                    hit += 1 - (k / dist) * .6
        out[i] = max(0.0, 1 - hit / rays) ** power
    return out


def export(pack, name, obs, uv=False, ao=None, tint=None, bits=14, extra=None):
    """joins evaluated objects into one mesh of the pack; ao = kwargs of bake_ao; tint(me) → per-vertex rgb"""
    obs = obs if isinstance(obs, (list, tuple)) else [obs]
    mes = [evaluate(o) for o in obs]
    names = []; allm = []
    for me in mes:
        idx = []
        for m in (me.materials or [None]):
            nm = m.name if m else 'default'
            if nm not in names:
                names.append(nm)
            idx.append(names.index(nm))
        allm.append(idx or [0])
    import bmesh
    bm = bmesh.new()
    for me, idx in zip(mes, allm):
        tmp = bmesh.new(); tmp.from_mesh(me)
        for f in tmp.faces:
            f.material_index = idx[min(f.material_index, len(idx) - 1)]
        t = bpy.data.meshes.new('t'); tmp.to_mesh(t); tmp.free()
        if me.has_custom_normals:
            pass
        bm.from_mesh(t)
    if len(mes) == 1:
        joined = mes[0]
        for p in joined.polygons:
            p.material_index = allm[0][min(p.material_index, len(allm[0]) - 1)]
    else:
        joined = bpy.data.meshes.new(name); bm.to_mesh(joined)
        for nm in names:
            joined.materials.append(bpy.data.materials.get(nm))
    bm.free(); joined.update()
    c = None
    if ao is not None:
        c = bake_ao(joined, **ao)
    if tint is not None:
        rgb = np.asarray(tint(joined), np.float32); c = rgb * c[:, None] if c is not None else rgb
    P, N, U, Cl, tri, gr = arrays(joined, uv, c)
    r = add_mesh(pack, name, P, N, U, Cl, tri, gr, names if len(names) > 1 or names != ['default'] else None, bits, extra)
    print('  mesh', name, 'verts/tris', r)
    return joined


def shade_auto(ob, deg=35):
    me = ob.data
    for p in me.polygons:
        p.use_smooth = True
    m = ob.modifiers.new('EdgeSplit', 'EDGE_SPLIT'); m.split_angle = math.radians(deg); m.use_edge_sharp = True
    return ob
