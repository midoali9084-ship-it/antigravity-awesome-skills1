"""يبني جميع مجسمات المشروع بـ Blender (bpy) ويصدّرها ملفات GLB.

التشغيل:  pip install bpy numpy pillow && python tools/build_models.py [اسم مجسم ...]
المحاور: نبني في Blender بـ Z للأعلى، والوجه الأمامي نحو -Y، فيصبح في three.js نحو +Z.
"""
import math, os, sys, tempfile
import bpy, numpy as np
from mathutils import noise, Vector
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'models')
TAU = math.tau
rng = np.random.default_rng(17)


# ---------- أدوات ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


MATS = {}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mat(name, color='#ffffff', rough=.6, metal=0., alpha=1., coat=0., emit=None, vcol=False, image=None, double=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = .08
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1)
        b.inputs['Emission Strength'].default_value = 1
    if vcol:
        a = n.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if image:
        t = n.new('ShaderNodeTexImage')
        t.image = image
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = not double
    MATS[name] = m
    return m


def mesh(name, V, F, mats, *, idx=None, uv=None, smooth=True, col=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F])
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
        me.materials.append(m)
    if idx is not None:
        me.polygons.foreach_set('material_index', idx)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    if uv is not None:
        L = me.uv_layers.new(name='UVMap')
        for lp in me.loops:
            L.data[lp.index].uv = uv[lp.vertex_index]
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.c_[col, np.ones(len(col))].astype(np.float32).ravel())
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if parent:
        o.parent = parent
    return o


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.parent = parent
    return o


def mods(o, bevel=0., seg=3, sub=0, solid=0.):
    bpy.context.view_layer.objects.active = o
    if solid:
        m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = solid; m.offset = 0
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.harden_normals = False
    if sub:
        m = o.modifiers.new('u', 'SUBSURF'); m.levels = sub
    if bevel:
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o


def box(name, size, m, loc=(0, 0, 0), bevel=.02, rot=(0, 0, 0), parent=None, seg=3):
    x, y, z = [s / 2 for s in size]
    V = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return mods(mesh(name, V, F, m, loc=loc, rot=rot, parent=parent), bevel=min(bevel, min(x, y, z) * .95), seg=seg)


def grid_faces(nu, nv, wrap_u=True):
    F = []
    for j in range(nv - 1):
        for i in range(nu if wrap_u else nu - 1):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            F.append((a, b, b + nu, a + nu))
    return F


def lathe(name, prof, m, n=48, loc=(0, 0, 0), rot=(0, 0, 0), col=None, uv=False, parent=None, scale=(1, 1, 1), warp=None, smooth=True):
    """prof: قائمة (نصف القطر، الارتفاع) من الأسفل إلى الأعلى على السطح الخارجي."""
    nu = n + 1 if uv else n
    V, UV = [], []
    for j, (r, z) in enumerate(prof):
        for i in range(nu):
            t = TAU * i / n
            V.append((r * math.cos(t), r * math.sin(t), z)); UV.append((i / n, j / (len(prof) - 1)))
    if warp:
        V = [warp(*v) for v in V]
    return mesh(name, V, grid_faces(nu, len(prof), not uv), m, loc=loc, rot=rot, scale=scale, parent=parent, smooth=smooth,
                uv=UV if uv else None, col=None if col is None else np.array([col(*v) for v in V]))


def smooth_prof(pts, k=6):
    """منحنى Catmull-Rom يمر بنقاط المقطع."""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        for s in range(k):
            t = s / k; a, b, c, d = P[i - 1:i + 3]
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return [(max(float(p[0]), 0), float(p[1])) for p in out]


def super_e(a, b, c, e1=.5, e2=.5, nu=64, nv=33):
    f = lambda w, e: math.copysign(abs(w) ** e, w)
    V = []
    for j in range(nv):
        p = -math.pi / 2 + math.pi * j / (nv - 1)
        for i in range(nu):
            t = TAU * i / nu
            V.append((a * f(math.cos(p), e1) * f(math.cos(t), e2), b * f(math.cos(p), e1) * f(math.sin(t), e2), c * f(math.sin(p), e1)))
    return V, grid_faces(nu, nv)


def ell(name, r, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, e1=1, e2=1, nu=32, nv=17, warp=None, col=None):
    V, F = super_e(*r, e1, e2, nu, nv)
    if warp: V = [warp(*v) for v in V]
    return mesh(name, V, F, m, loc=loc, rot=rot, parent=parent, col=None if col is None else np.array([col(*v) for v in V]))


def tube(name, path, r, m, n=12, parent=None, loc=(0, 0, 0), closed=False, flat=1.):
    P = [Vector(p) for p in path]; V = []
    k = len(P); prev = None
    for i, p in enumerate(P):
        a, b = (P[(i - 1) % k], P[(i + 1) % k]) if closed else (P[max(i - 1, 0)], P[min(i + 1, k - 1)])
        t = (b - a).normalized()   # نقل موازٍ للإطار حتى لا يلتوي الأنبوب
        if prev is None: prev = t.cross(Vector((0, 0, 1))) if abs(t.z) < .9 else Vector((0, 1, 0))
        s = (prev - t * prev.dot(t)).normalized(); prev = s; u = s.cross(t)
        rr = r(i / (k - 1)) if callable(r) else r
        for j in range(n):
            an = TAU * j / n; V.append(p + s * math.cos(an) * rr + u * math.sin(an) * rr * flat)
    F = grid_faces(n, k)
    if closed: F += [((k - 1) * n + j, (k - 1) * n + (j + 1) % n, (j + 1) % n, j) for j in range(n)]
    else: F += [tuple(range(n))[::-1], tuple((k - 1) * n + j for j in range(n))]
    F = [f[::-1] for f in F]
    return mesh(name, V, F, m, parent=parent, loc=loc)


def fbm(p, s=1., o=4): return noise.fractal(Vector(p) * s, 1., 2., o)


def mix(a, b, t): return np.array(a) * (1 - t) + np.array(b) * t


def join(name, objs, loc=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return objs[0]


def fix_normals():
    import bmesh
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.get('keep'): continue
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6) if not o.data.uv_layers else None
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()


def export(name):
    fix_normals()
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_yup=True, export_apply=True,
                              export_animations=False, export_cameras=False, export_lights=False, export_image_format='AUTO')
    print('✓', name)


def pil_image(name, im):
    p = os.path.join(tempfile.gettempdir(), name + '.png'); im.save(p)
    i = bpy.data.images.load(p); i.pack(); return i


