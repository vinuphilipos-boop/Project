import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, yawOf } from "../core/util.js";
import { STATIC, VEHICLE } from "../physics/world.js";
import { SIZE } from "../world/town.js";
import { wet, LAKE } from "../world/country.js";
import { nearestRoad } from "../world/roads.js";
import { MODELS, TYRE, HUB, BURNT } from "./models.js";

const D = T.driving, UP = new THREE.Vector3(0, 1, 0);
const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), s = new THREE.Vector3();
const AXX = new THREE.Vector3(1, 0, 0), AXZ = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);

/** A drivable vehicle. Driver is "player", a traffic driver object, or null. */
export class Vehicle {
  constructor(game, type, at, paint) {
    this.g = game; this.type = type; this.k = T.vehicles[type]; this.paint = paint;
    Object.assign(this, game.physics.vehicle(this.k, this));
    this.pos = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.view = new THREE.Vector3();
    this.rot = new THREE.Quaternion(); this.prevRot = new THREE.Quaternion(); this.viewRot = new THREE.Quaternion();
    this.vel = new THREE.Vector3(); this.fwd = new THREE.Vector3(0, 0, -1); this.right = new THREE.Vector3(1, 0, 0); this.up = new THREE.Vector3(0, 1, 0);
    this.driver = null; this.unit = null; this.police = type === "cruiser" || type === "van"; this.health = 100; this.burn = -1; this.wreck = 0; this.credit = 0; this.rollOn = 0;
    this.throttle = 0; this.steer = 0; this.turn = 0; this.hand = false; this.skid = 0;
    this.spin = 0; this.lean = 0; this.stuck = 0; this.still = 0; this.asleep = false; this.rail = false; this.air = 0; this.born = 0;
    this.place(at.x, at.z, at.yaw);
  }
  get speed() { return this.vel.length(); }
  get forward() { return this.vel.dot(this.fwd); }
  get kmh() { return Math.round(Math.hypot(this.vel.x, this.vel.z) * 3.6); }
  get yaw() { return yawOf(this.fwd.x, this.fwd.z); }
  get usable() { return !this.wreck && this.burn < 0; }
  get canRight() { return this.stuck > D.stuck && this.usable; }

