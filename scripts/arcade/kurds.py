"""entekhab.net · Bitcoin Arcade — Newroz Torch: people in Kurdish dress. The torch bearer (moving parts), the halparke line
(men, women, the leader with the kerchief), the tanbur and daf players, and their instruments.
Author: Omid Dabbaghchi Mokri. Run: python3 kurds.py <out.js> [preview.png]
Every cloth carries UVs in metres (u around the body with 0 at the front, v = height), so the game can weave stripes, checks,
flowers and sequins on them. All parts face −y; joints are at the origin of each part."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Matrix, Vector
import pack as K

PI = math.pi; T, Rt = Matrix.Translation, Matrix.Rotation; M = {}
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
g1 = lambda x, s: math.exp(-(x / s) ** 2)


def mesh(name, V, F, UV, mat, flip=None):
    """F = vertex loops, UV = the same loops as (u, v)"""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); ul = me.uv_layers.new(name='UVMap').data; k = 0
    for l in UV:
        for q in l: ul[k].uv = q; k += 1
    me.materials.append(M[mat]); o = K.link(me, name)
    for p in me.polygons: p.use_smooth = True
    if flip is not None and sum((p.center - Vector(flip)).dot(p.normal) * p.area for p in me.polygons) < 0: me.flip_normals()
    return o


def loft(name, S, zs, mat, n=28, ur=.15, cap=(0, 0), warp=None, v=None):
    """closed tube of cloth: S(a, z) → (x, y[, z]); a = 0 at the front, + to the figure's left (+x)"""
    A = [-PI + 2 * PI * k / n for k in range(n)]; A = [warp(a) for a in A] if warp else A; V = []; F = []; U = []
    for i, z in enumerate(zs):
        for a in A: p = S(a, z); V.append((p[0], p[1], p[2] if len(p) > 2 else z))
    for i in range(len(zs) - 1):
        for k in range(n):
            j = (k + 1) % n; a0 = A[k] * ur; a1 = (A[j] if j else A[0] + 2 * PI) * ur; z0, z1 = (v(zs[i]), v(zs[i + 1])) if v else (zs[i], zs[i + 1]); F.append((i * n + k, i * n + j, (i + 1) * n + j, (i + 1) * n + k)); U.append(((a0, z0), (a1, z0), (a1, z1), (a0, z1)))
    for e, i in ((cap[0], 0), (cap[1], len(zs) - 1)):
        if e: L = [i * n + k for k in range(n)]; F.append(tuple(L if i else L[::-1])); U.append(tuple((0, zs[i]) for _ in L))
    c = Vector((0, 0, 0))
    for q in V: c += Vector(q)
    o = mesh(name, V, F, U, mat); me = o.data; s = 0
    for p in me.polygons:      # outward = away from the middle of its own ring
        i = p.vertices[0] // n; r = V[i * n:i * n + n]; m = Vector((sum(q[0] for q in r) / n, sum(q[1] for q in r) / n, p.center.z)); s += (p.center - m).dot(p.normal) * p.area
    if s < 0: me.flip_normals()
    return o


def lerps(tab, z):
    """tab = [(z, a, b, …)] rising in z → smooth values at z"""
    if z <= tab[0][0]: return tab[0][1:]
    for p, q in zip(tab, tab[1:]):
        if z <= q[0]: t = (z - p[0]) / (q[0] - p[0]); t = t * t * (3 - 2 * t) * .5 + t * .5; return tuple(x + (y - x) * t for x, y in zip(p[1:], q[1:]))
    return tab[-1][1:]


def span(a, b, n): return [a + (b - a) * i / n for i in range(n + 1)]


def rope(name, pts, r, mat, seg=8, flat=1.0, taper=None, caps=True):
    """tube along points; r number or list"""
    pts = [Vector(p) for p in pts]; V = []; F = []; U = []; n = len(pts); d = 0; up = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); a = (up - t * up.dot(t)).normalized() if up else t.orthogonal().normalized(); up = a; b = t.cross(a); rr = r[i] if isinstance(r, (list, tuple)) else r
        for k in range(seg): w = 2 * PI * k / seg; V.append(p + a * math.cos(w) * rr + b * math.sin(w) * rr * flat)
    L = [0]
    for i in range(1, n): L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    for i in range(n - 1):
        for k in range(seg): j = (k + 1) % seg; F.append((i * seg + k, i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k)); U.append(((k / seg * .12, L[i]), ((k + 1) / seg * .12, L[i]), ((k + 1) / seg * .12, L[i + 1]), (k / seg * .12, L[i + 1])))
    if caps:
        for i in (0, n - 1): F.append(tuple(i * seg + k for k in range(seg))); U.append(tuple((0, L[i]) for _ in range(seg)))
    o = mesh(name, V, F, U, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


def blob(name, r, loc, mat, seg=10, rings=7, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=seg, ring_count=rings); o = bpy.context.object; o.name = name; o.data.materials.append(M[mat]); o.matrix_world = T(loc) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*r, 1))
    for p in o.data.polygons: p.use_smooth = True
    return o


def disc(r, d, loc, n, mat, seg=10):
    """a coin looking along n"""
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=seg); o = bpy.context.object; o.data.materials.append(M[mat]); o.matrix_world = T(loc) @ Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4(); K.shade_auto(o, 40); return o