# ---------- المكوّنات الغذائية (صفحتا ١٤ و١٥) ----------
def potatoes():
    m = mat('potato', rough=.85, vcol=True); parts = []
    spots = [(-.62, -.05, .2), (-.3, -.3, .2), (.08, -.36, .2), (.45, -.2, .22), (.62, .1, .2), (-.42, .25, .2), (.02, .28, .2), (.34, .3, .2),
             (-.34, -.02, .5), (.04, -.06, .53), (.38, .04, .5), (.02, .06, .8)]
    for k, p in enumerate(spots):
        s = rng.uniform(.9, 1.12); off = k * 7.3; tone = rng.uniform(-.25, .25)
        def warp(x, y, z, off=off):
            d = 1 + .16 * fbm((x + off, y, z), 2.2, 2); return (x * d, y * d, z * d)
        def c(x, y, z, off=off, tone=tone):
            b = mix(lin('#a98a5e'), lin('#d9bf92'), np.clip(.5 + tone + .8 * fbm((x + off, y, z), 5), 0, 1))
            e = noise.voronoi(Vector((x + off, y, z)) * 6.5)[0][0]
            return mix(lin('#4e3a22'), b, np.clip((e - .1) / .12, 0, 1))
        parts.append(ell('p', (.3 * s, .215 * s, .2 * s), m, loc=p, rot=(rng.uniform(-.3, .3), rng.uniform(-.25, .25), rng.uniform(0, 3)), nu=44, nv=25, warp=warp, col=c))
    join('potatoes', parts); export('potatoes')


def carrots():
    pl = mat('plate', '#f3f1e8', .22, coat=.5); m = mat('carrot', rough=.5, vcol=True); g = mat('leaf', '#4f9a2c', .7)
    parts = [lathe('plate', smooth_prof([(0, 0), (.42, 0), (.5, .03), (.86, .12), (.92, .15), (.9, .165), (.52, .07), (0, .05)], 5), pl, 72)]
    lay = [(-.42, .22, .16, .1), (-.2, -.3, .16, -.15), (.22, .3, .16, .2), (.3, -.2, .16, -.35), (-.1, .0, .3, .05), (.16, .1, .34, -.2), (-.02, -.1, .46, .22), (.38, .08, .28, .5)]
    for k, (x, y, z, a) in enumerate(lay):
        L = rng.uniform(.85, 1.0); fl = -1 if k % 3 == 1 else 1
        prof = smooth_prof([(0, 0), (.022, .03), (.05, .22), (.082, .5), (.112, .78), (.12, .92), (.09, .99), (.03, 1.0), (0, 1.0)], 7)
        def c(px, py, pz, k=k):
            ring = max(0, math.sin(pz * 70 + 3 * fbm((px * 5 + k, py * 5, pz), 2))) ** 6
            return mix(mix(lin('#f07a12'), lin('#ff9a2e'), .5 + .5 * fbm((px + k, py, pz), 4)), lin('#b3520a'), ring * .7)
        wob = lambda px, py, pz, k=k: (px + .03 * math.sin(pz * 4 + k), py + .02 * math.cos(pz * 5 + k), pz * L)
        e = empty('e', (x - .42 * fl * math.cos(a), y - .42 * fl * math.sin(a), z))
        o = lathe('c', prof, m, 20, col=c, warp=wob); o.rotation_euler = (0, math.pi / 2 * fl, a); o.location = e.location; parts.append(o)
        for q in range(4):
            t = tube('l', [(0, 0, 0), (.03 * math.cos(q * 1.6), .03 * math.sin(q * 1.6), .07), (.07 * math.cos(q * 1.6), .07 * math.sin(q * 1.6), .14 + .02 * q)], lambda u: .018 * (1 - .5 * u), g, 7)
            t.rotation_euler = o.rotation_euler; t.location = o.location + o.rotation_euler.to_matrix() @ Vector((.03 * math.sin(4 * .98 + k), 0, .97 * L)); parts.append(t)
        bpy.data.objects.remove(e)
    join('carrots', parts); export('carrots')


def handle(m, p, r, flat=1., n=14):
    pts = smooth_path(p, 8); return tube('h', pts, r, m, n, flat=flat)


def smooth_path(p, k):
    P = [np.array(q, float) for q in p]; P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        for s in range(k):
            t = s / k; a, b, c, d = P[i - 1:i + 3]
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)))
    return out + [tuple(P[-2])]


def spout(cx, zmin, amt, w=.35):
    def f(x, y, z):
        if z < zmin: return (x, y, z)
        t = min(1, (z - zmin) / cx); a = math.atan2(y, x); d = abs(a)
        k = math.exp(-(d / w) ** 2) * t * t * amt; return (x + k, y * (1 - .25 * k), z + k * .12)
    return f


def jug():
    m = mat('ceramic', '#a9dbe2', .18, coat=.6)
    p = smooth_prof([(0, 0), (.3, 0), (.36, .03), (.46, .25), (.5, .5), (.44, .8), (.35, .98), (.37, 1.12), (.4, 1.16), (.375, 1.15), (.32, 1.0), (.41, .8), (.46, .5), (.42, .25), (.32, .07), (0, .06)], 6)
    a = lathe('jug', p, m, 64, warp=spout(.2, .92, .22))
    b = handle(m, [(-.34, 0, 1.02), (-.58, 0, 1.03), (-.72, 0, .85), (-.68, 0, .55), (-.45, 0, .32)], .055, 1.25)
    w = lathe('water', [(0, .93), (.34, .93)], mat('milk', '#f7f5ee', .15), 48)
    join('jug', [a, b, w]); export('jug')


def powder(name, c1, c2, r, h, crumbs):
    m = mat('powder', rough=.95, vcol=True)
    N = 72; V = []; F = []; C = []
    R = 34
    for j in range(R + 1):
        t = j / R
        for i in range(N):
            a = TAU * i / N; n = fbm((math.cos(a) * t, math.sin(a) * t, r), 3, 5)
            rr = r * t * (1 + .07 * math.sin(a * 3 + r) * t + .05 * n * t)
            z = h * (1 - t) ** 1.08 * (1 + .1 * n) + h * .035 * fbm((rr * math.cos(a) * 9, rr * math.sin(a) * 9, 1), 1.5) * (1 - t ** 6)
            z = max(0, z - h * .04 * math.exp(-(t / .06) ** 2))
            V.append((rr * math.cos(a), rr * math.sin(a), z if j < R else 0))
            C.append(mix(lin(c1), lin(c2), np.clip(.5 + 1.1 * fbm((V[-1][0] * 12, V[-1][1] * 12, z * 12), 1.3, 5), 0, 1)))
    F = grid_faces(N, R + 1)
    parts = [mesh('pile', V, F, m, col=np.array(C))]
    for k in range(crumbs):
        a = rng.uniform(0, TAU); d = r * rng.uniform(1.02, 1.28); s = rng.uniform(.012, .034)
        parts.append(ell('cr', (s, s, s * .7), m, loc=(d * math.cos(a), d * math.sin(a), s * .5), nu=8, nv=6, col=lambda *_: lin(c1)))
    join(name, parts); export(name)


