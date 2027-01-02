import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { TOWN } from "./town.js";
import { sound } from "../audio/sound.js";

const H = T.heists, m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), LEVEL = new THREE.Quaternion();
const color = (c) => new THREE.Color(c), GLASS = color("#bfe6ea"), FRAME = color("#e0a83a"), STEEL = color("#8b9aa2"), DARK = color("#39434a"), BOMB = color("#a8322a"), LIGHT = color("#ff3b2f"), GOLD = color("#ffc940"), NOTES = color("#5fae68");
const SHINE = { ring: color("#ffe08a"), necklace: color("#8ff3e6"), watch: color("#ffb0c8") };
const V = TOWN.vault, ROOM = Object.fromEntries(["bank", "jewels"].map((id) => { const p = TOWN.places.find((o) => o.id === id); return [id, TOWN.rooms.find((r) => r.x === p.x && r.z === p.z)]; }));
const within = (r, p, k = 0) => Math.abs(p.x - r.x) < r.w / 2 + k && Math.abs(p.z - r.z) < r.d / 2 + k && p.y < r.h;
export const clock = (t) => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, "0")}`;

/** The jeweller's and the bank: what's left to take, what the player is carrying, and how long until they open again. */
export class Heists {
  constructor(game) { this.g = game; this.door = game.physics.box({ ...V, y: 0, plain: true }); this.reset(); }
  reset() {
    this.cases = TOWN.cases.map(() => 2); // 2 whole, 1 smashed with the jewels still in it, 0 empty
    this.piles = TOWN.piles.map(() => 1); this.vault = "shut"; this.fuse = 0; // shut, lit, open
    this.rest = { jewels: 0, bank: 0 }; this.bell = 0; this.near = null; this.where = null;
    this.bombs = 0; this.loot = {}; this.door.setEnabled(true);
  }
  /** Everything the player carries, such as when it's taken away. */
  drop() { this.loot = {}; this.bombs = 0; }
  get worth() { return Object.entries(this.loot).reduce((n, [k, c]) => n + H.loot[k] * c, 0); }
  robbed(id) { return this.rest[id] > 0; }

  // For rewinding
  save() { return [[...this.cases], [...this.piles], this.vault, this.fuse, { ...this.rest }, this.bell, this.bombs, { ...this.loot }]; }
  load([cases, piles, vault, fuse, rest, bell, bombs, loot]) { this.cases = [...cases]; this.piles = [...piles]; this.vault = vault; this.fuse = fuse; this.rest = { ...rest }; this.bell = bell; this.bombs = bombs; this.loot = { ...loot }; this.door.setEnabled(vault !== "open"); }

  step(dt) {
    const g = this.g, p = g.player;
    this.near = null;
    if (g.kind !== "drive") return;
    for (const id of ["jewels", "bank"]) if (this.rest[id] > 0) {
      this.rest[id] -= dt;
      const r = ROOM[id];
      if (this.rest[id] <= 0) { if (Math.hypot(p.pos.x - r.x, p.pos.z - r.z) < 30) this.rest[id] = 0.5; else this.restock(id); } // never while the player is there to see it
    }
    if (this.vault === "lit") { const was = this.fuse; this.fuse -= dt; if (Math.ceil(was * 3) !== Math.ceil(this.fuse * 3)) sound.beep(this.fuse < 1.2); if (this.fuse <= 0) this.blow(); }
    if (this.bell > 0) { const was = this.bell; this.bell -= dt; if (Math.ceil(was * 3) !== Math.ceil(this.bell * 3) && Math.min(...Object.values(ROOM).map((r) => Math.hypot(p.pos.x - r.x, p.pos.z - r.z))) < 50) sound.bell(); }
    if (p.dead || p.car) { this.where = null; return; }
    const here = Object.keys(ROOM).find((id) => within(ROOM[id], p.pos, -0.6)) || null;
    if (here && here !== this.where && this.robbed(here) && !this.spoils(here)) g.hud.message(S.heist.wait(clock(this.rest[here])));
    this.where = here; if (!here) return;

    const d = (o) => Math.hypot(o.x - p.pos.x, o.z - p.pos.z), edge = (o) => Math.hypot(Math.max(0, Math.abs(o.x - p.pos.x) - 0.85), Math.max(0, Math.abs(o.z - p.pos.z) - 0.45)); // from the side of a case
    if (here === "jewels") {
      TOWN.cases.forEach((c, i) => { if (this.cases[i] === 1 && edge(c) < H.reach) { this.cases[i] = 0; this.take(H.cases[i % H.cases.length]); } });
      let best = H.reach, n = -1; TOWN.cases.forEach((c, i) => { if (this.cases[i] === 2 && edge(c) < best) { best = edge(c); n = i; } });
      if (n >= 0 && p.state === "move") { const c = TOWN.cases[n]; this.near = { what: "smash", at: { x: c.x, y: 1.7, z: c.z }, tip: S.heist.smash }; if (g.input.take("use") || g.input.take("melee")) this.smash(n); }
    } else {
      if (this.vault === "open") TOWN.piles.forEach((c, i) => { if (this.piles[i] && d(c) < H.pick) { this.piles[i] = 0; this.take(H.piles[i % H.piles.length]); } });
      if (this.vault === "shut" && p.state === "move" && p.pos.z > V.z && d(V) < 3.2) {
        this.near = { what: "vault", at: { x: V.x, y: 2, z: V.z + 0.3 }, tip: this.bombs ? S.heist.plant : S.heist.need };
        if (g.input.take("use")) { if (!this.bombs) g.hud.message(S.heist.need); else { this.bombs--; this.vault = "lit"; this.fuse = H.fuse; g.hud.message(S.heist.back); } }
      }
    }
  }
  spoils(id) { return id === "jewels" ? this.cases.some(Boolean) : this.piles.some(Boolean); }
  /** Breaking a case, by hand or with a shot, sets off the alarm. */
  smash(i) {
    if (this.cases[i] !== 2) return;
    const c = TOWN.cases[i]; this.cases[i] = 1; sound.glass(); this.g.fx.burst({ x: c.x, y: 1.1, z: c.z }, GLASS, 14, 3, { life: 0.6, size: 0.09 });
    this.alarm("jewels");
  }
  /** A shot through the shop: does it go through a case? */
  struck(from, dir, far) {
    if (this.g.kind !== "drive" || Math.hypot(from.x - ROOM.jewels.x, from.z - ROOM.jewels.z) > 40) return;
    TOWN.cases.forEach((c, i) => { if (this.cases[i] !== 2) return; v.set(c.x - from.x, 1.05 - from.y, c.z - from.z); const t = v.dot(dir); if (t > 0 && t < far + 0.6 && v.addScaledVector(dir, -t).length() < 0.6) this.smash(i); });
  }
  blow() {
    this.vault = "open"; this.fuse = 0; this.door.setEnabled(false);
    this.alarm("bank"); this.g.explosion({ x: V.x, y: 1.3, z: V.z + 0.5 }, true, null, 0.9);
  }
  alarm(id) {
    const g = this.g; if (this.rest[id] > 0) return;
    this.rest[id] = H.rest[id]; this.bell = H.bell; g.alarm(g.player.pos);
    if (g.law.on) g.law.raise(H.stars[id], g.player.pos, true);
  }
  restock(id) { this.rest[id] = 0; if (id === "jewels") this.cases.fill(2); else { this.piles.fill(1); this.vault = "shut"; this.door.setEnabled(true); } }
  take(key) { this.loot[key] = (this.loot[key] || 0) + 1; sound.cash(); this.g.hud.message(S.heist.took(S.loot[key], this.worth)); }
  sell(key) { const n = key === "all" ? this.worth : H.loot[key] * (this.loot[key] || 0); if (key === "all") this.loot = {}; else delete this.loot[key]; this.g.pocket += n; return n; }

  render(boxes, glow, visible) {
    const put = (to, x, y, z, w, h, d, c, rot = LEVEL) => to.add(m.compose(v.set(x, y, z), rot, s.set(w, h, d)), c), t = this.g.clock;
    const close = (r) => visible(r) && Math.hypot(r.x - this.g.cam.pos.x, r.z - this.g.cam.pos.z) < 45;
    if (close(ROOM.jewels)) TOWN.cases.forEach((c, i) => {
      if (this.cases[i] === 2) { put(boxes, c.x, 1.28, c.z, 1.7, 0.05, 0.9, GLASS); for (const a of [-1, 1]) for (const b of [-1, 1]) put(boxes, c.x + a * 0.82, 1.06, c.z + b * 0.42, 0.05, 0.42, 0.05, FRAME); }
      if (this.cases[i]) for (const k of [-0.5, 0, 0.5]) put(glow, c.x + k, 0.95, c.z, 0.2, 0.1, 0.2, SHINE[H.cases[i % H.cases.length]], q.setFromAxisAngle(UP, t + k));
    });
    if (close(ROOM.bank)) {
      if (this.vault === "open") put(boxes, V.x + 0.5, 0.22, V.z + 3, 2.3, 0.35, 2.5, STEEL, q.setFromAxisAngle(UP, 0.5)); // blown off its hinges
      else { put(boxes, V.x, V.h / 2, V.z, V.w, V.h, V.d, STEEL); put(boxes, V.x, 1.4, V.z + 0.3, 0.9, 0.9, 0.12, DARK); put(boxes, V.x, 1.4, V.z + 0.38, 1.2, 0.12, 0.1, FRAME, q.setFromAxisAngle(FWD, 0.5)); put(boxes, V.x, 1.4, V.z + 0.38, 1.2, 0.12, 0.1, FRAME, q.setFromAxisAngle(FWD, 0.5 + Math.PI / 2)); }
      if (this.vault === "lit") { for (const k of [-0.13, 0, 0.13]) put(boxes, V.x + 0.5 + k, 0.9, V.z + 0.4, 0.11, 0.5, 0.11, BOMB); if (Math.ceil(this.fuse * 6) % 2) put(glow, V.x + 0.5, 1.22, V.z + 0.42, 0.12, 0.12, 0.12, LIGHT); }
      if (this.vault === "open") TOWN.piles.forEach((c, i) => { if (!this.piles[i]) return; const gold = H.piles[i % H.piles.length] === "gold"; for (let n = 0; n < 6; n++) put(gold ? glow : boxes, c.x - 0.4 + (n % 3) * 0.4, 0.89 + Math.floor(n / 3) * 0.18, c.z, 0.32, 0.16, 0.6, gold ? GOLD : NOTES); });
    }
  }
}
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
