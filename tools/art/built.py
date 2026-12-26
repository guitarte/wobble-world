"""The worlds people made: a city at night, a moon base, a concert stage and a giant playroom."""
from kit import *

def glyph(at, s, m, seed, ry=0, layer=0, kind='glow', thick=.09):
    """an invented sign letter: strokes on a little grid, no real script"""
    g = np.random.default_rng(seed); R = sdf.ry(ry); P = [(a, b) for a in (-.5, 0, .5) for b in (-.7, 0, .7)]; at = np.array(at, float)
    for i in range(g.integers(3, 6)):
        a = P[g.integers(9)]; n = [q for q in P if (abs(q[0] - a[0]) + abs(q[1] - a[1])) in (.5, .7, 1.0, 1.4)]; b = n[g.integers(len(n))]
        tube(np.array([[a[0], a[1], 0], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [b[0], b[1], 0]]) @ R.T * s + at, thick * s, m, 8, layer=layer)['kind'] = kind
def ringm(at, r, t, m, n=40, ry=0, rx=0, layer=0, kind=None, a0=0, a1=2 * np.pi):
    a = np.linspace(a0, a1, n); o = tube(np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a], -1) @ sdf.ry(ry).T @ sdf.rx(rx).T + np.array(at, float), t, m, 10, layer=layer)
    if kind: o['kind'] = kind
    return o