def glass_mat(): return mat('glass', '#dff3f7', .04, alpha=.28)


def glass():
    g = glass_mat(); w = mat('water', '#4aa7bd', .05, alpha=.78)
    a = lathe('glass_shell', [(0, 0), (.27, 0), (.295, .02), (.42, 1.16), (.415, 1.175), (.4, 1.16), (.285, .1), (0, .09)], g, 64)
    b = lathe('water_in', [(0, .1), (.28, .1), (.288, .11), (.365, .86), (.36, .87), (0, .87)], w, 64)
    for i in range(6): ell(f'bub{i}', (.022, .022, .022), g, loc=(.2 * math.cos(i * 1.3), .2 * math.sin(i * 1.3), .25 + i * .09), nu=10, nv=7)
    join('bubbles', [o for o in bpy.data.objects if o.name.startswith('bub')]); export('glass')


def cup():
    m = mat('ceramic', '#e4f3f0', .16, coat=.6); t = mat('tea', '#c98f72', .12)
    a = lathe('cup', smooth_prof([(0, .1), (.2, .1), (.24, .13), (.38, .3), (.46, .52), (.48, .62), (.465, .625), (.42, .5), (.34, .33), (.2, .2), (0, .19)], 6), m, 64)
    s = lathe('saucer', smooth_prof([(0, 0), (.3, 0), (.36, .02), (.74, .1), (.78, .13), (.75, .135), (.34, .07), (.24, .09), (0, .09)], 6), m, 72)
    h = handle(m, [(-.42, 0, .5), (-.6, 0, .54), (-.68, 0, .42), (-.58, 0, .28), (-.35, 0, .28)], .035, 1.2)
    w = lathe('tea', [(0, .53), (.435, .53)], t, 48); join('cup', [a, s, h, w]); export('cup')


def juice():
    im = Image.new('RGB', (512, 512), '#5fc07f'); d = ImageDraw.Draw(im)
    d.rectangle((0, 14, 512, 26), fill='#2f7d4c'); d.rectangle((0, 486, 512, 498), fill='#2f7d4c')
    for k in range(60):
        x, y, r = rng.integers(0, 512), rng.integers(40, 470), rng.integers(4, 12); d.ellipse((x - r, y - r, x + r, y + r), fill='#3f9c60')
    lb = mat('juice_label', image=pil_image('juice_label', im), rough=.55)
    body = lathe('bottle', smooth_prof([(0, 0), (.27, 0), (.32, .04), (.33, .15), (.33, .92), (.31, 1.04), (.2, 1.15), (.135, 1.2)], 5) + [(0, 1.2)], mat('juice', '#b9218f', .1, coat=.8), 64)
    neck = lathe('neck', [(.135, 1.19), (.12, 1.24), (.12, 1.34), (0, 1.34)], glass_mat(), 40)
    V = []; UV = []; n = 60
    for z in (.2, .9):
        for i in range(n + 1):
            a = -math.pi / 2 - 1.75 + 3.5 * i / n; V.append((.336 * math.cos(a), .336 * math.sin(a), z)); UV.append((i / n, (z - .2) / .7))
    mesh('label', V, grid_faces(n + 1, 2, False), lb, uv=UV)
    cp = mat('cap', '#2f8fa3', .4)
    c = lathe('cap', [(.15, 1.33), (.155, 1.34), (.155, 1.46), (.14, 1.48), (0, 1.48)], cp, 40)
    r = [box('rb', (.012, .02, .11), cp, (.156 * math.cos(a), .156 * math.sin(a), 1.4), .004, (0, 0, a)) for a in np.linspace(0, TAU, 28, False)]
    join('cap', [c, *r]); export('juice')


def onions():
    m = mat('onion', rough=.38, vcol=True); root = mat('onion_dry', '#8a5f34', .9); parts = []
    spots = [(-.62, 0, 0), (-.3, -.26, 0), (.06, -.32, 0), (.42, -.2, 0), (.66, .08, 0), (-.38, .26, 0), (0, .24, 0), (.36, .28, 0), (-.3, 0, .33), (.06, -.05, .36), (.38, .05, .33)]
    for k, p in enumerate(spots):
        s = rng.uniform(.92, 1.1) * .235; pr = smooth_prof([(0, 0), (.3, .02), (.8, .3), (1, .75), (.86, 1.2), (.45, 1.52), (.16, 1.75), (.1, 2.05), (.14, 2.3), (0, 2.3)], 5)
        def c(x, y, z, k=k):
            a = math.atan2(y, x); st = .5 + .5 * math.sin(a * 13 + .8 * math.sin(z * 2 + k)); b = mix(lin('#b5702c'), lin('#e7b063'), st * .75 + .25 * fbm((x + k, y, z), 2))
            return mix(b, lin('#7d5327'), np.clip((z - 1.5) * 1.3, 0, .8))
        rot = (rng.uniform(-.35, .35), rng.uniform(-.35, .35), 0) if k < 8 else (rng.uniform(-.8, .8), rng.uniform(-.8, .8), 0)
        parts.append(lathe('o', pr, m, 52, col=c, loc=p, rot=rot, scale=(s, s, s * .92)))
        for q in range(7):
            a = q * .9; parts.append(tube('r', [(p[0], p[1], p[2] + .02), (p[0] + .07 * math.cos(a), p[1] + .07 * math.sin(a), max(.006, p[2] + .004))], .005, root, 5))
    join('onions', parts); export('onions')


def spoon():
    st = mat('steel', '#cfd6da', .22, .9); oil = mat('oil', '#f0cf4a', .06, coat=1)
    V = []; nu = 40; nv = 14
    for lay in (0, 1):
        for j in range(nv):
            t = j / (nv - 1)
            for i in range(nu):
                a = TAU * i / nu; V.append((.6 + .34 * t * math.cos(a), .21 * t * math.sin(a), .16 * t * t + (.018 if lay == 0 else 0) + .02))
    F = grid_faces(nu, nv); k = nu * nv; F = [f for f in F] + [tuple(q + k for q in f[::-1]) for f in F]
    F += [((nv - 1) * nu + i, (nv - 1) * nu + i + k, (nv - 1) * nu + (i + 1) % nu + k, (nv - 1) * nu + (i + 1) % nu) for i in range(nu)]
    a = mesh('bowl', V, F, st)
    pts = smooth_path([(.28, 0, .185), (.1, 0, .2), (-.3, 0, .3), (-.75, 0, .27), (-1.0, 0, .17)], 10)
    b = tube('stem', pts, lambda u: .035 + .035 * u ** 2, st, 14, flat=.35)
    w = lathe('liq', [(0, .135), (.9, .135), (.97, .133)], oil, 48, scale=(.29, .175, 1), loc=(.6, 0, .012))
    join('spoon', [a, b, w]); export('spoon')


