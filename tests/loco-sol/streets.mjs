import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f) => page.evaluate(f);
await page.evaluate(() => { window.street = () => { begin(); g.quality.use("desktop"); g.start("drive"); adv(0.1); }; });
let r;

r = await run(() => { street(); const q = T.quality.desktop, v = g.vehicles; return [g.traffic.drivers.length, v.filter((c) => !c.driver && !c.keep).length, g.crowd.list.length, q.traffic, q.parked, q.civilians]; });
check("the streets fill to their budget", r[0] === r[3] && r[1] === r[4] && r[2] === r[5], r);

r = await run(() => {
  street(); g.player.teleport(50, 0.02, 40); g.player.health = 1e6; g.manual = true;
  const moved = new Map(), last = new Map(), seen = new Map(); let off = 0, n = 0;
  adv(90, () => { g.player.health = 100; for (const d of g.traffic.drivers) { const c = d.car, l = last.get(d); if (l) moved.set(d, (moved.get(d) || 0) + Math.hypot(c.pos.x - l[0], c.pos.z - l[1])); last.set(d, [c.pos.x, c.pos.z]); seen.set(d, (seen.get(d) || 0) + 1 / 60); n++;
    if (![-230, -150, -94, -46, 46, 94, 150, 230].some((k) => Math.abs(c.pos.x - k) < 6 || Math.abs(c.pos.z - k) < 6)) off++; } });
  const old = [...seen].filter(([, t]) => t > 40), m = old.map(([d, t]) => moved.get(d) / t * 3.6); return { least: Math.min(...m), mean: m.reduce((a, b) => a + b, 0) / m.length, n: m.length, off: off / n, hurt: g.traffic.drivers.filter((d) => d.car.health < 100).length, drivers: g.traffic.drivers.length };
});
check("traffic keeps to the roads and keeps moving", r.off < 0.01 && r.mean > 10 && r.least > 2 && r.drivers === 14, r);
check("traffic rarely crashes by itself", r.hurt <= 2, r);

r = await run(() => { street(); const d = g.traffic.drivers.find((d) => !d.car.rail) || g.traffic.drivers[0], c = d.car; c.setRail(false); let hit = false; adv(0.5); g.player.teleport(c.pos.x + c.fwd.x * 14, 0.02, c.pos.z + c.fwd.z * 14); const h = g.player.hurt; g.player.hurt = () => { hit = true; }; adv(4); delete g.player.hurt; return [hit, c.speed]; });
check("drivers stop for someone standing in the road", !r[0] && r[1] < 2, r);
r = await run(() => { street(); g.player.teleport(0, 0.02, 40); const d = g.traffic.drivers[0]; g.alarm(d.car.pos); return d.panic > 0 && g.traffic.drivers.some((o) => !o.panic) ; });
check("gunfire panics only the traffic that can hear it", r);

r = await run(() => {
  street(); const d = g.traffic.drivers.find((d) => !d.car.police), c = d.car; g.law.clear(); c.setRail(false); c.place(0, 48.5, Math.PI / 2); g.player.teleport(0, 0.02, 50.4); g.player.grounded = true;
  g.input.press("use"); adv(0.05); const st = g.player.state; adv(0.6); const out = g.crowd.list.find((c) => c.extra); return { st, mine: g.player.car === c, flee: out?.state, owned: !g.traffic.drivers.includes(d) || d.car.driver !== d };
});
check("taking an occupied car pulls the driver out, who runs", r.st === "enter" && r.mine && r.flee === "flee" && r.owned, r);

r = await run(() => {
  let hit = 0, leapt = 0; for (let i = 0; i < 12; i++) { begin(); const c = g.crowd.make({ x: -20, z: 48.5 + (i - 6) * 0.15 }); c.state = "flee"; c.t = 99; c.vx = c.vz = 0; const v = g.traffic.add("sedan", { x: 8, z: 48.5, yaw: Math.PI / 2 }); g.player.teleport(8, 0.02, 53); g.player.sitIn(v); hold("up");
    adv(3.5, () => { if (c.state === "leap") leapt = i + 1; }); free(); if (!g.crowd.list.includes(c)) hit++; } return [hit, leapt];
});
check("people leap clear of a car they can see coming", r[0] <= 3 && r[1] > 0, r);
r = await run(() => { begin(); g.combo.act("dive"); const c = g.crowd.make({ x: 0, z: 2 }); at(0, 0.02, 10, 0); c.state = "flee"; c.t = 9; c.vx = c.vz = 0; c.pos.set(0, 0.02, 2); const ray = g.crowd.struck({ x: 0, y: 1.2, z: 10 }, { x: 0, y: 0, z: -1 }, 50); g.crowd.down(c, { x: 0, z: -1 }, 6, true); return [ray === c, g.combo.points, g.bodies.length]; });
check("killing a bystander loses the combo", r[0] && r[1] === 0 && r[2] === 1, r);