@world
def neon():
    haze = (0x55288f, 15, 130, .93); reset(ambient=0x6a4fd8, amb=.55, sun=0xb9a4ff, sun_e=.9, sun_dir=(.35, .75, .55)); g = np.random.default_rng(3); S = bpy.context.scene; S.cycles.max_bounces = 5; S.cycles.glossy_bounces = 2
    CY, PK, YL, VI, GR, OR = 0x23e6ff, 0xff3fa4, 0xffd23f, 0x9d6bff, 0x3dffb0, 0xff7a3d; E = lambda c, k=1.0: mat(c, emit=k, haze=(0x55288f, 14, 150, .80))
    # wet street that mirrors the signs, with lane paint and kerbs
    obj([[-9.2, FL, 14], [9.2, FL, 14], [9.2, FL, -260], [-9.2, FL, -260]], [[0, 1, 2, 3]], glossy(0x1e1646, .16, .55, fres=.35), smooth=False)
    for sx in (-1, 1):
        obj([[sx * 9.2, FL + .22, 14], [sx * 9.2, FL + .22, -260], [sx * 60, FL + .22, -260], [sx * 60, FL + .22, 14]], [[0, 1, 2, 3] if sx < 0 else [3, 2, 1, 0]], glossy(0x3a2c70, .3, .35, fres=.3), smooth=False); box((sx * 9.2, FL + .1, -120), (.14, .16, 135), mat(0x8f7fe0, haze=haze)); tag(box((sx * 8.75, FL + .012, -120), (.07, .01, 135), E(CY if sx < 0 else PK)), 'glow')
        for z in range(10, -170, -4): box((sx * 14, FL + .23, z), (4.8, .005, .025), mat(0x2a1f58, haze=haze))
    for i in range(26): box((0, FL + .012, -9 - i * 6.5), (.12, .01, 1.5), mat(0xcfc4ff, emit=.55, haze=haze))
    for k in range(9): box((-7.2 + k * 1.8, FL + .012, -13.5), (.5, .01, 1.6), mat(0xe4dcff, emit=.5, haze=haze))
    WALL = [0x3a2a86, 0x4a2f8f, 0x2c2a78, 0x57307f, 0x33408f]; lit = [0xd9a35a, 0xc98752, 0xe0b878, 0x6a8fc0]
    def tower(x, z, w, d, hgt, sd, front, seed, layer=0):
        q = np.random.default_rng(seed); y0 = FL + .2; wall = mat(WALL[seed % 5], haze=haze); trim = mat(0x1d1450, haze=haze); box((x, y0 + hgt / 2, z), (w, hgt / 2, d), wall, layer=layer); box((x, y0 + hgt + .25, z), (w + .25, .28, d + .25), trim, layer=layer); inner = x - sd * w # the wall that faces the street
        rows = int((hgt - 4.2) / 1.7); cz, cx = int(2 * d / 1.45), int(2 * w / 1.45)
        for r in range(rows):
            y = y0 + 5.2 + r * 1.7
            if y > y0 + hgt - .8: break
            if q.uniform() < .22: box((x, y - .95, z), (w + .12, .07, d + .12), trim, layer=layer)
            for c in range(cz):
                if q.uniform() < .72: zz = z - d + (c + .5) * 2 * d / cz; on = q.uniform() < .36; m = mat(lit[q.integers(4)], emit=.62, haze=haze) if on else mat(0x1a1552, haze=haze); box((inner - sd * .03, y, zz), (.05, .52, .42), m, layer=layer)
            for c in range(cx):
                if q.uniform() < .72: xx = x - w + (c + .5) * 2 * w / cx; on = q.uniform() < .32; m = mat(lit[q.integers(4)], emit=.62, haze=haze) if on else mat(0x1a1552, haze=haze); box((xx, y, z + d + .03), (.42, .52, .05), m, layer=layer)
        # rooftop: tank, aerial, vents
        t = q.integers(3)
        if t == 0: tube([[x, y0 + hgt + .5, z], [x, y0 + hgt + 1.2, z], [x, y0 + hgt + 2.4, z]], w * .4, mat(0x6a4a9a, haze=haze), 14, layer=layer); lathe([(w * .46, 0), (0, .8)], trim, (x, y0 + hgt + 2.4, z), 14, layer)
        if t == 1: tube([[x, y0 + hgt, z], [x, y0 + hgt + 2, z], [x, y0 + hgt + 5, z]], .08, trim, 6, layer=layer); tag(lathe([(0, -.16), (.16, 0), (0, .16)], E(0xff4a5e), (x, y0 + hgt + 5.1, z), 8, layer), 'glow')
        # shop front: a glowing window, a striped awning and a sign over it
        if front:
            c = [CY, PK, YL, GR, OR, VI][seed % 6]; c2 = [PK, YL, CY, VI, GR, OR][seed % 6]; ry = -sd * math.pi / 2; n = max(1, int(d / 2.6)); sz = d / n
            for k in range(n):
                zz = z - d + (2 * k + 1) * sz; box((inner - sd * .06, y0 + 1.55, zz), (.1, 1.25, sz * .82), mat([0xe8b478, 0xd89a86, 0x8fb4cc][(seed + k) % 3], emit=.70, haze=haze), layer=layer)['kind'] = None
                iw = sz * .82; gl = inner - sd * .17; dkm = mat(0x1d1450, haze=haze); [box((gl, y0 + 1.55, zz + u * iw), (.05, 1.25, .05), dkm, layer=layer) for u in (-1, -.33, .33, 1)]; box((gl, y0 + 2.1, zz), (.05, .04, iw), dkm, layer=layer); box((gl, y0 + .42, zz), (.09, .20, iw), mat(WALL[(seed + 2) % 5], haze=haze), layer=layer)
                for b in range(9): u = (b + .5) / 9 * 2 - 1; h_ = q.uniform(.12, .34); cc = mat([0xb8437c, 0x7a3a9a, 0x2f6fb8, 0xd9703a, 0x2c9a86][q.integers(5)], haze=haze); box((inner - sd * .13, y0 + .62 + h_, zz + u * iw * .92), (.02, h_, iw * .07), cc, layer=layer); (box((inner - sd * .13, y0 + 2.14 + h_ * .5, zz + u * iw * .92), (.02, h_ * .5, iw * .06), cc, layer=layer) if b % 2 else None)
                for b in range(8): u = (b + .5) / 8 * 2 - 1; q0 = np.array([[inner, y0 + 3.5, zz + (u - .125) * sz * .9], [inner, y0 + 3.5, zz + (u + .125) * sz * .9], [inner - sd * 1.3, y0 + 2.85, zz + (u + .125) * sz * .9], [inner - sd * 1.3, y0 + 2.85, zz + (u - .125) * sz * .9]]); obj(q0, [[0, 1, 2, 3]], mat(0xfff0f6 if b % 2 else c, haze=haze), smooth=False, layer=layer)
            box((inner - sd * .2, y0 + 4.25, z), (.12, .55, d * .86), mat(0x140c3a), layer=layer); [glyph((inner - sd * .42, y0 + 4.25, z - d * .62 + k * d * 1.24 / 4), .62, E(c2), seed * 9 + k, ry, layer) for k in range(5)]
            # an upright sign standing out over the pavement, on every other building
            if seed % 4 in (1, 2): return
            sy = y0 + 7.2 + q.uniform(0, 2.5); zz = z + d * q.uniform(-.2, .7); xx = inner - sd * 1.35; H_ = 2.7; box((xx, sy, zz), (.98, H_, .16), mat(0x140c3a), layer=layer); fr = E(c)
            for a, b, w_, h_ in ((0, H_, 1.0, .07), (0, -H_, 1.0, .07), (1, 0, .07, H_), (-1, 0, .07, H_)): tag(box((xx + a, sy + b, zz + .12), (w_, h_, .09), fr, layer=layer), 'glow')
            [glyph((xx, sy + 1.75 - k * 1.75, zz + .28), .95, E([c2, 0xffffff, c][k % 3]), seed * 7 + k, 0, layer) for k in range(3)]; box((inner - sd * .3, sy + 1.6, zz), (.4, .06, .06), trim, layer=layer); box((inner - sd * .3, sy - 1.6, zz), (.4, .06, .06), trim, layer=layer)
    z = 2.0; i = 0
    while z > -190:
        d = g.uniform(3.2, 5.0) * (1 + max(0, -z - 40) * .012)
        for sd in (-1, 1): w = g.uniform(3.5, 6); tower(sd * (14.6 + w + g.uniform(0, 1.2)), z - d, w, d, g.uniform(12, 24) + max(0, -z) * .17, sd, z > -110, i * 2 + (sd > 0), int(z > -9)); 
        z -= 2 * d + g.uniform(.3, 1.6); i += 1
    # the city behind, a landmark tower and a road bridge across the end of the street
    for k in range(46): x = g.uniform(-1, 1) * 170; zz = -235 - g.uniform(0, 1) * 60; hh = g.uniform(24, 74) * (1 - .4 * min(1, abs(x) / 170)); w = g.uniform(5, 10); m = mat([0x5a2f9f, 0x6f3aa8, 0x4a2c92][k % 3], emit=.62); box((x, FL + hh / 2, zz), (w, hh / 2, 6), m); [box((x + g.uniform(-.8, .8) * w, FL + g.uniform(.2, .95) * hh, zz + 6.1), (.5, .7, .1), mat(lit[g.integers(4)], emit=.55, haze=haze)) for _ in range(12)]
    lathe([(5, 0), (3.2, 30), (2.4, 62), (6.5, 66), (7.5, 70), (6.0, 74), (1.2, 78), (.5, 100), (0, 104)], mat(0x8a4fc8, emit=.7), (9, FL, -230), 24); tag(ringm((9, FL + 70, -230), 7.8, .45, E(CY), 40, 0, math.pi / 2), 'glow'); tag(ringm((9, FL + 66, -230), 6.4, .3, E(PK), 40, 0, math.pi / 2), 'glow')
    box((0, 7.6, -92), (60, .9, 3), mat(0x2f2472, haze=haze)); tag(box((0, 8.7, -88.9), (60, .12, .1), E(PK)), 'glow'); tag(box((0, 6.7, -88.9), (60, .10, .1), E(CY)), 'glow'); [box((sx * 11.8, 1.5, -92), (.9, 6, 2), mat(0x2f2472, haze=haze)) for sx in (-1, 1)]
    # street furniture: lamps, drink machines, crates, cables with lanterns
    for i, zz in enumerate((-3.5, -15, -28, -44, -62)):
        for sd in (-1, 1): l = int(zz > -9); x = sd * 10.4; tube([[x, FL + .2, zz], [x, 1.2, zz], [x, 4.6, zz], [x - sd * .5, 5.4, zz], [x - sd * 1.7, 5.6, zz]], .09, mat(0x1d1450, haze=haze), 8, layer=l); tag(box((x - sd * 1.75, 5.46, zz), (.62, .07, .22), mat(0xfff0c8, emit=1.0), layer=l), 'glow'); lamp((x - sd * 1.75, 5.2, zz), 0xffd9a0, 260, .3)
    for i, (x, zz, c) in enumerate([(-12.6, -4.6, PK), (-12.7, -6.6, CY), (12.7, -5.6, YL), (-12.5, -21, GR), (12.6, -24, PK)]): sd = np.sign(x); l = int(zz > -9); rbox((x, FL + 1.55, zz), (.55, 1.35, .75), .1, mat(c, haze=haze), layer=l); tag(box((x - sd * .57, FL + 1.95, zz), (.03, .72, .58), mat(0xeafcff, emit=.9), layer=l), 'glow'); [box((x - sd * .62, FL + 1.5 + r * .42, zz - .4 + k * .2), (.03, .13, .06), mat([PK, YL, CY, GR][(r + k) % 4]), layer=l) for r in range(3) for k in range(5)]
    for zz, y, c in ((-19, 9.8, 0), (-33, 11.5, 1), (-52, 13, 2)):
        t = np.linspace(-1, 1, 24); tube(np.stack([t * 14.5, y - (1 - t * t) * 2.0, 0 * t + zz], -1), .035, mat(0x140c3a), 5)
        for k in range(-5, 6):
            u = k / 6; col = [0xff6a5a, 0xffb84a, 0xff5fa8][(k + c) % 3]; at = (u * 14.5, y - (1 - u * u) * 2.0 - .62, zz); th = np.linspace(0, np.pi, 27); rib = np.arange(27) % 3 == 0
            tag(lathe([(.52 * np.sin(a) ** .8 * (.96 if r else 1) + .10, .46 * np.cos(a)) for a, r in zip(th, rib)], mat(attr=1, emit=.72, haze=haze), at, 28, col=lambda v, c_=lin(col): c_ * (.72 + .55 * np.clip(.6 - np.abs(v[:, 1:2] + .08) * 1.5, 0, 1)) * np.where(np.repeat(rib, 28)[:, None], .80, 1) + np.clip(.30 - np.hypot(v[:, 0:1], v[:, 1:2] + .05), 0, 1) * np.array([.9, .7, .4])), 'glow')
            [lathe([(.16, d), (.16, -d)], mat(0x140c3a), (at[0], at[1] + sy * .47, zz), 12) for sy, d in ((1, .05), (-1, .05))]; tube([[at[0], at[1] - .5, zz], [at[0], at[1] - .82, zz]], .035, mat(0xffd84a, emit=.6, haze=haze), 5)
    for x, y, zz, c, w in ((-11, 3, -8, PK, 700), (11.5, 4, -7, CY, 700), (-10, 4, -26, CY, 900), (10, 4, -30, PK, 900), (0, 9, -50, VI, 1500)): lamp((x, y, zz), c, w, 1.2)

