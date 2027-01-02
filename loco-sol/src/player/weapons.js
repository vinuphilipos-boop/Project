import * as THREE from "three";
import { T } from "../data/tuning.js";
import { damp, clamp, wrapAngle } from "../core/util.js";
import { rnd } from "../core/random.js";
import { STATIC, ENEMY, VEHICLE } from "../physics/world.js";
import { difficulty } from "./player.js";
import { settings } from "../core/settings.js";

const ORDER = ["fists", "pistols", "shotgun"];
const a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3();

/** Guns, ammo, and deciding what the player is aiming at. */
export class Weapons {
  constructor(game) {
    this.g = game;
    this.aimAt = [new THREE.Vector3(), new THREE.Vector3()]; // right and left hand
    this.reset();
  }
  reset() {
    this.current = "pistols";
    this.mag = { pistols: T.weapons.pistols.mag, shotgun: T.weapons.shotgun.mag };
    this.reserve = T.weapons.shotgun.start;
    this.wait = 0; this.reloading = 0; this.hand = 0; this.recent = 0;
    this.locks = [null, null]; this.lost = 0; this.put = null;
  }
  get aiming() { return this.recent > 0 || (this.g.player.car && this.locks[0]) || this.g.input.is("focus") || this.g.slow.active; }

  /** Only the pistols work at the wheel. Whatever was in hand comes back afterwards. */
  holster(on) {
    if (on) { this.put = this.current; this.current = "pistols"; this.reloading = 0; }
    else if (this.put) { this.current = this.put; this.put = null; }
  }
  select(name) {
    if (this.put || this.g.jail > 0) return;
    if (!ORDER.includes(name) || name === this.current) return;
    this.current = name; this.reloading = 0; this.wait = Math.max(this.wait, 0.2);
    this.g.on.weapon();
  }
  cycle(n) { this.select(ORDER[(ORDER.indexOf(this.current) + n + ORDER.length) % ORDER.length]); }
  addShells(n) {
    const room = T.weapons.shotgun.carry - this.reserve;
    this.reserve += Math.min(room, n);
    return room > 0;
  }
  reload() {
    const w = T.weapons[this.current];
    if (!w.mag || this.reloading > 0 || this.mag[this.current] >= w.mag) return;
    if (this.current === "shotgun" && !this.reserve) return;
    this.reloading = w.reload;
    this.g.on.reload();
  }

  step(dt) {
    const g = this.g, I = g.input, p = g.player;
    for (let i = 0; i < 3; i++) if (I.take(`weapon${i + 1}`)) this.select(ORDER[i]);
    if (I.take("next")) this.cycle(1);
    if (I.take("prev")) this.cycle(-1);
    // In slow-mo the player's hands are quicker than the world
    const quick = g.slow.active ? dt * T.slowmo.fireBoost : dt;
    this.wait = Math.max(0, this.wait - quick);
    this.recent = Math.max(0, this.recent - dt);
    this.updateLocks(dt);
    if (this.reloading > 0 && (this.reloading -= quick) <= 0) {
      const w = T.weapons[this.current], need = w.mag - this.mag[this.current];
      const got = this.current === "shotgun" ? Math.min(need, this.reserve) : need;
      if (this.current === "shotgun") this.reserve -= got;
      this.mag[this.current] += got; this.reloading = 0;
    }
    if (I.take("reload")) this.reload();
    const fire = I.take("fire") || I.is("fire");
    if (!fire || p.dead || g.jail > 0 || g.shops.near && !g.law.stars) return; // no guns out at the counter
    if (this.current === "fists") { if (p.state === "move" && !p.low) p.startMelee(); return; }
    if (!p.canShoot || this.wait > 0 || this.reloading > 0) return;
    if (!this.mag[this.current]) {
      if (this.current === "shotgun" && !this.reserve) { this.select("pistols"); return; }
      return this.reload();
    }
    this.fire();
  }

  fire() {
    const g = this.g, w = T.weapons[this.current];
    this.recent = 0.9; this.wait = w.gap;
    g.alarm(g.player.pos);
    const car = g.player.car?.body, dual = this.current === "pistols" && g.slow.active;
    const hands = dual ? [0, 1] : [this.current === "pistols" ? (this.hand ^= 1) : 0];
    const killed = [];
    for (const h of hands) {
      if (!this.mag[this.current]) break;
      this.mag[this.current]--;
      const from = this.origin(eye), to = this.aimAt[h];
      for (let i = 0; i < w.pellets; i++) {
        dir.subVectors(to, from).normalize();
        dir.x += (rnd() - 0.5) * 2 * w.spread; dir.y += (rnd() - 0.5) * 2 * w.spread; dir.z += (rnd() - 0.5) * 2 * w.spread;
        dir.normalize();
        const hit = g.physics.ray(from, dir, w.range, STATIC | ENEMY | VEHICLE, car);
        g.heists.struck(from, dir, hit ? hit.t : w.range);
        const bystander = g.crowd.struck(from, dir, hit ? hit.t : w.range);
        if (bystander) { g.crowd.down(bystander, dir, w.knock, true); continue; }
        if (i % 2 === 0) g.on.tracer(h, hit ? hit.point : b.copy(from).addScaledVector(dir, w.range));
        if (!hit) continue;
        if (hit.kind === "enemy") {
          if (!hit.owner.dead && hit.owner.hit(w.damage, dir, w.knock, g.player.style) && !killed.includes(hit.owner)) killed.push(hit.owner);
          g.on.spark(hit.point, true);
          if (car) g.on.did("driveby");
        } else {
          if (hit.box?.barrel) g.barrels.light(hit.box.barrel);
          if (hit.kind === "vehicle") hit.owner.damage(w.damage * T.driving.bullet, true);
          g.on.spark(hit.point, false, hit.normal);
        }
      }
    }
    if (dual && this.locks[0] && this.locks[1] && this.locks[0] !== this.locks[1]) g.on.did("dual");
    g.on.shot(this.current);
  }

