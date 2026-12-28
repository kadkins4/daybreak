import { amrapCues, type Session } from "@daybreak/core";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { ringNotes, type Note } from "./chime";
import { readJson, writeJson } from "./storage";

// The sound of a workout's clock, made in the browser like the Journey's.
// Web only.

const MUTED = "daybreak.workout.muted";
/** Loud enough to hear over music in a gym. */
const LOUDNESS = 0.5;
/** A cue this many milliseconds late is skipped: the screen was asleep. */
const LATE = 1500;

type Sound = "start" | "tick" | "end";

const SOUNDS: Record<Sound, { notes: Note[]; length: number }> = {
  start: { notes: [{ pitch: 784, at: 0 }], length: 0.9 },
  tick: { notes: [{ pitch: 523.3, at: 0 }], length: 0.3 },
  // The Journey's landing chime.
  end: {
    notes: [
      { pitch: 523.3, at: 0 },
      { pitch: 659.3, at: 0.7 },
      { pitch: 784, at: 1.4 },
    ],
    length: 1.8,
  },
};

let context: AudioContext | null = null;

/** Makes sound possible. Browsers only allow this from a tap. */
function allowSound() {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return;
  context ??= new Context();
  if (context.state !== "running") void context.resume().catch(() => {});
}

function play(sound: Sound) {
  if (!context) return;
  const { notes, length } = SOUNDS[sound];
  ringNotes(context, notes, LOUDNESS, length);
}

/**
 * Sound for an open session's AMRAP clock while its card is on screen: a note as it
 * starts, the last three seconds, and a chime at the end.
 */
export function useAmrapSound(
  amrap: NonNullable<Session["amrap"]>,
  open: boolean
) {
  const [muted, setMuted] = useState(false);
  const { startedAt, minutes } = amrap;

  useEffect(() => {
    void readJson<boolean>(MUTED).then((saved) => setMuted(saved === true));
  }, []);

  useEffect(() => {
    // Not tied to the clock reaching zero, which could cancel the last chime.
    if (!open || muted) return;
    const from = Date.now();
    const timers = amrapCues(
      { startedAt, minutes, rounds: 0, reps: 0 },
      from
    ).map(({ kind, wait }) =>
      setTimeout(() => {
        // Nothing is queued on a sleeping context, or it would all sound at
        // once when the context wakes.
        if (context?.state !== "running") return;
        if (Date.now() - from - wait < LATE) play(kind);
      }, wait)
    );
    return () => timers.forEach(clearTimeout);
  }, [open, muted, startedAt, minutes]);

  // Any tap brings sound back after a reload or a locked phone.
  useEffect(() => {
    if (!open || muted || Platform.OS !== "web") return;
    const onTap = () => {
      const clock = { startedAt, minutes, rounds: 0, reps: 0 };
      if (amrapCues(clock, Date.now()).length > 0) allowSound();
    };
    window.addEventListener("click", onTap);
    return () => window.removeEventListener("click", onTap);
  }, [open, muted, startedAt, minutes]);

  return {
    muted,
    /** Call from the tap that starts the clock. */
    started() {
      if (muted) return;
      allowSound();
      play("start");
    },
    toggle() {
      if (muted) allowSound();
      setMuted(!muted);
      void writeJson(MUTED, !muted);
    },
  };
}

/** Keeps the screen on while true, since a locked phone stops the clock's sound. */
export function useScreenAwake(on: boolean) {
  useEffect(() => {
    if (!on || Platform.OS !== "web" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (over) void next.release();
        else lock = next;
      } catch {
        // Refused, on low battery for one. The clock still runs.
      }
    };
    void hold();
    // The browser lets go whenever the page is hidden.
    document.addEventListener("visibilitychange", hold);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [on]);
}
