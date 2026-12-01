// The coffee shop's sound, made in the browser so it plays with no
// connection: chatter with no words in it, cups, a door with a bell, and
// rain outside that can be switched off. Web only, like the flight's sound.

/** The sound layers he can switch on and off. */
export interface CafeLayers {
  rain: boolean;
}

export const DEFAULT_LAYERS: CafeLayers = { rain: true };

const MASTER = 0.85;
const VOICES = 9;
const LEVEL = { chatter: 0.5, cups: 0.35, door: 0.4, rain: 0.32 };

interface Cafe {
  context: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
  rain: GainNode;
  cups: GainNode;
  door: GainNode;
  /** False once the café is closed, which ends every repeating sound. */
  open: boolean;
}

let cafe: Cafe | null = null;
let wanted: CafeLayers = DEFAULT_LAYERS;
let stopping: ReturnType<typeof setTimeout> | null = null;

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

/** Runs `sound` again and again at random gaps while the café is open. */
function every(
  made: Cafe,
  low: number,
  high: number,
  sound: () => void,
  first = between(low, high) / 2
) {
  const next = () => {
    if (!made.open) return;
    // Nothing new is started while the sound is paused.
    if (made.context.state === "running") sound();
    setTimeout(next, between(low, high) * 1000);
  };
  setTimeout(next, first * 1000);
}

function noiseFrom(made: Cafe): AudioBufferSourceNode {
  const source = made.context.createBufferSource();
  source.buffer = made.noise;
  source.loop = true;
  source.start(0, Math.random() * 5);
  return source;
}

/** A short ringing tone: a cup, a bell, a raindrop. */
function ping(
  made: Cafe,
  pitch: number,
  at: number,
  length: number,
  level: number,
  out: AudioNode
) {
  const tone = made.context.createOscillator();
  tone.type = "sine";
  tone.frequency.value = pitch;
  const gain = made.context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  tone.connect(gain).connect(out);
  tone.start(at);
  tone.stop(at + length + 0.05);
}

/**
 * One person talking: noise through two moving vowel filters, with its
 * loudness jumping at the pace of syllables and stopping for breath.
 */
function voice(made: Cafe, out: AudioNode) {
  const { context } = made;
  const low = context.createBiquadFilter();
  low.type = "bandpass";
  low.Q.value = 5;
  const high = context.createBiquadFilter();
  high.type = "bandpass";
  high.Q.value = 7;
  const level = context.createGain();
  level.gain.value = 0;
  const side = context.createStereoPanner();
  side.pan.value = between(-0.9, 0.9);
  const source = noiseFrom(made);
  source.connect(low).connect(level);
  source.connect(high).connect(level);
  level.connect(side).connect(out);
  const pitch = between(0.8, 1.25);
  const loud = between(0.4, 1);
  const speak = () => {
    if (!made.open) return;
    const now = context.currentTime;
    const talking = Math.random() < 0.72;
    const syllable = between(0.11, 0.26);
    if (talking) {
      low.frequency.setTargetAtTime(between(280, 780) * pitch, now, 0.03);
      high.frequency.setTargetAtTime(between(950, 2300) * pitch, now, 0.03);
      level.gain.setTargetAtTime(between(0.25, 1) * loud, now, 0.025);
      level.gain.setTargetAtTime(0.05, now + syllable * 0.6, 0.04);
    } else level.gain.setTargetAtTime(0, now, 0.08);
    setTimeout(speak, (talking ? syllable : between(0.3, 1.6)) * 1000);
  };
  speak();
}

function cup(made: Cafe) {
  const side = made.context.createStereoPanner();
  side.pan.value = between(-0.8, 0.8);
  side.connect(made.cups);
  const pitch = between(2100, 3400);
  const taps = Math.random() < 0.5 ? 1 : 2;
  for (let tap = 0; tap < taps; tap++) {
    const at = made.context.currentTime + tap * between(0.07, 0.16);
    ping(made, pitch, at, 0.25, 0.5, side);
    ping(made, pitch * 1.52, at, 0.18, 0.3, side);
    ping(made, pitch * 2.31, at, 0.1, 0.18, side);
  }
}

/** The bell over the door, and the door closing. */
function door(made: Cafe) {
  const { context } = made;
  const now = context.currentTime;
  ping(made, 1318, now, 1.6, 0.22, made.door);
  ping(made, 1976, now, 1.1, 0.12, made.door);
  ping(made, 1568, now + 0.22, 1.5, 0.18, made.door);
  ping(made, 2349, now + 0.22, 1.0, 0.1, made.door);
  const thud = context.createOscillator();
  thud.frequency.setValueAtTime(110, now + 1.5);
  thud.frequency.exponentialRampToValueAtTime(48, now + 1.75);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now + 1.5);
  gain.gain.linearRampToValueAtTime(0.5, now + 1.51);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
  thud.connect(gain).connect(made.door);
  thud.start(now + 1.5);
  thud.stop(now + 2);
}

