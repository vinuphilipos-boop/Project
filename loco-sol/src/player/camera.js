import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, lerp, wrapAngle } from "../core/util.js";
import { settings } from "../core/settings.js";

const pivot = new THREE.Vector3(), want = new THREE.Vector3(), d = new THREE.Vector3();

/** Behind-the-shoulder camera that never looks through walls. */
export class ChaseCamera {
  constructor(game) {
    this.g = game;
    this.cam = new THREE.PerspectiveCamera(T.camera.fov, 1, 0.08, 220);
    this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1);
    this.reset(0);
  }
  reset(yaw) { this.yaw = yaw; this.pitch = -0.08; this.dist = T.camera.dist; this.out = T.camera.dist; this.idle = 9; this.wheel = null; this.y = null; this.side = T.camera.side; this.trauma = 0; this.fov = T.camera.fov; }
  toCar() { this.y = null; this.idle = 9; }
  fromCar() { this.y = null; this.out = Math.min(this.out, T.camera.dist); this.side = 0; }
  look(dx, dy) { if (Math.abs(dx) + Math.abs(dy) > 0.002) this.idle = 0; this.yaw -= dx; this.pitch = clamp(this.pitch - dy * (settings.invert ? -1 : 1), -1.25, 1.1); }
  shake(n) { if (settings.shake) this.trauma = Math.min(1, this.trauma + n); }

  update(real) {
    const g = this.g, C = T.camera, p = g.player.view, car = g.player.car, focus = g.input.is("focus") && !g.player.dead && !car;
    this.idle += real;
    if (car && this.idle > 1.1 && car.speed > 2) { // settle in behind, unless the player is looking around
      const back = car.forward < -3 ? Math.PI : 0, k = damp(3.2, real * g.slow.scale);
      this.yaw += wrapAngle(car.yaw + back - this.yaw) * k; this.pitch += (-0.14 - this.pitch) * k;
    }
    this.y = this.y === null ? p.y : lerp(this.y, p.y, damp(14, real));
    this.dist = lerp(this.dist, car ? car.k.cam : focus ? C.focusDist : C.dist, damp(10, real));
    const fov = (focus ? C.focusFov : g.slow.active && settings.shake ? C.slowFov : C.fov + (car && settings.shake ? Math.min(14, car.speed * 0.4) : 0)) + (this.cam.aspect < 1.5 ? 6 : 0);
    this.fov = lerp(this.fov, fov, damp(8, real));
    const cp = Math.cos(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.dir.set(-sy * cp, Math.sin(this.pitch), -cy * cp);
    pivot.set(p.x, this.y + (car ? 1.75 : g.player.low && !g.player.dead ? 1.15 : C.up), p.z);
    if (car) { pivot.x = car.view.x; pivot.z = car.view.z; this.side = 0; }
    // Step out to the shoulder first, as far as any wall allows, then back from there
    const beside = g.physics.ray(pivot, { x: cy, y: 0, z: -sy }, C.side + 0.25);
    this.side = lerp(this.side, beside ? Math.max(0, beside.t - 0.25) : C.side, damp(12, real));
    if (car) this.side = 0;
    const side = beside ? Math.min(this.side, Math.max(0, beside.t - 0.2)) : this.side;
    pivot.x += cy * side; pivot.z -= sy * side;
    want.copy(pivot).addScaledVector(this.dir, -this.dist);
    want.y += 0.15;
    d.subVectors(want, pivot);
    const l = d.length(); d.divideScalar(l);
    const h = g.physics.ray(pivot, d, l + 0.25);
    const reach = h ? Math.max(0.15, h.t - 0.25) : l;
    this.out = reach < this.out ? reach : lerp(this.out, reach, damp(8, real)); // in at once, out gently
    this.pos.copy(pivot).addScaledVector(d, Math.min(this.out, reach));
    this.trauma = Math.max(0, this.trauma - real * 1.8);
    const s = this.trauma * this.trauma * 0.05, t = performance.now() / 1000;
    this.cam.position.copy(this.pos);
    this.cam.rotation.set(this.pitch + Math.sin(t * 61) * s, this.yaw + Math.sin(t * 53) * s, Math.sin(t * 47) * s, "YXZ");
    if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld();
  }
  get hidesPlayer() { return this.out < 0.9; }
}
