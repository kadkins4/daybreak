/**
 * The Log: one day, in the order it happened. A day's answers sit on three
 * rows. Sleep, energy and naps are on the day's own Night. What comes before
 * the next sleep (supplements, caffeine, drinks, wind-down, the Day Note) is
 * on tomorrow's Night, where the Sleep Log has always kept it. Weight, food
 * and movement are on the day itself.
 */
import { addDays, dayFor, minutesIntoDay, type DayKey } from "./day";
import type { SaidFact } from "./say";
import {
  ENERGY_LEVELS,
  formatHours,
  sleepHours,
  type SleepEntry,
  type SleepPatch,
} from "./sleep";
import { formatClock } from "./weather";
import type { Session } from "./workout";

export type MealSlot = "breakfast" | "lunch" | "dinner";
export const MEAL_SLOTS: readonly [MealSlot, string][] = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
];

export interface Meal {
  slot: MealSlot;
  /** What it was, as written. */
  note: string;
  minutes: number | null;
}

/** A walk or a workout. */
export interface Move {
  /** Tells it from the others of its day. Missing on older ones. */
  id?: string;
  kind: "walk" | "workout";
  name: string;
  /** How long it took, in minutes. */
  length: number | null;
  /** When it started, in minutes since midnight. */
  minutes: number | null;
  /** What was done in it, when it was done from a Workout. */
  session?: Session;
}

/** An open session is still being done, so it does not count yet. */
export const moveCounts = (move: Move): boolean => !move.session?.open;

/** What a day holds beyond the Sleep Log. Null means not answered. */
export interface DayEntry {
  day: DayKey;
  /** Pounds. */
  weight: number | null;
  meals: Meal[] | null;
  moves: Move[] | null;
}

export type DayPatch = Partial<Omit<DayEntry, "day">>;

type Nights = Readonly<Record<DayKey, SleepEntry>>;
type Days = Readonly<Record<DayKey, DayEntry>>;

export function emptyDayEntry(day: DayKey): DayEntry {
  return { day, weight: null, meals: null, moves: null };
}

/** Saved days with this screen's unsent changes laid over them. */
export function applyDayPatches(
  days: Days,
  patches: Readonly<Record<DayKey, DayPatch>>
): Record<DayKey, DayEntry> {
  const next = { ...days };
  for (const [day, patch] of Object.entries(patches)) {
    next[day] = { ...(next[day] ?? emptyDayEntry(day)), ...patch, day };
  }
  return next;
}

/** The Night that holds what was done on a day before going to bed. */
export const nightAfter = (day: DayKey): DayKey => addDays(day, 1);

export type LogRowKind =
  | "sleep"
  | "weight"
  | "supplements"
  | MealSlot
  | "walk"
  | "workout"
  | "nap"
  | "energy"
  | "caffeine"
  | "drinks"
  | "windDown"
  | "dayNote";

export interface LogRow {
  /** The kind, with its place in the list for walks and workouts. */
  id: string;
  kind: LogRowKind;
  title: string;
  /** What was logged, or null when it was not. */
  value: string | null;
  /** When it happened, when that is known. */
  minutes: number | null;
  /** Where a walk or workout sits in the day's list. */
  index: number | null;
  /** Next is the one to fill now. Later has not come yet. */
  state: "logged" | "next" | "open" | "later";
}

/** Where each row sits, and when it comes due, while its time is unknown. */
const USUAL_TIME: Record<LogRowKind, number> = {
  sleep: 4 * 60,
  weight: 6 * 60 + 45,
  supplements: 7 * 60,
  walk: 7 * 60 + 30,
  breakfast: 8 * 60,
  lunch: 12 * 60 + 30,
  caffeine: 14 * 60,
  energy: 15 * 60,
  nap: 15 * 60 + 30,
  workout: 17 * 60,
  dinner: 18 * 60 + 30,
  drinks: 20 * 60 + 30,
  windDown: 21 * 60,
  dayNote: 21 * 60 + 15,
};

/** Rows many days have nothing for. */
const MAY_NOT_HAPPEN: ReadonlySet<LogRowKind> = new Set([
  "nap",
  "caffeine",
  "walk",
]);

