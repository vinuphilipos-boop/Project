import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f, a) => page.evaluate(f, a);
await page.evaluate(() => {
  const r3 = (n) => Math.round(n * 1000) / 1000, V = (v) => [v.x, v.y, v.z].map(r3);
  // Waves rules, so tokens count, but with no waves arriving
  window.fresh = (kind = "waves") => { begin(); g.start(kind); g.waveRest = 1e9; if (kind === "waves") g.traffic.clear(); adv(0.1); g.rewind.clear(); adv(0.05); };
  window.ids = new Map(); const id = (o) => { if (!o) return null; if (!ids.has(o)) ids.set(o, ids.size); return ids.get(o); };
  // Everything that matters, read from the live game and from the physics engine itself
  window.look = () => { const p = g.player, w = g.weapons; return {
    player: [p.state, ...V(p.pos), ...V(p.vel), r3(p.health), p.low, p.grounded, id(p.car), p.col.isEnabled()], feet: V(p.car ? p.pos : { ...p.col.translation(), y: p.col.translation().y - p.height / 2 }),
    guns: [w.current, w.mag.pistols, w.mag.shotgun, w.reserve, w.put], slow: [r3(g.slow.meter), g.slow.active], combo: [g.combo.points, g.combo.mult, r3(g.combo.time), g.combo.next, g.combo.cash], game: [g.wave, g.pocket, r3(g.clock)],
    thugs: g.thugs.filter((t) => !t.dead).map((t) => [id(t), ...V(t.pos), r3(t.health), t.low, ...V(t.col.translation())]), crowd: g.crowd.list.map((c) => [id(c), c.state, ...V(c.pos)]),
    cars: g.vehicles.map((v) => [id(v), ...V(v.pos), ...V(v.vel), ...[v.rot.x, v.rot.y, v.rot.z, v.rot.w].map(r3), r3(v.health), r3(v.burn), !!v.wreck, v.driver === "player" ? "player" : id(v.driver), v.rail, v.asleep, ...(v.rail ? [] : [...V(v.body.translation()), ...V(v.body.linvel())])]),
    drivers: g.traffic.drivers.map((d) => [id(d), d.way.length, ...V({ ...d.way[0], y: 0 })]), bodies: g.bodies.map((b) => [id(b), ...V(b.p), ...V(b.body.translation())]), drops: g.drops.map((d) => [id(d), d.n, r3(d.t)]),
    physics: [g.physics.world.bodies.len(), g.physics.world.colliders.len()] }; };
  // Note the state at every recorded moment, so it can be compared later
  window.tape = []; const cap = g.rewind.capture; g.rewind.capture = function () { cap.call(this); if (window.noting) tape.push([this.frames.at(-1).clock, look()]); };
  window.note = () => { tape.length = 0; window.noting = true; };
  window.back = (secs = 9) => { const from = g.clock; window.noting = false; free(); hold("rewind"); let t = 0; adv(6, () => { t += 1 / 60; if (from - g.clock >= secs) free(); return t > 0.1 && !g.rewind.active; }); free(); return from - g.clock; };
  window.differs = () => { const want = tape.findLast(([c]) => c === g.clock)?.[1], got = look(), out = []; if (!want) return ["no recording at this moment"];
    const same = (a, b) => typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 0.006 : Array.isArray(a) ? a.length === b?.length && a.every((x, i) => same(x, b[i])) : a === b;
    for (const k in want) if (!same(want[k], got[k])) { const i = Array.isArray(want[k]) ? want[k].findIndex((x, n) => !same(x, got[k][n])) : 0; out.push([k, i, want[k].length, got[k].length, want[k][i], got[k][i]]); } return out; };
});
let r;

r = await run(() => { fresh(); const a = g.rewind.tokens; const x = g.player.pos.x, z = g.player.pos.z; note(); hold("up"); adv(6); const far = Math.hypot(g.player.pos.x - x, g.player.pos.z - z); const went = back(); return { a, far, went, diff: differs(), left: g.rewind.tokens, span: g.rewind.span, ready: g.rewind.ready }; });
check("holding goes back 5 s, exactly as recorded, for one token", r.a === 1 && Math.abs(r.went - 5) < 0.1 && !r.diff.length && r.left === 0 && r.span < 0.1 && !r.ready, r);
r = await run(() => { fresh(); g.rewind.tokens = 3; g.rewind.clear(); hold("up"); adv(5); const a = back(2); adv(0.5); const b = back(); return [a, b, g.rewind.tokens]; });
check("letting go stops early, and the next one only reaches what's left", r[0] > 1.9 && r[0] < 2.2 && r[1] > 3.2 && r[1] < 3.7 && r[2] === 1, r);
r = await run(() => { fresh(); hold("up"); adv(4); free(); const c = g.clock; g.input.press("rewind"); adv(1 / 60); g.input.release("rewind"); adv(2, () => !g.rewind.active); return c - g.clock; });
check("a quick tap still goes back a second", r > 0.95 && r < 1.1, r);
r = await run(() => { fresh(); adv(0.2); const a = back(); adv(2); g.rewind.tokens = 0; const b = back(); return [a, g.rewind.active, b, document.querySelector(".say").textContent]; });
check("refused with nothing recorded, or no tokens, and says why", r[0] <= 0 && !r[1] && r[2] <= 0 && r[3] === "No rewinds left", r);

