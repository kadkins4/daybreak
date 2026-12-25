/** Looking back: the last 7 days, the run of weeks, goals and Mentions. */
import { addDays, type DayKey } from "./day";
import {
  WEEKLY_TARGET,
  nightAfter,
  sessionsInWeek,
  weekStart,
  type DayEntry,
} from "./log";
import {
  formatNight,
  minutesSlept,
  sleepHours,
  type SleepEntry,
} from "./sleep";

type Nights = Readonly<Record<DayKey, SleepEntry>>;
type Days = Readonly<Record<DayKey, DayEntry>>;

/** A day line runs from 8:00 pm the evening before to midnight. */
export const DAY_LINE_MINUTES = 28 * 60;
const LINE_START = 20 * 60;

export interface DayLine {
  day: DayKey;
  /** Fractions of the line, 0 to 1. */
  sleep: { start: number; end: number } | null;
  /** Minutes asleep. */
  slept: number | null;
  marks: { kind: "walk" | "workout" | "caffeine"; at: number }[];
}

/** A clock time during the day itself, as a fraction of its line. */
const onDay = (minutes: number) => (minutes + 4 * 60) / DAY_LINE_MINUTES;

export function dayLine(day: DayKey, nights: Nights, days: Days): DayLine {
  const night = nights[day];
  const hours = night ? sleepHours(night) : null;
  let sleep: DayLine["sleep"] = null;
  if (hours) {
    // A bedtime from noon on is the evening before.
    const bed = night.lightsOut!;
    const start = bed >= 12 * 60 ? bed - LINE_START : bed + 4 * 60;
    const end = start + minutesSlept(bed, night.wake!);
    sleep = {
      start: Math.max(0, start) / DAY_LINE_MINUTES,
      end: Math.min(DAY_LINE_MINUTES, end) / DAY_LINE_MINUTES,
    };
  }
  const marks: DayLine["marks"] = [];
  for (const move of days[day]?.moves ?? []) {
    if (move.minutes !== null && !move.session?.open) {
      marks.push({ kind: move.kind, at: onDay(move.minutes) });
    }
  }
  const caffeine = nights[nightAfter(day)]?.lastCaffeine;
  if (caffeine != null) marks.push({ kind: "caffeine", at: onDay(caffeine) });
  return { day, sleep, slept: hours?.asleep ?? null, marks };
}

/** The last 7 days, newest first. */
export function lastWeek(day: DayKey, nights: Nights, days: Days): DayLine[] {
  return Array.from({ length: 7 }, (_, back) =>
    dayLine(addDays(day, -back), nights, days)
  );
}

export function averageSlept(lines: readonly DayLine[]): number | null {
  const slept = lines.flatMap(({ slept }) => (slept === null ? [] : [slept]));
  if (slept.length === 0) return null;
  return slept.reduce((total, value) => total + value, 0) / slept.length;
}

/** The most Freezes that can be held, and how many a new run starts with. */
export const MOST_FREEZES = 2;
/** Weeks met that earn a used Freeze back. */
const WEEKS_FOR_FREEZE = 4;

export interface WeekRun {
  /** Weeks met in a row. Frozen weeks keep the run but do not add to it. */
  weeks: number;
  freezes: number;
}

/**
 * The run of weeks that met the Weekly Target. A missed week uses a Freeze
 * by itself. This week adds to the run once it is met, and never ends it.
 */
export function weekRun(
  today: DayKey,
  days: Days,
  habitDone: (day: DayKey) => boolean,
  firstDay: DayKey
): WeekRun {
  const now = weekStart(today);
  let run: WeekRun = { weeks: 0, freezes: MOST_FREEZES };
  let since = 0;
  for (let week = weekStart(firstDay); week <= now; week = addDays(week, 7)) {
    if (sessionsInWeek(week, days, habitDone) >= WEEKLY_TARGET) {
      run = { ...run, weeks: run.weeks + 1 };
      since += 1;
      if (since >= WEEKS_FOR_FREEZE && run.freezes < MOST_FREEZES) {
        run.freezes += 1;
        since = 0;
      }
    } else if (week < now && run.weeks > 0) {
      since = 0;
      run =
        run.freezes > 0
          ? { ...run, freezes: run.freezes - 1 }
          : { weeks: 0, freezes: MOST_FREEZES };
    }
  }
  return run;
}

