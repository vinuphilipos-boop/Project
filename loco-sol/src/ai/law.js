import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { clamp, yawOf } from "../core/util.js";
import { rnd, range, pick } from "../core/random.js";
import { TOWN, SIZE } from "../world/town.js";
import { lanes, nearestRoad, pavements, streets } from "../world/roads.js";
import { freeSpot } from "./nav.js";
import { Driver } from "../vehicles/traffic.js";
import { Cop, Unit, Helicopter, inside } from "./police.js";

const L = T.law, a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const RED = new THREE.Color("#ff3b2f"), BLUE = new THREE.Color("#4aa3ff"), TELL = new THREE.Color("#ffc247");
export const POLICE = { cruiser: new THREE.Color("#23406e"), van: new THREE.Color("#2b323d") };

/** The wanted level: what counts as a crime, who saw it, who comes, and how to shake them off. */
export class Law {
  constructor(game) {
    this.g = game; this.on = false; this.units = []; this.heli = null; this.known = new THREE.Vector3();
    const cone = new THREE.ConeGeometry(1, 1, 18, 1, true).translate(0, -0.5, 0);
    this.beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: "#fff1c8", transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.beam.visible = false; this.beam.frustumCulled = false; game.scene.add(this.beam);
    this.reset();
  }
  reset() {
    this.stars = 0; this.unseen = 99; this.left = 0; this.out = false; this.kills = 0; this.seen = false;
    this.cuff = 0; this.mash = 0; this.safe = 0; this.giving = false; this.heliWait = 0; this.block = null; this.blockWait = 0; this.wait = 0; this.next = 0; this.room = null; this.cap = 5; this.boarding = [];
    for (const u of this.units) u.car.unit = null;
    this.units = []; if (this.heli && !this.heli.gone) this.g.physics.remove(this.heli.col); this.heli = null;
    this.known.set(0, 0, 0);
  }
  /** Take every officer off the street, such as when starting afresh. */
  clear() { for (const t of this.g.thugs) if (t.cop) this.dismiss(t); this.g.thugs = this.g.thugs.filter((t) => !t.cop); this.reset(); }
  dismiss(t) { if (t.gone) return; t.gone = true; t.fireT = -1; this.g.physics.remove(t.col); }

  get cops() { return this.g.thugs.filter((t) => t.cop && !t.dead); }
  get level() { return L.levels[this.stars]; }
  get radius() { return L.radius[Math.max(0, this.stars - 1)]; }
  get time() { return L.time[Math.max(0, this.stars - 1)]; }
  get searching() { return this.stars > 0 && this.unseen > 0.3; }
  /** Shops and the safehouse are shut while the player is wanted. */
  get closed() { return this.stars > 0; }
  get sirens() { return this.units.filter((u) => u.manned); }

