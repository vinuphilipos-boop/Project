import * as THREE from "three";

// Bodywork as boxes: [x, y, z, w, h, d, colour, shape, loose]. Forward is -Z; y 0 is the middle of the hull.
// "paint" takes the vehicle's own colour. Loose panels shift and tilt as damage builds.
const DARK = "#2b2a2c", TRIM = "#8f8a80", SEAT = "#5a3b2b", LAMP = "#fff1c0", TAIL = "#b3261a", GLASS = "#9fc4c4";
const SEDAN = [
  [0, 0, 0, 1.8, 0.46, 4.3, "paint", 0, 0.1],
  [0, 0.3, -1.42, 1.66, 0.2, 1.4, "paint", 1, 1], [0, 0.3, 1.62, 1.66, 0.2, 1, "paint", 1, 0.8],
  [0, 0.98, 0.25, 1.42, 0.07, 1.5, "paint", 0, 0.4],
  [-0.7, 0.62, -0.58, 0.07, 0.74, 0.07, "paint"], [0.7, 0.62, -0.58, 0.07, 0.74, 0.07, "paint"],
  [-0.7, 0.62, 1.05, 0.07, 0.74, 0.1, "paint"], [0.7, 0.62, 1.05, 0.07, 0.74, 0.1, "paint"],
  [0, 0.42, -0.72, 1.45, 0.3, 0.05, GLASS, 0, 0.6], [0, 0.55, 1.1, 1.35, 0.45, 0.05, GLASS, 0, 0.6],
  [-0.38, 0.38, 0.5, 0.5, 0.6, 0.14, SEAT], [0.38, 0.38, 0.5, 0.5, 0.6, 0.14, SEAT],
  [0, -0.12, -2.18, 1.84, 0.2, 0.18, TRIM, 0, 1.6], [0, -0.12, 2.18, 1.84, 0.2, 0.18, TRIM, 0, 1.6],
  [-0.64, 0.1, -2.16, 0.34, 0.16, 0.06, LAMP], [0.64, 0.1, -2.16, 0.34, 0.16, 0.06, LAMP],
  [-0.66, 0.1, 2.16, 0.34, 0.14, 0.06, TAIL], [0.66, 0.1, 2.16, 0.34, 0.14, 0.06, TAIL], [0, 0.08, -2.16, 0.8, 0.18, 0.05, DARK],
];
const PICKUP = [
  [0, 0, 0, 2, 0.55, 5, "paint", 0, 0.1],
  [0, 0.4, -1.75, 1.85, 0.32, 1.45, "paint", 1, 1],
  [0, 1.24, -0.15, 1.6, 0.08, 1.35, "paint", 0, 0.4],
  [-0.78, 0.78, -0.88, 0.09, 0.9, 0.08, "paint"], [0.78, 0.78, -0.88, 0.09, 0.9, 0.08, "paint"],
  [-0.78, 0.78, 0.5, 0.09, 0.9, 0.1, "paint"], [0.78, 0.78, 0.5, 0.09, 0.9, 0.1, "paint"],
  [0, 0.6, -1.0, 1.6, 0.4, 0.05, GLASS, 0, 0.6], [0, 0.55, 0.55, 1.6, 0.6, 0.08, "paint"],
  [0, 0.5, 0.25, 1.5, 0.6, 0.16, SEAT],
  [-0.93, 0.45, 1.5, 0.1, 0.4, 1.9, "paint", 0, 0.7], [0.93, 0.45, 1.5, 0.1, 0.4, 1.9, "paint", 0, 0.7], [0, 0.45, 2.45, 1.95, 0.4, 0.1, "paint", 0, 1.4],
  [0, -0.12, -2.55, 2.05, 0.3, 0.2, DARK, 0, 1.6], [0, -0.16, 2.55, 2.05, 0.2, 0.16, DARK, 0, 1.6],
  [-0.72, 0.16, -2.51, 0.32, 0.22, 0.06, LAMP], [0.72, 0.16, -2.51, 0.32, 0.22, 0.06, LAMP],
  [-0.86, 0.1, 2.51, 0.18, 0.26, 0.06, TAIL], [0.86, 0.1, 2.51, 0.18, 0.26, 0.06, TAIL], [0, 0.14, -2.51, 0.95, 0.26, 0.05, TRIM],
];
const WHITE = "#ece5d3";
const CRUISER = [...SEDAN,
  [-0.89, 0.02, 0.2, 0.06, 0.34, 1.7, WHITE, 0, 0.5], [0.89, 0.02, 0.2, 0.06, 0.34, 1.7, WHITE, 0, 0.5], [0, 1.0, 0.25, 1.43, 0.06, 1.2, WHITE, 0, 0.4],
  [0, 1.1, 0.25, 1.2, 0.12, 0.3, DARK], [0, 0.08, -2.3, 1.1, 0.42, 0.1, DARK],
];
const VAN = [
  [0, 0, 0, 2.3, 0.75, 5.8, "paint", 0, 0.1], [0, 1.05, 0.75, 2.2, 1.4, 4.2, "paint", 0, 0.15], [0, 0.78, -2, 2.1, 0.85, 1.3, "paint", 1, 0.3],
  [0, 0.85, -2.5, 1.7, 0.45, 0.2, GLASS, 0, 0.4], [-1.12, 0.95, 0.9, 0.05, 0.3, 3.4, WHITE, 0, 0.3], [1.12, 0.95, 0.9, 0.05, 0.3, 3.4, WHITE, 0, 0.3],
  [0, 1.82, 0.25, 1.3, 0.14, 0.34, DARK], [0, -0.05, -3, 2.3, 0.55, 0.24, DARK, 0, 1], [0, -0.1, 2.95, 2.2, 0.3, 0.16, DARK, 0, 1],
  [-0.85, 0.2, -2.92, 0.34, 0.2, 0.06, LAMP], [0.85, 0.2, -2.92, 0.34, 0.2, 0.06, LAMP], [-0.95, 0.15, 2.92, 0.2, 0.26, 0.06, TAIL], [0.95, 0.15, 2.92, 0.2, 0.26, 0.06, TAIL],
];
const BIKE = [
  [0, 0.02, 0.05, 0.26, 0.34, 0.75, DARK], [0, 0.32, -0.18, 0.3, 0.24, 0.55, "paint", 1, 1], [0, 0.28, 0.42, 0.28, 0.1, 0.75, SEAT, 0, 1],
  [-0.1, 0.12, -0.66, 0.05, 0.72, 0.07, TRIM], [0.1, 0.12, -0.66, 0.05, 0.72, 0.07, TRIM], [0, 0.5, -0.58, 0.78, 0.05, 0.06, DARK],
  [0, 0.38, -0.72, 0.2, 0.2, 0.12, LAMP], [0, 0.12, 0.84, 0.2, 0.06, 0.5, "paint", 0, 1.4], [0, 0.22, 1.0, 0.14, 0.08, 0.05, TAIL], [0.2, -0.14, 0.45, 0.09, 0.09, 0.85, TRIM, 0, 1.2],
];
const one = new THREE.Quaternion();
const build = (list) => list.map(([x, y, z, w, h, d, color, shape = 0, loose = 0], i) => ({
  pos: new THREE.Vector3(x, y, z), size: new THREE.Vector3(w, h, d), color: color === "paint" ? null : new THREE.Color(color), shape, loose,
  // a fixed wonky direction for each panel, so dents look the same from frame to frame
  bend: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(i * 7.1) * 0.22, Math.sin(i * 3.7) * 0.16, Math.sin(i * 5.3) * 0.24)),
  shift: new THREE.Vector3(Math.sin(i * 2.3) * 0.06, -0.05 - Math.abs(Math.sin(i * 1.9)) * 0.08, Math.sin(i * 4.1) * 0.08), rest: one,
}));
export const MODELS = { sedan: build(SEDAN), pickup: build(PICKUP), bike: build(BIKE), cruiser: build(CRUISER), van: build(VAN) };
export const PAINTS = ["#c9412f", "#e0a72e", "#3f8f86", "#e8dcc0", "#5b7fa6", "#8a5a9a", "#6f8f4e", "#43474d"].map((c) => new THREE.Color(c));
export const TYRE = new THREE.Color("#1f1c1c"), HUB = new THREE.Color("#b9b2a2"), BURNT = new THREE.Color("#241d1a");

/** A box whose top is narrower, for bonnets and tanks. */
export function taperGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.84); p.setZ(i, p.getZ(i) * 0.8); }
  g.computeVertexNormals();
  return g;
}
export const wheelGeometry = () => new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2);
