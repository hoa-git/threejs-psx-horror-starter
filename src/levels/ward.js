// The whole level is this file. Change it, save, and the browser shows the new one.
//
// map:    one letter per cell of 2.5 x 2.5 m. The letter picks a zone below; a space is solid.
//         Walls appear by themselves at the edge of the map and between two different zones.
// doors:  an opening in the wall on one side (n, e, s, w) of a cell.
// props:  any file name from public/models. Places are in cells: [1.5, 0.5] is the middle of cell 1, 0.
export default {
  start: { at: [0.5, 0.6], facing: 108 }, // degrees, 0 is north (up in the map), 90 is east

  map: [
    "hhhaa ",
    "hhhaa ",
    "cccccc",
    " bb mm",
    " bb mm",
  ],

  zones: {
    h: { wall: "hospital_tile_green", floor: "hospital_floor_decayed", ceiling: "hospital_ceiling", ambience: "amb_hospital_calm", step: "tile" },
    a: { wall: "asylum_wall_ochre_blood", floor: "hospital_floor_decayed", ceiling: "basement_concrete", ambience: "amb_asylum_calm", step: "tile" },
    c: { wall: "asylum_wall_green_decayed", floor: "hospital_floor_decayed", ceiling: "hospital_ceiling", ambience: "amb_hospital_calm", step: "tile" },
    b: { wall: "basement_brick_decayed", floor: "basement_concrete_blood", ceiling: "basement_planks", ambience: "amb_basement_calm", step: "concrete" },
    m: { wall: "manor_wallpaper_red_peeling", floor: "manor_floor", ceiling: "manor_floor_blood", ambience: "amb_manor_calm", step: "wood" },
  },

  ambient: "#39404c",
  fog: { color: "#07080b", near: 2, far: 13 },

  // color, brightness, reach in metres, height in metres. flicker is optional.
  lights: [
    { at: [1.5, 1], color: "#cfe3d0", power: 9, reach: 7, y: 2.0 },
    { at: [2.5, 2.5], color: "#ffd9a0", power: 6, reach: 6, y: 2.0, flicker: true },
    { at: [4, 0.6], color: "#ffb070", power: 5, reach: 5, y: 2.0 },
    { at: [2.3, 4.2], color: "#ff9a50", power: 2.5, reach: 4, y: 0.6, flicker: true },
    { at: [4.6, 4.4], color: "#ff9a50", power: 4, reach: 5, y: 0.6, flicker: true },
  ],

  doors: [
    { at: [1, 1], side: "s", model: "door_hospital", sound: "door_swing_01" },
    { at: [4, 1], side: "s", model: "door_hospital", sound: "door_swing_01" },
    { at: [2, 2], side: "s", model: "door_manor", sound: "door_wood_open_01" },
    { at: [5, 2], side: "s", model: "door_manor", sound: "door_wood_open_01", needs: "key", locked: "Locked. It takes an old key." },
    { at: [5, 4], side: "e", model: "door_manor", sound: "door_wood_open_01", exit: true },
  ],

  props: [
    { model: "bulb_hanging", at: [1.5, 1], y: 1.95 },
    { model: "bulb_hanging", at: [2.5, 2.5], y: 1.95 },
    { model: "bulb_hanging", at: [4, 0.6], y: 1.95 },

    { model: "hospital_bed", at: [0.25, 1.5] },
    { model: "hospital_bed", at: [1.3, 0.47] },
    { model: "hospital_bed", at: [2.3, 0.47] },
    { model: "iv_stand", at: [1.72, 0.22] },
    { model: "privacy_screen", at: [0.8, 1.55], turn: 90 },
    { model: "wheelchair", at: [2.65, 1.6], turn: 215 },
    { model: "flashlight", at: [1.3, 0.62], y: 0.62, turn: 70, item: "torch", name: "torch", text: "A torch." },
    { model: "note_paper", at: [0.25, 1.35], y: 0.62, turn: 20, name: "note", text: "\"The key is under the house. Do not turn your back on the doll.\"" },

    { model: "lockers", at: [0.4, 2.17], turn: 180 },
    { model: "trash_can", at: [3.4, 2.82] },
    { model: "doll_sitting", at: [5.7, 2.5], turn: 270, scale: 1.7, doll: true },

    { model: "cell_bed", at: [3.2, 0.42] },
    { model: "desk_metal", at: [4.55, 0.18], turn: 180 },
    { model: "filing_cabinet", at: [4.88, 0.75], turn: 270 },
    { model: "first_aid_kit", at: [4.6, 0.18], y: 0.76, turn: 160 },

    { model: "shelf_jars", at: [1.1, 4], turn: 90 },
    { model: "cardboard_boxes", at: [2.7, 3.2], turn: 20 },
    { model: "paint_cans", at: [1.3, 4.8] },
    { model: "candles_melted", at: [2.3, 4.5], solid: false },
    { model: "key_old", at: [2.3, 4.7], y: 0.02, item: "key", name: "old key", text: "The key. Behind you, something small starts to walk.", wakes: true },

    { model: "rocking_chair", at: [4.3, 4.6], turn: 140 },
    { model: "armchair", at: [4.3, 3.35], turn: 40 },
    { model: "candles_melted", at: [4.75, 4.7], solid: false },
  ],

  decals: [
    { texture: "decal_blood_drag_1", at: [2.5, 2.5], on: "floor", size: 1.9, turn: 90 },
    { texture: "decal_blood_pool_2", at: [3.8, 1.3], on: "floor", size: 1.4 },
    { texture: "decal_mold_1", at: [0.5, 0], on: "n", size: 1.6, y: 1.5 },
    { texture: "decal_blood_splat_1", at: [1, 4], on: "s", size: 1.5, y: 1.2 },
    { texture: "decal_crack_1", at: [4, 2], on: "n", size: 1.5, y: 1.5 },
  ],
};
