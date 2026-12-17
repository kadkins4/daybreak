import { addDays, dayFor, minutesIntoDay, type DayKey } from "./day";
import { formatClock } from "./weather";

export type SleepPosition = "side" | "back";
export type WakeState = "awake" | "groggy";
export type WakeCount = "once" | "few" | "many";
export type WakeReason =
  | "bathroom"
  | "noise"
  | "dream"
  | "discomfort"
  | "paralysis"
  | "none"
  | "other";
export type Energy = "low" | "usual" | "high";
export const ENERGY_LEVELS: readonly [Energy, string][] = [
  ["low", "Low"],
  ["usual", "Usual"],
  ["high", "High"],
];
export type WakeMood = "refreshed" | "fine" | "frustrated" | "anxious";

/** The choices in the order they are shown, with their names. */
export const WAKE_COUNTS: readonly [WakeCount, string][] = [
  ["once", "Once"],
  ["few", "A few times"],
  ["many", "Many"],
];
export const WAKE_REASONS: readonly [WakeReason, string][] = [
  ["bathroom", "Bathroom"],
  ["noise", "Noise"],
  ["dream", "Dream or nightmare"],
  ["discomfort", "Discomfort"],
  ["paralysis", "Sleep paralysis"],
  ["none", "No clear reason"],
  ["other", "Other"],
];

/**
 * How long he was awake in the night, all wakings together, as a rough
 * choice. The number is the minutes taken off the time in bed.
 */
export const AWAKE_SPANS: readonly [number, string][] = [
  [10, "Under 15 min"],
  [30, "30 min"],
  [60, "1 hr"],
  [120, "2 hrs"],
  [180, "3+ hrs"],
];
/** Drinks in the evening. Three stands for three or more. */
export const DRINK_COUNTS: readonly [number, string][] = [
  [0, "None"],
  [1, "1"],
  [2, "2"],
  [3, "3+"],
];

export type SleepCheck = "evening" | "morning" | "afternoon";

export interface Supplement {
  name: string;
  dose: string;
  /** When it was taken, in minutes since midnight. */
  minutes: number | null;
}

/**
 * One Night in the Sleep Log. The day is the date he wakes up. Clock times
 * are minutes since midnight. Null means not answered.
 */
export interface SleepEntry {
  day: DayKey;
  // Evening Check
  noCaffeine: boolean | null;
  lastCaffeine: number | null;
  windDown: boolean | null;
  supplements: Supplement[] | null;
  /** Drinks that evening: 0 to 3, where 3 means three or more. */
  alcoholDrinks: number | null;
  lastAlcohol: number | null;
  /**
   * Anything about the day before this Night, in his words, e.g. "13-hour
   * shift, stressed all day". It marks a Night as an unusual one.
   */
  dayNote: string | null;
  /** No longer asked. Kept so Nights that have it still load. */
  position: SleepPosition | null;
  // Morning Check
  lightsOut: number | null;
  wake: number | null;
  /** The first form of the question. No longer asked. */
  paralysisOrDreams: boolean | null;
  paralysisNote: string | null;
  // "During the night": null until the Morning Check is touched.
  sleepParalysis: boolean | null;
  intenseDream: boolean | null;
  /** Any dreams he remembers, in his words. */
  dreams: string | null;
  wakeState: WakeState | null;
  sleptThrough: boolean | null;
  // The next five only mean something when he did not sleep through.
  wakeCount: WakeCount | null;
  wakeReasons: WakeReason[] | null;
  backToSleep: boolean | null;
  /** Minutes awake in the night, his rough guess. One of AWAKE_SPANS. */
  awakeMinutes: number | null;
  /** Roughly when he woke, in his words, e.g. "2am, 4:30". */
  wakeTimes: string | null;
  /** Mood on waking. No longer asked: wake-up state covers it. */
  mood: WakeMood | null;
  // Afternoon Check
  /** The first form of the question, 1 to 5. No longer asked. */
  energyDip: number | null;
  energy: Energy | null;
  napped: boolean | null;
  napMinutes: number | null;
  /** Anything else about the Night itself, asked in the Morning Check. */
  note: string | null;
}

