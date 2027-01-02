import * as THREE from "three";
import { TOWN, SIZE } from "./town.js";
import { streets, blocks, ROAD, RING } from "./roads.js";
import { LAKE, landAt, wet } from "./country.js";
import { tiltOf } from "../physics/world.js";
import { ground as dirtShade, water } from "../render/look.js";

const FACES = [
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
];
const c = new THREE.Color(), q = new THREE.Quaternion(), p = new THREE.Vector3();

/** Collects boxes and turns them into one mesh. */
class Merger {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  box(b, only = null) {
    q.copy(tiltOf(b));
    const half = [b.w / 2, b.h / 2, b.d / 2], mid = [b.x, b.y + b.h / 2, b.z], { pos, nor, uv, col, idx } = this;
    for (const [n, u, v] of FACES) {
      if (only ? n[1] !== only : n[1] < 0 && b.y < 0.05) continue; // nobody sees the underside of what stands on the ground
      const base = pos.length / 3, size = (a) => 2 * (Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2]), su = size(u), sv = size(v);
      c.set(b.color);
      for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.set(half[0] * (n[0] + a * u[0] + e * v[0]), half[1] * (n[1] + a * u[1] + e * v[1]), half[2] * (n[2] + a * u[2] + e * v[2])).applyQuaternion(q);
        pos.push(p.x + mid[0], p.y + mid[1], p.z + mid[2]);
        p.set(...n).applyQuaternion(q); nor.push(p.x, p.y, p.z); uv.push((a + 1) / 2 * su / 2, (e + 1) / 2 * sv / 2);
        const shade = e < 0 && n[1] === 0 ? 0.8 : 1; // darker at the foot of walls
        col.push(c.r * shade, c.g * shade, c.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [["position", this.pos, 3], ["normal", this.nor, 3], ["uv", this.uv, 2], ["color", this.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; return m;
  }
}

/** The whole town: solid boxes for the physics engine, and meshes split by area so that what's out of view isn't drawn. */
export function buildTown(scene, physics) {
  const walls = new Map(), glass = new Map(), B = TOWN.boxes, GLASS = [...TOWN.glass], ALWAYS = [];
  const into = (map, b, size) => { const k = `${Math.floor(b.x / size)},${Math.floor(b.z / size)}`; if (!map.has(k)) map.set(k, new Merger()); return map.get(k); };
  const block = (b) => into(walls, b, 90).box(b);
  for (const b of B) { physics.box(b); if (!b.unseen) block(b); }
  for (const b of TOWN.looks) block(b);
  physics.box({ x: 0, z: 0, y: -1, w: 2 * SIZE + 4, d: 2 * SIZE + 4, h: 1, plain: true });
  const across = 2 * SIZE + 20;
  for (const [x, z, w, d] of [[0, -SIZE - 1, across, 2], [0, SIZE + 1, across, 2], [-SIZE - 1, 0, 2, across], [SIZE + 1, 0, 2, across]]) physics.box({ x, z, w, d, y: 14, h: 40, plain: true }); // nobody leaves over the top

  // Houses: roof trim, doors, windows. About two windows in three light up at night.
  let n = 0;
  for (const b of B) if (b.house) {
    const top = b.y + b.h;
    for (const s of [-1, 1]) {
      block({ x: b.x, z: b.z + s * (b.d / 2), w: b.w + 0.3, d: 0.3, h: 0.22, y: top - 0.2, color: "#9a4f38" });
      block({ x: b.x + s * (b.w / 2), z: b.z, w: 0.3, d: b.d + 0.3, h: 0.22, y: top - 0.2, color: "#9a4f38" });
      const z = b.z + s * (b.d / 2 + 0.03);
      block({ x: b.x, z, w: 1.2, d: 0.08, h: 2.1, y: b.y, color: "#5b3a2a" });
      const pane = (x, z, w, d, y) => { const g = { x, z, w, d, h: 1, y: b.y + y, color: "#3f5a63" }; if ((n++ * 7) % 11 < 7) GLASS.push(g); else block(g); };
      for (const y of b.h > 5.2 ? [1.3, 3.9] : [1.3]) {
        for (const k of [-1, 1]) pane(b.x + k * b.w * 0.3, z, 1.3, 0.08, y);
        if (b.d > 9) for (const k of [-1, 1]) pane(b.x + s * (b.w / 2 + 0.03), b.z + k * b.d * 0.25, 0.08, 1.3, y);
      }
    }
  }
  for (const l of TOWN.lamps) {
    if (l.inside) { ALWAYS.push({ x: l.x, z: l.z, w: 0.5, d: 0.5, h: 0.25, y: l.y }); continue; }
    block({ x: l.x, z: l.z, w: 0.16, d: 0.16, h: 4.2, y: l.floor, color: "#3b3230" }); physics.box({ x: l.x, z: l.z, w: 0.16, d: 0.16, h: 4.2, y: l.floor, plain: true, post: true });
    GLASS.push({ x: l.x, z: l.z, w: 0.42, d: 0.42, h: 0.5, y: l.y });
  }
  for (const g of GLASS) into(glass, g, 134).box({ ...g, color: "#ffffff" });

  // The ground, then pavement and tarmac, then the paint. Each layer wins over the one below however far away it is.
  const ground = land(), patches = new Merger(), roads = new Merger(), paint = new Merger();
  const flat = (m, x, z, w, d, color) => m.box({ x, z, w, d, h: 0, y: 0, color }, 1);
  for (const b of TOWN.flats) flat(b.over ? paint : patches, b.x, b.z, b.w, b.d, b.color);
  for (const [x0, z0, x1, z1] of blocks) { // a kerb-side strip all the way round
    const w = x1 - x0 - 10, d = z1 - z0 - 10, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    for (const s of [-1, 1]) { flat(roads, x, z + s * (d / 2 - 2.6), w, 5.2, "#bfa283"); flat(roads, x + s * (w / 2 - 2.6), z, 5.2, d - 10.4, "#bfa283"); }
  }
  for (const s of streets) {
    const x = (s.a.x + s.b.x) / 2, z = (s.a.z + s.b.z) / 2, across = s.a.z === s.b.z, l = Math.abs(s.b.x - s.a.x) + Math.abs(s.b.z - s.a.z), color = s.fast ? "#7b7b7f" : "#8b8988";
    flat(roads, x, z, across ? l - ROAD : ROAD, across ? ROAD : l - ROAD, color);
    for (let k = -l / 2 + 9; k <= l / 2 - 9; k += 6) flat(paint, across ? x + k : x, across ? z : z + k, across ? 2.4 : 0.16, across ? 0.16 : 2.4, "#eee9dc");
    if (s.fast) for (const e of [-1, 1]) flat(paint, across ? x : x + e * 4.7, across ? z + e * 4.7 : z, across ? l - ROAD : 0.14, across ? 0.14 : l - ROAD, "#eee9dc");
  }
  const seen = new Set();
  for (const s of streets) for (const j of [s.a, s.b]) if (!seen.has(j)) { seen.add(j); flat(roads, j.x, j.z, ROAD, ROAD, Math.abs(j.x) === RING || Math.abs(j.z) === RING ? "#7b7b7f" : "#8b8988"); }

  const map = plaster(), soil = dirt(), solid = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  const panes = new THREE.MeshLambertMaterial({ color: "#5d7a80", emissive: "#ffb65c", emissiveIntensity: 0 });
  const meshes = [...walls.values()].map((m) => m.mesh(solid));
  const layers = [ground, patches, roads, paint].map((m, i) => m.mesh(dirtShade(new THREE.MeshLambertMaterial({ vertexColors: true, map: soil, polygonOffset: true, polygonOffsetFactor: 4 - i, polygonOffsetUnits: (4 - i) * 4 }))));
  layers.forEach((m, i) => { m.renderOrder = 4 - i; }); // last, so the ground behind buildings is never painted
  const inside = new Merger(); for (const g of ALWAYS) inside.box({ ...g, color: "#ffd89a" });
  const lit = [...glass.values()].map((m) => m.mesh(panes)), bulbs = inside.mesh(new THREE.MeshBasicMaterial({ color: "#ffd89a" }));
  for (const m of [...meshes, ...layers, ...lit]) m.receiveShadow = true;
  scene.add(...layers, ...meshes, ...lit, bulbs, lake(), storm());
  return { meshes, panes, soil };
}

/** The ground itself, coloured by where it is. */
function land() {
  const m = new Merger(), n = 40, k = 2 * (SIZE + 6) / n, at = (i) => i * k - SIZE - 6;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { c.setStyle(`rgb(${landAt(at(i), at(j)).map(Math.round).join(",")})`); m.pos.push(at(i), 0, at(j)); m.nor.push(0, 1, 0); m.uv.push(at(i) / 2, -at(j) / 2); m.col.push(c.r, c.g, c.b); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; m.idx.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
  return m;
}
/** Water, rising gently from the shore to its full depth. */
function lake() {
  const m = new Merger(), rings = 8, n = 48;
  for (let r = 0; r <= rings; r++) for (let i = 0; i <= n; i++) {
    const k = r / rings, t = i / n * Math.PI * 2, x = LAKE.x + Math.cos(t) * LAKE.rx * k, z = LAKE.z + Math.sin(t) * LAKE.rz * k; c.set("#ffffff");
    m.pos.push(x, 0.03 + wet(x, z), z); m.nor.push(0, 1, 0); m.uv.push(x / 2, z / 2); m.col.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; m.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const o = m.mesh(water(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }))); o.name = "lake"; return o;
}

/** Dust hanging in front of the canyon walls. */
function storm() {
  const cv = document.createElement("canvas"); cv.width = 8; cv.height = 64;
  const g = cv.getContext("2d"), f = g.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, "rgba(255,255,255,.95)"); f.addColorStop(0.45, "rgba(255,255,255,.7)"); f.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = f; g.fillRect(0, 0, 8, 64);
  const geo = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (const [r, h] of [[SIZE - 10, 15], [SIZE - 5, 24]]) for (const [x0, z0, x1, z1] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) {
    const b = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, h, z0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#d9a96c", map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = "storm"; return mesh;
}

/** Smooth noise that repeats every n cells; 0 to 1. */
const hash = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(u, v, n, k) {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), e = (t) => t * t * (3 - 2 * t), a = e(x - i), b = e(y - j), at = (p, r) => hash((p % n + n) % n, (r % n + n) % n, k);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
/** A repeating grey picture from a function of (u, v), each 0 to 1. */
function paper(size, shade) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const g = cv.getContext("2d"), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = 255 * shade(x / size, y / size, hash(x, y, 9)), i = (y * size + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
/** Weathered plaster: stains, grain, and faint courses every metre to help the eye judge speed and distance. */
const plaster = () => paper(256, (u, v, r) => {
  const stain = noise(u, v, 4, 1) * 0.5 + noise(u, v, 9, 2) * 0.3 + noise(u * 3 % 1, v, 30, 3) * 0.2, line = Math.min(u * 2 % 1, v * 2 % 1) < 0.012 ? 0.07 : 0;
  return Math.min(1, 0.8 + 0.22 * stain + 0.05 * (r - 0.5) - line - (noise(u, v, 24, 4) > 0.8 ? 0.06 : 0));
});
/** Dry dirt: soft patches, grit and a few stones. */
const dirt = () => paper(256, (u, v, r) => 0.66 + 0.2 * noise(u, v, 5, 5) + 0.12 * noise(u, v, 17, 6) + 0.14 * (noise(u, v, 60, 7) - 0.5) + 0.08 * (r - 0.5) - (noise(u, v, 42, 8) > 0.87 ? 0.14 : 0));
