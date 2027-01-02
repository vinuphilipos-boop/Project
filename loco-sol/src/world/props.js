import { spot } from "./merger.js";

// What the scenery looks like. Each maker gets the thing's place and two collectors: m for solid shapes, l for flat painted pieces.
const TAU = Math.PI * 2, WOOD = "#6b4a30", DARK = "#3b3230", STEEL = "#8d8880";

/** A plant of crossed upright pieces. */
function tuft(l, x, y, z, w, h, tile, color, n = 2, turn = spot(x, z) * 3) {
  for (let i = 0; i < n; i++) { const t = turn + i * Math.PI / n, a = Math.cos(t) * w / 2, b = Math.sin(t) * w / 2; l.quad([[x - a, y, z - b], [x + a, y, z + b], [x + a, y + h, z + b], [x - a, y + h, z - b]], tile, color, { normal: [0.2, 0.95, 0.2], sway: [0, 0, 0.08, 0.08], shade: [0.55, 0.55, 1, 1] }); }
}
/** A cloud of leaves. */
function crown(l, x, y, z, r, tall, color, n) {
  for (let i = 0; i < n; i++) {
    const up = 1 - 1.75 * (i + 0.5) / n, t = i * 2.4 + spot(x, z) * 6, s = Math.sqrt(Math.max(0, 1 - up * up)), d = [Math.cos(t) * s, up, Math.sin(t) * s], k = 0.5, c = [x + d[0] * r * k, y + up * tall * k, z + d[2] * r * k], size = r * (0.74 + 0.2 * spot(i, x, z));
    const yaw = t + 0.9 * (spot(i, z) - 0.5), lean = 0.35 + 0.5 * up, a = [-Math.sin(yaw), 0, Math.cos(yaw)], b = [-Math.cos(yaw) * Math.sin(lean), Math.cos(lean), -Math.sin(yaw) * Math.sin(lean)];
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [0, 1, 2].map((j) => c[j] + a[j] * p * size + b[j] * q * size * tall / r)), N = P.map((p) => { const v = [(p[0] - x) / r, (p[1] - y) / tall + 0.35, (p[2] - z) / r], o = Math.hypot(...v); return v.map((e) => e / o); });
    l.quad(P, i % 2 ? "leaves" : "leaves2", color, { normal: N, sway: P.map(() => 0.07), shade: P.map((p) => 0.62 + 0.42 * Math.min(1, Math.max(0, (p[1] - y) / tall + 0.6))) });
  }
}

