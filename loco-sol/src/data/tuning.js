// Every gameplay number lives here. Distances in metres, times in seconds.
// "real" means wall-clock time; everything else runs on game time, which slow-mo slows down.
export const T = {
  step: 1 / 60,
  maxSteps: 4,
  gravity: 20,

  player: {
    radius: 0.35, height: 1.7, lowHeight: 0.9,
    run: 5.6, sprint: 8.2, focusSpeed: 2.8, lowSpeed: 2,
    accel: 55, airAccel: 14, jump: 7.6, coyote: 0.1, buffer: 0.2,
    health: 100, regenTo: 30, regenDelay: 6, regenRate: 10,
    fallSafe: 5, fallLethal: 18,
  },
  roll: { speed: 9.5, time: 0.45, invuln: 0.3, cooldown: 0.5 },
  dive: { speed: 9.5, up: 4.3, gravity: 13, prone: 0.3, stumble: 0.55 },
  wall: { speed: 8.4, time: 1.5, upSpeed: 6.6, upMax: 4, gravity: 3.5, minSize: 2, minSpeed: 4, reach: 0.5,
    flipOut: 6, flipUp: 7.2, flipGravity: 14 },
  mantle: { max: 2.2, airMax: 1.7, min: 0.45, time: 0.4 },
  slowmo: { scale: 0.3, meter: 5, refill: 40, maxReal: 2.5, fireBoost: 2.2, killRefill: 0.5, killRefillMax: 1.5 },
  melee: { range: 1.9, arc: 0.25, damage: [12, 12, 18], gap: 0.3, window: 0.75, stun: 2.6 },
  takedown: { range: 2, time: 0.9, hitAt: 0.5, immune: 1.2, lowHealth: 0.3 },

  weapons: {
    fists: {},
    pistols: { damage: 20, gap: 0.15, mag: 24, reload: 1.1, range: 90, spread: 0.008, pellets: 1, knock: 6 },
    shotgun: { damage: 12, gap: 0.75, mag: 6, reload: 1.6, range: 28, spread: 0.055, pellets: 8, knock: 11, start: 18, carry: 40 },
  },
  aim: {
    touchCone: 0.5, slowmoCone: 0.62, range: 45, keepLock: 0.4,
    slowAngle: 0.05, pull: 2.2, // camera drift towards the lock while firing on touch
  },

  combo: {
    window: 4, maxMult: 10, pointsPerCash: 10, repeat: [1, 0.7, 0.4, 0.2], doubleWindow: 0.45,
    points: { kill: 25, dive: 100, wall: 150, double: 200, takedown: 150, leap: 250, blast: 100, ram: 25, heli: 300 },
  },

  // length: seconds of play kept. least: the least worth going back. shortest: a quick tap still goes this far.
  rewind: { length: 5, every: 1 / 20, speed: 2.8, least: 0.5, shortest: 1, offer: 3, grace: 1.5, start: 1, max: 3, earn: 2500 },

  thug: {
    health: 60, speed: 4.1, radius: 0.4, height: 1.7, lowHeight: 0.95, damage: 9,
    windup: 0.55, firstWindup: 0.85, shotGap: 0.3, burst: [2, 3], rest: [1.1, 2.3],
    sight: 32, near: 5, far: 13, accuracy: 0.62, giveUp: 8,
  },
  officer: {
    health: 60, speed: 4.6, radius: 0.4, height: 1.7, lowHeight: 0.95, damage: 7,
    windup: 0.6, firstWindup: 0.9, shotGap: 0.32, burst: [2, 3], rest: [1.3, 2.5], sight: 38, near: 5, far: 14, accuracy: 0.55, giveUp: 8,
  },
  squad: { // armoured, from four stars
    health: 120, speed: 4.2, radius: 0.4, height: 1.7, lowHeight: 0.95, damage: 9,
    windup: 0.55, firstWindup: 0.8, shotGap: 0.22, burst: [3, 5], rest: [1.2, 2.2], sight: 42, near: 5, far: 16, accuracy: 0.6, giveUp: 7,
  },
  law: {
    // one line per star, from none to five: officers on foot, cars, and what else comes
    levels: [{ foot: 2, cars: 0 }, { foot: 3, cars: 0 }, { foot: 4, cars: 1 }, { foot: 4, cars: 2, block: true }, { foot: 4, cars: 2, block: true, squad: true }, { foot: 5, cars: 2, block: true, squad: true, heli: true }],
    jail: [10, 15, 30, 45, 60], // seconds in the cell, by stars
    radius: [60, 85, 110, 135, 160], time: [10, 17, 25, 32, 40], // the search, by stars
    // range: how close a bystander must be to notice
    crimes: { theft: { stars: 1, range: 12 }, carjack: { stars: 1, range: 28 }, assault: { stars: 1, range: 24 }, civilian: { stars: 2, range: 28 }, blast: { stars: 2, range: 40 }, cop: { stars: 3, range: 32 }, gang: { stars: 1, range: 0, policeOnly: true } },
    more: 3, // officers down for each star after the third
    witness: { time: 5, most: 3 },
    sight: 48, calmSight: 32, arc: 1.75, hear: 45, brawl: 24, walk: 1.5, run: 5.4, every: 2.5, board: 22,
    arrest: { reach: 1.5, grab: 0.6, time: 2, mash: 5, stun: 1.8, free: 3, give: 2, near: 14 },
    block: { near: 80, far: 150, wait: 22, gap: 3.8 },
    carGun: { damage: 6, accuracy: 0.5, windup: 0.6, shotGap: 0.25, burst: [2, 4], rest: [1.6, 3] },
    heli: { health: 300, height: 25, circle: 17, speed: 30, light: 9, back: 60, gun: { damage: 6, accuracy: 0.5, windup: 0.8, shotGap: 0.14, burst: [4, 7], rest: [2, 3.4] } },
  },
  heists: {
    stars: { jewels: 3, bank: 4 }, rest: { jewels: 180, bank: 300 }, // wanted level, and seconds until it can be robbed again
    reach: 1.5, pick: 1.6, fuse: 5, bell: 15,
    loot: { ring: 60, watch: 80, necklace: 120, cash: 200, gold: 350 }, // what the market pays
    cases: ["necklace", "ring", "watch", "necklace", "watch", "ring"], piles: ["gold", "cash", "cash", "gold", "cash", "gold"],
  },
  water: { slow: 0.5, drag: 1.1 }, // wading, and driving through the lake
  shops: {
    bomb: { price: 150, carry: 2 },
    start: 100, // cash in hand when exploring, until missions pay
    reach: 1.9,
    shells: [{ key: "shells", n: 6, price: 30 }, { key: "box", n: 18, price: 80 }],
    food: [{ key: "snack", heal: 25, price: 20 }, { key: "meal", heal: 100, price: 60 }],
    outfits: { // looks only
      red: { price: 0, look: null },
      denim: { price: 100, look: { long: true, open: true, shirt: "#3f6a92", trim: "#e9dfc8", trousers: "#2b3140" } },
      ranch: { price: 200, look: { long: true, open: true, shirt: "#e0b04a", trim: "#7a3b1f", trousers: "#5b4130", hat: "#d8c08a" } },
      suit: { price: 400, look: { long: true, open: true, shirt: "#22242c", trim: "#f0e6d2", trousers: "#22242c", boots: "#0f0f12" } },
      star: { price: 800, look: { long: true, open: true, shirt: "#2fa396", trim: "#ffc247", trousers: "#f0e6d2", hat: "#f0e6d2", boots: "#c8331f" } },
    },
  },
  scenes: { police: [1.7, 1.3], shop: [1.2, 1.6], rob: 1.4, again: 20, delay: 0.8, hold: 0.5, carRange: 60, footRange: 40, carWait: 7 }, // seconds and metres
  bodies: { life: 30 },
  day: { length: 1440, start: 10, waves: 16, perf: 19.9 }, // a day lasts 1440 s; the rest are hours on the clock
  barrel: { back: 120 }, // seconds until a used one is replaced, out of sight
  storm: { turn: 293, out: 278 }, // how far out the dust turns you round, and where it puts you
  drops: { life: 60, magnet: 1.6, cash: [5, 15], shells: 4 },
  waves: { first: 3, add: 1, max: 8, rest: 3, heal: 40, minSpawn: 14 }, // arena only

  // Sizes: w, h, l is the solid hull. x, f, r: where the wheels sit. accel and brake in m/s², top in m/s.
  vehicles: {
    sedan: { w: 1.8, h: 0.55, l: 4.3, x: 0.8, f: -1.35, r: 1.35, mass: 1200, wheel: 0.36, tyre: 0.24, accel: 11, brake: 20, top: 33, steer: 0.62, grip: 2.6, slide: 0.35, corner: 17, seat: [-0.38, 0.06, 0.1], armour: 1, cam: 6.4 },
    pickup: { w: 2, h: 0.65, l: 5, x: 0.88, f: -1.6, r: 1.55, mass: 2300, wheel: 0.44, tyre: 0.3, accel: 8.5, brake: 17, top: 27, steer: 0.55, grip: 2.3, slide: 0.32, corner: 13, seat: [-0.42, 0.28, -0.25], armour: 1.6, cam: 7.2 },
    cruiser: { w: 1.8, h: 0.55, l: 4.3, x: 0.8, f: -1.35, r: 1.35, mass: 1400, wheel: 0.36, tyre: 0.24, accel: 12, brake: 21, top: 35, steer: 0.62, grip: 2.7, slide: 0.35, corner: 18, seat: [-0.38, 0.06, 0.1], armour: 1.3, cam: 6.4 },
    van: { w: 2.3, h: 0.75, l: 5.8, x: 0.98, f: -1.9, r: 1.8, mass: 3800, wheel: 0.46, tyre: 0.34, accel: 9.5, brake: 17, top: 29, steer: 0.55, grip: 2.4, slide: 0.32, corner: 13, seat: [-0.5, 0.4, -1.9], armour: 3, cam: 8.2, cab: 1.4 },
    bike: { w: 0.5, h: 0.5, l: 2, x: 0.14, f: -0.72, r: 0.72, mass: 280, wheel: 0.34, tyre: 0.14, accel: 15, brake: 20, top: 42, steer: 0.6, grip: 2.8, slide: 0.55, corner: 19, seat: [0, 0.38, 0.25], armour: 0.6, cam: 5.2, bike: true },
  },
  driving: {
    reach: 1.7, enterTime: 0.4, enterSpeed: 7, leapSpeed: 30 / 3.6, leapSide: 5, leapUp: 5.4, leapRoof: 7.5, rollOn: 1.6, credit: 6,
    stuck: 3, smoke: 50, burn: 5, wreckLife: 25, arc: 2, range: 38,
    crash: 4, crashDamage: 3.2, hurtAt: 12, hurt: 2.5, throwAt: 9, // speed lost in one blow, m/s
    ram: 5, ramDamage: 7, bullet: 0.35,
  },
  blast: { radius: 6.5, damage: 130, self: 0.5, push: 9 },
  traffic: { speed: 11, highway: 18, panicSpeed: 18, panic: 7, near: 70, far: 85, hearing: 45, stock: 165, drop: 200 },
  crowd: { walk: 1.35, flee: 5.6, fleeTime: 5, dazed: 2.5, hearing: 26, near: 85 },

  // Starting budgets per device class. The scaler trims from here; handling and rules never change.
  // The dusty, sun-bleached picture. Colours for each hour are in world/day.js.
  look: {
    exposure: 1.12, saturation: [0.84, 0.95], contrast: 0.36, // saturation: by day, by night
    shadows: [1.02, 0.94, 0.92], highlights: [1.03, 0.965, 0.79], // tints
    haze: 2.1, hills: [0.18, 0.28], // haze: how fast distance fades; hills: height of the near and far ones
    bloom: { from: 0.75, full: 1.6, soft: 0.06, spread: 0.8, power: 0.2 }, vignette: 0.42, grain: 0.014,
    water: { deep: [0.011, 0.04, 0.056], shallow: [0.03, 0.095, 0.115], net: [0.026, 0.064, 0.074] },
  },

  quality: {
    desktop: { fps: 60, civilians: 40, traffic: 14, parked: 20, active: 20, view: 400, shadow: 2, post: true, pixels: 2, bodies: 12, lights: 4, people: 20, cars: 32, brush: 150, draws: 300, tris: 500000, floor: 54 },
    mid: { fps: 30, civilians: 20, traffic: 8, parked: 10, active: 14, view: 220, shadow: 1, post: true, pixels: 1.5, bodies: 6, lights: 2, people: 11, cars: 18, brush: 70, draws: 150, tris: 200000, floor: 28 },
    budget: { fps: 30, civilians: 12, traffic: 5, parked: 6, active: 10, view: 120, shadow: 0, post: false, pixels: 1.25, bodies: 6, lights: 0, people: 6, cars: 8, brush: 35, draws: 90, tris: 100000, floor: 20 },
  },

  difficulty: {
    easy: { damage: 0.6, accuracy: 0.7, firing: 3, assist: 1 },
    normal: { damage: 1, accuracy: 1, firing: 4, assist: 0.6 },
    hard: { damage: 1.5, accuracy: 1.25, firing: 6, assist: 0.3 },
  },
  camera: { dist: 3.7, side: 0.6, up: 1.55, fov: 68, focusFov: 48, focusDist: 2.2, slowFov: 76 },
};