# ------------------------------------------------------------------ head
def face(q=1.0, fem=False):
    """a modelled face: sockets, brow, nose, lips, chin; q = density"""
    n = int(44 * q); m = int(34 * q); warp = lambda a: PI * math.copysign(abs(a / PI) ** 1.55, a); w = 1 if not fem else .93; O = []

    def S(a, t):
        z = .100 - .128 * math.cos(t); sn = math.sin(t); jaw = .70 + .30 * sst(-.02, .085, z); back = 1 + .10 * sst(.9, 2.6, abs(a)) * sst(.02, .12, z)
        x = .0745 * w * sn * jaw * math.sin(a); y = -.092 * w * sn * (.92 + .08 * jaw) * back * math.cos(a); f = sst(.05, .5, math.cos(a)) * sn
        ax = abs(x); nz = (z - .078) / .062
        if 0 <= nz <= 1.02: y -= f * (.0305 if not fem else .024) * (1 - nz) ** .85 * g1(x, .0085 + .0065 * (1 - nz)) * sst(1.02, .9, nz)
        elif nz < 0: y -= f * (.0305 if not fem else .024) * g1(x, .015) * sst(-.16, 0, nz)
        y -= f * .006 * g1(ax - .013, .006) * g1(z - .083, .007)                                                # nostrils' wings
        y += f * .0125 * g1(ax - .031, .015) * g1(z - .123, .0115)                                              # eye sockets
        y -= f * (.0055 if not fem else .002) * g1(z - .142, .007) * sst(.062, .02, ax)                         # brow
        y -= f * .0055 * g1(ax - .043, .016) * g1(z - .092, .018)                                               # cheekbones
        y -= f * (.0060 if not fem else .0075) * g1(x, .0185) * (g1(z - .0545, .0048) + g1(z - .0435, .0052)) - f * .0045 * g1(x, .024) * g1(z - .0492, .0022)
        y += f * .0045 * g1(x, .020) * g1(z - .031, .006); y -= f * (.0125 if not fem else .007) * g1(x, .021) * g1(z - .012, .015)
        return x, y, z
    ts = [.10 + (PI - .20) * i / m for i in range(m + 1)]; O.append(loft('face', S, ts, 'skin', n, warp=warp, cap=(1, 1)))
    O.append(loft('neck', lambda a, z: ((.050 if not fem else .042) * math.sin(a) * (1 + .15 * sst(.0, -.07, z)), .010 - (.054 if not fem else .045) * math.cos(a) * (1 + .12 * sst(.0, -.07, z))), span(-.085, .055, 4), 'skin', 14))
    for s in (1, -1):
        O.append(blob('eye', (.0135, .0125, .0100), (s * .0305 * w, -.0705 * w, .1225), 'eye', 12, 8)); O.append(blob('iris', (.0058, .0030, .0062), (s * .0300 * w, -.0822 * w, .1225), 'iris', 10, 6))
        O.append(rope('lid', [(s * .0165 * w, -.0800 * w, .1235), (s * .024 * w, -.0845 * w, .1300), (s * .033 * w, -.0835 * w, .1310), (s * .0445 * w, -.0745 * w, .1245)], [.0012, .0026, .0028, .0014], 'iris' if fem else 'skin', 6))
        O.append(rope('brow', [(s * .012 * w, -.0885 * w, .1405), (s * .024 * w, -.0890 * w, .1455), (s * .038 * w, -.0800 * w, .1455), (s * .050 * w, -.0665 * w, .1390)], [.0030, .0042, .0036, .0012] if not fem else [.0014, .0022, .0019, .0008], 'hair', 6))
        O.append(blob('ear', (.008, .019, .027), (s * .0735 * w, .008, .100), 'skin', 9, 7, Rt(s * .25, 4, 'Z')))
        if not fem:
            O.append(rope('mus', [(s * .0005, -.1000, .0660), (s * .010, -.1010, .0640), (s * .021, -.0950, .0590), (s * .031, -.0850, .0535), (s * .037, -.0770, .0510)], [.0068, .0082, .0074, .0046, .0012], 'hair', 8, .75))
        else: O.append(rope('lip', [(0, -.1000 * w, .0490), (s * .009, -.0985 * w, .0498), (s * .0185, -.0905 * w, .0490)], [.0052, .0046, .0010], 'lip', 6, .7))
    O.append(loft('hair', lambda a, z: ((.0790 if not fem else .0755) * math.sin(a), .004 - (.096 if not fem else .094) * math.cos(a) * 1.03), [z for z in span(.045, .20, 6)], 'hair', 24)); h = O[-1]      # keep only the back and the sides
    bm = bmesh.new(); bm.from_mesh(h.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < (-.004 if f.calc_center_median().z < .12 else -.03)], context='FACES'); bm.to_mesh(h.data); bm.free()
    return O


def jamana(q=1.0):
    """the checked cloth wound round the head, its fringe over the brow and one end down the back"""
    O = [loft('cap', lambda a, t: (.098 * math.cos(t) * math.sin(a), .010 - .114 * math.cos(t) * math.cos(a), .185 + .105 * math.sin(t)), span(0, 1.45, 6), 'scarf', int(26 * q), ur=.11, cap=(0, 1), v=lambda t: t * .1)]; n = int(34 * q)
    for i, (z, r, k, tl, ph, tb) in enumerate(((.177, .010, .0225, .10, .3, 0), (.199, .015, .0255, -.16, 1.9, .2), (.221, .007, .0240, .20, 3.4, .5), (.242, -.008, .0220, -.06, 5.0, .7))):
        V = []; F = []; U = []; m = int(12 * q)
        for a in range(n):
            w = 2 * PI * a / n; c = Vector(((.094 + r) * math.sin(w), .010 - (.110 + r) * math.cos(w), z + tl * .11 * math.sin(w + ph))); o = Vector((math.sin(w), -math.cos(w), 0)); kk = k * (1 + .13 * math.sin(3 * w + ph))
            for b in range(m):
                t = 2 * PI * b / m; f = 1 + .10 * math.sin(4 * t + w * 5 + ph) + .05 * math.sin(7 * t - w * 9); V.append(c + o * math.cos(t) * kk * f + Vector((0, 0, 1)) * math.sin(t) * kk * f * .95)
        for a in range(n):
            for b in range(m): F.append((a * m + b, ((a + 1) % n) * m + b, ((a + 1) % n) * m + (b + 1) % m, a * m + (b + 1) % m)); u0, u1 = a / n * .68, (a + 1) / n * .68; v0, v1 = b / m * .16 + tb, (b + 1) / m * .16 + tb; U.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
        o = mesh('wrap', V, F, U, 'scarf'); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); O.append(o)
    # the loose end behind the left ear
    def sheet(P, wd, mat='scarf', nn=8):
        V = []; F = []; U = []; L = 0
        for i, (p, s) in enumerate(P):
            p = Vector(p); L += (p - Vector(P[i - 1][0])).length if i else 0
            for j in range(nn + 1): t = j / nn - .5; V.append(p + Vector((t * wd * s, math.sin(t * 12 + i * .5) * .009 * s + t * t * .02, 0)))
            if i:
                for j in range(nn): a = (i - 1) * (nn + 1) + j; F.append((a, a + 1, a + nn + 2, a + nn + 1)); d = (p - Vector(P[i - 1][0])).length; U.append(((j / nn * wd, L - d), ((j + 1) / nn * wd, L - d), ((j + 1) / nn * wd, L), (j / nn * wd, L)))
        o = mesh('end', V, F, U, mat); s = K.mods(o, ('SOLIDIFY', dict(thickness=.006, offset=0))); return o
    O.append(sheet([((.030, .118, .195), .55), ((.034, .142, .13), .8), ((.036, .140, .05), 1), ((.036, .134, -.03), 1.12), ((.036, .142, -.11), 1.2), ((.036, .150, -.17), 1.22)], .125))
    R = random.Random(5)
    for k in range(13): x = -.036 + k * .0120; O.append(rope('tas', [(x, .150, -.168), (x + R.uniform(-.004, .004), .152, -.196), (x + R.uniform(-.006, .006), .150, -.222)], [.0030, .0024, .0040], 'fringe', 4))
    for k in range(int(17 * q)):      # fringe over the brow
        w = -1.15 + 2.3 * k / (int(17 * q) - 1); r = 1.0; a = Vector((.112 * math.sin(w), .010 - .130 * math.cos(w), .168 + .006 * math.sin(k * 2.1))); O.append(rope('tas', [a, a + Vector((.003 * math.sin(k * 3.7), -.003, -.011)), a + Vector((.004 * math.sin(k * 5.1), .001, -.021))], [.0018, .0015, .0030], 'fringe', 4))
    return O


