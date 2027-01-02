import * as THREE from "three";
import { TOWN, SIZE } from "./town.js";
import { streets, blocks, ROAD, RING } from "./roads.js";
import { LAKE, landAt, wet } from "./country.js";
import { Merger, Cards, spot } from "./merger.js";
import { MAKERS } from "./props.js";
import { atlas } from "./atlas.js";
import { ground as dirtShade, water, dress } from "../render/look.js";

const c = new THREE.Color();

/** The whole town: solid boxes for the physics engine, and meshes split by area so that what's out of view isn't drawn. */
export function buildTown(scene, physics) {
  const sheet = atlas(), walls = new Map(), glass = new Map(), flatwork = new Map(), brush = new Map(), B = TOWN.boxes, GLASS = [...TOWN.glass], ALWAYS = [];
  const into = (map, b, size) => { const k = `${Math.floor(b.x / size)},${Math.floor(b.z / size)}`; if (!map.has(k)) map.set(k, map === flatwork || map === brush ? new Cards() : new Merger()); return map.get(k); };
  const cards = (b) => into(flatwork, b, 134), make = (kind, o) => MAKERS[kind](o, into(walls, o, 90), cards(o));
  const block = (b) => {
    const m = into(walls, b, 90); if (b.skin) cards(b).wrap(b, b.skin, b.color); else if (b.rough) m.rock(b, b.rough, Math.max(1.5, b.h / 3.4, b.w / 9, b.d / 9)); else m.box(b);
    if (b.h === 2.6 && Math.max(b.w, b.d) === 6) cards(b).wrap(b, "steel", b.color); // shipping containers
  };
  for (const b of B) { physics.box(b); if (!b.unseen) block(b); }
  for (const b of TOWN.looks) block(b);
  for (const o of TOWN.props) make(o.kind, o);
  physics.box({ x: 0, z: 0, y: -1, w: 2 * SIZE + 4, d: 2 * SIZE + 4, h: 1, plain: true });
  const across = 2 * SIZE + 20;
  for (const [x, z, w, d] of [[0, -SIZE - 1, across, 2], [0, SIZE + 1, across, 2], [-SIZE - 1, 0, 2, across], [SIZE + 1, 0, 2, across]]) physics.box({ x, z, w, d, y: 14, h: 40, plain: true }); // nobody leaves over the top

  // Houses: roof trim, a painted band, doors, windows, beam ends, shades and posters. About two windows in three light up at night.
  const open = (x, y, z) => !B.some((b) => !b.unseen && Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2 && y > b.y && y < b.y + b.h); // nothing stands right in front
  let n = 0;
  for (const b of B) if (b.house) {
    const top = b.y + b.h, k = spot(b.x, b.z), pick = (list, salt) => list[Math.floor(spot(b.x, b.z, salt) * list.length)], band = pick([null, "#7d4b3a", "#3f6f73", "#8a6a3e", "#a8452f", null], 1), style = pick(["window", "shutters", "shutters", "grille"], 2), paint = pick(["#4f8a86", "#8c4a34", "#5d7a4a", "#3f6a94", "#c08a3a"], 3), y1 = b.y + 1.3;
    if (band) block({ x: b.x, z: b.z, w: b.w + 0.07, d: b.d + 0.07, h: 0.9, y: b.y, color: band });
    for (const s of [-1, 1]) {
      block({ x: b.x, z: b.z + s * (b.d / 2), w: b.w + 0.3, d: 0.3, h: 0.22, y: top - 0.2, color: "#9a4f38" });
      block({ x: b.x + s * (b.w / 2), z: b.z, w: 0.3, d: b.d + 0.3, h: 0.22, y: top - 0.2, color: "#9a4f38" });
      const z = b.z + s * (b.d / 2 + 0.03);
      if (open(b.x, b.y + 1, z + s * 0.25)) { block({ x: b.x, z, w: 1.1, d: 0.08, h: 2.1, y: b.y, color: "#3a2720" }); cards(b).wall(b.x, b.y, z + s * 0.06, 0, s, 1.65, 2.5, "door", paint); if (spot(b.x, b.z, s) > 0.55 && open(b.x, b.y + 2.6, z + s * 0.9)) make("awning", { x: b.x, y: b.y + 3.05, z: z + s * 0.02, nx: 0, nz: s, w: 2.4, color: paint, out: 1 }); }
      const pane = (x, z, w, d, y, nx, nz) => {
        const lit = (n++ * 7) % 11 < 7; if (!open(x + nx * 0.25, b.y + y + 0.5, z + nz * 0.25)) return;
        const g = { x, z, w, d, h: 1, y: b.y + y, color: "#3f5a63" }; if (lit) GLASS.push(g); else block(g);
        cards(b).wall(x + nx * 0.07, b.y + y - 0.28, z + nz * 0.07, nx, nz, 2.52, 1.56, style, style === "shutters" ? paint : "#ffffff");
      };
      for (const y of b.h > 5.2 ? [1.3, 3.9] : [1.3]) {
        for (const k of [-1, 1]) pane(b.x + k * b.w * 0.3, z, 1, 0.08, y, 0, s);
        if (b.d > 9) for (const k of [-1, 1]) pane(b.x + s * (b.w / 2 + 0.03), b.z + k * b.d * 0.25, 0.08, 1, y, s, 0);
      }
      if (k > 0.55) for (let v = -b.w / 2 + 0.8; v < b.w / 2 - 0.4; v += 1.5) block({ x: b.x + v, z: z + s * 0.1, w: 0.2, d: 0.32, h: 0.2, y: top - 0.62, color: "#5d4230" });
      // The side walls: a poster, a painted advert or bare brick where the plaster has gone
      const x = b.x + s * (b.w / 2 + 0.05), what = spot(b.z, b.x, s); if (!open(x + s * 0.3, y1, b.z)) continue;
      if (what > 0.86 && b.d > 11.5) cards(b).wall(x, b.y + 0.6, b.z, s, 0, 2.7, 2.7, "mural");
      else if (what > 0.5) cards(b).wall(x, y1 - 0.25, b.z + (what - 0.7) * 2, s, 0, 0.95, 1.42, `poster${Math.floor(what * 97) % 3}`);
      if (spot(b.z, b.x, s + 5) > 0.45) cards(b).wall(x - s * 0.02, top - 2.1, b.z + (what - 0.5) * b.d * 0.9, s, 0, 2.1, 1.4, what > 0.4 ? "brick" : "brick2");
    }
  }
  // The same for the buildings you can walk into, clear of their doors, shop windows and signs
  for (const r of TOWN.rooms) if (r.h < 7.2) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const len = nx ? r.d : r.w, x0 = r.x + nx * (r.w / 2 + 0.03), z0 = r.z + nz * (r.d / 2 + 0.03), count = Math.floor((len - 1) / 3.6), paint = ["#4f8a86", "#8c4a34", "#5d7a4a"][Math.floor(spot(r.x, r.z) * 3)];
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) * len / count - len / 2, x = x0 + (nx ? 0 : a), z = z0 + (nx ? a : 0), near = (o, d) => Math.abs(o.x - x) < (nx ? 1 : d) && Math.abs(o.z - z) < (nx ? d : 1);
      if (r.doors.some((d) => near(d, 2.9)) || TOWN.glass.some((g) => near(g, 2.9)) || !open(x + nx * 0.4, r.y + 1.6, z + nz * 0.4)) continue;
      if (spot(x, z) > 0.3) { block({ x, z, w: nx ? 0.08 : 1, d: nx ? 1 : 0.08, h: 1, y: r.y + 1.3, color: "#3f5a63" }); cards(r).wall(x + nx * 0.07, r.y + 1.02, z + nz * 0.07, nx, nz, 2.52, 1.56, "shutters", paint); } else cards(r).wall(x + nx * 0.03, r.y + 1.05, z + nz * 0.03, nx, nz, 0.95, 1.42, `poster${Math.floor(spot(z, x) * 3)}`);
    }
  }
  for (const l of TOWN.lamps) {
    if (l.inside) { ALWAYS.push({ x: l.x, z: l.z, w: 0.5, d: 0.5, h: 0.25, y: l.y }); continue; }
    make("lamp", { x: l.x, z: l.z, y: l.floor }); physics.box({ x: l.x, z: l.z, w: 0.16, d: 0.16, h: 4.2, y: l.floor, plain: true, post: true });
    GLASS.push({ x: l.x, z: l.z, w: 0.42, d: 0.42, h: 0.5, y: l.y });
  }
  wild(B, (o) => MAKERS.tuft(o, null, into(brush, o, 60)));
  for (const g of GLASS) into(glass, g, 134).box({ ...g, color: "#ffffff" });

  // The ground, then pavement and tarmac, then the paint. Each layer wins over the one below however far away it is.
  const ground = land(), patches = new Merger(), roads = new Merger(), paint = new Merger();
  const flat = (m, x, z, w, d, color) => m.box({ x, z, w, d, h: 0, y: 0, color }, 1);
  for (const b of TOWN.flats) flat(b.over ? paint : patches, b.x, b.z, b.w, b.d, b.color);
  for (const [x0, z0, x1, z1] of blocks) { // a kerb-side strip all the way round
    const w = x1 - x0 - 10, d = z1 - z0 - 10, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    for (const s of [-1, 1]) { flat(roads, x, z + s * (d / 2 - 2.6), w, 5.2, "#bfa283"); flat(roads, x + s * (w / 2 - 2.6), z, 5.2, d - 10.4, "#bfa283"); }
  }
  for (const s of streets) {
    const x = (s.a.x + s.b.x) / 2, z = (s.a.z + s.b.z) / 2, across = s.a.z === s.b.z, l = Math.abs(s.b.x - s.a.x) + Math.abs(s.b.z - s.a.z), color = s.fast ? "#7b7b7f" : "#8b8988";
    flat(roads, x, z, across ? l - ROAD : ROAD, across ? ROAD : l - ROAD, color);
    for (let k = -l / 2 + 9; k <= l / 2 - 9; k += 6) flat(paint, across ? x + k : x, across ? z : z + k, across ? 2.4 : 0.16, across ? 0.16 : 2.4, "#eee9dc");
    if (s.fast) for (const e of [-1, 1]) flat(paint, across ? x : x + e * 4.7, across ? z + e * 4.7 : z, across ? l - ROAD : 0.14, across ? 0.14 : l - ROAD, "#eee9dc");
  }
  const seen = new Set();
  for (const s of streets) for (const j of [s.a, s.b]) if (!seen.has(j)) { seen.add(j); flat(roads, j.x, j.z, ROAD, ROAD, Math.abs(j.x) === RING || Math.abs(j.z) === RING ? "#7b7b7f" : "#8b8988"); }

  for (const j of seen) if (Math.abs(j.x) < 95 && Math.abs(j.z) < 95) for (const s of streets) if (s.a === j || s.b === j) { // crossings in town
    const o = s.a === j ? s.b : s.a, dx = Math.sign(o.x - j.x), dz = Math.sign(o.z - j.z); for (let k = -4; k <= 4; k += 1.6) flat(paint, j.x + dx * 6.6 + dz * k, j.z + dz * 6.6 + dx * k, dx ? 2.2 : 0.8, dx ? 0.8 : 2.2, "#d9d2c0");
  }
  const map = plaster(), soil = dirt(), solid = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  const panes = new THREE.MeshLambertMaterial({ color: "#5d7a80", emissive: "#ffb65c", emissiveIntensity: 0 });
  const meshes = [...walls.values()].map((m) => m.mesh(solid));
  const layers = [ground, patches, roads, paint].map((m, i) => m.mesh(dirtShade(new THREE.MeshLambertMaterial({ vertexColors: true, map: soil, polygonOffset: true, polygonOffsetFactor: 4 - i, polygonOffsetUnits: (4 - i) * 4 }))));
  layers.forEach((m, i) => { m.renderOrder = 4 - i; }); // last, so the ground behind buildings is never painted
  const inside = new Merger(); for (const g of ALWAYS) inside.box({ ...g, color: "#ffd89a" });
  const lit = [...glass.values()].map((m) => m.mesh(panes)), bulbs = inside.mesh(new THREE.MeshBasicMaterial({ color: "#ffd89a" }));
  const glow = { value: 0 }, art = [...flatwork.values()].map((m) => m.mesh(cut(sheet, glow))), low = [...brush].map(([k, m]) => { const o = m.mesh(cut(sheet, glow)); [o.userData.x, o.userData.z] = k.split(",").map((v) => (+v + 0.5) * 60); return o; });
  for (const m of [...meshes, ...layers, ...lit, ...art, ...low]) m.receiveShadow = true;
  scene.add(...layers, ...meshes, ...art, ...low, ...lit, wires(), bulbs, lake(), storm());
  return { meshes: [...meshes, ...art], low, panes, glow, soil };
}

