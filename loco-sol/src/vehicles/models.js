import * as THREE from "three";

// Bodywork, built once per type. Forward is -Z and y 0 is the middle of the hull. Each piece belongs to a panel;
// loose panels shift and tilt as damage builds (fleet.js does that while drawing).
const C = { dark: "#171618", trim: "#3a3836", chrome: "#cfccc4", steel: "#8c8a86", seat: "#5a3b2b", cloth: "#3b2a22", lamp: "#fff3cf", tail: "#9c1408", amber: "#d9791c", plate: "#e9e2c8", white: "#ece5d3", wood: "#a88253", paint: "#ffffff", navy: "#1d2733" };
export const PAINTS = ["#b8402f", "#d9a035", "#3f8f86", "#e2d6bb", "#5b7fa6", "#c97f86", "#6f8f4e", "#43474d"].map((c) => new THREE.Color(c));
export const TYRE = new THREE.Color("#1f1c1c"), HUB = new THREE.Color("#b9b2a2"), BURNT = new THREE.Color("#241d1a");
const V = (x, y, z) => new THREE.Vector3(x, y, z), col = new THREE.Color();

/** Collects pieces into one shape. fine: rounded edges and small parts; otherwise plain boxes for the distance. */
class Kit {
  constructor(fine) { this.fine = fine; this.solid = this.sheet(); this.glass = this.sheet(); this.panels = 0; this.panel(0); }
  sheet() { return { position: [], normal: [], color: [], coat: [], pivot: [], bend: [], shift: [], idx: [] }; }
  /** What follows is one panel that comes loose by this much, turning about its middle. */
  panel(loose, x = 0, y = 0, z = 0) {
    const i = this.panels++, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(i * 7.1) * 0.2, Math.sin(i * 3.7) * 0.14, Math.sin(i * 5.3) * 0.22));
    this.now = { pivot: [x, y, z, loose], bend: q.toArray(), shift: [Math.sin(i * 2.3) * 0.06, -0.05 - Math.abs(Math.sin(i * 1.9)) * 0.08, Math.sin(i * 4.1) * 0.08] }; return this;
  }
  vert(s, p, n, color, paint, gloss) { s.position.push(p.x, p.y, p.z); s.normal.push(n.x, n.y, n.z); col.set(color); s.color.push(col.r, col.g, col.b); s.coat.push(paint, gloss); s.pivot.push(...this.now.pivot); s.bend.push(...this.now.bend); s.shift.push(...this.now.shift); return s.position.length / 3 - 1; }
  look(c) { return [C[c] || c, c === "paint" ? 1 : 0, { paint: 0.55, chrome: 1, steel: 0.5, lamp: 0.8, white: 0.4, navy: 0.5, tail: 0.7 }[c] || 0.05]; }
  /** A box with rounded edges. o: b edge, t how much of the width stays at the top, tz the same for the length, lean shifts the top along z, turn [x, y, z]. */
  box(x, y, z, w, h, d, c, { b = 0.02, t = 1, tz = 1, lean = 0, turn = null, small = false } = {}) {
    if (small && !this.fine) return this;
    const s = this.solid, L = this.look(c), H = [w / 2, h / 2, d / 2], r = this.fine ? Math.min(b, ...H.map((v) => v * 0.9)) : 0, rot = turn && new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), ids = {};
    const put = (p, n) => { const up = p.y / h + 0.5, kx = 1 + (t - 1) * up, kz = 1 + (tz - 1) * up; p.x *= kx; p.z = p.z * kz + lean * up; n.y += Math.abs(n.x) * (1 - t) * w / 2 / h + Math.abs(n.z) * (1 - tz) * d / 2 / h; n.normalize(); if (rot) { p.applyQuaternion(rot); n.applyQuaternion(rot); } p.x += x; p.y += y; p.z += z; return this.vert(s, p, n, ...L); };
    for (const axis of [0, 1, 2]) for (const sign of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, q = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[axis] = sign * H[axis]; p[u] = i * (H[u] - r); p[v] = j * (H[v] - r); n[axis] = sign; const k = [0, 0, 0]; k[axis] = sign; k[u] = i; k[v] = j; q.push(ids[`${axis}:${k}`] = put(V(...p), V(...n))); }
      s.idx.push(...(sign > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
    if (r) {
      const at = (axis, k) => ids[`${axis}:${k}`], tri = (a, b2, c2, out) => s.idx.push(...(out > 0 ? [a, b2, c2] : [a, c2, b2]));
      for (const [a, b2, e] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const i of [-1, 1]) for (const j of [-1, 1]) { const k = [0, 0, 0]; k[a] = i; k[b2] = j; const lo = [...k], hi = [...k]; lo[e] = -1; hi[e] = 1; const p = at(a, lo), q = at(b2, lo), r2 = at(b2, hi), s2 = at(a, hi); tri(p, q, r2, i * j); tri(p, r2, s2, i * j); }
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { const k = [i, j, l]; tri(at(0, k), at(1, k), at(2, k), i * j * l); }
    }
    return this;
  }
  /** The same on both sides. */
  pair(x, y, z, w, h, d, c, o = {}) { for (const k of [-1, 1]) this.box(k * x, y, z, w, h, d, c, { ...o, turn: o.turn && [o.turn[0], o.turn[1] * k, o.turn[2] * k] }); return this; }
  /** A bar between two points. */
  bar(p, q, w, d, c, small = false) {
    if (small && !this.fine) return this;
    const A = V(...p), B = V(...q), dir = B.clone().sub(A), l = dir.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize())), m = A.add(B).multiplyScalar(0.5);
    return this.box(m.x, m.y, m.z, w, l, d, c, { b: 0.012, turn: [e.x, e.y, e.z] });
  }
  bars(p, q, w, d, c, small) { for (const k of [-1, 1]) this.bar([p[0] * k, p[1], p[2]], [q[0] * k, q[1], q[2]], w, d, c, small); return this; }
  /** A round piece. axis: x, y or z. */
  disc(x, y, z, r, l, c, axis = "z", { n = 12, r2 = r, small = false } = {}) {
    if (small && !this.fine) return this;
    const s = this.solid, L = this.look(c), N = this.fine ? n : 6, turn = (p) => axis === "y" ? p : axis === "z" ? V(p.x, p.z, p.y) : V(p.y, p.x, p.z), flip = axis !== "y", tri = (a, b, e) => s.idx.push(...(flip ? [a, e, b] : [a, b, e]));
    const put = (p, k) => { p = turn(p); return this.vert(s, V(p.x + x, p.y + y, p.z + z), turn(k), ...L); };
    for (let i = 0; i < N; i++) { const [a, b] = [i, i + 1].map((j) => j / N * Math.PI * 2), at = (t, R, h) => V(Math.cos(t) * R, h, Math.sin(t) * R), o = (t) => V(Math.cos(t), 0, Math.sin(t));
      const q = [put(at(a, r, -l / 2), o(a)), put(at(b, r, -l / 2), o(b)), put(at(b, r2, l / 2), o(b)), put(at(a, r2, l / 2), o(a))]; tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]);
      for (const [h, R, u] of [[-l / 2, r, -1], [l / 2, r2, 1]]) { const f = V(0, u, 0), t = [put(V(0, h, 0), f), put(at(a, R, h), f), put(at(b, R, h), f)]; u > 0 ? tri(t[0], t[2], t[1]) : tri(t[0], t[1], t[2]); } }
    return this;
  }
  /** A side view, [z, y] points from the front along the bottom and back over the top, given a width. */
  side(points, w, c, b = 0.05) {
    const s = this.solid, L = this.look(c), P = points.map(([z, y]) => new THREE.Vector2(z, y)), n = P.length, r = this.fine ? b : 0;
    const out = P.map((p, i) => { const q = P[(i + 1) % n]; return new THREE.Vector2(q.y - p.y, p.x - q.x).normalize(); });
    const corner = P.map((_, i) => { const a = out[(i + n - 1) % n], e = out[i], m = a.clone().add(e), l = m.length(); return { a, e, m: l > 1e-3 ? m.divideScalar(l) : e.clone(), soft: a.dot(e) > 0.78, k: Math.min(1.6, 1 / Math.max(0.5, Math.sqrt((1 + a.dot(e)) / 2))) }; });
    const inner = P.map((p, i) => p.clone().addScaledVector(corner[i].m, -r * corner[i].k)), faces = THREE.ShapeUtils.triangulateShape(inner, []);
    for (const k of [-1, 1]) {
      const at = inner.map((p) => this.vert(s, V(k * w / 2, p.y, p.x), V(k, 0, 0), ...L));
      const area = (f) => { const [a, e, g] = f.map((i) => inner[i]); return (e.x - a.x) * (g.y - a.y) - (e.y - a.y) * (g.x - a.x); };
      for (const f of faces) { const t = f.map((i) => at[i]); s.idx.push(...((area(f) > 0) === (k < 0) ? t : [t[0], t[2], t[1]])); }
      if (r) for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = (i2) => corner[i2].soft ? corner[i2].m : out[i], q = [at[i], at[j], ...[j, i].map((o) => this.vert(s, V(k * (w / 2 - r), P[o].y, P[o].x), V(0, N(o).y, N(o).x), ...L))]; s.idx.push(...(k > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); }
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = (o) => corner[o].soft ? corner[o].m : out[i], X = w / 2 - r, q = [[X, i], [X, j], [-X, j], [-X, i]].map(([x, o]) => this.vert(s, V(x, P[o].y, P[o].x), V(0, N(o).y, N(o).x), ...L)); s.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    return this;
  }
  /** See-through glass between four corners. */
  pane(a, b, c, d) { const s = this.glass, P = [a, b, c, d].map((p) => V(...p)), n = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), q = P.map((p) => this.vert(s, p, n, "#a9c2c4", 0, 1)); s.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); return this; }
  build() {
    const make = (s) => { if (!s.idx.length) return null; const g = new THREE.BufferGeometry(); for (const [k, n] of [["position", 3], ["normal", 3], ["color", 3], ["coat", 2], ["pivot", 4], ["bend", 4], ["shift", 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(s[k], n)); g.setIndex(s.idx); return g; };
    return { solid: make(this.solid), glass: this.fine ? make(this.glass) : null };
  }
}
/** Points round a wheel arch, front to back, for side(). */
const arch = (z, y, r, floor, n) => { const a = Math.asin((floor - y) / r); return Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI - a + (2 * a - Math.PI) * i / n; return [z + Math.cos(t) * r, y + Math.sin(t) * r]; }); };

