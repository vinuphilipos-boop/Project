// The town of Loco Sol, laid out by hand. Every solid thing is a box: x, z centre; w, d, h size; y base height.
// North is -z. Streets run along the lines in roads.js, and buildings stay 11 m or more from the middle of a street.
export const SIZE = 200;  // half the width of the world, up to the canyon walls
export const EDGE = 184;  // the dust storm starts here

const C = { wall: "#d9a066", pink: "#d98f78", teal: "#7fae9f", cream: "#ead2a0", brick: "#b96d4a", crate: "#8d6238", steel: "#4f7a86", rim: "#a8764c", roof: "#9a4f38",
  sand: "#c9b28a", clay: "#b7795c", white: "#f0e6d2", rock: "#b5794f", rust: "#a8502f", dark: "#4a3326", green: "#5f7d45", red: "#c8331f", gold: "#e0a83a" };
const B = [], LOOKS = [], COVER = [], LAMPS = [], BARRELS = [], GLASS = [], ROOMS = [];
const add = (x, z, w, d, h, color, o = {}) => { const b = { x, z, w, d, h, y: 0, color, ...o }; B.push(b); return b; };
const house = (x, z, w, d, h, color, o) => add(x, z, w, d, h, color, { house: true, ...o });
const look = (x, z, w, d, h, color, o = {}) => LOOKS.push({ x, z, w, d, h, y: 0, color, ...o });
const crate = (x, z, y = 0) => { add(x, z, 1.7, 1.7, 1.15, C.crate, { y }); COVER.push({ x, z, y }); };
const barrel = (x, z, y = 0) => BARRELS.push({ x, y, z });
/** Steps climbing from x, z towards dx, dz. Shallow enough to walk up. */
const stairs = (x, z, dx, dz, n, { rise = 0.4, run = 0.55, width = 2, y = 0, landing = 0 } = {}) => {
  for (let i = 0; i < n; i++) { const l = run + (i === n - 1 ? landing : 0), at = i * run + l / 2; add(x + dx * at, z + dz * at, dx ? l : width, dz ? l : width, rise * (i + 1), C.wall, { plain: true, y }); }
};
/** A footbridge between two roofs. Its deck sits just proud of them. */
const bridge = (x0, z0, x1, z1, y, width = 1.8) => {
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  add(x, z, w ? w + 0.8 : width, d ? d + 0.8 : width, 0.25, C.crate, { y: y - 0.2, plain: true });
  for (const s of [-1, 1]) for (const e of [-1, 1]) look(w ? x + e * w / 2 : x + s * width / 2, w ? z + s * width / 2 : z + e * d / 2, 0.14, 0.14, 1, C.dark, { y });
};
/** A building you can walk into. Doors: [side, offset along the wall, width, height]. */
const room = (x, z, w, d, h, color, doors, y = 0) => {
  ROOMS.push({ x, z, w, d, h, y, doors: doors.map(([s, o]) => ({ x: x + (s === "e" ? w / 2 : s === "w" ? -w / 2 : o), y, z: z + (s === "s" ? d / 2 : s === "n" ? -d / 2 : o), nx: s === "e" ? 1 : s === "w" ? -1 : 0, nz: s === "s" ? 1 : s === "n" ? -1 : 0 })) });
  const t = 0.3;
  for (const side of ["n", "s", "e", "w"]) {
    const along = side === "n" || side === "s", len = along ? w : d - 2 * t, off = { n: -d / 2 + t / 2, s: d / 2 - t / 2, e: w / 2 - t / 2, w: -w / 2 + t / 2 }[side];
    const part = (a, b, y0, y1) => { if (b - a > 0.05) add(along ? x + (a + b) / 2 : x + off, along ? z + off : z + (a + b) / 2, along ? b - a : t, along ? t : b - a, y1 - y0, color, { y: y + y0 }); };
    let at = -len / 2;
    for (const [s, o, dw, dh] of doors.filter((q) => q[0] === side).sort((p, q) => p[1] - q[1])) { part(at, o - dw / 2, 0, h - 0.25); part(o - dw / 2, o + dw / 2, dh, h - 0.25); at = o + dw / 2; }
    part(at, len / 2, 0, h - 0.25);
  }
  add(x, z, w, d, 0.25, color, { y: y + h - 0.25, plain: true });
  look(x, z, w - 0.6, d - 0.6, 0.03, "#a9825a", { y });
  for (const s of [-1, 1]) { look(x, z + s * d / 2, w + 0.3, 0.3, 0.3, C.roof, { y: y + h - 0.28 }); look(x + s * w / 2, z, 0.3, d + 0.3, 0.3, C.roof, { y: y + h - 0.28 }); }
};
const lamp = (x, z, y = 0, inside = false) => LAMPS.push({ x, y: y + (inside ? 0 : 4.2), z, floor: y, inside });
const stall = (x, z, color, turn = false) => {
  const w = turn ? 1.2 : 3, d = turn ? 3 : 1.2;
  add(x, z, w, d, 0.95, C.crate, { plain: true }); COVER.push({ x, z, y: 0 });
  add(x, z, w + 0.8, d + 1, 0.12, color, { y: 2.35, plain: true });
  for (const a of [-1, 1]) for (const b of [-1, 1]) look(x + a * (w / 2 + 0.3), z + b * (d / 2 + 0.4), 0.1, 0.1, 2.35, C.dark);
};
const cactus = (x, z, h = 2.4) => { add(x, z, 0.5, 0.5, h, C.green, { plain: true }); look(x + 0.55, z, 0.7, 0.34, 0.34, C.green, { y: h * 0.4 }); look(x + 0.75, z, 0.34, 0.34, h * 0.35, C.green, { y: h * 0.4 }); look(x - 0.5, z, 0.6, 0.32, 0.32, C.green, { y: h * 0.55 }); look(x - 0.66, z, 0.32, 0.32, h * 0.25, C.green, { y: h * 0.55 }); };
const rock = (x, z, s, h) => { add(x, z, 4 * s, 3 * s, h, C.rock, { plain: true }); add(x + s, z - 0.6 * s, 2.4 * s, 2.6 * s, h * 1.5, C.rim, { plain: true }); };
const RAMP = 0.26;
const jump = (x, z, along) => along === "z" ? add(x, z, 6, 12, 0.4, C.crate, { tiltX: RAMP, y: 1.1, plain: true }) : add(x, z, 12, 6, 0.4, C.crate, { tiltZ: RAMP, y: 1.1, plain: true });

