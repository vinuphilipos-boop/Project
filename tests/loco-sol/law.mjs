import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f, a) => page.evaluate(f, a);
await page.evaluate(async () => {
  const P = await import("/loco-sol/src/ai/police.js"); window.nav = await import("/loco-sol/src/ai/nav.js"); window.TOWN = (await import("/loco-sol/src/world/town.js")).TOWN;
  // The town with nobody in it unless asked for
  window.fresh = (x = 35, z = 150, yaw = 0) => { begin(); g.start("drive"); g.law.clear(); g.traffic.clear(); g.crowd.clear(); g.streets = false; g.rewind.tokens = 3; at(x, 0.02, z, yaw); g.rewind.clear(); };
  window.cop = (x, z, o = {}) => { const t = new P.Cop(g, { x, y: nav.floorAt(x, z), z }, o.squad); Object.assign(t, o); t.yaw = o.yaw ?? Math.atan2(t.pos.x - g.player.pos.x, t.pos.z - g.player.pos.z); g.thugs.push(t); return t; };
  window.person = (x, z) => { const c = g.crowd.make({ x, z }); c.state = "flee"; c.t = 99; c.vx = c.vz = 0; c.near = true; return c; };
  window.Unit = P.Unit; window.Heli = P.Helicopter; window.L = T.law;
  window.sure = () => { g.player.health = 100; if (g.player.car) g.player.car.health = 100; };
});
let r;

// ---- What counts as a crime ----
r = await run(() => { const o = {}; const at2 = () => ({ x: 35, y: 0, z: 140 });
  for (const k of Object.keys(L.crimes)) { fresh(); g.law.crime(k, at2()); adv(6); const none = g.law.stars; fresh(); cop(43, 145); adv(0.3); g.law.crime(k, at2()); o[k] = [none, g.law.stars]; } return o; });
check("unseen crimes cost nothing; an officer seeing one gives the right stars", JSON.stringify(r) === JSON.stringify({ theft: [0, 1], carjack: [0, 1], assault: [0, 1], civilian: [0, 2], blast: [0, 2], cop: [0, 3], gang: [0, 1] }), r);
r = await run(() => { fresh(); const c = person(41, 140); g.law.crime("civilian", { x: 35, y: 0, z: 140 }); const a = [g.law.stars, c.tell > 0]; adv(4.8); const b = g.law.stars; adv(0.4); const o = [...a, b, g.law.stars, g.law.searching];
  fresh(); const d = person(41, 140); g.law.crime("civilian", { x: 35, y: 0, z: 140 }); adv(3); g.crowd.down(d, { x: 1, z: 0 }, 5, true); adv(5); o.push(g.law.stars);
  fresh(); const e = person(41, 140); g.law.crime("gang", { x: 35, y: 0, z: 140 }); o.push(e.tell); adv(6); o.push(g.law.stars);
  fresh(); g.physics.box({ x: 15, y: 0, z: 140, w: 0.4, d: 8, h: 4 }); g.physics.step(); person(12, 140); g.law.crime("civilian", { x: 18, y: 0, z: 140 }); adv(6); o.push(g.law.stars); return o; });
check("a bystander who gets away reports it after 5 s; stopped or unsighted ones don't", JSON.stringify(r) === "[0,true,0,2,true,0,0,0,0]", r);
r = await run(() => { fresh(); const out = []; cop(47, 150); adv(0.2); for (let i = 0; i < 8; i++) { g.law.crime("cop", g.player.pos); out.push(g.law.stars); } return out; });
check("police killed: 3 stars, and one more for every 3 after, up to 5", JSON.stringify(r) === "[3,3,3,4,4,4,5,5]", r);
r = await run(() => { const o = []; fresh(); const c = cop(35, 140); adv(0.3); g.weapons.reset(); hold("fire", "focus"); g.cam.pitch = -0.02; adv(2, () => c.health < 60); free(); o.push(g.law.stars); hold("fire"); adv(3, () => c.dead); free(); adv(0.1); o.push(c.dead);
  fresh(); const v = g.traffic.add("sedan", { x: 37, z: 150, yaw: 0 }); cop(45, 145); adv(0.2); g.input.press("use"); adv(0.8); o.push(g.player.car === v, g.law.stars);
  fresh(); const w = g.traffic.add("sedan", { x: 37, z: 150, yaw: 0 }); w.keep = true; cop(45, 145); adv(0.2); g.input.press("use"); adv(0.8); o.push(g.law.stars);
  fresh(); const d = person(35, 148.6); cop(45, 145); adv(0.2); g.input.press("melee"); adv(0.1); o.push(d.state, g.law.stars); return o; });