def klaw():
    """a woman's velvet cap with rows of gold coins, braids and a thin scarf behind"""
    O = [loft('kl', lambda a, t: (.0865 * math.cos(t) ** .75 * math.sin(a), .006 - .1035 * math.cos(t) ** .75 * math.cos(a), .160 + .012 * math.cos(a) + .082 * math.sin(t)), span(0, 1.42, 7), 'velvet', 26, ur=.1, cap=(0, 1), v=lambda t: t * .09), rope('trim', [(.0885 * math.sin(w), .006 - .1055 * math.cos(w), .160 + .012 * math.cos(w)) for w in [2 * PI * k / 28 for k in range(29)]], .0048, 'gold', 6)]
    for row, (n, z, r, rx, ry) in enumerate(((15, .1635, .0085, .0890, .1065), (13, .184, .0080, .0870, .1040))):
        for k in range(n): w = -1.55 + 3.1 * k / (n - 1); v = Vector((math.sin(w), -math.cos(w), .1 + .25 * row)); O.append(disc(r, .0022, (rx * 1.02 * math.sin(w), .006 - ry * 1.02 * math.cos(w), z - .010 + .012 * math.cos(w) + row * .010), v, 'gold', 9))
    O.append(disc(.017, .004, (0, -.1125, .190), (0, -1, .25), 'gold', 14)); O.append(blob('gem', (.007, .004, .007), (0, -.1150, .1905), 'ruby', 8, 6))
    for s in (1, -1):
        O.append(rope('chain', [(s * .080, -.030, .150), (s * .079, -.030, .10), (s * .064, -.038, .045), (s * .035, -.052, .008), (0, -.060, -.006)], .0026, 'gold', 5)); O.append(disc(.0085, .002, (s * .083, -.020, .070), (s, -.4, 0), 'gold', 9))
        P = [(s * .066, .010, .11), (s * .076, .000, .03), (s * .080, -.040, -.06), (s * .076, -.095, -.15), (s * .072, -.120, -.25), (s * .070, -.118, -.34)]; Q = []
        for i in range(len(P) - 1):
            for j in range(4): t = j / 4; Q.append(Vector(P[i]).lerp(Vector(P[i + 1]), t))
        O.append(rope('braid', Q, [.0125 * (1 + .28 * math.sin(i * 1.75)) * (1 - .35 * i / len(Q)) for i in range(len(Q))], 'hair', 7)); O.append(blob('bead', (.010, .010, .013), P[-1], 'gold', 8, 6))
    V = []; F = []; U = []; n = 22; L = [(.030, .040, .252, 1.5), (.066, .088, .236, 1.5), (.091, .112, .19, 1.62), (.098, .122, .10, 1.72), (.112, .128, .0, 1.75), (.150, .140, -.09, 1.75), (.165, .152, -.20, 1.6), (.160, .165, -.32, 1.5), (.150, .175, -.43, 1.42)]
    for i, (rx, ry, z, h) in enumerate(L):
        for k in range(n + 1): w = PI + (k / n * 2 - 1) * h; f = 1 + .05 * math.sin(k * 1.9 + i * .4) * min(1, i / 3); V.append((rx * f * math.sin(w), .012 - ry * f * math.cos(w), z))
        if i:
            for k in range(n): a = (i - 1) * (n + 1) + k; F.append((a, a + 1, a + n + 2, a + n + 1)); U.append(((k * .02, L[i - 1][2]), (k * .02 + .02, L[i - 1][2]), (k * .02 + .02, z), (k * .02, z)))
    o = mesh('veil', V, F, U, 'veil', flip=(0, 0, 0)); K.mods(o, ('SOLIDIFY', dict(thickness=.004, offset=1))); O.append(o)
    return O


# ------------------------------------------------------------------ a man's body
def TORS(a, z):
    rx, ry, cy = lerps([(-.06, .168, .138, .002), (.08, .172, .140, .002), (.14, .196, .158, .004), (.20, .204, .160, .002), (.32, .212, .156, .004), (.41, .218, .142, .010), (.455, .196, .124, .014), (.495, .140, .100, .014), (.530, .084, .078, .012), (.555, .066, .068, .010)], z)
    b = sst(.30, .13, z) * sst(.06, .12, z); s = abs(math.sin(a)); f = 1 + b * (.030 * math.sin(a * 13 + z * 22) + .014 * math.sin(a * 23 - z * 30)) + .010 * math.sin(a * 5 + z * 40) * sst(.5, .2, z)
    f += .05 * sst(.30, .42, z) * s ** 4 * sst(.52, .44, z); return rx * math.sin(a) * f, cy - ry * math.cos(a) * f


VZ0 = .150; vhalf = lambda z: .085 * max(0, (z - VZ0) / .385) ** 1.0


