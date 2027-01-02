import { view } from "../core/util.js";
import * as THREE from "three";
import { S } from "../data/strings.js";
import { T } from "../data/tuning.js";
import { settings } from "../core/settings.js";
import { MiniMap } from "./map.js";
import { clock } from "../world/heists.js";

export const el = (tag, cls, text, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};
const v = new THREE.Vector3();

/** Everything drawn over the game. Only touches the page when a value changes. */
export class Hud {
  constructor(game, root) {
    this.g = game; this.seen = {};
    this.hurtEl = el("div", "hurt", undefined, root); this.slowEl = el("div", "slowfx", undefined, root); this.dustEl = el("div", "dust", undefined, root);
    this.root = el("div", "hud", undefined, root);
    const bars = el("div", "bars", undefined, this.root);
    const bar = (cls, label) => {
      const b = el("div", `bar ${cls}`, undefined, bars);
      el("span", "label", label, b);
      const track = el("div", "track", undefined, b);
      b.setAttribute("role", "img");
      return { b, fill: el("i", "", undefined, track), num: el("b", "", "", b), label };
    };
    this.health = bar("health", S.health); this.slow = bar("slow", S.slowmo);
    this.pips = Array.from({ length: T.rewind.max }, () => el("i", "pip", undefined, this.slow.num));
    this.tape = el("div", "tape", undefined, this.root); el("b", "", S.rewinding, this.tape); this.tapeBar = el("i", "", undefined, el("div", "track", undefined, this.tape));
    this.offer = el("div", "offer", "", this.root); this.offer.setAttribute("role", "status");
    this.gun = el("div", "gun", undefined, this.root);
    this.ammo = el("div", "ammo", "", this.gun); this.gunName = el("div", "name", "", this.gun);
    this.top = el("div", "top", undefined, this.root);
    this.wave = el("span", "wave", "", this.top); this.cash = el("span", "cash", "$0", this.top); this.loot = el("span", "loot", "", this.top);
    this.cell = el("div", "cell", "", this.root); this.cell.setAttribute("role", "status");
    this.stars = el("div", "stars", undefined, this.root); this.stars.setAttribute("role", "img"); this.star = Array.from({ length: 5 }, () => el("i", "", undefined, this.stars)); this.hunt = el("b", "", undefined, this.stars);
    this.cuff = el("div", "cuff", undefined, this.root); this.cuffText = el("span", "", "", this.cuff); this.cuffBar = el("i", "", undefined, el("div", "track", undefined, this.cuff));
    this.combo = el("div", "combo", undefined, this.root);
    this.mult = el("div", "mult", "", this.combo); this.pts = el("div", "pts", "", this.combo);
    this.timer = el("i", "", undefined, el("div", "timer", undefined, this.combo));
    this.acts = el("div", "acts", undefined, this.combo);
    this.say = el("div", "say", "", this.root); this.say.setAttribute("role", "status");
    this.cross = el("div", "cross", undefined, this.root);
    this.locks = [0, 1].map(() => el("div", "lock", undefined, this.root));
    this.arrows = [0, 1, 2, 3].map(() => el("div", "arrow", undefined, this.root));
    this.speedo = el("div", "speedo", undefined, this.root); this.kmh = el("b", "", "0", this.speedo); el("span", "", S.kmh, this.speedo);
    this.hull = el("i", "", undefined, el("div", "track", undefined, this.speedo));
    this.map = new MiniMap(game, this.root);
    this.fps = el("div", "fps", "", this.root);
    this.tip = el("div", "tip", "", this.root);
    this.list = el("ul", "moves", undefined, this.root);
    this.reset();
  }
  reset() {
    this.hurtT = 0; this.sayT = 0; this.acts.replaceChildren(); this.say.textContent = "";
    this.done = new Set(); this.fromT = 0;
    this.list.hidden = !this.g.practice; this.map.el.hidden = !!this.g.practice;
    this.list.replaceChildren();
    if (this.g.practice) for (const k in S.moves) {
      const li = el("li", "", undefined, this.list); li.dataset.k = k;
      el("b", "", S.moves[k], li); el("span", "", (this.g.input.touch ? S.touchKeys : S.keys)[k], li);
    }
  }
  did(k) {
    if (!this.g.practice || this.done.has(k) || !S.moves[k]) return;
    this.done.add(k);
    this.list.querySelector(`[data-k="${k}"]`)?.classList.add("done");
    if (this.done.size === Object.keys(S.moves).length) this.message(S.practiceDone);
  }
  set(k, value, fn) { if (this.seen[k] !== value) { this.seen[k] = value; fn(value); } }
  message(t) { this.say.textContent = t; this.sayT = 2.4; this.say.classList.add("on"); }
  act(name, pts) {
    const e = el("div", "act", undefined, this.acts);
    el("span", "", S.acts[name], e); el("b", "", `+${pts}`, e);
    while (this.acts.children.length > 4) this.acts.firstChild.remove();
    setTimeout(() => e.remove(), 1900);
  }
  hurt(amount, from) { this.hurtT = 1; if (from) { this.from = { x: from.x, z: from.z }; this.fromT = 0.9; } }