def jerrycan():
    m = mat('plastic', '#eceae4', .42, coat=.15); parts = []
    V, F = super_e(.48, .27, .5, .22, .22, 72, 41)
    V = [(x * (1 - .06 * max(0, z) * 2), y, z + .5) for x, y, z in V]; parts.append(mesh('can', V, F, m))
    parts.append(tube('hd', smooth_path([(-.3, 0, .94), (-.33, 0, 1.13), (-.2, 0, 1.2), (.08, 0, 1.19), (.2, 0, 1.1), (.24, 0, .92)], 8), .062, m, 16, flat=1.15))
    parts.append(lathe('nk', [(.13, .9), (.12, 1.16), (0, 1.16)], m, 36, loc=(.33, 0, 0)))
    for z in (.3, .5, .7): parts.append(box('rib', (.62, .02, .035), m, (0, -.268, z), .009))
    c = mat('cap', '#d9d4c8', .5); parts.append(lathe('cp', [(.15, 1.13), (.155, 1.15), (.155, 1.26), (.14, 1.28), (0, 1.28)], c, 36, loc=(.33, 0, 0)))
    for a in np.linspace(0, TAU, 24, False): parts.append(box('rb', (.012, .02, .1), c, (.33 + .156 * math.cos(a), .156 * math.sin(a), 1.2), .004, (0, 0, a)))
    join('jerrycan', parts); export('jerrycan')


# ---------- أدوات القياس ----------
def scale():
    m = mat('scale_body', '#fbf0c4', .38, coat=.5); k = mat('scale_dark', '#23262b', .45); cr = mat('chrome', '#d9dde0', .18, .95)
    # المقطع الأمامي كما في رسم الكتاب: دائرة فوق قاعدة متسعة
    pts = []
    for a in np.linspace(-.72, math.pi + .72, 44): pts.append((.62 * math.cos(a), .78 + .62 * math.sin(a)))
    pts += [(-.5, .3), (-.62, .1), (-.63, .02), (.63, .02), (.62, .1), (.5, .3)]
    n = len(pts); V = [(x, -.24, z) for x, z in pts] + [(x, .24, z) for x, z in pts]
    F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    b = mods(mesh('b', V, F, m), bevel=.07, seg=5)
    ft = [box('f', (.2, .4, .05), k, (x, 0, .005), .02) for x in (-.45, .45)]
    ring = tube('rg', [(.545 * math.cos(a), -.25, .78 + .545 * math.sin(a)) for a in np.linspace(0, TAU, 72, False)], .032, cr, 12, closed=True)
    post = lathe('ps', [(.17, 1.36), (.17, 1.5), (0, 1.5)], k, 32); join('body', [b, *ft, ring, post])
    pan = lathe('plate', smooth_prof([(0, 1.5), (.3, 1.5), (.62, 1.54), (.7, 1.6), (.685, 1.61), (.6, 1.57), (0, 1.54)], 5), cr, 72)
    N = 72; V = [(0, -.262, .78)] + [(.52 * math.cos(TAU * i / N), -.262, .78 + .52 * math.sin(TAU * i / N)) for i in range(N)]
    uv = [(.5, .5)] + [(.5 + .5 * math.cos(TAU * i / N), .5 + .5 * math.sin(TAU * i / N)) for i in range(N)]
    mesh('dial', V, [(0, i + 1, (i + 1) % N + 1) for i in range(N)], mat('dial', '#fffbe6', .7), uv=uv)
    p = empty('pointer', (0, -.29, .78))
    q = [(-.022, 0, -.1), (.022, 0, -.1), (.03, 0, .06), (.006, 0, .44), (-.006, 0, .44), (-.03, 0, .06)]
    needle = mods(mesh('needle', q, [tuple(range(6))], mat('needle', '#16181b', .4), parent=p), solid=.012)
    ell('hub', (.05, .025, .05), mat('hub', '#c81f5a', .35), parent=p, nu=24, nv=13)
    export('scale')


def beaker():
    g = mat('beaker_glass', '#e8f5fb', .05, alpha=.26)
    p = [(0, 0), (.44, 0), (.48, .02), (.5, .06), (.5, 1.48), (.525, 1.51), (.52, 1.525), (.5, 1.52), (.48, 1.48), (.48, .08), (.46, .06), (0, .055)]
    def sp(x, y, z):
        if z < 1.2: return (x, y, z)
        a = abs(math.atan2(y, -x)); t = min(1, (z - 1.2) / .3); k = math.exp(-(a / .3) ** 2) * t * t * .2; return (x - k, y, z + k * .15)
    lathe('glass', p, g, 72, warp=sp)
    # الماء: ارتفاعه ١ عند السعة العظمى (١٫٣ وحدة)، يُحجَّم في المحرك
    w = lathe('water', [(0, 0), (.45, 0), (.47, .015), (.47, .985), (.465, 1), (0, 1)], mat('beaker_water', '#56b9ee', .06, alpha=.72), 64, loc=(0, 0, .065)); w.scale = (1, 1, 1.3)
    V = []; UV = []; n = 40
    for z in (0, 1):
        for i in range(n + 1):
            a = -math.pi / 2 - .72 + 1.44 * i / n; V.append((.508 * math.cos(a), .508 * math.sin(a), .065 + z * 1.4)); UV.append((i / n, z))
    mesh('ticks', V, grid_faces(n + 1, 2, False), mat('ticks', '#ffffff', .6, alpha=.99), uv=UV)
    export('beaker')


