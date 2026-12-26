"""A little sculpting kit. Shapes are signed distance functions over numpy points, so parts
can be blended like clay; mesh() turns one into a light triangle mesh whose normals come
from the shape itself, which is what makes cel shading fall in clean areas."""
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

F = np.float32
V = lambda *a: np.array(a, dtype=F)
ln = lambda p: np.sqrt((p * p).sum(-1))

def ell(c, r):
    c, r = V(*c), V(*r)
    def f(p):
        q = (p - c) / r; k0 = ln(q); k1 = ln(q / r)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return f
def sph(c, r): c = V(*c); return lambda p: ln(p - c) - r
def cap(a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; ba = b - a; bb = float(ba @ ba) + 1e-12
    def f(p):
        pa = p - a; h = np.clip((pa @ ba) / bb, 0, 1)
        return ln(pa - h[:, None] * ba) - (ra + (rb - ra) * h)
    return f
def box(c, h, r=0.0):
    c, h = V(*c), V(*h)
    def f(p):
        q = np.abs(p - c) - (h - r); return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
    return f
def torus(c, axis, R, r, sx=1.0):
    c = V(*c); ax = V(*axis); ax = ax / np.linalg.norm(ax)
    def f(p):
        q = p - c; h = q @ ax; rad = ln(q - h[:, None] * ax); return np.sqrt((rad - R) ** 2 + (h * sx) ** 2) - r
    return f
def plane(n, d): n = V(*n); n = n / np.linalg.norm(n); return lambda p: p @ n - d

def U(*fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = np.minimum(d, g(p))
        return d
    return f
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def SU(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k)
        return d
    return f
def SUB(a, b, k=0.0): return (lambda p: smax(a(p), -b(p), k)) if k else (lambda p: np.maximum(a(p), -b(p)))
def INT(a, b, k=0.0): return (lambda p: smax(a(p), b(p), k)) if k else (lambda p: np.maximum(a(p), b(p)))
def OFF(a, r): return lambda p: a(p) - r
def SHELL(a, t): return lambda p: np.abs(a(p)) - t
def MIR(a):
    def f(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return a(q)
    return f
def XF(a, rot=None, at=(0, 0, 0), s=1.0):
    """a placed at `at`, turned by rot (3x3, rest to world) and scaled"""
    R = np.eye(3, dtype=F) if rot is None else np.asarray(rot, F); t = V(*at)
    return lambda p: a(((p - t) @ R) / s) * s
def DISP(a, g): return lambda p: a(p) - g(p)

def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], F)
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], F)
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], F)

def bez(pts, n):
    P = np.array(pts, F); t = np.linspace(0, 1, n)[:, None]
    if len(P) == 3: return (1 - t) ** 2 * P[0] + 2 * t * (1 - t) * P[1] + t * t * P[2]
    return (1 - t) ** 3 * P[0] + 3 * t * (1 - t) ** 2 * P[1] + 3 * t * t * (1 - t) * P[2] + t ** 3 * P[3]

def lock(pts, r, flat=0.6, nrm=None, n=9, tip=0.02, belly=0.35, pw=1.45):
    """one clump of hair: a tapering, flattened tube along a curve. nrm is the thin direction."""
    C = bez(pts, n); u = np.linspace(0, 1, n)
    prof = np.where(u < belly, 0.72 + 0.28 * np.sin(u / belly * np.pi / 2), 1 - ((u - np.minimum(belly, u)) / (1 - belly)) ** pw)
    R = np.maximum(r * prof, tip * r)
    if nrm is None: nrm = C.mean(0); nrm = nrm * V(1, 0.6, 1)
    N = V(*nrm); N = N / np.linalg.norm(N); c0 = C.mean(0); g = 1 / flat - 1
    C2 = C + ((C - c0) @ N)[:, None] * N * g
    lo, hi = C.min(0) - r * 1.6, C.max(0) + r * 1.6
    def f(p):
        out = ln(np.maximum(np.maximum(lo - p, p - hi), 0)) + r * 0.6 # far away: a safe rough distance
        m = ((p > lo) & (p < hi)).all(-1)
        if m.any():
            q = p[m]; q = q + ((q - c0) @ N)[:, None] * N * g; d = np.full(len(q), 9e9, F)
            for i in range(n - 1):
                a, b = C2[i], C2[i + 1]; ba = b - a; h = np.clip(((q - a) @ ba) / (ba @ ba + 1e-12), 0, 1)
                d = np.minimum(d, ln(q - a - h[:, None] * ba) - (R[i] + (R[i + 1] - R[i]) * h))
            out[m] = d * flat ** 0.5
        return out
    return f

def grad(f, p, e=2e-3):
    g = np.zeros_like(p)
    for i in range(3): d = np.zeros(3, F); d[i] = e; g[:, i] = f(p + d) - f(p - d)
    return g / (2 * e)

def mesh(f, lo, hi, res, tris, smooth=0, project=3):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / res).astype(int) + 1
    ax = [lo[i] + np.arange(n[i], dtype=F) * res for i in range(3)]
    # coarse pass first, then only fill in the cells near the surface
    s = 4; co = [a[::s] for a in ax]; G = np.stack(np.meshgrid(*co, indexing='ij'), -1).reshape(-1, 3)
    D = np.empty(len(G), F)
    for i in range(0, len(G), 400000): D[i:i + 400000] = f(G[i:i + 400000])
    D = D.reshape([len(c) for c in co])
    full = np.repeat(np.repeat(np.repeat(D, s, 0), s, 1), s, 2)[:n[0], :n[1], :n[2]].copy()
    near = np.abs(full) < res * s * 2.6
    idx = np.argwhere(near); P = np.stack([ax[i][idx[:, i]] for i in range(3)], -1); val = np.empty(len(P), F)
    for i in range(0, len(P), 400000): val[i:i + 400000] = f(P[i:i + 400000])
    full[near] = val
    v, t, _, _ = marching_cubes(full, 0.0, spacing=(res,) * 3); v = (v + lo).astype(F); t = t.astype(np.int32)
    if len(t) > tris:
        v, t = fast_simplification.simplify(v, t, 1 - tris / len(t), agg=4); v = v.astype(F)
    for _ in range(project):
        d = f(v); g = grad(f, v); gg = np.maximum((g * g).sum(-1), 0.2); v = v - (np.clip(d, -res * 2, res * 2) / gg)[:, None] * g
    g = grad(f, v, 4e-3); nn = g / np.maximum(ln(g), 1e-6)[:, None]
    e1, e2 = v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]; fn = np.cross(e1, e2)
    keep = ln(fn) > 1e-10; t = t[keep]; fn = fn[keep]
    if ((fn * nn[t].mean(1)).sum(-1) > 0).mean() < 0.5: t = t[:, ::-1]
    return v, nn, t