r = await run(() => { // drive a long way and watch where things appear
  street(); const bad = []; const add = g.traffic.add; g.traffic.add = function (t, at, p) { const q = g.player.pos, d = Math.hypot(at.x - q.x, at.z - q.z); if (d < 40 && g.inView(at.x, at.z)) bad.push(["seen", d]); if (g.vehicles.some((v) => Math.hypot(v.pos.x - at.x, v.pos.z - at.z) < 3)) bad.push(["overlap"]); return add.call(this, t, at, p); };
  let n = 0; for (let i = 0; i < 40; i++) { g.player.teleport([-90, 90, 0, 48][i % 4], 0.02, [80, -80, 30, -48][(i * 3) % 4]); g.cam.yaw = i; adv(1.2); n = Math.max(n, g.vehicles.length); } delete g.traffic.add; return { bad, n };
});
check("nothing appears in view nearby or on top of something else", !r.bad.length && r.n < 50, r);
r = await run(() => { begin(); const v = g.traffic.add("sedan", { x: 100, z: 100, yaw: 0 }); g.start("drive"); const w = g.traffic.add("sedan", { x: 90, z: 102, yaw: 0 }); g.player.teleport(90, 0.02, 99); g.player.sitIn(w); g.player.exitCar(); adv(0.2); w.credit = 0; g.player.teleport(-60, 0.02, -60); g.cam.yaw = 0; adv(2); return [g.mine === w, g.vehicles.includes(w)]; });
check("the last car used is kept until it's 150 m away and out of sight", r[0] && !r[1], r);

// The scaler, fed made-up frame rates
r = await run(() => {
  const q = g.quality, say = (fps, n) => { for (let i = 0; i < n; i++) q.judge(fps); return [q.state.resolution, q.state.trimmed.join("+")].join(":"); };
  q.use("budget"); const o = [say(30, 30), say(25, 2), say(25, 4), say(25, 30), say(21, 30), say(18, 2), say(18, 2), say(18, 2), say(18, 2), say(18, 20)];
  o.push(say(30, 10), say(30, 9), say(30, 1)); const after = g.quality.now.civilians; q.use("budget"); return [o, after, q.now.civilians];
});
check("resolution drops first, the frame rate may slide to 20, then crowds go, and it returns one step at a time", JSON.stringify(r[0]) === JSON.stringify(["100:", "85:", "60:", "60:", "60:", "60:shadows", "60:shadows+civilians", "60:shadows+civilians+traffic", "60:shadows+civilians+traffic+view", "60:shadows+civilians+traffic+view", "60:shadows+civilians+traffic", "60:shadows+civilians+traffic", "60:shadows+civilians"]), r);
r = await run(() => { const q = g.quality; q.use("budget"); let flips = 0; for (let i = 0; i < 300; i++) { const was = q.res; q.judge(q.res === 0 ? 25 : 30); if (q.res !== was) flips++; } const w = q.wait; q.use("desktop"); return [flips, w]; });
check("quality doesn't flicker on a borderline device", r[0] <= 12 && r[1] === 80, r);
r = await run(() => { const o = []; for (const c of ["desktop", "mid", "budget"]) { g.quality.use(c); g.start("drive"); adv(0.5); for (let i = 0; i < 8; i++) { g.cam.yaw = i * 0.8; g.cam.update(1); g.render(1 / 60); const r = g.renderer.info.render; o.push([c, r.calls <= T.quality[c].draws, r.triangles <= T.quality[c].tris, r.calls, r.triangles]); } } g.quality.use("desktop"); return o; });
check("draw calls and triangles stay within each device's budget", r.every((x) => x[1] && x[2]), r.filter((x) => !x[1] || !x[2]));
console.log("     most used:", JSON.stringify(Object.fromEntries(["desktop", "mid", "budget"].map((c) => [c, [Math.max(...r.filter((x) => x[0] === c).map((x) => x[3])), Math.max(...r.filter((x) => x[0] === c).map((x) => x[4]))]]))));

// The performance test runs by itself and reports
r = await run(() => { begin(); g.quality.use("budget"); g.start("perf", 1); let far = 0, top = 0, n = 0; const a = g.player.pos.clone();
  for (let i = 0; i < 64 * 30 && g.perf; i++) { const p = g.perf; g.advance(1 / 30); g.render(0); p.frame(1 / 30, { physics: 1, logic: 1, draw: 1 }); far = Math.max(far, g.player.pos.distanceTo(a)); n = Math.max(n, g.thugs.length + g.law.sirens.reduce((a, u) => a + u.crew, 0) + (g.law.heli ? 1 : 0)); }
  const rep = g.report; return { mode: g.mode, far, n, rep }; });
check("the performance test drives itself, fills the scene and reports", r.mode === "title" && r.far > 60 && r.n >= 8 && r.n <= 11 && r.rep && Math.abs(r.rep.avg - 30) < 1 && r.rep.pass, r);
check("its results are on screen to copy", await page.isVisible("text=Copy results"));
await run(() => { g.start("perf", 1); g.pause(); });
check("losing focus stops the test with an explanation", await page.isVisible("text=The performance test stopped"));

check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
