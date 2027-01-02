import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, wrapAngle, yawOf } from "../core/util.js";
import { rnd, range, pick } from "../core/random.js";
import { Figure, POSES } from "../world/figure.js";
import { pavements } from "../world/roads.js";
import { BODY } from "../physics/world.js";
import { floorAt } from "./nav.js";

const K = T.crowd, a = new THREE.Vector3();
const SKIN = ["#a86f48", "#c48a5e", "#8c5a3b", "#d9a57c"], TOP = ["#e6d3a8", "#4f8a8b", "#c96a4a", "#7c6aa0", "#dcb24a", "#8fa35a"], LEGS = ["#3d4a63", "#6b5140", "#2f2f36", "#a58a63"];

/** Placeholder pedestrians: they stroll, leap clear of cars, and run from trouble. */
export class Crowd {
  constructor(game) {
    this.g = game; this.list = []; this.wait = 0;
    this.probe = game.physics.capsule(0.3, 1.6, BODY, null); // one shared capsule to feel for walls with
    this.probe.setCollisionGroups(0);
  }
  clear() { this.list = []; this.wait = 0; }
  make(pos) {
    const c = { fig: new Figure({ role: "crowd", skin: pick(SKIN), shirt: pick(TOP), trim: pick(TOP), trousers: pick(LEGS), hair: pick(["#1d1512", "#4a3020", "#77706a"]), hat: rnd() < 0.3 ? pick(["#d8c08a", "#6b4a34"]) : null, boots: "#33241c", vary: true }),
      pos: new THREE.Vector3(pos.x, (pos.y || 0) + 0.02, pos.z), prev: new THREE.Vector3(pos.x, (pos.y || 0) + 0.02, pos.z), view: new THREE.Vector3(pos.x, (pos.y || 0) + 0.02, pos.z),
      yaw: 0, viewYaw: 0, state: "walk", t: 0, dir: rnd() < 0.5 ? -1 : 1, s: 0, loop: null, near: true, phase: rnd() * 6, vx: 0, vz: 0, lane: range(-0.7, 0.7), pace: range(0.85, 1.2), tell: 0, tellFor: 0, tellAt: null };
    c.shift = (x, z) => this.slide(c, x, z);
    this.list.push(c);
    return c;
  }
  slide(c, x, z) {
    const high = c.pos.y > 0.05 || c.loop?.hilly; // on the hillside: mind the steps
    this.probe.setTranslation({ x: c.pos.x, y: c.pos.y + 0.83, z: c.pos.z });
    const r = this.g.physics.slide(this.probe, { x, y: high ? -0.12 : 0, z }, { ground: high });
    c.pos.x += r.x; c.pos.z += r.z; if (high) c.pos.y = Math.max(0.02, c.pos.y + r.y);
  }
  /** Dragged out of their own car. */
  pulledOut(v) {
    if (v.police) return this.g.law.pulledOut(v);
    const c = this.make({ x: v.pos.x - v.right.x * 1.6, z: v.pos.z - v.right.z * 1.6 });
    c.extra = true; this.scare(c, this.g.player.pos);
  }
  scare(c, from) {
    const x = c.pos.x - from.x, z = c.pos.z - from.z, l = Math.hypot(x, z) || 1, a = range(-0.5, 0.5);
    c.vx = (x * Math.cos(a) - z * Math.sin(a)) / l * K.flee; c.vz = (x * Math.sin(a) + z * Math.cos(a)) / l * K.flee;
    c.state = "flee"; c.t = K.fleeTime * range(0.7, 1.2);
  }
  alarm(p) { for (const c of this.list) if (c.state !== "leap" && c.state !== "hurt" && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < K.hearing) this.scare(c, p); }

  /** Does a shot pass through someone before it reaches anything else? */
  struck(from, dir, max) {
    let hit = null;
    for (const c of this.list) {
      if (!c.near) continue;
      a.set(c.pos.x - from.x, 0, c.pos.z - from.z);
      const flat = dir.x * dir.x + dir.z * dir.z, t = (a.x * dir.x + a.z * dir.z) / (flat || 1);
      if (t < 0 || t > max || Math.hypot(a.x - dir.x * t, a.z - dir.z * t) > 0.32) continue;
      const y = from.y + dir.y * t;
      if (y > c.pos.y && y < c.pos.y + 1.75) { max = t; hit = c; }
    }
    return hit;
  }
  down(c, dir, knock, byPlayer) {
    const i = this.list.indexOf(c);
    if (i < 0) return;
    this.list.splice(i, 1);
    this.g.tumble(c.fig, c.pos, c.yaw, dir, knock);
    this.g.on.bystander(byPlayer);
    if (byPlayer) this.g.law.crime("civilian", c.pos);
    this.alarm(c.pos);
  }

  /** Punched: down for a moment, and in no state to report anything. */
  punched(c, dir) { c.state = "hurt"; c.t = K.dazed; c.tell = 0; c.vx = dir.x * 1.5; c.vz = dir.z * 1.5; this.g.law.crime("assault", c.pos, c); }