let card = null;
/** What the painted sheet is drawn with: cut out, seen from both sides, moved by the wind, and glowing at night where it's a sign. */
function cut(map, glow) {
  return card ||= dress(new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), "cards", (s) => {
    s.uniforms.uNight = glow;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float sway; varying float vGlow; uniform float uTime;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = max( 0.0, - sway ); float wind = max( 0.0, sway ) * ( sin( uTime * 1.7 + position.x * 0.6 + position.z * 0.4 ) + 0.5 * sin( uTime * 4.1 + position.z * 1.9 + position.y ) ); transformed.xz += vec2( wind, wind * 0.6 ); transformed.y += wind * 0.3;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow; uniform float uNight;")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize( vNormal );").replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vGlow * uNight;\n#include <opaque_fragment>");
  });
}
/** Scrub, dry grass and agave, thicker outside town. Kept off the roads, the pavements and whatever stands there. */
function wild(B, make) {
  let s = 90217; const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const road = (x, z) => streets.some((r) => { const x0 = Math.min(r.a.x, r.b.x), x1 = Math.max(r.a.x, r.b.x), z0 = Math.min(r.a.z, r.b.z), z1 = Math.max(r.a.z, r.b.z), m = Math.abs(x) < 95 && Math.abs(z) < 95 ? 10.6 : 6.4; return x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m; });
  for (let i = 0, tries = 0; i < 1100 && tries < 9000; tries++) {
    const inner = tries % 3 === 0, r = inner ? 150 : SIZE - 8, x = (next() * 2 - 1) * r, z = (next() * 2 - 1) * r, k = next();
    if (wet(x, z) || road(x, z) || B.some((b) => b.y < 0.5 && Math.abs(b.x - x) < b.w / 2 + 0.5 && Math.abs(b.z - z) < b.d / 2 + 0.5) || TOWN.flats.some((b) => !b.over && Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2 && b.color !== "#8f9659")) continue;
    if (TOWN.rooms.some((b) => Math.abs(b.x - x) < b.w / 2 + 1 && Math.abs(b.z - z) < b.d / 2 + 1)) continue;
    const green = z < -165 || x < -165 ? 1 : 0, kind = k < 0.5 ? "grass" : k < 0.88 ? "scrub" : "agave", size = 0.75 + next() * 0.7; i++;
    make({ x, z, tile: kind, w: (kind === "scrub" ? 2 : 1.1) * size, h: (kind === "scrub" ? 1 : kind === "agave" ? 0.85 : 0.75) * size, color: kind === "agave" ? "#7f9a72" : kind === "grass" ? (green ? "#a8a658" : "#cdb06c") : green ? "#8b9a52" : "#a39a5c" });
  }
}
/** The wires between the poles along the highway. */
function wires() {
  const pos = [], runs = {}; for (const o of TOWN.props) if (o.wire) (runs[o.wire] ||= []).push(o);
  for (const list of Object.values(runs)) { list.sort((a, b) => a.at - b.at); for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], across = a.turn ? [0, 1] : [1, 0]; for (const [w, y] of [[-1.03, 8.13], [1.03, 8.13], [-0.76, 7.43], [0.76, 7.43]]) for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) pos.push(a.x + (b.x - a.x) * t + across[0] * w, y - 4.4 * t * (1 - t), a.z + (b.z - a.z) * t + across[1] * w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2c2624" })); o.name = "wires"; return o;
}