# ---------- السيارة ----------
def car():
    red = mat('car_red', '#d9201a', .28, coat=1); drk = mat('car_dark', '#1b1c20', .6); gls = mat('car_glass', '#9cc7dd', .05, .1, coat=1); ch = mat('chrome', '#dfe3e6', .14, .95)
    yel = mat('headlight', '#ffd94a', .15, emit='#8a6a10', coat=1); tail = mat('taillight', '#ff3a2a', .2, emit='#7a0f0a'); body = []
    def low(x, y, z):   # الهيكل السفلي: غطاء محرك أعلى قليلاً ومؤخرة مستديرة
        z2 = z + (.08 * math.cos((x - .1) * 1.4) if z > 0 else 0); w = 1 - .1 * (abs(x) / 1.2) ** 3; return (x, y * w, z2 + .52)
    V, F = super_e(1.22, .6, .3, .55, .42, 96, 41); body.append(mesh('low', [low(*v) for v in V], F, red))
    # المقصورة مع نوافذ على حدود الشبكة
    nu, nv = 96, 49; V, F = super_e(.8, .53, .62, .8, .62, nu, nv); idx = []
    def cab(x, y, z): t = max(0, z) / .62; return (x * (1 - .12 * t) - .16 - .06 * t, y * (1 - .16 * t), z + .72)
    for q, f in enumerate(F):
        j, i = divmod(q, nu); u = (i + .5) / nu
        band = 28 <= j < 39
        front = min(u, 1 - u) < .085; back = abs(u - .5) < .08
        side = any(abs(u - c) < w for c, w in ((.185, .075), (.345, .055), (.815, .075), (.655, .055)))
        idx.append(1 if band and (front or back or side) else 0)
    cabo = mesh('cab', [cab(*v) for v in V], F, [red, gls], idx=idx); body.append(cabo)
    for sx, r in ((.74, .37), (-.76, .39)):   # رفارف
        for sy in (-1, 1): body.append(ell('fd', (r + .04, .17, r - .02), red, (sx, sy * .5, .4), nu=40, nv=21)); body.append(lathe('well', [(0, 0), (r - .06, 0), (r - .06, .03), (0, .03)], drk, 40, loc=(sx, sy * .645, .32), rot=(math.pi / 2 * sy, 0, 0)))
    for sy in (-1, 1):
        body.append(lathe('hl', smooth_prof([(0, 0), (.13, 0), (.15, .03), (.12, .075), (0, .1)], 4), yel, 32, loc=(1.085, sy * .35, .675), rot=(0, 1.0, sy * .22)))
        body.append(lathe('hr', smooth_prof([(.13, .0), (.168, .0), (.175, .03), (.155, .05), (.14, .03)], 4), ch, 36, loc=(1.085, sy * .35, .67), rot=(0, 1.0, sy * .22)))
        body.append(ell('tl', (.05, .1, .07), tail, (-1.17, sy * .36, .6), nu=20, nv=11))
        body.append(ell('mr', (.055, .1, .075), red, (.42, sy * .63, .98), nu=20, nv=11)); body.append(tube('ms', [(.36, sy * .36, .84), (.42, sy * .6, .96)], .02, drk, 8))
        body.append(tube('dh', smooth_path([(-.2, sy * .605, .72), (-.14, sy * .635, .725), (-.06, sy * .635, .725), (0, sy * .605, .72)], 5), .014, ch, 8))
        body.append(box('sill', (.9, .05, .05), drk, (0, sy * .57, .27), .02))
    for z, L in ((.34, .95), ): 
        for sx in (1, -1): body.append(tube('bmp', smooth_path([(sx * 1.04, -.5, z), (sx * 1.2, -.36, z), (sx * 1.27, 0, z), (sx * 1.2, .36, z), (sx * 1.04, .5, z)], 8), .05, ch, 14))
    for k in range(4): body.append(tube('gr', smooth_path([(1.16, -.2 + .01 * k, .45 + k * .035), (1.225, 0, .45 + k * .035), (1.16, .2 - .01 * k, .45 + k * .035)], 6), .012, drk, 8))
    for sy in (-.12, .12): body.append(tube('wp', [(.6, sy, .87), (.44, sy + .16, 1.02)], .008, drk, 6))
    join('body', body)
    for nm, x, y in (('wheel_1', .74, -.6), ('wheel_2', .74, .6), ('wheel_3', -.76, -.6), ('wheel_4', -.76, .6)):
        s = -1 if y < 0 else 1; r = [(-math.pi / 2 * s), 0, 0]
        t = lathe('t', smooth_prof([(0, -.09), (.2, -.09), (.27, -.085), (.3, -.04), (.3, .04), (.27, .085), (.2, .09), (.18, .06)], 4), mat('tire', '#17181a', .9), 48, rot=r, loc=(x, y, .3))
        h = lathe('h', smooth_prof([(.19, .055), (.17, .08), (.1, .07), (.05, .1), (0, .105)], 4), ch, 40, rot=r, loc=(x, y, .3))
        sp = [ell('s', (.03, .012, .03), drk, (x + .115 * math.cos(a), y + s * .078, .3 + .115 * math.sin(a)), nu=12, nv=7) for a in np.linspace(0, TAU, 6, False)]
        o = join(nm, [t, h, *sp]); o.data.transform(__import__('mathutils').Matrix.Translation((-x, -y, -.3))); o.location = (x, y, .3)
    # فتحة الوقود على الجانب المواجه للاعب
    P = (-.42, -.592, .67)
    lathe('fuel_port', [(0, .0), (.055, 0), (.058, .02), (.085, .022), (.085, 0)], drk, 32, loc=P, rot=(math.pi / 2, 0, 0))
    e = empty('fuel_lid', (P[0] - .095, P[1] - .012, P[2]))
    lathe('lid', smooth_prof([(0, 0), (.09, 0), (.097, .008), (.09, .018), (0, .022)], 3), red, 36, loc=(.095, 0, 0), rot=(math.pi / 2, 0, 0), parent=e)
    export('car')


