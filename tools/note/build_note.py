"""Builds the sticky-note sheet used by src/js/sticky-notes.js.

Run:  blender --background --factory-startup --python tools/note/build_note.py -- <out_dir>

Makes a finely divided sheet (aspect 923:824, height 1) whose bottom-right corner is rolled up
toward the viewer around a fold line, like the design's notes. UVs are the FLAT sheet, so a
texture (paper + text) drawn flat follows the curl. Shape keys:
  Basis = the curl in the design, 'less' = almost flat, 'more' = curled further.
Saves sticky-note.blend (source), sticky-note.glb (web) and preview.png into <out_dir>.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
os.makedirs(out, exist_ok=True)

W, H = 923 / 824, 1.0
NX, NY = 84, 75
D = Vector((-0.54, 0.84)).normalized()  # from the bottom-right corner into the sheet (the flap tip points this way)
PERP = Vector((0.84, 0.54)).normalized()
CONE = 1.2                             # roll gets a little softer away from the diagonal: round, open curl (no sharp tip)
BOW = 0.012                            # faint lift of the free bottom (the top edge is glued)

SHAPES = {                              # fold line distance from the corner, roll radius
    'rest': (0.235, 0.070),
    'less': (0.140, 0.170),
    'more': (0.320, 0.075),
}

def curl(u, v, L, r):
    """(u right, v up) on the flat sheet -> (x, lift toward viewer, y)."""
    p = Vector((u - W, v))
    s, w = p.dot(D), p.dot(PERP)
    rr = r * (1 + CONE * (abs(w) / max(L, 1e-6)) ** 2)   # softer roll toward the edges
    lift = 0.0
    if s < L:
        t = L - s
        phi = t / rr
        if phi <= math.pi:
            s2, lift = L - rr * math.sin(phi), rr * (1 - math.cos(phi))
        else:
            s2, lift = L + (t - math.pi * rr), 2 * rr
        p = D * s2 + PERP * w
    lift += BOW * (1 - v / H) ** 2
    return p.x + W, lift, p.y

def co(u, v, shape):
    x, lift, y = curl(u, v, *SHAPES[shape])
    return (x - W / 2, -lift, y - H / 2)      # Blender: -Y = toward the front camera, Z up

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

me = bpy.data.meshes.new('StickyNote')
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
grid = [[bm.verts.new(co(W * i / NX, H * j / NY, 'rest')) for i in range(NX + 1)] for j in range(NY + 1)]
flat = {}
for j in range(NY + 1):
    for i in range(NX + 1):
        flat[grid[j][i]] = (i / NX, j / NY)
for j in range(NY):
    for i in range(NX):
        # winding chosen so the front faces -Y (toward the camera)
        f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        for l in f.loops:
            l[uvl].uv = flat[l.vert]
bm.to_mesh(me)
bm.free()
for p in me.polygons:
    p.use_smooth = True
ob = bpy.data.objects.new('StickyNote', me)
bpy.context.scene.collection.objects.link(ob)

ob.shape_key_add(name='Basis', from_mix=False)
for name in ('less', 'more'):
    k = ob.shape_key_add(name=name, from_mix=False)
    n = 0
    for j in range(NY + 1):
        for i in range(NX + 1):
            k.data[n].co = co(W * i / NX, H * j / NY, name)
            n += 1

# preview: front camera + light, workbench render of the three shapes side by side
mat = bpy.data.materials.new('Paper'); mat.diffuse_color = (0.86, 0.91, 0.86, 1)
me.materials.append(mat)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
bpy.context.scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = float(os.environ.get('NOTE_ZOOM', '1.35'))
cam.location = (float(os.environ.get('NOTE_CX', '0')), -5, float(os.environ.get('NOTE_CY', '0'))); cam.rotation_euler = (math.radians(90), 0, 0)
sc = bpy.context.scene; sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_shadows = True
sc.render.resolution_x, sc.render.resolution_y = 520, 460
sc.render.film_transparent = True
for name, infl in (('rest', (0, 0)), ('less', (1, 0)), ('more', (0, 1))):
    me.shape_keys.key_blocks['less'].value, me.shape_keys.key_blocks['more'].value = infl
    sc.render.filepath = os.path.join(out, f'preview-{name}.png')
    bpy.ops.render.render(write_still=True)
me.shape_keys.key_blocks['less'].value = me.shape_keys.key_blocks['more'].value = 0
for o in (cam,):
    bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'sticky-note.blend'))
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
bpy.context.view_layer.objects.active = ob
bpy.ops.export_scene.gltf(
    filepath=os.path.join(out, 'sticky-note.glb'), export_format='GLB', use_selection=True,
    export_morph=True, export_morph_normal=True, export_materials='NONE',
    export_normals=True, export_apply=False)
print('BUILD OK', len(me.vertices))
