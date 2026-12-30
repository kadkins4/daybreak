import { describe, expect, it } from "vitest";

import {
  dialMarks,
  emptyDayEntry,
  logRows,
  mealTimeNow,
  patchesForSaid,
  sessionsInWeek,
  usualMeal,
  weekStart,
  weightAverage,
  type DayEntry,
} from "./log";
import { readSaid } from "./say";
import { emptySleepEntry, sleepRow, type SleepEntry } from "./sleep";

const ZONE = "America/New_York";
const DAY = "2026-12-23";
const night = (day: string, patch: Partial<SleepEntry> = {}) => ({
  [day]: { ...emptySleepEntry(day), ...patch },
});
const entry = (day: string, patch: Partial<DayEntry> = {}) => ({
  [day]: { ...emptyDayEntry(day), ...patch },
});
const at = (local: string) => new Date(`${local}:00-05:00`);
const say = (text: string, moment: string, nights = {}, days = {}) => {
  const { facts, rest } = readSaid(text);
  return patchesForSaid(facts, rest, DAY, at(moment), ZONE, nights, days);
};

describe("where a note is saved", () => {
  it("puts the night on today and the evening on tomorrow's Night", () => {
    const patches = say(
      "asleep at 10:30, up at 6:30, 2 drinks, energy a bit low, weighed 172.4",
      "2026-12-23T22:00"
    );
    expect(patches).toEqual({
      nights: {
        "2026-12-23": { lightsOut: 1350, wake: 390, energy: "bitLow" },
        "2026-12-24": { alcoholDrinks: 2 },
      },
      day: { weight: 172.4 },
    });
  });

  it("puts sleep said before 4:00 am on the calendar date", () => {
    const patches = say("woke up at 3:15 am, no drinks", "2026-12-24T03:20");
    expect(patches.nights).toEqual({
      "2026-12-24": { wake: 195, alcoholDrinks: 0, lastAlcohol: null },
    });
  });

  it("adds to the walks and the note already there", () => {
    const walk = {
      kind: "walk" as const,
      name: "Walk",
      length: 10,
      minutes: null,
    };
    const patches = say(
      "hot yoga at 5pm for an hour, felt calm",
      "2026-12-23T19:00",
      night("2026-12-24", { dayNote: "Long shift" }),
      entry(DAY, { moves: [walk] })
    );
    expect(patches.day.moves).toEqual([
      walk,
      { kind: "workout", name: "Hot yoga", length: 60, minutes: 1020 },
    ]);
    expect(patches.nights["2026-12-24"].dayNote).toBe("Long shift\nfelt calm");
  });

  it("does not guess whether a workout at 6 was morning or evening", () => {
    expect(say("yoga at 6", "2026-12-23T19:00").day.moves![0].minutes).toBe(
      null
    );
  });
});

