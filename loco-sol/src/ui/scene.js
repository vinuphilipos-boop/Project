import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { settings } from "../core/settings.js";
import { lerp } from "../core/util.js";
import { POSES } from "../world/figure.js";
import { TOWN } from "../world/town.js";
import { sound } from "../audio/sound.js";
import { el } from "./hud.js";

const C = T.scenes, a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Short cutscenes. The police arriving stops the clock, so nothing changes while the player can't act; arriving somewhere quiet lets the town carry on. */
export class Scenes {
  constructor(game, root) {
    this.g = game; this.root = root; this.focus = new THREE.Vector3();
    this.el = el("div", "scene-view", undefined, root); this.el.hidden = true;
    const cap = el("div", "caption", undefined, this.el); cap.setAttribute("role", "status"); this.title = el("b", "", "", cap); this.sub = el("span", "", "", cap);
    this.skipEl = el("span", "skip", "", this.el);
    for (const o of [this.el, game.canvas]) o.addEventListener("click", () => this.skip());
    this.stop();
  }
  /** Forget everything, such as when starting afresh. */
  stop() { this.end(); this.told = false; this.wait = 0; this.goal = null; }
  get on() { return settings.scenes && this.g.kind === "drive"; }
  /** The world stands still. */
  get frozen() { return this.active && !this.live; }

  /** The player reached their marker. */
  arrived(goal) { if (this.on && !this.g.player.dead) { this.goal = goal; this.goalT = 0; } else this.g.hud.message(S.map.arrived); }

  /** Waits for a moment when a cut wouldn't spoil anything. */
  watch(dt) {
    const g = this.g, p = g.player, L = g.law;
    if (!L.stars) { this.told = false; this.wait = 0; }
    if (this.active || !this.on || p.dead) return;
    const calm = !g.slow.active && (p.car ? p.car.down > 1 : p.state === "move" && p.grounded);
    if (this.goal) {
      if (calm) { const q = this.goal; this.goal = null; return this.arrival(q); }
      if ((this.goalT += dt) > C.patience) { this.goal = null; g.hud.message(S.map.arrived); }
    }
    if (!L.stars || this.told) return;
    this.wait += dt;
    if (calm && this.wait > C.delay) { const who = this.police(); if (who) { this.told = true; this.chase(who); } }
  }
  /** Who to show: a car if one is on its way, otherwise the nearest officer on foot. */
  police() {
    const g = this.g, p = g.player, from = p.chest(new THREE.Vector3()), best = (list, near, far) => {
      let who = null, d = far;
      for (const o of list) { const l = o.pos.distanceTo(p.pos); if (l > near && l < d && g.physics.clear(from, o.chest(b))) { d = l; who = o; } }
      return who;
    };
    return best(g.law.units.filter((u) => u.manned), 9, C.carRange) || (!g.law.level.cars || this.wait > C.carWait ? best(g.law.cops.filter((t) => !t.stun), 2.5, C.footRange) : null);
  }

  chase(who) {
    const g = this.g, car = who.car || null, yaw = car ? car.yaw : who.yaw, fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const at = who.chest(new THREE.Vector3()), behind = g.physics.ray(at, a.copy(fwd).negate(), 22), run = Math.max(0, Math.min(car ? 13 : 4, (behind ? behind.t : 22) - (car ? 3.5 : 0.8)));
    const eye = this.spot(at, [[car ? 7 : 3.2, 2.4, 0.1], [car ? 7 : 3.2, -2.4, 0.1], [4, 4, 1.5], [4, -4, 1.5], [0, 5, 2.5], [0, -5, 2.5], [-6, 0, 3]].map(([f, s, y]) => at.clone().addScaledVector(fwd, f).addScaledVector(side, s).addScaledVector(UP, y)));
    const shots = [{ time: C.police[0], eye, to: eye.clone().addScaledVector(fwd, 0.8), look: () => a.copy(at).addScaledVector(fwd, -this.back), fov: 52, move: (t) => {
      this.back = run * (1 - ease(t));
      if (car) { car.view.addScaledVector(fwd, -this.back); car.spin -= this.step * 30 * (1 - t); }
      else { who.fig.aimR = null; who.fig.pose(POSES.run(t * 9, this.back > 0.1 ? 1 : 0), 14, this.step); who.fig.update(who.pos.x - fwd.x * this.back, who.pos.y, who.pos.z - fwd.z * this.back, yaw); }
    } }];
    // Then the player, seen from the side the police are coming from
    const me = g.player.chest(new THREE.Vector3()), d = at.clone().sub(me).setY(0).normalize(), across = new THREE.Vector3(-d.z, 0, d.x), far = g.player.car ? 6 : 3.2;
    const face = this.spot(me, [0.35, -0.35, 1, -1].map((s) => me.clone().addScaledVector(d, far).addScaledVector(across, s * far).addScaledVector(UP, g.player.car ? 1 : 0.15)), true);
    if (face) shots.push({ time: C.police[1], eye: face, to: face.clone().lerp(me, 0.25), look: () => me, fov: 48 });
    this.play({ title: S.scene.police, sub: S.law.up[g.law.stars], shots, live: false }); sound.wanted();
  }

