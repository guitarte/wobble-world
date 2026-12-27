// The heroes: sculpted, cel-shaded comic characters driven by a player's joints.
// The camera only gives flat joints, so depth is worked out from how short a limb
// looks: a fist punched at the camera really does come out of the screen.
import * as THREE from 'three';
import { toonMat, inkMat, shadeOf, tint, INK } from './toon.js';
import { LOOK } from './look.js';
import { heroGeometry, pieceGeometry, hairTriangles, BONE, REST, SLOT } from './model.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const CAM_D = 13;



// A hero is plain data: colours, a hair style, an emblem and optional extras.
//   hairStyle: spikes | tails | quiff | flow | afro | mohawk | bob | pony | buns | cap
//   eyes: width, height and tilt of the eye, so no two faces are the same
//   extra: scarf | cape | none      long: hoodie and joggers (otherwise T-shirt and shorts)      flare: jacket and flares
export const HEROES = [
  { id: 'ember', eyes: [1.04, 0.92, 0.13], name: 'Ember', main: 0xff3f5e, dark: 0x2a2c62, accent: 0xffc928, skin: 0xffd3b0, hair: 0xf4efff, tip: 0xffb0a0, shin: 0x2b2d6e, glove: 0xffffff, shoe: 0xff3f5e, eye: 0xff7a1a, emblem: 'flame', long: true, hairStyle: 'spikes', extra: 'scarf' },
  { id: 'zeph', eyes: [1.02, 1.05, 0.02], name: 'Zeph', main: 0x18cfc2, dark: 0x27407a, accent: 0xff74b4, skin: 0xb0714c, hair: 0x4a55ea, tip: 0x67d8ff, shin: 0xffffff, glove: 0xffffff, shoe: 0xff74b4, eye: 0x24d6e0, lash: true, emblem: 'wave', long: false, hairStyle: 'tails' },
  { id: 'volt', eyes: [1.06, 0.80, 0.02], name: 'Volt', main: 0xffc21a, dark: 0x39307f, accent: 0x1fdcf5, skin: 0xf8cda4, hair: 0x2f7bff, tip: 0x8ff0ff, shin: 0x3b2f86, glove: 0xffffff, shoe: 0x1fdcf5, eye: 0x1f8cff, emblem: 'bolt', long: true, hairStyle: 'quiff' },
  { id: 'nova', eyes: [1.08, 0.94, 0.12], name: 'Nova', main: 0x9152ff, dark: 0x2c1d66, accent: 0x74ffb0, skin: 0x935c40, hair: 0xff86dc, tip: 0xffd0f4, shin: 0x2c1d66, glove: 0x74ffb0, shoe: 0xffffff, eye: 0x35e08a, lash: true, emblem: 'star', long: true, flare: true, hairStyle: 'flow' },
  { id: 'koa', eyes: [1.10, 1.00, -0.05], name: 'Koa', main: 0xff8433, dark: 0x1f4a5c, accent: 0x9dff4f, skin: 0xa66c45, hair: 0x35214c, tip: 0x5a3a78, shin: 0xffffff, glove: 0xffffff, shoe: 0x9dff4f, eye: 0x59c22a, emblem: 'paw', long: false, hairStyle: 'afro' },
  { id: 'rex', eyes: [1.02, 0.80, 0.20], name: 'Rex', main: 0x69d52f, dark: 0x3a2a5c, accent: 0xff5a36, skin: 0xf5caa2, hair: 0x12b9a8, tip: 0xc8ff5a, shin: 0x3a2a5c, glove: 0xff5a36, shoe: 0xffffff, eye: 0xff5a36, emblem: 'claw', long: true, hairStyle: 'mohawk', extra: 'cape' },
  { id: 'lumi', eyes: [1.06, 1.08, -0.07], name: 'Lumi', main: 0x4a88ff, dark: 0x22306f, accent: 0xffea5c, skin: 0xffdfc8, hair: 0xc6a0ff, tip: 0xffd6fb, shin: 0xffffff, glove: 0xffffff, shoe: 0xffea5c, eye: 0x7a5cff, lash: true, emblem: 'moon', long: true, flare: true, hairStyle: 'bob' },
  { id: 'mika', eyes: [1.06, 0.96, 0.17], name: 'Mika', main: 0xf04ac4, dark: 0x2a2148, accent: 0x4fe9ff, skin: 0xd49a6c, hair: 0x33264f, tip: 0xf04ac4, shin: 0xffffff, glove: 0xffffff, shoe: 0x4fe9ff, eye: 0xc43cff, lash: true, emblem: 'heart', long: false, hairStyle: 'pony' },
];
export const COACH = { id: 'dot', eyes: [1.04, 1.0, 0.06], name: 'Dot', main: 0xf6f2ff, dark: 0x2c1d66, accent: 0xff4fa3, skin: 0xd39a6e, hair: 0x35285f, tip: 0xff7ab8, shin: 0x2c1d66, glove: 0xffffff, shoe: 0xff4fa3, eye: 0xff4fa3, lash: true, emblem: 'note', long: true, hairStyle: 'cap' };
export const HAIR_STYLES = ['spikes', 'tails', 'quiff', 'flow', 'afro', 'mohawk', 'bob', 'pony', 'buns'];
export const EMBLEMS = ['flame', 'wave', 'bolt', 'star', 'paw', 'claw', 'moon', 'heart', 'note'];
const css = (hex) => '#' + new THREE.Color(hex).getHexString();
const cutOf = (H) => (H.flare ? 'flares' : H.long ? 'hoodie' : 'tee');

