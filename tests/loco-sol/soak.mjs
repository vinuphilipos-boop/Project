// Random play. Pass a seed, game minutes, and a mode: node soak.mjs 3 15 waves (or drive)
import { open, check, finish } from "./lib.mjs";
const seedNo = +(process.argv[2] || 1), minutes = +(process.argv[3] || 3), mode = process.argv[4] || "waves";
const { page, errors, close } = await open({ query: `seed=${seedNo}` });
const r = await page.evaluate(([seedNo, minutes, mode]) => {
  let s = seedNo * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const acts = ["jump", "dive", "roll", "melee", "fire", "sprint", "up", "down", "left", "right", "next", "reload"];
  if (mode === "drive") acts.push("use", "use", "use");
  acts.push("rewind"); let rewinds = 0;
  const go = () => { if (mode === "waves") return begin(false); begin(); g.start("drive"); adv(0.1); };
  const states = {}, bad = []; let kills = 0, best = 0, fastest = 0, deaths = 0, secs = 0;
  go();
  const fin = g.rewind.finish; g.rewind.finish = function () { rewinds++; fin.call(this); };
  const down = g.on.thugDown; g.on.thugDown = (...a) => { kills++; down(...a); };
  while (secs < minutes * 60 && bad.length < 5) {
    if (g.mode !== "play") { deaths++; go(); }
    g.rewind.tokens = 3;
    const a = acts[Math.floor(rnd() * acts.length)];
    if (g.player.car && ["use", "dive", "down"].includes(a) && rnd() < 0.93) { /* stay in and keep going */ } else if (rnd() < 0.55) g.input.press(a); else g.input.release(a);
    if (rnd() < 0.4) { g.input.press("up"); g.input.press("sprint"); }
    g.input.lookX += (rnd() - 0.5) * 0.8; g.input.lookY += (rnd() - 0.5) * 0.15;
    adv(0.15, () => {
      const p = g.player; states[p.state] = (states[p.state] || 0) + 1;
      for (const v of g.vehicles) {
        if (Math.abs(v.pos.x) > 112.5 || Math.abs(v.pos.z) > 112.5 || v.pos.y > 25 || v.pos.y < -0.5) bad.push(["vehicle outside", v.type, ...v.pos.toArray()]);
        fastest = Math.max(fastest, v === p.car ? v.kmh : 0);
      }
      if (!p.car && !["mantle", "enter"].includes(p.state) && !g.physics.fits({ x: p.pos.x, y: p.pos.y + 0.03, z: p.pos.z }, 0.27, p.height - 0.1)) bad.push(["in a wall", p.state, ...p.pos.toArray()]);
      if (Math.abs(p.pos.x) > 112.4 || Math.abs(p.pos.z) > 112.4 || p.pos.y > 20 || p.pos.y < (p.car ? -1.5 : -0.2)) bad.push(["outside", p.state, ...p.pos.toArray()]);
      for (const t of g.thugs) if (Math.abs(t.pos.x) > 112.4 || Math.abs(t.pos.z) > 112.4) bad.push(["thug outside", ...t.pos.toArray()]);
      best = Math.max(best, g.combo.points); return bad.length > 5;
    });
    secs += 0.15;
  }
  return { states, bad, kills, deaths, rewinds, best, fastest, vehicles: g.vehicles.length, people: g.crowd.list.length, wave: g.wave, colliders: g.physics.world.colliders.len(), bodies: g.physics.world.bodies.len() };
}, [seedNo, minutes, mode]);
console.log(JSON.stringify(r));
check("nobody gets inside a wall or out of the arena", !r.bad.length, r.bad);
check("every move came up", (mode === "drive" ? ["move", "enter", "drive", "dive"] : ["move", "roll", "dive", "prone", "wallrun", "flip", "mantle", "stumble"]).every((s) => r.states[s]), r.states);
check("nothing piles up in the physics world", r.bodies <= 60 && r.colliders < 260, r);
check("rewinding at random happened and ended every time", r.rewinds > 3, r.rewinds);
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
