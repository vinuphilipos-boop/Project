import * as THREE from "three";
import { T } from "../data/tuning.js";
import { S } from "../data/strings.js";
import { TOWN } from "./town.js";
import { Figure, POSES } from "./figure.js";
import { sound } from "../audio/sound.js";

const KEEPERS = {
  guns: { skin: "#8c5a3b", shirt: "#4f5a3c", trim: "#2f2a22", trousers: "#3a3128", hair: "#77706a", hat: "#3a3128", boots: "#1e1712" },
  food: { skin: "#c48a5e", shirt: "#f0e6d2", trim: "#c8331f", trousers: "#2f3a52", hair: "#1d1512", boots: "#33241c" },
  clothes: { skin: "#a86f48", shirt: "#7a3b6b", trim: "#e0a83a", trousers: "#2a2530", hair: "#4a3020", boots: "#1e1712" },
  market: { skin: "#8c5a3b", shirt: "#5f7d45", trim: "#e0a83a", trousers: "#3a3128", hair: "#1d1512", hat: "#d8c08a", boots: "#33241c" },
  bank: { skin: "#c48a5e", shirt: "#e9e4da", trim: "#22242c", trousers: "#22242c", hair: "#77706a", boots: "#0f0f12" },
  jewels: { skin: "#d9a57c", shirt: "#3b2f4f", trim: "#e0a83a", trousers: "#22242c", hair: "#1d1512", boots: "#0f0f12" },
  sheriff: { skin: "#a86f48", shirt: "#23406e", trim: "#e0a83a", trousers: "#1d2c4a", hair: "#4a3020", hat: "#23406e", boots: "#0f0f12" },
};

/** The shops: who's behind the counter, what they sell, and why they might not sell it to you. */
export class Shops {
  constructor(game) {
    this.g = game; this.list = TOWN.places.filter((p) => p.shop); this.staff = [...TOWN.places.filter((p) => p.keeper), { id: "sheriff", keeper: { x: -111, z: -27.5, yaw: -Math.PI / 2 } }]; this.near = null;
    for (const k of this.staff.map((p) => p.id)) KEEPERS[k].fig = new Figure({ role: k, ...KEEPERS[k] });
    this.reset();
  }
  reset() { this.near = null; this.outfit = "red"; this.owned = new Set(["red"]); this.g.player.wear(null); }
  get cash() { return this.g.combo.cash + this.g.pocket; }

  step() {
    const g = this.g, p = g.player;
    this.near = g.kind === "drive" && !p.car && !p.dead && p.state === "move" && this.list.find((s) => Math.hypot(s.till.x - p.pos.x, s.till.z - p.pos.z) < T.shops.reach && p.pos.y < 0.5) || null;
    if (this.near && g.input.take("use")) { if (g.law.closed) g.hud.message(S.shop.closed); else g.openShop(this.near.id); }
  }

  /** What's on the shelf right now. `no` says why an item can't be had. */
  stock(id) {
    const g = this.g, p = g.player, w = g.weapons, K = T.shops, N = S.shop;
    const item = (key, price, no, buy, extra = {}) => ({ key, price, no: no || (price > this.cash ? N.poor(price - this.cash) : ""), buy, name: N.items[key], ...extra });
    if (id === "guns") return K.shells.map(({ key, n, price }) => item(key, price, w.reserve >= T.weapons.shotgun.carry ? N.full : w.reserve + n > T.weapons.shotgun.carry ? N.room : "", () => w.addShells(n))).concat(item("bomb", K.bomb.price, g.heists.bombs >= K.bomb.carry ? N.full : "", () => { g.heists.bombs++; }));
    if (id === "market") { const own = Object.entries(g.heists.loot), sale = (key, name, price) => ({ key, name, price, no: "", sell: true }); return [...(own.length > 1 ? [sale("all", N.all, g.heists.worth)] : []), ...own.map(([k, n]) => sale(k, n > 1 ? `${S.loot[k]} x${n}` : S.loot[k], T.heists.loot[k] * n))]; }
    if (id === "food") return K.food.map(({ key, heal, price }) => item(key, price, p.health >= T.player.health ? N.healthy : "", () => { p.health = Math.min(T.player.health, p.health + heal); }));
    return Object.entries(K.outfits).map(([key, o]) => { const own = this.owned.has(key); return item(key, own ? 0 : o.price, this.outfit === key ? N.wearing : "", () => { this.owned.add(key); this.outfit = key; p.wear(o.look); }, { own, colors: [o.look?.shirt || "#c8372d", o.look?.trousers || "#2f3a52", o.look?.hat].filter(Boolean) }); });
  }
  buy(id, key) {
    const g = this.g, o = this.stock(id).find((i) => i.key === key);
    if (!o || o.no || g.law.closed) return false;
    if (o.sell) { g.heists.sell(key); g.rewind.clear(); sound.cash(); return true; }
    const pocket = Math.min(g.pocket, o.price); g.pocket -= pocket; g.combo.cash -= o.price - pocket;
    o.buy(); g.rewind.clear(); // what's bought stays bought
    o.price ? sound.cash() : sound.reload(); return true;
  }

  render(alpha, dt, batch, visible) {
    this.t = (this.t || 0) + dt;
    const p = this.g.player.view;
    for (const s of this.staff) {
      const k = s.keeper, near = Math.hypot(p.x - k.x, p.z - k.z); if (near > 45 || !visible({ x: k.x, y: 0, z: k.z })) continue;
      const f = KEEPERS[s.id].fig, scared = s.rob && this.g.heists.robbed(s.id) || this.g.law.stars && near < 12 && s.id !== "sheriff"; f.pose(scared ? { ...POSES.idle(this.t * 3), aLx: 2.9, aRx: 2.9, eL: 0.3, eR: 0.3 } : near < 5 ? { ...POSES.idle(this.t), aLx: 0.7, aRx: 0.7, eL: 0.5, eR: 0.5 } : POSES.idle(this.t), 6, dt);
      f.update(k.x, 0, k.z, near < 9 ? Math.atan2(-(p.x - k.x), -(p.z - k.z)) : k.yaw); f.draw(batch);
    }
  }
}