// ------------------------------------------------------------------ faces
// Drawn on a 512 square that is laid flat over the front of the head: x and y run -1..1 in head units.
const N = 512, FX = (x) => (x + 1) * N / 2, FY = (y) => (1 - y) * N / 2, EX = 0.375, EY = -0.17;
const FACE_CACHE = new Map(), EYE_CACHE = new Map(), MASK_CACHE = new Map(), FRINGE_CACHE = new Map();
const eyeShape = (e) => (e === 'wow' ? 'wide' : e === 'blink' || e === 'happy' ? 'shut' : e === 'grit' ? 'sharp' : 'open');
const page = (n = N) => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; };
const canvasTex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const LID = { open: { w: 49, h: 63, top: 0 }, wide: { w: 51, h: 74, top: 0 }, sharp: { w: 50, h: 54, top: 9 } };
// every hero has their own eyes: wider or narrower, rounder or sharper, tilted up or down
const eyesOf = (H) => H.eyes || [1.03, 0.98, 0.05];
function eyeFrame(g, cx, cy, sg, [w, h, tilt], draw) { g.save(); g.translate(cx, cy); g.rotate(-sg * tilt); g.scale(w, h); g.translate(-cx, -cy); draw(); g.restore(); }
function eyeOpening(g, cx, cy, sg, shape) { // the almond the eye shows through; sg points to the outer corner
  const { w, h, top } = LID[shape]; g.beginPath();
  g.moveTo(cx - sg * w * 0.92, cy - h * 0.28 + top); g.bezierCurveTo(cx - sg * w * 0.62, cy - h * 1.06 + top, cx + sg * w * 0.45, cy - h * 1.16, cx + sg * w * 1.02, cy - h * 0.30 - top * 0.4);
  g.bezierCurveTo(cx + sg * w * 1.06, cy + h * 0.42, cx + sg * w * 0.62, cy + h * 0.86, cx + sg * w * 0.06, cy + h * 0.86); g.bezierCurveTo(cx - sg * w * 0.62, cy + h * 0.86, cx - sg * w * 1.0, cy + h * 0.30, cx - sg * w * 0.92, cy - h * 0.28 + top); g.closePath();
}
function lash(g, cx, cy, sg, shape, long) { // a heavy tapering upper lid with a flick at the corner
  const { w, h, top } = LID[shape]; g.beginPath();
  g.moveTo(cx - sg * w * 1.04, cy - h * 0.20 + top); g.bezierCurveTo(cx - sg * w * 0.70, cy - h * 1.22 + top, cx + sg * w * 0.45, cy - h * 1.42, cx + sg * w * 1.17, cy - h * 0.50 - top * 0.4);
  g.lineTo(cx + sg * w * (long ? 1.62 : 1.40), cy - h * (long ? 0.74 : 0.52)); g.lineTo(cx + sg * w * 1.20, cy - h * 0.18); if (long) { g.lineTo(cx + sg * w * 1.52, cy - h * 0.22); g.lineTo(cx + sg * w * 1.10, cy + h * 0.10); } else g.lineTo(cx + sg * w * 1.04, cy + h * 0.04);
  g.bezierCurveTo(cx + sg * w * 0.92, cy - h * 0.52, cx + sg * w * 0.5, cy - h * 0.98, cx + sg * w * 0.05, cy - h * 0.98); g.bezierCurveTo(cx - sg * w * 0.45, cy - h * 0.98 + top, cx - sg * w * 0.76, cy - h * 0.66 + top, cx - sg * w * 1.04, cy - h * 0.20 + top); g.closePath(); g.fill();
}
function faceTexture(H, expr) {
  const key = [expr, H.hair, H.skin, !!H.lash, eyesOf(H)].join(); if (FACE_CACHE.has(key)) return FACE_CACHE.get(key);
  const [c, g] = page(), ink = '#23142f', dark = new THREE.Color(H.skin).getHSL({}, THREE.SRGBColorSpace).l < 0.52, line = css(tint(H.skin, 0x3a0a2a, 0.72));
  const hl = new THREE.Color(H.hair).getHSL({}, THREE.SRGBColorSpace).l, brow = css(tint(H.hair, 0x2a1440, hl > 0.8 ? 0.55 : hl > 0.5 ? 0.42 : 0.1));
  g.lineCap = g.lineJoin = 'round'; g.clearRect(0, 0, N, N);
  const cy = FY(EY);
  for (const sg of [-1, 1]) { // blush: a soft patch with three pen strokes
    const bx = 256 + sg * 146, by = cy + 78, gr = g.createRadialGradient(bx, by, 0, bx, by, 46); gr.addColorStop(0, dark ? 'rgba(255,80,90,.42)' : 'rgba(255,96,110,.46)'); gr.addColorStop(1, 'rgba(255,96,110,0)');
    g.save(); g.translate(0, by * 0.4); g.scale(1, 0.6); g.fillStyle = gr; g.fillRect(bx - 50, by - 50, 100, 100); g.restore();
    g.strokeStyle = dark ? 'rgba(150,30,50,.55)' : 'rgba(226,64,92,.6)'; g.lineWidth = 4; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(bx + k * 15 - 4, by + 8); g.lineTo(bx + k * 15 + 5, by - 9); g.stroke(); }
  }
  for (const sg of [-1, 1]) {
    const cx = 256 + sg * EX * 256, sh = eyeShape(expr);
    if (sh === 'shut') {
      g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 12; g.beginPath();
      if (expr === 'happy') { g.moveTo(cx - 44, cy + 18); g.quadraticCurveTo(cx, cy - 46, cx + 44, cy + 18); } else { g.moveTo(cx - 44, cy + 6); g.quadraticCurveTo(cx, cy + 36, cx + 44, cy + 6); }
      g.stroke(); if (H.lash) { g.lineWidth = 7; g.beginPath(); const y = cy + (expr === 'happy' ? 10 : 12); g.moveTo(cx + sg * 40, y); g.lineTo(cx + sg * 58, y - 8); g.stroke(); }
    } else eyeFrame(g, cx, cy, sg, eyesOf(H), () => {
      eyeOpening(g, cx, cy, sg, sh); g.fillStyle = '#fff'; g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(96,76,170,.34)'; const L = LID[sh]; g.beginPath(); g.ellipse(cx, cy - L.h * 0.96, L.w * 1.3, L.h * 0.62, 0, 0, 7); g.fill(); g.restore();
      g.fillStyle = ink; lash(g, cx, cy, sg, sh, H.lash);
      g.strokeStyle = line; g.lineWidth = 4.5; g.beginPath(); g.moveTo(cx - sg * 8, cy + L.h * 0.92); g.quadraticCurveTo(cx + sg * L.w * 0.6, cy + L.h * 0.94, cx + sg * L.w * 0.92, cy + L.h * 0.52); g.stroke(); // lower lid, only the outer half
      g.lineWidth = 3.5; g.globalAlpha = 0.65; g.beginPath(); g.moveTo(cx - sg * L.w * 0.5, cy - L.h * 1.28); g.quadraticCurveTo(cx + sg * L.w * 0.3, cy - L.h * 1.50, cx + sg * L.w * 1.02, cy - L.h * 0.92); g.stroke(); g.globalAlpha = 1; // crease
    });
    // eyebrow: a tapered stroke
    const by = cy - (expr === 'wow' ? 122 : expr === 'happy' ? 104 : expr === 'grit' ? 74 : 94), tilt = expr === 'grit' ? 26 : expr === 'wow' ? -10 : expr === 'happy' ? -4 : 4, arch = expr === 'grit' ? 2 : 16;
    const x0 = cx - sg * 40, x1 = cx + sg * 50; g.fillStyle = brow; g.beginPath(); g.moveTo(x0, by + tilt - 8); g.quadraticCurveTo(cx + sg * 8, by - arch - 9, x1, by - tilt * 0.4 + 4); g.quadraticCurveTo(cx + sg * 8, by - arch + 9, x0, by + tilt + 9); g.closePath(); g.fill();
  }
  // nose: a shadow tick
  g.strokeStyle = line; g.lineWidth = 5; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(262, FY(-0.40)); g.lineTo(268, FY(-0.45)); g.lineTo(258, FY(-0.465)); g.stroke(); g.globalAlpha = 1;
  // mouth
  const my = FY(-0.645); g.strokeStyle = ink; g.lineWidth = 6.5;
  const open = (w, h, lift) => { g.fillStyle = '#7d1733'; g.beginPath(); g.moveTo(256 - w, my - lift); g.quadraticCurveTo(256, my + 5, 256 + w, my - lift); g.bezierCurveTo(256 + w * 0.86, my + h, 256 + w * 0.3, my + h * 1.12, 256, my + h * 1.12); g.bezierCurveTo(256 - w * 0.3, my + h * 1.12, 256 - w * 0.86, my + h, 256 - w, my - lift); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7f98'; g.beginPath(); g.ellipse(256, my + h * 1.12, w * 0.62, h * 0.48, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(256 - w, my - lift - 4); g.quadraticCurveTo(256, my + 5, 256 + w, my - lift - 4); g.lineTo(256 + w * 0.8, my + h * 0.2); g.quadraticCurveTo(256, my + h * 0.42, 256 - w * 0.8, my + h * 0.2); g.fill(); g.restore(); g.stroke(); };
  if (expr === 'happy') open(48, 44, 12); else if (expr === 'go') open(38, 30, 10);
  else if (expr === 'wow') { g.fillStyle = '#7d1733'; g.beginPath(); g.ellipse(256, my + 10, 17, 23, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7f98'; g.beginPath(); g.ellipse(256, my + 30, 15, 11, 0, 0, 7); g.fill(); g.restore(); g.stroke(); }
  else if (expr === 'grit') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(216, my - 8); g.quadraticCurveTo(256, my + 4, 300, my - 14); g.quadraticCurveTo(296, my + 22, 258, my + 22); g.quadraticCurveTo(222, my + 22, 216, my - 8); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(222, my + 8); g.quadraticCurveTo(258, my + 14, 294, my + 4); g.stroke(); }
  else { g.beginPath(); g.moveTo(220, my - 5); g.quadraticCurveTo(254, my + 20, 292, my - 9); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(288, my - 16); g.quadraticCurveTo(297, my - 10, 296, my - 2); g.stroke(); g.strokeStyle = line; g.lineWidth = 4; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(246, my + 25); g.lineTo(264, my + 25); g.stroke(); g.globalAlpha = 1; }
  const t = canvasTex(c); FACE_CACHE.set(key, t); return t;
}
// The irises on their own, so the eyes can look around: dark top, the hero's colour glowing at the bottom, a slit of light, two highlights.
function eyeTexture(H, shape) {
  const col = H.eye ?? H.accent, key = shape + '|' + col + '|' + eyesOf(H); if (EYE_CACHE.has(key)) return EYE_CACHE.get(key);
  const [c, g] = page();
  if (shape !== 'shut') for (const sg of [-1, 1]) {
    const cx = 256 + sg * (EX * 256 - 3), cy = FY(EY) - 3, k = shape === 'wide' ? 0.80 : 1, w = 38 * k, h = 55 * k; eyeFrame(g, cx, FY(EY), sg, [eyesOf(H)[0], eyesOf(H)[1], 0], () => {
    const gr = g.createLinearGradient(0, cy - h, 0, cy + h); gr.addColorStop(0, '#1d1033'); gr.addColorStop(0.34, css(tint(col, 0x1a0f3a, 0.52))); gr.addColorStop(0.62, css(col)); gr.addColorStop(1, css(tint(col, 0xffffff, 0.55)));
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, w, h, 0, 0, 7); g.fill(); g.strokeStyle = '#1d1033'; g.lineWidth = 5; g.stroke();
    g.save(); g.clip(); g.fillStyle = css(tint(col, 0xffffff, 0.62)); g.globalAlpha = 0.85; g.beginPath(); g.ellipse(cx, cy + h * 0.66, w * 0.72, h * 0.36, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.restore();
    g.fillStyle = '#1a0d2c'; g.beginPath(); g.ellipse(cx, cy - 1, w * 0.42, h * 0.44, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx - 12 * k, cy - h * 0.44, 12.5 * k, 15 * k, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + 13 * k, cy + h * 0.42, 6 * k, 7 * k, 0, 0, 7); g.fill(); });
  }
  const t = canvasTex(c); EYE_CACHE.set(key, t); return t;
}
function eyeMask(shape, long, eyes) {
  const key = shape + long + eyes; if (MASK_CACHE.has(key)) return MASK_CACHE.get(key); const [c, g] = page(); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  if (shape !== 'shut') for (const sg of [-1, 1]) { const cx = 256 + sg * EX * 256, cy = FY(EY); eyeFrame(g, cx, cy, sg, eyes, () => { g.fillStyle = '#fff'; eyeOpening(g, cx, cy, sg, shape); g.fill(); g.fillStyle = '#000'; lash(g, cx, cy, sg, shape, long); }); }
  const t = canvasTex(c, false); MASK_CACHE.set(key, t); return t;
}
// The shadow the fringe throws on the forehead: the hair's own outline, slid down and away from the light.
function fringeTexture(style) {
  if (FRINGE_CACHE.has(style)) return FRINGE_CACHE.get(style); const [c, g] = page(256), { P, I, s } = hairTriangles(style); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.7; g.beginPath();
  const X = (i) => ((P[i * 3] * s / REST.R + 0.05) + 1) * 128, Y = (i) => (1 - ((P[i * 3 + 1] * s - REST.HEAD_Y) / REST.R - 0.105)) * 128, Z = (i) => (P[i * 3 + 2] * s - REST.HEAD_Z) / REST.R;
  for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], d = I[k + 2]; if (Z(a) < 0.45 || Z(b) < 0.45 || Z(d) < 0.45) continue; g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); g.lineTo(X(d), Y(d)); g.closePath(); }
  g.fill('nonzero'); g.stroke(); const t = canvasTex(c, false); FRINGE_CACHE.set(style, t); return t;
}
function drawEmblem(g, kind, color, line = 9) {
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#23142f'; g.lineWidth = line; g.fillStyle = css(color); g.beginPath();
  if (kind === 'bolt') { [[76, 10], [34, 70], [60, 70], [48, 118], [96, 52], [68, 52]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); }
  else if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 25 : 54; g[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } g.closePath(); }
  else if (kind === 'flame') { g.moveTo(70, 8); g.bezierCurveTo(78, 40, 112, 54, 108, 88); g.bezierCurveTo(104, 112, 84, 120, 64, 120); g.bezierCurveTo(42, 120, 20, 108, 20, 82); g.bezierCurveTo(20, 62, 32, 54, 36, 38); g.bezierCurveTo(46, 44, 50, 52, 50, 62); g.bezierCurveTo(64, 48, 70, 30, 70, 8); g.closePath(); }
  else if (kind === 'wave') { g.moveTo(8, 92); g.bezierCurveTo(24, 24, 84, 10, 100, 50); g.bezierCurveTo(104, 74, 76, 78, 74, 58); g.bezierCurveTo(52, 74, 74, 100, 120, 88); g.bezierCurveTo(100, 120, 30, 122, 8, 92); g.closePath(); }
  else if (kind === 'heart') { g.moveTo(64, 112); g.bezierCurveTo(8, 72, 10, 20, 42, 20); g.bezierCurveTo(56, 20, 64, 30, 64, 40); g.bezierCurveTo(64, 30, 72, 20, 86, 20); g.bezierCurveTo(118, 20, 120, 72, 64, 112); g.closePath(); }
  else if (kind === 'moon') { g.arc(60, 64, 48, 0.75, Math.PI * 2 - 0.75); g.arc(88, 64, 36, Math.PI * 2 - 1.12, 1.12, true); g.closePath(); }
  else if (kind === 'paw') { g.ellipse(64, 84, 28, 23, 0, 0, 7); for (const [x, y] of [[26, 56], [50, 32], [80, 32], [104, 56]]) { g.moveTo(x + 12, y); g.ellipse(x, y, 12, 15, 0, 0, 7); } }
  else if (kind === 'claw') { for (const x of [22, 52, 82]) { g.moveTo(x, 14); g.lineTo(x + 24, 14); g.lineTo(x + 4, 116); g.lineTo(x - 2, 60); g.closePath(); } }
  else { g.ellipse(40, 98, 20, 15, -0.3, 0, 7); g.moveTo(108, 86); g.ellipse(90, 86, 18, 14, -0.3, 0, 7); g.moveTo(52, 96); g.lineTo(52, 26); g.lineTo(108, 12); g.lineTo(108, 84); g.lineTo(97, 84); g.lineTo(97, 34); g.lineTo(63, 42); g.lineTo(63, 96); g.closePath(); }
  if (line) g.stroke(); g.fill();
}
// What is drawn on the front of the top: badge, pocket, seams. Covers x -.36...36 and y -.12..1.08 of the rest pose.
const CLOTH = { x0: -0.36, x1: 0.36, y0: -0.12, y1: 1.08 }, CLOTH_CACHE = new Map();
function clothTexture(H) {
  const cut = cutOf(H), key = [cut, H.emblem, H.accent, H.main].join(); if (CLOTH_CACHE.has(key)) return CLOTH_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = 432; c.height = 720; const g = c.getContext('2d'), K = 600, X = (x) => (x - CLOTH.x0) * K, Y = (y) => (CLOTH.y1 - y) * K; g.lineCap = g.lineJoin = 'round';
  const line = (w, a, f) => { g.strokeStyle = css(tint(H.main, 0x1c0d38, 0.8)); g.globalAlpha = a; g.lineWidth = w; g.beginPath(); f(); g.stroke(); g.globalAlpha = 1; };
  const L = (pts) => pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y)));
  const badge = (x, y, s) => { g.save(); g.translate(X(x) - s * 64, Y(y) - s * 64); g.scale(s, s); drawEmblem(g, H.emblem, H.accent, 8); g.restore(); };
  if (cut === 'hoodie') {
    line(6, 1, () => { L([[-0.115, 0.34], [-0.205, 0.17], [-0.205, 0.075]]); L([[0.115, 0.34], [0.205, 0.17], [0.205, 0.075]]); L([[-0.115, 0.34], [0.115, 0.34]]); });
    line(3, 0.5, () => { L([[-0.105, 0.322], [0.105, 0.322]]); }); badge(0, 0.565, 1.02);
  } else if (cut === 'tee') { // a big print with a bar behind it
    g.fillStyle = css(H.accent); g.fillRect(0, Y(0.60), c.width, 0.052 * K); g.fillStyle = '#fff'; g.fillRect(0, Y(0.60) + 0.052 * K, c.width, 0.018 * K);
    badge(0, 0.60, 1.18); line(3, 0.45, () => { L([[-0.36, -0.045], [0.36, -0.045]]); });
  } else { // zip, lapels and a small badge
    line(6, 1, () => { L([[0.0, 1.05], [0.0, 0.15]]); }); g.strokeStyle = css(H.accent); g.lineWidth = 5; g.setLineDash([3, 9]); g.beginPath(); L([[0, 1.02], [0, 0.16]]); g.stroke(); g.setLineDash([]);
    line(5, 0.9, () => { L([[-0.36, 0.60], [-0.07, 0.50], [-0.06, 0.18]]); L([[0.36, 0.60], [0.07, 0.50], [0.06, 0.18]]); }); g.fillStyle = css(H.accent); g.fillRect(X(-0.025), Y(0.86), 30, 26); badge(-0.15, 0.73, 0.62);
  }
  const t = canvasTex(c); CLOTH_CACHE.set(key, t); return t;
}

