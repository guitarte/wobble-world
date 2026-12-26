// Shape Up: glowing walls rush at you. Each player gets a cut-out sized to
// their own body. Make the shape to slip through, and touch the gems for a
// perfect.
import * as THREE from 'three';
import { LOOK } from '../look.js';
import { rbox, Ring } from '../props.js';
import { sceneToon } from '../toon.js';

const COLS = 32, ROWS = 18, CELL = 0.5, Z0 = -78;
const box = rbox(CELL * 0.9, CELL * 0.9, CELL, 0.07, 1);
const PAL = [[0x23e6ff, 0x2b6bff], [0xff4fa3, 0xb03bff], [0xffd23f, 0xff7a3d], [0x4dffa6, 0x16b9c9]];
const R = (a, b, c, d) => [a, b, c, d];
// rectangles [x0, x1, y0, y1] and gems [x, y] in units of the player's height
const POSES = {
  stand: { say: 'Stand tall!', rects: [R(-0.24, 0.24, 0, 1.12)], gems: [], arms: [[12, 8], [12, 8]] },
  duck: { say: 'Duck!', rects: [R(-0.38, 0.38, 0, 0.74)], gems: [], crouch: 1, arms: [[25, 60], [25, 60]] },
  star: { say: 'Star shape!', rects: [R(-0.24, 0.24, 0, 1.12), R(-0.68, 0.68, 0.6, 1.0)], gems: [[-0.5, 0.82], [0.5, 0.82]], arms: [[90, 0], [90, 0]] },
  reach: { say: 'Reach up high!', rects: [R(-0.24, 0.24, 0, 1.12), R(-0.58, -0.08, 0.8, 1.48), R(0.08, 0.58, 0.8, 1.48)], gems: [[-0.3, 1.16], [0.3, 1.16]], arms: [[150, 0], [150, 0]] },
  armL: { say: 'Left hand up!', rects: [R(-0.24, 0.24, 0, 1.12), R(-0.46, 0.02, 0.85, 1.5)], gems: [[-0.17, 1.22]], arms: [[170, 0], [12, 8]] },
  armR: { say: 'Right hand up!', rects: [R(-0.24, 0.24, 0, 1.12), R(-0.02, 0.46, 0.85, 1.5)], gems: [[0.17, 1.22]], arms: [[12, 8], [170, 0]] },
};
// the last three come fast and score double
const RUSH = 3;
const ORDER = [['stand', 0], ['duck', 0], ['star', 0], ['reach', 0], ['stand', -1], ['armL', 0], ['duck', 1], ['star', 0], ['armR', -1], ['reach', 1], ['duck', 0], ['star', -1], ['armL', 1], ['reach', 0], ['star', 0], ['duck', 0], ['reach', 0]];
const tmpC = new THREE.Color(), dummy = new THREE.Object3D();

// ---- the shape of a body in a pose, as a handful of capsules: [ax, ay, bx, by, r] in body heights
function figure(pose) {
  const c = pose.crouch || 0, hip = 0.47 - 0.21 * c, sh = hip + 0.31 - 0.03 * c, D = Math.PI / 180, out = [[0, hip, 0, sh - 0.02, 0.145], [0, sh + 0.13, 0, sh + 0.19, 0.155]];
  for (const s of [0, 1]) {
    const g = s ? 1 : -1, [a, b] = pose.arms[s], x0 = g * 0.10, y0 = sh, x1 = x0 + g * Math.sin(a * D) * 0.17, y1 = y0 - Math.cos(a * D) * 0.17, x2 = x1 + g * Math.sin((a + b) * D) * 0.24, y2 = y1 - Math.cos((a + b) * D) * 0.24;
    out.push([x0, y0, x1, y1, 0.095], [x1, y1, x2, y2, 0.092]); const kx = g * (0.085 + 0.17 * c), ky = 0.25 - 0.02 * c; out.push([g * 0.055, hip, kx, ky, 0.10], [kx, ky, g * (0.09 + 0.06 * c), 0.02, 0.088]);
  }
  return out;
}
const MAXC = 40, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const HOLE = `uniform vec4 uA[${MAXC}]; uniform vec2 uR[${MAXC}]; uniform int uN;
  float hole(vec2 p){ float d = 99.0; for (int i = 0; i < ${MAXC}; i++) { if (i >= uN) break; vec2 a = uA[i].xy, ab = uA[i].zw - a, q = p - a; float k = length(q - ab * clamp(dot(q, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0)) - uR[i].x; float s = uR[i].y, h = max(s - abs(d - k), 0.0) / s; d = min(d, k) - h * h * s * 0.25; } return d; }`;
