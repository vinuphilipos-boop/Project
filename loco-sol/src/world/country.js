// Everything outside the highway: farmland to the west, pine hills to the north, the red canyon to the east, the lake, beach and airfield to the south.

/** A shallow lake. You can wade and drive through it, slowly. */
export const LAKE = { x: -140, z: 224, rx: 110, rz: 54, depth: 0.42 };
const shore = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); // 1 at the water's edge
/** How deep the water is at a point; 0 on land. */
export const wet = (x, z) => { const e = shore(x, z); return e >= 1 ? 0 : Math.min(1, (1 - e) / 0.2) * LAKE.depth; };

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const SAND = [214, 178, 146], BEACH = [230, 204, 174], BED = [170, 150, 104];
const LANDS = [[[184, 158, 112], (x) => -x], [[136, 138, 96], (x, z) => -z], [[200, 126, 92], (x) => x], [[222, 188, 156], (x, z) => z]]; // west, north, east, south
/** Colour of the ground, 0 to 255 each for red, green and blue. Neighbouring lands fade into each other. */
export function landAt(x, z) {
  let sum = 0, c = [0, 0, 0];
  for (const [color, out] of LANDS) { const w = Math.max(0, out(x, z) - 152); sum += w; c = c.map((v, i) => v + color[i] * w); }
  let land = sum ? mix(SAND, c.map((v) => v / sum), Math.min(1, sum / 22)) : SAND;
  const e = shore(x, z); if (e < 1.5) land = mix(land, BEACH, Math.min(1, (1.5 - e) / 0.3)); if (e < 1) land = mix(land, BED, Math.min(1, (1 - e) / 0.15));
  const k = 1 + 0.035 * Math.sin(x * 0.11 + z * 0.05) + 0.03 * Math.sin(z * 0.13 - x * 0.07);
  return land.map((v) => Math.min(255, v * k));
}

