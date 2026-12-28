// Turns a level (src/levels) into three.js objects: walls, floors, doors, props, decals and lights.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CELL, HEIGHT, DOOR, walls, wallBoxes, edgeBox, zoneAt } from "./grid.js";
import { psxify, psxMaterial, psxTexture } from "./psx.js";

const PIECES = 3; // walls and floors are cut into 3 x 3, as on the console, so they warp less and light better
const textures = new THREE.TextureLoader();
const models = new GLTFLoader();
const texture = async name => {
  const map = psxTexture(await textures.loadAsync(`./textures/${name}.png`));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};

// Collects flat rectangles and makes one mesh per texture.
class Panels {
  constructor() { this.byTexture = new Map(); }

  // corners: bottom left, bottom right, top right, top left. uv: [u0, v0, u1, v1]
  add(name, corners, uv = [0, 0, 1, 1]) {
    if (!this.byTexture.has(name)) this.byTexture.set(name, { position: [], normal: [], uv: [] });
    const out = this.byTexture.get(name), [a, b, c, d] = corners;
    const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    const put = (s, t) => {
      const low = a.clone().lerp(b, s), high = d.clone().lerp(c, s), p = low.lerp(high, t);
      out.position.push(p.x, p.y, p.z);
      out.normal.push(normal.x, normal.y, normal.z);
      out.uv.push(uv[0] + (uv[2] - uv[0]) * s, uv[1] + (uv[3] - uv[1]) * t);
    };
    for (let i = 0; i < PIECES; i++) for (let j = 0; j < PIECES; j++) {
      const [s, t, s1, t1] = [i, j, i + 1, j + 1].map(n => n / PIECES);
      put(s, t); put(s1, t); put(s1, t1);
      put(s, t); put(s1, t1); put(s, t1);
    }
  }

  async build(options = {}) {
    return Promise.all([...this.byTexture].map(async ([name, data]) => {
      const geometry = new THREE.BufferGeometry();
      for (const [key, size] of [["position", 3], ["normal", 3], ["uv", 2]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
      return new THREE.Mesh(geometry, psxMaterial({ map: await texture(name), ...options }));
    }));
  }
}

// A point on a wall. t runs from 0 (left) to 1 (right) as you look at it from inside the cell.
function onWall(x, y, side, t, height, gap = 0) {
  const at = {
    n: [x + t, y, 0, 1], s: [x + 1 - t, y + 1, 0, -1], e: [x + 1, y + t, -1, 0], w: [x, y + 1 - t, 1, 0],
  }[side];
  return new THREE.Vector3(at[0] * CELL + at[2] * gap, height, at[1] * CELL + at[3] * gap);
}
const wallPanel = (x, y, side, t0, t1, h0, h1, gap) =>
  [onWall(x, y, side, t0, h0, gap), onWall(x, y, side, t1, h0, gap), onWall(x, y, side, t1, h1, gap), onWall(x, y, side, t0, h1, gap)];

function rooms(level, panels) {
  level.map.forEach((row, y) => [...row].forEach((_, x) => {
    const zone = level.zones[zoneAt(level, x, y)];
    if (!zone) return;
    const x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL, p = (a, h, b) => new THREE.Vector3(a, h, b);
    panels.add(zone.floor, [p(x0, 0, z1), p(x1, 0, z1), p(x1, 0, z0), p(x0, 0, z0)]);
    panels.add(zone.ceiling, [p(x0, HEIGHT, z0), p(x1, HEIGHT, z0), p(x1, HEIGHT, z1), p(x0, HEIGHT, z1)]);
  }));
  for (const { x, y, side, zone, door } of walls(level)) {
    const name = level.zones[zone].wall, left = (1 - DOOR.width / CELL) / 2, right = 1 - left, top = DOOR.height;
    const piece = (t0, t1, h0, h1) => panels.add(name, wallPanel(x, y, side, t0, t1, h0, h1), [t0, h0 / HEIGHT, t1, h1 / HEIGHT]);
    if (!door) piece(0, 1, 0, HEIGHT);
    else { piece(0, left, 0, HEIGHT); piece(right, 1, 0, HEIGHT); piece(left, right, top, HEIGHT); }
  }
}

function decalPanel({ at: [cx, cy], on, size, y = 1.2, turn = 0 }) {
  const gap = 0.012, half = size / 2;
  if (on === "floor") {
    return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => {
      const spot = new THREE.Vector3(a * half, gap, b * half).applyAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(turn));
      return spot.add(new THREE.Vector3(cx * CELL, 0, cy * CELL));
    });
  }
  // On a wall, "at" is a point on the edge of the cell, such as [0.5, 0] on the north wall of cell 0, 0.
  const across = on === "n" || on === "s" ? cx : cy;
  const line = on === "n" ? [Math.floor(cx), cy] : on === "s" ? [Math.floor(cx), cy - 1] : on === "w" ? [cx, Math.floor(cy)] : [cx - 1, Math.floor(cy)];
  const inside = across - Math.floor(across), t = on === "n" || on === "e" ? inside : 1 - inside, w = half / CELL;
  return wallPanel(line[0], line[1], on, t - w, t + w, y - half, y + half, gap);
}

