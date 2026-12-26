// Juice, comic-book style: ink-outlined sparks, starburst impacts, shock rings,
// hand swooshes, lettering that pops out of the action, speed lines, confetti
// and screen shake. Impacts are animated "on twos" so they snap like drawings.
import * as THREE from 'three';
import { INK } from './toon.js';

const MAXC = 420, MAXR = 24, MAXB = 16;
const col = new THREE.Color();

// A pool of round particles. Glow ones add light; solid ones are flat dots with an ink edge.
class Dots {
  constructor(scene, max, solid) {
    this.max = max; this.cursor = 0;
    this.pos = new Float32Array(max * 3); this.colr = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.size0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.colr, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC=color; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: solid
        ? `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5*vA) discard; vec3 c=mix(vC, vec3(0.08,0.05,0.16), step(0.33*vA, d)); c=mix(c, vec3(1.0), step(d, 0.12*vA)); gl_FragColor=vec4(c,1.0); }`
        : `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard; float a=smoothstep(0.5,0.0,d); a=a*a+smoothstep(0.16,0.0,d)*0.8; gl_FragColor=vec4(vC*a*vA,1.0); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = solid ? 9 : 10; scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, color, size, life, grav = 0, drag = 1.5) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    col.set(color); this.colr[i * 3] = col.r; this.colr[i * 3 + 1] = col.g; this.colr[i * 3 + 2] = col.b;
    this.size0[i] = size; this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.maxLife[i]), d = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = Math.min(1, k * 2.2); this.size[i] = this.size0[i] * (0.4 + 0.6 * k);
    }
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

const SHOCK_VS = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHOCK_FS = `uniform vec3 uC; uniform float uK, uSeed, uR; varying vec2 vP;
  void main(){ float r = length(vP), a = atan(vP.y, vP.x), px = fwidth(r) + 0.0005;
    float s = sin(a + uSeed * 2.0) * 0.75 + sin(a * 2.0 - uSeed * 2.3) * 0.25;  // thick on one side, thin on the other, like one turn of a brush
    float w = (0.155 * (1.0 - uK * 0.75) * (0.62 + 0.42 * s) - 0.075 * uK) / max(0.6, uR * 0.62), d = abs(r - 0.96) - w * 0.5, ink = 0.030 / max(0.5, uR); if (w < 0.004) discard;
    float body = smoothstep(px, 0.0, d), line = smoothstep(px, 0.0, d - ink * smoothstep(0.0, 0.03, w)); if (line < 0.01) discard;
    vec3 c = mix(vec3(0.0104, 0.0049, 0.0273), mix(uC, vec3(1.0), 0.65 * step(r, 0.955)), body); gl_FragColor = vec4(c, line);
    #include <colorspace_fragment>
  }`;

// A comic burst: long and short spikes round a hot middle. The middle opens at once, so it frames what was hit
// instead of covering it, and the rest breaks into separate spikes and is gone.
const POP_FS = `uniform vec3 uC; uniform float uN, uSeed, uHole, uCore, uIn; varying vec2 vP; float h1(float n){ return fract(sin(n * 91.7 + uSeed) * 4375.5); }
  float edge(float a, float gap){ float D = 3.14159265 / uN, c = a / (2.0 * D), i = floor(c), t = abs(fract(c) - 0.5) * 2.0 * D, L = 0.92 - 0.34 * h1(i), V = 0.50 - gap; return L * V * sin(D) / max(1e-4, V * sin(D - t) + L * sin(t)); }
  void main(){ float r = length(vP), a = atan(vP.y, vP.x) + 3.14159265, R = edge(a, uHole * 0.42), w = fwidth(r) * 1.2; float hole = uHole * 0.62; float d = r - R, dh = hole - r;
    float o = 1.0 - smoothstep(-w, w, max(d - uIn, dh - uIn * step(0.01, uHole))); if (o < 0.01) discard; float body = 1.0 - smoothstep(-w, w, max(d, dh)); float core = (1.0 - smoothstep(-w, w, r - R * 0.60)) * uCore;
    gl_FragColor = vec4(mix(vec3(0.0104, 0.0049, 0.0273), mix(uC, vec3(1.0), core), body), o);
    #include <colorspace_fragment>
  }`;


// A brush stroke that follows a fast hand.
class Swoosh {
  constructor(scene, color) {
    this.n = 12; this.h = []; for (let i = 0; i < this.n; i++) this.h.push({ x: 0, y: 0 });
    this.pos = new Float32Array(this.n * 6 * 3); const c = new Float32Array(this.n * 6 * 3), idx = [];
    const cols = [new THREE.Color(INK), new THREE.Color(color), new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.8)];
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 6; k++) cols[k >> 1].toArray(c, (i * 6 + k) * 3);
    for (let s = 0; s < 3; s++) for (let i = 0; i < this.n - 1; i++) { const a = i * 6 + s * 2, b = a + 6; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
    this.w = 0; this.fresh = true; this.seen = 0;
  }
  push(x, y, speed, S, dt) {
    const h = this.h, n = this.n; if (this.fresh) { for (const p of h) { p.x = x; p.y = y; } this.fresh = false; this.lx = x; this.ly = y; this.acc = 0; }
    // record the path at a fixed rate so the stroke is the same length at any frame rate
    this.acc += Math.min(dt, 0.1); const steps = Math.min(n, Math.floor(this.acc * 72)); this.acc -= steps / 72;
    for (let k = 1; k <= steps; k++) { for (let i = n - 1; i > 0; i--) { h[i].x = h[i - 1].x; h[i].y = h[i - 1].y; } const u = k / steps; h[0].x = this.lx + (x - this.lx) * u; h[0].y = this.ly + (y - this.ly) * u; }
    if (steps) { this.lx = x; this.ly = y; }
    const want = THREE.MathUtils.clamp((speed - 6.5 * S) / (6 * S), 0, 1); this.w += (want - this.w) * Math.min(1, dt * (want > this.w ? 30 : 11));
    this.mesh.visible = this.w > 0.22; if (!this.mesh.visible) return;
    const pos = this.pos, W = 0.13 * S * this.w, z = -0.30, f = (13 - z) / 13; // behind the hand and the body
    for (let i = 0; i < n; i++) {
      const a = h[Math.max(0, i - 1)], b = h[Math.min(n - 1, i + 1)]; let tx = b.x - a.x, ty = b.y - a.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      const u = i / (n - 1), w = W * Math.pow(1 - u, 1.25) * Math.min(1, u * 5 + 0.45), nx = -ty, ny = tx, j = i * 18, ink = Math.min(0.03, w * 0.5);
      const hx = i ? h[i].x : x, hy = i ? h[i].y : y;
      const put = (k, off, zz) => { pos[j + k * 3] = (hx + nx * off) * f; pos[j + k * 3 + 1] = (hy + ny * off) * f; pos[j + k * 3 + 2] = zz; };
      put(0, -w - ink, z); put(1, w + ink, z); put(2, -w, z + 0.01); put(3, w, z + 0.01); put(4, -w * 0.3, z + 0.02); put(5, w * 0.45, z + 0.02);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

export class FX {
  constructor(scene, camera, popupLayer) {
    this.scene = scene; this.camera = camera; this.layer = popupLayer; this.shakeAmt = 0; this.stopT = 0; this.flashAmt = 0; this.clock = 0;
    this.cam = null; this.impactAmt = 0; this.lastImpact = -9; this.sndX = 0; this.sndN = 0;
    this.glow = new Dots(scene, 1800, false); this.solid = new Dots(scene, 1400, true);
    const self = this; this.pmat = { uniforms: { uScale: { set value(v) { self.glow.mat.uniforms.uScale.value = v; self.solid.mat.uniforms.uScale.value = v; }, get value() { return self.glow.mat.uniforms.uScale.value; } } } };
    this.zoomEl = document.getElementById('zoom');

    // --- confetti
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.28), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MAXC);
    this.conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.conf.frustumCulled = false; this.conf.count = 0;
    this.cData = []; this.dummy = new THREE.Object3D(); scene.add(this.conf);

    // --- shock rings: a brushed band that thins and breaks into strokes as it spreads
    this.rings = []; const rq = new THREE.PlaneGeometry(2.3, 2.3);
    for (let i = 0; i < MAXR; i++) {
      const m = new THREE.Mesh(rq, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uK: { value: 0 }, uSeed: { value: i * 1.7 }, uR: { value: 1 } }, vertexShader: SHOCK_VS, fragmentShader: SHOCK_FS }));
      m.visible = false; m.renderOrder = 2; m.userData = { t: 0, dur: 1, r0: 0, r1: 1 }; scene.add(m); this.rings.push(m);
    }
    this.ringI = 0;

    // --- starburst impacts
    this.bursts = []; const bq = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < MAXB; i++) {
      const m = new THREE.Mesh(bq, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color() }, uN: { value: 11 }, uSeed: { value: 0 }, uHole: { value: 0 }, uCore: { value: 1 }, uIn: { value: 0.05 } }, vertexShader: SHOCK_VS, fragmentShader: POP_FS }));
      m.visible = false; m.userData = { t: 0, size: 1 }; m.renderOrder = 3; scene.add(m); this.bursts.push(m);
    }
    this.burstI = 0; this.heads = [];
    this.swooshes = new Map();
  }

  spawn(x, y, z, vx, vy, vz, color, size, life, grav = 0, drag = 1.5) { this.glow.spawn(x, y, z, vx, vy, vz, color, size, life, grav, drag); }
  // A spray of sparks. Most are flat inked dots, a few glow.
  burst(p, o = {}) {
    this.mark(p.x);
    const n = o.count ?? 24, sp = o.speed ?? 6, colors = o.colors || [o.color ?? 0xffffff], solid = o.solid ?? 0.6;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * (o.flat ? 0.3 : 2), s = sp * (0.35 + Math.random() * 0.65), isSolid = Math.random() < solid;
      (isSolid ? this.solid : this.glow).spawn(p.x, p.y, (p.z ?? 0) + (isSolid ? 0.2 : 0), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? 0), e * s * 0.5,
        colors[k % colors.length], (o.size ?? 0.22) * (0.5 + Math.random()) * (isSolid ? 1.25 : 1), (o.life ?? 0.7) * (0.6 + Math.random() * 0.6), o.gravity ?? 4, o.drag ?? 2.2);
    }
  }
  trail(p, color, size = 0.18) {
    this.glow.spawn(p.x + (Math.random() - 0.5) * 0.15, p.y + (Math.random() - 0.5) * 0.15, (p.z ?? 0) + 0.3, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0, color, size, 0.45, -0.5, 1);
  }
  ring(p, color, r1 = 2, dur = 0.5, r0 = 0.2) {
    const m = this.rings[this.ringI]; this.ringI = (this.ringI + 1) % MAXR; this.mark(p.x);
    const z = Math.min(p.z ?? 0, -0.6), f = (13 - z) / 13; m.position.set(p.x * f, p.y * f, z); // spreads out behind the players, never across a face
    m.material.uniforms.uC.value.set(color); m.material.uniforms.uSeed.value = Math.random() * 40; m.visible = true; m.userData.t = 0; m.userData.dur = dur; m.userData.r0 = r0; m.userData.r1 = r1;
  }
  // The classic comic impact: a jagged starburst that snaps in and out.
  pow(p, color = 0xffd23f, size = 1) {
    const g = this.bursts[this.burstI]; this.burstI = (this.burstI + 1) % MAXB; this.mark(p.x); const z = Math.min(p.z ?? 0, -0.6), k = (13 - z) / 13, u = g.material.uniforms; // behind the players, under the same spot on screen
    g.position.set(p.x * k, p.y * k, z); g.rotation.z = Math.random() * 6.28; g.userData.t = 0; g.userData.size = Math.min(size, 1.35) * 1.3; u.uC.value.set(color); u.uSeed.value = Math.random() * 60; u.uN.value = 9 + Math.floor(Math.random() * 4); u.uHole.value = 0; u.uCore.value = 1; g.visible = true; g.scale.setScalar(size * 0.6); u.uIn.value = 0.045 / Math.max(0.4, g.userData.size);
  }
  // Brush-stroke trail for one hand. Call every frame with the hand position.
  swoosh(id, p, color, speed, S, dt) {
    let s = this.swooshes.get(id); if (!s) { s = new Swoosh(this.scene, color); this.swooshes.set(id, s); }
    s.seen = this.clock; s.push(p.x, p.y, speed, S, dt);
  }
  dropSwoosh(id) { const s = this.swooshes.get(id); if (s) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); this.swooshes.delete(id); } }
  confetti(p, count = 60, colors = [0xff4d6d, 0x19c9c0, 0xffc21a, 0x9a5bff, 0xffffff], spread = 7) {
    for (let k = 0; k < count; k++) {
      if (this.cData.length >= MAXC) this.cData.shift();
      const a = Math.random() * Math.PI * 2, s = spread * (0.3 + Math.random() * 0.7);
      this.cData.push({ x: p.x, y: p.y, z: (p.z ?? 0) + Math.random(), vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s + 3, vz: (Math.random() - 0.5) * 3,
        rx: Math.random() * 6, ry: Math.random() * 6, sx: (Math.random() - 0.5) * 14, sy: (Math.random() - 0.5) * 14, life: 2.6 + Math.random() * 1.5, c: colors[k % colors.length] });
    }
  }
  rain(dt, w = 8) { // gentle confetti from the top of the screen
    this.rainAcc = (this.rainAcc || 0) + dt * 30;
    while (this.rainAcc > 1) { this.rainAcc--; this.confetti({ x: (Math.random() - 0.5) * 2 * w, y: 5.5, z: 0 }, 1, undefined, 1.5); }
  }
  // A rocket that bursts into a ring of sparks, for the results screen.
  firework(x, y, color) {
    const p = { x, y, z: -2 }; this.pow(p, color, 1.5); this.ring(p, color, 3.2, 0.7, 0.4);
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, s = 6 + (k % 2) * 2.5; this.solid.spawn(x, y, -2, Math.cos(a) * s, Math.sin(a) * s, 0, k % 3 ? color : 0xffffff, 0.32, 1.1, 3.5, 1.6); }
    for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 4; this.glow.spawn(x, y, -2, Math.cos(a) * s, Math.sin(a) * s, 0, color, 0.3, 0.9, 3, 1.6); }
  }
  // Remember where on the stage things are happening this frame, so the sounds made in
  // the same frame can come from that side of the room (see AudioEngine.endFrame).
  mark(x) { this.sndX += x; this.sndN++; }
  takeMark() { const x = this.sndN ? this.sndX / this.sndN : null; this.sndX = 0; this.sndN = 0; return x; }
  // big shakes also shove the camera toward the stage
  shake(a) { this.shakeAmt = Math.min(1.2, this.shakeAmt + a); if (a >= 0.18) this.cam?.punch(a * 0.55); }
  hitstop(sec = 0.07) { this.stopT = Math.max(this.stopT, sec); this.cam?.punch(sec * 3); if (sec >= 0.1) this.impact(); }
  // An anime impact frame: for a blink, the whole picture drops to ink and paper.
  // Kept rare so it stays special (and is never a flicker).
  impact() { if (this.clock - this.lastImpact < 1.5) return; this.lastImpact = this.clock; this.impactAmt = 1; }
  // a low puff of dust where feet land
  dust(p, S = 1, color = 0xfff6dc) {
    for (let k = 0; k < 9; k++) { const sg = k % 2 ? 1 : -1, sp = (1.2 + Math.random() * 2.2) * S; this.solid.spawn(p.x + sg * 0.1 * S, p.y + 0.06, (p.z ?? 0) + 0.3, sg * sp, 0.5 + Math.random() * 1.1, 0, color, (0.2 + Math.random() * 0.16) * S, 0.36 + Math.random() * 0.2, -0.6, 3.2); }
  }
  flash(a = 0.18) { this.flashAmt = Math.max(this.flashAmt, Math.min(0.25, a)); }
  speedLines() { const z = this.zoomEl; if (!z) return; z.classList.remove('go'); void z.offsetWidth; z.classList.add('go'); }

  popup(p, text, color = '#fff', cls = '') {
    const v = new THREE.Vector3(p.x, p.y, p.z ?? 0).project(this.camera);
    const el = document.createElement('div');
    el.className = 'popup ' + cls; el.textContent = text; el.style.color = color; el.style.setProperty('--r', ((Math.random() - 0.5) * 16).toFixed(1) + 'deg');
    el.style.left = ((v.x * 0.5 + 0.5) * 100) + '%'; el.style.top = ((-v.y * 0.5 + 0.5) * 100) + '%';
    this.layer.appendChild(el); setTimeout(() => el.remove(), 1100); return el;
  }
  // Lettering on a starburst: POW! ZAP! CRASH!
  word(p, text, color = '#ffd23f', burst = '#fff') {
    // never on a face: slide it up and outward past any head it would cover
    p = { x: p.x, y: p.y, z: p.z }; for (const h of this.heads) { const R = h.r + 0.95, dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy); if (d < R) { const ux = d > 0.05 ? dx / d : 0, a = Math.atan2(Math.max(0.35, d > 0.05 ? dy / d : 1), ux || 0.4); p.x = h.x + Math.cos(a) * R; p.y = h.y + Math.sin(a) * R; } }
    const el = this.popup({ x: THREE.MathUtils.clamp(p.x, -6.6, 6.6), y: THREE.MathUtils.clamp(p.y, -3, 3.2), z: p.z }, text, color, 'word'); el.style.setProperty('--bc', burst); return el; }

  update(dt) {
    this.clock += dt; this.stopT = Math.max(0, this.stopT - dt); this.flashAmt = Math.max(0, this.flashAmt - dt * 1.6); this.impactAmt = Math.max(0, this.impactAmt - dt * 11);
    this.glow.update(dt); this.solid.update(dt);
    let n = 0;
    for (let i = this.cData.length - 1; i >= 0; i--) {
      const c = this.cData[i]; c.life -= dt; if (c.life <= 0) { this.cData.splice(i, 1); continue; }
      c.vx *= Math.exp(-1.6 * dt); c.vy = c.vy * Math.exp(-1.6 * dt) - 5 * dt; c.x += c.vx * dt + Math.sin(c.life * 5 + c.rx) * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.rx += c.sx * dt; c.ry += c.sy * dt;
    }
    for (const c of this.cData) {
      this.dummy.position.set(c.x, c.y, c.z); this.dummy.rotation.set(c.rx, c.ry, 0); this.dummy.scale.setScalar(Math.min(1, c.life * 2));
      this.dummy.updateMatrix(); this.conf.setMatrixAt(n, this.dummy.matrix); this.conf.setColorAt(n, col.set(c.c)); n++;
    }
    this.conf.count = n; this.conf.instanceMatrix.needsUpdate = true; if (this.conf.instanceColor) this.conf.instanceColor.needsUpdate = true;

    for (const m of this.rings) {
      if (!m.visible) continue; const u = m.userData; u.t += dt; const k = Math.floor(u.t / u.dur * 7) / 7; // on twos
      if (u.t >= u.dur) { m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 3); m.scale.setScalar(u.r0 + (u.r1 - u.r0) * e); m.material.uniforms.uK.value = k; m.material.uniforms.uR.value = m.scale.x;
    }
    for (const g of this.bursts) {
      if (!g.visible) continue; const u = g.userData; u.t += dt; const f = Math.floor(u.t * 14);
      if (f > 4) { g.visible = false; continue; }
      const v = g.material.uniforms; g.scale.setScalar(u.size * [0.62, 1.05, 1.22, 1.32, 1.38][f]); v.uHole.value = [0, 0.18, 0.62, 0.86, 1.0][f]; v.uCore.value = f < 2 ? 1 : 0;
    }
    for (const [id, s] of this.swooshes) if (this.clock - s.seen > 0.2) { s.mesh.visible = false; s.fresh = true; s.w = 0; }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.5);
  }
  clear() { this.glow.clear(); this.solid.clear(); this.cData.length = 0; for (const m of this.rings) m.visible = false; for (const g of this.bursts) g.visible = false; }
}
