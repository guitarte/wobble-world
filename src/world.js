// The painted sets. Each world was modelled and lit in tools/art/worlds.py and painted from the
// very spot the game's camera stands. Here the painting is thrown back, like a slide projector,
// onto a real floor and a far wall (plus a nearer curtain for the pieces beside the stage), so
// feet stay planted and the layers slide past each other when the camera swings.
import * as THREE from 'three';
import { LOOK } from './look.js';

const URLS = import.meta.glob('./assets/worlds/*.webp', { eager: true, query: '?url', import: 'default' });
const urlOf = (n) => globalThis.__WW_ART?.[n] || URLS[`./assets/worlds/${n}.webp`];
export const FL = -3.7, EYE = 13, TX = Math.tan(46 * Math.PI / 180), TY = Math.tan(29 * Math.PI / 180); // what the paintings were made with
const handheld = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const WIDEST = handheld ? 2048 : 4096;

// ---- pictures, decoded off the main thread and shared
const pics = new Map();
async function load(n, mips) {
  const url = urlOf(n); if (!url) return null;
  let img, w = 0;
  try {
    const blob = url.startsWith('data:') ? new Blob([Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0))], { type: 'image/webp' }) : await (await fetch(url)).blob(), o = { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' };
    img = await createImageBitmap(blob, o); w = img.width;
    if (w > WIDEST) { const s = await createImageBitmap(img, { ...o, resizeWidth: WIDEST, resizeHeight: Math.round(img.height * WIDEST / w), resizeQuality: 'high' }); img.close(); img = s; }
  } catch (e) { img = new Image(); img.src = url; await img.decode(); }
  const t = new THREE.Texture(img); t.flipY = false; t.premultiplyAlpha = !(typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t;
}
export function picture(n, mips = true) { if (!pics.has(n)) pics.set(n, load(n, mips).catch(() => null)); return pics.get(n); }
export function forget(n) { const p = pics.get(n); if (!p) return; pics.delete(n); p.then(t => { t?.dispose(); t?.image?.close?.(); }); }
export function fetchAhead(n) { const u = urlOf(n); if (u && !u.startsWith('data:')) fetch(u, { priority: 'low' }).catch(() => {}); } // into the browser's cache only

const DARK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); DARK.needsUpdate = true;
const TO_LIN = `vec3 lin(vec3 c){ return mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(0.04045, c)); }`;
const SET_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// opaque-list blending: painted layers are laid down back to front before anything solid is drawn
export const UNDER = { transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: false };
export const SKY = -100, FAR = -90, BEHIND = -80, MID = -70;

