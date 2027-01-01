import * as THREE from "three";
import { T } from "./data/tuning.js";
import { S } from "./data/strings.js";
import { Input, BINDINGS } from "./core/input.js";
import { seed, rnd, range, int } from "./core/random.js";
import { settings } from "./core/settings.js";
import { clamp } from "./core/util.js";
import { Physics, loadPhysics } from "./physics/world.js";
import { BoxBatch } from "./world/batch.js";
import { buildArena, ARENA } from "./world/arena.js";
import { Fx, FX_COLORS } from "./world/fx.js";
import { POSES } from "./world/figure.js";
import { Player, difficulty } from "./player/player.js";
import { ChaseCamera } from "./player/camera.js";
import { Weapons } from "./player/weapons.js";
import { Combo } from "./player/combo.js";
import { SlowMo } from "./player/slowmo.js";
import { Thug } from "./ai/thug.js";
import { Hud } from "./ui/hud.js";
import { Touch } from "./ui/touch.js";
import { Menu } from "./ui/menu.js";
import { sound } from "./audio/sound.js";

const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const v = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);

class Game {
  constructor(root) {
    this.root = root;
    this.input = new Input();
    this.phone = this.input.touch;
    this.mode = "title"; // title, play, paused, over
    this.practice = false; this.wave = 0; this.pocket = 0;
    this.thugs = []; this.bodies = []; this.drops = [];
    this.acc = 0; this.alpha = 1; this.lastTime = 0; this.spin = 0;
    this.lockFails = 0; this.freeMouse = false; this.escAt = -9;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !this.phone, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(devicePixelRatio, this.phone ? 1.5 : 2));
    r.shadowMap.enabled = !this.phone; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    root.prepend(r.domElement);
    this.canvas = r.domElement;

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color("#f0b878"); s.fog = new THREE.Fog("#f0b878", 45, 130);
    s.add(new THREE.HemisphereLight("#ffe9c9", "#a8693f", 1.7));
    const sun = this.sun = new THREE.DirectionalLight("#fff0d0", 2.6);
    sun.position.set(22, 34, 16);
    if (!this.phone) {
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
    }
    s.add(sun, sun.target);

    this.physics = new Physics();
    buildArena(s, this.physics, !this.phone);
    this.physics.step(); // makes the scenery visible to ray casts
    this.people = new BoxBatch(s, 800, new THREE.MeshLambertMaterial(), !this.phone);
    this.glow = new BoxBatch(s, 420, new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3a2010", transparent: true, opacity: 0.35, depthWrite: false }), 24);
    this.blobs.frustumCulled = false; this.blobs.visible = this.phone; s.add(this.blobs);
    this.fx = new Fx();

    this.on = this.events();
    this.slow = new SlowMo((on) => { sound.slow(on); });
    this.combo = new Combo(this.on);
    this.cam = new ChaseCamera(this);
    this.player = new Player(this);
    this.weapons = new Weapons(this);
    this.touch = new Touch(this, root);
    this.hud = new Hud(this, root);
    this.menu = new Menu(this, root);
    this.rotate = document.createElement("div"); this.rotate.className = "rotate"; this.rotate.textContent = S.rotate; root.append(this.rotate);

    this.listen();
    this.resize();
    this.setTouch(this.input.touch);
    this.toTitle();
    r.setAnimationLoop((t) => this.frame(t));
  }

