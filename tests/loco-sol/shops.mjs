// Walking into the shops, buying, and the cutscenes
import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f, a) => page.evaluate(f, a);
await page.evaluate(async () => {
  const P = await import("/loco-sol/src/ai/police.js"); window.nav = await import("/loco-sol/src/ai/nav.js"); window.TOWN = (await import("/loco-sol/src/world/town.js")).TOWN;
  window.fresh = () => { begin(); g.start("drive"); g.law.clear(); g.traffic.clear(); g.crowd.clear(); g.streets = false; };
  window.place = (id) => TOWN.places.find((q) => q.id === id); window.Unit = P.Unit; window.Cop = P.Cop;
  window.face = (q) => { g.cam.yaw = Math.atan2(g.player.pos.x - q.x, g.player.pos.z - q.z); };
  window.cut = (on) => { __loco.settings.scenes = on; };
  window.draw = () => { g.render(1 / 60); };
});
let r;

// ---- Shops ----
r = await run(() => { const o = []; for (const id of ["guns", "food", "clothes"]) { fresh(); const q = place(id); at(q.door.x, 0.02, q.door.z); adv(0.2); hold("up"); adv(12, () => { face(q.till); return g.shops.near; }); free(); adv(0.1); const near = g.shops.near?.id; g.hud.update(0.1); g.input.press("use"); g.step(1 / 60); o.push([id, near, g.mode, document.querySelector(".menu h1").textContent]); } return o; });
check("you can walk in off the street and open each shop", r.every((x) => x[0] === x[1] && x[2] === "paused") && JSON.stringify(r.map((x) => x[3])) === '["Guns","Food","Outfits"]', r);
r = await run(() => TOWN.rooms.filter((q) => TOWN.places.some((s) => s.shop && s.x === q.x && s.z === q.z)).flatMap((q) => q.doors.map((d) => [-0.6, 0, 0.6, 1.4].every((k) => nav.walkable({ x: d.x + d.nx * k, z: d.z + d.nz * k })))));
check("both doors of each shop can be walked through", r.length === 6 && r.every(Boolean), r);
await run(() => { fresh(); g.pocket = 70; g.combo.cash = 50; g.player.health = 30; const q = place("food"); at(q.till.x, 0.02, q.till.z); adv(0.5); g.openShop("food"); });
await page.click('button[aria-label^="Snack"]');
r = await run(() => [g.player.health, g.shops.cash, document.querySelector(".menu .sub").textContent, g.rewind.ready]);
check("a snack costs $20 and heals 25, and can't be rewound", JSON.stringify(r) === '[55,100,"You have $100",false]', r);
await page.click('button[aria-label^="Meal"]');
r = await run(() => [g.player.health, g.shops.cash, [...document.querySelectorAll(".goods button")].map((b) => b.disabled), document.querySelector(".why").textContent]);
check("a meal heals fully; then nothing more is sold, with the reason", JSON.stringify(r) === `[100,40,[true,true],"You're at full health"]`, r);
await page.click("text=Leave");
check("leaving carries on playing", await run(() => g.mode === "play"));
r = await run(() => { fresh(); const o = [g.shops.cash]; g.weapons.reserve = 18; o.push(g.shops.buy("guns", "box"), g.weapons.reserve, g.shops.cash, g.shops.buy("guns", "box"), g.shops.stock("guns")[0].no); g.pocket = 500; g.weapons.reserve = 38; o.push(g.shops.buy("guns", "shells"), g.shops.stock("guns")[0].no); g.weapons.reserve = 40; o.push(g.shops.stock("guns")[1].no, g.shops.cash); return o; });
check("shells are added and paid for; no money or no room, no sale", JSON.stringify(r) === `[100,true,36,20,false,"Not enough room for these",false,"Not enough room for these","You can't carry any more",500]`, r);
r = await run(() => { fresh(); g.pocket = 300; const f = g.player.fig, o = [g.shops.buy("clothes", "suit"), g.shops.buy("clothes", "ranch"), g.player.fig !== f, g.shops.cash, g.shops.buy("clothes", "red"), g.shops.buy("clothes", "ranch"), g.shops.cash]; g.player.hurt(999, null, true); adv(0.1); g.wake(); o.push(g.shops.outfit, g.shops.cash); return o; });
check("outfits are bought once, then worn for free, and kept after going down", JSON.stringify(r) === '[false,true,true,100,true,true,100,"ranch",0]', r);
r = await run(() => { fresh(); const q = place("guns"); at(q.till.x, 0.02, q.till.z, Math.PI / 2); adv(0.3); const m = g.weapons.mag.pistols; hold("fire"); adv(0.5); free(); const o = [g.weapons.mag.pistols === m]; g.law.raise(1, g.player.pos, true); g.input.press("use"); g.step(1 / 60); o.push(g.mode, g.hud.say.textContent, g.shops.buy("guns", "shells")); return o; });
check("no shooting at the counter, and nothing is sold while wanted", JSON.stringify(r) === `[true,"play","Closed while you're wanted",false]`, r);

