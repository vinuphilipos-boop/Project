import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, wrapAngle, yawOf } from "../core/util.js";
import { rnd, range, pick } from "../core/random.js";
import { ENEMY } from "../physics/world.js";
import { route, nearestRoad, pavements } from "../world/roads.js";
import { Figure } from "../world/figure.js";
import { SIZE } from "../world/town.js";
import { freeSpot } from "./nav.js";
import { Thug } from "./thug.js";
import { shootAt, Burst } from "./shoot.js";

const L = T.law, a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
const SKIN = ["#a86f48", "#c48a5e", "#8c5a3b", "#d9a57c"];
const OFFICER = { shirt: "#2f5f9e", trim: "#ffd257", trousers: "#1f2b45", hair: "#1d1512", hat: "#d9c08a", boots: "#1c1614", long: true, open: false };
const SQUAD = { shirt: "#20262f", trim: "#5f7fae", trousers: "#20262f", hair: "#3b4a63", cap: "#3b4a63", boots: "#121214", long: true };

/** Officers walk a beat until the player is wanted. Then they arrest, search or shoot, depending on the stars. */
export class Cop extends Thug {
  constructor(game, at, squad = false) {
    super(game, at, false, squad ? T.squad : T.officer);
    this.cop = true; this.squad = squad;
    this.fig = new Figure({ role: squad ? "squad" : "officer", skin: pick(SKIN), ...(squad ? SQUAD : OFFICER) }); this.fig.gun = "pistol";
    this.beat = null; this.post = null; this.unit = null; this.loop = null; this.s = 0; this.dir = rnd() < 0.5 ? -1 : 1; this.wait = 0; this.spots = false; this.through = false; this.door = Math.floor(rnd() * 60);
  }
  get hostile() { return this.g.law.stars > 0; }
  get atPlayer() { return this.foe === this.g.player; }
  get armed() { return !this.atPlayer || this.g.law.stars > 1 && !this.g.law.giving; }
  get engaged() { return !this.atPlayer || this.hostile; }
  get pace() { return !this.engaged ? L.walk : (this.g.law.stars === 1 || this.g.law.giving) && this.atPlayer ? L.run : this.k.speed; }

  /** The player, unless a gang member is closer. */
  choose() {
    const near = this.nearest((t) => !t.cop, T.law.brawl);
    return near && (!this.hostile || near.d < this.pos.distanceTo(this.g.player.pos)) ? near.t : this.g.player;
  }
  watch(eye) { // can this officer see the player? Off duty they only look ahead
    const g = this.g, p = g.player, x = p.pos.x - this.pos.x, z = p.pos.z - this.pos.z, d = Math.hypot(x, z);
    this.spots = !p.dead && !this.stun && d < (this.hostile ? L.sight : L.calmSight) && (this.hostile || d < 5 || Math.abs(wrapAngle(yawOf(x, z) - this.yaw)) < L.arc) && g.physics.clear(eye, p.chest(b));
  }
  stray() {} // the dispatcher looks after officers left behind
  hit(damage, dir, knock, style, stun) {
    if (this.dead) return false;
    const mine = style !== null, killed = super.hit(damage, dir, knock, style, stun);
    if (mine && !killed) this.g.law.crime("assault", this.pos, this);
    return killed;
  }
  die(dir, knock, style) {
    if (this.dead) return;
    super.die(dir, knock, style);
    if (style) this.g.law.crime("cop", this.pos);
  }