@world
def stage():
    reset(ambient=0x5a48c8, amb=.42, sun=0xd8c8ff, sun_e=1.0, sun_dir=(-.2, .8, .6)); S = bpy.context.scene; S.cycles.max_bounces = 5; S.cycles.glossy_bounces = 2; g = np.random.default_rng(9)
    dk, md, st = mat(0x241850), mat(0x43307f), mat(0x8a7fd0); W_ = lambda c=0xffffff, k=1.0: mat(c, emit=k)
    # a mirror-black floor laid in big tiles with light in the seams
    obj([[-70, FL, 14], [70, FL, 14], [70, FL, -60], [-70, FL, -60]], [[0, 1, 2, 3]], glossy(0x1a1240, .10, .60, fres=.4), smooth=False)
    for k in range(-7, 8): box((k * 2.6, FL + .006, -2), (.018, .006, 12.5), mat(0x5a45b8, emit=.7))
    for k in range(10): box((0, FL + .006, 10 - k * 2.6), (19.5, .006, .018), mat(0x5a45b8, emit=.7))
    tag(ringm((0, FL + .02, -1), 9.6, .05, W_(), 90, 0, math.pi / 2), 'glow'); tag(ringm((0, FL + .02, -1), 9.2, .02, W_(), 90, 0, math.pi / 2), 'glow')
    # steps up to the back riser, each with a lit edge
    for k in range(5): z = -16 - k * 1.5; y = FL + (k + 1) * .52; box((0, (FL + y) / 2, z - 7), (15.5 - k * .9, (y - FL) / 2, 7.5), glossy(0x2a1d60, .2, .4, fres=.3)); tag(box((0, y - .07, z + .53), (15.5 - k * .9, .045, .03), W_()), 'glow')
    # the great screen: left dark here, the game draws on it live. Frame and arches of light round it
    tag(box((0, 6.6, -30.4), (15.2, 8.0, .3), mat(0x0b0626)), 'glow2'); [box(c, h_, st) for c, h_ in (((0, 14.8, -30), (15.8, .28, .5)), ((-15.5, 6.6, -30), (.28, 8.2, .5)), ((15.5, 6.6, -30), (.28, 8.2, .5)))]
    for k in range(4): r = 19.0 + k * 3.3; z = -27 + k * 5.0; a = np.linspace(0, np.pi, 72); P = np.stack([np.cos(a) * r * 1.04, FL + np.sin(a) ** .8 * r * .98, 0 * a + z], -1); tube(P, .62, md, 10, layer=int(z > -20)); Q = P * [.968, .968, 1] + [0, 0, .5]; tag(tube(Q, .13, W_(), 8, layer=int(z > -20)), 'glow')
    # light columns, speaker stacks, truss with lamps
    def truss(a, b, w, layer): # a lattice girder
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [0, 0, 1.0]); u /= np.linalg.norm(u); v = np.cross(d, u); C = [u * i * w + v * j * w for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))]; [tube([a + c, (a + b) / 2 + c, b + c], .07, st, 6, layer=layer) for c in C]; n = int(np.linalg.norm(b - a) / (w * 2)); V, F = [], []
        for i in range(n):
            for k in range(4): p, q = a + d * i * w * 2 + C[k], a + d * (i + 1) * w * 2 + C[(k + 1) % 4]; tube([p, (p + q) / 2, q], .038, st, 5, layer=layer)
    truss((-26, 12.6, -13), (26, 12.6, -13), .42, 1); truss((-16.8, FL, -13), (-16.8, 12.6, -13), .42, 1); truss((16.8, FL, -13), (16.8, 12.6, -13), .42, 1)
    for k in range(13):
        x = (k - 6) * 2.45; tilt = -x * .012; R = sdf.rz(tilt) @ sdf.rx(-.5); lathe([(0, .55), (.28, .5), (.34, .1), (.46, -.42), (.44, -.5)], dk, (x, 11.5, -12.6), 16, 1, rot=R); tag(lathe([(.40, -.48), (0, -.50)], W_(), (x, 11.5, -12.6), 16, 1, rot=R), 'glow')
    for sd in (-1, 1):
        for k in range(5): y = FL + 1.05 + k * 2.1; rbox((sd * (13.2 - .05 * k), y, -11.0), (1.45, 1.0, 1.0), .1, dk, ry=-sd * .28, layer=1); R = sdf.ry(-sd * .28); c = np.array([sd * (13.2 - .05 * k), y, -11.0]); [lathe([(.0, .02), (.30, .0), (.62, .10), (.70, .16), (.78, .14)], mat(0x5a4aa0), c + R @ np.array([o, 0, .98]), 24, 1, rot=R @ sdf.rx(np.pi / 2)) for o in (-.02,)]; [lathe([(0, .16), (.24, .06)], mat(0xb7a8ff), c + R @ np.array([0, 0, .98]), 18, 1, rot=R @ sdf.rx(np.pi / 2))]; tag(ringm(c + R @ np.array([0, 0, 1.12]), .80, .035, W_(), 36, -sd * .28, layer=1), 'glow')
        for k in range(4): x = sd * (17.5 + k * 2.4); zz = -16 - k * 2.2; hgt = 9 - k * 1.1; rbox((x, FL + hgt / 2, zz), (.42, hgt / 2, .42), .1, dk, layer=0); tag(box((x, FL + hgt / 2, zz + .43), (.20, hgt / 2 - .3, .03), W_()), 'glow')
        for k in range(3): x = sd * (9.4 - k * .1 + k * 1.9); lathe([(.62, 0), (.6, .22), (.34, .3), (.34, .5)], dk, (x, FL, -7.4 - k * 1.6), 18, 1); R = sdf.rz(sd * .25) @ sdf.rx(-.35); lathe([(0, -.35), (.36, -.3), (.42, .3), (.48, .42), (.44, .44)], dk, (x, FL + .95, -7.4 - k * 1.6), 18, 1, rot=R); tag(lathe([(.42, .43), (0, .46)], W_(), (x, FL + .95, -7.4 - k * 1.6), 18, 1, rot=R), 'glow')
    # curtains of the wings, falling in folds
    for sd in (-1, 1): u = np.linspace(0, 1, 160); y = np.linspace(FL, 24, 6); X = sd * (22 + u * 26); Z = -22 + 5 * u + np.sin(u * 60) * .9 + np.sin(u * 23 + 1) * .7; v = np.stack([np.repeat(X, 6), np.tile(y, 160), np.repeat(Z, 6)], -1); a = np.arange(960).reshape(160, 6); f = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); obj(v, f if sd < 0 else f[:, ::-1], mat(0x5a2aa0))
    lamp((0, 9, -8), 0xc9b8ff, 1500, 2); lamp((-14, 5, -6), 0xff6ad0, 900, 1.5); lamp((14, 5, -6), 0x5ad8ff, 900, 1.5); lamp((0, 4, -24), 0xb48cff, 1200, 2)

