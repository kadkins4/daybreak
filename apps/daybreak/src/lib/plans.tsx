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
import {
  CHECK_COLUMNS,
  MENTION_COLUMNS,
  VISIT_COLUMNS,
  WORKOUT_COLUMNS,
  YEAR_COLUMNS,
} from "./tables";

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
export function PlansProvider({ children }: { children: ReactNode }) {
  const stored = useRowStore<Workout>("workouts", WORKOUT_COLUMNS);
  const years = useRowStore<YearPlan>("year_plans", YEAR_COLUMNS);
  const mentions = useRowStore<Mention>("mentions", MENTION_COLUMNS);
  const visits = useRowStore<Visit>("doctor_visits", VISIT_COLUMNS);
  const checks = useRowStore<WeekCheck>("week_checks", CHECK_COLUMNS);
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