// ---- Canyon walls ----------------------------------------------------------
for (const s of [-1, 1]) {
  add(0, s * (SIZE + 1), 2 * SIZE + 4, 2, 14, C.rim); add(s * (SIZE + 1), 0, 2, 2 * SIZE, 14, C.rim);
  [22, 15, 26, 18, 30, 21, 16, 27].forEach((h, i) => {
    look(-175 + i * 50, s * (SIZE + 6), 50, 10, h, i % 2 ? C.rock : C.rim); look(s * (SIZE + 6), 175 - i * 50, 10, 50, h + 2, i % 2 ? C.rim : C.rock);
  });
}

// ---- The plaza: where the waves and the practice moves happen --------------
house(-18, -12, 12, 10, 3.6, C.pink); house(-2, -12, 12, 10, 6, C.cream); // a wall-flip alley between them
house(19, -14, 10, 12, 4.5, C.teal); house(-21, 15, 10, 10, 5.5, C.brick);
add(-14, 15, 4, 6, 2, C.wall);                     // step up to the brick roof
add(9, -12, 10, 1.6, 0.2, C.crate, { y: 4.3 });    // plank from the teal roof to the cream wall
add(16, 13, 20, 0.8, 4, C.wall); add(16, 18, 20, 0.8, 4, C.pink); // wall-run corridor
add(-4, 24, 6, 2.5, 2.6, C.steel); add(3.5, 28, 2.5, 6, 2.6, C.steel); add(-30, -4, 2.5, 6, 2.6, C.steel); add(30, 3, 2.5, 6, 2.6, C.steel);
for (const [x, z] of [[-8, 2], [-3, 6], [4, 1], [9, 5], [0, 13], [-12, 5], [14, 0], [-27, 4], [22, -2], [-10, 28], [12, 26], [-16, -26], [4.2, -27], [24, 30], [-30, 27]]) crate(x, z);
stairs(-25, -7.33, 0, -1, 9);                       // up the side of the pink building
house(-2, -29, 10, 14, 5.5, C.sand);                // rooftops on to the north
house(-21, 30, 10, 12, 5.5, C.clay);                // and to the south
add(-22.5, 1.5, 1.5, 17.4, 0.2, C.crate, { tiltX: -0.111, y: 4.43, plain: true });
add(21, -30.5, 15, 9, 7, C.white); add(31, -31, 6.5, 6.5, 15, C.white); // church and its tower
add(31, -31, 7.4, 7.4, 0.5, C.roof, { y: 15 }); look(31, -31, 4.4, 4.4, 1.6, C.roof, { y: 15.5 }); look(31, -31, 2, 2, 1.6, C.roof, { y: 17.1 });
look(31, -31, 0.25, 0.25, 2.2, C.dark, { y: 18.7 }); look(31, -31, 1.1, 0.25, 0.25, C.dark, { y: 20 });
look(21, -25.95, 2.4, 0.1, 3.4, C.dark); for (const x of [15.5, 26.5]) GLASS.push({ x, z: -25.94, w: 1, d: 0.1, h: 2.4, y: 2.6 });
for (const s of [-1, 1]) GLASS.push({ x: 31, z: -31 + s * 3.27, w: 1.5, d: 0.1, h: 2.4, y: 11 }, { x: 31 + s * 3.27, z: -31, w: 0.1, d: 1.5, h: 2.4, y: 11 });
stall(-32, 12, C.red, true); stall(-32, 18, C.gold, true); stall(33, 12, C.teal, true); stall(33, 19, C.red, true); stall(12, 33.5, C.gold); stall(30, 34.5, C.teal);
lamp(-10, 9); lamp(10, -4.5); lamp(8, 22); lamp(-29, -14);

