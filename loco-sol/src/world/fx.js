import * as THREE from "three";
import { range } from "../core/random.js";

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const COL = { spark: new THREE.Color("#ffd76a"), hit: new THREE.Color("#ff9a3d"), dust: new THREE.Color("#d8b482"), tracer: new THREE.Color("#fff0b0"), enemy: new THREE.Color("#ff6a4a"), cash: new THREE.Color("#63c267"), shell: new THREE.Color("#e0483a"), flame: new THREE.Color("#ff7a1e"), smoke: new THREE.Color("#4a4340"), grey: new THREE.Color("#9a9088") };

/** Sparks, dust and tracers: small boxes that live in fixed-size pools. */
export class Fx {
  constructor() { this.bits = []; this.lines = []; this.max = 220; }
  clear() { this.bits.length = this.lines.length = 0; }
  bit(o) { if (this.bits.length >= this.max) this.bits.shift(); this.bits.push(o); }
  burst(at, color, n, speed, { up = 1, life = 0.5, size = 0.07, gravity = 12, n: normal } = {}) {
    for (let i = 0; i < n; i++)
      this.bit({ x: at.x, y: at.y, z: at.z, t: 0, life: life * range(0.6, 1.2), size: size * range(0.6, 1.4), gravity, color,
        vx: range(-1, 1) * speed + (normal?.x || 0) * speed, vy: range(0, 1) * speed * up + (normal?.y || 0) * speed, vz: range(-1, 1) * speed + (normal?.z || 0) * speed });
  }
  spark(at, enemy, normal) {
    if (enemy) this.burst(at, COL.hit, 6, 3.5, { life: 0.35 });
    else { this.burst(at, COL.spark, 3, 3, { life: 0.25, size: 0.04, n: normal }); this.burst(at, COL.dust, 3, 1.2, { life: 0.5, size: 0.1, gravity: 2, n: normal }); }
  }
  dust(at, n = 10, speed = 2.5) { this.burst(at, COL.dust, n, speed, { up: 0.6, life: 0.7, size: 0.16, gravity: 3 }); }
  smoke(at, burning) {
    this.burst(at, burning ? COL.smoke : COL.grey, 1, 0.5, { up: 2, life: 1.3, size: 0.34, gravity: -2.5 });
    if (burning) this.burst(at, COL.flame, 2, 0.9, { up: 2, life: 0.45, size: 0.3, gravity: -4 });
  }
  boom(at) {
    this.burst(at, COL.flame, 26, 9, { life: 0.6, size: 0.8, gravity: 3 }); this.burst(at, COL.spark, 20, 12, { life: 0.5, size: 0.28 });
    this.burst(at, COL.smoke, 22, 4, { up: 1.5, life: 1.8, size: 1, gravity: -2 });
  }
  flash(at) { this.burst(at, COL.spark, 3, 1.5, { life: 0.07, size: 0.14, gravity: 0 }); }
  tracer(a, b, enemy) {
    if (this.lines.length > 40) this.lines.shift();
    this.lines.push({ a: a.clone(), b: new THREE.Vector3(b.x, b.y, b.z), t: 0, enemy });
  }
  update(dt, batch) {
    this.bits = this.bits.filter((b) => (b.t += dt) < b.life);
    for (const b of this.bits) {
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt;
      const k = b.size * (1 - b.t / b.life);
      batch.add(m.makeScale(k, k, k).setPosition(b.x, b.y, b.z), b.color);
    }
    this.lines = this.lines.filter((l) => (l.t += dt) < 0.07);
    for (const l of this.lines) {
      d.subVectors(l.b, l.a);
      const len = d.length(), w = 0.035 * (1 - l.t / 0.09);
      if (len < 0.1) continue;
      // A streak that runs along the path rather than a full beam
      const head = Math.min(1, l.t / 0.05 + 0.35), tail = Math.max(0, head - 0.5);
      p.copy(l.a).addScaledVector(d, (head + tail) / 2);
      batch.add(m.compose(p, q.setFromUnitVectors(Z, d.divideScalar(len)), s.set(w, w, len * (head - tail))), l.enemy ? COL.enemy : COL.tracer);
    }
  }
}
export const FX_COLORS = COL;
