import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f) => page.evaluate(f);
let r;

r = await run(() => { begin(); at(0, 0.02, 9); hold("up"); adv(1); const a = -(g.player.vel.z); hold("sprint"); adv(0.5); return [a, -g.player.vel.z, g.player.grounded]; });
check("run and sprint reach their speeds", Math.abs(r[0] - 5.6) < 0.2 && Math.abs(r[1] - 8.2) < 0.2 && r[2], r);

r = await run(() => { begin(); at(0, 0.02, 9); let top = 0; hold("jump"); adv(1, () => { top = Math.max(top, g.player.pos.y); }); return [top, g.player.grounded, g.player.health]; });
check("jump goes up about 1.4 m and lands unhurt", r[0] > 1.2 && r[0] < 1.7 && r[1] && r[2] === 100, r);

r = await run(() => {
  begin(); at(0, 0.02, 10); hold("up", "dive"); let slow = 0, ended = 0, t = 0;
  adv(6, () => { t += 1 / 60; if (g.slow.active) slow = t; if (!ended && g.player.state === "move" && t > 0.2) ended = t; });
  free(); return { slow, ended, meter: g.slow.meter, low: g.player.low };
});
check("dive runs in slow-mo and the player gets up again", r.slow > 1.2 && r.slow <= 2.55 && r.ended > r.slow && !r.low, r);
check("slow-mo drains the meter", r.meter < 4.5, r);

r = await run(() => {
  begin(); at(-2, 0.02, -4.5); hold("up", "dive"); const seen = new Set(); let minZ = 9;
  adv(4, () => { seen.add(g.player.state); minZ = Math.min(minZ, g.player.pos.z); }); free(); return { seen: [...seen], minZ };
});
check("diving into a wall stumbles and never passes through", r.seen.includes("stumble") && r.minZ > -6.7, r);

r = await run(() => { begin(); g.slow.meter = 0; at(0, 0.02, 10); hold("up", "dive"); adv(0.2); free(); return [g.player.state, g.slow.active]; });
check("with an empty meter the dive still works at full speed", r[0] === "dive" && !r[1], r);

r = await run(() => {
  begin(); at(0, 0.02, 10); hold("up", "roll"); adv(0.1); free(); const h = g.player.health; g.player.hurt(50, null); const safe = g.player.health === h;
  adv(1); g.player.hurt(10, null); return [safe, g.player.health, g.player.low];
});
check("roll dodges damage, then wears off", r[0] && r[1] === 90 && !r[2], r);
r = await run(() => { begin(); at(0, 0.02, 10); let n = 0, was = ""; adv(1.9, () => { g.input.press("roll"); if (g.player.state === "roll" && was !== "roll") n++; was = g.player.state; }); free(); return n; });
check("roll has a cooldown", r === 2, r);

r = await run(() => { begin(); at(-10.6, 0.02, 15, Math.PI / 2); hold("up", "jump"); adv(0.9); free(); adv(0.3); return [g.player.pos.x, g.player.pos.y, g.player.grounded]; });
check("climbs a 2 m ledge", r[1] > 1.95 && r[2], r);
r = await run(() => { begin(); at(-7.5, 0.02, 25, Math.PI); g.player.teleport(-4, 0.02, 21.8); hold("up", "jump"); let y = 0; adv(1.5, () => { y = Math.max(y, g.player.pos.y); }); free(); return [y]; });
check("a 2.6 m container is too high for a standing climb from the ground", r[0] < 2.7, r);

r = await run(() => {
  begin(); at(8, 0.02, 14.9, -Math.PI / 2); hold("up", "left", "sprint"); g.cam.yaw = -Math.PI / 2 - 0.55; adv(0.45); g.input.press("jump"); let start = null, end = null;
  adv(3, () => { if (g.player.state === "wallrun") { start ??= g.player.pos.x; end = g.player.pos.x; } else if (start !== null) return true; }); free(); return { start, end, z: g.player.pos.z };
});
check("runs along a wall for several metres", r.start !== null && r.end - r.start > 5, r);

