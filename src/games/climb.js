// Cloud Climb: everyone gets a climbing wall of their own. Reach up to the glowing
// hold, grab it, and pull it down to haul yourself up. Left, right, left, right:
// every metre scores, gold holds give extra, and the little rain clouds overhead
// drop splashes that slide you back down if you do not lean out of the way.
import * as THREE from 'three';
import { toonMat } from '../toon.js';
import { sculpt, smin, halo, Ring, rbox, stormCloud } from '../props.js';
import { rnd, clamp, GEO, INKS, INK_THIN, inked } from './kit.js';

const MATS = new Map(); // one material per colour, shared by everything this game spawns
const tm = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, toonMat(c, o)); return MATS.get(k); };
const WALL_H = 18, WALL_MID = 3, TILE = 6, SUMMIT = 25;
const HOLD_COLS = [0xff5a78, 0x22d3c5, 0xffc531, 0x9d6bff, 0xff9248, 0x6fd934];

// The wall: big faceted panels in the climber's own colour, bolted to a frame, drawn once per lane.
export function wallTex(color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'), base = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.16);
  const css = (k, to = 0x2a1a5a) => { const q = base.clone(); return '#' + (k > 0 ? q.lerp(new THREE.Color(0xffffff), k) : q.lerp(new THREE.Color(to), -k)).getHexString(); };
  let s = 11; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  // a grid of knocked-about points, split into triangles that each face the light a little differently
  const NX = 4, NY = 8, P = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) P.push([i / NX * 512 + (i % NX ? (r() - 0.5) * 70 : 0), j / NY * 1024 + (j % NY ? (r() - 0.5) * 64 : 0), r()]);
  for (let i = 0; i <= NX; i++) P[NY * (NX + 1) + i] = [P[i][0], 1024, P[i][2]]; // top and bottom meet
  const tri = (a, b, d) => { const h = [P[a], P[b], P[d]], ux = h[1][0] - h[0][0], uy = h[1][1] - h[0][1], uz = (h[1][2] - h[0][2]) * 120, vx = h[2][0] - h[0][0], vy = h[2][1] - h[0][1], vz = (h[2][2] - h[0][2]) * 120; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) * Math.sign(nz || 1); nx /= l; ny /= l; nz /= l;
    const lit = -nx * 0.44 - ny * 0.7 + nz * 0.56, k = Math.round(Math.max(-0.55, Math.min(0.5, (lit - 0.52) * 1.5)) * 8) / 8; x.fillStyle = x.strokeStyle = css(k); x.lineWidth = 1.5; x.beginPath(); h.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](q[0], q[1])); x.closePath(); x.fill(); x.stroke(); };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; if ((i + j) % 2) { tri(a, b, e); tri(a, e, d); } else { tri(a, b, d); tri(b, e, d); } }
  // a light edge along each fold, the seams between panels, and threaded holes with their little shadows
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.20)'; x.beginPath(); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = P[j * (NX + 1) + i], b = P[j * (NX + 1) + i + 1]; x.moveTo(a[0], a[1] + 2); x.lineTo(b[0], b[1] + 2); } x.stroke();
  for (const [ox, col, w] of [[2, 'rgba(255,255,255,.28)', 4], [0, 'rgba(26,15,46,.62)', 4]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let y = 0; y <= 1024; y += 256) { x.moveTo(0, y + ox); x.lineTo(512, y + ox); } x.moveTo(256 + ox, 0); x.lineTo(256 + ox, 1024); x.stroke(); }
  for (let y = 32; y < 1024; y += 64) for (let q = 0; q < 8; q++) { const px = 32 + q * 64, py = y + (q % 2 ? 0 : 32); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(px + 1, py + 2, 5.5, 0, 7); x.fill(); x.fillStyle = 'rgba(26,15,46,.72)'; x.beginPath(); x.arc(px, py, 4.6, 0, 7); x.fill(); }
  // chalk where hands have been
  for (let i = 0; i < 16; i++) { const px = r() * 512, py = 60 + r() * 900, g = x.createRadialGradient(px, py, 2, px, py, 46); g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - 46, py - 46, 92, 92); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// resin holds: a jug, a sloper and a pinch, each with its bolt
