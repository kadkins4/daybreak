/**
 * Workouts and the sessions done from them. A Workout is a reusable list of
 * exercises. A session starts as a copy of it and is kept on the day it was
 * done, so changing a session never changes the Workout.
 */
import { addDays, type DayKey } from "./day";
import type { DayEntry, Move } from "./log";

export type ExerciseKind = "sets" | "time" | "amrap";

export interface Exercise {
  id: string;
  name: string;
  /** Sets and reps, a length of time, or part of the Workout's AMRAP. */
  kind: ExerciseKind;
  sets: number;
  /** Reps in a set, or in one round of the AMRAP. */
  reps: number;
  /** Pounds. */
  weight: number | null;
  /** For a timed exercise. */
  minutes: number | null;
  /** A reel or video. It is opened where it lives and never copied. */
  link: string | null;
}

export interface Workout {
  id: string;
  name: string;
  /** Weekdays it falls on, Monday 1 to Sunday 7. */
  days: number[];
  /** Empty for one that is just a time, such as a class. */
  exercises: Exercise[];
  /** How long the AMRAP runs, when any exercise is part of it. */
  amrapMinutes: number | null;
  position: number;
  archived: boolean;
}

export interface DoneSet {
  reps: number;
  weight: number | null;
}

export interface SessionExercise extends Exercise {
  /** One place for each set. Null until it is done. */
  done: (DoneSet | null)[];
  /** Left out today, to fit the time or by choice. */
  out: boolean;
  /** What it stands in for today, when it was swapped in. */
  instead: string | null;
  /** Added today. */
  added: boolean;
}

/** How long there is today: minutes, or null for no limit. */
export type SessionLimit = number | null;

export interface Session {
  id: string;
  workoutId: string | null;
  /** Still being done. An open session is not counted yet. */
  open: boolean;
  limit: SessionLimit;
  exercises: SessionExercise[];
  amrap: {
    minutes: number;
    rounds: number;
    reps: number;
    /** When its clock was started, as an ISO time. */
    startedAt: string | null;
  } | null;
}

type Days = Readonly<Record<DayKey, DayEntry>>;

const SET_MINUTES = 2;
export const DEFAULT_AMRAP_MINUTES = 8;

/** Monday 1 to Sunday 7. */
export function weekdayOf(day: DayKey): number {
  return ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
}

export function workoutOn(
  workouts: readonly Workout[],
  weekday: number
): Workout | null {
  return (
    workouts.find((item) => !item.archived && item.days.includes(weekday)) ??
    null
  );
}

/** The Workouts that change when a weekday gets one, or gets none. */
export function planDay(
  workouts: readonly Workout[],
  weekday: number,
  workoutId: string | null
): Workout[] {
  return workouts.flatMap((item) => {
    const has = item.days.includes(weekday);
    if (has === (item.id === workoutId)) return [];
    const days = has
      ? item.days.filter((day) => day !== weekday)
      : [...item.days, weekday].sort();
    return [{ ...item, days }];
  });
}

/** "3 sets of 10", "5 minutes" or "10 a round". */
export function exerciseLine(exercise: Exercise): string {
  if (exercise.kind === "amrap") return `${exercise.reps} a round`;
  if (exercise.kind === "time") {
    return exercise.minutes ? `${exercise.minutes} minutes` : "For time";
  }
  return `${exercise.sets} ${exercise.sets === 1 ? "set" : "sets"} of ${exercise.reps}`;
}

function lengthOf(exercise: SessionExercise): number {
  return exercise.kind === "time"
    ? (exercise.minutes ?? 0)
    : exercise.sets * SET_MINUTES;
}

/**
 * Fits a session to the time there is. The AMRAP is kept, then exercises in
 * order while they fit. One already begun, added or swapped in always stays.
 */
export function fitSession(
  session: Session,
  limit: SessionLimit,
  amrapMinutes: number | null
): Session {
  const planned = amrapMinutes ?? DEFAULT_AMRAP_MINUTES;
  const amrap = session.amrap && {
    ...session.amrap,
    // A clock that is running keeps its length.
    minutes: session.amrap.startedAt
      ? session.amrap.minutes
      : limit === null
        ? planned
        : Math.min(planned, limit),
  };
  let left = limit === null ? Infinity : limit - (amrap?.minutes ?? 0);
  const keeps = (item: SessionExercise) =>
    item.added || item.instead !== null || item.done.some(Boolean);
  for (const item of session.exercises) {
    if (item.kind !== "amrap" && keeps(item)) left -= lengthOf(item);
  }
  const exercises = session.exercises.map((item) => {
    if (item.kind === "amrap" || keeps(item)) return { ...item, out: false };
    const fits = lengthOf(item) <= left;
    if (fits) left -= lengthOf(item);
    return { ...item, out: !fits };
  });
  return { ...session, limit, exercises, amrap };
}