export class PaintedSet {
  constructor(name, o = {}) {
    this.name = name; this.group = new THREE.Group(); this.mats = []; this.ready = false; this.pulse = { value: 0 }; this.fade = { value: 0 }; this.sway = { value: o.sway ?? 1 }; this.accent = { value: new THREE.Color(1, 1, 1) }; this.accentAmt = { value: o.accent ?? 0 }; this.guide0 = { value: DARK }; this.sunk = { value: 0 };
    const wall = o.wall ?? -30, W = 90;
    // floor running into a wall, in one sheet
    const far = new THREE.BufferGeometry(); far.setAttribute('position', new THREE.Float32BufferAttribute([-W, FL, 12.5, W, FL, 12.5, W, FL, wall, -W, FL, wall, W, 70, wall, -W, 70, wall], 3)); far.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]);
    this.add(0, far, FAR, o);
    (o.layers ?? [-9]).forEach((z, i) => { const g = new THREE.PlaneGeometry(W * 1.4, 90); g.translate(0, 0, z); this.add(i + 1, g, MID + i, o); });
  }
  add(k, geo, order, o) {
    const m = new THREE.ShaderMaterial({ ...UNDER, side: THREE.DoubleSide, fog: false,
      uniforms: { tA: { value: DARK }, tG: { value: DARK }, uTime: LOOK.uTime, uWind: LOOK.uWind, uSway: this.sway, uPulse: this.pulse, uFade: this.fade, uAcc: this.accent, uAccA: this.accentAmt, uTint: { value: new THREE.Color(1, 1, 1) }, uSunk: this.sunk }, defines: k === 0 && o.caustics ? { CAUSTICS: 1 } : {},
      vertexShader: SET_VS,
      fragmentShader: `uniform sampler2D tA, tG; uniform float uTime, uWind, uSway, uPulse, uFade, uAccA, uSunk; uniform vec3 uTint, uAcc; varying vec3 vP; ${TO_LIN}
        #define FLOOR (${FL.toFixed(2)})
        void main(){
          float d = ${EYE.toFixed(1)} - vP.z; vec2 q = vP.xy / (d * vec2(${TX.toFixed(6)}, ${TY.toFixed(6)})); vec2 uv = vec2(0.5 + 0.5 * q.x, 0.5 - 0.5 * q.y);
          vec3 g = texture2D(tG, uv).rgb; vec2 at = uv;
          // leaves lean on slow gusts that travel across the picture, with a quicker flutter on top
          float fall = min(g.r, g.g) * (1.0 - g.b), leaf = g.g * (1.0 - g.b) * (1.0 - g.r);
          vec2 s = vec2(sin(uTime * 1.1 + uv.x * 9.0 + uv.y * 5.0) * 0.0011 + sin(uTime * 3.1 + uv.x * 61.0 + uv.y * 47.0) * 0.00042, cos(uTime * 1.4 + uv.x * 13.0) * 0.0005 + sin(uTime * 3.7 + uv.x * 53.0 - uv.y * 71.0) * 0.00042);
          at += s * leaf * uWind * uSway;
          // water: the reflection wobbles in thin level bands
          float wet = g.r * (1.0 - g.b) * (1.0 - g.g); at.x += sin(uv.y * 900.0 + uTime * 1.6) * sin(uv.y * 340.0 - uTime * 0.9) * 0.0022 * wet;
          vec4 c = texture2D(tA, at); c.rgb /= max(c.a, 0.004); 
          if (wet > 0.3) { vec2 w = vec2(uv.x * 90.0, uv.y * 900.0); float k = sin(w.x + sin(w.y * 0.31 + uTime * 0.7) * 2.0 + uTime * 0.5) * sin(w.y + sin(w.x * 0.7 - uTime * 0.8)); c.rgb = mix(c.rgb, vec3(1.0), smoothstep(0.86, 0.93, k) * 0.75 * wet); }
          if (fall > 0.72) { // (halves of leaf and water mixed at an edge are not a waterfall)
            float x = uv.x * 700.0; float k = sin(x + sin(uv.y * 30.0 - uTime * 5.0) * 0.7) + 0.8 * sin(x * 2.3 + 1.0 + sin(uv.y * 47.0 - uTime * 7.0)); c.rgb = mix(vec3(0.62, 0.86, 1.0), vec3(1.0), smoothstep(-0.25, 0.35, k)); c.rgb = mix(c.rgb, vec3(1.0), smoothstep(0.6, 0.9, sin(uv.y * 160.0 - uTime * 11.0 + sin(x) * 2.0)) * 0.35); }
          vec3 col = lin(clamp(c.rgb, 0.0, 1.0)) * uTint;
          col = mix(col, uAcc * dot(col, vec3(0.5, 0.4, 0.3)) * 1.7, g.b * uAccA * (1.0 - g.r)); col *= 1.0 + g.b * uPulse;
          #ifdef CAUSTICS
          // sunlight broken up by the surface, dancing over the sand
          { vec2 q = vP.xz * 0.42; float T = uTime * 0.34; float w = 1.0; for (int i = 0; i < 2; i++) { vec2 r = q * (1.0 + float(i) * 0.55) + vec2(T * 0.6, -T * 0.4) * (float(i) * 2.0 - 1.0); r += 0.55 * sin(r.yx * 1.7 + T * 2.0 + float(i) * 2.0) + 0.22 * sin(r.yx * 4.1 - T * 2.6); vec2 f = abs(fract(r) - 0.5); w = min(w, length(vec2(sin(r.x * 3.1416), sin(r.y * 3.1416))) * 0.8 + 0.2 * (f.x + f.y)); }
            float fl = step(vP.y, FLOOR + 0.02) * smoothstep(-26.0, -8.0, vP.z) * (1.0 - max(g.g, g.r)); float fw = fwidth(w) + 0.015; col += col * vec3(0.55, 0.62, 0.50) * smoothstep(0.20 + fw, 0.16 - fw, w) * fl + col * 0.16 * smoothstep(0.52, 0.2, w) * fl; }
          #endif
          float a = c.a * uFade * mix(1.0, smoothstep(0.0, 0.10, uv.y), uSunk); // climbing out of the top of the picture finds open sky, not its mirror image
          gl_FragColor = vec4(col * a, a);
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = order; mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noInk = true; this.group.add(mesh); this.mats.push({ k, m, mesh });
  }
  async load() {
    if (this.loading) return this.loading;
    return (this.loading = Promise.all(this.mats.map(async (L) => {
      const n = `${this.name}-${L.k}`, [a, g] = await Promise.all([picture(n), picture(n + '-guide', false)]);
      if (a) { L.m.uniforms.tA.value = a; L.mesh.visible = true; } if (g) { L.m.uniforms.tG.value = g; if (L.k === 0) this.guide0.value = g; }
    })).then(() => { this.ready = true; }));
  }
  unload() { if (!this.ready) return; this.ready = false; this.loading = null; this.fade.value = 0; for (const L of this.mats) { L.mesh.visible = false; L.m.uniforms.tA.value = DARK; L.m.uniforms.tG.value = DARK; this.guide0.value = DARK; forget(`${this.name}-${L.k}`); forget(`${this.name}-${L.k}-guide`); } }
  update(dt) { if (this.ready && this.fade.value < 1) this.fade.value = Math.min(1, this.fade.value + dt * 5); }
}

// ---- sky: a clean three-stop wash, a sun with a soft glow, and pin-sharp stars
export function makeSky() {
  const C = () => ({ value: new THREE.Color() });
  const u = { uTop: C(), uMid: C(), uBot: C(), uGround: C(), uSunC: C(), uSunD: { value: new THREE.Vector3(0, 0.3, -1).normalize() }, uSun: { value: new THREE.Vector4(0, 0, 0, 0) }, uBand: { value: new THREE.Vector2(0.06, 0.5) }, uStars: { value: 0 }, uNeb: { value: 0 }, uNebA: C(), uNebB: C(), uRays: { value: 0 }, uTime: LOOK.uTime };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uBot, uGround, uSunC, uSunD; uniform vec4 uSun; uniform vec2 uBand; uniform float uStars, uTime, uNeb, uRays; uniform vec3 uNebA, uNebB;
      float n2(vec2 p); float fb(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; } return s; }
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float stars(vec2 p, float cell, float dens, float t){ vec2 g = p * cell, id = floor(g), f = fract(g) - 0.5; float r = h(id); vec2 o = vec2(h(id + 3.1), h(id + 7.7)) * 0.6 - 0.3; float sz = 0.03 + 0.09 * pow(h(id + 1.3), 6.0); vec2 q = f - o; float dd = length(q);
        float tw = 0.65 + 0.35 * sin(t * (1.0 + r * 3.0) + r * 60.0); float core = smoothstep(sz, sz * 0.35, dd), ray = sz > 0.07 ? smoothstep(0.012, 0.0, min(abs(q.x), abs(q.y))) * smoothstep(0.32, 0.0, dd) : 0.0; return step(1.0 - dens, r) * max(core, ray * 0.7) * tw; }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uBot, uMid, smoothstep(-0.02, uBand.x + 0.12, y)); c = mix(c, uTop, smoothstep(uBand.x, uBand.y, y)); c = mix(c, uGround, smoothstep(0.0, -0.10, y));
        float sd = acos(clamp(dot(d, uSunD), -1.0, 1.0)); if (uSun.x > 0.0) { c = mix(c, uSunC, uSun.z * exp(-sd * sd / (uSun.y * uSun.y))); c = mix(c, mix(uSunC, vec3(1.0), 0.6) * 1.05, smoothstep(uSun.x + 0.0016, uSun.x - 0.0016, sd)); }
        if (uNeb > 0.0) { vec2 p = vec2(atan(d.x, -d.z) * 1.6, d.y * 2.2); vec2 q = vec2(fb(p + 1.7), fb(p + 5.2)); float v = fb(p * 1.3 + q * 2.2 + uTime * 0.004); float band = exp(-pow((d.y - 0.42 - d.x * 0.35) * 2.6, 2.0)); float k = smoothstep(0.42, 0.80, v) * (0.35 + band); vec3 nc = mix(uNebA, uNebB, smoothstep(0.35, 0.7, q.x)); c += nc * k * uNeb + mix(nc, vec3(1.0), 0.5) * smoothstep(0.66, 0.74, v) * band * uNeb * 0.35; }
        if (uRays > 0.0) { float a = d.x / max(0.12, 1.15 - d.y); float r = sin(a * 9.0 + uTime * 0.13) + sin(a * 17.0 - uTime * 0.21) * 0.7 + sin(a * 31.0 + uTime * 0.33) * 0.4; c += vec3(0.55, 0.95, 1.0) * smoothstep(0.4, 1.9, r) * smoothstep(-0.02, 0.45, y) * uRays; c += vec3(0.7, 1.0, 1.0) * smoothstep(0.30, 0.62, y) * uRays * 0.9; }
        if (uStars > 0.0) { vec2 p = vec2(atan(d.x, -d.z), asin(d.y)); float s = stars(p, 16.0, 0.32, uTime) + stars(p + 5.3, 34.0, 0.30, uTime) * 0.8 + stars(p + 9.7, 60.0, 0.22, uTime) * 0.5; c += vec3(0.92, 0.95, 1.0) * s * uStars * smoothstep(-0.02, 0.18, y); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (h(gl_FragCoord.xy * 0.37) - 0.5) / 255.0;
      }` }));
  m.renderOrder = SKY; m.frustumCulled = false; return { mesh: m, u };
}