const HOLDS = [() => sculpt('jug', (x, y, z) => { let d = smin(Math.hypot(x / 1.2, (y + 0.04) / 0.8, z / 0.8) - 0.40, Math.hypot(x / 1.35, (y - 0.12) / 0.62, (z - 0.12) / 0.7) - 0.30, 0.16); return -smin(-d, Math.hypot(x / 1.5, (y - 0.32) / 0.7, (z - 0.24)) - 0.16, 0.08) * 0.7; }, { lon: 48, lat: 30, R: 0.9 }),
  () => sculpt('sloper', (x, y, z) => (Math.hypot(x / 1.15, y / 0.95, z / 0.7) - 0.42 - 0.03 * Math.sin(x * 9 + y * 5) - 0.02 * Math.sin(y * 11)) * 0.7, { lon: 48, lat: 30, R: 0.9 }),
  () => sculpt('pinch', (x, y, z) => smin(Math.hypot((x + 0.16) / 0.9, (y + 0.05) / 1.05, z / 0.8) - 0.30, Math.hypot((x - 0.20) / 0.8, (y - 0.06) / 1.0, z / 0.8) - 0.26, 0.10) * 0.75, { lon: 48, lat: 30, R: 0.9 })];
// the ones nobody needs: scattered over one tile of wall and repeated all the way up
export function scatterHolds() {
  const g = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1); let s = 5; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  HOLD_COLS.forEach((col, i) => { const geo = HOLDS[i % 3](), n = 3, reps = 5, a = new THREE.InstancedMesh(geo, tm(col, { rim: 0xffffff }), n * reps), b = new THREE.InstancedMesh(geo, INK_THIN, n * reps); let k = 0;
    for (let q = 0; q < n; q++) { const x = (r() - 0.5) * 0.86 * 2.7 * 1.28, y = ((i + q * 6) / 18 + r() * 0.03) * TILE, sc = 0.34 + r() * 0.22; Q.setFromAxisAngle(Z, (r() - 0.5) * 1.6); for (let e = 0; e < reps; e++) { M.compose(new THREE.Vector3(x, y + (e - 1) * TILE - WALL_H / 2, 0), Q, new THREE.Vector3(sc, sc, sc)); a.setMatrixAt(k, M); b.setMatrixAt(k++, M); } }
    a.frustumCulled = b.frustumCulled = false; g.add(b, a); });
  return g;
}

export function makeHold(gold) {
  const g = new THREE.Group(), color = gold ? 0xffd23f : HOLD_COLS[Math.floor(Math.random() * HOLD_COLS.length)];
  const body = inked(HOLDS[gold ? 1 : Math.floor(Math.random() * 3)](), tm(color, { rim: 0xffffff, rimAmt: 0.8 }), INKS); g.add(body);
  const glow = halo(color, 0.7, 1.1); glow.position.z = -0.2; g.add(glow);
  if (gold) { const st = inked(GEO.star, tm(0xffffff), INK_THIN); st.scale.setScalar(0.22); st.position.set(0, 0, 0.30); g.add(st); }
  else { const b = inked(GEO.cyl, tm(0xc9d0e8), INK_THIN); b.rotation.x = Math.PI / 2; b.scale.set(0.06, 0.05, 0.06); b.position.set(0, -0.06, 0.29); g.add(b); }
  const ring = new Ring(gold ? 0xffd23f : 0xffffff, { w: 0.13, look: 1 }); ring.scale.setScalar(0.62); ring.position.z = -0.05; g.add(ring);
  g.userData = { halo: ring, color }; return g;
}

