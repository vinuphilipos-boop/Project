import { el } from "./hud.js";
import { S } from "../data/strings.js";
import { settings, saveSettings } from "../core/settings.js";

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
    return b;
  }
  title() {
    const c = this.screen("title", S.title);
    el("p", "sub", S.stage, c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.fight, () => this.g.start(false)).focus({ preventScroll: true });
    this.button(row, S.practice, () => this.g.start(true), "quiet");
    el("p", "note", S.practiceNote, c);
    this.help(c); this.settings(c);
  }
  pause(note = "") {
    const c = this.screen("pause", S.paused);
    this.note = el("p", "note", note, c); this.note.setAttribute("role", "status");
    const row = el("div", "row", undefined, c);
    this.button(row, S.resume, () => this.g.resume()).focus({ preventScroll: true });
    this.button(row, S.restart, () => this.g.start(this.g.practice), "quiet");
    this.button(row, S.toTitle, () => this.g.toTitle(), "quiet");
    this.help(c); this.settings(c);
  }
  down(wave, cash) {
    const c = this.screen("down", S.down);
    if (!this.g.practice) el("p", "sub", S.downBody(wave, cash), c);
    const row = el("div", "row", undefined, c);
    this.button(row, S.again, () => this.g.start(this.g.practice)).focus({ preventScroll: true });
    this.button(row, S.toTitle, () => this.g.toTitle(), "quiet");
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
    const sel = line("difficulty", el("select"));
    for (const k in S.diff) { const o = el("option", "", S.diff[k], sel); o.value = k; }
    sel.value = settings.difficulty;
    sel.addEventListener("change", () => { settings.difficulty = sel.value; changed(); });
    const slide = (key, min, max) => {
      const i = line(key, el("input")); i.type = "range"; i.min = min; i.max = max; i.step = 0.05; i.value = settings[key];
      i.addEventListener("input", () => { settings[key] = +i.value; changed(); });
    };
    const tick = (key) => {
      const i = line(key, el("input")); i.type = "checkbox"; i.checked = settings[key];
      i.addEventListener("change", () => { settings[key] = i.checked; changed(); });
    };
    slide("sens", 0.3, 2.5); slide("volume", 0, 1); tick("invert"); tick("assist"); tick("shake");
    if (this.g.input.touch) { slide("size", 0.8, 1.4); tick("mirror"); }
  }
}
