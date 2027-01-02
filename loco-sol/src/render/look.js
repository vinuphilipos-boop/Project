import * as THREE from "three";
import { T } from "../data/tuning.js";
import { LAKE } from "../world/country.js";

// The picture's overall look: sun-bleached and dusty. The grade and the haze are written into Three's own shader
// pieces, so every material gets them, with or without the post-processing in post.js.
const L = T.look, f = (n) => Number(n).toFixed(4), vec = (a) => `vec3(${a.map(f).join(",")})`;

/** Shared by every shader. Day sets them a few times a second. */
export const light = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSide: { value: new THREE.Vector2(1, 0) }, // where the sun is, and its compass direction
  uGlow: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uHill: { value: new THREE.Color() },
  uDay: { value: 1 }, uTime: { value: 0 },
};

/** Light in, screen colour out (still linear): film curve, faded colour, brown shadows and cream highlights. */
export const GRADE = `
uniform float uDay;
vec3 tone( vec3 c ) {
  c = max( c, 0.0 ) * ${f(L.exposure)};
  c = clamp( c * ( 2.51 * c + 0.03 ) / ( c * ( 2.43 * c + 0.59 ) + 0.14 ), 0.0, 1.0 );
  c = sqrt( c );
  c = mix( vec3( dot( c, vec3( 0.3, 0.59, 0.11 ) ) ), c, mix( ${f(L.saturation[1])}, ${f(L.saturation[0])}, uDay ) );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), ${f(L.contrast)} );
  float l = dot( c, vec3( 0.3, 0.59, 0.11 ) );
  vec3 tint = mix( ${vec(L.shadows)}, vec3( 1.0 ), smoothstep( 0.0, 0.5, l ) ) * mix( vec3( 1.0 ), ${vec(L.highlights)}, smoothstep( 0.8, 1.0, l ) );
  c *= mix( vec3( 1.0 ), tint, uDay );
  return clamp( c, 0.0, 1.0 ); // a square root stands in for the usual power, which costs far more
}
vec3 grade( vec3 c ) { c = tone( c ); return c * c; }`;
/** The colour of dusty air in one direction: brightest towards the sun. */
export const AIR = `
uniform vec3 uSun, uGlow, uHaze; uniform vec2 uSide;
vec3 air( vec3 d ) {
  float k = dot( d.xz, uSide ) * inversesqrt( dot( d.xz, d.xz ) + 1e-6 ) * 0.5 + 0.5;
  k *= k; return mix( uHaze, uGlow, k * k );
}`;

const C = THREE.ShaderChunk;
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `${GRADE}\nvec3 CustomToneMapping( vec3 color ) { return grade( color ); }`);
C.fog_pars_vertex = "#ifdef USE_FOG\n varying vec3 vAir;\n#endif";
C.fog_vertex = "#ifdef USE_FOG\n vAir = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n#endif";
C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec3 vAir;\n${AIR}\n#endif`;
C.fog_fragment = ""; // the haze goes on before the grade, not after it
C.tonemapping_fragment = `#ifdef USE_FOG
  float far = length( vAir ), thick = max( 0.0, far - fogNear ) / fogFar;
  thick = max( 1.0 - exp( - thick * sqrt( thick ) * ${f(L.haze ** 1.5)} ), smoothstep( 0.82, 1.0, far / fogFar ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, air( vAir ), thick );
#endif
${C.tonemapping_fragment}`;

/** Hands the shared values to a material. extra: changes to its shader, kept under a name of its own. */
export function dress(material, name = "", extra = null) {
  if (material.userData.dressed) return material;
  material.userData.dressed = true;
  material.onBeforeCompile = (s) => { Object.assign(s.uniforms, light); extra?.(s); };
  material.customProgramCacheKey = () => `look-${name}`;
  return material;
}
export const dressAll = (scene) => scene.traverse((o) => { if (o.material && !o.material.isShaderMaterial) dress(o.material); });

const WORLD = (s) => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat;").replace("#include <project_vertex>", "#include <project_vertex>\nvFlat = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat;");
};
/** Dirt: the same grain again at other sizes, so it never looks like tiles. */
export const ground = (m) => dress(m, "ground", (s) => {
  WORLD(s);
  s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `
    float fine = texture2D( map, vMapUv ).g, wide = texture2D( map, vFlat * 0.0137 ).g, mid = wide;
    #ifndef TONE_MAPPING // the plain version, without the pass in post.js, does with one look fewer
      mid = texture2D( map, vFlat.yx * 0.083 + 0.31 ).g;
    #endif
    float dirt = mix( 1.0, fine * 1.38, 0.75 ) * mix( 1.0, mid * 1.38, 0.75 );
    diffuseColor.rgb *= dirt * mix( vec3( 0.84, 0.76, 0.70 ), vec3( 1.16, 1.14, 1.12 ), smoothstep( 0.56, 0.86, wide ) );`);
});
/** Teal water with a moving net of light, foam at the edge, and the sky in it further out. */
export const water = (m) => dress(m, "water", (s) => {
  WORLD(s);
  s.fragmentShader = s.fragmentShader.replace("varying vec2 vFlat;", `varying vec2 vFlat; uniform float uTime;
    float net( vec2 p ) {
      p += 0.55 * sin( p.yx * 1.6 + uTime * 0.8 ) + 0.3 * sin( p.yx * 3.1 - uTime * 0.6 );
      return pow( max( 1.0 - abs( sin( p.x + 0.8 * sin( p.y * 0.9 ) ) ), 1.0 - abs( sin( p.y * 1.15 + 0.9 * sin( p.x * 0.8 + 2.0 ) ) ) ), 4.0 );
    }`)
    .replace("#include <opaque_fragment>", `
    vec2 q = ( vFlat - vec2( ${f(LAKE.x)}, ${f(LAKE.z)} ) ) / vec2( ${f(LAKE.rx)}, ${f(LAKE.rz)} );
    float away = length( vAir ), e = length( q ) + 0.006 * sin( vFlat.x * 0.6 + uTime * 0.7 ) + 0.006 * sin( vFlat.y * 0.8 - uTime * 0.5 + vFlat.x * 0.3 );
    float web = net( vFlat * 4.2 ) * ( 0.55 + 0.45 * sin( vFlat.x * 0.5 + uTime * 0.3 ) * sin( vFlat.y * 0.43 - uTime * 0.2 ) ), ripple = sin( vFlat.x * 1.9 + uTime * 1.3 + sin( vFlat.y * 1.3 ) * 1.6 ) * sin( vFlat.y * 2.3 - uTime );
    float lit = dot( outgoingLight, vec3( 0.33 ) );
    vec3 sea = mix( ${vec(L.water.deep)}, ${vec(L.water.shallow)}, smoothstep( 0.55, 1.0, e ) ) * ( 1.0 + 0.12 * ripple ) + ${vec(L.water.net)} * web * exp( - away * 0.05 );
    float foam = smoothstep( 0.95, 0.99, e + 0.02 * web ) * 0.55;
    sea = mix( sea, vec3( 0.75, 0.82, 0.78 ), foam ) * lit;
    float graze = pow( 1.0 - abs( vAir.y ) / away, 5.0 );
    outgoingLight = mix( sea, air( vAir ), graze * 0.14 );
    diffuseColor.a = mix( 0.97, 0.0, smoothstep( 0.965, 1.0, e ) );
    #include <opaque_fragment>`);
});
