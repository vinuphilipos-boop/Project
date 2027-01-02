import * as THREE from "three";

// The shape of a person, built once. Everyone shares it: bones and colours come from a small table (people.js).
export const BONES = ["tilt", "torso", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"];
export const BIND = [[0, 0.9, 0], [0, 0.9, 0], [0, 1.53, 0], [-0.235, 1.4, 0], [0.235, 1.4, 0], [-0.235, 1.1, 0], [0.235, 1.1, 0], [-0.12, 0.86, 0], [0.12, 0.86, 0], [-0.12, 0.44, 0], [0.12, 0.44, 0]];
export const SLOTS = ["skin", "shirt", "sleeve", "trousers", "hair", "hat", "boots", "trim", "panel", "long", "beard", "skirt", "cap", "gunR", "gunL", "shotgun", "arm"];
const S = Object.fromEntries(SLOTS.map((k, i) => [k, i])), [TILT, TORSO, HEAD] = [0, 1, 2], TAU = Math.PI * 2;
const HEADS = [[1.545, 0.03, 0.04, -0.045], [1.558, 0.05, 0.066, -0.036], [1.585, 0.066, 0.086, -0.02], [1.62, 0.075, 0.097, -0.01], [1.665, 0.08, 0.103, -0.004], [1.71, 0.083, 0.106, 0], [1.75, 0.08, 0.102, 0.002], [1.785, 0.065, 0.085, 0.004], [1.805, 0.04, 0.052, 0.005]];

class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.rig = []; this.idx = []; }
  vert(p, c, rig) { this.pos.push(...p); this.col.push(...c); this.rig.push(...rig); return this.pos.length / 3 - 1; }
  /** A tube through rings, each { p: centre, x, z: half sizes, sq: squareness, slot, tone, bones: [a, b, share of b] }. along "z" lays it on its back. */
  tube(...args) { const from = this.idx.length; this.wrap(...args); this.outward(from); }
  /** Whichever way a piece was wound, make it face outwards. */
  outward(from) {
    let sum = 0; const at = (i) => this.pos.slice(i * 3, i * 3 + 3), o = at(this.idx[from]);
    for (let i = from; i < this.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(this.idx[i + k]).map((v, j) => v - o[j])); sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
    if (sum < 0) for (let i = from; i < this.idx.length; i += 3) [this.idx[i + 1], this.idx[i + 2]] = [this.idx[i + 2], this.idx[i + 1]];
  }
  wrap(rings, n, { along = "y", from = 0, to = TAU, cap = true } = {}) {
    const whole = to - from > 6.28, cols = whole ? n : n + 1, start = this.pos.length / 3; let last = null;
    const ring = (r) => {
      const first = this.pos.length / 3;
      for (let i = 0; i < cols; i++) {
        const t = from + (to - from) * i / n, c = Math.cos(t), s = Math.sin(t), e = 2 / (r.sq || 2), x = Math.sign(c) * Math.abs(c) ** e * r.x, z = Math.sign(s) * Math.abs(s) ** e * r.z, k = (r.tone ?? 1) * (r.fold ? 1 - r.fold * (0.5 + 0.5 * Math.sin(t * 5 + r.p[1] * 40)) : 1);
        const at = along === "y" ? [r.p[0] + x, r.p[1] + (r.dip?.(t) || 0), r.p[2] + z] : [r.p[0] + x, r.p[1] + z, r.p[2]];
        this.vert(at, [k, k, k], [...(r.bones || [0, 0, 0]), r.slot]);
      }
      return first;
    };
    for (const r of rings) {
      if (last && last.r.slot !== r.slot) last = { at: ring({ ...last.r, slot: r.slot }), r };
      const at = ring(r);
      if (last) for (let i = 0; i < n; i++) { const j = (i + 1) % cols, a = last.at + i, b = last.at + j, c = at + i, d = at + j; this.idx.push(...(along === "y" ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
      last = { at, r };
    }
    if (cap && whole) for (const [r, at, up] of [[rings[0], start, false], [rings.at(-1), last.at, true]]) {
      const k = r.tone ?? 1, c = this.vert(r.p, [k, k, k], [...(r.bones || [0, 0, 0]), r.slot]);
      for (let i = 0; i < n; i++) { const a = at + i, b = at + (i + 1) % cols; this.idx.push(...(up === (along === "y") ? [c, b, a] : [c, a, b])); }
    }
  }
  /** A small box, optionally narrower at the top. */
  box(x, y, z, w, h, d, slot, bone, tone = 1, taper = 1) {
    const t = typeof tone === "number" ? [tone, tone, tone] : tone;
    for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) {
      const b = this.pos.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 1, 2].map((k) => n[k] + i * u[k] + j * v[k]), s = q[1] > 0 ? taper : 1; this.vert([x + q[0] * w / 2 * s, y + q[1] * h / 2, z + q[2] * d / 2 * s], t, [bone, bone, 0, slot]); }
      this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute("rig", new THREE.Float32BufferAttribute(this.rig, 4));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}
/** Head outline at a height. */
function skull(y) {
  let i = 1; while (i < HEADS.length - 1 && HEADS[i][0] < y) i++;
  const a = HEADS[i - 1], b = HEADS[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
}

const STEEL = [0.035, 0.036, 0.042], LIGHT = [0.13, 0.135, 0.15], WOOD = [0.16, 0.06, 0.025];
const pistol = (m, x, bone, slot, fine) => { const g = (y, z, w, h, d, c) => m.box(x, 1.1 + y, z, w, h, d, slot, bone, c); g(-0.43, -0.022, 0.03, 0.23, 0.034, LIGHT); g(-0.42, 0.004, 0.026, 0.2, 0.022, STEEL); g(-0.335, 0.045, 0.03, 0.045, 0.1, WOOD); if (fine) { g(-0.385, 0.03, 0.008, 0.05, 0.03, STEEL); g(-0.535, -0.042, 0.006, 0.012, 0.01, STEEL); g(-0.322, -0.04, 0.01, 0.02, 0.016, STEEL); } };
const shotgun = (m) => { const g = (y, z, w, h, d, c) => m.box(0.235, 1.1 + y, z, w, h, d, S.shotgun, 6, c); g(-0.66, -0.02, 0.03, 0.46, 0.03, STEEL); g(-0.62, 0.014, 0.027, 0.36, 0.026, LIGHT); g(-0.59, 0.016, 0.044, 0.15, 0.044, WOOD); g(-0.4, 0.002, 0.042, 0.13, 0.062, LIGHT); g(-0.29, 0.03, 0.036, 0.13, 0.056, WOOD); g(-0.16, 0.055, 0.036, 0.17, 0.085, WOOD); };
/** Just the guns, for the ready-made characters. all: also a second pistol and the shotgun. */
export function gunGeometry(fine, all) { const m = new Mesher(); pistol(m, 0.235, 6, S.gunR, fine); if (all) { pistol(m, -0.235, 5, S.gunL, fine); shotgun(m); } return m.geometry(); }

/** fine: near the camera. Otherwise about a third of the triangles. */
export function bodyGeometry(fine) {
  const m = new Mesher(), N = fine ? 12 : 6, n = fine ? 8 : 4, keep = (rings) => fine ? rings : rings.filter((r, i) => !r.fine || i === 0 || i === rings.length - 1).filter((r, i, all) => all.length < 5 || i % 2 === 0 || i === all.length - 1);
  const R = (y, x, z, c = 0, more = {}) => ({ p: [0, y, c], x, z, ...more });
  // Hips, then the shirt hanging over them
  m.tube(keep([R(0.79, 0.08, 0.06, 0), R(0.82, 0.155, 0.105, 0.005), R(0.88, 0.178, 0.125, 0.008), R(0.95, 0.168, 0.115, 0)].map((r) => ({ ...r, sq: 2.4, slot: S.trousers, bones: [TILT, TORSO, 0] }))), N);
  const waist = (y) => [TILT, TORSO, Math.min(1, Math.max(0, (y - 0.9) / 0.14))];
  const shirt = [R(0.895, 0.19, 0.137, 0.003, { tone: 0.8, fold: 0.2 }), R(0.95, 0.184, 0.13, 0.002, { fold: 0.16 }), R(1.01, 0.172, 0.12, 0, { fine: 1, fold: 0.12 }), R(1.08, 0.17, 0.117, 0, { fold: 0.1 }), R(1.16, 0.18, 0.124, -0.003, { fine: 1, fold: 0.05 }), R(1.24, 0.196, 0.134, -0.008), R(1.31, 0.206, 0.14, -0.01, { fine: 1 }), R(1.37, 0.212, 0.13, -0.004), R(1.415, 0.212, 0.108, 0.005), R(1.446, 0.18, 0.09, 0.01), R(1.466, 0.115, 0.076, 0.01), R(1.48, 0.07, 0.066, 0.006)]
    .map((r) => ({ sq: 2.5, slot: S.shirt, bones: waist(r.p[1]), ...r }));
  m.tube([{ ...shirt[0], x: 0.17, z: 0.117, p: [0, 0.9, 0.003], tone: 0.5 }, ...keep(shirt)], N, { cap: false });
  m.tube([R(1.468, 0.082, 0.077, 0.004), R(1.492, 0.068, 0.07, 0.006), R(1.494, 0.056, 0.058, 0.006, { tone: 0.6 })].map((r) => ({ ...r, slot: S.trim, bones: [TORSO, HEAD, 0] })), fine ? 12 : 6, { cap: false }); // collar
  // A strip down the front: a tie, buttons or an open shirt
  const F = Math.PI * 1.5; m.tube(shirt.slice(0, -1).map((r) => ({ ...r, x: r.x + 0.007, z: r.z + 0.007, slot: S.panel, fold: 0, tone: 1 })), fine ? 4 : 2, { from: F - 0.2, to: F + 0.2 });
  // A skirt, moved by both legs
  m.tube([R(0.97, 0.168, 0.117, 0), R(0.9, 0.2, 0.146, 0.006), R(0.82, 0.222, 0.165, 0.006), R(0.68, 0.24, 0.185, 0.004, { fold: 0.15 }), R(0.5, 0.25, 0.21, 0.004, { fold: 0.3 })].reverse().map((r) => ({ ...r, sq: 2.3, slot: S.skirt, bones: [TILT, TILT, 0], hem: 1 })), N, { cap: false });

  for (const side of [-1, 1]) {
    const arm = side < 0 ? 3 : 4, fore = arm + 2, leg = side < 0 ? 7 : 8, shin = leg + 2, X = 0.235 * side, L = 0.12 * side;
    const A = (y, x, z, cx = 0, more = {}) => ({ p: [X + cx * side, y, more.cz || 0], x, z, slot: S.shirt, bones: [arm, fore, Math.min(1, Math.max(0, (1.17 - y) / 0.14))], ...more });
    m.tube(keep([A(1.447, 0.02, 0.03, -0.05), A(1.438, 0.05, 0.056, -0.036), A(1.41, 0.068, 0.072, -0.022, { fine: 1 }), A(1.36, 0.073, 0.078, -0.01), A(1.29, 0.07, 0.077, 0, { fold: 0.08 }), A(1.19, 0.07, 0.077, 0.003, { fold: 0.14 }), A(1.187, 0.055, 0.06, 0.002, { tone: 0.5 })]), n); // short sleeve
    m.tube(keep([A(1.25, 0.058, 0.064), A(1.19, 0.057, 0.062, 0, { fine: 1 }), A(1.14, 0.05, 0.054), A(1.1, 0.048, 0.052, 0, { cz: 0.004 }), A(1.05, 0.053, 0.057, 0.002, { cz: 0.002 }), A(0.98, 0.049, 0.053, 0, { fine: 1 }), A(0.89, 0.037, 0.041), A(0.845, 0.032, 0.036)].map((r) => ({ ...r, slot: S.sleeve }))), n);
    m.tube(keep([A(1.3, 0.071, 0.078), A(1.19, 0.071, 0.078, 0.002, { fold: 0.08 }), A(1.1, 0.066, 0.073, 0.002, { fold: 0.14, cz: 0.004 }), A(1.0, 0.062, 0.067, 0.001, { fold: 0.06 }), A(0.88, 0.05, 0.055, 0, { fold: 0.1 }), A(0.84, 0.045, 0.05), A(0.842, 0.034, 0.038, 0, { tone: 0.5 })].map((r) => ({ ...r, slot: S.arm }))), n); // long sleeve
    m.tube(keep([A(0.855, 0.027, 0.031), A(0.83, 0.028, 0.038, 0, { fine: 1 }), A(0.79, 0.026, 0.046, 0, { cz: -0.002 }), A(0.75, 0.023, 0.043, 0, { cz: -0.004, tone: 0.95 }), A(0.715, 0.017, 0.03, 0, { cz: -0.002, tone: 0.9 })].map((r) => ({ ...r, slot: S.skin, sq: 2.6 }))), fine ? 8 : 4);
    if (fine) m.box(X - 0.012 * side, 0.797, -0.05, 0.02, 0.06, 0.022, S.skin, fore, 0.96, 1.2); // thumb
    const G = (y, x, z, cx = 0, cz = 0, more = {}) => ({ p: [L + cx * side, y, cz], x, z, slot: S.trousers, sq: 2.2, bones: y > 0.84 ? [leg, TILT, Math.min(0.6, (y - 0.84) * 6)] : [leg, shin, Math.min(1, Math.max(0, (0.52 - y) / 0.16))], ...more });
    m.tube(keep([G(0.93, 0.07, 0.085, -0.02), G(0.88, 0.1, 0.118, -0.013, 0.004), G(0.8, 0.104, 0.12, -0.004, 0.002, { fold: 0.08 }), G(0.7, 0.097, 0.11, 0.002, 0, { fine: 1 }), G(0.6, 0.09, 0.1, 0.003, 0, { fold: 0.08 }), G(0.52, 0.084, 0.093, 0.003, -0.002, { fold: 0.14, fine: 1 }), G(0.45, 0.084, 0.093, 0.003, -0.004, { tone: 1.1 }), G(0.38, 0.086, 0.096, 0.004, 0.004, { fine: 1, fold: 0.12 }), G(0.28, 0.087, 0.1, 0.005, 0.01), G(0.17, 0.086, 0.1, 0.006, 0.008, { fold: 0.14 }), G(0.1, 0.092, 0.107, 0.007, 0.004, { fold: 0.28 }), G(0.05, 0.093, 0.114, 0.007, 0, { tone: 0.8, fold: 0.25 })]), n + 1);
    const B = (z, x, h, y, tone = 1) => ({ p: [L + 0.005 * side, y, z], x, z: h, slot: S.boots, sq: 3, tone, bones: [shin, shin, 0] });
    m.tube(keep([B(0.095, 0.028, 0.03, 0.05), B(0.08, 0.042, 0.048, 0.052), { ...B(0.02, 0.047, 0.055, 0.056), fine: 1 }, B(-0.05, 0.05, 0.045, 0.046), { ...B(-0.12, 0.052, 0.035, 0.037), fine: 1 }, B(-0.165, 0.045, 0.028, 0.031), B(-0.19, 0.022, 0.018, 0.026)]), fine ? 8 : 5, { along: "z" });
    m.box(L + 0.005 * side, 0.011, -0.048, 0.1, 0.022, 0.285, S.boots, shin, 0.45); // sole
  }

  // Neck, head, face
  m.tube(keep([R(1.44, 0.062, 0.064, 0.012, { bones: [TORSO, HEAD, 0] }), R(1.49, 0.053, 0.056, 0.008, { bones: [TORSO, HEAD, 0.3] }), R(1.55, 0.05, 0.056, 0.006, { bones: [TORSO, HEAD, 1], tone: 0.82 }), R(1.6, 0.05, 0.056, 0.006, { bones: [HEAD, HEAD, 0], tone: 0.8 })].map((r) => ({ ...r, slot: S.skin }))), n, { cap: false });
  m.tube(keep(HEADS.map(([y, x, z, c], i) => R(y, x, z, c, { slot: S.skin, sq: 2.25, tone: i < 2 ? 0.86 : 1, bones: [HEAD, HEAD, 0], fine: i === 1 || i === 3 || i === 6 }))), N);
  const H = (x, y, z, w, h, d, slot, tone, taper) => m.box(x, y, z, w, h, d, slot, HEAD, tone, taper);
  H(0, 1.643, -0.117, 0.027, 0.048, 0.032, S.skin, 1.04, 0.5); // nose
  for (const k of [-1, 1]) {
    H(k * 0.033, 1.672, -0.0985, 0.03, 0.013, 0.008, S.skin, fine ? [1.7, 3.5, 7] : 0.2);
    if (fine) { H(k * 0.033, 1.672, -0.1, 0.013, 0.013, 0.009, S.skin, 0.06); H(k * 0.084, 1.66, 0.004, 0.014, 0.046, 0.03, S.skin, 0.92); }
    H(k * 0.034, 1.69, -0.1, 0.04, 0.01, 0.014, S.hair, 0.8);
  }
  if (fine) { H(0, 1.606, -0.1035, 0.042, 0.007, 0.01, S.skin, [0.5, 0.35, 0.33]); H(0, 1.597, -0.102, 0.034, 0.008, 0.01, S.skin, [0.95, 0.78, 0.76]); }
  // Hair follows the skull, lower at the back and sides than at the front
  const hair = (slot, back, side, grow, bones) => {
    const K = fine ? 4 : 2, first = m.idx.length, start = m.pos.length / 3, cols = N;
    for (let j = 0; j <= K; j++) for (let i = 0; i < cols; i++) {
      const t = i / cols * TAU, s = Math.sin(t), front = Math.max(0, -s), low = s > 0 ? side + (back - side) * s : side + (1.742 - side) * Math.min(1, front * 1.9), y = low + (1.822 - low) * (j / K) ** 0.85;
      const [x, z, cz] = skull(Math.min(1.8, Math.max(1.6, y))), g = 1 + (j === 0 ? 0.01 : grow) + (y > 1.79 ? 0.05 : 0), shrink = y > 1.806 ? 0.55 : 1, k = 0.82 + 0.3 * ((i * 7 + j * 3) % 5) / 5;
      m.vert([Math.cos(t) * x * g * shrink, y + 0.008, cz + s * z * g * shrink + (y < 1.6 ? 0.012 : 0)], [k, k, k], [...bones(y), slot]);
      if (j && i < cols) { const a = start + (j - 1) * cols + i, b = start + (j - 1) * cols + (i + 1) % cols, d = a + cols, e = b + cols; m.idx.push(a, d, b, b, d, e); }
    }
    const top = m.vert([0, 1.829, 0.004], [1, 1, 1], [HEAD, HEAD, 0, slot]), at = start + K * cols; for (let i = 0; i < cols; i++) m.idx.push(top, at + (i + 1) % cols, at + i); m.outward(first);
  };
  hair(S.hair, 1.6, 1.655, 0.085, () => [HEAD, HEAD, 0]); hair(S.long, 1.36, 1.5, 0.16, (y) => [HEAD, TORSO, y < 1.5 ? 0.5 : 0]);
  H(0, 1.622, -0.108, 0.062, 0.014, 0.018, S.beard, 1, 0.8); if (fine) { H(-0.03, 1.611, -0.102, 0.012, 0.026, 0.014, S.beard, 0.9); H(0.03, 1.611, -0.102, 0.012, 0.026, 0.014, S.beard, 0.9); }
  const J = (y, x, z, more = {}) => ({ p: [0, y, 0.005], x, z, bones: [HEAD, HEAD, 0], slot: S.hat, ...more }), curl = (t) => 0.045 * Math.cos(t) ** 2 - 0.012 * Math.sin(t) ** 2;
  m.tube(keep([J(1.742, 0.1, 0.12, { tone: 0.55 }), J(1.736, 0.21, 0.235, { dip: curl, tone: 0.7 }), J(1.75, 0.212, 0.238, { dip: curl }), J(1.758, 0.1, 0.125, { tone: 0.5 }), J(1.785, 0.099, 0.124, { tone: 0.5 }), J(1.79, 0.1, 0.125, { fine: 1 }), J(1.87, 0.086, 0.112), J(1.905, 0.062, 0.09, { dip: (t) => 0.012 * Math.cos(t) ** 2 }), J(1.89, 0.02, 0.06, { tone: 0.8 })]), N + (fine ? 2 : 0));
  m.tube(keep([J(1.69, 0.095, 0.117), J(1.74, 0.1, 0.123), J(1.79, 0.092, 0.113), J(1.83, 0.062, 0.076), J(1.845, 0.02, 0.026)].map((r) => ({ ...r, slot: S.cap, dip: r.p[1] < 1.7 ? (t) => Math.sin(t) < -0.3 ? 0.035 : -0.03 : null }))), N); H(0, 1.732, -0.135, 0.13, 0.014, 0.07, S.cap, 0.7);

  // Guns point down the forearm, grip towards the back of it
  for (const [x, bone, slot] of [[0.235, 6, S.gunR], [-0.235, 5, S.gunL]]) pistol(m, x, bone, slot, fine);
  shotgun(m);

  // The skirt's hem follows whichever leg is on that side
  for (let i = 0; i < m.rig.length; i += 4) if (m.rig[i + 3] === S.skirt) { const x = m.pos[i / 4 * 3], y = m.pos[i / 4 * 3 + 1]; m.rig[i + 1] = x < 0 ? 7 : 8; m.rig[i + 2] = Math.min(0.8, Math.max(0, (0.9 - y) * 2.2)) * Math.min(1, Math.abs(x) * 9 + 0.3); }
  return m.geometry();
}
