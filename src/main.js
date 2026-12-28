// The game: loads the level, moves the player, opens doors, picks things up. Start reading here.
import * as THREE from "three";
import level from "./levels/ward.js";
import { buildLevel } from "./build.js";
import { createDoll } from "./doll.js";
import { CELL, cellOf, pushOut, zoneAt } from "./grid.js";
import { createInput } from "./input.js";
import { look, psxRenderer, psxResize } from "./psx.js";
import * as sound from "./sound.js";

const WALK = 2.0, RUN = 3.6, RADIUS = 0.27, EYES = 1.55, REACH = 2.2;
const HINT_KEYS = { keyboard: { use: "key_e", torch: "key_f" }, gamepad: { use: "generic_button_south", torch: "generic_button_north" } };
const $ = id => document.getElementById(id);

const canvas = $("view"), renderer = psxRenderer(canvas), camera = new THREE.PerspectiveCamera(66, 1, 0.05, 40);
const input = createInput(canvas);
const torch = new THREE.SpotLight("#fff0d0", 0, 12, 0.5, 0.7, 0.8);
torch.position.set(0.15, -0.15, 0); // in the hand, a little below the eyes
torch.target.position.set(0, 0, -5);
camera.add(torch, torch.target);
camera.rotation.order = "YXZ";

const player = { x: 0, z: 0, yaw: 0, pitch: 0, stride: 0 };
const bag = new Set();
let world, doll, heart = null, state = "loading", clock = 0, messageTimer = 0, target = null;

// ---------------------------------------------------------------- what the player can do

function say(text) {
  $("message").textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { $("message").textContent = ""; }, 5000);
}

function take(prop) {
  if (prop.item) {
    bag.add(prop.item);
    prop.object.visible = false;
    sound.play("item_pickup_01");
  } else sound.play("page_turn_01");
  say(prop.text);
  if (prop.item === "torch") switchTorch();
  if (prop.wakes && !doll.awake) {
    doll.awake = true;
    sound.play("doll_laugh_01", { at: doll.prop.object.position });
    heart = sound.play("heartbeat_01", { loop: true, volume: 0.4 });
  }
}

function switchTorch() {
  if (!bag.has("torch")) return;
  torch.intensity = torch.intensity ? 0 : 14;
  sound.play("flashlight_01");
}

function openDoor(door) {
  if (door.needs && !bag.has(door.needs)) {
    sound.play("door_locked_01", { at: door.middle });
    say(door.locked ?? "Locked.");
    return;
  }
  if (door.needs) sound.play("door_key_01", { at: door.middle });
  sound.play(door.sound, { at: door.middle });
  const across = door.side === "e" || door.side === "w" ? player.x - door.middle.x : player.z - door.middle.z;
  door.target = across > 0 ? 1.75 : -1.75; // away from the player
  if (door.exit) finish("YOU GOT OUT", "The doll stays in the doorway. This was the starter. Now build your own: open src/levels/ward.js.");
}

// The nearest thing in the middle of the view.
function findTarget() {
  const forward = camera.getWorldDirection(new THREE.Vector3()), best = { score: 0.86 };
  const consider = (point, act, label) => {
    const way = point.clone().sub(camera.position), distance = way.length();
    if (distance > REACH) return;
    const score = way.divideScalar(distance).dot(forward);
    if (score > best.score) Object.assign(best, { score, act, label });
  };
  for (const prop of world.props) if (prop.text && prop.object.visible) consider(prop.object.position, () => take(prop), `${prop.item ? "Take" : "Read"} the ${prop.name}`);
  for (const door of world.doors) if (!door.target) consider(door.middle.clone().setY(1.15), () => openDoor(door), "Open");
  return best.act ? best : null;
}

function showHint() {
  const key = HINT_KEYS[input.device]?.use;
  $("hint").hidden = !target;
  $("hint-key").hidden = !key;
  if (key && !$("hint-key").src.endsWith(`${key}.png`)) $("hint-key").src = `./ui/${key}.png`;
  $("hint-text").textContent = target ? (key ? "" : "Tap: ") + target.label : "";
}

// ---------------------------------------------------------------- every frame

const isOpen = door => Math.abs(door.open) > 0.8;
const doorBoxes = () => world.doors.filter(door => !isOpen(door)).map(door => door.box);

