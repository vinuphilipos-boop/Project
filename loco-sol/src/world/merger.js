import * as THREE from "three";
import { tiltOf } from "../physics/world.js";
import { TILES } from "./atlas.js";

const FACES = [
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
];
const c = new THREE.Color(), q = new THREE.Quaternion(), p = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
/** A number from 0 to 1 that only depends on the place. */
export const spot = (x, y, z = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };

/** Collects shapes and turns them into one mesh. */
export class Merger {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  /** b.slope spreads the foot outwards, for banks of earth. */
  box(b, only = null) {
    q.copy(tiltOf(b));
    const half = [b.w / 2, b.h / 2, b.d / 2], mid = [b.x, b.y + b.h / 2, b.z], { pos, nor, uv, col, idx } = this;
    for (const [n, u, v] of FACES) {
      if (only ? n[1] !== only : n[1] < 0 && b.y < 0.05) continue; // nobody sees the underside of what stands on the ground
      const base = pos.length / 3, size = (a) => 2 * (Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2]), su = size(u), sv = size(v);
      c.set(b.color);
      for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.set(half[0] * (n[0] + a * u[0] + e * v[0]), half[1] * (n[1] + a * u[1] + e * v[1]), half[2] * (n[2] + a * u[2] + e * v[2]));
        if (b.slope && p.y < 0) { p.x += Math.sign(p.x) * b.slope; p.z += Math.sign(p.z) * b.slope; }
        p.applyQuaternion(q); pos.push(p.x + mid[0], p.y + mid[1], p.z + mid[2]);
        p.set(...n); if (b.slope && !n[1]) p.set(n[0] * b.h, b.slope, n[2] * b.h).normalize(); p.applyQuaternion(q); nor.push(p.x, p.y, p.z); uv.push((a + 1) / 2 * su / 2, (e + 1) / 2 * sv / 2);
        const shade = e < 0 && n[1] === 0 ? 0.8 : 1; // darker at the foot of walls
        col.push(c.r * shade, c.g * shade, c.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  /** A round bar through points [x, y, z, radius]. */
  tube(path, sides, color, cap = true) {
    c.set(color); let last = -1; const { pos, nor, uv, col, idx } = this, upright = path.every((t) => t[0] === path[0][0] && t[2] === path[0][2]); // turned on a wheel: may fold back into a bowl
    for (let i = 0; i < path.length; i++) {
      const at = path[i], from = path[Math.max(0, i - 1)], to = path[Math.min(path.length - 1, i + 1)]; N.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]); if (upright) N.set(0, 1, 0); N.normalize();
      A.set(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0).cross(N).normalize(); B.crossVectors(N, A);
      const lean = (from[3] - to[3]) / Math.max(0.01, Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])), ring = pos.length / 3;
      for (let k = 0; k <= sides; k++) { const t = k / sides * Math.PI * 2, s = Math.sin(t), o = Math.cos(t); p.copy(A).multiplyScalar(o).addScaledVector(B, s); pos.push(at[0] + p.x * at[3], at[1] + p.y * at[3], at[2] + p.z * at[3]); if (upright) p.multiplyScalar(to[1] - from[1]).addScaledVector(N, from[3] - to[3]); else p.addScaledVector(N, lean); if (p.lengthSq() < 1e-9) p.copy(N); p.normalize(); nor.push(p.x, p.y, p.z); uv.push(k / sides * at[3] * 3, at[1] / 2); col.push(c.r, c.g, c.b); }
      if (last >= 0) for (let k = 0; k < sides; k++) idx.push(last + k, last + k + 1, ring + k, ring + k, last + k + 1, ring + k + 1);
      last = ring;
      if (cap && (i === 0 || i === path.length - 1) && at[3] > 0.02) { const s = i ? 1 : -1, m = pos.length / 3; pos.push(at[0], at[1], at[2]); nor.push(N.x * s, N.y * s, N.z * s); uv.push(0, 0); col.push(c.r, c.g, c.b); for (let k = 0; k <= sides; k++) { const o = (ring + k) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]); nor.push(N.x * s, N.y * s, N.z * s); uv.push(0, 0); col.push(c.r, c.g, c.b); } for (let k = 1; k <= sides; k++) s > 0 ? idx.push(m, m + k, m + k + 1) : idx.push(m, m + k + 1, m + k); }
    }
  }
  /** Rock in place of a box: ledges and broken faces up to `rough` proud of it, widest at the foot, in layers of colour. */
  rock(b, rough, cell = 2.4) {
    const half = [b.w / 2, b.h / 2, b.d / 2], mid = [b.x, b.y + b.h / 2, b.z], { pos, nor, uv, col, idx } = this, P = [0, 1, 2].map(() => new THREE.Vector3()), tone = [0, 1, 2], layer = b.h > 5 ? 2.1 : 0.9;
    const wave = (x, y, z) => 0.5 + 0.28 * Math.sin(x * 0.43 + z * 0.37 + y * 0.2) + 0.22 * Math.sin(x * 1.1 - z * 0.9 + y * 0.9);
    for (const [n, u, v] of FACES) {
      if (n[1] < 0) continue;
      const len = (a) => 2 * Math.abs(a[0] * half[0] + a[1] * half[1] + a[2] * half[2]), nu = Math.min(16, Math.max(3, Math.round(len(u) / cell))), nv = n[1] ? Math.min(8, Math.max(2, Math.round(len(v) / cell / 1.5))) : Math.min(9, Math.max(3, Math.round(len(v) / cell * 1.3)));
      const at = (i, j, k) => {
        const a = i / nu * 2 - 1, e = j / nv * 2 - 1, l = [0, 1, 2].map((t) => n[t] + a * u[t] + e * v[t]), w = l.map((t, o) => mid[o] + t * half[o]), y = (w[1] - b.y) / b.h, edge = (t) => Math.abs(l[t]) > 0.999;
        const ledge = spot(Math.floor(w[1] / layer), 5), out = rough * (0.12 + 0.5 * wave(...w) + 0.38 * spot(w[0], w[1], w[2])) * (1.25 - 0.75 * y) + rough * 0.4 * ledge, slip = (s) => (spot(w[0] + s, w[1], w[2]) - 0.5) * 0.5;
        const px = edge(0) ? Math.sign(l[0]) * out : n[1] || (edge(2) && !edge(1)) ? slip(1) * len([1, 0, 0]) / nu : 0, pz = edge(2) ? Math.sign(l[2]) * out : n[1] || (edge(0) && !edge(1)) ? slip(2) * len([0, 0, 1]) / nu : 0, py = !n[1] && !edge(1) ? slip(3) * b.h / nv : n[1] ? 0.02 : 0;
        P[k].set(w[0] + px, w[1] + py, w[2] + pz); tone[k] = (b.h > 5 ? 0.74 + 0.36 * spot(Math.floor((w[1] + wave(w[0], 0, w[2])) / layer), 3) : 0.95) * (0.86 + 0.2 * wave(w[2], w[1], w[0])) * (y < 0.05 ? 0.8 : 1);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const T of (i + j) % 2 ? [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]] : [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]]) {
        T.forEach(([x, y], k) => at(i + x, j + y, k)); N.subVectors(P[1], P[0]).cross(A.subVectors(P[2], P[0])).normalize(); const base = pos.length / 3;
        P.forEach((t, k) => { c.set(b.color).multiplyScalar(tone[k]); pos.push(t.x, t.y, t.z); nor.push(N.x, N.y, N.z); uv.push((Math.abs(n[0]) ? t.z : t.x) / 3.7, (n[1] ? t.z : t.y) / 3.7); col.push(c.r, c.g, c.b); }); idx.push(base, base + 1, base + 2);
      }
    }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [["position", this.pos, 3], ["normal", this.nor, 3], ["uv", this.uv, 2], ["color", this.col, 3], ["sway", this.sway, 1]]) if (a) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; return m;
  }
}

