import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, wrapAngle, yawOf, damp } from "../core/util.js";
import { rnd, pick } from "../core/random.js";
import { lanes, exits, parking, nearestRoad } from "../world/roads.js";
import { Vehicle } from "./vehicle.js";
import { PAINTS } from "./models.js";
import { POLICE } from "../ai/law.js";

const K = T.traffic, UP = new THREE.Vector3(0, 1, 0);

/** Drives one vehicle round the streets: keeps right, queues, takes turns at junctions, panics at gunfire. */
export class Driver {
  constructor(game, car, lane, t = 0) {
    this.g = game; this.car = car; this.lane = lane; this.last = lane.from;
    this.way = [{ ...lane.to, stop: lane.b, fast: lane.fast }];
    this.panic = 0; this.blocked = 0; this.reverse = 0; this.pace = 0.85 + rnd() * 0.3;
  }
  lost() { for (const w of this.way) if ((w.free || w.stop)?.owner === this) (w.free || w.stop).owner = null; }

  /** Always know the next couple of streets. */
  plan() {
    while (this.way.length < 3) {
      const next = pick(exits(this.lane));
      this.way.push({ ...next.from, free: this.lane.b, yaw: next.yaw, turn: Math.abs(wrapAngle(next.yaw - this.lane.yaw)) > 0.5 }, { ...next.to, stop: next.b, fast: next.fast });
      this.lane = next;
    }
  }

  step(dt) {
    const c = this.car, v = Math.max(0, c.forward);
    this.plan();
    let to = this.way[0], dx = to.x - c.pos.x, dz = to.z - c.pos.z, d = Math.hypot(dx, dz);
    const lx = to.x - this.last.x, lz = to.z - this.last.z, ll = Math.hypot(lx, lz) || 1;
    const left = (dx * lx + dz * lz) / ll; // how much of this leg remains
    if (d < 2.6 || left < 0.4 && d < 9) {
      if (!to.stop || this.mayPass(to.stop)) { if (to.free?.owner === this) to.free.owner = null; this.last = to; this.way.shift(); to = this.way[0]; }
    } else if (Math.abs(dx * lz - dz * lx) / ll > 14 || left < -6) { // knocked far off course
      const r = nearestRoad(c.pos); this.lost(); this.lane = r.lane; this.last = r.lane.from; this.way = [{ ...r.lane.to, stop: r.lane.b }]; this.plan(); to = this.way[0];
    }
    this.panic = Math.max(0, this.panic - dt);
    let want = (this.panic ? K.panicSpeed : to.fast ? K.highway : K.speed) * this.pace;
    if (to.turn) want = Math.min(want, 5.5);
    if (to.stop) {
      const turning = this.way[1].turn;
      if (turning) want = Math.min(want, 5.5 + Math.max(0, left - 3) * (to.fast ? 0.35 : 0.55));
      if (left < (to.fast ? 22 : 13) && !this.mayPass(to.stop)) want = Math.min(want, Math.max(0, left - 1.5) * 0.7);
    }
    const gap = this.gap(v);
    want = Math.min(want, Math.max(0, gap - 2.2) * 0.9);

    // Aim at a point a little way along the leg, so cars settle into the middle of the lane
    const reach = 5 + v * 0.45, t = clamp(ll - left + reach, 0, ll);
    const ax = this.last.x + lx / ll * t - c.pos.x, az = this.last.z + lz / ll * t - c.pos.z;
    const far = Math.hypot(ax, az) > 1 ? { x: ax, z: az } : { x: lx, z: lz };
    const err = wrapAngle(yawOf(far.x, far.z) - c.yaw);

    if (c.rail) return this.glide(dt, want, err);
    this.blocked = v < 0.6 && !(to.stop && left < 14) ? this.blocked + dt : 0;
    if (this.blocked > 5) { this.blocked = 0; this.reverse = 1.3; }
    if (this.reverse > 0) { this.reverse -= dt; c.throttle = -0.6; c.steer = err > 0 ? 1 : -1; c.hand = false; return; }
    c.steer = clamp(-err * 2.6, -1, 1); c.hand = false;
    c.throttle = want < 0.3 ? (v > 0.3 ? -0.5 : 0) : clamp((want - v) * 0.5, -1, 1);
  }
  mayPass(j) {
    if (this.panic) return true;
    if (j.owner && j.owner !== this && this.g.clock - j.since < 9) return false;
    if (j.owner !== this) { j.owner = this; j.since = this.g.clock; }
    return true;
  }
  /** Clear distance ahead, counting vehicles and anyone on foot in the lane. */
  gap(v) {
    const c = this.car, see = c.k.l / 2 + 7 + v * 1.3;
    let near = 99;
    const check = (p, half, wide) => {
      const x = p.x - c.pos.x, z = p.z - c.pos.z, ahead = x * c.fwd.x + z * c.fwd.z;
      if (ahead < 0 || ahead > see + half) return;
      if (Math.abs(x * c.right.x + z * c.right.z) < wide) near = Math.min(near, ahead - half - c.k.l / 2);
    };
    for (const o of this.g.vehicles) if (o !== c) check(o.pos, Math.abs(o.fwd.dot(c.fwd)) > 0.6 ? o.k.l / 2 : o.k.w / 2, 1.75);
    if (!this.panic && !this.g.player.car && !this.g.player.dead) check(this.g.player.pos, 0.4, 1.4);
    return near;
  }
  /** No physics out here: just move along. */
  glide(dt, want, err) {
    const c = this.car, v = c.vel.length(), s = v + clamp(want - v, -12 * dt, 6 * dt), yaw = c.yaw + clamp(err, -2.4 * dt, 2.4 * dt) * (s > 0.2 ? 1 : 0);
    c.prev.copy(c.pos); c.prevRot.copy(c.rot);
    c.rot.setFromAxisAngle(UP, yaw); c.axes();
    c.pos.addScaledVector(c.fwd, s * dt); c.pos.y = c.k.h / 2 + 0.44; c.vel.copy(c.fwd).multiplyScalar(s);
    c.turn += (-err * 0.5 - c.turn) * damp(8, dt);
  }
}

