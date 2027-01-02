import { country, TRAILS } from "./country.js";

// The town of Loco Sol, laid out by hand. Every solid thing is a box: x, z centre; w, d, h size; y base height.
// North is -z. Streets run along the lines in roads.js, and buildings stay 11 m or more from the middle of a street.
export const SIZE = 300;  // half the width of the world, up to the canyon walls
export const EDGE = 284;  // the dust storm starts here

const C = { wall: "#d9a066", pink: "#d98f78", teal: "#7fae9f", cream: "#ead2a0", brick: "#b96d4a", crate: "#8d6238", steel: "#4f7a86", rim: "#a8764c", roof: "#9a4f38",
  sand: "#c9b28a", clay: "#b7795c", white: "#f0e6d2", rock: "#b5794f", rust: "#a8502f", dark: "#4a3326", green: "#5f7d45", red: "#c8331f", gold: "#e0a83a" };
const B = [], LOOKS = [], COVER = [], LAMPS = [], BARRELS = [], GLASS = [], ROOMS = [], FLATS = [], PROPS = [];
const add = (x, z, w, d, h, color, o = {}) => { const b = { x, z, w, d, h, y: 0, color, ...o }; B.push(b); return b; };
const house = (x, z, w, d, h, color, o) => add(x, z, w, d, h, color, { house: true, ...o });
const look = (x, z, w, d, h, color, o = {}) => LOOKS.push({ x, z, w, d, h, y: 0, color, ...o });
/** Something drawn by props.js. Its solid part, if any, is an unseen box. */
const prop = (kind, x, z, o = {}) => PROPS.push({ kind, x, z, ...o }), HIDE = { plain: true, unseen: true };
const wall = (kind, x, y, z, nx, nz, o) => prop(kind, x, z, { y, nx, nz, ...o });
const crate = (x, z, y = 0) => { add(x, z, 1.7, 1.7, 1.15, C.crate, { y, skin: "crate" }); COVER.push({ x, z, y }); };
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
  prop("canopy", x, z, { w: w + 0.8, d: d + 1, y: 2.49, color });
  for (const a of [-1, 1]) for (const b of [-1, 1]) look(x + a * (w / 2 + 0.3), z + b * (d / 2 + 0.4), 0.1, 0.1, 2.35, C.dark);
};
const cactus = (x, z, h = 2.4) => { add(x, z, 0.5, 0.5, h, C.green, HIDE); prop("cactus", x, z, { h }); };
const rock = (x, z, s, h) => { add(x, z, 4 * s, 3 * s, h, C.rock, { plain: true, rough: 0.3 * s }); add(x + s, z - 0.6 * s, 2.4 * s, 2.6 * s, h * 1.5, C.rim, { plain: true, rough: 0.25 * s }); };

