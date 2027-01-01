# Loco Sol

A browser-based stunt-action game: slow-mo dives, wall-runs, wall-flips and dual pistols in a sun-baked border town.
The full plan is in [SPEC.md](../SPEC.md).

**Now:** stage 1 of 8, a test arena for the moves and the shooting. Car leaps and driving arrive in stage 2, rewind in stage 3.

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
| R, 1-3, wheel | Reload, weapons |

On a phone: left thumb moves (push to the edge to sprint), right thumb looks, aim locks on by itself.

## Change it

- Every gameplay number is in `src/data/tuning.js`, every line of text in `src/data/strings.js`.
- No build step. Three.js 0.188.0 (MIT) and Rapier 0.21.0 (Apache-2.0) are in `vendor/`, unmodified.
- The arena's layout is the list at the top of `src/world/arena.js`.

## Check it

With Playwright installed, from the repository root (they can run side by side):

```sh
node tests/loco-sol/moves.mjs
node tests/loco-sol/combat.mjs
node tests/loco-sol/platform.mjs
node tests/loco-sol/soak.mjs 1 15   # random play: seed, game minutes
```
