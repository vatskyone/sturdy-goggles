"""Path-traced product photography of the Talo model (Blender Cycles).

    python studio/render.py model.glb out_dir shot[:finish][,shot[:finish]…] [--scale 1.0] [--samples 160]

Needs the `bpy` module (pip install bpy). The GLB comes from studio/export.mjs, so the photographs show exactly the
geometry of the 3D viewer; only the materials are rebuilt here as path-traced shaders, by material name.
Axes after import: x = width, z = height, −y = front (screen side). 1 Blender unit = 100 mm.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

S = 0.01  # mm → scene units
FINISH = {  # linear colours are derived from the same hex values as src/scene/materials.js
    'midnight': dict(band='#2c3a57', glass='#111a2d', fill='#1f2a40'),
    'burgundy': dict(band='#6d2233', glass='#3a0d19', fill='#511826'),
    'ivory': dict(band='#ddd2bb', glass='#e2d9c6', fill='#cdc3ad'),
}


def lin(h, k=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * k for v in c] + [1.0]


# ── Shaders ──────────────────────────────────────────────────────────────
class Sh:
    """Small helper around a node tree with one Principled BSDF."""

    def __init__(self, mat):
        self.t = mat.node_tree
        self.img = next((n.image for n in self.t.nodes if n.type == 'TEX_IMAGE' and n.image), None)
        self.t.nodes.clear()
        self.out = self.new('ShaderNodeOutputMaterial')

    def new(self, kind, **inputs):
        n = self.t.nodes.new(kind)
        for k, v in inputs.items():
            n.inputs[k.replace('_', ' ')].default_value = v
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def coords(self):
        return self.new('ShaderNodeTexCoord').outputs['Object']  # millimetres

    def noise(self, scale, detail=2.0, stretch=None):
        n = self.new('ShaderNodeTexNoise', Scale=scale, Detail=detail)
        src = self.coords()
        if stretch:
            m = self.new('ShaderNodeMapping')
            m.inputs['Scale'].default_value = stretch
            self.link(src, m.inputs['Vector'])
            src = m.outputs['Vector']
        self.link(src, n.inputs['Vector'])
        return n.outputs['Fac']

    def bump(self, fac, strength, dist=0.0006):
        b = self.new('ShaderNodeBump', Strength=strength, Distance=dist)
        self.link(fac, b.inputs['Height'])
        return b.outputs['Normal']

    def image(self, interp='Cubic'):
        n = self.new('ShaderNodeTexImage')
        n.image = self.img
        n.interpolation = interp
        return n

    def ramp(self, fac, a, b, lo=0.0, hi=1.0):
        r = self.new('ShaderNodeMapRange')
        for i, v in zip((1, 2, 3, 4), (lo, hi, a, b)):
            r.inputs[i].default_value = v
        self.link(fac, r.inputs[0])
        return r.outputs[0]

    def principled(self, color, metal=0.0, rough=0.5, coat=0.0, coat_rough=0.1, normal=None, **kw):
        p = self.new('ShaderNodeBsdfPrincipled', Metallic=metal, Roughness=rough, Coat_Weight=coat, Coat_Roughness=coat_rough)
        if isinstance(color, (list, tuple)):
            p.inputs['Base Color'].default_value = color
        else:
            self.link(color, p.inputs['Base Color'])
        if normal:
            self.link(normal, p.inputs['Normal'])
        for k, v in kw.items():
            p.inputs[k.replace('_', ' ')].default_value = v
        self.link(p.outputs[0], self.out.inputs[0])
        return p

    def clear(self, coat=(1, 1, 1, 1), ior=1.45, tint=(1, 1, 1, 1), rough=0.0, body=None, k=1.0):
        """Thin clear glass: Fresnel mix of transparency and mirror reflection (no refraction noise)."""
        fr = self.new('ShaderNodeFresnel', IOR=ior)
        fac = self.new('ShaderNodeMath')
        fac.operation = 'MULTIPLY'
        self.link(fr.outputs[0], fac.inputs[0])
        geo, front = self.new('ShaderNodeNewGeometry'), self.new('ShaderNodeMath')  # reflect once, on the outer face only
        front.operation = 'MULTIPLY_ADD'
        front.inputs[1].default_value, front.inputs[2].default_value = -k, k
        self.link(geo.outputs['Backfacing'], front.inputs[0])
        self.link(front.outputs[0], fac.inputs[1])
        tr = self.new('ShaderNodeBsdfTransparent', Color=tint)
        gl = self.new('ShaderNodeBsdfAnisotropic', Color=coat, Roughness=rough)
        base = tr
        if body:
            base = self.new('ShaderNodeMixShader', Fac=body[1])
            self.link(tr.outputs[0], base.inputs[1])
            self.link(self.new('ShaderNodeBsdfDiffuse', Color=body[0]).outputs[0], base.inputs[2])
        mx = self.new('ShaderNodeMixShader')
        self.link(fac.outputs[0], mx.inputs[0])
        self.link(base.outputs[0], mx.inputs[1])
        self.link(gl.outputs[0], mx.inputs[2])
        self.link(mx.outputs[0], self.out.inputs[0])


def flex(s, base, trace, metal, rough, coat):
    w = s.new('ShaderNodeTexWave', Scale=0.62)
    w.bands_direction = 'X'
    s.link(s.coords(), w.inputs['Vector'])
    mix = s.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value, mix.inputs[7].default_value = base, trace
    s.link(s.ramp(w.outputs['Fac'], 0, 1, 0.45, 0.55), mix.inputs[0])
    s.principled(mix.outputs[2], metal, rough, coat, 0.2, s.bump(w.outputs['Fac'], 0.12, 0.0003))


PCB = []


def pcb(s):
    """Solder-mask board: the routed artwork is regenerated by export-independent PNGs written next to the GLB."""
    n = s.new('ShaderNodeTexImage')
    n.image = PCB[0]
    m = s.new('ShaderNodeMapping')
    m.inputs['Scale'].default_value = (1 / 32, 1 / 32, 1 / 32)
    # object space is already Z-up: board plane = x, z
    sep, com = s.new('ShaderNodeSeparateXYZ'), s.new('ShaderNodeCombineXYZ')
    s.link(s.coords(), sep.inputs[0]); s.link(sep.outputs[0], com.inputs[0]); s.link(sep.outputs[2], com.inputs[1])
    s.link(com.outputs[0], m.inputs['Vector']); s.link(m.outputs[0], n.inputs['Vector'])
    r = s.new('ShaderNodeTexImage'); r.image = PCB[1]; s.link(m.outputs[0], r.inputs['Vector'])
    rgb = s.new('ShaderNodeSeparateColor'); s.link(r.outputs[0], rgb.inputs[0])
    p = s.principled(n.outputs[0], coat=0.35, coat_rough=0.25, normal=s.bump(rgb.outputs[1], 0.35, -0.0004))
    s.link(rgb.outputs[1], p.inputs['Roughness']); s.link(rgb.outputs[2], p.inputs['Metallic'])


def build(mat, name, fin):
    s, f = Sh(mat), FINISH[fin]
    band, glass, fill = lin(f['band']), lin(f['glass']), lin(f['fill'])
    P = s.principled
    fine = lambda k, d=0.0005, sc=9: s.bump(s.noise(sc, 1.5), k, d)
    brushed = lambda k: s.bump(s.noise(1.0, 3, (0.35, 9, 9)), k, 0.0004)
    simple = {  # colour, metallic, roughness, coat
        'ink': ('#030304', 0, 0.35, 0), 'baffle': ('#060607', 0, 0.5, 0), 'gasket': ('#0c0c0e', 0, 0.75, 0), 'rubber': ('#0b0c0d', 0, 0.8, 0),
        'screw': ('#26282d', 1, 0.28, 0), 'screwSteel': ('#c6cace', 1, 0.22, 0), 'steel': ('#a6abb1', 1, 0.26, 0), 'tin': ('#cfd1d2', 1, 0.28, 0),
        'gold': ('#e0b368', 1, 0.2, 0), 'magnet': ('#b4b8bd', 1, 0.22, 0.2), 'mlcc': ('#8a6a47', 0, 0.42, 0.2), 'resistor': ('#0d0e10', 0, 0.3, 0.3),
        'inductor': ('#43464b', 0.4, 0.5, 0), 'underfill': ('#070708', 0, 0.18, 0.4), 'pcbDark': ('#0c1417', 0, 0.45, 0.2), 'hole': ('#010101', 0, 1, 0),
        'pullTab': ('#1f5fd6', 0, 0.45, 0), 'phosphor': ('#f2bd2c', 0, 0.6, 0), 'ceramic': ('#d8d0bd', 0, 0.5, 0), 'tungsten': ('#6c6f73', 1, 0.35, 0),
        'silicon': ('#59607c', 0.8, 0.12, 0), 'led': ('#f3e6b8', 0, 0.2, 0), 'diaphragm': ('#c0c4c9', 0.6, 0.3, 0), 'tape': ('#121315', 0, 0.62, 0),
        'anode': ('#1c1d21', 0.2, 0.6, 0), 'cathode': ('#9aa0a8', 0.8, 0.4, 0), 'separator': ('#ece9e1', 0, 0.9, 0), 'oledLayer': ('#7b3fa0', 0.2, 0.4, 0),
        'lensEl': ('#9fc4d8', 0, 0.05, 1), 'irFilter': ('#4fb3c8', 0, 0.05, 1),
    }
    if name in simple:
        c, m, r, k = simple[name]
        P(lin(c), m, r, k)
    elif name == 'alu':
        P(band, 1, 0.33, 0.12, 0.25, fine(0.10, 0.0005, 11))
    elif name == 'backAlu':
        P(band, 1, 0.42, 0, 0, fine(0.16, 0.0005, 10))
    elif name == 'aluKey':
        P(band, 1, 0.24, 0.15, 0.1)
    elif name == 'aluPolish':
        P(band, 1, 0.09, 0.3, 0.02)
    elif name == 'fill':
        P(fill, 0, 0.42, 0.1, 0.3)
    elif name == 'rfGlass':  # satin-etched glass
        P(glass, 0, 0.36, 0.0, 0.3, fine(0.14, 0.0005, 9), Specular_IOR_Level=0.7, Sheen_Weight=0.06, Sheen_Roughness=0.4)
    elif name == 'camGlass':  # polished glass over colour
        P(glass, 0, 0.12, 1.0, 0.0, Coat_IOR=1.52)
    elif name == 'logo':
        p = P([v * 1.6 for v in glass[:3]] + [1], 0.6, 0.06, 1, 0.0)
        s.link(s.image().outputs[0], p.inputs['Alpha'])
    elif name == 'coverGlass':
        s.clear(ior=1.42)
    elif name == 'sapphire':
        s.clear(ior=1.35, k=0.55)  # anti-reflective coating
    elif name == 'lensGlass':  # coated optics: green–violet residual colour that shifts with the angle
        lw = s.new('ShaderNodeLayerWeight', Blend=0.35)
        cr = s.new('ShaderNodeValToRGB')
        e = cr.color_ramp.elements
        e[0].position, e[0].color = 0.0, (0.12, 0.34, 0.26, 1)
        e[1].position, e[1].color = 0.75, (0.30, 0.10, 0.50, 1)
        x = e.new(0.35); x.color = (0.14, 0.20, 0.42, 1)
        s.link(lw.outputs['Facing'], cr.inputs[0])
        gl = s.new('ShaderNodeBsdfAnisotropic', Roughness=0.0)
        s.link(cr.outputs[0], gl.inputs['Color'])
        tr = s.new('ShaderNodeBsdfTransparent', Color=(0.82, 0.86, 0.9, 1))
        mx = s.new('ShaderNodeMixShader', Fac=0.11)
        s.link(tr.outputs[0], mx.inputs[1]); s.link(gl.outputs[0], mx.inputs[2]); s.link(mx.outputs[0], s.out.inputs[0])
    elif name == 'lens':
        P(lin('#020308'), 0, 0.02, 1, 0.0)
    elif name == 'sensorDie':
        P(lin('#1f2a44'), 0.7, 0.1, 1, 0, Thin_Film_Thickness=420.0, Thin_Film_IOR=1.7)
    elif name == 'diffuser':
        v = s.new('ShaderNodeTexVoronoi', Scale=3.2, Randomness=0.0)
        s.link(s.coords(), v.inputs['Vector'])
        p = P(lin('#f7f3e8'), 0, 0.12, 0.6, 0.02, s.bump(v.outputs['Distance'], 0.5, 0.001), Transmission_Weight=0.72)
    elif name == 'magnesium':
        P(lin('#a9adb1'), 1, 0.48, 0, 0, s.bump(s.noise(2.6, 4), 0.35, 0.0012))
    elif name == 'magMachined':
        P(lin('#cdd0d3'), 1, 0.24, 0, 0, brushed(0.12))
    elif name in ('shield', 'bracket', 'oledBack'):
        c, r = {'shield': ('#cfd1d0', 0.24), 'bracket': ('#bcc0c5', 0.26), 'oledBack': ('#15161a', 0.36)}[name]
        P(lin(c), 1 if name != 'oledBack' else 0.4, r, 0, 0, brushed(0.10))
    elif name in ('copper', 'copperStamped'):
        nrm = brushed(0.12)
        if name == 'copperStamped':
            v = s.new('ShaderNodeTexVoronoi', Scale=1 / 2.4, Randomness=0.0)
            v.voronoi_dimensions = '2D'
            s.link(s.coords(), v.inputs['Vector'])
            nrm = s.bump(s.ramp(v.outputs['Distance'], 0, 1, 0.12, 0.24), 0.6, 0.0015)
        P(lin('#d08a5c'), 1, 0.26, 0, 0, nrm)
    elif name == 'litz':
        P(lin('#bf6a35'), 1, 0.2, 0.6, 0.08)
    elif name == 'foil':
        P(lin('#c0c3c7'), 1, 0.25, 0, 0, s.bump(s.noise(1.2, 3), 0.4, 0.002))
    elif name == 'pcb':
        pcb(s)
    elif name == 'chip':
        P(s.image().outputs[0], 0, 0.46, 0.0, 0.3, fine(0.18, 0.0004, 14))
    elif name == 'chipBlack':
        P(lin('#101113'), 0, 0.46, 0, 0, fine(0.18, 0.0004, 14))
    elif name == 'etch':
        im = s.image()
        p = P([0.045, 0.05, 0.055, 1] if mat.get('dark', 1) else [0.6, 0.62, 0.65, 1], 0.2, 0.55)
        s.link(im.outputs[0], p.inputs['Alpha'])
    elif name == 'battery':
        nrm = s.bump(s.noise(0.16, 3), 0.25, 0.004)
        P(s.image().outputs[0] if s.img else lin('#0f1012'), 0, 0.38, 0.15, 0.35, nrm)
    elif name == 'screen':
        em = s.new('ShaderNodeEmission', Strength=SCREEN)
        im = s.image()
        s.link(im.outputs[0], em.inputs[0])
        tr, mx = s.new('ShaderNodeBsdfTransparent'), s.new('ShaderNodeMixShader')
        s.link(im.outputs[1], mx.inputs[0]); s.link(tr.outputs[0], mx.inputs[1]); s.link(em.outputs[0], mx.inputs[2])
        s.link(mx.outputs[0], s.out.inputs[0])
    elif name == 'flex':
        flex(s, lin('#0b0c0d'), lin('#17191c'), 0, 0.38, 0.3)
    elif name == 'flexAmber':
        flex(s, lin('#7a3c10'), lin('#bf7430'), 0.3, 0.3, 0.5)
    elif name == 'ferrite':
        v = s.new('ShaderNodeTexVoronoi', Scale=0.9)
        v.feature = 'DISTANCE_TO_EDGE'
        s.link(s.coords(), v.inputs['Vector'])
        P(lin('#17181b'), 0.5, 0.36, 0, 0, s.bump(s.ramp(v.outputs['Distance'], 0, 1, 0, 0.04), 0.5, 0.0006))
    elif name == 'graphite':
        P(lin('#2b2d32'), 0.7, 0.34, 0, 0, s.bump(s.noise(0.5, 3), 0.25, 0.002))
    elif name in ('speaker', 'plastic', 'foam', 'mesh'):
        c, r, k = {'speaker': ('#17191c', 0.5, 0.3), 'plastic': ('#131517', 0.48, 0.2), 'foam': ('#1d1f22', 0.95, 0.7), 'mesh': ('#1a1b1e', 0.6, 0.6)}[name]
        P(lin(c), 0, r, 0, 0, fine(k, 0.0008, 6))
    elif name == 'gel':
        P(lin('#7fa6c9'), 0, 0.45, 0.2, 0.2, fine(0.3))
    elif name == 'paste':
        P(lin('#9da2a8'), 0.3, 0.4, 0, 0, s.bump(s.noise(0.9, 3), 0.6, 0.003))
    else:
        print('no shader for', name)
        P(lin('#808080'), 0, 0.5)


# ── Scene ────────────────────────────────────────────────────────────────
SCREEN = 1.5


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    for suffix, space in (('color', 'sRGB'), ('surface', 'Non-Color')):
        im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(path)), f'pcb-{suffix}.png'))
        im.colorspace_settings.name = space
        PCB.append(im)
    root = bpy.data.objects['talo']
    root.scale = (S, S, S)
    for o in bpy.data.objects:  # the lit screen must not mirror itself in the lifted-off glass
        if o.type == 'MESH' and any(sl.material and base(sl.material.name) == 'screen' for sl in o.material_slots):
            o.visible_glossy = False
    return root


def base(name):
    return name.rsplit('.', 1)[0] if name[-3:].isdigit() and '.' in name else name


def set_finish(fin, mats=None):
    for m in mats or [m for m in bpy.data.materials if m.node_tree]:
        n = m.get('kind') or base(m.name)
        if n == 'card':
            continue
        m['kind'] = n
        im = next((x.image for x in m.node_tree.nodes if x.type == 'TEX_IMAGE' and x.image and x.image not in PCB), None)
        if im and n in ('etch', 'logo'):
            im.colorspace_settings.name = 'Non-Color'
        build(m, n, fin)


def explode(root, t, keep=None):
    """t = 0 assembled … 1 fully exploded."""
    for part in root.children:
        ex = part.get('explode')
        v = Vector((ex[0], -ex[2], ex[1])) if ex else Vector()
        part.location = v * t
        for sub in part.children:
            e = sub.get('explode')
            if e:
                sub.location = (Vector((e[0], -e[2], e[1])) - v) * t


def only(root, ids=None, without=()):
    for part in root.children:
        show = (ids is None or base(part.name) in ids) and base(part.name) not in without
        for o in [part, *part.children_recursive]:
            o.hide_render = not show


def copy_tree(o, parent=None):
    c = o.copy()
    bpy.context.scene.collection.objects.link(c)
    c.parent = parent
    c.matrix_parent_inverse = o.matrix_parent_inverse
    for k in o.children:
        copy_tree(k, c)
    return c


def recolour(tree, fin):
    """Give a copied phone its own finish."""
    done = {}
    for o in tree.children_recursive:
        if o.type != 'MESH':
            continue
        for sl in o.material_slots:
            m = sl.material
            if m and m.get('kind') in ('alu', 'aluKey', 'aluPolish', 'backAlu', 'fill', 'rfGlass', 'camGlass', 'logo'):
                if m.name not in done:
                    done[m.name] = m.copy()
                sl.link = 'OBJECT'
                sl.material = done[m.name]
    set_finish(fin, list(done.values()))



def light(name, loc, size, power, target=(0, 0, 0), color=(1, 1, 1), spread=180, camera=False):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color, d.spread = 'RECTANGLE', size[0], size[1], power, color, math.radians(spread)
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = camera
    return o


def card(name, centre, normal, eye, size, strength, dist=2.4, offset=(0, 0), color=(1, 1, 1)):
    """Softbox with a smooth falloff, placed exactly where a surface mirrors it towards the camera (offset slides it)."""
    c, n, v = Vector(centre), Vector(normal).normalized(), (Vector(eye) - Vector(centre)).normalized()
    d = 2 * n.dot(v) * n - v
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d).normalized()
    loc = c + d * dist + side * offset[0] + up * offset[1]
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    o = bpy.context.object
    o.name = 'floor-' + name
    o.rotation_euler = (-d).to_track_quat('Z', 'Y').to_euler()
    o.scale = (size[0], size[1], 1)
    o.visible_camera = o.visible_shadow = o.visible_diffuse = False
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    m['kind'] = 'card'
    s = Sh(m)
    uv = s.new('ShaderNodeTexCoord')
    g = s.new('ShaderNodeMapping')
    g.inputs['Location'].default_value, g.inputs['Scale'].default_value = (-1, -1, 0), (2, 2, 1)
    q = s.new('ShaderNodeTexGradient'); q.gradient_type = 'QUADRATIC_SPHERE'
    em, tr, mx = s.new('ShaderNodeEmission', Color=(*color, 1), Strength=strength), s.new('ShaderNodeBsdfTransparent'), s.new('ShaderNodeMixShader')
    s.link(uv.outputs['UV'], g.inputs[0]); s.link(g.outputs[0], q.inputs[0]); s.link(q.outputs[1], mx.inputs[0])
    s.link(tr.outputs[0], mx.inputs[1]); s.link(em.outputs[0], mx.inputs[2]); s.link(mx.outputs[0], s.out.inputs[0])
    o.data.materials.append(m)
    return o


def world(top, bottom, strength=1.0):
    w = bpy.data.worlds.get('studio') or bpy.data.worlds.new('studio')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    co, sep, rm, bg, out = (t.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB', 'ShaderNodeBackground', 'ShaderNodeOutputWorld'))
    mp = t.nodes.new('ShaderNodeMapRange')
    mp.inputs[1].default_value = -1
    t.links.new(co.outputs['Generated'], sep.inputs[0]); t.links.new(sep.outputs[2], mp.inputs[0]); t.links.new(mp.outputs[0], rm.inputs[0])
    rm.color_ramp.elements[0].color, rm.color_ramp.elements[1].color = (*[bottom] * 3, 1), (*[top] * 3, 1)
    rm.color_ramp.interpolation = 'EASE'
    t.links.new(rm.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; t.links.new(bg.outputs[0], out.inputs[0])


def camera(loc, target, lens=85, fstop=None, focus=None, shift=(0, 0)):
    sc = bpy.context.scene
    c = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', c)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.lens, c.clip_start, c.clip_end, c.shift_x, c.shift_y = lens, 0.01, 100, *shift
    if fstop:
        c.dof.use_dof = True
        c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    sc.camera = o


def floor(z, dark=1.0):
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, z))
    f = bpy.context.object
    f.name = 'floor'
    f.is_shadow_catcher = True
    f.visible_glossy = False
    return f


def pose(o, rot=(0, 0, 0), loc=(0, 0, 0)):
    o.rotation_mode = 'XYZ'
    o.rotation_euler = Euler([math.radians(a) for a in rot], 'XYZ')
    o.location = loc


def clean():
    drop = []
    for o in bpy.data.objects:
        if o.type in ('LIGHT', 'CAMERA') or o.name.startswith('floor') or o.get('copy'):
            drop += [o, *o.children_recursive]
    bpy.data.batch_remove(list({o.name: o for o in drop}.values()))


def softboxes(k=1.0, fill=0.35):
    """Product set-up: big top box, two strips for the metal edges, a back light that separates the phone from the page."""
    light('top', (0, -0.6, 4.2), (4.5, 2.4), 95 * k)
    light('left', (-3.7, 0.9, 0.6), (0.9, 4.2), 90 * k)
    light('right', (3.6, -1.2, 0.9), (0.9, 4.2), 60 * k)
    light('back', (0.5, 3.6, 1.6), (4, 2.2), 70 * k)
    light('fill', (1.6, -5, 3.0), (3.5, 2.0), 110 * k * fill)
    world(0.34, 0.12)


EXT = {'frame', 'backPlate', 'rfWindow', 'cameraDeco', 'coverGlass', 'oled', 'camMain', 'camUltra', 'camTele', 'camFront', 'flash', 'usbc', 'jack', 'mics',
       'speakerBottom', 'speakerTop', 'btnPower', 'btnVolUp', 'btnVolDown', 'btnAction', 'simTray', 'seals', 'proxAls'}
INNER_HIDE = {'coverGlass', 'backPlate', 'rfWindow', 'cameraDeco'}


# ── Shots ────────────────────────────────────────────────────────────────
def hero(root, fin):
    """Two phones: the back in front, the screen behind it."""
    only(root, EXT)
    b = copy_tree(root); b['copy'] = 1
    pose(root, (0, 0, 152), (0.30, -0.42, 0))     # back
    pose(b, (0, 0, -30), (-0.33, 0.38, 0))        # front
    softboxes()
    light('kick', (1.4, -3.4, 2.4), (1.6, 1.6), 26, (0.3, -0.3, 0.3))
    floor(-0.743)
    eye = (0.12, -8.6, 0.42)
    a = math.radians(152)
    card('sweep', (0.3, -0.45, 0.3), (-math.sin(a), math.cos(a), 0), eye, (3.4, 5), 2.6, 3.0, (-0.9, 1.5))
    camera(eye, (0.0, 0, -0.02), 135)
    return 1900, 1500


def front(root, fin):
    only(root, EXT)
    pose(root, (0, 0, 24))
    softboxes()
    floor(-0.743)
    camera((0, -7, 0.25), (0, 0, 0), 150)
    return 1100, 1500


def back(root, fin):
    only(root, EXT)
    pose(root, (0, 0, 180 - 26))
    softboxes()
    light('kick', (1.4, -3.4, 2.4), (1.6, 1.6), 22, (0, 0, 0.3))
    floor(-0.743)
    camera((0, -7, 0.25), (0, 0, 0), 150)
    return 1100, 1500


def macro_camera(root, fin):
    """The camera panel, close, with a shallow depth of field."""
    only(root, EXT)
    pose(root, (62, 0, 180 - 22))
    m = Matrix.Rotation(math.radians(158), 4, 'Z') @ Matrix.Rotation(math.radians(62), 4, 'X')
    c = m @ (Vector((17, 6, 58)) * S)
    light('strip', (c.x - 2.4, c.y - 0.4, c.z + 1.0), (0.5, 3.0), 46, c)
    light('strip2', (c.x + 2.4, c.y + 0.6, c.z + 1.0), (0.5, 3.0), 40, c)
    light('key', (c.x + 1.4, c.y - 1.6, c.z + 2.6), (1.2, 1.2), 40, c)
    world(0.14, 0.05)
    eye, n = (c.x + 0.24, c.y - 1.55, c.z + 1.2), m @ Vector((0, 1, 0))
    card('sweep', c, n, eye, (3.8, 2.0), 3.0, 2.4, (1.15, 0.55))   # gradient that dies out before the lenses
    camera(eye, (c.x - 0.10, c.y, c.z - 0.03), 100, 9, m @ (Vector((25, 6, 60)) * S))
    return 1800, 1200


def macro_edge(root, fin):
    """Bottom edge: USB-C, speaker grille, antenna split."""
    only(root, EXT)
    pose(root, (-104, 0, 28))
    m = Matrix.Rotation(math.radians(28), 4, 'Z') @ Matrix.Rotation(math.radians(-104), 4, 'X')
    c = m @ (Vector((7, 0.8, -74)) * S)
    light('top', (c.x - 0.2, c.y + 1.2, c.z + 2.8), (3.6, 1.6), 60, c).visible_glossy = False
    light('left', (c.x - 2.6, c.y - 1.2, c.z + 0.8), (0.5, 3.2), 26, c)
    light('right', (c.x + 2.6, c.y - 0.8, c.z + 0.8), (0.7, 3.2), 28, c)
    light('front', (c.x, c.y - 3.0, c.z + 1.2), (2.4, 0.5), 22, c)
    world(0.16, 0.06)
    camera((c.x - 0.25, c.y - 2.3, c.z + 1.15), (c.x, c.y, c.z - 0.11), 100, 9, c)
    return 1800, 1200


def interior(root, fin):
    """Back off: battery, coil, boards and cameras."""
    only(root, None, INNER_HIDE | {'vaporChamber'})  # graphite film lifted off with the back
    pose(root, (0, 0, 180 - 20))
    softboxes(0.8, 0.8)
    light('kick', (2.4, -3.8, 2.4), (2.4, 2.0), 110, (0, 0, 0.1))
    floor(-0.743)
    camera((0, -7, 0.3), (0, 0, 0), 150)
    return 1300, 1700


def _exploded(root, t):
    only(root)
    explode(root, t)
    pose(root, (0, 0, 180 - 60))
    softboxes(1.0, 1.2)
    bpy.data.objects['left'].visible_glossy = False  # would wash out the back glass at this angle
    light('kick', (2.4, -4.6, 1.8), (2.6, 2.6), 170, (0, 0, 0.1)).visible_glossy = False
    light('metal', (-1.2, -5.2, 3.6), (3.4, 1.0), 40, (0, 0, 0.1))
    light('rake', (-4.2, -2.4, 1.8), (2.4, 3.2), 170, (0, 0, 0)).visible_glossy = False


def exploded(root, fin):
    _exploded(root, 1.9)
    floor(-1.02)
    camera((0, -10.5, 1.5), (0.0, 0, 0.03), 100, 11)
    return 2200, 1300


def boards(root, fin):
    """Macro of the logic board."""
    only(root, {'boardUpper', 'soc', 'ram', 'ufs', 'pmic', 'wifi', 'dac', 'secureChip', 'camFront', 'camMain', 'camUltra', 'camTele', 'boardLower', 'interposer', 'brackets'})
    pose(root, (-90 + 28, 0, 0))
    m = Matrix.Rotation(math.radians(-62), 4, 'X')
    c = m @ (Vector((-9, -1.5, 41)) * S)
    light('top', (c.x - 0.6, c.y + 2.2, c.z + 2.2), (3.2, 1.6), 95, c)
    light('strip', (c.x - 2.2, c.y - 0.6, c.z + 1.2), (0.8, 2.8), 45, c)
    light('strip2', (c.x + 2.4, c.y - 0.4, c.z + 1.6), (0.6, 2.8), 22, c, (1, 0.93, 0.85))
    world(0.25, 0.08)
    camera((c.x - 0.45, c.y - 1.55, c.z + 1.0), (c.x + 0.02, c.y, c.z), 100, 7, c)
    return 1800, 1200


def lineup(root, fin):
    """The three finishes side by side."""
    only(root, EXT)
    for k, (f, x) in enumerate((('burgundy', 0.0), ('ivory', 0.92))):
        c = copy_tree(root); c['copy'] = 1
        recolour(c, f)
        pose(c, (0, 0, 180 - 24), (x, 0.12 * (k + 1), 0))
    pose(root, (0, 0, 180 - 24), (-0.92, 0, 0))
    softboxes()
    light('kick', (1.4, -3.4, 2.4), (2.6, 1.6), 26, (0, 0, 0.3))
    floor(-0.743)
    camera((0, -12.6, 0.5), (0.0, 0, 0.02), 125)
    return 2200, 1350


SHOTS = {f.__name__: f for f in (hero, front, back, macro_camera, macro_edge, interior, exploded, boards, lineup)}


def render(path, w, h, samples, scale, quality=88):
    sc = bpy.context.scene
    r, cy = sc.render, sc.cycles
    r.engine = 'CYCLES'
    cy.device, cy.samples, cy.use_adaptive_sampling, cy.adaptive_threshold = 'CPU', samples, True, 0.035
    cy.use_denoising, cy.denoiser = True, 'OPENIMAGEDENOISE'
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transparent_max_bounces, cy.transmission_bounces = 10, 3, 6, 24, 8
    cy.sample_clamp_indirect, cy.caustics_reflective, cy.caustics_refractive, cy.film_transparent_glass = 6, False, False, False
    r.film_transparent, r.use_persistent_data = True, True
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(w * scale), int(h * scale), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.quality = 'WEBP', 'RGBA', quality
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - High Contrast'
    sc.view_settings.exposure = 0.8
    r.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[1:]
    opt = {k: float(args[args.index(k) + 1]) for k in ('--scale', '--samples', '--frames', '--from', '--to') if k in args}
    glb, out, wanted = args[:3]
    os.makedirs(out, exist_ok=True)
    root = load(glb)
    current = None
    for item in wanted.split(','):
        shot, _, fin = item.partition(':')
        fin = fin or 'midnight'
        if fin != current:
            set_finish(fin)
            current = fin
        clean()
        explode(root, 0)
        if shot == 'sequence':  # scroll-driven assembly animation
            n = int(opt.get('--frames', 40))
            _exploded(root, 0)
            floor(-1.02)
            camera((0, -10.5, 1.5), (0.0, 0, 0.03), 100)
            for i in range(int(opt.get('--from', 0)), int(opt.get('--to', n))):
                t = i / (n - 1)
                e = t * t * (3 - 2 * t)
                explode(root, 1.9 * e)
                pose(root, (0, 0, 180 - 20 - 40 * e))
                render(os.path.join(out, f'seq-{i:02d}.webp'), 1300, 768, int(opt.get('--samples', 48)), opt.get('--scale', 1), 74)
            continue
        w, h = SHOTS[shot](root, fin)
        render(os.path.join(out, f'{shot}-{fin}.webp'), w, h, int(opt.get('--samples', 160)), opt.get('--scale', 1))
        print('done', shot, fin, flush=True)


if __name__ == "__main__":
    main()
