import * as THREE from "three";
import { LINES, ROAD } from "./roads.js";
import { tiltOf } from "../physics/world.js";

// The stage 1 arena in the middle, with placeholder streets and desert around it for driving. Each block: x, z centre; w, d, h size; y base height.
const C = { wall: "#d9a066", pink: "#d98f78", teal: "#7fae9f", cream: "#ead2a0", brick: "#b96d4a", crate: "#8d6238", steel: "#4f7a86", rim: "#a8764c", roof: "#9a4f38" };
export const SIZE = 112;
const B = [];
const add = (x, z, w, d, h, color, o = {}) => B.push({ x, z, w, d, h, y: 0, color, ...o });

// Canyon rim
add(0, -SIZE - 1, 2 * SIZE + 4, 2, 9, C.rim); add(0, SIZE + 1, 2 * SIZE + 4, 2, 9, C.rim);
add(-SIZE - 1, 0, 2, 2 * SIZE, 9, C.rim); add(SIZE + 1, 0, 2, 2 * SIZE, 9, C.rim);
// Buildings; the gap between the first two is a wall-flip alley
add(-18, -12, 12, 10, 3.6, C.pink, { house: true });
add(-2, -12, 12, 10, 6, C.cream, { house: true });
add(19, -14, 10, 12, 4.5, C.teal, { house: true });
add(-21, 15, 10, 10, 5.5, C.brick, { house: true });
add(-14, 15, 4, 6, 2, C.wall);              // step up to the brick roof
add(9, -12, 10, 1.6, 0.2, C.crate, { y: 4.3 }); // plank from the teal roof to the cream wall
// Wall-run corridor
add(16, 13, 20, 0.8, 4, C.wall); add(16, 18, 20, 0.8, 4, C.pink);
// Shipping containers
add(-4, 24, 6, 2.5, 2.6, C.steel); add(3.5, 28, 2.5, 6, 2.6, C.steel); add(-30, -4, 2.5, 6, 2.6, C.steel); add(30, 3, 2.5, 6, 2.6, C.steel);
// Waist-high cover
const COVER = [[-8, 2], [-3, 6], [4, 1], [9, 5], [0, 13], [-12, 5], [14, 0], [-27, 4], [22, -2], [-10, 28], [12, 26], [-16, -26], [4, -27], [24, 30], [-30, 27]];
for (const [x, z] of COVER) add(x, z, 1.7, 1.7, 1.15, C.crate, { cover: true });
// Stairs up the west side of the pink building
for (let i = 0; i < 9; i++) add(-25, -7.6 - i * 0.55, 2, 0.55, 0.4 * (i + 1), C.wall, { plain: true });

// Placeholder blocks around the arena, until the real town arrives in stage 4
let r = 11;
const rand = (a, b) => a + (b - a) * ((r = (r * 48271) % 2147483647) / 2147483647);
const PAINT = [C.pink, C.cream, C.teal, C.brick, C.wall, "#c9b28a", "#b7795c"];
const RAMP = 0.26;
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  if (i === 1 && j === 1) continue;
  const x0 = LINES[i] + 11, x1 = LINES[i + 1] - 11, z0 = LINES[j] + 11, z1 = LINES[j + 1] - 11;
  if (i === 2 && j === 2) { // open yard with jumps
    add(70, 64, 6, 12, 0.4, C.crate, { tiltX: RAMP, y: 1.1, plain: true }); add(64, 78, 12, 6, 0.4, C.crate, { tiltZ: RAMP, y: 1.1, plain: true });
    add(79, 74, 6, 2.5, 2.6, C.steel); continue;
  }
  const across = x1 - x0 >= z1 - z0, n = (across ? x1 - x0 : z1 - z0) > 40 ? 4 : 2;
  for (let k = 0; k < n; k++) for (const side of [0, 1]) {
    if (rand(0, 1) < 0.18) continue; // empty lot
    const w = rand(9.5, 12), d = rand(9.5, 12), h = Math.round(rand(3.4, 9.5) * 2) / 2;
    const along = (k + 0.5) / n, x = across ? x0 + along * (x1 - x0) : side ? x1 - w / 2 : x0 + w / 2, z = across ? (side ? z1 - d / 2 : z0 + d / 2) : z0 + along * (z1 - z0);
    add(x, z, w, d, h, PAINT[Math.floor(rand(0, PAINT.length))], { house: true });
  }
}
// Jumps in the desert strip outside the last road
for (const s of [-1, 1]) for (const k of [-55, 40]) {
  add(s * 104, k, 6, 12, 0.4, C.crate, { tiltX: s * RAMP, y: 1.1, plain: true });
  add(k, s * 104, 12, 6, 0.4, C.crate, { tiltZ: s * RAMP, y: 1.1, plain: true });
}

export const ARENA = {
  boxes: B,
  cover: COVER.map(([x, z]) => ({ x, z })),
  start: { x: 0, z: 9.5, yaw: 0 },
  spawns: [[-34, -34], [0, -34], [34, -34], [35, -8], [35, 22], [18, 35], [-8, 35], [-35, 35], [-35, 10], [-35, -14], [-10, -12], [8, -18]],
};

