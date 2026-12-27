// What each world looks like and what moves in it. Positions are in stage units: x right, y up,
// z toward the players' camera; the floor is at y -3.7 and the stage is around z 0.
//   sky [top, middle, horizon, below]   look: the light that falls on heroes and props
//   clouds [picture 0-7, angle across, height, width, 1|-1 mirrored, drift speed, haze 0-1]
import * as THREE from 'three';
import { sceneToon } from './toon.js';
import { LOOK } from './look.js';
import { FL, TX, TY, BEHIND, UNDER, between, sprouts, drift, flappers, shoal, beams, hash } from './world.js';

const std = sceneToon;
const mesh = (g, m, at, s) => { const o = new THREE.Mesh(g, m); if (at) o.position.set(...at); if (s) o.scale.set(...s); return o; };
const ringOut = (inner, outer, zs) => (a, b) => { const th = (a - 0.5) * 2, z = zs[0] + (zs[1] - zs[0]) * b, side = th < 0 ? -1 : 1; return [side * (inner + Math.abs(th) * (outer - inner)), z]; };

const HUB = [20, 11.3, -55.2];
export const WORLDS = {
  meadow: {
    sky: [0x1f86f2, 0x5db8fb, 0xcdeffd, 0x7fd257], band: [0.02, 0.42],
    look: { key: 0xffffff, amb: 0xeef4ff, rim: 0xfffbe0, rimA: 0.8, fog: 0xa9d8fb },
    clouds: [[0, -0.42, 0.13, 0.62, 1, 1, 0.12], [1, 0.52, 0.12, 0.55, 1, 1, 0.12], [4, 0.08, 0.10, 0.5, 1, 0.8, 0.3], [6, -1.0, 0.11, 0.6, -1, 1, 0.1], [2, 0.16, 0.33, 0.42, 1, 1.5, 0], [5, -0.18, 0.40, 0.3, 1, 1.7, 0], [7, 0.62, 0.42, 0.4, 1, 1.6, 0], [7, -0.66, 0.38, 0.36, -1, 1.6, 0], [3, 1.05, 0.10, 0.5, 1, 1, 0.15]],
    cloudCol: [0xffffff, 0xdcecfd, 0xa9c6f2, 0xbfe4fc],
    build(g, env) {
      // the windmill's sails turn, far up on the hill
      const sails = new THREE.Group(), wood = std(0xb98a62), cloth = std(0xfffaf0, { side: THREE.DoubleSide }); sails.position.set(...HUB);
      for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.add(mesh(new THREE.BoxGeometry(0.22, 7.2, 0.16), wood, [0, 3.6, 0]), mesh(new THREE.PlaneGeometry(1.35, 5.2), cloth, [0.8, 4.4, 0.02]), mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), wood, [0.75, 1.85, 0.05]), mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), wood, [0.75, 4.4, 0.05]), mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), wood, [0.75, 6.95, 0.05])); a.rotation.z = i * Math.PI / 2; sails.add(a); }
      sails.add(mesh(new THREE.SphereGeometry(0.5, 16, 12), wood)); g.add(between(sails));
      const field = sprouts({ n: 420, place: ringOut(5.2, 13, [3.2, -7]), cols: [0x5dbd42, 0x74cf4a, 0x92df55, 0xa8ea5c], tall: 0.40, flowers: { n: 90, place: ringOut(6.0, 12.5, [2.6, -6.5]), cols: [0xffffff, 0xffd84a, 0xff8fb8, 0xb39bff, 0xff7a52] } }); g.add(field);
      const petals = drift({ n: 46, cols: [0xffb7cf, 0xffd9e4, 0xff93b6], box: [15, FL, 8, -13, 2.5], size: 0.2, fall: 0.62, wind: 1.1 }); g.add(petals);
      const fly = flappers({ n: 7, cols: [0xffb52e, 0x5ac8ff, 0xffffff, 0xff7fb0], wing: 0.3, speed: 8, path: (i, t, v) => { const a = t * (0.35 + hash(i, 1) * 0.3) + i * 2.1, s = i % 2 ? 1 : -1; v.set(s * (6.6 + hash(i, 2) * 3.5) + Math.cos(a) * 1.6 + Math.sin(a * 2.7) * 0.5, FL + 1.5 + hash(i, 3) * 2.6 + Math.sin(a * 3.1) * 0.5, -3 - hash(i, 4) * 4 + Math.sin(a) * 1.4); } }); g.add(fly.mesh);
      const birds = flappers({ n: 9, cols: [0xffffff, 0xf2f6ff], wing: 2.3, speed: 5, bird: true, order: BEHIND - 5, path: (i, t, v) => { const u = ((t * 0.012 + 0.2) % 1) * 2 - 1, k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); v.set(u * 150 - Math.abs(k) * 4.4, 38 + k * 2.4 + Math.sin(t * 0.6 + i) * 0.8 + Math.sin(u * 5) * 5, -120 + k * 2); } }); g.add(birds.mesh);
      const lofts = [[-26, 21, -88, 3.4, 0xff5a5f, 0xfff3dc], [33, 30, -130, 4.0, 0x2f9bff, 0xffd84a], [6, 34, -150, 3.2, 0xffb52e, 0xff6a9c]].map(([x, y, z, s, a, b], i) => { const B = loft(a, b); B.scale.setScalar(s); B.position.set(x, y, z); B.userData.y = y; B.userData.x = x; g.add(between(B, BEHIND - 4 + i * 0.1)); return B; });
      return (dt, t) => { sails.rotation.z = -t * 0.42; fly.step(t); birds.step(t); lofts.forEach((B, i) => { B.position.set(B.userData.x + Math.sin(t * 0.05 + i * 2) * 5, B.userData.y + Math.sin(t * 0.23 + i * 1.7) * 1.1, B.position.z); B.rotation.y = t * 0.08 + i; }); };
    },
  },

  reef: {
    sky: [0x0a3f96, 0x1673c4, 0x2fb4dc, 0x2a9fd0], band: [0.0, 0.55], rays: 0.16,
    look: { key: 0xf2fdff, amb: 0xc4e6ff, rim: 0xbdfcff, rimA: 0.9, light: [-0.3, 0.86, 0.42], fog: 0x1c93cf, fogAt: [30, 120] },
    set: { caustics: true, sway: 2.4 }, wind: 0.8,
    build(g) {
      const loop = (i, t, v, R) => { const a = t * R.v + i * R.gap, w = R.dir; v.set(w * ((((a * 6 + hash(i, 7) * 3) % R.span) + R.span) % R.span - R.span / 2), R.y + Math.sin(a * 1.3 + i) * R.bob + hash(i, 1) * R.sy, R.z - hash(i, 2) * R.sz); };
      const far = shoal({ n: 44, cols: [[0xffc24a, 0xffffff], [0xffa04a, 0xfff0c0]], size: 1.0, order: BEHIND, haze: 0.42, hazeC: 0x2394d0, path: (i, t, v) => loop(i, t, v, { v: 0.32, gap: 0.16, span: 74, dir: 1, y: 7.2, sy: 5, bob: 0.8, z: -34, sz: 8 }) });
      const mid = shoal({ n: 16, cols: [[0xff6a8a, 0xffffff], [0x7a5cff, 0xffd84a], [0xffb52e, 0x2a2f7a]], size: 0.8, path: (i, t, v) => loop(i, t, v, { v: 0.26, gap: 0.55, span: 40, dir: -1, y: 1.6, sy: 4.4, bob: 0.5, z: -7.5, sz: 5 }) });
      const nib = shoal({ n: 10, cols: [[0xff8a3d, 0xffffff], [0x23cdb8, 0xffe06a]], size: 0.42, speed: 9, path: (i, t, v) => { const s = i % 2 ? 1 : -1, a = t * (0.5 + hash(i, 3) * 0.3) + i * 1.9; v.set(s * (10.3 + hash(i, 4) * 3) + Math.cos(a) * 1.5, FL + 1.5 + hash(i, 5) * 1.8 + Math.sin(a * 1.7) * 0.35, -4.4 - hash(i, 6) * 3 + Math.sin(a) * 1.1); } });
      g.add(far.mesh, mid.mesh, nib.mesh);
      const bub = drift({ n: 60, cols: [0xd8fbff, 0xffffff], box: [15, FL, 8.5, -12, 2], size: 0.24, fall: -1.1, wind: 0.05, wander: 0.7, shape: 'bubble', tumble: 0, opacity: 0.8 }), mote = drift({ n: 70, cols: [0xe8ffff], box: [16, FL, 8, -14, 4], size: 0.05, fall: 0.10, wind: 0.2, shape: 'dot', tumble: 0, opacity: 0.55, twinkle: true }); g.add(bub, mote);
      const ray = beams({ list: [-13, -7.5, -2, 4, 9.5, 15].map((x, i) => [x, 13, -9 - (i % 3) * 3, i]), len: 21, spread: 0.10 }); ray.B.forEach(({ m }) => m.uniforms.uC.value.set(0x9ff2ff)); g.add(ray.mesh);
      // a whale crosses the deep, now and then
      const wh = whale(); g.add(between(wh, BEHIND - 5));
      return (dt, t) => { far.step(t); mid.step(t); nib.step(t); ray.B.forEach(({ q, m, i }) => { q.rotation.z = -0.24 + Math.sin(t * 0.17 + i * 1.7) * 0.07; m.uniforms.uA.value = 0.17 + 0.09 * Math.sin(t * 0.5 + i * 2.3); }); const u = ((t * 0.011 + 0.32) % 1); wh.position.set(95 - u * 190, 24 + Math.sin(t * 0.18) * 2, -95); wh.rotation.z = Math.sin(t * 0.18 + 1.2) * 0.05; wh.userData.tail.rotation.z = Math.sin(t * 0.9) * 0.28; wh.userData.fin.rotation.x = 0.4 + Math.sin(t * 0.9 + 1) * 0.3; };
    },
  },

  neon: {
    sky: [0x120636, 0x2f1068, 0x8a2f9c, 0x2a1050], band: [0.02, 0.5], stars: 0.7,
    look: { key: 0xffffff, amb: 0xc9b4ff, rim: 0xff7ad0, rimA: 1.1, gloss: 0.34, light: [-0.5, 0.62, 0.6], fog: 0x4a1c86, fogAt: [40, 220] },
    set: { wall: -34 }, beat: [0.02, 0.42], wind: 0.6,
    clouds: [[4, -0.3, 0.16, 0.7, 1, 0.8, 0], [7, 0.45, 0.24, 0.6, 1, 1, 0]], cloudCol: [0x9a4fb4, 0x6a3396, 0x40207a, 0x6a3396, 0.7],
    build(g) {
      // traffic in the air: little flyers with lights fore and aft
      const cars = []; for (let i = 0; i < 9; i++) { const c = flyer([0xff5fa8, 0x3dd9ff, 0xffd23f, 0x9d6bff][i % 4]); c.userData = { lane: i % 3, p: hash(i, 1), v: 0.05 + hash(i, 2) * 0.03, dir: i % 2 ? 1 : -1 }; g.add(between(c, BEHIND + i * 0.2)); cars.push(c); }
      const mote = drift({ n: 36, cols: [0x7df2ff, 0xff9ad8, 0xffe08a], box: [15, FL, 7, -12, 3], size: 0.07, fall: -0.16, wind: 0.25, shape: 'dot', tumble: 0, opacity: 0.8, twinkle: true }); g.add(mote);
      return (dt, t) => { for (const c of cars) { const u = c.userData, k = (t * u.v + u.p) % 1; if (u.lane === 2) { c.position.set((k * 2 - 1) * 74 * u.dir, 19 + u.p * 7, -74 - u.p * 20); c.rotation.set(0, u.dir > 0 ? 0 : Math.PI, 0); c.scale.setScalar(1.5); } else { const z = u.dir > 0 ? -20 - k * 190 : -210 + k * 190; c.position.set(u.dir * (2.6 + u.p * 1.6), 7.6 + u.lane * 3 + Math.sin(t + u.p * 9) * 0.2, z); c.rotation.set(0, u.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); c.scale.setScalar(0.9 * Math.min(1, k * 14, (1 - k) * 14)); } } };
    },
  },

  space: {
    sky: [0x070826, 0x1c1150, 0x5a2f9a, 0x4a35a0], band: [0.0, 0.42], stars: 1, nebula: [0.55, 0x5a2ad8, 0xd83fa0],
    look: { key: 0xffffff, amb: 0xccc6ff, rim: 0x8feaff, rimA: 1.0, gloss: 0.10, light: [-0.58, 0.55, 0.6], fog: 0x3a2a86, fogAt: [60, 260] },
    set: {}, beat: [0, 0.34], wind: 0,
    build(g) {
      const rocks = [], rg = [0, 1, 2].map(k => { const q = new THREE.IcosahedronGeometry(1, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = 0.78 + 0.34 * Math.abs(Math.sin(v.x * 3.1 + k * 2) * Math.cos(v.y * 2.7 + k) + 0.5 * Math.sin(v.z * 5 + k)); p.setXYZ(i, v.x * n, v.y * n * 0.8, v.z * n); } q.computeVertexNormals(); return q; }), rm = std(0x9a8cf0);
      for (let i = 0; i < 15; i++) { const m = new THREE.Mesh(rg[i % 3], rm); m.userData = { x: hash(i, 1) * 200 - 100, y: 24 + hash(i, 2) * 52, z: -120 - hash(i, 3) * 60, v: 0.5 + hash(i, 4) * 0.9, s: 0.7 + hash(i, 5) ** 2 * 3 }; m.scale.setScalar(m.userData.s); rocks.push(m); g.add(m); } rocks.forEach(m => between(m, BEHIND - 5));
      const stars = streaks(g, 4), dust = drift({ n: 44, cols: [0xbdf4ff, 0xffc6f2, 0xffffff], box: [15, FL, 8, -12, 3], size: 0.07, fall: -0.12, wind: 0.12, shape: 'dot', tumble: 0, opacity: 0.8, twinkle: true }); g.add(dust);
      const ship = flyer(0xff5f8d, 2.2); g.add(between(ship, BEHIND - 3)); const jet = beams({ list: [[0, 0, 0, 0]], len: 5, spread: 0.05, order: 0 }); jet.B[0].m.uniforms.uC.value.set(0x8ff0ff); jet.B[0].m.uniforms.uA.value = 0.9; Object.assign(jet.B[0].m, { transparent: false }); jet.B[0].q.rotation.z = -Math.PI / 2; jet.B[0].q.position.x = -2.2; jet.B[0].q.renderOrder = BEHIND - 4; ship.add(jet.mesh);
      return (dt, t) => { for (const m of rocks) { const u = m.userData; m.position.set(((u.x + t * u.v + 100) % 200 + 200) % 200 - 100, u.y + Math.sin(t * 0.2 + u.x) * 1.5, u.z); m.rotation.set(t * 0.12 * u.v + u.x, t * 0.17 * u.v, u.y); } stars(dt); const k = (t * 0.021 + 0.4) % 1; ship.position.set(-92 + k * 184, 33 + Math.sin(k * 6.3) * 7, -100); ship.rotation.z = Math.cos(k * 6.3) * 0.2; ship.rotation.x = Math.sin(t * 0.7) * 0.15; };
    },
  },

  stage: {
    sky: [0x0a0420, 0x160a38, 0x1c0e48, 0x120830], band: [0.0, 0.5],
    look: { key: 0xffffff, amb: 0xcdbcff, rim: 0xff9ae6, rimA: 1.1, gloss: 0.42, light: [-0.4, 0.7, 0.6], fog: 0x1c0e48, fogAt: [40, 160] },
    set: { accent: 0.92, wall: -34 }, beat: [-0.12, 0.66], wind: 0,
    build(g, env, P) {
      const cool = new THREE.Color(0x35d6ff), warm = new THREE.Color(), u = { uTime: LOOK.uTime, uBeat: { value: 0 }, uPulse: { value: 0 }, uA: { value: warm }, uB: { value: cool }, tG: P.guide0, uFade: P.fade };
      // the big screen plays a different picture every eight beats
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(31, 16.6), new THREE.ShaderMaterial({ ...UNDER, side: THREE.DoubleSide, fog: false, uniforms: u, vertexShader: `varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position + vec3(0.0, 6.6, -30.1); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vU; varying vec3 vP; uniform sampler2D tG; uniform float uTime, uBeat, uPulse, uFade; uniform vec3 uA, uB; float h(float n){ return fract(sin(n * 127.1) * 43758.5); }
          void main(){ float d = 13.0 - vP.z; vec2 q = vP.xy / (d * vec2(${TX.toFixed(6)}, ${TY.toFixed(6)})); vec3 gg = texture2D(tG, vec2(0.5 + 0.5 * q.x, 0.5 - 0.5 * q.y)).rgb; float mask = smoothstep(0.4, 0.6, min(gg.r, gg.b)); if (mask < 0.01) discard;
            vec2 cell = vec2(62.0, 33.0), id = floor(vU * cell), f = fract(vU * cell) - 0.5; vec2 p = (id + 0.5) / cell; vec2 c = (p - 0.5) * vec2(1.87, 1.0); float r = length(c), a = atan(c.y, c.x), scene = mod(floor(uBeat / 8.0), 4.0), step8 = fract(uBeat / 8.0), k = 0.0; vec3 col = mix(uA, uB, p.x);
            if (scene < 0.5) { float i = floor(p.x * 31.0), hgt = 0.12 + 0.62 * abs(sin(i * 1.7 + floor(uBeat * 2.0) * 2.3)) * (0.5 + 0.5 * uPulse) * (0.55 + 0.45 * cos((p.x - 0.5) * 3.0)); k = step(abs(p.y - 0.5) * 1.15, hgt * 0.62) * step(0.2, fract(p.x * 31.0)); col = mix(uA, uB, abs(p.y - 0.5) * 2.2); }
            else if (scene < 1.5) { float w = r * 3.2 - uBeat * 0.5; k = step(0.5, fract(w)); col = mix(uA, uB, step(0.5, fract(w * 0.5))); }
            else if (scene < 2.5) { float s = a * 5.0 / 3.14159 + uTime * 0.25 + floor(uBeat) * 0.12; float star = 0.17 + 0.10 * uPulse; float e = star * (1.0 + 0.55 * cos(a * 5.0 - 1.5708 * 5.0)); k = step(r, e) + step(0.5, fract(s)) * step(e + 0.05, r) * 0.55; col = mix(uB, uA, step(e, r)); if (r < e) col = vec3(1.0, 0.95, 0.8); }
            else { float w = sin(p.x * 9.0 + uTime * 1.6) * 0.16 + sin(p.x * 17.0 - uTime * 2.1) * 0.07 * (0.5 + uPulse); for (int i = 0; i < 4; i++) { float y = 0.5 + w * (1.0 - float(i) * 0.45) + (float(i) - 1.5) * 0.085; k = max(k, step(abs(p.y - y), 0.028)); } col = mix(uA, uB, fract(p.x * 1.0 + uTime * 0.1)); }
            float led = smoothstep(0.48, 0.34, max(abs(f.x), abs(f.y))); vec3 base = mix(uA, uB, p.x) * 0.10 + vec3(0.02, 0.01, 0.06); vec3 o = (base + col * min(k, 1.0) * (0.60 + 0.55 * uPulse)) * mix(0.45, 1.0, led) * 0.82; float al = mask * uFade; gl_FragColor = vec4(o * al, al);
            #include <colorspace_fragment>
          }` })); scr.position.set(0, 6.6, -30.1); scr.renderOrder = BEHIND; scr.frustumCulled = false; g.add(scr);
      const b = beams({ list: Array.from({ length: 13 }, (_, k) => [(k - 6) * 2.45, 11.1, -12.4, k % 2]), len: 19, spread: 0.075 }); g.add(b.mesh);
      const dust = drift({ n: 60, cols: [0xffffff, 0xffd6f4, 0xc9f4ff], box: [15, FL, 9, -12, 3], size: 0.07, fall: 0.1, wind: 0.2, shape: 'dot', tumble: 0, opacity: 0.7, twinkle: true }); g.add(dust);
      return (dt, t) => { warm.copy(env.accent); u.uBeat.value = env.beat; u.uPulse.value = env.beatPulse; const bar = Math.floor(env.beat / 4) % 4;
        b.B.forEach(({ q, m, i, alt }) => { const s = i - 6, fan = bar === 0 ? s * 0.09 : bar === 1 ? Math.sin(t * 1.3 + s * 0.5) * 0.5 : bar === 2 ? (alt ? 0.38 : -0.38) * Math.sin(t * 1.1) : -s * 0.085 + Math.sin(t * 0.8) * 0.2; q.userData.a = (q.userData.a ?? 0) + (fan - (q.userData.a ?? 0)) * Math.min(1, dt * 4); q.rotation.z = q.userData.a; m.uniforms.uC.value.copy(alt ? cool : warm).lerp(WHITE, 0.25); m.uniforms.uA.value = 0.30 + 0.34 * env.beatPulse * ((i + Math.floor(env.beat)) % 2 ? 1 : 0.35); }); };
    },
  },

  sunset: {
    sky: [0x5a3596, 0xe06a86, 0xffc98a, 0xe89a70], band: [0.02, 0.5], stars: 0.35, sun: { at: [0.15, 0.20, -1], size: 0.07, glow: 0.36, amt: 0.75, color: 0xffe2a0 },
    look: { key: 0xfff4e4, amb: 0xf0c6ea, rim: 0xffd08a, rimA: 1.2, light: [-0.5, 0.55, 0.66], fog: 0xff9d7a, fogAt: [50, 260] },
    clouds: [[4, -0.46, 0.17, 0.72, 1, 0.8, 0.1], [0, 0.42, 0.14, 0.5, 1, 0.7, 0.3], [7, 0.12, 0.25, 0.6, 1, 1, 0], [2, 0.6, 0.34, 0.55, -1, 1.2, 0], [7, -0.35, 0.40, 0.55, -1, 1.3, 0], [6, 1.0, 0.12, 0.6, 1, 0.8, 0.2]], cloudCol: [0xffe9c4, 0xffa58c, 0xb0628f, 0xffb890],
    beat: [0, 0.14],
    build(g) {
      const leaf = drift({ n: 44, cols: [0xff7a3a, 0xe0483f, 0xffb84a, 0xffb0c0], box: [15, FL, 8.5, -13, 2.5], size: 0.22, fall: 0.62, wind: 0.9 }), fire = drift({ n: 34, cols: [0xffe88a, 0xfff6c8], box: [14, FL + 0.3, 1.5, -13, 1], size: 0.34, fall: -0.05, wind: 0.12, wander: 2.2, shape: 'soft', tumble: 0, glow: 1.2, twinkle: true }); g.add(leaf, fire);
      const field = sprouts({ n: 260, place: ringOut(8.4, 13, [3.4, -5]), cols: [0x7a7a35, 0x92883a, 0xb09a42, 0xc8ac4c], tall: 0.36, seed: 3 }); g.add(field);
      // paper lanterns on two lines over the garden, and a few let go into the sky
      const lights = []; [[-8.5, 8.6, 20, 9, 1.7], [-15, 10.6, 30, 12, 2.4]].forEach(([z, y, w, n, sag], r) => { const f = (u) => y - (1 - u * u) * sag; const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1; return new THREE.Vector3(u * w, f(u), z); })), 48, 0.03, 4), new THREE.MeshBasicMaterial({ color: 0x4a2348, fog: false })); g.add(line); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, L = lamp([0xff6a4a, 0xffb52e, 0xff8a5a, 0xf0506a][(i + r) % 4]); L.position.set(u * w, f(u), z); L.userData.p = i * 1.7 + r; L.scale.setScalar(r ? 1.15 : 0.9); g.add(L); lights.push(L); } });
      const sky = []; for (let i = 0; i < 14; i++) { const L = lamp(0xffb45a, true); L.userData = { x: hash(i, 1) * 90 - 45, p: hash(i, 2), z: -46 - hash(i, 3) * 60, s: 1.1 + hash(i, 4) }; g.add(between(L, BEHIND - 3 + i * 0.05)); sky.push(L); }
      const birds = flappers({ n: 7, cols: [0x6a2f5a], wing: 2.2, speed: 4.2, bird: true, order: BEHIND - 5, path: (i, t, v) => { const u = ((t * 0.010 + 0.35) % 1) * 2 - 1, k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); v.set(-u * 150 + Math.abs(k) * 4.4, 44 + k * 1.6 + Math.sin(t * 0.6 + i) * 0.8, -130); } }); g.add(birds.mesh);
      return (dt, t) => { birds.step(t); for (const L of lights) L.rotation.z = Math.sin(t * 1.1 + L.userData.p) * 0.10; for (const L of sky) { const u = L.userData, k = (u.p + t * 0.012) % 1; L.position.set(u.x + Math.sin(t * 0.2 + u.p * 9) * 3, FL + 2 + k * 46, u.z); L.scale.setScalar(u.s * Math.min(1, k * 12, (1 - k) * 8)); L.rotation.z = Math.sin(t * 0.5 + u.p * 20) * 0.08; } };
    },
  },

  clouds: {
    sky: [0x1a6ee6, 0x58b2fa, 0xd6f0fd, 0xeaf7ff], band: [-0.02, 0.45], sun: { at: [-0.62, 0.62, -1], size: 0.0001, glow: 0.7, amt: 0.35, color: 0xfff6d8 },
    look: { key: 0xffffff, amb: 0xeaf0ff, rim: 0xfffbe6, rimA: 0.85, fog: 0xb4dcff, fogAt: [80, 330] },
    clouds: [[0, -0.55, 0.05, 0.7, 1, 1, 0.1], [1, 0.45, 0.03, 0.7, 1, 1, 0.12], [6, 0.02, -0.02, 0.8, 1, 0.9, 0.2], [2, 0.3, 0.32, 0.4, 1, 1.5, 0], [7, -0.25, 0.42, 0.42, -1, 1.7, 0], [5, 0.75, 0.40, 0.3, 1, 1.6, 0], ...Array.from({ length: 22 }, (_, i) => [[0, 1, 4, 6][i % 4], -1.15 + (i % 11) * 0.23 + (i > 10 ? 0.11 : 0), i > 10 ? -0.24 : -0.12, i > 10 ? 0.85 : 0.6, i % 2 ? 1 : -1, i > 10 ? 1.6 : 1.0, i > 10 ? 0 : 0.22])], cloudCol: [0xffffff, 0xe2f0ff, 0xb4cff6, 0xd2ecff],
    build(g) {
      const field = sprouts({ n: 300, place: ringOut(7.6, 13.5, [3.6, -7]), cols: [0x5dbd42, 0x74cf4a, 0x92df55, 0xa8ea5c], tall: 0.36, seed: 5, flowers: { n: 60, place: ringOut(8.2, 13, [3, -6.5]), cols: [0xffffff, 0xffd84a, 0xb39bff], size: 0.24 } }); g.add(field);
      const petals = drift({ n: 34, cols: [0xffb7cf, 0xffd9e4, 0xff93b6], box: [15, FL, 8, -13, 2.5], size: 0.2, fall: 0.5, wind: 1.6 }); g.add(petals);
      const birds = flappers({ n: 11, cols: [0xffffff], wing: 1.5, speed: 5.5, bird: true, order: BEHIND - 3, path: (i, t, v) => { const a = t * 0.16 + i * 0.13, R = 30 + (i % 3) * 3; v.set(Math.cos(a) * R + 4, 13 + Math.sin(a * 2) * 3 + (i % 4) * 1.3, -66 + Math.sin(a) * 20); } }); g.add(birds.mesh);
      const S = airship(); S.scale.setScalar(2.6); g.add(between(S, BEHIND - 4)); const lofts = [[-40, 24, -120, 4, 0xff5a5f, 0xffffff], [44, 32, -140, 4.4, 0x9a74ff, 0xffd84a]].map(([x, y, z, s, a, b], i) => { const B = loft(a, b); B.scale.setScalar(s); B.userData = { x, y, z }; g.add(between(B, BEHIND - 6 + i * 0.3)); return B; });
      return (dt, t) => { birds.step(t); const k = (t * 0.008 + 0.3) % 1; S.position.set(-80 + k * 160, 27 + Math.sin(t * 0.3) * 1.2, -88); S.rotation.z = Math.sin(t * 0.4) * 0.03; S.userData.prop.rotation.x = t * 9; lofts.forEach((B, i) => { const u = B.userData; B.position.set(u.x + Math.sin(t * 0.04 + i * 3) * 6, u.y + Math.sin(t * 0.21 + i) * 1.4, u.z); B.rotation.y = t * 0.07; }); };
    },
  },

  toybox: {
    sky: [0x9fd8f2, 0x9fd8f2, 0x9fd8f2, 0xe9b57b],
    look: { key: 0xffffff, amb: 0xf2e6ff, rim: 0xfff2d6, rimA: 0.8, light: [0.42, 0.66, 0.62], fog: 0xbfd8f2, fogAt: [80, 260] },
    set: { wall: -43, sway: 1.4 }, wind: 0.5,
    build(g) {
      const mote = drift({ n: 60, cols: [0xffffff, 0xfff3cf], box: [15, FL, 9, -13, 3], size: 0.06, fall: 0.06, wind: 0.12, shape: 'dot', tumble: 0, opacity: 0.85, twinkle: true }), bub = drift({ n: 12, cols: [0xffffff, 0xffd9f2, 0xd6f4ff], box: [14, FL + 1, 9, -11, -3], size: 0.55, fall: -0.35, wind: 0.35, wander: 1.6, shape: 'bubble', tumble: 0, opacity: 0.8 }); g.add(mote, bub);
      // a paper plane that loops round the room, and stars turning on threads
      const pl = paperPlane(); g.add(pl); const hang = []; for (let i = 0; i < 5; i++) { const H = new THREE.Group(), s = new THREE.Mesh(STAR, std([0xffc83a, 0xff8fb0, 0x54c4ff, 0xffc83a, 0x9a74ff][i])); s.scale.setScalar(0.62); H.add(s, mesh(new THREE.CylinderGeometry(0.018, 0.018, 9, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), [0, 5, 0])); H.position.set((i - 2) * 5.6, 7.0 - (i % 2) * 1.0, -13); g.add(H); hang.push(H); }
      const A = new THREE.Vector3(), B = new THREE.Vector3(), at = (t, v) => { const a = t * 0.33; v.set(Math.sin(a) * 15, 4.6 + Math.sin(a * 2.0 + 0.6) * 1.8, -15 + Math.cos(a) * 7); };
      return (dt, t) => { at(t, A); at(t + 0.05, B); pl.position.copy(A); pl.lookAt(B.add(pl.parent.position)); pl.rotateZ(Math.cos(t * 0.33) * -0.5); hang.forEach((H, i) => { H.children[0].rotation.y = t * 0.7 + i; H.rotation.z = Math.sin(t * 0.8 + i * 1.3) * 0.03; }); };
    },
  },
};
const WHITE = new THREE.Color(1, 1, 1);
const STAR = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.5 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 2 }); g.translate(0, 0, -0.09); return g; })();


