# Loco Sol: game spec

A browser-based, open-world, third-person action game. The player shoots, dives, wall-runs and drives through a sun-baked border town to win back the family cantina. It is inspired by the stunt gunplay of *Total Overdose* and the free-roaming chaos of *GTA*, with an original world, characters, names, music and art.

**Status:** agreed in interview. Stages 1 to 5 are built in `loco-sol/`. Stage 2 passes once its performance test holds on a real budget Android. Items marked **[A]** are assumptions made while writing, not choices the owner made. Change them freely. All numbers are starting values for tuning unless listed in section 2.

---

## 1. Decisions

| Topic | Decision |
|---|---|
| View | 3D, behind-the-shoulder camera, low-poly WebGL |
| First version | Vertical slice: one town, 4 story missions, 3 repeatable challenges, full core loop |
| Devices | Desktop keyboard and mouse; phones and tablets by touch. No gamepad |
| Technology | HTML, CSS, plain JavaScript modules, libraries committed to the repo, no build step |
| Physics | Real physics engine, including vehicles |
| Assets | Made in code: models, animation, sound, music. Exception, on request: everybody is a character from a supplied pack, animated in code |
| Combat | Stunts are the core; standing still gets you hurt |
| Touch aiming | Strong auto-aim |
| World | About 600 m square: a town with countryside around it, climbable rooftops, a dozen enterable buildings |
| Law | 5-star wanted system, up to a helicopter |
| Death | Rewind tokens first, then respawn and lose everything carried |
| Economy | Cash and shops, with a safehouse stash |
| Style payoff | Combos give slow-mo, rewind tokens and bonus cash |
| Tone | Cartoon action, no blood. Civilians can be killed. Bodies stay about 30 seconds |
| Story | A returning sibling; the player picks sister or brother |
| Saves | On the device, 3 slots, export and import. No server |
| Weak devices | Resolution drops, then frame rate slides from 30 to 20, then content is trimmed |
| Phones | Landscape, installable, works offline |
| Build order | Feel first |

### Not in the first version

Multiplayer, online leaderboards, cloud saves, accounts, gamepad support, portrait play, languages other than English, aircraft or boats the player can use, swimming, crouch or cover systems, respray garages, map editing and mods.

## 2. Done when

All three are required:

1. **Playable start to finish.** All 4 missions and 3 challenges can be completed on a desktop and on a phone, and saves survive closing the browser.
2. **Performance targets met on real devices.** See section 13. An emulator or a desktop browser resized to phone dimensions does not count.
3. **Automated checks pass.** See section 15.

## 3. Core loop

1. Start trouble, or a mission, in town.
2. Chain stunts and takedowns to build a **style combo**.
3. The combo refills slow-mo, earns rewind tokens and banks cash.
4. Escape the law, then stash cash and guns at the safehouse.
5. Spend cash on guns, ammo, upgrades, food and outfits.
6. Take on the next mission.

The tension is between carrying enough firepower to win and stashing enough not to lose it.

## 4. Player moves

| Move | Behaviour |
|---|---|
| Run, sprint, jump | Sprint has no stamina meter **[A]** |
| Mantle | Jumping at a ledge up to 2.2 m pulls the player up **[A]** |
| Roll | Short burst with 0.3 s of invulnerability and a 0.5 s cooldown |
| Slow-mo dive | Dive in the movement direction; time slows; the player can aim and fire throughout |
| Wall-run | Sprint and jump alongside a wall: up to 1.5 s, or 4 m upward |
| Wall-flip | Jump during a wall-run to kick off backwards in slow-mo |
| Leap from car | Exit above 30 km/h to jump clear in slow-mo while the car rolls on |
| Dual-target pistols | In slow-mo, each pistol locks a different enemy. With one enemy left, both fire at it |
| Melee | 3-hit combo. A stunned or low-health enemy within 2 m can be finished with a takedown |

**Slow motion.** The world runs at 0.3x and the player's aiming at 1x. The meter holds 5 real seconds, drains only while in use, and refills from combos plus a slow trickle (empty to full in 40 s). Dives, wall-flips and car leaps trigger it automatically. With an empty meter the moves still work at normal speed.

**Health.** 100 points. Regenerates to 30 after 6 s without damage **[A]**; beyond that, use food.

