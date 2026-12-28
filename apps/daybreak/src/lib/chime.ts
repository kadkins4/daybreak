export interface Note {
  /** Hertz. */
  pitch: number;
  /** Seconds from now. */
  at: number;
}

/** Rings bell-like notes, for a Journey's chimes and a workout's clock. */
export function ringNotes(
  context: AudioContext,
  notes: readonly Note[],
  loudness: number,
  /** Seconds each note takes to fade. */
  length = 1.8
) {
  for (const note of notes) {
    const start = context.currentTime + 0.05 + note.at;
    const level = context.createGain();
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(loudness, start + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    // Straight to the speakers, so it rings on as a flight's engines fade.
    level.connect(context.destination);
    for (const [multiple, share] of [
      [1, 1],
      [2, 0.18],
    ]) {
      const tone = context.createOscillator();
      tone.type = "sine";
      tone.frequency.value = note.pitch * multiple;
      const part = context.createGain();
      part.gain.value = share;
      tone.connect(part).connect(level);
      tone.start(start);
      tone.stop(start + length + 0.1);
    }
  }
}
