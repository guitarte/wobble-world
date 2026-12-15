// Toss Fair: a fairground shooting gallery where your arm is the launcher. Fling a hand
// fast (overarm or underarm) and a water balloon in your colour flies off the way you
// swung, out to the cardboard critters gliding along the rails at the back. Far rows
// score more, the gold star scores most, and knocking the grumpy cloud costs points.
import * as THREE from 'three';
import { toonMat, sceneToon } from '../toon.js';
import { rnd, pick, clamp, GEO, INKS, INK_THIN, whiteM, flat, inked, addFace } from './kit.js';

const MATS = new Map(); // one material per colour, shared by everything this game spawns
const tm = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, toonMat(c, o)); return MATS.get(k); };
const ROWS = [{ z: -7, y: 1.0, speed: 1.6, pts: 50 }, { z: -11, y: 2.8, speed: -2.2, pts: 100 }];
const G_ACC = 11, FLIGHT_VZ = -15;

function makeCritter(type) {
  const g = new THREE.Group(), stick = inked(GEO.box, sceneToon(0x8a5a3a), INK_THIN); stick.scale.set(0.12, 1.4, 0.08); stick.position.y = -0.9; g.add(stick);
  const card = new THREE.Group(); g.add(card);
  if (type === 'duck') {
    const m = tm(pick([0xffd23f, 0xffffff, 0x7cf05a]), { rim: 0xffffff, rimAmt: 0.6 });
    const body = inked(GEO.sph, m, INKS); body.scale.set(0.7, 0.42, 0.14); card.add(body);
    const head = inked(GEO.sph, m, INKS); head.scale.set(0.3, 0.3, 0.14); head.position.set(0.42, 0.42, 0); card.add(head);
    const beak = inked(GEO.cone, tm(0xff8a3d), INK_THIN); beak.scale.set(0.11, 0.24, 0.06); beak.rotation.z = -Math.PI / 2; beak.position.set(0.7, 0.4, 0); card.add(beak);
    const eye = new THREE.Mesh(GEO.disc, flat(0x1d1238)); eye.scale.setScalar(0.06); eye.position.set(0.48, 0.5, 0.15); card.add(eye);
  } else if (type === 'can') {
    const m = tm(pick([0xff5a78, 0x22d3c5, 0x9d6bff]), { rim: 0xffffff, rimAmt: 0.6 });
    const can = inked(GEO.cyl, m, INKS); can.scale.set(0.34, 0.7, 0.34); card.add(can);
    const band = new THREE.Mesh(GEO.cyl, whiteM); band.scale.set(0.35, 0.18, 0.35); card.add(band);
    addFace(card, 0.36, 0.12, 0.5, 'wow');
  } else if (type === 'gold') {
    const st = inked(GEO.star, tm(0xffd23f, { rim: 0xffffff, rimAmt: 0.9 }), INKS); st.scale.set(0.62, 0.62, 0.5); card.add(st);
    addFace(card, 0.14, -0.02, 0.6, 'happy');
  } else { // the grumpy cloud: do not hit it
    const m = tm(0x6a6f94, { rim: 0xc9d0ff, rimAmt: 0.6 });
    for (const [x, y, s] of [[-0.35, 0, 0.36], [0, 0.12, 0.46], [0.35, 0, 0.36]]) { const b = inked(GEO.sph, m, INKS); b.scale.set(s, s * 0.85, 0.2); b.position.set(x, y, 0); card.add(b); }
    addFace(card, 0.22, 0.02, 0.7, 'angry');
  }
  g.userData = { card }; return g;
}

function makeBalloon(color) {
  const g = new THREE.Group(), m = tm(color, { rim: 0xffffff, rimAmt: 0.9 });
  const b = inked(GEO.sph, m, INK_THIN); b.scale.set(0.26, 0.3, 0.26); g.add(b);
  const knot = new THREE.Mesh(GEO.cone, m); knot.scale.set(0.07, 0.1, 0.07); knot.position.y = -0.36; knot.rotation.x = Math.PI; g.add(knot);
  const shine = new THREE.Mesh(GEO.disc, whiteM); shine.scale.set(0.05, 0.09, 1); shine.position.set(-0.1, 0.12, 0.27); g.add(shine);
  return g;
}

export class TossFair {
  static id = 'toss'; static title = 'Toss Fair'; static blurb = 'Fling water balloons at the fairground critters'; static icon = 'toss';
  static colors = ['#ff9248', '#2b6fd6']; static theme = 'sunset'; static music = 'toy'; static stars = [1500, 2800, 4200]; static ar = true;
  static howto = ['Swing a hand fast to throw', 'The balloon flies the way you swing', 'Back row and gold star score more', 'Do not soak the grumpy cloud!'];

