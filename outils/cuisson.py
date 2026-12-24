"""Cuisson des lightmaps (Cycles) + export binaire de la salle.  python cuisson.py textures sortie taille échantillons"""
import sys, os, json, ctypes, glob, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene import *
import numpy as np
tex, out, SZ, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True)
objs, piv, FC = construire(tex); L = lumieres(); s = bpy.context.scene; t0 = time.time()
def log(*a): print(f'[{time.time()-t0:6.0f}s]', *a, flush=True)
for o in objs:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='wn')
for o in objs[:2]:   # dépliage UV2
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.uv_layers.active = o.data.uv_layers['LM']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=3/2048 if o.name == 'mobilier' else 5/2048, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(o.data.loops)*2, 'f'); o.data.uv_layers['LM'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); o.data.calc_loop_triangles(); T3 = np.empty(len(o.data.loop_triangles)*3, 'i'); o.data.loop_triangles.foreach_get('loops', T3)
    p = uv[T3.reshape(-1, 3)]; e1, e2 = p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]; log(o.name, 'uv', uv.min(0), uv.max(0), 'couverture', abs(e1[:, 0]*e2[:, 1]-e1[:, 1]*e2[:, 0]).sum()/2)
# --- export géométrie
buf = bytearray(); meta = {}
for o in objs:
    me = o.data; me.calc_loop_triangles(); nt = len(me.loop_triangles); nl = len(me.loops)
    def get(c, n, k, t='f'): a = np.empty(len(c)*k, t); c.foreach_get(n, a); return a.reshape(-1, k)
    co = get(me.vertices, 'co', 3); vi = get(me.loops, 'vertex_index', 1, 'i')[:, 0]; nr = get(me.corner_normals, 'vector', 3); uv = get(me.uv_layers['UV'].data, 'uv', 2); lm = get(me.uv_layers['LM'].data, 'uv', 2)
    cl = get(me.color_attributes['Col'].data, 'color', 4)[:, :3] if 'Col' in me.color_attributes else np.ones((nl, 3), 'f')
    T3 = get(me.loop_triangles, 'loops', 3, 'i'); mi = get(me.loop_triangles, 'material_index', 1, 'i')[:, 0]
    P = co[vi]; P = np.c_[P[:, 0], P[:, 2], -P[:, 1]]; N3 = np.c_[nr[:, 0], nr[:, 2], -nr[:, 1]]
    rows = np.zeros(nl, dtype=[('p', '<f4', 3), ('n', 'i1', 4), ('u', '<f4', 2), ('l', '<u2', 2), ('c', 'u1', 4)])
    rows['p'] = P; rows['n'][:, :3] = np.round(np.clip(N3, -1, 1)*127); rows['u'] = uv; rows['l'] = np.round(np.clip(lm, 0, 1)*65535); rows['c'][:, :3] = np.round(np.clip(cl, 0, 1)**(1/2.2)*255); rows['c'][:, 3] = 255
    for m in np.unique(mi):
        idx = T3[mi == m].ravel(); u, inv = np.unique(rows[idx].view('V%d' % rows.itemsize), return_inverse=True); u = u.view(rows.dtype)
        name = me.materials[m].name; it = '<u4' if len(u) > 65535 else '<u2'; ind = inv.astype(it).tobytes()
        meta.setdefault('parts', []).append(dict(groupe=o.name, mat=name, v=len(u), i=len(inv), o=len(buf), io=len(buf)+u.nbytes, i32=it == '<u4')); buf += u.tobytes()+ind; buf += b'\0'*((-len(buf)) % 4)