/** Fields of a Night changed on this screen and not yet saved. */
export type SleepPatch = Partial<Omit<SleepEntry, "day">>;

export function emptySleepEntry(day: DayKey): SleepEntry {
  return {
    day,
    noCaffeine: null,
    lastCaffeine: null,
    windDown: null,
    supplements: null,
    alcoholDrinks: null,
    lastAlcohol: null,
    dayNote: null,
    position: null,
    lightsOut: null,
    wake: null,
    paralysisOrDreams: null,
    paralysisNote: null,
    sleepParalysis: null,
    intenseDream: null,
    dreams: null,
    wakeState: null,
    sleptThrough: null,
    wakeCount: null,
    wakeReasons: null,
    backToSleep: null,
    awakeMinutes: null,
    wakeTimes: null,
    mood: null,
    energyDip: null,
    energy: null,
    napped: null,
    napMinutes: null,
    note: null,
  };
}

const NOON = 12 * 60;

/**
 * The Night a Morning or Afternoon Check filled now belongs to: today's
 * calendar date. The Sleep Log ignores the 4:00 am rollover, because a
 * 3:30 am wake-up and a 4:30 am one are the same morning.
 */
export function nightForMorning(moment: Date, timeZone: string): DayKey {
  return dayFor(moment, timeZone, 0);
}

/**
 * The Night an Evening Check filled now belongs to: the date he will wake
 * up. From noon that is tomorrow. Before noon (a check filled after
 * midnight) it is today.
 */
export function nightForEvening(moment: Date, timeZone: string): DayKey {
  const today = dayFor(moment, timeZone, 0);
  return minutesIntoDay(moment, timeZone) >= NOON ? addDays(today, 1) : today;
}

/** Minutes from lights out to wake, crossing midnight when it has to. */
export function minutesSlept(lightsOut: number, wake: number): number {
  return (((wake - lightsOut) % 1440) + 1440) % 1440;
}