  arrival(goal) {
    const g = this.g, q = TOWN.places.find((o) => o.id === goal.id), door = q?.door || goal, y = g.player.pos.y, out = q?.door ? Math.atan2(door.x - q.x, door.z - q.z) : g.cam.yaw;
    const base = new THREE.Vector3(door.x, y + 1.6, door.z), look = q?.door ? new THREE.Vector3(lerp(door.x, q.x, 0.45), y + 2.6, lerp(door.z, q.z, 0.45)) : base;
    // Swing round in front of the place, wherever there's a clear view for the whole move
    let best = null;
    for (const [r, h] of [[15, 7], [11, 6], [8, 5], [5, 7]]) { for (const k of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.4, -2.4, 3.1]) {
      const at = (t, l) => new THREE.Vector3(base.x + Math.sin(out + k + t) * r * l, base.y + h * l, base.z + Math.cos(out + k + t) * r * l), from = at(-0.25, 1.25), to = at(0.25, 0.85);
      if (g.physics.clear(base, from) && g.physics.clear(base, to) && g.physics.clear(from, to)) { best = [from, to]; break; }
    } if (best) break; }
    best ||= [base.clone().add(a.set(0.5, 24, 0.5)), base.clone().add(a.set(0.5, 18, 0.5))];
    const quiet = !g.law.stars && !g.thugs.some((t) => t.hostile && !t.dead);
    this.play({ title: q ? S.map.places[q.id] : S.map.arrived, sub: q?.shop ? (g.law.closed ? S.shop.closed : S.scene.shop) : q ? S.map.arrived : "", live: quiet, shots: [{ time: C.arrival, eye: best[0], to: best[1], look: () => look, fov: 55 }] });
    sound.escaped();
  }
  /** The first of these places with a clear view. */
  spot(at, list, strict = false) { return list.find((o) => this.g.physics.clear(at, o)) || (strict ? null : at.clone().addScaledVector(UP, 1.5).add(a.set(0.5, 0, 0.5))); }

  play({ title, sub, shots, live }) {
    const I = this.g.input;
    this.active = true; this.live = live; this.shots = shots; this.i = 0; this.t = 0; this.age = 0; this.back = 0; this.step = 0;
    I.muted = true; I.lookX = I.lookY = 0;
    this.title.textContent = title; this.sub.textContent = sub; this.skipEl.textContent = I.touch ? S.scene.skipTouch : S.scene.skip;
    this.el.hidden = false; this.root.classList.add("scene");
  }
  skip() { if (this.active && this.age > C.hold && this.g.mode === "play") this.end(); }
  end() {
    this.active = this.live = false; this.shots = null; this.root.classList.remove("scene"); this.el.hidden = true;
    const I = this.g.input; I.muted = false; I.pressed.clear(); I.lookX = I.lookY = 0;
  }
  /** Real time passes, whatever the world is doing. */
  tick(real) {
    this.step += real; this.age += real; this.t += real;
    const p = this.g.player, v = p.car;
    if (this.live && v && !v.rail) { const l = v.body.linvel(), k = Math.max(0, 1 - 4 * real); v.body.setLinvel({ x: l.x * k, y: l.y, z: l.z * k }, true); } // pull up
    if (this.t < this.shots[this.i].time) return;
    this.t = 0; this.back = 0;
    if (++this.i >= this.shots.length) this.end();
  }
  /** In place of the usual camera. */
  camera() {
    const s = this.shots[this.i], k = Math.min(1, this.t / s.time), c = this.g.cam, cam = c.cam;
    s.move?.(k); this.step = 0;
    c.pos.lerpVectors(s.eye, s.to, k * k * (3 - 2 * k)); cam.position.copy(c.pos); cam.up.copy(UP);
    this.focus.copy(s.look()); cam.lookAt(this.focus); c.dir.subVectors(this.focus, c.pos).normalize();
    const fov = s.fov + (cam.aspect < 1.5 ? 6 : 0); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