  /** What the rest of the game reports, turned into sound, sparks and screen effects. */
  events() {
    const muzzle = new THREE.Vector3();
    return {
      tracer: (hand, to) => { this.player.fig.muzzle(hand, muzzle); this.fx.tracer(muzzle, to); this.fx.flash(muzzle); },
      shot: (gun) => { sound[gun](); this.cam.shake(gun === "shotgun" ? 0.5 : 0.16); },
      spark: (at, enemy, n) => { this.fx.spark(at, enemy, n); if (enemy) sound.hit(); },
      enemyShot: (t, to) => { t.fig.muzzle(0, muzzle); this.fx.tracer(muzzle, to, true); this.fx.flash(muzzle); sound.enemy(); },
      warn: () => sound.warn(),
      hurt: (n, from) => { this.hud.hurt(n, from); sound.hurt(); this.cam.shake(0.35); },
      punch: (at, big) => { sound.punch(big); this.cam.shake(big ? 0.6 : 0.25); this.fx.burst({ x: at.x, y: at.y + 1.2, z: at.z }, FX_COLORS.hit, big ? 12 : 5, 4, { life: 0.3 }); },
      swing: () => sound.swing(), jump: () => sound.jump(), reload: () => sound.reload(), weapon: () => sound.reload(),
      land: (fall, at) => { sound.land(fall); if (fall > 1.5) this.fx.dust(at, 8); if (fall > 4) this.cam.shake(0.5); },
      bump: (at) => { sound.land(5); this.cam.shake(0.5); this.fx.dust({ x: at.x, y: at.y + 0.5, z: at.z }, 8); },
      did: (move) => { this.hud.did(move); if (["dive", "wallflip", "roll"].includes(move)) sound.dive(); },
      act: (name, pts) => { this.hud.act(name, pts); sound.act(this.combo.mult); },
      bank: (cash) => { if (cash) { this.hud.message(S.banked(cash)); sound.cash(); } },
      lost: () => { this.hud.message(S.comboLost); sound.lost(); },
      thugDown: (t, dir, knock, style) => this.knockOut(t, dir, knock, style),
      playerDown: () => { this.combo.lose(); sound.down(); this.overT = 2; },
    };
  }

  // ---- Starting, pausing, stopping ----------------------------------------
  start(practice) {
    sound.start();
    this.practice = practice; this.wave = 0; this.waveRest = 0.6; this.pocket = 0; this.overT = 0;
    for (const t of this.thugs) if (!t.dead) this.physics.remove(t.col);
    for (const b of this.bodies) this.physics.removeBody(b.body);
    this.thugs = []; this.bodies = []; this.drops = []; this.fx.clear();
    this.combo.reset(); this.combo.cash = 0; this.combo.best = 0;
    this.slow.active = false; this.slow.scale = 1; this.slow.meter = T.slowmo.meter;
    this.player.reset(); this.weapons.reset(); this.cam.reset(ARENA.start.yaw);
    this.hud.reset();
    if (practice) this.hud.message(S.practiceStart);
    this.resume();
  }
  resume() {
    if (this.sideways()) return;
    if (!this.input.touch && !this.freeMouse && document.pointerLockElement !== this.canvas) return this.capture();
    sound.start();
    this.input.clear(); this.touch.clear();
    this.menu.hide(); this.mode = "play"; this.acc = 0;
    this.root.classList.add("playing");
    document.activeElement?.blur?.();
  }
  /** Ask for the mouse. Play starts once the browser confirms. */
  capture() {
    if (!this.canvas.requestPointerLock) { this.freeMouse = true; return this.resume(); }
    try { this.canvas.requestPointerLock()?.catch?.(() => this.refused()); } catch { this.refused(); }
  }
  refused() {
    if (this.refusing) return; // both the promise and the event report the same refusal
    this.refusing = true; setTimeout(() => { this.refusing = false; }, 50);
    // Browsers hold the mouse back for a moment after Esc; only repeated refusals mean "never"
    if (performance.now() - this.escAt > 2500 && ++this.lockFails >= 2) { this.freeMouse = true; this.resume(); this.hud.message(S.freeMouse); return; }
    if (this.mode === "title" && this.lockFails < 2) { setTimeout(() => this.capture(), 80); return; }
    if (this.mode === "over") this.mode = "paused";
    this.menu.pause(S.clickResume);
  }
  pause(note) {
    if (this.mode !== "play") return;
    this.mode = "paused";
    this.input.clear(); this.touch.clear(); sound.stop();
    this.root.classList.remove("playing");
    if (document.pointerLockElement) document.exitPointerLock();
    this.menu.pause(note);
  }
  toTitle() { this.mode = "title"; this.root.classList.remove("playing"); this.menu.title(); }
  over() {
    this.mode = "over"; this.input.clear(); this.touch.clear(); this.root.classList.remove("playing");
    if (document.pointerLockElement) document.exitPointerLock();
    this.menu.down(this.wave, this.combo.cash + this.pocket);
  }
  sideways() { return this.input.touch && innerHeight > innerWidth; }
  setTouch(on) { this.input.touch = on; this.root.classList.toggle("is-touch", on); }
  settingsChanged() { sound.volume(); this.touch.layout(); }

