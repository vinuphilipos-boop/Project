import * as THREE from "three";
import { T } from "../data/tuning.js";
import { lerp, clamp } from "../core/util.js";
import { TOWN } from "./town.js";
import { light } from "../render/look.js";

// hour: haze, haze towards the sun and its strength, top of the sky, far hills, light from above, light from below, its strength, sun or moon colour, its strength, how lit the lamps are, how much of the daytime grade
const NIGHT = ["#161d38", "#33406a", 0.5, "#0c1126", "#0d1226", "#8fa3de", "#40385c", 1.15, "#a9c0ff"];
const KEYS = [
  [0, ...NIGHT, 0.75, 1, 0], [5, ...NIGHT, 0.6, 1, 0], [6.3, "#a8705c", "#ffb37e", 1.1, "#8a7f90", "#5a4048", "#ffd0b0", "#7a5560", 1.1, "#ffb890", 0.7, 0.5, 0.5],
  [8, "#d0a478", "#ffe294", 2.3, "#e8cca6", "#8a6a44", "#f6ead8", "#a07050", 1.5, "#ffe4c4", 2.9, 0, 1], [12, "#d6b38c", "#ffeab0", 2.1, "#e2d8c0", "#94754c", "#f8f0e0", "#a47654", 1.6, "#ffeed8", 3.2, 0, 1],
  [16.5, "#cf9c6c", "#ffdf88", 2.4, "#ecc99a", "#86643e", "#f4e6d4", "#9c6c4c", 1.5, "#ffdfbc", 3.1, 0, 1], [18.6, "#b8794c", "#ffc070", 2.2, "#b89880", "#6e4630", "#ffcfa0", "#7c4834", 1.05, "#ffac66", 2.3, 0.25, 0.9],
  [19.8, "#6a4250", "#d97a5a", 0.9, "#4a3e58", "#3a2838", "#c79ab8", "#5a4058", 1.1, "#ff9a78", 0.5, 0.9, 0.35], [21, ...NIGHT, 0.7, 1, 0], [24, ...NIGHT, 0.75, 1, 0],
].map(([h, haze, glow, blaze, high, hill, top, under, fill, sun, power, lamps, day]) => ({ h, haze: new THREE.Color(haze), glow: new THREE.Color(glow).multiplyScalar(blaze), high: new THREE.Color(high), hill: new THREE.Color(hill), top: new THREE.Color(top), under: new THREE.Color(under), fill, sun: new THREE.Color(sun), power, lamps, day }));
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
      const sky = g.scene.fog.color.copy(a.haze).lerp(b.haze, t); light.uHaze.value.copy(sky);
      light.uGlow.value.copy(a.glow).lerp(b.glow, t); light.uTop.value.copy(a.high).lerp(b.high, t); light.uHill.value.copy(a.hill).lerp(b.hill, t); light.uDay.value = lerp(a.day, b.day, t);
      this.hemi.color.copy(a.top).lerp(b.top, t); this.hemi.groundColor.copy(a.under).lerp(b.under, t); this.hemi.intensity = lerp(a.fill, b.fill, t);
      g.sun.color.copy(a.sun).lerp(b.sun, t); g.sun.intensity = lerp(a.power, b.power, t);
      if (h > 5.9 && h < 20.2) { const w = Math.PI * (Math.round(h * 30) / 30 - 5.6) / 14.9; this.dir.set(Math.cos(w) * 0.8, Math.max(0.42, Math.sin(w)), 0.38).normalize(); } else this.dir.copy(MOON);
      light.uSun.value.copy(this.dir); light.uSide.value.set(this.dir.x, this.dir.z).normalize();
      this.lamps = lerp(a.lamps, b.lamps, t); this.town.panes.emissiveIntensity = this.lamps * 0.95; this.town.glow.value = this.lamps * 0.7;
      this.pool.opacity = this.lamps * 0.5; this.pools.visible = this.beams.visible = this.lamps > 0.05;
      const dust = this.storm ||= g.scene.getObjectByName("storm"); dust.material.color.copy(sky).lerp(WARM, 0.15 * (1 - this.lamps * 0.85));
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