  place(x, z, yaw, y = 0) {
    const t = { x, y: y + this.k.h / 2 + 0.44, z }, r = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    this.body.setTranslation(t, true); this.body.setRotation(r, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.pos.copy(t); this.prev.copy(t); this.rot.copy(r); this.prevRot.copy(r); this.view.copy(t); this.viewRot.copy(r); this.vel.set(0, 0, 0);
    this.axes(); this.still = 0; this.asleep = false; this.stuck = 0;
  }
  /** Back in the world after having been removed, for a rewind. */
  rebuild() { Object.assign(this, this.g.physics.vehicle(this.k, this)); this.gone = false; this.quick = undefined; this.body.setEnabled(!this.rail); }
  axes() { this.fwd.set(0, 0, -1).applyQuaternion(this.rot); this.right.set(1, 0, 0).applyQuaternion(this.rot); this.up.set(0, 1, 0).applyQuaternion(this.rot); }
  local(x, y, z, out) { return out.set(x, y, z).applyQuaternion(this.rot).add(this.pos); }

  // ---- Before the physics step: springs, engine, steering ------------------
  before(dt) {
    this.credit = Math.max(0, this.credit - dt); this.born += dt;
    if (this.rail) return;
    if (this.asleep) { if (this.body.isSleeping()) return; this.asleep = false; this.still = 0; }
    this.body.wakeUp();
    const quick = this.vel.lengthSq() > 400; // extra checks against passing through walls, only when it could happen
    if (quick !== this.quick) { this.quick = quick; this.body.enableCcd(quick); }
    const k = this.k, w = this.wheels, v = this.forward, dead = this.wreck || this.burn === 0;
    let go = this.driver && !dead ? this.throttle : 0;
    if (this.rollOn > 0) { this.rollOn -= dt; go = 0.5; }
    let force = 0, brake = 0;
    if (go > 0.05) { if (v < -1.5) brake = k.brake; else force = go * k.accel * clamp(1.08 - v / k.top, 0, 1); }
    else if (go < -0.05) { if (v > 1.5) brake = -go * k.brake; else force = go * k.accel * 0.65 * clamp(1 + v / 9, 0, 1); }
    else brake = this.driver === "player" || this.rollOn > 0 ? 0.9 : this.driver ? 2 : this.credit > 0 ? 1.6 : 6;
    // Steer only as far as the tyres can hold at this speed; the handbrake asks for a bit more
    const limit = Math.min(k.steer, Math.atan((k.r - k.f) * k.corner * (this.hand ? 1.6 : 1) / Math.max(1, v * v)));
    this.turn += ((this.driver ? this.steer : 0) * limit - this.turn) * damp(9, dt);
    const hand = this.hand && this.driver;
    let down = 0;
    for (let i = 0; i < 4; i++) {
      const rear = i > 1;
      if (w.wheelIsInContact(i)) down++;
      w.setWheelSteering(i, rear ? 0 : -this.turn);
      w.setWheelEngineForce(i, rear || !k.bike ? -force * k.mass / (k.bike ? 2 : 4) : 0);
      w.setWheelBrake(i, (brake + (hand && rear ? 14 : 0)) * k.mass * dt / 4);
      w.setWheelFrictionSlip(i, hand && rear ? k.slide : k.grip);
      w.setWheelSideFrictionStiffness(i, hand && rear ? 0.1 : 0.9);
    }
    this.down = down;
    this.air = down ? 0 : this.air + dt;
    // Help it stay the right way up: bikes always, cars mostly in the air
    const av = this.body.angvel(), roll = Math.asin(clamp(this.right.y, -1, 1)), pitch = Math.asin(clamp(this.fwd.y, -1, 1));
    if (!this.wreck && (k.bike || !down)) {
      const turn = { x: av.x, y: av.y, z: av.z };
      const along = a.set(av.x, av.y, av.z).dot(this.fwd), nose = a.dot(this.right);
      const fixR = (roll * (k.bike ? 9 : 2.5) - along) * damp(k.bike ? 16 : 3, dt), fixP = down ? 0 : (-pitch * 1.5 - 0.15 - nose) * damp(2.5, dt);
      for (const c of ["x", "y", "z"]) turn[c] += this.fwd[c] * fixR + this.right[c] * fixP;
      this.body.setAngvel(turn, true);
    }
    else if (Math.abs(av.y) > 2) this.body.setAngvel({ x: av.x, y: Math.sign(av.y) * 2, z: av.z }, true); // drifts swing round, not spin
    this.g.physics.springs(w);
    const side = this.vel.dot(this.right);
    this.skid = down > 2 ? Math.abs(side) : 0;
    this.body.applyImpulse(a.copy(UP).multiplyScalar(-Math.min(30, Math.abs(v)) * 0.12 * k.mass * dt * (down ? 1 : 0)), false);
    const deep = this.pos.y < 1.5 ? wet(this.pos.x, this.pos.z) / LAKE.depth : 0;
    if (deep) this.body.applyImpulse(a.set(this.vel.x, 0, this.vel.z).multiplyScalar(-T.water.drag * deep * k.mass * dt), false);
    this.lean += ((k.bike ? clamp(this.turn * v * 0.13, -0.65, 0.65) : 0) - this.lean) * damp(7, dt);
    this.was = this.was || new THREE.Vector3(); this.was.copy(this.body.linvel());

    // Parked and settled: let it sleep until something hits it
    this.still = !this.driver && this.speed < 0.15 && down > 2 ? this.still + dt : 0;
    if (this.still > 0.6) { this.asleep = true; this.body.sleep(); }
    const trying = this.driver === "player" && Math.abs(go) > 0.3 && this.speed < 0.6, tipped = this.up.y < 0.35 && this.speed < 1.5;
    this.stuck = trying || tipped ? this.stuck + dt : 0;
  }

  // ---- After it: read the result, crashes, people in the way ---------------
  after(dt) {
    if (!this.rail) { this.prev.copy(this.pos); this.prevRot.copy(this.rot); } // traffic far away moves itself
    if (this.wreck) this.wreck += dt;
    if (this.burn > 0 && (this.burn -= dt) <= 0) { this.burn = 0; this.explode(); }
    if (this.rail) return;
    if (this.asleep) { if (this.body.isSleeping()) return; this.asleep = false; this.still = 0; this.was?.set(0, 0, 0); } // something just hit it
    this.pos.copy(this.body.translation()); this.rot.copy(this.body.rotation()); this.vel.copy(this.body.linvel());
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z + this.rot.x)) { const r = nearestRoad(this.g.player.pos); return this.place(r.x, r.z, r.yaw); }
    this.axes();
    if (this.pos.y < -3 || Math.abs(this.pos.x) > SIZE || Math.abs(this.pos.z) > SIZE) { const r = nearestRoad(this.pos); return this.place(r.x, r.z, r.yaw); }
    if (this.was && this.born > 1) {
      const dx = this.vel.x - this.was.x, dz = this.vel.z - this.was.z, dy = Math.max(0, this.vel.y - this.was.y - 7);
      const blow = Math.hypot(dx, dz, dy);
      if (blow > D.crash) this.crashed(blow, this.was);
    }
    this.sweep();
  }
  crashed(blow, was) {
    this.g.on.crash(this, blow);
    this.damage((blow - D.crash) * D.crashDamage * (this.driver && this.driver !== "player" ? 0.5 : 1));
    if (this.driver !== "player") return;
    const p = this.g.player;
    if (this.k.bike && blow > D.throwAt) return p.thrown(this, was, (blow - D.throwAt) * 3 + 8);
    if (blow > D.hurtAt) p.hurt((blow - D.hurtAt) * D.hurt, null, true);
  }
  damage(n, byPlayer = false) {
    if (this.wreck || n <= 0 || this.driver === "player" && this.g.scenes.active) return;
    if (byPlayer) { this.credit = Math.max(this.credit, D.credit); if (this.police && this.driver && this.driver !== "player") this.g.law.crime("assault", this.pos, this.driver); }
    this.health = Math.max(0, this.health - n / this.k.armour);
    if (!this.health && this.burn < 0) { this.burn = D.burn; this.g.on.fire(this); }
  }
  explode() {
    if (this.wreck) return;
    this.wreck = 0.001; this.health = 0; this.burn = 0;
    const d = this.driver, crew = d?.crew || 0; this.driver = null;
    if (d && d !== "player") d.lost?.();
    if (d === "player") this.g.player.blownOut(this);
    this.g.explosion(this.pos, this.credit > 0 || d === "player", this);
    if (crew && this.credit > 0) this.g.law.crime("cop", this.pos);
    if (!this.rail) { this.body.applyImpulse({ x: 0, y: this.k.mass * 7, z: 0 }, true); this.body.setAngvel({ x: 2.5, y: 1, z: 2 }, true); this.asleep = false; }
  }

  /** How far a point is inside the hull, in its own axes. Null if outside. */
  touching(p, radius, height = 1.7) {
    a.set(p.x - this.pos.x, p.y + height / 2 - this.pos.y, p.z - this.pos.z);
    if (a.lengthSq() > 16) return null;
    const x = a.dot(this.right), z = -a.dot(this.fwd), y = a.dot(this.up), hx = this.k.w / 2 + radius, hz = this.k.l / 2 + radius;
    if (Math.abs(x) > hx || Math.abs(z) > hz || Math.abs(y) > height / 2 + 0.5) return null;
    const px = hx - Math.abs(x), pz = hz - Math.abs(z);
    return px < pz ? b.copy(this.right).multiplyScalar(Math.sign(x) || 1).setY(0).normalize().multiplyScalar(px) : b.copy(this.fwd).multiplyScalar(-(Math.sign(z) || 1)).setY(0).normalize().multiplyScalar(pz);
  }
  /** Push people out of the way, or knock them flying. */
  sweep() {
    const g = this.g, fast = this.speed > 1;
    const meet = (who, radius, height, struck) => {
      const out = this.touching(who.pos, radius, height);
      if (!out) return;
      const l = out.length() || 1, n = { x: out.x / l, z: out.z / l };
      const towards = this.vel.x * n.x + this.vel.z * n.z;
      if (fast && struck && Math.max(towards, this.speed * 0.6) > D.ram && struck(n, this.speed)) return;
      who.shift(out.x, out.z);
    };
    for (const t of g.thugs) if (!t.dead) meet(t, T.thug.radius, t.height, (n, v) => {
      if (t.rammed > 0 || t.cop && this.unit) return false; // police don't run over their own
      t.rammed = 0.5;
      return t.hit(v * D.ramDamage, a.copy(this.vel).addScaledVector(b.set(n.x, 0, n.z), 3).normalize(), Math.min(15, 4 + v * 0.5), this.credit > 0 || this.driver === "player" ? "ram" : null);
    });
    for (const c of g.crowd.list) if (c.near) meet(c, 0.3, 1.7, (n, v) => { if (this.unit) return false; g.crowd.down(c, this.vel, Math.min(14, 4 + v * 0.45), this.driver === "player" || this.credit > 0); return true; });
    const p = g.player;
    if (!p.car && !p.dead && !p.leapt && p.state !== "enter") meet(p, T.player.radius, p.height, (n, v) => {
      if (p.struck > 0) return false;
      p.struck = 0.8; p.hurt(v * 3, this.pos); p.vel.set(this.vel.x * 0.8, 4, this.vel.z * 0.8);
      if (!p.dead && p.state === "move") { p.grounded = false; p.setLow(true); p.set("stumble"); }
      return true;
    });
  }
  /** Tip it back onto its wheels, or free it from whatever it's wedged in. */
  setRight() {
    const flat = this.up.y > 0.7, yaw = this.yaw;
    if (flat) { const r = nearestRoad(this.pos); if (Math.hypot(r.x - this.pos.x, r.z - this.pos.z) < 30) return this.place(r.x, r.z, r.yaw); }
    this.place(this.pos.x, this.pos.z, yaw, Math.max(0, this.pos.y - this.k.h) + 0.5);
  }

  /** Far from the player, traffic glides along its lane without physics. */
  setRail(on) {
    if (on === this.rail) return;
    this.rail = on;
    if (on) return this.body.setEnabled(false);
    const v = this.vel.clone(), yaw = this.yaw;
    this.body.setEnabled(true); this.place(this.pos.x, this.pos.z, yaw);
    this.body.setLinvel(v, true); this.vel.copy(v); this.born = 0;
  }

  // ---- Looks --------------------------------------------------------------
  interpolate(alpha) { this.view.lerpVectors(this.prev, this.pos, alpha); this.viewRot.slerpQuaternions(this.prevRot, this.rot, alpha); }
  render(dt, out) {
    const k = this.k, hurt = this.wreck ? 1 : 1 - this.health / 100;
    this.spin = (this.spin + this.forward * dt / k.wheel) % (Math.PI * 2);
    q.copy(this.viewRot);
    if (k.bike) q.multiply(q2.setFromAxisAngle(AXZ, -this.lean));
    m.compose(this.view, q, ONE);
    for (const p of MODELS[this.type]) {
      const bent = Math.min(1, hurt * p.loose);
      a.copy(p.pos); q2.identity();
      if (bent > 0.1) { a.addScaledVector(p.shift, bent); q2.slerp(p.bend, bent); }
      m2.compose(a, q2, p.size).premultiply(m);
      (p.shape ? out.taper : out.boxes).add(m2, this.wreck ? BURNT : p.color || this.paint);
    }
    for (let i = k.bike ? 1 : 0; i < 4; i += k.bike ? 2 : 1) {
      const front = i < 2, len = this.rail || this.asleep ? 0.22 : clamp(this.wheels.wheelSuspensionLength(i) ?? 0.22, 0.05, 0.4);
      a.set(k.bike ? 0 : i % 2 ? k.x : -k.x, -k.h / 2 + 0.2 - len, front ? k.f : k.r);
      q2.setFromAxisAngle(UP, front ? -this.turn : 0);
      q2.multiply(q.setFromAxisAngle(AXX, -this.spin));
      m2.compose(a, q2, s.set(k.tyre, k.wheel, k.wheel)).premultiply(m); out.wheels.add(m2, TYRE);
      m2.compose(a, q2, s.set(k.tyre + 0.03, k.wheel * 0.5, k.wheel * 0.5)).premultiply(m); out.wheels.add(m2, this.wreck ? BURNT : HUB);
    }
  }
}
export const HULL = STATIC | VEHICLE;
