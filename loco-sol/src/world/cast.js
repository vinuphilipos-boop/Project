import * as THREE from "three";
import { BONES, BIND, pistolGeometry } from "./body.js";
import { dress } from "../render/look.js";

// The people of the town: ready-made characters, moved by the same eleven joints as the built-in body. tools/people.py
// makes the two files. If they don't load, everybody simply wears the built-in body instead.
const ROLES = { // numbers as in the pack
  crowd: [7, 3, 12, 5, 1, 8, 2, 10, 14, 4, 6], thug: [9, 15, 13, 17, 11], officer: [18, 20, 19], squad: [16],
  guns: [3], food: [10], clothes: [14], market: [12], bank: [5], jewels: [13], sheriff: [18],
};
const next = {}, WIDTH = BONES.length * 3 + 1, MAX = 130;
let cast = null, picture = null;

export async function loadCast(base = "./assets/") {
  try {
    const [bin, img] = await Promise.all([fetch(`${base}people.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`${base}people.webp`)]);
    const n = new DataView(bin).getUint32(0, true), people = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n)));
    let at = 4 + n;
    for (const p of people) {
      p.bind = BIND.map(([x, y, z], i) => [Math.sign(x) * (i < 7 ? p.sx : p.hx), y, z]);
      p.lods = p.lods.map(([verts, count], k) => { const g = unpack(bin, at, verts, count, pistolGeometry(k === 0), p.sx - 0.235); at += verts * 16 + count * 2; at += -at & 3; return g; });
    }
    img.colorSpace = THREE.SRGBColorSpace; img.flipY = false; img.anisotropy = 2; picture = img; cast = people;
  } catch (e) { console.warn("The characters didn't load; using the built-in ones.", e); }
}

/** One character at one level of detail, with a pistol in the right hand. */
function unpack(bin, at, verts, count, gun, shift) {
  const d = new DataView(bin, at), extra = gun.attributes.position.count, all = verts + extra;
  const pos = new Float32Array(all * 3), nor = new Float32Array(all * 3), uv = new Float32Array(all * 2), rig = new Float32Array(all * 4), col = new Uint8Array(all * 3).fill(255), idx = new Uint16Array(count + gun.index.count);
  for (let i = 0; i < verts; i++) {
    const o = i * 16;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d.getInt16(o + k * 2, true) / 10000; nor[i * 3 + k] = d.getInt8(o + 6 + k) / 127; }
    rig[i * 4] = d.getUint8(o + 9); rig[i * 4 + 1] = d.getUint8(o + 10); rig[i * 4 + 2] = d.getUint8(o + 11) / 255;
    uv[i * 2] = d.getUint16(o + 12, true) / 65535; uv[i * 2 + 1] = d.getUint16(o + 14, true) / 65535;
  }
  for (let i = 0; i < count; i++) idx[i] = d.getUint16(verts * 16 + i * 2, true);
  const G = gun.attributes;
  for (let i = 0; i < extra; i++) for (let k = 0; k < 3; k++) { const j = (verts + i) * 3 + k; pos[j] = G.position.array[i * 3 + k] + (k ? 0 : shift); nor[j] = G.normal.array[i * 3 + k]; col[j] = Math.min(255, G.color.array[i * 3 + k] * 255); }
  for (let i = verts; i < all; i++) { rig[i * 4] = rig[i * 4 + 1] = BONES.indexOf("foreR"); rig[i * 4 + 3] = 1; } // 1: part of the gun
  gun.index.array.forEach((v, i) => { idx[count + i] = v + verts; });
  const g = new THREE.BufferGeometry();
  for (const [k, a, n, norm] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2], ["rig", rig, 4], ["color", col, 3, true]]) g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/** Who plays this part? They take turns, so neighbours rarely look alike. */
export function audition(role) {
  if (!cast || !ROLES[role]) return null;
  const list = ROLES[role], i = next[role] = ((next[role] ?? -1) + 1) % list.length; return cast[list[i] - 1];
}

const CODE = `
  attribute vec4 rig; uniform highp sampler2D folk;
  int row() { return int( getIndirectIndex( gl_DrawID ) ); }
  vec4 cell( int x ) { return texelFetch( folk, ivec2( x, row() ), 0 ); }
  mat3x4 bone( float b ) { int i = int( b + 0.5 ) * 3; return mat3x4( cell( i ), cell( i + 1 ), cell( i + 2 ) ); }
  mat3x4 pose() { return bone( rig.x ) * ( 1.0 - rig.z ) + bone( rig.y ) * rig.z; }`;
const posed = (table, lit) => (s) => {
  s.uniforms.folk = { value: table };
  // After the batching code, which has what it takes to find the row
  s.vertexShader = s.vertexShader.replace("#include <batching_pars_vertex>", `#include <batching_pars_vertex>\n${CODE}${lit ? "\n varying vec2 vMark;" : ""}`)
    .replace("#include <begin_vertex>", `vec4 mark = cell( ${WIDTH - 1} ); vec3 transformed = rig.w > mark.x ? vec3( 0.0, -50.0, 0.0 ) : vec4( position, 1.0 ) * pose();${lit ? " vMark = vec2( rig.w, mark.y );" : ""}`);
  if (!lit) return;
  s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec4( normal, 0.0 ) * pose();");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n varying vec2 vMark;")
    .replace("#include <map_fragment>", "if ( vMark.x < 0.5 ) diffuseColor.rgb *= texture2D( map, vMapUv ).rgb; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0, 0.9, 0.63 ), vMark.y );");
};

/** Draws them all at once: one row of joints each, and whichever shape suits the distance. */
export class Cast {
  constructor(scene) {
    this.n = 0; if (!cast) return;
    const all = cast.flatMap((p) => p.lods), sum = (f) => all.reduce((n, g) => n + f(g), 0);
    this.data = new Float32Array(WIDTH * MAX * 4); this.table = new THREE.DataTexture(this.data, WIDTH, MAX, THREE.RGBAFormat, THREE.FloatType);
    const o = this.mesh = new THREE.BatchedMesh(MAX, sum((g) => g.attributes.position.count), sum((g) => g.index.count), dress(new THREE.MeshLambertMaterial({ map: picture, vertexColors: true, color: new THREE.Color(1.35, 1.3, 1.25) }), "cast", posed(this.table, true)));
    o.customDepthMaterial = new THREE.MeshDepthMaterial(); o.customDepthMaterial.onBeforeCompile = posed(this.table, false); o.customDepthMaterial.customProgramCacheKey = () => "cast-depth";
    this.ids = new Map(all.map((g) => [g, o.addGeometry(g)])); const still = new THREE.Matrix4();
    for (let i = 0; i < MAX; i++) { o.addInstance(0); o.setMatrixAt(i, still); o.setVisibleAt(i, false); }
    o.frustumCulled = o.perObjectFrustumCulled = o.sortObjects = false; o.castShadow = true; this.was = 0; scene.add(o);
  }
  add(fig, near) {
    if (this.n >= MAX) return;
    const d = this.data, who = fig.who; let i = this.n * WIDTH * 4;
    for (let b = 0; b < BONES.length; b++) { const e = fig.bones[b].matrixWorld.elements, [x, y, z] = who.bind[b]; for (let r = 0; r < 3; r++) { const p = e[r], q = e[r + 4], s = e[r + 8]; d[i++] = p; d[i++] = q; d[i++] = s; d[i++] = e[r + 12] - p * x - q * y - s * z; } }
    d[i] = fig.gun === "none" ? 0.5 : 1.5; d[i + 1] = fig.flash > 0 ? 0.85 : 0;
    this.mesh.setGeometryIdAt(this.n++, this.ids.get(who.lods[near ? 0 : 1]));
  }
  end() {
    if (!this.mesh) return;
    for (let i = Math.min(this.n, this.was); i < Math.max(this.n, this.was); i++) this.mesh.setVisibleAt(i, i < this.n);
    this.was = this.n; this.mesh.visible = this.n > 0; if (this.n) this.table.needsUpdate = true;
  }
}
