// The jeweller's, the bank, selling the loot, and going to jail
import { open, check, finish } from "./lib.mjs";
const { page, errors, close } = await open();
const run = (f, a) => page.evaluate(f, a);
await page.evaluate(async () => {
  window.nav = await import("/loco-sol/src/ai/nav.js"); window.TOWN = (await import("/loco-sol/src/world/town.js")).TOWN; window.Cop = (await import("/loco-sol/src/ai/police.js")).Cop; window.H = T.heists;
  window.fresh = () => { begin(); g.start("drive"); g.law.clear(); g.traffic.clear(); g.crowd.clear(); g.streets = false; g.rewind.tokens = 3; };
  window.place = (id) => TOWN.places.find((q) => q.id === id);
  window.tap = (k) => { g.input.press(k); adv(1 / 60); g.input.release(k); };
  window.calm = () => { g.law.clear(); g.player.health = 100; };
  window.click = (t) => [...document.querySelectorAll(".menu button")].find((b) => b.textContent.startsWith(t)).click();
  window.cop = (x, z) => { const c = new Cop(g, { x, y: 0, z }); g.thugs.push(c); return c; };
});
let r;

// ---- The jeweller's ----
r = await run(() => { fresh(); const q = place("jewels"); at(q.door.x, 0.02, q.door.z); const p = nav.findPath(g.player.pos, { x: 108.3, z: -73 }); hold("up"); for (const c of p) adv(6, () => { g.cam.yaw = Math.atan2(g.player.pos.x - c.x, g.player.pos.z - c.z); return Math.hypot(g.player.pos.x - c.x, g.player.pos.z - c.z) < 0.4; }); free(); adv(0.1); const near = g.heists.near?.what; g.hud.update(0.1); const s0 = g.law.stars; tap("use"); adv(0.2); return { at: g.player.pos.toArray(), p, near, s0, stars: g.law.stars, loot: g.heists.loot, worth: g.heists.worth, hud: (g.hud.update(0.1), document.querySelector(".loot").textContent), rest: g.heists.rest.jewels }; });
check("you can walk in and smash a case: jewels in hand, and three stars at once", r.near === "smash" && r.s0 === 0 && r.stars === 3 && r.worth > 0 && r.hud === `Loot $${r.worth}` && r.rest > 179, r);
r = await run(() => { for (const c of TOWN.cases) { at(c.x, 0.02, c.z + (c.z < -70 ? 1 : -1)); tap("use"); adv(0.1); calm(); } const all = Object.entries(g.heists.loot).reduce((n, [, c]) => n + c, 0), worth = g.heists.worth; for (const c of TOWN.cases) { at(c.x, 0.02, c.z + (c.z < -70 ? 1 : -1)); tap("use"); } return { all, worth, want: H.cases.reduce((n, k) => n + H.loot[k], 0), same: g.heists.worth === worth, near: g.heists.near, stars: g.law.stars }; });
check("every case can be emptied once, and no more", r.all === 6 && r.worth === r.want && r.same && !r.near && !r.stars, r);
r = await run(() => { at(103, 0.02, -70); adv(0.1); at(107, 0.02, -70); adv(0.1); const say = g.hud.say.textContent; at(0, 0.02, 9); g.day.fix(12); const a = g.heists.rest.jewels; adv(a - 1); const shut = g.heists.cases.every((c) => !c); adv(2); const open = g.heists.cases.every((c) => c === 2); at(108, 0.02, -73); adv(0.1); return [say, shut, open, !!g.heists.near]; });
check("it says how long until it's back in business, then the cases are full again", /Back in business in [23]:\d\d/.test(r[0]) && r[1] && r[2] && r[3], r);
r = await run(() => { fresh(); at(108, 0.02, -73, 0); tap("use"); adv(0.1); calm(); at(108, 0.02, -72); g.heists.rest.jewels = 0.2; adv(3); const here = g.heists.cases[0]; at(0, 0.02, 9); adv(1); return [here, g.heists.cases[0]]; });
check("but never while you're standing there", r[0] === 0 && r[1] === 2, r);
r = await run(() => { fresh(); at(112, 0.02, -72.3); const c = TOWN.cases[1]; const d = { x: 0, y: 0, z: 0 }, from = g.player.chest(g.player.pos.clone()); d.x = c.x - from.x; d.y = 1 - from.y; d.z = c.z - from.z; const l = Math.hypot(d.x, d.y, d.z); g.heists.struck(from, { x: d.x / l, y: d.y / l, z: d.z / l, dot: 0 }, 9); return [g.heists.cases[1], g.law.stars]; });
check("shooting a case breaks it too", r[0] < 2 && r[1] === 3, r);

