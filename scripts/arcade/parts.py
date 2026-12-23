"""entekhab.net · Bitcoin Arcade — small modelling helpers shared by the model scripts.
Author: Omid Dabbaghchi Mokri"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Vector
import pack as K

lerp = lambda a, b, t: a + (b - a) * t


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)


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
