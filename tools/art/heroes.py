"""Sculpts the heroes: body, three outfits, two pairs of gloves, trainers, head and ten hair
styles, then bakes soft shade and skin weights into one compact file (src/assets/heroes.bin).
    python3 tools/art/heroes.py            everything
    python3 tools/art/heroes.py hair_bob   only the named pieces (the rest is kept from the last run)
Units: the torso, hip line to shoulder line, is 1. T-pose, facing +z, y up, hips at the origin."""
import sys, json, os, pickle
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/heroes.bin'); CACHE = '/tmp/ww-heroes.pkl'
SH, EL, WR, HA = .397, .949, 1.449, 1.624
HIPX, KN, AN, FLOOR = .2, -.845, -1.69, -1.828
HEAD_Y, HEAD_Z, R = 1.5, .035, .37
# palette slots, matched in src/avatar.js
SKIN, MAIN, DARK, ACC, SHIN, GLOVE, SHOE, WHITE, HAIR, INK, MAIN2, FACE, GOLD, GLASS = range(14)
BONES = ['pelvis', 'chest', 'neck', 'head'] + [n + s for s in 'LR' for n in ('ua', 'fa', 'ha', 'th', 'sh', 'ft', 'hSh', 'hEl', 'hHip', 'hKn', 'hWr')]
B = {n: i for i, n in enumerate(BONES)}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------------------------------------------------------------- weights
def chain(s, nodes):
    """nodes: (bone, from, to) in order along a limb; between them the weight slides across"""
    n = len(s); a = np.full(n, nodes[0][0]); b = a.copy(); w = np.zeros(n)
    for (b0, _, e0), (b1, s1, _) in zip(nodes, nodes[1:]):
        m = s > e0; a = np.where(m, b0, a); b = np.where(m, b1, b); w = np.where(m, smooth(e0, s1, s), w)
    return a, b, w
def w_top(v):
    x = np.abs(v[:, 0]); L = v[:, 0] < 0; a = np.empty(len(v), int); b = a.copy(); w = np.empty(len(v))
    ty = smooth(.12, .72, v[:, 1])
    for side, m in (('L', L), ('R', ~L)):
        A, C, W = chain(x[m], [(-1, 0, .30), (B['hSh' + side], .40, .41), (B['ua' + side], .56, EL - .15), (B['hEl' + side], EL - .01, EL + .01), (B['fa' + side], EL + .15, WR - .08), (B['hWr' + side], WR - .01, WR + .01), (B['ha' + side], WR + .06, 9)])
        a[m], b[m], w[m] = A, C, W
    # under the arm the side of the chest should stay with the chest
    low = (a == -1) & (b != -1); w = np.where(low, w * smooth(.62, .86, v[:, 1]), w)
    tor = (a == -1) & (w < 1e-3); a = np.where(tor, B['pelvis'], a); b = np.where(tor, B['chest'], b); w = np.where(tor, ty, w)
    a = np.where(a == -1, B['chest'], a); b = np.where(b == -1, B['chest'], b)
    return a, b, w
def w_leg(v):
    y = -v[:, 1]; L = v[:, 0] < 0; a = np.empty(len(v), int); b = a.copy(); w = np.empty(len(v))
    for side, m in (('L', L), ('R', ~L)):
        A, C, W = chain(y[m], [(B['pelvis'], -9, .0), (B['hHip' + side], .12, .13), (B['th' + side], .30, -KN - .17), (B['hKn' + side], -KN - .01, -KN + .01), (B['sh' + side], -KN + .17, 9)])
        a[m], b[m], w[m] = A, C, W
    mid = (a == B['pelvis']); w = np.where(mid, w * smooth(.0, .07, np.abs(v[:, 0])), w)
    return a, b, w
def w_side(name):
    def f(v): i = np.where(v[:, 0] < 0, B[name + 'L'], B[name + 'R']); return i, i, np.zeros(len(v))
    return f
def w_one(name): return lambda v: (np.full(len(v), B[name]),) * 2 + (np.zeros(len(v)),)
def w_neck(v): n = len(v); return np.full(n, B['chest']), np.full(n, B['neck']), smooth(1.0, 1.12, v[:, 1])

# ---------------------------------------------------------------- body
torso_core = SU(.16, ell((0, .70, .0), (.285, .40, .19)), ell((0, .32, .0), (.215, .34, .155)), ell((0, .02, -.01), (.255, .19, .175)))
def arm(rs, re, rw, k=.07, x0=SH - .04): return MIR(SU(k, cap((x0, .985, 0), (EL, 1, 0), rs, re), cap((EL, 1, 0), (WR, 1, 0), re, rw)))
neck = SU(.05, cap((0, .98, -.02), (0, 1.26, .0), .092, .084), MIR(cap((.05, 1.07, -.03), (.3, 1.0, -.02), .05, .055)))

def folds(items):
    """soft creases: each is a ridge (a, b, radius, height) raised out of the cloth"""
    parts = [(cap(a, b, r, r * .5), h, r) for a, b, r, h in items]
    def g(p):
        out = np.zeros(len(p), F); q = p.copy(); q[:, 0] = np.abs(q[:, 0])
        for f, h, r in parts: out += h * np.exp(-np.square(np.maximum(f(q) + r, 0) / r))
        return out
    return g

