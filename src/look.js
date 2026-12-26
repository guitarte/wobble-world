// The light every drawn thing shares. Each world sets these (see env.js), so heroes and
// props pick up the colour of the place they stand in.
import * as THREE from 'three';
const c = (h) => ({ value: new THREE.Color(h) });
export const LOOK = {
  uLight: { value: new THREE.Vector3(-0.44, 0.7, 0.56).normalize() }, // key light, in view space
  uKey: c(0xffffff), uAmb: c(0xffffff),      // tints of the lit and the shaded side
  uRimC: c(0xffffff), uRimA: { value: 0.75 }, // edge light
  uFogC: c(0xffffff), uFog: { value: new THREE.Vector2(60, 200) },
  uDot: { value: 7 }, uTime: { value: 0 }, uWind: { value: 1 },
  uGloss: { value: 0 }, // how much a polished floor mirrors whoever stands on it
};