// ---- Cantina row: joined-up rooftops from one side of town to the other ----
house(-78, -62, 10, 10, 4.5, C.teal); stairs(-73.2, -68.05, -1, 0, 11, { landing: 1 });
house(-64, -62, 14, 10, 6, C.pink); house(-76, -77, 14, 12, 5, C.cream); house(-62, -77, 10, 12, 7.5, C.brick);
bridge(-57, -62, -35, -62, 6);
house(-29.5, -62, 11, 10, 6, C.clay); house(-15.5, -64, 11, 14, 5, C.cream);
room(1, -65, 16, 16, 5.5, C.pink, [["s", 0, 2.6, 2.7], ["n", -4.5, 1.6, 2.4], ["e", 3.5, 1.6, 2.4]]); // the family cantina
house(17, -62, 10, 10, 6.5, C.teal); 
house(-29, -78, 12, 10, 7, C.sand); house(-14, -79, 10, 8, 6, C.brick); house(1, -80, 9, 6, 4, C.clay); house(16, -78, 10, 10, 8.5, C.pink); house(29, -78, 12, 10, 7, C.cream);
bridge(35, -62, 57, -62, 6);
house(62, -62, 10, 10, 6, C.cream); house(76.5, -62, 13, 10, 5, C.brick); stairs(70.2, -68.05, 1, 0, 12, { landing: 1 });
house(63, -78, 12, 10, 8, C.teal); house(77, -78, 12, 10, 6.5, C.pink);
for (const [x, y] of [[-29.5, 3.1], [-15.5, 2.6], [17, 3.3], [30, 3.1]]) { add(x, -56.4, 6, 1.2, 0.2, C.crate, { y }); look(x, -55.85, 6, 0.1, 0.8, C.dark, { y: y + 0.2 }); } // balconies
bridge(-4, -57, -4, -36, 5.5);
// Inside the cantina
add(-1, -70.3, 9, 0.8, 1.1, C.dark, { plain: true }); look(-1, -72.4, 9, 0.5, 2.2, C.crate); for (let i = 0; i < 9; i++) look(-4.8 + i * 0.95, -72.3, 0.16, 0.16, 0.42, ["#5f7d45", "#a8502f", "#e0a83a"][i % 3], { y: 2.2 });
for (const [x, z] of [[-4, -65], [5.5, -66.5], [5.5, -61], [-4, -60.5]]) { add(x, z, 1.5, 1.5, 0.85, C.crate, { plain: true }); COVER.push({ x, z, y: 0 }); for (const [a, b] of [[-1.15, 0], [1.15, 0], [0, 1.15]]) look(x + a, z + b, 0.45, 0.45, 0.5, C.dark); }
add(7.6, -71.2, 2, 2.6, 0.4, C.red, { plain: true }); // stage
lamp(1, -66, 4.4, true); lamp(1, -60, 4.4, true); look(1, -56.85, 7, 0.15, 1, C.gold, { y: 3.4 });

