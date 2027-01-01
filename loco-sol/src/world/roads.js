// A simple street grid for stage 2: four roads each way. Traffic keeps right.
export const LINES = [-94, -46, 46, 94];
export const ROAD = 10;
const LANE = 2.5, EDGE = 7;
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const junctions = [];
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) junctions.push({ i, j, x: LINES[i], z: LINES[j], owner: null, since: 0 });
const at = (i, j) => (i < 0 || j < 0 || i > 3 || j > 3 ? null : junctions[i * 4 + j]);

/** One lane from a junction to the next: where it starts, where cars wait, and who's ahead. */
function lane(a, d) {
  const [dx, dz] = DIR[d], b = at(a.i + dx, a.j + dz);
  if (!b) return null;
  const sx = -dz * LANE, sz = dx * LANE; // right-hand side
  return { d, a, b, yaw: Math.atan2(-dx, -dz), from: { x: a.x + dx * EDGE + sx, z: a.z + dz * EDGE + sz }, to: { x: b.x - dx * EDGE + sx, z: b.z - dz * EDGE + sz } };
}
export const lanes = junctions.flatMap((a) => [0, 1, 2, 3].map((d) => lane(a, d)).filter(Boolean));
/** Where a lane can lead. No U-turns. */
export const exits = (l) => lanes.filter((m) => m.a === l.b && m.d !== (l.d + 2) % 4);

export function nearestRoad(p) {
  let best = null, near = Infinity;
  for (const l of lanes) {
    const dx = l.to.x - l.from.x, dz = l.to.z - l.from.z, len = dx * dx + dz * dz;
    const t = Math.min(0.9, Math.max(0.1, ((p.x - l.from.x) * dx + (p.z - l.from.z) * dz) / len));
    const x = l.from.x + dx * t, z = l.from.z + dz * t, d = Math.hypot(x - p.x, z - p.z);
    if (d < near) { near = d; best = { x, z, yaw: l.yaw, lane: l }; }
  }
  return best;
}

/** Kerbside parking, clear of the lanes and the pavement. */
export const parking = [];
for (const l of lanes) {
  const long = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z) > 50;
  const nx = -Math.cos(l.yaw) * -1, nz = -Math.sin(l.yaw);
  for (const t of long ? [0.15, 0.38, 0.62, 0.85] : [0.3, 0.7])
    parking.push({ x: l.from.x + (l.to.x - l.from.x) * t + nx * 3.7, z: l.from.z + (l.to.z - l.from.z) * t + nz * 3.7, yaw: l.yaw });
}

/** Pavement around each block: a rectangle people walk round. */
export const pavements = [];
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  const x0 = LINES[i] + 8.6, x1 = LINES[i + 1] - 8.6, z0 = LINES[j] + 8.6, z1 = LINES[j + 1] - 8.6;
  const w = x1 - x0, d = z1 - z0;
  pavements.push({ length: 2 * (w + d), at(s, out) {
    s = ((s % this.length) + this.length) % this.length;
    if (s < w) { out.x = x0 + s; out.z = z0; } else if ((s -= w) < d) { out.x = x1; out.z = z0 + s; }
    else if ((s -= d) < w) { out.x = x1 - s; out.z = z1; } else { out.x = x0; out.z = z1 - (s - w); }
    return out;
  } });
}