def torso(q=1.0):
    n = int(56 * q); O = [loft('jac', TORS, span(.05, .55, int(22 * q)), 'jacket', n, ur=.205, cap=(0, 0))]
    O.append(loft('col', lambda a, z: (.066 * math.sin(a) * (1 + (z - .53) * .3), .008 - .069 * math.cos(a) * (1 + (z - .53) * .3)), span(.500, .582, 3), 'shirt', 20))
    for s in (1, -1):      # lapels lying on the chest
        V = []; F = []; U = []; m = 14
        for i in range(m + 1):
            z = VZ0 - .012 + .375 * i / m; wd = .040 * sst(0, .25, i / m) * (1 - .35 * i / m) + .008
            for j in range(4): u = vhalf(z) - .002 + wd * j / 3; a = u / .205; x, y = TORS(a, z); p = Vector((x, y, z)); o = Vector((x, y * 1.3, 0)).normalized(); p += o * (.0075 if 0 < j < 3 else .0045 if j == 0 else .002); V.append((s * p.x, p.y, p.z))
            if i:
                for j in range(3): b = (i - 1) * 4 + j; F.append((b, b + 1, b + 5, b + 4) if s > 0 else (b + 1, b, b + 4, b + 5)); U.append(((.30 + j * .012, z),) * 4)
        O.append(mesh('lap', V, F, U, 'lapel', flip=(0, .3, .3)))
        a = s * .47; P = []      # chest pocket flap
        for da, z in ((-.17, .352), (.17, .352), (.17, .322), (0, .312), (-.17, .322)): x, y = TORS(a + da, z); P.append(Vector((x, y, z)) * 1.0 + Vector((x, y * 1.3, 0)).normalized() * .0055)
        O.append(mesh('pk', P, [(0, 1, 2, 3, 4)], [tuple((.3, .3) for _ in P)], 'lapel', flip=(0, .2, .3)))
    O.append(loft('bag', lambda a, z: (lambda r: (r[0] * math.sin(a) * (1 + r[2] * math.sin(a * 17 + 1.3 * math.sin(a * 5))), .003 - r[1] * math.cos(a) * (1 + r[2] * math.sin(a * 17 + 1.3 * math.sin(a * 5)))))(lerps([(-.44, .05, .06, 0), (-.37, .145, .140, .01), (-.26, .212, .184, .025), (-.15, .226, .192, .035), (-.075, .192, .158, .04), (.02, .172, .142, .03)], z)), span(-.44, .02, int(14 * q)), 'cloth', n, ur=.21, cap=(1, 0)))
    def sash(a, z):
        t = (z + .062) / .175; w = 6.0; f = (t * w + .35 * math.sin(a + .6) + .12 * math.sin(a * 2 + 2)) % 1; rx, ry = lerps([(-.07, .206, .174), (.0, .204, .171), (.12, .192, .160)], z); b = math.sin(PI * min(1, max(0, t))) ** .35; r = .0045 + .0135 * (f ** .55) * (1 - sst(.86, 1, f)); return (rx * b * .06 + rx * .94 + r) * math.sin(a), .002 - (ry * .94 + ry * .06 * b + r) * math.cos(a)
    O.append(loft('sash', sash, span(-.062, .113, int(38 * q)), 'sash', int(52 * q), ur=.20))
    for e, z in ((0, -.062), (1, .113)): O.append(loft('sl', lambda a, t: (sash(a, z)[0] * (1 - .10 * t), sash(a, z)[1] * (1 - .10 * t), z), [0, 1], 'sash', int(26 * q), ur=.2))
    # the knot and its hanging end, left of the middle; the curved dagger through the folds
    O.append(blob('knot', (.036, .024, .030), (.070, -.182, .030), 'sash', 12, 8, Rt(.4, 4, 'Y')))
    for k, (dx, ln) in enumerate(((.0, .20), (.036, .15))):
        V = []; F = []; U = []; m = 7
        for i in range(8):
            t = i / 7; z = .02 - ln * t; wd = .020 + .040 * t
            for j in range(m): u = j / (m - 1) - .5; V.append((.066 + dx + u * wd + .012 * t, -.190 - .020 * math.sin(t * 2.6) - .007 * math.sin(u * 14 + t), z))
            if i:
                for j in range(m - 1): a = (i - 1) * m + j; F.append((a, a + 1, a + m + 1, a + m)); U.append(((u0 := j * .012 + k * .3, z), (u0 + .012, z), (u0 + .012, z - ln / 7), (u0, z - ln / 7)))
        o = mesh('kt', V, F, U, 'sash', flip=(.07, 0, 0)); K.mods(o, ('SOLIDIFY', dict(thickness=.005, offset=0))); O.append(o)
    D = Matrix.Translation((-.050, -.196, .030)) @ Rt(-.50, 4, 'Y'); P = [D @ Vector(p) for p in ((0, .004, .135), (.001, .001, .10), (0, 0, .06), (-.001, 0, .02), (-.004, .002, -.03), (-.012, .008, -.08), (-.026, .014, -.125), (-.045, .018, -.16))]
    O.append(rope('hilt', P[:4], [.016, .0095, .010, .0165], 'horn', 9, .7)); O.append(rope('sheath', P[3:], [.0185, .0175, .0155, .012, .006], 'leather', 9, .55)); O.append(blob('st', (.005, .005, .005), P[1] + Vector((0, -.008, 0)), 'silver', 7, 5)); O.append(rope('sb', [P[3] + Vector((0, 0, .004)), P[3] - Vector((0, 0, .010))], .0205, 'silver', 10, .6))
    return O


def fist(s=1):
    """a closed hand round a stick that runs along y; the forearm comes down −z. s = side of the thumb"""
    O = [loft('palm', lambda a, z: (lambda r: (s * .006 + r[0] * math.sin(a), -r[1] * math.cos(a)))(lerps([(-.292, .018, .032), (-.270, .024, .041), (-.240, .023, .039), (-.212, .024, .028), (-.190, .026, .026)], z)), span(-.292, -.185, 7), 'skin', 14, cap=(1, 1))]
    for k in range(4):
        y = -.032 + k * .0215; ln = (1.0, 1.06, 1.0, .88)[k]; c = Vector((-s * .010, y, -.268)); P = []
        for i in range(8): w = -.35 + i / 7 * 3.9 * ln; P.append(c + Vector((s * .024 * math.cos(w), 0, -.0245 * math.sin(w))))
        O.append(rope('fg', P, [.0098, .0106, .0098, .0100, .0094, .0092, .0086, .0062], 'skin', 8))
    O.append(rope('th', [(-s * .004, -.030, -.222), (-s * .020, -.041, -.236), (-s * .032, -.043, -.256), (-s * .036, -.036, -.276)], [.0125, .0118, .0105, .0072], 'skin', 8)); return O


def uarm(mat='jacket', q=1.0):
    return [loft('ua', lambda a, z: (lambda r: (r * math.sin(a) * (1 + .035 * math.sin(a * 3 + z * 70)), -r * 1.04 * math.cos(a) * (1 + .035 * math.sin(a * 4 - z * 62))))(lerps([(-.31, .040), (-.285, .054), (-.20, .063), (-.10, .066), (-.03, .068), (.01, .064), (.038, .050), (.056, .030), (.064, .010)], z)[0]), span(-.31, .064, int(20 * q)), mat, int(18 * q), ur=.066, cap=(1, 1))]


def farm(mat='jacket', s=1, tail=True, q=1.0):
    O = [loft('fa', lambda a, z: (lambda r: (r * math.sin(a) * (1 + .035 * math.sin(a * 3 + z * 75)), -r * math.cos(a) * (1 + .035 * math.sin(a * 4 - z * 68))))(lerps([(-.200, .040), (-.185, .049), (-.12, .052), (-.04, .057), (.020, .054), (.045, .030)], z)[0]), span(-.200, .045, int(12 * q)), mat, int(18 * q), ur=.052, cap=(1, 1))]
    # faqyane: the long white sleeve end wound round the wrist
    def wr(a, z): t = (z + .222) / .085; f = (t * 4 + a / (2 * PI)) % 1; r = .0405 + .007 * f ** .6 * (1 - sst(.85, 1, f)) + .004 * math.sin(PI * t); return r * math.sin(a), -r * math.cos(a)
    if tail:
        O.append(loft('fq', wr, span(-.222, -.137, int(16 * q)), 'shirt', int(18 * q), ur=.045, cap=(1, 1))); V = []; F = []; U = []
        for i in range(7):
            t = i / 6; wd = .046 * (1 - t) + .003
            for j in range(4): u = j / 3 - .5; V.append((-s * (.044 + .010 * math.sin(t * 5)), .010 + u * wd + .012 * math.sin(t * 4), -.175 + .16 * t))
            if i:
                for j in range(3): b = (i - 1) * 4 + j; F.append((b, b + 1, b + 5, b + 4)); U.append(((0, 0),) * 4)
        o = mesh('fqt', V, F, U, 'shirt'); K.mods(o, ('SOLIDIFY', dict(thickness=.004, offset=0))); O.append(o)
    return O + fist(s)


