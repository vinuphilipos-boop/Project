import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { wrapAngle, lerp } from "../core/util.js";
import { junctions } from "../world/roads.js";
import { sound } from "../audio/sound.js";

const R = T.rewind;

// What changes over time on each kind of thing. Anything new that changes during play has to be added here.
// num: numbers, yes: true/false, vec: positions and velocities, rot: rotations, ref: anything that is replaced, never altered.
const FIELDS = {
  player: {
    num: ["health", "sinceHurt", "still", "t", "time", "yaw", "phase", "airT", "peak", "wantWall", "invuln", "grace", "rollWait", "punch", "punchT", "struck"],
    yes: ["grounded", "airDive", "low", "leapt", "diveBack", "hitDone", "busted"], vec: ["pos", "vel", "safe"], rot: [],
    ref: ["state", "wall", "target", "car", "entering", "from", "ledge"],
  },
  weapons: { num: ["reserve", "wait", "reloading", "hand", "recent"], yes: [], vec: [], rot: [], ref: ["current", "put"] },
  slow: { num: ["meter", "t", "scale"], yes: ["active"], vec: [], rot: [], ref: [] },
  combo: { num: ["points", "mult", "time", "repeats", "sinceKill", "cash", "best", "next"], yes: [], vec: [], rot: [], ref: ["last"] },
  thug: {
    num: ["health", "stagger", "stun", "look", "blind", "exposed", "rest", "fireT", "shots", "strafe", "strafeT", "rammed", "away", "phase", "speed", "time", "yaw", "vy"],
    yes: ["held", "low", "sees", "first"], vec: ["pos"], rot: [], ref: ["cover", "spot", "foe"],
  },
  // what police have on top of that
  cop: { num: ["s", "dir", "wait"], yes: ["spots", "through"], vec: [], rot: [], ref: ["beat", "post", "unit", "loop"] },
  law: { num: ["stars", "unseen", "left", "kills", "cuff", "mash", "safe", "heliWait", "blockWait", "wait", "next"], yes: ["out", "seen", "giving"], vec: ["known"], rot: [], ref: ["block", "room"] },
  unit: { num: ["crew", "aboard", "fireT", "shots", "rest", "find", "look", "blocked", "reverse", "tries", "idle"], yes: ["direct", "spots"], vec: [], rot: [], ref: ["path", "goal"] },
  heli: { num: ["yaw", "health", "t", "turn", "fireT", "shots", "rest", "look"], yes: ["spots"], vec: ["pos", "vel", "light"], rot: [], ref: ["state"] },
  person: { num: ["yaw", "t", "dir", "s", "phase", "vx", "vz", "tell", "tellFor"], yes: ["near"], vec: ["pos"], rot: [], ref: ["state", "loop", "tellAt"] },
  vehicle: {
    num: ["health", "burn", "wreck", "credit", "rollOn", "throttle", "steer", "turn", "skid", "spin", "lean", "stuck", "still", "air", "born", "down"],
    yes: ["hand", "asleep", "rail"], vec: ["pos", "vel", "turning"], rot: ["rot"], ref: ["driver", "unit"],
  },
  driver: { num: ["panic", "blocked", "reverse"], yes: [], vec: [], rot: [], ref: ["lane", "last"] },
  body: { num: ["t"], yes: ["found", "told"], vec: ["p", "vel", "turning"], rot: ["q"], ref: [] },
  drop: { num: ["t"], yes: [], vec: [], rot: [], ref: [] },
};

/** One moment: numbers packed together, and everything else beside them. */
class Frame {
  constructor() { this.data = new Float32Array(1024); this.refs = []; this.lists = {}; this.world = {}; }
  put(o, f) {
    const need = this.n + f.num.length + f.yes.length + f.vec.length * 3 + f.rot.length * 4;
    if (need > this.data.length) { const d = new Float32Array(Math.ceil(need * 1.3)); d.set(this.data); this.data = d; }
    const d = this.data;
    for (const k of f.num) d[this.n++] = o[k];
    for (const k of f.yes) d[this.n++] = o[k] ? 1 : 0;
    for (const k of f.vec) { const v = o[k]; d[this.n++] = v.x; d[this.n++] = v.y; d[this.n++] = v.z; }
    for (const k of f.rot) { const v = o[k]; d[this.n++] = v.x; d[this.n++] = v.y; d[this.n++] = v.z; d[this.n++] = v.w; }
    for (const k of f.ref) this.refs[this.r++] = o[k];
  }
  get(o, f) {
    const d = this.data;
    for (const k of f.num) o[k] = d[this.n++];
    for (const k of f.yes) o[k] = d[this.n++] > 0;
    for (const k of f.vec) { o[k].set(d[this.n], d[this.n + 1], d[this.n + 2]); this.n += 3; }
    for (const k of f.rot) { o[k].set(d[this.n], d[this.n + 1], d[this.n + 2], d[this.n + 3]).normalize(); this.n += 4; }
    for (const k of f.ref) o[k] = this.refs[this.r++];
  }
  start() { this.n = this.r = 0; }
}

