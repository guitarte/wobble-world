// Jelly Jam: pop drifting jellies with any part of your body. Combos, gold
// jellies, giant jellies that split, a rainbow jelly that starts a frenzy,
// spiky urchins to avoid, and King Jelly, who shows up for the finale.
import * as THREE from 'three';
import { toonMat, inkMat, inked, shadeOf, INK } from '../toon.js';
import { bellG, armsG, starG, face, cutout } from '../props.js';

const INKW = inkMat(0.036, INK, true);
const spike = new THREE.ConeGeometry(0.15, 0.72, 12); spike.translate(0, 0.32, 0);
const COLORS = [0xff6fa8, 0x4fd8ff, 0xa97bff, 0x5df0a0, 0xff9a4d];
const rnd = (a, b) => a + Math.random() * (b - a);
const hex = (c) => '#' + new THREE.Color(c).getHexString();
const INKS = inkMat(0.045), INK_BIG = inkMat(0.06);

const crownG = () => cutout('crown', (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(-0.56, 0.42); s.lineTo(-0.28, 0.2); s.lineTo(0, 0.56); s.lineTo(0.28, 0.2); s.lineTo(0.56, 0.42); s.lineTo(0.5, 0); s.closePath(); return s; })(), 0.2, 0.04);
export function makeJelly(type) {
  const g = new THREE.Group(), king = type === 'king', gold = type === 'gold';
  const color = gold ? 0xffc824 : king ? 0xb04dff : type === 'rainbow' ? 0xffffff : COLORS[Math.floor(Math.random() * COLORS.length)];
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5), ink = king ? INK_BIG : INKS;
  const mat = toonMat(color, { rim: 0xffffff, rimAmt: 0.8, spec: 1 }), light = toonMat(pale, { wave: true, spec: 0 }), frill = toonMat(pale, { spec: 0 });
  const arms = inked(armsG(king ? 11 : 7), light, INKW); arms.position.y = -0.28; g.add(arms);
  const under = inked(bellG(), frill, ink); under.scale.set(0.84, 0.7, 0.84); under.position.y = -0.34; under.rotation.y = 0.35; g.add(under);
  const bell = inked(bellG(), mat, ink); bell.scale.set(1, 1.12, 1); bell.position.y = -0.22; g.add(bell);
  for (const [x, y, s] of [[0.42, 0.55, 0.10], [0.62, 0.34, 0.06], [0.22, 0.72, 0.055]]) { const d = new THREE.Mesh(spotG, frill); d.scale.setScalar(s); d.position.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - (y + 0.22) ** 2 / 1.25)) - 0.02); g.add(d); }
  const f = face(g, 0.98, 0.27, king ? 0.80 : 0.82, king ? 'angry' : gold ? 'wow' : pickMood(), 0.44, king ? '#ff4d8d' : gold ? '#ff8a1e' : '#3a8bff');
  if (gold) { const st = inked(starG(), frill, INKS); st.scale.setScalar(0.3); st.position.set(0, 1.02, 0.1); g.add(st); }
  if (king) {
    const m = toonMat(0xffc824), c = inked(crownG(), m, INKS); c.position.set(0, 0.74, 0.12); c.rotation.x = -0.1; c.scale.setScalar(1.05); g.add(c);
    for (const [x, col] of [[-0.3, 0x23c8ff], [0, 0xff4d6d], [0.3, 0x23c8ff]]) { const j = inked(spotG, toonMat(col), INK_THIN); j.scale.setScalar(x ? 0.06 : 0.085); j.position.set(x, 0.86, 0.27); g.add(j); }
  }
  g.userData = { mat, light, frill, color, face: f, dome: bell };
  return g;
}
const spotG = new THREE.SphereGeometry(1, 16, 12), INK_THIN = inkMat(0.026);
const pickMood = () => (Math.random() < 0.3 ? 'glad' : 'happy');
function makeUrchin() {
  const g = new THREE.Group(), m = toonMat(0x4a2378, { rim: 0xff4f7d, spec: 0 }), tip = toonMat(0xff4f7d);
  // two rings of spines and a crest, evenly spread, so it reads as a spiky ball from any turn
  for (let i = 0; i < 26; i++) { const u = 1 - (i + 0.5) / 26 * 1.5, r = Math.sqrt(Math.max(0, 1 - u * u)), a = i * 2.39996; const s = inked(spike, i % 3 ? m : tip, INKS), v = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, u * 0.72 - 0.16).normalize(); if (v.z > 0.72) continue; s.position.copy(v).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(UP, v); s.scale.y = 0.85 + (i % 4) * 0.12; g.add(s); }
  const body = inked(spotG, m, INKS); body.scale.setScalar(0.64); g.add(body);
  const f = face(g, 0.65, 0.02, 0.6, 'angry', 0.44, '#ff3d6a');
  g.userData = { color: 0xff4f7d, face: f, mat: m, spin: g.children.slice(0, -2) };
  return g;
}
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(0xffffff);
const POPS = ['POP!', 'BLOOP!', 'SPLISH!', 'PLOP!'];

