# three.js PSX Horror Starter

A small first person horror game with the PS1 look, complete from the title screen to two endings. Clone it, change one
level file, and you have your own.

<img src="media/demo.gif" width="640" alt="A walk through the ward: a torch, a door, a cellar and a doll that moves while you look away">

```
npm install
npm run dev
```

* **Plain three.js and Vite.** About 900 lines of JavaScript. No framework, no physics library.
* **The PS1 look is one file.** `src/psx.js` patches normal three.js materials: snapped corners, warped textures, 15 bit
  colour with dither, 240 lines. Lights and fog keep working.
* **The level is one file.** Rooms are letters in a text map. Walls and doorways build themselves.
* **The parts a horror game needs.** Locked doors, items, notes, a torch, footsteps for each floor, sound that comes from
  a place, and an enemy that finds its way and stops while you watch it.
* **Keyboard and mouse, gamepad, touch.** The button hint follows the device.
* **Assets included.** 37 models, 65 textures and 24 sounds, all CC0. Commercial games are fine.

<img src="media/doll.png" width="420" alt="The doll in the corridor"> <img src="media/corridor.png" width="420" alt="The corridor with the cellar door">

## Make it yours

**The level** is `src/levels/ward.js`. One letter is one cell of 2.5 by 2.5 metres:

```js
map: [
  "hhhaa ",
  "hhhaa ",
  "cccccc",
  " bb mm",
  " bb mm",
],
zones: {
  h: { wall: "hospital_tile_green", floor: "hospital_floor_decayed", ceiling: "hospital_ceiling", ambience: "amb_hospital_calm", step: "tile" },
```

A wall appears between two different letters. A door is an opening in one side of a cell:

```js
{ at: [5, 2], side: "s", model: "door_manor", sound: "door_wood_open_01", needs: "key", locked: "Locked. It takes an old key." },
```

A prop is any file in `public/models`. Give it `text` and the player can read it, give it `item` and they can take it:

```js
{ model: "key_old", at: [2.3, 4.7], y: 0.02, item: "key", name: "old key", text: "The key." },
```

`npm test` checks your level too: every room can be reached, every file exists, and the key is not behind its own door.

**The look** can be changed while the game runs. Open the browser console:

```js
game.look.affine.value = 1    // full texture warping. 0 turns it off
game.look.colors.value = 255  // full colour. 31 is the PS1
game.look.snap.value.set(160, 120)  // shakier corners
```

**Only want the shader?** Copy `src/psx.js` into your project:

```js
const renderer = psxRenderer(canvas);
psxResize(renderer, camera, innerWidth, innerHeight); // again on every resize
psxify(gltf.scene); // any model you loaded
```

and give the canvas `image-rendering: pixelated` in CSS. Cut very large walls and floors into smaller pieces, as the PS1
games did, or the warping gets too strong.

## Where things are

| File | What it does |
|---|---|
| `src/main.js` | The game: player, doors, items, menu |
| `src/levels/ward.js` | The level |
| `src/build.js` | Turns the level into meshes and lights |
| `src/grid.js` | Walls, collision, line of sight and path finding, without three.js |
| `src/doll.js` | The enemy |
| `src/psx.js` | The PS1 look |
| `src/input.js` | Keyboard, mouse, gamepad, touch |
| `src/sound.js` | Sounds, loops, background |

**Your own loops:** a sound played with `loop: true` needs 0.1 s of its own end before the start, and 0.1 s of its start
after the end. MP3 files have a short gap otherwise.

## Controls

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD or arrows | Left stick | Drag on the left half |
| Look | Mouse | Right stick | Drag on the right half |
| Use | E or click | Bottom or left face button | Tap |
| Torch | F | Top face button | Turns on when you take it |
| Run | Shift | Left trigger or left stick click | Drag to the limit |
| Pause | Esc | Start | |

## Put it online

`npm run build` writes the game to `dist`. All links are relative, so the folder runs anywhere: zip its content for an
itch.io HTML5 page, or let `.github/workflows/pages.yml` publish it to GitHub Pages (choose Settings > Pages > Source:
GitHub Actions once).

## Tests

```
npm test                          # level and grid logic
npm run build
npx playwright install chromium
npm run play                      # plays the game to both endings in a headless browser
```

## License

Code: MIT. Models, textures, sounds, button pictures and font: CC0. See [LICENSE.md](LICENSE.md).

The models, textures and sounds are part of the free tiers of three packs on itch.io, which have many more in their paid tiers:
[PSX Horror Textures](https://hoakit.itch.io/psx-horror-textures-pack),
[PSX Horror Props](https://hoakit.itch.io/psx-horror-props-pack) and
[PSX Horror Sound Effects](https://hoakit.itch.io/psx-horror-sound-effects-pack).