/** Remembers the last few seconds of play, and plays them backwards. */
export class Rewind {
  constructor(game) { this.g = game; this.frames = []; this.spare = []; this.active = false; this.tokens = 0; this.clear(); }
  /** Call when the past must stay out of reach: a new start now, checkpoints and purchases later. */
  clear() { this.spare.push(...this.frames); this.frames = []; this.play = 0; this.wait = 0; this.active = false; this.mark = 1; }

  get span() { return this.frames.length ? this.play - this.frames[0].play : 0; }
  get ready() { return !this.active && !this.g.jail && this.tokens > 0 && this.span >= R.least && this.g.kind !== "perf"; }
  get bytes() { return [...this.frames, ...this.spare].reduce((n, f) => n + f.data.byteLength + f.refs.length * 8, 0); }

  earn() { if (this.tokens >= R.max) return false; this.tokens++; return true; }

  // ---- Recording ----------------------------------------------------------
  /** After every step of the game. The moments after death are kept as well, but don't push out the play before it. */
  step(dt) {
    const dead = this.g.player.dead;
    if (!dead) this.play += dt;
    if ((this.wait -= dt) > dt / 2) return;
    this.wait = dead ? R.every * 2 : R.every;
    this.capture();
    while (this.frames.length > 2 && this.play - this.frames[1].play >= R.length - 1e-6) this.spare.push(this.frames.shift());
  }
  capture() {
    const g = this.g, f = this.spare.pop() || new Frame(), w = f.world, p = g.player;
    f.start(); f.clock = g.clock; f.play = this.play; f.dead = p.dead;
    f.put(p, FIELDS.player); f.put(g.weapons, FIELDS.weapons); f.put(g.slow, FIELDS.slow); f.put(g.combo, FIELDS.combo);
    Object.assign(w, { clock: g.clock, tokens: this.tokens, wave: g.wave, waveRest: g.waveRest, pocket: g.pocket, mine: g.mine, pistols: g.weapons.mag.pistols, shotgun: g.weapons.mag.shotgun,
      hour: g.day.hour, heists: g.heists.save(), barrels: g.barrels.list.map((b) => [b.fuse, b.t]), walls: p.usedWalls.size ? [...p.usedWalls] : null, yaw: g.cam.yaw, pitch: g.cam.pitch });
    w.owners = junctions.map((j) => j.owner && { owner: j.owner, since: j.since });
    const L = f.lists;
    L.thugs = g.thugs.filter((t) => !t.dead); L.crowd = [...g.crowd.list]; L.vehicles = [...g.vehicles]; L.drivers = [...g.traffic.drivers]; L.bodies = [...g.bodies]; L.drops = [...g.drops];
    f.put(g.law, FIELDS.law); L.units = [...g.law.units]; for (const u of L.units) { u.aboard ||= 0; f.put(u, FIELDS.unit); }
    w.heli = g.law.heli; if (w.heli) f.put(w.heli, FIELDS.heli);
    for (const t of L.thugs) { f.put(t, FIELDS.thug); if (t.cop) f.put(t, FIELDS.cop); }
    for (const c of L.crowd) f.put(c, FIELDS.person);
    for (const v of L.vehicles) { v.turning ||= new THREE.Vector3(); if (v.rail || v.asleep) v.turning.set(0, 0, 0); else v.turning.copy(v.body.angvel()); f.put(v, FIELDS.vehicle); }
    w.ways = L.drivers.map((d) => [...d.way]);
    for (const d of L.drivers) f.put(d, FIELDS.driver);
    for (const b of L.bodies) { b.vel ||= new THREE.Vector3(); b.turning ||= new THREE.Vector3(); b.vel.copy(b.body.linvel()); b.turning.copy(b.body.angvel()); f.put(b, FIELDS.body); }
    for (const d of L.drops) f.put(d, FIELDS.drop);
    f.refs.length = f.r;
    this.frames.push(f);
  }

