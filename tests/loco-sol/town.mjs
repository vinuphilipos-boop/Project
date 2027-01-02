import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f, a) => page.evaluate(f, a);
await page.evaluate(async () => {
  const at0 = "/loco-sol/src/"; window.nav = await import(at0 + "ai/nav.js"); window.roads = await import(at0 + "world/roads.js"); window.TOWN = (await import(at0 + "world/town.js")).TOWN;
  window.fresh = () => { begin(); g.start("drive"); g.law.clear(); g.law.on = false; g.traffic.clear(); g.crowd.clear(); g.streets = false; adv(0.1); };
  // Runs through points the way a player would: sprint, and jump at edges and walls
  window.runner = (x, y, z, points, { jumps = true, secs = 60, near = 1.1 } = {}) => {
    const p = g.player; fresh(); at(x, y, z); let low = 99, i = 0, t = 0; const falls = [];
    hold("up", "sprint");
    adv(secs, () => {
      t += 1 / 60; const w = points[i], dx = w[0] - p.pos.x, dz = w[1] - p.pos.z, l = Math.hypot(dx, dz);
      if (l < near && p.grounded) { if (++i >= points.length) return true; return false; }
      g.cam.yaw = Math.atan2(-dx, -dz); low = Math.min(low, p.pos.y);
      if (jumps && p.grounded && p.state === "move") { const ux = dx / l, uz = dz / l, ph = g.physics, a = { x: p.pos.x + ux * 0.55, y: p.pos.y + 0.5, z: p.pos.z + uz * 0.55 };
        if (!ph.ray(a, { x: 0, y: -1, z: 0 }, 1.1) || ph.ray({ x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z }, { x: ux, y: 0, z: uz }, 1)) { g.input.press("jump"); } } 
      return p.dead;
    });
    free(); return { reached: i, of: points.length, low: +low.toFixed(2), t: +t.toFixed(1), at: p.pos.toArray().map((n) => +n.toFixed(1)), hp: p.health };
  };
});
let r;

// ---- Crossing the town ----
const ROW = [[-71, -62], [-46, -62], [-34, -62], [-25, -62], [-20, -62], [-11, -62], [-5, -62], [8, -62], [13, -62], [21, -62], [26, -62], [34, -62], [46, -62], [58, -62], [66, -62], [71, -62], [82, -62]];
r = await run((ROW) => runner(-77, 4.55, -62, ROW), ROW);
check("the town can be crossed west to east by rooftop", r.reached === r.of && r.low > 3.5 && r.hp === 100, r);
r = await run((ROW) => runner(77, 5.05, -62, [...ROW].reverse().slice(1).concat([[-77, -62]])), ROW);
check("and back again", r.reached === r.of && r.low > 3.5, r);
const SOUTH = [[-14, -100], [-14, -82], [-14, -76], [-14, -70], [-11.2, -60], [-5.5, -59], [-4, -56], [-4, -37], [-3, -23], [-3, -16], [-3, -12], [-7, -12], [-13, -12], [-22.5, -11], [-22.5, 4], [-22.5, 11], [-21, 19], [-21, 25], [-21, 35], [-21, 58], [-21, 62]];
r = await run((P) => runner(-14, 6.05, -108, P), SOUTH);
check("and north to south, from the hillside over the plaza", r.reached === r.of && r.low > 3.3 && r.hp === 100, r);
r = await run(() => { const o = []; for (const [n, a, b] of [["west to east", [-103, -40], [103, 40]], ["north to south", [3, -106], [3, 106]], ["plaza to safehouse", [0, 9.5], [27.5, -122]], ["street to cantina", [0, -50], [1, -64]], ["street to warehouse", [56, -15], [72, -20]]]) { const p = nav.findPath({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }); const q = runner(a[0], 0.02, a[1], p.map((c) => [c.x, c.z]), { jumps: false, secs: 90, near: 0.6 }); if (q.reached !== q.of) o.push([n, q]); } return o; });
const steps = await run(() => { const o = []; for (let x = -3.6; x <= -0.3; x += 0.3) { fresh(); at(x, 0.02, -106 - Math.abs(x % 0.7)); hold("up", "sprint"); adv(3); free(); if (g.player.pos.y < 2.9) o.push([x, g.player.pos.y]); } return o; });
check("steps never stop you dead, wherever you start", !steps.length, steps);
check("every area and the first interiors can be walked to, steps included", !r.length, r);
r = await run(() => { const o = []; for (const p of roads.pavements) { const a = {}; for (let s = 0; s < p.length; s++) { p.at(s, a); if (!nav.walkable(a)) o.push([a.x, a.z]); } } return o; });
check("no pavement or footpath is blocked", !r.length, r.slice(0, 5));
r = await run(() => { const o = []; for (const b of TOWN.boxes) if (b.y < 3) for (const l of roads.lanes) for (let t = 0; t <= 1; t += 0.05) { const x = l.from.x + (l.to.x - l.from.x) * t, z = l.from.z + (l.to.z - l.from.z) * t; if (Math.abs(x - b.x) < b.w / 2 + 1.5 && Math.abs(z - b.z) < b.d / 2 + 1.5) o.push([x, z]); } return o; });
check("no building stands in a road", !r.length, r.slice(0, 5));
r = await run(() => { fresh(); const v = g.traffic.add("pickup", { x: 53, z: -15, yaw: -Math.PI / 2 }); g.player.teleport(53, 0.02, -11); adv(0.2); g.player.sitIn(v); g.cam.yaw = -Math.PI / 2; hold("up"); adv(1.5); free(); adv(0.3); return [v.pos.x, v.health]; });
check("a pickup fits through the warehouse door", r[0] > 60 && r[1] === 100, r);

