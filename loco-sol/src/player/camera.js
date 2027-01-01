import * as THREE from "three";
import { T } from "../data/tuning.js";
import { clamp, damp, lerp } from "../core/util.js";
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
  reset(yaw) { this.yaw = yaw; this.pitch = -0.08; this.dist = T.camera.dist; this.out = T.camera.dist; this.y = null; this.side = T.camera.side; this.trauma = 0; this.fov = T.camera.fov; }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy * (settings.invert ? -1 : 1), -1.25, 1.1); }
  shake(n) { if (settings.shake) this.trauma = Math.min(1, this.trauma + n); }

  update(real) {
    const g = this.g, C = T.camera, p = g.player.view, focus = g.input.is("focus") && !g.player.dead;
    this.y = this.y === null ? p.y : lerp(this.y, p.y, damp(14, real));
    this.dist = lerp(this.dist, focus ? C.focusDist : C.dist, damp(10, real));
    const fov = (focus ? C.focusFov : g.slow.active && settings.shake ? C.slowFov : C.fov) + (this.cam.aspect < 1.5 ? 6 : 0);
    this.fov = lerp(this.fov, fov, damp(8, real));
    const cp = Math.cos(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.dir.set(-sy * cp, Math.sin(this.pitch), -cy * cp);
    pivot.set(p.x, this.y + (g.player.low && !g.player.dead ? 1.15 : C.up), p.z);
    // Step out to the shoulder first, as far as any wall allows, then back from there
    const beside = g.physics.ray(pivot, { x: cy, y: 0, z: -sy }, C.side + 0.25);
    this.side = lerp(this.side, beside ? Math.max(0, beside.t - 0.25) : C.side, damp(12, real));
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
