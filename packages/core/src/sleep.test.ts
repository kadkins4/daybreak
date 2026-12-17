import { describe, expect, it } from "vitest";
import {
  applySleepPatches,
  checkFilled,
  dueCheck,
  emptySleepEntry,
  formatHours,
  formatNight,
  hoursLine,
  knownSupplements,
  matchSupplements,
  lastNights,
  minutesSlept,
  nightsInRange,
  nightForEvening,
  nightForMorning,
  nearestQuarter,
  parseTimeField,
  sleepHours,
  sleepLine,
  sleepNumberLines,
  sleepNumbers,
  sleepReportText,
  sleepRow,
  nightBar,
  nightMarks,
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

  it("rounds to the nearest quarter hour", () => {
    expect(nearestQuarter(1350)).toBe(1350);
    expect(nearestQuarter(1357)).toBe(1350);
    expect(nearestQuarter(1358)).toBe(1365);
    expect(nearestQuarter(245)).toBe(240);
    // 11:53 PM rounds forward to midnight, not to 24:00.
    expect(nearestQuarter(1433)).toBe(0);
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
      // Mood is no longer asked, but Nights that have one still load.
      mood: "frustrated",
      dayNote: "13-hour shift, stressed all day",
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
      dayNote: "  ",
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
    // A blank note does not count.
    expect(numbers.dayNotes).toBe(1);
    const lines = Object.fromEntries(sleepNumberLines(numbers));
    expect(lines["Reasons for waking in the night"]).toBe(
      "Sleep paralysis 1, No clear reason 1"
    );
    expect(lines["Mood on waking"]).toBeUndefined();
    expect(lines["Nights with a note about the day"]).toBe("1");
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
      dayNote: "13-hour shift, stressed all day",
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
    expect(text).toContain("About the day: 13-hour shift, stressed all day");
    expect(text).not.toContain("Mood");
  });
});

describe("time awake in the night", () => {
  // In bed 10:30 pm to 6:30 am, awake for about an hour.
  const broken = entry("2026-12-12", {
    windDown: true,
    alcoholDrinks: 2,
    lastAlcohol: 21 * 60,
    lightsOut: 1350,
    wake: 390,
    sleptThrough: false,
    wakeCount: "once",
    awakeMinutes: 60,
    wakeTimes: "around 2am",
    backToSleep: false,
  });
  const whole = entry("2026-12-11", {
    windDown: true,
    alcoholDrinks: 0,
    lightsOut: 1350,
    wake: 390,
    sleptThrough: true,
  });

  it("takes time awake off the time in bed", () => {
    expect(sleepHours(broken)).toEqual({
      inBed: 480,
      asleep: 420,
      estimated: true,
    });
    expect(hoursLine(sleepHours(broken)!)).toBe(
      "In bed 8.0 hrs, asleep about 7.0 hrs"
    );
    expect(sleepLine(broken)).toBe("10:30 PM to 6:30 AM, asleep about 7.0 hrs");
  });

  it("leaves a Night slept through as it was", () => {
    expect(sleepHours(whole)).toEqual({
      inBed: 480,
      asleep: 480,
      estimated: false,
    });
    expect(hoursLine(sleepHours(whole)!)).toBe("8.0 hrs");
    // Time awake left over from an earlier answer does not count.
    expect(sleepHours({ ...whole, awakeMinutes: 60 })!.asleep).toBe(480);
    expect(sleepHours(entry("2026-12-10", { lightsOut: 0 }))).toBeNull();
  });

  it("never goes below nothing", () => {
    expect(
      sleepHours({ ...broken, lightsOut: 0, wake: 60, awakeMinutes: 180 })!
        .asleep
    ).toBe(0);
  });

  it("shows both figures, the wakings and the drinks in a row", () => {
    expect(sleepRow(broken.day, broken)).toMatchObject({
      hours: "about 7.0",
      inBed: "8.0",
      alcohol: "2 drinks, last at 9:00 PM",
      nightWakings:
        "Woke once. Awake about 1 hr. Roughly when: around 2am. " +
        "Back to sleep easily: no",
    });
    expect(sleepRow(whole.day, whole)).toMatchObject({
      hours: "8.0",
      inBed: "8.0",
      alcohol: "None",
    });
    expect(
      sleepRow(broken.day, { ...broken, awakeMinutes: 10 }).nightWakings
    ).toContain("Awake under 15 min");
    expect(
      sleepRow(broken.day, { ...broken, awakeMinutes: 180, alcoholDrinks: 3 })
    ).toMatchObject({ alcohol: "3+ drinks, last at 9:00 PM" });
    expect(
      sleepRow(broken.day, { ...broken, alcoholDrinks: 1, lastAlcohol: null })
        .alcohol
    ).toBe("1 drink");
  });

  it("adds up asleep and in bed apart", () => {
    const numbers = sleepNumbers([broken, whole]);
    expect(numbers.averageMinutesSlept).toBe(450);
    expect(numbers.averageMinutesInBed).toBe(480);
    expect(numbers.shortestMinutesSlept).toBe(420);
    expect(numbers.nightsEstimated).toBe(1);
    expect(numbers.alcohol).toEqual({ yes: 1, answered: 2 });
    const lines = Object.fromEntries(sleepNumberLines(numbers));
    expect(lines["Average in bed"]).toBe("8.0 hrs");
    expect(lines["Average asleep"]).toBe(
      "about 7.5 hrs (shortest 7.0, longest 8.0)"
    );
    expect(lines["Alcohol in the evening"]).toBe("1 of 2 nights");
    // With no time awake anywhere, there is one plain figure.
    const plain = Object.fromEntries(sleepNumberLines(sleepNumbers([whole])));
    expect(plain["Average sleep"]).toBe("8.0 hrs (shortest 8.0, longest 8.0)");
    expect(plain["Average in bed"]).toBeUndefined();
  });
});

