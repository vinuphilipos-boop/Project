import { TOWN, SIZE, EDGE } from "../world/town.js";
import { streets, blocks, route, ROAD } from "../world/roads.js";
import { landAt, LAKE } from "../world/country.js";
import { S } from "../data/strings.js";
import { view } from "../core/util.js";
import { el } from "./hud.js";

const SCALE = 2.4; // picture points per metre
const COLORS = { player: "#fff", goal: "#ffc247", enemy: "#ff5a36", shop: "#8ff3e6", home: "#ffc247", police: "#4aa3ff", place: "#ffe9bf" };
let sheet = null, small = null;

/** The town from above, drawn once. */
function town() {
  if (sheet) return sheet;
  sheet = document.createElement("canvas"); sheet.width = sheet.height = SIZE * 2 * SCALE;
  const c = sheet.getContext("2d"); c.scale(SCALE, SCALE); c.translate(SIZE, SIZE);
  c.fillStyle = "#8a5a3c"; c.fillRect(-SIZE, -SIZE, 2 * SIZE, 2 * SIZE); for (let z = -EDGE; z < EDGE; z += 8) for (let x = -EDGE; x < EDGE; x += 8) { c.fillStyle = `rgb(${landAt(x + 4, z + 4).map((v) => Math.round(v * 0.82)).join(",")})`; c.fillRect(x, z, 8.3, 8.3); }
  c.fillStyle = "#3f97a3"; c.beginPath(); c.ellipse(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, 0, 0, 7); c.fill();
  c.fillStyle = "#c79a66"; for (const [x0, z0, x1, z1] of blocks) c.fillRect(x0, z0, x1 - x0, z1 - z0);
  for (const b of TOWN.flats) { c.fillStyle = b.color; c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); }
  for (const s of streets) { c.strokeStyle = s.fast ? "#4a3a36" : "#5d4a42"; c.lineWidth = ROAD; c.lineCap = "square"; c.beginPath(); c.moveTo(s.a.x, s.a.z); c.lineTo(s.b.x, s.b.z); c.stroke(); }
  for (const b of [...TOWN.boxes].sort((a, b) => a.y + a.h - b.y - b.h)) {
    if (Math.abs(b.x) > SIZE || Math.abs(b.z) > SIZE || b.w * b.d < 2) continue;
    c.fillStyle = b.color; c.globalAlpha = 0.92; c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); c.globalAlpha = 1;
    if (b.h > 2.5) { c.strokeStyle = "rgba(42,18,11,.55)"; c.lineWidth = 0.5; c.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); }
  }
  return sheet;
}

/** A smaller copy for the corner, which is redrawn many times a second. */
function thumb() {
  if (small) return small;
  small = document.createElement("canvas"); small.width = small.height = SIZE * 2 * 1.5;
  const c = small.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(town(), 0, 0, small.width, small.height); return small;
}