r = await run(() => { // a fight: kill, loot, combo, ammo
  fresh(); const P = g.player; at(0, 0.02, 20, 0); const t = thug(0, 14), u = thug(3, 13); t.style = "x"; adv(0.5); g.rewind.clear(); note(); adv(0.5); hold("fire"); adv(1.5); free(); hold("dive"); adv(0.6); hold("fire"); adv(1); free(); g.pocket += 12; g.combo.bank();
  const mid = [g.thugs.length, g.combo.cash, g.bodies.length]; adv(0.3); back(); const d = differs(); const o = { mid, d, thugs: g.thugs.length, cash: g.combo.cash, pocket: g.pocket, bodies: g.bodies.length };
  // and they're solid and killable again
  const c = T.combo; at(t.pos.x, 0.02, t.pos.z + 5, 0); adv(0.2); g.weapons.reset(); hold("fire"); adv(2); free(); o.again = t.dead; return o; });
check("kills, loot, cash, combo and ammo are all undone", r.mid[0] < 2 && r.mid[1] > 0 && r.mid[2] > 0 && !r.d.length && r.thugs === 2 && r.cash === 0 && r.pocket === 0 && r.bodies === 0, r);
check("revived enemies can be shot again", r.again, r);

r = await run(() => { fresh(); adv(2); const p = g.player; p.hurt(999, { x: 0, y: 0, z: 0 }, true); adv(2.8); const o = { dead: p.dead, mode: g.mode, text: (g.hud.update(0), document.querySelector(".offer").textContent) }; hold("rewind"); adv(1 / 60); free(); adv(4, () => !g.rewind.active); o.after = [p.dead, p.health, g.mode, g.rewind.tokens]; const z = p.grace; p.hurt(50, null, true); o.safe = p.health; adv(1.6); p.hurt(50, null, true); o.later = p.health; o.grace = z; return o; });
check("offered for 3 s after going down, and a tap brings the player back", r.dead && r.mode === "play" && r.text.startsWith("Hold T to go back") && !r.after[0] && r.after[1] === 100 && r.after[2] === "play" && r.after[3] === 0, r);
check("nothing can hurt the player for 1.5 s afterwards", Math.abs(r.grace - 1.5) < 0.05 && r.safe === 100 && r.later === 50, r);
r = await run(() => { fresh(); adv(6); g.player.hurt(999, null, true); adv(2.5); const s = g.rewind.span; const w = back(); return [s, w]; });
check("time spent down doesn't use up the 5 s", r[0] > 4.9 && r[1] > 7.3, r);
r = await run(() => { fresh(); adv(1); g.player.hurt(999, null, true); adv(3.2); const a = g.mode; fresh(); g.rewind.tokens = 0; adv(1); g.player.hurt(999, null, true); adv(0.1); g.hud.update(0); const t = document.querySelector(".offer").textContent; adv(2.1); return [a, t, g.mode]; });
check("not rewinding within 3 s ends it; without a token nothing is offered", r[0] === "over" && r[1] === "" && r[2] === "over", r);

r = await run(() => { fresh(); const C = g.combo, n = () => g.rewind.tokens, o = []; const to = (p) => { while (C.points < p) C.act(["dive", "wall"][C.points & 1]); }; adv(3); to(2500); o.push(n()); to(5000); o.push(n()); to(10000); o.push(n()); adv(1); back(); o.push(n(), C.points); return o; });
check("combos earn rewinds at 2,500 and each doubling, 3 at most; one earned in the undone stretch is undone", JSON.stringify(r) === "[2,3,3,0,0]", r);
r = await run(() => { fresh("drive"); adv(2); back(); const a = g.rewind.tokens; fresh("practice"); adv(2); back(); return [a, g.rewind.tokens]; });
check("free in practice; in town it costs one", r[0] === 0 && r[1] === 3, r);

