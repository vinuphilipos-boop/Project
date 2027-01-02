# Loco Sol

A browser-based stunt-action game: slow-mo dives, wall-runs, wall-flips and dual pistols in a sun-baked border town.
The full plan is in [SPEC.md](../SPEC.md).

**Now:** stage 5 of 8. The law: crimes only count if someone sees them, five stars of police response up to a helicopter,
a search to slip away from, and arrest at any level, with 10 to 60 seconds in the cell. The shops are open too, ahead of stage 6; saving comes with that stage.
The jeweller's can be robbed, and the bank's vault blown open with a bomb from the gun shop. Sell the loot at the market.
Short cutscenes play when the police arrive and when you walk into a shop. They can be skipped, or turned off in Settings.

## Play it

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/loco-sol/. It has to be served; opening the file directly won't work.
Phones play in landscape.

| Keys | |
|---|---|
| W A S D, Shift | Move, sprint |
| Mouse, left, right | Aim, fire, focus |
| Space | Jump. Sprinting at a wall runs up or along it; press again to flip off |
| C / Q | Slow-mo dive / roll |
| V | Punch; takedown on a stunned or weak enemy |
| E | Get in or out of a vehicle. Above 30 km/h you leap out in slow-mo |
| Driving | W S A D, Space for the handbrake, left button to shoot (aims by itself) |
| R, 1-3, wheel | Reload, weapons |
| M | Map. Click it to set a marker; the gold line shows the way by road |
| Shops | Walk in, go to the counter, press E. Closed while you're wanted |
| T | Hold to rewind. Costs one rewind; combos of 2,500 points earn more, 3 at most. Free in practice |
| Wanted | Get out of sight, then stay hidden or leave the blue circle on the map until the clock runs out. If an officer grabs you, mash E |

On a phone: left thumb moves (push to the edge to sprint), right thumb looks, aim locks on by itself. Tap the small map for the big one.

## Full screen on a phone

Android goes full screen when play starts. iPhone browsers don't allow that: open the game's own address in Safari, tap
**Share**, then **Add to Home Screen**, and start it from the icon.

## Performance test

Choose **Performance test** on the title screen. It plays itself for 1 or 15 minutes: a five-star chase with as many police as the device class
allows, then shows whether the device meets its target in the spec, with numbers to copy. Stages 2 and 5 pass when a real
3-4 GB Android passes the 15-minute run. Graphics quality is picked automatically at first start and can be changed in Settings.

## Change it

- Every gameplay number is in `src/data/tuning.js`, every line of text in `src/data/strings.js`.
- Anything new that changes during play must be added to the lists at the top of `src/rewind/recorder.js`, or rewinding will miss it.
- No build step. Three.js 0.188.0 (MIT) and Rapier 0.21.0 (Apache-2.0) are in `vendor/`, unmodified.
- The town is a hand-written list in `src/world/town.js`; the streets are in `src/world/roads.js`. `town.mjs` below checks that nothing stands in a road and that everything can still be reached.
- The police are in `src/ai/law.js` (crimes, stars, who gets sent) and `src/ai/police.js` (officers, cars, helicopter). Their numbers are under `law` in `tuning.js`.
- The picture's look (dusty light, haze, colour grade, glow) is in `src/render/`. Its strengths are under `look` in `tuning.js`; the sky and light for each hour are in `src/world/day.js`. The Low setting leaves out the glow pass.
- People are shaped in `src/world/body.js` and drawn by `src/world/people.js`; vehicles are shaped in `src/vehicles/models.js` and drawn by `src/vehicles/fleet.js`. Both have a detailed and a simple version. The distance where they swap is `people` and `cars` under `quality` in `tuning.js`.
- Everybody, the player included, is a ready-made character from a pack of 20. `src/world/cast.js` says who plays which part (`ROLES`), recolours the player's clothes for the tailor's outfits, and draws them, moved by the same joints as the built-in body in `body.js`. The two files in `assets/` come from `tools/people.py`, which explains itself at the top. Those files are not in this repository: the pack came without a licence, and the repository is public. Without them the built-in people take over.
- Trees, lamps, signs, the tanker and other scenery are shaped in `src/world/props.js`. Leaves, windows, doors, posters and lettering are painted onto one sheet in `src/world/atlas.js`; the words are under `signs` in `strings.js`. Scenery never changes what's solid: that is always a plain box in the town lists (`unseen` if something else is drawn in its place).
- Robberies are in `src/world/heists.js`, the land outside town in `src/world/country.js`.
- Shops are in `src/world/shops.js`, cutscenes in `src/ui/scene.js`. Prices and timings are under `shops` and `scenes` in `tuning.js`.
- Light through the day is the table at the top of `src/world/day.js`.

## Check it

With Playwright installed, from the repository root (they can run side by side):

```sh
node tests/loco-sol/moves.mjs
node tests/loco-sol/combat.mjs
node tests/loco-sol/driving.mjs
node tests/loco-sol/streets.mjs
node tests/loco-sol/town.mjs
node tests/loco-sol/law.mjs
node tests/loco-sol/shops.mjs
node tests/loco-sol/heists.mjs   # robberies, the market and jail
node tests/loco-sol/rewind.mjs
node tests/loco-sol/people.mjs
node tests/loco-sol/platform.mjs
node tests/loco-sol/soak.mjs 1 15 waves   # random play: seed, game minutes, waves, drive or law
```
