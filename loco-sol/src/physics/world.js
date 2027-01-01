import RAPIER from "rapier";
import { T } from "../data/tuning.js";

export const STATIC = 1, PLAYER = 2, ENEMY = 4, BODY = 8;
const groups = (member, filter) => (member << 16) | filter;
const ALL = 0xffff;
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };

export async function loadPhysics() { await RAPIER.init(); }

/** Thin layer over the physics engine. Characters are free colliders that we move ourselves. */
export class Physics {
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -T.gravity, z: 0 });
    this.world.timestep = T.step;
    this.data = new Map(); // collider handle -> what it belongs to
    this.controller = this.world.createCharacterController(0.02);
    this.controller.setMaxSlopeClimbAngle(0.8);
    this.controller.setMinSlopeSlideAngle(0.9);
  }

  box(b) {
    const d = RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2)
      .setTranslation(b.x, b.y + b.h / 2, b.z).setFriction(0.8).setCollisionGroups(groups(STATIC, ALL));
    const c = this.world.createCollider(d);
    this.data.set(c.handle, { kind: "static", box: b });
    return c;
  }

  capsule(radius, height, member, owner) {
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(height / 2 - radius, radius).setCollisionGroups(groups(member, 0xffff & ~BODY)));
    this.data.set(c.handle, { kind: member === ENEMY ? "enemy" : "player", owner });
    return c;
  }
  setHeight(c, radius, height) { c.setHalfHeight(Math.max(0.01, height / 2 - radius)); }
  remove(c) { this.data.delete(c.handle); this.world.removeCollider(c, false); }

  /** Slides a character through the world. Returns the real movement and what blocked it. */
  slide(c, d, { ground = false } = {}) {
    const k = this.controller;
    if (ground) { k.enableAutostep(0.42, 0.15, false); k.enableSnapToGround(0.42); }
    else { k.disableAutostep(); k.disableSnapToGround(); }
    k.computeColliderMovement(c, d, undefined, groups(ALL, STATIC));
    const m = k.computedMovement();
    const normals = [];
    for (let i = 0; i < k.numComputedCollisions(); i++) {
      const h = k.computedCollision(i);
      if (h) normals.push({ x: h.normal1.x, y: h.normal1.y, z: h.normal1.z });
    }
    return { x: m.x, y: m.y, z: m.z, grounded: k.computedGrounded(), normals };
  }

  ray(o, d, max, mask = STATIC) {
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, groups(ALL, mask));
    if (!h) return null;
    const t = h.timeOfImpact;
    return { t, normal: h.normal, point: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, ...this.data.get(h.collider.handle) };
  }
  clear(a, b) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const l = Math.hypot(d.x, d.y, d.z);
    if (l < 0.01) return true;
    d.x /= l; d.y /= l; d.z /= l;
    return !this.ray(a, d, l - 0.02);
  }

  /** Is there room for a character standing (feet) at p? */
  fits(p, radius, height) {
    const shape = new RAPIER.Capsule(Math.max(0.01, height / 2 - radius), radius - 0.03);
    return !this.world.intersectionWithShape({ x: p.x, y: p.y + height / 2 + 0.05, z: p.z }, UPRIGHT, shape, undefined, groups(ALL, STATIC));
  }

  /** Loose body for a knocked-out character. Only ever touches the scenery. */
  body(p, yaw, vel, spin) {
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setLinvel(vel.x, vel.y, vel.z).setAngvel(spin).setAngularDamping(0.8).setLinearDamping(0.15).setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.26, 0.78, 0.15).setFriction(0.9).setRestitution(0.25)
      .setCollisionGroups(groups(BODY, STATIC)), b);
    return b;
  }
  removeBody(b) { this.world.removeRigidBody(b); }
  step() { this.world.step(); }
}