/** Marks differ in shape as well as colour. */
function mark(c, kind, x, y, r) {
  c.save(); c.translate(x, y); c.fillStyle = COLORS[kind]; c.strokeStyle = "#2a120b"; c.lineWidth = r * 0.35; c.lineJoin = "round"; c.beginPath();
  if (kind === "goal") { c.moveTo(0, -r * 1.3); c.lineTo(r, 0); c.lineTo(0, r * 1.3); c.lineTo(-r, 0); c.closePath(); }
  else if (kind === "enemy") { c.moveTo(-r, -r * 0.8); c.lineTo(r, -r * 0.8); c.lineTo(0, r); c.closePath(); }
  else if (kind === "shop") c.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
  else if (kind === "home") { c.moveTo(0, -r * 1.25); c.lineTo(r * 1.15, -r * 0.1); c.lineTo(r * 0.8, -r * 0.1); c.lineTo(r * 0.8, r); c.lineTo(-r * 0.8, r); c.lineTo(-r * 0.8, -r * 0.1); c.lineTo(-r * 1.15, -r * 0.1); c.closePath(); }
  else if (kind === "police") { c.moveTo(-r * 0.9, -r); c.lineTo(r * 0.9, -r); c.lineTo(r * 0.9, r * 0.2); c.lineTo(0, r * 1.15); c.lineTo(-r * 0.9, r * 0.2); c.closePath(); }
  else c.arc(0, 0, r * 0.75, 0, 7);
  c.stroke(); c.fill(); c.restore();
}
function arrow(c, x, y, yaw, r) {
  c.save(); c.translate(x, y); c.rotate(-yaw); c.beginPath(); c.moveTo(0, -r * 1.4); c.lineTo(r, r); c.lineTo(0, r * 0.45); c.lineTo(-r, r); c.closePath();
  c.fillStyle = COLORS.player; c.strokeStyle = "#2a120b"; c.lineWidth = r * 0.35; c.stroke(); c.fill(); c.restore();
}
/** The search area, while the police look for you. */
function area(c, law, [x, y], r) { if (!law.searching) return; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "rgba(74,163,255,.28)"; c.fill(); c.strokeStyle = COLORS.police; c.lineWidth = Math.max(2, r * 0.02); c.stroke(); }
/** Everyone in uniform: on foot, in cars and in the air. */
function* force(g) { for (const t of g.thugs) if (t.cop && !t.dead) yield [t.pos, 0.7]; for (const u of g.law.units) if (u.manned) yield [u.pos, 1]; for (const v of g.vehicles) if (v.police && !v.unit && v.driver && v.driver !== "player") yield [v.pos, 0.9]; if (g.law.heli) yield [g.law.heli.pos, 1.3]; }
const kindOf = (p) => (p.id === "safehouse" ? "home" : p.shop ? "shop" : "place");
function line(c, points, width) {
  if (!points || points.length < 2) return;
  c.lineCap = c.lineJoin = "round";
  for (const [w, color] of [[width * 1.8, "#2a120b"], [width, COLORS.goal]]) { c.lineWidth = w; c.strokeStyle = color; c.beginPath(); points.forEach((p, i) => (i ? c.lineTo(p.x, p.z) : c.moveTo(p.x, p.z))); c.stroke(); }
}

