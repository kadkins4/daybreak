import { countAfterTap, isDone, type DayKey, type Move } from "@daybreak/core";

import { habitIcon } from "@/components/Icon";

import { useDaybreakData } from "./daybreak-data";

/**
 * Ticks the Walk and Workout Habits when one goes in the Log, so it is not
 * entered twice. A Habit already done is left alone.
 */
export function useTickHabits() {
  const { habits, countFor, setCount } = useDaybreakData();
  return (day: DayKey, kinds: readonly Move["kind"][]) => {
    for (const habit of habits) {
      const icon = habitIcon(habit.name);
      const matches =
        (icon === "bolt" && kinds.includes("workout")) ||
        (icon === "walk" && kinds.includes("walk"));
      const count = countFor(habit.id, day);
      if (matches && !isDone(habit, count)) {
        setCount(habit.id, day, countAfterTap(habit, count));
      }
    }
  };
}