// ------------------------------------------------------------------ the shader
const NB = 26;
const SKINV = `attribute vec4 aN, aSkin, aInfo; uniform mat4 uB[${NB}]; uniform vec4 uHand; uniform vec4 uSway;
  mat4 bones(){ float w = aSkin.z / 255.0; return uB[int(aSkin.x + 0.5)] * (1.0 - w) + uB[int(aSkin.y + 0.5)] * w; }
  // hair bends in the shader: the further from the skull, the more it lags behind the head
  vec3 rest(){ vec3 p = position; float id = aInfo.x; if (id > 7.5 && id < 8.5) { vec3 q = (p - vec3(0.0, ${REST.HEAD_Y}, ${REST.HEAD_Z})) / ${REST.R}; float far = max(0.0, length(q * vec3(1.0, 0.9, 1.0)) - 1.12); float low = max(0.0, -0.45 - q.y); float k = far * far * 0.5 + low * low * 0.42; p.x += (uSway.x * k + sin(uSway.z * 2.1 + q.x * 3.0 + q.y * 2.0) * 0.05 * k) * ${REST.R}; p.y += uSway.y * k * ${REST.R}; } return p; }
  float hidden(){ float h = aInfo.z; if (h < 0.5) return 0.0; bool R = aSkin.x > ${(4 + 11 - 0.5).toFixed(1)}; float want = R ? uHand.y : uHand.x; return abs(h - 1.0 - want) > 0.5 ? 1.0 : 0.0; }`;
// The light falls on a simple stand-in for each part (a barrel for the chest, tubes for the limbs, an egg
// for the face), so a shadow is one clean shape instead of tracing every fold of the cloth.
const PROXY = `vec4 proxy(vec3 p, float id){ float ax = abs(p.x), sx = sign(p.x);
    if (id == 11.0) { vec3 q = (p - vec3(0.0, ${REST.HEAD_Y}, ${REST.HEAD_Z})) / ${REST.R}; return vec4(normalize(vec3(q.x * 1.05, q.y * 0.22 + 0.10, max(q.z, -0.2) * 0.9 + 0.30)), 1.0); }
    if (id > 5.5 && id < 9.5 || id > 11.5 || id == 5.0) return vec4(0.0, 0.0, 1.0, 0.0);
    float arm = smoothstep(0.28, 0.50, ax) * step(0.55, p.y), leg = smoothstep(0.06, -0.20, p.y);
    vec3 t = normalize(vec3(p.x * 0.95, 0.03 + 0.10 * smoothstep(0.8, 1.05, p.y), p.z * 1.25 + 0.02)), a = normalize(vec3(sx * 0.05, p.y - 0.985, p.z)), l = normalize(vec3(p.x - sx * ${REST.HIPX}, 0.02, p.z));
    return vec4(normalize(mix(mix(t, l, leg), a, arm) + 1e-4), id == 0.0 ? 0.85 : 0.88); }`;
const HERO_VS = `${SKINV} ${PROXY}
  uniform vec3 uPal[14], uPalS[14]; varying vec3 vN, vV, vRest; varying vec4 vPr; varying float vAo; flat varying vec3 vC, vS; flat varying float vId;
  void main(){ mat4 b = bones(); vec3 p = rest(); vec4 mv = modelViewMatrix * (b * vec4(p, 1.0)); vN = normalize(mat3(modelViewMatrix) * (mat3(b) * aN.xyz)); vV = -mv.xyz; vRest = position; vAo = aN.w; vId = aInfo.x; vec4 pr = proxy(position, floor(aInfo.x + 0.5)); vPr = vec4(mat3(modelViewMatrix) * (mat3(b) * pr.xyz), pr.w); int i = int(aInfo.x + 0.5); vC = uPal[i]; vS = uPalS[i];
    gl_Position = projectionMatrix * mv; if (hidden() > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 0.0); }`;
export const SHADE_FN = `uniform vec3 uLight, uKey, uAmb, uRimC; uniform float uRimA, uDot;
  // two flat tones with a crisp edge
  float litAmt(float ndl){ float w = fwidth(ndl) * 0.8 + 0.008; return smoothstep(-w, w, ndl - 0.10); }
  // the shaded side carries a faint printed dot, seen up close and gone from across the room
  vec3 dotted(vec3 c, float lit, float ndl){ vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (uDot * 0.7); float d = length(fract(p) - 0.5); float r = 0.40 - 0.3 * smoothstep(0.0, 0.75, 0.10 - ndl); return c * (1.0 + 0.16 * (1.0 - lit) * (1.0 - smoothstep(r - 0.1, r + 0.1, d))); }`;
