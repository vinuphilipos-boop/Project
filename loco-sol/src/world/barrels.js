import * as THREE from "three";
import { T } from "../data/tuning.js";
import { TOWN } from "./town.js";

const m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), UPRIGHT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
const RED = new THREE.Color("#c8331f"), BAND = new THREE.Color("#ffc247");

/** Fuel barrels: a shot or a hard knock sets them off, and they set each other off. fuse: -1 whole, above 0 about to go, 0 gone. */
export class Barrels {
  constructor(game) {
    this.g = game;
    this.list = TOWN.barrels.map((p) => { const b = { x: p.x, y: p.y, z: p.z, fuse: -1, t: 0 }; b.col = game.physics.box({ ...p, w: 0.7, d: 0.7, h: 1, plain: true, barrel: b }); return b; });
  }
  set(b, fuse, t) { b.fuse = fuse; b.t = t; b.col.setEnabled(fuse !== 0); }
  reset() { for (const b of this.list) this.set(b, -1, 0); }
  light(b, delay = 0.08) { if (b.fuse < 0) b.fuse = delay; }
  /** Anything that goes off close by. */
  near(p, r, delay) { for (const b of this.list) if (Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < r) this.light(b, delay); }
  step(dt) {
    const g = this.g, p = g.player.pos;
    for (const b of this.list) {
      if (b.fuse > 0 && (b.fuse -= dt) <= 0) { this.set(b, 0, 0); g.explosion({ x: b.x, y: b.y + 0.5, z: b.z }, true, null, 0.9); }
      else if (b.fuse === 0 && (b.t += dt) > T.barrel.back && Math.hypot(b.x - p.x, b.z - p.z) > 30 && !g.inView(b.x, b.z)) this.set(b, -1, 0);
    }
  }
  render(batch, visible) {
    for (const b of this.list) {
      if (b.fuse === 0 || !visible(b)) continue;
      batch.add(m.compose(v.set(b.x, b.y + 0.5, b.z), UPRIGHT, s.set(1, 0.36, 0.36)), RED);
      batch.add(m.compose(v.set(b.x, b.y + 0.66, b.z), UPRIGHT, s.set(0.16, 0.375, 0.375)), BAND);
    }
  }
}