// ---- Hillside homes: terraces, steps and the safehouse ---------------------
bridge(-14, -105, -14, -83, 6);
house(-14, -110, 12, 10, 6, C.cream); house(-29, -110, 11, 10, 4.5, C.pink); house(11, -110, 14, 10, 5, C.teal); house(28, -110, 12, 10, 6.5, C.brick);
add(0, -121.5, 70, 11, 3, C.rock); add(0, -133, 70, 12, 6, C.rim);
stairs(-2, -110, 0, -1, 10, { rise: 0.3, run: 0.6, width: 4 });    // alley up to the first terrace
stairs(13, -121, 0, -1, 10, { rise: 0.3, run: 0.6, width: 4, y: 3 }); // and to the second
for (const [x, w, h, c] of [[-29, 10, 3.6, C.wall], [-16, 11, 5, C.white], [-1.5, 11, 3.8, C.pink]]) house(x, -124.3, w, 5.4, h, c, { y: 3 });
for (const [x, w, h, c] of [[-28, 12, 4.5, C.teal], [-12, 12, 3.6, C.brick], [4, 12, 5.5, C.cream], [27, 14, 4, C.clay]]) house(x, -135.5, w, 7, h, c, { y: 6 });
room(27.5, -123, 12, 8, 3.6, C.gold, [["s", 0, 2, 2.5], ["w", 1.5, 1.6, 2.4]], 3); // safehouse
add(31.8, -125.3, 2.2, 3, 0.55, C.red, { y: 3, plain: true }); add(23.3, -126.1, 1.8, 1, 0.9, C.dark, { y: 3, plain: true }); look(23.3, -125.58, 0.4, 0.08, 0.3, C.gold, { y: 3.4 });
add(28.5, -126.1, 1.8, 1, 0.9, C.crate, { y: 3, plain: true }); look(27.5, -122.5, 4, 2.6, 0.05, C.red, { y: 3 });
lamp(27.5, -123, 5.9, true); lamp(-8, -117, 3); lamp(20, -117, 3); lamp(-4, -129, 6); lamp(20, -129, 6); lamp(3, -105.5);
crate(7.5, -124, 3); crate(-22.7, -125.5, 3); crate(-4, -131.2, 6); crate(-20.4, -135.5, 6);
house(57.5 + 8, -112, 15, 13, 5, C.sand); house(86, -113, 14, 14, 7, C.pink); house(70, -130, 16, 12, 4, C.cream); house(-64, -112, 13, 13, 5.5, C.brick); house(-82, -113, 14, 15, 4, C.wall); house(-70, -130, 18, 10, 6, C.teal);

// ---- West side: shops, sheriff and clinic ----------------------------------
house(-64, -28, 14, 13, 5.5, C.cream); house(-77.5, -28, 11, 13, 7, C.teal); house(-77, -10, 12, 13, 6.5, C.wall);
house(-64, 11, 14, 13, 6, C.brick); house(-77.5, 10, 11, 14, 4.5, C.cream); house(-63, 28, 12, 13, 7.5, C.sand); house(-77, 28, 12, 13, 5, C.pink);
house(-112, -22, 14, 18, 6, C.sand); look(-104.9, -22, 0.15, 6, 1.1, C.gold, { y: 3.6 }); house(-130, -22, 12, 14, 4, C.clay);           // sheriff's office
house(-112, 18, 14, 16, 5, C.white); look(-104.9, 18, 0.15, 2.4, 0.8, C.red, { y: 3.4 }); look(-104.9, 18, 0.15, 0.8, 2.4, C.red, { y: 2.6 }); house(-130, 20, 12, 12, 4.5, C.cream); // clinic