  // ---- Crimes and witnesses ------------------------------------------------
  /** Only counts if an officer sees it, or a bystander gets away to report it. */
  crime(kind, at, victim = null) {
    const g = this.g;
    if (!this.on || g.player.dead) return;
    const from = a.set(at.x, at.y + 1.2, at.z).clone(), C = L.crimes[kind], sees = (eye, far) => eye.distanceTo(from) < far && g.physics.clear(eye, from);
    const officer = this.cops.some((t) => t === victim || !t.stun && sees(b.set(t.pos.x, t.pos.y + 1.5, t.pos.z), L.sight)) || g.vehicles.some((v) => v.police && v.driver && v.driver !== "player" && sees(b.copy(v.pos).setY(v.pos.y + 1), L.sight)) || this.heli?.spots;
    if (officer) { if (kind === "cop") this.kills++; return this.raise(this.worth(kind), g.player.pos, true); }
    if (C.policeOnly) return;
    const who = g.crowd.list.filter((c) => c.near && c !== victim && Math.hypot(c.pos.x - at.x, c.pos.z - at.z) < C.range && g.physics.clear(b.set(c.pos.x, c.pos.y + 1.5, c.pos.z), from)).sort((x, y) => x.pos.distanceToSquared(from) - y.pos.distanceToSquared(from)).slice(0, L.witness.most);
    if (kind === "cop" && who.length) this.kills++;
    for (const c of who) {
      const n = this.worth(kind);
      if (c.tell > 0) c.tellFor = Math.max(c.tellFor, n); else { c.tell = L.witness.time; c.tellFor = n; }
      c.tellAt = { x: at.x, y: at.y, z: at.z }; if (c.state !== "leap") g.crowd.scare(c, g.player.pos);
    }
    if (who.length && this.stars < this.worth(kind)) g.hud.message(S.law.witness);
  }
  worth(kind) { return kind === "cop" ? Math.min(5, L.crimes.cop.stars + Math.floor(Math.max(0, this.kills - 1) / L.more)) : L.crimes[kind].stars; }
  raise(n, at, seen = false) {
    n = Math.min(this.cap, n);
    const up = n > this.stars;
    if (up) { this.stars = n; this.next = Math.min(this.next, 0.4); this.g.on.stars(n); }
    if (!this.stars) return;
    if (seen || !this.seen) this.known.copy(at); // a fresh report moves the search
    if (seen || up || !this.seen) { this.left = this.time; this.out = false; }
    if (seen) this.unseen = 0; else if (up && this.unseen > 90) this.unseen = 1;
    for (const t of this.cops) { t.beat = null; t.look = 0; }
  }
  witnesses(dt) {
    for (const c of this.g.crowd.list) if (c.tell > 0) {
      if ((c.tell -= dt) > 0) continue;
      c.tell = 0; this.g.hud.message(S.law.reported); this.raise(c.tellFor, c.tellAt);
    }
  }
  /** A body in the street: bystanders run, and an officer comes to look. */
  bodies() {
    const g = this.g;
    for (const o of g.bodies) {
      if (o.t < 1 || o.found) continue;
      const see = (p, far) => Math.hypot(p.x - o.p.x, p.z - o.p.z) < far && g.physics.clear(b.set(p.x, p.y + 1.5, p.z), a.set(o.p.x, o.p.y + 0.5, o.p.z));
      const cop = this.cops.find((t) => see(t.pos, 24));
      if (cop) { o.found = true; if (!this.stars && !cop.beat) cop.beat = freeSpot(o.p); continue; }
      if (o.told) continue;
      const c = g.crowd.list.find((c) => c.near && c.state === "walk" && see(c.pos, 11));
      if (c) { o.told = true; g.crowd.scare(c, o.p); const near = this.cops.sort((x, y) => x.pos.distanceTo(o.p) - y.pos.distanceTo(o.p))[0]; if (!this.stars && near && rnd() < 0.5) near.beat = freeSpot(o.p); }
    }
  }
  /** Shots or a blast: officers off duty go and see. */
  alarm(p) { if (this.on && !this.stars) for (const t of this.cops) if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < L.hear) { t.beat = freeSpot(p); t.repath = 0; } }

  // ---- Every step ----------------------------------------------------------
  step(dt) {
    if (!this.on) return;
    const g = this.g, p = g.player;
    this.witnesses(dt);
    if (this.stars && !p.dead) {
      this.seen = this.cops.some((t) => t.spots) || this.units.some((u) => u.manned && u.spots) || !!this.heli?.spots;
      if (this.seen) { this.unseen = 0; this.known.copy(p.pos); this.left = this.time; this.out = false; }
      else {
        this.unseen += dt; this.left -= dt;
        if (!this.out && Math.hypot(p.pos.x - this.known.x, p.pos.z - this.known.z) > this.radius) { this.out = true; this.left *= 0.5; }
        if (this.left <= 0) this.escaped();
      }
    }
    this.arrest(dt);
    for (const t of this.boarding.splice(0)) if (!t.dead && !t.gone) this.board(t);
    for (const u of [...this.units]) u.step(dt);
    if (this.heli) { this.heli.step(dt); if (this.heli.state === "gone") { g.physics.remove(this.heli.col); this.heli.gone = true; this.heli = null; } }
    this.heliWait = Math.max(0, this.heliWait - dt); this.blockWait = Math.max(0, this.blockWait - dt); this.next -= dt;
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.5;
      this.room = TOWN.rooms.find((r) => inside(r, p.pos, 0)) || null;
      this.bodies(); this.manage(false);
    }
  }
  escaped() {
    this.stars = 0; this.kills = 0; this.seen = false; this.unseen = 99; this.cuff = 0; this.g.on.escaped();
    for (const t of this.cops) { t.beat = t.cover = t.spot = t.post = null; t.fireT = -1; t.duck(false); }
    for (const u of [...this.units]) this.standDown(u);
  }
  /** Back to ordinary driving, or left at the kerb. */
  standDown(u) {
    const c = u.car; this.units.splice(this.units.indexOf(u), 1); c.unit = null;
    if (!u.manned) return;
    const r = nearestRoad(c.pos), d = new Driver(this.g, c, r.lane); d.last = { ...r }; c.driver = d; this.g.traffic.drivers.push(d);
  }

  /** An officer within reach of someone standing still. Mash the action button to get loose. From two stars they shoot, unless you stand still without shooting: then they come and take you in. */
  arrest(dt) {
    const g = this.g, p = g.player, A = L.arrest, v = p.car; this.safe = Math.max(0, this.safe - dt);
    const held = p.state === "held", near = (t) => !t.stun && !t.stagger && (v ? v.touching(t.pos, A.reach) : Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z) < A.reach && Math.abs(t.pos.y - p.pos.y) < 1);
    this.giving = this.stars > 1 && !v && !p.dead && this.safe <= 0 && p.still > A.give && !g.weapons.recent && g.kind !== "perf" && this.cops.some((t) => t.spots && t.pos.distanceTo(p.pos) < A.near);
    const cop = this.stars > 0 && g.kind !== "perf" && !p.dead && this.safe <= 0 && (v ? v.speed < 0.6 : held || p.still > 0 && p.state === "move") && this.cops.find(near);
    if (!cop) { this.cuff = Math.max(0, this.cuff - dt * 2); if (held) p.set("move"); return; }
    this.cuff += dt;
    if (!v && !held && this.cuff > A.grab) { this.mash = 0; p.hold(); }
    if (held) {
      for (const k of ["use", "melee", "jump"]) if (g.input.take(k)) { this.mash++; g.on.struggle(); }
      if (this.mash >= A.mash) { for (const t of this.cops.filter(near)) { t.stun = A.stun; t.push.x = (t.pos.x - p.pos.x) * 4; t.push.z = (t.pos.z - p.pos.z) * 4; } this.safe = A.free; this.cuff = 0; p.set("move"); g.on.punch(cop.pos, true); return; }
    }
    if (this.cuff >= A.time) { this.cuff = 0; p.busted = true; p.die(null); }
  }

  // ---- Who's on duty -------------------------------------------------------
  manage(first) {
    const g = this.g, p = g.player.pos, lv = this.level, most = g.quality.now.active, centre = this.stars && !this.seen ? this.known : p;
    const away = (o) => Math.hypot(o.x - p.x, o.z - p.z), off = (o) => Math.hypot(o.x - centre.x, o.z - centre.z), hidden = (o) => !g.inView(o.x, o.z) || away(o) > g.quality.now.view;
    let feet = this.cops;
    for (const t of feet) if (away(t.pos) > (this.stars ? 75 : 95) && off(t.pos) > 60 && hidden(t.pos) && !(t.post && away(t.pos) < 170)) this.dismiss(t);
    if (!this.stars) for (const t of feet.filter((t) => !t.gone).slice(lv.foot)) if (away(t.pos) > 20 && hidden(t.pos)) this.dismiss(t);
    g.thugs = g.thugs.filter((t) => !t.gone || t.dead); feet = this.cops;
    for (const u of [...this.units]) {
      const c = u.car, far = away(c.pos);
      if (c.driver === "player" || c.wreck || c.gone || c.unit !== u) { if (c.unit === u) c.unit = null; this.units.splice(this.units.indexOf(u), 1); }
      else if (far > (u.manned ? 190 : 110) && hidden(c.pos) || u.tries > 4 && hidden(c.pos)) { u.crew = 0; c.driver = null; c.unit = null; this.units.splice(this.units.indexOf(u), 1); g.traffic.remove(c); }
    }
    if (this.block && (this.stars < 3 || away(this.block) > 175 || away(this.block) > 60 && this.blockWait <= 0)) {
      if (this.block.cars.every((c) => hidden(c.pos) || c.driver || c.gone)) { for (const c of this.block.cars) if (c.unit === this.block) { c.unit = null; if (!c.driver && !c.gone && g.vehicles.includes(c)) g.traffic.remove(c); } this.block = null; }
    }
    if (!g.streets) return;
    const crewed = this.units.reduce((n, u) => n + (u.manned ? u.crew : 0), 0);
    let room = most - feet.length - crewed - (this.heli ? 1 : 0) - g.thugs.filter((t) => !t.cop && !t.dead).length;
    if (!this.stars) { // a few on the beat
      const close = pavements.filter((l) => !l.hilly && l.gap(p) < 80); if (!close.length) return;
      for (let n = feet.length, tries = 0; n < Math.min(lv.foot, room + feet.length) && tries < 60; tries++) {
        const l = pick(close), t = rnd() * l.length; l.at(t, a); const d = away(a);
        if (d < 18 || d > 80 || !first && g.inView(a.x, a.z)) continue;
        const c = new Cop(g, { x: a.x, y: 0, z: a.z }); c.loop = l; c.s = t; g.thugs.push(c); n++;
      }
      return;
    }
    if (g.player.dead) return;
    if (lv.heli && !this.heli && this.heliWait <= 0 && room > 0) { const t = rnd() * 6.28; this.heli = new Helicopter(g, { x: clamp(p.x + Math.cos(t) * 90, -SIZE - 30, SIZE + 30), z: clamp(p.z + Math.sin(t) * 90, -SIZE - 30, SIZE + 30) }); room--; }
    if (lv.block && g.player.car && this.seen && !this.block && this.blockWait <= 0 && room > 0) this.roadblock(Math.min(room, 2));
    if (this.next > 0) return;
    const driving = g.player.car?.speed > 8, cars = this.sirens.length, crew = lv.squad ? 3 : 2;
    if (cars < lv.cars + (driving ? 1 : 0) && lv.cars && room >= crew && this.units.length < lv.cars + 3) { if (this.dispatch(crew, lv.squad)) { this.next = L.every; return; } }
    if (!driving && feet.length < lv.foot + (lv.cars ? 2 : 0) && room > 0) {
      const at = g.hiddenSpot(24, 48, centre);
      if (at && away(at) > 18) { g.thugs.push(new Cop(g, at, lv.squad)); this.next = feet.length < 2 ? 0.5 : L.every * 0.6; }
    }
  }
  /** Send a car: one already on patrol nearby if there is one, otherwise from out of sight. */
  dispatch(crew, squad) {
    const g = this.g, p = g.player.pos, type = squad ? "van" : "cruiser";
    const patrol = g.traffic.drivers.find((d) => d.car.type === type && d.car.usable && Math.hypot(d.car.pos.x - p.x, d.car.pos.z - p.z) < 120);
    if (patrol) { patrol.lost(); g.traffic.drivers = g.traffic.drivers.filter((d) => d !== patrol); this.units.push(new Unit(g, patrol.car, crew, squad)); return true; }
    for (let i = 0; i < 40; i++) {
      const l = pick(lanes), t = range(0.15, 0.85), at = { x: l.from.x + (l.to.x - l.from.x) * t, z: l.from.z + (l.to.z - l.from.z) * t, yaw: l.yaw }, d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d < 50 || d > 135 || !g.traffic.free(at, 9) || !g.traffic.hidden(at)) continue;
      if (Math.sin(l.yaw) * (p.x - at.x) + Math.cos(l.yaw) * (p.z - at.z) > 0 && i < 30) continue; // facing the right way, if possible
      this.units.push(new Unit(g, g.traffic.add(type, at, POLICE[type]), crew, squad)); return true;
    }
    return false;
  }
  /** Two cars across the road, out of view and well ahead, with a gap between them wide enough to drive through. */
  roadblock(crew) {
    const g = this.g, v = g.player.car; if (v.speed < 7) return;
    const dx = v.vel.x / v.speed, dz = v.vel.z / v.speed; let best = null, score = 0.72;
    for (const st of streets) for (const t of [0.3, 0.5, 0.7]) {
      const x = st.a.x + (st.b.x - st.a.x) * t, z = st.a.z + (st.b.z - st.a.z) * t, d = Math.hypot(x - v.pos.x, z - v.pos.z), k = ((x - v.pos.x) * dx + (z - v.pos.z) * dz) / d;
      if (d < L.block.near || d > L.block.far || k < score || !g.traffic.hidden({ x, z }) || !g.traffic.free({ x, z }, 9) || TOWN.places.some((o) => o.door && Math.hypot(o.door.x - x, o.door.z - z) < 12)) continue;
      score = k; best = { x, z, ns: st.a.x === st.b.x };
    }
    this.blockWait = best ? L.block.wait : 1.5; if (!best) return;
    const block = this.block = { x: best.x, z: best.z, cars: [] }, type = this.level.squad ? "van" : "cruiser", half = T.vehicles[type].l / 2 + L.block.gap / 2;
    for (const k of [-1, 1]) {
      const at = best.ns ? { x: best.x + k * half, z: best.z, yaw: k * Math.PI / 2 } : { x: best.x, z: best.z + k * half, yaw: k > 0 ? 0 : Math.PI };
      const c = g.traffic.add(type, at, POLICE[type]); c.unit = block; block.cars.push(c);
      if (block.cars.length > crew) continue;
      const back = { x: best.x + (best.ns ? k * half : Math.sign(dx) * 2.6), z: best.z + (best.ns ? Math.sign(dz) * 2.6 : k * half) }, f = freeSpot(back);
      if (f) { const t = new Cop(g, f, this.level.squad); t.post = block; t.style = "rush"; g.thugs.push(t); }
    }
  }
  unload(u) {
    const g = this.g, c = u.car, n = u.crew; u.crew = 0; u.gun.fireT = -1; if (c.driver === u) c.driver = null; c.throttle = c.steer = 0;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, p = c.local(side * (c.k.w / 2 + 0.75), 0, i > 1 ? 1.6 : -0.2, new THREE.Vector3()), f = freeSpot(p);
      if (!f) continue;
      const t = new Cop(g, f, u.squad); t.unit = u; t.yaw = t.viewYaw = yawOf(g.player.pos.x - f.x, g.player.pos.z - f.z); t.rest = range(0.5, 1.2); g.thugs.push(t);
    }
    g.on.door();
  }
  /** An officer gets back in. The car leaves once nobody else is on the way. */
  board(t) {
    const u = t.unit, mates = this.cops.some((o) => o !== t && o.unit === u && o.pos.distanceTo(u.car.pos) < 10);
    this.dismiss(t); this.g.thugs = this.g.thugs.filter((o) => o !== t); u.aboard = (u.aboard || 0) + 1;
    if (!mates) { u.crew = u.aboard; u.aboard = 0; u.car.driver = u; u.reverse = u.blocked = u.tries = 0; u.find = 0; }
  }
  /** The player pulls an officer out of a police car. */
  pulledOut(v) { const f = freeSpot({ x: v.pos.x - v.right.x * 1.8, z: v.pos.z - v.right.z * 1.8 }); if (f) { const t = new Cop(this.g, f, v.type === "van"); t.stun = 1.2; this.g.thugs.push(t); } }
  downed(h, style) {
    this.heliWait = L.heli.back; this.g.on.heliDown(h, style); if (style) this.crime("cop", this.g.player.pos);
  }

  // ---- Drawing -------------------------------------------------------------
  render(alpha, dt, out, visible) {
    const t = (this.g.clock + (this.g.scenes.active ? this.g.scenes.age : 0)) * 7;
    if (this.stars) for (const v of this.g.vehicles) if (v.unit && !v.wreck && v.driver !== "player" && visible(v.view)) {
      const y = v.k.h / 2 + (v.type === "van" ? 1.7 : 0.92);
      for (const k of [-1, 1]) if (Math.floor(t + (k > 0 ? 0 : 1)) % 2) out.glow.add(m.compose(a.set(k * 0.36, y, 0.25).applyQuaternion(v.viewRot).add(v.view), v.viewRot, s.set(0.5, 0.2, 0.34)), k > 0 ? RED : BLUE);
    }
    for (const c of this.g.crowd.list) if (c.tell > 0 && visible(c.view)) { // someone on their way to report it
      const y = c.view.y + 2.25 + Math.sin(t) * 0.06; q.setFromAxisAngle(UP, this.g.cam.yaw);
      out.glow.add(m.compose(a.set(c.view.x, y + 0.16, c.view.z), q, s.set(0.11, 0.34, 0.11)), TELL); out.glow.add(m.compose(a.set(c.view.x, y - 0.12, c.view.z), q, s.set(0.11, 0.11, 0.11)), TELL);
    }
    const h = this.heli; this.beam.visible = !!h && h.state === "fly";
    if (!h) return;
    h.render(alpha, dt, out);
    if (!this.beam.visible) return;
    const from = a.set(0, -0.8, -1.5).applyAxisAngle(UP, h.viewYaw).add(h.view), down = b.copy(h.light).sub(from), l = down.length();
    this.beam.position.copy(from); this.beam.quaternion.setFromUnitVectors(DOWN, down.divideScalar(l)); this.beam.scale.set(L.heli.light * 0.5, l, L.heli.light * 0.5);
    this.beam.material.opacity = 0.05 + this.g.day.lamps * 0.09;
  }
}
const DOWN = new THREE.Vector3(0, -1, 0);