**Falls.** No damage below 5 m, rising to lethal at 18 m. A dive or roll on landing halves it.

### Edge cases

- **Diving into a wall** ends the dive in a short stumble; the player must never clip through.
- **Dive or wall-run off a roof** keeps momentum and becomes a fall. Slow-mo ends on landing or after 2.5 s.
- **Wall-run surfaces** are vertical (within 10 degrees), at least 2 m tall and 2 m wide. Vehicles, people and props do not count. The same wall cannot be used twice without touching the ground.
- **Leaping with an obstacle beside the door** uses the other side, then the roof. If all are blocked, the player stays in the car.
- **Leaping below 30 km/h** is a normal exit. Exit on the move counts as abandoning the car.
- **No room to stand** at the end of a roll or dive: the player is pushed to the nearest free spot.
- **Takedown target dies, falls or is moved** mid-animation: the animation cancels cleanly.
- **Takedowns** give damage immunity for their length, capped at 1.2 s.

## 5. Combat

### Weapons

| Weapon | Role | Ammo | Price | Carry limit |
|---|---|---|---|---|
| Fists | Combos, takedowns | None | Owned | None |
| Dual pistols | Stunt weapon, two targets | Unlimited, with reload | Owned, never lost | None |
| Shotgun | Close range, big knockback | Bought or looted | $600 | 40 |
| SMG | Volume of fire, usable when driving | Bought or looted | $900 | 240 |
| Rifle | Long range, helicopter killer | Bought or looted | $1,500 | 60 |
| Dynamite | Area damage, thrown, 2.5 s fuse | Bought or looted | $150 each | 6 |

Shots are instant-hit, with tracers. Dynamite is a physics object. Explosions damage everyone, including the player at 50%, and set off nearby vehicles and dynamite.

### Aiming

- **Desktop:** free mouse aim, with light slowdown near targets that can be switched off.
- **Touch:** soft lock on the best target, scored by distance to screen centre, range and line of sight. Dragging the camera moves the lock. The lock drops 0.4 s after losing sight.
- **Driving, all devices:** pistols and SMG only, always auto-aimed at the nearest visible hostile in a forward and side arc. No manual aim.
- Auto-aim never picks civilians, and never picks police who are not hostile. Civilians can still be hit by stray shots.
- Hold fire with no target: shoot straight ahead at the crosshair.

### Style combo

- Every stylish act adds points and raises a multiplier (up to x10): dive kill 100, wall-flip kill 150, double kill 200, car-leap kill 250, takedown 150, explosive kill 100, ordinary kill 25.
- Repeating the same act pays 100%, 70%, 40%, then 20% until something different is done.
- The combo ends 4 s after the last act. Time in slow-mo counts at the slowed rate.
- **Ending normally** banks $1 per 10 points. **Killing a civilian or dying** loses the combo unbanked.
- A kill refills slow-mo by 0.5 s, multiplied for stylish kills up to 1.5 s.
- A rewind token is earned at 2,500 points in one combo, and again at each doubling.

### Enemies

| Type | Behaviour |
|---|---|
| Thug | Rushes or takes simple cover, pistol |
| Brawler | Closes in fast with melee |
| Gunner | Holds range, SMG, suppresses |
| Bomber | Lobs dynamite that the player can shoot in the air |
| Heavy | Slow, shotgun, must be stunned or blown up |
| Boss | Mission 4 only |

At most 4 enemies fire at once on Normal; others reposition. Accuracy drops against a sprinting, diving or wall-running player and rises against one standing still for 1.5 s. Enemies off-screen give an audible or visible cue before their first shot. An enemy who cannot reach the player for 8 s retreats to a firing point instead of freezing.

### Deaths and bodies

- No blood or gore. Victims fly back in an exaggerated ragdoll, collapse, and stay about 30 s before vanishing in dust.
- Bodies drop ammo or cash, which can be collected for 60 s. Drops inside geometry move to the nearest reachable spot.
- Bystanders who see a body flee and may report it. Police who see one investigate.
- Body cap: 12 on desktop, 6 on phones. At the cap, the oldest one outside the camera view goes first. Bodies never block doors, vehicles or the player.

### Civilians