def hoodie():
    body = SU(.12, ell((0, .70, .0), (.325, .42, .225)), ell((0, .32, .005), (.282, .30, .205)), ell((0, .09, .01), (.326, .13, .240)))
    sl = MIR(SU(.09, cap((SH - .08, .975, 0), (.72, .985, 0), .128, .118), cap((.72, .985, 0), (EL, 1, 0), .118, .108), cap((EL, 1, 0), (1.22, .995, 0), .108, .112), ell((1.335, .985, 0), (.075, .118, .114))))
    yoke = MIR(cap((.0, 1.03, -.03), (.36, .975, -.01), .11, .12))
    f = SU(.11, body, yoke, sl)
    f = DISP(f, folds([((.80, 1.09, .02), (.98, .92, .1), .03, .016), ((.90, 1.1, .03), (1.05, .95, .1), .026, .013), ((1.10, 1.09, .03), (1.21, .92, .1), .028, .014), ((.66, .90, .09), (.52, .99, .12), .03, .012),
        ((.29, .88, .12), (.13, .73, .2), .036, .022), ((.31, .72, .1), (.18, .60, .2), .032, .018), ((.33, .22, .08), (.18, .30, .19), .032, .016), ((.31, .36, .05), (.2, .42, .18), .028, .011)]))
    f = INT(f, plane((0, -1, 0), -.045), .03) # flat along the bottom, where the ribbing starts
    f = SUB(f, ell((0, 1.19, .05), (.135, .17, .15)), .03)
    return f
def hood():
    # the hood lies open on the shoulders: a thick soft collar round the neck with a bag behind
    ring = SU(.05, *[cap(a, b, ra, rb) for a, b, ra, rb in [((-.075, .97, .205), (-.165, 1.045, .10), .05, .072), ((-.165, 1.045, .10), (-.2, 1.10, -.05), .072, .088), ((-.2, 1.10, -.05), (-.11, 1.12, -.18), .088, .1), ((-.11, 1.12, -.18), (.11, 1.12, -.18), .1, .1), ((.11, 1.12, -.18), (.2, 1.10, -.05), .1, .088), ((.2, 1.10, -.05), (.165, 1.045, .10), .088, .072), ((.165, 1.045, .10), (.075, .97, .205), .072, .05)]])
    bag = ell((0, .97, -.235), (.2, .23, .12)); f = SU(.08, ring, bag)
    return SUB(f, ell((0, 1.24, -.02), (.125, .22, .14)), .04)
strings = MIR(SU(.01, cap((.062, .97, .247), (.075, .70, .243), .0125), cap((.075, .70, .243), (.077, .64, .238), .02)))
def rib(y0, y1, r, z, n, depth=.006, k=.02):
    """a ribbed band round the waist"""
    f = INT(INT(ell((0, (y0 + y1) / 2, .005), (r, (y1 - y0) * 1.5, z)), plane((0, 1, 0), y1), k), plane((0, -1, 0), -y0), k)
    return DISP(f, lambda p: depth * np.cos(np.arctan2(p[:, 2], p[:, 0]) * n))
def cuff(x0, x1, r, n=14):
    f = INT(INT(cap((x0 - .1, 1, 0), (x1 + .1, 1, 0), r, r * .94), plane((1, 0, 0), x1), .015), plane((-1, 0, 0), -x0), .015)
    f = MIR(f); return DISP(f, lambda p: .0045 * np.cos(np.arctan2(p[:, 2], p[:, 1] - 1) * n))

def tee():
    body = SU(.12, ell((0, .70, .0), (.315, .42, .21)), ell((0, .30, .0), (.268, .34, .188)), ell((0, .02, .0), (.325, .26, .23)))
    f = SU(.10, body, MIR(cap((.0, 1.02, -.03), (.36, .975, -.01), .1, .115)), MIR(cap((SH - .08, .975, 0), (.80, .975, 0), .122, .142)))
    f = DISP(f, folds([((.29, .86, .12), (.14, .72, .2), .034, .018), ((.28, .62, .1), (.16, .55, .19), .03, .012), ((.27, .12, .08), (.12, .24, .19), .034, .016), ((.60, .88, .1), (.46, .98, .12), .03, .014), ((.0, .08, .2), (.12, .14, .2), .03, .008)]))
    f = INT(f, plane((0, -1, 0), .09), .02); f = INT(f, MIR(plane((1, .12, 0), .82)), .02)
    f = SUB(f, MIR(cap((.55, .985, 0), (1.2, .985, 0), .1, .118)), .012); f = SUB(f, ell((0, -.15, 0), (.295, .17, .205)), .02)
    return SUB(f, ell((0, 1.17, .05), (.125, .17, .15)), .02)
tee_collar = torus((0, 1.045, .03), (0, 1, .42), .138, .024, .7)
def jacket():
    # a cropped, fitted jacket with a stand-up collar and bell sleeves
    body = SU(.12, ell((0, .72, .0), (.305, .40, .205)), ell((0, .36, .0), (.245, .30, .178)))
    sl = MIR(SU(.07, cap((SH - .07, .975, 0), (EL, 1, 0), .112, .092), cap((EL, 1, 0), (1.12, 1, 0), .092, .096), cap((1.12, 1, 0), (1.40, .985, 0), .096, .175)))
    f = SU(.10, body, MIR(cap((.0, 1.02, -.03), (.36, .98, -.01), .1, .112)), sl)
    f = DISP(f, folds([((.29, .86, .12), (.14, .72, .2), .03, .014), ((.82, 1.07, .02), (.98, .94, .08), .026, .012), ((.92, 1.08, .02), (1.04, .96, .08), .022, .01), ((.25, .4, .08), (.12, .46, .18), .03, .012)]))
    f = INT(f, MIR(plane((1, .0, 0), 1.40)), .015); f = SUB(f, MIR(cap((1.22, .99, 0), (1.5, .985, 0), .08, .19)), .01)
    f = INT(f, plane((0, -1, 0), -.17), .02); f = SUB(f, ell((0, .1, 0), (.215, .2, .15)), .02)
    return SUB(f, ell((0, 1.2, .06), (.125, .2, .16)), .02)
jacket_collar = SUB(INT(cap((0, .98, -.0), (0, 1.16, -.005), .165, .15), plane((0, 1, .35), 1.115), .012), SU(.02, cap((0, .9, 0), (0, 1.3, .0), .135, .125), MIR(box((0, 1.12, .2), (.05, .12, .12)))), .01)
under = SU(.1, ell((0, .32, .0), (.222, .34, .16)), ell((0, .06, -.005), (.25, .2, .17)))

