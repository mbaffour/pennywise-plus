"""Renders the savings jar on Home at eleven levels:  python jar.py <out folder> [--size 360] [--samples 96] [--only 5]

Coins are dropped into the jar with Blender's physics, then taken away from the top, so each
level is the same pile with fewer coins on it.
"""
import argparse, math, random
from pathlib import Path
import bpy, bmesh

a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('--size', type=int, default=360); a.add_argument('--samples', type=int, default=96); a.add_argument('--only', type=int, default=-1); a.add_argument('--coins', type=int, default=235); A = a.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
random.seed(7)


def rgb(h): return [(lambda x: x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)] + [1]


def mat(colour, metal, rough, glass=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = rgb(colour); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Transmission Weight'].default_value = glass; b.inputs['IOR'].default_value = 1.12 if glass else 1.45
    return m


def lathe(name, profile, seg, m):
    bm = bmesh.new(); rings = []
    for r, z in profile: rings.append([bm.verts.new((0, 0, z))] if r < 1e-6 else [bm.verts.new((r * math.cos(t), r * math.sin(t), z)) for t in (2 * math.pi * i / seg for i in range(seg))])
    for p, q in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg; bm.faces.new(list(dict.fromkeys([p[i % len(p)], p[j % len(p)], q[j % len(q)], q[i % len(q)]])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(35))
    o = bpy.data.objects.new(name, me); C.objects.link(o); return o


# Jar: outside going up, then inside coming down
outer = [(0, 0), (.80, 0), (.93, .05), (.99, .16), (1, .3), (1, 1.62), (.97, 1.76), (.86, 1.90), (.80, 1.97), (.80, 2.08), (.84, 2.12), (.84, 2.2)]
inner = [(.77, 2.2), (.75, 2.1), (.75, 1.96), (.81, 1.87), (.92, 1.73), (.945, 1.6), (.945, .3), (.93, .2), (.87, .11), (.76, .07), (0, .07)]
jar = lathe('jar', outer + inner, 128, mat('#f2fbff', 0, .02, 1))
# What the coins hit is simpler: a thick-walled tube of boxes and a floor, taller than the jar while they fall
bpy.ops.rigidbody.world_add(); W = S.rigidbody_world; W.substeps_per_frame = 12; W.solver_iterations = 25
def body(o, kind, shape, **k):
    bpy.context.view_layer.objects.active = o; bpy.ops.rigidbody.object_add(type=kind); r = o.rigid_body; r.collision_shape = shape
    for n, v in k.items(): setattr(r, n, v)
walls = []
def box(at, size, turn=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, turn)); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); body(o, 'PASSIVE', 'BOX', friction=.35, collision_margin=.001, use_margin=True); o.hide_render = True; walls.append(o)
box((0, 0, -.03), (3, 3, .2))
for i in range(28): t = 2 * math.pi * i / 28; box((1.17 * math.cos(t), 1.17 * math.sin(t), 4), (.5, .3, 9), t)

metals = [mat('#ffc02e', 1, .2)] * 4 + [mat('#e9edf3', 1, .18), mat('#e08f55', 1, .24)]
R, H = .27, .028
prof = [(0, H * .62), (R * .80, H * .62), (R * .84, H), (R * .96, H), (R, H * .7), (R, -H * .7), (R * .96, -H), (R * .84, -H), (R * .80, -H * .62), (0, -H * .62)]
kinds = [lathe('coin', prof, 40, m) for m in metals]
coins = []
for i in range(A.coins):
    o = bpy.data.objects.new('c', kinds[random.randrange(6)].data); C.objects.link(o); q = random.random() * 6.28; d = random.random() * .5
    o.location = (d * math.cos(q), d * math.sin(q), .5 + i * .08); o.rotation_euler = (random.uniform(-.7, .7), random.uniform(-.7, .7), random.random() * 6); body(o, 'ACTIVE', 'CYLINDER', mass=.05, friction=.35, restitution=.05, linear_damping=.12, angular_damping=.25, collision_margin=.001, use_margin=True); coins.append(o)
for k in kinds: k.hide_render = True
W.point_cache.frame_end = 300; S.frame_end = 300
for f in range(1, 301): S.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); spots = [o.evaluated_get(dg).matrix_world.copy() for o in coins]
for o in coins: bpy.context.view_layer.objects.active = o; bpy.ops.rigidbody.object_remove()
for o, m in zip(coins, spots): o.matrix_world = m
top = 1.72; coins = sorted((o for o in coins if .05 < o.matrix_world.translation.z < top and math.hypot(*o.matrix_world.translation[:2]) < .95), key=lambda o: o.matrix_world.translation.z)
print('IN JAR', len(coins), 'highest', round(coins[-1].matrix_world.translation.z, 2))
keep = set(coins)
for o in list(C.objects):
    if o.name.startswith('c') and o not in keep: o.hide_render = True

aim = bpy.data.objects.new('aim', None); aim.location = (0, 0, 1.08); C.objects.link(aim)
def look(o): c = o.constraints.new('TRACK_TO'); c.target = aim; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
for at, size, p, colour in [((-3.4, -3, 4.6), (2.4, 3.4), 420, '#ffffff'), ((3.8, -1.4, 2.6), (1, 4), 210, '#e6eeff'), ((0, 3.6, 3.2), (4, 2), 240, '#fff1dc'), ((0, -4.5, .6), (3.4, 1.4), 150, '#ffe8c8')]:
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = p; d.color = rgb(colour)[:3]; o = bpy.data.objects.new('l', d); o.location = at; o.visible_camera = False; o.visible_transmission = False; o.visible_glossy = at[1] > -4; C.objects.link(o); look(o)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; bg = next(n for n in S.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.45, .47, .5, 1); bg.inputs[1].default_value = 1
cam = bpy.data.cameras.new('c'); cam.lens = 80; co = bpy.data.objects.new('cam', cam); co.location = (0, -6.3, 3.0); C.objects.link(co); look(co); S.camera = co
S.render.engine = 'CYCLES'; S.cycles.samples = A.samples; S.cycles.use_denoising = True; S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 8; S.render.film_transparent = True; S.cycles.film_transparent_glass = True; S.cycles.caustics_refractive = False
S.render.resolution_x = int(A.size * .86); S.render.resolution_y = A.size; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'
out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
for level in range(11):
    if A.only >= 0 and level != A.only: continue
    n = round(len(coins) * level / 10)
    for i, o in enumerate(coins): o.hide_render = i >= n
    S.render.filepath = str(out / f'jar-{level}.png'); bpy.ops.render.render(write_still=True)