- Civilians can be killed. Killing one raises the wanted level, loses the combo and makes witnesses flee.
- They flee gunfire, explosions and speeding cars, and leap clear if they see a car coming.
- Mission-giving and shop characters cannot be harmed; the weapon lowers near them.
- There are no child characters. **[A]**

## 6. Vehicles

Built on the physics engine's raycast vehicle controller, tuned for fun: strong grip, generous handbrake drift, self-righting help in the air.

| Vehicle | Character |
|---|---|
| Sedan | Balanced and common |
| Pickup | Heavy; rams well; slow |
| Motorbike | Fastest and nimble; a hard crash throws the rider. Balance is assisted, so it cannot tip over at rest |

- **Stealing:** any vehicle can be taken. A driver is pulled out and flees. It is a crime only if witnessed.
- **Damage:** deforming is faked with dents and loose panels. Stages are smoke, fire, then explosion 5 s after fire starts.
- **Occupants:** the player takes damage only from hard crashes, bullets and explosions.
- **Traffic:** follows lanes, stops for obstacles and at junctions, and panics near gunfire.

### Edge cases

- **Flipped or stuck for 3 s:** a prompt offers to right the vehicle, if it isn't on fire.
- **Below the map or out of bounds:** return to the nearest road.
- **Blocked spawn:** try other points; never spawn on top of anything or in view within 40 m.
- **Mission vehicle destroyed:** fail with a clear reason if it is essential, otherwise respawn it nearby.
- **Parked vehicles:** the last one the player used persists until they are 150 m away and not looking; others are recycled. Parked cars cannot seal the exits of shops or the safehouse.
- **Dying at the wheel:** the vehicle coasts to a stop.
- **Motorbike wall-run or flip:** not possible; leaping from it is.

## 7. The town of Loco Sol

About 600 x 600 m: 25 blocks of town inside a highway loop, and countryside beyond it. Hand-laid from a data file, not randomly generated, so missions and wall-run routes are dependable.

| Area | Contents |
|---|---|
| Plaza and market | Shops, stalls, crowds, the church tower |
| Cantina row | The family cantina (enterable), bars, balconies, connected rooftops |
| Warehouse yard | Warehouse (enterable), containers, cranes, explosives |
| Hillside homes | Stepped alleys, stairs, the safehouse (enterable) |
| Highway and outer blocks | Fast road loop, gas station, clinic, sheriff's office with a cell, bank, jeweller's, market hall, park, homes |
| West: farmland | Fields, orchard, windmill, a barn to drive through |
| North: pine hills | Forest, hills to climb, a village and a lookout |
| East: red canyon | Mining camp, a three-step quarry, cliffs to wall-run between |
| South: coast | Beach huts, airfield, and a shallow lake with a pier and an island. Wading and driving through it is slow |

There are no stunt ramps (removed on request).

- **Enterable buildings** share the same space as the outside world. No loading screens.
- **Edge of the world:** canyon walls and a dust storm. Entering the storm shows a warning, then turns the player around. Police and mission targets never path into it.
- **Day and night:** a 24-minute day. Lamps and windows use emissive materials; only a few real lights exist at once. Missions can fix the time; it returns smoothly afterwards.
- **Look:** sun-bleached and dusty, after Total Overdose: pale gold sky, haze that brightens towards the sun and swallows the distance, hazy hills on the horizon, faded colours with brown shadows, glow, darker edges, dry grainy ground and teal water. Art stays made in code.
- **Short cutscenes:** about 3 s when the police first arrive in a chase (the world stands still, so nothing is lost or cleared) and when the player walks into a shop, the market, the bank or the jeweller's (the town carries on; the player can't be hurt). None while wanted, and none again within 20 s of leaving. Reaching a marker only shows a message. Skippable, and can be turned off in settings.
- **Minimap:** player, objectives, shops, police, search area, and a road route to the chosen marker. A full map opens from pause, and a marker can be placed on it. When no road reaches the marker, the route ends at the nearest road.
- **Collectibles:** 30 hidden "sun coins", mostly reached by stunts. Each pays $100, and every 10 gives an outfit. They are saved immediately and never respawn.
- **Car radio:** 3 synthesized stations plus "off". Combat music takes over on foot and builds with the combo.

## 8. The law

