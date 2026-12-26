// How everything in Wobble World is drawn: two flat tones with a crisp edge and a faint
// print dot in the shade, a cool edge light, a clean highlight, and a brushed ink line.
import * as THREE from 'three';
import { LOOK } from './look.js';

export const TOON = { uDot: LOOK.uDot }; // halftone cell size in device pixels (set on resize)
export const INK = 0x1a0f2e;
const hsl = { h: 0, s: 0, l: 0 };

// Shadows lean toward violet and get richer, not just darker.
export function shadeOf(color, amt = 1) {
  const c = new THREE.Color(color); c.getHSL(hsl, THREE.SRGBColorSpace);
  let dh = 0.72 - hsl.h; if (dh > 0.5) dh -= 1; if (dh < -0.5) dh += 1;
  if (hsl.s < 0.12) { hsl.h = 0.70; dh = 0; hsl.s = 0.30 + hsl.s; } // greys and whites get a clear lilac shade
  c.setHSL((hsl.h + dh * 0.16 * amt + 1) % 1, Math.min(1, hsl.s * 1.05 + 0.04), hsl.l * (1 - 0.32 * amt), THREE.SRGBColorSpace);
  return c;
}
export function tint(color, toward, k) { return new THREE.Color(color).lerp(new THREE.Color(toward), k); }

const TONE = `uniform vec3 uLight, uKey, uAmb, uRimC; uniform float uRimA, uDot;
  float litAmt(float ndl){ float w = fwidth(ndl) * 0.8 + 0.008; return smoothstep(-w, w, ndl - 0.06); }
  vec3 dotted(vec3 c, float lit, float ndl){ vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (uDot * 0.7); float d = length(fract(p) - 0.5); float r = 0.40 - 0.3 * smoothstep(0.0, 0.75, 0.06 - ndl); return c * (1.0 + 0.16 * (1.0 - lit) * (1.0 - smoothstep(r - 0.1, r + 0.1, d))); }`;
const VS = `varying vec3 vN; varying vec3 vV;
void main(){
  #ifdef USE_INSTANCING
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #else
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal);
  #endif
  vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FS = `uniform vec3 uColor, uShade; uniform float uRimAmt, uSpec, uFlash, uOpacity; ${TONE}
varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(vV);
  float ndl = dot(n, uLight), lit = litAmt(ndl); vec3 c = mix(dotted(uShade * uAmb, lit, ndl), uColor * uKey, lit);
  float h = dot(n, normalize(uLight + v)); c = mix(c, mix(uColor, vec3(1.0), 0.8), smoothstep(0.945, 0.955, h) * uSpec);
  float fres = 1.0 - max(dot(n, v), 0.0), side = dot(n, normalize(vec3(0.9, 0.28, -0.1))); float rw = fwidth(fres) + 0.01;
  c = mix(c, mix(uColor, uRimC, 0.7) * 1.05, smoothstep(0.60 - rw, 0.60 + rw, fres + side * 0.1) * smoothstep(0.24, 0.38, side) * uRimAmt * uRimA);
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, uOpacity);
  #include <colorspace_fragment>
}`;
export function toonMat(color, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uShade: { value: o.shade !== undefined ? new THREE.Color(o.shade) : shadeOf(color, o.shadeAmt ?? 1) }, uRimAmt: { value: o.rimAmt ?? 0.9 }, uSpec: { value: o.spec ?? 0 }, uFlash: { value: 0 }, uOpacity: { value: o.opacity ?? 1 },
      uLight: LOOK.uLight, uKey: LOOK.uKey, uAmb: LOOK.uAmb, uRimC: LOOK.uRimC, uRimA: LOOK.uRimA, uDot: LOOK.uDot },
    vertexShader: VS, fragmentShader: FS, side: o.side ?? THREE.FrontSide, transparent: (o.opacity ?? 1) < 1,
  });
}

// The ink line: the shape turned inside out and pushed outward along its normals. The line
// thins toward the light, the way a brush would draw it, and keeps its width far away.
export function inkMat(thick = 0.035, color = INK) {
  return new THREE.ShaderMaterial({
    uniforms: { uThick: { value: thick }, uInk: { value: new THREE.Color(color) }, uLight: LOOK.uLight, uFogC: LOOK.uFogC, uFog: LOOK.uFog }, side: THREE.BackSide,
    vertexShader: `uniform float uThick; uniform vec3 uLight; varying float vZ;
      void main(){
        #ifdef USE_INSTANCING
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        #else
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
        #endif
        vZ = -mv.z; mv.xyz += n * uThick * mix(1.2, 0.68, smoothstep(-0.5, 0.9, dot(n, uLight))) * clamp(-mv.z / 13.0, 0.75, 1.9);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uInk, uFogC; uniform vec2 uFog; varying float vZ; void main(){ gl_FragColor = vec4(mix(uInk, uFogC, smoothstep(uFog.x * 0.5, uFog.y, vZ) * 0.9), 1.0);
      #include <colorspace_fragment>
    }`,
  });
}
// A mesh with its ink outline attached.
export function inked(geo, mat, ink) {
  const m = new THREE.Mesh(geo, mat);
  if (ink) { const h = new THREE.Mesh(geo, ink); h.matrixAutoUpdate = false; m.add(h); m.userData.hull = h; }
  return m;
}
export const SHARED_INK = inkMat(0.034);
export const THIN_INK = inkMat(0.02);
// Give every solid, lit mesh under root an outline.
export function inkGroup(root, ink = SHARED_INK) {
  const list = []; root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.hull && !o.userData.noInk && o.material && (o.material.isMeshToonMaterial || o.material.uniforms?.uShade) && !o.material.transparent) list.push(o); });
  for (const m of list) { const h = new THREE.Mesh(m.geometry, ink); h.userData.noInk = true; h.matrixAutoUpdate = false; m.add(h); m.userData.hull = h; }
  return root;
}

// The same two tones for ordinary meshes (maps, instances, fog, glow colours): a stock toon
// material whose light sum is swapped for ours, so scenery and heroes are drawn by one hand.
function patch(sh) {
  Object.assign(sh.uniforms, { uLight: LOOK.uLight, uKey: LOOK.uKey, uAmb: LOOK.uAmb, uRimC: LOOK.uRimC, uRimA: LOOK.uRimA, uDot: LOOK.uDot });
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${TONE}\nvoid main() {`).replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
    `vec3 vv = normalize(vViewPosition); float litK = litAmt(dot(normal, uLight)); vec3 dc = diffuseColor.rgb; float dl = dot(dc, vec3(0.3, 0.6, 0.1));
     vec3 dark = mix(vec3(dl), dc, 1.12) * vec3(0.40, 0.36, 0.60) + dl * vec3(0.02, 0.0, 0.05); vec3 outgoingLight = mix(max(dark, 0.0) * uAmb, dc * uKey, litK);
     float fr = 1.0 - max(dot(normal, vv), 0.0), sd = dot(normal, normalize(vec3(0.9, 0.28, -0.1))); outgoingLight = mix(outgoingLight, mix(dc, uRimC, 0.5), smoothstep(0.62, 0.66, fr) * smoothstep(0.3, 0.42, sd) * 0.55 * uRimA); outgoingLight += totalEmissiveRadiance;`);
}
export const sceneToon = (color, o = {}) => { const { roughness, metalness, clearcoat, envMapIntensity, ...rest } = o; const m = new THREE.MeshToonMaterial({ color, ...rest }); m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'ww-toon'; return m; };
