// The coffee shop's sound, made in the browser so it plays with no
// connection: chatter with no words in it, cups, a door with a bell, and
// layers that can be switched on. Web only, like the flight's sound.

/** The sound layers he can switch on and off. */
export interface CafeLayers {
  rain: boolean;
  fire: boolean;
  music: boolean;
  /** Street noise while the door is open. */
  street: boolean;
}

export const DEFAULT_LAYERS: CafeLayers = {
  rain: true,
  fire: false,
  music: false,
  street: false,
};

const MASTER = 0.85;
const VOICES = 9;
const LEVEL = { chatter: 0.5, cups: 0.35, door: 0.4, street: 0.6 };
const LAYER_LEVEL: Record<Exclude<keyof CafeLayers, "street">, number> = {
  rain: 0.32,
  fire: 0.5,
  music: 0.16,
};

interface Cafe {
  context: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
  layers: Record<Exclude<keyof CafeLayers, "street">, GainNode>;
  cups: GainNode;
  door: GainNode;
  streetGate: GainNode;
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

/** The bell over the door, the street while it is open, and it closing. */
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
  if (wanted.street) {
    const gate = made.streetGate.gain;
    gate.cancelScheduledValues(now);
    gate.setTargetAtTime(1, now, 0.15);
    gate.setTargetAtTime(0, now + 1.5, 0.12);
  }
}

const CHORDS = [
  [174.6, 220, 261.6, 329.6],
  [164.8, 196, 246.9, 293.7],
  [146.8, 174.6, 220, 261.6],
  [130.8, 164.8, 196, 246.9],
];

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
    layers: { rain: bus(0), fire: bus(0), music: bus(0) },
    cups: bus(LEVEL.cups),
    door: bus(LEVEL.door),
    streetGate: context.createGain(),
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
  hiss.connect(made.layers.rain);
  every(
    made,
    0.03,
    0.22,
    () => {
      if (!wanted.rain) return;
      const side = context.createStereoPanner();
      side.pan.value = between(-1, 1);
      side.connect(made.layers.rain);
      const level = between(0.05, 0.2);
      ping(made, between(900, 2600), context.currentTime, 0.04, level, side);
    },
    0
  );

  // Fireplace: a low roar, and crackles.
  const roar = context.createBiquadFilter();
  roar.type = "lowpass";
  roar.frequency.value = 260;
  const roarLevel = context.createGain();
  roarLevel.gain.value = 0.5;
  noiseFrom(made).connect(roar).connect(roarLevel).connect(made.layers.fire);
  every(
    made,
    0.04,
    0.6,
    () => {
      if (!wanted.fire) return;
      const now = context.currentTime;
      const snap = context.createBufferSource();
      snap.buffer = noise;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = between(1500, 5000);
      band.Q.value = 2;
      const gain = context.createGain();
      gain.gain.setValueAtTime(between(0.1, 0.5), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + between(0.01, 0.05));
      snap.connect(band).connect(gain).connect(made.layers.fire);
      snap.start(now, Math.random() * 5, 0.08);
    },
    0
  );

  // The street, heard only while the door is open.
  const traffic = context.createBiquadFilter();
  traffic.type = "lowpass";
  traffic.frequency.value = 900;
  made.streetGate.gain.value = 0;
  noiseFrom(made).connect(traffic).connect(made.streetGate);
  made.streetGate.connect(bus(LEVEL.street));

  // Quiet music: slow, soft chords, each a little out of tune.
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 900;
  tone.connect(made.layers.music);
  let step = 0;
  every(
    made,
    4,
    4,
    () => {
      if (!wanted.music) return;
      const now = context.currentTime;
      for (const pitch of CHORDS[step % CHORDS.length]) {
        const note = context.createOscillator();
        note.type = "triangle";
        note.frequency.value = pitch;
        note.detune.value = between(-9, 9);
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        note.connect(gain).connect(tone);
        note.start(now + between(0, 0.08));
        note.stop(now + 4.6);
      }
      step += 1;
    },
    0
  );

  return made;
}

function applyLayers() {
  if (!cafe) return;
  const now = cafe.context.currentTime;
  for (const name of ["rain", "fire", "music"] as const) {
    const level = wanted[name] ? LAYER_LEVEL[name] : 0;
    cafe.layers[name].gain.setTargetAtTime(level, now, 0.4);
  }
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
