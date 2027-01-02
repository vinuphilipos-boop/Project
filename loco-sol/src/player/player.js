import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, lerp, wrapAngle, yawOf } from "../core/util.js";
import { PLAYER, STATIC, VEHICLE, POST } from "../physics/world.js";
import { Figure, POSES } from "../world/figure.js";
import { TOWN } from "../world/town.js";
import { wet, LAKE } from "../world/country.js";
import { settings } from "../core/settings.js";

const P = T.player;
const LOOK = { skin: "#b9794f", shirt: "#c8372d", trim: "#a32a22", trousers: "#2b3850", hair: "#1d1512", boots: "#4a2c1c", open: false };

const seatRot = new THREE.Quaternion(), leanRot = new THREE.Quaternion(), AXIS_Z = new THREE.Vector3(0, 0, 1);

/** The player: every move is a state, stepped at a fixed rate. */
export class Player {
  constructor(game) {
    this.g = game;
    this.fig = new Figure({ role: "hero", ...LOOK });
    this.col = game.physics.capsule(P.radius, P.height, PLAYER, this);
    this.pos = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.safe = new THREE.Vector3(); this.view = new THREE.Vector3();
    this.reset();
  }
  reset() {
    const s = TOWN.start;
    this.health = P.health; this.sinceHurt = 99; this.still = 0;
    this.state = "move"; this.t = 0; this.time = 0; this.yaw = s.yaw; this.viewYaw = s.yaw; this.phase = 0;
    this.grounded = true; this.airT = 0; this.peak = 0; this.airDive = false; this.wantWall = 0;
    this.invuln = 0; this.grace = 0; this.rollWait = 0; this.stumbleAfter = 0;
    this.wall = null; this.usedWalls = new Set();
    this.punch = -1; this.punchT = 9; this.target = null; this.low = false;
    this.car = null; this.leapt = false; this.struck = 0; this.busted = false; this.col.setEnabled(true);
    this.vel.set(0, 0, 0);
    this.setLow(false, true);
    this.teleport(s.x, 0.02, s.z);
    this.safe.copy(this.pos);
  }
  /** Other clothes. Nothing given: the red shirt. */
  wear(look) { this.fig = new Figure({ role: "hero", ...LOOK, ...look, dye: look }); }
  get dead() { return this.state === "dead"; }
  get height() { return this.low ? P.lowHeight : P.height; }
  /** Busy states can't shoot, reload or punch. */
  get canShoot() { return !["roll", "mantle", "takedown", "stumble", "enter", "held", "dead"].includes(this.state); }
  get style() {
    if (this.leapt) return "leap";
    if (this.state === "dive" || this.state === "prone") return "dive";
    if (this.state === "flip" || this.state === "wallrun") return "wall";
    return "kill";
  }
  chest(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.68, this.pos.z); }

  teleport(x, y, z) {
    this.pos.set(x, y, z); this.prev.copy(this.pos); this.view.copy(this.pos);
    this.peak = y; this.place();
  }
  place() { this.col.setTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z }); }

  /** Shrink for dives and rolls. Standing up needs room: look for the nearest spot that has it. */
  setLow(low, force = false) {
    if (low === this.low && !force) return true;
    if (!low && !force && !this.g.physics.fits(this.pos, P.radius, P.height)) {
      const spot = this.nearby(this.pos);
      if (!spot) return false;
      this.pos.copy(spot);
    }
    this.low = low;
    this.g.physics.setHeight(this.col, P.radius, this.height);
    this.place();
    return true;
  }
  nearby(p) {
    const c = new THREE.Vector3(), eye = { x: p.x, y: p.y + 0.45, z: p.z };
    for (const r of [0.3, 0.6, 0.9])
      for (let i = 0; i < 8; i++) {
        c.set(p.x + Math.cos(i * Math.PI / 4) * r, p.y, p.z + Math.sin(i * Math.PI / 4) * r);
        // never through a wall, and never off an edge
        if (this.g.physics.fits(c, P.radius, P.height) && this.g.physics.clear(eye, { x: c.x, y: eye.y, z: c.z })
          && this.g.physics.ray({ x: c.x, y: eye.y, z: c.z }, { x: 0, y: -1, z: 0 }, 0.8)) return c;
      }
    return null;
  }

  set(state) { this.state = state; this.t = 0; if (state !== "dive" && state !== "prone") this.leapt = false; }
  /** Nudged by something solid, such as a car. */
  shift(x, z) {
    const r = this.g.physics.slide(this.col, { x, y: 0, z });
    this.pos.x += r.x; this.pos.z += r.z; this.place();
  }

  /** Where the sticks or keys point, in the world. */
  wish() {
    const m = this.g.input.move(), y = this.g.cam.yaw, s = Math.sin(y), c = Math.cos(y);
    return { x: m.x * c - m.y * s, z: -m.x * s - m.y * c, l: Math.hypot(m.x, m.y) };
  }

  hurt(amount, from, fatal = false) {
    if (this.dead || this.g.scenes?.active || this.grace > 0 || (!fatal && this.invuln > 0)) return;
    this.health -= amount; this.sinceHurt = 0;
    this.g.on.hurt(amount, from);
    if (this.health <= 0) this.die(from);
  }
  /** An officer has hold of you. */
  hold() { this.vel.set(0, 0, 0); this.set("held"); this.g.slow.end(); }
  held(dt) { this.vel.x = this.vel.z = 0; this.glide(dt); }
  die(from) {
    if (!this.busted) this.health = 0;
    if (this.target) { this.target.release(); this.target = null; }
    this.set("dead");
    if (this.car) { this.car.driver = null; this.g.slow.end(); return this.g.on.playerDown(); } // the car rolls to a stop
    if (this.busted) { this.vel.set(0, 0, 0); this.g.slow.end(); return this.g.on.playerDown(); }
    this.setLow(true);
    const d = from ? new THREE.Vector3().subVectors(this.pos, from).setY(0).normalize() : new THREE.Vector3();
    this.vel.set(d.x * 5, 4, d.z * 5);
    this.g.slow.end();
    this.g.on.playerDown();
  }

  // ---- One fixed step ---------------------------------------------------
  step(dt) {
    const I = this.g.input, w = this.wish();
    this.prev.copy(this.pos);
    this.t += dt; this.time += dt; this.punchT += dt; this.sinceHurt += dt;
    this.invuln = Math.max(0, this.invuln - dt); this.grace = Math.max(0, this.grace - dt); this.struck = Math.max(0, this.struck - dt);
    this.rollWait = Math.max(0, this.rollWait - dt);
    this.wantWall = Math.max(0, this.wantWall - dt);
    if (!this.dead && this.health < P.regenTo && this.sinceHurt > P.regenDelay)
      this.health = Math.min(P.regenTo, this.health + P.regenRate * dt);

    if (this.dead) this.fallen(dt); else this[this.state](dt, w, I);

    if (this.car) return;
    this.still = Math.hypot(this.pos.x - this.prev.x, this.pos.z - this.prev.z) < 0.02 ? this.still + dt : 0;
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z) || this.pos.y < -5) {
      this.vel.set(0, 0, 0);
      this.teleport(this.safe.x, this.safe.y, this.safe.z);
    } else if (this.grounded && this.state === "move" && !this.low) this.safe.copy(this.pos);
  }

  /** Apply velocity, slide along what's in the way, and deal with landing. */
  glide(dt, gravity = T.gravity) {
    const stick = this.grounded && this.vel.y <= 0;
    this.vel.y = stick ? -2 : Math.max(-40, this.vel.y - gravity * dt);
    const want = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt };
    const r = this.g.physics.slide(this.col, want, { ground: stick, mask: this.leapt ? STATIC | POST : STATIC | POST | VEHICLE });
    const up = stick && Math.hypot(want.x, want.z) > 0.005 && Math.hypot(r.x, r.z) < Math.hypot(want.x, want.z) * 0.3 && r.y < 0.05 && this.g.physics.stepUp(this.pos, want.x, want.z, P.radius, this.height);
    if (up) { this.pos.copy(up); r.normals = []; r.grounded = true; }
    else { this.pos.x += r.x; this.pos.y += r.y; this.pos.z += r.z; }
    if (this.vel.y <= 0) { // squeezed into a corner the engine can let feet sink: put them back on the floor
      const f = this.g.physics.ray({ x: this.pos.x, y: this.pos.y + 0.45, z: this.pos.z }, { x: 0, y: -1, z: 0 }, 0.44);
      if (f && f.normal.y > 0.7) { this.pos.y += 0.46 - f.t; r.grounded = true; }
    }
    if (want.y > 0 && r.y < want.y * 0.5) this.vel.y = Math.min(0, this.vel.y);
    r.blocked = 0; // speed lost to a wall
    // Lose the speed that a wall absorbed, so nobody jogs on the spot
    for (const n of r.normals) {
      if (Math.abs(n.y) > 0.5) continue;
      const into = want.x * n.x + want.z * n.z, got = r.x * n.x + r.z * n.z;
      if (Math.abs(got) > Math.abs(into) * 0.5) continue; // stepped up or slid past
      const k = this.vel.x * n.x + this.vel.z * n.z;
      r.blocked = Math.max(r.blocked, Math.abs(k));
      this.vel.x -= n.x * k; this.vel.z -= n.z * k;
    }
    const was = this.grounded;
    this.grounded = r.grounded && this.vel.y <= 0;
    if (this.grounded) {
      this.airT = 0; this.airDive = false;
      if (!was) this.land();
      this.peak = this.pos.y;
      this.usedWalls.clear();
    } else {
      if (was && this.vel.y < 0) this.vel.y = 0; // walked off an edge
      this.airT += dt;
      this.peak = Math.max(this.peak, this.pos.y);
    }
    this.place();
    return r;
  }
  land() {
    const fall = this.peak - this.pos.y;
    const soft = this.state === "dive" || this.state === "roll" || this.g.input.peek("roll");
    if (fall > 0.6) this.g.on.land(fall, this.pos);
    if (fall > P.fallSafe && !this.dead) {
      const hit = (fall - P.fallSafe) / (P.fallLethal - P.fallSafe) * P.health;
      this.hurt(soft ? hit / 2 : hit, null, true);
    }
    if (!this.dead && (this.state === "flip" || this.state === "move")) this.g.slow.end();
  }

  steer(dt, w, top) {
    const a = (this.grounded ? P.accel : P.airAccel) * dt;
    const dx = w.x * top - this.vel.x, dz = w.z * top - this.vel.z, l = Math.hypot(dx, dz);
    if (!this.grounded && w.l < 0.1) return; // keep momentum in the air
    const k = l > a ? a / l : 1;
    this.vel.x += dx * k; this.vel.z += dz * k;
  }

  // ---- States -------------------------------------------------------------
  move(dt, w, I) {
    if (this.low) this.setLow(false); // still under something: keep trying
    const sprint = I.sprint() && w.l > 0.5 && !this.low && !I.is("focus");
    const top = (this.low ? P.lowSpeed : I.is("focus") ? P.focusSpeed : sprint ? P.sprint : P.run) * (this.pos.y < 0.3 ? 1 - T.water.slow * wet(this.pos.x, this.pos.z) / LAKE.depth : 1);
    const punching = this.punchT < 0.22 && this.grounded;
    if (punching) { this.vel.x *= 0.8; this.vel.z *= 0.8; } else this.steer(dt, w, top);

    if (!this.low) {
      if (I.take("dive") && this.startDive(w)) return;
      if (this.grounded && this.rollWait <= 0 && I.take("roll")) return this.startRoll(w);
      if (I.take("use") && this.tryEnter()) return;
      if (I.take("melee") && this.startMelee()) return;
      if (I.peek("jump")) {
        if (this.grounded || this.airT < P.coyote) {
          I.take("jump"); this.wantWall = 0.45;
          if (this.tryMantle(w, T.mantle.max)) return;
          this.vel.y = P.jump; this.grounded = false; this.airT = P.coyote;
          this.g.on.jump();
        } else { I.take("jump"); this.wantWall = 0.3; }
      }
      if (!this.grounded) {
        if (w.l > 0.3 && (this.wantWall > 0 || I.is("jump")) && this.vel.y < 5 && this.tryMantle(w, T.mantle.airMax)) return;
        if ((this.wantWall > 0 || I.is("jump")) && I.sprint() && w.l > 0.3 && this.tryWall(w)) return;
      }
    }
    this.glide(dt);
    const moving = Math.hypot(this.vel.x, this.vel.z);
    if (this.g.weapons.aiming) this.yaw = this.g.cam.yaw;
    else if (moving > 0.6) this.yaw = yawOf(this.vel.x, this.vel.z);
    this.phase += moving * dt * 1.75 * (this.vel.x * -Math.sin(this.yaw) + this.vel.z * -Math.cos(this.yaw) < -0.5 ? -1 : 1);
  }

  startRoll(w) {
    const y = w.l > 0.2 ? yawOf(w.x, w.z) : this.yaw;
    this.yaw = y;
    this.vel.set(-Math.sin(y) * T.roll.speed, this.vel.y, -Math.cos(y) * T.roll.speed);
    this.invuln = Math.max(this.invuln, T.roll.invuln);
    this.setLow(true); this.set("roll"); this.g.on.did("roll");
  }
  roll(dt) {
    this.glide(dt);
    if (this.t >= T.roll.time) { this.rollWait = T.roll.cooldown; this.setLow(false); this.set("move"); }
  }

  startDive(w) {
    if (!this.grounded && this.airDive) return false; // one dive per time in the air
    let x = -Math.sin(this.yaw), z = -Math.cos(this.yaw);
    if (w.l > 0.2) { x = w.x / w.l; z = w.z / w.l; }
    const wasAir = !this.grounded;
    this.airDive = wasAir;
    const aim = this.g.cam.yaw;
    // Diving away from where you're looking: go backwards, facing the trouble
    this.diveBack = x * -Math.sin(aim) + z * -Math.cos(aim) < -0.3;
    this.yaw = this.diveBack ? yawOf(-x, -z) : yawOf(x, z);
    this.vel.set(x * T.dive.speed, wasAir ? Math.max(this.vel.y, 2.5) : T.dive.up, z * T.dive.speed);
    this.grounded = false; this.airT = 1; this.airDive = true;
    this.setLow(true); this.set("dive");
    this.g.slow.trigger(); this.g.on.did("dive");
    return true;
  }
  dive(dt) {
    const r = this.glide(dt, T.dive.gravity);
    if (this.dead) return;
    if (r.blocked > T.dive.speed * 0.6) { // head-on; a glancing touch just slides along
      this.vel.x = this.vel.z = 0;
      this.g.slow.end(); this.g.on.bump(this.pos);
      return this.set("stumble");
    }
    if (this.grounded) { this.g.slow.end(); this.set("prone"); }
  }
  prone(dt, w, I) { // slide to a stop, or roll straight out of it
    this.vel.x *= 1 - 5 * dt; this.vel.z *= 1 - 5 * dt;
    this.glide(dt);
    if (this.dead) return;
    if (this.grounded && I.take("roll")) return this.startRoll(w);
    if (this.t >= T.dive.prone) { this.setLow(false); this.set("move"); }
  }
  stumble(dt) {
    if (this.grounded) { this.vel.x *= 1 - 6 * dt; this.vel.z *= 1 - 6 * dt; }
    this.glide(dt);
    if (this.dead) return;
    if (this.t >= T.dive.stumble && this.grounded) { this.setLow(false); this.set("move"); }
  }

  /** A wall worth running on: upright, big enough, not used since the last landing. */
  findWall(dx, dz, reach = P.radius + T.wall.reach) {
    const h = this.g.physics.ray({ x: this.pos.x, y: this.pos.y + 1, z: this.pos.z }, { x: dx, y: 0, z: dz }, reach);
    if (!h || !h.box || h.box.plain || Math.abs(h.normal.y) > 0.17) return null;
    const along = Math.abs(h.normal.x) > 0.5 ? h.box.d : h.box.w;
    if (h.box.h < T.wall.minSize || along < T.wall.minSize) return null;
    return { n: { x: h.normal.x, z: h.normal.z }, t: h.t, key: `${h.box.x},${h.box.z},${Math.round(h.normal.x)},${Math.round(h.normal.z)}` };
  }
  tryWall(w) {
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const dx = w.x / w.l, dz = w.z / w.l;
    let best = null;
    for (const a of [0, 0.8, -0.8, 1.57, -1.57]) {
      const c = Math.cos(a), s = Math.sin(a);
      const h = this.findWall(dx * c - dz * s, dx * s + dz * c);
      if (h && !this.usedWalls.has(h.key) && (!best || h.t < best.t)) best = h;
    }
    if (!best) return false;
    const into = -(dx * best.n.x + dz * best.n.z); // 1 = straight at it
    if (into < -0.15) return false;
    const up = into > 0.75;
    if (!up && speed < T.wall.minSpeed) return false;
    const tx = -best.n.z, tz = best.n.x, side = Math.sign(tx * dx + tz * dz) || 1;
    this.wall = { ...best, up, tx: tx * side, tz: tz * side, y0: this.pos.y };
    this.usedWalls.add(best.key);
    this.peak = this.pos.y; this.grounded = false;
    this.vel.y = up ? T.wall.upSpeed : Math.max(1.6, Math.min(3, this.vel.y));
    this.set("wallrun"); this.g.on.did("wallrun");
    return true;
  }
  wallrun(dt, w, I) {
    const W = this.wall, n = W.n;
    if (I.take("jump")) return this.startFlip();
    if (I.peek("dive")) { I.take("dive"); this.airDive = false; if (this.startDive({ x: n.x, z: n.z, l: 1 })) return; }
    if (W.up) {
      this.vel.set(-n.x * 1.5, T.wall.upSpeed, -n.z * 1.5);
      this.yaw = yawOf(-n.x, -n.z);
      if (this.t > 0.08 && this.tryMantle({ x: -n.x, z: -n.z, l: 1 }, T.mantle.airMax)) return;
    } else {
      this.vel.set(W.tx * T.wall.speed - n.x, this.vel.y, W.tz * T.wall.speed - n.z);
      this.yaw = yawOf(W.tx, W.tz);
    }
    this.phase += T.wall.speed * dt * 1.9;
    const r = this.glide(dt, W.up ? 0 : T.wall.gravity);
    if (this.grounded) return this.set("move");
    const along = r.x * W.tx + r.z * W.tz;
    const climbed = this.pos.y - W.y0;
    const over = W.up ? climbed >= T.wall.upMax || r.y < 0.01 || this.t > 1 : this.t >= T.wall.time || along < T.wall.speed * dt * 0.4;
    if (over || !this.findWall(-n.x, -n.z)) {
      if (W.up) this.vel.y = Math.min(this.vel.y, 2);
      this.set("move"); this.wantWall = 0;
    }
  }
  startFlip() {
    const n = this.wall.n;
    const k = this.wall.up ? 0 : 0.45;
    this.vel.set(n.x * T.wall.flipOut + this.wall.tx * T.wall.speed * k, T.wall.flipUp, n.z * T.wall.flipOut + this.wall.tz * T.wall.speed * k);
    this.yaw = yawOf(-n.x, -n.z);
    this.airDive = false; this.airT = 1;
    this.set("flip"); this.g.slow.trigger(); this.g.on.did("wallflip");
  }
  flip(dt, w, I) {
    if (this.t > 0.25) {
      if (I.take("dive") && this.startDive(w)) return;
      if (I.peek("jump")) { I.take("jump"); this.wantWall = 0.3; }
      if (this.wantWall > 0 && w.l > 0.3 && I.sprint() && this.tryWall(w)) return;
    }
    this.steer(dt, { x: w.x, z: w.z, l: w.l * 0.99 }, P.run);
    this.glide(dt, T.wall.flipGravity);
    if (this.grounded && !this.dead) this.set("move");
  }

  /** Pull up onto a ledge in front, if there's room on top. */
  tryMantle(w, max) {
    if (w.l < 0.2) return false;
    const d = { x: w.x / w.l, y: 0, z: w.z / w.l }, ph = this.g.physics, p = this.pos;
    let h = null;
    for (const y of [0.3, 0.9, 1.5]) if ((h = ph.ray({ x: p.x, y: p.y + y, z: p.z }, d, P.radius + 0.55))) break;
    if (!h || Math.abs(h.normal.y) > 0.3 || d.x * h.normal.x + d.z * h.normal.z > -0.5) return false;
    const over = { x: h.point.x - h.normal.x * 0.4, y: p.y + max + 0.1, z: h.point.z - h.normal.z * 0.4 };
    if (!ph.clear({ x: p.x, y: over.y, z: p.z }, over)) return false;
    if (!ph.clear({ x: p.x, y: p.y + 0.5, z: p.z }, { x: p.x, y: over.y, z: p.z })) return false;
    const top = ph.ray(over, { x: 0, y: -1, z: 0 }, max + 0.1);
    if (!top || top.normal.y < 0.7 || top.t < 0.02) return false;
    const rise = top.point.y - p.y;
    if (rise < T.mantle.min || rise > max) return false;
    const to = new THREE.Vector3(over.x, top.point.y + 0.03, over.z);
    if (!ph.fits(to, P.radius, P.height)) return false;
    this.ledge = { from: p.clone(), to, time: T.mantle.time * clamp(rise / 1.4, 0.6, 1.3) };
    this.yaw = yawOf(-h.normal.x, -h.normal.z);
    this.vel.set(0, 0, 0); this.peak = to.y; this.grounded = false;
    this.set("mantle"); this.g.on.did("mantle");
    return true;
  }
  mantle() {
    const { from, to, time } = this.ledge, k = clamp(this.t / time, 0, 1);
    const up = clamp(k / 0.65, 0, 1), over = clamp((k - 0.5) / 0.5, 0, 1);
    this.pos.set(lerp(from.x, to.x, over), lerp(from.y, to.y, up), lerp(from.z, to.z, over));
    this.place();
    if (k >= 1) { this.grounded = true; this.airDive = false; this.usedWalls.clear(); this.set("move"); }
  }

  // ---- Close combat -------------------------------------------------------
  finishable() {
    if (!this.grounded || this.state !== "move" || this.low) return null;
    let best = null, near = T.takedown.range;
    for (const e of this.g.thugs) {
      if (!e.finishable) continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      if (d < near && Math.abs(e.pos.y - this.pos.y) < 0.8) { near = d; best = e; }
    }
    return best;
  }
  startMelee() {
    const e = this.finishable();
    if (e) {
      this.target = e; e.hold();
      this.invuln = Math.min(T.takedown.immune, T.takedown.time + 0.2);
      this.vel.set(0, 0, 0);
      this.yaw = yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      this.hitDone = false; this.set("takedown");
      return true;
    }
    if (this.punchT < T.melee.gap) return false;
    this.punch = this.punchT < T.melee.window ? (this.punch + 1) % 3 : 0;
    this.punchT = 0;
    // Step towards whoever is closest and roughly in front
    let best = null, near = T.melee.range + 0.8;
    for (const t of this.g.thugs) {
      if (t.dead) continue;
      const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < near && Math.abs(t.pos.y - this.pos.y) < 1 && (d < 1 || (dx * -Math.sin(this.yaw) + dz * -Math.cos(this.yaw)) / d > T.melee.arc)) { near = d; best = t; }
    }
    if (best) {
      const dx = best.pos.x - this.pos.x, dz = best.pos.z - this.pos.z, d = Math.max(0.1, Math.hypot(dx, dz));
      this.yaw = yawOf(dx, dz);
      if (d > 1.1) { this.vel.x = dx / d * 7; this.vel.z = dz / d * 7; }
      if (d <= T.melee.range) {
        const third = this.punch === 2;
        best.hit(T.melee.damage[this.punch], { x: dx / d, z: dz / d }, third ? 7 : 3, "melee", third);
        this.g.on.punch(best.pos, third);
      } else this.g.on.swing();
    } else if (!this.slap()) this.g.on.swing();
    return false; // stays in the move state
  }
  /** Nobody to fight: the punch may still land on a bystander. */
  slap() {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const c = this.g.crowd.list.find((c) => { const x = c.pos.x - this.pos.x, z = c.pos.z - this.pos.z, d = Math.hypot(x, z); return d < T.melee.range && c.state !== "hurt" && Math.abs(c.pos.y - this.pos.y) < 1 && (x * fx + z * fz) / (d || 1) > 0.5; });
    if (!c) return false;
    this.g.crowd.punched(c, { x: fx, z: fz }); this.g.on.punch(c.pos, false); return true;
  }
  takedown(dt) {
    const e = this.target;
    if (!e || e.dead && !this.hitDone || !e.dead && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) > 3) {
      e?.release(); this.target = null; return this.set("move"); // lost them: cancel cleanly
    }
    if (!this.hitDone) {
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.max(0.1, Math.hypot(dx, dz));
      this.yaw = yawOf(dx, dz);
      const pull = clamp(d - 0.95, -0.05, 0.12);
      this.vel.set(dx / d * pull / dt, this.vel.y, dz / d * pull / dt);
      this.glide(dt);
      if (this.dead) return;
      if (this.t >= T.takedown.hitAt) {
        this.hitDone = true;
        e.die({ x: dx / d, z: dz / d }, 11, "takedown");
        this.g.on.punch(e.pos, true); this.g.on.did("takedown");
      }
    } else { this.vel.x = this.vel.z = 0; this.glide(dt); }
    if (this.t >= T.takedown.time && this.state === "takedown") { this.target = null; this.set("move"); }
  }
  fallen(dt) { if (this.car) return; if (this.grounded) { this.vel.x *= 1 - 5 * dt; this.vel.z *= 1 - 5 * dt; } this.glide(dt); }

  // ---- Vehicles -----------------------------------------------------------
  nearCar() {
    if (this.state !== "move" || !this.grounded || this.low) return null;
    let best = null, near = T.driving.reach;
    for (const v of this.g.vehicles) {
      if (!v.usable || v.speed > T.driving.enterSpeed || v.up.y < 0.5 && !v.canRight && v.up.y < 0.2) continue;
      const x = Math.max(0, Math.abs((this.pos.x - v.pos.x) * v.right.x + (this.pos.z - v.pos.z) * v.right.z) - v.k.w / 2);
      const z = Math.max(0, Math.abs((this.pos.x - v.pos.x) * v.fwd.x + (this.pos.z - v.pos.z) * v.fwd.z) - v.k.l / 2);
      const d = Math.hypot(x, z);
      if (d < near && Math.abs(v.pos.y - this.pos.y - 0.7) < 1.2) { near = d; best = v; }
    }
    return best;
  }
  tryEnter() {
    const v = this.nearCar();
    if (!v) return false;
    if (!v.keep && v !== this.g.mine && v.credit <= 0) this.g.law.crime(v.driver ? "carjack" : "theft", v.pos);
    if (v.driver && v.driver !== "player") { // out you come
      v.driver.lost(); v.driver = null;
      this.g.crowd.pulledOut(v);
    }
    v.unit = null; v.setRail(false); v.credit = T.driving.credit;
    this.entering = v; this.from = this.pos.clone();
    this.vel.set(0, 0, 0); this.set("enter"); this.g.on.door();
    return true;
  }
  enter() {
    const v = this.entering, k = clamp(this.t / T.driving.enterTime, 0, 1);
    if (!v.usable || v.pos.distanceTo(this.from) > 5) { this.teleport(this.from.x, this.from.y, this.from.z); return this.set("move"); }
    this.seat(v, this.goal ||= new THREE.Vector3());
    this.pos.lerpVectors(this.from, this.goal, k); this.pos.y += Math.sin(k * Math.PI) * 0.35; this.place();
    this.yaw = v.yaw;
    if (k >= 1) this.sitIn(v);
  }
  sitIn(v) {
    this.car = v; v.driver = "player"; v.setRail(false); v.asleep = false; v.throttle = v.steer = 0; v.hand = false;
    this.col.setEnabled(false); this.grounded = true; this.punchT = 9; this.set("drive");
    this.g.weapons.holster(true); this.g.cam.toCar(); this.g.on.did("car");
  }
  seat(v, out) { v.local(...v.k.seat, out); out.y -= 0.9; return out; }
  /** After the physics step, sit where the vehicle went. */
  ride() { if (!this.car) return; this.seat(this.car, this.pos); this.vel.copy(this.car.vel); this.yaw = this.car.yaw; }

  drive(dt, w, I) {
    if (this.g.perf) return; // the performance test drives
    const v = this.car, m = I.move();
    v.throttle = clamp((I.touch ? 0 : m.y) + (I.is("gas") ? 1 : 0) - (I.is("rev") ? 1 : 0), -1, 1);
    v.steer = m.x; v.hand = I.is("jump"); v.credit = T.driving.credit;
    if (v.canRight && I.take("jump")) { v.setRight(); this.g.on.door(); }
    if (I.take("use") || I.take("dive")) this.exitCar();
  }
  leave() {
    const v = this.car;
    this.car = null; if (v.driver === "player") v.driver = null;
    v.credit = T.driving.credit; v.hand = false; v.throttle = v.steer = 0;
    this.col.setEnabled(true); this.g.weapons.holster(false); this.g.cam.fromCar();
    return v;
  }
  /** Out by the driver's door, else the other side, else over the roof, else stay put. */
  exitCar() {
    const v = this.car, ph = this.g.physics, fast = Math.hypot(v.vel.x, v.vel.z) > T.driving.leapSpeed;
    const from = v.local(...v.k.seat, new THREE.Vector3()), spot = new THREE.Vector3();
    const out = v.k.w / 2 + P.radius + 0.18, height = fast ? P.lowHeight : P.height;
    const rx = v.right.x, rz = v.right.z, rl = Math.hypot(rx, rz) || 1;
    for (const side of [-1, 1, 0]) {
      if (side) {
        spot.set(v.pos.x + rx / rl * out * side + v.fwd.x * -v.k.seat[2], from.y - 0.5, v.pos.z + rz / rl * out * side + v.fwd.z * -v.k.seat[2]);
        const floor = ph.ray({ x: spot.x, y: from.y + 0.3, z: spot.z }, { x: 0, y: -1, z: 0 }, 2.2);
        if (floor) spot.y = floor.point.y + 0.04; else if (!fast && v.down) continue;
        // room to land as well as room to stand, when jumping clear
        const far = { x: spot.x + rx / rl * side * (fast ? 1.2 : 0), y: from.y, z: spot.z + rz / rl * side * (fast ? 1.2 : 0) };
        if (!ph.clear(from, far)) continue;
      } else {
        spot.set(v.pos.x, v.pos.y + v.k.h / 2 + (v.k.bike ? 0.5 : 0.75), v.pos.z);
        if (!ph.clear(from, { x: spot.x, y: spot.y + height, z: spot.z })) continue;
      }
      if (!ph.fits(spot, P.radius, height, side ? STATIC | VEHICLE : STATIC)) continue;
      const vel = v.vel.clone(), yaw = v.yaw;
      this.leave();
      if (!fast) { this.low = true; this.pos.copy(spot); this.setLow(false); this.teleport(this.pos.x, spot.y, this.pos.z); this.vel.set(0, 0, 0); this.grounded = false; this.set("move"); this.g.on.door(); return true; }
      v.rollOn = T.driving.rollOn;
      this.setLow(true); this.teleport(spot.x, spot.y, spot.z);
      const D = T.driving;
      this.vel.set(vel.x * 0.6 + rx / rl * side * D.leapSide, side ? D.leapUp : D.leapRoof, vel.z * 0.6 + rz / rl * side * D.leapSide);
      this.grounded = false; this.airT = 1; this.airDive = true; this.diveBack = false;
      this.yaw = side ? yawOf(this.vel.x, this.vel.z) : yaw;
      this.set("dive"); this.leapt = true;
      this.g.slow.trigger(); this.g.on.did("leap");
      return true;
    }
    this.g.on.blocked();
    return false;
  }
  /** Over the handlebars. */
  thrown(v, was, damage) {
    this.leave(); this.setLow(true); this.teleport(v.pos.x, v.pos.y + 0.7, v.pos.z);
    this.vel.set(was.x * 0.55, 5, was.z * 0.55); this.grounded = false; this.airT = 1;
    this.set("dive"); this.leapt = true; this.airDive = true; this.diveBack = false;
    this.hurt(damage, null, true);
  }
  blownOut(v) {
    this.leave(); this.setLow(true); this.teleport(v.pos.x, v.pos.y + 1, v.pos.z);
    this.vel.set((Math.sin(this.time * 9)) * 4, 8, Math.cos(this.time * 9) * 4); this.grounded = false; this.airT = 1;
    this.set("stumble"); this.leapt = true;
  }

  // ---- Looks --------------------------------------------------------------
  render(alpha, dt) {
    const f = this.fig, W = this.g.weapons;
    this.view.lerpVectors(this.prev, this.pos, alpha);
    this.viewYaw += wrapAngle(this.yaw - this.viewYaw) * damp(18, dt);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    let pose = POSES.idle(this.time), rate = 14;
    f.spin = 0;
    switch (this.state) {
      case "move":
        if (this.punchT < 0.26) { pose = POSES.punch[this.punch]; rate = 30; }
        else if (this.low) pose = POSES.crouch;
        else if (!this.grounded && this.airT > 0.08) pose = POSES.air;
        else if (speed > 0.4) pose = POSES.run(this.phase, clamp(speed / P.run, 0, 1.4));
        break;
      case "roll": pose = POSES.tuck; rate = 30; f.spin = -2 * Math.PI * clamp(this.t / T.roll.time, 0, 1); break;
      case "dive": pose = this.diveBack ? POSES.diveBack : POSES.diveFront; rate = 16; break;
      case "prone": pose = this.diveBack ? POSES.diveBack : POSES.diveFront; break;
      case "stumble": pose = POSES.stumble; break;
      case "flip": pose = this.t < 0.7 ? POSES.flip : POSES.air; f.spin = 2 * Math.PI * clamp(this.t / 0.62, 0, 1); break;
      case "wallrun": {
        pose = POSES.run(this.phase, 1.3);
        if (this.wall.up) { pose.pitch = 0.55; pose.aLx = pose.aRx = 2.3; }
        else pose.roll = 0.42 * (this.wall.n.x * Math.cos(this.yaw) - this.wall.n.z * Math.sin(this.yaw) > 0 ? -1 : 1);
        break;
      }
      case "mantle": pose = POSES.climb; rate = 24; break;
      case "takedown": pose = this.t < T.takedown.hitAt - 0.12 ? { ...POSES.crouch, lift: -0.2, tY: -0.9 } : this.t < T.takedown.hitAt + 0.25 ? POSES.punch[2] : pose; rate = 26; break;
      case "enter": pose = POSES.crouch; break;
      case "drive": pose = this.car.k.bike ? POSES.straddle : POSES.sit; break;
      case "held": pose = { ...POSES.stunned(this.time * 2), aLx: -0.9, aRx: -0.9, aLz: 0, aRz: 0, eL: 0.9, eR: 0.9 }; break;
      case "dead": if (this.busted && !this.car) { pose = { lift: -0.42, lLx: 0.2, kL: -1.75, lRx: 0.2, kR: -1.75, aLz: 2.5, aRz: 2.5, eL: 0.9, eR: 0.9 }; rate = 9; break; } pose = this.car ? { ...POSES.sit, tP: -0.7, hP: -0.5, aLx: 0.3, aRx: 0.3 } : { ...POSES.limp, lift: -0.72, pitch: 1.5 }; rate = 9; break;
    }
    f.pose(pose, rate, dt);
    f.gun = W.current === "fists" || this.state === "mantle" ? "none" : W.current;
    const aim = W.aiming && !this.g.rewind.active && (!this.car || W.locks[0]) && this.canShoot && W.current !== "fists" && this.punchT > 0.26;
    f.aimR = aim ? W.aimAt[0] : null;
    f.aimL = aim && W.current === "pistols" ? W.aimAt[1] : null;
    if (this.car) { // sit in the vehicle as drawn, leaning with it
      const v = this.car;
      seatRot.copy(v.viewRot); if (v.k.bike) seatRot.multiply(leanRot.setFromAxisAngle(AXIS_Z, -v.lean));
      const at = this.view.set(v.k.seat[0], v.k.seat[1] - 0.9, v.k.seat[2]).applyQuaternion(seatRot).add(v.view);
      f.update(at.x, at.y, at.z, 0, seatRot);
    } else f.update(this.view.x, this.view.y, this.view.z, this.viewYaw);
  }
}
export const difficulty = () => T.difficulty[settings.difficulty];