| Stars | Response |
|---|---|
| 1 | Foot police try to arrest |
| 2 | Patrol cars join; police shoot |
| 3 | Ramming and roadblocks |
| 4 | Armoured squad in heavy vehicles |
| 5 | Helicopter with a spotlight and gunner |

**What raises it** (only if witnessed by police, or by a civilian who escapes for 5 s without being stopped): theft or assault, 1 star. Killing a civilian, at least 2 stars. Killing police, at least 3, plus 1 for every 3 more. Large explosions, at least 2. Killing gang members raises it only if police see it.

**Escaping.** Breaking line of sight starts a search around the last known position, with a radius of 60 m at 1 star up to 160 m at 5. Staying unseen for 10 s at 1 star, up to 40 s at 5, clears all stars at once. Leaving the search area halves the remaining time. Changing outfit does not clear stars, and there is no respray shop.

**Arrest.** At any level, when an officer stays within 1.5 m of a player who is not moving for 2 s. From 2 stars police shoot, but standing still for 2 s without shooting counts as giving up: they hold fire and come over. Mashing the action button breaks free. Going down while wanted also counts as being caught. Either can be rewound.

**Jail.** The caught player loses cash, loot and bombs, and waits in the sheriff's cell: 10, 15, 30, 45 or 60 s for 1 to 5 stars. They can move about, but not shoot, rewind or leave. Pausing stops the clock. Then they walk out of the front door with no stars.

**Robberies.** Nobody has to see these; the alarm goes off.

| | Jeweller's | Bank |
|---|---|---|
| How | Smash six cases, by hand or with a shot | Plant a bomb ($150, gun shop, 2 at most) on the vault. It goes off after 5 s |
| Wanted level | 3 stars at the first case | 4 stars when the vault blows |
| Loot, sold at the market | $520 | $1,650 |
| Open again after | 3 minutes | 5 minutes |

The cooldown starts with the alarm, and nothing restocks while the player is within 30 m. The market doesn't buy from wanted players.

**Helicopter.** Can be shot down, best with the rifle **[A]**; a replacement comes after 60 s. It crashes away from the player and mission characters. It cannot see indoors or under roofs.

### Edge cases

- **Shops and the safehouse** are closed at 1 star or more, so they cannot be used as instant hiding places. The player can still be indoors.
- **Player on an unreachable roof:** police surround the building, fire from ground positions and climb where ladders exist.
- **Player indoors:** officers enter by every door and the helicopter waits.
- **Roadblocks** appear only on roads out of view and at least 80 m ahead. They always leave a gap or a breakable barrier.
- **Starting a story mission** is not allowed while wanted. Mission scripts may set, cap or suspend the wanted level, and restore normal rules afterwards.
- **Gangs and police** fight each other when they meet.

## 9. Death, rewind and loss

### Rewind

- Rewinds the last 5 s of play for everything nearby: player, enemies, civilians, vehicles, projectiles, health, ammo, cash, combo, wanted level, pickups and mission counters. It visibly plays backwards; releasing the button stops early.
- Can be used at any time in play, or within 3 s after dying or being arrested.
- Start with 1 token; hold 3 at most, or 4 with the upgrade. One token per rewind.
- The player gets 1.5 s of invulnerability afterwards, so a rewind cannot lead straight into the same bullet.
- Each rewind uses up the history it covers. A second one in a row can only go back to what remains.
- Tokens never come back: the count afterwards is the lower of the present and recorded count, minus 1, and never below 0. A token earned inside the rewound period is therefore undone.
- **History is cleared** by story cutscenes, checkpoints, purchases, stashing, mission start or end, and loading. Rewind is unavailable until new history exists.
- Collectibles taken in the rewound period return to the world, and the save is corrected at once.

### When you die or are arrested without rewinding

| | Result |
|---|---|
| Lost | All carried cash; all carried bought guns and their ammo; dynamite; the combo |
| Kept | Pistols, upgrades, outfits, collectibles, mission progress, everything in the stash |
| Free roam | Not wanted: wake at the clinic. Wanted, or arrested: a spell in the sheriff's cell. Full health, no stars |
| Story mission | **The same loss applies on every failed attempt**, then retry from the last checkpoint |

Because mission deaths always cost the player's gear:

- Every checkpoint supplies free loaner weapons and ammo good enough to finish from there on any difficulty.
- Loaners disappear when the mission ends. They cannot be stashed or sold, and losing them costs nothing.
- Before a mission starts, a notice shows what is being carried and offers a marker to the safehouse.
- A failure other than death (target escaped, vehicle destroyed) restarts from the checkpoint without loss. **[A]**
- Mission rewards are paid on completion, never at checkpoints, so they cannot be lost or farmed.
- Quitting a mission returns the player to where it began, without undoing losses.

### Safehouse stash

- Deposit and withdraw cash, guns and ammo, with a "stash everything" button.
- One of each gun can be stashed, plus ammo up to twice the carry limit. Extra guns become ammo.
- Cash in the stash cannot be spent in shops; it must be withdrawn. That risk is the point.

**No escaping the loss.** It is saved the moment rewind is declined or its 3 s expires. Closing the game during the prompt counts as declining.

## 10. Shops

| Shop | Sells |
|---|---|
| Gun shop | Guns, ammo |
| Gym | Permanent upgrades |
| Cantina and food stalls | Healing: snack $20 for 25 health, meal $60 for full |
| Tailor | Outfits and hats, $100-$800, cosmetic only |

**Upgrades:** health +25 (3 levels, $500 / $1,200 / $2,500), slow-mo +1 s (3 levels, same prices), melee damage +25% (2 levels, $600 / $1,500), a fourth rewind slot ($3,000).

- **Built early, on request:** the gun shop (shotgun shells), the food shop and the tailor can be entered and bought from. Exploring starts with $100 until missions pay. Saving, other guns and the gym remain in stage 6.
- Shopping pauses the world. Every purchase saves.
- The game blocks buying what is owned, full or unaffordable, and says why. Buying ammo needs the gun, whether carried or stashed.
- Buying a gun that is already stashed is allowed after a warning.
- Income target: a first gun within 15 minutes, and all upgrades in 4-6 hours. Mission rewards are $500, $1,000, $2,000 and $5,000.

## 11. Story and activities

