import {
  checkInOffered,
  checkInWeek,
  isDone,
  weekChecked,
  weekGoals,
  type DayKey,
  type Mention,
  type Visit,
  type WeekCheck,
  type Workout,
  type YearPlan,
} from "@daybreak/core";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { habitIcon } from "@/components/Icon";

import { useDaybreakData } from "./daybreak-data";
import { useRowStore, type RowStore } from "./rows";
import { useSky } from "./sky";

const WORKOUTS = {
  id: "id",
  name: "name",
  days: "days",
  exercises: "exercises",
  amrapMinutes: "amrap_minutes",
  position: "position",
  archived: "archived",
};
const YEARS = { id: "id", theme: "theme", goals: "goals" };
const MENTIONS = {
  id: "id",
  title: "title",
  note: "note",
  started: "started",
  ended: "ended",
};
const VISITS = { id: "id", day: "day", note: "note" };
const CHECKS = { id: "id", answers: "answers", change: "change" };

interface Plans {
  /** Every Workout in order, archived ones too. */
  workouts: RowStore<Workout>;
  years: RowStore<YearPlan>;
  mentions: RowStore<Mention>;
  visits: RowStore<Visit>;
  /** The Weekly Check-ins, one for each week that has one. */
  checks: RowStore<WeekCheck>;
}

const PlansContext = createContext<Plans | null>(null);

/** Workouts, the Theme and goals, Mentions, doctor visits and check-ins. */
export function PlansProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const stored = useRowStore<Workout>("workouts", userId, WORKOUTS);
  const years = useRowStore<YearPlan>("year_plans", userId, YEARS);
  const mentions = useRowStore<Mention>("mentions", userId, MENTIONS);
  const visits = useRowStore<Visit>("doctor_visits", userId, VISITS);
  const checks = useRowStore<WeekCheck>("week_checks", userId, CHECKS);
  const workouts = useMemo(
    () => ({
      ...stored,
      rows: [...stored.rows].sort((a, b) => a.position - b.position),
    }),
    [stored]
  );
  const value = useMemo(
    () => ({ workouts, years, mentions, visits, checks }),
    [workouts, years, mentions, visits, checks]
  );
  return (
    <PlansContext.Provider value={value}>{children}</PlansContext.Provider>
  );
}

export function usePlans(): Plans {
  const value = useContext(PlansContext);
  if (!value) throw new Error("usePlans must be used inside PlansProvider");
  return value;
}

/** Whether the Workout Habit was done on a day. */
export function useWorkoutHabit(): (day: DayKey) => boolean {
  const { habits, countFor } = useDaybreakData();
  return useMemo(() => {
    const training = habits.filter((habit) => habitIcon(habit.name) === "bolt");
    return (day) =>
      training.some((habit) => isDone(habit, countFor(habit.id, day)));
  }, [habits, countFor]);
}

/** Whether Today should offer the Weekly Check-in: it is time, and not done. */
export function useCheckInDue(): boolean {
  const { today } = useSky();
  const { years, checks } = usePlans();
  if (years.status !== "ready" || checks.status !== "ready") return false;
  const week = checkInWeek(today);
  return (
    checkInOffered(today) &&
    !weekChecked(
      weekGoals(week, years.rows),
      checks.rows.find((row) => row.id === week)
    )
  );
}