def thigh(q=1.0):
    return [loft('tg', lambda a, z: (lambda r: (r * math.sin(a) * (1 + .030 * math.sin(a * 9 + math.sin(z * 9))), .002 - r * 1.05 * math.cos(a) * (1 + .030 * math.sin(a * 9 + math.sin(z * 9)))))(lerps([(-.545, .05), (-.50, .118), (-.44, .138), (-.34, .147), (-.18, .152), (-.05, .148), (.05, .126), (.11, .06)], z)[0]), span(-.545, .11, int(16 * q)), 'cloth', int(34 * q), ur=.145, cap=(1, 1))]


def shin(q=1.0):
    def S(a, z):
        r = lerps([(-.372, .046), (-.345, .053), (-.325, .070), (-.28, .096), (-.20, .121), (-.08, .137), (.02, .134), (.075, .11), (.115, .05)], z)[0]; g = sst(-.17, -.32, z); f = 1 + .026 * math.sin(a * 9 + 1) * (1 - g) + g * (.040 * math.sin(z * 210 + math.sin(a * 2) * 1.4) + .02 * math.sin(a * 11)); return r * math.sin(a) * f, .002 - r * 1.02 * math.cos(a) * f
    O = [loft('sn', S, span(-.372, .115, int(30 * q)), 'cloth', int(34 * q), ur=.125, cap=(1, 1))]
    # klash: white woven shoe, pointed toe, dark sole with a red edge
    def kl(a, t):      # t along the foot, heel → toe
        y = .062 - .245 * t; w = (.030 + .018 * math.sin(PI * min(1, t * 1.25)) ** .8) * (1 - sst(.70, 1.02, t) * .93); top = lerps([(0, .066), (.12, .086), (.30, .086), (.46, .058), (.75, .034), (1, .020)], t)[0]; lift = .016 * sst(.72, 1, t) ** 1.5; c = math.cos(a); return w * math.sin(a), y, -.4345 + .0135 + lift + (top * (.5 + .5 * c) if True else 0)
    O.append(loft('kls', kl, span(0, 1, int(18 * q)), 'shoe', int(20 * q), ur=.05, cap=(1, 1), v=lambda t: t * .24))
    def sole(a, t): y = .068 - .258 * t; w = (.034 + .018 * math.sin(PI * min(1, t * 1.25)) ** .8) * (1 - sst(.70, 1.02, t) * .92); lift = .016 * sst(.72, 1, t) ** 1.5; return w * math.sin(a), y, -.4345 + .0070 + lift + .0075 * math.cos(a)
    O.append(loft('sol', sole, span(0, 1, int(12 * q)), 'sole', 10, cap=(1, 1))); O.append(loft('sock', lambda a, z: (.040 * math.sin(a), .010 - .043 * math.cos(a)), [-.40, -.35], 'shirt', 14)); return O


def torch():
    O = [rope('st', [(0, 0, -.26), (0, 0, .0), (.002, 0, .15), (0, 0, .36)], [.0145, .0155, .0175, .021], 'wood', 10)]
    O.append(loft('wr', lambda a, z: (lambda r: ((r + .0055 * math.sin(z * 190 + a)) * math.sin(a), -(r + .0055 * math.sin(z * 190 + a)) * math.cos(a)))(lerps([(.27, .022), (.30, .043), (.37, .052), (.44, .047), (.475, .016)], z)[0]), span(.27, .475, 20), 'char', 14, cap=(1, 1)))
    for z in (.285, .345, .41): O.append(rope('w', [(.053 * math.sin(w), .053 * math.cos(w), z + .010 * math.sin(w * 2)) for w in [k / 14 * 2 * PI for k in range(15)]], .0030, 'iron', 5))
    for z, m in ((.236, 'rr'), (.216, 'ry'), (.196, 'rg')): O.append(loft('bd', lambda a, t: (.0215 * math.sin(a), -.0215 * math.cos(a), t), [z - .010, z + .010], m, 12, cap=(1, 1)))
    return O


# ------------------------------------------------------------------ a woman's body
def wtorso(q=1.0):
    def B(a, z):
        rx, ry, cy = lerps([(-.02, .134, .108, 0), (.06, .130, .105, 0), (.16, .150, .122, -.002), (.27, .164, .138, -.006), (.36, .170, .126, .004), (.42, .160, .108, .010), (.46, .112, .086, .012), (.50, .062, .062, .010), (.53, .050, .052, .010)], z); b = .022 * g1(abs(a) - .42, .34) * g1(z - .285, .055); f = 1 + b / ry + .008 * math.sin(a * 7 + z * 40); return rx * math.sin(a) * f, cy - ry * math.cos(a) * f
    O = [loft('bod', B, span(-.02, .515, int(20 * q)), 'dress', int(36 * q), ur=.15)]
    def H(a, z): x, y = B(a, z); k = 1.055; return x * k, y * k
    def edge(z): return math.asin(min(.95, (.038 + .095 * sst(.20, .43, z)) / .158))      # the short velvet waistcoat, open in front
    V = []; F = []; U = []; m = int(44 * q); Z = span(.050, .435, int(15 * q))
    for i, z in enumerate(Z):
        for k in range(m + 1): a = edge(z) + (2 * PI - 2 * edge(z)) * k / m; x, y = H(a, z); V.append((x, y, z)); U_ = a * .15
        if i:
            for k in range(m): b = (i - 1) * (m + 1) + k; F.append((b, b + 1, b + m + 2, b + m + 1)); u = k / m * .85; du = .85 / m; U.append(((u, Z[i - 1]), (u + du, Z[i - 1]), (u + du, z), (u, z)))
    O.append(mesh('hel', V, F, U, 'velvet', flip=(0, 0, .25)))
    for s in (1, -1):
        P = []
        for i in range(12): z = .052 + .380 * i / 11; a = edge(z) * s; x, y = B(a, z); P.append((x * 1.075, y * 1.075, z))
        O.append(rope('ht', P, .0062, 'gold', 6, .7))
    O.append(rope('hb', [(lambda p: (p[0] * 1.03, p[1] * 1.03, .052))(H(w, .052)) for w in [.30 + k / 26 * (2 * PI - .60) for k in range(27)]], .0050, 'gold', 6))
    n = 22      # a belt of gold coins with a great clasp
    for k in range(n): w = 2 * PI * k / n; x, y = B(w, .010); O.append(disc(.0185, .004, (x * 1.045, y * 1.045, .008), (math.sin(w), -math.cos(w), 0), 'gold', 10))
    O.append(disc(.036, .008, (0, -.128, .006), (0, -1, 0), 'gold', 18)); O.append(blob('gem', (.013, .006, .013), (0, -.133, .006), 'ruby', 10, 6))
    for k in (-1, 0, 1): O.append(rope('dr', [(k * .018, -.133, -.026), (k * .019, -.136, -.055)], .0018, 'gold', 4)); O.append(disc(.0095, .002, (k * .019, -.138, -.066), (0, -1, 0), 'gold', 9))
    for r, z, m, sz in ((.070, .455, 13, .0075), (.092, .405, 15, .0095)):      # necklaces
        for k in range(m): w = -1.05 + 2.1 * k / (m - 1); zz = z - .055 * math.cos(w); x, y = B(math.asin(max(-.95, min(.95, r * math.sin(w) / .16))), zz); O.append(disc(sz, .002, (r * math.sin(w), y * 1.06 - .002, zz), (math.sin(w) * .4, -1, .35), 'gold', 8))
    return O