export function country({ C, B, FLATS, add, house, look, room, lamp, stairs, rock, cactus, crate, barrel, COVER }) {
  const flat = (x, z, w, d, color) => FLATS.push({ x, z, w, d, color });
  const pine = (x, z, h = 7) => { add(x, z, 0.5, 0.5, h * 0.45, C.dark, { plain: true }); [[3.2, 0.24, 0.3], [2.4, 0.46, 0.28], [1.4, 0.68, 0.32]].forEach(([w, y, t], i) => look(x, z, w, w, h * t, i % 2 ? "#3f6b45" : "#35603f", { y: h * y })); };
  const tree = (x, z, h = 4.4) => { add(x, z, 0.5, 0.5, h * 0.5, C.dark, { plain: true }); look(x, z, 3.2, 3.2, h * 0.42, "#5c8a3e", { y: h * 0.42 }); look(x, z, 2.1, 2.1, h * 0.24, "#6b9a48", { y: h * 0.8 }); };
  const palm = (x, z, h = 5) => { add(x, z, 0.38, 0.38, h, "#9a7248", { plain: true }); look(x, z, 4.4, 0.7, 0.16, "#4f8f4a", { y: h }); look(x, z, 0.7, 4.4, 0.16, "#5c9a50", { y: h + 0.05 }); look(x, z, 2.2, 2.2, 0.2, "#4f8f4a", { y: h + 0.14 }); };
  /** Round-shouldered ground: wide, shallow steps, so it can be walked up from any side. */
  const hill = (x, z, w, d, n, color, top = color, run = 2.2) => { for (let i = 0; i < n; i++) add(x, z, w - 2 * run * i, d - 2 * run * i, 0.4, i === n - 1 ? top : color, { y: 0.4 * i, plain: true }); };
  const bale = (x, z, y = 0) => { add(x, z, 1.9, 1.3, 1.15, "#d9b452", { y }); COVER.push({ x, z, y }); };
  const field = (x, z, w, d, soil, crop, h) => { flat(x, z, w, d, soil); for (let k = -d / 2 + 1.5; k < d / 2 - 0.5; k += 3) look(x, z + k, w - 2, 0.9, h, crop); };
  /** Fixed pattern of things over an area, clear of whatever already stands there. */
  let s = 4711; const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const scatter = (x0, z0, x1, z1, n, gap, make) => {
    for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
      const x = Math.round((x0 + next() * (x1 - x0)) * 2) / 2, z = Math.round((z0 + next() * (z1 - z0)) * 2) / 2;
      if (shore(x, z) < 1.08 || B.some((b) => Math.abs(b.x - x) < b.w / 2 + gap && Math.abs(b.z - z) < b.d / 2 + gap) || FLATS.some((b) => Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.z - z) < b.d / 2 + 2)) continue;
      make(x, z, next()); i++;
    }
  };
  const GRASS = "#8f9a4c", MOSS = "#64814a", TOP = "#7a9457", RED = "#b3603a", DUNE = "#dfc084";

  // ---- West: farmland ----
  house(-172, -22, 13, 11, 5.5, C.white);
  room(-198, 8, 22, 16, 7.5, "#a33a2a", [["e", 0, 5, 4.4], ["w", 0, 5, 4.4]]); // the barn: wide enough to drive through
  add(-201, 14, 13, 3.4, 0.25, C.crate, { y: 3.35, plain: true }); stairs(-189.6, 14.7, -1, 0, 9, { width: 1.8 }); // hayloft
  for (const [x, z, y] of [[-205, 2, 0], [-203, 2, 0], [-204, 2, 1.15], [-205.5, 14, 3.6], [-180, -8, 0], [-184, -28, 0], [-204, -24, 0], [-206, -22, 0], [-168, 8, 0], [-212, 26, 0]]) bale(x, z, y);
  lamp(-198, 8, 6.7, true);
  add(-181, 18, 5, 5, 12, "#c9c3b5"); look(-181, 18, 5.6, 5.6, 0.8, C.roof, { y: 12 });
  add(-170, 26, 2.2, 2.2, 10, C.white); look(-170, 27.3, 10, 0.2, 0.7, C.dark, { y: 8.6 }); look(-170, 27.3, 0.7, 0.2, 10, C.dark, { y: 4 }); // windmill
  field(-190, -74, 54, 30, "#8a6a42", "#7d9a45", 0.75); field(-190, -116, 54, 36, "#a8854a", "#d9b452", 0.9); field(-262, 0, 30, 44, "#8a6a42", "#6f9148", 0.6);
  house(-174, -150, 14, 11, 5, C.cream); house(-204, -152, 14, 12, 4, "#a33a2a");
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) tree(-210 + i * 10, 68 + j * 11, 4 + ((i + j) % 3) * 0.5); // orchard
  house(-172, 130, 12, 12, 5, C.clay); house(-200, 132, 16, 10, 4, C.sand);
  hill(-262, -84, 34, 54, 7, GRASS, "#a3ab58"); hill(-262, 78, 32, 44, 5, GRASS, "#a3ab58");
  scatter(-280, -150, -240, 130, 16, 2.6, (x, z, k) => tree(x, z, 4 + k * 2)); scatter(-213, -32, -166, 32, 5, 3, (x, z) => tree(x, z));

  // ---- North: pine hills ----
  house(-24, -178, 12, 11, 5, C.crate); house(24, -178, 12, 10, 5, "#7a5236"); house(-22, -206, 13, 11, 4.5, "#7a5236"); house(22, -206, 14, 12, 6, C.crate);
  add(0, -212, 5, 5, 4.4, C.rock, { plain: true }); stairs(-8.55, -212, 1, 0, 11); add(0, -212, 5.6, 5.6, 0.25, C.roof, { y: 7.2, plain: true }); // lookout
  for (const a of [-1, 1]) for (const b of [-1, 1]) look(a * 2.3, -212 + b * 2.3, 0.2, 0.2, 2.8, C.dark, { y: 4.4 });
  hill(-120, -192, 50, 42, 8, MOSS, TOP); hill(146, -192, 52, 44, 9, MOSS, TOP); hill(-180, -262, 62, 36, 8, MOSS, TOP); hill(50, -262, 74, 32, 7, MOSS, TOP); hill(196, -262, 54, 36, 9, MOSS, TOP);
  rock(-88, -168, 2, 4); rock(-196, -196, 2.4, 6); rock(92, -206, 2.2, 5); rock(-60, -262, 2.6, 7); rock(120, -256, 2, 4);
  scatter(-222, -222, -56, -158, 30, 2.4, (x, z, k) => pine(x, z, 6 + k * 4)); scatter(56, -222, 222, -158, 28, 2.4, (x, z, k) => pine(x, z, 6 + k * 4));
  scatter(-38, -222, 38, -198, 7, 3, (x, z, k) => pine(x, z, 6 + k * 3)); scatter(-280, -280, 280, -239, 52, 2.4, (x, z, k) => pine(x, z, 6 + k * 5)); scatter(-280, -222, -239, -150, 10, 2.4, (x, z, k) => pine(x, z, 6 + k * 4));

  // ---- East: the red canyon ----
  house(176, -22, 13, 12, 5, C.sand); house(198, -22, 15, 13, 7, C.rust); house(188, 24, 14, 11, 4, C.clay); // the mining camp
  add(208, 14, 3, 3, 14, C.steel); look(208, 14, 5, 0.4, 0.4, C.dark, { y: 13 }); look(208, 14, 5, 5, 0.5, C.dark, { y: 4 });
  add(170, 12, 2.5, 6, 2.6, C.rust); add(174, 12, 2.5, 6, 2.6, C.steel); crate(180, 8); crate(182, 9); for (const [x, z] of [[201, 8], [202, 8.7], [172, 22]]) barrel(x, z);
  add(190, -100, 46, 36, 3, C.rock); add(192, -100, 34, 26, 3, RED, { y: 3 }); add(194, -100, 20, 16, 3, C.rock, { y: 6 }); // the quarry, in three steps
  stairs(161, -100, 1, 0, 10, { rise: 0.3, run: 0.6, width: 4 }); stairs(169, -104, 1, 0, 10, { rise: 0.3, run: 0.6, width: 3, y: 3 }); stairs(178, -97, 1, 0, 10, { rise: 0.3, run: 0.6, width: 3, y: 6 });
  crate(172, -92, 3); crate(205, -110, 6); crate(190, -96, 9); crate(199, -103, 9);
  add(177, 100, 7, 62, 9, C.rock); add(188.5, 100, 7, 62, 9, RED); add(206, 82, 15, 28, 12, C.rock); add(207, 124, 17, 20, 7, RED); crate(183, 92); crate(182, 112); // a slot to wall-run along
  for (const [x, z, w, d, h, c] of [[260, -176, 28, 58, 16, C.rock], [264, -84, 22, 66, 22, RED], [258, 26, 26, 48, 14, C.rock], [264, 118, 22, 58, 19, RED]]) { add(x, z, w, d, h, c); add(x + 2, z + 4, w * 0.6, d * 0.6, h * 0.35, C.rim, { y: h, plain: true }); }
  scatter(160, -146, 222, -58, 6, 2.5, (x, z, k) => cactus(x, z, 2 + k)); scatter(160, 58, 222, 146, 6, 2.5, (x, z, k) => cactus(x, z, 2 + k)); scatter(240, -222, 280, 222, 14, 2.5, (x, z, k) => cactus(x, z, 2 + k * 1.4));

  // ---- South: beach, lake and airfield ----
  house(-22, 202, 8, 8, 3.6, C.teal); house(-8, 202, 8, 8, 3.6, C.pink); house(6, 202, 8, 8, 3.6, C.gold); house(26, 205, 13, 11, 5, C.white);
  for (const [x, z] of [[-30, 184], [-15, 185], [0, 184], [15, 185], [34, 184], [-32, 210], [16, 214], [-2, 216]]) palm(x, z, 4.6 + (Math.abs(x) % 3) * 0.3);
  stairs(-33.9, 226, -1, 0, 2, { width: 3.4 }); add(-60, 226, 50, 3.4, 0.8, C.crate, { plain: true }); add(-94, 226, 18, 18, 0.8, C.crate, { plain: true }); house(-94, 226, 10, 9, 4, C.red, { y: 0.8 }); // pier and boathouse
  for (const x of [-40, -52, -64, -76]) for (const k of [-1, 1]) look(x, 226 + k * 1.7, 0.25, 0.25, 1.5, C.dark);
  hill(-180, 224, 36, 28, 4, DUNE, "#9aa35a"); house(-180, 224, 9, 7, 3.6, C.crate, { y: 1.6 }); palm(-196, 232); palm(-165, 214); palm(-168, 234); // the island
  flat(138, 176, 156, 22, "#6d655f"); for (let i = 0; i < 12; i++) FLATS.push({ x: 68 + i * 12.8, z: 176, w: 5, d: 0.4, color: "#ecd9a8", over: true }); // the runway
  room(80, 206, 30, 22, 9, C.steel, [["n", 0, 12, 6], ["s", 3.5, 1.6, 2.4]]); lamp(80, 206, 8.2, true); crate(69, 213); crate(70.8, 213); crate(91, 200); barrel(91, 214); barrel(92, 213.4);
  add(114, 205, 6, 6, 12, C.white); add(114, 205, 8, 8, 0.4, C.roof, { y: 12, plain: true }); look(114, 205, 6.4, 6.4, 1.2, "#3f5a63", { y: 10 }); // control tower
  add(134, 203, 1.6, 9, 1.5, C.white, { y: 0.7, plain: true }); add(134, 202, 12, 1.8, 0.18, C.red, { y: 2.2, plain: true }); look(134, 207, 4.4, 1, 0.14, C.red, { y: 1.9 }); look(134, 207.2, 0.2, 1.2, 1.5, C.red, { y: 2 }); look(134, 198.3, 3, 0.1, 0.25, C.dark, { y: 1.3 }); for (const k of [-1, 1]) look(134 + k, 201, 0.25, 0.7, 0.7, C.dark); // a little plane
  house(160, 206, 14, 12, 6, C.pink); house(182, 207, 13, 13, 8, C.cream); house(204, 205, 13, 12, 5, C.teal);
  hill(90, 262, 66, 32, 6, DUNE, BEACH_TOP); hill(196, 260, 56, 32, 5, DUNE, BEACH_TOP);
  rock(150, 262, 2.6, 7); rock(20, 262, 2, 4); rock(262, 262, 3, 9); rock(-262, 262, 3, 8); rock(-262, 160, 2.4, 6);
  scatter(-26, 240, 280, 280, 14, 2.5, (x, z, k) => (k < 0.4 ? palm(x, z, 4.5 + k * 2) : cactus(x, z, 2 + k))); scatter(-280, 150, -240, 280, 6, 2.5, (x, z) => palm(x, z)); scatter(-236, 156, -70, 166, 7, 2.5, (x, z) => palm(x, z));
}
const BEACH_TOP = "#ecd29a";

/** Level walks outside town: village, beach, airfield, farm and mining camp. */
export const TRAILS = [
  [[-34, -166], [34, -166], [34, -192], [-34, -192]], [[-34, 188], [37, 188], [37, 193], [-34, 193]], [[100, 190], [212, 190], [212, 193], [100, 193]],
  [[-162, -35], [-162, 35], [-218, 35], [-218, -35]], [[162, -35], [218, -35], [218, 35], [162, 35]],
];