export async function buildLevel(level, onProgress = () => {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(level.fog.color);
  scene.fog = new THREE.Fog(level.fog.color, level.fog.near, level.fog.far);
  scene.add(new THREE.AmbientLight(level.ambient, 1.6));

  const panels = new Panels(), decals = new Panels();
  rooms(level, panels);
  for (const decal of level.decals ?? []) decals.add(decal.texture, decalPanel(decal));

  const atlas = psxTexture(await textures.loadAsync("./models/atlas.png"));
  atlas.flipY = false; // the way glTF counts texture coordinates
  const names = [...new Set([...level.props, ...level.doors, { model: "door_frame" }].map(thing => thing.model))];
  let loaded = 0;
  const [walled, stained, sources] = await Promise.all([
    panels.build(), decals.build({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    Promise.all(names.map(async name => {
      const model = psxify((await models.loadAsync(`./models/${name}.glb`)).scene, atlas);
      onProgress(++loaded / names.length);
      return [name, model];
    })).then(Object.fromEntries),
  ]);
  scene.add(...walled, ...stained);

  const lights = level.lights.map(light => {
    const lamp = new THREE.PointLight(light.color, light.power, light.reach, 1.4);
    lamp.position.set(light.at[0] * CELL, light.y, light.at[1] * CELL);
    scene.add(lamp);
    return { ...light, lamp };
  });

  const props = level.props.map(prop => {
    const object = sources[prop.model].clone();
    object.position.set(prop.at[0] * CELL, prop.y ?? 0, prop.at[1] * CELL);
    object.rotation.y = -THREE.MathUtils.degToRad(prop.turn ?? 0);
    object.scale.setScalar(prop.scale ?? 1);
    scene.add(object);
    object.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(object, true);
    const stands = prop.solid !== false && !prop.item && !prop.doll && b.min.y < 1.2 && b.max.y > 0.3 && !prop.y;
    return { ...prop, object, home: object.position.clone(), box: stands ? { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z } : null };
  });

  const doors = level.doors.map(door => {
    const { x0, x1, z0, z1 } = edgeBox(...door.at, door.side), middle = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const place = new THREE.Group(), hinge = new THREE.Group(), leaf = sources[door.model].clone();
    place.position.copy(middle);
    if (door.side === "e" || door.side === "w") place.rotation.y = Math.PI / 2;
    hinge.position.x = -0.45; // the leaf is 0.9 m wide and turns around its left edge
    leaf.position.x = 0.45;
    hinge.add(leaf);
    place.add(hinge, sources.door_frame.clone());
    scene.add(place);
    const side = (1 - DOOR.width / CELL) / 2;
    return { ...door, hinge, middle, box: edgeBox(...door.at, door.side, side, 1 - side), open: 0, target: 0 };
  });

  return { scene, lights, props, doors, walls: wallBoxes(level) };
}