check("shooting an officer, stealing and punching someone all count; your own car doesn't", JSON.stringify(r) === '[1,true,true,1,0,"hurt",1]', r);
r = await run(() => { fresh(); const c = cop(35, 140), o = []; adv(0.3); g.weapons.updateLocks(0); o.push([...g.targets()].length); g.input.touch = true; adv(0.3); o.push(g.weapons.locks[0] === c); g.law.raise(2, g.player.pos, true); adv(0.3); o.push(g.weapons.locks[0] === c); person(35, 145); adv(0.2); o.push(g.weapons.locks[0] === c); g.input.touch = false; return o; });
check("auto-aim ignores officers until they're after you, and never picks bystanders", JSON.stringify(r) === "[0,false,true,true]", r);

// ---- Response ----
r = await run(() => { const o = []; for (const n of [1, 2, 3, 4, 5]) { fresh(0, 9.5); g.streets = true; g.law.raise(n, g.player.pos, true); let shots = 0, squad = false, car = false, foot = 0, heli = false, most = 0; const e = g.on.enemyShot; g.on.enemyShot = (...a) => { shots++; e(...a); };
  adv(45, () => { sure(); g.law.stars = n; g.law.safe = 9; g.player.still = 0; g.law.left = 50; for (const t of g.law.cops) squad ||= t.squad; car ||= g.law.units.length > 0; foot = Math.max(foot, g.law.cops.length); heli ||= !!g.law.heli; most = Math.max(most, g.law.cops.length + g.law.sirens.reduce((a, u) => a + u.crew, 0) + (g.law.heli ? 1 : 0)); }); g.on.enemyShot = e; o.push([n, shots > 0, car, squad, heli, foot >= 3, most <= 20]); } return o; });
check("each star brings its own response: arrest, cars and guns, the squad, the helicopter", JSON.stringify(r) === JSON.stringify([[1, false, false, false, false, true, true], [2, true, true, false, false, true, true], [3, true, true, false, false, true, true], [4, true, true, true, false, true, true], [5, true, true, true, true, true, true]]), r);
r = await run(() => { fresh(0, 9.5); g.streets = true; const bad = []; let n = 0; const P2 = g.thugs.push; g.law.raise(4, g.player.pos, true); const known = new Set(g.thugs); adv(40, () => { sure(); g.law.left = 50; for (const t of g.thugs) if (!known.has(t)) { known.add(t); n++; const d = Math.hypot(t.pos.x - g.player.pos.x, t.pos.z - g.player.pos.z); if (!t.unit && d < 17) bad.push(d); } }); return { bad, n }; });
check("nobody appears right beside the player", !r.bad.length && r.n > 4, r);

