import { el } from "./hud.js";
import { S } from "../data/strings.js";
import { settings, saveSettings } from "../core/settings.js";
import { fullscreen } from "../core/util.js";
import { reportText } from "./perf.js";
import { fullMap } from "./map.js";

/** Title, pause and defeat screens, plus settings. */
export class Menu {
  constructor(game, root) { this.g = game; this.root = el("div", "menu", undefined, root); this.hide(); }
  hide() { this.root.hidden = true; this.root.replaceChildren(); }
  screen(cls, title) {
    this.root.hidden = false; this.root.className = `menu ${cls}`;
    const card = el("div", "card");
    el("h1", "", title, card);
    this.root.replaceChildren(card);
    return card;
  }
  button(card, text, fn, cls = "") {
    const b = el("button", `go ${cls}`, text, card);
    b.type = "button"; b.addEventListener("click", fn);
    if (cls === "first" && !this.g.input.touch) b.focus({ preventScroll: true }); // for the keyboard
    return b;
  }
  title(note = "") {
    const c = this.screen("title", S.title);
    el("p", "sub", S.stage, c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.fight, () => this.g.start("waves"), "first");
    this.button(row, S.drive, () => this.g.start("drive"));
    this.button(row, S.practice, () => this.g.start("practice"), "quiet");
    this.button(row, S.perf.title, () => this.perf(), "quiet");
    el("p", "note", note || (fullscreen.needsIcon ? S.addHome : S.practiceNote), c);
    this.help(c); this.settings(c);
  }
  pause(note = "") {
    const c = this.screen("pause", S.paused);
    this.note = el("p", "note", note, c); this.note.setAttribute("role", "status");
    const row = el("div", "row", undefined, c);
    this.button(row, S.resume, () => this.g.resume(), "first");
    if (!this.g.practice) this.button(row, S.map.open, () => this.map());
    this.button(row, S.restart, () => this.g.start(this.g.kind), "quiet");
    this.button(row, S.toTitle, () => this.g.toTitle(), "quiet");
    this.help(c); this.settings(c);
  }
  map() {
    const c = this.screen("bigmap-screen", S.map.title), g = this.g;
    el("p", "sub", S.map.time(g.day.clock), c); el("p", "note", S.map.hint, c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.resume, () => g.resume(), "first");
    const clear = this.button(row, S.map.clear, () => { g.hud.map.set(null); clear.hidden = true; draw(); }, "quiet");
    this.button(row, S.map.back, () => this.pause(), "quiet");
    clear.hidden = !g.hud.map.goal;
    const draw = fullMap(g, c, () => { clear.hidden = false; });
  }
  down(wave, cash) {
    const c = this.screen("down", S.down);
    if (this.g.kind === "waves") el("p", "sub", S.downBody(wave, cash), c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.again, () => this.g.start(this.g.kind), "first");
    this.button(row, S.toTitle, () => this.g.toTitle(), "quiet");
  }
  /** Town only: what it cost, then back on the street. */
  busted(arrested, cash) {
    const c = this.screen("down", arrested ? S.law.busted : S.down);
    el("p", "sub", `${S.law.lost(cash)} ${arrested ? S.law.bustedBody : S.law.downBody}`, c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.law.on, () => this.g.wake(), "first"); this.button(row, S.toTitle, () => this.g.toTitle(), "quiet");
  }
  perf() {
    const c = this.screen("perf", S.perf.title);
    el("p", "sub", S.perf.note, c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.perf.short, () => this.g.start("perf", 1), "first");
    this.button(row, S.perf.long, () => this.g.start("perf", 15));
    this.button(row, S.perf.back, () => this.title(), "quiet");
    this.settings(c);
  }
  report(r) {
    const c = this.screen("perf", S.perf.title), text = reportText(r);
    el("p", "sub", r.pass ? S.perf.pass : S.perf.fail, c);
    const dl = el("dl", "help wide", undefined, c);
    for (const [k, ok] of r.checks) { const d = el("div", "", undefined, dl); el("dt", "", S.perf.checks[k], d); el("dd", ok ? "" : "bad", ok ? S.perf.yes : S.perf.no, d); }
    el("pre", "numbers", text, c);
    const row = el("div", "row", undefined, c);
    const copy = this.button(row, S.perf.copy, async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = S.perf.copied; }
      catch { getSelection().selectAllChildren(c.querySelector(".numbers")); } // at least select it for them
    });
    this.button(row, S.perf.again, () => this.perf(), "quiet"); this.button(row, S.toTitle, () => this.title(), "quiet");
    el("p", "note", S.perf.help, c);
  }
  help(card) {
    const dl = el("dl", "help", undefined, card);
    for (const [k, t] of this.g.input.touch ? S.touchControls : S.controls) { const d = el("div", "", undefined, dl); el("dt", "", k, d); el("dd", "", t, d); }
  }
  settings(card) {
    const box = el("details", "settings", undefined, card);
    el("summary", "", S.settings, box);
    const line = (key, input) => { const l = el("label", "", undefined, box); el("span", "", S.set[key], l); l.append(input); return input; };
    const changed = () => { saveSettings(); this.g.settingsChanged(); };
    const choose = (key, names) => {
      const sel = line(key, el("select"));
      for (const k in names) { const o = el("option", "", names[k], sel); o.value = k; }
      sel.value = settings[key];
      sel.addEventListener("change", () => { settings[key] = sel.value; changed(); });
    };
    choose("difficulty", S.diff); choose("quality", S.qualities);
    const slide = (key, min, max) => {
      const i = line(key, el("input")); i.type = "range"; i.min = min; i.max = max; i.step = 0.05; i.value = settings[key];
      i.addEventListener("input", () => { settings[key] = +i.value; changed(); });
    };
    const tick = (key) => {
      const i = line(key, el("input")); i.type = "checkbox"; i.checked = settings[key];
      i.addEventListener("change", () => { settings[key] = i.checked; changed(); });
    };
    if (fullscreen.able) { // a phone remembers the choice; on a computer it's just a switch
      const i = line("full", el("input")), touch = this.g.input.touch; i.type = "checkbox"; i.checked = touch ? settings.full : fullscreen.on;
      i.addEventListener("change", () => { if (touch) { settings.full = i.checked; changed(); } if (i.checked) this.g.fill(); else fullscreen.leave(); });
    }
    slide("sens", 0.3, 2.5); slide("volume", 0, 1); tick("invert"); tick("assist"); tick("shake"); tick("fps");
    if (this.g.input.touch) { slide("size", 0.8, 1.4); tick("mirror"); }
  }
}
