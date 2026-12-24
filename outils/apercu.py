import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene import *
tex, out = sys.argv[1], sys.argv[2]; objs, piv, fc = construire(tex); tourner(piv, 38, 62); L = lumieres(); s = bpy.context.scene
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .75, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0
s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 800, 450; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = -.4
s.render.image_settings.file_format = 'JPEG'
def cam(n, p, t, f=20):
    c = bpy.data.cameras.new(n); c.lens = f; o = bpy.data.objects.new(n, c); o.location = p; o.rotation_euler = (V(t)-V(p)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); s.camera = o; s.render.filepath = f'{out}/{n}.jpg'; bpy.ops.render.render(write_still=True)
V1 = [('fond', (1.6, -3.4, 1.65), (-.3, 4, 1.35), 18), ('devant', (3.2, 3.2, 1.8), (-1.5, -3, .9), 16), ('auget', (-.9, 1.6, 1.75), (.6, 4.2, 1.5), 20), ('table', (-1.2, 1.9, 1.35), (-2.6, .6, .7), 28)]
for o in L['lampes']: o.hide_render = True
for v in V1:
    if len(sys.argv) < 4 or v[0] in sys.argv[3:]: cam(*v)
if len(sys.argv) < 4 or 'nuit' in sys.argv[3:]:
    for k in L: 
        for o in L[k]: o.hide_render = (k != 'lampes')
    cam('nuit', *V1[0][1:])
