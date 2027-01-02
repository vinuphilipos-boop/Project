// The ready-made characters: everybody gets one, all joints match the built-in body, and the game does without them if they don't load.
import { existsSync } from "node:fs";
import { open, check as ok, finish } from "./lib.mjs";

if (!existsSync(new URL("../../loco-sol/assets/people.bin", import.meta.url))) console.log("     no character files here: checking only the built-in people");
else {
  const { page, errors, close } = await open();
  const r = await page.evaluate(async () => {
    const { Figure } = await import("/loco-sol/src/world/figure.js"), look = { skin: "#fff", shirt: "#fff", trousers: "#fff", hair: "#fff", boots: "#fff" }, cast = g.folk.cast;
    const roles = Object.fromEntries(["crowd", "thug", "officer", "squad", "hero", "guns", "bank", "sheriff"].map((role) => [role, Array.from({ length: 30 }, () => new Figure({ role, ...look }).who)]));
    const sets = Object.fromEntries(Object.entries(roles).map(([k, l]) => [k, new Set(l)])), overlap = [...sets.thug, ...sets.squad].some((w) => sets.crowd.has(w) || sets.officer.has(w)), cops = [...sets.officer].some((w) => sets.crowd.has(w));
    const sound = [...new Set(Object.values(roles).flat())].flatMap((w) => w.lods).filter((l) => { l.computeBoundingBox(); const b = l.boundingBox, n = l.attributes.position.count; return [...l.index.array].some((i) => i >= n) || b.min.y < -0.05 || b.min.y > 0.05 || b.max.y < 1.7 || b.max.y > 2 || b.max.x > 0.5; }).length;
    begin(); g.start("drive"); adv(1);
    g.render(1 / 60); const drawn = cast.n, street = g.crowd.list.length, all = g.crowd.list.every((c) => c.fig.who), player = g.player.fig.who;
    const others = Object.entries(roles).filter(([k]) => k !== "hero").flatMap(([, l]) => l).concat([...g.crowd.list, ...g.thugs].map((c) => c.fig.who)), double = others.includes(player);
    const held = ["none", "pistols", "shotgun"].map((k) => { g.player.fig.gun = k; cast.n = 0; cast.add(g.player.fig, true); const i = (11 * 3) * 4; return [...cast.data.slice(i, i + 2)].join(); });
    const plain = g.player.fig.dye; g.player.wear(__loco.T.shops.outfits.suit.look); const same = g.player.fig.who === player && !plain && !!g.player.fig.dye;
    return { double, held, same, sizes: Object.values(sets).map((s) => s.size), twins: roles.crowd.some((w, i) => i && w === roles.crowd[i - 1]), overlap, cops, sound, street, all, player, drawn };
  });
  ok("each part has its own characters", r.sizes.join() === "11,4,3,1,1,1,1,1" && !r.twins, r.sizes);
  ok("gang, police and townsfolk never look the same", !r.overlap && !r.cops);
  ok("every shape is whole, upright and the right height", r.sound === 0, r.sound);
  ok("people on the street use them, and so does the player", r.street > 0 && r.all && r.player && r.drawn > 0);
  ok("nobody else looks like the player", !r.double);
  ok("the player can hold two pistols or the shotgun", new Set(r.held).size === 3, r.held);
  ok("an outfit changes the clothes, not the man", r.same);
  ok("no errors", !errors.length, errors); await close();
}
{
  const { page, errors, close } = await open({ block: "**/assets/people.bin" });
  const r = await page.evaluate(() => { begin(); g.start("drive"); adv(1); g.render(1 / 60); return { player: !g.player.fig.who, people: g.crowd.list.length, old: g.crowd.list.every((c) => !c.fig.who), drawn: g.folk.near.n + g.folk.far.n }; });
  ok("without the files, the built-in people take over", r.people > 0 && r.old && r.player && r.drawn > 1, r);
  ok("and nothing else breaks", !errors.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e)).length, errors); await close();
}
finish();
