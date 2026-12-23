"""entekhab.net · Bitcoin Arcade — foliage atlas: fir bough, oak leaves, grass, poppies (Blender Cycles, no outside pictures).
Author: Omid Dabbaghchi Mokri. Run: python3 foliage.py <out.webp>
Atlas 2x2: channels R = light on the plant, G = snow (fir) or petal (poppy) mask, B = colour variation, A = shape."""
import math, os, random, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Vector
import pack as K

R = random.Random(11)
SZ = 512


def mesh(name, verts, faces, attr=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if attr is not None:
        a = me.color_attributes.new('v', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(attr, np.float32).ravel())
    return K.link(me, name)


class Leafs:
    def __init__(s): s.v, s.f, s.a = [], [], []
    def poly(s, pts, c):
        n = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(n, n + len(pts)))); s.a += [(*c, 1)] * len(pts)
    def blade(s, o, d, side, L, w, c, bend=0.0, seg=1):
        up = side.cross(d).normalized(); prev = None
        for i in range(seg + 1):
            t = i / seg; p = o + d * (L * t) + up * (bend * t * t * L); ww = w * (1 - t) ** .7 if seg > 1 else (w if i == 0 else 0)
            q = (p - side * ww, p + side * ww)
            if prev:
                s.poly([prev[0], prev[1], q[1], q[0]], c)
            prev = q


def scene(size=SZ):
    K.reset(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 110; sc.cycles.use_denoising = False
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = size; sc.view_settings.view_transform = 'Raw'
    w = bpy.data.worlds.new('w'); sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .62
    return sc


def cam(loc, look, size):
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = size; o = K.link(c, 'c'); o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    return o


def sun(rot, e):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = .3; o = K.link(l, 's'); o.rotation_euler = rot


def node_mat(name, emit=None):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial')
    if emit is None:
        d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (.8, .8, .8, 1); t = nt.nodes.new('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value = (.8, .8, .8, 1)
        x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = .25; nt.links.new(d.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], out.inputs[0])
    else:
        e = nt.nodes.new('ShaderNodeEmission')
        if emit == 'attr':
            a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'v'; nt.links.new(a.outputs['Color'], e.inputs[0])
        else:
            e.inputs[0].default_value = (*emit, 1)
        nt.links.new(e.outputs[0], out.inputs[0])
    return m


def render(sc):
    f = tempfile.mktemp('.exr'); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = f
    bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1]
    bpy.data.images.remove(im); os.remove(f); return a.copy()


def two_pass(sc, obs, gain=1.0):
    d = node_mat('d')
    for o in obs:
        o.data.materials.clear(); o.data.materials.append(d)
    A = render(sc); e = node_mat('e', 'attr'); sc.cycles.samples = 24; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    for o in obs:
        o.data.materials.clear(); o.data.materials.append(e)
    for o in list(sc.objects):
        if o.type == 'LIGHT':
            o.hide_render = True
    B = render(sc); al = A[..., 3:4]; k = np.maximum(al, 1e-3)
    L = A[..., :3].mean(-1, keepdims=True) / k * gain
    out = np.concatenate([np.clip(L, 0, 1), np.clip(B[..., 0:1] / k, 0, 1), np.clip(B[..., 1:2] / k, 0, 1), al], -1)
    # bleed the colour outwards so the mip levels never pick up a dark rim
    import cv2
    rgb, a = out[..., :3], out[..., 3]
    for r in (3, 9, 27, 81):
        w = cv2.blur((a > .02).astype(np.float32), (r, r)); c = cv2.blur(rgb * (a > .02)[..., None], (r, r)); m = (a <= .02) & (w > 1e-4); rgb[m] = (c / np.maximum(w, 1e-4)[..., None])[m]; a = np.where(m & (out[..., 3] <= .02), np.where(m, .03, a), a)
    out[..., :3] = rgb
    return out


