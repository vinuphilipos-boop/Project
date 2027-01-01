import { T } from "../data/tuning.js";

// Keys by position (e.code), so other keyboard layouts work. Ctrl is never used: Ctrl+W closes the tab.
export const BINDINGS = {
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  ShiftLeft: "sprint", ShiftRight: "sprint", Space: "jump", KeyC: "dive", KeyQ: "roll", KeyV: "melee", KeyE: "use",
  KeyR: "reload", KeyT: "rewind", Digit1: "weapon1", Digit2: "weapon2", Digit3: "weapon3",
};

/** Turns keyboard, mouse and touch into one set of actions. */
export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Map(); // action -> real time it was pressed, so an early press still counts
    this.stick = { x: 0, y: 0, sprint: false };
    this.lookX = 0;
    this.lookY = 0;
    this.touch = matchMedia("(pointer: coarse)").matches;
    this.now = 0;
    this.muted = false; // during a cutscene: what is held still counts afterwards
  }
  press(a) { this.held.add(a); this.pressed.set(a, this.now); }
  release(a) { this.held.delete(a); }
  is(a) { return !this.muted && this.held.has(a); }
  /** True once per press, if it happened within the buffer. */
  take(a) {
    if (this.muted) return false;
    const t = this.pressed.get(a);
    if (t === undefined) return false;
    this.pressed.delete(a);
    return this.now - t <= T.player.buffer;
  }
  peek(a) { const t = this.pressed.get(a); return t !== undefined && this.now - t <= T.player.buffer; }
  clear() {
    this.held.clear(); this.pressed.clear();
    this.stick.x = this.stick.y = 0; this.stick.sprint = false;
    this.lookX = this.lookY = 0;
  }
  /** Right/forward, length 0..1 */
  move() {
    if (this.muted) return { x: 0, y: 0 };
    let x = (this.is("right") ? 1 : 0) - (this.is("left") ? 1 : 0) + this.stick.x;
    let y = (this.is("up") ? 1 : 0) - (this.is("down") ? 1 : 0) + this.stick.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
  sprint() { return this.is("sprint") || !this.muted && this.stick.sprint; }
}