// a striped hot-air balloon with a basket
function loft(a, b) {
  const B = new THREE.Group(), P = []; for (let i = 0; i <= 20; i++) { const u = i / 20, y = 1.25 - u * 2.5, r = u < 0.58 ? Math.sqrt(Math.max(0, 1 - (y / 1.25) ** 2)) * 1.12 : 1.12 * Math.pow(Math.max(0, 1 - (u - 0.55) / 0.52), 0.72) * 0.98; P.push(new THREE.Vector2(Math.max(0.001, r), y)); }
  const g = new THREE.LatheGeometry(P, 32).toNonIndexed(); g.computeVertexNormals(); const src = new THREE.LatheGeometry(P, 32), n = src.toNonIndexed(); g.setAttribute('normal', n.attributes.normal); const col = [], p = g.attributes.position, A = new THREE.Color(a), Bc = new THREE.Color(b);
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, s = Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * 16 + 1e-4) % 4 < 2 ? A : Bc; for (let k = 0; k < 3; k++) col.push(s.r, s.g, s.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); B.add(new THREE.Mesh(g, std(0xffffff, { vertexColors: true })));
  const bk = std(0x9a6238); B.add(mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.30, 12), bk, [0, -1.95, 0])); for (const s of [-1, 1]) { const r = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.75, 4), bk, [s * 0.2, -1.5, 0]); r.rotation.z = s * 0.12; B.add(r); } return B;
}

