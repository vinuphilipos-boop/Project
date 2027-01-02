import { view } from "../core/util.js";
import { el } from "./hud.js";
import { S } from "../data/strings.js";
import { settings } from "../core/settings.js";

const LOOK = 0.0052;

/** Left thumb moves, right thumb looks, buttons do the rest. */
export class Touch {
  constructor(game, root) {
    this.g = game;
    this.root = el("div", "touch", undefined, root);
    this.stick = el("div", "stick", undefined, this.root); this.knob = el("i", "", undefined, this.stick);
    this.pad = el("div", "pad", undefined, this.root);
    this.buttons = {};
    for (const [name, label] of [["fire", S.btn.fire], ["jump", S.btn.jump], ["dive", S.btn.dive], ["roll", S.btn.roll], ["melee", S.punch], ["next", S.btn.weapon], ["rewind", S.btn.rewind]])
      this.button(name, label);
    for (const [name, label, act] of [["gas", S.btn.gas], ["rev", S.btn.rev], ["hand", S.btn.hand, "jump"], ["exit", S.btn.exit, "use"]]) this.button(name, label, act);
    this.pauseBtn = el("button", "b pause", undefined, this.root);
    this.pauseBtn.setAttribute("aria-label", S.btn.pause);
    this.pauseBtn.addEventListener("click", () => game.pause());
    this.move = null; this.looks = new Map();
    this.root.addEventListener("pointerdown", (e) => this.down(e));
    addEventListener("pointermove", (e) => this.moved(e), { passive: true });
    for (const t of ["pointerup", "pointercancel"]) addEventListener(t, (e) => this.up(e));
    this.layout();
  }
  button(name, label, act = name) {
    const b = el("button", `b ${name}`, label, this.pad);
    b.dataset.a = act; b.tabIndex = -1;
    this.buttons[name] = b;
  }
  /** The one button whose job depends on what's nearby. */
  context(what) {
    const b = this.buttons.melee;
    b.textContent = { takedown: S.takedown, enter: S.getIn, shop: S.shop.enter, free: S.law.breakFree, ...S.heist.btn }[what] || S.punch;
    b.dataset.a = ["enter", "shop", "free", "smash", "vault"].includes(what) ? "use" : "melee";
    b.classList.toggle("hot", !!what);
  }
  driving(on, fast, flip) {
    this.root.classList.toggle("driving", on);
    this.buttons.exit.textContent = fast ? S.leap : S.btn.exit; this.buttons.exit.classList.toggle("hot", fast);
    this.buttons.hand.textContent = flip ? S.flip : S.btn.hand; this.buttons.hand.classList.toggle("hot", flip);
  }
  layout() {
    // Short screens get smaller buttons, and the cluster never grows into the status at the top
    this.scale = Math.min(settings.size * Math.min(1.15, Math.max(0.84, view.h / 360)), (view.h - 76) / 257);
    this.root.style.setProperty("--size", this.scale);
    this.root.parentElement.classList.toggle("mirror", settings.mirror);
  }
  down(e) {
    if (this.g.mode !== "play" || this.g.kind === "perf" || e.target === this.pauseBtn) return;
    e.preventDefault();
    const b = e.target.closest?.(".b"), a = b?.dataset.a;
    if (a) {
      this.g.input.press(a);
      b.classList.add("on");
      // Every button can also be dragged to look, so firing never locks the camera
      this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, a, b });
      return;
    }
    const m = this.g.hud.map.el.getBoundingClientRect();
    if (m.width && Math.hypot(e.clientX - m.x - m.width / 2, e.clientY - m.y - m.height / 2) < m.width / 2) return this.g.openMap();
    const left = e.clientX < view.w * 0.42;
    if (left !== settings.mirror && !this.move) {
      this.move = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.stick.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.stick.classList.add("on"); this.knob.style.transform = "";
    } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  moved(e) {
    const I = this.g.input;
    if (this.move?.id === e.pointerId) {
      const R = 52 * this.scale;
      let x = e.clientX - this.move.x, y = e.clientY - this.move.y;
      const l = Math.hypot(x, y);
      if (l > R) { x *= R / l; y *= R / l; }
      this.knob.style.transform = `translate(${x}px, ${y}px)`;
      const k = l < 8 ? 0 : 1;
      I.stick.x = x / R * k; I.stick.y = -y / R * k;
      I.stick.sprint = l > R * 0.94;
      this.stick.classList.toggle("sprint", I.stick.sprint);
      return;
    }
    const d = this.looks.get(e.pointerId);
    if (!d) return;
    I.lookX += (e.clientX - d.x) * LOOK * settings.sens; I.lookY += (e.clientY - d.y) * LOOK * settings.sens;
    d.x = e.clientX; d.y = e.clientY;
  }
  up(e) {
    const I = this.g.input;
    if (this.move?.id === e.pointerId) { this.move = null; I.stick.x = I.stick.y = 0; I.stick.sprint = false; this.stick.classList.remove("on", "sprint"); return; }
    const d = this.looks.get(e.pointerId);
    if (!d) return;
    this.looks.delete(e.pointerId);
    if (d.a && ![...this.looks.values()].some((o) => o.a === d.a)) { I.release(d.a); }
    d.b?.classList.remove("on");
  }
  clear() {
    this.move = null; this.looks.clear(); this.stick.classList.remove("on", "sprint");
    for (const b of Object.values(this.buttons)) b.classList.remove("on");
  }
}
