import { T } from "../data/tuning.js";

/** Style chain: points for acts, a growing multiplier, less for repeating yourself. */
export class Combo {
  constructor(on) { this.on = on; this.cash = 0; this.best = 0; this.reset(); }
  reset() { this.points = 0; this.mult = 0; this.time = 0; this.last = ""; this.repeats = 0; this.sinceKill = 9; this.next = T.rewind.earn; }

  act(name) {
    const C = T.combo;
    this.repeats = name === this.last ? this.repeats + 1 : 0;
    this.last = name;
    this.mult = Math.min(C.maxMult, this.mult + 1);
    const gained = Math.round(C.points[name] * C.repeat[Math.min(this.repeats, C.repeat.length - 1)] * this.mult);
    this.points += gained;
    this.time = C.window;
    this.on.act(name, gained);
    while (this.points >= this.next) { this.next *= 2; this.on.token(); }
  }
  kill(style) {
    const double = this.sinceKill < T.combo.doubleWindow;
    this.act(style);
    if (double) this.act("double");
    this.sinceKill = double ? 9 : 0;
    return double ? "double" : style;
  }
  step(dt) { // game time, so slow-mo stretches the window
    this.sinceKill += dt;
    if (this.time > 0 && (this.time -= dt) <= 0) this.bank();
  }
  bank() {
    if (!this.points) return;
    const cash = Math.floor(this.points / T.combo.pointsPerCash);
    this.cash += cash;
    this.best = Math.max(this.best, this.points);
    this.on.bank(cash);
    this.reset();
  }
  lose() {
    if (this.points) this.on.lost();
    this.reset();
  }
}
