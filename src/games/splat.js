// Splat Party: a giant blank canvas stands behind the players, and every hand is a paintbrush
// in its player's colour. Sweep your arms to paint, jump to SPLAT your whole body onto it,
// punch the paint bombs for a huge burst, and paint over everybody else's colour to steal it.
// Whoever covers the most canvas when the music stops wins. In mirror mode the canvas is a
// pane of glass in front of the room.
import * as THREE from 'three';
import { toonMat } from '../toon.js';
import { rnd, pick, clamp, hex, GEO, INKS, INK_THIN, whiteM, flat, inked, addFace } from './kit.js';
import { PLAYER_CSS, PLAYER_NAMES } from '../tracking.js';

const CW = 1024, CH = 512, GW = 128, GH = 64;   // canvas pixels, and the grid that keeps the score
const WZ = -1.1;                                 // the canvas stands just behind the players
const CELL = 5;                                  // points per grid cell owned
const V = new THREE.Vector3(), D = new THREE.Vector3();
const WORDS = ['SPLAT!', 'SPLOOSH!', 'SPLISH!', 'KER-SPLAT!'];

// Wet paint: the canvas holds flat colour, and this gives it thickness. Edges facing the light
// shine, edges facing away fall into shade, every blot gets an ink line and drops a shadow on the page.
const PAINT_FS = `uniform sampler2D tP; uniform float uAR; varying vec2 vU; const vec2 PX = vec2(1.0 / ${CW}.0, 1.0 / ${CH}.0); vec4 C;
  float same(vec2 o){ vec4 q = texture2D(tP, vU + o * PX); return smoothstep(0.2, 0.8, q.a) * (1.0 - smoothstep(0.08, 0.42, distance(q.rgb, C.rgb))); }
  void main(){ C = texture2D(tP, vU); float a = smoothstep(0.2, 0.8, C.a); vec2 L = vec2(-0.53, 0.85);
    vec2 g = vU / PX; float dots = 1.0 - smoothstep(1.6, 2.4, length(fract((g + vec2(8.0 * mod(floor(g.y / 16.0), 2.0), 0.0)) / 16.0) * 16.0 - 8.0));
    vec3 page = mix(vec3(1.0, 0.94, 0.80), vec3(0.90, 0.80, 0.80), dots * 0.55); page *= 1.0 - 0.10 * smoothstep(0.55, 0.0, min(min(vU.x, 1.0 - vU.x) * 2.0, min(vU.y, 1.0 - vU.y)) * 6.0); page = mix(page, vec3(0.56, 0.40, 0.62), 0.34 * smoothstep(0.35, 0.65, texture2D(tP, vU + L * 9.0 * PX).a));
    float line = 1.0 - min(min(same(vec2(2.6, 0.0)), same(vec2(-2.6, 0.0))), min(same(vec2(0.0, 2.6)), same(vec2(0.0, -2.6))));
    float hi = same(L * 6.0) * (1.0 - same(L * 11.0)), lo = 1.0 - same(-L * 9.0); float brush = sin(vU.y * 260.0 + sin(vU.x * 24.0) * 5.0) * sin(vU.x * 90.0 + vU.y * 40.0);
    vec3 c = C.rgb * (0.80 + 0.05 * smoothstep(0.2, 0.9, brush)); // a shade under the hero's own clothes, so they stand off it
    c = mix(c, C.rgb * vec3(0.66, 0.56, 0.80), lo); c = mix(c, mix(C.rgb, vec3(1.0), 0.72), hi); c = mix(c, vec3(0.0104, 0.0049, 0.0273), line * 0.9);
    vec3 o = mix(page, c, a); float al = mix(1.0, a * mix(0.42, 0.9, max(line, hi)), uAR); gl_FragColor = vec4(o, al);
    #include <colorspace_fragment>
  }`;