// ---- Arrest ----
r = await run(() => { fresh(); g.combo.cash = 50; g.streets = false; g.pocket = 20; cop(35, 140); g.law.raise(1, g.player.pos, true); let t = 0, held = 0; adv(12, () => { t += 1 / 60; if (g.player.state === "held") held += 1 / 60; return g.player.busted; }); const o = { busted: g.player.busted, hp: g.player.health, t, held }; adv(4); o.mode = g.mode; o.text = document.querySelector(".menu").textContent; return o; });
check("one star: an officer walks up and arrests you, without hurting you", r.busted && r.hp === 100 && r.held > 1 && r.held < 1.6, r);
check("the cash is named as lost", r.mode === "over" && r.text.includes("Busted") && r.text.includes("$70"), r);
await page.click("text=Go to jail");
r = await run(() => { const p = g.player; const t = g.jail; adv(t + 0.1); g.streets = true; g.traffic.manage(true); return [t, g.mode, g.combo.cash + g.pocket, p.dead, p.health, g.law.stars, Math.round(p.pos.x), Math.round(p.pos.z), g.traffic.drivers.length > 0]; });
check("after ten seconds in the cell you're outside the sheriff's office with no cash and no stars", JSON.stringify(r) === '[10,"play",0,false,100,0,-103,-22,true]', r);
r = await run(() => { fresh(); cop(35, 146); g.law.raise(1, g.player.pos, true); adv(8, () => g.player.state === "held"); const a = g.player.state; for (let i = 0; i < 5; i++) { g.input.press("use"); adv(0.1); g.input.release("use"); } const b = [g.player.state, g.law.cops[0].stun > 0, g.player.dead]; hold("up", "sprint"); adv(1.5); free(); return [a, ...b, g.player.dead]; });
check("mashing breaks free and stuns the officer", JSON.stringify(r) === '["held","move",true,false,false]', r);
r = await run(() => { fresh(); cop(35, 145); g.law.raise(1, g.player.pos, true); hold("up"); g.cam.yaw = Math.PI; let held = false; adv(5, () => { held ||= g.player.state === "held"; }); free(); return [held, g.player.dead]; });
check("nobody is grabbed while moving", !r[0] && !r[1], r);
r = await run(() => { fresh(); cop(35, 146); adv(1); g.law.raise(1, g.player.pos, true); adv(8, () => g.player.busted); adv(0.5); const a = g.player.busted; hold("rewind"); adv(0.2); adv(6, () => !g.rewind.active); free(); return [a, g.player.busted, g.player.dead, g.player.state !== "dead"]; });
check("an arrest can be rewound", JSON.stringify(r) === "[true,false,false,true]", r);
r = await run(() => { fresh(); g.streets = true; g.player.hurt(999, null, true); g.rewind.tokens = 0; adv(4); g.wake(); return [Math.round(g.player.pos.x), Math.round(g.player.pos.z), g.player.health]; });
check("going down wakes you at the clinic", JSON.stringify(r) === "[-103,18,100]", r);

// ---- Getting away ----
r = await run(() => { const o = []; for (const n of [1, 3, 5]) { fresh(); g.law.raise(n, g.player.pos, true); g.law.seen = false; let t = 0; adv(60, () => { t += 1 / 60; return !g.law.stars; }); fresh(); g.law.raise(n, g.player.pos, true); let u = 0; adv(1); u = 1; g.player.teleport(-80, 0.02, -20); adv(60, () => { u += 1 / 60; return !g.law.stars; }); o.push([n, Math.round(t), Math.round(u * 10) / 10]); } return o; });
check("unseen for 10, 25 or 40 s clears every star; leaving the area halves what's left", JSON.stringify(r.map((x) => x[1])) === "[10,25,40]" && r.every((x, i) => Math.abs(x[2] - ([10, 25, 40][i] - 1) / 2 - 1) < 0.3), r);
r = await run(() => { fresh(); const c = cop(35, 130); g.law.raise(2, g.player.pos, true); adv(0.5); const a = [g.law.seen, g.law.closed]; adv(3, sure); const k = g.law.left === g.law.time; c.pos.set(60, 0.02, 60); c.place(); adv(1); return [...a, k, g.law.searching, g.law.left < g.law.time]; });
check("being seen keeps the clock full; out of sight the search starts", JSON.stringify(r) === "[true,true,true,true,true]", r);
r = await run(() => TOWN.rooms.flatMap((r) => r.doors.map((d) => [-0.6, 0, 0.6, 1.4].every((k) => nav.walkable({ x: d.x + d.nx * k, z: d.z + d.nz * k })))));
check("every door of every building can be walked through", r.length === 26 && r.every(Boolean), r);
r = await run(() => { fresh(1, -52, 0); const c = [cop(1, -45), cop(-18, -50), cop(20, -50), cop(4, -44)]; c.forEach((t, i) => (t.door = i)); at(1, 0.02, -69); g.law.raise(2, g.player.pos, true); const used = new Set(); g.law.safe = 99; adv(20, () => { sure(); g.law.raise(2, g.player.pos, true); g.law.seen = true; for (const t of c) { t.fireT = -1; t.rest = 9; g.law.room?.doors.forEach((d, i) => { if (Math.hypot(d.x - t.pos.x, d.z - t.pos.z) < 1) used.add(i); }); } }); return [...used]; });
check("indoors, officers come in by every door", r.length === 3, r);
r = await run(() => { fresh(-2, -20); g.player.teleport(-2, 5.52, -29); const c = [cop(8, -18), cop(-14, -22), cop(4, -44)]; g.law.raise(2, g.player.pos, true); let shots = 0; const e = g.on.enemyShot; g.on.enemyShot = (...a) => { shots++; e(...a); }; adv(35, () => { sure(); g.law.raise(2, g.player.pos, true); g.law.seen = true; }); g.on.enemyShot = e; return shots; });
check("with the player on a roof they find somewhere to shoot from", r > 3, r);

