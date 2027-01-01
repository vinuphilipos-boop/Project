// Random play. Pass a seed and a number of game minutes: node soak.mjs 3 15
import { open, check, finish } from "./lib.mjs";
const seedNo = +(process.argv[2] || 1), minutes = +(process.argv[3] || 3);
const { page, errors, close } = await open({ query: `seed=${seedNo}` });
const r = await page.evaluate(([seedNo, minutes]) => {
  let s = seedNo * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const acts = ["jump", "dive", "roll", "melee", "fire", "sprint", "up", "down", "left", "right", "next", "reload"];
  const states = {}, bad = []; let kills = 0, best = 0, deaths = 0, secs = 0;
  begin(false);
  const down = g.on.thugDown; g.on.thugDown = (...a) => { kills++; down(...a); };
  while (secs < minutes * 60 && bad.length < 5) {
    if (g.mode !== "play") { deaths++; begin(false); }
    const a = acts[Math.floor(rnd() * acts.length)];
    if (rnd() < 0.55) g.input.press(a); else g.input.release(a);
    if (rnd() < 0.4) { g.input.press("up"); g.input.press("sprint"); }
    g.input.lookX += (rnd() - 0.5) * 0.8; g.input.lookY += (rnd() - 0.5) * 0.15;
    adv(0.15, () => {
      const p = g.player; states[p.state] = (states[p.state] || 0) + 1;
      if (p.state !== "mantle" && !g.physics.fits({ x: p.pos.x, y: p.pos.y + 0.03, z: p.pos.z }, 0.27, p.height - 0.1)) bad.push(["in a wall", p.state, ...p.pos.toArray()]);
      if (Math.abs(p.pos.x) > 40 || Math.abs(p.pos.z) > 40 || p.pos.y > 20 || p.pos.y < -0.2) bad.push(["outside", p.state, ...p.pos.toArray()]);
      for (const t of g.thugs) if (Math.abs(t.pos.x) > 40 || Math.abs(t.pos.z) > 40) bad.push(["thug outside", ...t.pos.toArray()]);
      best = Math.max(best, g.combo.points); return bad.length > 5;
    });
    secs += 0.15;
  }
  return { states, bad, kills, deaths, best, wave: g.wave, colliders: g.physics.world.colliders.len(), bodies: g.physics.world.bodies.len() };
}, [seedNo, minutes]);
console.log(JSON.stringify(r));
check("nobody gets inside a wall or out of the arena", !r.bad.length, r.bad);
check("every move came up", ["move", "roll", "dive", "prone", "wallrun", "flip", "mantle", "stumble"].every((s) => r.states[s]), r.states);
check("nothing piles up in the physics world", r.bodies <= 12 && r.colliders < 90, r);
check("no errors", !errors.length, errors.join("\n"));
await close(); finish();
