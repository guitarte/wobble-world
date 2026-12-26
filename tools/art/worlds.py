"""Paints the backdrops. python3 tools/art/worlds.py meadow [scale] [samples] [out folder]
Each world gives a `far` painting (everything past the stage, sky left clear) and may add a `near` one
(framing pieces close to the stage, clear elsewhere) so the layers slide against each other."""
from kit import *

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
    for i, (x, z, s, r, ry) in enumerate([(14.5, -47, 1.15, 0xe8553f, .5), (-2.5, -66, 1.3, 0x3f8fd0, -.3), (17, -68, 1.3, 0xf0a030, .2), (-23, -74, 1.4, 0xe8553f, .5)]): cottage(x, z, h(np.array([x]), np.array([z]))[0] - .1, s, r, ry)
    fence([(x, h(np.array([float(x)]), np.array([z]))[0], z) for x, z in ((-24, -13), (-21.4, -13.4), (-18.8, -13.9), (-16.2, -14.6), (-13.6, -15.6), (-11.2, -17.0), (-9.2, -18.8))], mat(0xd9a877, haze=haze), layer=1); fence([(x, h(np.array([float(x)]), np.array([z]))[0], z) for x, z in ((8.8, -15.5), (11.2, -14.6), (13.8, -14.2), (16.4, -14.4), (19, -15.0), (21.6, -16))], mat(0xd9a877, haze=haze), layer=1)
    # grass: a mown stage, longer tufts round it, fading to colour alone in the distance
    onroad = lambda x, z: road(x, z, path, 1) < 1.05
    q_ = np.random.default_rng(21); ang, rad = q_.uniform(0, 2 * np.pi, 84000), np.sqrt(q_.uniform(0, 1, 84000)) * 1.03; L = np.stack([np.cos(ang) * rad * 10.5, np.sin(ang) * rad * 7 - 1], -1); L = L[(L[:, 1] < 8) & ~onroad(L[:, 0], L[:, 1])]; tuft = np.clip((fbm(L * .9, 3) - .56) * 7, 0, 1); grass(L, h(L[:, 0], L[:, 1]), .10 + .10 * tuft, [0x6ccb47, 0x82da4e, 0x9ce657, 0xbaf064], gm, .03, seed=22) # the lawn: thick, short, with softer tufts
    P = scatter(150000, None, (-45, 12), 1, lambda x, z: np.where(np.hypot(x / 10.5, (z + 1) / 7) < 1, .0, .9), lambda x, z: onroad(x, z)); r = np.hypot(P[:, 0] / 10.5, (P[:, 1] + 1) / 7); grass(P, h(P[:, 0], P[:, 1]), np.where(r < 1, .055, .20 + .30 * np.clip(r - 1, 0, 1)) * (1 + .5 * fbm(P * .3, 2)), [0x5dbd42, 0x7ed84e, 0xa8ea5c, 0xd2f77a], gm, .03)
    for c, seed, n in ((0xffffff, 5, 900), (0xffd84a, 6, 700), (0xff7fae, 7, 800), (0xa98bff, 8, 600), (0xff6a4a, 9, 350)):
        P = scatter(n * 5, None, (-40, 3.2), seed, lambda x, z: (vnoise(np.stack([x, z], -1) * .22 + seed * 9) > .62) * .9 * (np.hypot(x / 9.6, (z + 1) / 6) > 1), onroad); y = h(P[:, 0], P[:, 1]); gg = np.random.default_rng(seed); n_ = len(P); H = gg.uniform(.22, .5, n_); C = np.stack([P[:, 0], y + H, P[:, 1]], -1); v, f, col = [], [], []
        for k in range(5): a = k / 5 * 2 * np.pi; d = np.stack([np.cos(a) * np.ones(n_), np.sin(a) * .85 * np.ones(n_), -np.sin(a) * .5 * np.ones(n_)], -1) * .098; e = np.stack([-np.sin(a) * np.ones(n_), np.cos(a) * .85 * np.ones(n_), -np.cos(a) * .5 * np.ones(n_)], -1) * .062; v += [C, C + d * .6 + e, C + d, C + d * .6 - e]
        V_ = np.stack(v, 1).reshape(-1, 3); F_ = np.arange(len(V_)).reshape(-1, 4); obj(V_, F_, mat(c, emit=.96, haze=haze), layer=0); m2 = np.stack([C + [0, .03, .05] + np.array(o) * .032 for o in ((-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0))], 1).reshape(-1, 3); obj(m2, np.arange(len(m2)).reshape(-1, 4), mat(0xffb42a if c != 0xffd84a else 0xb5651d, emit=1.0))

