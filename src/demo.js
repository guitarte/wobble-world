// Coach Dot shows the move. While the how-to card is up before a game, Coach Dot stands on a
// riser beside it and acts out what the game wants (punch up, duck, swing, flap) in a short
// loop, so players who cannot read yet still see what to do. Arms are [shoulder, elbow] in
// degrees (0 hanging down, 180 straight up); c is a crouch, l a lean, j a jump.
import { Coach } from './games/dance.js';

const L0 = [{ dx: 0, lift: 0 }, { dx: 0, lift: 0 }], WIDE = [{ dx: -0.18, lift: 0 }, { dx: 0.18, lift: 0 }];
const P = (a, b, o = {}) => ({ a: [a, b], c: o.c || 0, l: o.l || 0, s: o.s || 0, j: o.j || 0, legs: o.legs || L0 });
const DOWN = [12, 8], UP = [165, 5], OUT = [90, 0], GUARD = [40, 110];
// each: the poses to cycle, and how long each is held (seconds)
export const DEMOS = {
  jelly: { keys: [P(UP, DOWN), P(DOWN, UP), P([60, 0], [60, 0], { c: 0.4 })], hold: 0.5 },
  walls: { keys: [P([125, 0], [125, 0], { legs: WIDE }), P([150, 120], [150, 120], { c: 0.55 }), P(UP, UP)], hold: 0.75 },
  comet: { keys: [P([110, 50], [110, 50]), P([95, 0], GUARD, { l: -8 }), P(GUARD, [95, 0], { l: 8 })], hold: 0.55 },
  chop: { keys: [P([165, 0], DOWN), P([25, 0], DOWN, { l: 6 }), P(DOWN, [165, 0]), P(DOWN, [25, 0], { l: -6 })], hold: 0.3 },
  pow: { keys: [P(UP, UP), P([110, 60], [110, 60], { c: 0.3 })], hold: 0.45 },
  balloon: { keys: [P([175, 0], DOWN, { j: 0.2 }), P(DOWN, DOWN), P(DOWN, [175, 0], { j: 0.2 }), P(DOWN, DOWN)], hold: 0.35 },
  wing: { keys: [P(OUT, OUT, { l: -16 }), P(OUT, OUT, { l: 16 }), P([120, 0], [120, 0]), P([60, 0], [60, 0])], hold: 0.45 },
  laser: { keys: [P(UP, UP, { j: 0.9 }), P(DOWN, DOWN), P([60, 100], [60, 100], { c: 0.9 }), P(DOWN, DOWN)], hold: 0.45 },
  trot: { keys: [P([30, 90], [60, 90], { legs: [{ dx: 0, lift: 0.5 }, { dx: 0, lift: 0 }] }), P([60, 90], [30, 90], { legs: [{ dx: 0, lift: 0 }, { dx: 0, lift: 0.5 }] })], hold: 0.22 },
  bowl: { keys: [P(DOWN, [5, 0]), P(DOWN, [-20, 0], { c: 0.2 }), P(DOWN, [150, 0], { l: -6 }), P(DOWN, DOWN)], hold: 0.4 },
  beat: { keys: [P([140, 0], GUARD), P(GUARD, [140, 0]), P([70, 0], GUARD), P(GUARD, [70, 0]), P([150, 120], [150, 120], { c: 0.6 })], hold: 0.42 },
  splat: { keys: [P([140, 20], [60, 20], { s: -0.3 }), P([60, 20], [140, 20], { s: 0.3 }), P(UP, UP, { j: 0.8 }), P([110, 0], [110, 0])], hold: 0.4 },
  freeze: { keys: [P([60, 80], [120, 60], { s: -0.3, c: 0.2 }), P([120, 60], [60, 80], { s: 0.3 }), P([150, 0], [40, 0], { l: 10 }), P([150, 0], [40, 0], { l: 10 })], hold: 0.4 },
  dot: { keys: [P([150, 140], [150, 140]), P(UP, UP), P(OUT, OUT), P(DOWN, DOWN, { c: 0.7 })], hold: 0.6 },
  climb: { keys: [P(UP, [30, 60]), P([40, 70], [30, 60], { c: 0.15 }), P([30, 60], UP), P([30, 60], [40, 70], { c: 0.15 })], hold: 0.45 },
  toss: { keys: [P([170, 60], DOWN, { l: 6 }), P([60, 0], DOWN, { l: -6 }), P(DOWN, [170, 60], { l: -6 }), P(DOWN, [60, 0], { l: 6 })], hold: 0.32 },
  topple: { keys: [P(OUT, OUT, { l: -6 }), P(OUT, OUT, { l: 6 }), P([100, 20], [100, 20])], hold: 0.6 },
};
const mix = (p, q, k) => {
  const m = (a, b) => a + (b - a) * k;
  return { a: [[m(p.a[0][0], q.a[0][0]), m(p.a[0][1], q.a[0][1])], [m(p.a[1][0], q.a[1][0]), m(p.a[1][1], q.a[1][1])]], c: m(p.c, q.c), l: m(p.l, q.l), s: m(p.s, q.s), j: m(p.j, q.j),
    legs: [0, 1].map(i => ({ dx: m(p.legs[i].dx, q.legs[i].dx), lift: m(p.legs[i].lift, q.legs[i].lift) })) };
};

export class Demo {
  constructor(app, id, accent, x = 6.3) {
    this.app = app; this.d = DEMOS[id]; this.t = 0;
    this.coach = new Coach(app, accent); this.coach.x = x; this.coach.h = 3.4; this.coach.rise = 1.7; this.coach.wide = 0.56;
    this.coach.holder.position.z = -5;
  }
  update(dt, t) {
    this.t += dt; const { keys, hold } = this.d, f = this.t / hold, i = Math.floor(f), k = f - i;
    // snap into each pose and hold it, comic style
    const e = Math.min(1, k * 3.2), a = keys[i % keys.length], b = keys[(i + 1) % keys.length];
    this.coach.update(k < 0.32 ? mix(a, b, e * e * (3 - 2 * e)) : b, dt, t);
  }
  dispose() {
    const fx = this.app.fx, j = this.coach.rig.j; fx.burst(j.chest, { count: 24, colors: [0xffffff, 0xff4fa3], speed: 6, size: 0.3 }); fx.ring(j.chest, 0xffffff, 2.4, 0.4);
    this.coach.avatar.dispose(); this.coach.holder.removeFromParent();
  }
}