  listen() {
    const I = this.input;
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || this.mode !== "play") return;
      if (e.code === "Escape") { this.escAt = performance.now(); return this.pause(); }
      const a = BINDINGS[e.code];
      if (!a) return;
      e.preventDefault();
      if (I.touch) this.setTouch(false);
      if (!e.repeat) I.press(a);
    });
    addEventListener("keyup", (e) => { const a = BINDINGS[e.code]; if (a) I.release(a); });
    const buttons = ["fire", null, "focus"];
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.mode !== "play" || e.pointerType === "touch") return;
      const a = buttons[e.button]; if (a) I.press(a);
      if (this.freeMouse) this.canvas.setPointerCapture?.(e.pointerId);
    });
    // A second mouse button doesn't fire pointerdown, so use the mouse events for those
    addEventListener("mousedown", (e) => { const a = buttons[e.button]; if (this.mode === "play" && !I.touch && a && !I.is(a) && e.target === this.canvas) I.press(a); });
    addEventListener("mouseup", (e) => { const a = buttons[e.button]; if (a && !I.touch) I.release(a); });
    addEventListener("mousemove", (e) => {
      if (this.mode !== "play" || I.touch) return;
      if (document.pointerLockElement === this.canvas || this.freeMouse && (e.buttons & 2)) {
        // Some browsers report a wild jump now and then
        I.lookX += clamp(e.movementX, -250, 250) * 0.0023 * settings.sens;
        I.lookY += clamp(e.movementY, -250, 250) * 0.0023 * settings.sens;
      }
    });
    addEventListener("wheel", (e) => {
      if (this.mode !== "play") return;
      e.preventDefault();
      const now = performance.now();
      if (Math.abs(e.deltaY) > 2 && now - (this.wheelAt || 0) > 120) { this.wheelAt = now; I.press(e.deltaY > 0 ? "next" : "prev"); }
    }, { passive: false });
    addEventListener("pointerdown", (e) => {
      const touch = e.pointerType === "touch";
      if (touch !== I.touch) { this.setTouch(touch); if (this.mode === "title") this.menu.title(); }
    }, { capture: true });
    document.addEventListener("pointerlockchange", () => {
      if (document.pointerLockElement === this.canvas) { this.lockFails = 0; if (this.mode !== "play") this.resume(); }
      else if (this.mode === "play" && !I.touch) { this.escAt = performance.now(); this.pause(); }
    });
    document.addEventListener("pointerlockerror", () => this.refused());
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.pause(); });
    addEventListener("blur", () => this.pause());
    addEventListener("resize", () => this.resize());
    for (const t of ["contextmenu", "gesturestart", "dblclick", "selectstart"]) document.addEventListener(t, (e) => e.preventDefault());
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.pause(S.contextLost); });
  }
  resize() {
    this.cam.cam.aspect = innerWidth / innerHeight; this.cam.cam.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    const s = this.sideways();
    this.root.classList.toggle("sideways", s);
    if (s) this.pause();
  }

  // ---- The loop -----------------------------------------------------------
  frame(t) {
    const real = Math.min(0.1, Math.max(0, (t - this.lastTime) / 1000)); // time away never catches up
    this.lastTime = t;
    if (this.manual) return;
    if (this.mode === "play") this.advance(real);
    else if (this.mode === "title") { this.cam.yaw = Math.sin(t / 9000) * 0.5 + 0.5; }
    this.render(this.mode === "paused" ? 0 : real);
  }

  /** Move the game on by some real time. */
  advance(real) {
    const I = this.input;
    I.now += real;
    const k = this.weapons.assist(real);
    this.cam.look(I.lookX * k, I.lookY * k); I.lookX = I.lookY = 0;
    this.slow.tick(real);
    this.acc += real * this.slow.scale;
    let n = 0;
    while (this.acc >= T.step && n++ < T.maxSteps) { this.step(T.step); this.acc -= T.step; }
    if (this.acc > T.step) this.acc = 0; // too slow: run in slow motion rather than freeze
    this.alpha = this.acc / T.step;
    if (this.player.dead && (this.overT -= real) <= 0 && this.mode === "play") this.over();
  }

  step(dt) {
    this.player.step(dt);
    this.weapons.step(dt);
    for (const t of this.thugs) if (!t.dead) t.step(dt);
    this.thugs = this.thugs.filter((t) => !t.dead);
    this.combo.step(dt);
    this.physics.step();
    for (const b of this.bodies) { b.t += dt; b.prevP.copy(b.p); b.prevQ.copy(b.q); b.p.copy(b.body.translation()); b.q.copy(b.body.rotation()); }
    this.bodies = this.bodies.filter((b) => b.t < T.bodies.life && Number.isFinite(b.p.y) && b.p.y > -5 || this.dropBody(b));
    this.collect(dt);
    this.waves(dt);
  }

  mayFire(t) { return this.thugs.filter((o) => o !== t && o.firing).length < difficulty().firing; }

  // ---- Enemies, bodies and drops ------------------------------------------
  waves(dt) {
    if (this.player.dead || this.thugs.length) return;
    if ((this.waveRest -= dt) > 0) return;
    if (this.practice) { // targets in the open that come back
      for (const [x, z] of [[-3, 1], [0, -1], [3, 2], [-10, 9]]) if (Math.hypot(x - this.player.pos.x, z - this.player.pos.z) > 2) this.thugs.push(new Thug(this, { x, z }, true));
      this.waveRest = 2; return;
    }
    const W = T.waves;
    this.wave++; this.waveRest = W.rest;
    if (this.wave > 1) this.player.health = Math.min(T.player.health, this.player.health + W.heal);
    const n = Math.min(W.max, W.first + (this.wave - 1) * W.add);
    const spots = ARENA.spawns.map(([x, z]) => ({ x, z, d: Math.hypot(x - this.player.pos.x, z - this.player.pos.z) + rnd() * 12, seen: this.inView(x, z) }))
      .filter((s) => Math.hypot(s.x - this.player.pos.x, s.z - this.player.pos.z) > W.minSpawn).sort((a, b) => a.seen - b.seen || a.d - b.d);
    for (let i = 0; i < n; i++) this.thugs.push(new Thug(this, spots[i % spots.length]));
    this.thugs.forEach((t, i) => { if (i >= spots.length) { t.pos.x += 1.2; t.place(); } });
    this.hud.message(S.wave(this.wave));
  }
  inView(x, z) {
    v.set(x, 1, z).project(this.cam.cam);
    return +(v.z < 1 && Math.abs(v.x) < 1 && this.physics.clear(this.cam.pos, { x, y: 1.5, z }));
  }

  knockOut(t, dir, knock, style) {
    const l = Math.hypot(dir.x, dir.z) || 1, x = dir.x / l, z = dir.z / l;
    const body = this.physics.body({ x: t.pos.x, y: t.pos.y + 0.9, z: t.pos.z }, t.yaw, { x: x * knock, y: 3 + knock * 0.35, z: z * knock },
      { x: z * 6 + range(-1, 1), y: range(-3, 3), z: -x * 6 + range(-1, 1) });
    const p = new THREE.Vector3(t.pos.x, t.pos.y + 0.9, t.pos.z), r = new THREE.Quaternion().copy(body.rotation());
    t.fig.aimR = null; t.fig.gun = "none"; t.fig.flash = 0;
    this.bodies.push({ body, fig: t.fig, t: 0, p, prevP: p.clone(), q: r, prevQ: r.clone() });
    const cap = this.phone ? T.bodies.phone : T.bodies.desktop;
    while (this.bodies.length > cap) {
      let i = this.bodies.findIndex((b) => !this.inView(b.p.x, b.p.z));
      if (i < 0) i = 0;
      this.dropBody(this.bodies[i]); this.bodies.splice(i, 1);
    }
    const shells = rnd() < 0.55;
    this.drops.push({ x: t.pos.x, y: t.pos.y + 0.35, z: t.pos.z, t: 0, shells, n: shells ? T.drops.shells : int(...T.drops.cash) });
    sound.ko();
    const name = this.combo.kill(style);
    const S_ = T.slowmo, pts = T.combo.points;
    this.slow.refill(clamp(S_.killRefill * pts[name] / pts.dive + S_.killRefill * 0.5, S_.killRefill, S_.killRefillMax));
    if (this.thugs.every((o) => o.dead) && !this.practice) this.hud.message(S.cleared);
  }
  dropBody(b) { this.fx.dust({ x: b.p.x, y: Math.max(0.2, b.p.y), z: b.p.z }, 12, 2); this.physics.removeBody(b.body); return false; }

  collect(dt) {
    const p = this.player;
    this.drops = this.drops.filter((d) => {
      if ((d.t += dt) > T.drops.life) return false;
      if (p.dead || d.t < 0.3 || Math.hypot(d.x - p.pos.x, d.z - p.pos.z) > T.drops.magnet || Math.abs(d.y - p.pos.y) > 1.5) return true;
      if (d.shells) { if (!this.weapons.addShells(d.n)) return true; sound.reload(); }
      else { this.pocket += d.n; sound.cash(); }
      return false;
    });
  }

  // ---- Drawing ------------------------------------------------------------
  render(real) {
    const dt = real * this.slow.scale, a = this.alpha;
    sound.rate = 0.55 + 0.45 * this.slow.scale;
    this.player.render(a, dt);
    for (const t of this.thugs) t.render(a, dt);
    this.cam.update(real);

    this.people.begin(); this.glow.begin();
    if (!this.cam.hidesPlayer || this.mode === "title") this.player.fig.draw(this.people);
    for (const t of this.thugs) t.fig.draw(this.people);
    for (const b of this.bodies) {
      b.fig.pose(b.t < 0.9 ? POSES.flail(b.t) : POSES.limp, 12, dt);
      b.fig.attach(v.lerpVectors(b.prevP, b.p, a), q.slerpQuaternions(b.prevQ, b.q, a));
      b.fig.draw(this.people);
    }
    this.spin += dt * 2.5;
    for (const d of this.drops) {
      if (d.t > T.drops.life - 5 && Math.floor(d.t * 6) % 2) continue; // blink before going
      const s = d.shells ? one.clone().set(0.16, 0.3, 0.16) : one.clone().set(0.34, 0.18, 0.06);
      this.glow.add(m.compose(v.set(d.x, d.y + Math.sin(this.spin + d.x) * 0.06, d.z), q.setFromAxisAngle(UP, this.spin), s), d.shells ? FX_COLORS.shell : FX_COLORS.cash);
    }
    this.fx.update(dt, this.glow);
    this.people.end(); this.glow.end();

    if (this.phone) {
      let n = 0;
      for (const c of [this.player, ...this.thugs]) {
        const h = this.physics.ray({ x: c.view.x, y: c.view.y + 0.4, z: c.view.z }, { x: 0, y: -1, z: 0 }, 9);
        if (h && n < 24) { const k = 1 - h.t / 11; this.blobs.setMatrixAt(n++, m.makeScale(k, 1, k).setPosition(h.point.x, h.point.y + 0.02, h.point.z)); }
      }
      this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
    } else {
      this.sun.target.position.copy(this.player.view);
      this.sun.position.copy(this.player.view).add(v.set(22, 34, 16));
    }
    if (this.mode !== "title") this.hud.update(real);
    this.renderer.render(this.scene, this.cam.cam);
  }
}
const UP = new THREE.Vector3(0, 1, 0);

export async function boot(root) {
  const given = local && new URLSearchParams(location.search).get("seed");
  seed(given ? +given : Date.now());
  await loadPhysics();
  const game = new Game(root);
  if (local) window.__loco = { game, T, settings, Thug, THREE, sound }; // for the automated checks only
}
