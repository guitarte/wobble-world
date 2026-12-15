// Cloud Climb: everyone gets a climbing wall of their own. Reach up to the glowing
// hold, grab it, and pull it down to haul yourself up. Left, right, left, right:
// every metre scores, gold holds give extra, and the little rain clouds overhead
// drop splashes that slide you back down if you do not lean out of the way.
import * as THREE from 'three';
import { toonMat, sceneToon } from '../toon.js';
import { rnd, clamp, GEO, INKS, INK_THIN, whiteM, flat, inked, addFace } from './kit.js';

const MATS = new Map(); // one material per colour, shared by everything this game spawns
const tm = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, toonMat(c, o)); return MATS.get(k); };
const WALL_H = 18, WALL_MID = 3, TILE = 6, SUMMIT = 25;
const HOLD_COLS = [0xff5a78, 0x22d3c5, 0xffc531, 0x9d6bff, 0xff9248, 0x6fd934];

let WALL_TEX = null;
function wallTex() {
  if (WALL_TEX) return WALL_TEX;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#fff4e4'; x.fillRect(0, 0, 256, 512);
  // panels of a playground climbing wall, bolted together
  x.strokeStyle = 'rgba(160, 110, 150, 0.45)'; x.lineWidth = 4;
  for (let y = 0; y <= 512; y += 128) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); }
  x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 512); x.stroke();
  x.fillStyle = 'rgba(120, 80, 130, 0.5)'; for (let y = 8; y < 512; y += 64) for (let xx = 16; xx < 256; xx += 56) { x.beginPath(); x.arc(xx, y, 3, 0, 7); x.fill(); }
  // little painted holds that you do not need, for the look of it
  const cols = ['#ff7a95', '#4fe0d4', '#ffd45a', '#b48cff', '#ffab6a', '#8fe35a'];
  let s = 7; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 22; i++) {
    const px = 18 + r() * 220, py = 14 + r() * 484, w = 10 + r() * 12, h = 8 + r() * 9;
    x.fillStyle = cols[i % 6]; x.strokeStyle = '#2a1a4a'; x.lineWidth = 4;
    x.beginPath(); x.ellipse(px, py, w, h, r() * 3, 0, 7); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.ellipse(px - w * 0.3, py - h * 0.35, w * 0.3, h * 0.2, 0, 0, 7); x.fill();
  }
  WALL_TEX = new THREE.CanvasTexture(c); WALL_TEX.colorSpace = THREE.SRGBColorSpace; WALL_TEX.wrapS = WALL_TEX.wrapT = THREE.RepeatWrapping;
  return WALL_TEX;
}

function makeHold(gold) {
  const g = new THREE.Group(), color = gold ? 0xffd23f : HOLD_COLS[Math.floor(Math.random() * HOLD_COLS.length)];
  const m = tm(color, { rim: 0xffffff, rimAmt: 0.8 });
  const body = inked(GEO.sph, m, INKS); body.scale.set(0.42, 0.3, 0.26); g.add(body);
  const shine = new THREE.Mesh(GEO.disc, whiteM); shine.scale.set(0.12, 0.06, 1); shine.position.set(-0.12, 0.13, 0.27); g.add(shine);
  if (gold) { const st = inked(GEO.star, tm(0xffffff), INK_THIN); st.scale.setScalar(0.18); st.position.set(0, 0, 0.27); g.add(st); }
  const halo = new THREE.Mesh(GEO.ring, flat(gold ? 0xffd23f : 0xffffff, { transparent: true, opacity: 0.9, depthWrite: false })); halo.scale.setScalar(0.62); halo.position.z = -0.05; g.add(halo);
  g.userData = { halo, color }; return g;
}

function makeRainCloud() {
  const g = new THREE.Group(), m = tm(0xb9c4e8, { rim: 0xffffff, rimAmt: 0.7 });
  for (const [x, y, s] of [[-0.45, 0, 0.42], [0, 0.15, 0.55], [0.45, 0, 0.42]]) { const b = inked(GEO.sph, m, INKS); b.scale.set(s, s * 0.85, s * 0.7); b.position.set(x, y, 0); g.add(b); }
  addFace(g, 0.4, 0.05, 0.7, 'sleepy'); return g;
}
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
    this.wallMat = new THREE.MeshBasicMaterial({ map: wallTex() }); // shared look, each lane gets its own copy of the texture to scroll
  }
  start() { this.app.hud.setTimer(this.time); this.app.hud.setStatus('Reach up and grab!'); }

  lane(p) {
    let L = this.lanes[p.slot]; if (L) return L;
    const S = p.rig.S, g = new THREE.Group(); this.app.root.add(g);
    const tex = wallTex().clone(); tex.needsUpdate = true; tex.repeat.set(1, WALL_H / TILE);
    const tint = new THREE.Color(p.color ?? 0xffffff).lerp(new THREE.Color(0xffffff), 0.72);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, WALL_H), new THREE.MeshBasicMaterial({ map: tex, color: tint })); wall.position.z = -1.2; g.add(wall);
    const frameM = sceneToon(new THREE.Color(p.color ?? 0x9d6bff).getHex());
    const sides = [-1, 1].map(sg => { const b = inked(GEO.box, frameM, INKS); b.position.z = -1.1; g.add(b); return b; });
    const ledge = inked(GEO.box, sceneToon(0xffc531), INKS); ledge.position.set(0, -WALL_MID - 0.12, -0.5); g.add(ledge);
    const cloud = makeRainCloud(); cloud.position.z = -0.4; cloud.visible = false; g.add(cloud);
    L = this.lanes[p.slot] = { g, ledge, wall, tex, sides, frameM, cloud, x: p.j.hipC.x, w: 2.7 * S, climb: 0, best: 0, metres: 0, hold: null, side: 0, grab: -1, lastY: 0, pulled: 0, rainT: rnd(9, 13), cloudT: 0, holds: 0, slip: 0 };
    this.nextHold(p, L); return L;
  }
  nextHold(p, L) {
    const gold = L.holds > 2 && Math.random() < 0.16;
    const mesh = makeHold(gold); this.app.root.add(mesh); mesh.scale.setScalar(0.01);
    L.hold = { mesh, gold, grown: 0, x: 0, y: 0 }; L.grab = -1; L.pulled = 0; L.holds++;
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
      L.tex.offset.y = shown / TILE;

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
        if (L.pulled > 1.0 * S || hy < j.hipC.y + 0.1 * S) { // pulled through: let go, and the next hold appears for the other hand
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
      const avg = ls.reduce((a, L) => a + L.climb, 0) / ls.length, g = app.env.groups[app.env.name];
      this.sink += (Math.min(60, avg * 0.45) - this.sink) * Math.min(1, dt * 2); if (g) g.position.y = -this.sink;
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
    const x = drop ? bot.x + (drop.x > p.j.head.x ? -1.4 : 1.4) : bot.x;
    const slow = Math.sin(t * 3.2 + i * 1.7) > 0.1, want = L.grab < 0 ? (slow ? up : rest) : down, arms = L.side ? [rest, want] : [want, rest];
    return { x, arms };
  }
  dispose() {
    const g = this.app.env.groups[this.app.env.name]; if (g) g.position.y = 0; for (const k in this.app.env.groups) this.app.env.groups[k].position.y = 0;
    for (const s in this.lanes) { const L = this.lanes[s]; L.g.removeFromParent(); L.hold?.mesh.removeFromParent(); L.tex.dispose(); }
    for (const d of this.drops) d.mesh.removeFromParent();
  }
}
