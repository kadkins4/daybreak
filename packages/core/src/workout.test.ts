import { describe, expect, it } from "vitest";

import { emptyDayEntry, type DayEntry, type Move } from "./log";
import {
  amrapCues,
  amrapLeft,
  exercisesToKeep,
  fitSession,
  knownExercises,
  lastTime,
  lastTimeLine,
  nextName,
  nextWorkout,
  planDay,
  readLink,
  sessionChanged,
  startSession,
  starterWeek,
  swapExercise,
  weekdayOf,
  workoutOn,
  type Session,
} from "./workout";

const DAY = "2026-12-21"; // A Monday.
let count = 0;
const week = starterWeek(() => `id${(count += 1)}`);
const [liftA] = week;
const kept = (session: Session) =>
  session.exercises.filter((item) => !item.out).map((item) => item.name);
const dayWith = (day: string, session: Session): Record<string, DayEntry> => {
  const move: Move = {
    kind: "workout",
    name: "Lift A",
    length: 40,
    minutes: 600,
    session,
  };
  return { [day]: { ...emptyDayEntry(day), moves: [move] } };
};

describe("the week", () => {
  it("finds each day's Workout", () => {
    expect(weekdayOf(DAY)).toBe(1);
    expect(weekdayOf("2026-12-27")).toBe(7);
    expect(workoutOn(week, 1)?.name).toBe("Lift A");
    expect(workoutOn(week, 7)).toBe(null);
  });

  it("moves a day from one Workout to another, or to rest", () => {
    const changed = planDay(week, 1, week[1].id);
    expect(changed.map((item) => [item.name, item.days])).toEqual([
      ["Lift A", []],
      ["Lift B", [1, 3]],
    ]);
    expect(planDay(week, 1, null).map((item) => item.days)).toEqual([[]]);
    expect(planDay(week, 7, null)).toEqual([]);
  });

  it("names what is next once today's is done", () => {
    expect(nextWorkout(week, DAY, () => false)?.workout.name).toBe("Lift A");
    expect(nextWorkout(week, DAY, () => true)?.workout.name).toBe("Hot yoga");
  });
});

describe("a session", () => {
  const session = startSession("s", liftA, {}, DAY);

  it("fits the time there is and keeps the AMRAP", () => {
    expect(kept(session)).toHaveLength(5);
    expect(kept(fitSession(session, 45, 8))).toHaveLength(5);
    expect(kept(fitSession(session, 20, 8))).toEqual([
      "Goblet squat",
      "Bench press",
      "Kettlebell swing",
      "Push-ups",
    ]);
  });

  it("never drops an exercise that was begun", () => {
    const begun = {
      ...session,
      exercises: session.exercises.map((item) =>
        item.name === "One-arm row"
          ? { ...item, done: [{ reps: 10, weight: 35 }, null, null] }
          : item
      ),
    };
    const short = kept(fitSession(begun, 20, 8));
    expect(short).toContain("One-arm row");
    expect(short).not.toContain("Bench press");
  });

  it("swaps for today only, and can be put back", () => {
    const bench = session.exercises[1];
    const swapped = swapExercise(session, bench.id, "Landmine press", null);
    expect(swapped.exercises[1].instead).toBe("Bench press");
    expect(sessionChanged(session)).toBe(false);
    expect(sessionChanged(swapped)).toBe(true);
    expect(liftA.exercises[1].name).toBe("Bench press");
    const back = swapExercise(swapped, bench.id, "Bench press", null);
    expect(sessionChanged(back)).toBe(false);
  });

  it("keeps exercises left out for time when the plan is changed", () => {
    const short = fitSession(session, 20, 8);
    const plan = exercisesToKeep(short);
    expect(plan).toHaveLength(5);
    expect(plan[0]).not.toHaveProperty("done");
  });

  it("starts from the weight of last time and says what was done", () => {
    const done = [
      { reps: 10, weight: 40 },
      { reps: 10, weight: 40 },
      { reps: 9, weight: 40 },
    ];
    const days = dayWith("2026-12-14", {
      ...session,
      id: "earlier",
      exercises: [{ ...session.exercises[0], done }],
    });
    expect(startSession("s", liftA, days, DAY).exercises[0].weight).toBe(40);
    const last = lastTime(days, "goblet squat", DAY, "s")!;
    expect(lastTimeLine(last)).toBe("Last time 40 lb, 10 10 9");
    expect(lastTime(days, "Goblet squat", DAY, "earlier")).toBe(null);
  });
});

it("remembers the link of an exercise met before", () => {
  const link = "https://example.com/reel/1";
  const linked = {
    ...liftA,
    exercises: [{ ...liftA.exercises[0], link }],
  };
  const days = dayWith(DAY, startSession("s", liftA, {}, DAY));
  expect(
    knownExercises([linked], days).find(({ name }) => name === "Goblet squat")
  ).toEqual({ name: "Goblet squat", link });
});

it("reads a pasted link and refuses anything else", () => {
  expect(readLink("Look https://www.instagram.com/reel/abc/?x=1")).toBe(
    "https://www.instagram.com/reel/abc/?x=1"
  );
  expect(readLink("instagram.com/reel/abc")).toBe(
    "https://instagram.com/reel/abc"
  );
  expect(readLink("javascript:alert(1)")).toBe(null);
  expect(readLink("bench press")).toBe(null);
});

it("names a changed copy", () => {
  expect(nextName("Lift A", ["Lift A", "lift a 2"])).toBe("Lift A 3");
});

describe("the AMRAP clock", () => {
  const start = Date.parse("2026-12-21T17:00:00Z");
  const amrap = {
    minutes: 8,
    rounds: 0,
    reps: 0,
    startedAt: new Date(start).toISOString(),
  };

  it("counts down to zero and stays there", () => {
    expect(amrapLeft({ ...amrap, startedAt: null }, start)).toBe(null);
    expect(amrapLeft(amrap, start)).toBe(480);
    expect(amrapLeft(amrap, start + 1500)).toBe(479);
    expect(amrapLeft(amrap, start + 600_000)).toBe(0);
  });

  it("sounds for the last three seconds and the end", () => {
    expect(amrapCues(amrap, start)).toEqual([
      { kind: "tick", wait: 477_000 },
      { kind: "tick", wait: 478_000 },
      { kind: "tick", wait: 479_000 },
      { kind: "end", wait: 480_000 },
    ]);
  });

  it("only has what is left when it is opened late", () => {
    expect(amrapCues(amrap, start + 478_500).map((cue) => cue.kind)).toEqual([
      "tick",
      "end",
    ]);
    expect(amrapCues(amrap, start + 480_000)).toEqual([]);
    expect(amrapCues({ ...amrap, startedAt: null }, start)).toEqual([]);
  });
});
