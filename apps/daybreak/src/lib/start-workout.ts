import {
  minutesIntoDay,
  deviceTimeZone,
  startSession,
  type DayKey,
  type Move,
  type Workout,
} from "@daybreak/core";

import { newId } from "./id";
import { useSky } from "./sky";
import { useSleep } from "./sleep";

/** Starts a Workout as one of the day's moves, and gives the session's id. */
export function useStartWorkout() {
  const { now } = useSky();
  const { days, saveDay } = useSleep();
  return (workout: Workout, day: DayKey): string => {
    const id = newId();
    const move: Move = {
      kind: "workout",
      name: workout.name,
      length: null,
      minutes: Math.floor(minutesIntoDay(now, deviceTimeZone())),
      session: startSession(id, workout, days, day),
    };
    saveDay(day, { moves: [...(days[day]?.moves ?? []), move] });
    return id;
  };
}
