"""Procedural asset library for the 3D shots (Blender 4.5, Cycles)."""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix, Euler, Quaternion

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TEX = os.path.join(ROOT, "assets", "tex")

# ---------- palette (linear-ish values, scene referred) ----------
AMBER = (1.0, 0.42, 0.10)
ICE = (0.30, 0.68, 1.0)
HOT = (1.0, 0.16, 0.03)
RED = (1.0, 0.05, 0.03)
GREEN = (0.10, 1.0, 0.42)


# ---------- scene ----------
def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    d = dict(res=100, samples=64, frames=None, out=None, dev="gpu", step=1)
    i = 0
    while i < len(a):
        k = a[i].lstrip("-")
        d[k] = a[i + 1]
        i += 2
    d["res"] = int(d["res"]); d["samples"] = int(d["samples"]); d["step"] = int(d["step"])
    return d


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup(w, h, a, transparent=False, exposure=0.0, look="AgX - Medium High Contrast", bounces=6, motion_blur=True, shutter=0.5, glare=(1.2, 0.30, 0.55)):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = a["res"]
    s.render.fps = 30
    s.render.film_transparent = transparent
    c = s.cycles
    if a["dev"] == "gpu":
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "OPTIX"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "OPTIX"
        c.device = "GPU"
    else:
        c.device = "CPU"
        s.render.threads_mode = "FIXED"; s.render.threads = 14
    c.samples = a["samples"]
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.015
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    try:
        c.denoising_use_gpu = a["dev"] == "gpu"
    except Exception:
        pass
    c.max_bounces = bounces; c.diffuse_bounces = 2; c.glossy_bounces = 4
    c.transmission_bounces = 6; c.transparent_max_bounces = 24
    c.sample_clamp_indirect = 6.0
    c.blur_glossy = 0.5
    c.caustics_reflective = False; c.caustics_refractive = False
    s.render.use_persistent_data = True
    s.render.use_motion_blur = motion_blur
    s.render.motion_blur_shutter = shutter
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = look
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.render.image_settings.color_depth = "8"
    s.render.image_settings.compression = 15
    s.render.dither_intensity = 1.0
    if glare: add_glare(s, *glare)
    return s


def add_glare(s, threshold=1.2, strength=0.30, size=0.55):
    s.use_nodes = True; t = s.node_tree; t.nodes.clear()
    rl = t.nodes.new("CompositorNodeRLayers"); g = t.nodes.new("CompositorNodeGlare"); c = t.nodes.new("CompositorNodeComposite")
    g.glare_type = "BLOOM"; g.quality = "HIGH"
    for k, v in (("Threshold", threshold), ("Highlights Threshold", threshold), ("Strength", strength), ("Size", size), ("Smoothness", 0.2)):
        if k in g.inputs: g.inputs[k].default_value = v
    t.links.new(rl.outputs["Image"], g.inputs["Image"]); t.links.new(g.outputs["Image"], c.inputs["Image"])
    if s.render.film_transparent: t.links.new(rl.outputs["Alpha"], c.inputs["Alpha"]) if "Alpha" in c.inputs else None


def run(a, first, last, name):
    """render given frames (or full range) to work/renders/<name>/####.png"""
    s = bpy.context.scene
    out = a["out"] or os.path.join(ROOT, "work", "renders", name)
    os.makedirs(out, exist_ok=True)
    s.frame_start, s.frame_end = first, last
    if a["frames"]:
        fr = [int(x) for x in str(a["frames"]).split(",")]
    else:
        fr = list(range(first, last + 1, a["step"]))
    for f in fr:
        fp = os.path.join(out, f"{f:04d}.png")
        if not a["frames"] and os.path.exists(fp) and os.path.getsize(fp) > 0:
            continue
        s.frame_set(f)
        s.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        print("FRAME", name, f, flush=True)


# ---------- node helper ----------
class T:
    def __init__(self, tree):
        self.t = tree; self.n = tree.nodes; self.l = tree.links

    def new(self, typ, loc=None, **kw):
        n = self.n.new(typ)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.l.new(a, b)

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.n.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: self.l.new(v, n.inputs[i])
        return n.outputs[0]

    def ramp(self, fac, stops, interp="LINEAR"):
        n = self.n.new("ShaderNodeValToRGB"); cr = n.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        self.l.new(fac, n.inputs[0])
        return n.outputs[0]

    def mix(self, fac, a, b, blend="MIX"):
        n = self.n.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = blend; n.clamp_factor = True
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float)): sock.default_value = v
            elif isinstance(v, tuple): sock.default_value = (*v, 1) if len(v) == 3 else v
            else: self.l.new(v, sock)
        return n.outputs[2]

    def smooth(self, x, a, b):
        n = self.n.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"
        self.l.new(x, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b
        n.inputs[3].default_value = 0; n.inputs[4].default_value = 1
        return n.outputs[0]


_M = {}


def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m


def pbr(name, color=(0.5, 0.5, 0.5), metallic=0.0, rough=0.5, coat=0.0, coat_rough=0.05, emit=None, emit_s=0.0, aniso=0.0, bump=None, spec=0.5, rough_noise=0.0):
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    b.inputs["Anisotropic"].default_value = aniso
    b.inputs["Specular IOR Level"].default_value = spec
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_s
    if rough_noise:
        tc = t.new("ShaderNodeTexCoord"); nz = t.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 6; nz.inputs["Detail"].default_value = 6
        t.link(tc.outputs["Object"], nz.inputs["Vector"])
        r = t.math("ADD", rough, t.math("MULTIPLY", t.math("SUBTRACT", nz.outputs[0], 0.5), rough_noise))
        t.link(r, b.inputs["Roughness"])
    if bump:
        scale, strength, detail = bump
        tc = t.new("ShaderNodeTexCoord"); nz = t.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = detail
        t.link(tc.outputs["Object"], nz.inputs["Vector"])
        bp = t.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = strength; bp.inputs["Distance"].default_value = 0.02
        t.link(nz.outputs[0], bp.inputs["Height"]); t.link(bp.outputs[0], b.inputs["Normal"])
    _M[name] = m
    return m


def emission(name, color, strength):
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); t.n.clear()
    e = t.new("ShaderNodeEmission"); e.inputs[0].default_value = (*color, 1); e.inputs[1].default_value = strength
    o = t.new("ShaderNodeOutputMaterial"); t.link(e.outputs[0], o.inputs[0])
    _M[name] = m
    return m


