import { ARENA, SIZE } from "../world/arena.js";

const N = SIZE * 2; // one cell per metre
const blocked = new Uint8Array(N * N);
for (const b of ARENA.boxes) {
  if (b.y > 2) continue; // can walk underneath
  const r = 0.45;
  for (let z = Math.max(0, Math.floor(b.z - b.d / 2 - r + SIZE)); z <= Math.min(N - 1, Math.floor(b.z + b.d / 2 + r + SIZE)); z++)
    for (let x = Math.max(0, Math.floor(b.x - b.w / 2 - r + SIZE)); x <= Math.min(N - 1, Math.floor(b.x + b.w / 2 + r + SIZE)); x++) {
      const cx = x + 0.5 - SIZE, cz = z + 0.5 - SIZE;
      if (Math.abs(cx - b.x) < b.w / 2 + r && Math.abs(cz - b.z) < b.d / 2 + r) blocked[z * N + x] = 1;
    }
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ok = (x, z) => x >= 0 && z >= 0 && x < N && z < N && !blocked[z * N + x];
const world = (i) => ({ x: (i % N) + 0.5 - SIZE, z: Math.floor(i / N) + 0.5 - SIZE });

/** Nearest walkable cell to a point, searching outwards. */
function cell(p) {
  const x = Math.floor(p.x + SIZE), z = Math.floor(p.z + SIZE);
  for (let r = 0; r < 14; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dz)) === r && ok(x + dx, z + dz)) return (z + dz) * N + x + dx;
  return -1;
}
export const freeSpot = (p) => { const i = cell(p); return i < 0 ? null : world(i); };
export const walkable = (p) => ok(Math.floor(p.x + SIZE), Math.floor(p.z + SIZE));

function straight(a, b) {
  const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.4);
  for (let i = 1; i <= n; i++) if (!walkable({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n })) return false;
  return true;
}

// Directed search (A*). Cells carry a stamp, so nothing needs clearing between searches.
const from = new Int32Array(N * N), cost = new Float32Array(N * N), stamp = new Uint32Array(N * N), closed = new Uint32Array(N * N);
const heapI = [], heapF = [];
let run = 0;
function push(i, f) {
  let k = heapI.length;
  while (k > 0) { const p = (k - 1) >> 1; if (heapF[p] <= f) break; heapI[k] = heapI[p]; heapF[k] = heapF[p]; k = p; }
  heapI[k] = i; heapF[k] = f;
}
function pop() {
  const top = heapI[0], i = heapI.pop(), f = heapF.pop(), n = heapI.length;
  if (n) {
    let k = 0;
    for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapI[k] = heapI[c]; heapF[k] = heapF[c]; k = c; }
    heapI[k] = i; heapF[k] = f;
  }
  return top;
}
/** A good street route as a few straight legs, or null. */
export function findPath(a, b) {
  const start = cell(a), goal = cell(b);
  if (start < 0 || goal < 0) return null;
  run++; heapI.length = heapF.length = 0;
  // Searched backwards from the goal, so the links read forwards
  const sx = start % N, sz = (start - sx) / N;
  const guess = (x, z) => { const dx = Math.abs(x - sx), dz = Math.abs(z - sz); return (dx + dz - 0.586 * Math.min(dx, dz)) * 1.15; };
  from[goal] = goal; cost[goal] = 0; stamp[goal] = run; push(goal, 0);
  while (heapI.length && closed[start] !== run) {
    const i = pop();
    if (closed[i] === run) continue;
    closed[i] = run;
    const x = i % N, z = (i - x) / N;
    for (let k = 0; k < 8; k++) {
      const dx = DIRS[k][0], dz = DIRS[k][1];
      if (!ok(x + dx, z + dz) || (k > 3 && (!ok(x + dx, z) || !ok(x, z + dz)))) continue;
      const j = (z + dz) * N + x + dx, c = cost[i] + (k > 3 ? 1.414 : 1);
      if (closed[j] === run || stamp[j] === run && cost[j] <= c) continue;
      stamp[j] = run; cost[j] = c; from[j] = i; push(j, c + guess(x + dx, z + dz));
    }
  }
  if (closed[start] !== run) return null;
  const cells = [];
  for (let i = start; ; i = from[i]) { cells.push(world(i)); if (i === goal) break; }
  const path = [];
  let at = cells[0];
  for (let i = 1; i < cells.length; i++) {
    if (i === cells.length - 1 || !straight(at, cells[i + 1])) { at = cells[i]; path.push(at); }
  }
  return path.length ? path : [cells[0]];
}