  step(dt) {
    const g = this.g, p = g.player;
    for (const c of this.list) {
      c.prev.copy(c.pos); c.t -= dt;
      const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z);
      c.near = d < K.near;
      if (c.state === "walk") {
        if (!c.loop) this.join(c);
        c.s += c.dir * K.walk * c.pace * dt;
        c.loop.at(c.s, a);
        const lane = c.lane * (c.loop.hilly ? 0.5 : 1), x = a.x + lane - c.pos.x, z = a.z + lane - c.pos.z, l = Math.hypot(x, z), k = Math.min(l, K.walk * 1.5 * dt) / (l || 1);
        c.pos.x += x * k; c.pos.z += z * k;
        if (c.loop.hilly || c.pos.y > 0.05) { const h = floorAt(c.pos.x, c.pos.z) + 0.02; if (h < c.pos.y + 1) c.pos.y += clamp(h - c.pos.y, -6 * dt, 3 * dt); }
        if (l > 0.02) c.yaw = yawOf(x, z);
        if (l > 6) c.s -= c.dir * K.walk * c.pace * dt; // wait for the person, not the other way round
        c.phase += dt * 3.4;
      } else if (c.near) { if (c.state === "hurt") { c.vx *= 1 - 3 * dt; c.vz *= 1 - 3 * dt; } this.slide(c, c.vx * dt, c.vz * dt); c.yaw = yawOf(c.vx, c.vz); c.phase += dt * 9; }
      else c.t = 0;
      if (c.state !== "walk" && c.t <= 0) { if (c.state === "hurt") this.scare(c, p.pos); else if (c.state === "leap") this.scare(c, c.pos.clone().sub(a.set(c.vx, 0, c.vz))); else { c.state = "walk"; c.loop = null; } }
      if (c.near && c.state !== "leap" && c.state !== "hurt") this.dodge(c);
    }
    if ((this.wait -= dt) <= 0) { this.wait = 0.5; this.manage(false); }
  }
  /** See a car coming and jump out of its path. */
  dodge(c) {
    for (const v of this.g.vehicles) {
      if (v.rail || v.asleep || v.speed < 5) continue;
      const x = c.pos.x - v.pos.x, z = c.pos.z - v.pos.z, s = v.speed, ahead = (x * v.vel.x + z * v.vel.z) / s;
      if (ahead < 0 || ahead > 2.5 + s * 0.75) continue;
      const off = (x * -v.vel.z + z * v.vel.x) / s;
      if (Math.abs(off) > v.k.w / 2 + 0.6) continue;
      const side = (Math.sign(off) || 1) * 6.5 / s;
      c.vx = -v.vel.z * side; c.vz = v.vel.x * side; c.state = "leap"; c.t = 0.5;
      return;
    }
  }
  join(c) {
    let near = Infinity;
    for (const l of pavements) for (let s = 0; s < l.length; s += 3) {
      l.at(s, a); const d = (a.x - c.pos.x) ** 2 + (a.z - c.pos.z) ** 2;
      if (d < near) { near = d; c.loop = l; c.s = s; }
    }
  }
  manage(first) {
    const g = this.g, want = g.streets ? g.quality.now.civilians : 0, p = g.player.pos;
    this.list = this.list.filter((c) => { const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z); return c.tell > 0 || !((d > K.near + 15 || c.extra && !g.streets && d > 50) && !g.inView(c.pos.x, c.pos.z)); });
    for (let i = this.list.length - 1; i >= 0 && this.list.length > want && g.streets; i--) if (!(this.list[i].tell > 0) && !g.inView(this.list[i].pos.x, this.list[i].pos.z)) this.list.splice(i, 1);
    const close = pavements.filter((l) => l.gap(p) < K.near); if (!close.length) return;
    for (let n = this.list.length, tries = 0; n < want && tries < 160; tries++) {
      const l = pick(close), s = rnd() * l.length; l.at(s, a);
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d > K.near || d < 8 || !first && (d < 20 || g.inView(a.x, a.z))) continue;
      a.y = l.hilly ? floorAt(a.x, a.z) : 0;
      const c = this.make(a); c.loop = l; c.s = s; n++;
    }
  }
  render(alpha, dt, batch, visible) {
    for (const c of this.list) {
      c.view.lerpVectors(c.prev, c.pos, alpha);
      if (!visible(c.view)) continue;
      c.viewYaw += wrapAngle(c.yaw - c.viewYaw) * damp(12, dt);
      const pose = c.state === "leap" ? POSES.diveFront : c.state === "hurt" ? POSES.stunned(c.t * 2) : POSES.run(c.phase, c.state === "flee" ? 1.15 : 0.42);
      if (c.state === "flee") { pose.aLz = pose.aRz = 1.1; }
      c.fig.pose(pose, 14, dt); c.fig.update(c.view.x, c.view.y, c.view.z, c.viewYaw); c.fig.draw(batch);
    }
  }
}
