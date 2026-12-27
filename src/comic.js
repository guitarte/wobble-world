// The last step of every frame, kept light so the drawing stays clean: a little air between
// the stage and the far background, ink in the colours, a soft vignette, and the misprinted
// colour edges that slip apart only when something hits hard.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class ComicPass extends Pass {
  constructor() {
    super();
    this.uniforms = { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1280, 720) }, uDot: { value: 6 }, uSlip: { value: 0 }, uFlash: { value: 0 }, uImpact: { value: 0 }, uVig: { value: 0.2 } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uDot, uSlip, uFlash, uImpact, uVig; varying vec2 vUv;
        float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
        // Ink on paper is the hardest edge there is, so lines get a last smoothing along their own direction.
        vec3 smoothLines(vec2 p){
          vec2 px = 1.0 / uRes; vec3 m = texture2D(tDiffuse, p).rgb; float M = luma(m), a = luma(texture2D(tDiffuse, p + vec2(-0.5, -0.5) * px).rgb), b = luma(texture2D(tDiffuse, p + vec2(0.5, -0.5) * px).rgb), c = luma(texture2D(tDiffuse, p + vec2(-0.5, 0.5) * px).rgb), e = luma(texture2D(tDiffuse, p + vec2(0.5, 0.5) * px).rgb);
          float lo = min(M, min(min(a, b), min(c, e))), hi = max(M, max(max(a, b), max(c, e))); if (hi - lo < max(0.07, hi * 0.14)) return m;
          vec2 dir = vec2(-((a + b) - (c + e)), (a + c) - (b + e)); float r = max((a + b + c + e) * 0.03, 0.008); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8.0, 8.0) * px;
          vec3 A = 0.5 * (texture2D(tDiffuse, p - dir / 6.0).rgb + texture2D(tDiffuse, p + dir / 6.0).rgb), B = A * 0.5 + 0.25 * (texture2D(tDiffuse, p - dir * 0.5).rgb + texture2D(tDiffuse, p + dir * 0.5).rgb); float l = luma(B); return l < lo || l > hi ? A : B;
        }
        void main(){
          vec2 d = vUv - 0.5; float r2 = dot(d, d); vec3 c = smoothLines(vUv);
          if (uSlip > 0.02) { vec2 off = d * (0.004 + r2 * 0.02) * uSlip; c.r = texture2D(tDiffuse, vUv + off).r; c.b = texture2D(tDiffuse, vUv - off).b; }
          float l = luma(c); c = mix(vec3(l), c, 1.06);
          // corners sink into violet rather than black
          c = mix(c, c * vec3(0.62, 0.50, 0.86), smoothstep(0.16, 0.62, r2) * uVig * 2.2);
          c = mix(c, vec3(1.0), uFlash);
          // impact frame: ink and paper only, with the dots left in the mid tones
          if (uImpact > 0.01) { vec2 hp = mat2(0.866, -0.5, 0.5, 0.866) * gl_FragCoord.xy / uDot; float hd = length(fract(hp) - 0.5); vec3 two = mix(vec3(0.10, 0.05, 0.19), vec3(1.0, 0.97, 0.88), smoothstep(0.42, 0.48, luma(c) + (hd - 0.35) * 0.35)); c = mix(c, two, uImpact * 0.88); }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  setSize(w, h) { this.uniforms.uRes.value.set(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsQuad.render(renderer);
  }
  dispose() { this.material.dispose(); this.fsQuad.dispose(); }
}
