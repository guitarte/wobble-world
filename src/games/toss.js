// Toss Fair: a fairground shooting gallery where your arm is the launcher. Fling a hand
// fast (overarm or underarm) and a water balloon in your colour flies off the way you
// swung, out to the cardboard critters gliding along the rails at the back. Far rows
// score more, the gold star scores most, and knocking the grumpy cloud costs points.
import * as THREE from 'three';
import { toonMat, sceneToon } from '../toon.js';
import { rbox, cutout, stormCloud, balloonG, knotG } from '../props.js';
import { rnd, pick, clamp, GEO, INKS, INK_THIN, inked, addFace } from './kit.js';

const MATS = new Map(); // one material per colour, shared by everything this game spawns
const tm = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, toonMat(c, o)); return MATS.get(k); };
const ROWS = [{ z: -7, y: 1.0, speed: 1.6, pts: 50 }, { z: -11, y: 2.8, speed: -2.2, pts: 100 }];
const G_ACC = 11, FLIGHT_VZ = -15;

// Painted plywood: each target is drawn once on a canvas and cut out by its own outline.
const CARDS = new Map();
function card(key, draw) {
  if (CARDS.has(key)) return CARDS.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 384; const g = c.getContext('2d'); g.translate(192, 192); g.scale(128, -128); g.lineJoin = g.lineCap = 'round'; draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = { front: new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }), back: new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, color: 0x5a3324, side: THREE.DoubleSide }) }; CARDS.set(key, m); return m;
}
const INKC = '#1a0f2e', PLATE = new THREE.PlaneGeometry(3, 3);
const shape = (g, f, fill, w = 0.075) => { g.beginPath(); f(g); g.closePath(); g.lineWidth = w * 2; g.strokeStyle = INKC; g.stroke(); g.fillStyle = fill; g.fill(); };
const over = (g, f, fill) => { g.beginPath(); f(g); g.closePath(); g.fillStyle = fill; g.fill(); };
const eyeAt = (g, x, y, r = 0.10) => { over(g, q => q.ellipse(x, y, r * 0.8, r, 0, 0, 7), INKC); over(g, q => q.arc(x - r * 0.2, y + r * 0.35, r * 0.32, 0, 7), '#fff'); };
function drawDuck(g, body, dark, light) {
  const B = (q) => { q.moveTo(-0.98, 0.30); q.bezierCurveTo(-0.78, 0.10, -0.62, 0.06, -0.40, 0.10); q.bezierCurveTo(-0.16, 0.14, 0.02, 0.14, 0.12, 0.30); q.bezierCurveTo(-0.02, 0.62, 0.14, 0.94, 0.46, 0.92); q.bezierCurveTo(0.80, 0.90, 0.90, 0.56, 0.74, 0.32); q.bezierCurveTo(0.64, 0.14, 0.86, 0.02, 0.80, -0.26); q.bezierCurveTo(0.70, -0.72, -0.50, -0.80, -0.78, -0.34); q.bezierCurveTo(-0.88, -0.16, -0.92, 0.08, -0.98, 0.30); };
  shape(g, q => { q.moveTo(0.72, 0.66); q.bezierCurveTo(0.90, 0.68, 1.06, 0.56, 1.14, 0.50); q.bezierCurveTo(1.04, 0.38, 0.84, 0.36, 0.70, 0.42); }, '#ff8a2a'); shape(g, B, body);
  g.save(); g.beginPath(); B(g); g.clip(); over(g, q => { q.moveTo(-1, -0.2); q.bezierCurveTo(-0.4, -0.55, 0.4, -0.56, 0.9, -0.05); q.lineTo(1, -1); q.lineTo(-1, -1); }, dark); over(g, q => q.ellipse(0.36, 0.76, 0.16, 0.07, 0.4, 0, 7), light); g.restore();
  shape(g, q => { q.moveTo(-0.56, -0.02); q.bezierCurveTo(-0.30, 0.16, 0.14, 0.12, 0.30, -0.12); q.bezierCurveTo(0.12, -0.44, -0.20, -0.46, -0.34, -0.36); q.lineTo(-0.44, -0.24); q.lineTo(-0.54, -0.20); }, light, 0.045); eyeAt(g, 0.56, 0.62, 0.13); over(g, q => q.ellipse(0.40, 0.44, 0.10, 0.055, 0, 0, 7), 'rgba(255,72,128,.6)');
}
function drawTarget(g, col) {
  const N = 14, edge = (r1, r2) => (q) => { for (let i = 0; i < N * 2; i++) { const a = i / N * Math.PI, r = i % 2 ? r1 : r2; q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } };
  shape(g, edge(0.86, 1.0), col); for (const [r, f] of [[0.80, '#fff7e6'], [0.60, col], [0.40, '#fff7e6'], [0.21, '#ffd23f']]) { over(g, q => q.arc(0, 0, r + 0.025, 0, 7), INKC); over(g, q => q.arc(0, 0, r, 0, 7), f); }
  g.save(); g.beginPath(); edge(0.86, 1.0)(g); g.clip(); over(g, q => { q.moveTo(-1.1, -0.1); q.quadraticCurveTo(0, -0.75, 1.1, 0.3); q.lineTo(1.1, -1.1); q.lineTo(-1.1, -1.1); }, 'rgba(60,20,110,.22)'); g.restore(); over(g, q => q.ellipse(-0.42, 0.56, 0.17, 0.06, 0.65, 0, 7), 'rgba(255,255,255,.85)');
}
export function makeCritter(type) {
  const g = new THREE.Group(), stick = inked(rbox(0.13, 1.7, 0.09, 0.03), sceneToon(0xb87a48), INK_THIN); stick.position.set(0, -1.1, -0.12); g.add(stick);
  const face = new THREE.Group(); g.add(face); let m, s = 0.78;
  if (type === 'duck') { const [k, a, b, c] = pick([['y', '#ffd02e', '#f08a24', '#ffe98a'], ['w', '#fffdf4', '#c9bfe6', '#ffffff'], ['p', '#ff8fc0', '#d9508f', '#ffc4de']]); m = card('duck' + k, x => drawDuck(x, a, b, c)); }
  else if (type === 'can') { const c = pick(['#ff4a68', '#16bfb0', '#8a5cff']); m = card('tgt' + c, x => drawTarget(x, c)); s = 0.66; }
  if (m) { const f = new THREE.Mesh(PLATE, m.front), b = new THREE.Mesh(PLATE, m.back); f.scale.setScalar(s); b.scale.setScalar(s); b.position.set(0.05, -0.04, -0.07); face.add(b, f); }
  else if (type === 'gold') { const st = inked(GEO.star, tm(0xffd23f, { rim: 0xffffff, rimAmt: 0.9 }), INKS); st.scale.setScalar(0.82); face.add(st); addFace(face, 0.33, 0.02, 0.6, 'glad', 0.25); }
  else { const c = stormCloud(INKS, tm(0x6a6f94, { rim: 0xc9d0ff, rimAmt: 0.6, spec: 0 })); c.scale.setScalar(0.72); face.add(c); }
  g.userData = { card: face }; return g;
}
// ---- the booth itself: rolling plywood waves and hills, a striped counter, and an awning
const WAVE = (n, amp, base, curl) => { const s = new THREE.Shape(), W = 28; s.moveTo(-W / 2, -base); for (let i = 0; i < n; i++) { const x0 = -W / 2 + i / n * W, w = W / n; if (curl) { s.bezierCurveTo(x0 + w * 0.10, amp * 0.1, x0 + w * 0.45, amp * 1.1, x0 + w * 0.80, amp); s.bezierCurveTo(x0 + w * 0.70, amp * 0.75, x0 + w * 0.74, amp * 0.25, x0 + w, 0); } else { s.bezierCurveTo(x0 + w * 0.2, amp * 1.3, x0 + w * 0.8, amp * 1.3, x0 + w, 0); } } s.lineTo(W / 2, -base); s.closePath(); return s; };
const board = (key, shp, color, edge, z) => { const g = new THREE.Group(), f = inked(cutout(key, shp, 0.1, 0.02), sceneToon(color), INKS); g.add(f); if (edge) { const b = inked(cutout(key, shp, 0.1, 0.02), sceneToon(edge), INKS); b.position.set(0.10, 0.17, -0.14); g.add(b); } g.position.z = z; return g; };
let STRIPE = null, CLOTH = null;
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
// a gathered cloth skirt: stripes with soft folds and a shadow under the shelf
const cloth = () => (CLOTH ||= canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff3dc' : '#e8384f'; g.fillRect(i * 64, 0, 64, h); } for (let i = 0; i < 8; i++) { const x = i * 32, q = g.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, 'rgba(70,20,90,.34)'); q.addColorStop(0.35, 'rgba(255,255,255,.10)'); q.addColorStop(0.65, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(70,20,90,.34)'); g.fillStyle = q; g.fillRect(x, 0, 32, h); } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(50,10,70,.62)'); q.addColorStop(0.28, 'rgba(50,10,70,0)'); q.addColorStop(0.8, 'rgba(50,10,70,0)'); q.addColorStop(1, 'rgba(50,10,70,.30)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }));
// the awning: stripes that end in scallops
const awning = () => (STRIPE ||= canvasTex(512, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { const x = i * 64; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, 0); g.lineTo(x + 64, 196); g.arc(x + 32, 196, 32, 0, Math.PI); g.closePath(); g.fillStyle = i % 2 ? '#fff3dc' : '#e8384f'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(70,20,90,.20)'; g.fillRect(x + 44, 0, 20, h); g.fillStyle = 'rgba(50,10,70,.22)'; g.fillRect(x, 150, 64, 10); g.restore(); g.lineWidth = 7; g.strokeStyle = INKC; g.beginPath(); g.arc(x + 32, 192, 32, 0, Math.PI); g.stroke(); } }));

export function makeBalloon(color) {
  const g = new THREE.Group(), m = tm(color, { rim: 0xffffff, rimAmt: 0.9 });
  const b = inked(balloonG(), m, INK_THIN); b.scale.set(0.28, 0.28, 0.28); g.add(b);
  const knot = inked(knotG(), m, INK_THIN); knot.scale.setScalar(0.3); knot.position.y = -0.37; g.add(knot);
  return g;
}

export class TossFair {
  static id = 'toss'; static title = 'Toss Fair'; static blurb = 'Fling water balloons at the fairground critters'; static icon = 'toss';
  static colors = ['#ff9248', '#2b6fd6']; static theme = 'sunset'; static music = 'toy'; static stars = [1500, 2800, 4200]; static ar = true;
  static howto = ['Swing a hand fast to throw', 'The balloon flies the way you swing', 'Back row and gold star score more', 'Do not soak the grumpy cloud!'];

  constructor(app) {
    this.app = app; this.time = 75; this.elapsed = 0; this.done = false; this.rush = false; this.items = []; this.shots = []; this.cool = {}; this.hits = [0, 0, 0, 0]; this.thrown = [0, 0, 0, 0];
    this.spawnT = [0, 0.8]; this.goldT = 12; this.stage = new THREE.Group(); app.root.add(this.stage);
    this.waves = [];
    const wave = (key, shp, color, edge, y, z, sway) => { const b = board(key, shp, color, edge, z); b.position.y = app.ground + y; b.userData = { y: b.position.y, sway }; this.stage.add(b); this.waves.push(b); };
    if (app.ar) { // in mirror mode the rails float in your room, with no booth hiding it
      for (const r of ROWS) { const rail = inked(rbox(26, 0.26, 0.4, 0.08), sceneToon(0xfff1d6), INKS); rail.position.set(0, app.ground + r.y - 0.25, r.z + 0.1); this.stage.add(rail); }
    } else {
      wave('hillB', WAVE(5, 1.5, 2.5, false), 0x6f8c58, null, ROWS[1].y - 0.2, ROWS[1].z - 1.2, 0);
      wave('hillA', WAVE(7, 0.75, 2.4, false), 0xa9b45a, 0x6f8c58, ROWS[1].y - 0.35, ROWS[1].z + 0.35, 0.0);
      wave('waveB', WAVE(11, 0.55, 0.9, true), 0x4a63c4, 0xffe6d6, ROWS[0].y - 0.05, ROWS[0].z - 0.5, 0.45);
      wave('waveA', WAVE(10, 0.55, 0.5, true), 0x7d92e6, 0xffe6d6, ROWS[0].y - 0.42, ROWS[0].z + 0.45, -0.6);
      // the counter in front, with its cloth skirt
      const z = ROWS[0].z + 1.0, top = inked(rbox(25, 0.22, 0.9, 0.07), sceneToon(0xc98a52), INKS); top.position.set(0, app.ground + 0.72, z); this.stage.add(top);
      const t = cloth().clone(); t.needsUpdate = true; t.repeat.set(10, 1); const skirt = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 0.64), new THREE.MeshBasicMaterial({ map: t, color: 0xf2cfc0 })); skirt.position.set(0, app.ground + 0.32, z + 0.3); this.stage.add(skirt);
      // its shadow on the ground, darkest right under the cloth
      const sg0 = new THREE.PlaneGeometry(27, 1.7); sg0.rotateX(-Math.PI / 2); const shade = new THREE.Mesh(sg0, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; void main(){ float a = vU.y * smoothstep(0.0, 0.06, vU.x) * smoothstep(1.0, 0.94, vU.x); gl_FragColor = vec4(0.10, 0.02, 0.12, 0.62 * a * a); }' })); shade.position.set(0, app.ground + 0.02, z + 1.12); shade.renderOrder = -3; this.stage.add(shade);
      // barber-pole posts and a scalloped awning
      for (const sg of [-1, 1]) { const post = inked(GEO.cyl, sceneToon(0xfff3dc), INKS); post.scale.set(0.24, 13, 0.24); post.position.set(sg * 10.9, app.ground + 6.45, z); this.stage.add(post); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(GEO.cyl, sceneToon(0xe8384f)); b.scale.set(0.25, 0.55, 0.25); b.position.set(sg * 10.9, app.ground + 0.6 + i * 1.3, z); this.stage.add(b); } }
      const a = awning().clone(); a.needsUpdate = true; a.repeat.set(3, 1); const roof = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.0), new THREE.MeshBasicMaterial({ map: a, transparent: true, color: 0xf2cfc0 })); roof.position.set(0, 6.3, z + 0.35); this.stage.add(roof); this.roof = roof;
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
    for (const w of this.waves) { const k = w.userData.sway; if (k) { w.position.x = Math.sin(t * 1.3) * k; w.position.y = w.userData.y + Math.abs(Math.cos(t * 1.3)) * 0.10 * Math.sign(k); } }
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
