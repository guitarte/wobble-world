// What each world looks like and what moves in it. Positions are in stage units: x right, y up,
// z toward the players' camera; the floor is at y -3.7 and the stage is around z 0.
//   sky [top, middle, horizon, below]   look: the light that falls on heroes and props
//   clouds [picture 0-7, angle across, height, width, 1|-1 mirrored, drift speed, haze 0-1]
import * as THREE from 'three';
import { sceneToon } from './toon.js';
import { FL, BEHIND, between, sprouts, drift, flappers, hash } from './world.js';

const std = sceneToon;
const mesh = (g, m, at, s) => { const o = new THREE.Mesh(g, m); if (at) o.position.set(...at); if (s) o.scale.set(...s); return o; };
const ringOut = (inner, outer, zs) => (a, b) => { const th = (a - 0.5) * 2, z = zs[0] + (zs[1] - zs[0]) * b, side = th < 0 ? -1 : 1; return [side * (inner + Math.abs(th) * (outer - inner)), z]; };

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
};
const HUB = [20, 11.3, -55.2];

// a striped hot-air balloon with a basket
function loft(a, b) {
  const B = new THREE.Group(), P = []; for (let i = 0; i <= 20; i++) { const u = i / 20, y = 1.25 - u * 2.5, r = u < 0.58 ? Math.sqrt(Math.max(0, 1 - (y / 1.25) ** 2)) * 1.12 : 1.12 * Math.pow(Math.max(0, 1 - (u - 0.55) / 0.52), 0.72) * 0.98; P.push(new THREE.Vector2(Math.max(0.001, r), y)); }
  const g = new THREE.LatheGeometry(P, 32).toNonIndexed(); g.computeVertexNormals(); const src = new THREE.LatheGeometry(P, 32), n = src.toNonIndexed(); g.setAttribute('normal', n.attributes.normal); const col = [], p = g.attributes.position, A = new THREE.Color(a), Bc = new THREE.Color(b);
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, s = Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * 16 + 1e-4) % 4 < 2 ? A : Bc; for (let k = 0; k < 3; k++) col.push(s.r, s.g, s.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); B.add(new THREE.Mesh(g, std(0xffffff, { vertexColors: true })));
  const bk = std(0x9a6238); B.add(mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.30, 12), bk, [0, -1.95, 0])); for (const s of [-1, 1]) { const r = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.75, 4), bk, [s * 0.2, -1.5, 0]); r.rotation.z = s * 0.12; B.add(r); } return B;
}