/** The ground itself, coloured by where it is. */
function land() {
  const m = new Merger(), n = 40, k = 2 * (SIZE + 6) / n, at = (i) => i * k - SIZE - 6;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { c.setStyle(`rgb(${landAt(at(i), at(j)).map(Math.round).join(",")})`); m.pos.push(at(i), 0, at(j)); m.nor.push(0, 1, 0); m.uv.push(at(i) / 2, -at(j) / 2); m.col.push(c.r, c.g, c.b); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; m.idx.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
  return m;
}
/** Water, rising gently from the shore to its full depth. */
function lake() {
  const m = new Merger(), rings = 8, n = 48;
  for (let r = 0; r <= rings; r++) for (let i = 0; i <= n; i++) {
    const k = r / rings, t = i / n * Math.PI * 2, x = LAKE.x + Math.cos(t) * LAKE.rx * k, z = LAKE.z + Math.sin(t) * LAKE.rz * k; c.set("#ffffff");
    m.pos.push(x, 0.03 + wet(x, z), z); m.nor.push(0, 1, 0); m.uv.push(x / 2, z / 2); m.col.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; m.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const o = m.mesh(water(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }))); o.name = "lake"; return o;
}

/** Dust hanging in front of the canyon walls. */
function storm() {
  const cv = document.createElement("canvas"); cv.width = 8; cv.height = 64;
  const g = cv.getContext("2d"), f = g.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, "rgba(255,255,255,.95)"); f.addColorStop(0.45, "rgba(255,255,255,.7)"); f.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = f; g.fillRect(0, 0, 8, 64);
  const geo = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (const [r, h] of [[SIZE - 10, 15], [SIZE - 5, 24]]) for (const [x0, z0, x1, z1] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) {
    const b = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, h, z0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#d9a96c", map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = "storm"; return mesh;
}