r = await run(() => { const o = []; for (const type of ["bike", "sedan", "pickup"]) for (const kmh of [60, 110, 150]) { fresh(); const wall = g.physics.box({ x: 130, y: 0, z: 172, w: 0.3, d: 12, h: 4, plain: true }); g.physics.step(); const v = g.traffic.add(type, { x: 118, z: 172, yaw: -Math.PI / 2 }); v.body.setLinvel({ x: kmh / 3.6, y: 0, z: 0 }, true); v.vel.x = kmh / 3.6; let far = 0; adv(1.2, () => { far = Math.max(far, v.pos.x); }); if (far > 130) o.push([type, kmh, far]); g.physics.remove(wall); } return o; });
check("no vehicle can go fast enough to pass through a thin wall", !r.length, r);

// ---- People on the hill ----
r = await run(() => { fresh(); at(20, 3.02, -117, 0); g.player.health = 100; const t = thug(0, -100, false); t.style = "rush"; let top = 0; g.kind = "practice"; adv(25, () => { g.player.health = 100; top = Math.max(top, t.pos.y); return top > 2.9; }); const d = Math.abs(t.pos.y - nav.floorAt(t.pos.x, t.pos.z)); return { top, d, pos: t.pos.toArray() }; });
check("enemies climb the steps to reach the player", r.top > 2.5 && r.d < 0.5, r);
r = await run(() => { fresh(); const t = thug(0, 20); t.pos.y = 3; t.vy = 0; t.place(); adv(1.5); return t.pos.y; });
check("and fall if there's nothing under them", r < 0.1 && r > -0.05, r);
r = await run(() => { fresh(); g.player.teleport(-10, 3.02, -117); const bad = []; let top = 0; for (const l of roads.pavements.filter((l) => l.hilly)) for (let i = 0; i < 6; i++) { const a = {}; l.at(i * l.length / 6, a); a.y = nav.floorAt(a.x, a.z); const c = g.crowd.make(a); c.loop = l; c.s = i * l.length / 6; }
  adv(40, () => { for (const c of g.crowd.list) { const d = c.pos.y - nav.floorAt(c.pos.x, c.pos.z); top = Math.max(top, c.pos.y); if (Math.abs(d) > 0.75) bad.push([d, ...c.pos.toArray()]); } return bad.length > 3; }); g.crowd.alarm(g.player.pos); adv(6, () => { for (const c of g.crowd.list) if (c.pos.y < -0.1 || c.pos.y > 9) bad.push(["fled", ...c.pos.toArray()]); }); return { bad: bad.slice(0, 4), top, n: g.crowd.list.length }; });
check("townspeople use the hillside steps", !r.bad.length && r.top > 5.5 && r.n > 6, r);

// ---- Edge of the world ----
r = await run(() => { fresh(); at(20, 0.02, 280, Math.PI); hold("up", "sprint"); let warned = false, far = 0; adv(6, () => { far = Math.max(far, g.player.pos.z); warned ||= g.hud.say.textContent.startsWith("Dust storm"); return g.hud.say.textContent.startsWith("You lost"); }); const o = { warned, far, z: g.player.pos.z, yaw: g.cam.yaw, dust: g.dust }; adv(3); free(); o.later = g.player.pos.z; return o; });
check("the dust storm warns, then turns you back", r.warned && r.far < 294 && r.z < 280 && Math.abs(r.yaw) < 0.1 && r.dust > 1 && r.later < 267, r);
r = await run(() => { fresh(); const v = g.traffic.add("sedan", { x: 120, z: 100, yaw: Math.PI }); v.place(36, 271, Math.PI); g.player.teleport(39, 0.02, 271); g.player.sitIn(v); hold("up"); let far = 0, turned = false; adv(5, () => { far = Math.max(far, v.pos.z); return turned = Math.abs(v.yaw) < 0.3; }); const h = v.health; adv(2); free(); return { far, turned, h, z: v.pos.z, in: g.player.car === v, hp: g.player.health }; });
check("cars too, unharmed", r.far < 296 && r.turned && r.h === 100 && r.z < 278 && r.in && r.hp === 100, r);

