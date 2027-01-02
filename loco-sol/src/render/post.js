import * as THREE from "three";
import { T } from "../data/tuning.js";
import { light, GRADE } from "./look.js";

const L = T.look, LEVELS = 4, VERT = "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
const pass = (uniforms, body, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${body}`, depthTest: false, depthWrite: false, toneMapped: false, ...more });

/** Draws the scene off screen in full brightness, then adds glow, the grade, darker edges and a little grain. */
export class Post {
  constructor(renderer) {
    this.r = renderer; this.on = false; this.size = new THREE.Vector2(); this.able = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad);
    const tap = { map: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } };
    this.down = pass(tap, `uniform sampler2D map; uniform vec2 px; uniform float first;
      void main() {
        vec3 c = texture2D( map, vUv ).rgb * 0.5; for ( int i = 0; i < 4; i ++ ) c += 0.125 * min( texture2D( map, vUv + px * vec2( i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0 ) ).rgb, vec3( 6.0 ) );
        float l = dot( c, vec3( 0.3, 0.59, 0.11 ) ); if ( first > 0.5 ) c = min( c, vec3( 6.0 ) ) * ( ${L.bloom.soft.toFixed(3)} + smoothstep( ${L.bloom.from.toFixed(3)}, ${L.bloom.full.toFixed(3)}, l ) );
        gl_FragColor = vec4( c, 1.0 );
      }`);
    this.up = pass({ map: tap.map, px: tap.px }, `uniform sampler2D map; uniform vec2 px;
      void main() {
        vec3 c = vec3( 0.0 ); for ( int i = 0; i < 4; i ++ ) c += texture2D( map, vUv + px * vec2( i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0 ) ).rgb;
        gl_FragColor = vec4( c * 0.25 * ${L.bloom.spread.toFixed(3)}, 1.0 );
      }`, { blending: THREE.AdditiveBlending, transparent: true });
    this.last = pass({ map: { value: null }, glow: { value: null }, uDay: light.uDay, uTime: light.uTime, wide: { value: 1.7 } }, `uniform sampler2D map, glow; uniform float uTime, wide;
      ${GRADE}
      void main() {
        vec3 c = texture2D( map, vUv ).rgb + texture2D( glow, vUv ).rgb * ${L.bloom.power.toFixed(3)};
        vec2 o = ( vUv - 0.5 ) * vec2( mix( 1.0, wide, 0.35 ), 1.0 );
        c *= 1.0 - ${L.vignette.toFixed(3)} * smoothstep( 0.32, 0.86, length( o ) );
        c = tone( c ); c *= 1.13 - 0.13 * c; // very nearly what the screen expects
        #ifdef GRAIN
        c += ( fract( sin( dot( floor( gl_FragCoord.xy ), vec2( 12.9898, 78.233 ) ) + fract( uTime ) * 43.0 ) * 43758.5453 ) - 0.5 ) * ${L.grain.toFixed(3)};
        #endif
        gl_FragColor = vec4( c, 1.0 );
      }`);
  }
  /** samples: edge smoothing. Without the pass the scene goes straight to the screen, graded but with no glow. */
  use(on, samples) { const grain = samples ? { GRAIN: 1 } : {}; if (!this.last.defines?.GRAIN !== !samples) { this.last.defines = grain; this.last.needsUpdate = true; } // too fine to see on a phone
    this.on = on && this.able; if (!this.on || samples !== this.samples) this.drop(); this.samples = samples; }
  drop() { this.full?.dispose(); this.chain?.forEach((t) => t.dispose()); this.full = this.chain = null; }
  make(w, h) {
    this.drop(); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.full = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.samples }); this.w = w; this.h = h;
    this.chain = Array.from({ length: LEVELS }, (_, i) => new THREE.WebGLRenderTarget(Math.max(1, w >> i + 2), Math.max(1, h >> i + 2), o));
  }
  blit(material, from, to, px) {
    if (from) { material.uniforms.map.value = from.texture; material.uniforms.px?.value.set(px / from.width, px / from.height); }
    this.quad.material = material; this.r.setRenderTarget(to); this.r.render(this.stage, this.cam);
  }
  render(scene, cam) {
    const r = this.r; r.info.reset();
    if (!this.on) return r.render(scene, cam);
    r.getDrawingBufferSize(this.size); const { x, y } = this.size;
    if (!this.full || this.w !== x || this.h !== y) this.make(x, y);
    r.setRenderTarget(this.full); r.render(scene, cam);
    const keep = r.autoClear; r.autoClear = false; let from = this.full;
    this.chain.forEach((t, i) => { this.down.uniforms.first.value = i ? 0 : 1; this.blit(this.down, from, t, i ? 1 : 1.5); from = t; });
    for (let i = LEVELS - 1; i > 0; i--) this.blit(this.up, this.chain[i], this.chain[i - 1], 1);
    this.last.uniforms.glow.value = this.chain[0].texture; this.last.uniforms.wide.value = x / y; this.last.uniforms.map.value = this.full.texture;
    this.blit(this.last, null, null); r.autoClear = keep;
  }
}