@world
def reef():
    haze = (0x1c9ad6, 20, 100, .93); reset(ambient=0x6fb4f0, amb=.95, sun=0xfffbe8, sun_e=3.0, sun_dir=(-.25, .9, .40), soft=.03); g = np.random.default_rng(4)
    gm, cm, em = mat(attr=1, haze=haze, toon=.97, smooth=.1), mat(attr=1, haze=haze, toon=.9, smooth=.05), mat(attr=1, haze=haze, emit=.95)
    def h(x, z): r = np.hypot(x / 10.5, (z + 1) / 7.5); k = np.clip(r - 1, 0, 1); return FL + k * (.10 * np.sin(x * 1.6 + z * 2.6 + 2 * fbm(np.stack([x, z], -1) * .3, 2)) + (fbm(np.stack([x, z], -1) * .09 + 4, 3) - .5) * 3.2) + np.clip((np.abs(x) - 12) / 16, 0, 1) ** 1.4 * 3.2 + np.clip((-z - 26) / 50, 0, 1) * 8 * fbm(np.stack([x, z], -1) * .05, 3)
    def scol(x, z, y):
        p = np.stack([x, z], -1); return lin(0xffeab8) + (lin(0xf0cd8e) - lin(0xffeab8)) * np.clip((np.sin(z * 4.6 + x * .8 + 5 * fbm(p * .35, 2)) - .2) / .7, 0, 1)[:, None] * .5
    ground(h, gm, col=scol, n=(760, 820), z=(-150, 14))
    H = lambda x, z: h(np.array([float(x)]), np.array([float(z)]))[0]
    RK = (0x6a6fa8, 0x4f5590, 0x8f8fd0)
    def spire(x, z, s, hgt, seed, layer=0, arch=None): # wave-worn rock with shelves of coral
        q = np.random.default_rng(seed); pts = [(q.uniform(-.5, .5) * s, i / 6 * hgt, q.uniform(-.3, .3) * s) for i in range(7)] if arch is None else arch; pts = sdf.bez(np.array(pts), 9) if arch is None else np.array(arch, float); E = [sdf.ell((p[0], p[1], p[2]), (s * (1.25 - .75 * i / 9) * q.uniform(.85, 1.2) if arch is None else s, hgt / 9 * 1.35 if arch is None else s * .9, s * .95)) for i, p in enumerate(pts)]
        def f(p):
            d = E[0](p)
            for e in E[1:]: d = sdf.smin(d, e(p), .22 * s)
            t = p[:, 1] / s * 2.6 + (fbm(p / s * .8, 2) - .5) * 1.6; ledge = np.abs(t - np.round(t)) # level shelves worn into the stone
            return d + (fbm(p / s * 1.5 + seed, 3) - .5) * .55 * s + (.5 - ledge) * .30 * s
        lo = pts.min(0) - s * 1.9; hi = pts.max(0) + s * 1.9
        def col(v, n): t = fbm(v / s * 1.1 + 3, 3)[:, None]; b = lin(RK[0]) + (lin(RK[1]) - lin(RK[0])) * (t > .5) + 0; k = ((n[:, 1] > .35) & (t[:, 0] > .40))[:, None]; c = np.array([lin(0xff7fa6), lin(0xffb14a), lin(0x9ad66a)])[(vnoise(v / s * .8 + seed, 5) * 2.99).astype(int)]; return np.where(k, c, b)
        return clay(f, tuple(lo), tuple(hi), max((hi - lo).max() / 70, .05), cm, 26000, (x, H(x, z) - .3 * s, z), 1, col, layer)
    spire(-19, -17, 2.6, 13, 1, 1); spire(21, -20, 3.0, 15, 2, 1); spire(-30, -34, 4.2, 20, 3); spire(33, -40, 4.6, 24, 4); spire(-13, -48, 3.6, 13, 5); spire(12, -62, 5, 20, 6); spire(-44, -60, 6, 30, 7); spire(50, -66, 6, 26, 8); spire(-2, -82, 6, 15, 9)
    spire(0, -39, 1.9, 9, 12, 0, [(-9.6 + 9.8 * (1 - math.cos(t)), 11.5 * math.sin(t) ** .8 - 1, .6 * math.sin(3 * t)) for t in np.linspace(0, math.pi, 17)])
    # corals, each a small sculpture
    PAL = [(0xff5f8d, 0xffa9c0), (0xff8a3a, 0xffd08a), (0xa06bff, 0xd9bcff), (0xffc629, 0xfff0a0), (0x23cdb4, 0xa6f5e0), (0xff6a5a, 0xffc0a6)]
    def branch(x, z, s, c, seed, layer): # staghorn: tubes that fork and end in pale tips
        q = np.random.default_rng(seed); y = H(x, z) - .1
        def grow(p, d, l, r, k):
            e = p + d * l; b = (p + e) / 2 + q.normal(size=3) * l * .08; P = sdf.bez(np.array([p, b, e]), 7); o = tube(P, r, cm, 9, r * .72, layer=layer, col=None); me = o.data; a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); t = np.repeat(np.linspace(0, 1, 7), 9)[:, None] if k == 0 else np.zeros((63, 1)); cc = np.ones((63, 4), np.float32); cc[:, :3] = lin(c[0]) + (lin(c[1]) - lin(c[0])) * np.clip(t * 1.6 - .4, 0, 1); a.data.foreach_set('color', cc.ravel())
            if k == 0: v = sdf.ell((0, 0, 0), (r * .74,) * 3); lathe([(r * .73 * math.cos(u), r * .73 * math.sin(u)) for u in np.linspace(0, np.pi / 2, 5)], mat(c[1], haze=haze), e, 9, layer, rot=_aim(d)); return
            for _ in range(2 + (q.uniform() < .55)): nd = d + q.normal(size=3) * .55 + [0, .22, 0]; grow(e, nd / np.linalg.norm(nd), l * q.uniform(.68, .88), r * .74, k - 1)
        for i in range(5): a = i / 5 * 6.28 + q.uniform(0, 1); d = np.array([math.cos(a) * .7, 1, math.sin(a) * .5]); grow(np.array([x + math.cos(a) * .15 * s, y, z + math.sin(a) * .15 * s]), d / np.linalg.norm(d), .62 * s, .115 * s, 2)
    def _aim(d): d = d / np.linalg.norm(d); a = np.cross([0, 1, 0], d); s_, c_ = np.linalg.norm(a), d[1]; K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + K + K @ K * ((1 - c_) / max(s_ * s_, 1e-9))
    def pipes(x, z, s, c, seed, layer):
        q = np.random.default_rng(seed); y = H(x, z) - .2
        for i in range(8): a = i * 2.4; r = .26 * s * q.uniform(.7, 1.2); l = s * q.uniform(.8, 2.0); o = math.sqrt(i / 8) * .75 * s; R = _aim(np.array([math.cos(a) * .32, 1, math.sin(a) * .25])); at = (x + math.cos(a) * o, y, z + math.sin(a) * o * .7); lathe([(r * .7, 0), (r * .78, l * .5), (r * .95, l * .9), (r * 1.15, l), (r * 1.02, l * 1.02), (r * .82, l * .97), (r * .7, l * .6)], cm, at, 18, layer, rot=R, col=lambda v, l=l: np.where((v[:, 1:2] > l * .90), lin(c[1]), lin(c[0])) * 1.0); lathe([(0, l * .80), (r * .84, l * .80)], mat(0x3a1550, haze=haze), at, 12, layer, rot=R)
    def brain(x, z, s, c, layer): 
        e = sdf.ell((0, 0, 0), (1, .78, .95)); return clay(lambda p: e(p) + .05 * np.sin(14 * vnoise(p * 1.9, 3) * 2.2), (-1.2,) * 3, (1.2,) * 3, .035, cm, 22000, (x, H(x, z) + .25 * s, z), s, lambda v, n: np.where((np.sin(14 * vnoise(v / 1.0 * 1.9, 3) * 2.2) < -.1)[:, None], lin(c[1]), lin(c[0])), layer)
    def fan(x, z, s, c, seed, layer, ry=0): # sea fan: a flat net of veins
        q = np.random.default_rng(seed); y = H(x, z) - .1; R = sdf.ry(ry)
        def grow(p, a, l, r, k):
            e = p + np.array([math.sin(a) * l, math.cos(a) * l, q.normal() * .04 * s]); tube(np.array([p, (p + e) / 2 + [math.cos(a) * .03 * l, 0, 0], e]) @ R.T + [x, y, z], r, mat(c[0], haze=haze), 6, r * .75, layer=layer)
            if k: [grow(e, a + d + q.normal() * .06, l * q.uniform(.78, .92), r * .74, k - 1) for d in (-.36, .05, .40)[:3 if k > 2 else 2]]
        grow(np.zeros(3), 0, .42 * s, .075 * s, 5)
    def anem(x, z, s, c, seed, layer):
        q = np.random.default_rng(seed); y = H(x, z); lathe([(.5 * s, 0), (.42 * s, .35 * s), (.52 * s, .5 * s), (0, .5 * s)], mat(c[0], haze=haze), (x, y - .05, z), 18, layer)
        for i in range(46): a = i * 2.4; o = math.sqrt(i / 46) * .5 * s; d = np.array([math.cos(a) * o * 1.5, .75 * s * q.uniform(.75, 1.1), math.sin(a) * o * 1.5]); p = np.array([x + math.cos(a) * o, y + .45 * s, z + math.sin(a) * o]); ob = tube(sdf.bez(np.array([p, p + d * [.2, .7, .2], p + d + [.12 * s, 0, 0]]), 6), .055 * s, mat(c[1], haze=haze), 7, .062 * s, layer=layer); ob['kind'] = 'sway'
    def weed(x, z, l, c, seed, layer, n=7):
        q = np.random.default_rng(seed); y = H(x, z)
        for i in range(n):
            a = q.uniform(0, 6.28); b = np.array([x + math.cos(a) * .5, y - .1, z + math.sin(a) * .4]); t = np.linspace(0, 1, 16); L = l * q.uniform(.6, 1.1); ph = q.uniform(0, 6.28); P = b + np.stack([np.sin(t * 5 + ph) * .35 * t + .25 * t, t * L, np.cos(t * 4 + ph) * .2 * t], -1); w = .17 * np.sin(np.pi * np.clip(t * .92 + .08, 0, 1)) ** .6 * (1 + .25 * np.sin(t * 40)); v = np.stack([P - [1, 0, 0] * w[:, None], P + [1, 0, 0] * w[:, None]], 1).reshape(-1, 3); f = [[2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2] for k in range(15)]; tt = np.repeat(t, 2)[:, None]; obj(v, f, em, col=lin(c[0]) + (lin(c[1]) - lin(c[0])) * tt, layer=layer, kind='sway')
    kinds = [branch, pipes, None, fan, anem]
    spots = [(-11.5, -4.5, 1.5, 0, 0), (-14.5, -7.5, 1.7, 1, 2), (-9.6, -9.5, 1.1, 2, 1), (-17.5, -5, 1.7, 4, 3), (-12.8, -11.5, 1.8, 3, 0), (-8.2, -13.5, .95, 0, 4), (-20, -10, 2.0, 0, 5), (12.0, -5.2, 1.5, 1, 1), (15.0, -8, 1.8, 0, 2), (10.2, -10.5, 1.2, 4, 0), (18, -5.5, 1.8, 2, 3), (13.4, -13, 1.9, 3, 5), (8.4, -15, 1.0, 1, 4), (21, -11, 2.0, 0, 0), (-6.5, -20, 1.2, 2, 5), (6.2, -22, 1.3, 0, 1), (-16, -22, 2.2, 1, 1), (17, -25, 2.4, 0, 3), (-10, -28, 2.0, 0, 2), (10, -31, 2.2, 1, 5), (-24, -26, 2.6, 0, 1), (26, -27, 2.6, 1, 0), (1.5, -27, 1.0, 4, 3)]
    for i, (x, z, s, k, c) in enumerate(spots):
        l = int(z > -17)
        if k == 2: brain(x, z, s, PAL[c], l)
        elif k == 3: fan(x, z, s * 1.6, PAL[c], i, l, .3 * (1 if x < 0 else -1))
        else: kinds[k](x, z, s, PAL[c], i + 50, l)
    for i, (x, z, l) in enumerate([(-15.8, -12, 7), (-22, -14, 9), (-10.6, -16, 4.6), (17.2, -12.5, 7.5), (24, -15, 9), (11.8, -18, 5), (-27, -20, 10), (29, -22, 11), (-7, -33, 6), (15, -36, 8), (-19, -38, 10), (24, -44, 12), (4.5, -45, 6)]): weed(x, z, l, [(0x118a72, 0x7fe08a), (0x1c7f9a, 0x69e0c4), (0x7a4bb0, 0xe59bff)][i % 3], i, int(z > -17), 9)
    for i, (x, z, s) in enumerate([(-10.4, -6.8, .7), (11, -7.2, .8), (-16, -9.8, 1.1), (17, -9.5, 1.2), (-7, -17, .8), (7.2, -12, .6), (4, -33, 1.4), (-4, -30, 1.1)]): rock((x, H(x, z) + s * .2, z), s, cm, i + 5, int(z > -17), cols=RK, moss=None)
    for i in range(64): # a crowd of smaller ones between the big pieces
        z = -5 - g.uniform(0, 1) ** 1.3 * 34; w = 8.6 + max(0, -z - 5) * .30; x = (1 if i % 2 else -1) * g.uniform(w - (4.5 if z < -14 else 0), w + 15); s = g.uniform(.45, 1.0) * (1 + max(0, -z - 10) * .025); c = PAL[g.integers(6)]; k = g.integers(4); l = int(z > -17); [lambda: branch(x, z, s, c, 300 + i, l), lambda: pipes(x, z, s * .8, c, 300 + i, l), lambda: anem(x, z, s * .8, c, 300 + i, l), lambda: brain(x, z, s * .7, c, l)][k]()
    P = scatter(26000, None, (-46, 3), 2, lambda x, z: (vnoise(np.stack([x, z], -1) * .28 + 3) > .60) * .95 * (np.hypot(x / 10.6, (z + 1) / 7.6) > 1)); gr = grass(P, h(P[:, 0], P[:, 1]), .62, [0x1a9a86, 0x3cc49a, 0x7fe6a0, 0x57d0c0], gm, .05); gr['kind'] = 'sway'
    for i in range(22): # soft corals like little bushes
        z = -5.5 - g.uniform(0, 1) * 22; x = (1 if i % 2 else -1) * g.uniform(9.4 + max(0, -z - 8) * .2, 24); s = g.uniform(.5, 1.1); c = PAL[g.integers(6)]; leaves([((x + a * s, H(x, z) + b * s, z), np.array([.62, .55, .6]) * s) for a, b in ((0, .5), (.55, .3), (-.5, .35), (.1, .85))], int(1500 * s), .11, [c[0], c[0], c[1], c[1]], em, seed=i, layer=int(z > -17), shape='round')
    # starfish, shells and pebbles on the sand
    for i in range(26):
        a = g.uniform(0, 6.28); r = g.uniform(1.0, 1.6); x, z = math.cos(a) * 10.5 * r, -1 + math.sin(a) * 7.5 * r
        if z > 8: continue
        y = H(x, z); c = PAL[g.integers(6)]
        if i % 3 == 0: t = np.arange(10) / 10 * 6.283 + g.uniform(0, 1); rr = np.where(np.arange(10) % 2, .13, .34); v = np.concatenate([[[x, y + .10, z]], np.stack([x + np.cos(t) * rr, np.full(10, y + .02), z + np.sin(t) * rr], -1)]); obj(v, [[0, 1 + (k + 1) % 10, 1 + k] for k in range(10)], mat(c[0], haze=haze), smooth=False)
        else: rock((x, y + .02, z), g.uniform(.10, .22), cm, i, 0, tris=900, cols=(0xf4e6d0, 0xd9b8c8, 0xffffff), moss=None)