// ---- Day and night ----
r = await run(() => { fresh(); const o = {}; const look = (h) => { g.day.hour = h; g.day.wait = 0; g.render(1 / 60); return [g.day.lamps, g.scene.background.getHex(), g.sun.intensity, g.town.panes.emissiveIntensity]; }; o.noon = look(12); o.night = look(23); g.day.hour = 23.9; adv(12); o.past = g.day.hour; g.day.fix(18); adv(5); o.held = g.day.hour; g.day.fix(null); adv(60); o.on = g.day.hour; return o; });
check("lamps and windows light up at night, and go off by day", r.noon[0] === 0 && r.noon[3] === 0 && r.night[0] === 1 && r.night[3] > 0.5 && r.night[1] !== r.noon[1] && r.night[2] < r.noon[2] / 2, r);
check("a day takes 24 minutes, wraps at midnight, and a mission can hold the clock", Math.abs(r.past - 0.1) < 0.02 && r.held === 18 && Math.abs(r.on - 19) < 0.02, r);

// ---- Barrels ----
r = await run(() => { fresh(); g.rewind.tokens = 3; g.player.teleport(70, 0.02, 33); g.cam.yaw = 0; adv(0.5); g.rewind.clear(); adv(0.6); const B = g.barrels.list, b = B.find((b) => b.x === 74), c = B.filter((c) => Math.abs(c.x - 70.4) < 1 && c.z > 20); const from = { x: 74, y: 0.5, z: 28.6 }; const h = g.physics.ray(from, { x: 0, y: 0, z: -1 }, 5); g.barrels.light(h.box.barrel); adv(0.9); const o = { hit: h.box.barrel === b, gone: b.fuse === 0, next: c.map((x) => x.fuse), through: !g.physics.ray(from, { x: 0, y: 0, z: -1 }, 5)?.box?.barrel };
  hold("rewind"); adv(0.1); adv(6, () => !g.rewind.active); free(); adv(0.1); o.back = [b, ...c].every((x) => x.fuse === -1) && g.physics.ray(from, { x: 0, y: 0, z: -1 }, 5)?.box?.barrel === b; return o; });
check("shot barrels explode, set each other off, and rewind puts them back", r.hit && r.gone && r.next.every((f) => f === 0) && r.through && r.back, r);
r = await run(() => { fresh(); const b = g.barrels.list.find((b) => b.x === 70); at(69.4, 0.02, 33, 0); g.cam.pitch = -0.14; hold("fire", "focus"); adv(3, () => b.fuse === 0); free(); return b.fuse; });
check("a real shot does it", r === 0, r);

// ---- Map ----
r = await run(() => { fresh(); const M = g.hud.map, ends = []; for (const p of TOWN.places) { M.set({ x: p.x, z: p.z }); const q = M.path, last = q.at(-1); let off = 0; q.forEach((a, i) => { const b = q[i + 1]; if (b && Math.abs(a.x - b.x) > 0.01 && Math.abs(a.z - b.z) > 0.01) off++; }); ends.push([p.id, off, Math.hypot(last.x - p.x, last.z - p.z)]); }
  M.set({ x: 270, z: 200 }); const far = M.path.at(-1); M.set({ x: 10, z: 40 }); at(10, 0.02, 36); g.hud.update(0.1); return { ends, far, gone: M.goal === null, say: g.hud.say.textContent }; });
check("the route follows streets to every place on the map", r.ends.every((e) => e[1] === 0 && e[2] < 50), r.ends);
check("where there's no road, it ends at the nearest one", r.far.x === 230, r.far);
check("the marker goes when you arrive", r.gone && r.say === "You've arrived", r);
await run(() => { fresh(); g.manual = true; g.openMap(); });
r = await page.locator(".bigmap").boundingBox(); await page.mouse.click(r.x + r.width * 0.75, r.y + r.height * 0.25);
r = await run(() => [g.hud.map.goal, g.mode, document.querySelector(".bigmap-screen .go.quiet").hidden]);
check("clicking the map sets a marker", r[0] && Math.abs(r[0].x - 150) < 3 && Math.abs(r[0].z + 150) < 3 && r[1] === "paused" && !r[2], r);
await page.click("text=Remove marker"); check("and it can be removed", await run(() => g.hud.map.goal === null));

// ---- Budget, all over town, by day and at night ----
r = await run(() => { const o = []; for (const c of ["desktop", "mid", "budget"]) { begin(); g.quality.use(c); g.start("drive"); let d = 0, t = 0; for (const [x, z] of [[0, 9], [-46, -46], [46, 46], [1, -52], [0, -102], [150, 150], [-120, 0], [56, -15], [0, 110], [120, -108], [-160, 0], [0, -160], [160, 0], [-30, 190], [100, 190]]) for (const h of [12, 22]) { g.player.teleport(x, 0.02, z); g.day.hour = h; g.day.wait = 0; g.traffic.manage(true); g.crowd.manage(true); adv(0.1); for (let i = 0; i < 4; i++) { g.cam.yaw = i * 1.57; g.cam.update(1); g.render(1 / 60); const n = g.renderer.info.render; d = Math.max(d, n.calls); t = Math.max(t, n.triangles); } } o.push([c, d, t, d <= T.quality[c].draws && t <= T.quality[c].tris]); } g.quality.use("desktop"); return o; });
check("drawing stays within every device's budget everywhere", r.every((x) => x[3]), r); console.log("     most used:", JSON.stringify(r.map((x) => x.slice(0, 3))));
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
