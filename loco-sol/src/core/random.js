// Seeded random numbers, so a run can be repeated in tests.
let s = 1;
export function seed(n) { s = n >>> 0 || 1; }
export function rnd() {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (a, b) => a + (b - a) * rnd();
export const int = (a, b) => Math.floor(range(a, b + 1));
export const pick = (list) => list[Math.floor(rnd() * list.length)];