function movePlayer(seconds) {
  player.yaw -= input.turn.x;
  player.pitch = THREE.MathUtils.clamp(player.pitch - input.turn.y, -1.3, 1.3);
  const speed = input.run ? RUN : WALK, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), { x: side, y: back } = input.move;
  const from = { x: player.x, z: player.z };
  player.x += (cos * side + sin * back) * speed * seconds;
  player.z += (-sin * side + cos * back) * speed * seconds;
  pushOut(player, RADIUS, [...world.walls, ...doorBoxes(), ...world.props.flatMap(prop => prop.box ?? [])]);
  player.stride += Math.hypot(player.x - from.x, player.z - from.z);
  const zone = level.zones[zoneAt(level, ...cellOf(player))];
  if (zone) sound.ambience(zone.ambience);
  if (zone && player.stride > (input.run ? 1.15 : 0.8)) {
    player.stride = 0;
    sound.play(`step_${zone.step}_0${1 + Math.floor(Math.random() * 3)}`, { volume: input.run ? 0.5 : 0.3, rate: 0.95 + Math.random() * 0.1 });
  }
}

function placeCamera() {
  camera.position.set(player.x, EYES + Math.sin(player.stride * 7) * 0.02, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld();
  const forward = camera.getWorldDirection(new THREE.Vector3());
  sound.listen(camera.position.toArray(), forward.toArray());
  return forward;
}

function update(seconds) {
  clock += seconds;
  movePlayer(seconds);
  const forward = placeCamera();
  for (const door of world.doors) {
    door.open += Math.sign(door.target - door.open) * Math.min(Math.abs(door.target - door.open), 2.6 * seconds);
    door.hinge.rotation.y = door.open;
  }
  for (const light of world.lights) {
    if (light.flicker) light.lamp.intensity = light.power * (Math.sin(clock * 13) + Math.sin(clock * 31) > 1.5 ? 0.25 : 0.9 + Math.sin(clock * 9) * 0.1);
  }
  target = findTarget();
  showHint();
  if (input.pressed("use")) target?.act();
  if (input.pressed("torch")) switchTorch();
  if (input.pressed("pause")) pause();
  if (state === "playing" && doll.update(seconds, player, forward, [...world.walls, ...doorBoxes()], isOpen)) {
    sound.play("sting_scream_01", { volume: 1 });
    finish("IT CAUGHT YOU", "It only moves while you look away.");
  }
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const seconds = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.update(seconds);
  if (state === "playing") update(seconds);
  else if (!$("menu").hidden && input.device === "gamepad" && input.pressed("use")) play();
  renderer.render(world.scene, camera);
}

// ---------------------------------------------------------------- start, pause, end

function reset() {
  const [x, y] = level.start.at;
  Object.assign(player, { x: x * CELL, z: y * CELL, yaw: -THREE.MathUtils.degToRad(level.start.facing), pitch: 0, stride: 0 });
  bag.clear();
  torch.intensity = 0;
  heart?.stop();
  heart = null;
  for (const prop of world.props) prop.object.visible = true;
  for (const door of world.doors) door.open = door.target = 0;
  doll.reset();
  $("message").textContent = "";
}

function menu(title, text, button) {
  input.clear(); // a press from before must not close the menu
  $("title").textContent = title;
  $("text").textContent = text;
  $("play").textContent = button;
  $("menu").hidden = false;
  $("hud").hidden = true;
  $("play").focus();
}

async function play() {
  if (state === "over") reset();
  state = "playing";
  input.clear();
  $("menu").hidden = true;
  $("hud").hidden = false;
  $("fade").style.opacity = 0;
  canvas.focus();
  sound.start();
  // Phones have no mouse to capture, and some pages do not allow it. The game still runs then.
  if (matchMedia("(pointer: fine)").matches) try { await canvas.requestPointerLock(); } catch { /* arrow keys and gamepad still work */ }
}

function pause() {
  if (state !== "playing") return;
  state = "paused";
  sound.pause();
  menu("PAUSED", "", "Continue");
  if (document.pointerLockElement) document.exitPointerLock();
}

function finish(title, text) {
  state = "over";
  heart?.stop();
  sound.ambience("");
  $("fade").style.opacity = 1;
  setTimeout(() => {
    menu(title, text, "Play again");
    if (document.pointerLockElement) document.exitPointerLock();
  }, 900);
}

const resize = () => psxResize(renderer, camera, innerWidth, innerHeight);
addEventListener("resize", resize);
document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement) pause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
$("play").addEventListener("click", play);

try {
  world = await buildLevel(level, part => { $("play").textContent = `Loading ${Math.round(part * 100)}%`; });
  doll = createDoll(level, world.props.find(prop => prop.doll));
  world.scene.add(camera);
  resize();
  reset();
  placeCamera();
  state = "ready";
  $("play").disabled = false;
  $("play").textContent = "Play";
  $("play").focus();
  requestAnimationFrame(frame);
} catch (error) {
  $("play").textContent = "Could not load";
  $("text").textContent = error.message;
  throw error;
}

// For the browser console and tests/play.mjs.
globalThis.game = { player, world, bag, doll, look, get state() { return state; }, get target() { return target?.label; } };