// ---- Cars ----
await page.evaluate(() => { window.chase = (n, x, z, yaw, ux, uz, uyaw, type = "cruiser") => { fresh(x + 3, z); const v = g.traffic.add("sedan", { x, z, yaw }); g.player.sitIn(v); const c = g.traffic.add(type, { x: ux, z: uz, yaw: uyaw }); const u = new Unit(g, c, 2, type === "van"); g.law.units.push(u); g.law.raise(n, g.player.pos, true); return [v, u]; }; });
r = await run(() => { const [v, u] = chase(2, 48.5, 40, 0, -48.5, -90, Math.PI); let near = 999; v.k = { ...v.k }; adv(40, () => { sure(); g.law.raise(2, v.pos, true); g.law.seen = true; near = Math.min(near, u.pos.distanceTo(v.pos)); return near < 16; }); return { near, wreck: u.car.wreck, hp: u.car.health }; });
check("a patrol car finds its way across town by road", r.near < 16 && r.hp > 40, r);
r = await run(() => { const o = []; for (const n of [2, 3]) { const [v, u] = chase(n, 148, 60, 0, 148, 90, 0); let hits = 0; const c = g.on.crash; g.on.crash = (w, b) => { if (w === v || w === u.car) hits++; c(w, b); }; hold("up"); v.k = { ...v.k, top: 17 }; adv(9, () => { sure(); g.law.raise(n, v.pos, true); v.steer = 0; }); free(); g.on.crash = c; o.push([n, hits, u.pos.distanceTo(v.pos)]); } return o; });
check("they tail at two stars and ram from three", r[0][1] === 0 && r[0][2] < 30 && r[1][1] > 0, r);
r = await run(() => { const [v, u] = chase(2, 148, 60, 0, 148, 84, 0); adv(10, () => { sure(); g.law.raise(2, v.pos, true); return g.law.cops.length > 1; }); const a = [g.law.cops.length, u.manned]; const go = g.law.cops; v.place(148, -20, 0); g.player.ride(); adv(14, () => { sure(); g.law.raise(2, v.pos, true); g.law.seen = true; for (const t of go) t.rest = 9; return u.manned; }); return [...a, u.manned, u.crew, g.law.cops.length]; });
check("the crew gets out when you stop, and back in when you drive off", JSON.stringify(r) === "[2,false,true,2,0]", r);
r = await run(() => { const [v, u] = chase(2, 148, 60, 0, 148, 84, 0); g.player.exitCar(); adv(0.1); g.player.teleport(145.8, 0.02, 84); adv(0.1); u.car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); g.player.grounded = true; u.crew = 2; const c = g.player.nearCar(); g.input.press("use"); adv(0.9); return [c === u.car, g.player.car === u.car, g.law.cops.length > 0]; });
check("a police car can be stolen", r.every(Boolean), r);
r = await run(() => { const out = []; for (let i = 0; i < 6; i++) { fresh(148, 130); g.quality.use("budget"); const v = g.traffic.add("sedan", { x: 152.5, z: 130 - i * 4, yaw: 0 }); g.player.sitIn(v); g.cam.yaw = 0; adv(0.2); g.law.raise(3, v.pos, true); g.law.seen = true; v.body.setLinvel({ x: 0, y: 0, z: -15 }, true); v.vel.set(0, 0, -15); g.law.roadblock(2); const b = g.law.block; if (!b) { out.push(null); continue; } const [c, d] = b.cars, dist = Math.hypot(b.x - v.pos.x, b.z - v.pos.z); const gap = c.pos.distanceTo(d.pos) - c.k.l; out.push([dist >= 80, gap > 3.4, !g.inView(b.x, b.z) || dist > g.quality.now.view, g.law.cops.length]); } g.quality.use("desktop"); return out; });
check("roadblocks appear ahead, out of view, at least 80 m away, with a gap", r.filter(Boolean).length > 3 && r.filter(Boolean).every((x) => x[0] && x[1] && x[2] && x[3] > 0), r);
r = await run(() => { fresh(148, 60); const v = g.traffic.add("pickup", { x: 150, z: 60, yaw: 0 }); g.player.sitIn(v); g.law.raise(3, v.pos, true); for (const k of [-1, 1]) g.traffic.add("cruiser", { x: 150 + k * (4.3 / 2 + L.block.gap / 2), z: 20, yaw: k * Math.PI / 2 }); hold("up"); adv(6, () => { sure(); return v.pos.z < 10; }); free(); return [v.pos.z, v.kmh]; });
check("a pickup fits through the gap", r[0] < 10 && r[1] > 30, r);

