import { TOWN } from "./town.js";

// Streets on a grid, a highway loop around the town, and country roads beyond it. Traffic keeps right.
export const LINES = [-94, -46, 46, 94];
export const RING = 150;
export const OUTER = 230; // the country road. It stops short of the lake, in the south-west
export const ROAD = 10;
const LANE = 2.5, EDGE = 7;
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const junctions = [];
const on = (x, z) => junctions.find((j) => j.x === x && j.z === z);
const join = (x, z) => on(x, z) || junctions[junctions.push({ x, z, owner: null, since: 0 }) - 1];
/** Every stretch of road: a and b are junctions. */
export const streets = [];
const link = (x0, z0, x1, z1, fast = false) => streets.push({ a: join(x0, z0), b: join(x1, z1), fast });
for (const l of LINES) for (let i = 0; i < 3; i++) { link(LINES[i], l, LINES[i + 1], l); link(l, LINES[i], l, LINES[i + 1]); }
const stops = [-RING, ...LINES, RING];
for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { link(stops[i], s * RING, stops[i + 1], s * RING, true); link(s * RING, stops[i], s * RING, stops[i + 1], true); }
for (const s of [-1, 1]) for (const k of LINES) { link(s * 94, k, s * RING, k); link(k, s * 94, k, s * RING); }
const country = [[-OUTER, 46], [-OUTER, -46], [-OUTER, -OUTER], [-46, -OUTER], [46, -OUTER], [OUTER, -OUTER], [OUTER, -46], [OUTER, 46], [OUTER, OUTER], [46, OUTER]];
country.slice(1).forEach(([x, z], i) => link(...country[i], x, z));
for (const k of [-46, 46]) { link(-RING, k, -OUTER, k); link(RING, k, OUTER, k); link(k, -RING, k, -OUTER); }
link(46, RING, 46, OUTER);

/** One lane from a junction to the next: where it starts, where cars wait, and who's ahead. */
function lane(a, b, fast) {
  const d = DIR.findIndex(([x, z]) => x === Math.sign(b.x - a.x) && z === Math.sign(b.z - a.z)), [dx, dz] = DIR[d];
  const sx = -dz * LANE, sz = dx * LANE; // right-hand side
  return { d, a, b, fast, length: Math.hypot(b.x - a.x, b.z - a.z), yaw: Math.atan2(-dx, -dz), from: { x: a.x + dx * EDGE + sx, z: a.z + dz * EDGE + sz }, to: { x: b.x - dx * EDGE + sx, z: b.z - dz * EDGE + sz } };
}
export const lanes = streets.flatMap(({ a, b, fast }) => [lane(a, b, fast), lane(b, a, fast)]);
/** Where a lane can lead. No U-turns. */
for (const l of lanes) l.next = lanes.filter((m) => m.a === l.b && m.b !== l.a);
export const exits = (l) => l.next;

const along = (l, t) => ({ x: l.from.x + (l.to.x - l.from.x) * t, z: l.from.z + (l.to.z - l.from.z) * t });
export function nearestRoad(p) {
  let best = null, near = Infinity;
  for (const l of lanes) {
    const dx = l.to.x - l.from.x, dz = l.to.z - l.from.z, len = dx * dx + dz * dz;
    const t = Math.min(0.9, Math.max(0.1, ((p.x - l.from.x) * dx + (p.z - l.from.z) * dz) / len)), q = along(l, t), d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < near) { near = d; best = { ...q, yaw: l.yaw, lane: l }; }
  }
  return best;
}