  // ---- Playing backwards --------------------------------------------------
  begin() {
    const g = this.g; if (g.jail) return false;
    if (!this.ready) { if (!this.active && g.kind !== "perf") g.hud.message(this.tokens ? S.rewindEmpty : S.rewindNone); return false; }
    this.had = this.tokens;
    this.capture(); // start from exactly what's on screen
    this.active = true; this.k = 0; this.total = this.span; this.i = this.frames.length - 1;
    for (const e of this.movers()) e.mark = this.mark;
    g.slow.end(); g.fx.clear(); g.hud.rewinding(true); sound.rewind(true);
    this.next();
    return true;
  }
  *movers() { const g = this.g; yield g.player; yield* g.thugs; yield* g.crowd.list; yield* g.vehicles; yield* g.bodies; if (g.law.heli) yield g.law.heli; }
  next() {
    this.i--; this.k = 0;
    this.yaw = this.g.cam.yaw; this.pitch = this.g.cam.pitch;
    this.apply(this.frames[this.i]);
  }
  /** Real time. Everything glides from the moment just left towards the one before it. */
  tick(real) {
    const g = this.g, F = this.frames;
    g.input.lookX = g.input.lookY = 0;
    let move = real * R.speed;
    for (;;) {
      const gap = Math.max(1e-4, F[this.i + 1].clock - F[this.i].clock) / (F[this.i].dead ? 2 : 1), left = gap * (1 - this.k);
      if (move < left) { this.k += move / gap; break; }
      move -= left; this.k = 1;
      const back = this.play - F[this.i].play;
      if (!this.i || !F[this.i].dead && back >= Math.min(R.shortest, this.total) - 1e-6 && !g.input.is("rewind")) return this.finish();
      this.next();
    }
    g.alpha = this.k;
    const w = F[this.i].world;
    g.cam.yaw = this.yaw + wrapAngle(w.yaw - this.yaw) * this.k; g.cam.pitch = lerp(this.pitch, w.pitch, this.k);
    g.cam.idle = 0;
  }
  /** How much is left to go back through, 0 to 1. */
  get left() { return this.total ? (this.frames[this.i].play - this.frames[0].play) / this.total : 0; }

