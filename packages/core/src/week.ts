/** The Weekly Check-in: a week's numbers next to the goals for its quarter. */
import { FIRST_DAY, addDays, type DayKey } from "./day";
import type { Goal, Quarter, YearPlan } from "./health";
import { weekStart } from "./log";

export type KeptAnswer = "yes" | "partly" | "no" | "not_due";

export interface PromiseAnswer {
  /** The goal's id. */
  id: string;
  /** The goal as it read that week, so a later change does not rewrite it. */
  text: string;
  kept: KeptAnswer;
}

/** One week's check-in. The id is the week's Monday. */
export interface WeekCheck {
  id: DayKey;
  answers: PromiseAnswer[];
  /** The one thing to change in the week that follows. */
  change: string;
}

const isSunday = (day: DayKey) => addDays(weekStart(day), 6) === day;

/** The week to look back on: this one on a Sunday, or else the one before. */
export function checkInWeek(today: DayKey): DayKey {
  const week = weekStart(today);
  const latest = isSunday(today) ? week : addDays(week, -7);
  const first = weekStart(FIRST_DAY);
  return latest < first ? first : latest;
}

/** Today offers the check-in on Sunday, and on Monday if it was missed. */
export function checkInOffered(today: DayKey): boolean {
  return isSunday(today) || weekStart(today) === today;
}

/** The days of a week that have come, leaving out any before Daybreak. */
export function weekDays(week: DayKey, today: DayKey): DayKey[] {
  return Array.from({ length: 7 }, (_, index) => addDays(week, index)).filter(
    (day) => day >= FIRST_DAY && day <= today
  );
}

/**
 * The goals a week is held against: its quarter's and the whole year's, less
 * the finished ones. The week belongs to the quarter its Sunday is in.
 */
export function weekGoals(week: DayKey, years: readonly YearPlan[]): Goal[] {
  const [year, month] = addDays(week, 6).split("-");
  const quarter = Math.ceil(Number(month) / 3) as Quarter;
  const goals = years.find((plan) => plan.id === year)?.goals ?? [];
  return goals.filter(
    (goal) => !goal.done && (goal.quarter === null || goal.quarter === quarter)
  );
}

export interface WeekPromise {
  id: string;
  text: string;
  kept: KeptAnswer | null;
}

/** The week's goals with their answers, and answers whose goal has gone. */
export function weekPromises(
  goals: readonly Goal[],
  check: WeekCheck | undefined
): WeekPromise[] {
  const answers = check?.answers ?? [];
  const open = goals
    .filter((goal) => !answers.some((answer) => answer.id === goal.id))
    .map(({ id, text }) => ({ id, text, kept: null }));
  const order = new Map(goals.map((goal, index) => [goal.id, index]));
  const place = ({ id }: WeekPromise) => order.get(id) ?? goals.length;
  return [...answers, ...open].sort((a, b) => place(a) - place(b));
}

/** Sets or clears one answer. */
export function answerPromise(
  check: WeekCheck,
  { id, text }: Pick<WeekPromise, "id" | "text">,
  kept: KeptAnswer | null
): WeekCheck {
  const others = check.answers.filter((answer) => answer.id !== id);
  return {
    ...check,
    answers: kept ? [...others, { id, text, kept }] : others,
  };
}

/** Finished once every goal has an answer, or with none, a change is set. */
export function weekChecked(
  goals: readonly Goal[],
  check: WeekCheck | undefined
): boolean {
  if (goals.length === 0) return !!check?.change;
  return weekPromises(goals, check).every(({ kept }) => kept !== null);
}

/**
 * "Kept 3 of the last 4 times": how a goal has gone up to and including a
 * week, over its last 4 answers. Weeks it was not due are left out. Null
 * until there are two.
 */
export function keptLine(
  id: string,
  week: DayKey,
  checks: readonly WeekCheck[]
): string | null {
  const recent = checks
    .filter((check) => check.id <= week)
    .sort((a, b) => b.id.localeCompare(a.id))
    .flatMap(({ answers }) => answers.filter((answer) => answer.id === id))
    .filter(({ kept }) => kept !== "not_due")
    .slice(0, 4);
  if (recent.length < 2) return null;
  const kept = recent.filter((answer) => answer.kept === "yes").length;
  return `Kept ${kept} of the last ${recent.length} times`;
}
