import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp } from "../core/util.js";
import { rnd, range, int } from "../core/random.js";
import { VEHICLE } from "../physics/world.js";
import { difficulty } from "../player/player.js";

const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();

/** One enemy or police shot, from a point, at the player or anyone else. k: damage and accuracy. */
export function shootAt(g, who, from, foe, k, own = undefined) {
  const me = foe === g.player, p = foe;
  a.copy(from); p.chest(b);
  const dist = a.distanceTo(b), past = () => { d.copy(b).sub(a).normalize(); const h = g.physics.ray(a, d, 60); g.on.enemyShot(who, h ? h.point : d.multiplyScalar(60).add(a)); if (h) g.on.spark(h.point, false, h.normal); };
  if (!g.physics.clear(a, b)) return past(); // they got behind something: the wall takes it
  const shield = p.car ? null : g.physics.ray(a, d.subVectors(b, a).normalize(), dist, VEHICLE, own);
  if (shield || p.car && rnd() < 0.6) { // hits the bodywork
    const at = shield ? shield.point : b;
    g.on.enemyShot(who, at); g.on.spark(at, false); (shield ? shield.owner : p.car).damage(k.damage * (shield ? 0.35 : 0.5));
    return;
  }
  let chance = k.accuracy * clamp(1.25 - dist / 40, 0.35, 1);
  if (me) {
    chance *= difficulty().accuracy;
    const fast = Math.hypot(p.vel.x, p.vel.z);
    if (p.state === "dive" || p.state === "flip") chance *= 0.15;
    else if (p.state === "wallrun") chance *= 0.2;
    else if (fast > T.player.run + 0.8) chance *= p.car ? 0.35 : 0.45;
    else if (fast > 2) chance *= 0.75;
    else if (p.still > 1.5) chance = Math.min(0.95, chance * 1.6);
  }
  if (rnd() < chance && !(me && p.invuln > 0)) {
    g.on.enemyShot(who, b);
    if (me) p.hurt(k.damage * difficulty().damage, from);
    else { g.on.spark(b, true); p.hit(k.damage * 1.5, { x: d.x, z: d.z }, 5, null); }
    return;
  }
  b.x += range(0.5, 1.3) * (rnd() < 0.5 ? -1 : 1); b.y += range(-0.3, 0.9); b.z += range(0.5, 1.3) * (rnd() < 0.5 ? -1 : 1);
  past();
}

/** Burst fire for guns that ride on something: a warning, a few shots, a rest. */
export class Burst {
  constructor(k) { this.k = k; this.fireT = -1; this.shots = 0; this.rest = range(0.6, 1.6); }
  get firing() { return this.fireT >= 0; }
  step(dt, may, warn, shoot) {
    this.rest -= dt;
    if (!this.firing) { if (may && this.rest <= 0) { this.fireT = this.k.windup; this.shots = int(...this.k.burst); warn(); } return; }
    if ((this.fireT -= dt) > 0) return;
    this.shots--; this.fireT = this.shots > 0 ? this.k.shotGap : -1;
    if (this.shots <= 0) this.rest = range(...this.k.rest);
    if (may) shoot();
  }
}