/** Minutes as hours to one decimal place, e.g. "6.0 hrs". */
export function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1)} hrs`;
}

/**
 * A Night's hours. In bed is lights out to wake. Asleep takes off the time
 * he said he was awake, so it is an estimate whenever that is more than
 * nothing. Null until both times are set.
 */
export interface SleepHours {
  inBed: number;
  asleep: number;
  /** True when time awake was taken off. Say "about" when showing it. */
  estimated: boolean;
}

export function sleepHours(
  entry: Pick<
    SleepEntry,
    "lightsOut" | "wake" | "sleptThrough" | "awakeMinutes"
  >
): SleepHours | null {
  if (entry.lightsOut === null || entry.wake === null) return null;
  const inBed = minutesSlept(entry.lightsOut, entry.wake);
  const awake =
    entry.sleptThrough === false ? Math.max(0, entry.awakeMinutes ?? 0) : 0;
  return {
    inBed,
    asleep: Math.max(0, inBed - awake),
    estimated: awake > 0,
  };
}

/** "6.0 hrs", or "In bed 8.0 hrs, asleep about 7.0 hrs". */
export function hoursLine(hours: SleepHours): string {
  return hours.estimated
    ? `In bed ${formatHours(hours.inBed)}, ` +
        `asleep about ${formatHours(hours.asleep)}`
    : formatHours(hours.inBed);
}

/**
 * "10:30 PM to 4:30 AM, 6.0 hrs", or "..., asleep about 5.0 hrs" when he
 * was awake for part of it. Null until both times are set.
 */
export function sleepLine(entry: SleepEntry | undefined): string | null {
  const hours = entry ? sleepHours(entry) : null;
  if (!entry || !hours) return null;
  return (
    `${formatClock(entry.lightsOut!, true)} to ` +
    `${formatClock(entry.wake!, true)}, ` +
    (hours.estimated
      ? `asleep about ${formatHours(hours.asleep)}`
      : formatHours(hours.inBed))
  );
}

/** A supplement he has taken before and the dose he took it at last. */
export interface KnownSupplement {
  name: string;
  dose: string;
}

/**
 * Every supplement in the Sleep Log, newest first, each with its last dose.
 * Names match without regard to case or spacing, and the newest spelling
 * wins. Nights on or after `until`, when given, are left out, so a Night's
 * own list does not count as its history.
 */
export function knownSupplements(
  entries: Readonly<Record<DayKey, SleepEntry>>,
  until?: DayKey
): KnownSupplement[] {
  const seen = new Map<string, KnownSupplement>();
  const days = Object.keys(entries).sort().reverse();
  for (const day of days) {
    if (until !== undefined && day >= until) continue;
    for (const item of entries[day].supplements ?? []) {
      const name = item.name.trim().replace(/\s+/g, " ");
      if (!name) continue;
      const key = name.toLowerCase();
      if (!seen.has(key)) seen.set(key, { name, dose: item.dose.trim() });
      else if (!seen.get(key)!.dose && item.dose.trim()) {
        seen.get(key)!.dose = item.dose.trim();
      }
    }
  }
  return [...seen.values()];
}

/** Known supplements whose name holds what he has typed, best match first. */
export function matchSupplements(
  known: readonly KnownSupplement[],
  typed: string
): KnownSupplement[] {
  const query = typed.trim().toLowerCase();
  if (!query) return [...known];
  const starts = known.filter((item) =>
    item.name.toLowerCase().startsWith(query)
  );
  const holds = known.filter(
    (item) =>
      !item.name.toLowerCase().startsWith(query) &&
      item.name.toLowerCase().includes(query)
  );
  return [...starts, ...holds];
}

/** True once a check's main field is set. */
export function checkFilled(
  entry: SleepEntry | undefined,
  check: SleepCheck
): boolean {
  if (!entry) return false;
  if (check === "evening") return entry.windDown !== null;
  if (check === "morning") {
    return entry.lightsOut !== null && entry.wake !== null;
  }
  return entry.energy !== null || entry.napped !== null;
}

/** True when any check of a Night has been filled. */
export function nightLogged(entry: SleepEntry | undefined): boolean {
  return (
    checkFilled(entry, "evening") ||
    checkFilled(entry, "morning") ||
    checkFilled(entry, "afternoon")
  );
}

/** The check to fill next and the Night it goes on, or null when none is. */
export function dueCheck(
  moment: Date,
  timeZone: string,
  entryFor: (day: DayKey) => SleepEntry | undefined
): { check: SleepCheck; day: DayKey } | null {
  const minutes = minutesIntoDay(moment, timeZone);
  const today = nightForMorning(moment, timeZone);
  const tonight = nightForEvening(moment, timeZone);
  const unfilled = (check: SleepCheck, day: DayKey) =>
    checkFilled(entryFor(day), check) ? null : { check, day };

  if (minutes < NOON) {
    const morning = unfilled("morning", today);
    // Still up after midnight and not checked in yet: bed comes first.
    if (morning && minutes < 3 * 60)
      return unfilled("evening", today) ?? morning;
    return morning;
  }
  if (minutes >= 18 * 60) {
    const evening = unfilled("evening", tonight);
    if (evening) return evening;
  }
  return (
    unfilled("morning", today) ??
    unfilled("afternoon", today) ??
    unfilled("evening", tonight)
  );
}

/** Saved entries with this screen's unsent changes laid over them. */
export function applySleepPatches(
  entries: Readonly<Record<DayKey, SleepEntry>>,
  patches: Readonly<Record<DayKey, SleepPatch>>
): Record<DayKey, SleepEntry> {
  const next = { ...entries };
  for (const [day, patch] of Object.entries(patches)) {
    next[day] = { ...(next[day] ?? emptySleepEntry(day)), ...patch, day };
  }
  return next;
}

/** A run of Nights ending at one, newest first. */
export function lastNights(end: DayKey, count: number): DayKey[] {
  return Array.from({ length: count }, (_, index) => addDays(end, -index));
}

/** How far back the list and the Doctor View look. */
export type SleepRange = 7 | 14 | 30 | "all";
export const SLEEP_RANGES: readonly SleepRange[] = [7, 14, 30, "all"];

/**
 * The Nights in a range ending at one, newest first. "All" goes back to the
 * first Night with anything in it, and is never shorter than a week.
 */
export function nightsInRange(
  end: DayKey,
  range: SleepRange,
  entries: Readonly<Record<DayKey, SleepEntry>>
): DayKey[] {
  if (range !== "all") return lastNights(end, range);
  const first = Object.keys(entries)
    .filter((day) => day <= end && nightLogged(entries[day]))
    .sort()[0];
  const days: DayKey[] = [];
  for (let day = end; days.length < 7 || (first && day >= first);) {
    days.push(day);
    day = addDays(day, -1);
    if (days.length >= 400) break;
  }
  return days;
}

/** A Night's date for a list, e.g. "Sun 11/29". */
export function formatNight(day: DayKey, locale = "en-US"): string {
  const weekday = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${day}T12:00:00Z`));
  const [, month, date] = day.split("-").map(Number);
  return `${weekday} ${month}/${date}`;
}