/** The shortest way by road, as points down the middle of the street. Ends at the road nearest to the goal. */
export function route(from, to) {
  const spot = (p) => { // nearest point on any street's centre line
    let best = null, near = Infinity;
    for (const s of streets) {
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, t = Math.min(1, Math.max(0, ((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / (dx * dx + dz * dz))), x = s.a.x + dx * t, z = s.a.z + dz * t, d = Math.hypot(x - p.x, z - p.z);
      if (d < near) { near = d; best = { x, z, s }; }
    }
    return best;
  };
  const a = spot(from), b = spot(to), gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  if (a.s === b.s) return [a, b].map(({ x, z }) => ({ x, z }));
  const cost = new Map([[a.s.a, gap(a, a.s.a)], [a.s.b, gap(a, a.s.b)]]), back = new Map(), done = new Set();
  for (;;) {
    let j = null;
    for (const [k, c] of cost) if (!done.has(k) && (!j || c < cost.get(j))) j = k;
    if (!j) break;
    done.add(j);
    for (const s of streets) { const k = s.a === j ? s.b : s.b === j ? s.a : null; if (!k) continue; const c = cost.get(j) + gap(s.a, s.b); if (c < (cost.get(k) ?? Infinity)) { cost.set(k, c); back.set(k, j); } }
  }
  const end = cost.get(b.s.a) + gap(b, b.s.a) < cost.get(b.s.b) + gap(b, b.s.b) ? b.s.a : b.s.b, mid = [];
  for (let j = end; j; j = back.get(j)) mid.unshift({ x: j.x, z: j.z });
  return [{ x: a.x, z: a.z }, ...mid, { x: b.x, z: b.z }];
}

/** Kerbside parking, clear of the lanes, the pavement and anyone's front door. None on the highway or beyond it. */
export const parking = [];
for (const l of lanes) {
  if (l.fast || Math.max(Math.abs(l.a.x), Math.abs(l.a.z), Math.abs(l.b.x), Math.abs(l.b.z)) > RING) continue;
  const long = l.length > 64, nx = Math.cos(l.yaw), nz = -Math.sin(l.yaw);
  for (const t of long ? [0.15, 0.38, 0.62, 0.85] : [0.3, 0.7]) {
    const p = along(l, t), at = { x: p.x + nx * 3.7, z: p.z + nz * 3.7, yaw: l.yaw };
    if (!TOWN.places.some((q) => q.door && Math.hypot(q.door.x - at.x, q.door.z - at.z) < 8)) parking.push(at);
  }
}

/** A closed walk through a list of points. */
function loop(points, o = {}) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), length = legs.reduce((n, s) => n + s.l, 0);
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  /** gap: how far a point is from the area the walk goes round. */
  return { length, ...o, gap: (p) => Math.hypot(Math.max(0, x0 - p.x, p.x - x1), Math.max(0, z0 - p.z, p.z - z1)), at(s, out) {
    s = ((s % length) + length) % length;
    for (const g of legs) { if (s <= g.l) { const k = s / (g.l || 1); out.x = g.p[0] + (g.q[0] - g.p[0]) * k; out.z = g.p[1] + (g.q[1] - g.p[1]) * k; return out; } s -= g.l; }
    out.x = points[0][0]; out.z = points[0][1]; return out;
  } };
}
/** Built-up blocks, kerb to kerb: x0, z0, x1, z1. */
export const blocks = [];
for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) blocks.push([stops[i], stops[j], stops[i + 1], stops[j + 1]]);
/** Pavement around each block, and the hillside footpaths. */
export const pavements = [
  ...blocks.map(([x0, z0, x1, z1]) => loop([[x0 + 8.6, z0 + 8.6], [x1 - 8.6, z0 + 8.6], [x1 - 8.6, z1 - 8.6], [x0 + 8.6, z1 - 8.6]])),
  ...TOWN.trails.map((p) => loop(p)),
  ...TOWN.paths.map((p) => loop(p, { hilly: true })),
];

// Street lamps: two corners of every junction, and half-way along
const post = (x, z) => TOWN.lamps.push({ x, y: 4.2, z, floor: 0, post: true });
for (const j of junctions) { post(j.x + 7.5, j.z + 7.5); post(j.x - 7.5, j.z - 7.5); }
for (const s of streets) { if (Math.max(Math.abs(s.a.x), Math.abs(s.a.z), Math.abs(s.b.x), Math.abs(s.b.z)) > RING) continue; const x = (s.a.x + s.b.x) / 2, z = (s.a.z + s.b.z) / 2; if (s.a.z === s.b.z) post(x, z + 7.5); else post(x + 7.5, z); }