# ---------- المساعد «سالم» ----------
def assistant():
    skin = mat('skin', '#c98b5f', .55); white = mat('dishdasha', '#fbfaf5', .8); hair = mat('hair', '#1d1512', .7); ew = mat('eye_white', '#ffffff', .15, coat=1)
    iris = mat('iris', '#4a2a14', .1, coat=1); hi = mat('eye_hi', '#ffffff', .1, emit='#ffffff'); mouth = mat('mouth', '#7a1f22', .5)
    W, H = 1024, 256; im = Image.new('RGB', (W, H), '#fdfaf2'); d = ImageDraw.Draw(im); gold, mg, bl = '#b98a2e', '#c81f5a', '#005bac'
    d.rectangle((0, 214, W, 256), fill='#f3e6c2')
    for y in (212, 60): d.line((0, y, W, y), fill=gold, width=6)
    for k in range(16):
        x = k * 64 + 32
        d.polygon([(x, 84), (x + 26, 136), (x, 188), (x - 26, 136)], outline=mg, width=6); d.polygon([(x, 112), (x + 11, 136), (x, 160), (x - 11, 136)], fill=bl)
        d.ellipse((x - 38, 130, x - 26, 142), fill=gold); d.ellipse((x - 7, 226, x + 7, 240), fill=mg); d.ellipse((x - 5, 26, x + 5, 36), fill=gold)
    kum = mat('kumma', image=pil_image('kumma', im), rough=.85)
    root = empty('root')
    b = lathe('robe', smooth_prof([(0, .1), (.36, .1), (.395, .13), (.35, .45), (.3, .8), (.275, 1.02), (.2, 1.17), (.1, 1.22), (0, 1.22)], 6), white, 56,
              warp=lambda x, y, z: (x * (1 + .035 * math.cos(6 * math.atan2(y, x)) * max(0, 1 - z)), y * .86 * (1 + .035 * math.cos(6 * math.atan2(y, x)) * max(0, 1 - z)), z))
    col = lathe('col', [(.115, 1.18), (.12, 1.2), (.115, 1.245), (.1, 1.25)], mat('trim', '#e2d3a4', .7), 36, scale=(1, .9, 1))
    ts = tube('ts', [(.05, -.2, 1.15), (.055, -.245, 1.02), (.055, -.262, .9)], .014, MATS['trim'], 8); tb = ell('tb', (.03, .03, .05), MATS['trim'], (.055, -.27, .86), nu=14, nv=9)
    feet = [ell('ft', (.085, .15, .055), skin, (x, -.09, .055), nu=20, nv=11) for x in (-.14, .14)] + [box('sn', (.2, .34, .035), mat('sandal', '#6b4226', .7), (x, -.09, .015), .015) for x in (-.14, .14)]
    o = join('body', [b, col, ts, tb, *feet]); o.parent = root
    hd = empty('head', (0, 0, 1.24), root)
    def hw(x, y, z): return (x * (1 + .07 * math.exp(-((z + .12) / .16) ** 2)), y, z)
    parts = [ell('sk', (.33, .31, .34), skin, (0, 0, .3), nu=56, nv=33, warp=hw)]
    parts += [ell('er', (.05, .04, .08), skin, (s * .34, .01, .27), nu=18, nv=11) for s in (-1, 1)]
    parts += [ell('ns', (.04, .045, .035), skin, (0, -.32, .24), nu=18, nv=11)]
    parts += [ell('hr', (.335, .31, .24), hair, (0, .035, .4), nu=48, nv=25)]
    parts += [tube('eb', smooth_path([(s * .07, -.29, .455), (s * .13, -.285, .48), (s * .195, -.25, .455)], 5), lambda u: .016 * (1 - .4 * u), hair, 8) for s in (-1, 1)]
    parts += [ell('ck', (.045, .012, .03), mat('cheek', '#d9775f', .7), (s * .205, -.262, .18), rot=(0, 0, s * .55), nu=16, nv=9) for s in (-1, 1)]
    h = join('face', parts); h.parent = hd
    k = lathe('kumma_mesh', [(.335, .4), (.345, .42), (.335, .58), (.32, .66), (.29, .695), (.15, .705), (0, .705)], kum, 72, uv=True, scale=(1, .95, 1)); k.parent = hd
    vs = [p for p in [0, .06, .55, .82, .93, 1, 1]]
    L = k.data.uv_layers[0]
    for lp in k.data.loops: L.data[lp.index].uv = (L.data[lp.index].uv[0], vs[lp.vertex_index // 73])
    for s, nm in ((-1, 'eye_L'), (1, 'eye_R')):
        e = empty(nm, (s * .125, -.262, .33), hd)
        ps = [ell('w', (.075, .05, .092), ew, nu=28, nv=17), ell('i', (.046, .022, .056), iris, (s * -.008, -.036, 0), nu=24, nv=13),
              ell('p', (.026, .012, .034), hair, (s * -.008, -.051, 0), nu=18, nv=9), ell('h', (.012, .006, .014), hi, (.012, -.06, .022), nu=12, nv=7)]
        q = join(nm + '_m', ps); q.parent = e
    mo = empty('mouth', (0, -.292, .125), hd)
    ell('mouth_m', (.07, .022, .032), mouth, nu=24, nv=13, parent=mo, warp=lambda x, y, z: (x, y, z + 2.6 * x * x - (.004 if z > 0 else 0)))
    ell('teeth', (.05, .012, .011), ew, (0, -.012, .016), nu=18, nv=9, parent=mo, warp=lambda x, y, z: (x, y, z + 2.6 * x * x))
    for s, nm in ((-1, 'arm_L'), (1, 'arm_R')):
        a = empty(nm, (s * .235, 0, 1.08), root)
        sl = tube('sl', smooth_path([(0, 0, 0), (s * .1, -.01, -.13), (s * .15, -.05, -.32), (s * .155, -.08, -.42)], 6), lambda u: .072 + .025 * u, white, 20)
        hn = ell('hn', (.058, .05, .07), skin, (s * .155, -.09, -.47), nu=20, nv=13); th = ell('th', (.022, .025, .042), skin, (s * .105, -.115, -.455), rot=(0, s * -.5, 0), nu=12, nv=9)
        q = join(nm + '_m', [sl, hn, th]); q.parent = a
    export('assistant')


# ---------- غرفة التحويل ----------
def wood_col(x, y, z, s=1.): return mix(lin('#6d4120'), lin('#a8703c'), np.clip(.5 + .55 * math.sin((x * 1.2 + .4 * fbm((x, y, z), 2)) * 38 * s) * .5 + .4 * fbm((x * 8, y, z * .8), 1.5), 0, 1))


def gate():
    m = mat('fort', rough=.92, vcol=True); w = mat('door_wood', rough=.65, vcol=True); br = mat('brass', '#c99a3a', .3, .9)
    def fc(x, y, z): return mix(lin('#c79a63'), lin('#ecd0a0'), np.clip(.55 + .7 * fbm((x, y, z), 4, 5) + .12 * z, 0, 1))
    def paint(o):
        o.data.transform(o.matrix_world if False else __import__('mathutils').Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)); o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0)
        o.data.materials.clear(); o.data.materials.append(m); a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.array([[*fc(*v.co), 1] for v in o.data.vertices], np.float32).ravel()); return o
    parts = []
    for s in (-1, 1):
        parts.append(lathe('tw', [(.42, 0), (.41, .1), (.34, 1.9), (.36, 1.95), (.4, 2.0), (.4, 2.16), (.3, 2.16), (.3, 2.05), (0, 2.05)], m, 48, loc=(s * 1.0, 0, 0), col=lambda x, y, z: fc(x, y, z)))
        for a in np.linspace(0, TAU, 8, False): parts.append(paint(box('mr', (.13, .16, .2), m, (s * 1.0 + .35 * math.cos(a), .35 * math.sin(a), 2.24), .025, (0, 0, a))))
        for z in (.8, 1.4): parts.append(box('sl', (.06, .06, .22), mat('slit', '#4a3218', .9), (s * 1.0, -.375 + z * .02, z), .02))
    # قوس مدبب: لوح مقطوع
    R = [(-.6, 0), (-.6, 1.0)] + [(-.6 + .6 * (1 - math.cos(t)), 1.0 + .55 * math.sin(t)) for t in np.linspace(.15, 1.45, 9)] + [(0, 1.58)]
    arch = R + [(-x, z) for x, z in R[-2::-1]]; n = len(arch)
    out = [(-.75, 0), (-.75, 1.0)] + [(-.75 + .75 * i / 10, 1.98) for i in range(9)] + [(0, 1.98)]; out = out + [(-x, z) for x, z in out[-2::-1]]
    V = [(x, y, z) for y in (-.2, .2) for q in (arch, out) for x, z in q]
    F = []
    for i in range(n - 1): F += [(i, i + 1, n + i + 1, n + i), (2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1), (i, 2 * n + i, 2 * n + i + 1, i + 1), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i)]
    parts.append(mesh('ar', V, F, m, col=np.array([fc(*v) for v in V]), smooth=False))
    for k in range(-2, 3): parts.append(paint(box('mc', (.2, .3, .2), m, (k * .3, 0, 2.06), .03)))
    parts.append(box('sign', (1.0, .05, .3), mat('sign_frame', '#6b3f1d', .6), (0, -.215, 1.78), .02))
    join('gate_body', parts)
    mesh('sign_face', [(-.46, -.246, 1.66), (.46, -.246, 1.66), (.46, -.246, 1.9), (-.46, -.246, 1.9)], [(0, 1, 2, 3)], mat('sign_face', '#ffffff', .6), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for s, nm in ((-1, 'door_L'), (1, 'door_R')):
        e = empty(nm, (s * .6, 0, 0)); half = [(x, z) for x, z in arch if x <= 0]; ps = []
        pg = [(0, 0)] + [(x + .6, z) for x, z in half] + [(.6, 0)]; pg = pg[1:]
        V = [(-s * x, y, z) for y in (-.05, .05) for x, z in pg]; k = len(pg)
        dm = mesh('d', V, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)], w, col=np.array([wood_col(*v) for v in V]), smooth=False); ps.append(dm)
        for z in (.2, .55, .9, 1.2):
            ps.append(box('bd', (.5, .02, .05), mat('door_band', '#4a2a13', .6), (-s * .32, -.06, z), .008))
            for x in (.12, .32, .52): ps.append(ell('st', (.028, .025, .028), br, (-s * x, -.075, z), nu=14, nv=9))
        q = join(nm + '_m', ps); q.parent = e
    export('gate')


