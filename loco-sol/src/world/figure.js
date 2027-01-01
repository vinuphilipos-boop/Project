import * as THREE from "three";
import { damp } from "../core/util.js";

const DOWN = new THREE.Vector3(0, -1, 0);
const v = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
const KEYS = ["lift", "pitch", "roll", "tP", "tY", "hP", "aLx", "aLz", "eL", "aRx", "aRz", "eR", "lLx", "lLz", "kL", "lRx", "lRz", "kR"];
const REST = Object.fromEntries(KEYS.map((k) => [k, 0]));

/** A jointed box figure. Positive limb angles swing forward; knees bend with negative angles. */
export class Figure {
  constructor(look) {
    const node = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent?.add(o); return o; };
    this.root = node(null, 0, 0, 0);
    this.root.rotation.order = "YXZ";
    this.tilt = node(this.root, 0, 0.9, 0);
    this.torso = node(this.tilt, 0, 0, 0);
    this.head = node(this.torso, 0, 0.6, 0);
    this.armL = node(this.torso, -0.3, 0.5, 0); this.armR = node(this.torso, 0.3, 0.5, 0);
    this.foreL = node(this.armL, 0, -0.3, 0); this.foreR = node(this.armR, 0, -0.3, 0);
    this.legL = node(this.tilt, -0.12, -0.04, 0); this.legR = node(this.tilt, 0.12, -0.04, 0);
    this.shinL = node(this.legL, 0, -0.42, 0); this.shinR = node(this.legR, 0, -0.42, 0);
    this.parts = [];
    this.guns = [];
    const part = (n, x, y, z, w, h, d, color, list = this.parts) =>
      list.push({ n, color: new THREE.Color(color), local: new THREE.Matrix4().compose(v.set(x, y, z).clone(), new THREE.Quaternion(), new THREE.Vector3(w, h, d)) });
    const { skin, shirt, trousers, hair, hat, trim, boots } = look;
    part(this.torso, 0, 0.3, 0, 0.46, 0.52, 0.25, shirt);
    part(this.torso, 0, 0.3, -0.115, 0.14, 0.5, 0.05, trim);
    part(this.torso, 0, 0.02, 0, 0.4, 0.14, 0.26, "#3a2620");
    part(this.head, 0, 0.13, 0, 0.23, 0.26, 0.24, skin);
    part(this.head, 0, 0.2, 0.03, 0.25, 0.18, 0.25, hair);
    if (hat) { part(this.head, 0, 0.28, 0, 0.52, 0.04, 0.52, hat); part(this.head, 0, 0.36, 0, 0.26, 0.15, 0.26, hat); }
    for (const [arm, fore] of [[this.armL, this.foreL], [this.armR, this.foreR]]) {
      part(arm, 0, -0.14, 0, 0.14, 0.32, 0.15, shirt);
      part(fore, 0, -0.14, 0, 0.11, 0.3, 0.12, skin);
    }
    for (const [leg, shin] of [[this.legL, this.shinL], [this.legR, this.shinR]]) {
      part(leg, 0, -0.2, 0, 0.18, 0.44, 0.19, trousers);
      part(shin, 0, -0.18, 0, 0.15, 0.4, 0.16, trousers);
      part(shin, 0, -0.38, -0.04, 0.16, 0.1, 0.28, boots);
    }
    this.gunSets = { none: [], pistol: [], pistols: [], shotgun: [] };
    for (const [n, list] of [[this.foreR, [this.gunSets.pistol, this.gunSets.pistols]], [this.foreL, [this.gunSets.pistols]]])
      for (const l of list) { part(n, 0, -0.42, 0, 0.05, 0.26, 0.07, "#2b2b30", l); part(n, 0, -0.32, 0.06, 0.05, 0.07, 0.13, "#6b4630", l); }
    part(this.foreR, 0, -0.55, 0, 0.06, 0.62, 0.07, "#2b2b30", this.gunSets.shotgun);
    part(this.foreR, 0, -0.18, 0.05, 0.07, 0.3, 0.1, "#6b4630", this.gunSets.shotgun);
    this.gun = "none";
    this.p = { ...REST };
    this.spin = 0;      // extra forward (-) or backward (+) somersault
    this.aimL = null;   // world points the arms reach for
    this.aimR = null;
    this.flash = 0;
  }

  /** Blend towards a pose; anything left out returns to rest. */
  pose(target, rate, dt) {
    const k = damp(rate, dt);
    for (const key of KEYS) this.p[key] += ((target[key] || 0) - this.p[key]) * k;
  }

  update(x, y, z, yaw, rot = null) {
    const p = this.p;
    this.root.position.set(x, y, z);
    if (rot) this.root.quaternion.copy(rot); else this.root.rotation.set(0, yaw, 0);
    this.tilt.position.y = 0.9 + p.lift;
    this.tilt.rotation.set(p.pitch + this.spin, 0, p.roll);
    this.torso.rotation.set(p.tP, p.tY, 0);
    this.head.rotation.x = p.hP;
    this.armL.rotation.set(p.aLx, 0, -p.aLz); this.armR.rotation.set(p.aRx, 0, p.aRz);
    this.foreL.rotation.x = p.eL; this.foreR.rotation.x = p.eR;
    this.legL.rotation.set(p.lLx, 0, -p.lLz); this.legR.rotation.set(p.lRx, 0, p.lRz);
    this.shinL.rotation.x = p.kL; this.shinR.rotation.x = p.kR;
    if (this.aimL || this.aimR) {
      this.root.updateMatrixWorld(true);
      this.reach(this.armL, this.foreL, this.aimL);
      this.reach(this.armR, this.foreR, this.aimR);
    }
  }
  /** Knocked-out figures follow a physics body instead. */
  attach(pos, quat) {
    this.update(0, 0, 0, 0);
    this.root.quaternion.copy(quat);
    this.root.position.copy(v.set(0, -0.85, 0).applyQuaternion(quat).add(pos));
  }
  reach(arm, fore, target) {
    if (!target) return;
    arm.getWorldPosition(v).subVectors(target, v).normalize();
    v.applyQuaternion(this.torso.getWorldQuaternion(q).invert());
    arm.quaternion.setFromUnitVectors(DOWN, v);
    fore.rotation.x = 0;
  }
  muzzle(side, out) {
    this.root.updateMatrixWorld(true);
    return (side ? this.foreL : this.foreR).localToWorld(out.set(0, this.gun === "shotgun" ? -0.88 : -0.57, 0));
  }
  draw(batch) {
    this.root.updateMatrixWorld(true);
    for (const list of [this.parts, this.gunSets[this.gun]])
      for (const part of list) {
        m.multiplyMatrices(part.n.matrixWorld, part.local);
        batch.add(m, this.flash > 0 ? WHITE : part.color);
      }
  }
}
const WHITE = new THREE.Color("#fff3d0");

