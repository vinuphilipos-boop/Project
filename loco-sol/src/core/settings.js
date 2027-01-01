const KEY = "loco-sol-settings";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DEFAULTS = { difficulty: "normal", sens: 1, volume: 0.7, invert: false, assist: true, shake: !reduced, size: 1, mirror: false, quality: "auto", detected: "", fps: false, scenes: true, full: true };
const LIMITS = { sens: [0.3, 2.5], volume: [0, 1], size: [0.8, 1.4] };

export const settings = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k in DEFAULTS) {
    if (typeof saved[k] !== typeof DEFAULTS[k]) continue;
    if (LIMITS[k] && !(saved[k] >= LIMITS[k][0] && saved[k] <= LIMITS[k][1])) continue;
    if (k === "difficulty" && !["easy", "normal", "hard"].includes(saved[k])) continue;
    if (k === "quality" && !["auto", "desktop", "mid", "budget"].includes(saved[k])) continue;
    if (k === "detected" && !["desktop", "mid", "budget"].includes(saved[k])) continue;
    settings[k] = saved[k];
  }
} catch { /* blocked or damaged storage: defaults are fine */ }

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* not kept this time */ }
}