def joggers():
    # full thigh, neat knee, a calf set back, and the cloth gathering over the cuff
    leg = MIR(SU(.07, cap((HIPX - .030, -.08, .0), (HIPX, KN, .014), .150, .097), cap((HIPX, KN, .014), (HIPX + .004, -1.10, -.026), .097, .106), cap((HIPX + .004, -1.10, -.026), (HIPX, -1.40, -.006), .106, .080), ell((HIPX, -1.445, .004), (.100, .055, .104))))
    f = SU(.09, ell((0, .05, -.005), (.262, .18, .185)), leg)
    f = DISP(f, folds([((.33, -.08, .08), (.12, -.16, .15), .03, .010), ((.29, -.80, .08), (.15, -.90, .11), .026, .007), ((.30, -1.34, .05), (.13, -1.42, .1), .024, .012), ((.12, -1.24, .08), (.28, -1.30, .08), .022, .009)]))
    return INT(f, plane((0, -1, 0), 1.492), .012)
jog_cuff = DISP(MIR(INT(INT(cap((HIPX, -1.4, -.01), (HIPX, -1.75, -.03), .080, .062), plane((0, 1, 0), -1.482), .012), plane((0, -1, 0), 1.56), .012)), lambda p: .002 * np.cos(np.arctan2(p[:, 2], np.abs(p[:, 0]) - HIPX) * 13))
def shorts():
    f = SU(.09, ell((0, .05, -.005), (.245, .17, .172)), MIR(cap((HIPX - .06, -.05, -.005), (HIPX + .02, -.72, .0), .150, .180)))
    f = DISP(f, folds([((.34, -.08, .08), (.12, -.18, .16), .032, .014), ((.36, -.45, .06), (.24, -.25, .16), .03, .01), ((.1, -.5, .12), (.18, -.35, .16), .028, .009)]))
    f = INT(f, plane((0, -1, 0), .62), .015)
    return SUB(f, MIR(cap((HIPX + .015, -.5, 0), (HIPX + .02, -.8, 0), .115, .150)), .01)
sock = MIR(SU(.03, cap((HIPX, -1.0, -.010), (HIPX, -1.17, -.028), .085, .095), cap((HIPX, -1.17, -.028), (HIPX, -1.62, .0), .095, .053), INT(cap((HIPX, -.95, 0), (HIPX, -1.1, -.004), .096, .097), INT(plane((0, 1, 0), -.99), plane((0, -1, 0), 1.075), .01), .01)))
sock_band = MIR(torus((HIPX, -1.10, -.012), (0, 1, 0), .092, .011, .55))
def flares():
    leg = MIR(SU(.08, cap((HIPX - .035, -.05, -.005), (HIPX, KN, .01), .146, .092), cap((HIPX, KN, .01), (HIPX + .01, -1.15, .0), .092, .112), cap((HIPX + .01, -1.15, 0), (HIPX + .02, -1.72, .02), .118, .215)))
    f = SU(.09, ell((0, .03, -.005), (.256, .17, .18)), leg)
    f = DISP(f, folds([((.32, -.08, .08), (.12, -.16, .15), .03, .012), ((.30, -.80, .06), (.15, -.90, .11), .024, .012), ((.33, -1.7, .1), (.24, -1.05, .11), .03, .014), ((.1, -1.7, .14), (.17, -1.1, .12), .03, .012)]))
    f = INT(f, plane((0, -1, 0), 1.70), .012)
    return SUB(f, MIR(cap((HIPX + .015, -1.5, 0), (HIPX + .02, -1.8, .02), .1, .215)), .01)
legs_skin = MIR(SU(.05, cap((HIPX, -.3, 0), (HIPX, KN, .01), .122, .072), ell((HIPX, KN + .01, .022), (.069, .085, .07)), cap((HIPX, KN, .01), (HIPX, -1.10, -.028), .070, .088), cap((HIPX, -1.10, -.028), (HIPX, AN + .02, 0), .088, .045)))
arms_skin = MIR(SU(.05, cap((.5, .985, 0), (EL, 1, 0), .078, .064), cap((EL, 1, 0), (1.12, 1, 0), .066, .066), cap((1.12, 1, 0), (WR + .03, 1, 0), .066, .046)))
belt = rib(-.05, .035, .278, .200, 1, 0, .015)

# trainers: a chunky sole with a wedge, a padded collar, a tongue and a toe cap. Built along +z from the heel.
def shoe_parts():
    up = SU(.07, ell((0, -.055, -.055), (.092, .10, .115)), ell((0, -.085, .12), (.103, .072, .17)), ell((0, -.095, .225), (.092, .055, .085)), cap((0, -.02, -.055), (0, .075, -.07), .083, .086))
    up = INT(up, plane((0, -1, 0), .118), .01); up = SUB(up, ell((0, .16, -.06), (.066, .12, .07)), .02)
    sole = INT(INT(SU(.05, ell((0, -.13, -.06), (.112, .08, .13)), ell((0, -.13, .15), (.122, .075, .185))), plane((0, 1, -.02), -.092), .012), plane((0, -1, 0), .16), .016)
    toe = INT(OFF(up, .008), SU(.02, ell((0, -.11, .30), (.12, .085, .09))), .01)
    heel = INT(OFF(up, .010), box((0, -.01, -.17), (.05, .13, .055), .02), .01)
    tongue = SU(.02, cap((0, .02, .035), (0, .115, .0), .05, .042)); tongue = INT(tongue, ell((0, .06, .03), (.06, .13, .036)), .015)
    laces = U(*[cap((-.045, y, z), (.045, y, z), .0125) for y, z in [(.018, .082), (-.006, .118), (-.026, .155)]])
    swoosh = INT(OFF(up, .006), U(*[MIR(cap((.07, -.10 + k * .012, -.06 + k * .055), (.11, .0 + k * .002, -.02 + k * .05), .012)) for k in (0, 1)]), .004)
    coll = torus((0, .085, -.068), (0, 1, -.12), .072, .02, .9)
    return dict(up=up, sole=sole, toe=toe, heel=heel, tongue=tongue, laces=laces, stripe=swoosh, coll=coll)
