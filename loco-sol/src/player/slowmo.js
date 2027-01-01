import { T } from "../data/tuning.js";
import { clamp, damp } from "../core/util.js";

/** The slow-motion meter. Runs on real time. */
export class SlowMo {
  constructor(on) { this.on = on; this.meter = T.slowmo.meter; this.active = false; this.t = 0; this.scale = 1; }
  trigger() {
    if (this.meter < 0.1) return; // the move still works, just at normal speed
    if (!this.active) this.on(true);
    this.active = true; this.t = 0;
  }
  end() { if (this.active) { this.active = false; this.on(false); } }
  refill(s) { this.meter = clamp(this.meter + s, 0, T.slowmo.meter); }
  tick(real) {
    if (this.active) {
      this.meter = Math.max(0, this.meter - real);
      this.t += real;
      if (this.meter <= 0 || this.t >= T.slowmo.maxReal) this.end();
    } else this.refill(real * T.slowmo.meter / T.slowmo.refill);
    this.scale += ((this.active ? T.slowmo.scale : 1) - this.scale) * damp(18, real);
  }
}