  constructor(app) {
    this.app = app; this.time = 75; this.elapsed = 0; this.done = false; this.rush = false; this.items = []; this.shots = []; this.cool = {}; this.hits = [0, 0, 0, 0]; this.thrown = [0, 0, 0, 0];
    this.spawnT = [0, 0.8]; this.goldT = 12; this.stage = new THREE.Group(); app.root.add(this.stage);
    // the booth: two striped rails the critters glide along, and a canvas backdrop
    for (const r of ROWS) {
      const rail = inked(GEO.box, sceneToon(0xfff1d6), INKS); rail.scale.set(26, 0.32, 0.4); rail.position.set(0, app.ground + r.y - 0.25 + 0.0, r.z - 0.1); this.stage.add(rail);
      for (let i = -12; i <= 12; i += 2) { const s = new THREE.Mesh(GEO.box, flat(0xff5a78)); s.scale.set(0.9, 0.33, 0.42); s.position.set(i, rail.position.y, rail.position.z); this.stage.add(s); }
      if (app.ar) continue; // in mirror mode the rails float in your room, with no booth hiding it
      const skirt = new THREE.Mesh(GEO.box, sceneToon(r.z < -9 ? 0x2b6fd6 : 0xff9248)); skirt.scale.set(26, r.y + 1.2, 0.2); skirt.position.set(0, app.ground + (r.y - 0.4) / 2 - 0.3, r.z - 0.05); this.stage.add(skirt);
    }
  }
  start() { this.app.hud.setTimer(this.time); this.app.hud.setStatus('Swing to throw!'); }

  spawn(row, type) {
    const r = ROWS[row], mesh = makeCritter(type), dir = Math.sign(r.speed), x = -dir * 13;
    mesh.position.set(x, this.app.ground + r.y + 0.85, r.z); this.stage.add(mesh);
    this.items.push({ mesh, type, row, x, y: mesh.position.y, z: r.z, vx: r.speed * (type === 'gold' ? 1.8 : 1) * (this.rush ? 1.25 : 1), hit: 0, up: 0, r: type === 'gold' ? 0.75 : 0.7 });
  }

  throwFrom(p, h) {
    const { app } = this, S = p.rig.S, j = p.j, hand = h ? j.haR : j.haL, v = p.rig.handVel[h];
    const sp = Math.hypot(v.x, v.y);
    // the swing sets the direction: sideways for aim, and any swing lobs it up a little
    let vx = clamp(v.x / S * 0.55, -6, 6), vy = clamp(4.5 + Math.abs(v.y) / S * 0.12, 4.5, 7.5);
    // a gentle hand on the aim: steer toward the critter the throw was heading for
    const tFar = (z) => (hand.z - z) / -FLIGHT_VZ;
    let best = null, bd = 2.6;
    for (const it of this.items) { if (it.hit) continue; const t = tFar(it.z), lx = hand.x + vx * t, ix = it.x + it.vx * t, d = Math.abs(lx - ix); if (d < bd) { bd = d; best = { it, t, ix }; } }
    if (best) { vx += (best.ix - (hand.x + vx * best.t)) / best.t * 0.8; const want = (best.it.y - hand.y + 0.5 * G_ACC * best.t * best.t) / best.t; vy += (want - vy) * 0.75; }
    const mesh = makeBalloon(p.color); mesh.position.copy(hand); app.root.add(mesh);
    this.shots.push({ mesh, x: hand.x, y: hand.y, z: 0.4, vx, vy, vz: FLIGHT_VZ, slot: p.slot, spin: rnd(-8, 8), css: p.css, color: p.color });
    this.thrown[p.slot]++; app.audio.whoosh(true); app.fx.trail?.({ x: hand.x, y: hand.y, z: 0.5 }, p.color, 0.2);
    if (sp > 0) app.avatars[p.slot]?.cheer(0.15);
  }