def on_feet(f): return MIR(XF(f, ry(.0), (HIPX, AN + .046, 0), 1.16))

# gloves. Built along +x from the wrist, palm down, thumb forward (+z).
def hand(open_):
    palm = SU(.03, ell((.085, 0, .0), (.088, .043, .080)), ell((.13, .004, .0), (.062, .042, .084)), cap((-.02, 0, 0), (.04, 0, 0), .054, .058))
    if open_:
        fs = []
        for z, a, l, r in [(.064, .20, .118, .0265), (.022, .06, .135, .0275), (-.021, -.08, .126, .0265), (-.06, -.25, .098, .024)]:
            d = np.array([np.cos(a), -.10, np.sin(a)]); s = np.array([.160, .002, z]); m = s + d * l * .55; e = m + np.array([np.cos(a), -.34, np.sin(a)]) * l * .5
            fs.append(SU(.01, cap(s, m, r * 1.06, r), cap(m, e, r, r * .86)))
        th = SU(.015, cap((.055, -.01, .06), (.115, -.012, .118), .032, .029), cap((.115, -.012, .118), (.168, -.014, .142), .029, .023))
        f = SU(.022, palm, SU(.006, *fs)); return SU(.03, f, th)
    fs = []
    for z, r in [(.061, .031), (.0205, .032), (-.0205, .031), (-.059, .029)]:
        fs.append(SU(.006, cap((.150, .018, z), (.205, .002, z), r, r), cap((.205, .002, z), (.195, -.052, z * .97), r, r * .95), cap((.195, -.052, z * .97), (.135, -.064, z * .94), r * .95, r * .85)))
    th = SU(.012, cap((.06, -.02, .064), (.125, -.05, .098), .034, .031), cap((.125, -.05, .098), (.185, -.074, .066), .031, .026))
    return SU(.014, SU(.02, palm, SU(.004, *fs)), th)
def on_hands(f): return MIR(XF(f, at=(WR, 1, 0), s=1.22))
glove_cuff = MIR(SUB(INT(INT(cap((WR - .1, 1, 0), (WR + .1, 1, 0), .072, .082), plane((-1, 0, 0), -(WR - .03)), .012), plane((1, 0, 0), WR + .052), .012), cap((WR - .2, 1, 0), (WR - .0, 1, 0), .05), .01))

# ---------------------------------------------------------------- head (in units of R, centred on the skull)
def head_l():
    f = SU(.42, sph((0, .10, -.04), .985), ell((0, -.40, .16), (.66, .50, .70)), ell((0, -.74, .42), (.26, .20, .30)))
    f = SU(.12, f, ell((0, -.33, .905), (.045, .06, .085)))            # nose
    return SU(.06, f, MIR(ell((.955, -.16, -.03), (.10, .24, .17))))
def face_n(p):
    """clean shading for the face: normals of a smoother shape, without nose and cheeks"""
    return grad(SU(.6, sph((0, .10, -.04), .985), ell((0, -.42, .12), (.62, .52, .72))), p, .02)
H = lambda f: XF(f, at=(0, HEAD_Y, HEAD_Z), s=R)
skull = sph((0, .10, -.04), 1.0)
def scalp(front=.62, low=-.25, puff=.075, side=.0):
    """hair close to the head: covers the skull behind the hairline"""
    f = OFF(SU(.3, skull, ell((0, -.1, -.25), (.93, .75, .8))), puff)
    cut = SU(.12, ell((0, -.22, .92), (.80 - side, front + .02, .80)), box((0, -1.35, .3), (2, 1.0 + low, 2), .1))
    return SUB(f, cut, .08)
def fringe(items, r=.2, z=.98, y0=.92, flat=.5):
    out = []
    for x0, x1, y1, rr in items: # from the parting, over the brow, down to a tip
        a = (x0, y0, .55 - abs(x0) * .1); m = ((x0 + x1) / 2 * 1.12, (y0 + y1) / 2 + .20, z + .16 - abs(x0 + x1) * .12); e = (x1, y1, max(.35, (z + .06) - x1 * x1 * .52))
        out.append(lock([a, m, e], r * rr, flat, (x1 * .7, .25, 1)))
    return out
def side_locks(y=-.75, x=.95, r=.17, z=.32, curl=0): return [lock([(s * .62, .75, .45), (s * 1.16, .25, z + .12), (s * (x + .02), y * .4, z + .08), (s * (x - .06 + curl), y, z + .06)], r, .55, (s, .1, .35)) for s in (-1, 1)]

