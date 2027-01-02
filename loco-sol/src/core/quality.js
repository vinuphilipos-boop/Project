import { T } from "../data/tuning.js";
import { settings, saveSettings } from "./settings.js";

const RES = [1, 0.85, 0.72, 0.6];
const TRIMS = ["shadows", "civilians", "traffic", "view"];

/** Picks a device class, then keeps the game smooth: resolution first, frame rate next, crowds last. */
export class Quality {
  constructor(game) {
    this.g = game; this.res = 0; this.trim = 0; this.log = [];
    this.frames = 0; this.time = 0; this.fps = 0; this.low = 0; this.good = 0; this.wait = 10; this.sinceRestore = 99;
    this.probe = settings.quality === "auto" && !settings.detected ? { n: 0, t: 0, cpu: cpuTest() } : null;
    this.use(settings.quality !== "auto" ? settings.quality : settings.detected || (game.input.touch ? "budget" : "desktop"));
  }
  use(name) { this.name = name; this.base = T.quality[name]; this.res = this.trim = 0; this.wait = 10; this.apply(); }
  reset() { this.res = this.trim = 0; this.low = this.good = this.frames = this.time = 0; this.wait = 10; this.sinceRestore = 99; this.log = []; this.apply(); }
  apply() {
    const b = this.base, off = (n) => this.trim > TRIMS.indexOf(n);
    this.now = { ...b, shadow: off("shadows") ? 0 : b.shadow, post: b.post && !off("shadows"), civilians: off("civilians") ? Math.ceil(b.civilians / 3) : b.civilians,
      traffic: off("traffic") ? Math.ceil(b.traffic / 2) : b.traffic, parked: off("traffic") ? Math.ceil(b.parked / 2) : b.parked, view: off("view") ? Math.max(90, b.view * 0.6) : b.view };
    this.g.applyQuality(this.now, Math.min(devicePixelRatio, b.pixels) * RES[this.res]);
  }
  get state() { return { resolution: Math.round(RES[this.res] * 100), trimmed: TRIMS.slice(0, this.trim) }; }

  /** First start: watch the title screen for a moment to see what this device can do. */
  measure(real) {
    const p = this.probe;
    if (!p || document.hidden) return;
    if (++p.n <= 12) return; // the first frames are spent loading
    p.t += real;
    if (p.n < 72) return;
    const fps = 60 / p.t, memory = navigator.deviceMemory || 8;
    settings.detected = this.g.input.touch ? (memory <= 4 || p.cpu > 60 || fps < 50 ? "budget" : "mid") : fps < 35 || p.cpu > 90 ? "mid" : "desktop";
    this.probe = null; saveSettings();
    if (settings.quality === "auto") this.use(settings.detected);
  }

  tick(real) {
    this.frames++; this.time += real;
    if (this.time < 1) return;
    this.fps = this.frames / this.time; this.frames = this.time = 0;
    this.judge(this.fps);
  }
  /** Called once a second with the frame rate. */
  judge(fps) {
    const target = this.base.fps;
    this.sinceRestore++;
    const bad = this.res < RES.length - 1 ? fps < target * 0.9 : fps < 20;
    this.low = bad ? this.low + 1 : 0;
    this.good = fps >= target * 0.97 ? this.good + 1 : 0;
    if (this.low >= 2) {
      this.low = 0;
      if (this.res < RES.length - 1) this.res = fps < 20 ? RES.length - 1 : this.res + 1;
      else if (this.trim < TRIMS.length) this.trim++;
      else return;
      if (this.sinceRestore < 10) this.wait = Math.min(80, this.wait * 2); // that last step up was too much: be slower to retry
      this.changed("down", fps);
    } else if (this.good >= this.wait && (this.trim || this.res)) {
      this.good = 0; this.sinceRestore = 0;
      if (this.trim) this.trim--; else this.res--;
      this.changed("up", fps);
    }
  }
  changed(way, fps) { this.log.push({ way, fps: Math.round(fps), ...this.state }); this.apply(); }
}

/** A fixed chunk of arithmetic, in milliseconds. Lower is faster. */
function cpuTest() {
  const run = () => { const t = performance.now(); let x = 1; for (let i = 0; i < 3e6; i++) x = Math.sin(x + i) * 1.0001; return performance.now() - t + x * 1e-9; };
  run(); return Math.min(run(), run());
}