/** Minutes since the 4:00 am start of a day, so 1:00 am comes last. */
const intoLog = (minutes: number) => (minutes - 4 * 60 + 1440) % 1440;

function moveValue(move: Move): string {
  if (move.session?.open) return "Going";
  return move.length === null ? "Done" : `${move.length} min`;
}

/**
 * A day as rows from waking to bed. Unfilled rows wait at their usual time.
 * `now` is minutes since midnight when the day is still going, or null for a
 * day that is over, where nothing is next and nothing is marked as missed.
 * `planned` is the name of the day's Workout.
 */
export function logRows(
  day: DayKey,
  nights: Nights,
  days: Days,
  now: number | null,
  planned: string | null = null
): LogRow[] {
  const night = nights[day];
  const after = nights[nightAfter(day)];
  const entry = days[day];
  const rows: Omit<LogRow, "state">[] = [];
  const add = (
    kind: LogRowKind,
    title: string,
    value: string | null,
    minutes: number | null = null,
    index: number | null = null
  ) =>
    rows.push({
      id: index === null ? kind : `${kind}-${index}`,
      kind,
      title,
      value,
      minutes,
      index,
    });

  const hours = night ? sleepHours(night) : null;
  add(
    "sleep",
    "Slept",
    hours && `${hours.estimated ? "About " : ""}${formatHours(hours.asleep)}`,
    night?.lightsOut ?? null
  );
  add("weight", "Weight", entry?.weight == null ? null : `${entry.weight} lb`);
  const pills = after?.supplements;
  add(
    "supplements",
    "Supplements",
    pills == null ? null : pills.length ? `${pills.length} taken` : "None"
  );
  for (const [slot, title] of MEAL_SLOTS) {
    const meal = entry?.meals?.find((item) => item.slot === slot);
    add(slot, title, meal ? meal.note || "Eaten" : null, meal?.minutes);
  }
  for (const kind of ["walk", "workout"] as const) {
    let any = false;
    (entry?.moves ?? []).forEach((move, index) => {
      if (move.kind !== kind) return;
      any = true;
      add(kind, move.name, moveValue(move), move.minutes, index);
    });
    if (!any)
      add(kind, kind === "walk" ? "Walk" : (planned ?? "Workout"), null);
  }
  add(
    "energy",
    "Afternoon energy",
    ENERGY_LEVELS.find(([level]) => level === night?.energy)?.[1] ?? null
  );
  add(
    "nap",
    "Nap",
    night?.napped == null
      ? null
      : !night.napped
        ? "None"
        : night.napMinutes
          ? `${night.napMinutes} min`
          : "Yes"
  );
  add(
    "caffeine",
    "Last caffeine",
    after?.noCaffeine
      ? "None"
      : after?.lastCaffeine == null
        ? null
        : formatClock(after.lastCaffeine, true),
    after?.noCaffeine ? null : after?.lastCaffeine
  );
  const drinks = after?.alcoholDrinks;
  add(
    "drinks",
    "Drinks",
    drinks == null
      ? null
      : drinks === 0
        ? "None"
        : drinks >= 3
          ? "3 or more"
          : String(drinks),
    drinks ? after?.lastAlcohol : null
  );
  add(
    "windDown",
    "Wind-down",
    after?.windDown == null ? null : after.windDown ? "Yes" : "No"
  );
  add("dayNote", "About the day", after?.dayNote?.trim() || null);

  const place = (row: Omit<LogRow, "state">) =>
    row.kind === "sleep" ? -1 : intoLog(row.minutes ?? USUAL_TIME[row.kind]);
  rows.sort((a, b) => place(a) - place(b));

  // Last night comes first. After that, whatever came due most recently.
  // Things that may not happen at all wait until the rest is filled.
  const due =
    now === null
      ? []
      : rows.filter((row) => !row.value && place(row) <= intoLog(now));
  const next =
    due.find((row) => row.kind === "sleep") ??
    due.filter((row) => !MAY_NOT_HAPPEN.has(row.kind)).at(-1) ??
    due.at(-1);
  return rows.map((row) => ({
    ...row,
    state: row.value
      ? "logged"
      : row === next
        ? "next"
        : now !== null && place(row) > intoLog(now)
          ? "later"
          : "open",
  }));
}

