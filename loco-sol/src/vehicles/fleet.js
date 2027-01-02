import * as THREE from "three";
import { dress } from "../render/look.js";
import { BoxBatch } from "../world/batch.js";
import { TYPES, TYRE, BURNT, modelGeometry, tyreGeometry, wheelGeometry } from "./models.js";

// state: x damage (0 to 1, and 2 once burnt out), y how rusty and dusty this one is
const BENT = `
  attribute vec4 pivot, bend; attribute vec3 shift; attribute vec2 state;
  float give() { float g = min( 1.0, min( state.x, 1.0 ) * pivot.w ); return g > 0.1 ? g : 0.0; }
  vec3 swing( vec3 v, float g ) { vec4 q = normalize( mix( vec4( 0.0, 0.0, 0.0, 1.0 ), bend, g ) ); return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }`;
const bent = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${BENT}`).replace("#include <begin_vertex>", "float gave = give(); vec3 transformed = swing( position - pivot.xyz, gave ) + pivot.xyz + shift * gave;"); };
const bodywork = (grunge, clear) => (s) => {
  bent(s); s.uniforms.grunge = { value: grunge };
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 coat; varying vec3 vSpot; varying vec4 vCoat;")
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = swing( normal, give() ); vSpot = position; vCoat = vec4( coat, state );")
    .replace("#include <color_vertex>", "vColor = vec4( 1.0 ); vColor.rgb = color * mix( vec3( 1.0 ), instanceColor, coat.x ); if ( state.x > 1.5 ) vColor.rgb = vec3( 0.02, 0.016, 0.014 );");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot; varying vec4 vCoat; uniform sampler2D grunge; uniform vec3 uTop;")
    .replace("#include <color_fragment>", clear ? "#include <color_fragment>" : `#include <color_fragment>
    float grit = texture2D( grunge, vec2( vSpot.z + vSpot.x * 0.6, vSpot.y + vSpot.x * 0.25 ) * 0.37 + vCoat.w * 3.7 ).g, live = vCoat.z > 1.5 ? 0.0 : 1.0;
    float rust = vCoat.x * live * smoothstep( 0.80 - 0.16 * vCoat.w, 0.90 - 0.14 * vCoat.w, grit + 0.05 - 0.10 * smoothstep( -0.3, 0.5, vSpot.y ) ), dust = live * ( 1.0 - smoothstep( -0.36, 0.22, vSpot.y + ( grit - 0.75 ) * 0.8 ) ) * ( 0.35 + 0.4 * vCoat.w );
    diffuseColor.rgb *= 0.86 + 0.2 * grit; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.065, 0.03 ) * ( 0.5 + grit ), rust * 0.85 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.29, 0.18 ), dust );
    float shine = vCoat.y * live * ( 1.0 - rust ) * ( 1.0 - dust );`)
    .replace("#include <opaque_fragment>", `
    vec3 eyeward = normalize( vViewPosition ), face = normalize( vNormal ), up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), sun = ( viewMatrix * vec4( uSun, 0.0 ) ).xyz, back = reflect( - eyeward, face );
    ${clear ? "float shine = 1.0;" : ""}
    float facing = 1.0 - max( dot( eyeward, face ), 0.0 ), sky = smoothstep( -0.05, 0.35, dot( back, up ) );
    outgoingLight += shine * ( mix( uHill * 0.25, mix( uHaze, uTop, 0.5 ), sky ) * ( 0.06 + 0.3 * shine * shine + 0.35 * facing * facing * facing ) + uGlow * pow( max( dot( back, sun ), 0.0 ), 60.0 ) * 0.9 );
    #include <opaque_fragment>`).replace("uniform vec3 uTop;", "uniform vec3 uTop, uHill;");
};

/** Draws every vehicle: one picture per type and distance, with its paint, damage and dirt passed along. */
export class Fleet {
  constructor(scene, grunge) {
    this.groups = {}; this.all = []; this.eye = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.reach = 32;
    const paint = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide }), "car", bodywork(grunge, false)), glass = dress(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }), "glass", bodywork(grunge, true));
    const shade = new THREE.MeshDepthMaterial(); shade.onBeforeCompile = bent; shade.customProgramCacheKey = () => "car-depth";
    for (const type of TYPES) for (const fine of [true, false]) {
      const max = 48, shapes = modelGeometry(type, fine), state = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2), group = { n: 0, max, state, meshes: [] }; state.setUsage(THREE.DynamicDrawUsage);
      let first = null;
      for (const [g, mat] of [[shapes.solid, paint], [shapes.glass, glass]]) if (g) {
        g.setAttribute("state", state); const o = new THREE.InstancedMesh(g, mat, max); o.frustumCulled = false;
        if (first) { o.instanceMatrix = first.instanceMatrix; o.instanceColor = first.instanceColor; o.renderOrder = 8; } else { first = o; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); o.castShadow = true; o.customDepthMaterial = shade; }
        scene.add(o); group.meshes.push(o);
      }
      this.groups[type + fine] = group; this.all.push(group);
    }
    this.tyres = new BoxBatch(scene, 120, dress(new THREE.MeshLambertMaterial({ vertexColors: true })), true, tyreGeometry());
    this.rims = new BoxBatch(scene, 200, dress(new THREE.MeshLambertMaterial({ flatShading: true })), true, wheelGeometry());
  }
  begin(eye, dir) { this.eye.copy(eye); this.dir.copy(dir); for (const g of this.all) g.n = 0; this.tyres.begin(); this.rims.begin(); }
  /** Returns whether this one is close enough to deserve its details, or null if it's out of view. */
  add(car, matrix, hurt) {
    const d = TO.copy(car.view).sub(this.eye).length(), near = d < this.reach; if (d > 16 && TO.dot(this.dir) < d * 0.3) return null;
    const g = this.groups[car.type + near]; if (g.n >= g.max) return near;
    const i = g.n++, o = g.meshes[0]; matrix.toArray(o.instanceMatrix.array, i * 16); (car.wreck ? BURNT : car.paint).toArray(o.instanceColor.array, i * 3);
    g.state.array[i * 2] = car.wreck ? 2 : hurt; g.state.array[i * 2 + 1] = car.police ? 0.1 : car.wear; return near;
  }
  wheel(matrix, near, wreck) { if (near === null) return; near && this.tyres.n < this.tyres.max ? this.tyres.add(matrix, wreck ? BURNT : WHITE) : this.rims.add(matrix, TYRE); }
  end() {
    for (const g of this.all) { const o = g.meshes[0]; for (const m of g.meshes) { m.count = g.n; m.visible = g.n > 0; } if (g.n) for (const [a, size] of [[o.instanceMatrix, 16], [o.instanceColor, 3], [g.state, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, g.n * size); a.needsUpdate = true; } }
    this.tyres.end(); this.rims.end();
  }
}
const TO = new THREE.Vector3(), WHITE = new THREE.Color("#ffffff");