export class JellyJam {
  static id = 'jelly'; static title = 'Jelly Jam'; static blurb = 'Pop the jellies, dodge the spiky ones'; static icon = 'jelly';
  static colors = ['#25d6c8', '#0c69ad']; static theme = 'reef'; static music = 'jelly'; static stars = [1500, 3500, 6000]; static ar = true;
  static howto = ['Pop jellies with your hands, feet or head', 'Keep popping to build a combo', 'Stay away from the spiky urchins', 'Punch King Jelly when he shows up!'];

  constructor(app) {
    this.app = app; this.items = []; this.time = 75; this.done = false; this.spawnT = 0; this.elapsed = 0; this.frenzy = 0;
    this.combo = [0, 0, 0, 0]; this.comboT = [0, 0, 0, 0]; this.stun = [0, 0, 0, 0]; this.rainbowAt = [20, 42]; this.hurry = false; this.king = null; this.kingAt = 52; this.kingDone = false;
  }
  start() { this.app.hud.setTimer(this.time); }

  spawn(type, x, y, small) {
    const urchin = type === 'urchin';
    const mesh = urchin ? makeUrchin() : makeJelly(type); this.app.root.add(mesh);
    const k = this.app.ws, r = (small ? 0.42 : type === 'king' ? 1.75 : type === 'big' ? 1.2 : type === 'gold' ? 0.52 : urchin ? 0.7 : rnd(0.6, 0.78)) * k; // in mirror mode everything is sized to the players
    const players = this.app.players;
    if (x === undefined) {
      const w = this.app.tracker.playHalf - 0.6; x = rnd(-w, w);
      if (players.length && Math.random() < 0.65) { const p = players[Math.floor(Math.random() * players.length)]; x = THREE.MathUtils.clamp(p.j.hipC.x + rnd(-3.2, 3.2) * k, -w, w); }
      // they pop up out of the sand in a puff, rather than sliding up through the floor
      y = this.app.ground + r * 0.35; this.app.fx.dust({ x, y: this.app.ground, z: 0.1 }, k * 1.1, 0xbff5ee);
    }
    const sp = (type === 'gold' ? 2.9 : type === 'big' ? 1.1 : rnd(1.3, 2.1)) * (1 + this.elapsed / 120) * (0.5 + 0.5 * k);
    const it = { mesh, type, x, y, r, vy: sp, vx: small ? rnd(-2, 2) : 0, ph: rnd(0, 6), hp: type === 'big' ? 3 : 1, cool: 0, age: 0, dead: 0, hue: rnd(0, 1), squash: 0 };
    mesh.position.set(x, y, 0); mesh.scale.setScalar(0.01); this.items.push(it); return it;
  }
  bossBar() { const k = this.king; this.app.hud.setStatus(k ? `<span class="bossbar"><b>King Jelly</b><i><u style="width:${Math.max(0, k.hp / k.max * 100).toFixed(0)}%"></u></i></span>` : ''); }

