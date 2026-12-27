"""Builds painted worlds in Blender (pip install bpy). Everything is placed in the game's own
coordinates (x right, y up, z toward the camera; the stage is at z 0 and its floor at y -3.7),
lit by one sun with two flat tones, and seen from exactly where the game's camera stands."""
import bpy, os, sys, math, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sdf
FL = -3.7
W = {}
def world(f): W[f.__name__] = f; return f
rng = np.random.default_rng(7)
def hexc(h, a=1.0):
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.0; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); return (*c, a)
def lin(h): return np.array(hexc(h)[:3])
def B(v): v = np.asarray(v, float); return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)

def reset(ambient=0x8fa6e8, amb=.62, sun=0xfff2d8, sun_e=3.0, sun_dir=(-.5, .72, .48), soft=.02):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.render.film_transparent = True
    S.cycles.max_bounces = 3; S.cycles.diffuse_bounces = 1; S.cycles.glossy_bounces = 1; S.cycles.transparent_max_bounces = 12; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .03; S.cycles.sample_clamp_indirect = 2
    W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes['Background']; bg.inputs[0].default_value = hexc(ambient); bg.inputs[1].default_value = amb
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = sun_e; L.color = hexc(sun)[:3]; L.angle = soft; o = bpy.data.objects.new('sun', L); S.collection.objects.link(o)
    from mathutils import Vector; o.rotation_euler = Vector(B(np.array(sun_dir))).to_track_quat('Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); S.collection.objects.link(co); co.location = (0, -13, 0); co.rotation_euler = (math.pi / 2, 0, 0); S.camera = co; cam.clip_end = 2000
    return S
_m = {}
def mat(color=None, attr=None, emit=0.0, toon=.92, smooth=.05, haze=None, name=None, rough=False, alpha=None, bright=1.0, tex=None):
    """two flat tones. attr: take the colour from the mesh's own vertex colours. haze: (colour, from, to) in distance."""
    key = (color, attr, emit, toon, smooth, haze, rough, alpha, bright)
    if key in _m and _m[key].name in bpy.data.materials: return _m[key]
    M = bpy.data.materials.new(name or 'm'); M.use_nodes = True; N = M.node_tree.nodes; K = M.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial')
    if attr: c = N.new('ShaderNodeVertexColor'); c.layer_name = 'col'; csock = c.outputs[0]
    else: c = N.new('ShaderNodeRGB'); c.outputs[0].default_value = hexc(color); csock = c.outputs[0]
    if emit: s = N.new('ShaderNodeEmission'); s.inputs[1].default_value = emit
    elif rough: s = N.new('ShaderNodeBsdfDiffuse')
    else: s = N.new('ShaderNodeBsdfToon'); s.component = 'DIFFUSE'; s.inputs['Size'].default_value = toon; s.inputs['Smooth'].default_value = smooth
    K.new(csock, s.inputs[0]); sh = s.outputs[0]
    if haze:
        hc, a, b = haze[:3]; cd = N.new('ShaderNodeCameraData'); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = a; mr.inputs[2].default_value = b; mr.inputs[4].default_value = haze[3] if len(haze) > 3 else .85; mr.interpolation_type = 'SMOOTHSTEP'; K.new(cd.outputs['View Distance'], mr.inputs[0])
        e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = hexc(hc); mx = N.new('ShaderNodeMixShader'); K.new(mr.outputs[0], mx.inputs[0]); K.new(sh, mx.inputs[1]); K.new(e.outputs[0], mx.inputs[2]); sh = mx.outputs[0]
    if alpha: t = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = alpha; K.new(t.outputs[0], mx.inputs[1]); K.new(sh, mx.inputs[2]); sh = mx.outputs[0]
    K.new(sh, out.inputs[0]); _m[key] = M; return M
def obj(v, f, m, normals=None, col=None, smooth=True, name='o', layer=0, kind=None):
    """v: points in game space, f: triangles or quads, col: a colour per vertex"""
    me = bpy.data.meshes.new(name); v = np.asarray(v, float); f = np.asarray(f, np.int32); n = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', B(v).astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, n, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(f), n, np.int32)); me.update(calc_edges=True)
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    if col is not None: a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(v), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    if normals is not None: me.normals_split_custom_set_from_vertices(B(normals).astype(np.float32).tolist())
    me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.pass_index = layer
    if kind: o['kind'] = kind
    return o
def clay(f, lo, hi, res, m, tris=60000, at=(0, 0, 0), s=1.0, col=None, layer=0):
    v, n, t = sdf.mesh(f, lo, hi, res, tris); return obj(v * s + np.array(at), t, m, normals=n, col=col(v, n) if col else None, layer=layer)
def box(c, h, m, ry=0, rz=0, rx=0, layer=0):
    x, y, z = h; v = np.array([[sx * x, sy * y, sz * z] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)], float); f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    R = sdf.ry(ry) @ sdf.rz(rz) @ sdf.rx(rx); return obj(v @ R.T + np.array(c), f, m, smooth=False, layer=layer)
