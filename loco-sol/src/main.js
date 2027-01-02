import * as THREE from "three";
import { T } from "./data/tuning.js";
import { S } from "./data/strings.js";
import { Input, BINDINGS } from "./core/input.js";
import { seed, rnd, range, int } from "./core/random.js";
import { settings } from "./core/settings.js";
import { clamp, view, fullscreen, yawOf } from "./core/util.js";
import { Physics, loadPhysics } from "./physics/world.js";
import { BoxBatch } from "./world/batch.js";
import { TOWN, EDGE } from "./world/town.js";
import { buildTown } from "./world/build.js";
import { Day } from "./world/day.js";
import { dressAll, light } from "./render/look.js";
import { Post } from "./render/post.js";
import { sky } from "./render/sky.js";
import { Barrels } from "./world/barrels.js";
import { Fx, FX_COLORS } from "./world/fx.js";
import { POSES } from "./world/figure.js";
import { Player, difficulty } from "./player/player.js";
import { ChaseCamera } from "./player/camera.js";
import { Weapons } from "./player/weapons.js";
import { Combo } from "./player/combo.js";
import { SlowMo } from "./player/slowmo.js";
import { Rewind } from "./rewind/recorder.js";
import { Thug } from "./ai/thug.js";
import { Law } from "./ai/law.js";
import { Crowd } from "./ai/crowd.js";
import { freeSpot } from "./ai/nav.js";
import { Traffic } from "./vehicles/traffic.js";
import { wheelGeometry, PAINTS } from "./vehicles/models.js";
import { Fleet } from "./vehicles/fleet.js";
import { People } from "./world/people.js";
import { loadCast } from "./world/cast.js";
import { Quality } from "./core/quality.js";
import { PerfTest } from "./ui/perf.js";
import { Scenes } from "./ui/scene.js";
import { Shops } from "./world/shops.js";
import { Heists } from "./world/heists.js";
import { wet } from "./world/country.js";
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
    this.mode = "title"; // title, play, paused, over
    this.kind = "waves"; // waves, practice, drive, perf
    this.streets = false; this.fullAt = -1e9; this.wave = 0; this.pocket = 0; this.clock = 0; this.perf = null;
    this.thugs = []; this.bodies = []; this.drops = []; this.vehicles = []; this.mine = null;
    this.cost = { physics: 0, logic: 0, draw: 0 }; this.alarmed = 0; this.jail = 0; this.term = 0;
    this.acc = 0; this.alpha = 1; this.lastTime = 0; this.spin = 0;
    this.lockFails = 0; this.freeMouse = false; this.escAt = -9;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !this.input.touch, powerPreference: "high-performance" });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.CustomToneMapping; r.info.autoReset = false; // the grade in render/look.js; one frame is several passes
    this.post = new Post(r); this.shade = document.createElement("div"); this.shade.className = "shade";
    root.prepend(r.domElement, this.shade);
    this.canvas = r.domElement;

    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.Fog("#f0b878", 45, 130); s.add(sky());
    const hemi = new THREE.HemisphereLight("#ffe9c9", "#a8693f", 1.7); s.add(hemi);
    const sun = this.sun = new THREE.DirectionalLight("#fff0d0", 2.6);
    sun.position.set(22, 34, 16);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    s.add(sun, sun.target);

    this.physics = new Physics();
    this.town = buildTown(s, this.physics);
    this.barrels = new Barrels(this);
    this.physics.step(); // makes the scenery visible to ray casts
    const lit = new THREE.MeshLambertMaterial();
    this.people = new BoxBatch(s, 900, lit, true); this.folk = this.people.folk = new People(s); this.fleet = new Fleet(s, this.town.soil);
    this.wheels = new BoxBatch(s, 120, new THREE.MeshLambertMaterial({ flatShading: true }), true, wheelGeometry());
    this.glow = new BoxBatch(s, 460, new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3a2010", transparent: true, opacity: 0.35, depthWrite: false }), 90);
    this.blobs.frustumCulled = false; s.add(this.blobs);
    this.fx = new Fx();

    this.day = new Day(this, hemi, this.town);
    this.on = this.events();
    this.slow = new SlowMo((on) => { sound.slow(on); });
    this.combo = new Combo(this.on);
    this.rewind = new Rewind(this);
    this.cam = new ChaseCamera(this);
    this.player = new Player(this);
    this.weapons = new Weapons(this);
    this.crowd = new Crowd(this);
    this.traffic = new Traffic(this);
    this.law = new Law(this);
    this.heists = new Heists(this);
    this.shops = new Shops(this);
    this.quality = new Quality(this);
    this.touch = new Touch(this, root);
    this.hud = new Hud(this, root);
    this.scenes = new Scenes(this, root);
    this.menu = new Menu(this, root);
    this.rotate = document.createElement("div"); this.rotate.className = "rotate"; this.rotate.textContent = S.rotate; root.append(this.rotate);
    if (fullscreen.able) { // also turns the picture, for phones with rotation locked
      const b = document.createElement("button"); b.className = "go"; b.type = "button"; b.textContent = S.set.full;
      b.addEventListener("click", () => this.fill()); this.rotate.append(b);
    }

    dressAll(s);
    this.listen();
    this.resize();
    this.setTouch(this.input.touch);
    this.toTitle();
    r.setAnimationLoop((t) => this.frame(t));
  }

  get practice() { return this.kind === "practice"; }
  /** Nothing at stake, so rewinds are free. */
  get sandbox() { return this.kind === "practice"; }
  /** Whoever the player can aim at by themselves: never bystanders, never police who aren't after them. */
  *targets() { for (const t of this.thugs) if (t.hostile) yield t; yield* this.gunners(); }
  *gunners() { const L = this.law; if (L.stars) for (const u of L.units) if (u.manned) yield u; if (L.heli && !L.heli.dead) yield L.heli; }

  applyQuality(q, pixels) {
    const sh = this.sun.shadow, size = q.shadow === 2 ? 2048 : 1024, r = q.shadow === 2 ? 42 : 24;
    this.renderer.setPixelRatio(pixels);
    this.folk.reach = q.people; this.fleet.reach = q.cars;
    this.post.use(q.post, this.input.touch ? 0 : 4); this.shade.hidden = this.post.on;
    this.sun.castShadow = q.shadow > 0; this.blobs.visible = !q.shadow;
    for (const m of this.town.meshes) m.castShadow = q.shadow === 2;
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; }
    this.day.quality(q.lights);
    Object.assign(sh.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 120 }); sh.camera.updateProjectionMatrix();
    this.scene.fog.near = q.view * 0.06; this.scene.fog.far = q.view;
    this.cam.cam.far = q.view * 1.1; this.cam.cam.updateProjectionMatrix();
  }

  /** What the rest of the game reports, turned into sound, sparks and screen effects. */
  events() {
    const muzzle = new THREE.Vector3();
    return {
      tracer: (hand, to) => { this.player.fig.muzzle(hand, muzzle); this.fx.tracer(muzzle, to); this.fx.flash(muzzle); },
      shot: (gun) => { sound[gun](); this.cam.shake(gun === "shotgun" ? 0.5 : 0.16); },
      spark: (at, enemy, n) => { this.fx.spark(at, enemy, n); if (enemy) sound.hit(); },
      enemyShot: (t, to) => { if (t.muzzle) t.muzzle(muzzle); else t.fig.muzzle(0, muzzle); this.fx.tracer(muzzle, to, true); this.fx.flash(muzzle); sound.enemy(); },
      warn: () => sound.warn(),
      hurt: (n, from) => { this.hud.hurt(n, from); sound.hurt(); this.cam.shake(0.35); },
      punch: (at, big) => { sound.punch(big); this.cam.shake(big ? 0.6 : 0.25); this.fx.burst({ x: at.x, y: at.y + 1.2, z: at.z }, FX_COLORS.hit, big ? 12 : 5, 4, { life: 0.3 }); },
      crash: (c, blow) => { if (blow > 7) this.barrels.near(c.pos, 3.6, 0.1); if (Math.hypot(c.pos.x - this.player.pos.x, c.pos.z - this.player.pos.z) > 50) return; sound.crash(blow); this.fx.burst(c.local(0, 0.1, -c.k.l / 2, muzzle), FX_COLORS.spark, 8, 5, { life: 0.35 }); if (c === this.player.car) this.cam.shake(Math.min(1, blow / 12)); },
      fire: (c) => { sound.fire(); if (c === this.player.car) this.hud.message(S.onFire); },
      door: () => sound.door(), blocked: () => this.hud.message(S.blocked),
      bystander: (mine) => { if (mine) this.combo.lose(); sound.ko(); },
      stars: (n) => { this.hud.message(S.law.up[n]); sound.wanted(); },
      escaped: () => { this.hud.message(S.law.escaped); sound.escaped(); },
      struggle: () => { sound.punch(false); this.cam.shake(0.3); },
      heliDown: (h, style) => { sound.boom(); this.fx.burst(h.pos, FX_COLORS.flame, 14, 6, { life: 0.6, size: 0.5 }); if (style) { this.combo.kill("heli"); this.hud.message(S.law.heli); } },
      swing: () => sound.swing(), jump: () => sound.jump(), reload: () => sound.reload(), weapon: () => sound.reload(),
      land: (fall, at) => { sound.land(fall); if (fall > 1.5) this.fx.dust(at, 8); if (fall > 4) this.cam.shake(0.5); },
      bump: (at) => { sound.land(5); this.cam.shake(0.5); this.fx.dust({ x: at.x, y: at.y + 0.5, z: at.z }, 8); },
      did: (move) => { if (move === "car") this.mine = this.player.car; this.hud.did(move); if (["dive", "wallflip", "roll", "leap"].includes(move)) sound.dive(); },
      act: (name, pts) => { this.hud.act(name, pts); sound.act(this.combo.mult); },
      bank: (cash) => { if (cash) { this.hud.message(S.banked(cash)); sound.cash(); } },
      lost: () => { this.hud.message(S.comboLost); sound.lost(); },
      thugDown: (t, dir, knock, style) => this.knockOut(t, dir, knock, style),
      token: () => { if (this.rewind.earn()) { this.hud.message(S.rewindEarned); sound.token(); } },
      playerDown: () => { this.combo.lose(); if (this.player.busted) this.hud.message(S.law.busted); sound.down(); this.overT = this.rewind.ready ? T.rewind.offer : 2; },
    };
  }

  // ---- Starting, pausing, stopping ----------------------------------------
  start(kind, minutes = 1) {
    sound.start();
    this.perf?.stop(); this.perf = null; this.scenes.stop();
    this.kind = kind; this.streets = kind === "drive" || kind === "perf"; this.mine = null; this.wave = 0; this.waveRest = 0.6; this.pocket = 0; this.overT = 0; this.jail = 0;
    this.law.reset(); this.law.on = this.streets;
    for (const t of this.thugs) if (!t.dead) this.physics.remove(t.col);
    for (const b of this.bodies) this.physics.removeBody(b.body);
    this.thugs = []; this.bodies = []; this.drops = []; this.fx.clear();
    this.traffic.clear(); this.crowd.clear();
    this.rewind.cancel(); this.rewind.clear(); this.rewind.tokens = this.sandbox ? T.rewind.max : T.rewind.start;
    this.combo.reset(); this.combo.cash = 0; this.combo.best = 0;
    this.slow.active = false; this.slow.scale = 1; this.slow.meter = T.slowmo.meter;
    this.player.reset(); this.weapons.reset(); this.shops.reset(); this.heists.reset(); if (kind === "drive") this.pocket = T.shops.start; this.cam.reset(TOWN.start.yaw); this.barrels.reset(); this.dust = 0;
    this.day.fix(null); this.day.hour = kind === "waves" ? T.day.waves : T.day.start; this.day.fix(kind === "perf" ? T.day.perf : kind === "practice" ? T.day.start : null);
    this.cam.update(0);
    if (kind !== "perf") for (const [type, x, z, n] of [["sedan", -7.5, 11, 0], ["bike", 3.5, 11.5, 1], ["pickup", -11, 9.5, 3]]) this.traffic.add(type, { x, z, yaw: Math.PI }, PAINTS[n]).keep = true;
    this.root.classList.toggle("perf", kind === "perf"); this.root.classList.toggle("nomap", kind === "practice");
    if (kind === "perf") this.perf = new PerfTest(this, minutes);
    this.traffic.manage(true); this.crowd.manage(true); if (this.law.on && !this.perf) this.law.manage(true);
    this.hud.reset(); this.hud.map.set(null);
    if (this.practice) this.hud.message(S.practiceStart);
    if (kind === "drive") this.hud.message(S.driveStart);
    this.resume();
  }
  fill() { this.fullAt = performance.now(); return fullscreen.enter(); }
  resume() {
    if (this.input.touch && settings.full) this.fill();
    if (this.sideways()) return;
    if (!this.input.touch && !this.freeMouse && this.kind !== "perf" && document.pointerLockElement !== this.canvas) return this.capture();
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
    if (this.kind === "perf") { // a break would spoil the numbers
      this.perf?.stop(); this.perf = null; this.input.clear(); sound.stop();
      return this.toTitle(S.perf.stopped);
    }
    this.mode = "paused";
    this.input.clear(); this.touch.clear(); sound.stop();
    this.root.classList.remove("playing");
    if (document.pointerLockElement) document.exitPointerLock();
    this.menu.pause(note);
  }
  /** The whole town, from play or from the pause menu. */
  openMap() { if (this.mode === "play") this.pause(); if (this.mode === "paused") this.menu.map(); }
  /** At the counter. The world waits. */
  openShop(id) { this.pause(); if (this.mode === "paused") this.menu.shop(id); }
  /** After being arrested or going down in town: cash and loot gone, stars gone. Then a spell in the cell, or back on the street. */
  wake() {
    this.scenes.stop();
    const p = this.player, cell = TOWN.cell, term = this.term, at = term ? { x: cell.x + 0.6, z: cell.z + 0.6 } : TOWN.places.find((q) => q.id === "clinic").door; this.jail = term; this.term = 0; this.heists.drop();
    this.law.clear(); for (const t of this.thugs) if (!t.dead) this.physics.remove(t.col);
    for (const b of this.bodies) this.physics.removeBody(b.body);
    this.thugs = []; this.bodies = []; this.drops = []; this.fx.clear(); this.traffic.clear(); this.crowd.clear(); this.mine = null;
    this.combo.reset(); this.combo.cash = this.pocket = 0; this.slow.active = false; this.slow.scale = 1; this.slow.meter = T.slowmo.meter;
    p.reset(); p.teleport(at.x, 0.02, at.z); p.safe.copy(p.pos); p.yaw = p.viewYaw = -Math.PI / 2; this.weapons.reset(); if (term) this.weapons.current = "fists"; this.cam.reset(-Math.PI / 2); this.cam.update(0);
    this.rewind.cancel(); this.rewind.clear(); this.rewind.tokens = T.rewind.start;
    this.traffic.manage(true); this.crowd.manage(true); this.law.manage(true); this.hud.reset(); this.resume();
  }
  /** Time served: out of the sheriff's front door, with the guns handed back. */
  release() {
    const p = this.player, at = TOWN.places.find((q) => q.id === "sheriff").door; this.jail = 0;
    p.setLow(false, true); p.set("move"); p.vel.set(0, 0, 0); p.teleport(at.x, 0.02, at.z); p.safe.copy(p.pos); p.yaw = p.viewYaw = -Math.PI / 2; this.weapons.reset(); this.cam.reset(-Math.PI / 2); this.rewind.clear(); this.hud.message(S.law.out); sound.door();
  }
  toTitle(note) { this.scenes.stop(); this.rewind.cancel(); this.mode = "title"; this.root.classList.remove("playing"); sound.engine(false); sound.siren(0); sound.rotor(0); this.menu.title(note); }
  perfDone(report) { this.perf = null; this.mode = "title"; this.input.clear(); this.root.classList.remove("playing"); sound.stop(); this.report = report; this.menu.report(report); }
  over() {
    this.mode = "over"; this.input.clear(); this.touch.clear(); this.root.classList.remove("playing");
    if (document.pointerLockElement) document.exitPointerLock();
    this.term = this.kind === "drive" && this.law.stars ? T.law.jail[this.law.stars - 1] : 0; // going down while wanted counts as caught
    this.kind === "drive" ? this.menu.busted(this.player.busted, this.combo.cash + this.pocket, this.heists.worth > 0, this.term) : this.menu.down(this.wave, this.combo.cash + this.pocket);
  }
  sideways() { return this.input.touch && view.h > view.w; }
  setTouch(on) { this.input.touch = on; this.root.classList.toggle("is-touch", on); }
  settingsChanged() {
    sound.volume(); this.touch.layout();
    const q = settings.quality !== "auto" ? settings.quality : settings.detected || this.quality.name;
    if (q !== this.quality.name) this.quality.use(q);
  }

  listen() {
    const I = this.input;
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || this.mode !== "play") return;
      if (this.kind === "perf" && e.code !== "Escape") return;
      if (e.code === "Escape") { this.escAt = performance.now(); return this.pause(); }
      if (e.code === "KeyM") { this.escAt = performance.now(); return this.openMap(); }
      if (this.scenes.active && ["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (!e.repeat) this.scenes.skip(); return; }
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
    addEventListener("blur", () => { if (performance.now() - this.fullAt > 1000) this.pause(); }); // going full screen can blur for a moment
    addEventListener("resize", () => this.resize());
    new ResizeObserver(() => { if (this.root.clientWidth !== view.w || this.root.clientHeight !== view.h) this.resize(); }).observe(this.root);
    for (const t of ["contextmenu", "gesturestart", "dblclick", "selectstart"]) document.addEventListener(t, (e) => e.preventDefault());
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.pause(S.contextLost); });
  }
  resize() {
    // Measure the element itself: after a turn, some phones report the window's old size
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    view.w = w; view.h = h;
    this.cam.cam.aspect = w / h; this.cam.cam.updateProjectionMatrix();
    this.renderer.setSize(w, h, false); // the style sheet stretches the picture to the edges
    this.touch.layout();
    const s = this.sideways();
    this.root.classList.toggle("sideways", s);
    if (s) this.pause();
  }

  // ---- The loop -----------------------------------------------------------
  frame(t) {
    const raw = Math.max(0, (t - this.lastTime) / 1000), real = Math.min(0.1, raw); // time away never catches up
    this.lastTime = t;
    if (this.manual) return;
    const began = performance.now();
    this.cost.physics = 0;
    if (this.mode === "play") this.advance(real);
    else if (this.mode === "title") { this.quality.measure(raw); this.cam.yaw = Math.sin(t / 9000) * 0.5 + 0.5; }
    const mid = performance.now();
    this.render(this.mode === "paused" ? 0 : real);
    this.cost.logic = mid - began - this.cost.physics; this.cost.draw = performance.now() - mid;
    if (this.mode === "play" && raw < 1) { this.quality.tick(raw); this.perf?.frame(raw, this.cost); }
  }

  /** Move the game on by some real time. */
  advance(real) {
    const I = this.input;
    I.now += real;
    if (this.scenes.active) { const still = this.scenes.frozen; this.scenes.tick(real); if (still) return; }
    if (this.rewind.active) return this.rewind.tick(real);
    if (I.take("rewind") && this.rewind.begin()) return;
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
    this.clock += dt; this.alarmed -= dt; this.day.step(dt);
    this.perf?.step(dt);
    if (this.jail > 0) {
      const c = TOWN.cell, p = this.player.pos; if ((this.jail -= dt) <= 0) this.release(); else if (Math.abs(p.x - c.x) > c.w / 2 || Math.abs(p.z - c.z) > c.d / 2) this.player.teleport(c.x + 0.6, 0.02, c.z + 0.6);
    }
    this.shops.step(); this.heists.step(dt);
    this.player.step(dt);
    this.weapons.step(dt);
    for (const t of this.thugs) if (!t.dead) t.step(dt);
    this.thugs = this.thugs.filter((t) => !t.dead);
    this.combo.step(dt);
    this.traffic.step(dt); this.crowd.step(dt); this.law.step(dt);
    const t0 = performance.now();
    for (const v of this.vehicles) v.before(dt);
    this.physics.step();
    this.cost.physics += performance.now() - t0;
    for (const v of [...this.vehicles]) v.after(dt);
    this.player.ride();
    for (const b of this.bodies) { b.t += dt; b.prevP.copy(b.p); b.prevQ.copy(b.q); b.p.copy(b.body.translation()); b.q.copy(b.body.rotation()); }
    this.bodies = this.bodies.filter((b) => b.t < T.bodies.life && Number.isFinite(b.p.y) && b.p.y > -5 || this.dropBody(b));
    this.barrels.step(dt);
    this.edge(dt);
    this.collect(dt);
    this.waves(dt);
    this.scenes.watch(dt);
    this.rewind.step(dt);
  }

  /** The dust storm at the edge of the world: a warning, then it turns you round. */
  edge(dt) {
    const p = this.player, o = p.car || p, x = Math.abs(o.pos.x), z = Math.abs(o.pos.z), far = Math.max(x, z), S_ = T.storm;
    if (far > EDGE && this.dust < 0.01) this.hud.message(S.storm);
    const want = clamp((far - EDGE) / (S_.turn - EDGE), 0, 1);
    this.dust = Math.max(want, this.dust - dt * 0.8);
    if (far < S_.turn || p.dead) return;
    const nx = clamp(o.pos.x, -S_.out, S_.out), nz = clamp(o.pos.z, -S_.out, S_.out), yaw = x > z ? yawOf(-o.pos.x, 0) : yawOf(0, -o.pos.z);
    if (p.car) { const v = p.car; v.place(nx, nz, yaw); v.body.setLinvel({ x: v.fwd.x * 8, y: 0, z: v.fwd.z * 8 }, true); v.vel.copy(v.body.linvel()); v.born = 0; p.ride(); }
    else { const s = freeSpot({ x: nx, z: nz }); p.setLow(false, true); p.teleport(s.x, s.y + 0.02, s.z); p.vel.set(0, 0, 0); p.yaw = p.viewYaw = yaw; if (p.state !== "move") { this.slow.end(); p.set("move"); } }
    this.cam.yaw = yaw; this.cam.y = null; this.dust = 1.4; this.hud.message(S.stormTurn);
  }

  /** Only so many shoot at the player at once. Gangs and police shooting at each other don't count. */
  mayFire(t) {
    if (t.foe && t.foe !== this.player) return true;
    if (this.law.giving) return false;
    let n = 0; for (const o of this.thugs) if (o !== t && o.firing && o.foe === this.player) n++; for (const o of this.gunners()) if (o !== t && o.firing) n++;
    return n < difficulty().firing;
  }

  // ---- Enemies, bodies and drops ------------------------------------------
  waves(dt) {
    if (this.player.dead || this.thugs.length || this.kind === "drive" || this.kind === "perf") return;
    if ((this.waveRest -= dt) > 0) return;
    if (this.practice) { // targets in the open that come back
      for (const [x, z] of [[-3, 1], [0, -1], [3, 2], [-10, 9]]) if (Math.hypot(x - this.player.pos.x, z - this.player.pos.z) > 2) this.thugs.push(new Thug(this, { x, z }, true));
      this.waveRest = 2; return;
    }
    const W = T.waves;
    this.wave++; this.waveRest = W.rest;
    if (this.wave > 1) this.player.health = Math.min(T.player.health, this.player.health + W.heal);
    const n = Math.min(W.max, W.first + (this.wave - 1) * W.add);
    const spots = TOWN.spawns.map(([x, z]) => freeSpot({ x, z })).map(({ x, y, z }) => ({ x, y, z, d: Math.hypot(x - this.player.pos.x, z - this.player.pos.z) + rnd() * 12, seen: this.inView(x, z) }))
      .filter((s) => Math.hypot(s.x - this.player.pos.x, s.z - this.player.pos.z) > W.minSpawn).sort((a, b) => a.seen - b.seen || a.d - b.d);
    for (let i = 0; i < n; i++) this.thugs.push(new Thug(this, spots[i % spots.length]));
    this.thugs.forEach((t, i) => { if (i >= spots.length) { t.pos.x += 1.2; t.place(); } });
    this.hud.message(S.wave(this.wave));
  }
  inView(x, z) {
    v.set(x, 1, z).project(this.cam.cam);
    return +(v.z < 1 && Math.abs(v.x) < 1 && this.physics.clear(this.cam.pos, { x, y: 1.5, z }));
  }

  /** Somewhere on the ground near the player that they can't see. */
  hiddenSpot(min, max, p = this.player.pos) {
    for (let i = 0; i < 16; i++) {
      const t = rnd() * Math.PI * 2, d = range(min, max), s = freeSpot({ x: clamp(p.x + Math.cos(t) * d, -EDGE, EDGE), z: clamp(p.z + Math.sin(t) * d, -EDGE, EDGE) });
      if (s && Math.hypot(s.x - p.x, s.z - p.z) > min * 0.7 && !this.inView(s.x, s.z) && !(Math.abs(s.x - TOWN.vault.x) < 11 && s.z < TOWN.vault.z && s.z > TOWN.vault.z - 8)) return s; // not shut in the vault
    }
    return null;
  }
  /** Gunfire or a blast: everyone nearby reacts. */
  alarm(p) {
    if (this.alarmed > 0) return;
    this.alarmed = 0.5; this.crowd.alarm(p); this.traffic.alarm(p); this.law.alarm(p);
  }

  explosion(at, byPlayer, source = null, force = 1) {
    const B = T.blast, p = new THREE.Vector3(at.x, at.y, at.z), d = new THREE.Vector3();
    const near = (o) => { d.subVectors(o, p); const l = d.length(); d.y = 0; d.normalize(); return l < B.radius ? force * Math.min(1, 1.25 - l / B.radius) : 0; };
    this.fx.boom(p); sound.boom(); this.alarmed = 0; this.alarm(p);
    this.cam.shake(Math.max(0, 1 - p.distanceTo(this.player.pos) / 30));
    this.barrels.near(p, force > 0.5 ? B.radius * 0.7 : 0, 0.18);
    for (const t of [...this.thugs]) { const k = t.dead ? 0 : near(t.pos); if (k) t.hit(B.damage * k, d.clone(), 13, byPlayer ? "blast" : null); }
    if (force > 0.5) for (const c of [...this.crowd.list]) if (near(c.pos)) this.crowd.down(c, d.clone(), 13, byPlayer);
    for (const v of [...this.vehicles]) {
      if (v === source || v.wreck) continue;
      const k = near(v.pos); if (!k) continue;
      v.damage(B.damage * k, byPlayer);
      if (v.burn > 0 && k > 0.6) v.burn = Math.min(v.burn, 0.4); // close enough to set it off
      if (!v.rail) { v.asleep = false; v.body.wakeUp(); v.body.applyImpulse({ x: d.x * v.k.mass * B.push * k * 0.5, y: v.k.mass * B.push * k * 0.3, z: d.z * v.k.mass * B.push * k * 0.5 }, true); }
    }
    if (byPlayer && force > 0.5) this.law.crime("blast", p);
    const k = near(this.player.pos);
    if (k && !this.player.dead) { this.player.hurt(B.damage * k * B.self, p); if (!this.player.car && !this.player.dead) { this.player.vel.x += d.x * 6 * k; this.player.vel.z += d.z * 6 * k; } }
  }

  /** Send someone flying as a loose body. */
  tumble(fig, pos, yaw, dir, knock) {
    const l = Math.hypot(dir.x, dir.z) || 1, x = dir.x / l, z = dir.z / l;
    const body = this.physics.body({ x: pos.x, y: pos.y + 0.9, z: pos.z }, yaw, { x: x * knock, y: 3 + knock * 0.35, z: z * knock },
      { x: z * 6 + range(-1, 1), y: range(-3, 3), z: -x * 6 + range(-1, 1) });
    const p = new THREE.Vector3(pos.x, pos.y + 0.9, pos.z), r = new THREE.Quaternion().copy(body.rotation());
    fig.aimR = null; fig.gun = "none"; fig.flash = 0;
    this.bodies.push({ body, fig, t: 0, p, prevP: p.clone(), q: r, prevQ: r.clone() });
    const cap = this.quality.now.bodies;
    while (this.bodies.length > cap) {
      let i = this.bodies.findIndex((b) => !this.inView(b.p.x, b.p.z));
      if (i < 0) i = 0;
      this.dropBody(this.bodies[i]); this.bodies.splice(i, 1);
    }
  }
  knockOut(t, dir, knock, style) {
    this.tumble(t.fig, t.pos, t.yaw, dir, knock);
    const shells = rnd() < 0.55;
    this.drops.push({ x: t.pos.x, y: t.pos.y + 0.35, z: t.pos.z, t: 0, shells, n: shells ? T.drops.shells : int(...T.drops.cash) });
    sound.ko();
    if (style && !t.cop) this.law.crime("gang", t.pos);
    if (!style) return; // not the player's doing
    const name = this.combo.kill(style);
    const S_ = T.slowmo, pts = T.combo.points;
    this.slow.refill(clamp(S_.killRefill * pts[name] / pts.dive + S_.killRefill * 0.5, S_.killRefill, S_.killRefillMax));
    if (this.thugs.every((o) => o.dead) && this.kind === "waves") this.hud.message(S.cleared);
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
    const back = this.rewind.active, scene = this.scenes, dt = scene.frozen ? 0 : back ? real : real * this.slow.scale, a = this.alpha;
    sound.rate = 0.55 + 0.45 * this.slow.scale;
    for (const c of this.vehicles) c.interpolate(a);
    this.player.render(a, dt);
    for (const t of this.thugs) t.render(a, dt);
    scene.active ? scene.camera() : this.cam.update(real);

    for (const b of [this.people, this.glow, this.wheels, this.folk, this.fleet]) b.begin(this.cam.pos, this.cam.dir);
    const eye = this.cam.pos, look = this.cam.dir, far = this.quality.now.view + 5, low = this.quality.now.brush + 30;
    for (const o of this.town.low) o.visible = Math.hypot(o.userData.x - eye.x, o.userData.z - eye.z) < low;
    // Cheap test: skip what's well behind the camera (its shadow can't matter) or lost in the haze
    const visible = (p) => { const x = p.x - eye.x, z = p.z - eye.z; return x * look.x + z * look.z > -8 && x * x + z * z < far * far; };
    for (const c of this.vehicles) if (visible(c.view)) {
      c.render(back ? -dt * T.rewind.speed : dt, this.fleet);
      const near = Math.hypot(c.view.x - eye.x, c.view.z - eye.z) < 80;
      if (near && dt && (c.burn > 0 || c.wreck && c.wreck < 12 || c.health < T.driving.smoke) && Math.random() < 0.35) this.fx.smoke(c.k.bike ? c.view : { x: c.view.x + c.fwd.x * (c.wreck ? 0 : 1.4), y: c.view.y + 0.5, z: c.view.z + c.fwd.z * (c.wreck ? 0 : 1.4) }, c.burn > 0 || c.wreck);
    }
    if (dt) for (const o of [this.player.car ? null : this.player, ...this.vehicles]) if (o && o.pos.y < 1.5 && visible(o.view) && (o.pos.y < 0.3 || o.k) && Math.hypot(o.vel.x, o.vel.z) > 1.5 && wet(o.pos.x, o.pos.z) > 0.1 && Math.random() < 0.5) this.fx.burst({ x: o.view.x, y: 0.4, z: o.view.z }, WATER, o.k ? 4 : 2, o.k ? 3 : 1.6, { life: 0.5, size: o.k ? 0.2 : 0.1 });
    this.barrels.render(this.wheels, visible); this.heists.render(this.people, this.glow, visible);
    this.law.render(a, back ? -dt * T.rewind.speed : dt, { boxes: this.people, glow: this.glow }, visible);
    this.crowd.render(a, dt, this.people, visible); this.shops.render(a, dt, this.people, visible);
    if (scene.active || !this.cam.hidesPlayer || this.player.car || this.mode === "title") this.player.fig.draw(this.people);
    for (const t of this.thugs) if (visible(t.view)) t.fig.draw(this.people);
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
    for (const b of [this.people, this.glow, this.wheels, this.folk, this.fleet]) b.end();

    if (this.blobs.visible) {
      let n = 0;
      for (const c of this.vehicles) if (n < 40 && !c.rail && visible(c.view)) this.blobs.setMatrixAt(n++, m.compose(v.set(c.view.x, 0.06, c.view.z), q.setFromAxisAngle(UP, c.yaw), one.clone().set(c.k.w * 1.35, 1, c.k.l * 1.3)));
      for (const c of [...(this.player.car ? [] : [this.player]), ...this.thugs, ...this.crowd.list]) {
        if (n >= 90 || !visible(c.view) || Math.hypot(c.view.x - eye.x, c.view.z - eye.z) > 60) continue;
        const h = this.physics.ray({ x: c.view.x, y: c.view.y + 0.4, z: c.view.z }, { x: 0, y: -1, z: 0 }, 9);
        if (h) { const k = 1 - h.t / 11; this.blobs.setMatrixAt(n++, m.makeScale(k, 1, k).setPosition(h.point.x, h.point.y + 0.02, h.point.z)); }
      }
      this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
    } else {
      const mid = scene.active ? scene.focus : this.player.view;
      this.sun.target.position.copy(mid);
      this.sun.position.copy(mid).addScaledVector(this.day.dir, 46);
    }
    this.day.render(real);
    const car = this.player.car;
    sound.engine(!!car && !back && this.mode === "play" && !this.player.dead, car ? Math.min(1, Math.abs(car.forward) / car.k.top) : 0, car ? Math.abs(car.throttle) : 0, car ? car.skid : 0);
    let near = 999; for (const u of this.law.sirens) near = Math.min(near, u.pos.distanceTo(eye)); const heli = this.law.heli, live = this.mode === "play" && !back;
    sound.siren(live && this.law.stars ? clamp(1 - near / 110, 0, 1) : 0); sound.rotor(live && heli ? clamp(1 - heli.pos.distanceTo(eye) / 110, 0, 1) : 0);
    if (this.mode !== "title") this.hud.update(real);
    light.uTime.value = (light.uTime.value + real) % 3600;
    this.post.render(this.scene, this.cam.cam);
  }
}
const UP = new THREE.Vector3(0, 1, 0), WATER = new THREE.Color("#cdeef0");

export async function boot(root) {
  const given = local && new URLSearchParams(location.search).get("seed");
  seed(given ? +given : Date.now());
  await Promise.all([loadPhysics(), loadCast()]);
  const game = new Game(root);
  if (local) window.__loco = { game, T, settings, Thug, THREE, sound }; // for the automated checks only
}
