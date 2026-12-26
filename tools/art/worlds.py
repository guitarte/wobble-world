"""Paints the backdrops. python3 tools/art/worlds.py meadow [scale] [samples] [out folder]
Each world gives a `far` painting (everything past the stage, sky left clear) and may add a `near` one
(framing pieces close to the stage, clear elsewhere) so the layers slide against each other."""
from kit import *
W = {}
def world(f): W[f.__name__] = f; return f

def road(x, z, pts, wd):
    P = np.array(pts, float); d = np.full(len(x), 9e9)
    for a, b in zip(P[:-1], P[1:]): ab = b[:2] - a[:2]; t = np.clip(((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab @ ab), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - ab[0] * t, z - a[1] - ab[1] * t) / (a[2] + (b[2] - a[2]) * t))
    return d
def curve(pts, n=24): # smooth a list of (x, z, width)
    P = np.array(pts, float); out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-1]])
def windmill(x, z, y, s, layer=0):
    w, r, wd = mat(0xfff6e6), mat(0xe8553f), mat(0x8a5a3c); a = np.linspace(0, 1, 8)
    tube([[x, y + t * 5 * s, z] for t in a], (1.55 - .55 * a) * s, w, 24, layer=layer); tube([[x, y + (4.9 + t * 1.7) * s, z] for t in a], (1.35 * (1 - a ** 1.2) + .02) * s, r, 24, layer=layer)
    tube([[x, y + (4.75 + t * .25) * s, z] for t in a[:2]], 1.42 * s, wd, 24, layer=layer); box((x + .1 * s, y + .8 * s, z + 1.45 * s), (.42 * s, .8 * s, .12 * s), wd, layer=layer)
    for yy, xx in ((2.4, .35), (3.7, -.3)): box((x + xx * s, y + yy * s, z + 1.2 * s), (.24 * s, .32 * s, .12 * s), mat(0x57749c), layer=layer)
    return (x, y + 4.5 * s, z + 1.5 * s)
def cottage(x, z, y, s, roof, ry=0.0, layer=0, seed=0):
    w, r, wd = mat(0xfff1dc), mat(roof), mat(0x7a4e38); R = sdf.ry(ry); at = lambda a, b, c: tuple(np.array([x, y, z]) + R @ np.array([a, b, c]) * s)
    box(at(0, .9, 0), (1.5 * s, .9 * s, 1.1 * s), w, ry, layer=layer); v = np.array([[-1.85, 1.55, 1.5], [1.85, 1.55, 1.5], [1.85, 1.55, -1.5], [-1.85, 1.55, -1.5], [-1.6, 3.0, 0], [1.6, 3.0, 0]]) @ R.T * s + [x, y, z]; obj(v, [[0, 1, 5, 4], [2, 3, 4, 5]], r, smooth=False, layer=layer); obj(v, [[3, 0, 4], [1, 2, 5]], w, smooth=False, layer=layer)
    box(at(.2, .62, 1.12), (.3 * s, .62 * s, .05 * s), wd, ry, layer=layer); [box(at(a, 1.0, 1.12), (.28 * s, .28 * s, .05 * s), mat(0x6fb6d8), ry, layer=layer) for a in (-.85, .95)]; box(at(-.9, 2.7, -.2), (.2 * s, .7 * s, .2 * s), mat(0xb7a8b0), ry, layer=layer)
def fence(pts, m, h=1.0, layer=0):
    P = np.array(pts, float)
    for i, p in enumerate(P): box((p[0], p[1] + h * .5, p[2]), (.10, h * .62, .10), m, .1 * (i % 3), .03 * ((i * 7) % 5 - 2), layer=layer)
    for a, b in zip(P[:-1], P[1:]):
        for k in (.42, .86): tube([a + [0, h * k, .08], (a + b) / 2 + [0, h * k - .03, .1], b + [0, h * k, .08]], .062, m, 6, layer=layer)
def balloonish(): pass

