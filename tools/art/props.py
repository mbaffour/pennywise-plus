"""Models and renders the object on each page's banner:  python props.py <out folder> [names...] [--size 320] [--samples 96]

pig (Goals), bag (Transactions), lens (Analytics), story (Reports), wand (Rules), box (Import),
gear (Settings), cup (a goal reached).
"""
import argparse, math
from pathlib import Path
import bpy, bmesh
from mathutils import Vector

a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('names', nargs='*'); a.add_argument('--size', type=int, default=320); a.add_argument('--samples', type=int, default=96); A = a.parse_args()
R = math.radians


def rgb(h): return [(lambda x: x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)] + [1]


def mat(colour, metal=0, rough=.32, glass=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, v in {'Base Color': rgb(colour), 'Metallic': metal, 'Roughness': rough, 'Transmission Weight': glass, 'IOR': 1.15 if glass else 1.45, 'Coat Weight': 0 if metal or glass else .35, 'Coat Roughness': .15}.items(): b.inputs[k].default_value = v
    return m


def done(o, m, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth: o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=R(40))
    return o


def mod(o, kind, **k):
    x = o.modifiers.new(kind, kind)
    for n, v in k.items(): setattr(x, n, v)
    return o


def ball(at, size, m, turn=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, location=at, rotation=turn); o = bpy.context.object; o.scale = size if isinstance(size, tuple) else (size,) * 3; return done(o, m)


def rod(p, q, r, m, r2=None):
    p, q = Vector(p), Vector(q); d = q - p; bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(p + q) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler()); o = bpy.context.object; mod(o, 'BEVEL', width=min(r, .06) * .6, segments=4, limit_method='ANGLE'); return done(o, m)


def block(at, size, m, turn=(0, 0, 0), round=.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=turn); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); mod(o, 'BEVEL', width=round, segments=6); return done(o, m)


def ring(at, r, thick, m, turn=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=thick, major_segments=96, minor_segments=24, location=at, rotation=turn); o = bpy.context.object; o.scale = scale; return done(o, m)


def flat(points, depth, m, at=(0, 0, 0), turn=(R(90), 0, 0), round=.05):
    """A shape drawn as x, z points and given a thickness."""
    bm = bmesh.new(); bm.faces.new([bm.verts.new((x, y, 0)) for x, y in points]); me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('f', me); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = turn; mod(o, 'SOLIDIFY', thickness=depth, offset=0); mod(o, 'BEVEL', width=round, segments=5, limit_method='ANGLE', angle_limit=R(30)); return done(o, m)