r = await run(() => {
  begin(); at(20, 0.02, 14.9, Math.PI / 2); hold("up", "right", "sprint"); adv(0.3); g.input.press("jump"); let near = 9, n = 0;
  adv(1.5, () => { if (g.player.state === "wallrun") { n++; near = Math.min(near, g.cam.out); } }); free(); return [n, near];
});
check("the camera keeps its distance with a wall at its shoulder", r[0] > 20 && r[1] > 2.5, r);

r = await run(() => {
  begin(); at(-18, 0.02, -3, 0); hold("up", "sprint"); adv(0.25); hold("jump"); let wall = false; adv(2.5, () => { wall ||= g.player.state === "wallrun"; return g.player.grounded && g.player.pos.y > 3; });
  free(); return { wall, y: g.player.pos.y };
});
check("runs up a 3.6 m wall onto the roof", r.wall && r.y > 3.5, r);

r = await run(() => {
  begin(); at(-2, 0.02, -3, 0); hold("up", "sprint"); adv(0.25); hold("jump"); adv(2, () => g.player.state === "wallrun"); adv(0.25); const z = g.player.pos.z;
  hold("jump"); adv(0.1); const st = g.player.state, slow = g.slow.active; free(); let y = 0; adv(5, () => { y = Math.max(y, g.player.pos.y); return g.player.grounded; });
  return { st, slow, z, z2: g.player.pos.z, after: g.slow.active };
});
check("flips off the wall backwards in slow-mo", r.st === "flip" && r.slow && r.z2 - r.z > 2 && !r.after, r);

r = await run(() => {
  begin(); at(-2, 0.02, -5, 0); hold("up", "sprint", "jump"); let n = 0, was = "", air = true;
  adv(3, () => { g.input.press("jump"); if (g.player.state === "flip") g.input.clear(), hold("up", "sprint", "jump"); if (g.player.state === "wallrun" && was !== "wallrun") n++; was = g.player.state; return n && g.player.grounded; }); free(); return n;
});
check("the same wall can't be used twice without landing", r === 1, r);

for (const [h, soft, lo, hi] of [[4.8, false, 100, 100], [12, false, 40, 55], [12, true, 68, 80], [18.4, false, 0, 0]]) {
  r = await page.evaluate(([h, soft]) => {
    begin(); g.player.teleport(0, h, 10); g.player.grounded = false; g.player.airT = 1; g.player.regen = 0;
    adv(6, () => { if (soft && g.player.pos.y < 3) g.input.press("roll"); return g.player.grounded; }); free(); return g.player.health;
  }, [h, soft]);
  check(`falling ${h} m${soft ? " with a roll" : ""} leaves ${lo}-${hi} health`, r >= lo && r <= hi, String(r));
}

r = await run(() => {
  begin(); g.physics.box({ x: 0, z: 2, y: 1.1, w: 6, d: 6, h: 0.4, plain: true }); g.physics.step();
  at(0, 0.02, 6.3, 0); hold("up", "roll"); adv(0.5); const under = { z: g.player.pos.z, low: g.player.low, st: g.player.state }; adv(0.1); g.input.clear(); adv(0.2);
  const stuck = g.player.low; hold("up"); adv(4); free(); return { under, stuck, out: g.player.low, z: g.player.pos.z };
});
check("rolling under something low stays low, then stands up once clear", r.stuck && !r.out && r.z < -1, r);

r = await run(() => { begin(); g.player.pos.y = -20; adv(0.05); return [g.player.pos.y, g.player.state]; });
check("falling out of the world returns to the last safe spot", r[0] > -0.5, r);
r = await run(() => { begin(); g.player.vel.x = NaN; adv(0.1); return g.player.pos.toArray(); });
check("bad numbers recover", r.every(Number.isFinite), r);

check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
