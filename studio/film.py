"""Shots of the vertical launch film (9:16), path traced from the same GLB as the photographs.

    python studio/film.py model.glb out_dir shot[,shot…] [--scale 1] [--samples 20] [--step 1] [--from 0] [--to n]

Every shot is a function that builds the set once and returns (frame count, update(t, f)). Frames are RGBA on black:
studio/film.html puts type behind and in front of them.
"""
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R  # noqa: E402

W, H, FPS = 720, 1280, 24
V = Vector


def ease(t, a=0.0, b=1.0):
    t = min(1, max(0, (t - a) / (b - a)))
    return t * t * t * (t * (6 * t - 15) + 10)


def out(t, k=3):
    return 1 - (1 - min(1, max(0, t))) ** k


def mix(a, b, t):
    return a + (b - a) * t


def cam(loc, target, lens=85, fstop=None, focus=None, roll=0):
    sc = bpy.context.scene
    if not sc.camera or sc.camera.name not in bpy.data.objects:
        R.camera((0, -5, 0), (0, 0, 0))
    o, c = sc.camera, sc.camera.data
    o.location = loc
    o.rotation_euler = ((V(target) - V(loc)).to_track_quat('-Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(math.radians(roll), 4, 'Z')).to_euler()
    c.lens, c.dof.use_dof = lens, bool(fstop)
    if fstop:
        c.dof.aperture_fstop, c.dof.focus_distance = fstop, (V(focus or target) - V(loc)).length


def place(o, loc, target=(0, 0, 0)):
    o.location = loc
    o.rotation_euler = (V(target) - V(loc)).to_track_quat('-Z', 'Y').to_euler()


def centre(part):
    """Middle of a part in the phone's own space."""
    inv = part.parent.matrix_world.inverted()
    pts = [inv @ o.matrix_world @ V(c) for o in part.children_recursive if o.type == 'MESH' for c in o.bound_box]
    return V([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])


def soft(name, size, strength, color=(1, 1, 1)):
    """Softbox with a smooth falloff that only shows in reflections, so highlights roll across glass instead of clipping."""
    o = R.card(name, (0, 0, 0), (0, -1, 0), (0, -5, 0), size, strength, 1, (0, 0), color)
    return o


def aim(o, loc, target=(0, 0, 0)):
    """Cards face along +Z, lights along −Z."""
    o.location = loc
    o.rotation_mode = 'XYZ'
    o.rotation_euler = (V(target) - V(loc)).to_track_quat('Z' if o.type == 'MESH' else '-Z', 'Y').to_euler()


def power_of(o, k):
    n = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'EMISSION')
    n.inputs['Strength'].default_value = k


def rim(k=1.0, tone=0.12):
    """Dark set: soft strips behind the phone draw its edges, top and back light give the metal something to reflect."""
    R.world(tone, tone * 0.3)
    for n, x, y in (('stripL', -2.8, 1.9), ('stripR', 2.8, 1.5)):
        aim(soft(n, (1.0, 7), 16 * k), (x, y, 0.1), (0, 0, 0.1))
        R.light(n + 'd', (x, y, 0.2), (0.35, 4.6), 26 * k).visible_glossy = False
    R.light('top', (0, -0.6, 4.2), (4.5, 2.4), 95 * k)
    R.light('back', (0.5, 3.6, 1.6), (4, 2.2), 60 * k)


def glow(s, root, eye, slide=-0.9, lift=1.5, dist=3.0):
    """Hold a softbox where the face turned to the camera mirrors it; `slide` moves the gradient across the glass."""
    n = root.rotation_euler.to_matrix() @ V((0, 1, 0))
    v = V(eye).normalized()
    n = n if n.dot(v) > 0 else -n
    d = (2 * n.dot(v) * n - v).normalized()
    side = d.cross(V((0, 0, 1))).normalized()
    aim(s, d * dist + side * slide + side.cross(d).normalized() * lift)


def parts_of(root):
    return {R.base(p.name): p for p in root.children}


# ── Shots ────────────────────────────────────────────────────────────────
def edge(root):
    """Darkness, then a line of light runs up the metal band."""
    R.only(root, R.EXT)
    R.world(0.004, 0.001)
    a = R.light('run', (1.6, 0.9, 0), (0.5, 0.7), 22)
    b = soft('far', (2.4, 5), 0)
    R.pose(root, (0, 0, 180 - 60))
    fill = R.light('fill', (2.6, -0.6, 1.8), (0.6, 3.0), 0)

    def up(t, f):
        z = mix(-1.6, 1.0, ease(t, 0, 1.0))
        place(a, (1.6, -1.1, z), (0.05, 0, z * 0.75))
        power_of(b, 2.2 * ease(t, 0.45, 1))
        glow(b, root, (0.5, -2.7, 0.3), mix(-3.0, -0.8, t), 0.8)
        fill.data.energy = 26 * ease(t, 0.55, 1)
        e = mix(-0.22, 0.34, ease(t, 0, 1))
        cam((0.5, -2.7, e + 0.30), (-0.02, 0, e), 85, 5.6, (0.12, -0.2, e))
    return 96, up


def profile(root):
    """Edge-on: a bar of light 10.3 mm thick, with nothing sticking out."""
    R.only(root, R.EXT)
    rim(0.8, 0.08)
    s = soft('sweep', (2.4, 2.2), 7)
    R.light('fill', (0.4, -5, 1.5), (0.6, 4.0), 16)

    def up(t, f):
        R.pose(root, (0, 0, 90 + 3 * t))
        aim(s, (0.3, -3.4, mix(-3.6, 3.4, ease(t, -0.1, 1.05))), (0, 0, 0))
        cam((0, -6.4, 0.0), (0, 0, 0), mix(116, 126, t))
    return 48, up


def reveal(root):
    """The turn: past the back, round to the screen."""
    R.only(root, R.EXT)
    rim()
    s = soft('sweep', (3.4, 5), 2.6)
    R.light('key', (1.6, -4.2, 2.6), (2.0, 2.0), 150).visible_glossy = False

    def up(t, f):
        R.pose(root, (0, 0, 93 + 243 * (0.55 * out(t, 2) + 0.45 * ease(t, 0, 1))), (0, 0, 0))
        glow(s, root, (0, -6.4, 0.2), mix(-2.6, 2.6, t) if t < 0.62 else 3.4, 1.5)
        cam((0, -6.4, mix(0.5, 0.10, out(t))), (0, 0, 0), mix(132, 116, out(t, 2)))
    return 72, up


def finishes(root):
    """The same turn cut across the three finishes (one per 16 frames)."""
    R.only(root, R.EXT)
    rim(1.1)
    R.light('key', (1.4, -4.0, 2.6), (2.2, 2.2), 95).visible_glossy = False
    s = soft('sweep', (3.4, 5), 2.6)
    now = [None]

    def up(t, f):
        fin = ('burgundy', 'ivory', 'midnight')[min(2, f // 16)]
        if now[0] != fin:
            now[0] = fin
            R.set_finish(fin)
        u = (f % 16) / 15
        R.pose(root, (0, mix(-4, 4, t), mix(146, 214, t)))
        glow(s, root, (0, -5.4, 0.3), mix(-2.6, 0.4, u), 1.4)
        cam((0, -5.4, 0.30), (0, 0, 0.0), mix(100, 112, out(u, 2)))
    return 48, up


def lenses(root):
    """Across the camera panel, close."""
    R.only(root, R.EXT)
    R.pose(root, (62, 0, 158))
    m = Matrix.Rotation(math.radians(158), 4, 'Z') @ Matrix.Rotation(math.radians(62), 4, 'X')
    c = m @ (V((18, 6, 55)) * R.S)
    n = m.to_3x3() @ V((0, 1, 0))
    R.world(0.05, 0.015)
    R.light('strip', (c.x - 2.4, c.y - 0.4, c.z + 1.0), (0.4, 3.0), 34, c)
    R.light('strip2', (c.x + 2.4, c.y + 0.6, c.z + 1.0), (0.4, 3.0), 34, c)
    R.light('small', (c.x + 0.9, c.y - 1.5, c.z + 2.6), (0.5, 0.5), 9, c)
    s = soft('sweep', (1.7, 3.2), 2.0)

    def up(t, f):
        e = ease(t, -0.25, 1.25)
        eye = V((c.x + mix(0.55, -0.40, e), c.y - mix(1.15, 1.5, e), c.z + mix(0.85, 1.2, e)))
        v = (eye - c).normalized()
        d = 2 * n.dot(v) * n - v
        aim(s, c + d * 2.4 + V((mix(-2.6, 2.4, t), 0, 0)), c)
        cam(eye, (c.x + mix(0.05, -0.04, e), c.y, c.z), 92, 7, c)
    return 48, up


def modules(root):
    """The three camera modules, floating."""
    ids = ('camMain', 'camTele', 'camUltra')
    R.only(root, set(ids))
    R.pose(root)
    bpy.context.view_layer.update()
    parts = parts_of(root)
    mid = {i: centre(parts[i]) for i in ids}
    R.world(0.22, 0.07)
    for n, x, y, k in (('l', -2.0, 0.3, 5), ('r', 2.0, -0.1, 6)):
        aim(soft(n, (0.8, 4), k), (x, y, 0.6))
        R.light(n + 'd', (x, y, 0.8), (0.4, 3.0), 26).visible_glossy = False
    R.light('top', (0, -0.6, 2.6), (2.4, 1.4), 90)
    s = soft('sweep', (1.6, 2.2), 1.6)
    R.light('front', (0.5, -2.8, 1.2), (1.2, 1.2), 75)

    def up(t, f):
        for i, (pid, z, x) in enumerate((('camMain', 0.20, -0.06), ('camTele', -0.02, 0.06), ('camUltra', -0.22, -0.05))):
            u = out((t * 1.3 - i * 0.08), 3)
            rot = Euler((math.radians(mix(-34, -14, u)), 0, math.radians(180 + mix(80, 26, u) - 20 * t + i * 9)), 'XYZ').to_matrix().to_4x4()
            parts[pid].matrix_basis = Matrix.Translation(V((x, 0, z + (1 - u) * -0.4)) / R.S) @ rot @ Matrix.Translation(-mid[pid])
        aim(s, (mix(-2.0, 2.0, t), -2.2, 1.0))
        cam((0, -2.5, 0.12), (0, 0, 0.0), 100, 8, (0, -0.05, 0))
    up.reset = lambda: [setattr(parts[i], 'matrix_basis', Matrix()) for i in ids]
    return 48, up


def _xray(root, inside):
    R.only(root, None if inside else R.EXT, (R.INNER_HIDE | {'vaporChamber'}) if inside else ())
    rim(0.9)
    R.light('key', (2.4, -3.8, 2.4), (2.4, 2.0), 150 if inside else 50).visible_glossy = inside
    s = soft('sweep', (3.4, 5), 1.6 if inside else 2.4)

    def up(t, f):
        R.pose(root, (0, 0, 180 - mix(14, 4, t)))
        glow(s, root, (0, -6.4, 0.12), mix(-2.0, 0.2, t), 1.5)
        cam((0, -6.4, 0.12), (0, 0, 0), mix(112, 124, t))
    return 48, up


def outside(root):
    """Closed phone; same camera as `inside`, the edit wipes between the two."""
    return _xray(root, False)


def inside(root):
    return _xray(root, True)


def teardown(root):
    """Every layer lifts off upwards: a tall stack for a tall frame."""
    R.only(root)
    R.world(0.10, 0.05)
    for n, x, k in (('l', -3.4, 90), ('r', 3.4, 100)):
        R.light(n, (x, -0.6, 0.8), (0.8, 4.4), k)
    R.light('top', (0.4, 0.6, 4.4), (3.2, 2.4), 80)
    R.light('front', (0.6, -5.4, 1.8), (3.0, 3.4), 130).visible_glossy = False
    R.light('low', (-0.6, -4.6, -1.6), (3.0, 1.0), 60)

    def up(t, f):
        e = ease(t, 0.02, 0.86)
        R.explode(root, 1.95 * e)
        root.rotation_mode = 'XYZ'
        yaw = mix(4, 50, ease(t, -0.1, 1.15))
        root.rotation_euler = (Matrix.Rotation(math.radians(180 + yaw), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')).to_euler()
        root.location = (mix(0, -0.03, e), 0, mix(0.0, -0.12, e))
        cam((0, -7.2, mix(5.4, 2.1, e)), (0, 0, 0.0), mix(150, 84, ease(t, 0, 0.8)))
    return 96, up


LAYOUT = ['rfWindow', 'frame', 'midframe', 'oled', 'battery', 'backPlate', 'boardLower', 'boardUpper', 'wireless', 'vaporChamber', 'cameraDeco', 'camMain', 'camTele',
          'camUltra', 'subBoard', 'speakerBottom', 'haptics', 'speakerTop', 'jack', 'usbc', 'simTray', 'soc', 'ram', 'ufs', 'wifi', 'btnVolUp', 'btnVolDown', 'btnPower', 'btnAction', 'interposer', 'camFront']


def _shelves(root, width, gap=0.10):
    """Lay the parts out in rows, tallest first: {id: (target centre x, z)} in scene units."""
    R.pose(root)
    R.explode(root, 0)
    bpy.context.view_layer.update()
    parts, box = parts_of(root), {}
    for k in LAYOUT:
        if k in parts:
            pts = [o.matrix_world @ V(c) for o in parts[k].children_recursive if o.type == 'MESH' for c in o.bound_box]
            box[k] = [(min(p[i] for p in pts), max(p[i] for p in pts)) for i in range(3)]
    order = sorted(box, key=lambda k: -(box[k][2][1] - box[k][2][0]))
    rows, x = [[]], 0
    for k in order:
        w = box[k][0][1] - box[k][0][0]
        if rows[-1] and x + w > width:
            rows.append([]); x = 0
        rows[-1].append(k); x += w + gap
    spot, y = {}, 0
    for r in rows:
        ws = [box[k][0][1] - box[k][0][0] for k in r]
        h = max(box[k][2][1] - box[k][2][0] for k in r)
        g = (width - sum(ws)) / max(1, len(r) - 1) if len(r) > 2 else gap * 2
        x = -(sum(ws) + g * (len(r) - 1)) / 2
        for k, w in zip(r, ws):
            spot[k] = (x + w / 2, y - h / 2); x += w + g
        y -= h + gap
    return {k: (a, b - y / 2) for k, (a, b) in spot.items()}, box, -y


def layout(root):
    """The parts slide out of the phone and lie in rows, seen from above."""
    fits = [(abs(t / w - 1.68), w) for w in (2.4, 2.7, 3.0, 3.3, 3.6, 3.9) for t in [_shelves(root, w)[2]]]
    wide = min(fits)[1]
    spot, box, tall = _shelves(root, wide)
    view = max(wide + 0.22, (tall + 0.2) * 9 / 16)
    R.only(root, set(spot))
    parts = parts_of(root)
    R.pose(root, (0, 0, 180))
    R.world(0.55, 0.45)
    R.light('key', (-3.5, -5.5, 3.5), (2.5, 2.5), 240)
    R.light('fill', (3.5, -5.5, 1.0), (3, 4), 130)
    dist = {k: math.hypot(*spot[k]) for k in spot}
    far = max(dist.values())

    def up(t, f):
        for k, (x, z) in spot.items():
            u = out((t - 0.22 * dist[k] / far) / 0.62, 4)
            b = box[k]
            c = [(lo + hi) / 2 for lo, hi in b]
            parts[k].location = V((-x - c[0], 0.2 * math.sin(math.pi * u) - c[1] * u, z - c[2])) * u / R.S if u else V()
        w = mix(1.7, view, out(t / 0.8, 3))  # visible width
        d = 9
        cam((0, -d, 0), (0, 0, 0), 36 * 0.5 / (w * 16 / 9 / 2 / d), roll=mix(-7, 0, out(t, 3)))
    up.reset = lambda: R.explode(root, 0)
    return 48, up


def board(root):
    """Low glide over the logic board to the memory, which lifts off the processor."""
    R.only(root, {'boardUpper', 'soc', 'ram', 'ufs', 'pmic', 'wifi', 'dac', 'secureChip', 'camFront', 'boardLower', 'interposer', 'brackets'})
    R.pose(root, (-90 + 28, 0, 0))
    bpy.context.view_layer.update()
    ram = parts_of(root)['ram']
    m = Matrix.Rotation(math.radians(-62), 4, 'X')
    c = m @ (centre(ram) * R.S)
    R.world(0.07, 0.02)
    R.light('top', (c.x - 0.6, c.y + 2.2, c.z + 2.0), (3.0, 0.9), 80, c)
    R.light('strip', (c.x - 2.2, c.y - 0.6, c.z + 1.2), (0.5, 2.8), 40, c)
    run = R.light('run', (0, 0, 0), (0.5, 0.5), 16, c, (0.75, 0.86, 1))

    def up(t, f):
        e = ease(t, -0.3, 0.85)
        k = ease(t, 0.50, 1.0)
        ram.location = (0, -13 * k, 15 * k)
        place(run, (c.x + mix(1.6, -0.9, e), c.y - 0.9, c.z + 1.2), c)
        q = c + V((mix(0.30, 0.02, e), mix(-0.10, 0.0, e), 0.02 * e))
        cam((q.x + mix(0.42, -0.10, e), q.y - mix(0.85, 0.80, e), q.z + mix(0.36, 0.62, e)), q, 92, 5, c)
    up.reset = lambda: setattr(ram, 'location', (0, 0, 0))
    return 72, up


def heat(root):
    """Heat leaves the processor and spreads through the vapour chamber."""
    R.only(root, {'vaporChamber', 'frame', 'midframe', 'soc'})
    R.pose(root, (0, 0, 180 - 24))
    bpy.context.view_layer.update()
    src = centre(parts_of(root)['soc'])
    R.world(0.012, 0.004)
    rimk = soft('l', (0.8, 5), 2.5); aim(rimk, (-2.8, 1.6, 0.2))
    rimr = soft('r', (0.8, 5), 2.5); aim(rimr, (2.8, 1.4, 0.2))
    R.only(root, {'vaporChamber', 'frame', 'midframe'})
    R.light('dim', (1.0, -3.5, 2.6), (1.2, 1.2), 9)
    ctl = []
    for mat in [m for m in bpy.data.materials if m.get('kind') in ('copper', 'copperStamped')]:
        s = R.Sh(mat)
        d = s.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'
        s.link(s.new('ShaderNodeNewGeometry').outputs['Position'], d.inputs[0])
        r = s.new('ShaderNodeMapRange'); r.inputs[1].default_value = 0
        s.link(d.outputs['Value'], r.inputs[0])
        cr = s.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
        el[0].position, el[0].color = 0, (1, 0.80, 0.42, 1)
        el[1].position, el[1].color = 1, (0.004, 0.004, 0.02, 1)
        for p, c in ((0.22, (1, 0.30, 0.03, 1)), (0.48, (0.62, 0.03, 0.08, 1)), (0.76, (0.10, 0.01, 0.16, 1))):
            el.new(p).color = c
        s.link(r.outputs[0], cr.inputs[0])
        v = s.new('ShaderNodeTexVoronoi', Scale=1 / 2.4, Randomness=0.0); v.voronoi_dimensions = '2D'
        s.link(s.coords(), v.inputs['Vector'])
        p = s.principled(R.lin('#2a1a12'), 1, 0.35, normal=s.bump(s.ramp(v.outputs['Distance'], 0, 1, 0.12, 0.24), 0.8, 0.002))
        s.link(cr.outputs[0], p.inputs['Emission Color'])
        ctl.append((d, r, p))

    def up(t, f):
        R.pose(root, (0, 0, 180 - mix(30, 14, t)))
        bpy.context.view_layer.update()
        hot = root.matrix_world @ src
        for d, r, p in ctl:
            d.inputs[1].default_value = hot
            r.inputs[2].default_value = mix(0.05, 0.62, ease(t, -0.05, 1.0))
            p.inputs['Emission Strength'].default_value = mix(0.55, 0.42, t)
        cam((0, -5.6, 0.75), (0, 0, 0.36), mix(150, 172, t))
    return 48, up


def power(root):
    """Battery with the charging coil sliding in front of it."""
    R.only(root, {'battery', 'wireless'})
    coil = parts_of(root)['wireless']
    R.world(0.07, 0.02)
    for n, x, k in (('l', -2.4, 5), ('r', 2.4, 6)):
        aim(soft(n, (0.8, 4.5), k), (x, 0.5, 0.3))
        R.light(n + 'd', (x, 0.4, 0.4), (0.5, 3.4), 40).visible_glossy = False
    s = soft('sweep', (1.6, 3), 1.6)
    R.light('key', (0.8, -3.4, 1.8), (1.0, 1.0), 26)
    R.light('top', (0, -0.8, 3.0), (2.4, 0.8), 40)

    def up(t, f):
        e = ease(t, 0.05, 1.05)
        R.pose(root, (0, 0, 180 + mix(-46, -20, ease(t, -0.2, 1.1))), (mix(0.0, 0.05, e), 0, 0.15))
        coil.location = (0, mix(230, 26, e), 0)
        aim(s, (mix(-2.4, 2.2, t), -2.8, 1.2))
        cam((0, -4.6, 0.45), (0, 0, 0.0), 122, 11, (0, -0.1, 0.05))
    up.reset = lambda: setattr(coil, 'location', (0, 0, 0))
    return 48, up


def jack(root):
    """Top edge: the headphone jack, centred in the band."""
    R.only(root, R.EXT)
    R.pose(root, (60, 0, -30))
    m = Matrix.Rotation(math.radians(-30), 4, 'Z') @ Matrix.Rotation(math.radians(60), 4, 'X')
    c = m @ (V((JACK_X, 0.85, 74)) * R.S)
    R.world(0.06, 0.02)
    R.light('top', (c.x - 0.2, c.y + 1.2, c.z + 2.8), (3.6, 0.9), 60, c)
    R.light('left', (c.x - 2.4, c.y - 1.2, c.z + 0.6), (0.4, 3.0), 30, c)
    R.light('front', (c.x + 0.4, c.y - 3.0, c.z + 1.4), (1.6, 0.4), 16, c)
    s = soft('sweep', (1.2, 2.2), 2.2)

    def up(t, f):
        e = ease(t, -0.3, 1.2)
        aim(s, (c.x + mix(-2.0, 1.8, t), c.y - 2.2, c.z + 0.4), c)
        cam((c.x + mix(0.55, -0.05, e), c.y - mix(1.5, 1.15, e), c.z + mix(0.75, 0.40, e)), c, 118, 6, c, roll=mix(10, 4, e))
    return 48, up


JACK_X = -14.0


def assemble(root):
    """Everything flies back in and closes into the phone."""
    import random
    R.only(root)
    rnd = random.Random(7)
    R.pose(root)
    R.explode(root, 0)
    bpy.context.view_layer.update()
    parts = parts_of(root)
    mid = {k: centre(p) for k, p in parts.items() if any(o.type == 'MESH' for o in p.children_recursive)}
    go = {}
    for k in mid:
        ex = parts[k].get('explode') or (0, 0, 0)
        out_y = -ex[2]
        go[k] = (V((rnd.uniform(-70, 70), out_y * 2.2 + rnd.uniform(-30, 30), rnd.uniform(-120, 120))), V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized(), rnd.uniform(-1.6, 1.6))
    order = sorted(mid, key=lambda k: abs(go[k][0].y))
    rank = {k: i / len(order) for i, k in enumerate(order)}
    rim(1.0)
    R.light('key', (1.6, -4.4, 2.8), (2.4, 2.4), 210)
    s = soft('sweep', (3.4, 5), 2.6)

    def up(t, f):
        for k, m in mid.items():
            u = ease(t, 0.30 * rank[k] - 0.12, 0.55 + 0.30 * rank[k])
            off, ax, an = go[k]
            parts[k].matrix_basis = Matrix.Translation(m + off * (1 - u)) @ Matrix.Rotation(an * (1 - u), 4, ax) @ Matrix.Translation(-m)
        R.pose(root, (mix(16, 0, ease(t)), 0, 180 - mix(120, 34, ease(t, -0.2, 1))))
        glow(s, root, (0, -5.4, 0.3), mix(-3.4, -0.2, ease(t, 0.5, 1.0)), 1.2)
        cam((0, -5.4, mix(0.9, 0.30, ease(t))), (0, 0, 0), mix(62, 100, ease(t, 0, 1)))
    up.reset = lambda: [setattr(p, 'matrix_basis', Matrix()) for p in parts.values()]
    return 72, up


def trio(root):
    """The three finishes together."""
    R.only(root, R.EXT)
    copies = []
    for f, x, y in (('burgundy', -0.36, 0.42), ('ivory', 0.34, 0.62)):
        k = R.copy_tree(root); k['copy'] = 1
        R.recolour(k, f)
        copies.append((k, x, y))
    rim(1.2)
    R.light('key', (1.4, -4.4, 2.6), (2.4, 2.4), 170).visible_glossy = False
    s = soft('sweep', (3.4, 5), 2.6)

    def up(t, f):
        e = out(t, 3)
        R.pose(root, (0, 0, 180 - mix(50, 26, e)), (0, -0.25, mix(-0.10, -0.02, e)))
        for i, (k, x, y) in enumerate(copies):
            R.pose(k, (0, 0, 180 - mix(60, 26, e)), (x * mix(0.2, 1, e), y, 0.10))
        glow(s, root, (0, -7.4, 0.25), mix(-3.2, -0.6, t), 1.5)
        cam((0, -7.4, 0.25), (0, 0, 0.03), mix(98, 105, t))
    return 72, up


def screen(root):
    """Front view with the display off; the edit puts the running interface on it. One frame."""
    R.only(root, R.EXT)
    keep, R.SCREEN = R.SCREEN, 0.0
    R.set_finish('midnight')
    R.SCREEN = keep
    rim(1.0)

    def up(t, f):
        R.pose(root)
        cam((0, -12, 0), (0, 0, 0), 36 * 0.5 / (1.80 / 2 / 12))  # 1.80 units tall
    return 2, up


SHOTS = {f.__name__: f for f in (edge, profile, reveal, finishes, lenses, modules, outside, inside, teardown, layout, board, heat, power, jack, assemble, trio, screen)}


def settings(samples, scale):
    sc = bpy.context.scene
    r, cy = sc.render, sc.cycles
    r.engine, r.fps = 'CYCLES', FPS
    cy.device, cy.samples, cy.use_adaptive_sampling, cy.adaptive_threshold, cy.adaptive_min_samples = 'CPU', samples, True, 0.06, 6
    cy.use_denoising, cy.denoiser, cy.denoising_prefilter = True, 'OPENIMAGEDENOISE', 'FAST'
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transparent_max_bounces, cy.transmission_bounces = 6, 2, 4, 20, 4
    cy.sample_clamp_indirect, cy.sample_clamp_direct = 4, 12
    cy.caustics_reflective = cy.caustics_refractive = cy.film_transparent_glass = False
    r.film_transparent, r.use_persistent_data = True, True
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(W * scale), int(H * scale), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.quality = 'WEBP', 'RGBA', 94
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - High Contrast', 0.8


def main():
    a = sys.argv[1:]
    opt = lambda k, d: float(a[a.index(k) + 1]) if k in a else d
    root = R.load(a[0])
    for name in a[2].split(','):
        R.set_finish('midnight')
        R.clean()
        R.explode(root, 0)
        R.pose(root)
        n, up = SHOTS[name](root)
        settings(int(opt('--samples', 20)), opt('--scale', 1))
        d = os.path.join(a[1], name)
        os.makedirs(d, exist_ok=True)
        t0, done = time.time(), 0
        for f in range(int(opt('--from', 0)), int(opt('--to', n)), int(opt('--step', 1))):
            path = os.path.join(d, f'{f:03d}.webp')
            if os.path.exists(path) and '--force' not in a:
                continue
            up(f / (n - 1), f)
            bpy.context.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            done += 1
        if hasattr(up, 'reset'):
            up.reset()
        print(f'SHOT {name}: {done} frames, {(time.time() - t0) / max(1, done):.1f} s each', flush=True)


if __name__ == '__main__':
    main()
