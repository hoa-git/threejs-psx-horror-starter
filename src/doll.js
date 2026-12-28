// The doll: it walks to the player, but only while nobody looks at it.
import { CELL, cellOf, clearLine, findPath } from "./grid.js";
import { play } from "./sound.js";

const SPEED = 2.3; // metres per second. The player walks 2.0 and runs 3.6
const REACH = 0.75;

export function createDoll(level, prop) {
  const doll = { prop, awake: false, reset, update };
  let route = null, until = 0, steps = 0;
  const pos = prop.object.position;

  function reset() {
    doll.awake = false;
    pos.copy(prop.home);
    prop.object.rotation.y = -(prop.turn ?? 0) * Math.PI / 180;
    route = null;
    until = steps = 0;
  }

  // eyes: { x, z }. forward: { x, z }. blockers: boxes that hide the doll. Returns true when it reaches the player.
  function update(seconds, eyes, forward, blockers, isOpen) {
    if (!doll.awake) return false;
    const dx = eyes.x - pos.x, dz = eyes.z - pos.z, distance = Math.hypot(dx, dz);
    if (distance < REACH) return true;
    const inFront = -(dx * forward.x + dz * forward.z) / distance > 0.55; // a little wider than the picture
    if (inFront && clearLine(eyes, pos, blockers)) return false;

    until -= seconds;
    if (until <= 0) { route = findPath(level, cellOf(pos), cellOf(eyes), isOpen); until = 0.4; }
    if (!route) return false; // a closed door is in the way
    const next = route.length > 0 ? { x: (route[0][0] + 0.5) * CELL, z: (route[0][1] + 0.5) * CELL } : eyes;
    const wx = next.x - pos.x, wz = next.z - pos.z, left = Math.hypot(wx, wz), step = Math.min(left, SPEED * seconds);
    if (left > 1e-3) { pos.x += wx / left * step; pos.z += wz / left * step; }
    if (left < 0.1) route.shift();
    prop.object.rotation.y = Math.atan2(dx, dz) + Math.PI; // the model faces -z
    steps += step;
    if (steps > 0.45) { steps = 0; play("skitter_01", { at: pos, volume: 0.35, rate: 1.3 }); }
    return false;
  }
  return doll;
}