/** Flat pieces cut from the painted sheet. sway: how far the wind moves a corner; below 0 it glows at night instead. */
export class Cards extends Merger {
  constructor() { super(); this.sway = []; }
  /** Corners: bottom left, bottom right, top right, top left. normal: for leaves, which are lit as one round shape. */
  quad(points, tile, color = "#ffffff", { normal = null, sway = [0, 0, 0, 0], shade = [1, 1, 1, 1] } = {}) {
    const [u0, v0, u1, v1] = TILES[tile], base = this.pos.length / 3, [a, b, , d] = points; c.set(color);
    if (!normal) { N.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(A.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); normal = [N.x, N.y, N.z]; }
    points.forEach((t, i) => { const n = Array.isArray(normal[0]) ? normal[i] : normal; this.pos.push(...t); this.nor.push(...n); this.uv.push(i === 1 || i === 2 ? u1 : u0, i > 1 ? v1 : v0); this.col.push(c.r * shade[i], c.g * shade[i], c.b * shade[i]); this.sway.push(sway[i]); });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Part of a tile, from share a to share b of its length. */
  strip(tile, a, b, points, color, normal, sway) { const at = this.uv.length, [u0, , u1] = TILES[tile]; this.quad(points, tile, color, { normal, sway }); [a, b, b, a].forEach((k, i) => { this.uv[at + i * 2] = u0 + (u1 - u0) * k; }); }
  /** Flat against a wall that faces nx, nz; x, y, z is the middle of its foot. */
  wall(x, y, z, nx, nz, w, h, tile, color, glow = false) { const a = nz * w / 2, b = -nx * w / 2; this.quad([[x - a, y, z - b], [x + a, y, z + b], [x + a, y + h, z + b], [x - a, y + h, z - b]], tile, color, glow ? { sway: [-1, -1, -1, -1] } : {}); }
  /** All round a box and over the top. */
  wrap(b, tile, color, out = 0.015) {
    const w = b.w / 2 + out, d = b.d / 2 + out, y0 = b.y + 0.005, y1 = b.y + b.h + out;
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) this.wall(b.x + nx * w, y0, b.z + nz * d, nx, nz, 2 * (nx ? d : w), y1 - y0, tile, color);
    this.quad([[b.x - w, y1, b.z + d], [b.x + w, y1, b.z + d], [b.x + w, y1, b.z - d], [b.x - w, y1, b.z - d]], tile, color);
  }
}