// ---- Poses -------------------------------------------------------------
export const POSES = {
  idle: (t) => ({ aLz: 0.12, aRz: 0.12, eL: 0.25, eR: 0.25, tP: Math.sin(t * 2) * 0.02 }),
  run: (phase, k) => { // k: 0 standing .. 1 running .. 1.5 sprinting
    const s = Math.sin(phase), c = Math.cos(phase);
    return {
      lift: -0.04 * k + Math.abs(c) * 0.06 * k, tP: -0.16 * k, tY: s * 0.15 * k,
      lLx: s * 0.85 * k, lRx: -s * 0.85 * k, kL: -(0.25 + Math.max(0, c) * 1.1) * k, kR: -(0.25 + Math.max(0, -c) * 1.1) * k,
      aLx: -s * 0.8 * k, aRx: s * 0.8 * k, eL: 0.5 + 0.7 * k, eR: 0.5 + 0.7 * k, aLz: 0.12, aRz: 0.12,
    };
  },
  air: { lLx: 0.7, kL: -1.1, lRx: -0.25, kR: -0.5, aLz: 0.9, aRz: 0.9, eL: 0.4, eR: 0.4, tP: -0.1 },
  crouch: { lift: -0.42, lLx: 1.5, kL: -2.1, lRx: 0.5, kR: -2, tP: -0.35, aLx: 0.7, aRx: 0.7, eL: 1, eR: 1 },
  tuck: { lift: -0.42, lLx: 2, kL: -2.2, lRx: 2, kR: -2.2, tP: -0.7, hP: -0.5, aLx: 1.2, aRx: 1.2, eL: 1.4, eR: 1.4 },
  diveFront: { lift: -0.45, pitch: -1.42, hP: 1, lLx: -0.1, lRx: 0.12, kL: -0.3, kR: -0.12, lLz: 0.15, lRz: 0.15, aLx: 2.8, aRx: 2.8 },
  diveBack: { lift: -0.45, pitch: 1.35, hP: -0.9, lLx: 0.35, lRx: 0.1, kL: -0.5, kR: -0.15, lLz: 0.15, lRz: 0.15, aLx: 1.5, aRx: 1.5 },
  flip: { lLx: 1.2, kL: -1.5, lRx: 0.9, kR: -1.1, aLz: 0.8, aRz: 0.8 },
  climb: { aLx: 2.7, aRx: 2.7, lLx: 1.3, kL: -1.6, lRx: 0.2, kR: -0.6, tP: -0.1 },
  stumble: { tP: 0.5, hP: 0.4, aLz: 1, aRz: 1, lLx: 0.5, kL: -0.7, lift: -0.15 },
  stunned: (t) => ({ tP: -0.45 + Math.sin(t * 5) * 0.1, roll: Math.sin(t * 3) * 0.14, hP: -0.4, aLz: 0.3, aRz: 0.3, lift: -0.1, lLx: 0.35, kL: -0.6, lRx: 0.2, kR: -0.5 }),
  limp: { aLz: 1.2, aRz: 0.9, eL: 0.4, eR: 0.7, lLx: 0.3, kL: -0.6, lLz: 0.3, lRz: 0.25, kR: -0.2, hP: 0.4 },
  flail: (t) => ({ aLz: 1.5 + Math.sin(t * 19) * 0.7, aRz: 1.5 + Math.cos(t * 17) * 0.7, lLx: Math.sin(t * 15) * 0.9, lRx: Math.cos(t * 16) * 0.9, kL: -0.7, kR: -0.9, hP: 0.4 }),
  sit: { lLx: 1.45, kL: -1.1, lRx: 1.45, kR: -1.1, lLz: 0.08, lRz: 0.08, aLx: 1.15, aRx: 1.15, eL: 0.3, eR: 0.3, tP: 0.1 },
  straddle: { lLx: 0.95, kL: -1.35, lRx: 0.95, kR: -1.35, lLz: 0.28, lRz: 0.28, aLx: 1.15, aRx: 1.15, aLz: 0.12, aRz: 0.12, eL: 0.15, eR: 0.15, tP: -0.38, hP: 0.3 },
  punch: [
    { aRx: 1.55, aRz: -0.2, eR: 0, aLx: 0.9, eL: 1.8, tY: 0.5, tP: -0.2, lLx: 0.5, kL: -0.5, lRx: -0.4 },
    { aLx: 1.55, aLz: -0.2, eL: 0, aRx: 0.9, eR: 1.8, tY: -0.5, tP: -0.2, lRx: 0.5, kR: -0.5, lLx: -0.4 },
    { lRx: 1.7, kR: -0.05, tP: 0.35, aLz: 0.9, aRz: 0.9, eL: 0.8, eR: 0.8, lLx: -0.1 },
  ],
};
