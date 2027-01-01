import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f) => page.evaluate(f);
let r;

r = await run(() => {
  begin(); at(0, 0.02, 10, 0); const a = thug(-2, 1), b = thug(2, 1); adv(0.1); g.slow.trigger(); hold("fire"); adv(0.06);
  const two = g.weapons.locks[0] !== g.weapons.locks[1]; adv(1.5, () => a.dead && b.dead); free(); return { two, dead: [a.dead, b.dead], pts: g.combo.points };
});
check("slow-mo pistols lock and drop two enemies", r.two && r.dead.every(Boolean), r);
check("two kills together count as a double", r.pts > 200, r);

r = await run(() => { begin(); at(0, 0.02, 10, 0); thug(0, 1); adv(0.1); g.slow.trigger(); adv(0.1); return g.weapons.locks[0] === g.weapons.locks[1] && !!g.weapons.locks[0]; });
check("with one enemy left both pistols aim at it", r);

r = await run(() => { begin(); at(0, 0.02, 10, 0); const t = thug(-3, 3); adv(0.1); g.cam.yaw = 1; hold("fire"); adv(0.5); free(); return [t.health, g.weapons.locks[0]]; });
check("with the mouse and no slow-mo, aiming is manual", r[0] === 60 && !r[1], r);

r = await run(() => { begin(); at(0, 0.02, 10, 0); const t = thug(0, 3); adv(0.1); // behind a wall
  g.physics.box({ x: 0, y: 0, z: 6, w: 6, d: 0.5, h: 4 }); g.physics.step(); g.input.touch = true; hold("fire"); adv(2); free(); g.input.touch = false; return [t.health, !!g.weapons.locks[0]]; });
check("auto-aim ignores enemies behind walls", r[0] === 60 && !r[1], r);

r = await run(() => {
  begin(); const c = g.combo; const got = []; for (let i = 0; i < 5; i++) { const p = c.points; c.act("dive"); got.push(c.points - p); } c.act("kill"); const p = c.points; c.act("dive"); return [got, c.points - p, c.mult];
});
check("repeats pay 100, 70, 40, 20, 20 percent, and variety resets it", JSON.stringify(r) === "[[100,140,120,80,100],700,7]", r);
r = await run(() => { begin(); g.combo.act("dive"); adv(3.8); const open = g.combo.points; adv(0.4); return [open, g.combo.points, g.combo.cash]; });
check("combo banks a dollar per 10 points after 4 s", r[0] === 100 && r[1] === 0 && r[2] === 10, r);
r = await run(() => { begin(); g.combo.act("dive"); adv(1); g.player.hurt(999, null, true); return [g.combo.points, g.combo.cash]; });
check("dying loses the combo unbanked", r[0] === 0 && r[1] === 0, r);
r = await run(() => { begin(); for (let i = 0; i < 30; i++) g.combo.act("kill"); return g.combo.mult; });
check("multiplier stops at 10", r === 10, r);

r = await run(() => { begin(); g.slow.meter = 1; at(0, 0.02, 10, 0); const t = thug(0, 2); adv(0.1); const m = g.slow.meter; t.die({ x: 0, z: -1 }, 5, "takedown"); return g.slow.meter - m; });
check("a stylish kill refills 0.5 to 1.5 s of slow-mo", r >= 0.5 && r <= 1.5, r);

r = await run(() => {
  begin(); at(0, 0.02, 10, 0); g.weapons.select("fists"); const t = thug(0, 8.6); let stunned = false;
  for (let i = 0; i < 3; i++) { g.input.press("melee"); adv(0.36); stunned ||= t.stun > 0; } const fin = g.player.finishable() === t && !t.dead;
  g.input.press("melee"); adv(0.1); const st = g.player.state; g.player.hurt(50, null); const hp = g.player.health; adv(1.2); free(); return { stunned, fin, st, hp, dead: t.dead, last: g.combo.last, after: g.player.state };
});
check("three punches stun, then a takedown finishes", r.stunned && r.fin && r.st === "takedown" && r.dead && r.last === "takedown" && r.after === "move", r);
check("takedowns protect the player", r.hp === 100, r);
r = await run(() => { begin(); at(0, 0.02, 10, 0); const t = thug(0, 8.8); t.stun = 3; adv(0.05); g.input.press("melee"); adv(0.1); const a = g.player.state; t.die({ x: 0, z: -1 }, 5, "kill"); adv(0.1); return [a, g.player.state]; });
check("a takedown cancels if the target dies first", r[0] === "takedown" && r[1] === "move", r);