// ---- drifting cumulus, coloured to suit the hour. spec: list of [cell 0..7, x angle, y angle, width angle, flip?, drift]
const CLOUDS = 40;
export class Clouds {
  constructor() {
    this.n = 0; const u = this.u = { tC: { value: DARK }, uLit: { value: new THREE.Color(1, 1, 1) }, uMidC: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uA: { value: 1 }, uDrop: { value: 0 } };
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 0.5); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4); this.at = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCell', this.cell); g.setAttribute('aAt', this.at); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...UNDER, uniforms: u, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aCell, aAt; uniform float uDrop; varying vec2 vU, vL; varying float vH; void main(){ vL = uv; vec2 q = vec2(aCell.z > 0.0 ? uv.x : 1.0 - uv.x, 1.0 - uv.y); vU = vec2((aCell.x + q.x) / 2.0, (aCell.y + q.y) / 4.0); vH = aCell.w; float a = aAt.x; vec3 r = vec3(cos(a), 0.0, sin(a)), f = vec3(sin(a), 0.0, -cos(a)); vec3 p = f * 360.0 + r * position.x * aAt.z * 360.0 + vec3(0.0, 1.0, 0.0) * (aAt.y - uDrop + ceil((uDrop - aAt.y - 0.35) / 1.6) * step(0.001, uDrop) * 1.6 * step(aAt.y - uDrop, -0.35) + (position.y + 0.16) * aAt.z) * 360.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform sampler2D tC; uniform vec3 uLit, uMidC, uDark, uHaze; uniform float uA; varying vec2 vU, vL; varying float vH;
        void main(){ vec4 c = texture2D(tC, vU); float a = c.a; vec2 k = c.rg / max(a, 0.004); vec3 col = k.x < 0.5 ? mix(uDark, uMidC, k.x * 2.0) : mix(uMidC, uLit, k.x * 2.0 - 1.0); col = mix(col, uLit, k.y * 0.6); col = mix(col, uHaze, vH); a *= uA; gl_FragColor = vec4(col * a, a);
          #include <colorspace_fragment>
        }` }));
    this.mesh.renderOrder = SKY + 2; this.mesh.frustumCulled = false; this.items = []; this.lift = 0;
    picture('clouds').then(t => { if (t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; u.tC.value = t; } });
  }
  set(spec, col) {
    this.items = (spec || []).slice(0, CLOUDS).sort((a, b) => a[3] - b[3]); this.mesh.visible = this.items.length > 0; this.mesh.geometry.instanceCount = this.items.length;
    this.items.forEach(([c, x, y, w, f = 1, v = 1, hz = 0], i) => { this.cell.setXYZW(i, c % 2, Math.floor(c / 2), f, hz); this.at.setXYZW(i, x, y, w, v); }); this.cell.needsUpdate = this.at.needsUpdate = true;
    if (col) { this.u.uLit.value.set(col[0]); this.u.uMidC.value.set(col[1]); this.u.uDark.value.set(col[2]); this.u.uHaze.value.set(col[3] ?? col[1]); this.u.uA.value = col[4] ?? 1; }
  }
  update(dt) { if (!this.items.length) return; const a = this.at.array; for (let i = 0; i < this.items.length; i++) { a[i * 4] += dt * 0.0022 * a[i * 4 + 3]; if (a[i * 4] > 1.25) a[i * 4] = -1.25; } this.at.needsUpdate = true; }
}

// ---- small living things, all instanced
const hash = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const flat = (o) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, ...o });
// Tufts of grass and flowers that really stand on the floor and lean in the wind.
export function sprouts(o) {
  const { n, place, cols, tall = 0.42, flowers = null, seed = 1 } = o; const blades = 6, V = [], K = [], I = [];
  for (let b = 0; b < blades; b++) { const a = b / blades * Math.PI * 2 + 0.4, r = 0.05 + hash(b, 9) * 0.06, h = 0.65 + hash(b, 3) * 0.45, lx = Math.cos(a) * 0.32, lz = Math.sin(a) * 0.2, w = 0.032, x = Math.cos(a) * r, z = Math.sin(a) * r, i = V.length / 3; V.push(x - w, 0, z, x + w, 0, z, x + lx * 0.4 + w * 0.8, h * 0.55, z + lz * 0.4, x + lx * 0.4 - w * 0.8, h * 0.55, z + lz * 0.4, x + lx, h, z + lz); K.push(0, 0, 0.6, 0.6, 1); I.push(i, i + 1, i + 2, i, i + 2, i + 3, i + 3, i + 2, i + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const at = [], c0 = [], c = new THREE.Color(); for (let i = 0; i < n; i++) { const p = place(hash(i, seed), hash(i, seed + 1), i); at.push(p[0], p[1], tall * (0.7 + 0.6 * hash(i, seed + 2)) * (p[2] ?? 1), hash(i, seed + 3) * 6.28); c.set(cols[Math.floor(hash(i, seed + 4) * cols.length)]); c0.push(c.r, c.g, c.b); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c0), 3)); g.instanceCount = n;
  const LEAN = `float gust = sin(uTime * 1.1 + aAt.x * 0.35 + aAt.y * 0.2) * 0.5 + sin(uTime * 2.6 + aAt.x * 1.3 + aAt.w) * 0.22; vec2 lean = vec2(0.16 + gust * 0.30, gust * 0.06) * uWind;`;
  const m = new THREE.Mesh(g, flat({ uniforms: { uTime: LOOK.uTime, uWind: LOOK.uWind }, vertexShader: `attribute vec4 aAt; attribute vec3 aC; attribute float aK; uniform float uTime, uWind; varying vec3 vC; void main(){ ${LEAN} float cs = cos(aAt.w), sn = sin(aAt.w); vec3 p = position; p.xz = mat2(cs, sn, -sn, cs) * p.xz; p *= aAt.z * 1.25; p.xz += lean * aK * aK * aAt.z; p.y -= aK * abs(gust) * 0.03; vC = aC * mix(0.62, 1.14, aK); gl_Position = projectionMatrix * modelViewMatrix * vec4(p + vec3(aAt.x, ${FL.toFixed(2)}, aAt.y), 1.0); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.name = 'sprouts'; const out = new THREE.Group(); out.name = 'flowers'; out.add(m);
  if (flowers) {
    const fg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); fg.index = q.index; fg.setAttribute('position', q.attributes.position); fg.setAttribute('uv', q.attributes.uv); const fa = [], fc = [];
    for (let i = 0; i < flowers.n; i++) { const p = flowers.place(hash(i, seed + 20), hash(i, seed + 21), i); fa.push(p[0], p[1], tall * (0.75 + 0.7 * hash(i, seed + 22)) * (p[2] ?? 1), hash(i, seed + 23) * 6.28); c.set(flowers.cols[Math.floor(hash(i, seed + 24) * flowers.cols.length)]); fc.push(c.r, c.g, c.b); }
    fg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(fa), 4)); fg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(fc), 3)); fg.instanceCount = flowers.n;
    const f = new THREE.Mesh(fg, flat({ uniforms: { uTime: LOOK.uTime, uWind: LOOK.uWind, uSize: { value: flowers.size ?? 0.27 } }, vertexShader: `attribute vec4 aAt; attribute vec3 aC; uniform float uTime, uWind, uSize; varying vec3 vC; varying vec2 vU; void main(){ ${LEAN} vC = aC; vU = uv - 0.5; float tw = aAt.w + gust * 0.25; vec2 q = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * position.xy * uSize * (0.75 + 0.5 * fract(aAt.w * 7.3)); vec3 p = vec3(aAt.x + lean.x * aAt.z + q.x, ${FL.toFixed(2)} + aAt.z * 1.1 + q.y * 0.86, aAt.y - q.y * 0.4 + 0.05); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vC; varying vec2 vU; void main(){ float r = length(vU) * 2.0, a = atan(vU.y, vU.x); float e = 0.62 + 0.34 * abs(cos(a * 2.5)); float w = fwidth(r) + 0.01; if (r > e + w * 0.5) discard; vec3 c = vC * mix(0.80, 1.0, smoothstep(e * 0.45, e * 0.55, r)); c = mix(vec3(1.0, 0.62, 0.10), c, smoothstep(0.27 - w, 0.27 + w, r)); gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` })); f.frustumCulled = false; out.add(f);
  }
  return out;
}

