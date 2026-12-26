// The prop shop: sculpted shapes, drawn faces and crisp marker rings shared by the games.
// Shapes are pulled out of a sphere to meet a distance field, once, then kept.
import * as THREE from 'three';
import { inked, inkRound, toonMat, INK } from './toon.js';
import { LOOK } from './look.js';

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ball = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
const CACHE = new Map();
// A solid that can be seen whole from its middle: walk inward along every direction to the surface.
export function sculpt(key, field, { lon = 56, lat = 36, R = 1.8, step = 0.9 } = {}) {
  if (CACHE.has(key)) return CACHE.get(key);
  const P = [], N = [], U = [], I = [], e = 0.004;
  for (let j = 0; j <= lat; j++) for (let i = 0; i <= lon; i++) {
    // poles sit along z, so the side facing the player is the evenly drawn one
    const th = j / lat * Math.PI, ph = i / lon * Math.PI * 2, x = Math.sin(th) * Math.sin(ph), y = Math.sin(th) * Math.cos(ph), z = Math.cos(th);
    let t = R; for (let k = 0; k < 60; k++) { const d = field(x * t, y * t, z * t); t -= d * step; if (Math.abs(d) < 0.0008 || t < 0.02) break; }
    const a = x * t, b = y * t, c = z * t; P.push(a, b, c); U.push(i / lon, j / lat);
    let nx = field(a + e, b, c) - field(a - e, b, c), ny = field(a, b + e, c) - field(a, b - e, c), nz = field(a, b, c + e) - field(a, b, c - e); const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
    if (i < lon && j < lat) { const q = j * (lon + 1) + i, s = q + lon + 1; I.push(q, q + 1, s, q + 1, s + 1, s); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  // wind the triangles outward whichever way the walk went
  const v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(); let flip = 0; for (let k = 0; k < I.length; k += Math.max(3, Math.floor(I.length / 90) * 3)) { v.forEach((o, m) => o.fromArray(P, I[k + m] * 3)); n.fromArray(N, I[k] * 3); flip += v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(n) > 0 ? 1 : -1; }
  if (flip < 0) for (let k = 0; k < I.length; k += 3) { const s = I[k]; I[k] = I[k + 1]; I[k + 1] = s; }
  g.setIndex(I); g.computeBoundingSphere(); CACHE.set(key, g); return g;
}
const cached = (key, make) => { if (!CACHE.has(key)) CACHE.set(key, make()); return CACHE.get(key); };

// ---- shapes
// a puffy cumulus, about 1.3 wide each way and flat underneath
const PUFFS = [[-0.72, -0.12, 0, 0.42], [-0.36, 0.16, 0.10, 0.46], [0.10, 0.34, 0, 0.50], [0.50, 0.10, 0.06, 0.44], [0.86, -0.14, -0.02, 0.34], [0.10, -0.08, 0.26, 0.50], [-0.98, -0.22, 0, 0.26]];
export const cloudG = () => sculpt('cloud', (x, y, z) => { let d = 9; for (const [a, b, c, r] of PUFFS) d = smin(d, ball(x, y, z * 1.12, a, b, c, r), 0.10); return -smin(-d, y + 0.44, 0.2); }, { lon: 72, lat: 44, step: 0.7 });
// a cushion star with soft points
export const starG = (inner = 0.52) => sculpt('star' + inner, (x, y, z) => {
  const r = Math.hypot(x, y); let a = Math.atan2(x, y); a = Math.abs(((a / (Math.PI * 2 / 5)) % 1 + 1.5) % 1 - 0.5) * (Math.PI * 2 / 5); // fold into half a point
  const px = r * Math.cos(a), py = r * Math.sin(a), ang = Math.PI / 5, tx = 0.86, ix = inner * Math.cos(ang), iy = inner * Math.sin(ang), ex = ix - tx, ey = iy, l = Math.hypot(ex, ey);
  const s = ((px - tx) * ey - py * ex) / l * (ey > 0 ? 1 : -1); return Math.hypot(Math.max(s + 0.10, 0), z * 1.25) - 0.13 - 0.30 * Math.max(0, Math.min(1, -s * 1.5)) + Math.max(0, r - 1) * 0.3;
}, { lon: 80, lat: 40, R: 1.3, step: 0.5 });
// a lump of space rock, knocked about and pitted
export const rockG = (seed = 0) => sculpt('rock' + seed, (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1e-6; let d = l - 0.97 - 0.05 * Math.sin(x * 4.1 + seed * 2) * Math.sin(y * 3.7 + seed) - 0.03 * Math.sin(z * 6 + x * 5 + seed);
  for (let i = 0; i < 12; i++) { const a = i * 2.39996 + seed * 1.7, u = 1 - (i + 0.5) / 6, r = Math.sqrt(1 - u * u); d = -smin(-d, -((x * r * Math.cos(a) + y * r * Math.sin(a) + z * u) - 0.80 - 0.05 * ((i * 7 + seed) % 3)), 0.09); }
  for (let i = 0; i < 5; i++) { const a = i * 1.35 + seed * 2.3 + 0.5, q = 0.62 + 0.18 * (i % 2), r = 0.13 + 0.07 * ((i * 5 + seed) % 3), px = Math.cos(a) * q, py = Math.sin(a) * q, pz = Math.sqrt(1 - q * q), k = 1.02; d = -smin(-d, Math.hypot(x - px * k, y - py * k, z - pz * k) - r, 0.05); }
  return d;
}, { lon: 72, lat: 48, R: 1.25, step: 0.6 });
// a balloon: round shoulders drawn in to a knot
export const balloonG = () => cached('balloon', () => { const p = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * Math.PI; const r = Math.sin(a), y = Math.cos(a); p.push(new THREE.Vector2(Math.max(0.0001, r * (1 - 0.13 * Math.max(0, -y) * (1 + Math.max(0, -y))) * (i === 26 ? 0 : 1)), y > 0 ? y * 1.06 : y * 1.22)); } return new THREE.LatheGeometry(p.reverse(), 40); });
export const knotG = () => cached('knot', () => new THREE.LatheGeometry([[0.0001, 0.10], [0.06, 0.06], [0.05, 0], [0.15, -0.10], [0.17, -0.14], [0.10, -0.13], [0.0001, -0.10]].reverse().map(p => new THREE.Vector2(...p)), 18));
// a jellyfish bell with a scalloped hem, hollow underneath
export const bellG = () => cached('bell', () => {
  const lon = 72, rows = 22, P = [], I = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= lon; i++) {
    const a = i / lon * Math.PI * 2, u = j / rows, k = Math.min(1, u / 0.72), th = k * 1.72, hem = Math.max(0, (u - 0.5) / 0.22), sc = 0.5 + 0.5 * Math.cos(a * 9); let r = Math.sin(th), y = Math.cos(th) * 0.96;
    if (u <= 0.72) { const f = Math.min(1, hem); r *= 1 + 0.05 * f * sc; y -= 0.13 * f * sc; } else { const q = (u - 0.72) / 0.28, r1 = Math.sin(1.72) * (1 + 0.05 * sc), y1 = Math.cos(1.72) * 0.96 - 0.13 * sc; r = r1 * (1 - q * 0.96); y = y1 + 0.26 * Math.sin(q * Math.PI * 0.5) + 0.05; if (j === rows) r = 0.0001; }
    P.push(Math.sin(a) * r, y, Math.cos(a) * r); if (i < lon && j < rows) { const q = j * (lon + 1) + i, s = q + lon + 1; I.push(q, s, q + 1, q + 1, s, s + 1); }
  } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= rows; j++) { const a = j * (lon + 1), b = a + lon, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
});
// a bunch of tapering arms hanging from y 0, for rippling (use with wave materials)
export const armsG = (n = 7, spread = 0.62) => cached('arms' + n + spread, () => {
  const P = [], N = [], H = [], I = [], sides = 7, rows = 12; for (let a = 0; a < n; a++) {
    const q = a / n * Math.PI * 2 + 0.3, cx = Math.sin(q) * spread * (a % 2 ? 0.62 : 1), cz = Math.cos(q) * spread * 0.5, len = 1.0 + 0.45 * ((a * 5) % 3) / 2, w = a % 2 ? 0.105 : 0.075;
    for (let j = 0; j <= rows; j++) { const u = j / rows, r = Math.max(0.002, w * (1 - u * 0.86) * (1 + 0.22 * Math.sin(u * 20) * (a % 2)) * (j === rows ? 0.02 : 1 - Math.max(0, u - 0.6) * 1.9)); for (let i = 0; i < sides; i++) { const t = i / sides * Math.PI * 2, b = P.length / 3; P.push(cx + Math.sin(t) * r, -u * len, cz + Math.cos(t) * r); N.push(Math.sin(t), 0, Math.cos(t)); H.push(a * 1.3); if (j < rows) { const k = b - i + (i + 1) % sides; I.push(b, b + sides, k, k, b + sides, k + sides); } } }
  } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(I); return g;
});
// a flame streaming away from the player, in tongues
export const flameG = () => cached('flame', () => { const g = new THREE.CylinderGeometry(1, 0.02, 1, 40, 14, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = 0.5 - p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), t = 0.5 + 0.5 * Math.cos(a * 5 + u * 2.4), r = (1 - u * 0.75) * (1 - 0.35 * u * (1 - t)) * (1 + 0.10 * Math.sin(u * 7)) ; p.setXYZ(i, Math.sin(a + u * 0.8) * r, Math.cos(a + u * 0.8) * r, -u * (1.6 + 1.5 * t)); } g.computeVertexNormals(); return g; });
// a box with soft edges, made to size so the edge is even all round
export function rbox(w, h, d, r = 0.08, seg = 3) {
  return cached(`rbox${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r}`, () => {
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001); const n = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, nn = g.attributes.normal, c = new THREE.Vector3(), o = new THREE.Vector3();
    // the middle strip of each face stretches to fit; the outer strips roll over the edge
    const roll = (t, half) => { const k = Math.round((t + 0.5) * n); return k <= seg ? [-(half - r), -Math.tan((1 - k / seg) * Math.PI / 4)] : [half - r, Math.tan((1 - (n - k) / seg) * Math.PI / 4)]; };
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], a = roll(v[0], w / 2), b = roll(v[1], h / 2), e = roll(v[2], d / 2), u = [a[1], b[1], e[1]];
      c.set(a[0], b[0], e[0]); for (let m = 0; m < 3; m++) if (Math.abs(v[m]) > 0.4999 && Math.abs(u[m]) >= 0.999) u[m] = Math.sign(v[m]);
      o.fromArray(u).normalize(); p.setXYZ(i, c.x + o.x * r, c.y + o.y * r, c.z + o.z * r); nn.setXYZ(i, o.x, o.y, o.z);
    } g.computeBoundingSphere(); return g;
  });
}
// a flat drawing cut out of board, with a bevelled edge
export const cutout = (key, shape, depth = 0.12, bevel = 0.03) => cached('cut' + key, () => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }); g.translate(0, 0, -depth / 2); return inkRound(g); });