// The wall: one sheet of glowing brick. Where the hole is, the ray carries on inside to find the cut edge.
const WALL_FS = `${HOLE} uniform vec3 uC0, uC1; uniform float uTime, uRush, uMir; uniform vec3 uEye; varying vec2 vP; varying vec3 vW; const float T = 0.95;
  float hs(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  void main(){ float d = hole(vP), px = fwidth(vP.x) + 1e-4; vec3 col; float near = smoothstep(-16.0, 1.0, vW.z); if (uMir > 0.5 && d < 0.0) discard; float y = vP.y / 9.0;
    if (d < 0.0) { vec3 r = normalize(vW - uEye); r /= max(-r.z, 1e-3); vec2 p = vP; float z = 0.0, hit = 0.0; for (int i = 0; i < 14; i++) { float q = -hole(p) * 0.85 + 0.004; float adv = min(q / max(length(r.xy), 0.02), T - z); z += max(adv, 0.004); p = vP + r.xy * z; if (z >= T) break; if (hole(p) > -0.006) { hit = 1.0; break; } }
      if (hit < 0.5) discard; vec2 n = -normalize(vec2(hole(p + vec2(0.02, 0.0)) - hole(p - vec2(0.02, 0.0)), hole(p + vec2(0.0, 0.02)) - hole(p - vec2(0.0, 0.02))) + 1e-5); float lit = smoothstep(-0.05, 0.05, dot(n, normalize(vec2(-0.4, 0.8)))); col = mix(uC1 * 0.42, mix(uC1, uC0, 0.55), lit); col = mix(col, vec3(1.0), 0.8 * smoothstep(0.10, 0.07, abs(z - 0.16))); col *= 1.0 - 0.45 * z / T; }
    else { vec2 g = vP / vec2(1.0, 0.5); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 id = floor(g), f = (fract(g) - 0.5) * vec2(1.0, 0.5); vec2 e = vec2(0.5, 0.25) - abs(f); float m = min(e.x, e.y), k = hs(id), far = smoothstep(0.03, 0.16, px);
      col = mix(uC1, uC0, clamp(y * 1.15 + (k - 0.5) * 0.34, 0.0, 1.0)); col *= 0.88 + 0.16 * step(0.55, k); vec3 flatc = mix(uC1, uC0, clamp(y * 1.15, 0.0, 1.0)) * 0.9;
      float bev = smoothstep(0.085 + px, 0.085, m), tl = step(0.0, (f.y / 0.25) - (f.x / 0.5)); col = mix(col, mix(col * 0.52, mix(col, vec3(1.0), 0.5), tl), bev * 0.9); col = mix(vec3(0.0104, 0.0049, 0.0273), col, smoothstep(0.018, 0.018 + px * 1.5, m)); col = mix(col, flatc, far);
      float sweep = smoothstep(0.35, 0.0, abs(fract((vP.x + vP.y * 0.6) / 9.0 - uTime * 0.22) - 0.5) * 9.0 - 0.15); col = mix(col, vec3(1.0), sweep * 0.22);
      // the rim: ink, then a hot band that says "through here"
      float pulse = 0.5 + 0.5 * sin(uTime * 9.0); col = mix(mix(uC0, vec3(1.0), (0.75 + 0.25 * pulse) * (1.0 - 0.35 * near)) * (1.0 - 0.10 * near), col, smoothstep(0.20 - px, 0.20 + px, d)); col = mix(col, vec3(0.0104, 0.0049, 0.0273), smoothstep(0.035 + px, 0.035, abs(d - 0.215)) * (1.0 - far)); col += uC0 * 0.55 * (1.0 - 0.8 * near) * exp(-max(d - 0.2, 0.0) * 3.2);
      vec2 b = min(vP + vec2(8.0, 0.0), vec2(8.0, 9.0) - vP); if (b.y < 0.22) col = mix(vec3(0.0104, 0.0049, 0.0273), uRush > 0.5 ? vec3(1.0, 0.65, 0.03) : vec3(1.0), step(0.5, fract((vP.x + vP.y) * 1.2 - uTime * 0.6))); col = mix(vec3(0.0104, 0.0049, 0.0273), col, step(0.05, min(b.x, b.y))); }
    gl_FragColor = vec4(col, uMir > 0.5 ? 0.30 * smoothstep(3.6, 0.0, vP.y) : 1.0);
    #include <colorspace_fragment>
  }`;