open(f'{out}/salle.bin', 'wb').write(buf); log('géométrie', len(buf)/1e6, 'Mo', sum(p['i'] for p in meta['parts'])//3, 'triangles')
# --- cuisson
s.render.engine = 'CYCLES'; c = s.cycles; c.samples = SPP; c.use_adaptive_sampling = False; c.max_bounces = 7; c.diffuse_bounces = 6; c.glossy_bounces = 1; c.sample_clamp_indirect = 12; c.caustics_reflective = c.caustics_refractive = False; c.use_denoising = False
for m in bpy.data.materials:   # diffus pur : l'albédo compte, pas les reflets
    b = m.node_tree.nodes.get('Principled BSDF')
    if b: b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Metallic'].default_value = 0
w = bpy.data.worlds.new('w'); s.world = w
bk = s.render.bake; bk.use_pass_color = False; bk.margin_type = 'EXTEND'; bk.margin = 4
import importlib.util as iu; od = ctypes.CDLL(glob.glob(os.path.dirname(iu.find_spec('bpy').origin)+'/lib/libOpenImageDenoise.so*')[0])
VP, CP, SZT = ctypes.c_void_p, ctypes.c_char_p, ctypes.c_size_t
od.oidnNewDevice.restype = od.oidnNewFilter.restype = VP; od.oidnNewDevice.argtypes = [ctypes.c_int]; od.oidnCommitDevice.argtypes = od.oidnCommitFilter.argtypes = od.oidnExecuteFilter.argtypes = [VP]; od.oidnNewFilter.argtypes = [VP, CP]
od.oidnSetSharedFilterImage.argtypes = [VP, CP, VP, ctypes.c_int]+[SZT]*5; od.oidnGetDeviceError.argtypes = [VP, ctypes.POINTER(CP)]; od.oidnSetFilterBool.argtypes = [VP, CP, ctypes.c_bool]
dev = od.oidnNewDevice(1); od.oidnCommitDevice(dev)
def debruit(a):
    a = np.ascontiguousarray(a, 'f4'); r = np.zeros_like(a); h, wd = a.shape[:2]
    for kind in (b'RT',):
        f = od.oidnNewFilter(dev, kind)
        for n, q in ((b'color', a), (b'output', r)): od.oidnSetSharedFilterImage(f, n, q.ctypes.data, 3, wd, h, 0, 0, 0)
        if kind == b'RT': od.oidnSetFilterBool(f, b'hdr', True)
        od.oidnCommitFilter(f); od.oidnExecuteFilter(f); e = CP(); code = od.oidnGetDeviceError(dev, ctypes.byref(e))
        if code == 0 and r.max() > 0: return r
        log('oidn', kind, code, e.value)
    raise SystemExit('débruitage impossible')
def cuire(o, wd, h, spp, direct):
    c.samples = spp; im = bpy.data.images.new('cuisson', wd, h, float_buffer=True, is_data=True)
    for sl in o.material_slots: n = sl.material.node_tree.nodes['CUISSON']; n.image = im; sl.material.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'} if direct else {'INDIRECT'}, use_clear=True, margin=4, margin_type='EXTEND', uv_layer='LM')
    a = np.empty(wd*h*4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(h, wd, 4)[..., :3].copy()
    for sl in o.material_slots: sl.material.node_tree.nodes['CUISSON'].image = None
    bpy.data.images.remove(im); return a
def cacher(objs_, v):
    for o in objs_: o.hide_render = v
json.dump(meta, open(f'{out}/salle.json', 'w'))
VOL = objs[2:]+[FC[k] for k in ('gi', 'go', 'di', 'do')]
JEUX = (('ciel', True), ('soleil', False), ('lampes', True)); ANG = [0, 30, 60, 90, 135, 180]
# surfaces du tableau, volets à divers angles (petites cartes, très échantillonnées)
if 'faces' in sys.argv[5:] or len(sys.argv) < 6:
    R = {}
    for jeu, direct in JEUX:
        for k in L: cacher(L[k], k != jeu)
        for cote in 'gd':
            for i, an in enumerate(ANG):
                tourner(piv, an if cote == 'g' else 0, an if cote == 'd' else 0); bpy.context.view_layer.update()
                for f, wd, h in ((cote+'i', 20, 26), (cote+'o', 20, 26), ('centre', 40, 26)):
                    R[f'{jeu}_{f}_{cote}{i}'] = cuire(FC[f], wd, h, max(64, SPP*10), direct)
        log('faces', jeu)
    np.savez(f'{out}/faces.npz', **R); tourner(piv, 0, 0)
if 'salle' in sys.argv[5:] or len(sys.argv) < 6:
    cacher(VOL, True)
    for jeu, direct in JEUX:
        for k in L: cacher(L[k], k != jeu)
        for o in objs[:2]:
            a = cuire(o, SZ, SZ, SPP, direct); r = debruit(a); np.save(f'{out}/{o.name}_{jeu}.npy', r.astype('f2')); log(jeu, o.name, 'moy', a.mean(), '->', r.mean(), 'max', a.max(), r.max())
log('fini')
