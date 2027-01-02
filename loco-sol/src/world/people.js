import * as THREE from "three";
import { BONES, BIND, SLOTS, bodyGeometry } from "./body.js";
import { Cast } from "./cast.js";
import { dress } from "../render/look.js";

// Each person is one row of a small picture: eleven bones (three pixels each), then a colour for every part.
// A colour with no opacity hides that part, which is how hats, skirts and guns come and go.
const WIDTH = BONES.length * 3 + SLOTS.length;
const CODE = `
  attribute vec4 rig; uniform highp sampler2D folk;
  vec4 cell( int x ) { return texelFetch( folk, ivec2( x, gl_InstanceID ), 0 ); }
  mat3x4 bone( float b ) { int i = int( b + 0.5 ) * 3; return mat3x4( cell( i ), cell( i + 1 ), cell( i + 2 ) ); }
  mat3x4 pose() { return bone( rig.x ) * ( 1.0 - rig.z ) + bone( rig.y ) * rig.z; }`;
const posed = (table, lit) => (s) => {
  s.uniforms.folk = { value: table };
  s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${CODE}`)
    .replace("#include <begin_vertex>", `vec4 paint = cell( ${BONES.length * 3} + int( rig.w + 0.5 ) ); vec3 transformed = paint.a > 0.5 ? vec4( position, 1.0 ) * pose() : vec3( 0.0, -50.0, 0.0 );`);
  if (lit) s.vertexShader = s.vertexShader.replace("#include <color_vertex>", `vColor = vec4( 1.0 ); vColor.rgb = color * cell( ${BONES.length * 3} + int( rig.w + 0.5 ) ).rgb;`).replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec4( normal, 0.0 ) * pose();");
};

class Group {
  constructor(scene, fine, max) {
    this.max = max; this.n = 0; this.data = new Float32Array(WIDTH * max * 4);
    this.table = new THREE.DataTexture(this.data, WIDTH, max, THREE.RGBAFormat, THREE.FloatType);
    const g = this.geometry = bodyGeometry(fine); g.instanceCount = 0;
    const o = this.mesh = new THREE.Mesh(g, dress(new THREE.MeshLambertMaterial({ vertexColors: true }), "folk", posed(this.table, true)));
    // dress() keys shaders by name; the two groups share one program and differ only in their table
    o.customDepthMaterial = new THREE.MeshDepthMaterial(); o.customDepthMaterial.onBeforeCompile = posed(this.table, false); o.customDepthMaterial.customProgramCacheKey = () => "folk-depth";
    o.frustumCulled = false; o.castShadow = true; scene.add(o);
  }
  add(fig) {
    if (this.n >= this.max) return;
    const d = this.data; let i = this.n++ * WIDTH * 4;
    fig.bones.forEach((node, b) => { const e = node.matrixWorld.elements, [x, y, z] = BIND[b]; for (let r = 0; r < 3; r++) { const p = e[r], q = e[r + 4], s = e[r + 8]; d[i++] = p; d[i++] = q; d[i++] = s; d[i++] = e[r + 12] - p * x - q * y - s * z; } });
    d.set(fig.paint, i);
    if (fig.flash > 0) for (let k = i; k < i + SLOTS.length * 4; k += 4) { d[k] = 1; d[k + 1] = 0.9; d[k + 2] = 0.63; }
    const gun = i + SLOTS.indexOf("gunR") * 4; d[gun + 3] = fig.gun === "pistol" || fig.gun === "pistols" ? 1 : 0; d[gun + 7] = fig.gun === "pistols" ? 1 : 0; d[gun + 11] = fig.gun === "shotgun" ? 1 : 0;
  }
  end() { this.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) this.table.needsUpdate = true; }
}

/** Draws everybody: detailed bodies near the camera, simpler ones further off. */
export class People {
  constructor(scene) { this.near = new Group(scene, true, 40); this.far = new Group(scene, false, 90); this.cast = new Cast(scene); this.eye = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.reach = 20; }
  begin(eye, dir) { this.eye.copy(eye); this.dir.copy(dir); this.near.n = this.far.n = this.cast.n = 0; }
  add(fig) {
    const e = fig.root.matrixWorld.elements, x = e[12] - this.eye.x, y = e[13] - this.eye.y, z = e[14] - this.eye.z, d = Math.hypot(x, y, z), near = d < this.reach;
    if (d > 12 && x * this.dir.x + y * this.dir.y + z * this.dir.z < d * 0.3) return; // well out of view, and too far off to cast a shadow into it
    if (fig.who) return this.cast.add(fig, near || fig.hero);
    (near && this.near.n < this.near.max ? this.near : this.far).add(fig);
  }
  end() { this.near.end(); this.far.end(); this.cast.end(); }
}
