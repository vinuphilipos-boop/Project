import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
await page.evaluate(() => {
  // A vehicle on the open south road, with the player at the wheel unless told otherwise
  window.car = (type = "sedan", x = 0, z = 48.5, yaw = Math.PI / 2, inside = true) => {
    begin(); const v = g.traffic.add(type, { x, z, yaw }); at(x, 0.02, z + 4); adv(0.3); if (inside) { g.player.sitIn(v); adv(0.1); } return v;
  };
  window.drive = (v, kmh, max = 8) => { hold("up"); adv(max, () => v.kmh >= kmh); };
});
const run = (f) => page.evaluate(f);
let r;

r = await run(() => {
  const v = car("sedan", 0, 48.5, Math.PI / 2, false); at(0, 0.02, 50.6); hold("use"); adv(0.6); free(); const inn = g.player.state === "drive" && g.player.car === v;
  const x = v.pos.x; hold("up"); adv(2.2); free(); return { inn, kmh: v.kmh, moved: x - v.pos.x, up: v.up.y };
});
check("E gets in and W drives off", r.inn && r.kmh > 50 && r.moved > 12 && r.up > 0.98, r);

for (const [type, lo, hi] of [["sedan", 3.5, 6], ["pickup", 5, 9], ["bike", 1.8, 3.6]]) {
  r = await page.evaluate((type) => { const v = car(type, 90, 48.5); let t = 0; hold("up"); adv(12, () => { t += 1 / 60; return v.kmh >= 90; }); free(); return [t, v.kmh, v.up.y]; }, type);
  check(`${type} reaches 90 km/h in ${lo}-${hi} s`, r[0] > lo && r[0] < hi && r[1] >= 90, r);
}
r = await run(() => { const v = car(); drive(v, 50); hold("right"); const a = v.yaw; adv(0.6); const right = Math.sin(v.yaw - a) < -0.15; free(); return right; });
check("D steers right", r);
r = await run(() => { const v = car(); drive(v, 60); hold("right", "jump"); let slip = 0, up = 1; adv(1.1, () => { slip = Math.max(slip, v.skid); up = Math.min(up, v.up.y); }); free(); return [slip, up]; });
check("the handbrake drifts without rolling over", r[0] > 2.5 && r[1] > 0.9, r);
r = await run(() => { const out = []; for (const t of ["sedan", "pickup", "bike"]) { const v = car(t); drive(v, 80); hold("left"); let up = 1; adv(1.5, () => { up = Math.min(up, v.up.y); }); free(); out.push(+up.toFixed(2)); } return out; });
check("hard cornering at speed doesn't tip anything over", r.every((u) => u > 0.85), r);

r = await run(() => { const v = car(); hold("use"); adv(0.3); const p = g.player; return { st: p.state, side: (p.pos.x - v.pos.x) * v.right.x + (p.pos.z - v.pos.z) * v.right.z, slow: g.slow.active, free: !v.driver }; });
check("getting out at rest uses the driver's door, at normal speed", r.st === "move" && r.side < -1 && !r.slow && r.free, r);
r = await run(() => { // facing -x, so the driver's side is +z
  const out = []; const wall = (z) => { g.physics.box({ x: 0, y: 0, z, w: 7, d: 0.4, h: 3 }); };
  let v = car("sedan", 0, 172, Math.PI / 2); wall(173.4); g.physics.step(); hold("use"); adv(0.2); out.push(Math.sign(g.player.pos.z - v.pos.z), g.player.state);
  v = car("sedan", 0, 172, Math.PI / 2); wall(170.6); g.physics.step(); hold("use"); adv(0.1); out.push(g.player.pos.y > 1, g.player.state);
  v = car("sedan", 0, 172, Math.PI / 2); g.physics.box({ x: 0, y: 2.2, z: 172, w: 7, d: 3, h: 0.3 }); g.physics.step(); hold("use"); adv(0.2); out.push(g.player.state, g.player.car === v); free(); return out;
});
check("blocked door: other side, then the roof, then stay in", JSON.stringify(r) === '[-1,"move",true,"move","drive",true]', r);