  plan(dist, dx, dz, dt) {
    const g = this.g, law = g.law, p = g.player;
    if (!this.atPlayer) return super.plan(dist, dx, dz, dt);
    if (!law.stars) { this.duck(false); return this.patrol(dt); }
    if (this.post) { if (!this.spots && dist > 12) return null; this.post = null; } // manning a roadblock
    // The player is driving off: back to the car
    const ride = this.unit?.car;
    if (ride && p.car && dist > L.board && ride.usable && !ride.driver && ride.unit === this.unit) {
      this.duck(false);
      if (Math.hypot(ride.pos.x - this.pos.x, ride.pos.z - this.pos.z) < 2.9) { law.boarding.push(this); return null; }
      return this.follow(ride.pos);
    }
    if (!law.seen) { this.duck(false); return this.search(dt); }
    // The player is indoors: each officer takes a different door
    const room = law.room;
    if (!room) this.through = false;
    else if (!this.through && !this.spots) {
      const d = room.doors[this.door % room.doors.length]; this.duck(false);
      if (inside(room, this.pos, 0) || Math.hypot(d.x + d.nx * 1.2 - this.pos.x, d.z + d.nz * 1.2 - this.pos.z) < 1.1) { this.through = true; this.repath = 0; }
      else return this.follow({ x: d.x + d.nx * 1.2, z: d.z + d.nz * 1.2 }, room);
    }
    if (law.stars === 1 || law.giving) {
      this.duck(false);
      if (dist < 3.5 && this.spots && Math.abs(p.pos.y - this.pos.y) < 0.9) return dist > 0.95 ? { x: dx, z: dz } : null;
      return this.follow(p.pos);
    }
    return super.plan(dist, dx, dz, dt);
  }
  /** Look around the place the player was last seen. */
  search(dt) {
    const law = this.g.law; this.wait -= dt;
    if (!this.beat || this.wait <= 0 || Math.hypot(this.beat.x - this.pos.x, this.beat.z - this.pos.z) < 1.2) {
      const r = this.beat ? law.radius * 0.7 : 4, t = rnd() * 6.28, d = Math.sqrt(rnd()) * r; // the last known spot first
      this.beat = freeSpot({ x: law.known.x + Math.cos(t) * d, z: law.known.z + Math.sin(t) * d }); this.wait = 12; this.repath = 0;
    }
    return this.beat && this.follow(this.beat);
  }
  patrol(dt) {
    if (this.beat) { // something to look at
      const d = Math.hypot(this.beat.x - this.pos.x, this.beat.z - this.pos.z);
      if (d > 2) { this.wait = 4; return this.follow(this.beat); }
      if ((this.wait -= dt) > 0) return null;
      this.beat = null; this.loop = null;
    }
    if (!this.loop) {
      let near = Infinity;
      for (const l of pavements) if (!l.hilly) for (let t = 0; t < l.length; t += 3) { l.at(t, a); const d = (a.x - this.pos.x) ** 2 + (a.z - this.pos.z) ** 2; if (d < near) { near = d; this.loop = l; this.s = t; } }
    }
    this.loop.at(this.s, a);
    const x = a.x - this.pos.x, z = a.z - this.pos.z, d = Math.hypot(x, z);
    if (d < 1) this.s += this.dir * 1.5;
    return d > 5 ? this.follow({ x: a.x, z: a.z }) : { x, z };
  }
}
export const inside = (r, p, k = 0.25) => Math.abs(p.x - r.x) < r.w / 2 + k && Math.abs(p.z - r.z) < r.d / 2 + k && p.y > r.y - 1 && p.y < r.y + r.h - 0.5;

/** A police vehicle and its crew: chases by road, closes in directly, and lets the crew out. */
export class Unit {
  constructor(game, car, crew, squad) {
    this.g = game; this.car = car; this.crew = crew; this.squad = squad; car.driver = this; car.unit = this; car.setRail(false);
    this.gun = new Burst(T.law.carGun); this.path = null; this.find = 0; this.goal = null; this.direct = false; this.spots = false; this.look = rnd() * 0.2;
    this.blocked = 0; this.reverse = 0; this.tries = 0; this.side = rnd() < 0.5 ? -1 : 1; this.idle = 0;
  }
  // What the player's auto-aim needs to know
  get pos() { return this.car.pos; }
  get dead() { return !this.manned; }
  get manned() { return this.crew > 0 && this.car.driver === this && !this.car.wreck; }
  get hostile() { return this.g.law.stars > 0; }
  get firing() { return this.gun.firing; }
  get fireT() { return this.gun.fireT; } set fireT(n) { this.gun.fireT = n; }
  get shots() { return this.gun.shots; } set shots(n) { this.gun.shots = n; }
  get rest() { return this.gun.rest; } set rest(n) { this.gun.rest = n; }
  chest(out) { return this.car.local(0, 0.6, 0, out); }
  muzzle(out) { return this.car.local(0.95, 0.65, -0.3, out); }
  /** Called when someone else takes the wheel, or the car blows up. */
  lost() { this.crew = 0; this.gun.fireT = -1; }