/** Keeps the streets stocked: how many vehicles, where they appear and when they go. */
export class Traffic {
  constructor(game) { this.g = game; this.drivers = []; this.wait = 0; }
  clear() {
    for (const d of this.drivers) d.lost();
    for (const v of this.g.vehicles) this.g.physics.removeVehicle(v);
    this.g.vehicles = []; this.drivers = []; this.wait = 0;
  }
  add(type, at, paint = pick(PAINTS)) {
    const v = new Vehicle(this.g, type, at, paint);
    this.g.vehicles.push(v);
    return v;
  }
  remove(v) {
    if (v.driver?.lost) v.driver.lost();
    this.drivers = this.drivers.filter((d) => d.car !== v);
    this.g.vehicles.splice(this.g.vehicles.indexOf(v), 1);
    this.g.physics.removeVehicle(v);
  }
  free(p, r = 8) { return !this.g.vehicles.some((v) => Math.hypot(v.pos.x - p.x, v.pos.z - p.z) < r) && Math.hypot(this.g.player.pos.x - p.x, this.g.player.pos.z - p.z) > r; }
  hidden(p) { const q = this.g.player.pos; return !this.g.inView(p.x, p.z) || Math.hypot(p.x - q.x, p.z - q.z) > this.g.quality.now.view; }

  step(dt) {
    for (const d of this.drivers) d.step(dt);
    if ((this.wait -= dt) <= 0) { this.wait = 0.5; this.manage(false); }
  }
  /** first: fill the streets at once, before anyone is looking */
  manage(first) {
    const g = this.g, p = g.player.pos, q = g.quality.now, want = g.streets ? { traffic: Math.max(2, q.traffic - g.law.units.length * 2), parked: Math.max(2, q.parked - g.law.units.length) } : { traffic: 0, parked: 0 };
    const away = (v) => Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
    this.drivers = this.drivers.filter((d) => d.car.driver === d);
    for (const d of this.drivers) { // full physics only near the player
      const far = away(d.car);
      if (far > K.far && !d.car.rail && d.car.up.y > 0.8 && d.car.burn < 0) d.car.setRail(true);
      else if (far < K.near && d.car.rail) d.car.setRail(false);
    }
    for (const v of [...g.vehicles]) {
      if (v.unit) continue; // the police look after their own
      if (v === g.player.car || v === g.player.entering && g.player.state === "enter") continue;
      const hidden = !g.inView(v.pos.x, v.pos.z), far = away(v);
      if (v.driver && far > K.drop && hidden || v.wreck > T.driving.wreckLife && (hidden || far > 60) || v === g.mine && far > 150 && hidden || v !== g.mine && !v.keep && !v.driver && v.credit <= 0 && far > 150 && hidden) this.remove(v);
    }
    const spare = (list, n) => { for (const v of list) { if (n <= 0) break; if (!g.inView(v.pos.x, v.pos.z)) { this.remove(v); n--; } } };
    const parked = g.vehicles.filter((v) => !v.driver && !v.wreck && !v.unit && v !== g.mine && !v.keep && v.credit <= 0);
    if (g.streets) { spare(this.drivers.map((d) => d.car), this.drivers.length - want.traffic); spare(parked, parked.length - want.parked); }
    for (let i = this.drivers.length, tries = 0; i < want.traffic && tries < 60; tries++) {
      const l = pick(lanes), t = 0.15 + rnd() * 0.6, at = { x: l.from.x + (l.to.x - l.from.x) * t, z: l.from.z + (l.to.z - l.from.z) * t, yaw: l.yaw };
      const d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d < 25 || d > K.stock || !this.free(at, 11) || !first && !this.hidden(at)) continue;
      const r = rnd(), law = g.law.on && !this.drivers.some((d) => d.car.type === "cruiser"), v = law ? this.add("cruiser", at, POLICE.cruiser) : this.add(r < 0.7 ? "sedan" : "pickup", at), a = new Driver(g, v, l);
      v.driver = a; this.drivers.push(a); i++;
      if (d > K.far) v.setRail(true);
    }
    for (let i = parked.length, tries = 0; i < want.parked && tries < 60; tries++) {
      const at = pick(parking);
      if (Math.hypot(at.x - p.x, at.z - p.z) > 120 || !this.free(at) || !first && !this.hidden(at)) continue;
      const r = rnd(); this.add(r < 0.5 ? "sedan" : r < 0.78 ? "pickup" : "bike", rnd() < 0.2 ? { ...at, yaw: at.yaw + Math.PI } : at); i++;
    }
  }
  alarm(p) { for (const d of this.drivers) if (Math.hypot(d.car.pos.x - p.x, d.car.pos.z - p.z) < K.hearing) d.panic = K.panic; }
}