/** The round map in the corner. Turns with the camera. */
export class MiniMap {
  constructor(game, root) {
    this.g = game; this.el = el("div", "map", undefined, root); this.cv = el("canvas", "", undefined, this.el); this.c = this.cv.getContext("2d");
    this.el.setAttribute("role", "img"); this.el.setAttribute("aria-label", S.map.title);
    this.wait = 0; this.routeT = 0; this.range = 55; this.goal = null; this.path = null;
  }
  set(goal) { this.goal = goal; this.routeT = 0; this.path = null; if (goal) this.find(); }
  find() { this.path = route(this.g.player.car ? this.g.player.car.pos : this.g.player.pos, this.goal); }
  update(real) {
    const g = this.g, p = g.player, goal = this.goal;
    if (goal) {
      if (Math.hypot(goal.x - p.pos.x, goal.z - p.pos.z) < 9) { this.set(null); g.hud.message(S.map.arrived); }
      else if ((this.routeT -= real) <= 0) { this.routeT = 1; this.find(); }
    }
    if ((this.wait -= real) > 0) return;
    this.wait = 1 / (g.quality.name === "budget" ? 12 : 24);
    const size = this.cv.clientWidth; if (!size) return;
    const dpr = Math.min(2, devicePixelRatio), px = Math.round(size * dpr), c = this.c;
    if (this.cv.width !== px) this.cv.width = this.cv.height = px;
    this.range += ((p.car ? 90 : 55) - this.range) * 0.08;
    const k = px / 2 / this.range, x = p.view.x, z = p.view.z, yaw = g.cam.yaw, co = Math.cos(yaw), si = Math.sin(yaw), at = (o) => { const a = o.x - x, b = o.z - z; return [(a * co - b * si) * k, (a * si + b * co) * k]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#8a5a3c"; c.fillRect(0, 0, px, px);
    c.setTransform(k * co, k * si, -k * si, k * co, px / 2 - (x * co - z * si) * k, px / 2 - (x * si + z * co) * k);
    c.drawImage(thumb(), -SIZE, -SIZE, 2 * SIZE, 2 * SIZE);
    line(c, this.path, 3.2);
    c.setTransform(1, 0, 0, 1, px / 2, px / 2);
    const r = 5 * dpr, rim = px / 2 - r * 1.7, law = g.law;
    area(c, law, at(law.known), law.radius * k);
    for (const q of TOWN.places) { c.globalAlpha = law.closed && (q.shop || q.id === "safehouse") ? 0.35 : 1; const [a, b] = at(q); if (Math.hypot(a, b) < rim) mark(c, kindOf(q), a, b, r); else if (q.id === "safehouse") { const l = Math.hypot(a, b); mark(c, "home", a / l * rim, b / l * rim, r * 0.8); } }
    c.globalAlpha = 1;
    for (const [o, n] of force(g)) { const [a, b] = at(o), l = Math.hypot(a, b); if (l < rim || law.stars) { const s = Math.min(1, rim / (l || 1)); mark(c, "police", a * s, b * s, r * n); } }
    for (const t of g.thugs) if (!t.dead && !t.cop) { const [a, b] = at(t.pos), l = Math.hypot(a, b), s = Math.min(1, rim / (l || 1)); mark(c, "enemy", a * s, b * s, r * 0.8); }
    if (goal) { const [a, b] = at(goal), l = Math.hypot(a, b), s = Math.min(1, rim / (l || 1)); mark(c, "goal", a * s, b * s, r * 1.15); }
    arrow(c, 0, 0, (p.car ? p.car.yaw : p.viewYaw) - yaw, r * 1.1);
  }
}

/** The full map: tap or click to place a marker. */
export function fullMap(g, box, changed) {
  const cv = el("canvas", "bigmap", undefined, box), c = cv.getContext("2d"), px = Math.round(Math.min(900, Math.max(600, Math.min(view.w, view.h) * Math.min(2, devicePixelRatio))));
  cv.width = cv.height = px; cv.setAttribute("aria-label", S.map.title); cv.setAttribute("role", "img");
  const k = px / (2 * SIZE), at = (p) => [(p.x + SIZE) * k, (p.z + SIZE) * k];
  const draw = () => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(town(), 0, 0, px, px);
    c.setTransform(k, 0, 0, k, px / 2, px / 2); line(c, g.hud.map.path, 3); c.setTransform(1, 0, 0, 1, 0, 0);
    const r = px / 75;
    c.font = `${Math.round(px / 34)}px Haettenschweiler, "Arial Narrow Bold", Impact, sans-serif`; c.textAlign = "center"; c.lineWidth = px / 130; c.strokeStyle = "#2a120b"; c.lineJoin = "round";
    area(c, g.law, at(g.law.known), g.law.radius * k);
    for (const q of TOWN.places) { const [x, y] = at(q), t = S.map.places[q.id]; c.globalAlpha = g.law.closed && (q.shop || q.id === "safehouse") ? 0.4 : 1; mark(c, kindOf(q), x, y, r); c.lineWidth = px / 130; c.strokeStyle = "#2a120b"; const ty = y + r * (q.below ? 3.2 : -1.7); c.strokeText(t, x, ty); c.fillStyle = "#ffe9bf"; c.fillText(t, x, ty); }
    c.globalAlpha = 1;
    for (const t of g.thugs) if (!t.dead && !t.cop) mark(c, "enemy", ...at(t.pos), r * 0.8);
    for (const [o, n] of force(g)) mark(c, "police", ...at(o), r * n);
    const goal = g.hud.map.goal; if (goal) mark(c, "goal", ...at(goal), r * 1.4);
    arrow(c, ...at(g.player.pos), g.player.car ? g.player.car.yaw : g.player.yaw, r * 1.3);
  };
  cv.addEventListener("click", (e) => {
    const b = cv.getBoundingClientRect(), lim = (n) => Math.max(-EDGE + 4, Math.min(EDGE - 4, n * 2 * SIZE - SIZE));
    const at = { x: lim((e.clientX - b.left) / b.width), z: lim((e.clientY - b.top) / b.height) }, far = (q) => Math.hypot(q.x - at.x, q.z - at.z), q = TOWN.places.reduce((m, o) => (far(o) < far(m) ? o : m));
    g.hud.map.set(far(q) < 11 ? { ...(q.door || at), id: q.id } : at); draw(); changed(); // a place means its door
  });
  draw();
  return draw;
}