@world
def space():
    haze = (0x3a2a86, 40, 260, .7); reset(ambient=0x5a5ad8, amb=.60, sun=0xfff0dc, sun_e=2.8, sun_dir=(-.62, .55, .45)); g = np.random.default_rng(5); CY, PK, OR = 0x46e6ff, 0xff5fc0, 0xffb347
    gm, cm = mat(attr=1, haze=haze, toon=.95, smooth=.06), mat(attr=1, haze=haze, toon=.9)
    # moon dust with craters
    cr = [(g.uniform(-60, 60), -14 - g.uniform(0, 1) ** 1.4 * 110, g.uniform(1.6, 8)) for _ in range(46)] + [(-15, -13, 2.4), (17, -17, 3.4), (11.5, -9.5, 1.2), (-12, -7.5, 1.0), (4, -24, 2.6), (-7, -30, 3.4)]
    def h(x, z):
        far = np.clip((-z - 8) / 30, 0, 1) + np.clip((np.abs(x) - 11) / 14, 0, 1); far = np.minimum(far, 1.4); y = FL - .25 + far * (fbm(np.stack([x, z], -1) * .06 + 2, 4) - .42) * 5
        for a, b, r in cr: d = np.hypot(x - a, z - b) / r; y += r * (.17 * np.exp(-((d - 1) / .22) ** 2) - .24 * np.clip(1 - d ** 2.4, 0, 1))
        return y + np.clip((-z - 100) / 60, 0, 1) * 14 * fbm(np.stack([x, z], -1) * .03, 3)
    def mcol(x, z, y): n = fbm(np.stack([x, z], -1) * .16, 3)[:, None]; return lin(0xa79af0) + (lin(0xc9bcff) - lin(0xa79af0)) * np.clip((n - .45) * 6, 0, 1)
    ground(h, gm, col=mcol, n=(720, 760), z=(-190, 14)); H = lambda x, z: h(np.array([float(x)]), np.array([float(z)]))[0]
    # the landing deck everyone stands on: panels, a lit ring, hazard edge
    pl = [mat(0x8f8be0, haze=haze), mat(0x7f7ad6, haze=haze), mat(0x9d99ea, haze=haze)]; lathe([(10.6, -.5), (10.6, .0), (0, .0)], mat(0x35307a), (0, FL - .012, -1), 96)
    def sector(r0, r1, a0, a1, m, y=0.0, n=14, kind=None): a = np.linspace(a0, a1, n); v = np.concatenate([np.stack([np.cos(a) * r, np.full(n, FL + y), np.sin(a) * r - 1], -1) for r in (r0, r1)]); o = obj(v, [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)], m, smooth=False); (o.__setitem__('kind', kind) if kind else None); return o
    for ri, (r0, r1, n) in enumerate([(0, 2.4, 1), (2.5, 5.0, 8), (5.1, 7.6, 12), (8.1, 9.9, 24)]):
        for k in range(n): a = 2 * np.pi / n; gp = .05 / max(r1, .1); sector(r0, r1, k * a + gp, (k + 1) * a - gp, pl[(k * 5 + ri) % 3] if ri < 3 else mat([0x5b55b8, 0xffc13d][k % 2], haze=haze), .0, 40 if n == 1 else 14)
    sector(7.72, 7.98, 0, 2 * np.pi, mat(CY, emit=1.0), .004, 120, 'glow'); sector(2.42, 2.49, 0, 2 * np.pi, mat(CY, emit=.8), .004, 90, 'glow'); [box((x, FL + .004, z), (.62, .004, .12), mat(0xe9e6ff), .785 * s_) for x, z, s_ in ((-.4, -1.4, 1), (.4, -1.4, -1), (-.4, -.6, 1), (.4, -.6, -1))]
    lathe([(10.6, -.6), (10.75, -.05), (10.75, .10), (10.5, .10), (10.5, 0)], mat(0xc8c4ff, haze=haze), (0, FL, -1), 96); [tag(rbox((math.cos(a) * 10.62, FL + .16, math.sin(a) * 10.62 - 1), (.16, .10, .16), .05, mat(OR if k % 2 else CY, emit=1.0)), 'glow') for k in range(24) for a in [k / 24 * 6.283]]
    # living domes joined by tunnels, a dish, a rocket on its pad, solar wings, crystals and boulders
    wh, gr, gl_ = mat(0xeeeaff, haze=haze), mat(0x6a64c8, haze=haze), mat(0x9fe9ff, emit=.9, haze=haze)
    def dome(x, z, r, layer=0, c=PK):
        y = H(x, z) - .2; t = np.linspace(0, np.pi / 2, 14); lathe([(r * 1.12, 0), (r * 1.12, r * .22), (r * 1.02, r * .26)], gr, (x, y, z), 40, layer); lathe([(r * math.cos(a), r * .24 + r * .86 * math.sin(a)) for a in t], wh, (x, y, z), 40, layer); tag(ringm((x, y + r * .25, z), r * 1.05, .05 * r, mat(c, emit=1.0, haze=haze), 48, 0, np.pi / 2, layer), 'glow')
        for k in range(9): a = np.pi / 2 + (k - 4) * .42; e = .42; d = np.array([math.cos(a) * math.cos(e), math.sin(e) * .86, math.sin(a) * math.cos(e)]); R = sdf.ry(np.pi / 2 - a) @ sdf.rx(-e); o = np.array([x, y + r * .24, z]) + d * r * 1.0; lathe([(r * .15, -.02), (r * .15, r * .035), (r * .12, r * .04)], gr, o, 18, layer, rot=R @ sdf.rx(np.pi / 2)); lathe([(r * .12, r * .03), (0, r * .045)], gl_, o, 18, layer, rot=R @ sdf.rx(np.pi / 2))
        [ringm((x, y + r * .24, z), r * 1.006, r * .013, gr, 30, 0, 0, layer) if False else None for _ in range(1)]; lathe([(.10 * r, 0), (.10 * r, .16 * r), (.03 * r, .2 * r), (.02 * r, .6 * r), (0, .6 * r)], gr, (x, y + r * 1.08, z), 12, layer)
        rbox((x, y + r * .34, z + r * 1.0), (r * .2, r * .34, r * .22), r * .06, gr, layer=layer); box((x, y + r * .30, z + r * 1.23), (r * .13, r * .25, .02), mat(OR, emit=.9, haze=haze), layer=layer)
    dome(-20, -27, 5.6, 0, PK); dome(-31, -36, 4.2, 0, CY); dome(-10.5, -44, 3.6, 0, CY); dome(29, -46, 6.2, 0, PK); dome(-46, -52, 7.5, 0, PK)
    for a, b in (((-20, -27), (-31, -36)), ((-20, -27), (-10.5, -44))): A = np.array([a[0], H(*a) + 1.1, a[1]]); B_ = np.array([b[0], H(*b) + .9, b[1]]); tube([A, (A + B_) / 2, B_], 1.05, wh, 16); [ringm(A + (B_ - A) * t, 1.12, .10, gr, 24, math.atan2((B_ - A)[0], (B_ - A)[2])) for t in (.3, .4, .5, .6, .7)]
    rx, rz_ = 18.5, -31; ry_ = H(rx, rz_); lathe([(3.6, 0), (3.4, .5), (0, .5)], gr, (rx, ry_, rz_), 40); P = [(0, 0), (1.0, 0), (1.55, 1.4), (1.8, 4), (1.72, 7), (1.3, 9.6), (.6, 11.6), (0, 12.6)]; prof = np.maximum(spl(P[1:], 40), 0); lathe([(.8, -.4)] + [tuple(p) for p in prof], mat(attr=1, haze=haze, toon=.9), (rx, ry_ + 2.2, rz_), 40, col=lambda v: np.where(v[:, 1:2] > 9.2, lin(0xff5f8d), np.where((v[:, 1:2] > 6.9) & (v[:, 1:2] < 7.4), lin(0xff5f8d), np.where(v[:, 1:2] < .9, lin(0x6a64c8), lin(0xf6f2ff)))))
    for k in range(4): a = k * np.pi / 2 + .5; d = np.array([math.cos(a), 0, math.sin(a)]); q = np.array([1.35 * d + [0, 4.6, 0], 1.2 * d + [0, 1.6, 0], 3.1 * d + [0, -1.6, 0], 3.1 * d + [0, .8, 0]]); n = np.cross(d, [0, 1, 0]) * .14; obj(np.concatenate([q + n, q - n]) + [rx, ry_ + 2.2, rz_], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 3, 7, 4], [3, 2, 6, 7], [2, 1, 5, 6]], mat(0xff5f8d, haze=haze), smooth=False)
    lathe([(.62, 0), (.62, .12), (.46, .16)], gr, (rx - .2, ry_ + 8, rz_ + 1.62), 22, 0, rot=sdf.rx(np.pi / 2)); lathe([(.46, .1), (0, .2)], gl_, (rx - .2, ry_ + 8, rz_ + 1.62), 22, 0, rot=sdf.rx(np.pi / 2)); [box((rx + 4.2, ry_ + 1 + k * 1.3, rz_), (.10, .7, .10), gr, 0, .7 * (-1) ** k) for k in range(9)]; [box((rx + 4.2 + o, ry_ + 6, rz_), (.12, 6, .12), gr) for o in (-.55, .55)]
    dx, dz = -14.0, -11.5; dy = H(dx, dz); tube([[dx, dy - .2, dz], [dx, dy + 1.5, dz], [dx, dy + 2.7, dz]], .20, gr, 12, .14, 1); [tube([[dx, dy + 1.4, dz], [dx + a * .5, dy + .6, dz + b * .5], [dx + a, dy - .1, dz + b]], .07, gr, 8, layer=1) for a, b in ((1, .4), (-1, .4), (0, -1))]; R = sdf.rz(-.35) @ sdf.rx(.75); t = np.linspace(0, 1, 12); lathe([(u * 2.0, u * u * .85) for u in t] + [(2.06, .87), (2.0, .80)] + [(u * 1.95, u * u * .85 - .08) for u in t[::-1]], wh, (dx, dy + 3.0, dz), 40, 1, rot=R); c = np.array([dx, dy + 3.0, dz]); [tube([c + R @ np.array([1.6 * math.cos(a), .56, 1.6 * math.sin(a)]), c + R @ np.array([.8 * math.cos(a), 1.2, .8 * math.sin(a)]), c + R @ np.array([0, 1.7, 0])], .03, gr, 5, layer=1) for a in (0, 2.1, 4.2)]; tag(lathe([(0, -.16), (.16, 0), (0, .16)], mat(PK, emit=1.0), c + R @ np.array([0, 1.7, 0]), 12, 1), 'glow')
    for k, (x, z) in enumerate([(14.2, -8.5), (17.6, -10.2)]): y = H(x, z); tube([[x, y - .2, z], [x, y + .8, z], [x, y + 1.6, z]], .10, gr, 8, layer=1); R = sdf.ry(-.35) @ sdf.rx(.62); box((x, y + 1.75, z), (1.5, .05, .95), wh, -.35, 0, .62, 1); [box(np.array([x, y + 1.75, z]) + R @ np.array([(i - 1.5) * .72, .06, (j - .5) * .9]), (.33, .012, .41), glossy(0x2a4ad0, .2, .35), -.35, 0, .62, 1) for i in range(4) for j in range(2)]
    def crystal(x, z, s, c, seed, layer):
        q = np.random.default_rng(seed); y = H(x, z)
        for i in range(7): a = i * 2.4; o = .32 * s * math.sqrt(i); t = q.uniform(.1, .5) * min(i, 1); L = s * q.uniform(.7, 1.6) * (1.5 if i == 0 else .8); r = .20 * s * q.uniform(.7, 1.2); R = sdf.ry(-a) @ sdf.rz(-t); ob = lathe([(r * .7, -.2), (r, L * .3), (r * .92, L * .72), (0, L)], mat(attr=1, haze=haze, emit=.95), (x + math.cos(a) * o, y, z + math.sin(a) * o), 6, layer, rot=R, col=lambda v: lin(c[0]) + (lin(c[1]) - lin(c[0])) * np.clip(v[:, 1:2] / (1.5 * s) * .8 + .22 * np.sign(np.sin(np.arctan2(v[:, 2:], v[:, :1]) * 3 + 1)), 0, 1)); ob.data.polygons.foreach_set('use_smooth', np.zeros(len(ob.data.polygons), bool)); ob['kind'] = 'glow'
    CR = [(0x3a2ad0, 0x7ff3ff), (0xa02ad0, 0xffa9ec), (0x2a8ad0, 0xc2fff2)]
    for i, (x, z, s) in enumerate([(-11.8, -5.6, 1.1), (12.2, -5.0, 1.0), (-18.5, -8, 1.7), (20, -7.2, 1.7), (-9.0, -14.5, .9), (8.6, -15.5, 1.1), (24, -15, 2.4), (-25, -15, 2.6), (2, -30, 1.4), (9.5, -38, 2.2), (-3.4, -52, 2.8), (38, -34, 3.6), (-37, -26, 3.0)]): crystal(x, z, s, CR[i % 3], i, int(z > -13))
    for i, (x, z, s) in enumerate([(-13.0, -7.6, .8), (13.6, -6.6, .7), (-16.6, -10.5, .9), (18.6, -13, 1.6), (-7.5, -18, .9), (6.6, -20, .7), (22.5, -9, 1.0), (-22, -11, 1.5), (12, -27, 1.5), (-5, -37, 1.6), (0, -19, .5)]): rock((x, H(x, z) + s * .2, z), s, cm, i + 3, int(z > -13), cols=(0x8a7ee0, 0x7468cf, 0xb9aeff), moss=None)
    for i in range(60): z = -8 - g.uniform(0, 1) * 30; x = g.uniform(-1, 1) * (12 - z * .7); (rock((x, H(x, z) + .05, z), g.uniform(.08, .3), cm, i, 0, tris=500, cols=(0x8a7ee0, 0x7468cf, 0xb9aeff), moss=None) if np.hypot(x, z + 1) > 11 else None)
    # the ringed giant and its moons, hanging over the horizon
    def globe(c, r, bands, seed, tilt=.3, glow=None, hz=.0):
        e = np.linspace(0, np.pi, 160); a = np.linspace(0, 2 * np.pi, 240); T, A = np.meshgrid(e, a, indexing='ij'); v = np.stack([np.sin(T) * np.cos(A), np.cos(T), np.sin(T) * np.sin(A)], -1).reshape(-1, 3); w = fbm(v * [2.2, 5, 2.2] + seed, 4) - .5; b = v[:, 1] * 4.6 + w * 1.5; k = (np.floor(b * 1.6).astype(int)) % len(bands); cc = np.array([lin(q) for q in bands])[k]; f = np.arange(160 * 240).reshape(160, 240); f = np.stack([f[:-1, :-1], f[:-1, 1:], f[1:, 1:], f[1:, :-1]], -1).reshape(-1, 4); obj((v * r) @ sdf.rz(tilt).T + np.array(c), f, mat(attr=1, toon=.86, smooth=.10), normals=v @ sdf.rz(tilt).T, col=cc)
    pc = np.array([-52., 58., -230.]); globe(pc, 34, [0xffb066, 0xff8f7a, 0xffd59a, 0xf7a15c, 0xffe6c0, 0xf0788a], 3, .32)
    Rr = sdf.rz(.32) @ sdf.rx(-.27); a = np.linspace(0, 2 * np.pi, 200)
    for r0, r1, c, al in ((43, 49, 0xffe2b8, .85), (50, 58, 0xffc6a0, .75), (59.5, 62, 0xfff0da, .9), (63, 69, 0xe9a0b8, .6)): v = np.concatenate([np.stack([np.cos(a) * r, 0 * a, np.sin(a) * r], -1) for r in (r0, r1)]) @ Rr.T + pc; obj(v, [[i, i + 1, 200 + i + 1, 200 + i] for i in range(199)], mat(c, emit=.92, alpha=al), smooth=False)
    globe((62, 62, -260), 13, [0x8fd6ff, 0x6fb6f5, 0xb9ecff, 0x7fc4ff], 8, -.4); globe((20, 92, -260), 5, [0xffb3d9, 0xf08fc4, 0xffd0ea], 5, .2)