def obj_emission(name, base=(0.02, 0.02, 0.025), gain=1.0, rough=0.25, metallic=0.6):
    """surface that glows with Object.color (rgb) * alpha * gain -> animate obj.color"""
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*base, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metallic
    oi = t.new("ShaderNodeObjectInfo")
    t.link(oi.outputs["Color"], b.inputs["Emission Color"])
    t.link(t.math("MULTIPLY", oi.outputs["Alpha"], gain), b.inputs["Emission Strength"])
    _M[name] = m
    return m


# ---------- geometry ----------
def link(o, parent=None, col=None):
    (col or bpy.context.scene.collection).objects.link(o)
    if parent: o.parent = parent
    return o


def empty(name="E", parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); o.location = loc
    return link(o, parent)


def smooth_all(me):
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update()


_BOX = {}


def box(name, size, loc=(0, 0, 0), m=None, bevel=0.0, seg=2, parent=None, rot=None, shared=True):
    key = (tuple(round(x, 5) for x in size), bevel, seg, m.name if m else None)
    me = _BOX.get(key) if shared else None
    try:
        if me: me.name
    except ReferenceError:
        me = None
    if not me:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.49), segments=seg, profile=0.5, affect="EDGES")
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        if m: me.materials.append(m)
        if bevel > 0: _face_weighted(me)
        _BOX[key] = me
    o = bpy.data.objects.new(name, me); o.location = loc
    if rot: o.rotation_euler = rot
    return link(o, parent)


def _face_weighted(me):
    """smooth shading with area weighted normals so flat faces stay flat after bevel"""
    smooth_all(me)
    import numpy as np
    nv = len(me.vertices); acc = [[0.0, 0.0, 0.0] for _ in range(nv)]
    for p in me.polygons:
        n = p.normal * p.area
        for v in p.vertices:
            acc[v][0] += n.x; acc[v][1] += n.y; acc[v][2] += n.z
    normals = [Vector(a).normalized() for a in acc]
    me.normals_split_custom_set_from_vertices(normals)