describe("logRows", () => {
  const state = (rows: ReturnType<typeof logRows>, kind: string) =>
    rows.find((row) => row.kind === kind)!.state;

  it("asks for last night first, then what came due last", () => {
    const morning = logRows(DAY, {}, {}, 15 * 60 + 5);
    expect(state(morning, "sleep")).toBe("next");
    expect(state(morning, "energy")).toBe("open");
    expect(state(morning, "drinks")).toBe("later");

    const slept = night(DAY, { lightsOut: 1350, wake: 390 });
    const rows = logRows(DAY, slept, {}, 15 * 60 + 5);
    expect(rows[0]).toMatchObject({ value: "8.0 hrs", state: "logged" });
    expect(state(rows, "energy")).toBe("next");
  });

  it("leaves a nap until everything else that is due is filled", () => {
    const slept = night(DAY, {
      lightsOut: 1350,
      wake: 390,
      energy: "bitLow",
    });
    const rows = logRows(DAY, slept, {}, 16 * 60 + 30);
    expect(state(rows, "lunch")).toBe("next");
    expect(state(rows, "nap")).toBe("open");
  });

  it("reads the evening from tomorrow's Night", () => {
    const rows = logRows(
      DAY,
      { ...night(DAY, { alcoholDrinks: 1 }), ...night("2026-12-24") },
      {},
      null
    );
    expect(rows.find((row) => row.kind === "drinks")!.value).toBe(null);
  });

  it("keeps a drink after midnight at the end of the day", () => {
    const rows = logRows(
      DAY,
      night("2026-12-24", { alcoholDrinks: 2, lastAlcohol: 30 }),
      {},
      null
    );
    expect(rows.at(-1)!.kind).toBe("drinks");
  });

  it("marks nothing as next on a day that is over", () => {
    const rows = logRows(DAY, {}, {}, null);
    expect(new Set(rows.map((row) => row.state))).toEqual(new Set(["open"]));
  });

  it("gives every walk and workout its own row", () => {
    const move = { name: "Lift", length: 45, minutes: 1020 };
    const rows = logRows(
      DAY,
      {},
      entry(DAY, {
        moves: [
          { ...move, kind: "workout" },
          { ...move, kind: "walk", name: "Walk", minutes: null },
          { ...move, kind: "workout", minutes: 1100 },
        ],
      }),
      null
    );
    expect(
      rows.filter((row) => row.index !== null).map((row) => row.id)
    ).toEqual(["walk-1", "workout-0", "workout-2"]);
  });
});

describe("dialMarks", () => {
  it("keeps the order of the day and moves marks that would overlap", () => {
    const marks = dialMarks(
      DAY,
      night(DAY, { lightsOut: 1350, wake: 390 }),
      entry(DAY, {
        moves: [{ kind: "walk", name: "Walk", length: 20, minutes: 405 }],
      })
    );
    expect(marks.map(({ kind, at }) => [kind, at])).toEqual([
      ["bed", 1350],
      ["wake", 390],
      ["walk", 436],
    ]);
  });
});

describe("looking back", () => {
  it("averages the weigh-ins of 7 days", () => {
    const days = {
      ...entry("2026-12-16", { weight: 200 }),
      ...entry("2026-12-17", { weight: 172 }),
      ...entry(DAY, { weight: 171 }),
    };
    expect(weightAverage(days, DAY)).toBe(171.5);
    expect(weightAverage({}, DAY)).toBe(null);
  });

  it("finds the usual meal", () => {
    const eggs = { slot: "breakfast" as const, note: "Eggs", minutes: null };
    const days = {
      ...entry("2026-12-20", { meals: [eggs] }),
      ...entry("2026-12-21", { meals: [{ ...eggs, note: "eggs " }] }),
      ...entry("2026-12-22", { meals: [{ ...eggs, note: "Oats" }] }),
    };
    expect(usualMeal(days, "breakfast", DAY)).toBe("eggs");
    expect(usualMeal(days, "lunch", DAY)).toBe(null);
  });

  it("does not guess when a meal logged late was eaten", () => {
    expect(mealTimeNow("breakfast", 8 * 60 + 30)).toBe(510);
    expect(mealTimeNow("breakfast", 15 * 60)).toBe(null);
  });

  it("counts a week's sessions once, from the Log or the Habit", () => {
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    const lift = {
      kind: "workout" as const,
      name: "Lift",
      length: 45,
      minutes: null,
    };
    const days = {
      ...entry("2026-12-20", { moves: [lift] }),
      ...entry("2026-12-21", { moves: [lift] }),
      ...entry("2026-12-22", { moves: [lift, { ...lift, kind: "walk" }] }),
    };
    const done = new Set(["2026-12-21", "2026-12-23"]);
    expect(sessionsInWeek(DAY, days, (day) => done.has(day))).toBe(3);
  });
});

it("says on the Doctor View when a Night was away from home", () => {
  const away = night(DAY, { away: true, note: "Loud street" })[DAY];
  expect(sleepRow(DAY, away).note).toBe("Not in own bed. Loud street");
});