def tube(path, r, m, sides=10, r2=None, layer=0, col=None, caps=True):
    P = np.asarray(path, float); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; ref = np.eye(3)[np.argmin(np.abs(T).max(0) + [.02, .01, 0])]; X = np.cross(T, ref); X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(T, X)
    rr = np.linspace(r, r if r2 is None else r2, n) if np.isscalar(r) else np.asarray(r); a = np.arange(sides) / sides * 2 * np.pi; ring = np.cos(a)[None, :, None] * X[:, None] + np.sin(a)[None, :, None] * Y[:, None]; v = (P[:, None] + ring * rr[:, None, None]).reshape(-1, 3); f = [[i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k] for i in range(n - 1) for k in range(sides)]
    return obj(v, f, m, layer=layer)
def spl(pts, n):
    """a smooth line through every point"""
    P = np.asarray(pts, float); m = len(P) - 1; out = []
    for u in np.linspace(0, m, n): i = min(int(u), m - 1); t = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, m)]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def lathe(prof, m, at=(0, 0, 0), n=32, layer=0, kind=None, rot=None, col=None, sq=(1, 1)):
    """spins a list of (radius, height) round the upright axis"""
    P = np.asarray(prof, float); a = np.arange(n) / n * 2 * np.pi; v = np.stack([P[:, 0, None] * np.cos(a) * sq[0], np.broadcast_to(P[:, 1, None], (len(P), n)), P[:, 0, None] * np.sin(a) * sq[1]], -1).reshape(-1, 3); v = v @ rot.T if rot is not None else v; f = [[i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n] for i in range(len(P) - 1) for k in range(n)]
    return obj(v + np.array(at, float), f, m, layer=layer, kind=kind, col=col(v) if col else None)
def rbox(c, h, r, m, ry=0, rz=0, rx=0, layer=0, kind=None, seg=4):
    """a box with rounded edges"""
    h = np.array(h, float); r = min(r, h.min() * .98); u = np.concatenate([-np.cos(np.linspace(0, np.pi / 2, seg + 1)), np.cos(np.linspace(np.pi / 2, 0, seg + 1))]); sgn = np.concatenate([-np.ones(seg + 1), np.ones(seg + 1)]); N = len(u); V, F = [], []
    ang = np.concatenate([np.linspace(-np.pi / 2, 0, seg + 1), np.linspace(0, np.pi / 2, seg + 1)]) # a rounded cube: directions on a cube grid, pushed out from the inner box
    g = np.tan(np.concatenate([np.linspace(-np.pi / 4, 0, seg + 1), np.linspace(0, np.pi / 4, seg + 1)]))
    for ax in range(3):
        for s in (-1, 1):
            A, B_ = np.meshgrid(np.arange(N), np.arange(N), indexing='ij'); d = np.zeros((N, N, 3)); b, c_ = (ax + 1) % 3, (ax + 2) % 3; d[..., ax] = s; d[..., b] = g[A]; d[..., c_] = g[B_]; core = np.zeros((N, N, 3)); core[..., ax] = s; core[..., b] = sgn[A]; core[..., c_] = sgn[B_]; q = d / np.linalg.norm(d, axis=-1, keepdims=True); p = core * (h - r) + q * r; o = sum(len(x) for x in V); V.append(p.reshape(-1, 3)); i = np.arange(N * N).reshape(N, N); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4) + o; F.append(f if s > 0 else f[:, ::-1])
    R = sdf.ry(ry) @ sdf.rz(rz) @ sdf.rx(rx); v = np.concatenate(V); inner = np.clip(v, -(h - r), h - r); nn = v - inner; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; return obj(v @ R.T + np.array(c, float), np.concatenate(F), m, normals=nn @ R.T, layer=layer, kind=kind)