  rewinding(on) {
    this.root.parentElement.classList.toggle("rewinding", on);
    this.acts.replaceChildren(); this.say.classList.remove("on"); this.sayT = 0; this.fromT = this.hurtT = 0;
  }

  place(node, p) {
    v.copy(p).project(this.g.cam.cam);
    const on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
    node.style.display = on ? "block" : "none";
    if (on) node.style.transform = `translate(${((v.x + 1) / 2 * view.w).toFixed(1)}px, ${((1 - v.y) / 2 * view.h).toFixed(1)}px)`;
    return on;
  }

  update(real) {
    const g = this.g, p = g.player, w = g.weapons, c = g.combo;
    this.set("hp", Math.ceil(p.health), (n) => { this.health.fill.style.transform = `scaleX(${n / T.player.health})`; this.health.num.textContent = n; this.health.b.classList.toggle("low", n <= 30); this.health.b.setAttribute("aria-label", `${S.health} ${n}`); });
    this.set("sm", Math.round(g.slow.meter * 20), (n) => { this.slow.fill.style.transform = `scaleX(${n / 20 / T.slowmo.meter})`; });
    if (!this.map.el.hidden) this.map.update(real);
    this.set("dust", Math.round(Math.min(1, g.dust) * 20), (n) => { this.dustEl.style.opacity = n / 20; });
    const rw = g.rewind, offer = p.dead && rw.ready ? Math.ceil(g.overT) : 0;
    this.set("tokens", rw.tokens, (n) => { this.pips.forEach((e, i) => e.classList.toggle("on", i < n)); this.slow.b.setAttribute("aria-label", `${S.slowmo}. ${S.rewinds(n)}`); });
    this.set("canRewind", rw.ready || rw.active, (on) => g.touch.buttons.rewind.classList.toggle("off", !on));
    this.set("offer", offer, (n) => { this.offer.textContent = n ? S.rewindOffer(g.input.touch ? S.rewindTouch : S.rewindKey, n) : ""; g.touch.buttons.rewind.classList.toggle("hot", n > 0); });
    if (rw.active) this.tapeBar.style.transform = `scaleX(${rw.left.toFixed(3)})`;
    this.set("slowOn", g.slow.active, (on) => { this.slowEl.classList.toggle("on", on); this.slow.b.classList.toggle("on", on); });
    const law = g.law;
    this.set("stars", law.stars, (n) => { this.stars.classList.toggle("on", n > 0); this.star.forEach((e, i) => e.classList.toggle("on", i < n)); this.stars.setAttribute("aria-label", n ? S.law.stars(n) : S.law.clear); });
    this.set("hunt", law.searching, (on) => this.stars.classList.toggle("search", on));
    if (law.stars) this.set("left", Math.round(law.left / law.time * 50), (n) => { this.hunt.style.transform = `scaleX(${Math.max(0, n) / 50})`; });
    this.set("held", p.state === "held", (on) => { this.cuff.classList.toggle("on", on); if (on) this.cuffText.textContent = S.law.free(g.input.touch ? S.law.freeTouch : S.law.freeKey); });
    if (p.state === "held") this.cuffBar.style.transform = `scaleX(${Math.min(1, law.cuff / T.law.arrest.time).toFixed(3)})`;
    const ammo = w.current === "fists" ? "" : w.reloading > 0 ? S.reloading : w.current === "shotgun" ? `${w.mag.shotgun} / ${w.reserve}` : `${w.mag.pistols}`;
    this.set("ammo", ammo, (t) => { this.ammo.textContent = t; });
    this.set("gun", w.current, (n) => { this.gunName.textContent = S.weapons[n]; });
    this.set("wave", g.kind === "waves" ? g.wave : 0, (n) => { this.wave.textContent = n ? S.wave(n) : ""; });
    this.set("cash", c.cash + g.pocket, (n) => { this.cash.textContent = `$${n}`; });
    const H = g.heists; this.set("loot", [H.worth ? S.heist.carry(H.worth) : "", H.bombs ? S.heist.bombs(H.bombs) : ""].filter(Boolean).join("   "), (t) => { this.loot.textContent = t; });
    this.set("cell", g.jail > 0 ? S.law.left(clock(g.jail)) : "", (t) => { this.cell.textContent = t; this.cell.classList.toggle("on", !!t); });
    this.set("combo", c.points, (n) => { this.combo.classList.toggle("on", n > 0); this.pts.textContent = n.toLocaleString("en"); this.mult.textContent = `x${c.mult}`; });
    if (c.points) this.timer.style.transform = `scaleX(${Math.max(0, c.time / T.combo.window).toFixed(2)})`;
    if (this.sayT > 0 && (this.sayT -= real) <= 0) this.say.classList.remove("on");
    this.hurtT = Math.max(0, this.hurtT - real * 1.6);
    this.set("hurt", Math.round(this.hurtT * 20), (n) => { this.hurtEl.style.opacity = n / 20; });

    const locks = [0, 1].map((i) => w.aiming || g.input.touch || p.car ? w.locks[i] : null);
    if (locks[1] === locks[0]) locks[1] = null;
    for (const i of [0, 1]) if (locks[i] && !locks[i].dead && !locks[i].gone) this.place(this.locks[i], locks[i].chest(v.clone())); else this.locks[i].style.display = "none";
    this.set("cross", p.dead || !!p.car || w.current === "fists", (off) => { this.cross.style.display = off ? "none" : "block"; });

    // Arrows at the edge: someone out of view is about to shoot, or just did
    let n = 0;
    const arrow = (at, hit) => {
      if (n > 3) return;
      const a = Math.atan2(-(at.x - p.pos.x), -(at.z - p.pos.z)) - g.cam.yaw, e = this.arrows[n++];
      const r = Math.min(view.w, view.h) * 0.3;
      e.style.display = "block"; e.classList.toggle("hit", hit);
      e.style.transform = `translate(${view.w / 2 - Math.sin(a) * r}px, ${view.h / 2 - Math.cos(a) * r}px) rotate(${-a}rad)`;
    };
    if ((this.fromT -= real) > 0) arrow(this.from, true);
    for (const t of [...g.thugs, ...g.gunners()]) if (t.firing && !t.dead && (!t.foe || t.foe === p)) {
      v.copy(t.pos); v.y += 1; v.project(g.cam.cam);
      if (v.z >= 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) arrow(t.pos, false);
    }
    for (let i = n; i < 4; i++) this.arrows[i].style.display = "none";

    const car = p.car;
    this.set("speed", car ? car.kmh : -1, (n) => { this.speedo.classList.toggle("on", n >= 0); if (n >= 0) this.kmh.textContent = n; });
    if (car) this.set("hull", Math.round(car.health), (n) => { this.hull.style.transform = `scaleX(${n / 100})`; this.hull.classList.toggle("low", n < T.driving.smoke); });
    const fast = !!car && Math.hypot(car.vel.x, car.vel.z) > T.driving.leapSpeed;
    this.set("driving", car && !p.dead ? `on${fast}${car.canRight}` : "", (v) => { g.touch.driving(!!v, fast, !!car?.canRight); });
    this.set("fps", settings.fps ? Math.round(g.quality.fps) : 0, (n) => { this.fps.textContent = n ? `${n} fps` : ""; });

    // One prompt at a time: what the action key would do here
    const e = p.finishable(), near = e ? null : p.nearCar();
    const till = !e && g.shops.near, rob = !e && H.near;
    this.set("near", p.state === "held" ? "free" : till ? "shop" : rob ? rob.what : e ? "takedown" : near ? "enter" : "", (what) => g.touch.context(what));
    const tip = e ? ["V", S.takedown, v.set(e.view.x, e.view.y + 2.1, e.view.z).clone()] : till ? ["E", S.shop.enter, v.set(till.keeper.x, 2.2, till.keeper.z).clone()] : rob ? ["E", rob.tip, v.set(rob.at.x, rob.at.y, rob.at.z).clone()] : near ? ["E", S.getIn, v.set(near.view.x, near.view.y + 1.6, near.view.z).clone()]
      : car?.burn > 0 ? ["E", S.getOut, car.view.clone()] : car?.canRight ? ["Space", S.flip, car.view.clone()] : null;
    if (tip && !g.input.touch && this.place(this.tip, tip[2])) this.set("tip", tip[1], () => { this.tip.replaceChildren(el("kbd", "", tip[0]), ` ${tip[1]}`); });
    else this.tip.style.display = "none";
  }
}