const makeRainCloud = () => { const g = stormCloud(INKS, tm(0xb9c4e8, { rim: 0xffffff, rimAmt: 0.7, spec: 0 }), 'sleepy'); g.children[0].scale.setScalar(0.8); g.userData.face.scale.multiplyScalar(0.8); g.userData.face.position.z = 0.64; return g; };
function makeDrop() {
  const g = new THREE.Group(), m = tm(0x4fb8ff, { rim: 0xffffff, rimAmt: 0.9 });
  const b = inked(GEO.sph, m, INK_THIN); b.scale.set(0.22, 0.26, 0.22); g.add(b);
  const tip = inked(GEO.cone, m, INK_THIN); tip.scale.set(0.16, 0.26, 0.16); tip.position.y = 0.12; g.add(tip);
  return g;
}

export class CloudClimb {
  static id = 'climb'; static title = 'Cloud Climb'; static blurb = 'Reach, grab and pull your way up'; static icon = 'climb';
  static colors = ['#4fb8ff', '#6a3bd6']; static theme = 'clouds'; static music = 'climb'; static stars = [1400, 2700, 4000];
  static howto = ['Reach up and grab the glowing hold', 'Pull it down to climb up', 'Gold holds give extra points', 'Lean away from the rain splashes'];

  constructor(app) {
    this.app = app; this.time = 75; this.elapsed = 0; this.done = false; this.rush = false; this.lanes = {}; this.drops = []; this.summits = 0; this.sink = 0;
  }
  start() { this.app.hud.setTimer(this.time); this.app.hud.setStatus('Reach up and grab!'); }