r = await run(() => {
  const v = car(); drive(v, 70); free(); hold("use"); adv(0.25); const p = g.player, o = { st: p.state, slow: g.slow.active, leapt: p.leapt, style: p.style, speed: v.kmh };
  const x = v.pos.x; adv(4); o.rolled = x - v.pos.x; o.after = p.state; o.hp = p.health; free(); return o;
});
check("leaving above 30 km/h leaps clear in slow-mo while the car rolls on", r.st === "dive" && r.slow && r.style === "leap" && r.rolled > 15 && r.after === "move" && r.hp === 100, r);
r = await run(() => { const v = car(); drive(v, 60); const t = thug(v.pos.x - 24, 48.5); free(); hold("use"); adv(0.1); t.hit(99, { x: -1, z: 0 }, 5, g.player.style); return [g.combo.last, g.combo.points]; });
check("a kill in mid-leap is a car-leap kill worth 250", r[0] === "leap" && r[1] === 250, r);

r = await run(() => { const v = car(); g.weapons.holster(false); g.player.leave(); g.weapons.select("shotgun"); g.player.sitIn(v); const a = g.weapons.current; g.weapons.select("fists"); const b = g.weapons.current; hold("use"); adv(0.2); free(); return [a, b, g.weapons.current]; });
check("only pistols at the wheel; the shotgun comes back after", JSON.stringify(r) === '["pistols","pistols","shotgun"]', r);
r = await run(() => {
  const shoot = (dx, dz, wall) => { const v = car(); const t = thug(v.pos.x + dx, v.pos.z + dz); let c; if (wall) { c = g.physics.box({ x: v.pos.x + dx / 2, y: 0, z: v.pos.z + dz / 2, w: 1, d: 8, h: 4 }); g.physics.step(); } g.cam.yaw = 1.2; hold("fire"); adv(1.2); free(); if (c) g.physics.remove(c); return t.health; };
  return { ahead: shoot(-15, 3), side: shoot(0, 7), behind: shoot(16, 0), walled: shoot(-15, 0, true) };
});
check("drive-by hits ahead and to the side, never behind or through walls", r.ahead <= 0 && r.side <= 0 && r.behind === 60 && r.walled === 60, r);

r = await run(() => { const v = car(); const t = thug(-25, 48.5); hold("up"); adv(4, () => t.dead); free(); return [t.dead, g.combo.last, v.kmh > 20]; });
check("ramming an enemy counts and barely slows the car", r[0] && r[1] === "ram" && r[2], r);
r = await run(() => { const v = car("sedan", 0, 172); g.physics.box({ x: -30, y: 0, z: 172, w: 1, d: 8, h: 4 }); g.physics.step(); hold("up"); adv(5, () => v.health < 100); adv(0.3); free(); return [v.health, g.player.health, v.pos.x]; });
check("a hard crash hurts the car and its driver, and stops at the wall", r[0] < 75 && r[1] < 100 && r[1] > 20 && r[2] > -30, r);
r = await run(() => { const v = car("bike", 0, 172); g.physics.box({ x: -30, y: 0, z: 172, w: 1, d: 8, h: 1.1 }); g.physics.step(); hold("up"); adv(5, () => g.player.state !== "drive"); const s = g.player.state; free(); adv(4); return [s, !!g.player.car, g.player.health, v.up.y]; });
check("a hard crash throws the rider off the bike", r[0] === "dive" && !r[1] && r[2] < 100, r);