def fir():
    sc = scene(); L = Leafs(); up = Vector((0, 0, 1)); snow = []

    def needles(o, d, n, ln, c):
        for i in range(n):
            t = i / n; p = o + d * t
            for s in (-1, 1):
                a = s * R.uniform(.62, .95); dn = d.normalized(); v = Vector((dn.x * math.cos(a) - dn.y * math.sin(a), dn.x * math.sin(a) + dn.y * math.cos(a), R.uniform(-.25, .5))).normalized()
                l = ln * R.uniform(.75, 1.15) * (1 - .35 * t); side = v.cross(up).normalized(); k = c + R.uniform(-.12, .12)
                L.poly([p - side * .0028, p + side * .0028, p + v * l * .6 + side * .0034, p + v * l, p + v * l * .6 - side * .0034], (0, min(1, max(0, k)), 0))

    def twig(o, d, z, lev):
        ln = d.length; n = max(4, int(ln / .0062)); c = .28 + .5 * R.random() * (1 if lev else .5); needles(o, d, n, .036 if lev else .042, c)
        s = d.cross(up).normalized() * .0032; L.poly([o - s, o + s, o + d + s * .4, o + d - s * .4], (0, .1, 0))
        if lev == 0:
            k = int(ln / .062)
            for i in range(1, k):
                for q in (-1, 1):
                    t = i / k; a = q * R.uniform(.6, .85); dn = d.normalized(); v = Vector((dn.x * math.cos(a) - dn.y * math.sin(a), dn.x * math.sin(a) + dn.y * math.cos(a), R.uniform(-.1, .1)))
                    twig(o + d * t, v * ln * .33 * (1 - t * .6) * R.uniform(.8, 1.15), z, 1)
        m = max(1, int(ln / .05))
        for i in range(m):
            if R.random() < (.5 if lev == 0 else .2):
                snow.append((o + d * ((i + R.random()) / m) + Vector((0, 0, .022)), d.normalized(), R.uniform(.012, .024) * (1.15 if lev == 0 else .85)))
    twig(Vector((0, -.485, 0)), Vector((0, .95, 0)), 0, 2)
    for i in range(23):
        y = -.45 + i * .0385; t = (y + .485) / .97
        for q in (-1, 1):
            a = q * R.uniform(.78, .98) * (1 - .25 * t); ln = .46 * (1 - t) ** .72 * min(1, .45 + t * 5) * R.uniform(.86, 1.06)
            if ln > .03:
                twig(Vector((0, y, R.uniform(-.02, .02))), Vector((math.sin(a), math.cos(a), R.uniform(-.06, .06))) * ln, 0, 0)
    a = mesh('fir', L.v, L.f, L.a)
    # snow: overlapping lumps fused by a voxel remesh
    import bmesh
    bm = bmesh.new()
    from mathutils import Matrix
    for p, d, r in snow:
        m = Matrix.Translation(p) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Diagonal((r * R.uniform(1.4, 2.6), r, r * .62, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1, matrix=m)
    me = bpy.data.meshes.new('snow'); bm.to_mesh(me); bm.free(); so = K.link(me, 'snow'); K.mods(so, ('REMESH', dict(mode='VOXEL', voxel_size=.0062)), ('SMOOTH', dict(factor=.5, iterations=5)))
    ev = K.evaluate(so); bpy.data.objects.remove(so); so = K.link(ev, 'snow2')
    for p in ev.polygons:
        p.use_smooth = True
    at = ev.color_attributes.new('v', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.tile([1, .5, 0, 1], len(ev.vertices)).astype(np.float32))
    cam((0, 0, 4), (0, 0, 0), 1.0); sun((.55, .35, 0), 1.7)
    return two_pass(sc, [a, so], 1.15)


def leafshape(c, d, n, ln, w, lob=5):
    s = d.cross(n).normalized(); pts = []
    for i in range(lob * 2 + 1):
        t = i / (lob * 2); r = math.sin(math.pi * min(1, t * .92 + .05)) ** .8 * (1 + (.16 if i % 2 else -.12)); pts.append((t, r))
    L = [c + d * ln * t + s * w * r + n * (.18 * ln * (r * r * .25 - t * t * .5)) for t, r in pts]; Rr = [c + d * ln * t - s * w * r + n * (.18 * ln * (r * r * .25 - t * t * .5)) for t, r in reversed(pts)]
    return L + Rr


def oak():
    sc = scene(); L = Leafs()
    for i in range(300):
        a = R.uniform(0, 6.283); r = math.sqrt(R.random()) * .40; z = R.uniform(-.2, .28) * (1 - r); c = Vector((math.cos(a) * r, math.sin(a) * r * .96, z)); out = Vector((c.x, c.y, .15)).normalized()
        d = (out * .7 + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.5, .5)))).normalized(); n = (Vector((0, 0, 1)) + Vector((R.uniform(-.8, .8), R.uniform(-.8, .8), 0))).normalized()
        L.poly(leafshape(c, d, n, R.uniform(.085, .13), R.uniform(.022, .033)), (0, R.random(), 0))
    for i in range(14):
        a = R.uniform(0, 6.283); p = Vector((math.cos(a), math.sin(a), 0)) * R.uniform(.2, .4); s = p.cross(Vector((0, 0, 1))).normalized() * .004; L.poly([-s, s, p + s * .3, p - s * .3], (0, .02, 0))
    a = mesh('oak', L.v, L.f, L.a); cam((0, 0, 4), (0, 0, 0), 1.0); sun((.6, .3, 0), 2.0)
    return two_pass(sc, [a], 1.1)