// Petals, leaves, snow or embers: little shapes that tumble through the air on the wind.
// o: n, cols, box [x, y0, y1, z0, z1], size, fall, drift, shape 'petal' | 'dot' | 'spark' | 'star', glow
export function drift(o) {
  const { n, cols, box, size = 0.2, fall = 0.6, wind = 0.8, shape = 'petal', glow = 0, tumble = 1, order = 0 } = o;
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const a = [], cc = [], c = new THREE.Color();
  for (let i = 0; i < n; i++) { a.push(hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4)); c.set(cols[i % cols.length]); cc.push(c.r, c.g, c.b); }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(cc), 3)); g.instanceCount = n;
  const SH = { petal: 'vec2 q = vU * vec2(1.0, 1.0); float d = length(q * vec2(1.35 + q.y * 1.3, 1.0)); float al = smoothstep(0.48, 0.44, d); c *= 0.86 + 0.22 * step(0.0, q.x + 0.05);', dot: 'float d = length(vU); float al = smoothstep(0.5, 0.40, d);', soft: 'float d = length(vU) * 2.0; float al = pow(max(0.0, 1.0 - d), 2.0);', spark: 'vec2 q = abs(vU); float al = smoothstep(0.02, 0.0, q.x * q.y * 3.0 + max(q.x, q.y) * 0.02 - 0.009) * smoothstep(0.5, 0.2, length(vU));', bubble: 'float d = length(vU); float al = smoothstep(0.5, 0.47, d) * (0.16 + 0.84 * smoothstep(0.38, 0.43, d)); float hl = smoothstep(0.10, 0.07, length((vU - vec2(-0.16, 0.18)) * vec2(1.0, 1.5))); al = max(al, hl); c = mix(c, vec3(1.0), hl);' }[shape];
  const m = new THREE.Mesh(g, flat({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime: LOOK.uTime, uA: { value: o.opacity ?? 1 } },
    vertexShader: `attribute vec4 aS; attribute vec3 aC; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float T = uTime * (0.7 + 0.6 * aS.w); float sp = ${(box[2] - box[1]).toFixed(2)}; float y = fract(aS.y - T * ${(fall / (box[2] - box[1])).toFixed(5)}); float w = ${(box[0] * 2).toFixed(2)}; float x = (fract(aS.x + T * ${(wind / (box[0] * 2)).toFixed(5)}) - 0.5) * w + sin(uTime * (0.8 + aS.z) + aS.w * 40.0) * ${(0.5 * (o.wander ?? 1)).toFixed(2)};
      vec3 p = vec3(x, ${box[1].toFixed(2)} + y * sp + sin(uTime * 0.9 + aS.x * 50.0) * ${(0.22 * (o.wander ?? 1)).toFixed(2)}, mix(${box[3].toFixed(2)}, ${box[4].toFixed(2)}, aS.z)); float e = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.92, y) * smoothstep(0.0, 0.05, fract(aS.x + T * ${(wind / (box[0] * 2)).toFixed(5)})) * smoothstep(1.0, 0.95, fract(aS.x + T * ${(wind / (box[0] * 2)).toFixed(5)})); vA = e ${o.twinkle ? '* (0.35 + 0.65 * abs(sin(uTime * (1.0 + aS.w * 2.0) + aS.x * 90.0)))' : ''};
      float s = ${size.toFixed(3)} * (0.55 + 0.9 * aS.w), r = ${tumble.toFixed(2)} * (uTime * (0.8 + aS.y * 1.6) + aS.x * 30.0), f = mix(1.0, 0.35 + 0.65 * abs(cos(uTime * (1.3 + aS.z * 1.4) + aS.y * 20.0)), ${tumble > 0 ? '1.0' : '0.0'}); vec2 q = position.xy * s; q.y *= f; q = mat2(cos(r), sin(r), -sin(r), cos(r)) * q; vU = uv - 0.5; vC = aC; vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uA; varying vec2 vU; varying vec3 vC; varying float vA; void main(){ vec3 c = vC; ${SH} al *= vA * uA; if (al < 0.01) discard; gl_FragColor = vec4(c * ${(glow || 1).toFixed(2)}, al);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = order; return m;
}

// Things with two flapping wings. Butterflies near the stage, birds far off.
export function flappers(o) {
  const { n, cols, wing = 0.3, speed = 9, path, bird = false, order = 0 } = o; const g = new THREE.InstancedBufferGeometry(), V = [], U = [], S = [];
  const quad = (sd) => { const i = V.length / 3; V.push(0, 0, -0.5, sd, 0, -0.5, sd, 0, 0.5, 0, 0, 0.5); U.push(0, 1, 1, 1, 1, 0, 0, 0); S.push(sd, sd, sd, sd); return [i, i + 1, i + 2, i, i + 2, i + 3]; };
  g.setIndex([...quad(1), ...quad(-1)]); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aSd', new THREE.Float32BufferAttribute(S, 1)); const c = new THREE.Color(), cc = []; for (let i = 0; i < n; i++) { c.set(cols[i % cols.length]); cc.push(c.r, c.g, c.b); }
  const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), dir = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); at.setUsage(THREE.DynamicDrawUsage); dir.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', at); g.setAttribute('aDir', dir); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(cc), 3)); g.instanceCount = n;
  const m = new THREE.Mesh(g, flat({ ...(order < 0 ? UNDER : {}), uniforms: { uTime: LOOK.uTime }, vertexShader: `attribute vec4 aAt; attribute vec2 aDir; attribute vec3 aC; attribute float aSd; uniform float uTime; varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = aC; float ph = uTime * ${speed.toFixed(1)} + aAt.w * 9.0; float fl = ${bird ? '(0.18 + 0.55 * sin(ph)) * smoothstep(-0.6, 0.4, sin(uTime * 0.5 + aAt.w * 3.0) + 0.6)' : '0.25 + 1.05 * abs(sin(ph))'}; float L = abs(position.x); ${bird ? 'float a = fl * (1.0 + 0.6 * L);' : 'float a = fl;'} vec3 q = vec3(aSd * cos(a) * L, sin(a) * L, position.z ${bird ? '* 0.30 * (1.12 - L * L) - L * 0.26' : '* 1.1'}) * ${wing.toFixed(3)}; q = vec3(q.x, q.y * 0.9 + q.z * 0.45, q.z); float cs = cos(aDir.x), sn = sin(aDir.x); q.xz = mat2(cs, sn, -sn, cs) * q.xz; float rl = aDir.y; q.xy = mat2(cos(rl), sin(rl), -sin(rl), cos(rl)) * q.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xyz + q, 1.0); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ ${bird ? 'vec3 c = vC;' : `float r = length((vU - vec2(0.48, 0.66)) * vec2(1.0, 1.25)), r2 = length((vU - vec2(0.36, 0.24)) * vec2(1.05, 1.3)); float d = min(r - 0.40, r2 - 0.27); if (d > 0.0) discard; vec3 c = mix(vC, vec3(0.05, 0.02, 0.10), smoothstep(-0.085, -0.06, d)); c = mix(c, vec3(1.0), smoothstep(0.09, 0.07, length(vU - vec2(0.56, 0.72))) * 0.9);`} gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = order; const P = new THREE.Vector3(), Q = new THREE.Vector3();
  const step = (t) => { for (let i = 0; i < n; i++) { path(i, t, P); path(i, t + 0.06, Q); at.setXYZW(i, P.x, P.y, P.z, i); const dx = Q.x - P.x, dz = Q.z - P.z; dir.setXY(i, Math.atan2(dx, -dz) * -1, Math.max(-0.5, Math.min(0.5, (Q.y - P.y) * 3))); } at.needsUpdate = dir.needsUpdate = true; };
  step(0); return { mesh: m, step };
}

