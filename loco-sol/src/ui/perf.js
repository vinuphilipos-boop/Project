import { view } from "../core/util.js";
import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { range } from "../core/random.js";
import { lanes } from "../world/roads.js";
import { Driver } from "../vehicles/traffic.js";
import { el } from "./hud.js";

/** The stress scene: a five-star chase through full streets, with explosions, driven automatically and measured. */
export class PerfTest {
  constructor(game, minutes) {
    this.g = game; this.length = minutes * 60; this.minutes = minutes; this.t = 0; this.boom = 4;
    this.sec = []; this.worst = []; this.sums = { n: 0, physics: 0, logic: 0, draw: 0, draws: 0, tris: 0 }; this.peakPhysics = 0; this.n = 0; this.acc = 0; this.slowest = 0;
    this.skip = 3; // let it settle before counting
    game.quality.reset();
    const l = lanes.find((l) => Math.abs(l.from.x) < 60 && Math.abs(l.from.z) < 60 && l.d === 0);
    const v = game.traffic.add("sedan", { x: l.from.x + 4, z: l.from.z, yaw: l.yaw });
    v.keep = true; game.player.sitIn(v); this.auto = new Driver(game, v, l); game.player.ride();
    game.cam.yaw = l.yaw;
    this.bar = el("div", "perfbar", "", game.hud.root);
  }
  step(dt) { // game time
    const g = this.g, p = g.player;
    p.health = T.player.health; if (p.car) { p.car.health = 100; p.car.stuck = 0; }
    if (!p.car) return;
    this.stuck = p.car.speed < 1.5 ? (this.stuck || 0) + dt : 0;
    if (this.stuck > 4) { // boxed in: carry on from another street, so the scene stays busy
      this.stuck = 0; const l = lanes.filter((l) => { const d = Math.hypot(l.from.x - p.pos.x, l.from.z - p.pos.z); return d > 40 && d < 120 && g.traffic.free(l.from, 12); })[0];
      if (l) { p.car.place(l.from.x, l.from.z, l.yaw); this.auto.lost(); this.auto = new Driver(g, p.car, l); p.ride(); g.cam.yaw = l.yaw; }
    }
    this.auto.panic = 0; this.auto.step(dt); g.input.held.add("fire");
    const law = g.law; law.raise(5, p.pos, !law.stars); if (law.stars) { law.seen = true; law.unseen = 0; law.left = law.time; law.known.copy(p.pos); } // never let them lose the trail
    if (law.heli && !law.heli.dead) law.heli.health = T.law.heli.health;
    if ((this.boom -= dt) <= 0) { this.boom = 4; const a = range(0, 6.28); g.explosion(new THREE.Vector3(p.pos.x + Math.cos(a) * 16, 0.5, p.pos.z + Math.sin(a) * 16), false, null, 0.01); }
  }
  /** Once per drawn frame, with times in milliseconds. */
  frame(real, cost) {
    if (this.skip > 0) { this.skip -= real; return; }
    this.t += real; this.n++; this.acc += real; this.slowest = Math.max(this.slowest, real);
    const s = this.sums, i = this.g.renderer.info.render;
    s.n++; for (const k of ["physics", "logic", "draw"]) s[k] += cost[k];
    s.draws = Math.max(s.draws, i.calls); s.tris = Math.max(s.tris, i.triangles); this.peakPhysics = Math.max(this.peakPhysics, cost.physics);
    if (this.acc >= 1) {
      this.sec.push(this.n / this.acc); this.worst.push(this.slowest * 1000); this.n = this.acc = this.slowest = 0;
      const left = Math.max(0, Math.ceil(this.length - this.t));
      this.bar.textContent = S.perf.running(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, Math.round(this.sec.at(-1)));
    }
    if (this.t >= this.length) this.done();
  }
  done() { this.bar.remove(); this.g.perfDone(this.report()); }
  stop() { this.bar.remove(); }
  report() {
    const g = this.g, q = g.quality, b = q.base, s = this.sums, sorted = [...this.sec].sort((x, y) => x - y);
    const avg = this.sec.reduce((x, y) => x + y, 0) / (this.sec.length || 1), low = sorted[Math.floor(sorted.length * 0.05)] || 0, tail = this.sec.slice(-60);
    const physics = s.physics / s.n, mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null;
    const r = { cls: q.name, minutes: this.minutes, avg, low, end: tail.reduce((x, y) => x + y, 0) / (tail.length || 1), physics, peak: this.peakPhysics, logic: s.logic / s.n, draw: s.draw / s.n,
      draws: s.draws, tris: s.tris, mem, screen: `${view.w}x${view.h} @${devicePixelRatio}`, ...q.state, changes: q.log.length };
    r.checks = [["fps", low >= b.floor], ["physics", physics <= 8], ["draws", s.draws <= b.draws], ["tris", s.tris <= b.tris]];
    r.pass = r.checks.every((c) => c[1]);
    return r;
  }
}
export function reportText(r) {
  const f = (n) => n.toFixed(1);
  return [`Loco Sol performance test, ${r.minutes} min, ${S.qualities[r.cls]}: ${r.pass ? "PASS" : "NOT YET"}`,
    `Frame rate: average ${f(r.avg)}, slowest 5% of seconds ${f(r.low)}, last minute ${f(r.end)}`,
    `Per frame: physics ${f(r.physics)} ms (peak ${f(r.peak)}), game logic ${f(r.logic)} ms, drawing ${f(r.draw)} ms`,
    `Scene: ${r.draws} draw calls, ${Math.round(r.tris / 1000)}k triangles${r.mem ? `, ${r.mem} MB script memory` : ""}`,
    `Scaler: ended at ${r.resolution}% resolution, trimmed ${r.trimmed.join(", ") || "nothing"}, ${r.changes} changes`,
    `Screen: ${r.screen}`, `Device: ${navigator.userAgent}`].join("\n");
}