def hair(style):
    acc = []
    if style == 'spikes':   # swept up and to one side
        L = fringe([(.10, -.62, .02, 1.05), (.14, -.24, -.06, 1.15), (.20, .16, .0, 1.05), (.30, .52, .10, 1.0), (.40, .82, .06, .8), (-.1, -.92, .0, .85)], .22)
        L += side_locks(-.42, .98, .15)
        # each spike starts deep in the skull and leaves it on a curve, so they grow out of one mass
        for a, m, e, r in [((-.30, .45, .45), (-.80, 1.30, .85), (-1.42, 1.46, .55), .42), ((-.05, .5, .5), (-.30, 1.62, 1.02), (-.95, 2.06, .62), .46), ((.18, .5, .5), (.22, 1.78, 1.02), (-.12, 2.38, .62), .48), ((.42, .45, .45), (.78, 1.50, .88), (.74, 2.18, .45), .45), ((.55, .35, .35), (1.18, 1.02, .66), (1.46, 1.58, .22), .40), ((.6, .15, .1), (1.30, .55, .25), (1.78, .80, -.15), .36), ((-.55, .2, .15), (-1.20, .62, .30), (-1.74, .72, -.1), .38),
            ((-.35, .5, -.2), (-.80, 1.45, -.25), (-1.05, 1.95, -.65), .46), ((.1, .55, -.2), (.15, 1.80, -.35), (.25, 2.25, -.95), .50), ((.45, .4, -.2), (1.0, 1.25, -.35), (1.32, 1.62, -.8), .44), ((-.4, .1, -.5), (-1.1, .3, -1.0), (-1.5, .2, -1.25), .40), ((.4, .1, -.5), (1.1, .3, -1.0), (1.5, .2, -1.25), .40), ((0, .3, -.6), (0, .7, -1.5), (0, .5, -1.9), .46), ((-.3, -.2, -.5), (-.8, -.5, -1.1), (-.95, -1.05, -1.1), .34), ((.3, -.2, -.5), (.8, -.5, -1.1), (.95, -1.05, -1.1), .34)]:
            L.append(lock([a, m, e], r, .8, (0, .1, 1) if abs(e[2]) < .7 else None, n=11, belly=.05, pw=1.0))
        f = SU(.055, scalp(.60, -.35, .02), *L)
    elif style == 'tails':  # blunt fringe and a hairband; the tails themselves move
        L = fringe([(-.30, -.74, .02, .95), (-.18, -.44, -.04, 1.0), (-.05, -.13, -.02, 1.05), (.10, .20, -.05, 1.0), (.22, .50, -.02, 1.0), (.32, .78, .03, .9)], .215, y0=.98) + side_locks(-.95, .98, .16)
        tuft = [lock([(s * .5, .9, -.1), (s * .95, 1.35, -.05), (s * 1.06, .95, -.2)], .3, .8, (0, 0, 1)) for s in (-1, 1)]
        f = SU(.045, scalp(.62, -.55), *L, *tuft)
        band = SHELL(OFF(scalp(.62, -.55, .10), .02), .03); arc = INT(OFF(skull, .175), box((0, .9, .12), (1.3, 1.1, .095), .04), .03); acc.append((arc, ACC, 500))
        acc.append((MIR(torus((.80, .98, -.14), (.75, .55, 0), .17, .085)), ACC, 500))
    elif style == 'quiff':  # one big wave rolling up off the forehead
        L = [lock([(-.55, .55, .72), (-.5, 1.25, 1.12), (.0, 1.75, .9), (.46, 1.68, .55)], .36, .75, (0, .5, 1)), lock([(-.2, .6, .82), (-.05, 1.3, 1.25), (.5, 1.72, .95), (.98, 1.45, .6)], .38, .75, (0, .5, 1)), lock([(.2, .6, .80), (.42, 1.15, 1.18), (.92, 1.35, .85), (1.26, .98, .45)], .34, .75, (.2, .5, 1)), lock([(.45, .62, .7), (.78, .8, .95), (1.1, .8, .6), (1.22, .45, .3)], .24, .7, (.4, .4, 1)),
             lock([(-.62, .55, .6), (-.95, .95, .65), (-.9, 1.45, .35), (-.5, 1.75, .2)], .3, .75, (-.5, .3, 1))]
        for a, m, e, r in [((-.5, .85, -.2), (-.75, 1.4, -.2), (-.4, 1.8, -.4), .32), ((.1, .95, -.1), (.2, 1.6, -.1), (.6, 1.85, -.4), .36), ((.6, .8, -.2), (1.05, 1.15, -.2), (1.35, 1.1, -.5), .3), ((-.4, .5, -.8), (-.8, .8, -1.1), (-.9, .8, -1.4), .32), ((.4, .5, -.8), (.8, .8, -1.1), (.9, .8, -1.4), .32), ((0, .0, -.95), (0, -.1, -1.3), (0, -.5, -1.4), .32)]: L.append(lock([a, m, e], r, .75, None, belly=.3))
        L += side_locks(-.28, .97, .12, .25); L += [lock([(-.3, .82, .8), (-.42, .55, 1.12), (-.60, .22, .86)], .10, .6, (0, 0, 1))]
        f = SU(.045, scalp(.72, -.35), *L)
        acc.append((INT(OFF(skull, .115), XF(box((0, 0, 0), (1.4, .085, 1.4), .03), rx(.26), (0, .47, 0)), .025), ACC, 600))
    elif style == 'flow':   # long, parted at the side, with a star clip
        L = fringe([(.22, -.40, .10, 1.15), (.20, -.74, -.12, 1.1), (.28, .02, .22, .9), (.36, .62, .02, 1.05), (.42, .86, -.18, .9)], .235, y0=.95) + side_locks(-1.75, 1.02, .235, .30, .1)
        L += [lock([(s * .7, .5, -.2), (s * 1.35, -.1, -.25), (s * 1.22, -1.1, -.3), (s * 1.42, -1.95, -.25)], .34, .6, (s, 0, .4)) for s in (-1, 1)] + [lock([(s * .5, .5, -.7), (s * .9, -.3, -1.0), (s * .75, -1.2, -.85), (s * .9, -2.15, -.75)], .4, .6, (s * .4, 0, -1)) for s in (-1, 1)] + [lock([(0, .5, -.9), (0, -.3, -1.2), (0, -1.3, -1.0), (0, -2.3, -.85)], .46, .6, (0, 0, -1))]
        L += [lock([(.1, 1.0, .1), (.0, 1.5, .25), (-.32, 1.62, .15)], .09, .8, (0, 0, 1))]
        f = SU(.05, scalp(.62, -.7), *L)
        acc.append((XF(star3(.24, .06), ry(.55) @ rx(-.25), (.72, .52, .86)), ACC, 300))
    elif style == 'afro':   # a cloud of curls held up by a sweatband
        rng = np.random.RandomState(4); pts = []
        for i in range(120):
            u = (i + .5) / 120; ph = i * 2.39996; y = 1 - u * 1.55; r_ = np.sqrt(max(0, 1 - y * y)); pts.append((np.cos(ph) * r_, y, np.sin(ph) * r_))
        c0 = V(0, .62, -.28); L = [ell((0, .62, -.28), (1.28, 1.16, 1.12))]
        for q in pts:
            P = c0 + V(q[0] * 1.30, q[1] * 1.18, q[2] * 1.16)
            if P[2] > .52 and P[1] < .72: continue
            L.append(sph(P, .235 + rng.rand() * .07))
        f = SU(.035, scalp(.70, -.45), SU(.05, *L)); f = SUB(f, ell((0, -.28, 1.0), (.84, .80, .8)), .05)
        acc.append((INT(OFF(skull, .13), XF(box((0, 0, 0), (1.4, .125, 1.4), .04), rx(.30), (0, .50, 0)), .03), ACC, 500))
    elif style == 'mohawk': # a tall crest, shaved sides
        L = []
        for i, (z, h, l) in enumerate([(.78, .55, .42), (.62, .95, .72), (.32, 1.15, .98), (-.05, 1.2, 1.08), (-.42, 1.05, 1.02), (-.75, .72, .9), (-.95, .3, .74), (-.98, -.12, .55)]):
            b = V(0, .10, -.04); d = V(0, h - .1, z + .04); d = d / np.linalg.norm(d); s = b + d * .85; e = b + d * (1.08 + l) + V(0, .1, -.22 if z < .7 else .12); m = (s + e) / 2 + V((-1) ** i * .07, .12, .16)
            for sx in (-1, 1): L.append(lock([s + V(sx * .10, 0, 0), m + V(sx * .12, 0, 0), e + V(sx * .10, (sx > 0) * -.2, 0)], .36, .72, (1, 0, 0), belly=.1, pw=1.0))
        L += [lock([(-.02, .95, .72), (-.18, .75, 1.2), (-.34, .26, 1.0)], .15, .55, (0, .2, 1)), lock([(.05, .95, .72), (.12, .72, 1.22), (.02, .34, 1.05)], .14, .55, (0, .2, 1))]
        f = SU(.045, scalp(.66, -.42, .02), *L)
        acc += [(MIR(sph((1.06, -.38, .02), .07)), ACC, 160), (MIR(INT(OFF(skull, .045), U(*[cap((.8, .25 + k * .16, .55), (.8, .32 + k * .16, -.5), .022) for k in (0, 1)]), .005)), ACC, 300)]
    elif style == 'bob':    # sharp bob, ribbon bow
        L = fringe([(-.28, -.72, .04, 1.0), (-.16, -.42, -.03, 1.05), (.0, -.10, .0, 1.05), (.12, .22, -.04, 1.05), (.24, .52, -.01, 1.0), (.34, .78, .05, .9)], .22, y0=.98)
        for s in (-1, 1): L += [lock([(s * .55, .85, .2), (s * 1.28, .35, .3), (s * 1.20, -.55, .32), (s * .84, -.98, .56)], .33, .55, (s, .1, .3), belly=.5), lock([(s * .6, .7, -.2), (s * 1.34, .1, -.25), (s * 1.28, -.6, -.15), (s * .98, -1.02, .1)], .38, .6, (s, 0, 0), belly=.5), lock([(s * .4, .6, -.6), (s * .9, .0, -1.1), (s * .9, -.6, -.95), (s * .72, -1.05, -.6)], .42, .6, (s * .5, 0, -1), belly=.5)]
        L += [lock([(0, .6, -.8), (0, .0, -1.3), (0, -.6, -1.15), (0, -1.05, -.8)], .46, .6, (0, 0, -1), belly=.5)]
        f = SU(.045, scalp(.62, -.75), *L)
        bow = XF(SU(.03, MIR(SU(.05, ell((.27, .06, 0), (.24, .17, .09)), ell((.40, .10, .0), (.10, .20, .085)))), ell((0, 0, .03), (.09, .1, .1)), MIR(lock([(.04, -.02, 0), (.16, -.2, .02), (.2, -.42, .0)], .1, .5, (0, 0, 1)))), rz(-.35) @ rx(-.35), (.50, 1.05, .45)); acc.append((bow, ACC, 700))
    elif style == 'pony':   # high ponytail (the tail moves), swept fringe, visor
        L = fringe([(.30, -.24, .04, 1.1), (.24, -.60, -.05, 1.1), (.18, -.88, -.2, .95), (.40, .22, .16, .95), (.44, .66, .04, 1.0)], .225, y0=.92) + side_locks(-.8, .98, .13)
        L += [lock([(0, .8, -.45), (.0, 1.25, -.75), (.0, 1.2, -1.05)], .36, .9, (0, 1, .2))]
        f = SU(.045, scalp(.62, -.5), *L)
        visor = INT(OFF(skull, .165), XF(box((0, 0, 0), (1.4, .10, 1.4), .03), rx(.24), (0, .60, 0)), .03); acc += [(visor, ACC, 700), (torus((0, 1.13, -.72), (0, .55, -.8), .21, .085), ACC, 300)]
    elif style == 'buns':
        L = fringe([(-.02, -.70, .06, 1.0), (.0, -.36, .10, 1.05), (.02, .02, .22, .8), (.04, .36, .10, 1.05), (.06, .72, .04, 1.0)], .225, y0=.98) + side_locks(-1.05, 1.0, .17, .34, .06)
        def spiral(p): return .035 * np.sin(np.arctan2(p[:, 1] - 1.12, np.abs(p[:, 0]) - .74) * 3 + ln(p - V(0, 1.12, -.12)) * 9)
        L += [DISP(MIR(sph((.74, 1.12, -.12), .46)), spiral)]
        f = SU(.04, scalp(.62, -.55), *L); acc.append((MIR(torus((.56, .86, -.08), (.62, .72, 0), .27, .085)), ACC, 500))
    else:                   # the coach: backwards cap, headphones
        L = fringe([(.0, -.50, .10, .95), (.05, -.12, .06, 1.0), (.12, .28, .14, .95), (.2, .62, .10, .9)], .2, y0=.75) + side_locks(-.62, .97, .14)
        f = SU(.045, INT(scalp(.62, -.6), plane((0, 1, .15), .62), .03), *L)
        cap_ = SU(.05, INT(OFF(skull, .15), plane((0, -1, .35), -.30), .03)); brim = INT(XF(ell((0, 0, 0), (.72, .07, .72)), rx(-.32), (0, .28, -1.22)), plane((0, 0, 1), -.7), .03)
        acc += [(SU(.05, cap_, brim, sph((0, 1.27, -.04), .07)), ACC, 1000), (INT(torus((0, .0, .02), (0, 0, 1), 1.215, .07, .5), plane((0, -1, 0), .05), .02), DARK, 500), (MIR(SU(.03, ell((1.13, -.08, .02), (.13, .31, .31)))), DARK, 400), (MIR(ell((1.255, -.08, .02), (.055, .2, .2))), WHITE, 200)]
    return f, acc
