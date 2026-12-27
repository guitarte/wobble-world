// Party mode, the Wobble Cup: a run of games picked by a spinning reel, cup points for every
// round (for your place and for the stars you earned), standings between rounds, and a
// champion's podium at the end. One player plays it as a marathon against their own stars.
import { ICONS, CARDS } from './hud.js';
import { PLAYER_CSS, PLAYER_NAMES } from './tracking.js';

const PLACE = [10, 6, 4, 2];        // cup points for 1st to 4th in a round
const STAR = 2;                     // and for each star a player's own score earns
const $ = (id) => document.getElementById(id);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Party {
  // groups: lists of games; the cup takes one from each in turn so every cup has a mix
  constructor(app, groups, rounds = 4, last = []) {
    this.app = app; this.round = 0; this.pts = [0, 0, 0, 0]; this.joined = new Set(); this.history = []; this.album = [];
    const bags = groups.map(g => shuffle(g.filter(G => !last.includes(G.id)).concat(g.filter(G => last.includes(G.id)))));
    this.games = []; for (let i = 0; this.games.length < rounds; i++) { const G = bags[i % bags.length].shift(); if (G && !this.games.includes(G)) this.games.push(G); if (i > 40) break; }
    this.pool = groups.flat();
  }
  get rounds() { return this.games.length; }
  get next() { return this.games[this.round]; }
  get over() { return this.round >= this.games.length; }
  get finalRound() { return this.rounds > 1 && this.round === this.games.length - 1; } // the last round counts double, so the cup is never settled early
  // after a round: points for places (equal scores share) and for each player's own stars
  record(G, slots, scores) {
    const got = {};
    for (const s of slots) {
      const place = slots.filter(o => scores[o] > scores[s]).length;
      const stars = G.stars.filter(v => scores[s] >= v).length;
      const p = ((slots.length > 1 ? PLACE[place] ?? 0 : 0) + stars * STAR) * (this.finalRound ? 2 : 1); got[s] = { p, place, stars };
      this.pts[s] += p; this.joined.add(s);
    }
    this.history.push({ G, got }); this.round++;
    return got;
  }
  // keep a small copy of each round's photos for the collage on the podium
  keepPhotos(G, shots) {
    shots.forEach((sh, s) => {
      if (!sh) return; const c = document.createElement('canvas'); c.width = 150; c.height = 180;
      c.getContext('2d').drawImage(sh.canvas, 0, 0, 150, 180); this.album.push({ slot: s, canvas: c, label: sh.label, game: G.title });
    });
  }
  showAlbum() {
    const el = $('photos'); el.innerHTML = '';
    const pick = shuffle(this.album.slice()).slice(0, 8);
    pick.forEach((a, i) => {
      const side = i % 2 ? 1 : -1, k = i >> 1, col = k % 2, row = k >> 1;
      const d = document.createElement('div'); d.className = 'photo small';
      d.style.setProperty('--pc', PLAYER_CSS[a.slot]); d.style.setProperty('--x', side * (5.75 + col * 1.5)); d.style.setProperty('--y', -0.05 - row * 2.1 - col * 0.25); d.style.setProperty('--r', (side * (3 + ((i * 7) % 6)) * (col ? -1 : 1)) + 'deg'); d.style.animationDelay = (1.2 + i * 0.22) + 's';
      d.appendChild(a.canvas); const cap = document.createElement('div'); cap.className = 'cap'; cap.innerHTML = `<b>${PLAYER_NAMES[a.slot]}</b><span>${a.game}</span>`; d.appendChild(cap); el.appendChild(d);
    });
    el.classList.add('on');
  }
  standings() { return [...this.joined].sort((a, b) => this.pts[b] - this.pts[a]); }
  placeOf(s) { return this.standings().filter(o => this.pts[o] > this.pts[s]).length; }

  // ---------------------------------------------------------------- the screen between rounds
  // The table so far, and a reel that spins through the games before landing on the next one.
  showBoard() {
    const el = $('cup'), app = this.app, G = this.next, last = this.history[this.history.length - 1];
    const rows = this.standings();
    const reel = shuffle(this.pool.filter(x => x !== G)).slice(0, 9).concat([G]);
    el.innerHTML = `<div class="cup-card">
      <div class="cup-head"><span class="cup-trophy">${TROPHY}</span><h2>Wobble Cup</h2><em>${this.finalRound ? 'Final round: double points!' : `Round ${this.round + 1} of ${this.rounds}`}</em></div>
      ${rows.length ? `<div class="cup-rows">${rows.map((s, i) => `<div class="cup-row ${this.placeOf(s) === 0 ? 'lead' : ''}" style="--pc:${PLAYER_CSS[s]};animation-delay:${0.15 + i * 0.12}s"><b>${this.placeOf(s) + 1}</b><i></i><span>${PLAYER_NAMES[s]}</span>${last?.got[s] ? `<small>+${last.got[s].p}</small>` : ''}<strong>${this.pts[s]}</strong><u style="--w:${Math.max(0.04, this.pts[s] / Math.max(1, ...this.pts))}"></u></div>`).join('')}</div>` : `<p class="cup-note">${PLACE[0]} points for winning a round, ${STAR} for every star you earn</p>`}
      <div class="cup-next"><em>Next up</em><div class="reel"><div class="reel-strip">${reel.map(x => `<div class="reel-item" style="--c1:${x.colors[0]};--c2:${x.colors[1]}">${CARDS[x.id] ? `<img src="${CARDS[x.id]}" alt="">` : ICONS[x.icon]}<h3>${x.title}</h3></div>`).join('')}</div></div></div>
    </div>`;
    el.classList.add('on');
    // the reel: fast, then slower, ticking on every game it passes, and a thump when it lands
    const strip = el.querySelector('.reel-strip'), n = reel.length, t0 = performance.now(), dur = 2300, id = this.spinId = (this.spinId || 0) + 1; let lastI = -1;
    const spin = () => {
      if (id !== this.spinId || !el.classList.contains('on')) return;
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3), pos = e * (n - 1), i = Math.floor(pos + 0.5);
      strip.style.transform = `translateY(${-pos * 100 / n}%)`;
      if (i !== lastI) { lastI = i; if (k < 1) app.audio.tally(e); }
      if (k < 1) requestAnimationFrame(spin); else { el.querySelector('.cup-next').classList.add('landed'); app.audio.gold(); app.cam.punch(0.12); app.fx.shake(0.12); app.hud.banner(G.title, '#ffd23f', 1.3, 'Next up', 'low'); }
    };
    setTimeout(() => requestAnimationFrame(spin), 500);
  }
  hideBoard() { this.spinId = (this.spinId || 0) + 1; $('cup').classList.remove('on'); }

  // ---------------------------------------------------------------- the finale
  showPodium() {
    const el = $('cup'), rows = this.standings(), top = rows.slice(0, 3), order = [1, 0, 2].filter(i => top[i] !== undefined);
    const champ = rows.filter(s => this.pts[s] === this.pts[rows[0]]);
    const title = !rows.length ? 'Cup over!' : rows.length === 1 ? `${PLAYER_NAMES[rows[0]]}: ${this.pts[rows[0]]} cup points!` : champ.length > 1 ? 'A shared cup!' : `${PLAYER_NAMES[champ[0]]} wins the cup!`;
    const best = rows.length === 1 ? this.saveSolo(this.pts[rows[0]]) : null;
    el.innerHTML = `<div class="cup-card final">
      <div class="cup-head"><span class="cup-trophy big">${TROPHY}</span><h2>${title}</h2></div>
      <div class="podium">${order.map(i => { const s = top[i], pl = this.placeOf(s); return `<div class="step p${pl + 1}" style="--pc:${PLAYER_CSS[s]};animation-delay:${0.4 + (2 - i) * 0.35}s"><b>${['1st', '2nd', '3rd'][pl]}</b><span>${PLAYER_NAMES[s]}</span><strong>${this.pts[s]}</strong></div>`; }).join('')}</div>
      ${rows.length > 3 ? `<p class="cup-note">${rows.slice(3).map(s => `${PLAYER_NAMES[s]} ${this.pts[s]}`).join(' · ')}</p>` : ''}
      <p class="cup-note">${this.history.map(h => h.G.title).join(' · ')}${best ? ` · ${best}` : ''}</p>
    </div>`;
    el.classList.add('on');
    if (rows.length > 1) for (const s of champ) this.addWin(s);
    this.showAlbum();
    return champ;
  }
  // the house record for one player, and cups won per hero
  saveSolo(v) { let b = 0; try { b = +localStorage.getItem('ww-cup-solo') || 0; if (v > b) localStorage.setItem('ww-cup-solo', v); } catch (e) { /* fine */ } return v > b ? 'New best cup!' : `Best cup: ${b}`; }
  addWin(s) { try { const k = 'ww-cups-' + this.app.heroes.hero(s).id; localStorage.setItem(k, (+localStorage.getItem(k) || 0) + 1); } catch (e) { /* fine */ } }
}

export const TROPHY = `<svg viewBox="0 0 120 120"><path d="M30 14h60v30a30 30 0 0 1-60 0z" fill="#ffd23f" stroke="#140c2a" stroke-width="6" stroke-linejoin="round"/><path d="M30 22H14q0 26 20 30M90 22h16q0 26-20 30" fill="none" stroke="#140c2a" stroke-width="7" stroke-linecap="round"/><path d="M52 72h16v14H52z" fill="#ffb21a" stroke="#140c2a" stroke-width="6"/><path d="M34 88h52l6 20H28z" fill="#ff4d6d" stroke="#140c2a" stroke-width="6" stroke-linejoin="round"/><path d="M44 24v20q0 10 8 14" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/><path d="M60 30l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#fff"/></svg>`;