// ---- faces, drawn in ink like the heroes' own
const FACES = new Map();
export const MOODS = ['happy', 'glad', 'wow', 'angry', 'sleepy', 'ouch'];
function drawFace(mood, iris) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; const ink = '#1a0f2e';
  const el = (x, y, w, h, f, r = 0) => { g.beginPath(); g.ellipse(x, y, w, h, r, 0, 6.2832); g.fillStyle = f; g.fill(); };
  const ln = (w, f, col = ink) => { g.beginPath(); f(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  for (const s of [-1, 1]) {
    const x = 192 + s * 84, y = 104;
    el(192 + s * 146, 168, 30, 17, 'rgba(255,72,128,.62)'); for (let k = -1; k < 2; k++) ln(5, () => { g.moveTo(192 + s * 146 + k * 14 + 5, 160); g.lineTo(192 + s * 146 + k * 14 - 5, 176); }, 'rgba(255,255,255,.55)');
    if (mood === 'glad') { ln(17, () => { g.moveTo(x - 34, y + 14); g.quadraticCurveTo(x, y - 44, x + 34, y + 14); }); continue; }
    if (mood === 'sleepy') { ln(15, () => { g.moveTo(x - 34, y + 4); g.quadraticCurveTo(x, y + 34, x + 34, y + 4); }); for (const q of [-1, 1]) ln(8, () => { g.moveTo(x + q * 20, y + 18); g.lineTo(x + q * 27, y + 31); }); continue; }
    if (mood === 'ouch') { ln(16, () => { g.moveTo(x + s * 30, y - 28); g.lineTo(x - s * 26, y + 2); g.lineTo(x + s * 30, y + 30); }); continue; }
    const w = mood === 'wow' ? 40 : 38, h = mood === 'wow' ? 52 : mood === 'angry' ? 42 : 48;
    g.save(); if (mood === 'angry') { g.beginPath(); g.moveTo(x - s * 60, y - 34); g.lineTo(x + s * 60, y - 66); g.lineTo(x + s * 60, y + 90); g.lineTo(x - s * 60, y + 90); g.clip(); }
    el(x, y, w + 7, h + 7, ink); el(x, y, w, h, '#fff');
    const px = x - s * 5, py = y + 4, a = mood === 'wow' ? 22 : 30, b = mood === 'wow' ? 27 : 39; el(px, py, a, b, ink); g.save(); g.beginPath(); g.ellipse(px, py, a - 5, b - 5, 0, 0, 6.2832); g.clip(); el(px, py + b * 0.72, a, b * 0.62, iris); el(px, py + b * 0.95, a * 0.72, b * 0.40, 'rgba(255,255,255,.35)'); g.restore();
    el(px - 11, py - b * 0.42, a * 0.36, b * 0.30, '#fff'); el(px + 11, py + b * 0.40, a * 0.17, b * 0.14, '#fff'); g.restore();
    if (mood === 'angry') ln(19, () => { g.moveTo(x - s * 46, y - 22); g.lineTo(x + s * 42, y - 60); }); else ln(9, () => { g.moveTo(x - 30, y - h - 24 - (mood === 'wow' ? 8 : 0)); g.quadraticCurveTo(x + s * 4, y - h - 38 - (mood === 'wow' ? 10 : 0), x + 30, y - h - 24 - (mood === 'wow' ? 8 : 0)); });
  }
  if (mood === 'happy' || mood === 'glad') {
    const lips = () => { g.beginPath(); g.moveTo(152, 162); g.quadraticCurveTo(192, 176, 232, 162); g.quadraticCurveTo(228, 218, 192, 220); g.quadraticCurveTo(156, 218, 152, 162); g.closePath(); };
    lips(); g.fillStyle = '#7a1638'; g.fill(); g.save(); g.clip(); el(192, 220, 27, 19, '#ff6f91'); g.restore(); lips(); g.lineWidth = 9; g.strokeStyle = ink; g.stroke(); }
  else if (mood === 'wow') { el(192, 194, 19, 24, ink); el(192, 200, 11, 12, '#ff6f91'); }
  else if (mood === 'angry') { g.beginPath(); g.moveTo(150, 208); g.quadraticCurveTo(192, 168, 234, 208); g.quadraticCurveTo(192, 196, 150, 208); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = ink; g.stroke(); for (const k of [-1, 0, 1]) ln(5, () => { g.moveTo(192 + k * 18, 184 + Math.abs(k) * 5); g.lineTo(192 + k * 18, 199); }); }
  else if (mood === 'sleepy') { el(192, 186, 13, 10, ink); } else ln(10, () => { g.moveTo(160, 200); g.quadraticCurveTo(176, 180, 192, 196); g.quadraticCurveTo(208, 210, 224, 190); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function faceMat(mood = 'happy', iris = '#3a8bff') { const k = mood + iris; if (!FACES.has(k)) {
  const m = new THREE.MeshBasicMaterial({ map: drawFace(mood, iris), transparent: true, depthWrite: false }); FACES.set(k, m);
  // the drawing is tested a little nearer than it is, so the bulge of the body behind it can never swallow the mouth
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  { vec4 near = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.30 * length(modelMatrix[0].xyz), 0.0)); gl_Position.z = near.z / near.w * gl_Position.w; }'); };
} return FACES.get(k); }
// The face plate wraps the ball behind it: bow is one over its width, measured in face sizes (0 is flat).
const plate = (bow) => cached('plate' + bow, () => { const g = new THREE.PlaneGeometry(1.62, 1.08, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const R = 0.56 / Math.max(bow, 1e-4); p.setZ(i, Math.sqrt(Math.max(R * R * 0.05, R * R - p.getX(i) ** 2 - (p.getY(i) - 0.12) ** 2)) - R); } return g; });
export function face(g, z, y = 0, s = 1, mood = 'happy', bow = 0.5, iris) { const m = new THREE.Mesh(plate(bow), faceMat(mood, iris)); m.scale.setScalar(s); m.position.set(0, y - 0.12 * s, z + 0.012); m.renderOrder = 1; m.userData = { iris, mood: (k) => { m.material = faceMat(k, iris); } }; g.add(m); return m; }

// ---- marker rings: where to be, drawn as a crisp inked band. on: 0..1 draws it round; look: 0 plain, 1 dashed and turning, 2 hazard stripes
const RING_VS = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `uniform vec3 uC; uniform float uOn, uW, uLook, uFill, uTime, uA; varying vec2 vP;
  void main(){ float r = length(vP), a = atan(vP.x, vP.y), px = fwidth(r) + 0.0005; float ink = max(px * 2.2, 0.030);
    float turn = (a + 3.14159265) / 6.2831853; if (turn > uOn * 1.001) discard;
    float mid = 1.0 - uW * 0.5, d = abs(r - mid) - uW * 0.5; float seg = 1.0;
    if (uLook > 0.5 && uLook < 1.5) { float k = fract(turn * 12.0 + uTime * 0.35); float e = (0.36 - abs(k - 0.5)) * r * 0.5236; d = max(d, -e); }
    float body = smoothstep(px, 0.0, d), line = smoothstep(px, 0.0, d - ink); vec3 c = uC;
    if (uLook > 1.5) c = mix(uC, vec3(0.102, 0.059, 0.180), smoothstep(0.46, 0.54, abs(fract(turn * 14.0 + r * 1.5 - uTime * 0.5) - 0.5) * 2.0));
    c = mix(c, mix(c, vec3(1.0), 0.75), smoothstep(px, 0.0, abs(r - mid - uW * 0.22) - uW * 0.09) * body * step(uLook, 1.5));
    vec3 col = mix(vec3(0.0104, 0.0049, 0.0273), c, body); float al = line;
    float in0 = smoothstep(px, 0.0, r - (1.0 - uW)) * uFill; al = max(al, in0 * (1.0 - line)); col = mix(col, uC, step(line, 0.5) * step(0.001, in0));
    if (al < 0.01) discard; gl_FragColor = vec4(col, al * uA);
    #include <colorspace_fragment>
  }`;
export class Ring extends THREE.Mesh {
  constructor(color, { w = 0.13, look = 0, fill = 0, on = 1 } = {}) {
    super(cached('ringq', () => new THREE.PlaneGeometry(2.24, 2.24)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: RING_VS, fragmentShader: RING_FS, uniforms: { uC: { value: new THREE.Color(color) }, uOn: { value: on }, uW: { value: w }, uLook: { value: look }, uFill: { value: fill }, uTime: LOOK.uTime, uA: { value: 1 } } })); this.renderOrder = 4;
  }
  get color() { return this.material.uniforms.uC.value; }
  set on(v) { this.material.uniforms.uOn.value = Math.max(0, Math.min(1, v)); this.visible = v > 0.004; }
  set alpha(v) { this.material.uniforms.uA.value = v; this.visible = v > 0.01; }
  set fill(v) { this.material.uniforms.uFill.value = v; }
}

// ---- soft light: a glow that really fades out, for lamps and hot things
const HALO_FS = `uniform vec3 color; uniform float opacity; varying vec2 vU; void main(){ float r = length(vU - 0.5) * 2.0; float a = max(0.0, 1.0 - r); a = a * a * (3.0 - 2.0 * a); gl_FragColor = vec4(color, a * opacity);
  #include <colorspace_fragment>
}`;
export function halo(color, opacity = 0.5, size = 1) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity } }, vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: HALO_FS });
  Object.defineProperties(m, { color: { get() { return m.uniforms.color.value; } }, glow: { set(v) { m.uniforms.opacity.value = v; }, get() { return m.uniforms.opacity.value; } } });
  const q = new THREE.Mesh(cached('halo', () => new THREE.PlaneGeometry(2, 2)), m); q.scale.setScalar(size); return q;
}
// a searchlight hanging down from its lamp, one unit long and one wide at the foot: brightest down the
// middle and near the lamp, with dust drifting through it. material.uniforms: color, uO (strength)
export function lightBeam(color, top = 0.14, o = 0) {
  const g = new THREE.BufferGeometry(), t = top / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([-t, 0, 0, t, 0, 0, -0.5, -1, 0, 0.5, -1, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: new THREE.Color(color) }, uO: { value: o }, uT: { value: t }, uTime: LOOK.uTime }, vertexShader: `varying vec2 vU; void main(){ vU = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 color; uniform float uO, uTime, uT; varying vec2 vU; void main(){ float x = abs(vU.x) / mix(uT, 0.5, vU.y); float a = smoothstep(1.0, 0.72, x) * (0.5 + 0.5 * smoothstep(0.8, 0.0, x)) * mix(1.0, 0.42, vU.y) * smoothstep(1.0, 0.72, vU.y); a *= 0.92 + 0.08 * sin(vU.y * 9.0 - uTime * 1.4 + vU.x * 16.0); gl_FragColor = vec4(color, a * uO);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; return m;
}
// ready-made: a grumpy storm cloud
export function stormCloud(ink, mat, mood = 'angry') { const g = new THREE.Group(); const b = inked(cloudG(), mat, ink); g.add(b); g.userData.face = face(g, 0.78, -0.06, 0.72, mood, 0.30, '#ffcf3a'); return g; }
export { smin, ball, inked, toonMat, INK };
export { THREE as Three }; // the art tools borrow it