def glossy(color, rough=.12, amt=.5, haze=None, attr=None, fres=0):
    """flat colour with a mirror sheen over it: wet streets, stage floors, polished toys"""
    M = bpy.data.materials.new('gl'); M.use_nodes = True; N = M.node_tree.nodes; K = M.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); d = N.new('ShaderNodeBsdfDiffuse'); g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = rough; mx = N.new('ShaderNodeMixShader')
    if attr: c = N.new('ShaderNodeVertexColor'); c.layer_name = 'col'; K.new(c.outputs[0], d.inputs[0])
    else: d.inputs[0].default_value = hexc(color)
    if fres: l = N.new('ShaderNodeLayerWeight'); l.inputs[0].default_value = fres; mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = amt; K.new(l.outputs[1], mu.inputs[0]); K.new(mu.outputs[0], mx.inputs[0])
    else: mx.inputs[0].default_value = amt
    K.new(d.outputs[0], mx.inputs[1]); K.new(g.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], out.inputs[0]); return M
def lamp(at, color, watts, size=.3): L = bpy.data.lights.new('p', 'POINT'); L.energy = watts; L.color = hexc(color)[:3]; L.shadow_soft_size = size; o = bpy.data.objects.new('p', L); bpy.context.scene.collection.objects.link(o); o.location = B(np.array(at, float)); o.visible_glossy = False; return o
# ---- noise
def vnoise(p, seed=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); d = p.shape[1]; out = 0
    for c in range(2 ** d):
        o = np.array([(c >> k) & 1 for k in range(d)]); j = i + o; h = (j[:, 0] * 374761393 + j[:, 1] * 668265263 + (j[:, 2] * 1274126177 if d > 2 else 0) + seed * 1013904223) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = (h ^ (h >> 16)) & 0xffffffff
        out = out + h / 4294967295.0 * np.prod(np.where(o, f, 1 - f), axis=1)
    return out
def fbm(p, oct=4, seed=0): p = np.asarray(p, float); return sum(vnoise(p * 2 ** k, seed + k) * .5 ** k for k in range(oct)) / sum(.5 ** k for k in range(oct))
def ground(h, m, x=(-120, 120), z=(-260, 14), n=(240, 300), col=None, layer=0, warp=1.0):
    """a height field: h(x, z). Rows bunch up toward the camera."""
    X = np.linspace(-1, 1, n[0]); X = np.sign(X) * np.abs(X) ** 1.6 * x[1]; u = np.linspace(0, 1, n[1]) ** 1.0; Z = z[1] + (z[0] - z[1]) * u ** 2.2; GX, GZ = np.meshgrid(X, Z, indexing='ij'); x_, z_ = GX.ravel(), GZ.ravel(); y = h(x_, z_); v = np.stack([x_, y, z_], -1)
    a = np.arange(n[0] * n[1]).reshape(n); f = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4)[:, ::-1]; return obj(v, f, m, col=col(x_, z_, y) if col else None, layer=layer)
# ---- plants
def leaves(blobs, count, size, cols, m, flat=.0, layer=0, droop=.0, seed=1, light=(-.5, .72, .48), shape='leaf'):
    """a canopy: thousands of little leaves on round clumps, shaded as if each clump were one smooth ball"""
    g = np.random.default_rng(seed); C = np.array([b[0] for b in blobs], float); Rr = np.array([np.broadcast_to(b[1], 3) for b in blobs], float); w = Rr.prod(1) ** (2 / 3); k = g.choice(len(blobs), count, p=w / w.sum()); d = g.normal(size=(count, 3)); d[:, 1] = np.where(d[:, 1] < -.35, -d[:, 1] * .5, d[:, 1]); d /= np.linalg.norm(d, axis=1, keepdims=True); rad = 1 - np.abs(g.normal(size=count)) * .13; P = C[k] + d * Rr[k] * rad[:, None]
    # leave out the ones buried in a neighbouring clump
    q = np.linalg.norm((P[:, None] - C[None]) / Rr[None], axis=2); q[np.arange(count), k] = 9; keep = q.min(1) > .84; P, d, k = P[keep], d[keep], k[keep]; n = len(P)
    a = g.normal(size=(n, 3)); T = np.cross(d, a); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.cross(d, T); tiltv = d * g.uniform(-.1, .55, (n, 1)); T = T + tiltv; s = size * g.uniform(.65, 1.25, (n, 1))
    if shape == 'leaf': v = np.stack([P - T * s, P + U * s * .48 - T * s * .1, P + T * s, P - U * s * .48 - T * s * .1], 1)
    else: v = np.stack([P - T * s * .8 - U * s * .7, P + U * s * .8 - T * s * .5, P + T * s * .8 + U * s * .5, P - U * s * .8 + T * s * .5], 1)
    cs = np.array([lin(c) for c in cols]); hgt = np.clip((d @ np.array(light) / np.linalg.norm(light)) * .5 + .5, 0, 1); open_ = np.clip((np.sort(q[keep], 1)[:, 0] - .84) / .5, 0, 1) if len(blobs) > 1 else np.ones(n); low = np.clip((P[:, 1] - (C[:, 1] - Rr[:, 1]).min()) / (np.ptp(C[:, 1]) + 2 * Rr[:, 1].max()) * 1.6, 0, 1); t = np.clip((hgt * 1.25 - .12) * (.45 + .55 * open_) * (.62 + .38 * low) + g.normal(size=n) * .13, 0, .999) * (len(cs) - 1); i = np.floor(t).astype(int); col = cs[i] + (cs[np.minimum(i + 1, len(cs) - 1)] - cs[i]) * (t - i)[:, None]; f = np.arange(n * 4).reshape(-1, 4)
    return obj(v.reshape(-1, 3), f, m, normals=np.repeat(d, 4, 0), col=np.repeat(col, 4, 0), layer=layer, kind='sway')
