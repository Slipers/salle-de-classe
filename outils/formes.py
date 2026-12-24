"""Petite boîte à outils de modélisation : tout s'accumule dans un bmesh par groupe (murs / mobilier)."""
import bpy, bmesh, math, random
from mathutils import Vector as V, Matrix as M, Euler
rnd = random.Random(12)
MATS = ['parquet', 'chene', 'hetre', 'mur_haut', 'mur_bas', 'plafond', 'peinture', 'metal', 'affiches', 'globe', 'lampe', 'feuille', 'alu']
ACC = {}
def hexc(h): return tuple((int(h[i:i+2], 16)/255)**2.2 for i in (1, 3, 5)) + (1.0,)
class G:
    cur = None
def group(n):
    if n not in ACC:
        b = bmesh.new(); b.loops.layers.uv.new('UV'); b.loops.layers.uv.new('LM'); b.loops.layers.float_color.new('Col'); ACC[n] = b
    G.cur = ACC[n]
_tmp = None
def _commit(bm, mat, color, xf=None, uvmode=None, grain='x', scale=1.0, smooth=True, noise=0.0):
    global _tmp
    uv = bm.loops.layers.uv.get('UV') or bm.loops.layers.uv.new('UV')
    if not bm.loops.layers.uv.get('LM'): bm.loops.layers.uv.new('LM')
    cl = bm.loops.layers.float_color.get('Col') or bm.loops.layers.float_color.new('Col')
    bm.normal_update()
    ou, ov = rnd.random()*7, rnd.random()*7
    if uvmode == 'world': ou = ov = 0
    gi = 'xyz'.index(grain); c = hexc(color) if color else (1, 1, 1, 1)
    if noise: k = 1+rnd.uniform(-noise, noise); c = tuple(min(1, x*k) for x in c[:3])+(1,)
    mi = MATS.index(mat)
    for f in bm.faces:
        f.material_index = mi; f.smooth = smooth
        n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
        ax = [i for i in range(3) if i != a]
        if gi in ax: ax = [gi]+[i for i in ax if i != gi]
        for l in f.loops:
            l[cl] = c
            if uvmode != 'keep': l[uv].uv = (l.vert.co[ax[0]]*scale+ou, l.vert.co[ax[1]]*scale+ov)
    if xf: bm.transform(xf); 
    if xf and xf.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if _tmp is None: _tmp = bpy.data.meshes.new('tmp')
    _tmp.clear_geometry(); bm.to_mesh(_tmp); bm.free(); G.cur.from_mesh(_tmp)
STACK = [M.Identity(4)]
class at:
    def __init__(s, loc=(0, 0, 0), rz=0, rx=0, ry=0): s.m = M.Translation(loc) @ Euler((rx, ry, rz)).to_matrix().to_4x4()
    def __enter__(s): STACK.append(STACK[-1] @ s.m)
    def __exit__(s, *a): STACK.pop()
def T(loc=(0, 0, 0), rot=(0, 0, 0)): return STACK[-1] @ M.Translation(loc) @ Euler(rot).to_matrix().to_4x4()

def box(size, loc, mat, color=None, bevel=.004, seg=1, grain=None, rot=(0, 0, 0), skip='', noise=0, uvmode=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if skip:
        bm.normal_update(); dirs = {'-x': (0, -1), '+x': (0, 1), '-y': (1, -1), '+y': (1, 1), '-z': (2, -1), '+z': (2, 1)}
        for s in skip.split(): i, sg = dirs[s]; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal[i]*sg > .9], context='FACES_ONLY')
    if bevel:
        e = [x for x in bm.edges if len(x.link_faces) == 2]
        bmesh.ops.bevel(bm, geom=e, offset=min(bevel, min(size)*.45), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    if grain is None: grain = 'xyz'[max(range(3), key=lambda i: size[i])]
    _commit(bm, mat, color, T(loc, rot), grain=grain, noise=noise, uvmode=uvmode)

def quad(p, mat, color=None, uvs=None, scale=1.0, flip=False):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV'); vs = [bm.verts.new(q) for q in p]; f = bm.faces.new(vs[::-1] if flip else vs)
    if uvs:
        uu = uvs[::-1] if flip else uvs
        for l, u in zip(f.loops, uu): l[uv].uv = u
    _commit(bm, mat, color, T(), uvmode='keep' if uvs else 'world', scale=scale, smooth=False)

def rounded(pts, r, n=4):
    P = [V(p) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, w = (a-b), (c-b); d = min(r, u.length*.49, w.length*.49); s, e = b+u.normalized()*d, b+w.normalized()*d
        for i in range(n+1): t = i/n; out.append((s*(1-t)+b*t)*(1-t)+(b*(1-t)+e*t)*t)
    return out+[P[-1]]
def tube(pts, r, mat, color=None, sides=8, fillet=0, caps=True, n=4):
    P = rounded(pts, fillet, n) if fillet else [V(p) for p in pts]
    bm = bmesh.new(); t0 = (P[1]-P[0]).normalized(); up = V((0, 0, 1)) if abs(t0.z) < .9 else V((1, 0, 0)); nrm = t0.cross(up).normalized(); rings = []
    for i, p in enumerate(P):
        t = ((P[min(i+1, len(P)-1)]-p).normalized()+(p-P[max(i-1, 0)]).normalized()); t = t.normalized() if t.length > 1e-6 else t0
        nrm = (nrm-t*nrm.dot(t)).normalized(); b = t.cross(nrm)
        rr = r(i/(len(P)-1)) if callable(r) else r
        rings.append([bm.verts.new(p+(nrm*math.cos(a)+b*math.sin(a))*rr) for a in [2*math.pi*k/sides for k in range(sides)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides): bm.faces.new((a[k], a[(k+1) % sides], b[(k+1) % sides], b[k]))
    if caps: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    _commit(bm, mat, color, T())
def lathe(prof, loc, mat, color=None, segs=20, rot=(0, 0, 0), uvsphere=False, noise=0):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV'); rings = []
    for r, z in prof: rings.append([bm.verts.new((r*math.cos(a), r*math.sin(a), z)) for a in [2*math.pi*k/segs for k in range(segs)]] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    m = len(prof)-1
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for k in range(segs):
            k2 = (k+1) % segs
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: vs, us = (a[0], b[k2], b[k]), ((k+.5, i), (k+1, i+1), (k, i+1))
            elif len(b) == 1: vs, us = (a[k], a[k2], b[0]), ((k, i), (k+1, i), (k+.5, i+1))
            else: vs, us = (a[k], a[k2], b[k2], b[k]), ((k, i), (k+1, i), (k+1, i+1), (k, i+1))
            f = bm.faces.new(vs)
            if uvsphere:
                for l, u in zip(f.loops, us): l[uv].uv = (u[0]/segs, u[1]/m)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _commit(bm, mat, color, T(loc, rot), uvmode='keep' if uvsphere else None, noise=noise)
def sheet(fn, nu, nv, th, mat, color=None, grain='x', noise=0):
    """plaque courbe épaisse : fn(u,v)->point, u,v dans [0,1]"""
    bm = bmesh.new(); g = [[bm.verts.new(fn(i/nu, j/nv)) for j in range(nv+1)] for i in range(nu+1)]
    for i in range(nu):
        for j in range(nv): bm.faces.new((g[i][j], g[i+1][j], g[i+1][j+1], g[i][j+1]))
    if th:
        bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=th); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _commit(bm, mat, color, T(), grain=grain, noise=noise)
