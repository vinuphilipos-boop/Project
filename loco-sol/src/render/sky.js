import * as THREE from "three";
import { T } from "../data/tuning.js";
import { light, AIR } from "./look.js";

/** Hill tops for every compass direction: far ones in red, near ones in green. */
function hills() {
  const n = 2048, data = new Uint8Array(n * 4), ridge = (a, s) => 0.5 + 0.22 * Math.sin(a * 3 + s) + 0.16 * Math.sin(a * 7 + s * 2.3) + 0.07 * Math.sin(a * 17 + s * 4.1) + 0.025 * Math.sin(a * 43 + s);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; data[i * 4] = ridge(a, 1.7) * 255; data[i * 4 + 1] = ridge(a + 0.9, 4.4) * 255; }
  const t = new THREE.DataTexture(data, n, 1); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Bright, dusty sky with faint hills along the horizon. Drawn last, and only where nothing else is. */
export function sky() {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { ...light, hills: { value: hills() } },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = transpose( mat3( viewMatrix ) ) * vec3( position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0 ); gl_Position = vec4( position.xy, 0.99999, 1.0 ); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHill; uniform sampler2D hills;
      ${AIR}
      void main() {
        vec3 d = normalize( vDir ), base = air( d );
        float toSun = max( dot( d, uSun ), 0.0 ), h = d.y / max( length( d.xz ), 1e-3 );
        vec3 c = mix( base, uTop, smoothstep( 0.05, 0.75, d.y ) * ( 1.0 - 0.6 * toSun ) );
        float s2 = toSun * toSun, s8 = s2 * s2 * s2 * s2, s32 = s8 * s8 * s8 * s8; c += uGlow * ( 0.35 * s8 * s2 + 0.9 * s32 * s32 * s32 * s32 );
        if ( h < ${T.look.hills[1].toFixed(3)} ) {
        vec2 top = texture2D( hills, vec2( atan( d.z, d.x ) * 0.1591549, 0.5 ) ).rg; float far = ${T.look.hills[1].toFixed(3)} * top.x, near = ${T.look.hills[0].toFixed(3)} * top.y;
        c = mix( c, mix( base, uHill, 0.42 * smoothstep( -0.02, far, h ) + 0.06 ), 1.0 - smoothstep( far - 0.003, far + 0.003, h ) );
        c = mix( c, mix( base, uHill, 0.72 * smoothstep( -0.02, near, h ) + 0.1 ), 1.0 - smoothstep( near - 0.002, near + 0.002, h ) );
        }
        gl_FragColor = vec4( c, 1.0 );
        #ifdef TONE_MAPPING
        gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
        #endif
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.name = "sky"; return o;
}