export const MAKERS = {
  tree(o, m, l) {
    const { x, z, h } = o, k = spot(x, z), a = k * TAU, bend = 0.25, top = [x + Math.cos(a) * bend, h * 0.56, z + Math.sin(a) * bend];
    m.tube([[x, 0, z, 0.3], [x + 0.03, 0.4, z, 0.2], [x - Math.cos(a) * 0.1, h * 0.3, z, 0.17], [...top, 0.12]], 6, WOOD, false);
    for (const s of [1, 2.4, 4.3]) m.tube([[x - Math.cos(a) * 0.08, h * 0.32, z, 0.1], [x + Math.cos(a + s) * 1.1, h * 0.66, z + Math.sin(a + s) * 1.1, 0.04]], 4, WOOD, false);
    crown(l, top[0], h * 0.76, top[2], 1.75, h * 0.3, ["#7f9a45", "#90a04a", "#6d8d42"][Math.floor(k * 3)], 13);
  },
  pine(o, m, l) {
    const { x, z, h } = o, k = spot(x, z), color = ["#4c7a50", "#5a8450", "#44704e"][Math.floor(k * 3)], n = 6;
    m.tube([[x, 0, z, 0.27], [x, h * 0.5, z, 0.16], [x, h * 0.97, z, 0.03]], 5, "#5b4030", false);
    for (const [y, r, tall] of [[0.16, 1.95, 0.34], [0.36, 1.55, 0.3], [0.56, 1.12, 0.26], [0.74, 0.7, 0.27]]) for (let i = 0; i < n; i++) {
      const t = (i + y * 9 + k) / n * TAU, w = Math.tan(Math.PI / n) * r * 1.35, a = [Math.cos(t), Math.sin(t)], y0 = h * y, y1 = h * (y + tall), q = [x + a[0] * r, z + a[1] * r];
      l.quad([[q[0] - a[1] * w, y0, q[1] + a[0] * w], [q[0] + a[1] * w, y0, q[1] - a[0] * w], [x + a[1] * w * 0.3, y1, z - a[0] * w * 0.3], [x - a[1] * w * 0.3, y1, z + a[0] * w * 0.3]], "pine", color, { normal: [a[0] * 0.75, 0.66, a[1] * 0.75], sway: [0.06, 0.06, 0.02, 0.02], shade: [1.05, 1.05, 0.5, 0.5] });
    }
  },
  palm(o, m, l) {
    const { x, z, h } = o, k = spot(x, z), lean = k * TAU, tx = x + Math.cos(lean) * 0.35, tz = z + Math.sin(lean) * 0.35, n = 14;
    m.tube([[x, 0, z, 0.3], [x, 0.5, z, 0.2], [x + Math.cos(lean) * 0.1, h * 0.55, z + Math.sin(lean) * 0.1, 0.16], [tx, h + 0.05, tz, 0.14]], 7, "#a07c54", false); m.tube([[tx, h - 0.35, tz, 0.15], [tx, h - 0.05, tz, 0.27], [tx, h + 0.15, tz, 0.1]], 6, "#7a5b3a");
    for (let i = 0; i < n; i++) {
      const t = (i + k) / n * TAU, rise = i % 3 === 0 ? 0.95 : i % 3 === 1 ? 0.45 : 0.1, a = Math.cos(t), b = Math.sin(t), w = 0.62, pts = [[0.05, 0.05], [1.05, 0.1 + rise * 0.66], [2.1, rise * 0.55 - 0.15], [2.85, rise * 0.05 - 1.05]];
      for (let s = 0; s < 3; s++) { const [r0, y0] = pts[s], [r1, y1] = pts[s + 1]; l.strip("frond", s / 3, (s + 1) / 3, [[tx + a * r0 + b * w, h + y0, tz + b * r0 - a * w], [tx + a * r1 + b * w, h + y1, tz + b * r1 - a * w], [tx + a * r1 - b * w, h + y1, tz + b * r1 + a * w], [tx + a * r0 - b * w, h + y0, tz + b * r0 + a * w]], rise < 0.2 ? "#978a4b" : "#6d8a47", [a * 0.35, 0.93, b * 0.35], [s * 0.05, s * 0.05 + 0.05, s * 0.05 + 0.05, s * 0.05]); }
    }
  },
  cactus(o, m, l) {
    const { x, z, h } = o, k = spot(x, z) * 0.8 - 0.4, a = [Math.cos(k), Math.sin(k)], color = ["#6a8a4c", "#5f8049"][Math.floor(spot(z, x) * 2)];
    const bar = (p) => m.tube(p, 6, color, false); bar([[x, 0, z, 0.24], [x, h * 0.4, z, 0.3], [x, h - 0.2, z, 0.26], [x, h, z, 0.03]]);
    for (const [s, y, up, r] of [[1, 0.4, 0.38, 0.17], [-1, 0.55, 0.28, 0.15]]) { const p = (d, e, q) => [x + a[0] * s * d, h * y + e, z + a[1] * s * d, q]; bar([p(0.2, 0, r), p(0.66, 0.06, r), p(0.75, h * up, r * 0.95), p(0.75, h * up + 0.12, 0.03)]); }
    tuft(l, x + 0.5, 0, z + 0.4, 0.9, 0.5, "grass", "#c0a45e");
  },
  lamp({ x, z, y }, m) { // the glass and its light hang at 4.2 m
    m.tube([[x, y, z, 0.2], [x, y + 0.45, z, 0.09], [x, y + 4.1, z, 0.055], [x, y + 4.2, z, 0.2]], 5, DARK, false); m.box({ x, z, y: y + 2.9, w: 0.2, d: 0.2, h: 0.08, color: DARK });
    m.tube([[x, y + 4.69, z, 0.36], [x, y + 4.95, z, 0.12], [x, y + 5.08, z, 0.03]], 5, DARK, false);
  },
  pole({ x, z, turn }, m) { const a = turn ? [0, 1] : [1, 0]; m.tube([[x, 0, z, 0.17], [x, 8.3, z, 0.11]], 5, "#6d5440", false); for (const [y, w] of [[7.9, 1.15], [7.2, 0.85]]) { m.tube([[x - a[0] * w, y, z - a[1] * w, 0.06], [x + a[0] * w, y, z + a[1] * w, 0.06]], 4, "#5d4634", false); for (const k of [-0.9, 0.9]) m.tube([[x + a[0] * w * k, y + 0.05, z + a[1] * w * k, 0.045], [x + a[0] * w * k, y + 0.24, z + a[1] * w * k, 0.02]], 4, "#9fb3ac", false); } m.tube([[x + a[1] * 0.3, 6, z + a[0] * 0.3, 0.2], [x + a[1] * 0.3, 6.7, z + a[0] * 0.3, 0.2]], 7, STEEL); },
  billboard({ x, z, turn, tile }, m, l) { // faces both ways
    const n = turn ? [0, 1] : [1, 0], a = turn ? [1, 0] : [0, 1], at = (s, y, o = 0) => [x + a[0] * s + n[0] * o, y, z + a[1] * s + n[1] * o];
    for (const s of [-2.6, 2.6]) m.tube([[...at(s, 0), 0.16], [...at(s, 6.2), 0.13]], 6, WOOD); for (const y of [2.9, 6.25]) m.tube([[...at(-4, y), 0.08], [...at(4, y), 0.08]], 4, WOOD);
    m.box({ x, z, y: 2.95, h: 3.3, w: turn ? 7.6 : 0.16, d: turn ? 0.16 : 7.6, color: "#a88a62" }); for (const s of [1, -1]) l.wall(x + n[0] * 0.13 * s, 3, z + n[1] * 0.13 * s, n[0] * s, n[1] * s, 7.4, 3.2, tile, "#ffffff", true);
    for (const s of [-2.6, 2.6]) m.tube([[...at(s, 2.8), 0.07], [...at(s, 0, 1.5), 0.07]], 4, WOOD, false);
  },
  tank({ x, y, z }, m) { m.tube([[x, y, z, 0.5], [x, y + 0.95, z, 0.52], [x, y + 1.15, z, 0.3], [x, y + 1.22, z, 0.03]], 8, "#262425", false);  },
  silo({ x, z, r, h }, m) { m.tube([[x, 0, z, r], [x, h, z, r], [x, h + 1.3, z, r * 0.5], [x, h + 1.5, z, 0.2]], 14, "#cfc9bb"); for (let y = 1.5; y < h; y += 1.5) m.tube([[x, y - 0.05, z, r], [x, y, z, r + 0.06], [x, y + 0.05, z, r]], 14, "#a8a294", false); },
  /** A wind pump: lattice tower, wheel and tail. */
  pump({ x, z, h, r = 2.4 }, m, l) {
    const w = (y) => 1.05 * (1 - y / h) + 0.16; for (const a of [-1, 1]) for (const b of [-1, 1]) m.tube([[x + a * w(0), 0, z + b * w(0), 0.07], [x + a * w(h), h, z + b * w(h), 0.05]], 4, STEEL, false);
    for (let y = 0.2; y < h - 1; y += 1.9) { const p = w(y), q = w(y + 1.9); for (const s of [-1, 1]) { m.tube([[x - p, y, z + s * p, 0.03], [x + q, y + 1.9, z + s * q, 0.03]], 3, STEEL, false); m.tube([[x + s * p, y, z + p, 0.03], [x + s * q, y + 1.9, z - q, 0.03]], 3, STEEL, false); } }
    m.tube([[x, h + 0.1, z - 0.4, 0.14], [x, h + 0.1, z + 0.75, 0.12]], 6, DARK); for (const s of [1, -1]) l.wall(x, h + 0.1 - r, z + 0.8 + s * 0.01, 0, s, 2 * r, 2 * r, "wheel"); m.tube([[x, h + 0.1, z - 0.4, 0.04], [x, h + 0.1, z - 2.2, 0.04]], 3, STEEL, false); m.box({ x, z: z - 2.5, y: h - 0.35, w: 0.06, d: 1.1, h: 0.9, color: "#a8392a" });
  },
  tanker({ x, z }, m, l) { // nose towards -x
    const wheel = (a, b) => m.tube([[a, 0.5, b - 0.2, 0.5], [a, 0.5, b + 0.2, 0.5]], 11, "#221f1e"), hub = (a, b, s) => m.tube([[a, 0.5, b, 0.27], [a, 0.5, b + s * 0.05, 0.2]], 8, "#b9b2a2"); // along z
    for (const a of [-4.7, -2.3, -1.2, 3.5, 4.7]) for (const s of [-1, 1]) { wheel(x + a, z + s * 1.02); hub(x + a, z + s * 1.22, s); }
    m.box({ x: x + 0.6, z, y: 0.75, w: 10.6, d: 1.1, h: 0.28, color: DARK }); m.tube([[x - 2.55, 2.1, z, 0.7], [x - 2.4, 2.1, z, 1.1], [x + 5.6, 2.1, z, 1.1], [x + 5.75, 2.1, z, 0.7]], 14, "#cdbf9f"); for (const a of [-1.9, 0.5, 2.9, 5.2]) m.tube([[x + a - 0.05, 2.1, z, 1.1], [x + a, 2.1, z, 1.15], [x + a + 0.05, 2.1, z, 1.1]], 14, "#a8392a", false);
    for (const a of [-0.6, 1.8, 4.1]) m.tube([[x + a, 3.1, z, 0.3], [x + a, 3.3, z, 0.27]], 8, STEEL); for (const s of [-1, 1]) { l.wall(x + 1.7, 1.78, z + s * 1.17, 0, s, 3.4, 0.64, "gas"); m.box({ x: x + 1, z: z + s * 1.05, y: 0.95, w: 3, d: 0.12, h: 0.35, color: STEEL }); }
    m.box({ x: x - 4.55, z, y: 0.6, w: 1.9, d: 2.3, h: 1.1, color: "#a8392a" }); m.box({ x: x - 4.35, z, y: 1.7, w: 1.5, d: 2.2, h: 1.1, color: "#a8392a" }); m.box({ x: x - 4.35, z, y: 2.8, w: 1.35, d: 2, h: 0.12, color: "#efe4cb" });
    m.box({ x: x - 5.115, z, y: 1.82, w: 0.03, d: 1.9, h: 0.72, color: "#4b6268" }); for (const s of [-1, 1]) { m.box({ x: x - 4.4, z: z + s * 1.11, y: 1.82, w: 0.9, d: 0.03, h: 0.66, color: "#4b6268" }); m.tube([[x - 3.45, 0.8, z + s * 0.95, 0.08], [x - 3.45, 3.7, z + s * 0.95, 0.08]], 6, "#c9c4b8"); m.tube([[x - 5.56, 1.05, z + s * 0.85, 0.16], [x - 5.5, 1.05, z + s * 0.85, 0.16]], 8, "#fff3cf"); }
    m.box({ x: x - 5.53, z, y: 0.85, w: 0.05, d: 1.2, h: 0.75, color: "#57524c" }); m.box({ x: x - 5.62, z, y: 0.5, w: 0.2, d: 2.4, h: 0.28, color: "#c9c4b8" });
  },
  plane({ x, z }, m) { // tail towards +z
    m.tube([[x, 1.45, z - 4.75, 0.2], [x, 1.45, z - 4.5, 0.5], [x, 1.45, z - 3.2, 0.72], [x, 1.55, z - 0.5, 0.74], [x, 1.6, z + 2, 0.45], [x, 1.75, z + 4.4, 0.16]], 10, "#f0e6d2"); m.tube([[x, 1.45, z - 5, 0.05], [x, 1.45, z - 4.7, 0.2]], 7, "#c8331f"); m.tube([[x, 1.45, z - 2.3, 0.73], [x, 1.45, z - 2, 0.75], [x, 1.5, z - 1.7, 0.74]], 10, "#c8331f", false);
    m.tube([[x, 1.95, z - 1.9, 0.3], [x, 2.15, z - 1.3, 0.42], [x, 2.1, z - 0.2, 0.36]], 8, "#3f5a63"); for (const s of [-1, 1]) m.tube([[x + s * 0.6, 1.3, z - 1.6, 0.04], [x + s * 3.6, 2.2, z - 1, 0.04]], 4, STEEL, false);
  },
  fountain({ x, z }, m) { m.tube([[x, 0, z, 3.25], [x, 0.55, z, 3.2], [x, 0.62, z, 3.28]], 18, "#e3d6bc", false); m.tube([[x, 0.62, z, 3.28], [x, 0.62, z, 2.75], [x, 0.4, z, 2.7]], 18, "#d5c6a8", false); m.tube([[x, 0.35, z, 2.75], [x, 0.5, z, 2.74]], 18, "#4f9aa0"); m.tube([[x, 0.4, z, 0.5], [x, 0.8, z, 0.28], [x, 1.5, z, 0.25], [x, 1.62, z, 1.1], [x, 1.78, z, 1.2], [x, 1.8, z, 0.3], [x, 2.2, z, 0.16], [x, 2.35, z, 0.24], [x, 2.5, z, 0.05]], 14, "#e3d6bc", false); },
  /** Striped cloth over a stall, with a fringe. */
  canopy({ x, z, w, d, y, color }, m, l) {
    const a = w / 2 + 0.06, b = d / 2 + 0.06; l.quad([[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], "stripes", color);
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) l.wall(x + nx * a, y - 0.42, z + nz * b, nx, nz, 2 * (nx ? b : a), 0.42, "valance", color);
  },
  /** A sloping shade over a door or a shop window on a wall that faces nx, nz. */
  awning({ x, y, z, nx, nz, w, color, out = 1.2 }, m, l) {
    const a = nz * w / 2, b = -nx * w / 2, ox = nx * out, oz = nz * out; l.quad([[x + ox - a, y - 0.5, z + oz - b], [x + ox + a, y - 0.5, z + oz + b], [x + a, y, z + b], [x - a, y, z - b]], "stripes", color);
    l.wall(x + ox, y - 0.78, z + oz, nx, nz, w, 0.28, "valance", color); for (const s of [-1, 1]) m.tube([[x + s * a, y - 0.65, z + s * b, 0.025], [x + ox + s * a, y - 0.5, z + oz + s * b, 0.025]], 3, DARK, false);
  },
  /** Paper flags on a sagging line. */
  flags({ from, to }, m, l) { const n = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 3.2), at = (k) => [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * k - (i === 1 ? 3.2 * k * (1 - k) : 0)); for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), low = (p) => [p[0], p[1] - 0.72, p[2]]; l.quad([low(a), low(b), b, a], "flags", "#ffffff", { normal: [0.3, 0.9, 0.3], sway: [0.14, 0.14, 0, 0] }); } },
  sign({ x, y, z, nx, nz, w, h, tile }, m, l) { l.wall(x, y, z, nx, nz, w, h, tile, "#ffffff", true); },
  card({ x, y, z, nx, nz, w, h, tile, color }, m, l) { l.wall(x, y, z, nx, nz, w, h, tile, color); },
  crop({ x, z, w, h, color }, m, l) { for (const s of [-0.28, 0.28]) for (let k = -w / 2; k < w / 2 - 0.5; k += 4) { const a = x + k, b = Math.min(x + w / 2, a + 4); l.quad([[a, 0, z + s], [b, 0, z + s], [b, h, z + s * 1.7], [a, h, z + s * 1.7]], "crop", color, { normal: [0, 0.95, s], sway: [0, 0, 0.1, 0.1], shade: [0.5, 0.5, 1, 1] }); } },
  tuft({ x, z, w, h, tile, color, y = 0 }, m, l) { tuft(l, x, y, z, w, h, tile, color); },
};