def grass(poppy=False):
    sc = scene(); L = Leafs(); cx = Vector((1, 0, 0))
    for i in range(78 if not poppy else 40):
        x = R.gauss(0, .13); o = Vector((x, R.uniform(-.1, .1), -.5)); lean = x * 1.6 + R.uniform(-.35, .35); h = R.uniform(.45, .95) * (1 - abs(x) * 1.1) * (.72 if poppy else 1); d = Vector((lean, R.uniform(-.2, .2), 1)).normalized()
        L.blade(o, d, cx, h, R.uniform(.006, .012), (0, R.uniform(.1, 1), 0), R.uniform(-.25, .25), 6)
    if poppy:
        for i in range(9):
            x = R.uniform(-.27, .27); h = R.uniform(.5, .86); o = Vector((x * .5, R.uniform(-.05, .05), -.5)); tip = Vector((x * 1.25, -.12 + R.uniform(-.05, .05), -.5 + h)); d = tip - o; L.poly([o - cx * .007, o + cx * .007, tip + cx * .0045, tip - cx * .0045], (0, .45, 0))
            f = R.uniform(.062, .088); tilt = R.uniform(-.5, .5)
            for k in range(5):
                a = k / 5 * 6.283 + R.random(); fz = Vector((tilt * .5, -.8, .55)).normalized(); e1 = fz.orthogonal().normalized(); e2 = fz.cross(e1); rad = e1 * math.cos(a) + e2 * math.sin(a); out = (rad + fz * .55).normalized(); n = (fz - rad * .5).normalized(); s = out.cross(n).normalized()
                pts = [tip + out * f * r * math.cos(b) + s * f * .8 * r * math.sin(b) + Vector((0, 0, .02)) for b, r in [(-1.5, .25), (-1.05, .85), (-.5, 1.05), (0, 1.0), (.5, 1.07), (1.05, .85), (1.5, .25)]]
                L.poly(pts, (1, R.uniform(.3, 1), 0))
            L.poly([tip + Vector((tilt * .5, -.8, .55)).normalized() * .035 + Vector((math.cos(b) * .014, -.01, math.sin(b) * .014)) for b in np.linspace(0, 5.5, 8)], (.1, 0, 0))
    a = mesh('g', L.v, L.f, L.a); cam((0, -4, 0), (0, 0, 0), 1.0); sun((.7, .3, 0), 2.2)
    o = two_pass(sc, [a], 1.1); H = np.linspace(1, .32, SZ)[:, None]; o[..., 0] *= H ** .8
    return o


if __name__ == '__main__':
    out = sys.argv[1]; t = [fir(), oak(), grass(), grass(True)]
    A = np.concatenate([np.concatenate([t[0], t[1]], 1), np.concatenate([t[2], t[3]], 1)], 0); A = (np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)
    from PIL import Image
    im = Image.fromarray(A, 'RGBA'); im.save(out, quality=82, alpha_quality=90, method=6, exact=True); im.save('/tmp/foliage.png'); print('foliage', os.path.getsize(out))