  update(dt, t, players) {
    const { app } = this, { fx, audio, hud } = app, ground = app.ground;
    this.time -= dt; this.elapsed += dt; hud.setTimer(this.time);
    if (this.time <= 0) { this.done = true; return; }
    if (!this.rush && this.time <= 14) { this.rush = true; hud.banner('Splash frenzy!', '#ffd23f', 1.6, 'Double points'); hud.setStatus('Frenzy! x2'); fx.speedLines(); audio.hype(true); audio.cheer(1); }
    const X2 = this.rush ? 2 : 1;

    // critters keep coming along both rails; the cloud sneaks in now and then, and the gold star now and again
    for (let r = 0; r < 2; r++) {
      this.spawnT[r] -= dt;
      const want = 3 + players.length + (this.rush ? 2 : 0), here = this.items.filter(it => it.row === r && !it.hit).length;
      if (this.spawnT[r] <= 0 && here < want) { this.spawnT[r] = rnd(0.9, 1.6) * (this.rush ? 0.7 : 1); this.spawn(r, this.elapsed > 8 && Math.random() < 0.16 ? 'cloud' : r ? 'can' : 'duck'); }
    }
    this.goldT -= dt; if (this.goldT <= 0) { this.goldT = rnd(11, 16); this.spawn(1, 'gold'); audio.ding(88); }

    // throws: a fast swing with the hand up by the chest or higher
    for (const p of players) {
      const S = p.rig.S, c = this.cool[p.slot] || (this.cool[p.slot] = [0, 0]);
      for (let h = 0; h < 2; h++) {
        c[h] -= dt; const v = p.rig.handVel[h], hand = h ? p.j.haR : p.j.haL;
        if (c[h] <= 0 && Math.hypot(v.x, v.y) > 3.8 * S && hand.y > p.j.hipC.y + 0.25 * S) { c[h] = 0.5; this.throwFrom(p, h); }
      }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], card = it.mesh.userData.card;
      if (it.hit) { // knocked flat, then gone
        it.hit += dt; card.rotation.x = Math.min(Math.PI / 2, it.hit * 9); if (it.hit > 0.7) { it.mesh.removeFromParent(); this.items.splice(i, 1); } continue;
      }
      it.x += it.vx * dt; it.up = Math.min(1, it.up + dt * 4); it.mesh.position.x = it.x; it.mesh.position.y = it.y - (1 - it.up) * 1.2;
      card.rotation.z = Math.sin(t * 6 + it.x) * 0.08; if (it.type === 'gold') card.rotation.y = t * 2.5;
      if (Math.abs(it.x) > 14) { it.mesh.removeFromParent(); this.items.splice(i, 1); }
    }

    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], pz = s.z; s.vy -= G_ACC * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.z += s.spin * dt; s.mesh.scale.setScalar(1 + Math.min(0.3, (0.4 - s.z) * 0.02));
      let gone = false;
      for (const it of this.items) {
        if (it.hit || pz < it.z || s.z > it.z) continue; // it crosses this row's plane in this step
        if (Math.hypot(s.x - it.x, s.y - it.y) < it.r + 0.3) {
          gone = true; it.hit = 0.001; const pos = { x: it.x, y: it.y, z: it.z + 0.4 };
          fx.burst(pos, { count: 22, colors: [s.color, 0x8fdcff, 0xffffff], speed: 7, size: 0.22 }); fx.ring(pos, s.color, 1.4, 0.3);
          if (it.type === 'cloud') {
            audio.bad(); fx.word(pos, 'GRUMBLE!', '#fff', '#6a6f94'); app.addScore(s.slot, -100, { x: pos.x, y: pos.y + 0.8, z: pos.z }, { text: '-100', color: '#ff7a9a' }); app.avatars[s.slot]?.ouch();
          } else {
            const pts = (it.type === 'gold' ? 300 : ROWS[it.row].pts) * X2; this.hits[s.slot]++;
            if (it.type === 'gold') { audio.gold(); fx.confetti(pos, 40); fx.word(pos, 'JACKPOT!', '#ffd23f', s.css); } else { audio.pop(64 + it.row * 7); fx.word(pos, pick(['SPLOSH!', 'SPLASH!', 'SOAKED!']), '#fff', s.css); }
            app.addScore(s.slot, pts, { x: pos.x, y: pos.y + 0.8, z: pos.z }, { color: it.type === 'gold' ? '#ffd23f' : undefined, cls: it.type === 'gold' ? 'big' : '' });
          }
          break;
        }
      }
      if (!gone && (s.z < -13 || s.y < ground - 0.5)) { gone = true; fx.burst({ x: s.x, y: Math.max(s.y, ground + 0.1), z: s.z }, { count: 8, colors: [s.color, 0xffffff], speed: 3, size: 0.15 }); }
      if (gone) { s.mesh.removeFromParent(); this.shots.splice(i, 1); }
    }
  }

  results() {
    const best = Math.max(0, ...this.hits), thrown = this.thrown.reduce((a, b) => a + b, 0), hit = this.hits.reduce((a, b) => a + b, 0);
    return { note: `Most critters soaked: ${best}${thrown ? ` · ${Math.round(hit / thrown * 100)}% of throws hit` : ''}` };
  }
  lookTarget() { const it = this.items.find(q => !q.hit && q.type === 'gold') || this.items.find(q => !q.hit); return it ? { x: it.x, y: it.y } : null; }
  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    // wind up, then fling: alternate hands
    const ph = (t * 1.3 + i * 0.37) % 1, side = Math.floor(t * 1.3 + i * 0.37) % 2, up = ph < 0.5, arm = up ? [175, 20] : [40, 0], rest = [20, 10];
    return { x: bot.x, arms: side ? [rest, arm] : [arm, rest] };
  }
  dispose() { this.stage.removeFromParent(); for (const it of this.items) it.mesh.removeFromParent(); for (const s of this.shots) s.mesh.removeFromParent(); }
}
