# Loco Sol

A browser-based stunt-action game: slow-mo dives, wall-runs, wall-flips and dual pistols in a sun-baked border town.
The full plan is in [SPEC.md](../SPEC.md).

**Now:** stage 2 of 8. On top of the stage 1 stunts and shooting: a sedan, a pickup and a motorbike, leaping from moving
cars, shooting at the wheel, and placeholder streets with traffic and pedestrians. Rewind arrives in stage 3, the real town in stage 4.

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

On a phone: left thumb moves (push to the edge to sprint), right thumb looks, aim locks on by itself.

## Full screen on a phone

Android goes full screen when play starts. iPhone browsers don't allow that: open the game's own address in Safari, tap
**Share**, then **Add to Home Screen**, and start it from the icon.

## Performance test

Choose **Performance test** on the title screen. It plays itself for 1 or 15 minutes in the busiest scene the device class
allows, then shows whether the device meets its target in the spec, with numbers to copy. Stage 2 passes when a real
3-4 GB Android passes the 15-minute run. Graphics quality is picked automatically at first start and can be changed in Settings.

## Change it

- Every gameplay number is in `src/data/tuning.js`, every line of text in `src/data/strings.js`.
- No build step. Three.js 0.188.0 (MIT) and Rapier 0.21.0 (Apache-2.0) are in `vendor/`, unmodified.
- The arena's layout is the list at the top of `src/world/arena.js`; the streets are in `src/world/roads.js`.

## Check it

With Playwright installed, from the repository root (they can run side by side):

```sh
node tests/loco-sol/moves.mjs
node tests/loco-sol/combat.mjs
node tests/loco-sol/driving.mjs
node tests/loco-sol/streets.mjs
node tests/loco-sol/platform.mjs
node tests/loco-sol/soak.mjs 1 15 waves   # random play: seed, game minutes, waves or drive
```
