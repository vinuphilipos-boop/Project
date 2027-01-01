export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// Frame-rate independent smoothing factor
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Yaw 0 looks along -Z
export const yawOf = (x, z) => Math.atan2(-x, -z);

/** The size of the area the game fills, kept up to date by Game.resize. */
export const view = { w: innerWidth || 1, h: innerHeight || 1 };

// Full screen, including the older Safari spelling. iPhone browsers have neither.
export const fullscreen = {
  get able() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); },
  get on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  /** An iPhone showing the page in a browser: only a Home Screen icon gets rid of the bars. Not inside another page, where the icon would open that one. */
  get needsIcon() { return /iPhone|iPod/.test(navigator.userAgent) && !this.able && !navigator.standalone && self === top; },
  /** Only works from a tap or a click. Never throws. */
  async enter() {
    if (!this.able || this.on) return;
    const e = document.documentElement;
    try { await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: "hide" }) : e.webkitRequestFullscreen()); } catch { return; }
    try { await screen.orientation.lock("landscape"); } catch { /* only some phones allow it */ }
  },
  async leave() { if (this.on) try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch { /* already out */ } },
};