// a paper lantern: ribbed, glowing from inside, with dark caps and a tassel
const RIB = (() => { const P = []; for (let i = 0; i <= 28; i++) { const u = i / 28, y = 0.5 - u, r = 0.10 + 0.34 * Math.pow(Math.sin(Math.PI * (u * 0.92 + 0.04)), 0.62) + 0.012 * Math.abs(Math.sin(u * Math.PI * 7)); P.push(new THREE.Vector2(r, y)); } return new THREE.LatheGeometry(P, 20); })();
const glowMat = (c) => new THREE.ShaderMaterial({ fog: false, uniforms: { uC: { value: new THREE.Color(c) } }, vertexShader: `varying vec3 vN, vV; varying float vY; void main(){ vY = position.y; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `uniform vec3 uC; varying vec3 vN, vV; varying float vY; void main(){ float f = max(0.0, dot(normalize(vN), normalize(vV))); float rib = smoothstep(0.80, 0.98, abs(sin((0.5 - vY) * 3.14159 * 7.0))); vec3 c = mix(uC * 0.82, mix(uC, vec3(1.0, 0.95, 0.72), 0.72), smoothstep(0.35, 1.0, f) * smoothstep(-0.6, 0.0, 0.35 - abs(vY + 0.08))); c *= 1.0 - 0.16 * (1.0 - rib) * step(rib, 0.5); gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });
function lamp(c, bare) {
  const L = new THREE.Group(), body = new THREE.Mesh(RIB, glowMat(c)); body.position.y = bare ? 0 : -0.78; L.add(body); if (bare) return L; const dk = std(0x4a2348);
  L.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), dk, [0, -0.27, 0]), mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), dk, [0, -1.29, 0]), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 4), dk, [0, -0.12, 0]), mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.42, 6), std(0xffc84a), [0, -1.54, 0])); return L;
}
// far-off traffic
function flyer(c, s = 1) {
  const F = new THREE.Group(), glow = (col) => new THREE.MeshBasicMaterial({ color: col, fog: false }); const hull = mesh(new THREE.SphereGeometry(1, 20, 12), std(c), [0, 0, 0], [1.5, 0.42, 0.72]), cab = mesh(new THREE.SphereGeometry(1, 16, 10), glow(0xbdf6ff), [0.15, 0.32, 0], [0.75, 0.42, 0.5]);
  F.add(hull, cab, mesh(new THREE.SphereGeometry(0.2, 8, 6), glow(0xfff6d0), [1.42, 0, 0.3]), mesh(new THREE.SphereGeometry(0.2, 8, 6), glow(0xfff6d0), [1.42, 0, -0.3]), mesh(new THREE.BoxGeometry(0.1, 0.16, 1.0), glow(0xff4a7a), [-1.42, 0.02, 0]), mesh(new THREE.BoxGeometry(1.8, 0.06, 1.0), glow(0x5af0ff), [0, -0.42, 0])); F.children.forEach(m => { m.scale.multiplyScalar(s); m.position.multiplyScalar(s); }); return F;
}
function whale() {
  const W = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x1f7fc4, fog: false }), b = new THREE.MeshBasicMaterial({ color: 0x3c9ed8, fog: false });
  const P = []; for (let i = 0; i <= 26; i++) { const u = i / 26; P.push(new THREE.Vector2(Math.max(0.001, 3.3 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.8) * (1 - 0.30 * u) + 0.02), 9 - u * 19)); } const body = new THREE.Mesh(new THREE.LatheGeometry(P, 26), m); body.rotation.z = Math.PI / 2; W.add(body); // nose to the left
  const belly = new THREE.Mesh(new THREE.LatheGeometry(P, 26), b); belly.rotation.z = Math.PI / 2; belly.scale.set(0.93, 0.93, 0.93); belly.position.set(-0.7, -0.55, 0.6); W.add(belly);
  const tail = new THREE.Group(), fl = new THREE.Shape(); fl.moveTo(0, 0.5); fl.quadraticCurveTo(3.2, 1.0, 5.2, 3.4); fl.quadraticCurveTo(4.4, 0.6, 3.6, 0); fl.quadraticCurveTo(4.4, -0.6, 5.0, -2.6); fl.quadraticCurveTo(3.0, -0.9, 0, -0.5); tail.add(new THREE.Mesh(new THREE.ShapeGeometry(fl), m)); m.side = THREE.DoubleSide; tail.position.x = 9.2; W.add(tail);
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.quadraticCurveTo(2.6, -1.6, 4.4, -4.6); fs.quadraticCurveTo(1.2, -3.6, -1.6, 0); const fin = new THREE.Group(); fin.add(new THREE.Mesh(new THREE.ShapeGeometry(fs), m)); fin.position.set(-3, -1.6, 2.4); W.add(fin); W.userData = { tail, fin }; return W;
}
const FIN = () => { const s = new THREE.Shape(); s.moveTo(1.0, 0); s.quadraticCurveTo(0.5, 1.2, -0.5, 1.75); s.quadraticCurveTo(-0.95, 1.8, -0.9, 1.3); s.quadraticCurveTo(-0.55, 0.7, -0.75, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 8 }); };
function airship() {
  const S = new THREE.Group(), P = []; for (let i = 0; i <= 24; i++) { const u = i / 24; P.push(new THREE.Vector2(Math.max(0.001, 1.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.62)), 4.2 - u * 8.4)); } const hull = new THREE.Mesh(new THREE.LatheGeometry(P, 28), std(0xfff3dd)); hull.rotation.z = -Math.PI / 2; S.add(hull);
  for (const [x, w] of [[2.1, 0.35], [-0.1, 0.5], [-2.2, 0.35]]) { const r = 1.5 * Math.pow(Math.sin(Math.PI * Math.pow((4.2 - x) / 8.4, 0.85)), 0.62) + 0.02, b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28, 1, true), std(0xff5a6e)); b.rotation.z = Math.PI / 2; b.position.x = x; S.add(b); }
  const red = std(0xff5a6e), wood = std(0x9a6238); for (const a of [0, 1, 2, 3]) { const f = mesh(new THREE.BoxGeometry(1.4, 1.5, 0.1), red, [-3.5, 0, 0]); const G = new THREE.Group(); f.geometry = FIN(); f.position.set(-3.5, 0.2, -0.06); const fl = new THREE.Mesh(f.geometry, new THREE.MeshBasicMaterial({ color: 0x1a0f2e, side: THREE.BackSide })); fl.scale.set(1.12, 1.1, 2.2); fl.position.set(-3.44, 0.12, -0.14); G.add(f, fl); G.rotation.x = a * Math.PI / 2; S.add(G); }
  S.add(mesh(new THREE.CapsuleGeometry(0.42, 2.0, 6, 14), wood, [0.2, -1.95, 0]).rotateZ(Math.PI / 2)); for (let i = 0; i < 4; i++) S.add(mesh(new THREE.BoxGeometry(0.26, 0.24, 0.9), new THREE.MeshBasicMaterial({ color: 0xffe9a0, fog: false }), [-0.6 + i * 0.5, -1.86, 0])); const prop = new THREE.Group(); prop.add(mesh(new THREE.BoxGeometry(0.06, 1.3, 0.16), red), mesh(new THREE.BoxGeometry(0.06, 0.16, 1.3), red)); prop.position.set(-1.35, -1.95, 0); S.add(prop);
  // the same brushed outline as everything else that moves
  const line = new THREE.MeshBasicMaterial({ color: 0x1a0f2e, side: THREE.BackSide }); for (const [geo, x, y, k] of [[new THREE.LatheGeometry(P, 28), 0, 0, 1.045], [new THREE.CapsuleGeometry(0.42, 2.0, 6, 14), 0.2, -1.95, 1.14]]) { const o = new THREE.Mesh(geo, y ? line : line.clone()); if (!y) o.material.side = THREE.FrontSide; o.rotation.z = y ? Math.PI / 2 : -Math.PI / 2; o.position.set(x, y, 0); o.scale.setScalar(k); S.add(o); }
  S.userData.prop = prop; return S;
}
function paperPlane() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, -0.75, 0.16, -0.8, -0.08, 0.05, -0.8, 0, 0, 1, 0.08, 0.05, -0.8, 0.75, 0.16, -0.8, 0, 0, 1, -0.08, 0.05, -0.8, 0, -0.34, -0.8, 0, 0, 1, 0, -0.34, -0.8, 0.08, 0.05, -0.8], 3)); g.computeVertexNormals(); const P = new THREE.Group(), m = new THREE.Mesh(g, std(0xffffff, { side: THREE.DoubleSide })); m.scale.setScalar(1.05); P.add(m); return P; }
// shooting stars
function streaks(g, n) {
  const S = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.22), new THREE.ShaderMaterial({ transparent: false, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, uniforms: { uA: { value: 0 } }, vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying vec2 vU; uniform float uA; void main(){ float a = pow(vU.x, 2.5) * (1.0 - pow(abs(vU.y - 0.5) * 2.0, 2.0)) * uA; gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * a, a); }` })); m.renderOrder = BEHIND - 8; m.frustumCulled = false; m.userData = { wait: 1 + i * 2.7, t: 0 }; g.add(m); S.push(m); }
  return (dt) => { for (const m of S) { const u = m.userData; if (u.wait > 0) { u.wait -= dt; if (u.wait <= 0) { u.t = 0; u.x = Math.random() * 130 - 90; u.y = 48 + Math.random() * 40; u.a = -0.25 - Math.random() * 0.3; m.rotation.z = u.a; } continue; } u.t += dt * 1.3; const d = u.t * 80; m.position.set(u.x + Math.cos(u.a) * d, u.y + Math.sin(u.a) * d, -190); m.material.uniforms.uA.value = Math.sin(Math.min(1, u.t) * Math.PI); if (u.t >= 1) { m.material.uniforms.uA.value = 0; u.wait = 3 + Math.random() * 8; } } };
}