def star3(r, t):
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 1]); a = np.abs((a + np.pi / 5) % (2 * np.pi / 5) - np.pi / 5); q = np.sqrt(p[:, 0] ** 2 + p[:, 1] ** 2)
        x, y = q * np.sin(a), q * np.cos(a); d = (y - r) * np.sin(.62) + x * np.cos(.62) * 1.25
        return smax(d * .8, np.abs(p[:, 2]) - t * (1.4 - q / r), .02)
    return f
STYLES = ['spikes', 'tails', 'quiff', 'flow', 'afro', 'mohawk', 'bob', 'pony', 'buns', 'cap']

def crown():
    band = SHELL(torus((0, 0, 0), (0, 1, 0), .5, .001, .35), .05); pts = [XF(ell((0, 0, 0), (.1, .26, .05)), ry(a), (np.sin(a) * .5, .16, np.cos(a) * .5)) for a in np.linspace(0, 2 * np.pi, 7)[:-1]]
    return SU(.05, band, *pts, *[sph((np.sin(a) * .5, .43, np.cos(a) * .5), .06) for a in np.linspace(0, 2 * np.pi, 7)[:-1]])

# ---------------------------------------------------------------- the list of pieces
A = 2.0; BX = ((-1.75, -.35, -.5), (1.75, 1.35, .5)); LG = ((-.6, -1.9, -.5), (.6, .3, .5)); HD = ((-2.1, -2.6, -1.95), (2.1, 2.75, 1.75))
HDW = lambda b: tuple(tuple(c * R + o for c, o in zip(e, (0, HEAD_Y, HEAD_Z))) for e in b)
HAND = ((-1.85, .82, -.28), (1.85, 1.2, .28)); FEET = ((-.40, -1.9, -.33), (.40, -1.45, .48)); ARMS = ((-1.6, .84, -.16), (1.6, 1.16, .16)); NK = ((-.4, .85, -.3), (.4, 1.3, .3))
def P(cut, mat, f, bounds, res, tris, w, ink=1.0): return dict(cut=cut, mat=mat, f=f, bounds=bounds, res=res, tris=tris, w=w, ink=ink)
def pieces():
    D = {
        'neck': P('*', SKIN, neck, NK, .012, 420, w_neck), 'head': P('*', FACE, H(head_l()), HDW(((-1.2, -1.1, -1.15), (1.2, 1.25, 1.15))), .010, 2400, w_one('head')),
        'hand_open': P('*open', GLOVE, on_hands(hand(True)), HAND, .0085, 2200, w_side('ha'), .8), 'hand_fist': P('*fist', GLOVE, on_hands(hand(False)), HAND, .0085, 2000, w_side('ha'), .8), 'glove_cuff': P('*', ACC, glove_cuff, HAND, .009, 420, w_side('hWr'), .8),
        'hoodie': P('hoodie', MAIN, hoodie(), BX, .0125, 5200, w_top), 'hood': P('hoodie', MAIN2, hood(), NK[0:0] or ((-.45, .65, -.45), (.45, 1.3, .35)), .013, 1000, w_one('chest')), 'strings': P('hoodie', WHITE, strings, ((-.2, .55, .1), (.2, 1.05, .32)), .007, 240, w_top, .55),
        'hem': P('hoodie', ACC, rib(-.065, .062, .318, .236, 30, .005), ((-.4, -.2, -.35), (.4, .2, .35)), .008, 1500, w_top), 'cuffs': P('hoodie', ACC, cuff(1.36, 1.45, .078), ARMS, .008, 420, w_side('fa')),
        'joggers': P('hoodie', DARK, joggers(), LG, .012, 3400, w_leg), 'jog_cuff': P('hoodie', DARK, jog_cuff, ((-.4, -1.72, -.2), (.4, -1.45, .2)), .009, 420, w_side('sh')), 'ankle': P('hoodie', SKIN, MIR(cap((HIPX, -1.56, 0), (HIPX, -1.70, 0), .054)), ((-.3, -1.8, -.1), (.3, -1.45, .1)), .011, 160, w_side('sh')),
        'tee': P('tee', MAIN, tee(), BX, .012, 4200, w_top), 'tee_collar': P('tee', ACC, tee_collar, NK, .009, 420, w_one('chest'), .8), 'arms': P('tee', SKIN, arms_skin, ARMS, .011, 1200, w_top), 'shorts': P('tee', DARK, shorts(), LG, .012, 2600, w_leg), 'legs': P('tee', SKIN, legs_skin, LG, .012, 1000, w_leg), 'socks': P('tee', SHIN, sock, LG, .010, 1000, w_side('sh')), 'sock_band': P('tee', ACC, sock_band, LG, .009, 300, w_side('sh'), .5),
        'jacket': P('flares', MAIN, jacket(), BX, .012, 4600, w_top), 'collar': P('flares', MAIN2, jacket_collar, NK, .009, 700, w_one('chest')), 'under': P('flares', WHITE, under, BX, .014, 500, w_top), 'fore': P('flares', SKIN, MIR(cap((1.2, 1, 0), (WR + .03, 1, 0), .062, .046)), ARMS, .011, 260, w_side('fa')), 'flares': P('flares', DARK, flares(), LG, .012, 3400, w_leg), 'belt': P('flares', ACC, belt, ((-.4, -.2, -.35), (.4, .2, .35)), .010, 460, w_one('pelvis')),
    }
    S = shoe_parts()
    for k, mat, tr, ink in [('up', SHOE, 900, 1), ('sole', WHITE, 640, 1), ('toe', WHITE, 420, .6), ('heel', ACC, 260, .6), ('tongue', WHITE, 300, .8), ('laces', WHITE, 360, .4), ('stripe', WHITE, 360, .4), ('coll', INK, 360, .8)]: D['shoe_' + k] = P('*', mat, on_feet(S[k]), FEET, .0085 if k in ('up', 'sole', 'tongue') else .0065, tr, w_side('ft'), ink)
    for s in STYLES:
        f, acc = hair(s); D['hair_' + s] = P('hair:' + s, HAIR, H(f), HDW(HD), .0115, 6000, w_one('head'))
        for i, (g, m, t) in enumerate(acc): D[f'hair_{s}_{i}'] = P('hair:' + s, m, H(g), HDW(HD), .0095, t, w_one('head'), .7)
    D['crown'] = P('crown', GOLD, crown(), ((-.7, -.2, -.7), (.7, .6, .7)), .02, 900, w_one('head'), .7)
    return D

