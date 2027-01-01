import * as THREE from "three";
import { T } from "../data/tuning.js";
import { lerp, clamp } from "../core/util.js";
import { TOWN } from "./town.js";

// hour: sky and haze, light from above, light from below, its strength, sun or moon colour, its strength, how lit the lamps are
const KEYS = [
  [0, "#1b2444", "#8fa3de", "#40385c", 1.15, "#a9c0ff", 0.75, 1], [5, "#232a4a", "#8fa3de", "#40385c", 1.15, "#a9c0ff", 0.6, 1], [6.3, "#d98a6a", "#ffd0b0", "#7a5560", 1.2, "#ffb890", 0.5, 0.5],
  [8, "#f0c08a", "#ffe9c9", "#a8693f", 1.6, "#fff0d0", 2.2, 0], [12, "#f2c893", "#fff0d8", "#b0764a", 1.75, "#fff6e0", 2.7, 0], [16.5, "#f0b878", "#ffe9c9", "#a8693f", 1.65, "#fff0d0", 2.5, 0],
  [18.6, "#ec8f58", "#ffcfa0", "#96553f", 1.35, "#ffb070", 1.9, 0.25], [19.8, "#8a5068", "#c79ab8", "#5a4058", 1.15, "#ff9a78", 0.5, 0.9], [21, "#1f2746", "#8fa3de", "#40385c", 1.15, "#a9c0ff", 0.7, 1], [24, "#1b2444", "#8fa3de", "#40385c", 1.15, "#a9c0ff", 0.75, 1],
].map(([h, sky, top, under, fill, sun, power, lamps]) => ({ h, sky: new THREE.Color(sky), top: new THREE.Color(top), under: new THREE.Color(under), fill, sun: new THREE.Color(sun), power, lamps }));
const MOON = new THREE.Vector3(-0.5, 0.78, -0.37), v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Time of day: light, sky, lamps and headlights. A full day takes 24 minutes. */
export class Day {
  constructor(game, hemi, town) {
    this.g = game; this.hemi = hemi; this.town = town; this.hour = T.day.start; this.fixed = null; this.lamps = 0; this.dir = new THREE.Vector3(0.5, 0.78, 0.37); this.wait = 0;
    const glow = document.createElement("canvas"); glow.width = glow.height = 64;
    const c = glow.getContext("2d"), f = c.createRadialGradient(32, 32, 2, 32, 32, 32); f.addColorStop(0, "#fff"); f.addColorStop(0.5, "#777"); f.addColorStop(1, "#000"); c.fillStyle = f; c.fillRect(0, 0, 64, 64);
    this.pool = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), color: "#ffb65c", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, fog: false });
    const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), street = TOWN.lamps.filter((l) => !l.inside);
    this.pools = new THREE.InstancedMesh(disc, this.pool, street.length);
    street.forEach((l, i) => this.pools.setMatrixAt(i, m.compose(v.set(l.x, l.floor + 0.05, l.z), q.identity(), s.set(11, 1, 11))));
    this.beams = new THREE.InstancedMesh(disc, this.pool, 24);
    for (const p of [this.pools, this.beams]) { p.frustumCulled = false; game.scene.add(p); }
    this.real = Array.from({ length: 4 }, () => { const l = new THREE.PointLight("#ffc27a", 0, 17, 1.4); game.scene.add(l); return l; });
  }
  /** A few real lights near the player; how many depends on the device. */
  quality(n) { this.real.forEach((l, i) => { l.visible = i < n; }); }
  /** Hold one time, for a mission or a mode. Let go, and the clock carries on from there. */
  fix(hour) { this.fixed = hour; if (hour !== null) this.hour = hour; this.wait = 0; }
  step(dt) { if (this.fixed === null) this.hour = (this.hour + dt * 24 / T.day.length) % 24; }
  get night() { return this.lamps > 0.5; }
  get clock() { const n = Math.floor(this.hour * 60); return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(Math.floor(n % 60 / 10) * 10).padStart(2, "0")}`; }

  render(real) {
    const g = this.g, h = this.hour;
    if ((this.wait -= real) <= 0) { // a few times a second is plenty
      this.wait = 0.25;
      const i = Math.max(1, KEYS.findIndex((k) => k.h >= h)), a = KEYS[i - 1], b = KEYS[i], t = (h - a.h) / (b.h - a.h);
      const sky = g.scene.background.copy(a.sky).lerp(b.sky, t); g.scene.fog.color.copy(sky);
      this.hemi.color.copy(a.top).lerp(b.top, t); this.hemi.groundColor.copy(a.under).lerp(b.under, t); this.hemi.intensity = lerp(a.fill, b.fill, t);
      g.sun.color.copy(a.sun).lerp(b.sun, t); g.sun.intensity = lerp(a.power, b.power, t);
      if (h > 5.9 && h < 20.2) { const w = Math.PI * (Math.round(h * 30) / 30 - 5.6) / 14.9; this.dir.set(Math.cos(w) * 0.8, Math.max(0.42, Math.sin(w)), 0.38).normalize(); } else this.dir.copy(MOON);
      this.lamps = lerp(a.lamps, b.lamps, t); this.town.panes.emissiveIntensity = this.lamps * 0.95;
      this.pool.opacity = this.lamps * 0.5; this.pools.visible = this.beams.visible = this.lamps > 0.05;
      const dust = this.storm ||= g.scene.getObjectByName("storm"); dust.material.color.copy(sky).lerp(WARM, 0.35 * (1 - this.lamps * 0.85));
      const p = g.player.pos, near = TOWN.lamps.map((l) => ({ l, d: Math.hypot(l.x - p.x, l.z - p.z) + Math.abs(l.floor - p.y) * 2 })).filter((o) => o.d < 30).sort((x, y) => x.d - y.d);
      this.real.forEach((r, k) => { const o = near[k]; r.userData.want = o ? (o.l.inside ? 1 : this.lamps) * clamp((30 - o.d) / 10, 0, 1) * 26 : 0; if (o) r.position.set(o.l.x, o.l.y - 0.2, o.l.z); });
    }
    for (const r of this.real) r.intensity += (r.userData.want - r.intensity) * Math.min(1, real * 6);
    if (!this.beams.visible) return;
    let n = 0;
    for (const c of g.vehicles) if (c.driver && n < 24 && c.up.y > 0.8 && c.view.distanceToSquared(g.cam.pos) < 8100) {
      v.copy(c.view).addScaledVector(c.fwd, c.k.l / 2 + 5); v.y = c.view.y - c.k.h / 2 - 0.36;
      this.beams.setMatrixAt(n++, m.compose(v, q.setFromAxisAngle(UP, c.yaw), s.set(6, 1, 12)));
    }
    this.beams.count = n; this.beams.instanceMatrix.needsUpdate = true;
  }
}
const WARM = new THREE.Color("#c98d55");
