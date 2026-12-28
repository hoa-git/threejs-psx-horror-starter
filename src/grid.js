// The map as numbers: which walls exist, what blocks the way, how to walk from cell to cell. No three.js in here.
// Ground positions are { x, z } in metres. x grows to the east, z grows to the south.

export const CELL = 2.5;
export const HEIGHT = 2.5;
export const DOOR = { width: 1.0, height: 2.1 };
export const SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const WALL = 0.08; // half of the wall thickness, for collisions

export const zoneAt = (level, x, y) => (level.map[y]?.[x] ?? " ").trim();

// Every edge has two names, one from each cell. This gives both the same one.
export function edgeName(x, y, side) {
  if (side === "s") return `${x},${y + 1},n`;
  if (side === "e") return `${x + 1},${y},w`;
  return `${x},${y},${side}`;
}

// The walls seen from inside each cell: { x, y, side, zone, door }.
export function walls(level) {
  const doors = new Map((level.doors ?? []).map(door => [edgeName(...door.at, door.side), door]));
  const found = [];
  level.map.forEach((row, y) => [...row].forEach((_, x) => {
    const zone = zoneAt(level, x, y);
    if (!zone) return;
    for (const [side, [dx, dy]] of Object.entries(SIDES)) {
      if (zoneAt(level, x + dx, y + dy) !== zone) found.push({ x, y, side, zone, door: doors.get(edgeName(x, y, side)) });
    }
  }));
  return found;
}

// A box on the ground around a piece of wall. from and to run from 0 to 1 along the edge.
export function edgeBox(x, y, side, from = 0, to = 1) {
  const [dx, dy] = SIDES[side];
  const cx = (x + 0.5 + dx / 2) * CELL, cz = (y + 0.5 + dy / 2) * CELL;
  return dx
    ? { x0: cx - WALL, x1: cx + WALL, z0: (y + from) * CELL, z1: (y + to) * CELL }
    : { x0: (x + from) * CELL, x1: (x + to) * CELL, z0: cz - WALL, z1: cz + WALL };
}

export function wallBoxes(level) {
  const side = (1 - DOOR.width / CELL) / 2;
  return walls(level).flatMap(w => w.door
    ? [edgeBox(w.x, w.y, w.side, 0, side), edgeBox(w.x, w.y, w.side, 1 - side, 1)]
    : [edgeBox(w.x, w.y, w.side)]);
}

// Moves a round body out of every box it touches. Changes and returns pos.
export function pushOut(pos, radius, boxes) {
  for (let round = 0; round < 3; round++) {
    for (const b of boxes) {
      const nx = Math.max(b.x0, Math.min(b.x1, pos.x)), nz = Math.max(b.z0, Math.min(b.z1, pos.z));
      const dx = pos.x - nx, dz = pos.z - nz, distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance > 1e-6) {
        pos.x = nx + dx / distance * radius;
        pos.z = nz + dz / distance * radius;
      } else { // the centre is inside: leave through the nearest side
        const ways = [[pos.x - b.x0, -1, 0], [b.x1 - pos.x, 1, 0], [pos.z - b.z0, 0, -1], [b.z1 - pos.z, 0, 1]];
        const [depth, wx, wz] = ways.sort((p, q) => p[0] - q[0])[0];
        pos.x += wx * (depth + radius);
        pos.z += wz * (depth + radius);
      }
    }
  }
  return pos;
}

// True when nothing stands between two points.
export function clearLine(a, b, boxes) {
  return !boxes.some(box => {
    let enter = 0, leave = 1;
    for (const [from, to, low, high] of [[a.x, b.x, box.x0, box.x1], [a.z, b.z, box.z0, box.z1]]) {
      const way = to - from;
      if (Math.abs(way) < 1e-9) { if (from < low || from > high) return false; continue; }
      const t0 = (low - from) / way, t1 = (high - from) / way;
      enter = Math.max(enter, Math.min(t0, t1));
      leave = Math.min(leave, Math.max(t0, t1));
    }
    return enter <= leave;
  });
}

export const cellOf = pos => [Math.floor(pos.x / CELL), Math.floor(pos.z / CELL)];

// The shortest way as a list of cells, without the first one. isOpen(door) says whether a door can be walked through.
export function findPath(level, from, to, isOpen) {
  const blocked = new Set(walls(level).filter(w => !w.door || !isOpen(w.door)).map(w => edgeName(w.x, w.y, w.side)));
  const goal = to.join(), came = new Map([[from.join(), null]]), queue = [from];
  while (queue.length) {
    const cell = queue.shift();
    if (cell.join() === goal) {
      const path = [];
      for (let step = cell; came.get(step.join()); step = came.get(step.join())) path.unshift(step);
      return path;
    }
    for (const [side, [dx, dy]] of Object.entries(SIDES)) {
      const next = [cell[0] + dx, cell[1] + dy];
      if (!zoneAt(level, ...next) || came.has(next.join()) || blocked.has(edgeName(...cell, side))) continue;
      came.set(next.join(), cell);
      queue.push(next);
    }
  }
  return null;
}