def gear_mesh(name, r, teeth, m, loc, th=.09):
    P = []
    for i in range(teeth):
        a = TAU * i / teeth; w = TAU / teeth
        for da, rr in ((-.27, r), (-.16, r * 1.17), (.16, r * 1.17), (.27, r)): P.append((rr * math.cos(a + da * w), rr * math.sin(a + da * w)))
    n = len(P); N = [(r * .62 * math.cos(math.atan2(y, x)), r * .62 * math.sin(math.atan2(y, x))) for x, y in P]
    V = [(x, y, z) for y in (-th / 2, th / 2) for q in (P, N) for x, z in q]; F = []
    for i in range(n):
        j = (i + 1) % n; F += [(i, n + i, n + j, j), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (i, j, 2 * n + j, 2 * n + i), (n + i, 3 * n + i, 3 * n + j, n + j)]
    g = mods(mesh('g', V, F, m), bevel=.01, seg=2); ps = [g]
    for a in np.linspace(0, math.pi, 3, False): ps.append(box('sp', (r * 1.3, th * .7, r * .16), m, (0, 0, 0), .015, (0, a, 0)))
    ps.append(lathe('hb', [(0, -.08), (r * .2, -.08), (r * .2, .08), (0, .08)], m, 28, rot=(math.pi / 2, 0, 0)))
    o = join(name, ps); o.location = loc; return o


def machine():
    b = mat('machine_body', '#0b63b5', .35, coat=.8); y = mat('machine_trim', '#ffd45c', .35, coat=.5); d = mat('machine_dark', '#20262e', .5); c = mat('chrome', '#d9dde0', .18, .95)
    P = [box('bd', (2.1, .8, 1.15), b, (0, 0, .78), .14, seg=6), box('bs', (2.3, .95, .2), d, (0, 0, .12), .06), box('t1', (2.16, .84, .07), y, (0, 0, .34), .03), box('t2', (2.16, .84, .07), y, (0, 0, 1.24), .03)]
    P += [box('fr', (1.02, .06, .6), d, (.0, -.4, .82), .05)]
    P += [lathe('fn', [(.12, 1.3), (.14, 1.45), (.42, 1.9), (.45, 1.92), (.43, 1.94), (.39, 1.9), (.11, 1.46), (.1, 1.3)], c, 48, loc=(.68, 0, 0))]
    P += [tube('ch', smooth_path([(-.9, 0, .75), (-1.2, 0, .74), (-1.4, -.02, .6), (-1.48, -.05, .42)], 7), lambda u: .17 + .05 * u, c, 24)]
    P += [tube('pp', smooth_path([(-.7, .1, 1.3), (-.7, .1, 1.6), (-.45, .1, 1.72), (-.1, .1, 1.72), (.1, .1, 1.6), (.1, .1, 1.3)], 7), .06, y, 16)]
    P += [ell('bt', (.03, .03, .03), c, (x, -.41, z), nu=12, nv=7) for x in (-.95, .95) for z in (.45, 1.13)]
    join('machine', P)
    gear_mesh('gear_1', .17, 12, y, (.75, -.45, .98)); gear_mesh('gear_2', .13, 9, c, (.765, -.45, .62)); gear_mesh('gear_3', .19, 13, y, (-.75, -.45, .8))
    mesh('screen', [(-.46, -.436, .57), (.46, -.436, .57), (.46, -.436, 1.07), (-.46, -.436, 1.07)], [(0, 1, 2, 3)], mat('screen', '#0e2038', .3), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    ell('lamp', (.09, .09, .12), mat('lamp', '#8cc63f', .2, emit='#304a10'), (-.35, .0, 1.4), nu=24, nv=13)
    lv = empty('lever', (1.08, 0, .85)); ps = [tube('ls', [(0, 0, 0), (.16, 0, .32)], .03, c, 12), ell('lb', (.085, .085, .085), mat('knob', '#c81f5a', .25, coat=1), (.17, 0, .36), nu=24, nv=13)]
    q = join('lever_m', ps); q.parent = lv
    export('machine')


def star():
    m = mat('gold', '#ffc62b', .2, .75, emit='#4a3000'); P = []
    for i in range(10):
        a = math.pi / 2 + TAU * i / 10; r = .5 if i % 2 == 0 else .235; P.append((r * math.cos(a), r * math.sin(a)))
    V = [(x, 0, z) for x, z in P] + [(0, -.16, 0), (0, .16, 0)]
    F = [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)]
    mods(mesh('star', V, F, m), bevel=.035, seg=4); export('star')


