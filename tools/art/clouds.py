"""Paints the cumulus clouds. Red holds how lit each spot is, green the bright rim, alpha the shape; the game colours them.
python3 tools/art/clouds.py out.webp"""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
CW, CH = 1024, 512
def noise(w, h, cell, seed):
    g = np.random.default_rng(seed); a = g.uniform(0, 255, (h // cell + 3, w // cell + 3)).astype(np.uint8); return np.asarray(Image.fromarray(a).resize((a.shape[1] * cell, a.shape[0] * cell), Image.BICUBIC), np.float32)[:h, :w] / 127.5 - 1
def fb(w, h, cell, seed, o=5): return sum(noise(w, h, max(2, cell >> k), seed + k) * .5 ** k for k in range(o))
def cloud(seed, wide=1.0, tall=1.0, wisp=0.0):
    g = np.random.default_rng(seed); W, H = CW, CH; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); base = H * .80
    wx = fb(W, H, 96, seed * 7 + 1, 3) * 9 + fb(W, H, 20, seed * 7 + 2, 4) * 4.5; wy = fb(W, H, 96, seed * 7 + 3, 3) * 8 + fb(W, H, 20, seed * 7 + 4, 4) * 4.5; X, Y = xx + wx, yy + wy
    B = []; half = W * .40 * wide
    peaks = [(g.uniform(-.55, .55), g.uniform(.55, 1)) for _ in range(3)]
    env = lambda u: max(.16, max(h * np.exp(-((u - c) / .34) ** 2) for c, h in peaks)) * (1 - abs(u) ** 2.6)
    for i in range(90): # big heads first, then smaller and smaller buds on their edges
        u = g.uniform(-1, 1); e = env(u) * H * .60 * tall; r = g.uniform(.20, .46) * (e + 26) * (1 if i < 40 else .62); v = g.uniform(0, 1) ** .7 * max(e - r, 0); B.append((W / 2 + u * half, base - r * .55 - v, g.uniform(-.3, .6) * r - v * .15, r))
    for i in range(260): # little buds sit on the skin of the big heads
        x, y, d, r = B[g.integers(40)]; a = g.uniform(-.35, np.pi + .35); q = g.uniform(.55, 1.0) * r; b = r * g.uniform(.16, .34); B.append((x + np.cos(a) * q, y - np.sin(a) * q, d + np.sqrt(max(r * r - q * q, 0)) - b * .25, b))
    z = np.full((H, W), -9e3, np.float32)
    for x, y, d, r in B:
        x0, x1, y0, y1 = [int(np.clip(q, 0, m)) for q, m in ((x - r - 60, W), (x + r + 60, W), (y - r - 60, H), (y + r + 60, H))]; q = r * r - (X[y0:y1, x0:x1] - x) ** 2 - (Y[y0:y1, x0:x1] - y) ** 2; z[y0:y1, x0:x1] = np.where(q > 0, np.maximum(z[y0:y1, x0:x1], np.sqrt(np.maximum(q, 0)) + d), z[y0:y1, x0:x1])
    inside = z > -8e3; lit = np.zeros((H, W), np.float32); zz = np.where(inside, z, -40); from scipy import ndimage
    zs = ndimage.gaussian_filter(zz, 2.8); gy, gx = np.gradient(zs); n = 1 / np.sqrt(gx * gx + gy * gy + 1); L = np.array([-.45, .74, .50]); L /= np.linalg.norm(L); d = (-gx * L[0] + gy * L[1] + L[2]) * n
    zb = ndimage.gaussian_filter(zz, 20); ao = np.clip((zs - zb) / 26 + .55, 0, 1); up = np.clip((base - yy) / (H * .55 * tall), 0, 1)
    k = d * .62 + ao * .30 + up * .34 - .28; lit = .5 * np.clip((k - .26) / .10, 0, 1) + .5 * np.clip((k - .56) / .10, 0, 1); lit = ndimage.gaussian_filter(lit, .9)
    a = ndimage.gaussian_filter(inside.astype(np.float32), 1.1); fl = np.clip((base + fb(W, H, 64, seed * 7 + 5) * 16 - yy) / 26, 0, 1); a *= fl * fl * (3 - 2 * fl)
    e = ndimage.distance_transform_edt(a > .5); rim = np.exp(-e / 7) * np.clip(d * 1.6, 0, 1)
    lit = np.clip(lit * .92 + up * .08, 0, 1); return np.dstack([lit, rim, np.zeros_like(lit), a])
if __name__ == '__main__':
    spec = [(3, 1.0, 1.0), (8, .95, .95), (14, 1.0, .62), (21, .75, .8), (33, 1.0, .42), (40, .62, .55), (52, 1.0, .85), (61, .9, .30)]
    im = np.zeros((CH * 4, CW * 2, 4), np.float32)
    for i, (s, w, t) in enumerate(spec): r, c = divmod(i, 2); im[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = cloud(s, w, t)
    im = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)); im.save(sys.argv[1], quality=88, method=6, exact=True); print(im.size, os.path.getsize(sys.argv[1]) // 1024, 'KB')
    if len(sys.argv) > 2:
        a = np.asarray(im, np.float32) / 255; sh, mi, hi = [np.array(c, np.float32) for c in ((150, 182, 236), (206, 226, 252), (255, 255, 255))]; t = a[..., :1]; c = np.where(t < .5, sh + (mi - sh) * t * 2, mi + (hi - mi) * (t * 2 - 1)); c += (255 - c) * a[..., 1:2] * .6; bg = np.array((70, 156, 246), np.float32); Image.fromarray((bg * (1 - a[..., 3:]) + c * a[..., 3:]).astype(np.uint8)).resize((1024, 1024)).save(sys.argv[2])