def build(name):
    d = pieces()[name]; v, n, t = mesh(d['f'], *d['bounds'], d['res'], d['tris'])
    if name == 'head':
        q = (v - V(0, HEAD_Y, HEAD_Z)) / R; g = face_n(q); g = g / ln(g)[:, None]; k = smooth(-.1, .35, q[:, 2])[:, None]; n = n * (1 - k) + g * k; n = n / ln(n)[:, None]
    return name, v, n, t

def bake(meshes):
    """how boxed-in each point is, from the whole dressed figure: the shader pushes those places into shade"""
    D = pieces(); out = {}
    body = {c: U(*[D[k]['f'] for k in D if D[k]['cut'] in ('*', c, '*open') and k not in ('shoe_laces', 'shoe_stripe', 'strings')]) for c in ('hoodie', 'tee', 'flares')}
    for k, (v, n, t) in meshes.items():
        c = D[k]['cut']; scene = body[c] if c in body else body['hoodie']
        if c.startswith('hair:'): st = c[5:]; scene = U(H(head_l()), H(hair(st)[0]))
        if k == 'crown': out[k] = np.ones(len(v)); continue
        occ = np.zeros(len(v))
        light = V(-.38, .74, .55); light = light / np.linalg.norm(light)
        for h, w in [(.03, .5), (.06, .6), (.12, .7), (.22, .6)]: occ += w * np.clip((h - scene(v + n * h)) / h, 0, 1)
        # a drawn-in cast shadow: how much stands between this spot and the key light
        if k in ('neck', 'hoodie', 'hood', 'tee', 'jacket', 'collar', 'tee_collar', 'strings'):
            sh = np.zeros(len(v))
            for h in np.linspace(.05, .5, 10): sh = np.maximum(sh, np.clip(1 - scene(v + n * .025 + light * h) / (.10 * h + .01), 0, 1))
            occ += sh * (.9 if k == 'neck' else .55)
        a = np.clip(1 - occ / 1.5, 0, 1); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(v)), 1)
        for _ in range(3): a = .4 * a + .6 * np.bincount(e[:, 0], a[e[:, 1]], len(v)) / deg # neighbours even each other out, or the edge of the shade would stagger
        out[k] = a
    return out