def skirt(z0, q=1.0, h=.93, r=(.33, .30)):
    """from the waist to the ankles: narrow at the hip, wide and pleated below"""
    def S(a, z): t = -z / h; rx, ry = lerps([(0, .134, .110), (.10, .168, .142), (.25, .192, .164), (.6, .252, .222), (1, *r)], t); f = .135 * sst(.08, .9, t); g = 1 + f * (math.sin(a * 11 + .6 * math.sin(a * 3)) * .75 + .35 * math.sin(a * 6 + 2)); return rx * math.sin(a) * g, -ry * math.cos(a) * g + .01 * t, z0 + z
    return [loft('kr', S, span(0, -h, int(18 * q)), 'dress', int(66 * q), ur=.24), loft('km', lambda a, z: (lambda p, w: (p[0] * w, p[1] * w, z0 - h + .012 + z))(S(a, -h), 1.010), [0, .035], 'gold', int(66 * q), ur=.3)]


def wsleeve(tail=0): return [loft('ws', lambda a, z: (lambda r: (r * math.sin(a), -r * math.cos(a)))(lerps([(-.30, .034), (-.27, .044), (-.10, .050), (-.01, .056), (.03, .046), (.055, .02)], z)[0]), span(-.30, .055, 9), 'dress', 14, ur=.05, cap=(1, 1))]


def wfarm(s=1, hang=False):
    O = [loft('wf', lambda a, z: (lambda r: (r * math.sin(a), -r * math.cos(a)))(lerps([(-.21, .042), (-.17, .040), (-.05, .042), (.02, .040), (.045, .02)], z)[0]), span(-.21, .045, 8), 'dress', 14, ur=.045, cap=(1, 1)), loft('wg', lambda a, z: (.0435 * math.sin(a), -.0435 * math.cos(a)), [-.212, -.188], 'gold', 14, ur=.05)]
    for z in (-.216, -.224): O.append(rope('bz', [(.030 * math.sin(w), .030 * math.cos(w), z) for w in [k / 12 * 2 * PI for k in range(13)]], .0035, 'gold', 5))
    f = fist(s)
    for o in f: o.matrix_world = T((0, 0, -.02)) @ Matrix.Diagonal((.86, .84, .92, 1)) @ o.matrix_world
    return O + f


# ------------------------------------------------------------------ posing
def put(obs, mx, copy=True):
    out = []
    bpy.context.view_layer.update()
    for o in obs:
        c = o.copy() if copy else o
        if copy: c.data = o.data; K.link(c)
        c.matrix_world = mx @ o.matrix_world; out.append(c)
    return out


def aim(org, to, front):
    """matrix that turns a part's −z towards `to`, its −y as near as can be to `front`"""
    org, to = Vector(org), Vector(to); z = (org - to).normalized(); y = -(Vector(front) - z * Vector(front).dot(z)).normalized(); x = y.cross(z); return T(org) @ Matrix((x, y, z)).transposed().to_4x4()


def arm(sh, hand, pole, l1=.27, l2=.27):
    sh, hand = Vector(sh), Vector(hand); d = hand - sh; L = min(d.length, l1 + l2 - .004); d.normalize(); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - a * a)); p = Vector(pole) - d * Vector(pole).dot(d); p.normalize(); return sh + d * a + p * h, sh + d * L


def tanbur():
    """pear-shaped bowl, long fretted neck, three strings; the neck runs along +x, the face looks to −y. the bowl's middle is the origin"""
    O = []; W = lambda x: .092 * math.sqrt(max(0, 1 - ((x + .035) / .150) ** 2)) if x < -.035 else .092 * (1 - sst(-.035, .30, x) * .82)
    V = []; F = []; U = []; X = [-.182] + span(-.175, .28, 20); n = 14
    for x in X:
        for k in range(n + 1): w = PI * k / n; r = max(.004, W(x)); V.append((x, .100 * (r / .092) ** .85 * math.sin(w), r * math.cos(w)))
    for i in range(len(X) - 1):
        for k in range(n): a = i * (n + 1) + k; F.append((a, a + 1, a + n + 2, a + n + 1)); U.append(((k * .022, X[i]), (k * .022 + .022, X[i]), (k * .022 + .022, X[i + 1]), (k * .022, X[i + 1])))
    O.append(mesh('bowl', V, F, U, 'rib', flip=(0, 0, 0))); V = []; F = []; U = []
    for x in X: r = max(.004, W(x)); V += [(x, -.004, r), (x, -.008, 0), (x, -.004, -r)]
    for i in range(len(X) - 1):
        for k in range(2): a = i * 3 + k; F.append((a, a + 1, a + 4, a + 3)); U.append(((X[i], k * .09), (X[i], k * .09 + .09), (X[i + 1], k * .09 + .09), (X[i + 1], k * .09)))
    O.append(mesh('top', V, F, U, 'board', flip=(0, .5, 0)))
    for k in range(7): w = k / 6 * 2 * PI; O.append(disc(.0042, .002, (.045 + (.014 * math.cos(w) if k < 6 else 0), -.0095, .014 * math.sin(w) if k < 6 else 0), (0, -1, 0), 'char', 7))
    O.append(rope('neck', [(.24, .006, 0), (.45, .004, 0), (.78, .002, 0)], [.0155, .0140, .0130], 'wood', 8, 1)); O.append(rope('head', [(.78, .002, 0), (.83, .010, 0), (.875, .022, 0)], [.0150, .0165, .012], 'wood', 8))
    for k in range(13): x = .755 - .47 * (1 - 2 ** (-k * 1.15 / 12)) * 1.55; O.append(rope('fr', [(x, -.0135, .0115), (x, -.0145, 0), (x, -.0135, -.0115)], .0013, 'gut', 4))
    for k, z in enumerate((.0065, 0, -.0065)): O.append(rope('str', [(-.120, -.018, z * 1.6), (.30, -.0175, z), (.80, -.0145, z)], .0008, 'silver', 3)); O.append(rope('peg', [(.805 + k * .022, -.030, 0), (.805 + k * .022, .045, 0)] if k == 1 else [(.805 + k * .022, .004, -.030), (.805 + k * .022, .004, .040)], [.0035, .0075], 'horn', 6))
    O.append(box((.008, .010, .040), (-.120, -.012, 0), 'wood')); return O


