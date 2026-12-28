import {
  countAfterRemoval,
  countAfterTap,
  isDone,
  moveCounts,
  type DayKey,
  type Habit,
  type Move,
} from "@daybreak/core";

import { habitIcon } from "@/components/Icon";

import { useDaybreakData } from "./daybreak-data";
import { useSleep } from "./sleep";

function matches(habit: Habit, kind: Move["kind"]): boolean {
  return habitIcon(habit.name) === (kind === "workout" ? "bolt" : "walk");
}

/**
 * Ticks the Walk and Workout Habits when one goes in the Log, so it is not
 * entered twice. A Habit already done is left alone.
 */
export function useTickHabits() {
  const { habits, countFor, setCount } = useDaybreakData();
  return (day: DayKey, kinds: readonly Move["kind"][]) => {
    for (const habit of habits) {
      const count = countFor(habit.id, day);
      if (kinds.some((kind) => matches(habit, kind)) && !isDone(habit, count)) {
        setCount(habit.id, day, countAfterTap(habit, count));
      }
    }
  };
}

/**
 * Takes a walk or workout out of the Log, and its Habit's tick with it. The
 * tick stays while another of its kind that day still counts.
 */
export function useRemoveMove() {
  const { days, saveDay } = useSleep();
  const { habits, countFor, setCount } = useDaybreakData();
  return (day: DayKey, move: Move) => {
    const moves = (days[day]?.moves ?? []).filter((item) => item !== move);
    saveDay(day, { moves });
    // An unfinished session never ticked anything.
    if (!moveCounts(move)) return;
    const left = moves.filter(
      (item) => item.kind === move.kind && moveCounts(item)
    ).length;
    for (const habit of habits) {
      if (!matches(habit, move.kind)) continue;
      const count = countFor(habit.id, day);
      const next = countAfterRemoval(count, left);
      if (next !== count) setCount(habit.id, day, next);
    }
  };
}