def tree(x, z, y0, h, spread, cols, m, trunk, seed=0, count=9000, size=.30, layer=0, lean=0):
    g = np.random.default_rng(seed + 100); top = np.array([x + lean, y0 + h * .62, z]); path = np.array([[x, y0 - .3, z], [x + lean * .1 + g.uniform(-.1, .1) * spread, y0 + h * .2, z], [x + lean * .5, y0 + h * .42, z], top]); path = sdf.bez(path, 14); tube(path, np.linspace(.105, .055, 14) * h * .62 * (1 + .9 * np.exp(-np.arange(14) * .9)), trunk, 12, layer=layer)
    blobs = []
    for i in range(9): a = i * 2.4 + g.uniform(0, 1); r = spread * (.62 if i else 0) * g.uniform(.8, 1.1); c = top + np.array([math.cos(a) * r, g.uniform(-.16, .22) * h, math.sin(a) * r * .8]); blobs.append((c, np.array([1, .78, 1]) * spread * g.uniform(.42, .58))); (tube(sdf.bez([path[8], (path[8] + c) / 2 + [0, .1 * h, 0], c], 7), .035 * h * .6, trunk, 7, .012 * h, layer=layer) if i else None)
    blobs.append((top + np.array([0, .26 * h, 0]), np.array([1, .8, 1]) * spread * .56)); leaves(blobs, count, size, cols, m, seed=seed, layer=layer); return blobs
def grass(xz, y, hgt, cols, m, width=.035, seed=3, lean=.35, layer=0, normal_up=.9):
    """one curved blade per point, shaded like the ground it grows from"""
    g = np.random.default_rng(seed); n = len(xz); hgt = np.broadcast_to(hgt, n) * g.uniform(.6, 1.2, n); a = g.uniform(0, 2 * np.pi, n); D = np.stack([np.cos(a), 0 * a, np.sin(a)], -1) * lean + np.array([.18, 0, 0]); sd = np.stack([np.ones(n), 0 * a, g.normal(size=n) * .3], -1); w = width * g.uniform(.7, 1.3, n); base = np.stack([xz[:, 0], y, xz[:, 1]], -1); up = np.array([0, 1.0, 0]); H = hgt[:, None]
    p1 = base + up * H * .55 + D * H * .3; p2 = base + up * H + D * H; W = (sd * w[:, None]); v = np.stack([base - W, base + W, p1 + W * .8, p1 - W * .8, p2], 1).reshape(-1, 3); i = np.arange(n)[:, None] * 5; f = np.concatenate([i + [0, 1, 2], i + [0, 2, 3], i + [3, 2, 4]]); cs = np.array([lin(c) for c in cols]); t = np.clip(g.uniform(0, 1, n) * .5 + .5 * vnoise(xz * .35, 5), 0, .999) * (len(cs) - 1); j = np.floor(t).astype(int); c = cs[j] + (cs[np.minimum(j + 1, len(cs) - 1)] - cs[j]) * (t - j)[:, None]; cc = np.stack([c * .74, c * .74, c * .95, c * .95, np.minimum(c * 1.18 + .015, 1)], 1).reshape(-1, 3)
    return obj(v, f, m, normals=np.tile(np.array([-.15, normal_up, .35]) / np.linalg.norm([-.15, normal_up, .35]), (n * 5, 1)), col=cc, layer=layer)