def box(size, loc, mat):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.matrix_world = T(loc) @ Matrix.Diagonal((*size, 1)); o.data.materials.append(M[mat]); return o


def daf():
    """a frame drum of 26 cm radius with rings inside; the skin looks to −y"""
    O = [loft('rim', lambda a, t: (lambda r, y: (r * math.sin(a), y, r * math.cos(a)))((.262, .262, .250, .250)[t], (-.030, .030, .030, -.030)[t]), [0, 1, 2, 3], 'wood', 40, ur=.25), disc(.257, .003, (0, -.029, 0), (0, -1, 0), 'hide', 40)]
    for k in range(16): w = 2 * PI * k / 16; O.append(rope('rg', [(.240 * math.sin(w) + .009 * math.cos(b) * math.cos(w), .008 + .009 * math.sin(b), .240 * math.cos(w) - .009 * math.cos(b) * math.sin(w)) for b in [j / 6 * 2 * PI for j in range(7)]], .0016, 'silver', 3))
    return O


def figures():
    """static people, joined from the same parts at a lower density"""
    q = .62; mt, mh = torso(q), face(.72) + jamana(.62); ua, fl_, fr_ = uarm(q=.7), farm(s=1, q=.7), farm(s=-1, q=.7); tg, sn = thigh(q), shin(q); wt, wh = wtorso(.75), face(.72, True) + klaw(); ws, wl, wr = wsleeve(), wfarm(1), wfarm(-1); tb = tanbur(); df = daf(); S = {}; X = {}; all_ = [mt, mh, ua, fl_, fr_, tg, sn, wt, wh, ws, wl, wr, tb, df]

    def upper(fem, z, hands, poles, lean=0, y=0, turn=0, skip=()):
        """trunk, head and arms; hands in figure space; returns objects and the elbow frames"""
        B = T((0, y, z)) @ Rt(lean, 4, 'X'); O = put(wt if fem else mt, B) + put(wh if fem else mh, B @ T((0, -.004 if fem else 0, .505 if fem else .55)) @ Rt(-lean * .7, 4, 'X') @ Rt(turn, 4, 'Z') @ Matrix.Scale(.95 if fem else 1, 4)); E = {}
        for i, s in enumerate((1, -1)):
            sh = B @ Vector((s * (.172 if fem else .222), 0, .385 if fem else .435)); el, hd = arm(sh, hands[i], poles[i]); O += put(ws if fem else ua, aim(sh, el, (0, -1, 0))); mx = aim(el, hd, hands[i + 2] if len(hands) > 2 and hands[i + 2] else (0, -1, 0)); E[s] = mx; f = (wl if s > 0 else wr) if fem else (fl_ if s > 0 else fr_)
            if s not in skip: O += put(f, mx)
        return O, E

    def lap(z):
        """crossed legs in wide trousers"""
        O = []
        for s in (1, -1): hip = Vector((s * .10, .02, z)); kn = Vector((s * .385, -.235, .125)); an = Vector((-s * .055, -.335 - (.04 if s > 0 else -.03), .095)); O += put(tg, aim(hip, kn, (0, 0, 1))); O += put(sn, aim(kn, an, (-s * .3, -.6, .35)))
        return O

    # sitting with the tanbur: bowl on the right thigh, neck up to the left
    TB = T((-.150, -.255, .400)) @ Rt(-.30, 4, 'Y') @ Rt(.16, 4, 'Z') @ Rt(-.18, 4, 'X')
    onneck = TB @ Vector((.62, .000, -.004)); strum = TB @ Vector((-.030, -.050, .028))
    o, e = upper(False, .20, [onneck, strum, (0, 0, 1), (.2, -.6, .5)], [(.5, .1, -.9), (-.7, .25, -.4)], lean=.10, turn=.18, skip=(-1,)); S['sitM'] = o + lap(.21) + put(tb, TB); X['sitM'] = e[-1]
    S['armM'] = put(fr_, Matrix.Identity(4))
    TW = T((-.140, -.245, .395)) @ Rt(-.34, 4, 'Y') @ Rt(.16, 4, 'Z') @ Rt(-.18, 4, 'X'); onneck = TW @ Vector((.58, 0, -.004)); strum = TW @ Vector((-.030, -.050, .028))
    def pool():      # the wide dress spread over crossed legs
        def P(a, t): r = lerps([(0, .125, .105, .225), (.22, .20, .20, .245), (.45, .40, .36, .205), (.7, .475, .455, .105), (.9, .53, .515, .030), (1, .56, .545, .012)], t); f = 1 + .055 * sst(.3, 1, t) * math.sin(a * 13 + 1.2 * math.sin(a * 3)); k = 1 + .14 * abs(math.sin(a)) * sst(.2, .5, t); return r[0] * math.sin(a) * f * k, -.055 * sst(0, .4, t) - r[1] * math.cos(a) * f, r[2] + .012 * math.sin(a * 7) * sst(.2, .5, t) * (1 - sst(.8, 1, t))
        return [loft('pl', P, span(0, 1, 16), 'dress', 60, ur=.42, v=lambda t: -t * .7), loft('pg', lambda a, t: (lambda p: (p[0] * (1 + .03 * t), p[1] * (1 + .03 * t), .010))(P(a, 1)), [0, 1], 'gold', 60, ur=.5)]
    o, e = upper(True, .225, [onneck, strum, (0, 0, 1), (.2, -.6, .5)], [(.5, .1, -.9), (-.7, .25, -.4)], lean=.10, turn=.16, skip=(-1,)); S['sitW'] = o + pool() + put(tb, TW); X['sitW'] = e[-1]; S['armW'] = put(wr, Matrix.Identity(4))
    DF = T((.185, -.300, .470)) @ Rt(.22, 4, 'Z') @ Rt(-.12, 4, 'X'); o, e = upper(True, .225, [DF @ Vector((.10, .02, -.262)), DF @ Vector((-.12, -.060, .08)), (0, -1, .2), (.5, -.3, .6)], [(.6, .2, -.7), (-.7, .3, -.4)], turn=-.12, skip=(-1,)); S['sitD'] = o + pool() + put(df, DF); X['sitD'] = e[-1]

    # the line: hands joined at the hip, shoulders close. neighbours stand .60 m apart
    hz = .815
    S['dM'], _ = upper(False, .95, [(.30, -.075, hz), (-.30, -.075, hz), (.9, -.4, 0), (-.9, -.4, 0)], [(.35, .8, -.1), (-.35, .8, -.1)], lean=.03)
    o, _ = upper(True, .965, [(.30, -.075, hz), (-.30, -.075, hz), (.9, -.4, 0), (-.9, -.4, 0)], [(.35, .8, -.1), (-.35, .8, -.1)], lean=.03); S['dW'] = o + skirt(.965, .85, h=.895)
    S['dL'], _ = upper(False, .95, [(.30, -.075, hz), (-.40, -.16, 1.86), (.9, -.4, 0), (0, -1, .3)], [(.35, .8, -.1), (-.8, .1, -.4)], lean=.02, turn=-.25)
    for s, k in ((1, 'legL'), (-1, 'legR')): S[k] = put(tg, T((s * .012, 0, 0))) + put(sn, T((0, 0, -.43)) @ Rt(-.10, 4, 'X'))
    S['shoe'] = [o for o in put(sn, T((0, 0, .4345))) if o.name.startswith(('kls', 'sol'))]
    for l in all_:
        for o in l: o.hide_render = True
    for k, l in S.items():
        if k == 'shoe': continue
    print('ELBOWS', {k: [[round(c, 4) for c in r] for r in m] for k, m in X.items()}); return S, X


