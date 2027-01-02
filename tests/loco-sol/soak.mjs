// Random play. Pass a seed, game minutes, and a mode: node soak.mjs 3 15 waves (or drive, or law: always wanted)
import { open, check, finish } from "./lib.mjs";
const seedNo = +(process.argv[2] || 1), minutes = +(process.argv[3] || 3), mode = process.argv[4] || "waves";
const { page, errors, close } = await open({ query: `seed=${seedNo}` });
await page.evaluate(async () => { window.TOWN = (await import("/loco-sol/src/world/town.js")).TOWN; });
const r = await page.evaluate(([seedNo, minutes, mode]) => {
  let s = seedNo * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const acts = ["jump", "dive", "roll", "melee", "fire", "sprint", "up", "down", "left", "right", "next", "reload"];
  if (mode !== "waves") acts.push("use", "use", "use");
  acts.push("rewind"); let rewinds = 0;
  const go = () => { if (mode === "waves") return begin(false); begin(); g.start("drive"); adv(0.1); };
  const places = TOWN.places.filter((q) => q.keeper); let beat = 0, trip = 5, ride = 20, visits = 0, jailed = 0; __loco.settings.scenes = mode !== "waves";
  const states = {}, bad = []; let kills = 0, best = 0, fastest = 0, deaths = 0, secs = 0;
  go();
  const fin = g.rewind.finish; g.rewind.finish = function () { rewinds++; fin.call(this); };
  const down = g.on.thugDown; g.on.thugDown = (...a) => { kills++; down(...a); };
  while (secs < minutes * 60 && bad.length < 5) {
    if (g.mode !== "play") { deaths++; if (mode === "waves" || g.mode !== "over") go(); else { g.wake(); if (g.jail) { jailed++; g.jail = Math.min(g.jail, 6); } } }
    g.rewind.tokens = 3;
    if (mode === "law" && secs > beat) { beat = secs + 12; g.law.raise(1 + Math.floor(rnd() * 5), g.player.pos, true); } // always in trouble
    if (mode !== "waves" && secs > trip) { trip = secs + 45; const q = places[Math.floor(rnd() * places.length)]; if (!g.player.car && !g.player.dead && !g.jail && !["takedown", "enter"].includes(g.player.state)) { g.player.teleport(q.keeper.x + 2.5 * -Math.sin(q.keeper.yaw), 0.02, q.keeper.z + 2.5 * -Math.cos(q.keeper.yaw)); visits++; } g.heists.bombs = 2; if (g.heists.vault === "shut" && rnd() < 0.3) g.heists.rest.bank = g.heists.rest.jewels = 0; }
    if (mode !== "waves" && secs > ride) { ride = secs + 60; const p = g.player, v = g.vehicles.find((v) => { // and now and then stand beside a parked car
      if (v.rail || v.wreck || v.speed > 0.5) return false; const d = v.k.w / 2 + 0.6, x = v.pos.x + Math.cos(v.yaw) * d, z = v.pos.z - Math.sin(v.yaw) * d;
      if (p.car || p.dead || g.jail || p.state !== "move" || !g.physics.fits({ x, y: 0.05, z }, 0.3, 1.7)) return false; p.teleport(x, 0.02, z); return true; }); if (v) { g.input.release("use"); adv(0.05); g.input.press("use"); } }
    if (mode === "law" && rnd() < 0.5) g.player.health = 100;
    const a = acts[Math.floor(rnd() * acts.length)];
    if (g.player.car && ["use", "dive", "down"].includes(a) && rnd() < 0.93) { /* stay in and keep going */ } else if (rnd() < 0.55) g.input.press(a); else g.input.release(a);
    if (rnd() < 0.4) { g.input.press("up"); g.input.press("sprint"); }
    g.input.lookX += (rnd() - 0.5) * 0.8; g.input.lookY += (rnd() - 0.5) * 0.15;
    adv(0.15, () => {
      const p = g.player; states[p.state] = (states[p.state] || 0) + 1;
      for (const v of g.vehicles) {
        if (Math.abs(v.pos.x) > 299 || Math.abs(v.pos.z) > 299 || v.pos.y > 30 || v.pos.y < -0.5) bad.push(["vehicle outside", v.type, ...v.pos.toArray()]);
        fastest = Math.max(fastest, v === p.car ? v.kmh : 0);
      }
      if (!p.car && !["mantle", "enter"].includes(p.state) && !g.physics.fits({ x: p.pos.x, y: p.pos.y + 0.03, z: p.pos.z }, 0.27, p.height - 0.1)) bad.push(["in a wall", p.state, ...p.pos.toArray()]);
      if (Math.abs(p.pos.x) > 298 || Math.abs(p.pos.z) > 298 || p.pos.y > 30 || p.pos.y < (p.car ? -1.5 : -0.2)) bad.push(["outside", p.state, ...p.pos.toArray()]);
      for (const t of g.thugs) if (Math.abs(t.pos.x) > 298 || Math.abs(t.pos.z) > 298) bad.push(["thug outside", ...t.pos.toArray()]);
      best = Math.max(best, g.combo.points); return bad.length > 5;
    });
    secs += 0.15;
  }
  return { visits, jailed, states, bad, kills, deaths, rewinds, best, fastest, vehicles: g.vehicles.length, people: g.crowd.list.length, wave: g.wave, cops: g.law.cops.length, colliders: g.physics.world.colliders.len(), bodies: g.physics.world.bodies.len() };
}, [seedNo, minutes, mode]);
console.log(JSON.stringify(r));
check("nobody gets inside a wall or out of the arena", !r.bad.length, r.bad);
check("every move came up", (mode !== "waves" ? ["move", "enter", "drive", "dive"] : ["move", "roll", "dive", "prone", "wallrun", "flip", "mantle", "stumble"]).every((s) => r.states[s]), r.states);
check("nothing piles up in the physics world", r.bodies <= 60 && r.colliders < 1250, r);
check("rewinding at random happened and ended every time", r.rewinds > 3, r.rewinds);
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