/**
 * A Night as the evening it starts into the morning it ends, e.g.
 * "Sat 11/28 into Sun 11/29". The Night's day is the morning.
 */
export function formatNightSpan(day: DayKey, locale = "en-US"): string {
  return `${formatNight(addDays(day, -1), locale)} into ${formatNight(day, locale)}`;
}

/** Sleep Log times move in quarter hours: 11:00, 11:15, 11:30, 11:45. */
export const TIME_STEP_MINUTES = 15;

/**
 * Minutes since midnight rounded to the nearest quarter hour, wrapping past
 * midnight, e.g. 23:53 becomes 0:00. Older times saved to the minute show
 * this way in the time fields.
 */
export function nearestQuarter(minutes: number): number {
  const step = TIME_STEP_MINUTES;
  return (Math.round(minutes / step) * step) % 1440;
}

/** "22:30" from a time field as minutes since midnight, or null. */
export function parseTimeField(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Minutes since midnight as a time field value, e.g. "22:30". */
export function timeFieldValue(minutes: number | null): string {
  if (minutes === null) return "";
  const whole = Math.floor(minutes);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(whole / 60) % 24)}:${pad(whole % 60)}`;
}

/** A yes-or-no question added up: how many said yes, of how many answered. */
export interface Tally {
  yes: number;
  answered: number;
}

/** The Sleep Log added up for the Doctor View. Null where nothing was logged. */
export interface SleepNumbers {
  /** Nights with any check filled. */
  nights: number;
  /** Nights with both lights-out and wake times. */
  nightsWithTimes: number;
  /** Time asleep: time in bed less any time he said he was awake. */
  averageMinutesSlept: number | null;
  shortestMinutesSlept: number | null;
  longestMinutesSlept: number | null;
  averageMinutesInBed: number | null;
  /** Nights where time awake was taken off, so asleep is an estimate. */
  nightsEstimated: number;
  /** Nights with a drink, of the Nights the question was answered. */
  alcohol: Tally;
  averageLightsOut: number | null;
  averageWake: number | null;
  /** Of the Nights with a Morning Check. */
  sleepParalysis: Tally;
  intenseDream: Tally;
  groggy: Tally;
  windDown: Tally;
  napped: Tally;
  /** How many Nights each afternoon energy level was picked. */
  energy: Record<Energy, number>;
  sleptThrough: Tally;
  /** Of the Nights he woke in: how many he got back to sleep easily. */
  backToSleep: Tally;
  /** How many Nights each reason for waking was marked. */
  wakeReasons: Record<WakeReason, number>;
  /** How many Nights have a note about the day. */
  dayNotes: number;
}

const mean = (values: number[]) =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

function tally(values: (boolean | null)[]): Tally {
  const answered = values.filter((value) => value !== null);
  return { yes: answered.filter(Boolean).length, answered: answered.length };
}

export function sleepNumbers(entries: readonly SleepEntry[]): SleepNumbers {
  const logged = entries.filter(nightLogged);
  const timed = logged.filter(
    (entry) => entry.lightsOut !== null && entry.wake !== null
  );
  const hours = timed.map((entry) => sleepHours(entry)!);
  const slept = hours.map((item) => item.asleep);
  const inBed = mean(hours.map((item) => item.inBed));
  // Bedtimes sit either side of midnight, so count the early hours as late.
  const lightsOut = mean(
    timed.map((entry) =>
      entry.lightsOut! < NOON ? entry.lightsOut! + 1440 : entry.lightsOut!
    )
  );
  const wake = mean(timed.map((entry) => entry.wake!));
  const mornings = logged.filter((entry) => checkFilled(entry, "morning"));
  const energy = Object.fromEntries(
    ENERGY_LEVELS.map(([level]) => [
      level,
      logged.filter((entry) => entry.energy === level).length,
    ])
  ) as Record<Energy, number>;
  const woke = logged.filter((entry) => entry.sleptThrough === false);
  const wakeReasons = Object.fromEntries(
    WAKE_REASONS.map(([reason]) => [
      reason,
      woke.filter((entry) => entry.wakeReasons?.includes(reason)).length,
    ])
  ) as Record<WakeReason, number>;
  const averageSlept = mean(slept);
  return {
    nights: logged.length,
    nightsWithTimes: timed.length,
    averageMinutesSlept:
      averageSlept === null ? null : Math.round(averageSlept),
    shortestMinutesSlept: slept.length ? Math.min(...slept) : null,
    longestMinutesSlept: slept.length ? Math.max(...slept) : null,
    averageMinutesInBed: inBed === null ? null : Math.round(inBed),
    nightsEstimated: hours.filter((item) => item.estimated).length,
    alcohol: tally(
      logged.map((entry) =>
        entry.alcoholDrinks === null ? null : entry.alcoholDrinks > 0
      )
    ),
    averageLightsOut: lightsOut === null ? null : Math.round(lightsOut) % 1440,
    averageWake: wake === null ? null : Math.round(wake),
    // A pill left unticked on a filled Morning Check counts as a no.
    sleepParalysis: tally(
      mornings.map((entry) => entry.sleepParalysis === true)
    ),
    intenseDream: tally(mornings.map((entry) => entry.intenseDream === true)),
    groggy: tally(
      logged.map((entry) =>
        entry.wakeState === null ? null : entry.wakeState === "groggy"
      )
    ),
    windDown: tally(logged.map((entry) => entry.windDown)),
    napped: tally(logged.map((entry) => entry.napped)),
    energy,
    sleptThrough: tally(logged.map((entry) => entry.sleptThrough)),
    backToSleep: tally(woke.map((entry) => entry.backToSleep)),
    wakeReasons,
    dayNotes: logged.filter((entry) => entry.dayNote?.trim()).length,
  };
}

const yesNo = (value: boolean | null) =>
  value === null ? "" : value ? "Yes" : "No";

function nameOf<T extends string>(
  names: readonly [T, string][],
  value: T | null
): string {
  return names.find(([key]) => key === value)?.[1] ?? "";
}

/** "Awake about 1 hr", from the rough choice he made. */
function awakeFor(minutes: number | null): string {
  if (minutes === null) return "";
  const name = AWAKE_SPANS.find(([value]) => value === minutes)?.[1];
  if (!name) return `Awake about ${minutes} min`;
  return /^(Under|\d+\+)/.test(name)
    ? `Awake ${name.toLowerCase()}`
    : `Awake about ${name}`;
}

/** "None", "1 drink" or "3+ drinks", then when the last one was. */
function alcohol(entry: SleepEntry): string {
  if (entry.alcoholDrinks === null) return "";
  if (entry.alcoholDrinks === 0) return "None";
  const count = entry.alcoholDrinks >= 3 ? "3+" : String(entry.alcoholDrinks);
  return (
    `${count} ${entry.alcoholDrinks === 1 ? "drink" : "drinks"}` +
    (entry.lastAlcohol === null
      ? ""
      : `, last at ${formatClock(entry.lastAlcohol, true)}`)
  );
}

/**
 * "Slept through", or how often he woke, why, for how long, roughly when,
 * and how getting back went.
 */
function nightWakings(entry: SleepEntry): string {
  if (entry.sleptThrough === null) return "";
  if (entry.sleptThrough) return "Slept through";
  const often = { once: "once", few: "a few times", many: "many times" };
  return [
    entry.wakeCount ? `Woke ${often[entry.wakeCount]}` : "Woke",
    WAKE_REASONS.filter(([reason]) => entry.wakeReasons?.includes(reason))
      .map(([, name]) => name)
      .join(", "),
    awakeFor(entry.awakeMinutes),
    entry.wakeTimes ? `Roughly when: ${entry.wakeTimes}` : "",
    entry.backToSleep === null
      ? ""
      : `Back to sleep easily: ${entry.backToSleep ? "yes" : "no"}`,
  ]
    .filter(Boolean)
    .join(". ");
}

/** One Night as the cells of a Doctor View row. Empty where not answered. */
export interface SleepRow {
  night: string;
  lightsOut: string;
  wake: string;
  /** Hours asleep, e.g. "6.0", or "about 5.0" when time awake came off. */
  hours: string;
  /** Hours from lights out to wake, e.g. "6.0". */
  inBed: string;
  /** "Sleep paralysis, Intense dream", or "None" on a filled Morning Check. */
  duringNight: string;
  dreams: string;
  wakeState: string;
  energy: string;
  nap: string;
  caffeine: string;
  alcohol: string;
  windDown: string;
  supplements: string;
  nightWakings: string;
  /** His note about the day before the Night. */
  dayNote: string;
  note: string;
}

export function sleepRow(day: DayKey, entry: SleepEntry | undefined): SleepRow {
  const e = entry ?? emptySleepEntry(day);
  const hours = sleepHours(e);
  const duringNight = [
    e.sleepParalysis ? "Sleep paralysis" : "",
    e.intenseDream ? "Intense dream" : "",
  ].filter(Boolean);
  return {
    night: formatNightSpan(day),
    lightsOut: e.lightsOut === null ? "" : formatClock(e.lightsOut, true),
    wake: e.wake === null ? "" : formatClock(e.wake, true),
    hours: hours
      ? (hours.estimated ? "about " : "") + (hours.asleep / 60).toFixed(1)
      : "",
    inBed: hours ? (hours.inBed / 60).toFixed(1) : "",
    duringNight:
      duringNight.join(", ") || (checkFilled(e, "morning") ? "None" : ""),
    dreams: e.dreams ?? "",
    wakeState:
      e.wakeState === null
        ? ""
        : e.wakeState === "awake"
          ? "Wide awake"
          : "Groggy",
    energy: nameOf(ENERGY_LEVELS, e.energy),
    nap: e.napped && e.napMinutes ? `${e.napMinutes} min` : yesNo(e.napped),
    caffeine: e.noCaffeine
      ? "None"
      : e.lastCaffeine === null
        ? ""
        : formatClock(e.lastCaffeine, true),
    alcohol: alcohol(e),
    windDown: yesNo(e.windDown),
    supplements: (e.supplements ?? [])
      .map((item) =>
        [
          item.name,
          item.dose,
          item.minutes === null ? "" : `at ${formatClock(item.minutes, true)}`,
        ]
          .filter(Boolean)
          .join(" ")
      )
      .join("; "),
    nightWakings: nightWakings(e),
    dayNote: e.dayNote ?? "",
    note: e.note ?? "",
  };
}

/** "Bathroom 2, No clear reason 3": each choice marked at least once. */
function counted<T extends string>(
  names: readonly [T, string][],
  counts: Record<T, number>
): string {
  return names
    .filter(([key]) => counts[key] > 0)
    .map(([key, name]) => `${name} ${counts[key]}`)
    .join(", ");
}

/** The lines of numbers at the top of the Doctor View. */
export function sleepNumberLines(numbers: SleepNumbers): [string, string][] {
  const of = (count: Tally) =>
    count.answered === 0 ? "" : `${count.yes} of ${count.answered} nights`;
  const lines: [string, string][] = [
    ["Nights logged", String(numbers.nights)],
    [
      "Average in bed",
      numbers.averageMinutesInBed === null || numbers.nightsEstimated === 0
        ? ""
        : formatHours(numbers.averageMinutesInBed),
    ],
    [
      // An estimate as soon as one Night had time awake taken off.
      numbers.nightsEstimated > 0 ? "Average asleep" : "Average sleep",
      numbers.averageMinutesSlept === null
        ? ""
        : `${numbers.nightsEstimated > 0 ? "about " : ""}` +
          `${formatHours(numbers.averageMinutesSlept)} (shortest ` +
          `${(numbers.shortestMinutesSlept! / 60).toFixed(1)}, longest ` +
          `${(numbers.longestMinutesSlept! / 60).toFixed(1)})`,
    ],
    [
      "Average lights out",
      numbers.averageLightsOut === null
        ? ""
        : formatClock(numbers.averageLightsOut, true),
    ],
    [
      "Average wake",
      numbers.averageWake === null
        ? ""
        : formatClock(numbers.averageWake, true),
    ],
    ["Sleep paralysis", of(numbers.sleepParalysis)],
    ["Intense dream", of(numbers.intenseDream)],
    ["Woke groggy", of(numbers.groggy)],
    ["Slept straight through", of(numbers.sleptThrough)],
    [
      "Reasons for waking in the night",
      counted(WAKE_REASONS, numbers.wakeReasons),
    ],
    [
      "Back to sleep easily",
      numbers.backToSleep.answered === 0
        ? ""
        : `${numbers.backToSleep.yes} of ${numbers.backToSleep.answered} nights woken`,
    ],
    ["Afternoon energy", counted(ENERGY_LEVELS, numbers.energy)],
    ["Napped", of(numbers.napped)],
    ["Alcohol in the evening", of(numbers.alcohol)],
    ["Screen-free wind-down", of(numbers.windDown)],
    [
      "Nights with a note about the day",
      numbers.dayNotes === 0 ? "" : String(numbers.dayNotes),
    ],
  ];
  return lines.filter(([, value]) => value !== "");
}

/** The Doctor View as plain text, for sharing. Newest Night first. */
export function sleepReportText(
  days: readonly DayKey[],
  entries: Readonly<Record<DayKey, SleepEntry>>,
  notes: string
): string {
  const logged = days.filter((day) => nightLogged(entries[day]));
  const out: string[] = ["Sleep log", ""];
  for (const [name, value] of sleepNumberLines(
    sleepNumbers(logged.map((day) => entries[day]))
  )) {
    out.push(`${name}: ${value}`);
  }
  if (notes.trim()) out.push("", "Notes for the appointment", notes.trim());
  for (const day of logged) {
    const row = sleepRow(day, entries[day]);
    const parts: [string, string][] = [
      ["Lights out", row.lightsOut],
      ["Wake", row.wake],
      ["Hours asleep", row.hours],
      ["Hours in bed", row.inBed],
      ["Sleep paralysis or intense dream", row.duringNight],
      ["Dreams", row.dreams],
      ["Wake-up state", row.wakeState],
      ["Night wakings", row.nightWakings],
      ["Afternoon energy", row.energy],
      ["Nap", row.nap],
      ["Last caffeine", row.caffeine],
      ["Alcohol", row.alcohol],
      ["Wind-down", row.windDown],
      ["Supplements", row.supplements],
      ["About the day", row.dayNote],
      ["Note", row.note],
    ];
    out.push(
      "",
      row.night,
      ...parts
        .filter(([, value]) => value !== "")
        .map(([name, value]) => `  ${name}: ${value}`)
    );
  }
  return out.join("\n");
}

/** A mark on a Night in the list, shown as an icon. */
export type NightMark =
  | "sleptThrough"
  | "woke"
  | "noClearReason"
  | "paralysis"
  | "dream"
  | "wideAwake"
  | "groggy"
  | `energy-${Energy}`
  | "nap"
  | "alcohol"
  | "windDown"
  | "dayNote";

/** Every mark, in the order shown, with its name for the key. */
export const NIGHT_MARKS: readonly [NightMark, string][] = [
  ["sleptThrough", "Slept through"],
  ["woke", "Woke in the night"],
  ["noClearReason", "Woke for no clear reason"],
  ["paralysis", "Sleep paralysis"],
  ["dream", "Intense dream"],
  ["wideAwake", "Woke wide awake"],
  ["groggy", "Woke groggy"],
  ["energy-low", "Energy low"],
  ["energy-usual", "Energy usual"],
  ["energy-high", "Energy high"],
  ["nap", "Nap"],
  ["alcohol", "Alcohol"],
  ["windDown", "Screen-free wind-down"],
  ["dayNote", "Day Note"],
];

/**
 * The marks a Night has, in the order of NIGHT_MARKS. The night itself
 * comes first, then how he woke, then the day, then the evening before.
 */
export function nightMarks(entry: SleepEntry | undefined): NightMark[] {
  if (!entry) return [];
  const has: Partial<Record<NightMark, boolean>> = {
    sleptThrough: entry.sleptThrough === true,
    woke: entry.sleptThrough === false,
    noClearReason:
      entry.sleptThrough === false &&
      (entry.wakeReasons ?? []).includes("none"),
    paralysis: entry.sleepParalysis === true,
    dream: entry.intenseDream === true,
    wideAwake: entry.wakeState === "awake",
    groggy: entry.wakeState === "groggy",
    nap: entry.napped === true,
    alcohol: (entry.alcoholDrinks ?? 0) > 0,
    windDown: entry.windDown === true,
    dayNote: Boolean(entry.dayNote?.trim()),
  };
  if (entry.energy) has[`energy-${entry.energy}`] = true;
  return NIGHT_MARKS.map(([mark]) => mark).filter((mark) => has[mark]);
}

/** The span of the Night chart: 8:00 pm to noon the next day. */
export const NIGHT_CHART_START = 20 * 60;
export const NIGHT_CHART_MINUTES = 16 * 60;

/**
 * Where a Night's bar sits on the chart, as fractions from 0 to 1: lights
 * out to wake, clamped to 8:00 pm to noon. Null until both times are set.
 */
export function nightBar(
  entry: Pick<SleepEntry, "lightsOut" | "wake"> | undefined
): { start: number; end: number } | null {
  if (entry?.lightsOut == null || entry.wake == null) return null;
  const at = (minutes: number) =>
    (((minutes - NIGHT_CHART_START) % 1440) + 1440) % 1440;
  let from = at(entry.lightsOut);
  // A lights out between noon and 8 pm is before the chart starts.
  if (from > NIGHT_CHART_MINUTES) from -= 1440;
  const clamp = (minutes: number) =>
    Math.min(Math.max(minutes, 0), NIGHT_CHART_MINUTES);
  const start = clamp(from);
  const end = clamp(from + minutesSlept(entry.lightsOut, entry.wake));
  return {
    start: start / NIGHT_CHART_MINUTES,
    end: end / NIGHT_CHART_MINUTES,
  };
}