  lane(p) {
    let L = this.lanes[p.slot]; if (L) return L;
    const S = p.rig.S, g = new THREE.Group(); this.app.root.add(g);
    const tex = wallTex(p.color ?? 0x9d6bff); tex.repeat.set(1, WALL_H / TILE);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, WALL_H), new THREE.MeshBasicMaterial({ map: tex })); wall.position.z = -1.2; g.add(wall);
    const extra = scatterHolds(); extra.position.z = -1.12; g.add(extra);
    const frameM = toonMat(0xf4efff, { spec: 0 }), stripe = toonMat(new THREE.Color(p.color ?? 0x9d6bff).getHex(), { spec: 0 });
    const sides = [-1, 1].map(sg => { const b = new THREE.Group(); b.position.z = -1.05; b.add(inked(GEO.box, frameM, INKS)); const bands = new THREE.Group(); for (let i = 0; i < 14; i++) { const q = new THREE.Mesh(GEO.box, stripe); q.scale.set(1.02, 0.75 / WALL_H, 1.04); q.position.y = (i * 1.5 - WALL_H / 2 - 0.75) / WALL_H; bands.add(q); } b.add(bands); b.userData = bands; g.add(b); return b; });
    const ledge = inked(rbox(1, 1, 1, 0.12), toonMat(0xffc531), INKS); ledge.position.set(0, -WALL_MID - 0.12, -0.5); g.add(ledge);
    const cloud = makeRainCloud(); cloud.position.z = -0.4; cloud.visible = false; g.add(cloud);
    L = this.lanes[p.slot] = { g, ledge, wall, tex, sides, extra, cloud, x: p.j.hipC.x, w: 2.7 * S, climb: 0, best: 0, metres: 0, hold: null, side: 0, grab: -1, lastY: 0, pulled: 0, rainT: rnd(9, 13), cloudT: 0, holds: 0, slip: 0 };
    this.nextHold(p, L); return L;
  }
  nextHold(p, L) {
    const gold = L.holds > 2 && Math.random() < 0.16;
    const mesh = makeHold(gold); this.app.root.add(mesh); mesh.scale.setScalar(0.01);
    L.hold = { mesh, gold, grown: 0, x: 0, y: 0 }; L.grab = -1; L.pulled = L.still = 0; L.holds++;
  }
  metresOf(L, S) { return L.climb / S * 0.6; }

  update(dt, t, players) {
    const { app } = this, { fx, audio, hud } = app, ground = app.ground;
    this.time -= dt; this.elapsed += dt; hud.setTimer(this.time);
    if (this.time <= 0) { this.done = true; return; }
    if (!this.rush && this.time <= 14) { this.rush = true; hud.banner('Sprint to the top!', '#ffd23f', 1.6, 'Double points'); hud.setStatus('Sprint! x2'); fx.speedLines(); audio.hype(true); audio.cheer(1); }
    const X2 = this.rush ? 2 : 1;

    for (const p of players) {
      const L = this.lane(p), S = p.rig.S, j = p.j, s = p.slot;
      // the wall follows its climber along the floor
      L.x += (j.hipC.x - L.x) * Math.min(1, dt * 6); L.w = 2.7 * S;
      L.g.position.set(L.x, ground + WALL_MID, 0); L.wall.scale.x = L.w;
      L.ledge.scale.set(L.w * 0.9, 0.24, 1.6);
      L.sides.forEach((b, i) => { b.scale.set(0.16, WALL_H, 0.2); b.position.x = (i ? 1 : -1) * (L.w / 2 + 0.05); });
      L.slip = Math.max(0, L.slip - dt);
      const shown = L.climb - L.slip * L.slip * 1.2 * S; // a splash slides you down with a little ease
      L.tex.offset.y = shown / TILE; L.extra.position.y = -((shown % TILE) + TILE) % TILE; L.extra.scale.set(L.w / 3.46, 1, 1);
      for (const b of L.sides) b.userData.position.y = -(((shown % 1.5) + 1.5) % 1.5) / WALL_H;

      // the hold: it grows in above the shoulder of the hand whose turn it is
      const H = L.hold, sh = L.side ? j.shR : j.shL, hand = [j.haL, j.haR];
      if (L.grab < 0) {
        H.grown = Math.min(1, H.grown + dt * 4);
        const tx = sh.x + (L.side ? 1 : -1) * 0.15 * S, ty = j.head.y + 0.5 * S;
        H.x += (tx - H.x) * (H.grown < 1 ? 1 : Math.min(1, dt * 5)); H.y += (ty - H.y) * (H.grown < 1 ? 1 : Math.min(1, dt * 5));
        const pulse = 1 + Math.sin(t * 9) * 0.08;
        H.mesh.scale.setScalar(S * (0.3 + 0.7 * H.grown) * pulse); H.mesh.userData.halo.scale.setScalar(0.62 + (Math.sin(t * 6) + 1) * 0.12);
        // either hand may take it (little ones do not always know left from right)
        for (let h = 0; h < 2; h++) {
          if (hand[h].distanceTo(new THREE.Vector3(H.x, H.y, hand[h].z)) < 0.55 * S && hand[h].y > j.chest.y) {
            L.grab = h; L.lastY = hand[h].y; L.pulled = 0; audio.pop(70 + L.holds % 5 * 2); fx.ring({ x: H.x, y: H.y, z: 0.4 }, H.mesh.userData.color, 0.9 * S, 0.25);
            H.mesh.userData.halo.visible = false; app.avatars[s]?.cheer(0.2);
            if (H.gold) { audio.gold(); app.addScore(s, 50 * X2, { x: H.x, y: H.y + 0.5, z: 0.5 }, { color: '#ffd23f', sub: `${L.metres} m` }); fx.burst({ x: H.x, y: H.y, z: 0.4 }, { count: 14, colors: [0xffd23f, 0xffffff], speed: 5, size: 0.2 }); }
            break;
          }
        }
      } else {
        // pulling down hauls you up; the hold stays in the hand
        const hy = hand[L.grab].y, raw = L.lastY - hy, dy = raw > 0.012 * S ? Math.min(raw, 0.6 * S) : 0; L.lastY = hy; // a still hand that only jitters does not climb
        H.x = hand[L.grab].x; H.y = hy; H.mesh.scale.setScalar(S);
        if (dy > 0) { L.climb += dy; L.pulled += dy; if (Math.random() < dy * 8) fx.dust?.({ x: L.x + rnd(-1, 1) * L.w * 0.4, y: ground + 0.1, z: -0.8 }); }
        L.still = dy > 0 ? 0 : (L.still || 0) + dt; const spent = L.still > 0.4 && (L.pulled > 0.3 * S || L.still > 1.2); // an arm that has stopped partway is done too, or the climb would hang there
        if (L.pulled > 1.0 * S || hy < j.hipC.y + 0.1 * S || spent) { // pulled through: let go, and the next hold appears for the other hand
          H.mesh.removeFromParent(); fx.burst({ x: H.x, y: H.y, z: 0.4 }, { count: 6, colors: [H.mesh.userData.color, 0xffffff], speed: 3, size: 0.15 });
          L.side = 1 - L.side; this.nextHold(p, L); audio.tick();
        }
      }
      if (L.grab < 0 && H.grown < 0.05) H.mesh.position.set(H.x, H.y, 0.35); else H.mesh.position.set(H.x, H.y, 0.35);

      // every new metre scores; a summit every 25 m
      const m = Math.floor(this.metresOf(L, S));
      if (m > L.best) {
        const gained = m - L.best; L.best = m; L.metres = m;
        app.addScore(s, 100 * gained * X2, { x: j.head.x, y: j.head.y + 0.9 * S, z: 0.5 }, { sub: `${m} m`, cheer: 0.3 });
        if (m % 5 === 0 && m % SUMMIT !== 0) { audio.ding(76 + (m / 5) % 4 * 3); fx.word({ x: j.head.x, y: j.head.y + 1.4 * S }, `${m} M!`, '#fff', p.css); }
        if (m % SUMMIT === 0) {
          this.summits++; const c = { x: L.x, y: j.head.y + 1.2 * S, z: 0.5 };
          app.addScore(s, 300 * X2, { x: c.x, y: c.y + 0.6 }, { cls: 'big', color: '#ffd23f', sub: `${m} m`, cheer: 1 });
          audio.fanfare(); fx.confetti(c, 60); fx.speedLines(); fx.word(c, 'SUMMIT!', '#ffd23f', p.css); hud.banner(`${p.name || 'Summit'}!`, '#ffd23f', 1.3, 'Over the clouds!', 'low');
        }
      } else L.metres = Math.max(0, Math.floor(this.metresOf(L, S)));

      // rain clouds roll in over the wall and drip on whoever is under them
      if (this.elapsed > 8) {
        L.rainT -= dt;
        if (L.rainT < 1.4 && !L.cloud.visible) { L.cloud.visible = true; L.cloudX = clamp(j.head.x - L.x, -L.w * 0.3, L.w * 0.3); L.cloud.position.y = WALL_H / 2 - WALL_MID + 2; }
        if (L.cloud.visible) {
          const cy = 4.2 - ground - WALL_MID; L.cloud.position.y += (cy - L.cloud.position.y) * Math.min(1, dt * 4); L.cloud.position.x = L.cloudX + Math.sin(t * 3) * 0.05; L.cloud.scale.setScalar(S * 0.9);
          if (L.rainT <= 0) {
            const d = makeDrop(); d.scale.setScalar(S * 1.2); app.root.add(d); const dx = L.x + L.cloudX;
            this.drops.push({ mesh: d, x: dx, y: L.cloud.position.y + ground + WALL_MID - 0.4 * S, vy: 1.5, slot: s }); audio.whoosh(false);
            L.rainT = rnd(4.5, 7.5) * (this.rush ? 0.8 : 1); L.cloudT = 0.8;
          }
        }
        if (L.cloudT > 0) { L.cloudT -= dt; if (L.cloudT <= 0) L.cloud.visible = false; }
      }
    }
    if (!this.rush) { const top = Math.max(0, ...Object.values(this.lanes).map(L => L.best)), goal = (Math.floor(top / SUMMIT) + 1) * SUMMIT, st = top < 1 ? 'Reach up and grab!' : `Next summit: ${goal} m`; if (st !== this.st) { this.st = st; hud.setStatus(st); } }
    // the world sinks away below the climbers, so the whole picture says "up"
    const ls = Object.values(this.lanes); if (ls.length) {
      const avg = ls.reduce((a, L) => a + L.climb, 0) / ls.length;
      this.sink += (Math.min(60, avg * 0.45) - this.sink) * Math.min(1, dt * 2); app.env.sink = this.sink;
    }
    for (const s in this.lanes) if (!players.some(p => p.slot === +s)) { const L = this.lanes[s]; L.g.removeFromParent(); L.hold?.mesh.removeFromParent(); L.tex.dispose(); delete this.lanes[s]; }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.vy += 9 * dt; d.y -= d.vy * dt; d.mesh.position.set(d.x, d.y, 0.3);
      const p = players.find(q => q.slot === d.slot); let gone = d.y < ground;
      if (p && !gone) {
        const S = p.rig.S, j = p.j;
        if (Math.abs(d.x - j.head.x) < 0.5 * S && Math.abs(d.y - j.head.y) < 0.4 * S) {
          const L = this.lanes[d.slot]; gone = true;
          if (L) { const back = 1.4 * S; L.climb = Math.max(0, L.climb - back); L.slip = 0.6; L.metres = Math.floor(this.metresOf(L, S)); }
          audio.bad(); fx.shake(0.25); fx.burst({ x: d.x, y: d.y, z: 0.5 }, { count: 18, colors: [0x4fb8ff, 0xffffff], speed: 6, size: 0.18 }); fx.word({ x: d.x, y: d.y + 0.6 }, 'SPLASH!', '#fff', '#4fb8ff');
          app.avatars[d.slot]?.ouch(); hud.setScore(d.slot, app.scores[d.slot], `${L ? L.metres : 0} m`);
        }
      }
      if (gone) { if (d.y < ground) fx.burst({ x: d.x, y: ground + 0.1, z: 0.4 }, { count: 8, colors: [0x4fb8ff, 0xffffff], speed: 3, size: 0.14 }); d.mesh.removeFromParent(); this.drops.splice(i, 1); }
    }
  }

  results() {
    const best = Math.max(0, ...Object.values(this.lanes).map(L => L.best));
    return { note: `Highest climb: ${best} m${this.summits ? ` · ${this.summits} summit${this.summits > 1 ? 's' : ''}` : ''}` };
  }
  lookTarget(p) { const L = this.lanes[p.slot]; return L?.hold ? { x: L.hold.x, y: L.hold.y } : null; }
  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    const L = this.lanes[p.slot]; if (!L) return {};
    const up = [170, 0], down = [35, 60], rest = [20, 10];
    // reach with the hand whose turn it is, then pull it down; dodge drops by stepping aside
    const drop = this.drops.find(d => d.slot === p.slot && Math.abs(d.x - p.j.head.x) < 0.8 * p.rig.S);
    const x = bot.home + (drop ? (drop.x > p.j.head.x ? -1.4 : 1.4) : 0);
    const slow = Math.sin(t * 3.2 + i * 1.7) > 0.1, want = L.grab < 0 ? (slow ? up : rest) : down, arms = L.side ? [rest, want] : [want, rest];
    return { x, arms };
  }
  dispose() {
    this.app.env.sink = 0;
    for (const s in this.lanes) { const L = this.lanes[s]; L.g.removeFromParent(); L.hold?.mesh.removeFromParent(); L.tex.dispose(); }
    for (const d of this.drops) d.mesh.removeFromParent();
  }
}