/** Smooth noise that repeats every n cells; 0 to 1. */
const hash = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(u, v, n, k) {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), e = (t) => t * t * (3 - 2 * t), a = e(x - i), b = e(y - j), at = (p, r) => hash((p % n + n) % n, (r % n + n) % n, k);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
/** A repeating grey picture from a function of (u, v), each 0 to 1. */
function paper(size, shade) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const g = cv.getContext("2d"), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = 255 * shade(x / size, y / size, hash(x, y, 9)), i = (y * size + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
/** Weathered plaster: stains, grain, and faint courses every metre to help the eye judge speed and distance. */
const plaster = () => paper(256, (u, v, r) => {
  const stain = noise(u, v, 4, 1) * 0.5 + noise(u, v, 9, 2) * 0.3 + noise(u * 3 % 1, v, 30, 3) * 0.2, line = Math.min(u * 2 % 1, v * 2 % 1) < 0.012 ? 0.07 : 0;
  return Math.min(1, 0.8 + 0.22 * stain + 0.05 * (r - 0.5) - line - (noise(u, v, 24, 4) > 0.8 ? 0.06 : 0));
});
/** Dry dirt: soft patches, grit and a few stones. */
const dirt = () => paper(256, (u, v, r) => 0.66 + 0.2 * noise(u, v, 5, 5) + 0.12 * noise(u, v, 17, 6) + 0.14 * (noise(u, v, 60, 7) - 0.5) + 0.08 * (r - 0.5) - (noise(u, v, 42, 8) > 0.87 ? 0.14 : 0));
