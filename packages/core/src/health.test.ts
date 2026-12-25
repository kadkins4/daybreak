import { describe, expect, it } from "vitest";

import {
  averageSlept,
  dayLine,
  lastVisit,
  mentionLine,
  mentionsSince,
  planYear,
  runLine,
  weekRun,
  weightByMonth,
} from "./health";
import { emptyDayEntry, sessionsInWeek, type DayEntry } from "./log";
import { emptySleepEntry } from "./sleep";
import { addDays } from "./day";

const DAY = "2026-12-23";

describe("a day's line", () => {
  const night = {
    ...emptySleepEntry(DAY),
    lightsOut: 22 * 60,
    wake: 6 * 60,
  };

  it("runs from 8 pm the evening before to midnight", () => {
    const line = dayLine(
      DAY,
      {
        [DAY]: night,
        "2026-12-24": { ...emptySleepEntry("2026-12-24"), lastCaffeine: 720 },
      },
      {
        [DAY]: {
          ...emptyDayEntry(DAY),
          moves: [{ kind: "walk", name: "Walk", length: 20, minutes: 480 }],
        },
      }
    );
    expect(line.sleep).toEqual({ start: 2 / 28, end: 10 / 28 });
    expect(line.marks).toEqual([
      { kind: "walk", at: 12 / 28 },
      { kind: "caffeine", at: 16 / 28 },
    ]);
    expect(averageSlept([line, { ...line, slept: null }])).toBe(480);
  });

  it("places a bedtime after midnight", () => {
    const late = { ...night, lightsOut: 60 };
    expect(dayLine(DAY, { [DAY]: late }, {}).sleep!.start).toBeCloseTo(5 / 28);
  });
});

describe("weeks in a row", () => {
  const first = "2026-10-05"; // A Monday.
  /** Days with the Workout Habit ticked, four in each week that was met. */
  const run = (met: boolean[], today: string) => {
    const done = new Set(
      met.flatMap((yes, week) =>
        yes ? [0, 1, 2, 3].map((day) => addDays(first, week * 7 + day)) : []
      )
    );
    return weekRun(today, {}, (day) => done.has(day), first);
  };

  it("counts weeks met and lets this one be unfinished", () => {
    expect(run([true, true, false], addDays(first, 15))).toEqual({
      weeks: 2,
      freezes: 2,
    });
  });

  it("uses a Freeze for a missed week and earns it back in four", () => {
    const met = [true, false, true];
    expect(run(met, addDays(first, 20))).toEqual({ weeks: 2, freezes: 1 });
    expect(run([...met, true, true, true], addDays(first, 41))).toEqual({
      weeks: 5,
      freezes: 2,
    });
  });

  it("ends the run when there is no Freeze left", () => {
    const met = [true, false, false, false, true];
    expect(run(met, addDays(first, 34))).toEqual({ weeks: 1, freezes: 2 });
  });

  it("says it without blame", () => {
    expect(runLine({ weeks: 6, freezes: 2 })).toBe(
      "6 weeks in a row · 2 freezes left"
    );
    expect(runLine({ weeks: 0, freezes: 2 })).toBe(
      "A run starts with a week of 4"
    );
  });

  it("does not count a session that is still open", () => {
    const entry: DayEntry = {
      ...emptyDayEntry(DAY),
      moves: [
        {
          kind: "workout",
          name: "Lift A",
          length: null,
          minutes: 600,
          session: {
            id: "s",
            workoutId: null,
            open: true,
            limit: null,
            exercises: [],
            amrap: null,
          },
        },
      ],
    };
    expect(sessionsInWeek(DAY, { [DAY]: entry }, () => false)).toBe(0);
  });
});

describe("the doctor", () => {
  const knee = {
    id: "1",
    title: "Sore knee",
    note: "",
    started: "2026-06-02",
    ended: "2026-06-13",
  };
  const visit = { id: "v", day: "2026-09-01", note: "" };

  it("says how long it lasted", () => {
    expect(mentionLine(knee, DAY)).toBe("Started Tue 6/2 · lasted 12 days");
    expect(mentionLine({ ...knee, ended: null }, "2026-06-02")).toBe(
      "Started Tue 6/2 · 1 day so far"
    );
  });

  it("keeps what is new or still happens since the last visit", () => {
    const still = { ...knee, id: "2", ended: null };
    expect(mentionsSince([knee, still], visit)).toEqual({
      current: [still],
      earlier: [knee],
    });
    expect(mentionsSince([knee], null).current).toEqual([knee]);
    expect(lastVisit([visit, { ...visit, day: "2027-01-05" }], DAY)).toBe(
      visit
    );
  });

  it("averages weight by month", () => {
    const entry = (day: string, weight: number) => ({
      [day]: { ...emptyDayEntry(day), weight },
    });
    const days = {
      ...entry("2026-11-02", 170),
      ...entry("2026-11-09", 171),
      ...entry(DAY, 172),
    };
    expect(weightByMonth(days, DAY)).toEqual([
      { month: "Nov 2026", pounds: 170.5 },
      { month: "Dec 2026", pounds: 172 },
    ]);
  });
});

it("plans the coming year from December on", () => {
  expect(planYear("2026-12-01")).toBe("2027");
  expect(planYear("2027-01-01")).toBe("2027");
});