def scatter(n, x, z, seed=0, dens=None, clear=None):
    g = np.random.default_rng(seed); u = g.uniform(0, 1, n); Z = z[1] - (z[1] - z[0]) * u ** 1.7; X = g.uniform(-1, 1, n) * (np.abs(13 - Z) * .92 + 2) if x is None else g.uniform(*x, n); P = np.stack([X, Z], -1); k = np.ones(n, bool)
    if dens: k &= g.uniform(0, 1, n) < dens(X, Z)
    if clear: k &= ~clear(X, Z)
    return P[k]
def rock(at, s, m, seed=0, layer=0, squash=.7, tris=9000, cols=(0xa9a3b8, 0x8d87a6, 0xc9c4d2), moss=0x8fce62):
    """a boulder cut by a dozen flat planes, softened, with moss on top"""
    g = np.random.default_rng(seed); pl = [(lambda n, d: (lambda p: p @ n - d))((lambda q: (q / np.linalg.norm(q)).astype(np.float32))(g.normal(size=3)), g.uniform(.62, .92)) for _ in range(16)]; e = sdf.ell((0, 0, 0), (1.05, squash * 1.1, .95))
    def f(p):
        d = e(p)
        for q in pl: d = sdf.smax(d, q(p) * .95, .035)
        return d
    c0, c1, c2 = [lin(c) for c in cols]
    def col(v, n): k = np.clip(n[:, 1] * 1.0 + (fbm(v * 3 + seed, 3) - .5) * 1.6 - .45, 0, 1); k = (k > .2) * 1.0; b = c0 + (c1 - c0) * (fbm(v * 2.2 + 9, 3)[:, None] > .5) * .7 + (c2 - c0) * (n[:, 1:2] > .6) * .5; return b * (1 - k[:, None]) + lin(moss) * k[:, None] if moss else b
    return clay(f, (-1.2,) * 3, (1.2,) * 3, .04, m, tris, at, s, col, layer)

KIND = {'water': (1, 0, 0), 'sway': (0, 1, 0), 'glow': (0, 0, 1), 'glow2': (1, 0, 1), 'fall': (1, 1, 0)}
def tag(objs, kind):
    """marks pieces that move in the game: water shimmers, sway leans in the wind, glow follows the beat"""
    for o in (objs if isinstance(objs, (list, tuple)) else [objs]): o['kind'] = kind
    return objs
def aim(w, scale, span, tall):
    S = bpy.context.scene; cam = S.camera.data; cam.angle = math.radians(span); S.render.resolution_x = int(w * scale) // 2 * 2; S.render.resolution_y = int(w * scale * math.tan(math.radians(tall / 2)) / math.tan(math.radians(span / 2))) // 2 * 2; S.render.resolution_percentage = 100
def shot(out, spp):
    S = bpy.context.scene; S.cycles.samples = spp; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.compression = 15; S.render.filepath = out; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{out} {S.render.resolution_x}x{S.render.resolution_y} {time.time() - t:.0f}s', flush=True)
def bake(name, out, w=3072, scale=1.0, spp=48, span=92, tall=58, only=None):
    """one picture per layer (0: ground and everything far, 1: the pieces standing round the stage), each with a small
    guide picture that says what moves. Layers are cut out against each other, so stacking them gives the whole view."""
    M = [o for o in bpy.data.objects if o.type == 'MESH']; layers = sorted({o.pass_index for o in M}) if only is None else [only]; S = bpy.context.scene
    for l in layers:
        for o in M: o.visible_camera = o.pass_index <= l; o.is_holdout = o.pass_index < l
        aim(w, scale, span, tall); shot(f'{out}/{name}-{l}.png', spp)
    # guides: every piece in its flat marker colour
    if not any('kind' in o for o in M): return
    fl = {}
    for k, c in list(KIND.items()) + [(None, (0, 0, 0))]:
        m = bpy.data.materials.new('k'); m.use_nodes = True; N = m.node_tree.nodes; N.clear(); e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); u = N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], u.inputs[0]); fl[k] = m
    keep = [(o, o.data.materials[0]) for o in M]
    for o in M: o.data.materials[0] = fl[o.get('kind')]
    S.cycles.use_denoising = False; vt = S.view_settings.view_transform; S.view_settings.view_transform = 'Raw'
    for l in layers:
        for o in M: o.visible_camera = o.pass_index <= l; o.is_holdout = o.pass_index < l
        if any('kind' in o and o.pass_index == l for o in M): aim(w, scale * .5, span, tall); shot(f'{out}/{name}-{l}-guide.png', 4)
    for o, m in keep: o.data.materials[0] = m
    S.cycles.use_denoising = True; S.view_settings.view_transform = vt