def yup(m):
    """Blender matrix → three.js column-major elements"""
    C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); r = C @ m @ C.inverted(); return [round(r[i][j], 5) for j in range(4) for i in range(4)]


PAL = dict(jacket=(.40, .29, .17), cloth=(.40, .29, .17), lapel=(.28, .19, .11), shirt=(.86, .84, .78), sash=(.45, .06, .08), scarf=(.75, .75, .75), fringe=(.05, .05, .05), skin=(.60, .37, .24), hair=(.025, .018, .014), eye=(.9, .88, .85), iris=(.03, .015, .01), lip=(.55, .10, .09), shoe=(.9, .88, .82), sole=(.06, .04, .03), wood=(.27, .13, .06), char=(.04, .035, .03), iron=(.07, .07, .08), horn=(.10, .06, .035), leather=(.13, .035, .02), silver=(.7, .7, .72), gold=(.85, .55, .12), ruby=(.55, .01, .03), velvet=(.10, .01, .07), dress=(.6, .03, .10), veil=(.85, .80, .70), rib=(.34, .15, .06), board=(.62, .40, .20), gut=(.75, .65, .45), hide=(.85, .78, .62), rr=(.75, .02, .03), ry=(.95, .62, .02), rg=(.01, .36, .10))


def render(path, L):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = False; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .7, 1)
    for m in bpy.data.materials:
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        if b: b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Roughness'].default_value = .35 if m.name in ('gold', 'silver') else .75; b.inputs['Metallic'].default_value = 1 if m.name in ('gold', 'silver') else 0
    bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(K.mat('g', (.3, .3, .3))); l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; so = K.link(l, 's'); so.rotation_euler = (.9, .1, -.5); cam = bpy.data.cameras.new('c'); co = K.link(cam, 'c'); sc.camera = co
    for i, (p, t, f, r) in enumerate(L): cam.lens = f; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = r; sc.render.filepath = path.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)


def hero():
    P = dict(torso=torso(), head=face(1.25) + jamana(), uarm=uarm(), farmL=farm(s=1), farmR=farm(s=-1), thigh=thigh(), shin=shin(), torch=torch()); return P


if __name__ == '__main__':
    K.reset(); M.update({n: K.mat(n, c) for n, c in PAL.items()}); P = hero(); S, X = figures()
    if sys.argv[1] != '-':
        p = []
        for k, o in P.items(): K.export(p, k, o, uv=True, ao=dict(dist=.22, rays=24))
        for k, o in S.items():
            j = K.export(p, k, o, uv=True, ao=dict(dist=.22, rays=14), extra=yup(X[k]) if k in X else None)
            if k in ('sitM', 'sitW', 'sitD', 'dM', 'dW', 'dL'):      # a light twin for the distance
                q = K.link(j.copy(), k + '_l'); K.mods(q, ('DECIMATE', dict(ratio=.17))); K.export(p, k + '_l', q, uv=True, ao=dict(dist=.22, rays=12))
        K.write(p, sys.argv[1], 'Newroz Torch: the torch bearer, dancers and players in Kurdish dress')
    if len(sys.argv) > 2:
        put(P['torso'], T((0, 0, .95)), 0); put(P['head'], T((0, 0, 1.50)), 0)
        for s in (1, -1):
            a = .5 * s; h = T((s * .10, 0, .93)) @ Rt(a, 4, 'X'); put(P['thigh'], h); put(P['shin'], h @ T((0, 0, -.43)) @ Rt(-.8 if s < 0 else -.2, 4, 'X')); u = T((s * .235, 0, 1.39)) @ Rt(-.2 if s > 0 else 1.85, 4, 'X') @ Rt(-s * .16, 4, 'Y'); put(P['uarm'], u); f = u @ T((0, 0, -.27)) @ Rt(.5, 4, 'X'); put(P['farmL' if s > 0 else 'farmR'], f)
            if s < 0: put(P['torch'], T(f @ Vector((0, 0, -.27))) @ Rt(.18, 4, 'X'))
        for k in ('thigh', 'shin', 'uarm', 'farmL', 'farmR', 'torch'):
            for o in P[k]: o.hide_render = True
        at = dict(sitM=2.0, sitW=3.2, sitD=4.4, dL=6.0, dW=6.6, dM=7.2)
        for k, x in at.items():
            put(S[k], T((x, 0, 0)), 0)
            if k in X: put(S['armM' if k == 'sitM' else 'armW'], T((x, 0, 0)) @ X[k])
            if k in ('dL', 'dM'): put(S['legL'], T((x + .1, 0, .93))); put(S['legR'], T((x - .1, 0, .93)) @ Rt(-.5, 4, 'X'))
        for k in ('armM', 'armW', 'legL', 'legR', 'shoe'):
            for o in S[k]: o.hide_render = True
        render(sys.argv[2], [((.9, -2.9, 1.35), (0, 0, 1.02), 55, (760, 900)), ((.42, -.95, 1.68), (0, 0, 1.55), 60, (760, 760)), ((-1.2, 2.7, 1.5), (0, 0, 1.0), 55, (640, 900)), ((3.2, -3.6, 1.1), (3.2, 0, .5), 42, (1400, 700)), ((6.6, -3.3, 1.2), (6.6, 0, .95), 50, (900, 900)), ((6.75, -1.0, 1.55), (6.6, 0, 1.48), 60, (760, 760))])
