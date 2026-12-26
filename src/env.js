// The place the players stand in: sky, clouds, the painted set and everything in it that moves.
// What each world looks like is written down in worlds.js; how it is drawn lives in world.js.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { PaintedSet, Clouds, makeSky, fetchAhead, FL } from './world.js';
import { WORLDS } from './worlds.js';
import { Avatar } from './avatar.js';

export class Environment {
  constructor(scene) {
    this.scene = scene; this.name = null; this.groups = {}; this.sets = {}; this.updaters = {}; this.floorY = FL; this.sink = 0; this.accent = new THREE.Color(0xff4fa3); this.beat = 0; this.beatPulse = 0; this.recent = [];
    this.sky = makeSky(); this.clouds = new Clouds(); this.backdrop = new THREE.Group(); this.backdrop.add(this.sky.mesh, this.clouds.mesh); scene.add(this.backdrop);
    // stock materials need a light to exist; how lit things look is decided in toon.js
    scene.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 1)); this.rate = 1;
  }

  set(name, accent) {
    if (accent !== undefined) this.accent.set(accent);
    if (this.name === name) return;
    this.name = name; const T = WORLDS[name], s = this.sky.u;
    if (!this.groups[name]) {
      const g = new THREE.Group(); this.groups[name] = g; this.scene.add(g); const P = this.sets[name] = new PaintedSet(T.art ?? name, T.set); g.add(P.group); this.updaters[name] = T.build?.(g, this, P) || (() => {});
    }
    this.sets[name].load(); // two paintings stay in memory: this one and the last
    this.recent = [name, ...this.recent.filter(n => n !== name)]; for (const n of this.recent.splice(2)) this.sets[n].unload();
    for (const k in this.groups) this.groups[k].visible = k === name && !this.hidden;
    s.uTop.value.set(T.sky[0]); s.uMid.value.set(T.sky[1]); s.uBot.value.set(T.sky[2]); s.uGround.value.set(T.sky[3]); s.uBand.value.set(...(T.band || [0.06, 0.5])); s.uStars.value = T.stars || 0; s.uRays.value = T.rays || 0; s.uNeb.value = T.nebula?.[0] || 0; if (T.nebula) { s.uNebA.value.set(T.nebula[1]); s.uNebB.value.set(T.nebula[2]); }
    const S = T.sun; s.uSun.value.set(S?.size || 0, S?.glow || 1, S?.amt || 0, 0); if (S) { s.uSunC.value.set(S.color); s.uSunD.value.set(...S.at).normalize(); }
    this.clouds.set(T.clouds, T.cloudCol);
    const L = T.look; LOOK.uKey.value.set(L.key); LOOK.uAmb.value.set(L.amb); LOOK.uRimC.value.set(L.rim); LOOK.uRimA.value = L.rimA ?? 0.75; LOOK.uLight.value.set(...(L.light || [-0.44, 0.7, 0.56])).normalize(); LOOK.uFogC.value.set(L.fog); LOOK.uFog.value.set(...(L.fogAt || [60, 260])); LOOK.uWind.value = T.wind ?? 1; LOOK.uGloss.value = L.gloss ?? 0;
    this.sink = 0; this.clouds.u.uDrop.value = 0;
  }
  // paintings for the other worlds are fetched while the menu is idle, so a game opens straight away
  fetchAhead() { if (this.fetched) return; this.fetched = true; const L = Object.entries(WORLDS).filter(([n]) => n !== this.name).flatMap(([n, T]) => [0, ...(T.set?.layers ?? [-9]).map((_, i) => i + 1)].map(k => `${T.art ?? n}-${k}`)); const go = () => { const n = L.shift(); if (!n) return; fetchAhead(n); setTimeout(go, 500); }; setTimeout(go, 2500); }

  update(dt, t, floorY, beat = 0) {
    LOOK.uTime.value = t;
    this.floorY += (floorY - this.floorY) * Math.min(1, dt * 2); const g = this.groups[this.name]; if (!g) return;
    g.visible = this.backdrop.visible = !this.hidden; if (this.hidden) return; // mirror mode shows the real room instead
    g.position.y = this.floorY - FL - this.sink; this.clouds.u.uDrop.value = this.sink * 0.004;
    this.beat = beat; const bk = beat % 1; this.beatPulse = Math.min(1, 0.34 + bk * 6) * Math.pow(1 - bk, 2.4); // lights swell over a few frames, then fade
     const P = this.sets[this.name], B = WORLDS[this.name]?.beat; P.sunk.value = Avatar.aloft = Math.min(1, this.sink / 3); P.pulse.value = B ? B[0] + B[1] * this.beatPulse : 0; P.accent.value.copy(this.accent);
    P.update(dt); this.clouds.update(dt); this.updaters[this.name](dt, t);
  }
}
