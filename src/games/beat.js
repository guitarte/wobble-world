// Beat Burst: a rhythm game for the whole body. Stars fly out of the stage toward four
// pads around each player (two high, two low) and land exactly on the beat: punch each
// one as it arrives. Paired stars want both hands, a bar at head height wants a duck, and
// the chorus throws gold. The chart is written on the fly from the song's own sections,
// so every track plays differently, and it gets busier as the song goes on.
import * as THREE from 'three';
import { toonMat } from '../toon.js';
import { rnd, pick, clamp, hex, GEO, INKS, INK_THIN, whiteM, inkM, flat, glowM, inked } from './kit.js';

const PADS = [[-1, 1], [1, 1], [-1, 0], [1, 0]];       // where the pads sit around a player: side, high or low
const SIDE_COL = [0xff4fa3, 0x23e6ff], GOLD = 0xffd23f;
const FAR = -17, NEAR = 0.35;                          // a star starts far back and arrives just in front of the player
const WIN = { perfect: 0.13, great: 0.26, ok: 0.4 };   // timing windows, in beats
const TRACKS = ['pop', 'kpop', 'hiphop', 'funk', 'arcade'];
const WORDS = { perfect: ['PERFECT!', 'NAILED IT!', 'BOOM!'], great: ['GREAT!', 'NICE!'], ok: ['OK!', 'GOOD'] };
const BAR = new THREE.BoxGeometry(1, 0.22, 0.22);

