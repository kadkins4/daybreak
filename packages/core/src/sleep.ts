import { addDays, dayFor, minutesIntoDay, type DayKey } from "./day";
import { formatClock } from "./weather";

export type SleepPosition = "side" | "back";
export type WakeState = "awake" | "groggy";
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
  position: SleepPosition | null;
  // Morning Check
  lightsOut: number | null;
  wake: number | null;
  paralysisOrDreams: boolean | null;
  paralysisNote: string | null;
  wakeState: WakeState | null;
  // Afternoon Check
  energyDip: number | null;
  napped: boolean | null;
  napMinutes: number | null;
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
    position: null,
    lightsOut: null,
    wake: null,
    paralysisOrDreams: null,
    paralysisNote: null,
    wakeState: null,
    energyDip: null,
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

/** "10:30 PM to 4:30 AM, 6.0 hrs", or null until both times are set. */
export function sleepLine(entry: SleepEntry | undefined): string | null {
  if (!entry || entry.lightsOut === null || entry.wake === null) return null;
  return (
    `${formatClock(entry.lightsOut, true)} to ` +
    `${formatClock(entry.wake, true)}, ` +
    formatHours(minutesSlept(entry.lightsOut, entry.wake))
  );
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
  return entry.energyDip !== null;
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

/** A Night's date for a list, e.g. "Sun 11/29". */
export function formatNight(day: DayKey, locale = "en-US"): string {
  const weekday = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${day}T12:00:00Z`));
  const [, month, date] = day.split("-").map(Number);
  return `${weekday} ${month}/${date}`;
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
  averageMinutesSlept: number | null;
  shortestMinutesSlept: number | null;
  longestMinutesSlept: number | null;
  averageLightsOut: number | null;
  averageWake: number | null;
  paralysisOrDreams: Tally;
  groggy: Tally;
  windDown: Tally;
  napped: Tally;
  averageEnergyDip: number | null;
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
  const slept = timed.map((entry) =>
    minutesSlept(entry.lightsOut!, entry.wake!)
  );
  // Bedtimes sit either side of midnight, so count the early hours as late.
  const lightsOut = mean(
    timed.map((entry) =>
      entry.lightsOut! < NOON ? entry.lightsOut! + 1440 : entry.lightsOut!
    )
  );
  const wake = mean(timed.map((entry) => entry.wake!));
  const dips = logged
    .map((entry) => entry.energyDip)
    .filter((value): value is number => value !== null);
  const averageSlept = mean(slept);
  const averageDip = mean(dips);
  return {
    nights: logged.length,
    nightsWithTimes: timed.length,
    averageMinutesSlept:
      averageSlept === null ? null : Math.round(averageSlept),
    shortestMinutesSlept: slept.length ? Math.min(...slept) : null,
    longestMinutesSlept: slept.length ? Math.max(...slept) : null,
    averageLightsOut: lightsOut === null ? null : Math.round(lightsOut) % 1440,
    averageWake: wake === null ? null : Math.round(wake),
    paralysisOrDreams: tally(logged.map((entry) => entry.paralysisOrDreams)),
    groggy: tally(
      logged.map((entry) =>
        entry.wakeState === null ? null : entry.wakeState === "groggy"
      )
    ),
    windDown: tally(logged.map((entry) => entry.windDown)),
    napped: tally(logged.map((entry) => entry.napped)),
    averageEnergyDip:
      averageDip === null ? null : Math.round(averageDip * 10) / 10,
  };
}

const yesNo = (value: boolean | null) =>
  value === null ? "" : value ? "Yes" : "No";

/** One Night as the cells of a Doctor View row. Empty where not answered. */
export interface SleepRow {
  night: string;
  lightsOut: string;
  wake: string;
  hours: string;
  paralysisOrDreams: string;
  wakeState: string;
  energyDip: string;
  nap: string;
  caffeine: string;
  windDown: string;
  supplements: string;
  position: string;
  note: string;
}

export function sleepRow(day: DayKey, entry: SleepEntry | undefined): SleepRow {
  const e = entry ?? emptySleepEntry(day);
  const timed = e.lightsOut !== null && e.wake !== null;
  const paralysis = yesNo(e.paralysisOrDreams);
  return {
    night: formatNight(day),
    lightsOut: e.lightsOut === null ? "" : formatClock(e.lightsOut, true),
    wake: e.wake === null ? "" : formatClock(e.wake, true),
    hours: timed ? (minutesSlept(e.lightsOut!, e.wake!) / 60).toFixed(1) : "",
    paralysisOrDreams:
      e.paralysisOrDreams && e.paralysisNote
        ? `Yes: ${e.paralysisNote}`
        : paralysis,
    wakeState:
      e.wakeState === null
        ? ""
        : e.wakeState === "awake"
          ? "Wide awake"
          : "Groggy",
    energyDip: e.energyDip === null ? "" : String(e.energyDip),
    nap: e.napped && e.napMinutes ? `${e.napMinutes} min` : yesNo(e.napped),
    caffeine: e.noCaffeine
      ? "None"
      : e.lastCaffeine === null
        ? ""
        : formatClock(e.lastCaffeine, true),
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
    position:
      e.position === null ? "" : e.position === "side" ? "Side" : "Back",
    note: e.note ?? "",
  };
}

/** The lines of numbers at the top of the Doctor View. */
export function sleepNumberLines(numbers: SleepNumbers): [string, string][] {
  const of = (count: Tally) =>
    count.answered === 0 ? "" : `${count.yes} of ${count.answered} nights`;
  const lines: [string, string][] = [
    ["Nights logged", String(numbers.nights)],
    [
      "Average sleep",
      numbers.averageMinutesSlept === null
        ? ""
        : `${formatHours(numbers.averageMinutesSlept)} (shortest ` +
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
    ["Paralysis or intense dreams", of(numbers.paralysisOrDreams)],
    ["Woke groggy", of(numbers.groggy)],
    [
      "Average afternoon energy dip (1 to 5)",
      numbers.averageEnergyDip === null
        ? ""
        : numbers.averageEnergyDip.toFixed(1),
    ],
    ["Napped", of(numbers.napped)],
    ["Screen-free wind-down", of(numbers.windDown)],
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
      ["Hours", row.hours],
      ["Paralysis or intense dreams", row.paralysisOrDreams],
      ["Wake-up state", row.wakeState],
      ["Energy dip", row.energyDip],
      ["Nap", row.nap],
      ["Last caffeine", row.caffeine],
      ["Wind-down", row.windDown],
      ["Supplements", row.supplements],
      ["Position", row.position],
      ["Note", row.note],
    ];
    out.push(
      "",
      `${row.night} (date woke up)`,
      ...parts
        .filter(([, value]) => value !== "")
        .map(([name, value]) => `  ${name}: ${value}`)
    );
  }
  return out.join("\n");
}