  step(dt) {
    const g = this.g, law = g.law, c = this.car, p = g.player, v = c.forward;
    if (!this.manned) return;
    if (c.burn >= 0) return law.unload(this); // everybody out
    if ((this.look -= dt) <= 0) {
      this.look = 0.2;
      a.copy(c.pos).y += 1; const d = c.pos.distanceTo(p.pos);
      this.spots = !p.dead && d < L.sight + 10 && g.physics.clear(a, p.chest(b));
    }
    const on = law.seen, target = p.car || p;
    if (on) this.goal = null;
    else if (!this.goal || Math.hypot(this.goal.x - c.pos.x, this.goal.z - c.pos.z) < 12 || (this.idle += dt) > 15) {
      const far = this.goal ? law.radius * 0.8 : 0, t = rnd() * 6.28, r = nearestRoad({ x: law.known.x + Math.cos(t) * far, z: law.known.z + Math.sin(t) * far });
      this.goal = { x: r.x, z: r.z }; this.find = 0; this.idle = 0;
    }
    const to = on ? target.pos : this.goal, dx = to.x - c.pos.x, dz = to.z - c.pos.z, dist = Math.hypot(dx, dz);
    this.direct = on && this.spots && dist < 45 && Math.abs(to.y - c.pos.y) < 3;
    if (!this.direct && (this.find -= dt) <= 0) { this.find = 1; this.path = route(c.pos, to); }

    const swift = law.stars > 2, slow = Math.hypot(target.vel.x, target.vel.z) < 2.5;
    // Close enough to go on foot?
    const last = !this.direct && this.path ? Math.hypot(this.path.at(-1).x - c.pos.x, this.path.at(-1).z - c.pos.z) : 99;
    const stop = on && (p.car ? slow && this.spots && dist < 13 : this.spots && dist < 24 || last < 9 && dist < 60);
    if (stop && Math.abs(v) < 2) return law.unload(this);

    let ax, az, want = Math.min(c.k.top, swift ? 31 : 24);
    if (this.direct) {
      const lead = p.car ? clamp(dist / 30, 0, 0.8) : 0;
      ax = dx + target.vel.x * lead; az = dz + target.vel.z * lead;
      if (p.car && !swift) want = Math.min(want, Math.max(4, Math.hypot(target.vel.x, target.vel.z) + (dist - 9) * 0.8)); // tails at two stars, rams from three
    } else if (this.path) {
      // A point some way down the route, on the right-hand side, and the next real bend
      let left = 6 + Math.max(0, v) * 0.5, bend = 99, run = 0; const P = this.path; ax = P.at(-1).x - c.pos.x; az = P.at(-1).z - c.pos.z;
      for (let i = 0, found = false; i < P.length - 1; i++) {
        const lx = P[i + 1].x - P[i].x, lz = P[i + 1].z - P[i].z, l = Math.hypot(lx, lz);
        if (l < 0.5) continue;
        if (!found && left <= l) { ax = P[i].x + lx / l * left - lz / l * 2.3 - c.pos.x; az = P[i].z + lz / l * left + lx / l * 2.3 - c.pos.z; found = true; }
        left -= l; run += l;
        const n = P[i + 2]; if (bend === 99 && n && Math.abs(wrapAngle(yawOf(n.x - P[i + 1].x, n.z - P[i + 1].z) - yawOf(lx, lz))) > 0.5) bend = run;
      }
      want = Math.min(want, Math.sqrt(50 + 17 * Math.max(0, Math.min(bend, last) - 6)));
    } else return;
    if (stop) want = 0;
    // Steer round other traffic rather than queue behind it
    for (const o of g.vehicles) {
      if (o === c || o === p.car) continue;
      const x = o.pos.x - c.pos.x, z = o.pos.z - c.pos.z, ahead = x * c.fwd.x + z * c.fwd.z, off = x * c.right.x + z * c.right.z;
      if (ahead < 2 || ahead > 7 + Math.max(0, v) * 0.9 || Math.abs(off) > 2.4) continue;
      const k = (off > 0 ? -1 : 1) * 4; ax += c.right.x * k; az += c.right.z * k; want = Math.min(want, 5 + ahead * 0.7); break;
    }
    const err = wrapAngle(yawOf(ax, az) - c.yaw);
    want = Math.min(want, Math.abs(err) > 0.5 ? 9 : 99); c.hand = Math.abs(err) > 1.3 && v > 8;
    this.blocked = Math.abs(v) < 0.7 && !stop ? this.blocked + dt : 0;
    if (this.blocked > 1.6) { this.blocked = 0; this.reverse = 1.4; this.tries++; }
    if (this.reverse <= 0 && Math.abs(err) > 2 && v < 5) this.reverse = 0.9; // turn in the road
    if (this.reverse > 0) { this.reverse -= dt; c.throttle = -0.8; c.steer = err > 0 ? 1 : -1; c.hand = false; }
    else { c.steer = clamp(-err * 2.6, -1, 1); c.throttle = want < 0.3 ? (v > 0.3 ? -1 : 0) : clamp((want - v) * 0.5, -1, 1); }

    const may = law.stars > 1 && on && this.spots && dist < 32 && !p.dead && g.mayFire(this);
    this.gun.step(dt, may, () => g.on.warn(this), () => shootAt(g, this, this.muzzle(new THREE.Vector3()), p, T.law.carGun, c.body));
  }
}