// ---- South side ------------------------------------------------------------
bridge(-21, 36, -21, 57, 5.5);
house(-21, 62, 12, 10, 5.5, C.pink); house(-21, 77, 12, 12, 4.5, C.cream); stairs(-28.05, 83, 0, -1, 11, { landing: 1 });
house(-8.7, 62, 8.6, 10, 4, C.teal); house(-8.7, 77, 8.6, 12, 7, C.brick); house(11, 63, 12, 12, 6, C.sand); house(11, 78, 12, 10, 4.5, C.pink); house(27, 63, 14, 12, 7.5, C.cream); house(27, 78, 14, 10, 5, C.clay);
house(-77, 63, 12, 12, 4, C.cream); house(-64, 78, 14, 10, 5, C.teal); house(-78, 77, 10, 12, 7, C.pink);
// ---- The shops: a counter across the room, and a back way out ---------------
room(-63, -9, 12, 15, 4, C.pink, [["e", 0, 2.4, 2.7], ["n", 3.5, 1.6, 2.4]]); // guns
add(-66, -9, 0.9, 8, 1.1, C.dark, { plain: true }); look(-68.5, -9, 0.3, 8, 2.6, C.crate);
for (let i = 0; i < 6; i++) { look(-68.25, -12 + i * 1.2, 0.1, 0.9, 0.12, "#2b2b30", { y: 1.9 }); look(-68.25, -12.3 + i * 1.2, 0.12, 0.3, 0.2, "#6b4630", { y: 1.82 }); }
for (const x of [-62.5, -60.5]) { add(x, -3, 1.4, 1, 0.9, C.crate, { plain: true }); look(x, -3, 1, 0.6, 0.25, C.red, { y: 0.9 }); }
room(30, -62, 10, 10, 6, C.wall, [["s", 0, 2.4, 2.7], ["n", 3.5, 1.6, 2.4]]); // food
add(28.4, -64, 6, 0.9, 1.1, C.teal, { plain: true }); look(28.4, -66.5, 6, 0.3, 2.2, C.crate);
for (let i = 0; i < 6; i++) look(26 + i, -66.25, 0.4, 0.3, 0.4, [C.gold, C.red, C.green][i % 3], { y: 1.3 + (i % 2) * 0.55 });
add(26.6, -59.3, 1.3, 1.3, 0.8, C.crate, { plain: true }); look(28, -64, 0.9, 0.5, 0.18, C.gold, { y: 1.1 });
room(-63, 64, 12, 14, 6, C.clay, [["n", 0, 2.4, 2.7], ["e", 3.5, 1.6, 2.4]]); // outfits
add(-65.4, 67, 6, 0.9, 1.1, C.crate, { plain: true }); look(-65.4, 70.5, 6, 0.3, 2.4, C.dark);
for (let i = 0; i < 7; i++) look(-67.9 + i * 0.85, 70.25, 0.55, 0.2, 0.95, [C.red, C.teal, C.gold, C.white][i % 4], { y: 1.2 });
add(-67.9, 61, 0.7, 3, 1.5, C.teal, { plain: true }); look(-67.9, 61, 0.9, 3.2, 0.1, C.dark, { y: 1.5 });
for (const [x, z, y] of [[-62, -9, 3.1], [30, -61, 4.9], [-63, 62, 4.9]]) lamp(x, z, y, true);
look(-56.9, -9, 0.15, 5, 0.8, C.gold, { y: 2.95 }); look(30, -56.93, 5, 0.15, 0.3, C.red, { y: 2.75 }); look(-63, 56.9, 5, 0.15, 0.9, C.teal, { y: 3.1 }); // signs
for (const k of [-1, 1]) GLASS.push({ x: -56.96, z: -9 + k * 4.6, w: 0.08, d: 1.6, h: 1.2, y: 1.2 }, { x: 30 + k * 3.3, z: -56.96, w: 1.6, d: 0.08, h: 1.2, y: 1.2 }, { x: -63 + k * 4, z: 56.96, w: 1.6, d: 0.08, h: 1.2, y: 1.2 });
// Gas station on the highway
for (const x of [-7, 7]) for (const z of [117, 125]) add(x, z, 0.6, 0.6, 4.6, C.white, { plain: true });
add(0, 121, 18, 12, 0.5, C.red, { y: 4.6, plain: true }); house(21, 121, 12, 12, 4, C.white);
for (const x of [-3, 3]) { add(x, 121, 0.9, 1.6, 1.7, C.gold, { plain: true }); barrel(x, 123.2); }
lamp(0, 121, 4.4, true); crate(11, 130); rock(-26, 126, 2, 3);