# ---------- الفصل الدراسي ----------
def classroom():
    wood = mat('wood', '#9a6638', .5, vcol=False); wd2 = mat('wood_dark', '#6a4122', .55); wh = mat('frame_white', '#f4f1e8', .5); gn = mat('board', '#1f5b43', .85); al = mat('chrome', '#cfd4d8', .25, .9)
    T = []
    T.append(box('top', (15, 8.6, .35), wood, (0, .6, -.2), .1, seg=5))
    T += [box('lg', (.5, .5, 6), wd2, (x, y, -3.35), .08) for x in (-6.8, 6.8) for y in (-3, 4.2)] + [box('ap', (13.4, .2, .8), wd2, (0, 4.2, -.8), .05)]
    t = join('table', T); L = t.data.uv_layers.new(name='UVMap') if not t.data.uv_layers else t.data.uv_layers[0]
    for lp in t.data.loops: v = t.data.vertices[lp.vertex_index].co; L.data[lp.index].uv = (v.x / 8, v.y / 8)
    # سبورة
    B = [box('bf', (11, .2, 5.4), wd2, (-1.5, 13.7, 4.6), .06)]; join('board_frame', B)
    mesh('board_face', [(-6.8, 13.58, 2.1), (3.8, 13.58, 2.1), (3.8, 13.58, 7.1), (-6.8, 13.58, 7.1)], [(0, 1, 2, 3)], gn, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    C = [box('tr', (10.6, .5, .12), wd2, (-1.5, 13.4, 1.85), .04)] + [box('ck', (.5, .13, .13), mat('chalk%d' % i, c, .9), (-4 + i * .8, 13.35, 1.97), .05) for i, c in enumerate(('#ffffff', '#ffd45c', '#f38bb0'))]; join('chalk', C)
    # نافذة بقوس عماني
    W = []
    for cz in (0, 9):
        a = [(-1.7 + 1.7 * (1 - math.cos(t)), 6 + 2.0 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 10)]; pts = [(-1.7, 1.2), *a, *[(-x, z) for x, z in a[-2::-1]], (1.7, 1.2)]
        W.append(tube('wf', [(-12.9, y + cz, z) for y, z in pts], .16, wh, 8, closed=True)); W.append(box('wm', (.14, .12, 6.7), wh, (-12.9, cz, 4.6), .03))
        W += [box('wh', (.14, 3.4, .12), wh, (-12.9, cz, z), .03) for z in (2.9, 4.6, 6.2)] + [box('ws', (.9, 4, .18), wh, (-12.6, cz, 1.05), .05)]
    join('windows', W)
    # رف كتب
    S = [box('sb', (4.6, .12, 7.2), wd2, (9.6, 13.9, 2.1), .04)] + [box('ss', (.16, 1.3, 7.2), wood, (x, 13.3, 2.1), .04) for x in (7.3, 11.9)] + [box('sh', (4.6, 1.3, .16), wood, (9.6, 13.3, z), .04) for z in (-1.4, .4, 2.2, 4.0, 5.7)]
    cols = ['#005bac', '#8dc63f', '#c81f5a', '#ffd45c', '#5878bc', '#f28c28', '#2f8fa3', '#7a4fa0']
    for r, z in enumerate((.48, 2.28, 4.08)):
        x = 7.6
        while x < 11.5:
            w = rng.uniform(.16, .36); h = rng.uniform(1.05, 1.5)
            if rng.random() < .1: x += .4; continue
            c = cols[rng.integers(len(cols))]; S.append(box('bk', (w, rng.uniform(.8, 1.05), h), mat('bk' + c, c, .6), (x + w / 2, 13.1, z + h / 2), .03, (0, rng.uniform(-.03, .03), 0))); x += w + .02
    join('shelf', S)
    # كرة أرضية ووعاء أقلام على الطاولة
    im = Image.new('RGB', (512, 256), '#3f93cf'); dr = ImageDraw.Draw(im); px = im.load()
    for yy in range(256):
        la = math.pi * (yy / 255 - .5)
        for xx in range(512):
            lo = TAU * xx / 512; v = fbm((math.cos(lo) * math.cos(la), math.sin(lo) * math.cos(la), math.sin(la)), 1.7, 5)
            if v > .12: px[xx, yy] = (120, 176, 72) if v < .4 else (196, 170, 104)
            if abs(la) > 1.32: px[xx, yy] = (240, 246, 250)
    n, k = 48, 25; V = []; UV = []
    for j in range(k):
        p = -math.pi / 2 + math.pi * j / (k - 1)
        for i in range(n + 1): a = TAU * i / n; V.append((.85 * math.cos(p) * math.cos(a), .85 * math.cos(p) * math.sin(a), .85 * math.sin(p))); UV.append((i / n, j / (k - 1)))
    mesh('globe', V, grid_faces(n + 1, k, False), mat('globe', image=pil_image('globe', im), rough=.35, coat=.4), uv=UV, loc=(5.9, 3.0, 1.35), rot=(.4, 0, 0))
    G = [lathe('gs', smooth_prof([(0, 0), (.6, 0), (.62, .06), (.2, .14), (.07, .3), (.07, .42), (0, .42)], 5), al, 40, loc=(5.9, 3.0, -.02)), tube('ga', [(5.9 + .98 * math.cos(a), 3.0, 1.35 + .98 * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 28)], .04, al, 10)]
    G.append(lathe('pc', [(0, 0), (.36, 0), (.38, .03), (.38, .95), (.33, .95), (.33, .08), (0, .08)], mat('cupblue', '#005bac', .4, coat=.4), 40, loc=(-6.1, 3.0, -.02)))
    for i, c in enumerate(('#ffd45c', '#c81f5a', '#8dc63f', '#f28c28', '#5878bc')):
        a = i * 1.26; r = (.22 * math.cos(a) * .9, -.22 * math.sin(a) * .9 * -1, 0); x, yy = -6.1 + .13 * math.cos(a), 3.0 + .13 * math.sin(a)
        mt = mat('pn' + c, c, .4); G.append(lathe('pn', [(0, .05), (.055, .05), (.055, 1.35), (0, 1.35)], mt, 6, loc=(x, yy, 0), rot=(-math.sin(a) * .16, math.cos(a) * .16, 0), smooth=False))
        G.append(lathe('pt', [(.055, 1.35), (.015, 1.5), (0, 1.53)], mat('pwood', '#e5c08d', .8), 6, loc=(x, yy, 0), rot=(-math.sin(a) * .16, math.cos(a) * .16, 0), smooth=False))
    join('desk_props', G); export('classroom')


BUILD = dict(potatoes=potatoes, carrots=carrots, jug=jug, glass=glass, cup=cup, juice=juice, onions=onions, spoon=spoon, jerrycan=jerrycan,
             powder_a=lambda: powder('powder_a', '#efe9ea', '#cfc4c8', .55, .72, 16), powder_b=lambda: powder('powder_b', '#ffffff', '#dcdcd8', .8, .85, 22),
             powder_c=lambda: powder('powder_c', '#f5ae2a', '#d07c10', .5, .52, 14),
             scale=scale, beaker=beaker, car=car, assistant=assistant, gate=gate, machine=machine, star=star, classroom=classroom)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k in (sys.argv[1:] or BUILD):
        reset(); BUILD[k]()