// ---- The police arriving ----
await run(() => { window.chase = (n, ux = 35, uz = 120) => { fresh(); cut(true); at(35, 0.02, 150); const c = g.traffic.add("cruiser", { x: ux, z: uz, yaw: Math.PI }), u = new Unit(g, c, 2, false); g.law.units.push(u); g.law.raise(n, g.player.pos, true); let t = 0; adv(6, () => { t += 1 / 60; return g.scenes.active; }); return t; }; });
r = await run(() => { const t = chase(2), h = g.player.health, clock = g.clock, p = g.player.pos.clone(), v = g.law.units[0].car.pos.clone(); let n = 0, cam = [], err = 0; const title = document.querySelector(".caption").textContent, hid = getComputedStyle(document.querySelector(".hud")).visibility; g.player.hurt(50, null); hold("up");
  while (g.scenes.active && n++ < 600) { g.advance(1 / 60); if (!g.scenes.active) break; if (n % 4) continue; draw(); cam.push(g.cam.pos.toArray()); if (!Number.isFinite(g.cam.cam.matrixWorld.elements[0])) err++; }
  const o = { t, n: n / 60, title, hid, err, same: g.clock === clock && g.player.pos.equals(p) && g.law.units[0].car.pos.equals(v) && g.player.health === h, cuts: cam.filter((c, i) => i && Math.hypot(c[0] - cam[i - 1][0], c[2] - cam[i - 1][2]) > 1).length };
  adv(0.5); o.moves = g.player.pos.distanceTo(p) > 0.5; free(); let again = false; adv(6, () => { g.player.health = 100; g.law.raise(3, g.player.pos, true); again ||= g.scenes.active; }); o.again = again; return o; });
check("when the police arrive there's one 3-second scene in two shots, and the world waits", r.t > 0.7 && r.t < 3 && Math.abs(r.n - 3) < 0.15 && r.cuts === 1 && r.same && !r.err && r.hid === "hidden" && r.title.includes("Police!"), r);
check("controls held through it carry on, and it plays once a chase", r.moves && !r.again, r);
r = await run(() => { chase(2); g.law.escaped(); g.scenes.end(); adv(0.2); const w = g.traffic.add("cruiser", { x: 31, z: 120, yaw: Math.PI }); g.law.units.push(new Unit(g, w, 2, false)); g.law.raise(2, g.player.pos, true); let a = false; adv(5, () => { g.player.health = 100; return (a = g.scenes.active); }); const t = g.scenes.active; cut(false); fresh(); const c = new Cop(g, { x: 35, y: 0, z: 140 }); at(35, 0.02, 150); g.thugs.push(c); cut(true); g.law.raise(1, g.player.pos, true); adv(3, () => g.scenes.active); for (let i = 0; i < 20; i++) { g.advance(1 / 60); draw(); } return [a, t, g.scenes.active]; });
check("a new chase gets its own, and officers on foot have one too", r.every(Boolean), r);
r = await run(() => { chase(2); adv(0.2); const a = (g.scenes.skip(), g.scenes.active); adv(0.5); return [a]; });
await page.keyboard.press("Space");
check("Space skips it, though not in the first half second", r[0] && !await run(() => g.scenes.active), r);
r = await run(() => { chase(2); adv(0.6); g.pause(); g.resume(); const a = g.scenes.active; g.toTitle(); const b = [g.scenes.active, g.root.classList.contains("scene"), g.input.muted]; cut(false); const t = chase.toString() && (() => { fresh(); cut(false); g.law.raise(2, g.player.pos, true); let s = false; adv(4, () => { s ||= g.scenes.active; }); return s; })(); return [a, ...b, t]; });
check("it survives a pause, ends with the game, and can be turned off", JSON.stringify(r) === "[true,false,false,false,false]", r);