/** A thing that happened today, for the Sun Dial. */
export interface DialMark {
  kind: "bed" | "wake" | "meal" | "walk" | "workout";
  /** When it happened. */
  minutes: number;
  /** Where to draw it, moved along when marks would sit on each other. */
  at: number;
}

/** Marks closer than this on the ring would overlap. */
const MARK_GAP = 46;

/** The day's logged moments on the ring, earliest first. */
export function dialMarks(day: DayKey, nights: Nights, days: Days): DialMark[] {
  const night = nights[day];
  const entry = days[day];
  const marks: Omit<DialMark, "at">[] = [];
  if (night?.lightsOut != null) {
    marks.push({ kind: "bed", minutes: night.lightsOut });
  }
  if (night?.wake != null) marks.push({ kind: "wake", minutes: night.wake });
  for (const meal of entry?.meals ?? []) {
    if (meal.minutes !== null) {
      marks.push({ kind: "meal", minutes: meal.minutes });
    }
  }
  for (const move of entry?.moves ?? []) {
    if (move.minutes !== null) {
      marks.push({ kind: move.kind, minutes: move.minutes });
    }
  }
  // Read round the ring from noon, so last night's bedtime comes before the
  // wake-up that followed it.
  const round = (minutes: number) => (minutes - 12 * 60 + 1440) % 1440;
  marks.sort((a, b) => round(a.minutes) - round(b.minutes));
  let last = -Infinity;
  return marks.map((mark) => {
    last = Math.max(round(mark.minutes), last + MARK_GAP);
    return { ...mark, at: (last + 12 * 60) % 1440 };
  });
}

/**
 * The time to start a meal logged now with: now, when that is close to its
 * usual time, and otherwise nothing, since it was eaten at some other time.
 */
export function mealTimeNow(slot: MealSlot, now: number): number | null {
  return Math.abs(now - USUAL_TIME[slot]) <= 120 ? now : null;
}

/** The average of the weigh-ins in the 7 days ending on a day. */
export function weightAverage(days: Days, day: DayKey): number | null {
  const from = addDays(day, -6);
  const weights = Object.values(days)
    .filter((entry) => entry.day >= from && entry.day <= day)
    .flatMap((entry) => (entry.weight === null ? [] : [entry.weight]));
  if (weights.length === 0) return null;
  const sum = weights.reduce((total, weight) => total + weight, 0);
  return Math.round((sum / weights.length) * 10) / 10;
}

/** The most frequent meal in a slot, and the latest one on a tie. */
export function usualMeal(
  days: Days,
  slot: MealSlot,
  before: DayKey
): string | null {
  const counts = new Map<string, { note: string; count: number }>();
  const recent = Object.keys(days)
    .filter((day) => day < before && day >= addDays(before, -30))
    .sort()
    .reverse();
  for (const day of recent) {
    for (const meal of days[day].meals ?? []) {
      const note = meal.note.trim();
      if (meal.slot !== slot || !note) continue;
      const key = note.toLowerCase();
      const seen = counts.get(key);
      if (seen) seen.count += 1;
      else counts.set(key, { note, count: 1 });
    }
  }
  let best: { note: string; count: number } | null = null;
  for (const meal of counts.values()) {
    if (!best || meal.count > best.count) best = meal;
  }
  return best?.note ?? null;
}

/** Names of workouts logged before, newest first. */
export function workoutNames(days: Days): string[] {
  const names = new Map<string, string>();
  for (const day of Object.keys(days).sort().reverse()) {
    for (const move of days[day].moves ?? []) {
      const key = move.name.toLowerCase();
      if (move.kind === "workout" && !names.has(key)) names.set(key, move.name);
    }
  }
  return [...names.values()];
}

/** The Monday of a day's week. */
export function weekStart(day: DayKey): DayKey {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** How many sessions make a good week. */
export const WEEKLY_TARGET = 4;

/**
 * Sessions in a day's week, Monday to Sunday. A day with its Workout Habit
 * ticked and no workout in the Log counts as one.
 */
export function sessionsInWeek(
  day: DayKey,
  days: Days,
  habitDone: (day: DayKey) => boolean
): number {
  const start = weekStart(day);
  let sessions = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(start, offset);
    const logged = (days[date]?.moves ?? []).filter(
      (move) => move.kind === "workout" && moveCounts(move)
    ).length;
    sessions += Math.max(logged, habitDone(date) ? 1 : 0);
  }
  return sessions;
}