  /** Put every value back. Physics bodies catch up in settle(). */
  apply(f) {
    const g = this.g, w = f.world, L = f.lists, p = g.player, was = this.mark++;
    const move = (o, fields, pos = "pos", prev = "prev") => {
      o[prev].copy(o[pos]); f.get(o, fields);
      if (o.mark !== was || o[prev].distanceToSquared(o[pos]) > 64) o[prev].copy(o[pos]); // just reappeared, or was moved in one go
      o.mark = this.mark;
    };
    f.start();
    move(p, FIELDS.player); f.get(g.weapons, FIELDS.weapons); f.get(g.slow, FIELDS.slow); f.get(g.combo, FIELDS.combo);
    g.clock = w.clock; g.wave = w.wave; g.waveRest = w.waveRest; g.pocket = w.pocket; g.mine = w.mine; g.alarmed = 0;
    g.weapons.mag.pistols = w.pistols; g.weapons.mag.shotgun = w.shotgun; g.weapons.locks[0] = g.weapons.locks[1] = null;
    p.usedWalls = new Set(w.walls); g.day.hour = w.hour; g.heists.load(w.heists); g.barrels.list.forEach((b, i) => g.barrels.set(b, ...w.barrels[i]));
    junctions.forEach((j, i) => { const o = w.owners[i]; j.owner = o ? o.owner : null; j.since = o ? o.since : 0; });

    // Whoever appeared after this moment goes; whoever left after it comes back
    for (const t of g.thugs) if (!t.gone && !L.thugs.includes(t)) { g.physics.remove(t.col); t.gone = true; }
    for (const v of g.vehicles) if (!L.vehicles.includes(v)) g.physics.removeVehicle(v);
    for (const b of g.bodies) if (!L.bodies.includes(b)) g.physics.removeBody(b.body);
    g.thugs = [...L.thugs]; g.crowd.list = [...L.crowd]; g.vehicles = [...L.vehicles]; g.traffic.drivers = [...L.drivers]; g.bodies = [...L.bodies]; g.drops = [...L.drops];
    const h = g.law.heli; if (h && h !== w.heli && !h.gone) { g.physics.remove(h.col); h.gone = true; }
    f.get(g.law, FIELDS.law); g.law.units = [...L.units]; for (const u of g.law.units) f.get(u, FIELDS.unit);
    g.law.heli = w.heli; if (w.heli) move(w.heli, FIELDS.heli);
    for (const t of g.thugs) { move(t, FIELDS.thug); if (t.cop) f.get(t, FIELDS.cop); t.dead = false; t.fig.gun = "pistol"; t.fig.flash = 0; t.path = null; t.repath = 0; t.push.x = t.push.z = 0; }
    for (const c of g.crowd.list) move(c, FIELDS.person);
    for (const v of g.vehicles) {
      v.prevRot.copy(v.rot); const known = v.mark === was;
      move(v, FIELDS.vehicle);
      if (!known) v.prevRot.copy(v.rot);
      v.axes();
      if (v.gone) v.rebuild();
    }
    g.traffic.drivers.forEach((d, i) => { f.get(d, FIELDS.driver); d.way = [...w.ways[i]]; });
    for (const b of g.bodies) { b.prevQ.copy(b.q); const known = b.mark === was; move(b, FIELDS.body, "p", "prevP"); if (!known) b.prevQ.copy(b.q); b.fig.gun = "none"; }
    for (const d of g.drops) f.get(d, FIELDS.drop);
  }

  /** Stop here: give the physics engine the same state, and carry on from it. */
  settle() {
    const g = this.g, ph = g.physics, p = g.player;
    for (const t of g.thugs) {
      if (t.gone) { t.col = t.capsule(); t.gone = false; }
      ph.setHeight(t.col, T.thug.radius, t.height); t.place(); t.prev.copy(t.pos);
    }
    const h = g.law.heli; if (h) { if (h.gone) { h.col = h.capsule(); h.gone = false; } h.place(); h.prev.copy(h.pos); }
    for (const c of g.crowd.list) c.prev.copy(c.pos);
    for (const v of g.vehicles) {
      const b = v.body;
      b.setEnabled(!v.rail);
      b.setTranslation(v.pos, false); b.setRotation(v.rot, false); b.setLinvel(v.vel, false); b.setAngvel(v.turning, false);
      if (v.asleep) b.sleep(); else if (!v.rail) b.wakeUp();
      v.prev.copy(v.pos); v.prevRot.copy(v.rot);
    }
    for (const b of g.bodies) {
      if (b.body.gone) b.body = ph.body(b.p, 0, b.vel, b.turning);
      b.body.setTranslation(b.p, true); b.body.setRotation(b.q, true); b.body.setLinvel(b.vel, true); b.body.setAngvel(b.turning, true);
      b.prevP.copy(b.p); b.prevQ.copy(b.q);
    }
    ph.setHeight(p.col, T.player.radius, p.height); p.col.setEnabled(!p.car); p.place(); p.prev.copy(p.pos); p.viewYaw = p.yaw;
  }
  finish() {
    const g = this.g, f = this.frames[this.i], w = f.world;
    this.settle();
    g.cam.yaw = w.yaw; g.cam.pitch = w.pitch; g.cam.y = null;
    this.spare.push(...this.frames.splice(this.i + 1)); // this stretch is used up
    this.play = f.play; this.wait = R.every;
    // A token earned in the stretch just undone goes with it
    this.tokens = g.sandbox ? R.max : Math.max(0, Math.min(this.had, w.tokens) - 1);
    g.player.grace = R.grace; g.player.invuln = Math.max(g.player.invuln, R.grace);
    this.active = false; g.acc = 0; g.alpha = 1; g.input.pressed.clear();
    g.hud.rewinding(false); sound.rewind(false); g.on.did("rewind");
  }
  /** Leaving the game halfway through. */
  cancel() { if (this.active) { this.active = false; this.g.hud.rewinding(false); sound.rewind(false); } }
}