// ---- Warehouse yard --------------------------------------------------------
room(70, -15, 24, 34, 8.5, C.steel, [["w", 0, 5.5, 4.4], ["e", 6, 5.5, 4.4], ["s", -6, 2, 2.5]]);
for (const [x, z] of [[62, -27], [64, -26.8], [78, -26], [78, -24], [66, -3], [75, -18], [73.2, -18]]) crate(x, z);
crate(62.9, -27, 1.15); crate(78, -25, 1.15);
add(70, -30.6, 20, 2.2, 0.25, C.dark, { y: 4, plain: true }); stairs(60.3, -19.3, 0, -1, 10, { width: 2 }); add(60.4, -27.8, 2.2, 7, 0.25, C.dark, { y: 4, plain: true }); // catwalk
add(70, -12, 2, 9, 3, C.rust); for (const z of [-22, -10]) lamp(70, z, 7.6, true);
barrel(80, -10); barrel(80.9, -11); barrel(60, -7); barrel(68, -18);
add(62, 8, 2.5, 6, 2.6, C.steel); add(66, 8, 2.5, 6, 2.6, C.rust); add(64, 8, 2.5, 6, 2.6, C.teal, { y: 2.6 }); add(78, 12, 6, 2.5, 2.6, C.rust); add(78, 15, 6, 2.5, 2.6, C.steel); add(76, 30, 6, 2.5, 2.6, C.teal);
house(62, 28, 10, 12, 4, C.brick); crate(72, 20); crate(73.8, 8); barrel(70, 24); barrel(70.9, 24.6); barrel(74, 27);
// Container yard and crane, across the road
for (const [x, z, c, y = 0] of [[110, -28, C.rust], [113, -28, C.steel], [111.5, -28, C.teal, 2.6], [110, -12, C.teal], [113, -12, C.rust], [126, -28, C.steel], [129, -28, C.rust], [126, -28, C.rust, 2.6], [135, -10, C.teal], [135, -10, C.steel, 2.6], [110, 24, C.rust], [113, 24, C.teal]]) add(x, z, 2.5, 6, 2.6, c, { y });
add(122, 2, 3, 3, 16, C.gold); add(122, -6, 1.6, 26, 1.2, C.gold, { y: 16 }); add(122, 8, 3.2, 3, 2.4, C.dark, { y: 13.6 }); look(122, -17, 0.12, 0.12, 9, C.dark, { y: 7 }); add(122, -17, 2.5, 6, 2.6, C.rust, { y: 4.4 });
house(132, 24, 14, 14, 5, C.steel); crate(118, 18); crate(106, -3); crate(128, -16); for (const [x, z] of [[116, -10], [117, -10.6], [106.5, 17], [127, 8]]) barrel(x, z);
// The open yard with two jumps
jump(70, 64, "z"); jump(64, 78, "x"); add(79, 74, 6, 2.5, 2.6, C.steel);