// ---- The bank ----
r = await run(() => { fresh(); const o = {}; const buy = g.shops.stock("guns").find((i) => i.key === "bomb"); o.poor = buy.no; g.pocket = 400; o.bought = [g.shops.buy("guns", "bomb"), g.shops.buy("guns", "bomb"), g.shops.buy("guns", "bomb")]; o.cash = g.pocket; o.bombs = g.heists.bombs; g.hud.update(0.1); o.hud = document.querySelector(".loot").textContent; return o; });
check("the gun shop sells bombs, two at most", r.poor.startsWith("You need") && JSON.stringify(r.bought) === "[true,true,false]" && r.cash === 100 && r.bombs === 2 && r.hud === "Bombs 2", r);
r = await run(() => { fresh(); const o = {}, q = place("bank"); at(q.door.x, 0.02, q.door.z); const p = nav.findPath(g.player.pos, { x: 120, z: -115.4 }); hold("up"); for (const c of p) adv(6, () => { g.cam.yaw = Math.atan2(g.player.pos.x - c.x, g.player.pos.z - c.z); return Math.hypot(g.player.pos.x - c.x, g.player.pos.z - c.z) < 0.4; }); g.cam.yaw = 0; adv(3); free(); o.stopped = g.player.pos.z; o.near = g.heists.near?.what; tap("use"); o.say = g.hud.say.textContent; o.still = g.heists.vault; g.heists.bombs = 1; tap("use"); o.lit = g.heists.vault; o.left = g.heists.bombs; o.calm = g.law.stars; hold("down"); adv(1.2); free(); at(114, 0.02, -107); adv(4); o.open = g.heists.vault; o.stars = g.law.stars; o.hp = g.player.health; return o; });
check("the vault door stops you, and needs a bomb", r.stopped > -117.3 && r.near === "vault" && r.say.includes("bomb from the gun shop") && r.still === "shut", r);
check("the bomb takes five seconds, blows the door open and brings four stars", r.lit === "lit" && r.left === 0 && r.calm === 0 && r.open === "open" && r.stars === 4 && r.hp === 100, r);
r = await run(() => { calm(); at(120, 0.02, -115.5); const p = nav.findPath(g.player.pos, { x: 126.5, z: -122 }); hold("up"); for (const c of p) adv(6, () => { g.cam.yaw = Math.atan2(g.player.pos.x - c.x, g.player.pos.z - c.z); return Math.hypot(g.player.pos.x - c.x, g.player.pos.z - c.z) < 0.4; }); free(); const z = g.player.pos.z; for (const c of TOWN.piles) { at(c.x + (c.x < 120 ? 1.2 : -1.2), 0.02, c.z + 0.2); adv(0.1); } return { z, worth: g.heists.worth, want: H.piles.reduce((n, k) => n + H.loot[k], 0), left: g.heists.piles.filter(Boolean).length, fits: TOWN.piles.every((c) => nav.freeSpot({ x: c.x, z: c.z + 1 })) }; });
check("the gold and notes inside are picked up by walking over to them", r.z < -119 && r.worth === r.want && r.left === 0, r);
r = await run(() => { calm(); at(0, 0.02, 9); adv(g.heists.rest.bank - 1); const a = g.heists.vault; adv(2.5); const b = g.heists.vault; at(120, 0.02, -115.5); g.cam.yaw = 0; hold("up"); adv(2); free(); return [a, b, g.player.pos.z > -117.3, g.heists.piles.every(Boolean)]; });
check("after five minutes the vault is shut and full again", JSON.stringify(r) === '["open","shut",true,true]', r);
r = await run(() => { fresh(); g.heists.bombs = 1; at(120, 0.02, -115.8); tap("use"); adv(5.2); return [g.player.health, g.player.dead, g.heists.vault]; });
check("standing right next to it hurts", r[0] < 60 && r[2] === "open", r);
r = await run(() => { fresh(); g.rewind.clear(); g.heists.bombs = 1; at(120, 0.02, -115.5); adv(1); tap("use"); adv(0.3); const lit = g.heists.vault; hold("rewind"); adv(0.1); adv(6, () => !g.rewind.active); free(); const a = [lit, g.heists.vault, g.heists.bombs]; at(108, 0.02, -73); g.rewind.clear(); g.rewind.tokens = 3; adv(1); tap("use"); adv(0.3); const s = g.law.stars; hold("rewind"); adv(0.1); adv(6, () => !g.rewind.active); free(); return [...a, s, g.law.stars, g.heists.worth, g.heists.cases.every((c) => c === 2), g.heists.rest.jewels]; });
check("a robbery can be rewound: bomb, case, loot and stars", JSON.stringify(r) === '["lit","shut",1,3,0,0,true,0]', r);

