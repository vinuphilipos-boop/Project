import { settings } from "../core/settings.js";

/** All sound is synthesized. Starts on the first tap or key, as browsers require. */
class Sound {
  constructor() { this.ctx = null; this.rate = 1; this.last = {}; }
  start() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        const squash = this.ctx.createDynamicsCompressor();
        this.out.connect(squash).connect(this.ctx.destination);
        const n = this.ctx.sampleRate;
        this.noise = this.ctx.createBuffer(1, n, n);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      this.volume();
      this.ctx.resume()?.catch?.(() => {});
    } catch { this.ctx = null; /* the game plays on in silence */ }
  }
  stop() { this.ctx?.suspend?.().catch?.(() => {}); }
  volume() { if (this.ctx) this.out.gain.value = settings.volume; }

  hiss(len, freq, gain, { type = "lowpass", to = freq * 0.3, q = 0.7, at = 0 } = {}) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime + at, k = this.rate, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = k; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq * k, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to * k), t + len / k);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len / k);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, len / k + 0.05);
  }
  tone(len, from, to, gain, { type = "sine", at = 0, pitch = this.rate } = {}) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from * pitch, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to * pitch), t + len);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  /** Stops the same sound stacking up within a few milliseconds. */
  once(name, gap = 0.04) {
    const now = performance.now() / 1000;
    if (now - (this.last[name] || -9) < gap) return false;
    this.last[name] = now; return true;
  }

  /** One running engine note for the player's vehicle. */
  engine(on, revs = 0, load = 0, skid = 0) {
    const c = this.ctx; if (!c) return;
    if (!this.motor) {
      const a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
      a.type = "sawtooth"; b.type = "square"; f.type = "lowpass"; g.gain.value = 0; ng.gain.value = 0;
      n.buffer = this.noise; n.loop = true; nf.type = "bandpass"; nf.frequency.value = 1900; nf.Q.value = 3;
      a.connect(f); b.connect(f); f.connect(g).connect(this.out); n.connect(nf).connect(ng).connect(this.out); a.start(); b.start(); n.start();
      this.motor = { a, b, f, g, ng };
    }
    const m = this.motor, t = c.currentTime, hz = (38 + revs * 95) * this.rate;
    m.a.frequency.setTargetAtTime(hz, t, 0.05); m.b.frequency.setTargetAtTime(hz * 0.502, t, 0.05); m.f.frequency.setTargetAtTime(260 + revs * 900 + load * 700, t, 0.05);
    m.g.gain.setTargetAtTime(on ? 0.1 + load * 0.08 : 0, t, 0.08); m.ng.gain.setTargetAtTime(on ? Math.min(0.16, Math.max(0, skid - 2.5) * 0.03) : 0, t, 0.05);
  }
  /** Loops that play all the time at a volume of 0 to 1. Made the first time they're needed. */
  siren(n) {
    const c = this.ctx; if (!c || !n && !this.wail) return;
    if (!this.wail) {
      const o = c.createOscillator(), l = c.createOscillator(), d = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o.frequency.value = 820; l.type = "triangle"; l.frequency.value = 0.55; d.gain.value = 290; f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 0.8; g.gain.value = 0;
      l.connect(d).connect(o.frequency); o.connect(f).connect(g).connect(this.out); o.start(); l.start(); this.wail = { g, l };
    }
    this.wail.g.gain.setTargetAtTime(n * n * 0.13, c.currentTime, 0.12); this.wail.l.frequency.setTargetAtTime(0.55 * this.rate, c.currentTime, 0.1);
  }
  rotor(n) {
    const c = this.ctx; if (!c || !n && !this.chop) return;
    if (!this.chop) {
      const s = c.createBufferSource(), l = c.createOscillator(), d = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(), v = c.createGain();
      s.buffer = this.noise; s.loop = true; f.type = "lowpass"; f.frequency.value = 420; l.type = "sawtooth"; l.frequency.value = 11; d.gain.value = 0.5; g.gain.value = 0.5; v.gain.value = 0;
      l.connect(d).connect(g.gain); s.connect(f).connect(g).connect(v).connect(this.out); s.start(); l.start(); this.chop = { v, l };
    }
    this.chop.v.gain.setTargetAtTime(n * 0.5, c.currentTime, 0.15); this.chop.l.frequency.setTargetAtTime(11 * this.rate, c.currentTime, 0.1);
  }
  wanted() { for (const [i, f] of [330, 440, 330].entries()) this.tone(0.22, f, f * 1.04, 0.2, { type: "sawtooth", at: i * 0.14, pitch: 1 }); }
  escaped() { for (const [i, f] of [392, 523, 659].entries()) this.tone(0.3, f, f, 0.14, { type: "triangle", at: i * 0.1, pitch: 1 }); }
  beep(soon) { this.tone(0.07, soon ? 1500 : 1000, soon ? 1500 : 1000, 0.22, { type: "square" }); }
  bell() { for (const at of [0, 0.09]) this.tone(0.12, 1250, 1180, 0.16, { type: "square", at }); }
  glass() { this.hiss(0.22, 7500, 0.6); for (const [i, f] of [2600, 3400, 2100].entries()) this.tone(0.14, f, f * 0.8, 0.1, { type: "triangle", at: 0.03 + i * 0.05 }); }
  door() { this.hiss(0.07, 700, 0.4); this.tone(0.07, 130, 70, 0.3); }
  crash(n) { if (this.once("crash", 0.12)) { const g = Math.min(1, n / 14); this.hiss(0.35, 2600, 0.3 + g * 0.6); this.tone(0.25, 120, 40, 0.3 + g * 0.5, { type: "square" }); this.hiss(0.3, 5200, g * 0.3, { type: "highpass", to: 3000, at: 0.05 }); } }
  boom() { if (this.once("boom", 0.1)) { this.hiss(1.3, 1800, 1, { to: 60 }); this.tone(0.9, 90, 24, 1); this.hiss(0.25, 5000, 0.6); } }
  fire() { this.hiss(0.9, 900, 0.3, { type: "bandpass", to: 2400 }); }

  pistols() { this.hiss(0.16, 5200, 0.5); this.tone(0.1, 320, 60, 0.45, { type: "triangle" }); }
  shotgun() { this.hiss(0.38, 3600, 0.95); this.tone(0.24, 190, 35, 0.8, { type: "triangle" }); this.hiss(0.06, 2500, 0.2, { type: "bandpass", at: 0.34 }); this.hiss(0.06, 1700, 0.2, { type: "bandpass", at: 0.46 }); }
  enemy() { if (this.once("enemy")) { this.hiss(0.14, 2400, 0.25); this.tone(0.08, 210, 60, 0.2, { type: "triangle" }); } }
  hit() { if (this.once("hit")) this.tone(0.07, 900, 500, 0.16, { type: "square" }); }
  ko() { this.tone(0.3, 240, 50, 0.4, { type: "triangle" }); this.hiss(0.2, 900, 0.3); }
  punch(big) { this.hiss(0.1, big ? 900 : 1400, 0.6); this.tone(0.14, big ? 150 : 210, 45, 0.6); }
  swing() { this.hiss(0.14, 900, 0.14, { type: "bandpass", to: 2200 }); }
  jump() { this.hiss(0.1, 700, 0.1, { type: "bandpass", to: 1300 }); }
  dive() { this.hiss(0.4, 400, 0.3, { type: "bandpass", to: 1900 }); }
  land(f) { this.hiss(0.16, 500, Math.min(0.6, 0.15 + f * 0.06)); }
  hurt() { if (this.once("hurt", 0.08)) { this.tone(0.16, 170, 80, 0.45, { type: "sawtooth" }); } }
  reload() { this.hiss(0.05, 3000, 0.22, { type: "bandpass" }); this.hiss(0.05, 2200, 0.26, { type: "bandpass", at: 0.28 }); }
  warn() { if (this.once("warn", 0.15)) { this.tone(0.07, 1250, 1250, 0.13, { type: "square", pitch: 1 }); this.tone(0.07, 1600, 1600, 0.13, { type: "square", at: 0.09, pitch: 1 }); } }
  slow(on) { this.tone(0.5, on ? 420 : 110, on ? 70 : 380, 0.28, { pitch: 1 }); }
  /** Tape running backwards: a rising, fluttering whine for as long as it lasts. */
  rewind(on) {
    const c = this.ctx; if (!c) return;
    if (this.tape) { const { g, parts } = this.tape; g.gain.setTargetAtTime(0, c.currentTime, 0.05); for (const p of parts) p.stop(c.currentTime + 0.3); this.tape = null; this.tone(0.25, 900, 180, 0.25, { pitch: 1 }); }
    if (!on || c.state !== "running") return;
    const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), n = c.createBufferSource(), o = c.createOscillator(), w = c.createOscillator(), d = c.createGain();
    n.buffer = this.noise; n.loop = true; f.type = "bandpass"; f.Q.value = 4; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(3200, t + 2.5);
    o.type = "triangle"; o.frequency.setValueAtTime(220, t); o.frequency.linearRampToValueAtTime(760, t + 2.5); w.frequency.value = 17; d.gain.value = 90;
    w.connect(d).connect(o.frequency); d.connect(f.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.08);
    n.connect(f).connect(g); o.connect(g); g.connect(this.out); for (const p of [n, o, w]) p.start(t);
    this.tape = { g, parts: [n, o, w] };
  }
  token() { for (const [i, f] of [523, 784, 1046, 1568].entries()) this.tone(0.3, f, f, 0.14, { type: "triangle", at: i * 0.07, pitch: 1 }); }
  act(mult) { // climbs a scale as the multiplier grows
    const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(mult, 10) - 1] / 12);
    this.tone(0.22, f, f, 0.16, { type: "triangle", pitch: 1 }); this.tone(0.25, f * 1.5, f * 1.5, 0.08, { type: "triangle", at: 0.05, pitch: 1 });
  }
  cash() { for (let i = 0; i < 3; i++) this.tone(0.12, 1046 * (1 + i * 0.25), 1046 * (1 + i * 0.25), 0.12, { at: i * 0.05, pitch: 1 }); }
  lost() { this.tone(0.4, 300, 110, 0.22, { type: "sawtooth", pitch: 1 }); }
  down() { this.tone(1.1, 220, 45, 0.5, { type: "sawtooth", pitch: 1 }); }
}
export const sound = new Sound();
