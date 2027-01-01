import * as THREE from "three";

// The stage 1 test arena. Each block: x, z centre; w, d, h size; y base height.
const C = { wall: "#d9a066", pink: "#d98f78", teal: "#7fae9f", cream: "#ead2a0", brick: "#b96d4a", crate: "#8d6238", steel: "#4f7a86", rim: "#a8764c", roof: "#9a4f38" };
export const SIZE = 40;
const B = [];
const add = (x, z, w, d, h, color, o = {}) => B.push({ x, z, w, d, h, y: 0, color, ...o });

// Canyon rim
add(0, -SIZE - 1, 2 * SIZE + 4, 2, 9, C.rim); add(0, SIZE + 1, 2 * SIZE + 4, 2, 9, C.rim);
add(-SIZE - 1, 0, 2, 2 * SIZE, 9, C.rim); add(SIZE + 1, 0, 2, 2 * SIZE, 9, C.rim);
// Buildings; the gap between the first two is a wall-flip alley
add(-18, -12, 12, 10, 3.6, C.pink);
add(-2, -12, 12, 10, 6, C.cream);
add(19, -14, 10, 12, 4.5, C.teal);
add(-21, 15, 10, 10, 5.5, C.brick);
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

export const ARENA = {
  boxes: B,
  cover: COVER.map(([x, z]) => ({ x, z })),
  start: { x: 0, z: 9.5, yaw: 0 },
  spawns: [[-34, -34], [0, -34], [34, -34], [35, -8], [35, 22], [18, 35], [-8, 35], [-35, 35], [-35, 10], [-35, -14], [-10, -12], [8, -18]],
};

/** Everything static, merged into one mesh. */
export function buildArena(scene, physics, shadows) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const c = new THREE.Color();
  const faces = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ];
  const block = (b) => {
    const half = [b.w / 2, b.h / 2, b.d / 2], mid = [b.x, b.y + b.h / 2, b.z];
    for (const [n, u, v] of faces) {
      const base = pos.length / 3;
      const size = (a) => 2 * (Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2]);
      const su = size(u), sv = size(v);
      c.set(n[1] > 0 && b.top ? b.top : b.color);
      for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        for (let i = 0; i < 3; i++) pos.push(mid[i] + half[i] * (n[i] + a * u[i] + e * v[i]));
        nor.push(...n); uv.push((a + 1) / 2 * su / 2, (e + 1) / 2 * sv / 2);
        const shade = e < 0 && n[1] === 0 ? 0.8 : 1; // darker at the foot of walls
        col.push(c.r * shade, c.g * shade, c.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };
  for (const b of B) { physics.box(b); block(b); }
  const ground = { x: 0, z: 0, y: -1, w: 2 * SIZE + 4, d: 2 * SIZE + 4, h: 1, color: "#dfb878", plain: true };
  physics.box(ground); block(ground);
  // Invisible fence above the rim, so nobody can leave over the top
  for (const [x, z, w, d] of [[0, -SIZE - 1, 90, 2], [0, SIZE + 1, 90, 2], [-SIZE - 1, 0, 2, 90], [SIZE + 1, 0, 2, 90]])
    physics.box({ x, z, w, d, y: 9, h: 30, plain: true });
  // Looks only: roof trim, doors, windows, awnings
  for (const b of B.filter((b) => b.w >= 9 && b.d >= 9 && b.w < 20)) {
    for (const s of [-1, 1]) {
      block({ x: b.x, z: b.z + s * (b.d / 2), w: b.w + 0.3, d: 0.3, h: 0.22, y: b.h - 0.2, color: C.roof });
      block({ x: b.x + s * (b.w / 2), z: b.z, w: 0.3, d: b.d + 0.3, h: 0.22, y: b.h - 0.2, color: C.roof });
      const z = b.z + s * (b.d / 2 + 0.03);
      block({ x: b.x, z, w: 1.2, d: 0.08, h: 2.1, y: 0, color: "#5b3a2a" });
      for (const k of [-1, 1]) block({ x: b.x + k * b.w * 0.3, z, w: 1.3, d: 0.08, h: 1, y: 1.3, color: "#3f5a63" });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: plaster() }));
  mesh.receiveShadow = mesh.castShadow = shadows;
  scene.add(mesh);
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