/** "6 weeks in a row · 2 freezes left". */
export function runLine({ weeks, freezes }: WeekRun): string {
  const left = `${freezes} ${freezes === 1 ? "freeze" : "freezes"} left`;
  if (weeks === 0) return `A run starts with a week of ${WEEKLY_TARGET}`;
  return `${weeks} ${weeks === 1 ? "week" : "weeks in a row"} · ${left}`;
}

export type Quarter = 1 | 2 | 3 | 4;

export interface Goal {
  id: string;
  text: string;
  /** Null for the whole year. */
  quarter: Quarter | null;
  done: boolean;
}

/** A year's Theme and the goals under it. The id is the year. */
export interface YearPlan {
  id: string;
  theme: string;
  goals: Goal[];
}

/** The year being lived, or from December on the one being planned. */
export function planYear(day: DayKey): string {
  const [year, month] = day.split("-").map(Number);
  return String(month === 12 ? year + 1 : year);
}

/** Something to bring up with the doctor. */
export interface Mention {
  id: string;
  title: string;
  note: string;
  started: DayKey;
  /** The day it was gone, or null while it still happens. */
  ended: DayKey | null;
}

export interface Visit {
  id: string;
  day: DayKey;
  /** What the doctor said. */
  note: string;
}

export function lastVisit(
  visits: readonly Visit[],
  today: DayKey
): Visit | null {
  return visits.reduce<Visit | null>(
    (latest, visit) =>
      visit.day <= today && (!latest || visit.day > latest.day)
        ? visit
        : latest,
    null
  );
}

/** Splits Mentions into ones for the next visit and ones already over. */
export function mentionsSince(
  mentions: readonly Mention[],
  visit: Visit | null
): { current: Mention[]; earlier: Mention[] } {
  const sorted = [...mentions].sort((a, b) =>
    b.started.localeCompare(a.started)
  );
  const isCurrent = (item: Mention) =>
    !visit || item.ended === null || item.ended >= visit.day;
  return {
    current: sorted.filter(isCurrent),
    earlier: sorted.filter((item) => !isCurrent(item)),
  };
}

/** "Started Tue 6/2 · lasted 12 days", or how long it has gone on. */
export function mentionLine(mention: Mention, today: DayKey): string {
  const until = mention.ended ?? today;
  const days =
    Math.round(
      (Date.parse(`${until}T12:00:00Z`) -
        Date.parse(`${mention.started}T12:00:00Z`)) /
        86_400_000
    ) + 1;
  const long = `${days} ${days === 1 ? "day" : "days"}`;
  return (
    `Started ${formatNight(mention.started)} · ` +
    (mention.ended ? `lasted ${long}` : `${long} so far`)
  );
}

/** One Mention as a line of text for the doctor. */
export function mentionText(mention: Mention, today: DayKey): string {
  const state = mention.ended ? "Gone" : "Still happens";
  const note = mention.note.trim();
  return (
    `${mention.title}. ${mentionLine(mention, today)}. ${state}.` +
    (note ? ` "${note}"` : "")
  );
}

/** The average weigh-in of each month, oldest first, for the past year. */
export function weightByMonth(
  days: Days,
  today: DayKey
): { month: string; pounds: number }[] {
  const from = addDays(today, -365);
  const months = new Map<string, number[]>();
  for (const day of Object.keys(days).sort()) {
    const weight = days[day].weight;
    if (weight === null || day < from || day > today) continue;
    const key = day.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), weight]);
  }
  return [...months].map(([key, weights]) => ({
    month: new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "short",
      year: "numeric",
    }).format(new Date(`${key}-15T12:00:00Z`)),
    pounds:
      Math.round(
        (weights.reduce((total, value) => total + value, 0) / weights.length) *
          10
      ) / 10,
  }));
}