const HERO_FS = `varying vec3 vN, vV, vRest; varying vec4 vPr; varying float vAo; flat varying vec3 vC, vS; flat varying float vId; ${SHADE_FN}
  uniform sampler2D uFace, uEyes, uMask, uFringe, uCloth; uniform vec2 uLook; uniform vec3 uAcc, uAccS, uTip, uTipS; uniform float uFlash, uCut, uShine;
  void main(){
    vec3 n0 = normalize(vN), n = normalize(mix(n0, normalize(vPr.xyz), vPr.w)), v = normalize(vV); vec3 col = vC, sh = vS; float id = floor(vId + 0.5); float bias = (vAo - 0.86) * mix(1.15, 0.0, vPr.w) - (id == 11.0 ? 0.0 : 0.55 * vPr.w * smoothstep(0.62, 0.30, vAo));
    vec3 q = (vRest - vec3(0.0, ${REST.HEAD_Y}, ${REST.HEAD_Z})) / ${REST.R}; float extra = 0.0, plain = id == 0.0 ? 1.0 : 0.0; vec4 over = vec4(0.0);
    if (id == 1.0) { // the top: print, badge and a stripe down each sleeve
      vec2 uv = vec2((vRest.x - (${CLOTH.x0})) / ${(CLOTH.x1 - CLOTH.x0).toFixed(3)}, (vRest.y - (${CLOTH.y0})) / ${(CLOTH.y1 - CLOTH.y0).toFixed(3)}); if (vRest.z > 0.02 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) over = texture2D(uCloth, uv);
      float ax = abs(vRest.x), st = abs(vRest.z); float w = fwidth(st) + 0.001;
      if (uCut != 1.0 && vRest.y > 0.985 && ax > 0.30) { float k = 1.0 - smoothstep(0.026 - w, 0.026 + w, st), e = (1.0 - smoothstep(0.036 - w, 0.036 + w, st)) * smoothstep(0.30, 0.31, ax); col = mix(col, vec3(1.0), e * 0.0); col = mix(col, uAcc, k * e); sh = mix(sh, uAccS, k * e); }
    } else if (id == 2.0 && vRest.y < 0.2) { // trousers: a side stripe
      float ax = abs(vRest.x), st = abs(vRest.z + 0.004), w = fwidth(st) + 0.001; if (ax > ${(REST.HIPX + 0.04).toFixed(3)} && vRest.y < 0.0) { float k = 1.0 - smoothstep(0.024 - w, 0.024 + w, st); col = mix(col, uAcc, k); sh = mix(sh, uAccS, k); }
    } else if (id == 3.0) { // ribbed bands: five or six drawn lines, not a bumpy surface
      float ax = abs(vRest.x), an = ax < 0.42 && vRest.y < 0.5 ? atan(vRest.x, vRest.z) * 5.5 : atan(vRest.z, vRest.y - 1.0) * 3.0; float d = abs(fract(an) - 0.5), w = fwidth(an); if (vRest.y > -1.0) { float k = (1.0 - smoothstep(0.05, 0.05 + w, d)) * (1.0 - smoothstep(0.25, 0.6, w)); col = mix(col, sh, k * 0.75); sh = mix(sh, sh * 0.8, k * 0.75); }
    } else if (id == 11.0) { // the face
      if (q.z > 0.1) { vec2 uv = q.xy * 0.5 + 0.5; float fr = smoothstep(0.35, 0.65, texture2D(uFringe, uv).r) * smoothstep(-0.42, -0.24, q.y); bias -= fr * 1.6; // hair shades the brow and temples, never the jaw
        vec4 f = texture2D(uFace, uv), e = texture2D(uEyes, uv - uLook); float m = texture2D(uMask, uv).r; f.rgb = mix(f.rgb, e.rgb, e.a * m); over = f; extra = 0.25; }
      bias += 0.20; plain = 1.0;
    } else if (id == 8.0) { if (q.z > 0.55 && q.y > 0.10 && q.y < 0.40) { vec4 bw = texture2D(uFace, q.xy * 0.5 + 0.5); over = vec4(bw.rgb, bw.a * 0.55 * step(0.8, bw.a)); } float far = smoothstep(1.28, 2.1, length(q * vec3(1.0, 0.8, 1.0))); col = mix(col, uTip, far); sh = mix(sh, uTipS, far); }
    float ndl = dot(n, uLight) + bias; float lit = litAmt(ndl);
    vec3 A = col * uKey, S = plain > 0.5 ? sh * mix(uAmb, vec3(1.0), 0.7) : dotted(sh * uAmb, lit, ndl); vec3 c = mix(S, A, lit);
    if (id == 8.0) { // a band of shine across the hair, broken up like brush strokes
      vec3 d = normalize(q - vec3(0.0, 0.1, -0.04)), ax = normalize(vec3(-0.30, 0.86, 0.50)); float e = dot(d, ax), ph = atan(dot(d, vec3(1.0, 0.2, 0.0)), dot(d, vec3(0.0, -0.45, 0.85)));
      float tz = abs(fract(ph * 3.1) - 0.5) * 2.0, t2 = abs(fract(ph * 7.3 + 0.3) - 0.5) * 2.0, top = 0.955 - 0.012 * t2, bot = 0.90 - 0.055 * tz * tz - 0.02 * t2, w = fwidth(e) + 0.003; float s = smoothstep(bot - w, bot + w, e) * (1.0 - smoothstep(top - w, top + w, e)) * step(length(q), 1.55); c = mix(c, mix(A, mix(uTip, vec3(1.0), 0.6), 0.62), s * uShine); }
    else if (id == 6.0 || id == 12.0 || id == 13.0) { float h = dot(n, normalize(uLight + v)); c = mix(c, vec3(1.0), smoothstep(0.955, 0.965, h) * 0.75); }
    if (id == 13.0) c = mix(c, vec3(1.0), step(0.5, fract((vRest.x + vRest.y) * 9.0)) * 0.5);
    c = mix(c, over.rgb * mix(uAmb * 0.80, uKey, max(lit, extra)), over.a);
    // edge light on the side away from the key
    float fres = 1.0 - max(dot(normalize(mix(n0, n, 0.5)), v), 0.0), side = dot(n, normalize(vec3(0.9, 0.28, -0.1))); float rw = fwidth(fres) + 0.01;
    float rim = smoothstep(0.62 - rw, 0.62 + rw, fres + side * 0.10 - 0.06) * smoothstep(0.34, 0.46, side) * smoothstep(0.35, 0.6, vAo) * (id == 11.0 ? 0.55 : 1.0); c = mix(c, mix(col, uRimC, 0.25 + 0.4 * smoothstep(0.02, 0.4, dot(col, vec3(0.3, 0.6, 0.1)))) * 1.05, rim * uRimA);
    c = mix(c, vec3(1.0), uFlash); gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
// The ink line: the same body turned inside out and pushed outward. It is thinner toward the light, like a brush.
const INK_VS = `${SKINV} uniform float uThick; uniform vec3 uLight, uPal[14]; varying vec3 vI;
  void main(){ mat4 b = bones(); vec4 mv = modelViewMatrix * (b * vec4(rest(), 1.0)); vec3 n = normalize(mat3(modelViewMatrix) * (mat3(b) * aN.xyz)); float pit = smoothstep(0.05, 0.17, length(vec2(abs(position.x) - 0.30, (position.y - 0.86) * 0.8))), w = uThick * (aInfo.y / 255.0) * pit * mix(1.22, 0.62, smoothstep(-0.5, 0.9, dot(n, uLight))); mv.xyz += n * w * max(0.75, -mv.z / 13.0);
    vec3 c = uPal[int(aInfo.x + 0.5)]; vI = mix(vec3(0.0075, 0.0035, 0.021), c * c * vec3(0.13, 0.06, 0.15), 0.45); mv.z -= 0.05 * (1.0 - pit); gl_Position = projectionMatrix * mv; if (hidden() > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 0.0); }`;
const INK_FS = `varying vec3 vI; uniform float uFlash; void main(){ gl_FragColor = vec4(mix(vI, vec3(1.0), uFlash * 0.7), 1.0);
  #include <colorspace_fragment>
}`;
// The cast shadow: the whole body pressed flat onto the floor along the light.
const SHADOW_VS = `${SKINV} uniform float uFloor; void main(){ vec4 w = modelMatrix * (bones() * vec4(rest(), 1.0)); float h = max(0.0, w.y - uFloor); w.x += h * 0.42; w.z -= h * 0.62; w.y = uFloor + 0.03; gl_Position = projectionMatrix * viewMatrix * w; if (hidden() > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 0.0); }`;
// The power aura: flames that hug the hero's outline and lick upward. The outline is ten round
// bars from joint to joint; heat rises from them. Drawn on twos, twelve poses a second, the way
// flames are animated by hand.
const AURA_VS = `uniform vec4 uBox; varying vec2 vP; void main(){ vP = uBox.xy + uv * uBox.zw; vec4 w = modelMatrix * vec4(vP, 0.0, 1.0); w.xy *= (13.0 - w.z) / 13.0; gl_Position = projectionMatrix * viewMatrix * w; }`;
const AURA_FS = `uniform vec4 uCap[10]; uniform float uRad[10]; uniform float uT, uS, uGrow, uFull; uniform vec3 uC, uC2, uInk; varying vec2 vP;
  float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
  // one lick of flame: round at the foot, drawn out to a bent point
  float lick(vec2 q, float r, float h, float bend){ float u = clamp(q.y / h, -1.0, 1.0); q.x -= bend * u * u * step(0.0, u); float wd = q.y < 0.0 ? sqrt(max(0.0, r * r - q.y * q.y)) : r * (1.0 - u) * (1.0 + 0.9 * u * (1.0 - u)); return q.y < -r ? length(q) - r : q.y > h ? length(q - vec2(0.0, h)) : abs(q.x) - wd; }
  void main(){ vec2 p = vP / uS; float wob = n2(vec2(p.x * 1.6, p.y * 1.1 - uT * 2.2)) - 0.5; p.x += wob * 0.10; float d = 9.0, rise = 0.0;
    for (int i = 0; i < 10; i++) { vec2 a = uCap[i].xy, b = uCap[i].zw, ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0); vec2 v = p - a - ab * h; float up = max(v.y, 0.0); if (v.y > 0.0) v.y *= 0.46; float k = length(v) - uRad[i]; float m = clamp(0.5 + 0.5 * (d - k) / 0.16, 0.0, 1.0); d = mix(d, k, m) - 0.16 * m * (1.0 - m); rise = mix(rise, up, m); }
    float n = abs(n2(vec2(p.x * 3.6, p.y * 1.25 - uT * 4.2)) * 2.0 - 1.0) * 0.7 + n2(vec2(p.x * 8.0 + 3.0, p.y * 2.2 - uT * 6.4)) * 0.3; float hip = min(uCap[0].y, uCap[0].w), low = smoothstep(hip - 0.15, hip + 0.6, p.y);
    // the moment it catches: one big blaze from the waist up. After that, only single licks that climb off the hair, shoulders and forearms.
    float f = 9.0; if (uFull > 0.02) { f = d + (n - 0.36) * (0.12 + 0.50 * min(rise, 1.0)); f -= mix(-0.10, 0.235, low * uFull); }
    for (int i = 0; i < 11; i++) { float fi = float(i), sp = 0.85 + 0.35 * hh(vec2(fi, 3.0)), t = uT * sp + hh(vec2(fi, 7.0)) * 5.0, c = floor(t), u = t - c, r1 = hh(vec2(fi, c)), r2 = hh(vec2(fi + 20.0, c)); int k = i < 4 ? 1 : i < 6 ? 2 : i < 7 ? 3 : i < 9 ? 4 : i < 10 ? 5 : 0; vec4 cp; float cr; for (int q = 0; q < 6; q++) if (q == k) { cp = uCap[q]; cr = uRad[q]; }
      vec2 o = mix(cp.xy, cp.zw, r1); if (k == 1) o.x += (r1 - 0.5) * cr * 2.3; else o.x += sign(o.x - uCap[0].x) * cr * 0.7; o.y += (k == 1 ? cr * 0.75 * (1.0 - abs(r1 - 0.5)) : 0.0) + u * 0.62 - 0.10; o.x += sin(u * 5.0 + r2 * 6.0) * 0.05;
      float grow = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.45, 1.0, u)); if (grow < 0.05) continue; f = min(f, lick(p - o, (0.075 + 0.055 * r2) * grow, (0.42 + 0.30 * r1) * (0.45 + 0.55 * grow), (r2 - 0.5) * 0.28)); }
    f += (1.0 - uGrow) * 0.5; float w = fwidth(p.y) * 0.8 + 1e-4; float o = 1.0 - smoothstep(-w, w, f - 0.015); if (o < 0.02) discard; vec3 c = mix(uC2, uC, smoothstep(-0.030 - w, -0.030 + w, f)); c = mix(c, uInk, smoothstep(-w, w, f)); gl_FragColor = vec4(c, o);
    #include <colorspace_fragment>
  }`;
// a warm hero burns orange and gold; a cool one keeps its own hue with a pale heart
const flameOf = (H) => { const m = H.main ?? H.accent, h = new THREE.Color(m).getHSL({ h: 0, s: 0, l: 0 }).h, warm = h < 0.17 || h > 0.93; return { uC: { value: warm ? tint(m, 0xff9a1e, 0.62) : tint(m, 0xffffff, 0.08) }, uC2: { value: warm ? new THREE.Color(0xffe98a) : tint(m, 0xffffff, 0.78) } }; };
// The reflection in a polished floor: the body hung upside down below it, fading as it goes.
const MIRROR_VS = `${SKINV} uniform float uFloor; uniform vec3 uPal[14], uPalS[14], uLight; varying vec4 vC; void main(){ mat4 b = bones(); vec4 w = modelMatrix * (b * vec4(rest(), 1.0)); float dn = w.y - uFloor; vec3 n = normalize(mat3(b) * aN.xyz); int i = int(aInfo.x + 0.5); vC = vec4(mix(uPalS[i], uPal[i], smoothstep(-0.1, 0.3, dot(n, uLight))), dn); w.y = uFloor - dn; gl_Position = projectionMatrix * viewMatrix * w; if (hidden() > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 0.0); }`;
const MIRROR_FS = `varying vec4 vC; uniform float uGloss; void main(){ gl_FragColor = vec4(vC.rgb, uGloss * (1.0 - smoothstep(0.0, 3.4, vC.a)) * step(0.0, vC.a)); 
  #include <colorspace_fragment>
}`;
// and a soft dark patch where each shoe meets the ground
const CONTACT = (() => { const V = [], U = [], F = [], I = []; for (let i = 0; i < 2; i++) { const k = i * 4; V.push(-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1); U.push(-1, -1, 1, -1, 1, 1, -1, 1); F.push(i, i, i, i); I.push(k, k + 2, k + 1, k, k + 3, k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); return g; })();
const CONTACT_VS = `attribute float aF; uniform vec4 uFt[2]; uniform float uFloor, uS; varying vec2 vU; varying float vA; void main(){ vec4 f = uFt[int(aF + 0.5)]; vU = uv; vA = f.w; vec3 p = vec3(f.x + position.x * 0.30 * uS, uFloor + 0.02, f.z + (position.z * 0.30 + 0.07) * uS); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;

// ------------------------------------------------------------------ strands
// Things that trail: pigtails, scarf ends, a cape. A few points on a rope, wrapped in a soft flattened tube.
const SIDES = 8;
class Strand {
  constructor(parent, o) {
    this.o = { n: 8, len: 1.4, width: 0.14, tip: 0.2, z: -0.3, zEnd: 0, flat: 0.45, wind: 1, stiff: 0.03, flutter: 0.5, rate: 8, rest: [0, -1], shape: 'taper', ...o };
    const n = this.o.n; this.p = []; this.q = []; for (let i = 0; i < n; i++) { this.p.push(new THREE.Vector2()); this.q.push(new THREE.Vector2()); }
    const rings = this.rings = (n - 1) * 3 + 1, nv = rings * SIDES; this.pos = new Float32Array(nv * 3); this.nrm = new Float32Array(nv * 3); const idx = [];
    for (let i = 0; i < rings - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES, c = a + SIDES, d = b + SIDES; idx.push(a, b, c, b, d, c); }
    for (let k = 1; k < SIDES - 1; k++) { idx.push(0, k + 1, k); const e = (rings - 1) * SIDES; idx.push(e, e + k, e + k + 1); }
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new V3(), 1e4);
    this.mat = toonMat(this.o.color, { spec: this.o.spec ?? 0, side: THREE.FrontSide }); this.ink = inkMat(0.04); this.mesh = new THREE.Mesh(geo, this.mat); this.hull = new THREE.Mesh(geo, this.ink); parent.add(this.mesh, this.hull); this.fresh = true; this.acc = 0; this.tt = Math.random() * 10;
  }
  width(u) {
    const o = this.o; if (o.shape === 'leaf') return o.width * (0.42 + 0.72 * Math.sin(Math.PI * Math.pow(u, 0.72))) * Math.sqrt(Math.max(0, Math.min(1, (1 - u) / 0.32)));
    if (o.shape === 'flag') return o.width * (0.62 + 0.38 * u) * (u > 0.99 ? 0.92 : 1); const w = o.width * (1 - (1 - o.tip) * u), e = (u - 0.93) / 0.07; return e > 0 ? w * Math.sqrt(Math.max(0, 1 - e * e)) : w;
  }
  update(ax, ay, S, dt, rx, ry, inkW, az = 0) {
    const o = this.o, n = o.n, L = o.len * S / (n - 1), p = this.p, q = this.q;
    if (this.fresh || Math.hypot(p[0].x - ax, p[0].y - ay) > 6) { for (let i = 0; i < n; i++) { p[i].set(ax + rx * L * i, ay + ry * L * i); q[i].copy(p[i]); } this.fresh = false; }
    this.acc = Math.min(this.acc + dt, 0.1); const h = 1 / 60, px = -ry, py = rx, x0 = p[0].x, y0 = p[0].y, steps = Math.floor(this.acc / h + 1e-6);
    for (let s = 1; s <= steps; s++) {
      this.acc -= h; this.tt += h; const tt = this.tt; p[0].set(x0 + (ax - x0) * s / steps, y0 + (ay - y0) * s / steps);
      for (let i = 1; i < n; i++) {
        const u = i / (n - 1), vx = (p[i].x - q[i].x) * 0.93, vy = (p[i].y - q[i].y) * 0.93; q[i].copy(p[i]);
        const fl = Math.sin(tt * o.rate - i * 1.0 + o.z * 40) * o.flutter * u * 26, gx = (o.wind * (3 + 2 * Math.sin(tt * 1.7 + o.z * 30)) + px * fl) * S, gy = (-9 + py * fl) * S;
        p[i].x += vx + gx * h * h + (p[0].x + rx * L * i - p[i].x) * o.stiff; p[i].y += vy + gy * h * h + (p[0].y + ry * L * i - p[i].y) * o.stiff;
      }
      for (let k = 0; k < 4; k++) for (let i = 1; i < n; i++) { const dx = p[i].x - p[i - 1].x, dy = p[i].y - p[i - 1].y, d = Math.hypot(dx, dy) || 1e-4; p[i].x = p[i - 1].x + dx / d * L; p[i].y = p[i - 1].y + dy / d * L; }
    }
    const mx = ax - p[0].x, my = ay - p[0].y, pos = this.pos, nr = this.nrm;
    for (let i = 0; i < this.rings; i++) {
      const u = i / (this.rings - 1), si = Math.min(n - 2, Math.floor(i / 3)), f0 = i / 3 - si, A = p[Math.max(0, si - 1)], B1 = p[si], C = p[si + 1], D = p[Math.min(n - 1, si + 2)], f2 = f0 * f0, f3 = f2 * f0;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * f0 + (2 * a - 5 * b + 4 * c - d) * f2 + (3 * b - a - 3 * c + d) * f3), ct = (a, b, c, d) => (c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * f0 + 3 * (3 * b - a - 3 * c + d) * f2;
      const cx = cr(A.x, B1.x, C.x, D.x), cy = cr(A.y, B1.y, C.y, D.y); let tx = ct(A.x, B1.x, C.x, D.x), ty = ct(A.y, B1.y, C.y, D.y); const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      const w = Math.max(0.004, this.width(u)) * S, f = w * o.flat + 0.008 * S, z = az + (o.z + o.zEnd * u + Math.sin(this.tt * o.rate * 0.6 - i * 0.27) * 0.03 * u) * S, x = cx + mx * (1 - u), y = cy + my * (1 - u);
      for (let k = 0; k < SIDES; k++) { const an = k / SIDES * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), j = (i * SIDES + k) * 3; pos[j] = x - ty * w * c; pos[j + 1] = y + tx * w * c; pos[j + 2] = z + f * s; const nl = Math.hypot(c * f, s * w) || 1; nr[j] = -ty * c * f / nl; nr[j + 1] = tx * c * f / nl; nr[j + 2] = s * w / nl; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.ink.uniforms.uThick.value = inkW;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.ink.dispose(); }
}

// ------------------------------------------------------------------ the hero
const SIDE = ['L', 'R'];
const tA = new V3(), tB = new V3(), X = new V3(), Y = new V3(), Z = new V3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), WZ = new V3(0, 0, 1);
export class Avatar {
  static aloft = 0; // 1 when the ground has dropped out of sight and there is nothing to throw a shadow on
  constructor(hero) {
    this.group = new THREE.Group(); const H = this.hero = hero, cut = cutOf(H);
    const geo = heroGeometry(cut, H.hairStyle); this.geo = geo;
    const main2 = tint(H.main, 0x2a1458, 0.24).getHex(), skinS = tint(H.skin, 0xb0305a, 0.34), tip = H.tip ?? tint(H.hair, H.accent, 0.55).getHex();
    const pal = [H.skin, H.main, H.dark, H.accent, H.shin, H.glove, H.shoe, 0xffffff, H.hair, 0x2a1d45, main2, H.skin, 0xffc21a, 0xbdf3ff], C = (h) => new THREE.Color(h);
    const palS = pal.map((c, i) => (i === 0 || i === 11 ? skinS : shadeOf(c, i === 7 || c === 0xffffff ? 0.62 : 0.9)));
    this.bones = Array.from({ length: NB }, () => new THREE.Matrix4()); this.hand = new THREE.Vector4(1, 1, 0, 0); this.sway = new THREE.Vector4();
    const shared = { uB: { value: this.bones }, uHand: { value: this.hand }, uSway: { value: this.sway }, uFlash: { value: 0 }, uPal: { value: pal.map(C) } };
    this.mat = new THREE.ShaderMaterial({ vertexShader: HERO_VS, fragmentShader: HERO_FS, uniforms: { ...shared, uPalS: { value: palS }, uLight: LOOK.uLight, uKey: LOOK.uKey, uAmb: LOOK.uAmb, uRimC: LOOK.uRimC, uRimA: LOOK.uRimA, uDot: LOOK.uDot, uFace: { value: null }, uEyes: { value: null }, uMask: { value: null }, uFringe: { value: fringeTexture(H.hairStyle) }, uCloth: { value: clothTexture(H) }, uLook: { value: new THREE.Vector2() },
      uAcc: { value: C(H.accent) }, uAccS: { value: shadeOf(H.accent, 0.9) }, uTip: { value: C(tip) }, uTipS: { value: shadeOf(tip, 0.9) }, uCut: { value: cut === 'tee' ? 1 : 0 }, uShine: { value: H.hairStyle === 'afro' ? 0 : 1 } } });
    this.inkM = new THREE.ShaderMaterial({ vertexShader: INK_VS, fragmentShader: INK_FS, side: THREE.BackSide, uniforms: { ...shared, uThick: { value: 0.04 }, uLight: LOOK.uLight } });
    this.shadowM = new THREE.ShaderMaterial({ vertexShader: SHADOW_VS, fragmentShader: `uniform float uA; void main(){ gl_FragColor = vec4(0.06, 0.02, 0.16, uA); }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared, uFloor: { value: -3.7 }, uA: { value: 0.34 } }, stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
    this.body = new THREE.Mesh(geo, this.mat); this.hull = new THREE.Mesh(geo, this.inkM); this.cast = new THREE.Mesh(geo, this.shadowM); this.cast.renderOrder = -1; for (const m of [this.body, this.hull, this.cast]) m.frustumCulled = false; this.group.add(this.body, this.hull, this.cast);
    this.contact = new THREE.Mesh(CONTACT, new THREE.ShaderMaterial({ vertexShader: CONTACT_VS, fragmentShader: `varying vec2 vU; varying float vA; void main(){ float d = 1.0 - min(1.0, length(vU)); gl_FragColor = vec4(0.03, 0.012, 0.10, (0.55 * d * d * (3.0 - 2.0 * d) + 0.45 * smoothstep(0.30, 0.52, d)) * vA); }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFt: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFloor: this.shadowM.uniforms.uFloor, uS: { value: 1 } } }));
    const mir = (o) => new THREE.ShaderMaterial({ vertexShader: MIRROR_VS, fragmentShader: MIRROR_FS, transparent: true, side: THREE.DoubleSide, uniforms: { ...shared, uPalS: this.mat.uniforms.uPalS, uLight: LOOK.uLight, uFloor: this.shadowM.uniforms.uFloor, uGloss: LOOK.uGloss }, ...o });
    this.mirA = new THREE.Mesh(geo, mir({ colorWrite: false })); this.mirB = new THREE.Mesh(geo, mir({ depthWrite: false, depthFunc: THREE.EqualDepth })); this.contact.renderOrder = -1.5; this.mirA.renderOrder = -3; this.mirB.renderOrder = -2; for (const m of [this.contact, this.mirA, this.mirB]) { m.frustumCulled = false; this.group.add(m); }
    this.shadow = this.cast; this.strands = []; this.hang(H.hairStyle); this.setFace('neutral');

    this.pop = 0; this.popV = 0; this.blinkT = 2; this.happy = 0; this.wow = 0; this.grit = 0; this.bounce = 0; this.spring = 0; this.springV = 0; this.springY = 0; this.springYV = 0; this.lastHeadX = null; this.lastHeadY = 0; this.flash = 0; this.R = 0.4; this.yaw = 0; this.roll = 0; this.nod = 0; this.turn = 0;
    this.look = new THREE.Vector2(); this.glance = new THREE.Vector2(); this.glanceT = 1; this.breath = Math.random() * 6; this.landQ = 0; this.handT = [0, 0];
    this.P = {}; for (const s of SIDE) for (const k of ['sh', 'el', 'wr', 'hip', 'kn', 'an']) this.P[k + s] = new V3(); this.P.chest = new V3(); this.P.hip = new V3(); this.dz = { elL: 0, elR: 0, wrL: 0, wrR: 0, knL: 0, knR: 0, anL: 0, anR: 0, chest: 0 }; this.zref = {}; this.q = { pelvis: new THREE.Quaternion(), chest: new THREE.Quaternion() };
    // the power aura: a jagged flare behind a hero who is on a streak
    this.heat = 0; this.aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: AURA_VS, fragmentShader: AURA_FS, uniforms: { uBox: { value: new THREE.Vector4() }, uCap: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uRad: { value: [0.28, 0.44, 0.10, 0.08, 0.10, 0.08, 0.12, 0.07, 0.12, 0.07] }, uT: { value: 0 }, uS: { value: 1 }, uGrow: { value: 0 }, uFull: { value: 0 }, ...flameOf(H), uInk: { value: tint(H.main ?? H.accent, 0x5a0f3a, 0.55) } } }));
    this.aura.visible = false; this.aura.frustumCulled = false; this.group.add(this.aura);
  }
  // everything that trails, hung from the head or the neck
  hang(style) {
    const H = this.hero, add = (o) => { const s = new Strand(this.group, o); this.strands.push(s); return s; }, hair = { color: H.hair, spec: 0.8 };
    if (style === 'tails') for (const sg of [-1, 1]) add({ ...hair, at: 'head', anchor: [sg * 1.02, 0.98, -0.18], n: 10, len: 1.55, width: 0.185, z: -0.08, zEnd: -0.1, flat: 0.62, wind: 0.35, stiff: 0.03, flutter: 0.3, rate: 5 + sg, rest: [sg * 0.42, -0.9], shape: 'leaf' });
    if (style === 'pony') add({ ...hair, at: 'head', anchor: [0.02, 1.16, -0.95], n: 11, len: 1.75, width: 0.23, z: -0.1, zEnd: -0.06, flat: 0.6, wind: 0.9, stiff: 0.018, flutter: 0.35, rate: 5, rest: [0.42, -0.9], shape: 'leaf' });
    if (style === 'cap') add({ ...hair, at: 'head', anchor: [0.05, -0.1, -0.9], n: 9, len: 1.2, width: 0.17, z: -0.08, flat: 0.6, wind: 0.8, stiff: 0.03, rest: [0.35, -0.94], shape: 'leaf' });
    if (style === 'quiff') for (const sg of [-1, 1]) add({ color: H.accent, at: 'head', anchor: [sg * 0.12, 0.42, -1.05], n: 7, len: 0.85, width: 0.05, tip: 0.7, z: -0.02, flat: 0.25, wind: 1.4, stiff: 0.02, rate: 8 + sg, rest: [0.8, -0.5] });
    if (H.extra === 'scarf') for (const sg of [-1, 1]) add({ color: H.accent, at: 'neck', anchor: [0.12 + sg * 0.05, 0.05, 0], n: 13, len: 1.45 + sg * 0.22, width: 0.085, tip: 1.15, z: -0.30 + sg * 0.03, zEnd: -0.05, flat: 0.16, wind: 1.05, stiff: 0.016, flutter: 0.42, rate: 6 + sg, rest: [0.66, -0.74] });
    if (H.extra === 'cape') add({ color: H.accent, at: 'neck', anchor: [0, 0.02, 0], n: 12, len: 1.72, width: 0.60, z: -0.30, zEnd: -0.10, flat: 0.05, wind: 0.35, stiff: 0.05, flutter: 0.16, rate: 4, rest: [0.05, -1], shape: 'flag' });
    if (H.extra === 'streamers') [H.accent, 0xffd23f, 0x23e6ff, 0xff7ab8].forEach((c, k) => add({ color: c, at: 'neck', anchor: [(k - 1.5) * 0.12, 0.02, 0], n: 12, len: 1.5 + (k % 2) * 0.35, width: 0.055, tip: 0.8, z: -0.30 - k * 0.012, flat: 0.2, wind: 1.3, stiff: 0.013, flutter: 0.7, rate: 8 + k, rest: [(k - 1.5) * 0.3, -0.95] }));
    if (H.extra === 'wings') for (const sg of [-1, 1]) for (const [k, c] of [[0, 0xffffff], [1, H.accent], [2, 0xffffff]]) add({ color: c, at: 'neck', anchor: [sg * 0.16, -0.12 - k * 0.10, 0], n: 8, len: 1.5 - k * 0.34, width: 0.22 - k * 0.03, z: -0.27 - k * 0.025, flat: 0.16, wind: 0.1, stiff: 0.3, flutter: 0.16, rate: 6, rest: [sg * (0.74 + k * 0.1), 0.62 - k * 0.42], shape: 'leaf' });
    if (H.extra === 'comet') for (const [w, c, l] of [[0.24, 0xff6a2a, 2.3], [0.16, 0xffc52e, 2.0], [0.08, 0xfff6c8, 1.6]]) add({ color: c, at: 'neck', anchor: [0, 0.0, 0], n: 13, len: l, width: w, tip: 0.05, z: -0.42 + (0.24 - w) * 0.5, flat: 0.4, wind: 1.6, stiff: 0.012, flutter: 0.3, rate: 6, rest: [0.3, -0.95] });
    if (H.extra === 'crown') { const g = pieceGeometry('crown'); this.crownM = toonMat(0xffc21a, { spec: 1 }); this.crownI = inkMat(0.024); this.crown = new THREE.Group(); this.crown.add(new THREE.Mesh(g, this.crownM), new THREE.Mesh(g, this.crownI)); this.group.add(this.crown); this.crownY = { afro: 1.78, mohawk: 1.5, spikes: 1.42, quiff: 1.55, buns: 1.18, cap: 1.25 }[style] ?? 1.16; }
  }
  setFace(expr) { this.expr = expr; const u = this.mat.uniforms, sh = eyeShape(expr); u.uFace.value = faceTexture(this.hero, expr); u.uEyes.value = eyeTexture(this.hero, sh); u.uMask.value = eyeMask(sh, !!this.hero.lash, eyesOf(this.hero)); }

  cheer(amount = 1) { this.happy = Math.max(this.happy, amount); this.bounce = 1; }
  land(amount = 1) { this.landQ = Math.max(this.landQ, amount); }
  ouch() { this.wow = 1.1; this.flash = 1; }
  focus(sec = 1) { this.grit = sec; }
  popIn() { this.pop = 0; this.popV = 0; for (const s of this.strands) s.fresh = true; }

  // Turn a bone: x along the limb (outward on that side), z as near to the camera as it can be.
  basis(name, dir, sg, twist, out) {
    X.copy(dir).multiplyScalar(sg); const ref = this.zref[name] || (this.zref[name] = new V3(0, 0, 1)); Z.copy(WZ).addScaledVector(ref, 0.4); Z.addScaledVector(X, -Z.dot(X)).normalize(); ref.copy(Z);
    Y.crossVectors(Z, X).normalize(); M4.makeBasis(X, Y, Z); out.setFromRotationMatrix(M4); if (twist) out.premultiply(Q2.setFromAxisAngle(dir, twist)); return out;
  }
  // rest point r goes to p; sx, sy, sz stretch the part along its own axes
  setBone(name, rx, ry, rz, p, q, sx, sy, sz) { const m = this.bones[BONE[name]]; m.compose(p, q, tB.set(sx, sy, sz)); const e = m.elements; e[12] -= e[0] * rx + e[4] * ry + e[8] * rz; e[13] -= e[1] * rx + e[5] * ry + e[9] * rz; e[14] -= e[2] * rx + e[6] * ry + e[10] * rz; }

  update(rig, dt, t, lookAt = null) {
    const j = rig.j, S = rig.S, sdt = Math.min(dt, 0.033), P = this.P, first = this.lastHeadX === null;
    this.popV += ((1 - this.pop) * 140 - this.popV * 14) * sdt; this.pop += this.popV * sdt; const ps = Math.max(0.001, this.pop), sz = this.size ?? 1, sc = ps * sz;
    this.landQ = Math.max(0, this.landQ - dt * 5.5); const lq = Math.sin(Math.min(1, this.landQ) * Math.PI), lx = 1 + lq * 0.07, ly = 1 - lq * 0.1;
    this.group.scale.set(sc * lx, sc * ly, sc); this.group.position.set(lx * j.hipC.x * (1 - sc) + j.hipC.x * (1 - lx), ly * (rig.floorY * (1 - sz) + sz * j.hipC.y * (1 - ps)) + rig.floorY * (1 - ly), 0);
    this.happy = Math.max(0, this.happy - dt * 0.9); this.wow = Math.max(0, this.wow - dt); this.grit = Math.max(0, this.grit - dt); this.bounce = Math.max(0, this.bounce - dt * 3); this.flash = Math.max(0, this.flash - dt * 6);
    const inkW = 0.009 + 0.0125 * S, fl = this.flash * 0.8; this.inkM.uniforms.uThick.value = inkW; this.mat.uniforms.uFlash.value = this.inkM.uniforms.uFlash.value = fl; for (const s of this.strands) s.mat.uniforms.uFlash.value = fl;
    const squash = Math.sin(this.bounce * Math.PI) * 0.05; this.breath += dt * (1.7 + Math.min(2.5, rig.energy) * 1.4); const br = Math.sin(this.breath) * 0.012;

    // ---- depth. A limb that looks shorter than it is must be pointing at the camera.
    const k14 = first ? 1 : 1 - Math.exp(-dt * 14), ease = (key, to) => (this.dz[key] += (to - this.dz[key]) * k14);
    const fore = (a, b, L) => { const r = Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / (L * S)); return (1 - r * r) * L * S; };
    ease('chest', Math.min(0.45 * S, fore(j.hipC, j.chest, 0.94) * 0.9)); const cz = this.dz.chest;
    const flat = (out, p, z) => { const f = (CAM_D - z) / CAM_D; out.set(p.x * f, p.y * f, z); return out; }; // stay under the same spot on screen
    flat(P.hip, j.hipC, 0); flat(P.chest, j.chest, cz); const tx = j.chest.x - j.hipC.x, ty = j.chest.y - j.hipC.y;
    const front = (p) => { // hands and elbows pass in front of the chest and the face, not through them
      const u = clamp(((p.x - j.hipC.x) * tx + (p.y - j.hipC.y) * ty) / (tx * tx + ty * ty + 1e-6), 0, 1.75), dx = Math.abs(p.x - (j.hipC.x + tx * u)) / S; return (cz * Math.min(1, u) + S * (0.12 + (u > 1.12 ? 0.40 : 0.27) * (1 - smooth(dx, 0.2, 0.5)))) * smooth((p.y - j.hipC.y) / S, -0.45, 0.05); };
    for (let i = 0; i < 2; i++) {
      const s = SIDE[i], el = j['el' + s], wr = j['wr' + s], sh = j['sh' + s];
      const fu = fore(sh, el, 0.53), ff = fore(el, wr, 0.47); ease('el' + s, Math.max(cz * 0.9 + 0.03 * S + fu * 0.75, front(el) - 0.10 * S)); ease('wr' + s, Math.max(this.dz['el' + s] + 0.04 * S + ff * 0.85, front(wr)));
      const hang = smooth((sh.y - el.y) / S, 0.05, 0.5), sgn = i ? 1 : -1; tB.set(sh.x - sgn * (0.02 + 0.045 * hang) * S, sh.y - 0.055 * hang * S, 0); flat(P['sh' + s], tB, cz * 0.9); flat(P['el' + s], el, this.dz['el' + s]); flat(P['wr' + s], wr, this.dz['wr' + s]);
      const hp = j['hip' + s], kn = j['kn' + s], an = j['an' + s], ft = fore(hp, kn, 0.80), fs = fore(kn, an, 0.80); ease('kn' + s, 0.02 * S + ft * 0.85); ease('an' + s, this.dz['kn' + s] - fs * 0.75);
      flat(P['hip' + s], hp, 0); flat(P['kn' + s], kn, this.dz['kn' + s]); flat(P['an' + s], an, this.dz['an' + s]); P['an' + s].y = Math.max(P['an' + s].y, an.y, rig.floorY + 0.19 * S); // the soles stand on the floor, never in it
    }
    // standing easy: the weight settles on one leg, the hips tip, the other knee softens. Gone the moment they move.
    this.calm = lerp(this.calm ?? 1, smooth(0.32 - rig.energy, 0, 0.22) * smooth(0.25 - Math.abs(j.anL.y - j.anR.y) / S, 0, 0.15), Math.min(1, dt * 3)); if (this.calm > 0.01) {
      const w = this.leanSide ||= (this.hero.name || 'a').length % 2 ? 1 : -1, c = this.calm * S * (0.9 + 0.1 * Math.sin(this.breath * 0.31)), st = P['hip' + SIDE[w > 0 ? 1 : 0]], fr = SIDE[w > 0 ? 0 : 1];
      P.hip.x += w * 0.050 * c; P.hipL.x += w * 0.050 * c; P.hipR.x += w * 0.050 * c; st.y += 0.030 * c; P['hip' + fr].y -= 0.030 * c; P['kn' + fr].x -= w * 0.020 * c; P['kn' + fr].z += 0.10 * c; P['kn' + SIDE[w > 0 ? 1 : 0]].x += w * 0.018 * c; P.chest.x -= w * 0.012 * c;
    }
    // the winner, if they are just standing there, strikes a pose for them: one fist up by the shoulder, the other hand on the hip
    this.win = lerp(this.win || 0, this.victor && rig.energy < 0.35 && rig.resting(0) && rig.resting(1) ? 1 : 0, Math.min(1, dt * 5)); if (this.win > 0.01) {
      const k = smooth(this.win, 0, 1), pump = Math.max(0, Math.sin(t * 5.2)) * 0.10; for (let i = 0; i < 2; i++) {
        const s = SIDE[i], g = i ? 1 : -1, up = i === 1, sh = P['sh' + s], el = P['el' + s], w = P['wr' + s], u = up ? [0.90, -0.42 + pump, 0.12] : [0.80, -0.58, -0.12], f = up ? [0.10, 0.98, 0.22] : [-0.84, -0.46, 0.34], lu = 0.53 * S / Math.hypot(...u), lf = 0.47 * S / Math.hypot(...f);
        tB.set(sh.x + g * u[0] * lu, sh.y + u[1] * lu, sh.z + u[2] * lu); el.lerp(tB, k); tB.set(el.x + g * f[0] * lf, el.y + f[1] * lf, el.z + f[2] * lf); w.lerp(tB, k);
      }
    }
    // ---- trunk
    tA.subVectors(P.chest, P.hip); const tl = tA.length() || 1e-3; tA.multiplyScalar(1 / tl);
    const shW = Math.hypot(j.shR.x - j.shL.x, j.shR.y - j.shL.y), wr = shW / (2 * REST.SH * S); // shoulders that look narrow mean a turned body
    const turnTo = wr < 0.86 ? Math.acos(clamp(wr, 0.55, 1)) * Math.sign(j.nose.x - j.chest.x || 1) * smooth(0.9 - wr, 0.02, 0.2) : 0; this.turn += (turnTo - this.turn) * Math.min(1, dt * 5);
    const frame = (axis, q, mixY) => { X.copy(axis); X.addScaledVector(tA, -X.dot(tA) * mixY).normalize(); Z.crossVectors(X, tA).normalize(); Y.crossVectors(Z, X); M4.makeBasis(X, Y, Z); q.setFromRotationMatrix(M4); };
    tB.set(P.hipR.x - P.hipL.x || 1, P.hipR.y - P.hipL.y, 0).normalize(); frame(tB.clone(), this.q.pelvis, 0.8); tB.set(j.shR.x - j.shL.x || 1, j.shR.y - j.shL.y, 0).normalize(); frame(tB.clone(), this.q.chest, 0.72);
    if (Math.abs(this.turn) > 0.01) this.q.chest.multiply(Q2.setFromAxisAngle(Y.set(0, 1, 0), this.turn));
    const wide = clamp(wr / Math.cos(this.turn), 0.84, 1.14), hipW = clamp(Math.hypot(P.hipR.x - P.hipL.x, P.hipR.y - P.hipL.y) / (2 * REST.HIPX * S), 0.9, 1.12), ys = tl / S;
    const hipO = REST.HIPX; this.setBone('pelvis', 0, 0, 0, P.hip, this.q.pelvis, S * hipW, S * lerp(1, ys, 0.6), S); this.setBone('chest', 0, 1, 0, P.chest, this.q.chest, S * wide * 0.95 * (1 + br + squash), S * ys, S * (1 + br * 2 + squash));

    // ---- limbs
    for (let i = 0; i < 2; i++) {
      const s = SIDE[i], sg = i ? 1 : -1, sh = P['sh' + s], el = P['el' + s], wrp = P['wr' + s];
      const uL = tA.subVectors(el, sh).length() || 1e-3, du = this['du' + s] = (this['du' + s] || new V3()).copy(tA).multiplyScalar(1 / uL); tA.subVectors(wrp, el); const fL = tA.length() || 1e-3, df = this['df' + s] = (this['df' + s] || new V3()).copy(tA).multiplyScalar(1 / fL);
      const twU = -sg * 0.35 * smooth(du.y, -0.4, 0.8), tw = -sg * 1.45 * smooth(df.y, -0.55, 0.65);
      const qu = this.q['ua' + s] ||= new THREE.Quaternion(), qf = this.q['fa' + s] ||= new THREE.Quaternion(), qh = this.q['ha' + s] ||= new THREE.Quaternion(); this.basis('ua' + s, du, sg, twU, qu); this.basis('fa' + s, df, sg, tw * 0.45, qf); this.basis('ha' + s, df, sg, tw, qh);
      const lu = uL / (REST.EL - REST.SH), lf = fL / (REST.WR - REST.EL), th = 1 - clamp((lu / S - 1) * 0.3, -0.12, 0.12);
      this.setBone('ua' + s, sg * REST.SH, 1, 0, sh, qu, lu, S * th, S * th); this.setBone('fa' + s, sg * REST.EL, 1, 0, el, qf, lf, S, S);
      Q.slerpQuaternions(this.q.chest, qu, 0.5); this.setBone('hSh' + s, sg * REST.SH, 1, 0, sh, Q, S, S * 1.04, S * 1.04); Q.slerpQuaternions(qu, qf, 0.5); this.setBone('hEl' + s, sg * REST.EL, 1, 0, el, Q, S, S * 1.05, S * 1.05);
      // the wrist follows through a little behind a fast hand
      const hv = rig.handVel[i], bend = clamp((hv.x * -df.y + hv.y * df.x) / S * 0.05, -0.55, 0.55); this['bend' + s] = lerp(this['bend' + s] || 0, -bend, Math.min(1, dt * 16)); Q.setFromAxisAngle(WZ, this['bend' + s]); qh.premultiply(Q);
      this.setBone('ha' + s, sg * REST.WR, 1, 0, wrp, qh, S, S, S); Q.slerpQuaternions(qf, qh, 0.5); this.setBone('hWr' + s, sg * REST.WR, 1, 0, wrp, Q, S, S, S);
      this.handT[i] -= dt; const open = wrp.y > P.chest.y - 0.25 * S || df.z > 0.72 ? 0 : 1, k = i ? 'y' : 'x'; if (this.hand[k] !== open && this.handT[i] <= 0) { this.hand[k] = open; this.handT[i] = 0.16; }

      const hp = P['hip' + s], kn = P['kn' + s], an = P['an' + s]; tA.subVectors(kn, hp); const tL = tA.length() || 1e-3, dt1 = tA.clone().multiplyScalar(1 / tL); tA.subVectors(an, kn); const sL = tA.length() || 1e-3, dt2 = tA.clone().multiplyScalar(1 / sL);
      const qt = this.q['th' + s] ||= new THREE.Quaternion(), qs = this.q['sh' + s] ||= new THREE.Quaternion(), leg = (d, q, n) => { Y.copy(d).negate(); const ref = this.zref[n] || (this.zref[n] = new V3(0, 0, 1)); Z.set(sg * 0.14, 0, 1).addScaledVector(ref, 0.4); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); ref.copy(Z); X.crossVectors(Y, Z); M4.makeBasis(X, Y, Z); q.setFromRotationMatrix(M4); }; leg(dt1, qt, 'th' + s); leg(dt2, qs, 'sh' + s);
      this.setBone('th' + s, sg * hipO, 0, 0, hp, qt, S, tL / -REST.KN, S); this.setBone('sh' + s, sg * hipO, REST.KN, 0, kn, qs, S, sL / (REST.KN - REST.AN), S);
      Q.slerpQuaternions(this.q.pelvis, qt, 0.5); this.setBone('hHip' + s, sg * hipO, 0, 0, hp, Q, S, S, S); Q.slerpQuaternions(qt, qs, 0.5); this.setBone('hKn' + s, sg * hipO, REST.KN, 0, kn, Q, S, S, S * 1.05);
      // feet: flat on the floor when they are on it, toes hanging when they are off it, pointing where the toe is seen
      const lift = smooth((j['an' + s].y - rig.floorY) / S, 0.2, 0.55), ft = j['ft' + s], yaw = clamp((ft.x - j['an' + s].x) / (0.42 * S), -1.15, 1.15) * 0.8 + sg * 0.05, fy = this['fy' + s] = lerp(this['fy' + s] ?? yaw, yaw, Math.min(1, dt * 10)), fp = this['fp' + s] = lerp(this['fp' + s] ?? 0, lift * 0.6, Math.min(1, dt * 12));
      Q.setFromEuler(EU.set(fp, fy, 0, 'YXZ')); tA.copy(an); this.setBone('ft' + s, sg * hipO, REST.AN, 0, tA, Q, S, S, S);
    }
    // ---- head
    const R = this.R = REST.R * S, hy2 = Math.max(j.nose.y + 0.06 * S, j.chest.y + 0.40 * S), up = clamp((hy2 - j.chest.y) / S, 0.40, 0.56), hz = cz * 1.25 + 0.03 * S, hx2 = j.chest.x + clamp((j.nose.x - j.chest.x) / S, -0.42, 0.42) * S;
    const ex = j.earR.x - j.earL.x, ey = j.earR.y - j.earL.y, ed = Math.hypot(ex, ey) || 1, hk = Math.min(1, dt * 12); // eased, so jittery ear tracking cannot make it twitch
    this.roll += (clamp(Math.atan2(ey, Math.abs(ex) + 1e-3), -0.6, 0.6) - this.roll) * hk; this.yaw += (clamp((j.nose.x - (j.earL.x + j.earR.x) / 2) / ed * 1.5 + this.look.x * 5, -0.75, 0.75) - this.yaw) * hk; this.nod += (clamp(-this.look.y * 5 + cz / S * 0.4, -0.32, 0.4) - this.nod) * hk;
    const roll = this.roll, yaw = this.yaw, head = tA.set(hx2, j.chest.y + (up + 0.06) * S, 0); { const f = (CAM_D - hz) / CAM_D; head.set(head.x * f, head.y * f, hz); }
    const hx = head.x, hy = head.y, qHead = this.q.head ||= new THREE.Quaternion(); qHead.setFromEuler(EU.set(this.nod, yaw, roll, 'ZYX')); const hs = S * (1 + squash * 0.6);
    this.setBone('head', 0, REST.HEAD_Y, REST.HEAD_Z, head, qHead, hs, hs, hs); Q.slerpQuaternions(this.q.chest, qHead, 0.45); tB.set(P.chest.x, P.chest.y, P.chest.z).lerp(head, 0.35); { const p = tB.clone(); this.setBone('neck', 0, 1 + 0.35 * (REST.HEAD_Y - 1), 0.012, p, Q, S, S, S); }

    // springy bits lag behind the head
    if (first) { this.lastHeadX = hx; this.lastHeadY = hy; } const hvx = (hx - this.lastHeadX) / Math.max(dt, 1e-3), hvy = (hy - this.lastHeadY) / Math.max(dt, 1e-3); this.lastHeadX = hx; this.lastHeadY = hy;
    this.springV += (-this.spring * 95 - this.springV * 9 - hvx / S * 9) * sdt; this.spring = clamp(this.spring + this.springV * sdt, -0.9, 0.9); this.springYV += (-this.springY * 120 - this.springYV * 10 - hvy / S * 7) * sdt; this.springY = clamp(this.springY + this.springYV * sdt, -0.6, 0.6); this.sway.set(this.spring, this.springY, t, 0);
    const world = (a) => tA.set(a[0], a[1], a[2]).multiplyScalar(R).applyQuaternion(qHead);
    for (const s of this.strands) {
      const o = s.o, cr = Math.cos(roll), sr = Math.sin(roll); let ax, ay, az, rx = o.rest[0], ry = o.rest[1];
      if (o.at === 'head') { world(o.anchor); ax = hx + tA.x; ay = hy + tA.y; az = hz + tA.z + 0.02 * S; const r0 = rx; rx = rx * cr - ry * sr; ry = r0 * sr + ry * cr; } else { ax = P.chest.x + o.anchor[0] * S; ay = P.chest.y + (0.06 + o.anchor[1]) * S; az = cz; }
      s.update(ax, ay, S, dt, rx, ry, inkW, az);
    }
    if (this.crown) { world([0, this.crownY, -0.05]); this.crown.position.set(hx + tA.x, hy + tA.y, hz + tA.z); this.crown.quaternion.copy(qHead); this.crown.rotateZ(-0.14); this.crown.scale.setScalar(R * 1.15); }

    // face: blink, and react. Anyone moving hard is having a good time, mouth open
    this.zest = clamp((this.zest || 0) + (rig.energy > 0.55 ? dt * 1.4 : -dt * 0.7), 0, 1.4);
    this.blinkT -= dt; if (this.blinkT < -0.11) this.blinkT = 1.4 + Math.random() * 3.2;
    const expr = this.wow > 0 ? 'wow' : this.happy > 0.25 ? 'happy' : this.grit > 0 ? 'grit' : this.blinkT < 0 ? 'blink' : this.zest > 0.5 ? 'go' : 'neutral'; if (expr !== this.expr) this.setFace(expr);
    // eyes: follow whatever the game says is worth watching, or wander a little
    this.glanceT -= dt; if (this.glanceT < 0) { this.glanceT = 0.9 + Math.random() * 2.6; if (Math.random() < 0.45) this.glance.set(0, 0); else this.glance.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 0.9); }
    let gx = this.glance.x, gy = this.glance.y; if (lookAt) { const dx = lookAt.x - hx, dy = lookAt.y - hy, d = Math.hypot(dx, dy) || 1, far = Math.min(1, d / (2.2 * S)); gx = dx / d * far; gy = dy / d * far; }
    const ek = Math.min(1, dt * 16); this.look.x += (gx * 0.030 - this.look.x) * ek; this.look.y += (gy * 0.022 - this.look.y) * ek; this.mat.uniforms.uLook.value.copy(this.look);

    // power aura, drawn on twos so it crackles like ink
    const hot = this.heat > 0.02 && !this.cool; this.aura.visible = hot; if (this.heat < 0.02) this.blaze = 1.7;
    if (hot) {
      const U = this.aura.material.uniforms, G = this.group.position, gs = this.group.scale, cap = (i, a, b) => { const x0 = (G.x + a.x * gs.x) / Sg, y0 = (G.y + a.y * gs.y) / Sg, x1 = (G.x + b.x * gs.x) / Sg, y1 = (G.y + b.y * gs.y) / Sg; U.uCap.value[i].set(x0, y0, x1, y1); lo.x = Math.min(lo.x, x0, x1); lo.y = Math.min(lo.y, y0, y1); hi.x = Math.max(hi.x, x0, x1); hi.y = Math.max(hi.y, y0, y1); }, Sg = S * sc, lo = { x: 1e9, y: 1e9 }, hi = { x: -1e9, y: -1e9 };
      cap(0, P.hip, P.chest); cap(1, tA.set(hx, hy, 0), tA); let n = 2; for (const s of SIDE) { cap(n++, P['sh' + s], P['el' + s]); cap(n++, P['el' + s], P['wr' + s]); } for (const s of SIDE) { cap(n++, P['hip' + s], P['kn' + s]); cap(n++, P['kn' + s], P['an' + s]); }
      U.uS.value = Sg; U.uT.value = Math.floor(t * 12) / 12; U.uGrow.value = Math.min(1, this.heat); this.blaze = Math.max(0, (this.blaze ?? 1.7) - dt); U.uFull.value = smooth(this.blaze, 0, 0.45); U.uBox.value.set((lo.x - 0.8) * Sg, (lo.y - 0.5) * Sg, (hi.x - lo.x + 1.6) * Sg, (hi.y - lo.y + 2.7) * Sg); this.aura.position.z = -0.75 * S;
    }
    const lift = Math.max(0, Math.min(j.anL.y, j.anR.y) - rig.floorY); this.shadowM.uniforms.uFloor.value = rig.floorY; this.shadowM.uniforms.uA.value = 0.36 / (1 + lift * 0.3) * Math.max(0, 1 - Avatar.aloft);
    this.mirA.visible = this.mirB.visible = LOOK.uGloss.value > 0.01; const cu = this.contact.material.uniforms, rs = this.group.parent?.scale.x ?? 1; cu.uS.value = S * sc * rs; for (let i = 0; i < 2; i++) { const a = P['an' + SIDE[i]], up2 = clamp((j['an' + SIDE[i]].y - rig.floorY) / S - 0.12, 0, 1); cu.uFt.value[i].set((this.group.position.x + a.x * sc * lx) * rs, 0, a.z * sc * rs, 0.86 * (1 - smooth(up2, 0, 0.45))); }
  }

  dispose() { this.group.removeFromParent(); this.mat.dispose(); this.inkM.dispose(); this.shadowM.dispose(); this.contact.material.dispose(); this.mirA.material.dispose(); this.mirB.material.dispose(); this.crownM?.dispose(); this.crownI?.dispose(); this.aura.material.dispose(); this.aura.geometry.dispose(); for (const s of this.strands) s.dispose(); }
}
const EU = new THREE.Euler(), lerp = (a, b, k) => a + (b - a) * k;