// ---- Desert edge: jumps, rocks and cactus ----------------------------------
for (const s of [-1, 1]) for (const k of [-75, 20, 95]) { jump(s * 168, k, "z"); if (k !== 20) jump(k, s * 168, "x"); }
for (const [x, z, s, h] of [[-120, -120, 3, 7], [-128, -70, 2, 4], [-124, 124, 3, 8], [-75, 124, 2, 3.5], [120, 122, 3.2, 9], [72, 126, 2, 4], [126, -118, 2.6, 6], [127, 72, 2, 4], [-125, 74, 2.2, 5], [172, -130, 3, 9], [-174, 60, 3, 8], [-172, -130, 2.6, 7], [60, 176, 2.4, 6], [-60, -176, 3, 8], [174, 62, 2.4, 6], [30, -176, 2, 5], [-120, 172, 3, 9], [140, 174, 2.4, 6]]) rock(x, z, s, h);
for (const [x, z, h] of [[-110, -100, 3], [-108, -62, 2.2], [-134, -96, 2.6], [-112, 62, 3], [-136, 104, 2], [-106, 110, 2.7], [-62, 110, 2.4], [-58, 134, 3], [-90, 112, 2], [58, 112, 2.8], [90, 108, 2.2], [104, 136, 3], [136, 100, 2.4], [110, 64, 2.6], [112, 84, 2], [136, 52, 3], [108, -70, 2.4], [134, -66, 3], [112, -104, 2.2], [136, -136, 2.6], [104, -134, 3],
  [162, 0, 3], [176, -40, 2.4], [160, -110, 2.8], [164, 130, 2.2], [-162, -10, 2.6], [-178, 18, 3], [-160, 120, 2.4], [-166, -60, 2.2], [0, 164, 2.6], [-40, 176, 3], [110, 162, 2.4], [-90, 162, 2.8], [-20, -164, 2.4], [70, -164, 3], [-110, -162, 2.6], [140, -172, 2.2]]) cactus(x, z, h);

export const TOWN = {
  rooms: ROOMS, // buildings to walk into, with their doors
  boxes: B, looks: LOOKS, glass: GLASS, cover: COVER, lamps: LAMPS, barrels: BARRELS,
  start: { x: 0, z: 9.5, yaw: 0 },
  spawns: [[-34, -34], [10, -34], [37, -24], [35, -8], [35, 24], [18, 35], [-8, 35], [-35, 35], [-35, 7], [-35, -14], [-10, -12], [8, -18]],
  // Marked on the map. door: kept clear of parked cars. till: where to stand to buy
  places: [
    { id: "cantina", x: 1, z: -65, door: { x: 1, z: -55 } }, { id: "safehouse", x: 27.5, z: -123, door: { x: 27.5, z: -117.5 } }, { id: "warehouse", x: 70, z: -15, door: { x: 56, z: -15 } },
    { id: "guns", x: -63, z: -9, shop: true, door: { x: -55, z: -9 }, till: { x: -64.9, z: -9 }, keeper: { x: -67.3, z: -9, yaw: -Math.PI / 2 } }, { id: "food", x: 30, z: -62, shop: true, below: true, door: { x: 30, z: -55 }, till: { x: 29, z: -62.9 }, keeper: { x: 29, z: -65.3, yaw: Math.PI } }, { id: "clothes", x: -63, z: 64, shop: true, door: { x: -63, z: 55 }, till: { x: -64, z: 65.9 }, keeper: { x: -64, z: 68.4, yaw: 0 } },
    { id: "clinic", x: -112, z: 18, door: { x: -103, z: 18 } }, { id: "sheriff", x: -112, z: -22, door: { x: -103, z: -22 } }, { id: "gas", x: 0, z: 121, door: { x: 0, z: 111 } }, { id: "church", x: 21, z: -30, below: true },
  ],
  // Footpaths up the hillside, besides the pavements in roads.js
  paths: [[[-2, -107], [-2, -117.6], [18, -117.6], [18, -119.4], [-34, -119.4], [-34, -117.6], [-3, -117.6], [-3, -107]], [[13, -119], [13, -128], [32, -128], [32, -130], [-33, -130], [-33, -128.4], [12, -128.4], [12, -119]]],
};
