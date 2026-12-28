// Plays the built game from start to end in a headless browser and takes screenshots.
//   npm run build && npx playwright install chromium && npm run play
// Set SHOTS=folder to keep the pictures.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { preview } from "vite";
import { chromium } from "playwright";

const server = await preview({ root: new URL("..", import.meta.url).pathname, preview: { port: 0, host: "127.0.0.1" }, logLevel: "error" });
const { port } = server.httpServer.address();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
const problems = [];
page.on("console", message => { if (["error", "warning"].includes(message.type()) && !/GPU stall|ReadPixels/.test(message.text())) problems.push(message.text()); });
page.on("pageerror", error => problems.push(error.message));
page.on("requestfailed", request => problems.push(`failed: ${request.url()}`));
page.on("response", reply => { if (reply.status() >= 400) problems.push(`${reply.status()} ${reply.url()}`); });

const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const shot = async name => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const state = () => page.evaluate(() => game.state);
const bag = () => page.evaluate(() => [...game.bag]);
const doorTarget = index => page.evaluate(i => game.world.doors[i].target, index);
// Puts the player on a spot (in cells) and turns the view to a point.
const stand = async (x, y, lookX, lookY, height = 1.2) => {
  await page.evaluate(([x, y, lx, ly, h]) => {
    const p = game.player;
    p.x = x * 2.5; p.z = y * 2.5;
    const dx = lx * 2.5 - p.x, dz = ly * 2.5 - p.z;
    p.yaw = Math.atan2(-dx, -dz);
    p.pitch = Math.atan2(h - 1.55, Math.hypot(dx, dz));
  }, [x, y, lookX, lookY, height]);
  await frames(2);
};
const frames = count => page.evaluate(n => new Promise(done => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); }), count);
const press = async key => { await page.keyboard.press(key); await frames(3); };
const until = (test, arg) => page.waitForFunction(test, arg, { timeout: 90000 });

try {
  await page.goto(`http://127.0.0.1:${port}/`);
  await until(() => !document.getElementById("play").disabled);
  await shot("title");
  await page.click("#play");
  await until(() => game.state === "playing");

  const before = await page.evaluate(() => game.player.x);
  await page.keyboard.down("w");
  await until(from => Math.abs(game.player.x - from) > 0.3, before);
  await page.keyboard.up("w");
  await shot("ward");

  await stand(1.55, 0.75, 1.3, 0.62, 0.62);
  await until(() => game.target === "Take the torch");
  await press("e");
  assert.deepEqual(await bag(), ["torch"]);

  await stand(5.5, 2.45, 5.5, 3); // the manor door is locked
  await until(() => game.target === "Open");
  await press("e");
  assert.equal(await doorTarget(3), 0);
  assert.match(await page.textContent("#message"), /Locked/);

  await stand(0.6, 2.5, 6, 2.6);
  await shot("corridor");
  await stand(2.5, 2.5, 2.5, 3);
  await press("e");
  assert.notEqual(await doorTarget(2), 0);
  await until(() => Math.abs(game.world.doors[2].open) > 1.7);
  await shot("basement_door");
  await stand(2.5, 4.35, 2.3, 4.7, 0.02);
  await shot("key");
  await press("e");
  assert.deepEqual(await bag(), ["torch", "key"]);
  assert.equal(await page.evaluate(() => game.doll.awake), true);

  // The doll waits while it is watched and walks when it is not.
  const doll = () => page.evaluate(() => { const { x, z } = game.doll.prop.object.position; return [x, z]; });
  await stand(3.6, 2.5, 5.7, 2.5, 0.4);
  const watched = await doll();
  await frames(20);
  assert.deepEqual(await doll(), watched);
  await shot("doll");
  await stand(3.6, 2.5, 0, 2.5);
  await until(from => Math.hypot(game.doll.prop.object.position.x - from[0], game.doll.prop.object.position.z - from[1]) > 0.5, watched);
  await until(() => game.state === "over"); // it arrives
  await until(() => !document.getElementById("menu").hidden);
  assert.equal(await page.textContent("#title"), "IT CAUGHT YOU");
  await shot("caught");

  await page.click("#play");
  await until(() => game.state === "playing");
  assert.deepEqual(await bag(), []);
  await page.evaluate(() => game.bag.add("key").add("torch"));
  await stand(5.5, 2.5, 5.5, 3);
  await press("e");
  await until(() => Math.abs(game.world.doors[3].open) > 1.7);
  await stand(5.5, 3.3, 5, 4.7);
  await press("f");
  await shot("manor");
  await stand(5.6, 4.5, 6, 4.5);
  await press("e");
  await until(() => !document.getElementById("menu").hidden);
  assert.equal(await page.textContent("#title"), "YOU GOT OUT");

  // A gamepad starts the next round, walks and changes the hint.
  await page.evaluate(() => {
    const pad = { connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    globalThis.pad = pad;
    navigator.getGamepads = () => [pad];
    pad.buttons[0].pressed = true;
  });
  await until(() => game.state === "playing");
  await page.evaluate(() => { pad.buttons[0].pressed = false; pad.axes[1] = -1; });
  const padFrom = await page.evaluate(() => game.player.x);
  await until(from => Math.abs(game.player.x - from) > 0.3, padFrom);
  await page.evaluate(() => { pad.axes[1] = 0; });
  await stand(1.55, 0.75, 1.3, 0.62, 0.62);
  assert.match(await page.getAttribute("#hint-key", "src"), /generic_button_south/);

  // A phone: the left half walks, the right half looks, a tap takes the torch.
  const phone = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
  phone.on("pageerror", error => problems.push(`phone: ${error.message}`));
  await phone.goto(`http://127.0.0.1:${port}/`);
  await phone.waitForFunction(() => !document.getElementById("play").disabled, null, { timeout: 90000 });
  await phone.tap("#play");
  await phone.waitForFunction(() => game.state === "playing");
  const touch = await phone.context().newCDPSession(phone);
  const drag = async (x, y, toX, toY) => {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: toX, y: toY }] });
    await phone.waitForTimeout(600);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const where = () => phone.evaluate(() => ({ ...game.player }));
  let old = await where();
  await drag(150, 200, 150, 140);
  assert.notEqual((await where()).x, old.x);
  old = await where();
  await drag(550, 200, 600, 200);
  assert.notEqual((await where()).yaw, old.yaw);
  await phone.evaluate(() => {
    Object.assign(game.player, { x: 1.55 * 2.5, z: 0.75 * 2.5, yaw: Math.atan2(0.25, 0.13), pitch: -0.95 });
  });
  await phone.waitForFunction(() => game.target === "Take the torch", null, { timeout: 90000 });
  if (shots) await phone.screenshot({ path: `${shots}/phone.png` });
  await phone.touchscreen.tap(400, 180);
  await phone.waitForFunction(() => game.bag.has("torch"), null, { timeout: 90000 });

  assert.deepEqual(problems, []);
  console.log("played from start to end, no errors");
} catch (error) {
  await shot("failed");
  console.error("state:", await state().catch(() => "?"), "problems:", problems);
  throw error;
} finally {
  await browser.close();
  await new Promise(done => server.httpServer.close(done));
}