// ---- Helicopter ----
r = await run(() => { fresh(); g.streets = true; g.law.raise(5, g.player.pos, true); g.law.cap = 5; const o = {}; adv(14, () => { sure(); g.law.raise(5, g.player.pos, true); g.law.next = 9; for (const t of g.law.cops) g.law.dismiss(t); }); const h = g.law.heli; o.sees = h.spots; o.high = h.pos.y; o.d = Math.hypot(h.pos.x - 35, h.pos.z - 150); g.law.seen = true; at(1, 0.02, -65); adv(6, () => { sure(); g.law.next = 9; g.law.left = 40; }); o.indoors = h.spots; o.still = g.law.heli === h;
  at(35, 0.02, 150); h.pos.set(35, 25, 133); h.place(); const p = g.player.pos.clone(); let boom = null; const e = g.explosion; g.explosion = function (q, ...a) { if (!boom) boom = { x: q.x, z: q.z, y: q.y }; return e.call(this, q, ...a); }; h.health = 1; const st = g.combo.points; h.hit(20, { x: 0, y: 1, z: 0 }, 1, "kill"); o.pts = g.combo.points > st; adv(6, () => { sure(); g.law.next = 9; return !g.law.heli; }); g.explosion = e; o.land = boom && Math.hypot(boom.x - p.x, boom.z - p.z); o.wait = g.law.heliWait; adv(50, () => { sure(); g.law.left = 40; g.law.safe = 1; /* not giving up */ }); o.early = !!g.law.heli; adv(14, () => { sure(); g.law.left = 40; g.law.safe = 1; /* not giving up */ }); o.later = !!g.law.heli; return o; });
check("the helicopter finds you outdoors and can't see you indoors", r.sees && r.high > 20 && r.d < 30 && !r.indoors && r.still, r);
check("shot down it crashes well away, and another comes after a minute", r.pts && r.land > 18 && r.wait > 50 && !r.early && r.later, r);
r = await run(() => { fresh(); g.law.raise(5, g.player.pos, true); const h = (g.law.heli = new Heli(g, { x: 35, z: 130 })); h.pos.y = 25; h.place(); g.cam.pitch = 0.9; adv(1, sure); hold("focus"); g.input.touch = true; let t = 0; hold("fire"); adv(14, () => { sure(); g.law.stars = 5; g.law.left = 9; t += 1 / 60; const d = h.pos.clone().sub(g.cam.pos); g.cam.yaw = Math.atan2(-d.x, -d.z); g.cam.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); return h.dead; }); free(); g.input.touch = false; return [h.dead, t]; });
check("pistols can bring it down", r[0] && r[1] < 13, r);

// ---- Gangs, bodies, duty ----
r = await run(() => { fresh(); g.player.teleport(35, 0.02, 172); const t = thug(25, 132, false), c = cop(39, 132); t.style = "rush"; let d = 0; adv(25, () => { sure(); d += g.player.sinceHurt === 0 ? 1 : 0; return t.dead || c.dead; }); return [t.dead || c.dead, g.law.stars, g.combo.points]; });
check("gangs and police fight each other, and it isn't the player's crime or score", JSON.stringify(r) === "[true,0,0]", r);
r = await run(() => { fresh(35, 172, Math.PI); const c = cop(35, 140, { yaw: 0 }); const q = person(27, 130); g.crowd.down(q, { x: 0, z: 1 }, 2, false); adv(20, () => Math.hypot(c.pos.x - g.bodies[0]?.p.x, c.pos.z - g.bodies[0]?.p.z) < 3); return [Math.hypot(c.pos.x - g.bodies[0].p.x, c.pos.z - g.bodies[0].p.z), g.bodies[0].found]; });
check("an officer who sees a body goes to look", r[0] < 3.5 && r[1], r);
r = await run(() => { begin(); g.start("drive"); const a = g.law.cops.length, p = g.law.cops.map((t) => t.pos.clone()); adv(10); const b = g.law.cops.slice(0, 2).map((t, i) => t.pos.distanceTo(p[i])); return [a, g.law.stars, b.every((d) => d > 5), g.traffic.drivers.some((d) => d.car.type === "cruiser")]; });
check("two officers and a patrol car go about their day", JSON.stringify(r) === "[2,0,true,true]", r);
r = await run(() => { const o = []; for (const k of ["waves", "practice"]) { begin(); g.start(k); g.law.crime("cop", g.player.pos); adv(0.5); o.push(g.law.stars, g.law.cops.length); } return o; });
check("no police in the waves or practice", r.every((n) => n === 0), r);

