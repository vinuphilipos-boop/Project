import { open, check, finish } from "./lib.mjs";
let r;
{ // Desktop, using real input and the real loop
  const { page, errors, close } = await open();
  await page.click("text=Fight the waves");
  await page.waitForFunction(() => g.mode === "play", null, { timeout: 8000 }).catch(() => {});
  check("starting captures the mouse and plays", await page.evaluate(() => g.mode === "play" && (!!document.pointerLockElement || g.freeMouse)), await page.evaluate(() => g.mode));
  await page.keyboard.down("KeyW"); await page.waitForTimeout(700);
  check("W moves the player", await page.evaluate(() => g.player.pos.z < 9.2));
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  r = await page.evaluate(async () => { const z = g.player.pos.z; await new Promise((f) => setTimeout(f, 400)); return [g.mode, g.input.held.size, g.player.pos.z === z]; });
  check("losing focus pauses, releases keys and stops time", r[0] === "paused" && r[1] === 0 && r[2], r);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(1500);
  await page.click("text=Resume"); await page.waitForFunction(() => g.mode === "play", null, { timeout: 5000 }).catch(() => {});
  check("resume works", await page.evaluate(() => g.mode === "play"));
  await page.evaluate(() => { document.exitPointerLock(); if (g.freeMouse) g.pause(); }); await page.waitForTimeout(300);
  check("losing the mouse pauses", await page.evaluate(() => g.mode === "paused"));
  await page.evaluate(() => { g.mode = "title"; g.menu.title(); g.lockFails = 0; g.escAt = -9999; g.freeMouse = false; g.canvas.requestPointerLock = () => Promise.reject(new Error("no")); });
  await page.click("text=Practice moves"); await page.waitForTimeout(400);
  check("if the mouse can never be captured the game still starts", await page.evaluate(() => g.mode === "play" && g.freeMouse));
  await page.evaluate(() => { begin(); g.player.hurt(999, null, true); adv(3); });
  check("dying leads to a try-again screen", await page.isVisible("text=Try again") && await page.evaluate(() => g.mode === "over"));
  check("no errors on desktop", !errors.length, errors.join("\n"));
  await close();
}
{ // Phone
  const { page, ctx, errors, close } = await open({ phone: true });
  await page.tap("text=Practice moves"); await page.waitForTimeout(300);
  check("a tap starts the game with touch controls", await page.evaluate(() => g.mode === "play" && g.input.touch) && await page.isVisible(".b.fire"));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
  const box = async (s) => { const b = await page.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [fx, fy] = await box(".b.fire");
  await touch("touchStart", [1, 150, 250]); await touch("touchMove", [1, 150, 180]);
  check("pushing the stick to the edge sprints", await page.evaluate(() => g.input.stick.y > 0.95 && g.input.stick.sprint));
  await touch("touchStart", [1, 150, 180], [2, fx, fy]);
  const yaw = await page.evaluate(() => g.cam.yaw);
  await touch("touchMove", [1, 150, 180], [2, fx - 60, fy]); await page.waitForTimeout(250);
  r = await page.evaluate(() => [g.input.is("fire"), g.input.stick.sprint, g.cam.yaw]);
  check("fire, drag to look and run all at once", r[0] && r[1] && r[2] > yaw + 0.1, [yaw, ...r]);
  await touch("touchEnd");
  check("lifting both thumbs releases everything", await page.evaluate(() => !g.input.held.size && !g.input.stick.y));
  for (const how of ["on foot", "driving"]) { r = await page.evaluate((how) => {
    g.touch.driving(how === "driving", false, false);
    const all = [...document.querySelectorAll(".touch .b")].filter((b) => b.offsetParent).map((b) => [b.className, b.getBoundingClientRect()]), out = [];
    for (const [n, a] of all) { if (a.width < 48 || a.height < 48) out.push(`${n} is ${a.width}`); if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${n} off screen`);
      for (const [m, b] of all) if (m > n && Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) < (a.width + b.width) / 2) out.push(`${n} / ${m} overlap`); }
    g.touch.driving(false); return all.length > 5 ? out : ["buttons missing"];
  }, how);
  check(`buttons ${how} are 48 px or more, on screen and apart`, !r.length, r); }
  for (const [w, h] of [[568, 290], [640, 290], [740, 360], [800, 300], [915, 412]]) for (const mirror of [false, true]) for (const size of [0.8, 1, 1.4]) {
    await page.setViewportSize({ width: w, height: h });
    r = await page.evaluate(async ([mirror, size]) => {
      const { settings } = __loco, out = [], box = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent && e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]);
      const was = [settings.mirror, settings.size]; settings.mirror = mirror; settings.size = size; begin(false); g.touch.layout(); g.hud.message("Take any car you like"); g.hud.combo.classList.add("on"); g.hud.mult.textContent = "x12"; g.hud.pts.textContent = "12,345";
      for (const how of ["on foot", "driving"]) {
        g.touch.driving(how === "driving", false, false); g.hud.speedo.classList.toggle("on", how === "driving");
        const pads = box(".touch .b"), hud = box(".bars, .gun .ammo, .gun .name, .top, .mult, .pts, .speedo, .map");
        const all = [...pads.map((a) => ["pad", ...a]), ...hud.map((a) => ["hud", ...a])];
        for (const [k, n, a] of all) { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${how}: ${n} off screen`);
          for (const [l, m, b] of all) if (k === "hud" && n !== m && !(n.startsWith("ammo") || m.startsWith("ammo")) && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${how}: ${n} on ${m}`);
          if (k === "pad") { if (a.width < 48) out.push(`${how}: ${n} is ${a.width}`); for (const [l, m, b] of all) if (l === "pad" && m > n && Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) < (a.width + b.width) / 2) out.push(`${how}: ${n} / ${m} overlap`); } }
        for (const b of document.querySelectorAll(".pad .b")) if (b.offsetParent) { const t = document.createRange(); t.selectNodeContents(b); if (t.getBoundingClientRect().width > b.getBoundingClientRect().width - 6) out.push(`${b.textContent} doesn't fit`); }
      }
      g.touch.driving(false); g.hud.speedo.classList.remove("on"); g.hud.combo.classList.remove("on"); [settings.mirror, settings.size] = was; g.touch.layout(); return [...new Set(out)];
    }, [mirror, size]);
    check(`nothing collides at ${w}x${h}${mirror ? ", left-handed" : ""}, button size ${size}`, !r.length, r);
  }
  await page.setViewportSize({ width: 740, height: 360 });
  r = await page.evaluate(() => { begin(); const v = g.traffic.add("sedan", { x: 0, z: 9, yaw: 0 }); at(-1.9, 0.02, 9); g.hud.update(0.1); return document.querySelector(".b.melee").textContent; });
  check("the context button offers to get in", r === "Get in", r);
  r = await page.evaluate(() => { begin(); at(0, 0.02, 10, 0); const t = thug(2, 2); adv(0.2); const l = g.weapons.locks[0] === t; hold("fire"); adv(1.5); free(); return [l, t.dead]; });
  check("auto-aim locks and hits without precise aiming", r[0] && r[1], r);
  await page.evaluate(() => { g.manual = false; });
  await page.setViewportSize({ width: 360, height: 740 }); await page.waitForTimeout(200);
  check("turning to portrait pauses and asks to rotate", await page.isVisible(".rotate") && await page.evaluate(() => g.mode === "paused"));
  await page.setViewportSize({ width: 740, height: 360 }); await page.tap("text=Resume"); await page.waitForTimeout(200);
  check("and carries on afterwards", await page.evaluate(() => g.mode === "play"));
  check("starting on a phone goes full screen", await page.evaluate(() => !!document.fullscreenElement));
  r = await page.evaluate(async () => { // a size change that no window event announces, as after some phone turns
    const e = document.getElementById("game"), c = g.canvas, out = []; 
    for (const [w, h] of [[700, 300], [820, 340]]) { e.style.cssText = `right:auto;bottom:auto;width:${w}px;height:${h}px`; await new Promise((r) => setTimeout(r, 150)); const b = c.getBoundingClientRect(); out.push([b.width, b.height, +g.cam.cam.aspect.toFixed(2), +(c.width / c.height).toFixed(2)]); }
    e.style.cssText = ""; await new Promise((r) => setTimeout(r, 150)); const b = c.getBoundingClientRect(); out.push([b.width === innerWidth, b.height === innerHeight]); return out;
  });
  check("the picture always fills its area, undistorted", JSON.stringify(r) === "[[700,300,2.33,2.33],[820,340,2.41,2.41],[true,true]]", r);
  check("no errors on a phone", !errors.length, errors.join("\n"));
  await close();
}
{ // Damaged settings
  const { page, errors, close } = await open({ storage: { "loco-sol-settings": '{"sens":"fast","volume":99,"difficulty":"constructor","mirror":true}' } });
  r = await page.evaluate(() => [__loco.settings.sens, __loco.settings.volume, __loco.settings.difficulty, __loco.settings.mirror]);
  check("damaged settings fall back to defaults, good ones are kept", JSON.stringify(r) === '[1,0.7,"normal",true]', r);
  check("no errors with damaged settings", !errors.length, errors.join("\n"));
  await close();
}
finish();