export interface LogPatches {
  nights: Record<DayKey, SleepPatch>;
  day: DayPatch;
}

/**
 * Where the facts and leftovers of a note are saved, for a day in the Log.
 * After midnight and before 4:00 am the Log still shows the day being
 * finished, but sleep said then is on the calendar date's Night.
 */
export function patchesForSaid(
  facts: readonly SaidFact[],
  rest: readonly string[],
  day: DayKey,
  moment: Date,
  timeZone: string,
  nights: Nights,
  days: Days
): LogPatches {
  const early =
    day === dayFor(moment, timeZone) && minutesIntoDay(moment, timeZone) < 240;
  const slept = early ? nightAfter(day) : day;
  const patches: LogPatches = { nights: {}, day: {} };
  const onNight = (night: DayKey, patch: SleepPatch) => {
    patches.nights[night] = { ...patches.nights[night], ...patch };
  };
  const moves: Move[] = [];
  for (const fact of facts) {
    switch (fact.kind) {
      case "lightsOut":
        onNight(slept, { lightsOut: fact.minutes });
        break;
      case "wake":
        onNight(slept, { wake: fact.minutes });
        break;
      case "awake":
        onNight(slept, {
          sleptThrough: false,
          awakeMinutes: Math.min(fact.minutes, 1439),
        });
        break;
      case "nap":
        onNight(day, { napped: fact.napped, napMinutes: fact.minutes });
        break;
      case "energy":
        onNight(day, { energy: fact.level });
        break;
      case "alcohol":
        onNight(nightAfter(day), {
          alcoholDrinks: Math.min(fact.drinks, 3),
          ...(fact.drinks === 0 ? { lastAlcohol: null } : {}),
        });
        break;
      case "caffeine":
        onNight(nightAfter(day), {
          noCaffeine: fact.none || null,
          lastCaffeine: fact.last,
        });
        break;
      case "weight":
        patches.day.weight = fact.pounds;
        break;
      case "walk":
      case "workout":
        moves.push({
          kind: fact.kind,
          name: fact.kind === "walk" ? "Walk" : fact.name,
          length: fact.minutes,
          minutes: fact.at ?? null,
        });
    }
  }
  if (moves.length > 0) {
    patches.day.moves = [...(days[day]?.moves ?? []), ...moves];
  }
  if (rest.length > 0) {
    const before = nights[nightAfter(day)]?.dayNote?.trim();
    onNight(nightAfter(day), {
      dayNote: [before, ...rest].filter(Boolean).join("\n"),
    });
  }
  return patches;
}

/** A fact as shown for checking before it is saved, e.g. "Asleep at 10:30 PM". */
export function saidLine(fact: SaidFact): string {
  const long = (minutes: number | null) =>
    minutes === null ? "" : `, ${minutes} min`;
  switch (fact.kind) {
    case "lightsOut":
      return `Asleep at ${formatClock(fact.minutes, true)}`;
    case "wake":
      return `Up at ${formatClock(fact.minutes, true)}`;
    case "awake":
      return `Awake in the night, ${fact.minutes} min`;
    case "nap":
      return fact.napped ? `Nap${long(fact.minutes)}` : "No nap";
    case "alcohol":
      return fact.drinks === 0
        ? "No drinks"
        : `${fact.drinks} ${fact.drinks === 1 ? "drink" : "drinks"}`;
    case "caffeine":
      return fact.last === null
        ? "No caffeine"
        : `Last caffeine ${formatClock(fact.last, true)}`;
    case "weight":
      return `Weight ${fact.pounds} lb`;
    case "energy": {
      const name = ENERGY_LEVELS.find(([level]) => level === fact.level)![1];
      return `Energy ${name.toLowerCase()}`;
    }
    case "walk":
    case "workout": {
      const name = fact.kind === "walk" ? "Walk" : fact.name;
      const at =
        fact.at === undefined ? "" : ` at ${formatClock(fact.at, true)}`;
      return `${name}${at}${long(fact.minutes)}`;
    }
  }
}
