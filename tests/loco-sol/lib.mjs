// Shared setup for the browser checks. Needs Playwright; the game itself never loads this folder.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require(join(execSync("npm root -g").toString().trim(), "playwright")); }

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

export async function open({ phone = false, query = "seed=7", storage, block } = {}) {
  const server = createServer(async (q, s) => {
    try {
      let p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname));
      if (p.endsWith("/")) p += "index.html";
      const body = await readFile(join(ROOT, p));
      s.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); s.end(body);
    } catch { s.writeHead(404); s.end(); }
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext(phone ? { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 600 } });
  if (storage) await ctx.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, storage);
  const page = await ctx.newPage();
  if (block) await page.route(block, (r) => r.abort());
  // The browser can't be resized while the game has it full screen
  const size = page.setViewportSize.bind(page);
  page.setViewportSize = async (v) => { await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); if (document.fullscreenElement) { // a request may still be on its way
      await document.exitFullscreen(); await new Promise((r) => setTimeout(r, 120)); } }); return size(v); };
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack || String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/loco-sol/?${query}`);
  await page.waitForFunction(() => window.__loco, null, { timeout: 30000 });
  // Drive the game by hand: no drawing, exact time
  await page.evaluate(() => {
    const g = window.g = __loco.game;
    window.T = __loco.T; __loco.settings.scenes = false; // cutscenes only where a check asks for them
    window.begin = (practice = true) => {
      g.manual = true; g.freeMouse = true; g.mode = "title"; g.quality.use("desktop"); g.start(practice ? "practice" : "waves"); g.traffic.clear(); g.waveRest = practice ? 1e9 : 0; g.cam.reset(0); adv(0.1);
    };
    window.adv = (s, each) => {
      for (let i = 0, n = Math.round(s * 60); i < n && g.mode === "play"; i++) {
        g.advance(1 / 60); for (const v of g.vehicles) v.interpolate(g.alpha); g.player.render(g.alpha, 1 / 60); for (const t of g.thugs) t.render(g.alpha, 1 / 60); g.cam.update(1 / 60);
        if (each?.()) break;
      }
    };
    window.at = (x, y, z, yaw = 0) => { g.player.teleport(x, y, z); g.cam.yaw = yaw; g.cam.pitch = 0; g.player.vel.set(0, 0, 0); g.player.grounded = true; adv(0.1); };
    window.hold = (...a) => a.forEach((k) => g.input.press(k));
    window.free = () => g.input.clear();
    window.thug = (x, z, passive = true) => { const t = new __loco.Thug(g, { x, z }, passive); g.thugs.push(t); return t; };
  });
  return { page, ctx, errors, close: async () => { await browser.close(); server.close(); } };
}

let bad = 0;
export function check(name, ok, detail = "") {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
}
export function finish() { console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0); }