const BODY = new THREE.Color("#23406e"), PALE = new THREE.Color("#e9e2d0"), DARK = new THREE.Color("#1d2026"), GLASS = new THREE.Color("#9fc4c4"), LAMP = new THREE.Color("#fff1c0");
const SHAPE = [[0, 0, 0, 1.7, 1.5, 2.8, BODY], [0, -0.05, -1.7, 1.45, 1.1, 0.8, GLASS], [0, -0.5, -1.2, 1.6, 0.5, 1.5, PALE], [0, 0.35, 2.9, 0.42, 0.42, 3.4, BODY], [0, 0.8, 4.5, 0.12, 1.2, 0.7, PALE], [0, 0.95, 0, 0.3, 0.5, 0.3, DARK],
  [-0.85, -1.15, -0.1, 0.1, 0.1, 3, DARK], [0.85, -1.15, -0.1, 0.1, 0.1, 3, DARK], [-0.8, -0.95, 0.5, 0.08, 0.4, 0.08, DARK], [0.8, -0.95, 0.5, 0.08, 0.4, 0.08, DARK], [0.95, -0.35, -0.3, 0.14, 0.14, 1.1, DARK]];

/** Circles the player with a searchlight and a gunner. Can be shot down. */
export class Helicopter {
  constructor(game, at) {
    this.g = game; this.pos = new THREE.Vector3(at.x, L.heli.height + 12, at.z); this.prev = this.pos.clone(); this.view = this.pos.clone(); this.vel = new THREE.Vector3();
    this.yaw = this.viewYaw = 0; this.health = L.heli.health; this.state = "fly"; this.t = 0; this.turn = rnd() * 6.28; this.light = new THREE.Vector3(at.x, 0, at.z); this.spots = false; this.look = 0; this.gone = false; this.spin = 0;
    this.gun = new Burst(L.heli.gun); this.col = this.capsule(); this.place();
  }
  capsule() { return this.g.physics.capsule(1.25, 3.2, ENEMY, this); }
  place() { this.col.setTranslation(this.pos); }
  get dead() { return this.state !== "fly"; }
  get hostile() { return true; }
  get firing() { return this.gun.firing; }
  get fireT() { return this.gun.fireT; } set fireT(n) { this.gun.fireT = n; }
  get shots() { return this.gun.shots; } set shots(n) { this.gun.shots = n; }
  get rest() { return this.gun.rest; } set rest(n) { this.gun.rest = n; }
  chest(out) { return out.copy(this.pos); }
  muzzle(out) { return out.set(0.95, -0.35, -0.9).applyAxisAngle(UP, this.yaw).add(this.pos); }
  /** Returns true if this brought it down. */
  hit(damage, dir, knock, style) {
    if (this.dead) return false;
    this.health -= damage; if (this.health > 0) return false;
    const g = this.g, p = g.player.pos, x = this.pos.x - p.x, z = this.pos.z - p.z, l = Math.hypot(x, z) || 1;
    // Comes down away from the player, and inside the map
    this.state = "fall"; this.t = 0; this.gun.fireT = -1; const k = Math.abs(this.pos.x + x / l * 30) > SIZE - 25 || Math.abs(this.pos.z + z / l * 30) > SIZE - 25 ? 0.3 : 1;
    this.vel.set(x / l * 13 * k, 2, z / l * 13 * k);
    g.law.downed(this, style); return true;
  }

