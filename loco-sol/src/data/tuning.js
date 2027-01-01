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
    points: { kill: 25, dive: 100, wall: 150, double: 200, takedown: 150 },
  },

  thug: {
    health: 60, speed: 4.1, radius: 0.4, height: 1.7, lowHeight: 0.95, damage: 9,
    windup: 0.55, firstWindup: 0.85, shotGap: 0.3, burst: [2, 3], rest: [1.1, 2.3],
    sight: 32, near: 5, far: 13, accuracy: 0.62, giveUp: 8,
  },
  bodies: { life: 30, desktop: 12, phone: 6 },
  drops: { life: 60, magnet: 1.6, cash: [5, 15], shells: 4 },
  waves: { first: 3, add: 1, max: 8, rest: 3, heal: 40, minSpawn: 14 }, // arena only

  difficulty: {
    easy: { damage: 0.6, accuracy: 0.7, firing: 3, assist: 1 },
    normal: { damage: 1, accuracy: 1, firing: 4, assist: 0.6 },
    hard: { damage: 1.5, accuracy: 1.25, firing: 6, assist: 0.3 },
  },
  camera: { dist: 3.7, side: 0.6, up: 1.55, fov: 68, focusFov: 48, focusDist: 2.2, slowFov: 76 },
};