// Vehicles
r = await run(() => { fresh(); const v = g.traffic.add("sedan", { x: 60, z: 48.5, yaw: Math.PI / 2 }), w = g.traffic.add("pickup", { x: 20, z: 48.5, yaw: Math.PI / 2 }); g.player.teleport(60, 0.02, 53); adv(1); g.player.sitIn(v); g.rewind.clear(); note(); hold("up"); adv(3.6); const hit = [v.health, w.health, Math.hypot(w.pos.x - 20, w.pos.z - 48.5)]; const went = back(); const d = differs(); const go = v.pos.x; hold("up"); adv(1); free(); return { hit, went, d, in: g.player.car === v, drives: go - v.pos.x }; });
check("driving and crashing are undone, and the car still drives", r.hit[0] < 100 && !r.d.length && r.in && r.drives > 2, r);
r = await run(() => { fresh(); const v = g.traffic.add("sedan", { x: 60, z: 48.5, yaw: Math.PI / 2 }); g.player.teleport(60, 0.02, 53); adv(0.3); g.player.sitIn(v); hold("up"); adv(1.6); free(); g.rewind.clear(); note(); adv(0.3); hold("use"); adv(1); free(); adv(1); const out = !g.player.car; back(); return { out, d: differs(), car: g.player.car === v, driver: v.driver, gun: g.weapons.put, col: g.player.col.isEnabled() }; });
check("a car leap ends back at the wheel", r.out && !r.d.length && r.car && r.driver === "player" && !r.col, r);
r = await run(() => { fresh(); const v = g.traffic.add("sedan", { x: 60, z: 48.5, yaw: Math.PI / 2 }), t = thug(63, 46); t.passive = true; g.player.teleport(60, 0.02, 80); adv(1); g.rewind.clear(); note(); adv(0.5); v.damage(500, true); v.burn = 0.5; adv(1.5); const o = [!!v.wreck, t.dead]; back(); return { o, d: differs(), wreck: !!v.wreck, usable: v.usable, health: v.health, thug: !t.dead }; });
check("an explosion is undone, wreck and all", r.o[0] && r.o[1] && !r.d.length && !r.wreck && r.usable && r.health === 100 && r.thug, r);
r = await run(() => { fresh(); const v = g.traffic.add("sedan", { x: 60, z: 48.5, yaw: 0 }); g.player.teleport(60, 0.02, 60); adv(2); g.rewind.clear(); note(); adv(0.5); g.traffic.remove(v); const w = g.traffic.add("bike", { x: 50, z: 48.5, yaw: 0 }); adv(1); back(); const d = differs(); adv(1); const h = g.physics.ray({ x: 60, y: 0.8, z: 55 }, { x: 0, y: 0, z: -1 }, 20, 16); return { d, back: g.vehicles.includes(v), gone: !g.vehicles.includes(w), solid: h?.owner === v, y: v.pos.y }; });
check("removed vehicles return solid, new ones go", !r.d.length && r.back && r.gone && r.solid && r.y > 0.4 && r.y < 1.2, r);

// The whole street at once, several times over
r = await run(() => {
  fresh("drive"); const out = []; g.player.teleport(50, 0.02, 40); adv(2); let big = 0;
  for (let i = 0; i < 6; i++) { thug(g.player.pos.x + 6, g.player.pos.z - 8, false); g.rewind.tokens = 3; if (i) window.noting = true; else note(); g.player.health = 100;
    if (i % 2 === 0) { const v = g.vehicles.find((c) => c.driver && !c.rail && c.usable); if (v) { v.driver.lost(); v.driver = null; g.crowd.pulledOut(v); g.player.sitIn(v); } }
    hold("up", "fire"); adv(3); if (i === 3) g.explosion(g.player.pos, true, null, 0.3); adv(1); big = Math.max(big, g.rewind.bytes); const went = back(1 + i * 0.7); const d = differs(); if (d.length) out.push([i, went, d]); adv(0.7); free(); if (g.player.car) g.player.exitCar(); }
  adv(5); return { out, big, off: g.vehicles.filter((v) => Math.abs(v.pos.x) > 198 || v.pos.y < -1).length, bodies: g.physics.world.bodies.len() === g.vehicles.length + g.bodies.length, things: g.vehicles.length + g.crowd.list.length };
});
check("a full street with traffic, walkers and a fight matches every time", !r.out.length && !r.off && r.bodies, r);
check("the recording stays under 2 MB", r.big < 2e6, r); console.log("     recording:", Math.round(r.big / 1024), "KB for", r.things, "vehicles and people");
r = await run(() => { fresh("drive"); adv(3); const t0 = performance.now(); for (let i = 0; i < 200; i++) { g.rewind.capture(); g.rewind.spare.push(g.rewind.frames.pop()); } const cap = (performance.now() - t0) / 200; return cap; });
check("taking a snapshot is quick", r < 1, r); console.log("     snapshot:", r.toFixed(3), "ms");

r = await run(() => { fresh(); adv(3); hold("rewind"); adv(0.2); const a = g.rewind.active; g.pause(); const b = g.mode; g.freeMouse = true; g.resume(); adv(3, () => !g.rewind.active); const c = [g.rewind.active, g.mode, g.player.state]; hold("rewind"); g.rewind.tokens = 1; adv(2); free(); hold("rewind"); adv(0.1); g.start("waves"); return { a, b, c, d: [g.rewind.active, g.rewind.span, document.getElementById("game").classList.contains("rewinding")] }; });
check("pausing or starting over during a rewind is safe", r.a && r.b === "paused" && !r.c[0] && r.c[1] === "play" && !r.d[0] && r.d[1] < 0.1 && !r.d[2], r);
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
