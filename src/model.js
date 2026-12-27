// The sculpted hero parts (made by tools/art/heroes.py) and how they are dressed:
// one mesh per hero holds the body, clothes, hands, shoes, head and hair, so a whole
// hero is drawn in a single call, plus one more for its ink line.
import * as THREE from 'three';
import url from './assets/heroes.bin?url';

export const SLOT = { SKIN: 0, MAIN: 1, DARK: 2, ACC: 3, SHIN: 4, GLOVE: 5, SHOE: 6, WHITE: 7, HAIR: 8, INK: 9, MAIN2: 10, FACE: 11, GOLD: 12, GLASS: 13 };
export const REST = { SH: 0.397, EL: 0.949, WR: 1.449, HIPX: 0.2, KN: -0.845, AN: -1.69, HEAD_Y: 1.5, HEAD_Z: 0.035, R: 0.37 };
let head = null, buf = null;
export let BONE = {};
export async function loadHeroes() {
  const inline = globalThis.__WW_HEROES; // the single-file preview carries the parts with it
  const ab = inline ? Uint8Array.from(atob(inline), c => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer();
  const n = new DataView(ab).getUint32(0, true); head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))); buf = ab.slice(4 + n);
  head.bones.forEach((b, i) => { BONE[b] = i; }); head.by = Object.fromEntries(head.pieces.map(p => [p.name, p]));
}
const wants = (p, cut, style) => p.cut === '*' || p.cut === cut || p.cut === 'hair:' + style || p.cut === '*open' || p.cut === '*fist';
const cache = new Map();
// Everything for one outfit cut and hair style in one geometry. Both hand shapes are in it; the shader hides the one not in use.
export function heroGeometry(cut, style) {
  const key = cut + '|' + style; if (cache.has(key)) return cache.get(key);
  const list = head.pieces.filter(p => wants(p, cut, style));
  let nv = 0, nt = 0; for (const p of list) { nv += p.nv; nt += p.nt; }
  const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), skin = new Uint8Array(nv * 4), info = new Uint8Array(nv * 4), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(nt * 3);
  let v = 0, i = 0;
  for (const p of list) {
    const P = new Int16Array(buf, p.pos, p.nv * 3), S = new Uint8Array(buf, p.skin, p.nv * 4), I = new Uint16Array(buf, p.idx, p.nt * 3);
    for (let k = 0; k < p.nv * 3; k++) pos[v * 3 + k] = P[k] * head.scale;
    nrm.set(new Int8Array(buf, p.nrm, p.nv * 4), v * 4);
    for (let k = 0; k < p.nv; k++) { skin.set(S.subarray(k * 4, k * 4 + 3), (v + k) * 4); info[(v + k) * 4] = p.mat; info[(v + k) * 4 + 1] = S[k * 4 + 3]; info[(v + k) * 4 + 2] = p.cut === '*open' ? 1 : p.cut === '*fist' ? 2 : 0; }
    for (let k = 0; k < p.nt * 3; k++) idx[i + k] = I[k] + v;
    v += p.nv; i += p.nt * 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute('aSkin', new THREE.BufferAttribute(skin, 4)); g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  cache.set(key, g); return g;
}
export function pieceGeometry(name) { // a single part, unskinned
  const p = head.by[name], g = new THREE.BufferGeometry(), P = new Int16Array(buf, p.pos, p.nv * 3), pos = new Float32Array(P.length), N = new Int8Array(buf, p.nrm, p.nv * 4), nr = new Float32Array(p.nv * 3);
  for (let k = 0; k < P.length; k++) pos[k] = P[k] * head.scale; for (let k = 0; k < p.nv; k++) for (let c = 0; c < 3; c++) nr[k * 3 + c] = N[k * 4 + c] / 127;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.idx, p.nt * 3), 1)); return g;
}
export const hairPiece = (style) => head.by['hair_' + style];
export function hairTriangles(style) { const p = hairPiece(style); return { P: new Int16Array(buf, p.pos, p.nv * 3), I: new Uint16Array(buf, p.idx, p.nt * 3), s: head.scale }; }