/** Everything static, merged into one mesh. */
export function buildArena(scene, physics) {
  const chunks = new Map(); // split by area, so what's behind the camera isn't drawn
  const c = new THREE.Color();
  const faces = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ];
  const q = new THREE.Quaternion(), p = new THREE.Vector3();
  const block = (b) => {
    const key = b.chunk ?? `${Math.floor(b.x / 56)},${Math.floor(b.z / 56)}`;
    if (!chunks.has(key)) chunks.set(key, { pos: [], nor: [], uv: [], col: [], idx: [] });
    const { pos, nor, uv, col, idx } = chunks.get(key);
    q.copy(tiltOf(b));
    const half = [b.w / 2, b.h / 2, b.d / 2], mid = [b.x, b.y + b.h / 2, b.z];
    for (const [n, u, v] of faces) {
      const base = pos.length / 3;
      const size = (a) => 2 * (Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2]);
      const su = size(u), sv = size(v);
      c.set(n[1] > 0 && b.top ? b.top : b.color);
      for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.set(half[0] * (n[0] + a * u[0] + e * v[0]), half[1] * (n[1] + a * u[1] + e * v[1]), half[2] * (n[2] + a * u[2] + e * v[2])).applyQuaternion(q);
        pos.push(p.x + mid[0], p.y + mid[1], p.z + mid[2]);
        p.set(...n).applyQuaternion(q); nor.push(p.x, p.y, p.z); uv.push((a + 1) / 2 * su / 2, (e + 1) / 2 * sv / 2);
        const shade = e < 0 && n[1] === 0 ? 0.8 : 1; // darker at the foot of walls
        col.push(c.r * shade, c.g * shade, c.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };
  for (const b of B) { physics.box(b); block(b); }
  const ground = { x: 0, z: 0, y: -1, w: 2 * SIZE + 4, d: 2 * SIZE + 4, h: 1, color: "#dfb878", plain: true, chunk: "ground" };
  physics.box(ground); block(ground);
  // Invisible fence above the rim, so nobody can leave over the top
  for (const [x, z, w, d] of [[0, -SIZE - 1, 240, 2], [0, SIZE + 1, 240, 2], [-SIZE - 1, 0, 2, 240], [SIZE + 1, 0, 2, 240]])
    physics.box({ x, z, w, d, y: 9, h: 30, plain: true });
  // Roads: flat strips with a broken centre line, laid just above the ground
  const span = LINES[3] - LINES[0] + ROAD;
  for (const l of LINES) {
    block({ x: l, z: 0, w: ROAD, d: span, y: 0, h: 0.03, color: "#7d6a5c", chunk: "ground" });
    block({ x: 0, z: l, w: span, d: ROAD, y: 0, h: 0.036, color: "#7d6a5c", chunk: "ground" });
    for (let s = LINES[0] + 9; s < LINES[3] - 7; s += 6) {
      if (LINES.some((k) => Math.abs(k - s) < 8)) continue;
      block({ x: l, z: s, w: 0.16, d: 2.4, y: 0, h: 0.05, color: "#ecd9a8", chunk: "ground" });
      block({ x: s, z: l, w: 2.4, d: 0.16, y: 0, h: 0.055, color: "#ecd9a8", chunk: "ground" });
    }
  }
  // Looks only: roof trim, doors, windows, awnings
  for (const b of B.filter((b) => b.house)) {
    for (const s of [-1, 1]) {
      block({ x: b.x, z: b.z + s * (b.d / 2), w: b.w + 0.3, d: 0.3, h: 0.22, y: b.h - 0.2, color: C.roof });
      block({ x: b.x + s * (b.w / 2), z: b.z, w: 0.3, d: b.d + 0.3, h: 0.22, y: b.h - 0.2, color: C.roof });
      const z = b.z + s * (b.d / 2 + 0.03);
      block({ x: b.x, z, w: 1.2, d: 0.08, h: 2.1, y: 0, color: "#5b3a2a" });
      for (const k of [-1, 1]) block({ x: b.x + k * b.w * 0.3, z, w: 1.3, d: 0.08, h: 1, y: 1.3, color: "#3f5a63" });
    }
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: plaster() }), meshes = [];
  for (const k of chunks.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(k.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(k.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(k.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(k.col, 3));
    g.setIndex(k.idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    scene.add(mesh); meshes.push(mesh);
  }
  return meshes;
}

/** Speckled plaster with a faint line every metre, which helps the eye judge speed and distance. */
function plaster() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  g.fillStyle = "#f4f4f4"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    const v = 215 + ((i * 37) % 40);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect((i * 53) % 128, (i * 97 + (i >> 3) * 31) % 128, 1 + (i % 3), 1 + (i % 2));
  }
  g.strokeStyle = "rgba(90,60,40,.16)"; g.strokeRect(0.5, 0.5, 64, 64); g.strokeRect(64.5, 64.5, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