@world
def toybox():
    reset(ambient=0xd0c2ff, amb=1.12, sun=0xfff0d0, sun_e=2.5, sun_dir=(.42, .60, .68), soft=.05); g = np.random.default_rng(8); RED, TEAL, YEL, VIO, ORG, SKY_ = 0xff5a6e, 0x23cdb8, 0xffc83a, 0x9a74ff, 0xff934a, 0x54c4ff; C6 = [RED, TEAL, YEL, VIO, ORG, SKY_]
    pm = lambda c: mat(c, toon=.92, smooth=.05); cream, wood = pm(0xfff3dd), pm(0xd99a62); vc = mat(attr=1, toon=.94)
    # floorboards, skirting, wallpaper with a soft pattern, a window full of sky
    for k in range(-26, 27):
        for j in range(9): z0 = 14 - j * 9 - (k % 3) * 3; box((k * 2.1, FL - .05, z0 - 4.5), (1.03, .05, 4.47), pm([0xf0c088, 0xe9b57b, 0xf5ca96, 0xe5ae74][(k * 7 + j * 3) % 4]))
    box((0, FL - .12, -20), (60, .02, 40), pm(0xb07a4c)); box((0, FL + 22, -44), (70, 24, .4), pm(0x9fd8f2)); box((0, FL + 1.3, -43.4), (70, 1.3, .3), cream); box((0, FL + 2.75, -43.3), (70, .16, .45), cream)
    for i in range(-15, 16):
        for j in range(8): x, y = i * 3.8 + (j % 2) * 1.9, FL + 5.5 + j * 4; (box((x, y, -43.55), (.34, .34, .02), pm(0xb6e3f6), 0, .785) if not (-8 < x + 12 < 8 and FL + 7 < y < FL + 24) else None)
    wx, wy = -12, FL + 16; box((wx, wy, -43.5), (8.2, 8.6, .1), mat(0x5fbcff, emit=1.0)); t = np.linspace(0, 1, 40)
    for a, b, r in ((-4, -3, 2.0), (-2, -2.2, 2.6), (.6, -3, 2.2), (4.5, 2.6, 1.3), (5.6, 2.2, 1.0), (3.5, 2.3, 1.0)): lathe([(0, 0), (r, 0)], mat(0xffffff, emit=1.0), (wx + a, wy + b, -43.35), 30, rot=sdf.rx(np.pi / 2))
    obj([[wx - 8.2, wy - 8.6, -43.3], [wx + 8.2, wy - 8.6, -43.3], [wx + 8.2, wy - 5.6, -43.3], [wx + 2, wy - 4.2, -43.3], [wx - 4, wy - 5.4, -43.3], [wx - 8.2, wy - 4.4, -43.3]][:4], [[0, 1, 2, 3]], mat(0x86dc6a, emit=1.0), smooth=False)
    for a, b, w, h_ in ((0, 8.8, 9.0, .5), (0, -8.8, 9.6, .6), (-8.5, 0, .5, 9), (8.5, 0, .5, 9), (0, 0, .28, 8.6), (0, 1.5, 8.4, .24)): rbox((wx + a, wy + b, -42.8), (w, h_, .5), .15, cream)
    for sd in (-1, 1): u = np.linspace(0, 1, 90); yy = np.linspace(0, 1, 14); U, Y = np.meshgrid(u, yy, indexing='ij'); pinch = 1 - .45 * np.exp(-((Y - .35) / .16) ** 2); X = wx + sd * (12.2 - U * 6.0 * pinch); Z = -41.6 + .5 * np.sin(U * 34); V_ = np.stack([X, wy + 10.4 - (1 - Y) * 23.0, Z], -1).reshape(-1, 3); a = np.arange(90 * 14).reshape(90, 14); f = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); obj(V_, f if sd < 0 else f[:, ::-1], pm(0xff8fa8))
    tube([[wx - 14, wy + 10.6, -41.6], [wx, wy + 10.6, -41.6], [wx + 14, wy + 10.6, -41.6]], .3, wood, 12)
    # a round rug, a star in the middle
    for r, c, y in ((11.2, 0xffffff, .012), (10.7, 0xff8fb0, .024), (8.3, 0xfff0c8, .036), (7.8, 0xffa9c2, .048)): lathe([(r, 0), (r * .995, .05), (0, .05)], pm(c), (0, FL - .05 + y, -1), 90)
    a = np.arange(10) / 10 * 2 * np.pi - np.pi / 2; r = np.where(np.arange(10) % 2, 2.2, 4.6); obj(np.concatenate([[[0, FL + .052, -1]], np.stack([np.cos(a) * r, 0 * a + FL + .052, np.sin(a) * r - 1], -1)]), [[0, 1 + (k + 1) % 10, 1 + k] for k in range(10)], pm(0xffe08a), smooth=False)
    [rbox((math.cos(a) * 11.5, FL + .05, math.sin(a) * 11.5 - 1), (.34, .05, .07), .04, cream, -a) for a in np.linspace(0, 2 * np.pi, 110, endpoint=False)]
    # alphabet blocks with raised shapes on their faces
    def face(shape, c, R, at, s, layer):
        if shape == 0: a = np.linspace(0, 2 * np.pi, 28, endpoint=False); P = np.stack([np.cos(a), np.sin(a)], -1) * .55
        elif shape == 1: a = np.arange(10) / 10 * 2 * np.pi + np.pi / 2; P = np.stack([np.cos(a), np.sin(a)], -1) * np.where(np.arange(10) % 2, .28, .64)[:, None]
        elif shape == 2: a = np.linspace(0, 2 * np.pi, 40, endpoint=False); P = np.stack([16 * np.sin(a) ** 3, 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)], -1) * .036
        else: P = np.array([[0, .6], [-.6, -.45], [.6, -.45]])
        n = len(P); f0 = np.concatenate([[[0, 0, 1.0]], np.concatenate([P, np.full((n, 1), 1.0)], 1)]); v = np.concatenate([f0 + [0, 0, .06], f0 - [0, 0, .02]]); F = [[0, 1 + k, 1 + (k + 1) % n] for k in range(n)]; obj(v @ R.T * s + at, F, pm(c), smooth=False, layer=layer); obj(v @ R.T * s + at, [[1 + k, n + 2 + k, n + 2 + (k + 1) % n, 1 + (k + 1) % n] for k in range(n)], pm(c), smooth=False, layer=layer)
    def block(x, y, z, s, c, ry, seed, layer):
        R = sdf.ry(ry); rbox((x, y + s, z), (s, s, s), .14 * s, pm(c), ry, layer=layer); at = np.array([x, y + s, z])
        for k, T in enumerate((np.eye(3), sdf.ry(np.pi / 2), sdf.ry(-np.pi / 2), sdf.rx(-np.pi / 2))): Q = R @ T; o = Q @ np.array([0, 0, 1.0]) * s; fr = [box(at + Q @ np.array([a, b, 1.005]) * s, (w * s, h_ * s, .012 * s), cream, ry, layer=layer) for a, b, w, h_ in ()]; lathe([(.80 * s, 0), (.80 * s, .012 * s), (0, .012 * s)], cream, at + o, 4, layer, rot=Q @ sdf.rx(np.pi / 2) @ sdf.ry(np.pi / 4)) if True else None; face((seed + k) % 4, C6[(seed * 2 + k + 1) % 6] if C6[(seed * 2 + k + 1) % 6] != c else C6[(seed + 3) % 6], Q, at, s, layer)
    for i, (x, y, z, s, ry) in enumerate([(-13.2, 0, -5.4, 1.35, .35), (-16.4, 0, -6.4, 1.45, -.2), (-14.7, 2.7, -6.0, 1.25, .1), (-18.4, 0, -10.5, 1.7, .5), (13.4, 0, -4.8, 1.25, -.4), (22, 0, -13, 1.9, .3), (18.6, 0, -13.6, 1.6, -.25), (20.4, 3.4, -13.3, 1.5, .1), (-9.5, 0, -22, 1.7, .6), (-26, 0, -18, 2.4, .2), (-21.6, 0, -19, 2.0, -.3), (-24, 4.6, -18.5, 1.9, .15)]): block(x, FL + y, z, s, C6[i % 6], ry, i, int(z > -15))
    # ring stacker, ball, crayons, a drum, a teddy, a shelf of books, a train on its track, a rocket and a moon lamp
    x, z = 17.0, -7.5; lathe([(2.6, 0), (2.6, .35), (2.4, .5), (0, .5)], cream, (x, FL, z), 48, 1)
    for k, c in enumerate([RED, ORG, YEL, TEAL, SKY_, VIO]): r = 2.1 - k * .27; t = np.linspace(0, 2 * np.pi, 40); lathe([(r - .55 + .55 * math.cos(u) + .0, .48 * math.sin(u)) for u in t], pm(c), (x, FL + .98 + k * .93, z), 48, 1)
    lathe([(.78 * math.sin(a), .85 * math.cos(a)) for a in np.linspace(0, math.pi, 25)], pm(0xffffff), (x, FL + 6.95, z), 48, 1)
    def ball(c, r, layer): n = 90; T, A = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n), indexing='ij'); v = np.stack([np.sin(T) * np.cos(A), np.cos(T), np.sin(T) * np.sin(A)], -1).reshape(-1, 3); k = np.floor((A.ravel() / (2 * np.pi)) * 6).astype(int) % 6; cc = np.array([lin(q) for q in (RED, 0xffffff, SKY_, 0xffffff, YEL, 0xffffff)])[k]; cc[np.abs(v[:, 1]) > .95] = lin(0xffffff); R = sdf.rz(.5) @ sdf.rx(.5); a = np.arange(n * 2 * n).reshape(n, 2 * n); obj((v * r) @ R.T + c, np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4), vc, normals=v @ R.T, col=cc, layer=layer)
    ball(np.array([-10.6, FL + 1.35, -9.6]), 1.35, 1); ball(np.array([12, FL + 2.2, -25]), 2.2, 0)
    def crayon(a, b, c, r, layer): a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; y = np.array([0, 1.0, 0]); ax = np.cross(y, d); s_, c_ = np.linalg.norm(ax), d[1]; K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); R = np.eye(3) + K + K @ K * ((1 - c_) / max(s_ ** 2, 1e-9)); lathe([(0, 0), (r, 0), (r, L * .80), (r * .8, L * .82), (r * .28, L), (0, L)], pm(c), a, 24, layer, rot=R); [lathe([(r * 1.02, L * u), (r * 1.02, L * (u + .035))], pm(0x3a2a6a), a, 24, layer, rot=R) for u in (.08, .72)]
    crayon((9.6, FL + .42, -10.5), (14.2, FL + .42, -8.8), VIO, .42, 1); crayon((-8.6, FL + .42, -13.5), (-12.5, FL + .42, -11.6), TEAL, .42, 1); crayon((10.6, FL + .42, -12.4), (15.8, FL + .42, -12.0), ORG, .42, 1)
    x, z = -20.5, -6.5; lathe([(2.2, 0), (2.2, .4), (2.05, .4), (2.05, 2.4), (2.2, 2.4), (2.2, 2.8), (2.1, 2.85), (0, 2.85)], mat(attr=1), (x, FL, z), 48, 1, col=lambda v: np.where((v[:, 1:2] < .41) | (v[:, 1:2] > 2.39), lin(0xffd34a), lin(0xf2475e)) * np.where(v[:, 1:2] > 2.82, 1.0, 1.0)); lathe([(1.95, 0), (0, .01)], cream, (x, FL + 2.87, z), 40, 1); [tube([[x + math.cos(a) * 2.12, FL + .4, z + math.sin(a) * 2.12], [x + math.cos(a + .2) * 2.14, FL + 1.4, z + math.sin(a + .2) * 2.14], [x + math.cos(a + .4) * 2.12, FL + 2.4, z + math.sin(a + .4) * 2.12]], .06, cream, 6, layer=1) for a in np.linspace(0, 6.28, 14)]; [tube([[x + a, FL + 3.0, z + 1], [x + a + .7, FL + 3.1, z - .2], [x + a + 1.5, FL + 3.25, z - 1.4]], .10, wood, 8, layer=1) for a in (-1, -.2)]
    # teddy, sitting against the wall of books
    bx, bz, S_ = 24.5, -24, 2.5; E_ = sdf.ell; sm = sdf.smin
    def teddy(p): d = E_((0, 1.35, 0), (1.15, 1.35, 1.0))(p); d = sm(d, E_((0, 3.35, .1), (1.12, 1.0, 1.0))(p), .15); q = p * [1, 1, 1]; q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); d = sm(d, E_((.92, 4.2, 0), (.44, .44, .26))(q), .08); d = sm(d, E_((1.25, 1.9, .5), (.40, .85, .42))((q)), .12); d = sm(d, E_((.95, .45, 1.05), (.5, .5, 1.0))(q), .1); return sm(d, E_((0, 3.12, 1.0), (.5, .38, .35))(p), .08)
    clay(teddy, (-2.2, -.4, -1.6), (2.2, 5, 2.4), .055, vc, 40000, (bx, FL, bz), S_, lambda v, n: np.where(((np.hypot(v[:, 0], v[:, 1] - 3.12) < .52) & (v[:, 2] > .95))[:, None] | ((np.hypot(np.abs(v[:, 0]) - .92, v[:, 1] - 4.2) < .27) & (v[:, 2] > .1))[:, None] | ((np.hypot(np.abs(v[:, 0]) - .95, v[:, 1] - .45) < .32) & (v[:, 2] > 1.8))[:, None], lin(0xffdfb0), lin(0xc98a55)))
    dome = lambda r, h: [(r * math.sin(a), -h * math.cos(a)) for a in np.linspace(0, math.pi, 15)]; ink = pm(0x2a1840); [lathe(dome(.13, .14), ink, (bx + e * .42 * S_, FL + 3.55 * S_, bz + 1.02 * S_), 28, rot=np.eye(3) * S_ * .9) for e in (-1, 1)]; [lathe(dome(.04, .04), cream, (bx + (e * .42 - .04) * S_, FL + 3.60 * S_, bz + 1.13 * S_), 16, rot=np.eye(3) * S_) for e in (-1, 1)]; lathe(dome(.17, .10), ink, (bx, FL + 3.28 * S_, bz + 1.34 * S_), 28, rot=np.eye(3) * S_)
    for sx in (-.36, .36): e = np.array([bx + sx * S_, FL + 2.38 * S_, bz + 1.0 * S_]); lathe(dome(.3, .36), pm(RED), e, 28, rot=sdf.rz(1.57 + .15 * np.sign(sx)) * S_ * .9)
    for lv, y in enumerate((FL + .1, FL + 9.4, FL + 18.4)):
        box((36, y + .3, -36), (22, .35, 4), wood); xx = 15.2
        while xx < 52 and lv < 3:
            w = g.uniform(.45, 1.0); hh = g.uniform(5, 7.6); c = C6[g.integers(6)]; tl = 0 if g.uniform() < .9 else .12; rbox((xx + w, y + .65 + hh / 2, -35), (w * .95, hh / 2, 2.4), .12, pm(c), 0, tl); [box((xx + w, y + .65 + hh * u, -32.58), (w * .955, .10, .03), cream) for u in (.16, .84)]; xx += 2 * w + .06 + tl * 3
    box((13.8, FL + 13, -36), (.5, 14, 4), wood)
    # toy train on a wooden track, curving across the back of the room
    T_ = np.linspace(0, 1, 90); TX_ = np.stack([-44 + 74 * T_, 0 * T_ + FL + .12, -30 + 5.5 * np.sin(T_ * 5.2 + .6)], -1); D_ = np.gradient(TX_, axis=0); D_ /= np.linalg.norm(D_, axis=1, keepdims=True); N_ = np.cross(D_, [0, 1, 0])
    for o in (-.9, .9): tube(TX_ + N_ * o + [0, .18, 0], .13, pm(0x9a5e36), 6)
    for i in range(0, 90, 2): box(TX_[i] + [0, 0, 0], (.24, .12, 1.5), wood, -math.atan2(D_[i, 2], D_[i, 0]))
    def at_(u): i = u * 89; k = int(i); p = TX_[k] + (TX_[min(k + 1, 89)] - TX_[k]) * (i - k); return p, -math.atan2(D_[k, 2], D_[k, 0])
    for k, u in enumerate((.605, .535, .475, .415)):
        p, a = at_(u); R = sdf.ry(a); q = lambda x, y, z: p + R @ np.array([x, y, z]); [lathe([(0, -.12), (.55, -.12), (.55, .12), (0, .12)], pm(0x3a2a6a), q(wx_, .75, wz_), 20, rot=R @ sdf.rx(np.pi / 2)) for wx_ in (-1.15, 1.15) for wz_ in (-1.0, 1.0)]
        if k == 0: rbox(q(0, 1.15, 0), (2.1, .3, 1.0), .1, pm(0x3a2a6a), a); lathe([(0, 1.9), (.4, 1.8), (.98, 1.6), (.98, -1.0), (0, -1.0)], pm(RED), q(0, 2.2, 0), 28, rot=R @ sdf.rz(-np.pi / 2)); rbox(q(-1.3, 2.9, 0), (.85, 1.5, 1.05), .12, pm(SKY_), a); rbox(q(-1.3, 4.5, 0), (1.1, .16, 1.3), .1, pm(YEL), a); lathe([(.3, 0), (.28, .9), (.5, 1.3), (.5, 1.5), (0, 1.5)], pm(0x3a2a6a), q(1.1, 3.0, 0), 18); lathe([(.4, 0), (.4, .3), (.2, .6), (0, .6)], pm(YEL), q(.1, 3.1, 0), 18); box(q(-1.3, 3.3, 1.06), (.45, .45, .02), mat(0xd9f4ff, emit=.9), a)
        else: rbox(q(0, 1.75, 0), (1.75, .75, 1.05), .12, pm([0, YEL, TEAL, VIO][k]), a); [lathe([(0, -.5), (.35, -.35), (.5, 0), (.35, .35), (0, .5)], pm(C6[(k * 3 + j) % 6]), q(-1.1 + j * .72, 2.6, (-1) ** j * .3), 16) for j in range(4)]
    rx, rz_ = -33, -30; lathe([(1.2, 0), (2.0, 1.5), (2.5, 5), (2.3, 9), (1.3, 13), (0, 15.5)], mat(attr=1), (rx, FL + 2.2, rz_), 40, col=lambda v: np.where(v[:, 1:2] > 11, lin(RED), np.where(v[:, 1:2] < 1.2, lin(YEL), lin(0xffffff)))); [rbox((rx + math.cos(a) * 2.7, FL + 2.4, rz_ + math.sin(a) * 2.7), (1.1, 2.2, .22), .15, pm(RED), -a) for a in (.6, 2.55, 4.7)]; lathe([(1.0, 0), (1.0, .25), (.75, .3)], pm(YEL), (rx + .3, FL + 9.4, rz_ + 2.35), 24, rot=sdf.rx(np.pi / 2)); lathe([(.78, .2), (0, .32)], pm(SKY_), (rx + .3, FL + 9.4, rz_ + 2.35), 24, rot=sdf.rx(np.pi / 2))
    # bunting across the room
    for z, y, w, o in ((-26, 15.5, 30, 0), (-40, 20, 44, 2)):
        t = np.linspace(-1, 1, 60); f_ = lambda u: y - (1 - u * u) * 3.0; tube(np.stack([t * w, f_(t), 0 * t + z], -1), .07, cream, 6)
        for k in range(25): u = (k - 12) / 12.4; x_ = u * w; hw = w / 12.4 * .40; tag(obj([[x_ - hw, f_(u - .032), z + .05], [x_ + hw, f_(u + .032), z + .05], [x_, f_(u) - hw * 2.1, z + .05]], [[0, 2, 1]], pm(C6[(k + o) % 6]), smooth=False), 'sway')