// The same shape, waiting where the player stands: one clean chalk line to step into. Each limb of it turns green as
// the player's own limb gets there.
const GUIDE_FS = `uniform vec4 uA[${MAXC}]; uniform vec2 uR[${MAXC}]; uniform float uG[${MAXC}]; uniform int uN; uniform vec3 uC0; uniform float uTime, uO; varying vec2 vP;
  void main(){ float d = 99.0, g = 0.0, gw = 1e-4; for (int i = 0; i < ${MAXC}; i++) { if (i >= uN) break; vec2 a = uA[i].xy, ab = uA[i].zw - a, q = vP - a; float k = length(q - ab * clamp(dot(q, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0)) - uR[i].x; float s = uR[i].y, h = max(s - abs(d - k), 0.0) / s; d = min(d, k) - h * h * s * 0.25; float w = exp(-max(k + 0.3, 0.0) * 16.0); g += uG[i] * w; gw += w; }
    g = smoothstep(0.35, 0.65, g / gw); d = max(d, 0.02 - vP.y); // its flat foot rests on the road
    float px = fwidth(vP.x) + 1e-4, a0 = abs(d), line = 1.0 - smoothstep(0.050 - px, 0.050 + px, a0), ink = 1.0 - smoothstep(0.088 - px, 0.088 + px, a0);
    vec3 on = vec3(0.08, 0.86, 0.22), c = mix(mix(vec3(1.0), uC0, 0.12), on, g); float glow = (d < 0.0 ? 0.34 * exp(d * 5.0) : 0.0) * uO; float a = max(max(line, ink * 0.9), glow); if (a < 0.01) discard;
    gl_FragColor = vec4(line + ink > 0.01 ? mix(vec3(0.0104, 0.0049, 0.0273), c, line) : c, a);
    #include <colorspace_fragment>
  }`;