export function toSessionExercise(exercise: Exercise): SessionExercise {
  return {
    ...exercise,
    done: Array.from(
      { length: exercise.kind === "sets" ? exercise.sets : 1 },
      () => null
    ),
    out: false,
    instead: null,
    added: false,
  };
}

/** A session copied from a Workout, using the weights of last time. */
export function startSession(
  id: string,
  workout: Workout,
  days: Days,
  day: DayKey
): Session {
  const exercises = workout.exercises.map((exercise) => {
    const last = lastTime(days, exercise.name, day, id);
    const weight = last?.filter((set) => set.weight !== null).at(-1)?.weight;
    return toSessionExercise({
      ...exercise,
      weight: weight ?? exercise.weight,
    });
  });
  const session: Session = {
    id,
    workoutId: workout.id,
    open: true,
    limit: null,
    exercises,
    amrap: exercises.some((item) => item.kind === "amrap")
      ? {
          minutes: workout.amrapMinutes ?? DEFAULT_AMRAP_MINUTES,
          rounds: 0,
          reps: 0,
          startedAt: null,
        }
      : null,
  };
  return fitSession(session, null, workout.amrapMinutes);
}

/** The day's moves from the newest day back, latest first in each day. */
function* movesBack(days: Days, until: DayKey): Generator<Move> {
  for (const day of Object.keys(days).sort().reverse()) {
    if (day > until) continue;
    yield* [...(days[day].moves ?? [])].reverse();
  }
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The sets done the last time an exercise was, before this session. */
export function lastTime(
  days: Days,
  name: string,
  until: DayKey,
  sessionId: string
): DoneSet[] | null {
  for (const move of movesBack(days, until)) {
    if (!move.session || move.session.id === sessionId) continue;
    for (const item of move.session.exercises) {
      if (item.kind !== "sets" || !sameName(item.name, name)) continue;
      const done = item.done.filter((set) => set !== null);
      if (done.length > 0) return done;
    }
  }
  return null;
}

/** "Last time 40 lb, 10 10 9", or each weight when they differed. */
export function lastTimeLine(sets: readonly DoneSet[]): string {
  const weights = new Set(sets.map((set) => set.weight));
  if (weights.size === 1) {
    const [weight] = weights;
    const reps = sets.map((set) => set.reps).join(" ");
    return `Last time ${weight === null ? "" : `${weight} lb, `}${reps}`;
  }
  return `Last time ${sets.map(setLabel).join(", ")}`;
}

/** "40 × 10", or "10 reps" with no weight. */
export function setLabel(set: DoneSet): string {
  return set.weight === null
    ? `${set.reps} reps`
    : `${set.weight} × ${set.reps}`;
}

/** Rounds and reps the last time a Workout's AMRAP was done. */
export function lastAmrap(
  days: Days,
  workoutId: string | null,
  until: DayKey,
  sessionId: string
): string | null {
  if (workoutId === null) return null;
  for (const move of movesBack(days, until)) {
    const session = move.session;
    if (!session?.amrap || session.id === sessionId) continue;
    if (session.workoutId !== workoutId) continue;
    const { rounds, reps } = session.amrap;
    if (rounds + reps > 0) return `Last time ${roundsLabel(rounds, reps)}`;
  }
  return null;
}

/** Seconds left on an AMRAP's clock. Null before it starts. */
export function amrapLeft(
  amrap: NonNullable<Session["amrap"]>,
  now: number
): number | null {
  if (!amrap.startedAt) return null;
  const passed = (now - Date.parse(amrap.startedAt)) / 1000;
  return Math.max(0, Math.ceil(amrap.minutes * 60 - passed));
}

/** A sound an AMRAP's clock still has to make, and how long until it. */
export interface AmrapCue {
  kind: "tick" | "end";
  /** Milliseconds from now. */
  wait: number;
}

/** The last three seconds counted down, then the end. None once it is over. */
export function amrapCues(
  amrap: NonNullable<Session["amrap"]>,
  now: number
): AmrapCue[] {
  if (!amrap.startedAt) return [];
  const end = Date.parse(amrap.startedAt) + amrap.minutes * 60_000 - now;
  return [3, 2, 1, 0]
    .map((seconds): AmrapCue => ({
      kind: seconds === 0 ? "end" : "tick",
      wait: end - seconds * 1000,
    }))
    .filter((cue) => cue.wait > 0);
}

export function roundsLabel(rounds: number, reps: number): string {
  const whole = `${rounds} ${rounds === 1 ? "round" : "rounds"}`;
  return reps > 0 ? `${whole} + ${reps} reps` : whole;
}

/** Another exercise in place of one, for this session only. */
export function swapExercise(
  session: Session,
  exerciseId: string,
  name: string,
  link: string | null
): Session {
  return {
    ...session,
    exercises: session.exercises.map((item) => {
      if (item.id !== exerciseId) return item;
      const original = item.instead ?? item.name;
      return {
        ...item,
        name,
        link,
        weight: null,
        done: item.done.map(() => null),
        instead: sameName(original, name) ? null : original,
      };
    }),
  };
}

/** True when today's list differs from the Workout it came from. */
export function sessionChanged(session: Session): boolean {
  return session.exercises.some(
    (item) => (item.added && !item.out) || item.instead !== null
  );
}

/**
 * A session's exercises as a plan to keep. Ones left out for time stay in
 * it. Weights are left as the session had them.
 */
export function exercisesToKeep(session: Session): Exercise[] {
  return session.exercises
    .filter((item) => !(item.added && item.out))
    .map(({ id, name, kind, sets, reps, weight, minutes, link }) => ({
      id,
      name,
      kind,
      sets,
      reps,
      weight,
      minutes,
      link,
    }));
}

/** A name for a changed Workout saved as a new one: "Lift A 2". */
export function nextName(name: string, taken: readonly string[]): string {
  const base = name.replace(/ \d+$/, "");
  for (let count = 2; ; count += 1) {
    const next = `${base} ${count}`;
    if (!taken.some((other) => sameName(other, next))) return next;
  }
}

/** Every exercise met before, newest first, with its latest link. */
export function knownExercises(
  workouts: readonly Workout[],
  days: Days
): { name: string; link: string | null }[] {
  const known = new Map<string, { name: string; link: string | null }>();
  const meet = (item: Exercise) => {
    const key = item.name.trim().toLowerCase();
    if (!key) return;
    const seen = known.get(key);
    if (!seen) known.set(key, { name: item.name, link: item.link });
    else if (!seen.link) seen.link = item.link;
  };
  for (const move of movesBack(days, "9999-12-31")) {
    move.session?.exercises.forEach(meet);
  }
  for (const workout of workouts) workout.exercises.forEach(meet);
  return [...known.values()];
}

/** A pasted address that is safe to open, or null. */
export function readLink(text: string): string | null {
  const found = /https?:\/\/\S+/i.exec(text.trim())?.[0];
  if (found) return found;
  return /^(?:www\.)?[\w-]+(?:\.[\w-]+)+\/\S*$/.test(text.trim())
    ? `https://${text.trim()}`
    : null;
}

/** The next planned Workout from a day on, within a week. */
export function nextWorkout(
  workouts: readonly Workout[],
  day: DayKey,
  doneOn: (day: DayKey) => boolean
): { day: DayKey; workout: Workout } | null {
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(day, offset);
    const workout = workoutOn(workouts, weekdayOf(date));
    if (workout && !(offset === 0 && doneOn(date))) {
      return { day: date, workout };
    }
  }
  return null;
}