describe("knownSupplements", () => {
  const night = (day: string, supplements: SleepEntry["supplements"]) => ({
    ...emptySleepEntry(day),
    supplements,
  });
  const entries = {
    "2026-12-10": night("2026-12-10", [
      { name: "Magnesium (Doctor's Best)", dose: "200 mg", minutes: 1320 },
      { name: "Creatine", dose: "5 g", minutes: 480 },
    ]),
    "2026-12-12": night("2026-12-12", [
      { name: "multivitamin  (Sports Research)", dose: "", minutes: 540 },
    ]),
    "2026-12-14": night("2026-12-14", [
      { name: "Multivitamin (Sports Research)", dose: "1 pill", minutes: 540 },
      { name: "creatine", dose: "10 g", minutes: 480 },
    ]),
    "2026-12-15": night("2026-12-15", null),
  };

  it("lists each name once, newest first, with its last dose", () => {
    expect(knownSupplements(entries)).toEqual([
      { name: "Multivitamin (Sports Research)", dose: "1 pill" },
      { name: "creatine", dose: "10 g" },
      { name: "Magnesium (Doctor's Best)", dose: "200 mg" },
    ]);
  });

  it("leaves out the Night being filled and the ones after it", () => {
    expect(knownSupplements(entries, "2026-12-14")).toEqual([
      { name: "multivitamin (Sports Research)", dose: "" },
      { name: "Magnesium (Doctor's Best)", dose: "200 mg" },
      { name: "Creatine", dose: "5 g" },
    ]);
  });

  it("matches the start of a name first, then anywhere in it", () => {
    const known = knownSupplements(entries);
    expect(matchSupplements(known, "m").map((item) => item.name)).toEqual([
      "Multivitamin (Sports Research)",
      "Magnesium (Doctor's Best)",
    ]);
    expect(matchSupplements(known, "sports")[0].name).toBe(
      "Multivitamin (Sports Research)"
    );
    expect(matchSupplements(known, "")).toHaveLength(3);
  });
});

describe("the Night chart", () => {
  it("marks a broken Night with no clear reason", () => {
    expect(
      nightMarks(
        entry("2026-12-12", {
          sleptThrough: false,
          wakeReasons: ["bathroom", "none"],
          sleepParalysis: true,
          wakeState: "groggy",
          dayNote: "13-hour shift",
          energy: "low",
          alcoholDrinks: 2,
        })
      )
    ).toEqual([
      "woke",
      "noClearReason",
      "paralysis",
      "groggy",
      "energy-low",
      "alcohol",
      "dayNote",
    ]);
  });

  it("marks a Night slept through, and nothing for an empty one", () => {
    expect(
      nightMarks(
        entry("2026-12-12", {
          sleptThrough: true,
          wakeState: "awake",
          napped: true,
          alcoholDrinks: 0,
          windDown: true,
        })
      )
    ).toEqual(["sleptThrough", "wideAwake", "nap", "windDown"]);
    expect(nightMarks(entry("2026-12-12"))).toEqual([]);
    expect(nightMarks(undefined)).toEqual([]);
  });

  it("places 10:00 pm to 6:00 am on an 8 pm to noon chart", () => {
    expect(nightBar({ lightsOut: 22 * 60, wake: 6 * 60 })).toEqual({
      start: 2 / 16,
      end: 10 / 16,
    });
  });

  it("places a lights out after midnight", () => {
    expect(nightBar({ lightsOut: 60, wake: 7 * 60 })).toEqual({
      start: 5 / 16,
      end: 11 / 16,
    });
  });

  it("clamps times outside the chart", () => {
    expect(nightBar({ lightsOut: 19 * 60, wake: 13 * 60 })).toEqual({
      start: 0,
      end: 1,
    });
    expect(nightBar({ lightsOut: 22 * 60, wake: null })).toBeNull();
  });
});
