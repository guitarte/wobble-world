// Fewer draw calls for the worlds. A world is built from hundreds of small meshes (each with
// an ink outline that doubles the count), and most of them never move. Phones pay for every
// draw call, so once a world is built we play its animation for a few seconds off screen,
// note which pieces moved or changed colour, and melt everything that stayed put into one
// mesh per look. Anything with a name is left alone, because games look things up by name.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const EMPTY = new THREE.BufferGeometry();
const verOf = (g) => Object.values(g.attributes).map(a => a.version).join() + '/' + (g.index?.version ?? '');
const hex = (c) => (c ? c.getHex() : -1);
function matState(m) { return [hex(m.color), hex(m.emissive), m.opacity, m.emissiveIntensity ?? 0, m.visible].join(); }
// Two materials that would draw the same pixels can share one batch.
function matKey(m) {
  if (m.isMeshToonMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial) {
    return [m.type, hex(m.color), hex(m.emissive), m.emissiveIntensity ?? 0, m.gradientMap?.uuid, m.map?.uuid, m.side, m.fog, m.flatShading, m.vertexColors, m.toneMapped, m.depthWrite, m.depthTest, m.colorWrite, m.polygonOffset, m.alphaTest, m.wireframe].join('|');
  }
  return m.uuid;
}
const attrSig = (g) => Object.keys(g.attributes).sort().map(k => `${k}:${g.attributes[k].itemSize}:${g.attributes[k].normalized}`).join(',') + (g.index ? '|i' : '');

// g: the world's group. step(dt, t): its animation. poke(): anything that changes colour from outside (the accent).
export function batchStatic(g, step, poke) {
  const objs = [], before = new Map(), mats = new Map(), geos0 = new Map();
  g.updateMatrixWorld(true);
  g.traverse(o => { if (o === g) return; objs.push(o); before.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible]); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) if (!mats.has(m)) mats.set(m, matState(m)); if (o.geometry) geos0.set(o.geometry, verOf(o.geometry)); });
  // play the world for twelve seconds of beats
  const gy = g.position.y;
  try { for (let i = 0, t = 0; i < 180; i++) { t += 1 / 15; if (i === 90) poke?.(); step(1 / 15, t, t * 2); } } catch (e) { console.warn('batch: world step failed, leaving it unbatched', e); return 0; }
  g.position.y = gy;
  const moved = new Set(), changed = new Set();
  for (const o of objs) { const [p, q, s, v] = before.get(o); if (!o.position.equals(p) || !o.quaternion.equals(q) || !o.scale.equals(s) || o.visible !== v) moved.add(o); }
  for (const [m, st] of mats) if (matState(m) !== st) changed.add(m);
  // put things back as they were, so the world starts where it was built
  for (const o of objs) { const [p, q, s, v] = before.get(o); o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.visible = v; }
  g.updateMatrixWorld(true);

  const still = (o) => { for (let x = o; x && x !== g; x = x.parent) if (moved.has(x) || x.name || !x.visible || x.userData.live) return false; return true; };
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m4 = new THREE.Matrix4();
  const buckets = new Map();
  for (const o of objs) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !still(o)) continue;
    const mat = o.material, geo = o.geometry;
    if (mat.transparent || changed.has(mat) || verOf(geo) !== geos0.get(geo) || mat.uniforms?.uFlash || geo.morphAttributes?.position || !geo.attributes.position) continue;
    const key = matKey(mat) + '#' + attrSig(geo) + '#' + o.renderOrder;
    if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(o);
  }
  let saved = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { const c = o.geometry.clone(); c.clearGroups(); m4.multiplyMatrices(inv, o.matrixWorld); c.applyMatrix4(m4); if (m4.determinant() < 0) flip(c); return c; });
    let merged = null; try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
    for (const c of geos) c.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, list[0].material); mesh.renderOrder = list[0].renderOrder; mesh.userData.batch = true; mesh.userData.noInk = true;
    g.add(mesh);
    for (const o of list) { o.geometry = EMPTY; o.userData.batched = true; }
    saved += list.length - 1;
  }
  if (/[?&]batchlog/.test(location.search)) console.log('batch', { objs: objs.length, moved: moved.size, changed: changed.size, buckets: buckets.size, saved, sizes: [...buckets.values()].map(l => l.length).sort((a, b) => b - a).slice(0, 12).join(' ') });
  return saved;
}
// a mirrored piece turns inside out when baked: turn its triangles back round
function flip(geo) {
  if (geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } geo.index.needsUpdate = true; return; }
  for (const k in geo.attributes) {
    const at = geo.attributes[k], a = at.array, n = at.itemSize;
    for (let v = 0; v + 2 < at.count; v += 3) for (let j = 0; j < n; j++) { const i1 = (v + 1) * n + j, i2 = (v + 2) * n + j, t = a[i1]; a[i1] = a[i2]; a[i2] = t; }
    at.needsUpdate = true;
  }
}

// A hero's head and shoes are a cluster of pieces that never move against each other: melt
// each cluster's pieces into one mesh per material (and one outline per material).
export function mergeRigid(parent, skip = new Set()) {
  const buckets = new Map();
  for (const o of parent.children) {
    if (!o.isMesh || skip.has(o) || Array.isArray(o.material) || o.material.transparent || o.children.some(c => c !== o.userData.hull) ) continue;
    const hull = o.userData.hull, key = o.material.uuid + '|' + (hull ? hull.material.uuid : '-') + '|' + o.renderOrder + '|' + attrSig(o.geometry);
    if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(o);
  }
  let saved = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); const c = o.geometry.clone(); c.clearGroups(); c.applyMatrix4(o.matrix); if (o.matrix.determinant() < 0) flip(c); return c; });
    let geo = null; try { geo = mergeGeometries(geos, false); } catch (e) { geo = null; }
    for (const c of geos) c.dispose(); if (!geo) continue;
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, list[0].material); m.renderOrder = list[0].renderOrder; m.userData.merged = true;
    const hull = list[0].userData.hull; if (hull) { const h = new THREE.Mesh(geo, hull.material); h.matrixAutoUpdate = false; h.userData.noInk = true; m.add(h); m.userData.hull = h; }
    for (const o of list) parent.remove(o);
    parent.add(m); saved += (list.length - 1) * (hull ? 2 : 1);
  }
  return saved;
}