// its shadow on the road in front
const SHADE = new THREE.PlaneGeometry(16, 3); SHADE.rotateX(-Math.PI / 2); SHADE.translate(0, 0, 1.5);
const SHADE_MAT = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; void main(){ float a = vU.y; gl_FragColor = vec4(0.012, 0.004, 0.05, 0.72 * a * a); }' });
const WALL_VS = `varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SHEET = new THREE.PlaneGeometry(16, 9); SHEET.translate(0, 4.5, 0);
const GHOST = new THREE.PlaneGeometry(16, 9.3); GHOST.translate(0, 4.35, 0);

// one wall with one figure cut out of it, for the menu card
export function wallSheet(pose, H, cx, pal) {
  const A = Array.from({ length: MAXC }, () => new THREE.Vector4()), RR = Array.from({ length: MAXC }, () => new THREE.Vector2()), F = figure(pose); F.forEach(([ax, ay, bx, by, r], i) => { A[i].set(cx + ax * H, ay * H, cx + bx * H, by * H); RR[i].set((r + 0.035) * H, i ? 0.10 * H : 0.001); });
  return new THREE.Mesh(SHEET, new THREE.ShaderMaterial({ uniforms: { uA: { value: A }, uR: { value: RR }, uN: { value: F.length }, uC0: { value: new THREE.Color(pal[0]) }, uC1: { value: new THREE.Color(pal[1]) }, uTime: LOOK.uTime, uMir: { value: 0 }, uRush: { value: 0 }, uEye: { value: new THREE.Vector3(0, 0, 13) } }, vertexShader: WALL_VS, fragmentShader: WALL_FS }));
}
export class ShapeUp {
  static id = 'walls'; static title = 'Shape Up'; static blurb = 'Make the shape to fit through the wall'; static icon = 'walls';
  static colors = ['#b03bff', '#2b1a8f']; static theme = 'neon'; static music = 'walls'; static stars = [900, 1900, 3000];
  static howto = ['A wall is coming with a hole shaped just for you', 'Copy the glowing shape to slip through', 'Touch the gems for a perfect', 'The last three walls come fast and score double'];

  constructor(app) { this.app = app; this.n = 0; this.wall = null; this.gap = 1.2; this.done = false; this.streak = [0, 0, 0, 0]; this.debris = []; }
  start() { this.app.hud.setStatus(`Wall 1 of ${ORDER.length}`); }

  spawnWall() {
    const [poseId, step] = ORDER[this.n]; const pose = POSES[poseId]; const pal = PAL[this.n % PAL.length];
    const floor = this.app.floorY; const open = new Uint8Array(COLS * ROWS); const holes = {}; const gems = [];
    for (const p of this.app.players) {
      const H = THREE.MathUtils.clamp(p.rig.standH || 3.5, 2, 6.5);
      const half = this.app.tracker.playHalf, pad = Math.min(half, 0.7 * H * (poseId === 'star' ? 1 : 0.5) * (half < 8 ? 0.4 : 1));
      const cx = THREE.MathUtils.clamp(p.j.hipC.x + step * 0.55 * H, -half + pad, half - pad);
      holes[p.slot] = { cx, H, pose };
      for (const [x0, x1, y0, y1] of pose.rects) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const x = -8 + (c + 0.5) * CELL, y = (r + 0.5) * CELL;
        if (x > cx + x0 * H - 0.12 && x < cx + x1 * H + 0.12 && y < y1 * H + 0.12 && y >= y0 * H - 0.3) open[r * COLS + c] = 1;
      }
      for (const [gx, gy] of pose.gems) {
        const m = new Ring(0xffd23f, { w: 0.13, look: 1, fill: 0.16, on: 1 }); m.position.set(cx + gx * H, floor + gy * H, 0.4); this.app.root.add(m);
        gems.push({ m, slot: p.slot, got: false });
      }
    }
    // the silhouettes, in wall units
    const A = Array.from({ length: MAXC }, () => new THREE.Vector4()), RR = Array.from({ length: MAXC }, () => new THREE.Vector2()), caps = [], who = []; let cn = 0;
    for (const s in holes) { const h = holes[s]; figure(pose).forEach(([ax, ay, bx, by, r], i) => { if (cn >= MAXC) return; const q = [h.cx + ax * h.H, ay * h.H, h.cx + bx * h.H, by * h.H, (r + 0.035) * h.H]; A[cn].set(q[0], q[1], q[2], q[3]); RR[cn].set(q[4], i ? 0.10 * h.H : 0.001); caps.push(q); who.push([+s, i]); cn++; }); }
    const cut = { uA: { value: A }, uR: { value: RR }, uN: { value: cn }, uC0: { value: new THREE.Color(pal[0]) }, uC1: { value: new THREE.Color(pal[1]) }, uTime: LOOK.uTime };
    const sheet = new THREE.Mesh(SHEET, new THREE.ShaderMaterial({ uniforms: { ...cut, uMir: { value: 0 }, uRush: { value: this.n >= ORDER.length - RUSH ? 1 : 0 }, uEye: { value: this.app.camera.position } }, vertexShader: WALL_VS, fragmentShader: WALL_FS }));
    const mirror = new THREE.Mesh(SHEET, sheet.material.clone()); Object.assign(mirror.material.uniforms, { ...sheet.material.uniforms, uMir: { value: 1 } }); mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.material.side = THREE.BackSide; mirror.scale.y = -1; mirror.visible = LOOK.uGloss.value > 0.01; sheet.add(mirror); // the wet street mirrors it
    const ghost = new THREE.Mesh(GHOST, new THREE.ShaderMaterial({ uniforms: { ...cut, uO: { value: 0.5 }, uG: { value: new Array(MAXC).fill(0) } }, transparent: true, depthWrite: false, vertexShader: WALL_VS, fragmentShader: GUIDE_FS }));
    // everything behind the wall drops into shade, so the wall and its holes are the brightest things there
    const dim = new THREE.Mesh(new THREE.PlaneGeometry(200, 110), new THREE.MeshBasicMaterial({ color: 0x0a0424, transparent: true, opacity: 0, depthWrite: false })); dim.position.z = -1.2; dim.renderOrder = -8; sheet.add(dim);
    const shade = new THREE.Mesh(SHADE, SHADE_MAT); shade.position.set(0, 0.05, 0); shade.renderOrder = -5; sheet.add(shade);
    let count = 0; for (let i = 0; i < open.length; i++) if (!open[i]) count++;
    const mat = sceneToon(0xffffff, { emissive: pal[0], emissiveIntensity: 0.12 }); // the bricks it breaks into
    const mesh = new THREE.InstancedMesh(box, mat, count); const cells = []; let k = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = -8 + (c + 0.5) * CELL, y = (r + 0.5) * CELL; dummy.position.set(x, y, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      if (open[r * COLS + c]) continue;
      mesh.setMatrixAt(k, dummy.matrix); tmpC.set(pal[0]).lerp(new THREE.Color(pal[1]), r / ROWS); if ((r + c) % 2) tmpC.multiplyScalar(0.8);
      mesh.setColorAt(k, tmpC); cells.push([x, y]); k++;
    }
    mesh.position.set(0, floor, 0); mesh.visible = false; sheet.position.set(0, floor, Z0); ghost.position.set(0, floor, -0.35); mesh.frustumCulled = sheet.frustumCulled = ghost.frustumCulled = false;
    this.app.root.add(mesh, sheet, ghost);
    const rush = this.n >= ORDER.length - RUSH; const T = rush ? 2.35 : Math.max(2.5, 4.3 - this.n * 0.14);
    if (this.n === ORDER.length - RUSH) { this.app.fx.speedLines(); this.app.audio.cheer(0.8); this.app.audio.hype(true); }
    this.wall = { mesh, sheet, dim, caps, who, ghost, mat, open, cells, holes, gems, z: Z0, v: -Z0 / T, state: 'approach', floor, pal, pose, step, rush };
    const say = step ? (step < 0 ? 'Scoot left! ' : 'Scoot right! ') : '';
    this.app.hud.banner(say + pose.say, rush ? '#ffd23f' : '#fff', rush ? 1.1 : 1.4, this.n === ORDER.length - RUSH ? 'Final rush! Double points' : ''); this.app.audio.whoosh(true);
    this.app.hud.setStatus(`Wall ${this.n + 1} of ${ORDER.length}`);
  }

  blocked(w, x, y) {
    const c = Math.floor((x + 8) / CELL), r = Math.floor((y - w.floor) / CELL);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; if (w.open[r * COLS + c]) return false;
    let d = 99; for (const [ax, ay, bx, by, q] of w.caps) { const vx = bx - ax, vy = by - ay, px = x - ax, py = y - w.floor - ay, k = THREE.MathUtils.clamp((px * vx + py * vy) / Math.max(1e-6, vx * vx + vy * vy), 0, 1); d = smin(d, Math.hypot(px - vx * k, py - vy * k) - q, 0.1); } return d > 0.05;
  }

  judge(w) {
    const { fx, audio } = this.app; let anyFail = false, anyPass = false;
    for (const p of this.app.players) {
      const j = p.j, s = p.slot; let hits = 0; const bad = [];
      for (const n of ['nose', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR']) if (this.blocked(w, j[n].x, j[n].y)) { hits++; bad.push(j[n]); }
      const head = { x: j.head.x, y: j.head.y + 1.3 };
      if (hits >= 2) {
        anyFail = true; this.streak[s] = 0; fx.word(head, 'CRASH!', '#fff', '#ff4d6d'); fx.pow(bad[0], 0xffffff, 1.6); fx.burst(bad[0], { count: 40, colors: [w.pal[0], 0xffffff], speed: 10 }); this.app.avatars[s]?.ouch();
        this.app.hud.setScore(s, this.app.scores[s], '');
      } else {
        anyPass = true; this.streak[s]++; const st = this.streak[s]; let pts = 100 + Math.min(4, st - 1) * 25; let got = 0, need = 0; const H = w.holes[s]?.H || 3.5;
        for (const gm of w.gems) if (gm.slot === s) { need++; if (Math.min(j.haL.distanceTo(gm.m.position), j.haR.distanceTo(gm.m.position)) < 0.28 * (w.holes[s]?.H || 3.5) + 0.3) { got++; gm.got = true; fx.burst(gm.m.position, { count: 20, color: 0xfff27a, speed: 6 }); fx.pow(gm.m.position, 0xffd23f, 0.9); } }
        pts += got * 50; if (w.rush) pts *= 2; const perfect = need > 0 ? got === need : true;
        fx.word(head, perfect ? 'PERFECT!' : 'WHOOSH!', perfect ? '#ffd23f' : '#fff', p.css);
        this.app.addScore(s, pts, { x: j.chest.x, y: j.chest.y - 0.2 * H }, { cls: perfect ? 'big' : '', sub: st > 1 ? st + ' in a row' : '', cheer: 1 });
        fx.ring(j.chest, p.color, 3.2, 0.5);
      }
    }
    for (const gm of w.gems) gm.m.removeFromParent();
    w.ghost.removeFromParent();
    if (anyFail) {
      w.sheet.visible = false; w.mesh.visible = true; w.mesh.position.z = 0;
      audio.smash(); audio.bad(); fx.shake(0.9); fx.hitstop(0.09);
      const n = w.cells.length; w.pos = new Float32Array(n * 3); w.vel = new Float32Array(n * 3); w.rot = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const [x, y] = w.cells[i]; w.pos[i * 3] = x; w.pos[i * 3 + 1] = y; w.vel[i * 3] = (Math.random() - 0.5) * 9 + x * 0.5; w.vel[i * 3 + 1] = Math.random() * 9 + 1; w.vel[i * 3 + 2] = -6 - Math.random() * 14; w.rot[i * 3] = Math.random() * 9; w.rot[i * 3 + 1] = Math.random() * 9; }
      w.state = 'shatter'; w.t = 0;
    } else { if (anyPass) { audio.perfect(); audio.whoosh(false); } w.state = 'pass'; }
    this.n++; this.gap = this.n >= ORDER.length - RUSH ? 0.5 : 0.9;
  }

  update(dt, t, players) {
    const w = this.wall;
    if (!w) {
      this.gap -= dt;
      if (this.gap <= 0) { if (this.n >= ORDER.length) { this.done = true; return; } if (players.length) this.spawnWall(); }
      return;
    }
    if (w.state === 'approach') {
      w.z += w.v * dt; w.sheet.position.z = w.z;
      const k = 1 - w.z / Z0; w.ghost.material.uniforms.uO.value = 0.5 + 0.5 * k + 0.12 * Math.sin(t * 10);
      w.dim.material.opacity = 0.42 * Math.min(1, k * 5); const G = w.ghost.material.uniforms.uG.value;
      w.caps.forEach((c, i) => { const p = players.find(q => q.slot === w.who[i][0]), n = w.who[i][1]; if (!p) return; const [ax, ay, bx, by, r] = c, sd = n >= 6 ? 'R' : 'L', q = n === 0 ? p.j.chest : n === 1 ? p.j.head : p.j[['el', 'wr', 'kn', 'an'][(n - 2) % 4] + sd], px = q.x - bx, py = q.y - w.floor - by; G[i] += ((Math.hypot(px, py) < r + 0.10 * (w.holes[p.slot]?.H || 3.5) ? 1 : 0) - G[i]) * Math.min(1, dt * 12); });
      for (const gm of w.gems) { gm.m.rotation.z = t * 1.2; gm.m.scale.setScalar(0.46 + Math.sin(t * 6) * 0.04); }
      if (w.rush && Math.random() < dt * 30) this.app.fx.spawn((Math.random() - 0.5) * 15, w.floor + Math.random() * 8.5, w.z, 0, 0, 30, w.pal[0], 0.5, 0.5, 0, 0);
      if (w.z >= -0.2) this.judge(w);
    } else if (w.state === 'pass') {
      w.z += w.v * 1.4 * dt; w.sheet.position.z = w.z;
      if (w.z > 15) { this.removeWall(); }
    } else {
      w.t += dt; const n = w.cells.length;
      for (let i = 0; i < n; i++) {
        w.vel[i * 3 + 1] -= 22 * dt; for (let a = 0; a < 3; a++) w.pos[i * 3 + a] += w.vel[i * 3 + a] * dt;
        if (w.pos[i * 3 + 1] < 0.2 && w.vel[i * 3 + 1] < 0) { w.vel[i * 3 + 1] *= -0.4; w.pos[i * 3 + 1] = 0.2; }
        dummy.position.set(w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]); dummy.rotation.set(w.rot[i * 3] * w.t, w.rot[i * 3 + 1] * w.t, 0); dummy.scale.setScalar(Math.max(0.01, 1 - w.t / 1.5)); dummy.updateMatrix(); w.mesh.setMatrixAt(i, dummy.matrix);
      }
      w.mesh.instanceMatrix.needsUpdate = true;
      if (w.t > 1.5) this.removeWall();
    }
  }
  removeWall() { const w = this.wall; if (!w) return; w.mesh.removeFromParent(); w.sheet.removeFromParent(); w.ghost.removeFromParent(); w.mat.dispose(); w.sheet.material.dispose(); w.dim.material.dispose(); w.dim.geometry.dispose(); w.ghost.material.dispose(); w.mesh.dispose(); for (const gm of w.gems) gm.m.removeFromParent(); this.wall = null; }

  lookTarget() { const w = this.wall; return w && w.state === 'approach' ? { x: 0, y: 1 } : null; }
  botIntent(i, p, bot, t, playing) {
    const w = this.wall; const h = w && p && w.holes[p.slot];
    if (!playing || !h || w.state !== 'approach') return { followPointer: false };
    return { x: h.cx, crouch: h.pose.crouch || 0, arms: h.pose.arms, followPointer: false };
  }
  dispose() { this.removeWall(); }
}
