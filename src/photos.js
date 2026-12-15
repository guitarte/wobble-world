// Photo finish: every round keeps one snapshot of each player at their biggest moment
// (catching fire, a big jump, a huge score) and pins them up beside the scoreboard as
// comic panels. With a camera it is a real photo of the player, cut out of the camera
// picture; in mirror mode and without a camera it is the hero, cut out of the game.
// The pictures stay on this device and are thrown away with the next round.
import { PLAYER_CSS, PLAYER_NAMES } from './tracking.js';

const W = 300, H = 360;                  // a panel's picture, in pixels
const $ = (id) => document.getElementById(id);
const at = { x: 0, y: 0 };

export class Photos {
  constructor(app) { this.app = app; this.el = $('photos'); this.shots = []; this.queue = []; this.lastT = [-9, -9, -9, -9]; this.pool = []; }
  reset() { this.shots = [null, null, null, null]; this.queue.length = 0; this.lastT = [-9, -9, -9, -9]; this.hide(); }
  // A moment worth keeping. Bigger moments replace smaller ones; at most one picture every two seconds per player.
  moment(slot, weight, label) {
    if (this.app.phase !== 'play' || /[?&]photos=0/.test(location.search)) return;
    const cur = this.shots[slot], t = this.app.t;
    if (t - this.lastT[slot] < 2 || (cur && cur.weight >= weight)) return; // only a better moment; reading the picture back stalls the GPU a little
    if (!this.queue.some(q => q.slot === slot && q.weight >= weight)) this.queue.push({ slot, weight, label });
  }
  // Called right after the frame is drawn, while the picture is still on the canvas.
  take() {
    if (!this.queue.length) return;
    const app = this.app, tr = app.tracker;
    for (const q of this.queue.splice(0, 1)) { // one picture per frame at most
      const p = tr.players[q.slot]; if (!p) continue;
      const c = this.canvas(q.slot), g = c.getContext('2d');
      let ok = false;
      if (tr.mode === 'camera' && !app.ar && p.raw) ok = this.fromCamera(g, p);
      else ok = this.fromScreen(g, p);
      if (!ok) continue;
      this.lastT[q.slot] = app.t; this.shots[q.slot] = { canvas: c, weight: q.weight, label: q.label };
    }
  }
  canvas(slot) {
    // two canvases per player, so a new picture never draws over the one being shown
    const k = slot * 2 + (this.shots[slot]?.canvas === this.pool[slot * 2] ? 1 : 0);
    if (!this.pool[k]) { const c = document.createElement('canvas'); c.width = W; c.height = H; this.pool[k] = c; }
    return this.pool[k];
  }
  // a real photo: the player's own box in the camera picture, a little roomier, the way the mirror shows it
  fromCamera(g, p) {
    const src = this.app.tracker.canvas, b = p.raw, sw = src.width, sh = src.height; if (!sw || !sh) return false;
    let cx = (b.x0 + b.x1) / 2 * sw, cy = (b.y0 + b.y1) / 2 * sh, h = (b.y1 - b.y0) * sh * 1.18, w = h * W / H;
    w = Math.max(w, (b.x1 - b.x0) * sw * 1.15); h = w * H / W;
    g.save(); g.fillStyle = '#140c2a'; g.fillRect(0, 0, W, H);
    if (this.app.tracker.mirror) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(src, cx - w / 2, cy - h / 2, w, h, 0, 0, W, H); g.restore();
    this.ink(g); return true;
  }
  // the hero as the game drew them: their box on screen, cut out of the 3D canvas
  fromScreen(g, p) {
    const app = this.app, cv = app.renderer.domElement, pr = cv.width / app.w, j = p.rig.j, S = p.rig.S;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of [j.head, j.haL, j.haR, j.ftL, j.ftR, j.elL, j.elR]) {
      app.cam.toStage(q.x, q.y, 0, app.w / 2 / app.u, app.h / 2 / app.u, at);
      x0 = Math.min(x0, at.x); x1 = Math.max(x1, at.x); y0 = Math.min(y0, at.y); y1 = Math.max(y1, at.y);
    }
    const m = 0.35 * S; x0 -= m; x1 += m; y0 -= m * 0.5; y1 += m * 1.3;
    let w = x1 - x0, h = y1 - y0; if (w / h < W / H) w = h * W / H; else h = w * H / W;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, u = app.u * pr;
    const sx = (app.w / 2 / app.u + cx - w / 2) * u, sy = (app.h / 2 / app.u - cy - h / 2) * u;
    try { g.drawImage(cv, sx, sy, w * u, h * u, 0, 0, W, H); } catch (e) { return false; }
    this.ink(g); return true;
  }
  // print it like a comic panel: punchier colour and a dot screen in the shadows
  ink(g) {
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(255, 236, 200, .18)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(20, 12, 42, .16)';
    for (let y = 6; y < H; y += 9) for (let x = (y / 9) % 2 ? 4.5 : 0; x < W; x += 9) { const r = 1 + 1.6 * (y / H); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
    g.restore();
  }

  // Pin the panels up at the edges of the screen, two a side, slamming in one after another.
  show(slots, winners = []) {
    const list = slots.filter(s => this.shots[s]); this.el.innerHTML = '';
    if (!list.length) return;
    list.slice(0, 4).forEach((s, i) => {
      const sh = this.shots[s], side = i % 2 ? 1 : -1, row = i >> 1;
      const d = document.createElement('div'); d.className = 'photo' + (winners.includes(s) ? ' win' : '');
      d.style.setProperty('--pc', PLAYER_CSS[s]); d.style.setProperty('--x', side * 6.9); d.style.setProperty('--y', -0.55 - row * 2.25); d.style.setProperty('--r', (side * (2 + i)) + 'deg'); d.style.animationDelay = (0.5 + i * 0.3) + 's';
      d.appendChild(sh.canvas); const cap = document.createElement('div'); cap.className = 'cap'; cap.innerHTML = `<b>${PLAYER_NAMES[s]}</b><span>${sh.label}</span>`; d.appendChild(cap);
      this.el.appendChild(d);
    });
    this.el.classList.add('on');
    setTimeout(() => { if (this.el.classList.contains('on')) this.app.audio.whoosh(false); }, 500);
  }
  hide() { this.el.classList.remove('on'); this.el.innerHTML = ''; }
}