  /** Shots start at the chest, so they can't pass through a wall the gun pokes into. */
  origin(out) { return this.g.player.chest(out); }

  visible(e, from) { return this.g.physics.clear(from, e.chest(a)); }

  /** Enemies the player could mean, best first: near the middle of the view, close, and in sight. */
  candidates(cone) {
    const g = this.g, c = g.cam.pos, f = g.cam.dir, from = this.origin(eye), list = [];
    for (const e of g.targets()) {
      if (e.dead) continue;
      e.chest(a).sub(c);
      const d = a.length(), ang = Math.acos(clamp(a.dot(f) / d, -1, 1));
      if (ang > cone || d > T.aim.range || !this.visible(e, from)) continue;
      list.push({ e, score: ang + d * 0.006 });
    }
    return list.sort((x, y) => x.score - y.score).map((x) => x.e);
  }

  /** At the wheel: the nearest enemy ahead or to the side. No manual aim. */
  fromCar() {
    const v = this.g.player.car, from = this.origin(eye), list = [];
    for (const e of this.g.targets()) {
      if (e.dead) continue;
      const x = e.pos.x - v.pos.x, z = e.pos.z - v.pos.z, d = Math.hypot(x, z);
      if (d > T.driving.range || Math.acos(clamp((x * v.fwd.x + z * v.fwd.z) / (d || 1), -1, 1)) > T.driving.arc || !this.visible(e, from)) continue;
      list.push({ e, score: d });
    }
    return list.sort((x, y) => x.score - y.score).map((x) => x.e);
  }

  updateLocks(dt) {
    const g = this.g, car = g.player.car, slow = g.slow.active, auto = (g.input.touch || slow || car) && this.current !== "fists" && !g.player.dead;
    const centre = car ? this.origin(b).addScaledVector(car.fwd, 60) : this.crosshair(b);
    if (!auto) { this.locks[0] = this.locks[1] = null; this.aimAt[0].copy(centre); this.aimAt[1].copy(centre); return; }
    const list = car ? this.fromCar() : this.candidates(slow ? T.aim.slowmoCone : T.aim.touchCone);
    const old = this.locks[0];
    if (list.length) { this.locks[0] = list[0]; this.lost = 0; }
    else if (old && !old.dead && (this.lost += dt) < T.aim.keepLock) this.locks[0] = old;
    else this.locks[0] = null;
    this.locks[1] = slow && this.current === "pistols" ? list[1] || this.locks[0] : this.locks[0];
    for (const i of [0, 1]) {
      if (this.locks[i]) this.locks[i].chest(this.aimAt[i]);
      else this.aimAt[i].copy(centre);
    }
  }

  /** What's under the crosshair, ignoring anything between the camera and the player. */
  crosshair(out) {
    const c = this.g.cam, skip = Math.max(0, a.subVectors(this.g.player.chest(eye), c.pos).dot(c.dir));
    const o = { x: c.pos.x + c.dir.x * skip, y: c.pos.y + c.dir.y * skip, z: c.pos.z + c.dir.z * skip };
    const h = this.g.physics.ray(o, c.dir, 90, STATIC | ENEMY);
    return h ? out.set(h.point.x, h.point.y, h.point.z) : out.set(o.x, o.y, o.z).addScaledVector(c.dir, 90);
  }

  /** Mouse: look slower when passing over an enemy. Touch: drift towards the lock while firing. */
  assist(real) {
    if (!settings.assist || this.g.player.car) return 1;
    const g = this.g, k = difficulty().assist;
    if (g.input.touch) {
      const e = this.locks[0];
      if (e && g.input.is("fire") && !e.dead) {
        e.chest(a).sub(g.cam.pos);
        const s = damp(T.aim.pull, real);
        g.cam.yaw += wrapAngle(Math.atan2(-a.x, -a.z) - g.cam.yaw) * s;
        g.cam.pitch += (Math.atan2(a.y, Math.hypot(a.x, a.z)) - g.cam.pitch) * s;
      }
      return 1;
    }
    for (const e of g.targets()) {
      if (e.dead) continue;
      e.chest(a).sub(g.cam.pos);
      const d = a.length();
      if (d < T.aim.range && Math.acos(clamp(a.dot(g.cam.dir) / d, -1, 1)) < T.aim.slowAngle + 0.35 / d && this.visible(e, this.origin(eye))) return 1 - 0.5 * k;
    }
    return 1;
  }
}