// ---- Rewind ----
r = await run(() => { fresh(0, 9.5); g.streets = true; g.law.raise(5, g.player.pos, true); adv(20, () => { sure(); g.law.safe = 1; /* not giving up */ g.law.raise(5, g.player.pos, true); }); g.rewind.tokens = 3; g.player.health = 100; const snap = () => JSON.stringify([g.law.stars, g.law.kills, g.law.units.map((u) => [u.crew, u.fireT.toFixed(2)]), g.law.cops.map((t) => [t.pos.x.toFixed(2), t.pos.z.toFixed(2), Math.round(t.health)]), g.law.heli && [g.law.heli.pos.x.toFixed(1), g.law.heli.health]]);
  const cap = g.rewind.capture, log = new Map(); g.rewind.capture = function () { cap.call(this); log.set(this.frames.at(-1), snap()); }; g.rewind.clear(); const stay = () => { sure(); g.law.safe = 1; }; adv(2, stay); for (const t of g.law.cops.slice(0, 2)) t.die({ x: 1, z: 0 }, 5, "kill"); const h = g.law.heli; h?.hit(999, { x: 0, y: 1, z: 0 }, 1, "kill"); adv(3.5, stay); delete g.rewind.capture;
  const gone = g.law.heli !== h, n0 = g.physics.world.colliders.len(); hold("rewind"); let f; const fin = g.rewind.finish; g.rewind.finish = function () { f = this.frames[this.i]; fin.call(this); }; adv(6, () => f); free(); delete g.rewind.finish; const want = log.get(f), got = snap(); adv(3, sure); return { gone, same: want === got, want, got, back: g.law.heli === h }; });
check("stars, officers, crews and the helicopter all rewind", r.gone && r.same && r.back, r);

// ---- Long chases, and the cost ----
r = await run(() => { const o = []; for (const q of ["desktop", "budget"]) { begin(); g.quality.use(q); g.start("perf", 1); const P = g.perf; let n = 0, most = 0, heli = false, block = false, d = 0, t = 0, far = 0; const bad = [], from = g.player.pos.clone(), c0 = g.physics.world.colliders.len();
  for (let i = 0; i < 90 * 60 && bad.length < 4; i++) { g.step(1 / 60); far = Math.max(far, g.player.pos.distanceTo(from)); most = Math.max(most, g.law.cops.length + g.law.sirens.reduce((a, u) => a + u.crew, 0)); heli ||= !!g.law.heli; block ||= !!g.law.block; for (const c of g.law.cops) if (!Number.isFinite(c.pos.x) || Math.abs(c.pos.x) > 290 || Math.abs(c.pos.z) > 290 || c.pos.y < -0.3) bad.push(c.pos.toArray()); if (i % 300 === 0) { g.cam.yaw = g.player.yaw; g.cam.update(1); g.render(1 / 60); const R = g.renderer.info.render; d = Math.max(d, R.calls); t = Math.max(t, R.triangles); } }
  o.push({ q, bad, most, heli, block, far: Math.round(far), d, t, ok: d <= T.quality[q].draws && t <= T.quality[q].tris, cap: most <= T.quality[q].active + 1, cars: g.vehicles.length, colliders: g.physics.world.colliders.len() - c0 }); P.stop(); g.perf = null; } g.quality.use("desktop"); return o; });
check("a five-star chase runs for a minute and a half within every limit", r.every((x) => !x.bad.length && x.heli && x.ok && x.cap && x.far > 60 && x.colliders < 200), r); console.log("     chase:", JSON.stringify(r));
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