  step(dt) {
    const g = this.g, law = g.law, p = g.player; this.prev.copy(this.pos); this.t += dt;
    if (this.state === "fall") {
      this.vel.y -= 9 * dt; this.pos.addScaledVector(this.vel, dt); this.yaw += 7 * dt;
      if (this.pos.y < 1.2 || g.physics.ray(this.pos, { x: 0, y: -1, z: 0 }, 1.2)) { g.explosion(this.pos, false, null, 1); this.state = "gone"; }
      return this.place();
    }
    if (!law.stars || law.stars < 5) this.state = "leave"; else if (this.state === "leave") this.state = "fly";
    if (this.state === "leave") {
      b.set(this.pos.x, 0, this.pos.z).normalize(); if (!b.lengthSq()) b.x = 1;
      this.vel.lerp(b.multiplyScalar(20).setY(4), damp(1, dt)); this.pos.addScaledVector(this.vel, dt); this.yaw += wrapAngle(yawOf(this.vel.x, this.vel.z) - this.yaw) * damp(2, dt); this.gun.fireT = -1; this.spots = false;
      if (Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) > 260 || this.t > 30 && !g.inView(this.pos.x, this.pos.z)) this.state = "gone";
      return this.place();
    }
    const on = law.seen, who = p.car || p; this.turn += dt * 0.28;
    // The light follows what it can see, or sweeps the search area
    if (on) b.copy(who.pos); else { const r = Math.min(law.radius * 0.45, law.unseen * 4); b.set(law.known.x + Math.cos(this.turn * 2.3) * r, 0, law.known.z + Math.sin(this.turn * 1.7) * r); }
    this.light.lerp(b, damp(on ? 4 : 0.8, dt));
    if ((this.look -= dt) <= 0) { this.look = 0.15; this.spots = !p.dead && Math.hypot(this.light.x - p.pos.x, this.light.z - p.pos.z) < L.heli.light && g.physics.clear(this.pos, p.chest(a)); }
    const centre = on ? who.pos : law.known, x = centre.x + Math.cos(this.turn) * L.heli.circle, z = centre.z + Math.sin(this.turn) * L.heli.circle;
    a.set(x - this.pos.x, L.heli.height - this.pos.y, z - this.pos.z); const d = a.length(); a.multiplyScalar(Math.min(L.heli.speed, d * 1.2) / (d || 1));
    this.vel.lerp(a, damp(2, dt)); this.pos.addScaledVector(this.vel, dt);
    this.yaw += wrapAngle(yawOf(centre.x - this.pos.x, centre.z - this.pos.z) - this.yaw) * damp(2.5, dt); this.place();
    const may = on && this.spots && g.mayFire(this);
    this.gun.step(dt, may, () => g.on.warn(this), () => shootAt(g, this, this.muzzle(new THREE.Vector3()), p, L.heli.gun));
  }
  render(alpha, dt, out) {
    this.view.lerpVectors(this.prev, this.pos, alpha); this.viewYaw += wrapAngle(this.yaw - this.viewYaw) * damp(14, dt); this.spin += dt * 24;
    const tilt = clamp(Math.hypot(this.vel.x, this.vel.z) * 0.012, 0, 0.3) * (this.dead ? 2 : 1);
    q.setFromEuler(new THREE.Euler(-tilt, this.viewYaw, this.dead ? 0.5 : 0, "YXZ")); m.compose(this.view, q, ONE);
    for (const [x, y, z, w, h, d, c] of SHAPE) out.boxes.add(m2.makeScale(w, h, d).setPosition(x, y, z).premultiply(m), c);
    for (const t of [0, Math.PI / 2]) out.boxes.add(m2.compose(a.set(0, 1.25, 0), q.setFromAxisAngle(UP, this.spin + t), s.set(8.4, 0.05, 0.28)).premultiply(m), DARK);
    out.boxes.add(m2.compose(a.set(0.15, 0.85, 4.6), q.setFromAxisAngle(X, this.spin * 1.3), s.set(0.05, 1.5, 0.14)).premultiply(m), DARK);
    out.glow.add(m2.makeScale(0.34, 0.2, 0.34).setPosition(0, -0.85, -1.5).premultiply(m), LAMP);
  }
}
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1), m2 = new THREE.Matrix4();
