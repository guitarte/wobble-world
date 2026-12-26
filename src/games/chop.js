// Paper Chop: folded-paper critters flutter up from below. Slice them with a
// fast hand, chain several in one swing, and leave the thunder clouds alone.
import * as THREE from 'three';
import { toonMat } from '../toon.js';
import { stormCloud, cutout } from '../props.js';
import { rnd, pick, lerp, clamp, hex, GEO, INKS, INK_THIN, inkM, whiteM, flat, inked, addFace, paper, swing } from './kit.js';

// Origami is flat triangles: list the corners, and each fold catches the light its own way.
const fold = (t) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.flat(2), 3)); g.computeVertexNormals(); g.userData.ink = edge(t); return g; };
// the ink behind a fold: every triangle grown outward along its own plane, so the union reads as one outline
const edge = (t, w = 0.055) => {
  const out = [], c = new THREE.Vector3(), V = (p) => new THREE.Vector3(...p); for (const tr of t) { const [a, b, d] = tr.map(V); c.copy(a).add(b).add(d).divideScalar(3); const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), P = [a, b, d];
    const grown = P.map((p, i) => { const q = P[(i + 2) % 3], r = P[(i + 1) % 3], u = p.clone().sub(q).normalize(), v = p.clone().sub(r).normalize(), m = u.clone().add(v), s = Math.max(0.6, Math.sqrt(Math.max(0, (1 - u.dot(v)) / 2))); if (m.length() < 0.05) m.copy(p).sub(c); return p.clone().addScaledVector(m.normalize(), w / s); });
    for (const p of grown) { p.z -= 0.03; out.push(p.x, p.y, p.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return g;
};
const mir = (t) => t.map(([a, b, c]) => [a, c, b].map(([x, y, z]) => [-x, y, z]));   // the other half of a face
const FOX = [[[-0.70, 0.78, 0], [-0.62, 0.02, 0.04], [-0.02, 0.26, 0.20]], [[-0.62, 0.02, 0.04], [0, -0.72, 0.30], [-0.02, 0.26, 0.20]]];
const FOX_G = fold([...FOX, ...mir(FOX)]), CHEEK = [[[-0.61, -0.02, 0.06], [-0.02, -0.71, 0.32], [-0.16, -0.10, 0.27]]], CHEEK_G = fold([...CHEEK, ...mir(CHEEK)]), INNER = [[[-0.62, 0.62, 0.04], [-0.58, 0.16, 0.07], [-0.30, 0.24, 0.15]]], INNER_G = fold([...INNER, ...mir(INNER)]);
const FROG = [[[-0.72, 0.06, 0], [-0.30, -0.46, 0.08], [0, 0.02, 0.34]], [[-0.72, 0.06, 0], [0, 0.02, 0.34], [-0.28, 0.40, 0.10]], [[-0.30, -0.46, 0.08], [0, -0.40, 0.2], [0, 0.02, 0.34]], [[-0.28, 0.40, 0.10], [0, 0.02, 0.34], [0, 0.34, 0.16]]], FROG_G = fold([...FROG, ...mir(FROG)]);
const LEG = [[[-0.72, 0.06, -0.02], [-1.02, -0.50, 0.02], [-0.40, -0.40, 0.04]], [[-0.30, -0.44, 0.02], [-0.62, -0.74, 0.06], [-0.10, -0.60, 0.04]]], LEG_G = fold([...LEG, ...mir(LEG)]);
const CRANE_G = fold([[[-0.55, 0.0, 0], [0, -0.42, 0.16], [0, 0.14, 0.16]], [[0, 0.14, 0.16], [0, -0.42, 0.16], [0.52, 0.02, 0]], [[-0.50, 0.02, 0.03], [-0.40, -0.12, 0.06], [-1.15, 0.52, 0]], [[0.46, 0.06, 0.02], [0.36, -0.14, 0.06], [0.86, 0.72, 0]]]);
const BEAK_G = fold([[[0.86, 0.72, 0.02], [0.74, 0.52, 0.03], [1.14, 0.46, 0]]]), WING_G = fold([[[-0.34, 0, 0], [0.36, 0, 0], [-0.16, 1.02, 0]], [[-0.34, 0, 0.001], [-0.16, 1.02, 0], [-0.44, 0.52, -0.05]]]);
const BIT = new THREE.TetrahedronGeometry(0.34);
const PAPER = [0xfff6e6, 0xffdbe6, 0xd9f4ff, 0xe6ffd9, 0xfff1ad], TIPS = [0xff5a78, 0x22d3c5, 0xffc531, 0x9d6bff, 0xff9248];
const MATS = new Map(); const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); if (!MATS.has(k)) MATS.set(k, toonMat(c, { rim: 0xffffff, rimAmt: 0.5, spec: 0, side: THREE.DoubleSide, ...o })); return MATS.get(k); };
const BOLT = () => cutout('bolt', (() => { const s = new THREE.Shape(); [[0.02, 0.42], [-0.26, -0.06], [-0.06, -0.04], [-0.14, -0.46], [0.24, 0.10], [0.04, 0.08], [0.20, 0.42]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; })(), 0.08, 0.02);
const WORDS = ['SNIP!', 'SWISH!', 'SHHHK!', 'CHOP!'];

export function critter(type) {
  const g = new THREE.Group(); let color = 0xffffff;
  if (type === 'cloud') {
    color = 0x4a3a7a; g.add(stormCloud(INKS, toonMat(0x5a4a9a, { spec: 0, rim: 0xff4f7d })));
    const bolt = inked(BOLT(), mat(0xffd23f), INK_THIN); bolt.position.set(0.12, -0.62, 0.2); bolt.scale.setScalar(0.85); g.add(bolt);
  } else if (type === 'star') {
    color = 0xffd23f; const s = inked(GEO.star, toonMat(color), INKS); s.scale.setScalar(0.86); g.add(s); addFace(g, 0.36, 0.02, 0.62, 'glad', 0.25);
  } else {
    color = pick(TIPS); const body = mat(color), white = mat(0xfff6e6), pale = mat(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHex()), kind = Math.floor(rnd(0, 3)); g.scale.setScalar(1);
    const eye = (x, y, z, s = 1) => { const k = new THREE.Mesh(GEO.disc, inkM); k.scale.set(0.075 * s, 0.10 * s, 1); k.position.set(x, y, z); g.add(k); const h = new THREE.Mesh(GEO.disc, whiteM); h.scale.setScalar(0.028 * s); h.position.set(x - 0.02 * s, y + 0.04 * s, z + 0.01); g.add(h); };
    if (kind === 0) { // a crane with beating wings
      const back = new THREE.Group(), front = new THREE.Group(); back.position.set(0, 0.06, -0.04); front.position.set(-0.04, 0.02, 0.2); back.add(paper(WING_G, pale)); front.add(paper(WING_G, white));
      g.add(back, paper(CRANE_G, body), paper(BEAK_G, mat(0xffc531), INK_THIN), front); eye(0.74, 0.60, 0.06, 0.8); g.userData.flap = [back, front];
    } else if (kind === 1) { // a frog, all elbows
      g.add(paper(LEG_G, pale), paper(FROG_G, body));
      for (const sg of [-1, 1]) { const e = inked(GEO.sph, white, INK_THIN); e.scale.setScalar(0.17); e.position.set(sg * 0.30, 0.42, 0.18); g.add(e); eye(sg * 0.28, 0.43, 0.37, 1.1); }
      const m = new THREE.Mesh(GEO.smile, inkM); m.scale.set(1.9, 1.2, 1.4); m.position.set(0, 0.04, 0.38); m.rotation.z = Math.PI; g.add(m);
    } else { // a fox: folded ears, white cheeks, a dab of nose
      g.add(paper(FOX_G, body), paper(CHEEK_G, white, null), paper(INNER_G, pale, null)); for (const sg of [-1, 1]) eye(sg * 0.23, 0.02, 0.31, 1.15);
      const n = new THREE.Mesh(GEO.sph, inkM); n.scale.set(0.085, 0.065, 0.05); n.position.set(0, -0.66, 0.33); g.add(n);
    }
  }
  g.userData.color = color; return g;
}

// The cut: one bowed stroke, white in the middle and the player's colour at the edges, that runs along the swing and thins away.
const SLASH_FS = `uniform float uT; uniform vec3 uC; varying vec2 vU; void main(){ float x = vU.x, y = (vU.y - 0.5) * 0.62 + 0.10 * (x - 0.5) * (x - 0.5) * 4.0 - 0.05; float head = min(1.0, uT * 2.6), tail = max(0.0, uT * 1.7 - 0.7); if (x > head || x < tail) discard;
  float u = (x - tail) / max(0.05, head - tail), w = 0.085 * pow(sin(3.14159 * clamp(pow(u, 1.5), 0.0, 1.0)), 0.8) * (1.0 - uT * 0.5), d = abs(y), f = fwidth(y); float o = 1.0 - smoothstep(w - f, w + f, d); if (o < 0.01) discard;
  vec3 c = mix(vec3(0.0104, 0.0049, 0.0273), uC, 1.0 - smoothstep(w * 0.78 - f, w * 0.78 + f, d)); c = mix(c, vec3(1.0), 1.0 - smoothstep(w * 0.48 - f, w * 0.48 + f, d)); gl_FragColor = vec4(c, o);
  #include <colorspace_fragment>
}`;
export class PaperChop {
  static id = 'chop'; static title = 'Paper Chop'; static blurb = 'Slice the paper critters with fast hands'; static icon = 'chop';
  static colors = ['#ff8a3d', '#c2264b']; static theme = 'sunset'; static music = 'chop'; static stars = [900, 2000, 3400]; static ar = true;
  static howto = ['Swing a fast hand through the paper critters', 'Slice a few in a row to build a combo', 'Do not chop the thunder clouds', 'Gold stars are worth the most'];

  constructor(app) {
    this.app = app; this.items = []; this.time = 70; this.elapsed = 0; this.spawnT = 0.5; this.flockT = 13; this.queue = []; this.done = false; this.storm = false;
    this.chain = [0, 0, 0, 0]; this.chainT = [0, 0, 0, 0]; this.stun = [0, 0, 0, 0]; this.sliced = [0, 0, 0, 0];
this.slashes = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.62, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0xffffff) } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SLASH_FS })); m.visible = false; m.renderOrder = 7; m.userData = { t: 1 }; app.root.add(m); return m; });
    this.slashI = 0;
  }
  start() { this.app.hud.setTimer(this.time); }

  launch(type, p, dx) {
    const { app } = this, k = app.ws, S = p ? p.rig.S : 1.28 * k, half = app.half - 0.7 * k;
    const cx = p ? p.j.hipC.x : rnd(-half, half), head = p ? p.j.head.y : app.ground + 3.9 * k;
    const x = clamp(cx + (dx ?? rnd(-2.3, 2.3)) * S, -half, half), y0 = Math.min(app.ground - 1.2 * k, -5.3), apex = head + rnd(-1.0, 1.0) * S, g = 6 * k;
    const mesh = critter(type); app.root.add(mesh);
    const it = { mesh, type, x, y: y0, vx: clamp((cx - x) * 0.25, -1, 1) * k + rnd(-0.5, 0.5) * k, vy: Math.sqrt(2 * g * Math.max(1, apex - y0)), g, r: (type === 'star' ? 0.5 : type === 'cloud' ? 0.72 : 0.62) * k, rot: rnd(-0.4, 0.4), vr: rnd(-1.6, 1.6), age: 0, life: 0 };
    mesh.scale.setScalar(0.01); mesh.position.set(x, y0, 0.3); this.items.push(it); return it;
  }
  slash(x, y, a, len, color = 0xffffff) { const m = this.slashes[this.slashI]; this.slashI = (this.slashI + 1) % this.slashes.length; m.position.set(x, y, 0.9); m.rotation.z = a; m.scale.set(len, 1, 1); m.userData.t = 0; m.material.uniforms.uC.value.set(color); m.visible = true; }

  update(dt, t, players) {
    const { app } = this, { fx, audio, hud } = app, k = app.ws;
    this.time -= dt; this.elapsed += dt; hud.setTimer(this.time);
    if (this.time <= 0) { this.done = true; return; }
    if (!this.storm && this.time <= 13) { this.storm = true; hud.banner('Paper storm!', '#ffd23f', 1.6, 'Double points'); hud.setStatus('Storm! x2'); fx.speedLines(); audio.hype(true); audio.cheer(1); }
    for (let s = 0; s < 4; s++) { this.stun[s] -= dt; if (this.chain[s] > 0) { this.chainT[s] -= dt; if (this.chainT[s] <= 0) { this.chain[s] = 0; hud.setScore(s, app.scores[s], ''); } } }
    for (const m of this.slashes) { if (!m.visible) continue; const u = m.userData; u.t += dt * 5; m.material.uniforms.uT.value = Math.min(1, u.t); if (u.t >= 1) m.visible = false; }

    // launching: a steady stream, and now and then a whole flock in a fan
    if (players.length) {
      this.spawnT -= dt * (lerp(0.75, 1.5, Math.min(1, this.elapsed / 55)) + 0.3 * players.length) * (this.storm ? 1.9 : 1);
      if (this.spawnT <= 0) { this.spawnT += 1; const r = Math.random(); this.launch(!this.storm && this.elapsed > 8 && r < 0.13 ? 'cloud' : r < 0.26 ? 'star' : 'critter', pick(players)); }
      this.flockT -= dt;
      if (this.flockT <= 0) { this.flockT = 12; const p = pick(players); for (let i = 0; i < 5; i++) this.queue.push({ at: this.elapsed + i * 0.16, p, dx: (i - 2) * 1.0 }); audio.whoosh(); }
      while (this.queue.length && this.queue[0].at <= this.elapsed) { const q = this.queue.shift(); if (players.includes(q.p)) this.launch('critter', q.p, q.dx); }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], m = it.mesh;
      it.age += dt; it.vy -= it.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
      m.position.set(it.x, it.y, 0.3); m.rotation.z = it.type === 'cloud' ? Math.sin(t * 3 + it.x) * 0.15 : it.rot;
      if (it.life > 0) { it.life -= dt; m.scale.setScalar(it.r * Math.max(0.01, it.life / 0.6)); if (it.life <= 0) { m.removeFromParent(); this.items.splice(i, 1); } continue; } // a falling scrap
      m.scale.setScalar(it.r / 0.62 * Math.min(1, it.age * 5));
      if (m.userData.flap) m.userData.flap.forEach((w, n) => { w.rotation.x = (n ? 1 : -1) * 0.25; w.scale.y = 0.35 + 0.75 * Math.sin(t * 11 + it.x - n * 0.25); w.rotation.z = -0.12; });
      if (it.y < Math.min(app.ground - 2 * k, -5.6) && it.vy < 0) { m.removeFromParent(); this.items.splice(i, 1); continue; }
      let by = null, hand = -1;
      for (const p of players) { if (this.stun[p.slot] > 0) continue; hand = swing(p, it.x, it.y, it.r, 3); if (hand >= 0) { by = p; break; } }
      if (!by) continue;
      const s = by.slot, v = by.rig.handVel[hand], a = Math.atan2(v.y, v.x), pos = { x: it.x, y: it.y, z: 0.6 }, col = m.userData.color;
      this.slash(it.x, it.y, a, it.r * 4.6, by.color);
      if (it.type === 'cloud') {
        this.stun[s] = 1.2; this.chain[s] = 0; audio.zap(); audio.bad(); fx.shake(0.5); fx.flash(0.12); fx.hitstop(0.07);
        fx.burst(pos, { count: 26, colors: [0xffd23f, 0x4a3a7a], speed: 9 }); fx.pow(pos, 0xffd23f, 1.4 * k); fx.word(pos, 'ZZZAP!', '#ffd23f', '#4a3a7a');
        app.addScore(s, -40, { x: it.x, y: it.y - 0.9 * k }, { text: '-40', color: '#ff7a9a', sub: '' }); app.avatars[s]?.ouch();
      } else {
        const c = ++this.chain[s]; this.chainT[s] = 0.9; this.sliced[s]++;
        const pts = (it.type === 'star' ? 40 : 10) * Math.min(5, c) * (this.storm ? 2 : 1);
        app.addScore(s, pts, pos, { cls: it.type === 'star' || c >= 3 ? 'big' : '', color: it.type === 'star' ? '#ffd23f' : undefined, sub: c > 1 ? 'x' + Math.min(5, c) : '' });
        if (it.type === 'star') { audio.gold(); fx.word(pos, 'SHINE!', '#ffd23f', '#fff'); } else audio.pop(Math.min(10, c - 1));
        if (c === 4 || c === 8 || c === 12) { fx.word({ x: by.j.head.x, y: by.j.head.y + 1.4 * by.rig.S }, c + ' CHAIN!', '#fff', by.css); audio.ding(79 + c); }
        else if (it.type !== 'star' && Math.random() < 0.14) fx.word(pos, pick(WORDS), '#fff', hex(col)).classList.add('small');
        fx.pow(pos, col, it.r * 1.4); fx.confetti(pos, 12, [col, 0xffffff, col], 4); fx.burst(pos, { count: 10, colors: [col, 0xffffff], speed: 6, size: 0.2 }); fx.shake(0.06); app.avatars[s]?.focus(0.4);
        // two scraps fly apart across the cut
        for (const sg of [-1, 1]) { const b = paper(BIT, mat(col)); app.root.add(b); this.items.push({ mesh: b, type: 'scrap', x: it.x, y: it.y, vx: -Math.sin(a) * sg * 3.2 * k + it.vx, vy: Math.cos(a) * sg * 3.2 * k + 2 * k, g: it.g, r: it.r * 1.1, rot: rnd(0, 6), vr: sg * 9, age: 1, life: 0.6 }); }
      }
      m.removeFromParent(); this.items.splice(this.items.indexOf(it), 1);
    }
  }

  results() { const n = Math.max(0, ...this.sliced); return { note: `Most critters sliced: ${n}` }; }
  lookTarget(p) { let best = null, bd = 1e9; for (const it of this.items) { if (it.life > 0) continue; const d = Math.hypot(it.x - p.j.head.x, it.y - p.j.head.y); if (d < bd) { bd = d; best = it; } } return best; }
  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    const sx = bot.x, sy = bot.floor + bot.h * 0.8, reach = bot.h * 0.4, clouds = this.items.filter(it => it.type === 'cloud');
    const cands = this.items.filter(it => it.type !== 'cloud' && !it.life && it.y > bot.floor + bot.h * 0.3 && it.y < bot.floor + bot.h * 1.25 && !clouds.some(c => Math.hypot(c.x - it.x, c.y - it.y) < 1.5))
      .map(it => ({ it, d: Math.hypot(it.x - sx, it.y - sy) })).sort((a, b) => a.d - b.d);
    const c = cands[0]; if (!c) return { x: bot.x };
    if (c.d > reach + 0.4) return { x: Math.abs(c.it.x - bot.home) < 2.4 ? c.it.x : bot.x };
    const side = c.it.x >= sx ? 1 : 0, ph = Math.sin(t * 20 + i) > 0 ? 1 : -1, hands = [null, null];
    hands[side] = { x: c.it.x + ph * 0.9, y: c.it.y + ph * 0.5 };
    return { hands, x: bot.x, handSpeed: 18 };
  }
  dispose() { for (const it of this.items) it.mesh.removeFromParent(); for (const m of this.slashes) m.removeFromParent(); }
}