// ---- The market ----
await run(() => { fresh(); g.pocket = 10; g.heists.loot = { ring: 2, gold: 1 }; const q = place("market"); at(q.till.x, 0.02, q.till.z); adv(0.1); tap("use"); });
r = await run(() => [...document.querySelectorAll(".goods li")].map((l) => l.textContent));
check("the market lists the loot and what it pays", JSON.stringify(r) === '["EverythingSell, $470","Diamond ring x2Sell, $120","Gold barsSell, $350"]', r);
await page.click('button[aria-label^="Diamond"]'); r = [await run(() => g.pocket)]; await page.click('button[aria-label^="Gold"]');
r.push(...await run(() => [g.pocket, g.heists.worth, document.querySelectorAll(".goods li").length]));
check("selling pays, one kind or all of it", JSON.stringify(r) === "[130,480,0,0]", r);
r = await run(() => { g.resume(); g.heists.loot = { gold: 2, cash: 1 }; const a = g.shops.buy("market", "all"); g.heists.loot = { gold: 1 }; g.law.raise(1, g.player.pos, true); return [a, g.pocket, g.shops.buy("market", "gold"), g.heists.worth]; });
check("but not while you're wanted", JSON.stringify(r) === "[true,1380,false,350]", r);

// ---- Jail ----
r = await run(() => { const o = []; for (const n of [1, 2, 3, 4, 5]) { fresh(); g.pocket = 50; g.heists.loot = { gold: 1 }; at(35, 0.02, 150); const c = cop(35, 141); c.style = "rush"; g.law.raise(n, g.player.pos, true); adv(30, () => { g.player.health = 100; g.law.raise(n, g.player.pos, true); return g.player.dead; }); const busted = g.player.busted; g.rewind.tokens = 0; adv(5); const text = document.querySelector(".menu .sub")?.textContent, h = document.querySelector(".menu h1")?.textContent; click("Go to jail"); const t = g.jail, c0 = TOWN.cell, inCell = Math.abs(g.player.pos.x - c0.x) < c0.w / 2 && Math.abs(g.player.pos.z - c0.z) < c0.d / 2; let secs = 0; adv(90, () => { secs += 1 / 60; return !g.jail; }); o.push({ n, busted, h, text, t, inCell, secs: Math.round(secs), stars: g.law.stars, cash: g.shops.cash + g.heists.worth, x: g.player.pos.x }); } return o; });
check("caught standing still at any level: 10, 15, 30, 45 or 60 seconds in the cell, by stars", JSON.stringify(r.map((x) => [x.busted, x.t, x.secs])) === "[[true,10,10],[true,15,15],[true,30,30],[true,45,45],[true,60,60]]" && r.every((x) => x.inCell && x.h === "Busted" && x.text.includes(`${x.t} seconds`)), r);
check("then out of the front door, with no stars, cash or loot", r.every((x) => x.stars === 0 && x.cash === 0 && Math.abs(x.x + 103) < 0.1), r);
r = await run(() => { fresh(); at(35, 0.02, 150); g.law.raise(3, g.player.pos, true); g.player.hurt(999, null, true); g.rewind.tokens = 0; adv(5); const a = [document.querySelector(".menu h1").textContent, g.term]; g.wake(); a.push(g.jail); fresh(); g.player.hurt(999, null, true); g.rewind.tokens = 0; adv(5); a.push(document.querySelector(".menu h1").textContent, g.term); g.wake(); a.push(g.jail, g.player.pos.z > 0); return a; });
check("going down while wanted means jail too; otherwise it's the clinic", JSON.stringify(r) === '["Busted",30,30,"You went down",0,0,true]', r);
r = await run(() => { fresh(); g.law.raise(5, g.player.pos, true); g.player.hurt(999, null, true); g.rewind.tokens = 0; adv(5); g.wake(); g.rewind.tokens = 3; const c = TOWN.cell, acts = ["up", "down", "left", "right", "jump", "sprint", "dive", "roll", "fire", "melee", "use", "weapon2", "rewind", "focus"]; let out = 0, shots = 0, back = 0, s = 7; const tp = g.player.teleport, sh = g.on.shot; g.player.teleport = function (...a) { back++; tp.apply(this, a); }; g.on.shot = () => { shots++; }; const walked = new Set(); adv(50, () => { s = (s * 16807) % 2147483647; const a = acts[s % acts.length]; s % 3 ? g.input.press(a) : g.input.release(a); g.input.lookX = ((s >> 5) % 100 - 50) / 300; const p = g.player.pos; walked.add(Math.round(p.x) * 100 + Math.round(p.z)); if (Math.abs(p.x - c.x) > c.w / 2 || Math.abs(p.z - c.z) > c.d / 2) out++; }); free(); g.player.teleport = tp; g.on.shot = sh; const t = g.jail; g.hud.update(0.1); const text = document.querySelector(".cell").textContent; g.pause(); for (let i = 0; i < 120; i++) g.mode === "play" && g.advance(1 / 60); return { out, shots, back, walked: walked.size, rewound: g.rewind.active, t, still: g.jail === t, text }; });
check("in the cell you can move about, but not get out, shoot or rewind; the clock shows, and stops when paused", r.out === 0 && r.back === 0 && r.shots === 0 && r.walked > 8 && !r.rewound && r.t > 9.9 && r.t < 30 && r.still && /^Out in 0:[12]\d$/.test(r.text), r);
r = await run(() => { fresh(); at(35, 0.02, 150); const c = cop(35, 138); g.law.raise(4, g.player.pos, true); let hurt = 0; adv(4, () => { g.law.raise(4, g.player.pos, true); return false; }); const giving = g.law.giving; hold("left"); adv(0.5); const moving = g.law.giving; free(); return [giving, moving]; });
check("standing still is giving up; moving off again isn't", r[0] && !r[1], r);

// ---- The lake ----
r = await run(() => { const go = (x, z) => { fresh(); at(x, 0.02, z, Math.PI / 2); hold("up"); adv(2); const a = g.player.pos.x; adv(1); free(); return a - g.player.pos.x; }; const drive = (x, z) => { fresh(); const v = g.traffic.add("sedan", { x, z, yaw: Math.PI / 2 }); g.player.sitIn(v); hold("up"); adv(4); free(); return [v.kmh, v.pos.y]; }; return [go(-110, 224 - 20), go(30, 176), ...drive(-100, 204), ...drive(38, 176)]; });
check("wading and driving through the lake is slow, but never stuck", r[0] < r[1] * 0.6 && r[0] > 1 && r[2] < r[4] * 0.7 && r[2] > 15, r);
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