def rrect_pts(w, h, r, seg=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def prism(name, w, h, r, d, loc=(0, 0, 0), m=None, bevel=0.0, seg=10, parent=None, plane="XZ", rot=None):
    """rounded rectangle (w x h) extruded by d. plane XZ -> depth along Y ; XY -> depth along Z"""
    pts = rrect_pts(w, h, r, seg); n = len(pts); bm = bmesh.new()
    layers = []
    ins = [(-d / 2, bevel), (-d / 2 + bevel, 0), (d / 2 - bevel, 0), (d / 2, bevel)] if bevel > 0 else [(-d / 2, 0), (d / 2, 0)]
    for (z, off) in ins:
        ring = []
        for (x, y) in (rrect_pts(w - 2 * off, h - 2 * off, max(r - off, 0.001), seg)):
            ring.append(bm.verts.new((x, z, y) if plane == "XZ" else (x, y, z)))
        layers.append(ring)
    for a, b in zip(layers, layers[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(layers[0]); bm.faces.new(layers[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if m: me.materials.append(m)
    _face_weighted(me)
    o = bpy.data.objects.new(name, me); o.location = loc
    if rot: o.rotation_euler = rot
    return link(o, parent)


def cyl(name, r, d, loc=(0, 0, 0), m=None, seg=48, parent=None, rot=None, bevel=0.0, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d)
    if bevel > 0:
        es = [e for e in bm.edges if abs(e.calc_face_angle(0)) > 0.9]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=2, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if m: me.materials.append(m)
    _face_weighted(me)
    o = bpy.data.objects.new(name, me); o.location = loc
    if rot: o.rotation_euler = rot
    return link(o, parent)


def tube(name, pts, r, m=None, parent=None, cyclic=False, res=8, smooth=True):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = res
    sp = cu.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp.points.add(len(pts) - 1)
        for bp, p in zip(sp.points, pts): bp.co = (*p, 1)
    sp.use_cyclic_u = cyclic
    if m: cu.materials.append(m)
    o = bpy.data.objects.new(name, cu)
    return link(o, parent)


def ring(name, R, r, m, seg=256, parent=None):
    pts = [(R * math.cos(2 * math.pi * i / seg), R * math.sin(2 * math.pi * i / seg), 0) for i in range(seg)]
    return tube(name, pts, r, m, parent, cyclic=True, smooth=False)


# ---------- materials used by several shots ----------
def M_alu(): return pbr("alu", (0.50, 0.52, 0.55), 1.0, 0.34, aniso=0.35, rough_noise=0.10)
def M_alu_dark(): return pbr("alu_dark", (0.085, 0.090, 0.100), 1.0, 0.36, aniso=0.3, rough_noise=0.12)
def M_black(): return pbr("black", (0.012, 0.012, 0.014), 0.0, 0.42)
def M_port(): return pbr("port", (0.002, 0.002, 0.003), 0.0, 0.25)
def M_white(): return pbr("white_panel", (0.78, 0.79, 0.80), 0.0, 0.55, rough_noise=0.1)
def M_foil(): return pbr("mli_foil", (1.0, 0.62, 0.22), 1.0, 0.24, bump=(9.0, 0.9, 8.0))
def M_steel(): return pbr("steel", (0.62, 0.63, 0.65), 1.0, 0.22)


def M_solar(cols=6, rows=12):
    name = f"solar_{cols}_{rows}"
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    uv = t.new("ShaderNodeTexCoord"); sx = t.new("ShaderNodeSeparateXYZ"); t.link(uv.outputs["UV"], sx.inputs[0])
    u = t.math("MULTIPLY", sx.outputs[0], cols); v = t.math("MULTIPLY", sx.outputs[1], rows)
    fu = t.math("FRACT", u); fv = t.math("FRACT", v)
    def line(f, w):  # 1 on cell border
        return t.math("GREATER_THAN", t.math("ABSOLUTE", t.math("SUBTRACT", f, 0.5)), 0.5 - w)
    border = t.math("MAXIMUM", line(fu, 0.018), line(fv, 0.030))
    fine = line(t.math("FRACT", t.math("MULTIPLY", fv, 9.0)), 0.05)
    bus = line(t.math("FRACT", t.math("ADD", t.math("MULTIPLY", fu, 2.0), 0.5)), 0.02)
    cell = t.new("ShaderNodeCombineXYZ"); t.link(t.math("FLOOR", u), cell.inputs[0]); t.link(t.math("FLOOR", v), cell.inputs[1])
    wn = t.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "3D"; t.link(cell.outputs[0], wn.inputs["Vector"])
    base = t.mix(wn.outputs["Value"], (0.006, 0.013, 0.045), (0.014, 0.030, 0.095))
    c = t.mix(t.math("MULTIPLY", fine, 0.16), base, (0.30, 0.33, 0.40))
    c = t.mix(t.math("MULTIPLY", bus, 0.55), c, (0.55, 0.56, 0.60))
    c = t.mix(t.math("MULTIPLY", border, 0.95), c, (0.62, 0.60, 0.56))
    t.link(c, b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.35; b.inputs["Roughness"].default_value = 0.30
    b.inputs["Coat Weight"].default_value = 1.0; b.inputs["Coat Roughness"].default_value = 0.06
    # tiny per-cell tilt for broken reflections
    nm = t.new("ShaderNodeBump"); nm.inputs["Strength"].default_value = 0.05; t.link(wn.outputs["Value"], nm.inputs["Height"])
    _M[name] = m
    return m


def plane_uv(name, w, h, loc=(0, 0, 0), m=None, parent=None, thick=0.03, back=None, edge=None):
    """panel in XY with UV 0..1 on the front (+Z) side"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("UV")
    def quad(co, uv, mi):
        f = bm.faces.new([bm.verts.new(c) for c in co]); f.material_index = mi
        for lp, q in zip(f.loops, uv): lp[uvl].uv = q
    x, y, z = w / 2, h / 2, thick / 2
    U = [(0, 0), (1, 0), (1, 1), (0, 1)]
    quad([(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], U, 0)
    quad([(-x, y, -z), (x, y, -z), (x, -y, -z), (-x, -y, -z)], U, 1)
    quad([(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)], U, 2)
    quad([(x, -y, -z), (x, y, -z), (x, y, z), (x, -y, z)], U, 2)
    quad([(x, y, -z), (-x, y, -z), (-x, y, z), (x, y, z)], U, 2)
    quad([(-x, y, -z), (-x, -y, -z), (-x, -y, z), (-x, y, z)], U, 2)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for mm in (m, back or m, edge or m): me.materials.append(mm)
    o = bpy.data.objects.new(name, me); o.location = loc
    return link(o, parent)


# ---------- server (own model, proportions follow the public description: 14 front slots, rounded chassis) ----------
def make_server(parent=None, led=1.0, seed=3, rear=True):
    rnd = random.Random(seed)
    g = empty("server", parent)
    W, H, D = 2.0, 0.98, 2.0
    prism("srv_body", W, H, 0.115, D, (0, 0.02, 0), M_alu_dark(), bevel=0.014, parent=g)
    # bright front bezel
    prism("srv_bezel", W, H, 0.115, 0.05, (0, -D / 2 - 0.005, 0), M_alu(), bevel=0.012, parent=g)
    n = 14; sh = (H - 0.12) / n; sw = 1.60
    box("srv_recess", (sw + 0.03, 0.02, H - 0.10), (0, -D / 2 - 0.0265, 0), M_port(), parent=g)
    slot_m = pbr("slot_alu", (0.30, 0.31, 0.335), 1.0, 0.38, aniso=0.3, rough_noise=0.10)
    sw_m = pbr("slot_alu2", (0.22, 0.23, 0.25), 1.0, 0.42, aniso=0.3)
    for i in range(n):
        z = (H - 0.12) / 2 - sh * (i + 0.5); comp = not (5 <= i <= 8)
        y = -D / 2 - 0.035
        box("slot", (sw, 0.03, sh - 0.007), (0, y, z), slot_m if comp else sw_m, bevel=0.004, parent=g)
        yf = y - 0.0155
        if comp:
            for k in range(5): box("port", (0.052, 0.004, 0.022), (-0.18 + k * 0.135, yf, z), M_port(), parent=g)
            box("rj", (0.030, 0.004, 0.024), (-0.42, yf, z), M_port(), parent=g)
        else:
            for k in range(4): box("rj", (0.034, 0.004, 0.026), (-0.58 + k * 0.055, yf, z), M_port(), parent=g)
        for k in range(3):
            c = ICE if rnd.random() < 0.72 else AMBER
            d = box("led", (0.0085, 0.005, 0.0085), (-0.335 + k * 0.024, yf, z), emission("led_%s" % ("i" if c is ICE else "a"), c, 9 * led), parent=g)
        box("latch", (0.055, 0.010, 0.012), (0.70, yf - 0.002, z), M_black(), bevel=0.002, parent=g)
    for sx in (-1, 1):
        for k in range(5):
            box("screw", (0.02, 0.02, 0.006), (sx * (W / 2 - 0.30), -0.7 + k * 0.36, H / 2 + 0.001), M_steel(), parent=g)
    for (x, y) in ((-0.42, -0.25), (0.42, 0.30)):
        box("groove", (0.62, 0.018, 0.004), (x, y, H / 2 + 0.0005), M_port(), parent=g)
        box("groove", (0.62, 0.018, 0.004), (x, y + 0.055, H / 2 + 0.0005), M_port(), parent=g)
    if rear:
        for z in (-0.2, 0.2):
            cyl("coolant", 0.085, 0.34, (0.55, D / 2 + 0.17, z), M_alu_dark(), rot=(math.pi / 2, 0, 0), bevel=0.012, parent=g)
            cyl("coolant2", 0.11, 0.09, (0.55, D / 2 + 0.33, z), M_black(), rot=(math.pi / 2, 0, 0), bevel=0.012, parent=g, seg=8)
    return g


# ---------- GPU package ----------
def M_die(name="die", gain=1.0):
    """silicon die: functional block pattern + object colour glow"""
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    tc = t.new("ShaderNodeTexCoord"); mp = t.new("ShaderNodeMapping"); t.link(tc.outputs["Generated"], mp.inputs[0])
    br = t.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 9; br.inputs["Mortar Size"].default_value = 0.012
    br.inputs["Color1"].default_value = (0.20, 0.20, 0.24, 1); br.inputs["Color2"].default_value = (0.42, 0.40, 0.46, 1); br.inputs["Mortar"].default_value = (0.03, 0.03, 0.05, 1)
    br.offset = 0.0; t.link(mp.outputs[0], br.inputs["Vector"])
    lw = t.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = 0.35
    hue = t.ramp(lw.outputs["Facing"], [(0.0, (0.35, 0.42, 0.75)), (0.35, (0.55, 0.45, 0.72)), (0.65, (0.85, 0.60, 0.42)), (1.0, (0.45, 0.75, 0.70))])
    c = t.mix(0.85, br.outputs["Color"], hue, "MULTIPLY")
    t.link(c, b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.9; b.inputs["Roughness"].default_value = 0.20; b.inputs["Coat Weight"].default_value = 0.6
    oi = t.new("ShaderNodeObjectInfo")
    e = t.mix(1.0, oi.outputs["Color"], t.ramp(br.outputs["Fac"], [(0, (1, 1, 1)), (1, (0.25, 0.25, 0.25))]), "MULTIPLY")
    t.link(e, b.inputs["Emission Color"]); t.link(t.math("MULTIPLY", oi.outputs["Alpha"], gain), b.inputs["Emission Strength"])
    _M[name] = m
    return m


def M_pcb():
    if "pcb" in _M and _M["pcb"].name in bpy.data.materials: return _M["pcb"]
    m = mat("pcb"); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    tc = t.new("ShaderNodeTexCoord")
    vo = t.new("ShaderNodeTexVoronoi"); vo.distance = "CHEBYCHEV"; vo.feature = "DISTANCE_TO_EDGE" if False else "F1"; vo.inputs["Scale"].default_value = 26
    t.link(tc.outputs["Object"], vo.inputs["Vector"])
    ln = t.math("LESS_THAN", t.math("ABSOLUTE", t.math("SUBTRACT", t.math("FRACT", t.math("MULTIPLY", vo.outputs["Distance"], 5.0)), 0.5)), 0.07)
    c = t.mix(t.math("MULTIPLY", ln, 0.55), (0.006, 0.012, 0.012), (0.05, 0.075, 0.07))
    t.link(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.42; b.inputs["Coat Weight"].default_value = 0.35
    _M["pcb"] = m
    return m


def make_blade(parent=None, w=1.80, d=1.02, simple=False):
    """one compute blade carrying 4 GPU packages (and 2 CPUs). returns (group, [die objects])"""
    g = empty("blade", parent); dies = []
    prism("tray", w, d, 0.03, 0.028, (0, 0, 0), M_alu_dark(), bevel=0.005, parent=g, plane="XY", seg=4)
    box("lip_f", (w, 0.018, 0.075), (0, -d / 2 + 0.009, 0.026), M_alu(), bevel=0.004, parent=g)
    for sx in (-1, 1): box("lip_s", (0.014, d, 0.060), (sx * (w / 2 - 0.007), 0, 0.022), M_alu_dark(), bevel=0.003, parent=g)
    box("pcb", (w - 0.06, d - 0.08, 0.010), (0, 0.01, 0.020), M_pcb(), parent=g)
    for k in range(4):
        x = (k - 1.5) * 0.415
        box("sub", (0.335, 0.335, 0.012), (x, -0.17, 0.031), pbr("substrate", (0.010, 0.022, 0.018), 0.0, 0.35, coat=0.4), bevel=0.003, parent=g)
        box("frame", (0.300, 0.300, 0.012), (x, -0.17, 0.041), M_steel(), bevel=0.004, parent=g)
        o = box("die", (0.215, 0.215, 0.010), (x, -0.17, 0.0505), M_die(), bevel=0.002, parent=g); o.color = (*ICE, 0.0); dies.append(o)
    if not simple:
        for k in range(2):
            x = (k - 0.5) * 0.83
            box("cpu", (0.24, 0.20, 0.020), (x, 0.21, 0.035), M_steel(), bevel=0.004, parent=g)
        for k in range(12):
            box("cap", (0.030, 0.052, 0.030), (-0.78 + k * 0.1418, 0.40, 0.038), M_black(), bevel=0.003, parent=g)
        for k in range(5):
            box("vrm", (0.05, 0.05, 0.028), (-0.83 + k * 0.415, 0.06, 0.036), pbr("vrm", (0.05, 0.05, 0.055), 0.6, 0.4), bevel=0.004, parent=g)
    return g, dies


# ---------- satellite ----------
def pose_accordion(panels, phi, start, w, gap, axis="x", side=1):
    """fold panels like an accordion. phi=0 flat, pi/2 fully stowed"""
    c, sn = math.cos(phi), math.sin(phi); p = start; up = 0.0
    for i, o in enumerate(panels):
        sg = 1 if i % 2 == 0 else -1
        mid = p + c * w / 2; z = up + sg * sn * w / 2
        if axis == "x":
            o.location = (side * mid, 0, z); o.rotation_euler = (0, -sg * phi * side, 0)
        else:
            o.location = (0, mid, z); o.rotation_euler = (sg * phi, 0, 0)
        p += c * w + gap * max(c, 0.25); up += sg * sn * w


def make_wing(parent, side=1, n=4, pw=1.55, ph=3.3, gap=0.07, tilt=0.0):
    g = empty("wing", parent); g["pw"] = pw; g["gap"] = gap; g["side"] = side
    g.rotation_euler = (tilt, 0, 0)
    tube("boom", [(0, 0, 0), (side * 0.75, 0, 0)], 0.035, M_steel(), g, smooth=False)
    x0 = side * 0.75
    for s in (-1, 1): tube("yoke", [(x0 - side * 0.05, 0, 0), (x0 + side * 0.42, s * ph * 0.36, 0)], 0.022, M_steel(), g, smooth=False)
    back = pbr("solar_back", (0.35, 0.33, 0.30), 0.1, 0.55)
    edge = M_alu()
    ps = []
    for i in range(n):
        h = empty("ph%d" % i, g)
        plane_uv("panel", pw, ph, (0, 0, 0), M_solar(6, 14), h, 0.035, back, edge)
        for y in (-ph * 0.3, ph * 0.3): box("hinge", (0.10, 0.10, 0.05), (-side * (pw / 2 + gap / 2), y, 0), M_steel(), parent=h)
        ps.append(h)
    g["start"] = 0.75 + 0.44
    pose_accordion(ps, 0.0, g["start"], pw, gap, "x", side)
    return g, ps


def M_radiator(name="radiator"):
    """white radiator with heat driven by object colour alpha; hot at v=0 cooling outwards. uv.y = distance from server"""
    if name in _M and _M[name].name in bpy.data.materials: return _M[name]
    m = mat(name); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    uv = t.new("ShaderNodeTexCoord"); sx = t.new("ShaderNodeSeparateXYZ"); t.link(uv.outputs["UV"], sx.inputs[0])
    ribs = t.math("FRACT", t.math("MULTIPLY", sx.outputs[0], 14.0))
    rib = t.math("LESS_THAN", t.math("ABSOLUTE", t.math("SUBTRACT", ribs, 0.5)), 0.12)
    seams = t.math("LESS_THAN", t.math("ABSOLUTE", t.math("SUBTRACT", t.math("FRACT", t.math("MULTIPLY", sx.outputs[1], 9.0)), 0.5)), 0.02)
    tcc = t.new("ShaderNodeCombineXYZ"); t.link(t.math("FLOOR", t.math("MULTIPLY", sx.outputs[0], 14.0)), tcc.inputs[0]); t.link(t.math("FLOOR", t.math("ADD", t.math("MULTIPLY", sx.outputs[1], 9.0), 0.5)), tcc.inputs[1])
    wn = t.new("ShaderNodeTexWhiteNoise"); t.link(tcc.outputs[0], wn.inputs["Vector"])
    base = t.mix(wn.outputs["Value"], (0.50, 0.51, 0.53), (0.60, 0.61, 0.63))
    base = t.mix(t.math("MULTIPLY", rib, 0.65), base, (0.26, 0.27, 0.29))
    base = t.mix(t.math("MULTIPLY", seams, 0.55), base, (0.20, 0.21, 0.23))
    t.link(base, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.42; b.inputs["Metallic"].default_value = 0.25
    bpn = t.new("ShaderNodeBump"); bpn.inputs["Strength"].default_value = 0.35; bpn.inputs["Distance"].default_value = 0.02; t.link(rib, bpn.inputs["Height"]); t.link(bpn.outputs[0], b.inputs["Normal"])
    oi = t.new("ShaderNodeObjectInfo")
    # front travels outwards with alpha (0..1.6)
    front = t.math("SUBTRACT", oi.outputs["Alpha"], sx.outputs[1])
    reach = t.smooth(front, 0.0, 0.30)
    fall = t.math("POWER", t.math("SUBTRACT", 1.0, t.math("MULTIPLY", sx.outputs[1], 0.62)), 2.2)
    heat = t.math("MULTIPLY", reach, fall)
    heat2 = t.math("MULTIPLY", heat, t.math("ADD", 0.45, t.math("MULTIPLY", rib, 1.1)))
    col = t.ramp(heat, [(0.0, (0.25, 0.01, 0.0)), (0.35, (0.9, 0.06, 0.01)), (0.7, (1.0, 0.25, 0.04)), (1.0, (1.0, 0.55, 0.18))])
    t.link(col, b.inputs["Emission Color"]); t.link(t.math("MULTIPLY", heat2, 2.6), b.inputs["Emission Strength"])
    _M[name] = m
    return m


def make_radiator(parent, n=3, w=2.3, h=1.25, gap=0.05, m=None):
    """deployable radiator growing along +Y from the origin, panels in XY"""
    g = empty("radiator", parent); out = []
    m = m or M_radiator()
    total = n * h + (n - 1) * gap
    hs = []
    for i in range(n):
        hh = empty("rh%d" % i, g); hs.append(hh)
        o = plane_uv("rad", w, h, (0, 0, 0), m, hh, 0.045, m, M_alu())
        # remap uv.y to run over all panels
        uvl = o.data.uv_layers[0].data
        for lp in uvl:
            lp.uv = (lp.uv[0], (i * (h + gap) + lp.uv[1] * h) / total)
        o.color = (1, 1, 1, 0.0); out.append(o)
        for x in (-w * 0.33, w * 0.33): cyl("hng", 0.03, 0.16, (x, -h / 2 - gap / 2, 0), M_steel(), rot=(0, math.pi / 2, 0), parent=hh, seg=16)
        for x in (-w / 2, w / 2): box("rframe", (0.035, h, 0.075), (x, 0, 0), M_alu(), parent=hh)
    pose_accordion(hs, 0.0, 0.35, h, gap, "y")
    for x in (-w * 0.3, w * 0.3):
        tube("pipe", [(x, 0, 0), (x, 0.38, 0)], 0.035, M_steel(), g, smooth=False)
    return g, out, hs


def make_satellite(parent=None, wings=4, radiators=True, led=1.0):
    g = empty("sat", parent)
    srv = make_server(g, led=led)
    # bus behind the server
    prism("bus", 1.55, 0.86, 0.06, 1.0, (0, 1.62, 0), M_foil(), bevel=0.02, parent=g)
    prism("busplate", 1.65, 0.95, 0.06, 0.06, (0, 2.14, 0), M_alu(), bevel=0.01, parent=g)
    cyl("thr", 0.16, 0.26, (0, 2.30, 0), M_steel(), rot=(math.pi / 2, 0, 0), parent=g, r2=0.09)
    wl = empty("wl", g, (-0.78, 1.62, 0)); wr = empty("wr", g, (0.78, 1.62, 0))
    w1, ps1 = make_wing(wl, -1, wings); w2, ps2 = make_wing(wr, 1, wings)
    rads = []; rh = []
    if radiators:
        up = empty("rad_up", g, (0, 1.62, 0.43)); up.rotation_euler = (math.pi / 2, 0, 0)
        r1, p1, h1 = make_radiator(up); rads += p1; rh.append(h1)
        dn = empty("rad_dn", g, (0, 1.62, -0.43)); dn.rotation_euler = (-math.pi / 2, 0, 0)
        r2, p2, h2 = make_radiator(dn); rads += p2; rh.append(h2)
    # antenna
    ant = empty("ant", g, (0.62, 1.95, 0.52))
    cyl("dish", 0.20, 0.07, (0, 0, 0.10), M_white(), r2=0.05, rot=(math.pi, 0, 0), parent=ant)
    cyl("mast", 0.015, 0.16, (0, 0, 0.0), M_steel(), parent=ant, seg=12)
    def deploy(wing_phi, rad_phi):
        pose_accordion(ps1, wing_phi, w1["start"], 1.55, 0.07, "x", -1); pose_accordion(ps2, wing_phi, w2["start"], 1.55, 0.07, "x", 1)
        for h in rh: pose_accordion(h, rad_phi, 0.35, 1.25, 0.05, "y")
    joints = ps1 + ps2 + [x for h in rh for x in h]
    return dict(root=g, server=srv, wings=(w1, w2), rads=rads, deploy=deploy, joints=joints, tilt=(wl, wr))


# ---------- earth ----------
def make_earth(R=100.0, loc=(0, 0, 0), sun=(1, 0, 0), rot=(0, 0, 0), hi=False, clouds=True, night=6.0, atmo=1.0, parent=None, cloud_shadow=True, seg=256, sea_spec=0.5, cloud_gain=1.0, dusk=((0.55, 0.16, 0.05), (0.95, 0.42, 0.18))):
    """sun: direction (world) pointing TOWARDS the sun"""
    sun = Vector(sun).normalized()
    g = empty("earth", parent, loc)
    spin = empty("earth_spin", g); spin.rotation_euler = rot
    q = "16k" if hi else "8k"

    def sphere(name, rad, m, s=seg):
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new("UV")
        rows, cols = s // 2, s; V = []
        for j in range(rows + 1):
            th = math.pi * j / rows
            V.append([bm.verts.new((rad * math.sin(th) * math.cos(2 * math.pi * i / cols), rad * math.sin(th) * math.sin(2 * math.pi * i / cols), rad * math.cos(th))) for i in range(cols)])
        for j in range(rows):
            for i in range(cols):
                i2 = (i + 1) % cols
                vs = [V[j][i], V[j + 1][i], V[j + 1][i2], V[j][i2]]
                uvs = [(i / cols, 1 - j / rows), (i / cols, 1 - (j + 1) / rows), ((i + 1) / cols, 1 - (j + 1) / rows), ((i + 1) / cols, 1 - j / rows)]
                f = bm.faces.new(vs); f.smooth = True
                for lp, uv in zip(f.loops, uvs): lp[uvl].uv = uv
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
        o = bpy.data.objects.new(name, me); return link(o, spin)

    def img(t, f, noncolor=False):
        n = t.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(os.path.join(TEX, f), check_existing=True)
        n.interpolation = "Cubic"; n.extension = "REPEAT"
        if noncolor: n.image.colorspace_settings.name = "Non-Color"
        return n

    def day_factor(t, a=-0.10, b=0.22):
        geo = t.new("ShaderNodeNewGeometry"); vt = t.new("ShaderNodeVectorMath"); vt.operation = "DOT_PRODUCT"
        t.link(geo.outputs["Normal"], vt.inputs[0]); vt.inputs[1].default_value = sun
        return vt.outputs["Value"], t.smooth(vt.outputs["Value"], a, b)

    # surface
    m = mat("earth_surface"); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
    d = img(t, f"day_{q}.jpg"); oc = img(t, "ocean_8k.png", True); ni = img(t, "night_8k.png", True)
    hsv = t.new("ShaderNodeHueSaturation"); hsv.inputs["Saturation"].default_value = 1.12; hsv.inputs["Value"].default_value = 1.25; t.link(d.outputs[0], hsv.inputs["Color"])
    col = t.mix(oc.outputs[0], hsv.outputs[0], t.mix(0.55, hsv.outputs[0], (0.012, 0.045, 0.115)))
    t.link(col, b.inputs["Base Color"])
    t.link(t.math("SUBTRACT", 0.85, t.math("MULTIPLY", oc.outputs[0], 0.47)), b.inputs["Roughness"])
    t.link(t.math("MULTIPLY", oc.outputs[0], sea_spec), b.inputs["Specular IOR Level"])
    raw, df = day_factor(t)
    nl = t.math("MULTIPLY", t.math("MULTIPLY", ni.outputs[0], t.math("SUBTRACT", 1.0, df)), night)
    b.inputs["Emission Color"].default_value = (1.0, 0.62, 0.28, 1); t.link(nl, b.inputs["Emission Strength"])
    sphere("earth_s", R, m)
    # clouds
    if clouds:
        m = mat("earth_clouds"); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
        cl = img(t, f"clouds_{q}.png", True)
        b.inputs["Base Color"].default_value = (0.92, 0.94, 0.97, 1); b.inputs["Roughness"].default_value = 1.0; b.inputs["Specular IOR Level"].default_value = 0.0
        t.link(t.math("MULTIPLY", cl.outputs[0], cloud_gain), b.inputs["Alpha"])
        bp = t.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = R * 0.004; t.link(cl.outputs[0], bp.inputs["Height"]); t.link(bp.outputs[0], b.inputs["Normal"])
        o = sphere("earth_c", R * 1.0028, m); o.visible_shadow = cloud_shadow
    # atmosphere: analytic limb glow using the impact parameter of the view ray
    Ra = 1.045
    m = mat("earth_atmo"); t = T(m.node_tree); t.n.clear()
    geo = t.new("ShaderNodeNewGeometry"); dv = t.new("ShaderNodeVectorMath"); dv.operation = "DOT_PRODUCT"
    t.link(geo.outputs["Normal"], dv.inputs[0]); t.link(geo.outputs["Incoming"], dv.inputs[1])
    cosv = t.math("ABSOLUTE", dv.outputs["Value"]); sinv = t.math("SQRT", t.math("SUBTRACT", 1.0, t.math("MULTIPLY", cosv, cosv)))
    bimp = t.math("MULTIPLY", sinv, Ra)                       # closest distance to centre / R
    h = t.math("MAXIMUM", t.math("SUBTRACT", bimp, 1.0), 0.0)
    outer = t.math("EXPONENT", t.math("MULTIPLY", h, -105.0))
    outer = t.math("MULTIPLY", outer, t.smooth(t.math("SUBTRACT", Ra, bimp), 0.0, 0.012))
    inner = t.math("POWER", t.math("MINIMUM", bimp, 1.0), 26.0)
    ins = t.math("GREATER_THAN", bimp, 1.0)
    prof = t.math("ADD", t.math("MULTIPLY", ins, outer), t.math("MULTIPLY", t.math("SUBTRACT", 1.0, ins), t.math("MULTIPLY", inner, 0.92)))
    sd = t.new("ShaderNodeVectorMath"); sd.operation = "DOT_PRODUCT"; t.link(geo.outputs["Normal"], sd.inputs[0]); sd.inputs[1].default_value = sun
    lit = t.smooth(sd.outputs["Value"], -0.22, 0.42)
    tint = t.ramp(t.math("ADD", t.math("MULTIPLY", sd.outputs["Value"], 0.5), 0.5), [(0.0, (0.02, 0.04, 0.10)), (0.42, dusk[0]), (0.50, dusk[1]), (0.60, (0.28, 0.50, 0.95)), (1.0, (0.16, 0.42, 1.0))])
    e = t.new("ShaderNodeEmission"); t.link(tint, e.inputs[0]); t.link(t.math("MULTIPLY", t.math("MULTIPLY", prof, lit), 2.1 * atmo), e.inputs[1])
    tr = t.new("ShaderNodeBsdfTransparent"); ad = t.new("ShaderNodeAddShader"); t.link(e.outputs[0], ad.inputs[0]); t.link(tr.outputs[0], ad.inputs[1])
    # only front faces emit, so the ray collects it once
    mx = t.new("ShaderNodeMixShader"); t.link(geo.outputs["Backfacing"], mx.inputs[0]); t.link(ad.outputs[0], mx.inputs[1]); t.link(tr.outputs[0], mx.inputs[2])
    out = t.new("ShaderNodeOutputMaterial"); t.link(mx.outputs[0], out.inputs[0])
    o = sphere("earth_a", R * Ra, m); o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False
    return dict(root=g, spin=spin)


def add_sun(direction, strength=4.0, color=(1.0, 0.965, 0.92), angle=0.0093):
    """direction points towards the sun"""
    l = bpy.data.lights.new("sun", "SUN"); l.energy = strength; l.color = color; l.angle = angle
    o = bpy.data.objects.new("sun", l); link(o)
    o.rotation_euler = Vector(direction).normalized().to_track_quat("Z", "Y").to_euler()
    return o


def add_area(loc, target, size, power, color=(1, 1, 1), size_y=None, cam_vis=False, spread=180):
    l = bpy.data.lights.new("area", "AREA"); l.energy = power; l.color = color; l.size = size
    if size_y: l.shape = "RECTANGLE"; l.size_y = size_y
    l.spread = math.radians(spread)
    o = bpy.data.objects.new("area", l); o.location = loc; link(o)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = cam_vis
    return o


def world_stars(strength=0.6, rot=(0, 0, 0), bg=(0, 0, 0)):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; t = T(w.node_tree); t.n.clear()
    tc = t.new("ShaderNodeTexCoord"); mp = t.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = rot; t.link(tc.outputs["Generated"], mp.inputs[0])
    e = t.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(os.path.join(TEX, "starmap_8k.exr"), check_existing=True); t.link(mp.outputs[0], e.inputs[0])
    lp = t.new("ShaderNodeLightPath")
    b = t.new("ShaderNodeBackground"); t.link(e.outputs[0], b.inputs[0]); t.link(t.math("MULTIPLY", lp.outputs["Is Camera Ray"], strength), b.inputs[1])
    o = t.new("ShaderNodeOutputWorld"); t.link(b.outputs[0], o.inputs[0])
    return w


def world_flat(color=(0.01, 0.012, 0.018), strength=1.0):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = strength
    return w


def camera(loc, target, lens=50, fstop=None, focus=None, sensor=36, up="Y"):
    c = bpy.data.cameras.new("cam"); c.lens = lens; c.sensor_fit = "VERTICAL"; c.sensor_height = sensor; c.clip_end = 5000; c.clip_start = 0.02
    o = bpy.data.objects.new("cam", c); link(o); o.location = loc; bpy.context.scene.camera = o
    look_at(o, target)
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    return o


def look_at(o, target, roll=0.0):
    q = (Vector(target) - Vector(o.location)).to_track_quat("-Z", "Y")
    if roll: q = q @ Quaternion((0, 0, 1), roll)
    o.rotation_mode = "QUATERNION"
    # keep quaternion continuity
    if getattr(o, "_lq", None) and o._lq.dot(q) < 0: q.negate()
    o.rotation_quaternion = q


# ---------- animation ----------
def ease(t):  # smootherstep
    t = max(0.0, min(1.0, t)); return t * t * t * (t * (6 * t - 15) + 10)


def eout(t, p=3):
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** p


def ein(t, p=3):
    t = max(0.0, min(1.0, t)); return t ** p


def lerp(a, b, t):
    if isinstance(a, (tuple, list, Vector)): return tuple(x + (y - x) * t for x, y in zip(a, b))
    return a + (b - a) * t


def prog(f, a, b):
    return max(0.0, min(1.0, (f - a) / (b - a)))


def key_cam(cam, f, loc, target, roll=0.0, lens=None):
    cam.location = loc
    q = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    if roll: q = q @ Quaternion((0, 0, 1), roll)
    cam.rotation_mode = "QUATERNION"; cam.rotation_quaternion = q
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
    if lens: cam.data.lens = lens; cam.data.keyframe_insert("lens", frame=f)


def key(o, path, f, val):
    setattr(o, path, val); o.keyframe_insert(path, frame=f)


def linear_all():
    for a in bpy.data.actions:
        for fc in a.fcurves:
            for k in fc.keyframe_points: k.interpolation = "LINEAR"


def fix_quats():
    """make quaternion keys continuous"""
    for a in bpy.data.actions:
        q = [fc for fc in a.fcurves if fc.data_path == "rotation_quaternion"]
        if len(q) != 4: continue
        q.sort(key=lambda c: c.array_index); n = len(q[0].keyframe_points); prev = None
        for i in range(n):
            v = [c.keyframe_points[i].co[1] for c in q]
            if prev and sum(x * y for x, y in zip(prev, v)) < 0:
                v = [-x for x in v]
                for c, x in zip(q, v): c.keyframe_points[i].co[1] = x
            prev = v
        for c in q: c.update()


# ---------- studio + anchors ----------
def studio(floor_z=-0.6, floor=True, key=(1.0, 0.93, 0.86), rim=(0.55, 0.75, 1.0), scale=1.0, bg=(0.006, 0.009, 0.016)):
    w = world_flat(bg, 1.0); wt = T(w.node_tree)
    tcw = wt.new("ShaderNodeTexCoord"); sw = wt.new("ShaderNodeSeparateXYZ"); wt.link(tcw.outputs["Generated"], sw.inputs[0])
    gr = wt.ramp(wt.math("ADD", wt.math("MULTIPLY", sw.outputs[2], 0.5), 0.5), [(0.0, tuple(c * 0.55 for c in bg)), (0.50, tuple(c * 1.35 for c in bg)), (0.62, tuple(c * 0.9 for c in bg)), (1.0, tuple(c * 0.35 for c in bg))])
    wt.link(gr, w.node_tree.nodes["Background"].inputs[0])
    if floor:
        m = mat("floor"); t = T(m.node_tree); b = m.node_tree.nodes["Principled BSDF"]
        tc = t.new("ShaderNodeTexCoord"); ln = t.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; t.link(tc.outputs["Object"], ln.inputs[0])
        f = t.smooth(ln.outputs["Value"], 3.2 * scale, 10.5 * scale)
        b.inputs["Base Color"].default_value = (0.016, 0.021, 0.033, 1)
        t.link(t.math("SUBTRACT", 1.0, f), b.inputs["Alpha"])
        b.inputs["Roughness"].default_value = 0.36; b.inputs["Specular IOR Level"].default_value = 0.30
        me = bpy.data.meshes.new("floor"); r = 60 * scale
        me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m)
        o = bpy.data.objects.new("floor", me); o.location = (0, 0, floor_z); link(o)
    k = scale
    add_area((-5.5 * k, -5 * k, 7.5 * k), (0, 0, 0.8 * k), 5 * k, 820 * k * k, key)
    add_area((6.5 * k, 4.5 * k, 5.5 * k), (0, 0, 0.8 * k), 4 * k, 760 * k * k, rim, size_y=7 * k)
    warm = add_area((-7.5 * k, 3.5 * k, 5.5 * k), (0, 0, 0.8 * k), 3 * k, 300 * k * k, (1.0, 0.60, 0.32), size_y=5 * k)
    add_area((0, -9 * k, 2.0 * k), (0, 0, 0.8 * k), 7 * k, 110 * k * k, (0.8, 0.9, 1.0))


def export_anchors(name, anchors, first, last):
    """anchors: {key: (object, local Vector)} -> json with pixel positions (1080x1920 space) per frame"""
    import json
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s = bpy.context.scene; out = {k: [] for k in anchors}
    for f in range(first, last + 1):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for k, (o, p) in anchors.items():
            w = (o.evaluated_get(dg).matrix_world @ Vector(p)) if o else Vector(p)
            c = w2c(s, s.camera, w)
            out[k].append([round(c.x * s.render.resolution_x, 1), round((1 - c.y) * s.render.resolution_y, 1), round(c.z, 3)])
    d = os.path.join(ROOT, "work", "renders", "anchors"); os.makedirs(d, exist_ok=True)
    json.dump(dict(first=first, last=last, pts=out), open(os.path.join(d, name + ".json"), "w"))
