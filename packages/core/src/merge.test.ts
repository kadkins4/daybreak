import { describe, expect, it } from "vitest";

import type { Meal, Move } from "./log";
import { mergeChanges } from "./merge";
import type { Session } from "./workout";

const walk: Move = {
  id: "w1",
  kind: "walk",
  name: "Walk",
  length: 20,
  minutes: 450,
};
const yoga: Move = { ...walk, id: "y1", kind: "workout", name: "Yoga" };
const run: Move = { ...walk, id: "r1", name: "Run" };
const meal = (slot: Meal["slot"], note: string): Meal => ({
  slot,
  note,
  minutes: null,
});

describe("mergeChanges", () => {
  it("keeps what each screen added", () => {
    expect(mergeChanges([walk], [walk, run], [walk, yoga])).toEqual([
      walk,
      yoga,
      run,
    ]);
    expect(mergeChanges(null, [run], [yoga])).toEqual([yoga, run]);
  });

  it("does not add an item twice when an answer was lost", () => {
    expect(mergeChanges([walk], [walk, run], [walk, run, yoga])).toEqual([
      walk,
      run,
      yoga,
    ]);
  });

  it("removes what one screen removed", () => {
    expect(mergeChanges([walk, run], [walk], [walk, run, yoga])).toEqual([
      walk,
      yoga,
    ]);
    expect(mergeChanges([walk, run], [walk, run, yoga], [run])).toEqual([
      run,
      yoga,
    ]);
  });

  it("keeps an item changed on one screen and removed on the other", () => {
    const longer = { ...walk, length: 40 };
    expect(mergeChanges([walk], [longer], [])).toEqual([longer]);
    expect(mergeChanges([walk], [], [longer])).toEqual([longer]);
  });

  it("puts changes to different answers of one item together", () => {
    expect(
      mergeChanges(
        [walk],
        [{ ...walk, length: 40 }],
        [{ ...walk, minutes: 600 }]
      )
    ).toEqual([{ ...walk, length: 40, minutes: 600 }]);
  });

  it("lets this screen win where both changed one answer", () => {
    expect(
      mergeChanges(
        [meal("lunch", "Soup")],
        [meal("lunch", "Salad")],
        [meal("lunch", "Pasta"), meal("dinner", "Fish")]
      )
    ).toEqual([meal("lunch", "Salad"), meal("dinner", "Fish")]);
  });

  it("handles walks saved before they had ids", () => {
    const { id: _, ...old } = walk;
    expect(
      mergeChanges([old, old], [old, { ...old, length: 5 }], [old, old, yoga])
    ).toEqual([old, yoga, { ...old, length: 5 }]);
  });

  it("treats plain values as a set", () => {
    expect(mergeChanges([1, 3], [1, 3, 5], [1, 4])).toEqual([1, 4, 5]);
  });

  it("does not mind the order the database keeps fields in", () => {
    const turned = Object.fromEntries(Object.entries(walk).reverse());
    expect(mergeChanges([walk], [], [turned])).toEqual([]);
  });

  it("keeps sets ticked on two screens in one session", () => {
    const set = { reps: 10, weight: 40 };
    const session = (done: Session["exercises"][number]["done"]) => [
      {
        ...yoga,
        id: undefined,
        session: { id: "s1", open: true, exercises: [{ id: "e1", done }] },
      },
    ];
    expect(
      mergeChanges(
        session([null, null, null]),
        session([set, null, null]),
        session([null, set, null])
      )
    ).toEqual(session([set, set, null]));
  });
});