// a painted page on its own, for the menu card
export function paintSheet() {
  const o = Object.create(SplatParty.prototype); o.cv = document.createElement('canvas'); o.cv.width = CW; o.cv.height = CH; o.g = o.cv.getContext('2d'); o.owner = new Int8Array(GW * GH).fill(-1); o.count = [0, 0, 0, 0];
  for (const [s, u, v, r] of [[1, 400, 200, 60], [1, 370, 280, 46], [2, 640, 130, 66], [2, 700, 190, 50], [0, 610, 300, 54], [0, 560, 340, 40], [3, 470, 110, 44], [1, 330, 160, 30], [2, 600, 80, 34]]) o.splat(s, u, v, r, true);
  const t = new THREE.CanvasTexture(o.cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(13.6, 6.8), new THREE.ShaderMaterial({ uniforms: { tP: { value: t }, uAR: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT_FS }));
}
export class SplatParty {
  static id = 'splat'; static cool = true; static title = 'Splat Party'; static blurb = 'Paint the giant canvas in your colour'; static icon = 'splat';
  static colors = ['#ff7a1a', '#d6306f']; static theme = 'clouds'; static music = 'funk'; static stars = [3500, 7500, 12000]; static ar = true;
  static howto = ['Your hands are paintbrushes: sweep to paint', 'Paint over other colours to steal them', 'Jump to SPLAT your whole body on the canvas', 'Punch the paint bombs for a giant splash!'];

  constructor(app) {
    this.app = app; this.time = 70; this.done = false; this.elapsed = 0; this.bombs = []; this.bombT = 6; this.tickT = 0; this.big = false;
    this.owner = new Int8Array(GW * GH).fill(-1); this.count = [0, 0, 0, 0]; this.paid = [0, 0, 0, 0]; this.last = [[null, null], [null, null], [null, null], [null, null]]; this.air = [0, 0, 0, 0]; this.splats = [0, 0, 0, 0];
    const k = app.ws, ar = app.ar;
    // the canvas itself
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; // re-uploaded while painting: no mipmaps to rebuild each time
    this.paper();
    this.W = Math.min(13.6, (app.half + 0.4) * 2); this.H = this.W / 2; this.y0 = app.ground + 0.35;
    const board = new THREE.Group(); board.position.set(0, this.y0 + this.H / 2, WZ); app.root.add(board); this.board = board;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), new THREE.ShaderMaterial({ uniforms: { tP: { value: this.tex }, uAR: { value: ar ? 1 : 0 } }, transparent: ar, depthWrite: !ar, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT_FS })); board.add(face);
    if (!ar) { // a wooden frame and two easel legs, like a giant art class
      const wood = toonMat(0xc9874d, { rim: 0xffe0b0 }), t = 0.32;
      for (const [x, y, w, h] of [[0, this.H / 2 + t / 2, this.W + t * 2, t], [0, -this.H / 2 - t / 2, this.W + t * 2, t], [-this.W / 2 - t / 2, 0, t, this.H], [this.W / 2 + t / 2, 0, t, this.H]]) { const b = inked(GEO.box, wood, INKS); b.scale.set(w, h, 0.3); b.position.set(x, y, -0.05); board.add(b); }
      for (const sg of [-1, 1]) { const leg = inked(GEO.box, wood, INK_THIN); leg.scale.set(0.28, this.H + 2.4, 0.24); leg.position.set(sg * (this.W / 2 - 1.2), -0.8, -0.5); leg.rotation.z = sg * 0.06; board.add(leg); }
    }
  }
  // wipe the paint: the page itself is drawn by the shader
  paper() {
    const g = this.g; g.clearRect(0, 0, CW, CH);
    this.tex.needsUpdate = true;
  }
  start() { this.app.hud.setTimer(this.time); this.app.hud.hint('Sweep your arms to paint!'); this.hintT = 5; }

  // where a point in front of the canvas lands on it, seen from the camera: canvas pixels
  toCanvas(p, out) {
    const cam = this.app.camera.position; D.set(p.x - cam.x, p.y - cam.y, p.z - cam.z); const t = (WZ - cam.z) / D.z;
    const x = cam.x + D.x * t, y = cam.y + D.y * t;
    out.u = (x / this.W + 0.5) * CW; out.v = (1 - (y - this.y0) / this.H) * CH; out.inside = out.u > -20 && out.u < CW + 20 && out.v > -20 && out.v < CH + 20; return out;
  }
  // a blob of paint and a few flung droplets
  // a sweep of the arm: one loaded brush stroke with a clean edge, and now and then a fleck flung off the end
  stroke(slot, a, b, r, fling) {
    const g = this.g; g.fillStyle = g.strokeStyle = PLAYER_CSS[slot]; g.lineCap = 'round'; g.lineWidth = r * 2; g.beginPath(); g.moveTo(a.u, a.v); g.lineTo(b.u, b.v + 0.01); g.stroke();
    const d = Math.hypot(b.u - a.u, b.v - a.v) || 1, dx = (b.u - a.u) / d, dy = (b.v - a.v) / d;
    if (fling) for (let i = 0; i < 2; i++) { const k = r * rnd(1.5, 2.6), o = r * rnd(-0.5, 0.5), q = r * rnd(0.14, 0.28); g.beginPath(); g.ellipse(b.u + dx * k - dy * o, b.v + dy * k + dx * o, q * 1.6, q, Math.atan2(dy, dx), 0, 6.3); g.fill(); }
    const n = Math.max(1, Math.ceil(d / (r * 0.7))); for (let i = 1; i <= n; i++) this.claim(slot, a.u + (b.u - a.u) * i / n, a.v + (b.v - a.v) * i / n, r * 1.02); this.dirty = true;
  }
  splat(slot, u, v, r, drip = false) {
    const g = this.g, col = PLAYER_CSS[slot]; g.save();
    // a thrown blot: a round body with a few fat fingers, its outline one closed smooth curve
    const big = r > 30, n = big ? 9 + (Math.random() * 4 | 0) : 7, P = []; g.fillStyle = col; const turn = Math.random() * 6.283;
    for (let i = 0; i < n; i++) { const a = turn + (i + rnd(-0.2, 0.2)) / n * 6.283, w = 1.05 / n, out = r * (big ? rnd(0.98, 1.34) : rnd(0.98, 1.1)), inn = r * (big ? rnd(0.72, 0.82) : 0.94), pt = (aa, d) => P.push([u + Math.cos(aa) * d, v + Math.sin(aa) * d]); pt(a - w, out); pt(a + w, out); pt(a + Math.PI / n, inn); }
    g.beginPath(); P.forEach(([x, y], i) => { const q = P[(i + 1) % P.length], mx = (x + q[0]) / 2, my = (y + q[1]) / 2; if (!i) { const l = P[P.length - 1]; g.moveTo((l[0] + x) / 2, (l[1] + y) / 2); } g.quadraticCurveTo(x, y, mx, my); }); g.closePath(); g.fill();
    for (let i = 0; i < (big ? 7 : 3); i++) { const a = Math.random() * 6.283, d = r * rnd(1.25, 1.95), s = r * rnd(0.07, 0.2), e = rnd(1.1, 1.7); g.beginPath(); g.ellipse(u + Math.cos(a) * d, v + Math.sin(a) * d, s * e, s, a, 0, 6.3); g.fill(); }
    if (drip) for (let i = 0; i < 3; i++) { const x = u + rnd(-r, r) * 0.62, len = rnd(r * 0.8, r * 2.1), w = rnd(4, 8), y0 = v + r * 0.45, y1 = v + len; if (y1 < y0 + w * 3) continue; g.beginPath(); g.moveTo(x - w * 2.4, y0); g.bezierCurveTo(x - w * 0.7, y0 + w * 2, x - w * 0.55, y1 - w * 3, x - w, y1); g.arc(x, y1, w, Math.PI, 0, true); g.bezierCurveTo(x + w * 0.55, y1 - w * 3, x + w * 0.7, y0 + w * 2, x + w * 2.4, y0); g.closePath(); g.fill(); }
    g.restore();
    this.claim(slot, u, v, r * 1.05); this.dirty = true;
  }
  // the score grid: every cell under the paint now belongs to this player
  claim(slot, u, v, r) {
    const cx = u / CW * GW, cy = v / CH * GH, cr = r / CW * GW;
    for (let y = Math.max(0, Math.floor(cy - cr)); y <= Math.min(GH - 1, Math.ceil(cy + cr)); y++) for (let x = Math.max(0, Math.floor(cx - cr)); x <= Math.min(GW - 1, Math.ceil(cx + cr)); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > cr * cr) continue; const i = y * GW + x, o = this.owner[i];
      if (o === slot) continue; if (o >= 0) this.count[o]--; this.owner[i] = slot; this.count[slot]++;
    }
  }

  update(dt, t, players) {
    const { app } = this, { hud, fx, audio } = app;
    this.time -= dt; this.elapsed += dt; hud.setTimer(this.time);
    if (this.time <= 0) { this.done = true; return; }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) hud.hint(''); }
    if (!this.big && this.time <= 12) { this.big = true; hud.banner('Giant brushes!', '#ffd23f', 1.4, 'Paint everything!'); fx.speedLines(); audio.hype(true); }
    const at = {}, br = this.big ? 1.7 : 1;
    for (const p of players) {
      const s = p.slot, S = p.rig.S;
      for (let h = 0; h < 2; h++) {
        const hd = p.rig.hands[h], sp = p.rig.handVel[h].length() / S; V.set(hd.x, hd.y, 0.2); this.toCanvas(V, at);
        const prev = this.last[s][h];
        if (at.inside && sp > 0.6) {
          // a stroke: paint along the way from the last spot, thicker the faster the hand goes
          const r = clamp(10 + sp * 3.2, 12, 34) * br * Math.min(1.4, app.ws + 0.2);
          const w = prev ? prev.r + (r - prev.r) * 0.3 : r; this.stroke(s, prev || at, at, w, sp > 6 && Math.random() < 0.12); if (sp > 6 && Math.random() < 0.05) this.splat(s, at.u, at.v, w * 1.35, true);
          this.last[s][h] = { u: at.u, v: at.v, r: w };
          if (Math.random() < dt * 12) fx.spawn(hd.x, hd.y, 0.4, rnd(-1, 1), rnd(-0.5, 1.5), 0, p.color, 0.18 * S, 0.4, 3, 1);
        } else this.last[s][h] = null;
      }
      // a jump leaves a whole-body splat when the player lands
      const r = p.rig, up = r.legsSeen ? Math.min(r.j.anL.y, r.j.anR.y) - r.floorY > 0.36 * S : r.jump > 0.6;
      if (up) this.air[s] += dt;
      else { if (this.air[s] > 0.12) this.bodySplat(p); this.air[s] = 0; }
    }
    this.updateBombs(dt, t, players);
    this.upT = (this.upT || 0) - dt; if (this.dirty && this.upT <= 0) { this.tex.needsUpdate = true; this.dirty = false; this.upT = 1 / 24; } // a 2 MB upload: two dozen a second is plenty
    // the score follows the canvas, twice a second
    this.tickT -= dt;
    if (this.tickT <= 0) {
      this.tickT = 0.5;
      for (const p of players) {
        const s = p.slot, now = this.count[s] * CELL, d = now - this.paid[s]; this.paid[s] = now;
        if (d > 0) app.addScore(s, d, null, { heat: d > 120 ? undefined : 0, cheer: d > 200 ? 0.4 : 0.1 });
        else if (d < 0) { app.scores[s] = Math.max(0, app.scores[s] + d); hud.setScore(s, app.scores[s]); }
        hud.setScore(s, app.scores[s], `${Math.round(this.count[s] / (GW * GH) * 100)}%`);
      }
    }
  }
  bodySplat(p) {
    const { app } = this, s = p.slot, at = {}; V.set(p.j.chest.x, p.j.chest.y, 0.2); this.toCanvas(V, at); if (!at.inside) return;
    const S = p.rig.S, R = 80 * S * (this.big ? 1.4 : 1) * Math.min(1.3, app.ws + 0.2);
    this.splat(s, at.u, at.v, R, true); for (let i = 0; i < 5; i++) this.splat(s, at.u + rnd(-1, 1) * R * 1.2, at.v + rnd(-1, 1) * R * 0.8, R * rnd(0.25, 0.45), true);
    this.splats[s]++;
    app.fx.word({ x: p.j.head.x, y: p.j.head.y + 1.2 * S }, pick(WORDS), '#fff', PLAYER_CSS[s]); app.fx.burst(p.j.chest, { count: 26, colors: [p.color, 0xffffff], speed: 8, size: 0.3 });
    app.fx.shake(0.15); app.audio.smash(); app.photos?.moment(s, 4, 'SPLAT!');
  }
  // paint bombs drift across: punch one and it bursts all over the canvas in your colour
  updateBombs(dt, t, players) {
    const { app } = this, { fx, audio } = app, k = app.ws;
    this.bombT -= dt;
    if (this.bombT <= 0 && players.length) {
      this.bombT = rnd(5, 8) * (this.big ? 0.6 : 1); const dir = Math.random() < 0.5 ? -1 : 1;
      const g = new THREE.Group(), m = toonMat(0x2a2148, { rim: 0xff7ab8 }); const b = inked(GEO.sph, m, INKS); g.add(b);
      const fuse = inked(GEO.cyl, toonMat(0xffd23f), INK_THIN); fuse.scale.set(0.12, 0.45, 0.12); fuse.position.y = 0.95; g.add(fuse);
      for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(GEO.sph, toonMat([0xff4d6d, 0x19c9c0, 0xffc21a, 0x9a5bff][i])); const a = i * 1.57 + 0.7; sp.scale.set(0.2, 0.17, 0.05); sp.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.66, 0.28); sp.lookAt(sp.position.x * 9, sp.position.y * 9, 3); g.add(sp); }
      addFace(g, 0.98, -0.1, 0.9, 'wow');
      app.root.add(g); this.bombs.push({ g, x: -dir * (app.half + 1), y: rnd(0.2, 2.4) * k + (k < 1 ? app.ground + 4 : 0), vx: dir * rnd(1.6, 2.4) * k, r: 0.7 * k, ph: rnd(0, 6) });
      audio.whoosh(false);
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i]; b.x += b.vx * dt; const y = b.y + Math.sin(t * 2.4 + b.ph) * 0.4 * k;
      b.g.position.set(b.x, y, 0.4); b.g.scale.setScalar(b.r); b.g.rotation.z = Math.sin(t * 3 + b.ph) * 0.3;
      if (Math.random() < dt * 25) fx.spawn(b.x, y + 0.9 * b.r, 0.6, rnd(-1, 1), rnd(1, 2.5), 0, 0xffd23f, 0.12, 0.35, 2, 1);
      if (Math.abs(b.x) > app.half + 2) { b.g.removeFromParent(); this.bombs.splice(i, 1); continue; }
      for (const p of players) {
        const S = p.rig.S; let hit = false;
        for (const n of ['haL', 'haR', 'head']) if (Math.hypot(p.j[n].x - b.x, p.j[n].y - y) < b.r + 0.4 * S) hit = true;
        if (!hit) continue;
        // KABOOM: a ring of big splats around where it burst
        const at = {}; V.set(b.x, y, 0.4); this.toCanvas(V, at);
        if (at.inside) { this.splat(p.slot, at.u, at.v, 95, true); for (let k2 = 0; k2 < 9; k2++) { const a = k2 / 9 * 6.283; this.splat(p.slot, at.u + Math.cos(a) * rnd(90, 170), at.v + Math.sin(a) * rnd(60, 120), rnd(28, 52), true); } }
        fx.pow({ x: b.x, y, z: 0.6 }, p.color, 1.6 * k); fx.burst({ x: b.x, y, z: 0.6 }, { count: 40, colors: [p.color, 0xffffff, 0xffd23f], speed: 11, size: 0.32 }); fx.word({ x: b.x, y: y + 1 }, 'KA-BLAM!', '#ffd23f', PLAYER_CSS[p.slot]);
        fx.shake(0.3); fx.hitstop(0.08); audio.smash(); audio.gold(); app.photos?.moment(p.slot, 5, 'KA-BLAM!');
        b.g.removeFromParent(); this.bombs.splice(i, 1); break;
      }
    }
  }

  results() {
    const slots = [...this.app.seen].sort((a, b) => this.count[b] - this.count[a]), top = slots[0];
    const pct = (s) => Math.round(this.count[s] / (GW * GH) * 100);
    return { title: top !== undefined && slots.length > 1 ? `${PLAYER_NAMES[top]} painted the town!` : 'What a masterpiece!', note: slots.map(s => `${PLAYER_NAMES[s]} ${pct(s)}%`).join(' · ') + ` of the canvas` };
  }
  lookTarget(p) { const b = this.bombs[0]; return b ? { x: b.x, y: b.g.position.y } : null; }
  // pretend players scrub big circles across their part of the canvas, hop now and then, and swat bombs
  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    const S = p.rig.S, cx = bot.home + Math.sin(t * 0.35 + i) * 2.2, hy = p.j.chest.y + 0.3 * S, w = (1.4 + 0.3 * i) * S, sp = 5 + i;
    const b = this.bombs.find(q => Math.abs(q.x - bot.x) < 2.5);
    const hands = [{ x: cx - w + Math.cos(t * sp) * 0.9 * S, y: hy + Math.sin(t * sp) * 1.2 * S }, { x: cx + w + Math.cos(t * sp + 2) * 0.9 * S, y: hy + Math.sin(t * sp + 2) * 1.2 * S }];
    if (b) hands[b.x > bot.x ? 1 : 0] = { x: b.x, y: b.g.position.y };
    return { x: cx, hands, handSpeed: 18, jump: Math.sin(t * 0.9 + i * 2) > 0.97, followPointer: false };
  }
  dispose() { for (const b of this.bombs) b.g.removeFromParent(); this.board.removeFromParent(); this.tex.dispose(); this.app.hud.hint(''); }
}
