import { describe, expect, it } from "vitest";

import type { Goal } from "./health";
import {
  answerPromise,
  checkInOffered,
  checkInWeek,
  keptLine,
  weekChecked,
  weekDays,
  weekGoals,
  weekPromises,
  type KeptAnswer,
  type WeekCheck,
} from "./week";

const goal = (id: string, patch: Partial<Goal> = {}): Goal => ({
  id,
  text: `Goal ${id}`,
  quarter: 1,
  done: false,
  ...patch,
});
const check = (
  id: string,
  answers: Record<string, KeptAnswer> = {},
  change = ""
): WeekCheck => ({
  id,
  answers: Object.entries(answers).map(([goalId, kept]) => ({
    id: goalId,
    text: `Goal ${goalId}`,
    kept,
  })),
  change,
});

describe("which week", () => {
  it("is this week on a Sunday and the one before on other days", () => {
    expect(checkInWeek("2027-01-10")).toBe("2027-01-04");
    expect(checkInWeek("2027-01-11")).toBe("2027-01-04");
    expect(checkInWeek("2027-01-16")).toBe("2027-01-04");
    expect(checkInWeek("2027-01-17")).toBe("2027-01-11");
  });

  it("never goes back past the first week", () => {
    expect(checkInWeek("2026-11-27")).toBe("2026-11-23");
  });

  it("is offered on Sunday and Monday", () => {
    const offered = [9, 10, 11, 12].map((date) =>
      checkInOffered(`2027-01-${String(date).padStart(2, "0")}`)
    );
    expect(offered).toEqual([false, true, true, false]);
  });

  it("holds only days that have come and that Daybreak has", () => {
    expect(weekDays("2027-01-04", "2027-01-06")).toHaveLength(3);
    expect(weekDays("2027-01-04", "2027-02-01")).toHaveLength(7);
    expect(weekDays("2026-11-23", "2026-12-25")[0]).toBe("2026-11-26");
  });
});

describe("a week's goals", () => {
  const years = [
    {
      id: "2027",
      theme: "",
      goals: [
        goal("a"),
        goal("b", { quarter: 2 }),
        goal("c", { quarter: null }),
        goal("d", { done: true }),
      ],
    },
  ];
  const ids = (week: string) => weekGoals(week, years).map(({ id }) => id);

  it("are the quarter's and the year's that are not finished", () => {
    expect(ids("2027-01-04")).toEqual(["a", "c"]);
    expect(ids("2027-04-05")).toEqual(["b", "c"]);
  });

  it("go by the week's Sunday when a week crosses the new year", () => {
    expect(ids("2026-12-28")).toEqual(["a", "c"]);
    expect(ids("2026-12-21")).toEqual([]);
  });
});

describe("answers", () => {
  const goals = [goal("a"), goal("b")];
  const week = "2027-01-04";

  it("keep the goals' order and can be changed or cleared", () => {
    let one = answerPromise(check(week), goals[1], "no");
    expect(weekPromises(goals, one).map(({ kept }) => kept)).toEqual([
      null,
      "no",
    ]);
    one = answerPromise(one, goals[1], "yes");
    expect(one.answers).toHaveLength(1);
    expect(answerPromise(one, goals[1], null).answers).toEqual([]);
  });

  it("keep the words of a goal that was changed or removed", () => {
    const done = check(week, { a: "yes" });
    expect(weekPromises([goal("a", { text: "New" })], done)[0].text).toBe(
      "Goal a"
    );
    expect(weekPromises([], done)).toHaveLength(1);
  });

  it("finish the check-in once each goal has one", () => {
    expect(weekChecked(goals, undefined)).toBe(false);
    expect(weekChecked(goals, check(week, { a: "yes" }, "Rest"))).toBe(false);
    expect(weekChecked(goals, check(week, { a: "yes", b: "not_due" }))).toBe(
      true
    );
  });

  it("finish it with a change when there are no goals", () => {
    expect(weekChecked([], undefined)).toBe(false);
    expect(weekChecked([], check(week, {}, "Rest"))).toBe(true);
  });
});

describe("how a goal has gone", () => {
  const checks = [
    check("2027-01-25", { a: "yes" }),
    check("2027-01-04", { a: "yes" }),
    check("2027-01-11", { a: "partly" }),
    check("2027-01-18", { a: "not_due" }),
  ];

  it("counts the answers up to a week, less the ones not due", () => {
    expect(keptLine("a", "2027-01-25", checks)).toBe(
      "Kept 2 of the last 3 times"
    );
    expect(keptLine("a", "2027-01-18", checks)).toBe(
      "Kept 1 of the last 2 times"
    );
  });

  it("says nothing until there are two", () => {
    expect(keptLine("a", "2027-01-04", checks)).toBeNull();
    expect(keptLine("b", "2027-01-25", checks)).toBeNull();
  });
});