// ---- Canyon walls ----------------------------------------------------------
for (const s of [-1, 1]) {
  add(0, s * (SIZE + 1), 2 * SIZE + 4, 2, 14, C.rim, { unseen: true }); add(s * (SIZE + 1), 0, 2, 2 * SIZE, 14, C.rim, { unseen: true });
  [22, 15, 26, 18, 30, 21, 16, 27, 20, 25, 17, 24].forEach((h, i) => {
    look(25 - SIZE + i * 50, s * (SIZE + 6), 50, 10, h, i % 2 ? C.rock : C.rim, { rough: 1.8 }); look(s * (SIZE + 6), SIZE - 25 - i * 50, 10, 50, h + 2, i % 2 ? C.rim : C.rock, { rough: 1.8 });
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
house(57.5 + 8, -112, 15, 13, 5, C.sand); house(78, -113, 8, 14, 7, C.pink); house(70, -130, 16, 12, 4, C.cream); house(-64, -112, 13, 13, 5.5, C.brick); house(-77.5, -113, 10, 15, 4, C.wall); house(-70, -130, 18, 10, 6, C.teal);

// ---- West side: shops, sheriff and clinic ----------------------------------
house(-64, -28, 14, 13, 5.5, C.cream); house(-77.5, -28, 11, 13, 7, C.teal); house(-77, -10, 12, 13, 6.5, C.wall);
house(-64, 11, 14, 13, 6, C.brick); house(-77.5, 10, 11, 14, 4.5, C.cream); house(-63, 28, 12, 13, 7.5, C.sand); house(-77, 28, 12, 13, 5, C.pink);
room(-112, -22, 14, 18, 6, C.sand, [["e", 0, 2.4, 2.7], ["s", 3.5, 1.6, 2.4]]); look(-104.9, -22, 0.15, 6, 1.1, C.gold, { y: 3.6 }); house(-130, -22, 12, 14, 4, C.clay);           // sheriff's office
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
// More of the town: homes and offices out to the highway on every side
for (const [x, z, w, d, h, c] of [
  [62, 64, 11, 13, 7, C.cream], [77, 64, 11, 13, 5, C.pink], [70, 79, 24, 7, 4, C.brick],                                         // east of the plaza
  [122, -133, 24, 10, 9, C.brick], [130, -63, 14, 11, 7, C.cream], [131, -77, 13, 11, 10, C.teal],                               // around the bank and the jeweller's
  [-114, -113, 16, 14, 9, C.pink], [-131, -113, 14, 14, 6, C.cream], [-122, -132, 24, 12, 11, C.sand],                           // north-west
  [-113, -64, 14, 13, 6, C.teal], [-131, -66, 14, 16, 8, C.brick], [-113, -78, 14, 9, 4.5, C.cream],
  [-113, 65, 14, 14, 7, C.cream], [-131, 64, 14, 12, 5, C.clay], [-122, 78, 22, 9, 9, C.pink],                                   // south-west
  [-63, 112, 13, 13, 6, C.sand], [-77, 112, 11, 13, 8, C.teal], [-70, 131, 20, 12, 5, C.brick],
  [64, 134, 13, 9, 6, C.teal], [78, 134, 10, 9, 8, C.cream],                                                                     // behind the market
  [113, 112, 15, 13, 8, C.clay], [131, 112, 14, 13, 5, C.cream], [113, 131, 15, 14, 6, C.pink], [131, 131, 14, 15, 10, C.sand],   // south-east
  [112, 64, 13, 13, 5, C.brick], [130, 64, 14, 13, 8.5, C.teal], [121, 79, 24, 8, 6, C.cream],
]) { house(x, z, w, d, h, c); if (w > 11) { const tx = x + w / 2 - 1.3, tz = z - d / 2 + 1.3; add(tx, tz, 1, 1, 1.2, C.dark, { ...HIDE, y: h }); prop("tank", tx, tz, { y: h }); } }

// ---- The bank: a counter in front, and a vault behind a steel door -----------
room(120, -115, 22, 20, 7, C.white, [["s", 0, 2.6, 3], ["w", 6.5, 1.6, 2.4]]);
add(120, -111.5, 12, 0.9, 1.15, C.dark, { plain: true }); for (let i = 0; i < 5; i++) look(114.6 + i * 2.7, -111.5, 0.12, 0.12, 1.1, C.gold, { y: 1.15 });
add(114.05, -117.5, 9.5, 0.4, 6.75, C.steel, { plain: true }); add(125.95, -117.5, 9.5, 0.4, 6.75, C.steel, { plain: true }); add(120, -117.5, 2.4, 0.4, 4.05, C.steel, { y: 2.7, plain: true });
for (const k of [-1, 1]) { look(120 + k * 1.45, -117.25, 0.5, 0.2, 3.1, C.gold); look(120 + k * 5, -104.9, 0.9, 0.6, 5.4, C.cream); look(120 + k * 2.6, -104.9, 0.9, 0.6, 5.4, C.cream); } look(120, -104.9, 12.4, 0.7, 0.9, C.cream, { y: 5.4 }); look(120, -104.5, 6, 0.15, 0.6, C.gold, { y: 5.55 });
add(112.5, -108, 1, 3.4, 0.55, C.red, { plain: true }); add(127.5, -108, 1, 3.4, 0.55, C.red, { plain: true });
const VAULT = { x: 120, z: -117.5, w: 2.4, d: 0.5, h: 2.7 }, PILES = [[111.5, -123.2], [115.5, -123.6], [124.5, -123.6], [128.5, -123.2], [110.8, -119.8], [129.2, -119.8]].map(([x, z]) => ({ x, z }));
for (const c of PILES) add(c.x, c.z, 1.5, 1.1, 0.8, C.dark, { plain: true });
// ---- The jeweller's ----------------------------------------------------------
room(112, -70, 14, 12, 5, C.pink, [["w", 0, 2.4, 2.7], ["e", -3.5, 1.6, 2.4]]);
add(116.3, -68, 0.9, 5, 1.1, C.dark, { plain: true }); look(118.5, -68, 0.3, 5, 2.4, C.teal); look(104.9, -70, 0.15, 5, 0.9, C.teal, { y: 3.2 }); look(112, -70, 8, 6, 0.05, "#7a3b6b", { y: 0.03 });
for (const k of [-1, 1]) GLASS.push({ x: 104.96, z: -70 + k * 3.7, w: 0.08, d: 2, h: 1.5, y: 1 });
const CASES = [[108, -74.3], [111.5, -74.3], [108, -65.7], [111.5, -65.7], [109, -70], [112.6, -70]].map(([x, z]) => ({ x, z }));
for (const c of CASES) add(c.x, c.z, 1.7, 0.9, 0.85, C.dark, { plain: true });
// ---- The market hall ---------------------------------------------------------
room(70, 116, 24, 18, 5.5, C.gold, [["n", 0, 4, 3.4], ["s", -6, 2, 2.5]]);
add(70, 119, 8, 0.9, 1.1, C.crate, { plain: true }); look(70, 122.6, 8, 0.4, 2.4, C.dark); look(70, 106.9, 9, 0.15, 1, C.red, { y: 3.9 });
stall(61.5, 112, C.red, true); stall(78.5, 112, C.teal, true); stall(61.5, 119.5, C.teal, true); stall(78.5, 120, C.red, true);
for (const [x, z] of [[61.5, 112], [78.5, 112], [61.5, 119.5], [78.5, 120]]) for (let i = 0; i < 3; i++) look(x, z - 0.9 + i * 0.9, 0.8, 0.6, 0.3, [C.red, C.gold, C.green][i], { y: 0.95 });
// Inside the sheriff's office: a desk, and a cell behind bars that stop people but not the camera
const CELL = { x: -116.1, z: -27.85, w: 5.2, d: 5.7 };
add(-109.5, -27.5, 0.9, 4, 1, C.dark, { plain: true }); look(-109.5, -28.4, 0.5, 0.7, 0.35, "#2b2b30", { y: 1 });
add(-113.5, -27.85, 0.15, 5.7, 5.75, C.dark, { post: true, unseen: true, plain: true }); add(-116.1, -25, 5.2, 0.15, 5.75, C.dark, { post: true, unseen: true, plain: true });
for (let i = 0; i <= 12; i++) { look(-113.5, -30.6 + i * 0.46, 0.07, 0.07, 5.7, "#2b2b30"); look(-118.6 + i * 0.42, -25, 0.07, 0.07, 5.7, "#2b2b30"); }
for (const y of [0.1, 1.6, 3.1, 4.6]) { look(-113.5, -27.85, 0.1, 5.7, 0.1, "#2b2b30", { y }); look(-116.1, -25, 5.2, 0.1, 0.1, "#2b2b30", { y }); }
add(-117.9, -28.4, 1.1, 2.4, 0.5, C.sand, { plain: true }); look(-117.9, -29.3, 0.9, 0.5, 0.15, C.white, { y: 0.5 }); look(-118.66, -27.6, 0.06, 1.2, 0.8, "#9fc6d6", { y: 2.9 });
for (const [x, z, y] of [[120, -110, 5.9], [120, -121, 5.9], [112, -70, 4], [70, 114, 4.5], [-110, -20, 5], [-115, -26, 5]]) lamp(x, z, y, true);

// ---- The park, where the south-west streets meet -----------------------------
FLATS.push({ x: -122, z: 122, w: 36, d: 36, color: "#8f9659" });
for (const [x, z] of [[-136, 108], [-122, 107], [-108, 108], [-137, 122], [-107, 124], [-136, 136], [-121, 137], [-108, 136]]) { add(x, z, 0.5, 0.5, 2.2, C.dark, HIDE); prop("tree", x, z, { h: 5 }); }
add(-122, 122, 6, 6, 0.6, C.white, HIDE); add(-122, 122, 1, 1, 2, C.white, HIDE); prop("fountain", -122, 122); // fountain
for (const [x, z] of [[-115, 122], [-129, 122]]) add(x, z, 0.8, 2.6, 0.5, C.crate, { plain: true });
for (const [x, z, h] of [[-108, -47 - 9, 2.4], [-62, 97 + 8, 2.4], [58, 104, 2.6], [106, -101, 2.2], [139, 104, 2.4]]) cactus(x, z, h);

country({ C, B, FLATS, prop, HIDE, add, house, look, room, lamp, stairs, rock, cactus, crate, barrel, COVER });

// ---- Signs, shade and roadside things ----------------------------------------
wall("sign", 1, 3.35, -56.72, 0, 1, { w: 7.2, h: 1.1, tile: "cantina" }); wall("sign", -56.77, 2.9, -9, 1, 0, { w: 5.2, h: 0.95, tile: "guns" }); wall("sign", 30, 3.22, -55.76, 0, 1, { w: 5.8, h: 0.9, tile: "food" }); wall("sign", -63, 3.05, 56.77, 0, -1, { w: 5.4, h: 1, tile: "clothes" });
wall("sign", 70, 3.85, 106.77, 0, -1, { w: 9.4, h: 1.15, tile: "market" }); wall("sign", 120, 5.5, -104.38, 0, 1, { w: 6.4, h: 0.85, tile: "bank" }); wall("sign", 104.77, 3.15, -70, -1, 0, { w: 5.4, h: 1, tile: "jewels" }); wall("sign", -104.77, 3.55, -22, 1, 0, { w: 6.4, h: 1.15, tile: "sheriff" });
wall("sign", -104.92, 4.15, 13.6, 1, 0, { w: 4.4, h: 0.8, tile: "clinic" }); wall("sign", 57.93, 5.6, -15, -1, 0, { w: 9, h: 1.5, tile: "warehouse" }); wall("sign", 80, 6.7, 194.93, 0, -1, { w: 11, h: 1.8, tile: "hangar" });
for (const [x, y, z, nx, nz, w, color] of [[1, 3.3, -56.95, 0, 1, 7.5, C.red], [30, 2.95, -56.95, 0, 1, 9.4, C.gold], [-56.95, 2.95, -9, 1, 0, 12, "#6b6f4a"], [-63, 3.05, 56.95, 0, -1, 11.4, C.teal], [104.95, 3.1, -70, -1, 0, 10.5, "#8a4a80"], [70, 3.9, 106.95, 0, -1, 9, C.red]]) wall("awning", x, y, z, nx, nz, { w, color });
for (const x of [15.5, 20, 24.5]) prop("flags", x, -46, { from: [x, 5.4, -57.05], to: [x, 6, -35] }); for (const x of [-66, -60]) prop("flags", x, 46, { from: [x, 5.5, 34.6], to: [x, 5.2, 57] });
wall("card", 21, 0, -25.86, 0, 1, { w: 3, h: 4, tile: "gate" });
const framed = (x, y, z, nx, nz, w, h) => wall("card", x + nx * 0.1, y - h * 0.24, z + nz * 0.1, nx, nz, { w: w * 2.34, h: h * 1.45, tile: "window" });
for (const k of [-1, 1]) { framed(-56.96, 1.2, -9 + k * 4.6, 1, 0, 1.6, 1.2); framed(30 + k * 3.3, 1.2, -56.96, 0, 1, 1.6, 1.2); framed(-63 + k * 4, 1.2, 56.96, 0, -1, 1.6, 1.2); framed(104.96, 1, -70 + k * 3.7, -1, 0, 2, 1.5); }
// The gas station: its name on the canopy and the roof, pumps, a tanker and a wind pump
for (const s of [-1, 1]) { wall("sign", 0, 4.56, 121 + s * 6.07, 0, s, { w: 5.6, h: 0.62, tile: "gas" }); wall("sign", 0, 5.6, 121 + s * 0.14, 0, s, { w: 8.4, h: 1.6, tile: "gas" }); for (const x of [-3, 3]) wall("card", x + s * 0.47, 0.05, 121, s, 0, { w: 1.5, h: 1.65, tile: "pump" }); }
look(0, 121, 8.5, 0.2, 1.7, C.white, { y: 5.55 }); for (const x of [-3, 3]) look(x, 121, 0.16, 0.16, 0.6, C.dark, { y: 5.05 }); for (const x of [-3, 3]) { look(x, 121, 1.1, 1.8, 0.14, C.white, { y: 1.7 }); look(x, 121, 2, 4, 0.12, C.sand); }
look(0, 121, 18.1, 12.1, 0.16, C.white, { y: 4.72 }); wall("card", 14.9, 0.5, 121, -1, 0, { w: 3.1, h: 3.1, tile: "mural" });
add(-22, 111, 11.6, 2.4, 3.2, C.white, HIDE); prop("tanker", -22, 111); add(30, 109, 1.6, 1.6, 8, C.dark, { ...HIDE, post: true }); prop("pump", 30, 109, { h: 8.4 });
// Beyond the highway's outer edge: poles and wires, and boards for the drivers
for (const s of [-1, 1]) for (const k of [-140, -117, -72, -23, 23, 72, 117, 140]) for (const turn of [false, true]) { const x = turn ? s * 158.6 : k, z = turn ? k : s * 158.6; add(x, z, 0.3, 0.3, 8.3, C.dark, { ...HIDE, post: true }); prop("pole", x, z, { turn: !turn, wire: `${turn}${s}`, at: k }); }
for (const [x, z, turn, tile] of [[-96, 163, false, "board1"], [96, -163, false, "board0"], [163, 62, true, "board2"], [-163, -62, true, "board0"], [-33, 110.5, false, "board2"]]) { for (const k of [-2.6, 2.6]) add(turn ? x + k : x, turn ? z : z + k, 0.34, 0.34, 6.2, C.dark, { ...HIDE, post: true }); prop("billboard", x, z, { turn, tile }); }

export const TOWN = {
  props: PROPS, flats: FLATS, // painted ground
  cell: CELL, // where the jailed wait
  rooms: ROOMS, // buildings to walk into, with their doors
  boxes: B, looks: LOOKS, glass: GLASS, cover: COVER, lamps: LAMPS, barrels: BARRELS,
  start: { x: 0, z: 9.5, yaw: 0 },
  spawns: [[-34, -34], [10, -34], [37, -24], [35, -8], [35, 24], [18, 35], [-8, 35], [-35, 35], [-35, 7], [-35, -14], [-10, -12], [8, -18]],
  // Marked on the map. door: kept clear of parked cars. till: where to stand to buy
  places: [
    { id: "cantina", x: 1, z: -65, door: { x: 1, z: -55 } }, { id: "safehouse", x: 27.5, z: -123, door: { x: 27.5, z: -117.5 } }, { id: "warehouse", x: 70, z: -15, below: true, door: { x: 56, z: -15 } },
    { id: "guns", x: -63, z: -9, shop: true, door: { x: -55, z: -9 }, till: { x: -64.9, z: -9 }, keeper: { x: -67.3, z: -9, yaw: -Math.PI / 2 } }, { id: "food", x: 30, z: -62, shop: true, below: true, door: { x: 30, z: -55 }, till: { x: 29, z: -62.9 }, keeper: { x: 29, z: -65.3, yaw: Math.PI } }, { id: "clothes", x: -63, z: 64, shop: true, door: { x: -63, z: 55 }, till: { x: -64, z: 65.9 }, keeper: { x: -64, z: 68.4, yaw: 0 } },
    { id: "market", x: 70, z: 116, shop: true, below: true, door: { x: 70, z: 105 }, till: { x: 70, z: 117.5 }, keeper: { x: 70, z: 120.7, yaw: 0 } },
    { id: "bank", x: 120, z: -115, rob: true, door: { x: 120, z: -103 }, keeper: { x: 117, z: -113, yaw: Math.PI }, show: { eye: [123.5, 3.4, -108.5], look: [120, 1.5, -117.5] } }, { id: "jewels", x: 112, z: -70, rob: true, door: { x: 103, z: -70 }, keeper: { x: 117.6, z: -68, yaw: Math.PI / 2 }, show: { eye: [113.5, 2.3, -67.4], look: [109.5, 0.9, -71.5] } },
    { id: "farm", x: -198, z: 8, door: { x: -185, z: 8 } }, { id: "pines", x: 0, z: -178, door: { x: 0, z: -164 } }, { id: "beach", x: -4, z: 192, door: { x: -4, z: 180 } }, { id: "airfield", x: 80, z: 206, door: { x: 80, z: 192 } }, { id: "quarry", x: 190, z: -100, door: { x: 162, z: -106 } },
    { id: "clinic", x: -112, z: 18, door: { x: -103, z: 18 } }, { id: "sheriff", x: -112, z: -22, door: { x: -103, z: -22 } }, { id: "gas", x: 0, z: 121, door: { x: 0, z: 111 } }, { id: "church", x: 21, z: -30, below: true },
  ],
  // What can be robbed. Cases hold jewels; piles wait behind the vault door
  cases: CASES, piles: PILES, vault: VAULT,
  trails: TRAILS,
  // Footpaths up the hillside, besides the pavements in roads.js
  paths: [[[-2, -107], [-2, -117.6], [18, -117.6], [18, -119.4], [-34, -119.4], [-34, -117.6], [-3, -117.6], [-3, -107]], [[13, -119], [13, -128], [32, -128], [32, -130], [-33, -130], [-33, -128.4], [12, -128.4], [12, -119]]],
};