function build(): Cafe | null {
  if (typeof window === "undefined") return null;
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return null;
  const context = new Context();

  const master = context.createGain();
  master.gain.value = 0;
  // Keeps a cup, the bell and a loud voice landing together from clipping.
  master
    .connect(context.createDynamicsCompressor())
    .connect(context.destination);

  const length = context.sampleRate * 6;
  const noise = context.createBuffer(1, length, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < length; index++) {
    samples[index] = Math.random() * 2 - 1;
  }

  const bus = (level: number) => {
    const gain = context.createGain();
    gain.gain.value = level;
    gain.connect(master);
    return gain;
  };
  const made: Cafe = {
    context,
    master,
    noise,
    rain: bus(0),
    cups: bus(LEVEL.cups),
    door: bus(LEVEL.door),
    open: true,
  };

  // Chatter, in a room with a little echo and a low murmur under it.
  const room = context.createBiquadFilter();
  room.type = "lowpass";
  room.frequency.value = 2600;
  const echo = context.createDelay();
  echo.delayTime.value = 0.09;
  const back = context.createGain();
  back.gain.value = 0.35;
  room.connect(bus(LEVEL.chatter));
  room.connect(echo).connect(back).connect(room);
  for (let count = 0; count < VOICES; count++) voice(made, room);
  const murmur = context.createBiquadFilter();
  murmur.type = "bandpass";
  murmur.frequency.value = 420;
  murmur.Q.value = 0.6;
  const murmurLevel = context.createGain();
  murmurLevel.gain.value = 0.12;
  noiseFrom(made).connect(murmur).connect(murmurLevel).connect(room);

  every(made, 6, 20, () => cup(made));
  every(made, 35, 90, () => door(made));

  // Rain: a steady hiss, and drops on the glass.
  const above = context.createBiquadFilter();
  above.type = "highpass";
  above.frequency.value = 1400;
  const below = context.createBiquadFilter();
  below.type = "lowpass";
  below.frequency.value = 7000;
  const hiss = context.createGain();
  hiss.gain.value = 0.22;
  noiseFrom(made).connect(above).connect(below).connect(hiss);
  hiss.connect(made.rain);
  every(
    made,
    0.03,
    0.22,
    () => {
      if (!wanted.rain) return;
      const side = context.createStereoPanner();
      side.pan.value = between(-1, 1);
      side.connect(made.rain);
      const level = between(0.05, 0.2);
      ping(made, between(900, 2600), context.currentTime, 0.04, level, side);
    },
    0
  );

  return made;
}

function applyLayers() {
  if (!cafe) return;
  const level = wanted.rain ? LEVEL.rain : 0;
  cafe.rain.gain.setTargetAtTime(level, cafe.context.currentTime, 0.4);
}

/** Which layers should play. Kept even while the sound is off. */
export function setCafeLayers(layers: CafeLayers) {
  wanted = layers;
  applyLayers();
}

/**
 * Starts or resumes the café. Browsers only allow this after a tap. True
 * when sound is available.
 */
export function startCafe(): boolean {
  if (stopping) {
    clearTimeout(stopping);
    stopping = null;
  }
  cafe ??= build();
  if (!cafe) return false;
  const { context, master } = cafe;
  void context.resume();
  applyLayers();
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setTargetAtTime(MASTER, context.currentTime, 0.6);
  return true;
}

/** Quiet while the session is paused. `startCafe` brings it back. */
export function pauseCafe() {
  if (!cafe) return;
  const { context, master } = cafe;
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setTargetAtTime(0, context.currentTime, 0.15);
  if (stopping) clearTimeout(stopping);
  stopping = setTimeout(() => void cafe?.context.suspend(), 900);
}

/** Fades the café out over a number of seconds and closes it. */
export function stopCafe(fadeSeconds: number) {
  if (!cafe) return;
  const ending = cafe;
  const { context, master } = ending;
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setTargetAtTime(0, context.currentTime, fadeSeconds / 4 + 0.01);
  if (stopping) clearTimeout(stopping);
  stopping = setTimeout(
    () => {
      ending.open = false;
      void ending.context.close();
      if (cafe === ending) cafe = null;
      stopping = null;
    },
    fadeSeconds * 1000 + 200
  );
}
