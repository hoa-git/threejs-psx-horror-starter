import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import level from "../src/levels/ward.js";
import { CELL, cellOf, clearLine, edgeName, findPath, pushOut, wallBoxes, walls, zoneAt } from "../src/grid.js";

const tiny = { map: ["ab", "a "], doors: [{ at: [0, 0], side: "e" }] };
const file = path => existsSync(new URL(`../public/${path}`, import.meta.url));

test("an edge has the same name from both sides", () => {
  assert.equal(edgeName(0, 0, "e"), edgeName(1, 0, "w"));
  assert.equal(edgeName(2, 1, "s"), edgeName(2, 2, "n"));
});

test("walls stand between zones and at the edge, not inside a zone", () => {
  const found = walls(tiny).map(w => `${w.x}${w.y}${w.side}${w.door ? "+" : ""}`).sort();
  assert.deepEqual(found, ["00e+", "00n", "00w", "01e", "01s", "01w", "10e", "10n", "10s", "10w+"].sort());
});

test("a body cannot pass a wall but fits through a door", () => {
  const boxes = wallBoxes(tiny), middle = CELL / 2;
  assert.ok(pushOut({ x: middle, z: 0.05 }, 0.27, boxes).z >= 0.27);
  const inDoor = pushOut({ x: CELL, z: middle }, 0.27, boxes);
  assert.deepEqual([inDoor.x, inDoor.z], [CELL, middle]);
});

test("a wall blocks the view, a doorway does not", () => {
  const boxes = wallBoxes(tiny), z = CELL / 2;
  assert.equal(clearLine({ x: 1, z }, { x: 4, z }, boxes), true);
  assert.equal(clearLine({ x: 1, z: 0.3 }, { x: 4, z: 0.3 }, boxes), false);
});

test("paths go through open doors only", () => {
  assert.deepEqual(findPath(tiny, [0, 1], [1, 0], () => true), [[0, 0], [1, 0]]);
  assert.equal(findPath(tiny, [0, 1], [1, 0], () => false), null);
});

test("the level is complete: every room can be reached and every file exists", () => {
  const start = cellOf({ x: level.start.at[0] * CELL, z: level.start.at[1] * CELL });
  level.map.forEach((row, y) => [...row].forEach((_, x) => {
    if (zoneAt(level, x, y)) assert.ok(findPath(level, start, [x, y], () => true), `no way to ${x},${y}`);
  }));
  for (const door of level.doors) assert.ok(walls(level).some(w => w.door === door), `door ${door.at} is not in a wall`);
  for (const { model } of [...level.props, ...level.doors]) assert.ok(file(`models/${model}.glb`), model);
  for (const { texture } of level.decals) assert.ok(file(`textures/${texture}.png`), texture);
  for (const zone of Object.values(level.zones)) {
    for (const name of [zone.wall, zone.floor, zone.ceiling]) assert.ok(file(`textures/${name}.png`), name);
    for (const name of [zone.ambience, `step_${zone.step}_01`, `step_${zone.step}_03`]) assert.ok(file(`sounds/${name}.mp3`), name);
  }
});

test("the key can be reached without the key", () => {
  const at = item => level.props.find(prop => prop.item === item).at.map(Math.floor);
  assert.ok(findPath(level, level.start.at.map(Math.floor), at("key"), door => !door.needs));
});
