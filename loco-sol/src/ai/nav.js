import { TOWN, SIZE, EDGE } from "../world/town.js";

// One cell per metre, each with the height of its floor, so streets, stairs, terraces and stair-fed roofs are one map.
const N = SIZE * 2, STEP = 0.45, HEAD = 1.8;
const height = new Float32Array(N * N), blocked = new Uint8Array(N * N), open = new Uint8Array(N * N);
const buckets = new Map(); // 8 m squares -> boxes, for exact heights
const boxes = TOWN.boxes.filter((b) => b.y < 12).sort((a, b) => a.y - b.y);
const flat = (b) => !b.tiltX && !b.tiltZ;
for (const b of boxes) for (let z = Math.floor((b.z - b.d / 2) / 8); z <= Math.floor((b.z + b.d / 2) / 8); z++) for (let x = Math.floor((b.x - b.w / 2) / 8); x <= Math.floor((b.x + b.w / 2) / 8); x++) {
  const k = z * 1000 + x; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(b);
}
/** Height of the floor at a point: the top of whatever stands there, ignoring roofs and bridges overhead. */
export function floorAt(x, z) {
  let h = 0;
  for (const b of buckets.get(Math.floor(z / 8) * 1000 + Math.floor(x / 8)) || [])
    if (b.y < h + HEAD && Math.abs(x - b.x) <= b.w / 2 + 1e-4 && Math.abs(z - b.z) <= b.d / 2 + 1e-4) h = Math.max(h, b.y + b.h);
  return h;
}
const centre = (i) => i + 0.5 - SIZE;
for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) height[z * N + x] = floorAt(centre(x), centre(z));
for (const b of boxes) {
  const r = 0.45, top = b.y + b.h;
  for (let z = Math.max(0, Math.floor(b.z - b.d / 2 - r + SIZE)); z <= Math.min(N - 1, Math.floor(b.z + b.d / 2 + r + SIZE)); z++)
    for (let x = Math.max(0, Math.floor(b.x - b.w / 2 - r + SIZE)); x <= Math.min(N - 1, Math.floor(b.x + b.w / 2 + r + SIZE)); x++) {
      const h = height[z * N + x];
      if (Math.abs(centre(x) - b.x) < b.w / 2 + r && Math.abs(centre(z) - b.z) < b.d / 2 + r && (top > h + STEP && b.y < h + HEAD || !flat(b) && b.y < HEAD)) blocked[z * N + x] = 1;
    }
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Can someone walk between two neighbouring cells? Up to one step, or a flight of them. */
function linked(x, z, dx, dz) {
  const a = height[z * N + x], rise = Math.abs(height[(z + dz) * N + x + dx] - a);
  if (rise <= 0.3) return true;
  if (rise > 0.9 || dx && dz) return false;
  for (let i = 1, was = a; i <= 8; i++) { const h = floorAt(centre(x) + dx * i / 8, centre(z) + dz * i / 8); if (Math.abs(h - was) > STEP) return false; was = h; }
  return true;
}
{ // Only places that can be reached on foot from the plaza count. Nobody walks into the storm.
  const todo = [(Math.floor(TOWN.start.z + SIZE)) * N + Math.floor(TOWN.start.x + SIZE)]; open[todo[0]] = 1;
  const inside = (x, z) => Math.abs(centre(x)) < EDGE - 2 && Math.abs(centre(z)) < EDGE - 2;
  while (todo.length) {
    const i = todo.pop(), x = i % N, z = (i - x) / N;
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = DIRS[k], j = (z + dz) * N + x + dx;
      if (!inside(x + dx, z + dz) || open[j] || blocked[j] || !linked(x, z, dx, dz)) continue;
      open[j] = 1; todo.push(j);
    }
  }
}
const ok = (x, z) => x >= 0 && z >= 0 && x < N && z < N && open[z * N + x] === 1;
const world = (i) => ({ x: centre(i % N), y: height[i], z: centre(Math.floor(i / N)) });

/** On the street with no step, drop or wall within reach: walking there needs no feeling for the floor. */
const level = new Uint8Array(N * N);
for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { let flat = 1; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (height[(z + b) * N + x + a]) flat = 0; level[z * N + x] = flat; }
export const onLevel = (p) => p.y < 0.06 && level[Math.floor(p.z + SIZE) * N + Math.floor(p.x + SIZE)] === 1;

/** Nearest walkable cell to a point, searching outwards. */
function cell(p) {
  const x = Math.floor(p.x + SIZE), z = Math.floor(p.z + SIZE);
  for (let r = 0; r < 16; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dz)) === r && ok(x + dx, z + dz)) return (z + dz) * N + x + dx;
  return -1;
}
export const freeSpot = (p) => { const i = cell(p); return i < 0 ? null : world(i); };
export const walkable = (p) => ok(Math.floor(p.x + SIZE), Math.floor(p.z + SIZE));

function straight(a, b) { // on the level only: stairs are taken cell by cell
  const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.4);
  for (let i = 1; i <= n; i++) {
    const x = Math.floor(a.x + (b.x - a.x) * i / n + SIZE), z = Math.floor(a.z + (b.z - a.z) * i / n + SIZE);
    if (!ok(x, z) || Math.abs(height[z * N + x] - a.y) > 0.15) return false;
  }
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
/** A good route on foot as a few straight legs, or null. */
export function findPath(a, b, avoid = null) { // avoid: a building to go round, not through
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
      if (avoid && Math.abs(centre(x + dx) - avoid.x) < avoid.w / 2 && Math.abs(centre(z + dz) - avoid.z) < avoid.d / 2) continue;
      if (!ok(x + dx, z + dz) || (k > 3 && (!ok(x + dx, z) || !ok(x, z + dz)))) continue;
      const j = (z + dz) * N + x + dx, c = cost[i] + (k > 3 ? 1.414 : 1);
      if (closed[j] === run || stamp[j] === run && cost[j] <= c || Math.abs(height[i] - height[j]) > 0.01 && !linked(x, z, dx, dz)) continue;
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