function sedan(k, police) {
  const n = k.fine ? 9 : 4, body = police ? "navy" : "paint";
  k.side([[-2.06, -0.27], ...arch(-1.35, -0.27, 0.43, -0.29, n), ...arch(1.35, -0.27, 0.43, -0.29, n), [2.06, -0.25], [2.13, -0.02], [2.1, 0.24], [1.12, 0.32], [1.05, 0.2], [-0.68, 0.2], [-0.74, 0.32], [-2.02, 0.2], [-2.12, 0.04]], 1.8, "paint", 0.06);
  k.box(0, -0.08, -1.35, 1.3, 0.36, 0.9, "dark").box(0, -0.08, 1.35, 1.3, 0.36, 0.9, "dark").box(0, 0.215, 0.18, 1.64, 0.03, 1.7, "cloth");
  k.pair(0.868, 0.3, 0.17, 0.065, 0.28, 1.76, "paint", { b: 0.03 }).pair(0.903, 0.17, 0, 0.014, 0.03, 4, "chrome", { b: 0.005, small: true }).pair(0.885, 0.445, 0.17, 0.05, 0.018, 1.76, "chrome", { b: 0.005, small: true });
  for (const z of [-0.62, 0.22, 0.98]) k.pair(0.899, 0.08, z, 0.008, 0.62, 0.014, "dark", { small: true });
  for (const z of [0.1, 0.86]) k.pair(0.912, 0.3, z, 0.03, 0.03, 0.13, "chrome", { b: 0.01, small: true });
  k.pair(0.97, 0.5, -0.55, 0.13, 0.09, 0.06, "chrome", { b: 0.02, small: true });
  // Cabin
  k.box(0, 0.36, -0.62, 1.6, 0.18, 0.24, "dark", { b: 0.04 }).disc(-0.38, 0.47, -0.42, 0.17, 0.025, "dark", "z", { small: true });
  k.pair(0.38, 0.28, 0.32, 0.56, 0.12, 0.5, "seat", { b: 0.04 }).pair(0.38, 0.5, 0.58, 0.54, 0.5, 0.13, "seat", { b: 0.05, lean: 0.06 }).box(0, 0.44, 0.98, 1.44, 0.32, 0.14, "seat", { b: 0.05 });
  k.bars([0.82, 0.42, -0.74], [0.67, 0.97, -0.34], 0.055, 0.06, "paint").bars([0.84, 0.42, 0.24], [0.69, 0.98, 0.22], 0.04, 0.07, "paint", true).bars([0.82, 0.4, 1.14], [0.66, 0.97, 0.84], 0.07, 0.17, "paint");
  k.pane([-0.8, 0.42, -0.74], [0.8, 0.42, -0.74], [0.66, 0.96, -0.35], [-0.66, 0.96, -0.35]).pane([0.78, 0.42, 1.16], [-0.78, 0.42, 1.16], [-0.64, 0.96, 0.86], [0.64, 0.96, 0.86]);
  for (const x of [-1, 1]) k.pane([x * 0.85, 0.44, x > 0 ? 1.1 : 0.27], [x * 0.85, 0.44, x > 0 ? 0.27 : 1.1], [x * 0.69, 0.96, x > 0 ? 0.25 : 0.86], [x * 0.69, 0.96, x > 0 ? 0.86 : 0.25]);
  k.panel(0.4, 0, 1, 0.24).box(0, 1, 0.24, 1.44, 0.075, 1.26, police ? "white" : "paint", { b: 0.035, t: 0.93, tz: 0.92 });
  k.panel(1, 0, 0.3, -1.38).box(0, 0.285, -1.38, 1.62, 0.06, 1.24, "paint", { b: 0.025, turn: [-0.092, 0, 0] }).box(0, 0.32, -1.36, 0.56, 0.04, 1.14, "paint", { b: 0.018, turn: [-0.092, 0, 0], small: true });
  k.panel(0.8, 0, 0.32, 1.6).box(0, 0.3, 1.6, 1.6, 0.06, 0.92, "paint", { b: 0.025, turn: [0.082, 0, 0] });
  // Nose and tail
  k.panel(0.3, 0, 0.05, -2.1).box(0, 0.05, -2.12, 1.74, 0.23, 0.05, "dark", { b: 0.02 });
  for (const y of [-0.01, 0.05, 0.11]) k.box(0, y, -2.15, 1.02, 0.018, 0.02, "chrome", { b: 0.006, small: true });
  for (const x of [-0.68, 0.68]) k.disc(x, 0.055, -2.14, 0.115, 0.06, "chrome", "z", { n: 14 }).disc(x, 0.055, -2.165, 0.09, 0.05, "lamp", "z", { n: 14 });
  k.pair(0.84, 0.05, -2.1, 0.08, 0.1, 0.08, "amber", { small: true });
  k.panel(0.3, 0, 0.1, 2.1).pair(0.6, 0.1, 2.12, 0.5, 0.13, 0.05, "tail", { b: 0.02 }).pair(0.6, 0.1, 2.125, 0.1, 0.1, 0.05, "lamp", { small: true }).box(0, 0.09, 2.13, 0.42, 0.13, 0.02, "plate", { b: 0.005, small: true });
  k.panel(1.6, 0, -0.14, -2.2).box(0, -0.14, -2.2, 1.88, 0.15, 0.13, "chrome", { b: 0.05 }).pair(0.42, -0.1, -2.27, 0.07, 0.2, 0.06, "chrome", { b: 0.02, small: true }).pair(0.91, -0.14, -2.1, 0.05, 0.14, 0.26, "chrome", { b: 0.02, small: true });
  k.panel(1.6, 0, -0.13, 2.2).box(0, -0.13, 2.2, 1.88, 0.15, 0.13, "chrome", { b: 0.05 }).pair(0.42, -0.09, 2.26, 0.07, 0.2, 0.06, "chrome", { b: 0.02, small: true }).pair(0.91, -0.13, 2.1, 0.05, 0.14, 0.26, "chrome", { b: 0.02, small: true });
  k.panel(0).disc(0.55, -0.31, 2.12, 0.035, 0.24, "steel", "z", { n: 7, small: true });
  if (!police) return;
  k.panel(0.5, 0, 0.1, 0.2).pair(0.902, 0.06, 0.18, 0.012, 0.42, 1.58, "white", { b: 0.004 }).pair(0.91, 0.12, -0.2, 0.01, 0.16, 0.16, "#d9b23c", { b: 0.003, small: true });
  k.panel(0).box(0, 1.09, 0.25, 1.24, 0.08, 0.3, "dark", { b: 0.03 }).pair(0.55, 1.14, 0.25, 0.1, 0.16, 0.3, "steel", { b: 0.03 });
  k.panel(0.8, 0, 0.08, -2.3).pair(0.4, 0.08, -2.3, 0.07, 0.46, 0.09, "dark", { b: 0.02 }).box(0, 0.22, -2.31, 1.16, 0.06, 0.07, "dark").box(0, 0.02, -2.31, 1.16, 0.06, 0.07, "dark"); void body;
}
function pickup(k) {
  const n = k.fine ? 9 : 4;
  k.side([[-2.38, -0.33], ...arch(-1.6, -0.32, 0.53, -0.35, n), ...arch(1.55, -0.32, 0.53, -0.35, n), [2.42, -0.28], [2.47, -0.02], [2.46, 0.25], [0.62, 0.25], [0.58, 0.3], [-0.96, 0.3], [-1.02, 0.46], [-2.34, 0.4], [-2.47, 0.24]], 1.98, "paint", 0.08);
  k.box(0, -0.08, -1.6, 1.44, 0.4, 1.08, "dark").box(0, -0.1, 1.55, 1.44, 0.4, 1.08, "dark").box(0, 0.305, -0.18, 1.8, 0.03, 1.5, "cloth");
  k.pair(0.945, 0.5, -0.19, 0.075, 0.46, 1.56, "paint", { b: 0.035 }).box(0, 0.5, 0.57, 1.86, 0.48, 0.08, "paint", { b: 0.03 }).pair(0.962, 0.735, -0.19, 0.04, 0.02, 1.5, "chrome", { b: 0.006, small: true }).pair(0.992, 0.1, 0.0, 0.016, 0.05, 3.6, "chrome", { b: 0.006, small: true });
  for (const z of [-0.9, 0.5]) k.pair(0.986, 0.3, z, 0.012, 0.78, 0.014, "dark", { small: true });
  k.pair(0.99, 0.56, 0.36, 0.03, 0.035, 0.15, "chrome", { b: 0.01, small: true }).pair(1.1, 0.82, -0.82, 0.16, 0.2, 0.05, "chrome", { b: 0.02, small: true }).bars([0.94, 0.72, -0.84], [1.05, 0.8, -0.82], 0.02, 0.02, "chrome", true);
  k.box(0, 0.6, -0.84, 1.74, 0.24, 0.26, "dark", { b: 0.05 }).disc(-0.42, 0.72, -0.6, 0.19, 0.025, "dark", "z", { small: true }).box(0, 0.42, 0.18, 1.6, 0.14, 0.5, "seat", { b: 0.05 }).box(0, 0.68, 0.44, 1.6, 0.48, 0.13, "seat", { b: 0.05 });
  k.bars([0.9, 0.72, -0.96], [0.77, 1.22, -0.62], 0.06, 0.07, "paint").bars([0.9, 0.72, 0.56], [0.78, 1.22, 0.46], 0.07, 0.14, "paint");
  k.pane([-0.88, 0.72, -0.97], [0.88, 0.72, -0.97], [0.76, 1.21, -0.63], [-0.76, 1.21, -0.63]).pane([0.86, 0.74, 0.6], [-0.86, 0.74, 0.6], [-0.75, 1.2, 0.5], [0.75, 1.2, 0.5]);
  k.panel(0.4, 0, 1.26, -0.1).box(0, 1.26, -0.08, 1.66, 0.1, 1.24, "paint", { b: 0.05, t: 0.93, tz: 0.9 });
  k.panel(1, 0, 0.46, -1.7).box(0, 0.45, -1.69, 1.64, 0.1, 1.32, "paint", { b: 0.045, t: 0.96, turn: [-0.045, 0, 0] }).box(0, 0.5, -1.68, 0.1, 0.03, 1.24, "chrome", { b: 0.01, turn: [-0.045, 0, 0], small: true });
  // Load bed
  k.panel(0.7, 0, 0.45, 1.54).pair(0.94, 0.46, 1.54, 0.1, 0.46, 1.82, "paint", { b: 0.035 }).pair(0.94, 0.7, 1.54, 0.13, 0.04, 1.84, "paint", { b: 0.015 }).pair(0.72, 0.33, 1.55, 0.34, 0.18, 0.94, "paint", { b: 0.05 });
  k.panel(0).box(0, 0.262, 1.54, 1.8, 0.02, 1.82, "dark"); for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) k.box(x, 0.28, 1.54, 0.32, 0.03, 1.8, "wood", { b: 0.006, small: true });
  k.panel(1.4, 0, 0.45, 2.46).box(0, 0.45, 2.46, 1.84, 0.48, 0.08, "paint", { b: 0.035 }).box(0, 0.45, 2.505, 1.3, 0.24, 0.02, "paint", { b: 0.01, small: true }).box(0, 0.64, 2.51, 0.2, 0.04, 0.02, "dark", { small: true });
  k.panel(0.3, 0, 0.1, -2.46).box(0, 0.16, -2.47, 1.72, 0.3, 0.05, "dark", { b: 0.02 }); for (const y of [0.05, 0.13, 0.21, 0.29]) k.box(0, y, -2.5, 1.06, 0.022, 0.02, "chrome", { b: 0.006, small: true });
  for (const x of [-0.72, 0.72]) k.disc(x, 0.17, -2.49, 0.14, 0.06, "chrome", "z", { n: 14 }).disc(x, 0.17, -2.52, 0.11, 0.05, "lamp", "z", { n: 14 });
  k.pair(0.74, -0.06, -2.47, 0.24, 0.08, 0.05, "amber", { small: true });
  k.panel(0.3, 0, 0.1, 2.48); for (const x of [-0.84, 0.84]) k.disc(x, 0.08, 2.48, 0.1, 0.05, "chrome", "z", { n: 12 }).disc(x, 0.08, 2.5, 0.08, 0.05, "tail", "z", { n: 12 });
  k.panel(1.6, 0, -0.16, -2.58).box(0, -0.17, -2.57, 2.06, 0.2, 0.13, "chrome", { b: 0.05 }).pair(1, -0.17, -2.46, 0.05, 0.18, 0.3, "chrome", { b: 0.02, small: true });
  k.panel(1.6, 0, -0.17, 2.58).box(0, -0.17, 2.57, 2.04, 0.19, 0.14, "chrome", { b: 0.05 }).box(0, -0.16, 2.645, 0.44, 0.14, 0.015, "plate", { b: 0.004, small: true });
  k.panel(0).disc(0.6, -0.36, 2.44, 0.04, 0.3, "steel", "z", { n: 7, small: true });
}
function van(k) {
  const n = k.fine ? 9 : 4;
  k.side([[-2.86, -0.38], ...arch(-1.9, -0.38, 0.55, -0.4, n), ...arch(1.8, -0.38, 0.55, -0.4, n), [2.84, -0.38], [2.88, -0.3], [2.86, 1.66], [2.78, 1.74], [-1.04, 1.76], [-1.08, 0.34], [-2.44, 0.34], [-2.5, 0.52], [-2.86, 0.46], [-2.92, 0.3]], 2.28, "paint", 0.07);
  k.box(0, -0.1, -1.9, 1.6, 0.44, 1.12, "dark").box(0, -0.1, 1.8, 1.6, 0.44, 1.12, "dark").box(0, 0.35, -1.76, 2.1, 0.03, 1.3, "cloth");
  k.pair(1.1, 0.56, -1.76, 0.07, 0.48, 1.36, "paint", { b: 0.03 }).pair(1.145, 0.45, -1.2, 0.03, 0.04, 0.16, "dark", { small: true }).pair(1.24, 0.95, -2.3, 0.14, 0.26, 0.06, "dark", { b: 0.02, small: true });
  k.box(0, 0.66, -2.4, 2, 0.22, 0.24, "dark", { b: 0.05 }).pair(0.5, 0.5, -1.62, 0.6, 0.16, 0.5, "cloth", { b: 0.05 }).pair(0.5, 0.86, -1.34, 0.6, 0.62, 0.13, "cloth", { b: 0.05 });
  k.bars([1.06, 0.78, -2.5], [0.98, 1.62, -2.06], 0.08, 0.09, "paint"); k.pane([-1.04, 0.78, -2.52], [1.04, 0.78, -2.52], [0.96, 1.6, -2.09], [-0.96, 1.6, -2.09]);
  k.panel(0.3, 0, 1.66, -1.55).box(0, 1.68, -1.56, 2.14, 0.15, 1.12, "paint", { b: 0.06, t: 0.95 });
  k.panel(0.15, 0, 0.9, 0.9).pair(1.145, 1.05, 0.9, 0.012, 0.28, 3.5, "white", { b: 0.004 }).pair(1.147, 0.1, 0, 0.02, 0.06, 2.5, "trim", { small: true });
  for (const z of [-0.5, 0.35, 1.2, 2.05, 2.7]) k.pair(1.144, 0.66, z, 0.01, 1.9, 0.014, "dark", { small: true });
  k.panel(0.5, 0, 0.7, 2.88).box(0, 0.7, 2.88, 2.02, 1.72, 0.05, "paint", { b: 0.02 }).box(0, 0.7, 2.912, 0.02, 1.7, 0.01, "dark", { small: true }).pair(0.5, 1.24, 2.91, 0.6, 0.36, 0.015, "dark", { b: 0.005 }).pair(0.14, 0.6, 2.93, 0.03, 0.4, 0.04, "steel", { b: 0.01, small: true });
  k.panel(0.3, 0, 0.2, -2.9).box(0, 0.16, -2.92, 1.5, 0.3, 0.05, "dark", { b: 0.02 }); for (const y of [0.07, 0.16, 0.25]) k.box(0, y, -2.95, 1.1, 0.02, 0.02, "steel", { small: true });
  for (const x of [-0.92, 0.92]) k.disc(x, 0.18, -2.92, 0.13, 0.08, "steel", "z", { n: 14 }).disc(x, 0.18, -2.95, 0.1, 0.06, "lamp", "z", { n: 14 });
  k.pair(1.02, 0.1, 2.89, 0.14, 0.34, 0.05, "tail", { b: 0.02 });
  k.panel(1, 0, -0.1, -3.04).box(0, -0.2, -3.02, 2.34, 0.24, 0.18, "dark", { b: 0.05 }).pair(0.55, 0.14, -3.08, 0.08, 0.62, 0.1, "dark", { b: 0.03 }).box(0, 0.38, -3.08, 1.5, 0.08, 0.08, "dark", { b: 0.03 }).box(0, 0.12, -3.08, 1.5, 0.06, 0.07, "dark", { b: 0.02, small: true });
  k.panel(1, 0, -0.22, 2.98).box(0, -0.22, 2.98, 2.24, 0.2, 0.18, "dark", { b: 0.04 });
  k.panel(0).box(0, 1.83, 0.25, 1.36, 0.1, 0.34, "dark", { b: 0.03 }).pair(0.62, 1.92, 0.25, 0.1, 0.24, 0.34, "steel", { b: 0.03 }).box(0.5, 1.8, 1.7, 0.5, 0.12, 0.5, "trim", { b: 0.03, small: true });
}
function bike(k) {
  const w = (small) => small;
  k.box(0, -0.02, 0.06, 0.3, 0.3, 0.42, "steel", { b: 0.05 }).box(0, 0.13, -0.04, 0.24, 0.2, 0.2, "steel", { b: 0.03, turn: [-0.25, 0, 0] }); for (const y of [0.06, 0.1, 0.14, 0.18]) k.box(0, y, -0.05, 0.28, 0.014, 0.24, "dark", { b: 0.004, turn: [-0.25, 0, 0], small: true });
  k.disc(0.16, -0.02, 0.1, 0.11, 0.05, "chrome", "x", { small: true }).disc(-0.16, -0.02, 0.1, 0.11, 0.05, "chrome", "x", { small: true });
  k.bars([0.09, 0.3, -0.42], [0.11, -0.16, -0.14], 0.04, 0.04, "dark").bars([0.11, -0.16, -0.14], [0.12, -0.18, 0.4], 0.04, 0.04, "dark").bars([0.1, 0.26, 0.5], [0.12, -0.18, 0.34], 0.035, 0.035, "dark").bars([0.13, -0.16, 0.34], [0.12, -0.26, 0.74], 0.045, 0.05, "steel").bars([0.11, 0.24, 0.48], [0.13, -0.18, 0.66], 0.03, 0.03, "chrome", w(true));
  k.panel(1, 0, 0.32, -0.16).box(0, 0.32, -0.17, 0.32, 0.25, 0.54, "paint", { b: 0.1, t: 0.72, tz: 0.9 }).disc(0, 0.45, -0.2, 0.045, 0.02, "chrome", "y", { small: true }).pair(0.155, 0.31, -0.2, 0.01, 0.06, 0.28, "white", { b: 0.003, small: true });
  k.panel(1, 0, 0.3, 0.42).box(0, 0.3, 0.34, 0.3, 0.1, 0.5, "seat", { b: 0.045 }).box(0, 0.345, 0.64, 0.24, 0.1, 0.24, "seat", { b: 0.045 }).pair(0.13, 0.17, 0.3, 0.04, 0.17, 0.28, "paint", { b: 0.02 });
  k.panel(0.3).bars([0.1, 0.52, -0.46], [0.105, -0.27, -0.72], 0.045, 0.045, "chrome").box(0, 0.5, -0.47, 0.28, 0.04, 0.1, "dark", { b: 0.015 }).bars([0.05, 0.53, -0.46], [0.3, 0.64, -0.4], 0.03, 0.03, "chrome").bars([0.28, 0.64, -0.41], [0.42, 0.62, -0.3], 0.04, 0.04, "dark").bars([0.22, 0.62, -0.42], [0.34, 0.8, -0.44], 0.014, 0.014, "chrome", true);
  for (const x of [-0.37, 0.37]) k.disc(x, 0.82, -0.44, 0.055, 0.02, "chrome", "z", { small: true });
  k.disc(0, 0.4, -0.6, 0.12, 0.14, "chrome", "z", { r2: 0.07 }).disc(0, 0.4, -0.675, 0.1, 0.03, "lamp", "z").pair(0.17, 0.38, -0.56, 0.05, 0.05, 0.05, "amber", { small: true });
  k.panel(1.2, 0, 0.1, -0.74).box(0, 0.1, -0.74, 0.16, 0.05, 0.34, "paint", { b: 0.02 }).box(0, 0.05, -0.53, 0.16, 0.05, 0.16, "paint", { b: 0.02, turn: [0.7, 0, 0], small: true });
  k.panel(1.4, 0, 0.16, 0.84).box(0, 0.13, 0.76, 0.18, 0.05, 0.42, "paint", { b: 0.02 }).box(0, 0.03, 1.02, 0.18, 0.05, 0.22, "paint", { b: 0.02, turn: [0.85, 0, 0] }).box(0, 0.16, 1, 0.13, 0.08, 0.05, "tail", { b: 0.02 }).box(0, 0.02, 1.1, 0.16, 0.1, 0.015, "plate", { small: true });
  k.panel(1.2, 0.2, -0.16, 0.5); for (const x of [-0.19, 0.19]) k.disc(x, -0.17, 0.62, 0.045, 0.72, "chrome", "z", { n: 8, r2: 0.055 }); k.bars([0.13, 0.08, -0.16], [0.19, -0.16, 0.0], 0.04, 0.04, "chrome", true).bars([0.19, -0.16, 0], [0.19, -0.17, 0.3], 0.045, 0.045, "chrome", true);
}
const MAKERS = { sedan: (k) => sedan(k, false), cruiser: (k) => sedan(k, true), pickup, van, bike };
export const TYPES = Object.keys(MAKERS);
export function modelGeometry(type, fine) { const k = new Kit(fine); MAKERS[type](k); return k.build(); }