/** A first week to change: three lifts and a class on the days between. */
export function starterWeek(newId: () => string): Workout[] {
  const exercise = (
    kind: ExerciseKind,
    name: string,
    reps: number,
    sets = 3
  ): Exercise => ({
    id: newId(),
    name,
    kind,
    sets: kind === "sets" ? sets : 1,
    reps,
    weight: null,
    minutes: null,
    link: null,
  });
  const workout = (
    position: number,
    name: string,
    days: number[],
    exercises: Exercise[],
    amrapMinutes: number | null = null
  ): Workout => ({
    id: newId(),
    name,
    days,
    exercises,
    amrapMinutes,
    position,
    archived: false,
  });
  return [
    workout(
      0,
      "Lift A",
      [1],
      [
        exercise("sets", "Goblet squat", 10),
        exercise("sets", "Bench press", 8),
        exercise("sets", "One-arm row", 10),
        exercise("amrap", "Kettlebell swing", 10),
        exercise("amrap", "Push-ups", 8),
      ],
      8
    ),
    workout(
      1,
      "Lift B",
      [3],
      [
        exercise("sets", "Romanian deadlift", 10),
        exercise("sets", "Overhead press", 8),
        exercise("sets", "Lat pulldown", 10),
        exercise("amrap", "Step-ups", 10),
        exercise("amrap", "Mountain climbers", 20),
      ],
      8
    ),
    workout(
      2,
      "Lift C",
      [5],
      [
        exercise("amrap", "Kettlebell swing", 12),
        exercise("amrap", "Push-ups", 10),
        exercise("amrap", "Dumbbell row", 10),
      ],
      15
    ),
    workout(3, "Hot yoga", [2, 4, 6], []),
  ];
}