def lathe(profile, m, seg=96):
    bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(t), r * math.sin(t), z)) for t in (2 * math.pi * i / seg for i in range(seg))] if r > 1e-6 else [bm.verts.new((0, 0, z))] for r, z in profile]
    for p, q in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new(list(dict.fromkeys([p[i % len(p)], p[(i + 1) % seg % len(p)], q[(i + 1) % seg % len(q)], q[i % len(q)]])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); return done(o, m)


def coin(at, r, m, turn):
    o = rod((0, 0, -r * .11), (0, 0, r * .11), r, m); o.location = at; o.rotation_euler = turn
    i = ring(at, r * .74, r * .05, m, turn); return o, i


def star(n=5, r=1, inner=.48): return [((r if i % 2 == 0 else r * inner) * math.sin(math.pi * i / n), (r if i % 2 == 0 else r * inner) * math.cos(math.pi * i / n)) for i in range(2 * n)]


GOLD = lambda: mat('#ffc02e', 1, .2)


def pig():
    p, d, dark = mat('#ff8fb0'), mat('#f26d95'), mat('#33202a', rough=.15)
    ball((0, 0, 0), (1.12, .92, .9), p); ball((-1.0, -.12, .02), (.36, .36, .33), d)
    for y in (-.25, .01): ball((-1.335, y - .02, .04), (.04, .06, .09), dark)
    for x in (-.58, .56):
        for y in (-.44, .44): rod((x, y, -.62), (x, y, -1.05), .23, p, .2)
    for y, s in ((-.42, 1), (.36, -1)): flat([(-.24, 0), (.24, 0), (.0, .46)], .1, d, (-.55, y, .68), (R(74 if s > 0 else 106), R(-14), R(-24)), .045)
    ball((-.83, -.5, .3), .085, dark); ball((-.855, -.565, .335), .026, mat('#ffffff'))
    ring((1.2, 0, .18), .15, .05, d, (R(90), 0, R(20))); block((.1, 0, .87), (.55, .12, .1), dark, round=.03)
    coin((.12, 0, 1.24), .42, GOLD(), (R(90), 0, R(18)))


def bag():
    b, w, y = mat('#5fa8ff'), mat('#ffffff'), mat('#ffc02e')
    bm = block((0, 0, -.1), (1.7, .85, 1.75), b, round=.07)
    for v in bm.data.vertices:
        if v.co.z > 0: v.co.x *= .9; v.co.y *= .86
    block((0, 0, .8), (1.5, .7, .06), mat('#2c5fa8'), round=.02)
    for y0 in (-.33, .33): ring((0, y0, .8), .38, .055, w, (R(90), 0, 0), (1, 1.15, 1))
    flat(star(), .12, y, (0, -.47, -.12), (R(90), 0, 0), .05).scale = (.44, .44, 1)
    coin((1.02, -.42, -.62), .36, GOLD(), (R(78), 0, R(24)))


def lens():
    for x, h, c in ((-.75, .8, '#62a9ec'), (-.18, 1.35, '#ffc02e'), (.39, 1.0, '#ff8552')): block((x, .3, h / 2 - .95), (.44, .44, h), mat(c), round=.09)
    m = mat('#f3f5f8', .9, .22); t = (R(90), 0, 0); c = (.42, -.55, .28)
    ring(c, .68, .1, m, t); o = rod((0, 0, -.02), (0, 0, .02), .66, mat('#e8fbff', 0, .02, 1)); o.location = c; o.rotation_euler = t
    rod((c[0] + .5, c[1], c[2] - .5), (c[0] + 1.02, c[1], c[2] - 1.06), .115, mat('#7a4fd0'))


def story():
    for x, z, r, c in ((.42, .1, -14, '#62a9ec'), (.18, .05, -5, '#ffc02e')): block((x, .34 - x * -.3, z), (1.35, .14, 1.95), mat(c), (0, R(-r), 0), .16)
    block((-.14, -.12, 0), (1.35, .16, 1.95), mat('#ff6f91'), (0, R(-5), 0), .17)
    flat([(-.3, -.42), (-.3, .42), (.44, 0)], .2, mat('#ffffff'), (-.13, -.26, .02), (R(90), R(-5), 0), .07)


def wand():
    d = mat('#352a5c', rough=.2); rod((-.95, 0, -1.05), (.32, 0, .28), .115, d); rod((.12, 0, .07), (.34, 0, .3), .125, mat('#ffffff'))
    flat(star(), .3, GOLD(), (.55, -.05, .55), (R(90), R(-12), 0), .08).scale = (.72, .72, 1)
    for at, s, c in (((-.5, -.1, .72), .24, '#62e0c8'), ((1.05, -.2, -.42), .2, '#ff8fb0'), ((-.98, 0, -.02), .13, '#ffc02e')): flat(star(4, 1, .36), .3, mat(c), at, (R(90), R(10), 0), .04).scale = (s, s, .5)


def box():
    c, i, t = mat('#e0a566', rough=.5), mat('#a8733d', rough=.6), mat('#62a9ec')
    for at, s in (((0, -.62, -.4), (1.6, .07, 1.1)), ((0, .62, -.4), (1.6, .07, 1.1)), ((-.78, 0, -.4), (.07, 1.24, 1.1)), ((.78, 0, -.4), (.07, 1.24, 1.1)), ((0, 0, -.92), (1.6, 1.24, .07))): block(at, s, c, round=.02)
    block((0, -.9, .02), (1.55, .62, .06), c, (R(28), 0, 0), .02); block((-1.02, 0, .3), (.55, 1.2, .06), c, (0, R(-38), 0), .02); block((1.02, 0, .3), (.55, 1.2, .06), c, (0, R(38), 0), .02)
    flat([(-.2, .75), (.2, .75), (.2, .1), (.5, .1), (0, -.5), (-.5, .1), (-.2, .1)], .24, t, (0, 0, .62), round=.06)


def gear():
    n = 9; pts = []
    for i in range(n):
        for f, r in ((-.32, .78), (-.2, 1.06), (.2, 1.06), (.32, .78)): t = 2 * math.pi * (i + f) / n; pts.append((r * math.sin(t), r * math.cos(t)))
    g = flat(pts, .42, mat('#8fa3bd', .75, .28), (0, 0, 0), (R(82), R(8), R(-22)), .07)
    for r, m, d in ((.56, mat('#ffc02e'), .5), (.26, mat('#3b4659'), .56)): o = rod((0, 0, -d / 2), (0, 0, d / 2), r, m); o.rotation_euler = g.rotation_euler
    s = flat(pts, .42, mat('#ff8552'), (.98, -.3, -.78), (R(82), R(20), R(-22)), .12); s.scale = (.44, .44, .6)
    o = rod((0, 0, -.16), (0, 0, .16), .19, mat('#ffffff')); o.location = s.location; o.rotation_euler = s.rotation_euler


def cup():
    g = GOLD(); lathe([(0, -1.0), (.55, -1.0), (.58, -.94), (.55, -.86), (.2, -.72), (.13, -.5), (.16, -.34), (.5, -.14), (.76, .25), (.86, .95), (.92, 1.02), (.86, 1.06), (.8, 1.0), (.7, .3), (.4, .0), (0, -.1)], g)
    for x in (-1, 1): ring((x * .9, 0, .48), .34, .075, g, (R(90), 0, 0), (1, 1.15, 1))
    lathe([(0, -1.3), (.68, -1.3), (.72, -1.26), (.72, -1.04), (.68, -1.0), (0, -1.0)], mat('#4b2e83'))
    flat(star(), .12, mat('#ffffff'), (0, -.84, .5), (R(82), 0, 0), .04).scale = (.32, .32, 1)


VIEW = {'pig': (-38, 14), 'bag': (-24, 16), 'lens': (8, 10), 'story': (18, 8), 'wand': (8, 4), 'box': (26, 28), 'gear': (6, 8), 'cup': (0, 12)}
out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
for name in A.names or list(VIEW):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; globals()[name](); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); pts = [o.matrix_world @ v.co for o in S.objects if o.type == 'MESH' for v in o.evaluated_get(dg).data.vertices]
    turn, tilt = (R(v) for v in VIEW[name])
    c = Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])
    aim = bpy.data.objects.new('aim', None); aim.location = c; S.collection.objects.link(aim)
    def look(o): k = o.constraints.new('TRACK_TO'); k.target = aim; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'
    face = lambda x, y, z: c + Vector((x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z))
    for at, size, p, colour in [((-3.4, -3.4, 4.2), (2.6, 3.4), 420, '#ffffff'), ((3.8, -1.6, 1.6), (1.2, 4), 170, '#dfe9ff'), ((0, 3.6, 3), (4, 2), 260, '#fff1dc'), ((0, -4.5, -.6), (4, 1.6), 90, '#ffffff')]:
        d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = p; d.color = rgb(colour)[:3]; o = bpy.data.objects.new('l', d); o.location = face(*at); o.visible_camera = False; o.visible_transmission = False; S.collection.objects.link(o); look(o)
    S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; bg = next(n for n in S.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.5, .52, .56, 1); bg.inputs[1].default_value = .8
    cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('cam', cam); co.location = face(0, -8.6 * math.cos(tilt), 8.6 * math.sin(tilt)); S.collection.objects.link(co); look(co); S.camera = co
    S.render.engine = 'CYCLES'; S.cycles.samples = A.samples; S.cycles.use_denoising = True; S.cycles.max_bounces = 8; S.render.film_transparent = True; S.cycles.film_transparent_glass = True
    S.render.resolution_x = S.render.resolution_y = A.size; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'
    # Move back or in until the object fills the picture
    bpy.context.view_layer.update(); from bpy_extras.object_utils import world_to_camera_view as see
    far = max(max(abs(v.x - .5), abs(v.y - .5)) for v in (see(S, co, p) for p in pts)); cam.lens *= .47 / far
    S.render.filepath = str(out / f'{name}.png'); bpy.ops.render.render(write_still=True)