// ---- Arriving at the marker ----
r = await run(() => { const o = []; for (const q of [...TOWN.places, { x: -120, z: 60 }, { x: 150, z: 150 }]) { fresh(); cut(true); const d = q.door || { x: q.x, z: q.id ? -20 : q.z }, s = nav.freeSpot(d); at(s.x, s.y + 0.02, s.z); adv(0.2); g.hud.map.set({ ...d, id: q.id }); g.hud.update(0.1); adv(0.1); const on = g.scenes.active, title = document.querySelector(".caption b").textContent; let n = 0, blind = 0; while (g.scenes.active && n++ < 400) { g.advance(1 / 60); if (!g.scenes.active) break; if (n % 12) continue; draw(); if (!g.physics.fits({ x: g.cam.pos.x, y: g.cam.pos.y - 0.2, z: g.cam.pos.z }, 0.1, 0.4)) blind++; } o.push([q.id, on, title, Math.round(n / 6) / 10, blind, g.hud.map.goal === null]); } return o; });
check("every place on the map has its own arrival, with the camera in the open", r.every((x) => x[1] && x[3] > 2.6 && x[3] < 3 && !x[4] && x[5]), r);
check("named after the place", r[0][2] === "Cantina" && r[3][2] === "Guns" && r.at(-1)[2] === "You've arrived", r.map((x) => x[2]));
r = await run(() => { fresh(); cut(true); g.player.teleport(152.5, 0.02, 90); const v = g.traffic.add("sedan", { x: 152.5, z: 90, yaw: 0 }); g.player.sitIn(v); hold("up"); adv(3); const fast = v.kmh; g.hud.map.set({ x: v.pos.x, z: v.pos.z - 20 }); adv(3, () => { g.hud.update(1 / 60); return g.scenes.active; }); adv(2.5); const o = [fast > 40, g.scenes.active, v.kmh < 3, v.health]; adv(1); o.push(g.scenes.active, v.kmh > 2); free(); return o; });
check("at the wheel the car pulls up by itself, then it's yours again", JSON.stringify(r) === "[true,true,true,100,false,true]", r);
await run(() => { fresh(); cut(false); g.openMap(); });
r = await page.locator(".bigmap").boundingBox(); const spot = (x, z) => page.mouse.click(r.x + r.width * (x + 200) / 400, r.y + r.height * (z + 200) / 400);
await spot(-63, -9); r = [await run(() => g.hud.map.goal)];
check("marking a place on the map leads to its door", r[0].id === "guns" && r[0].x === -55, r);
check("no errors", !errors.length, errors.join("\n"));
await close();

// ---- With real taps on a phone ----
const ph = await open({ phone: true });
await ph.page.evaluate(async () => { window.TOWN = (await import("/loco-sol/src/world/town.js")).TOWN; begin(); g.start("drive"); g.law.clear(); g.law.on = false; const q = TOWN.places.find((p) => p.id === "food"); at(q.till.x, 0.02, q.till.z); adv(0.2); g.hud.update(0.1); g.manual = false; });
await ph.page.waitForTimeout(300); await ph.page.tap(".b.melee"); await ph.page.waitForTimeout(400);
r = await ph.page.evaluate(() => [g.mode, document.querySelector(".menu h1")?.textContent, [...document.querySelectorAll(".goods button, .menu .first")].every((b) => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().bottom <= innerHeight)]);
check("on a phone the Shop button opens the counter, and everything fits", JSON.stringify(r) === '["paused","Food",true]', r);
await ph.page.tap("text=Leave"); await ph.page.waitForTimeout(300);
await ph.page.evaluate(() => { __loco.settings.scenes = true; g.scenes.arrived({ x: 30, z: -55, id: "food" }); }); await ph.page.waitForFunction(() => g.scenes.active && g.scenes.age > 0.7, null, { timeout: 8000 });
await ph.page.touchscreen.tap(370, 150); await ph.page.waitForTimeout(200);
check("a tap skips a cutscene", await ph.page.evaluate(() => !g.scenes.active && g.mode === "play"));
check("no errors on the phone", !ph.errors.length, ph.errors.join("\n"));
await ph.close(); finish();
