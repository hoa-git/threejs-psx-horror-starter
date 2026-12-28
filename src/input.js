// Keyboard, mouse, gamepad and touch as one thing: input.move, input.turn, input.run and input.pressed("use").
// input.device is what the player touched last, so the hint can show the right button.

const KEYS = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "run", ShiftRight: "run" };
const ACTIONS = { KeyE: "use", Enter: "use", KeyF: "torch" };
const PAD_ACTIONS = { 0: "use", 2: "use", 3: "torch", 9: "pause" }; // by position: south, west, north, start
const DEAD_ZONE = 0.18;

export function createInput(canvas) {
  const held = new Set(), queue = new Set(), padHeld = new Set(), fingers = new Map();
  const finger = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  const input = {
    device: "keyboard", move: { x: 0, y: 0 }, turn: { x: 0, y: 0 }, run: false,
    // True once for each press.
    pressed: action => queue.delete(action),
    clear() { held.clear(); queue.clear(); look.x = look.y = finger.x = finger.y = 0; fingers.clear(); },
    update,
  };

  addEventListener("keydown", event => {
    input.device = "keyboard";
    if (KEYS[event.code]) held.add(KEYS[event.code]);
    if (ACTIONS[event.code] && !event.repeat) queue.add(ACTIONS[event.code]);
    if (event.code.startsWith("Arrow")) event.preventDefault();
  });
  addEventListener("keyup", event => held.delete(KEYS[event.code]));
  addEventListener("blur", () => input.clear());

  const captured = () => document.pointerLockElement === canvas;
  addEventListener("mousemove", event => {
    if (!captured()) return;
    look.x += event.movementX * 0.0022;
    look.y += event.movementY * 0.0022;
  });
  canvas.addEventListener("mousedown", () => { if (captured()) { input.device = "keyboard"; queue.add("use"); } });

  // Left half of the screen walks, right half looks, a short tap uses.
  canvas.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse") return;
    input.device = "touch";
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, since: event.timeStamp, walks: event.clientX < innerWidth / 2 });
  });
  canvas.addEventListener("pointermove", event => {
    const f = fingers.get(event.pointerId);
    if (!f) return;
    if (f.walks) {
      finger.x = Math.max(-1, Math.min(1, (event.clientX - f.x0) / 55));
      finger.y = Math.max(-1, Math.min(1, (event.clientY - f.y0) / 55));
    } else {
      look.x += (event.clientX - f.x) * 0.006;
      look.y += (event.clientY - f.y) * 0.006;
    }
    Object.assign(f, { x: event.clientX, y: event.clientY });
  });
  const lift = event => {
    const f = fingers.get(event.pointerId);
    if (!f) return;
    fingers.delete(event.pointerId);
    if (f.walks) finger.x = finger.y = 0;
    if (event.timeStamp - f.since < 260 && Math.hypot(f.x - f.x0, f.y - f.y0) < 12) queue.add("use");
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  // Call once per frame, before reading move, turn and run.
  function update(seconds) {
    const on = name => (held.has(name) ? 1 : 0);
    let x = on("right") - on("left") + finger.x, y = on("down") - on("up") + finger.y;
    input.turn = { x: look.x, y: look.y };
    look.x = look.y = 0;
    input.run = held.has("run") || Math.hypot(finger.x, finger.y) > 0.97;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      const [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => (Math.abs(pad.axes[i] ?? 0) > DEAD_ZONE ? pad.axes[i] : 0));
      if (lx || ly || rx || ry || pad.buttons.some(button => button.pressed)) input.device = "gamepad";
      x += lx; y += ly;
      input.turn.x += rx * 2.6 * seconds;
      input.turn.y += ry * 2.0 * seconds;
      input.run ||= Boolean(pad.buttons[6]?.pressed || pad.buttons[10]?.pressed);
      for (const [index, action] of Object.entries(PAD_ACTIONS)) {
        const id = `${pad.index}/${index}`;
        if (!pad.buttons[index]?.pressed) padHeld.delete(id);
        else if (!padHeld.has(id)) { padHeld.add(id); queue.add(action); }
      }
    }
    const length = Math.max(1, Math.hypot(x, y));
    input.move = { x: x / length, y: y / length };
  }
  return input;
}