r = await run(() => {
  const v = car(); v.damage(500, true); const t = v.burn; adv(2); const still = !v.wreck; free(); hold("use"); adv(0.3); free(); hold("up", "sprint"); g.cam.yaw = Math.PI; adv(4); free(); return { t, still, wreck: !!v.wreck, hp: g.player.health, enter: (g.player.teleport(v.pos.x, 0.02, v.pos.z + 1.9), g.player.nearCar()) };
});
check("fire burns 5 s, then it explodes; running clear is safe and wrecks can't be used", r.t === 5 && r.still && r.wreck && r.hp === 100 && !r.enter, r);
r = await run(() => { const v = car(); v.damage(500, true); adv(5.2); const p = g.player, o = { out: !p.car, hp: p.health }; adv(3); return { ...o, st: p.state }; });
check("staying in costs about half a blast and throws you out", r.out && r.hp > 20 && r.hp < 50 && r.st === "move", r);
r = await run(() => { const v = car("sedan", 0, 48.5, Math.PI / 2, false), w = g.traffic.add("sedan", { x: 0, z: 51.6, yaw: Math.PI / 2 }); const t = thug(3, 46); g.player.teleport(0, 0.02, 75); v.damage(500, true); adv(5.05); const a = [!!v.wreck, !!w.wreck, t.dead, g.combo.last]; adv(1.5); return [...a, !!w.wreck]; });
check("an explosion the player caused scores, and sets off the next car", r[0] && !r[1] && r[2] && r[3] === "blast" && r[4], r);

r = await run(() => {
  const v = car(); v.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true); v.body.setTranslation({ x: 0, y: 1.3, z: 48.5 }, true); const was = v.before; adv(0.2); hold("up");
  v.body.setAngvel({ x: 0, y: 0, z: 0 }, true); adv(4.5); free(); const o = { upside: v.up.y, can: v.canRight }; hold("jump"); adv(0.1); free(); adv(1.5); o.up = v.up.y; v.stuck = 9; v.burn = 3; o.fire = v.canRight; return o;
});
check("upside down for 3 s offers to turn it over, but not when it's burning", r.can && r.up > 0.95 && !r.fire, r);
r = await run(() => { const v = car(); drive(v, 60); free(); g.player.hurt(999, null, true); const a = g.player.car === v && !v.driver; let s = 0; const k = v.kmh; adv(1.9); return [a, k, v.kmh]; });
check("dying at the wheel lets the car coast down", r[0] && r[2] < r[1] * 0.85, r);
r = await run(() => { const v = car(); v.body.setTranslation({ x: 0, y: -9, z: 48 }, true); adv(0.1); return v.pos.toArray(); });
check("falling out of the world returns to a road", r[1] > 0.3 && [46, 94, 150, 230].some((l) => Math.abs(Math.abs(r[2]) - l) < 4 || Math.abs(Math.abs(r[0]) - l) < 4), r);

r = await run(() => { const v = car("sedan", 0, 48.5, Math.PI / 2, false); adv(2); const a = v.asleep; const w = g.traffic.add("pickup", { x: 14, z: 48.5, yaw: Math.PI / 2 }); g.player.teleport(14, 0.02, 53); g.player.sitIn(w); hold("up"); adv(2.5); free(); return [a, Math.abs(v.pos.x) > 0.5, v.health]; });
check("parked cars sleep, and move when hit", r[0] && r[1] && r[2] < 100, r);
r = await run(() => { // walking into a parked car must not pass through it
  const v = car("sedan", 0, 48.5, Math.PI / 2, false); at(0, 0.02, 53, 0); hold("up", "sprint"); let z = 99; adv(2, () => { z = Math.min(z, g.player.pos.z); }); free(); return z; });
check("parked cars are solid to people", r > 49.4, r);
r = await run(() => { car("sedan", 0, 48.5); for (const t of ["bike", "pickup"]) g.traffic.add(t, { x: 20, z: 60, yaw: 0 }); g.start("waves"); g.traffic.clear(); return [g.vehicles.length, g.physics.world.bodies.len(), g.player.car]; });
check("starting over clears every vehicle", r[0] === 0 && r[1] === 0 && r[2] === null, r);

check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