// A shoal of little fish: bodies that bend as they swim, turned along their own path.
export function shoal(o) {
  const { n, cols, size = 0.6, path, order = 0, haze = 0, hazeC = 0x1c93cf, speed = 7 } = o; const V = [], N = [], I = [], rx = 11, ry = 10;
  for (let i = 0; i <= rx; i++) for (let j = 0; j < ry; j++) { const u = i / rx, a = j / ry * Math.PI * 2, r = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.02)), 0.75) * 0.5, x = 0.75 - u * 1.42; V.push(x, Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.26); N.push(0.3 - u * 0.5, Math.sin(a), Math.cos(a) * 2); if (i < rx) { const k = i * ry + j, l = i * ry + (j + 1) % ry; I.push(k, l, k + ry, l, l + ry, k + ry); } }
  const fin = (P) => { const k = V.length / 3; for (const p of P) { V.push(...p); N.push(0, 0.4, 0.9); } for (let i = 2; i < P.length; i++) I.push(k, k + i - 1, k + i); };
  fin([[-0.62, 0, 0], [-1.08, 0.36, 0], [-0.94, 0, 0], [-1.08, -0.36, 0]]); fin([[0.22, 0.26, 0], [-0.12, 0.54, 0], [-0.42, 0.42, 0], [-0.40, 0.14, 0]]); fin([[0.05, -0.24, 0], [-0.18, -0.46, 0], [-0.30, -0.18, 0]]); fin([[0.18, -0.06, 0.12], [-0.14, -0.20, 0.30], [-0.10, 0.02, 0.14]]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), dir = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), a = [], b = [], c = new THREE.Color(); at.setUsage(THREE.DynamicDrawUsage); dir.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < n; i++) { const P = cols[i % cols.length]; c.set(P[0]); a.push(c.r, c.g, c.b); c.set(P[1]); b.push(c.r, c.g, c.b); }
  g.setAttribute('aAt', at); g.setAttribute('aDir', dir); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(b), 3)); g.instanceCount = n;
  const m = new THREE.Mesh(g, flat({ uniforms: { uTime: LOOK.uTime, uLight: LOOK.uLight, uHz: { value: new THREE.Color(hazeC) } }, vertexShader: `attribute vec4 aAt; attribute vec2 aDir; attribute vec3 aA, aB; uniform float uTime; varying vec3 vA, vB, vN, vQ; void main(){ vA = aA; vB = aB; vQ = position; vec3 p = position; float w = sin(uTime * ${speed.toFixed(1)} * (0.8 + 0.4 * fract(aAt.w * 0.37)) + aAt.w * 5.0 + p.x * 2.6) * 0.16 * (0.65 - p.x); p.z += w; float s = ${size.toFixed(3)} * (0.75 + 0.5 * fract(aAt.w * 0.618)); float cs = cos(aDir.x), sn = sin(aDir.x), cp = cos(aDir.y), sp = sin(aDir.y); p.xy = mat2(cp, sp, -sp, cp) * p.xy; vec3 q = vec3(cs * p.x - sn * p.z, p.y, sn * p.x + cs * p.z); vN = normalize((modelViewMatrix * vec4(cs * normal.x - sn * normal.z, normal.y, sn * normal.x + cs * normal.z, 0.0)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xyz + q * s, 1.0); }`,
    fragmentShader: `uniform vec3 uLight, uHz; varying vec3 vA, vB, vN, vQ; void main(){ float body = step(-0.64, vQ.x); vec3 c = mix(vB, vA, body); float st = smoothstep(0.02, 0.0, abs(vQ.x - 0.22) - 0.07) + smoothstep(0.02, 0.0, abs(vQ.x + 0.22) - 0.055); c = mix(c, vB, st * body); c = mix(c, mix(vA, vec3(1.0), 0.55), smoothstep(-0.12, -0.16, vQ.y) * body); vec3 n = normalize(vN); c *= mix(vec3(0.66, 0.66, 0.86), vec3(1.0), smoothstep(-0.05, 0.05, dot(n, uLight) + 0.25)); float e = length((vQ.xy - vec2(0.48, 0.07)) * vec2(1.0, 1.0)); c = mix(c, vec3(1.0), smoothstep(0.105, 0.09, e)); c = mix(c, vec3(0.04, 0.03, 0.10), smoothstep(0.072, 0.058, e)); c = mix(c, uHz, ${haze.toFixed(2)}); gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = order; const P = new THREE.Vector3(), Q = new THREE.Vector3();
  const step = (t) => { for (let i = 0; i < n; i++) { path(i, t, P); path(i, t + 0.1, Q); at.setXYZW(i, P.x, P.y, P.z, i); const dx = Q.x - P.x, dz = Q.z - P.z; dir.setXY(i, Math.atan2(dz, dx), Math.max(-0.6, Math.min(0.6, Math.atan2(Q.y - P.y, Math.hypot(dx, dz) + 1e-4)))); } at.needsUpdate = dir.needsUpdate = true; };
  step(0); return { mesh: m, step };
}

// Searchlight beams: soft cones drawn as flat fans that fade along their length.
export function beams(o) {
  const { list, len = 18, spread = 0.10, color, order = 0 } = o, B = [];
  const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, -0.5, 0); const root = new THREE.Group();
  list.forEach(([x, y, z, alt], i) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uC: { value: new THREE.Color(1, 1, 1) }, uA: { value: 0.3 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; float l = 1.0 - uv.y; vec3 p = position; p.x *= mix(0.45, ${(len * spread * 2).toFixed(2)}, l); p.y *= ${len.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vU; uniform vec3 uC; uniform float uA; void main(){ float l = 1.0 - vU.y, x = abs(vU.x - 0.5) * 2.0; float e = pow(1.0 - x * x, 1.6); float a = e * pow(1.0 - l, 1.5) * uA + e * e * e * smoothstep(0.12, 0.0, l) * uA; gl_FragColor = vec4(uC * a, a);
      #include <colorspace_fragment>
    }` }); const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.renderOrder = order; q.frustumCulled = false; root.add(q); B.push({ q, m, alt, i }); });
  return { mesh: root, B };
}

// Puts ordinary meshes into the painted stack (between the far painting and the near one).
export function between(root, order = BEHIND) { let i = 0; root.traverse(o => { if (o.isMesh) { o.renderOrder = order + (i++) * 0.001; o.userData.noInk = true; if (o.material.transparent) o.material.transparent = false; } }); return root; }
export { hash };