  update(dt, t, players) {
    const { fx, audio, hud } = this.app;
    this.time -= dt; this.elapsed += dt; hud.setTimer(this.time);
    if (this.time <= 10 && !this.hurry) { this.hurry = true; if (!this.king) hud.banner('Hurry!', '#ffc21a', 1); }
    if (this.time <= 0) { if (this.king) hud.setStatus(''); this.done = true; return; }
    if (this.frenzy > 0) { this.frenzy -= dt; if (this.frenzy <= 0 && !this.king) hud.setStatus(''); }
    if (this.rainbowAt.length && this.elapsed > this.rainbowAt[0]) { this.rainbowAt.shift(); this.spawn('rainbow'); }
    if (!this.king && !this.kingDone && this.elapsed > this.kingAt && players.length) {
      const k = this.king = this.spawn('king', 0, 7.5); k.max = k.hp = 14 + players.length * 8; k.vy = 0;
      hud.banner('King Jelly!', '#d59bff', 1.8, 'Punch him as fast as you can'); fx.speedLines(); audio.whoosh(false); audio.cheer(0.8); audio.hype(true); this.bossBar();
    }

    // spawning
    const rate = (1.0 + this.elapsed / 70 * 1.5 + players.length * 0.35) * (this.frenzy > 0 ? 3 : 1) * (this.king ? 0.45 : 1);
    this.spawnT -= dt * rate;
    while (this.spawnT <= 0) {
      this.spawnT += 1; const r = Math.random();
      const type = this.frenzy > 0 ? (r < 0.3 ? 'gold' : 'norm') : (r < 0.1 && this.elapsed > 10 ? 'urchin' : r < 0.18 ? 'gold' : r < 0.25 ? 'big' : 'norm');
      this.spawn(type);
    }

    for (let s = 0; s < 4; s++) { this.stun[s] -= dt; if (this.combo[s] > 0) { this.comboT[s] -= dt; if (this.comboT[s] <= 0) { this.combo[s] = 0; hud.setScore(s, this.app.scores[s], ''); } } }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], m = it.mesh, ud = m.userData;
      if (it.dead > 0) { if (ud.face) ud.face.visible = false; it.dead -= dt * 7; const f = 1 - Math.max(0, it.dead); m.scale.setScalar(it.r * (f < 0.3 ? 1 + f * 0.6 : 1.18 * (1 - f) / 0.7)); // squeezes shut inside its burst
        if (it.dead <= 0) { m.removeFromParent(); this.items.splice(i, 1); } continue; }
      it.age += dt; it.cool -= dt; it.squash = Math.max(0, it.squash - dt * 5);
      const pulse = Math.sin(t * 4 + it.ph), grow = Math.min(1, it.age * 4);
      if (it.type === 'king') { this.updateKing(it, dt, t, players, pulse); continue; }
      it.y += it.vy * dt; it.x += (Math.sin(t * 1.3 + it.ph) * 0.7 + it.vx) * dt; it.vx *= Math.exp(-2 * dt);
      m.position.set(it.x, it.y, 0);
      if (it.type === 'urchin') { m.scale.setScalar(it.r * grow * 1.15); m.rotation.z = Math.sin(t * 1.7 + it.ph) * 0.5; }
      else {
        const q = it.squash;
        m.scale.set(it.r * grow * (1 - pulse * 0.08 + q * 0.2), it.r * grow * (1 + pulse * 0.1 - q * 0.2), it.r * grow); m.rotation.z = Math.sin(t * 1.3 + it.ph) * 0.2;
        if (it.type === 'rainbow') { const c = ud.mat.uniforms.uColor.value.setHSL((t * 0.4 + it.hue) % 1, 0.95, 0.6); ud.mat.uniforms.uShade.value.copy(shadeOf(c)); for (const q of [ud.light, ud.frill]) { q.uniforms.uColor.value.copy(c).lerp(WHITE, 0.5); q.uniforms.uShade.value.copy(shadeOf(q.uniforms.uColor.value)); } }
      }
      if (it.type === 'gold' && Math.random() < dt * 20) fx.spawn(it.x + rnd(-0.4, 0.4), it.y + rnd(-0.4, 0.4), 0.3, 0, -0.5, 0, 0xffd23f, 0.16, 0.5, 0, 1);
      if (it.y > 5.8 + it.r) { m.removeFromParent(); this.items.splice(i, 1); continue; }
      if (it.cool > 0) continue;
      // touch test
      let hitBy = null;
      for (const p of players) {
        if (this.stun[p.slot] > 0) continue; const S = p.rig.S, j = p.j;
        const pts = [[j.haL, 0.36], [j.haR, 0.36], [j.ftL, 0.3], [j.ftR, 0.3], [j.head, 0.5]];
        for (const [pt, pr] of pts) { if (Math.hypot(pt.x - it.x, pt.y - it.y) < it.r * (it.type === 'urchin' ? 0.8 : 1) + pr * S) { hitBy = p; break; } }
        if (hitBy) break;
      }
      if (!hitBy) continue;
      const s = hitBy.slot, pos = { x: it.x, y: it.y, z: 0.5 };
      if (it.type === 'urchin') {
        this.stun[s] = 1.2; this.combo[s] = 0; audio.bad(); fx.shake(0.5); fx.hitstop(0.08); fx.burst(pos, { count: 26, colors: [0xff4f7d, 0x6a2ca0], speed: 8 }); fx.pow(pos, 0xff4f7d, 1.3); fx.word(pos, 'OUCH!', '#fff', '#ff4f7d');
        this.app.addScore(s, -30, { x: it.x, y: it.y - 0.9 }, { text: '-30', color: '#ff7a9a', sub: '' }); this.app.avatars[s]?.ouch(); it.dead = 1; continue;
      }
      it.hp--; it.cool = 0.25;
      if (it.hp > 0) { audio.block(it.hp * 3); fx.burst(pos, { count: 12, color: ud.color, speed: 5 }); fx.pow(pos, 0xffffff, 0.8); it.squash = 1; ud.face?.userData.mood('ouch'); it.vy += 0.6; it.r *= 0.92; this.app.addScore(s, 5, pos, { cls: 'small' }); continue; }
      this.combo[s]++; this.comboT[s] = 2.2; const c = this.combo[s]; const mult = Math.min(5, 1 + Math.floor(c / 5)) * (this.frenzy > 0 ? 2 : 1);
      const base = it.type === 'gold' ? 50 : it.type === 'big' ? 30 : it.type === 'rainbow' ? 100 : 10;
      this.app.addScore(s, base * mult, pos, { sub: mult > 1 ? 'x' + mult : '', cls: it.type === 'norm' ? '' : 'big', color: it.type === 'gold' ? '#ffd23f' : undefined });
      if (c % 5 === 0) { fx.word({ x: hitBy.j.head.x, y: hitBy.j.head.y + 1.5 }, c + ' COMBO!', '#fff', hitBy.css); audio.ding(79 + Math.min(12, c / 5 * 2)); }
      if (it.type === 'gold') { audio.gold(); fx.word(pos, 'KA-CHING!', '#ffd23f', '#fff'); } else audio.pop(Math.min(10, c - 1));
      if (it.type === 'big') { fx.word(pos, 'SPLAT!', '#fff', hex(ud.color)); fx.hitstop(0.06); }
      else if (it.type === 'norm' && Math.random() < 0.22) fx.word(pos, POPS[Math.floor(Math.random() * POPS.length)], '#fff', hex(ud.color)).classList.add('small');
      fx.pow(pos, ud.color, it.r * 1.5);
      fx.burst(pos, { count: it.type === 'norm' ? 16 : 36, colors: [ud.color, 0xffffff], speed: 7, size: 0.26 }); fx.ring(pos, ud.color, it.r * 2.4, 0.4); fx.shake(it.type === 'norm' ? 0.05 : 0.2);
      if (it.type === 'big') for (let k = 0; k < 3; k++) { const n = this.spawn('norm', it.x + rnd(-0.5, 0.5), it.y + rnd(-0.3, 0.5), true); n.cool = 0.5; n.vx = (k - 1) * 3; n.vy = 2.4; }
      if (it.type === 'rainbow') { this.frenzy = 7; hud.banner('Jelly frenzy!', '#7fe3ff', 1.5, 'Double points'); if (!this.king) hud.setStatus('Frenzy! x2'); audio.cheer(1.2); fx.confetti(pos, 50); fx.speedLines(); }
      it.dead = 1;
    }
  }

  // The boss floats above the players and takes a hit from every fast punch.
  updateKing(it, dt, t, players, pulse) {
    const { fx, audio, hud } = this.app, m = it.mesh, ud = m.userData, q = it.squash;
    it.x += (Math.sin(t * 0.7) * 3.6 - it.x) * Math.min(1, dt * 1.5); it.y += (1.9 + Math.sin(t * 1.1) * 0.6 - it.y) * Math.min(1, dt * 1.6);
    m.position.set(it.x + (Math.random() - 0.5) * q * 0.15, it.y, -0.3);
    m.scale.set(it.r * (1 + q * 0.18 - pulse * 0.05), it.r * (1 - q * 0.2 + pulse * 0.06), it.r); m.rotation.z = Math.sin(t * 1.3) * 0.12;
    ud.face.userData.mood(q > 0.3 ? 'ouch' : 'angry'); ud.mat.uniforms.uFlash.value = ud.light.uniforms.uFlash.value = q > 0.75 ? 0.5 : 0;
    for (const p of players) for (let h = 0; h < 2; h++) {
      const hd = p.rig.hands[h]; if (it.cool > 0 || it.hp <= 0 || Math.hypot(hd.x - it.x, hd.y - it.y) > it.r + 0.3 * p.rig.S || p.rig.handVel[h].length() < 2.2 * p.rig.S) continue;
      const pos = { x: (hd.x + it.x) / 2, y: (hd.y + it.y) / 2, z: 0.6 };
      it.hp--; it.cool = 0.13; it.squash = 1; audio.block(12 - (it.hp % 6)); fx.pow(pos, 0xffd23f, 0.9); fx.burst(pos, { count: 10, colors: [0xd59bff, 0xffffff], speed: 6 }); fx.shake(0.12);
      this.app.addScore(p.slot, 15, pos, { cls: 'small', cheer: 0.3 }); this.app.avatars[p.slot]?.focus(0.6); this.bossBar();
      if (it.hp % 6 === 0 && it.hp > 0) { fx.word(pos, ['BAM!', 'BIFF!', 'WHAM!'][(it.hp / 6) % 3], '#fff', '#ff4d6d'); const n = this.spawn('gold', it.x + rnd(-1, 1), it.y - 1, true); n.vy = 1.5; n.cool = 0.4; }
      if (it.hp <= 0) {
        const c = { x: it.x, y: it.y, z: 0.5 }; fx.hitstop(0.12); fx.speedLines(); fx.shake(0.9); fx.flash(0.2); audio.smash(); audio.cheer(1.5); audio.fanfare();
        fx.word(c, 'KA-POW!', '#ffd23f', '#ff4d6d'); fx.confetti(c, 90); fx.burst(c, { count: 70, colors: [0xb04dff, 0xffd23f, 0xffffff], speed: 12, size: 0.34 }); fx.ring(c, 0xffd23f, 6, 0.6);
        this.app.addScore(p.slot, 300, { x: it.x, y: it.y + 1.2 }, { cls: 'big', color: '#ffd23f', cheer: 1 });
        for (const o of players) if (o !== p) this.app.addScore(o.slot, 150, { x: o.j.head.x, y: o.j.head.y + 1.3 }, { text: 'Team bonus +150', cls: 'small', cheer: 1 });
        for (let k = 0; k < 6; k++) { const n = this.spawn('gold', it.x + rnd(-1.5, 1.5), it.y + rnd(-1, 1), true); n.vx = rnd(-4, 4); n.vy = rnd(0.5, 2.5); n.cool = 0.5; }
        this.king = null; this.kingDone = true; this.frenzy = Math.max(this.frenzy, 6); hud.setStatus('Frenzy! x2'); hud.banner('King Jelly popped!', '#ffd23f', 1.6, 'Jelly frenzy: double points'); it.dead = 1;
      }
    }
  }

  lookTarget(p) { let best = null, bd = 1e9; for (const it of this.items) { const d = Math.hypot(it.x - p.j.head.x, it.y - p.j.head.y); if (d < bd) { bd = d; best = it; } } return best; }

  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    const sx = bot.x, sy = bot.floor + bot.h * 0.8, reach = bot.h * 0.36;
    if (this.king && this.king.y < 3.6) { // run under the king and punch upward with both fists in turn
      const k = this.king, up = Math.sin(t * 13 + i) > 0;
      const bx = k.x + (i - 1) * 1.7; return { x: bx, hands: [{ x: bx - 0.4, y: up ? k.y - 0.4 : sy - 0.4 }, { x: bx + 0.4, y: up ? sy - 0.4 : k.y - 0.4 }], handSpeed: 14 };
    }
    const cands = this.items.filter(it => it.type !== 'urchin' && it.type !== 'king' && !it.dead && it.y > bot.floor && it.y < bot.floor + bot.h * 1.25).map(it => ({ it, d: Math.hypot(it.x - sx, it.y - sy) })).sort((a, b) => a.d - b.d);
    const hands = [null, null]; let goX;
    for (const c of cands) { if (c.d > reach + 0.6) { if (goX === undefined && Math.abs(c.it.x - bot.home) < 5) goX = c.it.x; continue; } const side = c.it.x >= sx ? 1 : 0; if (!hands[side]) hands[side] = { x: c.it.x, y: c.it.y }; }
    return { hands, x: goX ?? bot.x, handSpeed: 9 };
  }
  dispose() { for (const it of this.items) it.mesh.removeFromParent(); }
}