r = await run(() => {
  begin(); g.weapons.select("shotgun"); g.weapons.reserve = 3; let shots = 0, last = g.weapons.mag.shotgun; const s = __loco.sound.shotgun; __loco.sound.shotgun = () => shots++;
  hold("fire"); adv(20); free(); __loco.sound.shotgun = s; return [shots, g.weapons.current, g.weapons.reserve];
});
check("the shotgun uses its shells, then falls back to pistols", r[0] === 9 && r[1] === "pistols" && r[2] === 0, r);
r = await run(() => { begin(); g.weapons.reserve = 38; g.weapons.addShells(4); return [g.weapons.reserve, g.weapons.addShells(4)]; });
check("shells stop at the carry limit", r[0] === 40 && r[1] === false, r);

r = await run(() => {
  begin(); for (let i = 0; i < 20; i++) { const t = thug(-10 + i, 3); t.die({ x: 0, z: -1 }, 7, "kill"); } const n = g.bodies.length; adv(3); const inside = g.bodies.every((b) => b.p.y > 0 && b.p.y < 3);
  adv(28.5); return [n, inside, g.bodies.length];
});
check("bodies are capped, land on the ground, and go after 30 s", r[0] === 12 && r[1] && r[2] === 0, r);

r = await run(() => {
  begin(); at(0, 0.02, 10, 0); let most = 0; for (let i = 0; i < 8; i++) { const t = thug(-7 + i * 2, -3, false); t.style = "rush"; }
  adv(12, () => { g.player.health = 100; most = Math.max(most, g.thugs.filter((t) => t.firing).length); }); return most;
});
check("no more than 4 enemies fire at once on Normal", r >= 2 && r <= 4, r);

r = await run(() => { begin(false); adv(1); const n = [g.thugs.length]; for (let i = 0; i < 2; i++) { g.player.health = 40; [...g.thugs].forEach((t) => t.die({ x: 0, z: -1 }, 5, "kill")); adv(3.5); n.push(g.thugs.length); } return [n, g.wave, g.player.health >= 80]; });
check("each cleared wave brings a bigger one and some health", JSON.stringify(r) === "[[3,4,5],3,true]", r);

// Standing still must hurt more than sprinting, and a dive more than either
r = await run(() => {
  const hurt = (setup, each) => { let n = 0; begin(); at(0, 0.02, 9, 0); for (let i = 0; i < 4; i++) { const t = thug(-6 + i * 4, -3.5, false); t.style = "rush"; } setup?.(); const h = g.player.hurt; g.player.hurt = () => { n++; }; adv(40, each); delete g.player.hurt; free(); return n; };
  const still = hurt(); let d = 1;
  const moving = hurt(() => hold("sprint", "left"), () => { const x = g.player.pos.x; if (x < -7 && d > 0) { d = -1; free(); hold("sprint", "right"); } if (x > 8 && d < 0) { d = 1; free(); hold("sprint", "left"); } });
  return [still, moving];
});
check("standing still gets you hit far more than sprinting", r[0] > r[1] * 1.7, r);

r = await run(() => { begin(); at(-18, 3.65, -12, 0); const t = thug(-18, 2, false); t.style = "rush"; let fired = 0; adv(40, () => { g.player.health = 100; if (t.firing) fired++; }); return [fired, t.pos.toArray()]; });
check("an enemy below a roof finds somewhere to shoot from", r[0] > 0, r);

r = await run(() => {
  const out = []; for (const style of ["rush", "cover"]) for (const [x, z] of [[-34, -34], [34, -34], [35, 22], [-35, 35], [-10, -12]]) {
    begin(); at(0, 0.02, 9.5, 0); const t = thug(x, z, false); t.style = style; let s = 0; adv(25, () => { s += 1 / 60; g.player.health = 100; return t.firing; }); if (!t.firing) out.push([style, x, z, t.pos.toArray()]);
  } return out;
});
check("enemies from every corner reach the fight", !r.length, r);

check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
