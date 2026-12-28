// Small sound player. Files are in public/sounds. Browsers only start sound after a click, so call start() from one.

const LOOP_PAD = 0.1; // loop files carry this many seconds of their own end and start on both sides, so MP3 loops without a gap
let context = null, output = null;
const files = new Map();

export function start() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0.8;
    output.connect(context.destination);
  }
  return context.resume();
}
export const pause = () => context?.suspend();

function load(name) {
  if (!files.has(name)) {
    files.set(name, fetch(`./sounds/${name}.mp3`).then(reply => {
      if (!reply.ok) throw new Error(`no sound called ${name}`);
      return reply.arrayBuffer();
    }).then(data => context.decodeAudioData(data)));
  }
  return files.get(name);
}

// play("door_slam_01", { at: { x, z } }) is heard from that place. loop: true needs a file with LOOP_PAD.
// Returns { volume(v), stop(seconds) }.
export function play(name, { volume = 0.8, at = null, loop = false, rate = 1 } = {}) {
  if (!context) return { volume() {}, stop() {} };
  const gain = context.createGain(), source = context.createBufferSource();
  let stopped = false, playing = false;
  gain.gain.value = volume;
  source.connect(gain);
  if (at) {
    const place = new PannerNode(context, { panningModel: "HRTF", refDistance: 1.4, rolloffFactor: 1.1, positionX: at.x, positionY: at.y ?? 1.2, positionZ: at.z });
    gain.connect(place).connect(output);
  } else gain.connect(output);
  load(name).then(buffer => {
    if (stopped) return;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    if (loop) Object.assign(source, { loop: true, loopStart: LOOP_PAD, loopEnd: buffer.duration - LOOP_PAD });
    source.start(0, loop ? LOOP_PAD : 0);
    playing = true;
  }).catch(error => console.warn(error.message)); // a missing sound must not stop the game
  return {
    volume(value) { gain.gain.setTargetAtTime(value, context.currentTime, 0.4); },
    stop(seconds = 0.2) {
      if (stopped) return;
      stopped = true;
      gain.gain.setTargetAtTime(0, context.currentTime, seconds);
      if (playing) source.stop(context.currentTime + seconds * 6);
    },
  };
}

export function listen(position, forward) {
  if (!context) return;
  const ear = context.listener;
  if (!ear.positionX) { ear.setPosition(...position); ear.setOrientation(...forward, 0, 1, 0); return; } // Firefox
  [ear.positionX.value, ear.positionY.value, ear.positionZ.value] = position;
  [ear.forwardX.value, ear.forwardY.value, ear.forwardZ.value] = forward;
}

// One background loop at a time, with a fade between two.
let bed = null, bedName = "";
export function ambience(name) {
  if (name === bedName) return;
  bed?.stop(0.5);
  bedName = name;
  bed = name ? play(name, { loop: true, volume: 0 }) : null;
  bed?.volume(0.6);
}
