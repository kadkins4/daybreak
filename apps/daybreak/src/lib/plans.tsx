import {
  isDone,
  type DayKey,
  type Mention,
  type Visit,
  type Workout,
  type YearPlan,
} from "@daybreak/core";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { habitIcon } from "@/components/Icon";

import { useDaybreakData } from "./daybreak-data";
import { useRowStore, type RowStore } from "./rows";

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

interface Plans {
  /** Every Workout in order, archived ones too. */
  workouts: RowStore<Workout>;
  years: RowStore<YearPlan>;
  mentions: RowStore<Mention>;
  visits: RowStore<Visit>;
}

const PlansContext = createContext<Plans | null>(null);

/** Workouts, the year's Theme and goals, Mentions and doctor visits. */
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
  const workouts = useMemo(
    () => ({
      ...stored,
      rows: [...stored.rows].sort((a, b) => a.position - b.position),
    }),
    [stored]
  );
  const value = useMemo(
    () => ({ workouts, years, mentions, visits }),
    [workouts, years, mentions, visits]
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