@world
def sunset():
    haze = (0xff9d7a, 24, 250, .86); reset(ambient=0x8a62c8, amb=.78, sun=0xffc890, sun_e=3.1, sun_dir=(-.55, .42, .36), soft=.03); g = np.random.default_rng(6); S = bpy.context.scene; S.cycles.max_bounces = 4
    gm, lf, tk, vc = mat(attr=1, haze=haze, toon=.95, smooth=.08), mat(attr=1, haze=haze, emit=1.0), mat(0x7a4256, haze=haze), mat(attr=1, haze=haze, toon=.9); rd, dkw, wh, gd = mat(0xe0453f, haze=haze), mat(0x5a2c48, haze=haze), mat(0xffe6cf, haze=haze), mat(0xffc84a, haze=haze)
    pond = lambda x, z: np.minimum(np.hypot((x + 9) / 15, (z + 28) / 9.0), np.minimum(np.hypot((x - 9) / 14, (z + 29) / 8.5), np.hypot((x - 26) / 17, (z + 38) / 11))) + (vnoise(np.stack([x, z], -1) * .35, 4) - .5) * .28
    path = curve([(.2, -6.8, 1.5), (.6, -12, 1.35), (-.4, -18, 1.25), (0, -21, 1.2)]); path2 = curve([(0, -38, 1.2), (3, -46, 1.4), (-4, -60, 1.6), (4, -80, 2)])
    def h(x, z):
        far = np.clip((-z - 8) / 26, 0, 1) * np.clip((np.maximum(np.abs(x) - 14, (-z - 38) * .8)) / 8, 0, 1); y = FL + far * (fbm(np.stack([x, z], -1) * .045 + 5, 3) - .42) * 5 + np.clip((np.abs(x) - 12) / 14, 0, 1) ** 1.4 * 4.2 * np.exp(-((z + 12) / 18) ** 2) + np.clip((-z - 44) / 60, 0, 1) * 13 * fbm(np.stack([x, z], -1) * .03 + 9, 3); k = np.clip((1.28 - pond(x, z)) / .3, 0, 1); y = y * (1 - k) + (FL - .9) * k; d = np.minimum(road(x, z, path, 1), road(x, z, path2, 1)); q = np.clip((1.7 - d) / .7, 0, 1) * (z > -21); return y * (1 - q) + FL * q
    def gcol(x, z, y):
        p = np.stack([x, z], -1); n = fbm(p * .13, 3)[:, None]; c = lin(0x7ea648) + (lin(0xc6cc5c) - lin(0x7ea648)) * np.clip((n - .36) * 3, 0, 1); d = np.minimum(road(x, z, path, 1), road(x, z, path2, 1)) + (vnoise(p * 1.7) - .5) * .25; k = np.clip((1 - d) * 5, 0, 1)[:, None]; r = np.hypot(x / 10.8, (z + 1) / 7.2) + (vnoise(p * .9, 3) - .5) * .05; k = np.maximum(k, np.clip((1 - r) * 16, 0, 1)[:, None]); rk = np.hypot(x, (z + 1) / .67); s = lin(0xffe6c0) + (lin(0xf3c99c) - lin(0xffe6c0)) * np.clip((np.sin(rk * 11 + 1.4 * fbm(p * .5, 2)) - .1) / .6, 0, 1)[:, None] * .55; return c * (1 - k) + s * k
    ground(h, gm, col=gcol, n=(720, 780)); H = lambda x, z: h(np.array([float(x)]), np.array([float(z)]))[0]
    # raked sand rings on the floor, stone edging and stepping stones
    for r in (10.1, 9.8): a = np.linspace(0, 2 * np.pi, 160); tube(np.stack([np.cos(a) * r, 0 * a + FL - .03, np.sin(a) * r * .67 - 1], -1), .06, mat(0xd99f76, haze=haze), 6)
    for i, a in enumerate(np.linspace(0, 2 * np.pi, 64, endpoint=False)):
        x, z = math.cos(a) * 11.1, math.sin(a) * 7.4 - 1; (rock((x, FL + .02, z), g.uniform(.26, .48), vc, i, 0, tris=900, cols=(0xb48aa8, 0x966f98, 0xe2b8b8), moss=0xc9a24a, squash=.5) if not (abs(x) < 2.0 and z < -6) else None)
    # the pond holds the sky; lily pads and rushes at its edge
    M = bpy.data.materials.new('pond'); M.use_nodes = True; N = M.node_tree.nodes; K = M.node_tree.links; N.clear(); o_ = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); vcn = N.new('ShaderNodeVertexColor'); vcn.layer_name = 'col'; K.new(vcn.outputs[0], e.inputs[0]); gl = N.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03; mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .42; K.new(e.outputs[0], mx.inputs[1]); K.new(gl.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], o_.inputs[0])
    wz = np.linspace(-52, -17, 90); wx = np.linspace(-44, 48, 160); GX, GZ = np.meshgrid(wx, wz, indexing='ij'); n = fbm(np.stack([GX.ravel() * .12, GZ.ravel() * .8], -1), 3)[:, None]; a = np.arange(160 * 90).reshape(160, 90); t = np.clip((GZ.ravel() + 48) / 28, 0, 1)[:, None]; obj(np.stack([GX.ravel(), np.full(GX.size, FL - .34), GZ.ravel()], -1), np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4), M, kind='water', col=(lin(0xffc48a) * (1 - t) + lin(0x7a5ac8) * t) * np.where(n > .56, 1.22, 1.0))
    for i in range(46): x, z = g.uniform(-22, 30), g.uniform(-38, -21); (lathe([(g.uniform(.35, .75), 0), (0, .02)], mat([0x5a8a5a, 0x7aa05a, 0x4a7a62][i % 3], haze=haze), (x, FL - .30, z), 12, sq=(1, .9)) if .78 < pond(np.array([x]), np.array([z]))[0] < .98 else None)
    P = scatter(30000, (-30, 34), (-46, -18), 3, lambda x, z: (np.abs(pond(x, z) - 1.12) < .10) * ((z < -30) | (np.abs(x) > 9)) * (vnoise(np.stack([x, z], -1) * .5) > .5) * .8, lambda x, z: np.abs(x) < 2.6); grass(P, h(P[:, 0], P[:, 1]) - .1, 1.3, [0x7f9a4a, 0xb8b850, 0xe8d068], gm, .045)
    # an arched red bridge over the water
    xs = np.linspace(-1, 1, 25); by = lambda u: FL + .1 + (1 - u * u) * 2.3; bz = lambda u: -29.6 + u * 8.6
    for i in range(24): u = (i + .5) / 24 * 2 - 1; box((0, by(u), bz(u)), (1.9, .10, .34), mat(0xf0665a if i % 2 else 0xe0544c, haze=haze), rx=math.atan2(2 * u * 2.3 / 8.6, 1) * 1.0)
    for sx in (-1.9, 1.9):
        for o, r in ((.0, .16), (.62, .07), (1.15, .13)): tube([[sx, by(u) + o, bz(u)] for u in xs], r, rd, 8)
        for k in range(9): u = (k / 8 * 2 - 1) * .98; box((sx, by(u) + .62, bz(u)), (.12, .74, .12), rd); lathe([(.2, 0), (.2, .1), (.08, .22), (0, .34)], gd, (sx, by(u) + 1.36, bz(u)), 12)
    # a pavilion with swept roofs, stone lanterns, cherry and maple trees
    def roof(x, y, z, w, d, hgt, m, layer=0): # four sides that curl up at the corners
        n = 25; u = np.linspace(-1, 1, n); v = np.linspace(0, 1, 12); 
        for k in range(4):
            U, V = np.meshgrid(u, v, indexing='ij'); ww, dd = (w, d) if k % 2 == 0 else (d, w); q = V ** 1.0; X = U * ww * (1 - q * .86); Z = dd * (1 - q * .86); Y = hgt * (q ** 1.5) + .55 * np.abs(U) ** 5 * (1 - q) ** 2; P = np.stack([X, Y, Z], -1).reshape(-1, 3) @ sdf.ry(k * np.pi / 2).T + [x, y, z]; a = np.arange(n * 12).reshape(n, 12); obj(P, np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4), m, layer=layer); tube(P.reshape(n, 12, 3)[:, 0], .10, gd, 6, layer=layer); [tube(P.reshape(n, 12, 3)[i] + [0, .03, 0], .045, dkw, 5, layer=layer) for i in range(2, n - 1, 2)]
        lathe([(.3, 0), (.42, .3), (.12, .6), (.2, .8), (0, 1.3)], gd, (x, y + hgt, z), 14, layer)
    px, pz = -17, -47; py = H(px, pz); rm = mat(0x3f6f8f, haze=haze); box((px, py + .3, pz), (6.2, .6, 6.2), wh); w_, y_ = 4.6, py + .9
    for lv in range(3):
        for a in (-1, -.34, .34, 1):
            for b in (-1, 1): tube([[px + a * w_, y_, pz + b * w_], [px + a * w_, y_ + 1.6, pz + b * w_], [px + a * w_, y_ + 3.1, pz + b * w_]], .22, rd, 10); tube([[px + b * w_, y_, pz + a * w_], [px + b * w_, y_ + 1.6, pz + a * w_], [px + b * w_, y_ + 3.1, pz + a * w_]], .22, rd, 10)
        box((px, y_ + 1.5, pz), (w_ * .84, 1.5, w_ * .84), wh); [box((px + a * w_, y_ + 1.4, pz + w_ * .86), (w_ * .2, 1.0, .05), mat(0xffe09a, emit=1.0, haze=haze)) for a in (-.52, 0, .52)]; [box((px + a * w_, y_ + 1.4, pz + w_ * .88), (.05, 1.0, .06), dkw) for a in (-.72, -.52, -.32, -.2, 0, .2, .32, .52, .72)]; roof(px, y_ + 3.0, pz, w_ + 2.3, w_ + 2.3, 2.3, rm); y_ += 4.5; w_ *= .74
    def lantern(x, z, s, layer): y = H(x, z) - .05; st = mat(0xb79ab8, haze=haze); [lathe(p_, st, (x, y + a * s, z), 6, layer) for p_, a in (([(.62 * s, 0), (.58 * s, .22 * s), (.24 * s, .30 * s), (.20 * s, 1.2 * s), (.52 * s, 1.36 * s), (.52 * s, 1.5 * s), (0, 1.5 * s)], 0), ([(.80 * s, 0), (.52 * s, .22 * s), (.14 * s, .42 * s), (.16 * s, .56 * s), (0, .70 * s)], 2.08))]; tag(lathe([(.36 * s, 0), (.36 * s, .6 * s), (0, .6 * s)], mat(0xffdf8a, emit=1.05), (x, y + 1.5 * s, z), 6, layer), 'glow'); [box((x + math.cos(a) * .38 * s, y + 1.8 * s, z + math.sin(a) * .38 * s), (.045 * s, .32 * s, .045 * s), st, layer=layer) for a in np.arange(6) / 6 * 2 * np.pi]
    for x, z, s, l in ((-11.6, -6.2, 1.15, 1), (11.8, -6.0, 1.15, 1), (-3.4, -14.5, .95, 1), (3.6, -15.5, .95, 1), (-19, -16, 1.3, 0), (21, -18, 1.3, 0), (4.4, -40, 1.1, 0), (-4.4, -41, 1.1, 0)): lantern(x, z, s, l)
    MP = [0xa82a4a, 0xe0483f, 0xff7a3a, 0xffc05a]; CH = [0xc4507e, 0xf07a9a, 0xffa8b4, 0xffe0d0]; GO = [0xc8762a, 0xf0a030, 0xffc84a, 0xffe890]
    tree(-15.5, -9.5, H(-15.5, -9.5), 12.2, 5.4, MP, lf, tk, 1, 42000, .25, layer=1); tree(17.0, -10, H(17, -10), 11.6, 5.0, CH, lf, tk, 4, 40000, .24, layer=1); tree(25, -19, H(25, -19), 13, 5.4, MP, lf, tk, 7, 26000, .30, layer=1); tree(-25, -18, H(-25, -18), 12, 5, GO, lf, tk, 9, 24000, .30, layer=1)
    for i in range(40):
        z = -40 - g.uniform(0, 1) ** 1.2 * 80; x = g.uniform(-1, 1) * (abs(z) * .95 + 10)
        if pond(np.array([x]), np.array([z]))[0] < 1.3 or abs(x) < 4 or (abs(x - px) < 9 and abs(z - pz) < 9): continue
        s = g.uniform(5.5, 9); tree(x, z, H(x, z), s, s * .42, [MP, CH, GO, MP][g.integers(4)], lf, tk, 20 + i, 2600, .45 + abs(z) * .003)
    for i, (x, z, s, c) in enumerate([(-10.6, -8.4, 1.0, MP), (-17, -5.6, 1.4, GO), (10.8, -8.8, 1.1, GO), (17.4, -5.4, 1.5, MP), (-7.6, -15, 1.0, CH), (8.4, -16.5, 1.2, CH), (13, -20, 1.5, MP), (-14, -21, 1.5, GO)]): l = int(z > -18); leaves([((x + a * s, H(x, z) + .3 * s, z + b * s), np.array([.8, .62, .7]) * s * k) for a, b, k in ((0, 0, 1), (.8, .1, .75), (-.8, .15, .8), (.3, .5, .6))], int(4200 * s), .16, c, lf, seed=70 + i, layer=l)
    for i, (x, z, s) in enumerate([(-9.4, -10.6, .8), (12.8, -8.0, .9), (-13.4, -7.2, .7), (6.4, -18.4, .8), (-6.4, -19, .9), (15, -23, 1.3), (-22, -23, 1.5), (3.6, -22, .6)]): rock((x, H(x, z) + s * .2, z), s, vc, i + 2, int(z > -18), cols=(0xa67fa8, 0x86648f, 0xd9aeb4), moss=0xc9a24a)
    P = scatter(110000, None, (-45, 12), 1, lambda x, z: np.full(len(x), .85), lambda x, z: (np.hypot(x / 11.3, (z + 1) / 7.6) < 1.02) | (pond(x, z) < 1.2) | (road(x, z, path, 1) < 1.08) | (road(x, z, path2, 1) < 1.08)); grass(P, h(P[:, 0], P[:, 1]), .36, [0x5f9a4a, 0x86b04c, 0xb8c858, 0xe6dc78], gm, .032)
    # hills in fading rows, like cut paper, and one tall mountain
    for z, h0, c, seed in ((-150, 22, 0xd9627a, 1), (-200, 34, 0xc9597f, 2), (-260, 50, 0xe07c86, 3), (-330, 72, 0xf09a8c, 4)):
        X = np.linspace(-420, 420, 500); Y = FL + h0 * (.25 + 1.1 * fbm(np.stack([X * .016 + seed * 7, 0 * X], -1), 4)); v = np.concatenate([np.stack([X, Y, 0 * X + z], -1), np.stack([X, 0 * X + FL - 20, 0 * X + z], -1)]); t = np.concatenate([np.ones(500), np.zeros(500)])[:, None]; obj(v, [[i, i + 1, 500 + i + 1, 500 + i] for i in range(499)], mat(attr=1, emit=1.0), col=lin(c) * t + lin(0xffb890) * (1 - t))
    X = np.linspace(-1, 1, 160); prof = 118 * (1 - np.abs(X) ** .78) * (1 + .0 * X); prof = np.minimum(prof, 101 + 2 * np.sin(X * 90)); cx, cz = 62, -420; Yt = FL + prof; 
    n_ = 24; V, C_ = [], []
    for j in range(n_): f = j / (n_ - 1); y = FL + prof * f; V.append(np.stack([cx + X * 150, y, 0 * X + cz], -1)); sn = y > FL + 74 + 9 * np.sin(X * 46) + 5 * np.sin(X * 97 + 1); base = lin(0xb86a98) * f + lin(0xffa890) * (1 - f); C_.append(np.where(sn[:, None], np.where((X < .02 + .05 * np.sin(f * 9))[:, None], lin(0xffeede), lin(0xe8a6bc)), np.where((X < .02 + .05 * np.sin(f * 9))[:, None], base * 1.18, base)))
    a = np.arange(160 * n_).reshape(n_, 160); obj(np.concatenate(V), np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4), mat(attr=1, emit=1.0), col=np.clip(np.concatenate(C_), 0, 1))

