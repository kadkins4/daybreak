import { describe, expect, it } from "vitest";
import {
  applySleepPatches,
  checkFilled,
  dueCheck,
  emptySleepEntry,
  formatHours,
  formatNight,
  lastNights,
  minutesSlept,
  nightsInRange,
  nightForEvening,
  nightForMorning,
  parseTimeField,
  sleepLine,
  sleepNumberLines,
  sleepNumbers,
  sleepReportText,
  sleepRow,
  timeFieldValue,
  type SleepEntry,
} from "./sleep";

const SAN_DIEGO = "America/Los_Angeles";
// PST is UTC-8 in late November.
const at = (local: string) => new Date(`${local}:00-08:00`);

const entry = (day: string, patch: Partial<SleepEntry> = {}): SleepEntry => ({
  ...emptySleepEntry(day),
  ...patch,
});

describe("which Night a check belongs to", () => {
  it("puts a 4:30 am wake-up on that calendar date", () => {
    expect(nightForMorning(at("2026-11-29T04:30"), SAN_DIEGO)).toBe(
      "2026-11-29"
    );
  });

  it("puts a 3:30 am wake-up on the same date, before the rollover", () => {
    expect(nightForMorning(at("2026-11-29T03:30"), SAN_DIEGO)).toBe(
      "2026-11-29"
    );
  });

  it("puts an evening check on the date he will wake up", () => {
    expect(nightForEvening(at("2026-11-28T22:00"), SAN_DIEGO)).toBe(
      "2026-11-29"
    );
  });

  it("keeps a 1:00 am evening check on the Night about to be slept", () => {
    expect(nightForEvening(at("2026-11-29T01:00"), SAN_DIEGO)).toBe(
      "2026-11-29"
    );
  });

  it("puts an afternoon check on the date he woke up", () => {
    expect(nightForMorning(at("2026-11-29T15:00"), SAN_DIEGO)).toBe(
      "2026-11-29"
    );
    expect(nightForEvening(at("2026-11-29T15:00"), SAN_DIEGO)).toBe(
      "2026-11-30"
    );
  });
});

describe("hours slept", () => {
  it("crosses midnight", () => {
    expect(minutesSlept(22 * 60 + 30, 4 * 60 + 30)).toBe(360);
    expect(formatHours(360)).toBe("6.0 hrs");
  });

  it("works when lights out is after midnight", () => {
    expect(minutesSlept(60, 6 * 60 + 45)).toBe(345);
    expect(formatHours(345)).toBe("5.8 hrs");
  });

  it("writes the line from the handoff", () => {
    expect(sleepLine(entry("2026-11-29", { lightsOut: 1350, wake: 270 }))).toBe(
      "10:30 PM to 4:30 AM, 6.0 hrs"
    );
    expect(sleepLine(entry("2026-11-29", { lightsOut: 1350 }))).toBeNull();
  });
});

describe("dueCheck", () => {
  const log = (...entries: SleepEntry[]) => {
    const byDay = new Map(entries.map((item) => [item.day, item]));
    return (day: string) => byDay.get(day);
  };

  it("asks for the Morning Check on waking", () => {
    expect(dueCheck(at("2026-11-29T04:30"), SAN_DIEGO, log())).toEqual({
      check: "morning",
      day: "2026-11-29",
    });
  });

  it("asks for the Evening Check when still up after midnight", () => {
    expect(dueCheck(at("2026-11-29T00:30"), SAN_DIEGO, log())).toEqual({
      check: "evening",
      day: "2026-11-29",
    });
  });

  it("asks for the Afternoon Check once the morning is filled", () => {
    const filled = entry("2026-11-29", { lightsOut: 1350, wake: 270 });
    expect(dueCheck(at("2026-11-29T10:00"), SAN_DIEGO, log(filled))).toBeNull();
    expect(dueCheck(at("2026-11-29T14:00"), SAN_DIEGO, log(filled))).toEqual({
      check: "afternoon",
      day: "2026-11-29",
    });
  });

  it("asks for tonight's Evening Check from 6:00 pm", () => {
    expect(dueCheck(at("2026-11-29T21:00"), SAN_DIEGO, log())).toEqual({
      check: "evening",
      day: "2026-11-30",
    });
  });

  it("has nothing due when all three are filled", () => {
    const today = entry("2026-11-29", {
      lightsOut: 1350,
      wake: 270,
      energy: "high",
    });
    const tonight = entry("2026-11-30", { windDown: true });
    expect(
      dueCheck(at("2026-11-29T21:00"), SAN_DIEGO, log(today, tonight))
    ).toBeNull();
  });
});

describe("applySleepPatches", () => {
  it("lays unsent fields over a saved Night and makes missing Nights", () => {
    const saved = { "2026-11-29": entry("2026-11-29", { windDown: true }) };
    const merged = applySleepPatches(saved, {
      "2026-11-29": { wake: 270 },
      "2026-11-30": { position: "side" },
    });
    expect(merged["2026-11-29"]).toMatchObject({ windDown: true, wake: 270 });
    expect(merged["2026-11-30"]).toMatchObject({
      day: "2026-11-30",
      position: "side",
      windDown: null,
    });
    expect(checkFilled(merged["2026-11-29"], "evening")).toBe(true);
  });
});

describe("time fields", () => {
  it("reads and writes 24 hour values", () => {
    expect(parseTimeField("22:30")).toBe(1350);
    expect(parseTimeField("04:05:00")).toBe(245);
    expect(parseTimeField("")).toBeNull();
    expect(parseTimeField("25:00")).toBeNull();
    expect(timeFieldValue(1350)).toBe("22:30");
    expect(timeFieldValue(245)).toBe("04:05");
    expect(timeFieldValue(null)).toBe("");
  });
});