**Premise.** Marisol or Mateo Vega (the player's choice; same story, moves and statistics, with a different model and voice pitch) comes home to find the family cantina seized by the Coppertails gang, with the sheriff paid to look away. **[A: names]**

The tone is affectionate, knowing B-movie. Comedy comes from the action and the villains' vanity, not from national or ethnic stereotypes.

| Mission | Content | Checkpoints |
|---|---|---|
| 1. Homecoming | Tutorial: movement, dive, wall-flip and pistols across cantina row's rooftops | 3 |
| 2. Hot Pursuit | Steal a car, chase a gang accountant, and finish it with a car leap | 3 |
| 3. Last Call | Retake the cantina: a three-wave shootout, dynamite, dual targets | 3 |
| 4. High Noon | Warehouse assault, then the boss, Don Cascabel: on foot, by truck, then on the rooftop | 4 |

| Challenge | Goal |
|---|---|
| Rooftop Rush | Checkpoint race on foot using wall-runs and dives |
| Shooting Gallery | Highest combo in 90 seconds against waves |
| Wrecking Run | Pickup truck destruction against the clock |

Challenges award bronze, silver and gold, with a payout the first time each is reached and $50 on repeats. Best scores stay on the device. Dying in a challenge costs nothing. **[A]**

**Scenes** run in the engine, last under 45 s, and can be skipped with a hold. Dialogue is subtitles with synthesized mumble voices. All text lives in one file so it can be translated later. Skipping must leave the game in exactly the same state as watching.

**After mission 4** the town stays open, and missions can be replayed for 25% of their reward.

**Mission edge cases.** Targets killed early, out of sequence or by accident must either advance the mission or fail it with a reason; it can never stall. Leaving the mission area gives a 15 s warning. Mission characters who get stuck for 10 s are moved when out of view.

### Difficulty

Can be changed at any time, and applies from the next hit. Challenge records are kept per difficulty.

| | Easy | Normal | Hard |
|---|---|---|---|
| Damage taken | 60% | 100% | 150% |
| Enemy accuracy | 70% | 100% | 125% |
| Enemies firing at once | 3 | 4 | 6 |
| Rewind tokens after a respawn | 2 | 1 | 0 |
| Aim assist | Strong | Medium | Light (touch keeps soft lock) |

Respawning never lowers the token count.

## 12. Controls and interface

### Desktop (all rebindable)

| Key | Action |
|---|---|
| W A S D / Shift | Move / sprint |
| Mouse, left, right | Look, fire, focus aim |
| Space | Jump, wall-run, wall-flip; handbrake in vehicles |
| C | Slow-mo dive |
| Q | Roll |
| V | Melee and takedown |
| E | Use, enter, exit, leap |
| R / T | Reload / rewind (hold) |
| 1-6 or wheel | Weapons |
| G | Quick-throw dynamite |
| M / Esc | Map / pause |

Ctrl is never used, because Ctrl+W closes the tab. Keys are read by position, so non-QWERTY keyboards work.

### Touch

- **Left thumb:** floating stick; push to the edge to sprint.
- **Right thumb:** drag to look. Buttons for fire, jump, dive, roll and one **context** button (melee, takedown, enter, exit, use).
- **Smaller buttons:** weapon, rewind, pause. Dragging from the fire button also moves the camera.
- **Driving:** steering on the left; accelerate, brake, handbrake, fire and leap on the right.
- Targets are at least 48 px and respect notches. Size, opacity, position and left-handed mirroring can be changed.
- On a device with both mouse and touch, the interface follows the last input used.

### On screen

Health, slow-mo, rewind tokens, weapon and ammo, combo, cash, stars, minimap and objective. Nothing covers the middle third.

### Accessibility **[A]**

Subtitles on by default with a size setting; reduced camera shake and flashing; colour-blind-safe markers that also differ by shape; hold or toggle for sprint and aim; separate music, effects and voice volumes. Sound cues always have a visual equivalent. The system's reduced-motion setting is respected at first start.

## 13. Performance

| | Desktop | Mid-range phone | Budget Android (3-4 GB) |
|---|---|---|---|
| Target | 60 fps | 30 fps | 30 fps, allowed to slide to 20 |
| Civilians near player | 40 | 20 | 12 |
| Traffic / parked vehicles | 14 / 20 | 8 / 10 | 5 / 6 |
| Police and enemies active | 20 | 14 | 10 |
| View distance | 400 m | 220 m | 120 m, with haze |
| Glow and film pass | Yes | Yes | No; same colour grade and haze |
| Shadows | Full | Player and vehicles | Simple blobs |
| Draw calls | 300 | 150 | 90 |
| Triangles in view | 500k | 200k | 100k |
| Page memory | 800 MB | 450 MB | 300 MB |

These are the starting budgets for each device class. A short benchmark at first start picks the class, and the player can override it. The rules for handling, damage, wanted levels and missions are the same on all of them.

**When a device falls behind, in this order:**

1. Lower the render resolution, from 100% down to 60%.
2. Let the frame rate slide from 30 to 20.
3. Below 20 fps for 2 s: remove shadows, then thin out civilians, then traffic, then view distance.
4. Restore one step at a time after 10 s of headroom, so quality does not flicker.

Never trimmed: mission characters, enemies or police already engaged, anything in view that would visibly vanish, or handling.

**Sustained play:** targets must hold after 15 minutes on a phone, when it is warm, not only in the first minute.

**Download:** at most 3 MB compressed. Measured while writing this spec, Three.js 0.188 is about 0.43 MB and Rapier 0.21 about 1.66 MB. Playable within 10 s of opening on a 10 Mbps connection on a mid-range phone.

## 14. Technical design

### Stack

- **Three.js** (MIT) for WebGL 2 rendering, **Rapier 3D compat** (Apache-2.0) for physics. Exact versions and licence files go in `loco-sol/vendor/`.
- Rapier is WebAssembly packed inside a JavaScript file, so it needs no build step or special hosting. Name it `.js`, not `.mjs`, so that hosting treats it as ordinary JavaScript.
- An import map in `index.html` maps library names to vendor files. Nothing loads from outside the site, and nothing is sent anywhere.

### Layout

```
loco-sol/
  index.html  styles.css  manifest.webmanifest  sw.js  README.md  icons/
  vendor/     three, rapier, licences
  src/
    main.js   game loop, states, startup
    core/     input, time, events, seeded random, object pools, quality scaler
    physics/  world, character movement, collision groups
    vehicles/ handling, damage, models, traffic
    player/   moves, camera, aiming, combo
    ai/       enemies, civilians, traffic, police, helicopter, navigation
    world/    town data, mesh builders, day cycle, streaming
    missions/ runner, mission and challenge scripts
    economy/  shops, stash, upgrades
    rewind/   recorder, playback
    save/     slots, versions, import and export
    audio/    effects, voices, music
    ui/       HUD, touch controls, menus, map
    data/     tuning.js (every number), strings.js (every line of text)
tests/loco-sol/   automated checks, never loaded by the game
```

It follows the pattern of the repo's other apps, and is published at `https://vinuphilipos-boop.github.io/Project/loco-sol/` once merged to the published branch. Add a link to the root `README.md`.

### Game loop

- Physics runs in fixed 1/60 s steps with interpolated rendering, so play is identical at 20, 60 or 120 Hz.
- At most 4 steps per frame. Beyond that the game slows slightly instead of spiralling into a freeze.
- Slow-mo scales time going into the loop; it does not change the step size.
- **Checkpoint at stage 2:** if physics takes over 8 ms per frame on the budget phone, move every device to 1/30 s steps. Do not give phones different handling.

### World and characters

- Static town geometry is merged by block and material; props, windows and crowds are instanced.
- Characters are one smooth jointed body each (face, hair, hands, clothes, shoes), shaped and animated in code by blending poses, and all drawn together. Outfits, hats and guns are parts of the same body that are switched on or off.
- Vehicles are built in code: wheel arches, bumpers, lights, glass, seats and steel wheels. Each has its own dust and rust, and damage bends the loose panels.
- The supplied characters are slimmed to about 3,000 triangles (850 further off), given the game's joints, and drawn together in one call. The player is the man in the grey waistcoat, and the tailor's outfits recolour his clothes. Civilians, gang, police and armoured police never share a face with each other or with him. If the files don't load, the built-in bodies are used.
- Scenery is built in code too: leafy trees, rough rock, shutters, shop signs, posters, billboards and wires. Solid shapes stay plain boxes, so stunt routes don't depend on looks. Scrub and grass are only drawn nearby (`T.quality`: `brush`). Signs glow at night.
- People and vehicles use a simpler version past a set distance, which is shorter on phones (`T.quality`: `people`, `cars`). Ragdolls are limited to 4 at once on phones; further victims use a canned fall.
- Full physics and AI run within about 80 m of the player. Beyond that, people and traffic move along paths without physics, or are recycled.
- Navigation uses a hand-authored graph of streets, stairs, ladders and rooftops. AI decisions are spread across frames.

### Rewind recording

- Record changing state 20 times a second for 5 s in a fixed-size buffer: about 100 frames, for up to 80 entities, under 2 MB.
- Play back by moving bodies along the recorded path, then restoring velocities and game state at the stopping point.
- **Do not use the physics engine's own world snapshots for this.** They hold the whole world (about 400 KB each in a test with 1,500 fixed blocks), and restoring one makes a new world, breaking every reference to existing bodies.
- Entities that died or despawned stay recoverable until they leave the buffer.
- Rewind restores recorded state; it does not re-simulate. What happens next may differ.

### Saves

- `localStorage`, keys starting `loco-sol-`, 3 slots plus settings. Each slot keeps its previous good copy.
- Autosave after missions, purchases, stashing, collectibles, losses, and every 60 s in free roam when not wanted or in combat. Never mid-mission or mid-rewind.
- Loading starts at the safehouse with no stars. A mission in progress restarts from its beginning. **[A]** Closing the tab is not punished, since phones close tabs on their own.
- Saves carry a version number, with step-by-step upgrades. A save from a newer version is refused, not overwritten.
- Import checks size, structure and ranges, shows a summary, and asks before replacing a slot.

### Offline and updates

- The service worker must cache all files for a version together, then serve from that cache. The repo's other apps fetch from the network first, which could mix old and new files in a game made of many modules.
- Cache names start `loco-sol-`, and the worker deletes only its own. An update applies at the next start, never during play. Bump the version on every release.

## 15. Platform edge cases and tests

| Situation | Behaviour |
|---|---|
| Tab hidden, call, screen locked, window loses focus | Pause at once, silence audio, release all held inputs, drop the elapsed time |
| Pointer lock lost or refused | Pause, with "click to resume". Browsers briefly refuse to relock after Esc, so retry on the next click |
| Phone turned to portrait | Pause and ask the player to rotate |
| Sound before first tap | Start audio from the title screen's first tap or key |
| Fullscreen not available (iPhone browser) | Play in the page and suggest adding it to the home screen |
| No WebGL 2 or WebAssembly | Plain message saying what is missing |
| Graphics context lost | Pause, rebuild, resume; if that fails, save and offer a reload |
| Startup file fails to load | Error with a retry button, never an endless spinner |
| Storage full, blocked or private mode | Play on, warn clearly that progress will not be kept, offer export |
| Browser clears storage (iPhones do this to sites left unused) | Ask for persistent storage; recommend installing and exporting |
| Damaged save | Use the previous good copy; if that fails too, offer export of the raw data and a fresh slot |
| Game open in two tabs | The second warns and will not save |
| Page scroll, pinch, long-press menus | Disabled over the game |
| Body falls out of the world or gets invalid numbers | Returned to the last safe spot, or recycled if it isn't the player |

### Automated checks

Scripted browser tests (Playwright) with a fixed random seed and a debug interface that exists only on `localhost`:

- **Saves:** round trip, upgrade from older versions, damaged and hostile imports, full storage.
- **Rewind:** state matches the recording; tokens, collectibles and cash cannot be duplicated; rewinding from death and arrest.
- **Loss and stash:** the right things are lost and kept, in free roam, in missions, and when closing during the prompt. Loaners cannot be stashed.
- **Wanted level:** each star's response, escape, arrest, shop lockout.
- **Missions:** each completes, fails and retries from every checkpoint with only loaner gear; skipped and watched scenes end in the same state.
- **Platform:** pause on focus loss, offline start after first load, no console errors.
- **Soak:** 15 minutes of random input with no errors, escaped bodies or steadily growing memory.

These cannot judge feel or real phone performance. Those need a person holding the devices.

## 16. Build stages

Each stage is playable and ends with a check before the next begins.

| Stage | Delivers | Passes when |
|---|---|---|
| 1. Feel | Test arena; all moves; slow-mo; pistols and shotgun; thugs; combo; desktop and touch controls | Diving and shooting is fun in a grey box, on a phone too |
| 2. Driving and performance | Three vehicles, car leap, drive-by, quality scaler, stress scene | Section 13 holds on a real budget Android with placeholder crowds |
| 3. Rewind | Recorder, playback, tokens | Rewind tests pass, including vehicles |
| 4. Town | Full map, rooftops, interiors, civilians, traffic, minimap, day cycle | The town can be crossed by street and by rooftop, within budget |
| 5. Law | 5 stars, search and escape, arrest, helicopter | A 5-star chase stays at 20 fps or better on the budget phone |
| 6. Economy and saves | Cash, loss, stash, shops, remaining weapons, slots | Loss, stash and save tests pass |
| 7. Content | 4 missions, 3 challenges, scenes, boss, collectibles, outfits | Completable start to finish on desktop and phone |
| 8. Polish | Music, radio, accessibility, balance, install and offline | Everything in section 2 |

Rewind comes early because every later system has to support it. Adding it afterwards would mean reworking them all.

## 17. Main risks

| Risk | Response |
|---|---|
| Physics, a 5-star chase and budget phones together | Prove it at stage 2, before content exists. If it fails, decide then between a higher minimum phone and a smaller top-level chase |
| Losing everything on every mission death feels too harsh | The loss is one setting in `tuning.js`. Review at stage 7; the fallback is to restore gear at the checkpoint |
| Code-made characters look stiff | Exaggerate poses and effects; judge at stage 1. The fallback is public-domain rigged characters |
| Auto-aim makes phones trivial or dull | Reward comes from stunts and combos, not accuracy; tune the lock at stage 1 |
| Killable civilians clash with the cartoon tone | No blood, no reward, heavy police response; review once the town is populated |

## 18. Still open

1. Which real phones will be used for testing? At least one 3-4 GB Android and one iPhone are needed for the performance sign-off.
2. Final character, gang and mission names.
3. The **[A]** assumptions: health regeneration, mantling and sprint, a helicopter that can be shot down, no loss for non-death failures or challenges, no child characters, loading at the safehouse, and the accessibility list.