/** A plain round piece, one across and one wide, for barrels and far-off wheels. */
export const wheelGeometry = () => new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2);
/** Tyre with rounded shoulders, a dished steel wheel and a chrome cap. Radius 1, width 1, colours painted in. */
export function tyreGeometry() {
  const P = [[0.6, 0.5, "#26221f"], [0.9, 0.5, "#26221f"], [1, 0.34, "#1c1a19"], [1, -0.34, "#1c1a19"], [0.9, -0.5, "#26221f"], [0.6, -0.5, "#26221f"]], n = 12, pos = [], colors = [], idx = [];
  const ring = (r, x, c) => { const b = pos.length / 3; col.set(c); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; pos.push(x, Math.cos(t) * r, Math.sin(t) * r); colors.push(col.r, col.g, col.b); } return b; };
  const join = (a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a + i, b + i, a + j, a + j, b + i, b + j); } };
  let last = null; for (const p of P) { const r = ring(...p); if (last !== null) join(last, r); last = r; }
  for (const s of [1, -1]) { const R = [[0.6, 0.44, "#c9c4b8"], [0.48, 0.38, "#8c877d"], [0.24, 0.26, "#6b665f"], [0.18, 0.46, "#dcd8cf"], [0.001, 0.52, "#dcd8cf"]].map(([r, x, c]) => ring(r, x * s, c)); for (let i = 1; i < R.length; i++) s > 0 ? join(R[i], R[i - 1]) : join(R[i - 1], R[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