describe("the Doctor View", () => {
  const nights = [
    entry("2026-11-29", {
      windDown: true,
      lightsOut: 1350,
      wake: 270,
      sleepParalysis: true,
      intenseDream: false,
      dreams: "falling",
      wakeState: "awake",
      energy: "low",
      napped: false,
      supplements: [{ name: "L-theanine", dose: "200 mg", minutes: 1320 }],
      sleptThrough: false,
      wakeCount: "few",
      wakeReasons: ["none", "paralysis"],
      backToSleep: false,
      mood: "frustrated",
    }),
    entry("2026-11-28", {
      windDown: false,
      lightsOut: 30,
      wake: 6 * 60 + 30,
      wakeState: "groggy",
      energy: "usual",
      noCaffeine: true,
      sleptThrough: true,
      mood: "fine",
    }),
    entry("2026-11-27"),
  ];

  it("lists Nights newest first", () => {
    expect(lastNights("2026-11-29", 3)).toEqual([
      "2026-11-29",
      "2026-11-28",
      "2026-11-27",
    ]);
    expect(formatNight("2026-11-29")).toBe("Sun 11/29");
  });

  it("lists the Nights in a range", () => {
    const byDay = Object.fromEntries(nights.map((item) => [item.day, item]));
    expect(nightsInRange("2026-11-29", 7, byDay)).toHaveLength(7);
    expect(nightsInRange("2026-11-29", 30, byDay)).toHaveLength(30);
    // All: never shorter than a week.
    expect(nightsInRange("2026-11-29", "all", byDay)).toHaveLength(7);
    const old = {
      ...byDay,
      "2026-11-01": entry("2026-11-01", { wake: 300, lightsOut: 0 }),
    };
    const all = nightsInRange("2026-11-29", "all", old);
    expect(all[0]).toBe("2026-11-29");
    expect(all[all.length - 1]).toBe("2026-11-01");
  });

  it("adds up only Nights that were logged", () => {
    const numbers = sleepNumbers(nights);
    expect(numbers.nights).toBe(2);
    expect(numbers.averageMinutesSlept).toBe(360);
    expect(numbers.shortestMinutesSlept).toBe(360);
    // 10:30 pm and 12:30 am average to 11:30 pm, not 11:30 am.
    expect(numbers.averageLightsOut).toBe(23 * 60 + 30);
    expect(numbers.averageWake).toBe(5 * 60 + 30);
    expect(numbers.sleepParalysis).toEqual({ yes: 1, answered: 2 });
    expect(numbers.intenseDream).toEqual({ yes: 0, answered: 2 });
    expect(numbers.groggy).toEqual({ yes: 1, answered: 2 });
    expect(numbers.windDown).toEqual({ yes: 1, answered: 2 });
    expect(numbers.napped).toEqual({ yes: 0, answered: 1 });
    expect(numbers.energy).toEqual({ low: 1, usual: 1, high: 0 });
    expect(numbers.sleptThrough).toEqual({ yes: 1, answered: 2 });
    expect(numbers.backToSleep).toEqual({ yes: 0, answered: 1 });
    expect(numbers.wakeReasons).toMatchObject({
      none: 1,
      paralysis: 1,
      noise: 0,
    });
    expect(numbers.moods).toMatchObject({ frustrated: 1, fine: 1, anxious: 0 });
    const lines = Object.fromEntries(sleepNumberLines(numbers));
    expect(lines["Reasons for waking in the night"]).toBe(
      "Sleep paralysis 1, No clear reason 1"
    );
    expect(lines["Mood on waking"]).toBe("Fine 1, Frustrated 1");
  });

  it("gives nulls when nothing is logged", () => {
    const numbers = sleepNumbers([]);
    expect(numbers.nights).toBe(0);
    expect(numbers.averageMinutesSlept).toBeNull();
    expect(numbers.averageLightsOut).toBeNull();
  });

  it("writes a Night as table cells", () => {
    expect(sleepRow("2026-11-29", nights[0])).toMatchObject({
      night: "Sat 11/28 into Sun 11/29",
      lightsOut: "10:30 PM",
      wake: "4:30 AM",
      hours: "6.0",
      duringNight: "Sleep paralysis",
      dreams: "falling",
      wakeState: "Wide awake",
      energy: "Low",
      nap: "No",
      supplements: "L-theanine 200 mg at 10:00 PM",
      nightWakings:
        "Woke a few times. Sleep paralysis, No clear reason. Back to sleep easily: no",
      mood: "Frustrated",
    });
    expect(sleepRow("2026-11-28", nights[1]).caffeine).toBe("None");
    expect(sleepRow("2026-11-27", undefined).hours).toBe("");
    expect(sleepRow("2026-11-28", nights[1]).nightWakings).toBe(
      "Slept through"
    );
  });

  it("writes the text to share, leaving out empty Nights", () => {
    const byDay = Object.fromEntries(nights.map((item) => [item.day, item]));
    const text = sleepReportText(
      lastNights("2026-11-29", 3),
      byDay,
      "Ask about a sleep study."
    );
    expect(text).toContain("Nights logged: 2");
    expect(text).toContain("Average sleep: 6.0 hrs");
    expect(text).toContain("Ask about a sleep study.");
    expect(text).toContain("Sat 11/28 into Sun 11/29");
    expect(text).not.toContain("into Fri 11/27");
  });
});