@world
def clouds():
    haze = (0xb4dcff, 40, 330, .84); reset(ambient=0x9ab4f8, amb=.90, sun=0xfff3d6, sun_e=3.2, sun_dir=(-.5, .72, .48)); g = np.random.default_rng(10)
    gm, lf, tk, vc = mat(attr=1, haze=haze, toon=.97, smooth=.1), mat(attr=1, haze=haze, emit=1.0), mat(0xb07c58, haze=haze), mat(attr=1, haze=haze, toon=.9); st, stl = mat(0xe9dcc6, haze=haze), mat(0xcdb9a4, haze=haze)
    G = [0x1f7a4a, 0x33a04f, 0x63c84f, 0xb0ea5c]; P_ = [0xd6457c, 0xf2719f, 0xffa3c0, 0xffd9e2]; D_ = [0x155f52, 0x1f8060, 0x38a566, 0x7fd36a]; Y_ = [0xe0962a, 0xf6b83a, 0xffd85c, 0xfff0a0]; V_ = [0x5a4ac0, 0x8a78e8, 0xb8a6ff, 0xe6dcff]
    # the island everyone stands on: turf with a ragged rim, a paved ring in the middle
    edge = lambda a: 1 + .10 * np.sin(a * 3 + .6) + .06 * np.sin(a * 7 + 2) + .025 * np.sin(a * 17)
    nr, na = 90, 420; a = np.linspace(0, 2 * np.pi, na, endpoint=False); rr = np.linspace(0, 1, nr) ** .8; Rg, Ag = np.meshgrid(rr, a, indexing='ij'); E = edge(Ag); X = np.cos(Ag) * Rg * 17.5 * E; Z = np.sin(Ag) * Rg * 12.0 * E - 3.2; flat_ = np.hypot(X / 10.6, (Z + 1) / 7.4); Y = FL + np.clip(flat_ - 1.05, 0, 1) * (fbm(np.stack([X.ravel(), Z.ravel()], -1) * .2, 3).reshape(X.shape) - .35) * 2.2 - .5 * np.clip((Rg - .93) / .07, 0, 1) ** 2
    def tcol(x, z): p = np.stack([x, z], -1); n = fbm(p * .16, 3)[:, None]; return lin(0x79d650) + (lin(0xb6ee66) - lin(0x79d650)) * np.clip((n - .34) * 2.8, 0, 1)
    I = np.arange(nr * na).reshape(nr, na); J = np.roll(I, -1, 1); obj(np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([I[:-1], J[:-1], J[1:], I[1:]], -1).reshape(-1, 4), gm, col=tcol(X.ravel(), Z.ravel()))
    HI = lambda x, z: FL + max(0, min(1, math.hypot(x / 10.6, (z + 1) / 7.4) - 1.05)) * (fbm(np.array([[x, z]]) * .2, 3)[0] - .35) * 2.2
    pv = [mat(c, haze=haze) for c in (0xefe2cc, 0xe2d0b6, 0xf7eddc)]; ringst = lambda r0, r1, n, y, o: [obj(np.concatenate([np.stack([np.cos(b) * r * 1.0, np.full(8, FL + y), np.sin(b) * r * .70 - 1], -1) for r in (r0, r1)]), [[i, i + 1, 8 + i + 1, 8 + i] for i in range(7)], pv[(k * 5 + n) % 3], smooth=False) for k in range(n) for b in [np.linspace((k + .025 + o) / n, (k + .975 + o) / n, 8) * 2 * np.pi]]
    ringst(8.5, 9.7, 40, .03, 0); ringst(7.3, 8.42, 32, .03, .5); ringst(2.5, 3.3, 14, .03, 0); ringst(0, 2.42, 6, .03, 0)
    # the rock under an island: a lathe of crags, darker below
    def isle(x, y, z, r, layer=0, seed=0, trees=1, deep=1.5, fall=False, kind=0):
        q = np.random.default_rng(seed + 40); s = r
        def f(p): u = np.clip((-p[:, 1]) / deep, 0, 1); w = 1.0 * (1 - u) ** .75 + .03; an = np.arctan2(p[:, 2], p[:, 0]); d = np.hypot(p[:, 0], p[:, 2]) - w * (.98 + .10 * np.sin(an * 3 + seed) + .05 * np.sin(an * 7 + seed * 2)); d = np.maximum(d * .7, np.maximum(p[:, 1], -p[:, 1] - deep)); return d + (fbm(p * [4.5, 1.6, 4.5] + seed, 3) - .5) * .26 * (p[:, 1] < -.06)
        clay(f, (-1.35, -deep - .15, -1.35), (1.35, .2, 1.35), .045, vc, 14000, (x, y, z), s, lambda v, n: np.where((v[:, 1:2] > -.10 + .10 * (vnoise(v[:, [0, 2]] * 7, 3)[:, None] - .5)), tcol(v[:, 0] * s + x, v[:, 2] * s + z), np.where(fbm(v * [2, 7, 2] + 3, 2)[:, None] > .5, lin(0xc79a7a), lin(0xa87c70)) * (1 - .35 * np.clip(-v[:, 1:2] / deep, 0, 1))), layer)
        P = np.stack([q.uniform(-1, 1, int(900 * s)), q.uniform(-1, 1, int(900 * s))], -1); P = P[np.hypot(P[:, 0], P[:, 1]) < .95] * s; grass(P + [x, z], np.full(len(P), y - .02), .16 * s ** .5 + .1, [0x5dbd42, 0x7ed84e, 0xa8ea5c, 0xd2f77a], gm, .02 * s ** .5 + .01, layer=layer)
        for k in range(trees): b = k * 2.4 + seed; o = .45 * s * (k > 0); c = [G, P_, D_, Y_, V_][(seed + k) % 5]; hh = s * q.uniform(1.0, 1.5); tree(x + math.cos(b) * o, z + math.sin(b) * o * .7, y - .05, hh, hh * .42, c, lf, tk, seed * 7 + k, 5200, .085 * s + .05, layer)
        if fall: w = .16 * s; fx = x + .42 * s; zf = z + s * .93; t = np.linspace(0, 1, 40); v = np.concatenate([np.stack([fx + sd * w * (1 + .8 * t), y + .02 * s - 3.4 * s * t ** 1.4, zf + .22 * s * np.sin(np.minimum(t * 6, 1.57))], -1) for sd in np.linspace(-1, 1, 14)]); I_ = np.arange(14 * 40).reshape(14, 40); u = np.repeat(np.linspace(0, 1, 14), 40); nn = vnoise(np.stack([u * 9, np.tile(t, 14) * 2.2 + seed], -1))[:, None]; obj(v, np.stack([I_[:-1, :-1], I_[1:, :-1], I_[1:, 1:], I_[:-1, 1:]], -1).reshape(-1, 4)[:, ::-1], mat(attr=1, emit=1.0, haze=haze), col=np.where(nn > .52, lin(0xffffff), lin(0x9fdcff)), layer=layer, kind='fall'); obj(np.array([[fx - w, y + .02 * s, z], [fx + w, y + .02 * s, z], [fx + w, y + .02 * s, zf], [fx - w, y + .02 * s, zf]]), [[3, 2, 1, 0]], mat(0x9fdcff, emit=1.0, haze=haze), layer=layer, kind='water')
    isle(-25, 1.5, -30, 6.2, 0, 1, 3, 1.5, True); isle(24, 5.5, -36, 6.6, 0, 6, 3, 1.6, True); isle(-9, 8.5, -58, 5.6, 0, 2, 2, 1.7); isle(9, 0, -52, 4.0, 0, 3, 2, 1.5); isle(47, 13, -74, 9, 0, 4, 3, 1.5, True); isle(-52, 14, -80, 10, 0, 5, 3, 1.5, True); isle(16, 21, -100, 9, 0, 7, 2, 1.6); isle(-30, 27, -120, 9, 0, 8, 2, 1.7); isle(-3, 1, -110, 8, 0, 9, 3, 1.4); isle(70, 2, -110, 11, 0, 11, 3, 1.4); isle(-78, 0, -110, 11, 0, 12, 3, 1.4)
    # old columns round the back of the stage, an arch, trees at the sides
    def column(x, z, hh, seed, layer, broken=False): y = HI(x, z) - .1; [lathe([(r, 0), (r, t)], pv[k % 3], (x, y + o, z), 20, layer) for k, (r, t, o) in enumerate([(1.0, .34, 0), (.82, .28, .34)])]; n = 26; an = np.arange(n * 2) / (n * 2) * 2 * np.pi; rad = np.where(np.arange(n * 2) % 2, .60, .53); v = np.concatenate([np.stack([np.cos(an) * rad * (1 - .12 * u), np.full(n * 2, .62 + hh * u + (broken and u == 1) * (.34 * np.sin(an + seed) + .10 * np.sin(an * 5 + seed) + .07 * np.sin(an * 11))), np.sin(an) * rad * (1 - .12 * u)], -1) for u in (0, .5, 1)]); f = [[r_ * n * 2 + k, (r_ + 1) * n * 2 + k, (r_ + 1) * n * 2 + (k + 1) % (n * 2), r_ * n * 2 + (k + 1) % (n * 2)] for r_ in range(2) for k in range(n * 2)]; obj(v + [x, y, z], f, st, layer=layer, smooth=False); (obj(np.concatenate([[[x, y + .62 + hh, z]], v[-n * 2:] + [x, y, z]]), [[0, 1 + (k + 1) % (n * 2), 1 + k] for k in range(n * 2)], pv[1], layer=layer, smooth=False) if broken else None); (lathe([(.56, 0), (.86, .3), (.86, .5), (0, .5)], pv[0], (x, y + .62 + hh, z), 20, layer) if not broken else None); return y + .62 + hh + .5
    y1 = column(-5.6, -10.6, 5.4, 1, 1); y2 = column(5.6, -10.6, 5.4, 2, 1); yy = (y1 + y2) / 2; t = np.linspace(0, np.pi, 30); [rbox((0, yy + .32, -10.6), (6.9, .34, .85), .08, pv[2], layer=1), rbox((0, yy + .86, -10.6), (7.3, .20, 1.05), .08, pv[0], layer=1)]; column(-9.4, -9.6, 3.0, 3, 1, True); column(9.6, -9.4, 4.2, 4, 1, True); column(-12.6, -6.8, 1.6, 5, 1, True)
    [leaves([((x + r2.uniform(-.25, .25), yy + 1.12 - d * .34, -9.75 + r2.uniform(-.1, .12)), np.array([.5, .30, .3]) * r2.uniform(.7, 1.25) * (1 - .07 * d))], 420, .12, G, lf, seed=int(x * 7 + 90 + d), layer=1) for r2 in [np.random.default_rng(4)] for x in (-6.7, -6.1, -5.2, -4.2, 2.9, 5.0, 6.4, 6.9) for d in range(int(1 + r2.uniform(0, 1) * 6))]
    tree(-14.4, -7.4, HI(-14.4, -7.4), 10.6, 4.4, P_, lf, tk, 2, 38000, .24, layer=1); tree(14.8, -7.8, HI(14.8, -7.8), 11.2, 4.6, G, lf, tk, 6, 40000, .25, layer=1)
    for i, (x, z, s, c) in enumerate([(-11.4, -5.0, 1.0, D_), (12.0, -5.4, 1.1, Y_), (-8.0, -8.8, .8, G), (7.8, -9.2, .8, P_), (15.4, -3.6, 1.2, D_), (-15.8, -2.6, 1.2, G)]): leaves([((x + a * s, HI(x, z) + .25 * s, z + b * s), np.array([.8, .62, .7]) * s * k) for a, b, k in ((0, 0, 1), (.8, .1, .75), (-.8, .15, .8), (.3, .5, .6))], int(4200 * s), .15, c, lf, seed=60 + i, layer=1)
    for i, (x, z, s) in enumerate([(-10.6, -7.0, .6), (11.0, -7.4, .7), (-3.4, -10.4, .5), (13.4, -4.4, .5), (3.0, -11, .4)]): rock((x, HI(x, z) + s * .2, z), s, vc, i, 1, cols=(0xe2d2bc, 0xc4b2a4, 0xf6ecdc))
    r_ = np.random.default_rng(2); P = np.stack([r_.uniform(-19, 19, 90000), r_.uniform(-16, 9, 90000)], -1); an = np.arctan2((P[:, 1] + 3.2) / 12, P[:, 0] / 17.5); k = (np.hypot(P[:, 0] / 17.5, (P[:, 1] + 3.2) / 12) < edge(an) * .965) & (np.hypot(P[:, 0], (P[:, 1] + 1) / .7) > 9.75); P = P[k]; fl = np.hypot(P[:, 0] / 10.6, (P[:, 1] + 1) / 7.4); y = FL + np.clip(fl - 1.05, 0, 1) * (fbm(P * .2, 3) - .35) * 2.2; grass(P, y, .15 + .20 * np.clip(fl * 2 - 1.9, 0, 1), [0x5dbd42, 0x7ed84e, 0xa8ea5c, 0xd2f77a], gm, .028); inner = np.stack([r_.uniform(-7.4, 7.4, 26000), r_.uniform(-6.2, 4.2, 26000)], -1); rad = np.hypot(inner[:, 0], (inner[:, 1] + 1) / .7); inner = inner[(rad > 3.35) & (rad < 7.25)]; grass(inner, np.full(len(inner), FL), .09, [0x6cc948, 0x7ed84e, 0x9be055], gm, .026)
    # crags under the rim of our own island, seen past its edge
    for i in range(30): b = np.pi + (i + .5) / 30 * np.pi; e = edge(b); rock((math.cos(b) * 17.4 * e, FL - 1.6, math.sin(b) * 11.9 * e - 3.2), g.uniform(1.4, 2.2), vc, i, 0, squash=1.0, tris=2500, cols=(0xc79a7a, 0xa87c70, 0xdab090), moss=None)

from built import *
if __name__ == '__main__':
    name = sys.argv[1]; scale = float(sys.argv[2]) if len(sys.argv) > 2 else 1; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 48; out = sys.argv[4] if len(sys.argv) > 4 else '/tmp/worlds'; os.makedirs(out, exist_ok=True)
    W[name](); bake(name, out, 4096, scale, spp)
