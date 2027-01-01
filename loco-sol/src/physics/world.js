import RAPIER from "rapier";
import { T } from "../data/tuning.js";

export const STATIC = 1, PLAYER = 2, ENEMY = 4, BODY = 8, VEHICLE = 16, POST = 32; // posts stop people and cars, but not shots, sight or the camera
const groups = (member, filter) => (member << 16) | filter;
const ALL = 0xffff;
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };

/** Ramps lean about one axis: tiltX climbs along z, tiltZ along x. */
export const tiltOf = (b) => {
  const a = (b.tiltX || b.tiltZ || 0) / 2, s = Math.sin(a);
  return { x: b.tiltX ? s : 0, y: 0, z: b.tiltZ ? s : 0, w: Math.cos(a) };
};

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
      .setTranslation(b.x, b.y + b.h / 2, b.z).setRotation(tiltOf(b)).setFriction(0.8).setCollisionGroups(groups(b.post ? POST : STATIC, ALL));
    const c = this.world.createCollider(d);
    this.data.set(c.handle, { kind: "static", box: b });
    return c;
  }

  capsule(radius, height, member, owner) {
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(height / 2 - radius, radius).setCollisionGroups(groups(member, 0xffff & ~(BODY | VEHICLE))));
    this.data.set(c.handle, { kind: member === ENEMY ? "enemy" : "player", owner });
    return c;
  }
  setHeight(c, radius, height) { c.setHalfHeight(Math.max(0.01, height / 2 - radius)); }
  remove(c) { this.data.delete(c.handle); this.world.removeCollider(c, false); }

  /** Where a step lets someone up, when the engine's own stepping stalls against its edge. Null if it isn't a step. */
  stepUp(pos, x, z, radius, height) {
    const l = Math.hypot(x, z); if (l < 1e-5) return null;
    const ux = x / l, uz = z / l, h = this.ray({ x: pos.x + ux * (radius + 0.1), y: pos.y + 0.5, z: pos.z + uz * (radius + 0.1) }, { x: 0, y: -1, z: 0 }, 0.48);
    if (!h || h.normal.y < 0.9 || h.t < 0.06) return null;
    const at = { x: pos.x + ux * 0.08, y: pos.y + 0.52 - h.t, z: pos.z + uz * 0.08 };
    return this.fits({ x: at.x, y: at.y + 0.02, z: at.z }, radius - 0.02, height - 0.04) ? at : null;
  }
  /** Slides a character through the world. Returns the real movement and what blocked it. */
  slide(c, d, { ground = false, mask = STATIC | POST } = {}) {
    const k = this.controller;
    if (ground) { k.enableAutostep(0.42, 0.15, false); k.enableSnapToGround(0.42); }
    else { k.disableAutostep(); k.disableSnapToGround(); }
    k.computeColliderMovement(c, d, undefined, groups(ALL, mask));
    const m = k.computedMovement();
    const normals = [];
    for (let i = 0; i < k.numComputedCollisions(); i++) {
      const h = k.computedCollision(i);
      if (h) normals.push({ x: h.normal1.x, y: h.normal1.y, z: h.normal1.z });
    }
    return { x: m.x, y: m.y, z: m.z, grounded: k.computedGrounded(), normals };
  }

  ray(o, d, max, mask = STATIC, except = undefined) {
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, groups(ALL, mask), undefined, except);
    if (!h) return null;
    const t = h.timeOfImpact;
    return { t, normal: h.normal, point: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, ...this.data.get(h.collider.handle) };
  }
  clear(a, b, mask = STATIC, except = undefined) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const l = Math.hypot(d.x, d.y, d.z);
    if (l < 0.01) return true;
    d.x /= l; d.y /= l; d.z /= l;
    return !this.ray(a, d, l - 0.02, mask, except);
  }

  /** Is there room for a character standing (feet) at p? */
  fits(p, radius, height, mask = STATIC) {
    const shape = new RAPIER.Capsule(Math.max(0.01, height / 2 - radius), radius - 0.03);
    return !this.world.intersectionWithShape({ x: p.x, y: p.y + height / 2 + 0.05, z: p.z }, UPRIGHT, shape, undefined, groups(ALL, mask));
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
  /** A chassis on springs. Characters are handled by hand, so it only bumps scenery and other vehicles. */
  vehicle(k, owner) {
    const i = k.mass / 12, n = { x: 0, y: 0, z: 0, w: 1 };
    const inertia = { x: i * (k.l * k.l + 1), y: i * (k.l * k.l + k.w * k.w), z: i * (k.w * k.w + 1) * 1.6 };
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(0.6)
      .setAdditionalMassProperties(k.mass, { x: 0, y: -k.h / 2, z: 0 }, inertia, n));
    const hit = groups(VEHICLE, STATIC | POST | VEHICLE | PLAYER | ENEMY);
    const hull = this.world.createCollider(RAPIER.ColliderDesc.cuboid(k.w / 2, k.h / 2, k.l / 2).setDensity(0).setFriction(0.25).setRestitution(0.1).setCollisionGroups(hit), body);
    this.data.set(hull.handle, { kind: "vehicle", owner });
    if (!k.bike) {
      const tall = k.cab || 0.6, cab = this.world.createCollider(RAPIER.ColliderDesc.cuboid(k.w / 2 - 0.15, tall / 2, k.cab ? k.l * 0.4 : k.l / 4).setTranslation(0, k.h / 2 + tall / 2, 0.2).setDensity(0).setFriction(0.25).setCollisionGroups(hit), body);
      this.data.set(cab.handle, { kind: "vehicle", owner });
    }
    const wheels = this.world.createVehicleController(body);
    wheels.indexUpAxis = 1; wheels.setIndexForwardAxis = 2;
    for (const [x, z] of [[-k.x, k.f], [k.x, k.f], [-k.x, k.r], [k.x, k.r]]) wheels.addWheel({ x, y: -k.h / 2 + 0.2, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.34, k.wheel);
    for (let w = 0; w < 4; w++) {
      wheels.setWheelSuspensionStiffness(w, 42); wheels.setWheelSuspensionCompression(w, 4.2); wheels.setWheelSuspensionRelaxation(w, 5);
      wheels.setWheelMaxSuspensionTravel(w, 0.26); wheels.setWheelMaxSuspensionForce(w, k.mass * 60);
    }
    return { body, wheels };
  }
  springs(wheels) { wheels.updateVehicle(T.step, undefined, groups(ALL, STATIC)); }
  removeVehicle(v) {
    this.world.removeVehicleController(v.wheels);
    for (let i = 0; i < v.body.numColliders(); i++) this.data.delete(v.body.collider(i).handle);
    this.world.removeRigidBody(v.body); v.gone = true;
  }

  removeBody(b) { this.world.removeRigidBody(b); b.gone = true; }
  step() { this.world.step(); }
}