def main():
    names = list(pieces()); want = [a for a in sys.argv[1:]]; M = {}
    if want and os.path.exists(CACHE): M = pickle.load(open(CACHE, 'rb'))
    todo = [n for n in names if n not in M or not want or any(n.startswith(w) for w in want)]
    with ProcessPoolExecutor(4) as ex:
        for n, v, nn, t in ex.map(build, todo): M[n] = (v, nn, t)
    M = {k: M[k] for k in names}; pickle.dump(M, open(CACHE, 'wb')); ao = bake(M); D = pieces()
    head = {'bones': BONES, 'scale': 1 / 8192, 'pieces': []}; blob = b''
    def put(a):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return o
    for k, (v, n, t) in M.items():
        a, b, w = D[k]['w'](v); head['pieces'].append(dict(name=k, cut=D[k]['cut'], mat=D[k]['mat'], nv=len(v), nt=len(t),
            pos=put(np.round(v * 8192).astype('<i2')), nrm=put(np.concatenate([np.round(n * 127), np.round(ao[k][:, None] * 127)], 1).astype('i1')), skin=put(np.stack([a, b, np.round(w * 255), np.round(D[k]['ink'] * smooth(.25, .62, ao[k]) * 255)], 1).astype('u1')), idx=put(t.astype('<u2'))))
    js = json.dumps(head, separators=(',', ':')).encode(); js += b' ' * (-(len(js) + 4) % 4); os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'wb').write(len(js).to_bytes(4, 'little') + js + blob)
    print(f'{len(M)} pieces, {sum(len(m[2]) for m in M.values())} triangles, {os.path.getsize(OUT) / 1e6:.2f} MB')
if __name__ == '__main__': main()