const STAR_M = new Map(); // a star's materials never change, so each colour's are shared by every star
const starMats = (color) => { if (!STAR_M.has(color)) STAR_M.set(color, { m: toonMat(color, { rim: 0xffffff, rimAmt: 0.9 }), glow: glowM(color, 0.35), gold: glowM(GOLD, 0.8) }); return STAR_M.get(color); };
function makeStar(color, gold) {
  const M = starMats(color), g = new THREE.Group(), m = M.m;
  const s = inked(GEO.star, m, INKS); s.scale.set(0.8, 0.8, 1); g.add(s);
  const c = new THREE.Mesh(GEO.disc, whiteM); c.scale.setScalar(0.16); c.position.z = 0.17; g.add(c);
  if (gold) { const h = new THREE.Mesh(GEO.ring, M.gold); h.scale.setScalar(0.95); g.add(h); }
  const glow = new THREE.Mesh(GEO.disc, M.glow); glow.scale.setScalar(0.85); glow.position.z = -0.1; g.add(glow);
  g.userData = { m, glow }; return g;
}
function makePad(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(GEO.ring, flat(color, { transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })); g.add(ring);
  const back = new THREE.Mesh(GEO.disc, flat(color, { transparent: true, opacity: 0.16, depthWrite: false })); back.position.z = -0.02; g.add(back);
  const ink = new THREE.Mesh(GEO.ring, flat(0x140c2a, { transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); ink.scale.setScalar(1.08); ink.position.z = -0.01; g.add(ink);
  // the approach ring: shrinks onto the pad as the next star arrives
  const app = new THREE.Mesh(GEO.ring, flat(0xffffff, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); app.position.z = 0.02; g.add(app);
  g.userData = { ring, back, app }; return g;
}

export class BeatBurst {
  static id = 'beat'; static title = 'Beat Burst'; static blurb = 'Punch the stars right on the beat'; static icon = 'beat';
  static colors = ['#ff4fa3', '#5a35d6']; static theme = 'stage'; static music = 'pop'; static stars = [2500, 5500, 9000]; static ar = true;
  static howto = ['Stars fly at the four rings around you', 'Punch each star just as it lands in its ring', 'Two stars at once: use both hands', 'A bar at head height: duck under it!'];

  constructor(app, opts = {}) {
    this.app = app; this.done = false; this.clock = 0; this.shift = 0; this.lastBeat = null; this.lanes = {}; this.notes = []; this.chart = [];
    this.track = TRACKS.includes(opts.genre) ? opts.genre : pick(TRACKS); app.audio.playMusic(this.track);
    this.label = { pop: 'Pop', kpop: 'K-pop', hiphop: 'Hip hop', funk: 'Funk', arcade: 'Arcade' }[this.track] + ' track';
    const bpm = app.audio.bpm; this.lead = Math.max(2, Math.round(1.7 * bpm / 60)); // beats a star is in flight
    this.bars = Math.round(66 * bpm / 60 / 4 / 4) * 4;                           // about 66 seconds, in whole phrases
    this.combo = [0, 0, 0, 0]; this.best = [0, 0, 0, 0]; this.hits = [0, 0, 0, 0]; this.perfects = [0, 0, 0, 0]; this.total = 0;
    this.lines = new THREE.Group(); app.root.add(this.lines);
  }
  beatNow() { const a = this.app.audio; return (a.ready && a.track ? a.beat : this.clock * (a.bpm / 60)) - this.shift; }
  get time() { return this.end ? Math.max(0, (this.end - this.beatNow()) * 60 / this.app.audio.bpm) : 70; }

  start() {
    this.b0 = Math.ceil((this.beatNow() + this.lead + 0.5) / 4) * 4; // the first star lands on a downbeat
    this.chart = this.write(); this.end = this.b0 + this.bars * 4 + 2; this.total = this.chart.length;
    this.app.hud.setTimer(this.time); this.app.hud.hint('Punch the stars as they land in the rings!'); this.hintT = 5;
  }
  idle(dt) { this.clock += dt; for (const p of this.app.players) this.layout(this.lane(p), p, dt); this.decorate(dt); }

  // ---------------------------------------------------------------- the chart
  // Phrases of four bars follow the song's shape: an easy groove, then the melody,
  // a breakdown, and a chorus where everything doubles up. Each lap gets busier.
  write() {
    const out = []; let side = 0, lastPad = -1, lastB = -9;
    const put = (b, pad, kind = 'tap') => { out.push({ b, pad, kind }); lastPad = pad; lastB = b; };
    const nextPad = (b, high) => {
      // close together: switch hands so nobody has to cross over too fast
      if (b - lastB < 0.75 && lastPad >= 0) side = 1 - (lastPad % 2); else side = Math.random() < 0.5 ? side : 1 - side;
      const row = high ?? (Math.random() < 0.6 ? 0 : 1); return row * 2 + side;
    };
    for (let bar = 0; bar < this.bars; bar++) {
      const b = this.b0 + bar * 4, lap = Math.floor(bar / 16), sec = (bar % 16) >> 2, q = bar % 4, hard = Math.min(2, lap + (bar >= this.bars - 4 ? 1 : 0));
      if (sec === 0) { // groove: on the one and the three, then every beat
        const step = hard ? 1 : 2; for (let k = 0; k < 4; k += step) put(b + k, nextPad(b + k));
      } else if (sec === 1) { // melody: every beat, with a pair to finish each bar
        for (let k = 0; k < 3; k++) put(b + k, nextPad(b + k));
        if (q % 2) { put(b + 3, 0, 'pair'); } else if (hard) { put(b + 3, nextPad(b + 3)); put(b + 3.5, nextPad(b + 3.5)); } else put(b + 3, nextPad(b + 3));
      } else if (sec === 2) { // breakdown: room to breathe, a duck under the bar, then a build
        if (q === 0 || q === 2) { put(b, nextPad(b, 0)); put(b + 2, 0, 'duck'); }
        else if (q === 1) { put(b, 2, 'pair'); put(b + 2, nextPad(b + 2)); }
        else for (let k = 0; k < 4; k += hard ? 0.5 : 1) put(b + k, nextPad(b + k)); // the drum roll
      } else { // chorus: every beat, off-beats when it is hard, gold on the downbeats
        for (let k = 0; k < 4; k++) { put(b + k, nextPad(b + k), k === 0 && q % 2 === 0 ? 'gold' : 'tap'); if (hard && k % 2 === 1) put(b + k + 0.5, nextPad(b + k + 0.5)); }
        if (q === 3) out[out.length - 1].kind = 'pair';
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- each player's pads
  lane(p) {
    let L = this.lanes[p.slot]; if (L) return L;
    const g = new THREE.Group(); this.app.root.add(g);
    const pads = PADS.map((_, i) => { const m = makePad(SIDE_COL[i % 2]); g.add(m); return m; });
    L = this.lanes[p.slot] = { g, pads, at: PADS.map(() => new THREE.Vector3()), cx: p.j.hipC.x, base: p.rig.floorY, S: p.rig.S, next: 0, inside: [[0, 0], [0, 0], [0, 0], [0, 0]], flash: [0, 0, 0, 0] };
    this.layout(L, p, 1);
    return L;
  }
  // The pads ride along with the player, smoothly, scaled to their size on screen.
  layout(L, p, dt) {
    const k = Math.min(1, dt * 5), S = p.rig.S; L.S += (S - L.S) * k; L.cx += (p.j.hipC.x - L.cx) * k; L.base += (p.rig.floorY - L.base) * k;
    const s = L.S, ys = [L.base + 3.05 * s, L.base + 1.55 * s], xo = [1.4 * s, 1.25 * s];
    PADS.forEach(([sx, hi], i) => { L.at[i].set(L.cx + sx * xo[hi ? 0 : 1], ys[hi ? 0 : 1], NEAR); L.pads[i].position.copy(L.at[i]); L.pads[i].scale.setScalar(0.5 * s); });
  }

  // ---------------------------------------------------------------- play
  update(dt, t, players) {
    const { app } = this, { hud, audio, fx } = app;
    this.clock += dt;
    // after a pause the song has run on without us: slide the chart along so nothing is missed
    let now = this.beatNow(); const step = dt * audio.bpm / 60;
    if (this.lastBeat !== null && now - this.lastBeat > step + 0.6) { this.shift += now - this.lastBeat - step; now = this.beatNow(); }
    this.lastBeat = now;
    hud.setTimer(this.time); if (now >= this.end) { this.done = true; return; }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) hud.hint(''); }
    if (!this.hype && now >= this.b0 + (this.bars - 4) * 4) { this.hype = true; audio.hype(true); hud.banner('Final chorus!', '#ffd23f', 1.4, 'Gold all the way'); fx.speedLines(); }

    for (const p of players) { const L = this.lane(p); this.layout(L, p, dt); this.feel(L, p, dt); }
    for (const s in this.lanes) if (!players.some(p => p.slot === +s)) { this.lanes[s].g.visible = false; } else this.lanes[s].g.visible = true;

    // launch every star that should be in the air by now, for everybody on stage
    for (const p of players) {
      const L = this.lanes[p.slot];
      while (L.next < this.chart.length && this.chart[L.next].b - this.lead <= now) { this.launch(L, p, this.chart[L.next]); L.next++; }
    }
    this.fly(now, dt, t, players);
    this.decorate(dt, now);
  }
  launch(L, p, c) {
    const pads = c.kind === 'pair' ? [c.pad - (c.pad % 2), c.pad - (c.pad % 2) + 1] : c.kind === 'duck' ? [] : [c.pad];
    const pair = pads.length > 1 ? {} : null;
    for (const i of pads) {
      const gold = c.kind === 'gold', col = gold ? GOLD : SIDE_COL[i % 2], mesh = makeStar(col, gold); this.app.root.add(mesh);
      const n = { slot: p.slot, L, pad: i, b: c.b, kind: c.kind, mesh, col, pair, x0: (L.at[i].x - L.cx) * 0.25 + L.cx * 0.6, y0: L.at[i].y + 2.2 * L.S, spin: rnd(-1, 1) };
      if (pair) pair[i] = n; this.notes.push(n);
    }
    if (c.kind === 'duck') {
      const m = inked(BAR, toonMat(0xff5a36, { rim: 0xffffff }), INKS), stripes = new THREE.Mesh(BAR, flat(0xffd23f)); stripes.scale.set(0.3, 1.05, 1.05); m.add(stripes);
      this.app.root.add(m); this.notes.push({ slot: p.slot, L, pad: -1, b: c.b, kind: 'duck', mesh: m, col: 0xff5a36, x0: L.cx, y0: L.base + 3.2 * L.S });
    }
  }
  fly(now, dt, t, players) {
    const { app } = this, { fx, audio } = app;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i], L = n.L, m = n.mesh, left = n.b - now;
      if (n.gone !== undefined) { // a hit star bursts outward, a missed one sails past and fades
        n.gone -= dt; m.scale.multiplyScalar(n.hit ? 1 + dt * 9 : 1 - dt * 2.5); m.position.z += dt * (n.hit ? -2 : 10);
        if (n.gone <= 0) { m.removeFromParent(); this.notes.splice(i, 1); } continue;
      }
      const k = clamp(1 - left / this.lead, 0, 1.2), e = k * k * (3 - 2 * Math.min(1, k)) ; // ease in, so they rush the last stretch
      if (n.kind === 'duck') {
        const w = 2.6 * L.S; m.scale.set(w, L.S * 1.2, L.S * 1.2);
        m.position.set(L.cx, L.base + 3.05 * L.S, FAR + (NEAR - FAR) * Math.min(1, k) + (k > 1 ? (k - 1) * 20 : 0));
        if (Math.abs(left) < 0.2 && !n.checked) {
          const p = players.find(q => q.slot === n.slot); n.checked = true;
          if (p && (p.rig.crouch > 0.4 || p.j.head.y < L.base + 2.45 * L.S)) this.score(n, p, 'perfect', { x: L.cx, y: L.base + 3.2 * L.S, z: 0.5 });
          else if (p) this.miss(n, p, true);
        }
        if (left < -0.6) { n.gone = 0.3; }
        continue;
      }
      const at = L.at[n.pad], x = n.x0 + (at.x - n.x0) * Math.min(1, e), y = n.y0 + (at.y - n.y0) * Math.min(1, e), z = FAR + (NEAR - FAR) * Math.min(1, e) + (k > 1 ? (k - 1) * 30 : 0);
      m.position.set(x, y, z); m.rotation.z += dt * (2 + 4 * k) * (n.spin > 0 ? 1 : -1); m.scale.setScalar(L.S * (0.6 + 0.4 * Math.min(1, k)) * (1 + 0.12 * app.env.beatPulse));
      if (k > 0.55 && Math.random() < dt * 30) fx.trail({ x, y, z: z + 0.2 }, n.col, 0.14 * L.S);
      if (left < -WIN.ok) { const p = players.find(q => q.slot === n.slot); this.miss(n, p); }
    }
  }
  // A hand counts when it is in the ring and moving, or only just arrived: a punch, not a hand parked there.
  feel(L, p, dt) {
    const now = this.beatNow(), S = L.S, r = 0.62 * S;
    for (let i = 0; i < 4; i++) {
      const at = L.at[i];
      for (let h = 0; h < 2; h++) {
        const hd = p.rig.hands[h], inside = Math.hypot(hd.x - at.x, hd.y - at.y) < r;
        L.inside[i][h] = inside ? L.inside[i][h] + dt : 0;
        if (!inside || (L.inside[i][h] > 0.45 && p.rig.handVel[h].length() < 1.6 * S)) continue;
        // the star nearest its moment on this pad
        let best = null, bd = 9;
        for (const n of this.notes) if (n.slot === p.slot && n.pad === i && n.gone === undefined && Math.abs(n.b - now) < bd) { bd = Math.abs(n.b - now); best = n; }
        if (best && bd <= WIN.ok) this.score(best, p, bd <= WIN.perfect ? 'perfect' : bd <= WIN.great ? 'great' : 'ok', { x: at.x, y: at.y, z: 0.6 });
      }
      L.flash[i] = Math.max(0, L.flash[i] - dt * 4);
    }
  }
  score(n, p, grade, pos) {
    const { app } = this, { fx, audio } = app, s = p.slot, L = n.L;
    n.gone = 0.18; n.hit = true; if (n.pad >= 0) L.flash[n.pad] = 1;
    // a pair only pays once both of its stars are in, and pays double
    if (n.pair) { n.grade = grade; const all = Object.values(n.pair); if (!all.every(x => x.hit)) { audio.tick(); fx.burst(pos, { count: 8, colors: [n.col, 0xffffff], speed: 4 }); return; } if (all.some(x => x.grade !== 'perfect')) grade = grade === 'perfect' ? 'great' : grade; }
    this.combo[s]++; this.best[s] = Math.max(this.best[s], this.combo[s]); this.hits[s]++; if (grade === 'perfect') this.perfects[s]++;
    const mult = Math.min(4, 1 + Math.floor(this.combo[s] / 10)), gold = n.kind === 'gold', base = { perfect: 100, great: 70, ok: 40 }[grade] * (n.pair ? 2 : 1) * (gold ? 2 : 1);
    app.addScore(s, base * mult, pos, { color: gold ? '#ffd23f' : grade === 'perfect' ? '#fff' : undefined, sub: mult > 1 ? 'x' + mult : '', cheer: grade === 'perfect' ? 0.4 : 0.2, cls: gold || n.pair ? 'big' : '' });
    fx.burst(pos, { count: grade === 'perfect' ? 22 : 12, colors: [n.col, 0xffffff, GOLD], speed: grade === 'perfect' ? 8 : 5, size: 0.24 * L.S });
    fx.pow(pos, n.kind === 'duck' ? 0xffd23f : n.col, (grade === 'perfect' ? 0.9 : 0.6) * L.S); fx.ring(pos, n.col, 1.6 * L.S, 0.35, 0.3 * L.S);
    if (grade === 'perfect') { audio.perfect(); fx.word({ x: pos.x, y: pos.y + 0.9 * L.S }, pick(WORDS.perfect), '#fff', hex(n.col)).classList.add('small'); } else { audio.good(); fx.popup({ x: pos.x, y: pos.y + 0.7 * L.S }, pick(WORDS[grade]), '#fff', 'small'); }
    if (gold || n.pair) { fx.shake(0.12); app.cam.punch(0.08); audio.gold(); }
    if (this.combo[s] % 25 === 0) { fx.word({ x: p.j.head.x, y: p.j.head.y + 1.8 * L.S }, `${this.combo[s]} COMBO!`, '#ffd23f', '#ff4fa3'); audio.cheer(0.7); fx.confetti(pos, 30); }
    app.hud.setScore(s, app.scores[s], mult > 1 ? 'x' + mult : `${this.combo[s]} combo`);
  }
  miss(n, p, duck) {
    const { app } = this; n.gone = 0.5; n.hit = false;
    if (n.pair && Object.values(n.pair).some(x => x.hit && x !== n)) { /* half a pair: the combo still breaks */ }
    if (!p) return; const s = p.slot;
    if (this.combo[s] >= 10) { app.audio.fizzle(); app.fx.popup({ x: p.j.head.x, y: p.j.head.y + 1.2 * n.L.S }, 'Combo lost', 'rgba(255,255,255,.75)', 'small'); }
    if (duck) { app.avatars[s]?.ouch(); app.fx.shake(0.15); app.audio.bad(); app.fx.word({ x: n.L.cx, y: n.L.base + 3.3 * n.L.S }, 'BONK!', '#fff', '#ff5a36'); }
    this.combo[s] = 0; app.hud.setScore(s, app.scores[s], '');
  }
  // pads breathe with the beat and light up when a star is close
  decorate(dt, now = this.beatNow()) {
    const pulse = this.app.env.beatPulse;
    for (const s in this.lanes) {
      const L = this.lanes[s];
      L.pads.forEach((pad, i) => {
        const u = pad.userData; let soon = 9;
        for (const n of this.notes) if (n.L === L && n.pad === i && n.gone === undefined) soon = Math.min(soon, n.b - now);
        const near = soon < 9 ? clamp(1 - soon / this.lead, 0, 1) : 0;
        u.app.material.opacity = soon < this.lead ? 0.25 + 0.6 * near : 0; u.app.scale.setScalar(1 + (1 - near) * 1.4);
        u.back.material.opacity = 0.14 + near * 0.3 + L.flash[i] * 0.5; pad.scale.setScalar(0.5 * L.S * (1 + pulse * 0.08 + L.flash[i] * 0.3));
        u.ring.material.color.set(L.flash[i] > 0.1 ? 0xffffff : SIDE_COL[i % 2]);
      });
    }
  }

  results() {
    const slots = [...this.app.seen], best = Math.max(0, ...slots.map(s => this.best[s])), acc = slots.length ? Math.max(...slots.map(s => this.hits[s])) / Math.max(1, this.total) : 0;
    return { title: acc > 0.9 ? 'Full-on star!' : undefined, note: `${this.label}: best combo ${best}, ${Math.round(acc * 100)}% of the stars hit` };
  }
  lookTarget(p) { const L = this.lanes[p.slot]; if (!L) return null; let best = null, bd = 9; const now = this.beatNow(); for (const n of this.notes) if (n.L === L && n.gone === undefined && n.pad >= 0 && n.b - now < bd) { bd = n.b - now; best = L.at[n.pad]; } return best; }
  // pretend players reach for each pad just before its star lands, and duck the bars
  botIntent(i, p, bot, t, playing) {
    if (!playing || !p) return {};
    const L = this.lanes[p.slot]; if (!L) return {};
    const now = this.beatNow(), hands = [null, null], sloppy = [0.05, 0.1, 0.18, 0.25][i];
    let crouch = 0;
    for (const n of this.notes) {
      if (n.L !== L || n.gone !== undefined) continue; const left = n.b - now + sloppy * Math.sin(n.b * 7 + i);
      if (n.kind === 'duck') { if (left < 0.6 && left > -0.3) crouch = 1; continue; }
      if (left > 0.45 || left < -0.3) continue;
      const side = n.pad % 2, at = L.at[n.pad]; if (!hands[side]) hands[side] = { x: at.x + (left > 0.12 ? (side ? 1 : -1) * -0.5 * L.S : 0), y: at.y };
    }
    return { x: bot.home, hands, crouch, handSpeed: 22, arms: [[40, 70], [40, 70]], followPointer: false };
  }
  dispose() { for (const n of this.notes) n.mesh.removeFromParent(); for (const s in this.lanes) this.lanes[s].g.removeFromParent(); this.lines.removeFromParent(); this.app.hud.hint(''); }
}
