import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, wrapAngle, yawOf } from "../core/util.js";
import { rnd, range, int, pick } from "../core/random.js";
import { ENEMY, VEHICLE } from "../physics/world.js";
import { Figure, POSES } from "../world/figure.js";
import { TOWN, EDGE } from "../world/town.js";
import { findPath, freeSpot, walkable, onLevel } from "./nav.js";
import { difficulty } from "../player/player.js";

const K = T.thug;
const SHIRTS = ["#7a6a3a", "#4d6b57", "#6b4b6e", "#8a5a34"];
const arm = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

/** Pistol thug. Some rush, some fight from behind crates. */
export class Thug {
  constructor(game, at, passive = false) {
    this.g = game; this.passive = passive;
    this.fig = new Figure({ skin: pick(["#a86f48", "#c48a5e", "#8c5a3b"]), shirt: pick(SHIRTS), trim: "#c9733a", trousers: "#4b3b30", hair: "#231a16", hat: pick(["#5a4030", "#39312d", null]), boots: "#2c1e16" });
    this.fig.gun = "pistol";
    this.pos = new THREE.Vector3(at.x, (at.y || 0) + 0.02, at.z); this.prev = this.pos.clone(); this.view = this.pos.clone();
    this.col = this.capsule();
    this.health = K.health; this.dead = false; this.held = false; this.low = false;
    this.style = rnd() < 0.5 ? "rush" : "cover";
    this.yaw = this.viewYaw = yawOf(-at.x, -at.z);
    this.vy = -2; this.push = { x: 0, z: 0 }; this.stagger = 0; this.stun = 0;
    this.path = null; this.repath = 0; this.look = 0; this.sees = false; this.blind = 0; this.exposed = 0;
    this.rest = range(0.4, 1.4); this.fireT = -1; this.shots = 0; this.first = true;
    this.strafe = rnd() < 0.5 ? -1 : 1; this.strafeT = 0; this.cover = null; this.spot = null;
    this.rammed = 0; this.away = 0; this.phase = 0; this.speed = 0; this.time = rnd() * 9; this.arm = new THREE.Vector3();
    this.place();
  }
  get height() { return this.low ? K.lowHeight : K.height; }
  capsule() { return this.g.physics.capsule(K.radius, K.height, ENEMY, this); }
  get finishable() { return !this.dead && !this.held && (this.stun > 0 || this.health <= K.health * T.takedown.lowHealth); }
  get firing() { return this.fireT >= 0; }
  chest(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.7, this.pos.z); }
  place() { this.col.setTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z }); }
  duck(low) {
    if (low === this.low) return;
    this.low = low; this.g.physics.setHeight(this.col, K.radius, this.height); this.place();
  }
  hold() { this.held = true; this.fireT = -1; this.duck(false); }
  release() { this.held = false; }

  /** Returns true if this finished them. */
  hit(damage, dir, knock, style, stun = false) {
    if (this.dead) return false;
    this.health -= damage; this.fig.flash = 0.07;
    if (this.health <= 0) { this.die(dir, knock, style === "melee" ? "kill" : style); return true; }
    if (style === null) this.rest = Math.max(this.rest, 1);
    this.push.x += dir.x * knock * 0.35; this.push.z += dir.z * knock * 0.35;
    this.stagger = 0.22; this.fireT = -1; this.rest = Math.max(this.rest, 0.4);
    if (stun || damage >= 1 && this.health <= K.health * T.takedown.lowHealth) this.stun = Math.max(this.stun, stun ? T.melee.stun : 1.2);
    return false;
  }
  shift(x, z) {
    const r = this.g.physics.slide(this.col, { x, y: 0, z });
    this.pos.x += r.x; this.pos.z += r.z; this.place();
  }
  die(dir, knock, style) {
    if (this.dead) return;
    this.dead = true; this.fireT = -1;
    this.g.physics.remove(this.col); this.gone = true;
    this.g.on.thugDown(this, dir, knock, style);
  }

  step(dt) {
    const g = this.g, p = g.player;
    this.prev.copy(this.pos);
    this.time += dt;
    this.fig.flash = Math.max(0, this.fig.flash - dt);
    this.stun = Math.max(0, this.stun - dt); this.stagger = Math.max(0, this.stagger - dt);
    this.rammed -= dt; this.rest -= dt; this.repath -= dt; this.strafeT -= dt;
    let mx = 0, mz = 0, speed = K.speed;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, dist = Math.hypot(dx, dz);

    if ((this.look -= dt) <= 0) {
      this.look = 0.15;
      a.set(this.pos.x, this.pos.y + 1.5, this.pos.z); // judged standing up, even while ducked
      this.sees = !p.dead && dist < K.sight && g.physics.clear(a, p.chest(b));
    }
    // The player drove off: catch up somewhere out of view rather than jog across town
    this.away = dist > 60 && !this.passive ? this.away + dt : 0;
    if (this.away > 3 && !g.inView(this.pos.x, this.pos.z)) {
      const s = g.hiddenSpot(26, 44);
      if (s) { this.pos.set(s.x, s.y + 0.02, s.z); this.prev.copy(this.pos); this.place(); this.cover = this.spot = this.path = null; this.away = 0; }
    }
    this.blind = this.sees ? 0 : this.blind + dt;

    if (!this.held && !this.stun && !this.stagger && !p.dead) {
      if (this.passive) this.turn(dx, dz, dt);
      else {
        if (this.firing) this.shoot(dt, dist);
        else if (this.sees && this.rest <= 0 && g.mayFire(this)) {
          this.duck(false);
          this.fireT = this.first ? K.firstWindup : K.windup; this.first = false;
          this.shots = int(...K.burst);
          g.on.warn(this);
        }
        const go = this.firing ? null : this.plan(dist, dx, dz, dt);
        if (go) {
          const l = Math.hypot(go.x, go.z);
          if (l > 0.01) { mx = go.x / l; mz = go.z / l; }
        }
        if (this.sees || this.firing) this.turn(dx, dz, dt);
        else if (mx || mz) this.turn(mx, mz, dt);
        if (this.sees) speed *= 0.8;
      }
    } else this.fireT = -1;

    // Keep a little distance from each other and from the player
    for (const o of g.thugs) if (o !== this && !o.dead) this.shove(o.pos, 0.95);
    if (!this.held) this.shove(p.pos, 0.8);
    const vx = mx * speed + this.push.x, vz = mz * speed + this.push.z;
    this.push.x *= 1 - 7 * dt; this.push.z *= 1 - 7 * dt;
    this.speed = Math.hypot(mx, mz) * speed;
    this.phase += this.speed * dt * 1.9;
    if (vx || vz || this.vy > -2 || this.vy < -2) { // on the move, or in the air
      if (this.vy !== -2) this.vy -= T.gravity * dt;
      const flat = this.vy === -2 && onLevel(this.pos), r = g.physics.slide(this.col, { x: vx * dt, y: flat ? 0 : this.vy * dt, z: vz * dt }, { ground: this.vy === -2 && !flat });
      this.pos.x += r.x; this.pos.y += r.y; this.pos.z += r.z;
      if (flat || r.grounded) this.vy = -2; else if (this.vy === -2) this.vy = 0;
    }
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z) || this.pos.y < -2) this.pos.copy(this.prev);
    this.place();
  }
  turn(x, z, dt) { this.yaw += wrapAngle(yawOf(x, z) - this.yaw) * damp(10, dt); }
  shove(o, min) {
    const x = this.pos.x - o.x, z = this.pos.z - o.z, d = Math.hypot(x, z);
    if (d < min && d > 0.001 && Math.abs(o.y - this.pos.y) < 1.5) { this.push.x += x / d * (min - d) * 3; this.push.z += z / d * (min - d) * 3; }
  }

  /** Direction to walk, or null to hold position. */
  plan(dist, dx, dz, dt) {
    // Can't get at the player for a while (say, they're on a roof): find somewhere with a shot
    if (this.blind > K.giveUp) { this.blind = K.giveUp - 3; this.spot = this.firingPoint(); this.repath = 0; }
    if (this.spot) {
      if (this.sees || Math.hypot(this.spot.x - this.pos.x, this.spot.z - this.pos.z) < 1) this.spot = null;
      else return this.follow(this.spot);
    }
    if (this.style === "cover") {
      if (!this.cover || this.exposed > 2.2) { this.cover = this.findCover(); this.exposed = 0; this.repath = 0; }
      if (this.cover) {
        if (Math.hypot(this.cover.x - this.pos.x, this.cover.z - this.pos.z) > 0.7) { this.duck(false); return this.follow(this.cover); }
        this.duck(true);
        a.set(this.pos.x, this.pos.y + 0.7, this.pos.z);
        this.exposed = dist < 4 || this.g.physics.clear(a, this.g.player.chest(b)) ? this.exposed + dt : 0;
        if (this.blind > 4) this.exposed = 9;
        return null;
      }
    }
    this.duck(false);
    if (!this.sees || dist > K.far) return this.follow(this.g.player.pos);
    if (dist < K.near) return { x: -dx, z: -dz };
    if (this.strafeT <= 0) { this.strafeT = range(0.8, 1.8); this.strafe = pick([-1, 1, 0]); }
    if (!this.strafe) return null;
    const s = { x: -dz * this.strafe / dist, z: dx * this.strafe / dist };
    if (!walkable({ x: this.pos.x + s.x, z: this.pos.z + s.z })) this.strafe *= -1;
    return s;
  }
  follow(to) {
    if (this.repath <= 0 && this.g.planned !== this.g.clock) { // one route per step, shared between everyone
      this.g.planned = this.g.clock; this.repath = range(0.6, 0.9); this.path = findPath(this.pos, to); }
    while (this.path?.length && Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < 0.5) this.path.shift();
    return this.path?.length ? { x: this.path[0].x - this.pos.x, z: this.path[0].z - this.pos.z } : null;
  }
  findCover() {
    const p = this.g.player.pos, taken = this.g.thugs.filter((t) => t !== this && !t.dead && t.cover).map((t) => t.cover);
    let best = null, score = 30;
    for (const c of TOWN.cover) {
      const x = c.x - p.x, z = c.z - p.z, d = Math.hypot(x, z);
      if (d < 6 || d > 22 || Math.abs(c.y - this.pos.y) > 2) continue;
      // Stand on the side of the crate facing away from the player
      const spot = Math.abs(x) > Math.abs(z) ? { x: c.x + Math.sign(x) * 1.45, z: c.z } : { x: c.x, z: c.z + Math.sign(z) * 1.45 };
      if (!walkable(spot) || taken.some((t) => Math.hypot(t.x - spot.x, t.z - spot.z) < 1)) continue;
      const s = Math.hypot(spot.x - this.pos.x, spot.z - this.pos.z) + Math.abs(d - 11) * 0.6;
      if (s < score) { score = s; best = spot; }
    }
    return best;
  }
  firingPoint() {
    const p = this.g.player;
    for (let i = 0; i < 24; i++) {
      const t = rnd() * Math.PI * 2, d = range(9, 24);
      const s = freeSpot({ x: clamp(p.pos.x + Math.cos(t) * d, -EDGE, EDGE), z: clamp(p.pos.z + Math.sin(t) * d, -EDGE, EDGE) });
      if (s && this.g.physics.clear({ x: s.x, y: s.y + 1.5, z: s.z }, p.chest(b))) return s;
    }
    return null;
  }

  shoot(dt, dist) {
    if ((this.fireT -= dt) > 0) return;
    const g = this.g, p = g.player;
    this.shots--;
    const last = this.shots <= 0;
    this.fireT = last ? -1 : K.shotGap;
    if (last) this.rest = range(...K.rest);
    a.set(this.pos.x, this.pos.y + 1.45, this.pos.z); p.chest(b);
    if (!g.physics.clear(a, b)) { // the player got behind something: the wall takes it
      const d = b.clone().sub(a).normalize(), h = g.physics.ray(a, d, 60);
      if (h) { g.on.enemyShot(this, h.point); g.on.spark(h.point, false, h.normal); }
      return;
    }
    const shield = p.car ? null : g.physics.ray(a, arm.subVectors(b, a).normalize(), dist, VEHICLE);
    if (shield || p.car && rnd() < 0.6) { // hits the bodywork
      const v = shield ? shield.owner : p.car;
      g.on.enemyShot(this, shield ? shield.point : b); g.on.spark(shield ? shield.point : b, false); v.damage(K.damage * (shield ? 0.35 : 0.5));
      return;
    }
    let chance = K.accuracy * difficulty().accuracy * clamp(1.25 - dist / 40, 0.35, 1);
    const fast = Math.hypot(p.vel.x, p.vel.z);
    if (p.state === "dive" || p.state === "flip") chance *= 0.15;
    else if (p.state === "wallrun") chance *= 0.2;
    else if (fast > T.player.run + 0.8) chance *= p.car ? 0.35 : 0.45;
    else if (fast > 2) chance *= 0.75;
    else if (p.still > 1.5) chance = Math.min(0.95, chance * 1.6);
    if (rnd() < chance && p.invuln <= 0) { g.on.enemyShot(this, b); p.hurt(K.damage * difficulty().damage, this.pos); }
    else {
      b.x += range(0.5, 1.3) * (rnd() < 0.5 ? -1 : 1); b.y += range(-0.3, 0.9); b.z += range(0.5, 1.3) * (rnd() < 0.5 ? -1 : 1);
      const d = b.clone().sub(a).normalize(), h = g.physics.ray(a, d, 60);
      g.on.enemyShot(this, h ? h.point : d.multiplyScalar(60).add(a));
      if (h) g.on.spark(h.point, false, h.normal);
    }
  }

  render(alpha, dt) {
    const f = this.fig;
    this.view.lerpVectors(this.prev, this.pos, alpha);
    this.viewYaw += wrapAngle(this.yaw - this.viewYaw) * damp(16, dt);
    let pose = POSES.idle(this.time), rate = 12;
    if (this.stagger > 0) { pose = POSES.stumble; rate = 24; }
    else if (this.held || this.stun > 0) pose = POSES.stunned(this.time);
    else if (this.low) pose = POSES.crouch;
    else if (this.speed > 0.4) pose = POSES.run(this.phase, clamp(this.speed / K.speed, 0, 1.1));
    f.pose(pose, rate, dt);
    f.aimR = null;
    if (this.firing) f.aimR = this.g.player.chest(this.arm);
    f.update(this.view.x, this.view.y, this.view.z, this.viewYaw);
  }
}
