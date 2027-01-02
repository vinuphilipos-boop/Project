import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { settings } from "../core/settings.js";
import { POSES } from "../world/figure.js";
import { TOWN } from "../world/town.js";
import { inside } from "../ai/police.js";
import { sound } from "../audio/sound.js";
import { el } from "./hud.js";

const C = T.scenes, a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const INDOORS = TOWN.places.filter((p) => p.keeper).map((q) => ({ q, room: TOWN.rooms.find((r) => r.x === q.x && r.z === q.z) }));
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Short cutscenes. The police arriving stops the clock, so nothing changes while the player can't act; walking into a shop lets the town carry on. */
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
  stop() { this.end(); this.told = false; this.wait = 0; this.at = null; this.due = null; this.last = {}; }
  get on() { return settings.scenes && this.g.kind === "drive"; }
  /** The world stands still. */
  get frozen() { return this.active && !this.live; }

  /** Waits for a moment when a cut wouldn't spoil anything. */
  watch(dt) {
    const g = this.g, p = g.player, L = g.law;
    if (!L.stars) { this.told = false; this.wait = 0; }
    const here = !p.car && !p.dead && INDOORS.find((o) => inside(o.room, p.pos, -0.8))?.q || null;
    if (here !== this.at) { // just walked in, and not in and out a moment ago
      if (this.at) this.last[this.at.id] = g.clock;
      this.at = here; this.due = here && !(g.clock - this.last[here.id] < C.again) && !(here.rob && g.heists.robbed(here.id)) ? here : null;
    }
    if (this.active || !this.on || p.dead) return;
    const calm = !g.slow.active && (p.car ? p.car.down > 1 : p.state === "move" && p.grounded);
    if (this.due && L.stars) this.due = null; // no time for that now
    if (this.due && calm) { const q = this.due; this.due = null; return this.enter(q); }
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

  /** Through the door: whoever is behind the counter sees you come in, then you see them. */
  enter(q) {
    const g = this.g, k = q.keeper, f = new THREE.Vector3(-Math.sin(k.yaw), 0, -Math.cos(k.yaw)), side = new THREE.Vector3(-f.z, 0, f.x), me = g.player.chest(new THREE.Vector3()).setY(1.45), them = new THREE.Vector3(k.x, 1.5, k.z);
    const d = them.clone().sub(me).setY(0).normalize(), across = new THREE.Vector3(-d.z, 0, d.x), from = (at, along, w) => (list) => this.spot(at, list.map(([x, s, y]) => at.clone().addScaledVector(along, x).addScaledVector(w, s).setY(y)));
    const first = from(them, f, side)([[0.3, 1.2, 2.1], [0.3, -1.2, 2.1], [1.2, 1, 2.3], [1.2, -1, 2.3], [1.5, 0, 2.5]]), second = from(me, d, across)([[-1.3, 0.9, 1.9], [-1.3, -0.9, 1.9], [-0.4, 1, 1.9], [-0.4, -1, 1.9], [0.6, 0.5, 1.9], [0.6, -0.5, 1.9]]);
    const near = (eye, at, n) => { const to = eye.clone().lerp(at, n); to.y = eye.y; return g.physics.clear(eye, to) ? to : eye.clone(); };
    const shots = [{ time: C.shop[0], eye: first, to: near(first, me, 0.12), look: () => me, fov: 58 }, { time: C.shop[1], eye: second, to: near(second, them, 0.25), look: () => them, fov: 46 }];
    if (q.show) { const at = new THREE.Vector3(...q.show.look), eye = new THREE.Vector3(...q.show.eye); shots.push({ time: C.rob, eye, to: near(eye, at, 0.3), look: () => at, fov: 50 }); } // what there is to steal
    this.play({ title: S.map.places[q.id], sub: S.scene.say[q.id], shots, live: true }); sound.door();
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