@world
def meadow():
    haze = (0xa9d8fb, 30, 300); reset(ambient=0x8fa8f4, amb=.86, sun=0xfff2d2, sun_e=3.3)
    gm, lf, tk = mat(attr=1, haze=haze, toon=.97, smooth=.1), mat(attr=1, haze=haze, emit=1.0), mat(0xb07c58, haze=haze)
    path = curve([(1.5, -6.5, .3), (.6, -9, 1.9), (-5, -17, 1.6), (3.5, -27, 1.3), (12, -40, 1.5), (4, -58, 1.6), (9, -75, 1.8)]); river = curve([(-90, -48, 5), (-46, -50, 5.0), (-26, -58, 6.5), (-13, -80, 9), (20, -108, 14), (80, -118, 18)])
    def h(x, z):
        far = np.clip((-z - 6) / 30, 0, 1); y = FL + far * (fbm(np.stack([x, z], -1) * .035 + 7, 3) - .5) * 6.5; y += np.clip((np.abs(x) - 11) / 16, 0, 1) ** 1.5 * 3.4 * np.exp(-np.square((z + 14) / 20)); y += 8.5 * np.exp(-((x - 20) ** 2 + (z + 58) ** 2) / 230) + 5.5 * np.exp(-((x + 40) ** 2 + (z + 72) ** 2) / 420)
        y += np.clip((-z - 90) / 90, 0, 1) * (6 + 20 * fbm(np.stack([x, z], -1) * .014 + 3, 4)); d = road(x, z, river, 1); y -= 4.4 * np.exp(-d ** 2 * .55) * (z < -30); return y
    def gcol(x, z, y):
        n = fbm(np.stack([x, z], -1) * .11, 3)[:, None]; c = lin(0x79d650) + (lin(0xb6ee66) - lin(0x79d650)) * np.clip((n - .32) * 2.6, 0, 1); d = road(x, z, path, 1); e = d + (vnoise(np.stack([x, z], -1) * 1.7) - .5) * .35; k = np.clip((1.0 - e) * 5, 0, 1)[:, None]; dirt = lin(0xf0d49a) + (lin(0xdcb377) - lin(0xf0d49a)) * (fbm(np.stack([x, z], -1) * .8, 2)[:, None] > .52); return c * (1 - k) + dirt * k
    ground(h, gm, col=gcol, n=(700, 760))
    # water, far hills and snow peaks
    wz = np.linspace(-200, -20, 160); wx = np.linspace(-150, 150, 160); GX, GZ = np.meshgrid(wx, wz, indexing='ij'); n = fbm(np.stack([GX.ravel() * .18, GZ.ravel() * .6], -1), 3)[:, None]; a = np.arange(160 * 160).reshape(160, 160); f = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4)
    obj(np.stack([GX.ravel(), np.full(GX.size, -4.3) + np.clip((-GZ.ravel() - 60) / 60, 0, 1) * 1.6, GZ.ravel()], -1), f, mat(attr=1, emit=.92, haze=haze), kind='water', col=np.where(n > .60, lin(0xd9f6ff), np.where(n > .50, lin(0x7fd6f5), lin(0x49b3ea))))
    def peaks(z, h0, seed, c, snow, n=420, wide=420):
        X = np.linspace(-wide, wide, n); prof = h0 * (.28 + 1.0 * np.abs(fbm(np.stack([X * .012, 0 * X + seed], -1), 5) - .5) * 2.6); v = []; cols = []
        rows = 26
        for j in range(rows):
            u = j / (rows - 1); yy = FL + prof * u ** .9 * (1 + .0 * u); zz = z + (1 - u) * h0 * .9 + (fbm(np.stack([X * .05, 0 * X + u * 3 + seed], -1), 4) - .5) * h0 * .8; v.append(np.stack([X + (fbm(np.stack([X * .04 + 5, 0 * X + u * 2], -1), 3) - .5) * h0 * .25, yy, zz], -1)); sn = (yy + (fbm(np.stack([X * .06, 0 * X + u * 4], -1), 3) - .5) * h0 * .5 > FL + h0 * snow)[:, None]; cols.append(np.where(sn, lin(0xffffff), lin(c)))
        v = np.stack(v, 1).reshape(-1, 3); a = np.arange(n * rows).reshape(n, rows); obj(v, np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4), mat(attr=1, toon=.8, smooth=.04, haze=(0xa9d8fb, 120, 620, .72)), col=np.concatenate([c_[:, None] for c_ in cols], 1).reshape(-1, 3), smooth=False)
    peaks(-430, 120, 3, 0x7f8fc8, .52); peaks(-300, 48, 11, 0x5fa57e, 9)
    # the big tree and its friends
    G = [0x1f7a4a, 0x33a04f, 0x63c84f, 0xb0ea5c]; P_ = [0xd6457c, 0xf2719f, 0xffa3c0, 0xffd9e2]; Y_ = [0xe0962a, 0xf6b83a, 0xffd85c, 0xfff0a0]; D_ = [0x155f52, 0x1f8060, 0x38a566, 0x7fd36a]
    tree(-14.5, -9, FL, 12.5, 5.2, G, lf, tk, 1, 42000, .27, layer=1); tree(-22, -17, FL + 1.5, 11, 4.4, P_, lf, tk, 2, 26000, .28, layer=1); tree(16.5, -11, FL + .3, 11, 4.4, P_, lf, tk, 5, 36000, .25, layer=1); tree(24, -20, FL + 2, 13, 5.0, G, lf, tk, 6, 26000, .30, layer=1)
    g = np.random.default_rng(12)
    for i in range(46):
        z = -28 - g.uniform(0, 1) ** 1.2 * 90; x = g.uniform(-1, 1) * (abs(z) * .95 + 14)
        if road(np.array([x]), np.array([z]), path, 1)[0] < 2.6 or road(np.array([x]), np.array([z]), river, 1)[0] < 1.6 or (abs(x - 19) < 7 and -64 < z < -30): continue
        y = h(np.array([x]), np.array([z]))[0]; s = g.uniform(5, 8.5); tree(x, z, y, s, s * .42, [G, G, D_, D_, Y_, P_][g.integers(6)], lf, tk, 20 + i, 2600, .42 + abs(z) * .003)
    bush = lambda x, z, s, c, i: leaves([((x + dx * s, h(np.array([x + dx * s]), np.array([z]))[0] + .25 * s, z + dz * s), np.array([.8, .62, .7]) * s * k) for dx, dz, k in ((0, 0, 1), (.8, .1, .75), (-.8, .15, .8), (.3, .5, .6))], int(4200 * s), .16, c, lf, seed=60 + i, layer=int(z > -18))
    for i, (x, z, s, c) in enumerate([(-11.2, -5.5, 1.1, D_), (-17.5, -6.5, 1.5, G), (12.8, -7.5, 1.2, D_), (18.5, -7, 1.4, G), (-9.5, -14, 1.1, G), (10.5, -16, 1.3, Y_), (-15, -24, 1.6, D_), (17, -27, 1.6, G)]): bush(x, z, s, c, i)
    for i, (x, z, s) in enumerate([(-10.2, -8.2, .95), (-12.0, -6.6, .55), (11.0, -10.5, 1.15), (12.7, -9.2, .6), (-19, -11, 1.4), (7.4, -21, .7), (-8, -26, .9), (20, -13, 1.2)]): rock((x, h(np.array([x]), np.array([z]))[0] + s * .25, z), s, mat(attr=1, haze=haze), i, layer=int(z > -18))
    print('hub', windmill(20, -58, h(np.array([20.]), np.array([-58.]))[0] - .3, 1.75))
    forest = lambda x, z, n, c, seed: [leaves([(p + [0, s_ * .5, 0], np.array([1, .95, 1]) * s_) for p, s_ in ((np.array([x + g.uniform(-1, 1) * n * 1.5, 0, z + g.uniform(-3, 3)]), g.uniform(1.4, 2.6)) for _ in range(n)) for p in [np.array([p[0], h(p[:1], p[2:])[0], p[2]])]], 1500 * n, .5, c, lf, seed=seed)]
    for i, (x, z, n, c) in enumerate([(-34, -88, 8, D_), (-14, -104, 9, G), (12, -112, 9, D_), (36, -96, 9, G), (58, -90, 10, D_), (-62, -96, 10, D_), (-6, -122, 8, D_), (30, -126, 9, D_)]): forest(x, z, n, c, 200 + i)
    for i, (x, z, s, r, ry) in enumerate([(14.5, -47, 1.15, 0xe8553f, .5), (-2.5, -66, 1.3, 0x3f8fd0, -.3), (17, -68, 1.3, 0xf0a030, .2), (-31, -44, 1.2, 0xe8553f, .5), (-37, -52, 1.2, 0x3f8fd0, .2)]): cottage(x, z, h(np.array([x]), np.array([z]))[0] - .1, s, r, ry)
    fence([(x, h(np.array([float(x)]), np.array([z]))[0], z) for x, z in ((-24, -13), (-21.4, -13.4), (-18.8, -13.9), (-16.2, -14.6), (-13.6, -15.6), (-11.2, -17.0), (-9.2, -18.8))], mat(0xd9a877, haze=haze), layer=1); fence([(x, h(np.array([float(x)]), np.array([z]))[0], z) for x, z in ((8.8, -15.5), (11.2, -14.6), (13.8, -14.2), (16.4, -14.4), (19, -15.0), (21.6, -16))], mat(0xd9a877, haze=haze), layer=1)
    # grass: a mown stage, longer tufts round it, fading to colour alone in the distance
    onroad = lambda x, z: road(x, z, path, 1) < 1.05
    P = scatter(150000, None, (-45, 12), 1, lambda x, z: np.where(np.hypot(x / 10.5, (z + 1) / 7) < 1, .5, .9), lambda x, z: onroad(x, z)); r = np.hypot(P[:, 0] / 10.5, (P[:, 1] + 1) / 7); grass(P, h(P[:, 0], P[:, 1]), np.where(r < 1, .10, .20 + .30 * np.clip(r - 1, 0, 1)) * (1 + .5 * fbm(P * .3, 2)), [0x5dbd42, 0x7ed84e, 0xa8ea5c, 0xd2f77a], gm, .03)
    for c, seed, n in ((0xffffff, 5, 900), (0xffd84a, 6, 700), (0xff7fae, 7, 800), (0xa98bff, 8, 600), (0xff6a4a, 9, 350)):
        P = scatter(n * 5, None, (-40, 7), seed, lambda x, z: (vnoise(np.stack([x, z], -1) * .22 + seed * 9) > .62) * .9 * (np.hypot(x / 9.6, (z + 1) / 6) > 1), onroad); y = h(P[:, 0], P[:, 1]); gg = np.random.default_rng(seed); n_ = len(P); H = gg.uniform(.22, .5, n_); C = np.stack([P[:, 0], y + H, P[:, 1]], -1); v, f, col = [], [], []
        for k in range(5): a = k / 5 * 2 * np.pi; d = np.stack([np.cos(a) * np.ones(n_), np.sin(a) * .85 * np.ones(n_), -np.sin(a) * .5 * np.ones(n_)], -1) * .098; e = np.stack([-np.sin(a) * np.ones(n_), np.cos(a) * .85 * np.ones(n_), -np.cos(a) * .5 * np.ones(n_)], -1) * .062; v += [C, C + d * .6 + e, C + d, C + d * .6 - e]
        V_ = np.stack(v, 1).reshape(-1, 3); F_ = np.arange(len(V_)).reshape(-1, 4); obj(V_, F_, mat(c, emit=.96, haze=haze), layer=0); m2 = np.stack([C + [0, .03, .05] + np.array(o) * .032 for o in ((-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0))], 1).reshape(-1, 3); obj(m2, np.arange(len(m2)).reshape(-1, 4), mat(0xffb42a if c != 0xffd84a else 0xb5651d, emit=1.0))

if __name__ == '__main__':
    name = sys.argv[1]; scale = float(sys.argv[2]) if len(sys.argv) > 2 else 1; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 48; out = sys.argv[4] if len(sys.argv) > 4 else '/tmp/worlds'; os.makedirs(out, exist_ok=True)
    W[name](); bake(name, out, 4096, scale, spp)
